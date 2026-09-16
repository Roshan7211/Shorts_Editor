import fs from 'node:fs';
import path from 'node:path';
import { analysePhoto, deriveCorrection, suggestDials, suggestLook } from './analyse.js';
import { decodeToReadable } from './ingest.js';
import { cropLabel, planGeometry, renderPhoto, resolveDials } from './pipeline.js';
import { getLook } from './looks.js';
import {
  failPhoto, listPhotos, loadPhoto, newPhotoId, photoDir, photoPath, savePhoto, setPhotoStage,
} from './store.js';
import type { CropFormat, PhotoJob, PhotoRecipe } from '../types.js';

/** Preview width. Big enough to judge grain and skin, small enough to feel live. */
const PREVIEW_WIDTH = 860;

const FORMATS: CropFormat[] = ['portrait', 'square', 'story', 'landscape', 'original'];

/** -1 on a dial means "whatever the look wants", which is the state on arrival. */
export const DEFAULT_RECIPE: PhotoRecipe = {
  lookId: 'editorial',
  strength: 65,
  autoCorrect: true,
  skinSmooth: -1,
  subjectPop: -1,
  grain: -1,
  vignette: -1,
  sharpen: -1,
  denoise: -1,
  crop: 'portrait',
  framing: 'auto',
  lut: null,
};

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A dial from a request body: a number 0-100, or -1 for the look's default. */
function readDial(value: unknown, current: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return current;
  return value < 0 ? -1 : clamp(Math.round(value), 0, 100);
}

export function normaliseRecipe(patch: unknown, base: PhotoRecipe): PhotoRecipe {
  const body = (patch ?? {}) as Partial<Record<keyof PhotoRecipe, unknown>>;
  return {
    lookId: typeof body.lookId === 'string' ? getLook(body.lookId).id : base.lookId,
    strength:
      typeof body.strength === 'number' ? clamp(Math.round(body.strength), 0, 100) : base.strength,
    autoCorrect: typeof body.autoCorrect === 'boolean' ? body.autoCorrect : base.autoCorrect,
    skinSmooth: readDial(body.skinSmooth, base.skinSmooth),
    subjectPop: readDial(body.subjectPop, base.subjectPop),
    grain: readDial(body.grain, base.grain),
    vignette: readDial(body.vignette, base.vignette),
    sharpen: readDial(body.sharpen, base.sharpen),
    denoise: readDial(body.denoise, base.denoise),
    crop: FORMATS.includes(body.crop as CropFormat) ? (body.crop as CropFormat) : base.crop,
    framing: body.framing === 'center' || body.framing === 'auto' ? body.framing : base.framing,
    lut: typeof body.lut === 'string' && body.lut ? body.lut : body.lut === null ? null : base.lut,
  };
}

/**
 * Renders are serialised per job.
 *
 * Every slider move asks for a new preview, and the client debounces, but a
 * fast hand still overlaps two renders writing the same file. Chaining them
 * costs nothing at this duration and removes the question entirely.
 */
const queues = new Map<string, Promise<unknown>>();

function serialise<T>(id: string, work: () => Promise<T>): Promise<T> {
  const next = (queues.get(id) ?? Promise.resolve()).then(work, work);
  queues.set(
    id,
    next.catch(() => undefined),
  );
  return next;
}

function requireJob(id: string): PhotoJob {
  const job = loadPhoto(id);
  if (!job) throw new Error('Photo not found.');
  return job;
}

/**
 * Take a dropped file and put it somewhere permanent.
 *
 * Returns as soon as the bytes are on disk. Analysis is a segmentation model
 * plus two pixel probes plus a preview render — five to fifteen seconds for a
 * photo off a modern phone — and doing that inside the upload request meant a
 * batch of twenty held one HTTP request open for several minutes. Past Node's
 * 300-second `requestTimeout` the socket is destroyed mid-request, which the
 * browser reports as a bare "Failed to fetch" with nothing to act on. Short of
 * that limit it was still one long silence with no partial results.
 *
 * So the request ends here and the queue below does the work.
 */
