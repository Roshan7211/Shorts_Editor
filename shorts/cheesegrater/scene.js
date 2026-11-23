/*
 * This skyscraper slopes backwards… just so it won't block a cathedral: the Leadenhall Building (the Cheesegrater),
 * in ONE SHOT with no cuts (Roshan, 10 Nov 2026), photographic, golden hour over the City.
 *
 * The camera has a framing for every beat (`POSES`); it eases from one to the next around each change of line, and the
 * whole path is then averaged over ±0.9 s, so every move glides. Never inside a block: over the ordinary City it stays
 * above the roofs, and drops to street level only over the clear streets (Fleet Street, the tower's plot).
 *
 * Lines: 0 high over the City, the wedge tower with St Paul's in front     1 in to the tower ("Leadenhall Building ·
 *   2014"); along to the dome ("St Paul's")     2 down into Fleet Street: the protected view, a golden beam to the
 *   dome; up and round to the side as the tower, standing straight, leans back from it, shy     3 a giant cheese grater
 *   rises beside it, "The Cheesegrater", and sinks     4 in to a joint of the steel frame: a bolt snaps and slides out,
 *   "1 metre"     5 down to another joint: a second snaps, and the camera follows the piece down to the plaza
 *   6 the street outside the hoarding, people walking; up the face with the cleaning cradle as every joint turns
 *   green; wide, "3,000"     7 a third joint: the bolt breaks and drops into a safety net     8 the bolt turns
 *   see-through, cracks inside; a new shiny bolt slides in     9 all the way back out to the skyline at sunset
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { BASE, DOME, FLEET, HALF, TOP, buildBolt, buildBus, buildCab, buildCity, buildCradle, buildGrater, buildNet, buildStPauls, buildTower, buildViewLine, lean, makeSky, nearestNode } from './world.js';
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
const paul = buildStPauls(); scene.add(paul);
const tower = buildTower(); scene.add(tower);
const grater = buildGrater(120); grater.position.set(-150, 0, 70); grater.rotation.y = 0.3; scene.add(grater);
// The view line: from the eye in Fleet Street over the dome, ending just short of the tower's sloped face. Standing
// straight, the tower pokes into it (the line turns red); sloped back, it clears it.
const VIEW_TO = V(-12, 185, 10), beam = buildViewLine(FLEET.distanceTo(VIEW_TO), 22); beam.position.copy(FLEET); beam.lookAt(VIEW_TO); scene.add(beam);
const GOLDC = new THREE.Color('#ffc94a'), REDC = new THREE.Color('#ff3b30');

// The three joints whose bolts break, and their stand-in bolts.
const nodeA = nearestNode(tower, 'south', V(-2, 112, 25)), nodeB = nearestNode(tower, 'south', V(-10, 42, 25)), nodeC = nearestNode(tower, 'south', V(6, 84, 25));
const A = nodeA.p, B = nodeB.p, Cn = nodeC.p;
const HERO = 4;   // the top-middle bolt of each plate
const heroes = [nodeA, nodeB, nodeC].map((n) => { const b = n.bolts[HERO]; tower.hideBolt(b); const bolt = buildBolt(); bolt.position.copy(b.p); bolt.quaternion.copy(n.quat); scene.add(bolt); return Object.assign(bolt, { home: b.p.clone(), normal: n.normal.clone(), quat0: n.quat.clone() }); });
const fresh = buildBolt(true); fresh.quaternion.copy(nodeC.quat); scene.add(fresh);
const net = buildNet(); net.position.copy(Cn).add(V(0, -4.2, 3.6)); scene.add(net);
const cradle = buildCradle(); scene.add(cradle);
const crew = [0, 1].map((k) => { const p = toyPerson(k + 3, null, true); p.scale.setScalar(2.7); cradle.add(p); p.position.set(k ? 1.6 : -1.4, 0.15, 0); p.rotation.y = Math.PI; return p; });
const torches = crew.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.35, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#222', emissive: '#fff2c0', emissiveIntensity: 0.6 })); cradle.add(m); return m; });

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
  sparks.visible = age > 0 && age < 0.9 && !!origin; if (!sparks.visible) return;
  const side = V(-normal.z, 0, normal.x), pos = sparkGeo.attributes.position;
  sparkDir.forEach((d, k) => { const p = origin.clone().addScaledVector(side, d.x * age).addScaledVector(normal, d.z * age); p.y += d.y * age - 4.9 * age * age; pos.setXYZ(k, p.x, p.y, p.z); });
  pos.needsUpdate = true; sparks.material.opacity = 1 - age / 0.9;
}

// A red ring that points at the bolt that breaks.
const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineWidth = 30; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke(); g.lineWidth = 20; g.strokeStyle = '#ff2d2d'; g.beginPath(); g.arc(128, 128, 98, 0, Math.PI * 2); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
ring.renderOrder = 10; scene.add(ring);

/* --------------------------------------------------------------- the events --- */

