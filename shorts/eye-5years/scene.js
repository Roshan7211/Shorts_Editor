/*
 * "The London Eye was only allowed five years": the wheel built for the millennium had permission to stand for five
 * years and then had to come down; people queued in their thousands every day; it got more time, then more, and in
 * the end the council said it could stay for good. Suspense story (Roshan, 15 Nov 2026), no dates; one set; sunny;
 * no bloom, no depth-of-field blur, no haze.
 *
 * Lines: 0 low under the turning wheel     1 balloons going up for the millennium; the wheel over the Thames
 *   2 the planning notice on a lamp post: 5 YEARS ONLY     3 the sun races round: the clock ticking
 *   4 the queue grows: ten, then hundreds     5 riders in the capsules     6 wide, busy     7 EXTENDED, EXTENDED
 *   8 PERMANENT     9 high over the river     10 the question, the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky, tex } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { HINGE, R, YAW, buildEye, buildPlatform } from './world.js';
import { buildTower, buildWestminster } from './westminster.js';
import { buildCrowd } from './crowd-q.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.22, pauses: { 0: 0.3, 2: 0.3, 3: 0.2, 4: 0.2, 6: 0.3, 7: 0.25, 8: 0.4 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.4) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 46, tint: '#eef3fa', backdrop: ['#4f8fdf', '#8dbcef'], envIntensity: 0.8,
  hemi: ['#fff6e8', '#5a6a3a', 0.2], key: { color: '#fff1da', intensity: 3.4, position: [-25, 45, -30] }, shadow: 60,
  lens: null, bloom: null, ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.01, vignette: 0.2, aberration: 0, warmth: 0.08, saturation: 1.42, contrast: 1.22 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.6;
scene.add(light.target);
// Clear and sunny; the sun high over the north bank, so the wheel's river face is lit.
const sky = makeSky(renderer, { elevation: 50, azimuth: 205, turbidity: 0.8, rayleigh: 2.6, mie: 0.0008, cover: 0.2, cloudTint: '#ffffff', seed: 9 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.26;
scene.fog = new THREE.Fog('#7fa6d6', 1200, 3200);
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.04;
camera.far = 3000;

/* ---------------------------------------------------------------- the world --- */

const westminster = buildWestminster(); scene.add(westminster);
const tower = buildTower(); scene.add(tower);
const eye = buildEye(); scene.add(eye); eye.lift(1);
const platform = buildPlatform(); scene.add(platform); platform.rope.visible = false;
// The South Bank's promenade: pale paving along the river wall, from the wheel west.
const paving = new THREE.Mesh(new THREE.PlaneGeometry(140, 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(512, 64, (c, w, h) => { c.fillStyle = '#b4a890'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(120,110,95,.45)'; c.lineWidth = 2; for (let x = 0; x < w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); }, { repeat: [14, 1] }) }));
paving.position.set(-20, -0.06, 126.5); paving.receiveShadow = true; scene.add(paving);

// Riders in the capsules, shown once people start coming.
const riderMats = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
const skinMat = new THREE.MeshStandardMaterial({ color: '#e8b48f', roughness: 0.6 });
const riders = [];
eye.pods.forEach((pod, k) => {
  const g = new THREE.Group(); pod.add(g); riders.push(g);
  for (let j = 0; j < 4; j++) {
    const x = -0.9 + j * 0.6;
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.16, 4, 10), riderMats[(k + j) % riderMats.length]); body.position.set(x, -0.42, (j % 2 ? 0.2 : -0.2)); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.085, 12, 10), skinMat); head.position.set(x, -0.17, (j % 2 ? 0.2 : -0.2)); g.add(head);
  }
});

// Balloons going up from the promenade for the millennium.
const BALLOONS = 60;
const balloonGeo = new THREE.SphereGeometry(0.42, 16, 12); balloonGeo.scale(1, 1.18, 1);
const balloons = new THREE.InstancedMesh(balloonGeo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.35, clearcoat: 0.3 }), BALLOONS);
balloons.frustumCulled = false; balloons.castShadow = true; scene.add(balloons);
const BCOL = ['#e63946', '#ffd23a', '#2a9d8f', '#457b9d', '#ff7aa2', '#8d5bd6', '#ff9f1c', '#3fbf6f'];
const BSEED = Array.from({ length: BALLOONS }, (_, k) => ({ x: 20 + ((k * 37) % 40), z: 122 + ((k * 13) % 9), d: ((k * 0.618) % 1) * 1.6, sp: 2.2 + ((k * 0.37) % 1) * 1.6, w: k * 1.7 }));
BSEED.forEach((b, k) => balloons.setColorAt(k, new THREE.Color(BCOL[k % BCOL.length])));

