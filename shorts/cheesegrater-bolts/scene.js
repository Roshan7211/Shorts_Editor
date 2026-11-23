/*
 * "This London skyscraper started snapping its own bolts!": ONE story, the Leadenhall Building's (the Cheese Grater's)
 * breaking bolts, told so the viewer understands what happened, why, and how it was fixed (Roshan, 11 Nov 2026).
 * One continuous camera move, no cuts.
 *
 * Lines: 0 close on a joint, the bolt shakes and snaps (hook)     1 out to the whole tower, "Leadenhall Building";
 *   a giant cheese grater rises beside it     2 the frame: every joint lights up, "3,000 bolts"; a worker on the
 *   cradle holds one, "as long as your arm"     3 joint A, "2014": its bolt snaps     4 down to joint B: it snaps,
 *   and the piece falls all the way to the plaza     5 the street, "nobody hurt"; the cradle climbs, every joint
 *   turns green, "3,000 checked"     6 joint C, "January 2015": it snaps and drops into the safety net
 *   7 close on the caught bolt, "why?"     8 x-ray: hydrogen atoms drift into the steel; it turns glassy and cracks
 *   9 shiny outside, "looks perfect"; x-ray again, "weak inside"     10 a new bolt slides into the joint, "new bolts";
 *   out to the tower, "safe"     11 wide over the City: the question, the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { HALF, buildBolt, buildBus, buildCab, buildCity, buildCradle, buildGrater, buildNet, buildStPauls, buildTower, makeSky, nearestNode } from './world.js';
import { toyPerson } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.4) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => C(i, k) - 0.05;
const endOf = (i, k = 0) => { const n = BEATS.findIndex((b) => b.i === i && b.k === k); return BEATS[n].b; };

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42, tint: '#f3e6d6', backdrop: ['#6d8fb8', '#e8cfae'], envIntensity: 1.0,
  hemi: ['#ffe9cf', '#5a554c', 0.35], key: { color: '#ffcf94', intensity: 3.6, position: [-300, 120, 300] }, shadow: 200,
  lens: { focus: 300, aperture: 0.00002, maxblur: 0.002 }, bloom: [0.06, 0.3, 2.4], ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.16, aberration: 0, warmth: 0.02, saturation: 1.02, contrast: 1.06 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.92;
camera.near = 0.3; camera.far = 4000; camera.updateProjectionMatrix();
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 13, azimuth: 300, turbidity: 1.6, rayleigh: 2.8, mie: 0.004, cover: 0.17, seed: 4 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.9;
scene.fog = new THREE.Fog('#c3d3e2', 900, 3400);
const SUN = sky.sun.clone().multiplyScalar(700);
light.shadow.bias = -0.0002; light.shadow.normalBias = 0.4;

/* ---------------------------------------------------------------- the world --- */

scene.add(buildCity());
scene.add(buildStPauls());
const tower = buildTower(); scene.add(tower);
const grater = buildGrater(120); grater.position.set(-150, 0, 70); grater.rotation.y = 0.3; scene.add(grater);

// The joints whose bolts break (A lodges, B falls to the plaza, C drops into the net), the joint where the worker shows
// a bolt, and their stand-in bolts.
const nodeA = nearestNode(tower, 'south', V(-2, 112, 25)), nodeB = nearestNode(tower, 'south', V(-10, 42, 25)), nodeC = nearestNode(tower, 'south', V(6, 84, 25));
const nodeS = nearestNode(tower, 'south', V(-14, 70, 25));
const A = nodeA.p, B = nodeB.p, Cn = nodeC.p, S = nodeS.p;
const HERO = 4;   // the top-middle bolt of each plate
const heroes = [nodeA, nodeB, nodeC].map((n) => { const b = n.bolts[HERO]; tower.hideBolt(b); const bolt = buildBolt(); bolt.position.copy(b.p); bolt.quaternion.copy(n.quat); scene.add(bolt); return Object.assign(bolt, { home: b.p.clone(), normal: n.normal.clone(), quat0: n.quat.clone() }); });
const [hA, hB, hC] = heroes;
hC.steel.transparent = true;
const fresh = buildBolt(true); fresh.quaternion.copy(nodeC.quat); scene.add(fresh);
const net = buildNet(); net.position.copy(Cn).add(V(0, -4.2, 3.6)); scene.add(net);
const cradle = buildCradle(); scene.add(cradle);
const crew = [0, 1].map((k) => { const p = toyPerson(k + 3, null, true); p.scale.setScalar(2.7); cradle.add(p); p.position.set(k ? 1.6 : -1.4, 0.15, 0); p.rotation.y = Math.PI; return p; });
// The bolt the worker holds up for size, across his chest.
const spare = buildBolt(); cradle.add(spare); spare.rotation.set(0, Math.PI / 2, 0.2); spare.position.set(-0.85, 1.32, 0.5);

