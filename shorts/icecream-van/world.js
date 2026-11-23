/*
 * The places and the build of "Bodge builds an ice cream van" (Watch It Change). Bright and sunny, as the reference's
 * world is clean and readable: a pastel street of terraced houses with an ice cream shop, a pavement, a road.
 *
 * The build gains parts as the script asks, each one assembled on screen as the reference assembles its umbrella:
 * a little freezer round the cone (buildCooler); straps that make it a backpack; then the van (buildVan) grows round
 * it: a deck on four wheels with a tow handle, a motor, battery and cable, a seat and tiller, four posts and a roof,
 * walls with a windscreen, a serving hatch sawn out of the side, a speaker on the roof, and the paint, sign and big
 * cone that make it an ice cream van. Every setter takes p, 0 (not there) to 1 (fitted). No brands anywhere.
 *
 * Units: Bodge is about 0.62 tall, a child 0.5. The street runs along x; houses face +z; the pavement is at z 0.15,
 * the road at z 1.3.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, once, paint, pixels, plastic, rubber, tex } from './real.js';
import { clamp, rng } from './common3d.js';

export const PAVE = 0.15, ROAD = 1.3;
const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
/** A part that grows into place: scale from nothing with a little overshoot. */
const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
const show = (o, p) => { o.visible = p > 0.001; o.scale.setScalar(springIn(clamp(p))); };

function plaster(colour) {
  const c = new THREE.Color(colour);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.95 + (noise(u, v, 5, 4) - 0.5) * 0.1; return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s]; }));
}
function bricks(colour) {
  const c = new THREE.Color(colour), rand = rng(5);
  const shade = Array.from({ length: 400 }, () => 0.86 + rand() * 0.2);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const row = Math.floor(v * 16), off = row % 2 ? 0.5 : 0, col = Math.floor(u * 8 + off);
    const fu = (u * 8 + off) % 1, fv = (v * 16) % 1;
    if (fu < 0.06 || fv < 0.1) return [222, 214, 200];
    const s = shade[(row * 9 + col) % 400] * (0.96 + noise(u, v, 4, 8) * 0.08);
    return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s];
  }), { repeat: [2, 2] });
}

/* ---------------------------------------------------------------- street --- */

/** A terraced house: a brick or pastel front, white windows, a coloured door, a roof. Front at z 0, `w` wide. */
function house(parent, x, w, colour, door, seed, brick) {
  const g = group(parent, [x, 0, 0]);
  const rand = rng(seed);
  add(g, new THREE.BoxGeometry(w, 1.6, 0.8), new THREE.MeshStandardMaterial({ map: brick ? bricks(colour) : plaster(colour), roughness: 0.85 }), [0, 0.8, -0.4]);
  add(g, new THREE.BoxGeometry(w + 0.04, 0.06, 0.86), matte('#f4f2ec', 0.6), [0, 1.62, -0.4]);
  add(g, new THREE.CylinderGeometry(0.01, 0.6, 0.36, 4, 1).rotateY(Math.PI / 4).scale(w / 0.85, 1, 1.0), matte(rand() > 0.5 ? '#5a6470' : '#8a5a4a', 0.8), [0, 1.83, -0.4]);
  for (const y of [0.45, 1.15]) for (const sx of [-1, 1]) {
    if (y < 1 && sx > 0) continue;
    const wx = sx * w * 0.22;
    add(g, new THREE.BoxGeometry(0.26, 0.32, 0.02), matte('#ffffff', 0.4), [wx, y, 0.005]);
    add(g, new THREE.BoxGeometry(0.22, 0.28, 0.02), glass('#2a3a4a', 0.05), [wx, y, 0.012]);
    add(g, new THREE.BoxGeometry(0.012, 0.28, 0.025), matte('#ffffff', 0.4), [wx, y, 0.018]);
    add(g, new THREE.BoxGeometry(0.28, 0.03, 0.06), matte('#ffffff', 0.4), [wx, y - 0.17, 0.02]);
    // A window box of flowers on some of the upstairs windows.
    if (y > 1 && rand() > 0.5) for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.025, 8, 6), matte(['#e8504a', '#ffd23a', '#ff8ab0'][k % 3], 0.7), [wx - 0.1 + k * 0.05, y - 0.15, 0.05]);
  }
  add(g, new THREE.BoxGeometry(0.22, 0.42, 0.03), paint(door, { rough: 0.35, coat: 0.6 }), [w * 0.22, 0.21, 0.01]);
  add(g, new THREE.SphereGeometry(0.012, 8, 6), metal('#d8b04a', 0.3), [w * 0.22 - 0.07, 0.21, 0.03]);
  add(g, new THREE.BoxGeometry(0.3, 0.04, 0.12), matte('#d8d4cc', 0.8), [w * 0.22, 0.02, 0.06]);
  // A low front wall with a hedge behind it.
  add(g, new THREE.BoxGeometry(w * 0.55, 0.12, 0.06), matte('#d8d0c4', 0.85), [-w * 0.2, 0.06, 0.12]);
  for (let k = 0; k < 4; k++) add(g, new THREE.IcosahedronGeometry(0.075, 1), matte(['#4a903a', '#5aa04a'][k % 2], 0.85), [-w * 0.4 + k * 0.13, 0.17, 0.08]);
  return g;
}

