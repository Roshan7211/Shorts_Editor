/*
 * This bridge cost £53 million… and it doesn't exist: the Garden Bridge, told and shot like our first hit, the Wobbly
 * Bridge (its toy London, St Paul's, the hook line on screen at frame 0, small dark chips for numbers, the calendar,
 * a stamp), no captions, voice from 0.0 s, every beat its own angle, the camera always moving.
 *
 * Lines (script.js): 0 the lush garden bridge across the Thames; it vanishes, leaving the river     1 it builds itself
 *   across; side on, the garden on it     2 trees pop up, "270 trees"; along the path through flowers; high over it
 *   3 the rules board; a cyclist stopped, "🚲❌"; a kite over the garden, "🪁❌"; a trumpeter, "🎺❌"; a soapbox
 *   speech, "🎤❌"     4 the kite flown anyway; a steward walks up and takes it; it is torn to bits     5 the group
 *   of eight; the sign; a walker on their phone, "📱 tracked"; night, the gates locked, "🕛"     6 the office:
 *   blueprints; the model; the meeting; the calendar     7 the price tag counting £60m, £185m, £200m+ as the paper
 *   piles up     8 the bridge from high up, "£3 million a year"; everyone at the table shaking their heads
 *   9 two donors walk out; the calendar to 2017; CANCELLED stamped, the model crumbles     10 the empty river,
 *   "£53 million"; "0 bricks"; "0 bolts"     11 the Wobbly Bridge, wobbling happily; the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { NORTH, SOUTH, buildBridge, buildLondon } from './london.js';
import { GW, GX, OFFICE, buildBike, buildCrate, buildGardenBridge, buildGate, buildKite, buildOffice, buildPhone, buildSign, buildTrumpet, deckY, toyPerson } from './world.js';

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

/* --------------------------------------------------------------- the stage --- */

// The Wobbly Bridge's stage, with the glow kept low (the Mound's fix: pale stone glowed white).
const { scene, camera, composer, light, bokeh } = createStage({
  fov: 32, tint: '#eaf2ff', backdrop: ['#3f80d8', '#7fb2ea', '#cfe0ee'], envIntensity: 0.6,
  hemi: ['#e4eeff', '#6f8456', 0.6], key: { color: '#fff0da', intensity: 2.4, position: [26, 40, 30] }, shadow: 34,
  lens: { focus: 20, aperture: 0.00012, maxblur: 0.003 }, bloom: [0.03, 0.3, 1.6],
});
scene.fog = new THREE.Fog('#b8cfe6', 140, 520);
scene.add(light.target);
camera.far = 1200;
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKYBG = scene.background;

/* ---------------------------------------------------------------- the world --- */

