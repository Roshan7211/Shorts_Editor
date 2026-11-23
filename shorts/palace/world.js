/*
 * Buckingham Palace, as a toy (a person is about 0.65 tall; one unit is about 2.7 m):
 *
 *   PALACE (origin)  the east front, pale Portland stone, three storeys and a balustrade, the centre with its columns,
 *                    pediment and the balcony with its red drape, the Union flag on top; the front swings open on a
 *                    hinge at its left end like a doll's house, showing the rooms behind it (bedrooms, bathrooms,
 *                    the post office, chapel, cinema and pool). The forecourt, its railings and gilded gates, sentry
 *                    boxes and guards, the Victoria Memorial, the Mall, the trees of St James's Park.
 *   ROOM (x = 400)   the White Drawing Room: white and gold, chandeliers, a piano, guests; at the far end the mirror
 *                    over a gold cabinet that swings open, and the passage behind it.
 *   CLOCKS (x = 800) a corridor of clocks of every kind, pendulums swinging, a clockmaker winding one.
 *   LAKE (x = 1200)  the garden lake, its island with beehives, bees, the back of the palace across the lawn.
 *
 * The front faces +z.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { ripples, stone } from './london.js';

const TAU = Math.PI * 2;
export const ROOM = new THREE.Vector3(400, 0, 0), CLOCKS = new THREE.Vector3(800, 0, 0), LAKE = new THREE.Vector3(1200, 0, 0);
/** The palace front: its width, height, the hinge at its left end, and the storey heights. */
export const PW = 40, PH = 9.4, HINGE_X = -PW / 2, FLOOR = [0, 3.1, 6.2];
/** The bays of rooms behind the front (left to right), 10 of them 4 wide, and what each room is, by storey. */
export const BAYS = 10, BAY_W = PW / BAYS;
export const ROOMS = [
  ['bath', 'pool', 'pool', 'cinema', 'post', 'hall', 'chapel', 'bed', 'bath', 'bath'],
  ['bed', 'bath', 'bed', 'drawing', 'drawing', 'drawing', 'bed', 'bath', 'bed', 'bath'],
  ['bath', 'bed', 'bath', 'bed', 'bath', 'bed', 'bath', 'bed', 'bath', 'bed'],
];
export const roomCentre = (storey, bay) => new THREE.Vector3(-PW / 2 + BAY_W * (bay + 0.5), FLOOR[storey] + 1.4, -2.6);

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const gold = () => new THREE.MeshStandardMaterial({ color: '#e2b04a', metalness: 1, roughness: 0.25 });
export const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

/* ------------------------------------------------------------------- the front --- */

/** Portland stone, three rows of tall windows with pediments, pilasters between: one 4-unit bay wide per repeat. */
function frontTex(seed) {
  const tex = canvasTexture(256, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = '#ece6d6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,252,240' : '120,110,90'},${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.strokeStyle = 'rgba(150,140,120,.3)'; g.lineWidth = 1;
    for (let y = 0; y < h; y += 14) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    // Pilasters at the bay edges.
    for (const x of [0, w - 14]) { g.fillStyle = 'rgba(255,252,240,.7)'; g.fillRect(x, 60, 14, h - 60); g.fillStyle = 'rgba(120,110,90,.25)'; g.fillRect(x + 12, 60, 3, h - 60); }
    // Three storeys of windows, the ground floor rusticated.
    g.fillStyle = 'rgba(120,110,90,.25)'; for (let y = 344; y < h; y += 28) g.fillRect(0, y, w, 4);
    const rows = [[70, 120, true], [210, 110, true], [370, 100, false]];
    for (const [y, wh, ped] of rows) {
      const wx = w * 0.3, ww = w * 0.4;
      g.fillStyle = '#d8d0bc'; g.fillRect(wx - 8, y - 8, ww + 16, wh + 16);
      g.fillStyle = '#2f3a44'; g.fillRect(wx, y, ww, wh);
      g.fillStyle = 'rgba(200,220,235,.25)'; g.fillRect(wx + 4, y + 4, ww * 0.35, wh - 8);
      g.strokeStyle = 'rgba(245,242,235,.85)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(wx + ww / 2, y); g.lineTo(wx + ww / 2, y + wh); for (let k = 1; k < 4; k++) { g.moveTo(wx, y + (k * wh) / 4); g.lineTo(wx + ww, y + (k * wh) / 4); } g.stroke();
      if (ped) { g.fillStyle = '#ddd5c2'; g.beginPath(); g.moveTo(wx - 14, y - 10); g.lineTo(wx + ww / 2, y - 30); g.lineTo(wx + ww + 14, y - 10); g.fill(); }
    }
    // The cornice and balustrade band at the top.
    g.fillStyle = '#ddd5c2'; g.fillRect(0, 0, w, 40); g.fillStyle = 'rgba(120,110,90,.35)'; for (let x = 6; x < w; x += 16) g.fillRect(x, 8, 6, 26);
  });
  tex.wrapS = THREE.RepeatWrapping; tex.repeat.set(BAYS, 1);
  return tex;
}
/** The Union flag. */
const unionFlag = () => canvasTexture(256, 128, (g, w, h) => {
  g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#ffffff'; g.lineWidth = 26; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.strokeStyle = '#c8102e'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke();
  g.fillStyle = '#ffffff'; g.fillRect(w / 2 - 22, 0, 44, h); g.fillRect(0, h / 2 - 22, w, 44);
  g.fillStyle = '#c8102e'; g.fillRect(w / 2 - 13, 0, 26, h); g.fillRect(0, h / 2 - 13, w, 26);
});

