import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { PATHS, ROOT } from '../config.js';
import { generateImage } from '../providers/image.js';

/**
 * Generated cut-out stickers.
 *
 * Emoji are flat and everyone has the same ones. A real sticker is a rendered
 * subject on transparency, and both halves of that already exist here: the
 * image provider makes the picture, and the u2netp matte that cuts characters
 * out of generated stills cuts this out too. This just chains them.
 *
 * The prompt asks for a plain background on purpose. The matte is a salient
 * object detector, not a green-screen keyer, and it separates one clear subject
 * from an empty field far more cleanly than from a scene.
 */

const SEG_PY = path.join(PATHS.vendor, 'seg-venv', 'bin', 'python');
const SEG_MODEL = path.join(PATHS.vendor, 'seg-models', 'u2netp.onnx');
const SEG_SCRIPT = path.join(ROOT, 'server', 'scripts', 'segment.py');

export const STICKER_DIR = path.join(PATHS.assets, 'stickers');

export function isStickerGenAvailable(): boolean {
  return fs.existsSync(SEG_PY) && fs.existsSync(SEG_MODEL) && fs.existsSync(SEG_SCRIPT);
}

/** Ready-made prompts for the reactions these edits actually use. */
export const STICKER_PRESETS: { id: string; name: string; prompt: string }[] = [
  {
    id: 'skeleton-laughing',
    name: 'Laughing skeleton',
    prompt: 'a realistic human skeleton doubled over laughing, bones detailed, ' +
      'dramatic studio lighting, full body, centred',
  },
  {
    id: 'skeleton-pointing',
    name: 'Pointing skeleton',
    prompt: 'a realistic human skeleton pointing forward and mocking, bones detailed, ' +
      'dramatic studio lighting, full body, centred',
  },
  {
    id: 'skeleton-skull',
    name: 'Realistic skull',
    prompt: 'a photorealistic human skull, three-quarter view, hard rim lighting, ' +
      'high detail, centred',
  },
  {
    id: 'skeleton-fire',
    name: 'Skull on fire',
    prompt: 'a photorealistic human skull engulfed in orange flames, dark background, ' +
      'high contrast, centred',
  },
  {
    id: 'skeleton-sitting',
    name: 'Bored skeleton',
    prompt: 'a realistic human skeleton slouched and waiting, elbow on knee, ' +
      'bones detailed, studio lighting, full body, centred',
  },
];

/** Kept out of the prompt so a sticker never arrives with scenery attached. */
const NEGATIVE = [
  'busy background', 'scenery', 'landscape', 'text', 'watermark', 'logo',
  'multiple subjects', 'border', 'frame', 'collage',
].join(', ');

function cutout(src: string, dest: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(SEG_PY, [SEG_SCRIPT, SEG_MODEL, src, dest]);
    let err = '';
    child.stderr.on('data', (d) => (err += String(d)));
    child.on('error', reject);
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`Cut-out failed: ${err.slice(-400)}`)),
    );
  });
}

/**
 * Generates one sticker and returns its filename.
 *
 * `seed` is exposed so a sticker can be regenerated identically, or nudged by
 * one to get a different take on the same prompt.
 */
export async function generateSticker(args: {
  name: string;
  prompt: string;
  seed?: number;
}): Promise<string> {
  if (!isStickerGenAvailable()) {
    throw new Error('The segmentation model is missing, so cut-outs cannot be made.');
  }
  fs.mkdirSync(STICKER_DIR, { recursive: true });

  const slug = args.name
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40) || 'sticker';
  const raw = path.join(STICKER_DIR, `.${slug}-raw.png`);
  const dest = path.join(STICKER_DIR, `${slug}.png`);

  await generateImage({
    // "on a plain white background" does most of the work for the matte.
    prompt: `${args.prompt}, on a plain flat white background, no shadow, isolated subject`,
    seed: args.seed ?? Math.floor(Math.random() * 1e6),
    destPath: raw,
    negative: NEGATIVE,
    width: 768,
    height: 768,
  });

  await cutout(raw, dest);
  fs.rmSync(raw, { force: true });
  return path.basename(dest);
}

export function listStickers(): string[] {
  if (!fs.existsSync(STICKER_DIR)) return [];
  return fs.readdirSync(STICKER_DIR).filter((f) => /\.png$/i.test(f) && !f.startsWith('.')).sort();
}
