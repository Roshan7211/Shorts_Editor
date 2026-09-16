import path from 'node:path';
import { PATHS } from './config.js';
import { renderCharacterPreview } from './render3d/driver.js';

/** `npm run preview3d` — renders a row of procedurally generated characters. */
const seeds = process.argv.slice(2).map(Number).filter(Boolean);
const use = seeds.length ? seeds : [101, 202, 303, 404, 505];

for (const seed of use) {
  const dest = path.join(PATHS.output, '_cast3d', `char-${seed}.png`);
  await renderCharacterPreview(seed, dest);
  console.log('  rendered', dest);
}
