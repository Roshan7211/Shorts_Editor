import { FFMPEG, isFfmpegAvailable } from './ffmpeg/run.js';
import { isKokoroAvailable, isMusicAvailable } from './marketing/audio.js';
import { findAdb, findFlutter } from './marketing/capture.js';
import { findChrome } from './marketing/chrome.js';

/** `npm run doctor` — checks every external dependency and prints how to fix it. */

type Check = { name: string; ok: boolean; detail: string; fix?: string; optional?: boolean };

async function run(): Promise<void> {
  const checks: Check[] = [];

  const ffmpeg = await isFfmpegAvailable();
  checks.push({
    name: 'ffmpeg / ffprobe',
    ok: ffmpeg,
    detail: ffmpeg ? FFMPEG : 'not found in vendor/bin or on PATH',
    fix: [
      'mkdir -p vendor/bin && cd vendor/bin',
      'curl -fsSL -o ff.zip https://evermeet.cx/ffmpeg/getrelease/ffmpeg/zip && unzip -oq ff.zip',
      'curl -fsSL -o fp.zip https://evermeet.cx/ffmpeg/getrelease/ffprobe/zip && unzip -oq fp.zip',
      'chmod +x ffmpeg ffprobe && xattr -d com.apple.quarantine ffmpeg ffprobe',
    ].join('\n      '),
  });

  const chrome = findChrome();
  checks.push({
    name: 'Google Chrome',
    ok: Boolean(chrome),
    detail: chrome ?? 'not found in /Applications',
    fix: 'Install Google Chrome: ads are drawn, previewed and captured in it, headless.',
  });

  checks.push({
    name: 'Voice + soundtrack',
    ok: isKokoroAvailable() && isMusicAvailable(),
    detail: isKokoroAvailable() ? 'Kokoro and the soundtrack engine installed' : 'not installed — ads can only be silent',
    fix: 'npm run setup:marketing',
  });

  const flutter = findFlutter();
  checks.push({
    name: 'Flutter (optional)',
    ok: Boolean(flutter),
    optional: true,
    detail: flutter ?? 'not found — Flutter apps can still be captured from an existing web build',
  });

  const adb = findAdb();
  checks.push({
    name: 'adb (optional)',
    ok: Boolean(adb),
    optional: true,
    detail: adb ?? 'not found — Android capture unavailable',
  });

  console.log('\n  Marketing — environment check\n');
  for (const c of checks) {
    console.log(`  ${c.ok ? 'OK  ' : c.optional ? '--  ' : 'MISS'}  ${c.name}: ${c.detail}`);
    if (!c.ok && c.fix) console.log(`        fix: ${c.fix}`);
  }
  const missing = checks.filter((c) => !c.ok && !c.optional).length;
  console.log(missing ? `\n  ${missing} required item(s) missing.\n` : '\n  Everything required is installed.\n');
  process.exitCode = missing ? 1 : 0;
}

void run();
