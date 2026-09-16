import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { FFMPEG } from '../ffmpeg/run.js';

/**
 * Searching for and fetching music.
 *
 * yt-dlp is already vendored for the clipping pipeline, so this borrows it
 * rather than adding a second downloader with its own certificate problems.
 * Search returns metadata only — nothing is downloaded until a track is picked.
 */

const YTDLP = path.join(PATHS.vendor, 'clip-venv', 'bin', 'yt-dlp');
const VENV_PYTHON = path.join(PATHS.vendor, 'clip-venv', 'bin', 'python');

/** macOS Python ships without a CA bundle; certifi's is in the same venv. */
let certPath: string | null = null;
function ytEnv(): NodeJS.ProcessEnv {
  if (certPath === null) {
    try {
      certPath = String(
        execFileSync(VENV_PYTHON, ['-c', 'import certifi;print(certifi.where())'], {
          encoding: 'utf8',
        }),
      ).trim();
    } catch {
      certPath = '';
    }
  }
  return certPath
    ? { ...process.env, SSL_CERT_FILE: certPath, REQUESTS_CA_BUNDLE: certPath }
    : process.env;
}

function run(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(YTDLP)) {
      return reject(new Error('yt-dlp is not installed — music search needs vendor/clip-venv.'));
    }
    const child = spawn(YTDLP, args, { env: ytEnv() });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => (out += String(d)));
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', (e) => reject(new Error(`Could not run yt-dlp — ${e.message}`)));
    child.on('close', (code) =>
      code === 0 ? resolve(out) : reject(new Error(err.slice(-800) || `yt-dlp exited ${code}`)),
    );
  });
}

/** One JSON document per line for a flat search. */
export async function ytdlpJson(args: string[]): Promise<Record<string, unknown>[]> {
  const out = await run(args);
  return out
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      try {
        return JSON.parse(l) as Record<string, unknown>;
      } catch {
        return null;
      }
    })
    .filter((j): j is Record<string, unknown> => j !== null);
}

/**
 * Downloads a track's audio into assets/music as mp3.
 *
 * Converted with the vendored ffmpeg rather than yt-dlp's own extractor, which
 * looks for ffmpeg on PATH and silently leaves a .webm behind when it is not
 * there — as it is not, here.
 */
export async function fetchAudio(videoId: string, slug: string): Promise<string> {
  fs.mkdirSync(PATHS.music, { recursive: true });
  const tmp = path.join(PATHS.music, `.${slug}.download`);
  await run([
    '-f', 'ba',
    '--no-warnings',
    '-o', `${tmp}.%(ext)s`,
    `https://www.youtube.com/watch?v=${videoId}`,
  ]);

  const downloaded = fs
    .readdirSync(PATHS.music)
    .map((f) => path.join(PATHS.music, f))
    .find((f) => path.basename(f).startsWith(`.${slug}.download`));
  if (!downloaded) throw new Error('The download produced no file.');

  const dest = path.join(PATHS.music, `${slug}.mp3`);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(FFMPEG, [
      '-hide_banner', '-loglevel', 'error', '-nostdin', '-y',
      '-i', downloaded, '-vn', '-c:a', 'libmp3lame', '-q:a', '4', dest,
    ]);
    let err = '';
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`Conversion failed: ${err.slice(-500)}`)),
    );
  });
  fs.rmSync(downloaded, { force: true });
  return path.basename(dest);
}

/** Decodes a track to 8kHz mono PCM, for waveform peaks. */
export function rawPcm(file: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(FFMPEG, [
      '-hide_banner', '-loglevel', 'error', '-nostdin',
      '-i', file, '-ac', '1', '-ar', '8000', '-f', 's16le', '-',
    ]);
    const chunks: Buffer[] = [];
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.on('error', reject);
    child.on('close', () => resolve(Buffer.concat(chunks)));
  });
}
