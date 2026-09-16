import fs from 'node:fs';
import path from 'node:path';
import { PATHS, STYLE_PRESETS, VIDEO } from './config.js';
import { buildScenePrompt, generateStyledImage } from './providers/image.js';
import { synthesize } from './providers/tts.js';
import { renderKenBurnsClip, moveForScene } from './ffmpeg/kenburns.js';
import { cuesFromTimings, writeAssFile, type CaptionCue } from './ffmpeg/captions.js';
import { assembleVideo } from './ffmpeg/assemble.js';
import { probeDuration, probeResolution } from './ffmpeg/run.js';
import type { CastConfig } from './types.js';

/**
 * `npm run smoke` — exercises everything except the LLM, so the media pipeline
 * can be verified without an API key or any spend. Writes to output/_smoke.
 */

const CAST: CastConfig = {
  stylePresetId: STYLE_PRESETS[0]!.id,
  lockedAt: new Date().toISOString(),
  members: [
    {
      id: 'bruno',
      name: 'Bruno',
      description:
        'a stout brown bear in a too-small hi-vis vest, tiny round sunglasses, permanently smug expression',
      seed: 424242,
      kind: 'boy',
      avatar: '',
      voice: 'en_US-ryan-high',
      voiceRate: 1.0,
      persona: 'confidently wrong about everything',
      referenceImage: null,
    },
    {
      id: 'pip',
      name: 'Pip',
      description:
        'a small nervous grey rabbit with enormous glasses and a clipboard, ears permanently flattened',
      seed: 818181,
      kind: 'girl',
      avatar: '',
      voice: 'en_GB-jenny_dioco-medium',
      voiceRate: 1.0,
      persona: 'exasperated fact-checker',
      referenceImage: null,
    },
  ],
};

const SCENES = [
  {
    speakerId: 'bruno',
    onScreen: ['bruno'],
    emotion: 'smug',
    narration: 'Wombats make square poop because they have square butts. Obviously.',
    imagePrompt: 'Bruno gesturing confidently at a diagram, chest puffed out, mid-explanation',
  },
  {
    speakerId: 'pip',
    onScreen: ['pip', 'bruno'],
    emotion: 'annoyed',
    narration: 'That is not it. Their intestines shape it. Their behinds are perfectly normal.',
    imagePrompt: 'Pip holding up the clipboard, unimpressed, while Bruno deflates beside her',
  },
];

async function main() {
  const style = STYLE_PRESETS[0]!;
  const memberOf = (id: string) => CAST.members.find((m) => m.id === id)!;
  const dir = path.join(PATHS.output, '_smoke');
  fs.rmSync(dir, { recursive: true, force: true });
  for (const sub of ['images', 'audio', 'clips']) {
    fs.mkdirSync(path.join(dir, sub), { recursive: true });
  }

  const clipPaths: string[] = [];
  const audioPaths: string[] = [];
  const cues: CaptionCue[] = [];
  let offset = 0;

  for (const [i, scene] of SCENES.entries()) {
    const tag = `scene-${String(i + 1).padStart(2, '0')}`;
    console.log(`\n[${tag}] image...`);
    const imagePath = path.join(dir, 'images', `${tag}.png`);
    await generateStyledImage({
      style,
      prompt: buildScenePrompt({
        scenePrompt: scene.imagePrompt,
        cast: CAST,
        onScreen: scene.onScreen,
        style,
      }),
      seed: memberOf(scene.onScreen[0]!).seed,
      destPath: imagePath,
      onAttempt: (a, m) => a > 1 && console.log(`  retry ${a}/${m}`),
    });
    const res = await probeResolution(imagePath);
    console.log(`  ok — ${res.width}x${res.height}, ${(fs.statSync(imagePath).size / 1024).toFixed(0)}kb`);

    console.log(`[${tag}] dialogue...`);
    const audioPath = path.join(dir, 'audio', `${tag}.wav`);
    const speaker = memberOf(scene.speakerId);
    const { duration, timings } = await synthesize({
      text: scene.narration,
      destPath: audioPath,
      voice: speaker.voice,
      lengthScale: speaker.voiceRate,
    });
    console.log(`  ok — ${speaker.name} (${speaker.voice}), ${duration.toFixed(2)}s, ${timings.length} words`);

    console.log(`[${tag}] ken burns (${moveForScene(i)})...`);
    const clipPath = path.join(dir, 'clips', `${tag}.mp4`);
    await renderKenBurnsClip({ imagePath, destPath: clipPath, duration, move: moveForScene(i) });
    const clipRes = await probeResolution(clipPath);
    const clipDur = await probeDuration(clipPath);
    console.log(`  ok — ${clipRes.width}x${clipRes.height}, ${clipDur.toFixed(2)}s`);

    clipPaths.push(clipPath);
    audioPaths.push(audioPath);
    cues.push(...cuesFromTimings(timings, offset));
    offset += duration;
  }

  console.log('\n[assemble] captions + grade + mux...');
  const assPath = writeAssFile(cues, path.join(dir, 'captions.ass'));
  const finalPath = path.join(dir, 'final.mp4');
  await assembleVideo({
    clipPaths,
    audioPaths,
    assPath,
    musicPath: null,
    destPath: finalPath,
    style,
    workDir: dir,
  });

  const finalRes = await probeResolution(finalPath);
  const finalDur = await probeDuration(finalPath);
  const sizeMb = fs.statSync(finalPath).size / 1024 / 1024;

  const ok =
    finalRes.width === VIDEO.width && finalRes.height === VIDEO.height && finalDur > 1;

  console.log(`\n  final.mp4 → ${finalRes.width}x${finalRes.height}, ${finalDur.toFixed(2)}s, ${sizeMb.toFixed(1)}MB`);
  console.log(`  ${finalPath}`);
  console.log(ok ? '\n  SMOKE TEST PASSED\n' : '\n  SMOKE TEST FAILED — unexpected output format\n');
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error('\n  SMOKE TEST FAILED\n', err instanceof Error ? err.message : err, '\n');
  process.exit(1);
});
