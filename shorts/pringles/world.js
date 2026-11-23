/*
 * The places of "Buried in a crisp tube", each a small real-looking set somewhere along x, so one scene holds them
 * all and a shot is a camera in one of them: the cemetery on a hill, a 1950s kitchen counter, Fred's lab, the street
 * where the crisp makers protest, an American office, a British courtroom, Fred's sitting room, and the shop his
 * children stopped at (outside on the road, and its aisle). The things the story is about are built here too: crisps
 * in a bag, the saddle-shaped crisp, a stack of them, and the tube, plain red with no maker's logo or mascot.
 *
 * Units: a toy person is 0.7 tall, so a counter is 0.36 and a tube 0.34.
 */
import * as THREE from 'three';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, scatter, tex, wood } from './real.js';
import { rng } from './common3d.js';

export const CEMETERY = new THREE.Vector3(0, 0, 0);
export const KITCHEN = new THREE.Vector3(40, 0, 0);
export const LAB = new THREE.Vector3(80, 0, 0);
export const STREET = new THREE.Vector3(120, 0, 0);
export const OFFICE = new THREE.Vector3(160, 0, 0);
export const COURT = new THREE.Vector3(200, 0, 0);
export const HOME = new THREE.Vector3(240, 0, 0);
export const SHOP = new THREE.Vector3(280, 0, 0);
export const ROAD = new THREE.Vector3(330, 0, 0);

export const TUBE_R = 0.058, TUBE_H = 0.34, STEP = 0.0048;
export const FLAVOURS = ['#c8102e', '#1f8a3a', '#1d5fbf', '#f08a1c', '#6a2c91', '#e8c21a', '#111111'];

const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };

/* -------------------------------------------------------------- textures --- */

/** Tiles: square, with grout lines, each a slightly different shade, as a 1950s kitchen or a shop floor has. */
function tiles(colour, grout, n = 8, { check = null, seed = 4 } = {}) {
  const c = new THREE.Color(colour), k2 = check ? new THREE.Color(check) : null, rand = rng(seed);
  const shade = Array.from({ length: n * n }, () => 0.92 + rand() * 0.1);
  const g = new THREE.Color(grout);
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const i = Math.floor(u * n), j = Math.floor(v * n), fu = u * n - i, fv = v * n - j;
    if (fu < 0.04 || fv < 0.04) return [g.r * 255, g.g * 255, g.b * 255];
    const base = k2 && (i + j) % 2 ? k2 : c, s = shade[j * n + i] * (0.97 + noise(u, v, 3, 8) * 0.06);
    return [base.r * 255 * s, base.g * 255 * s, base.b * 255 * s];
  }));
}
/** Bricks in a running bond, soot-darkened here and there. */
function bricks(colour = '#9a4a32') {
  const c = new THREE.Color(colour), m = new THREE.Color('#cfc6b6');
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const row = Math.floor(v * 16), off = row % 2 ? 0.5 / 8 : 0, col = Math.floor((u + off) * 8);
    const fu = (u + off) * 8 - col, fv = v * 16 - row;
    if (fu < 0.05 || fv < 0.1) return [m.r * 230, m.g * 230, m.b * 230];
    const s = 0.78 + noise(col * 0.13, row * 0.21, 2, 8) * 0.35 + (noise(u, v, 5, 16) - 0.5) * 0.15;
    return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s];
  }));
}
/** Painted plaster: a colour with soft blotches, for walls. */
function plaster(colour) {
  const c = new THREE.Color(colour);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.94 + (noise(u, v, 5, 4) - 0.5) * 0.12; return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s]; }));
}
/** A crisp's face: golden, toasted darker in spots, with little blisters of lighter colour. */
const crispMap = (base) => once(`crispmap|${base}`, () => {
  const c = new THREE.Color(base), n = makeNoise(31);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const toast = Math.max(0, n(u, v, 4, 6) - 0.62) * 1.2, blister = Math.max(0, n(u * 2.3, v * 2.3, 3, 12) - 0.62) * 2.5;
    const rim = Math.max(0, Math.hypot(u - 0.5, v - 0.5) - 0.36) * 4;
    const s = 1 - toast * 0.35 - rim * 0.45 + blister * 0.2;
    return [Math.min(255, c.r * 255 * s), Math.min(255, c.g * 255 * s * (1 - toast * 0.15)), Math.min(255, c.b * 255 * s * (1 - toast * 0.4))];
  }));
});
/** A window's view: a soft garden and sky beyond the glass, out of focus. */
function view(sky = '#bcd8f0', ground = '#7fa860') {
  const s = new THREE.Color(sky), g = new THREE.Color(ground);
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const hill = 0.62 + 0.06 * Math.sin(u * 7) + (noise(u, 0.3, 3, 4) - 0.5) * 0.1;
    const tree = noise(u * 1.5, v, 3, 4) > 0.55 && v > hill - 0.25 && v < hill + 0.05;
    const c = v > hill ? g.clone().multiplyScalar(0.8 + noise(u, v, 4, 8) * 0.3) : tree ? new THREE.Color('#4f7a3a') : s.clone().lerp(new THREE.Color('#ffffff'), v * 0.6);
    return [c.r * 255, c.g * 255, c.b * 255];
  }));
}

/* ---------------------------------------------------------------- crisps --- */

/**
 * A crisp as a disc of rings: `edge(θ)` its outline, `lift(x, z, r, θ)` how far up each point is. A bag crisp is a
 * wavy, uneven disc; the saddle crisp is an exact oval that curves up along its length and down across it.
 */
