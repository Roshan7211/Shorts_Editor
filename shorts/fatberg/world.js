/*
 * The world of "Planet Sewer: the fatberg", in metres, y up. Separate sets, out of sight of each other:
 *  - BATH (origin): a bright bathroom in a London terrace: the loo, a pedal bin, tiles, a window.
 *  - the soil pipe: from the loo down, twisting, out through the side of the sewer (pipeCurve).
 *  - SEWER: an egg-shaped Victorian brick sewer running along z, its floor at y = SEWER.y, a teal channel, and the
 *    fatberg filling it from z = FAT.z0 to FAT.z1, studded with wipes.
 *  - HUNT: a cramped round sewer 1.2 m high, the fatberg's end, workers with jet hoses.
 *  - STREET: Whitechapel Road in the sun, its surface able to fade so the sewer and fatberg show beneath; a ghost
 *    Tower Bridge to measure it against; red double-deckers.
 *  - MUSEUM: a gallery with a glass case on a plinth.
 */
import * as THREE from 'three';
import { add, noise, normalMap, once, tex } from './real.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export const std = (color, rough = 0.7, metal = 0) => once(`std|${color}|${rough}|${metal}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));

export const BATH = V(0, 0, 0);
export const SEWER = { y: -16, w: 1.35, h: 3.1, z0: 25, z1: -90 };
export const FAT = { z0: -24, z1: -70 };
export const HUNT = V(80, -16, 0), HUNT_R = 0.62;
export const STREET = V(3000, 0, 0), STREET_DEPTH = -7;
export const MUSEUM = V(-3000, 0, 0);

/* --------------------------------------------------------------- textures --- */

const tiles = (base, grout, n = 8) => tex(512, 512, (c, w, h) => { c.fillStyle = grout; c.fillRect(0, 0, w, h); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 0.94 + ((x * 7 + y * 13) % 5) * 0.015; const col = new THREE.Color(base).multiplyScalar(v); c.fillStyle = `#${col.getHexString()}`; c.fillRect(x * w / n + 3, y * h / n + 3, w / n - 6, h / n - 6); } });
export const brickTex = () => once('sewerBrick', () => tex(512, 512, (c, w, h) => {
  c.fillStyle = '#5a4436'; c.fillRect(0, 0, w, h);
  for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const v = 0.75 + rnd() * 0.4; c.fillStyle = `rgb(${150 * v | 0},${78 * v | 0},${52 * v | 0})`; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); }
  c.fillStyle = 'rgba(40,60,50,.35)'; c.fillRect(0, h * 0.82, w, h * 0.18);   // a damp tide mark low down
}, { repeat: [10, 3] }));
const fatTex = () => once('fatTex', () => tex(512, 512, (c, w, h) => {
  c.fillStyle = '#c9b48a'; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 900; k++) { const x = rnd() * w, y = rnd() * h, r = 3 + rnd() * 14; c.fillStyle = ['rgba(150,128,90,.5)', 'rgba(220,206,170,.6)', 'rgba(120,104,70,.45)', 'rgba(200,190,150,.5)', 'rgba(170,150,60,.35)'][k % 5]; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
}, { repeat: [3, 3] }));
const wipeTex = () => once('wipeTex', () => tex(256, 256, (c, w, h) => {
  c.fillStyle = '#f7f6f1'; c.fillRect(0, 0, w, h);
  c.strokeStyle = 'rgba(160,170,180,.5)'; c.lineWidth = 2;
  for (let k = -8; k < 16; k++) { c.beginPath(); c.moveTo(k * 24, 0); c.lineTo(k * 24 + h, h); c.stroke(); c.beginPath(); c.moveTo(k * 24 + h, 0); c.lineTo(k * 24, h); c.stroke(); }
}));
export const wipeMat = (dirty = 0) => once(`wipe|${dirty}`, () => new THREE.MeshStandardMaterial({ map: wipeTex(), roughness: 0.85, side: THREE.DoubleSide, color: new THREE.Color('#ffffff').lerp(new THREE.Color('#bfae86'), dirty) }));

/** A wet wipe: a soft quilted square, gently crumpled. */
export function buildWipe(size = 0.18, dirty = 0) {
  const geo = new THREE.PlaneGeometry(size, size * 1.1, 10, 10), p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k); p.setZ(k, Math.sin(x * 30) * 0.008 + Math.cos(y * 26) * 0.006 + (x * x + y * y) * 0.6); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, wipeMat(dirty)); m.castShadow = true;
  return m;
}

/* --------------------------------------------------------------- bathroom --- */

