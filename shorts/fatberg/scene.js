/*
 * "Planet Sewer: the fatberg", told as a wildlife documentary about a terrible creature (17 Nov 2026). Everything
 * new for the channel: a hushed documentary narrator, field-guide cards instead of chips, a night-vision trail
 * cam, a flush-cam ride down the soil pipe, an X-ray Whitechapel Road with a ghost Tower Bridge and eleven
 * double-deckers, a predator's-eye view of the workers, a museum "in captivity", a zoo-style webcam, and an ending
 * that loops back to the start. Strings-and-cello music played straight; a wet soundscape.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky, noise } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildFarmer } from './person.js';
import { buildCrowd } from './crowd.js';
import { BATH, FAT, HUNT, HUNT_R, MUSEUM, PIPE_R, RIVER, SEWER, STREET, STREET_DEPTH, buildRiver, buildSalmon, buildBathroom, buildBus, buildFatberg, buildFlies, buildHammer, buildHand, buildHuntTunnel, buildMuseum, buildPipe, buildSewer, buildStreet, buildWipe, pipeCurve } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.2, pauses: { 1: 0.25, 3: 0.35, 4: 0.5, 7: 0.3, 9: 0.3, 10: 0.3 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.6;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.4) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);
const endOf = (i, k = 0) => { const n = BEATS.findIndex((b) => b.i === i && b.k === k); return BEATS[n].b; };

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 46, tint: '#f3efe6', backdrop: ['#4f8fdf', '#8dbcef'], envIntensity: 0.6,
  hemi: ['#fff4e6', '#4a4038', 0.3], key: { color: '#fff1da', intensity: 3.0, position: [20, 40, 30] }, shadow: 20,
  lens: null, bloom: null, ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.015, vignette: 0.24, aberration: 0, warmth: 0.05, saturation: 1.3, contrast: 1.22 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.75;
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 38, azimuth: 200, turbidity: 1.2, rayleigh: 2.4, mie: 0.001, cover: 0.15, cloudTint: '#ffffff', seed: 17 });
scene.background = sky.background; scene.environment = sky.environment;
scene.fog = new THREE.Fog('#8fb0d6', 900, 4000);
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.03;
const hemi = scene.children.find((o) => o.isHemisphereLight) ?? new THREE.HemisphereLight('#fff4e6', '#4a4038', 0.3);
if (!hemi.parent) scene.add(hemi);

/* ---------------------------------------------------------------- the world --- */

const bath = buildBathroom(); scene.add(bath);
const pipe = buildPipe(); scene.add(pipe);
const sewer = buildSewer(); scene.add(sewer);
const berg = buildFatberg({ front: FAT.z0 }); berg.position.set(0, SEWER.y, 0); scene.add(berg);
const hunt = buildHuntTunnel(); scene.add(hunt);
const street = buildStreet(); scene.add(street);
street.ghost.position.set(0, 14, -1.5);
const museum = buildMuseum(); scene.add(museum);
const river = buildRiver(); scene.add(river);
const salmon = Array.from({ length: 3 }, () => { const f = buildSalmon(); f.scale.setScalar(1.8); scene.add(f); return f; });
const flies = buildFlies(9); museum.add(flies);

// The hero wipe, the hand that drops it, and the second wipe for the ending.
const hand = buildHand(); scene.add(hand);
// The flush: a spiral swirling in the bowl.
const swirl = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, map: (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 6; for (let arm = 0; arm < 3; arm++) { g.beginPath(); for (let s = 0; s < 1; s += 0.01) { const a = arm * 2.09 + s * 7, r = s * 120; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); } const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })() }));
swirl.scale.set(1, 1, 1.25); swirl.position.set(0, 0.302, -0.08); scene.add(swirl);
const wipe = buildWipe(); scene.add(wipe);
// Wipes drifting along the channel towards the fatberg.
const DRIFT = 26;
const drifters = Array.from({ length: DRIFT }, (_, k) => { const w = buildWipe(0.2, 0.15 + (k % 4) * 0.08); scene.add(w); return w; });
// A light that travels with the camera down the pipe, and a torch for the sewer.
const rideLight = new THREE.PointLight('#fff2d8', 2.2, 3, 1.5); scene.add(rideLight);
const torch = new THREE.SpotLight('#fff0dc', 0, 30, 0.42, 0.45, 1.3); scene.add(torch, torch.target);

// A lump hammer for the knock on the fatberg.
const hammer = buildHammer(); scene.add(hammer);
// Eleven double-deckers for the X-ray street.
const buses = Array.from({ length: 11 }, () => { const b = buildBus(); scene.add(b); return b; });

