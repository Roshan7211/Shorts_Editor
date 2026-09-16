import fs from 'node:fs';
import path from 'node:path';
import { availableAvatars } from '../settings.js';
import { render3dScenes, isRenderer3dAvailable } from '../render3d/driver.js';
import { planBeats } from './beats.js';
import { buildReelPlan } from './plan.js';
import { danceById, listTracks } from './dances.js';
import { assembleReel, trackPathFor } from './assemble.js';
import {
  failReel, listReels, loadReel, newReelId, noteReel, reelDir, saveReel, setReelStage,
} from './store.js';
import type {
  ArrangementMode, ReelJob, ReelSpec, ResolvedChoreography,
} from '../types.js';

/**
 * The reel pipeline: plan → render → mux. Three stages, no model calls, no
 * network. Everything expensive happens inside `render3dScenes`, which is the
 * same headless-Chrome path the shorts pipeline uses.
 */

/** One render at a time, for the same reason the shorts pipeline says so. */
let running: string | null = null;

export function currentReel(): string | null {
  return running;
}

export const REEL_DEFAULTS: ReelSpec = {
  avatar: '',
  dances: [],
  bpm: 100,
  beatsPerBar: 4,
  bars: 16,
  // Four bars per camera and four per move, deliberately equal by default: the
  // cut and the move change land together, which reads as one decision rather
  // than two things fidgeting against each other. Set to 0 to hold one camera.
  barsPerShot: 4,
  barsPerMove: 4,
  blendSeconds: 0.18,
  arrangement: 'energy',
  beatsPerLoop: null,
  phaseOffset: 0,
  audioMode: 'silent',
  trackStart: 0,
};

const ARRANGEMENTS: ArrangementMode[] = ['energy', 'shuffle', 'order'];

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

/** Normalises whatever the client posted into a spec we're willing to render. */
export function normaliseSpec(input: Partial<ReelSpec>): ReelSpec {
  const audioMode = input.audioMode === 'embed' ? 'embed' : 'silent';
  const beatsPerLoop =
    input.beatsPerLoop === null || input.beatsPerLoop === undefined || !Number(input.beatsPerLoop)
      ? null
      : clampNumber(input.beatsPerLoop, 8, 1, 64);

  // Accepts the phase-1 single-`dance` shape too, so reels rendered before
  // multi-move existed still load, re-render and display.
  const legacy = (input as { dance?: unknown }).dance;
  const dances = Array.isArray(input.dances)
    ? input.dances.map(String).filter(Boolean)
    : typeof legacy === 'string' && legacy
      ? [legacy]
      : [];

  return {
    avatar: path.basename(String(input.avatar ?? '')),
    // De-duplicated: the same clip twice would take two slots in the ranking
    // and could win two adjacent phrases, which looks like the reel froze.
    dances: [...new Set(dances)],
    backgroundId: input.backgroundId ? String(input.backgroundId) : undefined,
    bpm: clampNumber(input.bpm, REEL_DEFAULTS.bpm, 40, 220),
    beatsPerBar: Math.round(clampNumber(input.beatsPerBar, 4, 2, 8)),
    bars: Math.round(clampNumber(input.bars, REEL_DEFAULTS.bars, 1, 64)),
    // 0 is meaningful here — hold one camera for the whole reel.
    barsPerShot: Math.round(clampNumber(input.barsPerShot, REEL_DEFAULTS.barsPerShot, 0, 16)),
    barsPerMove: Math.round(clampNumber(input.barsPerMove, REEL_DEFAULTS.barsPerMove, 1, 16)),
    blendSeconds: clampNumber(input.blendSeconds, REEL_DEFAULTS.blendSeconds, 0, 1),
    arrangement: ARRANGEMENTS.includes(input.arrangement as ArrangementMode)
      ? (input.arrangement as ArrangementMode)
      : 'energy',
    beatsPerLoop: beatsPerLoop === null ? null : Math.round(beatsPerLoop),
    // A whole beat of nudge in either direction is plenty; past that you have
    // the wrong downbeat, not a sync problem.
    phaseOffset: clampNumber(input.phaseOffset, 0, -2, 2),
    audioMode,
    track: audioMode === 'embed' && input.track ? path.basename(String(input.track)) : undefined,
    trackStart: clampNumber(input.trackStart, 0, 0, 3600),
  };
}

/** Reasons this spec can't be rendered, in the order worth fixing them. */
export function validateSpec(spec: ReelSpec): string[] {
  const problems: string[] = [];

  if (!isRenderer3dAvailable()) {
    problems.push('The 3D renderer needs Google Chrome — run npm run doctor.');
  }
  if (!spec.avatar) problems.push('Pick an avatar.');
  else if (!availableAvatars().includes(spec.avatar)) {
    problems.push(`No such avatar: ${spec.avatar}`);
  }
  if (!spec.dances.length) problems.push('Pick at least one dance clip.');
  else {
    const missing = spec.dances.filter((d) => !danceById(d));
    if (missing.length) problems.push(`No such dance clip: ${missing.join(', ')}`);
  }

  if (spec.audioMode === 'embed') {
    if (!spec.track) problems.push('Pick a track, or switch to a silent render.');
    else if (!listTracks().includes(spec.track)) {
      problems.push(`${spec.track} is not in assets/music.`);
    }
  }

  return problems;
}

