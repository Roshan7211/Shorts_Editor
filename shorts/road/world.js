/*
 * An English village lane, built up layer by layer: a field cut open at the
 * front so the ground shows in section, and in it the road the story builds:
 * the trench, the round stones, the broken ones (macadam), the camber with its
 * kerbs and drains, the tar, the zebra crossing with its Belisha beacons, the
 * white lines and the cat's eyes. Round it: cottages, a hedge, a stone wall,
 * trees, a telegraph pole, a red post box and the village sign.
 *
 * Metres. The road runs along z, from the cut face at z = FRONT back into the
 * distance, ROAD_W wide, centred on x = 0; the ground's top is y = 0.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './common3d.js';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, rubber, scatter, tex, turned, wood } from './real.js';

export const FRONT = 6, BACK = -90, ROAD_W = 6.4, HALF = ROAD_W / 2, TRENCH = 0.45, RISE = 0.3;
export const CROSSING_Z = -7;
const LEN = FRONT - BACK;

/* ----------------------------------------------------------- materials --- */

const grassMat = () => once('grass', () => new THREE.MeshPhysicalMaterial({
  map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.85 + (noise(u, v, 6, 16) - 0.5) * 0.35; return [92 * k, 150 * k, 58 * k]; }), { repeat: [30, 30] }),
  roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 4, [30, 30]), normalScale: new THREE.Vector2(0.8, 0.8), sheen: 0.4, sheenColor: new THREE.Color('#c8f0a0'),
}));
/** Gravel of a stone size: a texture of packed angular stones (or round ones) that also serves as its bump. */
function gravel(size, { round = false, seed = 1 } = {}) {
  return once(`gravel|${size}|${round}|${seed}`, () => {
    const rand = rng(seed);
    const draw = (c, w, h) => {
      c.fillStyle = '#5f5a52'; c.fillRect(0, 0, w, h);
      const n = Math.floor(9000 / (size * 10));
      for (let k = 0; k < n; k++) {
        const x = rand() * w, y = rand() * h, r = size * (8 + rand() * 6);
        const g = 120 + rand() * 90;
        c.fillStyle = `rgb(${g},${g - 6},${g - 16})`;
        c.beginPath();
        if (round) c.ellipse(x, y, r, r * (0.8 + rand() * 0.2), rand() * 3, 0, TAU);
        else { const m = 5 + Math.floor(rand() * 3); for (let i = 0; i < m; i++) { const a = (i / m) * TAU + rand() * 0.6, rr = r * (0.7 + rand() * 0.5); i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); }
        c.fill();
        c.strokeStyle = 'rgba(30,26,22,0.6)'; c.lineWidth = 1.5; c.stroke();
      }
    };
    const map = tex(512, 512, draw, { repeat: [ROAD_W / 1.2, LEN / 1.2] });
    const bump = tex(512, 512, (c, w, h) => { draw(c, w, h); const d = c.getImageData(0, 0, w, h); for (let i = 0; i < d.data.length; i += 4) { const v = d.data[i]; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; } c.putImageData(d, 0, 0); }, { data: true, repeat: [ROAD_W / 1.2, LEN / 1.2] });
    return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.9 });
  });
}
const tarMat = () => once('tar', () => new THREE.MeshPhysicalMaterial({
  map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.8 + (noise(u, v, 6, 32) - 0.5) * 0.4 + (Math.random() < 0.04 ? 0.6 : 0); return [44 * k, 44 * k, 46 * k]; }), { repeat: [ROAD_W / 2, LEN / 2] }),
  roughness: 0.75, roughnessMap: roughMap(256, 0.75, 0.3, 16, [ROAD_W / 2, LEN / 2]),
  normalMap: normalMap(512, (u, v) => noise(u, v, 6, 64), 6, [ROAD_W / 0.6, LEN / 0.6]), normalScale: new THREE.Vector2(0.7, 0.7), clearcoat: 0.15,
}));
const tyreMat = () => once('tyre', () => new THREE.MeshPhysicalMaterial({ color: '#111112', roughness: 0.9, normalMap: normalMap(128, (u, v) => noise(u, v, 4, 48), 3, [6, 1]), normalScale: new THREE.Vector2(0.5, 0.5) }));
const mudMat = () => once('mud', () => new THREE.MeshPhysicalMaterial({
  map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.8 + (noise(u, v, 5, 12) - 0.5) * 0.4; return [92 * k, 66 * k, 42 * k]; }), { repeat: [ROAD_W / 3, LEN / 3] }),
  roughness: 0.25, clearcoat: 0.7, clearcoatRoughness: 0.2, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 12), 5, [ROAD_W / 3, LEN / 3]), normalScale: new THREE.Vector2(0.9, 0.9),
}));

/* --------------------------------------------------------------- ground --- */

/**
 * The field and its cut face: grass on top, and at z = FRONT the ground in section (turf, dark topsoil, paler
 * subsoil with stones, blue-grey clay). The strip where the road goes is its own blocks, so it can be dug out:
 * `dig(p, t)` lifts them out front to back (the near ones as flying clods), and `mud(p)` turns the grass to mud.
 */
