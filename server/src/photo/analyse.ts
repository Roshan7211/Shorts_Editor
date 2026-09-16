import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PATHS, ROOT } from '../config.js';
import { FFMPEG, ffprobe } from '../ffmpeg/run.js';
import { orientationFilter, readOrientation } from './ingest.js';
import type { PhotoCorrection, PhotoStats, PhotoSuggestion } from '../types.js';

/**
 * Measuring the photo, so the corrections are derived rather than guessed.
 *
 * Everything here is read straight out of raw pixel buffers piped from ffmpeg.
 * There is no imaging library involved and none is wanted: the whole analysis
 * is a handful of histograms over at most 200k pixels, which is less code than
 * configuring a library would be, and it keeps this tab dependency-free.
 *
 * Two probes, deliberately at different scales:
 *
 *   - a 128x128 reduction for colour. Averages and percentiles survive
 *     downscaling intact, so paying for the full image buys nothing.
 *   - a native-resolution crop over the subject for focus and noise. These
 *     are high-frequency measurements, and downscaling is a lowpass filter —
 *     measuring grain in a reduction reports how good the reduction was.
 */

const PYTHON = path.join(PATHS.vendor, 'seg-venv', 'bin', 'python');
const MASK_SCRIPT = path.join(ROOT, 'server', 'scripts', 'photo-mask.py');
const MODEL = path.join(PATHS.vendor, 'seg-models', 'u2netp.onnx');

/** Side length of the colour probe. */
const COLOUR = 128;
/** Side length of the native-resolution detail probe. */
const DETAIL = 320;
/** Longest edge handed to the segmentation model. It works at 320 internally. */
const MASK_SIZE = 640;
/** Mean luma the exposure correction aims for. */
const TARGET_LUMA = 0.47;

export function isSegmentationAvailable(): boolean {
  return fs.existsSync(PYTHON) && fs.existsSync(MODEL) && fs.existsSync(MASK_SCRIPT);
}

/** Runs ffmpeg and returns stdout as bytes. The shared helper returns a string, which mangles pixels. */
function rawFrame(args: string[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...args]);
    const chunks: Buffer[] = [];
    let stderr = '';
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.stderr.on('data', (d) => (stderr += String(d)));
    child.on('error', (err) => reject(new Error(`Could not run ffmpeg — ${err.message}`)));
    child.on('close', (code) =>
      code === 0
        ? resolve(Buffer.concat(chunks))
        : reject(new Error(`Probe failed (${code}): ${stderr.slice(-500)}`)),
    );
  });
}

async function readSize(file: string): Promise<{ width: number; height: number }> {
  const out = await ffprobe([
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height',
    '-of', 'csv=p=0',
    file,
  ]);
  const [w, h] = out.split(',').map((n) => Number.parseInt(n, 10));
  if (!w || !h) throw new Error('Could not read the image dimensions.');
  return { width: w, height: h };
}

/** Value below which `fraction` of the samples fall, from a 256-bin histogram. */
function percentile(histogram: Uint32Array, total: number, fraction: number): number {
  const want = total * fraction;
  let seen = 0;
  for (let bin = 0; bin < 256; bin++) {
    seen += histogram[bin]!;
    if (seen >= want) return bin / 255;
  }
  return 1;
}

/** Rec.709 luma over gamma-encoded values — a perceptual proxy, not linear light. */
const luma709 = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * The skin-tone rule, on 0-255 channels.
 *
 * The classic RGB heuristic rather than a face detector: it costs nothing, and
 * what the pipeline actually needs is "how much of this frame is skin", which
 * a face box would answer worse. It over-reports on wood, sand and terracotta,
 * which is why it only ever gates a soft, masked effect.
 */
export const isSkin = (r: number, g: number, b: number) =>
  r > 60 && r > g + 8 && g > b - 8 && r - Math.min(g, b) > 12 && r < 252;

interface ColourReading {
  mean: { r: number; g: number; b: number };
  bright: { r: number; g: number; b: number };
  luma: number;
  black: number;
  white: number;
  saturation: number;
  skin: number;
}

