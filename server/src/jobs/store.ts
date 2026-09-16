import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { Job, JobStage, SceneArtifacts } from '../types.js';

/**
 * Jobs are folders on disk, not database rows. `job.json` is the single source
 * of truth so a job survives a server restart mid-render and stays resumable.
 */

export function jobDir(jobId: string) {
  return path.join(PATHS.output, jobId);
}

export function jobSubdir(jobId: string, kind: 'images' | 'audio' | 'clips') {
  const dir = path.join(jobDir(jobId), kind);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function jobFile(jobId: string) {
  return path.join(jobDir(jobId), 'job.json');
}

export function saveJob(job: Job): Job {
  job.updatedAt = new Date().toISOString();
  fs.mkdirSync(jobDir(job.id), { recursive: true });
  // Write-then-rename so a crash mid-write can't leave a truncated job.json.
  const tmp = jobFile(job.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, jobFile(job.id));
  return job;
}

export function loadJob(jobId: string): Job | null {
  try {
    return JSON.parse(fs.readFileSync(jobFile(jobId), 'utf8')) as Job;
  } catch {
    return null;
  }
}

export function listJobs(): Job[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => loadJob(e.name))
    .filter((j): j is Job => j !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteJob(jobId: string) {
  fs.rmSync(jobDir(jobId), { recursive: true, force: true });
}

/** Advance the stage, append to the durable log, and notify SSE listeners. */
export function setStage(job: Job, stage: JobStage, message: string, pct?: number): Job {
  job.stage = stage;
  job.log.push({ at: new Date().toISOString(), stage, message });
  saveJob(job);
  bus.publish({ jobId: job.id, stage, message, pct });
  return job;
}

/** Progress note that doesn't change the stage. */
export function note(job: Job, message: string, pct?: number) {
  job.log.push({ at: new Date().toISOString(), stage: job.stage, message });
  saveJob(job);
  bus.publish({ jobId: job.id, stage: job.stage, message, pct });
}

export function failJob(job: Job, error: string): Job {
  job.error = error;
  job.stage = 'failed';
  job.log.push({ at: new Date().toISOString(), stage: 'failed', message: error });
  saveJob(job);
  bus.publish({ jobId: job.id, stage: 'failed', message: error, error, done: true });
  return job;
}

export function setSceneArtifact(job: Job, index: number, patch: Partial<SceneArtifacts>) {
  job.scenes[index] = { ...(job.scenes[index] ?? {}), ...patch };
  saveJob(job);
}
