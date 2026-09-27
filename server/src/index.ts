import express from 'express';
import { ENV, PATHS } from './config.js';
import { marketingRouter } from './routes/marketing.js';

/**
 * Localhost-only API for the Marketing tab. No auth by design — it binds
 * 127.0.0.1 and never leaves this machine; the web app reaches it through
 * Vite's proxy.
 */

const app = express();
app.use(express.json({ limit: '5mb' }));

app.use('/api/marketing', marketingRouter);
// Each ad's folder: previews, the finished videos, captures.
app.use('/media', express.static(PATHS.output));

app.use((_req, res) => res.status(404).json({ error: 'Not found' }));

// Express 4 identifies error handlers by arity, so `_next` must stay.
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message });
});

app.listen(ENV.port, '127.0.0.1', () => {
  console.log(`\n  Marketing API → http://localhost:${ENV.port}`);
  console.log(`  Ads folder    → ${PATHS.output}\n`);
});
