import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { bus } from '../events.js';
import { ffmpeg, isFfmpegAvailable } from '../ffmpeg/run.js';
import { findChrome } from '../marketing/chrome.js';
import { AD_MOODS, AD_VOICES, isKokoroAvailable, isMusicAvailable } from '../marketing/audio.js';
import {
  createAd, currentAdRender, planAd, previewAd, recoverInterrupted, renderAd, rescanAd, updateAd,
} from '../marketing/job.js';
import { adPath, deleteAd, listAds, loadAd } from '../marketing/store.js';
import {
  captureWeb, deviceScreenshot, importUploads, listDevices, recordingFor, removeCapture, startRecording,
  stopRecording, webSources,
} from '../marketing/capture.js';

export const marketingRouter = Router();

type Res = Parameters<Parameters<Router['get']>[1]>[1];
const fail = (res: Res, err: unknown, code = 400) =>
  res.status(code).json({ error: err instanceof Error ? err.message : String(err) });

recoverInterrupted(listAds());

const UPLOADS_PER_REQUEST = 12;
const upload = multer({
  dest: path.join(os.tmpdir(), 'ad-drops'),
  limits: { fileSize: 400 * 1024 * 1024, files: UPLOADS_PER_REQUEST },
});

/** Names the limit that tripped; multer's own abort reaches the browser as a bare "Failed to fetch". */
const uploadFiles: RequestHandler = (req, res, next) => {
  upload.array('files', UPLOADS_PER_REQUEST)(req, res, (err: unknown) => {
    if (!err) return next();
    const code = (err as { code?: string }).code;
    const message =
      code === 'LIMIT_FILE_SIZE'
        ? 'That file is over 400MB. Trim the recording and try again.'
        : code === 'LIMIT_FILE_COUNT' || code === 'LIMIT_UNEXPECTED_FILE'
          ? `At most ${UPLOADS_PER_REQUEST} files at a time.`
          : err instanceof Error ? err.message : 'The upload could not be read.';
    res.status(400).json({ error: message });
  });
};

/**
 * A render holds its own copy of the ad and saves it as it goes, so pictures
 * added meanwhile would be written over. One capture per ad at a time, too.
 */
const capturing = new Set<string>();
async function withCapture(id: string, work: () => Promise<unknown>, res: Res) {
  try {
    if (!loadAd(id)) return res.status(404).json({ error: 'Ad not found.' });
    if (currentAdRender() === id) throw new Error('This ad is rendering. Capture once it has finished.');
    if (capturing.has(id)) throw new Error('A capture is already running for this ad.');
    capturing.add(id);
    try {
      res.json(await work());
    } finally {
      capturing.delete(id);
    }
  } catch (err) {
    fail(res, err);
  }
}

/**
 * Small JPEGs for the picture grid and the storyboard strips. The originals
 * are often 1290x2796 PNGs of half a megabyte; a grid of sixty of them was
 * tens of megabytes to show thumbnails. Two encodes at a time: the first visit
 * to a big project asks for sixty at once.
 */
let encoding = 0;
const waiting: (() => void)[] = [];
async function thumbnail(id: string, file: string): Promise<string> {
  const st = fs.statSync(file);
  const key = crypto.createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 16);
  const out = adPath(id, 'thumbs', `${key}.jpg`);
  if (fs.existsSync(out)) return out;
  if (encoding >= 2) await new Promise<void>((r) => waiting.push(r));
  encoding += 1;
  try {
    if (!fs.existsSync(out)) {
      fs.mkdirSync(path.dirname(out), { recursive: true });
      await ffmpeg(['-i', file, '-frames:v', '1', '-vf', "scale='min(360,iw)':-2", '-q:v', '4', out]);
    }
    return out;
  } finally {
    encoding -= 1;
    waiting.shift()?.();
  }
}

/** Capture progress rides the ad's event stream; it is not a stage, so nothing is saved. */
const progressLine = (id: string) => (message: string) => bus.publish({ jobId: id, stage: 'capturing', message });

marketingRouter.get('/options', async (_req, res) => {
  res.json({
    ffmpeg: await isFfmpegAvailable(),
    voices: AD_VOICES,
    moods: AD_MOODS,
    kokoro: isKokoroAvailable(),
    music: isMusicAvailable(),
    chrome: Boolean(findChrome()),
    running: currentAdRender(),
    home: os.homedir(),
  });
});

