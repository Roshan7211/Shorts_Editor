/*
 * The places in "Bubble wrap was meant to go on your walls", in metres, each built round its own origin and set
 * far apart along x so no set sees another:
 *
 *   ROOM      x 0     today's living room, its back wall papered in bubble wrap; the sofa, a lamp, a picture
 *   SHOP_X    x 100   the 1950s workshop: the heat-sealing machine, two shower curtains feeding its rollers
 *   STORE_X   x 200   a wallpaper shop, the bubble wallpaper on display
 *   ROAD_X    x 300   a road with a bump in it, a lorry carrying the computer
 *   RADIO_X   x 400   a radio studio: ON AIR, the microphone, a box of microphones in bubble wrap
 *
 * The bubble wrap itself is `bubbleSheet`: a clear film and a grid of domes drawn as one instanced mesh, each of
 * which can be popped at its own moment (it puffs, then goes flat and crinkled).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, clamp, prog, rng } from './common3d.js';

const TAU = Math.PI * 2;
export const SHOP_X = 100, STORE_X = 200, ROAD_X = 300, RADIO_X = 400;

/* ------------------------------------------------------------------ helpers --- */

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, ry = 0, rx = 0, rz = 0 } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = cast; o.receiveShadow = receive;
  parent.add(o);
  return o;
}
const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
const tex = (w, h, draw, repeat = null) => {
  const t = canvasTexture(w, h, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
/** A sign: words on a card, drawn crisp. */
export function signTexture(lines, { w = 1024, h = 512, bg = '#fff8e8', ink = '#1d2340', font = 'Montserrat, Arial Rounded MT Bold, sans-serif', border = null } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = h * 0.06; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.1 > 0 ? h - h * 0.1 : h); }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(({ text, size, colour = ink, y, weight = 800 }) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = colour; g.fillText(text, w / 2, y); });
  });
}
const woodFloor = (base = '#c58b56') => tex(512, 512, (g, w, h) => {
  const r = rng(7);
  for (let k = 0; k < 8; k++) {
    const c = new THREE.Color(base).offsetHSL(0, 0, (r() - 0.5) * 0.08);
    g.fillStyle = `#${c.getHexString()}`; g.fillRect(0, k * h / 8, w, h / 8);
    g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 3; g.strokeRect(-2, k * h / 8, w + 4, h / 8);
    const joint = r() * w; g.beginPath(); g.moveTo(joint, k * h / 8); g.lineTo(joint, (k + 1) * h / 8); g.stroke();
    for (let s = 0; s < 6; s++) { g.strokeStyle = 'rgba(90,50,20,.12)'; g.lineWidth = 1.5; g.beginPath(); const y = k * h / 8 + r() * h / 8; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2); g.stroke(); }
  }
}, [3, 3]);

/* -------------------------------------------------------------- bubble wrap --- */

/**
 * A sheet of bubble wrap, w x h metres, in its own xy plane with the domes facing +z. `pitch` is the bubble spacing.
 * Returns the group with { n, times (Float32Array of pop moments, Infinity = never), at(i) -> {x, y}, update(t),
 * popped(t), film }. The film's colour and the domes' tint are the plastic's.
 */
export function bubbleSheet(w, h, { pitch = 0.075, r = 0.028, tint = '#e8f7ff', film = 0.22, domes = 0.5, seed = 1 } = {}) {
  const group = new THREE.Group();
  const cols = Math.max(1, Math.floor(w / pitch)), rows = Math.max(1, Math.floor(h / (pitch * 0.866)));
  const spots = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols - (j % 2); i++) spots.push({ x: -w / 2 + pitch * (i + 0.5 + (j % 2) * 0.5), y: -h / 2 + pitch * 0.866 * (j + 0.5) });
  const n = spots.length;
  const filmM = new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity: film, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const sheet = put(group, new THREE.PlaneGeometry(w, h), filmM, 0, 0, 0, { cast: false });
  const dome = new THREE.SphereGeometry(r, 18, 9, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  dome.scale(1, 1, 0.8);
  const domeM = new THREE.MeshPhysicalMaterial({ color: tint, transparent: true, opacity: domes, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.2, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(dome, domeM, n);
  mesh.castShadow = false; mesh.receiveShadow = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(mesh);
  // A popped bubble: a matte, crinkled disc of white plastic, so it reads at phone size without glowing.
  const crinkle = new THREE.CircleGeometry(r * 1.32, 9);
  { const p = crinkle.attributes.position; const rr = rng(seed + 7); for (let i = 1; i < p.count; i++) { const s = 0.82 + rr() * 0.3; p.setXY(i, p.getX(i) * s, p.getY(i) * s); } }
  const flatMesh = new THREE.InstancedMesh(crinkle, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, side: THREE.DoubleSide }), n);
  // Its discs start hidden, so its bounds would be empty: never cull it (nor the domes, whose bounds change as they pop).
  flatMesh.castShadow = false; flatMesh.receiveShadow = false; flatMesh.frustumCulled = false; mesh.frustumCulled = false;
  flatMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(flatMesh);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const times = new Float32Array(n).fill(Infinity);
  const rand = rng(seed);
  const tilt = spots.map(() => [(rand() - 0.5) * 0.6, (rand() - 0.5) * 0.6, rand() * TAU]);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  const c = new THREE.Color(), whole = new THREE.Color(tint), flat = new THREE.Color(1.35, 1.38, 1.4);
  let last = -1;
  /** `press` {x, y, r, k}: a weight on the sheet at (x, y), radius r, squashing the domes under it by k (0..1). */
  function update(t, press = null) {
    const key = press ? `${t}|${press.x}|${press.y}|${press.k}` : t;
    if (key === last) return;
    last = key;
    for (let i = 0; i < n; i++) {
      const k = clamp((t - times[i]) / 0.08);
      const puff = k < 0.35 ? 1 + 0.25 * (k / 0.35) : 1.25 - 0.17 * ((k - 0.35) / 0.65);
      const sz = k <= 0 ? 1 : k < 1 ? (k < 0.35 ? 1 + 0.15 * (k / 0.35) : 1.15 - 1.03 * ((k - 0.35) / 0.65)) : 0.12;
      e.set(k > 0 ? tilt[i][0] * k : 0, k > 0 ? tilt[i][1] * k : 0, tilt[i][2]);
      q.setFromEuler(e);
      P.set(spots[i].x, spots[i].y, 0.001);
      S.set(k > 0 ? (k < 1 ? puff : 1.16) : 1, k > 0 ? (k < 1 ? puff : 1.16) : 1, sz);
      if (press && k <= 0) { const d = Math.hypot(spots[i].x - press.x, spots[i].y - press.y); const f = press.k * clamp(1.4 - d / press.r); if (f > 0) S.set(1 + 0.22 * f, 1 + 0.22 * f, 1 - 0.62 * f); }
      m.compose(P, q, S);
      if (k >= 1) { mesh.setMatrixAt(i, ZERO); P.z = 0.004; S.set(1, 1, 1); q.setFromEuler(e.set(0, 0, tilt[i][2])); m.compose(P, q, S); flatMesh.setMatrixAt(i, m); }
      else { mesh.setMatrixAt(i, m); flatMesh.setMatrixAt(i, ZERO); }
      mesh.setColorAt(i, whole);
    }
    mesh.instanceMatrix.needsUpdate = true;
    flatMesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
  update(0);
  const popped = (t) => { let k = 0; for (let i = 0; i < n; i++) if (times[i] <= t) k++; return k; };
  return Object.assign(group, { n, times, at: (i) => spots[i], update, popped, film: sheet, domes: mesh });
}

/** A roll of bubble wrap, standing or lying: a clear cylinder with a dotted skin and a cardboard core. */
function bubbleRollTexture() {
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgba(225,244,255,0.55)'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const x = (i + 0.5 + (j % 2) * 0.5) * w / 8, y = (j + 0.5) * h / 8;
      const gr = g.createRadialGradient(x - 5, y - 5, 1, x, y, 13);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(210,236,250,.7)'); gr.addColorStop(1, 'rgba(150,190,215,.6)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, 12, 0, TAU); g.fill();
    }
  }, [6, 3]);
}
let rollMat = null;
export function bubbleRoll(len = 1.2, radius = 0.22) {
  rollMat ??= new THREE.MeshPhysicalMaterial({ map: bubbleRollTexture(), transparent: true, roughness: 0.15, clearcoat: 1, envMapIntensity: 1.5 });
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(radius, radius, len, 32), rollMat, 0, 0, 0);
  put(g, new THREE.CylinderGeometry(0.05, 0.05, len + 0.02, 16), std('#b9875a'), 0, 0, 0, { cast: false });
  return g;
}