function disc(edge, lift, R = 8, S = 40) {
  const pos = [0, lift(0, 0, 0, 0), 0], uv = [0.5, 0.5], idx = [];
  for (let i = 1; i <= R; i++) for (let j = 0; j < S; j++) {
    const th = (j / S) * TAU, r = i / R, [ex, ez] = edge(th);
    const x = ex * r, z = ez * r;
    pos.push(x, lift(x, z, r, th), z);
    uv.push(0.5 + Math.cos(th) * r * 0.5, 0.5 + Math.sin(th) * r * 0.5);
  }
  for (let j = 0; j < S; j++) idx.push(0, 1 + j, 1 + ((j + 1) % S));
  for (let i = 1; i < R; i++) for (let j = 0; j < S; j++) {
    const a = 1 + (i - 1) * S + j, b = 1 + (i - 1) * S + ((j + 1) % S), c = 1 + i * S + j, d = 1 + i * S + ((j + 1) % S);
    idx.push(a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const SADDLE = { a: 0.052, b: 0.037, c: 0.012 };
export const saddleGeo = () => once('saddle', () => disc((th) => [Math.cos(th) * SADDLE.a, Math.sin(th) * SADDLE.b], (x, z) => SADDLE.c * ((x / SADDLE.a) ** 2 - (z / SADDLE.b) ** 2)));
export function crispGeo(seed, r0 = 0.045) {
  const rand = rng(seed), p = [rand() * TAU, rand() * TAU, rand() * TAU, 0.7 + rand() * 0.6];
  return disc(
    (th) => { const e = r0 * (1 + 0.1 * Math.sin(3 * th + p[0]) + 0.05 * Math.sin(7 * th + p[1])); return [Math.cos(th) * e * p[3] ** 0.3, Math.sin(th) * e]; },
    (x, z, r, th) => r0 * r * r * (0.24 * Math.sin(2 * th + p[2]) + 0.08 * Math.sin(5 * th + p[0]) * r - 0.05),
  );
}
const crispMaterial = (base = '#efc35a', rough = 0.48) => once(`crisp|${base}|${rough}`, () => new THREE.MeshPhysicalMaterial({
  color: '#ffffff', map: crispMap(base), roughness: rough, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color('#fff0c0'), sheenRoughness: 0.4,
  normalMap: once('crispn', () => normalMap(256, (u, v) => noise(u, v, 4, 10) * 0.6 + Math.max(0, noise(u * 2, v * 2, 3, 12) - 0.6), 2.5)), normalScale: new THREE.Vector2(0.6, 0.6),
}));
export const crispMat = () => crispMaterial('#f6d98a');
export const saddleMat = () => crispMaterial('#f8e09a', 0.42);

/** One saddle crisp, to hold up, bite, pop into a row. */
export function buildSaddle() {
  const m = new THREE.Mesh(saddleGeo(), saddleMat());
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A stack of saddle crisps, nested one on the next; `show(n)` how many are stacked, from the bottom. */
export function buildStack(n = 70) {
  const mesh = new THREE.InstancedMesh(saddleGeo(), saddleMat(), n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < n; i++) mesh.setMatrixAt(i, m.compose(new THREE.Vector3(0, SADDLE.c + i * STEP, 0), q.setFromEuler(e.set(0, (i % 3) * 0.015, 0)), new THREE.Vector3(1, 1, 1)));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.count = n;
  return Object.assign(mesh, { show(k) { mesh.count = Math.max(0, Math.min(n, Math.round(k))); }, top: (k) => SADDLE.c + k * STEP });
}

/* ------------------------------------------------------------------ tube --- */

/** The tube's printed card: its colour, a soft sheen down one side, a band of crisps drawn on the front. No logo. */
const tubeLabel = (colour) => once(`label|${colour}`, () => tex(1024, 512, (ctx, w, h) => {
  const c = new THREE.Color(colour);
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  [[0, 0.75], [0.18, 1.0], [0.3, 1.15], [0.5, 0.9], [0.75, 0.7], [1, 0.75]].forEach(([at, k]) => grad.addColorStop(at, `rgb(${Math.min(255, c.r * 255 * k)},${Math.min(255, c.g * 255 * k)},${Math.min(255, c.b * 255 * k)})`));
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,240,200,0.9)'; ctx.fillRect(0, h * 0.06, w, h * 0.018); ctx.fillRect(0, h * 0.92, w, h * 0.018);
  // A fan of three crisps on the front (u 0.25 faces +z).
  for (const [dx, dy, r] of [[-60, 30, -0.35], [60, 30, 0.35], [0, 0, 0]]) {
    ctx.save(); ctx.translate(w * 0.25 + dx, h * 0.55 + dy); ctx.rotate(r);
    const g = ctx.createRadialGradient(-20, -14, 6, 0, 0, 95);
    g.addColorStop(0, '#fff2b8'); g.addColorStop(0.6, '#f2c95c'); g.addColorStop(1, '#c98f2a');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 95, 62, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(120,70,10,0.5)'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
  }
}));

/** The tube: printed card, a silver rim at each end, the foil seal and a clear plastic lid. Stands on its base at y 0. */
export function buildTube(colour = FLAVOURS[0]) {
  const g = new THREE.Group();
  const card = new THREE.MeshPhysicalMaterial({ map: tubeLabel(colour), roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.15, normalMap: once('cardn', () => normalMap(128, (u, v) => noise(u, v, 3, 16) * 0.3, 1)), normalScale: new THREE.Vector2(0.15, 0.15) });
  const body = add(g, new THREE.CylinderGeometry(TUBE_R, TUBE_R, TUBE_H, 48, 1, true), card, [0, TUBE_H / 2, 0]);
  body.rotation.y = -Math.PI / 2;
  const silver = metal('#d8dade', 0.25);
  for (const y of [0.004, TUBE_H - 0.004]) add(g, new THREE.TorusGeometry(TUBE_R, 0.0045, 8, 48).rotateX(Math.PI / 2), silver, [0, y, 0]);
  add(g, new THREE.CircleGeometry(TUBE_R, 48).rotateX(Math.PI / 2), silver, [0, 0.001, 0]);
  add(g, new THREE.CircleGeometry(TUBE_R * 0.98, 48).rotateX(-Math.PI / 2), metal('#e6e6e8', 0.15), [0, TUBE_H - 0.002, 0]);
  const lid = group(g, [0, TUBE_H, 0]);
  const clear = once('lid', () => new THREE.MeshPhysicalMaterial({ color: '#f2f6f8', roughness: 0.18, transparent: true, opacity: 0.55, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  add(lid, new THREE.CylinderGeometry(TUBE_R * 1.05, TUBE_R * 1.05, 0.02, 48, 1, true), clear, [0, 0.008, 0], false);
  add(lid, new THREE.CylinderGeometry(TUBE_R * 1.05, TUBE_R * 1.05, 0.003, 48), clear, [0, 0.018, 0], false);
  g.lid = lid;
  g.body = body;
  return g;
}

/** A tube with the American ruling printed round it: a white band, "chips made from dried potatoes". */
export function rulingBand() {
  const band = new THREE.Mesh(new THREE.CylinderGeometry(TUBE_R * 1.004, TUBE_R * 1.004, 0.07, 48, 1, true, -Math.PI * 0.45, Math.PI * 0.9), new THREE.MeshPhysicalMaterial({
    map: tex(1024, 160, (ctx, w, h) => {
      ctx.fillStyle = '#fbf8ef'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#1b2a4a'; ctx.font = '800 50px "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('CHIPS MADE FROM', w / 2, h * 0.3); ctx.fillText('DRIED POTATOES', w / 2, h * 0.72);
    }), roughness: 0.5, transparent: true,
  }));
  band.castShadow = true;
  return band;
}

/* ------------------------------------------------------------------- bag --- */

/** The bag's print: a yellow pillow with a red sash and CRISPS on it, made up, like any corner-shop own brand. */
const bagPrint = (base) => once(`bag|${base}`, () => tex(512, 512, (ctx, w, h) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  const glow = ctx.createRadialGradient(w * 0.4, h * 0.4, 20, w * 0.5, h * 0.5, w * 0.7);
  glow.addColorStop(0, 'rgba(255,255,255,0.35)'); glow.addColorStop(1, 'rgba(0,0,0,0.15)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d0262c'; ctx.beginPath(); ctx.moveTo(0, h * 0.34); ctx.lineTo(w, h * 0.26); ctx.lineTo(w, h * 0.46); ctx.lineTo(0, h * 0.54); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.font = '900 110px "Arial Rounded MT Bold", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.save(); ctx.translate(w / 2, h * 0.4); ctx.rotate(-0.08); ctx.fillText('CRISPS', 0, 0); ctx.restore();
  for (const [x, y, r] of [[0.32, 0.74, 0.3], [0.6, 0.78, -0.4], [0.47, 0.7, 0.1]]) {
    ctx.save(); ctx.translate(w * x, h * y); ctx.rotate(r);
    ctx.fillStyle = '#f3c24e'; ctx.beginPath(); ctx.ellipse(0, 0, 62, 44, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#b07a20'; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
  }
  for (const y of [0.03, 0.97]) { ctx.fillStyle = 'rgba(0,0,0,0.12)'; for (let x = 0; x < w; x += 10) ctx.fillRect(x, h * y - 10, 4, 20); }
}));

/** A crisp bag: a puffed pillow of foil, crimped flat at top and bottom; crisps lie in the bottom third inside it. */
export function buildBag(base = '#f2c230') {
  const g = new THREE.Group();
  const W = 0.3, Hh = 0.42, D = 0.11;
  const geo = new THREE.BoxGeometry(W, Hh, D, 36, 48, 10);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), hx = Math.abs(x) / (W / 2), hy = Math.abs(y) / (Hh / 2);
    const crimp = hy > 0.9 ? 0.06 : 1;
    const puff = Math.max(0.05, (1 - hx ** 4) * (1 - hy ** 3)) * crimp;
    const wrinkle = (noise(x * 3 + 0.5, y * 3 + 0.5, 3, 8) - 0.5) * 0.012 * puff;
    p.setXYZ(i, x * (1 - 0.06 * (1 - hy) * (1 - hx)), y, z * puff + Math.sign(z) * wrinkle);
  }
  geo.computeVertexNormals();
  const foil = new THREE.MeshPhysicalMaterial({ map: bagPrint(base), metalness: 0.45, roughness: 0.28, clearcoat: 0.8, clearcoatRoughness: 0.1, transparent: true, opacity: 1, normalMap: once('crinkle', () => normalMap(256, (u, v) => noise(u, v, 5, 6) + noise(u * 3, v * 3, 3, 12) * 0.3, 3)), normalScale: new THREE.Vector2(0.35, 0.35) });
  const shell = add(g, geo, foil, [0, Hh / 2, 0]);
  // What is inside: crisps in the bottom third, the rest air.
  const inside = group(g);
  const rand = rng(77);
  for (let k = 0; k < 16; k++) {
    const c = add(inside, crispGeo(100 + k, 0.04), crispMat(), [(rand() - 0.5) * 0.2, 0.04 + rand() * 0.1, (rand() - 0.5) * 0.04]);
    c.rotation.set(rand() * 3, rand() * 3, rand() * 3);
  }
  inside.visible = false;
  return Object.assign(g, {
    shell, inside,
    /** p 0 is the bag as it is; 1 is it gone see-through, to show the crisps and all the air above them. */
    see(p) { foil.opacity = 1 - 0.78 * p; foil.depthWrite = p < 0.05; inside.visible = p > 0.02; },
    /** Flattened by the rolling pin: p 0..1. */
    crush(p) { shell.scale.set(1 + 0.08 * p, 1 - 0.05 * p, 1 - 0.7 * p); shell.position.y = (Hh / 2) * (1 - 0.05 * p); },
  });
}

/** A plate of crisps that go stale: `stale(p)` dulls and greys them and lets them sag and curl. */
export function buildPlate() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.17, 0.12, 0.018, 48), plastic('#f6f4ee', 0.15), [0, 0.009, 0]);
  add(g, new THREE.TorusGeometry(0.165, 0.006, 8, 48).rotateX(Math.PI / 2), plastic('#4a7ab0', 0.2), [0, 0.018, 0]);
  const fresh = crispMat(), old = crispMaterial('#b8b07a', 0.85);
  const rand = rng(12), crisps = [];
  for (let k = 0; k < 11; k++) {
    const c = add(g, crispGeo(200 + k, 0.042), fresh, [(rand() - 0.5) * 0.18, 0.03 + rand() * 0.035, (rand() - 0.5) * 0.18]);
    c.rotation.set((rand() - 0.5) * 0.8, rand() * 3, (rand() - 0.5) * 0.8);
    c.userData.r = c.rotation.clone();
    crisps.push(c);
  }
  return Object.assign(g, {
    stale(p) { crisps.forEach((c, k) => { c.material = p > 0.5 ? old : fresh; c.scale.set(1 - 0.1 * p, 1 - 0.5 * p, 1 - 0.1 * p); c.rotation.x = c.userData.r.x + p * 0.3 * (k % 2 ? 1 : -1); }); },
  });
}

/* ------------------------------------------------------------------ sets --- */

/** A room: floor, back and side walls, a skirting board; open towards +z for the camera. Returns the group. */
function room(parent, { w = 4, d = 3, h = 1.6, wall = '#e8e0cc', floor, floorRepeat = 4, window: win = null }) {
  const g = group(parent);
  const floorMat = new THREE.MeshPhysicalMaterial({ map: floor, roughness: 0.35, clearcoat: 0.3 });
  floor.repeat.set(floorRepeat * w / 4, floorRepeat * d / 4);
  add(g, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), floorMat, [0, 0, 0], false);
  const wallMat = new THREE.MeshStandardMaterial({ map: plaster(wall), roughness: 0.9 });
  add(g, new THREE.PlaneGeometry(w, h), wallMat, [0, h / 2, -d / 2], false);
  for (const sx of [-1, 1]) add(g, new THREE.PlaneGeometry(d, h).rotateY(-sx * Math.PI / 2), wallMat, [sx * w / 2, h / 2, 0], false);
  add(g, new THREE.BoxGeometry(w, 0.06, 0.015), matte('#f2eee4', 0.5), [0, 0.03, -d / 2 + 0.008]);
  if (win) {
    const [x, y, ww, wh] = win;
    const f = group(g, [x, y, -d / 2 + 0.01]);
    add(f, new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: view(), toneMapped: true }), [0, 0, -0.005], false);
    const frame = matte('#f4f1e8', 0.5);
    for (const [fx, fy, fw, fh] of [[0, wh / 2, ww + 0.06, 0.04], [0, -wh / 2, ww + 0.1, 0.05], [-ww / 2, 0, 0.04, wh], [ww / 2, 0, 0.04, wh], [0, 0, 0.025, wh], [0, wh * 0.1, ww, 0.025]]) add(f, new THREE.BoxGeometry(fw, fh, 0.04), frame, [fx, fy, 0.01]);
    // Daylight through the window, falling into the room.
    const sun = new THREE.PointLight('#fff2dc', 0.6, 3, 1.5);
    sun.position.set(x, y, -d / 2 + 0.5);
    g.add(sun);
  }
  return g;
}

