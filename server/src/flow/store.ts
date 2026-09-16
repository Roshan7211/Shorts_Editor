import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { FlowJob, FlowStage } from '../types.js';

/**
 * Flow jobs are folders under output/ named `flow-*`, holding `flow.json`.
 *
 * Same scheme as reels — the prefix keeps the three listings apart without a
 * database, and `listJobs()` already ignores anything whose job.json won't
 * parse, so these are invisible to it.
 *
 * One difference from both: a flow job is long-lived and idle. It sits in
 * `shooting` for as long as it takes you to go and make the clips, possibly
 * across a restart of the server, so every mutation is persisted immediately
 * rather than held in memory until the run finishes.
 */

const PREFIX = 'flow-';

export function flowDir(id: string) {
  return path.join(PATHS.output, id);
}

/** Where dropped clips and their extracted frames live. */
export function flowShotsDir(id: string) {
  return path.join(flowDir(id), 'shots');
}

function flowFile(id: string) {
  return path.join(flowDir(id), 'flow.json');
}

export function newFlowId(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${PREFIX}${stamp}-${Math.random().toString(16).slice(2, 10)}`;
}

export function saveFlow(job: FlowJob): FlowJob {
  job.updatedAt = new Date().toISOString();
  fs.mkdirSync(flowDir(job.id), { recursive: true });
  // Write-then-rename, so a crash mid-write can't truncate the record.
  const tmp = flowFile(job.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, flowFile(job.id));
  return job;
}

export function loadFlow(id: string): FlowJob | null {
  try {
    const job = JSON.parse(fs.readFileSync(flowFile(id), 'utf8')) as FlowJob;
    // Records written before a field existed are still on disk, and a flow job
    // is long-lived by design — one can sit in `shooting` across a week of
    // releases. Defaults are applied on read rather than by a migration pass so
    // an old job opens instead of crashing the tab it appears in.
    job.builds ??= [];
    job.shots ??= {};
    return job;
  } catch {
    return null;
  }
}

export function listFlows(): FlowJob[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(PREFIX))
    .map((e) => loadFlow(e.name))
    .filter((j): j is FlowJob => j !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteFlow(id: string) {
  if (!id.startsWith(PREFIX)) throw new Error('Not a flow id.');
  fs.rmSync(flowDir(id), { recursive: true, force: true });
}

export function setFlowStage(job: FlowJob, stage: FlowStage, message: string, pct?: number) {
  job.stage = stage;
  job.log.push({ at: new Date().toISOString(), stage, message });
  saveFlow(job);
  // `done` closes the client's stream. `shooting` deliberately does not — the
  // job is idle, not finished, and the UI keeps the connection so a drop made
  // in another tab still lands live.
  bus.publish({ jobId: job.id, stage, message, pct, done: stage === 'done' });
}

export function noteFlow(job: FlowJob, message: string, pct?: number) {
  job.log.push({ at: new Date().toISOString(), stage: job.stage, message });
  saveFlow(job);
  bus.publish({ jobId: job.id, stage: job.stage, message, pct });
}

export function failFlow(job: FlowJob, error: string): FlowJob {
  job.error = error;
  job.stage = 'failed';
  job.log.push({ at: new Date().toISOString(), stage: 'failed', message: error });
  saveFlow(job);
  bus.publish({ jobId: job.id, stage: 'failed', message: error, error, done: true });
  return job;
}
