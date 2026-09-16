import { VIDEO } from '../../config.js';
import type { CastConfig, ChannelConfig, StylePreset } from '../../types.js';

/**
 * Provider-agnostic prompt text and the shape of what we expect back.
 *
 * Kept separate from any SDK so Claude and Gemini generate from byte-identical
 * instructions — otherwise a provider swap silently changes the writing too,
 * and you can't tell a model difference from a prompt difference.
 */

/**
 * One short line per shot. The count is high on purpose: retention in this
 * format depends on a visual change every couple of seconds, and the shot
 * count is what produces it.
 */
export const SCENE_COUNT = { min: 14, max: 20 };

/** What the model must return for a script. Mirrored into each SDK's schema type. */
export interface RawScript {
  title: string;
  description: string;
  tags: string[];
  scenes: {
    speaker: string;
    onScreen: string[];
    line: string;
    emotion: string;
    imagePrompt: string;
    backgroundPrompt: string;
    motionPrompt: string;
  }[];
}

/**
 * Word budget for the target runtime. Duration is the one thing prompting
 * cannot hit reliably, so the writer gets a hard number and the TTS stage
 * corrects whatever drift is left.
 */
export function wordBudget(): { min: number; max: number; target: number } {
  const { minSeconds, maxSeconds, targetSeconds, wordsPerSecond } = VIDEO;
  return {
    min: Math.round(minSeconds * wordsPerSecond),
    max: Math.round(maxSeconds * wordsPerSecond),
    target: Math.round(targetSeconds * wordsPerSecond),
  };
}

export const FIELD_DOCS = {
  title: 'YouTube title, under 70 characters. Funny or intriguing, no clickbait punctuation spam.',
  description: 'YouTube description, 2-3 sentences.',
  tags: '6-10 lowercase tags, no hashes.',
  speaker:
    'Exactly one name from the cast list, or "narrator". This selects the voice, so it must ' +
    'match a cast name character-for-character.',
  onScreen:
    'Names of the cast members visible in this frame. Usually the speaker, plus anyone reacting. ' +
    'May be empty only for a pure narrator establishing shot.',
  line:
    'ONE short spoken sentence, 6-14 words. This is a single fast cut, so it must be punchy — ' +
    'never two sentences. Conversational, in character, funny. No stage directions, no emoji, ' +
    'no markdown, no speaker label — just the spoken words.',
  emotion:
    'How the speaker delivers this line. Exactly one of: neutral, happy, excited, surprised, annoyed, confused, smug, sad. ' +
    'This drives the character\'s facial expression, so pick the one that matches the joke.',
  imagePrompt:
    'Visual composition for this scene: what the characters are doing, their expressions, the ' +
    'setting, the framing. Describe only the still image. Do not restate the art style or the ' +
    'character descriptions — those are added automatically.',
  backgroundPrompt:
    'The setting alone, with NO characters and NO people or animals in it — an empty ' +
    'establishing shot of the location for this scene. This is composited behind the ' +
    'characters, so describe depth: foreground props, midground, and a distant background.',
  motionPrompt:
    'How this shot would animate in 5 seconds: camera move plus subject motion. ' +
    'Stored for later video generation.',
  topics: 'Specific, concrete video topics with comic potential. Each stands alone as a Short.',
};

