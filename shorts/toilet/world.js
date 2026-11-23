/*
 * The places of "What if you had to build a toilet?", each built where it will not see the others:
 *
 *   GARDEN (x = 0)    a London back garden cut open at the front: the hole, then the pit with a privy over it,
 *                     the terrace's backs behind, neighbours' gardens, a washing line, tulips that wilt.
 *   HOUSE (x = 100)   a Victorian bathroom in section: tiled wall, wallpaper, sash window, basin; under its
 *                     floor the cellar, where the pipe runs (cut in half, so what is inside it shows), and
 *                     under the cellar the earth, with Bazalgette's egg-shaped brick sewer running away along z.
 *   RIVER (x = 300)   the Thames in the hot summer of 1858: brown water, a sewer's outfall, sailing barges,
 *                     and across it a Gothic Parliament with a clock tower, one window up close with curtains.
 *
 * Metres; y is up, the camera looks mostly along -z. Built on the kit's real.js.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './common3d.js';
import { TAU, add, decal, glass, lamp, metal, noise, normalMap, once, paint, pixels, roughMap, scatter, tex, turned, wood } from './real.js';

export const GARDEN = new THREE.Vector3(0, 0, 0), HOUSE = new THREE.Vector3(100, 0, 0), RIVER = new THREE.Vector3(300, 0, 0);
/** The bathroom's cut face, and the plane the pipes are cut along (the back half of each is kept). */
export const FACE = 1.6, PIPE_Z = -1.85, PIPE_R = 0.075;
/** The sewer's axis (it runs along z) and its size. */
export const SEWER = { x: 1.3, y: -8.2, w: 1.9, h: 2.6 };
export const CELLAR = -3.2;

/* ----------------------------------------------------------- materials --- */

/** Brickwork in stretcher bond: each brick its own shade, sunk mortar joints as the bump. */
function bricks(colours, mortar, { repeat = [1, 1], seed = 1, w = 64, h = 22, joint = 4 } = {}) {
  return once(`bricks|${colours}|${mortar}|${repeat}|${seed}`, () => {
    const rand = rng(seed);
    const shades = [];
    const draw = (c, W, H, bump) => {
      c.fillStyle = bump ? '#202020' : mortar; c.fillRect(0, 0, W, H);
      let k = 0;
      for (let y = 0, row = 0; y < H; y += h, row++) for (let x = -((row % 2) * w) / 2; x < W; x += w, k++) {
        if (!bump) { shades[k] = shades[k] ?? colours[Math.floor(rand() * colours.length)]; c.fillStyle = shades[k]; }
        else c.fillStyle = '#d0d0d0';
        c.fillRect(x + joint / 2, y + joint / 2, w - joint, h - joint);
        if (!bump) for (let s = 0; s < 6; s++) { c.fillStyle = `rgba(0,0,0,${rand() * 0.08})`; c.fillRect(x + rand() * w, y + rand() * h, 3 + rand() * 8, 2 + rand() * 4); }
      }
    };
    const map = tex(512, 506, (c, W, H) => draw(c, W, H, false), { repeat });
    const bump = tex(512, 506, (c, W, H) => draw(c, W, H, true), { data: true, repeat });
    return new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2.5, roughness: 0.92, normalMap: once('brickgrain', () => normalMap(256, (u, v) => noise(u, v, 5, 32), 4, [4, 4])), normalScale: new THREE.Vector2(0.4, 0.4) });
  });
}
const STOCK = ['#c9a86e', '#bf9a62', '#d2b47c', '#b58f5c', '#c8a070', '#a8865a'];
const RED = ['#8a3b2a', '#7a3324', '#9a4632', '#6e2e22', '#8e4030'];
const stock = (repeat) => bricks(STOCK, '#9d927e', { repeat, seed: 3 });
const redBrick = (repeat) => bricks(RED, '#5a4e44', { repeat, seed: 7 });

const grassMat = () => once('grass', () => new THREE.MeshPhysicalMaterial({
  map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.85 + (noise(u, v, 6, 16) - 0.5) * 0.35 + (noise(u * 3, v * 3, 3, 32) - 0.5) * 0.15; return [84 * k, 148 * k, 56 * k]; }), { repeat: [12, 12] }),
  roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 48), 5, [12, 12]), normalScale: new THREE.Vector2(0.9, 0.9), sheen: 0.4, sheenColor: new THREE.Color('#c8f0a0'),
}));
/** The ground in section: turf, dark topsoil, paler clay with flints, London clay. */
const strata = (scale = 1 / 3) => once(`strata|${scale}`, () => new THREE.MeshPhysicalMaterial({
  map: tex(1024, 512, (c, w, h) => pixels(c, w, h, (u, v) => {
    const n1 = noise(u * 4, v * 2, 4, 8);
    const d = v * 12 * scale;
    const col = d < 0.12 ? [70, 120, 44] : d < 1.1 ? [70, 50, 34] : d < 3.2 ? [132, 98, 62] : [96, 92, 84];
    const stone = noise(u * 14, v * 7, 3, 8) > 0.74 ? 1.35 : 1;
    const k = (0.85 + (n1 - 0.5) * 0.35) * stone;
    return col.map((x) => Math.min(255, x * k));
  })),
  roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 16), 6), normalScale: new THREE.Vector2(1, 1),
}));
const earth = () => once('earth', () => new THREE.MeshPhysicalMaterial({
  map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.8 + (noise(u, v, 5, 16) - 0.5) * 0.5; return [84 * k, 62 * k, 42 * k]; }), { repeat: [3, 3] }),
  roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 24), 7, [3, 3]), normalScale: new THREE.Vector2(1.2, 1.2),
}));
/** Murky water: brown-green, glossy, its ripples moving with `flow(t)`. */
export const murk = (colour = '#5b5232', opacity = 0.92) => once(`murk|${colour}|${opacity}`, () => {
  const n = normalMap(256, (u, v) => noise(u, v, 5, 8) + noise(u * 2, v * 2, 3, 16) * 0.4, 3, [4, 4]);
  return new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: n, normalScale: new THREE.Vector2(0.5, 0.5), transparent: opacity < 1, opacity });
});
export const clean = () => once('cleanwater', () => new THREE.MeshPhysicalMaterial({ color: '#7fc4e6', roughness: 0.03, transmission: 0, transparent: true, opacity: 0.72, clearcoat: 1, normalMap: normalMap(256, (u, v) => noise(u, v, 4, 8), 2, [3, 3]), normalScale: new THREE.Vector2(0.4, 0.4) }));
const porcelain = () => once('porcelain', () => new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, sheen: 0.2 }));
const iron = () => once('iron', () => new THREE.MeshPhysicalMaterial({ color: '#26282b', roughness: 0.5, metalness: 0.6, roughnessMap: roughMap(256, 0.5, 0.3, 8, [2, 2]), side: THREE.DoubleSide }));
const brass = () => metal('#c9a04a', 0.22);
const copper = () => metal('#c87a4a', 0.28);
const zinc = () => once('zinc', () => new THREE.MeshPhysicalMaterial({ color: '#a9adb1', metalness: 0.9, roughness: 0.38, roughnessMap: roughMap(256, 0.38, 0.35, 6, [2, 2]), side: THREE.DoubleSide }));
const slate = () => once('slate', () => new THREE.MeshPhysicalMaterial({ color: '#4d5560', roughness: 0.55, normalMap: normalMap(256, (u, v) => ((v * 14) % 1 < 0.12 ? -1 : 0) + ((u * 8 + Math.floor(v * 14) * 0.5) % 1 < 0.04 ? -0.6 : 0) + noise(u, v, 3, 16) * 0.2, 3, [3, 3]), normalScale: new THREE.Vector2(0.9, 0.9) }));
const sashWhite = () => paint('#f4f1ea', { rough: 0.35, coat: 0.5 });

/* --------------------------------------------------------------- pieces --- */

/** A sash window: frame, two sashes with glazing bars, a sill. `open(p)` slides the lower sash up by p. */
function sash(w, h, { glassTint = '#26394a' } = {}) {
  const g = new THREE.Group(), white = sashWhite();
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.1, h, 0.14), white, [sx * (w / 2 - 0.05), 0, 0]);
  add(g, new THREE.BoxGeometry(w, 0.1, 0.14), white, [0, h / 2 - 0.05, 0]);
  add(g, new THREE.BoxGeometry(w + 0.2, 0.08, 0.26), paint('#e8e2d6', { rough: 0.6 }), [0, -h / 2 - 0.02, 0.05]);
  const pane = (y, z) => {
    const s = new THREE.Group();
    add(s, new THREE.BoxGeometry(w - 0.2, h / 2 - 0.08, 0.02), glass(glassTint, 0.04), [0, 0, 0], false);
    add(s, new THREE.BoxGeometry(w - 0.16, 0.06, 0.06), white, [0, h / 4 - 0.07, 0]);
    add(s, new THREE.BoxGeometry(w - 0.16, 0.06, 0.06), white, [0, -h / 4 + 0.07, 0]);
    add(s, new THREE.BoxGeometry(0.04, h / 2 - 0.1, 0.05), white, [0, 0, 0]);
    s.position.set(0, y, z);
    g.add(s);
    return s;
  };
  pane(h / 4, -0.03);
  const lower = pane(-h / 4, 0.03);
  return Object.assign(g, { open(p) { lower.position.y = -h / 4 + p * (h / 2 - 0.1); } });
}

