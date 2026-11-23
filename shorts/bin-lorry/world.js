/*
 * The place and the build of "Bodge builds a bin lorry" (Watch It Change #4).
 *
 * A grey, rainy terraced street at dawn, as plain as the road sweeper's garden: muted brick fronts with a few warm
 * windows, low front walls and gates, a wet pavement and kerb, a dark wet road with puddles, two lamp posts still on,
 * steady rain. The only bright things are Bodge and the build, which grows round the original object, a green wheelie
 * bin, from home-made everyday parts: the bin's own lid, a striped garden umbrella, a whole washing machine strapped on
 * (its motor turns the wheels), an office chair on castors at the front, a big red engine, a garden shed for a cab, an
 * arm made from a ladder with a garden fork for hands, and a yellow skip towed behind. No brands anywhere.
 *
 * Units: Bodge is about 0.62 tall. Houses face +z along x; their fronts at z -1.7, the front walls at z -0.8, the
 * pavement to the kerb at z 0.35, the road beyond. Bodge's house is the one at x 0, its gate at x 0.1.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, once, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { clamp, rng } from './common3d.js';

export const FRONT = -1.7, WALL = -0.8, KERB = 0.35, GATE_X = 0.1;
const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
export const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
const show = (o, p) => { o.visible = p > 0.001; o.scale.setScalar(springIn(clamp(p))); };
function bar(parent, a, b, thick, material, round = false) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const geo = round ? new THREE.CylinderGeometry(thick / 2, thick / 2, d.length(), 10) : new THREE.BoxGeometry(thick, d.length(), thick);
  const m = add(parent, geo, material, A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/* ------------------------------------------------------------------ street --- */

function bricks(colour, seed) {
  const c = new THREE.Color(colour), rand = rng(seed), shade = Array.from({ length: 400 }, () => 0.82 + rand() * 0.24);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const row = Math.floor(v * 20), off = row % 2 ? 0.5 : 0, fu = (u * 8 + off) % 1, fv = (v * 20) % 1;
    if (fu < 0.05 || fv < 0.1) return [128, 124, 118];
    const s = shade[(row * 11 + Math.floor(u * 8 + off)) % 400] * (0.95 + noise(u, v, 4, 8) * 0.1);
    return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s];
  }), { repeat: [1, 1.4] });
}
/** One terraced house: brick front, white sash windows (some lit), a door, a slate roof; a low wall and gate. */
function house(parent, x, k, rand) {
  const g = group(parent, [x, 0, FRONT]);
  const W = 1.0;
  add(g, new THREE.BoxGeometry(W, 1.75, 0.6), new THREE.MeshStandardMaterial({ map: bricks(['#7a4a3a', '#6e4436', '#8a5a44', '#74503e'][k % 4], k + 3), roughness: 0.9 }), [0, 0.875, -0.3]);
  add(g, new THREE.CylinderGeometry(0.01, 0.62, 0.42, 4, 1).rotateY(Math.PI / 4).scale(W / 0.88, 1, 0.75), matte('#4a4e56', 0.6), [0, 1.96, -0.3]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.12, 0.25, 0.12), bricks('#6e4436', 9), [s * 0.3, 2.1, -0.3]);
  const doorCol = ['#1e2a44', '#24402e', '#4a1e24', '#2a2a2e'][k % 4];
  add(g, new THREE.BoxGeometry(0.24, 0.5, 0.03), paint(doorCol, { rough: 0.3, coat: 0.7 }), [W * 0.27, 0.27, 0.01]);
  add(g, new THREE.BoxGeometry(0.3, 0.06, 0.03), matte('#e8e4dc', 0.5), [W * 0.27, 0.55, 0.02]);
  add(g, new THREE.SphereGeometry(0.012, 8, 6), metal('#c8a84a', 0.3), [W * 0.27 + 0.08, 0.27, 0.03]);
  for (const [wx, wy] of [[-W * 0.18, 0.4], [-W * 0.18, 1.2], [W * 0.27, 1.2]]) {
    add(g, new THREE.BoxGeometry(0.3, 0.4, 0.02), matte('#ece8e0', 0.5), [wx, wy, 0.005]);
    const lit = rand() < 0.3;
    add(g, new THREE.BoxGeometry(0.25, 0.35, 0.02), lit ? lamp('#ffcf8a', 0.9) : glass('#1e2630', 0.06), [wx, wy, 0.012], false);
    add(g, new THREE.BoxGeometry(0.27, 0.015, 0.03), matte('#ece8e0', 0.5), [wx, wy, 0.02]);
    add(g, new THREE.BoxGeometry(0.34, 0.03, 0.07), matte('#d8d4cc', 0.7), [wx, wy - 0.21, 0.03]);
  }
  // The front garden: wet slabs, a low brick wall with a gap for the gate.
  add(g, new THREE.BoxGeometry(W, 0.012, 0.9), matte('#6a6862', 0.35), [0, 0.006, 0.45], false).receiveShadow = true;
  const wallM = new THREE.MeshStandardMaterial({ map: bricks('#7a4e3c', k + 30), roughness: 0.8 });
  add(g, new THREE.BoxGeometry(W * 0.62, 0.22, 0.08), wallM, [-W * 0.19, 0.11, -FRONT + WALL]);
  add(g, new THREE.BoxGeometry(W * 0.12, 0.22, 0.08), wallM, [W * 0.44, 0.11, -FRONT + WALL]);
  for (const sx of [-0.19 * W * 2 + W * 0.31 - 0.31, 0.38]) add(g, new THREE.BoxGeometry(0.1, 0.26, 0.1), wallM, [sx, 0.13, -FRONT + WALL]);
  return g;
}
/** A gate: painted boards on a hinge at its left (x - 0.13), shut at 0. `swing(a)` opens it. */
function buildGate(colour) {
  const g = new THREE.Group(), leaf = group(g, [-0.12, 0, 0]);
  const m = paint(colour, { rough: 0.35, coat: 0.5 });
  for (let k = 0; k < 5; k++) add(leaf, new THREE.BoxGeometry(0.04, 0.2, 0.02), m, [0.025 + k * 0.05, 0.12, 0]);
  for (const y of [0.06, 0.18]) add(leaf, new THREE.BoxGeometry(0.24, 0.025, 0.025), m, [0.12, y, 0.015]);
  shadowAll(g);
  return Object.assign(g, { swing(a) { leaf.rotation.y = a; } });
}

