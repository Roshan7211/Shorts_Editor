/*
 * The Thames at Bankside, as a toy: the Millennium Bridge running north across
 * the river towards St Paul's, the City behind it, trees and lamps along the
 * embankments, and a tour boat going by.
 *
 * The bridge runs along z, from its south end (z = SOUTH, nearest the camera
 * in most shots) to its north end; its deck's top is y = 0, its middle x = 0.
 * It is not to scale along its length (it would not fit the frame), but its
 * parts are the real ones: a thin aluminium deck, steel balustrades, cables
 * that run beside the deck rather than above it, Y-shaped arms on two piers,
 * and steel arms under the deck every few metres.
 *
 * The deck really bends: every part of it is moved sideways by `sway(z) * s`
 * each frame, where `sway` is the shape the spans move in (most in the middle
 * of each span, none over the piers) and `s` how far, in units, at this moment.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, rng } from './common3d.js';

export const SOUTH = 29, NORTH = -29, PIERS = [15, -10], WIDTH = 1.3, WATER = -3.0;
/** One unit is about 3m: the deck is 4m wide. */
export const METRE = WIDTH / 4;

/** How much of the sway a point of the deck at z takes: 0 over the piers and the banks, 1 in the middle of the main span. */
export function sway(z) {
  const supports = [SOUTH, PIERS[0], PIERS[1], NORTH];
  for (let k = 0; k < 3; k++) {
    const a = supports[k], b = supports[k + 1];
    if (z <= a && z >= b) return Math.sin((Math.PI * (a - z)) / (a - b)) * (k === 1 ? 1 : 0.7);
  }
  return 0;
}

/* ---------------------------------------------------------------- textures --- */

function noise(w, h, seed, draw) {
  const rand = rng(seed);
  return canvasTexture(w, h, (g) => draw(g, rand));
}

