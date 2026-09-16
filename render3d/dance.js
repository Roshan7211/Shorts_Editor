import * as THREE from 'three';

/**
 * Beat-locked dance playback.
 *
 * The sync is one idea: a Mixamo dance loop represents some whole number of
 * musical beats, so playing it at `clipLength / (beats * secondsPerBeat)` puts
 * its own downbeat on the song's downbeat and keeps it there. Nothing here
 * tracks or corrects — it is a closed-form phase, evaluated fresh every frame
 * from the global clock, which is what makes a render reproducible and lets
 * camera cuts happen mid-move without disturbing the performance.
 *
 * The clip's length is only known here, after the FBX is loaded, which is why
 * the retiming lives in the renderer rather than in the plan.
 */

/**
 * Assumed authoring tempo, used only when nobody has said how many beats a clip
 * is. Mixamo's dance library clusters around this, and the guess is rounded to
 * whole bars afterwards, so being 10 BPM out usually lands on the same answer.
 */
const ASSUMED_CLIP_BPM = 120;

/**
 * Retiming band. Outside roughly this range a dance stops reading as the same
 * move — under 0.5x the weight goes out of it, over 2x the limbs blur — so a
 * guess that lands outside is treated as a wrong guess and re-rounded rather
 * than obeyed.
 */
const MIN_SCALE = 0.5;
const MAX_SCALE = 2.0;

/**
 * Works out how many beats of music one loop of the clip should occupy, and the
 * playback rate that makes that true.
 *
 * A pinned `beatsPerLoop` is obeyed exactly — the point of pinning it is
 * control, and the resolved numbers are reported back so a bad value is visible
 * rather than silently corrected into something else.
 */
export function resolveDanceSync(clipDuration, dance) {
  const secondsPerBeat = 60 / dance.bpm;
  const perBar = Math.max(1, dance.beatsPerBar);
  const scaleFor = (beats) => clipDuration / (beats * secondsPerBeat);

  let beats;
  if (dance.beatsPerLoop) {
    beats = dance.beatsPerLoop;
  } else {
    // Round to whole bars, not whole beats. A loop that is 7 beats long drifts
    // against the bar line every repeat, so every second pass of the move lands
    // on an off-beat — far more noticeable than a few percent of tempo error.
    const guessed = (clipDuration * ASSUMED_CLIP_BPM) / 60;
    beats = Math.max(perBar, Math.round(guessed / perBar) * perBar);

    while (scaleFor(beats) > MAX_SCALE && beats < 64) beats += perBar;
    while (scaleFor(beats) < MIN_SCALE && beats > perBar) beats -= perBar;
  }

  const timeScale = scaleFor(beats);
  return {
    clip: dance.clip,
    clipDuration,
    beatsPerLoop: beats,
    timeScale,
    // Equal to beats * secondsPerBeat by construction, but computed from the
    // rate actually applied so the report can't disagree with the render.
    loopSeconds: clipDuration / timeScale,
  };
}

/**
 * Where inside the clip's own timeline the dance sits at `globalT`.
 *
 * Every candidate clip is evaluated at its own phase from the same global
 * clock, which is what lets a move change mid-reel enter *already in flow* on
 * the correct beat rather than restarting from its first frame. Wrapped into
 * one clip length so the value stays positive when the phase offset runs the
 * dance early, and so precision doesn't degrade over a long reel.
 */
export function clipTime(globalT, sync, dance) {
  const shifted = globalT - (dance.phaseOffset ?? 0);
  const raw = shifted * sync.timeScale;
  const d = sync.clipDuration;
  return ((raw % d) + d) % d;
}

/**
 * Deterministic shuffle. A seeded integer hash rather than Math.random, because
 * a re-render has to be frame-identical to the last one.
 */
