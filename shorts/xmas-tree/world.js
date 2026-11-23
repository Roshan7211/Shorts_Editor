/*
 * The place and the build of "Arthur brings the Christmas tree home" (Watch It Change #6), filmed as one shot.
 *
 * A British terraced street on a bright, frosty December afternoon that turns to evening: red-brick houses with
 * coloured front doors and wreaths, a tree stall at the top, a hill down and back up, lamp posts that come on, and
 * Arthur's own front door at the far end. Real scale, in metres (Arthur is 1.8 m).
 *
 * The street runs along +x. House fronts are at z = FRONT (facing +z), the pavement in front of them, the kerb at
 * KERB, the road beyond; a second row of houses across the road at z = FAR (facing -z) for the shots that look along
 * the street. The ground's height at x is H(x): flat at the stall, down a hill, flat, up again, flat to the end.
 *
 * The build, round the original object (the tree), all from everyday things: a skateboard and a bucket; bike
 * handlebars and brakes; a leaf blower strapped on the back; cling film; the tree's own fairy lights; a pallet on
 * more skateboards with a camping chair, an ironing-board roof and a hairdryer; three wheelbarrows behind as trailers;
 * and at the end red sleigh sides with a curl at the front. No brands anywhere.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, once, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { clamp, rng } from './common3d.js';

export const FRONT = -5.6, KERB = -3.7, FAR = 7.5, PAVE = 0.12;
export const STALL_X = 0, HOME_X = 40;
/** The ground's height along the street: the stall flat, a hill down (x 3..9), flat, up (10.5..14), flat to home. */
export function H(x) {
  const s = (a, b) => { const p = clamp((x - a) / (b - a)); return p * p * (3 - 2 * p); };
  return -1.3 * s(3, 9) + 0.75 * s(10.5, 14);
}
const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
export const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
const show = (o, p) => { o.visible = p > 0.001; o.scale.setScalar(springIn(clamp(p))); };
function bar(parent, a, b, thick, material, round = true) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const geo = round ? new THREE.CylinderGeometry(thick / 2, thick / 2, d.length(), 10) : new THREE.BoxGeometry(thick, d.length(), thick);
  const m = add(parent, geo, material, A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
/** A strip of ground along x from x0 to x1, depth z0..z1, following H(x) (+ lift). */
function strip(x0, x1, z0, z1, material, lift = 0, seg = 240) {
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, seg, 1).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (x0 + x1) / 2; p.setY(i, H(x) + lift); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material); m.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2); m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------------------------ street --- */

const brickTex = (colour, seed) => once(`brick|${colour}|${seed}`, () => {
  const c = new THREE.Color(colour), rand = rng(seed), shade = Array.from({ length: 400 }, () => 0.84 + rand() * 0.22);
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const row = Math.floor(v * 20), off = row % 2 ? 0.5 : 0, fu = (u * 8 + off) % 1, fv = (v * 20) % 1;
    if (fu < 0.04 || fv < 0.08) return [206, 200, 190];
    const s = shade[(row * 11 + Math.floor(u * 8 + off)) % 400] * (0.95 + noise(u, v, 4, 8) * 0.1);
    return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s];
  }));
});
function brick(colour, seed, w, h) {
  const t = brickTex(colour, seed).clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.72, h / 1.3);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.88 });
}
// The windows and lamps that light up at dusk, so the scene can turn them up: `glow(p)`.
const WINDOW_LIT = new THREE.MeshStandardMaterial({ color: '#2a2a2a', emissive: '#ffc880', emissiveIntensity: 0.15, roughness: 0.3 });
const LAMP_HEAD = new THREE.MeshStandardMaterial({ color: '#d8d0c0', emissive: '#ffcf8a', emissiveIntensity: 0.1 });
const STRING_BULBS = ['#ff5a4a', '#ffd84a', '#5ad86a', '#5aa8ff'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.4 }));