/** A two-storey London terrace house seen from the back: stock brick, sash windows, back door, chimney, slates. */
function terrace(seed, door = '#2c4a3a') {
  const g = new THREE.Group(), rand = rng(seed);
  add(g, new THREE.BoxGeometry(5, 7, 6), stock([2.5, 3.5]), [0, 3.5, -3]);
  const roof = add(g, new THREE.CylinderGeometry(3.6, 3.6, 5.02, 3), slate(), [0, 8.1, -3]);
  roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.55, 1, 0.95);
  add(g, new THREE.BoxGeometry(1.0, 1.8, 0.8), stock([0.6, 0.8]), [2.2, 9.6, -3]);
  for (let k = 0; k < 3; k++) add(g, new THREE.CylinderGeometry(0.1, 0.13, 0.45, 12), paint('#b0563a', { rough: 0.8 }), [1.9 + k * 0.3, 10.7, -3]);
  const windows = [];
  for (const [x, y] of [[-1.2, 4.9], [1.3, 4.9], [1.3, 1.9]]) { const w = sash(1.05, 1.7); w.position.set(x, y, 0.06); g.add(w); windows.push(w); }
  add(g, new THREE.BoxGeometry(1.0, 2.1, 0.08), paint(door, { rough: 0.3, coat: 0.6 }), [-1.2, 1.05, 0.04]);
  add(g, new THREE.SphereGeometry(0.05, 10, 8), brass(), [-0.85, 1.05, 0.12], false);
  add(g, new THREE.BoxGeometry(1.2, 0.12, 0.3), paint('#e8e2d6', { rough: 0.6 }), [-1.2, 2.15, 0.12]);
  // A drainpipe and gutter, as every terrace has.
  add(g, new THREE.CylinderGeometry(0.05, 0.05, 6.8, 10), paint('#202224', { rough: 0.4 }), [2.35, 3.4, 0.1]);
  add(g, new THREE.BoxGeometry(5.1, 0.12, 0.16), paint('#202224', { rough: 0.4 }), [0, 6.95, 0.1]);
  return Object.assign(g, { windows, rand });
}

/** A tree in leaf: a trunk that forks, branches, and soft clusters of leaves. */
function tree(g, x, z, s, rand, leafColours = ['#3f7a33', '#4f8f3f', '#5a9a44', '#2f6a2b', '#6aa84f']) {
  const bark = once('bark', () => new THREE.MeshPhysicalMaterial({ color: '#5a4636', roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u * 8, v * 0.5, 4, 8), 6, [2, 2]), normalScale: new THREE.Vector2(1.2, 1.2) }));
  add(g, new THREE.CylinderGeometry(0.18 * s, 0.32 * s, 3.4 * s, 14), bark, [x, 1.7 * s, z]);
  const items = [];
  for (let b = 0; b < 5; b++) {
    const a = b * 1.3 + rand(), len = (1.6 + rand() * 0.8) * s;
    const br = add(g, new THREE.CylinderGeometry(0.05 * s, 0.12 * s, len, 8), bark, [x + Math.cos(a) * 0.45 * s, (3.2 + b * 0.25) * s, z + Math.sin(a) * 0.45 * s]);
    br.rotation.set(Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8);
    const tip = [x + Math.cos(a) * 1.2 * s, (3.7 + b * 0.25) * s, z + Math.sin(a) * 1.2 * s];
    for (let k = 0; k < 26; k++) {
      const u = rand() * TAU, e = rand() * 1.4 - 0.4, r = (0.4 + rand() * 0.9) * s;
      items.push({ at: [tip[0] + Math.cos(u) * Math.cos(e) * r, tip[1] + Math.sin(e) * r * 0.8 + 0.5 * s, tip[2] + Math.sin(u) * Math.cos(e) * r], size: (0.28 + rand() * 0.3) * s, turn: [rand() * 6, rand() * 6, rand() * 6], colour: leafColours[Math.floor(rand() * leafColours.length)] });
    }
  }
  return items;
}
const leafMat = () => once('leaves', () => new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#e0ffb8'), normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32) + noise(u * 3, v * 3, 3, 16) * 0.5, 9, [2, 2]), normalScale: new THREE.Vector2(1.4, 1.4) }));
const leafGeo = () => once('leafgeo', () => new THREE.IcosahedronGeometry(1, 1));

/** A galvanised bucket with a wire handle; `water` true to fill it. */
export function bucket(water = true) {
  const g = new THREE.Group();
  add(g, turned([[0, 0.005], [0.15, 0.005], [0.15, 0.0], [0.155, 0.01], [0.19, 0.3], [0.2, 0.31], [0.195, 0.31], [0.185, 0.3], [0.145, 0.02], [0, 0.02]], 40), zinc());
  for (const y of [0.09, 0.2]) add(g, new THREE.TorusGeometry(0.155 + y * 0.12, 0.006, 6, 40).rotateX(Math.PI / 2), zinc(), [0, y, 0], false);
  const handle = add(g, new THREE.TorusGeometry(0.2, 0.006, 6, 32, Math.PI), metal('#8a8d91', 0.3), [0, 0.3, 0], false);
  handle.rotation.y = Math.PI / 2;
  const w = add(g, new THREE.CircleGeometry(0.18, 32).rotateX(-Math.PI / 2), clean(), [0, 0.25, 0], false);
  w.visible = water;
  return Object.assign(g, { water: w });
}

/** Wisps of smell: green, soft, curling; `drift(t, emitters)` moves them; each emitter is a function s -> point. */
export function wisps(n = 90, colour = '#9fd65a') {
  const map = once('wisp', () => tex(128, 128, (c, w) => {
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * TAU, x = w / 2 + Math.cos(a) * w * 0.18, y = w / 2 + Math.sin(a) * w * 0.18;
      const r = c.createRadialGradient(x, y, 0, x, y, w * 0.3);
      r.addColorStop(0, 'rgba(255,255,255,0.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = r; c.fillRect(0, 0, w, w);
    }
  }));
  const g = new THREE.Group(), rand = rng(77);
  const items = Array.from({ length: n }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: colour, transparent: true, opacity: 0, depthWrite: false }));
    g.add(s);
    return { s, ph: rand(), side: rand() * 2 - 1, spin: rand() * 6, k: rand() };
  });
  return Object.assign(g, {
    /** paths: [{ at(s) -> Vector3, size, life, count, stop?(s) }]; amount 0..1 scales them in. */
    drift(t, paths, amount = 1) {
      let i = 0;
      items.forEach((it) => { it.s.visible = false; });
      for (const p of paths) {
        for (let k = 0; k < p.count && i < items.length; k++, i++) {
          const it = items[i];
          const s = (t / p.life + it.ph) % 1;
          const at = p.at(s, it);
          it.s.visible = true;
          it.s.position.copy(at);
          const life = Math.sin(Math.PI * s);
          it.s.material.opacity = life * 0.55 * amount * (p.fade ? p.fade(s, it) : 1);
          it.s.material.rotation = it.spin + t * 0.6 * (it.side > 0 ? 1 : -1);
          it.s.scale.setScalar(p.size * (0.6 + 0.8 * s));
        }
      }
    },
  });
}

/** Rain: falling streaks round a point. */
export function buildRain() {
  const n = 2000, geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 6), rand = rng(5);
  const seeds = Array.from({ length: n }, () => [rand() * 24 - 12, rand() * 14, rand() * 24 - 12]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#d6dee6', transparent: true, opacity: 0.5, depthWrite: false }));
  return Object.assign(lines, {
    fall(t, [cx, cz]) {
      seeds.forEach(([x, y0, z], i) => { const y = 14 - ((y0 + t * 13) % 14); pos.set([cx + x, y, cz + z, cx + x + 0.06, y + 0.45, cz + z], i * 6); });
      geo.attributes.position.needsUpdate = true;
    },
  });
}

/* --------------------------------------------------------------- garden --- */

/**
 * The back garden. `dig(p)` takes the hole down (p 0..1 to the first hole, 1..2 to the deep pit), `flood(p)`
 * fills the hole with rainwater, `shed(p)` drops the privy in (with a bounce), `wilt(p)` droops the tulips and
 * the neighbours' window shuts with `slam(p)`.
 */
