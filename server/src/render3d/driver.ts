import fs from 'node:fs';
import path from 'node:path';
import puppeteer, { type Browser } from 'puppeteer-core';
import { ENV, PATHS, ROOT, VIDEO } from '../config.js';
import { METADATA_FREE, ffmpeg, pickEncoder, encoderArgs } from '../ffmpeg/run.js';

/**
 * Drives the WebGL renderer in headless Chrome and turns frames into clips.
 *
 * Verified on this hardware: headless Chrome reaches the GPU through
 * ANGLE/Metal rather than falling back to CPU rasterisation, so rendering is
 * sub-millisecond per frame. Screenshotting is the actual cost — roughly 60ms a
 * frame — which is why the whole job renders in one browser session instead of
 * launching per scene.
 */

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

export function findChrome(): string | null {
  return CHROME_CANDIDATES.find((p) => fs.existsSync(p)) ?? null;
}

export function isRenderer3dAvailable(): boolean {
  return Boolean(findChrome()) && fs.existsSync(path.join(ROOT, 'render3d', 'index.html'));
}

export interface Rendered3dScene {
  index: number;
  clipPath: string;
}

/**
 * What the driver actually requires of a plan.
 *
 * Stated structurally rather than as `RenderPlan` because the reels pipeline
 * passes a differently-shaped plan through this same path — it has no
 * dialogue, no visemes and no emotions. Everything beyond the shot list is
 * opaque here: it is serialised straight to the page and interpreted by
 * whichever scene module is loaded.
 */
export interface RenderablePlan {
  shots: { index: number; duration: number }[];
}

/**
 * Renders every shot in the plan and encodes one silent clip per scene.
 * `onProgress` reports completed scenes so the UI can show real movement
 * during what is otherwise a long quiet stage. `onSetup` hands back whatever
 * the scene module returned from `setup()`, which is how the reels pipeline
 * learns what tempo the renderer resolved for a dance clip.
 */
