import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from './config.js';
import { ffmpeg, ffprobe, probeDuration, probeResolution } from './ffmpeg/run.js';
import { assembleAsmr, extractLastFrame, ingestFlowClip, SEAM_SECONDS } from './ffmpeg/asmr.js';

/**
 * Exercises the Flow media path end to end with no API key and no spend.
 *
 * The plan stage is a single structured LLM call and is not what breaks; the
 * filter graphs are. This stands in two synthetic clips for the ones you would
 * download from Flow — deliberately landscape, deliberately different lengths,
 * one of them silent — and checks that ingest crops them to vertical, that the
 * last frame comes out, and that the crossfade join produces the arithmetic
 * length it should.
 *
 *   npm run smoke:flow
 */

const OUT = path.join(PATHS.output, '_flow-smoke');

/** A stand-in for a Flow download: 16:9, with or without an audio track. */
async function fakeFlowClip(args: {
  destPath: string;
  seconds: number;
  hz: number;
  silent?: boolean;
}) {
  const { destPath, seconds, hz, silent } = args;
  const inputs = [
    '-f', 'lavfi', '-i', `testsrc2=size=1280x720:rate=30:duration=${seconds}`,
  ];
  if (!silent) {
    inputs.push('-f', 'lavfi', '-i', `sine=frequency=${hz}:duration=${seconds}`);
  }
  await ffmpeg([
    ...inputs,
    '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p',
    ...(silent ? [] : ['-c:a', 'aac']),
    '-t', String(seconds),
    destPath,
  ]);
}

async function streamCount(file: string, kind: 'v' | 'a'): Promise<number> {
  const out = await ffprobe([
    '-v', 'error',
    '-select_streams', kind,
    '-show_entries', 'stream=index',
    '-of', 'csv=p=0',
    file,
  ]);
  return out.split('\n').filter(Boolean).length;
}

function check(label: string, ok: boolean, detail: string) {
  console.log(`  ${ok ? '✓' : '✗'} ${label} — ${detail}`);
  if (!ok) process.exitCode = 1;
}

async function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });

  console.log('\nFlow media smoke\n');

  // Two shots of different lengths, the second silent — both cases the real
  // thing produces, since Veo occasionally returns a clip with no audio.
  const sources = [
    { seconds: 6, hz: 320, silent: false },
    { seconds: 4, hz: 480, silent: true },
  ];

  const ingested: { path: string; duration: number; hasAudio: boolean }[] = [];

  for (const [i, spec] of sources.entries()) {
    const raw = path.join(OUT, `raw-${i + 1}.mp4`);
    await fakeFlowClip({ destPath: raw, ...spec });

    const result = await ingestFlowClip({
      sourcePath: raw,
      destPath: path.join(OUT, `shot-0${i + 1}.mp4`),
    });
    ingested.push(result);

    const res = await probeResolution(result.path);
    check(
      `shot ${i + 1} cropped to vertical`,
      res.width === 1080 && res.height === 1920,
      `${res.width}x${res.height}`,
    );
    check(
      `shot ${i + 1} kept its length`,
      Math.abs(result.duration - spec.seconds) < 0.2,
      `${result.duration.toFixed(2)}s (source ${spec.seconds}s)`,
    );
    check(
      `shot ${i + 1} has an audio track`,
      (await streamCount(result.path, 'a')) === 1,
      spec.silent ? 'silence added for the silent drop' : 'original audio kept',
    );
    check(
      `shot ${i + 1} audio flagged correctly`,
      result.hasAudio === !spec.silent,
      `hasAudio=${result.hasAudio}`,
    );

    const frame = await extractLastFrame({
      clipPath: result.path,
      destPath: path.join(OUT, `shot-0${i + 1}-last.jpg`),
    });
    check(
      `shot ${i + 1} last frame extracted`,
      fs.existsSync(frame) && fs.statSync(frame).size > 1000,
      `${(fs.statSync(frame).size / 1024).toFixed(0)}kb`,
    );
  }

  const durations = ingested.map((c) => c.duration);
  const clipPaths = ingested.map((c) => c.path);

  // Default: hard cuts, so nothing overlaps and the lengths simply add up.
  const cutTotal = durations.reduce((a, b) => a + b, 0);
  const cutOnly = await assembleAsmr({
    clipPaths,
    durations,
    destPath: path.join(OUT, 'final-cuts.mp4'),
  });
  const cutActual = await probeDuration(cutOnly.path);
  check(
    'hard cut join keeps the full length',
    Math.abs(cutActual - cutTotal) < 0.35,
    `${cutActual.toFixed(2)}s, expected ~${cutTotal.toFixed(2)}s (no overlap)`,
  );

  // A 'continue' join overlaps by the seam, so the total shortens by exactly that.
  const blendTotal = cutTotal - SEAM_SECONDS * (durations.length - 1);
  const final = await assembleAsmr({
    clipPaths,
    durations,
    seams: durations.slice(1).map(() => SEAM_SECONDS),
    destPath: path.join(OUT, 'final.mp4'),
  });

  const actual = await probeDuration(final.path);
  check(
    'blended join matches the crossfade arithmetic',
    Math.abs(actual - blendTotal) < 0.35,
    `${actual.toFixed(2)}s, expected ~${blendTotal.toFixed(2)}s (${SEAM_SECONDS}s seam)`,
  );
  check('final has video and audio', (await streamCount(final.path, 'a')) === 1, 'one audio stream');

  const res = await probeResolution(final.path);
  check('final is 1080x1920', res.width === 1080 && res.height === 1920, `${res.width}x${res.height}`);

  console.log(`\n  Output → ${OUT}\n`);
}

main().catch((err) => {
  console.error('\n  Failed:', err instanceof Error ? err.message : err, '\n');
  process.exit(1);
});
