import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';

/**
 * Thin ffmpeg/ffprobe wrappers. No fluent-ffmpeg — the filter graphs here are
 * hand-written anyway, and raw argv is far easier to debug when a filter fails.
 *
 * Binaries are resolved in order: explicit env override, the static build in
 * vendor/bin, then PATH. The vendored copy exists because Homebrew has no
 * bottle for this macOS/arch combination and would compile ffmpeg from source.
 */

function resolveBinary(name: 'ffmpeg' | 'ffprobe'): string {
  const override = process.env[`${name.toUpperCase()}_PATH`];
  if (override) return override;
  const vendored = path.join(PATHS.vendor, 'bin', name);
  return fs.existsSync(vendored) ? vendored : name;
}

export const FFMPEG = resolveBinary('ffmpeg');
export const FFPROBE = resolveBinary('ffprobe');

/**
 * Output flags that leave nothing identifying in the container.
 *
 * A downloaded source arrives carrying the uploader's title, description,
 * chapter marks and creation time, and ffmpeg copies all of it into the render
 * by default — so a finished Short would otherwise name where it came from and
 * when it was made. `-map_metadata -1` drops the inherited tags, the chapter
 * map drops YouTube's section marks, and `+bitexact` stops the muxer and the
 * encoder writing their own version strings back in.
 *
 * Spread into every output rather than repeated, so a new render site cannot
 * quietly ship the tags again.
 */
export const METADATA_FREE = [
  '-map_metadata', '-1',
  '-map_chapters', '-1',
  '-fflags', '+bitexact',
  '-flags:v', '+bitexact',
  // +bitexact shortens the codec's own tag but does not remove it, and the
  // stream handler survives -map_metadata because the muxer writes it fresh.
  '-metadata:s:v', 'encoder=',
  '-metadata:s:v', 'handler_name=',
  '-metadata:s:a', 'handler_name=',
] as const;

/**
 * What a stripped file still reports: `major_brand`, `minor_version` and
 * `compatible_brands`, plus the generic `VideoHandler` / `SoundHandler` names
 * the MP4 muxer insists on writing. Those are structural container fields,
 * identical on every file ffmpeg produces, and name neither the source nor the
 * machine — measured on a YouTube download, which arrives tagged
 * "ISO Media file produced by Google Inc." and comes out with that gone.
 */

function run(bin: string, args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += String(d)));
    child.stderr.on('data', (d) => (stderr += String(d)));
    child.on('error', (err) =>
      reject(
        new Error(
          `Could not run "${bin}". Run "npm run doctor" for setup help — ${err.message}`,
        ),
      ),
    );
    child.on('close', (code) =>
      code === 0
        ? resolve(stdout.trim())
        : // ffmpeg's useful diagnostics are always at the tail of stderr.
          reject(new Error(`${bin} exited ${code}:\n${stderr.slice(-1500)}`)),
    );
  });
}

export function ffmpeg(args: string[]): Promise<string> {
  // -nostdin stops ffmpeg from swallowing the parent process's stdin.
  return run(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-nostdin', '-y', ...args]);
}

export function ffprobe(args: string[]): Promise<string> {
  return run(FFPROBE, args);
}

export async function probeDuration(file: string): Promise<number> {
  const out = await ffprobe([
    '-v', 'error',
    '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    file,
  ]);
  const seconds = Number.parseFloat(out);
  if (!Number.isFinite(seconds)) throw new Error(`Could not read duration of ${file}`);
  return seconds;
}

export async function probeResolution(file: string): Promise<{ width: number; height: number }> {
  const out = await ffprobe([
    '-v', 'error',
    '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height',
    '-of', 'csv=s=x:p=0',
    file,
  ]);
  const [w, h] = out.split('x').map(Number);
  if (!w || !h) throw new Error(`Could not read resolution of ${file}`);
  return { width: w, height: h };
}

export async function probeSampleRate(file: string): Promise<number> {
  const out = await ffprobe([
    '-v', 'error',
    '-select_streams', 'a:0',
    '-show_entries', 'stream=sample_rate',
    '-of', 'default=nw=1:nk=1',
    file,
  ]);
  const rate = Number.parseInt(out, 10);
  return Number.isFinite(rate) && rate > 0 ? rate : 22050;
}

export async function isFfmpegAvailable(): Promise<boolean> {
  try {
    await run(FFMPEG, ['-version']);
    return true;
  } catch {
    return false;
  }
}

/**
 * Intel Macs have VideoToolbox hardware H.264 encode, which matters a lot on a
 * dual-core machine. Falls back to libx264 when unavailable.
 */
let cachedEncoder: string | null = null;

export async function pickEncoder(): Promise<string> {
  if (cachedEncoder) return cachedEncoder;
  try {
    const out = await run(FFMPEG, ['-hide_banner', '-encoders']);
    cachedEncoder = out.includes('h264_videotoolbox') ? 'h264_videotoolbox' : 'libx264';
  } catch {
    cachedEncoder = 'libx264';
  }
  return cachedEncoder;
}

/**
 * Encoder-appropriate quality flags. The two encoders take different knobs, and
 * the two *purposes* want different quality:
 *
 * - `intermediate` — per-scene clips that get decoded and re-encoded again
 *   during assembly. Kept generous so that second pass isn't compounding
 *   compression artifacts from the first.
 * - `final` — the delivered file. 2.5 Mbps was compared against 8 Mbps at a
 *   100% crop and is visually indistinguishable on this material, at a third
 *   of the size. YouTube re-encodes on upload anyway, so paying for more here
 *   buys nothing but upload time and disk.
 */
export function encoderArgs(encoder: string, purpose: 'intermediate' | 'final' = 'intermediate'): string[] {
  const final = purpose === 'final';

  if (encoder === 'h264_videotoolbox') {
    return final
      ? [
          '-c:v', 'h264_videotoolbox',
          '-b:v', '2.5M', '-maxrate', '3.5M', '-bufsize', '5M',
          '-profile:v', 'high',
        ]
      : ['-c:v', 'h264_videotoolbox', '-b:v', '8M', '-profile:v', 'high'];
  }

  return final
    ? ['-c:v', 'libx264', '-preset', 'medium', '-crf', '23', '-profile:v', 'high']
    : ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-profile:v', 'high'];
}
