/* Vehicles for the Hammersmith Bridge Short: side profiles extruded with rounded edges, dark glass, real wheels, lamps.
 * Each faces +x, is about 1.8 m wide (z), and stands on y = 0. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { tex, roughMap } from './sky.js';

const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
const paintMat = (c, rough = 0.5) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.12, specularIntensity: 0.6, envMapIntensity: 0.9 });
const GLASS = new THREE.MeshPhysicalMaterial({ color: '#10161c', roughness: 0.04, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3 });
const TYRE = new THREE.MeshStandardMaterial({ color: '#121212', roughness: 0.92 });
const RIM = new THREE.MeshStandardMaterial({ color: '#b9bdc1', metalness: 1, roughness: 0.3 });
const DARK = new THREE.MeshStandardMaterial({ color: '#1a1b1d', roughness: 0.6 });
const HEAD = new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#fff1c4', emissiveIntensity: 0.6, roughness: 0.2 });
const TAIL = new THREE.MeshStandardMaterial({ color: '#b01414', emissive: '#ff1a1a', emissiveIntensity: 0.55, roughness: 0.3 });
const PLATE_F = new THREE.MeshStandardMaterial({ color: '#f4f4ee', roughness: 0.5 }), PLATE_R = new THREE.MeshStandardMaterial({ color: '#f0c419', roughness: 0.5 });
const shape = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const extrude = (pts, depth, bevel = 0.07) => new THREE.ExtrudeGeometry(shape(pts), { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 6 }).translate(0, 0, -(depth - bevel * 2) / 2);

function wheel(parent, x, z, r = 0.34, w = 0.24) {
  const g = new THREE.Group(); g.position.set(x, r, z); parent.add(g);
  put(g, new THREE.CylinderGeometry(r, r, w, 28).rotateX(Math.PI / 2), TYRE, 0, 0, 0);
  put(g, new THREE.CylinderGeometry(r * 0.66, r * 0.66, w + 0.02, 24).rotateX(Math.PI / 2), RIM, 0, 0, 0, false);
  put(g, new THREE.CylinderGeometry(r * 0.2, r * 0.2, w + 0.05, 12).rotateX(Math.PI / 2), DARK, 0, 0, 0, false);
  return g;
}
/** Lamps and number plates on the nose (+x) and tail (-x) of a body of length L, width W. */
function lamps(g, L, W, yHead, yTail, yPlate = 0.55) {
  for (const s of [-1, 1]) {
    put(g, new RoundedBoxGeometry(0.1, 0.16, 0.34, 2, 0.04), HEAD, L / 2 - 0.02, yHead, s * (W / 2 - 0.3), false);
    put(g, new RoundedBoxGeometry(0.08, 0.15, 0.3, 2, 0.03), TAIL, -L / 2 + 0.02, yTail, s * (W / 2 - 0.25), false);
  }
  put(g, new THREE.BoxGeometry(0.03, 0.12, 0.5), PLATE_F, L / 2 + 0.005, yPlate, 0, false);
  put(g, new THREE.BoxGeometry(0.03, 0.12, 0.5), PLATE_R, -L / 2 - 0.005, yPlate, 0, false);
}

/** The shared car: lower body, cabin (glass) and wheels from two profiles. */
function car({ L, W, body, cabin, glass, colour, wheels, wr = 0.34, yHead = 0.62, yTail = 0.7 }) {
  const g = new THREE.Group();
  put(g, extrude(body, W), paintMat(colour));
  put(g, extrude(cabin, W - 0.08, 0.05), paintMat(colour));
  // Glass: slightly wider than the cabin so it shows on both sides, like windows set in the body.
  put(g, extrude(glass, W + 0.02, 0.02), GLASS, 0, 0, 0, false);
  wheels.forEach(([x]) => [-1, 1].forEach((s) => wheel(g, x, s * (W / 2 - 0.1), wr)));
  lamps(g, L, W, yHead, yTail);
  // Wing mirrors and a dark under-skirt.
  for (const s of [-1, 1]) put(g, new RoundedBoxGeometry(0.1, 0.1, 0.16, 2, 0.03), paintMat(colour), L * 0.16, body[body.length - 3]?.[1] ?? 0.9, s * (W / 2 + 0.06), false);
  put(g, new THREE.BoxGeometry(L * 0.92, 0.12, W - 0.1), DARK, 0, 0.2, 0, false);
  return g;
}

