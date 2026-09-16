import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { ClipProviderName, StylePreset } from './types.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..', '..');

/**
 * Load .env from the repo root explicitly.
 *
 * `import 'dotenv/config'` resolves relative to process.cwd(), and npm runs
 * workspace scripts with cwd set to server/ — so the bare import silently looks
 * for server/.env and finds nothing. Anchor to ROOT instead.
 */
dotenv.config({ path: path.join(ROOT, '.env') });

export const PATHS = {
  root: ROOT,
  output: path.join(ROOT, 'output'),
  config: path.join(ROOT, 'config'),
  assets: path.join(ROOT, 'assets'),
  fonts: path.join(ROOT, 'assets', 'fonts'),
  music: path.join(ROOT, 'assets', 'music'),
  avatars: path.join(ROOT, 'assets', 'avatars'),
  motions: path.join(ROOT, 'assets', 'motions'),
  scripts: path.join(ROOT, 'scripts'),
  backgrounds: path.join(ROOT, 'assets', 'backgrounds'),
  vendor: path.join(ROOT, 'vendor'),
  piper: path.join(ROOT, 'vendor', 'piper'),
  secrets: path.join(ROOT, 'secrets'),
};

for (const dir of Object.values(PATHS)) fs.mkdirSync(dir, { recursive: true });

export const ENV = {
  // 8787 is deliberately avoided — another long-running app on this machine
  // already binds it. Override with PORT if 8788 ever collides too.
  port: Number(process.env.PORT ?? 8788),
  anthropicKey: process.env.ANTHROPIC_API_KEY ?? '',
  /**
   * Sonnet 5 is the default because script generation is a small, well-scoped
   * structured-output call — roughly a cent per short. Set SCRIPT_MODEL to
   * claude-opus-5 if you want the stronger model for topic/script quality.
   */
  scriptModel: process.env.SCRIPT_MODEL ?? 'claude-sonnet-5',
  /** Which vendor writes the scripts: 'gemini' | 'claude'. */
  llmProvider: (process.env.LLM_PROVIDER ?? 'gemini').toLowerCase(),
  geminiKey: process.env.GEMINI_API_KEY ?? '',
  geminiModel: process.env.GEMINI_MODEL ?? 'gemini-3.6-flash',
  clipProvider: (process.env.CLIP_PROVIDER ?? 'render3d') as ClipProviderName,
  /** '3D engine: 'vrm' uses real avatars, 'procedural' the built-in blobs. */
  renderEngine: process.env.RENDER_ENGINE ?? 'vrm',
  /**
   * Backdrop art style: 'anime' | 'photo'.
   *
   * 'anime' by default, and it's not a preference — a photographic plate behind
   * cel-shaded characters can't be made to integrate. The two are rendered by
   * different models: the photo has continuous tone, lens blur and sensor
   * grain; the avatar has flat fills and hard shading terminators. Colour
   * matching doesn't close that gap, which is why the seam stays visible.
   * Painted backgrounds are what actual anime uses, for exactly this reason.
   */
  backdropStyle: process.env.BACKDROP_STYLE ?? 'anime',
  /** Supersampling factor for the 3D renderer. 2 = render at 2160x3840. */
  superSample: Number(process.env.SUPERSAMPLE ?? 2),
  falKey: process.env.FAL_KEY ?? '',
  videoModel: process.env.VIDEO_MODEL ?? '',
  youtubeClientId: process.env.YOUTUBE_CLIENT_ID ?? '',
  youtubeClientSecret: process.env.YOUTUBE_CLIENT_SECRET ?? '',
};

export const VIDEO = {
  width: 1080,
  height: 1920,
  fps: 30,
  /**
   * What Pollinations actually returns. Its free tier hard-caps output at
   * 576x1024 and silently ignores larger width/height requests — verified, not
   * assumed. Correct 9:16, so no cropping is needed, but it does mean every
   * frame is upscaled on the way to 1080p.
   */
  imageWidth: 576,
  imageHeight: 1024,
  /**
   * Ken Burns crops from this intermediate buffer rather than the raw image.
   * Upscaling once with lanczos before the pan, then downscaling to output,
   * both smooths zoompan's integer-step jitter and keeps edges from going mushy.
   * The flat, hard-edged style presets upscale far better than photoreal art
   * would, which is part of why they're chosen.
   */
  workWidth: 1440,
  workHeight: 2560,
  /**
   * Target band, tuned for the 8-14 audience: 30-45s outperforms 55s in this
   * format. The writer gets a word budget for the midpoint, and the TTS stage
   * nudges delivery speed to land inside the band — prompting alone never hits
   * a duration reliably.
   */
  minSeconds: 28,
  maxSeconds: 45,
  targetSeconds: 36,
  /** Retention depends on a visual change every couple of seconds. */
  targetShotSeconds: 2.2,
  /** Measured for Piper at rate 1.0: words per second of finished audio. */
  wordsPerSecond: 2.6,
};

