import { Router } from 'express';
import { bus } from '../events.js';
import { availableAvatars } from '../settings.js';
import { listBackgrounds } from '../backgrounds.js';
import { currentlyRunning } from '../pipeline.js';
import { listDances, listTracks } from '../reels/dances.js';
import { planBeats } from '../reels/beats.js';
import {
  createReel, currentReel, normaliseSpec, runReel, validateSpec, REEL_DEFAULTS,
} from '../reels/render.js';
import { deleteReel, listReels, loadReel } from '../reels/store.js';

export const reelsRouter = Router();

/** Everything the Insta Reels tab needs to render its form in one round trip. */
reelsRouter.get('/options', (_req, res) => {
  res.json({
    avatars: availableAvatars(),
    dances: listDances().map(({ id, name, source }) => ({ id, name, source })),
    tracks: listTracks(),
    backgrounds: listBackgrounds(),
    defaults: REEL_DEFAULTS,
  });
});

/**
 * The derived timing for a spec, without committing to a render.
 *
 * The bar count and the duration are not what you typed — bars snap up to a
 * whole number of dance loops so the video loops seamlessly — so the form shows
 * the real numbers before you spend ten minutes on frames.
 */
reelsRouter.post('/preview', (req, res) => {
  const spec = normaliseSpec(req.body ?? {});
  res.json({ spec, grid: planBeats(spec).grid, problems: validateSpec(spec) });
});

reelsRouter.get('/', (_req, res) => {
  res.json({ running: currentReel(), reels: listReels() });
});

reelsRouter.post('/', (req, res) => {
  // The two pipelines share one GPU, one Chrome and a dual-core machine, so
  // they queue against each other rather than only against themselves.
  const busy = currentReel() ?? currentlyRunning();
  if (busy) return res.status(409).json({ error: `${busy} is still rendering.` });

  try {
    const reel = createReel(req.body ?? {});
    void runReel(reel.id);
    res.status(201).json(reel);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

reelsRouter.get('/:id', (req, res) => {
  const reel = loadReel(req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found.' });
  res.json(reel);
});

reelsRouter.delete('/:id', (req, res) => {
  if (currentReel() === req.params.id) {
    return res.status(409).json({ error: 'Cannot delete a reel while it is rendering.' });
  }
  try {
    deleteReel(req.params.id);
    res.status(204).end();
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

/** Live progress. Same SSE contract as jobs, so the client hook is shared. */
reelsRouter.get('/:id/events', (req, res) => {
  const id = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  const reel = loadReel(id);
  if (reel) {
    send({ jobId: id, stage: reel.stage, message: 'connected', error: reel.error ?? undefined });
  }

  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${id}`, onProgress);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${id}`, onProgress);
  });
});
