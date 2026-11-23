/*
 * The place and the build of "Bodge builds a road sweeper" (Watch It Change #3).
 *
 * Built to what the scissor lift taught (2 Nov 2026): a PLAIN background of big, muted shapes (a dark grey drive, a
 * strip of lawn, a weathered fence, one autumn tree, an overcast sky), so the only bright things are Bodge, the
 * leaves and the machine; and a machine nobody has seen: the original push broom stays at the front to the end, and
 * every other part is a home-made, everyday thing (two more brooms taped on, a pallet, a vacuum cleaner, a dustbin,
 * a drill, a watering can and a sprinkler pipe, pram wheels, a lawnmower engine, a deckchair, a greenhouse, a bin lid
 * to steer with, a traffic cone for a beacon). No brands anywhere.
 *
 * Units: Bodge is about 0.62 tall. The drive runs along x, flat until x 0.6, then rises gently to 0.18 at x 1.8 (the
 * slope the cart rolls back down); the fence is at z -1.0; the camera looks in from +z.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, once, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { clamp, rng } from './common3d.js';

export const FENCE = -1.0, PATH = 0.45;
const RISE = [0.6, 1.8], TOP = 0.18;
/** The ground's height at x (the drive and the lawn rise together). */
export function ground(x) { const p = clamp((x - RISE[0]) / (RISE[1] - RISE[0])); return TOP * (0.5 - 0.5 * Math.cos(Math.PI * p)); }
/** The slope's angle at x, for tilting what stands on it. */
export function slope(x) { const p = (x - RISE[0]) / (RISE[1] - RISE[0]); return p <= 0 || p >= 1 ? 0 : Math.atan(TOP * 0.5 * Math.PI * Math.sin(Math.PI * p) / (RISE[1] - RISE[0])); }

const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
export const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
const show = (o, p) => { o.visible = p > 0.001; o.scale.setScalar(springIn(clamp(p))); };
/** A box from a to b (for rails, pipes, legs). */
function bar(parent, a, b, thick, material, round = false) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const geo = round ? new THREE.CylinderGeometry(thick / 2, thick / 2, d.length(), 10) : new THREE.BoxGeometry(thick, d.length(), thick);
  const m = add(parent, geo, material, A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
/** A plane along x and z whose height follows the ground. */
function groundPlane(x0, x1, z0, z1, material, lift = 0) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) * 12), 1).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) { const x = pos.getX(k) + (x0 + x1) / 2; pos.setY(k, ground(x) + lift); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material); m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ garden --- */

