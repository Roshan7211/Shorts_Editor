import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import opentype from 'opentype.js';
import puppeteer, { type Browser, type Page } from 'puppeteer-core';
import { PATHS, ROOT } from '../config.js';
import { FFMPEG, METADATA_FREE, ffmpeg } from '../ffmpeg/run.js';
import { findChrome } from './chrome.js';
import type { AdJob, AdPlan } from '../types.js';
import type { AdEvents, Timeline } from './audio.js';
import { websiteIn } from './plan.js';

/**
 * Turns a storyboard into frames: the job gets its own copy of the template
 * and of every picture it uses, headless Chrome draws each frame on the GPU,
 * and ffmpeg encodes them as they arrive.
 *
 * Measured on this dual-core Mac with the sky world and its lens effects:
 * about 0.3s per 1080x1920 frame — a 25-second ad in about 5 minutes, about 9
 * with motion blur.
 */

export const FPS = 30;
const TEMPLATE = path.join(ROOT, 'server', 'src', 'marketing', 'template');
/** three.js from the npm package: the module and the core it imports. */
const THREE_PKG = path.join(ROOT, 'node_modules', 'three');
const THREE_FILES = ['three.module.js', 'three.core.js'].map((f) => path.join(THREE_PKG, 'build', f));
/**
 * The addons the 3D world uses, at their paths under examples/jsm: the passes
 * import their shaders by relative path, so the layout is kept as it is.
 */
const THREE_ADDONS = [
  'loaders/SVGLoader.js',
  'objects/Sky.js',
  'geometries/RoundedBoxGeometry.js',
  'math/SimplexNoise.js',
  'postprocessing/EffectComposer.js',
  'postprocessing/Pass.js',
  'postprocessing/MaskPass.js',
  'postprocessing/ShaderPass.js',
  'postprocessing/RenderPass.js',
  'postprocessing/GTAOPass.js',
  'postprocessing/BokehPass.js',
  'postprocessing/UnrealBloomPass.js',
  'postprocessing/OutputPass.js',
  'shaders/CopyShader.js',
  'shaders/GTAOShader.js',
  'shaders/PoissonDenoiseShader.js',
  'shaders/BokehShader.js',
  'shaders/LuminosityHighPassShader.js',
  'shaders/OutputShader.js',
  // The maths world: a mirror floor, and sums set in extruded type.
  'objects/Reflector.js',
  'loaders/FontLoader.js',
  'geometries/TextGeometry.js',
  // The bedroom world: the game's own models, and hands built round their joints.
  'loaders/GLTFLoader.js',
  'utils/BufferGeometryUtils.js',
  'utils/SkeletonUtils.js',
  'geometries/ConvexGeometry.js',
  'math/ConvexHull.js',
];
/** The template's own files, copied into every render folder. */
const TEMPLATE_FILES = [
  'index.html', 'ad.js', 'common3d.js', 'atmosphere.js', 'cloth.js', 'icons3d.js', 'phone3d.js', 'world3d.js', 'sky-world.js',
  'studio-world.js', 'maths-world.js', 'table-world.js', 'office-world.js', 'gallery-world.js', 'street-world.js', 'shadow-hands.js', 'gltf-specgloss.js', 'bedroom-world.js', 'haveli-world.js',
];
/**
 * The stores' own badges, shown unmodified on the end card for the stores the
 * brief names. Heights are what each needs to look the same size: Google's PNG
 * carries its own clear space around the art.
 */
const BADGES = [
  { match: /app store/i, file: 'app-store.svg', height: 104 },
  { match: /google play/i, file: 'google-play.png', height: 154 },
];

/** The longest stretch of a recording a scene plays; matches the template's hold limit. */
const CLIP_SECONDS = 8;