function shuffled(items, seed) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const h = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453;
    const j = Math.floor((((h % 1) + 1) % 1) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Decides which move plays on which phrase.
 *
 * `energy` is the interesting one and is what "pick the best moves" means here:
 * take the highest-scoring clips available and play them in ascending order, so
 * the reel escalates and the biggest move lands on the last phrase. That is an
 * ordinary choreographic shape and it is the one that survives being watched on
 * a loop — opening on the peak leaves nowhere to go.
 *
 * Scores come from the retarget (see `loadMixamoClip`), so the ranking reflects
 * the motion the avatar actually performs, at the tempo it will be played at.
 */
export function resolveArrangement(scored, phrases, mode = 'energy') {
  if (!scored.length) return [];

  const names = scored.map((s) => s.clip);
  if (mode === 'order') {
    return Array.from({ length: phrases }, (_, i) => names[i % names.length]);
  }

  if (mode === 'shuffle') {
    const bag = shuffled(names, phrases);
    const out = [];
    for (let i = 0; i < phrases; i++) {
      const pick = bag[i % bag.length];
      // Re-rotate rather than repeat when a cycle boundary would stutter.
      out.push(pick === out[out.length - 1] && bag.length > 1
        ? bag[(i + 1) % bag.length]
        : pick);
    }
    return out;
  }

  // Apparent energy, not native: a clip retimed to 1.3x genuinely moves faster
  // on screen, and that is what the ranking is trying to capture.
  const ranked = scored
    .slice()
    .sort((a, b) => a.energy * a.timeScale - b.energy * b.timeScale);

  // The best `phrases` clips, still in ascending order so the reel builds.
  const chosen = ranked.slice(Math.max(0, ranked.length - phrases));
  return Array.from({ length: phrases }, (_, i) => {
    // More phrases than clips: repeat the set, but keep restarting from the
    // calmest so each pass still climbs instead of sawing at random.
    const c = chosen[i % chosen.length];
    return c.clip;
  });
}

/**
 * Which move is playing at `globalT`, and the crossfade into it.
 *
 * Phrase boundaries are on the raw bar grid, not the phase-shifted one: the bar
 * grid is where the music's downbeats are, while the phase offset only corrects
 * for a clip whose loop does not start on its own downbeat.
 */
export function choreographyAt(globalT, dance, arrangement) {
  const current = arrangement[arrangement.length - 1];
  if (arrangement.length <= 1) return { from: current, to: current, blend: 1 };

  const secondsPerBar = (60 / dance.bpm) * dance.beatsPerBar;
  const phrase = secondsPerBar * dance.barsPerMove;
  const t = Math.max(0, globalT);
  const index = Math.min(Math.floor(t / phrase), arrangement.length - 1);
  const into = t - index * phrase;

  const to = arrangement[index];
  const from = arrangement[Math.max(index - 1, 0)];
  const blendSeconds = dance.blendSeconds ?? 0;

  // Short, and it starts on the downbeat rather than straddling it. Both clips
  // are already phase-locked to the same grid, so the incoming move enters at
  // its correct beat and the overlap reads as a transition, not a stumble.
  if (index === 0 || from === to || blendSeconds <= 0 || into >= blendSeconds) {
    return { from: to, to, blend: 1 };
  }
  const k = into / blendSeconds;
  return { from, to, blend: k * k * (3 - 2 * k) };
}

/**
 * A decaying pulse on every beat, stronger on the bar line.
 *
 * This is the cheapest thing in the whole feature and does the most work: a
 * couple of percent of camera push on the beat reads as "cut to the music" even
 * where the retargeted body is a frame or two loose. Exponential rather than
 * linear so it's a hit, not a throb.
 */
export function beatPulse(globalT, dance) {
  const secondsPerBeat = 60 / dance.bpm;
  const since = globalT - (dance.phaseOffset ?? 0);
  const index = Math.floor(since / secondsPerBeat);
  const into = since - index * secondsPerBeat;
  const perBar = Math.max(1, dance.beatsPerBar);
  const onDownbeat = ((index % perBar) + perBar) % perBar === 0;
  return Math.exp(-into * 9) * (onDownbeat ? 1 : 0.42);
}

function fitDistance(camera, fovDeg, height) {
  const vFov = THREE.MathUtils.degToRad(fovDeg);
  return height / 2 / Math.tan(vFov / 2);
}

/**
 * Framings, in units of the avatar's own height so a 1.3m panda and a 1.7m
 * human frame the same.
 *
 *   span     vertical field at the subject's depth
 *   targetY  what the camera looks at — *below* the body's centre, which is
 *            what lifts the dancer into the top two-thirds of the frame
 *   camY     camera height
 *   yaw      angle off the subject's front
 *
 * At 9:16 the vertical field is always the binding constraint, so width is not
 * specified: it follows as span x 0.5625.
 */
const FRAMINGS = {
  full:     { fov: 40, span: 1.55, targetY: 0.44, camY: 0.54, yaw: 0.10 },
  wideFull: { fov: 42, span: 2.10, targetY: 0.42, camY: 0.58, yaw: -0.24 },
  medium:   { fov: 34, span: 1.02, targetY: 0.62, camY: 0.76, yaw: 0.16 },
  lowHero:  { fov: 46, span: 1.62, targetY: 0.42, camY: 0.15, yaw: 0.20 },
  orbit:    { fov: 40, span: 1.60, targetY: 0.44, camY: 0.50, yaw: 0 },
};

/**
 * Instagram paints the caption, the username and the action rail over the
 * frame. Sliding the subject a little left of centre keeps the dancer clear of
 * the buttons without letting them look off-centre.
 */
const LEFT_BIAS = 0.06;

export function frameDanceCamera(camera, shot, t, globalT, actor, dance, eye) {
  const pulse = beatPulse(globalT, dance);
  // Slow drift across the shot, so a hold isn't a locked-off tripod.
  //
  // In and back out rather than a one-way ramp: a reel autoplays on repeat, and
  // with a single camera held across the whole reel a linear push leaves the
  // last frame several percent tighter than the first, which reads as a jolt
  // every time it wraps. A cycle starts and ends at the same place.
  const cycle = Math.min(t / Math.max(shot.duration, 0.1), 1);
  const push = 1 - 0.03 * (1 - Math.cos(cycle * 2 * Math.PI)) / 2;
  const target = new THREE.Vector3();

  if (shot.type === 'closeup') {
    // Framed on the head bone as it moves. A dance throws the head around far
    // more than dialogue does, and a closeup framed on the rest pose spends
    // half the shot looking at an empty patch of backdrop.
    camera.fov = 30;
    const dist = fitDistance(camera, 30, actor.headSize * 2.1) * push * (1 - 0.02 * pulse);
    camera.position.set(eye.x + Math.sin(0.2) * dist, eye.y + 0.02, eye.z + Math.cos(0.2) * dist);
    target.set(eye.x, eye.y - actor.headSize * 0.14, eye.z);
  } else {
    const f = FRAMINGS[shot.type] ?? FRAMINGS.full;
    const top = actor.topY;
    // The orbit shot sweeps its yaw across the shot instead of holding one.
    const yaw = shot.type === 'orbit'
      ? -0.38 + 0.76 * Math.min(t / Math.max(shot.duration, 0.1), 1)
      : f.yaw;

    const dist = fitDistance(camera, f.fov, f.span * top) * push * (1 - 0.022 * pulse);
    camera.fov = f.fov;
    camera.position.set(
      Math.sin(yaw) * dist,
      f.camY * top + 0.012 * top * pulse,
      Math.cos(yaw) * dist,
    );
    // Frame width at the subject's depth, from the 9:16 aspect.
    target.set(f.span * top * 0.5625 * LEFT_BIAS, f.targetY * top, 0);
  }

  camera.lookAt(target);
  camera.updateProjectionMatrix();
}
