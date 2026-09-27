import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import puppeteer, { type Page } from 'puppeteer-core';
import { FFMPEG, ffmpeg, probeDuration } from '../ffmpeg/run.js';
import { findChrome } from './chrome.js';
import { imageSize } from './scan.js';
import { adPath, loadAd, saveAd } from './store.js';
import type { AdImage, AdJob } from '../types.js';

/**
 * Pictures of the product taken by the Marketing tab itself, for projects
 * that ship without screenshots.
 *
 * Everything lands in the ad's own `captures/` folder — the project is run,
 * never edited. The ways in, from least to most setup:
 *   - a URL (a live site, or a dev server that is already running);
 *   - the project's own web build, or its `dev` script, started for the capture;
 *   - a Flutter app built for the web into the ad folder;
 *   - the iOS Simulator or an Android device, while you tap through the app;
 *   - files dropped into the tab.
 */

const RECORDING_MAX_SECONDS = 20;
const VIDEO_EXT = new Set(['.mp4', '.mov', '.m4v', '.webm']);
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);

/**
 * The part of an iPhone 15 Pro Max screen an app actually gets, in points:
 * 932 tall, less the status bar (59) and the home-indicator strip (34). The
 * ad's phone draws those two itself, so a capture of the whole 932 had to be
 * cropped to fit and lost the app's own tab bar off the bottom.
 */
const PHONE = { width: 430, height: 932 - 59 - 34 };
const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

const capturesDir = (id: string) => adPath(id, 'captures');

function run(cmd: string, args: string[], opts: { cwd?: string; timeout?: number } = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024, timeout: opts.timeout ?? 60_000, cwd: opts.cwd }, (err, stdout, stderr) =>
      err ? reject(new Error(`${path.basename(cmd)} ${args[0] ?? ''} failed: ${String(stderr || err.message).slice(-600)}`)) : resolve(String(stdout)),
    );
  });
}

