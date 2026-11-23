/*
 * The places of "Larry, the Downing Street cat", as toys:
 *
 *   STREET (origin)  Downing Street: the black-brick terrace of Nos 10, 11 and 12 along x, its front at z = 0 facing +z;
 *                    No 10's black door at x = 0 (the 0 of its "10" famously tilted), its white doorcase, fanlight and
 *                    lantern; sash windows, railings, the pavement and road; across the road the press pen (barriers)
 *                    in front of a pale stone government building.
 *   SALON (60, 0, 0) a state room: panelled walls, a portrait, tall window and curtains, a chandelier, a rug, an antique
 *                    sofa and an armchair; a desk with the "plan" map on it.
 *   DINING (80, 0, 0) a long dinner table: white cloth, candlesticks, plates and glasses, chairs.
 *   CABINET (100, 0, 0) the long Cabinet table, chairs round it, a pair of columns at one end.
 *   HOME (140, 0, 0) somebody's red-brick house: a sash window with a dog looking out.
 *
 * Units: a toy person is about 0.7 tall (1 unit is about 2.5 m); Larry is about 0.16 to his ears.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, paint, pixels, plastic, rubber, tex, turned, wood } from './real.js';

export const STREET = new THREE.Vector3(0, 0, 0);
export const SALON = new THREE.Vector3(60, 0, 0);
export const DINING = new THREE.Vector3(80, 0, 0);
export const CABINET = new THREE.Vector3(100, 0, 0);
export const HOME = new THREE.Vector3(140, 0, 0);
export const STEP = 0.05, DOOR_W = 0.44, DOOR_H = 0.9, KERB = 1.25, FAR = 4.3;

const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const matte = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough });

/* ------------------------------------------------------------- textures --- */

/** London stock brick blackened by soot (No 10's front was black for so long it was painted to stay black). */
function brick(dark = true, repeat = [6, 8]) {
  const t = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const row = Math.floor(v * 16), off = row % 2 ? 0.5 : 0, bu = (u * 8 + off) % 1, bv = (v * 16) % 1;
    const mortar = bu < 0.04 || bv < 0.08;
    const n = noise(u * 3, v * 3, 3, 8), speck = noise(u * 40, v * 40, 2, 3);
    if (dark) { const k = mortar ? 58 : 30 + n * 26 + speck * 10; return [k * 1.02, k * 0.98, k * 0.95]; }
    const k = mortar ? 0.82 : 0.62 + n * 0.25 + speck * 0.08; return mortar ? [196, 188, 172] : [168 * k + 30, 74 * k + 10, 52 * k + 6];
  }), { repeat });
  return t;
}
const stone = (tone = '#e6e0d2', repeat = [2, 2]) => new THREE.MeshPhysicalMaterial({ color: tone, roughness: 0.8, map: tex(256, 256, (g, w, h) => pixels(g, w, h, (u, v) => { const k = 0.9 + noise(u * 4, v * 4, 3, 6) * 0.12; return [255 * k * 0.98, 255 * k * 0.96, 255 * k * 0.92]; }), { repeat }) });
const slabs = (repeat) => new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => { const j = (u * 4) % 1 < 0.015 || (v * 4) % 1 < 0.015; const k = j ? 0.55 : 0.78 + noise(u * 6, v * 6, 3, 5) * 0.14; return [150 * k + 20, 150 * k + 18, 146 * k + 16]; }), { repeat }) });
const tarmac = (repeat) => new THREE.MeshStandardMaterial({ roughness: 0.95, map: tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => { const k = 0.32 + noise(u * 30, v * 30, 2, 4) * 0.12 + noise(u * 3, v * 3, 3, 4) * 0.06; return [255 * k, 255 * k, 255 * k * 1.02]; }), { repeat }) });

/* ------------------------------------------------------------- windows --- */

/** A Georgian sash window: white frame, glazing bars (six over six), dark glass with a faint reflection. */
function sash(parent, x, y, z, w, h, { lit = false } = {}) {
  const g = grp(parent, x, y, z);
  const white = paint('#f2f0ea', { rough: 0.4, coat: 0.3, grime: 0.15 });
  add(g, new THREE.BoxGeometry(w, h, 0.01), glass(lit ? '#3a3020' : '#121820', 0.05), [0, h / 2, -0.02]);
  if (lit) add(g, new THREE.PlaneGeometry(w * 0.96, h * 0.96), lamp('#ffcf88', 0.35), [0, h / 2, -0.03]);
  const bar = (bw, bh, bx, by) => add(g, new THREE.BoxGeometry(bw, bh, 0.02), white, [bx, by, -0.008]);
  bar(w + 0.04, 0.03, 0, 0); bar(w + 0.04, 0.03, 0, h); bar(0.03, h, -w / 2, h / 2); bar(0.03, h, w / 2, h / 2); bar(w, 0.025, 0, h / 2);
  for (const fx of [-1 / 6, 1 / 6]) bar(0.012, h, fx * w * 2, h / 2);
  for (const fy of [1 / 4, 3 / 4]) bar(w, 0.012, 0, fy * h);
  add(g, new THREE.BoxGeometry(w + 0.08, 0.035, 0.06), stone('#e8e2d4'), [0, -0.02, 0.02]);
  return g;
}

/* ------------------------------------------------------------ the street --- */

/** A number in white paint on the door, and the "0" of No 10's "10" tilted as it really is. */
function doorNumber(parent, text, x, y, tilt = 0) {
  const map = tex(128, 180, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#f4f2ec'; c.font = '700 170px Georgia, "Times New Roman", serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 8); });
  const d = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.1), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.4, depthWrite: false }));
  d.position.set(x, y, 0.045); d.rotation.z = tilt; parent.add(d); return d;
}