// The lamp post with the council's notice taped to it, by the foot of the wheel.
const LAMP = V(34, 0, 126.2);
const lampPost = new THREE.Group(); lampPost.position.copy(LAMP); scene.add(lampPost);
{
  const black = new THREE.MeshPhysicalMaterial({ color: '#1f2a26', roughness: 0.4, metalness: 0.5 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 2.6, 14), black); pole.position.y = 1.3; pole.castShadow = true; lampPost.add(pole);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.28, 12), new THREE.MeshStandardMaterial({ color: '#efe6c8', roughness: 0.4 })); lantern.position.y = 2.72; lampPost.add(lantern);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.14, 12), black); cap.position.y = 2.93; lampPost.add(cap);
}
/** The notice, as it reads after `stamps` stamps (0 none, 1-2 EXTENDED, 3 also PERMANENT). */
function noticeTexture(stamps) {
  return tex(512, 700, (c, w, h) => {
    c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1d3557'; c.fillRect(0, 0, w, 96);
    c.fillStyle = '#ffffff'; c.font = '800 40px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('PLANNING NOTICE', w / 2, 62);
    c.fillStyle = '#16131f'; c.font = '700 34px Arial, sans-serif';
    c.fillText('THE WHEEL MAY', w / 2, 170); c.fillText('STAND FOR', w / 2, 214);
    c.fillStyle = '#d8261a'; c.font = '900 96px Arial Black, Arial, sans-serif'; c.fillText('5 YEARS', w / 2, 326);
    c.font = '900 52px Arial Black, Arial, sans-serif'; c.fillText('ONLY', w / 2, 392);
    c.fillStyle = 'rgba(40,40,40,.45)'; for (let y = 440; y < 560; y += 22) c.fillRect(60, y, w - 120 - (y % 44 ? 60 : 0), 6);
    const stamp = (text, colour, x, y, ang, size) => { c.save(); c.translate(x, y); c.rotate(ang); c.strokeStyle = colour; c.lineWidth = 9; c.fillStyle = colour; c.font = `900 ${size}px Arial Black, Arial, sans-serif`; const tw = c.measureText(text).width; c.strokeRect(-tw / 2 - 18, -size * 0.78, tw + 36, size * 1.12); c.fillText(text, 0, size * 0.18); c.restore(); };
    if (stamps >= 1) stamp('EXTENDED', 'rgba(30,90,200,.92)', 200, 455, -0.16, 46);
    if (stamps >= 2) stamp('EXTENDED', 'rgba(30,90,200,.92)', 310, 535, 0.1, 46);
    if (stamps >= 3) {
      // "5 YEARS ONLY" crossed out, and PERMANENT in its own space at the bottom.
      c.strokeStyle = 'rgba(20,150,60,.95)'; c.lineWidth = 14; c.beginPath(); c.moveTo(70, 300); c.lineTo(w - 70, 380); c.moveTo(70, 380); c.lineTo(w - 70, 300); c.stroke();
      stamp('PERMANENT', 'rgba(20,150,60,.97)', w / 2, 638, -0.06, 60);
    }
  });
}
const NOTICES = [0, 1, 2, 3].map(noticeTexture);
const notice = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.574), new THREE.MeshStandardMaterial({ map: NOTICES[0], roughness: 0.8, side: THREE.DoubleSide }));
// In front of the pole, not through it.
notice.position.set(0, 1.05, 0.13); notice.castShadow = true; lampPost.add(notice);
const tape = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.004), new THREE.MeshStandardMaterial({ color: '#e8e2c8', roughness: 0.6 })); tape.position.set(0, 1.33, 0.135); lampPost.add(tape);

// The queue: people walk up the promenade and line up in a snake towards the boarding platform.
const QN = 220;
const crowd = buildCrowd(QN, 1); scene.add(crowd);
const PLAT = platform.at.clone();
/** Spot n in the queue: two lanes of a snake running west along the promenade from the platform. */
function queueSpot(n) {
  const perRow = 70, row = Math.floor(n / perRow), k = n % perRow;
  const x = row % 2 === 0 ? PLAT.x - 2.2 - k * 0.42 : PLAT.x - 2.2 - (perRow - 1 - k) * 0.42;
  return V(x, -0.05, 127.4 + row * 0.55);
}

/* --------------------------------------------------------------- the events --- */

