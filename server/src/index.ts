import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { ENV, PATHS } from './config.js';
import { setupRouter } from './routes/setup.js';
import { jobsRouter } from './routes/jobs.js';
import { reelsRouter } from './routes/reels.js';
import { flowRouter } from './routes/flow.js';
import { photoRouter } from './routes/photo.js';
import { clipsRouter } from './routes/clips.js';
import { editsRouter } from './routes/edits.js';
import { resumeUnfinished } from './photo/job.js';
import { startCleanup } from './cleanup.js';
import { youtubeRouter } from './routes/youtube.js';

/**
 * Localhost-only API. No auth by design — this never leaves your machine.
 */

const app = express();

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json({ limit: '5mb' }));

app.use('/api', setupRouter);
app.use('/api/jobs', jobsRouter);
app.use('/api/reels', reelsRouter);
app.use('/api/flow', flowRouter);
app.use('/api/photo', photoRouter);
app.use('/api/clips', clipsRouter);
app.use('/api/edits', editsRouter);
app.use('/api/youtube', youtubeRouter);

// Generated media. `_config` is aliased so the Character Studio can show the
// reference sheet, which lives outside the per-job output folders.
app.use('/media/_config', express.static(PATHS.config));
app.use('/media/_backgrounds', express.static(PATHS.backgrounds));
// The editor composites its preview in the browser, so it needs the same
// overlay and audio assets the renderer uses.
app.use('/media/_emoji', express.static(path.join(PATHS.assets, 'emoji')));
app.use('/media/_memes', express.static(path.join(PATHS.assets, 'memes')));
app.use('/media/_stickers', express.static(path.join(PATHS.assets, 'stickers')));
app.use('/media/_sfx', express.static(path.join(PATHS.assets, 'sfx')));
// The preview draws captions on a canvas, so it needs the same font files the
// renderer burns in — otherwise the proof lies about what you will get.
app.use('/media/_fonts', express.static(PATHS.fonts));
app.use('/media/_music', express.static(PATHS.music));
app.use('/media', express.static(PATHS.output));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Express 4 identifies error handlers by arity, so `_next` must stay.
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

app.listen(ENV.port, '127.0.0.1', () => {
  // A photo dropped just before a restart has its bytes on disk and no
  // analysis; without this it sits in `queued` forever.
  const resumed = resumeUnfinished();
  if (resumed > 0) console.log(`\n  Resuming ${resumed} unfinished photo analysis job(s)`);
  console.log(`\n  Cartoon Shorts Generator API → http://localhost:${ENV.port}`);
  console.log(`  Output folder                → ${PATHS.output}`);
  console.log(`  Script model                 → ${ENV.scriptModel}`);
  console.log(`  Clip provider                → ${ENV.clipProvider}\n`);
});

startCleanup();
