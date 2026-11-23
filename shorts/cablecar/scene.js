/*
 * "The £60 million cable car… four commuters": London's cable car over the Thames by the O2 was meant for commuters;
 * a Freedom of Information request found 16 regular commuters in one week, and a year later, the same week, four.
 * Version 2, after a UK-viewer review (16 Nov 2026): one commuter carries the story. Frame 0 is HIM, alone in a
 * swinging cabin under a £60,000,000 tag with the O2 behind; then the crossing (a Clipper on the river, the DLR),
 * a plaza full of tourists, him tapping in past the queues; the count SHOWN (16 suits pop into the cabins and 16
 * icons fill the form, then they vanish a year later); "Four." on him alone; tourists waving from every other
 * cabin; his face; a shrug at the question. Sunny, no bloom, colour-checked.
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
import { LINE_X, O2, STATION_Z, TOWER_H, TOWER_Z, WHARF, buildBoat, buildBunting, buildCabin, buildDLR, buildLand, buildO2, buildStation, buildTower, cableCurve } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.2, pauses: { 0: 0.2, 3: 0.2, 4: 0.55, 5: 0.6, 6: 0.25, 7: 0.3 } });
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
  fov: 46, tint: '#eef3fa', backdrop: ['#4f8fdf', '#8dbcef'], envIntensity: 0.6,
  hemi: ['#fff6e8', '#5a6a3a', 0.22], key: { color: '#fff1da', intensity: 3.3, position: [30, 40, 40] }, shadow: 60,
  lens: null, bloom: null, ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.01, vignette: 0.18, aberration: 0, warmth: 0.07, saturation: 1.35, contrast: 1.18 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.64;
scene.add(light.target);
// Sun high in the east, so views looking west to the O2 and Canary Wharf are lit from behind the camera.
const sky = makeSky(renderer, { elevation: 46, azimuth: 70, turbidity: 0.8, rayleigh: 2.6, mie: 0.0008, cover: 0.22, cloudTint: '#ffffff', seed: 31 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.3;
scene.fog = new THREE.Fog('#7fa6d6', 1400, 4200);
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.05;
camera.far = 6000;

/* ---------------------------------------------------------------- the world --- */

const land = buildLand(); scene.add(land);
scene.add(buildO2());
for (const z of TOWER_Z) { const t = buildTower(); t.position.set(0, 1.5, z); scene.add(t); }
const stationG = buildStation(1); stationG.position.set(0, 1.5, STATION_Z[0]); scene.add(stationG);
const stationD = buildStation(-1); stationD.position.set(0, 1.5, STATION_Z[1]); scene.add(stationD);
// The two cables.
const curves = LINE_X.map((x) => cableCurve(x));
const cableMat = new THREE.MeshStandardMaterial({ color: '#2f343a', roughness: 0.4, metalness: 0.6 });
curves.forEach((c) => scene.add(new THREE.Mesh(new THREE.TubeGeometry(c, 400, 0.22, 6), cableMat)));
const L = curves[0].getLength();
// Bunting across the Greenwich station's river end and up towards the first tower, for the Olympics.
const bunt = [
  buildBunting(V(-17, 15, STATION_Z[0] + 21), V(17, 15, STATION_Z[0] + 21), 2.5),
  buildBunting(V(-17, 15, STATION_Z[0] + 21), V(-12, 30, TOWER_Z[0] - 6), 4),
  buildBunting(V(17, 15, STATION_Z[0] + 21), V(12, 30, TOWER_Z[0] - 6), 4),
];
bunt.forEach((b) => scene.add(b));
// A Thames Clipper heading upriver, and the DLR on its viaduct along the north bank.
const boat = buildBoat(); boat.rotation.y = Math.PI; scene.add(boat);
const dlr = buildDLR(); dlr.position.set(0, 0, 202); scene.add(dlr);

/* --------------------------------------------------------------- the cabins --- */

