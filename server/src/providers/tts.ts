import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PATHS } from '../config.js';
import { ffmpeg, probeDuration, probeSampleRate } from '../ffmpeg/run.js';
import { prosodyFor, type Prosody } from './prosody.js';

/** Runs a command, feeding `input` on stdin, and rejects on a non-zero exit. */
function runWithStdin(bin: string, args: string[], input: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['pipe', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => {
      stderr += String(d);
    });
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`${path.basename(bin)} exited ${code}: ${stderr.slice(-500)}`)),
    );
    child.stdin.write(input);
    child.stdin.end();
  });
}

/**
 * Piper TTS — MIT licensed, runs locally on CPU, free for commercial use.
 * Chosen over edge-tts, which is an unofficial wrapper around a Microsoft
 * endpoint whose terms don't clearly permit commercial use.
 *
 * Tradeoff: Piper emits audio only — no word-boundary events. Caption timings
 * are therefore estimated (see estimateWordTimings) rather than measured.
 */

export const PIPER = {
  bin: path.join(PATHS.vendor, 'piper-venv', 'bin', 'piper'),
  dataDir: path.join(PATHS.vendor, 'piper-voices'),
  defaultVoice: 'en_US-amy-medium',
};

export function isPiperAvailable(): boolean {
  return fs.existsSync(PIPER.bin);
}

export function listVoices(): string[] {
  if (!fs.existsSync(PIPER.dataDir)) return [];
  return fs
    .readdirSync(PIPER.dataDir)
    .filter((f) => f.endsWith('.onnx'))
    .map((f) => f.replace(/\.onnx$/, ''));
}

export interface WordTiming {
  word: string;
  start: number;
  end: number;
}

/**
 * Distributes the measured audio duration across words, weighting by character
 * count and adding a pause after sentence-final punctuation. Piper gives us no
 * real alignment, so this is an approximation — good to roughly ±150ms, which
 * is fine for burned-in Shorts captions but not for lip-sync.
 */
export function estimateWordTimings(text: string, totalDuration: number): WordTiming[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length || totalDuration <= 0) return [];

  // A trailing comma or period buys extra time; Piper actually pauses there.
  const weights = words.map((w) => {
    const base = Math.max(w.replace(/[^\w']/g, '').length, 1);
    const pause = /[.!?]$/.test(w) ? 4 : /[,;:]$/.test(w) ? 2 : 0;
    return base + pause;
  });

  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const timings: WordTiming[] = [];
  let cursor = 0;

  words.forEach((word, i) => {
    const span = (weights[i]! / totalWeight) * totalDuration;
    timings.push({ word, start: cursor, end: cursor + span });
    cursor += span;
  });

  return timings;
}

/**
 * Works out a global delivery-rate multiplier that lands a script inside the
 * target duration band.
 *
 * The writer is given a word budget, but models miss it, and Piper's pace
 * varies with punctuation and sentence length. So: synthesize once at rate 1.0,
 * measure the real total, then re-synthesize at a corrected rate if we're
 * outside the band. Clamped hard — past about ±18% Piper starts sounding
 * obviously sped-up or drugged, and a slightly-long video beats a silly one.
 */
export function rateCorrection(
  measuredSeconds: number,
  minSeconds: number,
  maxSeconds: number,
): number | null {
  if (measuredSeconds <= 0) return null;
  if (measuredSeconds >= minSeconds && measuredSeconds <= maxSeconds) return null;

  // Aim for the middle of the band, not the edge, so small drift stays inside.
  const target = (minSeconds + maxSeconds) / 2;
  // lengthScale > 1 slows Piper down, so the ratio is target/measured.
  const raw = target / measuredSeconds;
  const clamped = Math.min(Math.max(raw, 0.82), 1.18);

  // Not worth a full re-synthesis for a couple of percent.
  return Math.abs(clamped - 1) < 0.03 ? null : Number(clamped.toFixed(3));
}

/** Synthesizes one scene's narration to WAV and returns its real duration. */
/**
 * Shifts pitch without changing duration: resample to move pitch, then
 * time-stretch back. atempo only accepts 0.5-2.0 per filter, but the factors
 * here are far inside that range.
 */
async function shiftPitch(file: string, semitones: number): Promise<void> {
  if (Math.abs(semitones) < 0.1) return;

  // Read the real rate rather than assuming: medium/high Piper voices are
  // 22050Hz but the low-quality ones are 16000Hz, and a wrong rate here shifts
  // speed as well as pitch.
  const sampleRate = await probeSampleRate(file);
  const ratio = Math.pow(2, semitones / 12);
  const tmp = file.replace(/\.wav$/, '.pitched.wav');

  await ffmpeg([
    '-i', file,
    '-af',
    `asetrate=${sampleRate}*${ratio.toFixed(5)},aresample=${sampleRate},` +
      `atempo=${(1 / ratio).toFixed(5)}`,
    tmp,
  ]);
  fs.renameSync(tmp, file);
}

export async function synthesize(args: {
  text: string;
  destPath: string;
  voice?: string;
  /** >1 slows the voice down. Piper's default pace is slightly fast for Shorts. */
  lengthScale?: number;
  /** Line emotion — shapes pace, variability and pitch. */
  emotion?: string;
  /** Per-character offset so two characters don't deliver identically. */
  seed?: number;
}): Promise<{ path: string; duration: number; timings: WordTiming[] }> {
  const { text, destPath, voice = PIPER.defaultVoice, lengthScale = 1.0, emotion, seed } = args;
  const prosody: Prosody = prosodyFor(emotion ?? 'neutral', lengthScale, seed ?? 0);

  if (!isPiperAvailable()) {
    throw new Error(
      `Piper is not installed at ${PIPER.bin}. Run: npm run doctor for setup instructions.`,
    );
  }

  fs.mkdirSync(path.dirname(destPath), { recursive: true });

  await runWithStdin(
    PIPER.bin,
    [
      '-m', voice,
      '--data-dir', PIPER.dataDir,
      '--length-scale', prosody.rate.toFixed(3),
      // Piper's variability knobs. Left at defaults every line sounds identical;
      // moving them per emotion is most of what makes this read as speech.
      '--noise-scale', prosody.noise.toFixed(3),
      '--noise-w-scale', prosody.noiseW.toFixed(3),
      // A little tail silence keeps scene cuts from clipping the last word.
      '--sentence-silence', '0.35',
      '-f', destPath,
    ],
    text,
  );

  if (!fs.existsSync(destPath)) {
    throw new Error(`Piper produced no output for: "${text.slice(0, 60)}..."`);
  }

  await shiftPitch(destPath, prosody.pitch);

  const duration = await probeDuration(destPath);
  return { path: destPath, duration, timings: estimateWordTimings(text, duration) };
}
