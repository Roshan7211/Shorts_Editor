import path from 'node:path';
import fs from 'node:fs';
import { PATHS } from './config.js';
import { synthesize } from './providers/tts.js';

/** `npm run voicetest` — same line at each emotion, for A/B listening. */
const out = path.join(PATHS.output, '_voice');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

const line = 'Mister Davis definitely lives in the science supply cupboard.';
for (const emotion of ['neutral', 'excited', 'annoyed', 'surprised', 'smug', 'sad']) {
  const dest = path.join(out, `${emotion}.wav`);
  const { duration } = await synthesize({
    text: line, destPath: dest, voice: 'en_US-ryan-high',
    lengthScale: 1.14, emotion, seed: 796013,
  });
  console.log(`  ${emotion.padEnd(10)} ${duration.toFixed(2)}s`);
}
console.log('\n  ' + out);
