/*
 * Larry, the Downing Street cat (2011 to now): told the storytellers' way (storyteller study, 3 Nov 2026). A new
 * picture for every phrase, the camera always moving, Larry big in frame, the voice from 0.0 s, no captions.
 *
 * Lines (script.js) and where they are seen:
 *   0 the rat on the pavement past No 10, as live TV news; Larry arrives          1 his job: greet, security, sofa, stars
 *   2 the mouse runs past him asleep; asleep on the OPERATION MOUSE plan          3 the dinner: the mouse on the table, the fork
 *   4 the limousine arrives; Larry under it; the officer looks, Larry won't move 5 removal vans, boxes, 1..6; Larry stays
 *   6 7, boxes in; the dog at its window at home; Larry, smug                     7 the Cabinet; Larry out of the door with a mouse;
 *   8 the plan ticked; Larry's slow blink; the follow button                        the press, flashes
 * No politician is named or shown: the people are toys, the Prime Minister only from behind.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky, tex } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildCat, buildRodent } from './cat.js';
import {
  CABINET, DINING, FAR, HOME, KERB, SALON, STEP,
  buildBarriers, buildBike, buildBox, buildCabinet, buildDigit, buildDining, buildDog, buildFork, buildHome, buildLimo, buildPlan, buildPressCamera, buildSalon, buildStar, buildStreet, buildTVCamera, buildVan,
} from './world.js';
import { constable, hairdo, mover, person, suit } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

// Short pauses only (the storytellers never stop for more than half a second); a little more before the last line.
const clock = timeline(VOICE, { lead: 0.0, gap: 0.12, pauses: { 8: 0.2 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.35;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.15) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 50,
  tint: '#eef2f8',
  backdrop: ['#0c1020', '#141a30'],
  envIntensity: 0.6,
  hemi: ['#f4f8ff', '#6a6458', 0.6],
  key: { color: '#fff4e2', intensity: 2.4, position: [3, 6, 4] },
  shadow: 4,
  lens: { focus: 1, aperture: 0.00012, maxblur: 0.002 },
  bloom: [0.08, 0.45, 1.3],
  ao: { radius: 0.08, thickness: 0.6, blend: 0.8 },
  film: { grain: 0.02, vignette: 0.2, aberration: 0.0005, warmth: 0.03, saturation: 1.06, contrast: 1.05 },
  softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const ROOM = { bg: scene.background, env: scene.environment };
const SKY = makeSky(renderer, { elevation: 35, azimuth: 150, turbidity: 3, rayleigh: 1.3, mie: 0.004, cover: 0.35, seed: 10 });
const BLOOM = composer.passes.find((p) => p.constructor.name === 'UnrealBloomPass');
function setting(where) {
  if (where === 'out') {
    // Kept from the Dome's fix: little glow outdoors, a dimmed sky, a blue haze far off, so nothing goes milky.
    if (BLOOM) { BLOOM.strength = 0.03; BLOOM.threshold = 1.6; }
    scene.background = SKY.background; scene.backgroundIntensity = 0.42; scene.environment = SKY.environment; scene.environmentIntensity = 0.5;
    scene.fog = new THREE.Fog('#9ab0c8', 30, 90); light.color.set('#fff4e2'); light.intensity = 2.5; hemi.intensity = 0.6;
    return SKY.sun.clone().multiplyScalar(10);
  }
  if (BLOOM) { BLOOM.strength = 0.1; BLOOM.threshold = 1.2; }
  scene.background = ROOM.bg; scene.backgroundIntensity = 1; scene.environment = ROOM.env; scene.environmentIntensity = 0.45; scene.fog = null;
  light.color.set('#ffe8cc'); light.intensity = 1.4; hemi.intensity = 0.5;
  return V(1.5, 3.5, 2.5);
}

/* ---------------------------------------------------------------- the world --- */

const street = buildStreet(), salon = buildSalon(), dining = buildDining(), cabinet = buildCabinet(), home = buildHome();
scene.add(street, salon, dining, cabinet, home);
scene.add(buildBarriers(-3.2, 2.6, FAR + 0.25));
const door = street.doors['10'].leaf;
const tv = buildTVCamera(); scene.add(tv);
const limo = buildLimo(); scene.add(limo);
const bikes = [buildBike(), buildBike()]; bikes.forEach((b) => scene.add(b));
const van = buildVan(); scene.add(van);
const boxes = [0, 1, 2].map(() => { const b = buildBox(); scene.add(b); return b; });
const plan = buildPlan(); salon.desk.add(plan); plan.position.set(0, 0.325, 0);
// A red tick over the plan, for "fifteen years of planning".
const tick = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#d0202a'; c.lineWidth = 30; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(40, 140); c.lineTo(100, 205); c.lineTo(220, 50); c.stroke(); }) }));
tick.position.set(0.06, 0.004, 0); plan.add(tick);
const dog = buildDog(); dog.scale.setScalar(2.2); dog.position.copy(HOME).add(V(0, 0.5, -0.25)); scene.add(dog);
const stars = [0, 1, 2, 3, 4].map(() => { const s = buildStar(); scene.add(s); return s; });
const digits = ['1', '2', '3', '4', '5', '6', '7'].map((d) => { const m = buildDigit(d); scene.add(m); return m; });
const fork = buildFork(); scene.add(fork);
// The reporter's microphone: a black handle, a grey foam head.
const mic = new THREE.Group(); { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.07, 10), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4 })); h.position.y = -0.02; mic.add(h); const f = new THREE.Mesh(new THREE.SphereGeometry(0.018, 14, 10), new THREE.MeshStandardMaterial({ color: '#3a3a3e', roughness: 0.95 })); f.position.y = -0.065; mic.add(f); } scene.add(mic);
const pressCams = [0, 1, 2, 3].map(() => { const c = buildPressCamera(); scene.add(c); return c; });

