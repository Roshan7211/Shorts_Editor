import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { FFMPEG, METADATA_FREE, ffmpeg, probeResolution } from '../ffmpeg/run.js';
import { buildGraph, type StyleCard } from './styles.js';
import type { Word } from './source.js';
import type { ClipStyle } from '../types.js';

/**
 * Cutting one vertical Short out of a downloaded source.
 *
 * Captions go through `drawtext`, not the `ass` filter the generated-Shorts
 * pipeline uses. libass in the vendored ffmpeg was built without HarfBuzz, so
 * Indic vowel signs never attach to their base consonant and every matra
 * renders as a dotted circle. ffmpeg's own drawtext path *is* HarfBuzz-shaped
 * and renders the same string correctly. captions.ts keeps its ASS writer for
 * the pipeline that works with it.
 *
 * Layout lives in styles.ts — this module owns timing, probing and encoding.
 */

const CARD_CHARS = 13;
const CARD_WORDS = 3;
/** The headline treatment sets one word at a time, like its reference. */
const CARD_WORDS_SOLO = 1;

/**
 * Groups words into caption cards by character budget rather than word count,
 * so each card holds roughly the same amount of ink and stays up for roughly
 * the same time — the rule captions.ts uses.
 */
export function cards(
  words: Word[],
  start: number,
  end: number,
  roman: Record<string, string> = {},
  perCard = CARD_WORDS,
): StyleCard[] {
  const out: StyleCard[] = [];
  let group: { t: number; w: string }[] = [];
  let chars = 0;

  const flush = () => {
    if (!group.length) return;
    const text = group.map((g) => g.w).join(' ');
    out.push({
      start: group[0]!.t,
      end: group[group.length - 1]!.t + 0.55,
      text,
      hit: /[।.!?]$/.test(text),
    });
    group = [];
    chars = 0;
  };

  for (const w of words) {
    if (w.t < start || w.t > end) continue;
    if (w.w.startsWith('[')) continue;
    // Romanised where a spelling is known: every reference Short sets Latin
    // script even for Hindi speech, and the display faces carry no Indic glyphs.
    const token = roman[w.w] ?? w.w;
    group.push({ t: w.t, w: token });
    chars += token.length + 1;
    if (chars >= CARD_CHARS || group.length >= perCard) flush();
  }
  flush();

  // A card must clear before the next draws. Word timings from ASR overlap
  // freely, and two drawtext layers alive at once render on top of each other.
  for (let i = 0; i < out.length - 1; i++) {
    out[i]!.end = Math.min(out[i]!.end, out[i + 1]!.start - 0.01);
  }
  return out.filter((c) => c.end > c.start && c.text.trim());
}

export const cardsForStyle = (
  words: Word[], start: number, end: number, roman: Record<string, string>, style: ClipStyle,
) => cards(words, start, end, roman, style === 'headline' ? CARD_WORDS_SOLO : CARD_WORDS);

/**
 * Counts the source's own camera cuts inside a window.
 *
 * This is what chooses a treatment. It is measured on the source rather than
 * guessed from the transcript because it describes what the *pictures* are
 * doing, which is exactly what the transcript cannot say.
 */
export async function countCuts(source: string, start: number, end: number): Promise<number> {
  const out = await new Promise<string>((resolve) => {
    const child = spawn(FFMPEG, [
      '-hide_banner', '-nostdin',
      '-ss', String(start), '-t', String(Math.max(1, end - start)), '-i', source,
      '-filter:v', "select='gt(scene,0.25)',showinfo",
      '-f', 'null', '-',
    ]);
    let err = '';
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', () => resolve(''));
    child.on('close', () => resolve(err));
  });
  return (out.match(/pts_time/g) ?? []).length;
}

/**
 * Looks for the source's own burned-in subtitles.
 *
 * Many shows burn captions and a lower-third into the bottom of the frame.
 * Left in, the finished Short carries two sets of captions saying the same
 * thing, one of them half-cropped. They cannot be detected from a single frame
 * — subtitles blink between lines, and sampling four frames of a 52-minute
 * episode read as clean when 35-78% of frames in fact had them — so this takes
 * one frame a second across a spread and asks what fraction carry bright text
 * in the caption band.
 */