// Traffic and people.
const buses = [0, 1, 2].map(() => { const b = buildBus(); scene.add(b); return b; });
const cabs = [0, 1, 2, 3].map(() => { const c = buildCab(); scene.add(c); return c; });
const walkers = Array.from({ length: 10 }, (_, k) => { const p = toyPerson(k); p.scale.setScalar(2.7); scene.add(p); return p; });

// Sparks when a bolt snaps.
const SPARKS = 60, sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3));
const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: '#ffd27a', size: 0.06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
sparks.frustumCulled = false; scene.add(sparks);
const sparkDir = Array.from({ length: SPARKS }, (_, k) => V(Math.sin(k * 12.9) * 0.8, 0.4 + Math.abs(Math.cos(k * 7.1)) * 1.2, 0.6 + Math.abs(Math.sin(k * 3.3)) * 1.4).multiplyScalar(1.6 + (k % 5) * 0.5));
function showSparks(origin, normal, age) {
  sparks.visible = !!origin && age > 0 && age < 0.9; if (!sparks.visible) return;
  const side = V(-normal.z, 0, normal.x), pos = sparkGeo.attributes.position;
  sparkDir.forEach((d, k) => { const p = origin.clone().addScaledVector(side, d.x * age).addScaledVector(normal, d.z * age); p.y += d.y * age - 4.9 * age * age; pos.setXYZ(k, p.x, p.y, p.z); });
  pos.needsUpdate = true; sparks.material.opacity = 1 - age / 0.9;
}

// A red ring that points at the bolt that breaks.
const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineWidth = 30; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke(); g.lineWidth = 20; g.strokeStyle = '#ff2d2d'; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
ring.renderOrder = 10; scene.add(ring);

// Hydrogen atoms: glowing blue dots that drift in through the bolt's skin to its core (in the bolt's own frame).
const ATOMS = 90, atomGeo = new THREE.BufferGeometry(); atomGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(ATOMS * 3), 3));
const atomTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(110,220,255,1)'); gr.addColorStop(1, 'rgba(60,170,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const atoms = new THREE.Points(atomGeo, new THREE.PointsMaterial({ map: atomTex, size: 0.11, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }));
atoms.renderOrder = 11; atoms.frustumCulled = false; hC.add(atoms);
const atomSeed = Array.from({ length: ATOMS }, (_, k) => ({ a: k * 2.39996, z: -0.12 - ((k * 0.6180339) % 1) * 0.86, r0: 0.32 + ((k * 0.37) % 1) * 0.25, d: ((k * 0.7548776) % 1) * 0.9 }));
function showAtoms(q, t) {
  atoms.visible = q > 0.01; if (!atoms.visible) return;
  const pos = atomGeo.attributes.position;
  atomSeed.forEach((s, k) => { const in_ = clamp((q * 1.6 - s.d * 0.6)), r = lerp(s.r0, 0.025 + 0.03 * Math.sin(t * 3 + k), smooth(in_)), a = s.a + t * 0.8; pos.setXYZ(k, Math.cos(a) * r, Math.sin(a) * r, s.z); });
  pos.needsUpdate = true; atoms.material.opacity = Math.min(1, q * 3);
}

/* --------------------------------------------------------------- the events --- */

const T = {
  hook: VOICE[0].duration * 0.42,                 // "…snapping"
  graterUp: at(1, 1) + 0.05, graterDown: at(2) + 0.2,
  glow0: at(2) + 0.2, glow1: at(2, 1) - 0.3,
  snapA: at(3, 1) + 0.15,
  snapB: at(4, 1) - 0.45,
  check0: at(5, 1) + 0.1, check1: endOf(5, 1) - 0.3,
  snapC: at(6) + VOICE[6].captions[0][1] * 0.72,   // "…a third one snapped"
};
T.fallB = T.snapB + 0.3;
const GRAV = 15;
const LAND_B = 0.45;                                // the paving inside the hoarding
const fallTime = clamp(endOf(4, 1) - 0.25 - T.fallB, 1.3, 2.4), GRAV_B = (2 * (B.y - LAND_B)) / (fallTime * fallTime), OUT_B = 0.9 / fallTime;
/** Where the falling piece of bolt B is at t (or null before it falls). */
function pieceB(t) {
  const dt = t - T.fallB; if (dt < 0) return null;
  const s = Math.min(dt, fallTime), out = hB.home.clone().addScaledVector(hB.normal, 1.1 + s * OUT_B);
  out.y = Math.max(LAND_B, hB.home.y - 0.5 * GRAV_B * s * s);
  return out;
}
const DROP_C = 5.0, FALL_C = Math.sqrt((2 * DROP_C) / GRAV), LAND_C = T.snapC + 0.35 + FALL_C;
/** Where bolt C is once it has broken free: falling, then lying in the net as it sags. */
const pieceC = (t) => { const dt = t - T.snapC - 0.35; if (dt < 0) return null; const s = Math.min(dt, FALL_C); const p = hC.home.clone().addScaledVector(hC.normal, 1.0 + s * 1.6); p.y -= 0.5 * GRAV * s * s; if (dt > FALL_C) p.y -= 1.04 * clamp(prog(t, LAND_C, LAND_C + 0.35)); return p; };
const restC = () => pieceC(LAND_C + 1);
const REST_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 2.4, 0.15));
const cradleY = (t) => lerp(28 + 6, 225 - 6, ease(t, T.check0, T.check1));