export function buildGarden() {
  const g = new THREE.Group();
  const grass = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const n = noise(u, v, 5, 10); const m = noise(u * 3, v * 3, 3, 4); return [86 * (0.85 + n * 0.25), 118 * (0.88 + n * 0.2) * (0.95 + m * 0.08), 66 * (0.85 + n * 0.25)]; }), { repeat: [16, 6] });
  const lawn = new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 });
  g.add(groundPlane(-6, 7, FENCE, -PATH, lawn, -0.002));
  g.add(groundPlane(-6, 7, PATH, 6, lawn, -0.002));
  // The drive: big dark grey slabs, so Bodge's orange and the leaves stand out on it.
  const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 2) % 1 < 0.025 || (v * 2) % 1 < 0.025; const s = e ? 0.62 : 0.92 + noise(u, v, 4, 10) * 0.12; return [92 * s, 96 * s, 102 * s]; }), { repeat: [13, 1] });
  g.add(groundPlane(-6, 7, -PATH, PATH, new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.9 }), 0.004));
  // Pale kerb stones along both edges.
  for (const z of [-PATH, PATH]) g.add(groundPlane(-6, 7, z - 0.03, z + 0.03, matte('#a8a8a2', 0.85), 0.012));
  // The fence: weathered boards on posts and rails, following the ground.
  const boardTex = tex(64, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const gr = 0.9 + 0.1 * Math.sin((u * 5 + noise(u * 1.5, v * 3, 2, 3) * 1.5) * 7); const s = gr * (0.95 + noise(u, v * 0.3, 2, 4) * 0.05); return [150 * s, 134 * s, 112 * s]; }));
  const boardM = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.9 });
  const boardGeo = new THREE.BoxGeometry(0.13, 0.8, 0.02);
  const boards = new THREE.InstancedMesh(boardGeo, boardM, 100);
  const M = new THREE.Matrix4();
  for (let k = 0; k < 100; k++) { const x = -6 + k * 0.132; M.makeTranslation(x, ground(x) + 0.4, FENCE); boards.setMatrixAt(k, M); }
  boards.castShadow = boards.receiveShadow = true; g.add(boards);
  for (let x = -6; x < 7; x += 1.6) add(g, new THREE.BoxGeometry(0.08, 0.86, 0.08), matte('#7e6e5c', 0.9), [x, ground(x) + 0.43, FENCE - 0.05]);
  // One big autumn tree behind the fence, its crown over the drive: yellow and red, not orange, so Bodge reads apart.
  const tree = group(g, [0.25, 0, FENCE - 0.55]);
  add(tree, new THREE.CylinderGeometry(0.07, 0.11, 1.9, 12), matte('#4e3a2c', 0.95), [0, 0.95, 0]);
  bar(tree, [0, 1.3, 0], [0.35, 1.75, 0.3], 0.07, matte('#4e3a2c', 0.95), true);
  bar(tree, [0, 1.4, 0], [-0.4, 1.8, 0.15], 0.06, matte('#4e3a2c', 0.95), true);
  const rand = rng(31);
  // Muted autumn colours: the first tree's saturated red balls fought Bodge for attention.
  const crown = ['#c9a043', '#b88a35', '#a95a3c', '#c4a856', '#94503a', '#8a6a34'];
  for (let k = 0; k < 48; k++) {
    const a = rand() * Math.PI * 2, r = rand() * 0.75;
    add(tree, new THREE.SphereGeometry(0.15 + rand() * 0.1, 16, 12), matte(crown[k % crown.length], 0.9), [Math.cos(a) * r, 1.85 + rand() * 0.65, Math.sin(a) * r * 0.7 + 0.15]);
  }
  // Far off, past the fence: a soft row of other gardens' trees and a roofline, misted by the fog.
  // Each a few soft round clumps, not one faceted blob.
  for (let k = 0; k < 9; k++) { const x = -5 + k * 1.4, y = 0.9 + rand() * 0.3, z = -3.6 - rand() * 0.5, c = ['#6e7f58', '#7a8a62', '#8a7a4a'][k % 3]; add(g, new THREE.CylinderGeometry(0.06, 0.09, y, 8), matte('#5a4a3a', 0.95), [x, y / 2, z]); for (let j = 0; j < 5; j++) add(g, new THREE.SphereGeometry(0.32 + rand() * 0.2, 20, 14), matte(c, 0.9), [x + (rand() - 0.5) * 0.7, y + (rand() - 0.2) * 0.5, z + (rand() - 0.5) * 0.4]); }
  for (let k = 0; k < 4; k++) { const x = -4.5 + k * 3.2; add(g, new THREE.BoxGeometry(1.8, 1.2, 1), matte('#9a8a7c', 0.9), [x, 0.6, -5.2]); add(g, new THREE.CylinderGeometry(0.01, 1.2, 0.5, 4, 1).rotateY(Math.PI / 4).scale(1.1, 1, 0.65), matte('#5a5a60', 0.9), [x, 1.45, -5.2]); }
  g.traverse((o) => { if (o.isMesh && !o.receiveShadow) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** A garden gnome: red hat, white beard, blue coat. Feet at y 0, facing +z. */
export function buildGnome() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.035, 0.045, 0.07, 14), paint('#2a5aa8', { rough: 0.35, coat: 0.8 }), [0, 0.035, 0]);
  add(g, new THREE.SphereGeometry(0.03, 14, 10), paint('#f2c8a0', { rough: 0.4, coat: 0.6 }), [0, 0.095, 0]);
  add(g, new THREE.ConeGeometry(0.028, 0.035, 12).rotateX(Math.PI), paint('#ffffff', { rough: 0.5 }), [0, 0.072, 0.018]);
  add(g, new THREE.ConeGeometry(0.034, 0.08, 14), paint('#d8302a', { rough: 0.35, coat: 0.8 }), [0, 0.15, 0]);
  add(g, new THREE.SphereGeometry(0.008, 8, 6), paint('#e86a5a', { rough: 0.4 }), [0, 0.095, 0.03]);
  shadowAll(g);
  return g;
}

/* ------------------------------------------------------------------ leaves --- */

/** A leaf: an oval with a point, a little cupped. */
function leafGeometry(size = 0.05) {
  const s = new THREE.Shape();
  s.moveTo(0, -size * 0.55);
  s.bezierCurveTo(size * 0.45, -size * 0.3, size * 0.4, size * 0.3, 0, size * 0.6);
  s.bezierCurveTo(-size * 0.4, size * 0.3, -size * 0.45, -size * 0.3, 0, -size * 0.55);
  const geo = new THREE.ShapeGeometry(s, 6).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let k = 0; k < pos.count; k++) pos.setY(k, (pos.getX(k) / size) ** 2 * size * 0.25);
  geo.computeVertexNormals();
  return geo;
}
const LEAF_COLOURS = ['#f0c030', '#e8b020', '#d8402a', '#f2d050', '#b8342a', '#e8a828'].map((c) => new THREE.Color(c));
const leafMaterial = () => new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide });

/**
 * The leaves on the drive: placed along it, each with a spot, a turn and a colour. `layout(sweptTo, back)`: leaves
 * before x `sweptTo` are gone (swept), except those `back` (0..1) brings back around `around` (the bin emptied).
 */
