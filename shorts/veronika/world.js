/*
 * Veronika's farm in the Gail valley, Carinthia: an alpine meadow full of flowers, a timber fence, an Austrian
 * farmhouse (white plaster below, dark larch above, a balcony of red geraniums, a deep roof), a barn, pines,
 * and the Alps behind with snow on the tops. Veronika herself, a Brown Swiss cow with her bell, and the deck
 * brush she scratches with; the stick she started with; a phone that films her; the research camera and its
 * tally; the science journal; the barn calendar.
 *
 * Metres; y up; the meadow is y = 0 round the origin, where Veronika stands, facing +x. Built on the kit's real.js.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { rng } from './common3d.js';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, roughMap, scatter, tex, turned, wood } from './real.js';

/* ------------------------------------------------------------------ cow --- */

/** Fur: short brown-grey hair, a fine bump in the direction it lies and a soft sheen. */
function fur(colour, { sheen = '#d8c8b0', repeat = [6, 3] } = {}) {
  return once(`fur|${colour}|${repeat}`, () => new THREE.MeshPhysicalMaterial({
    color: colour, roughness: 0.82,
    map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.86 + noise(u * 2, v * 2, 4, 8) * 0.22 + (Math.random() - 0.5) * 0.1; return [255 * k, 255 * k, 255 * k]; }), { repeat }),
    normalMap: once('furn', () => normalMap(512, (u, v) => noise(u * 1, v * 8, 3, 64) * 0.6 + Math.random() * 0.15, 3, [1, 1])), normalScale: new THREE.Vector2(0.6, 0.6),
    sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(sheen),
  }));
}

/** A smooth blob: a sphere pushed about by `shape(x, y, z)` -> [x, y, z], with smooth normals. */
function blob(shape, seg = [64, 40]) {
  let geo = new THREE.SphereGeometry(1, seg[0], seg[1]);
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const [x, y, z] = shape(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, x, y, z); }
  geo.computeVertexNormals();
  // UVs from the shape's own coordinates, so the fur texture runs along the body.
  const uv = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) * 0.6 + 0.5, Math.atan2(p.getZ(i), p.getY(i)) / TAU + 0.5);
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

/**
 * A smooth organic shape from overlapping balls (metaballs, polygonised by marching cubes): each ball
 * [x, y, z, radius, colour] in metres, blended into the next. `size` is the side of the cube they fit in,
 * `centre` its middle; `res` the cells along a side.
 */
function metaballs(balls, { size, centre, res = 80, material, chain = false, blend = 90 }) {
  // A chain (a leg, a neck) gets balls in between its own, so it stays smooth instead of beaded.
  if (chain) { const out = []; balls.forEach((b, i) => { out.push(b); const n = balls[i + 1]; if (n) for (let k = 1; k < 4; k++) { const f = k / 4; out.push([b[0] + (n[0] - b[0]) * f, b[1] + (n[1] - b[1]) * f, b[2] + (n[2] - b[2]) * f, b[3] + (n[3] - b[3]) * f, f < 0.5 ? b[4] : n[4]]); } }); balls = out; }
  const mc = new MarchingCubes(res, material, true, true, 120000);
  mc.isolation = 80;
  mc.reset();
  // A high subtract keeps each ball's reach short, so overlapping balls don't swell the shape.
  const sub = blend;
  for (const [x, y, z, r, colour] of balls) {
    const rn = r / size;
    mc.addBall((x - centre[0]) / size + 0.5, (y - centre[1]) / size + 0.5, (z - centre[2]) / size + 0.5, rn * rn * (80 + sub), sub, new THREE.Color(colour));
  }
  mc.update();
  mc.scale.setScalar(size / 2);
  mc.position.set(...centre);
  mc.castShadow = mc.receiveShadow = true;
  mc.frustumCulled = false;
  return mc;
}

/**
 * Veronika: a Brown Swiss cow, mouse-brown, darker on her legs, a pale ring round her dark muzzle, short curved
 * horns, a leather collar and a brass bell. Her body, legs, neck and head are each one smooth surface. Faces +x.
 * Parts to move: `neck` (yaw y, pitch z at the shoulder), `head`, `tail`, `ears`; `mouth` holds a tool.
 */