function readColour(pixels: Buffer): ColourReading {
  const count = pixels.length / 3;
  const histR = new Uint32Array(256), histG = new Uint32Array(256), histB = new Uint32Array(256);
  const lumaHist = new Uint32Array(256);
  let sumR = 0, sumG = 0, sumB = 0, sumL = 0, sumSat = 0, skin = 0;

  for (let i = 0; i < pixels.length; i += 3) {
    const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!;
    histR[r] = histR[r]! + 1;
    histG[g] = histG[g]! + 1;
    histB[b] = histB[b]! + 1;
    sumR += r; sumG += g; sumB += b;

    const l = luma709(r, g, b);
    sumL += l;
    const bin = Math.round(l);
    lumaHist[bin] = lumaHist[bin]! + 1;

    const hi = Math.max(r, g, b);
    const lo = Math.min(r, g, b);
    if (hi > 0) sumSat += (hi - lo) / hi;
    if (isSkin(r, g, b)) skin++;
  }

  return {
    mean: { r: sumR / count / 255, g: sumG / count / 255, b: sumB / count / 255 },
    bright: {
      r: percentile(histR, count, 0.95),
      g: percentile(histG, count, 0.95),
      b: percentile(histB, count, 0.95),
    },
    luma: sumL / count / 255,
    black: percentile(lumaHist, count, 0.01),
    white: percentile(lumaHist, count, 0.99),
    saturation: sumSat / count,
    skin: skin / count,
  };
}

/**
 * Focus and noise from a native-resolution crop.
 *
 * Focus is the variance of a 4-neighbour Laplacian: the standard cheap
 * sharpness measure. Noise is the mean deviation from a 3x3 box mean, sampled
 * only in the darker half of the crop — bright detail and grain are
 * indistinguishable in a flat statistic, but shadows are where sensor noise
 * actually lives and where the eye finds it.
 */
function readDetail(pixels: Buffer, side: number): { focus: number; noise: number } {
  const grey = new Float32Array(side * side);
  for (let p = 0; p < grey.length; p++) {
    grey[p] = luma709(pixels[p * 3]!, pixels[p * 3 + 1]!, pixels[p * 3 + 2]!) / 255;
  }

  let lapSum = 0, lapSquares = 0, lapCount = 0;
  let noiseSum = 0, noiseCount = 0;

  for (let y = 1; y < side - 1; y++) {
    for (let x = 1; x < side - 1; x++) {
      const at = y * side + x;
      const centre = grey[at]!;
      const up = grey[at - side]!, down = grey[at + side]!;
      const left = grey[at - 1]!, right = grey[at + 1]!;

      const laplacian = up + down + left + right - 4 * centre;
      lapSum += laplacian;
      lapSquares += laplacian * laplacian;
      lapCount++;

      if (centre < 0.5) {
        let box = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) box += grey[at + dy * side + dx]!;
        }
        noiseSum += Math.abs(centre - box / 9);
        noiseCount++;
      }
    }
  }

  const mean = lapSum / lapCount;
  return {
    focus: lapSquares / lapCount - mean * mean,
    noise: noiseCount > 0 ? noiseSum / noiseCount : 0,
  };
}

