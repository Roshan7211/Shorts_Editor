import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../../config.js';
import { NARRATOR_ID } from '../../cast.js';
import { cameraFromToken } from '../../render3d/plan.js';
import { discoverMotions } from '../../render3d/plan.js';
import type { CastConfig, Script } from '../../types.js';

/**
 * Hand-written scripts, read from the `scripts/` folder.
 *
 * Lets you write a video yourself instead of generating one — useful for a
 * specific joke, and for tuning the pipeline without paying for a model call
 * or waiting on one. Format is deliberately plain text rather than JSON so it
 * can be written quickly by hand.
 */

const VALID_EMOTIONS = [
  'neutral', 'happy', 'excited', 'surprised', 'annoyed', 'confused', 'smug', 'sad',
];

/**
 * Scripts written for humans use stage directions, not our emotion labels —
 * "(panicked, overly intense)", "(deadpan)", "(finally cracking, laughing)".
 * These keywords map that language onto the eight emotions the renderer knows.
 * First match wins, so more specific words are listed first.
 */
const MOOD_KEYWORDS: [string, string[]][] = [
  ['surprised', ['panick', 'gasp', 'shock', 'startl', 'zooming', 'paranoid', 'betray', 'what is that']],
  ['sad',       ['heartbreak', 'breaking down', 'collapse', 'devastat', 'defeated', 'crying', 'sad']],
  ['happy',     ['laugh', 'cracking', 'giggl', 'delight', 'cheer', 'happy', 'grin']],
  ['smug',      ['smirk', 'suspiciously calm', 'too calm', 'deadpan', 'composed', 'sly', 'knowing', 'smug']],
  ['annoyed',   ['pointing', 'accus', 'angry', 'furious', 'irritat', 'annoyed', 'criminal']],
  ['excited',   ['intense', 'excited', 'dramatic', 'overload', 'shouting', 'yelling', 'emphatic']],
  ['confused',  ['confus', 'puzzl', 'whisper', 'unsure', 'hesitant', 'slowly looks']],
  ['neutral',   ['calm', 'flat', 'neutral', 'plain']],
];

/**
 * Classifies one bracketed tag from a line.
 *
 * Tags are unordered and each is identified by what it *is* rather than by
 * position — `[excited] [closeup] [waving]` and `[closeup] [waving] [excited]`
 * are the same line. Order-sensitive slots would be a constant source of
 * silent mistakes in a hand-written script.
 */
export function classifyTag(tag: string, clipNames: string[]): {
  emotion?: string;
  camera?: string;
  animation?: string;
} {
  const token = tag.trim();
  if (!token) return {};

  const lower = token.toLowerCase();

  if (VALID_EMOTIONS.includes(lower)) return { emotion: lower };
  if (cameraFromToken(lower)) return { camera: lower };

  // Match a motion clip by name, tolerating spacing and case: "waving" finds
  // "Waving Gesture", "telling a secret" finds "Telling A Secret".
  const norm = (v: string) => v.toLowerCase().replace(/[^a-z0-9]/g, '');
  const needle = norm(lower);
  const clip = clipNames.find((c) => norm(c) === needle)
    ?? clipNames.find((c) => norm(c).includes(needle) && needle.length >= 4);
  if (clip) return { animation: clip };

  // Anything left is prose — treat it as a stage direction for the emotion.
  return { emotion: moodToEmotion(token) };
}

/** Maps a free-text stage direction onto one of our emotions. */
function moodToEmotion(mood: string): string {
  const text = mood.toLowerCase();
  if (VALID_EMOTIONS.includes(text.trim())) return text.trim();
  for (const [emotion, needles] of MOOD_KEYWORDS) {
    if (needles.some((n) => text.includes(n))) return emotion;
  }
  return 'neutral';
}

/**
 * Strips RTF control words so a .rtf saved from a word processor can be read
 * directly — people write scripts in TextEdit, not in a plain-text editor.
 */
function stripRtf(input: string): string {
  if (!input.startsWith('{\\rtf')) return input;

  // RTF hex escapes are Windows-1252, not Unicode. 0x92 is a curly apostrophe
  // there but an unassigned control character in Unicode, so a plain
  // fromCharCode silently drops apostrophes — "That's" becomes "Thats".
  const CP1252: Record<number, string> = {
    0x85: '...', 0x91: "'", 0x92: "'", 0x93: '"', 0x94: '"',
    0x95: '*', 0x96: '-', 0x97: '-',
  };

  return input
    .replace(/\\'([0-9a-f]{2})/gi, (_m, hex) => {
      const code = parseInt(hex, 16);
      return CP1252[code] ?? String.fromCharCode(code);
    })
    .replace(/\\u(-?\d+)\s?\??/g, (_m, code) => String.fromCharCode(Number(code) & 0xffff))
    .replace(/\{\\\*?[^{}]*\}/g, ' ')
    .replace(/\\par[d]?\b/g, '\n')
    .replace(/\\line\b/g, '\n')
    .replace(/\\[a-zA-Z]+-?\d*\s?/g, '')
    .replace(/[{}]/g, '')
    .trim();
}