/** One terraced house, front at local z 0 facing +z, base on its own ground. A wreath on every other door. */
function house(parent, x, z, facing, k, rand, home = false) {
  const g = group(parent, [x, H(x), z]); g.rotation.y = facing;
  const W = 4.6, E = 5.8;
  const brickCol = ['#9a5a44', '#8a4e3c', '#a8664a', '#94583e', '#86503e'][k % 5];
  add(g, new THREE.BoxGeometry(W - 0.04, E + 2.5, 6), brick(brickCol, k + 3, W, E + 2.5), [0, (E - 2.5) / 2, -3]);
  // Pitched slate roof and a chimney.
  const roof = add(g, new THREE.BoxGeometry(W + 0.02, 0.12, 4.0), matte('#4e5460', 0.65), [0, E + 1.0, -1.25]); roof.rotation.x = -0.6;
  add(g, new THREE.BoxGeometry(0.7, 1.4, 0.6), brick('#7a4434', 9, 0.7, 1.4), [W * 0.3, E + 2.0, -2.2]);
  for (const s of [-0.12, 0.12]) add(g, new THREE.CylinderGeometry(0.09, 0.1, 0.3, 10), matte('#b06a4a', 0.7), [W * 0.3 + s, E + 2.85, -2.2]);
  // Stone sill course and the eaves' white board.
  add(g, new THREE.BoxGeometry(W, 0.12, 0.08), matte('#e8e2d6', 0.6), [0, 2.85, 0.04]);
  add(g, new THREE.BoxGeometry(W, 0.22, 0.12), matte('#f2eee6', 0.5), [0, E - 0.05, 0.06]);
  // Door with a fanlight and step; colour by house.
  const doorX = (k % 2 ? -1 : 1) * 1.15;
  const doorCol = home ? '#2a5a3a' : ['#c8343a', '#1e3a6a', '#2a6a4a', '#e0b030', '#4a2a5a', '#1e5a6a', '#2a2a2e'][k % 7];
  const door = group(g, [doorX, 0, 0]);
  add(door, new THREE.BoxGeometry(1.24, 2.5, 0.06), matte('#f2eee6', 0.5), [0, 1.25 + PAVE, 0.0]);
  // The door itself hangs on a hinge at its left edge, so his can swing open (inwards, into the house) at the end.
  const leaf = group(door, [-0.5, 0, 0.04]);
  add(leaf, new THREE.BoxGeometry(1.0, 2.1, 0.06), paint(doorCol, { rough: 0.25, coat: 0.8 }), [0.5, 1.05 + PAVE, 0]);
  for (const [px, py] of [[-0.23, 0.55], [0.23, 0.55], [-0.23, 1.45], [0.23, 1.45]]) add(leaf, new THREE.BoxGeometry(0.36, py > 1 ? 0.7 : 0.6, 0.02), paint(doorCol, { rough: 0.3, coat: 0.8 }), [px + 0.5, py + PAVE, 0.04]);
  add(leaf, new THREE.SphereGeometry(0.04, 12, 8), metal('#d8b84a', 0.25), [0.88, 1.05 + PAVE, 0.06]);
  add(leaf, new THREE.BoxGeometry(0.3, 0.06, 0.02), metal('#d8b84a', 0.25), [0.5, 0.95 + PAVE, 0.05]);
  // Behind it, a warm lit hallway (hidden while the door is shut).
  if (home) add(door, new THREE.PlaneGeometry(1.0, 2.1), new THREE.MeshStandardMaterial({ color: '#4a3220', emissive: '#ffb468', emissiveIntensity: 0.45, roughness: 0.8 }), [0, 1.05 + PAVE, 0.034], false);
  g.userData.leaf = leaf;
  add(door, new THREE.BoxGeometry(0.9, 0.22, 0.02), WINDOW_LIT, [0, 2.32 + PAVE, 0.04], false);
  add(door, new THREE.BoxGeometry(1.3, PAVE + 0.06, 0.4), matte('#d8d2c6', 0.7), [0, (PAVE + 0.06) / 2, 0.22]);
  if (home || k % 2 === 0) {
    const wr = group(leaf, [0.5, 1.62 + PAVE, 0.08]);
    add(wr, new THREE.TorusGeometry(0.17, 0.065, 10, 24), matte('#2a5a34', 0.8));
    for (let b = 0; b < 8; b++) { const a = (b / 8) * Math.PI * 2; add(wr, new THREE.SphereGeometry(0.025, 8, 6), matte('#c82a2a', 0.4), [Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.06]); }
    add(wr, new THREE.BoxGeometry(0.16, 0.08, 0.03), matte('#c82a2a', 0.5), [0, -0.18, 0.06]);
  }
  // Windows: one big one beside the door, two upstairs; white frames, some lit, some with a tree inside.
  const winX = -doorX;
  for (const [wx, wy, ww, wh] of [[winX, 1.55, 1.7, 1.6], [-1.15, 4.2, 1.2, 1.35], [1.15, 4.2, 1.2, 1.35]]) {
    add(g, new THREE.BoxGeometry(ww + 0.16, wh + 0.16, 0.06), matte('#f4f0e8', 0.45), [wx, wy, 0.01]);
    add(g, new THREE.BoxGeometry(ww, wh, 0.04), rand() < 0.55 ? WINDOW_LIT : glass('#2a3440', 0.05), [wx, wy, 0.03], false);
    add(g, new THREE.BoxGeometry(0.04, wh, 0.05), matte('#f4f0e8', 0.45), [wx, wy, 0.05]);
    add(g, new THREE.BoxGeometry(ww, 0.04, 0.05), matte('#f4f0e8', 0.45), [wx, wy + wh * 0.18, 0.05]);
    add(g, new THREE.BoxGeometry(ww + 0.3, 0.07, 0.16), matte('#e4ded2', 0.6), [wx, wy - wh / 2 - 0.1, 0.08]);
  }
  if (rand() < 0.6) { // a little lit tree in the front window
    const t = group(g, [winX + 0.45, 0.85, -0.25]);
    add(t, new THREE.ConeGeometry(0.35, 1.0, 10), matte('#2a5a34', 0.8), [0, 0.5, 0]);
    for (let b = 0; b < 10; b++) add(t, new THREE.SphereGeometry(0.03, 6, 5), STRING_BULBS[b % 4], [Math.cos(b * 2.4) * 0.22 * (1 - b / 12), 0.15 + b * 0.075, Math.sin(b * 2.4) * 0.22 * (1 - b / 12)], false);
  }
  // A plinth down to the next house's ground, so the steps down the hill don't show daylight.
  add(g, new THREE.BoxGeometry(W - 0.04, 3, 6), brick(brickCol, k + 3, W, 3), [0, -1.5, -3]);
  g.userData.doorX = x + Math.cos(facing) * doorX;
  return g;
}