/** One room behind the front, by kind: floor, walls in its colour, and the furniture that says what it is. */
function room(kind, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const wall = { bath: '#d8ecf2', pool: '#cfe8f0', cinema: '#5a1e2a', post: '#e8dcc0', hall: '#e8d8b8', chapel: '#e4d6c0', bed: ['#e6c8c0', '#c8d4e6', '#d6e2c4'][seed % 3], drawing: '#f4efe4' }[kind];
  const W = BAY_W - 0.15, D = 5.6, Ht = 2.95;
  put(g, new THREE.BoxGeometry(W, 0.12, D), toy(kind === 'pool' ? '#e8f2f6' : kind === 'bath' ? '#f4f4f0' : '#8a5a3a'), 0, 0.06, 0);
  // Lit from within (one lamp a room would be thirty lights): the walls glow a little of their own colour.
  const wallMat = toy(wall, { emissive: wall, emissiveIntensity: 0.35 });
  put(g, new THREE.BoxGeometry(W, Ht, 0.1), wallMat, 0, Ht / 2, -D / 2);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.1, Ht, D), wallMat, s * W / 2, Ht / 2, 0);
  const white = toy('#ffffff', { roughness: 0.3 }), chrome = toy('#c9ccd0', { metalness: 0.8, roughness: 0.25 });
  if (kind === 'bath') {
    put(g, new RoundedBoxGeometry(1.5, 0.5, 0.7, 3, 0.15), white, -0.6, 0.35, -1.9);
    put(g, new THREE.BoxGeometry(1.3, 0.05, 0.5), toy('#a8d8ec', { roughness: 0.1 }), -0.6, 0.58, -1.9);
    for (const sx of [-0.25, 0.25]) put(g, new THREE.CylinderGeometry(0.04, 0.04, 0.3, 8), chrome, -0.6 + sx, 0.7, -2.25);
    put(g, new RoundedBoxGeometry(0.4, 0.4, 0.5, 2, 0.12), white, 0.9, 0.3, -2.2);
    put(g, new THREE.BoxGeometry(0.42, 0.5, 0.15), white, 0.9, 0.7, -2.48);
    put(g, new THREE.BoxGeometry(0.8, 1.0, 0.04), toy('#cfe0ea', { metalness: 0.6, roughness: 0.1 }), 0.4, 1.8, -2.74);
  } else if (kind === 'pool') {
    const water = put(g, new THREE.BoxGeometry(W - 0.4, 0.06, D - 1.4), new THREE.MeshPhysicalMaterial({ color: '#3fb6d8', roughness: 0.05, clearcoat: 1, emissive: '#1a6f8a', emissiveIntensity: 0.25 }), 0, 0.14, 0.2);
    water.castShadow = false;
    for (let k = 0; k < 3; k++) put(g, new THREE.BoxGeometry(W - 0.4, 0.03, 0.04), toy('#ffffff'), 0, 0.18, -1.6 + k * 1.2);
  } else if (kind === 'cinema') {
    put(g, new THREE.PlaneGeometry(W - 0.6, 1.4), new THREE.MeshBasicMaterial({ color: '#e8f0ff' }), 0, 1.7, -D / 2 + 0.07).castShadow = false;
    const seat = toy('#b3122e', { roughness: 0.8 });
    for (let row = 0; row < 3; row++) for (let k = -2; k <= 2; k++) { put(g, new RoundedBoxGeometry(0.42, 0.45, 0.45, 2, 0.08), seat, k * 0.6, 0.3 + row * 0.12, 0.2 + row * 0.9); }
  } else if (kind === 'post') {
    put(g, new THREE.BoxGeometry(W - 0.6, 0.9, 0.6), toy('#7a4a2a'), 0, 0.5, -1.4);
    for (let k = 0; k < 5; k++) put(g, new THREE.BoxGeometry(0.5, 0.36, 0.05), toy(['#f4efe0', '#d8c8a0', '#e8e0f0'][k % 3]), -1.2 + k * 0.6, 1.4, -D / 2 + 0.08);
    const box = new THREE.Group(); box.position.set(1.2, 0, 0.6); g.add(box);
    put(box, new THREE.CylinderGeometry(0.22, 0.24, 1.0, 20), toy('#c8102e', { roughness: 0.35 }), 0, 0.55, 0);
    put(box, new THREE.SphereGeometry(0.24, 16, 8, 0, TAU, 0, Math.PI / 2), toy('#c8102e', { roughness: 0.35 }), 0, 1.05, 0);
    put(box, new THREE.BoxGeometry(0.22, 0.04, 0.05), toy('#141414'), 0, 0.85, 0.22);
    for (let k = 0; k < 6; k++) put(g, new THREE.BoxGeometry(0.3, 0.2, 0.3), toy('#c9a77a'), -1.3 + (k % 3) * 0.35, 0.16 + Math.floor(k / 3) * 0.2, 0.9);
  } else if (kind === 'chapel') {
    const glassTex = canvasTexture(128, 256, (c, w, h) => { const cols = ['#c8102e', '#2a5bd8', '#e2b04a', '#2a9d8f', '#8d5bd6']; for (let y = 0; y < h; y += 24) for (let x = 0; x < w; x += 24) { c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x, y, 24, 24); } c.strokeStyle = '#141414'; c.lineWidth = 4; for (let y = 0; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } for (let x = 0; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } });
    put(g, new THREE.PlaneGeometry(1.0, 2.0), new THREE.MeshStandardMaterial({ map: glassTex, emissive: '#ffffff', emissiveMap: glassTex, emissiveIntensity: 0.7 }), 0, 1.6, -D / 2 + 0.07).castShadow = false;
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(1.2, 0.35, 0.3), toy('#6a4a2a'), s * 0.95, 0.25, -0.6 + k * 0.9);
    put(g, new THREE.BoxGeometry(1.0, 0.8, 0.5), toy('#f4efe4'), 0, 0.45, -2.2);
    put(g, new THREE.BoxGeometry(0.06, 0.5, 0.06), gold(), 0, 1.1, -2.2); put(g, new THREE.BoxGeometry(0.3, 0.06, 0.06), gold(), 0, 1.2, -2.2);
  } else if (kind === 'bed') {
    put(g, new RoundedBoxGeometry(1.6, 0.4, 2.0, 2, 0.1), toy('#f4f0e8'), 0, 0.35, -1.6);
    put(g, new THREE.BoxGeometry(1.7, 1.0, 0.12), toy('#7a4a2a'), 0, 0.7, -2.62);
    put(g, new RoundedBoxGeometry(1.62, 0.12, 1.3, 2, 0.05), toy(['#b3122e', '#1d3557', '#2a6b4a'][seed % 3]), 0, 0.6, -1.25);
    for (const sx of [-0.4, 0.4]) put(g, new RoundedBoxGeometry(0.6, 0.15, 0.35, 2, 0.06), white, sx, 0.62, -2.35);
    put(g, new THREE.BoxGeometry(0.5, 0.5, 0.4), toy('#7a4a2a'), 1.3, 0.3, -2.3);
  } else if (kind === 'drawing') {
    put(g, new THREE.BoxGeometry(W, 0.02, D - 0.4), toy('#b3122e', { roughness: 0.9 }), 0, 0.13, 0);
    for (const sx of [-1.4, 1.4]) put(g, new THREE.BoxGeometry(0.08, Ht - 0.3, 0.06), gold(), sx, Ht / 2, -D / 2 + 0.08);
    put(g, new THREE.SphereGeometry(0.3, 12, 10), toy('#fff6d8', { emissive: '#ffe0a0', emissiveIntensity: 1.2 }), 0, Ht - 0.45, -0.6);
    put(g, new RoundedBoxGeometry(1.4, 0.45, 0.6, 2, 0.1), toy('#e8d8a8'), -0.8, 0.35, -1.9);
  } else {
    put(g, new THREE.BoxGeometry(W, 0.02, D - 0.4), toy('#b3122e', { roughness: 0.9 }), 0, 0.13, 0);
    put(g, new THREE.SphereGeometry(0.28, 12, 10), toy('#fff6d8', { emissive: '#ffe0a0', emissiveIntensity: 1.2 }), 0, Ht - 0.45, -0.6);
  }
  // The glow a room gives when it is named (`light(k)`).
  const glow = put(g, new THREE.PlaneGeometry(W - 0.2, Ht - 0.2), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }), 0, Ht / 2, -D / 2 + 0.12);
  glow.castShadow = false;
  return Object.assign(g, { kind, light(k) { glow.material.opacity = 0.55 * k; } });
}