/* ------------------------------------------------------ choosing a folder --- */

/**
 * The Finder's own folder dialog, shown on this Mac. It is the natural way in,
 * but it opens on the Mac even when the tab is used from a phone through the
 * tunnel — which is why the in-page browser below exists too.
 */
marketingRouter.post('/pick-folder', (_req, res) => {
  execFile(
    'osascript',
    ['-e', 'activate', '-e', 'POSIX path of (choose folder with prompt "Choose the project to advertise")'],
    { timeout: 300_000 },
    (err, stdout) => {
      if (err) {
        // -128 is the user pressing Cancel.
        if (String(err.message).includes('-128')) return res.json({ folder: null });
        return fail(res, err);
      }
      res.json({ folder: stdout.trim().replace(/\/$/, '') || null });
    },
  );
});

/** Marks folders that look like projects, so the browser can point them out. */
const PROJECT_MARKERS = ['package.json', 'app.json', 'pubspec.yaml', '.git', 'index.html', 'README.md', 'Podfile'];

/**
 * Folder names only — never file contents — under the home folder and
 * /Volumes. That boundary matters because the app can be reached through a
 * tunnel; listing the system folders serves nobody.
 */
marketingRouter.get('/browse', (req, res) => {
  const home = os.homedir();
  const requested = typeof req.query.path === 'string' && req.query.path ? req.query.path : home;
  const dir = path.resolve(requested);
  const allowed = dir === '/Volumes' || dir.startsWith('/Volumes/') || dir === home || dir.startsWith(home + '/');
  if (!allowed) return fail(res, new Error('Only folders in your home folder or on /Volumes can be browsed.'));
  try {
    const dirs = fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== 'Library')
      .map((e) => {
        const full = path.join(dir, e.name);
        let project = false;
        try {
          project = PROJECT_MARKERS.some((m) => fs.existsSync(path.join(full, m)));
        } catch { /* unreadable */ }
        return { name: e.name, path: full, project };
      })
      .sort((a, b) => Number(b.project) - Number(a.project) || a.name.localeCompare(b.name));
    const parent = dir === home || dir === '/Volumes' ? null : path.dirname(dir);
    const volumes = fs.existsSync('/Volumes')
      ? fs.readdirSync('/Volumes').filter((v) => !v.startsWith('.')).map((v) => path.join('/Volumes', v))
      : [];
    res.json({
      path: dir,
      parent,
      dirs,
      shortcuts: [
        { label: 'Home', path: home },
        { label: 'Desktop', path: path.join(home, 'Desktop') },
        { label: 'Documents', path: path.join(home, 'Documents') },
        ...volumes.map((v) => ({ label: path.basename(v), path: v })),
      ].filter((s) => fs.existsSync(s.path)),
    });
  } catch (err) {
    fail(res, err);
  }
});

/* ------------------------------------------------------------------ jobs --- */

marketingRouter.get('/', (_req, res) => {
  res.json({ running: currentAdRender(), ads: listAds() });
});

marketingRouter.post('/', (req, res) => {
  try {
    const folder = String(req.body?.folder ?? '').trim();
    if (!folder) throw new Error('Choose a project folder first.');
    const extra = Array.isArray(req.body?.extraFolders) ? req.body.extraFolders.map(String) : [];
    res.status(201).json(createAd({ folder, extraFolders: extra }));
  } catch (err) {
    fail(res, err);
  }
});

marketingRouter.get('/:id', (req, res) => {
  const job = loadAd(req.params.id);
  if (!job) return res.status(404).json({ error: 'Ad not found.' });
  res.json(job);
});

marketingRouter.patch('/:id', (req, res) => {
  try {
    res.json(updateAd(req.params.id, req.body ?? {}));
  } catch (err) {
    fail(res, err);
  }
});

marketingRouter.post('/:id/rescan', (req, res) => {
  try {
    const extra = Array.isArray(req.body?.extraFolders) ? req.body.extraFolders.map(String) : [];
    res.json(rescanAd(req.params.id, extra));
  } catch (err) {
    fail(res, err);
  }
});