export function buildStreet() {
  const g = new THREE.Group(), rand = rng(31);
  const houses = [];
  for (let k = 0; k < 15; k++) { const x = -12 + k * 4.6; houses.push(house(g, x, FRONT, 0, k, rand, Math.abs(x - HOME_X) < 2.3)); }
  for (let k = 0; k < 15; k++) house(g, -10 + k * 4.6, FAR, Math.PI, k + 5, rand);
  // Pavements (pale slabs, frosty), kerbs, the road (tarmac with a centre line, a little shine from the frost).
  const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 2) % 1 < 0.025 || (v * 2) % 1 < 0.025; const s = e ? 0.7 : 0.92 + noise(u, v, 4, 10) * 0.12; return [196 * s, 194 * s, 190 * s]; }), { repeat: [44, 1.4] });
  const slabM = new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.6 });
  g.add(strip(-14, 60, FRONT, KERB, slabM, PAVE));
  g.add(strip(-14, 60, FAR - 1.9, FAR, slabM, PAVE));
  g.add(strip(-14, 60, KERB - 0.02, KERB + 0.14, matte('#c8c6c0', 0.6), PAVE * 0.6));
  g.add(strip(-14, 60, FAR - 2.04, FAR - 1.88, matte('#c8c6c0', 0.6), PAVE * 0.6));
  const tarmac = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.86 + noise(u, v, 6, 18) * 0.2; return [78 * s, 80 * s, 86 * s]; }), { repeat: [30, 4] });
  g.add(strip(-14, 60, KERB + 0.1, FAR - 2.0, new THREE.MeshStandardMaterial({ map: tarmac, roughness: 0.45, metalness: 0.05 }), 0));
  for (let x = -12; x < 58; x += 3) { const m = strip(x, x + 1.4, 1.6, 1.72, matte('#eeeae0', 0.5), 0.01, 8); g.add(m); }
  // Lamp posts on the near-house pavement, and a string of bulbs over the road near the stall.
  const post = paint('#2a3034', { rough: 0.4 });
  for (let x = -4.4; x < 58; x += 9.2) { // not at x 28-32, where the neighbours wave
    const p = group(g, [x, H(x) + PAVE, KERB - 0.35]);
    add(p, new THREE.CylinderGeometry(0.06, 0.08, 5.2, 12), post, [0, 2.6, 0]);
    add(p, new THREE.BoxGeometry(0.1, 0.1, 0.9), post, [0, 5.15, 0.4]);
    add(p, new THREE.BoxGeometry(0.34, 0.12, 0.5), LAMP_HEAD, [0, 5.07, 0.78], false);
  }
  for (const x of [-6, 3.2, 12.4, 21.6, 30.8, 40]) {
    const p = group(g, [x + 4.6, H(x + 4.6) + PAVE, FAR - 1.6]);
    add(p, new THREE.CylinderGeometry(0.06, 0.08, 5.2, 12), post, [0, 2.6, 0]);
    add(p, new THREE.BoxGeometry(0.1, 0.1, 0.9), post, [0, 5.15, -0.4]);
    add(p, new THREE.BoxGeometry(0.34, 0.12, 0.5), LAMP_HEAD, [0, 5.07, -0.78], false);
  }
  shadowAll(g);
  g.traverse((o) => { if (o.isMesh && (o.material === WINDOW_LIT || o.material === LAMP_HEAD || STRING_BULBS.includes(o.material))) o.castShadow = false; });
  return Object.assign(g, {
    houses,
    /** Dusk: windows, street lamps and the bulbs over the stall come up. */
    glow(p) { WINDOW_LIT.emissiveIntensity = 0.15 + 1.6 * p; LAMP_HEAD.emissiveIntensity = 0.1 + 4.0 * p; STRING_BULBS.forEach((m) => { m.emissiveIntensity = 0.4 + 3 * p; }); },
  });
}

