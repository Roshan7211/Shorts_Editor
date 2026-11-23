/*
 * Two real places, in metres, for "Wrong number, nine Thanksgivings":
 *  - Wanda's house in Arizona: an open kitchen and dining room, x -4.5..4.5, z -5 (back wall, big window) .. +3.5 (front wall,
 *    front door), height 2.7. Kitchen run on the left wall, sideboard + TV on the right, the dining table at (0, -1.6).
 *  - Jamal's classroom: x -4..4, z -4 (whiteboard) .. +4, height 3, built at the origin and moved by the scene.
 * Plus a phone with a chat on its screen. Walls do not cast shadows (the rooms are lit from outside through the windows).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';
import { TAU, noise, tex, pixels, normalMap } from './sky.js';

export const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, r);
const std = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";

/* ------------------------------------------------------------------ materials --- */

function plank(base, { repeat = [1, 1], seed = 5, rough = 0.5, planks = 8, vertical = false } = {}) {
  const c = new THREE.Color(base), r = rng(seed);
  const map = tex(1024, 1024, (g, w, h) => {
    pixels(g, w, h, (u, v) => {
      const lane = Math.floor((vertical ? u : v) * planks), shade = 0.86 + ((lane * 7919 % 13) / 13) * 0.26;
      const grain = Math.sin(((vertical ? v : u) * 3 + noise(u * 2, v * 2, 4, 6) * 5 + lane) * Math.PI * 4) * 0.045 + (noise(u * 9, v * 9, 4, 8) - 0.5) * 0.18;
      const k = shade + grain;
      return [c.r * 255 * k * 1.1, c.g * 255 * k * 1.03, c.b * 255 * k];
    });
    g.fillStyle = 'rgba(30,18,8,.55)';
    for (let i = 0; i < planks; i++) vertical ? g.fillRect(i * (w / planks), 0, 2, h) : g.fillRect(0, i * (h / planks), w, 2);
    // butt joints
    for (let i = 0; i < planks; i++) { const p = ((i * 0.37) % 1) * (vertical ? h : w); vertical ? g.fillRect(i * (w / planks), p, w / planks, 2) : g.fillRect(p, i * (h / planks), 2, h / planks); }
  }, { repeat, aniso: 16 });
  return new THREE.MeshPhysicalMaterial({ map, roughness: rough, clearcoat: 0.3, clearcoatRoughness: 0.4, bumpMap: map, bumpScale: 0.5, envMapIntensity: 0.6 });
}
const painted = (base, repeat = [3, 1], seed = 3) => {
  const c = new THREE.Color(base);
  const map = tex(512, 512, (g, w, h) => {
    const r = rng(seed); g.fillStyle = `rgb(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0})`; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 16000; k++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '255,250,240' : '90,70,50'},${r() * 0.04})`; g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4); }
  }, { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9, bumpMap: map, bumpScale: 0.15 });
};
const WHITE = std('#f2eee6', 0.55), TRIM = std('#f4f1ea', 0.5), STEEL = new THREE.MeshStandardMaterial({ color: '#b8bcc0', metalness: 1, roughness: 0.32, envMapIntensity: 0.9 });
const BLACK = std('#16171a', 0.35, { metalness: 0.3 }), DARKWOOD = plank('#4a2f1c', { repeat: [1, 1], rough: 0.45, planks: 5, seed: 9 });
const GRANITE = (() => { const map = tex(512, 512, (g, w, h) => { const r = rng(14); g.fillStyle = '#4c4a47'; g.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { const v = r(); g.fillStyle = v < 0.4 ? `rgba(220,215,205,${r() * 0.35})` : v < 0.7 ? `rgba(20,18,16,${r() * 0.4})` : `rgba(140,110,90,${r() * 0.3})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); } }, { repeat: [2, 1] }); return new THREE.MeshPhysicalMaterial({ map, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.15, envMapIntensity: 0.9 }); })();


/** What is out of the window: an Arizona afternoon (sky, far mountains, saguaros, desert ground), painted. */
function desertWindow() {
  return tex(1024, 640, (g, w, h) => {
    const r = rng(8);
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, '#5aa2e8'); sky.addColorStop(0.7, '#bfdcf5'); sky.addColorStop(1, '#f8e6c8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.3})`; g.beginPath(); g.ellipse(r() * w, 40 + r() * 170, 70 + r() * 110, 12 + r() * 16, 0, 0, TAU); g.fill(); }
    for (const [base, col, amp] of [[0.58, '#a58a9a', 46], [0.64, '#8c6a64', 34]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * base - Math.abs(Math.sin(x * 0.011 + base * 9)) * amp - noise(x / w, base, 3, 6) * 30); g.lineTo(w, h); g.fill(); }
    const gr = g.createLinearGradient(0, h * 0.64, 0, h); gr.addColorStop(0, '#c7a06a'); gr.addColorStop(1, '#a8784a'); g.fillStyle = gr; g.fillRect(0, h * 0.66, w, h * 0.34);
    for (let k = 0; k < 120; k++) { g.fillStyle = `rgba(${90 + r() * 40},${100 + r() * 40},${60},${0.5})`; g.beginPath(); g.ellipse(r() * w, h * 0.68 + r() * h * 0.3, 8 + r() * 18, 4 + r() * 8, 0, 0, TAU); g.fill(); }
    const cactus = (x, y, s) => { g.fillStyle = '#3f6a3a'; g.strokeStyle = '#3f6a3a'; g.lineCap = 'round'; g.lineWidth = 16 * s; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 150 * s); g.stroke(); g.lineWidth = 11 * s; g.beginPath(); g.moveTo(x, y - 60 * s); g.lineTo(x - 36 * s, y - 62 * s); g.lineTo(x - 36 * s, y - 112 * s); g.moveTo(x, y - 84 * s); g.lineTo(x + 34 * s, y - 86 * s); g.lineTo(x + 34 * s, y - 126 * s); g.stroke(); };
    cactus(210, h * 0.82, 1.5); cactus(780, h * 0.78, 1.15); cactus(560, h * 0.72, 0.7);
    g.fillStyle = 'rgba(255,230,190,.10)'; g.fillRect(0, 0, w, h);
  });
}

