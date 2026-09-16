import path from 'node:path';
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { ENV, PATHS, ROOT, VIDEO } from './config.js';
import { findChrome } from './render3d/driver.js';
import { getCast } from './settings.js';
import { discoverMotions } from './render3d/plan.js';

/** `npm run shots3d` — one frame per shot type, to check framing and avatars. */
const types = ['wide', 'medium', 'closeup', 'medium', 'overShoulder'];
const out = path.join(PATHS.output, '_shots3d');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const cast = getCast();
const browser = await puppeteer.launch({
  executablePath: findChrome()!,
  headless: true,
  args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--allow-file-access-from-files'],
});
const page = await browser.newPage();
await page.setViewport({ width: VIDEO.width, height: VIDEO.height });
page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
page.on('console', (m) => m.type() === 'error' && console.log('[console]', m.text().slice(0, 200)));

await page.goto(
  'file://' + path.join(ROOT, 'render3d', 'index.html') + `?engine=${ENV.renderEngine}`,
  { waitUntil: 'networkidle0' },
);
await page.waitForFunction('window.__ready === true', { timeout: 30_000 });

const motions = discoverMotions();

const plan = {
  set: 'meadow',
  motions,
  cast: cast.members.map((m) => ({
    id: m.id, seed: m.seed, kind: m.kind,
    avatar: m.avatar ? 'file://' + path.join(PATHS.avatars, m.avatar) : '',
  })),
  shots: types.map((t, i) => ({
    index: i,
    speakerId: cast.members[0]?.id ?? 'a',
    emotion: ['annoyed', 'smug', 'happy', 'confused', 'excited'][i],
    type: t, duration: 3, cues: [],
  })),
};

console.log('loading avatars...');
await page.evaluate(`window.__done = window.Scene.setup(${JSON.stringify(plan)})`);
console.log('setup:', await page.evaluate('window.__done'));

for (let i = 0; i < types.length; i++) {
  await page.evaluate(`window.Scene.renderFrame(${i},0.5)`);
  fs.writeFileSync(path.join(out, `${i}-${types[i]}.png`), await page.screenshot({ type: 'png' }));
  console.log('  ', types[i]);
}
await browser.close();
