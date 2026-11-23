/*
 * Battersea Power Station as a toy, on the south bank of the Thames, for "These chimneys aren't the real ones".
 * One unit is about 4 m. The station is centred on the origin, its river front facing +z (north); +x is west, so the
 * north-west chimney (Lift 109) is CHIMNEYS[1] and the south-west one, the first taken down, is CHIMNEYS[3].
 *
 *   the station     two tall brick boiler houses either side of a lower turbine hall, ribbed with brick pilasters and
 *                   tall windows; a stepped art-deco tower at each corner, each carrying a fluted ivory chimney.
 *                   `roof(on)`: with it off the shell is open to the sky, its steel frame and weeds showing.
 *   a chimney       made of RINGS fluted rings: `height(p)` shows the bottom p of it, `look(state, paint)` turns it
 *                   old ivory / crumbling / new grey concrete / repainted ring by ring up to `paint`, `glass(q)` makes
 *                   it see-through (the lift inside).
 *   the rest        the river, the coaling jetty and its two old cranes, the new flats around, a far city with the
 *                   Shard, a tower crane, the work platform, wheelbarrows, workers in hard hats, the glass lift.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, rng } from './common3d.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

export const WATER = -1.6, BANK = 25;                         // the river's surface; the river wall's line
export const TOWER_TOP = 13.6, CH_H = 12.4, RINGS = 14;        // the chimneys stand on the towers' tops
export const CHIMNEYS = [[-14.5, 13], [14.5, 13], [-14.5, -13], [14.5, -13]].map(([x, z]) => V(x, TOWER_TOP, z));
export const NW = 1, SW = 3;
export const SHARD = V(-150, 0, -150);
const R0 = 1.25, R1 = 1.05;                                    // a chimney's radius at its foot and its top
export const chimneyR = (y) => R0 + (R1 - R0) * (y / CH_H);

/* ---------------------------------------------------------------- textures --- */

function noiseTex(w, h, seed, draw) { const rand = rng(seed); const t = canvasTexture(w, h, (g) => draw(g, rand, w, h)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

/** Battersea's brick: a warm red-brown, each brick a little different, pale mortar between. */
function brick(seed = 1, base = [138, 74, 54]) {
  return noiseTex(512, 512, seed, (g, rand, w, h) => {
    g.fillStyle = '#b89a86'; g.fillRect(0, 0, w, h);
    const bh = 10, bw = 32;
    for (let r = 0; r * bh < h; r++) for (let c = -1; c * bw < w; c++) {
      const x = c * bw + (r % 2) * (bw / 2), v = (rand() - 0.5) * 30, dark = rand() < 0.08 ? -25 : 0;
      g.fillStyle = `rgb(${base[0] + v + dark},${base[1] + v * 0.6 + dark},${base[2] + v * 0.5 + dark})`;
      g.fillRect(x + 1, r * bh + 1, bw - 2, bh - 2);
    }
    for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,230,210' : '40,20,10'},${rand() * 0.08})`; g.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 1 + rand() * 3); }
  });
}

/** The chimneys' concrete: `tone` with fine grain and soft vertical weathering; `cracks` adds cracks and rust runs. */
function concrete(seed, tone, cracks = false) {
  return noiseTex(512, 512, seed, (g, rand, w, h) => {
    g.fillStyle = tone; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 5000; k++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '70,60,50'},${rand() * 0.06})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
    for (let k = 0; k < 40; k++) { const x = rand() * w; const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, 'rgba(60,50,40,0)'); grad.addColorStop(0.5, `rgba(60,50,40,${0.03 + rand() * 0.05})`); grad.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = grad; g.fillRect(x, 0, 2 + rand() * 8, h); }
    if (!cracks) return;
    // Rust bleeding from the steel inside, and the cracks it opened.
    for (let k = 0; k < 26; k++) { const x = rand() * w, y = rand() * h * 0.8, len = 60 + rand() * 200; const grad = g.createLinearGradient(0, y, 0, y + len); grad.addColorStop(0, 'rgba(140,70,30,.75)'); grad.addColorStop(1, 'rgba(140,70,30,0)'); g.fillStyle = grad; g.fillRect(x - 3, y, 6 + rand() * 6, len); }
    g.lineCap = 'round';
    for (let k = 0; k < 22; k++) {
      let x = rand() * w, y = rand() * h; g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 9; s++) { x += (rand() - 0.5) * 40; y += 10 + rand() * 25; g.lineTo(x, y); }
      g.strokeStyle = 'rgba(25,20,18,.95)'; g.lineWidth = 2 + rand() * 3; g.stroke();
      g.strokeStyle = 'rgba(255,240,220,.25)'; g.lineWidth = 1; g.stroke();
    }
    for (let k = 0; k < 14; k++) { g.fillStyle = 'rgba(95,90,82,.9)'; const x = rand() * w, y = rand() * h, s = 10 + rand() * 26; g.beginPath(); g.moveTo(x, y); for (let a = 0; a < 7; a++) g.lineTo(x + Math.cos(a) * s * (0.6 + rand() * 0.5), y + Math.sin(a) * s * (0.6 + rand() * 0.5)); g.fill(); }
  });
}