export function buildHatch(colour = '#5b7fa6') {
  const L = 4.0;
  return car({ L, W: 1.75, colour, wheels: [[1.25], [-1.2]], yHead: 0.66,
    body: [[-2.0, 0.3], [2.0, 0.3], [2.02, 0.62], [1.7, 0.85], [0.9, 0.93], [-1.9, 0.95], [-2.0, 0.7]],
    cabin: [[0.85, 0.93], [0.25, 1.46], [-1.35, 1.46], [-1.9, 0.95]],
    glass: [[0.74, 0.97], [0.3, 1.41], [-1.3, 1.41], [-1.72, 0.97]] });
}
export function buildSaloon(colour = '#9a9ea3') {
  const L = 4.7;
  return car({ L, W: 1.82, colour, wheels: [[1.45], [-1.45]], yHead: 0.66,
    body: [[-2.35, 0.3], [2.35, 0.3], [2.37, 0.62], [2.0, 0.84], [1.1, 0.92], [-2.0, 0.98], [-2.35, 0.84]],
    cabin: [[1.0, 0.92], [0.3, 1.42], [-1.0, 1.42], [-1.7, 0.98]],
    glass: [[0.88, 0.96], [0.34, 1.37], [-0.96, 1.37], [-1.55, 0.98]] });
}
export function buildVan(colour = '#f1f1ec') {
  const L = 5.0;
  const g = car({ L, W: 1.95, colour, wheels: [[1.5], [-1.55]], wr: 0.36, yHead: 0.8, yTail: 0.95,
    body: [[-2.5, 0.32], [2.5, 0.32], [2.52, 0.7], [2.15, 0.98], [1.3, 1.05], [-2.5, 1.05]],
    cabin: [[1.3, 1.05], [0.95, 1.9], [-2.5, 2.2], [-2.5, 1.05]],
    glass: [[1.2, 1.1], [0.96, 1.78], [0.35, 1.78], [0.35, 1.1]] });
  return g;
}
/** A London black cab: tall cabin, the yellow roof light, the luggage space beside the driver. */
export function buildTaxi() {
  const L = 4.5, g = car({ L, W: 1.8, colour: '#101114', wheels: [[1.42], [-1.35]], yHead: 0.68,
    body: [[-2.25, 0.3], [2.25, 0.3], [2.27, 0.64], [1.75, 0.9], [1.3, 0.95], [-2.15, 0.98], [-2.25, 0.8]],
    cabin: [[1.2, 0.95], [0.95, 1.55], [-1.8, 1.6], [-2.1, 0.98]],
    glass: [[1.08, 1.0], [0.9, 1.47], [-1.72, 1.5], [-1.95, 1.0]] });
  put(g, new RoundedBoxGeometry(0.34, 0.14, 0.62, 2, 0.04), new THREE.MeshStandardMaterial({ color: '#ffd95a', emissive: '#ffb81f', emissiveIntensity: 0.9, roughness: 0.3 }), 0.5, 1.68, 0, false);
  return g;
}
/** A red double-decker: two rows of windows, a white stripe, destination blind, a stair window at the back. */
export function buildBus() {
  const g = new THREE.Group(), L = 10.8, W = 2.5, H = 4.3;
  const red = paintMat('#c1121f', 0.3);
  put(g, new RoundedBoxGeometry(L, H, W, 4, 0.22), red, 0, 0.5 + H / 2, 0);
  const win = (y, hh, x0, x1) => put(g, new THREE.BoxGeometry(x1 - x0, hh, W + 0.04), GLASS, (x0 + x1) / 2, y, 0, false);
  win(1.95, 0.95, -4.9, 4.2); win(3.9, 0.95, -4.9, 4.3);
  // Window pillars: thin red posts over the glass.
  for (let x = -4.4; x < 4.3; x += 1.3) { put(g, new THREE.BoxGeometry(0.1, 0.98, W + 0.06), red, x, 1.95, 0, false); put(g, new THREE.BoxGeometry(0.1, 0.98, W + 0.06), red, x, 3.9, 0, false); }
  put(g, new THREE.BoxGeometry(L - 0.2, 0.22, W + 0.05), new THREE.MeshStandardMaterial({ color: '#ecebe4', roughness: 0.5 }), 0, 2.9, 0, false);
  // Windscreen and the destination blind.
  put(g, new THREE.BoxGeometry(0.08, 1.0, W - 0.3), GLASS, L / 2 + 0.01, 1.95, 0, false);
  put(g, new THREE.BoxGeometry(0.08, 0.9, W - 0.3), GLASS, L / 2 + 0.01, 3.9, 0, false);
  put(g, new THREE.BoxGeometry(0.06, 0.26, 1.5), new THREE.MeshStandardMaterial({ color: '#201406', emissive: '#ff9a1a', emissiveIntensity: 0.8 }), L / 2 + 0.02, 3.25, 0, false);
  [-3.7, 3.2].forEach((x) => [-1, 1].forEach((s) => wheel(g, x, s * (W / 2 - 0.05), 0.5, 0.32)));
  lamps(g, L, W, 0.95, 1.0, 0.75);
  put(g, new THREE.BoxGeometry(L * 0.96, 0.2, W - 0.1), DARK, 0, 0.5, 0, false);
  return g;
}

/** A bicycle with a rider-sized frame, facing +x, for the walkers' ending. */
export function buildBike(colour = '#c0392b') {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: colour, metalness: 0.5, roughness: 0.35 });
  for (const x of [-0.55, 0.55]) { put(g, new THREE.TorusGeometry(0.33, 0.025, 8, 28).rotateY(Math.PI / 2), TYRE, x, 0.36, 0, false); put(g, new THREE.TorusGeometry(0.31, 0.008, 4, 20).rotateY(Math.PI / 2), RIM, x, 0.36, 0, false); }
  const bar = (a, b, r = 0.016) => { const d = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 8), m); c.position.set(...a).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); c.castShadow = true; g.add(c); };
  bar([-0.55, 0.36, 0], [-0.1, 0.38, 0]); bar([-0.1, 0.38, 0], [0.38, 0.72, 0]); bar([-0.55, 0.36, 0], [-0.18, 0.74, 0]); bar([-0.18, 0.74, 0], [0.38, 0.72, 0]); bar([-0.1, 0.38, 0], [-0.18, 0.74, 0]); bar([0.38, 0.72, 0], [0.55, 0.36, 0]); bar([0.38, 0.72, 0], [0.34, 0.88, 0]); bar([0.34, 0.88, 0], [0.3, 0.9, 0.2]); bar([0.34, 0.88, 0], [0.3, 0.9, -0.2]);
  put(g, new THREE.BoxGeometry(0.2, 0.04, 0.1), DARK, -0.22, 0.78, 0, false);
  return g;
}
