import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { ENV, PATHS, VIDEO, getStylePreset } from './config.js';
import { bus } from './events.js';
import {
  jobDir, jobSubdir, loadJob, saveJob, setStage, note, failJob, setSceneArtifact,
} from './jobs/store.js';
import { getCast } from './settings.js';
import { backgroundPath } from './backgrounds.js';
import { memberById, seedForScene } from './cast.js';
import { loadScriptFile, parseScript } from './providers/llm/fromFile.js';
import {
  BACKGROUND_NEGATIVE, buildBackgroundPrompt, buildScenePrompt,
  generateImage, generateStyledImage,
} from './providers/image.js';
import { removeBackground, isSegmentationAvailable } from './providers/segment.js';
import { analyseSpeech, type VisemeCue } from './ffmpeg/puppet.js';
import { buildPlan } from './render3d/plan.js';
import { render3dScenes } from './render3d/driver.js';
import { rateCorrection, synthesize } from './providers/tts.js';
import { getClipProvider } from './providers/clip/index.js';
import { cuesFromTimings, writeAssFile, type CaptionCue } from './ffmpeg/captions.js';
import { assembleVideo } from './ffmpeg/assemble.js';
import type { ClipProviderName, Job } from './types.js';

/**
 * The pipeline runs unattended end to end. The single review gate is the
 * finished video — but every stage writes its artifacts to disk first, so a
 * later repair can re-run one scene instead of the whole job.
 */

/** Only one job renders at a time; this machine is a dual-core laptop. */
let running: string | null = null;

export function currentlyRunning(): string | null {
  return running;
}

function sceneFile(dir: string, index: number, ext: string): string {
  return path.join(dir, `scene-${String(index + 1).padStart(2, '0')}${ext}`);
}

export function createJob(opts: {
  topicMode: 'text' | 'file';
  scriptText?: string;
  scriptFile?: string;
  backgroundId?: string;
  clipProvider?: ClipProviderName;
}): Job {
  const cast = getCast();
  const job: Job = {
    id: `${new Date().toISOString().slice(0, 10)}-${randomUUID().slice(0, 8)}`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    stage: 'queued',
    error: null,
    // Snapshot the cast and style so re-locking later can't retro-change an
    // old job's look.
    cast,
    stylePreset: getStylePreset(cast.stylePresetId),
    clipProvider: opts.clipProvider ?? ENV.clipProvider,
    topicMode: opts.topicMode,
    scriptFile: opts.scriptFile,
    scriptText: opts.scriptText,
    backgroundId: opts.backgroundId,
    topic: null,
    script: null,
    scenes: {},
    finalVideo: null,
    youtube: null,
    log: [],
  };
  fs.mkdirSync(jobDir(job.id), { recursive: true });
  return saveJob(job);
}

async function stageScript(job: Job): Promise<Job> {
  setStage(job, 'script', 'Reading the script...', 10);

  const cast = job.cast;
  const script = job.topicMode === 'file'
    ? loadScriptFile(job.scriptFile ?? '', cast).script
    : parseScript(job.scriptText ?? '', cast, 'untitled');

  job.script = script;
  job.topic = script.topic;
  saveJob(job);

  const speakers = new Set(script.scenes.map((s) => s.speakerId));
  note(
    job,
    `${script.scenes.length} lines, ${speakers.size} speaker(s) — "${script.title}".`,
    18,
  );
  return job;
}

async function stageImages(job: Job, only?: number[]): Promise<Job> {
  // The 3D renderer draws its own frames; there are no stills to fetch.
  if (job.clipProvider === 'render3d') {
    note(job, 'Skipping image generation — the 3D renderer builds its own frames.', 45);
    return job;
  }

  const scenes = job.script!.scenes;
  const dir = jobSubdir(job.id, 'images');
  setStage(job, 'images', 'Generating scene images...', 20);

  for (const scene of scenes) {
    if (only && !only.includes(scene.index)) continue;

    const dest = sceneFile(dir, scene.index, '.png');
    const label = `Scene ${scene.index + 1}/${scenes.length}`;

    await generateStyledImage({
      style: job.stylePreset,
      prompt: buildScenePrompt({
        scenePrompt: scene.imagePrompt,
        cast: job.cast,
        onScreen: scene.onScreen,
        style: job.stylePreset,
      }),
      seed: seedForScene(job.cast, scene.onScreen),
      destPath: dest,
      onAttempt: (attempt, max) =>
        note(
          job,
          attempt === 1 ? `${label}: generating image...` : `${label}: retry ${attempt}/${max}...`,
          20 + (scene.index / scenes.length) * 25,
        ),
    });

    setSceneArtifact(job, scene.index, { image: path.relative(jobDir(job.id), dest) });

    // Puppet mode needs two more assets per scene: a character-free plate to
    // sit behind the cast, and the cast cut out with a real alpha matte.
    if (job.clipProvider === 'puppet') {
      const bgDest = sceneFile(dir, scene.index, '.bg.png');
      note(job, `${label}: painting the background...`);
      await generateImage({
        prompt: buildBackgroundPrompt({
          backgroundPrompt: scene.backgroundPrompt || scene.imagePrompt,
          style: job.stylePreset,
        }),
        // Offsetting the seed keeps the plate from mirroring the character shot.
        seed: seedForScene(job.cast, scene.onScreen) + 7777 + scene.index,
        destPath: bgDest,
        negative: BACKGROUND_NEGATIVE,
      });

      note(job, `${label}: cutting the character out...`);
      const cutDest = sceneFile(dir, scene.index, '.cutout.png');
      await removeBackground(dest, cutDest);

      setSceneArtifact(job, scene.index, {
        background: path.relative(jobDir(job.id), bgDest),
        cutout: path.relative(jobDir(job.id), cutDest),
      });
    }
  }

  note(job, 'All scene images ready.', 45);
  return job;
}

