import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { AdJob, AdStage } from '../types.js';

/**
 * Ad jobs are folders under output/ named `ad-*`, holding `ad.json`.
 *
 * Same prefix scheme as reels, flows and photos. Deliberately not in the
 * cleanup sweep's prefix list: an ad is something you keep and post again,
 * and at ~30MB a folder it is not what fills the disk.
 */

const PREFIX = 'ad-';

export const adDir = (id: string) => path.join(PATHS.output, id);
export const adPath = (id: string, ...rest: string[]) => path.join(adDir(id), ...rest);
const adFile = (id: string) => adPath(id, 'ad.json');

export function newAdId(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${PREFIX}${stamp}-${Math.random().toString(16).slice(2, 10)}`;
}

export function saveAd(job: AdJob): AdJob {
  job.updatedAt = new Date().toISOString();
  fs.mkdirSync(adDir(job.id), { recursive: true });
  const tmp = adFile(job.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, adFile(job.id));
  return job;
}

export function loadAd(id: string): AdJob | null {
  if (!id.startsWith(PREFIX) || id.includes('/') || id.includes('..')) return null;
  try {
    const job = JSON.parse(fs.readFileSync(adFile(id), 'utf8')) as AdJob;
    job.log ??= [];
    job.previews ??= [];
    // Before failed previews kept the stage, one could leave a finished ad marked "planned".
    if (job.stage === 'planned' && job.video && fs.existsSync(adPath(id, job.video))) job.stage = 'ready';
    return job;
  } catch {
    return null;
  }
}

export function listAds(): AdJob[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(PREFIX))
    .map((e) => loadAd(e.name))
    .filter((j): j is AdJob => j !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteAd(id: string) {
  if (!loadAd(id)) throw new Error('Not an ad id.');
  fs.rmSync(adDir(id), { recursive: true, force: true });
}

/** The log is for reading back what happened, not an archive: the last entries are enough. */
const LOG_LIMIT = 100;

function log(job: AdJob, stage: AdStage, message: string) {
  job.log.push({ at: new Date().toISOString(), stage, message });
  if (job.log.length > LOG_LIMIT) job.log = job.log.slice(-LOG_LIMIT);
}

export function setAdStage(job: AdJob, stage: AdStage, message: string, pct?: number): AdJob {
  job.stage = stage;
  job.error = null;
  log(job, stage, message);
  saveAd(job);
  bus.publish({ jobId: job.id, stage, message, pct, done: stage === 'ready' });
  return job;
}

/** Progress inside a stage, without writing a log line per frame. */
export function reportAd(job: AdJob, message: string, pct: number) {
  bus.publish({ jobId: job.id, stage: job.stage, message, pct });
}

export function failAd(job: AdJob, error: string, stage: AdStage = 'failed'): AdJob {
  job.error = error;
  job.stage = stage;
  log(job, 'failed', error);
  saveAd(job);
  bus.publish({ jobId: job.id, stage: 'failed', message: error, error, done: true });
  return job;
}
