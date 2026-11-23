/*
 * The world of "Galloping Gertie": a long, slender suspension bridge across a strait between forested hills, a
 * snow-capped volcano far off, sunny and windy. The deck is built from many short segments (instances) so the scene
 * can make it wave, twist and break apart; the cables are chains of short cylinders that follow it. Metres; the
 * bridge runs along x, centred at the origin; the water is at y 0.
 */
import * as THREE from 'three';
import { add, makeNoise, noise, normalMap, once, pixels, tex, turned } from './real.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export const BR = { half: 426, side: 335, deckY: 60, towerTop: 130, width: 12, girder: 2.4, cableLow: 64 };
export const SEGS = 170;                       // segments across the main span
export const SHORE = BR.half + BR.side;         // where the side spans meet the land
/** Height of a main cable above the water at x (no motion): a parabola between the tower tops; down to the anchors outside. */
export function cableY(x) {
  const ax = Math.abs(x);
  if (ax <= BR.half) return BR.cableLow + (BR.towerTop - BR.cableLow) * (x / BR.half) ** 2;
  const s = (ax - BR.half) / BR.side;
  return BR.towerTop - (BR.towerTop - (BR.deckY + 3)) * s ** 0.9;
}

const steelGreen = () => once('steel', () => new THREE.MeshPhysicalMaterial({ color: '#5f8f6f', roughness: 0.45, metalness: 0.35, clearcoat: 0.3 }));
const concrete = () => once('concrete', () => new THREE.MeshStandardMaterial({ color: '#c9c4b8', roughness: 0.85, map: tex(256, 256, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.85 + noise(u * 3, v * 3, 4, 8) * 0.25; return [201 * k, 196 * k, 184 * k]; }), { repeat: [2, 4] }) }));

