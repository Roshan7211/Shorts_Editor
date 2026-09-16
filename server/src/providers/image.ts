import fs from 'node:fs';
import path from 'node:path';
import { VIDEO } from '../config.js';
import { ffmpeg } from '../ffmpeg/run.js';
import { memberById } from '../cast.js';
import type { CastConfig, CharacterConfig, StylePreset } from '../types.js';

/**
 * Pollinations.ai image generation — free, no API key.
 *
 * It is also an unreliable free service, so every call gets a timeout and
 * retries with backoff. Images are generated oversized (see VIDEO.imageWidth)
 * because Ken Burns crops into them; rendering at output size would upscale
 * on every zoom and look soft.
 */

const ENDPOINT = 'https://image.pollinations.ai/prompt';
const TIMEOUT_MS = 120_000;
const MAX_ATTEMPTS = 4;

/**
 * Always-on negatives: IP safety and basic quality. These never vary.
 * Deliberately excludes style terms — a flat preset and a 3D preset want
 * opposite things, so style negatives are added per-preset below.
 */
const NEGATIVE_ALWAYS = [
  'logo',
  'watermark',
  'brand mark',
  'signature',
  'text',
  'copyrighted character',
  'recognizable franchise character',
  'blurry',
  'extra limbs',
  'deformed hands',
];

/** Style negatives, chosen by what the preset is actually trying to be. */
function negativeFor(style: StylePreset): string {
  const styleNegatives = style.rendered
    ? ['flat vector art', 'coloring book outline', 'washed out', 'low detail']
    : ['photorealistic', 'glossy 3d render', 'pixar style', 'soft gradients', 'depth of field'];
  return [...NEGATIVE_ALWAYS, ...styleNegatives].join(', ');
}

/**
 * Prompt shape matters more than prompt length here. Tested against this
 * endpoint, three orderings behave very differently:
 *
 *   - subject first, style appended as LABEL: value pairs → style ignored,
 *     output is Flux's default glossy 3D render
 *   - style paragraph first, subject last → style honoured, subject dropped
 *     entirely (asked for an owl, got a portrait of a woman)
 *   - "<medium noun> of <subject>, <traits>" → both survive
 *
 * Hence the medium leads as a noun phrase and the traits trail as modifiers.
 * See the README for the honest limits of what this free endpoint will do.
 */
function styleTail(style: StylePreset): string {
  // Rendered presets want depth and material detail; flat presets want the
  // palette clamped. Sending both sets of adjectives muddles the result.
  return style.rendered
    ? [style.constraint, style.medium, style.linework].join(', ')
    : [
        style.linework,
        `limited palette of ${style.palette.join(', ')}`,
        style.constraint,
        style.medium,
      ].join(', ');
}

/**
 * The character block is repeated verbatim on every scene — that repetition,
 * plus the fixed seed, is what holds the character together across scenes.
 * Do not paraphrase it per scene.
 */
export function buildScenePrompt(args: {
  scenePrompt: string;
  cast: CastConfig;
  onScreen: string[];
  style: StylePreset;
}): string {
  const { scenePrompt, cast, onScreen, style } = args;

  // Describe each character present, named, so a two-shot doesn't blend them
  // into one creature. Cap at two: past that Flux reliably merges or drops
  // characters, and a crowd shot loses the character consistency anyway.
  const present = onScreen
    .map((id) => memberById(cast, id))
    .filter((m) => m.description.trim())
    .slice(0, 2);

  const subject = present.length
    ? present.map((m) => `${m.name}, ${m.description}`).join('; and ')
    : cast.members[0]?.description || 'the character';

  return [
    `${style.mediumNoun} of ${subject}`,
    present.length > 1 ? 'both characters clearly separate and fully visible in the same frame' : '',
    scenePrompt,
    styleTail(style),
    style.camera,
    'vertical composition, subject fully in frame',
  ]
    .filter(Boolean)
    .join('. ');
}

/**
 * The setting with nobody in it, for the puppet compositor to sit characters on.
 * Negatives lean hard against creatures because an "empty room" prompt still
 * invites Flux to put someone in it.
 */