const larry = buildCat(0.16); scene.add(larry);
const rat = buildRodent(true); scene.add(rat);
const mouse = buildRodent(false); scene.add(mouse);

// The toys: the officer at the door, a reporter, a guest, two movers, the diners and the man at the head of the table
// (from behind), the Cabinet round its table, the photographers across the road.
const tone = ['#f1c7a0', '#e8b48f', '#9b6845', '#f6d3b3', '#6e4630', '#c98b62'];
const officer = constable(hairdo(person({ skin: '#e8b48f', hair: '#2b1d14' }), '#2b1d14'));
const reporter = suit(hairdo(person({ skin: '#f6d3b3', hair: '#8a4b2a' }), '#8a4b2a', true), '#2a3a5a', '#2a3a5a');
const guest = suit(hairdo(person({ skin: '#9b6845', hair: '#1b1b1b' }), '#1b1b1b'), '#2a2e36', '#a8202a');
const movers = [0, 1].map((j) => mover(person({ skin: tone[j + 1] })));
const diners = [0, 1, 2, 3, 4, 5, 6, 7].map((j) => { const d = suit(hairdo(person({ skin: tone[j % 6], hair: ['#2b1d14', '#8a4b2a', '#1b1b1b', '#c8a060'][j % 4] }), ['#2b1d14', '#8a4b2a', '#1b1b1b', '#c8a060'][j % 4], j % 3 === 1), ['#22262e', '#3a2a4a', '#1e2a3a', '#2e2e2e'][j % 4], ['#6a1e2a', '#2a5a8a', '#8a6a1e', '#1e5a3a'][j % 4]); return d; });
const host = suit(hairdo(person({ skin: '#f1c7a0', hair: '#5a3a22' }), '#5a3a22'), '#1c2028', '#1e3a6a');
const cabinetToys = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((j) => suit(hairdo(person({ skin: tone[(j + 2) % 6], hair: ['#5a3a22', '#1b1b1b', '#8a4b2a', '#b8b0a8'][j % 4] }), ['#5a3a22', '#1b1b1b', '#8a4b2a', '#b8b0a8'][j % 4], j % 3 === 0), ['#22262e', '#2a2e3a', '#3a2e2a'][j % 3], ['#6a1e2a', '#2a5a8a', '#1e5a3a'][j % 3]));
const press = [0, 1, 2, 3].map((j) => hairdo(person({ shirt: ['#3a4a5a', '#5a4a3a', '#2a2a2a', '#4a5a3a'][j], tie: '#2a2a2a', skin: tone[j], hair: ['#1b1b1b', '#5a3a22', '#8a4b2a', '#2b1d14'][j] }), ['#1b1b1b', '#5a3a22', '#8a4b2a', '#2b1d14'][j], j === 2));
const PEOPLE = [officer, reporter, guest, ...movers, ...diners, host, ...cabinetToys, ...press];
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
/** Sat on a chair whose seat is at y 0.2 under the toy's feet-point `p`. */
function seated(d, p, ry) { stand(d, p.clone().add(V(0, -0.07, 0)), ry); d.legs.forEach((l) => { l.rotation.x = -1.45; }); arm(d, 0, 0.9, 0, 0.5); arm(d, 1, 0.9, 0, 0.5); }
/** Carrying a box in front, both arms under it. */
function carry(d, box) { arm(d, 0, 1.2, 0.05, 0.4); arm(d, 1, 1.2, 0.05, 0.4); d.updateMatrixWorld(true); box.visible = true; box.position.copy(d.localToWorld(V(0, 0.3, 0.13))); box.rotation.y = d.rotation.y; }

/* ----------------------------------------------------------------- Larry --- */

