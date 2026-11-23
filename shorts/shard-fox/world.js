/*
 * The world of "The fox at the top of the Shard": London on a golden evening, in metres. x runs east, z runs south,
 * y up; the Shard stands at the origin. The Thames curves past to the north (z ≈ -320), London Bridge just north-west
 * of the tower, Tower Bridge a kilometre east, St Paul's and the City towers across the river to the north and
 * north-west. The tower is still being built: glass up to floor 60, open concrete floors and columns above, the
 * 72nd floor the top slab, the concrete core and a tower crane rising out of it.
 *
 * Elsewhere, out of sight of each other: the core's stairwell (STAIRS_AT), a Bermondsey street of terraced houses
 * south of the tower (BERM, real place, the street running towards the Shard), and the gift shop (SHOP).
 */
import * as THREE from 'three';
import { add, noise, normalMap, once, tex } from './real.js';
import { stPauls } from './london.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const std = (color, rough = 0.7, metal = 0) => once(`std|${color}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));

/* ------------------------------------------------------------------ the Shard --- */

export const FLOOR_H = 3.4, FLOORS = 72, TOP = FLOORS * FLOOR_H, GLASS_TOP = 60 * FLOOR_H, SHARD_H = 300;
/** The tower's half-width at height y: it tapers faster near the top. */
export const halfW = (y) => 27 * Math.pow(Math.max(0, 1 - y / SHARD_H), 0.62) + 0.5;
/** The plan: eight corners, alternately in and out, so the faces read as separate shards of glass. */
const PLAN = Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * TAU + TAU / 16; return [Math.cos(a) * (k % 2 ? 0.9 : 1.04), Math.sin(a) * (k % 2 ? 0.9 : 1.04)]; });
export const corner = (k, y) => { const h = halfW(y), [cx, cz] = PLAN[((k % 8) + 8) % 8]; return V(cx * h, y, cz * h); };
export const CORE = { w: 9, d: 8, top: TOP + 16, doorX: -2.5 };

function glassMat() {
  return once('shardGlass', () => new THREE.MeshPhysicalMaterial({
    roughness: 0.22, metalness: 0.35, envMapIntensity: 0.8,
    map: tex(512, 512, (c, w, h) => {
      c.fillStyle = '#8eaec6'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const v = 0.85 + rnd() * 0.25; c.fillStyle = `rgba(${150 * v | 0},${182 * v | 0},${206 * v | 0},1)`; c.fillRect(x * 128 + 3, y * 64 + 3, 122, 58); }
      c.fillStyle = 'rgba(240,244,248,.85)'; for (let y = 0; y <= 8; y++) c.fillRect(0, y * 64 - 2, w, 4); for (let x = 0; x <= 4; x++) c.fillRect(x * 128 - 2, 0, 4, h);
    }),
  }));
}
const concrete = () => once('concrete', () => new THREE.MeshStandardMaterial({ color: '#c3bcb0', roughness: 0.9, normalMap: normalMap(256, (u, v) => noise(u * 9, v * 9, 4, 8), 1.2, [4, 4]), normalScale: new THREE.Vector2(0.3, 0.3) }));