/** A wooden cabinet run with a worktop: kitchen units, a lab bench. Front along +z at z 0; top at y `h`. */
function counter(parent, { w = 2.2, d = 0.6, h = 0.36, top, door = '#e9e2cf', handle = '#c0c4c8', at = [0, 0, 0] }) {
  const g = group(parent, at);
  add(g, new THREE.BoxGeometry(w, h - 0.03, d - 0.04), matte(door, 0.6), [0, (h - 0.03) / 2, -d / 2]);
  add(g, new THREE.BoxGeometry(w + 0.02, 0.03, d), top, [0, h - 0.015, -d / 2 + 0.01]);
  const n = Math.round(w / 0.36);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + (i + 0.5) * (w / n);
    add(g, new THREE.BoxGeometry(w / n - 0.012, h - 0.07, 0.012), matte(door, 0.45), [x, (h - 0.03) / 2, 0.006 - 0.02]);
    add(g, new THREE.BoxGeometry(0.06, 0.008, 0.012), metal(handle, 0.3), [x, h - 0.08, 0.002]);
  }
  add(g, new THREE.BoxGeometry(w, 0.03, d - 0.08), matte('#2a2622', 0.9), [0, 0.015, -d / 2 + 0.02]);
  return g;
}

/** A small potted plant: a terracotta pot and a bushy ball of leaves. */
function plant(parent, at, s = 1) {
  const g = group(parent, at);
  add(g, new THREE.CylinderGeometry(0.05 * s, 0.038 * s, 0.08 * s, 20), matte('#b5603a', 0.85), [0, 0.04 * s, 0]);
  const rand = rng(Math.round(at[0] * 100 + at[2] * 10));
  for (let k = 0; k < 9; k++) add(g, new THREE.SphereGeometry(0.035 * s, 10, 8), matte(k % 2 ? '#4f8a3c' : '#3f7430', 0.7), [(rand() - 0.5) * 0.07 * s, (0.1 + rand() * 0.08) * s, (rand() - 0.5) * 0.07 * s]);
  return g;
}

/** A tree for outside: a trunk and a few clumps of leaves. */
function tree(parent, at, s = 1, seed = 1) {
  const g = group(parent, at), rand = rng(seed);
  add(g, new THREE.CylinderGeometry(0.05 * s, 0.08 * s, 1.2 * s, 10), matte('#5a4030', 0.9), [0, 0.6 * s, 0]);
  for (let k = 0; k < 6; k++) add(g, new THREE.IcosahedronGeometry((0.35 + rand() * 0.2) * s, 1), matte(['#4c7a34', '#5b8c3a', '#3f6a2e'][k % 3], 0.85), [(rand() - 0.5) * 0.6 * s, (1.3 + rand() * 0.5) * s, (rand() - 0.5) * 0.6 * s]);
  return g;
}

/** Grass that is not a flat colour: mown stripes and clover patches. */
const grass = () => once('grass', () => tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
  const stripe = Math.floor(u * 6) % 2 ? 1.06 : 0.95, n = noise(u, v, 5, 8);
  return [70 * stripe * (0.8 + n * 0.4), 128 * stripe * (0.85 + n * 0.3), 52 * stripe * (0.8 + n * 0.4)];
}), { repeat: [8, 8] }));