/** The road deck as instanced segments: the slab (asphalt with a centre line) and the two deep side girders. */
export function buildDeck() {
  const g = new THREE.Group();
  const len = (BR.half * 2) / SEGS + 0.05;
  // The road runs along x (the texture's u): a dashed centre line and pale edge lines along it.
  const road = new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(256, 64, (c, w, h) => { c.fillStyle = '#4a4c50'; c.fillRect(0, 0, w, h); c.fillStyle = '#efe9d0'; c.fillRect(0, h / 2 - 1.5, w * 0.6, 3); c.fillStyle = '#d8d4c8'; c.fillRect(0, 2, w, 2); c.fillRect(0, h - 4, w, 2); }) });
  const slabGeo = new THREE.BoxGeometry(len, 0.5, BR.width);
  const slab = new THREE.InstancedMesh(slabGeo, [new THREE.MeshStandardMaterial({ color: '#6a6c70', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#6a6c70', roughness: 0.8 }), road, new THREE.MeshStandardMaterial({ color: '#3a3c40', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#6a6c70', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#6a6c70', roughness: 0.8 })], SEGS);
  const girderGeo = mergeTwo(new THREE.BoxGeometry(len, BR.girder, 0.35).translate(0, -BR.girder / 2 + 0.25, BR.width / 2 - 0.2), new THREE.BoxGeometry(len, BR.girder, 0.35).translate(0, -BR.girder / 2 + 0.25, -BR.width / 2 + 0.2));
  const girder = new THREE.InstancedMesh(girderGeo, steelGreen(), SEGS);
  // A low railing on each side.
  const railGeo = mergeTwo(new THREE.BoxGeometry(len, 0.08, 0.08).translate(0, 1.0, BR.width / 2 - 0.1), new THREE.BoxGeometry(len, 0.08, 0.08).translate(0, 1.0, -BR.width / 2 + 0.1));
  const rail = new THREE.InstancedMesh(railGeo, new THREE.MeshStandardMaterial({ color: '#e8e4d8', roughness: 0.5 }), SEGS);
  for (const m of [slab, girder, rail]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  // The side spans: fixed, in one piece each side.
  for (const sx of [-1, 1]) {
    const x0 = sx * BR.half, x1 = sx * SHORE, mid = (x0 + x1) / 2, L = Math.abs(x1 - x0);
    add(g, new THREE.BoxGeometry(L, 0.5, BR.width), new THREE.MeshStandardMaterial({ color: '#5a5c60', roughness: 0.85, map: road.map }), [mid, BR.deckY, 0]);
    for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(L, BR.girder, 0.35), steelGreen(), [mid, BR.deckY - BR.girder / 2 + 0.25, sz * (BR.width / 2 - 0.2)]);
  }
  return Object.assign(g, { slab, girder, rail, len });
}
function mergeTwo(a, b) {
  const g = new THREE.BufferGeometry();
  const pa = a.toNonIndexed(), pb = b.toNonIndexed();
  for (const name of ['position', 'normal']) {
    const A = pa.attributes[name].array, B = pb.attributes[name].array, out = new Float32Array(A.length + B.length);
    out.set(A); out.set(B, A.length); g.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  return g;
}

/** The two towers: twin legs of green steel with cross bracing, on concrete piers in the water. */
export function buildTowers() {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const x = sx * BR.half;
    add(g, new THREE.BoxGeometry(22, 14, 34), concrete(), [x, 7, 0]);
    for (const sz of [-1, 1]) {
      add(g, new THREE.BoxGeometry(4.2, BR.towerTop - 14, 4.6), steelGreen(), [x, 14 + (BR.towerTop - 14) / 2, sz * 7.5]);
      add(g, new THREE.BoxGeometry(5.0, 2.0, 5.4), steelGreen(), [x, BR.towerTop + 1, sz * 7.5]);
      add(g, new THREE.CylinderGeometry(1.2, 1.2, 5.6, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2f3a34', metalness: 0.6, roughness: 0.4 }), [x, BR.towerTop + 2.6, sz * 7.5]);   // the cable saddle
    }
    for (const y of [40, 92, BR.towerTop - 4]) add(g, new THREE.BoxGeometry(3.2, y > 100 ? 5 : 3, 15), steelGreen(), [x, y, 0]);
    // X-bracing between the legs, below the deck.
    for (const s of [-1, 1]) { const b = add(g, new THREE.BoxGeometry(1.2, 48, 1.2), steelGreen(), [x, 34, 0]); b.rotation.x = s * 0.3; }
  }
  // Anchor blocks where the cables come down at each shore.
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(30, 20, 30), concrete(), [sx * (SHORE + 15), BR.deckY - 6, 0]);
  return g;
}

/** A chain of short cylinders for one main cable (the scene places them along the moving curve). */
export function buildCable(n) {
  const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.45, 1, 8), new THREE.MeshStandardMaterial({ color: '#3c4a44', metalness: 0.5, roughness: 0.45 }), n);
  m.castShadow = true; m.frustumCulled = false;
  return m;
}

/** The strait, the hills either side with forest, a snowy volcano in the distance. */
export function buildLand() {
  const g = new THREE.Group();
  // Water: deep blue-green, small waves in its surface (the scene scrolls them for the wind).
  const wn = normalMap(256, (u, v) => noise(u * 2, v * 2, 5, 8), 3, [60, 60]);
  const water = add(g, new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#1d5a78', roughness: 0.5, metalness: 0, clearcoat: 0, envMapIntensity: 0.45, specularIntensity: 0.4, normalMap: wn, normalScale: new THREE.Vector2(0.16, 0.16) }), [0, 0, 0], false);
  water.receiveShadow = true;
  // The two shores: long hills rising from the water, green with forest. One height function for land and trees.
  const n = makeNoise(5);
  const groundY = (x, z) => { const d = Math.abs(x) - (SHORE - 60); if (d < 0) return -6; return Math.max(-6, Math.min(1, d / 90) * 70 + n(x * 0.0012 + 3, z * 0.0012, 4, 4) * 90 * Math.min(1, d / 300) - 8); };
  for (const sx of [-1, 1]) {
    const cx = sx * (SHORE - 60 + 1300);
    const geo = new THREE.PlaneGeometry(2600, 3200, 120, 140).rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) p.setY(k, groundY(cx + p.getX(k), p.getZ(k)));
    geo.computeVertexNormals();
    const land = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: '#3f6a32', roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u * 6, v * 6, 4, 8), 3, [12, 12]), normalScale: new THREE.Vector2(0.5, 0.5) }));
    land.position.set(cx, 0, 0); land.receiveShadow = true; g.add(land);
  }
  // Forest: dark fir trees scattered over both shores (above the beach), kept off the road.
  const fir = turned([[0, 0], [2.4, 1.2], [1.6, 4], [2.0, 4.2], [1.0, 8], [1.3, 8.2], [0, 14]], 8);
  const trees = new THREE.InstancedMesh(fir, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), 2600);
  seed = 11; const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion();
  let k = 0;
  while (k < 2600) {
    const sx = rnd() > 0.5 ? 1 : -1, x = sx * (SHORE + 20 + rnd() * 1100), z = (rnd() - 0.5) * 2600;
    if (Math.abs(z) < 30 && Math.abs(x) < SHORE + 500) continue;
    const h = groundY(x, z);
    if (h < 4) continue;
    const sc = 1.6 + rnd() * 1.6;
    trees.setMatrixAt(k, m.compose(V(x, h - 0.5, z), q, V(sc, sc * (0.9 + rnd() * 0.5), sc)));
    trees.setColorAt(k, c.set(['#2e5a30', '#3a6a36', '#264d2a', '#44743a'][Math.floor(rnd() * 4)]));
    k++;
  }
  trees.castShadow = true; trees.receiveShadow = true; g.add(trees);
  // Approach roads up from each end of the bridge.
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(400, 0.4, BR.width), new THREE.MeshStandardMaterial({ color: '#5a5c60', roughness: 0.85 }), [sx * (SHORE + 30 + 200), BR.deckY + 0.2, 0], false).receiveShadow = true;
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(400, BR.deckY, BR.width + 4), new THREE.MeshStandardMaterial({ color: '#6b5a44', roughness: 1 }), [sx * (SHORE + 30 + 200), BR.deckY / 2 - 0.1, 0]);
  // The volcano, far off, snowy.
  const volcano = add(g, new THREE.ConeGeometry(2600, 2400, 48, 1), new THREE.MeshStandardMaterial({ color: '#8fa4bf', roughness: 1, fog: true }), [-1800, 1000, -6200], false);
  add(volcano, new THREE.ConeGeometry(900, 840, 48, 1), new THREE.MeshStandardMaterial({ color: '#f4f7fb', roughness: 0.9 }), [0, 785, 0], false);
  volcano.castShadow = false;
  for (let j = 0; j < 7; j++) { const hill = add(g, new THREE.ConeGeometry(500 + rnd() * 400, 300 + rnd() * 300, 24, 1), new THREE.MeshStandardMaterial({ color: '#7d93ab', roughness: 1 }), [-4000 + j * 1300, 120, -4200 - rnd() * 600], false); hill.castShadow = false; }
  return Object.assign(g, { water, groundY });
}

