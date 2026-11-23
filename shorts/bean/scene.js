/*
 * "The man inside the Bean": hundreds of people turned up in Millennium Park to push Chicago's Bean seven inches to
 * the left, to free a man the internet says is trapped inside. A suspense story (Roshan, 12 Nov 2026), one set,
 * one continuous camera (no cuts), wide, sunny, colourful, no bloom.
 *
 * Lines: 0 the mirror Bean; "x-ray": a shadowy man sits inside, a "?"     1 closer on him; the rumour; an arrow and
 *   a ghost of the Bean seven inches to the left     2 flyers pop up on lamp posts round the park; close on one:
 *   SUNDAY 12:47     3 that Sunday: people stream in, counted 10, 50, hundreds     4 the ring round the Bean; hands
 *   on the steel; 12:47, the push     5 110 tons, fixed to the ground; the ruler: 0 inches     6 no door, no hatch;
 *   x-ray again: empty; a joke     7 high over the park and Michigan Avenue; the crowd drifts off     8 the cleaner
 *   wipes the Bean     9 the question, the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky, tex } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildFarmer } from './person.js';
import { buildCrowd } from './crowd.js';
import { AVENUE_X, BEAN, LAMPS, beanSide, buildBean, buildBus, buildCab, buildCity, buildLamp, flyerTexture } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

// Suspense needs room to breathe: a little extra silence after the lines that set up a reveal.
const clock = timeline(VOICE, { lead: 0.0, gap: 0.22, pauses: { 0: 0.3, 2: 0.25, 3: 0.25, 4: 0.35, 5: 0.55, 6: 0.3, 7: 0.2 } });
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

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 44, tint: '#e8eef6', backdrop: ['#6d9fd8', '#e8d6b6'], envIntensity: 1.0,
  hemi: ['#f2f6ff', '#6a6458', 0.45], key: { color: '#fff4e2', intensity: 3.0, position: [30, 40, 40] }, shadow: 30,
  lens: { focus: 20, aperture: 0.00001, maxblur: 0.003 }, bloom: [0, 0, 100], ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.18, aberration: 0, warmth: 0.02, saturation: 1.12, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.88;
const hemi = scene.children.find((o) => o.isHemisphereLight);
scene.add(light.target);
// A clear sunny day, the sun high in the south-east behind the camera's usual side.
const sky = makeSky(renderer, { elevation: 40, azimuth: 40, turbidity: 1.6, rayleigh: 3.4, mie: 0.0025, cover: 0.14, cloudTint: '#ffffff', seed: 21 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.65;
scene.fog = new THREE.Fog('#a8c4e8', 400, 2800);
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0002; light.shadow.normalBias = 0.03;

/* ---------------------------------------------------------------- the world --- */

scene.add(buildCity());
// The Bean's steel mirrors the real scene round it: a cube camera at its heart, updated every frame.
const cubeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(0.5, 3000, cubeRT); cubeCam.position.set(0, BEAN.h * 0.55, 0); scene.add(cubeCam);
// A touch darker and bluer than a perfect mirror, as the real Bean photographs, so it reads as a solid object up close.
const steel = new THREE.MeshPhysicalMaterial({ color: '#c6ced8', metalness: 1, roughness: 0.045, envMap: cubeRT.texture, envMapIntensity: 0.95, clearcoat: 0.6, clearcoatRoughness: 0.08 });
const bean = buildBean(steel); scene.add(bean);
// The "ghost" Bean, seven inches (18 cm) to the left, drawn as a faint dashed-looking outline for the rumour.
const ghost = bean.body.clone(); ghost.material = new THREE.MeshBasicMaterial({ color: '#ffe14a', wireframe: true, transparent: true, opacity: 0, depthWrite: false });
ghost.position.x = -0.18 * 6; scene.add(ghost);   // exaggerated 6x so the shift reads on a phone (the label says 7 inches)

