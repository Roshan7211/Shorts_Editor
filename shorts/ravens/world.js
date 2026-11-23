/*
 * The places of "The Tower of London sacked a raven", as toys in the Wobbly Bridge's style (a person is about 0.65
 * tall, a unit about 2.7 m):
 *
 *   TOWER (origin)      the Tower of London: the White Tower with its four turrets and lead cupolas, the inner
 *                       curtain wall and its round towers, the outer wall and grassy moat, Tower Green, the Tudor
 *                       houses on its north side with chimneys and TV aerials, the ravens' lodgings, the west gate;
 *                       the Thames to the south, Tower Bridge on the same line from the green as the White Tower,
 *                       the City behind; a pub on the street outside the north moat.
 *   GREENWICH (x = 600) the river at Greenwich: a promenade, the twin domes of the old naval college, the
 *                       observatory on its hill.
 *   WALES (x = -600)    green hills and mountains, sheep, a little zoo's gate and aviary.
 *   DESK (x = 300)      a wooden desk with the notice on it.
 *
 * The river runs along x at z 34..72; north is -z.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { ripples, stone, stPauls, windows } from './london.js';

const TAU = Math.PI * 2;
export const GREENWICH = new THREE.Vector3(600, 0, 0), WALES = new THREE.Vector3(-600, 0, 0), DESK = new THREE.Vector3(300, 0, 0);
export const WHITE_TOWER = new THREE.Vector3(2, 0, 2), WT = { w: 13, d: 11.5, h: 10 };
export const GREEN = new THREE.Vector3(-12, 0, -10);
/** The Tudor houses along the north of Tower Green: their fronts face +z at z = HOUSES_Z; ridge height RIDGE. */
export const HOUSES_Z = -17, RIDGE = 4.6, HOUSE_XS = [-21, -16.5, -12, -7.5];
/** The top of the chimney the raven stands on in the hook, beside its aerial; and the gate in the outer wall that Grog walks out of. */
export const HOOK_ROOF = new THREE.Vector3(-12.06, RIDGE + 0.7, HOUSES_Z - 2.82);
export const GATE = new THREE.Vector3(-28, 0, -2);
export const BRIDGE_X = 80, RIVER = [34, 72];
export const PUB = new THREE.Vector3(-30, 0, -44);

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const lead = () => new THREE.MeshStandardMaterial({ color: '#7d8994', metalness: 0.35, roughness: 0.45 });
const gold = () => new THREE.MeshStandardMaterial({ color: '#e9b84a', metalness: 1, roughness: 0.25 });

/* ------------------------------------------------------------------ textures --- */