/** Bundled display faces (SIL OFL) for each typography choice. */
const TYPE_FACES = {
  elegant: { display: 'PlayfairDisplay-Bold.ttf', accent: 'PlayfairDisplay-BoldItalic.ttf', upper: false },
  modern: { display: 'Montserrat-ExtraBold.ttf', accent: 'Montserrat-ExtraBoldItalic.ttf', upper: false },
  bold: { display: 'Anton-Regular.ttf', accent: 'Poppins-BoldItalic.ttf', upper: true },
};

interface PreparedImage {
  src: string;
  w: number;
  h: number;
  /** Device scenes only: the recording as numbered frames. */
  clip?: { base: string; count: number; fps: number };
  /** A browser capture, which gets a phone status bar drawn over it. */
  statusBar?: boolean;
  /** The picture's top and bottom edge colours, for the status bar and home indicator. */
  top?: string;
  bottom?: string;
}

/**
 * A cache key that changes when the file does. Keyed by number alone, a
 * rescan or a deleted capture would hand a new picture an old picture's copy.
 */
const fileKey = (file: string) => {
  const st = fs.statSync(file);
  return crypto.createHash('sha1').update(`${file}|${st.size}|${st.mtimeMs}`).digest('hex').slice(0, 12);
};

/** Average colour of a thin strip at the top or bottom of a picture, as #RRGGBB. */
async function edgeColor(file: string, edge: 'top' | 'bottom', scratch: string): Promise<string> {
  const y = edge === 'top' ? '2' : 'ih-10';
  await ffmpeg(['-i', file, '-frames:v', '1', '-vf', `crop=iw:8:0:${y},scale=1:1,format=rgb24`, scratch]);
  const rgb = fs.readFileSync(scratch).subarray(-3);
  fs.rmSync(scratch, { force: true });
  return '#' + [...rgb].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** A capture's edge colours, worked out once and kept beside its copy. */
async function edgeColors(file: string, assets: string, key: string): Promise<{ top: string; bottom: string }> {
  const cache = path.join(assets, `edge-${key}.json`);
  try {
    return JSON.parse(fs.readFileSync(cache, 'utf8')) as { top: string; bottom: string };
  } catch {
    const scratch = path.join(assets, `edge-${key}.ppm`);
    const colors = { top: await edgeColor(file, 'top', scratch), bottom: await edgeColor(file, 'bottom', scratch) };
    fs.writeFileSync(cache, JSON.stringify(colors));
    return colors;
  }
}

/**
 * Copies what the storyboard uses into the job. Pictures are re-encoded to
 * JPEG no taller than 1600px: a 4000px PNG screenshot decodes slowly in every
 * frame for no visible gain at 1080 wide.
 */
async function prepareAssets(job: AdJob, plan: AdPlan, renderDir: string) {
  const assets = path.join(renderDir, '..', 'assets');
  fs.mkdirSync(path.join(assets, 'fonts'), { recursive: true });
  const byN = new Map(job.profile.images.map((i) => [i.n, i]));
  const prepared = new Map<number, PreparedImage>();
  /** Cached files this render uses besides the pictures themselves. */
  const keep = new Set<string>();

  const prepare = async (n: number): Promise<PreparedImage | null> => {
    if (prepared.has(n)) return prepared.get(n)!;
    const img = byN.get(n);
    if (!img || !fs.existsSync(img.path)) return null;
    const key = fileKey(img.path);
    const name = `img-${n}-${key}.jpg`;
    const out = path.join(assets, name);
    if (!fs.existsSync(out)) {
      await ffmpeg([
        '-i', img.path, '-frames:v', '1',
        // A whole web page, many screens tall, keeps its width: it is scrolled through, not shown whole.
        '-vf', img.height > img.width * 3 ? "scale='min(900,iw)':-2" : "scale='min(1600,iw)':'min(1600,ih)':force_original_aspect_ratio=decrease",
        '-q:v', '3', out,
      ]);
    }
    const p: PreparedImage = { src: `../assets/${name}`, w: img.width, h: img.height };
    if (img.captured && /^captured\/(web|app)-/.test(img.label)) {
      p.statusBar = true;
      Object.assign(p, await edgeColors(img.path, assets, key));
      keep.add(`edge-${key}.json`);
    }
    prepared.set(n, p);
    return p;
  };

  /** A recording's frames for a device scene, extracted once per file. */
  const withClip = async (n: number, p: PreparedImage): Promise<PreparedImage> => {
    const img = byN.get(n);
    if (!img?.clip || !fs.existsSync(img.clip)) return p;
    const dir = `clip-${n}-${fileKey(img.clip)}`;
    const full = path.join(assets, dir);
    if (!fs.existsSync(path.join(full, 'f0001.jpg'))) {
      fs.mkdirSync(full, { recursive: true });
      await ffmpeg(['-i', img.clip, '-t', String(CLIP_SECONDS), '-vf', `fps=${FPS},scale=720:-2`, '-q:v', '3', path.join(full, 'f%04d.jpg')]);
    }
    const count = fs.readdirSync(full).filter((f) => f.endsWith('.jpg')).length;
    return count ? { ...p, clip: { base: `../assets/${dir}/`, count, fps: FPS } } : p;
  };

  // A blurred, darkened copy of a picture as the backdrop for device and features scenes.
  const backdrop = async (n: number | undefined): Promise<string | null> => {
    if (!n) return null;
    const img = byN.get(n);
    if (!img || !fs.existsSync(img.path)) return null;
    const out = path.join(assets, `bg-${fileKey(img.path)}.jpg`);
    if (fs.existsSync(out)) return `../assets/${path.basename(out)}`;
    await ffmpeg([
      '-i', img.path, '-frames:v', '1',
      '-vf', 'scale=1180:2100:force_original_aspect_ratio=increase,crop=1180:2100,gblur=sigma=34,eq=brightness=-0.12:saturation=1.1',
      '-q:v', '4', out,
    ]);
    return `../assets/${path.basename(out)}`;
  };

  const heroPick = plan.scenes.find((s) => s.kind === 'hero')?.images[0];
  const scenes = [];
  for (const s of plan.scenes) {
    const images: PreparedImage[] = [];
    for (const n of s.images) {
      const p = await prepare(n);
      if (p) images.push(s.kind === 'device' ? await withClip(n, p) : p);
    }
    // With a 3D world, the world is the backdrop; the blurred picture is only for flat ads.
    const bd = !plan.theme && (s.kind === 'device' || s.kind === 'features') ? await backdrop(s.images[0] ?? heroPick) : null;
    scenes.push({ ...s, images, backdrop: bd });
  }

  // Copies are keyed by file, so edits and rescans leave old ones behind. Keep what this render uses.
  const used = new Set(
    [...keep, ...[...prepared.values(), ...scenes.flatMap((s) => s.images)]
      .flatMap((p): (string | null | undefined)[] => [p.src, p.clip?.base])
      .concat(scenes.map((s) => s.backdrop))
      .filter((x): x is string => Boolean(x))
      .map((src) => src.replace('../assets/', '').replace(/\/$/, ''))],
  );
  for (const f of fs.readdirSync(assets)) {
    if (/^(img|bg|clip|edge)-/.test(f) && !used.has(f)) fs.rmSync(path.join(assets, f), { recursive: true, force: true });
  }

  // End-card floaters: pictures the ad already showed, photos before screenshots.
  const shown = [...prepared.keys()].sort(
    (a, b) => Number(byN.get(a)?.screenshot) - Number(byN.get(b)?.screenshot),
  );
  const floaters = shown.slice(0, 5).map((n) => prepared.get(n)!.src);

  let icon: string | null = null;
  if (job.profile.icon && fs.existsSync(job.profile.icon)) {
    const ext = path.extname(job.profile.icon).toLowerCase() || '.png';
    fs.copyFileSync(job.profile.icon, path.join(assets, `icon${ext}`));
    icon = `../assets/icon${ext}`;
  }

  const face = TYPE_FACES[plan.typography] ?? TYPE_FACES.modern;
  const own = job.profile.font;
  const copyFont = (from: string, name: string) => {
    const ext = path.extname(from);
    fs.copyFileSync(from, path.join(assets, 'fonts', name + ext));
    return `../assets/fonts/${name}${ext}`;
  };
  // The project's own display face wins: it is the brand. Its italic only if it has one.
  const fonts = own && fs.existsSync(own.regular)
    ? {
        display: copyFont(own.regular, 'display'),
        accent: own.italic && fs.existsSync(own.italic) ? copyFont(own.italic, 'accent') : null,
        upper: false,
      }
    : {
        display: copyFont(path.join(PATHS.fonts, face.display), 'display'),
        accent: copyFont(path.join(PATHS.fonts, face.accent), 'accent'),
        upper: face.upper,
      };

  const badges = BADGES.filter((b) => b.match.test(job.brief.availability) && fs.existsSync(path.join(PATHS.assets, 'badges', b.file))).map((b) => {
    fs.copyFileSync(path.join(PATHS.assets, 'badges', b.file), path.join(assets, b.file));
    return { src: `../assets/${b.file}`, height: b.height };
  });

  // The photographed materials (grass, wood, bark, fabric weave) of the worlds built from them.
  let textures: string | null = null;
  const texDir = path.join(PATHS.assets, 'textures');
  if ((plan.theme?.world === 'sky' || plan.theme?.world === 'table' || plan.theme?.world === 'haveli') && fs.existsSync(texDir)) {
    fs.mkdirSync(path.join(assets, 'textures'), { recursive: true });
    for (const f of fs.readdirSync(texDir).filter((n) => n.endsWith('.jpg'))) {
      const from = path.join(texDir, f);
      const to = path.join(assets, 'textures', f);
      // Copied again if the source changed; a stale copy would outlive an update.
      if (!fs.existsSync(to) || fs.statSync(to).size !== fs.statSync(from).size) fs.copyFileSync(from, to);
    }
    textures = '../assets/textures/';
  }

  return { scenes, floaters, icon, fonts, badges, textures };
}

/** What the maths world sets in 3D: its sums, and the signs that drift through it. */
const WORLD_GLYPHS = 'x0123456789²=±√+−×÷π%∞∑∫?';

/**
 * A font's outlines in the form three.js extrudes (its "typeface" JSON), for
 * the few characters a world needs. Done here because the page can't: three's
 * own TTF loader fetches its parser from a CDN, and ads are made offline.
 */
function typeface(file: string, chars: string) {
  const buf = fs.readFileSync(file);
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  const scale = 100000 / ((font.unitsPerEm || 2048) * 72);
  const n = (v: number) => Math.round(v * scale);
  const glyphs: Record<string, { ha: number; o: string }> = {};
  for (const ch of new Set(chars)) {
    const g = font.charToGlyph(ch);
    if (!g || !g.index) continue;
    const o = g.path.commands.map((c) => {
      if (c.type === 'M' || c.type === 'L') return `${c.type.toLowerCase()} ${n(c.x)} ${n(c.y)}`;
      if (c.type === 'Q') return `q ${n(c.x)} ${n(c.y)} ${n(c.x1)} ${n(c.y1)}`;
      if (c.type === 'C') return `b ${n(c.x)} ${n(c.y)} ${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)}`;
      return 'z';
    });
    glyphs[ch] = { ha: n(g.advanceWidth ?? 0), o: o.join(' ') };
  }
  return {
    glyphs,
    resolution: 1000,
    familyName: font.names.fontFamily?.en ?? 'World',
    boundingBox: { yMin: n(font.descender), yMax: n(font.ascender), xMin: 0, xMax: n(font.unitsPerEm) },
    underlineThickness: 0,
  };
}

export async function writeRenderFolder(job: AdJob, plan: AdPlan, timeline: Timeline, dir: string) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const f of TEMPLATE_FILES) fs.copyFileSync(path.join(TEMPLATE, f), path.join(dir, f));
  fs.mkdirSync(path.join(dir, 'three'), { recursive: true });
  for (const f of THREE_FILES) fs.copyFileSync(f, path.join(dir, 'three', path.basename(f)));
  for (const f of THREE_ADDONS) {
    const to = path.join(dir, 'three', 'addons', f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(THREE_PKG, 'examples', 'jsm', f), to);
  }
  if (plan.theme?.world === 'maths') {
    const face = typeface(path.join(PATHS.fonts, TYPE_FACES.modern.display), WORLD_GLYPHS);
    fs.writeFileSync(path.join(dir, 'world-font.js'), `export default ${JSON.stringify(face)};\n`);
  }
  const { scenes, floaters, icon, fonts, badges, textures } = await prepareAssets(job, plan, dir);
  const data = {
    fps: FPS,
    duration: timeline.duration,
    name: job.profile.name,
    icon,
    palette: plan.palette,
    theme: plan.theme ?? null,
    fonts,
    cta: job.brief.cta,
    availability: job.brief.availability,
    badges,
    // Named on the end card under the badges, when the brief gives one.
    website: websiteIn(job.brief.availability),
    textures,
    floaters,
    scenes: scenes.map((s, i) => ({ ...s, ...timeline.scenes[i]! })),
  };
  fs.writeFileSync(path.join(dir, 'ad-data.js'), `window.AD = ${JSON.stringify(data, null, 1)};\n`);
}

