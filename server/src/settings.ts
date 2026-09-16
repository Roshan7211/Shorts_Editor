import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import fsSync from 'node:fs';
import { PATHS, STYLE_PRESETS } from './config.js';
import type { CastConfig, CharacterConfig, ChannelConfig } from './types.js';

/**
 * One-time setup that every job inherits: who the cast is, and what the channel
 * is about. Both live in config/ as plain JSON you can hand-edit.
 */

const CAST_FILE = path.join(PATHS.config, 'cast.json');
const CHANNEL_FILE = path.join(PATHS.config, 'channel.json');

/** Voices are assigned round-robin so a new character never doubles the lead's. */
export const VOICE_POOL = [
  'en_US-ryan-high',
  'en_GB-jenny_dioco-medium',
  'en_US-hfc_male-medium',
  'en_US-hfc_female-medium',
  'en_GB-alan-medium',
  'en_US-amy-medium',
  'en_US-joe-medium',
  'en_US-kusal-medium',
  'en_US-lessac-medium',
  'en_US-danny-low',
  'en_GB-northern_english_male-medium',
];

export const NARRATOR_VOICE = 'en_US-lessac-medium';
export const MAX_CAST = 4;
/** Piper's default reads as rushed; 1.26 lands close to natural teen speech. */
export const DEFAULT_VOICE_RATE = 1.26;

const DEFAULT_CAST: CastConfig = {
  members: [],
  stylePresetId: STYLE_PRESETS[0]!.id,
  lockedAt: null,
};

const DEFAULT_CHANNEL: ChannelConfig = {
  niche: '',
  tone: '',
  audience: '',
  avoid: '',
  topicQueue: [],
  topicsUsed: [],
};

function readJson<T>(file: string, fallback: T): T {
  try {
    return { ...fallback, ...JSON.parse(fs.readFileSync(file, 'utf8')) } as T;
  } catch {
    return { ...fallback };
  }
}

function writeJson(file: string, data: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2));
}

export function getCast(): CastConfig {
  return readJson(CAST_FILE, DEFAULT_CAST);
}

export function saveCast(patch: Partial<CastConfig>): CastConfig {
  const next = { ...getCast(), ...patch };
  writeJson(CAST_FILE, next);
  return next;
}

/** VRM files sitting in assets/avatars, sorted so assignment is stable. */
export function availableAvatars(): string[] {
  try {
    return fsSync.readdirSync(PATHS.avatars).filter((f) => f.toLowerCase().endsWith('.vrm')).sort();
  } catch {
    return [];
  }
}

export function newCharacter(index: number): CharacterConfig {
  return {
    id: randomUUID().slice(0, 8),
    name: '',
    description: '',
    seed: 0,
    // Alternate boy/girl by default so a two-hander gets one of each.
    kind: index % 2 === 0 ? 'boy' : 'girl',
    avatar: availableAvatars()[index] ?? '',
    voice: VOICE_POOL[index % VOICE_POOL.length]!,
    // Piper's natural pace is brisk for this format; >1 slows delivery.
    voiceRate: DEFAULT_VOICE_RATE,
    persona: '',
    referenceImage: null,
  };
}

export function upsertMember(member: CharacterConfig): CastConfig {
  const cast = getCast();
  const i = cast.members.findIndex((m) => m.id === member.id);
  if (i >= 0) cast.members[i] = member;
  else cast.members.push(member);
  writeJson(CAST_FILE, cast);
  return cast;
}

export function removeMember(id: string): CastConfig {
  const cast = getCast();
  cast.members = cast.members.filter((m) => m.id !== id);
  writeJson(CAST_FILE, cast);
  return cast;
}

export function findMember(cast: CastConfig, id: string): CharacterConfig | undefined {
  return cast.members.find((m) => m.id === id);
}

/**
 * The cast is usable once every member has a description and a locked-in seed.
 * A cast of one is allowed — it just produces monologue rather than dialogue.
 */
/**
 * A character is usable when it has a name to match in the script, a VRM to
 * render, and a voice to speak with. `description` and `seed` are not checked:
 * they fed the image model that generated characters, and nothing reads them
 * now that avatars are made in VRoid and dropped into the folder by hand.
 */
export function isCastReady(): boolean {
  const cast = getCast();
  return (
    cast.members.length > 0 &&
    cast.members.every((m) => m.name.trim() && m.avatar?.trim() && m.voice?.trim())
  );
}

export function getChannel(): ChannelConfig {
  return readJson(CHANNEL_FILE, DEFAULT_CHANNEL);
}

export function saveChannel(patch: Partial<ChannelConfig>): ChannelConfig {
  const next = { ...getChannel(), ...patch };
  writeJson(CHANNEL_FILE, next);
  return next;
}

/**
 * The ledger is what stops auto-topic mode from producing the same ten ideas
 * forever — used topics are fed back to the model as an exclusion list.
 */
export function recordTopicUsed(topic: string) {
  const channel = getChannel();
  if (!channel.topicsUsed.includes(topic)) channel.topicsUsed.push(topic);
  channel.topicQueue = channel.topicQueue.filter((t) => t !== topic);
  writeJson(CHANNEL_FILE, channel);
}