/** Old ragstone and Caen stone: pale, blocky, weathered, with arched slit windows in rows. */
function keepTex(seed, rows = 4, bays = 4) {
  const tex = canvasTexture(512, 512, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = '#e4dcc8'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 14) for (let x = (y / 14) % 2 ? -10 : 0; x < w; x += 26) { const k = 0.9 + rand() * 0.14; g.fillStyle = `rgb(${226 * k},${218 * k},${198 * k})`; g.fillRect(x + 1, y + 1, 24, 12); }
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,235' : '110,95,70'},${rand() * 0.07})`; g.fillRect(rand() * w, rand() * h, 3, 3); }
    // Pilaster strips, and rows of round-headed windows.
    const bw = w / bays, rh = h / rows;
    for (let b = 0; b <= bays; b++) { g.fillStyle = 'rgba(160,145,115,.35)'; g.fillRect(b * bw - 6, 0, 12, h); }
    for (let r = 0; r < rows; r++) for (let b = 0; b < bays; b++) {
      const cx = b * bw + bw / 2, cy = r * rh + rh * 0.55, ww = r === 0 ? 14 : 26, wh = r === 0 ? 34 : 54;
      g.fillStyle = '#c9bea3'; g.beginPath(); g.roundRect(cx - ww / 2 - 6, cy - wh / 2 - 6, ww + 12, wh + 10, [ww, ww, 2, 2]); g.fill();
      g.fillStyle = '#2a3036'; g.beginPath(); g.roundRect(cx - ww / 2, cy - wh / 2, ww, wh, [ww / 2, ww / 2, 1, 1]); g.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
/** Crenellations: a row of merlons along an edge, `len` long, at height y. */
function battlements(parent, mat, len, y, z, { size = 0.5, gap = 0.5, depth = 0.5, along = 'x', x = 0 } = {}) {
  for (let p = -len / 2 + size / 2; p <= len / 2 - size / 2 + 1e-6; p += size + gap) {
    const m = put(parent, new THREE.BoxGeometry(along === 'x' ? size : depth, size, along === 'x' ? depth : size), mat, along === 'x' ? x + p : x, y + size / 2, along === 'x' ? z : z + p);
    m.castShadow = true;
  }
}
/** Half-timbering: white plaster between black oak beams. */
function timberTex(seed) {
  return canvasTexture(256, 256, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = '#f1ece1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a211b';
    for (let x = 0; x <= w; x += 42) g.fillRect(x - 5, 0, 10, h);
    for (const y of [0, h / 2, h - 10]) g.fillRect(0, y, w, 10);
    for (let x = 0; x < w; x += 84) { g.save(); g.translate(x + 21, h / 2); g.rotate(rand() < 0.5 ? 0.7 : -0.7); g.fillRect(-4, -60, 8, 120); g.restore(); }
    for (let x = 6; x < w; x += 42) { g.fillStyle = '#26323a'; g.fillRect(x + 6, 30, 20, 34); g.fillRect(x + 6, h / 2 + 28, 20, 34); g.fillStyle = 'rgba(230,240,245,.35)'; g.fillRect(x + 8, 32, 6, 30); g.fillStyle = '#2a211b'; }
  });
}
const slateTex = (seed = 5, tone = [84, 92, 104]) => { const r = rng(seed); const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#5a6270'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = (y / 10) % 2 ? 8 : 0; x < w; x += 16) { const k = 0.85 + r() * 0.25; g.fillStyle = `rgb(${tone[0] * k},${tone[1] * k},${tone[2] * k})`; g.fillRect(x + 1, y + 1, 14, 8); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const grassMat = (seed, repeat = 8) => { const r = rng(seed); const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#5f9a45'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const k = 0.8 + r() * 0.35; g.fillStyle = `rgb(${88 * k},${150 * k},${64 * k})`; g.fillRect(r() * w, r() * h, 2, 3); } for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y, w, 16); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 }); };
export const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

/* --------------------------------------------------------------- the ravens --- */

/**
 * A raven: a glossy black body, a heavy beak with a slight hook, shaggy throat, a wedge tail, wings that open and
 * flap from the shoulders, legs and toes. About 0.3 long. `pose({flap, open, peck, hop, puff, look})` moves it:
 * `flap` is the wing beat (radians), `open` how far the wings are spread (0 folded, 1 out), `peck` bends it forward,
 * `hop` lifts it, `puff` fluffs it up in shock, `look` turns the head.
 */
export function buildRaven(scale = 1) {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const black = new THREE.MeshPhysicalMaterial({ color: '#16171c', roughness: 0.35, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 1, sheenColor: new THREE.Color('#3a4a8a') });
  const beakMat = toy('#0d0d10', { roughness: 0.3 });
  const torso = put(body, new THREE.SphereGeometry(0.1, 20, 14), black, 0, 0.17, 0); torso.scale.set(0.82, 0.78, 1.35);
  const neck = put(body, new THREE.SphereGeometry(0.06, 16, 12), black, 0, 0.23, 0.1); neck.scale.set(1, 1.1, 1.1);
  const head = new THREE.Group(); head.position.set(0, 0.27, 0.14); body.add(head);
  put(head, new THREE.SphereGeometry(0.055, 18, 14), black, 0, 0, 0).scale.set(0.95, 0.95, 1.1);
  const beak = put(head, new THREE.ConeGeometry(0.026, 0.11, 10).rotateX(Math.PI / 2), beakMat, 0, -0.008, 0.09); beak.scale.set(0.8, 1.1, 1);
  put(head, new THREE.SphereGeometry(0.012, 8, 6), beakMat, 0, -0.024, 0.135);
  for (const s of [-1, 1]) { put(head, new THREE.SphereGeometry(0.011, 10, 8), toy('#2a1d12', { roughness: 0.1 }), s * 0.04, 0.012, 0.035); put(head, new THREE.SphereGeometry(0.0035, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffffff' }), s * 0.046, 0.017, 0.042); }
  // The shaggy throat.
  for (let k = 0; k < 5; k++) put(head, new THREE.ConeGeometry(0.012, 0.04, 5).rotateX(Math.PI), black, (k - 2) * 0.012, -0.05, 0.03);
  const tail = put(body, new THREE.BoxGeometry(0.09, 0.012, 0.16).translate(0, 0, -0.08), black, 0, 0.16, -0.12); tail.rotation.x = 0.35;
  // Closed, the wings lie along its sides; spread, they are the long fingered wings it flies with.
  const folded = [-1, 1].map((s) => { const w = put(body, new THREE.SphereGeometry(0.1, 16, 10), black, s * 0.072, 0.19, -0.04); w.scale.set(0.35, 0.62, 1.55); w.rotation.x = 0.18; return w; });
  const wings = [-1, 1].map((s) => {
    const shoulder = new THREE.Group(); shoulder.position.set(s * 0.07, 0.2, 0.03); body.add(shoulder);
    const shape = new THREE.Shape([new THREE.Vector2(0, 0.06), new THREE.Vector2(0.24, 0.02), new THREE.Vector2(0.27, -0.06), new THREE.Vector2(0.18, -0.13), new THREE.Vector2(0.03, -0.15), new THREE.Vector2(0, -0.04)]);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2);
    const wing = put(shoulder, geo, black, 0, 0, 0); wing.scale.x = s;
    // Primaries: fingered tips.
    for (let k = 0; k < 4; k++) put(shoulder, new THREE.BoxGeometry(0.08, 0.006, 0.018), black, s * (0.27 + k * 0.004), 0, -0.07 + k * 0.025).rotation.y = s * (0.1 + k * 0.1);
    return { shoulder, s };
  });
  const legMat = toy('#1a1a1a', { roughness: 0.6 });
  for (const s of [-1, 1]) { put(body, new THREE.CylinderGeometry(0.008, 0.008, 0.09, 6), legMat, s * 0.03, 0.045, 0.01); for (const a of [-0.5, 0, 0.5]) put(body, new THREE.BoxGeometry(0.006, 0.006, 0.05), legMat, s * 0.03 + Math.sin(a) * 0.02, 0.003, 0.03).rotation.y = a; }
  g.scale.setScalar(scale);
  function pose({ flap = 0, open = 0, peck = 0, hop = 0, puff = 0, look = 0 } = {}) {
    const spread = open > 0.35;
    folded.forEach((w) => { w.visible = !spread; });
    wings.forEach(({ shoulder, s }) => { shoulder.visible = spread; shoulder.rotation.set(0, 0, s * (0.15 + Math.sin(flap) * 0.9)); shoulder.scale.setScalar(0.6 + 0.4 * Math.min(1, open)); });
    body.rotation.x = peck * 0.7; body.position.y = hop;
    head.rotation.y = look; head.rotation.x = peck * 0.3;
    torso.scale.set(0.82 * (1 + puff * 0.35), 0.78 * (1 + puff * 0.35), 1.35 * (1 + puff * 0.15));
  }
  pose();
  return Object.assign(g, { pose, head, body, beak });
}

/** A rooftop TV aerial: a mast clamped to a chimney, a boom of elements. `yank(p, t)` tears it off (0 up, 1 gone). */
export function buildAerial() {
  // Not `pivot`: three.js gives every object a `pivot` of its own, and a Group put there breaks its matrix.
  const g = new THREE.Group(), mast = new THREE.Group(); g.add(mast);
  const metal = toy('#b9bec4', { metalness: 0.8, roughness: 0.3 });
  put(mast, new THREE.CylinderGeometry(0.018, 0.018, 1.0, 8), metal, 0, 0.5, 0);
  const boom = put(mast, new THREE.CylinderGeometry(0.012, 0.012, 0.9, 6).rotateZ(Math.PI / 2), metal, 0.25, 0.95, 0);
  for (let k = 0; k < 8; k++) put(mast, new THREE.CylinderGeometry(0.006, 0.006, 0.28 - k * 0.015, 5).rotateX(Math.PI / 2), metal, -0.15 + k * 0.11, 0.95, 0);
  put(mast, new THREE.BoxGeometry(0.04, 0.16, 0.04), metal, 0, 0.1, 0);
  void boom;
  return Object.assign(g, {
    mast,
    yank(p, t = 0) {
      // Bent over towards the bird, wobbling, then pulled off and falling down the roof.
      const bend = Math.min(p / 0.5, 1), off = Math.max(0, (p - 0.5) / 0.5);
      mast.rotation.z = -bend * 0.9 + Math.sin(t * 30) * 0.05 * (1 - off) * bend;
      mast.position.set(off * 0.6, -off * off * 2.2, off * 0.3);
      mast.rotation.x = off * 2.2;
      g.visible = off < 1;
    },
  });
}

/* ------------------------------------------------------------------ the Tower --- */

/** The White Tower: a square keep, battlemented, with four corner turrets (one round) under lead cupolas and vanes. */
function whiteTower() {
  const g = new THREE.Group();
  const face = new THREE.MeshStandardMaterial({ map: keepTex(11, 4, 4), roughness: 0.85 });
  const plain = stone('#e4dcc8', 12);
  put(g, new THREE.BoxGeometry(WT.w, WT.h, WT.d), [face, face, plain, plain, face, face], 0, WT.h / 2, 0);
  for (const [len, z, along, x] of [[WT.w, WT.d / 2 - 0.25, 'x', 0], [WT.w, -WT.d / 2 + 0.25, 'x', 0], [WT.d, 0, 'z', WT.w / 2 - 0.25], [WT.d, 0, 'z', -WT.w / 2 + 0.25]]) battlements(g, plain, len, WT.h, z, { along, x, size: 0.55, gap: 0.45 });
  const vanes = [];
  [[-1, -1, false], [1, -1, false], [-1, 1, false], [1, 1, true]].forEach(([sx, sz, round]) => {
    const t = new THREE.Group(); t.position.set(sx * (WT.w / 2 - 0.9), 0, sz * (WT.d / 2 - 0.9)); g.add(t);
    const h = WT.h + 3;
    if (round) put(t, new THREE.CylinderGeometry(1.5, 1.5, h, 24), new THREE.MeshStandardMaterial({ map: keepTex(13, 5, 3), roughness: 0.85 }), 0, h / 2, 0);
    else put(t, new THREE.BoxGeometry(2.6, h, 2.6), face, 0, h / 2, 0);
    // The cupola: an ogee of lead, a little drum, a ball, a vane with a gilded crown.
    const ogee = new THREE.LatheGeometry([0, 1.35, 1.45, 1.25, 0.8, 0.35, 0.12, 0].map((r, k) => new THREE.Vector2(r, k * 0.42)), 24);
    put(t, new THREE.CylinderGeometry(1.4, 1.45, 0.4, 24), plain, 0, h + 0.2, 0);
    put(t, ogee, lead(), 0, h + 0.4, 0);
    const vane = new THREE.Group(); vane.position.set(0, h + 3.3, 0); t.add(vane);
    put(vane, new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), gold(), 0, 0.3, 0);
    put(vane, new THREE.SphereGeometry(0.12, 12, 10), gold(), 0, 0.15, 0);
    const crown = new THREE.Group(); crown.position.y = 0.95; vane.add(crown);
    put(crown, new THREE.CylinderGeometry(0.16, 0.13, 0.12, 12, 1, true), gold(), 0, 0, 0).material.side = THREE.DoubleSide;
    for (let k = 0; k < 4; k++) put(crown, new THREE.ConeGeometry(0.04, 0.12, 4), gold(), Math.cos((k / 4) * TAU) * 0.15, 0.1, Math.sin((k / 4) * TAU) * 0.15);
    put(crown, new THREE.SphereGeometry(0.05, 8, 6), gold(), 0, 0.14, 0);
    put(vane, new THREE.BoxGeometry(0.5, 0.18, 0.02), gold(), 0.25, 0.7, 0);
    vanes.push({ vane, crown });
  });
  // A wooden stair up to the first-floor door on the south side.
  const wood = toy('#6a4a30', { roughness: 0.85 });
  put(g, new THREE.BoxGeometry(1.4, 0.15, 4), wood, -3, 2.2, WT.d / 2 + 2).rotation.x = -0.5;
  put(g, new THREE.BoxGeometry(1.0, 1.8, 0.1), toy('#3a2a1c'), -3, 4.1, WT.d / 2 + 0.03);
  return Object.assign(g, { vanes });
}

/** A round wall tower with battlements. */
function roundTower(parent, mat, x, z, r, h) {
  put(parent, new THREE.CylinderGeometry(r, r * 1.05, h, 24), mat, x, h / 2, z);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; put(parent, new THREE.BoxGeometry(0.5, 0.55, 0.45), mat, x + Math.cos(a) * (r - 0.2), h + 0.27, z + Math.sin(a) * (r - 0.2)).rotation.y = -a; }
}
/** A straight wall from (x0, z0) to (x1, z1), battlemented on top. */
function wall(parent, mat, x0, z0, x1, z1, h, t = 1.4) {
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0);
  const w = new THREE.Group(); w.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); w.rotation.y = -a; parent.add(w);
  put(w, new THREE.BoxGeometry(len, h, t), mat, 0, h / 2, 0);
  battlements(w, mat, len, h, t / 2 - 0.2, { size: 0.5, gap: 0.5, depth: 0.4 });
  return w;
}

