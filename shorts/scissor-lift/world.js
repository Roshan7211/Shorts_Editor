/*
 * The place and the build of "Bodge builds a scissor lift" (Watch It Change #2). A bright, sunny kitchen with a tall
 * cottage-style dresser along the left wall: the biscuit tin on its top open shelf, a cupboard above that, and the
 * new packet of biscuits lying on top of the cupboard (there from the first frame, for whoever looks).
 *
 * The build gains parts as the script asks, each assembled on screen: a stepladder (buildLadder); then the lift
 * (buildLift) where it is built, a bay along: a platform on four legs; the legs swapped for a chassis and three
 * stages of scissor arms with a hand crank; a hydraulic ram and a foot pump; an electric motor, a battery, a cable
 * and a control box; wheels; four fold-out outrigger legs; guard rails, an orange beacon and the beeper; and, for the
 * reveal, hazard stripes and a load plate. Every setter takes p, 0 (not there) to 1 (fitted). No brands anywhere.
 *
 * Units: Bodge is about 0.62 tall. The floor is y 0; the left wall is at x -0.9 and the dresser's front at x -0.56,
 * running along z; the back wall (counter, sink, window) at z -1.5. The camera looks in from +x +z.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, once, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { clamp, rng } from './common3d.js';

export const LEFT = -0.9, BACK = -1.5, CEIL = 2.3;
/** The dresser: its front, its bays (centres along z) and the heights of its shelves (the top of each board). */
export const DX = -0.56, BAYS = [-0.95, -0.25, 0.45], SHELVES = [0.06, 0.36, 0.66, 0.96, 1.26], CUP = [1.4, 1.86], DTOP = 1.92;
export const TIN = new THREE.Vector3(DX + 0.13, SHELVES[4], BAYS[2] + 0.04);
export const PACKET = new THREE.Vector3(DX + 0.16, DTOP, BAYS[2] + 0.02);

const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
/** A part that grows into place: scale from nothing with a little overshoot. */
export const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
const show = (o, p, base = 1) => { o.visible = p > 0.001; o.scale.setScalar(base * springIn(clamp(p))); };
/** A box from a to b along one axis (for rails, bars and posts). */
function bar(parent, a, b, thick, material) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const m = add(parent, new THREE.BoxGeometry(thick, d.length(), thick), material, A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

function plaster(colour, repeat = [1, 1]) {
  const c = new THREE.Color(colour);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.96 + (noise(u, v, 5, 4) - 0.5) * 0.07; return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s]; }), { repeat });
}
/** White metro tiles with grey grout, for the splashback. */
function metro(repeat) {
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const row = Math.floor(v * 8), off = row % 2 ? 0.5 : 0, fu = (u * 4 + off) % 1, fv = (v * 8) % 1;
    if (fu < 0.04 || fv < 0.08) return [188, 186, 180];
    const s = 0.97 + noise(u * 3, v * 3, 3, 4) * 0.05 - (fv > 0.85 ? 0.04 : 0);
    return [246 * s, 246 * s, 242 * s];
  }), { repeat });
}
/** Oak floorboards running across the room. */
function boards() {
  const rand = rng(21), tone = Array.from({ length: 64 }, () => 0.84 + rand() * 0.2);
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const row = Math.floor(v * 8), off = (row * 0.37) % 1, fu = (u * 2 + off) % 1, fv = (v * 8) % 1;
    if (fv < 0.03 || fu < 0.006) return [86, 60, 40];
    const grain = 0.92 + 0.08 * Math.sin((v * 8 + noise(u * 4, v * 30, 3, 8) * 0.6) * 40);
    const s = tone[(row * 7 + Math.floor(u * 2 + off)) % 64] * grain;
    return [196 * s, 150 * s, 104 * s];
  }), { repeat: [5, 5] });
}

/* ---------------------------------------------------------------- kitchen --- */

/** A jar of something: glass, coloured contents, a lid. */
function jar(parent, [x, y, z], fill, lid, r = 0.035, h = 0.1) {
  const g = group(parent, [x, y, z]);
  add(g, new THREE.CylinderGeometry(r * 0.92, r * 0.92, h * 0.78, 18), matte(fill, 0.6), [0, h * 0.4, 0]);
  add(g, new THREE.CylinderGeometry(r, r, h, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.05, transparent: true, opacity: 0.25, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide }), [0, h / 2, 0], false);
  add(g, new THREE.CylinderGeometry(r * 1.02, r * 1.02, h * 0.16, 20), paint(lid, { rough: 0.35 }), [0, h + h * 0.06, 0]);
  return g;
}
/** A tin can with a plain painted label. */
function can(parent, [x, y, z], label, r = 0.03, h = 0.085) {
  const g = group(parent, [x, y, z]);
  add(g, new THREE.CylinderGeometry(r, r, h * 0.8, 20), matte(label, 0.55), [0, h / 2, 0]);
  for (const yy of [0.03 * h, h * 0.97]) add(g, new THREE.CylinderGeometry(r * 0.98, r * 0.98, h * 0.12, 20), metal('#c8ccd4', 0.25), [0, yy, 0]);
  return g;
}
/** A packet or box standing up, a plain colour with a white band. */
function box(parent, [x, y, z], colour, [w, h, d] = [0.07, 0.15, 0.04]) {
  const g = group(parent, [x, y, z]);
  add(g, new THREE.BoxGeometry(d, h, w), matte(colour, 0.6), [0, h / 2, 0]);
  add(g, new THREE.BoxGeometry(d + 0.002, h * 0.18, w + 0.002), matte('#fbf6ec', 0.6), [0, h * 0.62, 0]);
  return g;
}
/** A potted herb or trailing plant. */
function plant(parent, [x, y, z], pot = '#c8643a', scale = 1, trail = false) {
  const g = group(parent, [x, y, z]);
  g.scale.setScalar(scale);
  add(g, new THREE.CylinderGeometry(0.045, 0.035, 0.07, 18), matte(pot, 0.75), [0, 0.035, 0]);
  const rand = rng(Math.round(x * 100 + z * 37));
  for (let k = 0; k < 9; k++) add(g, new THREE.SphereGeometry(0.022 + rand() * 0.012, 10, 8), matte(['#4a9a3a', '#5aae4a', '#3f8a32'][k % 3], 0.7), [(rand() - 0.5) * 0.07, 0.085 + rand() * 0.05, (rand() - 0.5) * 0.07]).scale.set(1, 0.7, 1);
  if (trail) for (let k = 0; k < 6; k++) add(g, new THREE.SphereGeometry(0.016, 8, 6), matte('#4a9a3a', 0.7), [0.03 + k * 0.004, 0.05 - k * 0.025, (k % 2 ? 1 : -1) * 0.02]);
  return g;
}

