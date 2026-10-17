import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Page } from 'puppeteer-core';
import { PATHS, ROOT } from '../../server/src/config.js';
import { METADATA_FREE, ffmpeg } from '../../server/src/ffmpeg/run.js';
import { openAd, renderFrames } from '../../server/src/marketing/render.js';

/**
 * Makes one of the Shorts in shorts/<name>/ with the Marketing renderer.
 * Run from server/:
 *
 *   npx tsx ../shorts/kit/make.ts dice-stairs                    the finished Short
 *   npx tsx ../shorts/kit/make.ts dice-stairs --stills 1.2,6.5   those moments only, on one sheet
 *   npx tsx ../shorts/kit/make.ts dice-stairs --info             what the scene reports about itself
 *   npx tsx ../shorts/kit/make.ts dice-stairs --sound            the soundtrack alone, to check before rendering
 *   npx tsx ../shorts/kit/make.ts key-lock --voice               reads a narrated Short's script.js aloud
 *   npx tsx ../shorts/kit/make.ts dagen-h --publish [--private]  posts the finished Short (see publish.ts)
 *
 * Lands in output/shorts/<name>/. The picture is that folder's scene.js on
 * kit/index.html, drawn a frame at a time in headless Chrome; the sound is
 * kit/sound.py, made from the moments the scene reports, so every hit is
 * heard on the frame it is seen.
 *
 * A narrated Short has a script.js beside its scene. `--voice` has Kokoro read
 * it into shorts/<name>/voice/ and writes voice.js, which says when each
 * caption is spoken: the scene imports that and times itself by it, so the
 * voice is read once and the picture is cut to it. Such a scene hands `finish`
 * the lines it speaks and, if it wants one, the music to put under them, which
 * is written by the ad studio's server/scripts/ad-music.py.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATE = path.join(ROOT, 'server', 'src', 'marketing', 'template');
const MODULES = path.join(ROOT, 'node_modules');
const ADDONS = [
  'postprocessing/EffectComposer.js', 'postprocessing/Pass.js', 'postprocessing/MaskPass.js', 'postprocessing/ShaderPass.js',
  'postprocessing/RenderPass.js', 'postprocessing/BokehPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js',
  'shaders/CopyShader.js', 'shaders/BokehShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js',
  'geometries/RoundedBoxGeometry.js', 'utils/BufferGeometryUtils.js',
  'postprocessing/GTAOPass.js', 'shaders/GTAOShader.js', 'shaders/PoissonDenoiseShader.js', 'math/SimplexNoise.js',
];
const VENV_PY = path.join(PATHS.vendor, 'marketing-venv', 'bin', 'python');
const KOKORO = path.join(PATHS.vendor, 'kokoro');

const args = process.argv.slice(2);
const name = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--stills');
const flag = (f: string) => (args.includes(f) ? args[args.indexOf(f) + 1] : undefined);
const SOURCE = path.resolve(HERE, '..', name ?? '');
// The voice is read before there is a picture to cut to it, so `--voice` asks only for the script.
if (!name || !fs.existsSync(path.join(SOURCE, args.includes('--voice') ? 'script.js' : 'scene.js'))) {
  console.error('Usage: npx tsx ../shorts/kit/make.ts <name> [--stills 1,2.5] [--info] [--sound] [--voice]   (shorts/<name>/scene.js must exist; script.js for --voice)');
  process.exit(1);
}
const OUT = path.join(PATHS.output, 'shorts', name);

/** The page and everything it loads, side by side: Chrome reads it from disk. */
function writeRenderFolder(dir: string) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'three'), { recursive: true });
  for (const f of fs.readdirSync(SOURCE).filter((n) => n.endsWith('.js'))) fs.copyFileSync(path.join(SOURCE, f), path.join(dir, f));
  for (const f of ['index.html', 'stage.js', 'narration.js', 'mascot.js', 'follow.js']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  fs.copyFileSync(path.join(TEMPLATE, 'common3d.js'), path.join(dir, 'common3d.js'));
  fs.copyFileSync(path.join(MODULES, 'cannon-es', 'dist', 'cannon-es.js'), path.join(dir, 'cannon-es.js'));
  for (const f of ['three.module.js', 'three.core.js']) fs.copyFileSync(path.join(MODULES, 'three', 'build', f), path.join(dir, 'three', f));
  for (const f of ADDONS) {
    const to = path.join(dir, 'three', 'addons', f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(MODULES, 'three', 'examples', 'jsm', f), to);
  }
}

