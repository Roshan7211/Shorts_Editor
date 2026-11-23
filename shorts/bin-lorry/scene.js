/*
 * Bodge builds a bin lorry: Watch It Change #4, made the way the road sweeper was (plain muted world, only Bodge and the
 * build bright; a darker, contrastier picture; a close shot and a full shot alternating, a new angle each phrase, the
 * camera backing off just enough to fit the build; one wide shot for the reveal; captions; frame 0 the problem, close),
 * on the strongest kind of topic in the rival's numbers: soaked, and carrying something heavy.
 *
 * Lines (script.js): 0-7 dragging the bin down the front path to the kerb in the rain (lid, umbrella, too heavy,
 * washing machine, the bin lorry pulling away); 8-17 on the road (off to the dump, chair and engine, puddle spray, shed,
 * arm, overflowing, skip, the reveal); 18-20 back at the house: out to close the gate, soaked again.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { BIN, GATE_X, KERB, WALL, buildBin, buildDrips, buildGate, buildLorry, buildOtherBin, buildPuffs, buildRain, buildSparkle, buildSplash, buildStreet, springIn } from './world.js';
import { buildBodge } from './bodge.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.25) => clamp(prog(t, a, a + d));
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.5, pauses: { 1: 0.1, 4: 0.15, 6: 0.2, 7: 0.15, 10: 0.2, 12: 0.15, 13: 0.2, 15: 0.15, 17: 0.35, 18: 0.1 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.65;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i > LAST ? END : C(i, k) - 0.05);

/* --------------------------------------------------------------- the stage --- */

// No ambient occlusion: its depth pass blacks out the frame behind soft sprites (found on the road sweeper).
const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40, tint: '#e4e8ee', backdrop: ['#7a8896', '#b8c0c8'], envIntensity: 0.5, hemi: ['#c8d4e0', '#4a4e52', 0.7],
  key: { color: '#e8eef6', intensity: 2.1, position: [2, 4, 3] }, shadow: 3,
  lens: { focus: 2, aperture: 0.00008, maxblur: 0.002 }, bloom: [0.12, 0.35, 2.2], ao: null,
  film: { grain: 0.03, vignette: 0.28, aberration: 0.0006, warmth: -0.01, saturation: 1.18, contrast: 1.15 }, softShadows: true,
});
// Brighter than the first render, whose mean brightness was 67 against the reference's 123: grey and rainy, not dark.
renderer.toneMappingExposure = 1.35;
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKY = makeSky(renderer, { elevation: 12, azimuth: 120, turbidity: 6, rayleigh: 1.0, mie: 0.006, cover: 0.9, seed: 33 });
scene.background = SKY.background; scene.environment = SKY.environment; scene.environmentIntensity = 0.6; scene.backgroundIntensity = 0.5;
scene.fog = new THREE.Fog('#8a96a2', 6, 16);
// A soft overcast key from high and in front, just enough for shadows under things; two warm street lamps.
const SUN = V(1.2, 4.0, 3.0);
for (const x of [-1.6, 3.2]) { const p = new THREE.PointLight('#ffc888', 1.1, 3.5, 1.6); p.position.set(x, 1.8, KERB - 0.05); scene.add(p); }

/* ---------------------------------------------------------------- the world --- */

scene.add(buildStreet());
const gate = buildGate('#1e2a44'); gate.position.set(GATE_X, 0, WALL); scene.add(gate);
const bin = buildBin(); scene.add(bin);
const lorry = buildLorry(); scene.add(lorry);
// Further down the street (one stood in the foreground of the early shots), where the arm empties them.
const NEIGHBOURS = [[1.95, '#1e1e22', '#1e1e22'], [2.4, '#2a4a8a', '#1e3a6a'], [2.85, '#5a3a24', '#3a2414'], [3.5, '#1e1e22', '#2f6a3c'], [4.6, '#2a4a8a', '#1e3a6a']];
const others = NEIGHBOURS.map(([x, c, l]) => { const o = buildOtherBin(c, l); o.position.set(x, 0, KERB - 0.2); o.rotation.y = Math.PI / 2; scene.add(o); return o; });
const bodge = buildBodge(); scene.add(bodge);
const drips = buildDrips(); bodge.head.add(drips);
const rain = buildRain(); scene.add(rain);
const splash = buildSplash(70); scene.add(splash);
const smoke = buildPuffs(14, '#8a8a8a'); scene.add(smoke);
const sparkle = buildSparkle(); scene.add(sparkle);

