import fs from 'node:fs';
import path from 'node:path';
import { PATHS, VIDEO } from '../config.js';
import { METADATA_FREE, ffmpeg, pickEncoder, encoderArgs } from './run.js';
import { CAPTION_FONT } from './captions.js';
import type { StylePreset } from '../types.js';

/**
 * Final mux: clips + narration + captions + optional music, with the channel's
 * signature colour grade applied uniformly.
 *
 * The grade is the part that makes ten independently generated scenes read as
 * one film. It's deterministic and identical on every upload, which is what
 * gives the channel a visual fingerprint a prompt alone can't.
 */

/** ffmpeg needs single quotes escaped inside a concat manifest. */
function concatManifest(files: string[], destPath: string): string {
  const body = files.map((f) => `file '${f.replace(/'/g, "'\\''")}'`).join('\n');
  fs.writeFileSync(destPath, body + '\n', 'utf8');
  return destPath;
}

/** Escapes a path for use inside an ffmpeg filter argument. */
function escapeFilterPath(p: string): string {
  return p.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

function gradeFilters(style: StylePreset): string[] {
  const { contrast, saturation, gamma, grain, vignette } = style.grade;
  const filters = [
    `eq=contrast=${contrast}:saturation=${saturation}:gamma=${gamma}`,
  ];
  // Temporal grain (allf=t+u) so it shimmers like film rather than sitting static.
  if (grain > 0) filters.push(`noise=alls=${grain}:allf=t+u`);
  if (vignette) filters.push('vignette=PI/5');
  return filters;
}

export async function assembleVideo(args: {
  clipPaths: string[];
  audioPaths: string[];
  assPath: string | null;
  musicPath: string | null;
  destPath: string;
  style: StylePreset;
  workDir: string;
}): Promise<string> {
  const { clipPaths, audioPaths, assPath, musicPath, destPath, style, workDir } = args;

  if (!clipPaths.length) throw new Error('Nothing to assemble — no clips were produced.');

  const videoList = concatManifest(clipPaths, path.join(workDir, 'clips.txt'));
  const audioList = concatManifest(audioPaths, path.join(workDir, 'audio.txt'));

  const inputs: string[] = [
    '-f', 'concat', '-safe', '0', '-i', videoList,
    '-f', 'concat', '-safe', '0', '-i', audioList,
  ];
  if (musicPath) inputs.push('-stream_loop', '-1', '-i', musicPath);

  // ---- video chain ----
  const videoSteps = [...gradeFilters(style)];
  if (assPath) {
    // fontsdir points at the bundled OFL font so rendering doesn't depend on
    // whatever happens to be installed on this machine.
    videoSteps.push(
      `subtitles='${escapeFilterPath(assPath)}':fontsdir='${escapeFilterPath(PATHS.fonts)}'`,
    );
  }
  videoSteps.push('format=yuv420p');

  // ---- audio chain ----
  const audioSteps: string[] = [];
  let audioOut = '[aout]';

  if (musicPath) {
    audioSteps.push(
      '[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[narr][key]',
      '[2:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.18[bed]',
      // Real ducking: the narration drives a compressor on the music bed.
      '[bed][key]sidechaincompress=threshold=0.03:ratio=12:attack=20:release=400[ducked]',
      '[narr][ducked]amix=inputs=2:duration=first:dropout_transition=0[aout]',
    );
  } else {
    audioSteps.push(
      '[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[aout]',
    );
  }

  const filterComplex = [`[0:v]${videoSteps.join(',')}[vout]`, ...audioSteps].join(';');

  const encoder = await pickEncoder();

  await ffmpeg([
    ...inputs,
    '-filter_complex', filterComplex,
    '-map', '[vout]',
    '-map', audioOut,
    ...encoderArgs(encoder, 'final'),
    '-r', String(VIDEO.fps),
    '-c:a', 'aac',
    '-b:a', '192k',
    '-ar', '48000',
    // Narration length defines the video; music is looped and cut to fit.
    '-shortest',
    '-movflags', '+faststart',
    ...METADATA_FREE,
    destPath,
  ]);

  return destPath;
}