/** The street: road, pavement, kerb, a long row of houses with the ice cream shop, trees, lamp posts, a bench, a bin. */
export function buildStreet() {
  const g = group(null);
  const grass = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const n = noise(u, v, 5, 8); return [96 * (0.85 + n * 0.3), 168 * (0.9 + n * 0.2), 72 * (0.85 + n * 0.3)]; }), { repeat: [14, 14] });
  add(g, new THREE.CircleGeometry(50, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }), [0, -0.004, 0], false);
  const tarmac = new THREE.MeshStandardMaterial({ map: tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.9 + noise(u, v, 6, 16) * 0.16; return [74 * s, 76 * s, 82 * s]; }), { repeat: [24, 2] }), roughness: 0.9 });
  add(g, new THREE.PlaneGeometry(40, 1.6).rotateX(-Math.PI / 2), tarmac, [0, 0.001, ROAD], false);
  for (let k = 0; k < 40; k++) add(g, new THREE.PlaneGeometry(0.35, 0.04).rotateX(-Math.PI / 2), matte('#f4f2ea', 0.6), [-19.5 + k, 0.003, ROAD], false);
  // Double yellow lines along the near kerb, as on a British street.
  for (const dz of [0.04, 0.08]) add(g, new THREE.PlaneGeometry(40, 0.018).rotateX(-Math.PI / 2), matte('#f2c21a', 0.6), [0, 0.003, ROAD - 0.72 + dz], false);
  const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 4) % 1 < 0.03 || (v * 4) % 1 < 0.03; const s = e ? 0.78 : 0.94 + noise(u, v, 3, 8) * 0.08; return [214 * s, 210 * s, 200 * s]; }), { repeat: [26, 1.2] });
  add(g, new THREE.PlaneGeometry(40, 0.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.85 }), [0, 0.02, PAVE], false);
  add(g, new THREE.BoxGeometry(40, 0.04, 0.06), matte('#c8c4bc', 0.8), [0, 0.02, 0.6]);
  // The far side of the road: a kerb, a wide pavement, a low wall and a hedge, so the wide shots (which look across
  // the road at the houses) have a street in the foreground, not a bare lawn.
  add(g, new THREE.BoxGeometry(40, 0.04, 0.06), matte('#c8c4bc', 0.8), [0, 0.02, ROAD + 0.8]);
  const farSlabs = slabs.clone(); farSlabs.repeat.set(26, 2); farSlabs.needsUpdate = true;
  add(g, new THREE.PlaneGeometry(40, 2.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: farSlabs, roughness: 0.85 }), [0, 0.02, ROAD + 1.93], false);
  add(g, new THREE.BoxGeometry(40, 0.14, 0.08), matte('#d8d0c4', 0.85), [0, 0.07, ROAD + 3.05]);
  for (let k = 0; k < 60; k++) add(g, new THREE.IcosahedronGeometry(0.16, 1), matte(['#4a903a', '#5aa04a', '#3f8a34'][k % 3], 0.85), [-20 + k * 0.68, 0.2, ROAD + 3.2]);
  const row = group(g, [0, 0, -0.3]);
  const colours = [['#c86a4a', '#2a6aa8', 1], ['#bfe2f2', '#c83a3a', 0], ['#f8e2a8', '#2a8a5a', 0], ['#b8644a', '#e8a02a', 1], ['#d8c8f0', '#7a3ab0', 0], ['#c8ecd2', '#c83a3a', 0], ['#a85a44', '#2a4a8a', 1], ['#ffd8b8', '#2a8a5a', 0]];
  const xs = [-8.6, -7.58, -6.56, -5.54, -4.52, -1.38, -0.36, 0.66, 1.68, 2.7, 3.72, 4.74, 5.76, 6.78, 7.8];
  xs.forEach((x, k) => house(row, x, 1.0, colours[k % 8][0], colours[k % 8][1], k + 2, colours[k % 8][2]));
  // The ice cream shop where the story starts: striped awning, a window of tubs, a sign with a cone on it.
  const shop = group(g, [-2.95, 0, -0.3]);
  add(shop, new THREE.BoxGeometry(2.0, 1.6, 0.8), new THREE.MeshStandardMaterial({ map: plaster('#fff4f8'), roughness: 0.85 }), [0, 0.8, -0.4]);
  add(shop, new THREE.CylinderGeometry(0.01, 0.6, 0.36, 4, 1).rotateY(Math.PI / 4).scale(2.0 / 0.85, 1, 1.0), matte('#5a6470', 0.8), [0, 1.83, -0.4]);
  const stripes = tex(512, 64, (ctx, w, h) => { for (let k = 0; k < 18; k++) { ctx.fillStyle = k % 2 ? '#ffffff' : '#ff7aa2'; ctx.fillRect((k * w) / 18, 0, w / 18 + 1, h); } });
  const aw = add(shop, new THREE.PlaneGeometry(1.9, 0.32), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.8, side: THREE.DoubleSide }), [0, 0.86, 0.13]);
  aw.rotation.x = -0.9;
  add(shop, new THREE.BoxGeometry(1.0, 0.42, 0.02), glass('#2a3a4a', 0.05), [-0.35, 0.4, 0.01]);
  for (let k = 0; k < 6; k++) add(shop, new THREE.CylinderGeometry(0.045, 0.04, 0.05, 16), matte(['#ff9ab8', '#fff2c8', '#8a5a3a', '#9ae0b0', '#c8a0f0', '#ffd23a'][k], 0.5), [-0.75 + k * 0.16, 0.24, 0.03]);
  add(shop, new THREE.BoxGeometry(0.26, 0.52, 0.03), paint('#ff7aa2', { rough: 0.4 }), [0.6, 0.26, 0.01]);
  add(shop, new THREE.BoxGeometry(1.4, 0.2, 0.03), paint('#2a4a7a', { rough: 0.4 }), [0, 1.1, 0.01]);
  const sign = decal('ICE CREAM', 1.2, 0.16, { colour: '#ffffff', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); sign.position.set(0, 1.1, 0.03); shop.add(sign);
  // A tall cone on a pole outside the shop.
  const pole = group(shop, [0.85, 0, 0.35]);
  add(pole, new THREE.CylinderGeometry(0.015, 0.015, 0.7, 8), metal('#c8ccd4', 0.3), [0, 0.35, 0]);
  const big = buildIceCream(); big.scale.setScalar(3.2); big.position.y = 0.66; pole.add(big);
  // Trees, lamp posts, a bench and a bin along the pavement.
  const rand = rng(11);
  for (let k = 0; k < 10; k++) {
    const x = -8 + k * 2.1;
    // None where the shop is, nor where the van builds and Bodge steps out (x 0 to 1.3): they hid him.
    if (Math.abs(x + 2.9) < 1.3 || Math.abs(x - 0.6) < 1.0) continue;
    const t = group(g, [x, 0, 0.5]);
    add(t, new THREE.CylinderGeometry(0.035, 0.05, 0.9, 10), matte('#6a4a32', 0.9), [0, 0.45, 0]);
    for (let j = 0; j < 6; j++) add(t, new THREE.IcosahedronGeometry(0.22 + rand() * 0.1, 1), matte(['#5aa04a', '#6ab45a', '#4a903a'][j % 3], 0.85), [(rand() - 0.5) * 0.4, 1.0 + rand() * 0.35, (rand() - 0.5) * 0.4]);
  }
  for (const lx of [-5, 2.5, 5.2]) { const p = group(g, [lx, 0, 0.55]); add(p, new THREE.CylinderGeometry(0.018, 0.025, 1.3, 10), paint('#2a3a3a', { rough: 0.4 }), [0, 0.65, 0]); add(p, new THREE.SphereGeometry(0.05, 12, 8), lamp('#fff2c8', 0.4), [0, 1.32, 0]); }
  const bench = group(g, [-4.1, 0, 0.42]);
  add(bench, new THREE.BoxGeometry(0.5, 0.025, 0.14), matte('#8a5a3a', 0.7), [0, 0.17, 0]);
  add(bench, new THREE.BoxGeometry(0.5, 0.12, 0.02), matte('#8a5a3a', 0.7), [0, 0.26, -0.07]);
  for (const sx of [-1, 1]) add(bench, new THREE.BoxGeometry(0.03, 0.17, 0.14), metal('#2a2a2a', 0.5), [sx * 0.22, 0.085, 0]);
  const bin = group(g, [-6.2, 0, 0.5]);
  add(bin, new THREE.CylinderGeometry(0.07, 0.06, 0.24, 16), paint('#2a5a3a', { rough: 0.4 }), [0, 0.12, 0]);
  // Two parked cars down the road, for depth.
  for (const [x, c] of [[-6.5, '#3a7ad8'], [6.2, '#e8504a']]) { const car = buildCar(c); car.position.set(x, 0, ROAD - 0.4); g.add(car); }
  return g;
}