const T = {
  snapA: at(4) + 0.6, snapB: at(5) + 1.0, fallB: at(5) + 1.35, snapC: at(7) + 0.75,
  leanOut: at(2, 1) + 0.55, straighten: at(2) + 0.2,
  graterUp: at(3) + 0.3, graterDown: at(3, 2) + 0.2,
  check0: at(6, 1) - 0.1, check1: at(6, 2) + 0.9,
};
const GRAV = 15, GRAV_B = 28;
const LAND_B = 0.4;                           // the pavement outside the hoarding
const fallTime = Math.sqrt((2 * (B.y - LAND_B)) / GRAV_B), OUT_B = (10.5 - 1.1) / fallTime;

/** Where the falling piece of bolt B is at t (or null before it falls). */
function pieceB(t) {
  const dt = t - T.fallB; if (dt < 0) return null;
  const s = Math.min(dt, fallTime), out = heroes[1].home.clone().addScaledVector(heroes[1].normal, 1.1 + s * OUT_B);
  out.y = Math.max(LAND_B, heroes[1].home.y - 0.5 * GRAV_B * s * s);
  return out;
}
const DROP_C = 5.0, FALL_C = Math.sqrt((2 * DROP_C) / GRAV), LAND_C = T.snapC + 0.35 + FALL_C;
/** Where bolt C is once it has broken free: falling, then lying in the net as it sags. */
const pieceC = (t) => { const dt = t - T.snapC - 0.35; if (dt < 0) return null; const s = Math.min(dt, FALL_C); const p = heroes[2].home.clone().addScaledVector(heroes[2].normal, 1.0 + s * 1.6); p.y -= 0.5 * GRAV * s * s; if (dt > FALL_C) p.y -= 1.04 * clamp(prog(t, LAND_C, LAND_C + 0.35)); return p; };
const cradleY = (t) => lerp(BASE + 6, TOP - 6, ease(t, T.check0, T.check1));

/* -------------------------------------------------------------- the camera --- */