export function buildBathroom() {
  const g = new THREE.Group(); g.position.copy(BATH);
  const porc = new THREE.MeshPhysicalMaterial({ color: '#e4ded2', roughness: 0.3, clearcoat: 0.5, side: THREE.DoubleSide });
  // Floor (black-and-white Victorian tiles), back and side walls (mint metro tiles).
  add(g, new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.4, map: tex(256, 256, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#1f2328' : '#b8603e'; c.fillRect(x * 32, y * 32, 32, 32); } }, { repeat: [4, 4] }) }), [0, 0, 0.8], false).receiveShadow = true;
  const metro = new THREE.MeshStandardMaterial({ roughness: 0.25, map: tex(512, 512, (c, w, h) => { c.fillStyle = '#6f8a80'; c.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { c.fillStyle = '#9fd6c4'; c.fillRect(x * 128 + (y % 2) * 64 + 3, y * 32 + 3, 122, 26); } }, { repeat: [3, 3] }) });
  add(g, new THREE.PlaneGeometry(4, 2.6), metro, [0, 1.3, -0.5], false).receiveShadow = true;
  const side = add(g, new THREE.PlaneGeometry(4, 2.6), metro, [-1.1, 1.3, 0.8], false); side.rotation.y = Math.PI / 2; side.receiveShadow = true;
  // A window high in the back wall, bright with daylight.
  add(g, new THREE.PlaneGeometry(0.8, 0.7), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#d9ecff', emissiveIntensity: 1.0 }), [0.5, 1.95, -0.49], false);
  for (const [w, h, x, y] of [[0.9, 0.06, 0.5, 2.32], [0.9, 0.06, 0.5, 1.58], [0.06, 0.8, 0.07, 1.95], [0.06, 0.8, 0.93, 1.95], [0.04, 0.7, 0.5, 1.95]]) add(g, new THREE.BoxGeometry(w, h, 0.05), std('#f4f2ec', 0.5), [x, y, -0.47], false);
  // The loo: pedestal, bowl, seat, lid up, cistern, chrome handle; water in the bowl.
  const loo = new THREE.Group(); loo.position.set(0, 0, -0.1); g.add(loo);
  add(loo, new THREE.LatheGeometry([[0.12, 0], [0.11, 0.1], [0.1, 0.25], [0.15, 0.33], [0.2, 0.38], [0.21, 0.4]].map(([r, y]) => new THREE.Vector2(r, y)), 32), porc).scale.set(1, 1, 1.25);
  add(loo, new THREE.CircleGeometry(0.15, 28).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#a9d8e6', roughness: 0.05, transmission: 0, clearcoat: 1 }), [0, 0.3, 0.02], false).scale.set(1, 1, 1.25);
  add(loo, new THREE.TorusGeometry(0.19, 0.025, 10, 32).rotateX(Math.PI / 2), porc, [0, 0.415, 0.02]).scale.set(1, 1.25, 1);
  const lid = add(loo, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 32), porc, [0, 0.62, -0.2]); lid.rotation.x = -1.35; lid.scale.set(1, 1, 1.2);
  add(loo, new THREE.BoxGeometry(0.42, 0.42, 0.18), porc, [0, 0.68, -0.33]);
  add(loo, new THREE.BoxGeometry(0.44, 0.03, 0.2), porc, [0, 0.905, -0.33]);
  add(loo, new THREE.BoxGeometry(0.07, 0.025, 0.04), std('#c9ced2', 0.15, 1), [0.16, 0.83, -0.22]);
  // A pedal bin beside it: brushed steel, a black pedal, a lid that can open.
  const bin = new THREE.Group(); bin.position.set(0.58, 0, 0.05); g.add(bin);
  add(bin, new THREE.CylinderGeometry(0.13, 0.12, 0.34, 28), std('#c0392b', 0.35, 0.3), [0, 0.17, 0]);
  add(bin, new THREE.BoxGeometry(0.1, 0.02, 0.08), std('#1b1b1b', 0.6), [0, 0.02, 0.15]);
  const binLid = new THREE.Group(); binLid.position.set(0, 0.345, -0.13); bin.add(binLid);
  add(binLid, new THREE.CylinderGeometry(0.135, 0.135, 0.025, 28), std('#a8302a', 0.3, 0.3), [0, 0, 0.13]);
  // A bath mat in front of the loo, and a rubber duck on the cistern.
  add(g, new THREE.BoxGeometry(0.62, 0.015, 0.42), new THREE.MeshStandardMaterial({ roughness: 0.95, map: tex(128, 96, (c, w, h) => { c.fillStyle = '#e8743a'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a7f8a'; for (let y = 6; y < h; y += 18) c.fillRect(0, y, w, 7); }) }), [0.05, 0.008, 0.42]);
  const duck = new THREE.Group(); duck.position.set(-0.12, 0.93, -0.38); g.add(duck);
  add(duck, new THREE.SphereGeometry(0.045, 14, 10), std('#ffd23a', 0.4), [0, 0.03, 0]).scale.set(1.2, 0.8, 1);
  add(duck, new THREE.SphereGeometry(0.028, 12, 10), std('#ffd23a', 0.4), [0.03, 0.075, 0]);
  add(duck, new THREE.ConeGeometry(0.012, 0.025, 8).rotateZ(-Math.PI / 2), std('#f07a1a', 0.5), [0.062, 0.072, 0]);
  // A sink with a mirror and a pot plant, for life.
  add(g, new THREE.BoxGeometry(0.5, 0.15, 0.4), porc, [-0.75, 0.82, -0.25]);
  add(g, new THREE.CylinderGeometry(0.05, 0.07, 0.75, 16), porc, [-0.75, 0.38, -0.3]);
  add(g, new THREE.PlaneGeometry(0.45, 0.6), new THREE.MeshStandardMaterial({ color: '#cfe3ea', roughness: 0.05, metalness: 0.8 }), [-0.75, 1.4, -0.49], false);
  add(g, new THREE.CylinderGeometry(0.07, 0.06, 0.12, 16), std('#c8603a', 0.7), [-0.95, 0.96, -0.35]);
  for (let k = 0; k < 6; k++) add(g, new THREE.SphereGeometry(0.05, 10, 8), std('#3f8a3a', 0.8), [-0.95 + Math.cos(k) * 0.04, 1.05 + (k % 3) * 0.03, -0.35 + Math.sin(k) * 0.04]);
  // A toilet roll on the wall, a towel.
  add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.11, 18).rotateZ(Math.PI / 2), std('#ffffff', 0.9), [-0.45, 0.62, -0.42]);
  add(g, new THREE.BoxGeometry(0.4, 0.55, 0.03), std('#e8743a', 0.9), [-1.08, 1.1, 0.4]).rotation.y = Math.PI / 2;
  return Object.assign(g, { binLid, loo });
}

/** A hand in a navy jumper sleeve, its fingers able to open: hold(p) 0 pinched shut, 1 open. */
export function buildHand(skin = '#e8b48f') {
  const g = new THREE.Group(), sk = new THREE.MeshPhysicalMaterial({ color: skin, roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#ffd8c8') });
  add(g, new THREE.CapsuleGeometry(0.055, 0.5, 8, 16).rotateX(Math.PI / 2), std('#26304a', 0.85), [0, 0, 0.36]);
  add(g, new THREE.SphereGeometry(0.05, 16, 12), sk, [0, 0, 0.06]).scale.set(1.25, 0.6, 1.2);
  const fingers = [-0.033, -0.011, 0.011, 0.033].map((x) => { const f = new THREE.Group(); f.position.set(x, 0, 0.0); g.add(f); add(f, new THREE.CapsuleGeometry(0.011, 0.05, 6, 8).rotateX(Math.PI / 2), sk, [0, 0, -0.03]); return f; });
  const thumb = new THREE.Group(); thumb.position.set(0.05, -0.01, 0.05); g.add(thumb); add(thumb, new THREE.CapsuleGeometry(0.013, 0.04, 6, 8).rotateX(Math.PI / 2), sk, [0, 0, -0.03]);
  function hold(p) { fingers.forEach((f, k) => { f.rotation.x = 0.9 * (1 - p) + 0.05 * k; }); thumb.rotation.y = -0.6 * (1 - p); }
  hold(0);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return Object.assign(g, { hold });
}

/* ------------------------------------------------------------ the soil pipe --- */

/** The pipe's centre line: down from the bowl, twisting, out through the sewer's side wall. */
export const pipeCurve = new THREE.CatmullRomCurve3([
  V(0, 0.27, -0.08), V(0, 0.1, -0.25), V(0, -1.2, -0.5), V(0.9, -3.2, -1.2), V(-0.7, -5.6, -2.6), V(0.8, -8.1, -4.4), V(-0.4, -10.6, -6.0), V(1.0, -12.4, -7.6), V(1.7, -13.9, -8.8), V(1.2, SEWER.y + 1.35, -9.4),
], false, 'catmullrom', 0.5);
export const PIPE_R = 0.16;
export function buildPipe() {
  const g = new THREE.Group();
  const inside = new THREE.MeshStandardMaterial({ side: THREE.BackSide, roughness: 0.6, map: tex(256, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#5f5850'); gr.addColorStop(0.55, '#4a3a2e'); gr.addColorStop(1, '#33281f'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(200,150,90,.25)'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 4); }, { repeat: [60, 1] }) });
  add(g, new THREE.TubeGeometry(pipeCurve, 400, PIPE_R, 24), inside, [0, 0, 0], false).receiveShadow = false;
  // Rings of light every few metres, so the ride reads as speed.
  const L = pipeCurve.getLength();
  for (let d = 1.2; d < L - 1; d += 1.6) { const u = d / L, p = pipeCurve.getPointAt(u), t = pipeCurve.getTangentAt(u); const r = add(g, new THREE.TorusGeometry(PIPE_R * 0.98, 0.012, 6, 24), new THREE.MeshStandardMaterial({ color: '#000000', emissive: ['#7fe0ff', '#ffd27a'][Math.round(d / 1.6) % 2], emissiveIntensity: 1.3 }), [p.x, p.y, p.z], false); r.lookAt(p.clone().add(t)); }
  return Object.assign(g, { length: L });
}

/* ---------------------------------------------------------------- the sewer --- */

/** The egg-shaped cross-section, widest above the middle, narrow at the invert. */
function eggShape(w, h) {
  const s = new THREE.Shape(), n = 40;
  for (let k = 0; k <= n; k++) { const a = (k / n) * TAU, x = Math.cos(a) * w, y0 = Math.sin(a); const y = (y0 > 0 ? y0 * 0.48 : y0 * 0.52) * h + h * 0.52; const xx = y0 < 0 ? x * (1 + y0 * 0.45) : x; k ? s.lineTo(xx, y) : s.moveTo(xx, y); }
  return s;
}
export function buildSewer() {
  const g = new THREE.Group(); g.position.set(0, SEWER.y, 0);
  const len = SEWER.z0 - SEWER.z1;
  // The brick barrel: the egg section extruded along z, seen from inside.
  const geo = new THREE.ExtrudeGeometry(eggShape(SEWER.w, SEWER.h), { depth: len, bevelEnabled: false, curveSegments: 40 });
  geo.translate(0, 0, -len + SEWER.z0 - 0); geo.scale(1, 1, 1);
  const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.5, uv.getY(k) * 0.5);
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.8, side: THREE.BackSide, normalMap: normalMap(256, (u, v) => noise(u * 16, v * 32, 3, 8), 1.4, [10, 3]), normalScale: new THREE.Vector2(0.4, 0.4) });
  const barrel = add(g, geo, brick, [0, 0, 0], false); barrel.receiveShadow = true;
  // The channel of water along the bottom, teal and slowly moving.
  const water = new THREE.MeshPhysicalMaterial({ color: '#2d6f6a', roughness: 0.15, metalness: 0, clearcoat: 0.6, envMapIntensity: 0.4, normalMap: normalMap(256, (u, v) => noise(u * 4, v * 4, 4, 8), 2.5, [2, 30]), normalScale: new THREE.Vector2(0.3, 0.3) });
  add(g, new THREE.PlaneGeometry(SEWER.w * 1.1, len).rotateX(-Math.PI / 2), water, [0, 0.42, SEWER.z0 - len / 2], false).receiveShadow = true;
  // A worker's walkway ledge, rusty rungs, and old lamps every 12 m (warm, dim).
  add(g, new THREE.BoxGeometry(0.45, 0.12, len), std('#6b5a4c', 0.85), [-SEWER.w + 0.42, 0.95, SEWER.z0 - len / 2]);
  const lamps = [];
  for (let z = SEWER.z0 - 6; z > SEWER.z1 + 4; z -= 12) {
    add(g, new THREE.BoxGeometry(0.18, 0.12, 0.12), std('#2a2a2a', 0.5, 0.5), [-SEWER.w + 0.12, 2.3, z]);
    add(g, new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffb45a', emissiveIntensity: 2.2 }), [-SEWER.w + 0.2, 2.25, z], false);
    const l = new THREE.PointLight('#ffae55', 3.2, 9, 1.6); l.position.set(-SEWER.w + 0.45, 2.2, z); g.add(l); lamps.push(l);
  }
  // The pipe's mouth in the right-hand wall, where the ride comes out.
  add(g, new THREE.TorusGeometry(PIPE_R + 0.03, 0.04, 8, 24).rotateY(Math.PI / 2), std('#3a3530', 0.6, 0.4), [SEWER.w - 0.1, 1.35, -9.4]);
  return Object.assign(g, { water, lamps });
}

/** The fatberg: a lumpy wall of fat filling the sewer, wipes stuck all over its face. */
export function buildFatberg({ length = FAT.z0 - FAT.z1, w = SEWER.w * 0.96, h = SEWER.h * 0.9, front = 0, wipes = 140 } = {}) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.45, vertexColors: true, clearcoat: 0.55, clearcoatRoughness: 0.35 });
  // The body: a plug that fills the pipe: a capsule with a rounded face, built to size, then lumped with noise.
  const r = Math.min(w, length / 2), hh = h / 2;
  const geo = new THREE.CapsuleGeometry(1, Math.max(0.01, length / r - 2), 24, 56).rotateX(Math.PI / 2);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let k = 0; k < p.count; k++) {
    v.fromBufferAttribute(p, k);
    const n = noise(v.x * 2.4 + 7, v.y * 2.4 + v.z * 0.7, 4, 8) * 0.12 + noise(v.x * 7, v.y * 7 + v.z * 3, 3, 8) * 0.05;
    const capOut = Math.max(0, Math.min(1, Math.abs(v.z) - (length / r - 2) / 2)) * Math.sign(v.z);   // how far into a rounded end (0 along the sides)
    p.setXYZ(k, v.x * w * (1 + n), hh + v.y * hh * (1 + n), front - length / 2 + v.z * r + n * 0.6 * r * capOut);
  }
  geo.computeVertexNormals();
  // Mottled: greasy grey-beige with darker grime and yellow fat patches.
  const cols = [], cA = new THREE.Color('#a39676'), cB = new THREE.Color('#544a3a'), cC = new THREE.Color('#c9b05a'), cc = new THREE.Color();
  for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const a = noise(x * 3 + 2, y * 3 + z * 1.5, 3, 8) * 0.5 + 0.5, b = noise(x * 9, y * 9 + z * 4, 2, 8) * 0.5 + 0.5; cc.copy(cA).lerp(cB, Math.max(0, a - 0.35) * 1.3).lerp(cC, Math.max(0, b - 0.62) * 1.8); cols.push(cc.r, cc.g, cc.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const body = add(g, geo, mat, [0, 0, 0]);
  // Wipes stuck all over its rounded face and along its sides, each lying on the surface.
  const wg = new THREE.PlaneGeometry(0.2, 0.22, 4, 4); { const q = wg.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.sin(q.getX(k) * 20) * 0.015); wg.computeVertexNormals(); }
  const inst = new THREE.InstancedMesh(wg, wipeMat(0.5), wipes); inst.castShadow = true; inst.receiveShadow = true;
  const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), spin = new THREE.Quaternion(), Z = V(0, 0, 1), sc = Math.min(1, w / 1.2);
  for (let k = 0; k < wipes; k++) {
    let pos, nrm;
    if (k < wipes * 0.65) {
      // On the face: a point on the front half of the rounded cap.
      let ux, uy, uz; do { ux = rnd() * 2 - 1; uy = rnd() * 2 - 1; uz = 1 - ux * ux - uy * uy; } while (uz < 0.08);
      uz = Math.sqrt(uz);
      pos = V(ux * w, hh + uy * hh, front - r + uz * r); nrm = V(ux / w, uy / hh, uz / r).normalize();
    } else {
      const a = rnd() * TAU;
      pos = V(Math.cos(a) * w, hh + Math.sin(a) * hh, front - r - rnd() * Math.max(0.01, length - 2 * r)); nrm = V(Math.cos(a) / w, Math.sin(a) / hh, 0).normalize();
    }
    pos.addScaledVector(nrm, 0.06 * sc);
    qq.setFromUnitVectors(Z, nrm); spin.setFromAxisAngle(Z, rnd() * TAU); qq.multiply(spin);
    m4.compose(pos, qq, V(1, 1, 1).multiplyScalar((0.8 + rnd() * 0.6) * sc)); inst.setMatrixAt(k, m4);
  }
  g.add(inst);
  // Lumps of set fat bulging out of its face.
  const LUMPS = Math.round(30 * sc) + 6, lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4, clearcoat: 0.5 }), LUMPS);
  lumps.castShadow = true; lumps.receiveShadow = true;
  for (let k = 0; k < LUMPS; k++) {
    let ux, uy, uz; do { ux = rnd() * 2 - 1; uy = rnd() * 2 - 1; uz = 1 - ux * ux - uy * uy; } while (uz < 0.1);
    uz = Math.sqrt(uz);
    const rr = (0.08 + rnd() * 0.18) * w;
    m4.compose(V(ux * w * 0.95, hh + uy * hh * 0.95, front - r + uz * r - rr * 0.3), qq.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)), V(rr, rr * 0.8, rr * 0.7)); lumps.setMatrixAt(k, m4);
    lumps.setColorAt(k, new THREE.Color(['#9d9072', '#8a7e62', '#b3a585', '#7d7158'][k % 4]));
  }
  g.add(lumps);
  // Rags of wipe hanging off its face, long and limp.
  const RAGS = Math.round(16 * sc) + 2, rg = new THREE.PlaneGeometry(0.14, 0.6, 2, 8).translate(0, -0.3, 0);
  { const q = rg.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.sin(q.getY(k) * 9) * 0.03); rg.computeVertexNormals(); }
  const rags = new THREE.InstancedMesh(rg, wipeMat(0.7), RAGS);
  for (let k = 0; k < RAGS; k++) {
    const ux = (rnd() * 2 - 1) * 0.85, uy = -0.2 - rnd() * 0.6, uz = Math.sqrt(Math.max(0.05, 1 - ux * ux - uy * uy));
    m4.compose(V(ux * w, hh + uy * hh, front - r + uz * r + 0.05 * sc), qq.setFromEuler(new THREE.Euler(0.15, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.3)), V(1, 0.6 + rnd() * 0.8, 1).multiplyScalar(sc)); rags.setMatrixAt(k, m4);
  }
  g.add(rags);
  return Object.assign(g, { body, wipes: inst });
}

