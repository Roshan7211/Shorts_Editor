import { Router } from 'express';
import multer from 'multer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import { renderProject } from '../edits/render.js';
import {
  deleteEdit, editPath, listEdits, loadEdit, newEditId, progress, saveEdit,
} from '../edits/store.js';
import { ffmpeg, probeDuration, probeResolution } from '../ffmpeg/run.js';
import { loadClip, saveClip } from '../clips/store.js';
import { isLlmConfigured, romanise } from '../providers/llm/index.js';
import { fetchAudio, rawPcm, ytdlpJson } from '../edits/fetch-audio.js';
import { LOOKS } from '../edits/looks.js';
import {
  STICKER_PRESETS, generateSticker, isStickerGenAvailable, listStickers,
} from '../edits/stickers.js';
import type { EditProject } from '../types.js';

export const editsRouter = Router();

const upload = multer({
  dest: path.join(os.tmpdir(), 'edit-drops'),
  limits: { fileSize: 600 * 1024 * 1024, files: 1 },
});

const fail = (res: Parameters<Parameters<Router['get']>[1]>[1], err: unknown, code = 400) =>
  res.status(code).json({ error: err instanceof Error ? err.message : String(err) });

const decorate = (p: EditProject) => ({
  ...p,
  sourceUrl: `/media/${p.id}/${p.source}`,
  renderedUrl: p.rendered ? `/media/${p.id}/${p.rendered}` : null,
});

/** Sensible starting document for a clip of a given shape. */
function blankProject(id: string, name: string, source: string,
                      width: number, height: number, duration: number,
                      origin: EditProject['origin'] = null): EditProject {
  return {
    id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: 'idle',
    error: null,
    name,
    source,
    sourceWidth: width,
    sourceHeight: height,
    sourceDuration: duration,
    trimStart: 0,
    trimEnd: duration,
    // A landscape source defaults to the blurred fill, because cropping one to
    // 9:16 throws away two thirds of the width before the user has looked at it.
    fit: width > height ? 'blur' : 'crop',
    cropX: 0.5,
    cropY: 0.5,
    zoom: 1,
    captions: [],
    effects: [],
    speeds: [],
    overlays: [],
    origin,
    muteEffects: false,
    muteOverlays: false,
    music: { file: null, volume: 0.35, offset: 0, sourceVolume: 1 },
    grade: { contrast: 1, saturation: 1, brightness: 0 },
    captionStyle: {
      font: 'poppins', colour: 'white', size: 72,
      outline: 8, outlineColour: '0x101010', glow: 0,
      italic: false, align: 'centre', animate: true, y: 0.74,
    },
    look: { id: 'none', strength: 1 },
    lut: null,
    focusBlur: { enabled: false, x: 0.5, y: 0.42, radius: 0.42, amount: 0.5 },
    output: { width: 1080, height: 1920, fps: 30 },
    rendered: null,
    log: [],
  };
}

const listDir = (dir: string, re: RegExp) =>
  fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).sort() : [];