/** A black panelled front door in a white doorcase with a fanlight; a lion's-head knocker, a letterbox. */
function frontDoor(parent, x, number) {
  const g = grp(parent, x, STEP, 0);
  const black = paint('#0b0b0c', { rough: 0.18, coat: 1, grime: 0.05 }), white = paint('#efece4', { rough: 0.4, coat: 0.3, grime: 0.2 });
  const leaf = grp(g, -DOOR_W / 2, 0, -0.04);
  add(leaf, new THREE.BoxGeometry(DOOR_W, DOOR_H, 0.05), black, [DOOR_W / 2, DOOR_H / 2, 0]);
  // Six raised panels.
  for (const [px, py, ph] of [[-1, 0.18, 0.26], [1, 0.18, 0.26], [-1, 0.5, 0.22], [1, 0.5, 0.22], [-1, 0.77, 0.16], [1, 0.77, 0.16]]) {
    add(leaf, new THREE.BoxGeometry(0.15, ph, 0.012), black, [DOOR_W / 2 + px * 0.095, py, 0.03]);
  }
  const brass = metal('#c9a44a', 0.25);
  if (number === '10') {
    doorNumber(leaf, '1', DOOR_W / 2 - 0.04, 0.67); doorNumber(leaf, '0', DOOR_W / 2 + 0.035, 0.67, -0.55);
    // The lion's head knocker (black iron) and the brass letterbox below it.
    const kn = grp(leaf, DOOR_W / 2, 0.56, 0.035);
    add(kn, new THREE.SphereGeometry(0.03, 16, 12), black).scale.set(1, 1, 0.5);
    add(kn, new THREE.TorusGeometry(0.03, 0.006, 8, 20), black, [0, -0.04, 0.012]);
    add(leaf, new THREE.BoxGeometry(0.11, 0.03, 0.01), brass, [DOOR_W / 2, 0.42, 0.032]);
  } else {
    doorNumber(leaf, number[0], DOOR_W / 2 - 0.035, 0.66); doorNumber(leaf, number[1], DOOR_W / 2 + 0.035, 0.66);
    add(leaf, new THREE.SphereGeometry(0.02, 12, 10), brass, [DOOR_W / 2, 0.5, 0.032]);
  }
  // The doorcase: pilasters, a cornice, the fanlight's half-moon of glass and glazing bars.
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.07, DOOR_H + 0.26, 0.06), white, [s * (DOOR_W / 2 + 0.035), (DOOR_H + 0.26) / 2, 0]);
  add(g, new THREE.BoxGeometry(DOOR_W + 0.26, 0.05, 0.1), white, [0, DOOR_H + 0.29, 0.02]);
  const fan = grp(g, 0, DOOR_H + 0.01, -0.02);
  add(fan, new THREE.CircleGeometry(DOOR_W / 2, 32, 0, Math.PI), glass('#2a2418', 0.05));
  add(fan, new THREE.CircleGeometry(DOOR_W / 2 - 0.02, 32, 0, Math.PI), lamp('#ffd9a0', 0.25), [0, 0, -0.005]);
  for (let k = 1; k < 8; k++) { const a = (k / 8) * Math.PI; const b = add(fan, new THREE.BoxGeometry(0.008, DOOR_W / 2, 0.01), white, [Math.cos(a) * DOOR_W / 4, Math.sin(a) * DOOR_W / 4, 0.006]); b.rotation.z = a - Math.PI / 2; }
  add(fan, new THREE.TorusGeometry(DOOR_W / 2, 0.018, 8, 32, Math.PI), white, [0, 0, 0.01]);
  add(fan, new THREE.BoxGeometry(DOOR_W, 0.02, 0.02), white, [0, 0, 0.01]);
  // The step: a slab of stone.
  add(g, new THREE.BoxGeometry(DOOR_W + 0.3, STEP, 0.3), stone('#d8d2c4'), [0, -STEP / 2, 0.12]);
  return Object.assign(g, { leaf });
}

/** The lantern on its arched iron bracket over No 10's door. */
function lantern(parent) {
  const g = grp(parent, 0, STEP + DOOR_H + 0.36, 0);
  const iron = paint('#101010', { rough: 0.35, coat: 0.5 });
  add(g, new THREE.TorusGeometry(0.12, 0.008, 8, 24, Math.PI / 2).rotateY(Math.PI / 2), iron, [0, -0.12, 0.0]).rotation.x = 0;
  add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.14, 8).rotateX(Math.PI / 2), iron, [0, 0, 0.07]);
  const box = grp(g, 0, -0.1, 0.16);
  add(box, new THREE.CylinderGeometry(0.06, 0.045, 0.14, 4, 1), glass('#fff3d0', 0.1)).rotation.y = Math.PI / 4;
  add(box, new THREE.SphereGeometry(0.025, 12, 10), lamp('#ffd28a', 2.2));
  add(box, new THREE.ConeGeometry(0.075, 0.06, 4), iron, [0, 0.1, 0]).rotation.y = Math.PI / 4;
  add(box, new THREE.SphereGeometry(0.015, 8, 6), iron, [0, 0.14, 0]);
  const glow = new THREE.PointLight('#ffcf88', 0.25, 1.5, 2); box.add(glow);
  return g;
}

/** Spear-topped black railings from x0 to x1 at depth z. */
function railings(parent, x0, x1, z, h = 0.38) {
  const iron = paint('#0e0e0e', { rough: 0.35, coat: 0.5 });
  const n = Math.round((x1 - x0) / 0.05);
  const bar = new THREE.CylinderGeometry(0.005, 0.005, h, 6), tip = new THREE.ConeGeometry(0.011, 0.035, 6);
  const bars = new THREE.InstancedMesh(bar, iron, n + 1), tips = new THREE.InstancedMesh(tip, iron, n + 1), m = new THREE.Matrix4();
  for (let k = 0; k <= n; k++) { const x = x0 + (k / n) * (x1 - x0); bars.setMatrixAt(k, m.makeTranslation(x, h / 2, z)); tips.setMatrixAt(k, m.makeTranslation(x, h + 0.015, z)); }
  bars.castShadow = tips.castShadow = true; parent.add(bars, tips);
  for (const y of [0.04, h - 0.04]) add(parent, new THREE.BoxGeometry(x1 - x0, 0.012, 0.012), iron, [(x0 + x1) / 2, y, z]);
}

