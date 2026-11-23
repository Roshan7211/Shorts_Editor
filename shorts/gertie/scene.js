/*
 * "Galloping Gertie": the long new bridge whose road rolled in waves whenever the wind blew; people queued to ride it;
 * four months after it opened, a steady wind made it twist, and the middle tore apart and fell into the water.
 * A suspense story (Roshan, 13 Nov 2026), no years; one set, one continuous camera; sunny and windy; no bloom.
 *
 * Lines: 0 on the deck as it rolls     1 the whole bridge from the air; along the deck     2 low along the span:
 *   waves     3 up the tower: the nickname     4 cars riding the waves; the queue at the shore; close on one car
 *   5 the wind rises: streaks, whitecaps     6 end-on as the twist starts; closer; higher     7 the stopped car and its
 *   driver walking off; the middle tears away and falls     8 the gap between the towers     9 the film camera on the
 *   shore; the "footage" (sepia) of the twist     10 the question, the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildFarmer } from './person.js';
import { BR, SEGS, SHORE, buildCable, buildCar, buildDeck, buildFilmCamera, buildLand, buildTowers, cableY } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.22, pauses: { 1: 0.2, 4: 0.25, 5: 0.3, 6: 0.35, 7: 0.5, 8: 0.3 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.4) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);
const endOf = (i, k = 0) => { const n = BEATS.findIndex((b) => b.i === i && b.k === k); return BEATS[n].b; };

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 46, tint: '#e8eef6', backdrop: ['#6d9fd8', '#e8d6b6'], envIntensity: 1.0,
  hemi: ['#eef4ff', '#5a6a58', 0.45], key: { color: '#fff4e2', intensity: 3.0, position: [30, 40, 40] }, shadow: 60,
  lens: null, bloom: null, ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.18, aberration: 0, warmth: 0.02, saturation: 1.12, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.84;
const filmPass = composer.passes[composer.passes.length - 1];
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 42, azimuth: 160, turbidity: 1.0, rayleigh: 2.4, mie: 0.0012, cover: 0.24, cloudTint: '#ffffff', seed: 33 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.65;
scene.fog = new THREE.Fog('#8fb0d8', 2500, 12000);   // only the far hills soften; no white haze
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.05;

/* ---------------------------------------------------------------- the world --- */

const land = buildLand(); scene.add(land);
scene.add(buildTowers());
const deck = buildDeck(); scene.add(deck);
const CABLE_N = SEGS + 2 * 40;
const cables = [-1, 1].map(() => { const c = buildCable(CABLE_N); scene.add(c); return c; });
const HANGERS = SEGS / 2;
const hangers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 5), new THREE.MeshStandardMaterial({ color: '#3c4a44', metalness: 0.4, roughness: 0.5 }), HANGERS * 2);
hangers.frustumCulled = false; hangers.castShadow = true; scene.add(hangers);
const filmCam = buildFilmCamera(); scene.add(filmCam);
// On the beach below the west end, looking out at the span.
const FILM_AT = V(-SHORE + 10, 0, 55);
{
  // Stand it on the rendered ground (the terrain mesh is coarser than groundY near the shore), read by a ray from above.
  land.updateMatrixWorld(true);
  const hit = new THREE.Raycaster(V(FILM_AT.x, 600, FILM_AT.z), V(0, -1, 0)).intersectObject(land, true).find((h) => h.object !== land.water && h.object.type === 'Mesh' && !h.object.isInstancedMesh);
  FILM_AT.y = hit ? hit.point.y : land.groundY(FILM_AT.x, FILM_AT.z);
}
filmCam.position.copy(FILM_AT); filmCam.rotation.y = Math.atan2(-(0 - FILM_AT.z), 0 - FILM_AT.x) * 0 + Math.atan2(FILM_AT.z, -FILM_AT.x) * -1;
filmCam.lookAt(V(-220, FILM_AT.y, 0)); filmCam.rotateY(-Math.PI / 2);   // its lens (+x) towards the span
filmCam.visible = false;   // the footage is seen from its spot; the prop itself isn't shown

