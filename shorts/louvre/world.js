/*
 * The places of the Louvre heist Short, as toys, in the Wobbly Bridge's style (a person is about 0.65 tall, so a
 * unit is about 2.7 m):
 *
 *   PARIS (origin)     the Louvre's long river front (cream stone, tall windows, the balcony of the Apollo Gallery,
 *                      a slate mansard roof with dormers, pavilions with tall roofs, a camera on the wall), the quay
 *                      along the Seine, plane trees and lamps, the river, the far bank; behind it the courtyard and
 *                      the glass pyramid, and the wing across the courtyard.
 *   GALLERY (x = 600)  the Apollo Gallery: a long gilded hall with a painted vault, parquet, glass cases of jewels,
 *                      the balcony window at its end, the crown, the famous diamond in its own case, a clock.
 *   OFFICE (x = 800)   a security desk and its monitor, on which the password is typed.
 *   AIRPORT (x = 1000) a runway, a terminal, a plane, a police car.
 *
 * The river front faces +z. The balcony is at x = 0; the quay's pavement is z 0..3, its road z 3..8.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { ripples, stone } from './london.js';

const TAU = Math.PI * 2;
export const GALLERY = new THREE.Vector3(600, 0, 0), OFFICE = new THREE.Vector3(800, 0, 0), AIRPORT = new THREE.Vector3(1000, 0, 0);
/** The top of the balcony's floor, at the middle of its front edge; and where the lift's basket stops. */
export const BALCONY = new THREE.Vector3(0, 4.61, 1.0), BASKET_STOP = new THREE.Vector3(0, 4.63, 1.3);
export const TRUCK_AT = new THREE.Vector3(-2.2, 0, 3.75);
export const PYRAMID = new THREE.Vector3(0, 0, -32);
/** The camera on the wall beside the balcony. */
export const CCTV = new THREE.Vector3(1.65, 6.0, 0.25);

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const gold = () => new THREE.MeshStandardMaterial({ color: '#e9b84a', metalness: 1, roughness: 0.22 });
export const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

/* --------------------------------------------------------------- the palace --- */

