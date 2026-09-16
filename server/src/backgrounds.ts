import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from './config.js';

/**
 * The reusable background library.
 *
 * Backgrounds are generated once by `npm run backgrounds` and picked per video,
 * rather than generated per render. That removes the slowest and least
 * predictable step from every job, and lets you choose from art you have
 * actually looked at.
 */

export interface Background {
  id: string;
  name: string;
  group: string;
  setting: string;
  /** URL the web app can preview. */
  url: string;
}

export function listBackgrounds(): Background[] {
  const manifest = path.join(PATHS.backgrounds, 'backgrounds.json');
  if (!fs.existsSync(manifest)) return [];

  try {
    const entries = JSON.parse(fs.readFileSync(manifest, 'utf8')) as Omit<Background, 'url'>[];
    return entries
      .filter((e) => fs.existsSync(path.join(PATHS.backgrounds, `${e.id}.png`)))
      .map((e) => ({ ...e, url: `/media/_backgrounds/${e.id}.png` }))
      .sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));
  } catch {
    return [];
  }
}

/** Absolute path for a background id, or null when it isn't in the library. */
export function backgroundPath(id: string | undefined): string | null {
  if (!id) return null;
  const file = path.join(PATHS.backgrounds, `${path.basename(id)}.png`);
  return fs.existsSync(file) ? file : null;
}