// The hunters: workers in white overalls, orange helmets with head torches, kneeling in the little tunnel.
function worker(k) {
  const m = buildFarmer({ cap: false, moustache: false, shirt: '#f2f3f4', check: '#f2f3f4', trousers: '#f2f3f4', boots: '#2b2f35', hair: '#3a2a1c', skin: ['#e8b48f', '#9b6845', '#f1c7a0', '#c98b62'][k % 4] });
  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshPhysicalMaterial({ color: '#ff8a1a', emissive: '#ff6a00', emissiveIntensity: 0.25, roughness: 0.35, clearcoat: 0.4 }));
  hat.position.set(0, 0.2, 0.01); hat.scale.set(1, 0.85, 1.1); m.head.add(hat);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#fff4d0', emissiveIntensity: 2.5 }));
  lamp.position.set(0, 0.24, 0.14); m.head.add(lamp);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.8 })); mask.position.set(0, 0.08, 0.1); mask.scale.set(1.2, 0.8, 0.7); m.head.add(mask);
  const nozzle = new THREE.Group(); m.arms[0].hand.add(nozzle);
  nozzle.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.45, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2b2f35', metalness: 0.6, roughness: 0.4 })));
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return Object.assign(m, { nozzle });
}
const WORKERS = 5;
const workers = Array.from({ length: WORKERS }, (_, k) => { const m = worker(k); hunt.add(m); return m; });
const headTorch = new THREE.SpotLight('#fff1d0', 0, 9, 0.6, 0.5, 1.2); scene.add(headTorch, headTorch.target);
const huntFill = new THREE.PointLight('#ffcf8a', 0, 6, 1.6); scene.add(huntFill);
// The jets: three white streams, and spray at the face.
const jetM = new THREE.MeshStandardMaterial({ color: '#e8f6ff', emissive: '#bfe6ff', emissiveIntensity: 0.3, transparent: true, opacity: 0.75, roughness: 0.2 });
const jets = Array.from({ length: 3 }, () => { const j = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 1, 8, 1, true), jetM); hunt.add(j); return j; });
const spray = Array.from({ length: 40 }, () => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 4), jetM); hunt.add(s); return s; });
const chunks = Array.from({ length: 14 }, () => { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.04 + Math.random() * 0.03, 0), new THREE.MeshStandardMaterial({ color: '#d9c79a', roughness: 0.6 })); c.castShadow = true; hunt.add(c); return c; });

// Museum visitors.
const crowd = buildCrowd(14); museum.add(crowd);
const VISIT = Array.from({ length: 14 }, (_, k) => { const side = k % 2 ? 1 : -1, a = side * (0.75 + (k >> 1) * 0.12), r = 1.8 + ((k >> 1) % 3) * 0.5; return { at: V(Math.sin(a) * r, 0, -1.5 + Math.cos(a) * r), yaw: 0 }; });
VISIT.forEach((v) => { v.yaw = Math.atan2(0 - v.at.x, -1.5 - v.at.z); });

/* --------------------------------------------------------------- the events --- */

const T = {
  drop: at(1, 1) + 0.35, flush: at(2, 1) + 0.15, exit: at(3, 1) + 0.25,
  reveal: at(5) + 0.05, buses: at(6, 1) + 0.1, tap: at(6, 2) + 0.9, jets: at(7, 1) + 1.5,
  hatch: at(10, 1) + 0.1, strike: at(11, 1) + 0.1, bin: at(12, 1) + 0.6,
};
const BOWL = V(0, 0.3, -0.08);
const PIPE_L = pipe.length;
/** Where along the pipe (0..1) the wipe is during the ride. */
const rideU = (t) => 0.06 + 0.94 * clamp(prog(t, at(3), T.exit));   // the wipe starts a little way down, ahead of the camera
const MOUTH = pipeCurve.getPointAt(1);