/** A Tudor house on Tower Green: half-timbered, jettied, a steep tiled roof, a chimney with a TV aerial on it. */
function tudorHouse(seed) {
  const g = new THREE.Group();
  const timber = new THREE.MeshStandardMaterial({ map: timberTex(seed), roughness: 0.8 });
  const plain = toy('#f1ece1', { roughness: 0.85 }), dark = toy('#2a211b');
  put(g, new THREE.BoxGeometry(4.2, 1.6, 3.4), [plain, plain, plain, plain, timber, timber], 0, 0.8, 0);
  put(g, new THREE.BoxGeometry(4.4, 1.5, 3.7), [plain, plain, plain, plain, timber, timber], 0, 2.35, 0.1);
  put(g, new THREE.BoxGeometry(4.5, 0.12, 3.8), dark, 0, 1.62, 0.1);
  const roofT = slateTex(seed, [120, 70, 55]);
  roofT.repeat.set(2, 1);
  const tiles = new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.75 });
  const roof = new THREE.Shape([new THREE.Vector2(-2.05, 0), new THREE.Vector2(2.05, 0), new THREE.Vector2(0, RIDGE - 3.1)]);
  const geo = new THREE.ExtrudeGeometry(roof, { depth: 4.6, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-2.3, 3.1, 0.1);
  put(g, geo, tiles);
  // The chimney at the back of the ridge, its pots, and the aerial on it.
  const brick = toy('#8a4a36', { roughness: 0.9 });
  put(g, new THREE.BoxGeometry(0.6, 1.6, 0.6), brick, 0, RIDGE - 0.1, -1.2);
  put(g, new THREE.CylinderGeometry(0.08, 0.1, 0.3, 10), toy('#b0603a'), 0.17, RIDGE + 0.85, -1.4);
  put(g, new THREE.BoxGeometry(0.9, 1.8, 0.08), toy('#3d2a1d'), -1.1, 0.9, 1.72);
  return g;
}