export function buildCow() {
  const g = new THREE.Group();
  const coatMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', vertexColors: true, roughness: 0.8,
    map: once('furmap', () => tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.88 + noise(u * 3, v * 3, 4, 8) * 0.2 + (Math.random() - 0.5) * 0.08; return [255 * k, 255 * k, 255 * k]; }), { repeat: [3, 3] })),
    normalMap: once('furn', () => normalMap(512, (u, v) => noise(u, v * 6, 3, 64) * 0.6 + Math.random() * 0.12, 2.5, [3, 3])), normalScale: new THREE.Vector2(0.5, 0.5),
    sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#e0d0b8'),
  });
  const COAT = '#6c5442', DARK = '#45382c', PALE = '#cbbca4', LEG = '#52412f';
  // The body: rump, hips, a deep barrel, shoulders and brisket, and the tops of the legs.
  const body = [
    [-0.92, 1.3, 0, 0.13, COAT], [-0.76, 1.24, 0, 0.3, COAT], [-0.7, 1.3, 0.17, 0.19, COAT], [-0.7, 1.3, -0.17, 0.19, COAT],
    [-0.4, 1.22, 0, 0.36, COAT], [-0.05, 1.2, 0, 0.37, COAT], [0.3, 1.22, 0, 0.36, COAT], [0.58, 1.27, 0, 0.3, COAT], [0.56, 1.42, 0, 0.15, COAT],
    [-0.65, 1.0, 0, 0.32, COAT], [-0.3, 0.96, 0, 0.4, COAT], [0.05, 0.94, 0, 0.42, COAT], [0.4, 0.98, 0, 0.38, COAT], [0.68, 1.0, 0, 0.3, COAT], [0.82, 0.88, 0, 0.19, COAT],
    [-0.2, 1.06, 0.17, 0.32, COAT], [-0.2, 1.06, -0.17, 0.32, COAT], [0.25, 1.06, 0.17, 0.32, COAT], [0.25, 1.06, -0.17, 0.32, COAT],
    // Thighs and forearms, where the legs go into the body.
    [-0.68, 0.98, 0.2, 0.22, COAT], [-0.68, 0.98, -0.2, 0.22, COAT], [0.66, 0.82, 0.2, 0.16, COAT], [0.66, 0.82, -0.2, 0.16, COAT],
  ];
  g.add(metaballs(body, { size: 2.6, centre: [-0.05, 1.05, 0], res: 110, material: coatMat, blend: 55 }));
  // The legs, each its own finer surface: forearm or gaskin, knee or hock, cannon, fetlock.
  const legs = [];
  const legBalls = (hind) => (hind
    ? [[0.02, 0.78, 0, 0.16, COAT], [-0.02, 0.62, 0, 0.12, COAT], [-0.08, 0.48, 0, 0.085, LEG], [-0.09, 0.43, 0, 0.08, LEG], [-0.06, 0.32, 0, 0.058, LEG], [-0.04, 0.22, 0, 0.052, LEG], [-0.03, 0.14, 0, 0.055, DARK], [-0.025, 0.1, 0, 0.058, DARK]]
    : [[0, 0.7, 0, 0.12, COAT], [0, 0.58, 0, 0.095, COAT], [0, 0.46, 0, 0.08, LEG], [0.005, 0.4, 0, 0.078, LEG], [0.005, 0.3, 0, 0.056, LEG], [0.01, 0.21, 0, 0.052, LEG], [0.015, 0.14, 0, 0.055, DARK], [0.02, 0.1, 0, 0.058, DARK]]);
  const hoofMat = new THREE.MeshPhysicalMaterial({ color: '#2a2420', roughness: 0.45, clearcoat: 0.5 });
  for (const [x, z, hind] of [[0.66, 0.2, false], [0.66, -0.2, false], [-0.68, 0.2, true], [-0.68, -0.2, true]]) {
    const leg = new THREE.Group();
    leg.add(metaballs(legBalls(hind), { size: 1.0, centre: [0, 0.48, 0], res: 72, material: coatMat, chain: true }));
    const hoof = add(leg, new THREE.CylinderGeometry(0.05, 0.07, 0.09, 16), hoofMat, [(hind ? -0.02 : 0.025), 0.045, 0]);
    hoof.scale.z = 0.85;
    leg.position.set(x, 0, z);
    g.add(leg);
    legs.push(leg);
  }
  // Udder, small and pink (she has never been milked), and the tail with its tuft.
  add(g, new THREE.SphereGeometry(0.12, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#d8aea0', roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color('#ffe0d0') }), [-0.42, 0.64, 0]).scale.set(1.25, 0.7, 1.05);
  const tail = new THREE.Group();
  const tailCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(-0.06, -0.25, 0), new THREE.Vector3(-0.07, -0.55, 0), new THREE.Vector3(-0.06, -0.8, 0)]);
  add(tail, new THREE.TubeGeometry(tailCurve, 24, 0.024, 8), new THREE.MeshPhysicalMaterial({ color: COAT, roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#e0d0b8') }));
  add(tail, new THREE.SphereGeometry(0.06, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#2e2620', roughness: 0.9, sheen: 1 }), [-0.06, -0.87, 0]).scale.set(0.8, 1.9, 0.8);
  tail.position.set(-1.0, 1.32, 0);
  g.add(tail);

  // The neck, from the shoulder; its dewlap hanging under it.
  const neck = new THREE.Group();
  neck.position.set(0.7, 1.26, 0);
  neck.add(metaballs([[0.0, 0, 0, 0.3, COAT], [0.18, 0.02, 0, 0.25, COAT], [0.33, 0.04, 0, 0.2, COAT], [0.45, 0.05, 0, 0.16, COAT], [0.22, -0.2, 0, 0.13, COAT], [0.08, -0.25, 0, 0.14, COAT]], { size: 1.2, centre: [0.22, -0.05, 0], res: 72, material: coatMat }));
  // The head: a broad poll, flat forehead, cheeks, a long face, the pale-ringed muzzle.
  const head = new THREE.Group();
  head.position.set(0.47, 0.05, 0);
  const skull = new THREE.Group();
  skull.rotation.z = -0.45;
  head.add(skull);
  skull.add(metaballs([
    [0, 0, 0, 0.12, COAT], [0.1, 0.01, 0, 0.12, COAT], [0.12, -0.05, 0.06, 0.09, COAT], [0.12, -0.05, -0.06, 0.09, COAT],
    [0.22, -0.05, 0, 0.09, COAT], [0.32, -0.065, 0, 0.083, COAT], [0.42, -0.08, 0, 0.09, PALE], [0.47, -0.085, 0, 0.088, PALE], [0.42, -0.15, 0, 0.068, PALE], [0.24, -0.12, 0, 0.075, COAT], [0.02, 0.08, 0, 0.08, DARK],
  ], { size: 0.9, centre: [0.22, -0.04, 0], res: 90, material: coatMat }));
  // The nose: dark and damp, nostrils.
  add(skull, new THREE.SphereGeometry(0.085, 24, 16), new THREE.MeshPhysicalMaterial({ color: '#2a2422', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 }), [0.54, -0.085, 0]).scale.set(0.45, 0.7, 1.0);
  for (const s of [-1, 1]) add(skull, new THREE.SphereGeometry(0.018, 10, 8), new THREE.MeshBasicMaterial({ color: '#0a0808' }), [0.575, -0.075, s * 0.035], false);
  // Eyes, dark and glossy, lids to blink, a pale ring.
  const lids = [];
  for (const s of [-1, 1]) {
    add(skull, new THREE.SphereGeometry(0.036, 20, 14), new THREE.MeshPhysicalMaterial({ color: '#120c08', roughness: 0.04, clearcoat: 1 }), [0.1, 0.04, s * 0.112], false);
    add(skull, new THREE.TorusGeometry(0.037, 0.008, 8, 24), new THREE.MeshPhysicalMaterial({ color: '#3a2c22', roughness: 0.8 }), [0.1, 0.04, s * 0.114], false).rotation.y = 0;
    const lid = add(skull, new THREE.SphereGeometry(0.039, 16, 10, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: COAT, roughness: 0.8 }), [0.1, 0.04, s * 0.112], false);
    lid.rotation.x = s * Math.PI / 2;
    lids.push(lid);
  }
  // Ears out sideways; horns curving up and forward with dark tips.
  const earMat = new THREE.MeshPhysicalMaterial({ color: COAT, roughness: 0.85, sheen: 0.3, sheenColor: new THREE.Color('#c0b098') });
  const ears = [-1, 1].map((s) => {
    const ear = new THREE.Group();
    add(ear, new THREE.SphereGeometry(0.1, 20, 12), earMat, [0, 0, s * 0.09]).scale.set(0.5, 0.28, 1.0);
    add(ear, new THREE.SphereGeometry(0.075, 16, 10), new THREE.MeshPhysicalMaterial({ color: '#a88c78', roughness: 0.8, sheen: 0.6 }), [0.03, 0.012, s * 0.095]).scale.set(0.3, 0.16, 0.75);
    ear.position.set(-0.02, 0.05, s * 0.12);
    ear.rotation.x = s * 0.25;
    skull.add(ear);
    return ear;
  });
  const horn = new THREE.MeshPhysicalMaterial({ color: '#e8dcc4', roughness: 0.4, clearcoat: 0.5, map: tex(64, 256, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2420'); gr.addColorStop(0.25, '#bfae92'); gr.addColorStop(1, '#efe6d4'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }) });
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.0, 0.1, s * 0.08), new THREE.Vector3(-0.01, 0.14, s * 0.17), new THREE.Vector3(0.03, 0.21, s * 0.21), new THREE.Vector3(0.09, 0.25, s * 0.18)]);
    const geo = new THREE.TubeGeometry(curve, 20, 1, 12);
    const p = geo.attributes.position, nrm = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) { const seg = Math.floor(i / 13) / 20; const c = curve.getPoint(seg); const r = 0.03 * (1 - seg * 0.8); p.setXYZ(i, c.x + nrm.getX(i) * r, c.y + nrm.getY(i) * r, c.z + nrm.getZ(i) * r); }
    geo.computeVertexNormals();
    add(skull, geo, horn);
  }
  neck.add(head);
  // Collar and bell: a broad leather strap round the neck, the bell under the throat.
  const strap = new THREE.MeshPhysicalMaterial({ color: '#4a2a16', roughness: 0.55, clearcoat: 0.3 });
  const collar = add(neck, new THREE.TorusGeometry(0.205, 0.022, 10, 48), strap, [0.36, -0.01, 0]);
  collar.rotation.y = Math.PI / 2; collar.scale.set(0.9, 1.05, 1);
  const bell = new THREE.Group();
  add(bell, turned([[0.0, 0.0], [0.055, 0.0], [0.06, 0.015], [0.05, 0.08], [0.038, 0.13], [0.015, 0.14], [0, 0.14]], 28), metal('#9a7a3a', 0.35), [0, -0.16, 0]);
  add(bell, new THREE.SphereGeometry(0.02, 10, 8), metal('#8a6a2a', 0.4), [0, -0.205, 0]);
  add(bell, new THREE.BoxGeometry(0.05, 0.06, 0.03), strap, [0, 0, 0]);
  bell.rotation.x = Math.PI;
  bell.position.set(0.38, -0.21, 0);
  neck.add(bell);
  g.add(neck);
  const mouth = new THREE.Group();
  mouth.position.set(0.5, -0.17, 0);
  skull.add(mouth);
  return Object.assign(g, {
    neck, head, tail, ears, mouth, legs, bell,
    /** Eyes shut by `p` (0 open, 1 shut). */
    blink(p) { lids.forEach((l) => { l.scale.set(1, Math.max(0.02, p), 1); l.visible = p > 0.06; }); },
    idle(t) {
      tail.rotation.x = Math.sin(t * 1.7) * 0.35; tail.rotation.z = Math.sin(t * 1.1) * 0.12;
      ears.forEach((e, k) => { e.rotation.y = Math.sin(t * 2.3 + k * 2) * 0.15 + (Math.sin(t * 0.7 + k) > 0.92 ? 0.4 : 0); });
      bell.rotation.z = Math.sin(t * 2.1) * 0.08;
      const b = (t * 0.33) % 1; this.blink(b < 0.04 ? 1 : 0);
    },
  });
}

/** The deck brush: a pale wooden handle and a block of stiff yellow bristles. Bristle end at +x. */
export function buildBrush() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.018, 0.018, 1.25, 14).rotateZ(Math.PI / 2), paint('#c8a072', { rough: 0.5, coat: 0.4, grime: 0.1 }), [0, 0, 0]);
  add(g, new THREE.SphereGeometry(0.018, 10, 8), wood('#c8a070', { coat: 0.4 }), [-0.625, 0, 0]);
  const block = new THREE.Group();
  add(block, new RoundedBoxGeometry(0.14, 0.07, 0.36, 3, 0.02), paint('#2f6fb8', { rough: 0.35, coat: 0.6 }), [0, 0, 0]);
  const bristles = [];
  for (let i = 0; i < 8; i++) for (let k = 0; k < 24; k++) bristles.push({ at: [-0.056 + i * 0.016, -0.075, -0.16 + k * 0.0139], size: [1, 1, 1], turn: [0, 0, 0] });
  scatter(block, new THREE.CylinderGeometry(0.006, 0.007, 0.09, 5), new THREE.MeshPhysicalMaterial({ color: '#ffd23a', roughness: 0.5, sheen: 0.5 }), bristles, false);
  block.position.set(0.66, -0.02, 0);
  block.rotation.z = -0.3;
  g.add(block);
  return Object.assign(g, { block });
}