/** The biscuit tin: blue with gold rims, a lid that comes off, a few crumbs inside. Front faces +x. */
export function buildTin() {
  const g = new THREE.Group();
  const blue = paint('#2a5aa8', { rough: 0.25, coat: 0.9 }), gold = metal('#d8b04a', 0.25);
  const R = 0.075, H = 0.1;
  add(g, new THREE.CylinderGeometry(R, R, H, 36, 1, true), blue, [0, H / 2, 0]).material.side = THREE.DoubleSide;
  add(g, new THREE.CylinderGeometry(R, R, 0.006, 36), metal('#9aa2ac', 0.4), [0, 0.003, 0]);
  add(g, new THREE.TorusGeometry(R, 0.004, 6, 36).rotateX(Math.PI / 2), gold, [0, 0.008, 0]);
  // The lid is hinged at the back (-x), so it flips open and stays with the tin when it's turned over.
  const lid = group(g, [-R - 0.004, H, 0]);
  add(lid, new THREE.CylinderGeometry(R + 0.004, R + 0.004, 0.022, 36), blue, [R + 0.004, 0.008, 0]);
  add(lid, new THREE.TorusGeometry(R + 0.004, 0.004, 6, 36).rotateX(Math.PI / 2), gold, [R + 0.004, 0.019, 0]);
  add(lid, new THREE.TorusGeometry(R + 0.004, 0.004, 6, 36).rotateX(Math.PI / 2), gold, [R + 0.004, -0.002, 0]);
  add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.04, 8).rotateX(Math.PI / 2), gold, [-R - 0.004, H, 0]);
  const word = decal('BISCUITS', 0.12, 0.035, { colour: '#ffe9a8', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' });
  word.position.set(R + 0.002, H * 0.55, 0); word.rotation.y = Math.PI / 2; g.add(word);
  const crumbs = group(g);
  const rand = rng(8);
  for (let k = 0; k < 7; k++) add(crumbs, new THREE.IcosahedronGeometry(0.006 + rand() * 0.004, 0), matte('#c89a5a', 0.8), [(rand() - 0.5) * 0.08, 0.01, (rand() - 0.5) * 0.08], false);
  shadowAll(g);
  return Object.assign(g, {
    R, H, crumbs,
    /** The lid flipped open on its hinge by p. */
    lidOff(p) { lid.rotation.z = 1.9 * p; },
  });
}

/** The new packet of biscuits, a red wrapped roll, lying on top of the cupboard. */
function buildPacket() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.2, 24).rotateX(Math.PI / 2), paint('#d83a32', { rough: 0.3, coat: 0.8 }), [0, 0.04, 0]);
  for (const sz of [-1, 1]) add(g, new THREE.ConeGeometry(0.03, 0.03, 12).rotateX(sz * Math.PI / 2), paint('#d83a32', { rough: 0.35 }), [0, 0.04, sz * 0.11]);
  add(g, new THREE.CylinderGeometry(0.0405, 0.0405, 0.06, 24, 1, true).rotateX(Math.PI / 2), matte('#ffe9a8', 0.5), [0, 0.04, 0]);
  const w = decal('BISCUITS', 0.07, 0.022, { colour: '#c8281e', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' });
  w.position.set(0.041, 0.04, 0); w.rotation.y = Math.PI / 2; g.add(w);
  shadowAll(g);
  return g;
}

/** The dresser: three bays of open shelves stocked with jars, tins and packets; a cupboard over them. */
function buildDresser() {
  const g = new THREE.Group();
  const sage = paint('#a8c4b0', { rough: 0.5, coat: 0.3, grime: 0.15 }), oak = wood('#b0844e', { repeat: [3, 1], coat: 0.4, seed: 7 });
  const D = DX - LEFT, Z0 = -1.3, Z1 = 0.8, cx = (LEFT + DX) / 2;
  // Back board, end panels and the two dividers between the bays.
  add(g, new THREE.BoxGeometry(0.02, DTOP, Z1 - Z0), matte('#e8ece0', 0.8), [LEFT + 0.02, DTOP / 2, (Z0 + Z1) / 2]);
  for (const z of [Z0, -0.6, 0.1, Z1]) add(g, new THREE.BoxGeometry(D, DTOP, 0.035), sage, [cx, DTOP / 2, z]);
  // The shelves, oak, and the plinth.
  SHELVES.forEach((y) => add(g, new THREE.BoxGeometry(D - 0.01, 0.03, Z1 - Z0), oak, [cx, y - 0.015, (Z0 + Z1) / 2]));
  add(g, new THREE.BoxGeometry(D + 0.01, 0.045, Z1 - Z0 + 0.03), sage, [cx, 0.022, (Z0 + Z1) / 2]);
  // The cupboard over the top shelf: a frame and two panelled doors a bay, with knobs; a cornice on top.
  add(g, new THREE.BoxGeometry(D, 0.03, Z1 - Z0 + 0.03), sage, [cx, CUP[0] - 0.015, (Z0 + Z1) / 2]);
  BAYS.forEach((bz) => [-1, 1].forEach((s) => {
    const dz = bz + s * 0.17;
    add(g, new THREE.BoxGeometry(0.025, CUP[1] - CUP[0] - 0.02, 0.33), sage, [DX + 0.012, (CUP[0] + CUP[1]) / 2, dz]);
    add(g, new THREE.BoxGeometry(0.01, CUP[1] - CUP[0] - 0.12, 0.25), paint('#b8d2be', { rough: 0.45 }), [DX + 0.028, (CUP[0] + CUP[1]) / 2, dz]);
    add(g, new THREE.SphereGeometry(0.012, 10, 8), metal('#d8b04a', 0.3), [DX + 0.04, (CUP[0] + CUP[1]) / 2, bz + s * 0.03]);
  }));
  add(g, new THREE.BoxGeometry(D + 0.06, 0.06, Z1 - Z0 + 0.1), sage, [cx + 0.03, DTOP - 0.03, (Z0 + Z1) / 2]);
  add(g, new THREE.BoxGeometry(D + 0.08, 0.02, Z1 - Z0 + 0.12), sage, [cx + 0.04, DTOP - 0.07, (Z0 + Z1) / 2]);
  // A scalloped valance along each shelf front, as cottage dressers have.
  SHELVES.slice(1).forEach((y) => { for (let z = Z0 + 0.04; z < Z1 - 0.02; z += 0.06) add(g, new THREE.SphereGeometry(0.014, 8, 6), sage, [DX + 0.002, y - 0.035, z]).scale.set(0.4, 1, 1.6); });
  // What is on the shelves. The tin's bay, top shelf, keeps a little room either side of it.
  const rand = rng(41);
  const fills = ['#e8504a', '#f2b81a', '#8a5a3a', '#f4ead8', '#6aa04a', '#d87a2a', '#5a3a2a', '#f8e0a0'];
  const lids = ['#e8504a', '#2a5a9a', '#f2c21a', '#ffffff', '#2a8a5a'];
  const labels = ['#e8504a', '#3a7ad8', '#2fa86a', '#f2b81a', '#8d5bd6', '#e87a2a'];
  const boxes = ['#3a7ad8', '#f2b81a', '#e8504a', '#2fa86a', '#f4a0b8', '#8d5bd6'];
  SHELVES.forEach((y, s) => BAYS.forEach((bz, b) => {
    let z = bz - 0.3;
    while (z < bz + 0.28) {
      const isTinSpot = s === 4 && b === 2;
      if (isTinSpot && z > bz - 0.1 && z < bz + 0.18) { z += 0.06; continue; }
      const x = DX + 0.1 + rand() * 0.06, k = Math.floor(rand() * 5);
      if (s === 0) { if (k < 2) { for (let j = 0; j < 4; j++) add(g, new THREE.CylinderGeometry(0.06, 0.05, 0.012, 24), matte('#f4f2ec', 0.3), [x, y + 0.006 + j * 0.013, z + 0.03]); z += 0.14; } else { add(g, new THREE.CylinderGeometry(0.06, 0.05, 0.1, 20), matte(['#c8643a', '#5a8ac8', '#e8c890'][k % 3], 0.6), [x, y + 0.05, z + 0.05]); z += 0.14; } continue; }
      if (k === 0 || (s === 4 && b === 1)) { jar(g, [x, y, z + 0.04], fills[Math.floor(rand() * fills.length)], lids[Math.floor(rand() * lids.length)], 0.032 + rand() * 0.01, 0.09 + rand() * 0.05); z += 0.1; }
      else if (k === 1) { can(g, [x, y, z + 0.035], labels[Math.floor(rand() * labels.length)]); if (rand() > 0.5) can(g, [x, y + 0.085, z + 0.035], labels[Math.floor(rand() * labels.length)]); z += 0.08; }
      else if (k === 2 && s < 4) { box(g, [x - 0.02, y, z + 0.045], boxes[Math.floor(rand() * boxes.length)], [0.08, 0.13 + rand() * 0.07, 0.05]); z += 0.1; }
      else if (k === 3 && s >= 2 && s < 4) { plant(g, [x, y, z + 0.06], ['#c8643a', '#f4f2ec', '#5a8ac8'][Math.floor(rand() * 3)], 0.9, true); z += 0.13; }
      else { jar(g, [x, y, z + 0.04], fills[Math.floor(rand() * fills.length)], lids[Math.floor(rand() * lids.length)], 0.03, 0.08); z += 0.09; }
    }
  }));
  shadowAll(g);
  return g;
}

/** The back wall's run of cupboards: worktop, sink under the window, kettle, toaster, fruit, plants, mugs. */
function buildCounter(g) {
  const navy = paint('#2e3e5e', { rough: 0.4, coat: 0.5 }), top = wood('#c09060', { repeat: [4, 1], coat: 0.7, seed: 4 });
  const X0 = -0.52, X1 = 3.4, Dp = 0.34, Hc = 0.42, z = BACK + Dp / 2;
  add(g, new THREE.BoxGeometry(X1 - X0, Hc - 0.04, Dp - 0.02), navy, [(X0 + X1) / 2, (Hc - 0.04) / 2 + 0.02, z - 0.01]);
  add(g, new THREE.BoxGeometry(X1 - X0, 0.03, Dp - 0.04), matte('#1a2232', 0.8), [(X0 + X1) / 2, 0.015, z - 0.03]);
  for (let x = X0 + 0.15; x < X1 - 0.1; x += 0.3) {
    add(g, new THREE.BoxGeometry(0.27, Hc - 0.12, 0.012), paint('#34466a', { rough: 0.35, coat: 0.5 }), [x, Hc / 2, BACK + Dp]);
    add(g, new THREE.BoxGeometry(0.05, 0.008, 0.012), metal('#d8b04a', 0.3), [x, Hc - 0.09, BACK + Dp + 0.012]);
  }
  add(g, new THREE.BoxGeometry(X1 - X0 + 0.02, 0.035, Dp + 0.03), top, [(X0 + X1) / 2, Hc + 0.017, z + 0.01]);
  // Splashback tiles up to the window sill, the window over the sink with the garden beyond it.
  add(g, new THREE.BoxGeometry(X1 - X0, 0.36, 0.01), new THREE.MeshStandardMaterial({ map: metro([10, 1.6]), roughness: 0.25 }), [(X0 + X1) / 2, Hc + 0.215, BACK + 0.006], false);
  const WX = 0.95, WY = 1.08;
  add(g, new THREE.BoxGeometry(0.86, 0.66, 0.03), matte('#ffffff', 0.4), [WX, WY, BACK + 0.012]);
  const view = tex(256, 256, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#8ec8f0'); sky.addColorStop(0.55, '#d8eef8'); sky.addColorStop(0.6, '#7ab868'); sky.addColorStop(1, '#4a8a3a');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3f7a34'; for (let k = 0; k < 9; k++) { ctx.beginPath(); ctx.arc(k * 32 + 10, h * 0.6, 24 + (k % 3) * 8, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.85)'; for (const [x, y] of [[60, 50], [170, 34]]) { ctx.beginPath(); ctx.ellipse(x, y, 34, 12, 0, 0, Math.PI * 2); ctx.fill(); }
  });
  add(g, new THREE.PlaneGeometry(0.78, 0.58), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: view, emissiveIntensity: 1.25 }), [WX, WY, BACK + 0.029], false);
  add(g, new THREE.BoxGeometry(0.02, 0.58, 0.02), matte('#ffffff', 0.4), [WX, WY, BACK + 0.035]);
  add(g, new THREE.BoxGeometry(0.78, 0.02, 0.02), matte('#ffffff', 0.4), [WX, WY + 0.1, BACK + 0.035]);
  add(g, new THREE.BoxGeometry(0.92, 0.03, 0.08), matte('#ffffff', 0.4), [WX, WY - 0.34, BACK + 0.04]);
  plant(g, [WX - 0.3, WY - 0.325, BACK + 0.05], '#e8e0d0', 0.8); plant(g, [WX + 0.32, WY - 0.325, BACK + 0.05], '#c8643a', 0.7);
  // The sink and its tap.
  add(g, new THREE.BoxGeometry(0.4, 0.012, 0.24), metal('#c8ccd4', 0.2), [WX, Hc + 0.036, z + 0.02]);
  add(g, new THREE.BoxGeometry(0.34, 0.01, 0.18), metal('#9aa2ac', 0.35), [WX, Hc + 0.038, z + 0.02]);
  const tap = group(g, [WX, Hc + 0.035, BACK + 0.06]);
  add(tap, new THREE.CylinderGeometry(0.012, 0.014, 0.16, 12), metal('#d8dce4', 0.15), [0, 0.08, 0]);
  add(tap, new THREE.TorusGeometry(0.05, 0.011, 8, 16, Math.PI), metal('#d8dce4', 0.15), [0, 0.16, 0.05]).rotation.y = Math.PI / 2;
  // A kettle, a toaster, a bowl of fruit, a jar of spoons, a chopping board.
  const kettle = group(g, [0.18, Hc + 0.035, z]);
  add(kettle, new THREE.CylinderGeometry(0.055, 0.07, 0.13, 24), paint('#e8504a', { rough: 0.25, coat: 0.9 }), [0, 0.065, 0]);
  add(kettle, new THREE.TorusGeometry(0.045, 0.01, 8, 16, Math.PI), plastic('#222222'), [0, 0.15, 0]);
  add(kettle, new THREE.ConeGeometry(0.015, 0.06, 10).rotateZ(-Math.PI / 2.6), paint('#e8504a', { rough: 0.25 }), [0.075, 0.08, 0]);
  const toaster = group(g, [1.75, Hc + 0.035, z]);
  add(toaster, new THREE.BoxGeometry(0.2, 0.12, 0.12), metal('#d8dce4', 0.18), [0, 0.06, 0]);
  for (const dz of [-0.025, 0.025]) add(toaster, new THREE.BoxGeometry(0.15, 0.005, 0.02), matte('#1a1a1a'), [0, 0.121, dz]);
  const bowl = group(g, [2.25, Hc + 0.035, z]);
  add(bowl, new THREE.SphereGeometry(0.1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), matte('#f4f2ec', 0.3), [0, 0.07, 0]);
  for (const [dx, dz, c] of [[-0.04, 0, '#e8402a'], [0.04, 0.02, '#f2b81a'], [0, -0.04, '#6aae3a'], [0.01, 0.04, '#e8402a']]) add(bowl, new THREE.SphereGeometry(0.035, 16, 12), matte(c, 0.45), [dx, 0.07, dz]);
  const spoons = group(g, [-0.28, Hc + 0.035, z]);
  add(spoons, new THREE.CylinderGeometry(0.035, 0.03, 0.09, 16), matte('#f4f2ec', 0.4), [0, 0.045, 0]);
  for (let k = 0; k < 4; k++) add(spoons, new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6), wood('#b0844e'), [Math.cos(k * 1.6) * 0.015, 0.11, Math.sin(k * 1.6) * 0.015]).rotation.z = (k - 1.5) * 0.12;
  add(g, new THREE.BoxGeometry(0.2, 0.26, 0.015), wood('#c8985a'), [1.45, Hc + 0.16, BACK + 0.03]).rotation.x = -0.12;
  // An open shelf of mugs to the right of the window, a wall clock to the left.
  add(g, new THREE.BoxGeometry(0.9, 0.025, 0.12), wood('#b0844e'), [2.15, 1.2, BACK + 0.06]);
  for (let k = 0; k < 6; k++) { const mx = 1.8 + k * 0.13; add(g, new THREE.CylinderGeometry(0.03, 0.028, 0.065, 16), matte(['#e8504a', '#f4f2ec', '#3a7ad8', '#f2b81a', '#2fa86a', '#f4a0b8'][k], 0.35), [mx, 1.245, BACK + 0.06]); }
  const clock = group(g, [0.15, 1.45, BACK + 0.012]);
  add(clock, new THREE.CylinderGeometry(0.11, 0.11, 0.02, 32).rotateX(Math.PI / 2), matte('#ffffff', 0.4));
  add(clock, new THREE.TorusGeometry(0.11, 0.012, 8, 32), paint('#2e3e5e', { rough: 0.3 }));
  for (let k = 0; k < 12; k++) add(clock, new THREE.BoxGeometry(0.006, 0.018, 0.004), matte('#222222'), [Math.sin(k * Math.PI / 6) * 0.09, Math.cos(k * Math.PI / 6) * 0.09, 0.012]).rotation.z = -k * Math.PI / 6;
  const hands = [add(clock, new THREE.BoxGeometry(0.008, 0.06, 0.004), matte('#222222'), [0, 0.025, 0.015]), add(clock, new THREE.BoxGeometry(0.006, 0.085, 0.004), matte('#222222'), [0, 0.04, 0.017])];
  hands[0].geometry.translate(0, 0.005, 0); hands[0].position.y = 0; hands[0].rotation.z = -1.1;
  hands[1].geometry.translate(0, 0.0, 0); hands[1].position.y = 0; hands[1].rotation.z = 0.5;
  hands.forEach((h) => { h.geometry.translate(0, 0.03, 0); });
  // A tall fridge at the end of the run.
  const fridge = group(g, [3.0, 0, BACK + 0.2]);
  add(fridge, new THREE.BoxGeometry(0.46, 1.3, 0.38), paint('#c8e8dc', { rough: 0.25, coat: 0.8 }), [0, 0.65, 0]);
  add(fridge, new THREE.BoxGeometry(0.47, 0.01, 0.39), matte('#9ab8ac', 0.5), [0, 0.86, 0]);
  for (const y of [0.6, 1.05]) add(fridge, new THREE.BoxGeometry(0.02, 0.18, 0.03), metal('#d8dce4', 0.2), [-0.17, y, 0.2]);
  return clock;
}

