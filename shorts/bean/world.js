/*
 * The world of "The man inside the Bean": Millennium Park's plaza in Chicago on a sunny autumn Sunday. Cloud Gate
 * (the Bean) in the middle, a mirror of polished steel about 20 m long, 13 m wide and 10 m high with its arched
 * "navel" underneath; granite paving; trees round the plaza; lamp posts that get flyers; Michigan Avenue's wall of
 * towers to the west and the skyline beyond; yellow cabs and buses on the avenue. Metres; the Bean's long axis is x.
 */
import * as THREE from 'three';
import { add, makeNoise, noise, normalMap, once, pixels, tex, turned } from './real.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const reseed = (s) => { seed = s; };

const LOWER = 0.4;   // how flat the Bean's lower half is
export const BEAN = { a: 10, b: 6.4, h: 10, arch: 3.7 };           // half-length, half-width, height, navel height
export const AVENUE_X = -62;                                        // Michigan Avenue runs along z here
export const LAMPS = [[-24, 14], [-24, -14], [22, 16], [22, -16], [-16, 27], [8, 24], [-40, 24], [-40, -8]];

/** The Bean's surface radius scale at height y (0 at the very top), for placing people round it. */
export function beanRadiusAt(y) {
  const t = (y - BEAN.h / 2) / (BEAN.h / 2);
  if (t >= 0) return Math.sqrt(Math.max(0, 1 - t * t));
  const yo = Math.abs(t) ** (1 / LOWER);   // the lower half is flattened (see buildBean): undo it
  return Math.sqrt(Math.max(0, 1 - yo * yo));
}
/** The point on the Bean's side at height y in direction a (radians, round y), pushed out by `out` metres. */
export function beanSide(a, y, out = 0) {
  const k = beanRadiusAt(y), x = Math.cos(a) * BEAN.a * k, z = Math.sin(a) * BEAN.b * k;
  const n = V(x / (BEAN.a * BEAN.a), 0, z / (BEAN.b * BEAN.b)).normalize();
  return V(x, y, z).addScaledVector(n, out);
}

/** The Bean: an ellipsoid pressed into a bean, its underside lifted into the arched navel. `steel` is its material. */
export function buildBean(steel) {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 160, 96);
  const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) {
    // The lower half is flattened (|Y|^0.4) so the Bean sits on the plaza on a wide footprint, curving in to it.
    const Y = p.getY(k), Yf = Y < 0 ? -(Math.abs(Y) ** LOWER) : Y;
    let x = p.getX(k) * BEAN.a, y = Yf * (BEAN.h / 2) + BEAN.h / 2, z = p.getZ(k) * BEAN.b;
    // A slight waist and a fuller top, so it reads as a bean rather than an egg.
    z *= 1 - 0.08 * Math.exp(-(x * x) / 30) * (y > 5 ? 1 : 0.4);
    // The navel: the underside rises into a smooth arch over the middle.
    const archY = BEAN.arch * Math.max(0, 1 - (x / 6.8) ** 2 - (z / 4.6) ** 2) ** 0.7;
    if (y < archY) y = archY;
    p.setXYZ(k, x, y, z);
  }
  geo.computeVertexNormals();
  const body = add(g, geo, steel);
  return Object.assign(g, { body });
}

/** Granite plaza paving: big pale squares with fine joints. */
const granite = () => once('granite', () => {
  const n = makeNoise(17);
  const map = tex(1024, 1024, (c, w, h) => pixels(c, w, h, (u, v) => {
    const cu = (u * 8) % 1, cv = (v * 8) % 1, joint = cu < 0.012 || cv < 0.012;
    const k = 0.86 + (n(u * 4, v * 4, 4, 8) - 0.5) * 0.14 + (n(Math.floor(u * 8) * 0.3, Math.floor(v * 8) * 0.7, 2, 8) - 0.5) * 0.1;
    const speck = n(u * 40, v * 40, 2, 8) > 0.68 ? 0.85 : 1;
    return joint ? [96, 92, 88] : [152 * k * speck, 144 * k * speck, 138 * k * speck];
  }), { repeat: [12, 12] });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.6, metalness: 0 });
});
const lawn = () => once('lawn', () => new THREE.MeshStandardMaterial({ roughness: 0.95, map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.75 + noise(u, v, 6, 8) * 0.4; return [72 * k, 142 * k, 54 * k]; }), { repeat: [30, 30] }) }));
const asphalt = () => once('asphalt', () => new THREE.MeshStandardMaterial({ roughness: 0.92, map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.8 + noise(u * 3, v * 3, 5, 8) * 0.3; return [70 * k, 72 * k, 76 * k]; }), { repeat: [6, 40] }) }));

