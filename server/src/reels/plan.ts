import path from 'node:path';
import { PATHS } from '../config.js';
import { backgroundPath } from '../backgrounds.js';
import type { DanceSync, ReelSpec } from '../types.js';
import type { DanceClip } from './dances.js';
import type { ReelShot } from './beats.js';

/**
 * Builds the render plan for a reel.
 *
 * Structurally this is the same object `render3d/driver.ts` already drives — it
 * reads only `shots[].index` and `shots[].duration` — so the whole headless
 * Chrome path is reused unchanged. The difference is `plan.dance`: when it is
 * present the renderer switches to the dance path, and every shot is a camera
 * setup on one continuous performance rather than a line of dialogue.
 */

/**
 * Framings, chosen for a body rather than a face.
 *
 * The dialogue planner bans wide shots on purpose (`render3d/plan.ts` — the
 * seam between a photographic plate and a 3D avatar shows up in full-length),
 * but a dance you can't see the feet of isn't a dance. The trade is made in the
 * other direction here, which is also why reels want painted backdrops.
 */
export type DanceFraming = 'full' | 'wideFull' | 'medium' | 'lowHero' | 'orbit' | 'closeup';

/**
 * Deterministic from the shot index, so a re-render is frame-identical. `full`
 * dominates because it is the shot that actually reads; the others are relief
 * so a 20-second reel isn't one locked-off camera.
 */
const FRAMING_CYCLE: DanceFraming[] = [
  'full', 'medium', 'full', 'lowHero',
  'wideFull', 'full', 'orbit', 'medium',
  'full', 'closeup', 'full', 'wideFull',
];

export interface DanceShotPlan {
  index: number;
  speakerId: string;
  /** Start of this shot on the reel's global clock — the dance keys off this. */
  tOffset: number;
  duration: number;
  type: DanceFraming;
  backdrop: number;
  bar: number;
}

export interface ReelRenderPlan {
  set: string;
  cast: { id: string; seed: number; kind: string; avatar: string }[];
  motions: Record<string, string>;
  backdrops: string[];
  dance: DanceSync;
  shots: DanceShotPlan[];
}

export const DANCER_ID = 'dancer';

export function buildReelPlan(args: {
  spec: ReelSpec;
  clips: DanceClip[];
  shots: ReelShot[];
  phrases: number;
}): ReelRenderPlan {
  const { spec, clips, shots, phrases } = args;

  const backdrop = backgroundPath(spec.backgroundId);

  return {
    // Only used when there is no backdrop plate; with one, the set collapses to
    // a shadow catcher and the plate supplies the location.
    set: 'meadow',
    cast: [
      {
        id: DANCER_ID,
        seed: 1,
        kind: 'creature',
        avatar: 'file://' + path.join(PATHS.avatars, path.basename(spec.avatar)),
      },
    ],
    // Only the selected candidates are loaded. Every FBX in the plan is parsed
    // and retargeted per avatar at setup, which is the single slowest part of a
    // reel — so the dialogue motion library is never shipped here, and
    // selecting thirty dances genuinely costs thirty retargets.
    motions: Object.fromEntries(clips.map((c) => [c.id, 'file://' + c.file])),
    backdrops: backdrop ? ['file://' + backdrop] : [],
    dance: {
      bpm: spec.bpm,
      beatsPerBar: spec.beatsPerBar,
      beatsPerLoop: spec.beatsPerLoop,
      phaseOffset: spec.phaseOffset,
      clips: clips.map((c) => c.id),
      barsPerMove: spec.barsPerMove,
      blendSeconds: spec.blendSeconds,
      arrangement: spec.arrangement,
      phrases,
    },
    shots: shots.map((s) => ({
      index: s.index,
      speakerId: DANCER_ID,
      tOffset: s.tOffset,
      duration: s.duration,
      type: FRAMING_CYCLE[s.index % FRAMING_CYCLE.length]!,
      backdrop: 0,
      bar: s.bar,
    })),
  };
}
