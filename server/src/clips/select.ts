import type { Word } from './source.js';

/**
 * Picking which moments become Shorts.
 *
 * YouTube's ASR annotates non-speech audio in brackets — [Laughter],
 * [Applause], [हंसी] — and for anything with an audience that annotation is a
 * far better highlight signal than a language model reading the transcript. It
 * is a record of how the room actually reacted, at the moment it reacted.
 */

/** Reaction weights. Laughter dominates deliberately — see `scoreWindow`. */
const WEIGHTS: { test: RegExp; weight: number; laugh?: boolean }[] = [
  { test: /laugh|हंसी|hns|हँसी|rire|risa/i, weight: 5, laugh: true },
  // A bleep is a censored punchline: reliable comedy, no matter the language.
  { test: /^[\s_]+$/, weight: 2 },
  { test: /applause|प्रशंसा|तालिय/i, weight: 1 },
  { test: /cheer|हौसला|whoop|scream|चीख/i, weight: 0.8 },
  // Music marks a performance, not a joke. Scored at zero rather than dropped
  // so a musical act cannot win a slot on crowd noise alone.
  { test: /music|संगीत|singing/i, weight: 0 },
];

const isTag = (w: string) => w.startsWith('[') && w.endsWith(']');

function tagWeight(tag: string): { weight: number; laugh: boolean } {
  const inner = tag.slice(1, -1);
  for (const rule of WEIGHTS) {
    if (rule.test.test(inner)) return { weight: rule.weight, laugh: rule.laugh ?? false };
  }
  // An unrecognised annotation is still audience noise, just not identifiable.
  return { weight: 0.5, laugh: false };
}

export interface Window {
  start: number;
  score: number;
  laughs: number;
  words: number;
}

const WINDOW = 45;
const STEP = 5;
/** Below this the window is crowd noise over a performance, not a bit with jokes. */
const MIN_WORDS = 45;
const MIN_LAUGHS = 2;
/** Chosen windows must be this far apart, so two picks are never the same joke. */
const MIN_GAP = 75;

/**
 * Ranks every 45-second window in the source.
 *
 * The score is reaction weight scaled by how much talking the window contains.
 * Without that scaling the top of the list fills with applause for musical acts
 * and "make some noise for..." introductions — measured on a real episode, the
 * two highest raw-density windows were a dance break and the sponsor read.
 */
export function rankWindows(words: Word[], duration: number): Window[] {
  const reactions: { t: number; weight: number; laugh: boolean }[] = [];
  const speech: number[] = [];
  for (const { t, w } of words) {
    if (isTag(w)) {
      const { weight, laugh } = tagWeight(w);
      if (weight > 0 || laugh) reactions.push({ t, weight, laugh });
    } else {
      speech.push(t);
    }
  }

  const out: Window[] = [];
  for (let s = 0; s + WINDOW < duration; s += STEP) {
    const e = s + WINDOW;
    let score = 0;
    let laughs = 0;
    for (const r of reactions) {
      if (r.t >= s && r.t < e) {
        score += r.weight;
        if (r.laugh) laughs += 1;
      }
    }
    const nWords = speech.filter((t) => t >= s && t < e).length;
    if (nWords < MIN_WORDS || laughs < MIN_LAUGHS) continue;
    out.push({ start: s, score: score * Math.min(nWords / 90, 1), laughs, words: nWords });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** Highest-scoring windows that don't sit on top of each other. */
export function pickWindows(ranked: Window[], count: number): Window[] {
  const picked: Window[] = [];
  for (const w of ranked) {
    if (picked.every((p) => Math.abs(w.start - p.start) >= MIN_GAP)) picked.push(w);
    if (picked.length >= count) break;
  }
  return picked.sort((a, b) => a.start - b.start);
}

/**
 * Moves a cut to the nearest gap between spoken words.
 *
 * A boundary landing inside a word clips a syllable, which is the single most
 * obvious tell of an automated cut. Starts move to just after a gap; ends move
 * to just into one, so the last word finishes and its laugh has room to land.
 */
export function snap(target: number, speech: number[], mode: 'start' | 'end', win = 4): number {
  const gaps: [number, number][] = [];
  for (let i = 0; i < speech.length - 1; i++) {
    const a = speech[i]!;
    const b = speech[i + 1]!;
    if (b - a >= 0.45 && a >= target - win && a <= target + win) gaps.push([a, b]);
  }
  if (!gaps.length) return target;
  const best = gaps.reduce((acc, g) =>
    Math.abs((mode === 'start' ? g[1] : g[0]) - target) <
    Math.abs((mode === 'start' ? acc[1] : acc[0]) - target)
      ? g
      : acc,
  );
  return mode === 'start'
    ? Math.max(0, Number((best[1] - 0.1).toFixed(2)))
    : Number((best[0] + 0.35).toFixed(2));
}

/** The spoken text inside a range, tags removed — what the title pass reads. */
export function transcriptOf(words: Word[], start: number, end: number): string {
  return words
    .filter((x) => x.t >= start && x.t <= end && !isTag(x.w))
    .map((x) => x.w)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}
