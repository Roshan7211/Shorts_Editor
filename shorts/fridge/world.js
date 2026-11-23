/*
 * The places and the build of "How to build your own fridge". Bright and clean, as the reference's are: a sunny
 * kitchen where the build starts, and a pastel street of terraced houses with a corner shop, where the fridge
 * follows you home and then grows into a supermarket on the empty lot.
 *
 * The build is one object that gains parts as the script asks (buildFridge): a cardboard box; ice in it, melting,
 * the cheese afloat; a wool jacket; a white cabinet with cold pipes inside and a pump and hot coils behind; the
 * finished fridge; wheels, a battery and a little camera eye; then, scaled up, a walk-in fridge and a supermarket
 * with shelves, a till, trolleys and a car park. All packaging is made up: no brands.
 *
 * Units: a toy person is 0.7 tall. The kitchen is at the origin, the street at x 40.
 */
import * as THREE from 'three';
import { TAU, add, decal, glass, lamp, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, tex, wood } from './real.js';
import { rng } from './common3d.js';
import { buildItem, buildTill, buildTrolley, shelves } from './shop.js';

export const KITCHEN = new THREE.Vector3(0, 0, 0);
export const STREET = new THREE.Vector3(40, 0, 0);
/** Where the fridge stands on the street's empty lot, and grows. */
export const LOT = new THREE.Vector3(40, 0, -2.6);
export const FW = 0.46, FH = 0.82, FD = 0.42;

const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

function tiles(colour, grout, n, check = null) {
  const c = new THREE.Color(colour), k2 = new THREE.Color(check ?? colour), g = new THREE.Color(grout), rand = rng(7);
  const shade = Array.from({ length: n * n }, () => 0.94 + rand() * 0.08);
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const i = Math.floor(u * n), j = Math.floor(v * n), fu = u * n - i, fv = v * n - j;
    if (fu < 0.035 || fv < 0.035) return [g.r * 255, g.g * 255, g.b * 255];
    const base = (i + j) % 2 ? k2 : c, s = shade[j * n + i] * (0.97 + noise(u, v, 3, 8) * 0.06);
    return [base.r * 255 * s, base.g * 255 * s, base.b * 255 * s];
  }));
}
function plaster(colour) {
  const c = new THREE.Color(colour);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.95 + (noise(u, v, 5, 4) - 0.5) * 0.1; return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s]; }));
}

/* --------------------------------------------------------------- kitchen --- */