/** The hunt: a round sewer just 1.2 m high, the fatberg's end wall, and room for kneeling workers. */
export function buildHuntTunnel() {
  const g = new THREE.Group(); g.position.copy(HUNT);
  const len = 16;
  const tube = new THREE.CylinderGeometry(HUNT_R, HUNT_R, len, 40, 1, true).rotateX(Math.PI / 2);
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(), roughness: 0.8, side: THREE.BackSide, color: '#d8c8b8' });
  add(g, tube, brick, [0, HUNT_R, -len / 2 + 4], false).receiveShadow = true;
  add(g, new THREE.PlaneGeometry(HUNT_R * 1.4, len).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#2d6f6a', roughness: 0.15, clearcoat: 0.6 }), [0, 0.12, -len / 2 + 4], false);
  const berg = buildFatberg({ length: 4, w: HUNT_R * 0.98, h: HUNT_R * 2 * 0.98, front: -5, wipes: 60 }); g.add(berg);
  const piece = buildFatberg({ length: 0.36, w: 0.2, h: 0.26, front: -3.4, wipes: 6 }); piece.position.y = 0.1; g.add(piece);
  add(g, new THREE.CircleGeometry(HUNT_R, 32), new THREE.MeshStandardMaterial({ color: '#2a201a', roughness: 0.9, side: THREE.DoubleSide }), [0, HUNT_R, 4], false);   // the tunnel behind them, into the dark
  add(g, new THREE.CircleGeometry(HUNT_R, 32), new THREE.MeshStandardMaterial({ color: '#2a201a', roughness: 0.9, side: THREE.DoubleSide }), [0, HUNT_R, -11.9], false);
  return Object.assign(g, { berg, piece });
}