/** Downing Street: Nos 12, 11 and 10, the pavement, road, the press pen, the building across the road. */
export function buildStreet() {
  const g = new THREE.Group();
  const H = 4.4;
  // The terrace front, black brick, with white sash windows on three floors and a white cornice.
  const front = new THREE.MeshPhysicalMaterial({ map: brick(true, [10, 7]), roughness: 0.8 });
  // The front, with No 10's doorway cut out of it (x -0.22..0.22, up to the top of the fanlight).
  const HOLE = DOOR_W / 2, TOP = STEP + DOOR_H + DOOR_W / 2 + 0.01;
  add(g, new THREE.BoxGeometry(7 - HOLE, H, 0.2), front, [-7 + (7 - HOLE) / 2, H / 2, -0.1]);
  add(g, new THREE.BoxGeometry(5 - HOLE, H, 0.2), front, [HOLE + (5 - HOLE) / 2, H / 2, -0.1]);
  add(g, new THREE.BoxGeometry(DOOR_W, H - TOP, 0.2), front, [0, TOP + (H - TOP) / 2, -0.1]);
  // Behind the fanlight's corners, and the hall behind the door: the famous black-and-white chequered floor.
  add(g, new THREE.BoxGeometry(DOOR_W, DOOR_W / 2 + 0.02, 0.02), matte('#0a0a0a'), [0, STEP + DOOR_H + DOOR_W / 4, -0.07]);
  const hall = grp(g, 0, 0, -0.75);
  const cheq = tex(256, 256, (c, w, h) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { c.fillStyle = (x + y) % 2 ? '#141414' : '#f0ece4'; c.fillRect((x * w) / 8, (y * h) / 8, w / 8, h / 8); } });
  add(hall, new THREE.BoxGeometry(1.2, 0.02, 1.3), new THREE.MeshPhysicalMaterial({ map: cheq, roughness: 0.3, clearcoat: 0.6 }), [0, STEP - 0.01, 0]);
  add(hall, new THREE.BoxGeometry(1.2, 1.4, 1.3), new THREE.MeshStandardMaterial({ color: '#b8ac94', roughness: 0.85, side: THREE.BackSide }), [0, STEP + 0.7, 0]);
  const hl = new THREE.PointLight('#ffe2b0', 0.3, 2.5, 2); hl.position.set(0, 1.0, 0); hall.add(hl);
  const cornice = stone('#e9e4d8', [6, 1]);
  add(g, new THREE.BoxGeometry(12, 0.12, 0.16), cornice, [-1, H - 0.4, 0.02]);
  add(g, new THREE.BoxGeometry(12, 0.06, 0.08), cornice, [-1, 1.38, 0.02]);
  add(g, new THREE.BoxGeometry(12, 0.3, 0.1), new THREE.MeshPhysicalMaterial({ map: brick(true, [10, 1]), roughness: 0.8 }), [-1, H - 0.15, 0.0]);
  const doors = { '10': frontDoor(g, 0, '10'), '11': frontDoor(g, -3, '11'), '12': frontDoor(g, -6, '12') };
  // Windows: ground floor beside each door; three tall ones on the first floor, three shorter on the second, per house.
  for (const cx of [0, -3, -6]) {
    for (const dx of [-0.85, 0.85]) sash(g, cx + dx, 0.38, 0.0, 0.42, 0.76, { lit: dx > 0 && cx === 0 });
    for (const dx of [-0.85, 0, 0.85]) { sash(g, cx + dx, 1.6, 0.0, 0.44, 1.0, { lit: cx === 0 && dx === 0 }); sash(g, cx + dx, 2.95, 0.0, 0.42, 0.66); }
  }
  for (const dx of [2.2, 3.6]) { sash(g, dx, 0.38, 0.0, 0.42, 0.76); sash(g, dx, 1.6, 0.0, 0.44, 1.0); sash(g, dx, 2.95, 0.0, 0.42, 0.66); }
  g.add(Object.assign(lantern(g), {}));
  // Railings along the front, gaps at the doors.
  for (const [a, b] of [[-7, -6.4], [-5.6, -3.4], [-2.6, -0.4], [0.4, 5]]) railings(g, a, b, 0.32);
  // Pavement, kerb, road, the far pavement.
  add(g, new THREE.BoxGeometry(14, 0.04, KERB), slabs([14, 1.25]), [-1, -0.02, KERB / 2]);
  add(g, new THREE.BoxGeometry(14, 0.04, 0.05), stone('#c8c4bc', [14, 1]), [-1, -0.015, KERB]);
  add(g, new THREE.BoxGeometry(14, 0.04, FAR - KERB), tarmac([6, 2]), [-1, -0.04, (KERB + FAR) / 2]);
  add(g, new THREE.BoxGeometry(14, 0.04, 1.8), slabs([14, 1.8]), [-1, -0.02, FAR + 0.9]);
  // The government building across the road: pale stone, rows of windows.
  const opp = grp(g, 0, 0, FAR + 1.8);
  add(opp, new THREE.BoxGeometry(30, 6, 0.3), stone('#7d7466', [15, 3]), [0, 3, 0.15]);
  for (let fx = -14; fx <= 14; fx += 1.1) for (const fy of [0.6, 2.0, 3.4]) { const s = sash(opp, fx, fy, 0, 0.42, 0.85); s.rotation.y = Math.PI; }
  // Black bollards and a lamp post at the kerb.
  for (const x of [-4.5, -1.6, 1.6]) { const b = add(g, turned([[0.035, 0], [0.035, 0.18], [0.045, 0.2], [0.03, 0.23], [0, 0.24]], 16), paint('#121212', { rough: 0.3, coat: 0.6 }), [x, 0, KERB - 0.12]); b.castShadow = true; }
  const post = grp(g, 2.6, 0, KERB - 0.12);
  add(post, new THREE.CylinderGeometry(0.02, 0.03, 1.4, 12), paint('#121212', { rough: 0.3, coat: 0.6 }), [0, 0.7, 0]);
  add(post, new THREE.CylinderGeometry(0.07, 0.05, 0.16, 6), glass('#fff3d0', 0.1), [0, 1.48, 0]);
  add(post, new THREE.ConeGeometry(0.09, 0.08, 6), paint('#121212'), [0, 1.6, 0]);
  return Object.assign(g, { doors });
}

/** Steel crowd barriers in a row from x0 to x1 at z: the press pen. */
export function buildBarriers(x0, x1, z) {
  const g = new THREE.Group(), steel = metal('#b8bcc2', 0.35);
  for (let x = x0; x < x1 - 0.1; x += 0.82) {
    const b = grp(g, x + 0.4, 0, z);
    for (const s of [-1, 1]) add(b, new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), steel, [s * 0.39, 0.21, 0]);
    for (const y of [0.4, 0.06]) add(b, new THREE.CylinderGeometry(0.008, 0.008, 0.78, 8).rotateZ(Math.PI / 2), steel, [0, y, 0]);
    for (let k = -0.34; k <= 0.35; k += 0.06) add(b, new THREE.CylinderGeometry(0.004, 0.004, 0.34, 6), steel, [k, 0.23, 0]);
    for (const s of [-1, 1]) add(b, new THREE.BoxGeometry(0.02, 0.01, 0.16), steel, [s * 0.36, 0.005, 0]);
  }
  return g;
}

/** A TV camera on a tripod: body, lens, viewfinder, and the red LIVE light that `live(on)` lights. */
export function buildTVCamera() {
  const g = new THREE.Group(), black = plastic('#1c1c1e', 0.4), steel = metal('#8a8e94', 0.4);
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const l = add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.46, 8), steel, [Math.sin(a) * 0.08, 0.22, Math.cos(a) * 0.08]); l.rotation.set(Math.cos(a) * 0.35, 0, -Math.sin(a) * 0.35); }
  const head = grp(g, 0, 0.46, 0);
  add(head, new THREE.BoxGeometry(0.07, 0.08, 0.18), black, [0, 0.04, 0]);
  add(head, new THREE.CylinderGeometry(0.03, 0.035, 0.1, 16).rotateX(Math.PI / 2), black, [0, 0.04, 0.13]);
  add(head, new THREE.CircleGeometry(0.028, 16), glass('#1a2a40', 0.02), [0, 0.04, 0.181]);
  add(head, new THREE.BoxGeometry(0.04, 0.03, 0.05), black, [-0.05, 0.08, -0.04]);
  const tally = add(head, new THREE.SphereGeometry(0.008, 8, 6), lamp('#ff2a20', 3), [0.025, 0.09, 0.08]);
  return Object.assign(g, { head, live(on) { tally.visible = on; } });
}

/** A press camera with a flashgun, held in a hand; `flash(p)` fires it (0 off .. 1 full). */
export function buildPressCamera() {
  const g = new THREE.Group(), black = plastic('#151517', 0.45);
  add(g, new THREE.BoxGeometry(0.06, 0.04, 0.035), black);
  add(g, new THREE.CylinderGeometry(0.016, 0.018, 0.05, 14).rotateX(Math.PI / 2), black, [0, 0, 0.04]);
  add(g, new THREE.BoxGeometry(0.03, 0.03, 0.025), black, [0, 0.035, 0]);
  const bulb = add(g, new THREE.PlaneGeometry(0.026, 0.018), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0, 0.04, 0.0135], false);
  const light = new THREE.PointLight('#ffffff', 0, 2.2, 2); light.position.set(0, 0.05, 0.08); g.add(light);
  const burst = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  burst.position.set(0, 0.04, 0.03); g.add(burst);
  return Object.assign(g, { flash(p) { light.intensity = 3 * p; burst.material.opacity = 0.9 * p; burst.scale.setScalar(0.5 + p); bulb.material.color.setScalar(0.6 + 0.4 * p); } });
}