/** One browser session per job action; the page is reused for every frame. */
export async function openAd(
  dir: string,
  /** The page's size: a social ad's 1080x1920 unless a format says otherwise. */
  size: { width: number; height: number } = { width: 1080, height: 1920 },
): Promise<{ browser: Browser; page: Page }> {
  const chrome = findChrome();
  if (!chrome) throw new Error('Google Chrome is needed to render ads and was not found in /Applications.');
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: [
      '--allow-file-access-from-files', '--force-color-profile=srgb', '--hide-scrollbars', '--disable-lcd-text',
      // The 3D phone is WebGL. Without these Chrome may pick SwiftShader and draw it on the CPU.
      '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
    ],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ ...size, deviceScaleFactor: 1 });
    // A scene that builds its textures as it loads (Boaty's sea, sky and steel) can take a few minutes on this Mac.
    await page.goto('file://' + path.join(dir, 'index.html'), { waitUntil: 'load', timeout: 300_000 });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 300)));
    await page.evaluate(() => (globalThis as unknown as { AD_READY: Promise<boolean> }).AD_READY);
    if (errors.length) throw new Error(`The ad template failed: ${errors[0]}`);
    return { browser, page };
  } catch (err) {
    await browser.close();
    throw err;
  }
}

/** The page's globals, as seen from this side. The server has no DOM types. */
interface AdWindow {
  /** Returns a promise while a recording's frame is still loading. */
  render: (t: number) => Promise<unknown> | undefined;
  requestAnimationFrame: (cb: () => void) => void;
  AD_EVENTS: AdEvents;
}