/* ---------------------------------------------------------------- the street --- */

/** A London double-decker: red, two rows of dark windows, a destination blind, black wheels. */
export function buildBus() {
  const g = new THREE.Group(), red = std('#d6261c', 0.35, 0.15), glass = std('#1d2630', 0.12, 0.3);
  add(g, new THREE.BoxGeometry(2.5, 4.2, 10.8), red, [0, 2.4, 0]);
  for (const y of [1.9, 3.6]) for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.04, 0.8, 9.6), glass, [sx * 1.26, y, 0.2], false);
  add(g, new THREE.BoxGeometry(2.3, 0.8, 0.04), glass, [0, 3.6, 5.41], false); add(g, new THREE.BoxGeometry(2.3, 1.1, 0.04), glass, [0, 1.95, 5.41], false);
  add(g, new THREE.BoxGeometry(1.6, 0.3, 0.05), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffb21f', emissiveIntensity: 0.9 }), [0, 4.15, 5.42], false);
  for (const [x, z] of [[-1.15, 3.6], [1.15, 3.6], [-1.15, -3.2], [1.15, -3.2]]) add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.35, 18).rotateZ(Math.PI / 2), std('#141414', 0.8), [x, 0.5, z]);
  return g;
}
/** Whitechapel Road: a sunny street of shops, its road able to fade to show the sewer and the fatberg beneath. */
export function buildStreet() {
  const g = new THREE.Group(); g.position.copy(STREET);
  const L = 420;
  const roadM = new THREE.MeshStandardMaterial({ color: '#4a4e55', roughness: 0.9, transparent: true, opacity: 1, map: tex(256, 512, (c, w, h) => { c.fillStyle = '#4a4e55'; c.fillRect(0, 0, w, h); c.fillStyle = '#f2f2ee'; for (let y = 0; y < h; y += 64) c.fillRect(w / 2 - 4, y, 8, 34); c.fillStyle = '#e8c33a'; c.fillRect(8, 0, 8, h); c.fillRect(w - 16, 0, 8, h); }, { repeat: [1, 20] }) });
  const pavM = new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 0.9, transparent: true, opacity: 1 });
  const road = add(g, new THREE.BoxGeometry(14, 0.3, L), roadM, [0, -0.15, 0]); road.receiveShadow = true;
  const pav = [-1, 1].map((sx) => add(g, new THREE.BoxGeometry(6, 0.4, L), pavM, [sx * 10, -0.05, 0]));
  // The ground beside the street (fades with the road), and a cut-away showing the sewer and the fatberg beneath it.
  const groundM = new THREE.MeshStandardMaterial({ color: '#5f6a4c', roughness: 0.95, transparent: true, opacity: 1 });
  const ground = [-1, 1].map((sx) => add(g, new THREE.BoxGeometry(200, 0.4, L), groundM, [sx * 113, -0.2, 0], false));
  // Under the road, a dark cut-away trench of London clay, the old brick sewer in it, and the fatberg glowing inside.
  const soil = new THREE.MeshStandardMaterial({ color: '#7a5640', roughness: 0.95, map: tex(128, 256, (c, w, h) => { c.fillStyle = '#4a3326'; c.fillRect(0, 0, w, h); for (let k = 0; k < 300; k++) { c.fillStyle = ['rgba(90,62,44,.6)', 'rgba(60,40,30,.6)', 'rgba(120,90,60,.4)'][k % 3]; c.fillRect(Math.random() * w, Math.random() * h, 3 + Math.random() * 6, 2 + Math.random() * 4); } }, { repeat: [1, 8] }) });
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.5, 14, L), soil, [sx * 7.2, -7.3, 0], false);
  add(g, new THREE.BoxGeometry(14.4, 0.5, L), soil, [0, -14.3, 0], false);
  const sewerM = new THREE.MeshStandardMaterial({ color: '#b86a44', roughness: 0.8, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
  add(g, new THREE.CylinderGeometry(3.6, 3.6, 300, 40, 1, true).rotateX(Math.PI / 2), sewerM, [0, STREET_DEPTH, 0], false);
  const glowFat = new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#f2b63a', emissiveIntensity: 1.1, roughness: 0.6, map: fatTex() });
  const berg = add(g, new THREE.CapsuleGeometry(3.2, 243.6, 12, 32).rotateX(Math.PI / 2), glowFat, [0, STREET_DEPTH, 0], false);
  // Shops either side: a terrace of colourful fronts with awnings and signs.
  const names = ['BAKERY', 'CAFE', 'FABRICS', 'BAGELS', 'MARKET', 'PHONES', 'SWEETS', 'BOOKS', 'FLOWERS', 'HARDWARE', 'FRUIT', 'SHOES'];
  const fronts = ['#2a6f97', '#c0392b', '#2e8a4f', '#e2b33c', '#6d3b8c', '#1d3557', '#e07a35', '#b5654a'];
  for (const sx of [-1, 1]) for (let z = -L / 2 + 6, k = 0; z < L / 2; z += 9, k++) {
    const h = 10 + ((k * 7) % 4) * 2.5, col = fronts[(k + (sx > 0 ? 3 : 0)) % fronts.length];
    add(g, new THREE.BoxGeometry(8, h, 8.6), std(['#b8664a', '#a8573e', '#c98f6a', '#8f6a55'][k % 4], 0.85), [sx * 17, h / 2, z]);
    add(g, new THREE.BoxGeometry(0.2, 3, 7.6), std(col, 0.5), [sx * 12.95, 1.6, z]);
    add(g, new THREE.BoxGeometry(0.22, 2.2, 5), std('#22303c', 0.15, 0.2), [sx * 12.9, 1.5, z]);
    const sign = add(g, new THREE.PlaneGeometry(6.5, 0.9), new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(512, 72, (c, w, hh) => { c.fillStyle = col; c.fillRect(0, 0, w, hh); c.fillStyle = '#ffffff'; c.font = '900 50px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(names[(k + (sx > 0 ? 5 : 0)) % names.length], w / 2, hh / 2 + 2); }) }), [sx * 12.83, 3.6, z], false);
    sign.rotation.y = -sx * Math.PI / 2;
    for (let fy = 5.5; fy < h - 1; fy += 2.8) for (const dz of [-2.2, 0, 2.2]) add(g, new THREE.BoxGeometry(0.12, 1.4, 1.2), std('#2b3946', 0.15, 0.2), [sx * 12.95, fy, z + dz], false);
    if (k % 3 === 0) { add(g, new THREE.CylinderGeometry(0.15, 0.2, 4, 8), std('#5a4030', 0.9), [sx * 8.5, 2, z + 4]); add(g, new THREE.IcosahedronGeometry(2.2, 1), std('#4e8a3a', 0.85), [sx * 8.5, 5.5, z + 4]); }
  }
  // Tower Bridge drawn as a glowing blueprint, lying along the far side of the street, to measure the fatberg against.
  const ghost = new THREE.Group(); ghost.position.set(44, 0.4, -1.5); g.add(ghost);
  const gm = new THREE.LineBasicMaterial({ color: '#7fe3ff', transparent: true, opacity: 0.9 });
  const lines = (geo, x, y, z, ry = 0) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(geo), gm); l.position.set(x, y, z); l.rotation.y = ry; ghost.add(l); return l; };
  for (const z of [-30.5, 30.5]) { lines(new THREE.BoxGeometry(14, 62, 16), 0, 31, z); lines(new THREE.ConeGeometry(9, 12, 4), 0, 68, z, Math.PI / 4); for (const [px, pz] of [[-6, -7], [6, -7], [-6, 7], [6, 7]]) lines(new THREE.ConeGeometry(1.6, 7, 4), px, 65.5, z + pz, Math.PI / 4); }
  lines(new THREE.BoxGeometry(6, 4, 45), 0, 44, 0);
  lines(new THREE.BoxGeometry(12, 1.5, 244), 0, 9, 0);
  for (const sz of [-1, 1]) { const pts = [V(0, 42, sz * 38), V(0, 26, sz * 70), V(0, 12, sz * 100), V(0, 9, sz * 122)]; const c = new THREE.CatmullRomCurve3(pts).getPoints(24); ghost.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(c), gm)); }
  // And the same, drawn big and flat on the open ground beside the shops: Tower Bridge's side view in glowing lines.
  const plan = new THREE.Mesh(new THREE.PlaneGeometry(90, 244).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(512, 1388, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = '#7fe3ff'; c.fillStyle = 'rgba(127,227,255,.10)'; c.lineWidth = 10;
    const X = (m) => w - 30 - m * (w - 60) / 90, Y = (m) => h / 2 + m * h / 244;   // metres across (height) and along (length)
    for (const z of [-30.5, 30.5]) { c.fillRect(X(62), Y(z - 8), X(0) - X(62), 16 * h / 244); c.strokeRect(X(62), Y(z - 8), X(0) - X(62), 16 * h / 244); c.beginPath(); c.moveTo(X(62), Y(z - 8)); c.lineTo(X(76), Y(z)); c.lineTo(X(62), Y(z + 8)); c.stroke(); }
    c.strokeRect(X(46), Y(-22.5), X(42) - X(46), 45 * h / 244); c.strokeRect(X(10), Y(-122), X(8) - X(10), 244 * h / 244);
    for (const sz of [-1, 1]) { c.beginPath(); c.moveTo(X(42), Y(sz * 38)); c.quadraticCurveTo(X(14), Y(sz * 80), X(9), Y(sz * 122)); c.stroke(); }
    c.save(); c.translate(X(84), h / 2); c.rotate(Math.PI / 2); c.fillStyle = '#bff2ff'; c.font = '900 64px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('TOWER BRIDGE · 244 m', 0, 0); c.restore();
  }) }));
  plan.position.set(66, 0.3, -1.5); g.add(plan);
  const fatLabel = new THREE.Mesh(new THREE.PlaneGeometry(12, 160).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: tex(128, 1700, (c, w, h) => { c.clearRect(0, 0, w, h); c.save(); c.translate(w / 2, h / 2); c.rotate(Math.PI / 2); c.fillStyle = '#ffe9a8'; c.font = '900 92px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FATBERG · 250 m', 0, 0); c.restore(); }) }));
  fatLabel.position.set(-27, 0.35, 0); g.add(fatLabel);
  // A measuring line along the fatberg and the bridge's ends, so the two lengths read side by side.
  for (const z of [-122, 122]) { const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0.5, z), V(44, 0.5, z)]), gm); g.add(l); }
  return Object.assign(g, { roadM, pavM, groundM, berg, ghost, gm, plan, fatLabel, length: L });
}

