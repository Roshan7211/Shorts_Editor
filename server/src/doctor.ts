import fs from 'node:fs';
import path from 'node:path';
import { ENV, PATHS } from './config.js';
import { FFMPEG, isFfmpegAvailable, pickEncoder } from './ffmpeg/run.js';
import { isPiperAvailable, listVoices, PIPER } from './providers/tts.js';
import { activeModelLabel, isLlmConfigured } from './providers/llm/index.js';
import { CAPTION_FONT } from './ffmpeg/captions.js';
import { isSegmentationAvailable } from './providers/segment.js';
import { isRhubarbAvailable } from './ffmpeg/puppet.js';
import { findChrome, isRenderer3dAvailable } from './render3d/driver.js';

/** `npm run doctor` — checks every external dependency and prints how to fix it. */

type Check = { name: string; ok: boolean; detail: string; fix?: string };

async function run(): Promise<void> {
  const checks: Check[] = [];

  const ffmpeg = await isFfmpegAvailable();
  checks.push({
    name: 'ffmpeg / ffprobe',
    ok: ffmpeg,
    detail: ffmpeg
      ? `${FFMPEG} (encoder: ${await pickEncoder()})`
      : 'not found in vendor/bin or on PATH',
    fix: [
      'mkdir -p vendor/bin && cd vendor/bin',
      'curl -fsSL -o ff.zip https://evermeet.cx/ffmpeg/getrelease/ffmpeg/zip && unzip -oq ff.zip',
      'curl -fsSL -o fp.zip https://evermeet.cx/ffmpeg/getrelease/ffprobe/zip && unzip -oq fp.zip',
      'chmod +x ffmpeg ffprobe && xattr -d com.apple.quarantine ffmpeg ffprobe',
    ].join('\n      '),
  });

  const piper = isPiperAvailable();
  const voices = listVoices();
  checks.push({
    name: 'Piper TTS',
    ok: piper && voices.length > 0,
    detail: piper
      ? voices.length
        ? `installed, voices: ${voices.join(', ')}`
        : 'installed but no voice models downloaded'
      : `not installed at ${PIPER.bin}`,
    fix: [
      'python3 -m venv vendor/piper-venv',
      'vendor/piper-venv/bin/pip install piper-tts',
      'vendor/piper-venv/bin/python -m piper.download_voices en_US-amy-medium --data-dir vendor/piper-voices',
    ].join('\n      '),
  });

  const font = path.join(PATHS.fonts, 'BebasNeue-Regular.ttf');
  const hasFont = fs.existsSync(font);
  checks.push({
    name: `Caption font (${CAPTION_FONT})`,
    ok: hasFont,
    detail: hasFont ? 'bundled (SIL OFL)' : 'missing',
    fix: 'curl -fsSL -o assets/fonts/BebasNeue-Regular.ttf https://github.com/google/fonts/raw/main/ofl/bebasneue/BebasNeue-Regular.ttf',
  });

  checks.push({
    name: 'Script model API key',
    ok: isLlmConfigured(),
    detail: isLlmConfigured()
      ? `${activeModelLabel()}`
      : `no key for LLM_PROVIDER=${ENV.llmProvider} (set GEMINI_API_KEY or ANTHROPIC_API_KEY)`,
    fix: 'cp .env.example .env  # then add GEMINI_API_KEY (or ANTHROPIC_API_KEY)',
  });

  const seg = isSegmentationAvailable();
  checks.push({
    name: 'Character segmentation (puppet mode)',
    ok: seg,
    detail: seg ? 'u2netp + onnxruntime ready' : 'not installed',
    fix: [
      'python3 -m venv vendor/seg-venv',
      'vendor/seg-venv/bin/pip install onnxruntime pillow numpy',
      'curl -fsSL -o vendor/seg-models/u2netp.onnx https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx',
    ].join('\n      '),
  });

  const rhubarb = isRhubarbAvailable();
  checks.push({
    name: 'Rhubarb lip sync (puppet mode)',
    ok: rhubarb,
    detail: rhubarb ? 'installed' : 'not installed — puppets will use idle motion only',
    fix: 'Download Rhubarb-Lip-Sync macOS release into vendor/rhubarb/',
  });

  const r3d = isRenderer3dAvailable();
  checks.push({
    name: '3D renderer (Chrome + WebGL)',
    ok: r3d,
    detail: r3d ? `using ${findChrome()}` : 'no Chrome/Chromium found',
    fix: 'Install Google Chrome — the renderer drives it headlessly via WebGL.',
  });

  const youtube = Boolean(ENV.youtubeClientId && ENV.youtubeClientSecret);
  checks.push({
    name: 'YouTube upload (optional)',
    ok: youtube,
    detail: youtube ? 'client credentials set' : 'not configured — upload button disabled',
    fix: 'Google Cloud Console → enable YouTube Data API v3 → OAuth desktop client → add to .env',
  });

  console.log('\n  Cartoon Shorts Generator — environment check\n');
  for (const c of checks) {
    console.log(`  ${c.ok ? 'OK  ' : 'MISS'}  ${c.name}: ${c.detail}`);
    if (!c.ok && c.fix) console.log(`        fix: ${c.fix}`);
  }

  // Only ffmpeg, Piper, and the API key actually block a render.
  const blocking = checks.slice(0, 4).filter((c) => !c.ok);
  console.log(
    blocking.length
      ? `\n  ${blocking.length} blocking issue(s) — the pipeline will fail until these are fixed.\n`
      : '\n  All required dependencies present.\n',
  );
}

void run();
