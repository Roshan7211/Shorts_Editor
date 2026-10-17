import fs from 'node:fs';
import path from 'node:path';
import { WORDS_PER_SECOND } from './prompts.js';
import { draftPlan, sanitisePlan } from './plan.js';
import { scanProject } from './scan.js';
import {
  AD_MOODS, AD_VOICES, buildTimeline, isKokoroAvailable, moodFor, scoreAd, voiceScenes, type VoiceLine,
} from './audio.js';
import {
  muxAd, mixVoiceOnly, openAd, readEvents, renderFrames, renderStills, writeRenderFolder,
} from './render.js';
import { adDir, adPath, failAd, loadAd, newAdId, reportAd, saveAd, setAdStage } from './store.js';
import type { AdBrief, AdJob, AdMood, AdPlan, AdProfile } from '../types.js';

/**
 * The Marketing tab's jobs: scan a folder, write a storyboard, preview it,
 * render it. Each step is its own request so the storyboard can be edited in
 * between — the full render is the only long one, and it reports progress.
 */

/** One render at a time: it saturates both cores and Chrome. */
let running: string | null = null;
export const currentAdRender = () => running;

function requireAd(id: string): AdJob {
  const job = loadAd(id);
  if (!job) throw new Error('Ad not found.');
  return job;
}

/** Previews and renders hold the ad; anything that would change it waits. */
function requireIdle(id: string): AdJob {
  if (running === id) throw new Error('This ad is busy drawing a preview or rendering. Try again once that finishes.');
  return requireAd(id);
}

export function defaultBrief(): AdBrief {
  return {
    text: '',
    availability: '',
    cta: 'Download free',
    // One of the tab's length choices, so a new ad shows which one it is on.
    seconds: 20,
    voice: isKokoroAvailable() ? 'af_heart' : 'none',
    mood: 'auto',
    excluded: [],
  };
}

export function createAd(input: { folder: string; extraFolders?: string[] }): AdJob {
  const profile = scanProject(input.folder, input.extraFolders ?? []);
  const now = new Date().toISOString();
  const job: AdJob = {
    id: newAdId(),
    createdAt: now,
    updatedAt: now,
    stage: 'scanned',
    error: null,
    profile,
    brief: defaultBrief(),
    plan: null,
    previews: [],
    video: null,
    voiceOnly: null,
    seconds: null,
    log: [{ at: now, stage: 'scanned', message: `Scanned ${profile.folder}: ${profile.images.length} pictures.` }],
  };
  fs.mkdirSync(adDir(job.id), { recursive: true });
  return saveAd(job);
}

/**
 * Re-read the folder, keeping the brief and storyboard. Without new extra
 * folders it reuses the ones the ad was made with — dropping them would lose
 * those pictures and renumber the rest under the storyboard.
 */
export function rescanAd(id: string, extraFolders: string[] = []): AdJob {
  const job = requireIdle(id);
  const fresh = scanProject(job.profile.folder, extraFolders.length ? extraFolders : (job.profile.extraFolders ?? []));
  // A picture keeps its number while its file is still there, so the storyboard
  // and the left-out list still mean the same pictures. New ones count on from the top.
  const before = new Map(job.profile.images.map((i) => [i.path, i.n]));
  let next = job.profile.images.reduce((m, i) => Math.max(m, i.n), 0) + 1;
  const images = fresh.images.map((i) => ({ ...i, n: before.get(i.path) ?? next++ }));
  const captured = job.profile.images.filter((i) => i.captured && fs.existsSync(i.path));
  // Keep what the user typed over what the scan guessed.
  job.profile = {
    ...fresh,
    images: [...images, ...captured],
    name: job.profile.name,
    tagline: job.profile.tagline,
    description: job.profile.description,
  };
  const known = new Set(job.profile.images.map((i) => i.n));
  job.brief.excluded = job.brief.excluded.filter((n) => known.has(n));
  for (const s of job.plan?.scenes ?? []) s.images = s.images.filter((n) => known.has(n));
  return saveAd(job);
}

const str = (v: unknown, max: number, fallback: string) => (typeof v === 'string' ? v.slice(0, max) : fallback);

