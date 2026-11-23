/*
 * These trucks were never used: London's three water cannons, told and shot like the Mound (bright toy London, crowds
 * of pill people, a hook line on screen at frame 0, small dark chips for the numbers, no captions, voice from 0.0 s,
 * the camera always moving, every line its own angle).
 *
 * Lines (script.js):
 *   0  the crusher lid slams down on a water cannon truck; "THESE TRUCKS WERE USED 0 TIMES"
 *   1  a truck sprays the crowd on the street                  2  three trucks drive in along the road (second-hand, German)
 *   3  they park; an "APPROVED?" card wobbles, never lands     4  rust spreads, a hubcap rolls off (25 years old)
 *   5  the problem counter runs up to 67                       6  a red BANNED stamp slams down
 *   7  into the garage, sheets thrown over, the door comes down, the calendar flips
 *   8  the £ counter ticks up over the dusty trucks            9  a FOR SALE sign, a tumbleweed
 *   10 the magnet lifts a truck into the crusher; £11,025      11 three flat slabs; £1 -> 3p
 *   12 the youth pitch                                         13 the question, over the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { buildAround, buildSign, toyPerson } from './base.js';
import { GARAGE, buildGarage, buildJet, buildPadlock, buildPitch, buildScrap, buildSheet, buildTruck, buildTumble } from './wc.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const Q = QUESTION.line;
const END = E(Q - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[Q], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[Q].duration + 0.7) * 30) / 30;
const BEATS = [];
LINES.slice(0, Q).forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  // No bloom, no haze (13 Nov): bloom null-ish, clear sky, soft blue far fog.
  fov: 32, tint: '#eaf2ff', backdrop: ['#3f80d8', '#7fb2ea', '#cfe0ee'], envIntensity: 0.6,
  hemi: ['#e4eeff', '#6f8456', 0.6], key: { color: '#fff0da', intensity: 2.3, position: [26, 40, 30] }, shadow: 34,
  lens: { focus: 20, aperture: 0.00012, maxblur: 0.003 }, bloom: [0.03, 0.3, 1.6],
});
scene.fog = new THREE.Fog('#b8cfe6', 140, 520);
scene.add(light.target);
camera.far = 1200;

/* ---------------------------------------------------------------- the world --- */

// Four places along x: the street (0), the garage, the scrapyard, the youth pitch.
const GX = 1000, SX = 2000, PX = 3000;
const around = buildAround(); scene.add(around);
const field = (x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(900, 0.2, 900), new THREE.MeshStandardMaterial({ color: '#7fa85a', roughness: 0.95 })); m.position.set(x, -0.32, 0); m.receiveShadow = true; scene.add(m); };
[GX, SX, PX].forEach(field);
const garage = buildGarage(); garage.position.x = GX; scene.add(garage);
const scrap = buildScrap(); scrap.position.x = SX; scene.add(scrap);
const pitch = buildPitch(); pitch.position.x = PX; scene.add(pitch);
const sale = buildSign(['FOR', 'SALE'], '#d7263d'); sale.scale.setScalar(2.4); sale.position.set(GX - 3, 0, 9); scene.add(sale);
const padlock = buildPadlock(); padlock.position.set(GX, 0, 0); scene.add(padlock);
const tumble = buildTumble(); scene.add(tumble);
const trucks = [0, 1, 2].map(() => { const t = buildTruck(); scene.add(t); return t; });
const sheets = [0, 1, 2].map(() => { const s = buildSheet(); scene.add(s); return s; });
const jet = buildJet(); scene.add(jet);
const people = Array.from({ length: 30 }, (_, k) => { const p = toyPerson(k); p.scale.setScalar(1.15); scene.add(p); return p; });
const coins = Array.from({ length: 3 }, () => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 24), new THREE.MeshStandardMaterial({ color: '#e8b422', metalness: 0.8, roughness: 0.3 })); c.castShadow = true; scene.add(c); return c; });
const official = toyPerson(4); official.scale.setScalar(1.3); scene.add(official);