/* --------------------------------------------------------------- where it is --- */

// Down the front path to the kerb (it travels +z, so its -x faces +z: rotation π/2), then along the road (+x: π).
const PATH0 = V(GATE_X + 0.05, 0, -1.08), KERBSPOT = V(GATE_X + 0.05, 0, KERB - 0.25), ROAD_Z = KERB + 0.55;
/** Piecewise: eased between [time, value] keys, held at the ends. */
function keyed(t, keys) { if (t <= keys[0][0]) return keys[0][1]; for (let n = 0; n + 1 < keys.length; n++) if (t < keys[n + 1][0]) return lerp(keys[n][1], keys[n + 1][1], smooth(clamp(prog(t, keys[n][0], keys[n + 1][0])))); return keys.at(-1)[1]; }
/** The arm's four tips: [start, length, which neighbour's bin]. */
const TIPS = [[at(13, 1) + 0.05, 1.3, 0], [at(14) + 0.05, 0.85, 1], [at(14) + 1.25, 0.85, 2], [at(16) + 0.1, 1.2, 3]];
/** Where the bin is and which way it faces, over the film. */
function binPlace(t) {
  if (t < at(8)) {
    // Dragged slowly down the path during the hook; then nowhere (too heavy); then it rolls itself through the gate.
    let z = lerp(PATH0.z, PATH0.z + 0.12, ease(t, 0, at(1)));
    z = lerp(z, KERBSPOT.z, ease(t, at(7) + 0.1, at(7, 1) - 0.05));
    return { x: PATH0.x, z, ry: Math.PI / 2 };
  }
  if (t < at(18, 1)) {
    // Onto the road and off along it towards the dump, collecting as it goes.
    const turn = ease(t, at(8) + 0.1, at(8) + 1.9); // slow: a quick swing of the umbrella across the frame read as a jerk
    // Along the road, stopping at each neighbour's bin while the arm empties it.
    const x = keyed(t, [[at(8) + 0.8, 0], [at(13, 1) + 0.05, 1.95 - 0.55], [TIPS[0][0] + TIPS[0][1], 1.4], [TIPS[1][0] - 0.05, 2.4 - 0.55], [TIPS[1][0] + TIPS[1][1], 1.85], [TIPS[2][0] - 0.05, 2.85 - 0.55], [TIPS[2][0] + TIPS[2][1], 2.3], [TIPS[3][0] - 0.05, 3.5 - 0.55], [TIPS[3][0] + TIPS[3][1], 2.95], [at(18, 1), 4.2]]);
    return { x: lerp(KERBSPOT.x, KERBSPOT.x + 0.4, turn) + x, z: lerp(KERBSPOT.z, ROAD_Z, turn), ry: lerp(Math.PI / 2, Math.PI, turn) };
  }
  // Back home, parked on the road outside, for "hop out and close the gate".
  return { x: -1.9, z: ROAD_Z, ry: Math.PI };
}

/* ------------------------------------------------------------- the people --- */

