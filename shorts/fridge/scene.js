/*
 * How to build your own fridge: the reference's way of telling it and of shooting it (Roshan, 2 Nov 2026, from
 * @unnecessaryengineering's umbrella and suitcase videos). The script is a chain of commands and new problems that
 * overreaches (a fridge, a fridge that follows you, a walk-in fridge, a supermarket) and loops back to sour milk.
 * The shooting follows theirs: a new angle on every phrase (about every 1.5 s), the camera always moving, the build
 * the hero of every frame with the person beside it, each new part popping on; small sentence-case captions low
 * down; a bright sunny kitchen, then a pastel street.
 *
 * Lines (script.js), and where: 0-10 the kitchen (the build on its floor), 11-12 the street (the shop, the pavement),
 * 13-16 the lot (the fridge grows into a supermarket), 17 inside it, 18 outside, the door wide open.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import {
  FD, FH, FW, KITCHEN, LOT, STREET,
  buildCarPark, buildFridge, buildGlass, buildIceBag, buildIceCream, buildItem, buildKitchen, buildSparkle, buildStink, buildStreet, buildTrolley,
} from './world.js';
import { hairdo, person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

// From 0.0 s; lines nearly back to back, a beat after the jokes.
const clock = timeline(VOICE, { lead: 0.0, gap: 0.1, pauses: { 10: 0.08, 16: 0.1 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.25;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.1) * 30) / 30;
/** Every caption of every line, in order: {i, k, a, b} (when it starts, when the next one does). */
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42,
  tint: '#fff6ea',
  backdrop: ['#bcdcf4', '#eef6fa'],
  envIntensity: 0.65,
  hemi: ['#fffaf0', '#8a8070', 0.75],
  key: { color: '#fff4e2', intensity: 2.6, position: [2, 5, 3] },
  shadow: 3,
  lens: { focus: 2.5, aperture: 0.0006, maxblur: 0.002 },
  bloom: [0.07, 0.4, 1.25],
  ao: { radius: 0.12, thickness: 1, blend: 0.8 },
  film: { grain: 0.022, vignette: 0.2, aberration: 0.0008, warmth: 0.03, saturation: 1.16, contrast: 1.06 },
  softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const ROOM = { bg: scene.background, env: scene.environment };
const SKY = makeSky(renderer, { elevation: 42, azimuth: 150, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.25, seed: 4 });
function setting(where) {
  bokeh.uniforms.aperture.value = where === 'in' ? 0.0006 : 0.00012;
  // The physical sky is very bright: shown at full strength its glow (bloom) washed the people out.
  scene.backgroundIntensity = where === 'in' ? 1 : 0.45;
  if (where === 'in') { scene.background = ROOM.bg; scene.environment = ROOM.env; scene.environmentIntensity = 0.65; scene.fog = null; light.intensity = 2.6; hemi.intensity = 0.75; return V(1.6, 3.4, 2.4); }
  scene.background = SKY.background; scene.environment = SKY.environment; scene.environmentIntensity = 0.3; scene.fog = new THREE.Fog('#cfe0ec', 45, 90);
  light.intensity = 1.7; hemi.intensity = 0.4; return SKY.sun.clone().multiplyScalar(8);
}

/* ---------------------------------------------------------------- the world --- */

scene.add(buildKitchen(), buildStreet());
const fridge = buildFridge(); scene.add(fridge);
const sparkle = buildSparkle(); scene.add(sparkle);
const carton = buildItem('milk'); carton.scale.setScalar(1.3); scene.add(carton);
const glassCup = buildGlass(); scene.add(glassCup);
const stink = buildStink(); scene.add(stink);
const iceBag = buildIceBag(); scene.add(iceBag);
const usedBags = Array.from({ length: 8 }, () => { const b = buildIceBag(); b.scale.set(1, 0.35, 1); scene.add(b); return b; });
const cone = buildIceCream(); scene.add(cone);
const shelfMilk = buildItem('milk'); scene.add(shelfMilk);
const yoghurt = new THREE.Group(); { const m = (c, r = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: r }); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.07, 20), m('#ffffff', 0.4)); a.position.y = 0.035; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.006, 20), m('#ff7aa2', 0.3)); b.position.y = 0.072; yoghurt.add(a, b); yoghurt.traverse((o) => { o.castShadow = true; }); } scene.add(yoghurt);
const bagGeo = new THREE.BoxGeometry(0.16, 0.2, 0.1), bagMat = new THREE.MeshStandardMaterial({ color: '#c89a62', roughness: 0.9 });
const shopping = Array.from({ length: 10 }, (_, k) => { const b = new THREE.Mesh(bagGeo, bagMat); b.castShadow = b.receiveShadow = true; const top = buildItem(['bread', 'cereal', 'juice', 'milk'][k % 4]); top.position.y = 0.06; top.scale.setScalar(0.8); b.add(top); scene.add(b); return b; });
const carPark = buildCarPark(); carPark.position.copy(LOT).add(V(0, 0, 2.05)); scene.add(carPark);
const trolleys = Array.from({ length: 4 }, () => { const t = buildTrolley(false); t.scale.setScalar(0.7); scene.add(t); return t; });