interface SceneWindow {
  render: (t: number) => unknown;
  requestAnimationFrame: (cb: () => void) => void;
  AD_EVENTS: Scored;
  AD_INFO: unknown;
}

const draw = (page: Page, t: number) =>
  page.evaluate(
    (time) =>
      new Promise<void>((resolve) => {
        const w = globalThis as unknown as SceneWindow;
        w.render(time);
        w.requestAnimationFrame(() => resolve());
      }),
    t,
  );

/** Chosen moments on one sheet, to look at before spending minutes on every frame. */
async function stills(page: Page, times: number[]) {
  const dir = path.join(OUT, 'stills');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  for (const [i, t] of times.entries()) {
    await draw(page, t);
    await page.screenshot({ path: path.join(dir, `s-${String(i + 1).padStart(2, '0')}.jpg`) as `${string}.jpeg`, type: 'jpeg', quality: 88 });
  }
  const cols = Math.min(times.length, 5);
  const sheet = path.join(dir, 'sheet.jpg');
  await ffmpeg(['-start_number', '1', '-i', path.join(dir, 's-%02d.jpg'), '-vf', `scale=432:768,tile=${cols}x${Math.ceil(times.length / cols)}`, '-frames:v', '1', '-q:v', '3', sheet]);
  console.log(`Stills: ${sheet}`);
}

/** Runs one of the Python scripts on `input`, and returns what it prints. */
function python(script: string, input: unknown): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(VENV_PY, [script], { stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', (d) => (stdout += String(d)));
    child.stderr.on('data', (d) => { stderr += String(d); process.stderr.write(d); });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve(stdout) : reject(new Error(`${path.basename(script)} failed:\n${stderr.slice(-1500)}`))));
    child.stdin.end(JSON.stringify(input));
  });
}

interface Scored {
  duration: number;
  events: unknown[];
  loop?: boolean;
  /** Lines of the narration, by their place in script.js, and when each starts. */
  voice?: { t: number; line: number }[];
  /** Music under the narration: a mood of ad-music.py, the stretches it is arranged over, and where its beat comes in. */
  music?: { mood: string; seed?: number; scenes: { start: number; end: number; kind: string }[]; drops?: number[] };
}

/** The soundtrack: the scene's sounds, with its narration and its music if it has them. */
async function runSound(scored: Scored, out: string) {
  const { voice = [], music, ...rest } = scored;
  let bed: string | undefined;
  if (music) {
    bed = path.join(OUT, 'bed.wav');
    await python(path.join(ROOT, 'server', 'scripts', 'ad-music.py'), { out: bed, duration: scored.duration, mood: music.mood, seed: music.seed, scenes: music.scenes, voice: [], events: { drops: music.drops ?? [] } });
  }
  const report = await python(path.join(HERE, 'sound.py'), { out, ...rest, bed, voice: voice.map((v) => ({ t: v.t, file: path.join(SOURCE, 'voice', `line-${v.line + 1}.wav`) })) });
  if (report.trim()) console.log(report.trim());
  if (bed) fs.rmSync(bed, { force: true });
}

