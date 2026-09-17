import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { ClipJob, ClipStage } from '../types.js';

/**
 * Clip jobs are folders under output/ named `clip-*`, holding `clip.json`.
 *
 * Same prefix scheme as reels, flows and photos, for the same reason: listings
 * stay apart without a database, and every lister ignores folders whose own
 * record won't parse.
 *
 * One job is one source video. The downloaded source stays in the folder after
 * the cut so a re-cut with different boundaries costs no bandwidth — it is by
 * far the largest thing here, and by far the slowest to fetch again.
 */

const PREFIX = 'clip-';

export const clipDir = (id: string) => path.join(PATHS.output, id);
export const clipPath = (id: string, ...rest: string[]) => path.join(clipDir(id), ...rest);
const clipFile = (id: string) => clipPath(id, 'clip.json');

/** Absolute paths to the working files every stage shares. */
export const sourceFile = (id: string) => clipPath(id, 'source.mp4');
export const wordsFile = (id: string) => clipPath(id, 'words.json');

export function newClipId(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${PREFIX}${stamp}-${Math.random().toString(16).slice(2, 10)}`;
}

export function saveClip(job: ClipJob): ClipJob {
  job.updatedAt = new Date().toISOString();
  fs.mkdirSync(clipDir(job.id), { recursive: true });
  // Written via a temp file and renamed: a job read mid-write would otherwise
  // parse as corrupt and drop out of the listing entirely.
  const tmp = clipFile(job.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, clipFile(job.id));
  return job;
}

export function loadClip(id: string): ClipJob | null {
  try {
    const job = JSON.parse(fs.readFileSync(clipFile(id), 'utf8')) as ClipJob;
    job.candidates ??= [];
    job.log ??= [];
    // Added after jobs were already on disk; both are read unconditionally.
    job.rawness ??= null;
    job.force ??= false;
    // Styled cuts always burned their text before this was a choice.
    job.captions ??= true;
    return job;
  } catch {
    return null;
  }
}

export function listClips(): ClipJob[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(PREFIX))
    .map((e) => loadClip(e.name))
    .filter((j): j is ClipJob => j !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteClip(id: string) {
  if (!id.startsWith(PREFIX)) throw new Error(`Not a clip job: ${id}`);
  fs.rmSync(clipDir(id), { recursive: true, force: true });
}

/**
 * Advances the job, appends to its durable log, and publishes to the bus.
 *
 * The log is the record the tab reads on reload; the bus is only for clients
 * that happen to be connected while the stage runs.
 */
export function progress(
  job: ClipJob,
  stage: ClipStage,
  message: string,
  extra: { pct?: number; done?: boolean; error?: string } = {},
): ClipJob {
  job.stage = stage;
  job.log.push({ at: new Date().toISOString(), stage, message });
  if (extra.error !== undefined) job.error = extra.error;
  saveClip(job);
  bus.publish({ jobId: job.id, stage, message, ...extra });
  return job;
}