/**
 * The kitchen: oak floor, sage walls, white ceiling with a pendant lamp, skirting, the dresser along the left wall,
 * the counter along the back, a rug. Returns the group, with `tick(t)` for the clock.
 */
export function buildKitchen() {
  const g = new THREE.Group();
  const floor = add(g, new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: boards(), roughness: 0.55 }), [2.5, 0, 2.5], false);
  floor.receiveShadow = true;
  const wallM = new THREE.MeshStandardMaterial({ map: plaster('#dfe8d8', [3, 2]), roughness: 0.9 });
  add(g, new THREE.PlaneGeometry(9, CEIL), wallM, [LEFT + 4.5, CEIL / 2, BACK], false).receiveShadow = true;
  add(g, new THREE.PlaneGeometry(9, CEIL).rotateY(Math.PI / 2), wallM, [LEFT, CEIL / 2, BACK + 4.5], false).receiveShadow = true;
  add(g, new THREE.PlaneGeometry(9, 9).rotateX(Math.PI / 2), matte('#f8f6f0', 0.9), [2.5, CEIL, 2.5], false);
  add(g, new THREE.BoxGeometry(9, 0.07, 0.02), matte('#f4f2ec', 0.5), [LEFT + 4.5, 0.035, BACK + 0.01]);
  add(g, new THREE.BoxGeometry(0.02, 0.07, 9), matte('#f4f2ec', 0.5), [LEFT + 0.01, 0.035, BACK + 4.5]);
  // Coving where the walls meet the ceiling.
  add(g, new THREE.BoxGeometry(9, 0.06, 0.06), matte('#ffffff', 0.6), [LEFT + 4.5, CEIL - 0.03, BACK + 0.03]);
  add(g, new THREE.BoxGeometry(0.06, 0.06, 9), matte('#ffffff', 0.6), [LEFT + 0.03, CEIL - 0.03, BACK + 4.5]);
  g.add(buildDresser());
  const clock = buildCounter(g);
  // A pendant lamp over the middle of the room, and a striped rug.
  const pend = group(g, [0.8, CEIL, -0.3]);
  add(pend, new THREE.CylinderGeometry(0.004, 0.004, 0.4, 6), matte('#222222'), [0, -0.2, 0]);
  add(pend, new THREE.SphereGeometry(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), paint('#2e3e5e', { rough: 0.35 }), [0, -0.46, 0]).material.side = THREE.DoubleSide;
  add(pend, new THREE.SphereGeometry(0.04, 12, 8), lamp('#fff2d0', 2.5), [0, -0.47, 0], false);
  const stripes = tex(256, 256, (ctx, w, h) => { const cs = ['#e8d8c0', '#c86a4a', '#e8d8c0', '#2e3e5e', '#e8d8c0', '#d8b04a']; for (let k = 0; k < 12; k++) { ctx.fillStyle = cs[k % 6]; ctx.fillRect(0, (k * h) / 12, w, h / 12 + 1); } });
  add(g, new THREE.PlaneGeometry(1.0, 1.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.95 }), [1.25, 0.003, 0.5], false).receiveShadow = true;
  g.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  const packet = buildPacket(); packet.position.copy(PACKET); packet.rotation.y = 0.15; packet.scale.setScalar(1.5); g.add(packet);
  return Object.assign(g, { packet, tick(t) { clock.children.at(-1).rotation.z = 0.5 - t * 0.6; } });
}

