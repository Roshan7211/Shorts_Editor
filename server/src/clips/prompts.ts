/** Prompt text for the clip-title pass. Shared by both script providers. */

export const TITLE_SYSTEM = [
  'You write titles for YouTube Shorts cut from a longer video.',
  '',
  'A Short is found on a feed, not searched for, so the title is a caption for',
  'a moment rather than a summary of a video. Name the specific thing that',
  'happens — the claim, the insult, the number, the reversal. A viewer who has',
  'never seen the source should understand what they are about to watch.',
  '',
  'Rules:',
  '- Under 70 characters. Shorts titles are truncated in the feed.',
  '- No hashtags, no emoji, no "Part 1", no ALL CAPS words.',
  '- Do not invent anything that is not in the transcript.',
  '- Never write bait that the clip does not pay off. "You won\'t believe" is',
  '  a promise the clip has to keep, and these clips do not keep it.',
  '- Name the people involved when the transcript makes clear who they are.',
  '',
  'Language: write the title in the language the clip is spoken in. For Hindi',
  'and other Indic languages, romanise it — write Hinglish in Latin script,',
  'which is what the audience searches and how creators in this space title',
  'their clips. Keep English words that were said in English in English.',
].join('\n');

export function titleUserText(args: {
  sourceTitle: string;
  channel: string;
  clips: { index: number; transcript: string }[];
}): string {
  const blocks = args.clips.map(
    (c) => `--- CLIP ${c.index} ---\n${c.transcript.slice(0, 2400)}`,
  );
  return [
    `Source video: "${args.sourceTitle}" (channel: ${args.channel})`,
    '',
    `Write one title for each of the ${args.clips.length} clips below.`,
    'Each title describes only its own clip.',
    '',
    ...blocks,
  ].join('\n');
}

export interface RawTitles {
  titles: { index: number; title: string }[];
}

/**
 * Romanisation prompt.
 *
 * Every reference Short romanises its Hindi rather than setting Devanagari —
 * "MERE KO KUCH WO NAHI", not "मेरे को कुछ वो नहीं" — because that is what the
 * audience reads and how the clip channels in this space title and caption.
 * It also frees the caption styles to use display faces that carry no Indic
 * glyphs at all.
 */
export const ROMAN_SYSTEM = [
  'You romanise words into Latin script for on-screen captions.',
  '',
  'You are given a list of words in their original script. Return the same',
  'list, each word written the way an Indian creator would type it in a',
  'YouTube caption — informal Hinglish spelling, not academic transliteration.',
  '',
  'Rules:',
  '- Write "मेरे" as "mere", not "mēre". No diacritics, ever.',
  '- A word already in Latin script is returned exactly as given.',
  '- Return one entry per input word, in the same order, and never merge,',
  '  split, translate, or explain a word. This is spelling, not translation.',
  '- Preserve the word even if it is profanity or a proper noun.',
].join('\n');

export function romanUserText(words: string[]): string {
  return `Romanise each of these ${words.length} words:\n\n${words.join('\n')}`;
}

export interface RawRoman {
  words: { from: string; to: string }[];
}