/** Family photos in frames on a wall: warm blocks of colour, as they would read from across a room. */
function framed(w, h, hue, seed) {
  const g = new THREE.Group(), r = rng(seed);
  const map = tex(256, 256 * h / w, (c, cw, ch) => {
    c.fillStyle = `hsl(${hue},30%,${68 + r() * 14}%)`; c.fillRect(0, 0, cw, ch);
    for (let k = 0; k < 4; k++) { c.fillStyle = `hsl(${(hue + 40 * k) % 360},25%,${35 + r() * 30}%)`; c.beginPath(); c.arc(cw * (0.2 + 0.2 * k), ch * 0.5, ch * 0.18, 0, TAU); c.fill(); c.fillRect(cw * (0.2 + 0.2 * k) - cw * 0.06, ch * 0.62, cw * 0.12, ch * 0.4); }
  });
  put(g, rbox(w + 0.08, h + 0.08, 0.03, 0.01), plank('#3a2616', { planks: 2, seed: seed }), 0, 0, 0, false);
  put(g, box(w - 0.02, h - 0.02, 0.004), std('#fbf8f1', 0.8), 0, 0, 0.017, false);
  put(g, box(w * 0.78, h * 0.78, 0.004), new THREE.MeshStandardMaterial({ map, roughness: 0.5 }), 0, 0, 0.02, false);
  return g;
}

/* ---------------------------------------------------------------------- chairs --- */

export function chair(fabric = '#7a4a38', wood = DARKWOOD) {
  const g = new THREE.Group(), f = std(fabric, 0.9);
  put(g, rbox(0.46, 0.07, 0.44, 0.025), f, 0, 0.46, 0);
  put(g, rbox(0.44, 0.5, 0.05, 0.02), f, 0, 0.78, 0.2).rotation.x = 0.06;
  for (const [x, z] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]]) put(g, box(0.035, 0.44, 0.035), wood, x, 0.22, z);
  for (const x of [-0.2, 0.2]) put(g, box(0.035, 0.55, 0.035), wood, x, 0.72, 0.21);
  put(g, box(0.44, 0.04, 0.035), wood, 0, 0.99, 0.21);
  return g;
}

/* ----------------------------------------------------------------------- house --- */

