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
 *   npx tsx ../shorts/kit/make.ts tomatina --tempo 1.08          speeds the recorded voice up (pitch kept), captions with it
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
  'geometries/RoundedBoxGeometry.js', 'geometries/DecalGeometry.js', 'utils/BufferGeometryUtils.js',
  'postprocessing/GTAOPass.js', 'shaders/GTAOShader.js', 'shaders/PoissonDenoiseShader.js', 'math/SimplexNoise.js',
  'objects/Sky.js', 'objects/MarchingCubes.js',
  // Real water (death-ray pool): Water2 reflects and refracts through these two.
  'objects/Water2.js', 'objects/Reflector.js', 'objects/Refractor.js',
];
const VENV_PY = path.join(PATHS.vendor, 'marketing-venv', 'bin', 'python');
// The channel's narrator (voice_turbo.py) runs in its own environment, beside the Chatterbox Turbo model.
const VOICE_PY = path.join(PATHS.vendor, 'voice-venv', 'bin', 'python');
const TURBO = path.join(PATHS.vendor, 'chatterbox-turbo');
const KOKORO = path.join(PATHS.vendor, 'kokoro');
const EMOJI = path.join(PATHS.vendor, 'fonts', 'NotoColorEmoji.ttf');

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
  // The Short's code, and any pictures it shows (real app screens, logos): .png / .jpg beside its scene.js.
  for (const f of fs.readdirSync(SOURCE).filter((n) => /\.(js|png|jpg)$/.test(n))) fs.copyFileSync(path.join(SOURCE, f), path.join(dir, f));
  // hexavo.js and its logo: the HEXAVO account's own end card and labels (shorts/HEXAVO_FORMAT.md).
  for (const f of ['index.html', 'stage.js', 'narration.js', 'mascot.js', 'follow.js', 'hook.js', 'real.js', 'hexavo.js', 'hexavo-logo.png']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  if (!fs.existsSync(EMOJI)) throw new Error(`No ${EMOJI}: run npm run setup:marketing for the open-licence emoji font`);
  fs.copyFileSync(EMOJI, path.join(dir, 'NotoColorEmoji.ttf'));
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
function python(script: string, input: unknown, interpreter = VENV_PY): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(interpreter, [script], { stdio: ['pipe', 'pipe', 'pipe'] });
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
  // `warm` low-passes the synth pad, whose raw sawtooth chords buzzed under the voice (Roshan, 23 Oct 2026).
  music?: { mood: string; seed?: number; level?: number; warm?: boolean; scenes: { start: number; end: number; kind: string }[]; drops?: number[] };
}

/** The soundtrack: the scene's sounds, with its narration and its music if it has them. */
async function runSound(scored: Scored, out: string) {
  // A Short with its own audio.py (the comedy-art Shorts: a score played note by note) makes its sound there.
  const custom = path.join(SOURCE, 'audio.py');
  if (fs.existsSync(custom)) {
    const job = { out, duration: scored.duration, events: scored.events };
    fs.writeFileSync(path.join(OUT, 'audio-job.json'), JSON.stringify(job));
    const report = await python(custom, job);
    if (report.trim()) console.log(report.trim());
    return;
  }
  const { voice = [], music, ...rest } = scored;
  let bed: string | undefined;
  if (music) {
    bed = path.join(OUT, 'bed.wav');
    await python(path.join(ROOT, 'server', 'scripts', 'ad-music.py'), { out: bed, duration: scored.duration, mood: music.mood, seed: music.seed, warm: music.warm ?? false, scenes: music.scenes, voice: [], events: { drops: music.drops ?? [] } });
  }
  // A scene may ask for its music louder or softer than usual (music.level, 1 = the usual 18dB under the voice).
  const report = await python(path.join(HERE, 'sound.py'), { out, ...rest, bed, musicLevel: music?.level ?? 1, voice: voice.map((v) => ({ t: v.t, file: path.join(SOURCE, 'voice', `line-${v.line + 1}.wav`) })) });
  if (report.trim()) console.log(report.trim());
  if (bed) fs.rmSync(bed, { force: true });
}

