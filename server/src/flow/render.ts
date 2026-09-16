import fs from 'node:fs';
import path from 'node:path';
import { assembleAsmr, extractLastFrame, ingestFlowClip } from '../ffmpeg/asmr.js';
import { generateFlowPlan } from './plan.js';
import { SEAM_SECONDS } from '../ffmpeg/asmr.js';
import { flowDir, flowShotsDir, loadFlow, newFlowId, noteFlow, saveFlow, setFlowStage } from './store.js';
import type { FlowJob } from '../types.js';

/**
 * Orchestration for the Google Flow section.
 *
 * The shape here is unusual for this codebase and it is forced by the outside
 * world: Flow has no public API, so the middle of this pipeline is you, in a
 * browser tab. There is no `runFlow()` that goes from nothing to a finished
 * file. Instead there are three operations you drive from the UI —
 *
 *   1. `writeFlowPlan`  — automatic; produces the prompts to paste into Flow
 *   2. `addFlowClip`    — one call per clip you bring back
 *   3. `finaliseFlow`   — automatic; joins them into the delivered video
 *
 * — and the job persists between them, for as long as that takes.
 */

export const FLOW_DEFAULTS = {
  /**
   * 30 seconds from three 10-second generations.
   *
   * That is exactly one day of the free tier's 50 credits, with nothing left
   * over — so any shot you reroll is a shot you finish tomorrow. It buys a
   * third of a minute rather than a fifth, and two handovers instead of one,
   * which is the real cost: every join is a chance for the scene to restart.
   * Drop to 20s if you would rather keep a spare generation in hand.
   */
  targetSeconds: 30,
  shotSeconds: 10,
} as const;

/** Clamped so a hand-edited request can't plan a video you have no credits for. */
const LIMITS = { minTarget: 10, maxTarget: 60, minShot: 4, maxShot: 20 };