/** Ripples for the river, as a normal map. */
function ripples() {
  const size = 256, height = new Float32Array(size * size), rand = rng(9);
  for (let k = 0; k < 90; k++) {
    const cx = rand() * size, cy = rand() * size, r = 6 + rand() * 22, a = (rand() - 0.5) * 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = Math.min(Math.abs(x - cx), size - Math.abs(x - cx)), dy = Math.min(Math.abs(y - cy), size - Math.abs(y - cy)) * 2.2;
      height[y * size + x] += a * Math.exp(-(dx * dx + dy * dy) / (r * r));
    }
  }
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const hh = (xx, yy) => height[((yy + size) % size) * size + ((xx + size) % size)];
    const nx = (hh(x - 1, y) - hh(x + 1, y)) * 1.4, ny = (hh(x, y - 1) - hh(x, y + 1)) * 1.4, len = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    img.data[k] = ((nx / len) * 0.5 + 0.5) * 255; img.data[k + 1] = ((ny / len) * 0.5 + 0.5) * 255; img.data[k + 2] = ((1 / len) * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; return tex;
}

/** Rows of windows on a block of flats or offices. */
function windows(base, glass, seed) {
  return noiseTex(128, 256, seed, (g, rand) => {
    g.fillStyle = base; g.fillRect(0, 0, 128, 256);
    for (let y = 6; y < 256; y += 16) for (let x = 6; x < 128; x += 14) { g.fillStyle = rand() < 0.12 ? '#ffe9b8' : glass; g.fillRect(x, y, 9, 10); }
  });
}

/* ---------------------------------------------------------------- materials --- */

const BRICK = brick(3), BRICK_DARK = brick(4, [118, 62, 46]);
const brickMat = (tex, rx, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); };
const GLASS_DARK = new THREE.MeshStandardMaterial({ color: '#27313a', roughness: 0.25, metalness: 0.5 });
const STEEL = new THREE.MeshStandardMaterial({ color: '#7a4a32', roughness: 0.7, metalness: 0.4 });
const LOOKS = {
  ivory: concrete(21, '#e6d6ba'), old: concrete(22, '#d9ccb2'), crumble: concrete(23, '#c9bea8', true), concrete: concrete(24, '#a7a59f'),
};

/* ---------------------------------------------------------------- a chimney --- */

/** One ring of a chimney, from y0 to y1 (chimney units from its foot): fluted, 28 flutes. */
function ringGeometry(y0, y1, collar = 0) {
  const pts = [V(0, 0, 0)];
  const prof = []; const n = 4;
  for (let k = 0; k <= n; k++) { const y = y0 + ((y1 - y0) * k) / n; prof.push(new THREE.Vector2(chimneyR(y) + collar, y)); }
  const g = new THREE.LatheGeometry(prof, 112);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), f = 1 - 0.035 * (0.5 - 0.5 * Math.cos(a * 28)) / (collar ? 2 : 1);
    pos.setX(i, (x / r) * r * f); pos.setZ(i, (z / r) * r * f);
  }
  g.computeVertexNormals();
  return g;
}