/** A tower's facade: rows of windows in a frame of the given colour, glass tinted `glass`. */
function facade(base, glass, { cols = 6, rows = 10, band = 0.18, seedN = 1 } = {}) {
  return once(`facade|${base}|${glass}|${cols}|${rows}|${band}|${seedN}`, () => {
    const b = new THREE.Color(base), gl = new THREE.Color(glass), n = makeNoise(seedN);
    const map = tex(256, 512, (c, w, h) => pixels(c, w, h, (u, v) => {
      const cu = (u * cols) % 1, cv = (v * rows) % 1, win = cu > band && cu < 1 - band && cv > band * 1.2 && cv < 1 - band * 0.6;
      if (!win) { const k = 0.92 + (n(u * 3, v * 3, 3, 8) - 0.5) * 0.12; return [b.r * 255 * k, b.g * 255 * k, b.b * 255 * k]; }
      const lit = n(Math.floor(u * cols) * 0.7, Math.floor(v * rows) * 0.3, 2, 8), sky = 0.7 + 0.5 * (1 - v);
      return [gl.r * 255 * sky * (0.8 + lit * 0.4), gl.g * 255 * sky * (0.8 + lit * 0.4), gl.b * 255 * sky * (0.85 + lit * 0.3)];
    }));
    return new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.15 });
  });
}