const hero = hairdo(person({ shirt: '#2fa86a', tie: '#2fa86a', hair: '#c8642a', skin: '#f1c7a0', trousers: '#2a3a5a' }), '#c8642a');
const SHIRTS = ['#e8504a', '#3a7ad8', '#f2b81a', '#8d5bd6', '#ff7aa2'];
const strangers = SHIRTS.map((c, k) => { const d = person({ shirt: c, tie: c, hair: ['#2b1d14', '#5a3a22', '#1b1b1b', '#c8a050', '#8a4b2a'][k], skin: ['#f6d3b3', '#9b6845', '#e8b48f', '#c98b62', '#6e4630'][k], trousers: ['#2a3a5a', '#3a3a3a', '#5a4a3a'][k % 3] }); if (k % 2) hairdo(d, ['#2b1d14', '#5a3a22', '#1b1b1b', '#c8a050', '#8a4b2a'][k], k === 3); return d; });
const PEOPLE = [hero, ...strangers];
PEOPLE.forEach((d) => scene.add(d));

/* -------------------------------------------------------------- the people --- */

function rest(d) {
  d.visible = false; d.position.set(0, 0, 0); d.rotation.set(0, 0, 0);
  d.body.rotation.set(0, 0, 0); d.body.position.set(0, 0.27, 0); d.head.rotation.set(0, 0, 0);
  d.dance(0, 0); d.shock(0); d.angry(0);
  d.legs.forEach((l) => l.rotation.set(0, 0, 0));
  d.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
}
function stand(d, p, ry = 0) { d.visible = true; d.position.copy(p); d.rotation.y = ry; return d; }
function arm(d, k, fwd, out = 0, bend = 0) { const { shoulder, elbow, sx } = d.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); }
const hand = (d, k) => { d.updateMatrixWorld(true); return d.arms[k].elbow.localToWorld(V(0, -0.135, 0.01)); };
function walk(d, t, rate = 1.8, amount = 0.4) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
  d.body.position.y = 0.27 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.012;
}
function cheer(d, t, k = 0) { const b = Math.abs(Math.sin(t * 9 + k)); d.body.position.y = 0.27 + b * 0.03; arm(d, 0, 2.7, 0.35, 0.2 * b); arm(d, 1, 2.7, 0.35, 0.2 * b); }
function thumbs(d) { arm(d, 0, 1.6, 0.2, 1.4); }
function sniff(d, t, p) { d.body.rotation.x = -0.25 * p; d.head.rotation.x = -0.2 * p; d.shock(p > 0.5 ? 1 : 0); arm(d, 1, 1.4, -0.3, 1.9 * p); d.head.rotation.y = 0.15 * Math.sin(t * 12) * p; }

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 42], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/**
 * An orbit shot of `target`: from `dist` away, `h` above the target's floor, at azimuth `az` (0 is straight in front,
 * +z; positive swings to the right), looking at `ly` above it. Over the beat (u 0..1) it swings by `swing` and moves
 * in by `push` of its distance: the camera never stops, as the reference's never does.
 */
