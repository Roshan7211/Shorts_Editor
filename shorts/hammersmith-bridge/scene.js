/*
 * "22,000 cars a day. Now zero.": Hammersmith Bridge, London (Roshan, 21 Nov 2026: build the researched story with
 * realistic, strong visuals, better than the earlier videos). Photographic: a physical sky, PBR iron / stone / brick /
 * asphalt, a murky Thames that mirrors the bridge, brick terraces and plane trees. Voice from 0.0 s, no captions,
 * a moving camera, a hard cut only between places.
 *
 * Lines (script.js):
 *   0  traffic crosses the bridge; "22,000 CARS A DAY"             1  the same road, empty, the gate shut; "0"
 *   2  a crack in an iron foot (close), then back to the tower     3  the gate swings shut; a taxi stops
 *   4  fences close the footways; the tower from the river          5  a pile of gold coins grows to "£40M+"
 *   6  the pile grows to £140M, £250M, £300M                        7  three signposts, arrows spinning: who pays?
 *   8  the three point at each other, a circle                      9  a toll gate: a car pays, the boom lifts
 *   10 £50M+ in coins at the barrier; a taxi stops, honks           11 slow aerial over the empty bridge
 *   12 walkers and a cyclist cross on the footway                   13 the toll gate, the question, the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { makeSky } from './sky.js';
import { DECK, LAND, TX, LEG_Z, BANK, buildPark, buildBridge, buildCrack, buildWater, mirrorOf, buildLand, buildBank, buildGate, buildFence, buildCoins, buildPost, buildToll, buildEight, buildCone } from './world.js';
import { buildBus, buildTaxi, buildHatch, buildSaloon, buildVan, buildBike } from './cars.js';
import { toyPerson } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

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
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);
const endOf = (i) => E(i);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 40, tint: '#e9eef5', backdrop: ['#5f93d6', '#cfe0f0'], envIntensity: 0.7,
  hemi: ['#dfeaff', '#6a7a56', 0.34], key: { color: '#fff0d8', intensity: 4.2, position: [-300, 200, -100] }, shadow: 120,
  lens: null, bloom: null, ao: { radius: 0.8, thickness: 2.5, blend: 0.55 }, softShadows: true, shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.14, aberration: 0, warmth: 0.03, saturation: 1.06, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.9;
camera.near = 0.3; camera.far = 4000; camera.updateProjectionMatrix();
scene.add(light.target);
// A clear, sunny day: low turbidity, blue far fog (no white haze), the sun behind the camera on the Hammersmith side.
const sky = makeSky(renderer, { elevation: 33, azimuth: 222, turbidity: 0.6, rayleigh: 3.6, mie: 0.001, cover: 0.24, seed: 7 });
scene.backgroundIntensity = 0.8; scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.62;
scene.fog = new THREE.Fog('#9dbfe6', 420, 3000);
const SUN = sky.sun.clone().multiplyScalar(700);
light.shadow.bias = -0.0002; light.shadow.normalBias = 0.25;

/* ---------------------------------------------------------------- the world --- */

const world = new THREE.Group();
const bridge = buildBridge(); world.add(bridge);
world.add(buildLand()); world.add(buildBank()); world.add(buildPark());
scene.add(world);
scene.add(mirrorOf(world));
const water = buildWater(); scene.add(water);
const bed = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#27322b', fog: true })); bed.position.y = -2.5; scene.add(bed);
const eight = buildEight(); scene.add(eight);