/** The Tower of London, the river, Tower Bridge, the City, and the street with the pub. */
export function buildTower() {
  const g = new THREE.Group(), rand = rng(1066);
  const ragstone = stone('#cfc4ab', 31);
  ragstone.map.repeat.set(6, 2);
  // Ground: paving inside, Tower Green, the grassy moat, the street.
  const pave = stone('#d4ccbb', 21); pave.map.repeat.set(12, 12);
  put(g, new THREE.BoxGeometry(56, 0.2, 56), pave, 0, -0.1, 0);
  put(g, new THREE.BoxGeometry(14, 0.06, 9), grassMat(3, 4), GREEN.x, 0.03, GREEN.z);
  const moat = grassMat(5, 14);
  for (const [x, z, w, d] of [[0, -31, 72, 6], [0, 31, 72, 6], [-31, 0, 6, 56], [31, 0, 6, 56]]) put(g, new THREE.BoxGeometry(w, 0.2, d), moat, x, -0.6, z);
  const road = new THREE.MeshStandardMaterial({ color: '#4c4f55', roughness: 0.9 });
  put(g, new THREE.BoxGeometry(200, 0.2, 12), road, 0, -0.05, -40);
  put(g, new THREE.BoxGeometry(200, 0.24, 4), pave, 0, 0.0, -48);
  // The White Tower.
  const keep = whiteTower();
  keep.position.copy(WHITE_TOWER);
  g.add(keep);
  // The inner wall with its round towers, and the lower outer wall.
  const R = 22;
  for (const [x0, z0, x1, z1] of [[-R, -R, R, -R], [R, -R, R, R], [R, R, -R, R], [-R, R, -R, -R]]) wall(g, ragstone, x0, z0, x1, z1, 4.2);
  for (const [x, z] of [[-R, -R], [R, -R], [R, R], [-R, R], [0, -R], [0, R], [-R, 0], [R, 0]]) roundTower(g, ragstone, x, z, 2.2, 5.6);
  const O = 28;
  for (const [x0, z0, x1, z1] of [[-O, -O, O, -O], [O, -O, O, O], [O, O, -O, O], [-O, O, -O, 4], [-O, -8, -O, -O]]) wall(g, ragstone, x0, z0, x1, z1, 2.8, 1.2);
  for (const [x, z] of [[-O, -O], [O, -O], [O, O], [-O, O]]) roundTower(g, ragstone, x, z, 2.6, 4.2);
  // The west gate: an arch between two drum towers, in the gap of the outer wall.
  roundTower(g, ragstone, GATE.x, GATE.z - 3.6, 2, 5); roundTower(g, ragstone, GATE.x, GATE.z + 3.6, 2, 5);
  const arch = new THREE.Shape([new THREE.Vector2(-1.8, 0), new THREE.Vector2(1.8, 0), new THREE.Vector2(1.8, 4.6), new THREE.Vector2(-1.8, 4.6)]);
  const hole = new THREE.Path(); hole.moveTo(-1.1, 0); hole.lineTo(1.1, 0); hole.lineTo(1.1, 2.2); hole.absarc(0, 2.2, 1.1, 0, Math.PI, false); hole.lineTo(-1.1, 0);
  arch.holes.push(hole);
  const gate = put(g, new THREE.ExtrudeGeometry(arch, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8), ragstone, GATE.x, 0, GATE.z);
  gate.rotation.y = Math.PI / 2;
  // The causeway over the moat to the gate.
  put(g, new THREE.BoxGeometry(12, 0.24, 3.2), pave, GATE.x - 6, 0, GATE.z);
  // The Tudor houses on the north side of Tower Green, each with its aerial.
  const aerials = HOUSE_XS.map((x, i) => {
    const h = tudorHouse(40 + i); h.position.set(x, 0, HOUSES_Z - 1.7); g.add(h);
    const a = buildAerial(); a.position.set(x + 0.15, RIDGE + 0.7, HOUSES_Z - 1.7 - 1.2); g.add(a);
    return a;
  });
  // The ravens' lodgings: wooden aviaries with wire fronts, by the south wall.
  const wood = toy('#6e4e32', { roughness: 0.85 }), wire = new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.6, roughness: 0.4, transparent: true, opacity: 0.35 });
  for (let k = 0; k < 3; k++) {
    const x = 8 + k * 3.2, z = 17;
    put(g, new THREE.BoxGeometry(3, 2.2, 2), wood, x, 1.1, z - 0.2).scale.z = 0.2;
    for (const sx of [-1.45, 1.45]) put(g, new THREE.BoxGeometry(0.12, 2.2, 2), wood, x + sx, 1.1, z + 0.6);
    put(g, new THREE.BoxGeometry(3.1, 0.15, 2.1), wood, x, 2.25, z + 0.6);
    put(g, new THREE.PlaneGeometry(2.8, 2.1), wire, x, 1.1, z + 1.6).castShadow = false;
  }
  // Trees on the green.
  const leaf = [toy('#4f8a3a', { roughness: 0.9 }), toy('#5f9a45', { roughness: 0.9 })];
  for (const [x, z] of [[-18, -8], [-6, -12], [-17, -2], [14, -14]]) {
    put(g, new THREE.CylinderGeometry(0.18, 0.26, 2.6, 8), toy('#6a5038', { roughness: 0.9 }), x, 1.3, z);
    for (let k = 0; k < 5; k++) put(g, new THREE.IcosahedronGeometry(1.1 + rand() * 0.5, 1), leaf[k % 2], x + (rand() - 0.5) * 1.6, 3.2 + rand() * 1.2, z + (rand() - 0.5) * 1.6);
  }
  // The river, the wharf, the south bank and its buildings.
  const normals = ripples(); normals.repeat.set(30, 10);
  const river = put(g, new THREE.PlaneGeometry(400, RIVER[1] - RIVER[0]).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4b6e78', roughness: 0.12, normalMap: normals, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.6 }), 0, -1.4, (RIVER[0] + RIVER[1]) / 2);
  river.castShadow = false;
  put(g, new THREE.BoxGeometry(400, 1.6, 2), stone('#bfb5a0', 8), 0, -0.6, RIVER[0] - 1);
  put(g, new THREE.BoxGeometry(400, 2, 40), stone('#bfb5a0', 9), 0, -0.6, RIVER[1] + 20);
  const glassy = (seed, tone) => new THREE.MeshStandardMaterial({ map: windows(tone, '#2c3e50', seed), roughness: 0.4, metalness: 0.2 });
  for (let x = -150; x < 150; x += 11) {
    if (Math.abs(x - BRIDGE_X) < 10) continue;
    const h = 6 + rand() * 10, m = glassy(200 + Math.round(x), ['#c9c2b4', '#b9b2a4', '#d6cfc0'][Math.abs(Math.round(x)) % 3]);
    m.map.repeat.set(2, h / 4);
    put(g, new THREE.BoxGeometry(9, h, 9), m, x, h / 2, RIVER[1] + 8);
  }
  // The Shard across the river, a little west.
  const shard = put(g, new THREE.ConeGeometry(5, 42, 4, 1, false, Math.PI / 4), new THREE.MeshPhysicalMaterial({ color: '#a9c4d8', metalness: 0.5, roughness: 0.1, clearcoat: 1 }), -26, 21, RIVER[1] + 14);
  shard.scale.z = 0.8;
  // The City to the north and west: office blocks, the Gherkin, St Paul's far off.
  for (let k = 0; k < 26; k++) {
    const x = -90 + rand() * 150, z = -70 - rand() * 60, h = 8 + rand() * 22, m = glassy(300 + k, ['#b8c2ca', '#c9c2b4', '#9fb0bd'][k % 3]);
    m.map.repeat.set(2, h / 4);
    put(g, new THREE.BoxGeometry(8 + rand() * 6, h, 8 + rand() * 6), m, x, h / 2, z);
  }
  const gherkin = put(g, new THREE.SphereGeometry(5, 32, 24), new THREE.MeshPhysicalMaterial({ map: (() => { const t = canvasTexture(256, 256, (c, w, h) => { c.fillStyle = '#5f8fae'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(230,240,248,.8)'; c.lineWidth = 3; for (let k = -w; k < w * 2; k += 22) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h, h); c.stroke(); c.beginPath(); c.moveTo(k, h); c.lineTo(k + h, 0); c.stroke(); } c.fillStyle = 'rgba(30,50,70,.5)'; for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(k * 45, 0); c.lineTo(k * 45 + 20, 0); c.lineTo(k * 45 + 20 + h, h); c.lineTo(k * 45 + h, h); c.fill(); } }); return t; })(), metalness: 0.4, roughness: 0.15, clearcoat: 1 }), -34, 13, -78);
  gherkin.scale.set(1, 2.7, 1);
  const pauls = stPauls(); pauls.scale.setScalar(0.45); pauls.position.set(-120, 0, -60); pauls.rotation.y = 0.2; g.add(pauls);
  // Tower Bridge.
  const bridge = buildTowerBridge(); bridge.position.set(BRIDGE_X, 0, 0); g.add(bridge);
  // The pub on the street outside the north moat: green tiles, big windows, a hanging painted sign.
  const pub = buildPub(); pub.position.copy(PUB); g.add(pub);
  for (const [x, w] of [[-44, 9], [-16, 9], [-6, 8]]) {
    const h = 6 + rand() * 3, m = new THREE.MeshStandardMaterial({ map: windows('#9a5a44', '#2c3e50', 400 + x), roughness: 0.8 });
    m.map.repeat.set(2, h / 3);
    put(g, new THREE.BoxGeometry(w, h, 8), m, x, h / 2, PUB.z - 4.5);
  }
  // Clouds.
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, r); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 14; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const s = 50 + rand() * 50; c.scale.set(s, s / 2, 1); const a = rand() * TAU; c.position.set(Math.cos(a) * 260, 60 + rand() * 50, Math.sin(a) * 260); g.add(c); }
  return Object.assign(g, { keep, aerials, bridge, flow(t) { normals.offset.set(t * 0.012, t * 0.02); } });
}

/** Tower Bridge: two Gothic stone towers with pinnacles and slate roofs, high walkways, the road deck, chains. */
export function buildTowerBridge() {
  const g = new THREE.Group();
  const stoneM = stone('#d8d0bf', 41), slate = new THREE.MeshStandardMaterial({ map: slateTex(9), roughness: 0.6 });
  const blue = toy('#7fb3d5', { roughness: 0.45 }), white = toy('#eef2f4', { roughness: 0.45 });
  const towers = [44, 62];
  for (const z of towers) {
    const t = new THREE.Group(); t.position.z = z; g.add(t);
    put(t, new THREE.BoxGeometry(6, 3, 8), stoneM, 0, -1.5 + 0.0, 0);
    put(t, new THREE.BoxGeometry(5.2, 17, 5.2), stoneM, 0, 8.5, 0);
    // Windows: tall dark slits up each face.
    for (const [x, zz, ry] of [[0, 2.62, 0], [0, -2.62, Math.PI], [2.62, 0, Math.PI / 2], [-2.62, 0, -Math.PI / 2]]) for (const y of [5, 9, 13]) put(t, new THREE.PlaneGeometry(1, 2.2), toy('#2a3036'), x, y, zz).rotation.y = ry;
    put(t, new THREE.ConeGeometry(3.8, 4, 4).rotateY(Math.PI / 4), slate, 0, 19, 0);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(t, new THREE.BoxGeometry(1, 3, 1), stoneM, sx * 2.4, 18.2, sz * 2.4); put(t, new THREE.ConeGeometry(0.75, 2.2, 4).rotateY(Math.PI / 4), slate, sx * 2.4, 20.8, sz * 2.4); put(t, new THREE.SphereGeometry(0.15, 8, 6), gold(), sx * 2.4, 22, sz * 2.4); }
    put(t, new THREE.ConeGeometry(0.5, 2.5, 4).rotateY(Math.PI / 4), slate, 0, 22, 0);
    // The archway the road goes through.
    put(t, new THREE.BoxGeometry(5.3, 1, 5.3), stoneM, 0, 3.3, 0);
  }
  // The high walkways: blue lattice girders between the towers.
  for (const sx of [-1.6, 1.6]) {
    const span = towers[1] - towers[0] - 5.2, mid = (towers[0] + towers[1]) / 2;
    put(g, new THREE.BoxGeometry(1.2, 2.2, span), blue, sx, 14, mid);
    for (let z = -span / 2 + 0.8; z < span / 2; z += 1.6) put(g, new THREE.BoxGeometry(1.25, 0.12, 1.6), white, sx, 14, mid + z).rotation.x = 0.9;
  }
  // The road deck (the bascules) and the side spans with their curving chains.
  const deck = toy('#5a5d63', { roughness: 0.8 });
  put(g, new THREE.BoxGeometry(5, 0.6, RIVER[1] - RIVER[0] + 8), deck, 0, 3.4, (RIVER[0] + RIVER[1]) / 2);
  for (const [z0, z1] of [[RIVER[0] - 4, towers[0]], [towers[1], RIVER[1] + 4]]) for (const sx of [-2.6, 2.6]) {
    const pts = [];
    for (let k = 0; k <= 16; k++) { const u = k / 16; const z = z0 + (z1 - z0) * u; const hi = z1 === towers[0] ? u : 1 - u; pts.push(new THREE.Vector3(sx, 4 + 10 * hi * hi, z)); }
    put(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.35, 8), blue);
    for (let k = 1; k < 16; k += 2) put(g, new THREE.CylinderGeometry(0.06, 0.06, pts[k].y - 3.7, 5), white, sx, (pts[k].y + 3.7) / 2, pts[k].z);
  }
  return g;
}

/** A Victorian pub: green glazed tiles and big windows downstairs, brick above, lamps, and a painted hanging sign of a
 * punchbowl and a rose (no name on it). */
function buildPub() {
  const g = new THREE.Group();
  const tiles = toy('#1f4a36', { roughness: 0.3, metalness: 0.1 }), goldTrim = gold();
  const brick = new THREE.MeshStandardMaterial({ map: windows('#8a4a36', '#2c3e50', 77), roughness: 0.85 });
  brick.map.repeat.set(2, 2);
  put(g, new THREE.BoxGeometry(9, 3, 7), tiles, 0, 1.5, 0);
  put(g, new THREE.BoxGeometry(9, 4.4, 7), brick, 0, 5.2, 0);
  put(g, new THREE.BoxGeometry(9.3, 0.3, 7.3), goldTrim, 0, 3.05, 0);
  const warm = new THREE.MeshStandardMaterial({ color: '#ffd59a', emissive: '#ffb860', emissiveIntensity: 0.6, roughness: 0.3 });
  for (const x of [-2.8, 2.8]) put(g, new THREE.PlaneGeometry(2.6, 1.8), warm, x, 1.5, 3.51);
  put(g, new THREE.BoxGeometry(1.3, 2.2, 0.1), toy('#2a1d14'), 0, 1.1, 3.52);
  // People inside, as dark shapes against the light.
  for (const x of [-3.3, -2.5, 2.2, 3.2]) put(g, new THREE.CapsuleGeometry(0.15, 0.3, 4, 8), toy('#3a2a22'), x, 1.1, 3.3);
  // The sign on its bracket: a punchbowl and a red rose.
  const signTex = canvasTexture(256, 320, (c, w, h) => {
    c.fillStyle = '#1f3a2a'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e9b84a'; c.lineWidth = 12; c.strokeRect(8, 8, w - 16, h - 16);
    c.fillStyle = '#d9a83c'; c.beginPath(); c.ellipse(w / 2, h * 0.62, 80, 46, 0, 0, Math.PI); c.fill(); c.fillRect(w / 2 - 14, h * 0.62 + 40, 28, 40); c.fillRect(w / 2 - 50, h * 0.62 + 78, 100, 12);
    c.fillStyle = '#c8102e'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(w / 2 + Math.cos(k) * 22, h * 0.32 + Math.sin(k) * 18, 24, 0, TAU); c.fill(); }
    c.fillStyle = '#8a0b20'; c.beginPath(); c.arc(w / 2, h * 0.32, 16, 0, TAU); c.fill();
    c.fillStyle = '#3f7a3a'; c.fillRect(w / 2 - 4, h * 0.4, 8, 46);
  });
  const sign = new THREE.Group(); sign.position.set(4.9, 3.9, 3.7); g.add(sign);
  put(sign, new THREE.BoxGeometry(1.6, 0.06, 0.06), toy('#141414', { metalness: 0.5 }), -0.3, 0.9, 0);
  put(sign, new THREE.BoxGeometry(1.0, 1.25, 0.08), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }), 0, 0.2, 0).rotation.y = Math.PI / 2;
  for (const x of [-4.2, 4.2]) { put(g, new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff0c8', emissive: '#ffcf80', emissiveIntensity: 1 }), x, 3.6, 3.8); }
  // Hanging baskets of flowers.
  for (const x of [-2.8, 2.8]) for (let k = 0; k < 6; k++) put(g, new THREE.SphereGeometry(0.18, 8, 6), toy(['#e63946', '#f4a261', '#ff7aa2'][k % 3]), x + Math.cos(k) * 0.3, 3.5 + Math.sin(k * 2) * 0.1, 3.7 + Math.sin(k) * 0.2);
  return Object.assign(g, { sign });
}

/* ------------------------------------------------------------------ Greenwich --- */

/** The river at Greenwich: a promenade, the twin domes of the old naval college, the observatory on its hill. */
export function buildGreenwich() {
  const g = new THREE.Group(); g.position.copy(GREENWICH);
  const white = stone('#ece6d8', 51), leadM = lead();
  const normals = ripples(); normals.repeat.set(20, 10);
  put(g, new THREE.PlaneGeometry(300, 60).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4b6e78', roughness: 0.12, normalMap: normals, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.6 }), 0, -1.4, 30).castShadow = false;
  const pave = stone('#d4ccbb', 52); pave.map.repeat.set(20, 4);
  put(g, new THREE.BoxGeometry(300, 0.3, 8), pave, 0, -0.15, -4);
  put(g, new THREE.BoxGeometry(300, 1.6, 1), stone('#bfb5a0', 53), 0, -0.6, 0.2);
  for (let x = -60; x <= 60; x += 2.4) put(g, new THREE.CylinderGeometry(0.05, 0.05, 1, 6), toy('#1e2622', { metalness: 0.5 }), x, 0.5, 0);
  put(g, new THREE.BoxGeometry(300, 0.06, 0.06), toy('#1e2622', { metalness: 0.5 }), 0, 1, 0);
  put(g, new THREE.BoxGeometry(300, 0.2, 60), grassMat(54, 30), 0, -0.1, -38);
  // The two blocks of the college, each with its colonnade and dome, either side of the view up to the hill.
  for (const sx of [-1, 1]) {
    const b = new THREE.Group(); b.position.set(sx * 14, 0, -22); g.add(b);
    put(b, new THREE.BoxGeometry(14, 6, 20), white, sx * 2, 3, 0);
    for (let z = -9; z <= 9; z += 1.5) put(b, new THREE.CylinderGeometry(0.28, 0.3, 5, 12), white, -sx * 5.6, 2.5, z);
    put(b, new THREE.BoxGeometry(1.2, 0.6, 20), white, -sx * 5.6, 5.3, 0);
    const dome = new THREE.Group(); dome.position.set(-sx * 3, 6, 8.5); b.add(dome);
    put(dome, new THREE.CylinderGeometry(2.6, 2.8, 3, 24), white, 0, 1.5, 0);
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; put(dome, new THREE.CylinderGeometry(0.16, 0.16, 3, 8), white, Math.cos(a) * 3, 1.5, Math.sin(a) * 3); }
    put(dome, new THREE.SphereGeometry(2.6, 24, 14, 0, TAU, 0, Math.PI / 2), leadM, 0, 3, 0);
    put(dome, new THREE.CylinderGeometry(0.5, 0.6, 1.2, 12), white, 0, 5.9, 0);
    put(dome, new THREE.ConeGeometry(0.4, 1, 12), leadM, 0, 7, 0);
    put(dome, new THREE.SphereGeometry(0.15, 8, 6), gold(), 0, 7.6, 0);
  }
  // The hill and the observatory on it.
  const hill = put(g, new THREE.SphereGeometry(30, 32, 16, 0, TAU, 0, Math.PI / 2), grassMat(55, 6), 0, -14, -70);
  hill.scale.set(1.6, 1, 0.8);
  const obs = new THREE.Group(); obs.position.set(0, 15.5, -66); g.add(obs);
  put(obs, new THREE.BoxGeometry(5, 3, 3), toy('#a8573e', { roughness: 0.85 }), 0, 1.5, 0);
  put(obs, new THREE.SphereGeometry(1.2, 16, 10, 0, TAU, 0, Math.PI / 2), toy('#7a4a34'), 1.5, 3, 0);
  put(obs, new THREE.CylinderGeometry(0.05, 0.05, 2, 6), toy('#222'), -1.5, 4, 0);
  put(obs, new THREE.SphereGeometry(0.3, 12, 10), toy('#d22630'), -1.5, 5, 0);
  // Trees on the lawns.
  const rand = rng(1675), leaf = toy('#4f8a3a', { roughness: 0.9 });
  for (const [x, z] of [[-30, -12], [-36, -16], [30, -12], [38, -15], [-6, -40], [7, -42]]) { put(g, new THREE.CylinderGeometry(0.2, 0.28, 2.6, 8), toy('#6a5038'), x, 1.3, z); for (let k = 0; k < 4; k++) put(g, new THREE.IcosahedronGeometry(1.2 + rand() * 0.5, 1), leaf, x + (rand() - 0.5) * 1.6, 3.2 + rand(), z + (rand() - 0.5) * 1.6); }
  return Object.assign(g, { flow(t) { normals.offset.set(t * 0.012, t * 0.02); } });
}

/* ---------------------------------------------------------------------- Wales --- */

/** Green Welsh hills and mountains, sheep, and a little zoo: a stone gateway and an aviary. */
export function buildWales() {
  const g = new THREE.Group(); g.position.copy(WALES);
  const rand = rng(1986);
  put(g, new THREE.BoxGeometry(400, 0.2, 400), grassMat(61, 40), 0, -0.1, 0);
  const hills = [toy('#5c8f45', { roughness: 0.95 }), toy('#6a9a50', { roughness: 0.95 }), toy('#4f7f3c', { roughness: 0.95 })];
  for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.28; const r = 70 + rand() * 30; const h = put(g, new THREE.SphereGeometry(20 + rand() * 14, 24, 12, 0, TAU, 0, Math.PI / 2), hills[k % 3], Math.cos(a) * r, -3, Math.sin(a) * r); h.scale.y = 0.5 + rand() * 0.4; }
  const rock = toy('#7d8178', { roughness: 0.95 });
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.35; const m = put(g, new THREE.ConeGeometry(30 + rand() * 15, 45 + rand() * 20, 7), rock, Math.cos(a) * 150, 18, Math.sin(a) * 150); m.rotation.y = rand(); put(g, new THREE.ConeGeometry(8, 9, 7), toy('#f4f6f8'), m.position.x, m.position.y + 22, m.position.z).rotation.y = m.rotation.y; }
  // Dry-stone walls across the fields.
  const dry = toy('#8d8f86', { roughness: 0.95 });
  for (const z of [-14, -30]) put(g, new THREE.BoxGeometry(120, 0.8, 0.5), dry, 0, 0.4, z);
  // Sheep: woolly puffs with black faces.
  const wool = toy('#f2efe8', { roughness: 0.95 }), face = toy('#1a1a1a');
  const sheep = [];
  for (let k = 0; k < 14; k++) {
    const s = new THREE.Group();
    for (let j = 0; j < 5; j++) put(s, new THREE.SphereGeometry(0.16, 10, 8), wool, (j % 3 - 1) * 0.12, 0.3 + (j > 2 ? 0.08 : 0), (j - 2) * 0.06);
    put(s, new THREE.SphereGeometry(0.08, 10, 8), face, 0.28, 0.34, 0).scale.set(1.3, 1, 0.9);
    for (const [x, z] of [[-0.1, -0.08], [0.1, -0.08], [-0.1, 0.08], [0.1, 0.08]]) put(s, new THREE.CylinderGeometry(0.02, 0.02, 0.22, 5), face, x, 0.11, z);
    s.position.set((rand() - 0.5) * 50, 0, -8 - rand() * 30); s.rotation.y = rand() * TAU; g.add(s); sheep.push(s);
  }
  // The zoo: a stone gateway with a plain sign, and an aviary behind it.
  const gateStone = toy('#9a958a', { roughness: 0.9 });
  for (const sx of [-2.2, 2.2]) put(g, new THREE.BoxGeometry(0.9, 3.2, 0.9), gateStone, sx, 1.6, 0);
  const signTex = canvasTexture(512, 128, (c, w, h) => { c.fillStyle = '#2f5a3a'; c.beginPath(); c.roundRect(0, 0, w, h, 20); c.fill(); c.fillStyle = '#ffffff'; c.font = '800 84px "Montserrat", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ZOO', w / 2, h / 2 + 4); });
  put(g, new THREE.BoxGeometry(5.4, 1, 0.12), new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6 }), 0, 3.4, 0);
  const wire = new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.6, roughness: 0.4, transparent: true, opacity: 0.3, side: THREE.DoubleSide });
  const aviary = new THREE.Group(); aviary.position.set(0, 0, -7); g.add(aviary);
  put(aviary, new THREE.CylinderGeometry(3, 3, 4, 16, 1, true), wire, 0, 2, 0).castShadow = false;
  put(aviary, new THREE.ConeGeometry(3.2, 1.6, 16), toy('#6e4e32'), 0, 4.8, 0);
  put(aviary, new THREE.CylinderGeometry(0.08, 0.1, 2, 6), toy('#6e4e32'), 0.6, 1, 0.4);
  put(aviary, new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6).rotateZ(Math.PI / 2), toy('#6e4e32'), 0.6, 1.9, 0.4);
  return Object.assign(g, { sheep, aviary });
}