function orbit(target, u, { dist = 1.6, h = 0.5, az = 0.4, swing = 0.22, push = 0.08, ly = 0.3, fov = 50 } = {}) {
  // A wide lens and room to spare: the person and the whole build share the frame (the reference's framing).
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * 1.3 * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half, sun) {
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 40 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

// Nothing in the pauses but the music: a punch where each problem starts, a pop and a ding where each fix lands, and
// the sounds of the action itself. No whooshes, no beds, no drones (Roshan, 1 Nov 2026).
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  for (let k = 0; k < 4; k++) say(0.55 + k * 0.22, 'drip', 0.06, { pitch: 0.8 });
  fix(at(2) + 0.35);
  problem(at(3, 1));
  for (let k = 0; k < 10; k++) say(at(4) + 0.4 + k * 0.07, 'clack', 0.05, { pitch: 2.4 + (k % 3) * 0.2 });
  fix(at(5)); problem(at(5, 1)); say(at(5, 2) + 0.3, 'splash', 0.06, { dur: 0.4 });
  fix(at(6, 1) + 0.2);
  problem(at(7, 1)); for (let k = 0; k < 6; k++) say(at(7, 2) + k * 0.2, 'thud', 0.05, { pitch: 1.4 });
  fix(at(8) + 0.4); say(at(8, 1) + 0.2, 'pop', 0.08, { pitch: 1.2 });
  say(at(9, 1) + 0.2, 'pop', 0.09, { pitch: 0.7 });
  say(at(10) + 0.05, 'pop', 0.12, { pitch: 0.8 }); say(at(10) + 0.1, 'kaching', 0.06);
  problem(at(11)); for (let k = 0; k < 3; k++) say(at(11, 1) + 0.2 + k * 0.3, 'drip', 0.05);
  fix(at(12) + 0.25); say(at(12, 1) + 0.2, 'click', 0.09, { pitch: 1.1 }); say(at(12, 2) + 0.3, 'chime', 0.05, { pitch: 2637 });
  problem(at(13)); say(at(13, 2) + 0.1, 'creak', 0.08, { dur: 0.6, pitch: 1.3 }); say(at(13, 3) + 0.05, 'creak', 0.08, { dur: 0.5, pitch: 1.1 });
  problem(at(14)); fix(at(14, 2) + 0.4); say(at(14, 2) + 0.5, 'kaching', 0.06);
  fix(at(15, 1) + 0.15); fix(at(15, 2) + 0.1); fix(at(15, 3) + 0.15);
  say(at(16) + 0.05, 'kaching', 0.07);
  problem(at(17, 1));
  problem(at(LAST) + 0.05); say(at(LAST) + 0.6, 'creak', 0.08, { dur: 0.8, pitch: 0.8 });
  say(DURATION - 0.75, 'chime', 0.04, { pitch: 2093 }); say(DURATION - 0.45, 'chime', 0.035, { pitch: 2637 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// Captions as the reference sets them: plain white sentence case with a thin dark edge, one phrase at a time, low down.
const caption = el({ left: '140px', right: '140px', top: '1330px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '56px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 3px #000, 0 3px 0 #000, 3px 0 0 #000, -3px 0 0 #000, 0 -3px 0 #000, 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000, 0 8px 18px rgba(0,0,0,.35)' });
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '100px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:72px">I built my own</span><br><span style="color:#7ad8ff">fridge</span> 🧊`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const follow = followButton(over, { top: 1345, font: FONT });

/* ---------------------------------------------------------------- render --- */

const SPOT = KITCHEN.clone().add(V(0.25, 0, -0.2));
/** Between him and the build: what the kitchen shots look at, so both are whole in frame. */
const PAIR = SPOT.clone().add(V(-0.2, 0, 0.05));
/** The fridge's size as it grows (line 13 to 15): 1, the walk-in size, the supermarket's. */
function growth(t) {
  const tall = smooth(clamp(prog(t, at(13, 2), at(13, 3)))), wide = smooth(clamp(prog(t, at(13, 3), at(13, 4)))), shop = smooth(clamp(prog(t, at(15), at(15) + 0.9)));
  // The supermarket is wider than it is tall: 7 times as wide, 3.4 times as tall as the fridge.
  return { sy: lerp(1, 2.6, tall) * lerp(1, 3.4 / 2.6, shop), sxz: lerp(1, 2.6, wide) * lerp(1, 7 / 2.6, shop), shop, grown: tall * wide };
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? at(16, 1) + 0.6 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 16 : t >= END ? LAST : beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  PEOPLE.forEach(rest);
  for (const o of [carton, glassCup, iceBag, cone, shelfMilk, yoghurt, ...usedBags, ...shopping, ...trolleys]) o.visible = false;
  stink.waft(t, false); sparkle.burst(0); carPark.show(0);
  // The build, reset: then each line sets what it has by now.
  const F = fridge;
  F.position.copy(SPOT); F.rotation.set(0, 0, 0); F.scale.setScalar(1);
  F.box(0); F.milk(false); F.ice(0); F.wool(0); F.cabinet(0); F.doorOn(0); F.door(0); F.pipes(0, t); F.pump(0, t, 0); F.wheels(0); F.lift(0); F.battery(0, t); F.eye(0, t); F.till(0); F.shelves(0); F.sign(0); F.visible = true;
  let v, sun = V(1.6, 3.4, 2.4), centre = SPOT.clone(), half = 2.5, shake = 0;
  const has = (line, kk = 0) => t >= at(line, kk);

  if (i <= 10) {
    sun = setting('in');
    // What the build has by line 2 to 10.
    F.visible = i >= 2;
    const boxOn = i >= 2 && i < 8 ? pop(t, at(2) + 0.3) : i >= 8 ? 1 - clamp(prog(t, at(8), at(8) + 0.35)) : 0;
    F.box(boxOn); F.milk(i >= 2);
    const melt = i === 5 ? 0.85 * clamp(prog(t, at(5, 1), at(5, 2) + 0.3)) : i > 5 ? 0.85 : 0;
    const level = i >= 4 && i < 8 ? F.ice(i === 4 ? clamp(prog(t, at(4) + 0.4, at(4) + 1.4)) : 1, melt) : 0;
    if (i >= 5 && i < 8) F.float(t, level);
    F.wool(i >= 6 && i < 8 ? pop(t, at(6, 1) + 0.2, 0.3) : i === 8 ? 1 - clamp(prog(t, at(8), at(8) + 0.3)) : 0);
    F.cabinet(i >= 8 ? pop(t, at(8) + 0.35, 0.3) : 0);
    F.pipes(i >= 8 ? pop(t, at(8, 1) + 0.15, 0.3) : 0, t);
    F.pump(i >= 9 ? pop(t, at(9, 1) + 0.15, 0.3) : 0, t, i === 9 && has(9, 1) ? 1 : 0);
    F.doorOn(i >= 10 ? pop(t, at(10) + 0.05, 0.25) : 0);
    if (i === 10) F.door(t < at(10, 1) + 0.3 ? 0 : 1.3 * smooth(clamp(prog(t, at(10, 1) + 0.3, at(10, 1) + 0.8))));
    if (i >= 8) { F.milk(true); }
    const mid = SPOT.clone().add(V(0, 0.25, 0));
    sparkle.position.copy(SPOT).add(V(0, 0.35, 0));
    const here = SPOT.clone().add(V(-0.42, 0, 0.14));

    if (i === 0) {
      // The hook: at the worktop he pours the milk, and it plops out in lumps; then the smell.
      F.visible = false;
      const top = KITCHEN.clone().add(V(-1.6, 0.315, -0.85));
      stand(hero, KITCHEN.clone().add(V(-1.62, 0, -1.22)), 0);
      const pour = clamp(prog(t, 0.25, 1.6));
      arm(hero, 0, 1.55, -0.1, 0.5);
      if (k === 1) sniff(hero, t, smooth(clamp(u * 3)));
      carton.visible = true; carton.position.copy(hand(hero, 0)).add(V(0, -0.05, 0)); carton.rotation.set(0, 0, -1.9 * smooth(clamp(prog(t, 0.1, 0.5))) * (1 - smooth(clamp(prog(t, 1.8, 2.2)))));
      glassCup.visible = true; glassCup.position.copy(top).add(V(0.1, 0, 0.02)); glassCup.pour(pour, 0.22);
      if (k === 1) { stink.position.copy(glassCup.position).add(V(0, 0.12, 0)); stink.waft(t, true); }
      v = k === 0 ? orbit(top.clone().setY(0).add(V(0, 0, -0.15)), u, { dist: 1.15, h: 0.62, az: 0.45, swing: -0.25, ly: 0.4 }) : orbit(top.clone().setY(0).add(V(0, 0, -0.12)), u, { dist: 0.95, h: 0.6, az: -0.2, swing: 0.2, ly: 0.42 });
      centre = top;
    } else if (i === 1) {
      // "Let's fix that." He turns to us, slams the carton down, rolls up his sleeves.
      F.visible = false;
      stand(hero, KITCHEN.clone().add(V(-0.3, 0, -1.2)), 0.3); arm(hero, 0, 0.6 + 0.5 * Math.sin(t * 8), 0.4, 1.0); arm(hero, 1, 0.6 + 0.5 * Math.sin(t * 8 + 1), 0.4, 1.0);
      carton.visible = true; carton.position.copy(KITCHEN).add(V(-0.45, 0.37, -1.62)); stink.position.copy(carton.position).add(V(0, 0.22, 0)); stink.waft(t, true);
      v = orbit(KITCHEN.clone().add(V(-0.3, 0, -1.2)), u, { dist: 1.6, h: 0.55, az: 0.35, swing: -0.3, ly: 0.36, push: 0.12 });
    } else if (i <= 3) {
      // A box pops on the floor with the milk in it; the sun pours on it; but inside it is warm: the smell again.
      stand(hero, here, 1.2);
      if (i === 2) { arm(hero, 0, 1.0, 0.2, 0.2); sparkle.burst(clamp(prog(t, at(2) + 0.3, at(2) + 0.9))); v = orbit(PAIR, u, { dist: 1.7, h: 0.75, az: 0.55, swing: -0.25, ly: 0.22 }); }
      else if (k === 0) { thumbs(hero); v = orbit(PAIR, u, { dist: 1.55, h: 0.4, az: -0.5, swing: 0.25, ly: 0.25 }); }
      else { hero.shock(k === 2 ? 1 : 0); if (k === 2) { sniff(hero, t, 1); stink.position.copy(SPOT).add(V(-0.06, 0.45, 0)); stink.waft(t, true); } v = k === 1 ? orbit(SPOT.clone().add(V(-0.12, 0, 0)), u, { dist: 1.15, h: 1.25, az: 0.25, swing: 0.2, ly: 0.15, push: 0.1 }) : orbit(PAIR, u, { dist: 1.5, h: 0.6, az: 0.9, swing: -0.25, ly: 0.3 }); }
    } else if (i <= 5) {
      // Ice poured in from a bag; "Perfect!"; it melts and the cheese floats.
      stand(hero, here, 1.2);
      if (i === 4) {
        arm(hero, 0, 1.9, -0.1, 0.4); arm(hero, 1, 1.9, -0.1, 0.4);
        iceBag.visible = true; iceBag.position.copy(hand(hero, 0).add(hand(hero, 1)).multiplyScalar(0.5)).add(V(0.05, -0.05, 0)); iceBag.rotation.set(0, 0, -2.2 * smooth(clamp(prog(t, at(4) + 0.2, at(4) + 0.6))));
        v = orbit(SPOT.clone().add(V(-0.15, 0, 0)), u, { dist: 1.4, h: 1.25, az: 0.25, swing: 0.3, ly: 0.2 });
      } else if (k === 0) { cheer(hero, t); v = orbit(PAIR, u, { dist: 1.45, h: 1.2, az: -0.3, swing: 0.3, ly: 0.2 }); }
      else { hero.shock(1); hero.head.rotation.x = 0.4; v = orbit(SPOT.clone().add(V(-0.12, 0, 0)), u, { dist: 1.05, h: 1.3, az: k === 1 ? 0.15 : -0.25, swing: 0.25, ly: 0.12, push: 0.1 }); }
    } else if (i <= 7) {
      // The wool jacket; then a bag of ice every morning: the empty bags pile up beside it.
      stand(hero, here, 1.2);
      if (i === 6) { if (k === 0) { arm(hero, 0, 1.3, -0.4, 0.4); arm(hero, 1, 1.3, -0.4, 0.4); } else thumbs(hero); sparkle.burst(clamp(prog(t, at(6, 1) + 0.2, at(6, 1) + 0.8))); v = orbit(PAIR, u, { dist: k === 1 ? 1.35 : 1.7, h: 0.6, az: [0.5, -0.2, 0.75][k], swing: k === 1 ? 0.35 : -0.25, ly: 0.28 }); }
      else {
        if (k === 0) { thumbs(hero); v = orbit(PAIR, u, { dist: 1.6, h: 0.55, az: -0.45, swing: 0.25, ly: 0.3 }); }
        else {
          const n = k === 1 ? 2 : 2 + Math.floor(clamp(u * 1.4) * 6);
          usedBags.forEach((b, j) => { b.visible = j < n; b.scale.set(0.85, 0.85, 0.85); b.position.copy(SPOT).add(V(0.42 + (j % 3) * 0.15, Math.floor(j / 3) * 0.17, 0.12 + (j % 2) * 0.05)); b.rotation.set(0, j * 1.3, 0); });
          arm(hero, 0, 0.3, 0.3, 0.2); iceBag.visible = true; iceBag.position.copy(hand(hero, 0)).add(V(0, -0.16, 0)); iceBag.scale.setScalar(0.9);
          hero.body.rotation.x = k === 2 ? 0.25 : 0; hero.head.rotation.x = k === 2 ? 0.35 : 0;
          v = orbit(SPOT.clone().add(V(0.05, 0, 0.1)), u, { dist: 2.0, h: 0.7, az: k === 1 ? 0.35 : -0.1, swing: k === 1 ? -0.3 : 0.3, ly: 0.3 });
        }
      }
    } else if (i === 8) {
      // Wool gone; a white cabinet pops round it, open at the front; the cold pipes inside, blue running through them.
      stand(hero, here, 1.2); arm(hero, 0, 1.5, 0.1, 0.3);
      sparkle.burst(clamp(prog(t, at(8) + 0.35, at(8) + 0.9)));
      v = k === 0 ? orbit(PAIR, u, { dist: 1.8, h: 0.7, az: 0.5, swing: -0.3, ly: 0.35 }) : k === 1 ? orbit(PAIR, u, { dist: 1.3, h: 0.55, az: 0.1, swing: 0.25, ly: 0.4 }) : orbit(PAIR, u, { dist: 1.35, h: 0.55, az: -0.1, swing: 0.2, ly: 0.4, push: 0.08 });
    } else if (i === 9) {
      // Cold inside; round the back, the pump and the hot coils; he puts a hand near and pulls it back.
      if (k === 2) { stand(hero, SPOT.clone().add(V(0.5, 0, -0.05)), -2.0); arm(hero, 0, 1.5 - 0.6 * clamp(prog(t, at(9, 2) + 0.6, at(9, 2) + 0.8)), 0.1, 0.2); if (t > at(9, 2) + 0.7) hero.shock(1); }
      else stand(hero, here, 1.2);
      v = k === 0 ? orbit(SPOT, u, { dist: 1.0, h: 0.45, az: 0.2, swing: -0.2, ly: 0.42 }) : orbit(SPOT.clone().add(V(0.25, 0, 0)), u, { dist: 1.25, h: 0.62, az: 2.1 + (k === 2 ? 0.2 : 0), swing: 0.15, ly: 0.38 });
    } else {
      // "Congratulations!" The door snaps on; he cheers; he opens it and the light comes on over the milk.
      stand(hero, here, 1.2);
      if (k === 0) { cheer(hero, t); sparkle.burst(clamp(prog(t, at(10) + 0.05, at(10) + 0.7))); v = orbit(PAIR, u, { dist: 1.8, h: 0.6, az: 0.45, swing: -0.3, ly: 0.38 }); }
      else { arm(hero, 1, 1.4, -0.5, 0.2); v = orbit(SPOT.clone().add(V(-0.2, 0, 0)), u, { dist: 1.9, h: 0.55, az: -0.25, swing: 0.3, ly: 0.38 }); }
    }
    centre = i === 0 ? KITCHEN.clone().add(V(-1.6, 0.3, -1.0)) : i === 1 ? KITCHEN.clone().add(V(-0.3, 0.3, -1.4)) : mid;
  } else {
    sun = setting('out');
    half = 6;
    F.cabinet(1); F.doorOn(1); F.pipes(0, t); F.box(0);
    const P = STREET.clone().add(V(0, 0, 0.2));   // the pavement line
    if (i === 11) {
      // Out of the ice-cream shop, cone in hand; by the time he's on the pavement, it's melting down his hand.
      F.visible = false;
      const x = lerp(-2.95, -1.6, clamp(prog(t, at(11), at(12))));
      stand(hero, P.clone().add(V(x, 0, 0)), Math.PI / 2); walk(hero, t, 1.5, 0.3);
      if (k === 1) { hero.shock(1); hero.head.rotation.x = 0.35; }
      arm(hero, 0, 1.4, -0.1, 0.8);
      cone.visible = true; cone.position.copy(hand(hero, 0)).add(V(0, -0.02, 0)); cone.melt(k === 0 ? u * 0.5 : 0.5 + u * 0.5);
      v = k === 0 ? orbit(P.clone().add(V(x, 0, 0)), u, { dist: 2.3, h: 0.8, az: 0.3, swing: 0.15, ly: 0.55 }) : orbit(P.clone().add(V(x, 0, 0)), u, { dist: 1.2, h: 0.55, az: 0.7, swing: -0.25, ly: 0.42 });
      centre = P.clone().add(V(x, 0, 0));
    } else if (i === 12) {
      // On the pavement: wheels, a battery, an eye; then it rolls after him.
      const go = k === 2 ? clamp(prog(t, at(12, 2) + 0.4, at(13))) : 0;
      const hx = lerp(-1.4, -0.4, go);
      F.position.copy(P).add(V(hx - 0.55, 0, -0.05)); F.rotation.y = Math.PI / 2;
      F.wheels(pop(t, at(12) + 0.25, 0.3)); F.lift(pop(t, at(12) + 0.25, 0.3));
      F.battery(i > 12 || has(12, 1) ? pop(t, at(12, 1) + 0.15) : 0, t); F.eye(has(12, 2) ? pop(t, at(12, 2) + 0.25) : 0, t); F.roll(hx * 6);
      stand(hero, P.clone().add(V(hx, 0, 0)), k === 2 ? Math.PI / 2 : -Math.PI / 2 + 0.6); if (go > 0) walk(hero, t, 1.6, 0.3);
      sparkle.position.copy(F.position).add(V(0, 0.4, 0)); sparkle.burst(clamp(prog(t, [at(12) + 0.25, at(12, 1) + 0.15, at(12, 2) + 0.25][k], [at(12) + 0.25, at(12, 1) + 0.15, at(12, 2) + 0.25][k] + 0.6)));
      const tg = P.clone().add(V(hx - 0.3, 0, 0));
      v = [orbit(tg, u, { dist: 1.9, h: 0.55, az: 0.35, swing: -0.25, ly: 0.35 }), orbit(F.position, u, { dist: 1.25, h: 0.5, az: -0.15, swing: 0.3, ly: 0.32 }), orbit(tg, u, { dist: 2.3, h: 0.7, az: 0.25, swing: 0.2, ly: 0.38 })][k];
      centre = tg;
    } else {
      // The lot: the shopping won't fit; it grows taller, wider, a walk-in; strangers; a till; a supermarket.
      const g = growth(t), S = LOT.clone();
      F.position.copy(S); F.rotation.y = 0; F.scale.set(g.sxz, g.sy, g.sxz);
      F.wheels(1 - g.grown); F.lift(1 - g.grown); F.battery(1 - g.grown, t); F.eye(1 - g.grown, t); F.glassShelves(g.grown < 0.5);
      const doorA = i === 13 ? (k >= 4 ? 1.4 * smooth(clamp(prog(t, at(13, 4), at(13, 4) + 0.4))) : 0) : 1.45;
      F.door(doorA);
      F.till(i > 14 ? 1 : i === 14 ? pop(t, at(14, 2) + 0.4, 0.3) : 0); F.shelves(i > 15 ? 1 : i === 15 ? pop(t, at(15, 1) + 0.15, 0.3) : 0); F.sign(i >= 15 ? pop(t, at(15) + 0.7, 0.3) : 0);
      const front = S.clone().add(V(0, 0, FD * g.sxz / 2));
      const floorY = 0.03 * g.sy;
      if (i === 13) {
        // His weekly shop in bags round his feet, and the little fridge beside it; then it grows; he walks in.
        shopping.forEach((b, j) => { b.visible = j < (k === 0 ? 4 : 10); b.position.copy(front).add(V(0.35 + (j % 4) * 0.17, 0.1, 0.25 + Math.floor(j / 4) * 0.13)); b.rotation.y = j * 0.4; });
        if (k < 4) { stand(hero, front.clone().add(V(-0.45, 0, 0.35)), 0.4); arm(hero, 0, 0.9, -0.3, 1.6); if (k === 1) hero.shock(1); }
        else { const w = clamp(prog(t, at(13, 4) + 0.35, at(14))); stand(hero, front.clone().add(V(-0.1, 0, 0.45 - w * 0.9)), Math.PI); hero.position.y = w > 0.5 ? floorY : 0; walk(hero, t, 1.6, 0.3); }
        const tg = S.clone().add(V(0, 0, 0.4));
        v = [orbit(tg, u, { dist: 2.0, h: 0.6, az: 0.45, swing: -0.25, ly: 0.35 }), orbit(tg, u, { dist: 2.2, h: 0.55, az: -0.35, swing: 0.25, ly: 0.35 }),
          orbit(S, u, { dist: 3.6, h: 0.9, az: -0.05, swing: 0.15, ly: 0.9, push: -0.05 }), orbit(S, u, { dist: 4.2, h: 1.1, az: -0.25, swing: 0.2, ly: 1.0, push: -0.05 }), orbit(S, u, { dist: 3.8, h: 1.0, az: 0.15, swing: -0.15, ly: 0.9 })][k];
        centre = S;
      } else if (i === 14) {
        // Strangers wander in and out with your yoghurt; a till pops by the door, and he stands behind it.
        strangers.slice(0, 3).forEach((d, j) => {
          const w = clamp(prog(t, at(14) + j * 0.5, at(14) + j * 0.5 + 1.6));
          const into = front.clone().add(V((j - 1) * 0.35, 0, 1.2 - w * 1.5));
          stand(d, into, Math.PI); d.position.y = w > 0.75 ? floorY : 0; walk(d, t + j, 1.6, 0.3);
          if (k === 1 && j === 0) { const back = clamp(prog(t, at(14, 1), at(14, 2))); stand(d, front.clone().add(V(0.3, 0, -0.2 + back * 1.2)), 0); walk(d, t, 1.6, 0.3); arm(d, 0, 1.5, 0, 0.3); yoghurt.visible = true; yoghurt.position.copy(hand(d, 0)).add(V(0, -0.03, 0)); }
        });
        stand(hero, S.clone().add(V(-0.35, floorY, 0.2)), 0.1); hero.angry(1); arm(hero, 0, 0.8, -0.4, 1.6); arm(hero, 1, 0.8, -0.4, 1.6);
        if (k === 2) {
          strangers.slice(0, 3).forEach((d, j) => { stand(d, S.clone().add(V(0.15 + j * 0.2, floorY, 0.55 - j * 0.12)), -Math.PI / 2 - 0.3); d.position.y = floorY; });
          stand(hero, S.clone().add(V(-0.45, floorY, 0.0)), 0.6);
          hero.angry(0); thumbs(hero);
          sparkle.position.copy(S).add(V(-0.1, 0.5, 0.4)); sparkle.burst(clamp(prog(t, at(14, 2) + 0.4, at(14, 2) + 1.0)), 0.5);
        }
        v = [orbit(front, u, { dist: 3.2, h: 1.0, az: 0.55, swing: -0.25, ly: 0.7 }), orbit(front, u, { dist: 2.1, h: 0.7, az: -0.4, swing: 0.25, ly: 0.45 }), orbit(S.clone().add(V(-0.25, 0, 0.3)), u, { dist: 2.3, h: 0.9, az: -0.45, swing: 0.2, ly: 0.6 })][k];
        centre = S;
      } else {
        // The supermarket: it swells; shelves inside, a row of trolleys, a car park with cars; shoppers going in.
        trolleys.forEach((tr, j) => { const p = k >= 2 ? pop(t, at(15, 2) + 0.1 + j * 0.08) : i > 15 ? 1 : 0; tr.visible = p > 0; tr.scale.setScalar(0.7 * p); tr.position.copy(front).add(V(-1.0 - j * 0.16, 0, 0.35)); tr.rotation.y = -Math.PI / 2; });
        carPark.show(i > 15 || k === 3 ? pop(t, at(15, 3) + 0.15, 0.5) : 0);
        strangers.forEach((d, j) => { const w = ((t * 0.12 + j * 0.23) % 1); stand(d, front.clone().add(V([-0.6, -0.3, 0.3, 0.6, 0.0][j], 0, 1.4 - w * 1.6)), Math.PI); d.position.y = w > 0.85 ? floorY : 0; walk(d, t + j, 1.5, 0.3); if (i === 15 && k === 1) d.visible = false; });
        if (i === 16) { stand(hero, front.clone().add(V(0.6, 0, 1.1)), 0.2); cheer(hero, t); }
        const W = S.clone().add(V(0, 0, 1.2));
        v = i === 16 ? (k === 0 ? orbit(W, u, { dist: 6.4, h: 1.6, az: -0.35, swing: 0.25, ly: 1.4 }) : orbit(W, u, { dist: 7.6, h: 2.8, az: 0.3, swing: -0.3, ly: 1.5, push: -0.06 }))
          : [orbit(W, u, { dist: 7.2, h: 1.5, az: 0.4, swing: -0.2, ly: 1.6, push: -0.05 }), orbit(front.clone().add(V(0, 0, -0.9)), u, { dist: 2.4, h: 0.85, az: 0.2, swing: -0.2, ly: 0.45 }), orbit(front.clone().add(V(-1.2, 0, 0.3)), u, { dist: 1.9, h: 0.6, az: -0.5, swing: 0.25, ly: 0.3 }), orbit(W, u, { dist: 6.6, h: 2.2, az: -0.2, swing: 0.25, ly: 1.0 })][k];
        centre = S.clone().add(V(0, 0, 1)); half = 6;
        if (i === 17 || i === LAST) {
          // Inside: he reaches to the shelf for his milk, sniffs; then outside, the giant door wide open in the sun.
          trolleys.forEach((tr) => { tr.visible = false; }); carPark.show(1);
          if (i === 17) {
            strangers.forEach((d) => { d.visible = false; });
            const spot = front.clone().add(V(0.0, floorY, -0.6));
            stand(hero, spot, k === 0 ? Math.PI / 2 : 0.3);
            arm(hero, 0, 1.6, 0.1, 0.3);
            shelfMilk.visible = true; shelfMilk.scale.setScalar(0.9); shelfMilk.position.copy(hand(hero, 0)).add(V(0, -0.09, 0));
            if (k === 1) { sniff(hero, t, smooth(clamp(u * 2.5))); stink.position.copy(shelfMilk.position).add(V(0, 0.2, 0)); stink.waft(t, true); }
            v = k === 0 ? orbit(spot, u, { dist: 1.25, h: 0.45, az: -0.25, swing: 0.2, ly: 0.38 }) : orbit(spot, u, { dist: 1.0, h: 0.42, az: 0.15, swing: -0.2, ly: 0.4 });
            centre = spot; half = 3;
          } else {
            F.door(1.75);
            stand(hero, front.clone().add(V(0.4, 0, 0.9)), Math.PI + 0.3); hero.shock(1); arm(hero, 0, 1.9, 0.1, 0); arm(hero, 1, 0.6, 0.6, 0.3);
            v = orbit(W, clamp(prog(t, at(LAST), DURATION)), { dist: 6.6, h: 1.5, az: 0.3, swing: -0.25, ly: 1.3 });
          }
        }
      }
    }
  }
  if (coverStill) v = orbit(LOT.clone().add(V(0, 0, 1.2)), 0.5, { dist: 7.4, h: 2.0, az: 0.1, swing: 0, ly: 2.3 });
  frameLight(centre, half, sun);
  aim(v, t, shake);

  // Captions: the current phrase, gone once the last line is said.
  const showCap = !coverStill && t < END;
  const text = showCap ? shown(LINES[beat.i][beat.k]) : '';
  if (caption.textContent !== text) caption.textContent = text;
  headline.style.opacity = coverStill ? '1' : '0';
  follow.update(t, t > END ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'cafe', seed: 1102, level: 0.28, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(11), kind: 'device' }, { start: at(11), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