/* -------------------------------------------------------------- the ladder --- */

/**
 * A platform stepladder: two front rails with three steps up to a platform, back legs, and handrails that rise either
 * side of whoever stands on the platform. The steps face +x (he climbs facing -x, towards the shelves). Origin at the
 * floor under the middle; TOP_STEP is the platform's height. `build(p)` puts it together (rails, then the steps one by
 * one); `wobble(a, b)` tips it about its feet; `fold(p)` folds the back legs in, as it is put away.
 */
export const STEPS = [0.2, 0.4, 0.6], TOP_STEP = 0.8;
export function buildLadder() {
  const g = new THREE.Group();
  const hinge = group(g);
  const alu = metal('#c8ccd4', 0.3), orange = plastic('#ff7a1a', 0.4);
  const front = group(hinge), back = group(hinge);
  const fx = (y) => 0.22 - 0.16 * (y / TOP_STEP);
  const rails = [];
  for (const sz of [-1, 1]) {
    rails.push(bar(front, [0.22, 0, sz * 0.21], [0.06, TOP_STEP, sz * 0.21], 0.03, alu));
    rails.push(bar(front, [0.06, TOP_STEP, sz * 0.21], [0.04, TOP_STEP + 0.32, sz * 0.21], 0.026, alu));
    rails.push(add(front, new THREE.CylinderGeometry(0.02, 0.02, 0.09, 12), orange, [0.04, TOP_STEP + 0.29, sz * 0.21]));
    rails.push(bar(back, [-0.22, 0, sz * 0.2], [-0.06, TOP_STEP, sz * 0.2], 0.026, alu));
    rails.push(add(front, new THREE.BoxGeometry(0.05, 0.02, 0.04), rubber(), [0.22, 0.01, sz * 0.21]));
    rails.push(add(back, new THREE.BoxGeometry(0.05, 0.02, 0.04), rubber(), [-0.22, 0.01, sz * 0.2]));
  }
  const steps = STEPS.map((y) => add(front, new THREE.BoxGeometry(0.09, 0.022, 0.4), alu, [fx(y) - 0.01, y, 0]));
  const platform = add(front, new THREE.BoxGeometry(0.17, 0.03, 0.42), orange, [0.0, TOP_STEP, 0]);
  [...steps, platform].forEach((s) => { const tread = add(s, new THREE.BoxGeometry(0.08, 0.004, 0.39), rubber('#2a2a2a'), [0, 0.013, 0]); tread.castShadow = false; });
  shadowAll(g);
  return Object.assign(g, {
    // Not `pivot`: three.js now reads Object3D.pivot as a point to turn about, and a group there makes every matrix NaN.
    hinge,
    build(p) {
      const r = clamp(p * 2.2);
      [front, back].forEach((o) => { o.visible = r > 0; });
      rails.forEach((o) => { o.scale.set(1, Math.max(0.001, springIn(r)), 1); });
      steps.forEach((s, k) => show(s, clamp(p * 2.6 - 1 - k * 0.3)));
      show(platform, clamp(p * 2.6 - 1.9));
    },
    wobble(a, b = 0) { hinge.rotation.z = a; hinge.rotation.x = b; },
    fold(p) { back.rotation.z = -0.36 * p; back.position.x = 0.15 * p; },
    stepX: (y) => (y >= TOP_STEP ? 0 : fx(y) - 0.01),
  });
}

