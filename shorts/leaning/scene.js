/*
 * Big Ben is leaning: told the storytellers' way (a new picture for every phrase, the camera always moving, the
 * landmark itself doing the surprising thing from frame 0), voice from 0.0 s, no captions.
 *
 * Lines (script.js) and where they are seen:
 *   0 the tower tips at frame 0, the plumb line drops beside it; a tourist squints at it from the bridge
 *   1 she steps on the gold spot: it tips; at the top, the gap: "44 cm"       2 the "96 m" tape runs up it
 *   3 a digger by the tower; the cutaway: the car park, cars filling it       4 the tunnel borer under the tower
 *   5 the cutaway: it sinks and tips; Westminster: it tips                    6 the drill rig; the pipes, the grout, it rights
 *   7 the borer inches on, the grout grows; the pub table and the beer mat; a giant beer mat under Big Ben
 *   8 it stands; "Mostly": it creaks back over                                 9 the gap again; the surveyor's beam: it grows
 *  10 tourists' phones; "Hold up Big Ben": the Pisa pose; the follow button
 * The lean is drawn about six times bigger than the real 0.26 degrees so it can be seen; the label says 44 cm.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildWestminster } from './westminster.js';
import {
  CAR, FACE, PUB, SECTION, SHAFT, TUBE,
  buildBeerMat, buildBorer, buildCar, buildDigger, buildGap, buildLevel, buildPlumb, buildPub, buildRig, buildSection, buildSpot, buildTape, leaningTower,
} from './world.js';
import { cap, hairdo, person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12, pauses: { 10: 0.15 } });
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
  fov: 50, tint: '#eef2f8', backdrop: ['#0c1020', '#141a30'], envIntensity: 0.6,
  hemi: ['#f4f8ff', '#6a6458', 0.6], key: { color: '#fff4e2', intensity: 2.4, position: [3, 6, 4] }, shadow: 40,
  lens: { focus: 30, aperture: 0.00003, maxblur: 0.002 }, bloom: [0.05, 0.45, 1.4],
  film: { grain: 0.02, vignette: 0.2, aberration: 0.0005, warmth: 0.03, saturation: 1.06, contrast: 1.05 }, softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const ROOM = { bg: scene.background, env: scene.environment };
const SKY = makeSky(renderer, { elevation: 35, azimuth: 150, turbidity: 3, rayleigh: 1.3, mie: 0.004, cover: 0.2, seed: 10 });
const BLOOM = composer.passes.find((p) => p.constructor.name === 'UnrealBloomPass');
function setting(where) {
  if (where === 'out') {
    // Little glow outdoors, a dimmed sky, a blue haze far off (the Dome's fix), so nothing goes milky.
    if (BLOOM) { BLOOM.strength = 0.03; BLOOM.threshold = 1.6; }
    // Toned down after the white glare check (6 Nov): less sun, sky and fill, a bluer haze.
    scene.background = SKY.background; scene.backgroundIntensity = 0.36; scene.environment = SKY.environment; scene.environmentIntensity = 0.4;
    scene.fog = new THREE.Fog('#8aa2bc', 120, 400); light.color.set('#fff4e2'); light.intensity = 2.1; hemi.intensity = 0.48;
    return SKY.sun.clone().multiplyScalar(60);
  }
  if (BLOOM) { BLOOM.strength = 0.1; BLOOM.threshold = 1.2; }
  scene.background = ROOM.bg; scene.backgroundIntensity = 1; scene.environment = ROOM.env; scene.environmentIntensity = 0.45; scene.fog = null;
  light.color.set('#ffe0b8'); light.intensity = 1.2; hemi.intensity = 0.45;
  return V(1, 2.5, 2);
}

/* ---------------------------------------------------------------- the world --- */