export function buildGround() {
  const g = new THREE.Group(), rand = rng(11);
  const strata = tex(1024, 256, (c, w, h) => pixels(c, w, h, (u, v) => {
    const n1 = noise(u * 4, v, 4, 8);
    let col;
    if (v < 0.06) col = [70, 120, 44];
    else if (v < 0.3) col = [72, 50, 34];
    else if (v < 0.7) col = [128, 96, 62];
    else col = [104, 110, 116];
    const stone = noise(u * 12, v * 3, 3, 8) > 0.72 ? 1.35 : 1;
    const k = (0.85 + (n1 - 0.5) * 0.35) * stone;
    return col.map((x) => Math.min(255, x * k));
  }), { repeat: [1, 1] });
  const side = new THREE.MeshPhysicalMaterial({ map: strata, roughness: 1, normalMap: normalMap(256, (u, v) => noise(u * 2, v, 6, 16), 6, [4, 1]), normalScale: new THREE.Vector2(1, 1) });
  const DEPTH = 2.6;
  // Left and right of the road: big blocks, grass on top, strata on the cut face.
  for (const sx of [-1, 1]) {
    const w = 60, x = sx * (HALF + w / 2 + 0.3);
    const block = add(g, new THREE.BoxGeometry(w, DEPTH, LEN), [side, side, grassMat(), side, side, side], [x, -DEPTH / 2, (FRONT + BACK) / 2]);
    block.receiveShadow = true;
  }
  // Under the road: what stays when it is dug out.
  const earth = new THREE.MeshPhysicalMaterial({ map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.8 + (noise(u, v, 6, 16) - 0.5) * 0.45; return [110 * k, 80 * k, 54 * k]; }), { repeat: [3, 40] }), roughness: 0.97, normalMap: normalMap(256, (u, v) => noise(u, v, 6, 32), 7, [3, 40]), normalScale: new THREE.Vector2(1.2, 1.2) });
  add(g, new THREE.BoxGeometry(ROAD_W + 0.6, DEPTH - TRENCH, LEN), [side, side, earth, side, side, side], [0, -TRENCH - (DEPTH - TRENCH) / 2, (FRONT + BACK) / 2]);
  // The strip that is dug out: segments of turf and topsoil, two metres long.
  const SEG = 2, segs = [];
  for (let z = FRONT; z > BACK; z -= SEG) {
    const m = add(g, new THREE.BoxGeometry(ROAD_W + 0.6, TRENCH, SEG), [side, side, grassMat(), side, side, side], [0, -TRENCH / 2, z - SEG / 2]);
    segs.push({ m, z: z - SEG / 2 });
  }
  // Clods: lumps of turf thrown out of the trench as it is dug, near the camera.
  const clodGeo = new RoundedBoxGeometry(0.5, 0.4, 0.5, 2, 0.1);
  const clods = Array.from({ length: 70 }, (_, k) => {
    const c = add(g, clodGeo, [side, side, grassMat(), side, side, side], [0, 0, 0]);
    c.visible = false;
    return { c, x: (rand() - 0.5) * ROAD_W, z: FRONT - 0.3 - rand() * 14, side: rand() < 0.5 ? -1 : 1, spin: [rand() * 6, rand() * 6, rand() * 6], fly: 3 + rand() * 3, up: 3 + rand() * 3 };
  });
  return Object.assign(g, {
    segs,
    dig(p, t, at) {
      // Front to back: the segment at distance d from the front goes when p passes d / length.
      segs.forEach(({ m, z }) => { m.visible = (FRONT - z) / LEN > p * 1.02; });
      clods.forEach((k) => {
        const local = p * LEN - (FRONT - k.z);
        const age = local / 6;
        k.c.visible = age > 0 && age < 1.2;
        if (k.c.visible) {
          const a = Math.min(age, 1.2);
          k.c.position.set(k.x + k.side * k.fly * a, -0.2 + k.up * a - 6 * a * a + (a > 0.9 ? 0 : 0), k.z);
          if (k.c.position.y < 0.2 && a > 0.5) k.c.position.y = 0.2;
          k.c.rotation.set(k.spin[0] * a, k.spin[1] * a, k.spin[2] * a);
        }
      });
    },
    mud(p) { segs.forEach(({ m }) => { m.material[2] = p > 0.5 ? mudMat() : grassMat(); }); },
  });
}

/* ----------------------------------------------------------------- road --- */

/** A cross-section of the road (across x, up y), extruded the length of it (z from BACK to FRONT). */
function layerGeo(y0, y1, camberTop = true) {
  const s = new THREE.Shape();
  const N = 40;
  s.moveTo(-HALF, y0);
  s.lineTo(HALF, y0);
  for (let i = 0; i <= N; i++) { const x = HALF - (i / N) * ROAD_W; s.lineTo(x, y1); }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: LEN, bevelEnabled: false, steps: 1 });
  geo.translate(0, 0, BACK);
  // Remember which vertices are on its top, and their x, so the camber can raise them.
  const p = geo.attributes.position;
  const top = [];
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - y1) < 1e-4) top.push([i, p.getX(i)]);
  // UVs in metres, so the textures keep their scale on the long sides.
  const uv = geo.attributes.uv, nrm = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const cap = Math.abs(nrm.getZ(i)) > 0.5;
    uv.setXY(i, (p.getX(i) + HALF) / ROAD_W, cap ? (p.getY(i) + TRENCH) / LEN * (ROAD_W / TRENCH) * 0.12 : (p.getZ(i) - BACK) / LEN);
  }
  return Object.assign(geo, { top, y1 });
}
function camberOf(geo, rise, lift = 0) {
  const p = geo.attributes.position;
  for (const [i, x] of geo.top) p.setY(i, geo.y1 + lift + rise * (1 - (x / HALF) ** 2));
  p.needsUpdate = true;
  geo.computeVertexNormals();
}