// Wind streaks: long thin white strokes blowing across the strait.
const STREAKS = 160;
const streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 14), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, fog: false }), STREAKS);
streaks.frustumCulled = false; scene.add(streaks);
// Splashes where the pieces hit the water.
const SPL = 900, splGeo = new THREE.BufferGeometry(); splGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPL * 3), 3));
const splash = new THREE.Points(splGeo, new THREE.PointsMaterial({ color: '#f4fbff', size: 1.6, transparent: true, opacity: 0.9, depthWrite: false })); splash.frustumCulled = false; scene.add(splash);

// Cars: some cross both ways; a queue at the west end; one that stops in the middle.
const COLOURS = ['#1f1f22', '#7a1f24', '#2f4f3a', '#2a3f6a', '#c8b88a', '#5a3a2a', '#3a3a3e', '#8a2a2a'];
const cars = COLOURS.concat(COLOURS).map((c, k) => { const car = buildCar(c); car.scale.setScalar(1.3); scene.add(car); return car; });
const driver = buildFarmer({ cap: '#3a3a3e', shirt: '#6a5a4a', check: '#8a7a6a', trousers: '#2a2a2e' }); driver.scale.setScalar(1.05); scene.add(driver);

/* --------------------------------------------------------------- the motion --- */

const T = {
  waveBig: at(2), wind: at(5), twist0: at(6, 1) - 0.4, twistFull: at(6, 4) + 1.0,
  stop: at(6), walk0: at(7) - 1.2, walk1: at(7, 1) - 0.2,
  brk: at(7, 1) + 0.6, film: at(9, 1),
};
const G = 19.6;   // gravity, doubled so the fall reads on a phone
const BREAK = 0.74;   // the part of the main span (|s| < this) that falls
const segS = (j) => -1 + ((j + 0.5) * 2) / SEGS;
/** Wave and twist amplitudes at world time tw. */
function amps(tw) {
  const A = lerp(3.2, 7.0, ease(tw, T.waveBig - 0.5, T.waveBig + 1.5)) * (1 - ease(tw, T.twist0 - 1.5, T.twist0 + 0.5)) + 0.6;
  const Th = 0.7 * ease(tw, T.twist0, T.twistFull);
  return { A, Th };
}
/** The deck at main-span coordinate s (-1..1) and world time tw: [height offset, roll]. */
function deckAt(s, tw) {
  const { A, Th } = amps(tw), x = s * BR.half;
  const env = Math.sin((Math.PI * (s + 1)) / 2);
  const dy = A * env * Math.sin((2 * Math.PI * x) / 340 - tw * 2.4);
  const roll = Th * Math.sin(Math.PI * s) * Math.sin(tw * 1.55);
  return [dy, roll];
}
/** When segment j starts to fall (Infinity if it doesn't). */
const CHUNK = 14;   // segments per falling piece (~70 m)
const fallAt = (j) => { const c = Math.floor(j / CHUNK), cs = segS(c * CHUNK + CHUNK / 2); return Math.abs(cs) < BREAK ? T.brk + Math.abs(cs) * 1.6 : Infinity; };
/** The pose of deck segment j at tw: {pos, quat, gone}. */
const tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
function segPose(j, tw) {
  const s = segS(j), x = s * BR.half;
  const [dy, roll] = deckAt(s, Math.min(tw, T.brk));
  const s2 = Math.min(1, s + 2 / SEGS), [dy2] = deckAt(s2, Math.min(tw, T.brk)), pitch = Math.atan2(dy2 - dy, (s2 - s) * BR.half);
  const fa = fallAt(j);
  if (tw > fa) {
    // The span falls in long pieces that stay whole: every segment of a piece shares its drop and its slow tilt.
    const c = Math.floor(j / CHUNK), cs = segS(c * CHUNK + CHUNK / 2), cx = cs * BR.half, dt = tw - fa;
    const [cdy, croll] = deckAt(cs, T.brk);
    const qc = new THREE.Quaternion().setFromEuler(new THREE.Euler(croll + dt * 0.35 * (c % 2 ? 1 : -1), 0, dt * 0.12 * Math.sin(c * 1.7)));
    const off = V(x - cx, 0, 0).applyQuaternion(qc);
    const y = BR.deckY + cdy - 0.5 * G * dt * dt;
    return { pos: V(cx, y, Math.sin(c * 2.3) * dt * 2).add(off), quat: qc, gone: y < -12, falling: true, dt };
  }
  // Past the break, the stubs left on the towers droop.
  const droop = tw > T.brk ? ease(tw, T.brk, T.brk + 2) * (Math.abs(s) - BREAK < 0.08 ? (0.08 - (Math.abs(s) - BREAK)) * 120 : 0) : 0;
  tmpE.set(roll, 0, pitch);
  return { pos: V(x, BR.deckY + dy - droop, 0), quat: tmpQ.clone().setFromEuler(tmpE), gone: false };
}
/** The deck surface height and roll at any x (for cars and people). */
function surfaceAt(x, tw) {
  if (Math.abs(x) >= BR.half) return { y: BR.deckY + 0.25, roll: 0, pitch: 0 };
  const s = x / BR.half, [dy, roll] = deckAt(s, Math.min(tw, T.brk)), [dy2] = deckAt(s + 0.01, Math.min(tw, T.brk));
  return { y: BR.deckY + 0.25 + dy, roll, pitch: Math.atan2(dy2 - dy, 0.01 * BR.half) };
}

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 46) => [V(px, py, pz), V(lx, ly, lz), fov];
const STOP_X = -150;
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  switch (`${i},${k}`) {
    // From the water, looking up at the rolling deck: the bridge big in frame.
    case '0,0': return P(-70 + 15 * u, 26, 95, -10, 60, 0, 52);
    case '0,1': return P(-170, 64, 170, 0, 58, 0, 50);
    // Along the whole bridge from high above the west shore; then down onto the road.
    case '1,0': return P(-980 + 40 * u, 230, 330, 120, 55, 0, 46);
    case '1,1': return P(-380 + 30 * u, 66, 0, 100, 58, 0, 50);
    // Up on the west tower's shoulder, looking down the length of the rolling road.
    case '2,0': case '2,1': case '2,2': case '2,3': return P(-470, 82 + 3 * u, 30, 120, 55, 0, 48);
    case '3,0': case '3,1': return P(-530, 150, 95, -250, 62, 0, 48);
    case '4,0': { const c = cars[0].position; return P(c.x - 30, c.y + 9, c.z + 22, c.x + 8, c.y + 1, c.z, 48); }
    case '4,1': return P(-600, 74, 40, -690, 61, 0, 48);
    case '4,2': { const c = cars[15].position; return P(c.x - 13, c.y + 4.5, c.z + 13, c.x + 2, c.y + 1, c.z, 48); }   // the +z side, like the shots either side, so no move crosses the deck
    // The wind: low over the whitecaps, the bridge across the frame above.
    case '5,0': return P(-90, 26, 115, 0, 57, 0, 52);
    case '5,1': case '5,2': return P(40, 34, 95, -20, 60, 0, 52);
    // The twist: three-quarter view of the west half, where it twists most; then side-on; then higher.
    case '6,0': case '6,1': return P(-280, 72, 52, -200, 58, 0, 50);
    case '6,2': return P(-245, 63, 30, -213, 59, 0, 52);
    case '6,3': case '6,4': return P(-300 + 20 * u, 82, 85, -170, 56, 0, 50);
    case '7,0': { const d = driver.position; return P(d.x + 6, d.y + 3.2, d.z + 9, d.x - 1.5, d.y + 1, d.z, 46); }
    // The fall: from the water, close enough to see whole pieces drop.
    case '7,1': case '7,2': return P(-40, 30, 260, 0, 38, 0, 52);
    case '8,0': return P(-190 + 15 * u, 82, 250, -330, 58, 0, 50);
    case '9,0': return P(-150 + 10 * u, 78, 230, -390, 56, 0, 50);
    case '9,1': return P(FILM_AT.x + 0.8, FILM_AT.y + 1.6, FILM_AT.z, -200, 58, 0, 22);
    default: { const e = clamp(prog(t, a, DURATION)); return P(-230 - 15 * e, 66, 200 + 10 * e, -360, 56, 0, 50); }
  }
}
const W_OF = { '0,1': 1.4, '1,0': 1.6, '1,1': 1.6, '2,0': 1.4, '3,0': 1.3, '4,0': 1.5, '4,1': 1.4, '4,2': 1.2, '5,0': 1.6, '5,1': 1.4, '6,0': 1.5, '6,2': 1.2, '6,3': 1.2, '7,0': 1.4, '7,1': 1.4, '8,0': 1.5, '9,0': 1.6, '9,1': 0.6, '10,0': 1.0 };
const LATE_OF = {};
// '4,2' lifts up and over the west tower's top on the way down to the car.
const AROUND = { '1,1': V(0, 40, 0), '4,1': V(0, 30, 40), '4,2': V(0, 10, 25), '5,0': V(0, 10, 70), '6,0': V(0, 40, 80), '7,0': V(0, 30, 40) };
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => W_OF[keyOf(m)] ?? 0.9, LATE = (m) => LATE_OF[keyOf(m)] ?? 0;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  // Hard cuts: into the car ride (the move there would pass the tower), and in and out of the old footage.
  const sameShot = (m1, m2) => cutId(BEATS[m1].a + 0.01) === cutId(BEATS[m2].a + 0.01);
  const w = next > n && sameShot(n, next) ? smooth(clamp(prog(t, BEATS[next].a + LATE(next) - 0.55 * W(next), BEATS[next].a + LATE(next) + 0.45 * W(next)))) : 0;
  const w0 = n > 0 && sameShot(prev, n) ? smooth(clamp(prog(t, BEATS[n].a + LATE(n) - 0.55 * W(n), BEATS[n].a + LATE(n) + 0.45 * W(n)))) : 1;
  let [p, l, f] = pose(t, n);
  if (w0 < 1) { const [pp, lp, fp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); f = lerp(fp, f, w0); }
  if (w > 0) { const [pn, ln, fn] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); f = lerp(f, fn, w); }
  if (w > 0 && AROUND[keyOf(next)]) p = p.clone().addScaledVector(AROUND[keyOf(next)], Math.sin(Math.PI * w));
  if (w0 < 1 && AROUND[keyOf(n)]) p = p.clone().addScaledVector(AROUND[keyOf(n)], Math.sin(Math.PI * w0));
  return [p, l, f];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);