export async function hasBurnedSubtitles(source: string, duration: number): Promise<boolean> {
  const { width, height } = await probeResolution(source);
  const bandY = Math.round(height * 0.86);
  const bandH = Math.max(24, Math.round(height * 0.1));
  // A 3-minute spread from the middle: titles and end cards sit at the edges of
  // a video and would each bias the answer in a different direction.
  const from = Math.max(0, duration / 2 - 90);
  const span = Math.min(180, Math.max(30, duration - from));

  const raw = await new Promise<Buffer>((resolve, reject) => {
    const child = spawn(FFMPEG, [
      '-hide_banner', '-loglevel', 'error', '-nostdin',
      '-ss', String(Math.round(from)), '-t', String(Math.round(span)), '-i', source,
      '-vf', `fps=1,crop=${width}:${bandH}:0:${bandY},format=gray`,
      '-f', 'rawvideo', '-',
    ]);
    const chunks: Buffer[] = [];
    child.stdout.on('data', (d: Buffer) => chunks.push(d));
    child.on('error', reject);
    child.on('close', () => resolve(Buffer.concat(chunks)));
  });

  const frameSize = width * bandH;
  const frames = Math.floor(raw.length / frameSize);
  if (frames === 0) return false;

  let withText = 0;
  for (let f = 0; f < frames; f++) {
    let bright = 0;
    const base = f * frameSize;
    for (let i = 0; i < frameSize; i++) if (raw[base + i]! > 225) bright++;
    // Burned captions are pure white and cover a small but consistent area.
    if (bright / frameSize > 0.004) withText++;
  }
  return withText / frames > 0.15;
}

export interface CutOptions {
  source: string;
  start: number;
  end: number;
  words: Word[];
  roman: Record<string, string>;
  style: ClipStyle;
  title: string;
  footer: string;
  outFile: string;
  cardsDir: string;
  slug: string;
  /** Crop the source's own subtitle band away before fitting. */
  trimBottom: boolean;
  /** Burn the treatment's text layers in. */
  captions: boolean;
}

/**
 * Trim only — no filters at all.
 *
 * Re-encoded rather than stream-copied: a copy can only cut on a keyframe, so
 * the in-point would drift by up to a second and the first frames would be
 * broken. CRF 16 is visually lossless enough to edit against.
 */
export async function rawCut(opts: {
  source: string; start: number; end: number; outFile: string;
}): Promise<void> {
  fs.mkdirSync(path.dirname(opts.outFile), { recursive: true });
  await ffmpeg([
    '-ss', String(opts.start),
    '-t', String(Number((opts.end - opts.start).toFixed(2))),
    '-i', opts.source,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '16',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart',
    ...METADATA_FREE,
    opts.outFile,
  ]);
}

export async function cutClip(opts: CutOptions): Promise<void> {
  const { width, height } = await probeResolution(opts.source);
  const duration = Number((opts.end - opts.start).toFixed(2));

  // Trimming the subtitle band takes the lower-third card with it; both sit
  // below this line on every layout we have seen.
  const keep = opts.trimBottom ? 0.72 : 1;

  const graph = buildGraph(opts.style, {
    srcW: width,
    srcH: height,
    keep,
    cards: cardsForStyle(opts.words, opts.start, opts.end, opts.roman, opts.style)
      // Cards are timed against the source; the graph works from clip zero.
      .map((c) => ({ ...c, start: c.start - opts.start, end: c.end - opts.start })),
    title: opts.title,
    footer: opts.footer,
    cardsDir: opts.cardsDir,
    slug: opts.slug,
    captions: opts.captions,
  });

  fs.mkdirSync(path.dirname(opts.outFile), { recursive: true });
  await ffmpeg([
    '-ss', String(opts.start),
    '-t', String(duration),
    '-i', opts.source,
    '-filter_complex', graph,
    '-map', '[v]', '-map', '0:a:0',
    // No -r: the output inherits the source cadence. Resampling 25 to 30
    // duplicates frames and adds judder on pans for no benefit.
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-level', '4.1',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11',
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000',
    '-movflags', '+faststart',
    ...METADATA_FREE,
    opts.outFile,
  ]);
}