/* --------------------------------------------------------------- the room --- */

/** Today's living room, the back wall papered in bubble wrap (z = 0, facing +z), 6 m wide, 2.6 m high. */
export function buildRoom() {
  const g = new THREE.Group();
  const WALL = '#8fd3c4';
  put(g, new THREE.PlaneGeometry(14, 10).rotateX(-Math.PI / 2), std('#ffffff', { map: woodFloor(), roughness: 0.55 }), 0, 0, 3, { cast: false });
  put(g, new THREE.PlaneGeometry(7, 2.8), std(WALL, { roughness: 0.9 }), 0, 1.4, -0.01, { cast: false });
  // Side wall, with a window full of afternoon.
  const side = new THREE.Group(); side.position.set(-3, 0, 1.5); side.rotation.y = Math.PI / 2; g.add(side);
  put(side, new THREE.PlaneGeometry(4, 2.8), std('#f3e6cf', { roughness: 0.9 }), 0, 1.4, 0, { cast: false });
  put(side, new THREE.PlaneGeometry(1.3, 1.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#bfe3ff').multiplyScalar(1.4), toneMapped: true }), 0, 1.5, 0.01, { cast: false });
  for (const [w, h, x, y] of [[1.45, 0.08, 0, 2.14], [1.45, 0.08, 0, 0.86], [0.08, 1.3, -0.68, 1.5], [0.08, 1.3, 0.68, 1.5], [0.05, 1.2, 0, 1.5]]) put(side, new THREE.BoxGeometry(w, h, 0.06), std('#ffffff', { roughness: 0.4 }), x, y, 0.03);
  for (const sx of [-1, 1]) put(side, rbox(0.38, 1.6, 0.08, 0.03), std('#e76f51', { roughness: 0.9 }), sx * 0.9, 1.4, 0.07);
  put(g, new THREE.PlaneGeometry(9, 8).rotateX(Math.PI / 2), std('#fbf7ef', { roughness: 0.9 }), 0, 2.66, 3, { cast: false });
  // Skirting and ceiling edge.
  put(g, new THREE.BoxGeometry(7, 0.1, 0.03), std('#ffffff', { roughness: 0.4 }), 0, 0.05, 0.03);
  put(g, new THREE.BoxGeometry(7, 0.08, 0.06), std('#ffffff', { roughness: 0.4 }), 0, 2.62, 0.03);
  // The wallpaper: bubble wrap, all of it.
  const sheet = bubbleSheet(5.9, 2.48, { pitch: 0.075, r: 0.028, seed: 3, film: 0.18, domes: 0.55 });
  sheet.position.set(0, 1.32, 0.02);
  g.add(sheet);
  // A picture hung on it, a little crooked: a sunset over the sea.
  const pic = new THREE.Group(); pic.position.set(-0.45, 1.75, 0.07); pic.rotation.z = -0.04; g.add(pic);
  put(pic, rbox(0.86, 0.62, 0.04, 0.012), std('#3a2a1e', { roughness: 0.5 }), 0, 0, 0);
  put(pic, new THREE.PlaneGeometry(0.74, 0.5), std('#ffffff', { roughness: 0.8, map: tex(512, 340, (c, w, h) => {
    const s = c.createLinearGradient(0, 0, 0, h * 0.6); s.addColorStop(0, '#ff8a5b'); s.addColorStop(1, '#ffd27a'); c.fillStyle = s; c.fillRect(0, 0, w, h * 0.6);
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(w * 0.5, h * 0.6, h * 0.16, Math.PI, 0); c.fill();
    const sea = c.createLinearGradient(0, h * 0.6, 0, h); sea.addColorStop(0, '#2a6f97'); sea.addColorStop(1, '#173f5f'); c.fillStyle = sea; c.fillRect(0, h * 0.6, w, h * 0.4);
    c.fillStyle = 'rgba(255,233,168,.6)'; for (let k = 0; k < 6; k++) c.fillRect(w * 0.42 + k * 3, h * (0.64 + k * 0.05), w * 0.16 - k * 6, 4);
  }) }), 0, 0, 0.022, { cast: false });
  // The sofa, mustard, with cushions.
  const sofa = new THREE.Group(); sofa.position.set(0.55, 0, 0.62); g.add(sofa);
  const fabric = std('#e9b23f', { roughness: 0.95 });
  put(sofa, rbox(2.0, 0.42, 0.86, 0.08), fabric, 0, 0.29, 0);
  put(sofa, rbox(2.0, 0.55, 0.22, 0.08), fabric, 0, 0.66, -0.34);
  for (const sx of [-1, 1]) put(sofa, rbox(0.2, 0.62, 0.86, 0.08), fabric, sx * 0.98, 0.37, 0);
  for (const sx of [-1, 1]) put(sofa, rbox(0.85, 0.16, 0.66, 0.07), std('#f2c14e', { roughness: 0.95 }), sx * 0.44, 0.56, 0.05);
  put(sofa, rbox(0.38, 0.36, 0.12, 0.06), std('#2a9d8f', { roughness: 0.95 }), -0.62, 0.78, -0.18, { rx: -0.2, rz: 0.15 });
  put(sofa, rbox(0.36, 0.34, 0.12, 0.06), std('#e76f51', { roughness: 0.95 }), 0.6, 0.78, -0.18, { rx: -0.2, rz: -0.12 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(sofa, new THREE.CylinderGeometry(0.03, 0.02, 0.1, 10), std('#3a2a1e'), sx * 0.9, 0.05, sz * 0.36);
  // A floor lamp, lit.
  const lamp = new THREE.Group(); lamp.position.set(2.1, 0, 0.45); g.add(lamp);
  put(lamp, new THREE.CylinderGeometry(0.16, 0.18, 0.03, 24), std('#2b2d42', { metalness: 0.6, roughness: 0.3 }), 0, 0.015, 0);
  put(lamp, new THREE.CylinderGeometry(0.015, 0.015, 1.45, 10), std('#2b2d42', { metalness: 0.6, roughness: 0.3 }), 0, 0.74, 0);
  put(lamp, new THREE.CylinderGeometry(0.17, 0.26, 0.3, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffcf7a', emissiveIntensity: 0.9, side: THREE.DoubleSide, roughness: 0.8 }), 0, 1.5, 0, { cast: false });
  const bulb = new THREE.PointLight('#ffcf8a', 2.2, 4, 1.6); bulb.position.set(0, 1.45, 0); lamp.add(bulb);
  // A rug, a plant, a coffee table (where the new, un-poppable kind will lie).
  put(g, new THREE.CircleGeometry(1.25, 48).rotateX(-Math.PI / 2), std('#f4f1de', { roughness: 1, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#f4f1de'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e07a5f'; c.lineWidth = 10; for (const r of [40, 80, 118]) { c.beginPath(); c.arc(w / 2, h / 2, r, 0, TAU); c.stroke(); } }) }), 0.55, 0.005, 1.65, { cast: false });
  const table = new THREE.Group(); table.position.set(0.55, 0, 1.65); g.add(table);
  put(table, rbox(1.1, 0.06, 0.6, 0.02), std('#8a5a3b', { roughness: 0.45 }), 0, 0.42, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(table, new THREE.CylinderGeometry(0.025, 0.02, 0.4, 10), std('#5c3b25'), sx * 0.48, 0.2, sz * 0.24);
  const plant = new THREE.Group(); plant.position.set(-2.75, 0, 0.6); g.add(plant);
  put(plant, new THREE.CylinderGeometry(0.2, 0.15, 0.4, 24), std('#d17b49', { roughness: 0.8 }), 0, 0.2, 0);
  const leaf = std('#3a9d5d', { roughness: 0.7 });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; put(plant, new THREE.SphereGeometry(0.16, 12, 8).scale(0.45, 1.6, 0.18), leaf, Math.cos(a) * 0.12, 0.62 + (k % 3) * 0.08, Math.sin(a) * 0.12, { ry: -a, rz: Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 }); }
  return Object.assign(g, { sheet, TABLE: table.position.clone().add(new THREE.Vector3(0, 0.45, 0)) });
}

/** The 2015 kind, which won't pop: rows of chambers joined in strips, so a squeezed one only pushes its air along. */
export function buildStrips(rows = 6, per = 8) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: '#e8f7ff', transparent: true, opacity: 0.55, roughness: 0.06, clearcoat: 1, envMapIntensity: 2.2, depthWrite: false });
  const neck = new THREE.MeshPhysicalMaterial({ color: '#e8f7ff', transparent: true, opacity: 0.4, roughness: 0.1, depthWrite: false });
  const film = put(g, new THREE.PlaneGeometry(per * 0.11 + 0.06, rows * 0.1 + 0.04).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#e8f7ff', transparent: true, opacity: 0.25, roughness: 0.2, depthWrite: false }), 0, 0.002, 0, { cast: false });
  const cells = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < per; i++) {
    const c = put(g, new THREE.SphereGeometry(0.045, 16, 10).scale(1.1, 0.55, 0.95), mat, -per * 0.055 + 0.055 + i * 0.11, 0.022, -rows * 0.05 + 0.05 + j * 0.1, { cast: false });
    cells.push({ c, i, j });
    if (i < per - 1) put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8).rotateZ(Math.PI / 2), neck, -per * 0.055 + 0.11 + i * 0.11, 0.015, -rows * 0.05 + 0.05 + j * 0.1, { cast: false });
  }
  /** Pressing chamber (pi, pj) by p: it flattens and the rest of its strip swells with the air. */
  function press(pi, pj, p) {
    cells.forEach(({ c, i, j }) => {
      if (j !== pj) { c.scale.set(1, 1, 1); return; }
      if (i === pi) c.scale.set(1 + 0.15 * p, 1 - 0.75 * p, 1 + 0.1 * p);
      else { const near = 1 / (1 + Math.abs(i - pi) * 0.6); const s = 1 + 0.35 * p * near; c.scale.set(s, s * 1.15, s); }
    });
  }
  return Object.assign(g, { press, film });
}

/* ------------------------------------------------------------- the workshop --- */

const brick = () => tex(512, 512, (g, w, h) => {
  g.fillStyle = '#d9cbb8'; g.fillRect(0, 0, w, h);
  const r = rng(11);
  const bh = h / 12, bw = w / 4;
  for (let j = 0; j < 12; j++) for (let i = -1; i < 5; i++) {
    const c = new THREE.Color('#b5523b').offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, (r() - 0.5) * 0.12);
    g.fillStyle = `#${c.getHexString()}`;
    g.fillRect(i * bw + (j % 2) * bw / 2 + 3, j * bh + 3, bw - 6, bh - 6);
  }
}, [3, 2]);

function curtainTexture(kind) {
  return tex(512, 256, (g, w, h) => {
    if (kind === 'ducks') {
      g.fillStyle = '#bfe6f5'; g.fillRect(0, 0, w, h);
      for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) {
        const x = (i + 0.5 + (j % 2) * 0.5) * w / 6, y = (j + 0.5) * h / 3;
        g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(x, y + 8, 26, 17, 0, 0, TAU); g.fill();
        g.beginPath(); g.arc(x + 18, y - 12, 13, 0, TAU); g.fill();
        g.fillStyle = '#f08a24'; g.beginPath(); g.moveTo(x + 29, y - 14); g.lineTo(x + 42, y - 10); g.lineTo(x + 29, y - 6); g.fill();
        g.fillStyle = '#1b1b1b'; g.beginPath(); g.arc(x + 21, y - 15, 2.5, 0, TAU); g.fill();
      }
    } else {
      for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ef6f6c'; g.fillRect(0, i * h / 16, w, h / 16 + 1); }
    }
  }, [2, 1]);
}

/**
 * The 1950s workshop at x = SHOP_X: the heat-sealer in the middle (its rollers across x at y 0.95, z 0), two curtains
 * feeding it from spools behind, the sheet of bubbles coming out over the table in front (+z). Two engineers stand
 * either side. Also: the pile of unsold rolls along the back wall, and an egg.
 */
export function buildWorkshop() {
  const g = new THREE.Group(); g.position.x = SHOP_X;
  put(g, new THREE.PlaneGeometry(14, 10).rotateX(-Math.PI / 2), std('#9a9a94', { roughness: 0.9, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#9d9c95'; c.fillRect(0, 0, w, h); const r = rng(5); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${r() < 0.5 ? '60,60,55' : '220,220,210'},${r() * 0.12})`; c.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); } c.strokeStyle = 'rgba(70,70,65,.4)'; c.lineWidth = 2; c.strokeRect(0, 0, w, h); }, [6, 4]) }), 0, 0, 2, { cast: false });
  put(g, new THREE.PlaneGeometry(9, 3.4), std('#ffffff', { map: brick(), roughness: 0.95 }), 0, 1.7, -2.2, { cast: false });
  put(g, new THREE.PlaneGeometry(6, 3.4).rotateY(Math.PI / 2), std('#ffffff', { map: brick(), roughness: 0.95 }), -4.2, 1.7, 0.6, { cast: false });
  put(g, new THREE.PlaneGeometry(10, 9).rotateX(Math.PI / 2), std('#e9e4da', { roughness: 0.9 }), 0, 3.4, 2, { cast: false });
  // A high window of daylight.
  put(g, new THREE.PlaneGeometry(1.8, 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfe8ff').multiplyScalar(1.3) }), 1.6, 2.55, -2.18, { cast: false });
  for (const [w, h, x, y] of [[1.9, 0.07, 1.6, 2.97], [1.9, 0.07, 1.6, 2.13], [0.07, 0.86, 0.66, 2.55], [0.07, 0.86, 2.54, 2.55], [0.05, 0.8, 1.6, 2.55]]) put(g, new THREE.BoxGeometry(w, h, 0.06), std('#4f5d75', { roughness: 0.5, metalness: 0.3 }), x, y, -2.16);
  // A pegboard of tools.
  const peg = tex(512, 256, (c, w, h) => {
    c.fillStyle = '#c9a77c'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(80,55,30,.5)'; for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) { c.beginPath(); c.arc(16 + i * 32, 16 + j * 32, 3, 0, TAU); c.fill(); }
    c.fillStyle = '#e63946'; c.fillRect(60, 60, 14, 120); c.fillStyle = '#5c677d'; c.fillRect(48, 50, 38, 26);
    c.fillStyle = '#5c677d'; c.fillRect(150, 50, 10, 140); c.beginPath(); c.arc(155, 50, 22, Math.PI, 0); c.fill();
    c.fillStyle = '#2a9d8f'; c.fillRect(240, 70, 70, 16); c.fillStyle = '#5c677d'; c.fillRect(300, 60, 40, 36);
    c.fillStyle = '#f4a261'; c.fillRect(390, 50, 12, 130); c.fillRect(420, 50, 12, 110); c.fillRect(450, 50, 12, 90);
  });
  put(g, new THREE.PlaneGeometry(2.2, 1.1), std('#ffffff', { map: peg, roughness: 0.9 }), -2.2, 1.75, -2.17, { cast: false });
  // The workbench under it.
  put(g, rbox(2.4, 0.08, 0.7, 0.02), std('#8a5a3b', { roughness: 0.55 }), -2.2, 0.9, -1.8);
  for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.08, 0.9, 0.6), std('#5c3b25'), -2.2 + sx * 1.1, 0.45, -1.8);
  put(g, rbox(0.3, 0.2, 0.2, 0.02), std('#e63946', { roughness: 0.4 }), -2.8, 1.04, -1.75);
  put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.14, 16), std('#2a9d8f', { roughness: 0.4 }), -1.7, 1.01, -1.7);

  // The machine: two side plates, two rollers, a hood, a control box.
  const machine = new THREE.Group(); g.add(machine);
  const steel = std('#5b7083', { metalness: 0.55, roughness: 0.35 }), paint = std('#2f6690', { roughness: 0.45 });
  for (const sx of [-1, 1]) put(machine, rbox(0.16, 1.25, 0.9, 0.04), paint, sx * 1.0, 0.63, 0);
  put(machine, rbox(2.16, 0.1, 0.9, 0.03), paint, 0, 0.18, 0);
  const hot = new THREE.MeshStandardMaterial({ color: '#8a8f96', metalness: 0.8, roughness: 0.25, emissive: '#ff4d1a', emissiveIntensity: 0 });
  const rollers = [0.98, 0.72].map((y) => put(machine, new THREE.CylinderGeometry(0.13, 0.13, 1.84, 32).rotateZ(Math.PI / 2), hot, 0, y, 0));
  const box = new THREE.Group(); box.position.set(1.32, 0.95, 0.15); machine.add(box);
  put(box, rbox(0.4, 0.55, 0.32, 0.03), std('#d9d9d9', { roughness: 0.4 }), 0, 0, 0);
  const dial = put(box, new THREE.CylinderGeometry(0.08, 0.08, 0.03, 24).rotateX(Math.PI / 2), std('#1d2340'), 0, 0.1, 0.17);
  const needle = put(box, new THREE.BoxGeometry(0.012, 0.07, 0.01), std('#e63946'), 0, 0.1, 0.19);
  needle.geometry.translate(0, 0.03, 0);
  const lampM = new THREE.MeshStandardMaterial({ color: '#661010', emissive: '#ff2a2a', emissiveIntensity: 0 });
  put(box, new THREE.SphereGeometry(0.035, 16, 10), lampM, -0.1, -0.12, 0.16);
  put(box, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12).rotateX(Math.PI / 2), std('#2a9d8f'), 0.1, -0.12, 0.17);
  // The curtains, from their spools behind into the rollers' nip.
  const curtains = [];
  [['ducks', 1.35, 0.985], ['stripes', 0.4, 0.715]].forEach(([kind, sy, ny]) => {
    put(machine, new THREE.CylinderGeometry(0.16, 0.16, 1.7, 28).rotateZ(Math.PI / 2), std(kind === 'ducks' ? '#bfe6f5' : '#ef6f6c', { roughness: 0.8 }), 0, sy, -1.1);
    for (const sx of [-1, 1]) put(machine, new THREE.BoxGeometry(0.05, Math.abs(sy) + 0.05, 0.05), steel, sx * 0.9, sy / 2, -1.1);
    const a = new THREE.Vector3(0, sy + (kind === 'ducks' ? -0.16 : 0.16), -1.1), b = new THREE.Vector3(0, ny + (kind === 'ducks' ? 0.12 : -0.12) * 0.4, -0.12);
    const len = a.distanceTo(b);
    const map = curtainTexture(kind);
    const c = put(machine, new THREE.PlaneGeometry(1.66, len), std('#ffffff', { map, roughness: 0.75, side: THREE.DoubleSide }), 0, (a.y + b.y) / 2, (a.z + b.z) / 2, { cast: false });
    // The plane's y along the run of the curtain, from spool to nip.
    const dir = new THREE.Vector3().subVectors(b, a).normalize();
    c.rotation.set(Math.atan2(dir.z, dir.y), 0, 0);
    curtains.push(map);
  });
  // The table in front, and the sheet that comes out onto it.
  put(g, rbox(2.0, 0.06, 1.7, 0.02), std('#c9a77c', { roughness: 0.6 }), 0, 0.82, 1.15);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.06, 0.8, 0.06), std('#5c3b25'), sx * 0.92, 0.4, 1.15 + sz * 0.78);
  const out = bubbleSheet(1.6, 1.62, { pitch: 0.07, r: 0.026, seed: 9, film: 0.3, domes: 0.6 });
  out.rotation.x = -Math.PI / 2;
  const outHolder = new THREE.Group(); outHolder.add(out); g.add(outHolder);
  const clip = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.12);
  [out.film.material, out.domes.material].forEach((m) => { m.clippingPlanes = [clip]; });
  /** How far the sheet has come out of the rollers, 0..1 (0 = none of it). */
  function feed(p, t) {
    outHolder.visible = p > 0;
    out.position.set(0, 0.865, 0.12 - 0.81 + 1.62 * p);
    curtains.forEach((m, k) => { m.offset.y = -t * 0.35 * (k ? 1 : -1); });
  }
  /** The rollers' heat, 0..1: they glow, the lamp lights, the needle swings. */
  function heat(p) {
    hot.emissiveIntensity = 1.6 * p;
    lampM.emissiveIntensity = 3 * p;
    needle.rotation.z = 1.1 - 2.2 * p;
  }
  // A hanging lamp over it all.
  put(g, new THREE.CylinderGeometry(0.01, 0.01, 0.8, 6), std('#222'), 0, 3.0, 0.4, { cast: false });
  put(g, new THREE.ConeGeometry(0.32, 0.26, 28, 1, true), std('#2a9d8f', { side: THREE.DoubleSide, roughness: 0.4 }), 0, 2.55, 0.4, { cast: false });
  put(g, new THREE.SphereGeometry(0.07, 16, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff2c6').multiplyScalar(3) }), 0, 2.46, 0.4, { cast: false });
  const hang = new THREE.PointLight('#ffe2a8', 6, 6, 1.5); hang.position.set(0, 2.35, 0.4); g.add(hang);
  // The unsold rolls: lying stacked against the back wall, more of them over time.
  const rolls = [];
  const r = rng(21);
  for (const side of [-1, 1]) for (let row = 0; row < 6; row++) for (let k = 0; k < 6 - row; k++) {
    const roll = bubbleRoll(1.1, 0.2);
    roll.rotation.x = Math.PI / 2; roll.rotation.z = (r() - 0.5) * 0.08;
    roll.position.set(side * (2.3 + (k - (5 - row) / 2) * 0.41) + (side < 0 ? 0.3 : -0.3), 0.2 + row * 0.36, -1.6 + (r() - 0.5) * 0.1);
    roll.userData.order = row * 10 + r() * 6;
    g.add(roll); rolls.push(roll);
  }
  rolls.sort((a, b) => a.userData.order - b.userData.order);
  /** How much of the pile is there, 0..1: rolls drop in, bottom row first. */
  function pile(p, t) {
    rolls.forEach((roll, k) => {
      const at = k / rolls.length;
      const q = clamp((p - at) * rolls.length / 3);
      roll.visible = q > 0;
      roll.scale.setScalar(q > 0 ? 0.6 + 0.4 * Math.min(1, q * 1.4) : 0.001);
    });
  }
  pile(0, 0);
  // An egg, and the same egg wrapped in bubbles.
  const egg = new THREE.Group(); g.add(egg);
  put(egg, new THREE.SphereGeometry(0.06, 24, 16).scale(1, 1.3, 1), std('#f6efe2', { roughness: 0.5 }), 0, 0, 0);
  const wrap = put(egg, new THREE.SphereGeometry(0.1, 24, 16).scale(1, 1.15, 1), new THREE.MeshPhysicalMaterial({ map: bubbleRollTexture(), transparent: true, roughness: 0.15, clearcoat: 1, envMapIntensity: 1.6 }), 0, 0, 0);
  wrap.material.map.repeat.set(2, 2);
  egg.visible = false;
  return Object.assign(g, { feed, heat, pile, egg, clip, out, rollers, machine });
}

/* ------------------------------------------------------------ the wallpaper shop --- */

/** A 1950s wallpaper shop at x = STORE_X: three panels of ordinary paper and, in the middle, the new one. */
export function buildStore() {
  const g = new THREE.Group(); g.position.x = STORE_X;
  const lino = tex(256, 256, (c, w, h) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = (i + j) % 2 ? '#f4efe6' : '#2b2d42'; c.fillRect(i * w / 8, j * h / 8, w / 8, h / 8); } }, [6, 5]);
  put(g, new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2), std('#ffffff', { map: lino, roughness: 0.35 }), 0, 0, 2, { cast: false });
  put(g, new THREE.PlaneGeometry(9, 3.4), std('#f7d6cf', { roughness: 0.9 }), 0, 1.7, -0.02, { cast: false });
  put(g, new THREE.PlaneGeometry(10, 9).rotateX(Math.PI / 2), std('#fff4ec', { roughness: 0.9 }), 0, 3.4, 2, { cast: false });
  const pattern = (draw) => tex(256, 512, draw);
  const papers = [
    pattern((c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fdf0d5' : '#a8dadc'; c.fillRect(i * w / 8, 0, w / 8 + 1, h); } }),
    pattern((c, w, h) => { c.fillStyle = '#fef6e4'; c.fillRect(0, 0, w, h); for (let j = 0; j < 6; j++) for (let i = 0; i < 3; i++) { const x = (i + 0.5 + (j % 2) * 0.5) * w / 3, y = (j + 0.5) * h / 6; c.fillStyle = '#e5989b'; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + Math.cos(k * 1.26) * 14, y + Math.sin(k * 1.26) * 14, 12, 0, TAU); c.fill(); } c.fillStyle = '#ffd166'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill(); c.fillStyle = '#6a994e'; c.fillRect(x - 2, y + 18, 4, 30); } }),
    pattern((c, w, h) => { c.fillStyle = '#264653'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9c46a'; for (let j = 0; j < 10; j++) for (let i = 0; i < 5; i++) { c.beginPath(); c.arc((i + 0.5 + (j % 2) * 0.5) * w / 5, (j + 0.5) * h / 10, 9, 0, TAU); c.fill(); } }),
  ];
  [[-2.6, papers[0]], [-1.45, papers[1]], [2.55, papers[2]]].forEach(([x, map]) => {
    put(g, new THREE.PlaneGeometry(1.0, 2.1), std('#ffffff', { map, roughness: 0.85 }), x, 1.25, 0.01, { cast: false });
    put(g, new THREE.BoxGeometry(1.08, 0.05, 0.05), std('#8a5a3b'), x, 2.33, 0.03);
  });
  // The new paper: bubble wrap on a pink board, a sign above it.
  put(g, new THREE.PlaneGeometry(2.2, 2.0), std('#ff9fb2', { roughness: 0.9 }), 0.55, 1.2, 0.01, { cast: false });
  const sheet = bubbleSheet(2.1, 1.9, { pitch: 0.075, r: 0.028, seed: 5, film: 0.2, domes: 0.6 });
  sheet.position.set(0.55, 1.2, 0.03);
  g.add(sheet);
  const sign = signTexture([{ text: 'NEW!', size: 120, colour: '#e63946', y: 120 }, { text: 'BUBBLE WALLPAPER', size: 96, y: 260 }, { text: 'Modern · Wipe-clean', size: 64, colour: '#457b9d', y: 390, weight: 700 }], { bg: '#fff8e8' });
  put(g, rbox(2.3, 0.7, 0.05, 0.03), std('#ffffff', { map: sign, roughness: 0.6 }), 0.55, 2.6, 0.05);
  // Shelves of rolls at the sides.
  for (const sx of [-1, 1]) {
    const x = sx * 3.6;
    for (let k = 0; k < 4; k++) put(g, new THREE.BoxGeometry(1.0, 0.04, 0.45), std('#8a5a3b'), x, 0.4 + k * 0.55, 0.3);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const roll = put(g, new THREE.CylinderGeometry(0.08, 0.08, 0.45, 18).rotateX(Math.PI / 2), std(['#a8dadc', '#e5989b', '#e9c46a', '#fdf0d5'][(i + k) % 4], { roughness: 0.8 }), x - 0.33 + i * 0.22, 0.5 + k * 0.55, 0.3); }
  }
  // The counter and its till.
  const counter = new THREE.Group(); counter.position.set(2.6, 0, 1.6); g.add(counter);
  put(counter, rbox(1.6, 1.0, 0.6, 0.04), std('#2a9d8f', { roughness: 0.5 }), 0, 0.5, 0);
  put(counter, rbox(1.7, 0.06, 0.66, 0.02), std('#f4efe6', { roughness: 0.3 }), 0, 1.02, 0);
  put(counter, rbox(0.4, 0.28, 0.32, 0.03), std('#c0c5ce', { metalness: 0.6, roughness: 0.3 }), 0.3, 1.19, 0);
  put(counter, rbox(0.3, 0.12, 0.04, 0.01), std('#1d2340'), 0.3, 1.38, -0.08);
  return Object.assign(g, { sheet, PANEL: new THREE.Vector3(STORE_X + 0.55, 0, 0.03) });
}