export function buildPathLeaves(n = 420) {
  const geo = leafGeometry(0.055), mesh = new THREE.InstancedMesh(geo, leafMaterial(), n);
  const rand = rng(77), spots = [];
  for (let k = 0; k < n; k++) {
    // Thickest on the lower drive, where the sweeping starts.
    const x = k < n * 0.7 ? -2.6 + rand() * 3.4 : 0.8 + rand() * 3.6;
    const z = (rand() - 0.5) * (2 * PATH - 0.04);
    spots.push({ x, z, r: rand() * Math.PI * 2, tilt: (rand() - 0.5) * 0.4, s: 0.75 + rand() * 0.6, d: rand() });
    mesh.setColorAt(k, LEAF_COLOURS[k % LEAF_COLOURS.length]);
  }
  mesh.receiveShadow = true; mesh.castShadow = false;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 0);
  return Object.assign(mesh, {
    spots,
    layout(sweptFrom, sweptTo, back = 0, around = 0, spread = 1.2) {
      spots.forEach((o, k) => {
        let x = o.x, y = 0, vis = !(x > sweptFrom && x < sweptTo);
        if (back > 0 && Math.abs(x - around) < spread) {
          // Out of the upturned bin: each leaf flies out in turn and lands back on the drive.
          const q = clamp(back * 1.6 - o.d * 0.6);
          if (q > 0) { vis = true; y = Math.sin(Math.PI * q) * 0.35 * (1 - o.d * 0.5); x = around + (o.x - around) * q; }
          else vis = false;
        }
        if (!vis) { M.makeScale(0, 0, 0); mesh.setMatrixAt(k, M); return; }
        P.set(x, ground(x) + 0.008 + y + (k % 3) * 0.002, o.z);
        E.set(o.tilt + slope(x) * 0, o.r, slope(x)); Q.setFromEuler(E);
        S.setScalar(o.s);
        M.compose(P, Q, S); mesh.setMatrixAt(k, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/** A heap of leaves, pushed in front of the broom: `amount` 0..1 grows it. Centred at its foot, front at +x. */
export function buildPile(n = 160) {
  const mesh = new THREE.InstancedMesh(leafGeometry(0.06), leafMaterial(), n);
  const rand = rng(91), spots = [];
  for (let k = 0; k < n; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand());
    spots.push({ a, r, h: rand(), rot: rand() * 6, tilt: (rand() - 0.5) * 1.6, s: 0.8 + rand() * 0.5 });
    mesh.setColorAt(k, LEAF_COLOURS[(k * 7) % LEAF_COLOURS.length]);
  }
  mesh.castShadow = true; mesh.receiveShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  return Object.assign(mesh, {
    amount(p, width = 0.85) {
      mesh.visible = p > 0.01;
      const R = 0.08 + 0.17 * Math.sqrt(p), H = 0.03 + 0.2 * p;
      spots.forEach((o, k) => {
        if (k / n > p * 1.1 + 0.05) { M.makeScale(0, 0, 0); mesh.setMatrixAt(k, M); return; }
        // A long low ridge along the broom, highest in the middle.
        const along = Math.cos(o.a) * o.r, across = Math.sin(o.a) * o.r;
        const hgt = H * (1 - o.r * o.r) * (0.4 + 0.6 * o.h);
        P.set(across * R, hgt, along * width / 2);
        E.set(o.tilt, o.rot, o.tilt * 0.5); Q.setFromEuler(E); S.setScalar(o.s);
        M.compose(P, Q, S); mesh.setMatrixAt(k, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/** Leaves in the air: falling from the tree, flicked up into the nozzle. Driven by the scene: `put(k, pos, spin)`. */
export function buildFlyingLeaves(n = 60) {
  const mesh = new THREE.InstancedMesh(leafGeometry(0.055), leafMaterial(), n);
  for (let k = 0; k < n; k++) mesh.setColorAt(k, LEAF_COLOURS[(k * 5) % LEAF_COLOURS.length]);
  mesh.castShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1);
  return Object.assign(mesh, {
    n,
    clear() { M.makeScale(0, 0, 0); for (let k = 0; k < n; k++) mesh.setMatrixAt(k, M); mesh.instanceMatrix.needsUpdate = true; },
    put(k, pos, spin, scale = 1) { E.set(spin * 1.3, spin, spin * 0.7); Q.setFromEuler(E); S.setScalar(scale); M.compose(pos, Q, S); mesh.setMatrixAt(k, M); mesh.instanceMatrix.needsUpdate = true; },
  });
}

/* --------------------------------------------------------------- the broom --- */

/**
 * The push broom, the original object: a wooden head with stiff bristles and a long handle. Origin at the floor under
 * the head's middle; it sweeps towards +x, the head lies along z. `widen(p)` slides two more heads out either side and
 * tapes them on; `spin(a)` turns the heads (as a roller brush, from line 6); `handle(p)` stands the handle up (0 in
 * the hand, 1 upright, taped to the bin as a mast).
 */
export function buildBroom() {
  const g = new THREE.Group();
  const beech = wood('#c08a52', { repeat: [1, 1], coat: 0.5, seed: 5 }), bristleM = new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.9, map: tex(64, 64, (ctx, w, h) => pixels(ctx, w, h, (u) => { const s = 0.6 + 0.4 * Math.abs(Math.sin(u * 120)); return [60 * s, 54 * s, 48 * s]; })) });
  const tape = metal('#c8ccd0', 0.45);
  const L = 0.3;
  const roller = group(g, [0, 0.055, 0]);
  const head = (parent) => { const h = group(parent); add(h, new THREE.BoxGeometry(0.06, 0.035, L), beech, [0, 0.02, 0]); add(h, new THREE.BoxGeometry(0.05, 0.055, L - 0.01), bristleM, [0, -0.025, 0]); return h; };
  const mid = head(roller);
  const sides = [-1, 1].map((s) => { const h = head(roller); h.userData.s = s; return h; });
  const tapes = [-1, 1].map((s) => add(roller, new THREE.BoxGeometry(0.075, 0.05, 0.03), tape, [0, 0.015, s * L / 2]));
  const axle = add(roller, new THREE.CylinderGeometry(0.008, 0.008, 3 * L + 0.06, 8).rotateX(Math.PI / 2), metal('#9aa2ac', 0.3), [0, 0.0, 0]);
  const handle = group(g, [-0.01, 0.075, 0]);
  add(handle, new THREE.CylinderGeometry(0.012, 0.012, 0.72, 10), beech, [0, 0.36, 0]);
  add(handle, new THREE.CylinderGeometry(0.014, 0.014, 0.05, 10), plastic('#d8302a', 0.4), [0, 0.7, 0]);
  shadowAll(g);
  return Object.assign(g, {
    L, roller,
    widen(p) {
      sides.forEach((h) => { const q = clamp(p * 1.4); h.visible = q > 0.01; h.position.z = h.userData.s * L * (0.3 + 0.7 * q); h.scale.setScalar(Math.max(0.01, springIn(Math.min(1, q * 1.5)))); });
      tapes.forEach((t) => { const q = clamp(p * 2 - 1); t.visible = q > 0.01; t.scale.set(1, 1, Math.max(0.01, q)); });
      axle.visible = p >= 1;
    },
    spin(a) { roller.rotation.z = -a; },
    /** 0: held, leaning back (-x) for pushing; 1: stood up and taped upright at the back of the head. */
    handle(p, lean = 0.95) { handle.rotation.z = lean * (1 - p); handle.position.x = -0.01 - 0.16 * p; handle.position.y = 0.075 + 0.1 * p; },
    handleTop() { g.updateMatrixWorld(true); return handle.localToWorld(new THREE.Vector3(0, 0.68, 0)); },
  });
}

/* ---------------------------------------------------------------- the cart --- */

/**
 * Everything that is built behind the broom. Local frame: forward +x, the pallet's middle at the origin, floor y 0.
 * Setters, p 0..1: pallet; vacuum (cleaner, nozzle, hoses); bin; drill; water (watering can, pipe, sprinkler bar);
 * wheels (they lift it 0.1); engine; seat (a deckchair on the bin); greenhouse (lowered over the seat); wheel (the bin
 * lid on a column); cone (a traffic cone on the roof, a lamp in it). And tip(p) for emptying the bin, roll(d).
 * The broom is not part of it: the scene keeps it at the front, on the ground.
 */
export const SEAT_Y = 0.12 + 0.45 + 0.07;
export function buildCart() {
  const g = new THREE.Group();
  const body = group(g); // lifted by the wheels
  const pine = wood('#c8a06a', { repeat: [1, 1], coat: 0.15, seed: 9 });
  let lift = 0;

  /* the pallet */
  const pallet = group(body);
  for (let k = 0; k < 5; k++) add(pallet, new THREE.BoxGeometry(0.7, 0.022, 0.1), pine, [0, 0.105, -0.26 + k * 0.13]);
  for (const z of [-0.26, 0, 0.26]) add(pallet, new THREE.BoxGeometry(0.72, 0.08, 0.07), pine, [0, 0.05, z]);
  for (const x of [-0.33, 0, 0.33]) add(pallet, new THREE.BoxGeometry(0.07, 0.02, 0.6), pine, [x, 0.012, 0]);

  /* the dustbin, galvanised, with a lid */
  const bin = group(body, [-0.08, 0.116, 0]);
  const zinc = metal('#b8bec4', 0.42);
  const can = group(bin);
  add(can, new THREE.CylinderGeometry(0.155, 0.135, 0.42, 28, 1, true), zinc, [0, 0.21, 0]).material.side = THREE.DoubleSide;
  for (const y of [0.08, 0.21, 0.34]) add(can, new THREE.TorusGeometry(0.15, 0.006, 6, 28).rotateX(Math.PI / 2), zinc, [0, y, 0]);
  add(can, new THREE.CylinderGeometry(0.135, 0.135, 0.01, 28), zinc, [0, 0.005, 0]);
  for (const s of [-1, 1]) add(can, new THREE.TorusGeometry(0.03, 0.006, 6, 12, Math.PI).rotateY(Math.PI / 2), zinc, [0, 0.36, s * 0.158]);
  const lid = group(can, [0, 0.42, 0]);
  add(lid, new THREE.CylinderGeometry(0.165, 0.165, 0.02, 28), zinc, [0, 0.01, 0]);
  add(lid, new THREE.CylinderGeometry(0.12, 0.165, 0.03, 28), zinc, [0, 0.03, 0]);
  add(lid, new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), zinc, [0, 0.045, 0]);
  // A cat flap low on the back, hinged at its top, for emptying it.
  const flap = group(can, [-0.152, 0.2, 0]);
  add(flap, new THREE.BoxGeometry(0.012, 0.11, 0.12), plastic('#3a3e44', 0.4), [0, -0.055, 0]);
  add(flap, new THREE.BoxGeometry(0.014, 0.07, 0.08), plastic('#6a7078', 0.3), [-0.002, -0.06, 0]);
  add(can, new THREE.BoxGeometry(0.008, 0.13, 0.14), plastic('#2a2e34', 0.4), [-0.15, 0.145, 0]);
  const binLeaves = group(can, [0, 0.35, 0]);
  const rand = rng(5);
  for (let k = 0; k < 14; k++) add(binLeaves, new THREE.SphereGeometry(0.04, 8, 6), matte(['#e8b020', '#c8402a', '#f0c030'][k % 3], 0.8), [(rand() - 0.5) * 0.18, rand() * 0.04, (rand() - 0.5) * 0.18]).scale.set(1, 0.4, 1);

  /* the vacuum cleaner: a red barrel on the pallet, a hose to the bin, a wide nozzle down behind the broom */
  const vac = group(body, [0.2, 0.116, 0.16]);
  const red = paint('#c8302a', { rough: 0.3, coat: 0.8 });
  add(vac, new THREE.CylinderGeometry(0.075, 0.075, 0.14, 24).rotateZ(Math.PI / 2), red, [0, 0.075, 0]);
  for (const s of [-1, 1]) add(vac, new THREE.CylinderGeometry(0.078, 0.078, 0.012, 24).rotateZ(Math.PI / 2), plastic('#222222', 0.4), [s * 0.07, 0.075, 0]);
  add(vac, new THREE.TorusGeometry(0.04, 0.008, 8, 16, Math.PI), plastic('#222222', 0.4), [0, 0.15, 0]);
  const hoseM = rubber('#3a3e44');
  const ribbed = (pts, r) => { const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); const geo = new THREE.TubeGeometry(curve, 48, r, 10); const pos = geo.attributes.position, nrm = geo.attributes.normal; for (let k = 0; k < pos.count; k++) { const ring = Math.floor(k / 11); const bump = ring % 2 ? 0.0035 : 0; pos.setXYZ(k, pos.getX(k) + nrm.getX(k) * bump, pos.getY(k) + nrm.getY(k) * bump, pos.getZ(k) + nrm.getZ(k) * bump); } geo.computeVertexNormals(); return geo; };
  const vacHoses = group(body);
  add(vacHoses, ribbed([[0.27, 0.19, 0.16], [0.33, 0.14, 0.12], [0.36, 0.06, 0.02], [0.33, 0.035, 0]], 0.022), hoseM);
  add(vacHoses, ribbed([[0.13, 0.19, 0.16], [0.02, 0.36, 0.14], [-0.04, 0.6, 0.06], [-0.08, 0.58, 0.0]], 0.02), hoseM);
  const nozzle = group(vacHoses, [0.32, 0.02, 0]);
  add(nozzle, new THREE.BoxGeometry(0.05, 0.03, 0.8), plastic('#2a2e34', 0.45));
  add(nozzle, new THREE.BoxGeometry(0.02, 0.008, 0.76), matte('#111111'), [0.02, -0.014, 0]);

  /* the drill, clamped to the end of the broom's axle (placed by the scene at the broom's +z end) */
  const drill = new THREE.Group();
  const yellow = plastic('#f2b81a', 0.35), black = plastic('#1e1e22', 0.5);
  add(drill, new THREE.BoxGeometry(0.05, 0.05, 0.13), yellow, [0, 0, 0.09]);
  add(drill, new THREE.BoxGeometry(0.04, 0.12, 0.045), black, [0, -0.07, 0.12]).rotation.x = 0.25;
  add(drill, new THREE.BoxGeometry(0.06, 0.035, 0.06), black, [0, -0.13, 0.135]);
  add(drill, new THREE.CylinderGeometry(0.018, 0.022, 0.04, 12).rotateX(Math.PI / 2), metal('#5a6068'), [0, 0, 0.012]);
  for (const s of [-1, 1]) add(drill, new THREE.BoxGeometry(0.056, 0.012, 0.012), metal('#c8ccd0', 0.4), [0, s * 0.02, 0.06]);
  shadowAll(drill);

  /* the water: a green watering can on the pallet, a pipe up and over to a sprinkler bar above the broom */
  const water = group(body);
  const can2 = group(water, [0.18, 0.116, -0.17]);
  const green = paint('#2f8a4a', { rough: 0.35, coat: 0.7 });
  add(can2, new THREE.CylinderGeometry(0.07, 0.075, 0.13, 22), green, [0, 0.065, 0]);
  add(can2, new THREE.TorusGeometry(0.05, 0.009, 8, 16, Math.PI), green, [-0.02, 0.13, 0]).rotation.y = Math.PI / 2;
  bar(can2, [0.06, 0.04, 0], [0.16, 0.16, 0], 0.016, green, true);
  add(can2, new THREE.CylinderGeometry(0.025, 0.012, 0.03, 14).rotateZ(-Math.PI / 4), green, [0.17, 0.17, 0]);
  const pipeM = plastic('#2f6ac8', 0.4);
  add(water, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.35, 0.29, -0.17), new THREE.Vector3(0.43, 0.26, -0.15), new THREE.Vector3(0.47, 0.16, -0.05)]), 16, 0.009, 6), pipeM);
  const sprinkler = group(water, [0.47, 0.16, 0]);
  add(sprinkler, new THREE.CylinderGeometry(0.012, 0.012, 0.86, 10).rotateX(Math.PI / 2), pipeM);
  for (let k = 0; k < 9; k++) add(sprinkler, new THREE.CylinderGeometry(0.006, 0.006, 0.02, 6).rotateZ(-Math.PI / 3), metal('#c8ccd0'), [0.01, -0.012, -0.4 + k * 0.1]);

  /* four pram wheels: thin spoked rims, white tyres */
  const wheels = [];
  for (const [x, z] of [[0.27, 1], [-0.27, 1], [0.27, -1], [-0.27, -1]]) {
    const w = group(g, [x, 0.1, z * 0.34]);
    const spin = group(w);
    add(spin, new THREE.TorusGeometry(0.09, 0.012, 10, 32), rubber('#f2f2ee'));
    add(spin, new THREE.TorusGeometry(0.078, 0.005, 6, 32), metal('#c8ccd0', 0.25));
    for (let k = 0; k < 8; k++) { const sp = add(spin, new THREE.CylinderGeometry(0.0025, 0.0025, 0.156, 4), metal('#c8ccd0', 0.25)); sp.rotation.z = (k * Math.PI) / 8; }
    add(spin, new THREE.CylinderGeometry(0.014, 0.014, 0.03, 10).rotateX(Math.PI / 2), metal('#9aa2ac'));
    bar(w, [0, 0, 0], [0, 0.05, -z * 0.04], 0.015, metal('#9aa2ac'));
    w.userData.z = z; wheels.push(w);
  }

  /* the lawnmower engine at the back: red block, black top, pull cord, exhaust */
  // On the camera's side at the back, where it can be seen being fitted and started.
  const engine = group(body, [-0.3, 0.116, 0.15]);
  add(engine, new THREE.BoxGeometry(0.12, 0.09, 0.12), paint('#c8302a', { rough: 0.35, coat: 0.6 }), [0, 0.045, 0]);
  add(engine, new THREE.CylinderGeometry(0.055, 0.06, 0.05, 18), plastic('#1e1e22', 0.45), [0, 0.115, 0]);
  for (let k = 0; k < 5; k++) add(engine, new THREE.BoxGeometry(0.004, 0.06, 0.1), metal('#7a8088', 0.35), [-0.062, 0.05, 0], false).position.y = 0.02 + k * 0.014;
  const cord = add(engine, new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8).rotateZ(Math.PI / 2), rubber('#1e1e22'), [-0.09, 0.12, 0]);
  const exhaust = group(engine, [0.03, 0.09, 0.05]);
  bar(exhaust, [0, 0, 0], [0, 0.16, -0.02], 0.022, metal('#5a6068', 0.4), true);

  /* the deckchair, on the bin */
  const seat = group(bin, [0, 0.44, 0]);
  const stripes = tex(64, 64, (ctx, w, h) => { for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? '#f4f0e6' : '#2f8a4a'; ctx.fillRect((k * w) / 6, 0, w / 6 + 1, h); } });
  const canvasM = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.85, side: THREE.DoubleSide });
  const frameM = wood('#b8875a', { coat: 0.3, seed: 12 });
  for (const s of [-1, 1]) { bar(seat, [0.08, 0.0, s * 0.12], [-0.12, 0.26, s * 0.12], 0.02, frameM); bar(seat, [-0.06, 0.0, s * 0.12], [0.06, 0.1, s * 0.12], 0.02, frameM); }
  const sling = new THREE.CatmullRomCurve3([new THREE.Vector3(0.08, 0.05, 0), new THREE.Vector3(0.0, 0.035, 0), new THREE.Vector3(-0.07, 0.1, 0), new THREE.Vector3(-0.11, 0.24, 0)]);
  // The canvas: a strip across z, bent along the sling's curve.
  const strip = add(seat, new THREE.PlaneGeometry(0.24, 0.32, 1, 8), canvasM, [0, 0, 0]);
  { const pos = strip.geometry.attributes.position; for (let k = 0; k < pos.count; k++) { const v = (pos.getY(k) + 0.16) / 0.32; const p = sling.getPoint(v); pos.setXYZ(k, p.x, p.y, pos.getX(k)); } strip.geometry.computeVertexNormals(); }

  /* the greenhouse, lowered over the seat: white frame, glass panes, a pitched roof */
  const house = group(bin, [0, 0.43, 0]);
  const white = paint('#f4f4f0', { rough: 0.35, coat: 0.6 });
  const GW = 0.46, GH = 0.5, GD = 0.48;
  for (const [x, z] of [[GW / 2, GD / 2], [GW / 2, -GD / 2], [-GW / 2, GD / 2], [-GW / 2, -GD / 2]]) add(house, new THREE.BoxGeometry(0.018, GH, 0.018), white, [x, GH / 2, z]);
  for (const y of [0.01, GH]) { add(house, new THREE.BoxGeometry(GW, 0.018, 0.018), white, [0, y, GD / 2]); add(house, new THREE.BoxGeometry(GW, 0.018, 0.018), white, [0, y, -GD / 2]); add(house, new THREE.BoxGeometry(0.018, 0.018, GD), white, [GW / 2, y, 0]); add(house, new THREE.BoxGeometry(0.018, 0.018, GD), white, [-GW / 2, y, 0]); }
  for (const s of [-1, 1]) { bar(house, [s * GW / 2, GH, -GD / 2], [0, GH + 0.13, -GD / 2], 0.018, white); bar(house, [s * GW / 2, GH, GD / 2], [0, GH + 0.13, GD / 2], 0.018, white); }
  add(house, new THREE.BoxGeometry(0.018, 0.018, GD), white, [0, GH + 0.13, 0]);
  const paneM = new THREE.MeshPhysicalMaterial({ color: '#e8f6ff', roughness: 0.04, transparent: true, opacity: 0.16, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  const panes = [];
  for (const s of [-1, 1]) { panes.push(add(house, new THREE.PlaneGeometry(GW, GH), paneM, [0, GH / 2, s * GD / 2], false)); const p = add(house, new THREE.PlaneGeometry(GD, GH), paneM, [s * GW / 2, GH / 2, 0], false); p.rotation.y = Math.PI / 2; panes.push(p); }
  // The two roof panes: laid flat, then tilted to the pitch.
  for (const s of [-1, 1]) { const p = add(house, new THREE.PlaneGeometry(Math.hypot(GW / 2, 0.13), GD), paneM, [s * GW / 4, GH + 0.065, 0], false); p.rotateZ(-s * Math.atan2(0.13, GW / 2)); p.rotateX(-Math.PI / 2); panes.push(p); }
  panes.forEach((p) => { p.renderOrder = 3; });

  /* the steering: a bin lid on a column, in front of the seat */
  const steer = group(bin, [0.13, 0.44, 0]);
  bar(steer, [0, 0, 0], [-0.03, 0.2, 0], 0.016, metal('#9aa2ac'), true);
  const wheelLid = group(steer, [-0.035, 0.21, 0]);
  wheelLid.rotation.z = 0.9;
  add(wheelLid, new THREE.CylinderGeometry(0.09, 0.09, 0.012, 24), zinc);
  add(wheelLid, new THREE.CylinderGeometry(0.06, 0.09, 0.018, 24), zinc, [0, 0.012, 0]);
  add(wheelLid, new THREE.TorusGeometry(0.02, 0.005, 6, 12, Math.PI), zinc, [0, 0.022, 0]);

  /* a traffic cone on the roof, a lamp in it */
  const cone = group(house, [0.0, GH + 0.13, 0]);
  add(cone, new THREE.BoxGeometry(0.1, 0.012, 0.1), plastic('#1e1e22'), [0, 0.006, 0]);
  const coneM = new THREE.MeshPhysicalMaterial({ color: '#ff6a1a', emissive: '#ff5a00', emissiveIntensity: 0.1, roughness: 0.35, clearcoat: 0.6 });
  add(cone, new THREE.ConeGeometry(0.045, 0.13, 20), coneM, [0, 0.075, 0]);
  add(cone, new THREE.CylinderGeometry(0.03, 0.036, 0.022, 20, 1, true), matte('#ffffff', 0.4), [0, 0.07, 0]);
  const glow = new THREE.PointLight('#ff7a1a', 0, 1.2, 2); glow.position.set(0, 0.08, 0); cone.add(glow);
  shadowAll(g);
  panes.forEach((p) => { p.castShadow = false; });

  const lifted = () => { body.position.y = lift; };
  return Object.assign(g, {
    drill, binGroup: bin, lid, nozzle, sprinkler, exhaust, binLeaves, house,
    pallet(p) { show(pallet, p); },
    vacuum(p) { show(vac, clamp(p * 2)); vacHoses.visible = p > 0.5; vacHoses.scale.setScalar(springIn(clamp(p * 2 - 1))); },
    bin(p) { show(bin, p); },
    water(p) { show(water, p); },
    wheels(p) { wheels.forEach((w, k) => show(w, clamp(p * 1.6 - k * 0.2))); lift = 0.1 * springIn(clamp(p * 1.3 - 0.3)); lifted(); wheels.forEach((w) => { w.position.y = 0.1 - (0.1 - lift); }); },
    engine(p) { show(engine, p); },
    seat(p) { show(seat, p); },
    greenhouse(p) { house.visible = p > 0.001; house.position.y = 0.43 + (1 - (p >= 1 ? 1 : springIn(clamp(p)))) * 0.8; },
    steering(p) { show(steer, p); },
    cone(p) { show(cone, p); },
    flash(t, on) { const f = on ? 0.5 + 0.5 * Math.sin(t * 12) : 0; coneM.emissiveIntensity = 0.1 + 2.6 * f * f; glow.intensity = on ? 0.9 * f * f : 0; },
    lidOn(p) { lid.visible = p > 0.01; },
    flap(p) { flap.rotation.z = -1.4 * p; },
    /** The bin tipped over the back to empty it (0 upright, 1 over). */
    tip(p) { bin.rotation.z = 1.9 * p; bin.position.x = -0.08 - 0.18 * Math.sin(Math.min(1, p) * Math.PI / 2); bin.position.y = 0.116 + 0.12 * Math.sin(Math.min(1, p) * Math.PI); },
    cordPull(q) { cord.position.x = -0.09 - 0.25 * q; },
    roll(d) { wheels.forEach((w) => { w.children[0].rotation.z = -d / 0.09; }); },
    get lift() { return lift; },
    reset() { ['pallet', 'vacuum', 'bin', 'water', 'wheels', 'engine', 'seat', 'greenhouse', 'steering', 'cone'].forEach((k) => this[k](0)); this.flash(0, false); this.tip(0); this.flap(0); this.lidOn(1); this.cordPull(0); this.roll(0); binLeaves.visible = false; },
  });
}

/* ----------------------------------------------------------------- effects --- */

/** A soft round puff, for dust and exhaust. */
const puffTex = once('puff', () => tex(64, 64, (ctx, w, h) => { const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, w, h); }));
/** A cloud of sprites: `set(k, pos, size, opacity)`; `clear()`. */
export function buildPuffs(n, colour) {
  const g = new THREE.Group();
  const sprites = Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: colour, transparent: true, depthWrite: false, opacity: 0 })); g.add(s); return s; });
  return Object.assign(g, { n, clear() { sprites.forEach((s) => { s.visible = false; }); }, set(k, pos, size, op) { const s = sprites[k]; s.visible = op > 0.01; s.position.copy(pos); s.scale.setScalar(size); s.material.opacity = op; } });
}