const inFilm = (t) => t >= at(9, 1) && t < endOf(9, 1);
/** Which continuous shot t is in: the camera never blends or averages across these cuts. */
const cutId = (t) => (t >= at(4, 2) ? 1 : 0) + (t >= at(9, 1) ? 1 : 0) + (t >= endOf(9, 1) ? 1 : 0);
function smoothCamera(t) {
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = clamp(t + d, 0, DURATION - 1e-4); if (cutId(tt) !== cutId(t)) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  return [p.multiplyScalar(1 / sum), l.multiplyScalar(1 / sum), f / sum];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  say(0.02, 'creak', 0.05, { pitch: 0.6 }); say(1.2, 'creak', 0.035, { pitch: 0.5 });
  say(at(1) + 0.1, 'whoosh', 0.05, { pitch: 0.7 });
  for (let k = 0; k < 4; k++) say(at(2) + 0.3 + k * 1.1, 'creak', 0.03, { pitch: 0.55 + k * 0.05 });
  say(at(3, 1) + 0.15, 'chime', 0.04, { pitch: 784 });
  say(at(4) + 0.2, 'roll', 0.035); say(at(4, 2) + 0.4, 'honk', 0.04, { pitch: 1.1 }); say(at(4, 2) + 0.75, 'honk', 0.03, { pitch: 1.25 });
  say(T.wind + 0.1, 'whoosh', 0.06, { pitch: 0.6 }); say(at(5, 1) + 0.1, 'whoosh', 0.04, { pitch: 0.7 }); say(E(5) + 0.15, 'whoosh', 0.05, { pitch: 0.55 });
  for (let k = 0; k < 7; k++) say(T.twist0 + 0.4 + k * 0.9, 'creak', 0.035 + k * 0.004, { pitch: 0.5 - k * 0.02 });
  say(at(7) + 0.2, 'chime', 0.035, { pitch: 659 });
  for (let k = 0; k < 4; k++) say(T.brk + k * 0.25, 'clack', 0.07, { pitch: 0.5 + k * 0.08 });
  say(T.brk + 0.1, 'scrape', 0.06, { pitch: 0.5 }); say(T.brk + 2.2, 'splash', 0.09); say(T.brk + 2.6, 'splash', 0.06, { pitch: 0.8 }); say(T.brk + 3.1, 'thud', 0.05, { pitch: 0.4 });
  say(at(8) + 0.2, 'whoosh', 0.04, { pitch: 0.6 });
  for (let k = 0; k < 12; k++) say(T.film + 0.05 + k * 0.17, 'tick', 0.025, { pitch: 1.6 });   // the projector's clatter
  say(at(10) + 0.1, 'whoosh', 0.03);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '100px', right: '100px', top: '260px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '86px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This bridge<br><span style="color:#ffd23a">danced</span> in the wind 😳`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '26px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.86)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const ask = el({ left: '0', right: '0', top: '1300px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff' }, over, '<span style="display:inline-block;padding:14px 30px;border-radius:26px;background:rgba(22,26,36,.86)">Would you have driven across? 👇</span>');
const follow = followButton(over, { top: 1440, font: FONT });
// The old-film frame: black bars with sprocket holes down both sides, shown during the "footage".
const filmFrame = el({ left: '0', top: '0', width: '1080px', height: '1920px', opacity: '0' });
for (const side of ['left', 'right']) {
  const bar = el({ [side]: '0', top: '0', width: '70px', height: '1920px', background: '#0b0b0b' }, filmFrame);
  for (let y = 30; y < 1920; y += 90) el({ left: '18px', top: `${y}px`, width: '34px', height: '46px', borderRadius: '6px', background: '#e8e0cc' }, bar);
}

/* ---------------------------------------------------------------- render --- */

const COVER = 1.3;
const m4 = new THREE.Matrix4(), s4 = new THREE.Vector3(), up = V(0, 1, 0);
const CAR_LANES = [2.6, -2.6];
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];
  const film = !coverStill && inFilm(t);
  // In the "footage" the world replays the twist; elsewhere it is now.
  const tw = film ? T.twist0 + 2 + ((t - T.film) % 3.6) : t;

  // Deck segments.
  for (let j = 0; j < SEGS; j++) {
    const sp = segPose(j, tw);
    m4.compose(sp.pos, sp.quat, s4.set(1, 1, 1));
    if (sp.gone) m4.makeScale(0, 0, 0);
    deck.slab.setMatrixAt(j, m4); deck.girder.setMatrixAt(j, m4); deck.rail.setMatrixAt(j, m4);
  }
  deck.slab.instanceMatrix.needsUpdate = deck.girder.instanceMatrix.needsUpdate = deck.rail.instanceMatrix.needsUpdate = true;

  // Cables: the curve plus the deck's motion under it (each cable on its side of the twist).
  cables.forEach((cab, ci) => {
    const z = ci ? 6 : -6;
    const pts = [];
    for (let q = 0; q <= CABLE_N; q++) {
      let x;
      if (q < 40) x = -SHORE + (q / 40) * BR.side; else if (q > 40 + SEGS) x = BR.half + ((q - 40 - SEGS) / 40) * BR.side; else x = -BR.half + ((q - 40) / SEGS) * 2 * BR.half;
      let y = cableY(x);
      if (Math.abs(x) < BR.half) { const s = x / BR.half, [dy, roll] = deckAt(s, Math.min(tw, T.brk)), fade = tw > T.brk ? 1 - ease(tw, T.brk, T.brk + 2) : 1; y += (dy * 0.75 - Math.sin(roll) * z * 0.8) * fade + (tw > T.brk ? ease(tw, T.brk, T.brk + 2) * 6 * Math.cos((Math.PI * s) / 2) : 0); }
      pts.push(V(x, y, z));
    }
    for (let q = 0; q < CABLE_N; q++) {
      const p0 = pts[q], p1 = pts[q + 1], mid = p0.clone().add(p1).multiplyScalar(0.5), dir = p1.clone().sub(p0), len = dir.length();
      m4.compose(mid, new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()), s4.set(1, len, 1)); cab.setMatrixAt(q, m4);
    }
    cab.instanceMatrix.needsUpdate = true;
    // Hangers from this cable down to the deck edge (dangling once their piece has gone).
    for (let h = 0; h < HANGERS; h++) {
      const j = h * 2 + 1, sp = segPose(j, tw), top = pts[40 + j].clone();
      const edge = sp.pos.clone().add(V(0, 0, z).applyQuaternion(sp.quat));
      const bottom = sp.falling ? top.clone().add(V(Math.sin(t * 2 + h) * 2, -10, 0)) : edge;
      const mid = top.clone().add(bottom).multiplyScalar(0.5), dir = top.clone().sub(bottom), len = Math.max(0.1, dir.length());
      m4.compose(mid, new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()), s4.set(1, len, 1)); hangers.setMatrixAt(ci * HANGERS + h, m4);
    }
  });
  hangers.instanceMatrix.needsUpdate = true;

  // Cars: crossing in both lanes until the wind rises; a queue at the west end; one stops in the middle.
  const rideX = -350 + Math.max(0, tw - (at(4, 2) - 1.5)) * 14, riding = tw > at(4, 2) - 1.5 && tw < at(5) + 1;
  cars.forEach((car, j) => {
    let x, z = CAR_LANES[j % 2], visible = true;
    if (j < 6) {   // crossing traffic, gone by the time the wind gets up
      const dir = j % 2 ? -1 : 1, speed = 13 + (j % 3) * 2, x0 = dir > 0 ? -SHORE - 40 - j * 70 : SHORE + 40 + j * 70;
      x = x0 + dir * speed * tw; visible = tw < T.wind + 2 && Math.abs(x) < SHORE + 300 && !(riding && Math.abs(x - rideX) < 60);   // no traffic around the ride car car.rotation.y = dir > 0 ? 0 : Math.PI;
    } else if (j < 14) {   // the queue at the west end, edging forward
      x = -650 - (j - 6) * 7.5 + Math.min(10, Math.max(0, tw - at(4, 1)) * 1.5); z = 2.6; car.rotation.y = 0; visible = tw > at(4) && tw < T.wind + 1;
    } else if (j === 14) {   // the one that stops in the middle, and falls with it
      x = Math.min(STOP_X, -SHORE + Math.max(0, tw - (T.stop - 13.6)) * 45); z = 2.6; car.rotation.y = 0; visible = tw > T.stop - 13.6;   // starts late, so it never passes through the ride shot
    } else if (j === 15) {   // the one the camera rides beside for "feel the road roll", just past the west tower
      x = -350 + Math.max(0, tw - (at(4, 2) - 1.5)) * 14; z = -2.6; car.rotation.y = 0; visible = tw > at(4, 2) - 1.5 && tw < at(5) + 1;
    } else { visible = false; x = 0; }
    car.visible = visible && !coverStill;
    if (!car.visible) return;
    const sf = surfaceAt(x, tw);
    car.position.set(x, sf.y - Math.sin(sf.roll) * z, z);   // a roll about x lowers +z by sin(roll)*z, as the deck segments do car.rotation.set(sf.roll, car.rotation.y, (car.rotation.y ? -1 : 1) * sf.pitch);
    if (j === 14) {
      const segJ = Math.round(((STOP_X / BR.half + 1) * SEGS) / 2 - 0.5), sp = segPose(segJ, tw);
      if (sp.falling) { car.position.copy(sp.pos).add(V(0, 0.3, z).applyQuaternion(sp.quat)); car.quaternion.copy(sp.quat); car.visible = !sp.gone; }
    }
  });
  // The driver: gets out and walks back towards the tower before the middle goes.
  {
    driver.rest(); const q = clamp(prog(tw, T.walk0, T.walk1));
    // Seen hurrying away from his car while the line is said; out of the picture before the middle goes.
    driver.visible = !coverStill && !film && tw > T.walk0 - 0.2 && tw < T.brk - 0.1;
    const x = lerp(STOP_X - 3, STOP_X - 22, q), sf = surfaceAt(x, tw);
    driver.position.set(x, sf.y - 0.25 - Math.sin(sf.roll) * 4.2, 4.2); driver.rotation.set(sf.roll * 0.6, -Math.PI / 2, 0);
    if (q > 0 && q < 1) driver.walk(tw, 0.5); driver.face('oh');
  }

  // Wind: streaks across the strait and faster ripples once it blows harder.
  const windQ = ease(tw, T.wind - 0.3, T.wind + 1.2);
  streaks.material.opacity = 0.32 * windQ; streaks.visible = windQ > 0.01 && !coverStill;
  for (let s = 0; s < STREAKS; s++) {
    const z = ((((tw * 46 + s * 37) % 900) + 900) % 900) - 450, x = -600 + ((s * 97) % 1200), y = 20 + ((s * 53) % 90);
    m4.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s4.set(1, 1, 1)); streaks.setMatrixAt(s, m4);
  }
  streaks.instanceMatrix.needsUpdate = true;
  land.water.material.normalMap.offset.set(tw * (0.002 + 0.006 * windQ), tw * (0.001 + 0.012 * windQ));
  land.water.material.normalScale.setScalar(0.16 + 0.2 * windQ);

  // Splashes where the falling pieces reach the water.
  {
    const pos = splGeo.attributes.position; let any = false;
    for (let q = 0; q < SPL; q++) {
      const j = Math.floor((q / SPL) * SEGS), fa = fallAt(j);
      if (!isFinite(fa)) { pos.setXYZ(q, 0, -100, 0); continue; }
      const hitT = fa + Math.sqrt((2 * BR.deckY) / G), age = tw - hitT;
      if (age < 0 || age > 2.2) { pos.setXYZ(q, 0, -100, 0); continue; }
      any = true; const a = q * 2.39996, r = ((q * 0.618) % 1) * 9 * age, up2 = (8 + ((q * 0.37) % 1) * 22) * age - 0.5 * 9.8 * age * age;
      pos.setXYZ(q, segS(j) * BR.half + Math.cos(a) * r, Math.max(0, up2), Math.sin(a) * r);
    }
    pos.needsUpdate = true; splash.visible = any && !coverStill;
  }

  // The camera.
  const [p, l, f] = coverStill ? [V(-95, 68, 46), V(-10, 61, 0), 48] : smoothCamera(t);
  // Keep the camera out of the ground and water, except at the film camera, whose spot is read from the real terrain.
  if (!film) p.y = Math.max(p.y, land.groundY(p.x, p.z) + 1.5, 4);
  camera.position.copy(p); camera.lookAt(l);
  camera.fov = f; const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.01, 0.2, 2); camera.far = 14000; camera.updateProjectionMatrix();
  // No depth of field: everything sharp, nothing hazy.
  const half = clamp(dist * 0.8, 30, 900);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(SUN, Math.max(400, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.5) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 6 + 1200 }); sc.updateProjectionMatrix(); }

  // The footage look: sepia, heavy grain, a dark vignette and the film frame.
  const fq = film ? 1 : 0;
  Object.assign(filmPass.uniforms.saturation, { value: lerp(1.12, 0.08, fq) });
  filmPass.uniforms.warmth.value = lerp(0.02, 0.2, fq); filmPass.uniforms.grain.value = lerp(0.012, 0.09, fq);
  filmPass.uniforms.vignette.value = lerp(0.18, 0.55, fq); filmPass.uniforms.contrast.value = lerp(1.08, 1.18, fq);
  filmFrame.style.opacity = String(fq);
  // A little shake in the footage, like a hand-cranked camera.
  if (film) { camera.position.x += Math.sin(t * 31) * 0.15; camera.position.y += Math.sin(t * 23) * 0.12; }

  // Words.
  headline.style.opacity = String(coverStill ? 1 : 1 - ease(t, 2.3, 2.6));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 0) ch = ['🌉 one of the longest in the world', pop(t, a + 0.4)];
    else if (i === 2 && k >= 1) ch = ['〰️ up… and down', pop(t, at(2, 1))];
    else if (i === 3 && k === 1) ch = ['🐎 "Galloping Gertie"', pop(t, a + 0.1)];
    else if (i === 4 && k === 1) ch = ['🚗 queuing to ride it', pop(t, a + 0.3)];
    else if (i === 5) ch = ['💨 a strong, steady wind', pop(t, at(5, 1))];
    else if (i === 6 && k >= 1) ch = ['🌀 twisting', pop(t, at(6, 1) + 0.1)];
    else if (i === 7 && k === 0) ch = ['✅ everyone got off', pop(t, a + 0.4)];
    else if (i === 8) ch = ['⏳ just 4 months', pop(t, a + 0.3)];
    else if (i === 9 && k === 1) ch = ['🎥 caught on film', pop(t, a + 0.2)];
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
  music: { mood: 'gallery', seed: 1940, level: 0.26, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(5), kind: 'device' }, { start: at(5), end: T.brk, kind: 'reveal' }, { start: T.brk, end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: COVER, brk: +T.brk.toFixed(2) },
});