export function acceptPhoto(input: { sourcePath: string; originalName: string }): PhotoJob {
  const id = newPhotoId();
  fs.mkdirSync(photoDir(id), { recursive: true });

  const extension = (path.extname(input.originalName) || '.jpg').toLowerCase();
  const landed = photoPath(id, `source${extension}`);
  fs.copyFileSync(input.sourcePath, landed);
  fs.rmSync(input.sourcePath, { force: true });

  const now = new Date().toISOString();
  const job: PhotoJob = {
    id,
    createdAt: now,
    updatedAt: now,
    stage: 'queued',
    error: null,
    name: input.originalName,
    source: path.basename(landed),
    mask: null,
    stats: null,
    correction: null,
    // Neutral until the analysis replaces it; a job that fails mid-analysis
    // still has a shape the renderer can read.
    suggested: { denoise: 0, sharpenScale: 1 },
    orientation: null,
    recipe: { ...DEFAULT_RECIPE },
    preview: null,
    before: null,
    beforeKey: null,
    exports: [],
    log: [],
  };
  savePhoto(job);

  queue.push(id);
  void pump();
  return job;
}

/* ------------------------------------------------------------- analysis --- */

/**
 * One at a time, in the order they were dropped.
 *
 * Serial rather than parallel on purpose: each photo is an onnx model and
 * several ffmpeg passes, and running twenty at once on a laptop makes all
 * twenty slow instead of making any of them fast. In order, because the first
 * photo you dropped is the one the tab opens.
 */
const queue: string[] = [];
let running = false;

/** Photos still waiting or being worked on. The tab polls until this is zero. */
export const analysisBacklog = () => queue.length + (running ? 1 : 0);

async function pump(): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (let id = queue.shift(); id !== undefined; id = queue.shift()) {
      await analyse(id);
    }
  } finally {
    running = false;
  }
}

async function analyse(id: string): Promise<void> {
  const job = loadPhoto(id);
  // Deleted while it sat in the queue, which is a normal thing to do to a
  // photo you dropped by mistake.
  if (!job) return;

  setPhotoStage(job, 'analysing', 'Measuring');

  try {
    const readable = decodeToReadable(photoPath(id, job.source));
    job.source = path.basename(readable);

    const maskPath = photoPath(id, 'mask.png');
    const { stats, orientation } = await analysePhoto(readable, maskPath);

    job.stats = stats;
    job.orientation = orientation;
    job.mask = fs.existsSync(maskPath) ? 'mask.png' : null;
    job.correction = deriveCorrection(stats);
    job.suggested = suggestDials(stats);

    const lookId = suggestLook(stats);
    job.recipe = {
      ...job.recipe,
      lookId,
      // A photo wider than it is tall was framed as a landscape; forcing it
      // into 4:5 throws away a third of it before you have seen it once.
      crop: stats.width > stats.height * 1.15 ? 'square' : 'portrait',
    };
    savePhoto(job);

    await renderPreview(id);
    setPhotoStage(loadPhoto(id)!, 'ready', `Analysed — ${lookId} suggested`);
  } catch (err) {
    failPhoto(job, err instanceof Error ? err.message : String(err));
  }
}

/**
 * Re-run a failed or interrupted analysis.
 *
 * A photo left in `queued` by a server restart is otherwise stuck forever with
 * its bytes on disk and nothing to show for them.
 */
export function reanalyse(id: string): PhotoJob {
  const job = requireJob(id);
  job.error = null;
  savePhoto(job);
  queue.push(id);
  void pump();
  return job;
}

/** Anything interrupted mid-flight by a restart is picked back up on boot. */
export function resumeUnfinished(): number {
  const stranded = listPhotos().filter((p) => p.stage === 'queued' || p.stage === 'analysing');
  for (const job of stranded) {
    queue.push(job.id);
  }
  if (stranded.length > 0) void pump();
  return stranded.length;
}

/** Everything applied is off. Used for the untouched half of the comparison. */
const UNTOUCHED: Partial<PhotoRecipe> = {
  strength: 0,
  autoCorrect: false,
  skinSmooth: 0,
  subjectPop: 0,
  grain: 0,
  vignette: 0,
  sharpen: 0,
  denoise: 0,
};