/** Michigan Avenue's street wall and the towers behind it, the avenue with cabs, the park's lawns and trees. */
export function buildCity() {
  const g = new THREE.Group();
  add(g, new THREE.CircleGeometry(3000, 64).rotateX(-Math.PI / 2), lawn(), [0, -0.06, 0], false).receiveShadow = true;
  add(g, new THREE.PlaneGeometry(64, 64).rotateX(-Math.PI / 2), granite(), [0, 0, 0], false).receiveShadow = true;
  // A low granite step round the plaza's edge.
  for (const [w, d, x, z] of [[64, 0.6, 0, 32], [64, 0.6, 0, -32], [0.6, 64, 32, 0], [0.6, 64, -32, 0]]) add(g, new THREE.BoxGeometry(w || 0.6, 0.35, d || 0.6), new THREE.MeshStandardMaterial({ color: '#b9b4aa', roughness: 0.7 }), [x, 0.17, z]);
  // The avenue: asphalt, kerbs, lane lines, pavements.
  add(g, new THREE.PlaneGeometry(24, 1200).rotateX(-Math.PI / 2), asphalt(), [AVENUE_X, 0.01, 0], false).receiveShadow = true;
  for (const dx of [-13, 13]) add(g, new THREE.BoxGeometry(2, 0.18, 1200), new THREE.MeshStandardMaterial({ color: '#c8c4bc', roughness: 0.8 }), [AVENUE_X + dx, 0.09, 0]);
  for (let z = -590; z < 600; z += 9) for (const dx of [-4, 4]) add(g, new THREE.PlaneGeometry(0.18, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f2f0e6' }), [AVENUE_X + dx, 0.02, z], false);
  // The street wall: towers shoulder to shoulder on the far side of the avenue, then the skyline behind.
  const FACES = [['#d8cdb8', '#7d93ad'], ['#3a4250', '#6f8fb8'], ['#efe9dc', '#5f7896'], ['#b8664a', '#7c96b2'], ['#5b6f86', '#9ab8d8'], ['#c9b48e', '#6d87a3'], ['#2c3440', '#87a9cf'], ['#e7dccb', '#8aa0b8'], ['#9a4f3c', '#7f98b4']];
  reseed(31);
  let z = -260;
  while (z < 260) {
    const w = 18 + rnd() * 16, d = 20 + rnd() * 14, h = 40 + rnd() * 110, [base, glass] = FACES[Math.floor(rnd() * FACES.length)];
    const mat = facade(base, glass, { cols: 5 + Math.floor(rnd() * 4), rows: Math.round(h / 4.2), seedN: Math.floor(rnd() * 50) });
    const t = add(g, new THREE.BoxGeometry(d, h, w), mat, [AVENUE_X - 13 - d / 2 - 2, h / 2, z + w / 2]);
    // Setbacks and crowns on some.
    if (rnd() > 0.5) add(g, new THREE.BoxGeometry(d * 0.7, h * 0.25, w * 0.7), mat, [t.position.x, h + h * 0.125, z + w / 2]);
    if (rnd() > 0.6) add(g, new THREE.BoxGeometry(d * 0.35, 6 + rnd() * 10, w * 0.35), new THREE.MeshStandardMaterial({ color: '#d8d2c4', roughness: 0.6 }), [t.position.x, h * (t.scale.y) + 4, z + w / 2]);
    z += w + 1.5;
  }
  // Taller towers behind, and the far skyline to the north.
  for (let k = 0; k < 40; k++) {
    const [base, glass] = FACES[Math.floor(rnd() * FACES.length)], h = 90 + rnd() * 260, w = 20 + rnd() * 20;
    const x = AVENUE_X - 90 - rnd() * 260, zz = -380 + rnd() * 760;
    add(g, new THREE.BoxGeometry(w, h, w), facade(base, glass, { rows: Math.round(h / 4.2), seedN: k + 60 }), [x, h / 2, zz]);
  }
  for (let k = 0; k < 26; k++) {
    const [base, glass] = FACES[Math.floor(rnd() * FACES.length)], h = 70 + rnd() * 220, w = 20 + rnd() * 24;
    add(g, new THREE.BoxGeometry(w, h, w), facade(base, glass, { rows: Math.round(h / 4.2), seedN: k + 120 }), [-60 + rnd() * 300, h / 2, -260 - rnd() * 260]);
  }
  // Trees: rows of round trees along the plaza's north, east and south edges.
  const crown = new THREE.IcosahedronGeometry(3.4, 2);
  const crownMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, normalMap: normalMap(128, (u, v) => noise(u * 4, v * 4, 4, 8), 5, [2, 2]), normalScale: new THREE.Vector2(1.4, 1.4) });
  const trunks = [];
  const crowns = [];
  const tint = ['#4f8a34', '#6a9a3a', '#c98a2e', '#d8a640', '#3f7a2c', '#b8662e'];   // a few already turning for autumn
  for (let k = 0; k < 13; k++) for (const [x, zz] of [[-30 + k * 5, -40], [-30 + k * 5, 40], [40, -30 + k * 5]]) {
    crowns.push({ at: [x, 6.2 + rnd(), zz], size: [1, 0.85 + rnd() * 0.2, 1], colour: new THREE.Color(tint[Math.floor(rnd() * tint.length)]) });
    trunks.push({ at: [x, 2, zz] });
  }
  const crownMesh = new THREE.InstancedMesh(crown, crownMat, crowns.length);
  const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.35, 4, 8), new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 0.9 }), trunks.length);
  const m = new THREE.Matrix4();
  crowns.forEach((c, i) => { crownMesh.setMatrixAt(i, m.compose(V(...c.at), new THREE.Quaternion(), V(...c.size))); crownMesh.setColorAt(i, c.colour); });
  trunks.forEach((c, i) => trunkMesh.setMatrixAt(i, m.compose(V(...c.at), new THREE.Quaternion(), V(1, 1, 1))));
  for (const mesh of [crownMesh, trunkMesh]) { mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); }
  return g;
}

/** A Chicago-style lamp post: black, fluted, with a lantern, and a flyer taped on (shown by the scene). */
export function buildLamp(flyerTex) {
  const g = new THREE.Group();
  const black = new THREE.MeshPhysicalMaterial({ color: '#1c1f22', roughness: 0.4, metalness: 0.6, clearcoat: 0.5 });
  add(g, turned([[0, 0], [0.32, 0], [0.32, 0.25], [0.2, 0.4], [0.13, 0.6], [0.11, 4.2], [0.16, 4.3], [0, 4.3]], 24), black);
  add(g, turned([[0, 0], [0.2, 0], [0.32, 0.55], [0.28, 0.62], [0.06, 0.8], [0, 0.85]], 24), black, [0, 4.25, 0]);
  add(g, new THREE.CylinderGeometry(0.22, 0.18, 0.5, 16), new THREE.MeshStandardMaterial({ color: '#fff4dc', roughness: 0.3 }), [0, 4.55, 0]);
  const flyer = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), new THREE.MeshStandardMaterial({ map: flyerTex, roughness: 0.8, side: THREE.DoubleSide }));
  flyer.position.set(0, 1.7, 0.125); flyer.castShadow = true; g.add(flyer);
  // A strip of tape at the top.
  add(flyer, new THREE.BoxGeometry(0.16, 0.04, 0.004), new THREE.MeshStandardMaterial({ color: '#e8e2c8', roughness: 0.6, transparent: true, opacity: 0.85 }), [0, 0.27, 0.003], false);
  return Object.assign(g, { flyer });
}

