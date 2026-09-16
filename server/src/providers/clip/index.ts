import fs from 'node:fs';
import path from 'node:path';
import { ENV, VIDEO } from '../../config.js';
import { ffmpeg, pickEncoder, encoderArgs, probeDuration } from '../../ffmpeg/run.js';
import { renderKenBurnsClip, moveForScene } from '../../ffmpeg/kenburns.js';
import { renderPuppetClip, type VisemeCue } from '../../ffmpeg/puppet.js';
import type { ClipProviderName, Scene } from '../../types.js';

/**
 * Every way of turning a still into a clip satisfies this one contract, so the
 * downstream stages (captions, assembly, upload) never learn which one ran.
 * Swapping free Ken Burns for a paid video API is a config change, not a
 * refactor.
 */
export interface ClipRequest {
  scene: Scene;
  imagePath: string;
  destPath: string;
  duration: number;
  motionPrompt: string;
  /** Puppet mode only: alpha-matted character and the plate behind them. */
  cutoutPath?: string;
  backgroundPath?: string;
  cues?: VisemeCue[];
}

export interface ClipProvider {
  name: ClipProviderName;
  /** Whether this provider spends money. Drives the confirmation gate in the UI. */
  costsMoney: boolean;
  /** Resolves to the produced clip path, or throws with a user-readable reason. */
  generate(req: ClipRequest): Promise<string>;
}

/**
 * Free, automatic, no third party. The default and the only provider that can
 * run the whole pipeline unattended at zero cost.
 */
const kenBurnsProvider: ClipProvider = {
  name: 'kenburns',
  costsMoney: false,
  async generate({ scene, imagePath, destPath, duration }) {
    return renderKenBurnsClip({
      imagePath,
      destPath,
      duration,
      move: moveForScene(scene.index),
    });
  },
};

/**
 * Layered 2.5D: character cut out with a real alpha matte, composited over an
 * independently generated background plate, the two moving at different rates.
 * Head motion is driven by the actual speech, so it reads as a puppet rather
 * than a photograph being panned.
 */
const puppetProvider: ClipProvider = {
  name: 'puppet',
  costsMoney: false,
  async generate({ scene, cutoutPath, backgroundPath, destPath, duration, cues }) {
    if (!cutoutPath || !backgroundPath) {
      throw new Error(
        `Scene ${scene.index + 1} is missing its cutout or background plate. ` +
          'Puppet mode needs both — check that rembg is installed (npm run doctor).',
      );
    }
    return renderPuppetClip({
      cutoutPath,
      backgroundPath,
      destPath,
      duration,
      cues: cues ?? [],
      sceneIndex: scene.index,
    });
  },
};

/**
 * Free but hands-on: you convert the stills on a third-party site and drop the
 * results into the job's clips/ folder as scene-01.mp4, scene-02.mp4, ...
 * Whatever you drop in gets normalized before it reaches assembly.
 */
const manualProvider: ClipProvider = {
  name: 'manual',
  costsMoney: false,
  async generate({ scene, destPath, duration }) {
    const dir = path.dirname(destPath);
    const dropped = findDroppedClip(dir, scene.index);
    if (!dropped) {
      throw new Error(
        `No clip supplied for scene ${scene.index + 1}. ` +
          `Drop a video named scene-${String(scene.index + 1).padStart(2, '0')}.mp4 into ${dir}`,
      );
    }
    return normalizeClip({ sourcePath: dropped, destPath, duration });
  },
};

/**
 * Paid image-to-video. Deliberately left unimplemented rather than guessed at:
 * the exact fal.ai/Replicate model id and payload shape should be taken from
 * their live catalog when you actually buy in, not hardcoded from memory.
 */
const apiProvider: ClipProvider = {
  name: 'api',
  costsMoney: true,
  async generate() {
    throw new Error(
      'The paid clip provider is not wired up yet. ' +
        'Set CLIP_PROVIDER=kenburns (free) or CLIP_PROVIDER=manual, ' +
        'or implement generate() in server/src/providers/clip/index.ts against your chosen host.',
    );
  },
};

/**
 * Real 3D. Handled as a batch inside the pipeline rather than scene-by-scene,
 * because the whole job shares one browser session; this entry exists so the
 * provider registry stays complete and the name resolves.
 */
const render3dProvider: ClipProvider = {
  name: 'render3d',
  costsMoney: false,
  async generate() {
    throw new Error('render3d is rendered as a batch by the pipeline, not per scene.');
  },
};

/**
 * Google Flow clips never reach this registry.
 *
 * They belong to flow jobs, which have their own store, their own stage machine
 * and their own assembly — a flow video has no scenes, no narration and no
 * still to animate, so there is nothing for a per-scene provider to do. This
 * entry exists so the registry stays exhaustive and the name resolves.
 */
const flowProvider: ClipProvider = {
  name: 'flow',
  costsMoney: false,
  async generate() {
    throw new Error(
      'Google Flow videos are made in the Flow tab, not through the scene pipeline. ' +
        'Set CLIP_PROVIDER to something else for jobs.',
    );
  },
};

const PROVIDERS: Record<ClipProviderName, ClipProvider> = {
  render3d: render3dProvider,
  flow: flowProvider,
  kenburns: kenBurnsProvider,
  puppet: puppetProvider,
  manual: manualProvider,
  api: apiProvider,
};

export function getClipProvider(name?: ClipProviderName): ClipProvider {
  return PROVIDERS[name ?? ENV.clipProvider] ?? kenBurnsProvider;
}

/** Accepts any common container/extension a free site might hand back. */
function findDroppedClip(dir: string, sceneIndex: number): string | null {
  const stem = `scene-${String(sceneIndex + 1).padStart(2, '0')}`;
  if (!fs.existsSync(dir)) return null;
  for (const ext of ['.mp4', '.mov', '.webm', '.mkv', '.m4v']) {
    const candidate = path.join(dir, stem + ext);
    // Skip our own normalized output, which uses the same stem.
    if (fs.existsSync(candidate) && !candidate.endsWith('.normalized.mp4')) return candidate;
  }
  return null;
}

/**
 * Free video sites return wildly inconsistent output — 16:9, 720p, variable
 * frame rate. Concatenating those directly produces audio drift and broken
 * seeks, so everything is re-encoded to one canonical format first.
 */
export async function normalizeClip(args: {
  sourcePath: string;
  destPath: string;
  duration: number;
}): Promise<string> {
  const { sourcePath, destPath, duration } = args;
  const { width, height, fps } = VIDEO;
  const encoder = await pickEncoder();

  const sourceDuration = await probeDuration(sourcePath);

  const filters = [
    // Cover the vertical frame, then crop the overflow — never letterbox.
    `scale=${width}:${height}:force_original_aspect_ratio=increase`,
    `crop=${width}:${height}`,
    `fps=${fps}`,
    'format=yuv420p',
  ];

  // Short clips are slowed to fill the scene rather than freezing on a still.
  if (sourceDuration > 0.1 && sourceDuration < duration - 0.05) {
    filters.unshift(`setpts=${(duration / sourceDuration).toFixed(5)}*PTS`);
  }

  await ffmpeg([
    '-i', sourcePath,
    '-an',
    '-vf', filters.join(','),
    '-t', String(duration),
    ...encoderArgs(encoder),
    '-pix_fmt', 'yuv420p',
    '-r', String(fps),
    destPath,
  ]);

  return destPath;
}