/** Water drops from the sprinkler: little streaks. `set(k, pos, dir, op)`. */
export function buildDrops(n = 80) {
  const geo = new THREE.CapsuleGeometry(0.004, 0.03, 2, 6);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.05, transmission: 0.2, clearcoat: 1, transparent: true, opacity: 0.85 }), n);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(1, 1, 1);
  return Object.assign(mesh, { n, clear() { M.makeScale(0, 0, 0); for (let k = 0; k < n; k++) mesh.setMatrixAt(k, M); mesh.instanceMatrix.needsUpdate = true; }, set(k, pos, dir) { Q.setFromUnitVectors(Y, dir.clone().normalize()); M.compose(pos, Q, S); mesh.setMatrixAt(k, M); mesh.instanceMatrix.needsUpdate = true; } });
}

/** A burst of little stars, for each new part. */
export function buildSparkle(n = 16) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p, r = 0.3) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(r * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}

/** Drops of sweat that spring off a hot head. `drip(t, on)`. */
export function buildSweat() {
  const g = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color: '#bfe8ff', roughness: 0.05, transmission: 0.3, clearcoat: 1 });
  const drops = [-1, 1, -0.5, 0.6].map((sx, k) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), m); d.scale.set(1, 1.5, 1); d.userData = { sx, k }; g.add(d); return d; });
  return Object.assign(g, { drip(t, on) { g.visible = on; drops.forEach((d) => { const { sx, k } = d.userData; const p = (t * 1.6 + k * 0.27) % 1; d.position.set(sx * (0.15 + p * 0.08), 0.1 + p * 0.08 - p * p * 0.25, 0.05); d.visible = p < 0.85; }); } });
}
