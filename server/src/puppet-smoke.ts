import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from './config.js';
import { removeBackground } from './providers/segment.js';
import { analyseSpeech, renderPuppetClip } from './ffmpeg/puppet.js';
import { probeDuration, probeResolution } from './ffmpeg/run.js';

/**
 * `npm run smoke:puppet` — renders one composited puppet shot from assets
 * already on disk, so the compositor can be iterated on without waiting for
 * image generation or an LLM call.
 *
 * Expects /tmp/mouth_open.png (character), /tmp/bg_test.png (plate) and
 * /tmp/piper-test.wav (speech).
 */

async function main() {
  const dir = path.join(PATHS.output, '_puppet');
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const character = '/tmp/mouth_open.png';
  const background = '/tmp/bg_test.png';
  const wav = '/tmp/piper-test.wav';
  for (const f of [character, background, wav]) {
    if (!fs.existsSync(f)) throw new Error(`Missing test asset: ${f}`);
  }

  console.log('[1/3] cutting out the character...');
  const cutout = await removeBackground(character, path.join(dir, 'cutout.png'));

  console.log('[2/3] analysing speech...');
  const cues = await analyseSpeech(wav, 'Testing the narration voice for the cartoon shorts generator.');
  console.log(`      ${cues.length} viseme cues`);

  console.log('[3/3] compositing...');
  const duration = await probeDuration(wav);
  const dest = path.join(dir, 'puppet.mp4');
  await renderPuppetClip({
    cutoutPath: cutout,
    backgroundPath: background,
    destPath: dest,
    duration,
    cues,
    sceneIndex: 0,
  });

  const res = await probeResolution(dest);
  console.log(`\n  ${dest}`);
  console.log(`  ${res.width}x${res.height}, ${(await probeDuration(dest)).toFixed(2)}s\n`);
}

main().catch((err) => {
  console.error('\n  PUPPET SMOKE FAILED\n', err instanceof Error ? err.message : err, '\n');
  process.exit(1);
});