/** The framing each beat wants at t: [position, look at, fov]. */
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  const P = (px, py, pz, lx, ly, lz, fov = 42) => [V(px, py, pz), V(lx, ly, lz), fov];
  const key = `${i},${k}`;
  switch (key) {
    case '0,0': return P(-150 + 15 * u, 140, 590 - 15 * u, -25, 135, 0, 46);
    case '0,1': return P(-610 - 15 * u, 140, 510, -190, 105, 10, 50);
    case '1,0': return P(-250 + 15 * u, 165, 255 - 10 * u, 0, 125, 0, 42);
    case '1,1': return P(-330 - 20 * u, 150, 300, -150, 95, 40, 42);
    case '1,2': return P(-480 - 15 * u, 116, 230, -320, 74, 30, 40);
    case '2,0': return P(FLEET.x + 30 * u, 3.2, FLEET.z + 2, -320, 72, 28, 34);
    case '2,1': return P(-630 + 12 * u, 150, 470, -180, 112, 15, 52);
    case '2,2': return P(-618 + 10 * u, 150, 470, -180, 112, 15, 52);
    case '3,0': return P(-395 + 25 * u, 135, 490 - 25 * u, -85, 100, 35, 46);
    case '3,1': return P(-340 + 20 * u, 125, 420 - 20 * u, -85, 98, 35, 46);
    case '3,2': return P(-125, 124, 205, A.x - 10, A.y + 2, A.z, 44);
    case '4,0': return P(A.x - 6 + u, A.y + 2.2, A.z + 9 - u, A.x, A.y, A.z, 40);
    case '4,1': return P(A.x - 4.6 + 0.6 * u, A.y + 2.4, A.z + 6.4 - 0.8 * u, A.x + 0.1, A.y + 1.7, A.z + 1.0, 40);
    case '5,0': case '5,1': {
      // In on the joint; when the piece falls, pull back and down with it to the pavement where it lands.
      const q = smooth(clamp(prog(t, T.fallB - 0.1, T.fallB + fallTime + 0.2))), p = pieceB(t) ?? heroes[1].home, m = Math.min(1, q * 3);
      const pos = V(lerp(B.x - 6, B.x - 15, q), lerp(B.y + 2, 6.5, q), lerp(B.z + 10, 55, q));
      return [pos, V(lerp(B.x, p.x, m), lerp(B.y, p.y, m), lerp(B.z, p.z, m)), 42];
    }
    case '6,0': return P(B.x - 20 + 4 * u, 4.5, 55, B.x + 3, 1.2, 37, 44);
    case '6,1': { const y = cradleY(t); return P(-22, y + 4, HALF + 38, -2, y, HALF + 2, 42); }
    case '6,2': return P(-150 + 10 * u, 135, 300, 0, 125, 0, 44);
    case '7,0': return P(Cn.x - 6, Cn.y + 1.6, Cn.z + 11.5, Cn.x, Cn.y - 2.3, Cn.z + 2, 47);
    case '7,1': return P(Cn.x - 5.5, Cn.y - 2.2, Cn.z + 11, Cn.x, Cn.y - 5.2, Cn.z + 3.2, 40);
    case '8,0': { const p = pieceC(t) ?? heroes[2].home; return P(p.x + 0.6, p.y + 2.0, p.z + 3.2, p.x - 0.34, p.y, p.z + 0.37, 38); }
    case '8,1': return P(Cn.x - 3.6, Cn.y + 1.6, Cn.z + 6, Cn.x, Cn.y + 0.4, Cn.z, 40);
    default: { const e = clamp(prog(t, a, DURATION)); return P(-700 - 30 * e, 250, 380 + 20 * e, -165, 100, 10, 46); }
  }
}
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01));
  const W = (m) => { if (m <= 0) return 1; const c = `${BEATS[m].i},${BEATS[m].k}`; return { '5,0': 1.3, '2,1': 1.7, '0,1': 1.6, '1,0': 1.6, '4,0': 1.5, '3,2': 1.2, '9,0': 2.2 }[c] ?? Math.min(1.1, 0.55 * (BEATS[m].a - BEATS[m - 1].a)); };
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  const LATE = (m) => ({ '5,0': -0.1, '9,0': 0.7, '2,1': -0.25 }[`${BEATS[m].i},${BEATS[m].k}`] ?? 0);
  const w = next > n ? smooth(clamp(prog(t, BEATS[next].a + LATE(next) - 0.55 * W(next), BEATS[next].a + LATE(next) + 0.45 * W(next)))) : 0;
  const w0 = n > 0 ? smooth(clamp(prog(t, BEATS[n].a + LATE(n) - 0.55 * W(n), BEATS[n].a + LATE(n) + 0.45 * W(n)))) : 1;
  let [p, l, f] = pose(t, n);
  if (w0 < 1) { const [pp, lp, fp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); f = lerp(fp, f, w0); }
  if (w > 0) { const [pn, ln, fn] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); f = lerp(f, fn, w); }
  // Down the face from joint A to joint B: swing out from the frame on the way, so it reads as a move, not a blur.
  const BULGE = { '5,0': 34 }, keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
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
  say(0.02, 'chime', 0.05, { pitch: 1047 }); say(at(0, 1) + 0.1, 'whoosh', 0.05);
  say(at(1) + 0.1, 'whoosh', 0.05); say(at(1, 2) + 0.05, 'chime', 0.05, { pitch: 784 }); say(at(1, 2) + 0.3, 'chime', 0.04, { pitch: 1175 });
  say(at(2) + 0.1, 'whoosh', 0.06); say(at(2) + 0.5, 'glass', 0.04); say(T.leanOut, 'creak', 0.07, { dur: 1.0, pitch: 0.6 }); say(at(2, 2) + 0.1, 'boing', 0.05, { pitch: 1.2 });
  say(T.graterUp, 'scrape', 0.06); say(at(3, 1) + 0.05, 'pop', 0.07, { pitch: 1.1 }); say(T.graterDown, 'whoosh', 0.05);
  say(at(3, 2) + 0.4, 'whoosh', 0.05);
  say(T.snapA, 'clack', 0.1, { pitch: 0.6 }); say(T.snapA + 0.02, 'slap', 0.06); say(T.snapA + 0.3, 'scrape', 0.05); say(at(4, 1) + 0.15, 'creak', 0.05, { dur: 0.6, pitch: 1.2 });
  say(T.snapB, 'clack', 0.1, { pitch: 0.55 }); say(T.fallB, 'whoosh', 0.07); say(T.fallB + fallTime, 'thud', 0.12, { pitch: 0.5 }); say(T.fallB + fallTime + 0.03, 'clack', 0.08, { pitch: 0.7 }); say(T.fallB + fallTime + 0.25, 'clack', 0.05, { pitch: 0.9 });
  say(at(6) + 0.2, 'chime', 0.04, { pitch: 1319 });
  for (let k = 0; k < 16; k++) say(T.check0 + 0.2 + k * ((T.check1 - T.check0) / 16), 'tick', 0.04, { pitch: 1 + k * 0.03 }); say(T.check1 + 0.05, 'kaching', 0.06);
  say(T.snapC, 'clack', 0.1, { pitch: 0.6 }); say(T.snapC + 0.35 + Math.sqrt((2 * 5.0) / GRAV), 'boing', 0.06, { pitch: 0.7 }); say(T.snapC + 0.4 + Math.sqrt((2 * 5.0) / GRAV), 'rustle', 0.05);
  say(at(8) + 0.2, 'glass', 0.05); say(at(8, 1) + 0.15, 'scrape', 0.05); say(at(8, 1) + 0.75, 'click', 0.07); say(at(8, 1) + 0.8, 'chime', 0.05, { pitch: 1568 });
  say(at(9) + 0.1, 'whoosh', 0.06);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '84px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This skyscraper<br>slopes back…<br><span style="color:#ffe14a">to dodge a<br>cathedral!</span> ⛪`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const ask = el({ left: '0', right: '0', top: '1300px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff' }, over, '<span style="display:inline-block;padding:14px 30px;border-radius:26px;background:rgba(22,26,36,.88)">Would you work under it? 👇</span>');