export function buildStreet() {
  const g = new THREE.Group(), rand = rng(14);
  for (let k = 0; k < 14; k++) house(g, -6 + k * 1.0, k, rand);
  // Wet pavement, kerb, road: dark, shiny, with puddles.
  const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 2) % 1 < 0.03 || (v * 2) % 1 < 0.03; const s = e ? 0.6 : 0.88 + noise(u, v, 4, 10) * 0.16; return [96 * s, 98 * s, 102 * s]; }), { repeat: [18, 1.6] });
  add(g, new THREE.PlaneGeometry(18, KERB - WALL + 0.05).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.3, metalness: 0.05 }), [1, 0.002, (KERB + WALL) / 2], false).receiveShadow = true;
  add(g, new THREE.BoxGeometry(18, 0.05, 0.08), matte('#8a8a86', 0.5), [1, 0.0, KERB + 0.02]);
  const tarmac = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.85 + noise(u, v, 6, 18) * 0.22; return [52 * s, 54 * s, 58 * s]; }), { repeat: [20, 3] });
  add(g, new THREE.PlaneGeometry(18, 3.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tarmac, roughness: 0.22, metalness: 0.1 }), [1, -0.02, KERB + 1.62], false).receiveShadow = true;
  for (let k = 0; k < 9; k++) add(g, new THREE.PlaneGeometry(0.35, 0.04).rotateX(-Math.PI / 2), matte('#d8d6cc', 0.5), [-5 + k * 1.6, -0.018, KERB + 1.7], false);
  const puddleM = new THREE.MeshPhysicalMaterial({ color: '#2a3038', roughness: 0.04, metalness: 0.3, clearcoat: 1 });
  for (const [x, z, sx, sz] of [[0.9, 0.85, 0.5, 0.3], [2.3, 1.05, 0.7, 0.35], [-1.2, 0.95, 0.45, 0.28], [3.9, 0.8, 0.55, 0.3], [0.2, 0.0, 0.3, 0.18], [5.4, 1.0, 0.6, 0.32]]) add(g, new THREE.CircleGeometry(0.5, 28).rotateX(-Math.PI / 2).scale(sx * 2, 1, sz * 2), puddleM, [x, -0.016 + (z < KERB ? 0.02 : 0), z], false).receiveShadow = true;
  // Two lamp posts, still on at dawn.
  for (const x of [-1.6, 3.2]) {
    const p = group(g, [x, 0, KERB - 0.12]);
    add(p, new THREE.CylinderGeometry(0.02, 0.028, 1.9, 10), paint('#2a2e30', { rough: 0.4 }), [0, 0.95, 0]);
    add(p, new THREE.BoxGeometry(0.2, 0.04, 0.08), paint('#2a2e30', { rough: 0.4 }), [0, 1.9, 0.06]);
    add(p, new THREE.BoxGeometry(0.14, 0.02, 0.06), lamp('#ffd08a', 2.2), [0, 1.875, 0.08], false);
  }
  // A road sign at the kerb: the dump is miles away.
  const sign = group(g, [5.4, 0, KERB - 0.1]); // past the neighbours' bins
  add(sign, new THREE.CylinderGeometry(0.015, 0.015, 1.1, 8), metal('#9aa2ac', 0.4), [0, 0.55, 0]);
  add(sign, new THREE.BoxGeometry(0.5, 0.18, 0.02), paint('#1e5a3a', { rough: 0.4 }), [0, 1.05, 0.02]);
  const words = decal('DUMP 12 MILES →', 0.46, 0.12, { colour: '#ffffff', font: '800 130px "Arial Rounded MT Bold", Arial, sans-serif' }); words.position.set(0, 1.05, 0.032); sign.add(words);
  // A far row of houses across the road, lost in the rain.
  for (let k = 0; k < 12; k++) add(g, new THREE.BoxGeometry(0.98, 1.75, 0.6), matte(['#6a5a52', '#605248'][k % 2], 0.95), [-5 + k * 1.0, 0.875, 8.0]);
  g.traverse((o) => { if (o.isMesh && o.castShadow === false && o.receiveShadow === false) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
export { buildGate };

/* -------------------------------------------------------------- the build --- */

/**
 * The wheelie bin and everything bolted round it. Local frame: it travels towards -x (the handle and wheels are at -x,
 * so it is pulled that way); floor at y 0, the wheels' axle on the ground at the back.
 * Setters (p 0..1): umbrella, washer (the whole washing machine strapped on behind its handle... at +x), chair (an office
 * chair on castors at the front, -x), engine, shed (lowered over the chair), arm, skip (towed at +x), rubbish (bags
 * piled up out of the bin). Then lid(a), water(p), tilt(a) (rocked back on its wheels to be pulled), armPose(a, b),
 * spin(t) (the drum), roll(d).
 */
export const BIN = { W: 0.42, D: 0.38, H: 0.6 };
export function buildBin() {
  const g = new THREE.Group();
  const rock = group(g, [-BIN.W / 2, 0.07, 0]); // pivots on the axle when it is tipped back to pull
  const body = group(rock, [BIN.W / 2, -0.07, 0]);
  const green = plastic('#2f6a3c', 0.5), dark = plastic('#1e2a22', 0.55);
  // The body: tapered, wider at the top.
  const shape = new THREE.BoxGeometry(BIN.W, BIN.H, BIN.D, 1, 1, 1);
  { const pos = shape.attributes.position; for (let k = 0; k < pos.count; k++) { if (pos.getY(k) < 0) { pos.setX(k, pos.getX(k) * 0.86); pos.setZ(k, pos.getZ(k) * 0.86); } } shape.computeVertexNormals(); }
  // Open at the top (the box's +y face left out, the inside walls drawn), so the rain can be seen filling it.
  const inside = plastic('#24502e', 0.6); inside.side = THREE.DoubleSide;
  const hollow = add(body, shape, [green, green, new THREE.MeshBasicMaterial({ visible: false }), green, green, green], [0, BIN.H / 2 + 0.04, 0]);
  const innerShape = shape.clone(); innerShape.scale(0.94, 0.98, 0.94);
  add(body, innerShape, [inside, inside, new THREE.MeshBasicMaterial({ visible: false }), inside, inside, inside], [0, BIN.H / 2 + 0.05, 0]).material.forEach((m) => { m.side = THREE.BackSide; });
  for (let k = 0; k < 3; k++) add(body, new THREE.BoxGeometry(0.008, BIN.H * 0.75, 0.02), green, [BIN.W / 2 - 0.02 + k * 0.0, BIN.H * 0.45, -0.12 + k * 0.12]);
  // The rim: four strips round the open top.
  for (const s of [-1, 1]) { add(body, new THREE.BoxGeometry(BIN.W + 0.02, 0.03, 0.03), green, [0, BIN.H + 0.025, s * (BIN.D / 2 - 0.005)]); add(body, new THREE.BoxGeometry(0.03, 0.03, BIN.D + 0.02), green, [s * (BIN.W / 2 - 0.005), BIN.H + 0.025, 0]); }
  // The handle across the back (-x), the two wheels under it.
  bar(body, [-BIN.W / 2 - 0.035, BIN.H - 0.02, -0.15], [-BIN.W / 2 - 0.035, BIN.H - 0.02, 0.15], 0.025, dark, true);
  for (const s of [-1, 1]) bar(body, [-BIN.W / 2, BIN.H - 0.04, s * 0.15], [-BIN.W / 2 - 0.035, BIN.H - 0.02, s * 0.15], 0.02, dark);
  const wheels = [-1, 1].map((s) => { const w = group(body, [-BIN.W / 2 + 0.01, 0.07, s * (BIN.D / 2 + 0.02)]); add(w, new THREE.CylinderGeometry(0.07, 0.07, 0.04, 22).rotateX(Math.PI / 2), rubber()); add(w, new THREE.CylinderGeometry(0.03, 0.03, 0.045, 10).rotateX(Math.PI / 2), dark); return w; });
  add(body, new THREE.CylinderGeometry(0.012, 0.012, BIN.D + 0.06, 8).rotateX(Math.PI / 2), metal('#5a6068'), [-BIN.W / 2 + 0.01, 0.07, 0]);
  // The lid, hinged at the back edge.
  const lidHinge = group(body, [-BIN.W / 2 - 0.01, BIN.H + 0.045, 0]);
  add(lidHinge, new THREE.BoxGeometry(BIN.W + 0.04, 0.025, BIN.D + 0.04), dark, [BIN.W / 2 + 0.01, 0.01, 0]);
  add(lidHinge, new THREE.BoxGeometry(0.03, 0.02, 0.2), dark, [BIN.W + 0.02, 0.0, 0]);
  // Rain water inside, rising; rubbish bags piled up out of the top.
  const water = add(body, new THREE.BoxGeometry(BIN.W - 0.04, 0.01, BIN.D - 0.04), new THREE.MeshPhysicalMaterial({ color: '#4a6070', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }), [0, 0.1, 0], false);
  const bags = group(body, [0, BIN.H, 0]);
  const rand = rng(23);
  for (let k = 0; k < 9; k++) add(bags, new THREE.SphereGeometry(0.09 + rand() * 0.04, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#1a1c20', roughness: 0.25, clearcoat: 0.6 }), [(rand() - 0.5) * 0.3, 0.04 + (k / 9) * 0.35 + rand() * 0.05, (rand() - 0.5) * 0.26]).scale.set(1, 0.8, 1);

  /* the garden umbrella, taped to the handle, over the bin and whoever pulls it */
  // On the bin's side, away from Bodge, the rubbish and the arm; tall, so the canopy clears the shed, the bags and a
  // bin being tipped (it first stood at the handle, and its pole ran through Bodge's head).
  const brolly = group(body, [0.25, BIN.H - 0.15, -BIN.D / 2 - 0.035]); // the back corner: a bin being tipped passes under it
  bar(brolly, [0, -0.2, 0], [0.0, 1.25, 0.05], 0.025, metal('#d8dce0', 0.3), true);
  const stripes = tex(256, 32, (ctx, w, h) => { for (let k = 0; k < 16; k++) { ctx.fillStyle = k % 2 ? '#f4efe4' : '#c8302a'; ctx.fillRect((k * w) / 16, 0, w / 16 + 1, h); } });
  const canopy = add(brolly, new THREE.ConeGeometry(0.62, 0.22, 16, 1, true), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.6, side: THREE.DoubleSide }), [0.0, 1.16, 0.12]);
  add(brolly, new THREE.SphereGeometry(0.02, 8, 6), metal('#d8dce0'), [0.0, 1.28, 0.12]);
  for (const y of [-0.12, 0.05]) add(brolly, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), metal('#b8bcc0', 0.6), [0.0, y, 0]);

  /* a whole washing machine strapped on the front (+x), its belt to the wheels' axle */
  const washer = group(body, [BIN.W / 2 + 0.17, 0.0, 0]);
  add(washer, new THREE.BoxGeometry(0.3, 0.34, 0.32), paint('#f2f2ee', { rough: 0.3, coat: 0.6 }), [0, 0.2, 0]);
  add(washer, new THREE.TorusGeometry(0.085, 0.016, 10, 28).rotateY(Math.PI / 2), metal('#c8ccd0', 0.3), [0.152, 0.2, 0]);
  const drum = group(washer, [0.15, 0.2, 0]);
  add(drum, new THREE.CircleGeometry(0.075, 28).rotateY(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#7aa0c0', roughness: 0.05, transparent: true, opacity: 0.6, clearcoat: 1 }), [0.004, 0, 0], false);
  for (let k = 0; k < 3; k++) add(drum, new THREE.BoxGeometry(0.004, 0.12, 0.02), matte('#e8e8e8'), [0.002, 0, 0]).rotation.x = (k * Math.PI) / 3;
  add(washer, new THREE.BoxGeometry(0.06, 0.03, 0.005), matte('#3a3e44'), [0.152, 0.34, -0.09]);
  add(washer, new THREE.CylinderGeometry(0.015, 0.015, 0.012, 14).rotateZ(Math.PI / 2), metal('#9aa2ac'), [0.155, 0.34, 0.1]);
  for (const s of [-1, 1]) add(washer, new THREE.BoxGeometry(0.34, 0.025, 0.006), matte('#e8b020', 0.6), [-0.02, 0.26, s * 0.162]);
  add(washer, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.15, 0.1, 0.17), new THREE.Vector3(-0.35, 0.08, 0.22), new THREE.Vector3(-BIN.W - 0.15, 0.07, 0.22)]), 16, 0.008, 6), rubber('#1a1a1a'));

  /* the office chair on castors at the back of the bin (-x, where it is going), a steering wheel before it */
  const chair = group(g, [-BIN.W / 2 - 0.33, 0, 0]);
  const blackF = plastic('#22262c', 0.5);
  add(chair, new THREE.BoxGeometry(0.22, 0.05, 0.22), plastic('#2a3a5a', 0.6), [0, 0.24, 0]);
  add(chair, new THREE.BoxGeometry(0.04, 0.24, 0.2), plastic('#2a3a5a', 0.6), [0.12, 0.38, 0]);
  add(chair, new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), metal('#9aa2ac'), [0, 0.15, 0]);
  for (let k = 0; k < 5; k++) { const a = (k * Math.PI * 2) / 5; bar(chair, [0, 0.07, 0], [Math.cos(a) * 0.14, 0.04, Math.sin(a) * 0.14], 0.02, blackF); add(chair, new THREE.SphereGeometry(0.022, 10, 8), blackF, [Math.cos(a) * 0.14, 0.022, Math.sin(a) * 0.14]); }
  bar(chair, [0.1, 0.24, 0], [BIN.W * 0.3, 0.3, 0], 0.025, metal('#9aa2ac'), true);
  const steer = group(chair, [-0.14, 0.3, 0]);
  bar(steer, [0, -0.3, 0], [0.04, 0.12, 0], 0.016, metal('#9aa2ac'), true);
  const wheelS = add(steer, new THREE.TorusGeometry(0.06, 0.009, 8, 24), rubber('#1a1a1a'), [0.045, 0.13, 0]);
  wheelS.rotation.y = Math.PI / 2; wheelS.rotation.x = 0.5;

  /* the big engine on the front of the washing machine (+x): a red block, chrome exhausts, a fan belt */
  const engine = group(body, [BIN.W / 2 + 0.17, 0.34, 0]); // sat on top of the washing machine
  add(engine, new THREE.BoxGeometry(0.2, 0.2, 0.28), paint('#c8302a', { rough: 0.3, coat: 0.7 }), [0, 0.14, 0]);
  add(engine, new THREE.BoxGeometry(0.22, 0.05, 0.3), metal('#9aa2ac', 0.3), [0, 0.26, 0]);
  for (let k = 0; k < 4; k++) add(engine, new THREE.CylinderGeometry(0.022, 0.022, 0.06, 12), metal('#c8ccd0', 0.25), [-0.05 + (k % 2) * 0.1, 0.3, -0.08 + Math.floor(k / 2) * 0.16]);
  const pipes = [-1, 1].map((s) => bar(engine, [0.06, 0.25, s * 0.13], [0.08, 0.6, s * 0.13], 0.03, metal('#d8dce0', 0.2), true));
  for (let k = 0; k < 6; k++) add(engine, new THREE.BoxGeometry(0.004, 0.16, 0.24), metal('#7a8088'), [0.1 + 0.004, 0.13, 0]).position.x = 0.1 + k * 0.0;
  add(engine, new THREE.CylinderGeometry(0.03, 0.03, 0.03, 4).rotateX(Math.PI / 2), rubber('#1a1a1a'), [0.1, 0.08, 0.16]);
  for (const s of [-1, 1]) add(engine, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20).rotateX(Math.PI / 2), rubber(), [0.04, 0.06, s * 0.17]);

  /* the garden shed, lowered over the chair: plank walls, a felt roof, a front window, a door on the side */
  const shed = group(g, [-BIN.W / 2 - 0.33, 0, 0]);
  const plank = wood('#9a7048', { repeat: [1, 3], coat: 0.15, seed: 4 });
  const SW = 0.42, SH = 0.82, SD = 0.46; // tall enough that his whole head shows in the windows
  const shedBody = group(shed);
  add(shedBody, new THREE.BoxGeometry(0.02, SH, SD), plank, [SW / 2, SH / 2 + 0.05, 0]);
  for (const s of [-1, 1]) add(shedBody, new THREE.BoxGeometry(SW, SH, 0.02), plank, [0, SH / 2 + 0.05, s * SD / 2]);
  // The front (-x) has a big window; the near side (+z) a window too, so Bodge can be seen at the wheel.
  add(shedBody, new THREE.BoxGeometry(0.02, 0.3, SD), plank, [-SW / 2, 0.2, 0]);
  add(shedBody, new THREE.BoxGeometry(0.02, 0.1, SD), plank, [-SW / 2, SH, 0]);
  const pane = new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0.03, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  add(shedBody, new THREE.PlaneGeometry(SD - 0.04, 0.42).rotateY(Math.PI / 2), pane, [-SW / 2, 0.56, 0], false).renderOrder = 3;
  for (const y of [0.35, 0.77]) add(shedBody, new THREE.BoxGeometry(0.03, 0.03, SD + 0.01), matte('#ece8e0', 0.5), [-SW / 2 - 0.005, y, 0]);
  const roof = group(shedBody, [0, SH + 0.05, 0]);
  for (const s of [-1, 1]) { const r = add(roof, new THREE.BoxGeometry(SW + 0.1, 0.02, SD / 2 + 0.08), matte('#2a2a2e', 0.7), [0, 0.06, s * (SD / 4 + 0.02)]); r.rotation.x = s * 0.45; }
  // The wall that faces the camera on the road (-z for it) gets a window: four strips round a pane.
  shedBody.children.filter((o) => o.position.z === -SD / 2).forEach((o) => { o.visible = false; });
  add(shedBody, new THREE.BoxGeometry(SW, 0.3, 0.02), plank, [0, 0.2, -SD / 2]);
  add(shedBody, new THREE.BoxGeometry(SW, 0.1, 0.02), plank, [0, SH, -SD / 2]);
  for (const s of [-1, 1]) add(shedBody, new THREE.BoxGeometry(0.08, 0.42, 0.02), plank, [s * (SW / 2 - 0.04), 0.56, -SD / 2]);
  add(shedBody, new THREE.PlaneGeometry(SW - 0.16, 0.42), pane, [0, 0.56, -SD / 2], false).renderOrder = 3;

  /* the arm: a stepladder boom pivoting on top of the bin, a garden fork for a grab on the end */
  // On the bin's +z side, which faces the kerb when it drives along the road (+x in the street is -x for it).
  const armBase = group(body, [0.05, BIN.H + 0.06, BIN.D / 2 - 0.02]);
  add(armBase, new THREE.CylinderGeometry(0.05, 0.06, 0.06, 14), metal('#5a6068', 0.35), [0, 0.03, 0]);
  const boom = group(armBase, [0, 0.06, 0]);
  const alu = metal('#c8ccd2', 0.3);
  for (const s of [-1, 1]) bar(boom, [s * 0.04, 0, 0], [s * 0.04, 0, 0.7], 0.022, alu);
  for (let k = 1; k < 6; k++) add(boom, new THREE.BoxGeometry(0.08, 0.016, 0.016), alu, [0, 0, k * 0.12]);
  const grab = group(boom, [0, 0, 0.7]);
  bar(grab, [0, 0, 0], [0, -0.16, 0], 0.025, wood('#a87a48'), true);
  for (let k = 0; k < 4; k++) bar(grab, [-0.06 + k * 0.04, -0.16, 0], [-0.06 + k * 0.04, -0.28, 0.02], 0.01, metal('#9aa2ac', 0.3), true);
  add(grab, new THREE.BoxGeometry(0.16, 0.02, 0.025), metal('#9aa2ac', 0.3), [0, -0.16, 0]);

  /* the skip, towed behind (+x) on a bar */
  const skip = group(g, [BIN.W / 2 + 1.0, 0, 0]); // clear of the washing machine
  const skipM = paint('#f2b81a', { rough: 0.4, coat: 0.4, grime: 0.35 });
  const skipShape = new THREE.BoxGeometry(0.7, 0.32, 0.48);
  { const pos = skipShape.attributes.position; for (let k = 0; k < pos.count; k++) if (pos.getY(k) > 0) pos.setX(k, pos.getX(k) * 1.25); skipShape.computeVertexNormals(); }
  add(skip, skipShape, skipM, [0, 0.27, 0]);
  add(skip, new THREE.BoxGeometry(0.72, 0.01, 0.44), matte('#1a1a1a', 0.8), [0, 0.42, 0]);
  for (const s of [-1, 1]) for (const x of [-0.2, 0.2]) add(skip, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 18).rotateX(Math.PI / 2), rubber(), [x, 0.06, s * 0.24]);
  bar(skip, [-0.35, 0.12, 0], [-0.66, 0.12, 0], 0.03, metal('#5a6068', 0.35));
  const skipLoad = group(skip, [0, 0.42, 0]);
  for (let k = 0; k < 10; k++) add(skipLoad, new THREE.SphereGeometry(0.08 + rand() * 0.04, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#1a1c20', roughness: 0.25, clearcoat: 0.6 }), [(rand() - 0.5) * 0.5, rand() * 0.06, (rand() - 0.5) * 0.3]).scale.set(1, 0.7, 1);
  const beacon = group(shed, [0, SH + 0.15, 0]);
  const beaconM = new THREE.MeshStandardMaterial({ color: '#ff9a1a', emissive: '#ff8000', emissiveIntensity: 0.2, roughness: 0.3 });
  add(beacon, new THREE.CylinderGeometry(0.035, 0.04, 0.05, 16), beaconM, [0, 0.025, 0]);
  const glow = new THREE.PointLight('#ff9a2a', 0, 1.2, 2); glow.position.set(0, 0.04, 0); beacon.add(glow);
  shadowAll(g);

  const parts = { brolly, washer, chair, engine, shed, armBase, skip, bags, beacon };
  return Object.assign(g, {
    rock, body, lidHinge, boom, grab, drum, skipLoad, wheels, SH, SD, SW,
    umbrella(p) { show(brolly, p); },
    washer(p) { show(washer, p); },
    chair(p) { show(chair, p); },
    engine(p) { show(engine, p); },
    shed(p) { shed.visible = p > 0.001; shed.position.y = (1 - (p >= 1 ? 1 : springIn(clamp(p)))) * 0.9; },
    arm(p) { show(armBase, p); },
    skip(p) { show(skip, p); },
    beacon(p) { show(beacon, p); },
    flash(t, on) { const f = on ? 0.5 + 0.5 * Math.sin(t * 12) : 0; beaconM.emissiveIntensity = 0.2 + 2.8 * f * f; glow.intensity = on ? 0.8 * f * f : 0; },
    rubbish(p) { bags.visible = p > 0.01; bags.children.forEach((b, k) => { b.visible = k < p * bags.children.length; }); },
    skipFill(p) { skipLoad.visible = p > 0.01; skipLoad.children.forEach((b, k) => { b.visible = k < p * skipLoad.children.length; }); },
    lid(a) { lidHinge.rotation.z = a; },
    water(p) { water.visible = p > 0.01; water.position.y = 0.08 + p * (BIN.H - 0.14); },
    tilt(a) { rock.rotation.z = -a; },
    armPose(swing, lift) { boom.rotation.set(lift, swing, 0, 'YXZ'); },
    spin(t) { drum.rotation.x = t * 14; },
    roll(d) { wheels.forEach((w) => { w.rotation.z = d / 0.07; }); },
    exhausts() { g.updateMatrixWorld(true); return pipes.map((p) => p.localToWorld(new THREE.Vector3(0, 0.5 * p.geometry.parameters.height, 0))); },
    reset() { Object.values(parts).forEach((o) => { o.visible = false; o.scale.setScalar(1); }); shed.position.y = 0; this.lid(0); this.water(0); this.tilt(0); this.armPose(0, 0); this.rubbish(0); this.skipFill(0); this.flash(0, false); this.roll(0); },
  });
}

/** Someone else's wheelie bin at the kerb, for the arm to empty. Same shape, another colour. */
export function buildOtherBin(colour, lidColour) {
  const g = new THREE.Group();
  const shape = new THREE.BoxGeometry(BIN.W * 0.95, BIN.H * 0.95, BIN.D * 0.95);
  { const pos = shape.attributes.position; for (let k = 0; k < pos.count; k++) if (pos.getY(k) < 0) { pos.setX(k, pos.getX(k) * 0.86); pos.setZ(k, pos.getZ(k) * 0.86); } shape.computeVertexNormals(); }
  add(g, shape, plastic(colour, 0.5), [0, BIN.H * 0.475 + 0.04, 0]);
  add(g, new THREE.BoxGeometry(BIN.W, 0.025, BIN.D), plastic(lidColour, 0.5), [0, BIN.H * 0.95 + 0.055, 0]);
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.065, 0.065, 0.04, 18).rotateX(Math.PI / 2), rubber(), [-BIN.W * 0.45, 0.065, s * BIN.D * 0.5]);
  shadowAll(g);
  return g;
}

