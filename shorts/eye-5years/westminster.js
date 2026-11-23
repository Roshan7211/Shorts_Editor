/*
 * Westminster from the Big Ben Short, reused by the London Eye Short as the far bank (its toy wheel left out):
 *
 *   WESTMINSTER (origin)  the Elizabeth Tower on the riverbank, the Palace's long Gothic front running west of it,
 *                         Westminster Bridge to the east, the Thames in front, the London Eye across the river.
 *   YARD (x = 400)        the yard where the first bell was tested: cobbles, walls, the bell on its timber frame.
 *   BELFRY (x = 800)      inside the top of the tower: the great bell in its frame, the hammer, the quarter bells,
 *                         arches open to the sky.
 *   CLOCKROOM (x = 1200)  the clock's works, the pendulum, and the little pile of old pennies on it.
 *
 * Units are the Wobbly Bridge's: a person is about 0.65 tall (one unit is about 2.8 m). North is -z; the camera
 * mostly looks across the river from the south.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { ripples, stone } from './london.js';

const TAU = Math.PI * 2;
export const YARD = new THREE.Vector3(400, 0, 0), BELFRY = new THREE.Vector3(800, 0, 0), CLOCKROOM = new THREE.Vector3(1200, 0, 0);
/** The tower: width, where the clock faces are (their centres' height and radius), the belfry and the top. */
export const TW = 4.4, FACE_Y = 23, FACE_R = 1.75, BELFRY_Y = [26, 29.6], TOP = 37;
export const RIVER_Z = 6;

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const gold = () => new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.25 });

/** Honey-coloured Gothic stonework: tall panels with tracery heads, string courses, small windows. */
function gothic(seed, { panels = 4, rows = 2, window = true } = {}) {
  const tex = canvasTexture(256, 256, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = '#cdb78e'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,230' : '90,70,40'},${rand() * 0.07})`; g.fillRect(rand() * w, rand() * h, 2, 2); }
    const pw = w / panels, ph = h / rows;
    for (let r = 0; r < rows; r++) for (let p = 0; p < panels; p++) {
      const x = p * pw, y = r * ph;
      g.strokeStyle = 'rgba(80,60,35,.55)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(x + 6, y + ph - 4); g.lineTo(x + 6, y + 26); g.quadraticCurveTo(x + pw / 2, y + 2, x + pw - 6, y + 26); g.lineTo(x + pw - 6, y + ph - 4); g.stroke();
      g.fillStyle = 'rgba(255,245,215,.35)'; g.fillRect(x + 1, y, 3, ph);
      if (window && r % 2 === 0) { g.fillStyle = '#2e3a44'; g.beginPath(); g.moveTo(x + pw * 0.32, y + ph * 0.85); g.lineTo(x + pw * 0.32, y + ph * 0.45); g.quadraticCurveTo(x + pw / 2, y + ph * 0.3, x + pw * 0.68, y + ph * 0.45); g.lineTo(x + pw * 0.68, y + ph * 0.85); g.fill(); }
      g.fillStyle = 'rgba(80,60,35,.45)'; g.fillRect(x, y + ph - 5, pw, 5);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
}

/* ------------------------------------------------------------------ the clock --- */

/** A dial: white opal glass in an iron tracery of spokes and rings, black Roman numerals, a gilt rim. */
function dialTexture() {
  return canvasTexture(1024, 1024, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#b8955a'; g.fillRect(0, 0, w, w);
    g.fillStyle = '#fbf7ea'; g.beginPath(); g.arc(c, c, c * 0.96, 0, TAU); g.fill();
    // The iron tracery: rings and spokes of the glass panes.
    g.strokeStyle = 'rgba(40,40,40,.35)'; g.lineWidth = 3;
    for (const r of [0.22, 0.42, 0.58]) { g.beginPath(); g.arc(c, c, c * r, 0, TAU); g.stroke(); }
    for (let k = 0; k < 60; k++) { const a = (k / 60) * TAU; g.beginPath(); g.moveTo(c + Math.cos(a) * c * 0.22, c + Math.sin(a) * c * 0.22); g.lineTo(c + Math.cos(a) * c * 0.62, c + Math.sin(a) * c * 0.62); g.stroke(); }
    // The chapter ring: minute marks and numerals.
    g.fillStyle = '#16181c'; g.beginPath(); g.arc(c, c, c * 0.93, 0, TAU); g.arc(c, c, c * 0.66, 0, TAU, true); g.fill();
    g.fillStyle = '#fbf7ea'; g.beginPath(); g.arc(c, c, c * 0.9, 0, TAU); g.arc(c, c, c * 0.69, 0, TAU, true); g.fill();
    for (let k = 0; k < 60; k++) { const a = (k / 60) * TAU; g.fillStyle = '#16181c'; g.save(); g.translate(c + Math.sin(a) * c * 0.875, c - Math.cos(a) * c * 0.875); g.rotate(a); g.fillRect(-3, -8, 6, k % 5 ? 14 : 22); g.restore(); }
    const ROMAN = ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    g.font = '700 70px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    ROMAN.forEach((n, k) => { const a = (k / 12) * TAU; g.save(); g.translate(c + Math.sin(a) * c * 0.76, c - Math.cos(a) * c * 0.76); g.rotate(a); g.fillStyle = '#16181c'; g.fillText(n, 0, 0); g.restore(); });
    g.strokeStyle = '#e2b34a'; g.lineWidth = 18; g.beginPath(); g.arc(c, c, c * 0.955, 0, TAU); g.stroke();
  });
}

/** A clock: the dial and its two hands. `set(hours, minutes)`; `minute` is the minute hand's group. */
function clock(r) {
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 64), new THREE.MeshStandardMaterial({ map: dialTexture(), roughness: 0.6, color: '#e8e2d2' }));
  g.add(face);
  const iron = toy('#1a1c20', { metalness: 0.4, roughness: 0.4 });
  const hand = (len, wid) => {
    const h = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-wid * 0.5, -len * 0.15); s.lineTo(wid * 0.5, -len * 0.15); s.lineTo(wid * 0.35, len * 0.8); s.lineTo(wid * 1.2, len * 0.85); s.lineTo(0, len); s.lineTo(-wid * 1.2, len * 0.85); s.lineTo(-wid * 0.35, len * 0.8); s.lineTo(-wid * 0.5, -len * 0.15);
    h.add(shade(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: false }), iron)));
    h.position.z = 0.02;
    g.add(h);
    return h;
  };
  const hour = hand(r * 0.55, r * 0.07), minute = hand(r * 0.85, r * 0.045);
  minute.position.z = 0.07;
  put(g, new THREE.CylinderGeometry(r * 0.06, r * 0.06, 0.12, 16).rotateX(Math.PI / 2), gold(), 0, 0, 0.1);
  return Object.assign(g, { hour, minute, set(h, m) { minute.rotation.z = -(m / 60) * TAU; hour.rotation.z = -((h % 12) / 12 + m / 720) * TAU; } });
}

