import { Router } from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { bus } from '../events.js';
import { jobDir, listJobs, loadJob, saveJob, deleteJob } from '../jobs/store.js';
import { createJob, runJob, rebuildJob, currentlyRunning } from '../pipeline.js';
import { currentReel } from '../reels/render.js';
import { isCastReady } from '../settings.js';
import { listScriptFiles } from '../providers/llm/fromFile.js';
import { listBackgrounds } from '../backgrounds.js';
import { cameraNames, discoverMotions } from '../render3d/plan.js';
import type { ClipProviderName } from '../types.js';

export const jobsRouter = Router();

jobsRouter.get('/', (_req, res) => {
  res.json({ running: currentlyRunning(), jobs: listJobs() });
});

/**
 * Creates and immediately starts a job. The run is fire-and-forget: progress
 * arrives over SSE, so the HTTP call returns as soon as the job exists.
 */
jobsRouter.post('/', (req, res) => {
  if (!isCastReady()) {
    return res
      .status(400)
      .json({ error: 'Every character needs a name, an avatar and a voice — check the Cast tab.' });
  }
  // Reels drive the same headless Chrome on the same two cores, so the two
  // pipelines queue against each other, not just against themselves.
  const busy = currentlyRunning() ?? currentReel();
  if (busy) {
    return res.status(409).json({ error: `${busy} is still rendering.` });
  }

  const mode = req.body?.scriptFile ? 'file' : 'text';
  const scriptText = typeof req.body?.scriptText === 'string' ? req.body.scriptText : '';

  if (mode === 'text' && !scriptText.trim()) {
    return res.status(400).json({ error: 'Paste a script before generating.' });
  }

  const job = createJob({
    topicMode: mode,
    scriptText,
    scriptFile: typeof req.body?.scriptFile === 'string' ? req.body.scriptFile : undefined,
    backgroundId: typeof req.body?.backgroundId === 'string' ? req.body.backgroundId : undefined,
    clipProvider: req.body?.clipProvider as ClipProviderName | undefined,
  });

  void runJob(job.id);
  res.status(201).json(job);
});

/** Everything a script line is allowed to name, for the editor's reference. */
jobsRouter.get('/script/vocabulary', (_req, res) => {
  res.json({
    emotions: ['neutral', 'happy', 'excited', 'surprised', 'annoyed', 'confused', 'smug', 'sad'],
    cameras: cameraNames(),
    animations: Object.keys(discoverMotions()).sort(),
  });
});

/** The reusable background library. */
jobsRouter.get('/backgrounds/library', (_req, res) => {
  res.json({ backgrounds: listBackgrounds() });
});

/** Hand-written scripts available in scripts/. */
jobsRouter.get('/scripts/available', (_req, res) => {
  res.json({ files: listScriptFiles() });
});

jobsRouter.get('/:id', (req, res) => {
  const job = loadJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  res.json(job);
});

jobsRouter.delete('/:id', (req, res) => {
  if (currentlyRunning() === req.params.id) {
    return res.status(409).json({ error: 'Cannot delete a job while it is rendering.' });
  }
  deleteJob(req.params.id);
  res.status(204).end();
});

/** Live progress. One stream per job; the client reconnects automatically. */
jobsRouter.get('/:id/events', (req, res) => {
  const jobId = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    // Node buffers small writes behind Nagle; disable it for prompt delivery.
    'X-Accel-Buffering': 'no',
  });

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  // Replay current state so a late subscriber isn't stuck showing nothing.
  const job = loadJob(jobId);
  if (job) send({ jobId, stage: job.stage, message: 'connected', error: job.error ?? undefined });

  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${jobId}`, onProgress);

  // Comment frames keep proxies and browsers from dropping an idle stream.
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${jobId}`, onProgress);
  });
});

/** Inline edits from the review screen. Nothing re-renders until Rebuild. */
jobsRouter.patch('/:id/scenes/:index', (req, res) => {
  const job = loadJob(req.params.id);
  if (!job?.script) return res.status(404).json({ error: 'Job or script not found.' });

  const index = Number(req.params.index);
  const scene = job.script.scenes.find((s) => s.index === index);
  if (!scene) return res.status(404).json({ error: 'Scene not found.' });

  const { narration, imagePrompt, motionPrompt } = req.body ?? {};
  if (typeof narration === 'string') scene.narration = narration;
  if (typeof imagePrompt === 'string') scene.imagePrompt = imagePrompt;
  if (typeof motionPrompt === 'string') scene.motionPrompt = motionPrompt;

  saveJob(job);
  res.json(scene);
});

/** Edits to the YouTube metadata the model drafted. */
jobsRouter.patch('/:id/meta', (req, res) => {
  const job = loadJob(req.params.id);
  if (!job?.script) return res.status(404).json({ error: 'Job or script not found.' });

  const { title, description, tags } = req.body ?? {};
  if (typeof title === 'string') job.script.title = title;
  if (typeof description === 'string') job.script.description = description;
  if (Array.isArray(tags)) job.script.tags = tags.map(String);

  saveJob(job);
  res.json(job.script);
});

/**
 * Surgical repair. Pass the scenes you touched and what to redo; untouched
 * scenes reuse their existing artifacts, so this is far cheaper than a re-run.
 */
jobsRouter.post('/:id/rebuild', (req, res) => {
  const job = loadJob(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found.' });
  if (currentlyRunning()) {
    return res.status(409).json({ error: `Job ${currentlyRunning()} is still rendering.` });
  }

  const sceneIndexes = Array.isArray(req.body?.sceneIndexes)
    ? req.body.sceneIndexes.map(Number).filter(Number.isInteger)
    : undefined;

  void rebuildJob(job.id, {
    sceneIndexes,
    regenerateImages: Boolean(req.body?.regenerateImages),
    regenerateVoice: Boolean(req.body?.regenerateVoice),
  });

  res.status(202).json({ started: true, jobId: job.id, sceneIndexes });
});

/** Reveals the job folder path so you can drop manual clips into it. */
jobsRouter.get('/:id/folder', (req, res) => {
  const dir = jobDir(req.params.id);
  if (!fs.existsSync(dir)) return res.status(404).json({ error: 'Job folder not found.' });
  res.json({ path: dir, clips: path.join(dir, 'clips') });
});