const DOORSTEP = V(-0.13, STEP, 0.14);
function cat(p, ry, pose, t) { larry.visible = true; larry.position.copy(p); larry.rotation.set(0, ry, 0); larry.look(0, 0).eyes(1); larry.pose(pose, t); return larry; }
/** Where Larry's mouth is, for the mouse he carries. */
const mouth = () => { larry.updateMatrixWorld(true); return larry.mouth.getWorldPosition(V()); };

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 50], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** An orbit shot of `target`, always moving: from `dist` away (×1.3), `h` up, at azimuth `az` (0 is from +z), swinging by `swing`. */
function orbit(target, u, { dist = 1.6, h = 0.5, az = 0.4, swing = 0.22, push = 0.08, ly = 0.3, fov = 50 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * 1.3 * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half, sun) {
  if (camera.near !== 0.01) { camera.near = 0.01; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 60 }); cam.updateProjectionMatrix(); }
}
/** Turns a flat card (a digit) to face the camera. */
const face = (o) => { o.quaternion.copy(camera.quaternion); };

/* --------------------------------------------------------------- the sound --- */

// Nothing in the pauses but the music: a punch where trouble starts, a pop and a chime where things land, the sounds of
// the action itself. No whooshes, beds or drones (Roshan, 1 Nov 2026), no engine (it read as a buzz).
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  const squeak = (t, g = 0.05) => say(t, 'squeal', g, { pitch: 2.2, dur: 0.12 });
  problem(0.02); for (let k = 0; k < 10; k++) say(0.15 + k * 0.11, 'tick', 0.035, { pitch: 1.6 }); squeak(0.5);
  say(at(0, 1), 'click', 0.07, { pitch: 1.1 }); for (let k = 0; k < 6; k++) say(at(0, 1) + 0.1 + k * 0.11, 'tick', 0.03, { pitch: 1.6 });
  fix(at(0, 2) + 0.25);
  say(at(1) + 0.3, 'chime', 0.04, { pitch: 2093 });
  say(at(1, 1) + 0.4, 'pop', 0.06, { pitch: 1.1 });
  say(at(1, 2) + 0.15, 'boing', 0.035, { pitch: 1.4 });
  say(at(1, 3) + 0.35, 'thud', 0.07, { pitch: 0.9 });
  for (let k = 0; k < 5; k++) say(at(1, 4) + 0.15 + k * 0.16, 'chime', 0.04, { pitch: [1047, 1319, 1568, 2093, 2637][k] });
  problem(at(2)); squeak(at(2) + 0.25); squeak(at(2) + 0.6, 0.04);
  say(at(2, 1) + 0.1, 'rustle', 0.05);
  say(at(3) + 0.1, 'glass', 0.04); squeak(at(3) + 0.3); problem(at(3) + 0.5);
  const throwAt = at(3, 1) + 0.55;
  say(throwAt + 0.45, 'clack', 0.1, { pitch: 1.3 }); say(throwAt + 0.47, 'boing', 0.06, { pitch: 1.6 }); squeak(throwAt + 0.55);
  say(at(4) + 0.6, 'pop', 0.05, { pitch: 0.7 });
  problem(at(4, 1) + 0.1);
  say(at(4, 2) + 0.35, 'honk', 0.06, { pitch: 1 }); say(at(4, 2) + 0.9, 'honk', 0.05, { pitch: 1 });
  [at(5) + 0.3, at(5, 1) + 0.0, at(5, 1) + 0.3, at(5, 1) + 0.6, at(5, 1) + 0.9, at(5, 1) + 1.2].forEach((t, k) => { say(t, 'pop', 0.08, { pitch: 0.8 + k * 0.08 }); say(t + 0.02, 'thud', 0.05, { pitch: 0.8 }); });
  fix(at(5, 2) + 0.1);
  say(at(6) + 0.3, 'pop', 0.09, { pitch: 1.4 }); say(at(6) + 0.33, 'chime', 0.05, { pitch: 2637 });
  say(at(6, 1) + 0.4, 'trombone', 0.05);
  say(at(6, 2) + 0.3, 'chime', 0.045, { pitch: 1319 });
  say(at(7) + 0.2, 'tick', 0.05); say(at(7) + 0.5, 'tick', 0.05);
  problem(at(7, 1)); fix(at(7, 1) + 0.6);
  for (let k = 0; k < 8; k++) say(at(7, 2) + 0.05 + k * 0.17, 'click', 0.06, { pitch: 0.9 + (k % 3) * 0.15 });
  say(at(8) + 0.4, 'snip', 0.05); fix(at(8, 1) + 0.6);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// The rat is seen as live TV news: a LIVE bug top left and a plain banner low down (no channel's branding).
const live = el({ left: '130px', top: '262px', padding: '10px 22px', borderRadius: '12px', background: '#d4161e', color: '#fff', fontFamily: FONT, fontWeight: '900', fontSize: '46px', letterSpacing: '.04em' }, over, '● LIVE');
const banner = el({ left: '130px', right: '130px', top: '1010px', padding: '12px 24px', background: 'rgba(250,250,250,.96)', color: '#16131f', fontFamily: FONT, fontWeight: '900', fontSize: '50px', borderLeft: '16px solid #d4161e', textTransform: 'uppercase' }, over, 'Downing Street');
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:64px">This cat outlasted</span><br><span style="color:#ffe14a;font-size:120px">7 prime</span><br>ministers 🐈`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const follow = followButton(over, { top: 1345, font: FONT });

