import { Router } from 'express';
import { bus } from '../events.js';
import { DEFAULT_COUNT, createClipJob, recutOne } from '../clips/job.js';
import { deleteClip, listClips, loadClip, saveClip } from '../clips/store.js';
import { isYtDlpAvailable } from '../clips/source.js';
import { BROWSE, discover, trending } from '../clips/discover.js';
import { measureRawness } from '../clips/rawness.js';
import { activeModelLabel, isLlmConfigured } from '../providers/llm/index.js';
import type { ClipJob, ClipStyle } from '../types.js';

export const clipsRouter = Router();

const fail = (res: Parameters<Parameters<Router['get']>[1]>[1], err: unknown, code = 400) =>
  res.status(code).json({ error: err instanceof Error ? err.message : String(err) });

/**
 * Media URLs are added on the way out rather than stored.
 *
 * The job record keeps paths relative to its own folder, so moving or renaming
 * output/ never invalidates a saved job — the same reason every other job type
 * here stores relative paths.
 */
const decorate = (job: ClipJob) => ({
  ...job,
  candidates: job.candidates.map((c) => ({
    ...c,
    url: c.file ? `/media/${job.id}/${c.file}` : null,
  })),
});

/** Everything the tab needs to decide what to show before anything is created. */
clipsRouter.get('/options', (_req, res) => {
  res.json({
    ytdlp: isYtDlpAvailable(),
    llm: isLlmConfigured(),
    model: isLlmConfigured() ? activeModelLabel() : null,
    defaultCount: DEFAULT_COUNT,
    styles: [
      {
        id: 'auto',
        label: 'Auto',
        blurb: 'Each clip picks its own treatment from how often the source cuts.',
      },
      {
        id: 'headline',
        label: 'Headline',
        blurb: 'Black ground, premise stated across the top, one-word serif captions.',
      },
      {
        id: 'closeup',
        label: 'Close-up',
        blurb: 'Frame-filling crop, one line held throughout. For fast multi-camera talk.',
      },
      {
        id: 'cinematic',
        label: 'Cinematic',
        blurb: 'Mirrored scan-lined bands, vignette, yellow caps captions.',
      },
    ],
  });
});

/**
 * Finds raw clips, ready to edit.
 *
 * Two passes inside — see discover.ts for why a flat listing alone reports no
 * duration and why searching for clips by phrase does not work.
 */
clipsRouter.get('/discover', async (req, res) => {
  try {
    const results = await discover({
      channel: String(req.query.channel ?? '') || undefined,
      query: String(req.query.q ?? '').trim() || undefined,
      minSeconds: Number(req.query.min ?? 15),
      maxSeconds: Number(req.query.max ?? 60),
      limit: Number(req.query.limit ?? 12),
    });
    res.json({ results });
  } catch (err) {
    fail(res, err);
  }
});

/** Trending clips pooled across every clip channel. */
clipsRouter.get('/discover/trending', async (req, res) => {
  try {
    const l = String(req.query.language ?? 'any');
    res.json({
      results: await trending({
        language: l === 'hindi' || l === 'english' ? l : 'any',
        limit: Number(req.query.limit ?? 18),
      }),
    });
  } catch (err) {
    fail(res, err);
  }
});

/**
 * How edited a clip already is, before committing to a download.
 *
 * Costs a few seconds — it fetches a six-second sample — so the tab asks for
 * one result at a time rather than the whole page at once.
 */
clipsRouter.get('/rawness', async (req, res) => {
  try {
    const url = String(req.query.url ?? '');
    if (!/^https?:\/\//.test(url)) return res.status(400).json({ error: 'Bad url.' });
    res.json(await measureRawness(url));
  } catch (err) {
    fail(res, err);
  }
});

/** Everything browsable, so the tab can draw its buttons before anything runs. */
clipsRouter.get('/discover/channels', (_req, res) => {
  res.json({
    channels: BROWSE.map((c) => ({
      id: c.id, name: c.name, language: c.language, kind: c.kind,
    })),
  });
});

clipsRouter.get('/', (_req, res) => {
  res.json({ clips: listClips().map(decorate) });
});

clipsRouter.post('/', (req, res) => {
  try {
    const url = String(req.body?.url ?? '').trim();
    if (!url) return res.status(400).json({ error: 'Paste a YouTube link first.' });
    const count = Number(req.body?.count ?? DEFAULT_COUNT);
    const style = String(req.body?.style ?? 'auto') as ClipStyle | 'auto';
    const raw = Boolean(req.body?.raw);
    // Set once the user has seen the rawness warning and chosen to go ahead.
    const force = Boolean(req.body?.force);
    // Defaults on: a styled cut that silently dropped its captions would be a
    // stranger surprise than one that keeps them.
    const captions = req.body?.captions === undefined ? true : Boolean(req.body.captions);
    res.status(201).json(decorate(createClipJob(url, count, style, raw, force, captions)));
  } catch (err) {
    fail(res, err);
  }
});

clipsRouter.get('/:id', (req, res) => {
  const job = loadClip(req.params.id);
  if (!job) return res.status(404).json({ error: 'Clip job not found.' });
  res.json(decorate(job));
});

/**
 * Edit one candidate: its title, or where it starts and ends.
 *
 * Changing the boundaries does not re-cut on its own — the tab asks for that
 * separately, so a couple of nudges cost one render rather than one each.
 */
clipsRouter.patch('/:id/candidate/:index', (req, res) => {
  try {
    const job = loadClip(req.params.id);
    if (!job) return res.status(404).json({ error: 'Clip job not found.' });
    const c = job.candidates.find((x) => x.index === Number(req.params.index));
    if (!c) return res.status(404).json({ error: 'Clip not found.' });

    if (typeof req.body?.title === 'string') c.title = req.body.title.trim() || null;
    if (typeof req.body?.style === 'string') c.style = req.body.style as ClipStyle;
    if (Number.isFinite(req.body?.start)) c.start = Math.max(0, Number(req.body.start));
    if (Number.isFinite(req.body?.end)) c.end = Number(req.body.end);
    if (c.end <= c.start) return res.status(400).json({ error: 'The end must come after the start.' });

    res.json(decorate(saveClip(job)));
  } catch (err) {
    fail(res, err);
  }
});

clipsRouter.post('/:id/recut/:index', async (req, res) => {
  try {
    res.json(decorate(await recutOne(req.params.id, Number(req.params.index))));
  } catch (err) {
    fail(res, err);
  }
});

clipsRouter.delete('/:id', (req, res) => {
  try {
    deleteClip(req.params.id);
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
});

/** Live progress. Same SSE contract as jobs, reels, flows and photos. */
clipsRouter.get('/:id/events', (req, res) => {
  const id = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const job = loadClip(id);
  if (job) send({ jobId: id, stage: job.stage, message: 'connected', error: job.error ?? undefined });

  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${id}`, onProgress);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);

  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${id}`, onProgress);
  });
});