/**
 * The road's layers, each shown when the story gets to it: round stones; broken stones in two sizes; the tar.
 * `fill(p)` raises the stones in the trench; `camber(r)` raises the middle by r times RISE; `tar(p)` lays tar
 * from the front back; near the cut face real stones show in the section.
 */
export function buildRoad() {
  const g = new THREE.Group(), rand = rng(7);
  const roundGeo = layerGeo(-TRENCH, 0);
  const round = add(g, roundGeo, gravel(1.6, { round: true, seed: 2 }));
  const lowerGeo = layerGeo(-TRENCH, -0.12);
  const lower = add(g, lowerGeo, gravel(1.8, { seed: 3 }));
  const upperGeo = layerGeo(-0.12, 0);
  const upper = add(g, upperGeo, gravel(0.6, { seed: 4 }));
  const tarGeo = layerGeo(0, 0.05);
  const tar = add(g, tarGeo, tarMat());
  // Real stones in the face of the cut, so the section shows what the layers are made of.
  const pebbles = [], big = [], small = [];
  for (let k = 0; k < 220; k++) pebbles.push({ at: [(rand() - 0.5) * (ROAD_W - 0.2), -TRENCH + 0.06 + rand() * (TRENCH - 0.08), FRONT + 0.02 - rand() * 0.06], size: [0.07 + rand() * 0.04, 0.06 + rand() * 0.03, 0.07 + rand() * 0.03], turn: [rand() * TAU, rand() * TAU, 0], colour: ['#a49c8e', '#8e877a', '#b8b0a0', '#7d766a'][k % 4] });
  for (let k = 0; k < 260; k++) big.push({ at: [(rand() - 0.5) * (ROAD_W - 0.2), -TRENCH + 0.05 + rand() * (TRENCH - 0.18), FRONT + 0.015 - rand() * 0.04], size: 0.035 + rand() * 0.03, turn: [rand() * TAU, rand() * TAU, rand() * TAU], colour: ['#8f8a80', '#a29b8e', '#7a756c', '#b0a898'][k % 4] });
  for (let k = 0; k < 900; k++) small.push({ at: [(rand() - 0.5) * (ROAD_W - 0.1), -0.11 + rand() * 0.1, FRONT + 0.005 - rand() * 0.015], size: 0.008 + rand() * 0.006, turn: [rand() * TAU, rand() * TAU, rand() * TAU], colour: ['#9a958a', '#aaa396', '#86817a'][k % 3] });
  const stone = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85 });
  const roundStones = scatter(g, new THREE.SphereGeometry(1, 14, 10), stone, pebbles);
  const bigStones = scatter(g, new THREE.DodecahedronGeometry(1, 0), stone, big);
  const smallStones = scatter(g, new THREE.DodecahedronGeometry(1, 0), stone, small);
  // Kerbs and drains along both edges (from the camber on).
  const edges = new THREE.Group();
  for (const sx of [-1, 1]) {
    add(edges, new THREE.BoxGeometry(0.2, 0.32, LEN), paint('#c9c6be', { rough: 0.8, repeat: 40 }), [sx * (HALF + 0.1), -0.02, (FRONT + BACK) / 2]);
    for (let z = FRONT - 4; z > BACK; z -= 10) { const grate = add(edges, new THREE.BoxGeometry(0.45, 0.02, 0.7), metal('#2a2a2c', 0.6), [sx * (HALF - 0.25), 0.075, z]); for (let k = 0; k < 6; k++) add(grate, new THREE.BoxGeometry(0.05, 0.03, 0.6), metal('#151517', 0.6), [-0.18 + k * 0.07, 0.005, 0], false); }
  }
  g.add(edges);
  // A pothole: a ragged hole in the stone, with a puddle in it.
  const hole = new THREE.Group();
  const holeShape = new THREE.Shape();
  for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU, r = 0.45 * (0.75 + rand() * 0.4); i ? holeShape.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.8) : holeShape.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.8); }
  const pit = add(hole, new THREE.ShapeGeometry(holeShape), new THREE.MeshPhysicalMaterial({ color: '#2b2622', roughness: 0.9 }), [0, 0.006, 0], false);
  pit.rotation.x = -Math.PI / 2;
  const puddle = add(hole, new THREE.ShapeGeometry(holeShape), new THREE.MeshPhysicalMaterial({ color: '#3a4a58', roughness: 0.02, clearcoat: 1, transparent: true, opacity: 0.85 }), [0, 0.012, 0], false);
  puddle.rotation.x = -Math.PI / 2; puddle.scale.setScalar(0.75);
  const chunks = Array.from({ length: 14 }, () => { const c = add(hole, new THREE.DodecahedronGeometry(0.06 + rand() * 0.05, 0), new THREE.MeshPhysicalMaterial({ color: '#8a847a', roughness: 0.9 }), [(rand() - 0.5) * 0.8, 0.04, (rand() - 0.5) * 0.7]); return c; });
  const crack = tex(512, 512, (c, w) => { c.clearRect(0, 0, w, w); c.strokeStyle = 'rgba(20,16,12,0.95)'; c.lineCap = 'round'; for (let k = 0; k < 14; k++) { let x = w / 2, y = w / 2, a = (k / 14) * TAU; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y); for (let s = 0; s < 14; s++) { a += (Math.random() - 0.5) * 0.9; x += Math.cos(a) * 16; y += Math.sin(a) * 16; c.lineTo(x, y); c.lineWidth = Math.max(1, 6 - s * 0.4); } c.stroke(); } });
  const cracks = add(hole, new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: crack, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), [0, 0.008, 0], false);
  cracks.rotation.x = -Math.PI / 2;
  hole.position.set(1.3, 0, 0.5);
  g.add(hole);
  return Object.assign(g, {
    edges, hole,
    state({ round: r = 0, broken = 0, camber: c = 0, tar: tp = 0 }) {
      // The round stones rise into the trench as they are poured.
      round.visible = roundStones.visible = r > 0 && broken === 0;
      round.scale.y = Math.max(0.01, r);
      round.position.y = -TRENCH * (1 - Math.max(0.01, r));
      lower.visible = upper.visible = bigStones.visible = smallStones.visible = broken > 0;
      camberOf(upperGeo, c * RISE);
      camberOf(tarGeo, c * RISE, 0);
      tar.visible = tp > 0;
      tar.scale.z = Math.max(0.001, tp);
      tar.position.z = FRONT * (1 - tp);
      edges.visible = c > 0;
    },
    pothole(cracked, opened, wet) {
      hole.visible = cracked > 0;
      cracks.material.opacity = cracked;
      cracks.scale.setScalar(0.3 + 0.7 * cracked);
      pit.visible = opened > 0; pit.scale.setScalar(Math.max(0.01, opened));
      puddle.visible = wet > 0;
      chunks.forEach((c, k) => { c.visible = opened > 0; const a = Math.min(1, opened * 1.3); c.position.y = 0.04 + Math.sin(a * Math.PI) * (0.3 + (k % 3) * 0.15); c.position.x = ((k * 0.37) % 1 - 0.5) * (0.8 + a * 1.6); });
    },
  });
}