/* ---------------------------------------------------------------- render --- */

const RAT_Z = 0.62;
const TABLE_Y = 0.316;
const DOOR_IN = V(0.02, STEP, -0.45);

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 1.0 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 1 : t >= END ? LAST : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  PEOPLE.forEach(rest);
  mouse.scale.setScalar(1); fork.scale.setScalar(1);
  for (const o of [larry, rat, mouse, tv, limo, ...bikes, van, ...boxes, ...stars, ...digits, fork, mic, ...pressCams]) o.visible = false;
  pressCams.forEach((c) => c.flash(0)); tv.live(false); tick.visible = false; tick.scale.setScalar(1);
  door.rotation.y = 0; dog.head.rotation.set(0, 0, 0);
  // The officer always on duty by the door.
  stand(officer, V(0.62, 0, 0.45), 0);
  let v, sun = V(1.5, 3.5, 2.5), centre = V(), half = 3, shake = 0;
  const outside = (c = V(0, 0, 1), h = 3) => { sun = setting('out'); centre = c; half = h; };
  const inside = (c, h = 2.5) => { sun = setting('in'); centre = c; half = h; };
  let isLive = false;

  if (i === 0) {
    outside(V(0, 0, 1));
    if (k <= 1) {
      // The rat scurries along the pavement past No 10's door; then the same, behind a reporter on live TV.
      isLive = true;
      // First it runs at the camera along the pavement, past the door; then it crosses behind the reporter.
      const p0 = clamp(prog(t, 0, beat.b));
      const x = k === 0 ? lerp(-0.04, 0.45, p0) : lerp(-0.9, 1.4, u);
      rat.visible = true;
      if (k === 0) { rat.position.set(x, 0, lerp(0.5, 0.74, p0) + 0.015 * Math.sin(t * 7)); rat.rotation.y = Math.atan2(0.7, 0.35); }
      else { rat.position.set(x, 0, RAT_Z + 0.04 * Math.sin(x * 3)); rat.rotation.y = Math.PI / 2; }
      rat.run(t);
      rat.scale.setScalar(k === 0 ? 1.35 : 1);
      if (k === 0) officer.visible = false;
      if (k === 0) v = [lerp(1.12, 1.2, p0), 0.27, lerp(1.48, 1.56, p0), lerp(-0.1, 0.0, p0), 0.27, 0.25, 46];
      else {
        tv.visible = true; tv.live(true); tv.position.set(1.15, 0, 2.5); tv.rotation.y = Math.PI - 0.5;
        stand(reporter, V(0.45, 0, 1.75), 0.15); arm(reporter, 0, 1.25, -0.25, 1.75); mic.visible = true; mic.position.copy(hand(reporter, 0)); reporter.arms[0].elbow.getWorldQuaternion(mic.quaternion);
        v = orbit(V(0.3, 0, 1.2), u, { dist: 1.6, h: 0.42, az: 0.15, swing: -0.12, ly: 0.27 });
      }
    } else {
      // Hired: Larry trots in along the step and sits by the door.
      const p = smooth(clamp(prog(t, beat.a, beat.a + 1.0)));
      if (p < 1) cat(V(lerp(0.28, DOORSTEP.x, p), STEP, DOORSTEP.z), -Math.PI / 2, 'walk', t);
      else cat(DOORSTEP, 0, 'sit', t);
      if (p >= 1) larry.blend('stand', 'sit', clamp(prog(t, beat.a + 1.0, beat.a + 1.3)), t);
      v = orbit(DOORSTEP.clone().add(V(0.15, 0, 0)), u, { dist: 0.75, h: 0.2, az: 0.35, swing: -0.25, ly: 0.12 });
    }
  } else if (i === 1) {
    if (k <= 2) {
      outside(V(0, 0, 0.6), 2);
      cat(DOORSTEP, 0, 'sit', t).blink(t);
      if (k === 0) v = orbit(DOORSTEP, u, { dist: 0.38, h: 0.14, az: 0.15, swing: 0.2, push: 0.12, ly: 0.12 });
      else if (k === 1) {
        // A guest walks up the pavement to the door; Larry looks up at him.
        const p = clamp(prog(t, beat.a, beat.a + 1.2));
        stand(guest, V(lerp(1.4, 0.17, smooth(p)), 0, lerp(0.75, 0.48, smooth(p))), p < 1 ? -Math.PI / 2 + 0.3 : -0.9);
        if (p < 1) walk(guest, t); else { arm(guest, 1, 0.5, 0, 0.2); guest.head.rotation.x = 0.5; }
        larry.look(0.9 * smooth(p), -0.35 * smooth(p));
        v = orbit(V(0.07, 0, 0.42), u, { dist: 1.2, h: 0.4, az: -0.05, swing: 0.12, ly: 0.33 });
      } else {
        // Security: Larry sniffs the officer's shoes.
        const p = smooth(clamp(prog(t, beat.a, beat.a + 0.7)));
        cat(V(lerp(DOORSTEP.x, 0.5, p), lerp(STEP, 0, p), lerp(DOORSTEP.z, 0.52, p)), p < 1 ? Math.PI / 2 - 0.4 : Math.PI / 2, p < 1 ? 'walk' : 'stand', t);
        if (p >= 1) larry.look(0, 0.45 + 0.08 * Math.sin(t * 9));
        v = orbit(V(0.45, 0, 0.48), u, { dist: 1.12, h: 0.32, az: 0.5, swing: -0.15, ly: 0.33 });
      }
    } else {
      // Inside: the antique sofa, the flop, the stars.
      const SOFA = SALON.clone().add(V(-0.3, 0.2, -0.9));
      inside(SOFA, 2);
      if (k === 3) {
        const p = clamp(prog(t, beat.a, beat.a + 0.8));
        const hop = Math.sin(clamp(prog(p, 0.3, 0.8)) * Math.PI) * 0.12;
        cat(V(SOFA.x + lerp(0.7, 0.1, smooth(p)), lerp(0, 0.2, smooth(clamp(prog(p, 0.3, 0.8)))) + SALON.y + hop, SOFA.z + 0.05), -Math.PI / 2, p < 1 ? 'walk' : 'stand', t);
        v = orbit(SOFA.clone().add(V(0.2, -0.2, 0)), u, { dist: 0.8, h: 0.35, az: 0.4, swing: 0.2, ly: 0.2 });
      } else {
        const p = clamp(prog(t, beat.a, beat.a + 0.35));
        cat(V(SOFA.x + 0.1, SOFA.y + 0.0, SOFA.z + 0.05), -Math.PI / 2, 'sleep', t);
        larry.blend('stand', 'sleep', smooth(p), t);
        stars.forEach((s, j) => { const q = pop(t, beat.a + 0.15 + j * 0.16, 0.22); s.visible = q > 0; s.scale.setScalar(q * 1.4); s.position.set(SOFA.x + 0.1 + (j - 2) * 0.065, SOFA.y + 0.3 + Math.sin((j / 4) * Math.PI) * 0.04, SOFA.z + 0.1); s.rotation.set(0, Math.sin(t * 2 + j) * 0.3, 0); });
        v = orbit(SOFA.clone().add(V(0.1, 0, 0.05)), u, { dist: 0.75, h: 0.28, az: 0.1, swing: -0.2, ly: 0.12 });
      }
    }
  } else if (i === 2) {
    if (k === 0) {
      // A mouse trots across the rug, right past Larry asleep on the sofa.
      const SOFA = SALON.clone().add(V(-0.3, 0.2, -0.9));
      inside(SOFA, 2);
      cat(V(SOFA.x + 0.1, SOFA.y, SOFA.z + 0.05), -Math.PI / 2, 'sleep', t);
      const x = lerp(-0.1, 0.32, u);
      mouse.visible = true; mouse.scale.setScalar(1.5); mouse.position.set(SOFA.x + x, SALON.y + 0.01, SOFA.z + 0.42); mouse.rotation.y = Math.PI / 2; mouse.run(t);
      if (u > 0.4 && u < 0.6) { mouse.rotation.y = 0.2; mouse.position.x = SOFA.x; }
      v = orbit(V(SOFA.x + 0.05, SALON.y, SOFA.z + 0.3), u, { dist: 0.62, h: 0.16, az: 0.05, swing: 0.15, ly: 0.09 });
    } else {
      // Asleep on OPERATION MOUSE.
      salon.desk.updateMatrixWorld(true);
      const D = salon.desk.localToWorld(V(-0.05, 0.33, 0.02));
      inside(D, 2);
      cat(D, 0.5 + Math.PI / 2, 'loaf', t).eyes(0); larry.look(0, 0.45);
      v = orbit(D.clone().add(V(0.05, 0, 0)), u, { dist: 0.55, h: 0.6, az: 0.9, swing: 0.3, ly: 0.0 });
    }
  } else if (i === 3) {
    const T = DINING.clone();
    inside(T.clone(), 2.5);
    // The guests round the table; the man at the head of it, seen from behind.
    diners.forEach((d, j) => { const x = -0.8 + (j % 4) * 0.4 + (j < 4 ? 0 : 0.0), s = j < 4 ? -1 : 1; seated(d, T.clone().add(V(x, 0, s * 0.45)), s > 0 ? Math.PI : 0); });
    stand(host, T.clone().add(V(1.42, 0, 0.0)), -Math.PI / 2);
    if (k === 0) {
      // The mouse runs down the middle of the table, between the plates; the guests throw their hands up.
      const p = clamp(prog(t, beat.a, beat.b + 1.2));
      mouse.visible = true; mouse.position.copy(T).add(V(lerp(-1.1, 0.9, p), TABLE_Y, 0.08)); mouse.rotation.y = Math.PI / 2; mouse.run(t);
      if (u > 0.45) diners.forEach((d, j) => { const s = clamp(prog(t, beat.a + 0.45 * (beat.b - beat.a) + j * 0.04, beat.a + 0.45 * (beat.b - beat.a) + 0.25 + j * 0.04)); d.shock(s); });
      v = orbit(T.clone().add(V(-0.1, 0.3, 0.05)), u, { dist: 1.2, h: 0.85, az: 0.55, swing: 0.2, ly: -0.05 });
    } else {
      // He throws the fork himself (from behind him); then, from above the table, it spins in and sticks in the cloth
      // just behind the mouse, which runs on.
      diners.forEach((d) => d.shock(1));
      const tw = beat.a + 0.55, land = tw + 0.45, fly = clamp(prog(t, tw, land));
      const mx = (tt) => lerp(0.9, -1.3, clamp(prog(tt, beat.a - 0.5, beat.b + 0.3)));
      mouse.visible = true; mouse.scale.setScalar(1.3); mouse.position.copy(T).add(V(mx(t), TABLE_Y, 0.08)); mouse.rotation.y = -Math.PI / 2; mouse.run(t);
      const wind = clamp(prog(t, beat.a, tw)), throwP = clamp(prog(t, tw, tw + 0.25));
      arm(host, 1, lerp(lerp(0.3, 2.8, smooth(wind)), 1.2, smooth(throwP)), 0.1, 0.2);
      host.body.rotation.x = 0.15 * throwP;
      const from = hand(host, 1), to = T.clone().add(V(mx(land) + 0.07, TABLE_Y + 0.07, 0.08));
      fork.visible = true; fork.scale.setScalar(1.8);
      if (t < tw) { fork.position.copy(from); fork.rotation.set(0, 0, 0.3); }
      else if (fly < 1) { fork.position.lerpVectors(from, to, fly); fork.position.y += Math.sin(fly * Math.PI) * 0.15; fork.rotation.set(0, 0, Math.PI / 2 + fly * Math.PI * 3.5); }
      else { const after = t - land; fork.position.copy(to); fork.rotation.set(0, 0, Math.PI + 0.45 + Math.sin(after * 32) * 0.25 * Math.exp(-after * 5)); }
      v = t < tw + 0.12 ? orbit(T.clone().add(V(1.42, 0.25, 0.0)), u, { dist: 0.9, h: 0.35, az: 1.57 + 0.5, swing: -0.2, ly: 0.2 })
        : orbit(T.clone().add(V(mx(land) + 0.05, TABLE_Y, 0.08)), clamp(prog(t, tw + 0.12, beat.b)), { dist: 0.55, h: 0.4, az: -Math.PI / 2 + 0.28, swing: -0.1, ly: 0.02 });
    }
  } else if (i === 4) {
    outside(V(0, 0, 2), 4);
    const STOP = 0.15;
    const p = k === 0 ? smooth(clamp(prog(t, beat.a, beat.b + 0.2))) : 1;
    limo.visible = true; limo.position.set(lerp(-3.6, STOP, p), -0.02, 2.2); limo.rotation.y = 0; limo.roll(limo.position.x);
    bikes.forEach((b, j) => { b.visible = true; b.position.set(lerp(-4.0, STOP + (j ? 1.6 : -1.4), p) + (j ? 1.5 : 0), -0.02, 2.2 + (j ? 0.1 : -0.1)); });
    if (k === 0) { const tx = lerp(limo.position.x, STOP, 0.65); v = [STOP + 1.3, 0.32, 0.8, tx, 0.25, 2.2, 50]; }
    else {
      // Under the car: Larry lies down in its shade, his head just out from under the side.
      const L = V(STOP - 0.1, -0.02, 2.36);
      const q = smooth(clamp(prog(t, at(4, 1), at(4, 1) + 0.7)));
      if (k === 1 && q < 1) cat(L.clone().add(V(0, 0, 0.5 * (1 - q))), Math.PI, 'walk', t);
      else { cat(L, 0, 'loaf', t); larry.blend('stand', 'loaf', k === 1 ? smooth(clamp(prog(t, at(4, 1) + 0.7, at(4, 1) + 1.0))) : 1, t); }
      if (k === 2) {
        // The officer bends down to look; Larry looks away and shuts his eyes.
        stand(officer, V(STOP + 0.25, -0.02, 2.74), Math.PI + 0.5);
        const b = smooth(clamp(prog(t, beat.a, beat.a + 0.4)));
        officer.body.rotation.x = 0.7 * b; officer.head.rotation.x = 0.4 * b; arm(officer, 0, 0.6 * b, 0, 0.6 * b); arm(officer, 1, 0.3 * b, 0.2, 0.8);
        larry.look(-0.7 * smooth(clamp(prog(t, beat.a + 0.5, beat.a + 0.9))), 0.1).eyes(1 - 0.85 * smooth(clamp(prog(t, beat.a + 0.9, beat.a + 1.3))));
        v = orbit(L.clone().add(V(0.12, 0, 0.25)), u, { dist: 1.25, h: 0.35, az: -0.4, swing: 0.15, ly: 0.28 });
      } else v = orbit(L.clone().add(V(0, 0, 0.05)), u, { dist: 0.78, h: 0.07, az: 0.25, swing: -0.2, ly: 0.17 });
    }
  } else if (i === 5 || (i === 6 && k === 0)) {
    outside(V(0.8, 0, 1.2), 3);
    // The removal van at the kerb; two movers carry boxes between the door and the van (out, or for 7 in).
    const inwards = i === 6;
    van.visible = true; van.position.set(2.2, -0.02, 2.0); van.rotation.y = Math.PI;
    const speed = i === 5 && k === 1 ? 2.4 : 1;
    movers.forEach((d, j) => {
      const f = ((t - beat.a) * 0.45 * speed + j * 0.5) % 1;
      const a = V(0.12, STEP, 0.3), b = V(2.75, -0.02, 2.0), going = inwards ? f : 1 - f;
      void going;
      const fromP = inwards ? b : a, toP = inwards ? a : b;
      stand(d, fromP.clone().lerp(toP, f), Math.atan2(toP.x - fromP.x, toP.z - fromP.z)); walk(d, t + j * 0.3);
      carry(d, boxes[j]);
    });
    boxes[2].visible = true; boxes[2].position.set(2.45, -0.02, 1.6);
    cat(DOORSTEP, 0, 'sit', t).blink(t, 2.6);
    // The count: 1 on "one by one", 2..6 on "six prime ministers", 7 when the seventh moves in.
    const counts = i === 5 ? (k === 0 ? [[0, at(5) + 0.3]] : k === 1 ? [1, 2, 3, 4, 5].map((n, m) => [n, at(5, 1) + m * 0.3]) : []) : [[6, at(6) + 0.3]];
    counts.forEach(([n, ta]) => { const q = pop(t, ta, 0.18); const gone = i === 5 && k === 1 && n < 5 && t >= ta + 0.29 ? 1 : 0; digits[n].visible = q > 0 && gone < 1; digits[n].scale.setScalar(q * 1.25); digits[n].position.set(0.3, 1.2, 0.75); });
    if (k <= 1 || inwards) v = orbit(V(0.5, 0, 0.85), u, { dist: 2.1, h: 0.7, az: -0.15, swing: 0.15, ly: 0.6 });
    else if (k === 2) v = orbit(DOORSTEP, u, { dist: 0.42, h: 0.1, az: 0.25, swing: -0.15, push: 0.12, ly: 0.12 });
    else if (k === 3) v = orbit(V(0, 0, 0), u, { dist: 2.4, h: 0.6, az: 0.0, swing: 0.15, ly: 1.1 });
    else {
      // A man in a suit walks away with his box; Larry watches him go.
      stand(host, V(lerp(0.2, 0.85, u), 0, lerp(0.55, 0.85, u)), 2.0); walk(host, t); carry(host, boxes[1]);
      larry.look(0.8, -0.1);
      v = orbit(V(0.3, 0, 0.5), u, { dist: 1.5, h: 0.4, az: 0.12, swing: -0.1, ly: 0.33 });
    }
    digits.forEach((d) => face(d));
  } else if (i === 6) {
    if (k === 1) {
      // At home: the dog at the window, sad.
      outside(HOME.clone(), 2);
      dog.head.rotation.set(0.15 + 0.05 * Math.sin(t * 2), 0.15 * Math.sin(t * 0.9), 0.1);
      v = orbit(HOME.clone().add(V(0, 0.5, -0.25)), u, { dist: 1.3, h: 0.45, az: 0.15, swing: -0.15, ly: 0.42 });
    } else {
      outside(V(0, 0, 0.6), 2);
      cat(DOORSTEP, 0, 'sit', t).eyes(lerp(1, 0.45, smooth(clamp(prog(t, beat.a, beat.a + 0.5)))));
      larry.look(0, -0.05);
      v = orbit(DOORSTEP, u, { dist: 0.34, h: 0.13, az: -0.15, swing: 0.15, push: 0.1, ly: 0.13 });
    }
  } else if (i === 7) {
    if (k === 0) {
      // The first Cabinet meeting: everyone round the long table.
      const T = CABINET.clone();
      inside(T, 2.5);
      cabinetToys.forEach((d, j) => { const x = -0.9 + (j % 5) * 0.35 + 0.175, s = j < 5 ? -1 : 1; seated(d, T.clone().add(V(x, 0, s * (0.38 + 0.08 * (1 - (x / 1.3) ** 2)) * 1.0)), s > 0 ? Math.PI : 0); });
      v = orbit(T.clone().add(V(0, 0.3, 0)), u, { dist: 2.0, h: 0.9, az: 1.3, swing: 0.25, ly: 0.0 });
    } else {
      outside(V(0, 0, 1.5), 4);
      // Larry walks out of the open door, the mouse in his mouth, and puts it down on the step.
      door.rotation.y = 1.25;
      const p = smooth(clamp(prog(t, at(7, 1), at(7, 1) + 1.4)));
      const P = DOOR_IN.clone().lerp(V(0.02, STEP, 0.16), p);
      const placed = k === 2 && t > beat.a + 0.4;
      cat(P, 0, p < 1 ? 'walk' : 'sit', t);
      if (p >= 1) larry.blend('stand', 'sit', clamp(prog(t, at(7, 1) + 1.4, at(7, 1) + 1.7)), t);
      mouse.visible = true;
      if (!placed) { mouse.position.copy(mouth()).add(V(0, -0.025, 0)); mouse.rotation.set(0, Math.PI / 2, 0.25); }
      else { mouse.position.set(0.02, STEP, 0.27); mouse.rotation.set(0, 0.4, 0); larry.look(0, 0.15); }
      if (k === 2) {
        // Across the road the photographers lean over the barriers, flashes going.
        press.forEach((d, j) => { stand(d, V(-1.2 + j * 0.7, -0.02, FAR + 0.55), Math.PI + (j - 1.5) * 0.12); arm(d, 0, 1.6, -0.1, 1.2); arm(d, 1, 1.6, 0.1, 1.2); d.updateMatrixWorld(true); const c = pressCams[j]; c.visible = true; c.position.copy(d.localToWorld(V(0, 0.36, 0.1))); c.rotation.y = d.rotation.y; c.flash(Math.max(0, 1 - (((t - beat.a + j * 0.29) % 0.68) / 0.12))); });
        v = u < 0.45 ? orbit(V(-0.3, 0, FAR - 0.1), u / 0.45, { dist: 0.95, h: 0.4, az: Math.PI + 0.15, swing: -0.15, ly: 0.38 })
          : orbit(V(0.0, STEP, 0.2), (u - 0.45) / 0.55, { dist: 0.55, h: 0.14, az: 0.2, swing: -0.15, ly: 0.1 });
      } else v = orbit(V(0.02, STEP, 0.0), u, { dist: 0.75, h: 0.18, az: -0.3, swing: 0.2, ly: 0.12 });
      if (k === 2) larry.blink(t, 1.9);
    }
  } else {
    if (k === 0 && t < END) {
      // Fifteen years of planning: the plan, and a big red tick going on it.
      salon.desk.updateMatrixWorld(true);
      const D = salon.desk.localToWorld(V(0, 0.33, 0));
      inside(D, 1.5);
      const q = pop(t, beat.a + 0.5, 0.25); tick.visible = q > 0; tick.scale.setScalar(q);
      v = orbit(D, u, { dist: 0.42, h: 0.45, az: 0.5, swing: 0.15, push: 0.1, ly: 0.0 });
    } else {
      // And he picks today: Larry on the step with his mouse, a slow, pleased blink. The follow button over it.
      outside(V(0, 0, 0.6), 2);
      cat(DOORSTEP.clone().add(V(0.15, 0, 0.02)), 0, 'sit', t).blink(t + 1.4, 3.0);
      mouse.visible = true; mouse.position.set(0.085, STEP, 0.31); mouse.rotation.set(0, 0.4, 0);
      larry.look(0.05 * Math.sin(t), 0.05);
      const w = t > END ? clamp(prog(t, END, DURATION)) : u;
      v = orbit(DOORSTEP.clone().add(V(0.15, 0, 0.05)), t > END ? 0.6 + 0.4 * w : u * 0.6, { dist: 0.48, h: 0.12, az: -0.2, swing: 0.3, push: 0.1, ly: 0.05 });
    }
  }

  if (coverStill) {
    // The cover: Larry on No 10's step, the door and its "10" behind him, room above for the headline.
    outside(V(0, 0, 0.6), 2);
    cat(DOORSTEP.clone().add(V(0.13, 0, 0)), 0.15, 'sit', 2).look(0.1, -0.1);
    v = [0.06, 0.42, 1.95, 0.0, 0.52, 0.05, 46];
  }
  frameLight(centre, half, sun);
  aim(v, t, shake);

  // No captions (Roshan, 2 Nov 2026): the voice carries the story. The LIVE bug while the rat is "on the news".
  live.style.opacity = isLive && !coverStill ? '1' : '0';
  banner.style.opacity = isLive && !coverStill ? '1' : '0';
  headline.style.opacity = coverStill ? '1' : '0';
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'whimsy', seed: 2011, level: 0.28, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(5), kind: 'device' }, { start: at(5), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
