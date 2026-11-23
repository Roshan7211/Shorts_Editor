import fs from 'node:fs';
import path from 'node:path';
import { makeAppPreview, type PreviewSpec } from './marketing/preview.js';

/**
 * `npm run preview -- <spec.json> [--frame iphone|fullscreen] [--no-captions] [--social] [--stills]`
 *
 * --frame fullscreen is the one App Review accepts as an App Preview: the
 * recording fills the whole picture, with captions over it and plain 2D
 * transitions — no floating card, drawn status bar or home indicator, which
 * App Review reads as a device frame (Guideline 2.3.4).
 *
 * --social makes the 1080x1920 cut for Reels, Shorts, TikTok and Google Play:
 * the recording on the 3D iPhone, with a cartoon hand doing the tapping.
 *
 * Makes an App Store preview from an app's own screen recordings: captions,
 * voiceover and music over the recordings in motion, encoded the way App
 * Store Connect wants it. Paths in the spec are relative to the spec file.
 * See server/src/marketing/preview.ts for the spec and Apple's rules.
 */

const file = process.argv.slice(2).find((a, i, all) => !a.startsWith('--') && all[i - 1] !== '--frame');
if (!file) {
  console.error('Usage: npm run preview -- <spec.json>');
  process.exit(1);
}
const specPath = path.resolve(file);
const here = path.dirname(specPath);
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8')) as PreviewSpec;
const abs = (p: string | undefined) => (p ? path.resolve(here, p.replace(/^~(?=\/)/, process.env.HOME ?? '~')) : p);
spec.out = abs(spec.out) ?? here;
spec.bed = abs(spec.bed);
spec.font = abs(spec.font);
for (const s of spec.scenes) s.clip = abs(s.clip)!;
const frameAt = process.argv.indexOf('--frame');
if (frameAt > 0) spec.frame = process.argv[frameAt + 1] as PreviewSpec['frame'];
if (process.argv.includes('--no-captions')) spec.captions = false;
if (process.argv.includes('--social')) {
  spec.device = 'social';
  spec.frame = 'iphone';
  spec.hand = true;
}

let lastPct = -1;
const started = Date.now();
const stillsOnly = process.argv.includes('--stills');
const result = await makeAppPreview(spec, (stage, done, total) => {
  if (done === undefined || !total) return console.log(`  ${stage}…`);
  const pct = Math.floor((done / total) * 10) * 10;
  if (pct !== lastPct) console.log(`  ${stage}: ${pct}%`);
  lastPct = pct;
}, { stillsOnly });
if (result.file) console.log(`\nVideo: ${result.file}`);
console.log(`  ${result.duration.toFixed(2)}s, made in ${Math.round((Date.now() - started) / 1000)}s`);
console.log(`  Stills: ${path.dirname(result.stills[0] ?? '')}`);
process.exit(0);
