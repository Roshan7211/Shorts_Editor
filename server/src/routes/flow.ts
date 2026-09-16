import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bus } from '../events.js';
import { activeModelLabel, isLlmConfigured } from '../providers/llm/index.js';
import {
  FLOW_DEFAULTS, addFlowCharacter, addFlowClip, createFlow, finaliseFlow, isCastReady,
  isFlowComplete, removeFlowCharacter, removeFlowClip, writeFlowPlan,
} from '../flow/render.js';
import { suggestFlowSubject } from '../flow/plan.js';
import { deleteFlow, listFlows, loadFlow } from '../flow/store.js';

export const flowRouter = Router();

/**
 * Uploads land in the OS temp dir and are moved into the job by `addFlowClip`,
 * which deletes the temp file when it's done. Clips are large, so nothing is
 * buffered in memory.
 *
 * The size cap is generous on purpose: a 10-second 1080p download from Flow is
 * a few megabytes, but the express JSON limit elsewhere is 5mb and would reject
 * these outright, which is why this route needs its own parser.
 */
const upload = multer({
  dest: path.join(os.tmpdir(), 'flow-drops'),
  limits: { fileSize: 200 * 1024 * 1024 },
});

const fail = (res: Parameters<Parameters<Router['get']>[1]>[1], err: unknown, code = 400) =>
  res.status(code).json({ error: err instanceof Error ? err.message : String(err) });

/** Everything the Flow tab needs to render its form in one round trip. */
flowRouter.get('/options', (_req, res) => {
  res.json({
    defaults: FLOW_DEFAULTS,
    llmConfigured: isLlmConfigured(),
    model: activeModelLabel(),
  });
});

flowRouter.get('/', (_req, res) => {
  res.json({ flows: listFlows() });
});

/**
 * Writes a subject from a topic, without creating a video.
 *
 * Separate from `POST /` so the subject can be reviewed and edited before any
 * shots are planned around it — it is copied verbatim into every prompt, so
 * this is the one field worth a round trip of its own.
 */
flowRouter.post('/subject', async (req, res) => {
  if (!isLlmConfigured()) {
    return res.status(400).json({
      error: 'No script model configured. Set ANTHROPIC_API_KEY or GEMINI_API_KEY in .env.',
    });
  }
  try {
    const topic = typeof req.body?.topic === 'string' ? req.body.topic : '';
    res.json({ subject: await suggestFlowSubject(topic) });
  } catch (err) {
    fail(res, err);
  }
});

/**
 * Creates the video and writes its plan.
 *
 * Unlike jobs and reels this takes no render lock: planning is one API call and
 * everything after it is you in a browser, so two flow videos in progress at
 * once is a normal thing to want rather than a resource conflict.
 */
flowRouter.post('/', async (req, res) => {
  if (!isLlmConfigured()) {
    return res.status(400).json({
      error: 'No script model configured. Set ANTHROPIC_API_KEY or GEMINI_API_KEY in .env.',
    });
  }

  try {
    const job = createFlow({
      topic: typeof req.body?.topic === 'string' ? req.body.topic : '',
      subject: typeof req.body?.subject === 'string' ? req.body.subject : undefined,
      targetSeconds: req.body?.targetSeconds,
      shotSeconds: req.body?.shotSeconds,
    });
    res.status(201).json(await writeFlowPlan(job.id));
  } catch (err) {
    fail(res, err);
  }
});

flowRouter.get('/:id', (req, res) => {
  const job = loadFlow(req.params.id);
  if (!job) return res.status(404).json({ error: 'Flow video not found.' });
  res.json({ ...job, complete: isFlowComplete(job), castReady: isCastReady(job) });
});

/** Rerolls the whole plan. Discards any clips shot against the old one. */
flowRouter.post('/:id/plan', async (req, res) => {
  try {
    res.json(await writeFlowPlan(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

/** One scene's clip back from Flow. `index` is zero-based, matching the plan. */
flowRouter.post('/:id/shots/:index', upload.single('clip'), async (req, res) => {
  // The extra middleware argument picks an Express overload that types route
  // params as possibly-undefined; they never are for a matched named param.
  const id = String(req.params.id);
  const index = Number.parseInt(String(req.params.index), 10);
  const file = req.file;

  if (!file) return res.status(400).json({ error: 'No file was uploaded.' });
  if (!Number.isInteger(index) || index < 0) {
    fs.rmSync(file.path, { force: true });
    return res.status(400).json({ error: 'Bad scene index.' });
  }

  try {
    const job = await addFlowClip({ id, index, sourcePath: file.path });
    res.json({ ...job, complete: isFlowComplete(job), castReady: isCastReady(job) });
  } catch (err) {
    fs.rmSync(file.path, { force: true });
    fail(res, err);
  }
});

flowRouter.delete('/:id/shots/:index', (req, res) => {
  try {
    const job = removeFlowClip(req.params.id, Number.parseInt(req.params.index, 10));
    res.json({ ...job, complete: isFlowComplete(job), castReady: isCastReady(job) });
  } catch (err) {
    fail(res, err);
  }
});

/**
 * One character's reference still back from Flow.
 *
 * Uploaded as an image rather than generated locally: the point is that this
 * picture came out of Flow, so Flow will accept it as an Ingredient and keep
 * the person consistent across every scene.
 */
flowRouter.post('/:id/characters/:cid', upload.single('image'), async (req, res) => {
  const id = String(req.params.id);
  const characterId = String(req.params.cid);
  const file = req.file;

  if (!file) return res.status(400).json({ error: 'No file was uploaded.' });

  try {
    const job = await addFlowCharacter({
      id, characterId, sourcePath: file.path, originalName: file.originalname,
    });
    res.json({ ...job, complete: isFlowComplete(job), castReady: isCastReady(job) });
  } catch (err) {
    fs.rmSync(file.path, { force: true });
    fail(res, err);
  }
});

flowRouter.delete('/:id/characters/:cid', (req, res) => {
  try {
    const job = removeFlowCharacter(req.params.id, String(req.params.cid));
    res.json({ ...job, complete: isFlowComplete(job), castReady: isCastReady(job) });
  } catch (err) {
    fail(res, err);
  }
});

flowRouter.post('/:id/finalise', async (req, res) => {
  try {
    res.json(await finaliseFlow(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

flowRouter.delete('/:id', (req, res) => {
  try {
    deleteFlow(req.params.id);
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
});

/** Live progress. Same SSE contract as jobs and reels, so the client hook is shared. */
flowRouter.get('/:id/events', (req, res) => {
  const id = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  const job = loadFlow(id);
  if (job) {
    send({ jobId: id, stage: job.stage, message: 'connected', error: job.error ?? undefined });
  }

  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${id}`, onProgress);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${id}`, onProgress);
  });
});