// The man the rumour puts inside: a dark seated figure, only ever seen in the "x-ray" while the rumour is told.
const man = new THREE.Group(); scene.add(man);
{
  // Drawn over the steel (no depth test), like a figure seen on an x-ray: a deep navy shape with a pale rim.
  const m = new THREE.MeshBasicMaterial({ color: '#16224f', transparent: true, opacity: 0.9, depthTest: false, depthWrite: false });
  const part = (geo, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; man.add(o); return o; };
  part(new THREE.SphereGeometry(0.2, 20, 14), 0, 1.12, 0.05);
  part(new THREE.CapsuleGeometry(0.2, 0.35, 6, 12), 0, 0.68, 0, -0.25);
  for (const sx of [-0.12, 0.12]) { part(new THREE.CapsuleGeometry(0.08, 0.4, 4, 8), sx, 0.42, 0.28, 1.2); part(new THREE.CapsuleGeometry(0.075, 0.38, 4, 8), sx, 0.2, 0.5, 0.15); part(new THREE.CapsuleGeometry(0.06, 0.32, 4, 8), sx * 1.6, 0.62, 0.28, -0.9); }
  man.position.set(-6.4, 0.75, 0.3); man.rotation.y = 0.9;   // on the curved floor inside the Bean's west end
  man.traverse((o) => { o.renderOrder = 11; });
}
const qTex = tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.font = '900 220px Arial Black, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 22; c.strokeStyle = '#16131f'; c.strokeText('?', w / 2, h / 2 + 10); c.fillStyle = '#ffe14a'; c.fillText('?', w / 2, h / 2 + 10); });
const question = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
question.renderOrder = 12; question.scale.setScalar(1.3); scene.add(question);

// The big red arrow for "seven inches to the left".
const arrow = new THREE.Group(); scene.add(arrow);
{
  const red = new THREE.MeshStandardMaterial({ color: '#e0261c', roughness: 0.4, emissive: '#5a0a06' });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4, 20).rotateZ(Math.PI / 2), red); shaft.position.x = 2; arrow.add(shaft);
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.6, 24).rotateZ(Math.PI / 2), red); head.position.x = -0.8; arrow.add(head);
  arrow.traverse((o) => { if (o.isMesh) o.castShadow = true; }); arrow.scale.setScalar(1.6);
  arrow.position.set(-BEAN.a - 1.2, 5.0, 2.2);
}

// Lamp posts round the park, each with a flyer that pops up; more down Michigan Avenue.
const flyerTex = flyerTexture();
const lampSpots = [...LAMPS, ...[-90, -60, -30, 0, 30, 60, 90].map((z) => [AVENUE_X + 14.5, z])];
const lamps = lampSpots.map(([x, z], k) => { const l = buildLamp(flyerTex); l.position.set(x, 0, z); l.rotation.y = k < LAMPS.length ? Math.atan2(16 - x, 40 - z) : Math.PI / 2; scene.add(l); return l; });
const HERO_LAMP = lamps[4];   // the one the camera reads

// The ruler for "not one inch".
const ruler = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(1024, 150, (c, w, h) => {
  c.fillStyle = '#f2c81e'; c.fillRect(0, 0, w, h); c.fillStyle = '#16131f';
  for (let k = 0; k <= 80; k++) { const x = w - 30 - k * 11.5; c.fillRect(x, 0, 2.5, k % 8 === 0 ? 70 : k % 4 === 0 ? 48 : 28); if (k % 8 === 0) { c.font = '700 36px Arial'; c.textAlign = 'center'; c.fillText(String(k / 8), x, 115); } }
  c.fillStyle = '#d8261a'; c.fillRect(w - 34, 0, 8, h);
}) }));
// On open ground beside the hero's feet, its zero at the Bean's edge.
ruler.position.set(0.42, 0.012, 6.75); ruler.rotation.y = Math.PI / 2; ruler.receiveShadow = true; scene.add(ruler);

// Traffic on the avenue.
const cabs = [0, 1, 2, 3, 4, 5].map(() => { const c = buildCab(); scene.add(c); return c; });
const buses = [0, 1].map(() => { const b = buildBus(); scene.add(b); return b; });

