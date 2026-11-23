/*
 * Bodge builds a scissor lift: Watch It Change #2, told the way @unnecessaryengineering's umbrella video is (the
 * problem already happening at frame 0; each fix assembled on screen; each problem acted out; a wide reveal for
 * "We've invented…"; the last shot matching the first, so it loops), but shot WIDE with FEW CUTS (Roshan, 2 Nov 2026:
 * "keep the camera wide to see full machine and with fewer cuts"): twelve slow, always-moving shots, every one with
 * the whole machine, Bodge and the shelves in frame.
 *
 * Lines (script.js), and where: 0-3 under the tin, on the floor and then up the ladder; 4-11 the lift builds a bay
 * along (platform, scissor, crank, ram and pump, motor and battery, up); 12-15 wheels it under the tin (wheels,
 * rolling away, outriggers); 16-19 rails, beacon, beeper, the reveal; 20-23 the empty tin and the packet on top of
 * the cupboard.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { BAYS, PACKET, TIN, TOP_STEP, buildCrumbs, buildKitchen, buildLadder, buildLift, buildSparkle, buildSweat, buildTin } from './world.js';
import { buildBodge } from './bodge.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.25) => clamp(prog(t, a, a + d));

/* -------------------------------------------------------------- the timing --- */

// About half a second between lines, as the reference's are, and a little more where a build has to play out.
const clock = timeline(VOICE, { lead: 0.00, gap: 0.42, pauses: { 1: 0.1, 2: 0.25, 4: 0.2, 6: 0.25, 8: 0.15, 10: 0.2, 11: 0.25, 13: 0.3, 15: 0.2, 17: 0.25, 19: 0.4, 21: 0.2 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.1;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i > LAST ? END : C(i, k) - 0.05);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42, tint: '#fff6ea', backdrop: ['#e8efe4', '#f6f4ee'], envIntensity: 0.6, hemi: ['#fffaf0', '#a89880', 0.75],
  key: { color: '#fff0d8', intensity: 2.3, position: [2, 4, 3] }, shadow: 3,
  lens: { focus: 3, aperture: 0.00006, maxblur: 0.0015 }, bloom: [0.08, 0.3, 2.4], ao: { radius: 0.1, thickness: 1, blend: 0.85 },
  film: { grain: 0.02, vignette: 0.16, aberration: 0.0005, warmth: 0.035, saturation: 1.12, contrast: 1.05 }, softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKY = makeSky(renderer, { elevation: 40, azimuth: 120, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.2, seed: 12 });
scene.background = new THREE.Color('#e8ece4'); scene.environment = SKY.environment; scene.environmentIntensity = 0.45;
// Sunlight from a big window off to the right of the camera, warm, low enough to throw long soft shadows on the dresser.
const SUN = V(2.4, 3.4, 2.2);
// A warm fill from the pendant over the room.
const pendant = new THREE.PointLight('#ffe2b0', 0.9, 4, 1.6); pendant.position.set(0.8, 1.75, -0.3); scene.add(pendant);

/* ---------------------------------------------------------------- the world --- */

const kitchen = buildKitchen(); scene.add(kitchen);
const bodge = buildBodge(); scene.add(bodge);
const ladder = buildLadder(); scene.add(ladder);
const lift = buildLift(); scene.add(lift);
const tin = buildTin(); scene.add(tin);
const crumbs = buildCrumbs(); scene.add(crumbs);
const sparkle = buildSparkle(); scene.add(sparkle);
const sweat = buildSweat(); bodge.head.add(sweat);

/* ---------------------------------------------------------------- places --- */

const LX = -0.25, ZB = BAYS[1], ZT = TIN.z;
// Bodge's own x when he reaches for the tin: his reaching paw lands about 0.22 to his left.
const BX = -0.2;
const LADDER = V(-0.2, 0, ZT), PARK = V(-0.72, 0, 1.12);
const HOP = 0.32;

/** Where the lift stands along the dresser: built a bay along; driven under the tin; rolled off; driven back. */
function liftZ(t) {
  if (t < at(13)) return ZB;
  let z = lerp(ZB, ZT, smooth(clamp(prog(t, at(13) + 0.55, E(13) + 0.45))));
  z -= 0.24 * smooth(clamp(prog(t, at(14, 1) - 0.15, at(14, 1) + 0.6)));
  z += 0.24 * smooth(clamp(prog(t, at(15) + 0.05, at(15) + 0.6)));
  return z;
}
/** How high its deck is: on legs; cranked up a little; pumped up a little more; then the motor; the safe demo. */
function liftH(t) {
  let h = 0.3;
  h += 0.05 * clamp(prog(t, at(6, 1) + 0.5, at(8)));
  // Every pump a jerk up, a little less each time.
  const pumps = clamp(prog(t, at(9) + 0.1, at(9, 1) + 1.2)) * 9;
  h += 0.15 * (Math.floor(pumps) + smooth(pumps % 1)) / 9;
  h += 0.22 * smooth(clamp(prog(t, at(11) + 0.35, at(11) + 1.9)));
  h -= 0.2 * smooth(clamp(prog(t, at(18) + 0.05, at(18) + 0.8)));
  h += 0.2 * smooth(clamp(prog(t, at(18) + 0.95, at(18, 1) + 0.6)));
  return h;
}

/* ------------------------------------------------------------ the people --- */

const arm = (k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = bodge.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };
const paw = (k) => { bodge.updateMatrixWorld(true); return bodge.arms[k].elbow.localToWorld(V(0, -0.09, 0.01)); };
function walk(t, rate = 1.8, amount = 0.45, swing = true) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  bodge.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  if (swing) bodge.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.8 : -a * 0.8; });
  bodge.body.position.y = 0.15 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.015;
}
/** Up on his toes, the left paw stretched up and out to the shelves (at -x), looking up at what he's after. */
function reach(t, strain = 1, up = 0.5) {
  bodge.rotation.y = 0.15;
  bodge.body.rotation.z = 0.14 * strain; bodge.body.position.y = 0.15 + 0.025 * strain;
  arm(0, 0.25, 2.55 + 0.08 * Math.sin(t * 17) * strain, 0.05);
  arm(1, 0.3, 0.9, 0.4);
  bodge.legs.forEach((l, k) => { l.rotation.x = k ? 0.08 : -0.12; });
  bodge.head.rotation.set(-up, -0.35, 0.12);
  bodge.look(-0.6, 0.9);
}
/** A hop from a to b between times t0 and t0 + d, returns where he is. */
function hop(t, a, b, t0, d = HOP, height = 0.18) {
  const p = clamp(prog(t, t0, t0 + d));
  const q = smooth(p);
  return V(lerp(a.x, b.x, q), lerp(a.y, b.y, q) + Math.sin(Math.PI * p) * height, lerp(a.z, b.z, q));
}

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 42]) {
  camera.position.set(Math.max(px, -0.7), Math.min(py, 2.15), Math.max(pz, -1.0));
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (camera.near !== 0.05) { camera.near = 0.05; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** A camera `d` from target, `h` above its floor, at azimuth `az` (0 straight in from +z; positive swings round to +x). */
const cam = (tg, { d, h, az, ly, fov = 42 }) => [tg.x + Math.sin(az) * d, h, tg.z + Math.cos(az) * d, tg.x, ly, tg.z, fov];
const mixP = (A, B, u) => Object.fromEntries(Object.keys(A).map((k) => [k, lerp(A[k], B[k] ?? A[k], u)]));

/*
 * The twelve shots. Each runs from line `from` to the next shot's, easing from A to B and never stopping (half
 * eased, half linear), always wide: the floor, the whole lift and Bodge, and the shelf he's after.
 */
const SHOTS = [
  { from: 0, tg: () => V(-0.3, 0, ZT), A: { d: 3.45, h: 0.85, az: 0.5, ly: 0.58 }, B: { d: 3.05, h: 0.8, az: 0.78, ly: 0.6 } },
  { from: 2, tg: () => V(-0.25, 0, ZT), A: { d: 3.28, h: 0.9, az: 0.95, ly: 0.7 }, B: { d: 3.16, h: 1.05, az: 0.6, ly: 0.74 } },
  { from: 4, tg: () => V(-0.25, 0, (ZB + ZT) / 2), A: { d: 3.56, h: 0.8, az: 0.42, ly: 0.62 }, B: { d: 3.33, h: 0.9, az: 0.75, ly: 0.64 } },
  { from: 6, tg: () => V(-0.24, 0, ZB + 0.08), A: { d: 3.55, h: 0.8, az: 0.4, ly: 0.5 }, B: { d: 3.35, h: 0.7, az: 0.58, ly: 0.48 } },
  { from: 8, tg: () => V(-0.24, 0, ZB), A: { d: 3.4, h: 0.5, az: 0.36, ly: 0.47 }, B: { d: 3.5, h: 0.6, az: 0.52, ly: 0.5 } },
  { from: 10, tg: () => V(-0.26, 0, ZB), A: { d: 3.45, h: 0.6, az: 0.38, ly: 0.52 }, B: { d: 3.45, h: 1.0, az: 0.7, ly: 0.8 } },
  { from: 12, tg: (t) => V(-0.25, 0, lerp((ZB + ZT) / 2, ZT, smooth(clamp(prog(t, at(13), E(13) + 0.6))))), A: { d: 3.68, h: 1.05, az: 0.5, ly: 0.86 }, B: { d: 3.45, h: 0.95, az: 0.78, ly: 0.8 } },
  { from: 14, tg: () => V(-0.2, 0, ZT - 0.05), A: { d: 3.45, h: 0.9, az: 0.95, ly: 0.78 }, B: { d: 3.10, h: 0.5, az: 0.55, ly: 0.62 } },
  { from: 16, tg: () => V(-0.2, 0, ZT), A: { d: 2.93, h: 0.28, az: 0.4, ly: 0.92 }, B: { d: 3.22, h: 0.62, az: 0.82, ly: 0.86 } },
  { from: 18, tg: () => V(-0.2, 0, ZT), A: { d: 3.56, h: 1.0, az: 1.15, ly: 0.8 }, B: { d: 3.68, h: 0.85, az: 0.35, ly: 0.8 } },
  { from: 20, tg: () => V(-0.2, 0, ZT), A: { d: 3.10, h: 1.1, az: 0.78, ly: 0.95 }, B: { d: 2.88, h: 1.15, az: 0.55, ly: 1.0 } },
  { from: 22, tg: () => V(-0.25, 0, ZT + 0.15), A: { d: 3.1, h: 1.25, az: 0.55, ly: 1.1 }, B: { d: 3.6, h: 1.5, az: 0.72, ly: 1.38 } },
];
function shotAt(t) {
  let n = 0;
  while (n + 1 < SHOTS.length && at(SHOTS[n + 1].from) <= t) n++;
  const s = SHOTS[n], a = n ? at(s.from) : 0, b = n + 1 < SHOTS.length ? at(SHOTS[n + 1].from) : DURATION;
  const p = clamp(prog(t, a, b)), u = 0.5 * smooth(p) + 0.5 * p;
  return cam(s.tg(t), mixP(s.A, s.B, u));
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
const problem = (t) => { say(t, 'thud', 0.13, { pitch: 0.55 }); say(t + 0.01, 'clack', 0.05, { pitch: 0.45 }); };
const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.05, 'chime', 0.045, { pitch: 1568 }); };
const beep = (t, gain = 0.06) => say(t, 'honk', gain, { pitch: 2.3, dur: 0.12 });
{
  // Hopping for the tin, the goggles, the paws cracked.
  for (let k = 0; k < 4; k++) say(0.42 + k * 0.62, 'thud', 0.07, { pitch: 1.5 });
  say(at(1) + 0.18, 'clack', 0.09, { pitch: 0.5 }); for (let k = 0; k < 3; k++) say(at(1) + 0.45 + k * 0.09, 'click', 0.05, { pitch: 0.7 });
  // The ladder going together: rails, then a clack for each step.
  fix(at(2) + 0.3); for (let k = 0; k < 4; k++) say(at(2) + 0.55 + k * 0.17, 'clack', 0.07, { pitch: 0.8 + k * 0.08 });
  for (let k = 0; k < 4; k++) say(at(3) + 0.05 + k * 0.2, 'clack', 0.06, { pitch: 1.1 });
  say(at(3, 0) + 0.95, 'chime', 0.035, { pitch: 2093 });
  problem(at(3, 1) + 0.1); say(at(3, 1) + 0.2, 'creak', 0.07, { dur: 1.2, pitch: 1.2 }); for (let k = 0; k < 6; k++) say(at(3, 1) + 0.2 + k * 0.16, 'clack', 0.05, { pitch: 1.5 });
  // Put away; the platform, its legs.
  say(at(4) - 0.2, 'thud', 0.08, { pitch: 1.2 }); say(at(4) + 0.05, 'whoosh', 0.07, { dur: 0.5 }); say(at(4) + 0.55, 'clack', 0.07, { pitch: 0.7 });
  fix(at(4) + 0.6); for (let k = 0; k < 4; k++) say(at(4, 1) + 0.1 + k * 0.12, 'pop', 0.07, { pitch: 1.1 });
  say(E(4) + 0.15, 'thud', 0.09, { pitch: 1.1 });
  say(at(5) + 0.1, 'thud', 0.12, { pitch: 0.8 }); say(at(5) + 0.45, 'thud', 0.12, { pitch: 0.8 });
  problem(at(5, 1) + 0.1);
  // The scissor: legs off, the frame and arms on, the crank.
  for (let k = 0; k < 4; k++) say(at(6) + 0.2 + k * 0.08, 'pop', 0.06, { pitch: 1.6 });
  say(at(6) + 0.5, 'thud', 0.1, { pitch: 0.9 }); fix(at(6) + 0.65); say(at(6) + 0.8, 'scrape', 0.06, { dur: 0.45 });
  fix(at(6, 1) + 0.1);
  for (let k = 0; k < 22; k++) say(at(6, 1) + 0.5 + k * 0.17, 'tick', 0.06, { pitch: 0.8 });
  say(at(7) + 0.2, 'creak', 0.05, { dur: 1.1, pitch: 0.7 }); problem(at(7) + 0.05);
  // The ram, the pump, two hundred pumps.
  fix(at(8) + 0.3); say(at(8) + 0.4, 'clack', 0.08, { pitch: 0.6 }); fix(at(8, 1) + 0.12); say(at(8, 1) + 0.3, 'click', 0.07, { pitch: 0.8 });
  for (let k = 0; k < 9; k++) { const p = at(9) + 0.1 + k * ((at(9, 1) + 1.1 - at(9)) / 9); say(p + 0.08, 'thud', 0.07, { pitch: 1.4 }); say(p + 0.1, 'jet', 0.012, { dur: 0.12 }); }
  problem(at(9, 1) + 0.05);
  // The motor, the battery, the button, up.
  say(at(10) + 0.62, 'pop', 0.07, { pitch: 0.9 }); say(at(10) + 0.68, 'chime', 0.03, { pitch: 1568 }); say(at(10) + 0.75, 'clack', 0.05, { pitch: 0.7 }); fix(at(10, 1) + 0.1); say(at(10, 1) + 0.35, 'click', 0.08); say(at(10, 1) + 0.6, 'chime', 0.03, { pitch: 2637 });
  say(at(11) + 0.25, 'click', 0.1, { pitch: 1.2 }); say(at(11) + 0.35, 'whine', 0.035, { dur: 1.55, pitch: 0.8 });
  say(at(11) + 1.95, 'thud', 0.06, { pitch: 1.3 });
  problem(at(12, 1) + 0.05);
  // Wheels, and away down the dresser; rolling off; back, the outriggers.
  for (let k = 0; k < 4; k++) say(at(13) + 0.15 + k * 0.1, 'pop', 0.07, { pitch: 1.2 }); say(at(13) + 0.15, 'chime', 0.04, { pitch: 1568 });
  say(at(13) + 0.55, 'roll', 0.07, { dur: E(13) - at(13) + 0.2 });
  say(at(14, 1) - 0.15, 'roll', 0.08, { dur: 0.75 }); say(at(14, 1) + 0.1, 'squeal', 0.025, { dur: 0.5 }); problem(at(14, 1) + 0.55);
  say(at(15) + 0.05, 'roll', 0.06, { dur: 0.55 });
  fix(at(15) + 0.55); for (let k = 0; k < 4; k++) say(at(15) + 0.6 + k * 0.12, 'clack', 0.07, { pitch: 0.8 });
  for (let k = 0; k < 4; k++) { say(at(15, 1) + 0.15 + k * 0.12, 'creak', 0.04, { dur: 0.25, pitch: 1.6 }); say(at(15, 1) + 0.35 + k * 0.12, 'thud', 0.06, { pitch: 1.1 }); }
  // Too high: knees knocking. Rails, the beacon, the beeper.
  problem(at(16, 1)); for (let k = 0; k < 8; k++) say(at(16) + 0.25 + k * 0.14, 'tick', 0.05, { pitch: 1.2 });
  fix(at(17) + 0.15); for (let k = 0; k < 6; k++) say(at(17) + 0.3 + k * 0.1, 'clack', 0.06, { pitch: 0.9 + k * 0.05 });
  fix(at(17, 1) + 0.05);
  for (let t = at(17, 2) + 0.2; t < at(19); t += 0.5) beep(t);
  // It does it by itself: down and up, beeping. The reveal.
  say(at(18) + 0.05, 'whine', 0.03, { dur: 0.75, pitch: 0.6 }); say(at(18) + 0.95, 'whine', 0.03, { dur: 1.2, pitch: 0.8 });
  fix(at(19) + 0.1); [1047, 1319, 1568, 2093].forEach((f, k) => say(at(19) + 0.2 + k * 0.12, 'chime', 0.05, { pitch: f }));
  say(at(19) + 1.25, 'kaching', 0.035);
  // The biscuits: the tin off the shelf, the lid, empty. The packet up on the cupboard.
  say(at(20, 1) + 0.15, 'scrape', 0.06, { dur: 0.35 }); say(at(20, 1) + 0.6, 'clack', 0.06, { pitch: 0.7 });
  say(at(21) - 0.15, 'pop', 0.1, { pitch: 0.7 }); for (let k = 0; k < 5; k++) say(at(21) + 0.45 + k * 0.07, 'tick', 0.05, { pitch: 1 });
  say(at(21) + 0.35, 'trombone', 0.045, { pitch: 0.9 });
  say(at(22) + 0.2, 'whoosh', 0.05, { dur: 0.6 }); say(at(22, 1) + 0.25, 'chime', 0.03, { pitch: 2637 });
  problem(at(LAST) + 0.05);
  // Something in every pause (silencedetect -40 dB, 0.3 s): footsteps, the strap, ratchets, ticks to the end.
  for (let k = 0; k < 4; k++) say(E(0) + 0.05 + k * 0.12, 'thud', 0.05, { pitch: 1.7 });
  say(E(2) + 0.1, 'clack', 0.05, { pitch: 1.2 }); say(E(5) + 0.1, 'thud', 0.05, { pitch: 1.4 });
  for (let k = 0; k < 4; k++) say(E(12) + 0.05 + k * 0.12, 'tick', 0.05, { pitch: 1.1 });
  for (let k = 0; k < 4; k++) say(E(16) + 0.05 + k * 0.1, 'tick', 0.05, { pitch: 1.2 });
  for (let k = 0; k < 6; k++) say(E(21) + 0.05 + k * 0.1, 'tick', 0.04, { pitch: 0.9 });
  // Every pause between lines gets a sound of what's happening (the first render's silencedetect found nine gaps).
  say(E(1) + 0.02, 'clack', 0.08, { pitch: 0.9 }); say(E(1) + 0.2, 'click', 0.08, { pitch: 0.7 });
  say(E(11) + 0.05, 'thud', 0.08, { pitch: 1.2 }); say(E(11) + 0.2, 'creak', 0.06, { dur: 0.45, pitch: 1.1 });
  say(E(14) - 0.05, 'boing', 0.05, { pitch: 1.3 }); say(E(14) + 0.25, 'clack', 0.06, { pitch: 1.4 });
  for (let k = 0; k < 3; k++) say(E(15) + 0.02 + k * 0.2, 'clack', 0.07, { pitch: 0.7 + k * 0.1 });
  say(E(18) + 0.05, 'chime', 0.035, { pitch: 1568 });
  say(at(20, 0) + 0.6, 'pop', 0.07, { pitch: 1.1 }); say(at(20, 0) + 0.85, 'chime', 0.035, { pitch: 2093 });
  for (let k = 0; k < 3; k++) say(E(22) + 0.02 + k * 0.14, 'tick', 0.09, { pitch: 1 });
  for (let t = E(LAST) + 0.1; t < DURATION - 0.05; t += 0.2) say(t, 'tick', 0.09, { pitch: 1 });
}

// No captions (Roshan, 2 Nov 2026: "remove subtitles"): the voice and the picture carry it.

/* ---------------------------------------------------------------- render --- */

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = beat.i, k = beat.k;
  bodge.rest(); bodge.visible = true; bodge.rotation.set(0, 0, 0); bodge.position.set(0, 0, 0);
  bodge.wag(t, 0.5); sweat.drip(t, false);
  kitchen.tick(t);
  // The new packet is only shown from the shot that looks up at it (cut to on line 22): before that it sat cut off
  // at the top of the frame, a red blob nobody could read.
  kitchen.packet.visible = t >= at(22);
  sparkle.burst(0); crumbs.fall(0);

  /* the ladder: built under the tin, wobbling, then folded and leant on the wall past the dresser */
  ladder.visible = t >= at(2) + 0.2;
  ladder.build(clamp(prog(t, at(2) + 0.25, at(2) + 1.35)));
  const away = smooth(clamp(prog(t, at(4) + 0.05, at(4) + 0.6)));
  ladder.position.copy(LADDER).lerp(PARK, away); ladder.position.y = Math.sin(Math.PI * away) * 0.12;
  ladder.fold(away); ladder.rotation.set(0, 0, 0.13 * away);
  const wob = i === 3 && k === 1 ? Math.sin(t * 19) * 0.07 * clamp(prog(t, at(3, 1), at(3, 1) + 0.25)) : 0;
  ladder.wobble(wob, wob * 0.6);

  /* the lift: every part set by what has been said */
  lift.reset();
  const H = liftH(t);
  lift.height(H); lift.position.set(LX, 0, liftZ(t));
  lift.deck(pop(t, at(4) + 0.45, 0.35));
  lift.legs(clamp(prog(t, at(4, 1) + 0.05, at(4, 1) + 0.6)) * (1 - pop(t, at(6) + 0.15, 0.3)));
  lift.chassis(pop(t, at(6) + 0.45, 0.3));
  lift.scissor(clamp(prog(t, at(6) + 0.6, at(6) + 1.2)));
  lift.crank(pop(t, at(6, 1) + 0.05, 0.3) * (1 - pop(t, at(8) + 0.05, 0.2)));
  lift.crankTurn(t < at(8) ? Math.max(0, t - at(6, 1) - 0.5) * 9 : 0);
  lift.ram(pop(t, at(8) + 0.3, 0.45));
  lift.pump(pop(t, at(8, 1) + 0.1, 0.3) * (1 - pop(t, at(10) + 0.05, 0.2)));
  const pumps = clamp(prog(t, at(9) + 0.1, at(9, 1) + 1.2)) * 9;
  lift.pedal(pumps > 0 && pumps < 9 ? Math.sin(Math.PI * (pumps % 1)) : 0);
  lift.power(clamp(prog(t, at(10) + 0.25, at(10) + 0.85)) * 0.5 + clamp(prog(t, at(10, 1) + 0.05, at(10, 1) + 0.7)) * 0.5);
  lift.button(i === 11 ? pop(t, at(11) + 0.15, 0.1) * (1 - pop(t, at(11) + 0.45, 0.1)) : i === 18 ? pop(t, at(18) - 0.1, 0.1) * (1 - pop(t, at(18) + 0.2, 0.1)) : 0);
  lift.wheels(pop(t, at(13) + 0.1, 0.45));
  lift.roll(liftZ(t) - ZB);
  lift.outriggers(clamp(prog(t, at(15) + 0.55, at(15, 1) + 0.75)));
  lift.rails(clamp(prog(t, at(17) + 0.15, at(17) + 1.0)));
  lift.beacon(pop(t, at(17, 1) + 0.05, 0.3));
  lift.flash(t, t > at(17, 1) + 0.3);
  lift.finish(pop(t, at(19) + 0.1, 0.5));
  if (t > at(4) + 0.4 && t < at(20)) {
    const s = [at(4) + 0.45, at(6) + 0.6, at(8) + 0.3, at(10) + 0.25, at(13) + 0.1, at(15) + 0.55, at(17) + 0.15, at(19) + 0.1].findLast((x) => x <= t);
    if (s !== undefined && t < s + 0.7) { sparkle.position.set(LX, s === at(17) + 0.15 ? H + 0.3 : s === at(19) + 0.1 ? H * 0.6 : Math.max(0.15, H * 0.5), liftZ(t)); sparkle.burst(clamp(prog(t, s, s + 0.7)), s === at(19) + 0.1 ? 0.7 : 0.35); }
  }

  /* the tin: on the shelf until he takes it */
  tin.position.copy(TIN); tin.rotation.set(0, 0, 0); tin.lidOff(0);

  /* Bodge */
  const deckAt = V(BX, H, liftZ(t));
  if (i === 0) {
    // The hook, from the first frame: under the tin on his toes, paw up, hopping for it.
    bodge.position.set(BX, 0, ZT);
    const ph = (t - 0.1) / 0.62, jump = Math.max(0, Math.sin(Math.PI * (ph % 1))) * (ph > 0 ? 0.13 : 0);
    reach(t, 1, 0.6); bodge.position.y = jump;
    bodge.face(k === 0 ? 'oh' : 'angry');
    if (k === 1) { bodge.legs.forEach((l, j) => { l.rotation.x = j ? 0.3 : -0.3; }); }
  } else if (i === 1) {
    // "Let's fix that." He turns to us; the goggles clank down; he cracks his paws.
    bodge.position.set(BX, 0, ZT); bodge.rotation.y = 0.75;
    bodge.goggles(smooth(clamp(prog(t, at(1) + 0.1, at(1) + 0.3)))); bodge.face('grin');
    arm(0, 1.0 + 0.25 * Math.sin(t * 14), 0.3, 1.6); arm(1, 1.0 + 0.25 * Math.sin(t * 14 + 1), 0.3, 1.6);
  } else if (i === 2) {
    // The ladder goes together beside him; he watches it, then climbs.
    bodge.goggles(1);
    const climb = clamp(prog(t, E(2) - 0.15, E(2) + 0.42));
    const side = V(BX + 0.32, 0, ZT + 0.12);
    if (climb <= 0) { bodge.position.copy(side); bodge.rotation.y = -0.4; bodge.face('grin'); arm(0, 1.1, 0.2, 1.4); arm(1, 0.3, 0.2, 0.2); }
    else { bodge.position.copy(hop(t, side, V(LADDER.x, TOP_STEP + 0.015, ZT), E(2) - 0.15, 0.55, 0.3)); bodge.rotation.y = -0.3; bodge.face('grin'); }
  } else if (i === 3) {
    // On the top step: reaches it. Then it wobbles like jelly, and so does he.
    ladder.updateMatrixWorld(true);
    const p = ladder.hinge.localToWorld(V(0, TOP_STEP + 0.015, 0));
    bodge.position.copy(p); bodge.position.x += BX - LADDER.x;
    if (k === 0) { reach(t, 0.8, 0.45); bodge.face('grin'); }
    else {
      reach(t, 0.3, 0.2); bodge.rotation.z = wob * 1.4; bodge.rotation.x = wob * 0.8; bodge.face('oh');
      arm(0, 1.6 + 0.4 * Math.sin(t * 19), 1.4, 0.3); arm(1, 1.6 - 0.4 * Math.sin(t * 19), 1.4, 0.3); bodge.wag(t, 1);
    }
  } else if (i <= 5) {
    // Down off the ladder, which goes away; the platform builds a bay along; he hops up and stamps on it.
    const floorA = V(BX + 0.1, 0, ZT - 0.05), floorB = V(LX + 0.45, 0, ZB + 0.2);
    const down = clamp(prog(t, at(4) - 0.3, at(4) + 0.05));
    if (i === 4 && t < E(4) + 0.05) {
      if (down < 1) { bodge.position.copy(hop(t, V(BX, TOP_STEP, ZT), floorA, at(4) - 0.3, 0.35, 0.1)); bodge.face('oh'); }
      else {
        const w = clamp(prog(t, at(4) + 0.1, at(4, 1) + 0.4));
        bodge.position.copy(floorA).lerp(floorB, smooth(w)); bodge.rotation.y = w < 1 ? Math.atan2(floorB.x - floorA.x, floorB.z - floorA.z) : -0.3;
        if (w < 1) walk(t, 2, 0.45); else { bodge.face('grin'); arm(0, 0.9, 0.3, 1.2); }
      }
    } else {
      // Up: and stamp, stamp, it's solid. Then the reach: nowhere near.
      const upP = clamp(prog(t, E(4) + 0.05, E(4) + 0.4));
      bodge.position.copy(upP < 1 ? hop(t, floorB, deckAt, E(4) + 0.05, 0.35, 0.18) : deckAt);
      if (i === 5 && k === 0) { const s = Math.abs(Math.sin((t - at(5)) * Math.PI * 2.8)); bodge.legs[0].rotation.x = -0.9 * s; bodge.body.position.y = 0.15 + 0.02 * s; bodge.face('smug'); bodge.rotation.y = 0.5; arm(0, 0.5, 0.6, 2.2); arm(1, 0.5, 0.6, 2.2); }
      else if (i === 5) { reach(t, 1, 0.75); bodge.face('flat'); }
      else bodge.face('grin');
    }
  } else if (i <= 7) {
    // Off again: the legs go, the scissor goes in. Then cranking it up by hand, beside it, forever.
    const crankAt = V(LX + 0.43, 0, ZB + 0.2);
    const offP = clamp(prog(t, at(6) - 0.05, at(6) + 0.25));
    if (i === 6 && k === 0) {
      bodge.position.copy(offP < 1 ? hop(t, V(BX, 0.3, ZB), V(LX + 0.48, 0, ZB + 0.3), at(6) - 0.05, 0.3, 0.12) : V(LX + 0.48, 0, ZB + 0.3));
      bodge.rotation.y = -0.6; bodge.face(t > at(6) + 0.6 ? 'grin' : 'oh'); bodge.goggles(1);
    } else {
      const go = clamp(prog(t, at(6, 1) - 0.1, at(6, 1) + 0.3));
      bodge.position.copy(V(LX + 0.48, 0, ZB + 0.3).lerp(crankAt, smooth(go))); bodge.rotation.y = 0.2;
      const a = Math.max(0, t - at(6, 1) - 0.5) * 9;
      if (go >= 1) { arm(0, 1.0 + 0.35 * Math.sin(a), 1.2 + 0.25 * Math.cos(a), 0.5); arm(1, 0.3, 0.4, 0.3); }
      bodge.body.rotation.z = 0.08 + 0.04 * Math.sin(a);
      bodge.goggles(1);
      if (i === 7) { bodge.face('flat'); sweat.drip(t, true); bodge.wag(t, -1); bodge.body.rotation.x = 0.12; } else bodge.face('grin');
    }
  } else if (i <= 9) {
    // The ram goes in, the pump; he stands on the pedal and pumps, and pumps.
    const pumpAt = V(LX + 0.445, 0, ZB - 0.06);
    bodge.position.copy(pumpAt); bodge.rotation.y = 0.15; bodge.goggles(1);
    const q = pumps > 0 && pumps < 9 ? Math.sin(Math.PI * (pumps % 1)) : 0;
    bodge.legs[1].rotation.x = -0.55 + 0.45 * q; bodge.body.position.y = 0.15 + 0.03 * (1 - q);
    arm(0, 0.4, 0.5, 0.3); arm(1, 0.4, 0.5, 0.3);
    if (i === 8) { bodge.face(k === 1 ? 'smug' : 'grin'); bodge.legs[1].rotation.x = k === 1 ? -0.4 : 0; }
    else if (k === 0) { bodge.face('grin'); arm(0, 2.6, 0.5, 0.2); arm(1, 2.6, 0.5, 0.2); bodge.wag(t, 1); }
    else { bodge.face('flat'); sweat.drip(t, true); bodge.body.rotation.x = 0.2 + 0.05 * q; arm(0, 0.1, 0.3, 0); arm(1, 0.1, 0.3, 0); }
  } else if (i <= 12) {
    // Motor and battery on; up he hops; the button; up it goes. And it's the wrong shelf.
    const ground = V(LX + 0.56, 0, ZB + 0.1);
    const upP = clamp(prog(t, E(10) + 0.05, E(10) + 0.4));
    bodge.goggles(i === 10 ? 1 : 0);
    if (i === 10 && t < E(10) + 0.05) { bodge.position.copy(ground); bodge.rotation.y = -0.4; bodge.face('grin'); arm(0, 1.2, 0.3, 1.3); }
    else if (upP < 1) { bodge.position.copy(hop(t, ground, V(BX + 0.05, H, ZB + 0.1), E(10) + 0.05, 0.35, 0.2)); }
    else {
      bodge.position.set(BX + 0.05, H, ZB + 0.1); bodge.rotation.y = 0.35;
      if (i === 11 && k === 0) { arm(1, -0.7, 0.45, 0.2); bodge.face('grin'); }
      else if (i === 11) { reach(t, 0.8, 0.6); bodge.face('grin'); bodge.wag(t, 1); }
      else if (k === 0) { reach(t, 0.6, 0.6); bodge.face('oh'); }
      else { bodge.rotation.y = 0.6; bodge.head.rotation.set(-0.35, 0.65, 0); bodge.look(0.8, 0.5); bodge.face('flat'); arm(0, 0.1, 0.2, 0); arm(1, 1.2, 1.4, 0.2); }
    }
  } else if (i <= 15) {
    // Wheels; he drives it along under the tin; leans out; it rolls off; back, and the legs fold out.
    bodge.position.set(BX + 0.05, H, liftZ(t) + 0.1); bodge.rotation.y = 0.3;
    if (i === 13) { bodge.face('grin'); bodge.wag(t, 1); arm(1, -0.7, 0.45, 0.2); }
    else if (i === 14) {
      const lean = smooth(clamp(prog(t, at(14) + 0.1, at(14, 1) - 0.1)));
      reach(t, 1, 0.5); bodge.position.x -= 0.06 * lean; bodge.rotation.z = 0.25 * lean; bodge.face(k === 1 ? 'oh' : 'grin');
      if (k === 1) { arm(1, 1.8 + 0.5 * Math.sin(t * 16), 1.6, 0.3); }
    } else { bodge.face(k === 1 ? 'smug' : 'grin'); arm(0, 0.5, 0.6, 2.2); arm(1, 0.5, 0.6, 2.2); bodge.rotation.y = 0.5; }
  } else if (i <= 19) {
    // Too high: peering over the edge, knees knocking. Rails, beacon, beeper; then leaning on the rail, smug.
    bodge.position.set(BX + 0.05, H, ZT + 0.1);
    if (i === 16) {
      bodge.rotation.y = 0.9; bodge.head.rotation.set(0.55, 0.2, 0); bodge.look(0.3, -1); bodge.face('oh');
      bodge.legs.forEach((l, j) => { l.rotation.z = (j ? 1 : -1) * 0.1 * Math.sin(t * 30); });
      arm(0, 0.7, 0.7, 0.8); arm(1, 0.7, 0.7, 0.8); bodge.wag(t, -1);
    } else if (i === 17) { bodge.rotation.y = 0.5; bodge.face(k === 0 ? 'oh' : 'grin'); if (k >= 1) { arm(0, 2.5, 0.4, 0.2); arm(1, 2.5, 0.4, 0.2); } }
    else if (i === 18) { bodge.rotation.y = 0.6; bodge.face(k === 1 ? 'smug' : 'grin'); arm(0, 2.6, 0.5, 2.3); arm(1, 2.6, 0.5, 2.3); bodge.wag(t, 1); }
    else { bodge.rotation.y = 0.55; bodge.face('grin'); arm(1, 2.6, 0.6, 0.3 + 0.3 * Math.sin(t * 12)); arm(0, 0.3, 0.3, 0.2); bodge.wag(t, 1); }
  } else {
    // The tin: off the shelf, the lid off, upside down: crumbs. Then up at the packet on top of the cupboard.
    bodge.position.set(BX + 0.05, H, ZT + 0.06);
    const take = i === 20 && k === 1 ? smooth(clamp(prog(t, at(20, 1) + 0.1, at(20, 1) + 0.7))) : i > 20 ? 1 : 0;
    if (i === 20 && k === 0) { bodge.rotation.y = 0.5; bodge.face('grin'); arm(0, 2.6, 0.4, 0.2); arm(1, 2.6, 0.4, 0.2); }
    else if (i === 20 && take < 0.5) { reach(t, 0.6, 0.45); bodge.face('grin'); }
    else if (i <= 21) {
      bodge.rotation.y = 0.3; arm(0, 1.25, 0.15, 0.45); arm(1, 1.25, 0.15, 0.45);
      bodge.face(i === 21 ? 'flat' : 'grin'); bodge.head.rotation.x = i === 21 ? 0.25 : 0.1; bodge.look(0, -0.6);
    } else if (i === 22) { bodge.rotation.y = 0.2; bodge.head.rotation.set(-0.65, -0.1, 0); bodge.look(-0.1, 1); bodge.face('oh'); arm(0, 0.3, 0.2, 0.2); arm(1, 0.3, 0.2, 0.2); }
    else {
      const turn = clamp(prog(t, at(LAST) + 0.6, at(LAST) + 1.2));
      if (turn < 1) { bodge.rotation.y = 0.75; bodge.face('flat'); bodge.head.rotation.set(0, 0.2, 0); arm(0, 0.1, 0.2, 0); arm(1, 0.1, 0.2, 0); }
      else { reach(t, 1, 0.75); bodge.face('flat'); bodge.wag(t, -1); }
    }
    // Where the tin is: on the shelf, coming down into his paws, then held at his chest; upside down for line 21.
    if (take > 0) {
      bodge.updateMatrixWorld(true);
      const held = bodge.localToWorld(V(0, 0.27, 0.2));
      tin.position.copy(TIN).lerp(held, take);
      if (i >= 22) { tin.position.copy(bodge.localToWorld(V(0.21, 0.04, 0.12))); tin.rotation.set(0, 0, 0); }
    }
    if (i === 21) {
      const lid = smooth(clamp(prog(t, at(21) - 0.2, at(21) + 0.2))), tip = smooth(clamp(prog(t, at(21) + 0.25, at(21) + 0.55)));
      tin.lidOff(lid); tin.rotation.x = -2.6 * tip;
      tin.position.y += 0.08 * tip;
      crumbs.position.copy(tin.position).add(V(0, 0.02, 0)); crumbs.fall(clamp(prog(t, at(21) + 0.45, at(21) + 1.3)), tin.position.y - 0.0 - H > 0 ? 0.3 : 0.2);
    }
  }

  aim(shotAt(t));
  // The sun's shadows follow the action.
  const centre = V(look.x, 0, look.z);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 2.6) { Object.assign(sc, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.1, far: 14 }); sc.updateProjectionMatrix(); }
  hemi.intensity = 0.75;

  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: true,
  voice: starts.map((s, line) => ({ t: s, line })),
  music: { mood: 'cafe', seed: 3107.30, level: 0.36, warm: true, scenes: [{ start: 0, end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(19) + 1.2).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, shots: SHOTS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