/** Which world a moment belongs to: lighting and filters switch with it, always on a cut. */
function setOf(i, k) {
  if (i === 1 || (i === 2 && k === 1) || i === 12) return 'bath';
  if (i === 2) return 'river';
  if (i === 0 || i === 3 || i === 4 || i === 5 || (i === 6 && k === 2)) return 'sewer';
  if (i === 6) return 'street';
  if (i === 7 || i === 8 || (i === 9 && k === 0)) return 'hunt';
  return 'museum';
}

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 46) => [V(px, py, pz), V(lx, ly, lz), fov];
const S = (x, y, z) => V(x, SEWER.y + y, z);
const H = (x, y, z) => HUNT.clone().add(V(x, y, z));
const M = (x, y, z) => MUSEUM.clone().add(V(x, y, z));
const ST = (x, y, z) => STREET.clone().add(V(x, y, z));
/** A documentary camera's small handheld drift. */
const drift = (t, a = 1) => V(noise(t * 0.7, 1.3, 2, 8) * 0.03 * a, noise(t * 0.6, 4.1, 2, 8) * 0.02 * a, 0);
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  switch (`${i},${k}`) {
    // The hook: the trail cam on the sewer wall, wipes drifting towards something huge in the dark.
    case '0,0': case '0,1': { const d = t; return P(-0.9, SEWER.y + 2.3, -12 - 0.9 * d, 0.1, SEWER.y + 1.2, -26, 60); }
    // The bathroom: the hand and the wipe over the bowl; it drops.
    case '1,0': return P(0.95 - 0.08 * u, 1.2 - 0.04 * u, 1.4 - 0.1 * u, 0.26 - 0.06 * u, 0.58, -0.02, 44);
    case '1,1': return P(0.5 - 0.12 * u, 1.0 - 0.05 * u, 0.85 - 0.1 * u, 0.04, 0.45 - 0.05 * u, -0.06, 42);
    // Like the salmon: a river, a little waterfall, salmon leaping it.
    case '2,0': { const p = RIVER.clone().add(V(1.7 - 0.4 * u, 0.55, 4.6 - 0.6 * u)), l = RIVER.clone().add(V(-0.1, 1.45, 0.4)); return P(p.x, p.y, p.z, l.x, l.y, l.z, 52); }
    // Only… downstream: the flush, from above.
    case '2,1': return P(0.05 - 0.06 * u, 0.82 - 0.1 * u, 0.12 - 0.03 * u, 0, 0.3, -0.08, 36);
    // Down the pipe, the wipe just ahead; out of the wall into the sewer.
    case '3,0': case '3,1': {
      if (t < T.exit) { const uw = rideU(t), uc = Math.max(0, uw - 0.9 / PIPE_L), p = pipeCurve.getPointAt(uc), l = pipeCurve.getPointAt(Math.min(1, uw + 0.4 / PIPE_L)); return P(p.x, p.y, p.z, l.x, l.y, l.z, 70); }
      const e = ease(t, T.exit, T.exit + 0.8), p = MOUTH.clone().lerp(S(0.5, 1.6, -11.5), e), l = MOUTH.clone().add(V(-1.2, -0.9, -0.6)).lerp(S(-0.1, 0.9, -24), ease(t, T.exit, T.exit + 0.55));
      return P(p.x, p.y, p.z, l.x, l.y, l.z, lerp(70, 50, e));
    }
    // Thousands gather: low over the water, the wipes drifting on into the dark, the torch creeping after them.
    case '4,0': case '4,1': { const d = t - at(4); return P(0.25, SEWER.y + 0.85, -12.5 - 0.9 * d, -0.05, SEWER.y + 1.0, -28, 54); }
    // The torch finds it.
    case '5,0': { const p = S(0.4, 1.3, -16.5 - 0.6 * u); return P(p.x, p.y, p.z, 0, SEWER.y + 1.5, FAT.z0, 52); }
    // X-ray London: the road melts away; Tower Bridge drawn beside it; then low, the eleven buses rolling over it.
    case '6,0': { const p = ST(-60 + 8 * u, 150 - 8 * u, 175 - 12 * u); return P(p.x, p.y, p.z, STREET.x + 18, -6, STREET.z - 10, 52); }
    case '6,1': { const p = ST(-4.2 + 0.6 * u, 7.5 - 0.8 * u, 30 - 5 * u); return P(p.x, p.y, p.z, STREET.x + 0.5, -2, STREET.z - 20, 56); }
    // Hard as concrete: a hammer bounces off it.
    case '6,2': return P(0.95, SEWER.y + 1.35, FAT.z0 + 1.7 - 0.2 * u, -0.1, SEWER.y + 1.1, FAT.z0 - 0.2, 46);
    // Its predator: from the fatberg's side, head torches coming; behind them in the tiny tunnel; then the jets.
    case '7,0': { const p = H(0.05, 0.55, -4.6), l = H(0, 0.55, 4); return P(p.x, p.y, p.z, l.x, l.y, l.z, 66); }
    case '7,1': {
      if (t < T.jets) { const v = clamp(prog(t, a, T.jets)), p = H(0.28, 1.0, 3.8 - 0.6 * v), l = H(-0.05, 0.5, -5); return P(p.x, p.y, p.z, l.x, l.y, l.z, 62); }
      const p = H(0.36, 0.55, -2.1), l = H(-0.05, 0.6, -5.2); return P(p.x, p.y, p.z, l.x, l.y, l.z, 58);
    }
    // Weeks pass on the trail cam.
    case '8,0': { const p = H(0.36, 1.05, 3.7), l = H(-0.05, 0.45, -5.5); return P(p.x, p.y, p.z, l.x, l.y, l.z, 62); }
    // One piece left; then captivity.
    case '9,0': { const p = H(0.2, 0.42, -2.55 - 0.2 * u), l = H(0, 0.22, -3.55); return P(p.x, p.y, p.z, l.x, l.y, l.z, 44); }
    case '9,1': { const p = M(2.6 - 0.6 * u, 3.3, 4.6 - 0.5 * u), l = M(0, 1.4, -1.6); return P(p.x, p.y, p.z, l.x, l.y, l.z, 48); }
    case '10,0': case '10,1': { const v = clamp(prog(t, at(10), endOf(10, 1))), p = M(-0.4 - 0.1 * v, 1.95 - 0.05 * v, 0.1 - 0.35 * v), l = M(0, 1.3, -1.5); return P(p.x, p.y, p.z, l.x, l.y, l.z, 42 - 5 * v); }
    // The webcam: a fixed high corner view of the case, slowly zooming.
    case '11,0': case '11,1': { const z = ease(t, at(11), END - 0.4), p = M(-1.5, 3.2, 0.3), l = M(0.05 * z, 1.3, -1.5); return P(p.x, p.y, p.z, l.x, l.y, l.z, 46 - 9 * z); }
    // The ending, back in the bathroom: a new wipe over the bowl… then into the bin.
    default: { const e = ease(t, at(12), DURATION); return P(0.95 - 0.15 * e, 1.2 - 0.06 * e, 1.4 - 0.22 * e, 0.32, 0.42, -0.02, 44); }
  }
}
const W_OF = { '1,1': 1.0, '4,1': 0.9, '10,1': 0.8, '12,1': 0.8 };
/** Cuts: each new world, and the documentary's own cuts within one. */
const CUTS = [[1, 0], [2, 0], [2, 1], [3, 0], [4, 0], [5, 0], [6, 0], [6, 1], [6, 2], [7, 0], [7, 1], [8, 0], [9, 0], [9, 1], [10, 0], [11, 0], [12, 0]].map(([i, k]) => at(i, k)).concat([T.jets]);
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
  return [p, l, f];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);