const arm = (k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = bodge.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };
function walk(t, rate = 1.8, amount = 0.45, swing = true) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  bodge.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  if (swing) bodge.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.8 : -a * 0.8; });
  bodge.body.position.y = 0.15 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.015;
}
const sit = () => bodge.legs.forEach((l) => { l.rotation.x = -1.45; });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], i = 0) {
  // Never behind the front walls (z -0.8) or into the houses across the road.
  camera.position.set(px, Math.max(py, 0.06), clamp(pz, i === 18 ? -1.55 : -0.55, 4.2));
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function orbit(tg, u, { dist = 1.6, h = 0.45, az = 0.6, swing = 0.18, push = 0.06, ly = 0.3, fov = 40, fit = null } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e;
  let d = dist * (1 - push * e);
  // `fit`: half-length (x) and half-depth (z) of what must be in shot; the camera backs off until it all fits.
  if (fit) { const halfW = fit[0] * Math.abs(Math.cos(a)) + fit[1] * Math.abs(Math.sin(a)) + 0.06; d = Math.max(d, halfW / (Math.tan((fov * Math.PI) / 360) * (1080 / 1920))); }
  return [tg.x + Math.sin(a) * d, tg.y + h + 0.06 * e, tg.z + Math.cos(a) * d, tg.x, tg.y + ly, tg.z, fov];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
const problem = (t) => { say(t, 'thud', 0.13, { pitch: 0.55 }); say(t + 0.01, 'clack', 0.05, { pitch: 0.45 }); };
const fix = (t) => { say(t, 'pop', 0.1, { pitch: 0.9 }); say(t + 0.05, 'chime', 0.04, { pitch: 1568 }); };
{
  // Rain as a light patter of drips, never a hiss (noise beds read as breathing): busier in the pauses.
  for (let t = 0.05, k = 0; t < DURATION - 0.1; t += 0.09, k++) say(t, 'drip', 0.018 + (k % 5 === 0 ? 0.012 : 0), { pitch: 0.7 + ((k * 0.37) % 1) * 0.9 });
  for (let k = 0; k < 6; k++) say(0.2 + k * 0.4, 'roll', 0.04, { dur: 0.35 });
  say(at(1) + 0.15, 'clack', 0.09, { pitch: 0.5 }); for (let k = 0; k < 3; k++) say(at(1) + 0.45 + k * 0.09, 'click', 0.05, { pitch: 0.7 });
  say(at(2) + 0.4, 'creak', 0.07, { dur: 0.5, pitch: 1.1 }); say(at(2, 1) + 0.2, 'thud', 0.06, { pitch: 1.4 });
  for (let k = 0; k < 8; k++) say(at(3, 1) + k * 0.13, 'drip', 0.06, { pitch: 1.2 + (k % 3) * 0.2 });
  fix(at(4) + 0.25); for (let k = 0; k < 4; k++) say(at(4) + 0.45 + k * 0.08, 'snip', 0.05); say(at(4, 1) + 0.1, 'whoosh', 0.05, { dur: 0.4 });
  problem(at(5, 1) + 0.05); say(at(5, 1) + 0.2, 'creak', 0.07, { dur: 0.9, pitch: 0.6 });
  fix(at(6) + 0.25); say(at(6) + 0.5, 'thud', 0.08, { pitch: 1.0 }); say(at(6, 1) + 0.1, 'whine', 0.035, { dur: 0.9, pitch: 1.1 });
  say(at(7) + 0.15, 'roll', 0.07, { dur: 1.3 }); problem(at(7, 1) + 0.1); say(at(7, 1) + 0.2, 'engine', 0.05, { dur: 1.0, pitch: 0.9 });
  say(at(8) + 0.2, 'roll', 0.06, { dur: 0.9 });
  problem(at(9, 1) + 0.05);
  fix(at(10) + 0.25); fix(at(10, 1) + 0.1); say(at(10, 1) + 0.4, 'thud', 0.09, { pitch: 0.9 }); for (let k = 0; k < 6; k++) say(at(10, 1) + 0.6 + k * 0.12, 'thud', 0.04, { pitch: 2.0 });
  // Splashes after "puddle", not on it (it was heard as "pubble").
  say(at(11, 1) - 0.12, 'splash', 0.08); say(E(11) + 0.05, 'splash', 0.09); problem(at(11, 1) + 0.35);
  fix(at(12) + 0.3); say(at(12) + 0.75, 'thud', 0.1, { pitch: 0.8 }); say(at(12, 1) + 0.1, 'click', 0.07);
  fix(at(13) + 0.25); say(at(13, 1) + 0.15, 'creak', 0.06, { dur: 0.5 }); say(at(13, 1) + 0.8, 'rustle', 0.08, { dur: 0.6 }); say(at(13, 1) + 0.85, 'thud', 0.07, { pitch: 1.3 });
  for (let k = 0; k < 3; k++) { say(at(14) + 0.2 + k * 0.5, 'thud', 0.07, { pitch: 1.2 }); say(at(14) + 0.25 + k * 0.5, 'rustle', 0.06, { dur: 0.3 }); }
  problem(at(14, 1) + 0.3);
  fix(at(15) + 0.2); say(at(15) + 0.45, 'clack', 0.08, { pitch: 0.6 });
  say(at(16) + 0.3, 'rustle', 0.06, { dur: 0.5 }); say(at(16, 1) + 0.3, 'chime', 0.04, { pitch: 1568 });
  fix(at(17) + 0.1); [1047, 1319, 1568, 2093].forEach((f, k) => say(at(17) + 0.2 + k * 0.12, 'chime', 0.05, { pitch: f })); say(at(17) + 1.2, 'kaching', 0.035);
  say(at(18, 1) + 0.6, 'creak', 0.06, { dur: 0.4, pitch: 1.3 }); say(at(18, 1) + 1.0, 'clack', 0.08, { pitch: 0.8 });
  say(at(19) + 0.1, 'splash', 0.07); say(at(19) + 0.3, 'trombone', 0.045, { pitch: 0.9 });
  problem(at(LAST) + 0.05);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const caption = el({ left: '130px', right: '130px', top: '1415px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '56px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 4px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 10px 20px rgba(0,0,0,.4)' });

/* ---------------------------------------------------------------- render --- */

const P = new THREE.Vector3();
function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  bodge.rest(); bodge.visible = true; bodge.rotation.set(0, 0, 0); bodge.position.set(0, 0, 0); bodge.wag(t, -0.6); drips.drip(t, false);
  splash.clear(); smoke.clear(); sparkle.burst(0);
  bin.reset();

  /* the bin and its build */
  const pl = binPlace(t);
  bin.position.set(pl.x, 0, pl.z); bin.rotation.set(0, pl.ry, 0);
  const pulling = t < at(2) || (i === 5 && k === 1);
  bin.tilt(pulling ? 0.32 : 0);
  bin.lid(i < 2 ? 0 : i <= 3 ? ease(t, at(2) + 0.1, at(2) + 0.6) * 2.1 : 0);
  // The lid comes off when the arm goes on (stood open, it cut through the bins being tipped), and it stays off: hence
  // "We'll need a bin lid." at the end.
  bin.lidHinge.visible = t < at(13) + 0.2;
  bin.water(i < 3 ? 0 : i === 3 ? 0.15 + 0.7 * ease(t, at(3) + 0.2, E(3)) : i < 13 ? 0.85 : 0);
  bin.umbrella(pop(t, at(4) + 0.2, 0.35));
  bin.washer(pop(t, at(6) + 0.2, 0.35));
  bin.spin(t > at(6, 1) ? t - at(6, 1) : 0);
  bin.chair(pop(t, at(10) + 0.2, 0.3));
  bin.engine(pop(t, at(10, 1) + 0.1, 0.35));
  bin.shed(clamp(prog(t, at(12) + 0.15, at(12) + 0.65)));
  bin.arm(pop(t, at(13) + 0.2, 0.3));
  bin.skip(pop(t, at(15) + 0.15, 0.35));
  bin.beacon(pop(t, at(17) + 0.05, 0.3)); bin.flash(t, t > at(17) + 0.3);
  bin.rubbish(i < 13 ? 0 : i === 13 ? 0.35 * ease(t, at(13, 1) + 0.9, at(13, 1) + 1.1) : i === 14 ? 0.35 + 0.65 * ease(t, at(14), at(14, 1)) : 1);
  bin.skipFill(i < 16 ? 0 : 0.3 + 0.7 * ease(t, at(16), at(17)));
  bin.roll(pl.x + pl.z);

  /* the arm: down to a neighbour's bin at the kerb, hooks it, swings it up and over ours upside down, and back */
  others.forEach((o, j) => { o.position.set(NEIGHBOURS[j][0], 0, KERB - 0.2); o.rotation.set(0, Math.PI / 2, 0); o.visible = true; });
  let tipping = -1, tq = 0;
  for (const [s, d, j] of TIPS) if (t >= s && t < s + d) { tipping = j; tq = (t - s) / d; }
  if (tipping >= 0) {
    // Down behind the build to the kerb, hooked, then up and over: the neighbour's bin turns upside down just above
    // ours (its open top over our open top, under the umbrella), empties, and goes back.
    const reach = smooth(clamp(tq / 0.22)) * (1 - smooth(clamp((tq - 0.86) / 0.14)));
    const over = smooth(clamp((tq - 0.22) / 0.3)) * (1 - smooth(clamp((tq - 0.66) / 0.2)));
    bin.armPose(0, 0.15 + 0.25 * reach - 2.1 * over);
    const o = others[tipping];
    const rest = V(NEIGHBOURS[tipping][0], 0, KERB - 0.2);
    bin.updateMatrixWorld(true);
    const mouth = bin.body.localToWorld(V(0, 0, 0));
    const top = V(mouth.x, BIN.H + 0.12 + BIN.H * 0.95, mouth.z);
    o.position.copy(rest).lerp(top, over); o.position.y += Math.sin(Math.PI * over) * 0.25;
    o.rotation.set(Math.PI * 0.96 * over, Math.PI / 2, 0, 'XYZ');
    if (over > 0.9) for (let m = 0; m < 5; m++) { P.set(mouth.x + Math.sin(m * 2) * 0.06, BIN.H + 0.1 + ((t * 2.5 + m * 0.2) % 1) * 0.1, mouth.z + Math.cos(m * 2) * 0.05); splash.set(m + 40, P, 5); }
  } else if (t > at(13)) bin.armPose(0, 0.15);

  /* the council lorry, pulling away down the street on line 7 */
  lorry.visible = t > at(7) && t < at(8) + 0.5;
  // In the far lane, waiting a few doors down, pulling away as he looks.
  lorry.position.set(lerp(3.0, 7.0, ease(t, at(7, 1) - 0.3, at(8) + 0.5)), 0, KERB + 1.9);

  /* the gate: shut, swung open as the bin goes through, shut by Bodge at the end */
  gate.swing(i === 7 ? -1.4 * Math.sin(Math.PI * clamp(prog(t, at(7) + 0.05, at(7, 1) + 0.3))) : i === 18 && k === 1 ? -1.4 * (1 - ease(t, at(18, 1) + 0.5, at(18, 1) + 1.0)) : 0);

  /* rain, everywhere the camera looks; splashes; smoke */
  if (i >= 10 && t < at(18, 1)) for (const [m, p] of bin.exhausts().entries()) for (let j = 0; j < 7; j++) { const ph = (t * 1.1 + j / 7) % 1; P.copy(p).add(V(ph * 0.25, ph * 0.45, Math.sin(j + m) * ph * 0.06)); smoke.set(m * 7 + j, P, 0.05 + ph * 0.16, 0.4 * (1 - ph)); }

  /* Bodge */
  bin.updateMatrixWorld(true);
  const handle = bin.body.localToWorld(V(-BIN.W / 2 - 0.035, BIN.H - 0.02, 0));
  const chairAt = bin.localToWorld(V(-BIN.W / 2 - 0.33, 0.265 - 0.13, 0));
  if (i <= 7) {
    // On foot in front of the bin, facing the way it goes (+z), the handle behind him.
    // Well in front of the handle: closer, the bin's wheels and axle went through his legs.
    const front = V(handle.x, 0, handle.z + 0.3);
    bodge.position.copy(front); bodge.rotation.y = 0; drips.drip(t, i < 4 || i === 7);
    arm(0, -1.05, 0.15, 0.1); arm(1, -1.05, 0.15, 0.1);
    if (i === 0) { walk(t, 0.9, 0.25, false); bodge.body.rotation.x = 0.28; bodge.face(k === 0 ? 'flat' : 'angry'); bodge.head.rotation.x = -0.1; }
    else if (i === 1) { bodge.rotation.y = 0.15; bodge.goggles(ease(t, at(1) + 0.1, at(1) + 0.3)); bodge.face('grin'); arm(0, 1.0 + 0.25 * Math.sin(t * 14), 0.3, 1.6); arm(1, 1.0 + 0.25 * Math.sin(t * 14 + 1), 0.3, 1.6); }
    else if (i <= 3) {
      // Under the open lid, held up over his head.
      bodge.position.z = handle.z + 0.26; bodge.rotation.y = 0.35; bodge.goggles(1);
      arm(0, 2.7, 0.3, 0.2); arm(1, 2.7, 0.3, 0.2); bodge.face(i === 2 ? 'grin' : k === 0 ? 'smug' : 'oh');
      if (i === 3 && k === 1) { bodge.head.rotation.set(0.25, 0.9, 0); bodge.look(1, -0.8); }
    } else if (i === 4) { bodge.rotation.y = 0.5; bodge.face('grin'); bodge.goggles(1); arm(0, 1.1, 0.3, 1.3); }
    else if (i === 5) {
      bodge.goggles(1);
      if (k === 0) { bodge.rotation.y = 0.45; bodge.face('smug'); arm(0, 2.6, 0.5, 2.3); arm(1, 2.6, 0.5, 2.3); }
      else { bodge.body.rotation.x = 0.5; bodge.legs[0].rotation.x = 0.6; bodge.legs[1].rotation.x = -0.7; bodge.face('angry'); bodge.position.z += Math.sin(t * 40) * 0.005; arm(0, -0.8, 0.15, 0); arm(1, -0.8, 0.15, 0); }
    } else if (i === 6) { bodge.rotation.y = 0.6; bodge.face('grin'); bodge.goggles(1); arm(1, 1.2, 0.3, 1.3); }
    else {
      // Walking alongside as it rolls itself through the gate; then the lorry's gone.
      bodge.position.set(handle.x - 0.45, 0, handle.z - 0.05); bodge.rotation.y = 0;
      if (k === 0) { walk(t, 1.7, 0.4); bodge.face('grin'); } else { bodge.rotation.y = 1.3; bodge.head.rotation.y = 0.3; bodge.face('flat'); arm(0, 0.1, 0.2, 0); arm(1, 0.1, 0.2, 0); }
    }
  } else if (i <= 9) {
    // Off to the dump: walking alongside, pointing down the road; then the sign.
    // Leading the way, ahead of the bin and clear of where the chair will go, so the two never cover each other.
    const lead = bin.localToWorld(V(-BIN.W / 2 - 0.85, 0, 0)); bodge.position.set(lead.x, 0, lead.z); bodge.rotation.y = Math.PI / 2; walk(t, 1.6, 0.4);
    if (i === 8) { arm(1, 2.4, 0.2, 0.1); bodge.face('grin'); bodge.goggles(1); } else { bodge.face(k === 1 ? 'flat' : 'oh'); bodge.rotation.y = Math.PI / 2 + 0.6; }
    drips.drip(t, true);
  } else if (i <= 17) {
    // In the office chair at the front, facing the way it goes, then inside the shed.
    bodge.position.copy(chairAt); bodge.rotation.set(0, Math.PI / 2, 0); sit(); bodge.body.rotation.x = -0.08;
    arm(0, 1.1, 0.2, 0.5); arm(1, 1.1, 0.2, 0.5);
    const up = clamp(prog(t, at(10) + 0.3, at(10) + 0.9)); // slow enough not to jerk in the close shot
    if (i === 10 && up < 1) { const lead = bin.localToWorld(V(-BIN.W / 2 - 0.85, 0, 0)); bodge.position.copy(V(lead.x, 0, lead.z).lerp(chairAt, smooth(up))); bodge.position.y += Math.sin(Math.PI * up) * 0.2; bodge.legs.forEach((l) => l.rotation.set(0, 0, 0)); }
    if (i === 10) bodge.face('grin');
    if (i === 11) { bodge.face(k === 1 ? 'oh' : 'grin'); drips.drip(t * 1.5, k === 1); bodge.wag(t, -1); if (k === 1) { arm(0, 2.6, 0.6, 0.6); arm(1, 2.6, 0.6, 0.6); } }
    if (i === 12) bodge.face(k === 1 ? 'smug' : 'grin');
    if (i === 13 || i === 14 || i === 16) { bodge.face(i === 14 && k === 1 ? 'oh' : 'grin'); }
    if (i === 15) bodge.face('smug');
    if (i === 17) { bodge.rotation.y = Math.PI / 2 - 0.6; bodge.face('grin'); arm(1, 2.6, 0.6, 0.3 + 0.3 * Math.sin(t * 12)); }
    // The puddle spray on line 11: up off the wheels and into him.
    if (i === 11) for (let j = 0; j < 36; j++) { const ph = (t * 2.4 + j * 0.0277) % 1; const w = bin.localToWorld(V(-BIN.W / 2 + 0.01, 0.02, (j % 2 ? 1 : -1) * BIN.D / 2)); P.copy(w).lerp(V(chairAt.x, chairAt.y + 0.5, chairAt.z), ph); P.y += Math.sin(Math.PI * ph) * 0.25; P.z += Math.sin(j * 1.7) * 0.06; splash.set(j, P, 1.2); }
  } else {
    // Home: in the shed, then out at the gate, closing it; soaked again.
    if (i === 18 && k === 0) { bodge.position.copy(chairAt); bodge.rotation.set(0, Math.PI / 2 - 0.5, 0); sit(); bodge.face('grin'); arm(0, 1.1, 0.2, 0.5); arm(1, 1.1, 0.2, 0.5); }
    else {
      // Beside the gate, not in front of it, so it can be seen swinging shut.
      bodge.position.set(GATE_X + 0.12, 0, WALL + 0.3); bodge.rotation.y = Math.PI;
      if (i === 18) { arm(1, 1.4, 0.2, 0.2); bodge.face('grin'); bodge.goggles(0); }
      else { bodge.rotation.y = 0.25; drips.drip(t * 1.4, true); bodge.face(i === 19 ? 'oh' : 'flat'); bodge.wag(t, -1); arm(0, 0.1, 0.2, 0); arm(1, 0.1, 0.2, 0); if (i === LAST) { bodge.head.rotation.set(0.1, 0.55, 0); bodge.look(0.8, -0.3); } }
    }
  }

  /* sparkles on each new part */
  const PARTS = [[at(4) + 0.2, () => handle.clone().add(V(0, 0.6, 0))], [at(6) + 0.2, () => bin.localToWorld(V(BIN.W / 2 + 0.17, 0.25, 0))], [at(10) + 0.2, () => chairAt.clone().add(V(0, 0.25, 0))], [at(10, 1) + 0.1, () => bin.localToWorld(V(BIN.W / 2 + 0.17, 0.5, 0))], [at(12) + 0.3, () => chairAt.clone().add(V(0, 0.6, 0))], [at(13) + 0.2, () => bin.localToWorld(V(0.05, BIN.H + 0.2, 0.2))], [at(15) + 0.15, () => bin.localToWorld(V(BIN.W / 2 + 0.82, 0.35, 0))], [at(17) + 0.1, () => bin.localToWorld(V(0, 0.9, 0))]];
  for (const [s, where] of PARTS) if (t >= s && t < s + 0.7) { sparkle.position.copy(where()); sparkle.burst(clamp(prog(t, s, s + 0.7)), s === at(17) + 0.1 ? 0.8 : 0.3); }

  /* the camera */
  const binC = V(pl.x, 0, pl.z);
  const along = bin.localToWorld(V(i >= 15 ? 0.3 : i >= 8 && i <= 10 ? -0.45 : -0.12, 0, 0)); along.y = 0;
  // Lines 8-9 take in Bodge walking beside it, not just the bin (he was cut off at the edge).
  const FIT = i <= 2 ? null : i <= 7 ? [0.4, 0.4] : i <= 10 ? [0.75, 0.4] : i < 15 ? [0.62, 0.38] : [1.05, 0.38];
  const ob = (tg, uu, o) => orbit(tg, uu, { ...o, fit: FIT });
  const full = (az, swing = 0.2, ly = 0.45) => orbit(along, u, { dist: 0, h: ly - 0.1, az, swing, ly, push: 0, fit: FIT });
  const near = (tg, az, dist, h, ly, swing = 0.2) => orbit(tg, u, { dist, h, az, swing, ly });
  const B = V(bodge.position.x, 0, bodge.position.z);
  // Over his shoulder as the lorry pulls away: the camera on the line from the lorry through Bodge, behind him.
  const behindBodge = (uu) => { const L = V(lorry.position.x - 0.6, 0, lorry.position.z), d = L.clone().sub(B).setY(0).normalize(); const c = B.clone().addScaledVector(d, -2.3 - 0.15 * uu); return [c.x, 0.8, c.z, lerp(B.x, L.x, 0.4), 0.38, lerp(B.z, L.z, 0.4), 40]; };
  const SHOTS = {
    0: [near(V(B.x, 0, B.z - 0.2), -0.3, 1.75, 0.68, 0.42, 0.22), near(V(B.x, 0, B.z - 0.15), 0.35, 1.5, 0.55, 0.42, -0.2)],
    1: [near(B, 0.12, 1.25, 0.5, 0.42, -0.12)],
    2: [near(V(B.x, 0, B.z - 0.2), -0.45, 2.0, 0.7, 0.55, 0.22), near(V(B.x, 0, B.z - 0.2), 0.45, 2.0, 0.8, 0.6, -0.2)],
    3: [near(V(B.x, 0, B.z - 0.15), 0.5, 1.9, 0.85, 0.6, -0.2), near(binC, 1.35, 0.95, 1.45, 0.35, -0.12)],
    4: [near(binC, 0.45, 2.3, 0.95, 0.7, -0.22), near(binC, -0.4, 2.3, 0.75, 0.7, 0.22)],
    5: [near(binC, 0.25, 2.2, 0.85, 0.65, 0.2), near(B, -0.35, 1.5, 0.5, 0.38, 0.2)],
    6: [near(binC, 1.2, 1.7, 1.35, 0.25, -0.2), near(binC, -0.3, 2.2, 0.9, 0.6, 0.2)],
    7: [near(V(binC.x, 0, binC.z + 0.2), 0.7, 2.3, 0.7, 0.5, -0.25), behindBodge(u)],
    8: [full(0.4, 0.25)],
    9: [full(-0.5, 0.2), orbit(V(5.4, 0, KERB), u, { dist: 1.8, h: 0.95, az: 0.25, swing: -0.15, ly: 0.95 })],
    10: [full(0.6, -0.15), full(0.35, 0.2)],
    11: [full(1.1, -0.25), near(chairAt, 1.05, 1.45, 0.5, 0.45, -0.2)],
    12: [full(0.5, -0.2, 0.55), near(chairAt, 1.25, 1.45, 0.55, 0.5, -0.2)],
    13: [full(0.2, 0.2, 0.55), full(0.55, -0.2, 0.75)],
    14: [full(-0.35, 0.2, 0.75), full(0.4, -0.2, 0.6)],
    15: [full(0.55, 0.2, 0.5)],
    16: [full(0.25, 0.2, 0.5), full(1.0, -0.2, 0.5)],
    17: [ob(along, u, { dist: 3.4, h: 0.75, az: 1.15, swing: -0.75, push: -0.04, ly: 0.55 })],
    18: [near(chairAt, 0.6, 1.5, 0.55, 0.5, -0.2), near(V(GATE_X + 0.1, 0, WALL + 0.15), 2.45, 1.3, 0.55, 0.3, 0.12)],
    19: [near(B, 0.25, 1.3, 0.5, 0.42, -0.15)],
    20: [near(B, 0.35, 1.6, 0.6, 0.42, -0.2)],
  };
  const list = SHOTS[i];
  aim(list[Math.min(k, list.length - 1)], i);
  rain.fall(t, look.clone().setY(0), [5, 2.6, 4]);

  const centre = V(look.x, 0, look.z);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 2.6) { Object.assign(sc, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.1, far: 14 }); sc.updateProjectionMatrix(); }
  hemi.intensity = 1.05;

  const text = t < E(LAST) + 0.3 ? shown(LINES[beat.i][beat.k]) : '';
  if (caption.textContent !== text) caption.textContent = text;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: true,
  voice: starts.map((s, line) => ({ t: s, line })),
  music: { mood: 'lofi', seed: 4411, level: 0.36, warm: true, scenes: [{ start: 0, end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(17) + 1.1).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