export function buildGarden() {
  const g = new THREE.Group(), rand = rng(1596);
  g.position.copy(GARDEN);
  const FRONTZ = 4, PIT = { x0: -0.5, x1: 0.5, z0: 2.7 };
  const block = (x0, x1, z0, z1, y0 = -4, y1 = 0) => add(g, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [strata(), strata(), grassMat(), earth(), strata(), strata()], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  block(-12, PIT.x0, -30, FRONTZ);
  block(PIT.x1, 12, -30, FRONTZ);
  block(PIT.x0, PIT.x1, -30, PIT.z0);
  // The column of earth under the hole, which sinks as it is dug.
  const column = add(g, new THREE.BoxGeometry(PIT.x1 - PIT.x0, 1, FRONTZ - PIT.z0), earth(), [0, -2, (PIT.z0 + FRONTZ) / 2]);
  const water = add(g, new THREE.BoxGeometry(PIT.x1 - PIT.x0 - 0.01, 1, FRONTZ - PIT.z0 - 0.01), murk('#9a7448', 0.95), [0, 0, (PIT.z0 + FRONTZ) / 2], false);
  const depthAt = (p) => (p <= 1 ? 0.9 * p : 0.9 + 1.4 * (p - 1));
  let depth = 0;
  // The dug earth heaped beside it, a spade in it.
  const heap = add(g, new THREE.SphereGeometry(0.45, 28, 14, 0, TAU, 0, Math.PI / 2), earth(), [1.35, 0, 3.0]);
  heap.scale.set(1, 0.01, 0.8);
  const spade = new THREE.Group();
  add(spade, new THREE.CylinderGeometry(0.02, 0.022, 0.9, 10), wood('#a07a50', { coat: 0.2 }), [0, 0.6, 0]);
  add(spade, new THREE.BoxGeometry(0.16, 0.05, 0.03), wood('#a07a50', { coat: 0.2 }), [0, 1.05, 0]);
  add(spade, new THREE.BoxGeometry(0.2, 0.26, 0.012), metal('#8a8d91', 0.45), [0, 0.06, 0]);
  spade.position.set(1.4, 0.1, 3.0);
  spade.rotation.z = -0.25;
  g.add(spade);
  // Our garden's walls (yellow stock brick, coped), with the neighbours' gardens over them.
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.23, 1.5, 11), stock([3, 0.6]), [sx * 3.2, 0.75, -1.5]);
    add(g, new THREE.BoxGeometry(0.3, 0.08, 11), paint('#b8ad98', { rough: 0.8 }), [sx * 3.2, 1.54, -1.5]);
  }
  // The terrace's backs.
  const houses = [-10, -5, 0, 5, 10].map((x, k) => { const h = terrace(100 + k, ['#2c4a3a', '#7a2a2a', '#2a3a5a', '#3a3a3a', '#5a3a2a'][k]); h.position.set(x, 0, -7); g.add(h); return h; });
  // A washing line next door, with washing.
  const pole = (x, z) => add(g, new THREE.CylinderGeometry(0.035, 0.04, 2.2, 8), wood('#8a6a48', { coat: 0 }), [x, 1.1, z]);
  pole(4.2, 0); pole(8.6, -3);
  const line = new THREE.LineCurve3(new THREE.Vector3(4.2, 2.1, 0), new THREE.Vector3(8.6, 2.1, -3));
  add(g, new THREE.TubeGeometry(line, 8, 0.006, 4), new THREE.MeshPhysicalMaterial({ color: '#dddddd' }), [0, 0, 0], false);
  const washing = ['#f4f4f0', '#e8b8c8', '#a8c8e8', '#f4f4f0', '#e8d898'].map((c, k) => {
    const p = line.getPoint(0.12 + k * 0.18);
    const cloth = add(g, new THREE.PlaneGeometry(0.55, 0.7, 6, 6), new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.9, sheen: 0.6, side: THREE.DoubleSide }), [p.x, p.y - 0.36, p.z]);
    cloth.rotation.y = Math.atan2(4.4, 3) - Math.PI / 2 + 0.02;
    return cloth;
  });
  // Tulips along our wall.
  const tulips = [];
  const petal = new THREE.SphereGeometry(0.045, 14, 10, 0, TAU, 0, Math.PI * 0.62);
  const stemMat = new THREE.MeshPhysicalMaterial({ color: '#4c8a36', roughness: 0.6 });
  for (let k = 0; k < 14; k++) {
    const t = new THREE.Group();
    add(t, new THREE.CylinderGeometry(0.008, 0.01, 0.42, 6), stemMat, [0, 0.21, 0], false);
    const head = add(t, petal, new THREE.MeshPhysicalMaterial({ color: ['#e0283a', '#f2c21a', '#ef6a9a', '#ff7a1a'][k % 4], roughness: 0.4, sheen: 0.5, side: THREE.DoubleSide }), [0, 0.45, 0], false);
    head.rotation.x = Math.PI;
    head.scale.set(1, 1.5, 1);
    add(t, new THREE.PlaneGeometry(0.05, 0.22).translate(0, 0.11, 0), new THREE.MeshPhysicalMaterial({ color: '#4c8a36', side: THREE.DoubleSide }), [0.01, 0.0, 0], false).rotation.set(0, rand() * 3, 0.3);
    t.position.set(-2.9 + (k % 2) * 0.18, 0, 3.4 - k * 0.42);
    t.userData.lean = rand() * 0.2;
    g.add(t);
    tulips.push(t);
  }
  // A flagstone path, a lawn edge, a pear tree in the corner, a bench.
  const flags = [];
  for (let k = 0; k < 8; k++) flags.push({ at: [-1.6, 0.012, 2.2 - k * 0.75], size: [0.6, 0.025, 0.62], turn: [0, rand() * 0.1, 0], colour: ['#a8a296', '#9a948a', '#b4aea0', '#8e887e'][k % 4] });
  scatter(g, new RoundedBoxGeometry(1, 1, 1, 2, 0.15), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85, normalMap: normalMap(128, (u, v) => noise(u, v, 4, 16), 4), normalScale: new THREE.Vector2(1, 1) }), flags);
  const leaves = tree(g, 2.3, -3.5, 1.1, rand).concat(tree(g, -7.5, -2, 1.3, rand), tree(g, 8, -1, 1.2, rand));
  scatter(g, leafGeo(), leafMat(), leaves);
  const bench = new THREE.Group();
  for (let k = 0; k < 3; k++) add(bench, new THREE.BoxGeometry(1.2, 0.03, 0.09), wood('#7a5a3a', { coat: 0.3 }), [0, 0.45, -0.12 + k * 0.11]);
  for (let k = 0; k < 2; k++) add(bench, new THREE.BoxGeometry(1.2, 0.09, 0.03), wood('#7a5a3a', { coat: 0.3 }), [0, 0.62 + k * 0.13, -0.2]);
  for (const sx of [-1, 1]) add(bench, new THREE.BoxGeometry(0.05, 0.45, 0.4), metal('#2a2c2e', 0.5), [sx * 0.52, 0.22, -0.05]);
  bench.position.set(1.7, 0, -3.6);
  g.add(bench);

  // The privy: a plank shed with a heart in its door, a felt roof, a bench seat inside.
  const shed = new THREE.Group();
  // Weathered boards, upright, each its own shade, the grain running up them.
  const boardsMap = tex(512, 512, (c, w, h) => {
    for (let k = 0; k < 6; k++) {
      const x0 = (k * w) / 6, shade = 0.85 + rand() * 0.25;
      for (let x = 0; x < w / 6; x++) for (let y = 0; y < h; y += 2) {
        const gr = noise(((x0 + x) / w) * 6, y / h * 0.3 + k, 3, 8);
        const k2 = shade * (0.8 + Math.sin((x0 + x) * 0.9 + gr * 8) * 0.06 + gr * 0.2);
        c.fillStyle = `rgb(${158 * k2},${118 * k2},${78 * k2})`; c.fillRect(x0 + x, y, 1, 2);
      }
      c.fillStyle = '#2a1e14'; c.fillRect(x0, 0, 3, h);
    }
  }, { repeat: [1, 1] });
  const boards = new THREE.MeshPhysicalMaterial({ map: boardsMap, roughness: 0.85, normalMap: once('plankn', () => normalMap(256, (u, v) => ((u * 6) % 1 < 0.02 ? -1 : 0) + noise(u * 6, v * 0.3, 3, 8) * 0.3, 4, [1, 1])), normalScale: new THREE.Vector2(1, 1) });
  add(shed, new THREE.BoxGeometry(1.4, 2.1, 0.06), boards, [0, 1.05, -0.65]);
  for (const sx of [-1, 1]) add(shed, new THREE.BoxGeometry(0.06, 2.1, 1.3), boards, [sx * 0.67, 1.05, 0]);
  const heart = new THREE.Shape();
  heart.moveTo(0, 0); heart.bezierCurveTo(0.6, 0.6, 0.0, 1.2, 0, 0.7); heart.bezierCurveTo(0, 1.2, -0.6, 0.6, 0, 0);
  const doorShape = new THREE.Shape([new THREE.Vector2(-0.6, 0), new THREE.Vector2(0.6, 0), new THREE.Vector2(0.6, 1.95), new THREE.Vector2(-0.6, 1.95)]);
  const hole = new THREE.Path(heart.getPoints(24).map((p) => new THREE.Vector2(p.x * 0.18, 1.45 + p.y * 0.18)).reverse());
  doorShape.holes.push(hole);
  const door = add(shed, new THREE.ExtrudeGeometry(doorShape, { depth: 0.05, bevelEnabled: false }), boards, [0, 0.05, 0.6]);
  add(shed, new THREE.BoxGeometry(1.0, 0.1, 0.03), wood('#6a4a30', { coat: 0 }), [0, 0.45, 0.67]);
  add(shed, new THREE.BoxGeometry(1.0, 0.1, 0.03), wood('#6a4a30', { coat: 0 }), [0, 1.2, 0.67]);
  add(shed, new THREE.SphereGeometry(0.03, 8, 6), metal('#2a2a2a', 0.4), [0.45, 1.0, 0.68], false);
  const roofMat = new THREE.MeshPhysicalMaterial({ color: '#2c2e30', roughness: 0.8, normalMap: normalMap(256, (u, v) => noise(u, v, 4, 32), 3, [2, 2]), normalScale: new THREE.Vector2(0.8, 0.8) });
  const roofP = add(shed, new THREE.BoxGeometry(1.6, 0.06, 1.6), roofMat, [0, 2.2, 0.05]);
  roofP.rotation.x = 0.18;
  add(shed, new THREE.BoxGeometry(1.3, 0.06, 0.5), wood('#7a5a3a', { coat: 0.2 }), [0, 0.45, -0.38]);
  add(shed, new THREE.BoxGeometry(1.3, 0.45, 0.04), boards, [0, 0.22, -0.14]);
  shed.position.set(0, 0, 3.25);
  g.add(shed);
  // The flies round it.
  const flies = scatter(g, new THREE.SphereGeometry(0.018, 6, 4), new THREE.MeshBasicMaterial({ color: '#111111' }), Array.from({ length: 12 }, () => ({ at: [0, -50, 0] })), false);
  const m4 = new THREE.Matrix4();

  return Object.assign(g, {
    houses, tulips, shed, door, washing, flies,
    dig(p) {
      depth = depthAt(p);
      column.scale.y = 4 - depth; column.position.y = -4 + (4 - depth) / 2;
      heap.scale.y = Math.min(1, p) * 0.5 + Math.max(0, p - 1) * 0.4 + 0.01;
      heap.visible = p > 0.02;
    },
    flood(p) {
      const h = depth * 0.92 * p;
      water.visible = p > 0.01;
      water.scale.y = Math.max(0.001, h); water.position.y = -depth + h / 2;
    },
    shed(p, landed) { shed.visible = p > 0; shed.position.y = (1 - p) * 4 + (landed ? 0 : 0); },
    wilt(p) { tulips.forEach((t, k) => { t.rotation.z = p * (1.0 + t.userData.lean) * (k % 2 ? 1 : -1) * 0.9; t.rotation.x = p * 0.4; }); },
    slam(p) { houses[2].windows[2].open(1 - p); houses[3].windows[0].open(1 - p); houses[1].windows[1].open(1 - p); },
    flap(t) { washing.forEach((w, k) => { const pos = w.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), x = pos.getX(i); pos.setZ(i, Math.sin(t * 5 + x * 6 + k) * 0.05 * (0.35 - y)); } pos.needsUpdate = true; }); },
    buzz(t, on) {
      for (let k = 0; k < 12; k++) {
        const a = t * (3 + k * 0.4) + k, r = 0.35 + (k % 3) * 0.15;
        m4.makeTranslation(on ? Math.cos(a) * r : 0, on ? 1.6 + Math.sin(a * 1.7) * 0.4 + (k % 4) * 0.2 : -50, on ? 3.9 + Math.sin(a) * r * 0.6 : 0);
        flies.setMatrixAt(k, m4);
      }
      flies.instanceMatrix.needsUpdate = true;
    },
  });
}