/** The tower as built so far. */
export function buildShard() {
  const g = new THREE.Group();
  // The glass: rings every 6.8 m up to floor 60, quads between them, tiled in 6 m panels of glazing.
  const ys = []; for (let y = 0; y <= GLASS_TOP + 0.01; y += 6.8) ys.push(y);
  const pos = [], uv = [], idx = [];
  for (let k = 0; k < 8; k++) {
    for (let j = 0; j < ys.length - 1; j++) {
      const a = corner(k, ys[j]), b = corner(k + 1, ys[j]), c = corner(k + 1, ys[j + 1]), d = corner(k, ys[j + 1]);
      const n = pos.length / 3, wA = a.distanceTo(b) / 6, wD = d.distanceTo(c) / 6;
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z);
      uv.push(0, ys[j] / 6, wA, ys[j] / 6, wD, ys[j + 1] / 6, 0, ys[j + 1] / 6);
      idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  add(g, geo, glassMat(), [0, 0, 0], false);
  // The fins where the shards meet: a white steel edge up each corner.
  for (let k = 0; k < 8; k += 2) {
    const pts = []; for (let y = 0; y <= GLASS_TOP; y += 20) pts.push(corner(k, y).multiplyScalar(1.004).setY(y));
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.35, 6), std('#eef0f2', 0.4, 0.3), [0, 0, 0], false);
  }
  // Open floors from 61 to 72: concrete slabs on columns.
  const slabs = [];
  for (let f = 60; f <= FLOORS; f++) {
    const y = f * FLOOR_H, shape = new THREE.Shape(PLAN.map((_, k) => { const p = corner(k, y); return new THREE.Vector2(p.x, -p.z); }));
    const slab = add(g, new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }).rotateX(-Math.PI / 2), concrete(), [0, y - 0.35, 0]);
    slabs.push(slab);
    if (f < FLOORS) for (let k = 0; k < 8; k++) { const p = corner(k, y).multiplyScalar(0.94); add(g, new THREE.BoxGeometry(0.55, FLOOR_H - 0.35, 0.55), concrete(), [p.x, y + (FLOOR_H - 0.35) / 2, p.z]); }
  }
  // Orange netting wrapped round floors 61-71 below the top: the building site's skirt.
  {
    const pts = [], uvs = [], ix = [], y0 = GLASS_TOP, y1 = TOP - 0.4;
    for (let k = 0; k < 8; k++) { const a0 = corner(k, y0).multiplyScalar(1.01), b0 = corner(k + 1, y0).multiplyScalar(1.01), a1 = corner(k, y1).multiplyScalar(1.01), b1 = corner(k + 1, y1).multiplyScalar(1.01); const n = pts.length / 3; pts.push(a0.x, y0, a0.z, b0.x, y0, b0.z, b1.x, y1, b1.z, a1.x, y1, a1.z); uvs.push(0, 0, 4, 0, 4, 8, 0, 8); ix.push(n, n + 2, n + 1, n, n + 3, n + 2); }
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); ng.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); ng.setIndex(ix); ng.computeVertexNormals();
    const net = new THREE.MeshStandardMaterial({ roughness: 0.9, transparent: true, side: THREE.DoubleSide, depthWrite: false, map: tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(240,120,30,.7)'; c.lineWidth = 2; for (let x = 0; x <= w; x += 32) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y <= h; y += 32) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } }) });
    add(g, ng, net, [0, 0, 0], false);
  }
  // The edge of the top floor: a yellow-and-black toe board and two yellow rails on posts.
  const rail = std('#f2c200', 0.45, 0.2);
  for (let k = 0; k < 8; k++) {
    const a = corner(k, TOP).multiplyScalar(0.985), b = corner(k + 1, TOP).multiplyScalar(0.985), mid = a.clone().lerp(b, 0.5), len = a.distanceTo(b), yaw = Math.atan2(b.x - a.x, b.z - a.z);
    const toe = add(g, new THREE.BoxGeometry(0.05, 0.22, len), once('toe', () => new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(256, 32, (c, w, h) => { for (let x = 0; x < w; x += 32) { c.fillStyle = (x / 32) % 2 ? '#1c1c1c' : '#f2c200'; c.beginPath(); c.moveTo(x, h); c.lineTo(x + 16, 0); c.lineTo(x + 32, 0); c.lineTo(x + 16, h); c.fill(); } }, { repeat: [6, 1] }) })), [mid.x, TOP + 0.11, mid.z]);
    toe.rotation.y = yaw;
    for (const hgt of [0.55, 1.05]) { const r = add(g, new THREE.CylinderGeometry(0.03, 0.03, len, 6).rotateX(Math.PI / 2), rail, [mid.x, TOP + hgt, mid.z]); r.rotation.y = yaw; }
    for (let q = 0; q < 1; q += 0.25) { const p = a.clone().lerp(b, q); add(g, new THREE.CylinderGeometry(0.035, 0.035, 1.1, 6), rail, [p.x, TOP + 0.55, p.z]); }
  }
  // The concrete core rising out of the top floor, with the door to the lift and stairs on its north face.
  const form = new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(512, 512, (c, w, h) => {
    c.fillStyle = '#c9b89c'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { const v = 0.9 + ((x * 7 + y * 3) % 5) * 0.03; c.fillStyle = `rgb(${201 * v | 0},${184 * v | 0},${156 * v | 0})`; c.fillRect(x * 256 + 4, y * 128 + 4, 248, 120); }
    c.fillStyle = '#8f7f68'; for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) for (const [bx, by] of [[30, 30], [226, 30], [30, 98], [226, 98], [128, 64]]) { c.beginPath(); c.arc(x * 256 + bx, y * 128 + by, 5, 0, 7); c.fill(); }
  }, { repeat: [2, 3] }) });
  add(g, new THREE.BoxGeometry(CORE.w, CORE.top - TOP, CORE.d), form, [0, (CORE.top + TOP) / 2, 0]);
  // The climbing formwork round the top of the core: a yellow deck with blue rails and orange screens.
  add(g, new THREE.BoxGeometry(CORE.w + 2.4, 0.3, CORE.d + 2.4), std('#f2b705', 0.5, 0.2), [0, CORE.top - 4.2, 0]);
  add(g, new THREE.BoxGeometry(CORE.w + 2.4, 2.6, CORE.d + 2.4), new THREE.MeshStandardMaterial({ color: '#e8742a', roughness: 0.7, transparent: true, opacity: 0.85 }), [0, CORE.top - 2.7, 0], false).scale.set(1, 1, 1);
  for (const yy of [CORE.top - 1.2, CORE.top - 0.2]) add(g, new THREE.BoxGeometry(CORE.w + 2.5, 0.08, CORE.d + 2.5), std('#1d4fa8', 0.4, 0.3), [0, yy, 0], false);
  // A yellow-and-black frame round the lift door, and a blue site safety sign beside it.
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.18, 2.6, 0.08), once('toeV', () => new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(32, 256, (c, w, h) => { for (let y = 0; y < h; y += 32) { c.fillStyle = (y / 32) % 2 ? '#1c1c1c' : '#f2c200'; c.beginPath(); c.moveTo(0, y); c.lineTo(w, y + 16); c.lineTo(w, y + 32); c.lineTo(0, y + 16); c.fill(); } }) })), [CORE.doorX + sx * 0.92, TOP + 1.3, -CORE.d / 2 - 0.08]);
  add(g, new THREE.PlaneGeometry(1.0, 1.3), new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(400, 520, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d5fb8'; c.beginPath(); c.arc(w / 2, 170, 140, 0, 7); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(w / 2, 175, 70, Math.PI, 0); c.fill(); c.fillRect(w / 2 - 95, 172, 190, 18); c.fillStyle = '#1d5fb8'; c.fillRect(0, 340, w, h - 340); c.fillStyle = '#ffffff'; c.font = '900 52px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('HARD HATS', w / 2, 410); c.fillText('MUST BE WORN', w / 2, 470); }) }), [CORE.doorX - 2.0, TOP + 1.6, -CORE.d / 2 - 0.06]).rotation.y = Math.PI;
  // Steel for the next floors: red-primed columns standing up round the edge, a bundle of beams, a cable drum, gas bottles.
  const steelRed = std('#a8442e', 0.55, 0.3);
  for (let k = 0; k < 8; k++) { if (k === 6) continue; const p = corner(k, TOP).multiplyScalar(0.86); add(g, new THREE.BoxGeometry(0.35, 3.2, 0.35), steelRed, [p.x, TOP + 1.6, p.z]); add(g, new THREE.BoxGeometry(0.5, 0.06, 0.5), steelRed, [p.x, TOP + 3.2, p.z]); }
  for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(0.22, 0.28, 5.2), steelRed, [-6.3 + (k % 2) * 0.26 + (k > 1 ? 0.13 : 0), TOP + 0.14 + (k > 1 ? 0.28 : 0), 0.6]).rotation.y = 0.08;
  const drum = add(g, new THREE.CylinderGeometry(0.55, 0.55, 0.6, 20).rotateZ(Math.PI / 2), std('#9b7448', 0.85), [5.6, TOP + 0.55, -1.2]);
  add(g, new THREE.CylinderGeometry(0.35, 0.35, 0.62, 20).rotateZ(Math.PI / 2), std('#1b1b1b', 0.7), [5.6, TOP + 0.55, -1.2]); void drum;
  for (let k = 0; k < 3; k++) add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.9, 12), std(['#d8261a', '#2a7a3a', '#d8261a'][k], 0.4, 0.3), [-6.2 + k * 0.28, TOP + 0.45, -1.8]);
  const door = add(g, new THREE.BoxGeometry(1.6, 2.3, 0.1), std('#3d4a57', 0.5, 0.4), [CORE.doorX, TOP + 1.15, -CORE.d / 2 - 0.04]);
  const doorL = add(g, new THREE.BoxGeometry(0.8, 2.3, 0.08), std('#9aa3ab', 0.35, 0.7), [CORE.doorX - 0.4, TOP + 1.15, -CORE.d / 2 - 0.1]);
  const doorR = add(g, new THREE.BoxGeometry(0.8, 2.3, 0.08), std('#9aa3ab', 0.35, 0.7), [CORE.doorX + 0.4, TOP + 1.15, -CORE.d / 2 - 0.1]);
  add(g, new THREE.PlaneGeometry(1.4, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(256, 90, (c, w, h) => { c.fillStyle = '#fbfbf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = '900 56px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LEVEL 72', w / 2, h / 2 + 3); }) }), [CORE.doorX, TOP + 2.75, -CORE.d / 2 - 0.06]).rotation.y = Math.PI;
  void door; void slabs;
  return Object.assign(g, { doorL, doorR });
}

/** A tower crane: a lattice mast out of the core, a long jib, a counter-jib with weights, a cab, and a hook. */
export function buildCrane() {
  const g = new THREE.Group(), y0 = CORE.top, H = 42, yel = std('#f2b705', 0.45, 0.3);
  const lattice = (len, axis) => {
    const s = new THREE.Group();
    for (const [a, b] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) add(s, new THREE.BoxGeometry(0.16, len, 0.16), yel, [a, len / 2, b]);
    for (let y = 0, k = 0; y < len - 0.5; y += 1.8, k++) {
      const sg = k % 2 ? 1 : -1;
      for (const fz of [-0.9, 0.9]) { add(s, new THREE.BoxGeometry(1.8, 0.07, 0.07), yel, [0, y, fz]); add(s, new THREE.BoxGeometry(0.07, 2.55, 0.07), yel, [0, y + 0.9, fz]).rotation.z = 0.785 * sg; }
      for (const fx of [-0.9, 0.9]) { add(s, new THREE.BoxGeometry(0.07, 0.07, 1.8), yel, [fx, y, 0]); add(s, new THREE.BoxGeometry(0.07, 2.55, 0.07), yel, [fx, y + 0.9, 0]).rotation.x = 0.785 * sg; }
    }
    if (axis === 'x') s.rotation.z = -Math.PI / 2;
    return s;
  };
  const mast = lattice(H); mast.position.set(0, y0, 0); g.add(mast);
  const turn = new THREE.Group(); turn.position.set(0, y0 + H, 0); g.add(turn);
  const jib = lattice(52, 'x'); jib.position.set(1, 0.9, 0); jib.scale.set(0.8, 1, 0.8); turn.add(jib);
  const counter = lattice(16, 'x'); counter.rotation.z = Math.PI / 2; counter.position.set(-1, 0.9, 0); counter.scale.set(0.8, 1, 0.8); turn.add(counter);
  add(turn, new THREE.BoxGeometry(4, 2.6, 2.6), std('#8b8f94', 0.7), [-14, -0.6, 0]);
  add(turn, new THREE.BoxGeometry(2.2, 2.2, 2), std('#f2b705', 0.45, 0.3), [0.5, -1.4, 1.8]);
  add(turn, new THREE.BoxGeometry(1.9, 1.2, 0.05), std('#22313d', 0.15, 0.3), [0.5, -1.2, 2.82]);
  add(turn, new THREE.ConeGeometry(1.2, 6, 4), yel, [0, 4, 0]);
  const hook = new THREE.Group(); hook.position.set(38, 1, 0); turn.add(hook);
  add(hook, new THREE.CylinderGeometry(0.03, 0.03, 30, 4), std('#333333', 0.4, 0.6), [0, -15, 0]);
  add(hook, new THREE.BoxGeometry(0.6, 0.9, 0.4), std('#d8261a', 0.5), [0, -30.5, 0]);
  return Object.assign(g, { turn, hook });
}

/* -------------------------------------------------------------------- London --- */

export const RIVER_W = 250;
/** The Thames's centre line: z at a given x. */
export const riverZ = (x) => -330 + 70 * Math.sin(x / 1100) - 0.00002 * x * x;
export const TOWER_BRIDGE = V(980, 0, riverZ(980)), STPAULS = V(-980, 0, -1050), BERM = V(0, 0, 700), SHOP = V(9000, 0, 9000);
export const STAIRS_AT = V(-9000, 0, 9000), VET = V(9000, 0, -9000);

function facadeTex() {
  return once('facade', () => tex(256, 256, (c, w, h) => {
    c.fillStyle = '#e8e4dc'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 0.55 + rnd() * 0.25; c.fillStyle = `rgb(${110 * v + 40 | 0},${130 * v + 40 | 0},${150 * v + 40 | 0})`; c.fillRect(x * 32 + 7, y * 32 + 8, 18, 16); }
  }));
}

/** Everything round the tower: ground, the river and its bridges, the landmarks, and thousands of buildings. */
export function buildLondon() {
  const g = new THREE.Group();
  const streets = tex(512, 512, (c, w, h) => { c.fillStyle = '#a8a294'; c.fillRect(0, 0, w, h); c.fillStyle = '#6f6d68'; for (let k = 0; k < 4; k++) { c.fillRect(k * 128 + 60, 0, 10, h); c.fillRect(0, k * 128 + 60, w, 10); } c.fillStyle = '#9aa58a'; c.fillRect(150, 300, 60, 60); }, { repeat: [60, 60] });
  add(g, new THREE.PlaneGeometry(14000, 14000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: streets, roughness: 0.95 }), [0, -0.05, 0], false).receiveShadow = true;
  // Parks: green patches.
  for (const [x, z, w, d] of [[-1500, 600, 500, 380], [1600, 900, 600, 400], [-2200, -1700, 700, 500], [600, -1900, 400, 300], [2600, -300, 300, 500], [-700, 1500, 450, 350], [850, -480, 180, 120]]) add(g, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), std('#5d8a3f', 0.95), [x, 0.05, z], false).receiveShadow = true;
  // The river: a strip following riverZ, with walls along both banks.
  const water = new THREE.MeshPhysicalMaterial({ color: '#2f6584', roughness: 0.38, metalness: 0, envMapIntensity: 0.5, specularIntensity: 0.45, normalMap: normalMap(256, (u, v) => noise(u * 2, v * 2, 5, 8), 3, [60, 6]), normalScale: new THREE.Vector2(0.2, 0.2) });
  const pts = [], uvs = [], ix = [];
  for (let x = -7000, n = 0; x <= 7000; x += 50, n++) { const z = riverZ(x); pts.push(x, 0.2, z - RIVER_W / 2, x, 0.2, z + RIVER_W / 2); uvs.push(x / 200, 0, x / 200, 1); if (n) ix.push(2 * n - 2, 2 * n - 1, 2 * n, 2 * n - 1, 2 * n + 1, 2 * n); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); rg.setIndex(ix); rg.computeVertexNormals();
  const river = add(g, rg, water, [0, 0, 0], false); river.receiveShadow = true;
  for (const side of [-1, 1]) { const wp = []; for (let x = -7000; x <= 7000; x += 50) wp.push(V(x, 1, riverZ(x) + side * RIVER_W / 2)); add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(wp), 280, 1.6, 4), std('#a59d8c', 0.9), [0, 0, 0], false); }
  // Bridges: London Bridge (plain concrete), Southwark Bridge, and Tower Bridge.
  for (const [x, w, col] of [[-90, 32, '#cfc8bb'], [-760, 22, '#6d8a7a'], [-1500, 26, '#c9b9a0']]) { const b = add(g, new THREE.BoxGeometry(w, 3, RIVER_W + 30), std(col, 0.8), [x, 8, riverZ(x)]); b.rotation.y = -Math.atan(70 / 1100 * Math.cos(x / 1100)); for (let k = -1; k <= 1; k++) add(g, new THREE.BoxGeometry(w * 0.6, 8, 8), std(col, 0.85), [x, 4, riverZ(x) + k * 70]); }
  g.add(buildTowerBridge());
  // St Paul's (the Bankside model is in units of about 0.33 m).
  const sp = stPauls(); sp.scale.setScalar(2.7); sp.position.copy(STPAULS); g.add(sp);
  // The City's towers across the river, and the Gherkin.
  const city = [[260, -820, 34, 225, '#7aa0bd', 'cheese'], [380, -900, 30, 180, '#5f7f99'], [120, -960, 26, 160, '#9db8cc', 'walkie'], [480, -1060, 28, 200, '#6b8aa6'], [-40, -1100, 24, 140, '#8aa4ba'], [600, -880, 22, 150, '#a7bccd'], [330, -1200, 26, 190, '#5a7690']];
  for (const [x, z, s, h, col, kind] of city) {
    const m = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.25, metalness: 0.4, map: facadeTex() });
    if (kind === 'cheese') { const sh = new THREE.Shape([new THREE.Vector2(-s, 0), new THREE.Vector2(s, 0), new THREE.Vector2(s * 0.2, h), new THREE.Vector2(-s * 0.2, h)]); const o = add(g, new THREE.ExtrudeGeometry(sh, { depth: s * 1.4, bevelEnabled: false }), m, [x, 0, z]); o.rotation.y = Math.PI / 2; }
    else if (kind === 'walkie') { const o = add(g, new THREE.CylinderGeometry(s * 1.25, s * 0.85, h, 4, 1), m, [x, h / 2, z]); o.rotation.y = Math.PI / 4; }
    else add(g, new THREE.BoxGeometry(s * 2, h, s * 1.6), m, [x, h / 2, z]);
  }
  const gherkin = add(g, new THREE.LatheGeometry([0, 14, 22, 25, 26, 24, 19, 11, 2].map((r, k) => new THREE.Vector2(r, k * 22.5)), 32), new THREE.MeshPhysicalMaterial({ color: '#3f6f80', roughness: 0.3, metalness: 0.4, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#4a7f92'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d7e3e8'; c.lineWidth = 3; for (let k = -8; k < 16; k++) { c.beginPath(); c.moveTo(k * 32, 0); c.lineTo(k * 32 + 128, h); c.stroke(); c.beginPath(); c.moveTo(k * 32 + 128, 0); c.lineTo(k * 32, h); c.stroke(); } }, { repeat: [6, 4] }) }), [700, 0, -1000]);
  void gherkin;
  // Thousands of ordinary buildings, as one instanced mesh, kept off the river, the landmarks and the street set.
  const N = 3600, box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const wallM = new THREE.MeshStandardMaterial({ roughness: 0.8, map: facadeTex() }), roofM = new THREE.MeshStandardMaterial({ roughness: 0.9, color: '#8c8a86' });
  const inst = new THREE.InstancedMesh(box, [wallM, wallM, roofM, roofM, wallM, wallM], N);
  inst.castShadow = true; inst.receiveShadow = true;
  const cols = ['#a85a3c', '#b8704f', '#d9d0bd', '#cfc6b4', '#d9d0bd', '#ece8df', '#9fb6c9', '#c4b49a', '#e2dccf', '#b8704f'];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  let n = 0; seed = 77;
  while (n < N) {
    const r = 110 + Math.pow(rnd(), 0.8) * 4200, a = rnd() * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(z - riverZ(x)) < RIVER_W / 2 + 22) continue;
    if (Math.hypot(x - TOWER_BRIDGE.x, z - TOWER_BRIDGE.z) < 190 || Math.hypot(x - STPAULS.x, z - STPAULS.z) < 120) continue;
    if (Math.abs(x) < 70 && z > 420 && z < 980) continue;   // the Bermondsey street set
    if (Math.hypot(x - 350, z + 980) < 400) continue;          // the City's towers
    if (Math.hypot(x - 850, z + 480) < 110) continue;
    const far = r > 1600, h = (far ? 12 : 9) + rnd() * (r < 400 ? 22 : far ? 40 : 28), w = 14 + rnd() * 22, d = 12 + rnd() * 20;
    q.setFromAxisAngle(V(0, 1, 0), Math.round(rnd() * 3) * 0.05 + (rnd() < 0.5 ? 0 : Math.PI / 2));
    m4.compose(V(x, 0, z), q, V(w, h, d)); inst.setMatrixAt(n, m4); inst.setColorAt(n, c.set(cols[Math.floor(rnd() * cols.length)])); n++;
  }
  g.add(inst);
  // Trees: in the parks and dotted along the streets and the river walks.
  const T = 1800, crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std('#4e8a3a', 0.9), T);
  crown.castShadow = true; crown.receiveShadow = true; let tn = 0; seed = 91;
  const parks = [[-1500, 600, 500, 380], [1600, 900, 600, 400], [-2200, -1700, 700, 500], [600, -1900, 400, 300], [2600, -300, 300, 500], [-700, 1500, 450, 350], [850, -480, 180, 120]];
  while (tn < T) {
    let x, z;
    if (tn < 900) { const [px, pz, pw, pd] = parks[tn % parks.length]; x = px + (rnd() - 0.5) * pw; z = pz + (rnd() - 0.5) * pd; }
    else if (tn < 1300) { x = -3000 + rnd() * 6000; z = riverZ(x) + (rnd() < 0.5 ? -1 : 1) * (RIVER_W / 2 + 12 + rnd() * 6); }
    else { const r = 120 + rnd() * 2600, a = rnd() * TAU; x = Math.cos(a) * r; z = Math.sin(a) * r; if (Math.abs(z - riverZ(x)) < RIVER_W / 2 + 10 || (Math.abs(x) < 70 && z > 420 && z < 980)) continue; }
    const sc = 5 + rnd() * 4; m4.compose(V(x, sc * 0.9, z), q.identity(), V(sc, sc * 0.9, sc)); crown.setMatrixAt(tn, m4); crown.setColorAt(tn, c.set(['#4e8a3a', '#5d9a40', '#3f7a32', '#6aa04a'][Math.floor(rnd() * 4)])); tn++;
  }
  g.add(crown);
  return Object.assign(g, { water });
}

