import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from './config.js';
import { generateImage, BACKGROUND_NEGATIVE } from './providers/image.js';

/**
 * `npm run backgrounds` — builds the reusable background library.
 *
 * Backgrounds are generated once and reused across every video, rather than
 * regenerated per job: it removes two slow image calls from every render, and
 * it means you can look at the library and pick, instead of hoping the model
 * produces something usable this time.
 *
 * Prompts lead with the medium as a noun ("An anime background painting of…"),
 * which is the only phrasing that reliably keeps this image model off its
 * default soft-3D render.
 */

interface Preset {
  id: string;
  name: string;
  group: string;
  setting: string;
}

const PRESETS: Preset[] = [
  // School
  { id: 'school-corridor', name: 'School corridor', group: 'School',
    setting: 'a school corridor lined with lockers, tall windows letting in bright daylight' },
  { id: 'classroom', name: 'Classroom', group: 'School',
    setting: 'a tidy classroom with desks, a green chalkboard and big sunny windows' },
  { id: 'school-yard', name: 'School yard', group: 'School',
    setting: 'a school playground with painted court lines, benches and trees along the fence' },
  { id: 'canteen', name: 'Canteen', group: 'School',
    setting: 'a bright school canteen with long tables, trays and a serving counter' },
  { id: 'science-lab', name: 'Science lab', group: 'School',
    setting: 'a school science lab with workbenches, glassware, stools and wall charts' },
  { id: 'library', name: 'Library', group: 'School',
    setting: 'a cosy school library with tall bookshelves, reading tables and warm lamps' },

  // Home
  { id: 'living-room', name: 'Living room', group: 'Home',
    setting: 'a cheerful family living room with a sofa, rug, houseplants and a big window' },
  { id: 'kitchen', name: 'Kitchen', group: 'Home',
    setting: 'a warm family kitchen with colourful cabinets, a fridge and morning sunlight' },
  { id: 'bedroom', name: 'Bedroom', group: 'Home',
    setting: 'a lived-in teenage bedroom with posters, a desk, fairy lights and a soft bed' },

  // Outdoors
  { id: 'garden', name: 'Garden', group: 'Outdoors',
    setting: 'a leafy back garden with flowers, a wooden fence, grass and afternoon sun' },
  { id: 'street', name: 'Street', group: 'Outdoors',
    setting: 'a quiet suburban street with houses, parked bicycles, street trees and blue sky' },
  { id: 'park', name: 'Park', group: 'Outdoors',
    setting: 'a green park with a winding path, benches, big trees and distant hills' },
  { id: 'shop-front', name: 'Corner shop', group: 'Outdoors',
    setting: 'a colourful corner shop front with awnings, crates of fruit and a striped canopy' },
  { id: 'bus-stop', name: 'Bus stop', group: 'Outdoors',
    setting: 'a roadside bus stop with a glass shelter, a timetable sign and trees behind' },
  { id: 'rooftop-sunset', name: 'Rooftop at sunset', group: 'Outdoors',
    setting: 'a city rooftop at golden hour with railings, water tanks and an orange sky' },
];

function promptFor(setting: string): string {
  return (
    `An anime background painting of ${setting}. Hand-painted animation background, ` +
    'flat cel-shaded colour, crisp ink outlines, bold saturated palette, bright ' +
    'cheerful daylight, clear foreground and distance. Empty room, no people.'
  );
}

async function main() {
  fs.mkdirSync(PATHS.backgrounds, { recursive: true });

  const only = process.argv.slice(2);
  const todo = only.length ? PRESETS.filter((p) => only.includes(p.id)) : PRESETS;

  const manifest: Preset[] = [];
  for (const [i, preset] of todo.entries()) {
    const file = path.join(PATHS.backgrounds, `${preset.id}.png`);

    // Skip work already done, so the script can be re-run to fill gaps.
    if (fs.existsSync(file) && !only.length) {
      console.log(`  [${i + 1}/${todo.length}] ${preset.id} — already present`);
      manifest.push(preset);
      continue;
    }

    process.stdout.write(`  [${i + 1}/${todo.length}] ${preset.id} ... `);
    try {
      await generateImage({
        prompt: promptFor(preset.setting),
        // Fixed seed per background: re-running reproduces the same art rather
        // than silently changing a background you already picked.
        seed: 1000 + preset.id.split('').reduce((a, c) => a + c.charCodeAt(0), 0),
        destPath: file,
        negative: BACKGROUND_NEGATIVE,
      });
      console.log('ok');
      manifest.push(preset);
    } catch (err) {
      console.log(`FAILED — ${(err as Error).message}`);
    }
  }

  const manifestPath = path.join(PATHS.backgrounds, 'backgrounds.json');
  const existing: Preset[] = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : [];
  const merged = [...existing.filter((e) => !manifest.some((m) => m.id === e.id)), ...manifest];
  fs.writeFileSync(manifestPath, JSON.stringify(merged, null, 2));

  console.log(`\n  ${merged.length} backgrounds in ${PATHS.backgrounds}\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