/* ---------------------------------------------------------------- house --- */

/** The pipe's path from the pan down through the cellar: straight-ish, or (s = 1) bent into an S-trap. */
const STRAIGHT = [[0.6, 0.1], [0.6, -0.5], [0.62, -0.85], [0.7, -1.15], [0.85, -1.35], [1.0, -1.55], [1.14, -1.75], [1.24, -1.95], [1.3, -2.25], [1.3, -2.7], [1.3, CELLAR - 0.1]];
const STRAP = [[0.6, 0.1], [0.6, -0.5], [0.62, -0.95], [0.72, -1.3], [0.9, -1.42], [1.06, -1.28], [1.1, -1.02], [1.2, -0.92], [1.3, -1.1], [1.3, -1.6], [1.3, CELLAR - 0.1]];
/** The water seal's height in the trap (the lip of its rising side). */
export const SEAL_Y = -1.04;

export function pipePath(s) {
  return new THREE.CatmullRomCurve3(STRAIGHT.map(([x, y], i) => new THREE.Vector3(x + (STRAP[i][0] - x) * s, y + (STRAP[i][1] - y) * s, PIPE_Z)), false, 'centripetal');
}

/** Points on the trap's bend that lie under the seal: the water held in it. */
function sealPoints(curve) {
  const out = [];
  for (let k = 0; k <= 120; k++) { const s = 0.28 + (k / 120) * 0.32; const p = curve.getPoint(s); if (p.y < SEAL_Y) out.push(p); }
  return out;
}

/**
 * The bathroom, the cellar under it and the earth under that, with the sewer. Its parts:
 * `stage(n)` sets what the bathroom has (0 a wooden seat over a hole, 1 a pan and a high cistern);
 * `bend(s)` morphs the pipe (0 plain, 1 an S-trap), `seal(p)` fills the trap; `cistern.level(p)` sets the
 * water in the cistern and its ball, valve and inlet with it; `pull(p)` pulls the chain.
 */