export async function render3dScenes(args: {
  plan: RenderablePlan;
  workDir: string;
  onProgress?: (sceneIndex: number, total: number) => void;
  onSetup?: (info: unknown) => void;
}): Promise<Rendered3dScene[]> {
  const { plan, workDir, onProgress, onSetup } = args;

  const chrome = findChrome();
  if (!chrome) {
    throw new Error(
      'No Chrome/Chromium found. The 3D renderer needs one of: ' + CHROME_CANDIDATES.join(', '),
    );
  }

  const framesRoot = path.join(workDir, 'frames');
  fs.rmSync(framesRoot, { recursive: true, force: true });
  fs.mkdirSync(framesRoot, { recursive: true });

  let browser: Browser | null = null;
  const results: Rendered3dScene[] = [];

  try {
    browser = await puppeteer.launch({
      executablePath: chrome,
      headless: true,
      args: [
        // Without these Chrome may pick SwiftShader and render on the CPU,
        // which is ~100x slower.
        '--use-angle=metal',
        '--ignore-gpu-blocklist',
        '--enable-gpu-rasterization',
        '--allow-file-access-from-files',
        '--hide-scrollbars',
        '--mute-audio',
      ],
    });

    const page = await browser.newPage();
    // Viewport must match the supersampled canvas, or screenshot crops it.
    await page.setViewport({
      width: VIDEO.width * ENV.superSample,
      height: VIDEO.height * ENV.superSample,
    });

    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 300)));

    await page.goto('file://' + path.join(ROOT, 'render3d', 'index.html') + `?engine=${ENV.renderEngine}&ss=${ENV.superSample}`, {
      waitUntil: 'networkidle0',
      timeout: 60_000,
    });
    await page.waitForFunction('window.__ready === true', { timeout: 30_000 });

    // String-form evaluate: the callback form would need DOM lib types in a
    // Node-targeted tsconfig just to name `window`.
    await page.evaluate(`window.__setupDone = window.Scene.setup(${JSON.stringify(plan)})`);
    // VRM setup loads avatar files, so it resolves asynchronously.
    await page.waitForFunction('window.__setupDone && window.__setupDone.then', { timeout: 30_000 });
    // Evaluating a promise resolves it, so this both waits for the avatars to
    // finish loading and returns setup's report.
    onSetup?.(await page.evaluate('window.__setupDone'));
    if (pageErrors.length) throw new Error(`Renderer failed: ${pageErrors[0]}`);

    const encoder = await pickEncoder();

    for (const shot of plan.shots) {
      const sceneDir = path.join(framesRoot, String(shot.index));
      fs.mkdirSync(sceneDir, { recursive: true });

      const frameCount = Math.max(Math.round(shot.duration * VIDEO.fps), 2);

      for (let f = 0; f < frameCount; f++) {
        const t = f / VIDEO.fps;
        await page.evaluate(`window.Scene.renderFrame(${shot.index},${t})`);
        // JPEG at high quality: PNG is ~4x slower to encode here and the frames
        // are an intermediate that gets re-compressed anyway.
        // Near-lossless: these frames are downscaled and re-encoded, so
        // compression artifacts here would be baked in before that happens.
        const buf = await page.screenshot({ type: 'jpeg', quality: 98, optimizeForSpeed: true });
        fs.writeFileSync(path.join(sceneDir, `f${String(f).padStart(5, '0')}.jpg`), buf);
      }

      const clipPath = path.join(
        workDir,
        'clips',
        `scene-${String(shot.index + 1).padStart(2, '0')}.normalized.mp4`,
      );
      fs.mkdirSync(path.dirname(clipPath), { recursive: true });

      await ffmpeg([
        '-framerate', String(VIDEO.fps),
        '-i', path.join(sceneDir, 'f%05d.jpg'),
        // Downscale from the supersampled frames with lanczos — this is where
        // the anti-aliasing actually happens.
        '-vf', `scale=${VIDEO.width}:${VIDEO.height}:flags=lanczos,format=yuv420p`,
        ...encoderArgs(encoder),
        '-r', String(VIDEO.fps),
        ...METADATA_FREE,
        clipPath,
      ]);

      // Frames are large and only needed until the clip exists.
      fs.rmSync(sceneDir, { recursive: true, force: true });

      results.push({ index: shot.index, clipPath });
      onProgress?.(shot.index, plan.shots.length);
    }

    if (pageErrors.length) throw new Error(`Renderer error: ${pageErrors[0]}`);
  } finally {
    await browser?.close();
    fs.rmSync(framesRoot, { recursive: true, force: true });
  }

  return results;
}

/** Renders a single still of a character — used for cast previews. */
export async function renderCharacterPreview(
  seed: number,
  destPath: string,
  kind: string = 'creature',
): Promise<string> {
  const chrome = findChrome();
  if (!chrome) throw new Error('No Chrome/Chromium found for the 3D preview.');

  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files'],
  });

  try {
    const page = await browser.newPage();
    // Must match the renderer's canvas size. A smaller viewport doesn't scale
    // the canvas down — screenshot just crops the top-left corner of it.
    await page.setViewport({ width: VIDEO.width, height: VIDEO.height });
    await page.goto('file://' + path.join(ROOT, 'render3d', 'index.html') + `?engine=${ENV.renderEngine}&ss=${ENV.superSample}`, {
      waitUntil: 'networkidle0',
      timeout: 60_000,
    });
    await page.waitForFunction('window.__ready === true', { timeout: 30_000 });

    const previewPlan = {
      set: 'meadow',
      cast: [{ id: 'preview', seed, kind }],
      shots: [{ index: 0, speakerId: 'preview', type: 'full', duration: 1, cues: [] }],
    };
    await page.evaluate(`window.__setupDone = window.Scene.setup(${JSON.stringify(previewPlan)})`);
    await page.evaluate('window.__setupDone');
    await page.evaluate('window.Scene.renderFrame(0,0.4)');

    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    fs.writeFileSync(destPath, await page.screenshot({ type: 'png' }));
    return destPath;
  } finally {
    await browser.close();
  }
}

export { PATHS };