export function buildHouse() {
  const g = new THREE.Group();
  const W = 9, D = 8.5, Hh = 2.7, zc = (-5 + 3.5) / 2;
  put(g, box(W, 0.2, D), plank('#b07f4c', { repeat: [3, 3], planks: 10, rough: 0.42, seed: 21 }), 0, -0.1, zc, false);
  const wall = (w, h, d, x, y, z, m) => put(g, box(w, h, d), m, x, y, z, false);
  const WALL = painted('#e2cfa6', [4, 1], 3), WALL2 = painted('#cdb48a', [4, 1], 4);
  wall(W, Hh, 0.2, 0, Hh / 2, -5.1, WALL); wall(0.2, Hh, D, -W / 2 - 0.1, Hh / 2, zc, WALL2); wall(0.2, Hh, D, W / 2 + 0.1, Hh / 2, zc, WALL2); wall(W, Hh, 0.2, 0, Hh / 2, 3.6, WALL);
  wall(W, 0.2, D, 0, Hh + 0.1, zc, WHITE);
  for (const [x, z, sx, sz] of [[0, -5.0, W, 0.06], [-W / 2, zc, 0.06, D], [W / 2, zc, 0.06, D], [0, 3.5, W, 0.06]]) put(g, box(sx === 0.06 ? 0.05 : sx, 0.14, sz === 0.06 ? 0.05 : sz), TRIM, x, 0.07, z, false);
  // Back wall: a wide window onto the desert, with a frame, mullions, a sill and curtains.
  const view = new THREE.MeshStandardMaterial({ map: desertWindow(), emissive: '#ffffff', emissiveIntensity: 0.92, roughness: 1 });
  view.emissiveMap = view.map;
  put(g, box(4.6, 1.5, 0.04), view, 0, 1.55, -4.99, false);
  for (const [x, y, sx, sy] of [[0, 0.78, 4.8, 0.08], [0, 2.34, 4.8, 0.08], [-2.34, 1.56, 0.1, 1.7], [2.34, 1.56, 0.1, 1.7], [0, 1.56, 0.06, 1.6], [-1.15, 1.56, 0.05, 1.6], [1.15, 1.56, 0.05, 1.6]]) put(g, box(sx, sy, 0.1), TRIM, x, y, -4.95, false);
  put(g, box(4.9, 0.05, 0.22), TRIM, 0, 0.74, -4.88, false);
  const curtain = std('#9a5a3c', 0.95);
  for (const sx of [-1, 1]) for (const dx of [0, 0.22, 0.44]) put(g, new THREE.CylinderGeometry(0.09, 0.1, 2.1, 10), curtain, sx * (2.62 + dx), 1.4, -4.78);
  put(g, new THREE.CylinderGeometry(0.02, 0.02, 6, 8).rotateZ(Math.PI / 2), BLACK, 0, 2.52, -4.8, false);
  // Left wall: the kitchen run: base cabinets, granite, upper cabinets, fridge, hob, splashback.
  const cab = plank('#d8c7a4', { repeat: [1, 1], planks: 6, vertical: true, rough: 0.5, seed: 31 });
  put(g, box(0.62, 0.86, 5.2), cab, -4.17, 0.43, -1.9); put(g, box(0.68, 0.045, 5.28), GRANITE, -4.14, 0.88, -1.9);
  for (let k = 0; k < 7; k++) { put(g, box(0.012, 0.8, 0.012), std('#2a1c10', 0.6), -3.86, 0.43, -4.35 + k * 0.78, false); put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.13, 8).rotateX(Math.PI / 2), STEEL, -3.84, 0.72, -4.0 + k * 0.78, false); }
  put(g, box(0.02, 0.5, 5.2), std('#efe6d0', 0.35), -4.38, 1.15, -1.9, false);                                  // splashback
  for (let k = 0; k < 5; k++) { put(g, box(0.36, 0.78, 1.0), cab, -4.25, 1.95, -4.2 + k * 1.05); put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), STEEL, -4.04, 1.62, -4.2 + k * 1.05, false); }
  put(g, box(0.7, 1.75, 0.72), STEEL, -4.12, 0.88, -4.4);                                                       // fridge
  put(g, box(0.03, 1.2, 0.03), BLACK, -3.75, 1.0, -4.18, false);
  put(g, box(0.64, 0.02, 0.62), BLACK, -4.1, 0.915, -1.9, false); for (const dz of [-0.14, 0.14]) for (const dx of [-0.12, 0.12]) put(g, new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20), std('#2a2b2e', 0.4, { metalness: 0.5 }), -4.1 + dx, 0.93, -1.9 + dz, false);
  put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.16, 20), STEEL, -4.05, 1.0, -1.9);                            // a big pot on the hob (the gravy)
  put(g, new THREE.CylinderGeometry(0.19, 0.19, 0.03, 20), STEEL, -4.05, 1.09, -1.9, false);
  put(g, box(0.56, 0.03, 0.7), STEEL, -4.1, 0.9, -0.5, false);                                                  // sink
  put(g, new THREE.TorusGeometry(0.1, 0.014, 8, 16, Math.PI).rotateY(Math.PI / 2), STEEL, -4.26, 1.04, -0.5, false);
  // On the counter: a stand mixer, a bowl of fruit, a roasting dish with the turkey's cousin: a pie cooling.
  put(g, rbox(0.2, 0.3, 0.3, 0.06), std('#a8283a', 0.3, { metalness: 0.4 }), -4.2, 1.06, -3.4);
  put(g, new THREE.CylinderGeometry(0.16, 0.12, 0.09, 20), std('#d9c9a3', 0.5), -4.1, 0.95, 0.6);
  for (let k = 0; k < 6; k++) put(g, new THREE.SphereGeometry(0.055, 12, 10), std(['#c8332a', '#e0a630', '#7a9a3a'][k % 3], 0.4), -4.1 + (k % 3 - 1) * 0.07, 1.0 + (k > 2 ? 0.06 : 0), 0.6 + (k % 2 - 0.5) * 0.08);
  put(g, new THREE.CylinderGeometry(0.15, 0.13, 0.04, 28), std('#c78a3a', 0.6), -3.95, 0.925, 0.0);
  // Right wall: a sideboard with a lamp, a clock, framed photos, the TV above.
  put(g, rbox(0.5, 0.85, 2.8, 0.02), DARKWOOD, 4.2, 0.43, -0.2);
  put(g, box(0.1, 0.5, 0.1), std('#d9c9a3', 0.5), 4.2, 1.05, -1.2, false); put(g, new THREE.CylinderGeometry(0.17, 0.24, 0.3, 20), std('#fff1d2', 0.8, { emissive: '#ffcf90', emissiveIntensity: 0.55 }), 4.2, 1.4, -1.2, false);
  const tv = new THREE.Mesh(box(0.05, 0.62, 1.1), BLACK); tv.position.set(4.4, 1.65, 0.1); tv.castShadow = false; g.add(tv);
  const tvScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.04, 0.56), new THREE.MeshStandardMaterial({ color: '#05070b', roughness: 0.2 })); tvScreen.rotation.y = -Math.PI / 2; tvScreen.position.set(4.37, 1.65, 0.1); g.add(tvScreen);
  const frames = [[4.43, 1.7, -2.2, 0.55, 0.42, 20], [4.43, 1.9, -1.4, 0.4, 0.5, 200], [4.43, 1.55, -3.1, 0.5, 0.4, 340], [4.43, 1.6, 1.8, 0.5, 0.65, 120]];
  frames.forEach(([x, y, z, w, h, hue], i) => { const f = framed(w, h, hue, 60 + i); f.position.set(x, y, z); f.rotation.y = -Math.PI / 2; g.add(f); });
  // Front wall: the front door (a hall, a bright strip of daylight round it) and a coat hook.
  put(g, box(1.0, 2.1, 0.06), plank('#a47a4c', { planks: 3, vertical: true, seed: 41, rough: 0.35 }), 1.8, 1.05, 3.42, false);
  for (const [x, y, sx, sy] of [[1.8, 2.14, 1.16, 0.08], [1.26, 1.07, 0.08, 2.2], [2.34, 1.07, 0.08, 2.2]]) put(g, box(sx, sy, 0.1), TRIM, x, y, 3.42, false);
  put(g, new THREE.SphereGeometry(0.04, 10, 8), std('#c99a3c', 0.3, { metalness: 1 }), 1.45, 1.0, 3.36, false);
  put(g, box(0.5, 0.012, 0.5), std('#8a6a4a', 0.95), 1.8, 0.006, 3.0, false);     // a door mat
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.04, 28).rotateX(Math.PI / 2), std('#f6f1e4', 0.5)); clock.position.set(-1.2, 2.1, 3.44); g.add(clock);
  put(g, new THREE.TorusGeometry(0.22, 0.02, 8, 28), DARKWOOD, -1.2, 2.1, 3.44, false);
  put(g, box(0.012, 0.15, 0.01), BLACK, -1.2, 2.14, 3.41, false); put(g, box(0.1, 0.012, 0.01), BLACK, -1.14, 2.1, 3.41, false);
  // A ceiling fan, a rug, a plant.
  put(g, new THREE.CylinderGeometry(0.08, 0.08, 0.12, 14), STEEL, 0, 2.62, -1.6, false); for (let k = 0; k < 4; k++) { const b = put(g, rbox(0.7, 0.012, 0.13, 0.005), DARKWOOD, 0, 2.56, -1.6, false); b.rotation.y = k * Math.PI / 2; b.translateX(0.45); }
  put(g, box(3.8, 0.012, 2.4), (() => { const m = tex(256, 256, (c, w, h) => { c.fillStyle = '#7a3b2e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#d9b36a'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28); c.strokeStyle = '#3a2a3a'; c.lineWidth = 3; for (let k = 1; k < 7; k++) c.strokeRect(14 + k * 12, 14 + k * 12, w - 28 - k * 24, h - 28 - k * 24); }); return new THREE.MeshStandardMaterial({ map: m, roughness: 0.95 }); })(), 0, 0.006, -1.6, false);
  put(g, new THREE.CylinderGeometry(0.17, 0.13, 0.3, 14), std('#a0603a', 0.7), 3.6, 0.15, -4.4); for (let k = 0; k < 8; k++) { const l = put(g, new THREE.SphereGeometry(0.2, 10, 8).scale(0.4, 1.4, 0.15), std('#3f7a3a', 0.6), 3.6 + Math.sin(k) * 0.12, 0.65, -4.4 + Math.cos(k) * 0.12, false); l.rotation.set(Math.cos(k) * 0.5, k, Math.sin(k) * 0.5); }
  return Object.assign(g, { tv: tvScreen });
}