export function buildHouse(clipping) {
  const g = new THREE.Group(), rand = rng(1775);
  g.position.copy(HOUSE);
  const W0 = -2.6, W1 = 2.6, Z0 = -2.3;
  // The bathroom: chequered floor, white tiles to the dado, green wallpaper above, a window on the left.
  const checker = once('checker', () => new THREE.MeshPhysicalMaterial({
    map: tex(512, 512, (c, w) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#1c1c1e' : '#c9c5bb'; c.fillRect(x * 64, y * 64, 64, 64); c.strokeStyle = '#8a8680'; c.lineWidth = 3; c.strokeRect(x * 64, y * 64, 64, 64); } }, { repeat: [3.2, 2.4] }),
    roughness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.25, normalMap: normalMap(256, (u, v) => ((u * 8) % 1 < 0.025 || (v * 8) % 1 < 0.025 ? -1 : 0), 3, [3.2, 2.4]), normalScale: new THREE.Vector2(0.5, 0.5),
  }));
  const tiles = once('tiles', () => new THREE.MeshPhysicalMaterial({
    map: tex(512, 512, (c, w) => { c.fillStyle = '#c9c6be'; c.fillRect(0, 0, w, w); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { const ox = (y % 2) * 32; c.fillStyle = `hsl(45, 18%, ${80 + Math.random() * 5}%)`; c.fillRect(x * 64 + ox + 2, y * 32 + 2, 60, 28); } }, { repeat: [3, 1.6] }),
    roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: normalMap(512, (u, v) => { const y = v * 16, x = u * 8 + (Math.floor(y) % 2) * 0.5; return (x % 1 < 0.04 || y % 1 < 0.08) ? -1 : 0; }, 4, [3, 1.6]), normalScale: new THREE.Vector2(0.6, 0.6),
  }));
  const paper = once('wallpaper', () => new THREE.MeshPhysicalMaterial({
    map: tex(512, 512, (c, w) => {
      c.fillStyle = '#2f5a48'; c.fillRect(0, 0, w, w);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
        const cx = x * 128 + (y % 2) * 64 + 32, cy = y * 128 + 64;
        c.strokeStyle = '#a89a6a'; c.lineWidth = 4; c.beginPath();
        c.moveTo(cx, cy + 40); c.bezierCurveTo(cx - 40, cy + 10, cx - 30, cy - 40, cx, cy - 46); c.bezierCurveTo(cx + 30, cy - 40, cx + 40, cy + 10, cx, cy + 40); c.stroke();
        c.fillStyle = '#9a8a5a'; c.beginPath(); c.ellipse(cx, cy - 4, 6, 12, 0, 0, TAU); c.fill();
        c.fillStyle = '#4f8a6a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * 22, cy + 18, 7, 14, s * 0.7, 0, TAU); c.fill(); }
      }
    }, { repeat: [7, 3] }),
    roughness: 0.75, sheen: 0.4, sheenColor: new THREE.Color('#e8d8a0'),
  }));
  add(g, new THREE.BoxGeometry(W1 - W0, 0.06, FACE - Z0), [wood('#6a4a2a', { coat: 0 }), wood('#6a4a2a', { coat: 0 }), checker, checker, wood('#6a4a2a', { coat: 0 }), checker], [0, -0.03, (FACE + Z0) / 2]);
  add(g, new THREE.BoxGeometry(W1 - W0, 0.3, FACE - Z0), [wood('#6a4a2a', { coat: 0 }), wood('#6a4a2a', { coat: 0 }), wood('#6a4a2a', { coat: 0 }), wood('#4a3220', { coat: 0, repeat: [4, 2] }), wood('#5a3e26', { repeat: [4, 1], coat: 0 }), wood('#6a4a2a', { coat: 0 })], [0, -0.21, (FACE + Z0) / 2]);
  // The back wall: tiles to the dado rail, paper above.
  add(g, new THREE.BoxGeometry(W1 - W0, 1.25, 0.25), tiles, [0, 0.625, Z0 + 0.125]);
  add(g, new THREE.BoxGeometry(W1 - W0, 2.0, 0.25), paper, [0, 2.25, Z0 + 0.125]);
  add(g, new THREE.BoxGeometry(W1 - W0, 0.07, 0.05), wood('#5a3a22', { coat: 0.6 }), [0, 1.27, Z0 + 0.27]);
  add(g, new THREE.BoxGeometry(W1 - W0, 0.16, 0.03), wood('#5a3a22', { coat: 0.6 }), [0, 0.08, Z0 + 0.26]);
  // The left wall, round its window.
  const left = (y0, y1, z0, z1, mat) => add(g, new THREE.BoxGeometry(0.25, y1 - y0, z1 - z0), mat, [W0 + 0.125, (y0 + y1) / 2, (z0 + z1) / 2]);
  left(0, 1.25, Z0, FACE, tiles); left(1.25, 1.35, Z0, FACE, paper); left(2.85, 3.25, Z0, FACE, paper);
  left(1.35, 2.85, Z0, -1.4, paper); left(1.35, 2.85, 0.1, FACE, paper);
  add(g, new THREE.BoxGeometry(0.05, 0.07, FACE - Z0), wood('#5a3a22', { coat: 0.6 }), [W0 + 0.27, 1.27, (FACE + Z0) / 2]);
  const win = sash(1.5, 1.5, { glassTint: '#9ec4dc' });
  win.rotation.y = Math.PI / 2; win.position.set(W0 + 0.12, 2.1, -0.65);
  g.add(win);
  win.open(0.25);
  // A fern on the sill, a basin on its pedestal with brass taps, a mirror, a towel rail, a picture.
  const pot = add(g, turned([[0, 0], [0.09, 0], [0.12, 0.16], [0.13, 0.17], [0, 0.17]], 24), paint('#b0563a', { rough: 0.8 }), [W0 + 0.36, 1.37, -0.4]);
  const frond = [];
  for (let k = 0; k < 22; k++) { const a = (k / 22) * TAU; frond.push({ at: [W0 + 0.36 + Math.cos(a) * 0.12, 1.62 + rand() * 0.06, -0.4 + Math.sin(a) * 0.12], size: [0.05, 0.02, 0.22], turn: [0.9, a + Math.PI / 2, 0], colour: ['#3f8a3a', '#5aa04a', '#2f7030'][k % 3] }); }
  scatter(g, new THREE.SphereGeometry(1, 10, 6), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.6, sheen: 0.5 }), frond, false);
  const basin = new THREE.Group();
  add(basin, turned([[0, 0], [0.13, 0], [0.09, 0.08], [0.07, 0.6], [0.12, 0.72], [0, 0.72]], 32), porcelain(), [0, 0, 0]);
  add(basin, new RoundedBoxGeometry(0.62, 0.16, 0.44, 4, 0.06), porcelain(), [0, 0.8, 0.02]);
  add(basin, new THREE.CylinderGeometry(0.2, 0.13, 0.04, 32), new THREE.MeshPhysicalMaterial({ color: '#e8eef2', roughness: 0.1, clearcoat: 1 }), [0, 0.87, 0.04], false).scale.set(1, 1, 0.7);
  for (const sx of [-1, 1]) { add(basin, new THREE.CylinderGeometry(0.018, 0.018, 0.12, 12), brass(), [sx * 0.2, 0.94, -0.12]); add(basin, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 4), brass(), [sx * 0.2, 1.01, -0.12]); add(basin, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 8).rotateX(Math.PI / 2), brass(), [sx * 0.2, 0.98, -0.07]); }
  basin.position.set(-1.45, 0, Z0 + 0.5);
  g.add(basin);
  const mirror = new THREE.Group();
  add(mirror, new THREE.BoxGeometry(0.6, 0.8, 0.04), wood('#5a3a22', { coat: 0.7 }), [0, 0, 0]);
  add(mirror, new THREE.BoxGeometry(0.5, 0.7, 0.01), new THREE.MeshPhysicalMaterial({ color: '#dfe8ec', metalness: 1, roughness: 0.02 }), [0, 0, 0.025], false);
  mirror.position.set(-1.45, 1.85, Z0 + 0.28);
  g.add(mirror);
  const rail = new THREE.Group();
  add(rail, new THREE.CylinderGeometry(0.012, 0.012, 0.7, 10).rotateZ(Math.PI / 2), brass(), [0, 0, 0]);
  for (const sx of [-1, 1]) add(rail, new THREE.CylinderGeometry(0.01, 0.01, 0.1, 8).rotateX(Math.PI / 2), brass(), [sx * 0.33, 0, -0.05]);
  const towel = add(rail, new THREE.BoxGeometry(0.42, 0.55, 0.03), new THREE.MeshPhysicalMaterial({ map: tex(128, 128, (c, w) => { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, w, w); c.fillStyle = '#b8323a'; c.fillRect(0, 96, w, 10); c.fillRect(0, 110, w, 4); }), roughness: 0.95, sheen: 1, sheenColor: new THREE.Color('#ffffff') }), [0, -0.26, 0.01]);
  towel.castShadow = true;
  rail.position.set(1.95, 1.45, Z0 + 0.32);
  g.add(rail);
  const picture = new THREE.Group();
  add(picture, new THREE.BoxGeometry(0.42, 0.34, 0.03), wood('#c9a04a', { coat: 0.8 }), [0, 0, 0]);
  add(picture, new THREE.PlaneGeometry(0.34, 0.26), new THREE.MeshPhysicalMaterial({ map: tex(256, 196, (c, w, h) => { const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#9cc8e8'); sky.addColorStop(1, '#f2e6c8'); c.fillStyle = sky; c.fillRect(0, 0, w, h); c.fillStyle = '#3a6a8a'; c.fillRect(0, h * 0.62, w, h); c.fillStyle = '#7a5a3a'; c.beginPath(); c.moveTo(w * 0.3, h * 0.62); c.lineTo(w * 0.7, h * 0.62); c.lineTo(w * 0.62, h * 0.72); c.lineTo(w * 0.38, h * 0.72); c.fill(); c.fillStyle = '#f4efe2'; c.beginPath(); c.moveTo(w * 0.5, h * 0.2); c.lineTo(w * 0.5, h * 0.6); c.lineTo(w * 0.68, h * 0.58); c.fill(); }), roughness: 0.6 }), [0, 0, 0.017], false);
  picture.position.set(2.0, 2.25, Z0 + 0.27);
  g.add(picture);

  // Stage 0: a wooden box seat with a hole in its top, over the pipe.
  const box = new THREE.Group();
  const top = new THREE.Shape([new THREE.Vector2(-0.5, -0.32), new THREE.Vector2(0.5, -0.32), new THREE.Vector2(0.5, 0.32), new THREE.Vector2(-0.5, 0.32)]);
  top.holes.push(new THREE.Path(new THREE.EllipseCurve(0, 0.03, 0.13, 0.16).getPoints(32).reverse()));
  add(box, new THREE.ExtrudeGeometry(top, { depth: 0.04, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 }).rotateX(-Math.PI / 2), wood('#9a6a3a', { coat: 0.5, repeat: [2, 1] }), [0, 0.42, 0]);
  add(box, new THREE.BoxGeometry(1.0, 0.42, 0.04), wood('#8a5a32', { coat: 0.4, repeat: [2, 1] }), [0, 0.21, 0.3]);
  for (const sx of [-1, 1]) add(box, new THREE.BoxGeometry(0.04, 0.42, 0.64), wood('#8a5a32', { coat: 0.4 }), [sx * 0.48, 0.21, 0]);
  box.position.set(0.6, 0, -1.83);
  g.add(box);

  // Stage 1: the pan, its mahogany seat and lid, the high cistern on brackets, the flush pipe, the chain.
  const pan = new THREE.Group();
  add(pan, turned([[0, 0], [0.16, 0], [0.15, 0.04], [0.12, 0.12], [0.11, 0.2], [0.14, 0.3], [0.2, 0.37], [0.22, 0.4], [0.215, 0.41], [0.19, 0.39], [0.13, 0.3], [0.08, 0.2], [0.05, 0.16]], 48), porcelain(), [0, 0, 0]).scale.set(1, 1, 1.22);
  const panWater = add(pan, new THREE.CircleGeometry(0.09, 32).rotateX(-Math.PI / 2), clean(), [0, 0.24, 0.02], false);
  panWater.scale.set(1, 1, 1.3);
  const seat = add(pan, new THREE.TorusGeometry(0.17, 0.035, 12, 48).rotateX(Math.PI / 2), wood('#5a2a18', { coat: 0.9 }), [0, 0.43, 0.0]);
  seat.scale.set(1, 0.6, 1.25);
  const lid = add(pan, new THREE.CylinderGeometry(0.21, 0.21, 0.025, 40), wood('#5a2a18', { coat: 0.9 }), [0, 0.68, -0.27]);
  lid.rotation.x = -1.45; lid.scale.set(1, 1, 1.25);
  pan.position.set(0.6, 0, -1.6);
  g.add(pan);
  const cistern = new THREE.Group();
  const CW = 0.6, CH = 0.36, CD = 0.26;
  const shell = once('cisternshell', () => new THREE.MeshPhysicalMaterial({ color: '#2c3a34', roughness: 0.45, metalness: 0.5, clearcoat: 0.4, side: THREE.DoubleSide }));
  add(cistern, new THREE.BoxGeometry(CW, 0.03, CD), shell, [0, -CH / 2, 0]);
  add(cistern, new THREE.BoxGeometry(CW, CH, 0.03), shell, [0, 0, -CD / 2]);
  for (const sx of [-1, 1]) add(cistern, new THREE.BoxGeometry(0.03, CH, CD), shell, [sx * CW / 2, 0, 0]);
  const front = add(cistern, new THREE.BoxGeometry(CW, CH, 0.03), shell, [0, 0, CD / 2]);
  const frontLid = add(cistern, new THREE.BoxGeometry(CW + 0.06, 0.04, CD + 0.06), shell, [0, CH / 2 + 0.02, 0]);
  // Raised lettering on the front, as on cast-iron cisterns: our own name.
  const name = decal('SILLY TRUE STORIES', CW * 0.86, 0.08, { colour: '#c9a04a', font: '800 120px Georgia, serif' });
  name.position.set(0, 0.02, CD / 2 + 0.017);
  cistern.add(name);
  for (const sx of [-1, 1]) { const b = add(cistern, new THREE.BoxGeometry(0.04, 0.3, 0.3), shell, [sx * 0.24, -CH / 2 - 0.1, -0.02]); b.rotation.x = 0.6; }
  // Inside: the water, the ball on its arm, the valve on the inlet, and the inlet pipe coming down to it.
  const tank = add(cistern, new THREE.BoxGeometry(CW - 0.04, 1, CD - 0.04), clean(), [0, 0, 0], false);
  const VALVE = new THREE.Vector3(-CW / 2 + 0.07, CH / 2 - 0.08, 0);
  add(cistern, new THREE.CylinderGeometry(0.025, 0.025, 0.08, 14).rotateZ(Math.PI / 2), brass(), [VALVE.x, VALVE.y, 0]);
  add(cistern, new THREE.CylinderGeometry(0.014, 0.014, 0.9, 10), copper(), [VALVE.x - 0.08, VALVE.y + 0.45, -0.02]);
  add(cistern, new THREE.CylinderGeometry(0.014, 0.014, 0.08, 10).rotateZ(Math.PI / 2), copper(), [VALVE.x - 0.05, VALVE.y, -0.02]);
  const arm = new THREE.Group();
  add(arm, new THREE.CylinderGeometry(0.006, 0.006, 0.36, 8).rotateZ(Math.PI / 2).translate(0.18, 0, 0), brass(), [0, 0, 0], false);
  const ball = add(arm, new THREE.SphereGeometry(0.06, 28, 18), copper(), [0.38, 0, 0]);
  arm.position.copy(VALVE);
  cistern.add(arm);
  const inflow = add(cistern, new THREE.CylinderGeometry(0.008, 0.012, 1, 10), clean(), [VALVE.x + 0.02, 0, 0], false);
  // The outlet at the bottom, and the flush pipe down to the pan.
  add(cistern, new THREE.CylinderGeometry(0.03, 0.03, 0.05, 16), brass(), [0.12, -CH / 2 + 0.02, 0]);
  cistern.position.set(0.6, 2.4, Z0 + 0.25 + CD / 2 + 0.03);
  g.add(cistern);
  const flushCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.72, 2.2, -1.9), new THREE.Vector3(0.72, 1.2, -1.95), new THREE.Vector3(0.68, 0.62, -1.93), new THREE.Vector3(0.62, 0.42, -1.82)]);
  const flush = add(g, new THREE.TubeGeometry(flushCurve, 40, 0.025, 12), metal('#c9a04a', 0.2));
  const flowMat = new THREE.MeshPhysicalMaterial({ color: '#9fd4f0', transparent: true, opacity: 0, roughness: 0.05, clearcoat: 1, depthWrite: false });
  const flushWater = add(g, new THREE.TubeGeometry(flushCurve, 40, 0.028, 12), flowMat, [0, 0, 0], false);
  // The lever and the chain with its porcelain pull.
  const lever = new THREE.Group();
  add(lever, new THREE.BoxGeometry(0.32, 0.02, 0.02).translate(0.16, 0, 0), shell, [0, 0, 0]);
  lever.position.set(0.6 + CW / 2, 2.4 + 0.08, Z0 + 0.25 + CD / 2 + 0.03);
  g.add(lever);
  const chain = new THREE.Group();
  const link = new THREE.TorusGeometry(0.012, 0.003, 6, 12);
  for (let k = 0; k < 34; k++) { const l = add(chain, link, brass(), [0, -k * 0.022, 0], false); l.rotation.y = (k % 2) * Math.PI / 2; }
  const handle = add(chain, turned([[0, 0], [0.025, 0.01], [0.03, 0.06], [0.02, 0.11], [0.006, 0.13], [0, 0.13]], 24), porcelain(), [0, -0.9, 0]);
  handle.rotation.x = Math.PI;
  const pull = decal('PULL', 0.05, 0.016, { colour: '#1a2a5a', font: '800 120px Georgia, serif' });
  pull.position.set(0, -0.84, 0.031);
  chain.add(pull);
  g.add(chain);

  // The cellar: brick walls, stone flags, a lantern, crates and sacks of coal.
  add(g, new THREE.BoxGeometry(W1 - W0, -0.36 - CELLAR, 0.3), redBrick([3, 2.2]), [0, (CELLAR - 0.36) / 2, Z0 - 0.15]);
  add(g, new THREE.BoxGeometry(0.3, -0.36 - CELLAR, FACE - Z0 + 0.3), redBrick([2.6, 2.2]), [W0 - 0.15, (CELLAR - 0.36) / 2, (FACE + Z0) / 2 - 0.15]);
  add(g, new THREE.BoxGeometry(0.3, -0.36 - CELLAR, FACE - Z0 + 0.3), redBrick([2.6, 2.2]), [W1 + 0.15, (CELLAR - 0.36) / 2, (FACE + Z0) / 2 - 0.15]);
  const flagsMat = once('flags', () => new THREE.MeshPhysicalMaterial({ map: tex(512, 512, (c, w) => { c.fillStyle = '#5a564e'; c.fillRect(0, 0, w, w); for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { const g2 = 120 + Math.random() * 30; c.fillStyle = `rgb(${g2},${g2 - 4},${g2 - 12})`; c.fillRect(x * 171 + 4, y * 128 + 4, 163, 120); } }, { repeat: [2, 2] }), roughness: 0.85, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 16), 4, [2, 2]), normalScale: new THREE.Vector2(0.8, 0.8) }));
  add(g, new THREE.BoxGeometry(W1 - W0 + 0.6, 0.2, FACE - Z0 + 0.3), [earth(), earth(), flagsMat, earth(), strata(0.5), earth()], [0, CELLAR - 0.1, (FACE + Z0) / 2 - 0.15]);
  for (const [x, z] of [[-1.9, -1.6], [-1.3, -1.7]]) { const c = add(g, new THREE.BoxGeometry(0.55, 0.42, 0.45), wood('#9a7a52', { coat: 0, repeat: [2, 1] }), [x, CELLAR + 0.21, z]); c.rotation.y = (rand() - 0.5) * 0.3; }
  for (const [x, z] of [[-2.1, -0.9], [-1.7, -0.6]]) add(g, new THREE.SphereGeometry(0.28, 18, 12), new THREE.MeshPhysicalMaterial({ color: '#7a6a4a', roughness: 1, normalMap: normalMap(128, (u, v) => ((u * 30) % 1 < 0.5 ? 0.3 : 0) + ((v * 30) % 1 < 0.5 ? 0.3 : 0), 3, [2, 2]) }), [x, CELLAR + 0.25, z]).scale.set(1, 0.9, 0.8);
  const lantern = new THREE.Group();
  add(lantern, new THREE.CylinderGeometry(0.07, 0.08, 0.2, 12), glass('#fff2c8', 0.1), [0, 0, 0], false);
  add(lantern, new THREE.SphereGeometry(0.025, 10, 8), lamp('#ffcf80', 6), [0, 0, 0], false);
  add(lantern, new THREE.ConeGeometry(0.09, 0.08, 12), metal('#2a2a2a', 0.5), [0, 0.14, 0]);
  lantern.position.set(-0.6, -1.0, Z0 + 0.12);
  g.add(lantern);
  const glow = new THREE.PointLight('#ffc680', 2.5, 4, 1.5);
  glow.position.set(-0.6, -1.0, Z0 + 0.4);
  g.add(glow);
  // A joist end every 0.4 m along the cut floor.
  for (let x = W0 + 0.2; x < W1; x += 0.4) add(g, new THREE.BoxGeometry(0.07, 0.24, 0.02), wood('#4a321e', { coat: 0 }), [x, -0.22, FACE + 0.01], false);

  // The pipe: half of it (the front cut away) so the inside shows; rebuilt when it bends.
  const pipeMat = new THREE.MeshPhysicalMaterial({ color: '#2a2b2e', roughness: 0.45, metalness: 0.55, side: THREE.DoubleSide, clippingPlanes: clipping });
  const pipeIn = new THREE.MeshPhysicalMaterial({ color: '#6a5a46', roughness: 0.8, side: THREE.BackSide, clippingPlanes: clipping });
  const pipe = new THREE.Group();
  g.add(pipe);
  const outer = add(pipe, new THREE.BufferGeometry(), pipeMat);
  const inner = add(pipe, new THREE.BufferGeometry(), pipeIn, [0, 0, 0], false);
  const sealMat = new THREE.MeshPhysicalMaterial({ color: '#7cc6ea', roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.85, clippingPlanes: clipping, side: THREE.DoubleSide });
  const sealMesh = add(pipe, new THREE.BufferGeometry(), sealMat, [0, 0, 0], false);
  // Rims where the pipe is cut, so it reads as a pipe in section.
  let curve = pipePath(0), bent = -1;
  const sealSurf = add(pipe, new THREE.PlaneGeometry(PIPE_R * 3.4, PIPE_R * 1.9).rotateX(-Math.PI / 2), sealMat, [0, 0, 0], false);
  const sealSurf2 = add(pipe, new THREE.PlaneGeometry(PIPE_R * 1.9, PIPE_R * 1.9).rotateX(-Math.PI / 2), sealMat, [0, 0, 0], false);
  // On down from the cellar floor: the drain to the sewer.
  add(g, new THREE.CylinderGeometry(PIPE_R, PIPE_R, -1 * (SEWER.y + SEWER.h / 2 - CELLAR) + 0.3, 16, 1, true), pipeMat, [SEWER.x, (CELLAR + SEWER.y + SEWER.h / 2) / 2, PIPE_Z]);

  // Under the cellar: the earth, cut in a step so the drain shows, and the sewer.
  const below = CELLAR - 0.2, ground = -14, STEP = -5.6;
  const soil = (x0, x1, y0, y1, z0, z1) => add(g, new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [earth(), earth(), earth(), earth(), strata(0.4), earth()], [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  soil(-8, SEWER.x - 0.3, STEP, below, -4, FACE + 0.3);
  soil(SEWER.x + 0.3, 8, STEP, below, -4, FACE + 0.3);
  soil(SEWER.x - 0.3, SEWER.x + 0.3, STEP, below, -4, PIPE_Z - PIPE_R - 0.02);
  // The block round the sewer: the earth with an egg-shaped hole, along z.
  const egg = (w, h, n = 72) => {
    // Narrow at the bottom, round at the top (Bazalgette's egg section).
    const pts = [];
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, s = Math.sin(a), c = Math.cos(a);
      const r = s < 0 ? 0.62 : 1;
      pts.push(new THREE.Vector2(c * (w / 2) * (s < 0 ? 1 - 0.38 * -s : 1), s * (s < 0 ? h * 0.58 : h * 0.42)));
    }
    return pts;
  };
  const LINE = 0.36, LEN = 220;
  const outerEgg = egg(SEWER.w + LINE * 2, SEWER.h + LINE * 2), innerEgg = egg(SEWER.w, SEWER.h);
  const rect = new THREE.Shape([new THREE.Vector2(-8, ground - SEWER.y), new THREE.Vector2(8, ground - SEWER.y), new THREE.Vector2(8, STEP - SEWER.y), new THREE.Vector2(-8, STEP - SEWER.y)]);
  rect.holes.push(new THREE.Path(outerEgg.slice().reverse()));
  const soilGeo = new THREE.ExtrudeGeometry(rect, { depth: LEN, bevelEnabled: false, steps: 1 });
  soilGeo.translate(SEWER.x, SEWER.y, FACE - LEN);
  const sewer = new THREE.Group();
  g.add(sewer);
  add(sewer, soilGeo, [earth(), earth()]);
  // Before the sewer is dug, the earth there is solid.
  const plain = soil(-8, 8, ground, STEP, -4, FACE + 0.3);
  // The brick ring: its face at the cut, and its lining running back.
  const ringShape = new THREE.Shape(outerEgg);
  ringShape.holes.push(new THREE.Path(innerEgg.slice().reverse()));
  const ringFace = new THREE.ShapeGeometry(ringShape, 4);
  ringFace.translate(SEWER.x, SEWER.y, FACE + 0.005);
  add(sewer, ringFace, redBrick([0.8, 0.8]), [0, 0, 0], false);
  const lining = (() => {
    const n = innerEgg.length, segs = 110, pos = [], uv = [], idx = [];
    let per = 0; const acc = [0];
    for (let k = 1; k <= n; k++) { per += innerEgg[k % n].distanceTo(innerEgg[k - 1]); acc.push(per); }
    for (let j = 0; j <= segs; j++) {
      const z = FACE - (j / segs) * LEN;
      for (let k = 0; k <= n; k++) { const p = innerEgg[k % n]; pos.push(SEWER.x + p.x, SEWER.y + p.y, z); uv.push((acc[k] / per) * 5, (j / segs) * LEN / 1.6); }
    }
    for (let j = 0; j < segs; j++) for (let k = 0; k < n; k++) { const a = j * (n + 1) + k, b = a + n + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  })();
  add(sewer, lining, (() => { const m = redBrick([1, 1]).clone(); m.side = THREE.DoubleSide; return m; })());
  // The flow in the bottom of it, and lamps hung along it (as for the camera's walk through).
  const flowY = SEWER.y - SEWER.h * 0.58 + 0.45;
  const wAtFlow = SEWER.w * (1 - 0.38 * (0.45 / (SEWER.h * 0.58) > 1 ? 1 : 1 - 0.45 / (SEWER.h * 0.58))) * 0.98;
  const sewage = add(sewer, new THREE.PlaneGeometry(wAtFlow, LEN, 1, 1).rotateX(-Math.PI / 2), murk('#5e5636', 0.95), [SEWER.x, flowY, FACE - LEN / 2], false);
  sewage.material = sewage.material.clone();
  sewage.material.clearcoat = 0.25; sewage.material.roughness = 0.3; sewage.material.color.set('#4a4228');
  sewage.material.normalMap = sewage.material.normalMap.clone();
  sewage.material.normalMap.repeat.set(1, LEN / 2);
  const lamps = [];
  for (let k = 0; k < 7; k++) {
    const z = FACE - 6 - k * 14;
    const l = new THREE.Group();
    add(l, new THREE.CylinderGeometry(0.06, 0.07, 0.18, 12), glass('#fff2c8', 0.1), [0, 0, 0], false);
    add(l, new THREE.SphereGeometry(0.03, 10, 8), lamp('#ffcf80', 8), [0, 0, 0], false);
    add(l, new THREE.CylinderGeometry(0.004, 0.004, 0.4, 6), metal('#2a2a2a', 0.5), [0, 0.28, 0]);
    l.position.set(SEWER.x, SEWER.y + SEWER.h * 0.42 - 0.5, z);
    sewer.add(l);
    const p = new THREE.PointLight('#ffbf70', 6, 12, 1.6);
    p.position.set(SEWER.x, SEWER.y + SEWER.h * 0.42 - 0.6, z);
    sewer.add(p);
    lamps.push(p);
  }
  // The drain's mouth, where it comes through the crown into the sewer, at PIPE_Z.

  // Drops of water running down the pipe (in the cut, so they show).
  const drops = scatter(g, new THREE.SphereGeometry(0.035, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#8fd0f0', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.85 }), Array.from({ length: 40 }, () => ({ at: [0, -50, 0] })), false);
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3();

  function setPipe(s) {
    if (Math.abs(s - bent) < 1e-4) return;
    bent = s;
    curve = pipePath(s);
    outer.geometry.dispose(); inner.geometry.dispose();
    outer.geometry = new THREE.TubeGeometry(curve, 160, PIPE_R, 24);
    inner.geometry = new THREE.TubeGeometry(curve, 160, PIPE_R * 0.86, 24);
  }
  setPipe(0);
  return Object.assign(g, {
    sewer, plain, box, pan, cistern, front, frontLid, name, lever, chain, flushWater, basin, sewage, lamps, drops, win,
    get curve() { return curve; },
    dug(on) { sewer.visible = on; plain.visible = !on; },
    stage(n) { box.visible = n === 0; pan.visible = cistern.visible = flush.visible = lever.visible = chain.visible = n >= 1; },
    /** Cut the cistern open (its front and lid off) to see inside. */
    open(on) { front.visible = frontLid.visible = name.visible = !on; },
    bend(s) { setPipe(s); },
    seal(p) {
      sealMesh.visible = sealSurf.visible = sealSurf2.visible = p > 0.01;
      if (p <= 0.01) return;
      const pts = sealPoints(curve);
      sealMesh.geometry.dispose();
      sealMesh.geometry = pts.length > 3 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, PIPE_R * 0.84 * p, 18) : new THREE.BufferGeometry();
      // Flat tops at the two levels: one in each arm of the U.
      sealSurf.position.set(pts[0].x, SEAL_Y, PIPE_Z); sealSurf.scale.setScalar(p);
      sealSurf2.position.set(pts[pts.length - 1].x, SEAL_Y, PIPE_Z); sealSurf2.scale.setScalar(p);
      sealSurf.visible = sealSurf2.visible = false;
    },
    /** Water down the pipe: n drops spread along s in [from, to] of the curve, moving with t. */
    flow(t, on, { from = 0, to = 1, speed = 0.9, n = 24 } = {}) {
      for (let k = 0; k < 40; k++) {
        if (!on || k >= n) { m4.makeTranslation(0, -50, 0); drops.setMatrixAt(k, m4); continue; }
        const s = from + (((t * speed + k / n) % 1) * (to - from));
        curve.getPoint(Math.min(1, s), v);
        m4.makeTranslation(v.x + (Math.sin(k * 7) * 0.02), v.y, PIPE_Z - 0.03);
        drops.setMatrixAt(k, m4);
      }
      drops.instanceMatrix.needsUpdate = true;
    },
    level(p, inflowing) {
      const h = Math.max(0.002, (CH - 0.06) * p);
      tank.scale.y = h; tank.position.y = -CH / 2 + 0.02 + h / 2;
      // The ball rides the water, swinging its arm up about the valve.
      const ballY = Math.min(VALVE.y, -CH / 2 + 0.02 + h + 0.01) - VALVE.y;
      arm.rotation.z = Math.asin(Math.max(-1, Math.min(1, ballY / 0.38)));
      inflow.visible = inflowing;
      const top = VALVE.y - 0.03, bottom = -CH / 2 + 0.02 + h;
      inflow.scale.y = Math.max(0.01, top - bottom); inflow.position.y = (top + bottom) / 2;
    },
    pull(p) {
      lever.rotation.z = -0.35 * p;
      chain.position.set(0.6 + CW / 2 + 0.3, 2.4 + 0.08 - 0.1 * p, Z0 + 0.25 + CD / 2 + 0.03);
    },
    gush(p) { flowMat.opacity = 0.75 * p; },
    water: panWater,
  });
}

/* ---------------------------------------------------------------- river --- */

/** One bay of Perpendicular Gothic: a pointed window between buttresses, tracery, a parapet with pinnacles. */
function gothicFacade(len, height, { seed = 1, curtains = false } = {}) {
  const g = new THREE.Group(), stone = paint('#dcc394', { rough: 0.85, coat: 0, repeat: 6, grime: 0.4 });
  const bay = 3.2;
  add(g, new THREE.BoxGeometry(len, height, 4), stone, [0, height / 2, -2]);
  for (const y of [1.6, 7.4, 13.2]) add(g, new THREE.BoxGeometry(len, 0.3, 0.45), stone, [0, y, 0.12]);
  // A slate roof behind the parapet, and a tower with pinnacles every eight bays.
  const roof = add(g, new THREE.CylinderGeometry(4.2, 4.2, len, 3), slate(), [0, height + 1.6, -4]);
  roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.7, 1, 1);
  for (let x = -len / 2 + bay * 4; x < len / 2; x += bay * 8) {
    add(g, new THREE.BoxGeometry(4.4, height + 7, 4.6), stone, [x, (height + 7) / 2, -1.6]);
    for (const sx of [-1, 1]) add(g, new THREE.ConeGeometry(0.5, 3.4, 4), stone, [x + sx * 2.1, height + 8.6, 0.6]);
    add(g, new THREE.ConeGeometry(2.6, 5, 4), slate(), [x, height + 9.4, -1.6]).rotation.y = Math.PI / 4;
  }
  const glassMat = glass('#24303a', 0.08);
  const pts = [];
  const arch = new THREE.Shape();
  arch.moveTo(-0.7, 0); arch.lineTo(0.7, 0); arch.lineTo(0.7, 2.6); arch.quadraticCurveTo(0.7, 3.4, 0, 3.9); arch.quadraticCurveTo(-0.7, 3.4, -0.7, 2.6); arch.lineTo(-0.7, 0);
  const archGeo = new THREE.ShapeGeometry(arch, 8);
  const frame = new THREE.Shape();
  frame.moveTo(-0.9, -0.2); frame.lineTo(0.9, -0.2); frame.lineTo(0.9, 2.6); frame.quadraticCurveTo(0.9, 3.6, 0, 4.2); frame.quadraticCurveTo(-0.9, 3.6, -0.9, 2.6); frame.lineTo(-0.9, -0.2);
  frame.holes.push(new THREE.Path(arch.getPoints(16).reverse()));
  const frameGeo = new THREE.ExtrudeGeometry(frame, { depth: 0.25, bevelEnabled: false });
  const n = Math.floor(len / bay);
  for (let k = 0; k < n; k++) for (const y of [2, 8]) {
    if (y + 4.4 > height) continue;
    const x = -len / 2 + bay / 2 + k * bay;
    add(g, archGeo, glassMat, [x, y, 0.02], false);
    add(g, frameGeo, stone, [x, y, 0]);
    add(g, new THREE.BoxGeometry(0.08, 3.6, 0.12), stone, [x, y + 1.8, 0.08], false);
    for (const yy of [1.3, 2.6]) add(g, new THREE.BoxGeometry(1.4, 0.07, 0.12), stone, [x, y + yy, 0.08], false);
  }
  for (let k = 0; k <= n; k++) {
    const x = -len / 2 + k * bay;
    add(g, new THREE.BoxGeometry(0.5, height + 0.6, 0.7), stone, [x, (height + 0.6) / 2, 0.2]);
    pts.push({ at: [x, height + 1.3, 0.2], size: [0.32, 1.4, 0.32] });
  }
  scatter(g, new THREE.ConeGeometry(1, 1, 4), stone, pts);
  add(g, new THREE.BoxGeometry(len, 0.6, 0.5), stone, [0, height + 0.1, 0.1]);
  return g;
}

/**
 * The Thames at Westminster in 1858. `river.flow(t)` moves the water; the outfall's gush with `gush(t)`;
 * `curtains(p)` soaks the close window's curtains (p 0..1), `boats(t)` sails the barges.
 */
export function buildRiver() {
  const g = new THREE.Group(), rand = rng(1858);
  g.position.copy(RIVER);
  const waterMat = (() => { const m = murk('#6a6236', 1).clone(); m.normalMap = m.normalMap.clone(); m.normalMap.repeat.set(30, 30); m.normalScale.set(0.6, 0.6); return m; })();
  const water = add(g, new THREE.PlaneGeometry(240, 116).rotateX(-Math.PI / 2), waterMat, [0, 0, -42], false);
  water.receiveShadow = true;
  // Our bank: mud and shingle at low tide, a brick embankment wall behind us, the outfall arch.
  const mud = new THREE.MeshPhysicalMaterial({ color: '#5a4a34', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 16), 5, [20, 4]), normalScale: new THREE.Vector2(1, 1) });
  add(g, new THREE.BoxGeometry(240, 2, 32), mud, [0, -0.85, 30]);
  const shingle = [];
  for (let k = 0; k < 900; k++) shingle.push({ at: [rand() * 40 - 20, 0.15, 14.5 + rand() * 11], size: 0.02 + rand() * 0.05, turn: [rand() * 3, rand() * 3, 0], colour: ['#6a6052', '#7a7060', '#4e4a40', '#8a806c'][k % 4] });
  // The outfall: a brick arch in a wall on our bank, a stream of brown pouring from it.
  const wall = add(g, new THREE.BoxGeometry(30, 5, 2), redBrick([10, 1.7]), [0, 1.5, 27]);
  const archRing = new THREE.Shape();
  archRing.absarc(0, 0, 1.2, 0, Math.PI, false); archRing.lineTo(-0.9, 0); archRing.absarc(0, 0, 0.9, Math.PI, 0, true); archRing.lineTo(1.2, 0);
  add(g, new THREE.ExtrudeGeometry(archRing, { depth: 0.3, bevelEnabled: false }), redBrick([1, 1]), [0, 1.0, 25.9]);
  add(g, new THREE.CircleGeometry(0.9, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0a0806' }), [0, 1.0, 25.95], false);
  const gushMat = murk('#33281a', 0.96).clone();
  gushMat.clearcoat = 0.4; gushMat.roughness = 0.25; gushMat.normalScale.set(1.4, 1.4);
  gushMat.normalMap = gushMat.normalMap.clone();
  // What pours out: a fall from the arch, then a brown stream across the mud into the river.
  gushMat.normalMap.repeat.set(1, 4);
  const fall = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.75, 25.95), new THREE.Vector3(0, 0.7, 25.4), new THREE.Vector3(0, 0.45, 24.9), new THREE.Vector3(0, 0.2, 24.5)]);
  const gush = new THREE.Group();
  g.add(gush);
  add(gush, new THREE.TubeGeometry(fall, 24, 0.16, 16), gushMat, [0, 0, 0], false).scale.set(3.2, 1, 1);
  const runMat = gushMat.clone();
  runMat.normalMap = gushMat.normalMap;
  const run = new THREE.Shape();
  run.moveTo(-0.7, 0); run.bezierCurveTo(-0.9, 3, -1.8, 6, -2.6, 10.5); run.lineTo(1.2, 10.5); run.bezierCurveTo(0.6, 6, 0.9, 3, 0.7, 0);
  add(gush, new THREE.ShapeGeometry(run, 16).rotateX(Math.PI / 2), runMat, [0, 0.17, 24.6], false);
  // Across the river: Parliament, its long Gothic front, a clock tower at the near end, Victoria Tower far off.
  const front = gothicFacade(110, 16, { seed: 3 });
  front.position.set(-10, 0, -55);
  g.add(front);
  const stone = paint('#cdb48a', { rough: 0.85, coat: 0, repeat: 6, grime: 0.4 });
  const tower = new THREE.Group();
  add(tower, new THREE.BoxGeometry(8, 48, 8), stone, [0, 24, 0]);
  for (const [rx, rz] of [[0, 4.05], [4.05, 0]]) {
    const face = add(tower, new THREE.CircleGeometry(2.6, 48), new THREE.MeshPhysicalMaterial({ map: tex(256, 256, (c, w) => { c.fillStyle = '#f2ead6'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, TAU); c.fill(); c.strokeStyle = '#1a1a1a'; c.lineWidth = 6; c.stroke(); c.lineWidth = 4; for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; c.beginPath(); c.moveTo(w / 2 + Math.cos(a) * 100, w / 2 + Math.sin(a) * 100); c.lineTo(w / 2 + Math.cos(a) * 116, w / 2 + Math.sin(a) * 116); c.stroke(); } c.lineWidth = 7; c.beginPath(); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 + 50, w / 2 - 30); c.moveTo(w / 2, w / 2); c.lineTo(w / 2 - 10, w / 2 - 90); c.stroke(); }), roughness: 0.4 }), [rx, 40, rz], false);
    face.rotation.y = rx ? Math.PI / 2 : 0;
  }
  add(tower, new THREE.ConeGeometry(5.6, 14, 4), slate(), [0, 55, 0]).rotation.y = Math.PI / 4;
  add(tower, new THREE.BoxGeometry(9, 2, 9), stone, [0, 46, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(tower, new THREE.ConeGeometry(0.6, 4, 4), stone, [sx * 4, 49, sz * 4]);
  tower.position.set(46, 0, -52);
  g.add(tower);
  const victoria = new THREE.Group();
  add(victoria, new THREE.BoxGeometry(14, 60, 14), stone, [0, 30, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(victoria, new THREE.ConeGeometry(1, 6, 4), stone, [sx * 7, 63, sz * 7]);
  victoria.position.set(-70, 0, -62);
  g.add(victoria);
  // A stone river wall under the front.
  add(g, new THREE.BoxGeometry(160, 3, 3), stone, [0, 0.5, -52]);
  // The close window: a bay we fly up to, with curtains inside that the clerks soak.
  const close = new THREE.Group();
  const CLOSE = new THREE.Vector3(29.4, 2, -54.76);
  const curtainMat = new THREE.MeshPhysicalMaterial({ color: '#b8222c', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#ff9a7a'), side: THREE.DoubleSide, clearcoat: 0, clearcoatRoughness: 0.2 });
  // The room behind: warm lamplight, panelling.
  add(close, new THREE.PlaneGeometry(1.4, 3.8), new THREE.MeshBasicMaterial({ map: tex(128, 256, (c, w, h) => { const r = c.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, h * 0.6); r.addColorStop(0, '#ffd890'); r.addColorStop(0.5, '#8a5a2a'); r.addColorStop(1, '#2a1a0e'); c.fillStyle = r; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(40,24,10,0.6)'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 3); }) }), [0, 1.9, -0.06], false);
  const curtains = [-1, 1].map((sx) => {
    const geo = new THREE.PlaneGeometry(0.7, 3.4, 16, 20);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); const pinch = y < -0.3 ? 1 - Math.min(0.55, (-0.3 - y) * 0.6) : 1; p.setX(i, x * pinch - sx * (1 - pinch) * 0.12); p.setZ(i, Math.sin(x * 26) * 0.05); }
    geo.computeVertexNormals();
    const c = add(close, geo, curtainMat, [sx * 0.36, 1.8, 0], false);
    return c;
  });
  add(close, new THREE.BoxGeometry(1.4, 0.05, 0.05), brass(), [0, 3.5, 0.02], false);
  close.position.copy(CLOSE);
  g.add(close);
  const drips = scatter(g, new THREE.SphereGeometry(0.028, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#f4f8ff', roughness: 0.02, clearcoat: 1, emissive: '#405060', transparent: true, opacity: 0.95 }), Array.from({ length: 30 }, () => ({ at: [0, -50, 0] })), false);
  // Sailing barges with red-brown sails, and a rowing boat.
  const barge = (sail) => {
    const b = new THREE.Group();
    add(b, new RoundedBoxGeometry(2.4, 0.7, 9, 3, 0.3), paint('#2a2622', { rough: 0.7 }), [0, 0.2, 0]);
    add(b, new THREE.BoxGeometry(2.2, 0.08, 8.6), wood('#8a6a48', { coat: 0.1 }), [0, 0.56, 0]);
    add(b, new THREE.CylinderGeometry(0.07, 0.09, 9, 8), wood('#6a4a30', { coat: 0 }), [0, 5, 1]);
    const sailGeo = new THREE.PlaneGeometry(4, 6, 8, 8);
    const sp = sailGeo.attributes.position;
    for (let i = 0; i < sp.count; i++) sp.setZ(i, Math.sin((sp.getX(i) / 4 + 0.5) * Math.PI) * 0.4);
    sailGeo.computeVertexNormals();
    const s = add(b, sailGeo, new THREE.MeshPhysicalMaterial({ color: sail, roughness: 0.9, side: THREE.DoubleSide, sheen: 0.4 }), [0, 5, -1], true);
    s.rotation.y = Math.PI / 2;
    b.rotation.y = Math.PI / 2;
    g.add(b);
    return b;
  };
  const barges = [barge('#9a4a2a'), barge('#8a3a22'), barge('#a8582e')];
  const flies = scatter(g, new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: '#111111' }), Array.from({ length: 20 }, () => ({ at: [0, -50, 0] })), false);
  const m4 = new THREE.Matrix4();
  return Object.assign(g, {
    CLOSE: CLOSE.clone().add(RIVER), front, tower,
    flow(t) { waterMat.normalMap.offset.set(t * 0.01, t * 0.02); gushMat.normalMap.offset.set(0, t * 0.6); },
    gush(on) { gush.visible = on; },
    boats(t) { barges.forEach((b, k) => b.position.set([-34, -20, 64][k] + Math.sin(t * 0.15 + k) * 3, 0, [-30, -40, -34][k])); },
    soak(t, p) {
      curtainMat.color.set('#b8222c').lerp(new THREE.Color('#5a1014'), p);
      curtainMat.roughness = 0.8 - p * 0.6; curtainMat.clearcoat = p * 0.8;
      curtains.forEach((c, k) => { const pp = c.geometry.attributes.position; for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getX(i) * 26 + k) * 0.05 * (1 - p * 0.5) + (p > 0 ? Math.sin(t * 2 + pp.getY(i) * 3) * 0.01 : 0)); pp.needsUpdate = true; });
      for (let k = 0; k < 30; k++) {
        const s = (t * 1.4 + k / 30) % 1;
        if (p < 0.3) m4.makeTranslation(0, -50, 0);
        else m4.makeTranslation(CLOSE.x + (k % 2 ? 0.36 : -0.36) + Math.sin(k * 3) * 0.25, CLOSE.y + 0.1 - s * 1.0, CLOSE.z + 0.08);
        drips.setMatrixAt(k, m4);
      }
      drips.instanceMatrix.needsUpdate = true;
    },
    buzz(t, at) {
      for (let k = 0; k < 20; k++) {
        const a = t * (2.5 + k * 0.3) + k, r = 0.6 + (k % 4) * 0.3;
        m4.makeTranslation(at ? at.x + Math.cos(a) * r : 0, at ? at.y + Math.sin(a * 1.3) * 0.5 : -50, at ? at.z + Math.sin(a) * r : 0);
        flies.setMatrixAt(k, m4);
      }
      flies.instanceMatrix.needsUpdate = true;
    },
  });
}