/** Salient-subject matte. Returns null when segmentation isn't installed. */
function runMask(
  source: string, orient: string | null, destPath: string,
): Promise<{ coverage: number; cx: number; cy: number } | null> {
  if (!isSegmentationAvailable()) return Promise.resolve(null);

  const reduced = destPath.replace(/\.png$/, '-input.png');
  const scale = `scale=w=${MASK_SIZE}:h=${MASK_SIZE}:force_original_aspect_ratio=decrease`;

  return rawFrame(['-i', source, '-vf', [orient, scale].filter(Boolean).join(','), reduced])
    .then(
      () =>
        new Promise<{ coverage: number; cx: number; cy: number } | null>((resolve) => {
          const child = spawn(PYTHON, [MASK_SCRIPT, MODEL, reduced, destPath]);
          let stdout = '';
          child.stdout.on('data', (d) => (stdout += String(d)));
          // A missing matte is a downgrade, not a failure: without it the smart
          // crop centres and the pop pass is skipped, and everything else works.
          child.on('error', () => resolve(null));
          child.on('close', (code) => {
            fs.rmSync(reduced, { force: true });
            if (code !== 0 || !fs.existsSync(destPath)) return resolve(null);
            const read = (key: string) =>
              Number.parseFloat(new RegExp(`${key}=([\\d.]+)`).exec(stdout)?.[1] ?? 'NaN');
            const coverage = read('coverage');
            if (!Number.isFinite(coverage)) return resolve(null);
            resolve({ coverage, cx: read('cx') || 0.5, cy: read('cy') || 0.5 });
          });
        }),
    )
    .catch(() => null);
}