/** Tower Bridge: two stone towers with pinnacles, pale-blue high walkways, the road between, and the blue chains to the shore. */
function buildTowerBridge() {
  const g = new THREE.Group(); g.position.copy(TOWER_BRIDGE);
  g.rotation.y = -Math.atan(70 / 1100 * Math.cos(TOWER_BRIDGE.x / 1100));
  const stone = std('#d9cfbb', 0.85), slate = std('#56626e', 0.6), blue = std('#7db3d6', 0.5, 0.2);
  for (const z of [-34, 34]) {
    add(g, new THREE.BoxGeometry(20, 14, 26), stone, [0, 7, z]);
    add(g, new THREE.BoxGeometry(16, 52, 18), stone, [0, 26, z]);
    for (const [px, pz] of [[-7.5, -8.5], [7.5, -8.5], [-7.5, 8.5], [7.5, 8.5]]) { add(g, new THREE.BoxGeometry(2.6, 60, 2.6), stone, [px, 30, z + pz]); add(g, new THREE.ConeGeometry(1.8, 8, 4), slate, [px, 64, z + pz]).rotation.y = Math.PI / 4; }
    add(g, new THREE.ConeGeometry(9, 12, 4), slate, [0, 58, z]).rotation.y = Math.PI / 4;
    for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(1.4, 2.4, 0.2), std('#3a3f46', 0.4), [-4.5 + k * 3, 30 + (k % 2) * 10, z - 9.05]);
  }
  for (const x of [-4.5, 4.5]) add(g, new THREE.BoxGeometry(3, 4, 52), blue, [x, 44, 0]);
  add(g, new THREE.BoxGeometry(14, 1.6, 52), blue, [0, 9.5, 0]);
  for (const sz of [-1, 1]) for (const x of [-7, 7]) add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(x, 40, sz * 42), V(x, 24, sz * 70), V(x, 12, sz * 100), V(x, 9, sz * 130)]), 24, 0.9, 6), blue, [0, 0, 0]);
  add(g, new THREE.BoxGeometry(14, 1.6, 300), std('#b9b2a5', 0.85), [0, 9.5, 0]).scale.set(1, 1, 1);
  return g;
}