async function stageVoice(job: Job, only?: number[]): Promise<Job> {
  const scenes = job.script!.scenes;
  const dir = jobSubdir(job.id, 'audio');
  setStage(job, 'voice', 'Recording dialogue...', 48);

  /** One synthesis sweep at a given global rate. Returns the total runtime. */
  const sweep = async (rate: number): Promise<number> => {
    let total = 0;
    for (const scene of scenes) {
      const speaker = memberById(job.cast, scene.speakerId);
      const dest = sceneFile(dir, scene.index, '.wav');

      // Untouched scenes still need measuring for the running total, but only
      // re-synthesize the ones in scope (or everything, on a rate correction).
      const mustRender = !only || only.includes(scene.index) || rate !== 1;

      if (mustRender) {
        note(
          job,
          `Scene ${scene.index + 1}/${scenes.length}: ${speaker.name} speaking...`,
          48 + (scene.index / scenes.length) * 12,
        );
        const { duration, timings } = await synthesize({
          text: scene.narration,
          destPath: dest,
          voice: speaker.voice,
          // Character's own pacing, scaled by the global duration correction.
          lengthScale: speaker.voiceRate * rate,
          // Emotion shapes pace, variability and pitch — without it every line
          // comes out at the same pitch and reads like narration.
          emotion: scene.emotion,
          seed: speaker.seed,
        });
        scene.duration = duration;
        setSceneArtifact(job, scene.index, {
          audio: path.relative(jobDir(job.id), dest),
          audioDuration: duration,
          timings,
        });
      }
      total += scene.duration;
    }
    return total;
  };

  let total = await sweep(1);

  // Duration is the one requirement prompting cannot hit reliably, so correct
  // it mechanically: measure, then re-read the whole script at an adjusted pace.
  const correction = rateCorrection(total, VIDEO.minSeconds, VIDEO.maxSeconds);
  if (correction) {
    note(
      job,
      `Runtime ${total.toFixed(1)}s is outside ${VIDEO.minSeconds}-${VIDEO.maxSeconds}s — ` +
        `re-reading at ${Math.round(correction * 100)}% pace...`,
      56,
    );
    total = await sweep(correction);
  }

  saveJob(job);
  const verdict =
    total >= VIDEO.minSeconds && total <= VIDEO.maxSeconds
      ? 'within target'
      : 'outside target — the script length needs adjusting by hand';
  note(job, `Dialogue complete — ${total.toFixed(1)}s (${verdict}).`, 60);
  return job;
}

async function stageClips(job: Job, only?: number[]): Promise<Job> {
  const scenes = job.script!.scenes;
  const dir = jobSubdir(job.id, 'clips');
  const provider = getClipProvider(job.clipProvider);
  setStage(job, 'clips', `Animating scenes (${provider.name})...`, 62);

  // 3D renders the whole job in one browser session — launching Chrome per
  // scene would cost more than the rendering does.
  if (provider.name === 'render3d') {
    const cuesByScene: Record<number, VisemeCue[]> = {};
    for (const scene of scenes) {
      const art = job.scenes[scene.index];
      if (art?.audio) {
        cuesByScene[scene.index] = await analyseSpeech(
          path.join(jobDir(job.id), art.audio),
          scene.narration,
        );
      }
    }

    // Backgrounds come from the pre-built library rather than being generated
    // per job: one fewer slow, unpredictable image call on every render, and
    // the art has already been eyeballed.
    const chosen = backgroundPath(job.backgroundId);
    const backdrops = chosen ? [chosen] : [];
    if (job.backgroundId && !chosen) {
      note(job, `Background "${job.backgroundId}" not found in the library — rendering plain.`);
    }

    const plan = buildPlan({ scenes, cast: job.cast, cuesByScene, backdrops });
    note(job, `Rendering ${scenes.length} shots in 3D (set: ${plan.set})...`, 64);

    const rendered = await render3dScenes({
      plan,
      workDir: jobDir(job.id),
      onProgress: (index, total) =>
        note(
          job,
          `Rendered shot ${index + 1}/${total}`,
          64 + ((index + 1) / total) * 18,
        ),
    });

    for (const r of rendered) {
      setSceneArtifact(job, r.index, { clip: path.relative(jobDir(job.id), r.clipPath) });
    }
    note(job, 'All shots rendered.', 82);
    return job;
  }

  for (const scene of scenes) {
    if (only && !only.includes(scene.index)) continue;

    const art = job.scenes[scene.index];
    if (!art?.image) throw new Error(`Scene ${scene.index + 1} has no image to animate.`);

    const dest = sceneFile(dir, scene.index, '.normalized.mp4');
    note(job, `Scene ${scene.index + 1}/${scenes.length}: animating...`,
      62 + (scene.index / scenes.length) * 20);

    // Lip timings come from the rendered audio, so they can only be computed
    // after the voice stage — not alongside the images.
    let cues: VisemeCue[] = [];
    if (provider.name === 'puppet' && art.audio) {
      cues = await analyseSpeech(path.join(jobDir(job.id), art.audio), scene.narration);
    }

    await provider.generate({
      scene,
      imagePath: path.join(jobDir(job.id), art.image),
      destPath: dest,
      duration: scene.duration,
      motionPrompt: scene.motionPrompt,
      cutoutPath: art.cutout ? path.join(jobDir(job.id), art.cutout) : undefined,
      backgroundPath: art.background ? path.join(jobDir(job.id), art.background) : undefined,
      cues,
    });

    setSceneArtifact(job, scene.index, { clip: path.relative(jobDir(job.id), dest) });
  }

  note(job, 'All clips rendered.', 82);
  return job;
}

