import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import type { CastConfig, Scene } from '../types.js';
import type { VisemeCue } from '../ffmpeg/puppet.js';

/**
 * Turns a script into a shot list.
 *
 * The writer already decides who speaks and what the frame contains; this adds
 * the grammar — which camera on which beat, and which set. Shot variety is
 * chosen deterministically from the scene index so a re-render is identical,
 * and so no two adjacent shots ever use the same framing.
 */

export type ShotType = 'closeup' | 'medium' | 'wide' | 'overShoulder' | 'lowAngle' | 'walkTalk';

export interface Shot {
  index: number;
  speakerId: string;
  emotion: string;
  /** Clip name from the script, when one was given. */
  animation?: string;
  /** Which entry in `backdrops` this shot uses. */
  backdrop: number;
  type: ShotType;
  duration: number;
  cues: VisemeCue[];
}

export interface RenderPlan {
  set: string;
  cast: { id: string; seed: number; kind: string; avatar: string }[];
  /** Mixamo clips by name, as file URLs. Empty when none are installed. */
  motions: Record<string, string>;
  /** Photoreal plates behind the cast, as file URLs. */
  backdrops: string[];
  shots: Shot[];
}

/**
 * Deliberately restrained. An earlier version cut to a different angle on every
 * line, which reads as restless rather than energetic — the cutting competes
 * with the dialogue instead of supporting it.
 *
 * Now the coverage is conventional: establish wide, then sit in medium and
 * close-up, holding the same framing across consecutive lines. Over-the-shoulder
 * appears occasionally for variety, and the low angle is gone entirely — it was
 * the most jarring of the set.
 */
/**
 * Camera names accepted in a script, and the spellings allowed for each. The
 * script is the authority when it names one — the automatic cycle only fills
 * in the shots that don't.
 */
const CAMERA_ALIASES: Record<string, ShotType> = {
  closeup: 'closeup', 'close-up': 'closeup', close: 'closeup', cu: 'closeup', face: 'closeup',
  medium: 'medium', mid: 'medium', ms: 'medium',
  wide: 'wide', ws: 'wide', full: 'wide', establishing: 'wide',
  overshoulder: 'overShoulder', 'over-shoulder': 'overShoulder', ots: 'overShoulder',
  lowangle: 'lowAngle', 'low-angle': 'lowAngle', low: 'lowAngle', hero: 'lowAngle',
  walk: 'walkTalk', walking: 'walkTalk', walktalk: 'walkTalk', 'walk-and-talk': 'walkTalk',
};

/** Resolves a script token to a camera, or null when it isn't one. */
export function cameraFromToken(token: string): ShotType | null {
  return CAMERA_ALIASES[token.toLowerCase().replace(/\s+/g, '')] ?? null;
}

export function cameraNames(): string[] {
  return ['closeup', 'medium', 'wide', 'overShoulder', 'lowAngle', 'walk'];
}

const SHOT_CYCLE: ShotType[] = [
  'medium', 'medium', 'closeup', 'closeup', 'medium', 'overShoulder', 'closeup', 'medium',
];

/**
 * No wide shots. A full-body wide reveals the seam between the photographic
 * backdrop and the 3D avatar — different lighting, different grain, no shared
 * contact shadow — and the eye goes straight to it. Staying in medium and
 * closer keeps the character large enough that the plate reads as depth
 * rather than as a photo hanging behind them.
 */
/**
 * Walk-and-talk blocks. Two characters strolling while they argue gives the
 * video forward motion that a fixed two-shot can't, and it justifies the
 * background scrolling. Used in blocks rather than alternating shot to shot —
 * starting and stopping a walk every two seconds looks like a glitch.
 */
function isWalking(index: number, total: number): boolean {
  if (total < 6) return false;
  const third = Math.floor(total / 3);
  // Walk through the opening, settle for the middle, walk again before the end.
  return index < third || (index >= third * 2 && index < total - 2);
}

function shotFor(index: number, total: number): ShotType {
  if (index === total - 1) return 'closeup';   // land the punchline on a face
  if (isWalking(index, total)) return 'walkTalk';
  return SHOT_CYCLE[index % SHOT_CYCLE.length]!;
}

/**
 * Maps Mixamo's own clip names onto our emotion slots, so files can be dropped
 * in exactly as downloaded rather than renamed by hand. Matching is on
 * lowercased substrings, first match wins, so "Happy Idle" beats plain "Idle".
 */
/**
 * Maps Mixamo's own clip names onto our emotion slots, so files can be dropped
 * in exactly as downloaded rather than renamed by hand.
 *
 * Needle order within a slot is preference order — earlier needles win. Slots
 * are resolved in the order listed, and a clip claimed by a specific emotion
 * is not reused for a generic one, so "Angry" goes to `annoyed` rather than
 * being grabbed by `talking`.
 */
const MOTION_ALIASES: [string, string[]][] = [
  // Specific emotions first, so they get first claim on the expressive clips.
  ['smug',      ['telling a secret', 'arms crossed', 'smug', 'look around']],
  ['annoyed',   ['angry', 'arguing', 'dismissing', 'annoyed', 'frustrat']],
  ['confused',  ['thoughtful', 'thinking', 'head scratch', 'shrug', 'confused']],
  // "Look Over Shoulder" is deliberately not here: it turns the character away
  // from camera, so as a default for a spoken line it films the back of their
  // head. It stays available as an explicit [look over shoulder] script tag.
  ['surprised', ['surprised', 'shock', 'startle', 'gasp']],
  ['happy',     ['happy', 'laugh', 'clap', 'thankful']],
  ['excited',   ['excited', 'cheer', 'jump', 'waving']],
  ['sad',       ['sad', 'defeated', 'disappoint']],
  // Generic slots last, from whatever is left over.
  ['talking',   ['talking', 'conversation', 'waving', 'gesture']],
  ['listening', ['listening', 'standing idle']],
  ['idle',      ['breathing idle', 'idle']],
];

