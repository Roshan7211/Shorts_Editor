/*
 * The Cutty Sark caught fire… and now it floats (Roshan, 8 Nov 2026): the landmark is the main visual all the way
 * through, Ollie only a cameo at the end. Golden hour, a fire at night, a sunny finish; a new picture for every
 * phrase, the camera always moving, labels popping on the word, voice from 0.0 s, no captions.
 *
 * Lines (script.js): 0 under the floating hull, rising; the whole ship above its glass sea     1 the name; racing
 *   under full sail at sea; "🍵 TEA" crates     2 the ship in its old dock, Greenwich; scaffolding goes up
 *   3 masts and deckhouses lift off; the store full of masts and planks     4 night; the flames burst out
 *   5 the hull burning; fire engines, jets of water     6 the vacuum cleaner glowing; "⏰ 48 hours"
 *   7 morning, smoke; the store, the parts safe, "~90% original"     8 parts fly back on; the ship rises 3 m; the glass
 *   sea grows round it     9 people walking underneath; Ollie looks up and asks; the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { MOUTH } from './mouth.js';
import { L, deckAt, buildCuttySark } from './ship.js';
import { G, LIFT, SEA, STORE, buildFire, buildFireEngine, buildGreenwich, buildJet, buildSea, buildStore, buildVacuum } from './world.js';
import { buildOllie } from './ollie.js';
import { cap, hairdo, person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.4;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.15) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;
function mouthAt(t) {
  for (let i = 0; i < VOICE.length; i++) { const a = starts[i], d = VOICE[i].duration; if (t >= a && t < a + d) { const env = MOUTH[i]; return env[Math.min(env.length - 1, Math.floor((t - a) * 30))] ?? 0; } }
  return 0;
}

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42, tint: '#fff2e2', backdrop: ['#0c1020', '#141a30'], envIntensity: 0.6, hemi: ['#ffe6c8', '#5a5048', 0.5],
  key: { color: '#ffc890', intensity: 2.6, position: [60, 30, 70] }, shadow: 60,
  lens: { focus: 60, aperture: 0.00002, maxblur: 0.003 }, bloom: [0.06, 0.4, 1.3],
  film: { grain: 0.022, vignette: 0.24, aberration: 0.0005, warmth: 0.05, saturation: 1.1, contrast: 1.07 }, softShadows: true,
});
scene.add(light.target);
camera.far = 5000;
const hemi = scene.children.find((o) => o.isHemisphereLight);
// Golden hour with the sun behind the camera (front-left of the ship); a dark night; a bright morning.
const GOLD = makeSky(renderer, { elevation: 12, azimuth: 60, turbidity: 3.5, rayleigh: 1.8, mie: 0.005, cover: 0.3, seed: 8 });
const NIGHT = makeSky(renderer, { elevation: 1, azimuth: 60, turbidity: 3, rayleigh: 2.6, mie: 0.004, cover: 0.25, seed: 8, dark: 0.8 });
const DAY = makeSky(renderer, { elevation: 34, azimuth: 60, turbidity: 2.6, rayleigh: 1.2, mie: 0.004, cover: 0.35, seed: 8 });
const BLOOM = composer.passes.find((p) => p.constructor.name === 'UnrealBloomPass');
function setting(which) {
  const s = which === 'night' ? NIGHT : which === 'day' ? DAY : GOLD;
  scene.background = s.background; scene.environment = s.environment;
  if (which === 'night') { scene.backgroundIntensity = 0.7; scene.environmentIntensity = 0.45; light.color.set('#a8c0f0'); light.intensity = 1.6; hemi.intensity = 0.65; scene.fog = new THREE.Fog('#141a2c', 120, 700); if (BLOOM) { BLOOM.strength = 0.35; BLOOM.threshold = 0.95; } }
  else if (which === 'day') { scene.backgroundIntensity = 0.42; scene.environmentIntensity = 0.42; light.color.set('#fff2e0'); light.intensity = 2.3; hemi.intensity = 0.5; scene.fog = new THREE.Fog('#a8bcd0', 200, 1400); if (BLOOM) { BLOOM.strength = 0.03; BLOOM.threshold = 1.6; } }
  else { scene.backgroundIntensity = 0.45; scene.environmentIntensity = 0.42; light.color.set('#ffc890'); light.intensity = 2.6; hemi.intensity = 0.5; scene.fog = new THREE.Fog('#e8c098', 220, 1500); if (BLOOM) { BLOOM.strength = 0.04; BLOOM.threshold = 1.5; } }
}

/* ---------------------------------------------------------------- the world --- */

