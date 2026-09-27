import fs from 'node:fs';

/** Where Chrome lives on a Mac. Ads are drawn, previewed and captured in it, headless. */
const CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
];

export function findChrome(): string | null {
  return CANDIDATES.find((p) => fs.existsSync(p)) ?? null;
}