function clamp(value: number, min: number, max: number, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export function createFlow(opts: {
  topic?: string;
  subject?: string;
  targetSeconds?: number;
  shotSeconds?: number;
}): FlowJob {
  const targetSeconds = clamp(
    opts.targetSeconds ?? FLOW_DEFAULTS.targetSeconds,
    LIMITS.minTarget, LIMITS.maxTarget, FLOW_DEFAULTS.targetSeconds,
  );
  const shotSeconds = clamp(
    opts.shotSeconds ?? FLOW_DEFAULTS.shotSeconds,
    LIMITS.minShot, LIMITS.maxShot, FLOW_DEFAULTS.shotSeconds,
  );

  const id = newFlowId();
  fs.mkdirSync(flowShotsDir(id), { recursive: true });

  const job: FlowJob = {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: 'queued',
    error: null,
    topic: (opts.topic ?? '').trim(),
    subject: (opts.subject ?? '').trim(),
    targetSeconds,
    shotSeconds,
    plan: null,
    shots: {},
    builds: [],
    finalVideo: null,
    log: [],
  };

  return saveFlow(job);
}

function mustLoad(id: string): FlowJob {
  const job = loadFlow(id);
  if (!job) throw new Error('Flow video not found.');
  return job;
}

/** Writes the shot plan. Safe to call again to reroll the whole plan. */
export async function writeFlowPlan(id: string): Promise<FlowJob> {
  const job = mustLoad(id);

  setFlowStage(job, 'writing', 'Planning the shots…');
  job.error = null;

  try {
    job.plan = await generateFlowPlan({
      topic: job.topic,
      subject: job.subject,
      targetSeconds: job.targetSeconds,
      shotSeconds: job.shotSeconds,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    job.error = message;
    setFlowStage(job, 'failed', message);
    return job;
  }

  // A reroll invalidates any clips already shot — they were generated from
  // prompts that no longer exist, so keeping them would silently mix two plans.
  if (Object.keys(job.shots).length) {
    job.shots = {};
    fs.rmSync(flowShotsDir(id), { recursive: true, force: true });
    fs.mkdirSync(flowShotsDir(id), { recursive: true });
    noteFlow(job, 'Cleared the previous clips — they belonged to the old plan.');
  }

  job.finalVideo = null;
  setFlowStage(
    job,
    'casting',
    `Plan ready — ${job.plan.characters.length} character` +
      `${job.plan.characters.length === 1 ? '' : 's'} to generate, then ` +
      `${job.plan.shots.length} scenes.`,
  );
  return job;
}

/**
 * Takes one character's reference still back from Flow.
 *
 * Characters are generated in Flow rather than by the image stage because only
 * a Flow-generated still can be handed back to Flow as an Ingredient. A
 * Pollinations render has no standing in Flow's identity system, so consistency
 * has to be established inside the one tool that will enforce it.
 */
export async function addFlowCharacter(args: {
  id: string;
  characterId: string;
  sourcePath: string;
  /** The uploaded file's own name, used only to keep its extension. */
  originalName?: string;
}): Promise<FlowJob> {
  const { id, characterId, sourcePath, originalName } = args;
  const job = mustLoad(id);

  if (!job.plan) throw new Error('Write the story before casting.');
  const character = job.plan.characters.find((c) => c.id === characterId);
  if (!character) throw new Error(`This plan has no character "${characterId}".`);

  try {
    // Keep the real extension: Flow hands back PNG or JPEG depending on how you
    // saved it, and naming a JPEG .png works in a browser but breaks anything
    // that trusts the suffix.
    const ext = (path.extname(originalName || '') || '.png').toLowerCase();
    const safeExt = ['.png', '.jpg', '.jpeg', '.webp'].includes(ext) ? ext : '.png';
    // Remove any previous reference first — re-uploading as a different format
    // would otherwise leave the old file behind and keep being served.
    if (character.referenceImage) {
      fs.rmSync(path.join(flowDir(id), character.referenceImage), { force: true });
    }
    const dest = path.join(flowDir(id), `character-${characterId}${safeExt}`);
    fs.copyFileSync(sourcePath, dest);
    character.referenceImage = path.basename(dest);

    const ready = job.plan.characters.filter((c) => c.referenceImage).length;
    noteFlow(
      job,
      `${character.name} cast. ${ready}/${job.plan.characters.length} characters ready.`,
    );
    if (ready === job.plan.characters.length && job.stage === 'casting') {
      setFlowStage(job, 'shooting', 'Cast complete — start generating the scenes.');
    }
  } finally {
    fs.rmSync(sourcePath, { force: true });
  }

  return saveFlow(job);
}

export function removeFlowCharacter(id: string, characterId: string): FlowJob {
  const job = mustLoad(id);
  const character = job.plan?.characters.find((c) => c.id === characterId);
  if (character?.referenceImage) {
    fs.rmSync(path.join(flowDir(id), character.referenceImage), { force: true });
    character.referenceImage = null;
    if (job.stage === 'shooting') job.stage = 'casting';
  }
  return saveFlow(job);
}

/** True once every character has a reference still to upload into Flow. */
export function isCastReady(job: FlowJob): boolean {
  return Boolean(job.plan) && job.plan!.characters.every((c) => c.referenceImage);
}

/**
 * Takes one clip back from Flow.
 *
 * The last frame is extracted immediately rather than on demand, because it is
 * what the *next* shot needs before it can be generated — the UI shows it as a
 * download the moment this returns.
 */
export async function addFlowClip(args: {
  id: string;
  index: number;
  sourcePath: string;
}): Promise<FlowJob> {
  const { id, index, sourcePath } = args;
  const job = mustLoad(id);

  if (!job.plan) throw new Error('Write the story before adding clips.');
  const shot = job.plan.shots[index];
  if (!shot) throw new Error(`This plan has no scene ${index + 1}.`);

  const dir = flowShotsDir(id);
  fs.mkdirSync(dir, { recursive: true });

  const stem = `shot-${String(index + 1).padStart(2, '0')}`;
  const clipPath = path.join(dir, `${stem}.mp4`);
  const framePath = path.join(dir, `${stem}-last.jpg`);

  // Only a scene the NEXT one resumes needs its last frame extracted. Handing
  // Flow a start frame is an instruction to carry on, so offering one before a
  // hard cut would quietly undo the cut.
  const feedsContinuation = job.plan.shots[index + 1]?.transition === 'continue';

  try {
    noteFlow(job, `Processing scene ${index + 1}…`);
    const ingested = await ingestFlowClip({ sourcePath, destPath: clipPath });
    if (feedsContinuation) await extractLastFrame({ clipPath, destPath: framePath });

    job.shots[index] = {
      clip: path.join('shots', path.basename(clipPath)),
      lastFrame: feedsContinuation ? path.join('shots', path.basename(framePath)) : undefined,
      hasAudio: ingested.hasAudio,
      sourceDuration: ingested.duration,
    };
    // The plan's shotSeconds was a target for budgeting; what Flow actually
    // returned is the truth, and retiming it would wreck the audio.
    shot.duration = ingested.duration;

    // A new clip invalidates the previous cut.
    job.finalVideo = null;
    if (job.stage === 'done') job.stage = 'shooting';

    const filled = filledShots(job).length;
    noteFlow(
      job,
      `Scene ${index + 1} added (${ingested.duration.toFixed(1)}s${
        ingested.hasAudio ? '' : ', silent — no audio track in the file'
      }). ${filled}/${job.plan.shots.length} done.`,
    );
  } finally {
    fs.rmSync(sourcePath, { force: true });
  }

  return saveFlow(job);
}

export function removeFlowClip(id: string, index: number): FlowJob {
  const job = mustLoad(id);
  const artifacts = job.shots[index];
  if (artifacts) {
    for (const rel of [artifacts.clip, artifacts.lastFrame]) {
      if (rel) fs.rmSync(path.join(flowDir(id), rel), { force: true });
    }
    delete job.shots[index];
  }
  job.finalVideo = null;
  if (job.stage === 'done') job.stage = 'shooting';
  return saveFlow(job);
}

/** Indexes that have a usable clip, in shot order. */
export function filledShots(job: FlowJob): number[] {
  if (!job.plan) return [];
  return job.plan.shots
    .map((s) => s.index)
    .filter((i) => Boolean(job.shots[i]?.clip));
}

export function isFlowComplete(job: FlowJob): boolean {
  return Boolean(job.plan) && filledShots(job).length === job.plan!.shots.length;
}

/**
 * Joins the scenes into a delivered file. Requires every scene to be filled.
 *
 * Each build is kept rather than overwritten. Rebuilding almost always means
 * you replaced one scene and want to see whether it is actually better, and a
 * cut you cannot compare against is one you have to trust from memory.
 */
export async function finaliseFlow(id: string): Promise<FlowJob> {
  const job = mustLoad(id);

  if (!job.plan) throw new Error('Write the story before building.');
  if (!isFlowComplete(job)) {
    const missing = job.plan.shots
      .map((s) => s.index)
      .filter((i) => !job.shots[i]?.clip)
      .map((i) => i + 1);
    throw new Error(`Still waiting on scene ${missing.join(', ')}.`);
  }

  setFlowStage(job, 'assembling', 'Cutting the scenes together…');
  job.error = null;

  try {
    const order = filledShots(job);
    const clipPaths = order.map((i) => path.join(flowDir(id), job.shots[i]!.clip!));
    const durations = order.map((i) => job.shots[i]!.sourceDuration ?? job.shotSeconds);
    // A cut is a cut: no dissolve. Only a scene marked 'continue' gets a short
    // blend, and even then it is there to hide the generator's seam rather than
    // as an effect. Crossfading every join is what made the first version feel
    // like a screensaver.
    const seams = order
      .slice(1)
      .map((i) => (job.plan!.shots[i]?.transition === 'continue' ? SEAM_SECONDS : 0));

    const file = `final-${String((job.builds?.length ?? 0) + 1).padStart(2, '0')}.mp4`;
    const result = await assembleAsmr({
      clipPaths,
      durations,
      seams,
      destPath: path.join(flowDir(id), file),
    });

    job.builds.push({ file, at: new Date().toISOString(), duration: result.duration });
    job.finalVideo = file;
    setFlowStage(
      job,
      'done',
      `Build ${job.builds.length} finished — ${result.duration.toFixed(1)}s.`,
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    job.error = message;
    setFlowStage(job, 'failed', message);
  }

  return job;
}
