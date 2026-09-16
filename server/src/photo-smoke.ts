import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { acceptPhoto, analysisBacklog, exportPhoto, updateRecipe } from './photo/job.js';
import { isSegmentationAvailable } from './photo/analyse.js';
import { LOOKS } from './photo/looks.js';
import { deletePhoto, loadPhoto, photoPath } from './photo/store.js';
import { planGeometry } from './photo/pipeline.js';

/**
 * Grades one photo through every look and prints what the analyser measured.
 *
 * The point is the numbers, not the pictures. A grade can be visibly plausible
 * and still be wrong in ways only the measurements show: a white balance that
 * moved brightness, a crop that lost the subject, an "auto" correction that
 * fired on an image which needed nothing. Those are what is asserted here.
 *
 * Usage: npm run smoke:photo -- <path-to-photo>
 */

async function main() {
  const source = process.argv[2];
  if (!source || !fs.existsSync(source)) {
    throw new Error('Usage: npm run smoke:photo -- <path-to-photo>');
  }

  console.log(`  segmentation  ${isSegmentationAvailable() ? 'available' : 'MISSING'}`);

  // acceptPhoto consumes the file it is given, so the smoke test hands over a
  // copy rather than eating the photo you pointed it at.
  const staged = path.join(os.tmpdir(), `photo-smoke${path.extname(source)}`);
  fs.copyFileSync(source, staged);

  const started = Date.now();
  // The upload returns before the analysis runs, so wait the queue out.
  const queued = acceptPhoto({ sourcePath: staged, originalName: path.basename(source) });
  while (analysisBacklog() > 0) await new Promise((wake) => setTimeout(wake, 200));

  const job = loadPhoto(queued.id);
  if (!job || job.stage === 'failed' || !job.stats || !job.correction) {
    throw new Error(`Analysis failed: ${job?.error ?? 'no record'}`);
  }
  const s = job.stats;
  const c = job.correction;

  console.log(`\n  ${s.width}x${s.height}  analysed in ${((Date.now() - started) / 1000).toFixed(1)}s`);
  console.log(`  luma ${s.luma.toFixed(3)}  black ${s.black.toFixed(3)}  white ${s.white.toFixed(3)}`);
  console.log(`  mean rgb ${s.mean.r.toFixed(3)} ${s.mean.g.toFixed(3)} ${s.mean.b.toFixed(3)}`);
  console.log(`  sat ${s.saturation.toFixed(3)}  focus ${s.focus.toFixed(5)}  noise ${s.noise.toFixed(4)}`);
  console.log(`  skin ${(s.skin * 100).toFixed(1)}%  subject ${s.subject === null ? 'n/a' : (s.subject * 100).toFixed(1) + '%'}`);
  console.log(`  focal ${s.focal ? `${s.focal.x.toFixed(2)},${s.focal.y.toFixed(2)}` : 'centre'}`);
  console.log(`  gains ${c.gain.r.toFixed(3)} ${c.gain.g.toFixed(3)} ${c.gain.b.toFixed(3)}  gamma ${c.gamma.toFixed(3)}`);
  console.log(`  notes: ${c.notes.join(' · ')}`);

  // A white balance is a colour correction. If it also moved brightness, the
  // exposure measured a moment earlier is no longer the exposure being graded.
  const lumaGain = 0.2126 * c.gain.r + 0.7152 * c.gain.g + 0.0722 * c.gain.b;
  if (Math.abs(lumaGain - 1) > 0.02) {
    throw new Error(`White balance moved brightness by ${((lumaGain - 1) * 100).toFixed(1)}%`);
  }

  // Every crop has to fit inside the frame it is cut from. ffmpeg clamps an
  // out-of-bounds crop silently, so nothing downstream would ever report this.
  for (const format of ['portrait', 'square', 'story', 'landscape', 'original'] as const) {
    for (const framing of ['auto', 'center'] as const) {
      const g = planGeometry(s, format, framing);
      const fits =
        g.crop.x >= 0 && g.crop.y >= 0 &&
        g.crop.x + g.crop.w <= s.width && g.crop.y + g.crop.h <= s.height;
      if (!fits) {
        throw new Error(
          `${format}/${framing} crop ${g.crop.w}x${g.crop.h} at ${g.crop.x},${g.crop.y} ` +
            `falls outside ${s.width}x${s.height}`,
        );
      }
      // 4:2:0 chroma cannot represent an odd offset or an odd size.
      if ((g.crop.w | g.crop.h | g.crop.x | g.crop.y) & 1) {
        throw new Error(`${format}/${framing} produced an odd crop rectangle.`);
      }
    }
  }

  // The subject has to survive the crop, or the smart framing is decoration.
  if (s.focal) {
    const g = planGeometry(s, 'portrait', 'auto');
    const inside =
      s.focal.x * s.width >= g.crop.x && s.focal.x * s.width <= g.crop.x + g.crop.w &&
      s.focal.y * s.height >= g.crop.y && s.focal.y * s.height <= g.crop.y + g.crop.h;
    if (!inside) throw new Error('Smart crop framed the subject out of the picture.');
    console.log(`  4:5 crop ${g.crop.w}x${g.crop.h} at ${g.crop.x},${g.crop.y} → ${g.out.w}x${g.out.h}`);
  }

  console.log('');
  for (const look of LOOKS) {
    const at = Date.now();
    await updateRecipe(job.id, { lookId: look.id, strength: 65 });
    console.log(`  ${look.name.padEnd(14)} preview in ${((Date.now() - at) / 1000).toFixed(2)}s`);
  }

  const exported = await exportPhoto(job.id, ['portrait', 'square', 'story']);
  console.log('');
  for (const e of exported.exports) {
    console.log(`  ${e.format.padEnd(10)} ${e.width}x${e.height}  ${(e.bytes / 1024).toFixed(0)}KB`);
  }

  // Instagram's uploader resamples anything that is not 1080 wide, which undoes
  // the sharpening the pipeline just spent its time on.
  for (const e of exported.exports) {
    if (e.width !== 1080) throw new Error(`${e.format} exported at ${e.width}px, not 1080.`);
  }

  console.log(`\n  output → ${photoPath(job.id, 'exports')}`);
  if (process.env.KEEP !== '1') {
    deletePhoto(job.id);
    console.log('  (deleted — set KEEP=1 to keep it)');
  }
}

main().catch((err) => {
  console.error(`\n  ${err instanceof Error ? err.message : err}\n`);
  process.exit(1);
});
