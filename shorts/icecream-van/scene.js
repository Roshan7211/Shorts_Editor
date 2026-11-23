/*
 * Bodge builds an ice cream van: the first Watch It Change video, told and shot the way @unnecessaryengineering's
 * umbrella video is (studied frame by frame on 2 Nov 2026): the problem already happening at frame 0, full body and
 * medium-wide; each fix assembled on screen with a cut to a close angle on the new part, then back wide to show it
 * working; each problem acted out, not just said; the camera never still, a new angle on almost every phrase; small
 * white captions low down; a wide reveal for "We've invented…"; the last shot matching the first, so it loops.
 *
 * Lines (script.js), and where: 0-5 on the pavement by the ice cream shop (cone, freezer, backpack, tongue); 6-9 along
 * the pavement (wheels, kids, motor, running); 10-18 the van builds where it stops (seat, sun, roof, walls, kids,
 * hatch, money, speaker, paint); 19-21 Bodge steps out into the sun with a cone, as at the start.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { COOLER, PAVE, SEAT, buildCoin, buildCooler, buildHeat, buildIceCream, buildSparkle, buildStreet, buildSweat, buildVan } from './world.js';
import { buildBodge } from './bodge.js';
import { cap, hairdo, person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.25) => clamp(prog(t, a, a + d));

/* -------------------------------------------------------------- the timing --- */

// A half-second between lines, as the reference's are (its pauses are 0.5-0.7 s): time for each build to play.
const clock = timeline(VOICE, { lead: 0.0, gap: 0.42, pauses: { 1: 0.15, 3: 0.1, 5: 0.15, 7: 0.1, 11: 0.12, 15: 0.15, 18: 0.25 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.0;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 45, tint: '#fff6ea', backdrop: ['#bcdcf4', '#eef6fa'], envIntensity: 0.6, hemi: ['#fffaf0', '#8a8070', 0.5],
  key: { color: '#fff2dc', intensity: 2.0, position: [2, 5, 3] }, shadow: 3,
  lens: { focus: 2.5, aperture: 0.00012, maxblur: 0.002 }, bloom: [0.08, 0.3, 2.4], ao: { radius: 0.1, thickness: 1, blend: 0.8 },
  film: { grain: 0.02, vignette: 0.18, aberration: 0.0006, warmth: 0.035, saturation: 1.14, contrast: 1.06 }, softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKY = makeSky(renderer, { elevation: 48, azimuth: 150, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.2, seed: 6 });
scene.background = SKY.background; scene.environment = SKY.environment; scene.environmentIntensity = 0.32; scene.backgroundIntensity = 0.5;
scene.fog = new THREE.Fog('#d6e6f0', 9, 30);
const SUN = SKY.sun.clone().multiplyScalar(8);

/* ---------------------------------------------------------------- the world --- */

scene.add(buildStreet());
const bodge = buildBodge(); scene.add(bodge);
const cone = buildIceCream(); cone.scale.setScalar(1.25); scene.add(cone);
const cooler = buildCooler(); scene.add(cooler);
const van = buildVan(); scene.add(van);
const sparkle = buildSparkle(); scene.add(sparkle);
const sweat = buildSweat(); bodge.head.add(sweat);
const heat = buildHeat(); scene.add(heat);
const KID = [['#e8504a', '#2b1d14', '#f6d3b3'], ['#3a7ad8', '#5a3a22', '#9b6845'], ['#f2b81a', '#1b1b1b', '#e8b48f'], ['#8d5bd6', '#c8a050', '#c98b62'], ['#2fa86a', '#8a4b2a', '#6e4630']];
const kids = KID.map(([shirt, hair, skin], k) => {
  const d = person({ shirt, tie: shirt, hair, skin, trousers: ['#2a3a5a', '#3a3a3a', '#5a4a3a'][k % 3] });
  hairdo(d, hair, k % 2 === 1);
  if (k === 2) cap(d, '#e8504a');
  // No round glasses on the children: on the grown-up toy face they made the kids look like little old men.
  d.head.children.forEach((o) => { const g = o.geometry; if (g && ((g.type === 'TorusGeometry' && g.parameters.radius < 0.02) || (g.type === 'BoxGeometry' && g.parameters.width === 0.02))) o.visible = false; });
  d.scale.setScalar(0.72);
  scene.add(d);
  return d;
});
const coins = kids.map(() => { const c = buildCoin(); scene.add(c); return c; });

/* ------------------------------------------------------------ the people --- */

const arm = (d, k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = d.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };
const paw = (k) => { bodge.updateMatrixWorld(true); return bodge.arms[k].elbow.localToWorld(V(0, -0.09, 0.01)); };
const hand = (d, k) => { d.updateMatrixWorld(true); return d.arms[k].elbow.localToWorld(V(0, -0.135, 0.01)); };
function walkCat(t, rate = 1.8, amount = 0.45, swing = true) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  bodge.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  if (swing) bodge.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.8 : -a * 0.8; });
  bodge.body.position.y = 0.15 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.015;
  bodge.body.rotation.z = Math.sin(t * Math.PI * 2 * rate) * 0.05;
}
function sit() { bodge.legs.forEach((l) => { l.rotation.x = -1.45; }); }
function walkKid(d, t, rate = 1.9, amount = 0.4) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
  d.body.position.y = 0.27 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.012;
}
function restKid(d) {
  d.visible = false; d.rotation.set(0, 0, 0); d.body.rotation.set(0, 0, 0); d.body.position.set(0, 0.27, 0); d.head.rotation.set(0, 0, 0);
  d.dance(0, 0); d.shock(0); d.angry(0);
  d.legs.forEach((l) => l.rotation.set(0, 0, 0));
  d.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
}
const placeKid = (d, p, ry) => { d.visible = true; d.position.copy(p); d.rotation.y = ry; };

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 45], shake = 0, t = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/**
 * An orbit shot of `target`: `dist` away, `h` above its floor, at azimuth `az` (0 is straight in front, +z; positive
 * swings to the right), looking at `ly` above it. Over the beat (u 0..1) it swings by `swing` and moves in by `push`:
 * the camera never stops, as the reference's never does.
 */