/** Re-render the working preview from whatever the recipe currently says. */
export function renderPreview(id: string): Promise<PhotoJob> {
  return serialise(id, async () => {
    const job = requireJob(id);
    if (!job.stats || !job.correction) throw new Error('This photo has not been analysed yet.');

    const shared = {
      sourcePath: photoPath(id, job.source),
      maskPath: job.mask ? photoPath(id, job.mask) : null,
      orientation: job.orientation,
      stats: job.stats,
      correction: job.correction,
      suggested: job.suggested,
      previewWidth: PREVIEW_WIDTH,
    };

    await renderPhoto({ ...shared, destPath: photoPath(id, 'preview.jpg'), recipe: job.recipe });
    job.preview = 'preview.jpg';

    // Only the crop changes what the untouched half looks like, so it survives
    // every move of a colour dial — which is most of them.
    const key = `${job.recipe.crop}:${job.recipe.framing}`;
    if (job.beforeKey !== key || !job.before) {
      await renderPhoto({
        ...shared,
        destPath: photoPath(id, 'before.jpg'),
        recipe: { ...job.recipe, ...UNTOUCHED, lut: null },
      });
      job.before = 'before.jpg';
      job.beforeKey = key;
    }

    return savePhoto(job);
  });
}

export async function updateRecipe(id: string, patch: unknown): Promise<PhotoJob> {
  const job = requireJob(id);
  job.recipe = normaliseRecipe(patch, job.recipe);
  savePhoto(job);
  return renderPreview(id);
}

/**
 * Write the full-resolution posts.
 *
 * Each requested frame is a separate render rather than a resize of one master,
 * because the crop is what changes between them — a 9:16 story and a 4:5 feed
 * post are different photographs of the same scene, and the subject-aware crop
 * has to run again to keep the subject in both.
 */
export function exportPhoto(id: string, formats: CropFormat[]): Promise<PhotoJob> {
  return serialise(id, async () => {
    const job = requireJob(id);
    if (!job.stats || !job.correction) throw new Error('This photo has not been analysed yet.');

    const wanted = formats.filter((f) => FORMATS.includes(f));
    if (wanted.length === 0) throw new Error('Pick at least one frame to export.');

    setPhotoStage(job, 'rendering', `Exporting ${wanted.length} frame(s)`);
    fs.mkdirSync(photoPath(id, 'exports'), { recursive: true });

    const written: PhotoJob['exports'] = [];
    for (const format of wanted) {
      // Named for the frame alone, not the look. Keying the filename on the
      // look while the listing is keyed on the frame orphans a file on disk
      // every time you re-export the same crop with a different grade.
      const file = path.join('exports', `${format}.jpg`);
      const size = await renderPhoto({
        sourcePath: photoPath(id, job.source),
        maskPath: job.mask ? photoPath(id, job.mask) : null,
        destPath: photoPath(id, file),
        orientation: job.orientation,
        stats: job.stats,
        correction: job.correction,
        suggested: job.suggested,
        recipe: { ...job.recipe, crop: format },
      });
      written.push({
        format,
        file,
        width: size.width,
        height: size.height,
        bytes: fs.statSync(photoPath(id, file)).size,
      });
    }

    // Replace same-format entries, keep the rest: exporting 4:5 again should
    // not silently delete the story crop you made two minutes ago.
    const kept = job.exports.filter((e) => !wanted.includes(e.format));
    job.exports = [...kept, ...written].sort((a, b) =>
      FORMATS.indexOf(a.format) - FORMATS.indexOf(b.format),
    );
    savePhoto(job);
    return setPhotoStage(loadPhoto(id)!, 'ready', `Exported ${wanted.map(cropLabel).join(', ')}`);
  });
}

/** What the crop will actually take, so the tab can show it before rendering. */
export function previewGeometry(job: PhotoJob) {
  if (!job.stats) return null;
  return planGeometry(job.stats, job.recipe.crop, job.recipe.framing);
}

/** The effective value of every dial, including the ones left on auto. */
export function resolvedDials(job: PhotoJob) {
  return resolveDials(getLook(job.recipe.lookId), job.recipe, job.suggested);
}