async function stageAssemble(job: Job): Promise<Job> {
  const scenes = job.script!.scenes;
  const dir = jobDir(job.id);
  setStage(job, 'assemble', 'Stitching the final video...', 85);

  const clipPaths: string[] = [];
  const audioPaths: string[] = [];
  const cues: CaptionCue[] = [];
  let offset = 0;

  for (const scene of scenes) {
    const art = job.scenes[scene.index];
    if (!art?.clip || !art?.audio) {
      throw new Error(`Scene ${scene.index + 1} is missing a clip or narration.`);
    }
    clipPaths.push(path.join(dir, art.clip));
    audioPaths.push(path.join(dir, art.audio));
    if (art.timings?.length) cues.push(...cuesFromTimings(art.timings, offset));
    offset += scene.duration;
  }

  const assPath = cues.length ? writeAssFile(cues, path.join(dir, 'captions.ass')) : null;

  // Drop any audio file into assets/music to get a ducked bed automatically.
  const music = fs.existsSync(PATHS.music)
    ? fs.readdirSync(PATHS.music).find((f) => /\.(mp3|m4a|wav|ogg)$/i.test(f))
    : undefined;

  const dest = path.join(dir, 'final.mp4');
  await assembleVideo({
    clipPaths,
    audioPaths,
    assPath,
    musicPath: music ? path.join(PATHS.music, music) : null,
    destPath: dest,
    style: job.stylePreset,
    workDir: dir,
  });

  job.finalVideo = 'final.mp4';
  setStage(job, 'review', `Done — ${offset.toFixed(0)}s. Ready to review.`, 100);
  bus.publish({ jobId: job.id, stage: 'review', message: 'Render complete', pct: 100, done: true });
  return job;
}

/** Full unattended run: topic through finished video. */
export async function runJob(jobId: string): Promise<void> {
  if (running) throw new Error(`Another job (${running}) is already rendering.`);
  running = jobId;
  try {
    let job = loadJob(jobId);
    if (!job) throw new Error(`Job ${jobId} not found.`);
    job.error = null;

    job = await stageScript(job);
    job = await stageImages(job);
    job = await stageVoice(job);
    job = await stageClips(job);
    await stageAssemble(job);
  } catch (err) {
    const job = loadJob(jobId);
    if (job) failJob(job, err instanceof Error ? err.message : String(err));
  } finally {
    running = null;
  }
}

/**
 * Surgical repair from the review screen. Only the named scenes are
 * regenerated; everything else is reused, so a rebuild is seconds-to-a-minute
 * rather than a full re-run.
 */
export async function rebuildJob(
  jobId: string,
  opts: { sceneIndexes?: number[]; regenerateImages?: boolean; regenerateVoice?: boolean },
): Promise<void> {
  if (running) throw new Error(`Another job (${running}) is already rendering.`);
  running = jobId;
  try {
    let job = loadJob(jobId);
    if (!job) throw new Error(`Job ${jobId} not found.`);
    if (!job.script) throw new Error('This job has no script to rebuild from.');
    job.error = null;

    const targets = opts.sceneIndexes?.length
      ? opts.sceneIndexes
      : job.script.scenes.map((s) => s.index);

    if (opts.regenerateImages) job = await stageImages(job, targets);
    if (opts.regenerateVoice) job = await stageVoice(job, targets);
    // Clips always re-render for touched scenes: the image or the duration
    // (and therefore the pan length) may have changed.
    job = await stageClips(job, targets);
    await stageAssemble(job);
  } catch (err) {
    const job = loadJob(jobId);
    if (job) failJob(job, err instanceof Error ? err.message : String(err));
  } finally {
    running = null;
  }
}

export { VIDEO };