/* ------------------------------------------------------------------- the table --- */

const FOOD = {
  turkey() { const g = new THREE.Group(); put(g, new THREE.SphereGeometry(0.19, 24, 16).scale(1.25, 0.8, 0.9), std('#b06a22', 0.5, { metalness: 0.05 }), 0, 0.16, 0); for (const s of [-1, 1]) { put(g, new THREE.CapsuleGeometry(0.035, 0.1, 6, 10).rotateZ(Math.PI / 2 + s * 0.5), std('#a35e1d', 0.5), s * 0.2, 0.12, 0.08); } put(g, new THREE.CylinderGeometry(0.3, 0.27, 0.035, 36), std('#efece6', 0.35), 0, 0.018, 0); for (let k = 0; k < 10; k++) put(g, new THREE.SphereGeometry(0.03, 8, 6), std('#4f7a2a', 0.8), Math.cos(k * 0.63) * 0.26, 0.05, Math.sin(k * 0.63) * 0.22, false); return g; },
  bowl(col, fill, r = 0.13) { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(r, r * 0.65, r * 0.7, 28), std(col, 0.3), 0, r * 0.35, 0); put(g, new THREE.SphereGeometry(r * 0.95, 20, 10, 0, TAU, 0, Math.PI * 0.5).scale(1, 0.45, 1), std(fill, 0.75), 0, r * 0.6, 0); return g; },
  pie() { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.13, 0.11, 0.045, 28), std('#c8914a', 0.7), 0, 0.022, 0); put(g, new THREE.CylinderGeometry(0.112, 0.112, 0.012, 28), std('#c4672a', 0.85), 0, 0.045, 0); put(g, new THREE.TorusGeometry(0.125, 0.012, 6, 28).rotateX(Math.PI / 2), std('#c8914a', 0.7), 0, 0.048, 0); return g; },
  plate(food) { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.135, 0.1, 0.02, 32), std('#f4f1ea', 0.28), 0, 0.01, 0); put(g, new THREE.CylinderGeometry(0.085, 0.085, 0.004, 28), std('#c9a35a', 0.4), 0, 0.022, 0); if (food) { put(g, new THREE.SphereGeometry(0.05, 12, 8).scale(1.2, 0.5, 1), std('#b97a32', 0.6), 0.02, 0.04, 0, false); put(g, new THREE.SphereGeometry(0.04, 12, 8).scale(1.1, 0.6, 1), std('#f2e6c4', 0.8), -0.04, 0.038, 0.03, false); } return g; },
  glass() { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.036, 0.03, 0.09, 14), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.35, metalness: 0 }), 0, 0.045, 0, false); put(g, new THREE.CylinderGeometry(0.033, 0.028, 0.05, 14), std('#c04a2a', 0.2), 0, 0.03, 0, false); return g; },
  candle() { const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.2, 10), std('#efe2c2', 0.6), 0, 0.1, 0, false); put(g, new THREE.SphereGeometry(0.014, 8, 8).scale(0.8, 1.6, 0.8), std('#ffdd88', 0.5, { emissive: '#ffb04a', emissiveIntensity: 2 }), 0, 0.215, 0, false); return g; },
};