/* ------------------------------------------------------------------ the tower --- */

/** The Elizabeth Tower: the shaft, the clock stage with four dials, the belfry, the spire and its lantern. */
export function buildTower() {
  const g = new THREE.Group();
  const shaft = gothic(5, { panels: 3, rows: 2 });
  shaft.map.repeat.set(1, 6);
  put(g, new THREE.BoxGeometry(TW, 20, TW), shaft, 0, 10, 0);
  // Corner buttresses running up the shaft, a band at the foot of the clock stage.
  const plain = stone('#cdb78e', 31);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.4, 21, 0.4), plain, sx * (TW / 2 + 0.05), 10.5, sz * (TW / 2 + 0.05));
  put(g, new THREE.BoxGeometry(TW + 0.7, 0.5, TW + 0.7), plain, 0, 20.3, 0);
  // The clock stage: a little wider, a dial on each face in a gilded square.
  const cw = TW + 0.6;
  const stage = gothic(9, { panels: 2, rows: 1, window: false });
  put(g, new THREE.BoxGeometry(cw, 5.6, cw), stage, 0, 23.2, 0);
  const goldFrame = new THREE.MeshStandardMaterial({ color: '#d8a640', metalness: 0.8, roughness: 0.35 });
  const clocks = [];
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * TAU, f = new THREE.Group();
    put(f, new THREE.BoxGeometry(cw - 0.3, cw - 0.3, 0.06), goldFrame, 0, 0, 0);
    const c = clock(FACE_R);
    c.position.z = 0.05;
    f.add(c);
    f.position.set(Math.sin(a) * (cw / 2 + 0.02), FACE_Y, Math.cos(a) * (cw / 2 + 0.02));
    f.rotation.y = a;
    g.add(f);
    clocks.push(c);
  }
  put(g, new THREE.BoxGeometry(cw + 0.3, 0.45, cw + 0.3), plain, 0, 26.1, 0);
  // The belfry: open arches on each side, shadows inside, the bell just seen.
  const belfry = new THREE.Group();
  put(belfry, new THREE.BoxGeometry(TW, 3.6, TW), new THREE.MeshStandardMaterial({ color: '#1b1a18', roughness: 1 }), 0, 1.8, 0);
  for (let k = 0; k < 4; k++) for (let i = -1; i <= 1; i++) {
    const a = (k / 4) * TAU, d = TW / 2 + 0.05;
    const p = put(belfry, new THREE.BoxGeometry(0.28, 3.6, 0.3), plain, Math.sin(a) * d + Math.cos(a) * (i * 1.45), 1.8, Math.cos(a) * d - Math.sin(a) * (i * 1.45));
    p.rotation.y = a;
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(belfry, new THREE.BoxGeometry(0.5, 3.8, 0.5), plain, sx * (TW / 2), 1.9, sz * (TW / 2));
  put(belfry, new THREE.BoxGeometry(TW + 0.5, 0.4, TW + 0.5), plain, 0, 3.75, 0);
  belfry.position.y = BELFRY_Y[0];
  g.add(belfry);
  // The spire: a steep roof of iron, gilded ribs and crockets, a lantern, a cross and orb.
  const roofTex = canvasTexture(128, 256, (gr, w, h) => { gr.fillStyle = '#4a5560'; gr.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 12) { gr.fillStyle = 'rgba(20,25,30,.5)'; gr.fillRect(0, y, w, 2); } gr.fillStyle = '#d8a640'; gr.fillRect(w / 2 - 3, 0, 6, h); });
  const roof = put(g, new THREE.ConeGeometry(TW * 0.74, 6.2, 4, 1), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.5, metalness: 0.4 }), 0, BELFRY_Y[1] + 0.2 + 3.1, 0);
  roof.rotation.y = Math.PI / 4;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(g, new THREE.ConeGeometry(0.28, 2.2, 4), goldFrame, sx * (TW / 2 + 0.1), BELFRY_Y[1] + 1.3, sz * (TW / 2 + 0.1)).rotation.y = Math.PI / 4;
    put(g, new THREE.SphereGeometry(0.16, 12, 8), goldFrame, sx * (TW / 2 + 0.1), BELFRY_Y[1] + 2.5, sz * (TW / 2 + 0.1));
  }
  const lantern = new THREE.Group();
  put(lantern, new THREE.BoxGeometry(0.9, 1.2, 0.9), goldFrame, 0, 0.6, 0);
  put(lantern, new THREE.ConeGeometry(0.7, 1.4, 4), new THREE.MeshStandardMaterial({ map: roofTex, roughness: 0.5, metalness: 0.4 }), 0, 1.9, 0).rotation.y = Math.PI / 4;
  put(lantern, new THREE.CylinderGeometry(0.04, 0.06, 1.2, 8), goldFrame, 0, 3.0, 0);
  put(lantern, new THREE.SphereGeometry(0.13, 12, 8), goldFrame, 0, 3.6, 0);
  put(lantern, new THREE.BoxGeometry(0.06, 0.6, 0.06), goldFrame, 0, 3.95, 0);
  put(lantern, new THREE.BoxGeometry(0.35, 0.06, 0.06), goldFrame, 0, 4.0, 0);
  lantern.position.y = BELFRY_Y[1] + 4.6;
  g.add(lantern);
  return Object.assign(g, { clocks, set(h, m) { clocks.forEach((c) => c.set(h, m)); } });
}

