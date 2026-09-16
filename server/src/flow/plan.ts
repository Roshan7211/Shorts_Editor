import { getScriptProvider } from '../providers/llm/index.js';
import { composeCharacterPrompt, composeShotPrompt, shotCount } from './prompts.js';
import type { FlowCharacter, FlowPlan, FlowShot } from '../types.js';

/**
 * Turns the model's raw answer into a `FlowPlan` with paste-ready prompts.
 *
 * The composition step is the whole point: the model supplies only the parts
 * that differ between scenes, and this module bolts the world block and the
 * character blocks onto each one unchanged. That keeps those descriptions
 * byte-identical across every generation, which — together with the reference
 * images uploaded into Flow — is what stops the cast drifting between scenes.
 */

function tidy(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

/** Ids are positional, so a renamed character can't orphan the shots. */
const CHARACTER_IDS = ['a', 'b', 'c'];

/**
 * Models return character *names*; shots need stable *ids*.
 *
 * Matched case-insensitively and by substring in both directions, because a
 * model that writes "the girl in the yellow raincoat" in the cast list will
 * cheerfully write "the girl" in a shot. An unmatched name is dropped rather
 * than failing the plan — a scene with nobody resolved still renders.
 */
function resolveCast(characters: FlowCharacter[], names: unknown): string[] {
  if (!Array.isArray(names)) return [];
  const out: string[] = [];

  for (const raw of names) {
    const needle = tidy(raw).toLowerCase();
    if (!needle) continue;
    const hit = characters.find((c) => {
      const full = c.name.toLowerCase();
      return full === needle || full.includes(needle) || needle.includes(full);
    });
    if (hit && !out.includes(hit.id)) out.push(hit.id);
  }

  return out;
}

/** The setting alone, for the Write-from-topic button. */
export async function suggestFlowSubject(topic: string): Promise<string> {
  const subject = tidy(await getScriptProvider().generateFlowSubject(topic));
  if (!subject) throw new Error('The model returned an empty setting. Try again.');
  return subject;
}

export async function generateFlowPlan(args: {
  topic: string;
  subject: string;
  targetSeconds: number;
  shotSeconds: number;
}): Promise<FlowPlan> {
  const { topic, subject, targetSeconds, shotSeconds } = args;
  const shots = shotCount(targetSeconds, shotSeconds);

  const raw = await getScriptProvider().generateFlowPlan({ topic, subject, shots, shotSeconds });

  const world = tidy(raw.world);
  if (!world) {
    throw new Error('The model returned no setting, so continuity cannot be held.');
  }

  const ambience = tidy(raw.ambience) || 'faint room tone';

  const characters: FlowCharacter[] = (raw.characters ?? [])
    .filter((c) => tidy(c?.name) && tidy(c?.description))
    .slice(0, CHARACTER_IDS.length)
    .map((c, i) => ({
      id: CHARACTER_IDS[i]!,
      name: tidy(c.name),
      description: tidy(c.description),
      referencePrompt: composeCharacterPrompt({
        name: tidy(c.name),
        description: tidy(c.description),
      }),
      referenceImage: null,
    }));

  if (!characters.length) {
    throw new Error('The model returned a story with no characters. Reroll the plan.');
  }

  // Trim a long answer rather than failing: an extra scene is a plan that costs
  // more credits than you have, not a broken one. A short answer is padded by
  // repeating the last beat, which is still a usable starting point to edit —
  // the alternative is discarding a good cast and world.
  const source = (raw.shots ?? []).filter((s) => tidy(s?.beat));
  if (!source.length) throw new Error('The model returned a plan with no scenes.');
  while (source.length < shots) source.push(source[source.length - 1]!);

  const chosen = source.slice(0, shots);

  const list: FlowShot[] = chosen.map((s, i) => {
    const beat = tidy(s.beat);
    const trigger = tidy(s.trigger) || 'quiet room sound';
    const camera = tidy(s.camera) || 'mid shot';
    const isFirst = i === 0;
    const isLast = i === chosen.length - 1;
    // Anything that isn't explicitly a continuation is a cut. Defaulting the
    // other way would silently turn the film back into one unbroken take, which
    // is the exact failure this replaced.
    const transition: 'cut' | 'continue' =
      !isFirst && tidy(s.transition).toLowerCase() === 'continue' ? 'continue' : 'cut';
    const cast = resolveCast(characters, s.cast);

    return {
      index: i,
      duration: shotSeconds,
      beat,
      cast,
      transition,
      endState: tidy(s.endState),
      trigger,
      camera,
      prompt: composeShotPrompt({
        world,
        cast: cast
          .map((id) => characters.find((c) => c.id === id))
          .filter((c): c is FlowCharacter => Boolean(c))
          .map((c) => ({ name: c.name, description: c.description })),
        beat,
        trigger,
        camera,
        lighting: tidy(s.lighting) || 'soft directional daylight from one window',
        ambience,
        seconds: shotSeconds,
        // Only a continuation is handed the previous scene's end state. On a
        // cut it would be actively harmful: telling Flow where the last shot
        // ended is an instruction to carry on, which is the opposite of a cut.
        continuesFrom:
          transition === 'continue' ? tidy(chosen[i - 1]!.endState) || null : null,
        isFirst,
        isLast,
      }),
    };
  });

  return {
    topic,
    title: tidy(raw.title) || 'Untitled',
    description: tidy(raw.description),
    tags: (raw.tags ?? []).map(tidy).filter(Boolean).slice(0, 10),
    logline: tidy(raw.logline),
    world,
    ambience,
    characters,
    shots: list,
  };
}
