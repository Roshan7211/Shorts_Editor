import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';

/**
 * The dance clip library.
 *
 * Dances live in their own folder rather than assets/motions, and the split is
 * load-bearing: `discoverMotions()` claims files from assets/motions by
 * filename into emotion slots, so a dance dropped in there would silently
 * become somebody's "happy" reaction in a dialogue short.
 *
 * assets/motions is still scanned for anything obviously a dance, so a clip you
 * already downloaded works today without being moved.
 */

const DANCES_DIR = path.join(PATHS.assets, 'dances');

export interface DanceClip {
  id: string;
  name: string;
  /** Absolute path on disk. */
  file: string;
  source: 'dances' | 'motions';
}

function scan(dir: string, source: DanceClip['source'], filter?: (name: string) => boolean) {
  let files: string[] = [];
  try {
    files = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.fbx'));
  } catch {
    return [];
  }
  return files
    .filter((f) => !filter || filter(f.toLowerCase()))
    .map((f) => ({
      id: path.basename(f, path.extname(f)),
      name: path.basename(f, path.extname(f)),
      file: path.join(dir, f),
      source,
    }));
}

export function listDances(): DanceClip[] {
  const own = scan(DANCES_DIR, 'dances');
  const claimed = new Set(own.map((d) => d.id.toLowerCase()));
  const borrowed = scan(PATHS.motions, 'motions', (n) => n.includes('danc'))
    .filter((d) => !claimed.has(d.id.toLowerCase()));

  return [...own, ...borrowed].sort((a, b) => a.name.localeCompare(b.name));
}

export function danceById(id: string): DanceClip | null {
  return listDances().find((d) => d.id === id) ?? null;
}

/** Audio files eligible to be muxed in. Only ever read from assets/music. */
export function listTracks(): string[] {
  try {
    return fs
      .readdirSync(PATHS.music)
      .filter((f) => /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(f))
      .sort();
  } catch {
    return [];
  }
}