function smoothCamera(t) {
  // The pipe ride is exact: averaging along a bending pipe would cut corners through its wall.
  if (t >= at(3) && t < T.exit + 0.4) return rawCamera(t);
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = clamp(t + d, 0, DURATION - 1e-4); if (cutAt(tt) !== cutAt(t)) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  return [p.multiplyScalar(1 / sum), l.multiplyScalar(1 / sum), f / sum];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  say(0.05, 'drip', 0.05, { pitch: 0.8 }); say(0.9, 'drip', 0.04, { pitch: 1.1 }); say(at(0, 1) + 0.1, 'thud', 0.1, { pitch: 0.4 });
  say(T.drop + 0.35, 'drip', 0.06, { pitch: 0.7 }); say(T.drop + 0.36, 'splash', 0.025, { pitch: 1.8 });
  say(at(2) + 0.6, 'splash', 0.05, { pitch: 1.1 }); say(at(2) + 1.5, 'splash', 0.045, { pitch: 1.2 });
  say(T.flush - 0.1, 'click', 0.05, { pitch: 0.9 }); say(T.flush, 'flush', 0.09);
  say(at(3) + 0.05, 'gurgle', 0.07); say(at(3) + 0.6, 'whoosh', 0.05, { pitch: 0.7 });
  say(T.exit + 0.05, 'splash', 0.07, { pitch: 0.9 });
  for (const tt of [at(4) + 0.4, at(4) + 1.6, at(4, 1) + 0.7]) say(tt, 'drip', 0.045, { pitch: 1 + (tt % 0.3) });
  say(T.reveal, 'thud', 0.12, { pitch: 0.45 });
  say(at(6) + 0.2, 'whoosh', 0.04, { pitch: 0.6 });
  for (let k = 0; k < 11; k++) say(T.buses + k * 0.13, 'tick', 0.03, { pitch: 0.8 + k * 0.03 });
  say(T.tap, 'clack', 0.08, { pitch: 0.7 }); say(T.tap + 0.25, 'clack', 0.05, { pitch: 0.75 });
  say(at(7) + 0.2, 'drip', 0.05, { pitch: 0.8 });
  for (let k = 0; k < 8; k++) say(T.jets + k * 0.16, 'splash', 0.035, { pitch: 1.3 + (k % 3) * 0.1 });
  for (let k = 0; k < 3; k++) say(at(8) + 0.2 + k * 0.5, 'click', 0.03, { pitch: 1.4 });
  say(at(9, 1) + 0.1, 'chime', 0.04, { pitch: 1047 });
  say(T.hatch + 0.1, 'buzz', 0.03, { pitch: 2.2 });
  say(at(11) + 0.05, 'click', 0.05, { pitch: 1.8 });
  say(T.bin - 0.3, 'clack', 0.05, { pitch: 1.3 }); say(T.bin + 0.15, 'clack', 0.05, { pitch: 1.0 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const SERIF = "Georgia, 'Times New Roman', 'Noto Color Emoji', serif";
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// The programme's title, documentary style.
const title = el({ left: '117px', right: '117px', top: '250px', textAlign: 'center', color: '#fff', fontFamily: SERIF, textShadow: '0 4px 24px rgba(0,0,0,.65)', padding: '26px 10px 30px', background: 'rgba(14,26,20,.62)', borderRadius: '12px' });
el({ position: 'relative', fontSize: '118px', letterSpacing: '.12em', fontWeight: '700', lineHeight: '1.0' }, title, 'PLANET<br>SEWER');
el({ position: 'relative', marginTop: '14px', fontSize: '52px', letterSpacing: '.18em', fontStyle: 'italic' }, title, 'The Fatberg');
// The field-guide card.
const card = el({ left: '125px', right: '125px', top: '280px', padding: '28px 38px 30px', background: '#f4ecd8', border: '4px solid #2f4a3a', borderRadius: '6px', boxShadow: '0 16px 40px rgba(0,0,0,.4)', fontFamily: SERIF, color: '#1f2a24', transformOrigin: '50% 0%', opacity: '0' });
const cardHead = el({ position: 'relative', fontSize: '36px', letterSpacing: '.18em', color: '#2f4a3a', fontWeight: '700', borderBottom: '2px solid #2f4a3a', paddingBottom: '8px' }, card, 'FIELD NOTES');
const cardBody = el({ position: 'relative', marginTop: '14px', fontSize: '58px', lineHeight: '1.25' }, card, '');
// The trail cam's frame: corner brackets, REC, a timestamp.
const trail = el({ left: '0', top: '0', width: '1080px', height: '1920px', opacity: '0', fontFamily: "'Courier New', monospace", color: '#d8ffd8', fontSize: '44px', fontWeight: '700', textShadow: '0 0 6px rgba(0,0,0,.8)' });
for (const [x, y, bx, by] of [[100, 230, 1, 1], [980, 230, -1, 1], [100, 1580, 1, -1], [980, 1580, -1, -1]]) el({ left: `${x - (bx < 0 ? 80 : 0)}px`, top: `${y - (by < 0 ? 80 : 0)}px`, width: '80px', height: '80px', borderLeft: bx > 0 ? '6px solid #d8ffd8' : 'none', borderRight: bx < 0 ? '6px solid #d8ffd8' : 'none', borderTop: by > 0 ? '6px solid #d8ffd8' : 'none', borderBottom: by < 0 ? '6px solid #d8ffd8' : 'none' }, trail);
el({ left: '140px', top: '1440px' }, trail, '<span style="color:#ff4a4a">●</span> REC');
const trailName = el({ right: '140px', top: '1440px', textAlign: 'right' }, trail, 'TRAIL CAM 02');
const trailTime = el({ left: '140px', top: '1500px' }, trail, '');
// The webcam's frame.
const cam = el({ left: '0', top: '0', width: '1080px', height: '1920px', opacity: '0', fontFamily: FONT, color: '#fff' });
el({ left: '90px', top: '250px', padding: '10px 22px', background: '#d8261a', borderRadius: '10px', fontSize: '42px', fontWeight: '800' }, cam, '● LIVE');
const camName = el({ left: '300px', top: '250px', padding: '10px 22px', background: 'rgba(0,0,0,.6)', borderRadius: '10px', fontSize: '42px', fontWeight: '800' }, cam, '');
const camTime = el({ right: '90px', top: '1480px', padding: '8px 18px', background: 'rgba(0,0,0,.55)', borderRadius: '8px', fontSize: '34px', fontFamily: "'Courier New', monospace" }, cam, '');
const camViewers = el({ left: '90px', top: '1480px', padding: '8px 18px', background: 'rgba(0,0,0,.55)', borderRadius: '8px', fontSize: '34px' }, cam, '');
// The ending.
const ask = el({ left: '0', right: '0', top: '290px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '60px', color: '#fff' }, over, '<span style="display:inline-block;padding:16px 34px;border-radius:30px;background:rgba(22,26,36,.86)">Do you flush them? Confess below 👇</span>');
const follow = followButton(over, { top: 420, font: FONT });

const FIELD = {
  species: '<b>FATBERG</b><br><i style="font-size:46px">Habitat:</i> old sewers<br><i style="font-size:46px">Diet:</i> your fat and wet wipes',
  length: '<b>LENGTH</b> ≈ 250 m<br><span style="font-size:46px">(Tower Bridge: 244 m)</span>',
  weight: (n) => `<b>WEIGHT</b> ≈ 130 tonnes<br><span style="font-size:46px">${'🚌'.repeat(n)} ×${n}</span>`,
  hard: '<b>TEXTURE</b><br>as hard as concrete',
  tunnel: '<b>HUNTING GROUND</b><br>a tunnel 1.2 m high',
  captive: '<b>IN CAPTIVITY</b><br>a London museum',
};

/* ---------------------------------------------------------------- render --- */

const COVER = 1.2;
const canvas = renderer.domElement;
let lastFilter = '';
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];
  const set = setOf(i, k);

  // Lighting for the world we're in (it changes only on a cut).
  const under = set === 'sewer' || set === 'hunt';
  const outdoor = set === 'street' || set === 'river';
  light.intensity = set === 'bath' || outdoor ? 3.0 : 0;
  hemi.intensity = outdoor ? 0.3 : set === 'bath' ? 0.42 : set === 'museum' ? 0.32 : 0.05;
  scene.environmentIntensity = outdoor ? 0.3 : set === 'bath' ? 0.36 : set === 'museum' ? 0.18 : 0.04;
  const trailCam = i === 0 || (!coverStill && i === 8);
  const webcam = !coverStill && i === 11;
  renderer.toneMappingExposure = trailCam ? 1.9 : under ? (i === 3 ? 0.9 : 1.05) : set === 'bath' ? 0.55 : set === 'museum' ? 0.66 : 0.75;
  sewer.lamps.forEach((l) => { l.intensity = set === 'sewer' ? 3.2 : 0; });
  const f = trailCam ? 'grayscale(1) sepia(1) hue-rotate(55deg) saturate(2.6) brightness(1.05) contrast(1.3)' : webcam ? 'saturate(0.75) contrast(1.12) brightness(1.03)' : '';
  if (f !== lastFilter) { canvas.style.filter = f; lastFilter = f; }

  pipe.visible = i === 3;
  // The hand and the hero wipe.
  hand.visible = set === 'bath';
  wipe.visible = true;
  if (i === 1 || i === 2) {
    // Held over the bowl, let go, floats; at the flush it swirls and is pulled down.
    const away = ease(t, T.drop + 0.2, T.drop + 0.9);
    hand.position.set(0.1 + 0.5 * away, 0.68 + 0.02 * Math.sin(t * 1.3) + 0.35 * away, 0.0); hand.rotation.set(-0.5, 1.3, 0); hand.hold(ease(t, T.drop - 0.1, T.drop + 0.1));
    const fall = Math.max(0, t - T.drop), y = Math.max(BOWL.y + 0.005, 0.61 - 4.9 * fall * fall);
    const sw = ease(t, T.flush, T.flush + 1.0), ang = (t - T.flush) * 7 * sw;
    wipe.position.set(BOWL.x + Math.cos(ang) * 0.07 * sw + (fall > 0 ? 0 : 0.02), y - 0.06 * sw, BOWL.z + Math.sin(ang) * 0.07 * sw);
    wipe.rotation.set(fall > 0.32 ? -Math.PI / 2 + 0.2 * Math.sin(t * 2) : 0.2, ang + (fall > 0.32 ? 0.25 * (t - T.drop) : 0), 0); wipe.scale.setScalar(1 - 0.3 * sw);
    if (fall > 0.32 && sw < 0.01) wipe.position.x += 0.02 * Math.sin(t * 1.1);
  } else if (i === 3) {
    if (t < T.exit) { const uw = rideU(t), p = pipeCurve.getPointAt(uw), tg = pipeCurve.getTangentAt(uw); wipe.position.copy(p); wipe.lookAt(p.clone().add(tg)); wipe.rotateZ(t * 6); wipe.scale.setScalar(1); }
    else { const s = t - T.exit, p = MOUTH.clone().add(V(-0.9 - 0.8 * Math.min(s, 0.4), 0, -0.6 - 0.5 * s)); p.y = Math.max(SEWER.y + 0.45, MOUTH.y - 0.3 - 4.9 * s * s); wipe.position.copy(p).add(V(0, 0, -0.8 * Math.max(0, s - 0.5))); wipe.rotation.set(-Math.PI / 2 + (p.y > SEWER.y + 0.46 ? s * 4 : 0.1), s, 0); }
  } else if (i === 12) {
    // A new wipe, held over the bowl… then the bin.
    const to = ease(t, at(11, 1) + 0.1, T.bin - 0.15), hes = Math.sin(t * 3) * 0.01 * (1 - to);
    const back = ease(t, T.bin + 0.4, T.bin + 1.0);
    hand.position.set(lerp(0.1, 0.62, to) + hes + 0.4 * back, lerp(0.68, 0.62, to) + 0.3 * back, lerp(0.0, 0.05, to)); hand.rotation.set(-0.5, 1.3, 0); hand.hold(ease(t, T.bin - 0.05, T.bin + 0.1));
    const fall = Math.max(0, t - T.bin);
    wipe.position.copy(hand.position).add(V(-0.06, -0.08 - 4.9 * fall * fall, 0)); wipe.rotation.set(0.2, 0, 0); wipe.scale.setScalar(1);
    wipe.visible = wipe.position.y > 0.2;
  } else wipe.visible = false;
  if (i === 1 || i === 2) { const held = t < T.drop; if (held) { wipe.position.copy(hand.position).add(V(-0.06, -0.08, 0)); wipe.rotation.set(0.2, 0, 0); } }
  swirl.material.opacity = 0.8 * ease(t, T.flush, T.flush + 0.3) * (i === 2 ? 1 : 0); swirl.rotation.y = -(t - T.flush) * 9;
  bath.binLid.rotation.x = -1.1 * ease(t, T.bin - 0.35, T.bin - 0.1) * (1 - ease(t, T.bin + 0.5, T.bin + 0.8));

  // Salmon leaping the little waterfall.
  salmon.forEach((f, kk) => {
    f.visible = set === 'river';
    if (!f.visible) return;
    const ph = ((t - at(2)) * 0.75 + kk * 0.37) % 1.25;
    if (ph > 1) { f.visible = false; return; }
    const z = 2.4 - 4.0 * ph, y = 0.1 + 1.45 * ph + 1.2 * Math.sin(Math.PI * ph), x = -1.1 + kk * 1.0 + Math.sin(kk * 3) * 0.2;
    f.position.copy(RIVER).add(V(x, y, z)); f.rotation.set(0, Math.PI / 2, 0); f.rotateZ(Math.atan2(1.45 + 1.2 * Math.PI * Math.cos(Math.PI * ph), 4.0)); f.rotateX(Math.sin(t * 9 + kk) * 0.15);
  });
  // Wipes drifting towards the fatberg along the channel.
  drifters.forEach((w, kk) => {
    const on = set === 'sewer' && i <= 5;
    w.visible = on;
    if (!on) return;
    const ph = ((t * 0.9 + kk * 1.7) % 14), z = -6 - ph * 1.3;
    w.position.set(Math.sin(kk * 2.3) * 0.35, SEWER.y + 0.46 + 0.01 * Math.sin(t * 2 + kk), Math.max(FAT.z0 + 0.4, z));
    w.rotation.set(-Math.PI / 2 + 0.15 * Math.sin(t + kk), kk, 0);
  });

  // The torch: held by the camera in the sewer, swinging onto the fatberg at the reveal.
  torch.intensity = set === 'sewer' && !trailCam ? (i === 6 ? 9 : 45) : 0;
  rideLight.intensity = i === 3 ? 1.4 : 0;

  // The hammer: two knocks on the fatberg's face, bouncing off.
  hammer.visible = i === 6 && k === 2;
  if (hammer.visible) { const knock = Math.max(Math.exp(-((t - T.tap) ** 2) / 0.006), Math.exp(-((t - T.tap - 0.25) ** 2) / 0.006)); hammer.position.copy(S(0.32, 1.15, FAT.z0 + 0.22 + 0.25 * (1 - knock))); hammer.rotation.set(-1.2 + 0.9 * knock, 0.3, 0.2); }
  // The X-ray street: the road melts away, Tower Bridge's ghost, the buses rolling over.
  const xr = ease(t, at(6) + 0.2, at(6) + 1.0);
  street.roadM.opacity = 1 - 0.94 * xr;
  street.ghost.visible = set === 'street' && i === 6 && k === 0; street.gm.opacity = 0.95 * ease(t, at(6) + 0.9, at(6) + 1.4);
  street.plan.material.opacity = street.fatLabel.material.opacity = ease(t, at(6) + 0.8, at(6) + 1.3) * (i === 6 && k === 0 ? 1 : 0);
  buses.forEach((b, kk) => {
    b.visible = set === 'street';
    const z = 150 - (t - at(6)) * 22 - kk * 14;
    b.position.set(STREET.x + (kk % 2 ? 2.6 : -2.6), 0, STREET.z + (kk % 2 ? -z : z)); b.rotation.y = kk % 2 ? Math.PI : 0;
  });

  // The hunt: kneeling workers in a line, jets on the face, chunks flying; weeks pass on the trail cam.
  const huntOn = set === 'hunt';
  workers.forEach((m, kk) => {
    m.visible = huntOn && !(i === 9);
    m.rest();
    const jit = i === 8 ? Math.sin(Math.floor(t * 6) * 7.3 + kk) * 0.25 : 0;
    m.position.set((kk % 2 ? 0.12 : -0.12), -0.45, -2.6 + kk * 1.25 + jit); m.rotation.y = Math.PI;
    m.legs.forEach((l) => { l.rotation.x = -0.25; }); m.knees.forEach((kn) => { kn.rotation.x = 1.55; });
    m.body.rotation.x = 0.45;
    const aim = kk < 3 ? 1 : 0; m.arms[0].shoulder.rotation.set(-1.25 * aim, 0, 0.1); m.arms[0].elbow.rotation.set(-0.35 * aim, 0, 0);
    m.face('flat');
  });
  const bergFront = -5 - 2.6 * ease(t, at(8), endOf(8) - 0.1) - (i >= 9 ? 2.6 : 0);
  hunt.berg.position.z = bergFront + 5;
  const jetOn = huntOn && ((i === 7 && k === 1 && t > T.jets) || i === 8);
  jets.forEach((j, kk) => {
    j.visible = jetOn;
    if (!jetOn) return;
    const from = H(kk === 1 ? 0.14 : -0.12 + kk * 0.04, 0.42 + kk * 0.05, -2.95 + kk * 1.25 + 0.0), to = H((kk - 1) * 0.15, 0.55 + 0.1 * Math.sin(t * 3 + kk), bergFront + 0.02);
    const mid = from.clone().lerp(to, 0.5), len = from.distanceTo(to);
    j.position.copy(mid).sub(HUNT); j.scale.set(1, len, 1); j.lookAt(to); j.rotateX(Math.PI / 2);
  });
  spray.forEach((s, kk) => { s.visible = jetOn; if (!jetOn) return; const ph = (t * 3 + kk * 0.37) % 1; s.position.set(Math.sin(kk * 2.1) * 0.4 * ph, 0.55 + Math.cos(kk * 1.3) * 0.35 * ph, bergFront + 0.05 + ph * 0.5); s.scale.setScalar(1 - ph); });
  chunks.forEach((c, kk) => { c.visible = jetOn; if (!jetOn) return; const ph = (t * 1.4 + kk * 0.29) % 1; c.position.set(Math.sin(kk * 1.7) * 0.4, Math.max(0.15, 0.6 + 0.8 * ph - 2.5 * ph * ph), bergFront + 0.1 + ph * 0.8); c.rotation.set(t * 3 + kk, kk, 0); });
  // The last piece, alone.
  hunt.berg.visible = !(i === 9 && k === 0);
  hunt.piece.visible = i === 9 && k === 0;
  headTorch.intensity = huntOn ? 25 : 0; huntFill.intensity = huntOn ? 2.5 : 0;
  if (huntOn) { headTorch.position.copy(H(0.0, 0.85, -1.4)); headTorch.target.position.copy(H(0, 0.5, bergFront)); huntFill.position.copy(H(0, 0.9, -2.0)); }

  // The museum: visitors, the flies hatching.
  crowd.visible = set === 'museum';
  VISIT.forEach((v, kk) => { const recoil = i === 10 && k === 1 && kk % 3 === 0 ? ease(t, T.hatch + 0.3, T.hatch + 0.6) : 0; crowd.pose(kk, { at: v.at.clone().add(V(0, 0, recoil * 0.25)), yaw: v.yaw + Math.sin(t * 0.6 + kk) * 0.1, lean: -0.2 * recoil + (kk % 4 === 1 ? 0.15 : 0), reach: kk === 5 ? 0.5 : 0 }); });
  crowd.commit();
  flies.flies.forEach((fl, kk) => {
    const out = set === 'museum' && t > T.hatch + kk * 0.18;
    fl.visible = out; fl.scale.setScalar(0.55);
    if (!out) return;
    const s = t - (T.hatch + kk * 0.18);
    if (kk % 3 === 2) {
      // Buzzing in loops above the lump.
      const ang = kk + s * 5; fl.position.set(Math.cos(ang) * 0.22, 1.6 + 0.08 * Math.sin(s * 7 + kk), -1.5 + Math.sin(ang) * 0.18); fl.rotation.set(0, -ang, 0);
    } else {
      // Crawling up the inside of the front glass.
      const x = -0.42 + (kk / 8) * 0.84 + 0.04 * Math.sin(s * 3 + kk), y = 1.12 + Math.min(0.55, s * 0.18) + (kk % 4) * 0.06;
      fl.position.set(x, y, -1.1); fl.rotation.set(-Math.PI / 2, 0, Math.sin(s * 2 + kk) * 0.6);
    }
  });

  // The camera, with the torch on it in the sewer.
  const [p, l, fov] = smoothCamera(t);
  const hd = under && !trailCam && i !== 3 ? drift(t, 1) : V(0, 0, 0);
  camera.position.copy(p).add(hd); camera.lookAt(l);
  camera.fov = fov; const dist = p.distanceTo(l);
  camera.near = i === 3 ? 0.005 : set === 'bath' || set === 'museum' ? 0.02 : clamp(dist * 0.004, 0.02, 1.2); camera.far = 5000; camera.updateProjectionMatrix();
  rideLight.position.copy(camera.position);
  if (set === 'sewer') { torch.position.copy(camera.position).add(V(0.2, 0.1, 0)); torch.target.position.copy(i === 6 ? S(0.1, 1.1, FAT.z0) : l); }
  const half = clamp(dist * 0.8, 1.5, 300);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(SUN, Math.max(60, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: half * 6 + 200 }); sc.updateProjectionMatrix(); }
  sewer.water.normalMap.offset.set(0, -t * 0.05);

  // Words: the title, the field cards, the trail cam, the webcam, the ending.
  title.style.opacity = String(coverStill ? 1 : 1 - ease(t, 2.6, 3.1));
  let cq = 0, body = '';
  if (!coverStill) {
    if (i === 5) { cq = pop(t, T.reveal + 0.5, 0.3); body = FIELD.species; }
    else if (i === 6 && k === 0) { cq = pop(t, at(6) + 1.0, 0.3); body = FIELD.length; }
    else if (i === 6 && k === 1) { cq = pop(t, at(6, 1) + 0.1, 0.3); body = FIELD.weight(Math.max(1, Math.min(11, Math.floor(1 + (t - T.buses) / 0.14)))); }
    else if (i === 6 && k === 2) { cq = pop(t, at(6, 2) + 0.4, 0.3); body = FIELD.hard; }
    else if (i === 7 && k === 1 && t < T.jets) { cq = pop(t, at(7, 1) + 0.3, 0.3); body = FIELD.tunnel; }
    else if (i === 9 && k === 1) { cq = pop(t, at(9, 1) + 0.5, 0.3); body = FIELD.captive; }
  }
  card.style.opacity = cq > 0.01 ? '1' : '0'; card.style.transform = `scale(${Math.max(0.01, cq)}) rotate(-1deg)`;
  if (cardBody.innerHTML !== body) cardBody.innerHTML = body;
  void cardHead;
  trail.style.opacity = trailCam ? '1' : '0';
  if (trailCam) {
    if (i === 0) { const s = Math.floor(14 + t); trailTime.innerHTML = `03:14:${String(s).padStart(2, '0')}`; trailName.innerHTML = 'TRAIL CAM 02'; }
    else { const wk = 1 + Math.min(2, Math.floor(3 * clamp(prog(t, at(8), endOf(8))))); trailTime.innerHTML = `WEEK ${wk} · DAY ${1 + Math.floor(20 * clamp(prog(t, at(8), endOf(8))))}`; trailName.innerHTML = 'TUNNEL CAM'; }
  }
  cam.style.opacity = webcam ? '1' : '0';
  if (webcam) {
    camName.innerHTML = t > T.strike ? '<s style="opacity:.75">PANDA CAM</s> FATBERG CAM' : 'FATBERG CAM';
    const s = Math.floor((t - at(11)) * 1) + 7; camTime.innerHTML = `14:02:${String(s).padStart(2, '0')}`; camViewers.innerHTML = '👁 1,204 watching';
  }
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
  music: { mood: 'gallery', seed: 2017, level: 0.3, warm: true, scenes: [{ start: 0, end: at(3), kind: 'hero' }, { start: at(3), end: at(5), kind: 'device' }, { start: at(5), end: at(9, 1), kind: 'reveal' }, { start: at(9, 1), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.45 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), cover: COVER, pipe: +PIPE_L.toFixed(1) },
});

void PIPE_R; void STREET_DEPTH; void HUNT_R; void BATH;