/* ---------------------------------------------------------------- Westminster --- */

/** The Palace's river front, Westminster Bridge, the river, the far bank with the London Eye, the sky's clouds. */
export function buildWestminster() {
  const g = new THREE.Group(), rand = rng(1859);
  // The ground behind, the river wall and the river.
  put(g, new THREE.BoxGeometry(600, 0.4, 300), toy('#9a8f7a', { roughness: 0.95 }), 0, -0.3, -150 + RIVER_Z - 2);
  put(g, new THREE.BoxGeometry(600, 3.2, 1), stone('#b8ab96', 5), 0, -1.4, RIVER_Z - 1.6);
  const normals = ripples();
  normals.repeat.set(30, 12);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(600, 120).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#2f6a86', roughness: 0.42, metalness: 0, envMapIntensity: 0.45, specularIntensity: 0.4, normalMap: normals, normalScale: new THREE.Vector2(0.3, 0.3) }));
  river.position.set(0, -2.4, RIVER_Z + 58);
  river.receiveShadow = true;
  g.add(river);
  // The Palace: a long Gothic front along the river, its roof, pinnacles, and towers along it; Victoria Tower far off.
  const front = gothic(13, { panels: 4, rows: 2 });
  front.map.repeat.set(30, 2);
  put(g, new THREE.BoxGeometry(110, 9, 9), front, -2.5 - 55, 4.5, -2.6);
  const slate = toy('#4f5a63', { roughness: 0.6 });
  const roof = put(g, new THREE.CylinderGeometry(5.4, 5.4, 110, 3), slate, -57.5, 10.2, -2.6);
  roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.45, 1, 1);
  const plain = stone('#cdb78e', 41);
  for (let x = -4; x > -112; x -= 3.2) { put(g, new THREE.ConeGeometry(0.22, 1.6, 4), plain, x, 9.8, 1.9); put(g, new THREE.BoxGeometry(0.32, 9, 0.32), plain, x, 4.5, 1.95); }
  for (const x of [-30, -62, -94]) { put(g, new THREE.BoxGeometry(6, 13, 6), front, x, 6.5, -2.6); put(g, new THREE.ConeGeometry(4.2, 4, 4), slate, x, 15, -2.6).rotation.y = Math.PI / 4; }
  const victoria = gothic(17, { panels: 3, rows: 3 });
  victoria.map.repeat.set(2, 5);
  put(g, new THREE.BoxGeometry(11, 34, 11), victoria, -118, 17, -6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.ConeGeometry(0.7, 4, 4), plain, -118 + sx * 5.5, 36, -6 + sz * 5.5);
  // Westminster Bridge: green-painted iron arches across the river east of the tower, lamp posts on it.
  const bridge = new THREE.Group();
  const green = toy('#4f8a64', { roughness: 0.45 });
  put(bridge, new THREE.BoxGeometry(5, 0.5, 116), toy('#8a8478'), 0, 0, 58);
  for (const sx of [-1, 1]) put(bridge, new THREE.BoxGeometry(0.2, 0.7, 116), green, sx * 2.55, 0.55, 58);
  for (let z = 6; z < 116; z += 15) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(6.5, 0.45, 8, 24, Math.PI), green);
    arch.position.set(0, -0.35, z + 7.5); arch.rotation.set(0, Math.PI / 2, Math.PI); arch.scale.set(1, 0.35, 1);
    bridge.add(shade(arch));
    put(bridge, new THREE.BoxGeometry(4.8, 3, 1.4), plain, 0, -1.8, z);
  }
  for (let z = 3; z < 116; z += 7) for (const sx of [-1, 1]) { put(bridge, new THREE.CylinderGeometry(0.06, 0.08, 1.5, 8), toy('#2a3a2e'), sx * 2.55, 1.0, z); put(bridge, new THREE.SphereGeometry(0.16, 10, 8), toy('#fff2c8', { emissive: '#ffe6a0', emissiveIntensity: 0.3 }), sx * 2.55, 1.8, z); }
  bridge.position.set(8, 0.1, 0);
  g.add(bridge);
  // Red buses on the bridge, going both ways.
  const buses = [];
  for (let k = 0; k < 3; k++) {
    const b = new THREE.Group();
    put(b, new RoundedBoxGeometry(1.0, 1.5, 3.6, 3, 0.15), toy('#d22630', { roughness: 0.35 }), 0, 0.95, 0);
    for (const y of [0.85, 1.45]) put(b, new THREE.BoxGeometry(1.02, 0.3, 3.3), toy('#2a3440', { roughness: 0.2 }), 0, y, 0);
    for (const z of [-1.2, 1.2]) for (const x of [-0.45, 0.45]) put(b, new THREE.CylinderGeometry(0.18, 0.18, 0.12, 14).rotateZ(Math.PI / 2), toy('#151515'), x, 0.2, z);
    g.add(b); buses.push(b);
  }
  // The far bank: County Hall, trees. (The London Eye Short builds its own wheel; this toy one is left out.)
  const eye = new THREE.Group(); eye.visible = false;
  const white = toy('#f2f4f6', { roughness: 0.35 });
  eye.add(shade(new THREE.Mesh(new THREE.TorusGeometry(24, 0.35, 8, 96), white)));
  eye.add(shade(new THREE.Mesh(new THREE.TorusGeometry(23, 0.2, 6, 96), white)));
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * TAU;
    const spoke = put(eye, new THREE.CylinderGeometry(0.05, 0.05, 24, 4), white, Math.cos(a) * 12, Math.sin(a) * 12, 0);
    spoke.rotation.z = a + Math.PI / 2;
    put(eye, new THREE.CapsuleGeometry(0.55, 0.8, 4, 10).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#cfe4f0', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 }), Math.cos(a) * 24.8, Math.sin(a) * 24.8, 0);
  }
  for (const sx of [-1, 1]) { const leg = put(eye, new THREE.CylinderGeometry(0.4, 0.5, 27, 8), white, sx * 4, -13, -6); leg.rotation.x = 0.4; }
  eye.position.set(40, 25.5, 128);
  eye.rotation.y = 0.5;
  // (no little background wheel: the real London Eye is built separately in this Short)
  put(g, new THREE.BoxGeometry(60, 12, 14), gothic(23, { panels: 6, rows: 3 }), 110, 6, 134).material.map.repeat.set(8, 2);
  put(g, new THREE.BoxGeometry(600, 0.4, 60), toy('#4f8238', { roughness: 0.95 }), 0, -0.3, 150);   // the South Bank: green lawns
  const leaf = [toy('#4f8f3f', { roughness: 0.9 }), toy('#3f7a33', { roughness: 0.9 })];
  for (let x = -120; x < 30; x += 6) { put(g, new THREE.CylinderGeometry(0.2, 0.3, 3, 6), toy('#6b5640'), x, 1.4, 124); put(g, new THREE.IcosahedronGeometry(2.2 + rand(), 1), leaf[(x / 6) & 1], x, 4, 124); }
  // Clouds far off.
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, r); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 0; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const s = 50 + rand() * 50; c.scale.set(s, s / 2, 1); c.position.set((rand() - 0.5) * 400, 70 + rand() * 50, -260 - rand() * 60); g.add(c); }
  return Object.assign(g, {
    flow(t) {
      normals.offset.set(t * 0.012, t * 0.02);
      buses.forEach((b, k) => { const dir = k % 2 ? -1 : 1; const z = (((t * 3 * dir + k * 40) % 110) + 110) % 110 + 4; b.position.set(8 + (k % 2 ? -1.2 : 1.2), 0.35, z); b.rotation.y = dir > 0 ? 0 : Math.PI; });
    },
  });
}