const slug = (s: string) =>
  s.toLowerCase().replace(/^https?:\/\/[^/]+/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'home';

/** A file name in the captures folder that isn't taken yet. */
function freshName(id: string, base: string, ext: string): string {
  const dir = capturesDir(id);
  fs.mkdirSync(dir, { recursive: true });
  let name = `${base}${ext}`;
  for (let i = 2; fs.existsSync(path.join(dir, name)); i++) name = `${base}-${i}${ext}`;
  return path.join(dir, name);
}

/* ------------------------------------------------------ adding to an ad --- */

interface Captured {
  file: string;
  clip?: string;
  seconds?: number;
}

/**
 * Appends captures to the ad's pictures under fresh numbers. The job is read
 * again here rather than passed in: a capture takes long enough for the brief
 * to have been edited meanwhile, and saving a stale copy would undo that.
 */
function addCaptures(id: string, items: Captured[]): AdJob {
  const job = loadAd(id);
  if (!job) throw new Error('Ad not found.');
  let next = job.profile.images.reduce((m, i) => Math.max(m, i.n), 0) + 1;
  for (const item of items) {
    const size = imageSize(item.file);
    if (!size) continue;
    const ratio = size.height / size.width;
    job.profile.images.push({
      n: next++,
      path: item.file,
      label: `captured/${path.basename(item.clip ?? item.file)}`,
      width: size.width,
      height: size.height,
      bytes: fs.statSync(item.file).size,
      screenshot: ratio > 1.4,
      captured: true,
      ...(item.clip ? { clip: item.clip, seconds: item.seconds } : {}),
    });
  }
  return saveAd(job);
}

/** Removes a captured picture and its files, and every reference to its number. */
export function removeCapture(id: string, n: number): AdJob {
  const job = loadAd(id);
  if (!job) throw new Error('Ad not found.');
  const img = job.profile.images.find((i) => i.n === n);
  if (!img?.captured) throw new Error('Only captured or uploaded pictures can be deleted here.');
  const dir = capturesDir(id) + path.sep;
  for (const f of [img.path, img.clip]) if (f?.startsWith(dir)) fs.rmSync(f, { force: true });
  job.profile.images = job.profile.images.filter((i) => i.n !== n);
  job.brief.excluded = job.brief.excluded.filter((x) => x !== n);
  for (const s of job.plan?.scenes ?? []) s.images = s.images.filter((x) => x !== n);
  return saveAd(job);
}

/* ------------------------------------------------------------ recordings --- */

/**
 * Any recording becomes an H.264 MP4 at 30fps, no taller than it needs to be
 * for a phone screen in a 1080x1920 ad, plus a poster frame for the grid.
 */
async function normaliseRecording(input: string, out: string): Promise<Captured> {
  await ffmpeg([
    '-i', input, '-t', String(RECORDING_MAX_SECONDS), '-an',
    '-vf', "fps=30,scale='if(lt(iw,ih),min(720,iw),-2)':'if(lt(iw,ih),-2,min(720,ih))',pad=ceil(iw/2)*2:ceil(ih/2)*2",
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out,
  ]);
  const seconds = await probeDuration(out);
  if (!(seconds > 0.3)) throw new Error('That recording is empty.');
  const poster = out.replace(/\.mp4$/, '.jpg');
  // Not the very first frame: recordings tend to open on a tap or a blank screen.
  await ffmpeg(['-ss', Math.min(1, seconds / 3).toFixed(2), '-i', out, '-frames:v', '1', '-q:v', '2', poster]);
  return { file: poster, clip: out, seconds: Math.round(seconds * 10) / 10 };
}

/* -------------------------------------------------------------- uploads --- */

/** Screenshots and screen recordings dropped into the tab. */
export async function importUploads(id: string, files: { path: string; originalname: string }[]): Promise<AdJob> {
  const items: Captured[] = [];
  const skipped: string[] = [];
  for (const f of files) {
    const ext = path.extname(f.originalname).toLowerCase();
    const base = `upload-${slug(path.basename(f.originalname, ext))}`;
    try {
      if (IMAGE_EXT.has(ext)) {
        const dest = freshName(id, base, ext === '.jpeg' ? '.jpg' : ext);
        fs.copyFileSync(f.path, dest);
        if (!imageSize(dest)) {
          fs.rmSync(dest, { force: true });
          throw new Error('not a readable picture');
        }
        items.push({ file: dest });
      } else if (VIDEO_EXT.has(ext)) {
        items.push(await normaliseRecording(f.path, freshName(id, base, '.mp4')));
      } else {
        throw new Error('not a picture or a video');
      }
    } catch (err) {
      skipped.push(`${f.originalname} (${err instanceof Error ? err.message : String(err)})`);
    } finally {
      fs.rmSync(f.path, { force: true });
    }
  }
  if (!items.length) throw new Error(`Nothing could be added: ${skipped.join(', ')}`);
  return addCaptures(id, items);
}

/* ------------------------------------------------------ web: the sources --- */

export interface WebSource {
  id: string;
  label: string;
  /** Said next to the button, e.g. what gets written where. */
  note?: string;
}

const exists = (...p: string[]) => fs.existsSync(path.join(...p));
const readJson = (file: string): Record<string, unknown> | null => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
};

/** Built web output inside the project, newest convention first. */
const STATIC_DIRS = ['build/web', 'dist', 'build', 'out', 'public', 'www', '.'];