/* ------------------------------------------------------------- the stairwell --- */

export const STAIR = { w: 6, d: 5.6, steps: 10, rise: FLOOR_H / 20, run: 2.8, z: 1.75, width: 1.3 };
/** Where the fox is on the stairs at progress s (in floors, 0..72): up flight A along +x, then flight B back along -x. */
export function stairPoint(s) {
  const f = Math.floor(s), q = s - f, base = STAIRS_AT.clone().add(V(0, f * FLOOR_H, 0));
  const half = STAIR.run / 2;
  if (q < 0.42) { const u = q / 0.42; return { p: base.add(V(-half + u * STAIR.run, u * FLOOR_H / 2, STAIR.z)), yaw: Math.PI / 2 }; }
  if (q < 0.5) { const u = (q - 0.42) / 0.08; return { p: base.add(V(half + 0.6, FLOOR_H / 2, STAIR.z - u * 2 * STAIR.z)), yaw: Math.PI }; }
  if (q < 0.92) { const u = (q - 0.5) / 0.42; return { p: base.add(V(half - u * STAIR.run, FLOOR_H / 2 + u * FLOOR_H / 2, -STAIR.z)), yaw: -Math.PI / 2 }; }
  const u = (q - 0.92) / 0.08; return { p: base.add(V(-half - 0.6, FLOOR_H, -STAIR.z + u * 2 * STAIR.z)), yaw: 0 };
}
/** The stairwell in the core: 72 floors of switch-back concrete stairs round an open well, numbers painted at each landing. */
export function buildStairwell() {
  const g = new THREE.Group(); g.position.copy(STAIRS_AT);
  const conc = std('#7d776d', 0.9), F = FLOORS + 1;
  const step = new THREE.BoxGeometry(STAIR.run / STAIR.steps + 0.02, STAIR.rise * 2.2, STAIR.width);
  const steps = new THREE.InstancedMesh(step, conc, F * 2 * STAIR.steps); steps.receiveShadow = true;
  const land = new THREE.InstancedMesh(new THREE.BoxGeometry(1.4, 0.25, STAIR.d), conc, F * 2);
  const m4 = new THREE.Matrix4(); let n = 0, l = 0; const half = STAIR.run / 2;
  for (let f = 0; f < F; f++) {
    const y = f * FLOOR_H;
    for (let k = 0; k < STAIR.steps; k++) {
      const u = (k + 0.5) / STAIR.steps;
      m4.makeTranslation(-half + u * STAIR.run, y + (k + 0.5) * STAIR.rise, STAIR.z); steps.setMatrixAt(n++, m4);
      m4.makeTranslation(half - u * STAIR.run, y + FLOOR_H / 2 + (k + 0.5) * STAIR.rise, -STAIR.z); steps.setMatrixAt(n++, m4);
    }
    m4.makeTranslation(half + 0.7, y + FLOOR_H / 2 - 0.12, 0); land.setMatrixAt(l++, m4);
    m4.makeTranslation(-half - 0.7, y - 0.12, 0); land.setMatrixAt(l++, m4);
  }
  g.add(steps, land);
  // Walls round the shaft (lit through: they cast no shadows), painted with a green stripe and each floor's number.
  const wall = new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.BackSide, map: tex(64, 256, (c, w, h) => { c.fillStyle = '#e4ddcc'; c.fillRect(0, 0, w, h); c.fillStyle = '#2e8a4f'; c.fillRect(0, h * 0.68, w, h * 0.32); c.fillStyle = '#f2c200'; c.fillRect(0, h * 0.66, w, h * 0.03); }, { repeat: [6, F + 2] }) });
  add(g, new THREE.BoxGeometry(STAIR.run + 3.2, F * FLOOR_H + 6, STAIR.d + 0.6), wall, [0, F * FLOOR_H / 2, 0], false).receiveShadow = false;
  const atlas = tex(2048, 2048, (c, w) => { const cell = w / 9; c.fillStyle = '#d9d4c8'; c.fillRect(0, 0, w, w); c.fillStyle = '#2e6b3f'; c.font = `900 ${cell * 0.62}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (let k = 0; k < 81; k++) { const x = (k % 9) * cell, y = Math.floor(k / 9) * cell; c.fillText(String(k), x + cell / 2, y + cell / 2 + 4); } });
  for (let f = 1; f <= FLOORS; f++) {
    const t2 = atlas.clone(); t2.needsUpdate = true; t2.repeat.set(1 / 9, 1 / 9); t2.offset.set((f % 9) / 9, 1 - (Math.floor(f / 9) + 1) / 9);
    add(g, new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshStandardMaterial({ map: t2, roughness: 0.9 }), [-half - 1.37, f * FLOOR_H + 1.6, 0], false).rotation.y = Math.PI / 2;
    add(g, new THREE.BoxGeometry(0.5, 0.18, 0.12), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#fff4d6', emissiveIntensity: 1.2 }), [half + 1.3, f * FLOOR_H + 2.6, 0], false);
    add(g, new THREE.BoxGeometry(0.08, 0.25, STAIR.d + 0.4), std('#2e6b3f', 0.8), [-half - 1.4, f * FLOOR_H + 0.6, 0], false);
  }
  // A handrail up the inside of the well.
  const rail = []; for (let s = 0; s <= FLOORS; s += 0.125) { const { p } = stairPoint(s); rail.push(p.clone().sub(STAIRS_AT).add(V(0, 0.95, 0)).multiply(V(1, 1, (STAIR.z - STAIR.width / 2 + 0.05) / STAIR.z))); }
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), FLOORS * 16, 0.035, 5), std('#2e6b3f', 0.5, 0.3), [0, 0, 0], false);
  return g;
}

/* ------------------------------------------------------ the Bermondsey street --- */

/** A street of brick terraces running north towards the Shard: pavements, lamp posts, a few cars, front doors in colours. */
export function buildStreet() {
  const g = new THREE.Group(); g.position.copy(BERM);
  const brick = (tone) => once(`brick|${tone}`, () => new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#d8cfc0'; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const v = 0.82 + rnd() * 0.3, [r, gg, b] = tone; c.fillStyle = `rgb(${r * v | 0},${gg * v | 0},${b * v | 0})`; c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }, { repeat: [1.6, 2.4] }) }));
  const L = 260;
  add(g, new THREE.BoxGeometry(9, 0.1, L), std('#4a4d52', 0.9), [0, 0.05, 0]);
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(3.2, 0.25, L), std('#b7b1a6', 0.9), [sx * 6.1, 0.12, 0]);
    add(g, new THREE.BoxGeometry(0.25, 0.2, L), std('#d9d4ca', 0.8), [sx * 4.55, 0.15, 0]);
    // Houses: 5 m wide, two storeys and a roof, every few a different brick.
    for (let z = -L / 2 + 3; z < L / 2 - 3; z += 5.2) {
      const tone = [[150, 74, 52], [168, 98, 66], [126, 70, 54], [181, 120, 84]][Math.floor(rnd() * 4)];
      const hx = sx * 11;
      add(g, new THREE.BoxGeometry(6.4, 7.6, 5.2), brick(tone), [hx, 3.8, z]);
      const roof = add(g, new THREE.CylinderGeometry(0.01, 4.6, 3, 4, 1), std('#4c535b', 0.7), [hx + sx * 0.3, 9.1, z]); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.82);
      add(g, new THREE.BoxGeometry(0.8, 1.8, 0.8), brick(tone), [hx - sx * 1.2, 10.3, z - 2.2]);
      const front = hx - sx * 3.21;
      add(g, new THREE.BoxGeometry(0.1, 2.3, 1.05), std(['#c0392b', '#1d4fa8', '#1e6b44', '#1b1b1b', '#e2b33c', '#6d3b8c'][Math.floor(rnd() * 6)], 0.4), [front, 1.4, z - 1.3]);
      for (const [wy, wz] of [[1.8, 1.0], [5.2, 1.0], [5.2, -1.3]]) { add(g, new THREE.BoxGeometry(0.12, 1.6, 1.2), std('#f4f2ec', 0.5), [front, wy, z + wz]); add(g, new THREE.BoxGeometry(0.13, 1.35, 0.95), std('#2c3a46', 0.15, 0.2), [front, wy, z + wz]); }
      add(g, new THREE.BoxGeometry(0.15, 0.2, 5.2), std('#efeae0', 0.7), [front, 3.55, z]);
    }
    for (let z = -L / 2 + 10; z < L / 2; z += 24) { add(g, new THREE.CylinderGeometry(0.07, 0.09, 5, 8), std('#1e2328', 0.5, 0.5), [sx * 4.9, 2.5, z]); add(g, new THREE.BoxGeometry(0.4, 0.5, 0.4), std('#f6e7b0', 0.4), [sx * 4.75, 5, z]); }
  }
  // Parked cars along the west kerb.
  for (const [z, col] of [[-60, '#b8392e'], [-40, '#2f5d8a'], [-6, '#d8d8d2'], [30, '#2b2f35'], [62, '#5f8a3a']]) {
    const car = new THREE.Group(); car.position.set(-3.4, 0, z); g.add(car);
    add(car, new THREE.BoxGeometry(1.75, 0.7, 4.1), std(col, 0.35, 0.3), [0, 0.6, 0]); add(car, new THREE.BoxGeometry(1.6, 0.6, 2.2), std('#2a3540', 0.15, 0.2), [0, 1.2, -0.2]);
    for (const [x, zz] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) add(car, new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateZ(Math.PI / 2), std('#151515', 0.8), [x, 0.33, zz]);
  }
  return g;
}

/* ---------------------------------------------------------------- the gift shop --- */

/** The gift shop: a warm wooden wall of shelves full of toy foxes, with a sign above. */
export function buildShop(makePlush) {
  const g = new THREE.Group(); g.position.copy(SHOP);
  const wood = std('#b07a48', 0.6), plush = [];
  add(g, new THREE.BoxGeometry(14, 0.2, 10), std('#c9a77d', 0.7), [0, -0.1, 0]);
  add(g, new THREE.BoxGeometry(14, 6, 0.3), std('#d6c3a2', 0.85), [0, 3, -2.2], false);
  add(g, new THREE.BoxGeometry(5, 0.9, 0.04), new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(1024, 180, (c, w, h) => { c.fillStyle = '#1f4e5f'; c.fillRect(0, 0, w, h); c.fillStyle = '#f6e7c8'; c.font = '900 110px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Meet Romeo', w / 2, h / 2 + 4); }) }), [0, 3.75, -2.0], false);
  for (let r = 0; r < 4; r++) {
    const y = 0.5 + r * 0.72;
    add(g, new THREE.BoxGeometry(5.4, 0.06, 0.5), wood, [0, y, -1.8]);
    for (let k = 0; k < 13; k++) { const p = makePlush(); p.position.set(-2.46 + k * 0.41, y + 0.03, -1.8 + (k % 2) * 0.06); p.rotation.y = (k - 6) * 0.04 + (k % 3 - 1) * 0.12; g.add(p); plush.push(p); }
  }
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.12, 3.0, 0.55), wood, [sx * 2.76, 1.5, -1.8]);
  const lamp = new THREE.PointLight('#ffe2b8', 6, 9, 1.6); lamp.position.set(0, 3.4, 0.8); g.add(lamp);
  // The hero toy: one Romeo out front on a little stand, with a swing tag.
  add(g, new THREE.CylinderGeometry(0.32, 0.36, 0.9, 24), std('#7a4a2a', 0.5), [0, 0.45, 0.4]);
  const hero = makePlush(); hero.scale.multiplyScalar(1.5); hero.position.set(0, 0.9, 0.4); g.add(hero);
  const tag = add(g, new THREE.PlaneGeometry(0.2, 0.11), new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide, map: tex(256, 140, (c, w, h) => { c.fillStyle = '#fff7df'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c8261e'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#c8261e'; c.font = '900 64px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Romeo', w / 2, h / 2 + 4); }) }), [0.13, 1.0, 0.6], false);
  tag.rotation.set(0, 0, 0.1);
  return Object.assign(g, { plush, hero, tag });
}

/* -------------------------------------------------------------------- the fox --- */

const furMat = (colour, sheen) => once(`fur|${colour}`, () => new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.85, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color(sheen), normalMap: normalMap(256, (u, v) => noise(u * 40, v * 6, 3, 8), 1.5, [2, 2]), normalScale: new THREE.Vector2(0.35, 0.35) }));

/** Romeo: an urban red fox about 40 cm at the shoulder (or, plush, a toy one). Feet at y 0, facing +z. */
export function buildFox({ plush = false } = {}) {
  const g = new THREE.Group();
  const fur = plush ? furMat('#e58a45', '#ffd9b0') : furMat('#cf6428', '#ffb27a');
  const white = plush ? furMat('#fbf3e6', '#ffffff') : furMat('#f3eadc', '#ffffff');
  const dark = std('#2a1c15', 0.8), eye = std('#130c08', 0.15);
  const body = new THREE.Group(); body.position.set(0, 0.29, 0); g.add(body);
  add(body, new THREE.CapsuleGeometry(0.12, 0.32, 8, 18).rotateX(Math.PI / 2), fur).scale.set(0.95, 1.05, 1);
  add(body, new THREE.SphereGeometry(0.1, 16, 12), white, [0, -0.03, 0.18]).scale.set(0.95, 1.05, 0.75);
  add(body, new THREE.CapsuleGeometry(0.085, 0.2, 6, 12).rotateX(Math.PI / 2), white, [0, -0.06, 0.02]).scale.set(0.8, 0.6, 1);
  const neck = new THREE.Group(); neck.position.set(0, 0.06, 0.22); body.add(neck);
  add(neck, new THREE.CapsuleGeometry(0.075, 0.1, 6, 12), fur, [0, 0.05, 0.02]).rotation.x = 0.6;
  const head = new THREE.Group(); head.position.set(0, 0.13, 0.07); neck.add(head);
  add(head, new THREE.SphereGeometry(0.1, 22, 16), fur).scale.set(1.08, 0.92, 1);
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.05, 14, 10), white, [sx * 0.056, -0.045, 0.035]);
  add(head, new THREE.ConeGeometry(0.056, 0.16, 18).rotateX(Math.PI / 2), fur, [0, -0.012, 0.135]).scale.set(1, 0.78, 1);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.038, 0.075); head.add(jaw);
  add(jaw, new THREE.ConeGeometry(0.04, 0.13, 14).rotateX(Math.PI / 2), white, [0, -0.004, 0.058]).scale.set(1, 0.55, 1);
  add(head, new THREE.SphereGeometry(0.019, 12, 10), std('#0d0d0d', 0.25), [0, -0.004, 0.214]);
  const eyes = [-1, 1].map((sx) => { const e = add(head, new THREE.SphereGeometry(0.024, 16, 12), eye, [sx * 0.046, 0.026, 0.082]); e.scale.set(1, 1, 0.7); add(e, new THREE.SphereGeometry(0.008, 8, 8), std('#ffffff', 0.2), [sx * 0.004 + 0.004, 0.009, 0.019]); return e; });
  const ears = [-1, 1].map((sx) => {
    const ear = new THREE.Group(); ear.position.set(sx * 0.058, 0.065, -0.015); ear.rotation.z = -sx * 0.28; head.add(ear);
    add(ear, new THREE.ConeGeometry(0.045, 0.12, 14), fur, [0, 0.05, 0]).scale.set(1, 1, 0.45);
    add(ear, new THREE.ConeGeometry(0.03, 0.08, 10), dark, [0, 0.045, 0.012]).scale.set(1, 1, 0.2);
    add(ear, new THREE.ConeGeometry(0.02, 0.04, 10), dark, [0, 0.1, 0]).scale.set(1, 1, 0.5);
    return ear;
  });
  const legs = [[-0.068, 0.17], [0.068, 0.17], [-0.07, -0.15], [0.07, -0.15]].map(([x, z], k) => {
    const hip = new THREE.Group(); hip.position.set(x, -0.03, z); body.add(hip);
    add(hip, new THREE.CapsuleGeometry(k < 2 ? 0.038 : 0.05, 0.15, 6, 10), fur, [0, -0.095, 0]);
    add(hip, new THREE.CapsuleGeometry(0.031, 0.05, 6, 10), dark, [0, -0.215, 0.005]);
    add(hip, new THREE.SphereGeometry(0.036, 10, 8), dark, [0, -0.25, 0.02]).scale.set(1, 0.6, 1.3);
    return hip;
  });
  // The brush: five puffs getting fuller then tapering to a white tip, on a chain that can sway and curl.
  const tail = []; let parent = body, z = -0.2;
  [[0.05, fur], [0.064, fur], [0.076, fur], [0.084, fur], [0.086, fur], [0.08, fur], [0.066, white], [0.046, white]].forEach(([r, m], k) => { const s = new THREE.Group(); s.position.set(0, k ? 0 : 0.02, k ? -0.058 : z); s.rotation.x = k ? 0.06 : 0.55; parent.add(s); add(s, new THREE.SphereGeometry(r, 18, 14), m, [0, 0, -0.03]).scale.set(1, 1, 1.45); tail.push(s); parent = s; });
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const BODY_Y = 0.29;
  function rest() { body.position.set(0, BODY_Y, 0); body.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); jaw.rotation.set(0, 0, 0); legs.forEach((l) => l.rotation.set(0, 0, 0)); ears.forEach((e, k) => { e.rotation.x = 0; e.rotation.z = (k ? 1 : -1) * -0.28; }); tail.forEach((sg, k) => { sg.rotation.set(k ? 0.06 : 0.4, 0, 0); }); }
  /** Sitting, p 0..1: the front lifts, the back legs fold under. */
  function sit(p) { body.rotation.x = -0.55 * p; body.position.y = BODY_Y - 0.1 * p; body.position.z = -0.06 * p; legs[0].rotation.x = legs[1].rotation.x = 0.55 * p; legs[2].rotation.x = legs[3].rotation.x = -1.2 * p; neck.rotation.x = 0.35 * p; tail[0].rotation.x = 0.4 + 0.8 * p; }
  /** A trot, phase t, stride a: diagonal pairs together. */
  function trot(t, a = 0.5) { const s = Math.sin(t * 11); legs[0].rotation.x = legs[3].rotation.x = s * a; legs[1].rotation.x = legs[2].rotation.x = -s * a; body.position.y = BODY_Y + Math.abs(Math.cos(t * 11)) * 0.04; body.rotation.z = Math.sin(t * 11) * 0.04; body.rotation.x = Math.sin(t * 22) * 0.03; neck.rotation.x = 0.1 + Math.sin(t * 22 + 0.6) * 0.07; tail.forEach((sg, k) => { sg.rotation.y = Math.sin(t * 11 - k * 0.5) * 0.12; }); }
  function look(yaw = 0, pitch = 0) { head.rotation.y = yaw; head.rotation.x = pitch; }
  function chew(t) { jaw.rotation.x = 0.28 * Math.max(0, Math.sin(t * 13)); head.rotation.x += 0.04 * Math.sin(t * 13); }
  function swish(t, a = 1) { tail.forEach((s, k) => { s.rotation.y = Math.sin(t * 2.4 - k * 0.6) * 0.18 * a; }); }
  function prick(p) { ears.forEach((e, k) => { e.rotation.z = (k ? 1 : -1) * -0.28 * (1 - 0.6 * p); e.rotation.x = -0.25 * p; }); }
  rest();
  return Object.assign(g, { body, neck, head, jaw, ears, legs, tail, eyes, rest, sit, trot, look, chew, swish, prick });
}

/** The pest controller's carrier: a beige plastic box with a wire door and a handle; `slot` is where a fox sits inside. */
export function buildCarrier() {
  const g = new THREE.Group(), shell = std('#d8cdb4', 0.45), W = 0.62, H = 0.5, D = 0.85, th = 0.03;
  add(g, new THREE.BoxGeometry(W, th, D), shell, [0, th / 2, 0]);
  add(g, new THREE.BoxGeometry(W, th, D), shell, [0, H - th / 2, 0]);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(th, H, D), shell, [sx * (W / 2 - th / 2), H / 2, 0]);
  add(g, new THREE.BoxGeometry(W, H, th), shell, [0, H / 2, -D / 2 + th / 2]);
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) add(g, new THREE.BoxGeometry(0.01, 0.06, 0.32), std('#3a3a3a', 0.6), [sx * (W / 2 + 0.002), 0.18 + k * 0.1, -0.05]);
  add(g, new THREE.BoxGeometry(W, 0.06, 0.04), shell, [0, 0.03, D / 2 - 0.02]); add(g, new THREE.BoxGeometry(W, 0.06, 0.04), shell, [0, H - 0.03, D / 2 - 0.02]);
  const door = new THREE.Group(); door.position.set(-W / 2 + 0.03, H / 2, D / 2); g.add(door);
  const wire = std('#c9ced2', 0.3, 0.9);
  for (let k = 0; k < 8; k++) add(door, new THREE.CylinderGeometry(0.006, 0.006, H - 0.08, 5), wire, [0.03 + k * 0.075, 0, 0], false);
  for (const y of [-0.2, 0, 0.2]) add(door, new THREE.CylinderGeometry(0.006, 0.006, W - 0.06, 5).rotateZ(Math.PI / 2), wire, [(W - 0.06) / 2, y, 0], false);
  add(g, new THREE.TorusGeometry(0.12, 0.02, 6, 16, Math.PI), shell, [0, H, 0]);
  const slot = new THREE.Group(); slot.position.set(0, th, 0.0); g.add(slot);
  return Object.assign(g, { door, slot });
}

/** Props on the top floor: a lunchbox and sandwich, a flask, hard hats, a stack of plasterboard, a toolbox, a foil tray, and a sign. */
export function buildProps() {
  const g = new THREE.Group();
  const box = new THREE.Group(); g.add(box);
  add(box, new THREE.BoxGeometry(0.3, 0.1, 0.2), std('#2f7fd1', 0.4), [0, 0.05, 0]);
  const lid = add(box, new THREE.BoxGeometry(0.3, 0.03, 0.2), std('#2f7fd1', 0.4), [0, 0.2, -0.12]); lid.rotation.x = -1.2;
  const sandwich = new THREE.Group(); sandwich.position.set(0.28, 0, 0.05); g.add(sandwich);
  const tri = new THREE.Shape([new THREE.Vector2(-0.07, -0.06), new THREE.Vector2(0.07, -0.06), new THREE.Vector2(-0.07, 0.08)]);
  add(sandwich, new THREE.ExtrudeGeometry(tri, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#e8c98f', 0.9), [0, 0.0, 0]);
  add(sandwich, new THREE.ExtrudeGeometry(tri, { depth: 0.01, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#d9534f', 0.7), [0, 0.012, 0]);
  add(sandwich, new THREE.ExtrudeGeometry(tri, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#ecd09a', 0.9), [0, 0.022, 0]);
  add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.3, 16), std('#3d8a55', 0.35, 0.4), [-0.25, 0.15, -0.05]);
  // The other half of the sandwich, with a bite out of it, and a crisp packet.
  const bitten = new THREE.Shape(); bitten.moveTo(-0.07, -0.06); bitten.lineTo(0.07, -0.06); bitten.lineTo(0.0, 0.0); bitten.absarc(-0.03, 0.035, 0.04, -0.3, Math.PI * 0.9, false); bitten.lineTo(-0.07, -0.06);
  const half = new THREE.Group(); half.position.set(0.18, 0, 0.26); half.rotation.y = 0.9; g.add(half);
  add(half, new THREE.ExtrudeGeometry(bitten, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#e8c98f', 0.9), [0, 0.0, 0]);
  add(half, new THREE.ExtrudeGeometry(bitten, { depth: 0.01, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#6faa3c', 0.7), [0, 0.012, 0]);
  add(half, new THREE.ExtrudeGeometry(bitten, { depth: 0.012, bevelEnabled: false }).rotateX(-Math.PI / 2), std('#ecd09a', 0.9), [0, 0.022, 0]);
  const crisps = add(g, new THREE.BoxGeometry(0.13, 0.03, 0.18), new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2, map: tex(128, 180, (c, w, h) => { c.fillStyle = '#d8261a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(w / 2, h / 2, 40, 0, 7); c.fill(); c.fillStyle = '#d8261a'; c.font = '900 30px Arial'; c.textAlign = 'center'; c.fillText('CRISPS', w / 2, h / 2 + 10); }) }), [0.42, 0.015, -0.22]);
  crisps.rotation.y = -0.5;
  for (let k = 0; k < 9; k++) add(g, new THREE.SphereGeometry(0.008, 6, 4), std('#e8c98f', 0.9), [0.1 + (k % 3) * 0.07 + (k * 0.013) % 0.03, 0.006, 0.12 + Math.floor(k / 3) * 0.05], false);
  const pile = new THREE.Group(); g.add(pile);   // the plasterboard, its pallet and two hard hats on top
  const stack = add(pile, new THREE.BoxGeometry(1.25, 0.7, 2.5), std('#e9e6df', 0.8), [-0.9, 0.35, 0.4]);
  add(pile, new THREE.BoxGeometry(1.3, 0.1, 2.6), std('#9a7a52', 0.9), [-0.9, 0.05, 0.4]);
  // A hi-vis jacket thrown over the plasterboard.
  add(pile, new THREE.BoxGeometry(0.62, 0.035, 0.55), std('#e8f02a', 0.7), [-0.75, 0.72, 0.9]).rotation.y = 0.3;
  for (const dz of [-0.12, 0.08]) add(pile, new THREE.BoxGeometry(0.63, 0.037, 0.05), std('#d9dde0', 0.3, 0.6), [-0.75, 0.722, 0.9 + dz]).rotation.y = 0.3;
  for (const [x, z, col] of [[-1.35, -0.3, '#f6f6f2'], [-1.35, 0.7, '#f2c200']]) { add(pile, new THREE.SphereGeometry(0.15, 18, 10, 0, TAU, 0, Math.PI / 2), std(col, 0.35), [x, 0.71, z]); add(pile, new THREE.CylinderGeometry(0.19, 0.19, 0.015, 18), std(col, 0.35), [x, 0.71, z]); }
  add(g, new THREE.BoxGeometry(0.5, 0.25, 0.25), std('#c0392b', 0.4, 0.3), [1.0, 0.125, -0.7]);
  const tray = new THREE.Group(); tray.position.set(0.55, 0, 0.55); g.add(tray);
  add(tray, new THREE.BoxGeometry(0.28, 0.04, 0.2), std('#d7dbe0', 0.25, 0.9), [0, 0.02, 0]);
  for (let k = 0; k < 6; k++) add(tray, new THREE.SphereGeometry(0.025, 8, 6), std(['#e8c98f', '#a8552c', '#d9534f'][k % 3], 0.8), [-0.08 + (k % 3) * 0.08, 0.05, -0.04 + Math.floor(k / 3) * 0.08]);
  const sign = add(g, new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(512, 284, (c, w, h) => { c.fillStyle = '#c9a26b'; c.fillRect(0, 0, w, h); c.fillStyle = '#1b1b1b'; c.font = '900 120px "Marker Felt", "Comic Sans MS", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(w / 2, h / 2); c.rotate(-0.06); c.fillText('ROMEO', 0, 0); c.restore(); c.fillStyle = 'rgba(220,220,210,.8)'; c.fillRect(20, 10, 70, 22); c.fillRect(w - 90, h - 32, 70, 22); }) }), [0, 0, 0], false);
  return Object.assign(g, { lunchbox: box, sandwich, stack, pile, tray, sign });
}

/** The vet's room at the animal rescue centre: mint walls, a steel table, a cupboard and a poster of a paw. */
export function buildVet() {
  const g = new THREE.Group(); g.position.copy(VET);
  add(g, new THREE.BoxGeometry(10, 0.2, 10), std('#9fc3cf', 0.6), [0, -0.1, 0]);
  add(g, new THREE.BoxGeometry(10, 4, 0.3), std('#bfe3d2', 0.85), [0, 2, -2.4], false);
  add(g, new THREE.BoxGeometry(0.3, 4, 10), std('#a9d6c4', 0.85), [-3.6, 2, 0], false);
  add(g, new THREE.BoxGeometry(1.4, 0.06, 0.8), std('#d9dde0', 0.25, 0.8), [0, 0.92, 0]);
  for (const [x, z] of [[-0.62, -0.32], [0.62, -0.32], [-0.62, 0.32], [0.62, 0.32]]) add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), std('#b9bec2', 0.3, 0.8), [x, 0.45, z]);
  add(g, new THREE.BoxGeometry(1.2, 1.8, 0.5), std('#f2f2ee', 0.5), [1.9, 0.9, -2.0]);
  add(g, new THREE.BoxGeometry(1.1, 0.04, 0.02), std('#9aa3ab', 0.3, 0.8), [1.9, 1.2, -1.74]);
  add(g, new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(300, 360, (c, w, h) => { c.fillStyle = '#fff4e0'; c.fillRect(0, 0, w, h); c.fillStyle = '#e07a35'; c.beginPath(); c.ellipse(150, 210, 62, 54, 0, 0, 7); c.fill(); for (const [x, y] of [[82, 130], [128, 104], [176, 104], [222, 130]]) { c.beginPath(); c.ellipse(x, y, 24, 30, 0, 0, 7); c.fill(); } c.fillStyle = '#1f4e5f'; c.font = '900 40px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('ANIMAL RESCUE', 150, 320); }) }), [-1.2, 2.1, -2.24], false);
  const lamp = new THREE.PointLight('#fff1dc', 5, 8, 1.6); lamp.position.set(0, 3.2, 1.2); g.add(lamp);
  return g;
}
