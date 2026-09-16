import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { PhotoJob, PhotoStage } from '../types.js';

/**
 * Photo jobs are folders under output/ named `photo-*`, holding `photo.json`.
 *
 * The same prefix scheme as reels and flows, for the same reason: it keeps the
 * listings apart without a database, and every other lister already ignores
 * folders whose own record won't parse.
 *
 * One job is one photograph. A shoot of forty is forty jobs rather than one
 * album, because everything the tab does — analyse, grade, export — is
 * per-image anyway, and a batch would only be a loop wearing a hat.
 */

const PREFIX = 'photo-';

export const photoDir = (id: string) => path.join(PATHS.output, id);
export const photoPath = (id: string, ...rest: string[]) => path.join(photoDir(id), ...rest);
const photoFile = (id: string) => photoPath(id, 'photo.json');

export function newPhotoId(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${PREFIX}${stamp}-${Math.random().toString(16).slice(2, 10)}`;
}

export function savePhoto(job: PhotoJob): PhotoJob {
  job.updatedAt = new Date().toISOString();
  fs.mkdirSync(photoDir(job.id), { recursive: true });
  const tmp = photoFile(job.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(job, null, 2));
  fs.renameSync(tmp, photoFile(job.id));
  return job;
}

export function loadPhoto(id: string): PhotoJob | null {
  try {
    const job = JSON.parse(fs.readFileSync(photoFile(id), 'utf8')) as PhotoJob;
    job.exports ??= [];
    job.log ??= [];
    return job;
  } catch {
    return null;
  }
}

export function listPhotos(): PhotoJob[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(PREFIX))
    .map((e) => loadPhoto(e.name))
    .filter((j): j is PhotoJob => j !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deletePhoto(id: string) {
  if (!id.startsWith(PREFIX)) throw new Error('Not a photo id.');
  fs.rmSync(photoDir(id), { recursive: true, force: true });
}

export function setPhotoStage(job: PhotoJob, stage: PhotoStage, message: string): PhotoJob {
  job.stage = stage;
  job.log.push({ at: new Date().toISOString(), stage, message });
  savePhoto(job);
  bus.publish({ jobId: job.id, stage, message, done: stage === 'ready' || stage === 'failed' });
  return job;
}

export function failPhoto(job: PhotoJob, error: string): PhotoJob {
  job.error = error;
  job.stage = 'failed';
  job.log.push({ at: new Date().toISOString(), stage: 'failed', message: error });
  savePhoto(job);
  bus.publish({ jobId: job.id, stage: 'failed', message: error, error, done: true });
  return job;
}
