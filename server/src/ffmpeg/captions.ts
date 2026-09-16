import fs from 'node:fs';
import { VIDEO } from '../config.js';
import type { WordTiming } from '../providers/tts.js';

/**
 * Burned-in captions as ASS.
 *
 * Most Shorts are watched with the sound off, so the captions are the primary
 * channel, not an accessibility extra. The style here is the one that format
 * has converged on: one or two words at a time, very large, high contrast,
 * popping in on the beat of the word.
 *
 * ASS rather than SRT because it carries styling and per-cue animation inside
 * the subtitle file, so the look stays identical on every video without extra
 * ffmpeg arguments. The font must be openly licensed and bundled — a system
 * font would put a licensed typeface into a published video.
 */

export const CAPTION_FONT = 'Bebas Neue';

/**
 * Cards are built by character budget rather than a fixed word count: "a" and
 * "extraordinary" need very different amounts of screen time, and grouping by
 * width keeps each card readable for roughly the same duration.
 */
const CARD_CHAR_BUDGET = 13;
/** Never hold more than this many words, however short they are. */
const CARD_MAX_WORDS = 3;

function toAssTime(seconds: number): string {
  const clamped = Math.max(seconds, 0);
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = Math.floor(clamped % 60);
  const cs = Math.round((clamped - Math.floor(clamped)) * 100);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(
    Math.min(cs, 99),
  ).padStart(2, '0')}`;
}

/** ASS treats braces and backslashes as markup; strip anything that breaks a line. */
function escapeAss(text: string): string {
  return text.replace(/[{}\\]/g, '').replace(/\r?\n/g, ' ').trim();
}

export interface CaptionCue {
  start: number;
  end: number;
  text: string;
  /** Highlights the payoff word in the accent colour. */
  emphasis?: boolean;
}

/** Chunks a scene's word timings into caption cards on an absolute timeline. */
export function cuesFromTimings(timings: WordTiming[], offset: number): CaptionCue[] {
  const cues: CaptionCue[] = [];
  let group: WordTiming[] = [];
  let chars = 0;

  const flush = () => {
    if (!group.length) return;
    const text = group.map((g) => g.word).join(' ');
    cues.push({
      start: offset + group[0]!.start,
      end: offset + group[group.length - 1]!.end,
      text,
      // A card ending a sentence is usually the beat that carries the joke.
      emphasis: /[.!?]$/.test(text),
    });
    group = [];
    chars = 0;
  };

  for (const word of timings) {
    group.push(word);
    chars += word.word.length + 1;
    if (chars >= CARD_CHAR_BUDGET || group.length >= CARD_MAX_WORDS) flush();
  }
  flush();

  return cues;
}

/**
 * Writes the full ASS file. Alignment 2 with a large bottom margin keeps the
 * text above the Shorts UI chrome rather than behind it.
 */
export function writeAssFile(cues: CaptionCue[], destPath: string): string {
  const header = [
    '[Script Info]',
    'ScriptType: v4.00+',
    `PlayResX: ${VIDEO.width}`,
    `PlayResY: ${VIDEO.height}`,
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    // Colours are ASS &HAABBGGRR. Heavy outline so it survives any background.
    `Style: Pop,${CAPTION_FONT},128,&H00FFFFFF,&H000000FF,&H00101010,&H90000000,-1,0,0,0,100,100,3,0,1,9,5,2,70,70,340,1`,
    `Style: Hit,${CAPTION_FONT},136,&H0042C5F5,&H000000FF,&H00101010,&H90000000,-1,0,0,0,100,100,3,0,1,9,5,2,70,70,340,1`,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];

  const events = cues
    .filter((c) => c.end > c.start && c.text.trim())
    .map((c) => {
      // Overshoot-and-settle scale pop. The card lands slightly oversized then
      // snaps back, which is what makes the word feel struck rather than faded.
      const pop =
        '{\\fad(0,50)' +
        '\\t(0,70,\\fscx116\\fscy116)' +
        '\\t(70,150,\\fscx100\\fscy100)}';
      return (
        `Dialogue: 0,${toAssTime(c.start)},${toAssTime(c.end)},` +
        `${c.emphasis ? 'Hit' : 'Pop'},,0,0,0,,${pop}${escapeAss(c.text).toUpperCase()}`
      );
    });

  fs.writeFileSync(destPath, [...header, ...events, ''].join('\n'), 'utf8');
  return destPath;
}