/** The armoured limousine: long, black, gloss, dark glass, small flags on the front wings. Faces +x. */
export function buildLimo() {
  const g = new THREE.Group();
  const body = paint('#08090b', { rough: 0.12, coat: 1, grime: 0.03 });
  const L = 1.6, W = 0.5;
  // The side profile: a long bonnet, the passenger cabin, a short boot; extruded across the car's width.
  const side = new THREE.Shape();
  side.moveTo(-L / 2, 0.08); side.lineTo(-L / 2, 0.27); side.quadraticCurveTo(-L / 2 + 0.02, 0.3, -L / 2 + 0.12, 0.3);
  side.lineTo(-L / 2 + 0.25, 0.31); side.quadraticCurveTo(-L / 2 + 0.33, 0.47, -L / 2 + 0.45, 0.48); side.lineTo(L / 2 - 0.55, 0.48);
  side.quadraticCurveTo(L / 2 - 0.45, 0.47, L / 2 - 0.38, 0.33); side.lineTo(L / 2 - 0.08, 0.3); side.quadraticCurveTo(L / 2, 0.29, L / 2, 0.22); side.lineTo(L / 2, 0.08); side.lineTo(-L / 2, 0.08);
  const shell = add(g, new THREE.ExtrudeGeometry(side, { depth: W - 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 16 }), body, [0, 0, -(W - 0.06) / 2]);
  void shell;
  // Dark glass all round the cabin, just proud of the body.
  const win = new THREE.Shape();
  win.moveTo(-L / 2 + 0.28, 0.33); win.quadraticCurveTo(-L / 2 + 0.35, 0.45, -L / 2 + 0.46, 0.455); win.lineTo(L / 2 - 0.56, 0.455); win.quadraticCurveTo(L / 2 - 0.47, 0.45, L / 2 - 0.41, 0.34); win.lineTo(-L / 2 + 0.28, 0.33);
  add(g, new THREE.ExtrudeGeometry(win, { depth: W + 0.004, bevelEnabled: false, curveSegments: 12 }), glass('#05070a', 0.02), [0, 0, -(W + 0.004) / 2]);
  for (const x of [-0.12, 0.22]) add(g, new THREE.BoxGeometry(0.02, 0.12, W + 0.01), body, [x, 0.39, 0]);
  // Grille, lamps, a chrome line along each side.
  add(g, new THREE.BoxGeometry(0.03, 0.08, 0.26), metal('#b8bcc2', 0.2), [L / 2 + 0.02, 0.18, 0]);
  for (const s of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.02, 0.035, 0.08), lamp('#f6f2e0', 1.4), [L / 2 + 0.02, 0.24, s * 0.17]);
    add(g, new THREE.BoxGeometry(0.02, 0.035, 0.07), lamp('#ff2a18', 1.2), [-L / 2 - 0.02, 0.24, s * 0.18]);
    add(g, new THREE.BoxGeometry(L * 0.9, 0.006, 0.004), metal('#c8ccd0', 0.15), [0, 0.3, s * (W / 2 + 0.002)]);
  }
  const wheels = [];
  for (const x of [-0.52, 0.52]) for (const s of [-1, 1]) {
    const w = grp(g, x, 0.1, s * (W / 2 - 0.01));
    add(w, new THREE.CylinderGeometry(0.1, 0.1, 0.08, 28).rotateX(Math.PI / 2), rubber());
    add(w, new THREE.CylinderGeometry(0.062, 0.062, 0.082, 18).rotateX(Math.PI / 2), metal('#9ea4ac', 0.25));
    wheels.push(w);
  }
  // Small flags on the front wings: stripes and a blue corner, plain cloth, no badges.
  for (const s of [-1, 1]) {
    const f = grp(g, L / 2 - 0.12, 0.3, s * (W / 2 - 0.06));
    add(f, new THREE.CylinderGeometry(0.004, 0.004, 0.14, 6), metal('#d0d4d8', 0.2), [0, 0.07, 0]);
    const cloth = tex(128, 80, (c, w, h) => { for (let k = 0; k < 13; k++) { c.fillStyle = k % 2 ? '#f4f4f4' : '#c8202c'; c.fillRect(0, (k * h) / 13, w, h / 13 + 1); } c.fillStyle = '#1e2c6a'; c.fillRect(0, 0, w * 0.42, h * 0.54); });
    add(f, new THREE.PlaneGeometry(0.1, 0.06), new THREE.MeshStandardMaterial({ map: cloth, side: THREE.DoubleSide, roughness: 0.8 }), [-0.05, 0.11, 0], false);
  }
  return Object.assign(g, { roll(d) { wheels.forEach((w) => { w.rotation.z = -d / 0.1; }); } });
}

/** A police motorbike: white with blue-and-yellow checks, a blue light. Faces +x. */
export function buildBike() {
  const g = new THREE.Group();
  for (const x of [-0.17, 0.17]) { add(g, new THREE.TorusGeometry(0.07, 0.022, 10, 24), rubber(), [x, 0.09, 0]); add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.02, 16).rotateX(Math.PI / 2), metal('#a0a4a8', 0.3), [x, 0.09, 0]); }
  const checks = tex(256, 64, (c, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 2; y++) { c.fillStyle = (x + y) % 2 ? '#1e4cc8' : '#ffd400'; c.fillRect((x * w) / 16, (y * h) / 2, w / 16 + 1, h / 2 + 1); } });
  add(g, new THREE.BoxGeometry(0.3, 0.1, 0.1), paint('#f4f4f2', { rough: 0.25, coat: 0.8 }), [0, 0.19, 0]);
  add(g, new THREE.BoxGeometry(0.3, 0.03, 0.102), new THREE.MeshStandardMaterial({ map: checks, roughness: 0.5 }), [0, 0.16, 0]);
  add(g, new THREE.BoxGeometry(0.1, 0.1, 0.12), paint('#f4f4f2', { rough: 0.25, coat: 0.8 }), [0.14, 0.26, 0]);
  add(g, new THREE.BoxGeometry(0.02, 0.08, 0.1), glass('#cfe4ff', 0.05), [0.18, 0.33, 0]).rotation.z = -0.3;
  add(g, new THREE.SphereGeometry(0.018, 10, 8), lamp('#3a6aff', 2.5), [-0.12, 0.3, 0]);
  return g;
}