/* --------------------------------------------------- painted and fitted --- */

/** The zebra crossing (stripes that paint on, `paint(p)`) and a Belisha beacon each side (`flash(t, on)`). */
export function buildCrossing() {
  const g = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.55 });
  const stripes = [];
  for (let k = 0; k < 8; k++) { const s = add(g, new THREE.BoxGeometry(0.5, 0.012, 2.6), white, [-HALF + 0.4 + k * 0.8, 0.06 + RISE * (1 - ((-HALF + 0.4 + k * 0.8) / HALF) ** 2), 0], false); stripes.push(s); }
  const globes = [];
  for (const sx of [-1, 1]) {
    const pole = new THREE.Group();
    const bands = tex(64, 512, (c, w, h) => { for (let k = 0; k < 12; k++) { c.fillStyle = k % 2 ? '#f4f4f0' : '#141414'; c.fillRect(0, (k * h) / 12, w, h / 12 + 1); } });
    add(pole, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 16), new THREE.MeshPhysicalMaterial({ map: bands, roughness: 0.35, clearcoat: 0.6 }), [0, 1.3, 0]);
    const globe = add(pole, new THREE.SphereGeometry(0.22, 28, 20), new THREE.MeshPhysicalMaterial({ color: '#ffb020', emissive: '#ff9a10', emissiveIntensity: 0, roughness: 0.15, clearcoat: 1, transmission: 0.2 }), [0, 2.78, 0]);
    const glow = new THREE.PointLight('#ffa020', 0, 8);
    glow.position.y = 2.78;
    pole.add(glow);
    pole.position.set(sx * (HALF + 0.55), 0.13, 0);
    g.add(pole);
    globes.push({ globe, glow });
  }
  g.position.z = CROSSING_Z;
  return Object.assign(g, {
    stripes, globes,
    paint(p) { stripes.forEach((s, k) => { const q = Math.min(1, Math.max(0, p * 8 - k)); s.visible = q > 0; s.scale.z = Math.max(0.01, q); }); },
    flash(t, on) { globes.forEach(({ globe, glow }) => { const lit = on > 0 && t % 1.5 < 0.75 ? 1 : 0; globe.material.emissiveIntensity = on * (0.25 + lit * 2.4); glow.intensity = on * lit * 10; }); },
    poles(on) { globes.forEach(({ globe }) => { globe.parent.scale.y = Math.max(0.01, on); globe.parent.visible = on > 0.01; }); },
  });
}

/**
 * White lines down the middle and cat's eyes between them: studs that glow back as headlights near
 * (`glow(car)`), and the close-up one that is pressed down and wiped clean (`press(p)`).
 */
