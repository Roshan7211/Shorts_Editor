import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(here, '..', '..');

/**
 * Load .env from the repo root explicitly: npm runs workspace scripts with
 * cwd set to server/, so a bare `dotenv/config` would look for server/.env.
 */
dotenv.config({ path: path.join(ROOT, '.env') });

export const PATHS = {
  root: ROOT,
  /** One folder per ad: `output/ad-*`. */
  output: path.join(ROOT, 'output'),
  /** Bundled fonts and the store badges. */
  assets: path.join(ROOT, 'assets'),
  fonts: path.join(ROOT, 'assets', 'fonts'),
  /** ffmpeg, Kokoro and the Python environment — installed, not committed. */
  vendor: path.join(ROOT, 'vendor'),
};

fs.mkdirSync(PATHS.output, { recursive: true });

export const ENV = {
  // 8787 is deliberately avoided — another long-running app on this machine
  // already binds it. Override with PORT if 8788 ever collides too.
  port: Number(process.env.PORT ?? 8788),
};