export function buildChimney(seed) {
  const group = new THREE.Group(), rand = rng(seed);
  const mats = Object.fromEntries(Object.entries(LOOKS).map(([k, t]) => [k, new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, transparent: false })]));
  const rings = [];
  for (let k = 0; k < RINGS; k++) {
    const y0 = (CH_H * k) / RINGS, y1 = (CH_H * (k + 1)) / RINGS;
    const ring = new THREE.Group();
    // The crown: the top ring a little wider, with a band and a lip, as on the real ones.
    const top = k === RINGS - 1;
    const wall = put(ring, ringGeometry(y0, y1, top ? 0.08 : 0), mats.ivory);
    if (top) { put(ring, new THREE.TorusGeometry(chimneyR(y1) + 0.07, 0.07, 8, 64).rotateX(Math.PI / 2), mats.ivory, 0, y1, 0); ring.userData.dark = put(ring, new THREE.CylinderGeometry(chimneyR(y1) - 0.12, chimneyR(y1) - 0.12, 0.6, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#1e1b18', side: THREE.BackSide, roughness: 1 }), 0, y1 - 0.3, 0); }
    // The joint between pours: a faint line.
    put(ring, new THREE.TorusGeometry(chimneyR(y0) - 0.045, 0.012, 4, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8f8676', roughness: 1 }), 0, y0, 0);
    Object.assign(ring.userData, { wall, y0, y1 });
    group.add(ring); rings.push(ring);
  }
  // The open top, seen from above: dark inside.
  const inner = put(group, new THREE.CylinderGeometry(R1 - 0.14, R0 - 0.14, CH_H, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#2a2622', side: THREE.BackSide, roughness: 1 }), 0, CH_H / 2, 0);
  let shown = 1;
  return Object.assign(group, {
    rings, mats, inner,
    /** Shows the bottom p of the chimney (0 none, 1 whole); the top ring showing grows in from its foot. */
    height(p) {
      shown = p; const f = p * RINGS;
      rings.forEach((r, k) => { const q = Math.max(0, Math.min(1, f - k)); r.visible = q > 0.01; r.scale.y = 1; if (q < 1 && q > 0) { r.scale.set(1, q, 1); r.position.y = r.userData.y0 * (1 - q); } else r.position.y = 0; });
      inner.visible = p > 0.02; inner.scale.y = Math.max(0.01, p); inner.position.y = (CH_H * p) / 2; return this;
    },
    /** `state` for every ring: ivory, old, crumble, concrete; rings below `paint` (0..1 of the height) are ivory. */
    look(state, paint = 0) { rings.forEach((r, k) => { r.userData.wall.material = (k + 0.5) / RINGS < paint ? mats.ivory : mats[state]; r.children.forEach((c) => { if (c !== r.userData.wall && c.geometry.type === 'TorusGeometry' && c.geometry.parameters.radius > 1) c.material = r.userData.wall.material; }); }); return this; },
    /** See-through (q 0..1): the lift shows inside. */
    glass(q) {
      Object.values(mats).forEach((m) => { m.transparent = q > 0; m.opacity = 1 - 0.75 * q; m.depthWrite = q === 0; m.needsUpdate = true; });
      inner.visible = q === 0 && shown > 0.02; rings[RINGS - 1].userData.dark.visible = q === 0; return this;
    },
    top() { return CH_H * shown; },
  });
}

/* ---------------------------------------------------------------- the station --- */

/** A hollow brick block: four walls, ribbed with pilasters, tall windows, a cornice; and a roof that can come off. */
function block(parent, x0, x1, z0, z1, h, seed) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, t = 0.6;
  const parts = { roof: [], frame: [] };
  for (const [ax, len, off] of [['x', w, z1 - t / 2], ['x', w, z0 + t / 2], ['z', d, x1 - t / 2], ['z', d, x0 + t / 2]]) {
    const geo = ax === 'x' ? new THREE.BoxGeometry(len, h, t) : new THREE.BoxGeometry(t, h, len);
    const m = put(parent, geo, brickMat(BRICK, len / 4, h / 4), ax === 'x' ? cx : off, h / 2, ax === 'x' ? off : cz);
    // Pilasters every 1.6 units, tall windows between them in the upper two thirds.
    const outward = ax === 'x' ? Math.sign(off - cz) : Math.sign(off - cx);
    for (let s = -len / 2 + 0.8; s <= len / 2 - 0.8; s += 1.6) {
      const p = ax === 'x' ? V(cx + s, h / 2 - 0.3, off + outward * (t / 2 + 0.12)) : V(off + outward * (t / 2 + 0.12), h / 2 - 0.3, cz + s);
      put(parent, ax === 'x' ? new THREE.BoxGeometry(0.42, h - 0.6, 0.24) : new THREE.BoxGeometry(0.24, h - 0.6, 0.42), brickMat(BRICK_DARK, 0.15, h / 4), p.x, p.y, p.z);
      if (s + 0.8 <= len / 2 - 0.4) {
        const q = ax === 'x' ? V(cx + s + 0.8, h * 0.58, off + outward * (t / 2 + 0.02)) : V(off + outward * (t / 2 + 0.02), h * 0.58, cz + s + 0.8);
        put(parent, ax === 'x' ? new THREE.BoxGeometry(0.62, h * 0.55, 0.06) : new THREE.BoxGeometry(0.06, h * 0.55, 0.62), GLASS_DARK, q.x, q.y, q.z);
      }
    }
    // The cornice: a stepped band of brick.
    for (let k = 0; k < 2; k++) put(parent, ax === 'x' ? new THREE.BoxGeometry(len + 0.3 + k * 0.3, 0.3, t + 0.3 + k * 0.3) : new THREE.BoxGeometry(t + 0.3 + k * 0.3, 0.3, len + 0.3 + k * 0.3), brickMat(BRICK_DARK, len / 4, 0.1), ax === 'x' ? cx : off, h - 0.15 - k * 0.3, ax === 'x' ? off : cz);
  }
  parts.roof.push(put(parent, new THREE.BoxGeometry(w - t, 0.3, d - t), new THREE.MeshStandardMaterial({ color: '#4c4a48', roughness: 0.95 }), cx, h - 0.35, cz));
  // Inside: a steel frame of columns and beams, seen only with the roof off.
  const rand = rng(seed);
  for (let x = x0 + 2; x < x1 - 1; x += 3) for (let z = z0 + 2.5; z < z1 - 1; z += 5) {
    parts.frame.push(put(parent, new THREE.BoxGeometry(0.28, h - 1.2, 0.28), STEEL, x, (h - 1.2) / 2, z));
    if (rand() < 0.7) parts.frame.push(put(parent, new THREE.BoxGeometry(0.2, 0.3, 5), STEEL, x, h - 1.4, z + 2.5));
  }
  for (let z = z0 + 2.5; z < z1 - 1; z += 5) parts.frame.push(put(parent, new THREE.BoxGeometry(w - 1.4, 0.3, 0.2), STEEL, cx, h - 1.4, z));
  return parts;
}

/** A corner tower: square brick, stepping in three times at the top, art-deco. */
function tower(parent, x, z) {
  const s = 5.4;
  put(parent, new THREE.BoxGeometry(s, 11, s), brickMat(BRICK, s / 4, 11 / 4), x, 5.5, z);
  for (let k = 0; k < 3; k++) put(parent, new RoundedBoxGeometry(s - 0.6 - k * 0.7, 0.9, s - 0.6 - k * 0.7, 1, 0.05), brickMat(k % 2 ? BRICK_DARK : BRICK, 1.3, 0.25), x, 11.45 + k * 0.9, z);
  // Fins up each face, the deco ribs.
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const o of [-1.2, 0, 1.2]) put(parent, new THREE.BoxGeometry(dz ? 0.32 : 0.3, 10.4, dx ? 0.32 : 0.3), brickMat(BRICK_DARK, 0.1, 2.5), x + dx * (s / 2 + 0.12) + (dz ? o : 0), 5.4, z + dz * (s / 2 + 0.12) + (dx ? o : 0));
}

export function buildStation() {
  const g = new THREE.Group();
  const roofs = [], frames = [];
  for (const [x0, x1, h, seed] of [[-17.8, -11, 12, 1], [11, 17.8, 12, 2], [-11, 11, 9.4, 3]]) { const p = block(g, x0, x1, -15.5, 15.5, h, seed); roofs.push(...p.roof); frames.push(...p.frame); }
  // The switch house along the front, lower.
  const front = block(g, -9, 9, 15.5, 19.5, 6, 4); roofs.push(...front.roof); frames.push(...front.frame);
  for (const c of CHIMNEYS) tower(g, c.x, c.z);
  // Weeds and rubble inside, for the empty years.
  const rand = rng(83), weeds = new THREE.Group();
  const leaf = [toy('#5d7f3a', { roughness: 0.95 }), toy('#7a8f45', { roughness: 0.95 }), toy('#4a6a32', { roughness: 0.95 })];
  for (let k = 0; k < 90; k++) { const s = 0.4 + rand() * 0.9; put(weeds, new THREE.IcosahedronGeometry(s, 0), leaf[k % 3], (rand() - 0.5) * 34, s * 0.4, (rand() - 0.5) * 30); }
  for (let k = 0; k < 40; k++) put(weeds, new THREE.DodecahedronGeometry(0.2 + rand() * 0.4, 0), toy('#8a7e70'), (rand() - 0.5) * 34, 0.1, (rand() - 0.5) * 30);
  // Weeds along the wall tops too.
  for (let k = 0; k < 30; k++) { const x = (rand() < 0.5 ? -1 : 1) * (11 + rand() * 6.8), z = (rand() - 0.5) * 30; put(weeds, new THREE.IcosahedronGeometry(0.25 + rand() * 0.3, 0), leaf[k % 3], x, 12.1, z); }
  g.add(weeds);
  const floor = put(g, new THREE.BoxGeometry(35, 0.1, 30.5), toy('#55504a', { roughness: 1 }), 0, 0.05, 0);
  const chimneys = CHIMNEYS.map((c, k) => { const ch = buildChimney(7 + k); ch.position.copy(c); g.add(ch); return ch; });
  return Object.assign(g, {
    chimneys,
    roof(on) { roofs.forEach((m) => { m.visible = on; }); frames.forEach((m) => { m.visible = !on; }); weeds.visible = !on; floor.visible = !on; },
  });
}

/* ---------------------------------------------------------------- around it --- */

export function buildSurroundings() {
  const world = new THREE.Group(), rand = rng(1933);
  const add = (m, x, y, z) => { m.position.set(x, y, z); shade(m); world.add(m); return m; };
  const normals = ripples(); normals.repeat.set(30, 8);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(900, 60).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#3f6672', roughness: 0.12, metalness: 0.1, normalMap: normals, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.6 }));
  river.position.set(0, WATER, BANK + 30); river.receiveShadow = true; world.add(river);
  const paving = new THREE.MeshStandardMaterial({ color: '#b9b2a6', roughness: 0.9 }), wallM = new THREE.MeshStandardMaterial({ color: '#8e8679', roughness: 0.9 });
  const grass = new THREE.MeshStandardMaterial({ color: '#6f9450', roughness: 0.95 });
  add(new THREE.Mesh(new THREE.BoxGeometry(900, 0.4, 400), paving), 0, -0.2, BANK - 200);
  add(new THREE.Mesh(new THREE.BoxGeometry(900, -WATER + 0.4, 1), wallM), 0, WATER / 2 - 0.2, BANK);
  add(new THREE.Mesh(new THREE.BoxGeometry(900, 0.4, 300), grass), 0, -0.25, BANK + 210);
  add(new THREE.Mesh(new THREE.BoxGeometry(900, -WATER + 0.4, 1), wallM), 0, WATER / 2 - 0.2, BANK + 60);
  // Lawns either side of the station.
  for (const sx of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(14, 0.1, 30), grass), sx * 28, 0.02, 6);

  // The coaling jetty on the river, and its two old cranes.
  add(new THREE.Mesh(new THREE.BoxGeometry(56, 0.5, 4), toy('#7d756a', { roughness: 0.9 })), 0, 0, BANK + 4.5);
  for (let x = -27; x <= 27; x += 3) add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2, 8), toy('#4a4440')), x, WATER + 0.6, BANK + 5.5);
  for (const x of [-10, 9]) {
    const c = new THREE.Group(), red = toy('#8a3a26', { roughness: 0.7, metalness: 0.3 });
    put(c, new THREE.BoxGeometry(1.6, 1.4, 1.6), red, 0, 0.9, 0); put(c, new THREE.BoxGeometry(1.4, 1.1, 1.8), red, 0, 2.2, 0);
    put(c, new THREE.BoxGeometry(0.3, 0.3, 7), red, 0, 3.3, 3.4).rotation.x = -0.35;
    for (const s of [-0.6, 0.6]) for (const s2 of [-0.6, 0.6]) put(c, new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), toy('#3a3530'), s, 0.2, s2);
    c.position.set(x, 0.25, BANK + 4.5); c.rotation.y = x > 0 ? 0.25 : -0.2; world.add(c);
  }
  // River-side trees and lamps along the walk.
  const leaves = toy('#557f3e', { roughness: 0.9 }), dark = toy('#41682f', { roughness: 0.9 }), trunk = toy('#6b5640', { roughness: 0.9 });
  const tree = (x, z, s) => { add(new THREE.Mesh(new THREE.CylinderGeometry(0.16 * s, 0.22 * s, 3 * s, 8), trunk), x, 1.5 * s, z); for (let k = 0; k < 4; k++) add(new THREE.Mesh(new THREE.IcosahedronGeometry((1 + rand() * 0.6) * s, 1), k % 2 ? leaves : dark), x + (rand() - 0.5) * 1.5 * s, (3.2 + rand() * 1.2) * s, z + (rand() - 0.5) * 1.3 * s); };
  for (let x = -150; x <= 150; x += 7) { if (Math.abs(x) < 72) continue; tree(x + rand() * 2, BANK - 3, 1.3 + rand() * 0.5); }
  for (let x = -200; x <= 200; x += 6) if (Math.abs(x) > 75) tree(x + rand() * 2, BANK + 64 + rand() * 3, 1.5 + rand() * 0.6);
  // The new flats around the station: glass and pale brick, lower than its walls.
  const skins = [windows('#e3ddd2', '#8094a6', 61), windows('#d5d9dd', '#71889c', 62), windows('#d2c4b2', '#7d8d9b', 63)];
  const flats = [[-46, -6, 12, 20, 7], [46, -6, 12, 20, 7], [-44, -46, 14, 14, 10], [44, -48, 14, 14, 9], [0, -50, 30, 10, 7]];
  for (const [x, z, w, d, h] of flats) { const t = skins[Math.floor(rand() * 3)].clone(); t.needsUpdate = true; t.repeat.set(w / 8, h / 6); add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })), x, h / 2, z); }
  // The far city to the south and east, and the Shard.
  const city = new THREE.Group();
  for (let k = 0; k < 140; k++) {
    const x = (rand() - 0.5) * 560, z = -115 - rand() * 230;
    const w = 7 + rand() * 12, d = 7 + rand() * 12, h = 5 + rand() * (z < -220 ? 26 : 11), t = skins[Math.floor(rand() * 3)].clone(); t.needsUpdate = true; t.repeat.set(w / 8, h / 6);
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.position.set(x, h / 2, z); m.receiveShadow = true; city.add(m);
  }
  world.add(city);
  const shardTex = canvasTexture(256, 1024, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#8fb0c8'); gr.addColorStop(0.5, '#d4e4ef'); gr.addColorStop(1, '#7896ad'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(40,60,80,.35)'; c.lineWidth = 2; for (let y = 0; y < h; y += 10) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const shard = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ map: shardTex, metalness: 0.35, roughness: 0.15, clearcoat: 1 });
  // Eight leaning glass shards round a core, open at the top as on the real one.
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU, hgt = 74 + (k % 3) * 3;
    const geo = new THREE.CylinderGeometry(0.4, 9, hgt, 4, 1, false, a, TAU / 8 + 0.02); geo.translate(0, hgt / 2, 0);
    const m = new THREE.Mesh(geo, glass); m.castShadow = true; shard.add(m);
  }
  shard.position.copy(SHARD); world.add(shard);

  // A boat going by.
  const boat = new THREE.Group();
  put(boat, new RoundedBoxGeometry(9, 1.1, 2.6, 4, 0.45), toy('#f4f4f0', { roughness: 0.5 }));
  put(boat, new THREE.BoxGeometry(9.05, 0.18, 2.65), toy('#1f4e8c'), 0, 0.1, 0);
  put(boat, new RoundedBoxGeometry(6, 0.9, 2.2, 3, 0.2), new THREE.MeshPhysicalMaterial({ color: '#2d4f66', roughness: 0.1, metalness: 0.3, clearcoat: 1 }), -0.6, 0.95, 0);
  boat.position.set(0, WATER + 0.35, BANK + 22); world.add(boat);

  // Clouds, far off.
  const puff = canvasTexture(256, 128, (c, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,246,236,.9)'); gr.addColorStop(1, 'rgba(255,246,236,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); } });
  const clouds = [];
  for (let k = 0; k < 10; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.7, depthWrite: false, fog: false })); const s = 60 + rand() * 60; c.scale.set(s, s / 2, 1); clouds.push({ c, x: (rand() - 0.5) * 500, y: 80 + rand() * 70, z: -300 - rand() * 80 }); world.add(c); }

  const flow = (t) => { normals.offset.set(t * 0.012, t * 0.02); boat.position.x = 60 - t * 1.4; clouds.forEach(({ c, x, y, z }) => c.position.set(x + t * 0.5, y, z)); };
  return { world, flow, shard, clouds: clouds.map(({ c }) => c) };
}