/** Everything the editor can place: music, stickers, memes and effect sounds. */
editsRouter.get('/options', (_req, res) => {
  const music = listDir(PATHS.music, /\.(mp3|wav|m4a|aac|flac)$/i);
  const emoji = listDir(path.join(PATHS.assets, 'emoji'), /\.png$/i);
  // Anything the user drops in assets/memes shows up here. Videos bring their
  // own sound; images are silent.
  const memeDir = path.join(PATHS.assets, 'memes');
  const memes = listDir(memeDir, /\.(mp4|webm|mov|gif|png|jpg|jpeg)$/i).map((f) => ({
    file: f,
    kind: /\.(mp4|webm|mov)$/i.test(f) ? 'video' : 'image',
  }));
  const sfx = listDir(path.join(PATHS.assets, 'sfx'), /\.(wav|mp3)$/i);
  const luts = listDir(path.join(PATHS.assets, 'luts'), /\.cube$/i);
  const stickers = listStickers();
  res.json({
    music,
    emoji,
    memes,
    sfx,
    luts,
    stickers,
    stickerPresets: STICKER_PRESETS.map((p) => ({ id: p.id, name: p.name })),
    canGenerateStickers: isStickerGenAvailable(),
    looks: LOOKS.map((l) => ({ id: l.id, name: l.name, blurb: l.blurb })),
    fonts: [
      { id: 'poppins', name: 'Poppins Bold', italic: true },
      { id: 'montserrat', name: 'Montserrat ExtraBold', italic: true },
      { id: 'anton', name: 'Anton', italic: false },
      { id: 'bebas', name: 'Bebas Neue', italic: false },
      { id: 'playfair', name: 'Playfair Display', italic: true },
      { id: 'devanagari', name: 'Noto Devanagari', italic: false },
    ],
    effects: [
      { kind: 'punch', label: 'Punch in', hasDuration: false },
      { kind: 'shake', label: 'Shake', hasDuration: false },
      { kind: 'flash', label: 'Flash', hasDuration: false },
      { kind: 'glitch', label: 'RGB split', hasDuration: false },
      { kind: 'zoom', label: 'Push in', hasDuration: true },
      { kind: 'whip', label: 'Whip cut', hasDuration: true },
      { kind: 'rumble', label: 'Rumble', hasDuration: true },
      { kind: 'finisher', label: 'Finisher', hasDuration: true, defaultDuration: 3 },
    ],
  });
});

/**
 * Makes a cut-out sticker from a prompt.
 *
 * Slow — an image generation plus a matte — so it answers with the filename
 * rather than streaming progress; there is only ever one of these in flight
 * because the button disables itself while it runs.
 */
editsRouter.post('/stickers', async (req, res) => {
  try {
    const presetId = String(req.body?.preset ?? '');
    const preset = STICKER_PRESETS.find((p) => p.id === presetId);
    const prompt = preset?.prompt ?? String(req.body?.prompt ?? '').trim();
    const name = preset?.name ?? String(req.body?.name ?? prompt).slice(0, 40);
    if (!prompt) return res.status(400).json({ error: 'Describe the sticker you want.' });
    const file = await generateSticker({ name, prompt, seed: Number(req.body?.seed) || undefined });
    res.json({ file });
  } catch (err) {
    fail(res, err);
  }
});

editsRouter.get('/', (_req, res) => {
  res.json({ projects: listEdits().map(decorate) });
});

/**
 * Search for music, and pull a track down into assets/music.
 *
 * yt-dlp is already vendored for the clipping pipeline, so search and fetch
 * both go through it rather than adding a second downloader. Search is
 * metadata-only — nothing is fetched until a track is chosen.
 */
editsRouter.get('/music/search', async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (!q) return res.status(400).json({ error: 'Type something to search for.' });
    const raw = await ytdlpJson([
      `ytsearch8:${q}`, '--skip-download', '--dump-json', '--no-warnings', '--flat-playlist',
    ]);
    const results = raw
      .map((j) => ({
        id: String(j.id ?? ''),
        title: String(j.title ?? 'untitled'),
        channel: String(j.channel ?? j.uploader ?? ''),
        duration: Number(j.duration ?? 0),
      }))
      .filter((r) => r.id);
    res.json({ results });
  } catch (err) {
    fail(res, err);
  }
});

/**
 * Waveform peaks for a track, so the music picker can be dragged rather than
 * typed. Instagram's music tool works this way and it is the right model: you
 * choose the part of the song you want by looking at it, not by guessing a
 * number of seconds.
 *
 * Decoded to 8kHz mono and reduced to a fixed number of buckets — the shape is
 * all the UI needs, and the full PCM of a three-minute track is not worth
 * sending to a browser.
 */