/** The dining table, laid for Thanksgiving: runner, centrepiece of gourds, turkey, dishes, pies, plates, glasses, candles. */
export function buildTable({ places = 8 } = {}) {
  const g = new THREE.Group(), TOP = 0.76;
  const wood = plank('#8a5a34', { repeat: [1, 1], planks: 6, rough: 0.35, seed: 51 });
  put(g, rbox(2.7, 0.06, 1.08, 0.02), wood, 0, TOP - 0.03, 0);
  put(g, box(2.4, 0.1, 0.9), DARKWOOD, 0, TOP - 0.11, 0, false);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, box(0.09, 0.7, 0.09), DARKWOOD, sx * 1.22, 0.35, sz * 0.46);
  const cloth = tex(512, 128, (c, w, h) => { c.fillStyle = '#f0e8d6'; c.fillRect(0, 0, w, h); c.fillStyle = '#b8582a'; c.fillRect(0, 0, w, 14); c.fillRect(0, h - 14, w, 14); for (let k = 0; k < 24; k++) { c.fillStyle = k % 2 ? '#c9893a' : '#8a3a22'; c.beginPath(); c.ellipse(20 + k * 21, h / 2, 7, 12, 0.5, 0, TAU); c.fill(); } });
  put(g, box(2.5, 0.006, 0.34), new THREE.MeshStandardMaterial({ map: cloth, roughness: 0.9 }), 0, TOP + 0.003, 0, false);
  const place = (obj, x, z, y = TOP + 0.006, ry = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; g.add(obj); return obj; };
  place(FOOD.turkey(), 0, 0.0);
  place(FOOD.bowl('#e6d6b4', '#f2ead0'), -0.55, 0.05); place(FOOD.bowl('#9a3a2a', '#b0242a', 0.1), 0.52, -0.05); place(FOOD.bowl('#c8b88a', '#d9b43a', 0.11), -0.95, -0.05); place(FOOD.bowl('#3a5a7a', '#7a9a3a', 0.12), 0.95, 0.05);
  place(FOOD.pie(), -0.28, -0.14); place(FOOD.pie(), 0.3, 0.14); place(FOOD.candle(), -0.75, 0.12); place(FOOD.candle(), 0.78, -0.12);
  for (let k = 0; k < 5; k++) { const gourd = put(g, new THREE.SphereGeometry(0.06 + (k % 2) * 0.02, 14, 10).scale(1, 0.8, 1), std(['#d9822a', '#c8a232', '#6a8a3a', '#e0a24a', '#b0481f'][k], 0.55), -0.15 + k * 0.08, TOP + 0.05, -0.18 + (k % 2) * 0.35, false); }
  const slots = [[-0.9, 0.38], [-0.3, 0.38], [0.3, 0.38], [0.9, 0.38], [-0.9, -0.38], [-0.3, -0.38], [0.3, -0.38], [0.9, -0.38]];
  const plates = slots.slice(0, places).map(([x, z], i) => { const p = place(FOOD.plate(i < 3), x * 1.03, z * 1.1); place(FOOD.glass(), x * 1.03 + 0.15, z * 1.4); return p; });
  return Object.assign(g, { TOP, plates });
}

/* ----------------------------------------------------------------------- school --- */

function boardTexture() {
  return tex(1024, 512, (c, w, h) => { c.fillStyle = '#f6f6f2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a3a8a'; c.fillStyle = '#2a3a8a'; c.lineWidth = 5; c.font = `700 54px ${FONT}`; c.fillText('Mon 14 Nov', 60, 90); c.font = `600 44px ${FONT}`; c.fillStyle = '#b02a2a'; c.fillText('Homework: chapter 6', 60, 170); c.fillStyle = '#2a3a8a'; c.fillText('x² + 4x + 4 = 0', 60, 260); c.beginPath(); c.moveTo(60, 300); c.lineTo(520, 300); c.stroke(); c.fillText('(x + 2)² = 0', 60, 370); c.font = `600 40px ${FONT}`; c.fillStyle = '#1e6a3a'; c.fillText('x = −2', 60, 440); c.strokeStyle = '#2a8a5a'; c.lineWidth = 4; c.beginPath(); c.ellipse(150, 432, 110, 34, 0, 0, TAU); c.stroke(); });
}

