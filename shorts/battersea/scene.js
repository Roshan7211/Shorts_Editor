/*
 * These chimneys aren't the real ones: Battersea Power Station's four chimneys, taken down and rebuilt 2014-2017, told
 * like our hits (the twist as the hook on screen at frame 0, no captions, voice from 0.0 s, every beat its own angle,
 * the camera always moving), in late golden light over the Thames.
 *
 * Lines (script.js): 0 the station across the river, the hook; up to a chimney     1 from the air, "Battersea Power
 *   Station"; the empty years, grey, the calendar 1983 → 2012; down into the roofless shell     2 a crane goes up,
 *   builders walk in; a chimney crumbling, bits falling     3 the crane lifts a ring off; ring after ring; gone
 *   4 grey rings rise again; on the platform, concrete tipped from a wheelbarrow; a barrow pushed round the deck
 *   5 the other three come down; and go back up; all four the same; a field of wheelbarrows, "25,000"     6 the paint
 *   climbing ivory, the colour chip; close on the flutes     7 the four finished; the Shard behind, 2012 vs 2017
 *   8 a chimney turns see-through, the glass lift inside; rising; out of the top, "109 m"     9 the station at sunset,
 *   the question; the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { CHIMNEYS, CH_H, NW, RINGS, SHARD, SW, TOWER_TOP, buildChimney, buildCrane, buildLift, buildPlatform, buildStation, buildSurroundings, buildWheelbarrow, chimneyR, toyPerson } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
/** p in steps: n flat steps, each eased over its last `ease` part. */
const steps = (p, n, ease = 0.4) => { const f = clamp(p) * n, k = Math.floor(f), r = f - k; return Math.min(1, (k + smooth(clamp((r - (1 - ease)) / ease))) / n); };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.15) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

const GOLD = { bg: ['#4f86cf', '#9cbde3', '#f6d7b0'], key: '#ffd7a6', hemi: ['#ffe9cf', '#6d6a52'] };
const { scene, camera, composer, light, bokeh } = createStage({
  fov: 34, tint: '#fff0de', backdrop: GOLD.bg, envIntensity: 0.55,
  hemi: [GOLD.hemi[0], GOLD.hemi[1], 0.55], key: { color: GOLD.key, intensity: 2.6, position: [40, 34, 60] }, shadow: 40,
  lens: { focus: 60, aperture: 0.00008, maxblur: 0.002 }, bloom: [0.03, 0.3, 1.6],
});
scene.add(light.target);
camera.far = 2000;
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKYBG = scene.background;
const GREY = new THREE.Color('#9aa3ad');

/* ---------------------------------------------------------------- the world --- */

const around = buildSurroundings(); scene.add(around.world);
const station = buildStation(); scene.add(station);
const chim = station.chimneys;
const crane = buildCrane(34); crane.position.set(25, 0, -24); scene.add(crane);
const platform = buildPlatform(); scene.add(platform);
const piece = buildChimney(99); piece.height(1 / RINGS); piece.look('crumble'); scene.add(piece);
const slings = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 8 }, () => V())), new THREE.LineBasicMaterial({ color: '#2a2a2a' })); slings.frustumCulled = false; scene.add(slings);
const lift = buildLift(); lift.scale.setScalar(0.62); scene.add(lift);
const riders = [0, 1, 2].map((k) => { const p = toyPerson(k + 2); p.scale.setScalar(0.62); lift.add(p); p.position.set((k - 1) * 0.36, 0.12, (k % 2) * 0.2 - 0.1); p.rotation.y = 0.6; return p; });
const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, CH_H, 6), new THREE.MeshStandardMaterial({ color: '#d8d8d4', metalness: 0.5, roughness: 0.4 }));
shaft.position.copy(CHIMNEYS[NW]).add(V(-0.5, CH_H / 2, 0)); scene.add(shaft);
const shaft2 = shaft.clone(); shaft2.position.x += 1.0; scene.add(shaft2);
const workers = Array.from({ length: 4 }, (_, k) => { const p = toyPerson(k, null, true); p.scale.setScalar(0.68); scene.add(p); return p; });
const walkers = Array.from({ length: 6 }, (_, k) => { const p = toyPerson(k + 1, null, true); p.scale.setScalar(0.68); scene.add(p); return p; });
const barrow = buildWheelbarrow(); barrow.scale.setScalar(0.42); scene.add(barrow);
const barrow2 = buildWheelbarrow(); barrow2.scale.setScalar(0.42); scene.add(barrow2);
const WET = new THREE.MeshStandardMaterial({ color: '#7d7b76', roughness: 0.25, metalness: 0.05 });
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 1, 10).translate(0, 0.5, 0), WET); stream.castShadow = true; scene.add(stream);
const wet = new THREE.Mesh(new THREE.RingGeometry(0.87, 1, 64).rotateX(-Math.PI / 2), WET); scene.add(wet);
// Debris that falls from the crumbling chimney.
const bits = Array.from({ length: 12 }, (_, k) => { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(0.1 + (k % 4) * 0.04, 0), new THREE.MeshStandardMaterial({ color: k % 3 ? '#cfc3ab' : '#9a8f7e', roughness: 0.9 })); m.castShadow = true; scene.add(m); return m; });