const greenwich = buildGreenwich(); scene.add(greenwich);
const sea = buildSea(); scene.add(sea);
const store = buildStore(); scene.add(store);
const ship = buildCuttySark(); scene.add(ship);
// The masts and deckhouses as separate copies, for the shots where they are lifted off / flown back on.
const fire = buildFire(); scene.add(fire);
fire.place([-24, -16, -8, 0, 8, 16, 24].map((x) => V(x, LIFT * 0 + deckAt((2 * x) / L) - 0.4, 0)));
const engines = [buildFireEngine(), buildFireEngine()]; engines.forEach((e) => scene.add(e));
const jets = [buildJet(), buildJet()]; jets.forEach((j) => scene.add(j));
const vacuum = buildVacuum(); scene.add(vacuum);
const ollie = buildOllie(); scene.add(ollie);
// People: visitors under the hull (day), firefighters (night), restorers in hi-vis.
const tones = ['#f1c7a0', '#e8b48f', '#9b6845', '#f6d3b3', '#6e4630', '#c98b62'];
const visitors = [0, 1, 2, 3, 4, 5].map((j) => { const d = hairdo(person({ shirt: ['#d8402a', '#3a7ad8', '#f2c418', '#3a9a5a', '#8a5ad8', '#f2f2ee'][j], tie: '#2a2a2a', skin: tones[j], hair: ['#2b1d14', '#8a4b2a', '#1b1b1b', '#c8a060', '#5a3a22', '#2b1d14'][j], trousers: '#3b3f4a' }), ['#2b1d14', '#8a4b2a', '#1b1b1b', '#c8a060', '#5a3a22', '#2b1d14'][j], j % 2 === 1); d.scale.setScalar(2.5); scene.add(d); return d; });
const crew = [0, 1, 2, 3].map((j) => { const d = cap(person({ shirt: '#d8f02a', tie: '#ff8a1e', skin: tones[(j + 2) % 6], hair: '#2b1d14', trousers: '#2a3040' }), j < 2 ? '#ffd21e' : '#f4f4f4'); d.scale.setScalar(2.5); scene.add(d); return d; });

/* -------------------------------------------------------------- the people --- */

