import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { ReelJob, ReelStage } from '../types.js';

/**
 * Reels are folders under output/, exactly like jobs, but named `reel-*` and
 * holding `reel.json` instead of `job.json`.
 *
 * The prefix keeps the two listings apart without a database: `listJobs()`
 * reads job.json from every output subfolder and drops anything that fails to
 * parse, so reels are already invisible to it, and the prefix means you can
 * tell them apart in Finder too.
 */

const PREFIX = 'reel-';

export function reelDir(id: string) {
  return path.join(PATHS.output, id);
}

function reelFile(id: string) {
  return path.join(reelDir(id), 'reel.json');
}

export function newReelId(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${PREFIX}${stamp}-${Math.random().toString(16).slice(2, 10)}`;
}

export function saveReel(reel: ReelJob): ReelJob {
  reel.updatedAt = new Date().toISOString();
  fs.mkdirSync(reelDir(reel.id), { recursive: true });
  // Write-then-rename, so a crash mid-write can't truncate the record.
  const tmp = reelFile(reel.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(reel, null, 2));
  fs.renameSync(tmp, reelFile(reel.id));
  return reel;
}

export function loadReel(id: string): ReelJob | null {
  try {
    return JSON.parse(fs.readFileSync(reelFile(id), 'utf8')) as ReelJob;
  } catch {
    return null;
  }
}

export function listReels(): ReelJob[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(PREFIX))
    .map((e) => loadReel(e.name))
    .filter((r): r is ReelJob => r !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteReel(id: string) {
  if (!id.startsWith(PREFIX)) throw new Error('Not a reel id.');
  fs.rmSync(reelDir(id), { recursive: true, force: true });
}

export function setReelStage(reel: ReelJob, stage: ReelStage, message: string, pct?: number) {
  reel.stage = stage;
  reel.log.push({ at: new Date().toISOString(), stage, message });
  saveReel(reel);
  // `done` closes the client's stream, so it has to be flagged here as well as
  // on failure — otherwise the UI sits on a spinner after a successful render.
  bus.publish({ jobId: reel.id, stage, message, pct, done: stage === 'done' });
}

export function noteReel(reel: ReelJob, message: string, pct?: number) {
  reel.log.push({ at: new Date().toISOString(), stage: reel.stage, message });
  saveReel(reel);
  bus.publish({ jobId: reel.id, stage: reel.stage, message, pct });
}

export function failReel(reel: ReelJob, error: string): ReelJob {
  reel.error = error;
  reel.stage = 'failed';
  reel.log.push({ at: new Date().toISOString(), stage: 'failed', message: error });
  saveReel(reel);
  bus.publish({ jobId: reel.id, stage: 'failed', message: error, error, done: true });
  return reel;
}