/** The palace: the hinged front, the rooms behind it, the roof, the flag. `open(p)` swings the front (0 shut, 1 open). */
export function buildPalace() {
  const g = new THREE.Group();
  const front = new THREE.MeshStandardMaterial({ map: frontTex(17), roughness: 0.85 });
  const plain = stone('#ece6d6', 18);
  // The body behind: side and back walls, floors, the roof.
  put(g, new THREE.BoxGeometry(PW, PH, 0.4), plain, 0, PH / 2, -6.2);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.4, PH, 6.2), plain, s * PW / 2, PH / 2, -3.1);
  put(g, new THREE.BoxGeometry(PW + 0.4, 0.3, 6.6), plain, 0, PH + 0.15, -3.1);
  const roofT = canvasTexture(64, 64, (c, w, h) => { c.fillStyle = '#7b8792'; c.fillRect(0, 0, w, h); c.fillStyle = '#6a7580'; for (let y = 0; y < h; y += 8) c.fillRect(0, y, w, 2); });
  put(g, new THREE.BoxGeometry(PW - 1, 1.2, 5), new THREE.MeshStandardMaterial({ map: roofT, roughness: 0.6 }), 0, PH + 0.9, -3.4);
  // Rooms, three storeys, ten bays.
  const rooms = [];
  ROOMS.forEach((row, s) => row.forEach((kind, b) => { const r = room(kind, s * 10 + b); const c = roomCentre(s, b); r.position.set(c.x, FLOOR[s] + 0.0, -3.1); g.add(r); rooms.push(r); }));
  for (const y of FLOOR.slice(1)) put(g, new THREE.BoxGeometry(PW, 0.12, 6.2), plain, 0, y - 0.05, -3.1);
  // The front, on its hinge at the left end.
  const hinge = new THREE.Group(); hinge.position.set(HINGE_X, 0, 0.05); g.add(hinge);
  const face = new THREE.Group(); face.position.x = PW / 2; hinge.add(face);
  put(face, new THREE.BoxGeometry(PW, PH, 0.3), [plain, plain, plain, plain, front, plain], 0, PH / 2, 0);
  // The centre: columns, pediment, the balcony and its red drape.
  const centre = new THREE.Group(); centre.position.z = 0.15; face.add(centre);
  put(centre, new THREE.BoxGeometry(12, PH + 0.4, 0.5), [plain, plain, plain, plain, front, plain], 0, (PH + 0.4) / 2, 0.15);
  for (let k = -2; k <= 2; k++) if (k) for (const d of [-0.35, 0.35]) put(centre, new THREE.CylinderGeometry(0.22, 0.24, 5.6, 16), plain, k * 2.2 + d, 5.9, 0.55);
  const ped = new THREE.Shape([new THREE.Vector2(-5.2, 0), new THREE.Vector2(5.2, 0), new THREE.Vector2(0, 1.6)]);
  put(centre, new THREE.ExtrudeGeometry(ped, { depth: 0.6, bevelEnabled: false }), plain, 0, PH + 0.4, 0.05);
  put(centre, new THREE.BoxGeometry(5.0, 0.18, 1.2), plain, 0, 3.15, 0.9);
  for (let x = -2.4; x <= 2.41; x += 0.3) put(centre, new THREE.CylinderGeometry(0.05, 0.06, 0.6, 8), plain, x, 3.55, 1.45);
  put(centre, new THREE.BoxGeometry(5.0, 0.1, 0.14), plain, 0, 3.88, 1.45);
  const drape = canvasTexture(256, 64, (c, w, h) => { c.fillStyle = '#9c1424'; c.fillRect(0, 0, w, h); c.fillStyle = '#e2b04a'; c.fillRect(0, h - 10, w, 6); for (let x = 0; x < w; x += 20) { c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(x, 0, 6, h - 12); } });
  put(centre, new THREE.PlaneGeometry(5.0, 0.55), new THREE.MeshStandardMaterial({ map: drape, roughness: 0.8, side: THREE.DoubleSide }), 0, 3.45, 1.53).castShadow = false;
  // The balustrade along the top.
  for (let x = -PW / 2 + 0.3; x < PW / 2; x += 0.45) put(face, new THREE.CylinderGeometry(0.07, 0.09, 0.55, 6), plain, x, PH + 0.3, 0.1);
  put(face, new THREE.BoxGeometry(PW, 0.12, 0.3), plain, 0, PH + 0.62, 0.1);
  // The flag on its pole over the centre.
  const pole = put(g, new THREE.CylinderGeometry(0.06, 0.08, 6, 8), toy('#e8e8e8'), 0, PH + 4.2, -1.5);
  void pole;
  const flagGeo = new THREE.PlaneGeometry(3.2, 1.6, 16, 4);
  const flag = put(g, flagGeo, new THREE.MeshStandardMaterial({ map: unionFlag(), side: THREE.DoubleSide, roughness: 0.7 }), 1.62, PH + 6.3, -1.5);
  const base = flagGeo.attributes.position.array.slice();
  // The forecourt: gravel, railings with gilded tips, the centre gates, sentry boxes.
  put(g, new THREE.BoxGeometry(70, 0.1, 22), toy('#d8ccb0', { roughness: 0.95 }), 0, -0.05, 11);
  const iron = toy('#1a1c1e', { metalness: 0.5, roughness: 0.4 }), tip = gold();
  for (let x = -30; x <= 30; x += 0.4) { if (Math.abs(x) < 2.2) continue; put(g, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), iron, x, 0.8, 22); put(g, new THREE.ConeGeometry(0.06, 0.18, 6), tip, x, 1.68, 22); }
  put(g, new THREE.BoxGeometry(60, 0.08, 0.08), iron, 0, 1.4, 22); put(g, new THREE.BoxGeometry(60, 0.08, 0.08), iron, 0, 0.3, 22);
  for (const sx of [-2.4, 2.4]) { put(g, new THREE.BoxGeometry(0.5, 2.6, 0.5), iron, sx, 1.3, 22); put(g, new THREE.SphereGeometry(0.3, 12, 10), tip, sx, 2.75, 22); }
  const crest = put(g, new THREE.TorusGeometry(0.6, 0.08, 8, 24), tip, 0, 2.6, 22); void crest;
  for (const sx of [-8, 8]) { put(g, new THREE.BoxGeometry(0.9, 2.2, 0.9), toy('#2a2e34'), sx, 1.1, 14); put(g, new THREE.ConeGeometry(0.7, 0.6, 4).rotateY(Math.PI / 4), toy('#2a2e34'), sx, 2.5, 14); }
  // The Victoria Memorial: a white marble plinth in tiers, and the golden winged figure on top.
  const mem = new THREE.Group(); mem.position.set(0, 0, 38); g.add(mem);
  const marble = toy('#f2f0ea', { roughness: 0.4 });
  put(mem, new THREE.CylinderGeometry(9, 9.5, 0.6, 32), marble, 0, 0.3, 0);
  put(mem, new THREE.CylinderGeometry(6.5, 7, 0.6, 32), marble, 0, 0.9, 0);
  put(mem, new THREE.BoxGeometry(5, 4, 5), marble, 0, 3.2, 0);
  put(mem, new THREE.BoxGeometry(3.2, 3, 3.2), marble, 0, 6.7, 0);
  put(mem, new THREE.CylinderGeometry(0.9, 1.1, 1.4, 16), marble, 0, 8.9, 0);
  const victory = new THREE.Group(); victory.position.y = 9.6; mem.add(victory);
  const g2 = gold(); put(victory, new THREE.CapsuleGeometry(0.35, 1.2, 6, 12), g2, 0, 0.9, 0); put(victory, new THREE.SphereGeometry(0.28, 12, 10), g2, 0, 1.9, 0);
  for (const s of [-1, 1]) { const w = put(victory, new THREE.ConeGeometry(0.35, 2.2, 4), g2, s * 0.7, 1.8, -0.2); w.rotation.z = s * 0.5; w.scale.z = 0.3; }
  put(mem, new THREE.CapsuleGeometry(0.7, 1.4, 6, 12), marble, 0, 5.8, 2.7);
  // The Mall, red, running away from the memorial; trees of the park either side.
  put(g, new THREE.BoxGeometry(14, 0.06, 200), toy('#b0503c', { roughness: 0.9 }), 0, -0.02, 150);
  put(g, new THREE.BoxGeometry(220, 0.1, 220), toy('#6c9c4a', { roughness: 0.95 }), 0, -0.1, 120);
  const r = rng(1913), leaf = [toy('#4f8a3a', { roughness: 0.9 }), toy('#5f9a45', { roughness: 0.9 })];
  for (let z = 52; z < 200; z += 6) for (const s of [-1, 1]) { const x = s * (9 + r() * 2); put(g, new THREE.CylinderGeometry(0.25, 0.35, 3, 8), toy('#6a5038'), x, 1.5, z); put(g, new THREE.IcosahedronGeometry(2.2 + r(), 1), leaf[(z / 6) & 1], x, 4.5, z); }
  for (let k = 0; k < 30; k++) { const x = (r() < 0.5 ? -1 : 1) * (26 + r() * 30), z = -20 + r() * 70; put(g, new THREE.CylinderGeometry(0.25, 0.35, 3, 8), toy('#6a5038'), x, 1.5, z); put(g, new THREE.IcosahedronGeometry(2.4 + r() * 1.5, 1), leaf[k % 2], x, 4.6, z); }
  // Clouds.
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), rr = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, rr); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 12; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const s = 60 + r() * 50; c.scale.set(s, s / 2, 1); const a = r() * TAU; c.position.set(Math.cos(a) * 260, 70 + r() * 50, Math.sin(a) * 260); g.add(c); }
  // Scaffolding over the whole front, for the summer it was refaced.
  const scaffold = new THREE.Group(); scaffold.position.z = 1.2; face.add(scaffold);
  const pipe = toy('#9aa0a6', { metalness: 0.6, roughness: 0.4 }), plank = toy('#b08a5a');
  for (let x = -PW / 2; x <= PW / 2 + 0.01; x += 2) put(scaffold, new THREE.CylinderGeometry(0.05, 0.05, PH + 1, 6), pipe, x, (PH + 1) / 2, 0);
  for (let y = 1; y < PH + 1; y += 1.6) { put(scaffold, new THREE.CylinderGeometry(0.05, 0.05, PW, 6).rotateZ(Math.PI / 2), pipe, 0, y, 0); put(scaffold, new THREE.BoxGeometry(PW, 0.06, 0.6), plank, 0, y - 0.05, -0.3); }
  const soot = new THREE.Color('#8f8676'), pale = new THREE.Color('#ffffff');
  return Object.assign(g, {
    hinge, rooms, flag, scaffold, face,
    open(p) { hinge.rotation.y = -1.75 * p; },
    wave(t) { const a = flagGeo.attributes.position; for (let i = 0; i < a.count; i++) { const x = base[i * 3], y = base[i * 3 + 1]; a.setZ(i, Math.sin(t * 5 + x * 2) * 0.12 * ((x + 1.6) / 3.2)); a.setY(i, y); } a.needsUpdate = true; },
    /** The front's stone, from the old sooty one (0) to the new pale one (1). */
    weather(k) { front.color.copy(soot).lerp(pale, k); },
  });
}