/** A sunny kitchen: tiled floor, a window with the sun pouring in, a worktop along the back with a sink and a kettle. */
export function buildKitchen() {
  const g = group(null, KITCHEN.toArray());
  const floor = tiles('#f4efe4', '#c8bfae', 10, '#e2d8c4'); floor.repeat.set(2, 2);
  add(g, new THREE.PlaneGeometry(5, 6.2).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: floor, roughness: 0.3, clearcoat: 0.4 }), [0, 0, 0.6], false);
  const wall = new THREE.MeshStandardMaterial({ map: plaster('#fbf3dc'), roughness: 0.9 });
  add(g, new THREE.PlaneGeometry(5, 2.2), wall, [0, 1.1, -2.0], false);
  add(g, new THREE.PlaneGeometry(6, 2.2).rotateY(Math.PI / 2), wall, [-2.3, 1.1, 0.8], false);
  add(g, new THREE.PlaneGeometry(6, 2.2).rotateY(-Math.PI / 2), wall, [2.3, 1.1, 0.8], false);
  add(g, new THREE.PlaneGeometry(5, 5.2).rotateX(Math.PI / 2), matte('#fbf6ea', 0.9), [0, 2.2, 0.5], false);
  // The fourth wall, behind the usual cameras: only a shot that looks back towards the front sees it.
  add(g, new THREE.PlaneGeometry(5, 2.2).rotateY(Math.PI), wall, [0, 1.1, 3.0], false);
  add(g, new THREE.BoxGeometry(0.5, 0.95, 0.04), paint('#e8a04a', { rough: 0.4 }), [-0.9, 0.475, 2.98]);
  add(g, new THREE.SphereGeometry(0.02, 8, 6), metal('#d8b04a', 0.3), [-0.72, 0.47, 2.94]);
  add(g, new THREE.BoxGeometry(5, 0.06, 0.02), matte('#f2eee4', 0.5), [0, 0.03, 2.98]);
  // The worktop along the back: mint doors, a wooden top, a sink, a kettle, a tiled splashback.
  const top = wood('#b8844e', { repeat: [3, 1] });
  add(g, new THREE.BoxGeometry(3.2, 0.34, 0.5), matte('#9fd8c4', 0.5), [0, 0.17, -1.72]);
  add(g, new THREE.BoxGeometry(3.24, 0.03, 0.54), top, [0, 0.355, -1.71]);
  for (let k = 0; k < 8; k++) { add(g, new THREE.BoxGeometry(0.38, 0.28, 0.01), matte('#b4e4d2', 0.4), [-1.4 + k * 0.4, 0.17, -1.465]); add(g, new THREE.BoxGeometry(0.08, 0.012, 0.012), metal('#d0d4d8', 0.3), [-1.4 + k * 0.4, 0.28, -1.455]); }
  const splash = new THREE.MeshPhysicalMaterial({ map: tiles('#ffffff', '#d8e8e4', 12), roughness: 0.15, clearcoat: 0.8 }); splash.map.repeat.set(3, 0.6);
  add(g, new THREE.PlaneGeometry(3.2, 0.5), splash, [0, 0.62, -1.995], false);
  add(g, new THREE.BoxGeometry(0.4, 0.02, 0.3), metal('#e4e6ea', 0.15), [0.8, 0.372, -1.72]);
  add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8), metal('#e4e6ea', 0.15), [0.8, 0.45, -1.88]);
  const kettle = group(g, [-1.0, 0.37, -1.75]);
  add(kettle, new THREE.CylinderGeometry(0.06, 0.075, 0.14, 24), plastic('#e8504a', 0.3), [0, 0.07, 0]);
  add(kettle, new THREE.TorusGeometry(0.045, 0.01, 8, 16, Math.PI), plastic('#2a2a2a', 0.4), [0, 0.15, 0]);
  // The window, and the sun through it: a bright view, a beam, a patch of light on the floor.
  const win = group(g, [0.0, 1.15, -1.99]);
  const view = tex(256, 256, (ctx, w, h) => { const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9fd0f4'); sky.addColorStop(0.7, '#e8f4fa'); sky.addColorStop(0.71, '#8ac46a'); sky.addColorStop(1, '#6aa44a'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(w * 0.7, h * 0.25, 26, 0, TAU); ctx.fill(); });
  add(win, new THREE.PlaneGeometry(1.0, 0.7), new THREE.MeshBasicMaterial({ map: view }), [0, 0, -0.005], false);
  for (const [x, y, w, h] of [[0, 0.36, 1.08, 0.05], [0, -0.36, 1.12, 0.06], [-0.52, 0, 0.05, 0.75], [0.52, 0, 0.05, 0.75], [0, 0, 0.03, 0.72]]) add(win, new THREE.BoxGeometry(w, h, 0.05), matte('#ffffff', 0.4), [x, y, 0.02]);
  const sun = new THREE.SpotLight('#fff1d0', 6, 6, 0.6, 0.6, 1); sun.position.set(0, 1.3, -1.6); sun.target.position.set(-0.4, 0.3, 0.2); g.add(sun, sun.target);
  // A table by the wall on the left, a plant, a clock: a lived-in room.
  add(g, new THREE.BoxGeometry(0.6, 0.03, 0.4), wood('#a87444'), [-1.6, 0.3, -0.9]);
  for (const [x, z] of [[-1.85, -1.05], [-1.35, -1.05], [-1.85, -0.75], [-1.35, -0.75]]) add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 8), wood('#8a5a32'), [x, 0.15, z]);
  const clock = group(g, [1.4, 1.35, -1.99]);
  add(clock, new THREE.CylinderGeometry(0.12, 0.12, 0.03, 32).rotateX(Math.PI / 2), matte('#ffffff', 0.4), [0, 0, 0.02]);
  add(clock, new THREE.TorusGeometry(0.12, 0.012, 8, 32), plastic('#e8504a', 0.3), [0, 0, 0.03]);
  return g;
}

/* ---------------------------------------------------------------- street --- */

/** A pastel terraced house: a coloured front, white windows, a door, a roof. Front at z 0, `w` wide. */
function house(parent, x, w, colour, door, seed) {
  const g = group(parent, [x, 0, 0]);
  const rand = rng(seed);
  add(g, new THREE.BoxGeometry(w, 1.6, 0.8), new THREE.MeshStandardMaterial({ map: plaster(colour), roughness: 0.85 }), [0, 0.8, -0.4]);
  add(g, new THREE.BoxGeometry(w + 0.04, 0.06, 0.86), matte('#f4f2ec', 0.6), [0, 1.62, -0.4]);
  const roof = add(g, new THREE.CylinderGeometry(0.01, 0.6, 0.36, 4, 1).rotateY(Math.PI / 4).scale(w / 0.85, 1, 1.0), matte(rand() > 0.5 ? '#6a7480' : '#8a5a4a', 0.8), [0, 1.83, -0.4]);
  roof.castShadow = true;
  for (const y of [0.45, 1.15]) for (const sx of [-1, 1]) {
    if (y < 1 && sx > 0) continue;
    const wx = sx * w * 0.22;
    add(g, new THREE.BoxGeometry(0.26, 0.32, 0.02), matte('#ffffff', 0.4), [wx, y, 0.005]);
    add(g, new THREE.BoxGeometry(0.22, 0.28, 0.02), glass('#2a3a4a', 0.05), [wx, y, 0.012]);
    add(g, new THREE.BoxGeometry(0.28, 0.03, 0.06), matte('#ffffff', 0.4), [wx, y - 0.17, 0.02]);
  }
  add(g, new THREE.BoxGeometry(0.22, 0.42, 0.03), paint(door, { rough: 0.35, coat: 0.6 }), [w * 0.22, 0.21, 0.01]);
  add(g, new THREE.SphereGeometry(0.012, 8, 6), metal('#d8b04a', 0.3), [w * 0.22 - 0.07, 0.21, 0.03]);
  add(g, new THREE.BoxGeometry(0.3, 0.04, 0.12), matte('#d8d4cc', 0.8), [w * 0.22, 0.02, 0.06]);
  return g;
}