/**
 * Locomotion moves the character across the ground, which walks them out of a
 * fixed two-shot. "Spin In Place" is excluded for the same reason — it turns
 * the character away mid-line.
 */
const EXCLUDED = ['run', 'strafe', 'turn', 'jog', 'crouch', 'spin'];

/**
 * Walk cycles are excluded from static conversation shots — a character
 * striding on the spot in a fixed two-shot looks broken — but they're exactly
 * what a walk-and-talk needs, so they get their own slot.
 */
const WALK_NEEDLES = ['walk'];

export function discoverMotions(): Record<string, string> {
  const motions: Record<string, string> = {};
  let files: string[] = [];
  try {
    files = fs.readdirSync(PATHS.motions).filter((f) => f.toLowerCase().endsWith('.fbx'));
  } catch {
    return motions;
  }

  const usable = files.filter((f) => {
    const name = f.toLowerCase();
    return !EXCLUDED.some((l) => name.includes(l));
  });

  const claimed = new Set<string>();

  // Claim a walk cycle first so it can't be grabbed by a generic slot, and so
  // the static slots below never see it.
  const walk = usable.find((f) => WALK_NEEDLES.some((n) => f.toLowerCase().includes(n)));
  if (walk) {
    motions.walk = 'file://' + path.join(PATHS.motions, walk);
    claimed.add(walk);
  }

  for (const [slot, needles] of MOTION_ALIASES) {
    let best: { file: string; rank: number } | null = null;

    for (const file of usable) {
      if (claimed.has(file)) continue;
      const name = file.toLowerCase();
      const idx = needles.findIndex((n) => name.includes(n));
      if (idx === -1) continue;

      // Rank by needle preference first, then by how little extra text the
      // filename carries — "Idle" is a better `idle` than "Action Idle To
      // Standing Idle".
      const rank = idx * 1000 + name.length;
      if (!best || rank < best.rank) best = { file, rank };
    }

    if (best) {
      motions[slot] = 'file://' + path.join(PATHS.motions, best.file);
      claimed.add(best.file);
    }
  }

  // Expose every usable clip under its own filename too, so an unaliased clip
  // can still be referenced explicitly.
  for (const f of usable) {
    if (WALK_NEEDLES.some((n) => f.toLowerCase().includes(n))) continue;
    motions[path.basename(f, path.extname(f))] = 'file://' + path.join(PATHS.motions, f);
  }

  return motions;
}

/** Picks a set from the imagery the writer described, with a sane default. */
export function chooseSet(scenes: Scene[]): string {
  const text = scenes
    .map((s) => `${s.imagePrompt} ${s.backgroundPrompt}`)
    .join(' ')
    .toLowerCase();

  const matches: [string, string[]][] = [
    ['ocean', ['ocean', 'sea', 'underwater', 'reef', 'octopus', 'fish', 'shark', 'coral']],
    ['desert', ['desert', 'sand', 'dune', 'outback', 'arid']],
    ['night', ['night', 'stars', 'space', 'moon', 'dark', 'nocturnal']],
    ['lab', ['lab', 'science', '研究', 'research', 'microscope', 'experiment']],
    ['indoors', ['room', 'kitchen', 'office', 'indoor', 'house', 'desk']],
    ['meadow', ['forest', 'grass', 'jungle', 'tree', 'meadow', 'field', 'wild']],
  ];

  for (const [set, keywords] of matches) {
    if (keywords.some((k) => text.includes(k))) return set;
  }
  return 'meadow';
}

export function buildPlan(args: {
  scenes: Scene[];
  cast: CastConfig;
  cuesByScene: Record<number, VisemeCue[]>;
  backdrops?: string[];
}): RenderPlan {
  const { scenes, cast, cuesByScene, backdrops = [] } = args;

  const motions = discoverMotions();

  return {
    motions,
    backdrops: backdrops.map((b) => 'file://' + b),
    set: chooseSet(scenes),
    cast: cast.members.map((m) => ({
      id: m.id,
      seed: m.seed,
      kind: m.kind ?? 'creature',
      avatar: m.avatar ? 'file://' + path.join(PATHS.avatars, m.avatar) : '',
    })),
    shots: scenes.map((s) => ({
      index: s.index,
      speakerId: s.speakerId,
      emotion: s.emotion || 'neutral',
      animation: s.animation,
      // Rotate through the plates in blocks rather than per shot, so the
      // location changes a few times instead of flickering every cut.
      backdrop: backdrops.length
        ? Math.min(
            Math.floor((s.index / scenes.length) * backdrops.length),
            backdrops.length - 1,
          )
        : 0,
      // An explicit camera in the script always wins over the cycle.
      type: (s.camera && cameraFromToken(s.camera)) || shotFor(s.index, scenes.length),
      duration: s.duration,
      cues: cuesByScene[s.index] ?? [],
    })),
  };
}