/** A small rounded car, facing +x. */
function buildCar(colour) {
  const g = new THREE.Group();
  add(g, new THREE.CapsuleGeometry(0.16, 0.5, 8, 20).rotateZ(Math.PI / 2).scale(1, 0.6, 1.0), paint(colour, { rough: 0.25, coat: 0.9 }), [0, 0.18, 0]);
  add(g, new THREE.CapsuleGeometry(0.13, 0.26, 8, 16).rotateZ(Math.PI / 2).scale(1, 0.75, 0.92), glass('#1a2630', 0.05), [-0.04, 0.3, 0]);
  for (const [x, z] of [[0.24, 0.15], [-0.24, 0.15], [0.24, -0.15], [-0.24, -0.15]]) add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.05, 20).rotateX(Math.PI / 2), rubber(), [x, 0.07, z]);
  return g;
}

/* ----------------------------------------------------------------- items --- */

/** An ice-cream cone; `melt(p)` slumps the scoop and drips it down the cone. Tip of the cone at y 0. */
export function buildIceCream(flavour = '#ffb8c8') {
  const g = new THREE.Group();
  const cone = tex(128, 128, (ctx, w, h) => { ctx.fillStyle = '#d8a056'; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = '#b07a36'; ctx.lineWidth = 4; for (let k = -8; k < 16; k++) { ctx.beginPath(); ctx.moveTo(k * 16, 0); ctx.lineTo(k * 16 + h, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k * 16 + h, 0); ctx.lineTo(k * 16, h); ctx.stroke(); } });
  add(g, new THREE.ConeGeometry(0.03, 0.1, 18).rotateX(Math.PI), new THREE.MeshStandardMaterial({ map: cone, roughness: 0.8 }), [0, 0.05, 0]);
  const cream = matte(flavour, 0.45);
  const scoop = add(g, new THREE.SphereGeometry(0.035, 20, 14), cream, [0, 0.11, 0]);
  const flake = add(g, new THREE.BoxGeometry(0.008, 0.05, 0.008), matte('#6a3a1a', 0.7), [0.012, 0.14, 0]);
  flake.rotation.z = -0.4;
  const drips = [0, 1, 2, 3].map((k) => add(g, new THREE.CapsuleGeometry(0.006, 0.03, 4, 8), cream, [Math.cos(k * 1.6) * 0.027, 0.08, Math.sin(k * 1.6) * 0.027]));
  const puddle = add(g, new THREE.CircleGeometry(0.03, 20).rotateX(-Math.PI / 2), cream, [0, -0.002, 0], false);
  return Object.assign(g, {
    melt(p, onGround = false) {
      scoop.scale.set(1 + 0.3 * p, 1 - 0.55 * p, 1 + 0.3 * p); scoop.position.y = 0.11 - 0.017 * p;
      flake.position.y = 0.14 - 0.02 * p; flake.rotation.z = -0.4 - 0.6 * p;
      drips.forEach((d, k) => { const q = clamp(p * 1.6 - k * 0.18); d.visible = q > 0; d.scale.set(1, 0.3 + q * 1.4, 1); d.position.y = 0.09 - q * 0.055; });
      puddle.visible = onGround && p > 0.3; puddle.scale.setScalar(0.4 + p);
    },
  });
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

/** Drops of sweat that spring off a hot head. `drip(t, on)`. */
export function buildSweat() {
  const g = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color: '#bfe8ff', roughness: 0.05, transmission: 0.3, clearcoat: 1 });
  const drops = [-1, 1, -0.5, 0.6].map((sx, k) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), m); d.scale.set(1, 1.5, 1); d.userData = { sx, k }; g.add(d); return d; });
  return Object.assign(g, { drip(t, on) { g.visible = on; drops.forEach((d) => { const { sx, k } = d.userData; const p = (t * 1.6 + k * 0.27) % 1; d.position.set(sx * (0.15 + p * 0.08), 0.1 + p * 0.08 - p * p * 0.25, 0.05); d.visible = p < 0.85; }); } });
}