export function createReel(input: Partial<ReelSpec>): ReelJob {
  const spec = normaliseSpec(input);
  const problems = validateSpec(spec);
  if (problems.length) throw new Error(problems.join(' '));

  const { grid } = planBeats(spec);

  const reel: ReelJob = {
    id: newReelId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: 'queued',
    error: null,
    spec,
    grid,
    sync: null,
    finalVideo: null,
    log: [],
  };

  fs.mkdirSync(reelDir(reel.id), { recursive: true });
  return saveReel(reel);
}

/**
 * Reads the report `setup()` sent back — the only place the resolved tempo and
 * the motion-energy ranking exist, since both derive from the loaded FBX.
 * Shape-checked rather than cast, because it crossed a page boundary.
 */
function readSync(info: unknown): ResolvedChoreography | null {
  const dance = (info as { dance?: unknown } | null)?.dance;
  if (!dance || typeof dance !== 'object') return null;
  const d = dance as { clips?: unknown; arrangement?: unknown };
  if (!Array.isArray(d.clips) || !Array.isArray(d.arrangement)) return null;

  const clips = d.clips
    .filter((c): c is Record<string, unknown> => Boolean(c) && typeof c === 'object')
    .filter((c) => typeof c.clipDuration === 'number' && typeof c.timeScale === 'number')
    .map((c) => ({
      clip: String(c.clip ?? ''),
      clipDuration: c.clipDuration as number,
      beatsPerLoop: Number(c.beatsPerLoop) || 0,
      timeScale: c.timeScale as number,
      loopSeconds: Number(c.loopSeconds) || 0,
      energy: Number(c.energy) || 0,
    }));

  if (!clips.length) return null;
  return { clips, arrangement: d.arrangement.map(String) };
}

export async function runReel(id: string): Promise<void> {
  const reel = loadReel(id);
  if (!reel) return;
  if (running) {
    failReel(reel, `Reel ${running} is still rendering.`);
    return;
  }
  running = id;

  try {
    setReelStage(reel, 'planning', 'Building the beat grid...', 4);

    const clips = reel.spec.dances.map((id) => {
      const found = danceById(id);
      if (!found) throw new Error(`Dance clip "${id}" is no longer in the library.`);
      return found;
    });

    // Re-planned rather than trusted from creation time: the clip library can
    // change between queueing and running, and the grid is cheap.
    const { grid, shots } = planBeats(reel.spec);
    reel.grid = grid;
    saveReel(reel);

    noteReel(
      reel,
      `${grid.bars} bars at ${reel.spec.bpm} BPM — ${grid.duration.toFixed(2)}s, ` +
        `${grid.frames} frames, ${grid.phrases} moves, ` +
        `${reel.spec.barsPerShot > 0 ? `${grid.shots} camera setups` : 'one locked camera'}.`,
      6,
    );

    const plan = buildReelPlan({ spec: reel.spec, clips, shots, phrases: grid.phrases });

    // Retargeting is the slow part of setup and it scales with the number of
    // candidates, so it gets its own message — otherwise a thirty-clip
    // selection looks like a hang before the first frame appears.
    setReelStage(
      reel, 'rendering',
      `Retargeting ${clips.length} clip${clips.length === 1 ? '' : 's'}...`,
      10,
    );

    const dir = reelDir(reel.id);
    const rendered = await render3dScenes({
      plan,
      workDir: dir,
      onSetup: (info) => {
        const sync = readSync(info);
        if (!sync) return;
        reel.sync = sync;
        saveReel(reel);
        // The arrangement is the one decision the renderer makes on its own, so
        // it is logged in full rather than summarised.
        noteReel(reel, `Moves: ${sync.arrangement.join(' → ')}`, 12);
      },
      onProgress: (index, total) => {
        noteReel(reel, `Shot ${index + 1} of ${total}`, 12 + ((index + 1) / total) * 73);
      },
    });

    setReelStage(reel, 'assembling', 'Muxing...', 88);

    const trackPath = reel.spec.audioMode === 'embed' ? trackPathFor(reel.spec.track) : null;
    if (reel.spec.audioMode === 'embed' && !trackPath) {
      throw new Error(`${reel.spec.track} is no longer in assets/music.`);
    }

    await assembleReel({
      clipPaths: rendered.sort((a, b) => a.index - b.index).map((r) => r.clipPath),
      destPath: path.join(dir, 'final.mp4'),
      workDir: dir,
      duration: grid.duration,
      trackPath,
      trackStart: reel.spec.trackStart,
    });

    reel.finalVideo = 'final.mp4';
    saveReel(reel);
    setReelStage(reel, 'done', 'Done.', 100);
  } catch (err) {
    failReel(reel, err instanceof Error ? err.message : String(err));
  } finally {
    running = null;
  }
}

export { listReels, loadReel };