const NC = 24, SPEED = 9;
const COLS = ['#e63946', '#2a9d8f', '#ffb21f', '#457b9d', '#8d5bd6', '#3fbf6f', '#ff7aa2', '#1d6fd8'];
const cabins = Array.from({ length: NC }, (_, k) => { const c = buildCabin(COLS[k % COLS.length]); scene.add(c); return c; });
/** Where cabin k is at t: its grip on the cable, and which way it's heading (+1 north on line 0, -1 south on line 1). */
const PHASE = 0.37;
function cabinAt(k, t) {
  const u = ((((t * SPEED) / (2 * L) + k / NC + PHASE) % 1) + 1) % 1;
  if (u < 0.5) return { p: curves[0].getPointAt(u * 2), dir: 1, s: u * 2 };
  return { p: curves[1].getPointAt(1 - (u - 0.5) * 2), dir: -1, s: 1 - (u - 0.5) * 2 };
}
/** The cabin nearest a point at time t, on a given direction. */
function nearestCabin(target, t, dir = 0) { let best = 0, bd = 1e9; for (let k = 0; k < NC; k++) { const c = cabinAt(k, t); if (dir && c.dir !== dir) continue; const d = c.p.distanceTo(target); if (d < bd) { bd = d; best = k; } } return best; }

/* ------------------------------------------------------------ the people --- */

/** Our commuter: navy suit, white collar, red tie, briefcase (and a travel card, on the one who walks to the gates). */
function makeCommuter(withCard) {
  const m = buildFarmer({ cap: false, moustache: false, shirt: '#26304a', check: '#26304a', trousers: '#26304a', hair: '#2b1d14', skin: '#e8b48f' });
  const tie = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.02), new THREE.MeshStandardMaterial({ color: '#c8261e', roughness: 0.5 })); tie.position.set(0, 0.32, 0.15); m.body.add(tie);
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.02), new THREE.MeshStandardMaterial({ color: '#f4f4f0' })); collar.position.set(0, 0.5, 0.13); m.body.add(collar);
  const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.3, 0.1), new THREE.MeshPhysicalMaterial({ color: '#4a2c18', roughness: 0.45, clearcoat: 0.4 })); bag.position.set(0, -0.2, 0); bag.castShadow = true; m.arms[1].hand.add(bag);
  if (withCard) { const card = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.005, 0.055), new THREE.MeshStandardMaterial({ color: '#1d6fd8' })); card.position.set(0, -0.09, 0.03); m.arms[0].hand.add(card); }
  return m;
}
const commuter = makeCommuter(true); scene.add(commuter);
const rider = makeCommuter(false);   // the same man, alone in his cabin
// Tourists on the station plaza: queues at the other gates, and people milling about taking photos.
const crowd = buildCrowd(64); scene.add(crowd);
const GATE = stationG.localToWorld(V(stationG.gateX(2), 0, stationG.gateZ));
const readerLight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.38), new THREE.MeshBasicMaterial({ color: '#2fd35a' }));
readerLight.position.copy(GATE).add(V(0, 1.535, 0.5)); scene.add(readerLight);
/** Where the plaza's tourists stand: queues in the lanes either side of his, and people dotted about with cameras. */
const CROWD = [];
{
  let sd = 5; const r = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const Y = 1.8;
  for (const [lx, n] of [[-4.5, 9], [4.5, 8], [-7.6, 6]]) for (let j = 0; j < n; j++) CROWD.push({ at: V(GATE.x + lx + (r() - 0.5) * 0.4, Y, GATE.z - 1.8 - j * 1.25), yaw: (r() - 0.5) * 0.4, photo: false });
  while (CROWD.length < 64) {
    const x = GATE.x + (r() - 0.5) * 40, z = GATE.z - 4 - r() * 28;
    if (x > GATE.x - 4 && x < GATE.x + 3 && z > GATE.z - 17) continue;   // keep his path clear
    if (Math.abs(x - GATE.x) < 9 && z > GATE.z - 3) continue;
    const photo = r() < 0.4;
    CROWD.push({ at: V(x, Y, z), yaw: photo ? (r() - 0.5) * 0.8 : r() * Math.PI * 2, photo });
  }
}

/* --------------------------------------------------------------- the events --- */