/** A pound coin, to be held up. */
export function buildCoin() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.005, 7).rotateX(Math.PI / 2), metal('#e8c24a', 0.25));
  return g;
}

/** A sun-hot shimmer above the van: a few wavy lines. `wave(t, on)`. */
export function buildHeat() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#ffb84a', emissive: '#ff8a2a', emissiveIntensity: 0.8, transparent: true, opacity: 0.8 });
  const lines = [-1, 0, 1].map((k) => { const pts = Array.from({ length: 12 }, (_, i) => new THREE.Vector3(Math.sin(i * 0.9 + k) * 0.02, i * 0.014, 0)); const l = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.005, 6), m); l.position.x = k * 0.07; g.add(l); return l; });
  return Object.assign(g, { wave(t, on) { g.visible = on; lines.forEach((l, k) => { const p = (t * 0.9 + k * 0.33) % 1; l.position.y = p * 0.08; l.scale.setScalar(0.8 + p * 0.4); }); } });
}

/* ------------------------------------------------------------- the build --- */

/**
 * The little freezer that goes round the cone: a white cool box, a sky-blue lid, a window at the front with the cone
 * inside, frost, a vent and a tiny compressor on the back. Bottom at y 0, about 0.16 wide.
 * `frost(p)`, `straps(p)` (the backpack straps), `cone` (inside, to melt or not), `hum(t, on)` (its little light).
 */