const westminster = buildWestminster(); scene.add(westminster);
// Its painted cloud cards came out grey under this sky: the sky's own clouds are enough.
westminster.traverse((o) => { if (o.isSprite) o.visible = false; });
const big = leaningTower(); scene.add(big);
const section = buildSection(); scene.add(section);
const pub = buildPub(); scene.add(pub);
const plumb = buildPlumb(); scene.add(plumb);
const gap = buildGap(); scene.add(gap);
const tape = buildTape(37); scene.add(tape);
const spot = buildSpot(); scene.add(spot);
const giantMat = buildBeerMat(4.2); scene.add(giantMat);
const pubMat = buildBeerMat(0.035); scene.add(pubMat);
const level = buildLevel(); scene.add(level);
const digger = buildDigger(); digger.scale.setScalar(2.2); scene.add(digger);
const borer = buildBorer(); scene.add(borer);
const rig = buildRig(); scene.add(rig);
const COLOURS = ['#d8262a', '#2a6ad8', '#f2f2ee', '#2e2e2e', '#f2b818', '#3a9a5a'];
const cars = [];
[CAR.y0, -4.8, -2.7].forEach((y, d) => { for (let n = 0; n < 4; n++) { const c = buildCar(COLOURS[(n + d * 2) % COLOURS.length]); c.position.copy(SECTION).add(V(CAR.x0 + 1.4 + n * 2.1, y + 0.22, 0.4)); c.rotation.y = n % 2 ? Math.PI : 0; scene.add(c); cars.push(c); } });

// The toys: a tourist (red coat), three more tourists with phones, two engineers and a surveyor in hi-vis.
const tourist = hairdo(person({ shirt: '#d8402a', tie: '#d8402a', skin: '#f1c7a0', hair: '#5a3a22', trousers: '#2a3a5a' }), '#5a3a22', true);
const others = [['#3a7ad8', '#9b6845', '#1b1b1b'], ['#f2c418', '#f6d3b3', '#c8a060'], ['#3a9a5a', '#6e4630', '#1b1b1b']].map(([s, k, h]) => hairdo(person({ shirt: s, tie: s, skin: k, hair: h, trousers: '#3b3f4a' }), h, s === '#f2c418'));
const hiVis = (skin) => cap(person({ shirt: '#d8f02a', tie: '#ff8a1e', skin, hair: '#2b1d14', trousers: '#2a3040' }), '#ffd21e');
const engineers = [hiVis('#e8b48f'), hiVis('#9b6845')];
const surveyor = hiVis('#f1c7a0');
const PEOPLE = [tourist, ...others, ...engineers, surveyor];
PEOPLE.forEach((d) => scene.add(d));
// Phones held up by the tourists.
const phones = others.map(() => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.008), new THREE.MeshStandardMaterial({ color: '#16161a', roughness: 0.3, emissive: '#223', emissiveIntensity: 0.4 })); scene.add(p); return p; });

/* -------------------------------------------------------------- the people --- */

function rest(d) {
  d.visible = false; d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.setScalar(1);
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
/** Facing from p towards q (yaw). */
const toward = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);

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
function frameLight(center, half, sun, near = 0.05) {
  if (camera.near !== near) { camera.near = near; camera.far = 900; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 400 }); cam.updateProjectionMatrix(); }
}

/* ---------------------------------------------------------------- the lean --- */

// Drawn about six times the real lean, so a phone screen shows it; the labels give the real numbers.
const LEAN = 0.028, TIP = 0.05;
const EDGE = 2.6;                      // the plumb line: just clear of the tower's widest bands at the foot
const FACE_X = 2.45;                   // the belfry's corner piers, where the gap is measured
const edgeAt = (y, a) => FACE_X * Math.cos(a) - y * Math.sin(a);
const GAP_Y = 27.6, PLUMB_Z = 2.75;
/** The plumb line beside the east face, and (grow > 0) the gold gap marker at the top. */
function showGap(a, grow) {
  plumb.visible = true; plumb.set(V(EDGE, 39, PLUMB_Z), V(EDGE, 0.0, PLUMB_Z));
  gap.position.z = PLUMB_Z; gap.span(edgeAt(GAP_Y, a), EDGE, GAP_Y, grow);
}

/* --------------------------------------------------------------- the sound --- */