/** Has Kokoro read script.js, and writes down when each caption is spoken. */
async function readScript() {
  const { SPEAKER, LINES, said } = (await import(pathToFileURL(path.join(SOURCE, 'script.js')).href)) as { SPEAKER: { voice: string; speed: number }; LINES: string[][]; said: (caption: string) => string };
  const dir = path.join(SOURCE, 'voice');
  fs.rmSync(dir, { recursive: true, force: true });
  const { lines } = JSON.parse(await python(path.join(HERE, 'voice.py'), {
    model: path.join(KOKORO, 'kokoro-v1.0.int8.onnx'), voices: path.join(KOKORO, 'voices-v1.0.bin'), espeak: path.join(KOKORO, 'espeak-ng-data'),
    ...SPEAKER, dir, lines: LINES.map((line) => line.map(said)),
  })) as { lines: { duration: number; captions: [number, number][] }[] };
  fs.writeFileSync(path.join(SOURCE, 'voice.js'), [
    `// Written by \`make.ts ${name} --voice\` from script.js: how long each line of voice/ runs, and the seconds, from the`,
    '// start of its line, between which each of its captions is spoken. Not to be edited: run that again instead.',
    `export const VOICE = ${JSON.stringify(lines, null, 1)};`, '',
  ].join('\n'));
  lines.forEach((l, i) => console.log(`${String(i + 1).padStart(2)}  ${l.duration.toFixed(2)}s  ${LINES[i]!.map((c, k) => `${said(c)} [${l.captions[k]![0].toFixed(2)}]`).join('  ')}`));
  console.log(`Voice: ${dir}\n  ${lines.reduce((sum, l) => sum + l.duration, 0).toFixed(2)}s spoken`);
}

if (args.includes('--voice')) {
  await readScript();
  process.exit(0);
}

if (args.includes('--publish')) {
  const { publish } = await import('./publish.js');
  await publish(name, args).then(() => process.exit(0), (e: Error) => (console.error(e.message), process.exit(1)));
}

fs.mkdirSync(OUT, { recursive: true });
const dir = path.join(OUT, 'render');
writeRenderFolder(dir);
const { browser, page } = await openAd(dir);
try {
  const scored = await page.evaluate(() => (globalThis as unknown as SceneWindow).AD_EVENTS);
  if (!scored) {
    const why = await page.evaluate(() => (globalThis as unknown as { SCENE_ERROR?: string }).SCENE_ERROR);
    throw new Error(`shorts/${name}/scene.js did not load: ${why ?? 'no error was reported; open the render folder with ?t=0 to look'}`);
  }
  const at = flag('--stills');
  if (args.includes('--info')) {
    console.log(JSON.stringify(await page.evaluate(() => (globalThis as unknown as SceneWindow).AD_INFO), null, 1));
    console.log(`${scored.duration}s, ${scored.events.length} sounds`);
  }
  if (args.includes('--sound')) {
    await runSound(scored, path.join(OUT, 'sound-check.wav'));
    console.log(`Sound: ${path.join(OUT, 'sound-check.wav')}`);
  }
  if (at) {
    await stills(page, at.split(',').map(Number));
  } else if (!args.includes('--info') && !args.includes('--sound')) {
    const video = path.join(OUT, 'video.mp4');
    const sound = path.join(OUT, 'sound.wav');
    const final = path.join(OUT, `${name}.mp4`);
    const started = Date.now();
    let last = -1;
    await renderFrames(page, scored.duration, video, (done, total) => {
      const pct = Math.floor((done / total) * 4) * 25;
      if (pct !== last) console.log(`  frames: ${pct}% (${Math.round((Date.now() - started) / 1000)}s)`);
      last = pct;
    });
    await runSound(scored, sound);
    // The frames arrive as JPEGs, which are full-range colour, and x264 keeps that (yuvj420p). Phones and the
    // platforms' re-encoders expect video range, and some show full range washed out or crushed; so the picture
    // is converted to video range and tagged BT.709 here, once, at high quality.
    await ffmpeg([
      '-i', video, '-i', sound, '-map', '0:v', '-map', '1:a',
      // setparams as well as the flags below: without it the encoder takes the frames' unset primaries and transfer
      // over the flags, and writes "unspecified" for both.
      '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
      // Capped at 12 Mbps, what the platforms recommend for 1080p: film grain would otherwise make the file several
      // times larger, for an upload the apps re-compress anyway.
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-maxrate', '12M', '-bufsize', '24M', '-profile:v', 'high', '-level:v', '4.1',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
      '-t', scored.duration.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', final,
    ]);
    fs.rmSync(video, { force: true });
    fs.rmSync(sound, { force: true });
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`\nShort: ${final}\n  ${scored.duration}s, made in ${Math.round((Date.now() - started) / 1000)}s`);
  }
} finally {
  await browser.close();
}
process.exit(0);
