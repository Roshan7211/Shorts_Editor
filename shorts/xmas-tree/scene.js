/*
 * Arthur brings the Christmas tree home: Watch It Change #6, and the first in ONE SHOT: no cuts at all (Roshan, 7 Nov
 * 2026). The camera never stops travelling with the build down the street (as @enbiggen's machine videos do), and
 * it frames each beat by easing, over about a second, from one framing to the next: pushing in on each new part as
 * it pops on, racing ahead down the hill and looking back, letting the needles blow at the lens, rising for the wide
 * reveal of the convoy, and coming down at his front door for the tree that doesn't fit.
 *
 * Bright frosty afternoon to evening: the light drops on line 9 ("dark at four o'clock") and the windows, street
 * lamps and then the tree's own fairy lights come up. The build keeps the tree's green and ends red and gold.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { FRONT, GRIP, H, KERB, SEAT, buildBarrow, buildCart, buildHat, buildNeedles, buildScarf, buildSparkle, buildStall, buildStreet, buildTree } from './world.js';
import { buildArthur, palm } from './arthur.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.3) => clamp(prog(t, a, a + d));
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const slope = (x) => (H(x + 0.05) - H(x - 0.05)) / 0.1;

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.42, pauses: { 1: 0.05, 2: 0.1, 3: 0.15, 7: 0.15, 8: 0.1, 11: 0.1, 12: 0.35, 14: 0.15, 15: 0.2, 16: 0.25, 17: 0.1 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.3;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.n = n; b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => (i > LAST ? END : C(i, k) - 0.05);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42, tint: '#f2ece2', backdrop: ['#a8c0d8', '#e8dcc8'], envIntensity: 0.6, hemi: ['#d8e4f2', '#6a6050', 1.0],
  key: { color: '#ffe0b8', intensity: 2.6, position: [-2, 6, 8] }, shadow: 4,
  lens: { focus: 3, aperture: 0.00004, maxblur: 0.0012 }, bloom: [0.12, 0.4, 2.2], ao: null,
  film: { grain: 0.025, vignette: 0.22, aberration: 0.0005, warmth: 0.03, saturation: 1.22, contrast: 1.12 }, softShadows: true,
});
renderer.toneMappingExposure = 1.15;
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
// A low winter sun behind the camera (the camera mostly looks towards -z, at the houses).
const SKY = makeSky(renderer, { elevation: 9, azimuth: 15, turbidity: 5, rayleigh: 1.6, mie: 0.005, cover: 0.3, seed: 66 });
scene.background = SKY.background; scene.environment = SKY.environment;
scene.fog = new THREE.Fog('#c8d0dc', 30, 90);
const FOG_DAY = new THREE.Color('#c8d0dc'), FOG_NIGHT = new THREE.Color('#1e2838');
const SUN = V(-3.0, 7.0, 9.0);

/* ---------------------------------------------------------------- the world --- */

const street = buildStreet(); scene.add(street);
scene.add(buildStall());
const home = street.houses.reduce((a, h) => (Math.abs(h.position.x - 38.6) < Math.abs(a.position.x - 38.6) ? h : a));
const DOOR = V(home.userData.doorX, H(home.userData.doorX), FRONT);
const LANE = -2.5; // the build runs along the road near the kerb
const cart = buildCart(); scene.add(cart);
const tree = buildTree(1, 4); scene.add(tree);
const arthur = buildArthur(); scene.add(arthur);
const scarf = buildScarf(); arthur.body.add(scarf); scarf.position.set(0, 0.58, 0.0);
const hat = buildHat(); arthur.head.add(hat); hat.position.set(0, 0.24, -0.01); hat.rotation.z = 0.15;
const LOOKS = [{ shirt: '#c85a4a', hair: '#8a5a2a', skin: '#c88c62', trousers: '#2a3a5a' }, { shirt: '#3a8a5a', hair: '#d8c08a', skin: '#f2c8a8', trousers: '#5a4a3a' }, { shirt: '#f2c84a', hair: '#141210', skin: '#7a4e30', trousers: '#3a3a3a' }];
const neighbours = LOOKS.map((o) => { const s = buildArthur({ ...o, check: 0, glasses: false, braces: false, badge: false, spanner: false, watch: false }); scene.add(s); const sc = buildScarf(); s.body.add(sc); sc.position.set(0, 0.58, 0); return s; });
const theirTrees = neighbours.map((_, j) => { const t = buildTree(0.62, 10 + j); scene.add(t); return t; });
const barrows = ['#2a7ac8', '#3a9a5a', '#e8a82a'].map((c) => { const b = buildBarrow(c); scene.add(b); return b; });
const needles = buildNeedles(); scene.add(needles);
const sparkle = buildSparkle(); scene.add(sparkle);
// A soft light from the camera's side at night, so faces don't go black.
const fill = new THREE.PointLight('#c8d4ff', 0, 8, 1.2); scene.add(fill);
// Real light from the street lamps along the last stretch, for the evening.
const lampLights = [23.2, 32.4, 41.6].map((x) => { const l = new THREE.PointLight('#ffcf8a', 0, 10, 1.3); l.position.set(x, H(x) + 5.0, KERB + 0.4); scene.add(l); return l; });
const headlamp = new THREE.SpotLight('#ffe8c0', 0, 9, 0.6, 0.6, 1.2); scene.add(headlamp); scene.add(headlamp.target);