// Traffic: two lanes (UK: nose +x on the -z side), a mix of buses, cabs and cars, spaced along the road.
const MIX = [buildBus, buildTaxi, buildHatch, buildSaloon, buildTaxi, buildVan, buildHatch, buildBus, buildSaloon, buildTaxi, buildHatch, buildVan];
const COLOURS = ['#5b7fa6', '#a63d40', '#e8e6df', '#2f5d3a', '#c9a227', '#6b4c8a', '#d8d8d8', '#27496d'];
const traffic = [];
for (let lane = 0; lane < 2; lane++) for (let n = 0; n < 20; n++) {
  const make = MIX[(n * 5 + lane * 3) % MIX.length], car = make === buildHatch || make === buildSaloon || make === buildVan ? make(COLOURS[(n * 3 + lane) % COLOURS.length]) : make();
  scene.add(car); traffic.push({ car, dir: lane ? -1 : 1, z: lane ? 2.35 : -2.35, x0: -250 + n * 25 + (lane ? 11 : 0), v: 8 + (n % 3) * 0.7 });
}
// The cars the story follows.
const taxi = buildTaxi(), hatch = buildHatch('#c9622b'); scene.add(taxi, hatch);

// The gate across the road, the fences across the footways (hinged at the railings), the toll gate.
const GATE_X = -108;
const gate = buildGate(); const gatePivot = gate.pivot; gatePivot.position.set(GATE_X, DECK, 4.3); scene.add(gatePivot);
const fences = [1, -1].map((s) => { const w = new THREE.Group(); w.position.set(GATE_X - 0.3, DECK, s * 7.6); const f = buildFence(); f.rotation.y = Math.PI / 2; f.position.z = -s * 1.7; w.add(f); scene.add(w); return { w, s }; });
const toll = buildToll(); toll.position.set(-136, DECK, 0); toll.rotation.y = 0; scene.add(toll);
const cones = [-4.5, -3.0, -1.5].map((z) => { const c = buildCone(); c.position.set(GATE_X + 2.2, DECK, z); scene.add(c); return c; });

// The money: a pile for the cost, a smaller one at the barrier for what is spent.
const pileA = buildCoins(); pileA.position.set(132, LAND, -36); scene.add(pileA);
const pileB = buildCoins(80); pileB.position.set(-99, DECK, -1.8); scene.add(pileB);
const parked = buildTaxi(); parked.position.set(119, LAND, -28); parked.rotation.y = Math.PI / 2; scene.add(parked);

// The three signposts of who pays.
const POSTS = [V(152, LAND, 32.5), V(158.5, LAND, 43.75), V(145.5, LAND, 43.75)];
const posts = [buildPost('COUNCIL', '#f0eee6'), buildPost('TfL', '#f0eee6'), buildPost('GOVERNMENT', '#f0eee6')];
posts.forEach((p, i) => { p.position.copy(POSTS[i]); scene.add(p); });

// Pedestrians and a cyclist for the ending, and the crack in the iron foot.
const COATS = ['#3d4f63', '#6b3f3a', '#4a5a3d', '#2f2f35', '#7a6a58'];
const walkers = Array.from({ length: 5 }, (_, k) => { const p = toyPerson(k + 2, COATS[k]); p.scale.setScalar(2.6); scene.add(p); return p; });
const bike = buildBike('#c0392b'), rider = toyPerson(8, '#7a2f2a'); rider.scale.setScalar(2.6); scene.add(bike, rider);
const crack = buildCrack(); crack.position.set(-TX, DECK + 0.95, LEG_Z - 1.51); crack.rotation.y = Math.PI; scene.add(crack);
const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineWidth = 26; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke(); g.lineWidth = 16; g.strokeStyle = '#ff2d2d'; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
ring.renderOrder = 10; ring.position.copy(crack.position).add(V(0, 0, -0.1)); scene.add(ring);

/* -------------------------------------------------------------- the camera --- */