const T = {
  walk0: at(2) - 0.5, walk1: at(2, 1) + 0.3, tap: at(2, 1) + 0.9,
  foi: at(3) + 0.3, sixteen: at(3, 1) + 0.5, yearLater: at(4, 1) + 0.2, four: at(5) + 0.05,
  tag: at(6) + 0.2, tourists: at(6, 1) - 0.3,
};
// His cabin: on the near (east) line, so the camera can sit outside both lines and nothing crosses the lens.
const HOOK = nearestCabin(V(LINE_X[1], 62, -40), 1.8, -1);
let HERO = nearestCabin(V(LINE_X[1], 64, 20), at(6) + 1.5, -1);
if (HERO === HOOK) HERO = (HERO + 1) % NC;
/** Which cabin he's riding in at t (none while the story goes back to the start). */
const holderAt = (t) => (t < at(1) ? HOOK : t >= at(5) - 0.06 ? HERO : -1);
// Who is a commuter: the 16 cabins nearest the "sixteen" shot; a year later only four still are (his among them).
const SHOT_B = V(LINE_X[1], 58, -70);
const byNear = Array.from({ length: NC }, (_, k) => k).filter((k) => k !== HOOK && k !== HERO).sort((p, q) => cabinAt(p, T.sixteen + 1.2).p.distanceTo(SHOT_B) - cabinAt(q, T.sixteen + 1.2).p.distanceTo(SHOT_B));
const SIXTEEN = [...byNear.slice(0, 15), HERO];
const KEEP = [HERO, ...byNear.slice(12, 15)];
const GONE = SIXTEEN.filter((k) => !KEEP.includes(k));   // nearest first: they vanish one by one
// His cabin is the same orange one at both ends of the story, with clearer glass so his face reads.
const clearGlass = cabins[0].shell.material.clone(); clearGlass.opacity = 0.13;
for (const k of [HOOK, HERO]) { cabins[k].roofM.color.set('#ffb21f'); cabins[k].shell.material = clearGlass; }
// "A year later": the camera rides beside one commuter's cabin as his suit vanishes.
const TRACK = GONE[6];
const suitIn = (kk) => T.sixteen + SIXTEEN.indexOf(kk) * 0.08;
const suitOut = (kk) => T.yearLater + 0.35 + GONE.indexOf(kk) * 0.13;