// The crowd, a hero pusher for the close-up, and the cleaner.
const crowd = buildCrowd(250); scene.add(crowd);
const hero = buildFarmer({ cap: false, moustache: false, shirt: '#2a6ab8', check: '#cfe0f5', trousers: '#2f3a4a', hair: '#3a2418', skin: '#e8b48f' }); scene.add(hero);
const cleaner = buildFarmer({ cap: '#1f2f4a', shirt: '#ff7a1a', check: '#ffc08a', trousers: '#2f3a4a', skin: '#c98b62' }); scene.add(cleaner);
const squeegee = new THREE.Group(); cleaner.arms[0].hand.add(squeegee);
{
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.9, 8), new THREE.MeshStandardMaterial({ color: '#c8c8cc', metalness: 0.8, roughness: 0.3 })); pole.position.y = -0.9; squeegee.add(pole);   // the hand's -y runs out past the fingers, up towards the steel
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.05), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.6 })); blade.position.y = -1.86; squeegee.add(blade);
  squeegee.traverse((o) => { if (o.isMesh) o.castShadow = true; });
}

/* ------------------------------------------------------------- the crowd plan --- */

// Rings round the Bean: 110 with hands on the steel, then rings behind leaning on the backs in front.
const RINGS = [{ n: 110, out: 0.42, y: 1.25 }, { n: 80, out: 1.15, y: 1.25 }, { n: 60, out: 1.9, y: 1.25 }];
const HERO_A = Math.PI / 2;   // the hero stands on the south side (+z), facing the Bean
const PEOPLE = [];
{
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  RINGS.forEach((ring, ri) => {
    for (let k = 0; k < ring.n; k++) {
      const a = (k / ring.n) * Math.PI * 2 + ri * 0.03 + (r() - 0.5) * 0.02;
      const offHero = Math.abs(((a - HERO_A + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
      if ((ri === 0 && offHero < 0.06) || (ri > 0 && offHero < 0.3)) continue;   // the hero's place, and a clear view of him
      const side = beanSide(a, ring.y, ring.out); side.y = 0;
      const away = V(Math.cos(a), 0, Math.sin(a)), spawnR = 38 + r() * 26;
      PEOPLE.push({ a, ri, spot: side, yaw: Math.atan2(-side.x, -side.z), from: away.clone().multiplyScalar(spawnR).add(V((r() - 0.5) * 12, 0, (r() - 0.5) * 12)), speed: 1.2 + r() * 0.5, phase: r() * 6, delay: r() });
    }
  });
  // Who arrives when: ten first, then up to fifty, then everyone; picked spread round the ring.
  const order = PEOPLE.map((p, i) => i).sort((x, y) => ((x * 7919) % 251) - ((y * 7919) % 251));
  order.forEach((idx, rank) => { PEOPLE[idx].rank = rank; });
}

/* --------------------------------------------------------------- the events --- */

const T = {
  xray0: at(0, 1) + 0.1, xray1: at(1, 2) + 0.2,       // the first look inside
  arrow: at(1, 3) + 0.1, arrowOff: at(2) + 0.3,
  flyers0: at(2) + 0.2, flyers1: at(2) + 2.2,
  come: at(3), ten: at(3, 1), fifty: at(3, 2), all: at(3, 3) + 1.4,
  hands: at(4, 1), push: at(4, 2) + 1.4,
  xray2: at(6, 2) + 0.05, xray3: at(6, 3) + 0.4,      // the second look: empty
  leave: at(7) + 0.4,
  wipe: at(8, 1),
};
/** When person p arrives at their spot (from the counted waves). */
const arriveAt = (p) => (p.rank < 10 ? lerp(T.come + 0.6, T.ten + 0.2, p.rank / 10) : p.rank < 50 ? lerp(T.ten + 0.4, T.fifty + 0.2, (p.rank - 10) / 40) : lerp(T.fifty + 0.4, T.all, (p.rank - 50) / Math.max(1, PEOPLE.length - 50)));
/** How many people have arrived by t, for the count. */
const arrived = (t) => PEOPLE.filter((p) => arriveAt(p) <= t).length;
const pushing = (t) => ease(t, T.push - 0.3, T.push + 0.3);
const strain = (t, p) => (t > T.push ? 0.08 * Math.sin((t - T.push) * 9 + p.phase) * (1 - ease(t, at(5, 2), at(6))) : 0);

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 44) => [V(px, py, pz), V(lx, ly, lz), fov];
const HERO_SPOT = beanSide(HERO_A, 1.25, 0.42); HERO_SPOT.y = 0;
const MAN = () => man.position.clone().add(V(0, 0.8, 0));
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  switch (`${i},${k}`) {
    // The hook: gliding along the mirror, the plaza and towers sliding across it.
    case '0,0': return P(13 - 3 * u, 3.2, 12 - 1 * u, 0, 4.2, 0, 50);
    case '0,1': return P(12 - 1 * u, 4.5, 15, -3.5, 3.0, 0, 46);
    case '1,0': return P(4.5 - 1 * u, 2.6, 10.5 - 1 * u, MAN().x + 0.4, MAN().y + 0.2, MAN().z, 42);
    case '1,1': return P(2.0 - 1 * u, 2.4, 9.5 - 0.5 * u, MAN().x + 0.2, MAN().y + 0.2, MAN().z, 40);
    case '1,2': return P(12 + 6 * u, 6, 24 + 4 * u, -1, 4.5, 0, 46);
    case '1,3': case '1,4': return P(-6 + 2 * u, 4.5, 34, -7.5, 4.3, 0, 48);
    // Up over the park while the flyers go up; down to one of them.
    case '2,0': return P(26 - 4 * u, 20, 46 - 2 * u, -6, 1, 4, 46);
    case '2,1': case '2,2': case '2,3': { const f = HERO_LAMP.flyer.getWorldPosition(V(0, 0, 0)), n2 = V(0, 0, 1).applyQuaternion(HERO_LAMP.quaternion); return [f.clone().addScaledVector(n2, 1.25 - 0.15 * u).add(V(0, 0.05, 0)), f, 40]; }
    // That Sunday: high and wide over the plaza as they stream in, then down to the crowd.
    case '3,0': return P(10, 30, 48, 0, 0, 2, 48);
    case '3,1': return P(12, 25, 44, 0, 0, 2, 48);
    case '3,2': return P(16, 18, 38, 0, 1, 2, 48);
    case '3,3': return P(22, 10, 30, 0, 2, 0, 48);
    // Round the ring; the hands on the steel; low and wide for the push.
    case '4,0': { const ang = lerp(0.95, 0.35, u), r = 25; return P(Math.cos(ang) * r, 7.5, Math.sin(ang) * r + 4, 0, 2.5, 0, 46); }
    case '4,1': return P(HERO_SPOT.x + 2.2, 3.9, HERO_SPOT.z + 2.4, HERO_SPOT.x - 0.3, 2.0, HERO_SPOT.z - 1.4, 46);
    case '4,2': return P(15 - 1.5 * u, 0.7, 17 - 1.5 * u, 0, 3.4, 0, 52);
    // The weight; the foot on the ground; the ruler.
    case '5,0': return P(30 - 2 * u, 13, 30 - 2 * u, 0, 4, 0, 46);
    case '5,1': return P(-24, 6.5, 13, -7, 2.2, 0, 44);
    case '5,2': case '5,3': return P(1.5, 3.1, 10.2, 0.3, 0.9, 5.7, 46);
    // No door (round the base and under the arch), no hatch (up top), empty inside, a joke.
    case '6,0': return P(13 - 2 * u, 6.5, 15, 0, 2.2, 0, 46);
    case '6,1': return P(9, 15, 12, 0, 9.5, 0, 44);
    case '6,2': return P(12, 4.5, 15, -3.5, 3.0, 0, 46);
    case '6,3': return P(20, 6, 22, 0, 3.5, 0, 46);
    // High over the park, Michigan Avenue and the towers.
    case '7,0': return P(55 - 5 * u, 48, 70 - 5 * u, -30, 2, -10, 50);
    // The empty plaza, the cleaner at work.
    case '8,0': return P(18, 5, 20, 0, 3, 2, 46);
    case '8,1': return P(4.6, 1.9, 10.5, 0.4, 2.2, 5.0, 44);
    default: { const e = clamp(prog(t, a, DURATION)); return P(17 - 1 * e, 1.5, 21 - 1 * e, 0, 4.3, 0, 48); }
  }
}
const W_OF = { '0,1': 1.2, '1,0': 1.3, '1,1': 1.0, '1,2': 1.3, '1,3': 1.2, '2,0': 1.6, '2,1': 1.5, '3,0': 1.8, '3,1': 1.2, '3,2': 1.2, '3,3': 1.2, '4,0': 1.4, '4,1': 1.3, '4,2': 1.3, '5,0': 1.3, '5,1': 1.4, '5,2': 1.2, '6,0': 1.4, '6,1': 1.2, '6,2': 1.2, '6,3': 1.0, '7,0': 1.8, '8,0': 1.8, '8,1': 1.2, '9,0': 1.4 };
const LATE_OF = {};
// Moves that would pass through the Bean or the crowd lift over them.
const AROUND = { '1,2': V(0, 2, 2), '2,1': V(0, 4, 0), '4,1': V(0, 3, 4), '4,2': V(0, 3, 3), '5,1': V(0, 6, 0), '6,0': V(0, 4, 3), '8,1': V(0, 3, 0) };
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => W_OF[keyOf(m)] ?? 0.9, LATE = (m) => LATE_OF[keyOf(m)] ?? 0;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  const w = next > n ? smooth(clamp(prog(t, BEATS[next].a + LATE(next) - 0.55 * W(next), BEATS[next].a + LATE(next) + 0.45 * W(next)))) : 0;
  const w0 = n > 0 ? smooth(clamp(prog(t, BEATS[n].a + LATE(n) - 0.55 * W(n), BEATS[n].a + LATE(n) + 0.45 * W(n)))) : 1;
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
  for (const [d, w] of SMOOTH) { const [pp, ll, ff] = rawCamera(clamp(t + d, 0, DURATION - 1e-4)); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  return [p.multiplyScalar(1 / sum), l.multiplyScalar(1 / sum), f / sum];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  say(0.02, 'whoosh', 0.05, { pitch: 0.7 });
  say(T.xray0, 'glass', 0.05, { pitch: 0.6 }); say(T.xray0 + 0.4, 'chime', 0.04, { pitch: 659 });
  say(at(1) + 0.6, 'tick', 0.04, { pitch: 0.6 }); say(at(1) + 1.0, 'tick', 0.04, { pitch: 0.6 });   // a faint knock from inside
  say(at(1, 2), 'whoosh', 0.04); say(T.arrow, 'whoosh', 0.06, { pitch: 1.2 }); say(T.arrow + 0.3, 'pop', 0.05);
  lamps.forEach((_, k) => say(T.flyers0 + k * ((T.flyers1 - T.flyers0) / lamps.length), 'pop', 0.03, { pitch: 1 + (k % 4) * 0.08 }));
  say(at(2, 1) - 0.1, 'whoosh', 0.05); say(at(2, 3) + 0.1, 'chime', 0.04, { pitch: 784 });
  say(at(3), 'whoosh', 0.05, { pitch: 0.8 });
  for (let k = 0; k < 24; k++) say(T.come + 0.5 + k * ((T.all - T.come) / 24), 'tick', 0.02 + 0.002 * k, { pitch: 0.5 + (k % 3) * 0.05 });   // footsteps building
  say(at(3, 1) + 0.1, 'pop', 0.04, { pitch: 0.9 }); say(at(3, 2) + 0.1, 'pop', 0.045, { pitch: 1.0 }); say(at(3, 3) + 0.1, 'pop', 0.05, { pitch: 1.2 });
  say(at(4), 'whoosh', 0.04); say(T.hands + 0.6, 'slap', 0.05, { pitch: 0.8 }); say(T.hands + 0.75, 'slap', 0.04, { pitch: 0.9 });
  say(T.push, 'thud', 0.08, { pitch: 0.5 }); say(T.push + 0.4, 'creak', 0.05, { pitch: 0.6 });
  say(at(5) + 0.1, 'whoosh', 0.04); say(at(5, 1) + 0.3, 'mallet', 0.05, { pitch: 0.5 });
  say(E(5) + 0.12, 'boing', 0.055, { pitch: 0.55 });   // a deflated boing that fits the pause after "Not one inch." (the trombone ran 2.6 s, over the next line)
  say(at(6) + 0.1, 'whoosh', 0.04); say(T.xray2, 'glass', 0.05, { pitch: 0.6 }); say(at(6, 3) + 0.3, 'boing', 0.05, { pitch: 1.0 });
  say(at(7), 'whoosh', 0.06, { pitch: 0.7 });
  say(at(8), 'whoosh', 0.04); for (let k = 0; k < 4; k++) say(T.wipe + 0.3 + k * 0.5, 'scrape', 0.03, { pitch: 1.4 });
  say(at(9) + 0.1, 'whoosh', 0.03);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '100px', right: '100px', top: '260px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '86px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `Who's trapped<br>inside <span style="color:#ffd23a">the Bean?</span> 😳`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '26px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.86)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const ask = el({ left: '0', right: '0', top: '1300px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff' }, over, '<span style="display:inline-block;padding:14px 30px;border-radius:26px;background:rgba(22,26,36,.86)">Would you have pushed? 👇</span>');
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

const COVER = 1.4;
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];

  // The x-ray: the steel turns see-through so the rumour's man (or, later, nobody) shows inside.
  const xray = coverStill ? 0 : Math.max(ease(t, T.xray0, T.xray0 + 0.6) * (1 - ease(t, T.xray1, T.xray1 + 0.7)), ease(t, T.xray2, T.xray2 + 0.5) * (1 - ease(t, T.xray3, T.xray3 + 0.6)));
  steel.transparent = xray > 0.01; steel.opacity = 1 - 0.75 * xray; steel.depthWrite = xray < 0.05; steel.color.set('#c6ced8').multiplyScalar(1 - 0.55 * xray);
  man.visible = xray > 0.01 && t < T.xray1 + 1;
  man.children.forEach((c) => { c.material.opacity = 0.85 * xray; });
  question.visible = man.visible; question.material.opacity = xray; question.position.copy(man.position).add(V(0, 2.0 + 0.08 * Math.sin(t * 3), 0));

  // The arrow and the ghost Bean seven inches to the left.
  const aq = coverStill ? 0 : pop(t, T.arrow, 0.35) * (1 - ease(t, T.arrowOff, T.arrowOff + 0.4));
  arrow.visible = aq > 0.01; arrow.scale.setScalar(Math.max(0.001, aq) * 1.6); arrow.position.x = -BEAN.a - 1.2 - 0.4 * Math.sin(t * 6) * aq;
  ghost.material.opacity = 0.55 * (coverStill ? 0 : ease(t, at(1, 4) - 0.1, at(1, 4) + 0.3) * (1 - ease(t, T.arrowOff, T.arrowOff + 0.4)));
  ghost.visible = ghost.material.opacity > 0.01;

  // Flyers pop onto the lamp posts, one after another.
  lamps.forEach((l, j) => { const q = coverStill ? 0 : pop(t, T.flyers0 + j * ((T.flyers1 - T.flyers0) / lamps.length), 0.3); l.flyer.visible = q > 0.01; l.flyer.scale.setScalar(Math.max(0.001, q)); });

  // The crowd: hidden until that Sunday, walking in, standing in their rings, pushing, then drifting away.
  const pq = pushing(t);
  PEOPLE.forEach((p, j) => {
    const arr = arriveAt(p), dur = p.from.distanceTo(p.spot) / p.speed, start = arr - dur;
    const leaveStart = T.leave + p.delay * 1.2, gone = leaveStart + dur * 0.28;
    if (coverStill || t < start || t > gone) { crowd.pose(j, { at: p.spot, hide: true }); return; }
    if (t < arr) {
      const q = (t - start) / dur, pos = p.from.clone().lerp(p.spot, q), dir = p.spot.clone().sub(p.from);
      crowd.pose(j, { at: pos, yaw: Math.atan2(dir.x, dir.z), walk: t * 7 + p.phase, stride: 1 });
    } else if (t > leaveStart) {
      const q = (t - leaveStart) / (dur * 0.28), pos = p.spot.clone().lerp(p.from, q), dir = p.from.clone().sub(p.spot);
      crowd.pose(j, { at: pos, yaw: Math.atan2(dir.x, dir.z), walk: t * 12 + p.phase, stride: 1.3 });
    } else {
      const reachIn = ease(t, Math.max(arr, T.hands - 0.4), Math.max(arr, T.hands - 0.4) + 0.6);
      const lean = (p.ri === 0 ? 0.18 : 0.12) * reachIn + (p.ri === 0 ? 0.25 : 0.32) * pq + strain(t, p);
      crowd.pose(j, { at: p.spot, yaw: p.yaw, lean, reach: (p.ri === 0 ? 0.95 : 0.8) * reachIn });
    }
  });
  crowd.commit();

  // The hero: walks in with the first ten, hands on the steel, pushes, leaves with the rest.
  {
    const arr = T.ten - 0.2, from = V(6, 0, 34), leaving = ease(t, T.leave + 0.3, T.leave + 3.5);
    hero.rest(); hero.visible = !coverStill && t > arr - 6 && leaving < 1;
    if (t < arr) { const q = clamp(prog(t, arr - 6, arr)); hero.position.copy(from.clone().lerp(HERO_SPOT, q)); hero.rotation.y = Math.atan2(HERO_SPOT.x - from.x, HERO_SPOT.z - from.z); hero.walk(t, 0.45); }
    else if (leaving > 0) { hero.position.copy(HERO_SPOT.clone().lerp(from, leaving)); hero.rotation.y = Math.atan2(from.x - HERO_SPOT.x, from.z - HERO_SPOT.z); hero.walk(t, 0.45); hero.face('grin'); }
    else {
      hero.position.copy(HERO_SPOT); hero.rotation.y = Math.PI;
      const reach = ease(t, T.hands - 0.2, T.hands + 0.5);
      hero.arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(-1.45 * reach, 0, sx * 0.15 * reach); elbow.rotation.set(-0.15 * reach, 0, 0); });
      hero.body.rotation.x = 0.12 * reach + 0.3 * pq + strain(t, { phase: 1 });
      hero.face(t > at(5, 2) ? 'puzzled' : pq > 0.5 ? 'flat' : 'smile'); if (t > at(6, 3)) hero.face('grin');
    }
  }
  // The cleaner, afterwards: wiping the steel with a long squeegee.
  {
    cleaner.rest(); cleaner.visible = !coverStill && t > at(8) - 0.5;
    const spot = beanSide(Math.PI / 2 - 0.12, 1.25, 1.0); spot.y = 0;
    cleaner.position.copy(spot); cleaner.rotation.y = Math.PI - 0.1;
    const s = Math.sin((t - T.wipe) * 2.6);
    const arm = cleaner.arms[0]; arm.shoulder.rotation.set(-2.2 - 0.25 * s, 0, -0.2); arm.elbow.rotation.set(-0.3, 0, 0);
    const arm2 = cleaner.arms[1]; arm2.shoulder.rotation.set(-1.9 - 0.25 * s, 0, 0.25); arm2.elbow.rotation.set(-0.4, 0, 0);
    cleaner.face('smile');
  }

  // The ruler only while "It didn't move. Not one inch." is on screen.
  ruler.visible = !coverStill && t > at(5, 2) - 1.5 && t < at(6) + 0.6;

  // Traffic.
  cabs.forEach((c, j) => { const dir = j % 2 ? 1 : -1, z = ((t * 9 + j * 70) % 400) - 200; c.position.set(AVENUE_X + (j % 2 ? 4 : -4), 0, dir * z); c.rotation.y = dir > 0 ? 0 : Math.PI; });
  buses.forEach((bb, j) => { const dir = j ? -1 : 1, z = ((t * 6 + j * 160) % 400) - 200; bb.position.set(AVENUE_X + (j ? -8 : 8), 0, dir * z); bb.rotation.y = dir > 0 ? 0 : Math.PI; });

  // The camera.
  const [p, l, f] = coverStill ? [V(13, 3.2, 12), V(0, 4.2, 0), 50] : smoothCamera(t);
  camera.position.copy(p); camera.lookAt(l);
  camera.fov = f; const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.02, 0.03, 0.5); camera.far = 4000; camera.updateProjectionMatrix();
  bokeh.uniforms.focus.value = dist;
  bokeh.uniforms.aperture.value = dist <= 1.5 ? 0.00006 : dist <= 4 ? lerp(0.00006, 0.00002, (dist - 1.5) / 2.5) : 0.00001;

  // Sun and shadows round what the camera looks at.
  const half = clamp(dist * 0.9, 6, 70);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(SUN, Math.max(60, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: half * 6 + 120 }); sc.updateProjectionMatrix(); }

  // The Bean's reflection of everything else, this frame.
  bean.visible = false; ghost.visible && (ghost.userData.v = true); const gv = ghost.visible; ghost.visible = false; const mv = man.visible; man.visible = false; const qv = question.visible; question.visible = false;
  cubeCam.update(renderer, scene);
  bean.visible = true; ghost.visible = gv; man.visible = mv; question.visible = qv;

  // Words.
  headline.style.opacity = String(coverStill ? 1 : 1 - ease(t, 2.3, 2.6));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 2) ch = ['📱 online…', pop(t, a + 0.2)];
    else if (i === 1 && (k === 3 || k === 4)) ch = ['⬅️ 7 inches', pop(t, T.arrow)];
    else if (i === 3 && k >= 1) { const c = arrived(t); ch = [k === 3 ? `👥 ${Math.max(c, 50) >= 150 ? 'hundreds!' : c}` : `👥 ${c}`, pop(t, a + 0.05) * 0.15 + 0.85]; }
    else if (i === 4 && k === 2) ch = ['🕐 12:47', pop(t, a + 0.1)];
    else if (i === 5 && k === 0) ch = ['⚖️ 110 tons', pop(t, a + 0.3)];
    else if (i === 5 && k === 1) ch = ['⚓ fixed to the ground', pop(t, a + 0.15)];
    else if (i === 5 && k >= 2) ch = ['📏 moved: 0 inches', pop(t, at(5, 2) + 0.1)];
    else if (i === 6 && k === 0) ch = ['🚪 no door', pop(t, a + 0.2)];
    else if (i === 6 && k === 1) ch = ['🚫 no hatch', pop(t, a + 0.1)];
    else if (i === 6 && k === 2) ch = ['👤 nobody inside', pop(t, a + 0.3)];
    else if (i === 6 && k === 3) ch = ['😂 an internet joke', pop(t, a + 0.2)];
    else if (i === 7) ch = ['✅ true story · Chicago', pop(t, a + 0.3)];
    else if (i === 8 && k === 1) ch = ['🧽 its usual clean', pop(t, a + 0.4)];
  }
  chipShow(...ch);
  const endQ = coverStill ? 0 : ease(t, END - 0.2, END + 0.3);
  ask.style.opacity = String(endQ);
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  hemi.intensity = 0.45;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: tt, line })),
  music: { mood: 'pulse', seed: 1247, level: 0.24, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(4, 2), kind: 'device' }, { start: at(4, 2), end: at(6, 2), kind: 'reveal' }, { start: at(6, 2), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: COVER, people: PEOPLE.length },
});