/** TTS reads emoji aloud as nothing useful, and they break the caption font. */
function clean(text: string): string {
  return text
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    // Wrapped RTF lines leave a stray backslash at the end of the text.
    .replace(/\\+\s*$/g, '')
    .replace(/[""]/g, '"')
    .replace(/['']/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export interface ParsedScript {
  file: string;
  script: Script;
}

/** Scripts waiting in the folder, newest first. */
export function listScriptFiles(): string[] {
  try {
    return fs
      .readdirSync(PATHS.scripts)
      .filter((f) => /\.(txt|md|rtf)$/i.test(f))
      .sort();
  } catch {
    return [];
  }
}

/**
 * Parses the plain-text format:
 *
 *   TITLE: Something catchy
 *   TOPIC: what it's about
 *   SETTING: a school corridor with lockers
 *
 *   Leo [excited]: The vending machine gives free crisps!
 *   Mia [annoyed]: That is a fake rumour and you know it.
 *
 * Blank lines and `#` comments are ignored. The speaker must match a cast name
 * (case-insensitive) or be `Narrator`. The emotion in brackets is optional and
 * defaults to neutral.
 */
export function parseScript(raw: string, cast: CastConfig, topicFallback: string): Script {
  const text = stripRtf(raw);

  let title = '';
  let topic = topicFallback;
  let setting = '';
  let description = '';
  const tags: string[] = [];
  const scenes: Script['scenes'] = [];

  const nameToId = new Map(cast.members.map((m) => [m.name.trim().toLowerCase(), m.id]));
  const names = [...nameToId.keys(), 'narrator'];

  // Matches "Name (mood): text" or "Name [mood]: text", capturing everything up
  // to the next speaker name. Written as one pass over the whole document
  // rather than per line, because hand-written scripts routinely put two
  // speakers on the same line.
  const speakerAlt = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  // Allows any number of [tag] or (tag) groups between the name and the colon.
  const tagGroup = '(?:\\s*[([][^)\\]]*[)\\]])*';
  const dialogueRe = new RegExp(
    `\\b(${speakerAlt})(${tagGroup})\\s*[::]\\s*` +
      `([\\s\\S]*?)(?=\\b(?:${speakerAlt})${tagGroup}\\s*[::]|$)`,
    'gi',
  );

  for (const line of text.split(/\r?\n/)) {
    const header = /^\s*(TITLE|TOPIC|SETTING|DESCRIPTION|TAGS)\s*:\s*(.*)$/i.exec(line);
    if (!header) continue;
    const value = clean(header[2]!);
    switch (header[1]!.toUpperCase()) {
      case 'TITLE': title = value; break;
      case 'TOPIC': topic = value; break;
      case 'SETTING': setting = value; break;
      case 'DESCRIPTION': description = value; break;
      case 'TAGS': tags.push(...value.split(',').map((t) => t.trim()).filter(Boolean)); break;
    }
  }

  // Strip header lines, timecodes like "[0-5 sec]", and comments before
  // scanning for dialogue, so none of them are mistaken for a speaker.
  const body = text
    .split(/\r?\n/)
    .filter((l) => !/^\s*(TITLE|TOPIC|SETTING|DESCRIPTION|TAGS)\s*:/i.test(l))
    .filter((l) => !/^\s*#/.test(l))
    .join('\n')
    // Timecodes only — anchored to a digit so a tag like [second thoughts]
    // or a clip name can never be mistaken for one.
    .replace(/\[[^\]]*\d[^\]]*\b(sec|secs|second|seconds)\b[^\]]*\]/gi, ' ')
    .replace(/^\s*Title\s*:.*$/gim, ' ');

  const clipNames = Object.keys(discoverMotions());

  for (const match of body.matchAll(dialogueRe)) {
    const speakerName = match[1]!.trim().toLowerCase();
    const spoken = clean(match[3] ?? '');
    if (!spoken) continue;

    // Every bracketed group on the line, classified independently.
    const tags = [...(match[2] ?? '').matchAll(/[([]([^)\]]*)[)\]]/g)].map((m) => m[1] ?? '');
    let emotion = 'neutral';
    let camera: string | undefined;
    let animation: string | undefined;
    for (const tag of tags) {
      const parsed = classifyTag(tag, clipNames);
      if (parsed.emotion) emotion = parsed.emotion;
      if (parsed.camera) camera = parsed.camera;
      if (parsed.animation) animation = parsed.animation;
    }

    const speakerId = nameToId.get(speakerName) ?? NARRATOR_ID;

    scenes.push({
      index: scenes.length,
      narration: spoken,
      speakerId,
      onScreen: speakerId === NARRATOR_ID
        ? [cast.members[0]?.id ?? NARRATOR_ID]
        : [speakerId],
      emotion,
      camera,
      animation,
      imagePrompt: setting || 'the characters talking',
      backgroundPrompt: setting || '',
      motionPrompt: '',
      duration: 0,
    });
  }

  if (!scenes.length) {
    throw new Error(
      'No dialogue found. Lines must look like:  Leo [excited]: Something happens.  ' +
        `Known speakers: ${cast.members.map((m) => m.name).join(', ') || '(cast is empty)'}`,
    );
  }

  if (scenes.every((s) => s.speakerId === NARRATOR_ID) && cast.members.length) {
    throw new Error(
      `No speaker matched the cast (${cast.members.map((m) => m.name).join(', ')}). ` +
        'Check the names at the start of each line.',
    );
  }

  return {
    topic,
    title: clean(title) || topic,
    description: description || title || topic,
    tags: tags.length ? tags : ['shorts', 'animation', 'comedy'],
    scenes,
  };
}

export function loadScriptFile(file: string, cast: CastConfig): ParsedScript {
  const full = path.join(PATHS.scripts, path.basename(file));
  if (!fs.existsSync(full)) throw new Error(`Script not found: ${file}`);
  const topicFallback = path.basename(file, path.extname(file)).replace(/[-_]+/g, ' ');
  return { file: path.basename(file), script: parseScript(fs.readFileSync(full, 'utf8'), cast, topicFallback) };
}
