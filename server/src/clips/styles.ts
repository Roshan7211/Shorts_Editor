import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import type { ClipStyle } from '../types.js';

/**
 * The three edit treatments.
 *
 * Each one is copied from a reference Short whose geometry was measured rather
 * than eyeballed — mid-tone density per row across every other frame of the
 * reference, which separates picture from text-on-black. The percentages in
 * each builder are those measurements.
 *
 * They are deliberately different edits, not three skins of one edit: what
 * makes a moment work as a Short differs with what the footage is doing, which
 * is what `pickStyle` decides.
 */

export const W = 1080;
export const H = 1920;

const FONT = {
  /** Headlines and static captions. */
  sans: path.join(PATHS.fonts, 'Poppins-Bold.ttf'),
  /** Karaoke captions in the headline treatment. */
  serif: path.join(PATHS.fonts, 'PlayfairDisplay-Bold.ttf'),
  /** Condensed caps for the cinematic treatment, and the footer wordmark. */
  condensed: path.join(PATHS.fonts, 'BebasNeue-Regular.ttf'),
  devanagari: path.join(PATHS.fonts, 'NotoSansDevanagari-Static-Bold.ttf'),
};

/**
 * Joins a treatment's filters, standing in `null` when there are none.
 *
 * Dropping the text can empty the list, and `[in][out]` with nothing between
 * the labels does not parse. `null` is the pass-through filter and keeps the
 * graph shaped the same either way.
 */
const chain = (parts: string[]) => (parts.length ? parts.join(',') : 'null');