/** The cemetery: a gentle green hill, a low stone wall, trees, the headstone and the small plot in front of it. */
export function buildCemetery() {
  const g = group(null, CEMETERY.toArray());
  add(g, new THREE.CircleGeometry(30, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass(), roughness: 0.95 }), [0, 0, 0], false);
  const stone = new THREE.MeshPhysicalMaterial({ color: '#9a9a96', roughness: 0.6, roughnessMap: roughMap(256, 0.6, 0.4, 8), normalMap: normalMap(256, (u, v) => noise(u, v, 5, 12), 2), normalScale: new THREE.Vector2(0.4, 0.4), clearcoat: 0.3 });
  // The headstone: rounded top, polished face, a crisp carved where a name would be (no real name is shown).
  const head = group(g, [0, 0, -0.35]);
  const shape = new THREE.Shape(); shape.moveTo(-0.22, 0); shape.lineTo(-0.22, 0.42); shape.absarc(0, 0.42, 0.22, Math.PI, 0, true); shape.lineTo(0.22, 0); shape.lineTo(-0.22, 0);
  add(head, new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3, curveSegments: 24 }), stone, [0, 0.05, -0.035]);
  add(head, new THREE.BoxGeometry(0.56, 0.05, 0.2), stone, [0, 0.025, 0]);
  const carve = add(head, saddleGeo().clone().scale(2.2, 2.2, 2.2).rotateX(Math.PI / 2), matte('#6d6d6a', 0.7), [0, 0.43, 0.047]);
  carve.castShadow = false;
  add(head, new THREE.TorusGeometry(0.15, 0.006, 6, 48), matte('#6d6d6a', 0.7), [0, 0.43, 0.046]);
  // The plot: a neat rectangle of turned earth with a small hole, and flowers either side.
  add(g, new THREE.BoxGeometry(0.5, 0.02, 0.4), matte('#4a3424', 0.95), [0, 0.01, 0.0]);
  add(g, new THREE.CylinderGeometry(0.075, 0.07, 0.022, 24), matte('#1e140c', 1), [0, 0.012, 0.0]);
  const mound = add(g, new THREE.SphereGeometry(0.08, 16, 10, 0, TAU, 0, Math.PI / 2), matte('#5a4030', 0.95), [0.17, 0.02, 0.08]);
  mound.scale.set(1, 0.5, 0.8);
  for (const [x, z, c] of [[-0.18, -0.12, '#f2c4d8'], [0.18, -0.13, '#ffd34a'], [-0.2, 0.12, '#ffffff']]) {
    const f = group(g, [x, 0.02, z]);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU, r = k ? 0.03 : 0;
      add(f, new THREE.CylinderGeometry(0.002, 0.002, 0.12, 4), matte('#3f7a2e'), [Math.cos(a) * r, 0.06, Math.sin(a) * r]);
      add(f, new THREE.SphereGeometry(0.018, 10, 8), matte(c, 0.6), [Math.cos(a) * r * 1.3, 0.12 + (k % 3) * 0.01, Math.sin(a) * r * 1.3]);
    }
  }
  // Other old stones further off, a low wall, trees: a quiet country churchyard.
  const rand = rng(9);
  for (let k = 0; k < 9; k++) {
    const x = (k % 3 - 1) * 1.3 + (rand() - 0.5) * 0.3, z = -1.4 - Math.floor(k / 3) * 1.1;
    const s = add(g, new THREE.BoxGeometry(0.34, 0.42 + rand() * 0.2, 0.06), stone, [x, 0.22, z]);
    s.rotation.set((rand() - 0.5) * 0.08, (rand() - 0.5) * 0.2, (rand() - 0.5) * 0.06);
  }
  const wall = new THREE.MeshStandardMaterial({ color: '#b8ad98', roughness: 0.95, normalMap: normalMap(256, (u, v) => Math.abs(Math.sin(u * 40)) * 0.3 + noise(u, v, 4, 8), 2, [6, 1]) });
  add(g, new THREE.BoxGeometry(9, 0.32, 0.25), wall, [0, 0.16, -4.6]);
  [[-2.6, -3.6, 1.3, 1], [2.9, -3.2, 1.5, 2], [-4.2, -1.2, 1.2, 3], [4.4, -0.5, 1.4, 4], [0.6, -6.5, 1.8, 5], [-1.8, -7, 1.6, 6]].forEach(([x, z, s, seed]) => tree(g, [x, 0, z], s, seed));
  return g;
}

/** The kitchen: tiled backsplash, a window over the counter, a toaster and a jar; the bag, the plate, a rolling pin. */
export function buildKitchen() {
  const g = group(null, KITCHEN.toArray());
  room(g, { w: 3.2, d: 2.4, h: 1.5, wall: '#efe6cf', floor: tiles('#f1ece0', '#b8b0a0', 6, { check: '#2f3a48' }), window: [0.4, 0.82, 0.8, 0.5] });
  counter(g, { w: 3.0, d: 0.62, h: 0.36, top: wood('#9a6a40', { repeat: [3, 1] }), door: '#cfe0d8', at: [0, 0, -0.58] });
  const splash = new THREE.MeshPhysicalMaterial({ map: tiles('#bfe3d4', '#f4f1e6', 8), roughness: 0.2, clearcoat: 0.6 });
  splash.map.repeat.set(4, 1);
  add(g, new THREE.PlaneGeometry(3.0, 0.42), splash, [0, 0.57, -1.19], false);
  // A chrome toaster, a biscuit jar, a plant on the sill.
  add(g, new THREE.CapsuleGeometry(0.06, 0.1, 6, 16).rotateZ(Math.PI / 2).scale(1, 1.2, 1), metal('#e4e6ea', 0.12), [-1.3, 0.435, -1.0]);
  add(g, new THREE.BoxGeometry(0.12, 0.012, 0.11), matte('#141414', 0.4), [-1.3, 0.51, -1.0]);
  add(g, new THREE.CylinderGeometry(0.07, 0.07, 0.18, 32), glass('#d8e8f0', 0.05), [1.1, 0.45, -1.0]);
  add(g, new THREE.CylinderGeometry(0.074, 0.074, 0.03, 32), matte('#c0392b', 0.4), [1.1, 0.555, -1.0]);
  plant(g, [0.4, 0.57, -1.12], 1.2);
  return g;
}

/** A rolling pin: a wooden roller with a handle each end, lying along x. */
export function buildRollingPin() {
  const g = new THREE.Group(), w = wood('#c8945a', { coat: 0.3 });
  add(g, new THREE.CylinderGeometry(0.045, 0.045, 0.34, 32).rotateZ(Math.PI / 2), w);
  for (const sx of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.06, 12).rotateZ(Math.PI / 2), w, [sx * 0.2, 0, 0]);
    add(g, new THREE.SphereGeometry(0.022, 16, 12), w, [sx * 0.245, 0, 0]);
  }
  return g;
}