/* ------------------------------------------------------------------ the bell --- */

/** Big Ben: a bronze bell (profile turned), its crack (`crack(p)` grows it), and `ring(t, at)` shakes it. */
export function buildBell(scale = 1) {
  const g = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: '#8a6a3c', metalness: 0.85, roughness: 0.35 });
  // The profile from the lip up: wide at the mouth, a waist, the shoulder and the crown. Its top is at y = 0.
  const P = [[0.92, 0], [1.02, 0.03], [1.0, 0.12], [0.9, 0.35], [0.8, 0.7], [0.74, 1.1], [0.72, 1.42], [0.66, 1.6], [0.42, 1.72], [0, 1.74]].map(([x, y]) => new THREE.Vector2(x, y));
  const bell = put(g, new THREE.LatheGeometry(P, 64), bronze, 0, -1.74, 0);
  const radiusAt = (yl) => { const yy = yl + 1.74; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if ((a.y - yy) * (b.y - yy) <= 0) { const f = (yy - a.y) / (b.y - a.y || 1); return a.x + (b.x - a.x) * f; } } return 0.8; };
  bell.material.side = THREE.DoubleSide;
  // Bands round it, and the crown on top.
  for (const y of [-1.5, -0.75, -0.3]) put(g, new THREE.TorusGeometry(radiusAt(y) + 0.005, 0.025, 8, 64).rotateX(Math.PI / 2), bronze, 0, y, 0);
  put(g, new THREE.CylinderGeometry(0.25, 0.3, 0.3, 16), bronze, 0, 0.12, 0);
  // The crack: a jagged dark line up the side (its local angle 0 faces +z), drawn on a strip that follows the surface.
  const crackMat = new THREE.MeshBasicMaterial({ color: '#0e0a06' });
  const crack = new THREE.Group();
  const pts = [[0.0, -1.56], [0.03, -1.4], [-0.02, -1.25], [0.04, -1.08], [0.0, -0.92], [0.05, -0.78], [0.01, -0.62]];
  const segs = [];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const a = new THREE.Vector3(x0, y0, radiusAt(y0) + 0.012), b = new THREE.Vector3(x1, y1, radiusAt(y1) + 0.012);
    const len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, len + 0.02, 0.02), crackMat);
    m.position.copy(a).lerp(b, 0.5);
    m.rotation.z = -Math.atan2(b.x - a.x, b.y - a.y);
    m.rotation.x = Math.atan2(b.z - a.z, b.y - a.y) * -1;
    crack.add(m); segs.push(m);
  }
  g.add(crack);
  // Whole until the story cracks it.
  segs.forEach((s) => { s.visible = false; });
  g.scale.setScalar(scale);
  return Object.assign(g, {
    crack: (p) => segs.forEach((s, i) => { s.visible = p * segs.length > i; }),
    ring(t, at) { const k = at === null ? 0 : Math.max(0, 1 - (t - at) * 1.2) * (t >= at ? 1 : 0); g.rotation.z = Math.sin((t - (at ?? 0)) * 40) * 0.01 * k; },
  });
}