/* -------------------------------------------------------- where things go --- */

/** The build's x along the street, keyed to the lines: stands at the stall, rolls away down the hill, is pushed up,
 * pulled along, stops to be wrapped, creeps on in the dark, stops for the seat, picks up the neighbours, drives home. */
const KEYS = [
  [0, 2.4], [at(3) + 0.1, 2.4], [at(3, 1), 3.4], [at(4) - 0.1, 9.2], [at(4) + 0.4, 9.6], [at(5, 1), 10.8], [at(6) + 0.1, 12.2], [at(6) + 0.9, 12.3],
  [at(7, 1), 16.8], [at(8) + 0.2, 20.6], [at(9) + 0.3, 20.8], [at(10), 22.4], [at(11), 23.0], [at(12) - 0.1, 25.0], [at(12, 2) + 0.8, 25.2],
  [at(14) + 0.1, 27.8], [at(15) + 0.2, 28.4], [at(16) + 0.2, 33.2], [at(17), 34.0], [END, 34.0],
];
function cartX(t) {
  let n = 0; while (n + 1 < KEYS.length - 1 && KEYS[n + 1][0] <= t) n++;
  const [t0, x0] = KEYS[n], [t1, x1] = KEYS[Math.min(n + 1, KEYS.length - 1)];
  if (t1 <= t0) return x1;
  const p = clamp((t - t0) / (t1 - t0));
  // The roll down the hill speeds up; everything else eases.
  if (n === 2) return lerp(x0, x1, p * p);
  return lerp(x0, x1, smooth(p));
}
const where = (x, z = LANE) => V(x, H(x), z);
/** Puts the build (and anything in its frame) on the ground at x, tipped to the slope. */
function place(obj, x, z = LANE) { obj.position.copy(where(x, z)); obj.rotation.set(0, 0, Math.atan(slope(x))); }

/* --------------------------------------------------------------- the people --- */