/** The street: road, pavement, a row of pastel houses with a corner shop, trees, lamp posts, an empty lot. */
export function buildStreet() {
  const g = group(null, STREET.toArray());
  const grass = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const n = noise(u, v, 5, 8); return [96 * (0.85 + n * 0.3), 168 * (0.9 + n * 0.2), 72 * (0.85 + n * 0.3)]; }), { repeat: [10, 10] });
  add(g, new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }), [0, -0.004, 0], false);
  const tarmac = new THREE.MeshStandardMaterial({ color: '#4a4c52', roughness: 0.9, roughnessMap: roughMap(256, 0.85, 0.3, 8, [12, 2]) });
  add(g, new THREE.PlaneGeometry(30, 1.6).rotateX(-Math.PI / 2), tarmac, [0, 0.001, 1.4], false);
  for (let k = 0; k < 30; k++) add(g, new THREE.PlaneGeometry(0.35, 0.04).rotateX(-Math.PI / 2), matte('#f4f2ea', 0.6), [-14.5 + k, 0.003, 1.4], false);
  const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 4) % 1 < 0.03 || (v * 4) % 1 < 0.03; const s = e ? 0.78 : 0.94 + noise(u, v, 3, 8) * 0.08; return [214 * s, 210 * s, 200 * s]; }), { repeat: [20, 1.2] });
  add(g, new THREE.PlaneGeometry(30, 0.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.85 }), [0, 0.02, 0.15], false);
  add(g, new THREE.BoxGeometry(30, 0.04, 0.06), matte('#c8c4bc', 0.8), [0, 0.02, 0.6]);
  // Houses on both sides of the empty lot; the corner shop on the right.
  const row = group(g, [0, 0, -0.3]);
  // Three houses each side of the lot (x -2.1..2.1) and the ice-cream shop on the corner to its left.
  const colours = [['#f4c6c6', '#2a6aa8'], ['#bfe2f2', '#c83a3a'], ['#f8e2a8', '#2a8a5a'], ['#d8c8f0', '#e8a02a'], ['#c8ecd2', '#7a3ab0'], ['#ffd8b8', '#2a4a8a']];
  [-6.4, -5.38, -4.36, 2.7, 3.72, 4.74].forEach((x, k) => house(row, x, 1.0, colours[k][0], colours[k][1], k + 2));
  // The corner shop: an awning, a window of goods, a sign.
  const shop = group(g, [-2.95, 0, -0.3]);
  add(shop, new THREE.BoxGeometry(1.4, 1.6, 0.8), new THREE.MeshStandardMaterial({ map: plaster('#ffffff'), roughness: 0.85 }), [0, 0.8, -0.4]);
  const stripes = tex(512, 64, (ctx, w, h) => { for (let k = 0; k < 16; k++) { ctx.fillStyle = k % 2 ? '#ffffff' : '#e8504a'; ctx.fillRect((k * w) / 16, 0, w / 16 + 1, h); } });
  const aw = add(shop, new THREE.PlaneGeometry(1.36, 0.3), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.8, side: THREE.DoubleSide }), [0, 0.86, 0.12]);
  aw.rotation.x = -0.9;
  add(shop, new THREE.BoxGeometry(0.7, 0.42, 0.02), glass('#2a3a4a', 0.05), [-0.25, 0.4, 0.01]);
  add(shop, new THREE.BoxGeometry(0.24, 0.5, 0.03), paint('#e8504a', { rough: 0.4 }), [0.45, 0.25, 0.01]);
  add(shop, new THREE.BoxGeometry(1.0, 0.18, 0.03), paint('#2a4a7a', { rough: 0.4 }), [0, 1.08, 0.01]);
  const sign = decal('ICE CREAM', 0.9, 0.14, { colour: '#ffffff', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); sign.position.set(0, 1.08, 0.03); shop.add(sign);
  // Trees and lamp posts along the pavement.
  const rand = rng(11);
  for (let k = 0; k < 7; k++) {
    const t = group(g, [-6 + k * 2.1, 0, 0.45]);
    if (Math.abs(t.position.x) < 2.3) continue;
    add(t, new THREE.CylinderGeometry(0.035, 0.05, 0.9, 10), matte('#6a4a32', 0.9), [0, 0.45, 0]);
    for (let j = 0; j < 5; j++) add(t, new THREE.IcosahedronGeometry(0.22 + rand() * 0.1, 1), matte(['#5aa04a', '#6ab45a', '#4a903a'][j % 3], 0.85), [(rand() - 0.5) * 0.35, 1.0 + rand() * 0.3, (rand() - 0.5) * 0.35]);
  }
  for (const lx of [-5, 3.5]) { const p = group(g, [lx, 0, 0.55]); add(p, new THREE.CylinderGeometry(0.018, 0.025, 1.3, 10), paint('#2a3a3a', { rough: 0.4 }), [0, 0.65, 0]); add(p, new THREE.SphereGeometry(0.05, 12, 8), lamp('#fff2c8', 0.6), [0, 1.32, 0]); }
  // The lot: pale gravel where the fridge will grow; the car park's lines appear on it later (buildCarPark).
  const gravel = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.85 + noise(u, v, 5, 16) * 0.25; return [150 * s, 142 * s, 128 * s]; }), { repeat: [4, 4] });
  add(g, new THREE.PlaneGeometry(4.2, 4.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gravel, roughness: 0.95 }), [0, 0.006, -2.2], false);
  return g;
}

