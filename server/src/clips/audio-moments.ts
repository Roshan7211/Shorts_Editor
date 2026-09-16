import { spawn } from 'node:child_process';
import { FFMPEG } from '../ffmpeg/run.js';

/**
 * Finding moments without a caption track.
 *
 * The caption path keys on YouTube's own [laughter] and [applause] markers,
 * which is far more precise — it knows what the noise *was*. Plenty of videos
 * have no captions at all though, and refusing to clip those was the wrong
 * answer to a solvable problem.
 *
 * What survives without a transcript is the shape of the sound. A laugh or a
 * round of applause is a fast rise to a level well above the speech around it,
 * held for a second or two. That is measurable directly, and it is most of
 * what the caption markers were being used for anyway.
 */

/** One second of audio, summarised. */
interface Frame {
  t: number;
  rms: number;
  /** Spectral flatness: noise-like (laughter, applause) tends high, tonal speech lower. */
  flat: number;
}

const SR = 8000;
const HOP = 0.1;

/** Decodes the whole track to mono 8kHz. Cheap: ~2MB for an hour. */
function decode(source: string): Promise<Float32Array> {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, [
      '-hide_banner', '-loglevel', 'error', '-nostdin',
      '-i', source, '-ac', '1', '-ar', String(SR), '-f', 's16le', '-',
    ]);
    const chunks: Buffer[] = [];
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.on('error', reject);
    child.on('close', () => {
      const buf = Buffer.concat(chunks);
      const n = Math.floor(buf.length / 2);
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) out[i] = buf.readInt16LE(i * 2) / 32768;
      resolve(out);
    });
  });
}

function analyse(pcm: Float32Array): Frame[] {
  const hop = Math.round(SR * HOP);
  const win = hop * 2;
  const frames: Frame[] = [];
  for (let i = 0; i + win < pcm.length; i += hop) {
    let sum = 0;
    let zc = 0;
    let prev = pcm[i] ?? 0;
    for (let k = 0; k < win; k++) {
      const v = pcm[i + k] ?? 0;
      sum += v * v;
      if ((v >= 0) !== (prev >= 0)) zc++;
      prev = v;
    }
    frames.push({
      t: i / SR,
      rms: Math.sqrt(sum / win),
      // Zero-crossing rate stands in for spectral flatness: it needs no FFT and
      // separates broadband noise from voiced speech well enough to rank on.
      flat: zc / win,
    });
  }
  return frames;
}

export interface AudioMoment {
  /** Seconds into the source. */
  at: number;
  score: number;
}

/**
 * Ranks moments by how much the room reacts.
 *
 * A reaction is scored as the energy above the local speech floor, weighted by
 * how noise-like it is. The floor is a rolling median rather than a global one,
 * because a quiet interview and a loud stage have completely different
 * baselines and a single threshold would find everything in one and nothing in
 * the other.
 */
export async function findAudioMoments(source: string, opts: {
  count: number;
  minGap?: number;
}): Promise<AudioMoment[]> {
  const frames = analyse(await decode(source));
  if (frames.length < 50) return [];

  // Rolling median over a minute, sampled sparsely — an exact median per frame
  // costs far more than the result is worth here.
  const windowFrames = Math.round(60 / HOP);
  const floors: number[] = [];
  for (let i = 0; i < frames.length; i++) {
    const lo = Math.max(0, i - windowFrames / 2);
    const hi = Math.min(frames.length, i + windowFrames / 2);
    const sample: number[] = [];
    for (let k = lo; k < hi; k += 7) sample.push(frames[Math.floor(k)]!.rms);
    sample.sort((a, b) => a - b);
    floors.push(sample[Math.floor(sample.length / 2)] ?? 0);
  }

  const flatValues = frames.map((f) => f.flat).sort((a, b) => a - b);
  const flatMid = flatValues[Math.floor(flatValues.length / 2)] ?? 0;

  const scored = frames.map((f, i) => {
    const floor = floors[i] || 1e-6;
    const lift = f.rms / floor;
    // Noise-like and loud together is a crowd; loud and tonal is usually just
    // someone talking closer to the mic.
    const noisiness = f.flat > flatMid ? 1.25 : 0.85;
    return { t: f.t, score: Math.max(0, lift - 1.35) * noisiness };
  });

  // A burst is worth more than a spike, so score each candidate over the
  // second and a half around it rather than at a single frame.
  const spread = Math.round(1.5 / HOP);
  const smoothed = scored.map((s, i) => {
    let total = 0;
    for (let k = Math.max(0, i - spread); k < Math.min(scored.length, i + spread); k++) {
      total += scored[k]!.score;
    }
    return { t: s.t, score: total };
  });

  const minGap = opts.minGap ?? 75;
  const picked: AudioMoment[] = [];
  for (const cand of [...smoothed].sort((a, b) => b.score - a.score)) {
    if (cand.score <= 0) break;
    if (picked.every((p) => Math.abs(p.at - cand.t) >= minGap)) {
      picked.push({ at: Number(cand.t.toFixed(2)), score: Number(cand.score.toFixed(2)) });
    }
    if (picked.length >= opts.count) break;
  }
  return picked.sort((a, b) => a.at - b.at);
}