const arm = (who, k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = who.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };
function walk(who, t, rate = 1.6, amount = 0.38, arms = true) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  who.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  who.knees.forEach((kn, k) => { kn.rotation.x = Math.max(0, (k ? a : -a)) * 0.9; });
  if (arms) who.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
  who.body.position.y = who.HIP + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.025;
}
function sit(who) { who.legs.forEach((l) => { l.rotation.x = -1.45; }); who.knees.forEach((k) => { k.rotation.x = 1.4; }); }
/** Both hands on the grips, from where he stands (or sits). */
const grips = (who, reach = 0.8) => { arm(who, 0, reach, 0.12, 0.2); arm(who, 1, reach, 0.12, 0.2); };

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
const camP = new THREE.Vector3(), camL = new THREE.Vector3();
/** A framing: the camera at target + offset (swung round the target by `swing` over the beat), looking at target + aim. */
function frame(tg, off, aim, u, swing = 0.1, push = 0.05) {
  const a = swing * (u - 0.5), c = Math.cos(a), s = Math.sin(a);
  const o = V(off[0] * c + off[2] * s, off[1], -off[0] * s + off[2] * c).multiplyScalar(1 - push * u);
  return [tg.clone().add(o), tg.clone().add(V(...aim))];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
const problem = (t) => { say(t, 'thud', 0.12, { pitch: 0.55 }); say(t + 0.01, 'clack', 0.05, { pitch: 0.45 }); };
const fix = (t) => { say(t, 'pop', 0.1, { pitch: 0.9 }); say(t + 0.05, 'chime', 0.04, { pitch: 1568 }); };
const jingle = (t, n = 6, g = 0.03) => { for (let k = 0; k < n; k++) say(t + k * 0.09, 'chime', g, { pitch: [2637, 3136, 2793, 3520][k % 4] }); };
{
  say(0.05, 'rustle', 0.08, { dur: 0.6 }); say(0.9, 'rustle', 0.07, { dur: 0.5 }); say(1.8, 'thud', 0.05, { pitch: 0.6 });
  fix(at(2) + 0.2); say(at(2) + 0.55, 'thud', 0.08, { pitch: 0.8 });
  say(at(3) + 0.15, 'roll', 0.07, { dur: 1.0 }); problem(at(3, 1) + 0.05); say(at(3, 1) + 0.2, 'roll', 0.09, { dur: 1.6 }); say(at(3, 1) + 0.6, 'whoosh', 0.05, { dur: 0.8 });
  // The squeal and the bell after the line: on "and brakes" they made it sound like "bricks".
  fix(at(4) + 0.3); say(E(4) + 0.05, 'squeal', 0.05, { dur: 0.4 }); say(E(4) + 0.3, 'chime', 0.04, { pitch: 2349 });
  say(at(5) + 0.1, 'roll', 0.05, { dur: 1.0 }); problem(at(5, 1) + 0.05); say(at(5, 1) + 0.3, 'creak', 0.05, { dur: 0.8, pitch: 0.7 });
  fix(at(6) + 0.2); say(at(6) + 0.6, 'engine', 0.05, { dur: 0.6, pitch: 1.6 });
  say(at(7) + 0.05, 'fan', 0.06, { dur: 1.6, pitch: 1.6 }); say(at(7) + 0.2, 'whoosh', 0.06, { dur: 1.0 }); problem(at(7, 1) + 0.05); say(at(7, 1) + 0.15, 'rustle', 0.09, { dur: 1.4 });
  fix(at(8) + 0.15); for (let k = 0; k < 4; k++) say(at(8) + 0.5 + k * 0.18, 'scrape', 0.04, { dur: 0.14 });
  problem(at(9, 1) + 0.05); say(at(9) + 0.6, 'wind', 0.03, { dur: 1.4 });
  fix(at(10) + 0.2); say(at(10) + 0.55, 'click', 0.09, { pitch: 1.1 }); jingle(at(10) + 0.6, 8, 0.035);
  problem(at(11, 1) + 0.05); say(at(11, 1) + 0.3, 'wind', 0.03, { dur: 1.0 });
  fix(at(12) + 0.15); fix(at(12, 1) + 0.1); fix(at(12, 2) + 0.1); say(at(12, 2) + 0.35, 'fan', 0.04, { dur: 1.0, pitch: 2.2 });
  for (let k = 0; k < 3; k++) say(at(13) + 0.5 + k * 0.35, 'pop', 0.04, { pitch: 1.4 + k * 0.1 });
  fix(at(14) + 0.2); for (let k = 0; k < 3; k++) say(at(14, 1) + 0.05 + k * 0.22, 'clack', 0.07, { pitch: 0.9 + k * 0.1 });
  say(at(15) + 0.1, 'roll', 0.07, { dur: 3.5 }); jingle(at(15) + 0.2, 10, 0.025);
  fix(at(16) + 0.1); jingle(at(16) + 0.2, 14, 0.045); say(at(16) + 1.3, 'kaching', 0.03);
  say(at(17) + 0.2, 'squeal', 0.03, { dur: 0.4 }); say(at(17, 1) + 0.4, 'rustle', 0.06, { dur: 0.6 });
  problem(at(18) + 0.05); say(at(18) + 0.1, 'rustle', 0.09, { dur: 0.8 }); say(at(18) + 0.5, 'creak', 0.05, { dur: 0.5, pitch: 1.3 });
  say(at(LAST) + 0.1, 'boing', 0.05, { pitch: 0.9 });
  for (let t = E(LAST) + 0.1; t < DURATION; t += 0.25) say(t, 'tick', 0.04, { pitch: 1 });
  for (const t of [0.4, at(5) - 0.2, at(9) - 0.1]) say(t, 'caw', 0.02);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const caption = el({ left: '130px', right: '130px', top: '1415px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '56px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 4px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 10px 20px rgba(0,0,0,.4)' });

/* ---------------------------------------------------------------- render --- */

/** Everything at time t; returns the framing (camera position and aim) the beat wants. */
function pose(t, n) {
  const beat = BEATS[n], i = beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  arthur.rest(); arthur.visible = true; arthur.rotation.set(0, Math.PI / 2, 0); arthur.position.set(0, 0, 0);
  neighbours.forEach((s) => { s.rest(); s.visible = false; s.rotation.set(0, 0, 0); });
  theirTrees.forEach((tt) => { tt.visible = false; tt.rotation.set(0, 0, 0); tt.lights(0); });
  barrows.forEach((b) => { b.visible = false; });
  sparkle.burst(0); cart.reset(); hat.visible = false;
  tree.inner.scale.setScalar(1); tree.rotation.set(0, 0, 0); tree.bucket.visible = false; tree.squash(0);

  /* the build */
  const X = cartX(t), Cg = where(X);
  place(cart, X);
  cart.board(pop(t, at(2) + 0.2));
  cart.bars(pop(t, at(4) + 0.25));
  cart.blower(pop(t, at(6) + 0.2));
  cart.pallet(pop(t, at(12) + 0.1)); cart.chair(pop(t, at(12) + 0.25));
  cart.roof(pop(t, at(12, 1) + 0.05)); cart.dryer(pop(t, at(12, 2) + 0.05));
  cart.sleigh(pop(t, at(16) + 0.1, 0.4));
  cart.roll(X);
  const blowing = t > at(7) - 0.1 && t < at(8) + 0.1 ? 1 : t > at(6) + 0.6 && t < at(7) ? 0.5 : t >= at(15) && t < at(17) ? 0.6 : 0;
  cart.blast(blowing ? blowing * (0.7 + 0.3 * Math.sin(t * 23)) : 0);

  /* the light: day, then dusk from line 9 */
  const night = ease(t, at(9) + 0.3, at(9, 1) + 0.4);
  light.intensity = lerp(2.6, 0.3, night); hemi.intensity = lerp(1.0, 0.45, night); fill.intensity = 0.7 * night; renderer.toneMappingExposure = lerp(1.15, 0.98, night);
  hemi.color.set(night > 0.5 ? '#8aa0c8' : '#d8e4f2');
  // One sky, dimmed (swapping to a night sky jumped in a single frame).
  scene.backgroundIntensity = lerp(1, 0.14, night); scene.environmentIntensity = lerp(0.6, 0.05, night);
  scene.fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, night);
  street.glow(ease(t, at(9) + 0.5, at(9, 1) + 0.6));
  lampLights.forEach((l) => { l.intensity = 4 * ease(t, at(9) + 0.5, at(9, 1) + 0.6); });
  const lit = ease(t, at(10) + 0.5, at(10) + 0.7);
  tree.lights(lit, t, lerp(1, 0.15, ease(t, at(17, 1), at(17, 1) + 0.8)));

  /* the tree */
  const bald = ease(t, at(7, 1) + 0.1, at(8) - 0.1);
  tree.bald(bald);
  tree.film(ease(t, at(8) + 0.35, at(8) + 1.3));
  needles.fly(t, t > at(7, 1) && t < at(8) + 0.2 ? Math.min(1, (t - at(7, 1)) * 2) * (1 - pop(t, at(8), 0.3)) : 0, Cg, 1.9);
  const upright = ease(t, at(2) + 0.3, at(2) + 0.9);
  const onDoor = ease(t, at(17, 1) + 0.1, at(17, 1) + 1.9), inDoor = ease(t, at(18) - 0.1, at(18) + 0.4);
  if (i >= 17 && (k === 1 || i > 17)) {
    // Off the sleigh, carried to his door, then shoved into the doorway: it won't go.
    // Carried in front of him to the doorstep, then shoved at the doorway.
    const from = cart.localToWorld(V(0, 0.12, 0)), step = DOOR.clone().add(V(0, 0.12, 1.05)), jam = DOOR.clone().add(V(0, 0.12, 0.42));
    tree.position.copy(from).lerp(step, onDoor).lerp(jam, inDoor); tree.position.y += Math.sin(Math.PI * onDoor) * 0.2;
    tree.rotation.set(0.1 * inDoor, 0, 0);
    tree.bucket.visible = true; tree.squash(inDoor * (0.22 + 0.08 * Math.sin(t * 9)));
    if (i === 18) tree.flicker(t);
  } else if (upright < 1 && i <= 2) {
    // On his shoulder, top pointing back, until he stands it up on the board.
    arthur.position.copy(where(lerp(0.6, 1.2, ease(t, 0, at(2))), LANE - 0.15 * (1 - upright)));
    arthur.position.y = H(arthur.position.x);
    arthur.updateMatrixWorld(true);
    const sh = arthur.localToWorld(V(0.3, 1.5, 0.05)); // his far shoulder, so the trunk doesn't cross his face
    const up = cart.localToWorld(V(0, 0.12, 0));
    tree.position.copy(sh).lerp(up, upright);
    tree.rotation.set(0, 0, lerp(Math.PI / 2 - 0.08, 0, upright));
    tree.position.x += lerp(0.35, 0, upright);
    tree.bucket.visible = upright > 0.6;
    // Netted (slim) while carried; it springs open as it stands.
    const open = upright < 0.7 ? 0 : (upright - 0.7) / 0.3, r = lerp(0.4, 1, open * open * (3 - 2 * open));
    tree.inner.scale.set(r, 1, r);
  } else {
    tree.position.copy(cart.localToWorld(V(0, 0.12, 0))); tree.rotation.copy(cart.rotation); tree.bucket.visible = true;
  }

  /* Arthur */
  const behind = (dx = -1.2) => { const p = cart.localToWorld(V(dx, 0, 0)); arthur.position.set(p.x, H(p.x), LANE); };
  if (i <= 1 || (i === 2 && upright < 1)) {
    if (i > 2 || !(upright < 1)) behind();
    // Staggering under it, both hands up holding it on his shoulder.
    arm(arthur, 0, 0.15, 0.1, 0.35); arm(arthur, 1, 1.9, -0.55, 1.6);
    if (t < at(1)) { walk(arthur, t, 1.2, 0.22, false); arthur.body.rotation.z = 0.06 * Math.sin(t * 5); }
    arthur.face(i === 1 ? 'flat' : 'sad'); arthur.head.rotation.set(0.05, i === 1 ? -1.2 : -1.1, -0.1);
    if (i === 1) arthur.look(0, 0);
    if (i === 2) { const p = upright; arm(arthur, 0, lerp(2.5, 0.9, p), 0.2, lerp(1.2, 0.3, p)); arm(arthur, 1, lerp(1.6, 0.9, p), 0.1, lerp(1.6, 0.3, p)); }
  } else if (i === 2) {
    behind(); arthur.face('flat'); arthur.head.rotation.y = -0.9; arm(arthur, 0, 0.5, 0.1, 0.3); arm(arthur, 1, 0.5, 0.1, 0.3);
  } else if (i === 3) {
    if (k === 0) { behind(); walk(arthur, t, 1.3, 0.3, false); grips(arthur, 1.0); arthur.face('smile'); arthur.head.rotation.y = -0.5; }
    else {
      // It runs away down the hill; he runs after it, falling behind, then catching up at the bottom.
      const lag = 2.2 * Math.sin(Math.PI * clamp(prog(t, at(3, 1), at(4)))), p = cart.localToWorld(V(-1.2 - lag, 0, 0));
      arthur.position.set(p.x, H(p.x), LANE); walk(arthur, t, 2.6, 0.6); arthur.body.rotation.x = 0.25; arthur.face('shout'); arm(arthur, 0, 1.7, 0.2, 0.2);
    }
  } else if (i <= 11) {
    behind();
    grips(arthur);
    const moving = Math.abs(cartX(t + 0.05) - X) > 0.004;
    if (moving) walk(arthur, t, 1.5, 0.32, false);
    if (i === 4) { arthur.face(u < 0.5 ? 'oh' : 'smile'); arthur.body.rotation.x = -0.15 * (1 - u); }
    if (i === 5) { if (k === 0) { arthur.face('smile'); arthur.head.rotation.y = -0.4; } else { arthur.body.rotation.x = 0.35; arthur.face('angry'); walk(arthur, t, 0.9, 0.35, false); grips(arthur, 1.1); arthur.body.position.y -= 0.06; } }
    if (i === 6) { arthur.face('smug'); arthur.head.rotation.y = 0.6; arthur.look(-0.8, -0.3); }
    if (i === 7) {
      // Pulled along, leaning back, feet skidding out in front.
      arthur.body.rotation.x = -0.25; arthur.legs.forEach((l) => { l.rotation.x = -0.4; }); arthur.position.y -= 0.03; grips(arthur, 1.1);
      arthur.face(k === 0 ? 'grin' : 'oh'); if (k === 1) { arthur.head.rotation.y = -1.1; arthur.look(-1, 0); }
    }
    if (i === 8) { arthur.face('flat'); const w = Math.sin(t * 9); arm(arthur, 0, 1.0 + 0.3 * w, 0.4 + 0.2 * w, 0.8); arm(arthur, 1, 1.0 - 0.3 * w, 0.4 - 0.2 * w, 0.8); }
    if (i === 9) { arthur.face(k === 0 ? 'smug' : 'oh'); if (k === 1) { arthur.head.rotation.y = 0.5 * Math.sin(t * 3); arthur.glasses(0.5); } }
    if (i === 10) { arthur.face('grin'); arthur.head.rotation.x = -0.25; arthur.look(0, 0.6); }
    if (i === 11) {
      if (k === 0) { arthur.face('smile'); }
      else { const f = ease(t, at(11, 1), at(11, 1) + 0.35); arthur.face('sad'); arm(arthur, 0, lerp(0.8, 1.35, f), lerp(0.12, -0.5, f), lerp(0.2, 2.0, f)); arm(arthur, 1, lerp(0.8, 1.35, f), lerp(0.12, -0.5, f), lerp(0.2, 2.0, f)); arthur.head.rotation.x = 0; arthur.body.rotation.z = 0.03 * Math.sin(t * 40); arthur.head.rotation.y = -1.2; }
    }
  } else {
    // Sitting in the camping chair, hands on the grips (and in the hairdryer's blast); at home, off to the door.
    const seat = cart.localToWorld(V(SEAT.x, 0, 0));
    arthur.position.set(seat.x, seat.y + SEAT.y - arthur.HIP + 0.1, LANE);
    const sitting = i < 17 || (i === 17 && k === 0);
    if (i === 12 && k === 0) {
      const s = ease(t, at(12) + 0.25, at(12) + 0.75); arthur.position.copy(cart.localToWorld(V(lerp(-1.2, SEAT.x, s), 0, 0))); arthur.position.y = lerp(H(arthur.position.x), seat.y + SEAT.y - arthur.HIP + 0.1, s); arthur.position.z = LANE;
      if (s > 0.5) sit(arthur); arthur.face('smile');
    } else if (sitting) { sit(arthur); grips(arthur, 1.22); arthur.face('smile'); }
    if (i === 12 && k === 2) { arthur.face('grin'); }
    if (i === 13) { arthur.head.rotation.y = 0.8; arthur.face('oh'); arthur.look(1, 0); }
    if (i === 14) { arthur.head.rotation.y = -1.3; arthur.face('smug'); }
    if (i === 15) { arthur.face(k === 2 ? 'grin' : 'smile'); if (k === 2) arthur.head.rotation.y = -0.6; }
    if (i === 16) { arthur.face('grin'); hat.visible = t > at(16) + 0.25; }
    if (i >= 16) hat.visible = t > at(16) + 0.25;
    if (!sitting) {
      // Climbs off, carries the tree to the door, shoves it in, turns to us.
      const off = cart.localToWorld(V(-0.4, 0, 0.7)), to = DOOR.clone().add(V(0, 0, 1.75)), push = DOOR.clone().add(V(-0.55, 0, 1.15)), aside = DOOR.clone().add(V(-0.9, 0, 1.35));
      const su = ease(t, at(17, 1), at(17, 1) + 0.45), seated = V(seat.x, seat.y + SEAT.y - arthur.HIP + 0.1, LANE);
      const p = onDoor; arthur.position.copy(seated).lerp(off, su).lerp(to, p).lerp(push, inDoor).lerp(aside, ease(t, at(19), at(19) + 0.5)); arthur.position.y = H(arthur.position.x) + (arthur.position.z < KERB ? 0.12 : 0);
      arthur.rotation.y = lerp(lerp(Math.PI / 2, Math.PI, Math.min(1, p * 1.6)), 2.5, inDoor);
      if (p > 0 && p < 1) walk(arthur, t, 1.6, 0.3, false);
      if (su < 1) { arthur.legs.forEach((l) => { l.rotation.x = -1.45 * (1 - su); }); arthur.knees.forEach((kn) => { kn.rotation.x = 1.4 * (1 - su); }); }
      arm(arthur, 0, lerp(1.22, 1.6, su), lerp(0.12, 0.3, su), lerp(0.2, 0.5, su)); arm(arthur, 1, lerp(1.22, 1.6, su), lerp(0.12, 0.3, su), lerp(0.2, 0.5, su));
      arthur.face(su < 0.5 ? 'smile' : 'flat');
      if (i === 18) { const q = inDoor; arthur.body.rotation.x = 0.18 * q; arm(arthur, 0, 1.6, lerp(0.3, 0.2, q), lerp(0.5, 0.2, q)); arm(arthur, 1, 1.6, lerp(0.3, 0.2, q), lerp(0.5, 0.2, q)); arthur.face('angry'); }
      if (i === 19) { arthur.rotation.y = lerp(2.5, 0.25, ease(t, at(19), at(19) + 0.5)); arthur.shrug(ease(t, at(19) + 0.35, at(19) + 0.75)); }
    }
  }
  // His scarf's on all day; the hat from the sleigh on.

  home.userData.leaf.rotation.y = 1.45 * ease(t, at(17, 1) + 0.8, at(17, 1) + 1.6);

  /* the neighbours: waving from the pavement with their trees, then riding in the barrows */
  if (i >= 13) neighbours.forEach((s, j) => {
    s.visible = true;
    const tt = theirTrees[j]; tt.visible = true; tt.lights(lit * 0.6, t + j);
    if (i === 13) {
      // On their doorsteps just ahead, by their trees, waving at the sleigh coming.
      const x = 28.6 + j * 1.2; s.position.set(x, H(x) + 0.12, FRONT + 0.75); s.rotation.y = -0.55;
      arm(s, 1, 2.6, 0.3, 0.3 + 0.3 * Math.sin(t * 9 + j)); s.face(['smile', 'grin', 'oh'][j]);
      tt.position.set(x + 0.5, H(x) + 0.12, FRONT + 0.6);
    } else {
      // In barrow j behind the sleigh: they pop in one by one on "Or three."
      const show = i > 14 || (k === 0 ? j === 0 && t > at(14) + 0.3 : t > at(14, 1) + 0.05 + (j - 1) * 0.22) || (k === 1 && j === 0);
      if (!show) { s.visible = false; tt.visible = false; return; }
      const bx = X - 2.75 - j * 1.6; place(barrows[j], bx); barrows[j].visible = true;
      const bp = barrows[j].localToWorld(V(-0.1, 0.35, 0)); s.position.set(bp.x, bp.y - s.HIP + 0.12, LANE); s.rotation.y = Math.PI / 2; sit(s);
      s.face(['grin', 'smile', 'grin'][j]); arm(s, 1, i === 16 ? 2.6 : 0.5, 0.2, 0.4 + (i === 16 ? 0.3 * Math.sin(t * 9 + j) : 0));
      const tp = barrows[j].localToWorld(V(0.18, 0.4, 0)); tt.position.copy(tp); tt.rotation.copy(barrows[j].rotation);
    }
  });

  /* the headlamp: the fairy lights show the road */
  headlamp.intensity = 25 * lit * (i < 17 ? 1 : 0);
  headlamp.position.copy(cart.localToWorld(V(0.4, 1.0, 0))); headlamp.target.position.copy(cart.localToWorld(V(4, 0, 0)));

  /* sparkles on each new part */
  const PARTS = [[at(2) + 0.2, () => cart.localToWorld(V(0, 0.15, 0))], [at(4) + 0.25, () => cart.localToWorld(V(-0.5, 1.0, 0))], [at(6) + 0.2, () => cart.localToWorld(V(-0.3, 0.35, 0))], [at(8) + 0.35, () => cart.localToWorld(V(0, 1.2, 0.4))], [at(10) + 0.5, () => cart.localToWorld(V(0, 2.0, 0))], [at(12) + 0.2, () => cart.localToWorld(V(-1.0, 0.6, 0))], [at(12, 1) + 0.05, () => cart.localToWorld(V(-0.9, 1.9, 0))], [at(12, 2) + 0.05, () => cart.localToWorld(V(-0.48, 1.13, 0))], [at(14) + 0.25, () => cart.localToWorld(V(-2.75, 0.6, 0))], [at(16) + 0.1, () => cart.localToWorld(V(-0.6, 0.8, 0.45))]];
  for (const [s, wh] of PARTS) if (t >= s && t < s + 0.7) { sparkle.position.copy(wh()); sparkle.burst(clamp(prog(t, s, s + 0.7)), s === at(16) + 0.1 ? 1.3 : 0.55); }

  /* the framing this beat wants */
  arthur.updateMatrixWorld(true); cart.updateMatrixWorld(true);
  const A = V(arthur.position.x, H(arthur.position.x), arthur.position.z);
  const G = V(X, H(X), LANE);
  const F = {
    '0,0': () => frame(A, [0.6, 1.5, 2.5], [-0.1, 1.3, 0], u, 0.12),
    '0,1': () => frame(A, [0.9, 1.45, 2.7], [-0.15, 1.25, 0], u, 0.12),
    '1,0': () => frame(A, [1.9, 1.45, 1.6], [-0.2, 1.3, 0], u, 0.08),
    '2,0': () => frame(G, [1.6, 1.5, 4.6], [-0.45, 0.95, 0], u, 0.1),
    '3,0': () => frame(G, [0.6, 1.0, 2.9], [-0.4, 0.75, 0], u, 0.1),
    '3,1': () => frame(G, [3.6, 1.2, 1.6], [-1.0, 0.8, 0], u, 0.1, 0),
    '4,0': () => frame(G, [0.9, 1.4, 3.0], [-0.45, 0.9, 0], u, 0.14),
    '5,0': () => frame(G, [1.8, 1.25, 2.6], [-0.4, 0.85, 0], u, 0.1),
    '5,1': () => frame(G, [-0.6, 1.3, 4.4], [-0.5, 0.95, 0], u, 0.1),
    '6,0': () => frame(G, [-0.3, 0.95, 2.3], [-0.1, 0.45, 0.3], u, 0.15),
    '7,0': () => frame(G, [2.6, 1.15, 2.5], [-0.4, 0.95, 0], u, 0.08, 0),
    '7,1': () => frame(G, [-0.6, 1.4, 4.4], [-0.6, 1.1, 0], u, 0.12, 0),
    '8,0': () => frame(G, [0.3, 1.4, 3.7], [-0.6, 1.1, 0], u, 0.2),
    '9,0': () => frame(G, [0.4, 1.6, 4.8], [-0.55, 1.3, -0.4], u, 0.1),
    '9,1': () => frame(G, [0.3, 1.5, 4.6], [-0.55, 1.2, -0.2], u, 0.1),
    '10,0': () => frame(G, [2.3, 1.2, 1.5], [0, 1.15, 0], u, 0.15),
    '11,0': () => frame(G, [1.8, 1.3, 2.4], [-0.4, 1.1, 0], u, 0.1),
    '11,1': () => frame(A, [1.0, 1.62, 1.05], [0, 1.55, 0], u, 0.1),
    '12,0': () => frame(G, [0.0, 1.5, 3.6], [-0.6, 0.95, 0], u, 0.1),
    '12,1': () => frame(G, [0.3, 2.3, 3.4], [-0.6, 1.3, 0], u, 0.1),
    '12,2': () => frame(G, [-0.2, 1.5, 2.2], [-0.75, 1.15, 0], u, 0.1),
    '13,0': () => frame(G, [2.4, 1.8, 3.8], [3.6, 1.1, -2.0], u, 0.06),
    '13,1': () => frame(G, [2.0, 1.9, 4.0], [2.6, 1.0, -1.8], u, 0.06),
    '14,0': () => frame(G, [0.6, 2.3, 4.6], [-1.6, 0.7, 0], u, 0.08),
    '14,1': () => frame(G, [3.4, 3.4, 3.4], [-2.0, 0.6, -0.3], u, 0.06, 0),
    '15,0': () => frame(G, [3.8, 3.6, 3.2], [-2.1, 0.6, -0.3], u, 0.06, 0),
    '15,1': () => frame(G, [4.2, 3.8, 3.0], [-2.25, 0.6, -0.3], u, 0.06, 0),
    '15,2': () => frame(G, [4.4, 4.2, 2.8], [-2.4, 0.6, -0.3], u, 0.06, 0),
    '16,0': () => frame(G, [2.6, 1.1, 2.4], [-1.0, 0.9, 0], u, 0.12),
    '17,0': () => frame(G, [2.8, 1.7, 3.8], [-0.6, 1.0, 0], u, 0.1),
    '17,1': () => frame(A, [1.6, 1.6, 3.6], [-0.2, 1.1, -0.5], u, 0.06),
    '18,0': () => frame(DOOR.clone().setY(H(DOOR.x)), [1.0, 1.5, 4.8], [-0.4, 1.15, 0.3], u, 0.08),
    '19,0': () => frame(A, [0.6, 1.6, 3.0], [0.3, 1.3, 0], u, 0.08),
  };
  return F[`${i},${k}`]();
}

/** The camera this beat wants at t, eased into the next beat's from just before it starts. */
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01));
  const W = (m) => (m > 0 ? Math.min(1.4, 0.9 * (BEATS[m].a - BEATS[m - 1].a)) : 1);
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  const w = next > n ? smooth(clamp(prog(t, BEATS[next].a - 0.6 * W(next), BEATS[next].a + 0.4 * W(next)))) : 0;
  const w0 = n > 0 ? smooth(clamp(prog(t, BEATS[n].a - 0.6 * W(n), BEATS[n].a + 0.4 * W(n)))) : 1;
  let [p, l] = pose(t, n);
  if (w0 < 1) { const [pp, lp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); }
  if (w > 0) { const [pn, ln] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); }
  return [p, l];
}
const SMOOTH = [-0.9, -0.6, -0.3, 0, 0.3, 0.6, 0.9].map((d) => [d, Math.exp(-(d * d) / (2 * 0.4 * 0.4))]);

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01));
  // One shot: the camera's path averaged over 1.8 s, so every change of framing glides (no whips, no cuts).
  const p = V(0, 0, 0), l = V(0, 0, 0); let sum = 0;
  for (const [d, k] of SMOOTH) { const [pp, ll] = rawCamera(t + d); p.addScaledVector(pp, k); l.addScaledVector(ll, k); sum += k; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum);
  pose(t, n); // the scene as this beat has it
  // Never inside the houses or under the road.
  p.z = Math.min(Math.max(p.z, FRONT + 0.6), 5.0); p.y = Math.max(p.y, H(p.x) + 0.35);
  camera.position.copy(p); look.copy(l); camera.lookAt(look);
  fill.position.copy(p).addScaledVector(p.clone().sub(l).normalize(), 1.2).add(V(0, 0.8, 0));
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);

  const centre = V(look.x, H(look.x), look.z);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 6) { Object.assign(sc, { left: -6, right: 6, top: 6, bottom: -6, near: 0.1, far: 30 }); sc.updateProjectionMatrix(); }

  const beat = BEATS[n];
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
  music: { mood: 'celesta', seed: 2512, level: 0.36, warm: true, scenes: [{ start: 0, end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(16) + 0.9).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