export function buildCooler() {
  const g = new THREE.Group();
  const white = plastic('#f6f8fa', 0.35), blue = plastic('#5ab8f0', 0.3);
  const W = 0.17, H = 0.19, D = 0.15;
  const shell = group(g);
  // Walls round a window at the front.
  add(shell, new THREE.BoxGeometry(W, 0.025, D), white, [0, 0.0125, 0]);
  add(shell, new THREE.BoxGeometry(0.02, H, D), white, [-W / 2 + 0.01, H / 2, 0]);
  add(shell, new THREE.BoxGeometry(0.02, H, D), white, [W / 2 - 0.01, H / 2, 0]);
  add(shell, new THREE.BoxGeometry(W, H, 0.02), white, [0, H / 2, -D / 2 + 0.01]);
  add(shell, new THREE.BoxGeometry(W, 0.04, 0.02), white, [0, 0.02, D / 2 - 0.01]);
  add(shell, new THREE.BoxGeometry(W, 0.03, 0.02), white, [0, H - 0.015, D / 2 - 0.01]);
  const pane = add(shell, new THREE.BoxGeometry(W - 0.04, H - 0.07, 0.006), new THREE.MeshPhysicalMaterial({ color: '#dff4ff', roughness: 0.05, transparent: true, opacity: 0.28, clearcoat: 1, depthWrite: false }), [0, H / 2 + 0.005, D / 2 - 0.006], false);
  pane.renderOrder = 2;
  const lid = add(g, new THREE.BoxGeometry(W + 0.012, 0.03, D + 0.012), blue, [0, H + 0.015, 0]);
  add(g, new THREE.TorusGeometry(0.03, 0.006, 6, 16, Math.PI), blue, [0, H + 0.03, 0]);
  // A vent, a tiny compressor and a green light on the back; a sticker of a snowflake on the front.
  for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(0.1, 0.006, 0.006), plastic('#9aa4ae', 0.4), [0, 0.06 + k * 0.022, -D / 2 - 0.003]);
  add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.05, 14).rotateZ(Math.PI / 2), metal('#5a6068', 0.35), [0, 0.04, -D / 2 - 0.03]);
  const led = add(g, new THREE.SphereGeometry(0.006, 8, 6), lamp('#5aff7a', 2), [W / 2 - 0.022, H - 0.02, D / 2 + 0.002], false);
  const flake = decal('❄', 0.04, 0.04, { colour: '#5ab8f0', font: '900 1600px "Noto Color Emoji", Arial, sans-serif', px: 256 }); flake.position.set(-W / 2 + 0.025, 0.04, D / 2 + 0.002); g.add(flake);
  // Frost round the inside edges.
  const frostM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, emissive: '#cfefff', emissiveIntensity: 0.25 });
  const frost = group(g);
  const rand = rng(3);
  for (let k = 0; k < 26; k++) add(frost, new THREE.IcosahedronGeometry(0.006 + rand() * 0.006, 0), frostM, [(rand() - 0.5) * (W - 0.03), 0.03 + rand() * (H - 0.05), (rand() > 0.5 ? 1 : -1) * (D / 2 - 0.022)], false);
  const cone = buildIceCream(); cone.position.set(0, 0.03, 0.005); cone.scale.setScalar(1.05); g.add(cone);
  // Backpack straps on the back: two loops.
  const straps = group(g);
  const strapM = matte('#2a2a32', 0.7);
  for (const sx of [-1, 1]) add(straps, new THREE.TorusGeometry(0.075, 0.009, 6, 24, Math.PI * 1.1).rotateZ(-Math.PI * 0.05).scale(0.55, 1, 1).rotateY(Math.PI / 2), strapM, [sx * 0.045, 0.11, -D / 2 - 0.004]);
  shadowAll(g);
  return Object.assign(g, {
    cone, size: { W, H, D },
    frost(p) { frost.visible = p > 0; frost.scale.setScalar(Math.max(0.01, p)); },
    straps(p) { show(straps, p); },
    hum(t, on) { led.visible = on; led.material.emissiveIntensity = 1.5 + Math.sin(t * 8) * 0.8; },
    lidOpen(a) { lid.rotation.x = -a; lid.position.set(0, H + 0.015 + Math.sin(a) * 0.07, -Math.sin(a) * 0.07); },
  });
}

/**
 * The van that grows round the cooler. Local frame: front at +x, the serving side at +z (towards the pavement),
 * ground at y 0. The cooler rides at COOLER on the deck; Bodge sits at SEAT.
 * Setters (p 0..1): wheels, handle, motor, seat, posts, roof, walls, saw (the cut going round the hatch), hatch (the
 * sawn panel falling out, the counter and awning going on), speaker, paint (the stripes, sign and big cone).
 * `roll(d)` turns the wheels for distance d travelled.
 */
