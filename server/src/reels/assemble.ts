import fs from 'node:fs';
import path from 'node:path';
import { PATHS, VIDEO } from '../config.js';
import { METADATA_FREE, ffmpeg, pickEncoder, encoderArgs } from '../ffmpeg/run.js';

/**
 * Final mux for a reel: concat the per-shot clips, optionally lay a track under
 * them, and stop.
 *
 * No captions, no narration, no ducking — there is nothing to duck against. The
 * grade is deliberately lighter than the shorts pipeline's and carries no
 * grain: a reel is short, loops forever, and film grain on a loop draws the eye
 * straight to the wrap point.
 */

function concatManifest(files: string[], destPath: string): string {
  const body = files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n');
  fs.writeFileSync(destPath, body + '\n', 'utf8');
  return destPath;
}

export async function assembleReel(args: {
  clipPaths: string[];
  destPath: string;
  workDir: string;
  duration: number;
  /** Absolute path to an audio file, or null for a silent render. */
  trackPath: string | null;
  trackStart: number;
}): Promise<string> {
  const { clipPaths, destPath, workDir, duration, trackPath, trackStart } = args;
  if (!clipPaths.length) throw new Error('Nothing to assemble — no clips were rendered.');

  const list = concatManifest(clipPaths, path.join(workDir, 'clips.txt'));
  const encoder = await pickEncoder();

  const inputs = ['-f', 'concat', '-safe', '0', '-i', list];
  if (trackPath) {
    // -ss before -i seeks the input rather than decoding and discarding, which
    // matters when the downbeat you want is two minutes into the track.
    inputs.push('-ss', String(Math.max(0, trackStart)), '-t', String(duration), '-i', trackPath);
  }

  await ffmpeg([
    ...inputs,
    '-filter:v', 'eq=contrast=1.05:saturation=1.12,format=yuv420p',
    '-map', '0:v:0',
    ...(trackPath
      ? ['-map', '1:a:0', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000']
      : ['-an']),
    ...encoderArgs(encoder, 'final'),
    '-r', String(VIDEO.fps),
    // The video is already exactly this long; the cap only trims a track that
    // decoded a few samples past the last frame.
    '-t', String(duration),
    '-movflags', '+faststart',
    ...METADATA_FREE,
    destPath,
  ]);

  return destPath;
}

/** Resolves a track filename to a path inside assets/music, or null. */
export function trackPathFor(name: string | undefined): string | null {
  if (!name) return null;
  const file = path.join(PATHS.music, path.basename(name));
  return fs.existsSync(file) ? file : null;
}
