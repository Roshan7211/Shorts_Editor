import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { google } from 'googleapis';
import { ENV, PATHS } from '../config.js';
import { jobDir, loadJob, saveJob, setStage } from '../jobs/store.js';

/**
 * YouTube upload via the official Data API v3.
 *
 * Manual trigger only, and privacyStatus is forced to private/unlisted — this
 * app never publishes anything publicly on its own.
 */

export const youtubeRouter = Router();

const TOKEN_FILE = path.join(PATHS.secrets, 'youtube-token.json');
const SCOPES = ['https://www.googleapis.com/auth/youtube.upload'];
const REDIRECT = `http://localhost:${ENV.port}/api/youtube/callback`;

function oauthClient() {
  if (!ENV.youtubeClientId || !ENV.youtubeClientSecret) {
    throw new Error(
      'YouTube is not configured. Add YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET to .env ' +
        '(Google Cloud Console → YouTube Data API v3 → OAuth desktop client).',
    );
  }
  const client = new google.auth.OAuth2(ENV.youtubeClientId, ENV.youtubeClientSecret, REDIRECT);
  if (fs.existsSync(TOKEN_FILE)) {
    client.setCredentials(JSON.parse(fs.readFileSync(TOKEN_FILE, 'utf8')));
  }
  return client;
}

function hasToken(): boolean {
  return fs.existsSync(TOKEN_FILE);
}

youtubeRouter.get('/status', (_req, res) => {
  res.json({
    configured: Boolean(ENV.youtubeClientId && ENV.youtubeClientSecret),
    authorized: hasToken(),
  });
});

/** Step 1: hand the browser Google's consent screen. */
youtubeRouter.get('/auth', (_req, res) => {
  try {
    const url = oauthClient().generateAuthUrl({
      access_type: 'offline',
      scope: SCOPES,
      // Force consent so a refresh_token is always issued, not just the first time.
      prompt: 'consent',
    });
    res.redirect(url);
  } catch (err) {
    res.status(400).send(err instanceof Error ? err.message : String(err));
  }
});

/** Step 2: exchange the code and persist the refresh token locally. */
youtubeRouter.get('/callback', async (req, res) => {
  try {
    const code = String(req.query.code ?? '');
    if (!code) throw new Error('No authorization code returned.');

    const client = oauthClient();
    const { tokens } = await client.getToken(code);
    fs.mkdirSync(PATHS.secrets, { recursive: true });
    fs.writeFileSync(TOKEN_FILE, JSON.stringify(tokens, null, 2), { mode: 0o600 });

    res.send('<p>YouTube connected. You can close this tab and return to the app.</p>');
  } catch (err) {
    res.status(500).send(err instanceof Error ? err.message : String(err));
  }
});

youtubeRouter.post('/disconnect', (_req, res) => {
  fs.rmSync(TOKEN_FILE, { force: true });
  res.json({ authorized: false });
});

/** Step 3: upload a finished job's video. Never public. */
youtubeRouter.post('/upload/:jobId', async (req, res) => {
  try {
    if (!hasToken()) {
      return res.status(401).json({ error: 'Not connected to YouTube. Authorize first.' });
    }

    const job = loadJob(req.params.jobId);
    if (!job?.finalVideo || !job.script) {
      return res.status(400).json({ error: 'This job has no finished video to upload.' });
    }

    const file = path.join(jobDir(job.id), job.finalVideo);
    if (!fs.existsSync(file)) {
      return res.status(400).json({ error: 'final.mp4 is missing from the job folder.' });
    }

    // 'public' is intentionally not accepted here — publishing stays a manual
    // step you take in YouTube Studio after watching the upload.
    const requested = String(req.body?.privacyStatus ?? 'private');
    const privacyStatus = requested === 'unlisted' ? 'unlisted' : 'private';

    setStage(job, 'uploading', 'Uploading to YouTube...');

    const youtube = google.youtube({ version: 'v3', auth: oauthClient() });
    const result = await youtube.videos.insert({
      part: ['snippet', 'status'],
      requestBody: {
        snippet: {
          title: job.script.title.slice(0, 100),
          description: job.script.description,
          tags: job.script.tags.slice(0, 15),
          categoryId: '24', // Entertainment
        },
        status: { privacyStatus, selfDeclaredMadeForKids: false },
      },
      media: { body: fs.createReadStream(file) },
    });

    const videoId = result.data.id ?? '';
    job.youtube = {
      videoId,
      url: `https://studio.youtube.com/video/${videoId}/edit`,
      uploadedAt: new Date().toISOString(),
    };
    job.stage = 'done';
    saveJob(job);

    res.json(job.youtube);
  } catch (err) {
    const job = loadJob(req.params.jobId);
    if (job) {
      job.stage = 'review';
      saveJob(job);
    }
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});
