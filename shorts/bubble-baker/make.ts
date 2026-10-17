import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import type { Page } from 'puppeteer-core';
import { PATHS, ROOT } from '../../server/src/config.js';
import { METADATA_FREE, ffmpeg } from '../../server/src/ffmpeg/run.js';
import { openAd, readEvents, renderFrames } from '../../server/src/marketing/render.js';

/**
 * Makes the BubbleBaker donut-tower Short with the Marketing renderer.
 *
 *   npx tsx shorts/bubble-baker/make.ts                    the finished Short
 *   npx tsx shorts/bubble-baker/make.ts --stills 1.2,6.5   those moments only, as a contact sheet
 *   npx tsx shorts/bubble-baker/make.ts --loops 2          the loop played twice
 *
 * Lands in output/bubble-baker/donut-tower/. The picture is scene.js drawn a
 * frame at a time in headless Chrome; the sound is sound.py, made from the
 * moments the scene reports, so every pop is heard on the frame it is seen.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(PATHS.output, 'bubble-baker', 'donut-tower');
const TEMPLATE = path.join(ROOT, 'server', 'src', 'marketing', 'template');
const THREE_PKG = path.join(ROOT, 'node_modules', 'three');
const ADDONS = [
  'postprocessing/EffectComposer.js', 'postprocessing/Pass.js', 'postprocessing/MaskPass.js', 'postprocessing/ShaderPass.js',
  'postprocessing/RenderPass.js', 'postprocessing/BokehPass.js', 'postprocessing/UnrealBloomPass.js', 'postprocessing/OutputPass.js',
  'shaders/CopyShader.js', 'shaders/BokehShader.js', 'shaders/LuminosityHighPassShader.js', 'shaders/OutputShader.js',
];
const VENV_PY = path.join(PATHS.vendor, 'marketing-venv', 'bin', 'python');

const args = process.argv.slice(2);
const flag = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

/** The page and everything it loads, side by side: Chrome reads it from disk. */
function writeRenderFolder(dir: string) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(path.join(dir, 'three'), { recursive: true });
  for (const f of ['index.html', 'scene.js']) fs.copyFileSync(path.join(HERE, f), path.join(dir, f));
  fs.copyFileSync(path.join(TEMPLATE, 'common3d.js'), path.join(dir, 'common3d.js'));
  for (const f of ['three.module.js', 'three.core.js']) fs.copyFileSync(path.join(THREE_PKG, 'build', f), path.join(dir, 'three', f));
  for (const f of ADDONS) {
    const to = path.join(dir, 'three', 'addons', f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(THREE_PKG, 'examples', 'jsm', f), to);
  }
}

interface SceneWindow {
  render: (t: number) => unknown;
  requestAnimationFrame: (cb: () => void) => void;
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

function runSound(input: unknown): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(VENV_PY, [path.join(HERE, 'sound.py')], { stdio: ['pipe', 'inherit', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => (stderr += String(d)));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`sound.py failed:\n${stderr.slice(-1500)}`))));
    child.stdin.end(JSON.stringify(input));
  });
}

fs.mkdirSync(OUT, { recursive: true });
const dir = path.join(OUT, 'render');
writeRenderFolder(dir);
const { browser, page } = await openAd(dir);
try {
  const events = (await readEvents(page)) as unknown as { duration: number };
  const at = flag('--stills');
  if (at) {
    await stills(page, at.split(',').map(Number));
  } else {
    const loops = Number(flag('--loops') ?? 1);
    const duration = events.duration * loops;
    const video = path.join(OUT, 'video.mp4');
    const sound = path.join(OUT, 'sound.wav');
    const final = path.join(OUT, 'bubblebaker-donut-tower.mp4');
    const started = Date.now();
    let last = -1;
    await renderFrames(page, duration, video, (done, total) => {
      const pct = Math.floor((done / total) * 10) * 10;
      if (pct !== last) console.log(`  frames: ${pct}% (${Math.round((Date.now() - started) / 1000)}s)`);
      last = pct;
    });
    await runSound({ out: sound, loops, events });
    await ffmpeg([
      '-i', video, '-i', sound, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000',
      '-t', duration.toFixed(3), ...METADATA_FREE, '-movflags', '+faststart', final,
    ]);
    fs.rmSync(video, { force: true });
    console.log(`\nShort: ${final}\n  ${duration}s, made in ${Math.round((Date.now() - started) / 1000)}s`);
  }
} finally {
  await browser.close();
}
process.exit(0);