function staticDir(folder: string): string | null {
  for (const d of STATIC_DIRS) {
    if (!exists(folder, d, 'index.html')) continue;
    const html = fs.readFileSync(path.join(folder, d, 'index.html'), 'utf8');
    // A Vite/CRA source index.html points at /src/…; it is not something to serve as-is.
    if (/src=["']\/?src\//.test(html) || /%PUBLIC_URL%/.test(html)) continue;
    return path.join(folder, d);
  }
  return null;
}

function runnableScript(folder: string): string | null {
  const pkg = readJson(path.join(folder, 'package.json'));
  const scripts = (pkg?.scripts ?? {}) as Record<string, string>;
  const expo = exists(folder, 'app.json') && /expo/.test(JSON.stringify(pkg?.dependencies ?? {}));
  const order = expo ? ['web', 'dev', 'start'] : ['dev', 'start', 'serve', 'preview'];
  return order.find((s) => typeof scripts[s] === 'string') ?? null;
}

const isFlutter = (folder: string) => exists(folder, 'pubspec.yaml') && /^\s*flutter:/m.test(fs.readFileSync(path.join(folder, 'pubspec.yaml'), 'utf8'));

export function findFlutter(): string | null {
  const home = os.homedir();
  const candidates = [
    ...(process.env.PATH ?? '').split(':').map((d) => path.join(d, 'flutter')),
    path.join(home, 'development', 'flutter', 'bin', 'flutter'),
    path.join(home, 'flutter', 'bin', 'flutter'),
    path.join(home, 'fvm', 'default', 'bin', 'flutter'),
    '/opt/homebrew/bin/flutter',
    '/usr/local/bin/flutter',
  ];
  return candidates.find((c) => fs.existsSync(c)) ?? null;
}

/** The ways this ad's project can be shown in a browser, best first. */
export function webSources(job: AdJob): WebSource[] {
  const folder = job.profile.folder;
  const out: WebSource[] = [];
  if (exists(adPath(job.id, 'webbuild', 'index.html'))) {
    out.push({ id: 'webbuild', label: 'The Flutter web build made for this ad' });
  }
  const dir = staticDir(folder);
  if (dir) out.push({ id: 'static', label: `The project's built site (${path.relative(folder, dir) || 'index.html'})` });
  if (isFlutter(folder) && findFlutter()) {
    out.push({
      id: 'flutter',
      label: out.some((s) => s.id === 'webbuild') ? 'Rebuild the Flutter app for the web' : 'Build the Flutter app for the web',
      note: 'Takes 1–3 minutes. The build goes into this ad’s folder; Flutter still updates .dart_tool inside the project.',
    });
  }
  const script = runnableScript(folder);
  if (script) {
    out.push({
      id: 'script',
      label: `Start the project (npm run ${script})`,
      note: 'Runs the dev server just for the capture, then stops it. Dev servers may write their caches inside the project.',
    });
  }
  return out;
}

/* ---------------------------------------------- web: getting a URL to open --- */

interface Served {
  url: string;
  close: () => Promise<void>;
}

/** A static folder on a throwaway local port, with the SPA fallback most builds expect. */
function serveStatic(dir: string): Promise<Served> {
  const app = express();
  app.use(express.static(dir));
  // Page routes fall back to the app; a missing script must stay a 404, or the
  // browser tries to run index.html as JavaScript.
  app.use((req, res) => (path.extname(req.path) ? res.status(404).end() : res.sendFile(path.join(dir, 'index.html'))));
  return new Promise((resolve, reject) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({ url: `http://127.0.0.1:${port}/`, close: () => new Promise((r) => server.close(() => r())) });
    });
    server.on('error', reject);
  });
}