/** The tree stall at the top of the street: a little wooden hut, trees leaning on a rail, a hand-painted sign, a string of bulbs. */
export function buildStall() {
  const g = group(null, [STALL_X - 1.0, PAVE, FRONT + 1.0]);
  const timber = wood('#8a5a34', { seed: 7 });
  add(g, new THREE.BoxGeometry(1.6, 2.1, 1.2), timber, [-1.6, 1.05, -0.2]);
  const r = add(g, new THREE.BoxGeometry(1.9, 0.08, 1.5), matte('#3a5a3a', 0.7), [-1.6, 2.2, -0.15]); r.rotation.x = 0.12;
  add(g, new THREE.BoxGeometry(1.2, 0.08, 0.5), timber, [-1.6, 1.0, 0.45]);
  // The rail with trees leaning on it, all wrapped in nets.
  bar(g, [-0.6, 0.9, -0.3], [2.6, 0.9, -0.3], 0.07, timber, false);
  for (const x of [-0.6, 1.0, 2.6]) bar(g, [x, 0, -0.3], [x, 0.95, -0.3], 0.08, timber, false);
  const net = matte('#3e6a3e', 0.85);
  for (let k = 0; k < 6; k++) {
    const t = group(g, [-0.3 + k * 0.52, 0, -0.05]); t.rotation.x = -0.22; t.rotation.z = (k % 2 ? 0.05 : -0.04);
    add(t, new THREE.CylinderGeometry(0.03, 0.04, 0.4, 8), wood('#6a4a2a', { seed: 2 }), [0, 0.2, 0]);
    add(t, new THREE.ConeGeometry(0.24, 1.7 + (k % 3) * 0.15, 9), net, [0, 1.2, 0]);
  }
  // The sign on an A-board.
  const sign = group(g, [1.6, 0, 0.9]); sign.rotation.y = -0.25;
  for (const s of [-1, 1]) { const b = add(sign, new THREE.BoxGeometry(0.7, 0.9, 0.03), matte('#2a4a32', 0.6), [0, 0.45, s * 0.12]); b.rotation.x = s * 0.22; }
  const words = decal('CHRISTMAS\nTREES', 0.62, 0.5, { colour: '#fff4dc', font: '900 300px Georgia, serif' }); words.position.set(0, 0.5, 0.16); words.rotation.x = 0.22; sign.add(words);
  // Bulbs on a wire from the hut to the lamp post.
  for (let k = 0; k <= 14; k++) { const u = k / 14, x = -1.0 + u * 4.2, y = 2.25 - Math.sin(u * Math.PI) * 0.35; add(g, new THREE.SphereGeometry(0.045, 8, 6), STRING_BULBS[k % 4], [x, y, 0.35], false); }
  bar(g, [-1.0, 2.25, 0.35], [3.2, 2.25, 0.35], 0.008, matte('#222222'));
  shadowAll(g);
  return g;
}

/* ---------------------------------------------------------------- the tree --- */

const needleTex = once('needles', () => tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const n = noise(u * 3, v * 3, 5, 24), s = 0.7 + n * 0.5; return [36 * s, 92 * s, 52 * s]; }), { repeat: [3, 2] }));
const FAIRY = ['#ff6a4a', '#ffd25a', '#7ae08a', '#6ab8ff', '#ff8ad8', '#fff2c8'].map((c) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0 }));
/**
 * A Christmas tree, base of the trunk at the origin, growing up +y. `size` scales it (1 = 1.9 m). Setters: bald(p)
 * (needles blown off: thinner, browner, sticks showing), film(p) (wrapped in cling film), lights(p) (fairy lights and
 * the star), squash(p) (jammed in a doorway). `bucket` is shown when it stands.
 */