/** French Renaissance stonework: pale ashlar, pilasters, tall round-headed windows with pediments, carved bands. */
function facadeTex(seed, bays = 4, rows = 2) {
  const tex = canvasTexture(512, 512, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = '#d9cab0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,235' : '120,100,70'},${rand() * 0.06})`; g.fillRect(rand() * w, rand() * h, 2, 2); }
    g.strokeStyle = 'rgba(150,130,100,.3)'; g.lineWidth = 1.5;
    for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    const bw = w / bays, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let b = 0; b < bays; b++) {
      const x = b * bw, y = r * rh;
      g.fillStyle = 'rgba(255,248,230,.6)'; g.fillRect(x, y, 10, rh); g.fillStyle = 'rgba(120,100,70,.25)'; g.fillRect(x + 10, y, 3, rh);
      const wx = x + bw * 0.28, ww = bw * 0.44, wy = y + rh * 0.24, wh = rh * 0.6;
      g.fillStyle = '#cdbd98'; g.fillRect(wx - 6, wy - 6, ww + 12, wh + 12);
      g.fillStyle = '#34465a'; g.beginPath(); g.moveTo(wx, wy + wh); g.lineTo(wx, wy + ww / 2); g.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); g.lineTo(wx + ww, wy + wh); g.fill();
      g.fillStyle = 'rgba(190,215,235,.25)'; g.fillRect(wx + 4, wy + ww / 2, ww * 0.3, wh - ww / 2 - 4);
      g.strokeStyle = 'rgba(240,235,225,.8)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(wx + ww / 2, wy + 4); g.lineTo(wx + ww / 2, wy + wh); g.stroke();
      for (let k = 1; k < 4; k++) { const yy = wy + ww / 2 + (k * (wh - ww / 2)) / 4; g.beginPath(); g.moveTo(wx, yy); g.lineTo(wx + ww, yy); g.stroke(); }
      g.fillStyle = '#d8c9a6'; g.beginPath(); g.moveTo(wx - 12, wy - 9); g.lineTo(wx + ww / 2, wy - 30); g.lineTo(wx + ww + 12, wy - 9); g.fill();
      g.fillStyle = 'rgba(150,130,100,.5)'; g.fillRect(x, y + rh - 8, bw, 8);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const slateTex = () => { const r = rng(5); const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#56626e'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = (y / 10) % 2 ? 8 : 0; x < w; x += 16) { const k = 0.85 + r() * 0.25; g.fillStyle = `rgb(${88 * k},${100 * k},${114 * k})`; g.fillRect(x + 1, y + 1, 14, 8); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/** A security camera: a white body on a bracket. `look(a)` swings it (0 points along +x). */
export function buildCamera() {
  const g = new THREE.Group();
  put(g, new THREE.BoxGeometry(0.06, 0.06, 0.25), toy('#d0d4d8'), 0, 0, -0.12);
  const head = new THREE.Group(); g.add(head);
  put(head, new THREE.CylinderGeometry(0.025, 0.025, 0.12, 8), toy('#d0d4d8'), 0, -0.05, 0);
  put(head, new RoundedBoxGeometry(0.36, 0.14, 0.15, 3, 0.04), toy('#f4f6f8', { roughness: 0.35 }), 0.12, -0.13, 0);
  put(head, new THREE.BoxGeometry(0.4, 0.02, 0.19), toy('#f4f6f8'), 0.12, -0.05, 0);
  put(head, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20).rotateZ(Math.PI / 2), toy('#101010', { roughness: 0.05 }), 0.305, -0.13, 0);
  put(head, new THREE.SphereGeometry(0.014, 8, 6), toy('#ff2020', { emissive: '#ff2020', emissiveIntensity: 2 }), 0.25, -0.08, 0.077);
  return Object.assign(g, { head, look(a) { head.rotation.y = a; } });
}

/**
 * A wing of the Louvre `len` long, its front at z = 0 facing +z (or -z when `back`): two storeys of stone, a
 * cornice, a mansard roof of slate with dormers, chimneys; on the river front the gallery's balcony, its window
 * (a pane that can be cut out) and the camera beside it.
 */
function wing(len, { back = false, balcony = false } = {}) {
  const g = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map: facadeTex(7, 4, 2), roughness: 0.85 });
  front.map.repeat.set(len / 9, 1);
  const plain = stone('#d9cab0', 11);
  put(g, new THREE.BoxGeometry(len, 8.6, 12), [plain, plain, plain, plain, front, front], 0, 4.3, -6);
  put(g, new THREE.BoxGeometry(len + 0.4, 0.5, 12.6), plain, 0, 8.85, -6);
  put(g, new THREE.BoxGeometry(len + 0.2, 0.25, 12.3), plain, 0, 4.25, -6);
  const slate = new THREE.MeshStandardMaterial({ map: slateTex(), roughness: 0.6 });
  slate.map.repeat.set(len / 6, 1);
  const roof = new THREE.Shape([new THREE.Vector2(-6.2, 0), new THREE.Vector2(6.2, 0), new THREE.Vector2(4.6, 3.6), new THREE.Vector2(-4.6, 3.6)]);
  const roofGeo = new THREE.ExtrudeGeometry(roof, { depth: len, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2); roofGeo.translate(-len / 2, 9.1, -6);
  put(g, roofGeo, slate);
  for (let x = -len / 2 + 2.5; x < len / 2 - 1; x += 4.5) for (const side of back ? [-1] : [1, -1]) {
    const d = new THREE.Group();
    put(d, new THREE.BoxGeometry(1.1, 1.4, 1.0), plain, 0, 0.7, 0);
    put(d, new THREE.BoxGeometry(0.7, 0.9, 0.05), new THREE.MeshStandardMaterial({ color: '#2b3946', roughness: 0.2 }), 0, 0.6, 0.51);
    put(d, new THREE.ConeGeometry(0.8, 0.7, 4), slate, 0, 1.75, 0).rotation.y = Math.PI / 4;
    d.position.set(x, 9.6, -6 + side * 5.5);
    if (side < 0) d.rotation.y = Math.PI;
    g.add(d);
  }
  for (let x = -len / 2 + 6; x < len / 2; x += 13) put(g, new THREE.BoxGeometry(0.9, 2.2, 0.6), plain, x, 13.3, -6);
  if (balcony) {
    // The window behind the balcony: a stone surround, a white frame, glass that the cutter takes out.
    const B = BALCONY;
    put(g, new THREE.BoxGeometry(2.4, 3.6, 0.08), plain, B.x, B.y + 1.7, 0.04);
    const frame = toy('#f2efe8', { roughness: 0.4 });
    for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.08, 2.8, 0.1), frame, B.x + sx * 0.66, B.y + 1.4, 0.1);
    put(g, new THREE.BoxGeometry(1.4, 0.08, 0.1), frame, B.x, B.y + 2.8, 0.1);
    put(g, new THREE.BoxGeometry(1.4, 0.08, 0.1), frame, B.x, B.y + 0.04, 0.1);
    const dark = put(g, new THREE.PlaneGeometry(1.24, 2.72), new THREE.MeshStandardMaterial({ color: '#3a2a1a', emissive: '#8a5a20', emissiveIntensity: 0.25 }), B.x, B.y + 1.42, 0.06);
    dark.castShadow = false;
    const pane = put(g, new THREE.PlaneGeometry(1.24, 2.72), new THREE.MeshPhysicalMaterial({ color: '#46596c', roughness: 0.12, metalness: 0.2, clearcoat: 0.6, transparent: true, opacity: 0.94 }), B.x, B.y + 1.42, 0.09);
    pane.castShadow = false;
    const bars = new THREE.Group();
    put(bars, new THREE.BoxGeometry(0.04, 2.72, 0.03), frame, 0, 0, 0);
    for (const y of [-0.7, 0, 0.7]) put(bars, new THREE.BoxGeometry(1.24, 0.04, 0.03), frame, 0, y, 0);
    bars.position.set(B.x, B.y + 1.42, 0.11);
    g.add(bars);
    put(g, new THREE.BoxGeometry(1.7, 0.18, 0.3), plain, B.x, B.y + 2.98, 0.15);
    // The balcony: a stone slab on brackets and a wrought-iron railing.
    put(g, new THREE.BoxGeometry(3.0, 0.22, 1.0), plain, B.x, B.y - 0.11, 0.5);
    for (const sx of [-1.1, 0, 1.1]) put(g, new THREE.BoxGeometry(0.2, 0.45, 0.7), plain, B.x + sx, B.y - 0.42, 0.35);
    const iron = toy('#1e2124', { metalness: 0.6, roughness: 0.4 });
    for (let x = -1.45; x <= 1.46; x += 0.12) put(g, new THREE.BoxGeometry(0.025, 0.42, 0.025), iron, B.x + x, B.y + 0.21, 0.97);
    put(g, new THREE.BoxGeometry(2.98, 0.05, 0.05), iron, B.x, B.y + 0.43, 0.97);
    for (const sx of [-1, 1]) for (let z = 0.15; z < 0.97; z += 0.12) put(g, new THREE.BoxGeometry(0.025, 0.42, 0.025), iron, B.x + sx * 1.47, B.y + 0.21, z);
    for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.05, 0.05, 0.9), iron, B.x + sx * 1.47, B.y + 0.43, 0.52);
    const cam = buildCamera();
    cam.position.copy(CCTV);
    g.add(cam);
    Object.assign(g, { pane, bars, cam });
  }
  if (back) g.rotation.y = Math.PI;
  return g;
}

/** The glass pyramid: steel ribs over pale blue glass, its pools, and the little pyramids. */
function pyramid() {
  const g = new THREE.Group();
  const S = 6.3, H = 7.6;
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe4ee', metalness: 0.15, roughness: 0.05, transparent: true, opacity: 0.6, clearcoat: 1, side: THREE.DoubleSide, envMapIntensity: 1.6 });
  const geo = new THREE.ConeGeometry(S * Math.SQRT2, H, 4, 1, true);
  geo.rotateY(Math.PI / 4);
  put(g, geo, glass, 0, H / 2, 0).castShadow = false;
  const steel = toy('#8a949c', { metalness: 0.7, roughness: 0.3 });
  const apex = new THREE.Vector3(0, H, 0);
  const corners = [[-S, -S], [S, -S], [S, S], [-S, S]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const bar = (a, b, r = 0.03) => { const d = b.clone().sub(a), len = d.length(); const m = put(g, new THREE.CylinderGeometry(r, r, len, 5), steel); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = false; };
  for (let f = 0; f < 4; f++) {
    const A = corners[f], B = corners[(f + 1) % 4];
    bar(A, apex, 0.07); bar(A, B, 0.07);
    // A diamond lattice: lines from points along the base to points along each rising edge.
    for (let k = 1; k < 8; k++) { const u = k / 8; bar(A.clone().lerp(B, u), A.clone().lerp(apex, 1 - u)); bar(A.clone().lerp(B, u), B.clone().lerp(apex, u)); }
  }
  const water = new THREE.MeshPhysicalMaterial({ color: '#3b6a7e', roughness: 0.05, clearcoat: 1 });
  const rim = stone('#cfc6b6', 31);
  for (const [x, z, w, d] of [[-13, 0, 8, 10], [13, 0, 8, 10], [0, 12, 16, 6]]) { put(g, new THREE.BoxGeometry(w + 0.4, 0.2, d + 0.4), rim, x, 0.1, z); put(g, new THREE.BoxGeometry(w, 0.06, d), water, x, 0.2, z); }
  for (const [x, z] of [[-10, 9], [10, 9]]) { const m = put(g, new THREE.ConeGeometry(1.4, 1.7, 4, 1, true).rotateY(Math.PI / 4), glass, x, 0.85, z); m.castShadow = false; }
  return g;
}

/** Paris round the Louvre: the river front with its balcony, the courtyard and pyramid, the quay, the Seine. */
export function buildParis() {
  const g = new THREE.Group(), rand = rng(1793);
  const front = wing(120, { balcony: true });
  g.add(front);
  const far = wing(120, { back: true }); far.position.z = -86; g.add(far);
  // Pavilions breaking the river front: taller, with their own steep roofs.
  for (const px of [-24, 30]) {
    const pav = new THREE.Group();
    const face = new THREE.MeshStandardMaterial({ map: facadeTex(13, 3, 3), roughness: 0.85 });
    const s = stone('#d9cab0', 17);
    put(pav, new THREE.BoxGeometry(10, 12, 13.5), [s, s, s, s, face, face], 0, 6, -6);
    put(pav, new THREE.BoxGeometry(10.4, 0.5, 13.9), s, 0, 12.2, -6);
    const roofM = new THREE.MeshStandardMaterial({ map: slateTex(), roughness: 0.6 });
    const r = put(pav, new THREE.CylinderGeometry(0.6, 7.2, 6.5, 4), roofM, 0, 15.7, -6);
    r.rotation.y = Math.PI / 4; r.scale.set(1, 1, 1.32);
    pav.position.x = px;
    g.add(pav);
  }
  // The courtyard: pale paving, the pyramid.
  const pave = stone('#d8cfbf', 21);
  pave.map.repeat.set(20, 20);
  put(g, new THREE.BoxGeometry(160, 0.2, 78), pave, 0, -0.1, -48);
  const pyr = pyramid();
  pyr.position.copy(PYRAMID);
  g.add(pyr);
  // The quay: pavement, kerb, road, the river wall; the river; the far bank and its houses.
  const kerb = stone('#cfc6b6', 4);
  kerb.map.repeat.set(40, 1);
  put(g, new THREE.BoxGeometry(200, 0.24, 3), kerb, 0, 0.12, 1.5);
  const road = new THREE.MeshStandardMaterial({ color: '#55585e', roughness: 0.9 });
  put(g, new THREE.BoxGeometry(200, 0.1, 5), road, 0, 0.05, 5.5);
  for (let x = -90; x < 90; x += 2.4) put(g, new THREE.BoxGeometry(1.2, 0.012, 0.08), new THREE.MeshBasicMaterial({ color: '#efefe6' }), x, 0.11, 5.5).castShadow = false;
  put(g, new THREE.BoxGeometry(200, 0.26, 1.2), kerb, 0, 0.13, 8.6);
  put(g, new THREE.BoxGeometry(200, 0.8, 0.5), stone('#c7bba6', 6), 0, 0.5, 9.1);
  const normals = ripples();
  normals.repeat.set(40, 10);
  const river = put(g, new THREE.PlaneGeometry(260, 60).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4d7884', roughness: 0.12, normalMap: normals, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.6 }), 0, -1.6, 39);
  river.castShadow = false;
  put(g, new THREE.BoxGeometry(260, 3, 30), stone('#c7bba6', 8), 0, -0.3, 84);
  const houses = ['#efe6d4', '#e8dcc6', '#f2ead8', '#e4d8c0'];
  for (let x = -110; x < 110; x += 9) {
    const h = 9 + rand() * 4;
    put(g, new THREE.BoxGeometry(8.6, h, 8), new THREE.MeshStandardMaterial({ map: facadeTex(40 + Math.round(x), 3, 4), color: houses[Math.abs(Math.round(x / 9)) % 4], roughness: 0.85 }), x, h / 2, 76);
    put(g, new THREE.CylinderGeometry(3.2, 4.4, 3, 4, 1).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ map: slateTex(), roughness: 0.6 }), x, h + 1.5, 76).scale.set(1.35, 1, 1.25);
  }
  // Plane trees on the river side of the road, and lamp posts on the pavement.
  const leaf = [toy('#5f8f45', { roughness: 0.9 }), toy('#4a7a38', { roughness: 0.9 }), toy('#6f9f50', { roughness: 0.9 })];
  for (let x = -60; x <= 60; x += 7) {
    put(g, new THREE.CylinderGeometry(0.12, 0.18, 3, 8), toy('#9a8a70', { roughness: 0.9 }), x, 1.5, 8.6);
    for (let k = 0; k < 5; k++) put(g, new THREE.IcosahedronGeometry(1.0 + rand() * 0.5, 1), leaf[k % 3], x + (rand() - 0.5) * 1.6, 3.4 + rand() * 1.2, 8.6 + (rand() - 0.5) * 1.4);
  }
  const iron = toy('#1e2622', { metalness: 0.5 });
  for (let x = -57.5; x < 60; x += 7) {
    if (Math.abs(x - TRUCK_AT.x) < 4) continue;
    put(g, new THREE.CylinderGeometry(0.035, 0.06, 1.9, 8), iron, x, 0.95, 2.7);
    put(g, new THREE.SphereGeometry(0.11, 12, 8), toy('#fff4d6', { emissive: '#ffe9b0', emissiveIntensity: 0.3 }), x, 2.0, 2.7);
  }
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, r); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 12; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const s = 50 + rand() * 50; c.scale.set(s, s / 2, 1); c.position.set((rand() - 0.5) * 400, 60 + rand() * 50, (k % 2 ? 1 : -1) * (220 + rand() * 60)); g.add(c); }
  return Object.assign(g, { pane: front.pane, bars: front.bars, cam: front.cam, flow(t) { normals.offset.set(t * 0.012, t * 0.02); } });
}

/* ----------------------------------------------------------------- the truck --- */

/**
 * A small white truck with a furniture lift: a ladder on a turntable at the back of the bed, which swings round,
 * tips up and slides out its top half; and a basket that runs up it, kept level. `aimAt(world)` works out the
 * swing, the tip and the reach to put the basket there; `pose(p)` raises the ladder (0 folded, 1 there);
 * `ride(u)` runs the basket up it (0 at the foot, 1 at the top). Call aimAt after the truck is placed.
 */
export function buildTruck() {
  const g = new THREE.Group();
  const white = toy('#f2f2ee', { roughness: 0.35 }), grey = toy('#5a5f66'), glass = new THREE.MeshPhysicalMaterial({ color: '#1e2a34', roughness: 0.05, clearcoat: 1 });
  put(g, new RoundedBoxGeometry(0.72, 0.62, 0.76, 3, 0.08), white, 0.68, 0.52, 0);
  put(g, new THREE.BoxGeometry(0.04, 0.3, 0.64), glass, 1.045, 0.64, 0).rotation.z = -0.12;
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.36, 0.26, 0.01), glass, 0.74, 0.64, s * 0.383);
  put(g, new THREE.BoxGeometry(1.58, 0.1, 0.76), grey, -0.44, 0.3, 0);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(1.58, 0.16, 0.03), white, -0.44, 0.42, s * 0.365);
  put(g, new THREE.BoxGeometry(0.03, 0.16, 0.76), white, -1.22, 0.42, 0);
  for (const [x, z] of [[0.72, 0.36], [0.72, -0.36], [-0.75, 0.36], [-0.75, -0.36]]) { put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 20).rotateX(Math.PI / 2), toy('#151515', { roughness: 0.85 }), x, 0.16, z); put(g, new THREE.CylinderGeometry(0.08, 0.08, 0.125, 12).rotateX(Math.PI / 2), toy('#c9ccd0', { metalness: 0.8 }), x, 0.16, z); }
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.03, 0.06, 0.1), toy('#fffbea', { emissive: '#fff4c0', emissiveIntensity: 0.4 }), 1.045, 0.36, s * 0.27);
  put(g, new THREE.BoxGeometry(0.03, 0.08, 0.2), toy('#3a3d42'), 1.045, 0.28, 0);
  // The turntable at the back, the ladder's two sections, the ram, the basket.
  const steel = toy('#c9ccd0', { metalness: 0.75, roughness: 0.3 }), orange = toy('#f08a24', { roughness: 0.45 });
  const turn = new THREE.Group(); turn.position.set(-0.98, 0.42, 0); g.add(turn);
  put(turn, new THREE.CylinderGeometry(0.2, 0.22, 0.12, 20), orange, 0, 0, 0);
  const tip = new THREE.Group(); tip.position.y = 0.1; turn.add(tip);
  const LB = 3.2, LE = 3.2;
  for (const s of [-1, 1]) put(tip, new THREE.BoxGeometry(LB, 0.07, 0.05), steel, LB / 2, 0, s * 0.17);
  for (let x = 0.2; x < LB; x += 0.22) put(tip, new THREE.BoxGeometry(0.035, 0.035, 0.34), steel, x, 0, 0);
  put(tip, new THREE.BoxGeometry(0.3, 0.12, 0.42), orange, 0.1, -0.02, 0);
  const ext = new THREE.Group(); tip.add(ext);
  for (const s of [-1, 1]) put(ext, new THREE.BoxGeometry(LE, 0.06, 0.04), toy('#e4e6e8', { metalness: 0.7, roughness: 0.3 }), LE / 2, 0.06, s * 0.13);
  for (let x = 0.15; x < LE; x += 0.22) put(ext, new THREE.BoxGeometry(0.03, 0.03, 0.26), steel, x, 0.06, 0);
  const ram = put(g, new THREE.CylinderGeometry(0.045, 0.045, 1, 8), steel);
  const basket = new THREE.Group();
  put(basket, new THREE.BoxGeometry(0.52, 0.04, 0.52), steel, 0, 0, 0);
  for (const [x, z] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) put(basket, new THREE.BoxGeometry(0.03, 0.3, 0.03), steel, x, 0.15, z);
  for (const [x, z, w, d] of [[0, -0.25, 0.52, 0.03], [0, 0.25, 0.52, 0.03], [-0.25, 0, 0.03, 0.52], [0.25, 0, 0.03, 0.52]]) put(basket, new THREE.BoxGeometry(w, 0.03, d), orange, x, 0.3, z);
  g.add(basket);
  let YAW = 0, PITCH = 0, REACH = LB;
  const foot = new THREE.Vector3(-0.5, 0.36, 0), top = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const along = (s) => new THREE.Vector3(Math.cos(tip.rotation.z) * Math.cos(turn.rotation.y), Math.sin(tip.rotation.z), -Math.cos(tip.rotation.z) * Math.sin(turn.rotation.y)).multiplyScalar(s).add(turn.position).add(new THREE.Vector3(0, 0.1, 0));
  return Object.assign(g, {
    basket,
    aimAt(world) {
      g.updateMatrixWorld(true);
      const d = g.worldToLocal(world.clone()).sub(turn.position).sub(new THREE.Vector3(0, 0.16, 0));
      YAW = Math.atan2(-d.z, d.x); PITCH = Math.atan2(d.y, Math.hypot(d.x, d.z)); REACH = d.length();
    },
    pose(p) {
      turn.rotation.y = YAW * THREE.MathUtils.smoothstep(p, 0, 0.3);
      tip.rotation.z = PITCH * THREE.MathUtils.smoothstep(p, 0.15, 0.65);
      ext.position.x = (REACH - LE + 0.05) * THREE.MathUtils.smoothstep(p, 0.55, 1);
      const t = along(0.9);
      ram.position.copy(foot).lerp(t, 0.5); ram.scale.y = foot.distanceTo(t); ram.quaternion.setFromUnitVectors(up, top.copy(t).sub(foot).normalize());
    },
    ride(u) { basket.position.copy(along(0.35 + (ext.position.x + LE - 0.05 - 0.35) * u)).add(new THREE.Vector3(0, 0.06, 0)); basket.rotation.y = turn.rotation.y; },
  });
}

/** A delivery scooter with a top box. */
export function buildScooter(colour = '#2b2d33') {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(0.5, 0.14, 0.18, 2, 0.05), toy(colour, { roughness: 0.35 }), 0, 0.17, 0);
  put(g, new RoundedBoxGeometry(0.26, 0.07, 0.16, 2, 0.03), toy('#141414'), -0.06, 0.27, 0);
  put(g, new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), toy('#9aa0a6', { metalness: 0.7 }), 0.21, 0.34, 0).rotation.z = 0.3;
  put(g, new THREE.BoxGeometry(0.03, 0.025, 0.3), toy('#141414'), 0.26, 0.51, 0);
  put(g, new RoundedBoxGeometry(0.16, 0.14, 0.18, 2, 0.03), toy('#1a1a1a'), -0.24, 0.35, 0);
  for (const x of [-0.19, 0.22]) put(g, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16).rotateX(Math.PI / 2), toy('#141414'), x, 0.075, 0);
  return g;
}

/* --------------------------------------------------------------- the jewels --- */

const diamondMat = () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0, metalness: 0.1, clearcoat: 1, emissive: '#cfe0ff', emissiveIntensity: 0.35 });

/** The Empress's crown: a gold band set with emeralds and diamonds, eight diamond arches, the orb and cross. */
export function buildCrown(scale = 1) {
  const g = new THREE.Group(), au = gold(), diamond = diamondMat();
  const emerald = new THREE.MeshPhysicalMaterial({ color: '#18a058', roughness: 0.05, clearcoat: 1, emissive: '#0a4020', emissiveIntensity: 0.3 });
  const band = put(g, new THREE.CylinderGeometry(0.2, 0.2, 0.09, 40, 1, true), au, 0, 0.045, 0);
  band.material = au.clone(); band.material.side = THREE.DoubleSide;
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; put(g, new THREE.OctahedronGeometry(k % 2 ? 0.022 : 0.03), k % 2 ? diamond : emerald, Math.cos(a) * 0.205, 0.05, Math.sin(a) * 0.205); }
  for (let k = 0; k < 8; k++) {
    const arc = new THREE.Group();
    put(arc, new THREE.TorusGeometry(0.2, 0.012, 6, 24, Math.PI / 2), au, 0, 0.09, 0);
    for (let j = 1; j < 6; j++) { const u = (j / 6) * (Math.PI / 2); put(arc, new THREE.SphereGeometry(0.015, 8, 6), diamond, Math.cos(u) * 0.2, 0.09 + Math.sin(u) * 0.2, 0); }
    put(arc, new THREE.ConeGeometry(0.03, 0.07, 4), au, 0.2, 0.15, 0);
    arc.rotation.y = (k / 8) * TAU;
    g.add(arc);
  }
  put(g, new THREE.SphereGeometry(0.045, 16, 12), au, 0, 0.33, 0);
  put(g, new THREE.BoxGeometry(0.014, 0.08, 0.014), au, 0, 0.4, 0);
  put(g, new THREE.BoxGeometry(0.05, 0.014, 0.014), au, 0, 0.41, 0);
  g.scale.setScalar(scale);
  return g;
}

/** A necklace or a tiara laid on velvet: a curve of diamonds with bigger coloured stones. */
function jewel(kind, colour) {
  const g = new THREE.Group(), diamond = diamondMat();
  const gem = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.03, clearcoat: 1, emissive: colour, emissiveIntensity: 0.2 });
  const n = kind === 'tiara' ? 11 : 15;
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1), a = Math.PI * (0.12 + 0.76 * u);
    const big = k % 3 === 1 || k === (n - 1) / 2;
    const m = put(g, new THREE.OctahedronGeometry(big ? 0.032 : 0.018), big ? gem : diamond, Math.cos(a) * 0.2, kind === 'tiara' ? 0.02 + Math.sin(u * Math.PI) * 0.07 : 0.02, -Math.sin(a) * 0.2 * (kind === 'tiara' ? 0.45 : 1) + (kind === 'tiara' ? 0 : 0.1));
    m.scale.y = 0.6;
  }
  if (kind !== 'tiara') put(g, new THREE.OctahedronGeometry(0.05), gem, 0, 0.03, -0.12).scale.y = 0.6;
  return g;
}

/* -------------------------------------------------------------- the gallery --- */

/**
 * The Apollo Gallery, at toy scale: a long hall along z, gilded panelled walls under a painted, gilded vault;
 * parquet; four glass cases of jewels down the middle; the crown on its stand; the balcony window at the +z end
 * with daylight coming in; the famous diamond in its own case by the wall; a clock. `smash(i, p)` shatters case
 * i, `take(i, p)` lifts its jewels away; `time(min)` sets the clock; `dim(k)` lowers the lights.
 */
export function buildGallery() {
  const g = new THREE.Group();
  g.position.copy(GALLERY);
  const W = 4.2, L = 16, Hh = 3.2, R = W / 2;
  const parquet = canvasTexture(256, 256, (c, w) => { const r = rng(3); for (let y = 0; y < w; y += 32) for (let x = -32; x < w; x += 64) { const k = 0.85 + r() * 0.25; c.fillStyle = `rgb(${150 * k},${100 * k},${60 * k})`; c.fillRect(x + ((y / 32) % 2) * 32, y, 62, 30); } });
  parquet.wrapS = parquet.wrapT = THREE.RepeatWrapping; parquet.repeat.set(4, 16);
  put(g, new THREE.BoxGeometry(W, 0.1, L), new THREE.MeshStandardMaterial({ map: parquet, roughness: 0.62, metalness: 0 }), 0, -0.05, 0);
  const panels = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#4a321e'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 128) {
      c.fillStyle = '#d9a83c'; c.fillRect(x + 8, 20, 112, h - 40);
      c.fillStyle = '#7a5530'; c.fillRect(x + 22, 40, 84, h - 80);
      c.strokeStyle = '#f2cf6a'; c.lineWidth = 6; c.strokeRect(x + 30, 50, 68, h - 100);
      const grad = c.createLinearGradient(0, 70, 0, 70 + h * 0.4); grad.addColorStop(0, '#a8c0d8'); grad.addColorStop(1, '#e8d8b8');
      c.fillStyle = grad; c.fillRect(x + 40, 70, 48, h * 0.4);
      c.fillStyle = 'rgba(120,80,40,.6)'; c.beginPath(); c.ellipse(x + 64, 70 + h * 0.3, 14, 22, 0, 0, TAU); c.fill();
    }
  });
  panels.wrapS = THREE.RepeatWrapping; panels.repeat.set(L / 2.4, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: panels, roughness: 0.4, metalness: 0.3 });
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.2, Hh, L), wallMat, s * (R + 0.1), Hh / 2, 0);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.16, 0.14, L), gold(), s * (R - 0.02), Hh, 0);
  const vault = canvasTexture(512, 512, (c, w, h) => { c.fillStyle = '#c9a24a'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 128) for (let x = 0; x < w; x += 128) { const grad = c.createRadialGradient(x + 64, y + 54, 4, x + 64, y + 64, 48); grad.addColorStop(0, '#f4e2c4'); grad.addColorStop(0.5, '#9ab6d8'); grad.addColorStop(1, '#6f8fb8'); c.fillStyle = grad; c.beginPath(); c.ellipse(x + 64, y + 64, 46, 40, 0, 0, TAU); c.fill(); c.strokeStyle = '#f2cf6a'; c.lineWidth = 8; c.strokeRect(x + 6, y + 6, 116, 116); } });
  vault.wrapS = vault.wrapT = THREE.RepeatWrapping; vault.repeat.set(3, L / 2);
  const v = put(g, new THREE.CylinderGeometry(R, R, L, 40, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ map: vault, roughness: 0.45, metalness: 0.3, side: THREE.BackSide }), 0, Hh, 0);
  v.rotation.x = -Math.PI / 2;
  // The far end: the balcony window; the near end a wall.
  const end = new THREE.Shape([new THREE.Vector2(-R - 0.2, 0), new THREE.Vector2(R + 0.2, 0), new THREE.Vector2(R + 0.2, Hh + R + 0.2), new THREE.Vector2(-R - 0.2, Hh + R + 0.2)]);
  const hole = new THREE.Path(); hole.moveTo(-0.62, 0.05); hole.lineTo(0.62, 0.05); hole.lineTo(0.62, 2.2); hole.absarc(0, 2.2, 0.62, 0, Math.PI, false); hole.lineTo(-0.62, 0.05);
  end.holes.push(hole);
  put(g, new THREE.ExtrudeGeometry(end, { depth: 0.2, bevelEnabled: false }), wallMat, 0, 0, L / 2);
  put(g, new THREE.BoxGeometry(W + 0.4, Hh + R + 0.2, 0.2), wallMat, 0, (Hh + R + 0.2) / 2, -L / 2 - 0.1);
  // Outside the window: the sky over the river, and the balcony's railing.
  const skyTex = canvasTexture(64, 128, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8dbcef'); gr.addColorStop(0.7, '#dfeaf2'); gr.addColorStop(0.72, '#e8dcc6'); gr.addColorStop(1, '#cfc2a8'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const sky = put(g, new THREE.PlaneGeometry(4, 5), new THREE.MeshBasicMaterial({ map: skyTex, fog: false }), 0, 1.8, L / 2 + 1.6);
  sky.rotation.y = Math.PI; sky.castShadow = false;
  const iron = toy('#1e2124', { metalness: 0.6, roughness: 0.4 });
  for (let x = -0.8; x <= 0.81; x += 0.1) put(g, new THREE.BoxGeometry(0.02, 0.42, 0.02), iron, x, 0.21, L / 2 + 0.9);
  put(g, new THREE.BoxGeometry(1.7, 0.04, 0.04), iron, 0, 0.43, L / 2 + 0.9);
  put(g, new THREE.BoxGeometry(1.8, 0.1, 1.0), stone('#d9cab0', 11), 0, -0.05, L / 2 + 0.6);
  const pane = put(g, new THREE.PlaneGeometry(1.24, 2.82), new THREE.MeshPhysicalMaterial({ color: '#dff0ff', roughness: 0.02, transparent: true, opacity: 0.3, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }), 0, 1.46, L / 2 + 0.1);
  pane.castShadow = false;
  const daylight = new THREE.SpotLight('#fff3dc', 18, 18, 0.7, 0.6, 1.2);
  daylight.position.set(0, 2.2, L / 2 + 1.5); daylight.target.position.set(0, 0, L / 2 - 2);
  g.add(daylight, daylight.target);
  const lamps = [-5, 0, 5].map((z) => { const l = new THREE.PointLight('#ffd9a0', 2.2, 7, 1.4); l.position.set(0, Hh + 0.9, z); g.add(l); put(g, new THREE.SphereGeometry(0.16, 12, 8), toy('#fff2c8', { emissive: '#ffd88a', emissiveIntensity: 1.4 }), 0, Hh + 1.1, z); return l; });
  // The cases: glass boxes on gilded stands, jewels on dark blue velvet.
  const caseGlass = new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0.02, transparent: true, opacity: 0.2, clearcoat: 1, depthWrite: false });
  const edge = gold();
  const cases = [];
  const kinds = [['tiara', '#2a5bd8'], ['necklace', '#18a058'], ['necklace', '#2a5bd8'], ['tiara', '#c8102e']];
  [4.6, 1.8, -1.8, -4.6].forEach((z, i) => {
    const c = new THREE.Group();
    put(c, new THREE.BoxGeometry(0.74, 0.42, 0.52), edge, 0, 0.21, 0);
    put(c, new THREE.BoxGeometry(0.7, 0.02, 0.48), toy('#16205a', { roughness: 0.9 }), 0, 0.43, 0);
    const box = new THREE.Group(); c.add(box);
    const glass = put(box, new THREE.BoxGeometry(0.7, 0.34, 0.48), caseGlass, 0, 0.61, 0);
    glass.castShadow = false;
    for (const [x, z2] of [[-0.35, -0.24], [0.35, -0.24], [-0.35, 0.24], [0.35, 0.24]]) put(box, new THREE.BoxGeometry(0.015, 0.34, 0.015), edge, x, 0.61, z2);
    const j = jewel(...kinds[i]);
    j.position.set(0, 0.44, 0); j.scale.setScalar(1.15);
    c.add(j);
    const rand = rng(50 + i);
    const shards = [];
    for (let k = 0; k < 30; k++) {
      const s = put(c, new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05 + rand() * 0.06, 0.015, 0), new THREE.Vector3(rand() * 0.04, 0.06 + rand() * 0.06, 0)]), new THREE.MeshPhysicalMaterial({ color: '#cfe6f6', roughness: 0, transparent: true, opacity: 0.7, clearcoat: 1, side: THREE.DoubleSide, emissive: '#bfe0f6', emissiveIntensity: 0.3 }));
      s.geometry.computeVertexNormals(); s.castShadow = false; s.visible = false;
      s.userData.v = new THREE.Vector3((rand() - 0.5) * 1.6, rand() * 1.0 + 0.3, (rand() - 0.5) * 1.6); s.userData.r = rand() * 10;
      shards.push(s);
    }
    c.position.set(0, 0, z);
    g.add(c);
    cases.push({ c, box, j, shards });
  });
  // The crown on its own stand, near the window.
  const crownStand = new THREE.Group();
  put(crownStand, new THREE.CylinderGeometry(0.18, 0.22, 0.5, 24), gold(), 0, 0.25, 0);
  put(crownStand, new THREE.CylinderGeometry(0.17, 0.17, 0.02, 24), toy('#16205a'), 0, 0.51, 0);
  const crown = buildCrown(0.5);
  crown.position.set(0, 0.52, 0);
  crownStand.add(crown);
  crownStand.position.set(-1.2, 0, 6.6);
  g.add(crownStand);
  // The famous diamond: its own case against the wall, spot-lit.
  const regent = new THREE.Group();
  put(regent, new THREE.BoxGeometry(0.42, 0.55, 0.42), gold(), 0, 0.275, 0);
  put(regent, new THREE.BoxGeometry(0.4, 0.02, 0.4), toy('#16205a'), 0, 0.56, 0);
  const big = put(regent, new THREE.OctahedronGeometry(0.07, 0), diamondMat(), 0, 0.64, 0);
  big.scale.set(1, 0.72, 1);
  big.material.emissiveIntensity = 0.6;
  put(regent, new THREE.BoxGeometry(0.4, 0.36, 0.4), caseGlass, 0, 0.75, 0).castShadow = false;
  const sparkle = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#e8f2ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
  sparkle.position.set(0, 0.64, 0); sparkle.scale.setScalar(0.35);
  regent.add(sparkle);
  const spot = new THREE.SpotLight('#ffffff', 6, 4, 0.3, 0.5, 1.2);
  spot.position.set(0, 2.4, 0.3); spot.target.position.set(0, 0.6, 0);
  regent.add(spot, spot.target);
  regent.position.set(R - 0.45, 0, -0.2);
  g.add(regent);
  // The clock on the west wall.
  const clockTex = canvasTexture(256, 256, (c, w) => { c.fillStyle = '#f7f1e2'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 6, 0, TAU); c.fill(); c.strokeStyle = '#d9a83c'; c.lineWidth = 12; c.stroke(); c.fillStyle = '#222'; for (let k = 0; k < 60; k++) { const a = (k / 60) * TAU, big2 = k % 5 === 0; c.save(); c.translate(w / 2 + Math.sin(a) * 100, w / 2 - Math.cos(a) * 100); c.rotate(a); c.fillRect(big2 ? -4 : -1.5, big2 ? -12 : -5, big2 ? 8 : 3, big2 ? 24 : 10); c.restore(); } });
  const clock = new THREE.Group();
  put(clock, new THREE.CylinderGeometry(0.4, 0.4, 0.06, 40).rotateX(Math.PI / 2), gold(), 0, 0, -0.03);
  put(clock, new THREE.CircleGeometry(0.36, 40), new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.5 }), 0, 0, 0.005);
  const handMat = toy('#141414');
  const minute = new THREE.Group(), hour = new THREE.Group();
  put(minute, new THREE.BoxGeometry(0.02, 0.3, 0.01).translate(0, 0.13, 0), handMat, 0, 0, 0.015);
  put(hour, new THREE.BoxGeometry(0.03, 0.2, 0.01).translate(0, 0.08, 0), handMat, 0, 0, 0.022);
  put(clock, new THREE.SphereGeometry(0.025, 10, 8), gold(), 0, 0, 0.03);
  clock.add(minute, hour);
  clock.position.set(-R + 0.02, 2.4, 2.8); clock.rotation.y = Math.PI / 2;
  g.add(clock);
  return Object.assign(g, {
    cases, crown, crownStand, regent, big, sparkle, pane, clock, lamps, L, W,
    reset() { cases.forEach(({ box, j, shards }) => { box.visible = true; j.visible = true; j.position.y = 0.44; j.scale.setScalar(1.15); shards.forEach((s) => { s.visible = false; }); }); crown.visible = true; pane.visible = true; },
    smash(i, p) {
      const { box, shards } = cases[i];
      box.visible = p <= 0;
      shards.forEach((s) => {
        s.visible = p > 0;
        const fall = Math.min(p * 1.6, 1);
        const y = Math.max(0.005, 0.61 + s.userData.v.y * fall * 0.5 - 2.2 * fall * fall);
        s.position.set(s.userData.v.x * fall * 0.6, y, s.userData.v.z * fall * 0.6);
        s.rotation.set(y > 0.01 ? fall * s.userData.r : -Math.PI / 2, fall * s.userData.r * 0.7, 0);
      });
    },
    take(i, p) { const { j } = cases[i]; j.visible = p < 1; j.position.y = 0.44 + p * 0.5; j.scale.setScalar(1.15 * (1 - p * 0.6)); },
    time(minutes) { minute.rotation.z = -(minutes / 60) * TAU; hour.rotation.z = -((9 + minutes / 60) / 12) * TAU; },
    shine(t) { sparkle.scale.setScalar(0.3 + Math.sin(t * 6) * 0.08); big.rotation.y = t * 0.8; },
    dim(k) { lamps.forEach((l) => { l.intensity = 2.2 * k; }); daylight.intensity = 18 * k; },
  });
}

/* --------------------------------------------------------------- the office --- */

/** A security desk: a wall of little screens, a desk and a monitor whose screen draws a password box. */
export function buildOffice() {
  const g = new THREE.Group();
  g.position.copy(OFFICE);
  put(g, new THREE.BoxGeometry(8, 0.1, 6), toy('#6f6a60', { roughness: 0.9 }), 0, -0.05, 0);
  const wall = toy('#cfc8b8', { roughness: 0.9 });
  put(g, new THREE.BoxGeometry(8, 3, 0.2), wall, 0, 1.5, -1.6);
  put(g, new THREE.BoxGeometry(0.2, 3, 6), wall, -2.2, 1.5, 1.4);
  const fuzz = canvasTexture(128, 96, (c, w, h) => { const r = rng(4); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = 60 + r() * 60; c.fillStyle = `rgb(${k},${k + 6},${k + 10})`; c.fillRect(x, y, 2, 2); } });
  for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) { put(g, new THREE.BoxGeometry(0.62, 0.44, 0.05), toy('#1a1c20'), -0.9 + k * 0.68, 1.7 + r * 0.5, -1.47); put(g, new THREE.PlaneGeometry(0.56, 0.38), new THREE.MeshBasicMaterial({ map: fuzz }), -0.9 + k * 0.68, 1.7 + r * 0.5, -1.44).castShadow = false; }
  put(g, new THREE.BoxGeometry(2.6, 0.06, 0.9), toy('#5a4632'), 0.1, 0.62, -0.7);
  for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.05, 0.62, 0.8), toy('#3a2e22'), 0.1 + sx * 1.22, 0.31, -0.7);
  const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 400;
  const ctx = canvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(canvas); screenTex.colorSpace = THREE.SRGBColorSpace;
  put(g, new RoundedBoxGeometry(0.98, 0.64, 0.05, 3, 0.02), toy('#1a1c20'), 0.1, 1.05, -0.85);
  const screen = put(g, new THREE.PlaneGeometry(0.92, 0.575), new THREE.MeshBasicMaterial({ map: screenTex }), 0.1, 1.05, -0.82);
  screen.castShadow = false;
  put(g, new THREE.BoxGeometry(0.05, 0.2, 0.05), toy('#1a1c20'), 0.1, 0.72, -0.88);
  put(g, new THREE.BoxGeometry(0.3, 0.015, 0.2), toy('#1a1c20'), 0.1, 0.65, -0.88);
  put(g, new THREE.BoxGeometry(0.62, 0.02, 0.2), toy('#2a2c30'), 0.1, 0.66, -0.5);
  put(g, new THREE.CylinderGeometry(0.05, 0.045, 0.11, 16), toy('#c8102e'), 0.85, 0.71, -0.5);
  let drawn = '';
  function draw(typed, ok, caret) {
    const key = `${typed}|${ok}|${caret}`; if (key === drawn) return; drawn = key;
    ctx.fillStyle = '#1d3557'; ctx.fillRect(0, 0, 640, 400);
    // A padlock, drawn.
    ctx.fillStyle = '#ffe14a'; ctx.fillRect(282, 58, 76, 56); ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 12; ctx.beginPath(); ctx.arc(320, 58, 24, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#f2f4f8'; ctx.beginPath(); ctx.roundRect(100, 150, 440, 92, 14); ctx.fill();
    ctx.fillStyle = '#16181c'; ctx.font = '800 64px "Montserrat", "Helvetica Neue", Arial'; ctx.textAlign = 'left';
    ctx.fillText(typed, 128, 220);
    if (caret) { const w = ctx.measureText(typed).width; ctx.fillRect(132 + w, 166, 6, 60); }
    ctx.fillStyle = ok ? '#2bb24c' : '#4a6fa5'; ctx.beginPath(); ctx.roundRect(220, 272, 200, 84, 14); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.lineCap = 'round';
    if (ok) { ctx.beginPath(); ctx.moveTo(286, 314); ctx.lineTo(310, 338); ctx.lineTo(356, 290); ctx.stroke(); } else { ctx.beginPath(); ctx.moveTo(300, 314); ctx.lineTo(340, 314); ctx.moveTo(324, 296); ctx.lineTo(342, 314); ctx.lineTo(324, 332); ctx.stroke(); }
    screenTex.needsUpdate = true;
  }
  draw('', false, true);
  return Object.assign(g, { screen, type(word, n, ok, caret = false) { draw(word.slice(0, n), ok, caret); } });
}

/* -------------------------------------------------------------- the airport --- */

/** A runway, a glass terminal, a plane at its stand, and a police car with flashing lights (`flash(t)`). */
export function buildAirport() {
  const g = new THREE.Group();
  g.position.copy(AIRPORT);
  put(g, new THREE.BoxGeometry(220, 0.2, 220), toy('#9aa486', { roughness: 0.95 }), 0, -0.12, 0);
  put(g, new THREE.BoxGeometry(220, 0.04, 10), toy('#4c4f55', { roughness: 0.9 }), 0, 0.0, -10);
  for (let x = -100; x < 100; x += 5) put(g, new THREE.BoxGeometry(2.4, 0.01, 0.2), new THREE.MeshBasicMaterial({ color: '#f2f2ea' }), x, 0.03, -10).castShadow = false;
  put(g, new THREE.BoxGeometry(40, 0.04, 16), toy('#8d8f94', { roughness: 0.9 }), 0, 0.0, 6);
  put(g, new THREE.BoxGeometry(60, 5, 8), new THREE.MeshPhysicalMaterial({ color: '#5a86a6', metalness: 0.4, roughness: 0.15, clearcoat: 1 }), 0, 2.5, 20);
  put(g, new THREE.BoxGeometry(62, 0.5, 9), toy('#e8eaee'), 0, 5.2, 20);
  const plane = new THREE.Group();
  const white = toy('#f4f6f8', { roughness: 0.3 });
  put(plane, new THREE.CapsuleGeometry(0.75, 8, 8, 24).rotateZ(Math.PI / 2), white, 0, 1.4, 0);
  put(plane, new THREE.ConeGeometry(0.75, 1.6, 24).rotateZ(Math.PI / 2), white, -5.2, 1.55, 0).scale.set(1, 0.7, 1);
  const wingShape = new THREE.Shape([new THREE.Vector2(0, -0.6), new THREE.Vector2(1.4, -0.6), new THREE.Vector2(-0.6, -5.6), new THREE.Vector2(-1.4, -5.6)]);
  for (const s of [-1, 1]) { const w = put(plane, new THREE.ExtrudeGeometry(wingShape, { depth: 0.1, bevelEnabled: false }).rotateX(Math.PI / 2), white, 0.6, 1.15, 0); w.scale.z = -s; }
  put(plane, new THREE.BoxGeometry(1.4, 2.0, 0.12), toy('#1d3557'), -4.8, 2.6, 0).rotation.z = -0.35;
  put(plane, new THREE.BoxGeometry(0.9, 0.1, 3.4), white, -4.9, 1.7, 0);
  for (const s of [-1, 1]) put(plane, new THREE.CylinderGeometry(0.34, 0.38, 1.3, 16).rotateZ(Math.PI / 2), toy('#c9ccd0', { metalness: 0.6 }), 0.9, 0.75, s * 2.2);
  for (let x = -3.6; x < 3.6; x += 0.5) put(plane, new THREE.SphereGeometry(0.08, 8, 6), toy('#1e2a34'), x, 1.65, 0.72);
  put(plane, new THREE.BoxGeometry(8.4, 0.16, 0.02), toy('#2a5bd8'), -0.4, 1.25, 0.76);
  put(plane, new THREE.BoxGeometry(0.4, 0.4, 0.1), toy('#1e2a34'), 4.25, 1.75, 0.5).rotation.y = 0.5;
  for (const [x, z] of [[3.4, 0], [-0.6, 0.9], [-0.6, -0.9]]) put(plane, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12).rotateX(Math.PI / 2), toy('#151515'), x, 0.16, z);
  plane.position.set(-3, 0, 4);
  g.add(plane);
  const police = buildPoliceCar();
  police.position.set(3.2, 0, 7.6); police.rotation.y = -0.5;
  g.add(police);
  return Object.assign(g, { police, flash: (t) => police.flash(t) });
}

/** A French police car: white, with blue and red stripes and a blue light bar that flashes. */
export function buildPoliceCar() {
  const g = new THREE.Group();
  const white = toy('#f4f6f8', { roughness: 0.35 });
  put(g, new RoundedBoxGeometry(1.6, 0.36, 0.7, 3, 0.1), white, 0, 0.34, 0);
  put(g, new RoundedBoxGeometry(0.9, 0.3, 0.66, 3, 0.08), white, -0.1, 0.62, 0);
  put(g, new RoundedBoxGeometry(0.84, 0.22, 0.68, 3, 0.06), new THREE.MeshPhysicalMaterial({ color: '#1e2a34', roughness: 0.05, clearcoat: 1 }), -0.1, 0.64, 0);
  for (const [c, y] of [['#1f3fa8', 0.36], ['#d22630', 0.29]]) for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(1.62, 0.05, 0.01), toy(c), 0, y, s * 0.355);
  for (const [x, z] of [[0.52, 0.33], [0.52, -0.33], [-0.52, 0.33], [-0.52, -0.33]]) put(g, new THREE.CylinderGeometry(0.16, 0.16, 0.12, 16).rotateX(Math.PI / 2), toy('#151515'), x, 0.16, z);
  const bar = [-1, 1].map((s) => put(g, new THREE.BoxGeometry(0.18, 0.08, 0.24), new THREE.MeshStandardMaterial({ color: '#2244ff', emissive: '#2244ff', emissiveIntensity: 0 }), -0.1 + s * 0.11, 0.81, 0));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: '#4466ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  glow.position.set(-0.1, 0.84, 0); glow.scale.setScalar(1.2);
  g.add(glow);
  return Object.assign(g, { flash(t) { const on = Math.sin(t * 14) > 0; bar[0].material.emissiveIntensity = on ? 4 : 0.2; bar[1].material.emissiveIntensity = on ? 0.2 : 4; glow.material.opacity = 0.5 + 0.35 * Math.sin(t * 28); } });
}

/** An advert poster on a stand: the lift going up to a window, five stars, no words and no name. */
export function buildAdvert() {
  const g = new THREE.Group();
  const star = (c, x, y, r) => { c.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); };
  const tex = canvasTexture(640, 800, (c, w, h) => {
    const grd = c.createLinearGradient(0, 0, 0, h); grd.addColorStop(0, '#ffd23f'); grd.addColorStop(1, '#ff9f1c'); c.fillStyle = grd; c.fillRect(0, 0, w, h);
    // A cream building with a window up high, the truck below, its ladder to the window.
    c.fillStyle = '#f3ead6'; c.fillRect(380, 120, 260, 560);
    c.fillStyle = '#34465a'; c.beginPath(); c.moveTo(440, 340); c.lineTo(440, 230); c.arc(490, 230, 50, Math.PI, 0); c.lineTo(540, 340); c.fill();
    c.fillStyle = '#1e2124'; c.fillRect(410, 340, 160, 10);
    c.fillStyle = '#ffffff'; c.fillRect(60, 560, 220, 80); c.fillRect(280, 580, 80, 60);
    c.fillStyle = '#141414'; for (const x of [110, 310]) { c.beginPath(); c.arc(x, 650, 26, 0, TAU); c.fill(); }
    c.strokeStyle = '#d9dde2'; c.lineWidth = 16; c.beginPath(); c.moveTo(90, 560); c.lineTo(420, 330); c.stroke();
    c.lineWidth = 4; for (let k = 1; k < 12; k++) { const x = 90 + (330 * k) / 12, y = 560 - (230 * k) / 12; c.beginPath(); c.moveTo(x - 8, y - 12); c.lineTo(x + 8, y + 12); c.stroke(); }
    c.fillStyle = '#f08a24'; c.fillRect(380, 290, 70, 40);
    c.fillStyle = '#ffffff'; for (let k = 0; k < 5; k++) star(c, 120 + k * 100, 110, 38);
    // Speed lines beside the basket.
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 8; c.lineCap = 'round';
    for (const [x, y] of [[300, 300], [280, 330], [310, 360]]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + 50, y - 30); c.stroke(); }
  });
  put(g, new THREE.PlaneGeometry(1.6, 2.0), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.15 }), 0, 1.65, 0.03).castShadow = false;
  put(g, new THREE.BoxGeometry(1.74, 2.14, 0.06), toy('#2a3a2e', { metalness: 0.4 }), 0, 1.65, -0.01);
  for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.06, 0.6, 0.06), toy('#2a3a2e', { metalness: 0.4 }), sx * 0.7, 0.3, -0.01);
  return g;
}

/** Flames that sputter and go out in a puff of smoke, for the lift that would not burn: `burn(t, p, out)`. */
export function buildFizzle() {
  const g = new THREE.Group();
  const flameMap = canvasTexture(64, 128, (c, w, h) => {
    // A teardrop: red at the rim, orange, a yellow-white core low down.
    const drop = (k, colour) => { c.fillStyle = colour; c.beginPath(); c.moveTo(w / 2, h * (0.04 + 0.2 * (1 - k))); c.bezierCurveTo(w * (0.5 + 0.5 * k), h * 0.45, w * (0.5 + 0.48 * k), h * 0.95, w / 2, h * (0.97 - 0.06 * (1 - k))); c.bezierCurveTo(w * (0.5 - 0.48 * k), h * 0.95, w * (0.5 - 0.5 * k), h * 0.45, w / 2, h * (0.04 + 0.2 * (1 - k))); c.fill(); };
    drop(1, '#e8401a'); drop(0.72, '#ff8a1f'); drop(0.42, '#ffd23f'); drop(0.2, '#fff6c8');
  });
  const flames = Array.from({ length: 9 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameMap, transparent: true, depthWrite: false })); s.userData.ph = i * 0.37; g.add(s); return s; });
  const smokeMap = glowMap();
  const smoke = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, color: '#8a8a8a', transparent: true, depthWrite: false })); s.userData.ph = i / 12; g.add(s); return s; });
  const glow = new THREE.PointLight('#ff9a40', 0, 3, 1.5); glow.position.y = 0.2; g.add(glow);
  return Object.assign(g, {
    burn(t, p, out) {
      glow.intensity = 1.5 * p * (1 - out) * (0.8 + 0.2 * Math.sin(t * 30));
      flames.forEach((s, i) => { const life = (t * 2.2 + s.userData.ph) % 1; s.visible = p > 0 && out < 1; s.position.set((i - 4) * 0.045 + Math.sin(t * 9 + i) * 0.02, 0.12 + life * 0.3, (i % 2 - 0.5) * 0.12); const k = p * (1 - out) * (0.7 + 0.3 * Math.sin(t * 20 + i)); s.scale.set(0.16 * k, 0.42 * k * (1 - life * 0.6), 1); s.material.opacity = (1 - life) * (1 - out); });
      smoke.forEach((s) => { const life = (t * 0.7 + s.userData.ph) % 1; s.visible = out > 0; s.position.set(Math.sin(s.userData.ph * 20) * 0.08 + life * 0.1, 0.12 + life * 0.8, 0); s.scale.setScalar(0.25 + life * 0.8); s.material.opacity = Math.min(out * 2, 1) * (1 - life) * 0.75; });
    },
  });
}