/** A hammer: a long iron arm on a pivot with a heavy head; `strike(p)` 0 = drawn back, 1 = on the bell. */
export function buildHammer(head = 0.22) {
  const g = new THREE.Group();
  const iron = toy('#2a2c30', { metalness: 0.6, roughness: 0.4 });
  const arm = new THREE.Group();
  put(arm, new THREE.BoxGeometry(0.08, 1.2, 0.08), iron, 0, -0.6, 0);
  const h = put(arm, new THREE.SphereGeometry(head, 20, 14), iron, 0, -1.2, 0);
  h.scale.set(1, 1.15, 1);
  g.add(arm);
  put(g, new THREE.CylinderGeometry(0.07, 0.07, 0.4, 12).rotateX(Math.PI / 2), iron, 0, 0, 0);
  return Object.assign(g, { arm, strike(p) { arm.rotation.z = (1 - p) * 0.7; } });
}

/* ------------------------------------------------------------------ the yard --- */

/** Where the first bell was tested: cobbles, stone walls with Gothic windows, the bell hung in a timber frame. */
export function buildYard() {
  const g = new THREE.Group();
  g.position.copy(YARD);
  const cob = canvasTexture(256, 256, (gr, w) => { const r = rng(4); gr.fillStyle = '#6e6458'; gr.fillRect(0, 0, w, w); for (let y = 0; y < w; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) { const k = 0.8 + r() * 0.3; gr.fillStyle = `rgb(${150 * k},${140 * k},${125 * k})`; gr.beginPath(); gr.roundRect(x + 1, y + 1, 14, 14, 4); gr.fill(); } });
  cob.wrapS = cob.wrapT = THREE.RepeatWrapping; cob.repeat.set(20, 20);
  put(g, new THREE.BoxGeometry(60, 0.2, 60), new THREE.MeshStandardMaterial({ map: cob, roughness: 0.9 }), 0, -0.1, 0);
  const wall = gothic(29, { panels: 4, rows: 2 });
  wall.map.repeat.set(6, 1);
  put(g, new THREE.BoxGeometry(40, 8, 2), wall, 0, 4, -8);
  put(g, new THREE.BoxGeometry(2, 8, 30), wall, -14, 4, 4);
  // The tower half-built behind, scaffolded.
  const tower = gothic(5, { panels: 3, rows: 2 });
  tower.map.repeat.set(1, 3);
  put(g, new THREE.BoxGeometry(4.4, 18, 4.4), tower, 6, 9, -14);
  const wood = toy('#8a6a48', { roughness: 0.9 });
  for (let y = 2; y < 19; y += 2.5) for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(0.08, 0.08, 5.4), wood, 6 + sx * 2.7, y, -14);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.CylinderGeometry(0.05, 0.05, 19, 6), wood, 6 + sx * 2.7, 9.5, -14 + sz * 2.7);
  // The timber frame the bell hangs in for its test.
  for (const sx of [-1, 1]) { put(g, new THREE.BoxGeometry(0.3, 3.4, 0.3), wood, sx * 1.6, 1.7, -0.6); put(g, new THREE.BoxGeometry(0.3, 3.4, 0.3), wood, sx * 1.6, 1.7, 0.6); }
  put(g, new THREE.BoxGeometry(3.6, 0.35, 1.5), wood, 0, 3.5, 0);
  const bell = buildBell(1);
  bell.position.set(0, 3.3, 0);
  g.add(bell);
  const hammer = buildHammer(0.2);
  hammer.position.set(1.25, 2.6, 0.9);
  hammer.rotation.y = -0.6;
  g.add(hammer);
  return Object.assign(g, { bell, hammer });
}