export function buildTree(size = 1, seed = 4) {
  const g = new THREE.Group(), rand = rng(seed);
  const inner = group(g); inner.scale.setScalar(size);
  add(inner, new THREE.CylinderGeometry(0.05, 0.065, 0.5, 10), wood('#6a4628', { seed: 5 }), [0, 0.25, 0]);
  const needleM = new THREE.MeshStandardMaterial({ map: needleTex, roughness: 0.85, color: '#ffffff' });
  const tiers = [];
  for (let i = 0; i < 6; i++) {
    const r = 0.62 - i * 0.09, h = 0.55 - i * 0.03, y = 0.38 + i * 0.25;
    const geo = new THREE.ConeGeometry(r, h, 18, 3, true);
    const p = geo.attributes.position;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), yy = p.getY(k); const d = Math.hypot(x, z); if (d > 0.01) { const j = 1 + (rand() - 0.5) * 0.28 + (yy < -h * 0.3 ? 0.08 * Math.sin(Math.atan2(z, x) * 9) : 0); p.setX(k, x * j); p.setZ(k, z * j); p.setY(k, yy + (rand() - 0.5) * 0.04); } }
    geo.computeVertexNormals();
    const m = add(inner, geo, needleM, [0, y + h / 2, 0]); m.material.side = THREE.DoubleSide;
    tiers.push(m);
  }
  // Bare sticks that show as it goes bald.
  const sticks = group(inner);
  for (let k = 0; k < 26; k++) { const y = 0.45 + rand() * 1.2, a = rand() * Math.PI * 2, l = (0.62 - (y - 0.4) * 0.38) * (0.9 + rand() * 0.2); bar(sticks, [0, y, 0], [Math.cos(a) * l, y + 0.08, Math.sin(a) * l], 0.012, wood('#5a3a20', { seed: 9 })); }
  sticks.visible = false;
  // The star and the fairy lights, spiralling up.
  const star = add(inner, new THREE.OctahedronGeometry(0.09, 0).scale(1, 1.2, 0.5), new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffc82a', emissiveIntensity: 0.2, metalness: 0.6, roughness: 0.3 }), [0, 1.98, 0]);
  const bulbs = [];
  for (let k = 0; k < 64; k++) { const u = k / 64, y = 0.42 + u * 1.45, r = (0.6 - u * 0.5) * 1.02, a = u * Math.PI * 2 * 5.5; bulbs.push(add(inner, new THREE.SphereGeometry(0.022, 8, 6), FAIRY[k % FAIRY.length], [Math.cos(a) * r, y, Math.sin(a) * r], false)); }
  const glowLight = new THREE.PointLight('#ffd8a0', 0, 4, 1.6); glowLight.position.set(0, 1.1, 0); inner.add(glowLight);
  // A warm light just outside, so the needles show at night (the one inside only lights their backs).
  const fill = new THREE.PointLight('#ffe2b0', 0, 3.5, 1.5); fill.position.set(0.9, 1.2, 0.9); inner.add(fill);
  // Cling film: a shiny clear cone over the lot, with the wrap's turns showing.
  const film = group(inner);
  const filmM = new THREE.MeshPhysicalMaterial({ color: '#eef6ff', roughness: 0.08, transparent: true, opacity: 0.14, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  add(film, new THREE.CylinderGeometry(0.05, 0.6, 1.62, 24, 1, true), filmM, [0, 1.18, 0], false).renderOrder = 4;
  for (let k = 0; k < 9; k++) { const y = 0.45 + k * 0.17, r = 0.6 - (y - 0.37) * 0.34; add(film, new THREE.TorusGeometry(r, 0.003, 4, 30).rotateX(Math.PI / 2 + 0.1), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.25, roughness: 0.1 }), [0, y, 0], false).renderOrder = 4; }
  film.visible = false;
  const bucket = group(g); bucket.scale.setScalar(size);
  add(bucket, new THREE.CylinderGeometry(0.2, 0.15, 0.3, 20, 1, true), paint('#c8302a', { rough: 0.35, coat: 0.6 }), [0, 0.15, 0]).material.side = THREE.DoubleSide;
  add(bucket, new THREE.CylinderGeometry(0.19, 0.19, 0.02, 20), matte('#4a3a2a', 0.9), [0, 0.26, 0]);
  add(bucket, new THREE.TorusGeometry(0.2, 0.008, 6, 24).rotateX(Math.PI / 2), metal('#c8ccd2', 0.3), [0, 0.3, 0]);
  bucket.visible = false;
  shadowAll(g);
  bulbs.forEach((b) => { b.castShadow = false; });
  let lit = 0;
  return Object.assign(g, {
    inner, bucket, tiers, size,
    bald(p) { tiers.forEach((t, i) => { const s = 1 - 0.32 * p * (0.7 + 0.3 * ((i * 7) % 3) / 2); t.scale.set(s, 1 - 0.08 * p, s); }); needleM.color.setRGB(1 - 0.25 * p, 1 - 0.3 * p, 1 - 0.35 * p); sticks.visible = p > 0.2; },
    film(p) { film.visible = p > 0.01; film.scale.set(Math.max(0.01, p), 1, Math.max(0.01, p)); film.position.y = 0; },
    lights(p, t = 0, fillK = 1) { lit = p; bulbs.forEach((b, k) => { b.visible = true; }); FAIRY.forEach((m, k) => { m.emissiveIntensity = p * (2.6 + 0.8 * Math.sin(t * 3 + k * 1.7)); }); star.material.emissiveIntensity = 0.2 + 3 * p; glowLight.intensity = 2.2 * p * size; fill.intensity = 3.0 * p * size * fillK; },
    flicker(t) { const on = Math.sin(t * 37) > -0.2; FAIRY.forEach((m) => { m.emissiveIntensity = on ? 2.6 * lit : 0.2; }); },
    squash(p) { inner.scale.set(size * (1 - 0.38 * p), size * (1 + 0.04 * p), size * (1 - 0.1 * p)); },
  });
}

/* --------------------------------------------------------------- the build --- */

/**
 * Everything built round the tree. Local frame: travels towards +x, the ground under the skateboard's middle at the
 * origin; the tree stands at x 0. Setters, p 0..1: board (the skateboard), bars (handlebars and brakes, at the back),
 * blower (the leaf blower strapped on behind), pallet (a pallet on two more skateboards, out behind), chair, roof,
 * dryer (the hairdryer on the handlebars), sleigh (red sides with a curl at the front, gold trim). roll(d) turns the
 * wheels; blast(p) the blower's puff. `SEAT` is where he sits; `GRIP` where the grips are.
 */