/** A crooked hazel stick. */
export function buildStick() {
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.45, 0, 0), new THREE.Vector3(-0.1, 0.02, 0.02), new THREE.Vector3(0.2, -0.01, -0.02), new THREE.Vector3(0.45, 0.03, 0.01)]);
  const g = new THREE.Group();
  add(g, new THREE.TubeGeometry(c, 24, 0.016, 8), new THREE.MeshPhysicalMaterial({ color: '#6a5038', roughness: 0.9, normalMap: normalMap(128, (u, v) => noise(u * 8, v, 3, 8), 4, [1, 4]) }));
  add(g, new THREE.CylinderGeometry(0.004, 0.008, 0.12, 6), new THREE.MeshPhysicalMaterial({ color: '#6a5038', roughness: 0.9 }), [0.15, 0.05, 0]).rotation.z = -0.8;
  return g;
}

/* ---------------------------------------------------------------- farm --- */

/** The meadow, the fence, the farmhouse, the barn with its calendar, the pines, and the Alps. */
export function buildFarm() {
  const g = new THREE.Group(), rand = rng(2026);
  // Meadow: rolling, rising behind towards the forest.
  const meadowGeo = new THREE.PlaneGeometry(400, 400, 200, 200).rotateX(-Math.PI / 2);
  const mp = meadowGeo.attributes.position;
  for (let i = 0; i < mp.count; i++) { const x = mp.getX(i), z = mp.getZ(i); const r = Math.hypot(x, z); const rise = z < -20 ? (-20 - z) * 0.18 : 0; mp.setY(i, (r < 8 ? 0 : (noise(x / 400 + 0.5, z / 400 + 0.5, 4, 6) - 0.5) * 3 * Math.min(1, (r - 8) / 20)) + rise); }
  meadowGeo.computeVertexNormals();
  const grass = new THREE.MeshPhysicalMaterial({
    map: tex(1024, 1024, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.88 + noise(u, v, 6, 16) * 0.16 + (Math.random() - 0.5) * 0.05; const y = noise(u * 2, v * 2, 3, 8); return [(70 + y * 22) * k, (118 + y * 16) * k, 46 * k]; }), { repeat: [60, 60] }),
    roughness: 0.95, normalMap: normalMap(512, (u, v) => noise(u, v, 4, 128), 3, [60, 60]), normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.3, sheenColor: new THREE.Color('#c8e8a0'),
  });
  add(g, meadowGeo, grass);
  // Tufts of grass and flowers all round her: instanced blades and blooms.
  const blades = [];
  for (let k = 0; k < 9000; k++) { const a = rand() * TAU, r = Math.sqrt(rand()) * 16; blades.push({ at: [Math.cos(a) * r, 0, Math.sin(a) * r], size: [1, 0.6 + rand() * 0.9, 1], turn: [(rand() - 0.5) * 0.4, rand() * 6, (rand() - 0.5) * 0.4], colour: ['#4e8434', '#5a9040', '#447a2e', '#669a48'][k % 4] }); }
  const bladeGeo = new THREE.ConeGeometry(0.012, 0.22, 3).translate(0, 0.11, 0);
  scatter(g, bladeGeo, new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.8, sheen: 0.5, sheenColor: new THREE.Color('#e8ffc0') }), blades, false);
  const blooms = [];
  for (let k = 0; k < 1400; k++) { const a = rand() * TAU, r = 1.5 + Math.sqrt(rand()) * 18; blooms.push({ at: [Math.cos(a) * r, 0.18 + rand() * 0.12, Math.sin(a) * r], size: 0.025 + rand() * 0.02, colour: ['#ffffff', '#ffe040', '#f070b0', '#a080ff', '#ffffff', '#ffd020'][k % 6] }); }
  scatter(g, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6, sheen: 0.5 }), blooms, false);
  // The fence: split-larch rails on posts, Austrian style, running behind her.
  const larch = wood('#7a5a3a', { coat: 0.05, repeat: [3, 1] });
  for (let x = -14; x <= 14; x += 2.4) {
    add(g, new THREE.CylinderGeometry(0.06, 0.07, 1.4, 8), larch, [x, 0.7, -3.2]);
    for (const y of [0.55, 1.05]) { const r = add(g, new THREE.BoxGeometry(2.5, 0.07, 0.09), larch, [x + 1.2, y, -3.2]); r.rotation.z = (rand() - 0.5) * 0.04; }
  }
  // The farmhouse: white plaster ground floor, dark larch upper storey, balcony with red geraniums, deep roof.
  const house = new THREE.Group();
  const plaster = paint('#f2eee4', { rough: 0.9, coat: 0, repeat: 4, grime: 0.3 });
  const larchDark = wood('#5a3a22', { coat: 0.15, repeat: [6, 2] });
  add(house, new THREE.BoxGeometry(12, 3.2, 9), plaster, [0, 1.6, 0]);
  add(house, new THREE.BoxGeometry(12, 3, 9), larchDark, [0, 4.7, 0]);
  const roof = add(house, new THREE.CylinderGeometry(7.4, 7.4, 13.6, 3), new THREE.MeshPhysicalMaterial({ color: '#5a4a3e', roughness: 0.7, normalMap: normalMap(256, (u, v) => ((v * 24) % 1 < 0.15 ? -1 : 0) + noise(u, v, 3, 16) * 0.3, 4, [6, 2]), normalScale: new THREE.Vector2(1, 1) }), [0, 7.7, 0]);
  roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.42, 1, 1.0);
  // Windows with green shutters, both floors, on the long side that faces the meadow.
  for (const x of [-4, -1.3, 1.3, 4]) for (const y of [1.7, 4.8]) {
    add(house, new THREE.BoxGeometry(0.9, 1.1, 0.06), glass('#22303a', 0.05), [x, y, 4.52], false);
    add(house, new THREE.BoxGeometry(1.04, 1.24, 0.04), paint('#f4f1ea', { rough: 0.5 }), [x, y, 4.5], false);
    for (const s of [-1, 1]) add(house, new THREE.BoxGeometry(0.45, 1.2, 0.05), paint('#2f5a3a', { rough: 0.45, coat: 0.3 }), [x + s * 0.72, y, 4.55], false);
  }
  add(house, new THREE.BoxGeometry(1.1, 2.1, 0.08), wood('#6a3a1e', { coat: 0.6 }), [0, 1.05, 4.53], false);
  // The balcony and its flower boxes, red and pink geraniums spilling over.
  add(house, new THREE.BoxGeometry(12.4, 0.12, 1.2), larchDark, [0, 3.45, 5.1]);
  for (let x = -6; x <= 6; x += 0.18) add(house, new THREE.BoxGeometry(0.1, 0.9, 0.04), larchDark, [x, 3.95, 5.68], false);
  add(house, new THREE.BoxGeometry(12.4, 0.1, 0.08), larchDark, [0, 4.42, 5.68]);
  const flowers = [];
  for (let k = 0; k < 900; k++) flowers.push({ at: [-6 + rand() * 12, 4.45 + rand() * 0.25 - (rand() < 0.3 ? rand() * 0.6 : 0), 5.75 + rand() * 0.15], size: 0.05 + rand() * 0.05, colour: ['#d8202a', '#e83a5a', '#c81830', '#2f7a2a', '#f05070', '#3a8a30'][k % 6] });
  scatter(house, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6, sheen: 0.6 }), flowers);
  add(house, new THREE.BoxGeometry(0.8, 1.6, 0.8), plaster, [3.5, 9.4, -1]);
  house.position.set(-12, 0, -26);
  house.rotation.y = 0.35;
  g.add(house);
  // The barn: weathered larch boards, a big door, hay inside; the calendar hangs by its door.
  const barn = new THREE.Group();
  const boards = new THREE.MeshPhysicalMaterial({
    map: tex(1024, 512, (c, w, h) => { for (let k = 0; k < 40; k++) { const s = 0.7 + Math.random() * 0.35; c.fillStyle = `rgb(${110 * s},${82 * s},${58 * s})`; c.fillRect((k * w) / 40, 0, w / 40, h); c.fillStyle = 'rgba(20,12,6,0.7)'; c.fillRect((k * w) / 40, 0, 3, h); } }, { repeat: [2, 1] }),
    roughness: 0.85, normalMap: normalMap(256, (u, v) => ((u * 20) % 1 < 0.05 ? -1 : 0) + noise(u * 20, v, 3, 8) * 0.3, 4, [2, 1]), normalScale: new THREE.Vector2(1, 1),
  });
  add(barn, new THREE.BoxGeometry(10, 5, 7), boards, [0, 2.5, 0]);
  const broof = add(barn, new THREE.CylinderGeometry(6, 6, 11, 3), roof.material, [0, 6.1, 0]);
  broof.rotation.set(0, 0, Math.PI / 2); broof.scale.set(0.38, 1, 1);
  add(barn, new THREE.BoxGeometry(3.2, 3.6, 0.1), new THREE.MeshPhysicalMaterial({ color: '#3a2a1c', roughness: 0.9 }), [-1.5, 1.8, 3.52], false);
  barn.position.set(12, 0, -18);
  barn.rotation.y = -0.4;
  g.add(barn);
  // Pines: dark spires up the slope behind, and a few near.
  const pines = [], trunks = [];
  for (let k = 0; k < 420; k++) {
    const x = (rand() - 0.5) * 300, z = -30 - rand() * 120;
    if (Math.abs(x) < 25 && z > -40) continue;
    const s = 0.8 + rand() * 0.8, y = (-20 - z) * 0.18 * -1 + 0;
    const h = 9 * s;
    const ground = (-20 - z) * 0.18;
    pines.push({ at: [x, ground + h * 0.55, z], size: [2.2 * s, h, 2.2 * s], colour: ['#1f3a24', '#24432a', '#1a3220', '#2a4a2c'][k % 4] });
    trunks.push({ at: [x, ground + 0.8, z], size: [0.25 * s, 1.6, 0.25 * s] });
  }
  scatter(g, new THREE.ConeGeometry(1, 1, 9), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85, normalMap: normalMap(256, (u, v) => noise(u * 4, v * 4, 4, 16), 6, [3, 3]), normalScale: new THREE.Vector2(1.4, 1.4) }), pines);
  scatter(g, new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshPhysicalMaterial({ color: '#3a2a1e', roughness: 0.9 }), trunks);
  // The Alps behind: big ridges with snow on the tops, hazy with distance.
  const alps = new THREE.PlaneGeometry(2400, 900, 300, 120).rotateX(-Math.PI / 2);
  const ap = alps.attributes.position, col = [];
  const n2 = makeNoise(77);
  for (let i = 0; i < ap.count; i++) {
    const x = ap.getX(i), z = ap.getZ(i);
    const d = (-z + 450) / 900;
    const ridge = Math.pow(n2(x / 2400 + 0.5, d, 6, 4), 1.6) * 520 * Math.min(1, d * 1.6) + Math.abs(n2(x / 600, d * 3, 4, 8) - 0.5) * 90;
    const y = ridge * Math.min(1, Math.max(0, (d - 0.05) * 2));
    ap.setY(i, y);
    const snow = y > 230 ? Math.min(1, (y - 230) / 60) : 0;
    const c = new THREE.Color('#4a5a48').lerp(new THREE.Color('#7a7a76'), Math.min(1, y / 260)).lerp(new THREE.Color('#f4f6f8'), snow);
    col.push(c.r, c.g, c.b);
  }
  alps.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  alps.computeVertexNormals();
  add(g, alps, new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 6, 16), 8, [30, 12]), normalScale: new THREE.Vector2(1.5, 1.5) }), [0, -10, -700], false);
  // The calendar on the barn wall, and the hay inside.
  const calendar = new THREE.Group();
  const pageTex = (year) => tex(512, 640, (c, w, h) => {
    c.fillStyle = '#f6f1e4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b8262a'; c.fillRect(0, 0, w, 150);
    c.fillStyle = '#ffffff'; c.font = '800 120px Georgia, serif'; c.textAlign = 'center'; c.fillText(String(year), w / 2, 118);
    c.strokeStyle = '#8a8070'; c.lineWidth = 2;
    for (let r = 0; r < 5; r++) for (let k = 0; k < 7; k++) { c.strokeRect(24 + k * 66, 190 + r * 86, 66, 86); c.fillStyle = '#5a5048'; c.font = '600 22px Georgia, serif'; c.fillText(String(r * 7 + k + 1 <= 31 ? r * 7 + k + 1 : ''), 46 + k * 66, 216 + r * 86); }
  });
  const pages = [1982, 1990, 2000, 2010, 2020, 2026].map((y, k) => { const m = add(calendar, new THREE.PlaneGeometry(0.8, 1.0), new THREE.MeshPhysicalMaterial({ map: pageTex(y), color: '#a8a296', roughness: 0.9, side: THREE.DoubleSide }), [0, 0, 0.002 * (6 - k)], false); return m; });
  add(calendar, new THREE.CylinderGeometry(0.012, 0.012, 0.85, 8).rotateZ(Math.PI / 2), metal('#3a3a3a', 0.4), [0, 0.52, 0.02], false);
  calendar.rotation.y = -0.4;
  barn.updateMatrixWorld();
  const calWorld = new THREE.Vector3(1.4, 2.4, 3.6).applyMatrix4(barn.matrixWorld);
  calendar.position.copy(calWorld);
  g.add(calendar);
  return Object.assign(g, {
    house, barn, calendar,
    /** Flip the calendar from 1982 to 2026 as p goes 0 to 1: each page swings up and over its rod. */
    flip(p) {
      const n = pages.length - 1;
      pages.forEach((m, k) => {
        if (k === n) { m.rotation.x = 0; m.position.y = 0; return; }
        const q = Math.min(1, Math.max(0, p * n - k));
        m.rotation.x = -q * Math.PI * 0.95;
        m.position.y = Math.sin(q * Math.PI) * 0.1;
        m.position.z = 0.002 * (6 - k) + Math.sin(q * Math.PI) * 0.4;
        m.visible = q < 0.98;
      });
    },
  });
}