/* ----------------------------------------------------------------- the belfry --- */

/** Inside the belfry: stone arches open to the sky, the bell in its iron frame, the quarter bells, the hammer. */
export function buildBelfry() {
  const g = new THREE.Group();
  g.position.copy(BELFRY);
  const plain = stone('#cdb78e', 51);
  put(g, new THREE.BoxGeometry(12, 0.3, 12), toy('#7a6a55', { roughness: 0.9 }), 0, -0.15, 0);
  // Four walls of three tall pointed arches each, open to a blue sky.
  for (let k = 0; k < 4; k++) {
    const wall = new THREE.Group();
    const s = new THREE.Shape([new THREE.Vector2(-6, 0), new THREE.Vector2(6, 0), new THREE.Vector2(6, 9), new THREE.Vector2(-6, 9)]);
    for (const x of [-3.6, 0, 3.6]) { const h = new THREE.Path(); h.moveTo(x - 1.2, 1.2); h.lineTo(x + 1.2, 1.2); h.lineTo(x + 1.2, 5.2); h.quadraticCurveTo(x + 1.2, 6.8, x, 7.4); h.quadraticCurveTo(x - 1.2, 6.8, x - 1.2, 5.2); h.lineTo(x - 1.2, 1.2); s.holes.push(h); }
    wall.add(shade(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false }), plain)));
    wall.position.set(Math.sin((k / 4) * TAU) * 6, 0, Math.cos((k / 4) * TAU) * 6);
    wall.rotation.y = (k / 4) * TAU + Math.PI;
    wall.translateZ(-0.3);
    g.add(wall);
  }
  put(g, new THREE.BoxGeometry(12, 0.4, 12), toy('#5a4a38', { roughness: 0.9 }), 0, 9.2, 0);
  // The iron frame the bell hangs from.
  const iron = toy('#2a2c30', { metalness: 0.5, roughness: 0.45 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.22, 6.4, 0.22), iron, sx * 2.6, 3.2, sz * -1.2 - (sz > 0 ? 0 : 0));
  for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(5.6, 0.25, 0.22), iron, 0, 6.3, sz * 1.2);
  put(g, new THREE.BoxGeometry(0.3, 0.3, 3.0), iron, 0, 6.2, 0);
  const bell = buildBell(1.9);
  bell.position.set(0, 5.9, 0);
  g.add(bell);
  // The quarter bells, smaller, round about.
  for (const [x, z, s] of [[-4, -3.6, 0.8], [4, -3.6, 0.9], [-4.2, 3.2, 0.7], [4.2, 3.2, 1.0]]) { const q = buildBell(s); q.position.set(x, 1.85 * s + 0.6, z); g.add(q); put(g, new THREE.BoxGeometry(0.16, 1.85 * s + 0.6, 0.16), iron, x, (1.85 * s + 0.6) / 2, z - 0.4); }
  // Two hammers: the heavy one first, then the lighter one fitted later.
  const heavy = buildHammer(0.42), light = buildHammer(0.2);
  for (const h of [heavy, light]) { h.position.set(2.35, 3.9, 0.9); h.rotation.y = -0.45; h.scale.setScalar(1.25); g.add(h); }
  return Object.assign(g, { bell, heavy, light });
}

/* ---------------------------------------------------------------- the clock room --- */