editsRouter.get('/music/peaks', async (req, res) => {
  try {
    const file = String(req.query.file ?? '');
    if (!/^[\w.\- ]+$/.test(file)) return res.status(400).json({ error: 'Bad filename.' });
    const abs = path.join(PATHS.music, file);
    if (!fs.existsSync(abs)) return res.status(404).json({ error: 'Track not found.' });

    const buckets = Math.max(60, Math.min(1200, Number(req.query.buckets ?? 600)));
    const pcm = await rawPcm(abs);
    const samples = new Int16Array(pcm.buffer, pcm.byteOffset, Math.floor(pcm.length / 2));
    const per = Math.max(1, Math.floor(samples.length / buckets));
    const peaks: number[] = [];
    for (let i = 0; i + per <= samples.length; i += per) {
      let peak = 0;
      for (let k = 0; k < per; k += 4) {
        const v = Math.abs(samples[i + k]!);
        if (v > peak) peak = v;
      }
      peaks.push(Number((peak / 32768).toFixed(3)));
    }
    const duration = await probeDuration(abs);
    res.json({ file, duration, peaks });
  } catch (err) {
    fail(res, err);
  }
});

editsRouter.post('/music/fetch', async (req, res) => {
  try {
    const id = String(req.body?.id ?? '').trim();
    if (!/^[\w-]{6,20}$/.test(id)) return res.status(400).json({ error: 'Bad track id.' });
    const safe = String(req.body?.title ?? id)
      .replace(/[^\w\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || id;
    const file = await fetchAudio(id, safe);
    res.json({ file });
  } catch (err) {
    fail(res, err);
  }
});

/**
 * Captions from the clip's own word timings.
 *
 * Only for clips that came from the Clipping tab: their timings were read from
 * the source's caption track, are already romanised, and are more accurate than
 * transcribing the cut audio again would be. Times are shifted from the source
 * timeline onto this project's.
 */
editsRouter.post('/:id/autocaption', async (req, res) => {
  try {
    const p = loadEdit(req.params.id);
    if (!p) return res.status(404).json({ error: 'Project not found.' });
    if (!p.origin) {
      return res.status(400).json({
        error: 'This clip did not come from the Clipping tab, so it has no word timings. ' +
               'Add captions by hand, or re-cut it from a source URL.',
      });
    }
    const job = loadClip(p.origin.clipJob);
    const wordsFile = path.join(PATHS.output, p.origin.clipJob, 'words.json');
    if (!job || !fs.existsSync(wordsFile)) {
      return res.status(400).json({ error: 'The original clip job is gone, so its timings are too.' });
    }
    const words = JSON.parse(fs.readFileSync(wordsFile, 'utf8')) as { t: number; w: string }[];
    const roman = job.roman ?? {};

    // Raw clip jobs skip romanisation, so top the map up here rather than
    // handing back Devanagari the display faces cannot set. Cached onto the
    // clip job, so a second clip from the same source costs nothing.
    if (isLlmConfigured()) {
      const base0 = p.origin.sourceStart + p.trimStart;
      const span0 = p.trimEnd - p.trimStart;
      const missing = [...new Set(words
        .filter((x) => {
          const t = x.t - base0;
          return t >= 0 && t <= span0 && !x.w.startsWith('[') && !roman[x.w]
            && /[^\u0000-\u024F]/.test(x.w);
        })
        .map((x) => x.w))];
      if (missing.length) {
        try {
          for (let i = 0; i < missing.length; i += 180) {
            const { words: pairs } = await romanise(missing.slice(i, i + 180));
            for (const pair of pairs ?? []) {
              if (pair?.from && pair?.to) roman[pair.from] = pair.to;
            }
          }
          job.roman = roman;
          saveClip(job);
        } catch {
          // Falls through with whatever the map already had: the Devanagari
          // face still renders it, which beats failing the whole request.
        }
      }
    }
    const perCard = Math.max(1, Math.min(6, Number(req.body?.wordsPerCard ?? 3)));

    // Source time -> project time: the clip started at origin.sourceStart, and
    // the project's own trim moves it again.
    const base = p.origin.sourceStart + p.trimStart;
    const span = p.trimEnd - p.trimStart;

    const cards: { t: number; w: string }[][] = [];
    let group: { t: number; w: string }[] = [];
    for (const item of words) {
      const t = item.t - base;
      if (t < 0 || t > span) continue;
      if (item.w.startsWith('[')) continue;
      group.push({ t, w: roman[item.w] ?? item.w });
      if (group.length >= perCard) { cards.push(group); group = []; }
    }
    if (group.length) cards.push(group);

    const captions = cards.map((g, i) => {
      const start = g[0]!.t;
      const end = i + 1 < cards.length ? cards[i + 1]![0]!.t - 0.02 : g[g.length - 1]!.t + 0.7;
      // Only text, timing and position: everything else comes from the
      // project's caption style, so restyling later is one change not forty.
      return {
        id: `auto${i}`,
        text: g.map((x) => x.w).join(' '),
        start: Number(start.toFixed(3)),
        end: Number(Math.max(start + 0.15, end).toFixed(3)),
        x: 0.5,
        // No y: it inherits the project's caption height, so moving that
        // slider moves every generated caption instead of none of them.
      };
    });

    p.captions = captions;
    res.json(decorate(saveEdit(p)));
  } catch (err) {
    fail(res, err);
  }
});

/**
 * New project from an uploaded file.
 *
 * The clip is copied into the project folder rather than referenced where it
 * landed, so the project stays renderable no matter what happens to the source.
 */
editsRouter.post('/', upload.single('clip'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ error: 'No clip was uploaded.' });
    const id = newEditId();
    const ext = path.extname(file.originalname).toLowerCase() || '.mp4';
    const source = `source${ext}`;
    fs.mkdirSync(editPath(id), { recursive: true });
    fs.copyFileSync(file.path, editPath(id, source));
    fs.rmSync(file.path, { force: true });

    const abs = editPath(id, source);
    const { width, height } = await probeResolution(abs);
    const duration = await probeDuration(abs);
    const name = path.basename(file.originalname, path.extname(file.originalname));
    res.status(201).json(decorate(saveEdit(blankProject(id, name, source, width, height, duration))));
  } catch (err) {
    fail(res, err);
  }
});

