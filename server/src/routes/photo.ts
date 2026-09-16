import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bus } from '../events.js';
import { isSegmentationAvailable } from '../photo/analyse.js';
import {
  DEFAULT_RECIPE, acceptPhoto, analysisBacklog, exportPhoto, previewGeometry, reanalyse,
  resolvedDials, updateRecipe,
} from '../photo/job.js';
import { LOOKS } from '../photo/looks.js';
import { cropLabel, listLuts } from '../photo/pipeline.js';
import { deletePhoto, listPhotos, loadPhoto } from '../photo/store.js';
import type { CropFormat, PhotoJob } from '../types.js';

export const photoRouter = Router();

/**
 * Uploads land in the OS temp dir and are moved into the job by `acceptPhoto`.
 * 80MB covers a 48-megapixel HEIC and an iPhone ProRAW DNG; nothing is
 * buffered in memory, because the file is copied straight to its job folder.
 *
 * The file cap is per request, and the client uploads in small batches, so it
 * is a guard against a malformed request rather than a limit on how many
 * photos you can work on.
 */
export const PHOTOS_PER_REQUEST = 12;

const upload = multer({
  dest: path.join(os.tmpdir(), 'photo-drops'),
  limits: { fileSize: 80 * 1024 * 1024, files: PHOTOS_PER_REQUEST },
});

/**
 * multer aborts the request stream when a limit trips, so the browser can see
 * the connection drop before it sees the response and report it as a bare
 * "Failed to fetch". Naming the limit that was hit is the difference between
 * a fixable message and a mystery.
 */
const uploadFiles: RequestHandler = (req, res, next) => {
  upload.array('photos', PHOTOS_PER_REQUEST)(req, res, (err: unknown) => {
    if (!err) return next();
    const code = (err as { code?: string }).code;
    const message =
      code === 'LIMIT_FILE_SIZE'
        ? 'That file is over 80MB. Export a smaller copy and try again.'
        : code === 'LIMIT_FILE_COUNT' || code === 'LIMIT_UNEXPECTED_FILE'
          ? `Too many photos in one go — send at most ${PHOTOS_PER_REQUEST} per request.`
          : err instanceof Error
            ? err.message
            : 'The upload could not be read.';
    res.status(400).json({ error: message });
  });
};

const fail = (res: Parameters<Parameters<Router['get']>[1]>[1], err: unknown, code = 400) =>
  res.status(code).json({ error: err instanceof Error ? err.message : String(err) });

/** Everything the tab needs to draw its controls in one round trip. */
photoRouter.get('/options', (_req, res) => {
  res.json({
    looks: LOOKS,
    luts: listLuts(),
    defaults: DEFAULT_RECIPE,
    formats: (['portrait', 'square', 'story', 'landscape', 'original'] as CropFormat[]).map(
      (id) => ({ id, label: cropLabel(id) }),
    ),
    /** Without it there is no subject matte: no smart crop and no background blur. */
    segmentation: isSegmentationAvailable(),
    /** How many files the client may put in one upload. */
    perRequest: PHOTOS_PER_REQUEST,
  });
});

photoRouter.get('/', (_req, res) => {
  res.json({ photos: listPhotos(), analysing: analysisBacklog() });
});

/**
 * Drop one or more photos.
 *
 * Returns as soon as the files are on disk, with every job in `queued`. The
 * analysis runs behind the response and the tab watches for it — see
 * `acceptPhoto` for why this is not done inline.
 */
photoRouter.post('/', uploadFiles, (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (files.length === 0) return res.status(400).json({ error: 'No files were uploaded.' });

  const created = [];
  const failed: { name: string; error: string }[] = [];

  for (const file of files) {
    try {
      created.push(decorate(acceptPhoto({ sourcePath: file.path, originalName: file.originalname })));
    } catch (err) {
      fs.rmSync(file.path, { force: true });
      failed.push({
        name: file.originalname,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (created.length === 0) {
    return res.status(400).json({ error: failed[0]?.error ?? 'Nothing could be read.' });
  }
  res.status(201).json({ photos: created, failed });
});

/** Retry a photo that failed, or one stranded by a restart. */
photoRouter.post('/:id/reanalyse', (req, res) => {
  try {
    res.json(decorate(reanalyse(req.params.id)));
  } catch (err) {
    fail(res, err);
  }
});

/** Server-computed extras every single-job response carries. */
const decorate = (job: PhotoJob) => ({
  ...job,
  geometry: previewGeometry(job),
  dials: resolvedDials(job),
});

photoRouter.get('/:id', (req, res) => {
  const job = loadPhoto(req.params.id);
  if (!job) return res.status(404).json({ error: 'Photo not found.' });
  res.json(decorate(job));
});

/** Change the grade. Responds with the job once its preview has been rebuilt. */
photoRouter.patch('/:id/recipe', async (req, res) => {
  try {
    res.json(decorate(await updateRecipe(req.params.id, req.body)));
  } catch (err) {
    fail(res, err);
  }
});

/** Render the full-resolution posts. */
photoRouter.post('/:id/export', async (req, res) => {
  try {
    const formats = Array.isArray(req.body?.formats) ? (req.body.formats as CropFormat[]) : [];
    res.json(decorate(await exportPhoto(req.params.id, formats)));
  } catch (err) {
    fail(res, err);
  }
});

photoRouter.delete('/:id', (req, res) => {
  try {
    deletePhoto(req.params.id);
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
});

/** Live progress. Same SSE contract as jobs, reels and flows. */
photoRouter.get('/:id/events', (req, res) => {
  const id = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const job = loadPhoto(id);
  if (job) send({ jobId: id, stage: job.stage, message: 'connected', error: job.error ?? undefined });

  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${id}`, onProgress);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${id}`, onProgress);
  });
});