export function channelBrief(channel: ChannelConfig): string {
  return [
    `Niche: ${channel.niche || 'general interest'}`,
    `Tone: ${channel.tone || 'funny, fast, a little absurd'}`,
    `Audience: ${channel.audience || 'general YouTube Shorts viewers'}`,
    channel.avoid ? `Avoid: ${channel.avoid}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** The cast, written out for the model so it can assign lines correctly. */
export function castBrief(cast: CastConfig): string {
  return cast.members
    .map(
      (m, i) =>
        `${i + 1}. ${m.name}${i === 0 ? ' (lead)' : ''} — ${m.persona || 'no strong personality set'}`,
    )
    .join('\n');
}

export const TOPIC_SYSTEM = [
  'You generate school-gossip topics for a funny animated YouTube Shorts channel.',
  'Each topic is a small rumour or incident two classmates could argue about.',
  'Bad: "school life". Good: "the rumour that the vending machine gives free crisps at 3pm".',
  'Keep it school-sized and harmless: teachers, canteen food, lost property, sports day,',
  'science experiments gone wrong, exam superstitions, the mystery of the locked cupboard.',
  'No bullying, no cruelty, no real people, nothing that punches down.',
  'The best ones have a mundane true explanation that undercuts the rumour.',
  'Each topic must work as a self-contained 40-second video.',
  'Vary the angle across the batch — do not produce twenty variations of one idea.',
].join(' ');

export function topicUserText(channel: ChannelConfig, count: number): string {
  // Only the recent tail matters; the full ledger would bloat the prompt.
  const recent = channel.topicsUsed.slice(-150);
  const exclusions = recent.length
    ? `\n\nAlready covered — do not repeat these or produce near-duplicates:\n${recent
        .map((t) => `- ${t}`)
        .join('\n')}`
    : '';
  return `${channelBrief(channel)}\n\nGenerate ${count} distinct video topics.${exclusions}`;
}

export function scriptSystem(cast: CastConfig): string {
  const budget = wordBudget();
  const solo = cast.members.length < 2;

  return [
    'You write fast, funny school-gossip scripts for an animated YouTube Shorts channel.',
    'The audience is 8 to 14. The characters are classmates talking between lessons.',
    '',
    '## The format',
    solo
      ? 'One character spills gossip straight to camera, reacting to it as they go.'
      : 'Two classmates trade gossip. One brings the rumour, the other pushes back, ' +
        'and the truth turns out to be funnier or more mundane than the rumour.',
    'Keep the stakes small and school-sized: canteen food, a teacher\'s weird habit, a lost',
    'shoe, a rumour about detention, someone\'s disastrous science project. Nothing cruel,',
    'no bullying, no real-world names, no romance beyond a harmless crush.',
    'The punchline should undercut the gossip — the boring truth is the joke.',
    '',
    '## Emotional range — this is the point of the format',
    'The whole reason this is gossip is that it swings. Every line gets an emotion, and',
    'consecutive lines should rarely repeat one. Across the script you must use at least',
    'FIVE different emotions from: neutral, happy, excited, surprised, annoyed, confused,',
    'smug, sad. Open on something high-energy (excited or smug), hit at least one surprised',
    'and one annoyed beat, and land the punchline on a clear emotional turn.',
    'The emotion drives the animation — face, posture and gesture — so a flat run of',
    '"neutral" produces a flat, lifeless video.',
    '',
    '## Structure',
    'Line 1 is the hook: drop straight into the gossip mid-sentence, under ten words.',
    'No greeting, no "did you know", no scene-setting.',
    'Every line is ONE short sentence, six to fourteen words. Never two sentences.',
    'Each line is a separate cut, so short lines are what make the video feel fast.',
    'The final line is the punchline and should make the first line funnier in hindsight.',
    '',
    '## Length — a hard requirement',
    `The whole script must total between ${budget.min} and ${budget.max} spoken words, ` +
      `targeting about ${budget.target}. That lands the video in the ` +
      `${VIDEO.minSeconds}-${VIDEO.maxSeconds} second window. Count your words before answering.`,
    '',
    '## Spoken lines',
    'Every line is read aloud by a text-to-speech voice. Write plain sentences: no markdown,',
    'no emoji, no stage directions, no speaker labels inside the line, and no numerals that',
    'read awkwardly aloud (write "nineteen sixty-nine", not "1969").',
    'Sound like actual school kids — contractions, interruptions, mild exaggeration.',
    '',
    '## Visuals',
    'For imagePrompt, describe what is visible in that single frame. For backgroundPrompt,',
    'describe the school location itself — corridor, canteen, playground, science lab,',
    'locker bay — with no people in it.',
  ].join('\n');
}

export function scriptUserText(args: {
  topic: string;
  channel: ChannelConfig;
  cast: CastConfig;
  style: StylePreset;
}): string {
  const { topic, channel, cast, style } = args;
  const budget = wordBudget();

  return [
    channelBrief(channel),
    '',
    'CAST — assign every line to one of these names, spelled exactly as written:',
    castBrief(cast),
    cast.members.length > 1
      ? '\nGive each character a meaningful share of the lines. Do not let one dominate.'
      : '',
    `\nArt style, for your awareness only (never mention it in prompts): ${style.medium}.`,
    '',
    `TOPIC: ${topic}`,
    '',
    `Write ${SCENE_COUNT.min}-${SCENE_COUNT.max} scenes. One short line per scene, ` +
      `${budget.min}-${budget.max} words in total across the whole script.`,
  ]
    .filter(Boolean)
    .join('\n');
}