export function buildBackgroundPrompt(args: {
  backgroundPrompt: string;
  style: StylePreset;
}): string {
  const { backgroundPrompt, style } = args;
  return [
    `${style.mediumNoun} of an empty environment: ${backgroundPrompt}`,
    'completely unoccupied scene, no characters, no people, no animals, no creatures',
    'wide establishing shot with clear foreground, midground and distant background depth',
    styleTail(style),
    'vertical composition',
  ].join('. ');
}

/** Reference sheet generated once when locking the character. */
export function buildCharacterSheetPrompt(args: {
  character: CharacterConfig;
  style: StylePreset;
}): string {
  const { character, style } = args;
  return [
    `${style.mediumNoun} of ${character.description}`,
    'character reference sheet: three views of the same character side by side, front, three-quarter and profile',
    'neutral flat background, full body, consistent proportions across all three',
    styleTail(style),
  ].join('. ');
}

function buildUrl(
  prompt: string,
  seed: number,
  width: number,
  height: number,
  negative: string,
): string {
  const params = new URLSearchParams({
    width: String(width),
    height: String(height),
    seed: String(seed),
    model: 'flux',
    nologo: 'true',
    enhance: 'false',
    negative,
  });
  return `${ENDPOINT}/${encodeURIComponent(prompt)}?${params}`;
}

/**
 * Downloads one image to `destPath`. Throws only after every attempt fails, so
 * the caller can surface a single clear error per scene.
 */
export async function generateImage(args: {
  prompt: string;
  seed: number;
  destPath: string;
  negative?: string;
  width?: number;
  height?: number;
  onAttempt?: (attempt: number, max: number) => void;
}): Promise<string> {
  const {
    prompt,
    seed,
    destPath,
    negative = NEGATIVE_ALWAYS.join(', '),
    width = VIDEO.imageWidth,
    height = VIDEO.imageHeight,
    onAttempt,
  } = args;

  let lastError = '';

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    onAttempt?.(attempt, MAX_ATTEMPTS);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

    try {
      const res = await fetch(buildUrl(prompt, seed, width, height, negative), {
        signal: controller.signal,
        headers: { accept: 'image/*' },
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buf = Buffer.from(await res.arrayBuffer());
      // Pollinations sometimes returns a tiny error placeholder with a 200.
      if (buf.length < 5_000) throw new Error(`suspiciously small response (${buf.length} bytes)`);

      fs.writeFileSync(destPath, buf);
      return destPath;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 2000 * attempt));
      }
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(`Pollinations failed after ${MAX_ATTEMPTS} attempts: ${lastError}`);
}

/**
 * Quantises a still to a small palette, in place.
 *
 * This is what actually delivers the flat, printed look — asking Flux for it
 * is unreliable, but ELBG vector quantisation imposes it deterministically.
 * Because it runs on the still (not on video frames), the palette is fixed for
 * the whole clip and can't flicker frame to frame.
 */
export async function flattenImage(imagePath: string, colours: number): Promise<string> {
  const tmp = path.join(
    path.dirname(imagePath),
    `${path.basename(imagePath, path.extname(imagePath))}.flat.png`,
  );

  await ffmpeg([
    '-i', imagePath,
    // Fixed seed keeps the quantisation reproducible across re-renders.
    '-vf', `elbg=codebook_length=${colours}:nb_steps=8:seed=1,unsharp=5:5:0.8:5:5:0.0`,
    tmp,
  ]);

  fs.renameSync(tmp, imagePath);
  return imagePath;
}

export const BACKGROUND_NEGATIVE = [
  'person', 'people', 'character', 'animal', 'creature', 'figure', 'crowd',
  'logo', 'watermark', 'text', 'blurry',
  // The plate must not be photographic — it sits behind cel-shaded characters,
  // and a photo can never integrate with them. Grey and washed out are listed
  // because the model drifts there by default on interior scenes.
  'photograph', 'photorealistic', '3d render', 'cgi', 'depth of field',
  'grey', 'desaturated', 'washed out', 'muted colors',
].join(', ');

/** Generate, then impose the preset's palette if it defines one. */
export async function generateStyledImage(args: {
  prompt: string;
  seed: number;
  destPath: string;
  style: StylePreset;
  onAttempt?: (attempt: number, max: number) => void;
}): Promise<string> {
  const { style, ...rest } = args;
  await generateImage({ ...rest, negative: negativeFor(style) });
  if (style.posterize) await flattenImage(args.destPath, style.posterize);
  return args.destPath;
}