/**
 * Built-in style presets. These are deliberately opinionated and texture-heavy —
 * the default glossy-3D look is what makes AI channels indistinguishable.
 */
export const STYLE_PRESETS: StylePreset[] = [
  {
    id: 'toon-3d',
    name: 'Toon 3D',
    mediumNoun: 'a glossy 3D animated movie still',
    medium:
      'polished 3D character render, soft global illumination, subsurface scattering on skin, ' +
      'shallow depth of field, cinematic key light with warm rim light',
    linework: 'no outlines — form defined by lighting and material shading',
    palette: ['#FF7A45', '#3AA9D9', '#FFD25A', '#2B2F3A'],
    constraint:
      'expressive cartoon proportions with oversized head and large glossy eyes, appealing ' +
      'stylised character design, clean studio-quality render, detailed materials',
    camera: 'cinematic three-quarter angle, 35mm lens feel, subject centered, blurred background',
    // No flattening: this preset wants the render Flux produces natively.
    posterize: null,
    rendered: true,
    // Grain is deliberately up: it is applied to the whole composite, so the
    // backdrop and the characters share one noise floor. Mismatched grain is a
    // strong subconscious cue that two elements were rendered separately.
    grade: { contrast: 1.06, saturation: 1.1, gamma: 1.0, grain: 7, vignette: true },
  },
  {
    id: 'riso-folk',
    name: 'Riso Folk',
    mediumNoun: 'a four-color risograph screen print',
    medium: 'screen-printed gouache on textured paper, visible paper tooth, slight misregistration',
    linework: 'thick uneven sumi-ink outline with hand-wobble, varying line weight',
    palette: ['#E8503A', '#F5C542', '#2B4C7E', '#F0EAD8'],
    constraint: 'strictly four flat colors, hard-edged shadows, absolutely no gradients, no 3D render',
    camera: 'flat-on orthographic framing, slight fisheye, deep focus, no depth of field',
    posterize: 10,
    rendered: false,
    grade: { contrast: 1.08, saturation: 1.12, gamma: 0.98, grain: 8, vignette: true },
  },
  {
    id: 'chalk-noir',
    name: 'Chalk Noir',
    mediumNoun: 'a chalk and oil-pastel drawing on black paper',
    medium: 'oil pastel and chalk on dark charcoal paper, heavy smudge texture',
    linework: 'scratchy white chalk contour, broken and sketchy',
    palette: ['#F2E8D5', '#D94F30', '#3A3A44', '#1A1A20'],
    constraint: 'limited palette, dark ground, high contrast rim light only, no soft gradients',
    camera: 'low angle, dramatic staging, shallow theatrical depth',
    posterize: 14,
    rendered: false,
    grade: { contrast: 1.18, saturation: 0.92, gamma: 0.94, grain: 12, vignette: true },
  },
  {
    id: 'cut-paper',
    name: 'Cut Paper',
    mediumNoun: 'a layered cut-paper collage',
    medium: 'layered cut-paper collage, visible torn edges and drop shadows between layers',
    linework: 'no outlines — shapes defined by silhouette and layer separation',
    palette: ['#F7B32B', '#2D9596', '#F24C3D', '#FBF6E9'],
    constraint: 'flat matte paper colors, hard layer shadows, no rendering, no texture gradients',
    camera: 'straight-on stage-like composition, clear foreground/midground/background layers',
    posterize: 8,
    rendered: false,
    grade: { contrast: 1.05, saturation: 1.18, gamma: 1.0, grain: 5, vignette: false },
  },
];

export function getStylePreset(id: string): StylePreset {
  return STYLE_PRESETS.find((p) => p.id === id) ?? STYLE_PRESETS[0]!;
}