/* -------------------------------------------------------------- the camera --- */

const WIDE_TOWER = [V(-250, 165, 255), V(0, 125, 0), 42];
/** The framing each beat wants at t: [position, look at, fov]. */
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  const P = (px, py, pz, lx, ly, lz, fov = 42) => [V(px, py, pz), V(lx, ly, lz), fov];
  switch (`${i},${k}`) {
    case '0,0': return P(A.x - 5.2 + 0.8 * u, A.y + 1.6, A.z + 8.4 - 1.2 * u, A.x + 0.2, A.y + 0.2, A.z + 0.6, 42);
    case '1,0': return P(-250 + 15 * u, 165, 255 - 10 * u, 0, 125, 0, 42);
    case '1,1': return P(-395 + 25 * u, 135, 490 - 25 * u, -85, 100, 35, 46);
    case '2,0': return P(-150 + 10 * u, 120, 330 - 10 * u, 0, 118, 10, 46);
    case '2,1': return P(S.x - 2.2, S.y + 0.4, S.z + 7.2, S.x - 0.3, S.y - 0.6, S.z + 2.2, 40);
    case '3,0': return P(A.x - 7 + u, A.y + 2.4, A.z + 11 - u, A.x, A.y, A.z, 40);
    case '3,1': return P(A.x - 5 + 0.6 * u, A.y + 1.5, A.z + 8.2 - 0.8 * u, A.x + 0.1, A.y + 0.15, A.z + 0.8, 42);
    case '4,0': case '4,1': {
      // In on joint B; when the piece falls, pull back and down with it to the plaza where it lands.
      const q = smooth(clamp(prog(t, T.fallB - 0.1, T.fallB + fallTime + 0.2))), p = pieceB(t) ?? hB.home, m = Math.min(1, q * 3);
      const pos = V(lerp(B.x - 6, B.x - 12, q), lerp(B.y + 2, 10, q), lerp(B.z + 10, 44, q));
      return [pos, V(lerp(B.x, p.x, m), lerp(B.y, p.y, m), lerp(B.z, p.z, m)), 42];
    }
    case '5,0': return P(B.x - 16 + 4 * u, 15, 57, B.x + 1, 1.0, 31, 44);
    case '5,1': {
      // Follow the cradle up the face, then pull out to the whole tower as the count finishes.
      const y = cradleY(t), o = ease(t, lerp(a, b, 0.5), b - 0.1);
      return [V(lerp(-22, -150, o), lerp(y + 4, 135, o), lerp(HALF + 38, 300, o)), V(lerp(-2, 0, o), lerp(y, 125, o), lerp(HALF + 2, 0, o)), lerp(42, 44, o)];
    }
    case '6,0': return P(Cn.x - 6, Cn.y + 2.5, Cn.z + 13, Cn.x, Cn.y - 0.2, Cn.z + 2, 52);
    case '6,1': {
      // Hold the wide framing while the bolt drops; once it's in the net, push in on it.
      const q = ease(t, LAND_C + 0.15, LAND_C + 1.2);
      return [V(Cn.x - lerp(6, 5.5, q), Cn.y + lerp(2.5, -2.2, q), Cn.z + lerp(13, 11, q)), V(Cn.x, Cn.y + lerp(-0.2, -5.2, q), Cn.z + lerp(2, 3.2, q)), lerp(52, 40, q)];
    }
    case '7,0': case '8,0': case '8,1': case '9,0': case '9,1': {
      // Close on the caught bolt, drifting slowly round it.
      const p = restC().add(V(0, 0, -0.55).applyQuaternion(REST_Q)), s = clamp(prog(t, at(7), endOf(9, 1))), ang = lerp(-0.2, 0.3, s), d = lerp(2.0, 1.7, s);
      return [V(p.x + Math.sin(ang) * d * 0.6, p.y + d * 1.05, p.z + Math.cos(ang) * d * 0.75), p, 40];
    }
    case '10,0': return P(Cn.x - 3.6, Cn.y + 1.6, Cn.z + 6, Cn.x, Cn.y + 0.4, Cn.z, 40);
    case '10,1': return P(-150 + 10 * u, 135, 300, 0, 125, 0, 44);
    default: { const e = clamp(prog(t, a, DURATION)); return P(-700 - 30 * e, 250, 380 + 20 * e, -165, 100, 10, 46); }
  }
}
const W_OF = { '1,0': 1.6, '1,1': 1.4, '2,0': 1.3, '2,1': 1.0, '3,0': 1.0, '4,0': 1.1, '5,0': 1.4, '6,0': 1.6, '7,0': 1.2, '10,0': 0.9, '10,1': 1.5, '11,0': 2.0 };
const LATE_OF = { '1,0': -0.2, '4,0': 0.35, '11,0': 0.5, '2,1': -0.3, '3,0': 0.3, '10,0': 0.3 };
const BULGE = { '4,0': 34, '3,0': 20 };
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => { if (m <= 0) return 1; return W_OF[keyOf(m)] ?? Math.min(1.1, 0.55 * (BEATS[m].a - BEATS[m - 1].a)); };
  const LATE = (m) => LATE_OF[keyOf(m)] ?? 0;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  const w = next > n ? smooth(clamp(prog(t, BEATS[next].a + LATE(next) - 0.55 * W(next), BEATS[next].a + LATE(next) + 0.45 * W(next)))) : 0;
  const w0 = n > 0 ? smooth(clamp(prog(t, BEATS[n].a + LATE(n) - 0.55 * W(n), BEATS[n].a + LATE(n) + 0.45 * W(n)))) : 1;
  let [p, l, f] = pose(t, n);
  if (w0 < 1) { const [pp, lp, fp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); f = lerp(fp, f, w0); }
  if (w > 0) { const [pn, ln, fn] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); f = lerp(f, fn, w); }
  // Long moves along the face: swing out from the frame on the way, so it reads as a move, not a blur.
  if (w > 0 && BULGE[keyOf(next)]) p = p.clone().add(V(0, 0, BULGE[keyOf(next)] * Math.sin(Math.PI * w)));
  if (w0 < 1 && BULGE[keyOf(n)]) p = p.clone().add(V(0, 0, BULGE[keyOf(n)] * Math.sin(Math.PI * w0)));
  return [p, l, f];
}
const SMOOTH = [-0.5, -0.33, -0.17, 0, 0.17, 0.33, 0.5].map((d) => [d, Math.exp(-(d * d) / (2 * 0.22 * 0.22))]);
/** The lowest the camera may be at (x, z): street level only over the clear streets, else above the roofs. */
function floorAt(x, z) {
  const fleet = x < -380 ? smooth(clamp(prog(Math.abs(z - 30), 10, 24))) : 1;
  const plot = smooth(clamp(Math.max(prog(Math.abs(x), 62, 80), prog(Math.abs(z), 56, 74))));
  return 1.6 + 58 * Math.min(fleet, plot);
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  // The hook: the bolt rattles, then snaps.
  for (let k = 0; k < 5; k++) say(0.05 + k * (T.hook / 5), 'tick', 0.04, { pitch: 0.6 + k * 0.05 });
  say(T.hook, 'clack', 0.11, { pitch: 0.6 }); say(T.hook + 0.02, 'slap', 0.06); say(T.hook + 0.25, 'scrape', 0.05);
  say(at(1) + 0.1, 'whoosh', 0.06); say(T.graterUp, 'scrape', 0.06); say(at(1, 1) + 0.35, 'pop', 0.07, { pitch: 1.1 }); say(T.graterDown, 'whoosh', 0.05);
  for (let k = 0; k < 10; k++) say(T.glow0 + k * ((T.glow1 - T.glow0) / 10), 'tick', 0.035, { pitch: 1 + k * 0.04 });
  say(at(2, 1) + 0.1, 'whoosh', 0.05); say(at(2, 1) + 0.6, 'chime', 0.04, { pitch: 1047 });
  say(at(3) + 0.1, 'whoosh', 0.05);
  say(T.snapA, 'clack', 0.11, { pitch: 0.6 }); say(T.snapA + 0.02, 'slap', 0.06); say(T.snapA + 0.3, 'scrape', 0.05);
  say(at(4) + 0.1, 'whoosh', 0.06);
  say(T.snapB, 'clack', 0.11, { pitch: 0.55 }); say(T.fallB, 'whoosh', 0.07); say(T.fallB + fallTime, 'thud', 0.12, { pitch: 0.5 }); say(T.fallB + fallTime + 0.03, 'clack', 0.08, { pitch: 0.7 }); say(T.fallB + fallTime + 0.25, 'clack', 0.05, { pitch: 0.9 });
  say(at(5) + 0.25, 'chime', 0.04, { pitch: 1319 });
  for (let k = 0; k < 16; k++) say(T.check0 + 0.2 + k * ((T.check1 - T.check0) / 16), 'tick', 0.04, { pitch: 1 + k * 0.03 }); say(T.check1 + 0.05, 'kaching', 0.06);
  say(at(6) + 0.1, 'whoosh', 0.06);
  say(T.snapC, 'clack', 0.11, { pitch: 0.6 }); say(LAND_C, 'boing', 0.06, { pitch: 0.7 }); say(LAND_C + 0.05, 'rustle', 0.05);
  say(at(7) + 0.1, 'whoosh', 0.04); say(at(7) + 0.6, 'boing', 0.04, { pitch: 1.4 });
  say(at(8) + 0.2, 'glass', 0.05); for (let k = 0; k < 6; k++) say(at(8) + 0.5 + k * 0.28, 'tick', 0.03, { pitch: 1.6 + k * 0.08 });
  say(at(8, 1) + 0.3, 'glass', 0.06, { pitch: 0.8 });
  say(at(9) + 0.15, 'chime', 0.04, { pitch: 1568 }); say(at(9, 1) + 0.15, 'glass', 0.05);
  say(at(10) + 0.1, 'whoosh', 0.05); say(at(10) + 0.95, 'click', 0.08); say(at(10) + 1.0, 'chime', 0.05, { pitch: 1568 });
  say(at(10, 1) + 0.1, 'whoosh', 0.05); say(at(10, 1) + 0.6, 'kaching', 0.05);
  say(at(11) + 0.1, 'whoosh', 0.05);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '84px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This skyscraper<br>started snapping<br><span style="color:#ffe14a">its own bolts!</span> 😬`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const ask = el({ left: '0', right: '0', top: '1300px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff' }, over, '<span style="display:inline-block;padding:14px 30px;border-radius:26px;background:rgba(22,26,36,.88)">Would you work in this tower? 👇</span>');
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

// The cover: the whole tower under the headline, as the camera pulls out after the hook.
const COVER = at(1) + 0.8;
const look = new THREE.Vector3();
const STEEL = new THREE.Color('#8f959a'), GLASSY = new THREE.Color('#bfe4ff'), WARM = new THREE.Color('#ffd24a'), GREEN = new THREE.Color('#2fd35a'), GREEN_B = new THREE.Color('#5cff86'), WARM_B = new THREE.Color('#ffe58a');
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.4 : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];

  // One shot: the camera's path averaged over ±0.5 s. The cover is the whole tower under the headline.
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  if (coverStill) { p.copy(WIDE_TOWER[0]); l.copy(WIDE_TOWER[1]); f = WIDE_TOWER[2]; }
  else {
    for (const [d, w] of SMOOTH) { const [pp, ll, ff] = rawCamera(t + d); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
    p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
    p.y = Math.max(p.y, floorAt(p.x, p.z));
  }
  camera.position.copy(p); look.copy(l); camera.lookAt(look);
  if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
  const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.02, 0.05, 2); camera.updateProjectionMatrix();
  bokeh.uniforms.focus.value = dist;

  // Sun and shadows centred on what the camera looks at, sized to the shot.
  const half = clamp(dist * 0.55, 6, 420);
  light.target.position.copy(l); light.position.copy(l).add(SUN.clone().setLength(Math.max(200, half * 2.2)));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.5) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 6 + 400 }); sc.updateProjectionMatrix(); }
  tower.moveLifts(t);

  // The cheese grater rises beside the tower for its nickname, then sinks.
  const gq = coverStill ? 0 : ease(t, T.graterUp, T.graterUp + 1.0) * (1 - ease(t, T.graterDown, T.graterDown + 0.9));
  grater.visible = gq > 0.01; grater.position.y = -125 * (1 - gq);

  // Bolt A: in the hook it rattles and snaps (a glimpse of what's coming); back home while the camera is far away;
  // in line 3 it snaps for real, slides out its metre and stays lodged.
  {
    const hookS = ease(t, T.hook, T.hook + 0.6) * (t < at(1) + 1.2 ? 1 : 0), realS = ease(t, T.snapA, T.snapA + 0.7), s = Math.max(hookS, realS);
    const rattle = (t < T.hook || (t > at(3) && t < T.snapA)) ? 0.03 * Math.sin(t * 70) * clamp(prog(t, t < T.hook ? 0 : at(3) + 0.3, t < T.hook ? T.hook : T.snapA)) : 0;
    hA.position.copy(hA.home).addScaledVector(hA.normal, 1.0 * s); hA.quaternion.copy(hA.quat0); hA.rotateX(0.35 * s + rattle); hA.rotateY(0.15 * s);
  }
  // B: snaps and falls to the plaza.
  { const pb = pieceB(t), s = ease(t, T.snapB, T.snapB + 0.3); hB.quaternion.copy(hB.quat0);
    if (pb) { hB.position.copy(pb); hB.rotateX((t - T.fallB) * 7); hB.rotateY((t - T.fallB) * 4); if (t - T.fallB > fallTime) { hB.quaternion.setFromEuler(new THREE.Euler(0, 0.4, 0)); hB.position.y = LAND_B; } }
    else hB.position.copy(hB.home).addScaledVector(hB.normal, 1.1 * s); }
  // C: snaps, drops into the net, and lies there for the close-ups.
  { const pc = pieceC(t), s = ease(t, T.snapC, T.snapC + 0.35); hC.quaternion.copy(hC.quat0);
    if (pc) { hC.position.copy(pc); if (t > LAND_C) hC.quaternion.setFromEuler(new THREE.Euler(0, 2.4, 0.15)); else hC.rotateX((t - T.snapC) * 6); }
    else hC.position.copy(hC.home).addScaledVector(hC.normal, 1.0 * s); }
  const netHit = clamp(prog(t, LAND_C, LAND_C + 0.35));
  net.sag(netHit * (1 + 0.25 * Math.sin((t - LAND_C) * 14) * Math.exp(-(t - LAND_C) * 3)), [0, (restC()?.z ?? 0) - net.position.z]);
  net.visible = coverStill || t > at(5, 1);

  // Why: hydrogen atoms drift in (x-ray), the steel turns glassy and cracks; shiny again "outside"; x-ray "inside".
  const xray = coverStill ? 0 : Math.max(ease(t, at(8) + 0.1, at(8) + 0.6) * (1 - ease(t, at(9) - 0.05, at(9) + 0.3)), ease(t, at(9, 1) + 0.05, at(9, 1) + 0.4) * (1 - ease(t, at(10) - 0.1, at(10) + 0.3)));
  const glassy = Math.max(ease(t, at(8, 1) + 0.05, at(8, 1) + 0.6) * (1 - ease(t, at(9) - 0.05, at(9) + 0.3)), ease(t, at(9, 1) + 0.05, at(9, 1) + 0.4) * (1 - ease(t, at(10) - 0.1, at(10) + 0.3)));
  hC.steel.color.copy(STEEL).lerp(GLASSY, glassy); hC.steel.opacity = 1 - 0.62 * xray; hC.steel.depthWrite = xray < 0.05;
  hC.crack.visible = glassy > 0.03; hC.crack.material.opacity = glassy;
  showAtoms(coverStill ? 0 : ease(t, at(8) + 0.15, endOf(8) - 0.1) * (1 - ease(t, at(9) - 0.1, at(9) + 0.25)), t);
  // The fix: a new bolt slides into C's hole.
  const ins = ease(t, at(10) + 0.25, at(10) + 0.95); fresh.visible = !coverStill && t > at(10);
  fresh.position.copy(hC.home).addScaledVector(hC.normal, 2.2 * (1 - ins));

  showSparks(t >= T.snapC && t < T.snapC + 1 ? hC.home : t >= T.snapB && t < T.snapB + 1 ? hB.home : t >= T.snapA && t < T.snapA + 1 ? hA.home : t >= T.hook && t < T.hook + 1 ? hA.home : null,
    t >= T.snapC ? hC.normal : t >= T.snapB ? hB.normal : hA.normal, t >= T.snapC ? t - T.snapC : t >= T.snapB ? t - T.snapB : t >= T.snapA ? t - T.snapA : t - T.hook);
  if (coverStill) { [hA, hB, hC].forEach((h) => { h.position.copy(h.home); h.quaternion.copy(h.quat0); }); sparks.visible = false; }

  // The red ring on whichever bolt is breaking.
  const ringOn = coverStill ? null : t > 0.25 && t < at(1) - 0.3 ? hA : t > at(3, 1) - 0.1 && t < at(4) - 0.4 ? hA : t > T.snapB - 0.4 && t < at(5) + 0.5 ? hB : t > T.snapC - 0.4 && t < at(7) - 0.2 ? hC : null;
  ring.visible = !!ringOn;
  if (ringOn) { ringOn.updateMatrixWorld(); ring.position.copy(ringOn.localToWorld(V(0, 0, -0.45))); ring.scale.setScalar(Math.max(2.4, p.distanceTo(ring.position) * 0.11) * (1 + 0.1 * Math.sin(t * 11))); }

  // The frame's joints light up gold for "three thousand bolts"; then the check turns them green, bottom to top.
  const glowY = coverStill ? -1 : t > T.glow0 - 0.1 && t < at(2, 1) - 0.35 ? lerp(20, 240, ease(t, T.glow0, T.glow1)) : -1;
  const checking = !coverStill && t > T.check0 - 0.5 && t < at(6);
  const cy = cradleY(t);
  if (glowY > 0) tower.check(glowY, WARM, WARM_B); else tower.check(checking ? cy + 6 : -1, GREEN, GREEN_B);

  // The cradle: at joint S with the worker holding up a bolt for size; then climbing the face for the check.
  const showing = !coverStill && t > at(2, 1) - 1.0 && t < at(3) + 0.4;
  cradle.visible = showing || checking; spare.visible = showing;
  if (showing) cradle.position.set(S.x + 1.2, S.y - 2.0, HALF + 2.6); else cradle.position.set(-2, cy, HALF + 2.6);
  crew.forEach((c, j) => { c.still(); if (showing && j === 0) { c.arms[0].rotation.set(-1.25, 0, 0.3); c.arms[1].rotation.set(-1.25, 0, -0.3); c.rotation.y = -0.3; } else { c.arms[1].rotation.set(-1.4 + 0.2 * Math.sin(t * 3 + j), 0, 0); c.rotation.y = Math.PI; } });

  // Traffic: buses and cabs along Fleet Street and the street south of the tower; people outside the hoarding.
  buses.forEach((bus, j) => { const fleet = j < 2; const x = fleet ? -1150 + ((t * 9 + j * 260) % 700) : -60 + ((t * 7) % 130); bus.position.set(x, 0, fleet ? 30 + (j ? -3.5 : 3.5) : 46); bus.rotation.y = 0; });
  cabs.forEach((c, j) => { const fleet = j < 2; const x = fleet ? -460 - ((t * 12 + j * 200) % 650) : 60 - ((t * 10 + j * 50) % 130); c.position.set(x, 0, fleet ? 30 + (j ? 3.5 : -3.5) : 49.5); c.rotation.y = Math.PI; });
  walkers.forEach((w, j) => { const dir = j % 2 ? 1 : -1, x = -60 + ((((t * 1.3 * dir + j * 13) % 120) + 120) % 120); w.still(); w.position.set(x, 0.25, 39 + (j % 3) * 0.9); w.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; w.walk(t * 0.8 + j, 0.45); });

  // Words.
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, COVER + 0.1, COVER + 0.4));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 0) ch = ['🏢 Leadenhall Building, London', pop(t, a + 0.25)];
    else if (i === 1 && k === 1) ch = ['🧀 "The Cheese Grater"', pop(t, a + 0.05)];
    else if (i === 2 && k === 0) { const q = ease(t, T.glow0, T.glow1); ch = [`🔩 ${(Math.round((3000 * q) / 50) * 50).toLocaleString('en-GB')} bolts`, pop(t, T.glow0)]; }
    else if (i === 2 && k === 1) ch = ['💪 as long as your arm', pop(t, a + 0.35)];
    else if (i === 3 && k === 0) ch = ['📅 2014', pop(t, a + 0.15)];
    else if (i === 3 && k === 1) ch = [t > T.snapA ? '💥 snapped!' : '📅 2014', t > T.snapA ? pop(t, T.snapA) : 1];
    else if (i === 4 && k === 0) ch = [t > T.snapB ? '💥 another one!' : '📅 a week later', t > T.snapB ? pop(t, T.snapB) : pop(t, a + 0.3)];
    else if (i === 4 && k === 1) ch = t > T.fallB + fallTime ? ['⬇️ hit the ground!', pop(t, T.fallB + fallTime)] : ['💥 another one!', 1];
    else if (i === 5 && k === 0) ch = ['✅ nobody hurt', pop(t, a + 0.2)];
    else if (i === 5 && k === 1) { const q = clamp(prog(t, T.check0, T.check1)); ch = [`🔍 ${(Math.round((3000 * q) / 10) * 10).toLocaleString('en-GB')} checked`, pop(t, a + 0.1)]; }
    else if (i === 6 && k === 0) ch = [t > T.snapC ? '💥 a third one!' : '📅 January 2015', t > T.snapC ? pop(t, T.snapC) : pop(t, a + 0.2)];
    else if (i === 6 && k === 1) ch = t > LAND_C ? ['🥅 caught!', pop(t, LAND_C)] : ['💥 a third one!', 1];
    else if (i === 7) ch = ['🤔 why?', pop(t, a + 0.15)];
    else if (i === 8 && k === 0) ch = ['⚛️ hydrogen got inside', pop(t, a + 0.3)];
    else if (i === 8 && k === 1) ch = ['🧊 brittle, like glass', pop(t, a + 0.2)];
    else if (i === 9 && k === 0) ch = ['✨ outside: looks perfect', pop(t, a + 0.2)];
    else if (i === 9 && k === 1) ch = ['⚠️ inside: weak', pop(t, a + 0.15)];
    else if (i === 10 && k === 0) ch = ['🔩 new bolts', pop(t, a + 0.5)];
    else if (i === 10 && k === 1) ch = ['✅ tower safe', pop(t, a + 0.4)];
  }
  chip.style.top = i === 1 && k === 0 ? '1400px' : '300px';   // under the headline while it's still up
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
  music: { mood: 'pulse', seed: 2015, level: 0.24, warm: true, scenes: [{ start: 0, end: at(3), kind: 'hero' }, { start: at(3), end: at(7), kind: 'device' }, { start: at(7), end: at(10), kind: 'reveal' }, { start: at(10), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2), nodes: { A: A.toArray().map((v) => +v.toFixed(1)), B: B.toArray().map((v) => +v.toFixed(1)), C: Cn.toArray().map((v) => +v.toFixed(1)), S: S.toArray().map((v) => +v.toFixed(1)) } },
});
