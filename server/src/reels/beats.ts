import { VIDEO } from '../config.js';
import type { ReelGrid, ReelSpec } from '../types.js';

/**
 * The beat grid.
 *
 * Phase 1 takes the tempo by hand rather than detecting it, and that is not a
 * placeholder — it isolates the part worth proving. Detection only supplies
 * three numbers (bpm, downbeat offset, beat times); everything downstream of
 * those is this file plus the retiming in the renderer. Get those right against
 * a tempo you already know and swapping in librosa later changes one function.
 *
 * Two invariants hold the whole thing together:
 *
 *   1. The reel is a whole number of bars, so it loops seamlessly — Reels
 *      autoplays on repeat, and a partial bar at the wrap is instantly audible.
 *   2. Shot boundaries land on exact frame numbers, so consecutive shots join
 *      with no sub-frame gap or overlap. Without this the global clock the
 *      dance is keyed to drifts a little at every cut.
 */

/** One camera setup. `tOffset` is its start on the reel's global clock. */
export interface ReelShot {
  index: number;
  tOffset: number;
  duration: number;
  frames: number;
  /** Bar number this shot opens on, for logging and for choosing framing. */
  bar: number;
}

export interface BeatPlan {
  grid: ReelGrid;
  shots: ReelShot[];
}

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * The bar count the reel snaps up to a multiple of.
 *
 * Always a whole number of phrases, so no move is cut off half-way through its
 * slot. On a single-move reel with a known loop length it also takes in the
 * loop, which is what made the phase-1 reel genuinely seamless — the dancer's
 * pose at the last frame is the pose at the first.
 *
 * With several moves that seamlessness is gone regardless, because the reel
 * wraps from the last phrase's move to the first phrase's. That wrap lands on a
 * downbeat, so it reads as a beat-synced cut rather than a glitch, which is the
 * best available answer short of arranging the last move back into the first.
 */
function snapUnit(spec: ReelSpec): number {
  const perMove = Math.max(1, Math.round(spec.barsPerMove));
  if (spec.dances.length !== 1 || !spec.beatsPerLoop) return perMove;
  const perLoop = Math.max(1, Math.round(spec.beatsPerLoop / spec.beatsPerBar));
  return (perMove * perLoop) / gcd(perMove, perLoop);
}

function snapBars(spec: ReelSpec): number {
  const unit = snapUnit(spec);
  return Math.ceil(Math.max(1, Math.round(spec.bars)) / unit) * unit;
}

export function planBeats(spec: ReelSpec): BeatPlan {
  const beatsPerBar = Math.max(1, Math.round(spec.beatsPerBar));
  const bpm = Math.min(220, Math.max(40, spec.bpm));

  const secondsPerBeat = 60 / bpm;
  const secondsPerBar = secondsPerBeat * beatsPerBar;
  const bars = snapBars({ ...spec, beatsPerBar, bpm });

  // Frame boundaries are derived from the *exact* musical times and rounded
  // once, rather than accumulating rounded shot lengths. Rounding per shot and
  // summing lets the error compound across a dozen cuts.
  //
  // Zero means never cut: one camera for the whole reel. That is a real choice
  // now that the moves change on their own — cutting the camera *and* the
  // choreography every couple of bars competes with itself.
  const requestedPerShot = Math.round(spec.barsPerShot);
  const barsPerShot = requestedPerShot > 0 ? requestedPerShot : bars;
  const edges: number[] = [];
  for (let bar = 0; bar < bars; bar += barsPerShot) edges.push(bar);
  edges.push(bars);

  const frameAt = (bar: number) => Math.round(bar * secondsPerBar * VIDEO.fps);

  const shots: ReelShot[] = [];
  for (let i = 0; i < edges.length - 1; i++) {
    const startFrame = frameAt(edges[i]!);
    const endFrame = frameAt(edges[i + 1]!);
    const frames = endFrame - startFrame;
    // A shot shorter than two frames can't be encoded, and at any sane tempo
    // it would be a subliminal flash anyway — fold it into the previous shot.
    if (frames < 2 && shots.length) {
      const last = shots[shots.length - 1]!;
      last.frames += frames;
      last.duration = last.frames / VIDEO.fps;
      continue;
    }
    shots.push({
      index: shots.length,
      tOffset: startFrame / VIDEO.fps,
      duration: frames / VIDEO.fps,
      frames,
      bar: edges[i]!,
    });
  }

  const totalFrames = frameAt(bars);

  return {
    grid: {
      secondsPerBeat,
      secondsPerBar,
      duration: totalFrames / VIDEO.fps,
      frames: totalFrames,
      bars,
      shots: shots.length,
      phrases: Math.ceil(bars / Math.max(1, Math.round(spec.barsPerMove))),
    },
    shots,
  };
}