/* ---------------------------------------------------------------- the museum --- */

export function buildMuseum() {
  const g = new THREE.Group(); g.position.copy(MUSEUM);
  add(g, new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#8a5a34'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = `rgba(0,0,0,${0.05 + (y % 48) / 600})`; c.fillRect(0, y, w, 2); } }, { repeat: [10, 10] }) }), [0, 0, 0], false).receiveShadow = true;
  add(g, new THREE.BoxGeometry(30, 7, 0.3), std('#1f4e5f', 0.9), [0, 3.5, -5], false);
  add(g, new THREE.BoxGeometry(0.3, 7, 30), std('#235866', 0.9), [-8, 3.5, 0], false);
  // A banner over the case.
  add(g, new THREE.PlaneGeometry(5.5, 1.3), new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(1024, 240, (c, w, h) => { c.fillStyle = '#f1c40f'; c.fillRect(0, 0, w, h); c.fillStyle = '#16131f'; c.font = '900 150px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FATBERG!', w / 2, h / 2 + 8); }) }), [0, 4.6, -4.83], false);
  // The plinth and the glass case, the exhibit inside, a label.
  add(g, new THREE.BoxGeometry(1.4, 1.0, 1.0), std('#2f4a5a', 0.6), [0, 0.5, -1.5]);
  add(g, new THREE.BoxGeometry(1.44, 0.05, 1.04), std('#c9a24a', 0.3, 0.9), [0, 1.0, -1.5]);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe6ee', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  add(g, new THREE.BoxGeometry(1.2, 0.9, 0.85), glass, [0, 1.45, -1.5], false);
  const lump = buildFatberg({ length: 0.5, w: 0.32, h: 0.42, front: 0.25, wipes: 14 }); lump.position.set(0, 1.0, -1.5); g.add(lump);
  add(g, new THREE.PlaneGeometry(0.5, 0.22), new THREE.MeshStandardMaterial({ roughness: 0.6, map: tex(400, 176, (c, w, h) => { c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#16131f'; c.font = '700 34px Georgia, serif'; c.fillText('Fatberg (piece)', 20, 60); c.font = 'italic 26px Georgia, serif'; c.fillText('Whitechapel sewer, London', 20, 110); c.fillText('Fat, oil, wet wipes', 20, 148); }) }), [0.42, 0.8, -0.99], false).rotation.x = -0.2;
  for (const x of [-1.3, 1.3]) { add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 8), std('#c9a24a', 0.3, 0.9), [x, 0.45, -0.2]); }
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 2.6, 8).rotateZ(Math.PI / 2), std('#a8262a', 0.7), [0, 0.82, -0.2]);
  const spot = new THREE.SpotLight('#fff1d8', 40, 12, 0.5, 0.5, 1.4); spot.position.set(0, 6, 1); spot.target.position.set(0, 1.2, -1.5); g.add(spot, spot.target);
  const fill = new THREE.PointLight('#ffe6c4', 8, 16, 1.4); fill.position.set(2, 4, 3); g.add(fill);
  return Object.assign(g, { lump });
}