/** A removal van: white box body, a cab, no words. Faces +x. `open(p)` lowers the tail lift. */
export function buildVan() {
  const g = new THREE.Group(), white = paint('#f2f2ee', { rough: 0.3, coat: 0.6 });
  add(g, new THREE.BoxGeometry(1.1, 0.62, 0.56), white, [-0.15, 0.48, 0]);
  add(g, new THREE.BoxGeometry(0.36, 0.42, 0.54), white, [0.58, 0.36, 0]);
  add(g, new THREE.BoxGeometry(0.02, 0.2, 0.48), glass('#1a2630', 0.05), [0.765, 0.47, 0]).rotation.z = -0.2;
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.22, 0.16, 0.01), glass('#1a2630', 0.05), [0.58, 0.47, s * 0.272]);
  add(g, new THREE.BoxGeometry(1.1, 0.04, 0.565), paint('#2a5ab8', { rough: 0.3, coat: 0.5 }), [-0.15, 0.3, 0]);
  for (const x of [-0.45, 0.55]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.07, 20).rotateX(Math.PI / 2), rubber(), [x, 0.1, s * 0.26]);
  return g;
}

/** A cardboard removal box, taped. */
export function buildBox(w = 0.16, h = 0.12, d = 0.12) {
  const g = new THREE.Group();
  const card = tex(256, 256, (c, cw, ch) => pixels(c, cw, ch, (u, v) => { const s = 0.88 + noise(u * 3, v * 3, 3, 6) * 0.14; return [200 * s, 158 * s, 104 * s]; }));
  add(g, new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: card, roughness: 0.9 }), [0, h / 2, 0]);
  add(g, new THREE.BoxGeometry(0.03, 0.002, d + 0.002), new THREE.MeshStandardMaterial({ color: '#c8a46a', roughness: 0.4 }), [0, h + 0.001, 0]);
  return g;
}

/* -------------------------------------------------------------- inside --- */

const damask = (base, figure) => tex(256, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.fillStyle = figure; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.save(); c.translate((x + (y % 2) * 0.5) * w / 4, y * h / 4 + h / 8); c.beginPath(); c.ellipse(0, 0, w / 22, h / 12, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(0, -h / 10, w / 40, h / 30, 0, 0, 7); c.fill(); c.restore(); } }, { repeat: [4, 4] });

/** A room: floorboards, panelled walls in `wall` colour on three sides plus the near wall, a cornice, a ceiling. */
function room(g, W, D, H, wall, { floor = '#6a4428' } = {}) {
  add(g, new THREE.BoxGeometry(W, 0.04, D), wood(floor, { repeat: [3, 6], coat: 0.8 }), [0, -0.02, 0]);
  const wm = new THREE.MeshPhysicalMaterial({ color: wall, roughness: 0.8 });
  const panel = paint(wall, { rough: 0.5, coat: 0.2, grime: 0.1 });
  for (const [w, x, z, ry] of [[W, 0, -D / 2, 0], [W, 0, D / 2, Math.PI], [D, -W / 2, 0, Math.PI / 2], [D, W / 2, 0, -Math.PI / 2]]) {
    const side = grp(g, x, 0, z); side.rotation.y = ry;
    add(side, new THREE.PlaneGeometry(w, H), wm, [0, H / 2, 0]);
    add(side, new THREE.BoxGeometry(w, 0.32, 0.02), panel, [0, 0.16, 0.01]);
    add(side, new THREE.BoxGeometry(w, 0.025, 0.035), paint('#f4f0e6'), [0, 0.33, 0.02]);
    add(side, new THREE.BoxGeometry(w, 0.06, 0.06), paint('#f4f0e6'), [0, H - 0.03, 0.03]);
    add(side, new THREE.BoxGeometry(w, 0.04, 0.03), paint('#3a2a1e', { rough: 0.5 }), [0, 0.02, 0.015]);
  }
  add(g, new THREE.BoxGeometry(W, 0.04, D), matte('#f4f0e8', 0.9), [0, H + 0.02, 0]);
}

/** A gilt-framed portrait (a dark old-master landscape, no one real) on the wall. */
function portrait(parent, x, y, z, w, h, ry = 0) {
  const g = grp(parent, x, y, z); g.rotation.y = ry;
  const gilt = metal('#c8a050', 0.35);
  add(g, new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.03), gilt);
  const pic = tex(256, 320, (c, cw, ch) => { const sky = c.createLinearGradient(0, 0, 0, ch); sky.addColorStop(0, '#5a6a72'); sky.addColorStop(0.55, '#c8b88a'); sky.addColorStop(0.6, '#3a4a2a'); sky.addColorStop(1, '#1a1e12'); c.fillStyle = sky; c.fillRect(0, 0, cw, ch); c.fillStyle = '#20281a'; for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(30 + k * 45, ch * 0.6, 30 + (k % 3) * 12, 0, 7); c.fill(); } });
  add(g, new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ map: pic, roughness: 0.4, clearcoat: 0.6 }), [0, 0, 0.016]);
  return g;
}

/** A chandelier: brass arms, candle bulbs. */
function chandelier(parent, x, y, z) {
  const g = grp(parent, x, y, z), brass = metal('#c8a050', 0.3);
  add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.3, 6), brass, [0, 0.15, 0]);
  add(g, turned([[0, -0.08], [0.04, -0.05], [0.03, 0.02], [0.012, 0.05], [0, 0.05]], 16), brass);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6).rotateZ(Math.PI / 2), brass, [Math.cos(a) * 0.08, -0.03, Math.sin(a) * 0.08]).rotation.y = -a; add(g, new THREE.SphereGeometry(0.014, 8, 6), lamp('#ffe0a8', 2.4), [Math.cos(a) * 0.16, -0.0, Math.sin(a) * 0.16]); }
  const l = new THREE.PointLight('#ffd9a0', 0.9, 4, 2); g.add(l);
  return g;
}

/** An antique sofa: a carved, gilt frame, a curved camel back, red damask cushions. Faces +z; seat top at y ~0.17. */
export function buildSofa(width = 0.9) {
  const g = new THREE.Group();
  const cloth = new THREE.MeshPhysicalMaterial({ map: damask('#8a1c22', '#a8323a'), roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#ff8888') });
  const gilt = metal('#c09040', 0.3);
  add(g, new THREE.BoxGeometry(width, 0.07, 0.34), cloth, [0, 0.14, 0]);
  add(g, new THREE.BoxGeometry(width + 0.04, 0.03, 0.36), gilt, [0, 0.1, 0]);
  // The camel back: a curve higher in the middle.
  const shape = new THREE.Shape(); shape.moveTo(-width / 2, 0); shape.lineTo(-width / 2, 0.14); shape.bezierCurveTo(-width / 4, 0.16, -width / 6, 0.26, 0, 0.26); shape.bezierCurveTo(width / 6, 0.26, width / 4, 0.16, width / 2, 0.14); shape.lineTo(width / 2, 0); shape.lineTo(-width / 2, 0);
  const back = add(g, new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 3 }), cloth, [0, 0.15, -0.17]);
  add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-width / 2, 0.29, -0.13], [-width / 4, 0.32, -0.13], [0, 0.42, -0.13], [width / 4, 0.32, -0.13], [width / 2, 0.29, -0.13]].map((p) => new THREE.Vector3(...p))), 24, 0.012, 8), gilt);
  for (const s of [-1, 1]) { const arm = add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.3, 16).rotateX(Math.PI / 2), cloth, [s * (width / 2 - 0.02), 0.22, 0]); arm.scale.set(1, 1, 1); }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(g, turned([[0.012, 0], [0.02, 0.03], [0.014, 0.06], [0.022, 0.09], [0.018, 0.1], [0, 0.1]], 12), gilt, [x * (width / 2 - 0.03), 0, z * 0.14]);
  // Cushions on the seat.
  for (const x of [-0.22, 0.22]) { const c = add(g, new THREE.SphereGeometry(0.1, 20, 14), cloth, [x * width / 0.9, 0.21, 0.0]); c.scale.set(1.9, 0.35, 1.4); }
  void back;
  return g;
}