const T = {
  balloons: at(1) - 0.2, notice: at(2, 1), ticking: at(3), queue0: at(4, 1), ten: at(4, 1) + 1.0, all: at(4, 3) + 1.4,
  riders: at(4, 2), stamp1: at(7) + 0.5, stamp2: at(7, 1) + 0.5, stamp3: at(8) + 1.4,
};
const joinAt = (n) => (n < 10 ? lerp(T.queue0, T.ten, n / 10) : lerp(T.ten, T.all, (n - 10) / (QN - 10)));
const spin = (t) => t * 0.045 + 0.3;   // the wheel turns slowly all the time

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 46) => [V(px, py, pz), V(lx, ly, lz), fov];
const HUB = V(HINGE.x, HINGE.y + R, HINGE.z);
const FRONT = V(-Math.sin(YAW), 0, -Math.cos(YAW));
const NOTE = () => lampPost.localToWorld(notice.position.clone());
/** The capsule on the lower river-side quarter of the wheel right now (riders seen against the sky, not the white rim). */
const lowPod = () => { let best = 0, bd = 1e9; eye.pods.forEach((_, j) => { const p = eye.podAt(j), d = Math.abs(p.y - (HUB.y - 12)) + (p.x < HUB.x ? 0 : 30); if (d < bd) { bd = d; best = j; } }); return best; };
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  const N = NOTE();
  switch (`${i},${k}`) {
    case '0,0': return P(8 + 6 * u, 2.5, 152, HUB.x, 23, HUB.z, 54);
    case '1,0': return P(52, 28, 196 - 6 * u, 25, 16, 60, 48);
    case '1,1': return P(14 + 3 * u, 9.5, 141, 34, 12, 124, 52);   // west of the A-frame legs, so nothing crosses the lens
    case '1,2': return P(22 + 4 * u, 16, 172, 36, 14, 92, 48);   // from the bank side, over the wheel to the river and Westminster: no crossing the wheel
    case '2,0': return P(36.5, 2.6, 132, LAMP.x, 1.3, LAMP.z, 48);
    case '2,1': case '2,2': return P(N.x + 0.25, N.y + 0.12, N.z + 1.75 - 0.2 * u, N.x, N.y, N.z, 40);
    case '3,0': return P(70 + 10 * u, 34, 175, HUB.x, 18, HUB.z, 48);
    case '4,0': return P(16, 5, 140, 30, 1, 127, 50);
    case '4,1': case '4,2': return P(14 - 4 * u, 6 + 4 * u, 141 + 3 * u, 24, 0.5, 127.5, 50);
    case '4,3': return P(6, 16, 150, 18, 0, 127.5, 50);
    case '5,0': case '5,1': return P(PLAT.x - 9.5 + 1.2 * u, 1.5, PLAT.z + 6.5, HINGE.x - 1, 2.6, HINGE.z - 1.5, 44);   // eye level at the boarding platform, capsules gliding past
    case '6,0': return P(-12, 14, 168, HUB.x, 14, HUB.z, 48);
    case '7,0': case '7,1': return P(N.x + 0.22, N.y + 0.1, N.z + 1.6, N.x, N.y, N.z, 40);
    case '8,0': return P(N.x + 0.3, N.y + 0.15, N.z + 1.9, N.x, N.y, N.z, 42);
    case '8,1': return P(N.x + 0.25, N.y + 0.12, N.z + 1.75, N.x, N.y, N.z, 40);   // hold on the notice for PERMANENT
    case '9,0': case '9,1': return P(62 - 8 * u, 50, 222, HUB.x - 10, 14, HUB.z - 30, 48);   // high behind the wheel: the wheel, the queue, the river and Westminster
    default: { const e = clamp(prog(t, a, DURATION)); return P(72 - 4 * e, 9, 180, HUB.x - 4, 22, HUB.z, 50); }
  }
}
const W_OF = { '1,0': 1.5, '1,1': 1.4, '1,2': 1.5, '2,0': 1.4, '2,1': 1.0, '3,0': 1.4, '4,0': 1.4, '4,1': 1.2, '4,3': 1.2, '5,0': 1.4, '6,0': 1.5, '7,0': 1.4, '8,0': 0.8, '9,0': 1.6, '10,0': 1.4 };
// Long moves near the wheel lift up and out of its way.
const AROUND = { '1,1': V(0, 12, 20), '2,0': V(0, 6, 10), '4,0': V(0, 15, 25), '5,0': V(0, 6, -10), '6,0': V(0, 10, 20), '7,0': V(0, 15, 25) };   // the last move swings east round the wheel, not through it
/** Which shot t is in: clean cuts into the capsule shot and into "This really happened". */
const cutAt = (tt) => (tt >= at(5) - 1e-6 ? 1 : 0) + (tt >= at(9) - 1e-6 ? 1 : 0);
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => W_OF[keyOf(m)] ?? 0.9;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  // A clean cut into "This really happened" (a move there would pass through the wheel).
  const cut = (m) => cutAt(BEATS[m].a), same = (m1, m2) => cut(m1) === cut(m2);
  const w = next > n && same(n, next) ? smooth(clamp(prog(t, BEATS[next].a - 0.55 * W(next), BEATS[next].a + 0.45 * W(next)))) : 0;
  const w0 = n > 0 && same(prev, n) ? smooth(clamp(prog(t, BEATS[n].a - 0.55 * W(n), BEATS[n].a + 0.45 * W(n)))) : 1;
  let [p, l, f] = pose(t, n);
  if (w0 < 1) { const [pp, lp, fp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); f = lerp(fp, f, w0); }
  if (w > 0) { const [pn, ln, fn] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); f = lerp(f, fn, w); }
  if (w > 0 && AROUND[keyOf(next)]) p = p.clone().addScaledVector(AROUND[keyOf(next)], Math.sin(Math.PI * w));
  if (w0 < 1 && AROUND[keyOf(n)]) p = p.clone().addScaledVector(AROUND[keyOf(n)], Math.sin(Math.PI * w0));
  return [p, l, f];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);