/** The flyer: bright yellow paper, the Bean drawn with a man inside and an arrow, "PUSH 7 INCHES", "SUNDAY 12:47". */
export function flyerTexture() {
  return tex(512, 683, (c, w, h) => {
    c.fillStyle = '#ffd83a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#16131f'; c.textAlign = 'center';
    c.font = '900 64px Arial Black, Arial, sans-serif'; c.fillText('FREE THE', w / 2, 92); c.fillText('MAN IN', w / 2, 160); c.fillText('THE BEAN', w / 2, 228);
    // The Bean, a little man inside, an arrow to the left.
    c.fillStyle = '#9aa4ae'; c.beginPath(); c.ellipse(w / 2 + 20, 360, 150, 82, 0, 0, TAU); c.fill();
    c.fillStyle = '#ffd83a'; c.beginPath(); c.ellipse(w / 2 + 20, 440, 70, 30, 0, Math.PI, TAU); c.fill();
    c.fillStyle = '#16131f'; c.beginPath(); c.arc(w / 2 + 20, 330, 14, 0, TAU); c.fill(); c.fillRect(w / 2 + 12, 344, 16, 34);
    c.lineWidth = 14; c.strokeStyle = '#d8261a'; c.beginPath(); c.moveTo(150, 470); c.lineTo(40, 470); c.stroke();
    c.fillStyle = '#d8261a'; c.beginPath(); c.moveTo(20, 470); c.lineTo(62, 444); c.lineTo(62, 496); c.fill();
    c.fillStyle = '#16131f'; c.font = '900 50px Arial Black, Arial, sans-serif'; c.fillText('PUSH 7 INCHES', w / 2, 560);
    c.fillStyle = '#d8261a'; c.font = '900 58px Arial Black, Arial, sans-serif'; c.fillText('SUNDAY 12:47', w / 2, 640);
  });
}

/** A yellow cab and a plain city bus, for the avenue. */
export function buildCab() {
  const g = new THREE.Group();
  const y = new THREE.MeshPhysicalMaterial({ color: '#f4c414', roughness: 0.3, clearcoat: 0.8 });
  add(g, new THREE.BoxGeometry(1.8, 0.7, 4.6), y, [0, 0.65, 0]);
  add(g, new THREE.BoxGeometry(1.6, 0.6, 2.4), y, [0, 1.25, -0.2]);
  add(g, new THREE.BoxGeometry(1.62, 0.45, 2.2), new THREE.MeshPhysicalMaterial({ color: '#203040', roughness: 0.05, clearcoat: 1 }), [0, 1.28, -0.2]);
  add(g, new THREE.BoxGeometry(0.6, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: '#ffffff' }), [0, 1.65, -0.2]);
  for (const sx of [-0.85, 0.85]) for (const sz of [-1.4, 1.4]) add(g, new THREE.CylinderGeometry(0.34, 0.34, 0.25, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.8 }), [sx, 0.34, sz]);
  return g;
}
export function buildBus() {
  const g = new THREE.Group();
  const w = new THREE.MeshPhysicalMaterial({ color: '#e8ecef', roughness: 0.35, clearcoat: 0.6 });
  add(g, new THREE.BoxGeometry(2.5, 2.9, 12), w, [0, 1.75, 0]);
  add(g, new THREE.BoxGeometry(2.52, 1.0, 11.4), new THREE.MeshPhysicalMaterial({ color: '#1c2a38', roughness: 0.05, clearcoat: 1 }), [0, 2.3, 0]);
  add(g, new THREE.BoxGeometry(2.54, 0.35, 12), new THREE.MeshStandardMaterial({ color: '#2a6ab8', roughness: 0.5 }), [0, 1.1, 0]);
  for (const sx of [-1.15, 1.15]) for (const sz of [-4, 4]) add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.8 }), [sx, 0.5, sz]);
  return g;
}