const draw = (page: Page, t: number) =>
  page.evaluate(
    (time) =>
      new Promise<void>((resolve, reject) => {
        const w = globalThis as unknown as AdWindow;
        // One frame later, so the screenshot sees this state painted.
        Promise.resolve(w.render(time)).then(() => w.requestAnimationFrame(() => resolve()), reject);
      }),
    t,
  );

export function readEvents(page: Page) {
  return page.evaluate(() => (globalThis as unknown as AdWindow).AD_EVENTS);
}

/** A still from the middle of each scene, for checking the storyboard before a full render. */
export async function renderStills(
  page: Page,
  timeline: Timeline,
  kinds: string[],
  dir: string,
): Promise<string[]> {
  fs.mkdirSync(dir, { recursive: true });
  const files: string[] = [];
  for (const [i, s] of timeline.scenes.entries()) {
    const d = s.end - s.start;
    // A carousel is caught between cards most of the time; 1.65s is just after the first one settles.
    const t = s.start + (kinds[i] === 'carousel' ? Math.min(1.65, d - 0.6) : Math.min(d * 0.62, d - 0.6, 3.2));
    await draw(page, t);
    const file = path.join(dir, `scene-${i + 1}.jpg`);
    await page.screenshot({ path: file as `${string}.jpeg`, type: 'jpeg', quality: 82 });
    files.push(file);
  }
  return files;
}