/** A guard in a red tunic and a tall black bearskin, on the Wobbly Bridge's dad. Nobody real. */
export function dressGuard(d) {
  d.dress('#c8102e', '#e2b04a');
  const fur = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.95 });
  const hat = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.2, 6, 14), fur); hat.position.y = 0.17; hat.castShadow = true; d.head.add(hat);
  return d;
}

/* --------------------------------------------------------------- the room --- */

/**
 * The White Drawing Room: white panelled walls with gilt, two chandeliers, a red and gold carpet, a piano; at the
 * far end (-z) the great mirror over a gilded cabinet, which together swing open as one door (`swing(p)`), and the
 * passage behind with its warm light.
 */
export function buildRoom() {
  const g = new THREE.Group(); g.position.copy(ROOM);
  const W = 7, D = 11, Ht = 4.6;
  const panels = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#f6f2e8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 128) { c.strokeStyle = '#d9a83c'; c.lineWidth = 4; c.strokeRect(x + 18, 40, 92, h - 80); c.lineWidth = 2; c.strokeRect(x + 30, 56, 68, h - 112); c.fillStyle = '#e2b04a'; c.fillRect(x, 0, 4, h); }
    c.fillStyle = '#e2b04a'; c.fillRect(0, 0, w, 8); c.fillRect(0, h - 8, w, 8);
  });
  panels.wrapS = THREE.RepeatWrapping; panels.repeat.set(D / 2.4, 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: panels, roughness: 0.5, metalness: 0.1 });
  const carpetT = canvasTexture(256, 256, (c, w, h) => { c.fillStyle = '#9c1424'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e2b04a'; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28); for (let k = 0; k < 8; k++) { c.beginPath(); c.arc(w / 2, h / 2, 14 + k * 12, 0, TAU); c.stroke(); } });
  put(g, new THREE.BoxGeometry(W, 0.1, D), new THREE.MeshStandardMaterial({ color: '#8a5a3a', roughness: 0.4 }), 0, -0.05, 0);
  put(g, new THREE.PlaneGeometry(W - 1.2, D - 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: carpetT, roughness: 0.9 }), 0, 0.01, 0.3).castShadow = false;
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.2, Ht, D), wallMat, s * (W / 2 + 0.1), Ht / 2, 0);
  put(g, new THREE.BoxGeometry(W, Ht, 0.2), wallMat, 0, Ht / 2, D / 2 + 0.1);
  const ceil = canvasTexture(256, 256, (c, w, h) => { c.fillStyle = '#f6f2e8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#e2b04a'; c.lineWidth = 6; for (let k = 0; k < 4; k++) c.strokeRect(20 + k * 22, 20 + k * 22, w - 40 - k * 44, h - 40 - k * 44); });
  put(g, new THREE.BoxGeometry(W + 0.4, 0.2, D + 0.4), new THREE.MeshStandardMaterial({ map: ceil, roughness: 0.6 }), 0, Ht + 0.1, 0);
  // The far wall, with an opening for the door.
  const end = new THREE.Shape([new THREE.Vector2(-W / 2 - 0.2, 0), new THREE.Vector2(W / 2 + 0.2, 0), new THREE.Vector2(W / 2 + 0.2, Ht), new THREE.Vector2(-W / 2 - 0.2, Ht)]);
  const hole = new THREE.Path(); hole.moveTo(-0.75, 0); hole.lineTo(0.75, 0); hole.lineTo(0.75, 3.2); hole.lineTo(-0.75, 3.2); hole.lineTo(-0.75, 0); end.holes.push(hole);
  // An extruded wall's texture runs in units, not 0..1: its own copy of the panels, scaled to match.
  const endPanels = panels.clone(); endPanels.needsUpdate = true; endPanels.wrapS = endPanels.wrapT = THREE.RepeatWrapping; endPanels.repeat.set(1 / 2.4, 1 / Ht);
  put(g, new THREE.ExtrudeGeometry(end, { depth: 0.2, bevelEnabled: false }), new THREE.MeshStandardMaterial({ map: endPanels, roughness: 0.5, metalness: 0.1 }), 0, 0, -D / 2 - 0.2);
  // The passage behind: a short corridor, red carpet, warm lamps.
  const pass = new THREE.Group(); pass.position.z = -D / 2 - 0.2; g.add(pass);
  put(pass, new THREE.BoxGeometry(1.6, 0.1, 6), toy('#9c1424', { roughness: 0.9 }), 0, -0.04, -3);
  for (const s of [-1, 1]) put(pass, new THREE.BoxGeometry(0.1, 3.4, 6), toy('#e8dcc0'), s * 0.8, 1.7, -3);
  put(pass, new THREE.BoxGeometry(1.7, 0.1, 6), toy('#e8dcc0'), 0, 3.4, -3);
  put(pass, new THREE.BoxGeometry(1.7, 3.4, 0.1), toy('#d8c8a8'), 0, 1.7, -6);
  const warm = new THREE.PointLight('#ffcf8a', 0, 9, 1.4); warm.position.set(0, 2.6, -2.5); pass.add(warm);
  for (const z of [-1.5, -3.5]) put(pass, new THREE.SphereGeometry(0.14, 10, 8), toy('#fff2c8', { emissive: '#ffcf8a', emissiveIntensity: 1.4 }), 0.7, 2.2, z);
  // The door: a gilded cabinet below, the great mirror above, one panel hinged at its left edge.
  const hinge = new THREE.Group(); hinge.position.set(-0.75, 0, -D / 2 - 0.02); g.add(hinge);
  const door = new THREE.Group(); door.position.x = 0.75; hinge.add(door);
  const gilt = gold();
  put(door, new RoundedBoxGeometry(1.5, 1.0, 0.45, 2, 0.05), gilt, 0, 0.5, 0.22);
  for (const sx of [-0.4, 0.4]) put(door, new THREE.BoxGeometry(0.5, 0.6, 0.02), toy('#f6f2e8'), sx, 0.52, 0.46);
  put(door, new THREE.BoxGeometry(1.6, 0.08, 0.5), toy('#f2f0ea', { roughness: 0.3 }), 0, 1.04, 0.22);
  // The glass shows the room it faces: a soft reflection of white walls, a chandelier's glow, the red carpet, and a sheen.
  const reflection = canvasTexture(256, 384, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#dfe6ea'); gr.addColorStop(0.62, '#e9ecec'); gr.addColorStop(0.64, '#a23040'); gr.addColorStop(1, '#7a1c2a'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(200,160,70,.6)'; c.lineWidth = 3; for (const x of [30, 120, 210]) c.strokeRect(x, 40, 60, 180);
    const glow = c.createRadialGradient(w * 0.5, 60, 2, w * 0.5, 60, 50); glow.addColorStop(0, 'rgba(255,248,220,1)'); glow.addColorStop(1, 'rgba(255,248,220,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, 140);
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(40, 0); c.lineTo(90, 0); c.lineTo(10, 384); c.lineTo(-40, 384); c.fill(); c.beginPath(); c.moveTo(130, 0); c.lineTo(150, 0); c.lineTo(70, 384); c.lineTo(50, 384); c.fill();
  });
  const mirror = put(door, new THREE.PlaneGeometry(1.25, 1.9), new THREE.MeshPhysicalMaterial({ map: reflection, metalness: 0.4, roughness: 0.05, clearcoat: 1, emissive: '#ffffff', emissiveMap: reflection, emissiveIntensity: 0.25 }), 0, 2.1, 0.06);
  mirror.castShadow = false;
  for (const [x, y, w, h] of [[0, 3.1, 1.5, 0.12], [0, 1.12, 1.5, 0.08], [-0.68, 2.1, 0.12, 2.0], [0.68, 2.1, 0.12, 2.0]]) put(door, new THREE.BoxGeometry(w, h, 0.1), gilt, x, y, 0.07);
  put(door, new THREE.SphereGeometry(0.16, 12, 10), gilt, 0, 3.3, 0.07);
  put(door, new THREE.BoxGeometry(1.5, 3.2, 0.04), toy('#f6f2e8'), 0, 1.6, -0.02);
  // Two chandeliers: rings of glowing drops.
  for (const z of [-2.2, 2.2]) {
    const ch = new THREE.Group(); ch.position.set(0, Ht - 0.9, z); g.add(ch);
    put(ch, new THREE.CylinderGeometry(0.02, 0.02, 0.8, 6), gilt, 0, 0.5, 0);
    for (const [r2, y2, n] of [[0.55, 0, 10], [0.35, -0.25, 7], [0.18, -0.45, 5]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU; put(ch, new THREE.OctahedronGeometry(0.06), new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#ffe8b0', emissiveIntensity: 1.6 }), Math.cos(a) * r2, y2, Math.sin(a) * r2); }
    const l = new THREE.PointLight('#fff4e4', 1.6, 10, 1.3); l.position.y = -0.2; ch.add(l);
  }
  // A white and gold piano, sofas, a fireplace.
  const piano = new THREE.Group(); piano.position.set(-2.2, 0, 1.5); piano.rotation.y = 0.6; g.add(piano);
  put(piano, new RoundedBoxGeometry(1.2, 0.35, 1.6, 2, 0.1), toy('#f6f2e8', { roughness: 0.3 }), 0, 0.8, 0);
  for (const [x, z] of [[-0.45, 0.6], [0.45, 0.6], [0, -0.6]]) put(piano, new THREE.CylinderGeometry(0.05, 0.04, 0.65, 8), gilt, x, 0.33, z);
  put(piano, new THREE.BoxGeometry(1.0, 0.04, 0.2), toy('#141414'), 0, 0.98, 0.8);
  for (const [x, z, ry] of [[2.6, -1, -Math.PI / 2], [2.6, 2.2, -Math.PI / 2]]) { const s = put(g, new RoundedBoxGeometry(1.6, 0.45, 0.7, 2, 0.12), toy('#e8d8a8'), x, 0.3, z); s.rotation.y = ry; }
  put(g, new THREE.BoxGeometry(0.4, 1.3, 1.8), toy('#f2f0ea', { roughness: 0.3 }), W / 2 - 0.2, 0.65, -3.2);
  return Object.assign(g, { hinge, warm, mirror, W, D, swing(p) { hinge.rotation.y = 1.6 * p; warm.intensity = 6 * Math.min(1, p * 3); } });
}

/** A corgi, short and smiley, for the gag: `trot(t, p)` walks it (legs paddling). */
export function buildCorgi() {
  const g = new THREE.Group();
  const tan = toy('#d8843a', { roughness: 0.7 }), white = toy('#f6f2ea', { roughness: 0.7 }), black = toy('#141414');
  put(g, new THREE.CapsuleGeometry(0.11, 0.3, 6, 12).rotateX(Math.PI / 2), tan, 0, 0.17, 0);
  put(g, new THREE.SphereGeometry(0.1, 12, 10), white, 0, 0.14, 0.12).scale.set(0.9, 0.8, 1);
  const head = new THREE.Group(); head.position.set(0, 0.3, 0.23); g.add(head);
  put(head, new THREE.SphereGeometry(0.1, 14, 12), tan, 0, 0, 0);
  put(head, new THREE.SphereGeometry(0.06, 12, 10), white, 0, -0.03, 0.08).scale.set(1, 0.8, 1.2);
  put(head, new THREE.SphereGeometry(0.018, 8, 6), black, 0, -0.01, 0.15);
  for (const s of [-1, 1]) { put(head, new THREE.ConeGeometry(0.045, 0.12, 4), tan, s * 0.06, 0.1, -0.01).rotation.z = -s * 0.25; put(head, new THREE.SphereGeometry(0.013, 6, 5), black, s * 0.04, 0.03, 0.085); }
  const legs = [[-0.06, 0.12], [0.06, 0.12], [-0.06, -0.12], [0.06, -0.12]].map(([x, z]) => put(g, new THREE.CylinderGeometry(0.025, 0.025, 0.1, 6), white, x, 0.05, z));
  put(g, new THREE.SphereGeometry(0.05, 8, 6), tan, 0, 0.22, -0.2);
  return Object.assign(g, { head, trot(t, k) { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 20 + i * Math.PI) * 0.6 * k; }); g.position.y = Math.abs(Math.sin(t * 20)) * 0.02 * k; } });
}