function smoothCamera(t) {
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = clamp(t + d, 0, DURATION - 1e-4); if (cutAt(tt) !== cutAt(t)) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  return [p.multiplyScalar(1 / sum), l.multiplyScalar(1 / sum), f / sum];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  say(0.02, 'whoosh', 0.05, { pitch: 0.7 });
  for (let k = 0; k < 8; k++) say(T.balloons + 0.1 + k * 0.22, 'pop', 0.035, { pitch: 1 + (k % 4) * 0.1 });
  say(at(1, 2) + 0.1, 'whoosh', 0.04);
  say(at(2) + 0.2, 'whoosh', 0.04); say(T.notice + 0.2, 'rustle', 0.05);
  for (let k = 0; k < 8; k++) say(T.ticking + 0.1 + k * 0.25, 'tick', 0.05, { pitch: 1.2 });
  for (let k = 0; k < 20; k++) say(T.queue0 + k * ((T.all - T.queue0) / 20), 'tick', 0.02 + 0.0015 * k, { pitch: 0.55 + (k % 3) * 0.05 });
  say(at(4, 3) + 0.2, 'pop', 0.05, { pitch: 1.2 });
  say(at(5) + 0.1, 'whoosh', 0.04); say(at(5, 1) + 0.3, 'chime', 0.035, { pitch: 1047 });
  say(at(6) + 0.1, 'whoosh', 0.04);
  say(T.stamp1, 'thud', 0.1, { pitch: 0.8 }); say(T.stamp1 + 0.02, 'slap', 0.05);
  say(T.stamp2, 'thud', 0.1, { pitch: 0.85 }); say(T.stamp2 + 0.02, 'slap', 0.05);
  say(T.stamp3, 'thud', 0.12, { pitch: 0.7 }); say(T.stamp3 + 0.02, 'slap', 0.06); say(T.stamp3 + 0.25, 'chime', 0.05, { pitch: 1568 });
  say(at(9) + 0.1, 'whoosh', 0.05, { pitch: 0.7 });
  say(at(10) + 0.1, 'whoosh', 0.03);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '100px', right: '100px', top: '260px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '80px', lineHeight: '1.02', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This wheel was only<br>allowed <span style="color:#ffd23a">5 years</span> 😳`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '26px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.86)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const ask = el({ left: '0', right: '0', top: '1300px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff' }, over, '<span style="display:inline-block;padding:14px 30px;border-radius:26px;background:rgba(22,26,36,.86)">Would you have kept it? 👇</span>');
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