/* ---------------------------------------------------------------- the works --- */

/** A tower crane: a yellow lattice mast, a jib that turns, a trolley and a hook on a cable. `reach(point)` swings it there. */
export function buildCrane(height = 34) {
  const g = new THREE.Group(), yellow = toy('#f2b705', { roughness: 0.5, metalness: 0.3 }), geos = [];
  const bar = (a, b, r = 0.07) => { const len = a.distanceTo(b), geo = new THREE.CylinderGeometry(r, r, len, 6); geo.translate(0, len / 2, 0); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); geo.translate(a.x, a.y, a.z); geos.push(geo); };
  const s = 0.75;
  for (const [x, z] of [[-s, -s], [s, -s], [s, s], [-s, s]]) bar(V(x, 0, z), V(x, height, z), 0.09);
  for (let y = 0; y < height; y += 1.5) { const c = [[-s, -s], [s, -s], [s, s], [-s, s]]; for (let k = 0; k < 4; k++) { const [x0, z0] = c[k], [x1, z1] = c[(k + 1) % 4]; bar(V(x0, y, z0), V(x1, y + 1.5, z1), 0.05); bar(V(x0, y, z0), V(x1, y, z1), 0.05); } }
  put(g, mergeGeometries(geos), yellow);
  const head = new THREE.Group(); head.position.y = height; g.add(head);
  const jg = [];
  const jbar = (a, b, r = 0.06) => { const len = a.distanceTo(b), geo = new THREE.CylinderGeometry(r, r, len, 6); geo.translate(0, len / 2, 0); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); geo.translate(a.x, a.y, a.z); jg.push(geo); };
  // The jib runs along +x, the counter-jib along -x; a triangle section.
  for (const z of [-0.5, 0.5]) jbar(V(-8, 0, z), V(26, 0, z), 0.08); jbar(V(-8, 1.1, 0), V(26, 1.1, 0), 0.08);
  for (let x = -8; x < 26; x += 1.4) { jbar(V(x, 0, -0.5), V(x + 1.4, 1.1, 0)); jbar(V(x, 0, 0.5), V(x + 1.4, 1.1, 0)); jbar(V(x, 0, -0.5), V(x, 0, 0.5)); }
  jbar(V(0, 0, 0), V(0, 5, 0), 0.12); jbar(V(0, 5, 0), V(26, 1.1, 0), 0.04); jbar(V(0, 5, 0), V(-8, 1.1, 0), 0.04);
  put(head, mergeGeometries(jg), yellow);
  put(head, new THREE.BoxGeometry(2.2, 1.6, 1.6), toy('#c8cdd2'), -6.5, -0.5, 0);
  put(head, new THREE.BoxGeometry(1.6, 1.2, 1.4), new THREE.MeshPhysicalMaterial({ color: '#f2b705', roughness: 0.4, clearcoat: 0.5 }), 1.6, -0.9, 1.2);
  const trolley = put(head, new THREE.BoxGeometry(0.9, 0.3, 1.1), toy('#3a3a3a'), 10, -0.2, 0);
  const hook = new THREE.Group(); put(hook, new THREE.BoxGeometry(0.5, 0.6, 0.3), toy('#d23a2a'), 0, 0.3, 0); put(hook, new THREE.TorusGeometry(0.16, 0.05, 6, 12, Math.PI * 1.4), toy('#333'), 0, -0.1, 0); g.add(hook);
  const cable = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(), V(0, 1, 0)]), new THREE.LineBasicMaterial({ color: '#222' })); cable.frustumCulled = false; g.add(cable);
  return Object.assign(g, {
    hook,
    /** Turns the jib towards `p` (world), runs the trolley out to it and lowers the hook to p.y. */
    reach(p) {
      const local = g.worldToLocal(p.clone()), r = Math.hypot(local.x, local.z);
      head.rotation.y = -Math.atan2(local.z, local.x); trolley.position.x = Math.min(25, Math.max(4, r));
      const tr = V(Math.cos(-head.rotation.y) * trolley.position.x, height - 0.3, Math.sin(-head.rotation.y) * trolley.position.x);
      hook.position.set(tr.x, local.y + 0.6, tr.z);
      const pos = cable.geometry.attributes.position; pos.setXYZ(0, tr.x, tr.y, tr.z); pos.setXYZ(1, hook.position.x, hook.position.y + 0.6, hook.position.z); pos.needsUpdate = true;
    },
  });
}