/** The council's bin lorry, pulling away at the end of the street. Faces +x. */
export function buildLorry() {
  const g = new THREE.Group();
  // Matte: glossy paint caught the bright horizon and washed the whole side out.
  const white = matte('#d8dcde', 0.75), green = matte('#2f6a3e', 0.75);
  const grey = paint('#3a3e44', { rough: 0.5 });
  add(g, new THREE.BoxGeometry(2.4, 0.12, 0.7), grey, [-0.1, 0.32, 0]);
  add(g, new THREE.BoxGeometry(1.5, 0.9, 0.85), green, [-0.25, 0.83, 0]);
  // The rear hopper, sloped, with its dark mouth; the cab, with a windscreen and side windows.
  const hopper = add(g, new THREE.BoxGeometry(0.45, 0.85, 0.85), green, [-1.2, 0.78, 0]); hopper.rotation.z = -0.25;
  add(g, new THREE.BoxGeometry(0.02, 0.4, 0.7), matte('#121416', 0.9), [-1.46, 0.62, 0]).rotation.z = -0.25;
  add(g, new THREE.BoxGeometry(0.5, 0.72, 0.84), white, [0.78, 0.7, 0]);
  add(g, new THREE.BoxGeometry(0.02, 0.3, 0.72), glass('#1a2630', 0.05), [1.035, 0.85, 0]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.3, 0.26, 0.02), glass('#1a2630', 0.05), [0.8, 0.86, s * 0.425]);
  for (const s of [-1, 1]) { add(g, new THREE.BoxGeometry(0.02, 0.14, 0.04), lamp('#ff2a1a', 2), [-1.5, 0.5, s * 0.36], false); add(g, new THREE.BoxGeometry(1.5, 0.06, 0.012), matte('#f2f2f2', 0.5), [-0.25, 1.0, s * 0.43]); }
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(1.5, 0.08, 0.02), paint('#f2b81a', { rough: 0.4 }), [-0.25, 0.45, s * 0.43]);
  for (const x of [0.75, -0.35, -0.8]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.17, 0.17, 0.12, 22).rotateX(Math.PI / 2), rubber(), [x, 0.17, s * 0.4]);
    add(g, new THREE.BoxGeometry(0.1, 0.04, 0.12), lamp('#ff9a1a', 2.5), [0.78, 1.08, 0], false);
  shadowAll(g);
  return g;
}