export function updateAd(
  id: string,
  body: { profile?: Partial<AdProfile>; brief?: Partial<AdBrief>; plan?: AdPlan },
): AdJob {
  const job = requireIdle(id);
  const p = body.profile ?? {};
  job.profile.name = str(p.name, 60, job.profile.name).trim() || job.profile.name;
  job.profile.tagline = str(p.tagline, 90, job.profile.tagline);
  job.profile.description = str(p.description, 600, job.profile.description);
  if (Array.isArray(p.colors)) job.profile.colors = p.colors.filter((c) => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 14);

  const b = body.brief ?? {};
  job.brief = {
    text: str(b.text, 2000, job.brief.text),
    availability: str(b.availability, 80, job.brief.availability),
    cta: str(b.cta, 28, job.brief.cta).trim() || 'Download free',
    seconds: typeof b.seconds === 'number' ? Math.min(45, Math.max(12, Math.round(b.seconds))) : job.brief.seconds,
    voice: AD_VOICES.some((v) => v.id === b.voice) ? (b.voice as string) : job.brief.voice,
    mood: AD_MOODS.some((m) => m.id === b.mood) ? (b.mood as AdMood) : job.brief.mood,
    excluded: Array.isArray(b.excluded) ? b.excluded.map(Number).filter(Number.isFinite) : job.brief.excluded,
    motionBlur: typeof b.motionBlur === 'boolean' ? b.motionBlur : Boolean(job.brief.motionBlur),
  };
  if (body.plan) job.plan = sanitisePlan(body.plan, job.profile, job.brief, job.plan);
  return saveAd(job);
}

/** Writes the storyboard offline from the project and the brief. Free and instant. */
export function planAd(id: string): AdJob {
  const job = requireIdle(id);
  job.plan = draftPlan(job.profile, job.brief);
  job.previews = [];
  return setAdStage(job, job.video ? 'ready' : 'planned', `Storyboard drafted: ${job.plan.scenes.length} scenes.`);
}