/** The car park: tarmac with white bays in front of the supermarket, two parked cars. `show(p)` paints it on. */
export function buildCarPark() {
  const g = new THREE.Group();
  const lines = tex(512, 256, (ctx, w, h) => { ctx.fillStyle = '#3e4046'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#f4f2ea'; for (let k = 0; k <= 8; k++) ctx.fillRect(k * (w / 8) - 3, 0, 6, h * 0.55); ctx.fillRect(0, h * 0.55, w, 5); });
  const lot = add(g, new THREE.PlaneGeometry(4.2, 1.1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: lines, roughness: 0.85 }), [0, 0.009, 0], false);
  const cars = [[-1.3, '#e8504a'], [0.85, '#3a7ad8']].map(([x, c]) => { const car = buildCar(c); car.position.set(x, 0, -0.1); car.rotation.y = Math.PI / 2; g.add(car); return car; });
  return Object.assign(g, { show(p) { g.visible = p > 0; lot.scale.setScalar(Math.max(0.001, p)); cars.forEach((c, k) => c.scale.setScalar(Math.max(0.001, Math.min(1, p * 2 - k * 0.5)))); } });
}

/** A small rounded car, facing +x. */
export function buildCar(colour = '#e8504a') {
  const g = new THREE.Group();
  add(g, new THREE.CapsuleGeometry(0.16, 0.5, 8, 20).rotateZ(Math.PI / 2).scale(1, 0.6, 1.0), paint(colour, { rough: 0.25, coat: 0.9 }), [0, 0.18, 0]);
  add(g, new THREE.CapsuleGeometry(0.13, 0.26, 8, 16).rotateZ(Math.PI / 2).scale(1, 0.75, 0.92), glass('#1a2630', 0.05), [-0.04, 0.3, 0]);
  for (const [x, z] of [[0.24, 0.15], [-0.24, 0.15], [0.24, -0.15], [-0.24, -0.15]]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20).rotateX(Math.PI / 2), matte('#1a1a1a', 0.8), [x, 0.07, z]);
  return g;
}

/* ----------------------------------------------------------------- items --- */

/** Milk that has gone off: green stink lines curling up from it. `waft(t, on)` animates them. */
export function buildStink() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#7ac84a', emissive: '#4a8a2a', emissiveIntensity: 0.6, transparent: true });
  const lines = [-1, 0, 1].map((k) => {
    const pts = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(Math.sin(i * 0.9 + k) * 0.018, i * 0.012, 0));
    const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.004, 6), m); l.position.x = k * 0.03; g.add(l); return l;
  });
  return Object.assign(g, { waft(t, on) { g.visible = on; lines.forEach((l, k) => { const p = (t * 0.8 + k * 0.33) % 1; l.position.y = p * 0.06; l.scale.setScalar(0.8 + p * 0.4); }); m.opacity = on ? 0.9 : 0; } });
}

/** A glass, and lumps of sour milk that plop into it. `pour(p)` drops them. */
export function buildGlass() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.035, 0.03, 0.11, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: '#e8f4f8', roughness: 0.05, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }), [0, 0.055, 0], false);
  add(g, new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#e8f4f8', roughness: 0.05, transparent: true, opacity: 0.4 }), [0, 0.002, 0], false);
  const lumps = Array.from({ length: 5 }, (_, k) => { const l = add(g, new THREE.SphereGeometry(0.014 + (k % 2) * 0.004, 10, 8), matte('#f2f0d8', 0.6), [((k % 3) - 1) * 0.012, 0, 0]); l.scale.set(1.2, 0.8, 1); return l; });
  return Object.assign(g, { pour(p, from) { lumps.forEach((l, k) => { const q = Math.max(0, Math.min(1, p * 1.8 - k * 0.18)); l.visible = q > 0; const land = 0.015 + Math.floor(k / 2) * 0.016; l.position.y = land + (from - land) * (1 - q) ** 2 * (q < 1 ? 1 : 0); }); } });
}