/** New project from a clip already in output/, e.g. one the Clipping tab cut. */
editsRouter.post('/from-media', async (req, res) => {
  try {
    const rel = String(req.body?.path ?? '').replace(/^\/+/, '');
    // Confined to output/: this takes a path from the client, and without the
    // check it would read anything the server user can read.
    const abs = path.resolve(PATHS.output, rel);
    if (!abs.startsWith(path.resolve(PATHS.output) + path.sep) || !fs.existsSync(abs)) {
      return res.status(400).json({ error: 'That file is not in the output folder.' });
    }
    const id = newEditId();
    const ext = path.extname(abs) || '.mp4';
    const source = `source${ext}`;
    fs.mkdirSync(editPath(id), { recursive: true });
    fs.copyFileSync(abs, editPath(id, source));

    const dest = editPath(id, source);
    const { width, height } = await probeResolution(dest);
    const duration = await probeDuration(dest);

    // Remember the clip job this came from. Its word timings are already on
    // disk, romanised, so auto-captioning is a lookup rather than a
    // transcription — and far more accurate than one, since they came from
    // the source's own caption track.
    let origin: EditProject['origin'] = null;
    const m = rel.match(/^(clip-[^/]+)\/clips\/clip-(\d+)\.mp4$/);
    if (m) {
      const job = loadClip(m[1]!);
      const cand = job?.candidates.find((c) => c.index === Number(m[2]));
      if (job && cand) origin = { clipJob: job.id, sourceStart: cand.start };
    }
    res.status(201).json(
      decorate(saveEdit(blankProject(id, path.basename(rel), source, width, height, duration, origin))),
    );
  } catch (err) {
    fail(res, err);
  }
});

/**
 * A filmstrip of the whole source, as one wide image.
 *
 * Trimming against a bare slider means scrubbing back and forth to find an
 * edit point. Against thumbnails you can see where the shot changes and put
 * the handle there directly. Cached on disk — it only depends on the source,
 * which never changes for a project.
 */