/* --------------------------------------------------------------- props --- */

/** A phone on a clamp on a fence post, recording: its screen shows what its own camera sees (`screen`). */
export function buildPhone() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(0.078, 0.16, 0.009, 4, 0.008), new THREE.MeshPhysicalMaterial({ color: '#1a1c20', roughness: 0.3, metalness: 0.6, clearcoat: 1 }), [0, 0, 0]);
  const screen = add(g, new THREE.PlaneGeometry(0.072, 0.152), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0, 0, 0.0047], false);
  // Recording: a red dot and a timer over the picture.
  const ui = decal('● REC  00:07', 0.06, 0.012, { colour: '#ff3b30', font: '700 120px "Helvetica Neue", Arial' });
  ui.position.set(0, 0.066, 0.0052);
  g.add(ui);
  const sent = decal('Sent ✓', 0.05, 0.014, { colour: '#34c759', font: '800 120px "Helvetica Neue", Arial' });
  sent.position.set(0, -0.05, 0.0053);
  sent.material.opacity = 0;
  g.add(sent);
  add(g, new THREE.BoxGeometry(0.03, 0.05, 0.04), metal('#2a2a2a', 0.5), [0, -0.1, -0.02]);
  return Object.assign(g, { screen, sent });
}

/** The researchers' camera on its tripod, with a slate of tallies. */
export function buildRig() {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; const l = add(g, new THREE.CylinderGeometry(0.012, 0.012, 1.3, 8), metal('#2a2c30', 0.4), [Math.cos(a) * 0.22, 0.62, Math.sin(a) * 0.22]); l.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); }
  add(g, new RoundedBoxGeometry(0.22, 0.14, 0.12, 3, 0.02), new THREE.MeshPhysicalMaterial({ color: '#16181a', roughness: 0.4, clearcoat: 0.5 }), [0, 1.32, 0]);
  add(g, new THREE.CylinderGeometry(0.045, 0.05, 0.12, 20).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#0a0a0a', roughness: 0.2, clearcoat: 1 }), [0.16, 1.32, 0]);
  add(g, new THREE.SphereGeometry(0.012, 8, 6), lamp('#ff2020', 4), [-0.05, 1.41, 0.05], false);
  return g;
}