// The £60,000,000 price tag, dangling under the hero cabin.
const tag = new THREE.Group(); cabins[HERO].pod.add(tag);
{
  const card = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.0), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6, map: tex(640, 246, (c, w, h) => { c.fillStyle = '#fff7df'; c.fillRect(0, 0, w, h); c.strokeStyle = '#16131f'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); c.fillStyle = '#16131f'; c.beginPath(); c.arc(46, h / 2, 16, 0, Math.PI * 2); c.fill(); c.fillStyle = '#c8261e'; c.font = '900 80px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('£60,000,000', w / 2 + 24, h / 2 + 4, w - 130); }) }));
  card.position.y = -4.6; tag.add(card);
  const back = card.clone(); back.rotation.y = Math.PI; back.position.z = -0.02; tag.add(back);   // reads the right way from behind too
  card.material.side = THREE.FrontSide;
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 4), new THREE.MeshStandardMaterial({ color: '#c8b88a' })); string.position.y = -2.3; tag.add(string);
  tag.position.y = -1.0;
}

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 46) => [V(px, py, pz), V(lx, ly, lz), fov];
/** The centre of cabin k's pod at t (the grip less the hanger). */
const podAt = (k, t) => cabinAt(k, t).p.add(V(0, -6.2, 0));
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  switch (`${i},${k}`) {
    // The hook: him, alone in a swinging cabin, the tag dangling, the O2 behind. Then in close as he looks round.
    case '0,0': { const c = podAt(HOOK, t); return P(c.x + 10 - 1.2 * u, c.y + 1.4, c.z + 8.5 - 1.0 * u, c.x - 0.6, c.y - 1.2, c.z - 0.6, 46); }
    case '0,1': { const c = podAt(HOOK, t); return P(c.x + 4.8, c.y + 1.0, c.z + 2.8 - 1.4 * u, c.x, c.y + 0.3, c.z, 40); }
    // The whole crossing from high in the south-east: the Clipper below, the DLR beyond.
    case '1,0': return P(210 - 20 * u, 150, -430, -60, 25, -20, 46);
    // The Greenwich station from its busy plaza side, bunting up for the Olympics.
    case '1,1': return P(58 - 6 * u, 24, STATION_Z[0] - 74, 0, 7, STATION_Z[0] - 22, 46);
    case '1,2': return P(36 - 8 * u, 8 + 4 * u, TOWER_Z[0] + 34 - 6 * u, 0, 62, TOWER_Z[0], 50);
    // The commuter tapping in, past the tourists' queues.
    case '2,0': { const c = commuter.position; return P(c.x + 0.3, 3.4, c.z - 4.5, c.x - 0.4, 2.5, c.z + 6, 44); }
    case '2,1': return P(GATE.x + 2.6, 3.6 - 0.15 * u, GATE.z + 5.5 - 0.9 * u, GATE.x + 0.1 + 0.3 * u, 2.8, GATE.z - 0.6 - 0.3 * u, 36);
    // The FOI form, over the line heading out across the river.
    case '3,0': return P(46 - 3 * u, 92 - 3 * u, -150, 0, 52, -30, 40);
    // Sixteen: a long lens down the east line, cabins (with suits) coming at us.
    case '3,1': case '4,0': { const d = t - at(3, 1); return P(22 - 0.5 * d, 50 + 0.3 * d, -135 + 1.0 * d, 6, 57, -40, 24); }
    // A year later: cabins sliding past close, the suits vanishing.
    case '4,1': { const { dir } = cabinAt(TRACK, t), c = podAt(TRACK, t), sd = dir > 0 ? -1 : 1; return P(c.x + sd * 10, c.y + 1.4, c.z - dir * (2 - 1.5 * u), c.x, c.y + 1.6, c.z, 40); }
    // "Four.": him, alone.
    case '5,0': { const c = podAt(HERO, t); return P(c.x + 6, c.y + 1.6, c.z - 2 + 0.5 * u, c.x, c.y + 1.4, c.z, 40); }   // he sits low, under the form
    // Back out to the tag ("the Dangleway"), then round so the tourists' cabins wave behind him.
    case '6,0': { const c = podAt(HERO, t); return P(c.x + 15, c.y + 1, c.z + 6, c.x, c.y - 2.6, c.z, 44); }
    case '6,1': { const c = podAt(HERO, t); return P(c.x + 17, c.y - 1, c.z - 7 + 2 * u, c.x - 3, c.y - 2.8, c.z + 1.5, 48); }
    // The tag, close; then his face.
    case '7,0': { const c = podAt(HERO, t); return P(c.x + 12, c.y - 5.2, c.z + 1.5 - u, c.x, c.y - 5.6, c.z, 46); }
    case '7,1': { const c = podAt(HERO, t); return P(c.x + 3.8, c.y + 0.9, c.z + 0.7, c.x, c.y + 0.75, c.z, 34); }
    // The question: a slow pull back from his shrug to him, the tag and the river.
    default: { const c = podAt(HERO, t), e = ease(t, a, a + 4.2); return P(c.x + 3.8 + 16 * e, c.y + 0.9 + 0.6 * e, c.z + 0.7 + 6 * e, c.x, c.y + 0.75 - 5.2 * e, c.z, 34 + 10 * e); }
  }
}
const W_OF = { '0,1': 1.4, '1,1': 1.6, '1,2': 1.3, '4,0': 0.5, '6,0': 0.9, '6,1': 1.6, '8,0': 1.0 };
const AROUND = { '1,1': V(10, 10, 0), '6,1': V(4, 3, 0) };
/** Cuts, about every three seconds through the middle; continuous moves at the start and the end. */
const CUTS = [[1, 0], [1, 2], [2, 0], [2, 1], [3, 0], [3, 1], [4, 1], [5, 0], [6, 0], [7, 0], [7, 1]].map(([i, k]) => at(i, k));
const cutAt = (tt) => CUTS.reduce((n, c) => n + (tt >= c - 1e-6 ? 1 : 0), 0);
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => W_OF[keyOf(m)] ?? 0.9;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  const same = (m1, m2) => cutAt(BEATS[m1].a) === cutAt(BEATS[m2].a);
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
  say(0.02, 'whoosh', 0.05, { pitch: 0.8 }); say(0.6, 'creak', 0.03, { pitch: 1.4 });
  say(at(0, 1) + 0.1, 'whoosh', 0.04);
  say(at(1) + 0.1, 'whoosh', 0.05, { pitch: 0.7 }); say(at(1, 1) + 0.4, 'pop', 0.04); say(at(1, 1) + 0.6, 'pop', 0.035, { pitch: 1.2 });
  say(at(1, 2) + 0.4, 'kaching', 0.05);
  for (let k = 0; k < 6; k++) say(T.walk0 + 0.4 + k * 0.42, 'tick', 0.03, { pitch: 0.55 });
  say(T.tap, 'click', 0.06, { pitch: 1.6 }); say(T.tap + 0.08, 'chime', 0.05, { pitch: 1568 });
  say(0.9, 'creak', 0.03, { pitch: 1.1 }); say(2.2, 'creak', 0.025, { pitch: 1.3 });
  say(T.foi, 'rustle', 0.07); say(T.foi + 0.35, 'slap', 0.05, { pitch: 0.9 });
  for (let k = 0; k < 16; k++) say(T.sixteen + k * 0.08, 'pop', 0.03, { pitch: 1 + (k % 4) * 0.08 });
  for (let k = 0; k < 12; k++) say(T.yearLater + 0.35 + k * 0.13, 'pop', 0.025, { pitch: 0.7 - k * 0.02 });   // the suits vanishing
  say(E(4) + 0.2, 'tick', 0.05, { pitch: 1.0 }); say(E(4) + 0.42, 'tick', 0.05, { pitch: 1.0 });   // a clock ticking in the pause
  say(T.four, 'thud', 0.12, { pitch: 0.5 }); say(E(5) + 0.15, 'boing', 0.06, { pitch: 0.55 });
  say(at(6) + 0.1, 'whoosh', 0.04); say(T.tag + 0.3, 'creak', 0.05, { pitch: 1.2 });
  say(at(6, 1) + 0.1, 'whoosh', 0.04); say(at(7) + 0.1, 'whoosh', 0.04); say(at(7, 1) + 0.15, 'thud', 0.07, { pitch: 0.6 });
  say(at(8) + 0.6, 'boing', 0.05, { pitch: 0.7 });   // his shrug
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '100px', right: '100px', top: '260px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '78px', lineHeight: '1.02', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `London's <span style="color:#ffd23a">£60 million</span><br>cable car 😳`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '26px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '117px', right: '117px', top: '290px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.86)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '70px', lineHeight: '1.12', boxShadow: '0 10px 30px rgba(0,0,0,.3)', maxWidth: '846px', boxSizing: 'border-box' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
// The Freedom of Information form, with the answer written in.
const form = el({ left: '160px', width: '760px', top: '290px', padding: '28px 34px 30px', background: '#fbf8ef', borderRadius: '10px', boxShadow: '0 18px 50px rgba(0,0,0,.35)', fontFamily: "'Arial', 'Noto Color Emoji', sans-serif", color: '#16131f', transformOrigin: '50% 0%', opacity: '0' });
el({ position: 'relative', background: '#1d3557', color: '#fff', fontWeight: '800', fontSize: '34px', padding: '12px 18px', borderRadius: '6px', textAlign: 'center' }, form, 'FREEDOM OF INFORMATION REQUEST');
el({ position: 'relative', marginTop: '18px', fontSize: '30px', fontWeight: '700' }, form, 'Regular commuters, in one week:');
const answer = el({ position: 'relative', marginTop: '6px', height: '150px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', fontSize: '140px', lineHeight: '150px' }, form);
const sixteenEl = el({ left: '0', right: '0', top: '0', color: '#1d3557' }, answer, '16');
const strike = el({ left: '290px', width: '190px', top: '72px', height: '14px', background: '#d8261a', transform: 'rotate(-14deg)', borderRadius: '7px', opacity: '0' }, answer);
const fourEl = el({ left: '0', right: '0', top: '0', color: '#d8261a', opacity: '0', transform: 'scale(0.5)' }, answer, '4');
const iconRow = el({ position: 'relative', marginTop: '6px', display: 'grid', gridTemplateColumns: 'repeat(8, 1fr)', justifyItems: 'center', rowGap: '4px' }, form);
const icons = Array.from({ length: 16 }, () => el({ position: 'relative', fontSize: '60px', lineHeight: '72px', fontFamily: FONT, opacity: '0' }, iconRow, '🧑‍💼'));
const yearTag = el({ position: 'relative', marginTop: '8px', textAlign: 'center', fontSize: '30px', fontWeight: '700', color: '#555' }, form, '');
const ask = el({ left: '0', right: '0', top: '1330px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '60px', color: '#fff' }, over, '<span style="display:inline-block;padding:16px 34px;border-radius:30px;background:rgba(22,26,36,.86)">Was it worth £60 million? 👇</span>');
const follow = followButton(over, { top: 1460, font: FONT });

/* ---------------------------------------------------------------- render --- */

const COVER = 1.0;
const UP = V(0, 1, 0);
function render(t) {
  const coverStill = t >= DURATION + 1;
  const tReal = t; t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4); void tReal;
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];

  // Cabins along the loop, swinging; who's aboard depends on the moment.
  const holder = holderAt(t);
  cabins.forEach((c, kk) => {
    const { p, dir } = cabinAt(kk, t);
    c.position.copy(p); c.rotation.set(0, dir > 0 ? 0 : Math.PI, 0);
    const dangle = kk === holder ? 1.3 : 1;
    c.swing.rotation.set(Math.sin(t * 1.3 + kk) * 0.035 * dangle, 0, Math.sin(t * 0.9 + kk * 1.7) * 0.05 * dangle);
    // A suit pops on for the first year's sixteen; most pop off again a year later.
    const lonely = kk === HOOK || kk === HERO;
    let sq = 0;
    if (SIXTEEN.includes(kk) && !lonely) sq = Math.min(pop(t, suitIn(kk), 0.25), KEEP.includes(kk) ? 9 : 1 - ease(t, suitOut(kk), suitOut(kk) + 0.18));
    c.suit.visible = sq > 0.01; c.suit.scale.setScalar(Math.max(0.001, sq));
    const tour = t > T.tourists && !lonely;
    c.tourists.forEach((p2, j) => { p2.visible = tour; p2.scale.setScalar(Math.max(0.001, pop(t, T.tourists + ((kk + j) % 5) * 0.08, 0.25))); p2.arm.rotation.z = -2.4 - 0.4 * Math.sin(t * 8 + kk + j); });
  });
  // Him and his price tag ride whichever cabin is his at the moment.
  tag.visible = rider.visible = holder >= 0;
  if (holder >= 0) {
    const pod = cabins[holder].pod;
    if (tag.parent !== pod) pod.add(tag);
    if (rider.parent !== pod) pod.add(rider);
  }
  tag.rotation.set(Math.sin(t * 1.7) * 0.12, -Math.PI / 2 + Math.sin(t * 1.1) * 0.25, Math.sin(t * 2.2) * 0.25);   // faces +x (the cabin is turned round), swinging
  {
    rider.rest(); rider.position.set(0, -0.86, 0); rider.rotation.y = -Math.PI / 2;   // facing +x in the world
    const look = Math.sin(t * 1.4);
    if (t < at(0, 1)) { rider.face('flat'); rider.head.rotation.y = 0.3 * look; rider.look(look, 0); }
    else if (t < at(1)) { rider.face('puzzled'); rider.head.rotation.y = 0.55 * Math.sin(t * 2.1); rider.look(Math.sin(t * 2.1) * 1.4, 0); }
    else if (t < at(6)) { rider.face('flat'); rider.head.rotation.x = 0.18; rider.look(0, -0.8); }
    else if (t < at(7, 1)) { rider.face('flat'); rider.head.rotation.y = -0.5 + 0.15 * look; rider.look(-1.2, 0); }   // watching the tourists wave
    else {
      rider.face('puzzled'); rider.look(0, 0.2);
      rider.shrug(ease(t, at(8) + 0.45, at(8) + 0.8) * (1 - ease(t, at(8) + 2.6, at(8) + 3.0)));
    }
    if (t % 3.1 < 0.12) rider.blink(1);
  }

  // The commuter: walking up to the gates, tapping his card, the light going green.
  {
    commuter.rest(); commuter.visible = t > T.walk0 - 0.3 && t < at(3) + 0.5;
    const from = GATE.clone().add(V(-1.2, 0, -12)), to = GATE.clone().add(V(0.55, 0, -1.4));
    const q = ease(t, T.walk0, T.walk1);
    commuter.position.copy(from.clone().lerp(to, q)).setY(1.8);
    const tapQ0 = ease(t, T.tap - 0.6, T.tap - 0.2) * (1 - ease(t, T.tap + 0.6, T.tap + 1.0));
    commuter.rotation.y = Math.atan2(to.x - from.x, to.z - from.z) - 0.4 * tapQ0;   // turns a little towards the reader
    if (q > 0 && q < 1) commuter.walk(t, 0.45);
    const tapQ = ease(t, T.tap - 0.45, T.tap) * (1 - ease(t, T.tap + 0.6, T.tap + 1.0));
    const arm = commuter.arms[0]; arm.shoulder.rotation.set(-1.15 * tapQ, 0, 0.12 * tapQ); arm.elbow.rotation.set(-0.5 * tapQ, 0, 0);
    commuter.face(t > T.tap ? 'smile' : 'flat');
  }
  readerLight.visible = t > T.tap && t < T.tap + 1.6;

  // Tourists on the plaza: shuffling queues, people taking photos of the cabins.
  CROWD.forEach((c, n) => crowd.pose(n, { at: c.at.clone().add(V(Math.sin(t * 0.7 + n) * 0.08, 0, 0)), yaw: c.yaw + Math.sin(t * 0.5 + n * 1.3) * 0.15, reach: c.photo ? 0.85 : 0, lean: c.photo ? -0.12 : 0 }));
  crowd.commit();
  // The Clipper and the DLR keep moving.
  boat.position.set(140 - 9 * t, 0, 60); boat.position.y = Math.sin(t * 1.6) * 0.12;
  dlr.train.position.x = -320 + 20 * t;

  // The camera.
  const [p, l, f] = smoothCamera(t);
  camera.position.copy(p); camera.lookAt(l);
  camera.fov = f; const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.01, 0.05, 1.5); camera.far = 6000; camera.updateProjectionMatrix();
  const half = clamp(dist * 0.8, 6, 260);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(SUN, Math.max(200, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: half * 6 + 600 }); sc.updateProjectionMatrix(); }
  land.water.normalMap.offset.set(t * 0.004, t * 0.002);
  void UP;

  // Words.
  headline.style.opacity = String(coverStill ? 1 : 1 - ease(t, 2.4, 2.7));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 0) ch = ['🎡 from the O2, over the Thames', pop(t, a + 0.3)];
    else if (i === 1 && k === 2) ch = ['💷 £60 million', pop(t, a + 0.4)];
    else if (i === 2 && k === 1) ch = ['💳 a discount for regulars', pop(t, a + 0.4)];
    else if (i === 6 && k === 0) ch = ['🤣 "the Dangleway"', pop(t, a + 0.6)];
    else if (i === 7 && k === 0) ch = ['💷 £60,000,000', pop(t, a + 0.1)];
    else if (i === 7 && k === 1) ch = ['👔 4 commuters', pop(t, a + 0.1)];
  }
  chipShow(...ch);
  // The FOI form: slides in; 16 written in; "a year later"; 16 struck out, 4 slammed in; then away.
  const fq = coverStill ? 0 : ease(t, T.foi, T.foi + 0.35) * (1 - ease(t, at(6) - 0.4, at(6) - 0.05));
  form.style.opacity = String(fq); form.style.transform = `translateY(${(1 - fq) * -80}px) rotate(${-2 + 2 * fq}deg) scale(${0.9 + 0.1 * fq})`;
  const counted = SIXTEEN.filter((_, n) => t >= T.sixteen + n * 0.08).length;
  sixteenEl.style.opacity = counted ? '1' : '0'; sixteenEl.innerHTML = String(Math.max(1, counted));
  icons.forEach((ic, n) => {
    const qi = pop(t, T.sixteen + n * 0.08, 0.22), gone = n >= 4 ? ease(t, T.yearLater + 0.35 + (n - 4) * 0.13, T.yearLater + 0.35 + (n - 4) * 0.13 + 0.2) : 0;
    ic.style.opacity = String(Math.min(1, qi) * (1 - 0.82 * gone)); ic.style.filter = gone > 0.5 ? 'grayscale(1)' : '';
    ic.style.transform = `translateY(${gone * 14}px) scale(${Math.max(0.01, qi) * (1 - 0.25 * gone)})`;
  });
  yearTag.innerHTML = t > T.yearLater ? '…the same week, a year later' : 'first year';
  strike.style.opacity = String(ease(t, T.four - 0.05, T.four + 0.05));
  const f4 = pop(t, T.four, 0.25);
  fourEl.style.opacity = String(Math.min(1, f4)); fourEl.style.transform = `translateX(${170 * Math.min(1, f4)}px) scale(${Math.max(0.5, f4)})`;
  sixteenEl.style.transform = t > T.four ? `translateX(${-110 * ease(t, T.four, T.four + 0.2)}px)` : '';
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
  music: { mood: 'whimsy', seed: 2012, level: 0.26, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(3, 1), kind: 'device' }, { start: at(3, 1), end: at(6), kind: 'reveal' }, { start: at(6), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), cover: COVER, hero: HERO, hook: HOOK, L: +L.toFixed(1) },
});