// The music under it all; a punch where trouble starts, a pop and a chime where things land, the creak of the tower,
// the sounds of the action itself. Nothing in the pauses but those (no beds, drones or whooshes).
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  const creak = (t, g = 0.09, dur = 0.7) => say(t, 'creak', g, { dur, pitch: 0.55 });
  creak(0.05, 0.11, 0.8); problem(0.02); creak(1.12, 0.06, 0.55);
  say(at(0, 1) + 0.25, 'click', 0.06, { pitch: 1.1 });
  say(at(1) + 0.6, 'pop', 0.07, { pitch: 1.3 }); creak(at(1) + 0.9, 0.07, 0.5);
  fix(at(1, 1) + 0.25);
  for (let k = 0; k < 6; k++) say(at(2) + 0.2 + k * 0.2, 'tick', 0.04, { pitch: 1.2 + k * 0.1 }); say(at(2) + 1.5, 'pop', 0.08, { pitch: 1.1 });
  say(at(3) + 0.1, 'thud', 0.1, { pitch: 0.7 });
  for (let k = 0; k < 12; k++) say(at(3, 1) + 0.3 + k * 0.17, 'pop', 0.05, { pitch: 0.9 + (k % 4) * 0.12 });
  problem(at(4)); for (let k = 0; k < 8; k++) say(at(4) + 0.3 + k * 0.3, 'clack', 0.04, { pitch: 0.6 });
  problem(at(5)); creak(at(5) + 0.3); creak(at(5, 1) + 0.1, 0.12, 0.9); say(at(5, 1) + 0.5, 'thud', 0.08, { pitch: 0.4 });
  say(at(6) + 0.2, 'pop', 0.06, { pitch: 0.8 }); for (let k = 0; k < 5; k++) say(at(6) + 0.4 + k * 0.12, 'tick', 0.035);
  for (let k = 0; k < 4; k++) say(at(6, 1) + 0.4 + k * 0.45, 'gurgle', 0.05, { dur: 0.25 }); fix(at(6, 1) + 2.3);
  for (let k = 0; k < 3; k++) { say(at(7) + 0.3 + k * 0.8, 'clack', 0.05, { pitch: 0.6 }); say(at(7) + 0.5 + k * 0.8, 'gurgle', 0.04, { dur: 0.2 }); }
  for (let k = 0; k < 4; k++) say(at(7, 1) + 0.1 + k * 0.22, 'tick', 0.05, { pitch: 0.8 }); say(at(7, 1) + 1.0, 'slap', 0.05); fix(at(7, 1) + 1.1);
  say(at(7, 2) + 0.2, 'thud', 0.1, { pitch: 0.6 });
  fix(at(8) + 0.1); say(at(8) + 0.15, 'chime', 0.05, { pitch: 2093 });
  creak(at(8, 1) + 0.05, 0.11, 0.6); say(at(8, 1) + 0.5, 'trombone', 0.05);
  say(at(9) + 0.3, 'pop', 0.07, { pitch: 1.3 });
  problem(at(9, 1) + 0.6); say(at(9, 1) + 0.3, 'click', 0.05);
  for (let k = 0; k < 5; k++) say(at(10) + 0.4 + k * 0.33, 'click', 0.06, { pitch: 0.9 + (k % 3) * 0.12 });
  fix(at(10, 1) + 0.3);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:78px">Big Ben is</span><br><span style="color:#ffe14a;font-size:128px">leaning</span> 😳`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

