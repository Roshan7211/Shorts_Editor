import path from 'node:path';
import { bus } from './events.js';
import { createAd, planAd, previewAd, renderAd, updateAd } from './marketing/job.js';
import { adDir, loadAd } from './marketing/store.js';
import type { ProgressEvent } from './types.js';

/**
 * `npm run smoke:ad -- <project folder> [--stills]`
 *
 * Scans a folder, drafts a storyboard, previews it and renders the ad —
 * offline, no key, no spend. With --stills it stops after the previews.
 */

const args = process.argv.slice(2);
const folder = args.find((a) => !a.startsWith('--'));
if (!folder) {
  console.error('Usage: npm run smoke:ad -- <project folder> [--stills]');
  process.exit(1);
}

let job = createAd({ folder: path.resolve(folder) });
console.log(`Scanned "${job.profile.name}": ${job.profile.images.length} pictures, icon ${job.profile.icon ? 'yes' : 'no'}`);

job = updateAd(job.id, {
  brief: { text: '', availability: 'on the App Store', cta: 'Download free', seconds: 22 },
});

job = planAd(job.id);
if (!job.plan) throw new Error(job.error ?? 'No storyboard.');
console.log(`Storyboard (${job.plan.author}): ${job.plan.scenes.map((s) => s.kind).join(' → ')}`);
for (const s of job.plan.scenes) console.log(`  ${s.kind.padEnd(9)} ${[s.headline, s.accent].filter(Boolean).join(' / ')} — "${s.voice}"`);

job = await previewAd(job.id);
if (job.error) throw new Error(job.error);
console.log(`Previews: ${job.previews.map((p) => path.join(adDir(job.id), p)).join('\n          ')}`);
if (args.includes('--stills')) process.exit(0);

const done = new Promise<void>((resolve, reject) => {
  bus.on(`job:${job.id}`, (e: ProgressEvent) => {
    if (e.pct !== undefined && Math.round(e.pct) % 10 === 0) console.log(`  ${e.stage}: ${e.message}`);
    if (e.error) reject(new Error(e.error));
    if (e.done && !e.error) resolve();
  });
});
renderAd(job.id);
await done;
const final = loadAd(job.id)!;
console.log(`\nAd: ${path.join(adDir(final.id), final.video!)} (${final.seconds}s)`);
if (final.voiceOnly) console.log(`Voice only: ${path.join(adDir(final.id), final.voiceOnly)}`);
process.exit(0);