export function buildSchool() {
  const g = new THREE.Group();
  const W = 9, D = 9, Hh = 3, zc = 0;
  const tile = tex(512, 512, (c, w, h) => { const r = rng(61); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = 150 + r() * 26 | 0; c.fillStyle = `rgb(${v + 26},${v + 20},${v - 6})`; c.fillRect(i * 64, j * 64, 64, 64); } c.fillStyle = 'rgba(60,50,40,.35)'; for (let k = 0; k <= 8; k++) { c.fillRect(k * 64 - 1, 0, 2, h); c.fillRect(0, k * 64 - 1, w, 2); } }, { repeat: [3, 3], aniso: 16 });
  put(g, box(W, 0.2, D), new THREE.MeshPhysicalMaterial({ map: tile, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2, bumpMap: tile, bumpScale: 0.2 }), 0, -0.1, zc, false);
  const wall = (w, h, d, x, y, z, m) => put(g, box(w, h, d), m, x, y, z, false);
  const WALL = painted('#d8d9cf', [3, 1], 6), WALL2 = painted('#b9cbc2', [3, 1], 7);
  wall(W, Hh, 0.2, 0, Hh / 2, -4.6, WALL); wall(0.2, Hh, D, -W / 2 - 0.1, Hh / 2, 0, WALL2); wall(0.2, Hh, D, W / 2 + 0.1, Hh / 2, 0, WALL2); wall(W, Hh, 0.2, 0, Hh / 2, 4.6, WALL); wall(W, 0.2, D, 0, Hh + 0.1, 0, WHITE);
  // Whiteboard with a marker tray; a clock; a flag-less noticeboard of children's colourful work.
  put(g, box(3.6, 1.3, 0.04), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.25 }), -0.6, 1.65, -4.46, false);
  put(g, box(3.7, 0.05, 0.05), STEEL, -0.6, 0.98, -4.43, false); put(g, box(3.7, 0.05, 0.05), STEEL, -0.6, 2.32, -4.43, false);
  put(g, box(0.14, 0.03, 0.03), std('#c0392b', 0.4), -1.4, 1.02, -4.4, false);
  const board = tex(512, 256, (c, w, h) => { const r = rng(70); c.fillStyle = '#a07a50'; c.fillRect(0, 0, w, h); for (let k = 0; k < 16; k++) { c.fillStyle = `hsl(${r() * 360},65%,${60 + r() * 15}%)`; const x = 16 + (k % 8) * 60, y = 18 + Math.floor(k / 8) * 112; c.fillRect(x, y, 48 + r() * 8, 88 + r() * 12); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(x + 6, y + 14, 36, 4); c.fillRect(x + 6, y + 28, 30, 4); } });
  put(g, box(2.2, 1.1, 0.03), new THREE.MeshStandardMaterial({ map: board, roughness: 0.85 }), 2.6, 1.75, -4.47, false);
  const clock = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.05, 28).rotateX(Math.PI / 2), std('#f6f3ea', 0.5)); clock.position.set(-3.2, 2.5, -4.46); g.add(clock);
  put(g, new THREE.TorusGeometry(0.24, 0.02, 8, 28), BLACK, -3.2, 2.5, -4.46, false); put(g, box(0.012, 0.16, 0.01), BLACK, -3.2, 2.55, -4.43, false); put(g, box(0.1, 0.012, 0.01), BLACK, -3.14, 2.5, -4.43, false);
  // Left wall windows, bright afternoon desert light.
  const view = new THREE.MeshStandardMaterial({ map: desertWindow(), emissive: '#ffffff', emissiveIntensity: 1.0, roughness: 1 }); view.emissiveMap = view.map;
  for (const z of [-2.4, 0.6, 3.4]) {
    put(g, box(0.04, 1.4, 2.0), view, -W / 2 + 0.03, 1.8, z, false);
    for (const [y, sy, sz] of [[1.1, 0.07, 2.1], [2.5, 0.07, 2.1]]) put(g, box(0.09, sy, sz), TRIM, -W / 2 + 0.06, y, z, false);
    for (const dz of [-1.0, 0, 1.0]) put(g, box(0.09, 1.5, 0.06), TRIM, -W / 2 + 0.06, 1.8, z + dz, false);
    put(g, box(0.07, 0.04, 2.2), TRIM, -W / 2 + 0.1, 1.06, z, false);
  }
  // Ceiling light panels.
  const panel = std('#fff8ea', 0.6, { emissive: '#fff4de', emissiveIntensity: 1.0 });
  for (const x of [-2.6, 0, 2.6]) for (const z of [-2.2, 1.8]) put(g, box(1.6, 0.04, 0.5), panel, x, Hh - 0.02, z, false);
  // Desks and chairs: 3 columns x 4 rows, each facing the board (-z).
  const desks = [], pos = [];
  const top = plank('#c9a06a', { planks: 3, repeat: [1, 1], rough: 0.5, seed: 77 });
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const x = -2.4 + col * 2.3, z = -2.0 + row * 1.4, d = new THREE.Group();
    put(d, rbox(0.75, 0.035, 0.52, 0.01), top, 0, 0.74, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(d, box(0.03, 0.72, 0.03), STEEL, sx * 0.34, 0.36, sz * 0.22, false);
    put(d, box(0.7, 0.03, 0.42), STEEL, 0, 0.5, 0.0, false);
    const c = chair(['#2f6a8a', '#c0602a', '#3a8a5a', '#8a3a6a'][(row + col) % 4], STEEL); c.position.set(0, 0, 0.62); d.add(c);
    d.position.set(x, 0, z); g.add(d); desks.push({ x, z, row, col }); pos.push([x, z]);
  }
  // A bin, a bookcase, a globe.
  put(g, box(1.8, 0.9, 0.35), plank('#a0784a', { planks: 3, seed: 90 }), 3.3, 0.45, 4.3);
  for (let k = 0; k < 14; k++) put(g, box(0.07, 0.24 + (k % 3) * 0.03, 0.22), std(['#c0392b', '#2a5a8a', '#e0a630', '#3a7a4a', '#7a3a6a'][k % 5], 0.7), 2.7 + k * 0.095, 1.05, 4.3, false);
  put(g, new THREE.SphereGeometry(0.17, 20, 14), std('#3a78b4', 0.4), 3.9, 1.2, 4.3); put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), STEEL, 3.9, 1.0, 4.3, false);
  return Object.assign(g, { desks });
}