const follow = followButton(over, { top: 1440, font: FONT });
// A gold viewfinder round the dome in the Fleet Street shot: "this is the view that's protected".
const finder = el({ left: '0', top: '0', width: '100px', height: '100px', opacity: '0', pointerEvents: 'none' });
for (const [x, y] of [[0, 0], [1, 0], [0, 1], [1, 1]]) el({ [x ? 'right' : 'left']: '0', [y ? 'bottom' : 'top']: '0', width: '70px', height: '70px', boxSizing: 'border-box', borderColor: '#ffd23f', borderStyle: 'solid', borderWidth: `${y ? 0 : 12}px ${x ? 12 : 0}px ${y ? 12 : 0}px ${x ? 0 : 12}px`, borderRadius: `${!x && !y ? 18 : 0}px ${x && !y ? 18 : 0}px ${x && y ? 18 : 0}px ${!x && y ? 18 : 0}px`, filter: 'drop-shadow(0 4px 10px rgba(0,0,0,.45))' }, finder);
const project = (v) => { camera.updateMatrixWorld(); const q = v.clone().project(camera); return [(q.x * 0.5 + 0.5) * 1080, (-q.y * 0.5 + 0.5) * 1920]; };

/* ---------------------------------------------------------------- render --- */

const look = new THREE.Vector3();
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.4 : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];

  // One shot: the camera's path averaged over 1.8 s.
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const [pp, ll, ff] = rawCamera(t + d); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  p.y = Math.max(p.y, floorAt(p.x, p.z));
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

  // The tower: straightens at Fleet Street, then leans back with a shy wobble.
  const straight = ease(t, T.straighten, T.straighten + 0.8), back = ease(t, T.leanOut, T.leanOut + 1.0);
  const wob = t > T.leanOut + 0.7 && t < at(3) ? 0.06 * Math.sin((t - T.leanOut - 0.7) * 9) * Math.exp(-(t - T.leanOut - 0.7) * 2.2) : 0;
  lean.value = coverStill ? 0 : clamp(straight - back, 0, 1) + wob;
  tower.moveLifts(t);

  // The view line from Fleet Street.
  // It grows out from the eye as the camera rises off the street; red while the straight tower pokes into it.
  const grow = coverStill ? 0 : ease(t, at(2, 1) - 1.0, at(2, 1) + 0.1), beamQ = grow > 0 ? 1 - ease(t, at(3) - 0.2, at(3) + 0.6) : 0;
  const clash = smooth(clamp(prog(grow, 0.9, 1))) * smooth(clamp(prog(lean.value, 0.35, 0.75)));
  beam.scale.setScalar(Math.max(0.001, grow)); beam.mat.color.copy(GOLDC).lerp(REDC, clash); beam.edge.material.color.copy(beam.mat.color);
  beam.mat.opacity = (0.3 + 0.12 * clash) * beamQ; beam.edge.material.opacity = 0.06 * beamQ; beam.visible = beamQ > 0.01 && grow > 0.001;
  const [fx, fy] = project(DOME.clone().add(V(0, 66, 0))), [, ty] = project(DOME.clone().add(V(0, 116, 0))), fh = Math.max(60, (fy - ty) * 2.25);
  const fq = coverStill || i !== 2 || k !== 0 ? 0 : ease(t, a + 0.5, a + 0.9) * (1 - ease(t, at(2, 1) - 0.9, at(2, 1) - 0.5));
  Object.assign(finder.style, { opacity: String(fq), left: `${fx - fh * 0.62}px`, top: `${fy - fh * 0.55}px`, width: `${fh * 1.24}px`, height: `${fh * 1.1}px` });

  // The cheese grater rises and sinks.
  const gq = coverStill ? 0 : ease(t, T.graterUp, T.graterUp + 1.2) * (1 - ease(t, T.graterDown, T.graterDown + 1.0));
  grater.visible = gq > 0.01; grater.position.y = -125 * (1 - gq);

  // The bolts. A: snaps, slides out its full metre and hangs, lodged. B: snaps, falls to the plaza. C: falls into the net.
  const [hA, hB, hC] = heroes;
  { const s = ease(t, T.snapA, T.snapA + 0.7); hA.position.copy(hA.home).addScaledVector(hA.normal, 1.0 * s); hA.quaternion.copy(hA.quat0); hA.rotateX(0.35 * s); hA.rotateY(0.15 * s); }
  { const pb = pieceB(t), s = ease(t, T.snapB, T.snapB + 0.5); hB.quaternion.copy(hB.quat0);
    if (pb) { hB.position.copy(pb); hB.rotateX((t - T.fallB) * 7); hB.rotateY((t - T.fallB) * 4); if (t - T.fallB > fallTime) { hB.quaternion.setFromEuler(new THREE.Euler(0, 0.4, 0)); hB.position.y = 0.45; } }
    else hB.position.copy(hB.home).addScaledVector(hB.normal, 1.1 * s); }
  { const pc = pieceC(t), s = ease(t, T.snapC, T.snapC + 0.35); hC.quaternion.copy(hC.quat0);
    if (pc) { hC.position.copy(pc); if (t > LAND_C) hC.quaternion.setFromEuler(new THREE.Euler(0, 2.4, 0.15)); else hC.rotateX((t - T.snapC) * 6); }
    else hC.position.copy(hC.home).addScaledVector(hC.normal, 1.0 * s); }
  const netHit = clamp(prog(t, LAND_C, LAND_C + 0.35));
  net.sag(netHit * (1 + 0.25 * Math.sin((t - LAND_C) * 14) * Math.exp(-(t - LAND_C) * 3)), [0, (pieceC(LAND_C + 1)?.z ?? 0) - net.position.z]);
  // C turns see-through to show the cracks; then a new bolt slides into its hole.
  const xr = ease(t, at(8) + 0.2, at(8) + 0.8) * (1 - ease(t, at(8, 1), at(8, 1) + 0.4));
  hC.steel.color.set('#8f959a').lerp(new THREE.Color('#5e5148'), xr); hC.crack.visible = xr > 0.05; hC.crack.material.opacity = xr;
  const ins = ease(t, at(8, 1) + 0.1, at(8, 1) + 0.8); fresh.visible = !coverStill && t > at(8, 1) - 0.2;
  fresh.position.copy(hC.home).addScaledVector(hC.normal, 2.2 * (1 - ins));
  showSparks(t >= T.snapC && t < T.snapC + 1 ? hC.home : t >= T.snapB && t < T.snapB + 1 ? hB.home : t >= T.snapA && t < T.snapA + 1 ? hA.home : null, t >= T.snapC ? hC.normal : t >= T.snapB ? hB.normal : hA.normal, t >= T.snapC ? t - T.snapC : t >= T.snapB ? t - T.snapB : t - T.snapA);
  if (coverStill) { [hA, hB, hC].forEach((h) => { h.position.copy(h.home); h.quaternion.copy(h.quat0); }); sparks.visible = false; }
  // The red ring on whichever bolt is breaking.
  const ringOn = coverStill ? null : t > T.snapA - 0.3 && t < at(5) - 0.9 ? hA : t > T.snapB - 0.3 && t < at(6) + 0.9 ? hB : t > T.snapC - 0.3 && t < at(8) - 0.1 ? hC : null;
  ring.visible = !!ringOn;
  if (ringOn) { ringOn.updateMatrixWorld(); ring.position.copy(ringOn.localToWorld(V(0, 0, -0.45))); const rs = Math.max(2.4, p.distanceTo(ring.position) * 0.11) * (1 + 0.1 * Math.sin(t * 11)); ring.scale.setScalar(rs); }

  // The bolt check: the cradle climbs the south face, every joint below it turns green, then fades back.
  const checking = t > T.check0 - 0.5 && t < at(7) && !coverStill;
  cradle.visible = checking; const cy = cradleY(t); cradle.position.set(-2, cy, HALF + 2.6);
  crew.forEach((c, j) => { c.still(); c.arms[1].rotation.set(-1.4 + 0.2 * Math.sin(t * 3 + j), 0, 0); });
  torches.forEach((m, j) => { m.position.set(j ? 1.6 : -1.4, 1.35, -0.45); });
  tower.check(checking ? cy + 6 : -1);

  // Traffic: buses and cabs along Fleet Street and the street south of the tower; people outside the hoarding.
  buses.forEach((bus, j) => { const fleet = j < 2; const x = fleet ? -1150 + ((t * 9 + j * 260) % 700) : -60 + ((t * 7) % 130); bus.position.set(x, 0, fleet ? 30 + (j ? -3.5 : 3.5) : 46); bus.rotation.y = 0; });
  cabs.forEach((c, j) => { const fleet = j < 2; const x = fleet ? -460 - ((t * 12 + j * 200) % 650) : 60 - ((t * 10 + j * 50) % 130); c.position.set(x, 0, fleet ? 30 + (j ? 3.5 : -3.5) : 49.5); c.rotation.y = Math.PI; });
  walkers.forEach((w, j) => { const dir = j % 2 ? 1 : -1, x = -60 + ((((t * 1.3 * dir + j * 13) % 120) + 120) % 120); w.still(); w.position.set(x, 0.25, 39 + (j % 3) * 0.9); w.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; w.walk(t * 0.8 + j, 0.45); });

  // Words.
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, at(0, 1) + 0.35, at(0, 1) + 0.75));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 0) ch = ['🏢 Leadenhall Building · 2014', pop(t, a + 0.25)];
    else if (i === 1 && k === 2) ch = ["⛪ St Paul's", pop(t, a + 0.05)];
    else if (i === 2 && k === 0 && t < at(2, 1) - 0.7) ch = ['👁️ the protected view', pop(t, a + 0.6)];
    else if (i === 2 && k === 1 && lean.value > 0.5) ch = ['🚫 blocks the view!', pop(t, a + 0.15)];
    else if (i === 2 && k === 1) ch = ['', 0];
    else if (i === 2 && k === 2) ch = ['😳 shy!', pop(t, a + 0.05)];
    else if (i === 3 && (k === 1 || (k === 2 && t < a + 0.5))) ch = ['🧀 The Cheesegrater', pop(t, at(3, 1) + 0.05)];
    else if (i === 4 && k === 1) ch = ['📏 1 metre long!', pop(t, a + 0.05)];
    else if ((i === 5 && k === 1 && t > T.fallB + fallTime) || (i === 6 && k === 0 && t < a + 0.35)) ch = ['💥 hit the ground!', pop(t, T.fallB + fallTime)];
    else if (i === 6 && k === 0) ch = ['✅ nobody hurt', pop(t, a + 0.35)];
    else if (i === 6 && k >= 1) { const q = clamp(prog(t, T.check0, T.check1)); ch = [`🔩 ${(Math.round((3000 * q) / 10) * 10).toLocaleString('en-GB')} checked`, pop(t, at(6, 1) + 0.1)]; }
    else if (i === 7 && k === 1) ch = ['🥅 caught!', pop(t, LAND_C)];
    else if (i === 8 && k === 0) ch = ['🧪 brittle inside', pop(t, a + 0.35)];
    else if (i === 8 && k === 1) ch = ['🔩 new bolts', pop(t, a + 0.6)];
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
  music: { mood: 'pulse', seed: 2014, level: 0.24, warm: true, scenes: [{ start: 0, end: at(4), kind: 'hero' }, { start: at(4), end: at(9), kind: 'device' }, { start: at(9), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length, cover: 0.4, nodes: { A: A.toArray().map((v) => +v.toFixed(1)), B: B.toArray().map((v) => +v.toFixed(1)), C: Cn.toArray().map((v) => +v.toFixed(1)) } },
});