/** The science journal, open on a table, the cow's study across both pages. */
export function buildJournal() {
  const g = new THREE.Group();
  const page = (left) => tex(768, 1024, (c, w, h) => {
    c.fillStyle = '#e9e3d4'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1a1a1a';
    if (left) {
      c.font = '800 46px Georgia, serif'; c.fillText('Flexible use of a', 44, 120); c.fillText('multi-purpose tool', 44, 180); c.fillText('by a cow', 44, 240);
      c.font = 'italic 28px Georgia, serif'; c.fillStyle = '#555'; c.fillText('Current Biology · January 2026', 50, 312);
      c.fillStyle = '#c8c4bc'; for (let y = 360; y < 960; y += 30) c.fillRect(50, y, 300 + Math.random() * 360, 10);
    } else {
      // A drawing of the brush, labelled at both ends.
      c.fillStyle = '#efe9da'; c.fillRect(40, 80, w - 80, 520);
      c.strokeStyle = '#8a5a30'; c.lineWidth = 16; c.beginPath(); c.moveTo(110, 340); c.lineTo(560, 340); c.stroke();
      c.fillStyle = '#e8c040'; c.fillRect(560, 280, 80, 120);
      c.fillStyle = '#1a1a1a'; c.font = '700 30px "Helvetica Neue", Arial'; c.fillText('handle → belly', 90, 430); c.fillText('bristles → back', 440, 250);
      c.fillStyle = '#c8c4bc'; for (let y = 650; y < 960; y += 30) c.fillRect(50, y, 300 + Math.random() * 360, 10);
    }
  });
  for (const s of [-1, 1]) { const p = add(g, new THREE.PlaneGeometry(0.21, 0.28, 8, 1), new THREE.MeshPhysicalMaterial({ map: page(s < 0), roughness: 0.75, side: THREE.DoubleSide }), [s * 0.106, 0.006, 0], false); p.rotation.x = -Math.PI / 2; }
  add(g, new THREE.BoxGeometry(0.44, 0.006, 0.29), new THREE.MeshPhysicalMaterial({ color: '#2a3a5a', roughness: 0.6 }), [0, -0.002, 0]);
  // The table under it: an old farmhouse table, a mug of coffee beside.
  add(g, new THREE.BoxGeometry(1.6, 0.06, 0.9), wood('#7a5432', { coat: 0.5, repeat: [2, 1] }), [0.1, -0.035, 0.05]);
  add(g, turned([[0, 0], [0.04, 0], [0.042, 0.09], [0.038, 0.095], [0.036, 0.008], [0, 0.008]], 24), paint('#f4f1ea', { rough: 0.3, coat: 0.6 }), [0.38, 0, -0.1]);
  return g;
}