/** Ripples for the river, as a normal map: soft bumps, stretched across the current. */
function ripples() {
  const size = 256, height = new Float32Array(size * size), rand = rng(9);
  for (let k = 0; k < 90; k++) {
    const cx = rand() * size, cy = rand() * size, r = 6 + rand() * 22, a = (rand() - 0.5) * 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = Math.min(Math.abs(x - cx), size - Math.abs(x - cx)), dy = Math.min(Math.abs(y - cy), size - Math.abs(y - cy)) * 2.2;
      height[y * size + x] += a * Math.exp(-(dx * dx + dy * dy) / (r * r));
    }
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const h = (xx, yy) => height[((yy + size) % size) * size + ((xx + size) % size)];
    const nx = (h(x - 1, y) - h(x + 1, y)) * 1.4, ny = (h(x, y - 1) - h(x, y + 1)) * 1.4;
    const len = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    img.data[k] = ((nx / len) * 0.5 + 0.5) * 255;
    img.data[k + 1] = ((ny / len) * 0.5 + 0.5) * 255;
    img.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255;
    img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Portland stone: pale, with a little dirt in it. */
const stone = (tone = '#e9e3d6', seed = 3) => {
  const tex = noise(256, 256, seed, (g, rand) => {
    g.fillStyle = tone;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '90,80,60'},${rand() * 0.06})`; g.fillRect(rand() * 256, rand() * 256, 1 + rand() * 3, 1 + rand() * 3); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
};

/** Rows of windows on an office block: `lit` is how many are bright. */
function windows(base, glass, seed) {
  const tex = noise(128, 256, seed, (g, rand) => {
    g.fillStyle = base;
    g.fillRect(0, 0, 128, 256);
    for (let y = 6; y < 256; y += 16) for (let x = 6; x < 128; x += 14) {
      g.fillStyle = rand() < 0.15 ? '#fff3cf' : glass;
      g.fillRect(x, y, 9, 10);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* ------------------------------------------------------------------ bridge --- */

/** Geometry along the bridge that bends with it: kept with each vertex's share of the sway. */
class Bending {
  constructor() { this.parts = []; }
  add(geometry) {
    const pos = geometry.attributes.position;
    const base = new Float32Array(pos.count), share = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) { base[i] = pos.getX(i); share[i] = sway(pos.getZ(i)); }
    this.parts.push({ pos, base, share });
    return geometry;
  }
  /** Moves every part to a sway of `s` units. */
  set(s) {
    for (const { pos, base, share } of this.parts) {
      for (let i = 0; i < pos.count; i++) pos.array[i * 3] = base[i] + share[i] * s;
      pos.needsUpdate = true;
    }
  }
}

/** A bar from a to b (points [x, y, z]), as a cylinder cut into `rings` along its length so it can bend. */
function bar(a, b, radius, rings = 2, sides = 10) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), len = from.distanceTo(to);
  const g = new THREE.CylinderGeometry(radius, radius, len, sides, rings);
  g.translate(0, len / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize()));
  g.translate(from.x, from.y, from.z);
  return g;
}

export function buildBridge() {
  const bridge = new THREE.Group(), bending = new Bending();
  const length = SOUTH - NORTH, rings = 240;
  const mesh = (geometry, material, shadows = true) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = shadows;
    m.receiveShadow = true;
    bridge.add(m);
    return m;
  };
  const plates = canvasTexture(64, 512, (g, w, h) => {
    g.fillStyle = '#c6cbd2';
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(70,80,95,.5)'; g.fillRect(0, y, w, 2); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y + 2, w, 1); }
  });
  plates.wrapS = plates.wrapT = THREE.RepeatWrapping;
  plates.repeat.set(1, 30);
  plates.anisotropy = 8;
  const MAT = {
    deck: new THREE.MeshStandardMaterial({ map: plates, metalness: 0.5, roughness: 0.42 }),
    edge: new THREE.MeshStandardMaterial({ color: '#d9dde3', metalness: 0.55, roughness: 0.35 }),
    rail: new THREE.MeshStandardMaterial({ color: '#eef1f5', metalness: 1, roughness: 0.22 }),
    cable: new THREE.MeshStandardMaterial({ color: '#757d88', metalness: 0.85, roughness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: '#b8bec7', metalness: 0.6, roughness: 0.38 }),
    pier: stone('#c2b8a8', 17),
  };
  Object.assign(bridge.userData, { MAT });

  // The deck: aluminium plates on a shallow box, its edges faced in brighter metal.
  mesh(bending.add(new THREE.BoxGeometry(WIDTH, 0.1, length, 1, 1, rings).translate(0, -0.05, (SOUTH + NORTH) / 2)), MAT.deck);
  for (const side of [-1, 1]) mesh(bending.add(new THREE.BoxGeometry(0.06, 0.2, length, 1, 1, rings).translate(side * (WIDTH / 2 + 0.03), -0.06, (SOUTH + NORTH) / 2)), MAT.edge);

  // The balustrades: a round handrail on posts, and five bars below it.
  const rails = [];
  for (const side of [-1, 1]) {
    const x = side * (WIDTH / 2 - 0.02);
    rails.push(bar([x, 0.36, SOUTH], [x, 0.36, NORTH], 0.022, rings, 10));
    for (let k = 0; k < 5; k++) rails.push(bar([x, 0.05 + k * 0.06, SOUTH], [x, 0.05 + k * 0.06, NORTH], 0.007, rings, 6));
    for (let z = NORTH; z <= SOUTH; z += 0.9) rails.push(new THREE.BoxGeometry(0.02, 0.36, 0.035).translate(x, 0.18, z));
  }
  mesh(bending.add(mergeGeometries(rails)), MAT.rail);

  // The cables: four a side, just outside the deck, low over the piers and dipping a little across each span.
  const cables = [];
  const sag = (z) => {
    const supports = [SOUTH, PIERS[0], PIERS[1], NORTH];
    for (let k = 0; k < 3; k++) {
      const a = supports[k], b = supports[k + 1];
      if (z <= a && z >= b) return k === 0 || k === 2 ? (z - b) * (a - z) / ((a - b) ** 2) * -0.5 : (z - b) * (a - z) / ((a - b) ** 2) * -1.1;
    }
    return 0;
  };
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) {
    const pts = [];
    for (let z = SOUTH; z >= NORTH - 1e-6; z -= length / 120) pts.push(new THREE.Vector3(side * (WIDTH / 2 + 0.2 + (k % 2) * 0.07), -0.05 + sag(z) + (k > 1 ? -0.07 : 0), z));
    cables.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 240, 0.028, 8));
  }
  mesh(bending.add(mergeGeometries(cables)), MAT.cable);

  // The arms that carry the deck from the cables, every 8m or so.
  const arms = [];
  for (let z = NORTH + 1.4; z < SOUTH - 1; z += 2.6) {
    const y = -0.05 + sag(z);
    arms.push(bar([-(WIDTH / 2 + 0.24), y - 0.03, z], [0, -0.22, z], 0.03, 1, 8), bar([0, -0.22, z], [WIDTH / 2 + 0.24, y - 0.03, z], 0.03, 1, 8));
  }
  mesh(bending.add(mergeGeometries(arms)), MAT.steel);

  // The piers: concrete in the river, and on each a Y of steel holding the cables out to either side.
  for (const z of PIERS) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, -WATER - 0.9, 32), MAT.pier);
    pier.scale.z = 1.9;
    pier.position.set(0, (WATER - 0.9) / 2 - 0.0, z);
    pier.castShadow = pier.receiveShadow = true;
    bridge.add(pier);
    const ys = [bar([0, -1.0, z], [0, -0.6, z], 0.13, 1, 16)];
    for (const side of [-1, 1]) ys.push(bar([0, -0.65, z], [side * (WIDTH / 2 + 0.24), -0.02, z], 0.1, 1, 16));
    mesh(mergeGeometries(ys), MAT.steel);
  }
  // `follow` adds geometry of someone else's (bunting, say) that is to bend with the deck.
  return Object.assign(bridge, { bend: (s) => bending.set(s), follow: (geometry) => bending.add(geometry) });
}

/* ------------------------------------------------------------- St Paul's --- */

/** The cathedral as a toy: the nave and transepts in Portland stone, the drum and its columns, the dome, the lantern. */
function stPauls() {
  const church = new THREE.Group();
  const white = stone('#ebe5d8', 21), lead = new THREE.MeshStandardMaterial({ color: '#8d99a6', metalness: 0.35, roughness: 0.5 });
  const gold = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.25 });
  const put = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; church.add(o); return o; };
  put(new THREE.BoxGeometry(58, 9, 14), white, 0, 4.5, 0);
  put(new THREE.BoxGeometry(56, 6, 11), white, 0, 12, 0);
  put(new THREE.BoxGeometry(16, 13, 30), white, 0, 6.5, 0);
  // The south transept's front: a pediment, and a half-round porch of columns.
  const pediment = new THREE.Shape([new THREE.Vector2(-8, 0), new THREE.Vector2(8, 0), new THREE.Vector2(0, 3.2)]);
  put(new THREE.ExtrudeGeometry(pediment, { depth: 0.8, bevelEnabled: false }), white, 0, 13, 15);
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI * (k / 8);
    put(new THREE.CylinderGeometry(0.42, 0.45, 8, 16), white, Math.cos(a) * 4.2, 4, 15 + Math.sin(a) * 3);
  }
  put(new THREE.CylinderGeometry(4.6, 4.6, 0.8, 32, 1, false, 0, Math.PI), white, 0, 8.4, 15);
  // The two west towers.
  for (const z of [-5, 5]) {
    put(new THREE.BoxGeometry(5, 18, 5), white, -27, 9, z);
    put(new THREE.CylinderGeometry(2, 2.4, 5, 16), white, -27, 20.5, z);
    put(new THREE.SphereGeometry(2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.6, 1), lead, -27, 23, z);
    put(new THREE.SphereGeometry(0.4, 12, 8), gold, -27, 26.6, z);
  }
  // The drum: a ring of columns round a stone core, then a plain upper drum.
  put(new THREE.CylinderGeometry(9, 9.3, 2, 48), white, 0, 16, 0);
  put(new THREE.CylinderGeometry(7.6, 7.6, 6, 48), white, 0, 20, 0);
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    put(new THREE.CylinderGeometry(0.32, 0.34, 6, 10), white, Math.cos(a) * 8.6, 20, Math.sin(a) * 8.6);
  }
  put(new THREE.CylinderGeometry(9.1, 9.1, 0.8, 48), white, 0, 23.4, 0);
  put(new THREE.CylinderGeometry(7.2, 7.4, 3.2, 48), white, 0, 25.4, 0);
  // The dome: lead, with ribs, taller than a half sphere.
  const ribs = canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = '#8d99a6';
    g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(40,50,60,.45)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 3, 0, 2, h); }
  });
  ribs.wrapS = THREE.RepeatWrapping;
  put(new THREE.SphereGeometry(7.2, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.3, 1), new THREE.MeshStandardMaterial({ map: ribs, metalness: 0.35, roughness: 0.5 }), 0, 27, 0);
  // The lantern, its little dome, the golden ball and cross.
  put(new THREE.CylinderGeometry(1.3, 1.5, 4, 16), white, 0, 38.5, 0);
  put(new THREE.SphereGeometry(1.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.4, 1), lead, 0, 40.5, 0);
  put(new THREE.CylinderGeometry(0.15, 0.3, 1.6, 8), gold, 0, 42.6, 0);
  put(new THREE.SphereGeometry(0.55, 16, 10), gold, 0, 43.6, 0);
  put(new THREE.BoxGeometry(0.14, 1.4, 0.14), gold, 0, 44.8, 0);
  put(new THREE.BoxGeometry(0.8, 0.14, 0.14), gold, 0, 44.9, 0);
  return church;
}

/* -------------------------------------------------------------- the City --- */

function city() {
  const group = new THREE.Group(), rand = rng(1666);
  const SKINS = [['#d9cdb8', '#5f7385'], ['#c4c9cf', '#3e5466'], ['#e2d7c4', '#6b7b8a'], ['#a9b6c2', '#2e4357'], ['#cdb9a0', '#56687a']].map(([b, g], k) => windows(b, g, 40 + k));
  const blocks = [];
  for (let k = 0; k < 120; k++) {
    const x = (rand() - 0.5) * 300, z = -78 - rand() * 150;
    // Keep the view of the dome clear: nothing tall between the bridge and St Paul's.
    if (Math.abs(x) < 40 && z > -150) continue;
    const w = 6 + rand() * 12, d = 6 + rand() * 12, h = 6 + rand() * (Math.abs(x) > 60 ? 34 : 16);
    blocks.push({ x, z, w, d, h, skin: Math.floor(rand() * SKINS.length) });
  }
  // The low buildings either side of the cathedral, as on the riverside.
  for (let x = -120; x < 120; x += 9 + rand() * 5) {
    if (Math.abs(x) < 34) continue;
    blocks.push({ x, z: -50 - rand() * 18, w: 8, d: 10, h: 5 + rand() * 7, skin: Math.floor(rand() * SKINS.length) });
  }
  for (const b of blocks) {
    const tex = SKINS[b.skin].clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, b.w / 8), Math.max(1, b.h / 10));
    const m = new THREE.Mesh(new THREE.BoxGeometry(b.w, b.h, b.d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }));
    m.position.set(b.x, b.h / 2, b.z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
  }
  // Two towers anyone would know: the Gherkin, and the Walkie-Talkie that widens as it rises.
  const glassy = new THREE.MeshPhysicalMaterial({ map: canvasTexture(256, 512, (g, w, h) => {
    g.fillStyle = '#4b6f8f';
    g.fillRect(0, 0, w, h);
    for (let k = -h; k < w + h; k += 22) { g.strokeStyle = 'rgba(20,35,55,.9)'; g.lineWidth = 9; g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h * 0.45, h); g.stroke(); g.strokeStyle = 'rgba(190,220,240,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(k + 9, 0); g.lineTo(k + 9 + h * 0.45, h); g.stroke(); }
  }), metalness: 0.4, roughness: 0.18, clearcoat: 1 });
  const profile = [];
  for (let k = 0; k <= 24; k++) { const u = k / 24; profile.push(new THREE.Vector2(Math.max(0.01, 9 * Math.sin(Math.PI * (0.18 + 0.82 * u)) * (1 - 0.15 * u)), u * 58)); }
  const gherkin = new THREE.Mesh(new THREE.LatheGeometry(profile, 48), glassy);
  gherkin.position.set(78, 0, -170);
  const talkie = new THREE.Mesh(new THREE.BoxGeometry(16, 50, 14, 1, 10, 1), new THREE.MeshPhysicalMaterial({ map: windows('#9fb7c9', '#2b4a63', 77), metalness: 0.3, roughness: 0.2, clearcoat: 1 }));
  const pos = talkie.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = (pos.getY(i) + 25) / 50; pos.setX(i, pos.getX(i) * (0.8 + 0.4 * u * u)); }
  talkie.geometry.computeVertexNormals();
  talkie.position.set(108, 25, -150);
  for (const m of [gherkin, talkie]) { m.castShadow = true; group.add(m); }
  return group;
}

/* ------------------------------------------------------------- the river --- */

/** Everything but the bridge. Returns {world, flow(t)}: the river's ripples and the boat move with t. */
export function buildLondon() {
  const world = new THREE.Group();
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; world.add(m); return m; };

  const normals = ripples();
  normals.repeat.set(26, 18);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(600, SOUTH - NORTH + 6).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#3d6876', roughness: 0.12, metalness: 0.1, normalMap: normals, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.6, envMapIntensity: 1.1 }));
  river.receiveShadow = true;
  river.position.set(0, WATER, (SOUTH + NORTH) / 2);
  world.add(river);

  // The banks: stone walls to the water, a promenade of paving, a road, and the land.
  const wall = stone('#b8ab96', 5), paving = stone('#cfc7b8', 6), grass = new THREE.MeshStandardMaterial({ color: '#7fa25b', roughness: 0.95 });
  for (const [z, dir] of [[NORTH - 3, -1], [SOUTH + 3, 1]]) {
    add(new THREE.Mesh(new THREE.BoxGeometry(600, -WATER + 0.4, 1), wall), 0, WATER / 2 - 0.2, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(600, 0.4, 14), paving), 0, -0.4, z + dir * 7.5);
    add(new THREE.Mesh(new THREE.BoxGeometry(600, 0.4, 240), grass), 0, -0.55, z + dir * 134);
    // A parapet along the top of the wall, broken where the bridge comes in.
    for (const side of [-1, 1]) add(new THREE.Mesh(new RoundedBoxGeometry(296, 0.7, 0.5, 2, 0.08), wall), side * (150 + WIDTH), 0.15, z + dir * 0.2);
  }
  // The bridge's landings, so the deck meets the bank.
  for (const [z, dir] of [[NORTH, -1], [SOUTH, 1]]) add(new THREE.Mesh(new THREE.BoxGeometry(WIDTH + 0.6, 0.6, 6), paving), 0, -0.3, z + dir * 3);

  // Plane trees along both embankments, as clumps of green, and Victorian lamp posts between them.
  const rand = rng(1858);
  const leaves = new THREE.MeshStandardMaterial({ color: '#5f8f45', roughness: 0.9 }), dark = new THREE.MeshStandardMaterial({ color: '#46713a', roughness: 0.9 });
  const trunk = new THREE.MeshStandardMaterial({ color: '#6b5640', roughness: 0.9 }), iron = new THREE.MeshStandardMaterial({ color: '#23302a', metalness: 0.5, roughness: 0.5 });
  for (const [z, dir] of [[NORTH - 9, -1], [SOUTH + 9, 1]]) {
    for (let x = -120; x <= 120; x += 6.5) {
      if (Math.abs(x) < 5) continue;
      const tx = x + (rand() - 0.5) * 2, tz = z + dir * (rand() * 2), s = 1.6 + rand() * 1.1;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 3.2 * s, 8), trunk), tx, 1.6 * s - 0.4, tz);
      for (let k = 0; k < 4; k++) add(new THREE.Mesh(new THREE.IcosahedronGeometry((1.1 + rand() * 0.7) * s, 1), k % 2 ? leaves : dark), tx + (rand() - 0.5) * 1.6 * s, (3.4 + rand() * 1.4) * s, tz + (rand() - 0.5) * 1.4 * s);
    }
    for (let x = -60; x <= 60; x += 6.5) {
      if (Math.abs(x) < 3) continue;
      add(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 2.6, 10), iron), x + 3.2, 1.0, z + dir * 5.3);
      add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffe9b0', emissiveIntensity: 0.4 })), x + 3.2, 2.4, z + dir * 5.3);
    }
  }
  const church = stPauls();
  church.position.set(0, -0.4, -110);
  world.add(church, city());

  // A tour boat going downstream, under the bridge.
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(new RoundedBoxGeometry(9, 1.1, 2.6, 4, 0.45), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.5 }));
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.05, 0.18, 2.65), new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.5 }));
  stripe.position.y = 0.1;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(6, 0.9, 2.2, 3, 0.2), new THREE.MeshPhysicalMaterial({ color: '#2d4f66', roughness: 0.1, metalness: 0.3, clearcoat: 1 }));
  cabin.position.set(-0.6, 0.95, 0);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(6.3, 0.14, 2.4, 2, 0.06), new THREE.MeshStandardMaterial({ color: '#f4f4f0' }));
  roof.position.set(-0.6, 1.45, 0);
  for (const m of [hull, stripe, cabin, roof]) { m.castShadow = true; boat.add(m); }
  boat.position.set(0, WATER + 0.35, 6);
  world.add(boat);

  // Clouds, far off: soft white puffs drawn once.
  const puff = canvasTexture(256, 128, (g, w, h) => {
    for (let k = 0; k < 9; k++) {
      const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI));
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, 'rgba(255,255,255,.95)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }
  });
  const clouds = [];
  for (let k = 0; k < 9; k++) {
    const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
    const s = 50 + rand() * 50;
    c.scale.set(s, s / 2, 1);
    clouds.push({ c, x: (rand() - 0.5) * 420, y: 70 + rand() * 60, z: -260 - rand() * 60 });
    world.add(c);
  }

  const flow = (t) => {
    normals.offset.set(t * 0.012, t * 0.02);
    boat.position.x = 40 - t * 1.6;
    clouds.forEach(({ c, x, y, z }) => c.position.set(x + t * 0.6, y, z));
  };
  return { world, flow, boat, clouds: clouds.map(({ c }) => c) };
}