const BRIDGE_X = 5.95, DECK = 0.36;          // the west pavement of Westminster Bridge, where the tourists stand
const SPOT = V(BRIDGE_X, DECK, 22);
const TOP = V(-0.6, 20, 0);
// The Pisa photo: the camera low behind the tourist, aimed so her hands land on the tower's east side.
const PISA = V(BRIDGE_X + 0.62, DECK + 0.32, 58.2), PISA_LOOK = V(-5.5, 16, 0);

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 1.0 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  PEOPLE.forEach(rest);
  for (const o of [plumb, gap, tape, spot, giantMat, pubMat, level, digger, borer, rig, ...cars, ...phones]) o.visible = false;
  westminster.flow(t);
  let v, sun = V(30, 60, 40), centre = V(0, 10, 0), half = 30, shake = 0, near = 0.05;
  const outside = (c = V(0, 10, 0), h = 30) => { sun = setting('out'); centre = c; half = h; };
  const inSection = (c = SECTION.clone().add(V(-2, -4, FACE)), h = 22) => { sun = setting('out'); centre = c; half = h; };
  let lean = LEAN;
  big.visible = true; section.lean(LEAN); section.pipes(0); section.grout(0);
  borer.position.copy(SECTION).add(V(-24, TUBE.y, FACE)); borer.spin(t * 3); borer.visible = true; rig.visible = true;
  rig.position.copy(SECTION).add(V((SHAFT.x0 + SHAFT.x1) / 2 + 0.8, 0, -0.3)); rig.drill(0, t * 6);
  pub.wobble(0); pub.slosh(0);

  if (i === 0) {
    outside();
    if (k === 0) {
      // Frame 0: Big Ben, whole, tipping over to the west; the plumb line drops beside its east face.
      lean = LEAN * smooth(clamp(prog(t, 0, 0.8)));
      if (t > 0.35) { plumb.visible = true; const d = smooth(clamp(prog(t, 0.35, 0.8))); plumb.set(V(EDGE, 39, PLUMB_Z), V(EDGE, lerp(39, 0, d), PLUMB_Z)); }
      shake = t < 0.8 ? 0.04 : 0;
      v = orbit(TOP, u, { dist: 47, h: -11, az: 0.12, swing: 0.05, push: 0.05, ly: -1.5, fov: 48 });
    } else {
      // A tourist on the bridge squints at it, a hand at her brow.
      showGap(lean, 0);
      stand(tourist, SPOT.clone().add(V(0, 0, 1.5)), toward(SPOT, V(0, 0, 0)));
      arm(tourist, 0, 2.6, 0.2, 1.9); tourist.head.rotation.x = -0.25;
      v = [SPOT.x + 0.55 - 0.25 * u, DECK + 0.65, SPOT.z + 4.5 - 0.8 * u, 1.0, 4.5 + 0.8 * u, 0, 58];
      near = 0.05;
    }
  } else if (i === 1) {
    outside();
    if (k === 0) {
      // She steps onto the gold X: from there the tower clearly tips; the plumb line shows it.
      spot.visible = true; spot.position.copy(SPOT);
      const p = smooth(clamp(prog(t, beat.a, beat.a + 0.9)));
      stand(tourist, SPOT.clone().add(V(0, 0, 1.6 * (1 - p))), toward(SPOT, V(0, 0, 0)));
      if (p < 1) walk(tourist, t); else { arm(tourist, 0, 2.6, 0.2, 1.9); tourist.head.rotation.x = -0.25; }
      showGap(lean, 0);
      // Looking down at her feet on the X, then up the tower as she looks.
      const e = smooth(clamp(prog(t, beat.a + 0.9, beat.b)));
      v = [SPOT.x + 0.6, DECK + 0.9, SPOT.z + 2.4 + e * 0.9, lerp(SPOT.x, 1.0, e), lerp(DECK, 6, e), lerp(SPOT.z, 0, e), lerp(56, 62, e)];
    } else {
      // Up at the top: the gap between the plumb line and the face, "44 cm".
      showGap(lean, pop(t, beat.a + 0.15, 0.3));
      v = orbit(V(1.9, GAP_Y - 1, 2.4), u, { dist: 7, h: 1.2, az: 0.35, swing: -0.15, ly: 1.2 });
    }
  } else if (i === 2) {
    // The tape runs up the tower: 96 m.
    outside();
    tape.visible = true; tape.position.set(EDGE + 0.3, 0.05, PLUMB_Z); tape.rotation.z = lean; tape.unroll(smooth(clamp(prog(t, beat.a + 0.1, beat.a + 1.4))));
    v = orbit(TOP, u, { dist: 44, h: -12, az: 0.45, swing: -0.1, ly: 0.5, fov: 50 });
  } else if (i === 3) {
    if (k === 0) {
      // "Easy." A digger rolls up beside the tower and takes the first bite.
      outside(V(-6, 0, 4), 10);
      const p = smooth(clamp(prog(t, beat.a, beat.b)));
      digger.visible = true; digger.position.set(lerp(-10.5, -8, p), 0, 3.2); digger.rotation.y = 0; digger.roll(digger.position.x); digger.lift(0.5 + 0.4 * Math.sin(t * 5)); digger.dirt(true);
      v = orbit(V(-8.2, 0, 3.2), u, { dist: 4.6, h: 1.0, az: 0.35, swing: -0.1, ly: 0.8 });
    } else {
      // The cutaway: the car park dug beside the tower, filling with cars.
      inSection(SECTION.clone().add(V(-6, -4, FACE)));
      cars.forEach((c, n) => { const q = pop(t, beat.a + 0.3 + n * 0.17, 0.2); c.visible = q > 0; c.scale.setScalar(q); });
      v = orbit(SECTION.clone().add(V(-6.8, -6, FACE)), u, { dist: 29, h: 1, az: 0.08, swing: -0.05, ly: 0.5, fov: 50 });
    }
  } else if (i === 4) {
    // The tunnel borer grinds along under the tower.
    inSection(SECTION.clone().add(V(0, -8, FACE)));
    cars.forEach((c) => { c.visible = true; c.scale.setScalar(1); });
    const x = lerp(-12, 3, smooth(u));
    borer.position.copy(SECTION).add(V(x, TUBE.y, FACE)); shake = 0.02;
    // The camera pans slowly; the machine crosses the frame under the tower.
    v = orbit(SECTION.clone().add(V(lerp(-6, x, 0.35) - 1.2, -8.5, FACE)), u, { dist: 17, h: 1, az: 0.1, swing: 0.05, ly: 0.5 });
  } else if (i === 5) {
    if (k === 0) {
      // The ground sinks: in the cutaway the foundation tips and a gap opens under its high side.
      inSection(SECTION.clone().add(V(0, -2, FACE)));
      cars.forEach((c) => { c.visible = true; c.scale.setScalar(1); });
      borer.position.copy(SECTION).add(V(6, TUBE.y, FACE));
      lean = lerp(LEAN * 0.4, TIP, smooth(u)); section.lean(lean); shake = 0.03;
      v = orbit(SECTION.clone().add(V(0, -1, FACE)), u, { dist: 20, h: 2, az: -0.08, swing: 0.1, ly: 4 });
    } else {
      // And outside, Big Ben tips further, shaking.
      outside();
      lean = lerp(LEAN, TIP, smooth(clamp(prog(t, beat.a, beat.a + 0.8)))); shake = t < beat.a + 0.9 ? 0.06 : 0;
      showGap(lean, 0);
      v = orbit(TOP, u, { dist: 45, h: -12, az: -0.2, swing: 0.08, ly: -1.5, fov: 50 });
    }
  } else if (i === 6) {
    inSection(SECTION.clone().add(V(4, -3, FACE)));
    cars.forEach((c) => { c.visible = true; c.scale.setScalar(1); });
    borer.position.copy(SECTION).add(V(6, TUBE.y, FACE));
    if (k === 0) {
      // Engineers at the drill rig at the top of the shaft.
      lean = TIP; section.lean(TIP);
      engineers.forEach((d, j) => { stand(d, SECTION.clone().add(V(SHAFT.x0 + 0.9 - j * 0.55, 0, 1.0 + j * 0.25)), toward(V(SHAFT.x0 + 0.6, 0, 1.0), V(SHAFT.x0 + 1.8, 0, 0)) + j * 0.3); arm(d, 0, 1.2, 0, 0.6); });
      rig.drill(clamp(prog(t, beat.a, beat.b)) * 6, t * 9);
      v = orbit(SECTION.clone().add(V(SHAFT.x0 + 1.2, 0, 0.5)), u, { dist: 6.2, h: 1.5, az: 0.15, swing: -0.1, ly: 2.0 });
    } else {
      // The pipes reach under the foundation; grout swells; the tower comes back up.
      const p = clamp(prog(t, beat.a, beat.b));
      section.pipes(clamp(p * 3)); section.grout(smooth(clamp((p - 0.2) * 1.4)));
      lean = lerp(TIP, LEAN * 0.8, smooth(clamp((p - 0.3) * 1.6))); section.lean(lean);
      rig.drill(6, t * 9);
      v = orbit(SECTION.clone().add(V(1.5, -3, FACE)), u, { dist: 15, h: 1.5, az: 0.05, swing: -0.08, ly: 1 });
    }
  } else if (i === 7 && k === 0) {
    // Every time the borer moved on, more grout: it inches along, the blobs swell in step.
    inSection(SECTION.clone().add(V(2, -6, FACE)));
    cars.forEach((c) => { c.visible = true; c.scale.setScalar(1); });
    const step = (t - beat.a) / 0.8, n = Math.floor(step), f = smooth(clamp((step - n) * 2));
    borer.position.copy(SECTION).add(V(6 + (n + f) * 1.4, TUBE.y, FACE));
    section.pipes(1); section.grout(1 + 0.12 * (n + f)); lean = LEAN * 0.8; section.lean(lean); rig.drill(6, t * 9);
    v = orbit(SECTION.clone().add(V(4, -7.5, FACE)), u, { dist: 18, h: 1.5, az: -0.06, swing: 0.06, ly: 0.5 });
  } else if (i === 7 && k === 1) {
    // In a pub: the table rocks, the pint sloshes, a beer mat slides under the short foot. Still.
    sun = setting('in'); centre = PUB.clone().add(V(0, 0.2, 0)); half = 1.2;
    const fixAt = beat.a + 1.0, steady = clamp(prog(t, fixAt, fixAt + 0.15));
    const rock = Math.sin(t * 14) * 0.09 * (1 - steady);
    pub.wobble(rock); pub.slosh(rock);
    const slide = smooth(clamp(prog(t, beat.a + 0.45, fixAt)));
    pubMat.visible = true; pubMat.position.copy(PUB).add(V(lerp(0.34, 0.145, slide), 0.0, lerp(0.2, 0.08, slide)));
    near = 0.005;
    v = orbit(PUB.clone().add(V(0.03, 0.12, 0.03)), u, { dist: 0.5, h: 0.22, az: 0.45, swing: -0.15, ly: 0.02 });
  } else if (i === 7) {
    // For a ninety-six metre tower: a giant beer mat under Big Ben's foot.
    outside(V(0, 5, 0), 20);
    giantMat.visible = true; giantMat.position.set(2.6, -0.06, 2.2); giantMat.rotation.z = 0.06;
    lean = LEAN * 0.8;
    v = orbit(V(1.6, 0, 2.6), u, { dist: 9, h: 1.3, az: -0.35, swing: 0.12, ly: 0.7 });
  } else if (i === 8) {
    outside();
    if (k === 0) { lean = LEAN * 0.8; v = orbit(TOP, u, { dist: 45, h: -12, az: 0.05, swing: 0.06, ly: -1.5 }); }
    else {
      // "Mostly." It creaks back over a little.
      lean = lerp(LEAN * 0.8, LEAN, smooth(clamp(prog(t, beat.a, beat.a + 0.5)))); shake = t < beat.a + 0.5 ? 0.03 : 0;
      showGap(lean, 0);
      v = orbit(TOP, u, { dist: 44, h: -12, az: 0.05, swing: 0.05, ly: -1.5 });
    }
  } else if (i === 9) {
    outside();
    if (k === 0) {
      showGap(lean, pop(t, beat.a + 0.1, 0.3));
      v = orbit(V(1.6, GAP_Y - 1, 2.4), u, { dist: 7, h: 1.2, az: -0.3, swing: 0.15, ly: 1.2 });
    } else {
      // The surveyor's level on the bridge, its beam on the tower: the gap grows a little.
      const p = smooth(clamp(prog(t, beat.a + 0.6, beat.b)));
      lean = LEAN * (1 + 0.25 * p);
      showGap(lean, 1);
      level.visible = true; level.position.copy(SPOT).add(V(-0.3, 0, -1)); level.rotation.y = toward(level.position, V(0, 0, 0));
      const dist = level.position.clone().add(V(0, 0.8, 0)).distanceTo(V(edgeAt(GAP_Y, lean), GAP_Y, PLUMB_Z));
      level.head.lookAt(V(edgeAt(GAP_Y, lean), GAP_Y, PLUMB_Z)); level.beam(dist * clamp(prog(t, beat.a, beat.a + 0.5)));
      stand(surveyor, level.position.clone().add(V(0.35, 0, 0.25)), level.rotation.y); arm(surveyor, 0, 1.2, 0.3, 0.6); surveyor.head.rotation.x = -0.15;
      const dr = clamp(prog(t, beat.a, beat.a + 0.9));
      v = t < beat.a + 0.9 ? [level.position.x + 1.9 - 0.3 * dr, DECK + 1.1 + 0.1 * dr, level.position.z + 2.8 - 0.4 * dr, level.position.x - 0.6, DECK + 0.9, level.position.z - 1.2, 54]
        : orbit(V(1.6, GAP_Y - 1, 2.4), u, { dist: 7, h: 1.2, az: -0.3, swing: 0.15, ly: 1.2 });
    }
  } else {
    outside();
    lean = LEAN;
    if (k === 0 && t < END) {
      // Tourists on the bridge, phones up.
      others.forEach((d, j) => { const p = SPOT.clone().add(V(-0.1 + (j % 2) * 0.4, 0, -1.5 + j * 1.1)); stand(d, p, toward(p, V(0, 0, 0))); arm(d, 0, 1.7, -0.1, 0.9); arm(d, 1, 1.7, 0.1, 0.9); d.updateMatrixWorld(true); phones[j].visible = true; phones[j].position.copy(d.localToWorld(V(0, 0.48, 0.12))); phones[j].rotation.y = d.rotation.y; });
      v = [SPOT.x + 0.5 - 0.3 * u, DECK + 0.8, SPOT.z + 5.2 - 1.2 * u, 1.0, 4.0 + 1.0 * u, 0, 58];
    } else {
      // Hold up Big Ben: the Pisa pose, palms out at the tower's side, seen so her hands meet it.
      // The camera far back down the bridge, so the whole tower and the tourist fit, and her hands meet its side.
      const p = V(BRIDGE_X + 0.15, DECK, 55);
      stand(tourist, p, toward(p, V(0, 0, 0)));
      arm(tourist, 0, 1.45, 0.35, 0.1); arm(tourist, 1, 1.45, 0.35, 0.1); tourist.body.rotation.x = -0.12;
      const w = t > END ? clamp(prog(t, END, DURATION)) : u;
      v = [PISA.x, PISA.y, PISA.z + 1.0 - 1.4 * w, PISA_LOOK.x, PISA_LOOK.y - 5.5, PISA_LOOK.z, 58];
    }
  }

  if (coverStill) {
    // The cover: the whole tower, leaning, the plumb line and the 44 cm gap; room above for the headline.
    outside();
    lean = LEAN; showGap(lean, 1);
    v = [5, 4, 100, 0, 25.5, 0, 46];
  }
  big.lean(lean);
  frameLight(centre, half, sun, near);
  aim(v, t, shake);

  // No captions (Roshan, 2 Nov 2026): the voice carries the story.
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
  music: { mood: 'upbeat', seed: 2611, level: 0.28, warm: true, scenes: [{ start: 0, end: at(3), kind: 'hero' }, { start: at(3), end: at(8), kind: 'device' }, { start: at(8), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