/* ---------------------------------------------------------------- the notice --- */

/** A wooden desk with George's notice on it, a rubber stamp, an ink pad. `stamp(p)` brings the stamp down. */
export function buildDesk() {
  const g = new THREE.Group(); g.position.copy(DESK);
  const woodTex = canvasTexture(256, 256, (c, w, h) => { const r = rng(7); c.fillStyle = '#7a5032'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(${r() < 0.5 ? '40,24,12' : '160,110,70'},${r() * 0.18})`; c.fillRect(0, y, w, 2); } });
  put(g, new THREE.BoxGeometry(6, 0.2, 4), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.55 }), 0, -0.1, 0);
  const paper = canvasTexture(600, 800, (c, w, h) => {
    c.fillStyle = '#f6f1e3'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1b1b1b'; c.textAlign = 'center';
    c.font = '700 44px "Courier New", monospace'; c.fillText('NOTICE', w / 2, 110);
    c.fillRect(120, 130, w - 240, 4);
    c.textAlign = 'left'; c.font = '600 34px "Courier New", monospace';
    ['Raven George', 'Enlisted 1975', '', 'Conduct', 'unsatisfactory,', 'service therefore', 'no longer', 'required.'].forEach((s, k) => c.fillText(s, 80, 220 + k * 56));
  });
  const sheet = put(g, new THREE.PlaneGeometry(1.5, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.8 }), 0, 0.005, 0);
  sheet.rotation.y = 0.08;
  // The red mark the stamp leaves: a ring, no words.
  const markTex = canvasTexture(256, 256, (c, w) => { c.strokeStyle = 'rgba(200,16,46,.9)'; c.lineWidth = 18; c.beginPath(); c.arc(w / 2, w / 2, 100, 0, TAU); c.stroke(); c.lineWidth = 10; c.beginPath(); c.arc(w / 2, w / 2, 70, 0, TAU); c.stroke(); c.fillStyle = 'rgba(200,16,46,.9)'; c.beginPath(); c.moveTo(w / 2, 60); c.lineTo(w / 2 + 30, w / 2); c.lineTo(w / 2, 196); c.lineTo(w / 2 - 30, w / 2); c.fill(); });
  const mark = put(g, new THREE.PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: markTex, transparent: true, depthWrite: false }), 0.35, 0.012, 0.55);
  mark.castShadow = false;
  const stampG = new THREE.Group(); g.add(stampG);
  put(stampG, new THREE.CylinderGeometry(0.32, 0.32, 0.12, 24), toy('#c8102e'), 0, 0.06, 0);
  put(stampG, new THREE.CylinderGeometry(0.12, 0.14, 0.5, 16), toy('#5a3a24'), 0, 0.36, 0);
  put(stampG, new THREE.SphereGeometry(0.2, 16, 12), toy('#5a3a24'), 0, 0.7, 0);
  put(g, new THREE.BoxGeometry(0.8, 0.08, 0.6), toy('#2a2a40'), -2, 0.04, 0.6);
  put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8).rotateZ(Math.PI / 2), toy('#1a1a1a'), -1.6, 0.03, -1.1);
  return Object.assign(g, {
    stamp(p) {
      // Lifted at 0, down on the paper at 0.5, lifted away by 1; the mark is there from the moment it lands.
      const down = p < 0.5 ? Math.sin((p / 0.5) * Math.PI / 2) : 1 - (p - 0.5) / 0.5;
      stampG.position.set(0.35, 1.4 * (1 - down) + 0.01, 0.55);
      stampG.visible = p > 0 && p < 1;
      mark.visible = p >= 0.5;
    },
  });
}

/** A wooden parcel crate with a big stamp and a label, for a raven being posted. */
export function buildCrate() {
  const g = new THREE.Group();
  const woodTex = canvasTexture(128, 128, (c, w, h) => { c.fillStyle = '#c99a62'; c.fillRect(0, 0, w, h); c.fillStyle = '#9a7040'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 3); });
  put(g, new THREE.BoxGeometry(0.7, 0.6, 0.6), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.8 }), 0, 0.3, 0);
  for (let k = -2; k <= 2; k++) put(g, new THREE.BoxGeometry(0.06, 0.22, 0.02), toy('#1a1a1a'), k * 0.1, 0.45, 0.305);
  const stampTex = canvasTexture(128, 160, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8102e'; c.fillRect(10, 10, w - 20, h - 20); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(w / 2, h / 2, 26, 0, TAU); c.fill(); });
  put(g, new THREE.PlaneGeometry(0.16, 0.2), new THREE.MeshStandardMaterial({ map: stampTex }), 0.22, 0.2, 0.305);
  put(g, new THREE.PlaneGeometry(0.3, 0.14), toy('#f6f1e3'), -0.12, 0.17, 0.305);
  return g;
}