// The field of wheelbarrows: one instanced mesh per part, rows that pop in from the front.
const FIELD = []; for (let r = 0; r < 34; r++) for (let c = 0; c < 18; c++) FIELD.push([-35.5 + c * 0.8 + (r % 2) * 0.3, 22 - r * 0.9, r]);
const field = [];
{
  const model = buildWheelbarrow(); model.scale.setScalar(0.42); model.updateMatrixWorld(true);
  model.traverse((m) => { if (!m.isMesh) return; const geo = m.geometry.clone().applyMatrix4(m.matrixWorld); const im = new THREE.InstancedMesh(geo, m.material, FIELD.length); im.castShadow = im.receiveShadow = true; scene.add(im); field.push(im); });
}
const dummy = new THREE.Object3D();
function showField(q) {
  FIELD.forEach(([x, z, r], n) => { const s = clamp((q * 40 - r) / 3); dummy.position.set(x, 0.02, z); dummy.rotation.set(0, 0.35 * Math.sin(n * 12.9), 0); dummy.scale.setScalar(Math.max(0.0001, s <= 0 ? 0 : 1 + 0.25 * Math.sin(s * Math.PI))); dummy.updateMatrix(); field.forEach((im) => im.setMatrixAt(n, dummy.matrix)); });
  field.forEach((im) => { im.visible = q > 0; im.instanceMatrix.needsUpdate = true; });
}

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34], t) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function orbit(target, u, { dist = 60, h = 10, az = 0.5, swing = 0.12, push = 0.06, ly = 0, fov = 34 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half) {
  light.target.position.copy(center); light.position.copy(center).add(V(40, 34, 60));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 400 }); cam.updateProjectionMatrix(); }
}
const MID = V(0, 12, 0);
const SWC = CHIMNEYS[SW], NWC = CHIMNEYS[NW];

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.02, 'chime', 0.05, { pitch: 1175 }); say(at(0, 1) + 0.05, 'whoosh', 0.06); say(at(0, 1) + 0.9, 'boing', 0.05, { pitch: 0.8 });
  say(at(1) + 0.1, 'whoosh', 0.05); say(at(1, 1) + 0.05, 'creak', 0.05, { dur: 0.8, pitch: 0.6 }); for (let k = 0; k < 10; k++) say(at(1, 1) + 0.2 + k * 0.17, 'tick', 0.04, { pitch: 1 + k * 0.03 }); say(at(1, 2) + 0.15, 'thud', 0.09, { pitch: 0.5 });
  say(at(2) + 0.2, 'creak', 0.05, { dur: 0.7, pitch: 0.9 }); for (let k = 0; k < 4; k++) say(at(2) + 0.6 + k * 0.28, 'clack', 0.04, { pitch: 0.9 + k * 0.1 });
  for (let k = 0; k < 6; k++) say(at(2, 1) + 0.3 + k * 0.33, 'thud', 0.05 + (k % 2) * 0.02, { pitch: 0.6 + (k % 3) * 0.1 }); say(at(2, 1) + 0.1, 'scrape', 0.04);
  say(at(3) + 0.15, 'creak', 0.06, { dur: 0.9, pitch: 0.7 }); say(at(3) + 0.6, 'clack', 0.06, { pitch: 0.7 });
  for (let k = 0; k < 4; k++) say(at(3, 1) + 0.1 + k * 0.28, 'clack', 0.06, { pitch: 0.8 - k * 0.05 }); say(at(3, 2) + 0.05, 'pop', 0.08, { pitch: 0.7 }); say(at(3, 2) + 0.4, 'whoosh', 0.04);
  for (let k = 0; k < 4; k++) say(at(4) + 0.1 + k * 0.3, 'pop', 0.05, { pitch: 1 + k * 0.12 });
  say(at(4, 1) + 0.15, 'scrape', 0.06); say(at(4, 1) + 0.5, 'slap', 0.05); say(at(4, 2) + 0.05, 'roll', 0.05);
  say(at(5) + 0.1, 'whoosh', 0.05); for (let k = 0; k < 3; k++) say(at(5) + 0.4 + k * 0.25, 'clack', 0.05, { pitch: 0.7 }); for (let k = 0; k < 5; k++) say(at(5, 1) + 0.05 + k * 0.18, 'pop', 0.05, { pitch: 1 + k * 0.1 }); say(at(5, 2) + 0.2, 'chime', 0.05, { pitch: 1568 });
  for (let k = 0; k < 14; k++) say(at(5, 3) + 0.05 + k * 0.13, 'pop', 0.035, { pitch: 1 + (k % 5) * 0.12 }); say(at(5, 3) + 2.0, 'kaching', 0.06);
  say(at(6) + 0.1, 'whoosh', 0.05); say(at(6) + 0.7, 'whoosh', 0.04); say(at(6, 1) + 0.15, 'pop', 0.06, { pitch: 1.3 });
  say(at(7) + 0.1, 'chime', 0.05, { pitch: 1319 }); say(at(7, 1) + 0.1, 'whoosh', 0.05); say(at(7, 1) + 0.6, 'boing', 0.05, { pitch: 1.1 });
  say(at(8) + 0.1, 'glass', 0.05); say(at(8, 1) + 0.05, 'whoosh', 0.05); say(at(8, 2) + 0.2, 'whoosh', 0.06); say(at(8, 2) + 0.9, 'chime', 0.06, { pitch: 1760 });
  say(at(9) + 0.1, 'chime', 0.04, { pitch: 988 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '90px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `These famous<br>chimneys…<br><span style="color:#ffe14a">aren't the<br>real ones!</span> 😳`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; chipIn.innerHTML = text; }
const cal = el({ left: '50%', top: '290px', width: '300px', marginLeft: '-150px', background: '#fff', borderRadius: '26px', overflow: 'hidden', boxShadow: '0 14px 40px rgba(0,0,0,.35)', textAlign: 'center', fontFamily: FONT, transformOrigin: '50% 50%' });
const calTop = el({ position: 'relative', background: '#d7263d', color: '#fff', fontWeight: '900', fontSize: '44px', padding: '10px 0' }, cal, 'EMPTY');
const calYear = el({ position: 'relative', color: '#16131f', fontWeight: '900', fontSize: '120px', lineHeight: '1.2', padding: '6px 0 14px' }, cal, '1983');
const SWATCH = '<span style="display:inline-block;width:56px;height:56px;border-radius:12px;background:#e6d6ba;vertical-align:-10px;margin-right:18px;border:4px solid #fff"></span>';
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.4 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  around.flow(t);

  // What this beat shows. The chimneys: h = how much of each stands, look = their surface, paint = how far up the
  // ivory has climbed (for the grey ones).
  const h = [1, 1, 1, 1];
  let look = 'old', paint = 0, roof = true, grey = false, craneOn = false, plat = -1, pieceAt = null, debris = -1, glassQ = 0, liftY = -1;
  let fieldQ = 0, walk = 0, pour = -1, push = -1, wave = false, craneUp = 1;
  let v, centre = MID.clone(), half = 40, ch = ['', 0], calendar = null;

  if (i === 0) {
    look = 'ivory';
    if (k === 0) v = [-3 + 2.5 * u, 8, 112 - 3 * u, 0, 24, 0, 46];
    else v = [NWC.x - 10 + 3 * u, NWC.y + 6, NWC.z + 34 - 4 * u, NWC.x, NWC.y + 6.5, NWC.z, 36];
    if (k === 1) ch = ['🤯 not the originals', pop(t, beat.a + 0.35)];
  } else if (i === 1) {
    look = 'old';
    if (k === 0) { ch = ['📍 Battersea Power Station', pop(t, beat.a + 0.15)]; v = orbit(V(0, 8, 0), u, { dist: 92, h: 52, az: -0.75, swing: 0.15, ly: 0, fov: 34 }); }
    else if (k === 1) { roof = false; grey = true; calendar = { top: 'EMPTY', year: String(Math.round(lerp(1983, 2012, smooth(clamp(prog(t, beat.a + 0.1, beat.b - 0.1)))))), q: pop(t, beat.a) }; v = [-52 + 4 * u, 6, 34, -4, 9, 0, 36]; }
    else { roof = false; grey = true; ch = ['🏚️ no roof!', pop(t, beat.a + 0.1)]; v = [3, 78 - 4 * u, 22, 0, 0, 0, 38]; }
  } else if (i === 2) {
    roof = false; look = k === 0 ? 'old' : 'crumble'; craneOn = true;
    if (k === 0) { walk = u; craneUp = smooth(clamp(prog(t, beat.a, beat.a + 1.2))); v = [19.8 - 0.4 * u, 1.5, 30.5 - 1.0 * u, 17.6, 3.2, 12, 42]; }
    else { debris = t - beat.a; ch = ['⚠️ crumbling!', pop(t, beat.a + 0.3)]; centre = SWC.clone(); half = 12; v = [SWC.x + 11 - 2 * u, SWC.y + 7.5, SWC.z + 9, SWC.x, SWC.y + 6.2, SWC.z, 34]; }
  } else if (i === 3) {
    roof = false; look = 'crumble'; craneOn = true; centre = SWC.clone(); half = 14;
    if (k === 0) {
      const q = smooth(clamp(prog(t, beat.a + 0.1, beat.b))); h[SW] = 1 - 1 / RINGS; plat = h[SW];
      pieceAt = SWC.clone().add(V(4 * q, CH_H - CH_H / RINGS + 0.05 + 4 * q, 3 * q));
      v = [SWC.x + 12, SWC.y + CH_H + 4, SWC.z + 13 - 2 * u, SWC.x + 1.5, SWC.y + CH_H - 1, SWC.z, 36];
    } else if (k === 1) { h[SW] = lerp(1 - 1 / RINGS, 0.15, steps(u, 4)); plat = h[SW]; v = [SWC.x + 22, SWC.y + 6 + 2 * u, SWC.z - 14 + 3 * u, SWC.x, SWC.y + 5, SWC.z, 36]; }
    else { h[SW] = 0; ch = ['💨 gone!', pop(t, beat.a + 0.1)]; v = [44 - 3 * u, 38, 72 - 2 * u, 3, 14, -4, 36]; }
  } else if (i === 4) {
    roof = false; look = 'crumble'; craneOn = true; centre = SWC.clone(); half = 14; grey = false;
    if (k === 0) { h[SW] = lerp(0.05, 0.55, smooth(u)); plat = h[SW]; v = [SWC.x + 16, SWC.y + 5 + 3 * u, SWC.z - 26 + 2 * u, SWC.x, SWC.y + 4.5, SWC.z, 36]; }
    else { h[SW] = 0.55; plat = h[SW]; half = 5; centre = SWC.clone().add(V(0, CH_H * 0.55, 0)); if (k === 1) pour = u; else push = u; }
    const top = SWC.y + CH_H * 0.55;
    if (k === 1) { const a = 0.9, c = a + 1.3 - 0.1 * u; v = [SWC.x + Math.cos(c) * 4.3, top + 1.3, SWC.z + Math.sin(c) * 4.3, SWC.x + Math.cos(a) * 1.7, top + 0.3, SWC.z + Math.sin(a) * 1.7, 40]; }
    if (k === 2) { const a = 0.9 + 1.0 * u; v = [SWC.x + Math.cos(a + 0.9) * 4.2, top + 1.3, SWC.z + Math.sin(a + 0.9) * 4.2, SWC.x + Math.cos(a) * 2.0, top + 0.2, SWC.z + Math.sin(a) * 2.0, 40]; }
  } else if (i === 5) {
    roof = false; look = 'crumble'; craneOn = true;
    const others = (p) => [0, 1, 2].forEach((n) => { h[n] = p; });
    if (k === 0) { others(1 - smooth(clamp(prog(t, beat.a + 0.1, beat.b)))); v = [-34 + 6 * u, 42, 82, 0, 13, 0, 36]; }
    else if (k === 1) { look = 'concrete'; others(smooth(clamp(prog(t, beat.a, beat.b + 0.1)))); v = orbit(V(0, 12, 0), u, { dist: 80, h: 8, az: -0.25, swing: 0.12, ly: 3, fov: 36 }); }
    else if (k === 2) { look = 'concrete'; ch = ['✅ exactly the same', pop(t, beat.a + 0.2)]; v = [30 - 4 * u, 24, 88, 0, 15, 0, 44]; }
    else { look = 'concrete'; fieldQ = clamp(prog(t, beat.a, beat.b - 0.3)); half = 30; centre = V(-28, 0, 5); const n = Math.round(lerp(0, 25000, smooth(fieldQ)) / 50) * 50; ch = [`🛞 ${n.toLocaleString('en-GB')} loads!`, pop(t, beat.a + 0.1)]; v = [-27.5 + 1.5 * u, 2.0, 27.5 - 1.5 * u, -28.5, 0.4, 13, 44]; }
    if (k < 1) look = 'crumble';
    if (k === 0) h[SW] = 1;
    grey = false;
  } else if (i === 6) {
    roof = true; look = 'concrete'; craneOn = false;
    if (k === 0) { paint = smooth(clamp(prog(t, beat.a + 0.1, beat.b + 0.4))); ch = [`${SWATCH}Light Ivory`, pop(t, beat.a + 0.4)]; centre = NWC.clone(); half = 16; v = [NWC.x + 18 - 2 * u, NWC.y + 6 + 2 * u, NWC.z + 22, NWC.x, NWC.y + 6.5, NWC.z, 36]; }
    else { paint = 1; ch = [`${SWATCH}from old flakes`, pop(t, beat.a + 0.05)]; centre = NWC.clone(); half = 8; v = [NWC.x + 10 - 0.8 * u, NWC.y + 11 + 0.4 * u, NWC.z + 12.5 - 0.8 * u, NWC.x, NWC.y + 10.5, NWC.z, 36]; }
  } else if (i === 7) {
    look = 'ivory';
    if (k === 0) v = orbit(V(0, 12, 0), u, { dist: 84, h: 6, az: 0.55, swing: 0.1, ly: 3, fov: 36 });
    else { ch = ['Shard 2012 · chimneys 2017', pop(t, beat.a + 0.35)]; half = 50; v = [46 - 4 * u, 6, 64, -40, 26, -70, 40]; }
  } else if (i === 8) {
    look = 'ivory'; glassQ = k === 0 ? smooth(clamp(prog(t, beat.a + 0.1, beat.a + 0.8))) : 1; centre = NWC.clone().add(V(0, 6, 0)); half = 12;
    const L0 = NWC.y + 0.25, L1 = NWC.y + CH_H - 0.3;
    if (k === 0) { liftY = L0; v = [NWC.x + 20 - 2 * u, NWC.y + 4, NWC.z - 4, NWC.x, NWC.y + 5.6, NWC.z, 36]; }
    else if (k === 1) { liftY = lerp(L0, L1 - 2.2, smooth(u)); v = [NWC.x + 9, liftY + 3, NWC.z + 12, NWC.x, liftY + 0.9, NWC.z, 36]; }
    else { liftY = lerp(L1 - 2.2, L1, smooth(clamp(u * 1.6))); wave = u > 0.55; glassQ = 1 - smooth(clamp(prog(u, 0.6, 1))); ch = ['⬆️ 109 metres up!', pop(t, beat.a + 0.4)]; v = [NWC.x + 3.6, L1 + 1.6 + 0.4 * u, NWC.z + 4.8, NWC.x, L1 + 0.4, NWC.z, 38]; }
  } else {
    look = 'ivory'; liftY = NWC.y + CH_H - 0.3; wave = true;
    const e = t > END ? clamp(prog(t, END, DURATION)) : u;
    v = [-16 + 5 * e, 9, 110 - 4 * e, 0, 23, 0, 46];
  }
  if (coverStill) { look = 'ivory'; roof = true; v = [-2.75, 8, 111.7, 0, 24, 0, 46]; }

  // Light: golden, or grey for the empty years.
  if (grey) { scene.background = GREY; light.intensity = 1.5; light.color.set('#dfe4ea'); hemi.intensity = 0.7; hemi.color.set('#cdd5de'); scene.environmentIntensity = 0.4; }
  else { scene.background = SKYBG; light.intensity = 2.6; light.color.set(GOLD.key); hemi.intensity = 0.55; hemi.color.set(GOLD.hemi[0]); scene.environmentIntensity = 0.55; }
  scene.fog = new THREE.Fog(grey ? '#a9b0b8' : '#dcc9b0', 160, 700);
  around.clouds.forEach((c) => { c.material.color.set(grey ? '#c9ced4' : '#ffffff'); });

  station.roof(roof);
  chim.forEach((c, n) => { c.height(h[n]); c.look(look === 'crumble' && n === SW && i >= 4 ? 'concrete' : look === 'crumble' && n !== SW && i === 5 && k >= 1 ? 'concrete' : look, paint); c.glass(n === NW ? glassQ : 0); });
  shaft.visible = shaft2.visible = glassQ > 0.05;

  crane.visible = craneOn; crane.scale.set(1, Math.max(0.01, craneUp), 1);
  piece.visible = !!pieceAt; slings.visible = !!pieceAt;
  if (pieceAt) {
    piece.position.copy(pieceAt); const hookAt = pieceAt.clone().add(V(0, CH_H / RINGS + 1.1, 0)); crane.reach(hookAt.clone().sub(V(0, 0.6, 0)));
    const top = pieceAt.y + CH_H / RINGS, rr = chimneyR(CH_H) - 0.05, sp = slings.geometry.attributes.position;
    for (let n = 0; n < 4; n++) { const a = (n / 4) * Math.PI * 2 + 0.4; sp.setXYZ(n * 2, hookAt.x, hookAt.y - 0.22, hookAt.z); sp.setXYZ(n * 2 + 1, pieceAt.x + Math.cos(a) * rr, top, pieceAt.z + Math.sin(a) * rr); }
    sp.needsUpdate = true;
  }
  else if (craneOn) crane.reach(SWC.clone().add(V(0, CH_H * Math.max(0.3, h[SW]) + 3, 0)));

  platform.visible = plat >= 0;
  if (plat >= 0) platform.position.copy(SWC).add(V(0, CH_H * plat, 0));

  // Workers: on the platform while it is up; walking in through the site while the crane goes up.
  workers.forEach((p, n) => {
    p.visible = plat >= 0; if (!p.visible) return; p.still();
    const a = 0.9 + n * (TAU4) , r = chimneyR(CH_H * plat) + 0.55;
    p.position.set(SWC.x + Math.cos(a) * r, SWC.y + CH_H * plat + 0.06, SWC.z + Math.sin(a) * r);
    p.lookAt(SWC.x, p.position.y, SWC.z);
  });
  barrow.visible = pour >= 0 || push >= 0; barrow2.visible = false;
  if (pour >= 0 || push >= 0) {
    const top = SWC.y + CH_H * plat;
    if (pour >= 0) {
      // A worker tips a full barrow into the steel ring; the concrete slides out.
      const a = 0.9, r = chimneyR(CH_H * plat) + 0.55, w = workers[0];
      barrow.position.set(SWC.x + Math.cos(a) * (r - 0.05), top + 0.06, SWC.z + Math.sin(a) * (r - 0.05)); barrow.lookAt(SWC.x, barrow.position.y, SWC.z);
      const tip = smooth(clamp(prog(pour, 0.15, 0.6))); barrow.rotateX(0.75 * tip); barrow.position.y += 0.12 * tip;
      barrow.fill.scale.setScalar(Math.max(0.01, 1 - smooth(clamp(prog(pour, 0.5, 0.95)))));
      barrow.updateMatrixWorld(true);
      const lip = barrow.localToWorld(V(0, 0.4, 0.42)), into = V(SWC.x + Math.cos(a) * (chimneyR(CH_H * plat) - 0.12), top - 0.02, SWC.z + Math.sin(a) * (chimneyR(CH_H * plat) - 0.12));
      const flowQ = clamp(prog(pour, 0.4, 0.95)); stream.visible = flowQ > 0 && flowQ < 1;
      if (stream.visible) { stream.position.copy(lip); const d = into.clone().sub(lip); stream.scale.set(1, d.length(), 1); stream.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); }
      w.position.set(SWC.x + Math.cos(a) * (r + 0.45), top + 0.06, SWC.z + Math.sin(a) * (r + 0.45)); w.lookAt(SWC.x, w.position.y, SWC.z); w.push();
    } else {
      const a = 0.9 + 1.0 * push + 0.5, r = chimneyR(CH_H * plat) + 0.75, w = workers[1];
      barrow.fill.scale.setScalar(1);
      barrow.position.set(SWC.x + Math.cos(a) * r, top + 0.06, SWC.z + Math.sin(a) * r); barrow.rotation.set(0, -a + Math.PI, 0);
      const b = a - 0.32; w.position.set(SWC.x + Math.cos(b) * r, top + 0.06, SWC.z + Math.sin(b) * r); w.rotation.set(0, -b + Math.PI, 0); w.walk(t, 0.4); w.push();
    }
  }
  if (pour < 0) stream.visible = false;
  wet.visible = i === 4 && plat >= 0;
  if (wet.visible) { const rr = chimneyR(CH_H * plat); wet.scale.set(rr - 0.03, 1, rr - 0.03); wet.geometry.parameters; wet.position.set(SWC.x, SWC.y + CH_H * plat + 0.005, SWC.z); }
  walkers.forEach((p, n) => {
    p.visible = walk > 0; if (!p.visible) return;
    const z = 26.5 - (walk * 7 + n * 1.2); p.still(); p.position.set(18.3 + (n % 3) * 0.7 - (n % 2) * 0.3, 0, z); p.rotation.y = Math.PI; p.walk(t + n, 0.5);
  });

  // Bits of concrete falling from the crumbling chimney.
  bits.forEach((m, n) => {
    const s = debris - (n % 6) * 0.3 - Math.floor(n / 6) * 0.15; m.visible = debris >= 0 && s > 0 && s < 1.6; if (!m.visible) return;
    const y0 = SWC.y + 4 + (n * 1.7) % 7, a = n * 2.1; m.position.set(SWC.x + Math.cos(a) * 1.3 + Math.cos(a) * 0.6 * s, y0 - 4.9 * s * s, SWC.z + Math.sin(a) * 1.3 + Math.sin(a) * 0.6 * s); m.rotation.set(s * 5, s * 3, 0);
  });

  showField(fieldQ);

  lift.visible = liftY >= 0;
  if (liftY >= 0) { lift.position.set(NWC.x, liftY, NWC.z); riders.forEach((p, n) => { p.still(); if (wave && n !== 1) p.wave(t + n); }); }

  frameLight(centre, half);
  aim(v, t);

  headline.style.opacity = coverStill || (i === 0 && k === 0) ? '1' : '0';
  chipShow(...(coverStill ? ['', 0] : ch));
  if (calendar && !coverStill) { cal.style.opacity = '1'; cal.style.transform = `scale(${Math.max(0.01, calendar.q)})`; calTop.textContent = calendar.top; calYear.textContent = calendar.year; } else cal.style.opacity = '0';
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}
const TAU4 = Math.PI / 2;

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'whimsy', seed: 1933, level: 0.24, warm: true, scenes: [{ start: 0, end: at(3), kind: 'hero' }, { start: at(3), end: at(6), kind: 'device' }, { start: at(6), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length, cover: 0.4 },
});