/** An ice-cream cone; `melt(p)` slumps the scoop and drips it down the cone onto the hand. */
export function buildIceCream() {
  const g = new THREE.Group();
  const cone = tex(128, 128, (ctx, w, h) => { ctx.fillStyle = '#d8a056'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#b07a36'; ctx.lineWidth = 4; for (let k = -8; k < 16; k++) { ctx.beginPath(); ctx.moveTo(k * 16, 0); ctx.lineTo(k * 16 + h, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k * 16 + h, 0); ctx.lineTo(k * 16, h); ctx.stroke(); } });
  add(g, new THREE.ConeGeometry(0.03, 0.1, 18).rotateX(Math.PI), new THREE.MeshStandardMaterial({ map: cone, roughness: 0.8 }), [0, 0.05, 0]);
  const scoop = add(g, new THREE.SphereGeometry(0.035, 18, 12), matte('#ffb8c8', 0.5), [0, 0.11, 0]);
  const drips = [0, 1, 2].map((k) => add(g, new THREE.CapsuleGeometry(0.006, 0.03, 4, 8), matte('#ffb8c8', 0.5), [Math.cos(k * 2.1) * 0.026, 0.08, Math.sin(k * 2.1) * 0.026]));
  return Object.assign(g, { melt(p) { scoop.scale.set(1 + 0.25 * p, 1 - 0.5 * p, 1 + 0.25 * p); scoop.position.y = 0.11 - 0.015 * p; drips.forEach((d, k) => { const q = Math.max(0, Math.min(1, p * 1.5 - k * 0.2)); d.visible = q > 0; d.scale.set(1, 0.3 + q * 1.2, 1); d.position.y = 0.09 - q * 0.05; }); } });
}

/** A wedge of cheese. */
export function buildCheese() {
  const g = new THREE.Group();
  const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0.09, 0); s.lineTo(0, 0.06); s.lineTo(0, 0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2 });
  add(g, geo.rotateX(-Math.PI / 2).translate(-0.03, 0, 0.02), matte('#f6c83a', 0.5), [0, 0, 0]);
  for (const [x, z] of [[0.0, -0.005], [0.02, -0.02]]) add(g, new THREE.SphereGeometry(0.006, 8, 6), matte('#d8a82a', 0.6), [x, 0.041, z]);
  return g;
}