/** ffmpeg filter syntax treats these as structure; caption text must not. */
export const esc = (p: string) =>
  p.replace(/\\/g, '\\\\').replace(/:/g, '\\:').replace(/'/g, "\\'");

const hasDevanagari = (s: string) => /[\u0900-\u097F]/.test(s);

/** Bebas and Playfair carry no Indic glyphs, so unromanised text falls back. */
function faceFor(preferred: keyof typeof FONT, text: string): string {
  if (hasDevanagari(text) && preferred !== 'devanagari') return FONT.devanagari;
  return FONT[preferred];
}

export interface StyleCard {
  start: number;
  end: number;
  text: string;
  hit: boolean;
}

export interface StyleInput {
  /** Source geometry, already probed. */
  srcW: number;
  srcH: number;
  /** Fraction of source height to keep, < 1 when the source burns its own subs. */
  keep: number;
  cards: StyleCard[];
  /** Written across the top in the headline treatment, and used as the static
   *  caption in the close-up one. */
  title: string;
  /** Small wordmark along the bottom edge. */
  footer: string;
  cardsDir: string;
  slug: string;
  /**
   * Burn the text layers in.
   *
   * Every treatment here was modelled on a reference Short, and all three
   * references carried captions, so the text was welded into the look. That
   * left no way to ask for the framing, bands and grade on their own — which
   * is what you want when the clip is headed for the editor, or when the
   * source already carries captions of its own.
   */
  captions: boolean;
}

/** Writes caption text to a file — inline `text=` cannot survive two levels of
 *  filter parsing once a caption contains punctuation. */
function textFile(dir: string, slug: string, tag: string, text: string): string {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${slug}-${tag}.txt`);
  fs.writeFileSync(file, text, 'utf8');
  return file;
}

function drawtext(args: Record<string, string | number>): string {
  return (
    'drawtext=' +
    Object.entries(args)
      .map(([k, v]) => `${k}=${v}`)
      .join(':')
  );
}

/**
 * Greedy wrap by estimated advance width.
 *
 * drawtext cannot wrap, and it reports no metrics back, so line breaks have to
 * be decided here. Poppins Bold averages close to 0.55em across mixed-case
 * text, which is accurate enough to keep a two-line headline inside the margins.
 */
function wrapAt(text: string, fontSize: number, maxWidth: number): string[] {
  const budget = Math.max(8, Math.floor(maxWidth / (fontSize * 0.55)));
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length > budget && line) {
      lines.push(line);
      line = word;
    } else {
      line = candidate;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Wraps to at most `maxLines`, shrinking the type until it fits.
 *
 * Truncating instead would silently drop the end of a headline, which is
 * usually where the payoff sits — an earlier build cut "Lokhandwala clothes"
 * off the end of a title and the remaining words made no sense on their own.
 */
export function fit(
  text: string,
  maxWidth: number,
  maxLines: number,
  startSize: number,
  minSize = Math.round(startSize * 0.62),
): { lines: string[]; size: number } {
  for (let size = startSize; size > minSize; size -= 2) {
    const lines = wrapAt(text, size, maxWidth);
    if (lines.length <= maxLines) return { lines, size };
  }
  // Nothing fits: set at the floor and let it run to as many lines as it needs
  // rather than losing words.
  return { lines: wrapAt(text, minSize, maxWidth), size: minSize };
}

/**
 * Where to take the crop window from, vertically.
 *
 * Cropping from the top of the usable region biases every frame upward: this
 * show stages faces around 52% of frame height, and a window anchored at y=0
 * fills its upper half with ceiling and curtain. Anchoring on a focus point and
 * clamping into the region that survives the subtitle trim keeps heads in frame.
 */
function windowY(srcH: number, usableH: number, cropH: number, focus = 0.52): number {
  const centred = Math.round(srcH * focus - cropH / 2);
  return Math.max(0, Math.min(centred, usableH - cropH));
}

/** Per-word karaoke, one card at a time, with the pop from captions.ts. */
function karaoke(
  cards: StyleCard[],
  offset: number,
  y: number,
  size: number,
  face: keyof typeof FONT,
  colour: string,
  hitColour: string,
  dir: string,
  slug: string,
  transform: (s: string) => string = (s) => s,
): string[] {
  const parts: string[] = [];
  cards.forEach((c, i) => {
    const s = Number((c.start - offset).toFixed(3));
    const e = Number((c.end - offset).toFixed(3));
    if (e <= s) return;
    const text = transform(c.text.trim());
    if (!text) return;
    const file = textFile(dir, slug, `k${String(i).padStart(3, '0')}`, text);
    const base = c.hit ? Math.round(size * 1.06) : size;
    const popEnd = Math.min(s + 0.07, e);
    for (const [px, a, b] of [
      [Math.round(base * 1.12), s, popEnd],
      [base, popEnd, e],
    ] as [number, number, number][]) {
      if (b <= a) continue;
      parts.push(
        drawtext({
          fontfile: `'${esc(faceFor(face, text))}'`,
          textfile: `'${esc(file)}'`,
          fontcolor: c.hit ? hitColour : colour,
          fontsize: px,
          borderw: 6,
          bordercolor: '0x0A0A0A',
          shadowx: 0,
          shadowy: 3,
          shadowcolor: '0x000000A0',
          x: '(w-tw)/2',
          y: `${y}-th/2`,
          enable: `'between(t,${a},${b})'`,
        }),
      );
    }
  });
  return parts;
}

/**
 * Style A — headline. Modelled on a single-shot clip with a stated premise.
 *
 * Measured from the reference: picture band 55% of frame height, 9% of headroom
 * above it for the headline, 36% below for captions and the wordmark, all on
 * true black — bottom-decile mid-tone density measured 0.000, so this is a flat
 * black ground rather than the blurred fill the default treatment uses.
 *
 * Chosen for a moment that can be *stated*: the headline does the setup, so the
 * clip only has to deliver the payoff.
 */
function headline(input: StyleInput): string {
  const { srcW, srcH, keep } = input;
  // A 4:3 crop rather than the full width: this treatment is picked for
  // single-speaker moments, and the extra height is what keeps the picture
  // band near the reference's proportion instead of a thin letterbox.
  const usableH = Math.round(srcH * keep);
  // Slightly inside the usable band so there is room to sit the window on the
  // faces rather than on the lighting rig above them.
  const cropH = Math.round(usableH * 0.92);
  const cropW = Math.min(srcW, Math.round(cropH * 1.34));
  const cropY = windowY(srcH, usableH, cropH);
  const bandH = Math.round((cropH * W) / cropW / 2) * 2;
  const bandY = 470;

  const parts: string[] = [];
  const head = fit(input.title, W - 150, 2, 62);
  if (input.captions) head.lines.forEach((line, i) => {
    parts.push(
      drawtext({
        fontfile: `'${esc(faceFor('sans', line))}'`,
        textfile: `'${esc(textFile(input.cardsDir, input.slug, `h${i}`, line))}'`,
        fontcolor: 'white',
        fontsize: head.size,
        // A soft dark halo rather than an outline: the reference sets its
        // headline on black, where an outline would be invisible anyway, but
        // the halo keeps it readable if the picture ever rides up behind it.
        shadowx: 0,
        shadowy: 2,
        shadowcolor: '0x000000C0',
        x: '(w-tw)/2',
        y: 150 + i * Math.round(head.size * 1.35),
      }),
    );
  });

  if (input.captions) {
    parts.push(
      ...karaoke(
        input.cards, 0, bandY + bandH + 180, 76, 'serif', 'white', 'white',
        input.cardsDir, input.slug,
      ),
    );
  }

  if (input.captions && input.footer) {
    parts.push(
      drawtext({
        fontfile: `'${esc(FONT.condensed)}'`,
        textfile: `'${esc(textFile(input.cardsDir, input.slug, 'foot', input.footer.toUpperCase()))}'`,
        fontcolor: 'white@0.5',
        fontsize: 34,
        x: '(w-tw)/2',
        y: 1740,
      }),
    );
  }

  return (
    `[0:v]crop=${cropW}:${cropH}:${Math.round((srcW - cropW) / 2)}:${cropY},` +
    `scale=${W}:${bandH}:flags=lanczos,` +
    // Padded onto black rather than composited over a blurred copy: the
    // reference's ground is flat black and the contrast is the point.
    `pad=${W}:${H}:0:${bandY}:black[comp];` +
    `[comp]${chain(parts)}[v]`
  );
}

/**
 * Style B — close-up. Modelled on a fast multi-camera exchange.
 *
 * Measured: picture fills the lower 78% of the frame with a black band across
 * the top 19%. No karaoke at all — one static line held for the whole clip,
 * which works because the cutting already carries the pace.
 *
 * The crop is aggressive, keeping about 72% of a 16:9 frame's width. That is
 * only safe on close-ups, which is exactly the footage `pickStyle` sends here.
 */
function closeup(input: StyleInput): string {
  const { srcW, srcH, keep } = input;
  const bandH = Math.round(H * 0.78 / 2) * 2;
  const usableH = Math.round(srcH * keep);
  // Tighter than the usable band on purpose: this is the close-up treatment,
  // and using the whole trimmed height puts the subject in the bottom third.
  const cropH = Math.round(usableH * 0.84);
  const cropW = Math.min(srcW, Math.round((cropH * W) / bandH));
  const cropY = windowY(srcH, usableH, cropH);

  const parts: string[] = [];
  const head = fit(input.title, W - 130, 2, 54);
  if (input.captions) head.lines.forEach((line, i) => {
    parts.push(
      drawtext({
        fontfile: `'${esc(faceFor('sans', line))}'`,
        textfile: `'${esc(textFile(input.cardsDir, input.slug, `s${i}`, line))}'`,
        fontcolor: 'white',
        fontsize: head.size,
        borderw: 5,
        bordercolor: '0x0A0A0A',
        shadowx: 0,
        shadowy: 3,
        shadowcolor: '0x000000B0',
        x: '(w-tw)/2',
        // Sat low in the frame, clear of faces and above the Shorts UI.
        y: 1500 + i * Math.round(head.size * 1.3),
      }),
    );
  });

  return (
    `[0:v]crop=${cropW}:${cropH}:${Math.round((srcW - cropW) / 2)}:${cropY},` +
    `scale=${W}:${bandH}:flags=lanczos,` +
    `pad=${W}:${H}:0:${H - bandH}:black[comp];` +
    `[comp]${chain(parts)}[v]`
  );
}

/**
 * Style C — cinematic. Modelled on a heavily treated single-performer clip.
 *
 * Measured: picture in the lower 78%, mirrored and scan-lined reflection bands
 * above and below it, a strong vignette, and yellow uppercase karaoke.
 *
 * The bands are the whole picture squashed and flipped away from itself, not
 * its outermost strips: built from the strips, a stage shot lit against a dark
 * backdrop produced two black bars, because the strips *are* black there. Using
 * the full frame guarantees the bands carry whatever light the shot has.
 *
 * The scanlines are drawn with `drawgrid` at zero column width, which is a
 * cheaper way to get evenly spaced horizontal rules than generating a mask.
 */
function cinematic(input: StyleInput): string {
  const { srcW, srcH, keep } = input;
  const bandH = Math.round(H * 0.66 / 2) * 2;
  const usableH = Math.round(srcH * keep);
  const cropH = Math.round(usableH * 0.9);
  const cropW = Math.min(srcW, Math.round((cropH * W) / bandH));
  const cropY = windowY(srcH, usableH, cropH);
  const bandY = Math.round((H - bandH) / 2);
  const topH = bandY;
  const botH = H - bandY - bandH;

  const parts: string[] = input.captions
    ? karaoke(
        input.cards, 0, bandY + bandH - 150, 72, 'condensed', '0xF5E14A', '0xFFFFFF',
        input.cardsDir, input.slug,
        (s) => s.toUpperCase(),
      )
    : [];

  if (input.captions && input.footer) {
    parts.push(
      drawtext({
        fontfile: `'${esc(FONT.condensed)}'`,
        textfile: `'${esc(textFile(input.cardsDir, input.slug, 'foot', input.footer))}'`,
        fontcolor: 'white@0.75',
        fontsize: 44,
        shadowx: 0,
        shadowy: 3,
        shadowcolor: '0x000000C0',
        x: '(w-tw)/2',
        y: bandY - 90,
      }),
    );
  }

  return (
    `[0:v]crop=${cropW}:${cropH}:${Math.round((srcW - cropW) / 2)}:${cropY},` +
    `scale=${W}:${bandH}:flags=lanczos,split=3[main][refT][refB];` +
    // Reflections: the whole picture squashed into the band and flipped away
    // from it, so the band always carries the lit part of the shot. Dimmed
    // enough to read as a treatment, then ruled with scanlines.
    `[refT]scale=${W}:${topH},vflip,gblur=sigma=10,eq=brightness=-0.14:saturation=0.75,` +
    `drawgrid=w=0:h=6:t=2:c=black@0.5[top];` +
    `[refB]scale=${W}:${botH},vflip,gblur=sigma=10,eq=brightness=-0.14:saturation=0.75,` +
    `drawgrid=w=0:h=6:t=2:c=black@0.5[bot];` +
    `[main]pad=${W}:${H}:0:${bandY}:black[base];` +
    `[base][top]overlay=0:0[withTop];` +
    `[withTop][bot]overlay=0:${bandY + bandH}[stack];` +
    `[stack]vignette=angle=PI/4.2[vig];` +
    `[vig]${chain(parts)}[v]`
  );
}

const BUILDERS: Record<ClipStyle, (input: StyleInput) => string> = {
  headline,
  closeup,
  cinematic,
};

export function buildGraph(style: ClipStyle, input: StyleInput): string {
  return BUILDERS[style](input);
}

/**
 * Chooses a treatment from what the footage is actually doing.
 *
 * The one measurable difference between the three references was how often the
 * source cuts: the headline reference ran 19 seconds without a single cut, the
 * close-up reference averaged a cut every 2.2 seconds. Cut rate is therefore
 * the signal, because it says whether the pictures or the words are carrying
 * the moment.
 */
export function cutsPerMinute(cuts: number, seconds: number): number {
  return seconds > 0 ? (cuts / seconds) * 60 : 0;
}

/**
 * Assigns a *different* treatment to each clip in a batch.
 *
 * Thresholds alone tend to give one job three of the same edit, because the
 * windows picked out of one source are usually shot the same way — three
 * identical-looking Shorts posted together is the thing this is meant to avoid.
 * Ranking instead of thresholding keeps the same signal (cut rate says whether
 * the pictures or the words carry the moment) while guaranteeing variety: the
 * busiest window takes the treatment that stays out of the way, the stillest
 * takes the one that supplies the words.
 *
 * Beyond three clips there is nothing left to vary, so the rest fall back to
 * the thresholds.
 */
export function assignStyles(clips: { cuts: number; seconds: number }[]): ClipStyle[] {
  const order: ClipStyle[] = ['closeup', 'cinematic', 'headline'];
  const ranked = clips
    .map((c, i) => ({ i, rate: cutsPerMinute(c.cuts, c.seconds) }))
    .sort((a, b) => b.rate - a.rate);

  const out: ClipStyle[] = new Array(clips.length).fill('cinematic');
  ranked.forEach((r, rank) => {
    out[r.i] =
      rank < order.length ? order[rank]! : pickStyle(clips[r.i]!.cuts, clips[r.i]!.seconds);
  });
  return out;
}

export function pickStyle(cuts: number, seconds: number): ClipStyle {
  const perMinute = seconds > 0 ? (cuts / seconds) * 60 : 0;
  // Busy multi-camera exchange: the cutting supplies the pace, so fill the
  // frame and stay out of the way.
  if (perMinute >= 14) return 'closeup';
  // Nearly static: nothing on screen is doing the work, so state the premise
  // and let per-word captions carry the read.
  if (perMinute <= 4) return 'headline';
  return 'cinematic';
}