/** Little flies: black bodies with clear wings, to crawl and buzz. */
export function buildFlies(n = 8) {
  const g = new THREE.Group(), flies = [];
  for (let k = 0; k < n; k++) {
    const f = new THREE.Group(); g.add(f);
    add(f, new THREE.SphereGeometry(0.026, 10, 8), std('#151515', 0.4), [0, 0, 0], false).scale.set(1, 0.8, 1.6);
    for (const sx of [-1, 1]) { const w = add(f, new THREE.PlaneGeometry(0.045, 0.024), new THREE.MeshStandardMaterial({ color: '#e8f2ff', transparent: true, opacity: 0.6, side: THREE.DoubleSide }), [sx * 0.026, 0.012, -0.006], false); w.rotation.x = -Math.PI / 2; }
    flies.push(f);
  }
  return Object.assign(g, { flies });
}

/** A lump hammer in a gloved hand, to knock on the fatberg. */
export function buildHammer() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.32, 10), std('#8a5a32', 0.6), [0, -0.12, 0]);
  add(g, new THREE.BoxGeometry(0.1, 0.05, 0.05), std('#4a5058', 0.35, 0.8), [0, 0.04, 0]);
  add(g, new THREE.SphereGeometry(0.05, 12, 10), std('#e8a21a', 0.7), [0, -0.22, 0]).scale.set(1, 1.3, 0.9);
  add(g, new THREE.CapsuleGeometry(0.045, 0.25, 6, 10), std('#eef0f2', 0.8), [0, -0.42, 0]);
  return g;
}