/** A bag of ice from the shop: a clear bag of cubes, ICE on it. */
export function buildIceBag() {
  const g = new THREE.Group();
  const bag = add(g, new THREE.CapsuleGeometry(0.07, 0.1, 6, 16), new THREE.MeshPhysicalMaterial({ color: '#d8eef8', roughness: 0.15, transparent: true, opacity: 0.6, clearcoat: 1 }), [0, 0.11, 0], false);
  bag.scale.set(1.1, 1, 0.7);
  for (let k = 0; k < 9; k++) add(g, new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshPhysicalMaterial({ color: '#eaf6fc', roughness: 0.1, transmission: 0.3 }), [((k % 3) - 1) * 0.035, 0.05 + Math.floor(k / 3) * 0.035, 0], false);
  const w = decal('ICE', 0.1, 0.05, { colour: '#2a7ad8', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); w.position.set(0, 0.13, 0.052); g.add(w);
  return g;
}

/* ----------------------------------------------------------------- build --- */

/**
 * The fridge as it is built. Its local origin is the middle of its floor; its front is +z. Methods, each 0..1:
 *   box(p) the cardboard box pops in; milk(on) the milk inside; ice(p) cubes fill it; melt(p) they shrink, water rises,
 *   the cheese floats; wool(p) the woolly jacket; cabinet(p) a white cabinet; pipes(p, t) the cold pipes inside, the
 *   liquid flowing; pump(p, t) the pump and hot coils behind, heat rising; fridge(p) it all becomes the finished
 *   fridge; door(a) its door, in radians; wheels(p), battery(p), eye(p, t) the follow-me kit; till(p) and
 *   shelves(p) the supermarket inside; roll(d) turns the wheels.
 */
export function buildFridge() {
  const g = new THREE.Group();
  const card = once('fcard', () => tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.9 + noise(u, v, 4, 8) * 0.15 + Math.sin(v * 140) * 0.015; return [206 * s, 158 * s, 100 * s]; })));
  const cardMat = new THREE.MeshStandardMaterial({ map: card, roughness: 0.9, side: THREE.DoubleSide });
  const BH = 0.5;
  // The box: four walls and a floor, flaps open at the top.
  const box = group(g);
  add(box, new THREE.BoxGeometry(FW, 0.01, FD), cardMat, [0, 0.005, 0]);
  for (const s of [-1, 1]) {
    add(box, new THREE.PlaneGeometry(FW, BH), cardMat, [0, BH / 2, s * FD / 2]);
    add(box, new THREE.PlaneGeometry(FD, BH).rotateY(Math.PI / 2), cardMat, [s * FW / 2, BH / 2, 0]);
    // The flaps folded back outwards, so the box is open and you can see in.
    const f = add(box, new THREE.PlaneGeometry(FW, 0.16).translate(0, 0.08, 0), cardMat, [0, BH, s * FD / 2]); f.rotation.x = s * 1.25;
  }
  add(box, new THREE.BoxGeometry(0.1, 0.03, 0.004), matte('#c8a070', 0.9), [0, BH * 0.62, FD / 2 + 0.003]);
  const milk = buildItem('milk'); milk.position.set(-0.08, 0.01, 0.0); milk.scale.setScalar(1.3); g.add(milk);
  // Ice: cubes, as instances, filling the box to a level; water that rises as they melt; the cheese.
  const N = 150, rand = rng(5), cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshPhysicalMaterial({ color: '#eaf6fc', roughness: 0.08, transmission: 0.4, thickness: 0.05, clearcoat: 1 }), N);
  const seeds = Array.from({ length: N }, (_, i) => [(rand() - 0.5) * (FW - 0.07), 0.03 + (i / N) * (BH - 0.08) + rand() * 0.02, (rand() - 0.5) * (FD - 0.07), rand() * 3, rand() * 3]);
  cubes.castShadow = true; g.add(cubes);
  const water = add(g, new THREE.BoxGeometry(FW - 0.01, 1, FD - 0.01), new THREE.MeshPhysicalMaterial({ color: '#5ab0e0', roughness: 0.05, transparent: true, opacity: 0.75, clearcoat: 1 }), [0, 0, 0], false);
  const cheese = buildCheese(); cheese.scale.setScalar(2.2); g.add(cheese);
  // The wool jacket: a fluffy cream shell round the box and over its top.
  const woolGeo = new THREE.BoxGeometry(FW + 0.1, BH + 0.1, FD + 0.1, 24, 24, 24);
  { const p = woolGeo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = noise(v.x * 6 + 0.5, v.y * 6 + v.z * 3 + 0.5, 3, 4); v.multiplyScalar(1 + (n - 0.5) * 0.12); p.setXYZ(i, v.x, v.y, v.z); } woolGeo.computeVertexNormals(); }
  const wool = add(g, woolGeo, new THREE.MeshPhysicalMaterial({ color: '#f4ecdc', roughness: 1, sheen: 1, sheenColor: new THREE.Color('#ffffff'), normalMap: once('woolN', () => normalMap(256, (u, v) => noise(u, v, 5, 24), 3)), normalScale: new THREE.Vector2(0.8, 0.8) }), [0, (BH + 0.1) / 2 - 0.02, 0]);
  // The cabinet: white, rounded edges, open at the front; the door on hinges at its right.
  const white = paint('#f4f2ec', { rough: 0.4, coat: 0.25, grime: 0.05 });
  const cab = group(g);
  const T = 0.03;
  add(cab, new THREE.BoxGeometry(FW, T, FD), white, [0, T / 2, 0]);
  add(cab, new THREE.BoxGeometry(FW, T, FD), white, [0, FH - T / 2, 0]);
  for (const s of [-1, 1]) add(cab, new THREE.BoxGeometry(T, FH, FD), white, [s * (FW / 2 - T / 2), FH / 2, 0]);
  add(cab, new THREE.BoxGeometry(FW, FH, T), white, [0, FH / 2, -FD / 2 + T / 2]);
  add(cab, new THREE.BoxGeometry(FW - 2 * T, FH - 2 * T, 0.002), matte('#bfe8d8', 0.6), [0, FH / 2, -FD / 2 + T + 0.002], false);
  const glassShelves = [0.3, 0.55].map((y) => add(cab, new THREE.BoxGeometry(FW - 2 * T, 0.008, FD - 0.06), new THREE.MeshPhysicalMaterial({ color: '#e8f4f8', roughness: 0.05, transparent: true, opacity: 0.5 }), [0, y, 0], false));
  // Inside, a mint back wall and a tiled floor, so the inside reads at any size.
  add(cab, new THREE.BoxGeometry(FW - 2 * T, 0.002, FD - 2 * T), matte('#e4ece8', 0.5), [0, T + 0.001, 0], false);
  const inLight = new THREE.PointLight('#e8f6ff', 0, 0.8, 1.5); inLight.position.set(0, FH - 0.08, 0); cab.add(inLight);
  for (const x of [-0.16, 0.16]) for (const z of [-0.14, 0.14]) add(cab, new THREE.CylinderGeometry(0.02, 0.025, 0.03, 12), plastic('#2a2a2a', 0.5), [x, -0.015, z]);
  // The door: hinged on the right, a long handle on the left; a seal round it.
  const hinge = group(g, [FW / 2, 0, FD / 2]);
  const door = group(hinge, [-FW / 2, 0, 0.015]);
  add(door, new THREE.BoxGeometry(FW, FH, 0.03), white, [0, FH / 2, 0]);
  add(door, new THREE.BoxGeometry(0.02, FH * 0.5, 0.03), metal('#c8ccd2', 0.2), [-FW / 2 + 0.05, FH * 0.6, 0.03]);
  add(door, new THREE.BoxGeometry(FW - 0.04, FH - 0.04, 0.004), matte('#d8dce0', 0.6), [0, FH / 2, -0.016], false);
  for (const y of [0.25, 0.5]) add(door, new THREE.BoxGeometry(FW - 0.08, 0.05, 0.05), new THREE.MeshPhysicalMaterial({ color: '#e8f4f8', roughness: 0.1, transparent: true, opacity: 0.6 }), [0, y, -0.04], false);
  // Cold pipes inside: a copper coil up the back wall, with blue liquid pulses running through it.
  const pipes = group(g);
  const coil = [];
  for (let k = 0; k < 7; k++) { const y = 0.1 + k * 0.095; coil.push(new THREE.Vector3(k % 2 ? 0.17 : -0.17, y, -FD / 2 + T + 0.025)); coil.push(new THREE.Vector3(k % 2 ? -0.17 : 0.17, y, -FD / 2 + T + 0.025)); }
  const coilCurve = new THREE.CatmullRomCurve3(coil, false, 'catmullrom', 0.05);
  add(pipes, new THREE.TubeGeometry(coilCurve, 200, 0.012, 8), metal('#c87a4a', 0.3), [0, 0, 0]);
  const pulses = Array.from({ length: 14 }, () => add(pipes, new THREE.SphereGeometry(0.017, 10, 8), new THREE.MeshStandardMaterial({ color: '#7ad8ff', emissive: '#3ab8ff', emissiveIntensity: 2.2 }), [0, 0, 0], false));
  // Behind: the pump (a black dome) and the hot coils (a black grille), and the heat rising off them.
  const back = group(g, [0, 0, -FD / 2 - 0.035]);
  add(back, new THREE.SphereGeometry(0.07, 18, 12, 0, TAU, 0, Math.PI / 2).scale(1.2, 1, 0.8), matte('#1e1e22', 0.5), [0.1, 0.03, -0.03]);
  add(back, new THREE.BoxGeometry(0.1, 0.03, 0.08), metal('#4a4c52', 0.4), [0.1, 0.015, -0.03]);
  const grid = once('grille', () => tex(128, 128, (ctx, w, h) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fff'; for (let k = 0; k < 10; k++) { ctx.fillRect(0, k * 13, w, 4); } for (let k = 0; k < 6; k++) ctx.fillRect(k * 24, 0, 3, h); }, { data: true }));
  const grille = add(back, new THREE.PlaneGeometry(FW - 0.08, FH - 0.2), new THREE.MeshStandardMaterial({ color: '#2a2a2e', metalness: 0.6, roughness: 0.4, alphaMap: grid, alphaTest: 0.5, side: THREE.DoubleSide }), [0, FH / 2 + 0.05, 0.005], false);
  const glow = add(back, new THREE.PlaneGeometry(FW - 0.08, FH - 0.2), new THREE.MeshBasicMaterial({ color: '#ff6a2a', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), [0, FH / 2 + 0.05, 0.0], false);
  const waves = [0, 1, 2].map((k) => { const pts = Array.from({ length: 14 }, (_, i) => new THREE.Vector3(Math.sin(i * 0.8 + k * 2) * 0.03, i * 0.02, 0)); return add(back, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.008, 6), new THREE.MeshStandardMaterial({ color: '#ff8a4a', emissive: '#ff5a1a', emissiveIntensity: 1.6, transparent: true }), [(k - 1) * 0.12, FH - 0.1, -0.06], false); });
  // The follow-me kit: four wheels, a battery pack on the side with green bars, a camera eye on top.
  const wheels = [];
  for (const [x, z] of [[-0.17, -0.14], [0.17, -0.14], [-0.17, 0.14], [0.17, 0.14]]) { const w = group(g, [x, 0.0, z]); add(w, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 22).rotateZ(Math.PI / 2), matte('#1a1a1a', 0.7)); add(w, new THREE.CylinderGeometry(0.03, 0.03, 0.042, 14).rotateZ(Math.PI / 2), metal('#d8b04a', 0.3)); wheels.push(w); }
  const batt = group(g, [-FW / 2 - 0.035, 0.25, 0]);
  add(batt, new THREE.BoxGeometry(0.06, 0.16, 0.24), plastic('#2a2e36', 0.4), [0, 0, 0]);
  const bars = [0, 1, 2, 3].map((k) => add(batt, new THREE.BoxGeometry(0.004, 0.025, 0.04), new THREE.MeshStandardMaterial({ color: '#4ae86a', emissive: '#3ad85a', emissiveIntensity: 1.5 }), [-0.032, -0.045 + k * 0.03, 0], false));
  const eye = group(g, [0, FH, 0.1]);
  add(eye, new THREE.CylinderGeometry(0.008, 0.008, 0.08, 8), metal('#c8ccd2', 0.3), [0, 0.04, 0]);
  add(eye, new THREE.BoxGeometry(0.07, 0.045, 0.05), plastic('#2a2e36', 0.4), [0, 0.1, 0]);
  add(eye, new THREE.CylinderGeometry(0.016, 0.016, 0.02, 16).rotateX(Math.PI / 2), glass('#0a1a2a', 0.02), [0, 0.1, 0.03]);
  const led = add(eye, new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshStandardMaterial({ color: '#ff3a3a', emissive: '#ff2a2a', emissiveIntensity: 2 }), [0.025, 0.115, 0.026], false);
  // The supermarket inside: a shelf unit down each side, a till by the door, a sign over the door.
  const inside = group(g);
  // shelves() runs from z -2.6 to -0.6 at full size; at 0.16 that is -0.42..-0.1, moved to sit -0.18..0.14 inside.
  const racks = group(inside), tillG = group(inside);
  for (const s of [-1, 1]) { const sh = shelves(0); sh.position.set(s * 0.1, T, 0.24); sh.scale.setScalar(0.16); racks.add(sh); }
  const till = buildTill(); till.position.set(-0.1, T, 0.1); till.scale.setScalar(0.2); till.rotation.y = Math.PI; tillG.add(till);
  // Over the doorway, the supermarket's name on a blue board standing on the roof.
  const sign = group(g, [0, FH, FD / 2 - 0.02]);
  add(sign, new THREE.BoxGeometry(FW * 0.86, 0.1, 0.01), paint('#2a7ad8', { rough: 0.3 }), [0, 0.06, 0]);
  const word = decal('SUPER FRIDGE', FW * 0.8, 0.07, { colour: '#ffffff', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); word.position.set(0, 0.06, 0.006); sign.add(word);
  shadowAll(g);
  [water, glow, ...waves, ...pulses, led, ...bars].forEach((o) => { o.castShadow = false; });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), pv = new THREE.Vector3();
  const pop = (p) => (p <= 0 ? 0 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
  const show = (o, p) => { o.visible = p > 0; o.scale.setScalar(Math.max(0.0001, pop(p))); };
  const api = {
    box(p) { show(box, p); },
    milk(on) { milk.visible = on; },
    ice(p, melt = 0) {
      const n = Math.round(N * Math.min(1, p)); cubes.count = n; cubes.visible = n > 0;
      seeds.forEach(([x, y, z, rx, ry], i) => { const s = Math.max(0.0001, 1 - melt * (0.7 + (i % 5) * 0.06)); const sink = melt * y * 0.6; m4.compose(pv.set(x, y - sink, z), q.setFromEuler(e.set(rx, ry, 0)), sc.set(s, s, s)); cubes.setMatrixAt(i, m4); });
      cubes.instanceMatrix.needsUpdate = true;
      const level = 0.02 + melt * (BH * 0.62); water.visible = melt > 0.02; water.scale.y = level; water.position.y = level / 2 + 0.005;
      cheese.visible = melt > 0.25;
      return level;
    },
    float(t, level) { cheese.position.set(0.06 + Math.sin(t * 1.3) * 0.03, level - 0.01 + Math.sin(t * 2.4) * 0.006, 0.04); cheese.rotation.set(Math.sin(t * 2) * 0.12, t * 0.6, Math.sin(t * 1.7) * 0.1); },
    wool(p) { show(wool, p); },
    cabinet(p) { show(cab, p); },
    door(a) { hinge.rotation.y = a; inLight.intensity = Math.min(1, a) * 0.6; },
    doorOn(p) { show(hinge, p); },
    pipes(p, t) { show(pipes, p); pulses.forEach((s, k) => { const u = ((t * 0.18 + k / pulses.length) % 1); s.position.copy(coilCurve.getPointAt(u)); s.visible = p > 0.5; }); },
    pump(p, t, heat = 1) { show(back, p); glow.material.opacity = 0.35 * heat * (0.7 + 0.3 * Math.sin(t * 6)); waves.forEach((w, k) => { const u = (t * 0.7 + k / 3) % 1; w.position.y = FH - 0.15 + u * 0.18; w.material.opacity = heat * (1 - u); w.visible = heat > 0; }); },
    wheels(p) { wheels.forEach((w, k) => show(w, Math.max(0, Math.min(1, p * 1.6 - k * 0.15)))); },
    lift(p) { const y = 0.06 * Math.min(1, p * 1.6); [box, cab, hinge, back, pipes, milk, racks, tillG].forEach((o) => { o.position.y = y; }); sign.position.y = FH + y; batt.position.y = 0.25 + y; eye.position.y = FH + y; back.position.y = y; },
    battery(p, t) { show(batt, p); bars.forEach((b, k) => { b.visible = p > 0.5 && k <= Math.floor((t * 2) % 5); }); },
    eye(p, t) { show(eye, p); eye.rotation.y = Math.sin(t * 1.5) * 0.5; led.visible = Math.sin(t * 8) > 0; },
    shelves(p) { show(racks, p); },
    glassShelves(on) { glassShelves.forEach((g2) => { g2.visible = on; }); },
    till(p) { show(tillG, p); },
    sign(p) { show(sign, p); },
    roll(d) { wheels.forEach((w) => { w.rotation.x = d / 0.06; }); },
    FH, BH,
  };
  return Object.assign(g, api);
}

/** A burst of little stars, for each new part. `burst(p)` throws them out and fades them. */
export function buildSparkle(n = 16) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.02), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p, r = 0.3) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(r * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}

export { buildItem, buildTrolley, buildTill };