/* ----------------------------------------------------------------------- phone --- */

const W_PX = 750, H_PX = 1560;
/** A phone, 7.2 x 15 cm, with a messages screen that `draw` redraws. Origin at its centre, screen facing +z. */
export function buildPhone(colour = '#1a1c20') {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = W_PX; c.height = H_PX;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  put(g, new RoundedBoxGeometry(0.072, 0.15, 0.0085, 4, 0.0085), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.28, metalness: 0.7 }), 0, 0, 0, true);
  const lens = put(g, new THREE.CylinderGeometry(0.009, 0.009, 0.002, 18).rotateX(Math.PI / 2), BLACK, -0.02, 0.06, -0.0055, false);
  const screen = put(g, new THREE.PlaneGeometry(0.066, 0.1425), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.72, roughness: 0.2 }), 0, 0, 0.0044, false);
  let last = '';
  const X = c.getContext('2d');
  /** msgs: [{ from: 'me' | 'them', text, image: 'grandma' | 'selfie', alpha }], typing: show the dots, header: contact. */
  const draw = ({ header = 'Messages', msgs = [], typing = false, sub = '', shares = null, dark = false }) => {
    const key = JSON.stringify([header, msgs, typing, sub, shares, dark]); if (key === last) return; last = key;
    X.fillStyle = '#f6f6f8'; X.fillRect(0, 0, W_PX, H_PX);
    X.fillStyle = '#ffffff'; X.fillRect(0, 0, W_PX, 210); X.fillStyle = '#d5d5da'; X.fillRect(0, 209, W_PX, 2);
    X.fillStyle = '#111'; X.font = `700 30px ${FONT}`; X.textAlign = 'left'; X.fillText('9:41', 50, 56); X.textAlign = 'right'; X.fillText('▂▄▆ 5G ▮', W_PX - 50, 56);
    X.textAlign = 'center'; X.fillStyle = '#d0d0d6'; X.beginPath(); X.arc(W_PX / 2, 112, 34, 0, TAU); X.fill(); X.fillStyle = '#fff'; X.beginPath(); X.arc(W_PX / 2, 104, 12, 0, TAU); X.fill(); X.beginPath(); X.ellipse(W_PX / 2, 138, 22, 14, 0, Math.PI, TAU); X.fill();
    X.fillStyle = '#111'; X.font = `600 28px ${FONT}`; X.fillText(header, W_PX / 2, 190);
    X.fillStyle = '#0a84ff'; X.font = `500 40px ${FONT}`; X.textAlign = 'left'; X.fillText('‹', 28, 130);
    if (shares) {
      X.fillStyle = '#ffffff'; X.fillRect(40, 280, W_PX - 80, 760); X.strokeStyle = '#e0e0e6'; X.lineWidth = 3; X.strokeRect(40, 280, W_PX - 80, 760);
      X.fillStyle = '#111'; X.textAlign = 'left'; X.font = `800 44px ${FONT}`; X.fillText('Wrong number 📱', 80, 360);
      X.fillStyle = '#e9e9ee'; X.fillRect(80, 400, W_PX - 160, 420); X.fillStyle = '#34c759'; X.fillRect(120, 440, 360, 70); X.fillStyle = '#c7c7cc'; X.fillRect(250, 540, 380, 70); X.fillStyle = '#34c759'; X.fillRect(120, 640, 420, 70);
      X.fillStyle = '#111'; X.font = `800 120px ${FONT}`; X.textAlign = 'center'; X.fillText(Math.round(shares).toLocaleString('en-GB'), W_PX / 2, 940); X.fillStyle = '#666'; X.font = `600 40px ${FONT}`; X.fillText('shares', W_PX / 2, 1000);
      t.needsUpdate = true; return;
    }
    let y = 270; X.textAlign = 'left'; X.textBaseline = 'alphabetic';
    if (sub) { X.fillStyle = '#8e8e93'; X.font = `600 26px ${FONT}`; X.textAlign = 'center'; X.fillText(sub, W_PX / 2, y); y += 50; }
    // Lay the messages out first, then bottom-align them so the newest is always on screen.
    X.font = `500 47px ${FONT}`;
    const items = msgs.map((m) => {
      if (m.image) return { m, h: 400, w: 340 };
      const maxW = 500, words = String(m.text).split(' '), lines = []; let cur = '';
      for (const w of words) { const test = cur ? `${cur} ${w}` : w; if (X.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test; }
      lines.push(cur);
      return { m, lines, h: lines.length * 62 + 38, w: Math.max(...lines.map((l) => X.measureText(l).width)) + 56 };
    });
    const total = items.reduce((n, it) => n + it.h + 26, 0) + (typing ? 106 : 0);
    y = Math.min(y, H_PX - 230 - total);
    for (const it of items) {
      const m = it.m, me = m.from === 'me', col = me ? '#0a84ff' : '#e5e5ea', ink = me ? '#ffffff' : '#111111';
      if (m.image) {
        const w = it.w, h = it.h, x = me ? W_PX - 48 - w : 48; X.save(); X.beginPath(); X.roundRect(x, y, w, h, 40); X.clip();
        const sky = X.createLinearGradient(0, y, 0, y + h); sky.addColorStop(0, m.image === 'grandma' ? '#f3e8d2' : '#cfe0f0'); sky.addColorStop(1, m.image === 'grandma' ? '#d9b98a' : '#9ab0c8'); X.fillStyle = sky; X.fillRect(x, y, w, h);
        const skin = m.image === 'grandma' ? '#f0c6a2' : '#7a5238', hair = m.image === 'grandma' ? '#d8d4cc' : '#16110d', top = m.image === 'grandma' ? '#4a7a8a' : '#3a4a6a', cx = x + w / 2, k = w / 400;
        X.fillStyle = top; X.beginPath(); X.ellipse(cx, y + h + 20, 150, 130, 0, 0, TAU); X.fill();
        X.fillStyle = skin; X.beginPath(); X.ellipse(cx, y + 200 * k + 30, 84, 102, 0, 0, TAU); X.fill();
        X.fillStyle = hair; X.beginPath(); X.ellipse(cx, y + 140 * k + 30, 92, 70, 0, Math.PI, TAU); X.fill(); if (m.image === 'grandma') { X.beginPath(); X.ellipse(cx - 82, y + 200 * k + 30, 26, 62, 0, 0, TAU); X.ellipse(cx + 82, y + 200 * k + 30, 26, 62, 0, 0, TAU); X.fill(); }
        X.fillStyle = '#2a1c14'; X.beginPath(); X.arc(cx - 32, y + 195 * k + 30, 8, 0, TAU); X.arc(cx + 32, y + 195 * k + 30, 8, 0, TAU); X.fill();
        X.strokeStyle = '#8a3a3a'; X.lineWidth = 6; X.beginPath(); X.arc(cx, y + 225 * k + 30, 32, 0.2, Math.PI - 0.2); X.stroke();
        if (m.image === 'grandma') { X.strokeStyle = '#2a2a2e'; X.lineWidth = 5; X.beginPath(); X.arc(cx - 32, y + 195 * k + 30, 25, 0, TAU); X.moveTo(cx + 57, y + 195 * k + 30); X.arc(cx + 32, y + 195 * k + 30, 25, 0, TAU); X.stroke(); }
        X.restore(); y += h + 26; continue;
      }
      const bw = it.w, bh = it.h, bx = me ? W_PX - 40 - bw : 40;
      X.fillStyle = col; X.beginPath(); X.roundRect(bx, y, bw, bh, 38); X.fill();
      X.beginPath(); X.moveTo(me ? bx + bw - 18 : bx + 18, y + bh - 12); X.lineTo(me ? bx + bw + 10 : bx - 10, y + bh + 2); X.lineTo(me ? bx + bw - 34 : bx + 34, y + bh - 2); X.fill();
      X.fillStyle = ink; X.textAlign = 'left'; it.lines.forEach((l, n) => X.fillText(l, bx + 28, y + 64 + n * 62)); y += bh + 26;
    }
    if (typing) { X.fillStyle = '#e5e5ea'; X.beginPath(); X.roundRect(40, y, 150, 80, 40); X.fill(); X.fillStyle = '#8e8e93'; for (let k = 0; k < 3; k++) { X.beginPath(); X.arc(80 + k * 36, y + 40, 10, 0, TAU); X.fill(); } }
    // the input bar
    X.fillStyle = '#ffffff'; X.fillRect(0, H_PX - 190, W_PX, 190); X.strokeStyle = '#c8c8cc'; X.lineWidth = 3; X.beginPath(); X.roundRect(100, H_PX - 150, W_PX - 150, 80, 40); X.stroke();
    t.needsUpdate = true;
  };
  draw({});
  return Object.assign(g, { draw });
}