/** An antique armchair: same cloth and gilt. Faces +z. */
export function buildArmchair() {
  const g = buildSofa(0.42);
  return g;
}

export function buildSalon() {
  const g = new THREE.Group(); g.position.copy(SALON);
  room(g, 4.4, 3.2, 1.7, '#cfd8c8');
  // A rug, a tall window with heavy curtains, portraits, a fireplace, a chandelier.
  add(g, new THREE.BoxGeometry(2.4, 0.01, 1.6), new THREE.MeshStandardMaterial({ map: tex(512, 340, (c, w, h) => { c.fillStyle = '#6a1c22'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c89a48'; c.lineWidth = 10; c.strokeRect(24, 24, w - 48, h - 48); c.lineWidth = 4; c.strokeRect(44, 44, w - 88, h - 88); c.fillStyle = '#7a2a2a'; c.beginPath(); c.ellipse(w / 2, h / 2, w * 0.25, h * 0.25, 0, 0, 7); c.fill(); c.strokeStyle = '#c89a48'; c.lineWidth = 4; c.stroke(); }), roughness: 0.95 }), [0, 0.005, 0.1]);
  const win = grp(g, -1.2, 0.25, -1.59); sash(win, 0, 0, 0.02, 0.56, 1.15, { lit: true });
  for (const s of [-1, 1]) { const c = add(win, new THREE.BoxGeometry(0.16, 1.32, 0.05), new THREE.MeshPhysicalMaterial({ map: damask('#3a5a3a', '#4a6a48'), roughness: 0.85, sheen: 0.5 }), [s * 0.38, 0.62, 0.06]); c.scale.x = 1; }
  portrait(g, 0.4, 1.0, -1.585, 0.55, 0.7);
  portrait(g, 1.6, 1.0, -1.585, 0.4, 0.5);
  const fire = grp(g, 1.0, 0, -1.55);
  add(fire, new THREE.BoxGeometry(0.62, 0.5, 0.12), stone('#f0ece2'), [0, 0.25, 0]);
  add(fire, new THREE.BoxGeometry(0.34, 0.3, 0.13), matte('#18120e', 0.9), [0, 0.15, 0.005]);
  add(fire, new THREE.BoxGeometry(0.72, 0.03, 0.18), stone('#f0ece2'), [0, 0.51, 0.02]);
  chandelier(g, 0, 1.25, 0);
  const sofa = buildSofa(); sofa.position.set(-0.3, 0, -0.9); g.add(sofa);
  const chair = buildArmchair(); chair.position.set(1.05, 0, -0.55); chair.rotation.y = -0.6; g.add(chair);
  // A side table with a lamp.
  const tbl = grp(g, 0.45, 0, -1.1);
  add(tbl, turned([[0.12, 0.26], [0.12, 0.28], [0, 0.28]], 24), wood('#4a2a18'));
  add(tbl, new THREE.CylinderGeometry(0.015, 0.03, 0.26, 10), wood('#4a2a18'), [0, 0.13, 0]);
  add(tbl, turned([[0.035, 0.28], [0.04, 0.34], [0.01, 0.42], [0, 0.42]], 16), plastic('#2a4a7a', 0.2));
  add(tbl, new THREE.CylinderGeometry(0.06, 0.09, 0.09, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: '#f4e8c8', roughness: 0.8, side: THREE.DoubleSide, emissive: '#ffcf88', emissiveIntensity: 0.4 }), [0, 0.46, 0]);
  // The desk, with the plan.
  const desk = grp(g, -1.5, 0, 0.6); desk.rotation.y = 0.5;
  add(desk, new THREE.BoxGeometry(0.7, 0.03, 0.4), wood('#5a3018', { coat: 0.9 }), [0, 0.3, 0]);
  add(desk, new THREE.BoxGeometry(0.66, 0.008, 0.36), new THREE.MeshPhysicalMaterial({ color: '#1e4a2e', roughness: 0.8 }), [0, 0.318, 0]);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(desk, turned([[0.015, 0], [0.02, 0.1], [0.014, 0.2], [0.02, 0.29], [0, 0.29]], 12), wood('#5a3018'), [x * 0.31, 0, z * 0.16]);
  return Object.assign(g, { sofa, chair, desk });
}

/** The plan, on paper: "OPERATION MOUSE", a mouse drawn in pencil, red circles and arrows. Lies flat; 0.4 x 0.28. */
export function buildPlan() {
  const map = tex(800, 560, (c, w, h) => {
    c.fillStyle = '#efe6cc'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 400; k++) { c.fillStyle = `rgba(120,100,60,${Math.random() * 0.05})`; c.fillRect(Math.random() * w, Math.random() * h, 20, 2); }
    c.strokeStyle = 'rgba(60,80,120,0.25)'; c.lineWidth = 2; for (let x = 0; x < w; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.fillStyle = '#2a2a2e'; c.font = '900 64px Georgia, serif'; c.textAlign = 'center'; c.fillText('OPERATION MOUSE', w / 2, 82);
    // The mouse, in pencil.
    c.strokeStyle = '#3a3a3a'; c.lineWidth = 5; c.beginPath(); c.ellipse(560, 330, 80, 50, 0, 0, 7); c.stroke(); c.beginPath(); c.arc(640, 300, 28, 0, 7); c.stroke(); c.beginPath(); c.arc(625, 268, 16, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(480, 340); c.bezierCurveTo(420, 380, 400, 300, 340, 340); c.stroke();
    // Red circles round it, and arrows from three sides.
    c.strokeStyle = '#d0202a'; c.lineWidth = 8; c.beginPath(); c.ellipse(570, 320, 150, 110, -0.1, 0, 7); c.stroke(); c.beginPath(); c.ellipse(570, 320, 170, 128, 0.05, 0, 7); c.stroke();
    const arrow = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); const a = Math.atan2(y1 - y0, x1 - x0); c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 - 30 * Math.cos(a - 0.5), y1 - 30 * Math.sin(a - 0.5)); c.moveTo(x1, y1); c.lineTo(x1 - 30 * Math.cos(a + 0.5), y1 - 30 * Math.sin(a + 0.5)); c.stroke(); };
    arrow(80, 200, 380, 300); arrow(120, 480, 400, 380); arrow(300, 150, 440, 250);
    c.fillStyle = '#d0202a'; c.font = '700 40px "Comic Sans MS", "Marker Felt", sans-serif'; c.fillText('?', 160, 300); c.fillText('?', 230, 460);
  });
  const g = new THREE.Group();
  const p = add(g, new THREE.PlaneGeometry(0.4, 0.28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), [0, 0.001, 0]);
  p.castShadow = false;
  return g;
}

/** A dining room: a long table with a white cloth, candlesticks, plates, glasses, and chairs either side. */
export function buildDining() {
  const g = new THREE.Group(); g.position.copy(DINING);
  room(g, 4.4, 3.0, 1.7, '#e4d6b8', { floor: '#5a3a22' });
  portrait(g, -0.8, 1.0, -1.485, 0.6, 0.75); portrait(g, 0.8, 1.0, -1.485, 0.6, 0.75);
  chandelier(g, 0, 1.25, 0);
  const T = grp(g, 0, 0, 0);
  add(T, new THREE.BoxGeometry(2.4, 0.03, 0.62), new THREE.MeshPhysicalMaterial({ color: '#f8f6f0', roughness: 0.75, sheen: 0.4 }), [0, 0.3, 0]);
  add(T, new THREE.BoxGeometry(2.42, 0.12, 0.64), new THREE.MeshPhysicalMaterial({ color: '#f8f6f0', roughness: 0.75, side: THREE.DoubleSide }), [0, 0.25, 0]);
  for (const x of [-1.1, 1.1]) for (const z of [-0.26, 0.26]) add(T, new THREE.CylinderGeometry(0.02, 0.02, 0.2, 10), wood('#4a2814'), [x, 0.1, z]);
  const silver = metal('#d8dadc', 0.15);
  for (let x = -1.0; x <= 1.01; x += 0.4) for (const z of [-0.2, 0.2]) {
    add(T, new THREE.CylinderGeometry(0.06, 0.055, 0.008, 24), plastic('#ffffff', 0.15), [x, 0.32, z]);
    add(T, new THREE.CylinderGeometry(0.035, 0.03, 0.006, 20), plastic('#e8d8b0', 0.3), [x, 0.326, z]);
    add(T, turned([[0.012, 0], [0.003, 0.01], [0.002, 0.04], [0.018, 0.05], [0.02, 0.08], [0, 0.08]], 14), glass('#e8f0f4', 0.02), [x + 0.07, 0.315, z * 0.75]);
    for (const s of [-1, 1]) add(T, new THREE.BoxGeometry(0.008, 0.002, 0.07), silver, [x + s * 0.075, 0.317, z]);
  }
  for (const x of [-0.6, 0, 0.6]) { const c = grp(T, x, 0.315, 0); add(c, turned([[0.03, 0], [0.012, 0.02], [0.01, 0.1], [0.02, 0.12], [0, 0.12]], 14), silver); add(c, new THREE.CylinderGeometry(0.008, 0.008, 0.06, 8), plastic('#fbf6e8', 0.5), [0, 0.15, 0]); add(c, new THREE.SphereGeometry(0.008, 8, 6), lamp('#ffcf70', 3), [0, 0.19, 0]); }
  const chairs = [];
  for (let x = -1.0; x <= 1.01; x += 0.4) for (const s of [-1, 1]) { const ch = chair(T, x, s * 0.45, s > 0 ? Math.PI : 0); chairs.push(ch); }
  return Object.assign(g, { table: T, chairs });
}

/** A dining or cabinet chair: wood frame, a padded seat and back. Faces -z when ry = 0 (towards the table at +z...). */
function chair(parent, x, z, ry, cloth = '#7a1e24') {
  const c = grp(parent, x, 0, z); c.rotation.y = ry;
  const w = wood('#3e2010', { coat: 0.8 }), pad = new THREE.MeshPhysicalMaterial({ color: cloth, roughness: 0.6, sheen: 0.5 });
  add(c, new THREE.BoxGeometry(0.16, 0.03, 0.15), pad, [0, 0.19, 0]);
  add(c, new THREE.BoxGeometry(0.16, 0.2, 0.025), pad, [0, 0.31, -0.07]);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(c, new THREE.CylinderGeometry(0.008, 0.008, 0.18, 8), w, [lx * 0.065, 0.09, lz * 0.06]);
  return c;
}

/** The Cabinet Room: the long table (green cloth), chairs round it, two columns at the far end, tall windows. */
export function buildCabinet() {
  const g = new THREE.Group(); g.position.copy(CABINET);
  room(g, 5, 3.2, 1.8, '#f0eadc', { floor: '#6a4a2a' });
  add(g, new THREE.BoxGeometry(3.4, 0.01, 1.4), new THREE.MeshStandardMaterial({ color: '#8a2a2a', roughness: 0.95 }), [0, 0.005, 0]);
  const T = grp(g, 0, 0, 0);
  const top = add(T, new THREE.CylinderGeometry(1, 1, 0.03, 48), new THREE.MeshPhysicalMaterial({ color: '#2e4a32', roughness: 0.85, sheen: 0.4 }), [0, 0.3, 0]);
  top.scale.set(1.35, 1, 0.3);
  add(T, new THREE.CylinderGeometry(1, 1, 0.05, 48), wood('#4a2a14', { coat: 0.9 }), [0, 0.28, 0]).scale.set(1.37, 1, 0.31);
  for (const x of [-0.8, 0, 0.8]) add(T, new THREE.CylinderGeometry(0.04, 0.05, 0.26, 12), wood('#4a2a14'), [x, 0.13, 0]);
  const chairs = [];
  for (let x = -1.05; x <= 1.06; x += 0.35) for (const s of [-1, 1]) chairs.push(chair(T, x, s * (0.38 + 0.08 * (1 - (x / 1.3) ** 2)), s > 0 ? Math.PI : 0, '#2a2a2a'));
  for (const s of [-1, 1]) { const col = grp(g, -1.9, 0, s * 0.8); add(col, new THREE.CylinderGeometry(0.07, 0.08, 1.6, 20), stone('#f4efe2'), [0, 0.8, 0]); add(col, new THREE.BoxGeometry(0.22, 0.12, 0.22), stone('#f4efe2'), [0, 1.66, 0]); add(col, new THREE.BoxGeometry(0.2, 0.06, 0.2), stone('#f4efe2'), [0, 0.03, 0]); }
  for (const x of [-0.8, 0.8]) sash(g, x, 0.3, -1.58, 0.5, 1.15, { lit: true });
  chandelier(g, 0, 1.3, 0);
  // The door the cat walks in by, at the near end.
  const door = grp(g, 2.48, 0, 0); door.rotation.y = -Math.PI / 2;
  add(door, new THREE.BoxGeometry(0.5, 0.95, 0.04), paint('#f4f0e6', { rough: 0.4 }), [0, 0.475, 0]);
  return Object.assign(g, { table: T, chairs });
}

/* ------------------------------------------------------------------ home --- */

/** Somebody's house: red brick, a sash window with net curtains half open, a sill; the dog looks out from inside. */
export function buildHome() {
  const g = new THREE.Group(); g.position.copy(HOME);
  const bm = new THREE.MeshPhysicalMaterial({ map: brick(false, [6, 6]), roughness: 0.85 });
  // The wall round the window opening (x -0.31..0.31, y 0.5..1.4).
  add(g, new THREE.BoxGeometry(4, 0.5, 0.2), bm, [0, 0.25, -0.1]); add(g, new THREE.BoxGeometry(4, 1.3, 0.2), bm, [0, 2.05, -0.1]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(1.69, 0.9, 0.2), bm, [s * (0.31 + 0.845), 0.95, -0.1]);
  // The window opening, a dark room behind it.
  add(g, new THREE.BoxGeometry(0.64, 0.92, 0.7), new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.9, side: THREE.BackSide }), [0, 0.95, -0.55]);
  const roomLight = new THREE.PointLight('#ffd8a8', 0.6, 2, 2); roomLight.position.set(0, 1.1, -0.4); g.add(roomLight);
  const win = sash(g, 0, 0.5, 0.01, 0.62, 0.9);
  win.children.filter((o) => o.material && o.material.isMeshPhysicalMaterial && o.material.clearcoat === 1).forEach((o) => { o.visible = false; });
  add(g, new THREE.BoxGeometry(0.62, 0.9, 0.005), new THREE.MeshPhysicalMaterial({ color: '#8aa0b0', roughness: 0.02, transparent: true, opacity: 0.12 }), [0, 0.95, 0.0]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.16, 0.85, 0.01), new THREE.MeshPhysicalMaterial({ color: '#f4f0e6', roughness: 0.9, transparent: true, opacity: 0.85 }), [s * 0.24, 0.97, -0.06]);
  add(g, new THREE.BoxGeometry(0.72, 0.03, 0.2), stone('#e8e2d4'), [0, 0.48, -0.06]);
  // A pot plant on the inside sill.
  add(g, turned([[0.035, 0], [0.045, 0.06], [0, 0.06]], 14), plastic('#b85a3a', 0.6), [0.22, 0.5, -0.1]);
  for (let k = 0; k < 6; k++) { const l = add(g, new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshStandardMaterial({ color: '#3a7a3a', roughness: 0.7 }), [0.22 + Math.cos(k) * 0.03, 0.6 + (k % 3) * 0.02, -0.1 + Math.sin(k) * 0.03]); l.scale.set(1, 0.5, 1); }
  return g;
}