/** The clock's works in their iron frame, the pendulum swinging below, a little tray of old pennies on it. */
export function buildClockRoom() {
  const g = new THREE.Group();
  g.position.copy(CLOCKROOM);
  // The floor, cut away in front so the pendulum shows hanging below it.
  put(g, new THREE.BoxGeometry(14, 0.3, 2.6), toy('#6a5a46', { roughness: 0.9 }), 0, 2.85, -1.7);
  put(g, new THREE.BoxGeometry(14, 0.3, 14), toy('#4a3e32', { roughness: 0.9 }), 0, -3.2, 2);
  const wall = gothic(61, { panels: 3, rows: 1, window: false });
  wall.map.repeat.set(3, 1);
  put(g, new THREE.BoxGeometry(14, 14, 0.4), wall, 0, 2, -3);
  put(g, new THREE.BoxGeometry(0.4, 14, 10), wall, -7, 2, 2);
  // The works: a long green iron bed with brass wheels standing on it.
  const green = toy('#2f5a46', { roughness: 0.45, metalness: 0.3 }), brass = new THREE.MeshStandardMaterial({ color: '#c9a04a', metalness: 0.9, roughness: 0.3 });
  put(g, new RoundedBoxGeometry(6, 0.5, 1.6, 3, 0.08), green, 0, 3.3, -1.6);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.3, 0.6, 0.3), green, sx * 2.7, 3.0, -1.6 + sz * 0.6);
  const wheels = [];
  const gear = (r, teeth) => {
    const s = new THREE.Shape();
    for (let k = 0; k <= teeth * 2; k++) { const a = (k / (teeth * 2)) * TAU, rr = k % 2 ? r : r * 0.9; k ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    s.holes.push(new THREE.Path(new THREE.EllipseCurve(0, 0, r * 0.25, r * 0.25).getPoints(16)));
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false });
  };
  for (const [x, y, r, n] of [[-2, 4.6, 0.8, 40], [-0.6, 4.3, 0.5, 24], [0.6, 4.7, 0.7, 36], [1.9, 4.4, 0.45, 20], [0.0, 5.4, 0.3, 14]]) { const w = put(g, gear(r, n), brass, x, y, -1.6); wheels.push({ w, s: (r < 0.5 ? 1.6 : 0.5) * (wheels.length % 2 ? -1 : 1) }); put(g, new THREE.BoxGeometry(0.12, y - 3.5, 0.12), green, x, (y + 3.5) / 2, -1.7); }
  // The pendulum: hung from the front of the works, through a slot in the floor, a big bob below the floor line.
  const pend = new THREE.Group();
  put(pend, new THREE.CylinderGeometry(0.035, 0.035, 5.2, 10), toy('#6a6e74', { metalness: 0.8, roughness: 0.3 }), 0, -2.6, 0);
  put(pend, new THREE.CylinderGeometry(0.42, 0.42, 0.5, 32).rotateX(Math.PI / 2), brass, 0, -5.3, 0);
  // The penny tray: a little shelf clamped on the rod, and the stack of old pennies on it.
  put(pend, new THREE.CylinderGeometry(0.16, 0.16, 0.02, 24), brass, 0, -1.6, 0);
  const copper = new THREE.MeshStandardMaterial({ color: '#b06a3a', metalness: 0.8, roughness: 0.35 });
  const head = canvasTexture(128, 128, (gr, w) => { gr.fillStyle = '#b06a3a'; gr.beginPath(); gr.arc(w / 2, w / 2, w / 2, 0, TAU); gr.fill(); gr.strokeStyle = '#7a4420'; gr.lineWidth = 6; gr.beginPath(); gr.arc(w / 2, w / 2, w / 2 - 6, 0, TAU); gr.stroke(); gr.fillStyle = '#7a4420'; gr.font = '700 22px Georgia'; gr.textAlign = 'center'; gr.fillText('ONE', w / 2, w / 2 - 4); gr.fillText('PENNY', w / 2, w / 2 + 20); });
  const faces = [copper, copper, new THREE.MeshStandardMaterial({ map: head, metalness: 0.7, roughness: 0.35 })];
  const pennies = [];
  for (let k = 0; k < 9; k++) { const p = put(pend, new THREE.CylinderGeometry(0.11, 0.11, 0.018, 28), faces, (k % 3 - 1) * 0.004, -1.58 + k * 0.019, (k % 2) * 0.004); p.rotation.y = k; pennies.push(p); }
  const extra = put(pend, new THREE.CylinderGeometry(0.11, 0.11, 0.018, 28), [new THREE.MeshStandardMaterial({ color: '#b06a3a', metalness: 0.5, roughness: 0.5 }), copper, faces[2]], 0, -1.58 + 9 * 0.019, 0);
  pend.position.set(0, 3.05, 0.4);
  g.add(pend);
  // The floor slot the rod passes, and a lamp.
  const lampLight = new THREE.PointLight('#ffd9a0', 6, 12, 1.5);
  lampLight.position.set(-2, 7, 2);
  g.add(lampLight);
  return Object.assign(g, {
    extra,
    swing(t) { pend.rotation.z = Math.sin(t * Math.PI / 2) * 0.05; wheels.forEach(({ w, s }) => { w.rotation.z = Math.round(t * 2) * 0.05 * s; }); },
    drop(p) { extra.visible = p > 0; extra.position.y = -1.58 + 9 * 0.019 + (1 - p) * (1 - p) * 0.9; extra.rotation.x = (1 - p) * 1.2; },
  });
}

/* ------------------------------------------------------------------ the starlings --- */