marketingRouter.post('/:id/plan', (req, res) => {
  try {
    res.json(planAd(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

marketingRouter.post('/:id/preview', async (req, res) => {
  try {
    res.json(await previewAd(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

marketingRouter.post('/:id/render', (req, res) => {
  try {
    res.status(202).json(renderAd(req.params.id));
  } catch (err) {
    fail(res, err);
  }
});

/**
 * A picture from the scanned project, by its contact-sheet number. Only files
 * the scan listed can be served, so this can't be turned into a way to read
 * arbitrary files off the disk.
 */
marketingRouter.get('/:id/image/:n', async (req, res) => {
  const job = loadAd(req.params.id);
  const img = job?.profile.images.find((i) => i.n === Number(req.params.n));
  if (!job || !img || !fs.existsSync(img.path)) return res.status(404).end();
  res.setHeader('Cache-Control', 'private, max-age=3600');
  if (!req.query.thumb) return res.sendFile(img.path);
  try {
    res.sendFile(await thumbnail(job.id, img.path));
  } catch {
    res.sendFile(img.path);
  }
});

marketingRouter.get('/:id/icon', (req, res) => {
  const job = loadAd(req.params.id);
  if (!job?.profile.icon || !fs.existsSync(job.profile.icon)) return res.status(404).end();
  res.sendFile(job.profile.icon);
});

/* --------------------------------------------------------------- capture --- */

marketingRouter.get('/:id/capture', async (req, res) => {
  const job = loadAd(req.params.id);
  if (!job) return res.status(404).json({ error: 'Ad not found.' });
  res.json({
    sources: webSources(job),
    ...(await listDevices()),
    recording: recordingFor(job.id),
    busy: capturing.has(job.id),
  });
});

marketingRouter.post('/:id/capture/web', (req, res) => {
  const b = req.body ?? {};
  const id = req.params.id;
  void withCapture(id, () => captureWeb(id, {
    url: typeof b.url === 'string' ? b.url : undefined,
    source: typeof b.source === 'string' ? b.source : undefined,
    pages: Array.isArray(b.pages) ? b.pages.map(String).slice(0, 20) : [],
    limit: typeof b.limit === 'number' ? b.limit : 5,
    record: Boolean(b.record),
  }, progressLine(id)), res);
});

marketingRouter.post('/:id/capture/screenshot', (req, res) => {
  void withCapture(req.params.id, () => deviceScreenshot(req.params.id, String(req.body?.deviceId ?? '')), res);
});

marketingRouter.post('/:id/capture/record', async (req, res) => {
  try {
    if (currentAdRender() === req.params.id) throw new Error('This ad is rendering. Record once it has finished.');
    res.json(await startRecording(req.params.id, String(req.body?.deviceId ?? '')));
  } catch (err) {
    fail(res, err);
  }
});

marketingRouter.post('/:id/capture/stop', (req, res) => {
  void withCapture(req.params.id, () => stopRecording(req.params.id), res);
});

marketingRouter.post('/:id/uploads', uploadFiles, (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!files.length) return fail(res, new Error('No files arrived.'));
  const id = req.params.id!;
  // importUploads removes what it reads; this catches uploads refused before it runs.
  void withCapture(id, () => importUploads(id, files), res).finally(() => {
    for (const f of files) fs.rmSync(f.path, { force: true });
  });
});

marketingRouter.delete('/:id/image/:n', (req, res) => {
  try {
    if (currentAdRender() === req.params.id) throw new Error('This ad is rendering.');
    res.json(removeCapture(req.params.id, Number(req.params.n)));
  } catch (err) {
    fail(res, err);
  }
});

/** Show the finished file in Finder. */
marketingRouter.post('/:id/reveal', (req, res) => {
  const job = loadAd(req.params.id);
  if (!job?.video) return res.status(404).json({ error: 'Nothing rendered yet.' });
  spawn('open', ['-R', adPath(job.id, job.video)], { detached: true, stdio: 'ignore' }).on('error', () => undefined).unref();
  res.json({ ok: true });
});

marketingRouter.delete('/:id', (req, res) => {
  try {
    if (currentAdRender() === req.params.id) throw new Error('This ad is rendering.');
    deleteAd(req.params.id);
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
});

/** Live progress: stage changes, render frames, capture steps. */
marketingRouter.get('/:id/events', (req, res) => {
  const id = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const job = loadAd(id);
  if (job) send({ jobId: id, stage: job.stage, message: 'connected', error: job.error ?? undefined });
  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${id}`, onProgress);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${id}`, onProgress);
  });
});