/* ----------------------------------------------------------------- effects --- */

/** Rain: thin streaks falling through a box round `centre`. `fall(t, centre)`. */
export function buildRain(n = 900) {
  const geo = new THREE.BoxGeometry(0.0035, 0.1, 0.0035);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: '#c8d4e0', transparent: true, opacity: 0.45, depthWrite: false }), n);
  const rand = rng(61), seeds = Array.from({ length: n }, () => [rand(), rand(), rand(), rand()]);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.12)), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3();
  mesh.frustumCulled = false;
  return Object.assign(mesh, {
    fall(t, centre, size = [4.5, 2.6, 3.5]) {
      seeds.forEach(([a, b, c, sp], k) => {
        const y = 2.6 - ((t * (2.4 + sp * 0.8) + b * 9) % 2.6);
        P.set(centre.x + (a - 0.5) * size[0] - (2.6 - y) * 0.12, y, centre.z + (c - 0.5) * size[2]);
        M.compose(P, Q, S); mesh.setMatrixAt(k, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/** Splashes: little arcs of drops thrown up from the wheels, or bouncing off Bodge. `set(k, pos)`; `clear()`. */
export function buildSplash(n = 60) {
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.008, 6, 5), new THREE.MeshPhysicalMaterial({ color: '#d8e8f4', roughness: 0.05, transmission: 0.2, clearcoat: 1, transparent: true, opacity: 0.85 }), n);
  const M = new THREE.Matrix4(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  return Object.assign(mesh, { n, clear() { for (let k = 0; k < n; k++) mesh.setMatrixAt(k, Z); mesh.instanceMatrix.needsUpdate = true; }, set(k, pos, s = 1) { M.makeScale(s, s * 1.4, s).setPosition(pos); mesh.setMatrixAt(k, M); mesh.instanceMatrix.needsUpdate = true; } });
}

/** Puffs of exhaust smoke. */
const puffTex = once('puff', () => tex(64, 64, (ctx, w, h) => { const r = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.5, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = r; ctx.fillRect(0, 0, w, h); }));
export function buildPuffs(n, colour) {
  const g = new THREE.Group();
  const sprites = Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: colour, transparent: true, depthWrite: false, opacity: 0 })); g.add(s); return s; });
  return Object.assign(g, { n, clear() { sprites.forEach((s) => { s.visible = false; }); }, set(k, pos, size, op) { const s = sprites[k]; s.visible = op > 0.01; s.position.copy(pos); s.scale.setScalar(size); s.material.opacity = op; } });
}

/** A burst of little stars, for each new part. */
export function buildSparkle(n = 16) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p, r = 0.3) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(r * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}

/** Drops running off a soaked head. `drip(t, on)`. */
export function buildDrips() {
  const g = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: 0.05, transmission: 0.3, clearcoat: 1 });
  const drops = Array.from({ length: 7 }, (_, k) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), m); d.scale.set(1, 1.6, 1); d.userData = { a: k * 0.9, k }; g.add(d); return d; });
  return Object.assign(g, { drip(t, on) { g.visible = on; drops.forEach((d) => { const { a, k } = d.userData; const p = (t * 1.3 + k * 0.19) % 1; d.position.set(Math.cos(a) * 0.15, 0.12 - p * 0.32, Math.sin(a) * 0.1 + 0.03); d.visible = p < 0.9; }); } });
}