/** The work platform that rings a chimney's top while it is built: two decks, rails, boards. */
export function buildPlatform() {
  const g = new THREE.Group(), wood = toy('#b98a54', { roughness: 0.85 }), rail = toy('#f2b705', { roughness: 0.5, metalness: 0.3 }), steel = toy('#55595e', { metalness: 0.5, roughness: 0.5 });
  for (const [y, r1, r2] of [[0, R0 + 0.08, R0 + 1.5], [-1.1, R0 + 0.1, R0 + 1.3]]) {
    put(g, new THREE.CylinderGeometry(r2, r2, 0.12, 48, 1, false).translate(0, 0, 0), wood, 0, y, 0).geometry = new THREE.RingGeometry(r1, r2, 48).rotateX(-Math.PI / 2);
    put(g, new THREE.CylinderGeometry(r2, r2, 0.1, 48, 1, true), steel, 0, y - 0.05, 0);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), rail, Math.cos(a) * (r2 - 0.05), y + 0.3, Math.sin(a) * (r2 - 0.05)); }
    put(g, new THREE.TorusGeometry(r2 - 0.05, 0.03, 6, 64).rotateX(Math.PI / 2), rail, 0, y + 0.6, 0);
    put(g, new THREE.TorusGeometry(r2 - 0.05, 0.02, 6, 64).rotateX(Math.PI / 2), rail, 0, y + 0.32, 0);
  }
  // The underside of the top deck: plank lines.
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; const m = put(g, new THREE.BoxGeometry(1.4, 0.04, 0.05), toy('#8a6238'), Math.cos(a) * (R0 + 0.8), 0.07, Math.sin(a) * (R0 + 0.8)); m.rotation.y = -a; }
  // The steel shutter ring the concrete is poured into, just above the deck.
  const form = put(g, new THREE.CylinderGeometry(R1 + 0.16, R1 + 0.18, 0.22, 48, 1, true), toy('#a3a8ad', { metalness: 0.5, roughness: 0.4, side: THREE.DoubleSide }), 0, 0.11, 0);
  // The hoist cage up one side.
  
  return Object.assign(g, { form });
}