/* ------------------------------------------------------------- the clocks --- */

/** A long corridor of clocks of every sort, pendulums swinging, and one being wound. `tick(t)` runs them. */
export function buildClocks() {
  const g = new THREE.Group(); g.position.copy(CLOCKS);
  const L = 22, W = 4;
  put(g, new THREE.BoxGeometry(W, 0.1, L), toy('#8a5a3a', { roughness: 0.4 }), 0, -0.05, 0);
  put(g, new THREE.BoxGeometry(1.4, 0.02, L), toy('#9c1424', { roughness: 0.9 }), 0, 0.01, 0);
  const wall = toy('#e8dcc0');
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.2, 4, L), wall, s * W / 2, 2, 0);
  put(g, new THREE.BoxGeometry(W, 0.2, L), toy('#f2ece0'), 0, 4, 0);
  for (const z of [-L / 2, L / 2]) put(g, new THREE.BoxGeometry(W, 4, 0.2), wall, 0, 2, z);
  put(g, new THREE.BoxGeometry(1.4, 2.6, 0.05), toy('#6a3a22'), 0, 1.3, -L / 2 + 0.12);
  const face = canvasTexture(128, 128, (c, w) => { c.fillStyle = '#f7f1e2'; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 4, 0, TAU); c.fill(); c.fillStyle = '#222'; for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; c.fillRect(w / 2 + Math.sin(a) * 48 - 3, w / 2 - Math.cos(a) * 48 - 6, 6, 12); } });
  const faceMat = new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 });
  const woods = ['#6a3a22', '#8a5a32', '#4a2a1a', '#a87a4a'], gilt = gold(), dark = toy('#141414');
  const hands = [], pendulums = [];
  const r = rng(350);
  for (let k = 0; k < 18; k++) {
    const side = k % 2 ? 1 : -1, z = -L / 2 + 1 + Math.floor(k / 2) * 2.3 + r() * 0.4, kind = k % 3;
    const c = new THREE.Group(); c.position.set(side * (W / 2 - 0.35), 0, z); c.rotation.y = -side * Math.PI / 2; g.add(c);
    const wood = toy(woods[k % 4], { roughness: 0.45 });
    let fy;
    if (kind === 0) {
      // A grandfather clock with its pendulum in a glass door.
      put(c, new THREE.BoxGeometry(0.5, 1.9, 0.35), wood, 0, 0.95, 0); put(c, new THREE.BoxGeometry(0.6, 0.6, 0.4), wood, 0, 2.15, 0); fy = 2.15;
      const pend = new THREE.Group(); pend.position.set(0, 1.7, 0.19); c.add(pend);
      put(pend, new THREE.BoxGeometry(0.02, 0.9, 0.02), gilt, 0, -0.45, 0); put(pend, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16).rotateX(Math.PI / 2), gilt, 0, -0.9, 0);
      pendulums.push({ pend, ph: r() * TAU, sp: 2.4 + r() * 0.6 });
    } else if (kind === 1) {
      // A mantel clock on a little gilt table.
      put(c, new THREE.BoxGeometry(0.7, 0.9, 0.4), gilt, 0, 0.45, 0); put(c, new RoundedBoxGeometry(0.55, 0.5, 0.3, 2, 0.1), wood, 0, 1.15, 0); fy = 1.15;
    } else {
      // A wall clock in a round gilt frame.
      put(c, new THREE.CylinderGeometry(0.33, 0.33, 0.08, 24).rotateX(Math.PI / 2), gilt, 0, 2.3, -0.1); fy = 2.3;
    }
    put(c, new THREE.CircleGeometry(0.24, 24), faceMat, 0, fy, kind === 2 ? -0.05 : kind === 1 ? 0.16 : 0.21);
    const zf = kind === 2 ? -0.04 : kind === 1 ? 0.17 : 0.22;
    const m = new THREE.Group(), h = new THREE.Group(); m.position.set(0, fy, zf + 0.005); h.position.set(0, fy, zf + 0.01); c.add(m, h);
    put(m, new THREE.BoxGeometry(0.015, 0.2, 0.005).translate(0, 0.09, 0), dark); put(h, new THREE.BoxGeometry(0.02, 0.13, 0.005).translate(0, 0.055, 0), dark);
    hands.push({ m, h, off: r() * 12 });
  }
  for (let k = 0; k < 5; k++) { const l = new THREE.PointLight('#ffe2b0', 2, 7, 1.4); l.position.set(0, 3.5, -L / 2 + 2 + k * 4.5); g.add(l); put(g, new THREE.SphereGeometry(0.15, 10, 8), toy('#fff2c8', { emissive: '#ffe0a0', emissiveIntensity: 1.2 }), 0, 3.75, l.position.z); }
  return Object.assign(g, { L, tick(t) { hands.forEach(({ m, h, off }) => { m.rotation.z = -(t * 0.6 + off) ; h.rotation.z = -(t * 0.05 + off / 12); }); pendulums.forEach(({ pend, ph, sp }) => { pend.rotation.z = Math.sin(t * sp + ph) * 0.25; }); } });
}