/**
 * Every frame, piped straight into the encoder.
 *
 * With motion blur, each output frame is the average of `sub` frames drawn
 * across its duration — a film camera's open shutter. It is the one thing that
 * most separates rendered motion from filmed motion, and it costs `sub` times
 * the frames.
 */
export async function renderFrames(
  page: Page,
  duration: number,
  out: string,
  onProgress: (done: number, total: number) => void,
  motionBlur = false,
  startAt = 0,
): Promise<void> {
  const sub = motionBlur ? 2 : 1;
  const rate = FPS * sub;
  const total = Math.round(duration * rate);
  // Chrome's JPEGs are full-range BT.601; Reels, Shorts and TikTok expect video range BT.709, and
  // re-encode anything else on their own guess, which can wash the blacks out or crush them.
  const filters = [...(sub > 1 ? [`tmix=frames=${sub}`, `fps=${FPS}`] : []), 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709', 'format=yuv420p'];
  const ff = spawn(
    FFMPEG,
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-f', 'image2pipe', '-framerate', String(rate), '-c:v', 'mjpeg', '-i', '-',
      '-vf', filters.join(','),
      // Grain and light leaks need the bitrate; veryfast leaves the CPU to Chrome.
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-profile:v', 'high',
      '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
      '-r', String(FPS), out,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  );
  let stderr = '';
  ff.stderr.on('data', (d) => (stderr += String(d)));
  const closed = new Promise<number>((resolve) => ff.on('close', (code) => resolve(code ?? 1)));

  for (let f = 0; f < total; f++) {
    await draw(page, startAt + f / rate);
    const buf = await page.screenshot({ type: 'jpeg', quality: 94, optimizeForSpeed: true });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (f % 15 === 0) onProgress(f, total);
  }
  ff.stdin.end();
  const code = await closed;
  if (code !== 0) throw new Error(`Encoding the frames failed: ${stderr.slice(-600)}`);
}

/** The voice lines alone, when the soundtrack engine isn't installed. */
export async function mixVoiceOnly(voice: { at: number; file: string }[], duration: number, out: string) {
  const inputs = voice.flatMap((v) => ['-i', v.file]);
  const chains = voice.map((v, i) => `[${i}:a]aresample=48000,adelay=${Math.round(v.at * 1000)}:all=1[v${i}]`);
  await ffmpeg([
    ...inputs,
    '-filter_complex',
    `${chains.join(';')};${voice.map((_, i) => `[v${i}]`).join('')}amix=inputs=${voice.length}:normalize=0,apad[a]`,
    '-map', '[a]', '-t', duration.toFixed(3), '-ac', '2', out,
  ]);
}

/** Final file: picture plus sound, levelled for Reels, Shorts and TikTok. */
export async function muxAd(video: string, audio: string | null, out: string, duration: number) {
  if (!audio) {
    await ffmpeg([
      '-i', video, '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo', '-map', '0:v', '-map', '1:a',
      '-c:v', 'copy', '-c:a', 'aac', '-t', duration.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', out,
    ]);
    return;
  }
  await ffmpeg([
    '-i', video, '-i', audio, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-af', 'loudnorm=I=-14:TP=-1.5:LRA=9,aresample=48000', '-c:a', 'aac', '-b:a', '192k',
    '-t', duration.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', out,
  ]);
}
