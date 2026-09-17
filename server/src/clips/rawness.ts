import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FFMPEG } from '../ffmpeg/run.js';
import { YTDLP, isYtDlpAvailable, ytEnv } from './source.js';
import type { Rawness } from '../types.js';

/**
 * How heavily a clip has already been edited.
 *
 * Editing an edited clip means your captions land on top of theirs, their logo
 * stays in frame and their crop is baked in. This measures that before you
 * commit to a download: burned-in captions are bright, high-contrast text
 * present on most frames, which is easy to separate from footage that merely
 * happens to contain some text.
 *
 * It samples a few seconds rather than the whole clip — enough to tell a
 * permanent overlay from an incidental one, cheap enough to run while browsing.
 *
 * Known limit: it measures *text on screen*, not authorship. A screen-share or
 * a scoreboard reads as heavily edited when nothing was added in post. It is a
 * reliable signal for talking-head footage and a poor one for anything else.
 */

const SAMPLE_SECONDS = 6;

/**
 * Above this share of frames carrying text, a source is someone's finished
 * edit rather than footage. Exported so the callers that refuse a download and
 * the UI that explains why cannot drift apart from the verdict.
 */
export const EDITED_ABOVE = 0.35;
const LIGHT_ABOVE = 0.08;

function run(bin: string, args: string[], timeoutMs = 60_000): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { env: ytEnv() });
    const chunks: Buffer[] = [];
    let err = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => {
      clearTimeout(timer);
      code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error(err.slice(-400)));
    });
  });
}

export async function measureRawness(url: string): Promise<Rawness> {
  if (!isYtDlpAvailable()) throw new Error('yt-dlp is not installed.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rawness-'));
  const file = path.join(dir, 'sample.mp4');
  try {
    // Only the middle few seconds: titles and end cards sit at the edges of a
    // clip and would each bias the answer in a different direction.
    await run(YTDLP, [
      // At least 480 tall. An earlier version accepted whatever was smallest
      // and landed on a 240x426 copy, where quarter-scale analysis left text
      // too small to register — a heavily captioned clip scored 0%.
      url, '-f', 'bv*[height>=480][height<=720]/bv*[height<=720]/bv*/b',
      '--download-sections', `*5-${5 + SAMPLE_SECONDS}`,
      '--force-keyframes-at-cuts', '-o', file, '--no-warnings', '--quiet',
    ], 90_000);
    if (!fs.existsSync(file)) throw new Error('Nothing downloaded.');

    const probe = (await run(FFMPEG.replace(/ffmpeg$/, 'ffprobe'), [
      '-v', 'error', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height', '-of', 'csv=p=0:nk=1', file,
    ])).toString().trim();
    const [w, h] = probe.split(',').map(Number);
    const width = w || 0;
    const height = h || 0;
    if (!width || !height) throw new Error('Could not read the sample.');

    // Fixed analysis width rather than a fraction of the source: burned
    // captions occupy a roughly constant share of the frame, so a constant
    // analysis size makes the threshold mean the same thing at any resolution.
    const sw = 320;
    const sh = Math.max(64, Math.round((height / width) * sw));
    const raw = await run(FFMPEG, [
      '-hide_banner', '-loglevel', 'error', '-nostdin',
      '-i', file, '-vf', `fps=4,scale=${sw}:${sh},format=gray`,
      '-f', 'rawvideo', '-',
    ]);

    const frameSize = sw * sh;
    const frames = Math.floor(raw.length / frameSize);
    let withText = 0;
    for (let f = 0; f < frames; f++) {
      let bright = 0;
      const base = f * frameSize;
      for (let i = 0; i < frameSize; i++) if (raw[base + i]! > 228) bright++;
      if (bright / frameSize > 0.006) withText++;
    }
    const textFrames = frames ? withText / frames : 0;
    return {
      textFrames: Number(textFrames.toFixed(3)),
      // Thresholds from measured examples: a clip channel runs 0.92-0.97,
      // an official show channel's own upload 0.08.
      verdict: textFrames > EDITED_ABOVE ? 'edited' : textFrames > LIGHT_ABOVE ? 'light' : 'raw',
      width,
      height,
    };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