// The grips behind the tree's widest branches (at -0.5 his hands and face went into the needles).
export const GRIP = new THREE.Vector3(-0.78, 1.05, 0), SEAT = new THREE.Vector3(-1.32, 0.62, 0);
export function buildCart() {
  const g = new THREE.Group();
  const wheels = [];
  const skateboard = (parent, x) => {
    const s = group(parent, [x, 0, 0]);
    const deck = add(s, new THREE.BoxGeometry(0.8, 0.025, 0.22), paint('#3a7ac8', { rough: 0.4, coat: 0.5 }), [0, 0.1, 0]);
    add(s, new THREE.BoxGeometry(0.78, 0.004, 0.2), matte('#1a1a1a', 0.95), [0, 0.114, 0]);
    for (const sx of [-0.27, 0.27]) {
      add(s, new THREE.BoxGeometry(0.05, 0.03, 0.16), metal('#b8bcc2', 0.3), [sx, 0.075, 0]);
      for (const sz of [-0.09, 0.09]) { const w = add(s, new THREE.CylinderGeometry(0.03, 0.03, 0.035, 14).rotateX(Math.PI / 2), plastic('#f2e6a0', 0.5), [sx, 0.03, sz]); wheels.push(w); }
    }
    return s;
  };
  const board = group(g); skateboard(board, 0);
  // Handlebars on a pole from the back of the board: bike bars, grips, brake levers, a bell.
  const bars = group(g);
  bar(bars, [-0.36, 0.11, 0], [GRIP.x, GRIP.y, 0], 0.035, metal('#c8ccd2', 0.25));
  bar(bars, [GRIP.x, GRIP.y, -0.3], [GRIP.x, GRIP.y, 0.3], 0.028, metal('#c8ccd2', 0.25));
  for (const s of [-1, 1]) { add(bars, new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10).rotateX(Math.PI / 2), rubber('#1a1a1a'), [GRIP.x, GRIP.y, s * 0.34]); const l = add(bars, new THREE.BoxGeometry(0.1, 0.012, 0.02), metal('#2a2a2a', 0.4), [GRIP.x + 0.05, GRIP.y - 0.02, s * 0.27]); l.rotation.y = s * 0.3; }
  add(bars, new THREE.CylinderGeometry(0.03, 0.03, 0.025, 14), metal('#d8dce0', 0.2), [GRIP.x, GRIP.y + 0.035, 0.15]);
  // Brake pads on the back wheels.
  for (const sz of [-0.12, 0.12]) add(bars, new THREE.BoxGeometry(0.06, 0.04, 0.02), rubber('#2a2a2a'), [-0.32, 0.05, sz]);
  // The leaf blower, orange, strapped to the pole low down, its tube out the back.
  const blower = group(g, [-0.12, 0.34, 0.3]); // strapped to the bucket's side, clear of his legs
  add(blower, new THREE.CapsuleGeometry(0.11, 0.18, 6, 14).rotateZ(Math.PI / 2), plastic('#f08a1a', 0.4));
  add(blower, new THREE.BoxGeometry(0.16, 0.05, 0.05), plastic('#2a2a2a', 0.5), [0, 0.13, 0]);
  add(blower, new THREE.CylinderGeometry(0.045, 0.06, 0.55, 14).rotateZ(Math.PI / 2 + 0.25), plastic('#2a2a2a', 0.5), [-0.36, -0.07, 0]);
  for (const x of [-0.06, 0.08]) add(blower, new THREE.TorusGeometry(0.125, 0.012, 6, 20).rotateY(Math.PI / 2), matte('#1a1a1a', 0.7), [x, 0, 0]);
  const puff = group(blower, [-0.65, -0.14, 0]);
  const puffM = new THREE.MeshStandardMaterial({ color: '#e8eef2', transparent: true, opacity: 0.3, depthWrite: false });
  for (let k = 0; k < 5; k++) add(puff, new THREE.SphereGeometry(0.06 + k * 0.03, 10, 8), puffM, [-k * 0.12, -k * 0.02, 0], false);
  // The pallet on two more skateboards, out behind; the camping chair on it; the ironing-board roof; the hairdryer.
  const pallet = group(g, [-1.0, 0, 0]);
  skateboard(pallet, -0.35); skateboard(pallet, 0.45);
  const timber = wood('#c8a06a', { seed: 11 });
  for (let k = 0; k < 7; k++) add(pallet, new THREE.BoxGeometry(1.5, 0.022, 0.1), timber, [0.05, 0.2, -0.36 + k * 0.12]);
  for (const z of [-0.36, 0, 0.36]) add(pallet, new THREE.BoxGeometry(1.5, 0.08, 0.08), timber, [0.05, 0.15, z]);
  const chair = group(g, [SEAT.x, 0.21, 0]);
  const cloth = new THREE.MeshStandardMaterial({ color: '#2a6ab8', roughness: 0.85, side: THREE.DoubleSide });
  for (const [a, b] of [[[-0.22, 0, -0.25], [0.22, 0.4, -0.25]], [[0.22, 0, -0.25], [-0.22, 0.4, -0.25]], [[-0.22, 0, 0.25], [0.22, 0.4, 0.25]], [[0.22, 0, 0.25], [-0.22, 0.4, 0.25]]]) bar(chair, a, b, 0.022, metal('#3a3e44', 0.4));
  add(chair, new THREE.BoxGeometry(0.42, 0.03, 0.48), cloth, [0, 0.4, 0]);
  const back = add(chair, new THREE.BoxGeometry(0.03, 0.5, 0.48), cloth, [-0.24, 0.66, 0]); back.rotation.z = 0.18;
  for (const s of [-1, 1]) add(chair, new THREE.BoxGeometry(0.34, 0.03, 0.05), cloth, [0, 0.58, s * 0.26]);
  const roof = group(g, [SEAT.x + 0.15, 0.2, 0]);
  for (const [x, z] of [[-0.45, -0.44], [-0.45, 0.44], [0.5, -0.44], [0.5, 0.44]]) bar(roof, [x, 0, z], [x, 1.7, z], 0.03, wood('#c09058', { seed: 8 }));
  const iron = group(roof, [0, 1.72, 0]);
  const ironShape = new THREE.Shape(); ironShape.moveTo(-0.62, -0.19); ironShape.lineTo(0.42, -0.19); ironShape.quadraticCurveTo(0.68, 0, 0.42, 0.19); ironShape.lineTo(-0.62, 0.19); ironShape.lineTo(-0.62, -0.19);
  const floral = tex(256, 128, (ctx, w, h) => { ctx.fillStyle = '#f2ecd8'; ctx.fillRect(0, 0, w, h); for (let k = 0; k < 40; k++) { ctx.fillStyle = ['#d86a7a', '#7ab86a', '#e8a84a'][k % 3]; ctx.beginPath(); ctx.arc((k * 53) % w, (k * 37) % h, 6, 0, 7); ctx.fill(); } });
  add(iron, new THREE.ExtrudeGeometry(ironShape, { depth: 0.04, bevelEnabled: false }).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: floral, roughness: 0.8 }), [0, 0, 0]);
  const dryer = group(g, [GRIP.x + 0.02, GRIP.y + 0.08, 0.0]);
  add(dryer, new THREE.CapsuleGeometry(0.05, 0.12, 6, 12).rotateZ(Math.PI / 2), plastic('#e86aa8', 0.35), [0, 0, 0]);
  add(dryer, new THREE.CylinderGeometry(0.03, 0.04, 0.08, 12).rotateZ(Math.PI / 2), plastic('#2a2a2a', 0.4), [-0.13, 0, 0]);
  add(dryer, new THREE.CylinderGeometry(0.026, 0.026, 0.005, 12).rotateZ(Math.PI / 2), lamp('#ff7a2a', 2.5), [-0.172, 0, 0], false);
  add(dryer, new THREE.BoxGeometry(0.04, 0.12, 0.035), plastic('#e86aa8', 0.35), [0.04, -0.09, 0]);
  // The sleigh: red sides along the pallet and board, curling up at the front, with gold trim.
  const sleigh = group(g);
  const side = new THREE.Shape();
  side.moveTo(-1.85, 0.18); side.lineTo(0.35, 0.18); side.bezierCurveTo(0.75, 0.18, 0.85, 0.55, 0.7, 0.8); side.bezierCurveTo(0.6, 0.95, 0.42, 0.85, 0.5, 0.72); side.bezierCurveTo(0.55, 0.6, 0.45, 0.5, 0.3, 0.55); side.lineTo(-1.6, 0.6); side.quadraticCurveTo(-1.85, 0.6, -1.85, 0.4); side.lineTo(-1.85, 0.18);
  const sideGeo = new THREE.ExtrudeGeometry(side, { depth: 0.03, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
  const red = paint('#c81e24', { rough: 0.25, coat: 0.9 });
  for (const s of [-1, 1]) { const m = add(sleigh, sideGeo, red, [0, 0, s * 0.42 - 0.015]); }
  const trimPts = []; for (let k = 0; k <= 30; k++) { const u = k / 30; trimPts.push(new THREE.Vector3(-1.85 + u * 2.2, 0.6 + Math.sin(u * Math.PI) * 0.0, 0)); }
  for (const s of [-1, 1]) add(sleigh, new THREE.CylinderGeometry(0.015, 0.015, 2.1, 8).rotateZ(Math.PI / 2), metal('#e8c24a', 0.25), [-0.75, 0.6, s * 0.44]);
  for (const s of [-1, 1]) add(sleigh, new THREE.TorusGeometry(0.1, 0.012, 6, 16, Math.PI * 1.5), metal('#e8c24a', 0.25), [0.62, 0.72, s * 0.44]);
  shadowAll(g);
  puff.traverse((o) => { o.castShadow = false; });
  let spin = 0;
  return Object.assign(g, {
    board(p) { show(board, p); }, bars(p) { show(bars, p); }, blower(p) { show(blower, p); }, pallet(p) { show(pallet, p); },
    chair(p) { show(chair, p); }, roof(p) { show(roof, p); }, dryer(p) { show(dryer, p); }, sleigh(p) { show(sleigh, p); },
    blast(p) { puff.visible = p > 0.02; puff.scale.set(0.6 + p * 0.8 + 0.1 * Math.sin(p * 40), 0.6 + p * 0.5, 0.6 + p * 0.5); puffM.opacity = 0.32 * p; },
    roll(d) { spin = d / 0.03; wheels.forEach((w) => { w.rotation.y = spin; }); },
    reset() { ['board', 'bars', 'blower', 'pallet', 'chair', 'roof', 'dryer', 'sleigh'].forEach((k) => this[k](0)); this.blast(0); },
  });
}

/** A wheelbarrow, towed handles-first behind the one in front: its wheel at the front (+x), legs at the back. */
export function buildBarrow(colour) {
  const g = new THREE.Group();
  const tray = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.4, metalness: 0.4, side: THREE.DoubleSide });
  const t = add(g, new THREE.CylinderGeometry(0.42, 0.28, 0.32, 4, 1, true).rotateY(Math.PI / 4).scale(1.3, 1, 0.9), tray, [0, 0.55, 0]);
  add(g, new THREE.BoxGeometry(0.5, 0.02, 0.36), tray, [0, 0.39, 0]);
  add(g, new THREE.CylinderGeometry(0.18, 0.18, 0.08, 18).rotateX(Math.PI / 2), rubber('#1a1a1a'), [0.62, 0.18, 0]);
  for (const s of [-1, 1]) { bar(g, [0.62, 0.18, s * 0.06], [-0.85, 0.62, s * 0.26], 0.035, metal('#5a5e64', 0.4)); bar(g, [-0.35, 0.47, s * 0.22], [-0.38, 0.0, s * 0.24], 0.03, metal('#5a5e64', 0.4)); }
  // The rope to the one in front.
  bar(g, [0.75, 0.2, 0], [1.25, 0.22, 0], 0.016, matte('#d8c890', 0.8));
  shadowAll(g);
  return g;
}