/* ------------------------------------------------------------- the road --- */

/** The IBM computer: a processor cabinet as tall as a wardrobe, a panel of lamps, and a tape unit with two reels. */
export function buildComputer() {
  const g = new THREE.Group();
  const grey = std('#7d8fa3', { roughness: 0.45 }), dark = std('#2b2d42', { roughness: 0.4 }), blue = std('#3d5a80', { roughness: 0.45 });
  put(g, rbox(1.0, 1.55, 0.72, 0.04), grey, 0, 0.78, 0);
  put(g, rbox(0.86, 0.5, 0.04, 0.02), dark, 0, 1.15, 0.37);
  const lamps = [];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
    const m = new THREE.MeshStandardMaterial({ color: '#552', emissive: j % 2 ? '#ffd166' : '#ff6b6b', emissiveIntensity: 0 });
    lamps.push(put(g, new THREE.SphereGeometry(0.022, 10, 8), m, -0.35 + i * 0.1, 1.0 + j * 0.1, 0.39, { cast: false }));
  }
  for (let i = 0; i < 6; i++) put(g, new THREE.BoxGeometry(0.04, 0.08, 0.04), std('#e9ecef'), -0.25 + i * 0.1, 0.7, 0.38);
  put(g, new THREE.PlaneGeometry(0.4, 0.12), std('#ffffff', { map: signTexture([{ text: 'IBM 1401', size: 150, y: 128, colour: '#ffffff' }], { w: 1024, h: 256, bg: '#3d5a80' }) }), 0, 0.42, 0.365, { cast: false });
  const tape = new THREE.Group(); tape.position.set(-0.95, 0, 0); g.add(tape);
  put(tape, rbox(0.75, 1.6, 0.7, 0.04), blue, 0, 0.8, 0);
  put(tape, rbox(0.62, 0.8, 0.03, 0.02), new THREE.MeshPhysicalMaterial({ color: '#d8ecff', transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 1.1, 0.36, { cast: false });
  const reels = [1.32, 0.9].map((y) => { const reel = put(tape, new THREE.CylinderGeometry(0.17, 0.17, 0.04, 28).rotateX(Math.PI / 2), std('#1d2340', { roughness: 0.35 }), 0, y, 0.33); put(reel, new THREE.BoxGeometry(0.3, 0.03, 0.045), std('#adb5bd'), 0, 0, 0); return reel; });
  /** Lamps blink, reels turn, at `on` 0..1. */
  function run(t, on = 1) {
    lamps.forEach((l, k) => { l.material.emissiveIntensity = on * (Math.sin(t * (5 + (k % 5)) + k * 1.7) > 0.2 ? 2.5 : 0.2); });
    reels.forEach((r, k) => { r.rotation.z = t * (k ? -3 : 2.5) * on; });
  }
  // Its bubble-wrap coat, put on for the trip.
  const coat = new THREE.Group(); g.add(coat);
  const coatM = new THREE.MeshPhysicalMaterial({ map: bubbleRollTexture(), transparent: true, roughness: 0.12, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
  coatM.map = coatM.map.clone(); coatM.map.repeat.set(5, 6); coatM.map.needsUpdate = true;
  put(coat, rbox(1.12, 1.68, 0.84, 0.08), coatM, 0, 0.84, 0, { cast: false });
  put(coat, rbox(0.86, 1.72, 0.82, 0.08), coatM, -0.95, 0.86, 0, { cast: false });
  coat.visible = false;
  return Object.assign(g, { run, coat, lamps });
}

/** A toy wardrobe, for scale. */
export function buildWardrobe() {
  const g = new THREE.Group();
  const wood = std('#a0673d', { roughness: 0.55 });
  put(g, rbox(1.0, 1.75, 0.6, 0.04), wood, 0, 0.88, 0);
  for (const sx of [-1, 1]) {
    put(g, rbox(0.46, 1.5, 0.03, 0.02), std('#b97a4c', { roughness: 0.5 }), sx * 0.24, 0.92, 0.31);
    put(g, new THREE.SphereGeometry(0.025, 10, 8), std('#e9c46a', { metalness: 0.8, roughness: 0.2 }), sx * 0.05, 0.95, 0.34);
  }
  put(g, rbox(1.08, 0.08, 0.66, 0.02), wood, 0, 1.78, 0);
  return g;
}

/** The road at x = ROAD_X: running along x through grass, a bump at x = ROAD_X + 2, trees, hills, a building at the end. */
export function buildRoad() {
  const g = new THREE.Group(); g.position.x = ROAD_X;
  put(g, new THREE.PlaneGeometry(80, 40).rotateX(-Math.PI / 2), std('#7cc36a', { roughness: 0.95 }), 0, -0.01, -6, { cast: false });
  const asphalt = tex(512, 128, (c, w, h) => { c.fillStyle = '#4a4e57'; c.fillRect(0, 0, w, h); c.fillStyle = '#f4f1de'; for (let i = 0; i < 6; i++) c.fillRect(i * w / 6 + 20, h / 2 - 4, w / 12, 8); const r = rng(3); for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(255,255,255,${r() * 0.06})`; c.fillRect(r() * w, r() * h, 3, 3); } }, [10, 1]);
  put(g, new THREE.PlaneGeometry(80, 3).rotateX(-Math.PI / 2), std('#ffffff', { map: asphalt, roughness: 0.85 }), 0, 0, 0, { cast: false });
  for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(80, 0.08, 0.2), std('#d9d9d9'), 0, 0.04, sz * 1.6);
  // The bump.
  put(g, new THREE.CylinderGeometry(0.22, 0.22, 3, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), std('#f4a261', { roughness: 0.6 }), 2, -0.1, 0);
  // Trees and hills.
  const r = rng(31), leaf = [std('#2d6a4f', { roughness: 0.8 }), std('#40916c', { roughness: 0.8 }), std('#52b788', { roughness: 0.8 })];
  for (let k = 0; k < 28; k++) {
    const x = -30 + k * 2.2 + r() * 1.2, z = -3 - r() * 6;
    put(g, new THREE.CylinderGeometry(0.08, 0.12, 0.9, 8), std('#7f5539'), x, 0.45, z);
    put(g, new THREE.SphereGeometry(0.55 + r() * 0.35, 16, 12), leaf[k % 3], x, 1.25 + r() * 0.3, z);
  }
  for (let k = 0; k < 6; k++) put(g, new THREE.SphereGeometry(8 + r() * 6, 24, 16, 0, TAU, 0, Math.PI / 2), std(['#95d5b2', '#74c69d', '#b7e4c7'][k % 3], { roughness: 1 }), -30 + k * 13, -1, -24 - r() * 6, { cast: false });
  // The near side: a pavement, a low white fence, flowers along it.
  put(g, new THREE.PlaneGeometry(80, 1.0).rotateX(-Math.PI / 2), std('#d6d3cc', { roughness: 0.9 }), 0, 0.01, 2.2, { cast: false });
  put(g, new THREE.BoxGeometry(80, 0.12, 0.15), std('#bfbab0'), 0, 0.06, 1.68);
  const pale = std('#ffffff', { roughness: 0.5 });
  put(g, new THREE.BoxGeometry(80, 0.05, 0.04), pale, 0, 0.3, 4.8); put(g, new THREE.BoxGeometry(80, 0.05, 0.04), pale, 0, 0.15, 4.8);
  const picket = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.42, 0.03), pale, 320);
  const pm = new THREE.Matrix4();
  for (let k = 0; k < 320; k++) { pm.makeTranslation(-40 + k * 0.25, 0.21, 4.82); picket.setMatrixAt(k, pm); }
  picket.castShadow = true; g.add(picket);
  const bloom = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), std('#ffffff', { roughness: 0.6 }), 420);
  const fc = new THREE.Color();
  for (let k = 0; k < 420; k++) { pm.makeTranslation(-40 + k * 0.19 + r() * 0.1, 0.12 + r() * 0.14, 5.05 + r() * 0.45); bloom.setMatrixAt(k, pm); bloom.setColorAt(k, fc.set(['#ff6b6b', '#ffd166', '#f78fb3', '#ffffff', '#c77dff'][k % 5])); }
  g.add(bloom);
  put(g, new THREE.PlaneGeometry(80, 0.9).rotateX(-Math.PI / 2), std('#5aa84e', { roughness: 1 }), 0, 0.005, 5.3, { cast: false });
  // The customer's office at the far end, with a sign.
  const office = new THREE.Group(); office.position.set(9.5, 0, -2.6); g.add(office);
  put(office, rbox(4, 3.2, 2.4, 0.06), std('#f1faee', { roughness: 0.7 }), 0, 1.6, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) put(office, new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshStandardMaterial({ color: '#a8dadc', roughness: 0.1, metalness: 0.3 }), -1.35 + i * 0.9, 1.3 + j * 1.0, 1.21, { cast: false });
  put(office, rbox(1.8, 0.4, 0.06, 0.03), std('#ffffff', { map: signTexture([{ text: 'CUSTOMER HQ', size: 150, y: 256, colour: '#1d3557' }], { bg: '#ffd166' }) }), 0, 2.85, 1.24);
  return Object.assign(g, { BUMP: ROAD_X + 2, OFFICE: ROAD_X + 9.5 });
}

/** A 1950s flatbed lorry, facing +x: cab, bed, four wheels that turn. */
export function buildLorry(colour = '#e63946') {
  const g = new THREE.Group();
  const paint = std(colour, { roughness: 0.35, metalness: 0.1 }), dark = std('#1b1b1b', { roughness: 0.6 }), chrome = std('#dfe3e8', { metalness: 0.9, roughness: 0.2 });
  const body = new THREE.Group(); g.add(body);
  put(body, rbox(1.3, 1.1, 1.5, 0.12), paint, 1.35, 1.05, 0);
  put(body, rbox(0.7, 0.55, 1.5, 0.12), paint, 2.15, 0.78, 0);
  put(body, new THREE.PlaneGeometry(1.3, 0.5), new THREE.MeshPhysicalMaterial({ color: '#bde0fe', roughness: 0.05, metalness: 0.2 }), 1.35, 1.3, 0.76, { cast: false });
  put(body, new THREE.PlaneGeometry(0.5, 1.2).rotateY(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#bde0fe', roughness: 0.05 }), 2.01, 1.32, 0, { cast: false });
  for (const sz of [-1, 1]) put(body, new THREE.SphereGeometry(0.1, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff8d6', emissive: '#fff1b8', emissiveIntensity: 0.6 }), 2.5, 0.85, sz * 0.5);
  put(body, rbox(0.08, 0.3, 1.2, 0.03), chrome, 2.52, 0.72, 0);
  put(body, rbox(2.6, 0.14, 1.6, 0.03), std('#8a5a3b', { roughness: 0.7 }), -0.6, 0.62, 0);
  for (const sz of [-1, 1]) put(body, new THREE.BoxGeometry(2.6, 0.18, 0.05), paint, -0.6, 0.76, sz * 0.8);
  const wheels = [];
  for (const x of [-1.3, 1.6]) for (const sz of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(x, 0.35, sz * 0.72); g.add(w);
    put(w, new THREE.CylinderGeometry(0.35, 0.35, 0.26, 28).rotateX(Math.PI / 2), dark, 0, 0, 0);
    put(w, new THREE.CylinderGeometry(0.17, 0.17, 0.28, 18).rotateX(Math.PI / 2), chrome, 0, 0, 0);
    put(w, new THREE.BoxGeometry(0.3, 0.05, 0.3), std('#adb5bd'), 0, 0, 0);
    wheels.push(w);
  }
  /** Rolls along: wheels turn for distance d, the body bounces by `bump`. */
  function drive(d, bump = 0) {
    wheels.forEach((w) => { w.rotation.z = -d / 0.35; });
    body.position.y = bump * 0.18;
    body.rotation.z = bump * 0.05;
  }
  return Object.assign(g, { body, wheels, drive, BED: new THREE.Vector3(-0.6, 0.69, 0) });
}

/* ------------------------------------------------------------ the radio studio --- */

/** A radio studio in Indiana at x = RADIO_X: foam on the walls, ON AIR, a desk, a big microphone. */
export function buildRadio() {
  const g = new THREE.Group(); g.position.x = RADIO_X;
  put(g, new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2), std('#6d4c41', { roughness: 0.8, map: woodFloor('#7b5a45') }), 0, 0, 2, { cast: false });
  put(g, new THREE.PlaneGeometry(8, 3.4), std('#2b3a55', { roughness: 0.95 }), 0, 1.7, -1.6, { cast: false });
  put(g, new THREE.PlaneGeometry(9, 9).rotateX(Math.PI / 2), std('#22304a', { roughness: 0.95 }), 0, 3.4, 2, { cast: false });
  // Acoustic foam: wedges in tiles, alternate tiles turned.
  const wedge = new THREE.ConeGeometry(0.06, 0.08, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4);
  const foam = new THREE.InstancedMesh(wedge, std('#3d5a80', { roughness: 1 }), 24 * 14);
  const m = new THREE.Matrix4();
  let k = 0;
  for (let j = 0; j < 14; j++) for (let i = 0; i < 24; i++) { m.makeTranslation(-2.9 + i * 0.25 + 0.0, 0.6 + j * 0.15, -1.55); foam.setMatrixAt(k++, m); }
  foam.receiveShadow = true;
  g.add(foam);
  // ON AIR.
  const onAirM = new THREE.MeshStandardMaterial({ color: '#3a0a0a', emissive: '#ff2a2a', emissiveIntensity: 0, map: signTexture([{ text: 'ON AIR', size: 190, y: 256, colour: '#ffffff' }], { bg: '#b00020' }) });
  onAirM.emissiveMap = onAirM.map;
  put(g, rbox(1.4, 0.5, 0.1, 0.04), onAirM, -0.2, 2.3, -1.5);
  // The desk and its mixer.
  put(g, rbox(2.6, 0.08, 0.9, 0.03), std('#8d6e63', { roughness: 0.45 }), 0, 0.78, 0.2);
  put(g, rbox(2.5, 0.74, 0.8, 0.03), std('#5d4037', { roughness: 0.6 }), 0, 0.37, 0.2);
  put(g, rbox(1.0, 0.1, 0.45, 0.02), std('#adb5bd', { metalness: 0.5, roughness: 0.3 }), -0.7, 0.87, 0.15, { rx: -0.2 });
  for (let i = 0; i < 8; i++) put(g, new THREE.BoxGeometry(0.04, 0.03, 0.06), std(['#e63946', '#ffd166', '#06d6a0', '#118ab2'][i % 4]), -1.1 + i * 0.11, 0.94, 0.1 + (i % 3) * 0.05);
  // The microphone: a chrome capsule on a stand.
  const mic = new THREE.Group(); mic.position.set(0.45, 0.82, 0.45); g.add(mic);
  const chrome = std('#e9ecef', { metalness: 0.95, roughness: 0.15 });
  put(mic, new THREE.CylinderGeometry(0.08, 0.1, 0.03, 24), chrome, 0, 0.015, 0);
  put(mic, new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10), chrome, 0, 0.23, 0);
  put(mic, new THREE.CapsuleGeometry(0.075, 0.13, 8, 20), chrome, 0, 0.52, 0);
  for (let i = 0; i < 6; i++) put(mic, new THREE.TorusGeometry(0.077, 0.006, 6, 24).rotateX(Math.PI / 2), std('#6c757d', { metalness: 0.8, roughness: 0.3 }), 0, 0.45 + i * 0.03, 0);
  // The parcel of microphones, packed in bubble wrap.
  const parcel = new THREE.Group(); parcel.position.set(0.95, 0.82, 0.2); g.add(parcel);
  put(parcel, rbox(0.55, 0.32, 0.4, 0.02), std('#c89f6c', { roughness: 0.9 }), 0, 0.16, 0);
  put(parcel, new THREE.SphereGeometry(0.22, 18, 12, 0, TAU, 0, Math.PI / 2).scale(1.2, 0.5, 0.9), new THREE.MeshPhysicalMaterial({ map: bubbleRollTexture(), transparent: true, roughness: 0.1, clearcoat: 1 }), 0, 0.31, 0, { cast: false });
  for (const dx of [-0.12, 0.1]) put(parcel, new THREE.CapsuleGeometry(0.04, 0.08, 6, 12), chrome, dx, 0.38, 0.02, { rz: dx * 3 });
  // The sheet the presenter holds up to the microphone and pops.
  const sheet = bubbleSheet(0.5, 0.38, { pitch: 0.055, r: 0.021, seed: 13, film: 0.3, domes: 0.6 });
  g.add(sheet);
  // Radio waves: rings that grow from the microphone.
  const waves = [0, 1, 2].map(() => put(g, new THREE.TorusGeometry(0.3, 0.012, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffd166', transparent: true, opacity: 0 }), 0.45, 1.35, 0.45, { cast: false }));
  function air(t, on) {
    onAirM.emissiveIntensity = on ? 1.6 : 0;
    waves.forEach((w, i) => { const p = ((t * 0.9 + i / 3) % 1); w.scale.setScalar(0.5 + p * 1.8); w.material.opacity = on ? 0.6 * (1 - p) : 0; w.lookAt(w.position.clone().add(new THREE.Vector3(0, 0, 1))); });
  }
  return Object.assign(g, { sheet, air, MIC: new THREE.Vector3(RADIO_X + 0.45, 1.34, 0.45) });
}