/** What the soundtrack is written from: the world's seed, or for an ad without one, its id. */
const adSeed = (job: AdJob) =>
  job.plan?.theme?.seed ?? [...job.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const clipSeconds = (job: AdJob) => (n: number) => job.profile.images.find((i) => i.n === n)?.seconds;

/** Lines are estimated from word count, so a preview needs no voice synthesis. */
function estimatedLines(plan: AdPlan): VoiceLine[] {
  return plan.scenes
    .map((s, scene) => ({ scene, file: '', duration: s.voice.trim().split(/\s+/).filter(Boolean).length / WORDS_PER_SECOND }))
    .filter((l) => l.duration > 0);
}

export async function previewAd(id: string): Promise<AdJob> {
  let job = requireAd(id);
  if (!job.plan) throw new Error('Write a storyboard first.');
  if (running) throw new Error('An ad is rendering; previews wait until it finishes.');
  running = id;
  job = setAdStage(job, 'previewing', 'Drawing a still of every scene…');
  const dir = adPath(id, 'preview-render');
  try {
    const timeline = buildTimeline(job.plan!.scenes, job.brief.voice === 'none' ? [] : estimatedLines(job.plan!), job.brief.seconds, clipSeconds(job));
    await writeRenderFolder(job, job.plan!, timeline, dir);
    const { browser, page } = await openAd(dir);
    try {
      const files = await renderStills(page, timeline, job.plan!.scenes.map((s) => s.kind), adPath(id, 'previews'));
      job.previews = files.map((f) => path.relative(adDir(id), f));
    } finally {
      await browser.close();
    }
    // A finished video is still there after a preview; don't demote the job.
    return setAdStage(job, job.video ? 'ready' : 'planned', `Previewed ${job.previews.length} scenes (~${Math.round(timeline.duration)}s).`);
  } catch (err) {
    // A failed preview doesn't unmake a finished video.
    return failAd(job, err instanceof Error ? err.message : String(err), job.video ? 'ready' : 'planned');
  } finally {
    running = null;
  }
}

/** Starts the full render and returns at once; progress arrives over SSE. */
export function renderAd(id: string): AdJob {
  const job = requireAd(id);
  if (!job.plan) throw new Error('Write a storyboard first.');
  if (running) throw new Error(running === id ? 'Already rendering.' : 'Another ad is rendering. One at a time.');
  running = id;
  void runRender(job).finally(() => {
    running = null;
  });
  return job;
}

async function runRender(start: AdJob) {
  let job = start;
  const id = job.id;
  const plan = job.plan!;
  try {
    job = setAdStage(job, 'voicing', job.brief.voice === 'none' ? 'No voiceover.' : 'Recording the voiceover…', 2);
    fs.rmSync(adPath(id, 'voice'), { recursive: true, force: true });
    const lines = await voiceScenes(plan.scenes, job.brief.voice, adPath(id, 'voice'));
    const timeline = buildTimeline(plan.scenes, lines, job.brief.seconds, clipSeconds(job));

    const renderDir = adPath(id, 'render');
    await writeRenderFolder(job, plan, timeline, renderDir);
    const { browser, page } = await openAd(renderDir);
    const silent = adPath(id, 'video-silent.mp4');
    let audio: { mix: string; voiceOnly: string | null } | null = null;
    let musicError: string | null = null;
    try {
      const events = await readEvents(page);
      fs.mkdirSync(adPath(id, 'audio'), { recursive: true });
      job = setAdStage(job, 'scoring', 'Composing the soundtrack…', 6);
      // The soundtrack is pure CPU in Python; it runs while Chrome draws frames.
      // A soundtrack that fails costs the music, not the render: the voice is mixed alone below.
      const scoring = (job.brief.mood === 'none' && !lines.length
        ? Promise.resolve(null)
        : scoreAd({ timeline, scenes: plan.scenes, mood: moodFor(job.brief.mood, plan), seed: adSeed(job), events, dir: adPath(id, 'audio') })
      ).catch((err: unknown) => {
        musicError = err instanceof Error ? err.message.split('\n')[0]!.slice(0, 120) : String(err);
        return null;
      });

      const drawn = Math.round(timeline.duration * 30) * (job.brief.motionBlur ? 2 : 1);
      job = setAdStage(job, 'rendering', `Drawing ${drawn} frames${job.brief.motionBlur ? ' (motion blur)' : ''}…`, 8);
      const t0 = Date.now();
      await renderFrames(page, timeline.duration, silent, (done, total) => {
        const elapsed = (Date.now() - t0) / 1000;
        const eta = done > 30 ? Math.round((elapsed / done) * (total - done)) : null;
        reportAd(job, `Frame ${done} of ${total}${eta !== null ? ` — about ${eta}s left` : ''}`, 8 + (done / total) * 84);
      }, Boolean(job.brief.motionBlur));
      audio = await scoring;
    } finally {
      await browser.close();
    }

    reportAd(job, 'Mixing and encoding…', 94);
    let mix = audio?.mix ?? null;
    if (!mix && lines.length) {
      mix = adPath(id, 'audio', 'voice-only.wav');
      await mixVoiceOnly(timeline.voice, timeline.duration, mix);
    }
    await muxAd(silent, mix, adPath(id, 'final.mp4'), timeline.duration);
    job.voiceOnly = null;
    if (audio?.voiceOnly) {
      await muxAd(silent, audio.voiceOnly, adPath(id, 'final-voice-only.mp4'), timeline.duration);
      job.voiceOnly = 'final-voice-only.mp4';
    }
    fs.rmSync(silent, { force: true });
    job.video = 'final.mp4';
    job.seconds = timeline.duration;
    const notes = [
      lines.length ? null : 'no voiceover',
      musicError ? `no music: ${musicError}` : null,
      audio || musicError ? null : lines.length ? 'voice only — run npm run setup:marketing for music' : 'silent',
    ].filter(Boolean);
    setAdStage(job, 'ready', `Done: ${timeline.duration.toFixed(1)}s${notes.length ? ` (${notes.join(', ')})` : ''}.`, 100);
  } catch (err) {
    // A failed re-render leaves the previous video in place, so the ad is still ready.
    failAd(job, err instanceof Error ? err.message : String(err), job.video ? 'ready' : 'planned');
  }
}

/**
 * A render interrupted by a restart can't resume mid-frame. The ad goes back
 * to where it was: ready if an earlier video is still there, else planned.
 */
export function recoverInterrupted(jobs: AdJob[]) {
  for (const job of jobs) {
    if (['voicing', 'scoring', 'rendering', 'previewing'].includes(job.stage)) {
      failAd(job, 'Interrupted by a server restart. Render again.', job.video ? 'ready' : job.plan ? 'planned' : 'scanned');
    }
  }
}
