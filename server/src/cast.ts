import { NARRATOR_VOICE } from './settings.js';
import type { CastConfig, CharacterConfig } from './types.js';

/**
 * Cast helpers shared by the prompt, image, and voice stages.
 * Kept out of settings.ts to avoid an import cycle with the LLM providers.
 */

/** Reserved id for voice-over lines that belong to no character. */
export const NARRATOR_ID = 'narrator';

const NARRATOR: CharacterConfig = {
  id: NARRATOR_ID,
  name: 'Narrator',
  description: '',
  seed: 0,
  kind: 'creature',
  avatar: '',
  voice: NARRATOR_VOICE,
  voiceRate: 1.0,
  persona: 'neutral voice-over',
  referenceImage: null,
};

export function memberById(cast: CastConfig, id: string): CharacterConfig {
  if (id === NARRATOR_ID) return NARRATOR;
  return cast.members.find((m) => m.id === id) ?? cast.members[0] ?? NARRATOR;
}

/**
 * The seed for a scene's image.
 *
 * A scene is seeded by whoever is most prominent in it — the first on-screen
 * character. Consistency is per-character, so two characters sharing a frame
 * can only hold one seed; the lead of that shot wins.
 */
export function seedForScene(cast: CastConfig, onScreen: string[]): number {
  for (const id of onScreen) {
    const m = memberById(cast, id);
    if (m.seed) return m.seed;
  }
  return cast.members[0]?.seed ?? 1;
}