/** A rounded old car, in one colour, with whitewall wheels. */
export function buildCar(colour = '#2a2a2a') {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.1 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, 2.6, 8, 16).rotateZ(Math.PI / 2), paint); body.scale.set(1, 0.65, 1.0); body.position.y = 0.75; g.add(body);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.95, 20, 14), paint); cab.scale.set(1.25, 0.75, 0.9); cab.position.set(-0.2, 1.25, 0); g.add(cab);
  const glass = new THREE.Mesh(new THREE.SphereGeometry(0.96, 20, 14, 0, TAU, 0.4, 0.9), new THREE.MeshPhysicalMaterial({ color: '#1c2a36', roughness: 0.05, clearcoat: 1 })); glass.scale.copy(cab.scale); glass.position.copy(cab.position); g.add(glass);
  for (const sx of [-1.15, 1.15]) for (const sz of [-0.78, 0.78]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.8 })); w.position.set(sx, 0.42, sz); g.add(w);
    const ww = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.32, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.5 })); ww.position.copy(w.position); g.add(ww);
  }
  for (const sz of [-0.45, 0.45]) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#6a5a30' })); l.position.set(1.95, 0.85, sz); g.add(l); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

/** An old film camera on a wooden tripod, with two film reels on top. */
export function buildFilmCamera() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#7a5030', roughness: 0.6 });
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.5, 8), wood); leg.position.set(Math.cos(a) * 0.3, 0.72, Math.sin(a) * 0.3); leg.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); g.add(leg); }
  const black = new THREE.MeshPhysicalMaterial({ color: '#1e1e20', roughness: 0.35, clearcoat: 0.6 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.25), black); box.position.y = 1.55; g.add(box);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.22, 16).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#2a2a2c', metalness: 0.8, roughness: 0.3 })); lens.position.set(0.35, 1.55, 0); g.add(lens);
  for (const x of [-0.12, 0.16]) { const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 24).rotateX(Math.PI / 2), black); reel.position.set(x, 1.85, 0); g.add(reel); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