export function buildLines() {
  const g = new THREE.Group();
  const white = new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.5 });
  const dashes = [];
  for (let z = FRONT - 1; z > BACK; z -= 6) dashes.push(add(g, new THREE.BoxGeometry(0.12, 0.01, 3), white, [0, 0.055 + RISE, z - 1.5], false));
  const eyes = [];
  const housing = metal('#4a4c50', 0.5);
  for (let z = FRONT - 5.5; z > BACK; z -= 6) {
    const e = new THREE.Group();
    add(e, new RoundedBoxGeometry(0.32, 0.03, 0.2, 2, 0.01), housing, [0, 0, 0]);
    add(e, new THREE.SphereGeometry(0.075, 20, 12, 0, TAU, 0, Math.PI / 2), rubber('#d8d6d0'), [0, 0.0, 0]).scale.set(1.4, 0.5, 1);
    const lenses = [-1, 1].map((sx) => add(e, new THREE.CircleGeometry(0.022, 16), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#fff4d0', emissiveIntensity: 0.05 }), [sx * 0.05, 0.026, 0.07], false));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: once('halo', () => tex(64, 64, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,248,220,1)'); r.addColorStop(0.3, 'rgba(255,240,200,0.6)'); r.addColorStop(1, 'rgba(255,240,200,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); })), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(0.75);
    halo.material.depthTest = false;
    halo.position.set(0, 0.12, 0.08);
    e.add(halo);
    e.position.set(0, 0.06 + RISE, z);
    g.add(e);
    eyes.push({ e, lenses, z, halo });
  }
  return Object.assign(g, {
    dashes, eyes,
    paint(p) { dashes.forEach((d, k) => { d.visible = p > (k / dashes.length) * 0.9; }); },
    studs(on) { eyes.forEach(({ e }) => { e.visible = on; }); },
    glow(carZ, on) { eyes.forEach(({ lenses, z, halo }) => { const d = z - carZ; const k = on && d > 1 && d < 45 ? Math.min(1, (45 - d) / 25) : 0; lenses.forEach((l) => { l.material.emissiveIntensity = 0.05 + k * 6; }); halo.material.opacity = k; }); },
  });
}

/**
 * A full-size cat's eye for the close-up (about 30 cm long), as Percy Shaw made them: a cast-iron shoe with two
 * humps, a white rubber pad, two pairs of glass reflectors facing the traffic, and a rubber wiper in front.
 * `press(p, cleaned)` pushes the pad down under a tyre and wipes the road grime off the glass.
 */
export function buildCatsEye() {
  const g = new THREE.Group();
  const iron = metal('#4c4e52', 0.55);
  add(g, new RoundedBoxGeometry(0.34, 0.03, 0.2, 3, 0.012), iron, [0, 0.0, 0]);
  for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.05, 28, 16, 0, TAU, 0, Math.PI / 2), iron, [sx * 0.125, 0.012, 0]).scale.set(0.7, 0.7, 1.6);
  const pad = new THREE.Group();
  add(pad, new RoundedBoxGeometry(0.16, 0.05, 0.13, 4, 0.02), rubber('#ecebe6'), [0, 0.03, 0]);
  const dirt = new THREE.MeshBasicMaterial({ color: '#4a3a28', transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const lenses = [];
  for (const sx of [-1, 1]) for (const sy of [0]) {
    const back = add(pad, new THREE.CircleGeometry(0.017, 32), metal('#e8e2c8', 0.08), [sx * 0.035, 0.034 + sy, 0.0662], false);
    const l = add(pad, new THREE.CircleGeometry(0.017, 32), new THREE.MeshPhysicalMaterial({ color: '#fff6dc', emissive: '#ffefb8', emissiveIntensity: 0.2, transparent: true, opacity: 0.85, roughness: 0.02, clearcoat: 1 }), [sx * 0.035, 0.034 + sy, 0.0665], false);
    const d = add(pad, new THREE.CircleGeometry(0.0175, 32), dirt, [sx * 0.035, 0.034 + sy, 0.0668], false);
    add(pad, new THREE.TorusGeometry(0.018, 0.0025, 8, 32), iron, [sx * 0.035, 0.034 + sy, 0.0665], false);
    lenses.push({ l, d, back });
  }
  g.add(pad);
  add(g, new RoundedBoxGeometry(0.15, 0.022, 0.012, 2, 0.004), rubber('#1a1a1a'), [0, 0.03, 0.082]);
  return Object.assign(g, {
    press(p, cleaned) {
      pad.position.y = -0.03 * p;
      lenses.forEach(({ l, d }) => { d.material.opacity = 0.9 * (1 - cleaned); l.material.emissiveIntensity = 0.2 + cleaned * 1.6; });
    },
  });
}

/* ------------------------------------------------------------- the car --- */

/** A small family hatchback, red, with glass, chrome, rubber, plates, and headlights that can be on. */
export function buildCar(colour = '#c8202a') {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const paintMat = new THREE.MeshPhysicalMaterial({ color: colour, metalness: 0.4, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  add(body, new RoundedBoxGeometry(1.75, 0.62, 3.9, 4, 0.18), paintMat, [0, 0.62, 0]);
  add(body, new RoundedBoxGeometry(1.6, 0.6, 2.2, 4, 0.22), paintMat, [0, 1.15, -0.25]);
  const win = glass('#16212b', 0.03);
  add(body, new THREE.BoxGeometry(1.5, 0.48, 0.04), win, [0, 1.16, 0.86], false).rotation.x = -0.45;
  add(body, new THREE.BoxGeometry(1.45, 0.45, 0.04), win, [0, 1.17, -1.36], false).rotation.x = 0.3;
  for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.04, 0.42, 1.9), win, [sx * 0.81, 1.17, -0.25], false);
  add(body, new RoundedBoxGeometry(1.8, 0.2, 0.25, 2, 0.06), new THREE.MeshPhysicalMaterial({ color: '#1a1a1c', roughness: 0.5 }), [0, 0.38, 1.95]);
  add(body, new RoundedBoxGeometry(1.8, 0.2, 0.25, 2, 0.06), new THREE.MeshPhysicalMaterial({ color: '#1a1a1c', roughness: 0.5 }), [0, 0.38, -1.95]);
  const plate = (z, yellow) => { const d = decal('R0AD 1', 0.52, 0.12, { colour: '#111111', font: '700 120px "Helvetica Neue", Arial' }); const back = add(body, new THREE.BoxGeometry(0.54, 0.13, 0.01), new THREE.MeshPhysicalMaterial({ color: yellow ? '#f4c81a' : '#f6f6f2', roughness: 0.3 }), [0, 0.5, z], false); d.position.set(0, 0.5, z + Math.sign(z) * 0.008); if (z < 0) d.rotation.y = Math.PI; body.add(d); return back; };
  plate(1.96, false); plate(-1.96, true);
  const lights = [-1, 1].map((sx) => add(body, new THREE.SphereGeometry(0.14, 16, 10), new THREE.MeshStandardMaterial({ color: '#fdfdf8', emissive: '#fff6dc', emissiveIntensity: 0.2 }), [sx * 0.62, 0.72, 1.9], false));
  for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.3, 0.12, 0.05), new THREE.MeshStandardMaterial({ color: '#600', emissive: '#ff2010', emissiveIntensity: 0.6 }), [sx * 0.62, 0.74, -1.97], false);
  for (const sx of [-1, 1]) add(body, new RoundedBoxGeometry(0.1, 0.12, 0.2, 2, 0.03), paintMat, [sx * 0.9, 1.0, 0.65]);
  const wheels = [];
  for (const [x, z] of [[-0.8, 1.25], [0.8, 1.25], [-0.8, -1.25], [0.8, -1.25]]) {
    const w = new THREE.Group();
    // A tyre with rounded sidewalls, a dished steel rim, five spokes and a hub cap.
    add(w, new THREE.TorusGeometry(0.265, 0.08, 20, 48).scale(1, 1, 1.4).rotateY(Math.PI / 2), tyreMat());
    add(w, new THREE.CylinderGeometry(0.2, 0.2, 0.18, 32).rotateZ(Math.PI / 2), metal('#5e6166', 0.4));
    add(w, new THREE.TorusGeometry(0.195, 0.015, 8, 40).rotateY(Math.PI / 2), metal('#b8bbc0', 0.2), [Math.sign(x) * 0.09, 0, 0], false);
    for (let k = 0; k < 5; k++) { const sp = add(w, new THREE.BoxGeometry(0.03, 0.17, 0.045), metal('#9a9da2', 0.25), [Math.sign(x) * 0.095, 0, 0], false); sp.rotation.x = (k / 5) * TAU; sp.geometry.translate(0, 0.085, 0); }
    add(w, new THREE.SphereGeometry(0.05, 20, 12), metal('#c4c7cc', 0.15), [Math.sign(x) * 0.09, 0, 0], false).scale.set(0.5, 1, 1);
    w.position.set(x, 0.34, z);
    g.add(w);
    wheels.push(w);
  }
  const beams = [-1, 1].map((sx) => { const s = new THREE.SpotLight('#fff3d8', 0, 60, 0.45, 0.5, 1.2); s.position.set(sx * 0.62, 0.72, 2.0); s.target.position.set(sx * 0.4, 0, 20); g.add(s, s.target); return s; });
  return Object.assign(g, {
    body, wheels,
    roll(dist) { wheels.forEach((w) => { w.children.forEach((c) => {}); w.rotation.x = dist / 0.34; }); },
    headlights(on) { lights.forEach((l) => { l.material.emissiveIntensity = 0.2 + on * 3; }); beams.forEach((b) => { b.intensity = on * 28; }); },
  });
}