/* ------------------------------------------------------- the salmon cutaway --- */

export const RIVER = V(-6000, 0, 0);
/** A Scottish-looking river: a rocky step with a little waterfall, banks of grass and pines. */
export function buildRiver() {
  const g = new THREE.Group(); g.position.copy(RIVER);
  const water = new THREE.MeshPhysicalMaterial({ color: '#3d7f8f', roughness: 0.18, clearcoat: 0.7, normalMap: normalMap(256, (u, v) => noise(u * 4, v * 4, 4, 8), 2.5, [4, 8]), normalScale: new THREE.Vector2(0.4, 0.4) });
  add(g, new THREE.PlaneGeometry(10, 30).rotateX(-Math.PI / 2), water, [0, 0, 10], false);                    // the pool below
  add(g, new THREE.PlaneGeometry(10, 30).rotateX(-Math.PI / 2), water, [0, 1.4, -14], false);                 // the river above
  const fall = add(g, new THREE.PlaneGeometry(6, 1.45), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#bfe6ee', emissiveIntensity: 0.35, roughness: 0.3, transparent: true, opacity: 0.92, map: tex(64, 128, (c, w, h) => { c.fillStyle = '#d9eef2'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; for (let x = 0; x < w; x += 6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 2, h); c.stroke(); } }, { repeat: [8, 1] }) }), [0, 0.72, 0.9], false);
  fall.rotation.x = -0.15;
  add(g, new THREE.BoxGeometry(10, 1.4, 1.8), std('#9a948a', 0.9), [0, 0.7, -0.05]);                            // the rock step
  for (let k = 0; k < 14; k++) { const x = (k % 2 ? 1 : -1) * (3.4 + rnd() * 1.6), z = -8 + rnd() * 18; add(g, new THREE.IcosahedronGeometry(0.4 + rnd() * 0.7, 1), std(['#6b6862', '#57544e', '#7a756c'][k % 3], 0.9), [x, 0.3 + rnd() * 0.5, z]); }
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(30, 1.6, 60), std('#4f8238', 0.95), [sx * 20, 0.3, 0]);
    for (let k = 0; k < 18; k++) { const x = sx * (8 + rnd() * 14), z = -25 + rnd() * 45, h = 4 + rnd() * 5; add(g, new THREE.CylinderGeometry(0.15, 0.2, 1.5, 6), std('#5a4030', 0.9), [x, 1.6, z]); add(g, new THREE.ConeGeometry(1.1 + rnd() * 0.6, h, 8), std(['#2f5d3a', '#3a6b40', '#28513a'][k % 3], 0.85), [x, 2.2 + h / 2, z]); }
  }
  return Object.assign(g, { water });
}
/** A salmon: silver-pink body, dark back, forked tail; leap(p) arcs it up the waterfall. */
export function buildSalmon() {
  const g = new THREE.Group();
  // A tapered fish body (a lathe along x, head at +x), flattened sideways, silver-pink with a dark back.
  const geo = new THREE.LatheGeometry([[0, 0], [0.035, 0.04], [0.075, 0.14], [0.105, 0.32], [0.1, 0.46], [0.07, 0.6], [0.035, 0.68], [0, 0.71]].map(([r, y]) => new THREE.Vector2(r, y)), 24).rotateZ(-Math.PI / 2).translate(-0.36, 0, 0);
  geo.scale(1, 1, 0.62);
  const p = geo.attributes.position, cols = [], silver = new THREE.Color('#d9c4c0'), back = new THREE.Color('#3f4f5e'), c = new THREE.Color();
  for (let k = 0; k < p.count; k++) { const y = p.getY(k); c.copy(silver).lerp(back, Math.max(0, Math.min(1, (y - 0.01) / 0.07))); cols.push(c.r, c.g, c.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  add(g, geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.3, clearcoat: 0.6 }));
  const tail = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-0.2, 0.15), new THREE.Vector2(-0.13, 0), new THREE.Vector2(-0.2, -0.15)]);
  add(g, new THREE.ShapeGeometry(tail), new THREE.MeshStandardMaterial({ color: '#4a5a68', side: THREE.DoubleSide, roughness: 0.5 }), [-0.34, 0, 0]);
  const dorsal = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.1, 0), new THREE.Vector2(0.02, 0.08)]);
  add(g, new THREE.ShapeGeometry(dorsal), new THREE.MeshStandardMaterial({ color: '#4a5a68', side: THREE.DoubleSide, roughness: 0.5 }), [-0.02, 0.095, 0]);
  for (const sz of [-1, 1]) add(g, new THREE.SphereGeometry(0.016, 8, 6), std('#111111', 0.2), [0.27, 0.025, sz * 0.045]);
  return g;
}
