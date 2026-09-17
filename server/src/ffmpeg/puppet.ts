import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PATHS, VIDEO } from '../config.js';
import { METADATA_FREE, ffmpeg, pickEncoder, encoderArgs } from './run.js';

/**
 * 2.5D puppet compositor.
 *
 * Instead of panning one flat image, this separates the shot into layers —
 * a character cut out with a real alpha matte, over an independently generated
 * background plate — and moves them at different rates. The parallax between
 * the two is what reads as depth.
 *
 * Character motion is driven by Rhubarb's viseme timings, so the head moves in
 * time with the actual speech rather than on a generic loop.
 */

const RHUBARB = path.join(PATHS.vendor, 'rhubarb', 'rhubarb');

export function isRhubarbAvailable(): boolean {
  return fs.existsSync(RHUBARB);
}

export interface VisemeCue {
  start: number;
  end: number;
  /** Preston Blair mouth shape: A-H, or X for rest. */
  value: string;
}

/**
 * How far the head dips for each mouth shape. Open vowels move most; the rest
 * position doesn't move at all, which is what keeps it from looking like a
 * constant nod.
 */
const VISEME_DIP: Record<string, number> = {
  X: 0, A: 0, B: 3, C: 6, D: 10, E: 5, F: 3, G: 4, H: 5,
};

/** Runs Rhubarb over a scene's WAV. Returns [] rather than throwing — a scene
 *  without lip data should still render, just with idle motion only. */
export async function analyseSpeech(wavPath: string, text: string): Promise<VisemeCue[]> {
  if (!isRhubarbAvailable()) return [];

  const dialogFile = wavPath.replace(/\.wav$/, '.txt');
  fs.writeFileSync(dialogFile, text, 'utf8');

  return new Promise((resolve) => {
    const child = spawn(RHUBARB, [
      '-f', 'json',
      // Supplying the transcript makes the phonetic alignment far more accurate.
      '-d', dialogFile,
      '--machineReadable',
      wavPath,
    ]);

    let stdout = '';
    child.stdout.on('data', (d) => (stdout += String(d)));
    child.on('error', () => resolve([]));
    child.on('close', () => {
      try {
        // --machineReadable interleaves progress lines with the result; the
        // payload is the last complete JSON object in the stream.
        const start = stdout.lastIndexOf('{"metadata"');
        const parsed = JSON.parse(start >= 0 ? stdout.slice(start) : stdout);
        resolve(parsed.mouthCues ?? []);
      } catch {
        resolve([]);
      }
    });
  });
}

/**
 * Turns cues into an ffmpeg expression. Nested if() rather than a lookup table
 * because ffmpeg expressions have no arrays; capped so a very long scene can't
 * build an unparseable filter string.
 */
function visemeExpr(cues: VisemeCue[]): string {
  const useful = cues.filter((c) => (VISEME_DIP[c.value] ?? 0) > 0).slice(0, 80);
  if (!useful.length) return '0';

  return useful.reduce(
    (inner, c) =>
      `if(between(t,${c.start.toFixed(3)},${c.end.toFixed(3)}),${VISEME_DIP[c.value]},${inner})`,
    '0',
  );
}

/** Renders one scene as a composited puppet shot. */
export async function renderPuppetClip(args: {
  cutoutPath: string;
  backgroundPath: string;
  destPath: string;
  duration: number;
  cues: VisemeCue[];
  /** Alternate the drift direction so consecutive scenes don't feel identical. */
  sceneIndex: number;
}): Promise<string> {
  const { cutoutPath, backgroundPath, destPath, duration, cues, sceneIndex } = args;
  const { width, height, fps } = VIDEO;
  const dir = sceneIndex % 2 === 0 ? 1 : -1;

  // Background is rendered larger than the frame so there is room to drift
  // inside it without exposing an edge.
  const bgW = Math.round(width * 1.2);
  const bgH = Math.round(height * 1.2);

  const bg = [
    `[0:v]scale=${bgW}:${bgH}:force_original_aspect_ratio=increase:flags=lanczos`,
    `crop=${bgW}:${bgH}`,
    // Slow, shallow drift — the background must move less than the character,
    // or the parallax inverts and the depth cue breaks.
    `crop=${width}:${height}:` +
      `x='(iw-${width})/2+${dir * 34}*sin(2*PI*t/17)':` +
      `y='(ih-${height})/2+22*sin(2*PI*t/13)'`,
    // Slight blur and darkening pushes the plate behind the character.
    'gblur=sigma=2',
    'eq=brightness=-0.04:saturation=0.95',
    'setsar=1[bg]',
  ].join(',');

  // Character fills most of the frame height and sits on the bottom edge.
  const charH = Math.round(height * 0.82);
  const character = `[1:v]scale=-1:${charH}:flags=lanczos,setsar=1,split=2[chr][shadow_src]`;

  // A soft dark copy offset behind the character grounds it against the plate.
  const shadow =
    `[shadow_src]colorchannelmixer=rr=0:rg=0:rb=0:gr=0:gg=0:gb=0:br=0:bg=0:bb=0,` +
    `gblur=sigma=18,colorchannelmixer=aa=0.45[shadow]`;

  const dip = visemeExpr(cues);
  // Breathing and sway run on prime-ish periods so they never resynchronise
  // into an obvious repeating loop.
  const bobY = `(H-h)-${Math.round(height * 0.02)}+5*sin(2*PI*t/3.7)+${dip}`;
  const swayX = `(W-w)/2+${dir * 9}*sin(2*PI*t/5.3)`;

  const filter = [
    bg,
    character,
    shadow,
    `[bg][shadow]overlay=x='${swayX}+10':y='${bobY}+14'[grounded]`,
    `[grounded][chr]overlay=x='${swayX}':y='${bobY}'[composited]`,
    `[composited]format=yuv420p[out]`,
  ].join(';');

  const encoder = await pickEncoder();

  await ffmpeg([
    '-loop', '1', '-framerate', String(fps), '-t', String(duration), '-i', backgroundPath,
    '-loop', '1', '-framerate', String(fps), '-t', String(duration), '-i', cutoutPath,
    '-filter_complex', filter,
    '-map', '[out]',
    '-t', String(duration),
    ...encoderArgs(encoder),
    '-pix_fmt', 'yuv420p',
    '-r', String(fps),
    ...METADATA_FREE,
    destPath,
  ]);

  return destPath;
}