/** A mallard duck and her ducklings, waddling (`walk(t)`). */
export function buildDucks() {
  const g = new THREE.Group(), ducks = [];
  const make = (adult) => {
    const d = new THREE.Group();
    const bodyCol = adult ? '#8a6a4a' : '#e8c84a';
    add(d, new THREE.SphereGeometry(adult ? 0.18 : 0.08, 20, 14), new THREE.MeshPhysicalMaterial({ color: bodyCol, roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#fff2c0') }), [0, adult ? 0.2 : 0.09, 0]).scale.set(1, 0.8, 1.5);
    add(d, new THREE.SphereGeometry(adult ? 0.09 : 0.05, 16, 12), new THREE.MeshPhysicalMaterial({ color: adult ? '#2f7a4a' : '#e8c84a', roughness: 0.3, clearcoat: adult ? 0.8 : 0 }), [0, adult ? 0.36 : 0.16, adult ? 0.22 : 0.09]);
    add(d, new THREE.BoxGeometry(adult ? 0.07 : 0.035, adult ? 0.02 : 0.012, adult ? 0.1 : 0.05), new THREE.MeshPhysicalMaterial({ color: '#f0a020', roughness: 0.4 }), [0, adult ? 0.34 : 0.15, adult ? 0.32 : 0.15]);
    if (adult) add(d, new THREE.TorusGeometry(0.075, 0.012, 8, 20), new THREE.MeshPhysicalMaterial({ color: '#f6f6f2' }), [0, 0.29, 0.2]).rotation.x = Math.PI / 2;
    for (const sx of [-1, 1]) add(d, new THREE.SphereGeometry(adult ? 0.014 : 0.008, 8, 6), new THREE.MeshBasicMaterial({ color: '#000000' }), [sx * (adult ? 0.055 : 0.03), adult ? 0.38 : 0.17, adult ? 0.27 : 0.12], false);
    g.add(d);
    return d;
  };
  ducks.push(make(true));
  for (let k = 0; k < 4; k++) ducks.push(make(false));
  return Object.assign(g, {
    walk(t, p) {
      ducks.forEach((d, k) => {
        const x = -HALF - 0.5 + p * (ROAD_W + 1.0) - k * 0.35;
        d.position.set(x, 0.06 + RISE * Math.max(0, 1 - (x / HALF) ** 2), (k % 2) * 0.25 - 0.1);
        d.rotation.set(0, Math.PI / 2, Math.sin(t * 9 + k) * 0.12);
      });
    },
  });
}

/* ------------------------------------------------------------ the village --- */

/** Cottages, a hedge, a stone wall, trees, a telegraph pole, a post box and the village sign. */
export function buildVillage() {
  const g = new THREE.Group(), rand = rng(1820);
  const cottage = (x, z, colour, door) => {
    const c = new THREE.Group();
    add(c, new THREE.BoxGeometry(6, 4.2, 5), paint(colour, { rough: 0.85, coat: 0.05, repeat: 3 }), [0, 2.1, 0]);
    const roof = add(c, new THREE.CylinderGeometry(3.4, 3.4, 6.4, 3, 1, false), new THREE.MeshPhysicalMaterial({ color: '#4a525c', roughness: 0.6, normalMap: normalMap(256, (u, v) => ((v * 20) % 1 < 0.1 ? -1 : 0) + noise(u, v, 3, 16) * 0.2, 3, [4, 1]), normalScale: new THREE.Vector2(0.6, 0.6) }), [0, 5.2, 0]);
    roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.62, 1, 1);
    add(c, new THREE.BoxGeometry(0.7, 1.6, 0.7), paint('#9a5a42', { rough: 0.8 }), [2, 6.4, -0.6]);
    for (const wx of [-1.7, 1.7]) for (const wy of [1.4, 3.1]) { add(c, new THREE.BoxGeometry(1.1, 1.0, 0.1), glass('#1e2c38', 0.05), [wx, wy, 2.52], false); add(c, new THREE.BoxGeometry(1.25, 0.08, 0.14), paint('#ffffff', { rough: 0.4 }), [wx, wy - 0.55, 2.55], false); }
    add(c, new THREE.BoxGeometry(1.0, 2.0, 0.1), paint(door, { rough: 0.3, coat: 0.6 }), [0, 1.0, 2.53], false);
    add(c, new THREE.SphereGeometry(0.05, 8, 6), metal('#d6aa45', 0.25), [0.35, 1.0, 2.6], false);
    c.position.set(x, 0, z);
    c.rotation.y = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    g.add(c);
  };
  cottage(-13, -16, '#f2ede2', '#2f6b4f');
  cottage(-13, -26, '#e8d6b8', '#c8202a');
  cottage(-13, -37, '#f2ede2', '#2a4f8a');
  cottage(14, -33, '#d9c4a0', '#e8b81c');
  // A hedge along the right, a dry-stone wall on the left.
  const leaves = [];
  for (let z = FRONT - 1; z > -28; z -= 0.45) for (let k = 0; k < 3; k++) leaves.push({ at: [HALF + 2.6 + (rand() - 0.5) * 0.8, 0.4 + rand() * 1.0, z + (rand() - 0.5) * 0.4], size: 0.35 + rand() * 0.25, colour: ['#3f7a33', '#4f8f3f', '#5ea54b', '#356c2b'][Math.floor(rand() * 4)] });
  scatter(g, new THREE.IcosahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color('#d8ffb0'), flatShading: true, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 8, [2, 2]), normalScale: new THREE.Vector2(1.5, 1.5) }), leaves.flatMap((l) => [l, { ...l, at: [l.at[0] + 0.2, l.at[1] + 0.15, l.at[2] + 0.1], size: l.size * 0.6 }]));
  const wall = [];
  for (let z = FRONT - 1; z > -12; z -= 0.32) for (let y = 0; y < 3; y++) wall.push({ at: [-HALF - 2.2, 0.15 + y * 0.24, z + (y % 2) * 0.16], size: [0.4, 0.22, 0.3], turn: [0, rand() * 0.2, 0], colour: ['#857a66', '#766c5a', '#948871', '#675e4f'][Math.floor(rand() * 4)] });
  scatter(g, new RoundedBoxGeometry(1, 1, 1, 2, 0.12), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 6, 40), 6, [1, 1]), normalScale: new THREE.Vector2(2, 2) }), wall);
  // Trees.
  const bark = new THREE.MeshPhysicalMaterial({ color: '#5a4636', roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u * 8, v * 0.5, 4, 8), 6, [2, 2]), normalScale: new THREE.Vector2(1.2, 1.2) });
  const leafMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.75, sheen: 0.5, sheenColor: new THREE.Color('#d8ffb0'), normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32) + noise(u * 3, v * 3, 3, 16) * 0.5, 8, [2, 2]), normalScale: new THREE.Vector2(1.5, 1.5), flatShading: true });
  const leafItems = [];
  for (const [x, z, s] of [[9, -14, 1.2], [-9, -6, 1], [11, -48, 1.5], [-19, -44, 1.4], [7, -62, 1.3], [-7, -70, 1.6], [16, -20, 1.3], [-17, -12, 1.2]]) {
    add(g, new THREE.CylinderGeometry(0.22 * s, 0.38 * s, 4.4 * s, 12), bark, [x, 2.2 * s, z]);
    for (let b = 0; b < 4; b++) { const a = b * 1.7 + rand(); const br = add(g, new THREE.CylinderGeometry(0.08 * s, 0.14 * s, 2.4 * s, 8), bark, [x + Math.cos(a) * 0.7 * s, (3.6 + b * 0.3) * s, z + Math.sin(a) * 0.7 * s]); br.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
    for (let k = 0; k < 60; k++) {
      const a = rand() * Math.PI * 2, e = rand() * 1.2, r = (1.6 + rand() * 1.2) * s;
      leafItems.push({ at: [x + Math.cos(a) * Math.cos(e) * r, (5.2 + Math.sin(e) * r * 0.8) * s / s + 0.2 * s, z + Math.sin(a) * Math.cos(e) * r], size: (0.6 + rand() * 0.6) * s, turn: [rand() * 6, rand() * 6, rand() * 6], colour: ['#3f7a33', '#4f8f3f', '#5a9a44', '#2f6a2b', '#6aa84f'][Math.floor(rand() * 5)] });
    }
  }
  scatter(g, new THREE.IcosahedronGeometry(1, 0), leafMat, leafItems);
  // A telegraph pole with its wires, and a red post box.
  add(g, new THREE.CylinderGeometry(0.13, 0.17, 9, 10), wood('#6a4a30', { coat: 0 }), [HALF + 1.4, 4.5, -18]);
  add(g, new THREE.BoxGeometry(1.6, 0.12, 0.12), wood('#6a4a30', { coat: 0 }), [HALF + 1.4, 8.4, -18]);
  const box = new THREE.Group();
  add(box, new THREE.CylinderGeometry(0.28, 0.3, 1.3, 28), new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.3, clearcoat: 0.8 }), [0, 0.65, 0]);
  add(box, new THREE.SphereGeometry(0.3, 28, 14, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.3, clearcoat: 0.8 }), [0, 1.3, 0]);
  add(box, new THREE.BoxGeometry(0.3, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: '#111111' }), [0, 1.05, 0.29], false);
  box.position.set(-HALF - 1.4, 0, -10.5);
  g.add(box);
  // The village sign: our name, as a village gives its own.
  const sign = new THREE.Group();
  add(sign, new THREE.CylinderGeometry(0.05, 0.05, 1.9, 10), metal('#7a7e82', 0.4), [-0.6, 0.95, 0]);
  add(sign, new THREE.CylinderGeometry(0.05, 0.05, 1.9, 10), metal('#7a7e82', 0.4), [0.6, 0.95, 0]);
  add(sign, new THREE.BoxGeometry(1.8, 0.95, 0.05), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.4 }), [0, 1.6, 0]);
  const words = tex(720, 380, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#111111'; c.lineWidth = 18; c.strokeRect(14, 14, w - 28, h - 28);
    c.fillStyle = '#111111'; c.textAlign = 'center';
    c.font = '800 74px "Helvetica Neue", Arial'; c.fillText('Silly True', w / 2, 140); c.fillText('Stories', w / 2, 222);
    c.font = '600 40px "Helvetica Neue", Arial'; c.fillText('Please drive carefully', w / 2, 316);
  });
  add(sign, new THREE.PlaneGeometry(1.76, 0.91), new THREE.MeshPhysicalMaterial({ map: words, roughness: 0.4 }), [0, 1.6, 0.03], false);
  sign.position.set(HALF + 1.5, 0, FRONT - 3.5);
  sign.rotation.y = -0.5;
  g.add(sign);
  // A church tower far away.
  add(g, new THREE.BoxGeometry(4, 14, 4), paint('#b9ad97', { rough: 0.85, repeat: 4 }), [-6, 7, -84]);
  add(g, new THREE.ConeGeometry(2.6, 6, 4), new THREE.MeshPhysicalMaterial({ color: '#4a525c', roughness: 0.6 }), [-6, 17, -84]).rotation.y = Math.PI / 4;
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

/** Rain as falling streaks round a point; snow as drifting flakes: `fall(t, centre, kind)`. */
export function buildWeather() {
  const n = 2400, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), rand = rng(5);
  const seeds = Array.from({ length: n }, () => [rand() * 30 - 15, rand() * 16, rand() * 30 - 15, rand()]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#c8d4dc', transparent: true, opacity: 0.45, depthWrite: false }));
  return Object.assign(lines, {
    fall(t, [cx, cz], snow = false) {
      seeds.forEach(([x, y0, z, ph], i) => {
        const speed = snow ? 1.2 : 14, len = snow ? 0.03 : 0.5;
        const y = 16 - ((y0 + t * speed) % 16);
        const sx = snow ? Math.sin(t + ph * 6) * 0.4 : 0;
        pos.set([cx + x + sx, y, cz + z, cx + x + sx + (snow ? 0.03 : 0.08), y + len, cz + z], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
      lines.material.opacity = snow ? 0.95 : 0.45;
      lines.material.color.set(snow ? '#ffffff' : '#c8d4dc');
    },
  });
}