/** A shot: from time a, the camera moves through keys [t, position, look-at, fov]. */
const shot = (a, ...keys) => ({ a, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const SHOTS = [
  // 0 the traffic: along the road at deck level, then the whole bridge in perspective.
  shot(0, [0, [-194, 17, 0.4], [-84, 13, 0], 40], [at(0, 1), [-150, 15.5, 0.4], [-72, 14.5, 0], 42]),
  shot(at(0, 1), [at(0, 1), [-168, 36, 82], [-20, 13, 0], 46], [at(1), [-178, 40, 92], [-6, 13, 0], 46]),
  // 1 now: the same road, empty.
  shot(at(1), [at(1), [-212, 14.5, -0.6], [-60, 15, 0], 38], [at(2), [-186, 12.5, -0.6], [-60, 14, 0], 38]),
  // 2 the crack, then back to the tower.
  shot(at(2), [at(2), [-70.5, 10.2, -1.8], [-72, 8.9, 6.3], 34], [at(2, 1), [-71.0, 9.8, 1.0], [-72, 8.9, 6.3], 32], [E(2) + 0.1, [-47, 14, -30], [-72, 12, 4], 50]),
  // 3 the gate shuts.
  shot(at(3), [at(3), [-84, 11.8, 1.0], [-111, 9.7, -0.5], 42], [at(4), [-88, 11.8, 0.4], [-111, 9.7, -0.5], 42]),
  // 4 the fences close; then the tower from the river.
  shot(at(4), [at(4), [-124, 19, 3], [-108, 9.3, 0], 46], [at(4, 1), [-118, 17, 4], [-108, 9.3, 0], 46]),
  shot(at(4, 1), [at(4, 1), [-44, 6, 56], [-72, 15, 6], 46], [at(5), [-52, 9, 48], [-72, 16, 6], 46]),
  // 5-6 the coins grow: close, then up and back.
  shot(at(5), [at(5), [98, 13, -50], [132, 8, -36], 44], [E(5), [96, 14, -54], [132, 9, -36], 46], [at(6, 1), [86, 28, -70], [132, 18, -36], 52], [E(6) + 0.2, [76, 40, -86], [132, 21, -36], 56]),
  // 7-8 the signposts.
  shot(at(7), [at(7), [119, 13.5, 40], [152, 9, 40], 42], [E(8) + 0.1, [116, 16, 38], [152, 9, 40], 44]),
  // 9 the toll gate.
  shot(at(9), [at(9), [-168, 11.2, -13], [-134, 10, 1.4], 44], [E(9) + 0.1, [-160, 11, -12], [-134, 10, 1.4], 44]),
  // 10 the money at the barrier.
  shot(at(10), [at(10), [-62, 11, 5.5], [-106, 10.4, -1], 42], [E(10) + 0.1, [-68, 10.6, 5], [-106, 10.4, -1], 42]),
  // 11 a slow aerial over the empty bridge.
  shot(at(11), [at(11), [-216, 24, 0], [-60, 12, 0], 46], [E(11) + 0.2, [-234, 54, 0], [-40, 10, 0], 52]),
  // 12 the walkers on the footway.
  shot(at(12), [at(12), [-103.6, 11.4, 0.1], [-72, 12.3, 0.8], 40], [E(12) + 0.15, [-100.6, 11.5, 0.1], [-72, 12.3, 0.8], 40]),
  // 13 the question: the bridge and the toll gate from above.
  shot(at(13), [at(13), [-186, 44, 70], [-70, 12, -10], 48], [END + 2, [-198, 54, 84], [-58, 12, -8], 50]),
];
const shotId = (t) => { let n = 0; while (n + 1 < SHOTS.length && SHOTS[n + 1].a <= t) n++; return n; };
function rawCamera(t) {
  const s = SHOTS[shotId(t)], k = s.keys;
  let n = 0; while (n + 1 < k.length - 1 && k[n + 1].t <= t) n++;
  const a = k[n], b = k[Math.min(n + 1, k.length - 1)];
  const u = b.t > a.t ? clamp(prog(t, a.t, b.t)) : 1, e = 0.6 * u + 0.4 * smooth(u);
  return [a.p.clone().lerp(b.p, e), a.l.clone().lerp(b.l, e), lerp(a.f, b.f, e)];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);

/* ---------------------------------------------------------------- the story --- */

const T = {
  cut: at(1),                                  // the cars vanish: the empty road
  gateShut: at(3) + 0.55, fenceShut: at(4) + 0.5, fenceOpen: at(12) - 0.05,
  tollGo: at(9, 1) + 0.15,
};
/** The pile's height in coins (each is one million pounds) at t. */
function coinsA(t) {
  if (t < at(5)) return 0;
  const a = 40 * ease(t, at(5) + 0.1, at(5, 1) + 0.9);
  const b = 100 * ease(t, at(6) + 0.2, at(6, 1) - 0.15), c = 110 * ease(t, at(6, 1) + 0.1, at(6, 2) - 0.1), d = 50 * ease(t, at(6, 2) + 0.1, E(6) - 0.2);
  return a + b + c + d;                        // 40 -> 140 -> 250 -> 300
}
const spentB = (t) => 50 * ease(t, at(10) + 0.1, at(10, 1) - 0.2);

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.05, 'whoosh', 0.06, { pitch: 0.9 }); say(0.9, 'honk', 0.04, { pitch: 1.2 }); say(at(0, 1) + 0.1, 'whoosh', 0.05); say(at(0, 2) + 0.15, 'honk', 0.04, { pitch: 0.9 });
  say(at(1), 'thud', 0.12, { pitch: 0.5 }); say(at(1, 1) + 0.25, 'chime', 0.04, { pitch: 392 });
  say(at(2) + 0.2, 'glass', 0.05, { pitch: 0.7 }); say(at(2) + 0.45, 'clack', 0.08, { pitch: 0.5 }); say(at(2, 1) + 0.3, 'creak', 0.07, { dur: 0.8, pitch: 0.6 });
  say(T.gateShut, 'thud', 0.16, { pitch: 0.45 }); say(T.gateShut + 0.03, 'clack', 0.08, { pitch: 0.7 }); say(at(3) + 1.5, 'honk', 0.05, { pitch: 0.8 }); say(at(3) + 1.65, 'trombone', 0.04);
  say(T.fenceShut, 'clack', 0.09, { pitch: 0.8 }); say(T.fenceShut + 0.22, 'clack', 0.09, { pitch: 0.7 }); say(at(4, 1) + 0.2, 'creak', 0.09, { dur: 1.2, pitch: 0.5 });
  for (let k = 0; k < 8; k++) say(at(5) + 0.15 + k * 0.17, 'kaching', 0.03, { pitch: 0.9 + k * 0.05 });
  say(at(5, 1) + 0.9, 'kaching', 0.08, { pitch: 1.1 });
  for (let k = 0; k < 10; k++) say(at(6) + 0.3 + k * 0.1, 'tick', 0.035, { pitch: 1 + k * 0.04 });
  say(at(6, 1) + 0.15, 'kaching', 0.07); say(at(6, 2) + 0.15, 'kaching', 0.08, { pitch: 1.2 }); say(at(6, 2) + 1.2, 'trombone', 0.05);
  say(at(7) + 0.15, 'boing', 0.06, { pitch: 1.1 }); say(at(7, 1) + 0.15, 'boing', 0.05, { pitch: 0.9 });
  say(at(8) + 0.3, 'pop', 0.07, { pitch: 1.0 }); say(at(8) + 1.15, 'pop', 0.07, { pitch: 1.2 }); say(at(8, 1) + 0.0, 'pop', 0.07, { pitch: 1.4 }); say(at(8, 1) + 1.2, 'chime', 0.04, { pitch: 659 });
  say(at(9) + 1.2, 'click', 0.08); say(at(9) + 1.25, 'kaching', 0.06); say(T.tollGo, 'whoosh', 0.05); say(T.tollGo + 0.9, 'click', 0.06);
  for (let k = 0; k < 8; k++) say(at(10) + 0.2 + k * 0.17, 'kaching', 0.03, { pitch: 0.9 + k * 0.05 });
  say(at(10, 1) + 1.2, 'honk', 0.07, { pitch: 0.9 }); say(at(10, 1) + 1.5, 'honk', 0.06, { pitch: 0.85 }); say(E(10) - 0.1, 'trombone', 0.05);
  say(at(11) + 0.2, 'creak', 0.05, { dur: 1.0, pitch: 0.5 }); say(at(11, 1) + 0.3, 'thud', 0.08, { pitch: 0.5 });
  for (let k = 0; k < 8; k++) say(at(12) + 0.1 + k * 0.28, 'tick', 0.03, { pitch: 1.6 + (k % 2) * 0.1 }); say(at(12) + 1.0, 'chime', 0.05, { pitch: 1047 });
  say(at(13) + 0.2, 'click', 0.07); say(at(13, 1) + 0.2, 'kaching', 0.05); say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `22,000 cars<br>a day. Now:<br><span style="color:#ff4a4a">zero</span> 🚫`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const place = el({ left: '0', right: '0', top: '560px', textAlign: 'center', opacity: '0' });
el({ position: 'relative', display: 'inline-block', padding: '12px 30px', borderRadius: '26px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '46px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, place, '📍 Hammersmith Bridge, London');
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);
const money = (n) => `£${Math.round(n).toLocaleString('en-GB')}M`;

/* ---------------------------------------------------------------- render --- */

const COVER = at(0, 1) + 0.55;
const look = new THREE.Vector3(), tmp = new THREE.Vector3();
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = afterEnd ? Q : beat.i, k = afterEnd ? 0 : beat.k;

  // The camera: the shot's path, rounded by a short average inside the shot (never across a cut).
  const id = shotId(t), p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  p.y = Math.max(p.y, 1.2);
  camera.position.copy(p); look.copy(l); camera.lookAt(look);
  if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
  const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.012, 0.08, 1.5); camera.updateProjectionMatrix();
  const half = clamp(dist * 0.62, 8, 260);
  light.target.position.copy(l); light.position.copy(l).add(SUN.clone().setLength(Math.max(260, half * 2.4)));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.5) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 6 + 500 }); sc.updateProjectionMatrix(); }
  water.userData.flow(t);

  // The river: a rowing eight goes by.
  eight.position.set(34, 0.0, -90 + ((t * 5.5) % 260)); eight.row(t);

  // Traffic: only until the cut to the empty road.
  const flowing = !coverStill ? t < T.cut : true;
  traffic.forEach((c, j) => {
    c.car.visible = flowing;
    if (!flowing) return;
    const span = 520, x = -260 + ((((c.x0 + 260 + c.dir * c.v * t) % span) + span) % span);
    c.car.position.set(x, DECK + 0.02, c.z); c.car.rotation.y = c.dir > 0 ? 0 : Math.PI;
  });

  // The gate: open (along the road edge) until it swings shut for the story; shut in the "now" shots.
  const shutNow = t >= at(1) && t < at(3) - 0.05 ? 1 : t < at(3) ? 0 : ease(t, T.gateShut - 0.5, T.gateShut + 0.15);
  gatePivot.rotation.y = lerp(Math.PI * 1.5, Math.PI, t >= at(3) ? shutNow : (t >= at(1) ? 1 : 0));
  gate.lamp.material.emissiveIntensity = t >= at(3) || (t >= at(1) && t < at(3)) ? 0.6 + 0.9 * (Math.sin(t * 7) > 0 ? 1 : 0) : 0.1;
  const fenceClosed = t >= T.fenceShut && t < T.fenceOpen ? ease(t, T.fenceShut - 0.45, T.fenceShut + 0.1) : t >= T.fenceOpen ? 1 - ease(t, T.fenceOpen, T.fenceOpen + 0.6) : 0;
  fences.forEach(({ w, s }) => { w.rotation.y = lerp(s * Math.PI / 2, 0, fenceClosed); });
  cones.forEach((c) => { c.visible = t >= at(1); });

  // The crack: only in line 2.
  const crackOn = !coverStill && t >= at(2) - 0.05 && t < E(2) + 0.3;
  crack.visible = ring.visible = crackOn;
  if (crackOn) {
    crack.material.emissiveIntensity = 0.35 + 0.4 * Math.sin(t * 6) * ease(t, at(2), at(2) + 0.4);
    ring.visible = t < at(2, 1) - 0.1;
    ring.scale.setScalar(1.7 * (1 + 0.08 * Math.sin(t * 9)) * ease(t, at(2), at(2) + 0.25));
  }

  // The taxi: in line 3 it comes to the shut gate; in line 10 it comes to the barrier and honks.
  taxi.visible = false;
  if (!coverStill && t >= at(3) - 0.1 && t < at(4)) {
    const x = lerp(-146, -113.2, ease(t, at(3), at(3) + 2.05)); taxi.position.set(x, DECK + 0.02, -2.3); taxi.rotation.y = 0; taxi.visible = true;
  } else if (!coverStill && t >= at(10) + 0.2 && t < at(11)) {
    // Line 10: a cab on the bridge drives to the shut gate, stops, and honks (it can't cross).
    const x = lerp(-62, -104.0, ease(t, at(10) + 0.2, at(10, 1) + 1.0)); taxi.position.set(x, DECK + 0.02, 2.3); taxi.rotation.y = Math.PI; taxi.visible = true;
  }
  // The toll: the hatchback pulls up, pays, the boom lifts, it goes; then the boom keeps rising and falling.
  hatch.visible = false;
  let boom = 0;
  if (!coverStill && t >= at(9) - 0.1 && t < at(10)) {
    const hx = t < T.tollGo ? lerp(-176, -138.6, ease(t, at(9), at(9) + 1.5)) : lerp(-138.6, -123, ease(t, T.tollGo + 0.35, T.tollGo + 2.2));
    hatch.position.set(hx, DECK + 0.02, -2.3); hatch.rotation.y = 0; hatch.visible = true;
    boom = ease(t, T.tollGo, T.tollGo + 0.45) * (1 - ease(t, T.tollGo + 1.6, T.tollGo + 2.05));
  } else if (t >= at(13) || coverStill) boom = 0.5 + 0.5 * Math.sin((t - at(13)) * 2.6);
  toll.boom.rotation.x = boom * 1.25;
  toll.visible = coverStill ? false : t >= at(9) - 0.2;

  // The money.
  const nA = coverStill ? 0 : coinsA(t);
  pileA.coins.count = Math.round(nA); pileA.visible = nA > 0.4 && t < at(7);
  parked.visible = pileA.visible;
  const nB = coverStill ? 0 : spentB(t);
  pileB.coins.count = Math.round(nB); pileB.visible = nB > 0.4 && t < at(11);

  // The signposts: arrows spin without agreeing (line 7), then settle in a circle (line 8).
  const TURN = POSTS.map((from, j) => { const to = POSTS[(j + 1) % 3]; return Math.atan2(-(to.z - from.z), to.x - from.x); });
  posts.forEach((post, j) => {
    const settle = ease(t, at(8) - 0.1, at(8) + 0.5);
    const wobble = (1 - settle) * (Math.sin(t * (2.6 + j * 0.9) + j * 2) * 2.4 + t * (j % 2 ? 1.4 : -1.1));
    post.arm.rotation.y = TURN[j] * settle + wobble;
    const named = [at(8) + 0.1, at(8) + 0.9, at(8, 1) - 0.2][j];
    post.scale.setScalar(1 + 0.12 * Math.max(0, Math.sin(clamp(prog(t, named, named + 0.45)) * Math.PI)));
  });

  // The walkers and the cyclist (line 12).
  const w0 = at(12);
  walkers.forEach((w, j) => {
    w.visible = t >= w0 - 0.1 && t < at(13);
    const dir = j < 3 ? 1 : -1, x0 = j < 2 ? -74 + j * 2.6 : j < 3 ? -66 : -58 + (j - 3) * 3.6, x = x0 + dir * 1.45 * (t - w0);
    w.still(); w.position.set(x, DECK + 0.05, dir > 0 ? 5.5 + (j % 2) * 0.5 : -5.2 + (j % 2) * 0.5); w.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; w.walk(t * 0.9 + j, 0.5);
  });
  { const on = t >= w0 - 0.1 && t < at(13), bx = -98 + 5.4 * (t - w0);
    bike.visible = rider.visible = on;
    bike.position.set(bx, DECK + 0.05, 3.1); bike.rotation.y = 0;
    rider.still(); rider.position.set(bx - 0.12, DECK + 0.05 + 0.14, 3.1); rider.rotation.y = Math.PI / 2; rider.legs[0].rotation.x = Math.sin(t * 9) * 0.6; rider.legs[1].rotation.x = -Math.sin(t * 9) * 0.6; rider.arms.forEach((a) => a.rotation.set(-1.1, 0, 0)); }

  // Words.
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, at(1) + 0.05, at(1) + 0.35));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1) ch = ['🚗 0 cars', pop(t, beat.a + 0.15)];
    else if (i === 2 && k === 0) ch = ['🔍 tiny cracks', pop(t, beat.a + 0.2)];
    else if (i === 2 && k === 1) ch = ['🦶 old iron feet', pop(t, beat.a + 0.1)];
    else if (i === 3) ch = ['🚧 shut to cars', pop(t, T.gateShut - 0.1)];
    else if (i === 4 && k === 0) ch = ['🚧 shut to everyone', pop(t, beat.a + 0.35)];
    else if (i === 4 && k === 1) ch = ['⚠️ could collapse', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 0) ch = ['🔧 the first guess', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 1) ch = [`💷 ${money(Math.max(nA, 1))}+`, pop(t, beat.a + 0.1)];
    else if (i === 6) ch = [`💷 ${money(nA)}`, pop(t, at(6) + 0.1)];
    else if (i === 7) ch = ['🤷 who pays?', pop(t, beat.a + 0.2)];
    else if (i === 8 && k === 0) ch = ['🏛️ 🚇 🇬🇧', pop(t, beat.a + 0.2)];
    else if (i === 8 && k === 1) ch = ['➗ three ways', pop(t, beat.a + 0.1)];
    else if (i === 9 && k === 0) ch = ['💸 its share', pop(t, beat.a + 0.3)];
    else if (i === 9 && k === 1) ch = ['🪙 a toll?', pop(t, beat.a + 0.1)];
    else if (i === 10 && k === 0) ch = [`💸 ${money(Math.max(nB, 1))}+ spent`, pop(t, beat.a + 0.15)];
    else if (i === 10 && k === 1) ch = ['🚗 still shut', pop(t, beat.a + 0.2)];
    else if (i === 11) ch = ['🔒 maybe never', pop(t, beat.a + 0.2)];
    else if (i === 12) ch = ['🚶 🚴 allowed', pop(t, beat.a + 0.15)];
  }
  // The place is named on screen from the first frame, under the headline, then tucked under the chips until line 3.
  place.style.top = `${lerp(560, 405, coverStill ? 0 : ease(t, at(1) + 0.1, at(1) + 0.5))}px`;
  place.style.opacity = String(coverStill ? 1 : (t < at(3) - 0.2 ? 1 : 1 - ease(t, at(3) - 0.2, at(3) + 0.15)));
  chipShow(...ch);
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
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'lofi', seed: 2019, level: 0.6, warm: true, scenes: [{ start: 0, end: at(1), kind: 'hero' }, { start: at(1), end: at(5), kind: 'device' }, { start: at(5), end: at(9), kind: 'statement' }, { start: at(9), end: at(12), kind: 'reveal' }, { start: at(12), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2) },
});