function rest(d) {
  d.visible = false; d.rotation.set(0, 0, 0); d.body.rotation.set(0, 0, 0); d.body.position.set(0, 0.27, 0); d.head.rotation.set(0, 0, 0);
  d.dance(0, 0); d.shock(0); d.angry(0); d.legs.forEach((l) => l.rotation.set(0, 0, 0));
  d.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
}
function walk(d, t, rate = 1.6, amount = 0.4) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; }); d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
}

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 42], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function orbit(target, u, { dist = 60, h = 10, az = 0.5, swing = 0.12, push = 0.06, ly = 10, fov = 42 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half) {
  if (camera.near !== 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }
  light.target.position.copy(center); light.position.copy(center).add(V(60, 40, 70));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 400 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  const crackle = (t, n = 6, g = 0.05) => { for (let k = 0; k < n; k++) say(t + k * 0.13 + (k % 3) * 0.04, k % 2 ? 'clack' : 'rustle', g * (0.7 + (k % 3) * 0.2), { pitch: 1.4 + (k % 4) * 0.2 }); };
  say(0.02, 'chime', 0.05, { pitch: 1319 }); say(at(0, 1) + 0.1, 'pop', 0.08, { pitch: 1.2 });
  say(at(1) + 0.2, 'creak', 0.06, { dur: 0.8, pitch: 0.7 }); say(at(1, 1) + 0.3, 'splash', 0.05); say(at(1, 2) + 0.3, 'pop', 0.08, { pitch: 1.3 });
  say(at(2) + 0.3, 'clack', 0.06, { pitch: 0.8 }); for (let k = 0; k < 4; k++) say(at(2, 1) + 0.2 + k * 0.3, 'clack', 0.05, { pitch: 1.2 });
  for (let k = 0; k < 3; k++) say(at(3) + 0.2 + k * 0.45, 'pop', 0.06, { pitch: 0.9 + k * 0.15 }); fix(at(3, 1) + 0.6);
  problem(at(4, 1)); crackle(at(4, 1) + 0.15, 8, 0.06);
  crackle(at(5), 10, 0.05); say(at(5, 1) + 0.2, 'honk', 0.05, { pitch: 1 }); say(at(5, 1) + 0.6, 'honk', 0.04, { pitch: 1 });
  say(at(6) + 0.1, 'pop', 0.06, { pitch: 1.4 }); problem(at(6, 1) + 0.1); say(at(6, 2) + 0.2, 'pop', 0.08, { pitch: 1.2 }); say(at(6, 2) + 0.6, 'trombone', 0.045);
  fix(at(7) + 0.3); say(at(7, 2) + 0.3, 'chime', 0.05, { pitch: 2093 });
  for (let k = 0; k < 5; k++) say(at(8) + 0.2 + k * 0.25, 'pop', 0.06, { pitch: 0.8 + k * 0.1 }); say(at(8, 1) + 0.2, 'creak', 0.08, { dur: 1.4, pitch: 0.6 }); fix(at(8, 2) + 0.5); say(at(8, 2) + 0.3, 'glass', 0.04);
  say(at(9) + 0.3, 'chime', 0.045, { pitch: 1568 }); fix(at(9, 1) + 0.5);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const tag = el({ left: '0', right: '0', top: '330px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', fontSize: '86px', color: '#16131f', transformOrigin: '50% 50%', whiteSpace: 'nowrap' });
const tagInner = el({ position: 'relative', display: 'inline-block', padding: '14px 40px', borderRadius: '40px', background: '#ffcf33', boxShadow: '0 10px 0 #b8860b, 0 18px 40px rgba(0,0,0,.35)' }, tag);
function label(text, q) { tag.style.opacity = q > 0.01 ? '1' : '0'; tag.style.transform = `scale(${Math.max(0.01, q)})`; tagInner.innerHTML = text; tag.style.fontSize = text.length > 14 ? '62px' : '86px'; }
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:72px">This ship</span><br><span style="color:#ffe14a;font-size:112px">caught fire</span><br><span style="font-size:68px">…now it floats 😳</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

const MID = V(0, LIFT + 6, 0);

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 1.0 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 1 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  [...visitors, ...crew].forEach(rest);
  ollie.visible = false; ollie.rest();
  engines.forEach((e) => { e.visible = false; }); vacuum.visible = false; vacuum.overheat(0);
  jets.forEach((j) => j.set(t, V(), V(), false));
  // The ship's state: where it is, sails, rig/deckhouses on, scaffolding, char; the glass sea.
  let lift = LIFT, sails = 0, rigOn = 1, topOn = 1, scaff = false, burn = 0, fireP = 0, glassP = 1, where = 'dock', sky = 'gold';
  let v, centre = V(0, 8, 0), half = 60, shake = 0, lbl = ['', 0];
  sea.wave(t);

  if (i === 0) {
    sky = 'day';
    if (k === 0) {
      // Frame 0: under the floating golden hull, the camera rising past its keel.
      // Frame 0: from the gallery floor beyond the bow, the whole hull hanging overhead, people walking beneath it.
      v = [36 - 1.2 * u, 1.4, 7.5, 0, LIFT + 4, 0, 52];
      visitors.forEach((d, j) => { d.visible = true; d.position.set(4 + j * 5, 0, -2.5 + (j % 2) * 4); d.rotation.y = j % 2 ? 0.4 : -0.6; d.head.rotation.x = -0.6; });
      centre = V(0, 3, 0); half = 40;
    } else {
      // The whole ship above its glass sea, the college domes behind.
      v = orbit(MID, u, { dist: 92, h: 8, az: 0.55, swing: -0.1, ly: -3, fov: 44 });
    }
  } else if (i === 1) {
    if (k === 0) { sky = 'day'; v = orbit(V(-25, LIFT + 5.4, 6), u, { dist: 23, h: 0.4, az: 0.15, swing: -0.12, ly: 0, fov: 44 }); centre = V(-20, 6, 0); half = 30; }
    else {
      // At sea, racing under full sail, heeled, the low sun behind the camera.
      where = 'sea'; sails = 1; lift = 0; sky = 'gold';
      if (k === 2) lbl = ['🍵 TEA across the world', pop(t, beat.a + 0.1)];
      v = k === 1 ? orbit(SEA.clone().add(V(0, 8, 0)), u, { dist: 110, h: 6, az: 0.9, swing: -0.12, ly: 14, fov: 42 }) : orbit(SEA.clone().add(V(10, 6, 0)), u, { dist: 70, h: 2, az: 0.25, swing: 0.15, ly: 10, fov: 42 });
      centre = SEA.clone(); half = 60;
    }
  } else if (i === 2) {
    // Old, in its dock in Greenwich (no glass yet, sat on its blocks); then the scaffolding goes up round it.
    sky = 'day'; glassP = 0; lift = LIFT;
    if (k === 1) { scaff = true; crew.forEach((d, j) => { d.visible = true; d.position.set(-20 + j * 12, G, 13 + (j % 2) * 2); d.rotation.y = Math.PI; walk(d, t + j); }); }
    v = k === 0 ? orbit(MID, u, { dist: 88, h: 22, az: 0.75, swing: -0.08, ly: -3, fov: 44 }) : orbit(MID, u, { dist: 74, h: 14, az: 0.35, swing: 0.1, ly: -3, fov: 44 });
  } else if (i === 3) {
    sky = 'day'; glassP = 0; scaff = true;
    if (k === 0) {
      // The masts and deckhouses lift off into the sky, one after another.
      const p = smooth(clamp(prog(t, beat.a, beat.b + 0.4)));
      rigOn = 1; topOn = 1; ship.rig.position.y = 70 * p; ship.top.position.y = 40 * Math.max(0, p - 0.3) / 0.7;
      v = orbit(MID, u, { dist: 110, h: 6, az: 0.5, swing: 0.06, ly: 14 + 22 * smooth(u), fov: 46 });
    } else {
      // In the store: masts on racks, planks stacked, crates.
      where = 'store'; rigOn = 0; topOn = 0;
      lbl = ['📦 safe in storage', pop(t, beat.a + 0.3)];
      v = orbit(STORE.clone().add(V(0, 1.5, 6)), u, { dist: 30, h: 4, az: 1.35, swing: -0.1, ly: -1, fov: 46 });
      centre = STORE.clone(); half = 40;
    }
  } else if (i === 4) {
    sky = 'night'; glassP = 0; scaff = false; rigOn = 0; topOn = 0;
    fireP = k === 0 ? 0 : smooth(clamp(prog(t, beat.a, beat.a + 0.5)));
    burn = fireP * 0.4; shake = k === 1 && u < 0.4 ? 0.12 : 0;
    v = k === 0 ? orbit(MID, u, { dist: 88, h: 10, az: 0.6, swing: -0.06, ly: -3, fov: 44 }) : orbit(V(12, 4, 0), u, { dist: 46, h: 2, az: 1.0, swing: -0.1, ly: 3, fov: 44 });
  } else if (i === 5) {
    sky = 'night'; glassP = 0; scaff = false; rigOn = 0; topOn = 0; fireP = 1; burn = 0.5 + 0.3 * u;
    if (k === 1) {
      engines.forEach((e, j) => { e.visible = true; e.position.set(-18 + j * 30, G, 22); e.rotation.y = j ? Math.PI * 0.9 : Math.PI * 0.1; e.flash(t + j * 0.13); });
      crew.forEach((d, j) => { d.visible = true; d.position.set(-14 + j * 9, G, 15); d.rotation.y = Math.PI; d.arms.forEach(({ shoulder }) => { shoulder.rotation.x = -1.3; }); });
      jets.forEach((jt, j) => jt.set(t, V(-14 + j * 18, G + 3, 15), V(-10 + j * 18, deckAt(0) + 2, 0), true));
      fireP = 1 - 0.3 * u;
    }
    v = k === 0 ? orbit(V(-4, 6, 0), u, { dist: 30, h: 5, az: 0.4, swing: -0.12, ly: 0, fov: 44 }) : orbit(V(0, 4, 10), u, { dist: 52, h: 7, az: 0.6, swing: -0.08, ly: 0, fov: 44 });
  } else if (i === 6) {
    sky = 'night'; glassP = 0; scaff = false; rigOn = 0; topOn = 0; burn = 0.85;
    if (k === 0) { fireP = 0.6; v = orbit(V(0, 5, 0), u, { dist: 58, h: 5, az: 1.05, swing: 0.06, ly: 2, fov: 44 }); }
    else {
      // The vacuum cleaner on the lower deck, its motor glowing; two whole days.
      vacuum.visible = true; vacuum.position.set(-22, 2.2, 1.0); vacuum.overheat(0.6 + 0.4 * Math.sin(t * 9) ** 2);
      fireP = 0;
      if (k === 2) lbl = ['⏰ 48 hours', pop(t, beat.a + 0.1)];
      v = [-22 + 2.6 - 0.3 * u, 3.6, 1.0 + 2.6 - 0.2 * u, -22, 2.7, 1.0, 44];
      centre = V(-22, 2, 1); half = 6;
    }
  } else if (i === 7) {
    if (k === 0) { sky = 'day'; glassP = 0; scaff = false; rigOn = 0; topOn = 0; burn = 0.85; fireP = 0.08; v = orbit(V(0, 3, 0), u, { dist: 48, h: 6, az: 0.5, swing: -0.08, ly: 1, fov: 44 }); }
    else {
      where = 'store'; rigOn = 0; topOn = 0;
      lbl = k === 2 ? ['~90% still original!', pop(t, beat.a + 0.1)] : ['', 0];
      v = orbit(STORE.clone().add(V(-4, 1.5, 6)), u, { dist: 28, h: 5, az: -1.3, swing: 0.1, ly: -1, fov: 46 });
      centre = STORE.clone(); half = 40;
    }
  } else if (i === 8) {
    sky = 'day';
    if (k === 0) {
      // Everything flies back on: deckhouses, masts; the char washed off.
      const p = smooth(clamp(prog(t, beat.a, beat.b)));
      ship.rig.position.y = 70 * (1 - p); ship.top.position.y = 40 * Math.max(0, 1 - p * 1.5); burn = 0.85 * (1 - p); glassP = 0; lift = 0.0001;
      v = orbit(MID, u, { dist: 96, h: 16, az: 0.6, swing: -0.08, ly: -3, fov: 46 });
    } else if (k === 1) {
      // The whole ship rises 3 metres off the dock floor.
      lift = LIFT * smooth(clamp(prog(t, beat.a + 0.1, beat.b - 0.2))); glassP = 0; shake = 0.015;
      lbl = ['⬆️ 3 metres', pop(t, beat.a + 0.2)];
      v = orbit(V(0, 4, 0), u, { dist: 72, h: 1, az: 0.4, swing: 0.08, ly: 2, fov: 44 });
    } else {
      // The glass sea spreads round it.
      glassP = smooth(clamp(prog(t, beat.a, beat.b)));
      v = orbit(MID, u, { dist: 66, h: 22, az: 0.75, swing: -0.1, ly: -3, fov: 44 });
    }
  } else {
    sky = 'day';
    if (k === 0 && t < END) {
      // Under the hull: visitors walking beneath the golden keel.
      visitors.forEach((d, j) => { d.visible = true; const x = -24 + ((t * 1.2 + j * 9) % 48); d.position.set(x, 0, -2 + (j % 3) * 2); d.rotation.y = Math.PI / 2; walk(d, t + j); });
      v = [-30 + 6 * u, 1.6, 7, 10, LIFT + 0.5, -1, 48];
      centre = V(0, 3, 0); half = 40;
    } else {
      // Ollie, small, under the hull, looks up and asks you; the ship fills the top of the frame.
      ollie.visible = true; ollie.position.set(4, 0, 4.2); ollie.rotation.y = 0.4; ollie.face(t > END ? 'grin' : 'excited'); ollie.talk(mouthAt(t) * 1.25); ollie.explain(0.8, t);
      ollie.blink((t % 3.4) > 3.27 ? 0.9 : 0);
      // A slow drift in, aimed lower so he sits above the follow button, the hull overhead.
      const w = clamp(prog(t, at(9, 1), DURATION));
      v = [6.6 - 0.5 * w, 1.15, 10.2 - 0.9 * w, 2.6, 3.3, 0, 56];
      centre = V(3, 2, 3); half = 20;
    }
  }

  if (coverStill) { sky = 'day'; v = orbit(MID, 0.5, { dist: 96, h: 8, az: 0.55, swing: 0, ly: -3, fov: 44 }); }

  // Apply the ship's state. Before the restoration's end the ship sits low in its dock (keel on the floor).
  if (i >= 2 && i <= 7) lift = 0;
  setting(sky);
  if (where === 'sea') { ship.position.copy(SEA); ship.rotation.set(0.06 * Math.sin(t * 0.9), 0, 0.09 + 0.02 * Math.sin(t * 1.3)); ship.position.y = -3.3 + 0.3 * Math.sin(t * 1.4); }
  else { ship.position.set(0, lift, 0); ship.rotation.set(0, 0, 0); }
  ship.visible = where !== 'store';
  ship.sails(sails); ship.burn(burn);
  if (!(i === 3 && k === 0) && !(i === 8 && k === 0)) { ship.rig.position.y = 0; ship.top.position.y = 0; }
  ship.rig.visible = rigOn > 0 || (i === 3 && k === 0) || (i === 8 && k === 0); ship.top.visible = topOn > 0 || (i === 3 && k === 0) || (i === 8 && k === 0);
  ship.scaffold.visible = scaff;
  greenwich.glassSea(glassP); greenwich.blocks.visible = glassP < 0.01 && lift < 0.5;
  if (!(i === 6 && k > 0)) fire.place([-27, -21, -15, -9, -3, 3, 9, 15, 21, 27].map((x, n) => V(x, lift + deckAt((2 * x) / L) - 0.4, (n % 3 - 1) * 1.6)));
  fire.set(t, fireP);
  frameLight(centre, half);
  aim(v, t, shake);

  label(...lbl);
  if (coverStill) label('', 0);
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
  music: { mood: 'upbeat', seed: 1869, level: 0.26, warm: true, scenes: [{ start: 0, end: at(4), kind: 'hero' }, { start: at(4), end: at(7), kind: 'device' }, { start: at(7), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