/* ---------------------------------------------------------------- the lift --- */

/**
 * The scissor lift. Local frame: the shelves are at -x, its long side runs along z, the floor is y 0. `height(H)` sets
 * the deck's top at H and opens the scissor to suit; everything on the deck rides up with it (`top`).
 * Setters (p 0..1): legs (the first four posts), deck, chassis (the base frame and its blocks), scissor, crank, ram,
 * pump, power (motor, battery, cable, control box), wheels (they take the blocks' place), outriggers, rails, beacon,
 * finish (hazard stripes and the load plate). Then `crankTurn(a)`, `pedal(q)`, `button(q)`, `flash(t, on)`, `roll(d)`.
 */
export const LB = 0.44, LL = 0.74, CH = 0.12, DECK_T = 0.035;
export function buildLift() {
  const g = new THREE.Group();
  const yellow = paint('#f2b81a', { rough: 0.35, coat: 0.6, grime: 0.15 }), steel = metal('#8a929c', 0.35), chrome = metal('#e8ecf0', 0.08), dark = paint('#2a2e34', { rough: 0.45 });
  const checker = tex(128, 128, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const a = Math.sin((u + v) * 16 * Math.PI) > 0.85 || Math.sin((u - v) * 16 * Math.PI) > 0.85; const s = a ? 1.18 : 0.92 + noise(u, v, 3, 8) * 0.06; return [150 * s, 156 * s, 164 * s]; }), { repeat: [3, 5] });
  const plate = new THREE.MeshPhysicalMaterial({ map: checker, metalness: 0.85, roughness: 0.38 });
  let H = 0.3;

  /* the first platform's four posts */
  const legs = group(g);
  const legBars = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => add(legs, new THREE.BoxGeometry(0.04, 1, 0.04), wood('#a87a48', { coat: 0.3, seed: 2 }), [sx * (LB / 2 - 0.04), 0.5, sz * (LL / 2 - 0.04)]));

  /* the deck, and everything that rides on it */
  const top = group(g);
  const deck = group(top);
  add(deck, new THREE.BoxGeometry(LB + 0.04, DECK_T, LL + 0.06), plate, [0, -DECK_T / 2, 0]);
  for (const sx of [-1, 1]) add(deck, new THREE.BoxGeometry(0.02, 0.05, LL + 0.06), yellow, [sx * (LB / 2 + 0.02), -0.02, 0]);
  for (const sz of [-1, 1]) add(deck, new THREE.BoxGeometry(LB + 0.08, 0.05, 0.02), yellow, [0, -0.02, sz * (LL / 2 + 0.03)]);

  /* the chassis on the floor, on four blocks until the wheels come */
  const chassis = group(g);
  add(chassis, new THREE.BoxGeometry(LB, CH - 0.05, LL), yellow, [0, 0.05 + (CH - 0.05) / 2, 0]);
  add(chassis, new THREE.BoxGeometry(LB - 0.1, 0.01, LL - 0.12), dark, [0, CH + 0.003, 0]);
  const blocks = group(chassis);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) add(blocks, new THREE.BoxGeometry(0.08, 0.05, 0.1), dark, [sx * (LB / 2 - 0.06), 0.025, sz * (LL / 2 - 0.08)]);

  /* the scissor: three stages of crossed arms each side, pinned in the middle and at the ends */
  const N = 3, ARM = 0.5, SIDE = LB / 2 - 0.05;
  const scissor = group(g);
  const arms = [];
  for (const sx of [-1, 1]) for (let j = 0; j < N; j++) for (const dir of [1, -1]) {
    const m = add(scissor, new THREE.BoxGeometry(0.022, 0.04, ARM), yellow);
    m.userData = { sx, j, dir };
    arms.push(m);
  }
  const pins = [];
  for (const sx of [-1, 1]) for (let j = 0; j <= N * 2; j++) for (const end of [-1, 0, 1]) {
    if (j % 2 === 1 && end !== 0) continue;
    if (j % 2 === 0 && end === 0) continue;
    const pin = add(scissor, new THREE.CylinderGeometry(0.014, 0.014, 0.07, 12).rotateZ(Math.PI / 2), steel);
    pin.userData = { sx, j, end };
    pins.push(pin);
  }
  // Cross tubes between the two sides at each level of joints, so it reads as one rigid frame.
  const tubes = [];
  for (let j = 0; j <= N; j++) for (const end of [-1, 1]) { const tb = add(scissor, new THREE.CylinderGeometry(0.011, 0.011, 2 * SIDE, 10).rotateZ(Math.PI / 2), steel); tb.userData = { j, end }; tubes.push(tb); }

  /* the hand crank, on the near side of the chassis */
  const crank = group(g, [LB / 2 + 0.01, CH - 0.03, 0.2]);
  add(crank, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 20).rotateZ(Math.PI / 2), steel);
  const crankArm = group(crank, [0.015, 0, 0]);
  add(crankArm, new THREE.BoxGeometry(0.012, 0.075, 0.016), chrome, [0.005, 0.035, 0]);
  add(crankArm, new THREE.CylinderGeometry(0.01, 0.01, 0.05, 10).rotateZ(Math.PI / 2), rubber('#c82a2a'), [0.03, 0.07, 0]);
  const screw = add(crank, new THREE.CylinderGeometry(0.008, 0.008, LL - 0.3, 8).rotateX(Math.PI / 2), chrome, [-0.06, 0.0, -(LL - 0.3) / 2]);

  /* the hydraulic ram, from the chassis to the middle of the first stage */
  const ramA = new THREE.Vector3(0, CH + 0.03, -LL / 2 + 0.12);
  const ram = group(g);
  const ramBody = group(ram);
  add(ramBody, new THREE.CylinderGeometry(0.03, 0.03, 0.2, 18), paint('#2a2e34', { rough: 0.35, coat: 0.6 }), [0, 0.1, 0]);
  add(ramBody, new THREE.CylinderGeometry(0.034, 0.034, 0.025, 18), yellow, [0, 0.01, 0]);
  add(ramBody, new THREE.CylinderGeometry(0.034, 0.034, 0.02, 18), yellow, [0, 0.195, 0]);
  const rod = add(ramBody, new THREE.CylinderGeometry(0.014, 0.014, 1, 14), chrome, [0, 0.2, 0]);
  const hoseM = rubber('#1a1a1a');

  /* the foot pump, on the floor beside it, with its hose to the ram */
  const pump = group(g, [LB / 2 + 0.25, 0, -0.08]);
  add(pump, new THREE.BoxGeometry(0.14, 0.02, 0.16), dark, [0, 0.01, 0]);
  add(pump, new THREE.CylinderGeometry(0.025, 0.025, 0.08, 14), paint('#c82a2a', { rough: 0.35 }), [0, 0.05, -0.04]);
  const pedalPiv = group(pump, [0, 0.03, 0.06]);
  const pedal = add(pedalPiv, new THREE.BoxGeometry(0.1, 0.014, 0.15), steel, [0, 0.012, -0.07]);
  add(pedal, new THREE.BoxGeometry(0.09, 0.004, 0.13), rubber('#2a2a2a'), [0, 0.008, 0]);
  const pumpHose = add(pump, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.08, -0.04), new THREE.Vector3(-0.1, 0.02, -0.1), new THREE.Vector3(-0.27, 0.025, -0.15), new THREE.Vector3(-0.42, CH + 0.02, -0.17)]), 20, 0.008, 6), hoseM);

  /* the power: a motor and pump unit, a battery, a cable up to a control box on the deck */
  const power = group(g);
  const motor = group(power, [LB / 2 + 0.035, CH - 0.035, -0.12]);
  add(motor, new THREE.CylinderGeometry(0.04, 0.04, 0.13, 20).rotateX(Math.PI / 2), metal('#5a6470', 0.3));
  for (let k = 0; k < 6; k++) add(motor, new THREE.TorusGeometry(0.041, 0.004, 4, 20), metal('#7a8490', 0.3), [0, 0, -0.05 + k * 0.02]);
  add(motor, new THREE.BoxGeometry(0.06, 0.07, 0.06), paint('#c82a2a', { rough: 0.35 }), [0, 0.015, 0.1]);
  const battery = group(power, [LB / 2 + 0.035, CH - 0.04, 0.14]);
  add(battery, new THREE.BoxGeometry(0.07, 0.08, 0.16), plastic('#1e2024', 0.45));
  add(battery, new THREE.CylinderGeometry(0.01, 0.01, 0.02, 10), metal('#d84a3a', 0.3), [0, 0.05, -0.05]);
  add(battery, new THREE.CylinderGeometry(0.01, 0.01, 0.02, 10), metal('#3a3a3a', 0.3), [0, 0.05, 0.05]);
  const leds = [0, 1, 2, 3].map((k) => add(battery, new THREE.BoxGeometry(0.004, 0.012, 0.018), lamp('#5aff7a', 2), [0.036, 0.015, -0.045 + k * 0.03], false));
  // The control box rides on a post at the back corner (at the front it stood between the camera and Bodge), its cable beside it.
  const cable = add(power, new THREE.CylinderGeometry(0.006, 0.006, 1, 8), plastic('#ff7a1a', 0.4), [LB / 2 + 0.035, 0, -(LL / 2 - 0.12)]);
  const boxPost = group(top, [LB / 2 - 0.03, 0, -(LL / 2 - 0.12)]);
  const postBar = add(boxPost, new THREE.BoxGeometry(0.02, 0.24, 0.02), yellow, [0, 0.12, 0]);
  const control = group(boxPost, [0, 0.26, 0]);
  add(control, new THREE.BoxGeometry(0.08, 0.05, 0.1), yellow);
  const green = add(control, new THREE.CylinderGeometry(0.018, 0.018, 0.016, 18), plastic('#2ac84a', 0.3), [0, 0.03, 0.022]);
  add(control, new THREE.CylinderGeometry(0.014, 0.014, 0.014, 18), plastic('#e8302a', 0.3), [0, 0.03, -0.025]);
  add(control, new THREE.BoxGeometry(0.012, 0.03, 0.012), plastic('#1a1a1a'), [0.02, 0.035, 0]);

  /* wheels, in place of the blocks */
  const wheelsG = group(g), wheels = [];
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const w = group(wheelsG, [sx * (LB / 2 - 0.045), 0.05, sz * (LL / 2 - 0.1)]);
    add(w, new THREE.CylinderGeometry(0.05, 0.05, 0.045, 24).rotateZ(Math.PI / 2), rubber());
    add(w, new THREE.CylinderGeometry(0.028, 0.028, 0.05, 6).rotateZ(Math.PI / 2), dark);
    wheels.push(w);
  }

  /* four outrigger legs that swing out from the corners and screw a pad down to the floor */
  const riggers = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => {
    const r = group(g, [sx * (LB / 2 - 0.02), CH - 0.03, sz * (LL / 2 - 0.02)]);
    r.userData = { sx, sz };
    const beam = group(r);
    add(beam, new THREE.BoxGeometry(0.035, 0.035, 0.2), yellow, [0, 0, 0.1]);
    const jack = group(beam, [0, 0, 0.19]);
    add(jack, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 10), chrome, [0, -0.06, 0]);
    const pad = add(jack, new THREE.CylinderGeometry(0.035, 0.04, 0.015, 18), dark, [0, -0.02, 0]);
    add(jack, new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), yellow, [0, 0.0, 0]);
    return { r, beam, jack, pad };
  });

  /* guard rails round the deck, a gate at the near side; the beacon on a post; the beeper on the chassis */
  const rails = group(top), railParts = [];
  const RH = 0.34, rx = LB / 2 + 0.005, rz = LL / 2 + 0.015;
  for (const [x, z] of [[rx, rz], [rx, -rz], [-rx, rz], [-rx, -rz], [-rx, 0], [rx, 0]]) railParts.push(bar(rails, [x, 0, z], [x, RH, z], 0.022, yellow));
  for (const y of [RH, RH * 0.55]) {
    railParts.push(bar(rails, [-rx, y, -rz], [-rx, y, rz], 0.02, yellow));
    railParts.push(bar(rails, [rx, y, -rz], [rx, y, rz], 0.02, yellow));
    railParts.push(bar(rails, [-rx, y, rz], [rx, y, rz], 0.02, yellow));
    railParts.push(bar(rails, [-rx, y, -rz], [rx, y, -rz], 0.02, yellow));
  }
  for (const [x, z, w, d] of [[rx, 0, 0.01, 2 * rz], [-rx, 0, 0.01, 2 * rz], [0, rz, 2 * rx, 0.01], [0, -rz, 2 * rx, 0.01]]) railParts.push(add(rails, new THREE.BoxGeometry(w, 0.05, d), yellow, [x, 0.025, z]));
  const beacon = group(top, [rx, RH + 0.012, -rz]);
  add(beacon, new THREE.CylinderGeometry(0.028, 0.03, 0.02, 18), dark, [0, 0, 0]);
  const dome = add(beacon, new THREE.SphereGeometry(0.026, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#ff9a1a', emissive: '#ff7a00', emissiveIntensity: 0.2, roughness: 0.15, transmission: 0.2, clearcoat: 1 }), [0, 0.01, 0]);
  const glow = new THREE.PointLight('#ff8a1a', 0, 0.9, 2); glow.position.set(0, 0.03, 0); beacon.add(glow);
  const beeper = group(chassis, [LB / 2 + 0.001, 0.09, -LL / 2 + 0.07]);
  add(beeper, new THREE.BoxGeometry(0.012, 0.03, 0.05), dark);
  for (let k = 0; k < 3; k++) add(beeper, new THREE.BoxGeometry(0.004, 0.003, 0.034), matte('#555555'), [0.007, -0.008 + k * 0.008, 0]);

  /* the finish: hazard stripes along the chassis, a load plate on the rail */
  const finish = group(g);
  const hazard = tex(256, 32, (ctx, w, h) => { ctx.fillStyle = '#f2b81a'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#1a1a1a'; for (let k = -2; k < 20; k++) { ctx.beginPath(); ctx.moveTo(k * 16, h); ctx.lineTo(k * 16 + 8, h); ctx.lineTo(k * 16 + 8 + h, 0); ctx.lineTo(k * 16 + h, 0); ctx.fill(); } });
  for (const sx of [-1, 1]) { const s = add(finish, new THREE.PlaneGeometry(LL - 0.02, 0.025), new THREE.MeshStandardMaterial({ map: hazard, roughness: 0.5 }), [sx * (LB / 2 + 0.002), 0.07, 0], false); s.rotation.y = sx * Math.PI / 2; }
  // On the front rail beside him, not the side rail in front of his tummy, where it read as a sticker on him.
  const plateG = group(top, [-0.1, RH * 0.78, rz + 0.012]);
  add(plateG, new THREE.BoxGeometry(0.14, 0.06, 0.004), matte('#ffffff', 0.4));
  const pl = decal('MAX LOAD: 1 CAT', 0.13, 0.04, { colour: '#1a1a1a', font: '900 120px "Arial Rounded MT Bold", Arial, sans-serif' }); pl.position.set(0, 0, 0.003); plateG.add(pl);
  shadowAll(g);
  [pl].forEach((o) => { o.castShadow = false; });

  const V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  function layout() {
    top.position.y = H;
    legBars.forEach((b) => { b.scale.y = Math.max(0.001, H - DECK_T); b.position.y = (H - DECK_T) / 2; });
    // Scissor: the stack fills the room between the chassis and the deck.
    const S = Math.max(0.02, H - DECK_T - CH - 0.01), h = S / N, theta = Math.asin(Math.min(0.98, h / ARM)), span = ARM * Math.cos(theta);
    arms.forEach((m) => { const { sx, j, dir } = m.userData; m.position.set(sx * SIDE + dir * 0.012 * sx, CH + 0.005 + h * (j + 0.5), 0); m.rotation.set(-dir * theta, 0, 0); });
    pins.forEach((p) => { const { sx, j, end } = p.userData; p.position.set(sx * SIDE, CH + 0.005 + (h / 2) * j, end * span / 2); });
    tubes.forEach((tb) => { const { j, end } = tb.userData; tb.position.set(0, CH + 0.005 + h * j, end * span / 2); });
    // The ram: its body pinned on the chassis, its rod out to the middle of the first stage.
    const B = new THREE.Vector3(0, CH + 0.005 + h * 1.5, 0);
    ram.position.copy(ramA);
    V.copy(B).sub(ramA); const len = V.length();
    ramBody.quaternion.setFromUnitVectors(Y, V.normalize());
    const out = Math.max(0.02, len - 0.2); rod.scale.y = out; rod.position.y = 0.2 + out / 2 - 0.01;
    cable.scale.y = Math.max(0.01, H - CH + 0.0); cable.position.y = CH + (H - CH) / 2;
  }
  layout();

  return Object.assign(g, {
    top, ARM,
    get H() { return H; },
    height(h) { H = h; layout(); },
    legs(p) { legs.visible = p > 0.001; legBars.forEach((b, k) => { const q = springIn(clamp(p * 1.6 - k * 0.2)); b.visible = q > 0.01; b.scale.x = b.scale.z = q; }); },
    deck(p) { show(deck, p); },
    chassis(p) { show(chassis, p); },
    blocks(p) { blocks.visible = p > 0.001; },
    scissor(p) { scissor.visible = p > 0.001; arms.forEach((m, k) => { const q = springIn(clamp(p * 1.8 - (k % 6) * 0.13)); m.scale.set(1, 1, Math.max(0.001, q)); }); pins.concat(tubes).forEach((o) => { o.visible = p > 0.6; }); },
    crank(p) { show(crank, p); screw.visible = p > 0.5; },
    crankTurn(a) { crankArm.rotation.x = a; },
    ram(p) { ram.visible = p > 0.001; ramBody.scale.setScalar(springIn(clamp(p))); },
    pump(p) { show(pump, p); },
    pedal(q) { pedalPiv.rotation.x = -0.28 + 0.28 * q; },
    power(p) { power.visible = p > 0.001; show(motor, clamp(p * 2)); show(battery, clamp(p * 2 - 0.5)); cable.visible = p > 0.7; show(boxPost, clamp(p * 2 - 0.8)); leds.forEach((l, k) => { l.visible = p > 0.8 + k * 0.05; }); },
    button(q) { green.position.y = 0.03 - 0.008 * q; },
    wheels(p) { wheelsG.visible = p > 0.001; wheels.forEach((w, k) => show(w, clamp(p * 1.6 - k * 0.2))); blocks.visible = p < 0.3; },
    outriggers(p) {
      riggers.forEach(({ r, beam, jack, pad }, k) => {
        const { sx, sz } = r.userData, q = clamp(p * 1.4 - k * 0.1);
        r.visible = q > 0.001;
        // Swing out from along the side to splay at the corner, then the jack screws its pad to the floor.
        const swing = clamp(q / 0.6), down = clamp((q - 0.6) / 0.4);
        r.rotation.y = (sz > 0 ? 0 : Math.PI) + sx * sz * (0.15 + (sx > 0 ? 0.5 : 0.28) * swing);
        beam.scale.set(1, 1, Math.max(0.001, springIn(Math.min(1, q * 2))));
        jack.position.y = 0; jack.children[0].scale.y = 0.4 + 0.6 * down; jack.children[0].position.y = -0.06 * (0.4 + 0.6 * down);
        pad.position.y = -(CH - 0.03) * (0.25 + 0.75 * down) + 0.008; jack.rotation.y = down * 6;
      });
    },
    rails(p) { rails.visible = p > 0.001; railParts.forEach((o, k) => { const q = clamp(p * 1.8 - (k / railParts.length) * 0.8); o.visible = q > 0.01; o.scale.setScalar(Math.max(0.001, springIn(q))); }); },
    beacon(p) { show(beacon, p); },
    flash(t, on) {
      const f = on ? 0.5 + 0.5 * Math.sin(t * 13) : 0;
      dome.material.emissiveIntensity = 0.2 + 3.2 * f * f; glow.intensity = on ? 0.6 * f * f : 0;
    },
    finish(p) { show(finish, p); show(plateG, p); },
    roll(d) { wheels.forEach((w) => { w.rotation.x = d / 0.05; }); },
    reset() {
      this.height(0.3);
      ['legs', 'deck', 'chassis', 'scissor', 'crank', 'ram', 'pump', 'power', 'wheels', 'outriggers', 'rails', 'beacon', 'finish'].forEach((k) => this[k](0));
      blocks.visible = true; this.crankTurn(0); this.pedal(0); this.button(0); this.flash(0, false); this.roll(0);
    },
  });
}

/* ----------------------------------------------------------------- effects --- */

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

/** Crumbs falling out of the upturned tin. `fall(p)`, from where it is. */
export function buildCrumbs() {
  const g = new THREE.Group(), rand = rng(17);
  const bits = Array.from({ length: 9 }, () => { const b = add(g, new THREE.IcosahedronGeometry(0.007 + rand() * 0.004, 0), matte('#c89a5a', 0.8), [0, 0, 0], false); b.userData = { dx: (rand() - 0.5) * 0.08, dz: (rand() - 0.5) * 0.08, d: rand() * 0.3 }; return b; });
  return Object.assign(g, { fall(p, drop = 0.8) { g.visible = p > 0; bits.forEach((b) => { const q = clamp(p * 1.3 - b.userData.d); b.position.set(b.userData.dx * (0.4 + q), -drop * q * q, b.userData.dz * (0.4 + q)); b.visible = q > 0 && q < 1; b.rotation.set(q * 9, q * 5, 0); }); } });
}
