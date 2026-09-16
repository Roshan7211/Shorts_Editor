import { availableAvatars } from './settings.js';
import { listDances } from './reels/dances.js';
import { planBeats } from './reels/beats.js';
import { createReel, runReel, validateSpec, normaliseSpec, REEL_DEFAULTS } from './reels/render.js';
import { loadReel, reelDir } from './reels/store.js';

/**
 * Renders a short multi-move reel and prints what the renderer resolved.
 *
 * The point is the numbers, not the picture. Two things can be silently wrong
 * and still look like dancing: a clip retimed off the beat, and a move change
 * landing anywhere other than a bar line. Both are asserted here.
 */

async function main() {
  const avatar = availableAvatars()[0];
  const library = listDances();

  if (!avatar) throw new Error('No .vrm files in assets/avatars.');
  if (!library.length) throw new Error('No dance clips — see assets/dances/README.md.');

  // Enough candidates for the ranking to have something to choose between,
  // without paying for a retarget of the whole library in a smoke test.
  const candidates = library.slice(0, Math.min(6, library.length));

  const spec = normaliseSpec({
    ...REEL_DEFAULTS,
    avatar,
    dances: candidates.map((d) => d.id),
    bpm: 100,
    bars: 8,
    barsPerMove: 2,
    barsPerShot: 4,
  });

  const problems = validateSpec(spec);
  if (problems.length) throw new Error(problems.join(' '));

  const { grid } = planBeats(spec);
  console.log(`\n  avatar     ${avatar}`);
  console.log(`  candidates ${candidates.length} of ${library.length}`);
  console.log(`  grid       ${grid.bars} bars @ ${spec.bpm} BPM = ${grid.duration.toFixed(3)}s / ${grid.frames} frames`);
  console.log(`  structure  ${grid.phrases} moves, ${grid.shots} camera setups\n`);

  const reel = createReel(spec);
  await runReel(reel.id);

  const done = loadReel(reel.id);
  if (!done) throw new Error('Reel vanished mid-render.');
  if (done.stage === 'failed') throw new Error(done.error ?? 'Render failed.');
  if (!done.sync) throw new Error('The renderer never reported a choreography.');

  const { clips, arrangement } = done.sync;

  console.log('  ranked by apparent motion energy (rad/s x playback rate):\n');
  for (const c of [...clips].sort((a, b) => b.energy * b.timeScale - a.energy * a.timeScale)) {
    const used = arrangement.includes(c.clip) ? '*' : ' ';
    console.log(
      `   ${used} ${(c.energy * c.timeScale).toFixed(3)}  ${c.clip}` +
        `  (${c.clipDuration.toFixed(2)}s, ${c.beatsPerLoop} beats, ${c.timeScale.toFixed(3)}x)`,
    );
  }

  console.log(`\n  arrangement  ${arrangement.join(' -> ')}`);

  // Every clip's loop must be a whole number of beats, or the move drifts
  // against the bar and lands on the off-beat every second repeat.
  for (const c of clips) {
    const want = (c.beatsPerLoop * 60) / spec.bpm;
    const drift = Math.abs(c.loopSeconds - want);
    if (drift > 1e-6) throw new Error(`${c.clip}: loop is ${drift}s off the beat grid.`);
  }

  // Move changes have to land on a bar line. Phrase length is bars x seconds
  // per bar by construction, so this checks the reel divides into whole moves.
  const phraseSeconds = done.grid.secondsPerBar * spec.barsPerMove;
  const phrases = done.grid.duration / phraseSeconds;
  if (Math.abs(phrases - Math.round(phrases)) > 1e-6) {
    throw new Error(`Reel is ${phrases} phrases — moves would be cut off mid-slot.`);
  }
  if (arrangement.length !== done.grid.phrases) {
    throw new Error(`Arranged ${arrangement.length} moves for ${done.grid.phrases} phrases.`);
  }

  console.log(`  phrases      ${phrases.toFixed(3)} (whole) at ${phraseSeconds.toFixed(2)}s each`);
  console.log(`  video        ${reelDir(done.id)}/final.mp4\n`);
}

main().catch((err) => {
  console.error('\n  ' + (err instanceof Error ? err.message : String(err)) + '\n');
  process.exit(1);
});
