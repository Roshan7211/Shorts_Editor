import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';

/**
 * Thin ffmpeg/ffprobe wrappers. No fluent-ffmpeg — the filter graphs are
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
 * Output flags that leave nothing identifying in the container: no inherited
 * tags or chapters, and no encoder or muxer version strings. Spread into every
 * final output, so an ad carries no trace of the machine or the tools.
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
          `Could not run "${bin}". Run "npm run doctor" to see what is missing — ${err.message}`,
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

function ffprobe(args: string[]): Promise<string> {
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

export async function isFfmpegAvailable(): Promise<boolean> {
  try {
    await run(FFMPEG, ['-version']);
    return true;
  } catch {
    return false;
  }
}