const place = (j, x, y, z, ry = 0) => { const t = trucks[j]; t.visible = true; t.position.set(x, y, z); t.rotation.y = ry; return t; };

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
  if (camera.near !== 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }
  light.target.position.copy(center); light.position.copy(center).add(V(26, 40, 30));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 300 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const slam = (t) => { say(t, 'thud', 0.2, { pitch: 0.4 }); say(t + 0.02, 'scrape', 0.1, { dur: 0.5, pitch: 0.7 }); say(t + 0.05, 'glass', 0.07, { pitch: 0.6 }); };
  const SLAM0 = 1.2;
  say(0.02, 'whoosh', 0.07, { pitch: 0.8 }); slam(SLAM0); say(SLAM0 + 0.6, 'trombone', 0.05);
  say(at(1) + 0.1, 'honk', 0.05, { pitch: 1.2 }); say(at(1) + 0.2, 'splash', 0.08, { dur: 0.9 }); say(at(1, 1) + 0.15, 'whoosh', 0.06);
  say(at(2) + 0.1, 'engine', 0.06, { dur: 0.9 }); say(at(2, 1) + 0.1, 'honk', 0.05); say(at(2, 2) + 0.2, 'honk', 0.05, { pitch: 0.8 });
  say(at(3) + 0.2, 'scrape', 0.06, { dur: 0.4 }); say(at(3, 1) + 0.3, 'boing', 0.06, { pitch: 1.1 }); say(at(3, 2) + 0.1, 'trombone', 0.05);
  say(at(4) + 0.2, 'creak', 0.08, { dur: 0.9, pitch: 0.6 }); say(at(4, 1) + 0.25, 'pop', 0.1, { pitch: 1.1 }); for (let k = 0; k < 5; k++) say(at(4, 1) + 0.4 + k * 0.22, 'clack', 0.05, { pitch: 1.3 - k * 0.12 });
  for (let k = 0; k < 8; k++) say(at(5, 1) + 0.1 + k * 0.15, 'tick', 0.04, { pitch: 1 + k * 0.06 }); problem(at(5, 2) + 0.35);
  slam(at(6, 1) + 0.2); say(at(6, 2) + 0.1, 'kaching', 0.0);
  say(at(7) + 0.1, 'engine', 0.05, { dur: 0.8 }); say(at(7, 1) + 0.2, 'rustle', 0.07); say(at(7, 2) + 0.1, 'creak', 0.09, { dur: 1.1, pitch: 0.7 }); say(at(7, 2) + 1.2, 'thud', 0.12, { pitch: 0.6 });
  for (let k = 0; k < 8; k++) say(at(8, 1) + 0.1 + k * 0.28, 'kaching', 0.03, { pitch: 0.9 + k * 0.04 }); say(at(8, 2) + 0.3, 'kaching', 0.08);
  say(at(9) + 0.2, 'clack', 0.06); say(at(9, 1) + 0.2, 'boing', 0.05, { pitch: 0.9 }); say(at(9, 1) + 0.9, 'trombone', 0.04);
  say(at(10) + 0.1, 'clack', 0.07); say(at(10, 1) + 0.1, 'creak', 0.06, { dur: 0.9, pitch: 0.8 }); slam(at(10, 2) + 0.3); say(at(10, 2) + 0.95, 'kaching', 0.08);
  say(at(11) + 0.15, 'pop', 0.08, { pitch: 1.2 }); say(at(11, 1) + 0.15, 'kaching', 0.06, { pitch: 1.2 }); say(at(11, 1) + 0.6, 'trombone', 0.05);
  say(at(12) + 0.2, 'pop', 0.07, { pitch: 1.3 }); say(at(12, 1) + 0.2, 'chime', 0.05, { pitch: 1568 }); say(at(12, 1) + 0.9, 'honk', 0.0);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// The hook line at the top, as the Mound had it (and the cover).
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `These trucks<br>were used<br><span style="color:#ff4a4a">0 times</span> 😅`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
// Small dark chips for the numbers.
const chip = el({ left: '0', right: '0', top: '330px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '64px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; chipIn.innerHTML = text; }
// Stamps: a card that slams in.
const card = (text, color, size = 110) => el({ left: '50%', top: '620px', marginLeft: '-380px', width: '760px', textAlign: 'center', padding: '14px 0', border: `14px solid ${color}`, borderRadius: '28px', color, background: 'rgba(255,255,255,.92)', fontFamily: FONT, fontWeight: '900', fontSize: `${size}px`, opacity: '0', transformOrigin: '50% 50%', boxShadow: '0 14px 40px rgba(0,0,0,.35)' }, over, text);
const approved = card('APPROVED?', '#e8a100', 112), banned = card('BANNED', '#d7263d', 150);
// The calendar: month and day, flipping.
const cal = el({ left: '50%', top: '300px', width: '300px', marginLeft: '-150px', background: '#fff', borderRadius: '26px', overflow: 'hidden', boxShadow: '0 14px 40px rgba(0,0,0,.35)', textAlign: 'center', fontFamily: FONT, transformOrigin: '50% 50%', opacity: '0' });
const calMonth = el({ position: 'relative', background: '#d7263d', color: '#fff', fontWeight: '900', fontSize: '44px', padding: '10px 0' }, cal, 'JAN');
const calDay = el({ position: 'relative', color: '#16131f', fontWeight: '900', fontSize: '150px', lineHeight: '1.1', padding: '6px 0 14px' }, cal, '1');
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

const S = V(SX, 0, 0), G = V(GX, 0, 0), P = V(PX, 0, 0);
const money = (n) => `£${Math.round(n).toLocaleString('en-GB')}`;

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.9 : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : afterEnd ? Q : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  around.flow(t); around.cars(false);
  trucks.forEach((tr) => { tr.visible = false; tr.rust(0); tr.cap(0); tr.squash(0); tr.aim(0, 0.3); });
  sheets.forEach((s) => { s.visible = false; });
  let v, centre = V(0, 1, 8), half = 30, ch = ['', 0], calendar = null, shake = 0, jetOn = false, press = 0, doorP = 0, stampA = 0, stampB = 0;
  let crowd = 0, crowdAt = V(10, 0, 6), cheering = false, saleOn = false, tumbleP = -1, kids = 0, coin = false, magnet = null;
  official.visible = false; sale.visible = false; tumble.visible = false;
  scrap.press(0); scrap.magnet(0, 8, 0); garage.door(0);
  const here = Math.min(t, END - 0.01);

  if (i === 0) {
    // Frame 0: the crusher's lid already coming down on the truck, the hook line over it.
    centre = S.clone(); half = 22;
    press = lerp(0.3, 1, smooth(clamp(prog(t, 0, 1.25))));
    const sq = clamp(prog(press, 0.62, 1));
    place(0, SX, 0.3, 0).squash(sq);
    v = orbit(V(SX, 1.2, 0), clamp(prog(t, 0, 3)), { dist: 21, h: 3.6, az: 0.75, swing: 0.15, push: 0.1, ly: 2.0, fov: 36 });
    if (k === 2) ch = ['£322,000 → 0 uses', pop(t, beat.a + 0.1)];
  } else if (i === 1) {
    centre = V(6, 1, 6); half = 26;
    place(0, 0, 0, 6).aim(0, 0.34); jetOn = true; crowd = 8; crowdAt = V(5.2, 0, 6); cheering = true;
    v = k === 0 ? orbit(V(3.6, 1.5, 6), u, { dist: 34, h: 3, az: 0.3, swing: 0.1, ly: 1.2, fov: 34 })
      : orbit(V(7.5, 1, 6), u, { dist: 17, h: 1.4, az: -0.45, swing: -0.15, ly: 1.2, fov: 34 });
  } else if (i === 2) {
    centre = V(-6, 1, 12); half = 30;
    const x0 = -36 + 8 * (here - beat.a + (k === 0 ? 0 : k === 1 ? at(2, 1) - at(2) : at(2, 2) - at(2)));
    for (let j = 0; j < 3; j++) place(j, x0 - j * 4.8, 0, 12.6, 0).spin(0);
    const xl = x0;
    if (k === 0) v = [xl - 1, 2.0, 29, xl + 0.5, 1.1, 12.6, 34];
    else if (k === 1) v = [xl + 12, 1.0, 14.5 - 0.5 * u, xl, 1.1, 12.6, 36];
    else v = [xl - 4.5, 6, 30 - 1.5 * u, xl - 4.5, 0.9, 12.6, 48];
    if (k === 1) ch = ['♻️ second-hand', pop(t, beat.a + 0.1)];
    if (k === 2) ch = ['🇩🇪 German police', pop(t, beat.a + 0.1)];
  } else if (i === 3) {
    centre = V(0, 1, 8); half = 24;
    for (let j = 0; j < 3; j++) place(j, -3.9 + j * 3.9, 0, 8, 0);
    official.visible = true; official.scale.setScalar(1.8); official.position.set(1.6, 0, 10.6); official.rotation.y = Math.PI * 0.9; official.cheer(t);
    stampA = k >= 1 ? pop(t, beat.a + 0.05, 0.3) : 0;
    v = k === 0 ? orbit(V(0, 1, 8), u, { dist: 30, h: 3, az: 0.5, swing: 0.12, ly: 1.2, fov: 42 }) : k === 1 ? orbit(V(1, 1.4, 9.4), u, { dist: 15, h: 1.0, az: 0.2, swing: -0.1, ly: 1.2, fov: 40 }) : orbit(V(0, 1, 8), u, { dist: 30, h: 8, az: -0.6, swing: 0.1, ly: 0.5, fov: 42 });
  } else if (i === 4) {
    centre = V(0, 1, 8); half = 14;
    const r = smooth(clamp(prog(t, beat.a, at(4, 1) + 1.2)));
    place(0, 0, 0, 8).rust(r);
    if (k === 0) v = orbit(V(0, 1.0, 8), u, { dist: 16, h: 2.4, az: 0.8, swing: 0.3, ly: 0.6, fov: 36 });
    else { trucks[0].cap(clamp(prog(t, beat.a + 0.25, beat.b))); v = [5.5, 1.2, 17, 1.5, 0.6, 9.8, 40]; ch = ['🎂 25 years old', pop(t, beat.a + 0.05)]; }
    if (k === 0) { /* rust grows while it orbits */ }
  } else if (i === 5) {
    centre = V(0, 1, 8); half = 14;
    place(0, 0, 0, 8).rust(1);
    const n = k === 0 ? 0 : Math.round(67 * smooth(clamp(prog(t, at(5, 1), at(5, 2) + 0.3))));
    ch = k === 0 ? ['', 0] : [`📋 ${n} problems`, pop(t, at(5, 1))];
    v = k === 0 ? orbit(V(0.8, 1.0, 8), u, { dist: 14, h: 1.4, az: -0.6, swing: 0.25, ly: 0.6, fov: 36 }) : k === 1 ? orbit(V(-0.5, 1.0, 8), u, { dist: 13, h: 0.8, az: 1.35, swing: 0.2, ly: 0.7, fov: 36 }) : orbit(V(0, 1.0, 8), u, { dist: 14, h: 0.9, az: 0.4, swing: -0.1, push: 0.3, ly: 0.7, fov: 36 });
  } else if (i === 6) {
    centre = V(0, 1, 8); half = 24;
    for (let j = 0; j < 3; j++) place(j, -3.9 + j * 3.9, 0, 8, 0).rust(1);
    stampB = k >= 1 ? pop(t, beat.a + 0.1, 0.18) : 0;
    shake = k === 1 && t < beat.a + 0.5 ? 0.12 : 0;
    ch = k === 2 ? ['🚫 England & Wales', pop(t, beat.a + 0.05)] : ['', 0];
    v = k === 0 ? orbit(V(0, 2.2, 8), u, { dist: 30, h: 8, az: 0.45, swing: 0.1, ly: 0.5, fov: 42 }) : k === 1 ? orbit(V(0, 1.4, 8), u, { dist: 28, h: 3, az: 0.1, swing: 0.05, push: 0.2, ly: 1.0, fov: 42 }) : orbit(V(0, 1.2, 8), u, { dist: 30, h: 2, az: -0.7, swing: 0.1, ly: 1.2, fov: 42 });
  } else if (i === 7) {
    centre = G.clone(); half = 26;
    if (k === 0) {
      // Driving into the garage, nose first.
      for (let j = 0; j < 3; j++) { const z = lerp(26, -0.3, smooth(clamp(prog(t, beat.a + j * 0.25, beat.b)))); place(j, GX - 3.2 + j * 3.2, 0.02, z, -Math.PI / 2).rust(1); }
      v = [GX - 12, 2.2, 14 + 4 * u, GX, 1.2, 4, 40];
    } else {
      for (let j = 0; j < 3; j++) { place(j, GX - 3.2 + j * 3.2, 0.02, -0.3, -Math.PI / 2).rust(1); sheets[j].visible = true; sheets[j].position.set(GX - 3.2 + j * 3.2, 0.02, -0.3); sheets[j].rotation.y = -Math.PI / 2; const q = pop(t, k === 1 ? beat.a + 0.1 + j * 0.2 : 0, 0.22); sheets[j].scale.setScalar(k === 1 ? Math.max(0.01, q) : 1); }
    }
    if (k === 1) v = [GX + 2 - 2 * u, 3.4, 13, GX, 1, -1, 46];
    if (k === 2) {
      doorP = smooth(clamp(prog(t, beat.a + 0.1, beat.a + 0.8)));
      const days = Math.floor((t - beat.a) * 14), m = Math.floor(days / 4);
      calendar = { month: MONTHS[m % 12], day: String(((days * 7) % 28) + 1), q: pop(t, beat.a, 0.2) };
      v = orbit(V(GX, 2.4, 4.5), u, { dist: 22, h: 1.6, az: 0.3, swing: -0.1, ly: 1.2, fov: 44 });
    }
  } else if (i === 8) {
    centre = G.clone(); half = 24;
    for (let j = 0; j < 3; j++) { place(j, GX - 3.2 + j * 3.2, 0.02, -0.3, -Math.PI / 2).rust(1); sheets[j].visible = true; sheets[j].position.set(GX - 3.2 + j * 3.2, 0.02, -0.3); sheets[j].rotation.y = -Math.PI / 2; sheets[j].scale.setScalar(1); }
    const n = 322834 * smooth(clamp(prog(t, starts[8], E(8) - 0.2)));
    ch = [`💷 ${money(Math.min(322000, Math.round(n / 1000) * 1000))}`, pop(t, starts[8] + 0.05)];
    v = k === 0 ? [GX + 4 - 1.5 * u, 2.6, 18, GX, 1.2, -1, 44] : k === 1 ? orbit(V(GX, 1.1, 0), u, { dist: 20, h: 4, az: -0.5, swing: 0.2, ly: 0.9, fov: 44 }) : [GX - 10 + 2 * u, 1.6, 14, GX, 1.0, -1, 44];
  } else if (i === 9) {
    centre = V(GX, 1, 7); half = 22;
    doorP = 1;
    saleOn = true; sale.visible = true; sale.position.set(GX - 3, 0, 8);
    tumbleP = clamp(prog(t, beat.a, E(9)));
    ch = k === 1 ? ['🇪🇺 police only', pop(t, beat.a + 0.1)] : ['', 0];
    v = k === 0 ? orbit(V(GX - 3, 1.2, 8), u, { dist: 15, h: 1.2, az: 0.3, swing: -0.12, ly: 1.2, fov: 34 }) : orbit(V(GX, 1, 8), u, { dist: 26, h: 2, az: -0.2, swing: 0.1, ly: 1.0, fov: 38 });
  } else if (i === 10) {
    centre = S.clone(); half = 26;
    for (let j = 0; j < 3; j++) place(j, SX - 7, 0.3, -1.5 + j * 3, 0).rust(1);
    if (k === 0) { v = orbit(V(SX - 4.5, 1, 0), u, { dist: 30, h: 5, az: 0.5, swing: 0.15, ly: 1.2, fov: 44 }); magnet = [SX - 7, 6.2, -1.5]; }
    else if (k === 1) {
      // The magnet drops on the first truck, lifts it, carries it over the crusher and sets it down.
      const mx = u < 0.55 ? SX - 7 : lerp(SX - 7, SX, smooth(clamp(prog(u, 0.55, 0.85)))), my = u < 0.3 ? lerp(6.2, 2.35, smooth(u / 0.3)) : u < 0.55 ? lerp(2.35, 5.6, smooth(clamp(prog(u, 0.3, 0.55)))) : u < 0.85 ? 5.6 : lerp(5.6, 2.35, smooth(clamp(prog(u, 0.85, 1))));
      magnet = [mx, my, -1.5 + 1.5 * smooth(clamp(prog(u, 0.55, 0.85)))];
      if (u >= 0.3) { place(0, mx, my - 2.0, magnet[2], 0).rust(1); }
      v = orbit(V(SX - 3, 2.5, 0), u, { dist: 30, h: 4, az: 0.25, swing: -0.1, ly: 0.8, fov: 44 });
    } else {
      press = smooth(clamp(prog(t, at(10, 2) + 0.15, at(10, 2) + 0.65)));
      place(0, SX, 0.3, 0, 0).rust(1).squash(clamp(prog(press, 0.62, 1)));
      ch = ['💷 £11,025', pop(t, at(10, 2) + 0.55, 0.2)];
      v = orbit(V(SX, 1.2, 0), u, { dist: 25, h: 3.4, az: -0.65, swing: 0.1, ly: 2.0, fov: 38 });
    }
  } else if (i === 11) {
    centre = S.clone().add(V(8, 0, 0)); half = 14;
    for (let j = 0; j < 3; j++) place(j, SX + 8, 0.3 + j * 0.48, 0, j * 0.15).rust(1).squash(1);
    coin = true;
    ch = k === 1 ? ['🪙 £1 → 3p', pop(t, beat.a + 0.05)] : ['', 0];
    v = k === 0 ? orbit(V(SX + 7.6, 0.8, 0), u, { dist: 21, h: 4, az: 0.5, swing: -0.1, ly: 0.7, fov: 40 }) : orbit(V(SX + 8.2, 0.6, 0.6), u, { dist: 19, h: 1.4, az: 0.12, swing: 0.1, ly: 0.7, fov: 40 });
  } else {
    // 12 the youth pitch, 13 the question.
    centre = P.clone(); half = 26; kids = 16;
    v = i === 12 ? (k === 0 ? orbit(V(PX, 1, 0), u, { dist: 24, h: 5, az: 0.5, swing: 0.2, ly: 1 }) : orbit(V(PX - 2, 1, 2), u, { dist: 9, h: 1.2, az: -0.6, swing: 0.2, ly: 1.3 })) : orbit(V(PX, 1.5, 0), clamp(prog(t, END, DURATION)), { dist: 30, h: 9, az: 0.4, swing: 0.2, push: -0.1, ly: 2 });
    if (i === 12 && k === 0) ch = ['⚽ youth projects', pop(t, beat.a + 0.1)];
  }
  if (coverStill) { place(0, SX, 0.3, 0).squash(clamp(prog(0.9, 0.62, 1))); press = 0.88; v = orbit(V(SX, 1.2, 0), 0.5, { dist: 21, h: 3.6, az: 0.75, swing: 0, ly: 2.0, fov: 36 }); centre = S.clone(); half = 22; }

  // The world's state.
  scrap.press(press); scrap.hideMagnet(i !== 10); garage.door(doorP); padlock.visible = doorP > 0.6 || i === 9;
  if (magnet) scrap.magnet(magnet[0] - SX, magnet[1], magnet[2]); else scrap.magnet(-15, 8.2, 0);
  tumble.visible = tumbleP >= 0 && tumbleP <= 1; if (tumble.visible) { tumble.position.set(GX - 16 + 34 * tumbleP, 0.4 + Math.abs(Math.sin(tumbleP * 16)) * 0.35, 11); tumble.roll(tumbleP); }
  const tip = V(0.2, 1.9, 0);
  if (jetOn) { const tr = trucks[0]; tr.updateMatrixWorld(true); tip.applyMatrix4(tr.matrixWorld); }
  jet.update(tip, 0, 0.34, t, jetOn);
  coins.forEach((c, j) => { c.visible = coin; c.position.set(SX + 8 + 0.6 + j * 0.7, 0.08 + 0.05 * j, 2.4); });
  // People: a crowd on the street, kids on the pitch.
  let n = 0;
  for (let j = 0; j < crowd && n < people.length; j++, n++) { const p = people[n]; p.visible = true; p.scale.setScalar(1.15); p.position.set(crowdAt.x + (j % 5) * 0.9, 0, crowdAt.z - 1.8 + Math.floor(j / 5) * 1.5); p.rotation.y = -Math.PI / 2; if (cheering) p.cheer(t + j * 0.4); else p.still(); }
  for (let j = 0; j < kids && n < people.length; j++, n++) { const p = people[n]; p.visible = true; p.scale.setScalar(1.7); const a = t * 0.6 + j * 0.9, rr = 3 + (j % 4) * 1.6; p.position.set(PX + Math.cos(a) * rr, 0, Math.sin(a) * rr * 0.6); p.rotation.y = -a + Math.PI; if (j % 3 === 0) p.cheer(t + j); else p.walk(t + j); }
  for (; n < people.length; n++) people[n].visible = false;
  pitch.ball.position.set(Math.cos(t * 1.7) * 3, 0.16 + Math.abs(Math.sin(t * 5)) * 0.4, Math.sin(t * 1.7) * 2);

  frameLight(centre, half);
  aim(v, t, shake);

  // Overlays.
  headline.style.opacity = coverStill || (i === 0 && t < at(1)) ? '1' : '0';
  chip.style.top = i === 0 ? '590px' : '330px';
  chipShow(...(coverStill ? ['', 0] : ch));
  const slamS = (q) => `scale(${lerp(2.4, 1, Math.min(1, q))}) rotate(${lerp(-10, -5, Math.min(1, q))}deg)`;
  approved.style.opacity = stampA > 0.01 ? '1' : '0'; approved.style.transform = `rotate(${Math.sin(t * 9) * 3 - 3}deg) scale(${Math.max(0.01, stampA)})`;
  banned.style.opacity = stampB > 0.01 ? '1' : '0'; banned.style.transform = slamS(stampB);
  if (calendar) { cal.style.opacity = '1'; cal.style.transform = `scale(${Math.max(0.01, calendar.q)})`; calMonth.textContent = calendar.month; calDay.textContent = calendar.day; } else cal.style.opacity = '0';
  headline.style.display = 'block';
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(coverStill ? 0 : asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t: line === Q ? ASK : t, line })),
  music: { mood: 'upbeat', seed: 2014, level: 0.64, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(7), kind: 'device' }, { start: at(7), end: at(10), kind: 'statement' }, { start: at(10), end: END, kind: 'hero' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: 0.2 },
});