/** Fred's lab: green walls, a chalkboard with his saddle drawn on it, a wall clock, a shelf, the bench and its glassware. */
export function buildLab() {
  const g = group(null, LAB.toArray());
  room(g, { w: 3.6, d: 2.4, h: 1.6, wall: '#bcd0c0', floor: tiles('#d8d2c4', '#8a8478', 5), window: [1.15, 0.9, 0.6, 0.6] });
  counter(g, { w: 2.4, d: 0.6, h: 0.38, top: matte('#2e3236', 0.35), door: '#7a5a3c', at: [-0.2, 0, -0.5] });
  // The chalkboard: the shape that stacks, and its equation (a hyperbolic paraboloid).
  const board = tex(1024, 560, (ctx, w, h) => {
    ctx.fillStyle = '#25392c'; ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k++) { ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.04})`; ctx.fillRect(Math.random() * w, Math.random() * h, 30, 2); }
    ctx.strokeStyle = 'rgba(245,245,235,0.9)'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.ellipse(300, 240, 200, 90, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(100, 240); ctx.quadraticCurveTo(300, 120, 500, 240); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(300, 150); ctx.quadraticCurveTo(250, 240, 300, 330); ctx.stroke();
    for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.ellipse(300, 470 - k * 22, 120, 30, 0, Math.PI, TAU); ctx.stroke(); }
    ctx.fillStyle = 'rgba(245,245,235,0.92)'; ctx.font = 'italic 64px Georgia, serif';
    ctx.fillText('z = x² − y²', 600, 200);
    ctx.font = 'italic 40px Georgia, serif'; ctx.fillText('stacks ✓', 640, 300); ctx.fillText('no breaks ✓', 640, 360);
  });
  add(g, new THREE.BoxGeometry(1.3, 0.72, 0.03), wood('#6a4a2a'), [-0.55, 0.92, -1.19]);
  add(g, new THREE.PlaneGeometry(1.22, 0.64), new THREE.MeshStandardMaterial({ map: board, roughness: 0.95 }), [-0.55, 0.92, -1.17], false);
  // The shelf on the right wall, where the idea will sit for years.
  const shelf = group(g, [0.95, 0.75, -1.05]);
  add(shelf, new THREE.BoxGeometry(0.7, 0.025, 0.24), wood('#8a6038'), [0, 0, 0]);
  for (const sx of [-1, 1]) add(shelf, new THREE.BoxGeometry(0.02, 0.1, 0.18), metal('#555a60', 0.4), [sx * 0.3, -0.055, -0.02]);
  add(shelf, new THREE.CylinderGeometry(0.05, 0.05, 0.12, 20), glass('#c8a85a', 0.1), [-0.22, 0.073, 0]);
  add(shelf, new THREE.BoxGeometry(0.12, 0.16, 0.1), matte('#8a3a2a', 0.8), [0.24, 0.093, -0.02]);
  g.shelf = shelf;
  // The wall clock, whose hands spin for "years".
  const clock = group(g, [0.95, 1.22, -1.17]);
  add(clock, new THREE.CylinderGeometry(0.13, 0.13, 0.03, 40).rotateX(Math.PI / 2), matte('#f6f2e8', 0.4), [0, 0, 0]);
  add(clock, new THREE.TorusGeometry(0.13, 0.012, 8, 40), metal('#2a2a2a', 0.4), [0, 0, 0.01]);
  for (let k = 0; k < 12; k++) add(clock, new THREE.BoxGeometry(0.008, 0.02, 0.004), matte('#222'), [Math.sin(k * TAU / 12) * 0.11, Math.cos(k * TAU / 12) * 0.11, 0.018]);
  const hand = (len, w) => { const p = group(clock, [0, 0, 0.022]); add(p, new THREE.BoxGeometry(w, len, 0.004), matte('#111'), [0, len / 2 - 0.01, 0]); return p; };
  g.hour = hand(0.07, 0.012); g.minute = hand(0.105, 0.008);
  // Glassware on the bench: flasks, a rack of tubes, a burner.
  const bench = group(g, [-0.2, 0.38, -0.5]);
  add(bench, new THREE.SphereGeometry(0.06, 24, 16), glass('#cfe8f2', 0.03), [-1.0, 0.06, -0.35]);
  add(bench, new THREE.CylinderGeometry(0.015, 0.015, 0.1, 16), glass('#cfe8f2', 0.03), [-1.0, 0.15, -0.35]);
  add(bench, new THREE.CylinderGeometry(0.05, 0.05, 0.03, 24), new THREE.MeshPhysicalMaterial({ color: '#4ab06a', roughness: 0.1, transparent: true, opacity: 0.7 }), [-1.0, 0.03, -0.35]);
  for (let k = 0; k < 5; k++) add(bench, new THREE.CylinderGeometry(0.012, 0.012, 0.12, 12), glass('#e0f0f8', 0.03), [-0.78 + k * 0.035, 0.07, -0.42]);
  add(bench, new THREE.BoxGeometry(0.2, 0.02, 0.05), wood('#8a6038'), [-0.71, 0.03, -0.42]);
  return g;
}

/** The machine on Fred's bench: a bowl of mash, a press that stamps the saddle shape, and a tray the crisps stack in. */
export function buildMachine() {
  const g = new THREE.Group();
  const steel = metal('#b8bcc2', 0.3), dark = paint('#2f4a6a', { rough: 0.4, coat: 0.5 });
  // The bowl of mash, lumpy and pale.
  const bowl = group(g, [-0.42, 0, 0]);
  add(bowl, new THREE.SphereGeometry(0.1, 32, 16, 0, TAU, Math.PI / 2, Math.PI / 2).translate(0, 0.1, 0), new THREE.MeshPhysicalMaterial({ color: '#e8eef2', roughness: 0.2, clearcoat: 0.3, side: THREE.DoubleSide }), [0, 0, 0]);
  const mashGeo = new THREE.CircleGeometry(0.092, 32, 0, TAU).rotateX(-Math.PI / 2);
  const mp = mashGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) mp.setY(i, (noise(mp.getX(i) * 4 + 0.5, mp.getZ(i) * 4 + 0.5, 3, 8) - 0.4) * 0.03);
  mashGeo.computeVertexNormals();
  add(bowl, mashGeo, matte('#f1e2a8', 0.75), [0, 0.085, 0]);
  const spoon = group(bowl, [0.03, 0.09, 0]);
  add(spoon, new THREE.CylinderGeometry(0.006, 0.006, 0.2, 8), wood('#b88a5a'), [0, 0.1, 0]);
  add(spoon, new THREE.SphereGeometry(0.022, 12, 8).scale(1, 0.4, 1.3), wood('#b88a5a'), [0, 0, 0]);
  g.spoon = spoon;
  // The press: a frame, a plate that comes down, the saddle-shaped die under it.
  const press = group(g, [0, 0, 0]);
  add(press, new THREE.BoxGeometry(0.28, 0.03, 0.22), dark, [0, 0.015, 0]);
  for (const sx of [-1, 1]) add(press, new THREE.CylinderGeometry(0.012, 0.012, 0.36, 12), steel, [sx * 0.11, 0.18, 0]);
  add(press, new THREE.BoxGeometry(0.28, 0.04, 0.08), dark, [0, 0.37, 0]);
  const ram = group(press, [0, 0.25, 0]);
  add(ram, new THREE.CylinderGeometry(0.014, 0.014, 0.12, 12), steel, [0, 0.06, 0]);
  add(ram, new THREE.BoxGeometry(0.16, 0.025, 0.12), steel, [0, -0.01, 0]);
  add(press, new THREE.BoxGeometry(0.16, 0.02, 0.12), steel, [0, 0.04, 0]);
  const sheet = add(press, new THREE.BoxGeometry(0.15, 0.006, 0.11), matte('#f3dd9a', 0.7), [0, 0.053, 0]);
  g.ram = ram; g.sheet = sheet;
  const fresh = buildSaddle(); fresh.position.set(0, 0.07, 0); press.add(fresh); g.fresh = fresh;
  // The tray: a little cradle the stack builds in.
  const tray = group(g, [0.42, 0, 0]);
  add(tray, new THREE.CylinderGeometry(0.075, 0.08, 0.02, 32), dark, [0, 0.01, 0]);
  const stack = buildStack(70); stack.position.y = 0.02; tray.add(stack); g.stack = stack;
  g.tray = tray;
  return g;
}

/** The street outside a crisp factory: brick walls, a pavement, a lamp post; the protesters' placards are built apart. */
export function buildStreet() {
  const g = group(null, STREET.toArray());
  const flag = new THREE.MeshStandardMaterial({ map: tiles('#b4ada2', '#8a847a', 4), roughness: 0.9 }); flag.map.repeat.set(6, 3);
  add(g, new THREE.PlaneGeometry(8, 4).rotateX(-Math.PI / 2), flag, [0, 0, 0], false);
  add(g, new THREE.PlaneGeometry(8, 3).rotateX(-Math.PI / 2), matte('#3a3a3c', 0.85), [0, -0.005, 3.2], false);
  const b = new THREE.MeshStandardMaterial({ map: bricks(), roughness: 0.9, normalMap: normalMap(256, (u, v) => ((Math.floor(v * 16) % 2 ? u + 1 / 16 : u) * 8 % 1 < 0.05 || v * 16 % 1 < 0.1 ? 0 : 1), 1.5) });
  b.map.repeat.set(3, 1.5); b.normalMap.repeat.set(3, 1.5);
  add(g, new THREE.BoxGeometry(8, 2.2, 0.2), b, [0, 1.1, -1.2]);
  // The factory door and its sign, and a window.
  add(g, new THREE.BoxGeometry(0.62, 0.95, 0.06), paint('#2a4a3a', { rough: 0.4 }), [0.9, 0.475, -1.08]);
  const sign = decal('CRISP WORKS', 1.4, 0.24, { colour: '#f3ead2', font: '900 140px Georgia, serif' });
  add(g, new THREE.BoxGeometry(1.5, 0.3, 0.04), paint('#7a1f1f', { rough: 0.4 }), [0, 1.35, -1.08]);
  sign.position.set(0, 1.35, -1.055); g.add(sign);
  add(g, new THREE.BoxGeometry(0.8, 0.6, 0.04), glass('#2a3640', 0.05), [-1.1, 0.75, -1.09]);
  add(g, new THREE.BoxGeometry(0.86, 0.66, 0.03), matte('#ece6d6', 0.5), [-1.1, 0.75, -1.1]);
  const post = group(g, [-2.0, 0, -0.6]);
  add(post, new THREE.CylinderGeometry(0.025, 0.035, 1.6, 12), paint('#1f2a2a', { rough: 0.4 }), [0, 0.8, 0]);
  add(post, new THREE.ConeGeometry(0.09, 0.12, 8), paint('#1f2a2a', { rough: 0.4 }), [0, 1.66, 0]);
  add(post, new THREE.SphereGeometry(0.05, 12, 8), lamp('#ffe6b0', 1.2), [0, 1.58, 0]);
  return g;
}

/** A protest placard on a stick, with its words. */
export function buildPlacard(text) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.012, 0.42, 0.012), wood('#c09a6a'), [0, 0.21, 0]);
  add(g, new THREE.BoxGeometry(0.36, 0.22, 0.008), matte('#fbf6e8', 0.85), [0, 0.46, 0.008]);
  const words = decal(text, 0.32, 0.16, { colour: '#c4161c', font: '900 200px "Arial Rounded MT Bold", Arial, sans-serif' });
  words.position.set(0, 0.46, 0.014);
  g.add(words);
  return g;
}

/** An American office of the 1970s: wood panels, a window with blinds, a filing cabinet, the flag, the desk. */
export function buildOffice() {
  const g = group(null, OFFICE.toArray());
  room(g, { w: 3, d: 2.4, h: 2.4, wall: '#d8cdb4', floor: tiles('#8a6a4a', '#6a5038', 4), floorRepeat: 2, window: [0.7, 0.85, 0.55, 0.5] });
  const desk = group(g, [0, 0, -0.35]);
  add(desk, new THREE.BoxGeometry(0.9, 0.03, 0.45), wood('#6a4428', { repeat: [2, 1] }), [0, 0.3, 0]);
  for (const sx of [-1, 1]) add(desk, new THREE.BoxGeometry(0.22, 0.29, 0.42), wood('#5a3a22'), [sx * 0.33, 0.145, 0]);
  add(desk, new THREE.BoxGeometry(0.16, 0.012, 0.12), matte('#2a5a3a', 0.6), [-0.3, 0.32, 0.05]);
  add(desk, new THREE.CylinderGeometry(0.035, 0.03, 0.08, 16), matte('#e8e2d0', 0.5), [0.36, 0.355, -0.1]);
  g.desk = desk;
  // The stars and stripes on a pole, by the window.
  const flagTex = tex(380, 200, (ctx, w, h) => {
    for (let k = 0; k < 13; k++) { ctx.fillStyle = k % 2 ? '#ffffff' : '#b22234'; ctx.fillRect(0, (k * h) / 13, w, h / 13 + 1); }
    ctx.fillStyle = '#3c3b6e'; ctx.fillRect(0, 0, w * 0.4, (h * 7) / 13);
    ctx.fillStyle = '#ffffff';
    for (let r = 0; r < 9; r++) for (let c = 0; c < (r % 2 ? 5 : 6); c++) { ctx.beginPath(); ctx.arc(10 + c * 25 + (r % 2 ? 12 : 0), 8 + r * 11.5, 3, 0, TAU); ctx.fill(); }
  });
  const pole = group(g, [-0.62, 0, -0.78]);
  add(pole, new THREE.CylinderGeometry(0.01, 0.01, 1.15, 8), wood('#c8a060'), [0, 0.575, 0]);
  add(pole, new THREE.SphereGeometry(0.02, 12, 8), metal('#d4b050', 0.3), [0, 1.16, 0]);
  const flag = new THREE.PlaneGeometry(0.42, 0.26, 16, 4);
  const fp = flag.attributes.position;
  for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin((fp.getX(i) + 0.21) * 9) * 0.02 * ((fp.getX(i) + 0.21) / 0.42));
  flag.computeVertexNormals();
  add(pole, flag, new THREE.MeshStandardMaterial({ map: flagTex, roughness: 0.8, side: THREE.DoubleSide }), [0.22, 0.98, 0]);
  add(pole, new THREE.CylinderGeometry(0.08, 0.1, 0.04, 16), wood('#5a3a22'), [0, 0.02, 0]);
  // A filing cabinet.
  const cab = group(g, [1.05, 0, -0.95]);
  add(cab, new THREE.BoxGeometry(0.3, 0.6, 0.32), paint('#7a8a7a', { rough: 0.45 }), [0, 0.3, 0]);
  for (let k = 0; k < 3; k++) add(cab, new THREE.BoxGeometry(0.08, 0.012, 0.01), metal('#cfd2d6', 0.3), [0, 0.5 - k * 0.19, 0.165]);
  return g;
}

/** A rubber stamp: a wooden knob and handle on an ink pad's block. */
export function buildStamp() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.16, 0.035, 0.08), wood('#7a5030'), [0, 0.0175, 0]);
  add(g, new THREE.BoxGeometry(0.15, 0.008, 0.07), matte('#2a2a2a', 0.8), [0, -0.004, 0]);
  add(g, new THREE.CylinderGeometry(0.018, 0.022, 0.09, 16), wood('#9a6a40'), [0, 0.08, 0]);
  add(g, new THREE.SphereGeometry(0.035, 20, 14), plastic('#c0262c', 0.3), [0, 0.135, 0]);
  return g;
}

/** A British courtroom: oak panelling, the judges' bench raised behind its rail, a clock, the lectern, the benches. */
export function buildCourt() {
  const g = group(null, COURT.toArray());
  room(g, { w: 3.6, d: 3, h: 2.6, wall: '#e6dcc4', floor: tiles('#6a4a32', '#4a3422', 3), floorRepeat: 3 });
  const oak = wood('#7a5230', { repeat: [3, 1] });
  // Panelling to 1.0, with the raised bench along the back.
  add(g, new THREE.BoxGeometry(3.6, 1.0, 0.04), oak, [0, 0.5, -1.47]);
  for (let k = 0; k < 9; k++) add(g, new THREE.BoxGeometry(0.3, 0.7, 0.02), wood('#6a4428'), [-1.6 + k * 0.4, 0.5, -1.44]);
  const bench = group(g, [0, 0, -1.1]);
  add(bench, new THREE.BoxGeometry(2.0, 0.22, 0.7), oak, [0, 0.11, 0]);
  add(bench, new THREE.BoxGeometry(2.0, 0.42, 0.06), oak, [0, 0.43, 0.33]);
  add(bench, new THREE.BoxGeometry(2.04, 0.03, 0.12), wood('#5a3a20'), [0, 0.65, 0.33]);
  for (let k = 0; k < 5; k++) add(bench, new THREE.BoxGeometry(0.34, 0.3, 0.012), wood('#6a4428'), [-0.8 + k * 0.4, 0.42, 0.365]);
  g.bench = bench;
  // Three tall chairs, one for each judge.
  for (const x of [-0.5, 0, 0.5]) {
    add(bench, new THREE.BoxGeometry(0.26, 0.5, 0.05), new THREE.MeshPhysicalMaterial({ color: '#7a1a24', roughness: 0.6, sheen: 0.6 }), [x, 0.5, -0.18]);
    add(bench, new THREE.BoxGeometry(0.28, 0.04, 0.05), oak, [x, 0.76, -0.18]);
  }
  // A clock high on the wall, green leather benches for the public, the barrister's lectern.
  const clock = group(g, [1.1, 1.35, -1.46]);
  add(clock, new THREE.CylinderGeometry(0.12, 0.12, 0.04, 40).rotateX(Math.PI / 2), matte('#f4efe0', 0.4), [0, 0, 0.02]);
  add(clock, new THREE.TorusGeometry(0.12, 0.014, 8, 40), metal('#b08a3a', 0.3), [0, 0, 0.04]);
  add(clock, new THREE.BoxGeometry(0.008, 0.08, 0.004), matte('#111'), [0, 0.035, 0.045]);
  add(clock, new THREE.BoxGeometry(0.06, 0.008, 0.004), matte('#111'), [0.025, 0, 0.045]);
  for (const z of [0.9, 1.3]) {
    add(g, new THREE.BoxGeometry(2.2, 0.05, 0.25), new THREE.MeshPhysicalMaterial({ color: '#2e5a3e', roughness: 0.5, sheen: 0.5 }), [0, 0.2, z]);
    add(g, new THREE.BoxGeometry(2.2, 0.3, 0.04), oak, [0, 0.3, z + 0.14]);
  }
  const lectern = group(g, [0.28, 0, 0.05]);
  add(lectern, new THREE.BoxGeometry(0.32, 0.4, 0.22), oak, [0, 0.2, 0]);
  add(lectern, new THREE.BoxGeometry(0.36, 0.025, 0.26), wood('#5a3a20'), [0, 0.41, 0]);
  g.lectern = lectern;
  add(g, new THREE.BoxGeometry(0.3, 0.012, 0.22), matte('#f4f0e6', 0.8), [0.25, 0.43, 0.03]);
  return g;
}

/** A pile of pound coins, and the box marked TAX they slide into. `pile.show(p)` grows it. */
export function buildCoins() {
  const g = new THREE.Group(), n = 60, rand = rng(21);
  const coin = new THREE.CylinderGeometry(0.03, 0.03, 0.008, 24);
  const items = Array.from({ length: n }, (_, k) => ({ at: [(rand() - 0.5) * 0.06 * (1 + k / 30), 0.004 + k * 0.0028 + rand() * 0.01, (rand() - 0.5) * 0.06 * (1 + k / 30)], turn: [(rand() - 0.5) * 0.4, rand() * 3, (rand() - 0.5) * 0.4] }));
  const mesh = scatter(g, coin, metal('#d8b04a', 0.25), items);
  mesh.frustumCulled = false;
  return Object.assign(g, { show(p) { mesh.count = Math.round(n * p); } });
}

/** A wooden ruling board on the judges' rail that flips from blank to "CRISPS ✓". */
export function buildVerdict() {
  const g = new THREE.Group();
  const back = add(g, new THREE.BoxGeometry(0.62, 0.2, 0.02), wood('#5a3a20'), [0, 0, 0]);
  const words = decal('CRISPS ✓', 0.56, 0.16, { colour: '#f6e7b0', font: '900 160px Georgia, "Noto Color Emoji", serif' });
  words.position.z = 0.012; back.add(words);
  return g;
}

/** Fred's sitting room: wallpaper, a fireplace with a mantel, an armchair, a lamp, a framed picture of his tube. */
export function buildHome() {
  const g = group(null, HOME.toArray());
  const paper = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = Math.sin(u * TAU * 6) * 0.5 + 0.5, f = (Math.sin(v * TAU * 8 + Math.sin(u * TAU * 6) * 2) * 0.5 + 0.5) * s; return [214 - f * 30, 196 - f * 30, 160 - f * 24]; }), { repeat: [4, 2] });
  room(g, { w: 3.2, d: 2.6, h: 1.55, wall: '#d8c8a8', floor: tiles('#7a5234', '#5a3a22', 6), floorRepeat: 2, window: [-1.0, 0.85, 0.5, 0.55] });
  add(g, new THREE.PlaneGeometry(3.2, 1.0), new THREE.MeshStandardMaterial({ map: paper, roughness: 0.9 }), [0, 1.0, -1.29], false);
  add(g, new THREE.BoxGeometry(3.2, 0.05, 0.03), wood('#6a4428'), [0, 0.5, -1.28]);
  // Fireplace and mantel; on it, his first tube, under a little glass dome.
  const fire = group(g, [0.35, 0, -1.2]);
  add(fire, new THREE.BoxGeometry(0.8, 0.6, 0.16), new THREE.MeshPhysicalMaterial({ color: '#efe8dc', roughness: 0.3, clearcoat: 0.5 }), [0, 0.3, 0]);
  add(fire, new THREE.BoxGeometry(0.42, 0.36, 0.17), matte('#1a1512', 0.9), [0, 0.18, 0.01]);
  add(fire, new THREE.BoxGeometry(0.9, 0.04, 0.24), new THREE.MeshPhysicalMaterial({ color: '#f4efe6', roughness: 0.25, clearcoat: 0.6 }), [0, 0.62, 0.02]);
  for (let k = 0; k < 3; k++) add(fire, new THREE.CylinderGeometry(0.025, 0.025, 0.2, 10).rotateZ(Math.PI / 2), wood('#5a3a20'), [0, 0.04 + k * 0.03, 0.03 + (k % 2) * 0.03]);
  const glow = new THREE.PointLight('#ff9a4a', 0.5, 1.4, 1.5); glow.position.set(0, 0.15, 0.25); fire.add(glow);
  add(fire, new THREE.SphereGeometry(0.06, 12, 8).scale(1.6, 0.8, 1), lamp('#ff8a3a', 2.5), [0, 0.1, 0.03]);
  g.fire = fire;
  // The framed picture over the mantel: his tube, drawn.
  const pic = tex(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#f2ead6'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#c8102e'; ctx.fillRect(w * 0.36, h * 0.18, w * 0.28, h * 0.66);
    ctx.fillStyle = '#d8dade'; ctx.fillRect(w * 0.34, h * 0.15, w * 0.32, h * 0.04); ctx.fillRect(w * 0.34, h * 0.83, w * 0.32, h * 0.03);
    ctx.fillStyle = '#f2c95c'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.5, 22, 15, 0, 0, TAU); ctx.fill();
  });
  add(g, new THREE.BoxGeometry(0.32, 0.4, 0.03), metal('#b8923a', 0.35), [0.35, 0.98, -1.27]);
  add(g, new THREE.PlaneGeometry(0.27, 0.34), new THREE.MeshStandardMaterial({ map: pic, roughness: 0.8 }), [0.35, 0.98, -1.25], false);
  // The armchair, a side table and a lamp, a rug.
  const chair = group(g, [-0.35, 0, -0.45]);
  const fabric = new THREE.MeshPhysicalMaterial({ color: '#4a6a5a', roughness: 0.8, sheen: 0.8, sheenColor: new THREE.Color('#9ac0aa') });
  add(chair, new THREE.BoxGeometry(0.46, 0.18, 0.42), fabric, [0, 0.16, 0]);
  add(chair, new THREE.BoxGeometry(0.46, 0.42, 0.1), fabric, [0, 0.42, -0.18]);
  for (const sx of [-1, 1]) add(chair, new THREE.BoxGeometry(0.08, 0.3, 0.42), fabric, [sx * 0.21, 0.27, 0]);
  for (const [x, z] of [[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]]) add(chair, new THREE.CylinderGeometry(0.014, 0.01, 0.07, 8), wood('#4a3020'), [x, 0.035, z]);
  g.chair = chair;
  const side = group(g, [0.15, 0, -0.55]);
  add(side, new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), wood('#6a4428'), [0, 0.3, 0]);
  add(side, new THREE.CylinderGeometry(0.015, 0.015, 0.3, 8), wood('#6a4428'), [0, 0.15, 0]);
  add(side, new THREE.CylinderGeometry(0.04, 0.05, 0.14, 16), matte('#c8b48a', 0.5), [0.04, 0.38, 0]);
  add(side, new THREE.CylinderGeometry(0.05, 0.09, 0.1, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#f8ead0', roughness: 0.8, emissive: '#ffcf8a', emissiveIntensity: 0.4, side: THREE.DoubleSide }), [0.04, 0.5, 0]);
  add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.006, 48).scale(1.3, 1, 0.8), new THREE.MeshStandardMaterial({ color: '#8a3a2e', roughness: 0.95 }), [-0.1, 0.003, -0.2], false);
  return g;
}

/** The shop's aisle: shelves of tubes in every flavour's colour, a tiled floor, strip lights. */
export function buildShop() {
  const g = group(null, SHOP.toArray());
  room(g, { w: 3.2, d: 2.6, h: 2.2, wall: '#f2f0ea', floor: tiles('#e8e6e0', '#c8c4bc', 6) });
  const shelf = group(g, [0, 0, -0.95]);
  add(shelf, new THREE.BoxGeometry(2.2, 1.05, 0.04), paint('#e9ecef', { rough: 0.35 }), [0, 0.525, -0.18]);
  for (let r = 0; r < 4; r++) {
    const y = 0.08 + r * 0.25;
    add(shelf, new THREE.BoxGeometry(2.2, 0.018, 0.36), paint('#f4f5f6', { rough: 0.3 }), [0, y, 0]);
    add(shelf, new THREE.BoxGeometry(2.2, 0.04, 0.01), matte(['#e8312a', '#2a7ad8', '#e8312a', '#2a7ad8'][r], 0.5), [0, y - 0.005, 0.18]);
  }
  // Tubes: a row of each colour on each shelf (one tube built per colour, copied).
  const tubes = [];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 15; c++) {
    const colour = FLAVOURS[Math.floor(c / 2.15) % FLAVOURS.length];
    const t = buildTube(colour);
    t.position.set(-1.0 + c * 0.142, 0.089 + r * 0.25, 0.02 + (r % 2) * 0.03);
    t.scale.setScalar(0.62);
    t.userData.colour = colour;
    shelf.add(t);
    tubes.push(t);
  }
  g.tubes = tubes;
  g.shelf = shelf;
  for (const x of [-0.8, 0.8]) add(g, new THREE.BoxGeometry(0.9, 0.02, 0.08), lamp('#ffffff', 1.5), [x, 1.38, 0]);
  return g;
}

/** The road to the shop: a country lane, hedges, the little shop's front with its awning and window, a tree. */
export function buildRoad() {
  const g = group(null, ROAD.toArray());
  add(g, new THREE.CircleGeometry(25, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass(), roughness: 0.95 }), [0, -0.002, 0], false);
  const tarmac = new THREE.MeshStandardMaterial({ color: '#3c3c3e', roughness: 0.9, roughnessMap: roughMap(256, 0.85, 0.3, 8, [10, 2]) });
  add(g, new THREE.PlaneGeometry(14, 0.9).rotateX(-Math.PI / 2), tarmac, [0, 0.002, 0.5], false);
  for (let k = 0; k < 14; k++) add(g, new THREE.PlaneGeometry(0.25, 0.025).rotateX(-Math.PI / 2), matte('#f0eee6', 0.6), [-6.5 + k * 1, 0.004, 0.5], false);
  add(g, new THREE.PlaneGeometry(2.4, 0.5).rotateX(-Math.PI / 2), matte('#a8a298', 0.85), [0, 0.003, -0.2], false);
  // The shop front: brick, a window of goods, a striped awning, a door.
  const shop = group(g, [0, 0, -0.75]);
  const b = new THREE.MeshStandardMaterial({ map: bricks('#b06a4a'), roughness: 0.9 }); b.map.repeat.set(2, 1);
  add(shop, new THREE.BoxGeometry(2.0, 1.1, 0.6), b, [0, 0.55, -0.3]);
  add(shop, new THREE.CylinderGeometry(0.01, 0.6, 0.36, 4, 1).rotateY(Math.PI / 4).scale(2.4, 1, 0.9), matte('#4a3a34', 0.8), [0, 1.28, -0.3]);
  const awning = tex(512, 64, (ctx, w, h) => { for (let k = 0; k < 16; k++) { ctx.fillStyle = k % 2 ? '#f8f4ea' : '#2a7a4a'; ctx.fillRect((k * w) / 16, 0, w / 16 + 1, h); } });
  const aw = add(shop, new THREE.PlaneGeometry(1.9, 0.32), new THREE.MeshStandardMaterial({ map: awning, roughness: 0.8, side: THREE.DoubleSide }), [0, 0.88, 0.12]);
  aw.rotation.x = -0.9;
  add(shop, new THREE.BoxGeometry(1.0, 0.5, 0.03), glass('#1a2a30', 0.05), [-0.35, 0.5, 0.01]);
  const goods = new THREE.Group(); goods.position.set(-0.35, 0.3, -0.02); shop.add(goods);
  for (let k = 0; k < 9; k++) { const t = buildTube(FLAVOURS[k % FLAVOURS.length]); t.scale.setScalar(0.55); t.position.set(-0.4 + k * 0.1, 0, 0); goods.add(t); }
  add(shop, new THREE.BoxGeometry(0.34, 0.7, 0.03), paint('#2a4a7a', { rough: 0.4 }), [0.55, 0.35, 0.01]);
  const sign = decal('SHOP', 0.8, 0.16, { colour: '#f4ecd2', font: '900 150px Georgia, serif' });
  sign.position.set(0, 1.02, 0.012); shop.add(sign);
  add(shop, new THREE.BoxGeometry(0.9, 0.2, 0.02), paint('#2a4a3a', { rough: 0.4 }), [0, 1.02, 0.0]);
  // Hedges along the lane, trees behind.
  for (const x of [-4, -2.6, 2.6, 4]) add(g, new THREE.CapsuleGeometry(0.17, 1.0, 6, 12).rotateZ(Math.PI / 2), matte('#3f6a2e', 0.9), [x, 0.175, -0.3]);
  [[-3.5, -2.5, 1.4, 11], [3.2, -2.2, 1.2, 12], [-1.8, -3.4, 1.6, 13], [1.6, -3.6, 1.5, 14]].forEach(([x, z, s, seed]) => tree(g, [x, 0, z], s, seed));
  return g;
}

/** The family's car: a dark estate of the 2000s, rounded, with wheels that turn. Faces +x. */
export function buildCar() {
  const g = new THREE.Group();
  const body = paint('#3a4a5e', { rough: 0.25, coat: 0.9 });
  const shell = add(g, new THREE.CapsuleGeometry(0.17, 0.62, 8, 24).rotateZ(Math.PI / 2).scale(1, 0.62, 1.05), body, [0, 0.2, 0]);
  shell.castShadow = true;
  const cabin = add(g, new THREE.CapsuleGeometry(0.14, 0.38, 8, 20).rotateZ(Math.PI / 2).scale(1, 0.75, 0.95), glass('#1a2630', 0.05), [-0.05, 0.33, 0]);
  cabin.castShadow = true;
  const wheels = [];
  for (const [x, z] of [[0.3, 0.17], [-0.3, 0.17], [0.3, -0.17], [-0.3, -0.17]]) {
    const w = group(g, [x, 0.08, z]);
    add(w, new THREE.CylinderGeometry(0.08, 0.08, 0.06, 24).rotateX(Math.PI / 2), matte('#151515', 0.85));
    add(w, new THREE.CylinderGeometry(0.045, 0.045, 0.062, 16).rotateX(Math.PI / 2), metal('#c8ccd0', 0.3));
    wheels.push(w);
  }
  for (const z of [0.1, -0.1]) add(g, new THREE.SphereGeometry(0.025, 10, 8), lamp('#fff6e0', 1.5), [0.47, 0.2, z]);
  return Object.assign(g, { roll(d) { wheels.forEach((w) => { w.rotation.z = -d / 0.08; }); } });
}

/** The cartoon light bulb of an idea, with a glow. */
export function buildBulb() {
  const g = new THREE.Group();
  add(g, new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshStandardMaterial({ color: '#fff6c8', emissive: '#ffe066', emissiveIntensity: 2.2, roughness: 0.2 }), [0, 0.06, 0], false);
  add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 16), metal('#c8ccd0', 0.3), [0, -0.01, 0], false);
  const light = new THREE.PointLight('#ffe680', 0.8, 1.2, 1.5); light.position.y = 0.06; g.add(light);
  return g;
}

/** A salt shaker, big enough to read in a medium shot. */
export function buildShaker() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.03, 0.035, 0.11, 24), glass('#e8f0f4', 0.05), [0, 0.055, 0]);
  add(g, new THREE.CylinderGeometry(0.028, 0.034, 0.08, 24), matte('#ffffff', 0.9), [0, 0.042, 0]);
  add(g, new THREE.SphereGeometry(0.031, 20, 10, 0, TAU, 0, Math.PI / 2), metal('#d0d4d8', 0.25), [0, 0.11, 0]);
  return g;
}

/** Grains of salt or dust falling: `fall(t, on)` places them. */
export function buildGrains(n = 40, colour = '#ffffff') {
  const rand = rng(5), seeds = Array.from({ length: n }, () => [rand() - 0.5, rand() - 0.5, rand()]);
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0035, 6, 4), matte(colour, 0.5), n);
  const m = new THREE.Matrix4();
  return Object.assign(mesh, {
    fall(t, on, h = 0.18) {
      mesh.visible = on;
      seeds.forEach(([x, z, ph], i) => { const p = (t * 1.6 + ph) % 1; m.makeTranslation(x * 0.05 * (1 + p), h * (1 - p), z * 0.05 * (1 + p)); mesh.setMatrixAt(i, m); });
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/** A cobweb in a corner: fine threads in a fan. */
export function buildCobweb(s = 0.2) {
  const g = new THREE.Group(), m = new THREE.LineBasicMaterial({ color: '#e8e8e8', transparent: true, opacity: 0.7 });
  const pts = [];
  for (let k = 0; k <= 6; k++) { const a = (k / 6) * Math.PI / 2; pts.push(new THREE.Vector3(0, 0, 0), new THREE.Vector3(Math.cos(a) * s, -Math.sin(a) * s, 0)); }
  for (let r = 1; r <= 4; r++) for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI / 2, b = ((k + 1) / 6) * Math.PI / 2, rr = (r / 4) * s; pts.push(new THREE.Vector3(Math.cos(a) * rr, -Math.sin(a) * rr, 0), new THREE.Vector3(Math.cos(b) * rr * 0.97, -Math.sin(b) * rr * 0.97, 0)); }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), m));
  return g;
}