export const DECK = 0.13, COOLER = new THREE.Vector3(-0.24, DECK + 0.02, 0), SEAT = new THREE.Vector3(0.14, DECK + 0.02, 0);
export function buildVan() {
  const g = new THREE.Group();
  // Walls tall enough that Bodge's hard hat stays under the roof, seated or at the hatch.
  const L = 0.92, B = 0.5, WALL = 0.68, TOP = DECK + 0.025 + WALL;
  const yellow = paint('#ffc21a', { rough: 0.35, coat: 0.5 }), cream = paint('#fbf6ee', { rough: 0.35, coat: 0.6 }), pink = paint('#ff7aa2', { rough: 0.35, coat: 0.6 });

  /* the deck, wheels and tow handle */
  const deck = group(g);
  add(deck, new THREE.BoxGeometry(L, 0.035, B), metal('#9aa2ac', 0.35), [0, DECK, 0]);
  for (const sz of [-1, 1]) add(deck, new THREE.BoxGeometry(L, 0.03, 0.03), yellow, [0, DECK - 0.03, sz * (B / 2 - 0.04)]);
  const wheels = [], hubs = [];
  for (const [x, z] of [[0.3, 1], [0.3, -1], [-0.3, 1], [-0.3, -1]]) {
    const w = group(g, [x, 0.075, z * (B / 2 + 0.015)]);
    add(w, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 28).rotateX(Math.PI / 2), rubber());
    const hub = add(w, new THREE.CylinderGeometry(0.04, 0.04, 0.054, 6).rotateX(Math.PI / 2), yellow);
    wheels.push(w); hubs.push(hub);
  }
  const handle = group(g, [L / 2, DECK, 0]);
  add(handle, new THREE.CylinderGeometry(0.01, 0.01, 0.42, 10).rotateZ(Math.PI / 2), yellow, [0.21, 0, 0]);
  add(handle, new THREE.CylinderGeometry(0.012, 0.012, 0.14, 10).rotateX(Math.PI / 2), rubber('#222222'), [0.42, 0, 0]);

  /* the motor, battery and cable, under the back */
  const motor = group(g, [-0.18, 0, 0]);
  add(motor, new THREE.CylinderGeometry(0.035, 0.035, 0.09, 18).rotateX(Math.PI / 2), metal('#5a6068', 0.3), [0.07, 0.075, 0]);
  for (let k = 0; k < 5; k++) add(motor, new THREE.TorusGeometry(0.036, 0.004, 4, 18), metal('#7a8088', 0.3), [0.07, 0.075, -0.035 + k * 0.018]);
  add(motor, new THREE.BoxGeometry(0.14, 0.06, 0.1), plastic('#1e1e22', 0.4), [0.06, DECK + 0.05, 0.16]);
  add(motor, new THREE.SphereGeometry(0.008, 8, 6), lamp('#ff3a3a', 2), [0.06, DECK + 0.08, 0.212], false);
  add(motor, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.02, DECK + 0.05, 0.21), new THREE.Vector3(0.03, DECK - 0.03, 0.16), new THREE.Vector3(0.07, 0.1, 0.05)]), 16, 0.006, 6), plastic('#ff7a1a', 0.4));

  /* the seat and a tiller to steer by */
  const seat = group(g, SEAT.toArray());
  add(seat, new THREE.BoxGeometry(0.16, 0.05, 0.2), plastic('#2a3a6a', 0.5), [0, 0.06, 0]);
  add(seat, new THREE.BoxGeometry(0.03, 0.16, 0.2), plastic('#2a3a6a', 0.5), [-0.08, 0.13, 0]);
  add(seat, new THREE.CylinderGeometry(0.012, 0.012, 0.06, 8), metal('#9aa2ac'), [0, 0.02, 0]);
  const tiller = group(seat, [0.27, 0.0, 0]);
  tiller.rotation.z = 0.35;
  add(tiller, new THREE.CylinderGeometry(0.01, 0.01, 0.2, 8), metal('#9aa2ac'), [0, 0.1, 0]);
  add(tiller, new THREE.TorusGeometry(0.045, 0.01, 8, 20).rotateY(Math.PI / 2), rubber('#222222'), [-0.01, 0.2, 0]).rotation.z = 0.6;

  /* four posts and a roof */
  const posts = group(g);
  for (const [x, z] of [[L / 2 - 0.02, 1], [L / 2 - 0.02, -1], [-L / 2 + 0.02, 1], [-L / 2 + 0.02, -1]]) add(posts, new THREE.CylinderGeometry(0.014, 0.014, WALL, 10), yellow, [x, DECK + 0.02 + WALL / 2, z * (B / 2 - 0.02)]);
  const roof = group(g, [0, TOP, 0]);
  add(roof, new THREE.BoxGeometry(L + 0.06, 0.04, B + 0.06), cream, [0, 0.02, 0]);
  add(roof, new THREE.CapsuleGeometry(0.03, L - 0.02, 6, 16).rotateZ(Math.PI / 2), pink, [0, 0.045, B / 2 + 0.02]);
  add(roof, new THREE.CapsuleGeometry(0.03, L - 0.02, 6, 16).rotateZ(Math.PI / 2), pink, [0, 0.045, -B / 2 - 0.02]);

  /* the walls: back and far side whole, the front with a windscreen, the near (serving) side in pieces round the hatch */
  const walls = group(g), wallM = cream;
  const mid = DECK + 0.02 + WALL / 2;
  const back = add(walls, new THREE.BoxGeometry(0.02, WALL, B - 0.02), wallM, [-L / 2 + 0.01, mid, 0]);
  const far = add(walls, new THREE.BoxGeometry(L - 0.04, WALL, 0.02), wallM, [0, mid, -B / 2 + 0.01]);
  const front = group(walls, [L / 2 - 0.01, mid, 0]);
  add(front, new THREE.BoxGeometry(0.02, WALL * 0.45, B - 0.02), wallM, [0, -WALL * 0.275, 0]);
  add(front, new THREE.BoxGeometry(0.02, WALL * 0.1, B - 0.02), wallM, [0, WALL * 0.45, 0]);
  add(front, new THREE.BoxGeometry(0.016, WALL * 0.45, B - 0.06), new THREE.MeshPhysicalMaterial({ color: '#dff2fb', roughness: 0.03, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false }), [0, WALL * 0.175, 0], false).renderOrder = 2;
  // The hatch: centre x, width, bottom, top. Tall enough that Bodge's whole face shows in it (the first render cut it at the eyes).
  const HX = 0.05, HW = 0.42, HY0 = DECK + 0.2, HY1 = DECK + 0.49;
  const near = group(walls, [0, 0, B / 2 - 0.01]);
  const piece = (x0, x1, y0, y1) => add(near, new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.02), wallM, [(x0 + x1) / 2, (y0 + y1) / 2, 0]);
  piece(-L / 2 + 0.02, HX - HW / 2, DECK + 0.02, TOP); piece(HX + HW / 2, L / 2 - 0.02, DECK + 0.02, TOP);
  piece(HX - HW / 2, HX + HW / 2, DECK + 0.02, HY0); piece(HX - HW / 2, HX + HW / 2, HY1, TOP);
  const plug = add(near, new THREE.BoxGeometry(HW, HY1 - HY0, 0.02), wallM, [HX, (HY0 + HY1) / 2, 0]);
  // The cut, a dark line that runs round the hatch as it is sawn.
  const cut = group(near, [0, 0, 0.012]);
  const cutM = matte('#2a2420', 0.9);
  const edges = [[HX - HW / 2, HY1, HX + HW / 2, HY1], [HX + HW / 2, HY1, HX + HW / 2, HY0], [HX + HW / 2, HY0, HX - HW / 2, HY0], [HX - HW / 2, HY0, HX - HW / 2, HY1]]
    .map(([x0, y0, x1, y1]) => { const m = add(cut, new THREE.BoxGeometry(1, 1, 0.004), cutM, [0, 0, 0], false); m.userData = { x0, y0, x1, y1 }; return m; });
  const dust = group(near, [0, 0, 0.03]);
  for (let k = 0; k < 10; k++) add(dust, new THREE.IcosahedronGeometry(0.006, 0), matte('#e8d8b8'), [0, 0, 0], false);
  // The serving counter and a striped awning over the hatch.
  const counter = group(near, [HX, HY0, 0.04]);
  add(counter, new THREE.BoxGeometry(HW + 0.04, 0.02, 0.07), metal('#c8ccd4', 0.3));
  const awnTex = tex(256, 64, (ctx, w, h) => { for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? '#ffffff' : '#ff7aa2'; ctx.fillRect((k * w) / 10, 0, w / 10 + 1, h); } });
  const awning = group(near, [HX, HY1 + 0.02, 0.0]);
  const awn = add(awning, new THREE.PlaneGeometry(HW + 0.08, 0.12), new THREE.MeshStandardMaterial({ map: awnTex, roughness: 0.8, side: THREE.DoubleSide }), [0, 0, 0.05]);
  awn.rotation.x = -1.0;
  // Stripes, words and swirls painted on.
  const paintJob = group(g);
  // The lower half pink all round, a white wavy trim along its top, as ice cream vans are painted.
  for (const sz of [-1, 1]) add(paintJob, new THREE.BoxGeometry(L + 0.004, HY0 - DECK - 0.02, 0.006), pink, [0, (DECK + 0.02 + HY0) / 2, sz * (B / 2 + 0.003)]);
  for (const sx of [-1, 1]) add(paintJob, new THREE.BoxGeometry(0.006, HY0 - DECK - 0.02, B + 0.004), pink, [sx * (L / 2 + 0.003), (DECK + 0.02 + HY0) / 2, 0]);
  for (let k = 0; k < 13; k++) for (const sz of [-1, 1]) add(paintJob, new THREE.SphereGeometry(0.022, 10, 8), cream, [-L / 2 + 0.035 + k * ((L - 0.07) / 12), HY0, sz * (B / 2 + 0.006)]).scale.set(1, 0.6, 0.3);
  const board = group(paintJob, [-0.12, TOP + 0.04, 0]);
  add(board, new THREE.BoxGeometry(0.46, 0.13, 0.03), cream, [0, 0.08, 0]);
  add(board, new THREE.BoxGeometry(0.48, 0.015, 0.035), pink, [0, 0.15, 0]);
  for (const sz of [-1, 1]) { const w = decal('ICE CREAM', 0.42, 0.1, { colour: '#ff4a82', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); w.position.set(0, 0.08, sz * 0.017); if (sz < 0) w.rotation.y = Math.PI; board.add(w); }
  const words = decal('SOFT SERVE', 0.4, 0.07, { colour: '#ffffff', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' });
  words.position.set(HX, (DECK + 0.02 + HY0) / 2 - 0.02, B / 2 + 0.008); paintJob.add(words);
  const words2 = decal('ICE CREAM', 0.4, 0.07, { colour: '#ff5a8a', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' });
  words2.position.set(0, mid + 0.1, -B / 2 - 0.004); words2.rotation.y = Math.PI; paintJob.add(words2);
  const topCone = buildIceCream('#fff6ea'); topCone.scale.setScalar(3.4); topCone.position.set(0.2, TOP + 0.04, 0); paintJob.add(topCone);
  // The speaker: a horn on the roof.
  const speaker = group(g, [0.36, TOP + 0.04, 0]);
  add(speaker, new THREE.CylinderGeometry(0.02, 0.02, 0.05, 10), metal('#9aa2ac'), [0, 0.025, 0]);
  const horn = add(speaker, new THREE.CylinderGeometry(0.06, 0.018, 0.12, 20, 1, true).rotateZ(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#f4f4f4', roughness: 0.3, side: THREE.DoubleSide, clearcoat: 0.5 }), [0.05, 0.075, 0]);
  add(speaker, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 12).rotateZ(Math.PI / 2), metal('#5a6068'), [-0.02, 0.075, 0]);
  shadowAll(g);
  words.castShadow = words2.castShadow = false;

  const sawEdge = (m, q) => {
    const { x0, y0, x1, y1 } = m.userData;
    const len = Math.hypot(x1 - x0, y1 - y0);
    m.visible = q > 0;
    const x = x0 + (x1 - x0) * q / 2, y = y0 + (y1 - y0) * q / 2;
    m.position.set(x, y, 0);
    m.scale.set(Math.abs(x1 - x0) > 0 ? Math.max(0.001, len * q) : 0.006, Math.abs(y1 - y0) > 0 ? Math.max(0.001, len * q) : 0.006, 1);
  };
  return Object.assign(g, {
    L, B, TOP, HX, HY0, HY1, horn,
    wheels(p) { wheels.forEach((w, k) => show(w, clamp(p * 1.6 - k * 0.2))); deck.visible = p > 0; deck.scale.set(1, 1, 1); },
    handle(p) { show(handle, p); },
    motor(p) { motor.visible = p > 0.001; motor.position.y = (1 - springIn(clamp(p))) * -0.25; motor.scale.setScalar(p > 0 ? 1 : 0.001); },
    seat(p) { show(seat, p); },
    posts(p) { posts.visible = p > 0; posts.children.forEach((o, k) => { o.scale.set(1, Math.max(0.001, clamp(p * 1.4 - k * 0.1)), 1); }); },
    roof(p) { roof.visible = p > 0; roof.position.y = TOP + (1 - springIn(clamp(p))) * 0.35; },
    walls(p) {
      walls.visible = p > 0;
      const parts = [back, far, front, near];
      parts.forEach((o, k) => { const q = clamp(p * 1.8 - k * 0.25); o.visible = q > 0; o.scale.set(1, Math.max(0.001, springIn(q)), 1); });
    },
    saw(p) { const q = clamp(p) * 4; edges.forEach((m, k) => sawEdge(m, clamp(q - k))); dust.visible = p > 0 && p < 1; if (dust.visible) { const e = edges[Math.min(3, Math.floor(q))].userData, f = q % 1; dust.children.forEach((d, k) => { d.position.set(e.x0 + (e.x1 - e.x0) * f + Math.sin(k * 7 + p * 40) * 0.03, e.y0 + (e.y1 - e.y0) * f - (k * 0.13 + p * 3) % 0.12, 0.01 + (k % 3) * 0.01); }); } },
    hatch(p) {
      // The sawn panel falls inwards and out of sight; the counter and the awning go on.
      const fall = clamp(p * 2);
      plug.visible = fall < 1; plug.position.set(HX, (HY0 + HY1) / 2 - fall * fall * 0.3, -fall * 0.15); plug.rotation.x = -fall * 1.2;
      cut.visible = p < 0.5;
      show(counter, clamp(p * 2 - 1)); show(awning, clamp(p * 2 - 1.2));
    },
    speaker(p) { show(speaker, p); },
    paint(p) { paintJob.visible = p > 0; const n = paintJob.children.length; paintJob.children.forEach((o, k) => { const q = clamp(p * 1.6 - (k / n) * 0.6); o.visible = q > 0; o.scale.setScalar(o === topCone ? 3.4 * springIn(q) : Math.max(0.001, springIn(q))); }); },
    roll(d) { wheels.forEach((w) => { w.children.forEach((c) => { c.rotation.y = 0; }); w.rotation.z = -d / 0.075; }); },
    reset() { this.wheels(0); this.handle(0); this.motor(0); this.seat(0); this.posts(0); this.roof(0); this.walls(0); this.saw(0); this.hatch(0); this.speaker(0); this.paint(0); this.roll(0); },
  });
}