/* ---------------------------------------------------------------- effects --- */

/** Needles blowing off: little green sticks streaming out behind. `fly(t, p, from, wind)`. */
export function buildNeedles(n = 260) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.006, 0.006, 0.045), new THREE.MeshStandardMaterial({ color: '#3a7a44', roughness: 0.8 }), n);
  const rand = rng(77), seeds = Array.from({ length: n }, () => [rand(), rand(), rand(), rand(), rand()]);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  mesh.frustumCulled = false; mesh.castShadow = false;
  return Object.assign(mesh, {
    fly(t, p, from, height = 1.9) {
      seeds.forEach(([a, b, c, d, e], k) => {
        if (p <= 0 || k / n > p * 1.4) { mesh.setMatrixAt(k, Z); return; }
        const life = (t * (0.9 + d * 0.6) + a * 3) % 1.2;
        const y0 = 0.4 + b * 1.5 * height / 1.9, r0 = (0.6 - (y0 - 0.4) * 0.35);
        P.set(from.x - life * (2.5 + c * 2), from.y + y0 + life * (0.3 + e * 0.6) - life * life * 0.8, from.z + (c - 0.5) * r0 * 2 + (e - 0.5) * life * 1.2);
        E.set(t * 6 + a * 9, t * 4 + b * 7, 0); Q.setFromEuler(E);
        M.compose(P, Q, S); mesh.setMatrixAt(k, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/** A burst of little stars, for each new part. */
export function buildSparkle(n = 18) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p, r = 0.6) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(r * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}

/** A Santa hat for the end. */
export function buildHat() {
  const g = new THREE.Group();
  add(g, new THREE.TorusGeometry(0.105, 0.03, 10, 24).rotateX(Math.PI / 2), matte('#f8f6f0', 0.95), [0, 0, 0]);
  const c = add(g, new THREE.ConeGeometry(0.1, 0.24, 18, 1, true), matte('#c81e24', 0.8), [0.03, 0.11, 0]); c.rotation.z = -0.5; c.material.side = THREE.DoubleSide;
  add(g, new THREE.SphereGeometry(0.035, 12, 10), matte('#f8f6f0', 0.95), [0.13, 0.17, 0]);
  shadowAll(g);
  return g;
}
/** A red woolly scarf round his neck (it's December). */
export function buildScarf() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#b8282e', roughness: 0.95 });
  add(g, new THREE.TorusGeometry(0.075, 0.032, 10, 24).rotateX(Math.PI / 2), m, [0, 0, 0]);
  for (const [x, l, r] of [[0.03, 0.26, 0.08], [-0.03, 0.2, -0.06]]) { const e = add(g, new THREE.BoxGeometry(0.07, l, 0.025), m, [x, -l / 2, 0.08]); e.rotation.z = r; }
  shadowAll(g);
  return g;
}