editsRouter.get('/:id/filmstrip', async (req, res) => {
  try {
    const p = loadEdit(req.params.id);
    if (!p) return res.status(404).json({ error: 'Project not found.' });
    const strip = editPath(p.id, 'filmstrip.jpg');
    if (!fs.existsSync(strip)) {
      const count = 40;
      const every = Math.max(0.2, p.sourceDuration / count);
      await ffmpeg([
        '-i', editPath(p.id, p.source),
        '-vf', `fps=1/${every.toFixed(3)},scale=96:-2,tile=${count}x1`,
        '-frames:v', '1', '-q:v', '4',
        strip,
      ]);
    }
    res.sendFile(strip);
  } catch (err) {
    fail(res, err);
  }
});

editsRouter.get('/:id', (req, res) => {
  const p = loadEdit(req.params.id);
  if (!p) return res.status(404).json({ error: 'Project not found.' });
  res.json(decorate(p));
});

/**
 * Update the document.
 *
 * A whole-document patch rather than an endpoint per property: the editor
 * changes several things at once often enough that per-field routes would just
 * be a slower way to say the same thing.
 */
editsRouter.patch('/:id', (req, res) => {
  try {
    const p = loadEdit(req.params.id);
    if (!p) return res.status(404).json({ error: 'Project not found.' });
    const body = req.body ?? {};
    const merged: EditProject = {
      ...p,
      ...body,
      // Identity and provenance are the server's, not the client's.
      id: p.id,
      createdAt: p.createdAt,
      source: p.source,
      sourceWidth: p.sourceWidth,
      sourceHeight: p.sourceHeight,
      sourceDuration: p.sourceDuration,
      rendered: p.rendered,
      log: p.log,
      origin: p.origin,
      music: { ...p.music, ...(body.music ?? {}) },
      grade: { ...p.grade, ...(body.grade ?? {}) },
      captionStyle: { ...p.captionStyle, ...(body.captionStyle ?? {}) },
      look: { ...p.look, ...(body.look ?? {}) },
      focusBlur: { ...p.focusBlur, ...(body.focusBlur ?? {}) },
      output: { ...p.output, ...(body.output ?? {}) },
    };
    merged.trimStart = Math.max(0, Math.min(merged.trimStart, p.sourceDuration));
    merged.trimEnd = Math.max(merged.trimStart + 0.2, Math.min(merged.trimEnd, p.sourceDuration));
    res.json(decorate(saveEdit(merged)));
  } catch (err) {
    fail(res, err);
  }
});

/** Render. `?preview=1` gives a fast 540-wide proof rather than the master. */
editsRouter.post('/:id/render', async (req, res) => {
  const p = loadEdit(req.params.id);
  if (!p) return res.status(404).json({ error: 'Project not found.' });
  const preview = String(req.query.preview ?? '') === '1';
  try {
    progress(p, 'rendering', preview ? 'Rendering preview…' : 'Rendering…');
    const file = await renderProject(p, preview);
    const fresh = loadEdit(p.id) ?? p;
    fresh.rendered = file;
    progress(fresh, 'ready', preview ? 'Preview ready.' : 'Render complete.', { done: true });
    res.json(decorate(fresh));
  } catch (err) {
    const fresh = loadEdit(p.id) ?? p;
    const msg = err instanceof Error ? err.message : String(err);
    progress(fresh, 'failed', msg, { error: msg, done: true });
    fail(res, err, 500);
  }
});

editsRouter.delete('/:id', (req, res) => {
  try {
    deleteEdit(req.params.id);
    res.status(204).end();
  } catch (err) {
    fail(res, err);
  }
});

/** Live progress. Same SSE contract as every other job type here. */
editsRouter.get('/:id/events', (req, res) => {
  const id = req.params.id;
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const send = (data: unknown) => res.write(`data: ${JSON.stringify(data)}\n\n`);
  const p = loadEdit(id);
  if (p) send({ jobId: id, stage: p.stage, message: 'connected' });
  const onProgress = (event: unknown) => send(event);
  bus.on(`job:${id}`, onProgress);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 15_000);
  req.on('close', () => {
    clearInterval(heartbeat);
    bus.off(`job:${id}`, onProgress);
  });
});