/** Has Kokoro read script.js, and writes down when each caption is spoken. */
async function readScript() {
  const { SPEAKER, LINES, said } = (await import(pathToFileURL(path.join(SOURCE, 'script.js')).href)) as { SPEAKER: { voice?: string; speed?: number; engine?: string; ref?: string }; LINES: string[][]; said: (caption: string) => string };
  const dir = path.join(SOURCE, 'voice');
  const only = flag('--only');
  const previous = only ? ((await import(pathToFileURL(path.join(SOURCE, 'voice.js')).href)) as { VOICE: unknown[] }).VOICE : undefined;
  if (!only) fs.rmSync(dir, { recursive: true, force: true });
  const kokoro = { model: path.join(KOKORO, 'kokoro-v1.0.int8.onnx'), voices: path.join(KOKORO, 'voices-v1.0.bin'), espeak: path.join(KOKORO, 'espeak-ng-data') };
  // engine 'turbo' is the channel's narrator: one voice for every Short (kit/narrator.wav), with laughs and sighs;
  // `ref` names another reference clip in kit/ to speak in instead (narrator-lively.wav, from 1 Nov 2026).
  const { lines } = JSON.parse(SPEAKER.engine === 'turbo'
    ? await python(path.join(HERE, 'voice_turbo.py'), {
      model: TURBO, ref: path.join(HERE, SPEAKER.ref ?? 'narrator.wav'), whisper: path.join(PATHS.vendor, 'whisper'), kokoro, dir, lines: LINES.map((line) => line.map(said)),
      // `--only 3,7` reads just those lines again, keeping the rest as they are.
      only: flag('--only')?.split(',').map(Number), existing: only ? previous : undefined,
    }, VOICE_PY)
    : await python(path.join(HERE, 'voice.py'), { ...kokoro, ...SPEAKER, dir, lines: LINES.map((line) => line.map(said)) }),
  ) as { lines: { duration: number; captions: [number, number][] }[] };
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

/** Quickens the recorded voice by `factor` (ffmpeg's atempo keeps the pitch) and moves every caption time with it. */
async function retime(factor: number) {
  const dir = path.join(SOURCE, 'voice');
  const file = path.join(SOURCE, 'voice.js');
  const { VOICE } = (await import(pathToFileURL(file).href)) as { VOICE: { duration: number; captions: [number, number][] }[] };
  for (let n = 1; n <= VOICE.length; n++) {
    const wav = path.join(dir, `line-${n}.wav`), tmp = path.join(dir, `line-${n}.tmp.wav`);
    await ffmpeg(['-i', wav, '-af', `atempo=${factor}`, tmp]);
    fs.renameSync(tmp, wav);
  }
  const lines = VOICE.map((l) => ({ duration: +(l.duration / factor).toFixed(3), captions: l.captions.map(([a, b]) => [+(a / factor).toFixed(3), +(b / factor).toFixed(3)]) }));
  const text = fs.readFileSync(file, 'utf8');
  fs.writeFileSync(file, text.replace(/export const VOICE = [\s\S]*;\n$/, `export const VOICE = ${JSON.stringify(lines, null, 1)};\n`).replace(/^\/\/ Written by[^\n]*/, (m) => `${m.replace(/ from script\.js.*/, '')} from script.js, then sped up ${factor}x with --tempo:`));
  console.log(`Voice ${factor}x: ${VOICE.reduce((s, l) => s + l.duration, 0).toFixed(2)}s -> ${lines.reduce((s, l) => s + l.duration, 0).toFixed(2)}s spoken`);
}

if (flag('--tempo')) {
  await retime(Number(flag('--tempo')));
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
  // Any emoji on the page set in a face that doesn't fall back to Noto would be drawn with the system's emoji.
  const strays = await page.evaluate(() => [...document.querySelectorAll('#over *')]
    .filter((e) => /\p{Extended_Pictographic}/u.test([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('')) && !getComputedStyle(e).fontFamily.includes('Noto Color Emoji'))
    .map((e) => e.textContent!.slice(0, 40)));
  if (strays.length) console.warn(`Emoji not in Noto Color Emoji (add it to the font stack): ${strays.join(' | ')}`);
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
    const progress = (done: number, total: number) => {
      const pct = Math.floor((done / total) * 4) * 25;
      if (pct !== last) console.log(`  frames: ${pct}% (${Math.round((Date.now() - started) / 1000)}s)`);
      last = pct;
    };
    // `--part 6,12` draws only those seconds, to OUT/part-6.mp4, in a browser of its own (a long run in one page can lose its
    // graphics context and go blank); `--assemble` joins the parts and carries on to the sound and the final encode.
    const partFlag = flag('--part');
    if (partFlag) {
      const [from, to] = partFlag.split(',').map(Number) as [number, number];
      await renderFrames(page, Math.min(to, scored.duration) - from, path.join(OUT, `part-${from}.mp4`), progress, false, from);
      console.log(`Part ${from}-${to} done in ${Math.round((Date.now() - started) / 1000)}s`);
      await browser.close();
      process.exit(0);
    }
    if (args.includes('--assemble')) {
      const parts = fs.readdirSync(OUT).filter((n) => /^part-\d+(\.\d+)?\.mp4$/.test(n)).sort((x, y) => parseFloat(x.slice(5)) - parseFloat(y.slice(5)));
      fs.writeFileSync(path.join(OUT, 'parts.txt'), parts.map((n) => `file '${path.join(OUT, n)}'`).join('\n'));
      await ffmpeg(['-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'parts.txt'), '-c', 'copy', video]);
      console.log(`Joined ${parts.length} parts`);
    } else await renderFrames(page, scored.duration, video, progress);
    await runSound(scored, sound);
    // The frames arrive as JPEGs, which are full-range colour, and x264 keeps that (yuvj420p). Phones and the
    // platforms' re-encoders expect video range, and some show full range washed out or crushed; so the picture
    // is converted to video range and tagged BT.709 here, once, at high quality.
    await ffmpeg([
      '-i', video, '-i', sound, '-map', '0:v', '-map', '1:a',
      // setparams as well as the flags below: without it the encoder takes the frames' unset primaries and transfer
      // over the flags, and writes "unspecified" for both.
      '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p,setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
      // Capped at 10.5 Mbps, inside what the platforms recommend for 1080p: film grain would otherwise make the file
      // several times larger, for an upload the apps re-compress anyway; and a 70 s Short stays under Instagram's 100 MB.
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-maxrate', '10.5M', '-bufsize', '21M', '-profile:v', 'high', '-level:v', '4.1',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
      '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
      '-t', scored.duration.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', final,
    ]);
    // The cover the apps are given to show: the headline frame, or the moment the scene's info names as `cover`.
    const info = (await page.evaluate(() => (globalThis as unknown as SceneWindow).AD_INFO)) as { cover?: number } | null;
    await ffmpeg(['-ss', String(info?.cover ?? 0), '-i', final, '-frames:v', '1', '-q:v', '2', path.join(OUT, `${name}-cover.jpg`)]);
    fs.rmSync(video, { force: true });
    fs.rmSync(sound, { force: true });
    for (const n of fs.readdirSync(OUT).filter((x) => /^part-.*\.mp4$|^parts\.txt$/.test(x))) fs.rmSync(path.join(OUT, n), { force: true });
    fs.rmSync(dir, { recursive: true, force: true });
    console.log(`\nShort: ${final}\n  ${scored.duration}s, made in ${Math.round((Date.now() - started) / 1000)}s`);
  }
} finally {
  await browser.close();
}
process.exit(0);