function orbit(target, u, { dist = 1.6, h = 0.5, az = 0.4, swing = 0.2, push = 0.08, ly = 0.3, fov = 45 } = {}) {
  // Wide, sweeping moves (Roshan, 2 Nov 2026: "use wide camera movements so everything will be visible and viewer
  // also like to watch surroundings"): pulled well back so the street shows round the subject, a bigger arc round it
  // and a gentle rise over each shot.
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * 1.7 * e, d = dist * 2.1 * (1 - push * e);
  // Never inside the houses: their fronts are at z -0.3, so the camera stays out on the pavement or the road.
  const z = Math.max(target.z + Math.cos(a) * d, 0.08);
  return [target.x + Math.sin(a) * d, target.y + h + 0.14 * e, z, target.x, target.y + ly, target.z, fov];
}

/* --------------------------------------------------------------- the sound --- */

// A punch where each problem lands, a pop and a ding where each fix does, and the sounds of the action itself.
const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
const problem = (t) => { say(t, 'thud', 0.13, { pitch: 0.55 }); say(t + 0.01, 'clack', 0.05, { pitch: 0.45 }); };
const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.05, 'chime', 0.045, { pitch: 1568 }); };
const TUNE = [1047, 1319, 1568, 1319, 1397, 1175, 988, 1047];
const tune = (t0, gain = 0.06) => TUNE.forEach((f, k) => say(t0 + k * 0.17, 'chime', gain, { pitch: f }));
{
  for (let k = 0; k < 5; k++) say(0.35 + k * 0.42, 'drip', 0.07, { pitch: 0.8 + (k % 2) * 0.2 });
  say(at(1) + 0.15, 'clack', 0.09, { pitch: 0.5 }); say(at(1) + 0.17, 'thud', 0.08, { pitch: 1.4 });
  fix(at(2) + 0.6); for (let k = 0; k < 4; k++) say(at(2) + 0.3 + k * 0.1, 'click', 0.06, { pitch: 1 + k * 0.1 });
  say(at(3) + 0.3, 'chime', 0.04, { pitch: 2637 });
  problem(at(3, 1) + 0.25); say(at(3, 1) + 0.35, 'thud', 0.12, { pitch: 0.8 });
  fix(at(4) + 0.5); say(at(4, 1) + 0.1, 'boing', 0.06);
  problem(at(5) + 0.1); say(at(5, 1) + 0.3, 'squeal', 0.03, { dur: 0.4 });
  fix(at(6) + 0.3); fix(at(6) + 0.6); say(at(6, 1) + 0.2, 'roll', 0.05, { dur: 1.2 });
  problem(at(7) + 0.1); for (let k = 0; k < 6; k++) say(at(7, 1) + k * 0.18, 'tick', 0.05, { pitch: 0.7 });
  fix(at(8) + 0.4); say(at(8) + 0.9, 'click', 0.08, { pitch: 0.8 }); say(at(8, 1) + 0.15, 'roll', 0.07, { dur: 1.0 });
  problem(at(9) + 0.05); for (let k = 0; k < 8; k++) say(at(9) + 0.2 + k * 0.16, 'tick', 0.06, { pitch: 1.1 });
  fix(at(10) + 0.3);
  problem(at(11) + 0.05);
  fix(at(12) + 0.25); say(at(12) + 0.45, 'thud', 0.08, { pitch: 1.2 }); fix(at(12, 1) + 0.2); say(at(12, 2) + 0.2, 'chime', 0.04, { pitch: 2093 });
  problem(at(13)); for (let k = 0; k < 7; k++) say(at(13) + 0.35 + k * 0.17, 'thud', 0.07, { pitch: 1.6 + (k % 2) * 0.3 });
  say(at(14) + 0.2, 'scrape', 0.08, { dur: 1.1 }); say(at(14) + 1.35, 'thud', 0.09, { pitch: 1.1 }); say(at(14, 1) + 0.2, 'honk', 0.03);
  problem(at(15)); for (let k = 0; k < 5; k++) say(at(15, 1) + 0.1 + k * 0.14, 'clack', 0.05, { pitch: 2.2 });
  fix(at(16) + 0.3); tune(at(16, 1) + 0.05);
  say(at(17, 2) + 0.2, 'kaching', 0.07);
  fix(at(18) + 0.05); say(at(18) + 0.12, 'kaching', 0.05); say(at(18) + 0.6, 'chime', 0.045, { pitch: 2637 });
  for (let k = 0; k < 4; k++) say(at(20) + 0.1 + k * 0.32, 'drip', 0.07, { pitch: 0.8 });
  problem(at(LAST) + 0.05);
  // Something in every pause (silencedetect -40 dB, 0.3 s found seven gaps in the first render): drips, the strap,
  // the tongue snapping back, footsteps, and the ice cream dripping on to the end, where it loops to the start.
  say(at(1) - 0.45, 'drip', 0.07, { pitch: 1.1 }); say(at(1) - 0.2, 'drip', 0.06, { pitch: 0.9 });
  say(at(4) - 0.4, 'creak', 0.06, { dur: 0.4, pitch: 0.9 });
  say(at(4, 1) - 0.25, 'click', 0.08, { pitch: 1.3 });
  say(at(6) - 0.45, 'boing', 0.06, { pitch: 1.4 }); say(at(6) - 0.15, 'pop', 0.06, { pitch: 1.2 });
  for (let k = 0; k < 7; k++) say(at(19, 1) + 0.6 + k * 0.28, 'tick', 0.055, { pitch: 0.6 });
  for (let k = 0; k < 4; k++) say(at(13) - 0.35 + k * 0.1, 'thud', 0.06, { pitch: 1.5 });
  for (let k = 0; k < 4; k++) say(at(14) - 0.55 + k * 0.14, 'thud', 0.06, { pitch: 1.7 });
  say(at(15) - 0.5, 'boing', 0.05, { pitch: 0.8 }); say(at(15) - 0.25, 'clack', 0.05, { pitch: 2.4 });
  for (let k = 0; k < 4; k++) say(at(16) - 0.6 + k * 0.14, 'clack', 0.05, { pitch: 2.1 + k * 0.1 });
  tune(at(18) + 1.75, 0.05);
  for (let k = 0; k < 5; k++) say(at(20) + 1.3 + k * 0.3, 'drip', 0.065, { pitch: 0.75 + (k % 2) * 0.2 });
  for (let k = 0; k < 6; k++) say(at(LAST) + 0.6 + k * 0.28, 'drip', 0.065, { pitch: 0.8 + (k % 3) * 0.12 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// The reference's captions: plain white sentence case with a thin dark edge, one phrase at a time, low down.
const caption = el({ left: '150px', right: '150px', top: '1320px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '54px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 3px #000, 0 3px 0 #000, 3px 0 0 #000, -3px 0 0 #000, 0 -3px 0 #000, 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000, 0 8px 18px rgba(0,0,0,.35)' });

/* ---------------------------------------------------------------- places --- */

// Where it happens along the pavement: the start by the shop, the stretch the cart runs, where the van builds.
const START = V(-2.25, 0, PAVE + 0.05);
const VANAT = V(0.75, 0, 0.1);
/** Where Bodge (and his cart) are along the pavement at time t, from line 6 on. */
function travel(t) {
  const walkA = clamp(prog(t, at(6, 1), at(8))), zoom = clamp(prog(t, at(8, 1), at(10)));
  // Walking pace while he pulls it; then the motor runs it to where the van will stand.
  return lerp(START.x + 0.1, -1.2, walkA) + (VANAT.x - -1.2) * smooth(zoom);
}

/* ---------------------------------------------------------------- render --- */

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  bodge.rest(); bodge.visible = true; bodge.rotation.set(0, 0, 0); bodge.position.set(0, 0, 0);
  bodge.wag(t, 0.5); sweat.drip(t, false); heat.wave(t, false);
  kids.forEach(restKid); coins.forEach((c) => { c.visible = false; });
  cone.visible = false; cone.rotation.set(0, 0, 0); cooler.visible = false; cooler.scale.set(1, 1, 1); cooler.straps(0); cooler.frost(0); cooler.lidOpen(0); cooler.hum(t, false); cooler.cone.melt(0);
  van.reset(); van.visible = false; van.position.copy(VANAT); van.rotation.set(0, 0, 0);
  sparkle.burst(0);
  light.intensity = 2.0; hemi.intensity = 0.5;
  let v;

  if (i <= 5) {
    // ------------------------------------------------ by the shop: cone, freezer, backpack, tongue
    bodge.position.copy(START);
    bodge.rotation.y = 0.35;
    if (i === 0) {
      // The hook, from the first frame: walking out of the shop, cone in paw, already dripping down onto his paw.
      walkCat(t, 1.5, 0.3, false);
      bodge.position.x = START.x - 0.25 + t * 0.09;
      arm(bodge, 1, 1.25, 0.05, 1.1); arm(bodge, 0, 0.2, 0.1, 0.2);
      bodge.face(k === 0 ? 'smile' : 'oh'); bodge.head.rotation.x = 0.25; bodge.look(0.2, -0.8);
      cone.visible = true; cone.position.copy(paw(1)).add(V(0, 0.005, 0)); cone.melt(0.25 + t * 0.2);
      v = k === 0 ? orbit(bodge.position, u, { dist: 1.25, h: 0.42, az: 0.45, swing: -0.15, ly: 0.33 }) : orbit(bodge.position, u, { dist: 0.95, h: 0.48, az: 0.2, swing: 0.15, ly: 0.4 });
    } else if (i === 1) {
      // "Let's fix that." He looks at us; the goggles clank down; he cracks his paws.
      const drop = smooth(clamp(prog(t, at(1) + 0.1, at(1) + 0.3)));
      bodge.goggles(drop); bodge.face('grin'); bodge.rotation.y = 0.15;
      arm(bodge, 0, 1.0 + 0.25 * Math.sin(t * 14), 0.3, 1.6); arm(bodge, 1, 1.0 + 0.25 * Math.sin(t * 14 + 1), 0.3, 1.6);
      cone.visible = true; cone.position.copy(START).add(V(-0.16, 0, 0.05)); cone.rotation.z = 1.4; cone.melt(0.7, true);
      v = orbit(bodge.position, u, { dist: 0.7, h: 0.5, az: 0.1, swing: -0.15, ly: 0.45, push: 0.12 });
    } else if (i <= 3) {
      // The freezer goes together round the cone in his paw: walls up, lid on, frost. Then it's too heavy.
      const heavy = i === 3 && k === 1 ? smooth(clamp(prog(t, at(3, 1) + 0.15, at(3, 1) + 0.45))) : 0;
      arm(bodge, 1, lerp(1.2, 0.05, heavy), 0.05, lerp(0.9, 0, heavy)); arm(bodge, 0, 0.3, 0.2, 0.3);
      bodge.goggles(i === 2 ? 1 : 0);
      const build = i === 2 ? clamp(prog(t, at(2) + 0.3, at(2) + 1.3)) : 1;
      cooler.visible = true;
      // Held low at his side, in his right paw, so his face stays clear.
      const hold = paw(1).add(V(0.06, -0.17, 0.05));
      const floor = START.clone().add(V(0.14, 0, 0.12));
      cooler.position.copy(heavy > 0 ? hold.lerp(floor, heavy) : hold); cooler.position.y = Math.max(0, cooler.position.y);
      cooler.rotation.set(0, 0.35, heavy * 0.15);
      cooler.scale.set(1, Math.max(0.01, smooth(build)), 1); cooler.frost(i === 3 ? 1 : clamp(build * 2 - 1));
      cooler.hum(t, build >= 1); cooler.lidOpen(i === 2 ? (1 - smooth(clamp(prog(t, at(2) + 1.0, at(2) + 1.4)))) * 1.4 : 0);
      if (i === 2) { sparkle.position.copy(cooler.position).add(V(0, 0.15, 0)); sparkle.burst(clamp(prog(t, at(2) + 1.3, at(2) + 1.9))); }
      if (heavy > 0) { bodge.body.rotation.x = 0.35 * heavy; bodge.body.rotation.z = -0.25 * heavy; bodge.face('oh'); bodge.position.y = -0.02 * heavy; }
      else bodge.face(i === 3 ? 'grin' : 'smile');
      const tgt = START.clone().add(V(0.08, 0, 0.05));
      v = i === 2 ? orbit(tgt, u, { dist: 0.75, h: 0.42, az: 0.55, swing: -0.25, ly: 0.32 })
        : k === 0 ? orbit(tgt, u, { dist: 0.6, h: 0.38, az: -0.2, swing: 0.2, ly: 0.33 })
          : orbit(tgt, u, { dist: 1.15, h: 0.45, az: 0.6, swing: -0.15, ly: 0.25 });
    } else {
      // Straps on; it's on his back: hands free. Then the tongue: it can't reach over his shoulder.
      cooler.visible = true; cooler.frost(1); cooler.hum(t, true);
      cooler.straps(i === 4 ? pop(t, at(4) + 0.35, 0.35) : 1);
      const onBack = i === 4 ? smooth(clamp(prog(t, at(4) + 0.6, at(4) + 1.0))) : 1;
      bodge.rotation.y = i === 4 ? 0.5 : -0.35;
      bodge.updateMatrixWorld(true);
      const back = bodge.localToWorld(V(0, 0.16, -0.21));
      const ground = START.clone().add(V(0.14, 0, 0.12));
      cooler.position.copy(ground.lerp(back, onBack)); cooler.rotation.set(0, bodge.rotation.y + Math.PI * onBack, 0);
      if (i === 4) {
        if (k === 1) { arm(bodge, 0, 0.4, 2.4, 0.3 + 0.3 * Math.sin(t * 12)); arm(bodge, 1, 0.4, 2.4, 0.3 + 0.3 * Math.sin(t * 12 + 1)); bodge.face('grin'); bodge.wag(t, 1); bodge.body.position.y = 0.15 + Math.abs(Math.sin(t * 9)) * 0.03; }
        v = k === 0 ? orbit(START, u, { dist: 1.0, h: 0.4, az: -0.9, swing: 0.25, ly: 0.3 }) : orbit(START, u, { dist: 0.95, h: 0.42, az: 0.3, swing: -0.2, ly: 0.33 });
      } else {
        // Head round over his shoulder, tongue stretched as far as it goes; the lid's just out of reach.
        const strain = k === 1 ? smooth(clamp(prog(t, at(5, 1), at(5, 1) + 0.5))) : 0.3;
        bodge.head.rotation.set(-0.25, -1.1, 0.15); bodge.look(-1, 0.5); bodge.face('oh');
        bodge.tongue(1, lerp(1.2, 3.4, strain)); bodge.tongueBone.rotation.set(-0.15, 0, 0);
        bodge.body.rotation.y = -0.25 * strain;
        arm(bodge, 0, 0.3, 0.4, 0.2); arm(bodge, 1, 2.6, 0.3, 0.9);
        cooler.lidOpen(0.6);
        v = k === 0 ? orbit(START, u, { dist: 0.65, h: 0.5, az: -1.15, swing: 0.2, ly: 0.42 }) : orbit(START, u, { dist: 0.55, h: 0.5, az: -0.8, swing: 0.15, ly: 0.45, push: 0.1 });
      }
    }
  } else if (i <= 9) {
    // ------------------------------------------------ along the pavement: wheels, kids, motor, running
    const x = travel(t);
    van.visible = true; van.position.set(x - 0.15, 0, START.z - 0.05); van.roll(x * 1);
    van.wheels(i === 6 ? pop(t, at(6) + 0.25, 0.4) : 1); van.handle(i === 6 ? pop(t, at(6) + 0.55, 0.3) : 1);
    van.motor(i === 8 ? pop(t, at(8) + 0.35, 0.45) : i > 8 ? 1 : 0);
    cooler.visible = true; cooler.frost(1); cooler.hum(t, true); cooler.straps(i === 6 ? 1 - pop(t, at(6) + 0.2, 0.2) : 0);
    cooler.position.copy(van.position).add(COOLER); cooler.rotation.set(0, Math.PI / 2, 0);
    const front = van.position.clone().add(V(van.L / 2 + 0.47, 0, 0));
    const moving = (i === 6 && k >= 1) || i === 7 || i >= 9 || (i === 8 && k === 1);
    bodge.position.copy(front); bodge.rotation.y = Math.PI / 2;
    if (i >= 9 || (i === 8 && k === 1)) {
      // The motor runs it faster than he can walk: he sprints at the end of the handle, arms back, to keep up.
      walkCat(t, 3.4, 0.85); arm(bodge, 0, -0.9, 0.2, 0.1); arm(bodge, 1, 2.6, 0.1, 0.2);
      bodge.body.rotation.x = 0.3; bodge.face('oh'); bodge.wag(t, 1); bodge.goggles(0);
    } else if (moving) {
      walkCat(t, 1.6, 0.4); arm(bodge, 0, -0.5, 0.15, 0.1);
      bodge.rotation.y = Math.PI / 2; bodge.face(i === 7 ? 'oh' : 'grin');
      if (i === 7) { bodge.head.rotation.y = -1.6; bodge.look(-1, 0); }
    } else { arm(bodge, 0, -0.4, 0.2, 0.1); bodge.face('grin'); bodge.rotation.y = 1.0; bodge.goggles(i === 8 ? 1 : 0); }
    // The kids, following in a line behind the cart.
    if (i >= 7) kids.forEach((d, j) => {
      const lag = 0.35 + j * 0.24, kx = van.position.x - van.L / 2 - lag + (i >= 9 ? 0.35 * Math.sin(t * 2 + j) : 0);
      placeKid(d, V(kx, 0, START.z + (j % 2 ? 0.14 : -0.06)), Math.PI / 2); walkKid(d, t + j * 0.3, i >= 9 ? 2.8 : 1.8, i >= 9 ? 0.6 : 0.4);
      if (i === 7 && k === 0) d.position.x -= (1 - smooth(clamp(prog(t, at(7), at(7) + 0.8)))) * 1.5;
      if (j % 2 === 0) arm(d, 0, 2.5, 0.2, 0.2);
    });
    // Between him and the cart, so both are in the shot.
    const P = V((van.position.x + bodge.position.x) / 2, 0, START.z);
    if (i === 6) v = k === 0 ? orbit(van.position, u, { dist: 0.9, h: 0.3, az: 0.6, swing: -0.25, ly: 0.12 }) : orbit(P, u, { dist: 1.7, h: 0.5, az: 0.35, swing: -0.15, ly: 0.3 });
    // From ahead of him, looking back down the pavement: Bodge, the cart, and the line of kids behind it.
    else if (i === 7) v = k === 0 ? orbit(bodge.position.clone().add(V(-0.55, 0, 0)), u, { dist: 1.6, h: 0.6, az: 0.95, swing: -0.12, ly: 0.3 }) : orbit(van.position.clone().add(V(-1.25, 0, 0.05)), u, { dist: 1.05, h: 0.4, az: 0.45, swing: -0.2, ly: 0.25 });
    else if (i === 8) v = k === 0 ? orbit(van.position.clone().add(V(-0.15, 0, 0.1)), u, { dist: 0.45, h: 0.16, az: 0.15, swing: -0.25, ly: 0.12 }) : orbit(P.clone().add(V(0.4, 0, 0)), u, { dist: 1.7, h: 0.45, az: 0.6, swing: -0.3, ly: 0.3 });
    else v = k === 0 ? orbit(bodge.position, u, { dist: 1.2, h: 0.4, az: 1.1, swing: -0.2, ly: 0.32 }) : orbit(P.clone().add(V(0.2, 0, 0)), u, { dist: 2.0, h: 0.55, az: 0.2, swing: 0.15, ly: 0.3 });
    if (i === 8 && k === 0) { sparkle.position.copy(van.position).add(V(-0.25, 0.1, 0.1)); sparkle.burst(clamp(prog(t, at(8) + 0.8, at(8) + 1.4))); }
  } else {
    // ------------------------------------------------ where it stops: seat, sun, roof, walls, kids, hatch, speaker, paint
    van.visible = true; van.wheels(1); van.handle(i < 12 ? 1 : 1 - pop(t, at(12), 0.2)); van.motor(1);
    van.seat(i === 10 ? pop(t, at(10) + 0.25, 0.35) : 1);
    van.posts(i === 12 ? pop(t, at(12) + 0.15, 0.3) : i > 12 ? 1 : 0);
    van.roof(i === 12 ? pop(t, at(12) + 0.3, 0.35) : i > 12 ? 1 : 0);
    van.walls(i === 12 ? (k >= 1 ? pop(t, at(12, 1) + 0.1, 0.5) : 0) : i > 12 ? 1 : 0);
    van.saw(i === 14 ? clamp(prog(t, at(14) + 0.2, at(14) + 1.3)) : i > 14 ? 1 : 0);
    van.hatch(i === 14 ? clamp(prog(t, at(14) + 1.3, at(14) + 2.0)) : i > 14 ? 1 : 0);
    van.speaker(i === 16 ? pop(t, at(16) + 0.3, 0.3) : i > 16 ? 1 : 0);
    van.paint(i === 18 ? clamp(prog(t, at(18) + 0.05, at(18) + 0.8)) : i > 18 ? 1 : 0);
    cooler.visible = true; cooler.frost(1); cooler.hum(t, true); cooler.position.copy(van.position).add(COOLER); cooler.rotation.set(0, Math.PI / 2, 0);
    const inside = i >= 12 && !(i === 12 && k === 0);
    const out = i >= 19;
    // Bodge on the seat, facing forward; out in the sun from line 19.
    if (!out) {
      bodge.position.copy(van.position).add(SEAT); bodge.position.y = SEAT.y - 0.02;
      bodge.rotation.y = Math.PI / 2; sit();
      arm(bodge, 0, 1.2, 0.1, 0.4); arm(bodge, 1, 1.2, -0.1, 0.4);
    }
    const hot = i === 11;
    if (i === 10) { bodge.face(k === 0 ? 'grin' : 'smile'); bodge.wag(t, 1); }
    if (hot) {
      // Direct sunlight: brighter, hotter, sweating, panting.
      light.intensity = 2.8; hemi.intensity = 0.7; sweat.drip(t, true); bodge.face('oh'); bodge.tongue(1, 1.4); bodge.tongueBone.rotation.set(0.5, 0, 0);
      arm(bodge, 1, 2.2, 0.3, 1.8 + 0.4 * Math.sin(t * 14));
    }
    if (i === 12) { bodge.face(k === 2 ? 'smug' : 'grin'); if (k === 2) { arm(bodge, 0, 2.6, 0.4, 2.4); arm(bodge, 1, 2.6, 0.4, 2.4); } }
    // Kids: knocking on the walls, at the hatch with money, cheering at the van.
    const side = van.position.z + van.B / 2 + 0.22;
    if (i >= 13 && !out) kids.forEach((d, j) => {
      const kx = van.position.x + [-0.64, -0.48, 0.66, 0.8, 0.94][j];
      placeKid(d, V(kx, 0, side + [0.06, 0.14, 0.08, 0.0, 0.12][j]), Math.PI);
      if (i === 13) { arm(d, 0, 1.7 + 0.5 * Math.sin(t * 16 + j), 0, 0.6); arm(d, 1, 1.7 + 0.5 * Math.sin(t * 16 + j + 1.5), 0, 0.6); d.angry(1); d.position.z = side - 0.12; }
      else if (i === 15 || i === 17) { arm(d, 0, 2.3, 0.1, 0.3); coins[j].visible = true; coins[j].position.copy(hand(d, 0)).add(V(0, 0.02, 0)); coins[j].rotation.set(0, t * 3 + j, 0); }
      else if (i >= 16) { d.dance(t + j * 0.2, 0.7); }
    });
    if (inside && i >= 14 && !out) {
      // At the hatch now, on a low stool behind the counter, facing the kids: his whole face in the window.
      bodge.position.copy(van.position).add(V(0.04, 0, -0.03)); bodge.position.y = SEAT.y - 0.075; bodge.rotation.y = 0.15; sit();
      if (i === 14 && k === 1) { bodge.face('shout'); bodge.tongue(0); arm(bodge, 0, 1.8, 0.2, 0.2); arm(bodge, 1, 1.4 + 0.4 * Math.sin(t * 12), -0.2, 0.6); }
      if (i === 15) { bodge.face(k === 0 ? 'shout' : 'oh'); arm(bodge, 1, 1.6, 0.0, 0.3); }
      if (i === 16) { bodge.face('smug'); }
      if (i === 17) { bodge.face(k === 1 ? 'smug' : 'grin'); bodge.wag(t, 1); }
      if (i === 18) { bodge.face('grin'); arm(bodge, 0, 2.7, 0.4, 0.2); arm(bodge, 1, 2.7, 0.4, 0.2); }
    }
    if (i === 15 || i === 17) { coins.forEach((c, j) => { if (k >= 1 || i === 17) { c.visible = true; c.position.copy(van.position).add(V(van.HX - 0.15 + j * 0.06, van.HY0 + 0.025, van.B / 2 + 0.04)); c.rotation.set(Math.PI / 2, 0, j); } }); }
    if (i === 16 && k === 1) { van.horn.scale.setScalar(1 + 0.08 * Math.sin(t * 40)); }
    if (out) {
      // Out of the back, cone in paw, into the sun; it melts down his paw, as at the very start.
      const step = clamp(prog(t, at(19, 1), at(19, 1) + 1.0));
      const doorSide = van.position.clone().add(V(-van.L / 2 - 0.25, 0, 0.32));
      bodge.position.copy(doorSide).add(V(0.25 * step, 0, 0.15 * step)); bodge.rotation.y = 0.35;
      if (i === 19 && k === 1) walkCat(t, 1.5, 0.3, false);
      arm(bodge, 1, 1.25, 0.05, 1.1); arm(bodge, 0, 0.2, 0.1, 0.2);
      cone.visible = true; cone.position.copy(paw(1)).add(V(0, 0.005, 0));
      const melt = i === 19 ? 0 : i === 20 ? 0.25 + 0.6 * clamp(prog(t, at(20), at(20) + 1.4)) : 0.85;
      cone.melt(melt);
      bodge.face(i === 19 ? 'grin' : i === 20 ? 'oh' : 'flat'); bodge.head.rotation.x = i === 20 ? 0.25 : 0; bodge.look(i === 20 ? 0.2 : 0, i === 20 ? -0.8 : 0);
      light.intensity = 2.4;
      if (i === 19 && k === 0) kids.forEach((d, j) => { placeKid(d, V(van.position.x + [-0.64, -0.48, 0.66, 0.8, 0.94][j], 0, side + [0.06, 0.14, 0.08, 0.0, 0.12][j]), Math.PI); d.dance(t + j * 0.2, 0.5); });
    }
    const V0 = van.position, mid = V0.clone().add(V(0, 0, 0.1));
    const shots = {
      10: [orbit(V0.clone().add(V(0.1, 0, 0)), u, { dist: 0.85, h: 0.45, az: 0.9, swing: -0.25, ly: 0.3 })],
      11: [orbit(bodge.position.clone().setY(0), u, { dist: 0.75, h: 0.55, az: 1.6, swing: 0.15, ly: 0.48, push: 0.12 })],
      12: [orbit(mid, u, { dist: 1.3, h: 0.7, az: 0.5, swing: -0.2, ly: 0.4 }), orbit(mid, u, { dist: 1.35, h: 0.6, az: -0.4, swing: 0.2, ly: 0.38 }), orbit(V0.clone().add(V(0.2, 0, 0)), u, { dist: 0.8, h: 0.62, az: 1.4, swing: -0.15, ly: 0.48 })],
      13: [orbit(mid.clone().add(V(0, 0, 0.3)), u, { dist: 1.45, h: 0.85, az: 0.35, swing: -0.15, ly: 0.32 })],
      14: [orbit(V0.clone().add(V(van.HX, 0, 0.25)), u, { dist: 0.85, h: 0.8, az: 0.15, swing: 0.15, ly: 0.42 }), orbit(V0.clone().add(V(0, 0, 0.3)), u, { dist: 0.85, h: 0.82, az: 0.4, swing: -0.2, ly: 0.45 })],
      15: [orbit(V0.clone().add(V(0, 0, 0.45)), u, { dist: 0.9, h: 0.75, az: -0.5, swing: 0.2, ly: 0.38 }), orbit(V0.clone().add(V(van.HX, 0, 0.3)), u, { dist: 0.7, h: 0.8, az: 0.2, swing: -0.15, ly: 0.45 })],
      16: [orbit(V0.clone().add(V(0.36, van.TOP, 0)), u, { dist: 0.55, h: 0.2, az: 0.6, swing: -0.25, ly: 0.08 }), orbit(mid.clone().add(V(0, 0, 0.3)), u, { dist: 1.5, h: 0.8, az: -0.4, swing: 0.2, ly: 0.4 })],
      // Low enough to see his eyes under the awning.
      17: [orbit(V0.clone().add(V(-0.1, 0, 0.2)), u, { dist: 0.6, h: 0.5, az: 0.3, swing: -0.2, ly: 0.4 }), orbit(V0.clone().add(V(0.05, 0, 0.2)), u, { dist: 0.75, h: 0.52, az: -0.2, swing: 0.2, ly: 0.5 }), orbit(V0.clone().add(V(van.HX, 0, 0.3)), u, { dist: 0.6, h: 0.5, az: 0.3, swing: -0.2, ly: 0.42 })],
      18: [orbit(mid.clone().add(V(0.05, 0, 0.2)), u, { dist: 1.75, h: 0.85, az: 0.4, swing: -0.25, ly: 0.45, push: -0.04 })],
    };
    if (out) {
      const b = bodge.position.clone();
      v = i === 19 ? (k === 0 ? orbit(mid.clone().add(V(0, 0, 0.2)), u, { dist: 1.5, h: 0.8, az: -0.45, swing: 0.15, ly: 0.4 }) : orbit(b, u, { dist: 1.25, h: 0.42, az: 0.45, swing: -0.15, ly: 0.33 }))
        : i === 20 ? orbit(b, u, { dist: 0.95, h: 0.48, az: 0.2, swing: 0.15, ly: 0.4 }) : orbit(b, u, { dist: 1.25, h: 0.42, az: 0.45, swing: -0.15, ly: 0.33 });
    } else v = (shots[i] ?? shots[18])[Math.min(k, (shots[i] ?? shots[18]).length - 1)];
    if (i === 10 || i === 12 || i === 16 || i === 18) {
      const s = i === 10 ? at(10) + 0.25 : i === 12 ? at(12, k) + 0.3 : i === 16 ? at(16) + 0.3 : at(18) + 0.05;
      sparkle.position.copy(i === 16 ? van.position.clone().add(V(0.36, van.TOP + 0.1, 0)) : van.position.clone().add(V(0, i === 18 ? 0.6 : 0.3, 0.2)));
      sparkle.burst(clamp(prog(t, s, s + 0.6)), i === 18 ? 0.7 : 0.3);
    }
  }

  aim(v, 0, t);
  // The sun's shadows follow the action.
  const centre = V(look.x, 0, look.z);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 3) { Object.assign(sc, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 40 }); sc.updateProjectionMatrix(); }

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
  music: { mood: 'whimsy', seed: 2611, level: 0.36, warm: true, scenes: [{ start: 0, end: at(10), kind: 'device' }, { start: at(10), end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(18) + 1.0).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