export async function analysePhoto(
  sourcePath: string, maskPath: string,
): Promise<{ stats: PhotoStats; orientation: string | null }> {
  const orient = orientationFilter(readOrientation(sourcePath));
  const raw = await readSize(sourcePath);
  // The tag rotates the frame, so the reported size is the pre-rotation one.
  const turned = orient?.startsWith('transpose') ?? false;
  const width = turned ? raw.height : raw.width;
  const height = turned ? raw.width : raw.height;

  const mask = await runMask(sourcePath, orient, maskPath);

  const colourChain = [orient, `scale=${COLOUR}:${COLOUR}:flags=area`, 'format=rgb24']
    .filter(Boolean).join(',');
  const colour = readColour(
    await rawFrame(['-i', sourcePath, '-vf', colourChain, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']),
  );

  // Centre the detail probe on the subject, clamped so the crop stays inside
  // the frame. A photo smaller than the probe is padded rather than skipped.
  const side = Math.min(DETAIL, width, height);
  const cx = Math.round((mask?.cx ?? 0.5) * width);
  const cy = Math.round((mask?.cy ?? 0.5) * height);
  const x = Math.max(0, Math.min(width - side, cx - side / 2));
  const y = Math.max(0, Math.min(height - side, cy - side / 2));
  const detailChain = [orient, `crop=${side}:${side}:${x}:${y}`, 'format=rgb24']
    .filter(Boolean).join(',');
  const detail = readDetail(
    await rawFrame(['-i', sourcePath, '-vf', detailChain, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']),
    side,
  );

  return {
    orientation: orient,
    stats: {
      width, height,
      mean: colour.mean,
      bright: colour.bright,
      luma: colour.luma,
      black: colour.black,
      white: colour.white,
      saturation: colour.saturation,
      focus: detail.focus,
      noise: detail.noise,
      skin: colour.skin,
      subject: mask ? mask.coverage : null,
      focal: mask ? { x: mask.cx, y: mask.cy } : null,
    },
  };
}

/* ------------------------------------------------------------ corrections --- */

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/**
 * Turn the measurements into corrections.
 *
 * White balance combines the two classic estimators, because each fails in a
 * way the other survives. Grey-world assumes the average of the scene is
 * neutral, which a red jumper filling the frame breaks. White-patch assumes the
 * brightest pixels are neutral, which a photo with no highlight breaks. Their
 * geometric mean, damped and clamped, is wrong far less often than either.
 *
 * The damping matters more than the estimator. A correction that is 60% of the
 * way to neutral and occasionally wrong is recoverable; a full correction that
 * is occasionally wrong turns skin green.
 */
export function deriveCorrection(stats: PhotoStats): PhotoCorrection {
  const notes: string[] = [];

  const grey = (stats.mean.r + stats.mean.g + stats.mean.b) / 3;
  const peak = Math.max(stats.bright.r, stats.bright.g, stats.bright.b);
  const estimate = (mean: number, bright: number) =>
    Math.sqrt((grey / Math.max(mean, 0.02)) * (peak / Math.max(bright, 0.02)));

  const raw = {
    r: estimate(stats.mean.r, stats.bright.r),
    g: estimate(stats.mean.g, stats.bright.g),
    b: estimate(stats.mean.b, stats.bright.b),
  };
  // Renormalise about luma so the correction moves colour without moving
  // brightness — exposure is the next step's job and should not be pre-empted.
  const centre = luma709(raw.r, raw.g, raw.b);
  const damp = (v: number) => clamp(1 + (v / centre - 1) * 0.6, 0.86, 1.16);
  const gain = { r: damp(raw.r), g: damp(raw.g), b: damp(raw.b) };

  const cast = Math.max(gain.r, gain.g, gain.b) - Math.min(gain.r, gain.g, gain.b);
  if (cast > 0.04) {
    // Name the channel that actually moved, not the one the sign of the cast
    // implies: correcting a warm photo usually means pulling red down rather
    // than pushing blue up, and reporting the untouched channel reads as a bug.
    const moved = ([['red', gain.r], ['green', gain.g], ['blue', gain.b]] as const).reduce(
      (worst, next) => (Math.abs(next[1] - 1) > Math.abs(worst[1] - 1) ? next : worst),
    );
    const percent = Math.round((moved[1] - 1) * 100);
    notes.push(
      `${gain.b > gain.r ? 'Warm' : 'Cool'} cast neutralised ` +
        `(${percent > 0 ? '+' : ''}${percent}% ${moved[0]})`,
    );
  }

  // Aim 70% of the way to the target, so a deliberately dark photo stays dark.
  const wanted = stats.luma + (TARGET_LUMA - stats.luma) * 0.7;
  const gamma = clamp(Math.log(Math.max(stats.luma, 0.02)) / Math.log(wanted), 0.8, 1.45);
  if (gamma > 1.06) notes.push(`Underexposed — lifted ${(gamma - 1).toFixed(2)} gamma`);
  else if (gamma < 0.95) notes.push(`Overexposed — pulled ${(1 - gamma).toFixed(2)} gamma`);

  // Only close 80% of the gap to true black and white. Clipping the last 20%
  // is where auto-levels starts eating shadow detail it cannot give back.
  const blackPoint = clamp(stats.black * 0.8, 0, 0.14);
  const whitePoint = clamp(stats.white + (1 - stats.white) * 0.2, 0.82, 1);
  if (blackPoint > 0.03 || whitePoint < 0.96) notes.push('Contrast recovered from flat levels');

  if (stats.focus < 0.0018) notes.push('Soft focus — sharpening held back');
  if (stats.noise > 0.012) notes.push('Noisy shadows — denoise raised');
  if (stats.skin > 0.05) notes.push(`Portrait detected (${Math.round(stats.skin * 100)}% skin)`);
  if (stats.subject !== null && stats.subject > 0.04) {
    notes.push(`Subject found, ${Math.round(stats.subject * 100)}% of frame`);
  }
  if (notes.length === 0) notes.push('Already well exposed and neutral');

  return { gain, gamma, blackPoint, whitePoint, notes };
}

/** Which look to open with, for this particular photo. */
export function suggestLook(stats: PhotoStats): string {
  const portrait = stats.skin > 0.05;
  const dim = stats.luma < 0.3;
  const flat = stats.saturation < 0.18;
  return portrait ? (dim ? 'moody' : 'warm-film') : flat ? 'airy' : 'editorial';
}

/**
 * What the dials left on auto should resolve to for this photo.
 *
 * These are corrections, not taste, which is why they are measured per photo
 * and stored rather than being constants in a look. Noise scales the denoiser
 * directly. Focus scales the look's sharpening rather than replacing it: a
 * soft photo cannot take a hard sharpen without haloing, but how much a look
 * wants in the first place is still the look's business.
 */
export function suggestDials(stats: PhotoStats): PhotoSuggestion {
  return {
    denoise: Math.round(clamp((stats.noise - 0.004) * 3200, 0, 70)),
    sharpenScale: stats.focus < 0.0018 ? 0.55 : stats.focus > 0.02 ? 0.85 : 1,
  };
}