/** A rescue dog's head and front paws, to lean on a window sill: golden, floppy ears, a long muzzle, sad eyes. */
export function buildDog() {
  const g = new THREE.Group();
  const coat = new THREE.MeshPhysicalMaterial({ color: '#c89048', roughness: 0.85, sheen: 0.8, sheenColor: new THREE.Color('#ffd8a0') });
  const pale = new THREE.MeshPhysicalMaterial({ color: '#ecd2a6', roughness: 0.85, sheen: 0.8 });
  const head = grp(g, 0, 0.16, 0);
  add(head, new THREE.SphereGeometry(0.075, 32, 24), coat).scale.set(1, 0.95, 1.05);
  const snout = add(head, new THREE.CapsuleGeometry(0.038, 0.05, 8, 16).rotateX(Math.PI / 2), pale, [0, -0.025, 0.08]); snout.scale.set(1.1, 0.9, 1);
  add(head, new THREE.SphereGeometry(0.017, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#1a1412', roughness: 0.2, clearcoat: 1 }), [0, -0.01, 0.135]).scale.set(1.3, 1, 1);
  for (const s of [-1, 1]) {
    // Big brown eyes with the brows raised in the middle: the sad look.
    add(head, new THREE.SphereGeometry(0.014, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#2a1608', roughness: 0.05, clearcoat: 1 }), [s * 0.03, 0.02, 0.064]);
    add(head, new THREE.SphereGeometry(0.004, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [s * 0.03 + 0.004, 0.026, 0.077]);
    const brow = add(head, new THREE.CapsuleGeometry(0.005, 0.02, 4, 8).rotateZ(Math.PI / 2), coat, [s * 0.03, 0.042, 0.064]); brow.rotation.z = s * -0.35;
    const ear = add(head, new THREE.SphereGeometry(0.05, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#9a6a30', roughness: 0.85, sheen: 0.8 }), [s * 0.075, -0.03, -0.005]);
    ear.scale.set(0.35, 1.1, 0.8); ear.rotation.z = s * 0.25;
  }
  for (const s of [-1, 1]) { const paw = add(g, new THREE.SphereGeometry(0.035, 16, 12), coat, [s * 0.06, 0.03, 0.07]); paw.scale.set(1, 0.6, 1.4); }
  add(g, new THREE.SphereGeometry(0.1, 24, 16), coat, [0, 0.04, -0.08]).scale.set(1, 1, 1.2);
  return Object.assign(g, { head });
}

/* ------------------------------------------------------------- the props --- */

/** A silver dinner fork. Points along +y. */
export function buildFork() {
  const g = new THREE.Group(), silver = metal('#e2e4e6', 0.12);
  add(g, new THREE.BoxGeometry(0.012, 0.11, 0.004), silver, [0, -0.04, 0]);
  add(g, new THREE.BoxGeometry(0.03, 0.018, 0.004), silver, [0, 0.02, 0]);
  for (let k = -1.5; k <= 1.5; k++) add(g, new THREE.BoxGeometry(0.004, 0.04, 0.004), silver, [k * 0.008, 0.048, 0]);
  return g;
}

/** A gold star (for the furniture's napping score). Faces +z. */
export function buildStar() {
  const s = new THREE.Shape();
  for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + (k * Math.PI) / 5, r = k % 2 ? 0.4 : 1; const p = [Math.cos(a) * r, Math.sin(a) * r]; if (k) s.lineTo(...p); else s.moveTo(...p); }
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 3 }).scale(0.03, 0.03, 0.03).center();
  return add(new THREE.Group(), geo, new THREE.MeshPhysicalMaterial({ color: '#ffc81e', metalness: 0.6, roughness: 0.25, emissive: '#a86a00', emissiveIntensity: 0.25 })).parent;
}

/** A big number for counting (1..7): gold, chunky, with a dark edge, as a flat card that faces the camera. */
export function buildDigit(text) {
  const map = tex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.font = '900 230px "Montserrat", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 26; c.strokeStyle = '#1a1206'; c.lineJoin = 'round'; c.strokeText(text, w / 2, h / 2 + 10);
    const gr = c.createLinearGradient(0, 30, 0, 230); gr.addColorStop(0, '#fff2a0'); gr.addColorStop(0.5, '#ffc81e'); gr.addColorStop(1, '#d88a00');
    c.fillStyle = gr; c.fillText(text, w / 2, h / 2 + 10);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 10;
  return m;
}

/** A newspaper-like card in the air is not used; a "LIVE" bug for the TV picture: red box, white letters. */
export function buildLiveBug() {
  const map = tex(256, 96, (c, w, h) => { c.fillStyle = '#d4161e'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 14); c.fill(); c.fillStyle = '#ffffff'; c.font = '900 64px "Montserrat", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LIVE', w / 2, h / 2 + 3); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.06), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 10;
  return m;
}