const london = buildLondon(); scene.add(london.world);
const wobbly = buildBridge(); scene.add(wobbly);
const garden = buildGardenBridge(); garden.position.x = GX; scene.add(garden);
const office = buildOffice(); scene.add(office);
const bike = buildBike(); scene.add(bike);
const sign = buildSign(['GROUPS OF 8+', 'PLEASE ASK FIRST'], '#2a6a3a', 1.8, 0.9); sign.position.set(GX - 2.6, 0, SOUTH + 2.5); sign.rotation.y = 0.3; scene.add(sign);
const people = Array.from({ length: 24 }, (_, k) => { const p = toyPerson(k); scene.add(p); return p; });
const suits = Array.from({ length: 8 }, (_, k) => { const p = toyPerson(k + 3, ['#2a2e36', '#3a3e4a', '#1e2a3a', '#4a3a3a'][k % 4]); p.scale.setScalar(2.6); scene.add(p); return p; });
const cyclist = toyPerson(5, '#ffd21e'); scene.add(cyclist);
const rules = buildSign(['BRIDGE RULES', 'NO CYCLING', 'NO KITES', 'NO MUSIC', 'NO SPEECHES'], '#1d3557', 1.3, 1.5); rules.position.set(GX + 2.7, 0, SOUTH + 2.4); rules.rotation.y = -0.3; scene.add(rules);
// The rule-breakers, all on the deck: a kite flyer (and the steward who takes the kite), a trumpeter, a soapbox speaker,
// a walker on their phone.
const KZ = 11.2, KITE_SKY = V(GX + 0.3, deckY(9.6) + 2.0, 9.6);
const kite = buildKite(); scene.add(kite);
const flyer = toyPerson(4, '#3fbf6f'); scene.add(flyer);
const steward = toyPerson(1, '#ff7a1a'); scene.add(steward);
const kiteString = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#f4f4f4' }));
kiteString.frustumCulled = false; scene.add(kiteString);
const trumpeter = toyPerson(6, '#8d5bd6'); scene.add(trumpeter);
{ const tr = buildTrumpet(); tr.position.set(0, 0.54, 0.075); tr.rotation.x = -0.25; trumpeter.body.add(tr); }
const speaker = toyPerson(8, '#457b9d'); scene.add(speaker);
const crate = buildCrate(); scene.add(crate);
const phoner = toyPerson(9, '#ff7aa2'); scene.add(phoner);
{ const ph = buildPhone(); ph.position.set(0.05, 0.5, 0.15); ph.rotation.set(-0.5, Math.PI, 0); phoner.body.add(ph); }
// Night at the south end: the gates locked, two lamps, a moon.
const gate = buildGate(); gate.position.set(GX, 0, SOUTH + 1.2); scene.add(gate);
const lamps = [-1, 1].map((sx) => { const l = new THREE.PointLight('#ffc878', 0, 9, 1.6); l.position.set(GX + sx * 2.6, 1.7, SOUTH + 1.6); scene.add(l); return l; });
const lampHeads = [-1, 1].map((sx) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd9a0' })); m.position.set(GX + sx * (GW / 2 + 0.2), 1.38, SOUTH + 1.2); scene.add(m); return m; });
const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), new THREE.MeshBasicMaterial({ color: '#fff4d6', fog: false })); moon.position.set(GX + 4, 34, SOUTH - 160); scene.add(moon);
const NIGHT = new THREE.Color('#0e1a36');
const STACK_H = office.stacks.map((m) => m.geometry.parameters.height);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 32], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function orbit(target, u, { dist = 40, h = 8, az = 0.5, swing = 0.12, push = 0.06, ly = 4, fov = 32 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half) {
  if (camera.near !== 0.05) { camera.near = 0.05; camera.updateProjectionMatrix(); }
  light.target.position.copy(center); light.position.copy(center).add(V(26, 40, 30));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 300 }); cam.updateProjectionMatrix(); }
}
const MID = V(GX, 1.5, (SOUTH + NORTH) / 2);

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  say(0.02, 'chime', 0.05, { pitch: 1319 }); say(0.3, 'kaching', 0.05); for (let k = 0; k < 6; k++) say(at(0, 1) + 0.1 + k * 0.12, 'pop', 0.05, { pitch: 1.4 - k * 0.1 }); problem(at(0, 1) + 0.85);
  for (let k = 0; k < 6; k++) say(at(1) + 0.2 + k * 0.25, 'clack', 0.05, { pitch: 0.9 + k * 0.05 }); fix(at(1, 1) + 0.2);
  for (let k = 0; k < 8; k++) say(at(2) + 0.05 + k * 0.12, 'pop', 0.05, { pitch: 1 + (k % 4) * 0.15 }); say(at(2, 1) + 0.2, 'rustle', 0.05); say(at(2, 2) + 0.1, 'chime', 0.05, { pitch: 2093 });
  say(at(3) + 0.15, 'clack', 0.06, { pitch: 0.8 }); for (let k = 1; k <= 4; k++) problem(at(3, k) + 0.2);
  say(at(4) + 0.1, 'rustle', 0.05); say(at(4, 1) + 0.2, 'tick', 0.05); say(at(4, 1) + 0.45, 'tick', 0.05); say(at(4, 2) + 0.15, 'slap', 0.08); say(at(4, 2) + 0.2, 'clack', 0.07, { pitch: 0.6 }); say(at(4, 2) + 0.6, 'trombone', 0.04);
  say(at(5) + 0.3, 'tick', 0.05); say(at(5) + 0.6, 'tick', 0.05); say(at(5, 1) + 0.3, 'boing', 0.05, { pitch: 0.9 }); for (let k = 0; k < 3; k++) say(at(5, 2) + 0.3 + k * 0.3, 'pop', 0.04, { pitch: 1.6 }); say(at(5, 3) - 0.42, 'rustle', 0.06); say(at(5, 3) - 0.2, 'tick', 0.05, { pitch: 0.8 }); say(at(5, 3) + 0.35, 'clack', 0.08, { pitch: 0.5 }); say(at(5, 3) + 0.4, 'thud', 0.1, { pitch: 0.5 }); for (let k = 0; k < 2; k++) say(at(6) - 0.75 + k * 0.35, 'chime', 0.045, { pitch: 523 });
  say(at(6) + 0.1, 'rustle', 0.06); say(at(6, 1) + 0.1, 'pop', 0.07, { pitch: 1.2 }); say(at(6, 2) + 0.1, 'clack', 0.05, { pitch: 1.3 });
  for (let k = 0; k < 8; k++) say(at(6, 3) + 0.05 + k * 0.1, 'tick', 0.045, { pitch: 1 + k * 0.05 });
  for (let n = 0; n < 4; n++) for (let k = 0; k < 5; k++) say(at(7, n) + 0.05 + k * 0.12, 'tick', 0.04, { pitch: 1 + n * 0.12 + k * 0.03 }); say(at(7, 3) + 0.7, 'kaching', 0.07);
  say(at(8) + 0.2, 'kaching', 0.05); for (let k = 0; k < 4; k++) say(at(8, 1) + 0.15 + k * 0.22, 'clack', 0.04, { pitch: 0.7 });
  say(at(9) + 0.2, 'creak', 0.05, { dur: 0.5, pitch: 0.8 }); for (let k = 0; k < 5; k++) say(at(9, 1) + 0.1 + k * 0.25, 'tick', 0.05); say(at(9, 2) + 0.25, 'slap', 0.08); problem(at(9, 2) + 0.27); say(at(9, 2) + 0.7, 'trombone', 0.05);
  say(at(10) + 0.2, 'kaching', 0.07); say(at(10, 1) + 0.1, 'pop', 0.06, { pitch: 0.8 }); say(at(10, 2) + 0.1, 'pop', 0.06, { pitch: 0.7 });
  say(at(11, 1) + 0.2, 'creak', 0.07, { dur: 1.0, pitch: 0.7 }); say(at(11, 2) + 0.3, 'boing', 0.05, { pitch: 1.2 }); fix(at(11, 2) + 1.2);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '86px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This bridge<br>cost <span style="color:#ffe14a">£53 million</span><br>…and it<br><span style="color:#ff4a4a">doesn't exist</span> 😅`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '330px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '64px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; chipIn.innerHTML = text; }
const cal = el({ left: '50%', top: '300px', width: '300px', marginLeft: '-150px', background: '#fff', borderRadius: '26px', overflow: 'hidden', boxShadow: '0 14px 40px rgba(0,0,0,.35)', textAlign: 'center', fontFamily: FONT, transformOrigin: '50% 50%' });
const calTop = el({ position: 'relative', background: '#d7263d', color: '#fff', fontWeight: '900', fontSize: '44px', padding: '10px 0' }, cal, 'YEAR');
const calYear = el({ position: 'relative', color: '#16131f', fontWeight: '900', fontSize: '120px', lineHeight: '1.2', padding: '6px 0 14px' }, cal, '2013');
const stamp = el({ left: '50%', top: '760px', marginLeft: '-320px', width: '640px', padding: '16px 0', textAlign: 'center', border: '12px solid #d7263d', borderRadius: '24px', color: '#d7263d', fontFamily: FONT, fontWeight: '900', fontSize: '84px', boxSizing: 'border-box', whiteSpace: 'nowrap', transform: 'rotate(-12deg)', background: 'rgba(255,255,255,.88)', transformOrigin: '50% 50%' }, over, 'CANCELLED');
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.4 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  london.flow(t);
  let exist = 1, grow = 1, wob = 0, v, centre = MID.clone(), half = 40, ch = ['', 0], calendar = null, stampQ = 0, crumble = 0;
  let walkers = 0, group = 0, inOffice = false, onWobbly = 0, noSuits = false, night = false, shake = false, donorsOut = -1, growth = 0;
  // Who is where this beat: everyone hidden unless a shot places them.
  let stewardTurn = false, kiteAt = null, kiteBroken = 0, stringFrom = null, flyerAt = null, stewardAt = null, stewardWalk = false, trumpetAt = null, speakerAt = null, phonerZ = null;
  bike.visible = false; cyclist.visible = false; sign.visible = false; rules.visible = false; gate.visible = false;
  scene.background = SKYBG; scene.fog = new THREE.Fog('#b8cfe6', 140, 520); light.intensity = 2.4; hemi.intensity = 0.6;

  if (i === 0) {
    // Frame 0: the garden bridge across the Thames, St Paul's behind, the hook line; then it vanishes.
    walkers = 10;
    exist = k === 0 ? 1 : 1 - smooth(clamp(prog(t, beat.a + 0.1, beat.a + 1.1)));
    // From over the south bank wall, in front of its trees, up the bridge towards St Paul's.
    v = [GX + 1.5 - (t / at(1, 1) || 0), 5.5, 34.5, GX, 1, -22, 40];
  } else if (i === 1) {
    if (k === 0) { exist = smooth(clamp(prog(t, beat.a, beat.b))); v = [GX + 7 - 2 * u, 13, 36, GX, 0, -6, 40]; }
    else { walkers = 10; v = [GX - 22 + 3 * u, 5.5, 17, GX, 1.5, -3, 40]; }
  } else if (i === 2) {
    walkers = 8;
    if (k === 0) { grow = smooth(clamp(prog(t, beat.a, beat.b + 0.3))); ch = ['🌳 270 trees!', pop(t, beat.a + 0.2)]; v = orbit(MID, u, { dist: 46, h: 14, az: -0.9, swing: 0.1, ly: 0, fov: 36 }); }
    else if (k === 1) { walkers = 0; v = [GX + 0.1, deckY(-6) + 0.95, -6 + 3 * u, GX, deckY(-14) + 0.5, -14, 46]; }
    else v = [GX + 6 * (1 - u), 26, 4, GX, 0, -2, 40];
  } else if (i === 3) {
    // The rules: the board at the south end, then each banned thing on the bridge with a "❌".
    centre = V(GX, 1, SOUTH - 4); half = 14; rules.visible = true; sign.visible = true;
    if (k === 0) v = [GX + 3.4 - 0.2 * u, 1.3, SOUTH + 7.6 - 1.4 * u, GX + 2.7, 1.2, SOUTH + 2.4, 40];
    else if (k === 1) {
      cyclist.visible = true; bike.visible = true; bike.position.set(GX + 0.8, 0, SOUTH + 3.4); bike.rotation.y = Math.PI / 2;
      cyclist.position.set(GX + 1.1, 0, SOUTH + 3.6); cyclist.rotation.y = Math.PI; cyclist.still(); cyclist.arms[1].rotation.set(0, 0, -2.4);
      ch = ['🚲 ❌', pop(t, beat.a + 0.15)];
      v = [GX + 3.2 - 0.6 * u, 1.0, SOUTH + 8, GX + 0.95, 0.55, SOUTH + 3.5, 40];
    } else if (k === 2) {
      centre = V(GX, 1, KZ); half = 6;
      flyerAt = V(GX + 0.15, deckY(KZ), KZ); kiteAt = KITE_SKY.clone(); stringFrom = true;
      ch = ['🪁 ❌', pop(t, beat.a + 0.1)];
      v = [GX + 0.25, deckY(14.2) + 0.8, 14.2 - 0.4 * u, GX + 0.25, deckY(9.6) + 1.2, 9.6, 46];
    } else if (k === 3) {
      centre = V(GX, 1, 2); half = 6; trumpetAt = V(GX, deckY(2), 2);
      ch = ['🎺 ❌', pop(t, beat.a + 0.1)];
      v = [GX + 0.45 - 0.25 * u, deckY(3.7) + 0.62, 3.7 - 0.25 * u, GX, deckY(2) + 0.48, 2, 40];
    } else {
      centre = V(GX, 1, -6); half = 6; speakerAt = V(GX, deckY(-6), -6);
      ch = ['🎤 ❌', pop(t, beat.a + 0.1)];
      v = [GX + 0.5, deckY(-3.4) + 1.5 + 0.2 * u, -3.4 - 0.3 * u, GX, deckY(-6) + 0.45, -6, 40];
    }
  } else if (i === 4) {
    // Fly a kite anyway: a steward walks up, reels it in, and it is torn to bits.
    centre = V(GX, 1, KZ); half = 6; flyerAt = V(GX + 0.15, deckY(KZ), KZ);
    if (k === 0) { kiteAt = KITE_SKY.clone(); stringFrom = true; v = [GX - 0.15, deckY(5.2) + 0.45, 5.2 + 0.4 * u, GX + 0.2, deckY(10) + 1.0, 10.5, 50]; }
    else if (k === 1) {
      const z = lerp(6.4, KZ - 0.85, smooth(clamp(u / 0.6))); stewardAt = V(GX - 0.15, deckY(z), z); stewardWalk = u < 0.6;
      const reel = smooth(clamp(prog(u, 0.45, 1)));
      kiteAt = KITE_SKY.clone().lerp(V(GX - 0.15, deckY(z) + 0.62, z + 0.18), reel); stringFrom = reel < 0.95;
      v = [GX - 0.4, deckY(13.6) + 0.95, 13.6, GX - 0.05, deckY(9.5) + 0.75, 9.5, 42];
    } else {
      const z = KZ - 0.85; stewardAt = V(GX - 0.15, deckY(z), z); stewardTurn = true;
      kiteAt = V(GX - 0.15, deckY(z) + 0.42, z - 0.2); kiteBroken = smooth(clamp(prog(t, beat.a + 0.15, beat.a + 0.75)));
      ch = ['🪁 💥', pop(t, beat.a + 0.2)];
      v = [GX + 0.3 - 0.1 * u, deckY(z - 1.6) + 0.66, z - 1.6, GX - 0.05, deckY(z) + 0.55, z + 0.2, 40];
    }
  } else if (i === 5) {
    // The group of eight and the sign; a walker on their phone; night, the gates locked.
    const E0 = V(GX, 0, SOUTH + 2.5);
    centre = E0.clone(); half = 12; sign.visible = true; rules.visible = true;
    if (k === 0) { group = 8; v = [GX - 1.3 - 0.4 * u, 2.8, SOUTH + 14.5, GX - 1.5, 0.75, SOUTH + 3.4, 40]; }
    else if (k === 1) { ch = ['📝 permission needed!', pop(t, beat.a + 0.1)]; v = [GX - 2.2 + 0.3 * u, 1.5, SOUTH + 9.5, GX - 2.6, 1.05, SOUTH + 2.5, 40]; }
    else if (k === 2) {
      phonerZ = lerp(-12, -9.5, u); centre = V(GX, 1, phonerZ); half = 6;
      ch = ['📱 tracked!', pop(t, beat.a + 0.15)];
      v = [GX + 0.3, deckY(phonerZ + 1.6) + 0.72, phonerZ + 1.6, GX, deckY(phonerZ) + 0.5, phonerZ, 40];
    } else {
      night = true; gate.visible = true; exist = 1;
      ch = ['🕛 closed at midnight', pop(t, beat.a + 0.2)];
      v = [GX + 1.4 - 0.5 * u, 1.5, SOUTH + 8.2 - 0.6 * u, GX, 1.0, SOUTH - 2, 40];
    }
  } else if (i === 6 || i === 7 || i === 8 || i === 9) {
    inOffice = true; centre = OFFICE.clone(); half = 8;
    const T = OFFICE.clone().add(V(0, 0.85, 0));
    if (i === 6) {
      if (k === 0) { noSuits = true; v = [T.x - 1.6 + 0.3 * u, T.y + 3.9, T.z + 1.3, T.x - 1.4, T.y, T.z + 0.2, 40]; }                 // the blueprints, from above
      else if (k === 1) v = [T.x + 1.1, T.y + 1.2, T.z + 0.9 - 0.3 * u, T.x + 0.3, T.y + 0.05, T.z, 36];                              // the model, close
      else if (k === 2) v = orbit(T, u, { dist: 5.2, h: 1.6, az: 0.9, swing: -0.15, ly: -0.2, fov: 44 });                          // the meeting
      else { calendar = { top: 'YEAR', year: String(2013 + Math.min(3, Math.floor((t - beat.a) * 5))), q: pop(t, beat.a) }; v = orbit(T, u, { dist: 6, h: 3.4, az: -0.6, swing: 0.15, ly: -0.4, fov: 44 }); }
    } else if (i === 7) {
      // The price tag counts up while the paperwork piles higher.
      const P = [[60, 60, 0, 0.3], [60, 60, 0.3, 0.3], [60, 185, 0.3, 0.75], [185, 200, 0.75, 1]][k], q = smooth(clamp(prog(t, beat.a + 0.05, beat.a + 0.75)));
      const m = lerp(P[0], P[1], q); growth = lerp(P[2], P[3], q);
      if (k > 0) calendar = { top: 'COST', year: k === 3 && q > 0.98 ? '£200m+' : `£${Math.round(m)}m`, q: k === 1 ? pop(t, beat.a) : 1, w: 460, fs: 100 };
      if (k === 0) v = orbit(T, u, { dist: 5.8, h: 2.4, az: 2.5, swing: 0.2, ly: -0.3, fov: 44 });
      else if (k === 1) v = [T.x - 1.2 + 0.2 * u, T.y + 1.1, T.z - 0.9, T.x + 0.3, T.y, T.z, 38];
      else if (k === 2) v = [T.x + 4.8, T.y + 1.8, T.z + 2.8 - 0.3 * u, T.x + 1.6, T.y + 0.4, T.z, 40];
      else v = [T.x + 0.4, T.y + 5.6 + 0.4 * u, T.z + 2.2, T.x + 0.2, T.y, T.z, 44];
    } else if (i === 8) {
      growth = 1;
      if (k === 0) { inOffice = false; centre = MID.clone(); half = 40; walkers = 10; ch = ['🧾 £3 million a year', pop(t, beat.a + 0.25)]; v = orbit(MID, u, { dist: 36, h: 18, az: 2.4, swing: 0.12, ly: 0, fov: 38 }); }
      else { shake = true; ch = ['✍️ ❌', pop(t, beat.a + 0.15)]; v = [T.x - 0.3 + 0.4 * u, T.y + 1.9, T.z + 6.6, T.x, T.y + 0.1, T.z - 1.3, 50]; }
    } else {
      growth = 1;
      if (k === 0) { donorsOut = u; ch = ['💰 👋 👋', pop(t, beat.a + 0.3)]; v = [T.x - 1.9 - 0.4 * u, T.y + 1.5, T.z + 5.0, T.x - 2.6 - 0.4 * u, T.y - 0.1, T.z - 0.6, 46]; }
      else if (k === 1) { donorsOut = 1; calendar = { top: 'YEAR', year: t - beat.a < 0.55 ? '2016' : '2017', q: pop(t, beat.a) }; v = [T.x + 1.6 - 0.4 * u, T.y + 1.7, T.z - 1.4, T.x + 0.3, T.y, T.z, 40]; }
      else { donorsOut = 1; stampQ = pop(t, beat.a + 0.15, 0.18); crumble = smooth(clamp(prog(t, beat.a + 0.4, beat.b))); v = [T.x + 0.3, T.y + 1.5 + 0.3 * u, T.z + 1.3, T.x + 0.3, T.y, T.z, 40]; }
    }
  } else if (i === 10) {
    exist = 0;
    if (k === 0) { ch = ['💷 £53 million', pop(t, beat.a + 0.1)]; v = orbit(MID, u, { dist: 58, h: 9, az: 1.0, swing: -0.1, ly: 0, fov: 36 }); }
    else if (k === 1) { ch = ['🧱 0 bricks', pop(t, beat.a + 0.05)]; v = [GX + 4, 0.2, 6 - 2 * u, GX - 2, 0.4, -8, 44]; }
    else { ch = ['🔩 0 bolts', pop(t, beat.a + 0.05)]; v = [GX - 3 + 2 * u, 2.4, NORTH - 6, GX, 0.2, NORTH + 6, 40]; }
  } else {
    // The Wobbly Bridge, swaying happily, St Paul's behind; people on it.
    exist = 0; onWobbly = 10;
    wob = (k >= 1 || t > END ? 1 : 0.6) * Math.sin(t * Math.PI * 2 * 1.1) * 0.8;
    const e = t > END ? clamp(prog(t, END, DURATION)) : u;
    if (t > END || k === 0) v = [2.5 - 1.5 * e, 7 + (t > END ? 1 : 0), 44 - 3 * e, 0, 2, -20, 40];
    else if (k === 1) v = [-6 + 2 * u, 1.6, 31, 0, 1.2, 12, 42];
    else v = [9 - u, 4.5, 38, 0, 2, -5, 40];
    centre = V(0, 0, 0);
  }
  if (coverStill) { exist = 1; walkers = 10; night = false; v = [GX + 1.5, 5.5, 34.5, GX, 1, -22, 40]; }

  // Night: a dark blue sky and river, the sun down to a glimmer, the gate lamps on, the moon up.
  if (night) { scene.background = NIGHT; scene.fog = new THREE.Fog(NIGHT, 60, 320); light.intensity = 0.2; hemi.intensity = 0.12; }
  scene.environmentIntensity = night ? 0.1 : 0.6;
  london.clouds.forEach((c) => { c.material.color.set(night ? '#2c3650' : '#ffffff'); c.material.opacity = night ? 0.6 : 0.85; });
  lamps.forEach((l) => { l.intensity = night ? 4 : 0; }); lampHeads.forEach((m) => { m.visible = night; }); moon.visible = night;

  garden.exist(exist); garden.grow(grow);
  office.model.visible = true; office.model.exist(1 - crumble);
  office.stacks.forEach((m, j) => { const sc = 1 + 0.8 * growth * (1 + 0.15 * j); m.scale.y = sc; m.material.map.repeat.y = STACK_H[j] * 4 * sc; m.position.y = 0.84 + (STACK_H[j] * sc) / 2; });
  wobbly.bend(wob);

  // The rule-breakers.
  const place = (p, at, ry) => { p.visible = !!at; if (!at) return false; p.still(); p.position.copy(at); p.rotation.y = ry; return true; };
  if (place(flyer, flyerAt, Math.PI)) { flyer.arms[1].rotation.set(-2.3 + 0.1 * Math.sin(t * 3), 0, 0); if (k === 2 && i === 4) { flyer.arms.forEach((a) => a.rotation.set(-0.4, 0, 0)); flyer.body.rotation.x = 0.15; } }
  if (place(steward, stewardAt, stewardTurn ? Math.PI : 0)) { if (stewardWalk) steward.walk(t); else steward.arms.forEach((a) => a.rotation.set(-1.25, 0, 0)); }
  if (place(trumpeter, trumpetAt, 1.0)) { trumpeter.arms.forEach((a, j) => a.rotation.set(-1.35, 0, j ? -0.35 : 0.35)); trumpeter.body.position.y = 0.01 * Math.sin(t * 8); }
  crate.visible = !!speakerAt;
  if (place(speaker, speakerAt && speakerAt.clone().add(V(0, 0.15, 0)), 0.4)) { crate.position.copy(speakerAt); crate.rotation.y = 0.4; speaker.arms[1].rotation.set(0, 0, 2.5 + 0.35 * Math.sin(t * 6)); speaker.arms[0].rotation.set(-1.1 - 0.2 * Math.sin(t * 5), 0, 0); }
  if (place(phoner, phonerZ === null ? null : V(GX, deckY(phonerZ), phonerZ), 0)) { phoner.walk(t, 0.35); phoner.arms[1].rotation.set(-1.3, 0, 0.2); phoner.body.rotation.x = 0.12; }
  kite.visible = !!kiteAt;
  if (kiteAt) {
    kite.position.copy(kiteAt); kite.rotation.set(0.25, 0, 0); kite.scale.setScalar(i === 4 && k === 2 ? 0.6 : 1);
    if (!kiteBroken && stringFrom) { kite.position.x += 0.12 * Math.sin(t * 1.3); kite.position.y += 0.08 * Math.sin(t * 1.9); kite.rotation.z = 0.15 * Math.sin(t * 1.5); }
    kite.fly(t); kite.broken(kiteBroken);
  }
  kiteString.visible = !!(kiteAt && stringFrom && flyerAt);
  if (kiteString.visible) {
    flyer.updateMatrixWorld(true);
    const hand = flyer.arms[1].localToWorld(V(0, -0.2, 0)), pos = kiteString.geometry.attributes.position;
    pos.setXYZ(0, hand.x, hand.y, hand.z); pos.setXYZ(1, kite.position.x, kite.position.y - 0.02, kite.position.z); pos.needsUpdate = true; kiteString.geometry.computeBoundingSphere();
  }

  // People: strollers on the garden bridge, the group of eight at its end, the people round the table, on the Wobbly Bridge.
  let n = 0;
  const putPerson = (p, x, y, z, ry, walking) => { p.visible = true; p.still(); p.position.set(x, y, z); p.rotation.y = ry; if (walking) p.walk(t + n); };
  if (exist > 0.5 && !night) for (let j = 0; j < walkers && n < people.length; j++, n++) { const dir = j % 2 ? 1 : -1, z = NORTH + 2 + ((((t * 0.9 * dir + j * 5.3) % 54) + 54) % 54); putPerson(people[n], GX + (j % 3 - 1) * 0.45, deckY(z), z, dir > 0 ? 0 : Math.PI, true); }
  for (let j = 0; j < group && n < people.length; j++, n++) putPerson(people[n], GX - 1.6 + (j % 4) * 0.45, 0, SOUTH + 4.2 + Math.floor(j / 4) * 0.5, Math.PI, false);
  for (let j = 0; j < onWobbly && n < people.length; j++, n++) { const z = NORTH + 3 + j * 5.2; putPerson(people[n], (j % 2 ? 0.3 : -0.3) + wob * (1 - ((z / 29) ** 2)) * 0.4, 0, z, j % 2 ? 0 : Math.PI, true); }
  for (; n < people.length; n++) people[n].visible = false;
  suits.forEach((p, j) => {
    p.visible = inOffice && !noSuits; if (!p.visible) return;
    p.still(); p.position.copy(office.chairs[j].position).add(OFFICE); p.position.y = 0.2; p.rotation.y = j < 4 ? 0 : Math.PI; p.sit();
    if (donorsOut >= 0 && donorsOut < 1 && j >= 4) { p.visible = false; return; }
    if (donorsOut >= 0 && (j === 0 || j === 1)) {
      // The two donors get up and walk out of the -x end of the room.
      if (donorsOut >= 1) { p.visible = false; return; }
      const q = smooth(clamp((donorsOut - 0.1) / 0.85)); p.position.x -= q * (3.6 + j * 1.2); p.position.z -= q * 0.6; p.position.y = 0; p.rotation.y = -Math.PI / 2; p.still(); p.walk(t + j, 0.6); return;
    }
    if (shake) { if (j >= 4) { p.visible = false; return; } p.body.rotation.y = 0.45 * Math.sin(t * 11 + j); return; }
    if ((j + Math.floor(t * 1.5)) % 3 === 0) p.talk(t + j);
  });

  frameLight(centre, half);
  aim(v, t, 0);

  headline.style.opacity = coverStill || (i === 0) ? '1' : '0';
  chipShow(...(coverStill ? ['', 0] : ch));
  if (calendar && !coverStill) { const w = calendar.w ?? 300; cal.style.width = `${w}px`; cal.style.marginLeft = `${-w / 2}px`; calYear.style.fontSize = `${calendar.fs ?? 120}px`; cal.style.opacity = '1'; cal.style.transform = `scale(${Math.max(0.01, calendar.q)})`; calTop.textContent = calendar.top; calYear.textContent = calendar.year; } else cal.style.opacity = '0';
  stamp.style.opacity = stampQ > 0.01 && !coverStill ? '1' : '0'; stamp.style.transform = `rotate(-12deg) scale(${Math.max(0.01, stampQ ? 2.2 - 1.2 * stampQ : 0.01)})`;
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'upbeat', seed: 2017, level: 0.26, warm: true, scenes: [{ start: 0, end: at(6), kind: 'hero' }, { start: at(6), end: at(10), kind: 'device' }, { start: at(10), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length, cover: 0.4 },
});