/** A flock of little starlings, dark and glossy with speckles: `perch(t, onHand)` lines them up along a hand. */
export function buildStarlings(count = 5) {
  const g = new THREE.Group(), rand = rng(1949);
  const body = new THREE.MeshStandardMaterial({ color: '#1d1f2a', metalness: 0.4, roughness: 0.35 });
  const birds = [];
  for (let k = 0; k < count; k++) {
    const b = new THREE.Group();
    b.add(shade(new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8).scale(1.4, 1, 1), body)));
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), body); head.position.set(0.09, 0.045, 0); b.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.06, 6).rotateZ(-Math.PI / 2), toy('#e8b830')); beak.position.set(0.15, 0.04, 0); b.add(beak);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.01, 0.05), body); tail.position.set(-0.11, 0.0, 0); b.add(tail);
    const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.008, 0.09), body); w.position.set(0, 0.03, s * 0.06); b.add(w); return w; });
    b.scale.setScalar(1.25);
    g.add(b);
    birds.push({ b, wings, ph: rand() * TAU, off: rand(), fly: new THREE.Vector3(rand() * 8 - 4, rand() * 4 + 2, rand() * 6) });
  }
  return Object.assign(g, {
    /** Birds fly in (p 0..1) and perch along the hand `hand` (an Object3D, its length up its local +y). */
    perch(t, hand, len, p) {
      hand.updateMatrixWorld(true);
      birds.forEach(({ b, wings, ph, off, fly }, k) => {
        const along = 0.3 + (k / (birds.length - 1)) * 0.68, row = 0;
        const spot = new THREE.Vector3(0.16, along * len, 0.16).applyMatrix4(hand.matrixWorld);
        const q = Math.min(1, Math.max(0, p * 1.6 - off * 0.6));
        b.position.copy(spot).addScaledVector(fly, (1 - q) * (1 - q));
        b.position.y += Math.abs(Math.sin(t * 8 + ph)) * 0.02 * q;
        b.rotation.set(0, (k % 2 ? 0.35 : Math.PI - 0.35), 0);
        const flap = q < 1 ? Math.sin(t * 30 + ph) * 0.9 : Math.sin(t * 3 + ph) * 0.1;
        wings[0].rotation.x = flap; wings[1].rotation.x = -flap;
      });
    },
  });
}

/** Victorian onlookers: toy people standing in groups, some in top hats and bonnets, looking at a point. */
export function buildOnlookers(spots, look) {
  const g = new THREE.Group(), rand = rng(1856);
  const SHIRTS = ['#3a3f4a', '#5a3a2a', '#2a4a6a', '#6a2a2a', '#4a5a3a', '#7a6a4a', '#2a2a2a', '#8a4a6a'];
  const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#f1c7a0'];
  const people = spots.map(([x, z], i) => {
    const p = new THREE.Group();
    const m = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
    const coat = m(SHIRTS[Math.floor(rand() * SHIRTS.length)]);
    put(p, new THREE.CapsuleGeometry(0.082, 0.13, 6, 16), coat, 0, 0.375, 0);
    for (const sx of [-1, 1]) { put(p, new THREE.CapsuleGeometry(0.033, 0.18, 4, 10), m('#26282e'), sx * 0.04, 0.14, 0); put(p, new THREE.CapsuleGeometry(0.025, 0.15, 4, 8), coat, sx * 0.1, 0.37, 0).rotation.z = sx * 0.15; }
    const head = new THREE.Group(); head.position.y = 0.565; p.add(head);
    put(head, new THREE.SphereGeometry(0.072, 20, 14), m(SKIN[Math.floor(rand() * SKIN.length)]), 0, 0, 0);
    for (const sx of [-1, 1]) put(head, new THREE.SphereGeometry(0.0115, 8, 6), new THREE.MeshBasicMaterial({ color: '#141414' }), sx * 0.026, 0.012, 0.064);
    if (i % 3 === 0) { put(head, new THREE.CylinderGeometry(0.06, 0.065, 0.13, 16), m('#18181a'), 0, 0.1, 0); put(head, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), m('#18181a'), 0, 0.04, 0); }
    else if (i % 3 === 1) put(head, new THREE.SphereGeometry(0.085, 16, 10, 0, TAU, 0, Math.PI * 0.55), m(['#d8c8a0', '#a85a6a', '#5a6a8a'][i % 3]), 0, 0.01, -0.01).rotation.x = -0.4;
    else put(head, new THREE.SphereGeometry(0.077, 16, 10, 0, TAU, 0, Math.PI * 0.42), m('#3a2a1a'), 0, 0.004, -0.004).rotation.x = -0.35;
    p.position.set(x, 0, z);
    p.lookAt(look.x, 0, look.z);
    p.userData = { head, ph: rand() * TAU, size: 0.92 + rand() * 0.16 };
    p.scale.setScalar(p.userData.size);
    g.add(p);
    return p;
  });
  return Object.assign(g, {
    people,
    /** Idle shifting, heads tilted up by `up`; `jump` at a moment makes them start. */
    update(t, { up = 0, jump = null, cheer = 0 } = {}) {
      people.forEach((p) => {
        const { head, ph, size } = p.userData;
        head.rotation.x = -up - Math.sin(t * 1.3 + ph) * 0.04;
        let y = 0;
        if (jump !== null && t > jump) y += Math.max(0, Math.sin(Math.min(1, (t - jump) * 2.5) * Math.PI)) * 0.12;
        if (cheer) y += Math.abs(Math.sin(t * 7 + ph)) * 0.08 * cheer;
        p.position.y = y;
        p.scale.setScalar(size);
      });
    },
  });
}