/** A wheelbarrow, facing +z: a green tray, a wheel at the front, two handles; `full` shows grey wet concrete in it. */
export function buildWheelbarrow() {
  const g = new THREE.Group(), green = toy('#2f7d3a', { roughness: 0.45, metalness: 0.4 }), black = toy('#1d1d1d', { roughness: 0.8 });
  const tray = new THREE.BoxGeometry(0.42, 0.18, 0.56, 1, 1, 1); const p = tray.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * 1.25); p.setZ(i, p.getZ(i) * 1.18 + 0.03); } else { p.setX(i, p.getX(i) * 0.8); p.setZ(i, p.getZ(i) * 0.8); }
  tray.computeVertexNormals();
  put(g, tray, green, 0, 0.32, 0.05);
  const fill = put(g, new THREE.SphereGeometry(0.25, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1.05, 0.35, 1.3), toy('#8d8b85', { roughness: 0.4 }), 0, 0.38, 0.06);
  const wheel = put(g, new THREE.TorusGeometry(0.11, 0.04, 8, 20).rotateY(Math.PI / 2), black, 0, 0.13, 0.42);
  put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.12, 8).rotateZ(Math.PI / 2), toy('#c8c8c8', { metalness: 0.7 }), 0, 0.13, 0.42);
  for (const s of [-1, 1]) {
    const h = put(g, new THREE.CylinderGeometry(0.018, 0.018, 0.9, 6).rotateX(Math.PI / 2 - 0.2), toy('#5a4630'), s * 0.17, 0.27, -0.12);
    put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.24, 6), black, s * 0.15, 0.12, -0.15);
    put(g, new THREE.CylinderGeometry(0.026, 0.026, 0.1, 8).rotateX(Math.PI / 2 - 0.2), black, s * 0.17, 0.19, -0.56);
  }
  return Object.assign(g, { fill });
}