const ANSI = /\u001b\[[0-9;]*m/g;

/** Runs the project's own script and waits for it to print the URL it serves on. */
function serveScript(folder: string, script: string, onLine: (s: string) => void): Promise<Served> {
  return new Promise((resolve, reject) => {
    let log = '';
    let done = false;
    const child = spawn('npm', ['run', script], {
      cwd: folder,
      // Its own process group, so stopping it also stops whatever it spawned.
      detached: true,
      env: { ...process.env, BROWSER: 'none', CI: '1', FORCE_COLOR: '0', NODE_ENV: 'development' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.on('error', (err) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error(`Could not run npm run ${script}: ${err.message}`));
    });
    const stop = () =>
      new Promise<void>((r) => {
        if (child.exitCode !== null) return r();
        child.once('close', () => r());
        try {
          process.kill(-child.pid!, 'SIGTERM');
        } catch {
          r();
        }
        setTimeout(() => {
          try {
            process.kill(-child.pid!, 'SIGKILL');
          } catch { /* already gone */ }
          r();
        }, 5000).unref();
      });
    const timer = setTimeout(() => {
      if (done) return;
      done = true;
      void stop();
      reject(new Error(`npm run ${script} did not print a local URL within 2 minutes. Start it yourself and paste the URL instead.\n${log.slice(-400)}`));
    }, 120_000);
    const onData = (d: Buffer) => {
      const text = String(d).replace(ANSI, '');
      log += text;
      const last = text.trim().split('\n').pop();
      if (last) onLine(last.slice(0, 120));
      // The port must be followed by something: output arrives in chunks, and
      // "http://localhost:51" may be the first half of 5173.
      const m = log.match(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\]):(\d{2,5})(?=[\s/])\S*/);
      if (m && !done) {
        done = true;
        clearTimeout(timer);
        resolve({ url: m[0].replace(/0\.0\.0\.0|\[::1?\]/, 'localhost'), close: stop });
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('close', (code) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(new Error(`npm run ${script} exited (${code}) before serving anything:\n${log.slice(-600)}`));
    });
  });
}

async function buildFlutterWeb(job: AdJob, onLine: (s: string) => void): Promise<string> {
  const flutter = findFlutter();
  if (!flutter) throw new Error('Flutter was not found on this Mac.');
  const out = adPath(job.id, 'webbuild');
  onLine('Building the Flutter app for the web…');
  await run(flutter, ['build', 'web', '--release', '-o', out], { cwd: job.profile.folder, timeout: 15 * 60_000 });
  if (!exists(out, 'index.html')) throw new Error('The Flutter web build finished without an index.html.');
  return out;
}

async function serveSource(job: AdJob, source: string, onLine: (s: string) => void): Promise<Served> {
  const folder = job.profile.folder;
  if (source === 'webbuild') return serveStatic(adPath(job.id, 'webbuild'));
  if (source === 'flutter') return serveStatic(await buildFlutterWeb(job, onLine));
  if (source === 'static') {
    const dir = staticDir(folder);
    if (!dir) throw new Error('No built site found in the project any more.');
    return serveStatic(dir);
  }
  if (source === 'script') {
    const script = runnableScript(folder);
    if (!script) throw new Error('The project has no dev or start script.');
    onLine(`Starting npm run ${script}…`);
    return serveScript(folder, script, onLine);
  }
  throw new Error(`Unknown source: ${source}`);
}

/* ------------------------------------------------- web: taking the pictures --- */

/*
 * Page-side code is passed as strings: the server is Node-typed, and the
 * callback form would need DOM types just to name `document`.
 */

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Flutter and other canvas apps draw after their engine loads, which "network idle" doesn't cover. */
const isCanvasApp = (page: Page) =>
  page.evaluate(`Boolean(document.querySelector('flutter-view, flt-glass-pane'))`).catch(() => false) as Promise<boolean>;

/**
 * An empty phone screen compresses to ~15KB of PNG; anything real is many
 * times that. Cheap, and it works on canvases, where the DOM says nothing.
 */
const BLANK_BYTES = 30_000;

/**
 * Waits until the screen has painted and stopped changing — two looks in a
 * row within 1.5% of each other — or gives up after `maxMs` and takes what's
 * there. A fixed delay was either too short for Flutter (≈10s to first frame
 * here) or wasted time on plain sites.
 */
async function waitForPaint(page: Page, maxMs = 25_000): Promise<Buffer> {
  await page.evaluate('document.fonts.ready.then(() => true)').catch(() => undefined);
  const until = Date.now() + maxMs;
  let last = Buffer.alloc(0);
  let steady = 0;
  for (;;) {
    await sleep(600);
    const shot = Buffer.from(await page.screenshot({ type: 'png' }));
    const close = last.length > 0 && Math.abs(shot.length - last.length) / shot.length < 0.015;
    steady = shot.length > BLANK_BYTES && close ? steady + 1 : 0;
    last = shot;
    if (steady >= 2 || Date.now() > until) return shot;
  }
}

/**
 * Tabs to tap through when a page has no links to follow — a Flutter app's
 * bottom navigation, or a single-page app's tab bar. Flutter only builds its
 * DOM accessibility tree once asked to, which is what the placeholder click does.
 */
async function tabLabels(page: Page): Promise<string[]> {
  await page.evaluate(`document.querySelector('flt-semantics-placeholder')?.click()`).catch(() => undefined);
  await sleep(800);
  return (await page.evaluate(`[...document.querySelectorAll('[role="tab"]')]
    .filter((e) => e.getAttribute('aria-selected') !== 'true')
    .map((e) => (e.getAttribute('aria-label') || e.textContent || '').trim())
    .filter(Boolean)
    .slice(0, 8)`)) as string[];
}

async function tapTab(page: Page, label: string): Promise<boolean> {
  return (await page.evaluate(`(() => {
    const tab = [...document.querySelectorAll('[role="tab"]')]
      .find((e) => (e.getAttribute('aria-label') || e.textContent || '').trim() === ${JSON.stringify(label)});
    if (!tab) return false;
    tab.click();
    return true;
  })()`)) as boolean;
}

/** Same-origin pages the site links to, in the order they appear — nav first, usually. */
async function discoverLinks(page: Page, origin: string, limit: number): Promise<string[]> {
  const hrefs = (await page.evaluate(`[...document.querySelectorAll('a[href]')].map((a) => a.href)`)) as string[];
  const seen = new Set<string>([page.url().replace(/#$/, '')]);
  const out: string[] = [];
  for (const href of hrefs) {
    let u: URL;
    try {
      u = new URL(href);
    } catch {
      continue;
    }
    if (u.origin !== origin) continue;
    if (/\.(pdf|zip|png|jpe?g|webp|gif|svg|mp4|xml|txt|json)$/i.test(u.pathname)) continue;
    if (/log-?out|sign-?out|log-?in|sign-?in|sign-?up|register|auth|privacy|terms|cookie|legal/i.test(u.pathname + u.hash)) continue;
    // Keep hash routes (#/settings) but not in-page anchors (#features).
    const key = u.hash.startsWith('#/') ? u.href : u.href.replace(/#.*$/, '');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
    if (out.length >= limit) break;
  }
  return out;
}

/**
 * Scrolls the page top to bottom as a 30fps recording. False when nothing
 * moved. A canvas app has no document to scroll, so it gets the mouse wheel
 * over the middle of the screen instead, for a fixed distance.
 */
async function recordScroll(page: Page, file: string, canvas: boolean): Promise<boolean> {
  let distance = 1800;
  if (!canvas) {
    // One pass to the bottom first, so lazy-loaded pictures are there when the recording reaches them.
    distance = (await page.evaluate(`(async () => {
      const el = document.scrollingElement || document.documentElement;
      for (let y = 0; y < el.scrollHeight; y += innerHeight) {
        el.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      el.scrollTo(0, 0);
      return el.scrollHeight - innerHeight;
    })()`)) as number;
    if (distance < 300) return false;
    await sleep(900);
  } else {
    await page.mouse.move(PHONE.width / 2, PHONE.height / 2);
  }

  const fps = 30;
  const travel = Math.min(7, Math.max(3, distance / 700));
  const hold = 0.7;
  const total = Math.round((travel + hold * 2) * fps);
  const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
  const ff = spawn(
    FFMPEG,
    ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
      '-vf', 'scale=720:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file],
    { stdio: ['pipe', 'ignore', 'pipe'] },
  );
  let stderr = '';
  ff.stderr.on('data', (d) => (stderr += String(d)));
  const closed = new Promise<number>((r) => ff.on('close', (c) => r(c ?? 1)));
  let at = 0;
  let first = '';
  let lastHash = '';
  for (let f = 0; f < total; f++) {
    const y = Math.round(ease(Math.min(1, Math.max(0, (f / fps - hold) / travel))) * distance);
    if (canvas) {
      if (y > at) await page.mouse.wheel({ deltaY: y - at });
      at = y;
      await page.evaluate('new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))');
    } else {
      // Two frames after the scroll, so sticky headers and scroll effects have caught up.
      await page.evaluate(`new Promise((r) => {
        (document.scrollingElement || document.documentElement).scrollTo(0, ${y});
        requestAnimationFrame(() => requestAnimationFrame(() => r(true)));
      })`);
    }
    const buf = Buffer.from(await page.screenshot({ type: 'jpeg', quality: 90, optimizeForSpeed: true }));
    lastHash = crypto.createHash('sha1').update(buf).digest('hex');
    if (!first) first = lastHash;
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  if ((await closed) !== 0) throw new Error(`Encoding the scroll recording failed: ${stderr.slice(-400)}`);
  return first !== lastHash;
}

export interface WebCaptureOptions {
  /** A URL to open, or one of webSources()' ids. */
  url?: string;
  source?: string;
  /** Paths or URLs to capture as well as the start page. Empty: follow the page's own links, or its tabs. */
  pages?: string[];
  /** How many linked pages or tabs to follow when `pages` is empty. */
  limit?: number;
  /** Also record a scroll through the start page. */
  record?: boolean;
}

/**
 * Where apps that ask for the location are told they are. Headless Chrome
 * otherwise refuses, and a weather or maps app shows its "needs your location"
 * screen instead of itself.
 */
const DEFAULT_LOCATION = { latitude: 51.5074, longitude: -0.1278 };

export async function captureWeb(id: string, opts: WebCaptureOptions, onLine: (s: string) => void = () => undefined): Promise<AdJob> {
  const job = loadAd(id);
  if (!job) throw new Error('Ad not found.');
  const chrome = findChrome();
  if (!chrome) throw new Error('Google Chrome is needed to capture web pages.');

  let served: Served | null = null;
  let start = (opts.url ?? '').trim();
  // Typed without a scheme: local dev servers speak plain http, anything else https.
  if (start && !/^https?:\/\//i.test(start)) {
    start = `${/^(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.|\[::1\])/i.test(start) ? 'http' : 'https'}://${start}`;
  }
  const browser = await puppeteer.launch({
    executablePath: chrome,
    headless: true,
    // The GPU flags matter for Flutter and other canvas apps: without them Chrome draws WebGL on the CPU.
    args: ['--hide-scrollbars', '--force-color-profile=srgb', '--mute-audio', '--use-angle=metal', '--ignore-gpu-blocklist'],
  });
  const items: Captured[] = [];
  const limit = Math.min(12, Math.max(0, opts.limit ?? 5));
  try {
    if (!start) {
      if (!opts.source) throw new Error('Paste a URL or choose how to open the project.');
      served = await serveSource(job, opts.source, onLine);
      start = served.url;
    }
    await browser.defaultBrowserContext().overridePermissions(new URL(start).origin, ['geolocation', 'notifications']);
    const page = await browser.newPage();
    await page.setUserAgent(IPHONE_UA);
    await page.setGeolocation(DEFAULT_LOCATION);
    await page.setViewport({ ...PHONE, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

    const hashes = new Set<string>();
    /** Saves what's on screen now, unless it's blank or a screen already taken. */
    const keep = async (name: string) => {
      const buf = await waitForPaint(page);
      if (buf.length < BLANK_BYTES) {
        onLine(`${name}: the screen stayed blank, so it was left out.`);
        return;
      }
      // Client-side routers often render the same screen for several links.
      const hash = crypto.createHash('sha1').update(buf).digest('hex');
      if (hashes.has(hash)) return;
      hashes.add(hash);
      const file = freshName(id, `web-${slug(name)}`, '.png');
      fs.writeFileSync(file, buf);
      items.push({ file });
    };
    const open = async (url: string) => {
      onLine(`Opening ${url.replace(/^https?:\/\/[^/]+/, '') || '/'}…`);
      const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 60_000 });
      if (res && res.status() >= 400) throw new Error(`${url} answered ${res.status()}.`);
    };

    await open(start);
    await keep(new URL(start).pathname === '/' ? 'home' : new URL(start).pathname);
    const canvas = await isCanvasApp(page);

    const pages = (opts.pages ?? []).map((p) => p.trim()).filter(Boolean);
    const links = pages.length
      ? pages.map((p) => new URL(p, page.url()).href)
      : canvas ? [] : await discoverLinks(page, new URL(page.url()).origin, limit);
    for (const url of links) {
      try {
        await open(url);
        const u = new URL(url);
        await keep(u.hash.startsWith('#/') ? u.hash.slice(2) : u.pathname);
      } catch (err) {
        onLine(`Skipped ${url}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // Nothing to follow: tap through the app's tabs instead, as a person would.
    if (!pages.length && !links.length) {
      const tabs = (await tabLabels(page)).slice(0, limit);
      for (const tab of tabs) {
        onLine(`Tapping “${tab}”…`);
        if (await tapTab(page, tab)) await keep(tab);
      }
    }

    if (opts.record) {
      onLine('Recording a scroll through the start page…');
      // 2x is plenty for a phone screen ~460px wide in the ad, and halves the time per frame.
      // Set before the page loads: Flutter sizes its canvas once, and a density
      // change afterwards left it wider than the screen, cropping every frame.
      await page.setViewport({ ...PHONE, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
      await open(start);
      await waitForPaint(page);
      const raw = freshName(id, 'scroll-raw', '.mp4');
      try {
        if (await recordScroll(page, raw, canvas)) {
          items.push(await normaliseRecording(raw, freshName(id, 'web-scroll', '.mp4')));
        } else {
          onLine('The start page does not scroll, so there is no scroll recording.');
        }
      } finally {
        fs.rmSync(raw, { force: true });
      }
    }
  } finally {
    await browser.close().catch(() => undefined);
    await served?.close().catch(() => undefined);
  }
  if (!items.length) throw new Error('Nothing was captured: every screen stayed blank. If the app needs a sign-in, capture it from the Simulator or upload screenshots instead.');
  return addCaptures(id, items);
}

/* -------------------------------------------------- simulator and Android --- */

export interface Device {
  id: string;
  name: string;
  platform: 'ios' | 'android';
}

export function findAdb(): string | null {
  const candidates = [
    ...(process.env.PATH ?? '').split(':').map((d) => path.join(d, 'adb')),
    path.join(os.homedir(), 'Library', 'Android', 'sdk', 'platform-tools', 'adb'),
    '/opt/homebrew/bin/adb',
  ];
  return candidates.find((c) => fs.existsSync(c)) ?? null;
}

let simctlOk: boolean | null = null;
/** simctl ships with Xcode; the command-line tools alone have xcrun but not simctl. */
async function hasSimctl(): Promise<boolean> {
  if (simctlOk === null) simctlOk = await run('xcrun', ['simctl', 'help'], { timeout: 15_000 }).then(() => true, () => false);
  return simctlOk;
}

export interface DeviceReport {
  devices: Device[];
  /** What's missing, in words, for each platform that can't be used. */
  notes: string[];
}

export async function listDevices(): Promise<DeviceReport> {
  const devices: Device[] = [];
  const notes: string[] = [];
  if (await hasSimctl()) {
    try {
      const json = JSON.parse(await run('xcrun', ['simctl', 'list', 'devices', 'booted', '-j'])) as {
        devices: Record<string, { udid: string; name: string; state: string }[]>;
      };
      for (const list of Object.values(json.devices)) {
        for (const d of list) if (d.state === 'Booted') devices.push({ id: d.udid, name: `${d.name} (Simulator)`, platform: 'ios' });
      }
      if (!devices.length) notes.push('No iOS Simulator is running. Open your app in the Simulator, then refresh.');
    } catch (err) {
      notes.push(`Could not list simulators: ${err instanceof Error ? err.message : String(err)}`);
    }
  } else {
    notes.push('iOS Simulator capture needs Xcode, which is not installed (only the command-line tools are).');
  }
  const adb = findAdb();
  if (adb) {
    try {
      const out = await run(adb, ['devices', '-l'], { timeout: 15_000 });
      for (const line of out.split('\n').slice(1)) {
        const m = line.match(/^(\S+)\s+device\b(.*)$/);
        if (m) devices.push({ id: m[1]!, name: `${m[2]!.match(/model:(\S+)/)?.[1]?.replace(/_/g, ' ') ?? m[1]} (Android)`, platform: 'android' });
      }
    } catch { /* adb present but unhappy: treated as no devices */ }
    if (!devices.some((d) => d.platform === 'android')) notes.push('No Android device or emulator is connected.');
  } else {
    notes.push('Android capture needs adb (Android platform-tools), which is not installed.');
  }
  return { devices, notes };
}

async function tidyStatusBar(device: Device) {
  if (device.platform === 'ios') {
    await run('xcrun', ['simctl', 'status_bar', device.id, 'override', '--time', '9:41', '--batteryState', 'charged',
      '--batteryLevel', '100', '--wifiBars', '3', '--cellularBars', '4', '--dataNetwork', 'wifi']).catch(() => undefined);
    return;
  }
  const adb = findAdb()!;
  const demo = (...extra: string[]) => run(adb, ['-s', device.id, 'shell', 'am', 'broadcast', '-a', 'com.android.systemui.demo', ...extra]).catch(() => undefined);
  await run(adb, ['-s', device.id, 'shell', 'settings', 'put', 'global', 'sysui_demo_allowed', '1']).catch(() => undefined);
  await demo('-e', 'command', 'enter');
  await demo('-e', 'command', 'clock', '-e', 'hhmm', '0941');
  await demo('-e', 'command', 'battery', '-e', 'level', '100', '-e', 'plugged', 'false');
  await demo('-e', 'command', 'notifications', '-e', 'visible', 'false');
}

async function findDevice(deviceId: string): Promise<Device> {
  const device = (await listDevices()).devices.find((d) => d.id === deviceId);
  if (!device) throw new Error('That device is no longer running. Refresh the device list.');
  return device;
}

export async function deviceScreenshot(id: string, deviceId: string): Promise<AdJob> {
  const device = await findDevice(deviceId);
  await tidyStatusBar(device);
  const file = freshName(id, device.platform === 'ios' ? 'simulator' : 'android', '.png');
  if (device.platform === 'ios') {
    await run('xcrun', ['simctl', 'io', device.id, 'screenshot', '--type=png', file]);
  } else {
    const png = await new Promise<Buffer>((resolve, reject) =>
      execFile(findAdb()!, ['-s', device.id, 'exec-out', 'screencap', '-p'], { encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 },
        (err, stdout) => (err ? reject(err) : resolve(stdout))),
    );
    fs.writeFileSync(file, png);
  }
  return addCaptures(id, [{ file }]);
}

interface Recording {
  device: Device;
  child: ChildProcess;
  file: string;
  startedAt: number;
}
const recordings = new Map<string, Recording>();

export const recordingFor = (id: string) => {
  const r = recordings.get(id);
  return r ? { deviceId: r.device.id, name: r.device.name, startedAt: r.startedAt } : null;
};

const ANDROID_TMP = '/sdcard/ad-capture.mp4';

export async function startRecording(id: string, deviceId: string) {
  if (recordings.has(id)) throw new Error('Already recording for this ad.');
  const device = await findDevice(deviceId);
  await tidyStatusBar(device);
  const file = freshName(id, `${device.platform === 'ios' ? 'simulator' : 'android'}-rec-raw`, device.platform === 'ios' ? '.mov' : '.mp4');
  const child = device.platform === 'ios'
    ? spawn('xcrun', ['simctl', 'io', device.id, 'recordVideo', '--codec=h264', '--force', file], { stdio: 'ignore' })
    : spawn(findAdb()!, ['-s', device.id, 'shell', 'screenrecord', '--bit-rate', '12000000', '--time-limit', '60', ANDROID_TMP], { stdio: 'ignore' });
  // A recorder that can't start must not take the server down with an unhandled 'error' event;
  // Stop then finds no file and says so.
  child.on('error', () => undefined);
  // Kept even if the recorder exits on its own (Android stops at 60s): Stop still collects the file.
  recordings.set(id, { device, child, file, startedAt: Date.now() });
  return recordingFor(id)!;
}

export async function stopRecording(id: string): Promise<AdJob> {
  const rec = recordings.get(id);
  if (!rec) throw new Error('Nothing is recording for this ad.');
  recordings.delete(id);
  const closed = new Promise<void>((r) => {
    if (rec.child.exitCode !== null) return r();
    rec.child.once('close', () => r());
    setTimeout(r, 15_000).unref();
  });
  if (rec.device.platform === 'ios') {
    // SIGINT is how simctl is told to finish the file properly.
    rec.child.kill('SIGINT');
    await closed;
  } else {
    // Stopping the local adb client would cut screenrecord off before it writes the MP4 index.
    const adb = findAdb()!;
    await run(adb, ['-s', rec.device.id, 'shell', 'pkill', '-INT', 'screenrecord']).catch(() => undefined);
    await closed;
    await new Promise((r) => setTimeout(r, 800));
    await run(adb, ['-s', rec.device.id, 'pull', ANDROID_TMP, rec.file], { timeout: 120_000 });
    await run(adb, ['-s', rec.device.id, 'shell', 'rm', '-f', ANDROID_TMP]).catch(() => undefined);
  }
  if (!fs.existsSync(rec.file)) throw new Error('The recording was not saved.');
  try {
    const item = await normaliseRecording(rec.file, freshName(id, rec.device.platform === 'ios' ? 'simulator-rec' : 'android-rec', '.mp4'));
    return addCaptures(id, [item]);
  } finally {
    fs.rmSync(rec.file, { force: true });
  }
}