/* ---------------------------------------------------------------- the lake --- */

/** The palace garden lake: lawn, water, the island with its trees and five white beehives, bees. `buzz(t)`. */
export function buildLake() {
  const g = new THREE.Group(); g.position.copy(LAKE);
  put(g, new THREE.BoxGeometry(300, 0.2, 300), toy('#6c9c4a', { roughness: 0.95 }), 0, -0.1, 0);
  const normals = ripples(); normals.repeat.set(8, 8);
  const water = put(g, new THREE.CircleGeometry(22, 48).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4a7a70', roughness: 0.1, normalMap: normals, normalScale: new THREE.Vector2(0.4, 0.4), clearcoat: 0.6 }), 0, 0.02, 0);
  water.scale.set(1.4, 1, 0.8); water.castShadow = false;
  const island = put(g, new THREE.CylinderGeometry(5, 5.6, 0.6, 32), toy('#5f9a45', { roughness: 0.95 }), 0, 0.1, 0); island.scale.z = 0.8;
  const leaf = [toy('#4f8a3a', { roughness: 0.9 }), toy('#5f9a45', { roughness: 0.9 })], r = rng(2008);
  for (const [x, z] of [[-3, -2], [3, -2.2], [-1, -3], [2.5, 1.5]]) { put(g, new THREE.CylinderGeometry(0.2, 0.3, 2.6, 8), toy('#6a5038'), x, 1.6, z); put(g, new THREE.IcosahedronGeometry(1.6 + r() * 0.5, 1), leaf[(x > 0) | 0], x, 3.6, z); }
  // Five beehives in a row, white with sloping lids.
  const hives = [];
  for (let k = 0; k < 5; k++) {
    const h = new THREE.Group(); h.position.set(-2.4 + k * 1.2, 0.4, 0.8); g.add(h);
    put(h, new THREE.BoxGeometry(0.1, 0.35, 0.1), toy('#6a5038'), 0, 0.17, 0);
    for (let j = 0; j < 3; j++) put(h, new THREE.BoxGeometry(0.62, 0.22, 0.52), toy('#f6f4ee', { roughness: 0.6 }), 0, 0.46 + j * 0.23, 0);
    put(h, new THREE.BoxGeometry(0.72, 0.08, 0.62), toy('#c8c4b8'), 0, 1.16, 0);
    put(h, new THREE.BoxGeometry(0.3, 0.04, 0.02), toy('#2a2a2a'), 0, 0.4, 0.27);
    hives.push(h);
  }
  // A jar of honey on the grass, catching the light.
  const jar = new THREE.Group(); jar.position.set(3.4, 0.4, 2.2); g.add(jar);
  put(jar, new THREE.CylinderGeometry(0.22, 0.22, 0.45, 20), new THREE.MeshPhysicalMaterial({ color: '#e8a420', roughness: 0.05, transmission: 0.4, clearcoat: 1, emissive: '#a86a10', emissiveIntensity: 0.35 }), 0, 0.23, 0);
  put(jar, new THREE.CylinderGeometry(0.24, 0.24, 0.08, 20), toy('#c8102e'), 0, 0.5, 0);
  // Bees: little striped dots circling the hives.
  const bee = canvasTexture(32, 32, (c, w) => { c.fillStyle = '#f2c14e'; c.beginPath(); c.ellipse(w / 2, w / 2, 12, 8, 0, 0, TAU); c.fill(); c.fillStyle = '#141414'; c.fillRect(12, 8, 3, 16); c.fillRect(18, 8, 3, 16); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(w / 2, 8, 6, 4, 0, 0, TAU); c.fill(); });
  const bees = Array.from({ length: 40 }, (_, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: bee, transparent: true, depthWrite: false })); s.scale.setScalar(0.12); s.userData = { hive: k % 5, r: 0.4 + (k % 4) * 0.25, sp: 1.5 + (k % 5) * 0.4, ph: k * 0.7, h: 0.6 + (k % 3) * 0.35 }; g.add(s); return s; });
  // The back of the palace across the lawn.
  const back = new THREE.Group(); back.position.set(0, 0, -60); g.add(back);
  put(back, new THREE.BoxGeometry(80, 10, 6), stone('#ece6d6', 33), 0, 5, 0);
  put(back, new THREE.CylinderGeometry(6, 6, 10.4, 24, 1, false, 0, Math.PI), stone('#ece6d6', 34), 0, 5.2, 3);
  return Object.assign(g, { hives, jar, flow(t) { normals.offset.set(t * 0.01, t * 0.015); }, buzz(t) { bees.forEach((s) => { const { hive, r: rr, sp, ph, h } = s.userData; const c = hives[hive].position; s.position.set(c.x + Math.cos(t * sp + ph) * rr, c.y + h + Math.sin(t * sp * 2 + ph) * 0.15, c.z + Math.sin(t * sp + ph) * rr); }); } });
}
