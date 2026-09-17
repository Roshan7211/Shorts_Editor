import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from './config.js';
import { cutClip, hasBurnedSubtitles } from './clips/render.js';
import type { Word } from './clips/source.js';
import type { ClipStyle } from './types.js';

/**
 * Renders the same window in all three treatments, side by side.
 *
 * Reuses whatever clip job already has a source on disk, so it costs no
 * download and no API key — the point is to see the three layouts against
 * identical footage, which is the only way to judge whether they are actually
 * different edits rather than three skins of one.
 *
 *   npm run smoke:clip -- [seconds] [length]
 */

const STYLES: ClipStyle[] = ['headline', 'closeup', 'cinematic'];

function findSource(): { source: string; words: Word[]; roman: Record<string, string> } {
  const dirs = fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => path.join(PATHS.output, e.name))
    .filter((d) => fs.existsSync(path.join(d, 'source.mp4')) && fs.existsSync(path.join(d, 'words.json')));

  if (!dirs.length) {
    throw new Error(
      'No clip job with a downloaded source was found. Run one from the Clipping tab first.',
    );
  }
  const dir = dirs[0]!;
  const words = JSON.parse(fs.readFileSync(path.join(dir, 'words.json'), 'utf8')) as Word[];
  const jobFile = path.join(dir, 'clip.json');
  const roman = fs.existsSync(jobFile)
    ? ((JSON.parse(fs.readFileSync(jobFile, 'utf8')) as { roman?: Record<string, string> }).roman ?? {})
    : {};
  console.log(`  source: ${path.basename(dir)}  (${words.length} words, ${Object.keys(roman).length} romanised)`);
  return { source: path.join(dir, 'source.mp4'), words, roman };
}

async function main() {
  const start = Number(process.argv[2] ?? 374);
  const length = Number(process.argv[3] ?? 20);
  const { source, words, roman } = findSource();
  const out = path.join(PATHS.output, '_clipstyles');
  fs.mkdirSync(out, { recursive: true });

  const trimBottom = await hasBurnedSubtitles(source, 3000);
  console.log(`  window: ${start}s +${length}s   burned subtitles: ${trimBottom}\n`);

  for (const style of STYLES) {
    const began = Date.now();
    await cutClip({
      source,
      start,
      end: start + length,
      words,
      roman,
      style,
      title: 'Rakhi Sawant reacts to a 500 crore man in Lokhandwala clothes',
      footer: 'Samay Raina',
      outFile: path.join(out, `${style}.mp4`),
      cardsDir: path.join(out, '_cards'),
      slug: style,
      trimBottom,
      // The smoke test exists to look at the treatments, text included.
      captions: true,
    });
    console.log(`  ${style.padEnd(10)} -> ${((Date.now() - began) / 1000).toFixed(1)}s`);
  }
  console.log(`\n  wrote ${out}`);
}

main().catch((err) => {
  console.error(`\n  failed: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