const COVER = 1.3;
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3();
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];
  westminster.flow(t);
  if (tower.set) tower.set(10, 10);
  eye.turn(spin(t));
  riders.forEach((r) => { r.visible = !coverStill && t > T.riders; });


  // The notice's stamps.
  const stamps = coverStill ? 0 : t > T.stamp3 ? 3 : t > T.stamp2 ? 2 : t > T.stamp1 ? 1 : 0;
  if (notice.material.map !== NOTICES[stamps]) { notice.material.map = NOTICES[stamps]; notice.material.needsUpdate = true; }
  // A stamp lands with a little shake.
  const slam = [T.stamp1, T.stamp2, T.stamp3].reduce((m, s) => Math.max(m, t > s && t < s + 0.25 ? 1 - (t - s) / 0.25 : 0), 0);
  notice.position.x = Math.sin(t * 90) * 0.006 * slam;

  // The queue: people walk in from the west along the promenade and take their places.
  for (let j = 0; j < QN; j++) {
    const joined = joinAt(j), spot = queueSpot(j), from = V(spot.x - 25 - (j % 7) * 3, -0.05, spot.z + 1.5), walkT = 6;
    if (coverStill || t < joined - walkT) { crowd.pose(j, { at: spot, hide: true }); continue; }
    if (t < joined) { const q = (t - (joined - walkT)) / walkT, pos = from.clone().lerp(spot, q), dir = spot.clone().sub(from); crowd.pose(j, { at: pos, yaw: Math.atan2(dir.x, dir.z), walk: t * 8 + j, stride: 1 }); }
    else crowd.pose(j, { at: spot, yaw: Math.PI / 2 + Math.sin(j) * 0.2, lean: 0, reach: 0 });
  }
  crowd.commit();

  // The camera.
  const [p, l, f] = coverStill ? [V(30, 1.3, 134), V(HUB.x, 20, HUB.z), 58] : smoothCamera(t);
  // Never inside the wheel's rim: push out of its plane if a move would cross it.
  camera.position.copy(p); camera.lookAt(l);
  // Balloons: released from the promenade, drifting up and away.
  BSEED.forEach((b, j) => {
    const age = t - T.balloons - b.d, show = !coverStill && age > 0 && age < 9;
    p4.set(b.x + Math.sin(age * 0.8 + b.w) * 1.2 + age * 1.5, 1.5 + age * b.sp, b.z - age * 0.6);
    const near = p4.distanceTo(camera.position) < 4;   // never right against the lens
    m4.compose(p4, q4, s4.setScalar(show && !near ? 1 : 0)); balloons.setMatrixAt(j, m4);
  });
  balloons.instanceMatrix.needsUpdate = true;
  camera.fov = f; const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.01, 0.05, 1); camera.far = 3000; camera.updateProjectionMatrix();

  // Time racing for "the clock started ticking": the sun swings round and the shadows sweep.
  const race = coverStill ? 0 : ease(t, T.ticking - 0.2, T.ticking + 0.4) * (1 - ease(t, at(4) - 0.4, at(4) + 0.2));
  const sun = SUN.clone().applyAxisAngle(V(0, 1, 0), race * Math.sin((t - T.ticking) * 2.4) * 0.9);
  const half = clamp(dist * 0.8, 4, 120);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(sun, Math.max(80, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: half * 6 + 200 }); sc.updateProjectionMatrix(); }

  // Words.
  headline.style.opacity = String(coverStill ? 1 : 1 - ease(t, 2.3, 2.6));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 0) ch = ['🎆 for the millennium', pop(t, a + 0.3)];
    else if (i === 2 && k === 2) ch = ['⏳ then it comes down', pop(t, a + 0.2)];
    else if (i === 3) { const yr = 1 + Math.min(4, Math.floor(clamp(prog(t, T.ticking, at(4) - 0.2)) * 5)); ch = [`⏳ year ${yr} of 5`, pop(t, a + 0.1) * 0.15 + 0.85]; }
    else if (i === 4 && k >= 1) ch = [k >= 2 ? '👥 thousands a day' : '👥 queuing…', k >= 2 ? pop(t, at(4, 2) + 0.05) : pop(t, a + 0.2)];
    else if (i === 6) ch = ['🤷 take it down?', pop(t, a + 0.4)];
    else if (i === 8 && t > T.stamp3) ch = ['✅ here for good', pop(t, T.stamp3 + 0.1)];
    else if (i === 9 && k === 0) ch = ['✅ true story', pop(t, a + 0.2)];
  }
  chipShow(...ch);
  const endQ = coverStill ? 0 : ease(t, END - 0.2, END + 0.3);
  ask.style.opacity = String(endQ);
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: tt, line })),
  music: { mood: 'whimsy', seed: 2005, level: 0.26, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(4), kind: 'device' }, { start: at(4), end: at(7), kind: 'reveal' }, { start: at(7), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), cover: COVER },
});
