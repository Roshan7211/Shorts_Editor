import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from './config.js';

/**
 * Deletes old job folders so downloads do not fill the disk.
 *
 * A single 52-minute source is around 600MB, and every clip job keeps its own
 * copy so it stays re-cuttable without re-downloading. That is the right
 * trade-off for a week and the wrong one forever.
 *
 * Age is taken from the newest file in a folder, not the folder's own mtime:
 * on macOS a directory's mtime only moves when its immediate children change,
 * so a project edited daily through files one level down would otherwise look
 * untouched and be deleted while in use.
 */

const DAY = 24 * 60 * 60 * 1000;

/** Job folders this may remove. Anything else in output/ is left alone. */
const PREFIXES = ['clip-', 'edit-', 'reel-', 'flow-', 'photo-'];

export const RETENTION_DAYS = Number(process.env.RETENTION_DAYS ?? 7);

function newestMtime(dir: string): number {
  let newest = 0;
  const walk = (d: string, depth: number) => {
    if (depth > 3) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      try {
        const st = fs.statSync(full);
        if (st.mtimeMs > newest) newest = st.mtimeMs;
        if (e.isDirectory()) walk(full, depth + 1);
      } catch {
        /* vanished mid-scan */
      }
    }
  };
  walk(dir, 0);
  return newest;
}

function folderSize(dir: string): number {
  let total = 0;
  const walk = (d: string, depth: number) => {
    if (depth > 3) return;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(d, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const full = path.join(d, e.name);
      try {
        if (e.isDirectory()) walk(full, depth + 1);
        else total += fs.statSync(full).size;
      } catch {
        /* vanished mid-scan */
      }
    }
  };
  walk(dir, 0);
  return total;
}

export interface SweepResult {
  removed: string[];
  freedBytes: number;
  keptCount: number;
}

/** One pass. `dryRun` reports what would go without touching anything. */
export function sweep(days = RETENTION_DAYS, dryRun = false): SweepResult {
  const result: SweepResult = { removed: [], freedBytes: 0, keptCount: 0 };
  if (!Number.isFinite(days) || days <= 0) return result;
  if (!fs.existsSync(PATHS.output)) return result;

  const cutoff = Date.now() - days * DAY;
  for (const entry of fs.readdirSync(PATHS.output, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (!PREFIXES.some((p) => entry.name.startsWith(p))) continue;

    const dir = path.join(PATHS.output, entry.name);
    const newest = newestMtime(dir);
    // A folder we cannot read the age of is left alone rather than guessed at.
    if (!newest || newest >= cutoff) {
      result.keptCount += 1;
      continue;
    }
    const size = folderSize(dir);
    if (!dryRun) {
      try {
        fs.rmSync(dir, { recursive: true, force: true });
      } catch {
        result.keptCount += 1;
        continue;
      }
    }
    result.removed.push(entry.name);
    result.freedBytes += size;
  }
  return result;
}

const gb = (n: number) => (n / 1024 / 1024 / 1024).toFixed(2);

/**
 * Runs a sweep now and then daily.
 *
 * `unref` on the timer so an idle cleanup schedule never keeps the process
 * alive on its own.
 */
export function startCleanup() {
  if (RETENTION_DAYS <= 0) {
    console.log('  Cleanup                      → disabled (RETENTION_DAYS=0)');
    return;
  }
  const run = () => {
    const r = sweep();
    if (r.removed.length) {
      console.log(
        `  Cleanup: removed ${r.removed.length} folder(s) older than ` +
          `${RETENTION_DAYS} days, freeing ${gb(r.freedBytes)}GB`,
      );
    }
  };
  run();
  const timer = setInterval(run, DAY);
  timer.unref();
  console.log(`  Cleanup                      → jobs older than ${RETENTION_DAYS} days`);
}