/** The glass lift of Lift 109: a glass box in a white frame, people inside. */
export function buildLift() {
  const g = new THREE.Group(), frame = toy('#f2f2f0', { metalness: 0.4, roughness: 0.35 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe8f2', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false });
  const s = 1.3, h = 1.25;
  put(g, new THREE.BoxGeometry(s, 0.12, s), frame, 0, 0.06, 0); put(g, new THREE.BoxGeometry(s, 0.1, s), frame, 0, h, 0);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(g, new THREE.BoxGeometry(0.06, h, 0.06), frame, (x * s) / 2, h / 2, (z * s) / 2);
  const pane = new THREE.Mesh(new THREE.BoxGeometry(s - 0.04, h - 0.1, s - 0.04), glass); pane.position.y = h / 2; g.add(pane);
  return g;
}

/* ---------------------------------------------------------------- people --- */

const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc', '#b33a1e'];
/** The Wobbly Bridge's toy people: a pill in a bright shirt, a round head, dot eyes, swinging limbs. `worker` adds a
 * hard hat and a hi-vis vest. */
export function toyPerson(k, shirt, worker = false) {
  const p = new THREE.Group(), body = new THREE.Group(); p.add(body);
  const shirtM = toy(worker ? '#ff7a1a' : shirt ?? SHIRTS[k % SHIRTS.length]), skin = toy(SKIN[(k * 7) % SKIN.length]), hair = toy(HAIR[(k * 3) % HAIR.length], { roughness: 0.7 }), legM = toy(worker ? '#2d3540' : '#2f3a4a', { roughness: 0.7 });
  put(body, new THREE.CapsuleGeometry(0.082, 0.13, 6, 16), shirtM, 0, 0.36, 0);
  const head = put(body, new THREE.SphereGeometry(0.072, 20, 14), skin, 0, 0.565, 0);
  if (worker) {
    put(body, new THREE.SphereGeometry(0.084, 20, 10, 0, TAU, 0, Math.PI / 2), toy(k % 2 ? '#ffd21e' : '#f4f4f4', { roughness: 0.35 }), 0, 0.585, 0);
    put(body, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), toy(k % 2 ? '#ffd21e' : '#f4f4f4', { roughness: 0.35 }), 0, 0.59, 0.01);
    for (const y of [0.33, 0.41]) put(body, new THREE.TorusGeometry(0.086, 0.008, 4, 24).rotateX(Math.PI / 2), toy('#e8e8e0', { emissive: '#555', roughness: 0.3 }), 0, y, 0);
  } else put(body, new THREE.SphereGeometry(0.077, 20, 10, 0, TAU, 0, Math.PI * 0.42).rotateX(-0.35), hair, 0, 0.565, 0);
  for (const s of [-1, 1]) put(body, new THREE.SphereGeometry(0.0115, 8, 6), new THREE.MeshBasicMaterial({ color: '#141414' }), s * 0.026, 0.575, 0.066);
  const legs = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.04, 0.25, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.033, 0.18, 4, 10).translate(0, -0.12, 0), legM); return h; });
  const arms = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.1, 0.46, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.025, 0.15, 4, 8).translate(0, -0.1, 0), shirtM); return h; });
  return Object.assign(p, {
    head, legs, arms, body,
    walk(t, a = 0.5) { const s = Math.sin(t * 9) * a; legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.set(-s * 0.8, 0, 0); arms[1].rotation.set(s * 0.8, 0, 0); body.position.y = Math.abs(Math.sin(t * 9)) * 0.015; },
    still() { legs.forEach((l) => l.rotation.set(0, 0, 0)); arms.forEach((l) => l.rotation.set(0, 0, 0)); body.position.y = 0; body.rotation.set(0, 0, 0); },
    push() { arms.forEach((a) => a.rotation.set(-0.9, 0, 0)); body.rotation.x = 0.2; },
    wave(t) { arms[1].rotation.set(0, 0, 2.6 + 0.4 * Math.sin(t * 10)); },
  });
}
