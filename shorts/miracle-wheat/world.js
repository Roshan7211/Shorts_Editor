/*
 * The world of "The seeds in the attic": a grain farm on the flat plain near Parma (ochre farmhouse, terracotta
 * roof, green shutters, poplars and the Apennines far off), built so the camera can move through it in long takes:
 * the attic under the roof and the kitchen on the ground floor are real rooms inside the house, open to the yard
 * through their windows. A village church stands far away for the one scene elsewhere. Metres; +z is the yard
 * side of the house; the sun is in front of the house (+z), a little to the east (+x).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { add, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, scatter, tex, turned, wood } from './real.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const reseed = (s) => { seed = s; };

/* ------------------------------------------------------------------- the layout --- */

export const HOUSE = { x0: -5, x1: 5, z0: -14, z1: -2, floor1: 3.2, attic: 6.2, ridge: 9.1, wall: 0.4 };
export const ATTIC_WIN = { x: 0, y: 7.0, w: 1.3, h: 1.3 };        // the open gable window
export const KITCHEN_WIN = { x: -2.6, y: 1.65, w: 1.3, h: 1.4 };   // front wall, ground floor
export const DOOR = { x: 2.1, w: 1.2, h: 2.4 };
export const PILE = V(6.5, 0, 7.5);                                 // the manure pile's centre on the ground
export const PILE_TOP = 1.15;
export const FIELD = { x0: 11, x1: 60, z0: -30, z1: 40 };          // the wheat field east of the yard
export const PERGOLA = V(-7.6, 0, 1.2);
export const SACK_AT = V(-0.55, HOUSE.attic, -3.7);                  // where the sack lies in the attic, in the sun
export const SHELF = V(-4.45, 1.55, -5.2);                          // the kitchen shelf the glass dome sits on
export const OVEN = V(-4.1, 0, -7.0);
export const TABLE = V(-2.4, 0, -5.0);
export const CHURCH = V(4000, 0, 0);

/* -------------------------------------------------------------------- textures --- */

/** Plaster: a warm colour, mottled and weathered, a little darker towards the ground. */
function plaster(base, { repeat = [3, 2], seedN = 11, stain = 0.18 } = {}) {
  return once(`plaster|${base}|${repeat}|${seedN}`, () => {
    const c = new THREE.Color(base), n = makeNoise(seedN);
    const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
      const k = 0.9 + (n(u, v, 5, 4) - 0.5) * 0.28 + (n(u * 3, v * 3, 3, 8) - 0.5) * 0.12 - Math.max(0, v - 0.75) * stain;
      return [c.r * 255 * k, c.g * 255 * k, c.b * 255 * k];
    }), { repeat });
    return new THREE.MeshStandardMaterial({ map, roughness: 0.92, normalMap: once('plasterN', () => normalMap(256, (u, v) => noise(u, v, 5, 8), 2.2, [4, 4])), normalScale: new THREE.Vector2(0.5, 0.5) });
  });
}
/** Terracotta roof tiles: rows of half-round tiles, each a slightly different clay colour. */
function tiles(repeat = [6, 8]) {
  return once(`tiles|${repeat}`, () => {
    const n = makeNoise(5);
    const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
      const col = Math.floor(u * 8), row = Math.floor(v * 8), cu = (u * 8) % 1, cv = (v * 8) % 1;
      const hue = n(col * 0.13, row * 0.29, 2, 8);
      const round = Math.sin(cu * Math.PI), lap = cv < 0.12 ? 0.6 : 1;
      const k = (0.62 + 0.38 * round) * lap * (0.85 + hue * 0.35);
      return [196 * k, 92 * k * (0.9 + hue * 0.2), 58 * k];
    }), { repeat });
    const nm = normalMap(256, (u, v) => Math.sin(((u * 8) % 1) * Math.PI) * 0.6 - (((v * 8) % 1) < 0.12 ? 0.3 : 0), 3, repeat);
    return new THREE.MeshStandardMaterial({ map, normalMap: nm, roughness: 0.78 });
  });
}
/** Floorboards, along x. */
const boards = (base = '#8a5a34', repeat = [3, 3]) => once(`boards|${base}|${repeat}`, () => {
  const c = new THREE.Color(base), n = makeNoise(21);
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const plank = Math.floor(v * 8), gap = ((v * 8) % 1) < 0.04 ? 0.45 : 1, shade = 0.8 + n(plank * 0.37, 0.2, 2, 8) * 0.4;
    const grain = 0.9 + Math.sin((v * 8 % 1) * 30 + n(u * 0.5 + plank, v, 3, 4) * 8) * 0.06;
    return [c.r * 255 * gap * shade * grain, c.g * 255 * gap * shade * grain, c.b * 255 * gap * shade * grain];
  }), { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.7 });
});
/** Terracotta floor tiles (cotto), square, with pale joints. */
const cotto = (repeat = [4, 4]) => once(`cotto|${repeat}`, () => {
  const n = makeNoise(31);
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const cu = (u * 6) % 1, cv = (v * 6) % 1, joint = cu < 0.04 || cv < 0.04;
    const k = 0.8 + n(Math.floor(u * 6) * 0.31, Math.floor(v * 6) * 0.17, 2, 8) * 0.35 + (n(u, v, 4, 8) - 0.5) * 0.15;
    return joint ? [180, 160, 130] : [170 * k, 88 * k, 56 * k];
  }), { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
});
/** Dirt and gravel for the yard. */
const yardGround = () => once('yard', () => {
  const n = makeNoise(41);
  const map = tex(1024, 1024, (g, w, h) => pixels(g, w, h, (u, v) => {
    const k = 0.78 + n(u, v, 6, 6) * 0.35, peb = n(u * 9, v * 9, 2, 8) > 0.68 ? 1.15 : 1;
    return [168 * k * peb, 132 * k * peb, 94 * k * peb];
  }), { repeat: [6, 6] });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u * 2, v * 2, 4, 8), 2.5, [12, 12]), normalScale: new THREE.Vector2(0.6, 0.6) });
});
/** Grass. */
const grass = (repeat = [40, 40]) => once(`grass|${repeat}`, () => {
  const n = makeNoise(51);
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const k = 0.75 + n(u, v, 6, 8) * 0.4, blade = n(u * 14, v * 14, 2, 8) * 0.25;
    return [70 * k + 20 * blade, 140 * k + 30 * blade, 52 * k];
  }), { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
});
/** The far plain: a patchwork of fields, green, gold and brown, in strips. */
const patchwork = () => once('patchwork', () => {
  const n = makeNoise(61);
  const COLS = [[118, 160, 66], [214, 180, 92], [150, 182, 80], [168, 128, 82], [96, 140, 60], [226, 196, 110]];
  const map = tex(1024, 1024, (g, w, h) => pixels(g, w, h, (u, v) => {
    const cell = Math.floor(u * 14 + n(u, v, 2, 4) * 0.5) * 7 + Math.floor(v * 9);
    const c = COLS[Math.abs(cell * 7919) % COLS.length], k = 0.85 + n(u * 4, v * 4, 3, 8) * 0.3;
    const row = 0.94 + 0.06 * Math.sin(v * 900);
    return [c[0] * k * row, c[1] * k * row, c[2] * k * row];
  }), { repeat: [3, 3] });
  return new THREE.MeshStandardMaterial({ map, roughness: 1 });
});
/** Manure: dark, wet in places, flecked with straw. */
const manure = () => once('manure', () => {
  const n = makeNoise(71);
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const k = 0.6 + n(u, v, 5, 8) * 0.6, straw = n(u * 16, v * 3, 2, 8) > 0.7;
    return straw ? [190 * k, 150 * k, 70 * k] : [74 * k, 52 * k, 32 * k];
  }), { repeat: [2, 2] });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.75, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 8), 4, [2, 2]), normalScale: new THREE.Vector2(1, 1) });
});
/** Burlap for the sack. */
const burlap = () => once('burlap', () => {
  const map = tex(256, 256, (g, w, h) => pixels(g, w, h, (u, v, x, y) => {
    const weaveK = ((x >> 2) + (y >> 2)) % 2 ? 0.88 : 1.0, k = weaveK * (0.85 + noise(u, v, 4, 8) * 0.3);
    return [176 * k, 140 * k, 92 * k];
  }), { repeat: [2, 2] });
  return new THREE.MeshStandardMaterial({ map, roughness: 1, normalMap: normalMap(128, (u, v) => (((u * 32) | 0) + ((v * 32) | 0)) % 2 ? 0.5 : 0, 1.5, [2, 2]), normalScale: new THREE.Vector2(0.6, 0.6) });
});

/** Old brick: rows of warm red-orange bricks, each a slightly different fire, in pale lime mortar. */
const brickWall = (repeat = [4, 3]) => once(`brick|${repeat}`, () => {
  const n = makeNoise(91);
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const row = Math.floor(v * 16), off = row % 2 ? 0.5 : 0, col = Math.floor(u * 8 + off);
    const bu = (u * 8 + off) % 1, bv = (v * 16) % 1;
    if (bu < 0.05 || bv < 0.1) return [206, 192, 168];
    const fire = n(col * 0.37, row * 0.23, 2, 8), k = 0.78 + fire * 0.4 + (n(u * 6, v * 6, 3, 8) - 0.5) * 0.12;
    return [186 * k, 92 * k * (0.9 + fire * 0.2), 60 * k];
  }), { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.88, normalMap: normalMap(256, (u, v) => (((v * 16) % 1) < 0.1 || ((u * 8 + (Math.floor(v * 16) % 2 ? 0.5 : 0)) % 1) < 0.05 ? -1 : 0), 2, repeat), normalScale: new THREE.Vector2(0.8, 0.8) });
});
/** Hay: golden stalks lying every which way. */
const hayMat0 = () => once('hay', () => new THREE.MeshStandardMaterial({ color: '#e0b860', roughness: 1, map: tex(256, 256, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.75 + noise(u * 8, v * 2, 3, 8) * 0.5; return [228 * k, 186 * k, 96 * k]; }), { repeat: [3, 1] }) }));

/* ------------------------------------------------------------------ the house --- */

/** A wall: a box from (x0, y0, z0) to (x1, y1, z1), with rectangular holes [{a0, a1, y0, y1}] along its long axis. */
function wallWithHoles(parent, mat, [x0, y0, z0], [x1, y1, z1], holes = []) {
  const alongX = x1 - x0 > z1 - z0, a0 = alongX ? x0 : z0, a1 = alongX ? x1 : z1;
  const piece = (pa0, pa1, py0, py1) => {
    if (pa1 - pa0 < 1e-3 || py1 - py0 < 1e-3) return;
    const w = pa1 - pa0, h = py1 - py0, d = alongX ? z1 - z0 : x1 - x0;
    const g = new THREE.BoxGeometry(alongX ? w : d, h, alongX ? d : w);
    const m = add(parent, g, mat, alongX ? [(pa0 + pa1) / 2, (py0 + py1) / 2, (z0 + z1) / 2] : [(x0 + x1) / 2, (py0 + py1) / 2, (pa0 + pa1) / 2]);
    return m;
  };
  const cuts = [...holes].sort((p, q) => p.a0 - q.a0);
  let a = a0;
  for (const c of cuts) {
    piece(a, c.a0, y0, y1);
    piece(c.a0, c.a1, y0, c.y0);
    piece(c.a0, c.a1, c.y1, y1);
    a = c.a1;
  }
  piece(a, a1, y0, y1);
}

/** Wooden shutters, a stone sill and a frame round an opening on the front wall; `open` swings the shutters back. */
function windowDressing(parent, x, y, w, h, z, { open = true, glazed = false, flat = false } = {}) {
  const green = paint('#3f7a52', { rough: 0.55, coat: 0.2, grime: 0.35 });
  const stone = new THREE.MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.8 });
  add(parent, new THREE.BoxGeometry(w + 0.3, 0.1, 0.32), stone, [x, y - h / 2 - 0.05, z + 0.1]);
  for (const sx of [-1, 1]) {
    const hinge = new THREE.Group(); hinge.position.set(x + sx * (w / 2 + 0.02), y, z + 0.06); parent.add(hinge);
    const leaf = add(hinge, new THREE.BoxGeometry(w / 2, h, 0.05), green, [sx * w / 4, 0, 0]);
    for (let k = 0; k < 8; k++) add(leaf, new THREE.BoxGeometry(w / 2 - 0.08, 0.025, 0.03), green, [0, -h / 2 + 0.12 + k * (h - 0.24) / 7, 0.03]).rotation.x = -0.4;
    // Rotation 0 lies flat against the wall beside the opening; open shutters swing a little out from the wall,
    // closed ones fold across the window.
    hinge.rotation.y = open ? -sx * (flat ? 0.15 : 0.4) : sx * Math.PI;
  }
  if (glazed) {
    add(parent, new THREE.BoxGeometry(w, h, 0.04), glass('#203040', 0.05), [x, y, z - 0.1]);
    const frame = paint('#f2eee4', { rough: 0.5 });
    add(parent, new THREE.BoxGeometry(0.05, h, 0.06), frame, [x, y, z - 0.08]);
    add(parent, new THREE.BoxGeometry(w, 0.05, 0.06), frame, [x, y + 0.1, z - 0.08]);
  }
}

export function buildHouse() {
  const g = new THREE.Group();
  const { x0, x1, z0, z1, attic, ridge, wall } = HOUSE;
  const ochre = plaster('#e8a95a', { repeat: [2, 1.4] });
  const inner = plaster('#f1e2c6', { repeat: [3, 2], seedN: 13, stain: 0.05 });
  const base = new THREE.MeshStandardMaterial({ color: '#b9a888', roughness: 0.9 });
  // Front wall (z1), with the door, the kitchen window, two first-floor windows and the attic gable window.
  const zf0 = z1 - wall, zf1 = z1;
  wallWithHoles(g, ochre, [x0, 0, zf0], [x1, HOUSE.floor1, zf1], [
    { a0: DOOR.x - DOOR.w / 2, a1: DOOR.x + DOOR.w / 2, y0: 0, y1: DOOR.h },
    { a0: KITCHEN_WIN.x - KITCHEN_WIN.w / 2, a1: KITCHEN_WIN.x + KITCHEN_WIN.w / 2, y0: KITCHEN_WIN.y - KITCHEN_WIN.h / 2, y1: KITCHEN_WIN.y + KITCHEN_WIN.h / 2 },
  ]);
  wallWithHoles(g, ochre, [x0, HOUSE.floor1, zf0], [x1, attic, zf1], []);
  for (const wx of [-2.6, 2.6]) windowDressing(g, wx, 4.7, 1.1, 1.3, z1, { open: false, glazed: false });
  // First-floor windows are shut: their shutters cover them.
  // The gable: a triangle of wall from the attic floor to the ridge, with the open window.
  {
    const shape = new THREE.Shape([new THREE.Vector2(x0, attic), new THREE.Vector2(x1, attic), new THREE.Vector2(0, ridge)]);
    const hole = new THREE.Path(); const { x, y, w, h } = ATTIC_WIN;
    hole.moveTo(x - w / 2, y - h / 2); hole.lineTo(x + w / 2, y - h / 2); hole.lineTo(x + w / 2, y + h / 2); hole.lineTo(x - w / 2, y + h / 2); hole.closePath();
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: wall, bevelEnabled: false });
    const front = add(g, geo, ochre, [0, 0, zf0]);
    const back = add(g, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(x0, attic), new THREE.Vector2(x1, attic), new THREE.Vector2(0, ridge)]), { depth: wall, bevelEnabled: false }), ochre, [0, 0, z0]);
    windowDressing(g, ATTIC_WIN.x, ATTIC_WIN.y, ATTIC_WIN.w, ATTIC_WIN.h, z1, { open: true, flat: true });
    void front; void back;
  }
  windowDressing(g, KITCHEN_WIN.x, KITCHEN_WIN.y, KITCHEN_WIN.w, KITCHEN_WIN.h, z1, { open: true });
  // The door: dark green planks, half open, with a stone step.
  {
    const hinge = new THREE.Group(); hinge.position.set(DOOR.x - DOOR.w / 2, 0, z1 - wall / 2); g.add(hinge);
    const door = add(hinge, new THREE.BoxGeometry(DOOR.w, DOOR.h, 0.07), paint('#2f5e44', { rough: 0.6, grime: 0.4 }), [DOOR.w / 2, DOOR.h / 2, 0]);
    for (let k = 0; k < 5; k++) add(door, new THREE.BoxGeometry(0.02, DOOR.h - 0.1, 0.08), paint('#264d38', { rough: 0.7 }), [-DOOR.w / 2 + (k + 0.5) * DOOR.w / 5, 0, 0]);
    hinge.rotation.y = -1.1;
    add(g, new THREE.BoxGeometry(DOOR.w + 0.6, 0.16, 0.6), new THREE.MeshStandardMaterial({ color: '#d8ccb4', roughness: 0.85 }), [DOOR.x, 0.08, z1 + 0.25]);
    // Dark hall behind the door.
    add(g, new THREE.BoxGeometry(DOOR.w + 0.4, DOOR.h + 0.2, 0.1), new THREE.MeshStandardMaterial({ color: '#3a2a1e', roughness: 1 }), [DOOR.x, DOOR.h / 2, z1 - 1.6]);
  }
  // Side and back walls (no holes) up to the eaves, with a few shuttered windows painted on the sides.
  add(g, new THREE.BoxGeometry(wall, attic, z1 - z0), ochre, [x0 + wall / 2, attic / 2, (z0 + z1) / 2]);
  add(g, new THREE.BoxGeometry(wall, attic, z1 - z0), ochre, [x1 - wall / 2, attic / 2, (z0 + z1) / 2]);
  add(g, new THREE.BoxGeometry(x1 - x0, attic, wall), ochre, [0, attic / 2, z0 + wall / 2]);
  for (const [sx, wz] of [[1, -5], [1, -10], [-1, -10]]) {
    const hold = new THREE.Group(); hold.position.set(sx > 0 ? x1 : x0, 0, 0); hold.rotation.y = sx * Math.PI / 2; g.add(hold);
    windowDressing(hold, -sx * wz * 1, 1.7, 1.0, 1.3, 0.0, { open: false });
    windowDressing(hold, -sx * wz * 1, 4.7, 1.0, 1.3, 0.0, { open: false });
  }
  // A stone plinth round the bottom.
  add(g, new THREE.BoxGeometry(x1 - x0 + 0.08, 0.45, 0.08), base, [0, 0.22, z1 + 0.02]).scale.x = 1;
  // Floors: the kitchen's cotto, the first-floor ceiling/attic floor of boards.
  add(g, new THREE.BoxGeometry(x1 - x0 - 2 * wall, 0.05, z1 - z0 - 2 * wall), cotto([5, 4]), [0, 0.025, (z0 + z1) / 2]);
  add(g, new THREE.BoxGeometry(x1 - x0 - 2 * wall, 0.22, z1 - z0 - 2 * wall), boards('#8a5a34', [2, 3]), [0, attic - 0.11, (z0 + z1) / 2]);
  add(g, new THREE.BoxGeometry(x1 - x0 - 2 * wall, 0.22, z1 - z0 - 2 * wall), wood('#6a4428', { repeat: [2, 2] }), [0, HOUSE.floor1, (z0 + z1) / 2]);
  // The roof: two slabs of tiles on a low pitch, overhanging the walls, and their undersides of old boards.
  {
    const run = (x1 - x0) / 2 + 0.5, rise = (ridge - attic) * (run / ((x1 - x0) / 2)), len = Math.hypot(run, rise), ang = Math.atan2(rise, run);
    for (const sx of [-1, 1]) {
      const slab = new THREE.Group(); slab.position.set(sx * run / 2, attic + (ridge - attic) - rise / 2 + 0.12, (z0 + z1) / 2); slab.rotation.z = -sx * ang; g.add(slab);
      add(slab, new THREE.BoxGeometry(len, 0.14, z1 - z0 + 1.0), tiles([5, 9]), [0, 0.07, 0]);
      add(slab, new THREE.BoxGeometry(len, 0.04, z1 - z0 + 1.0), boards('#6e4a2c', [1.5, 4]), [0, -0.03, 0]);
      // Rafters under the boards, every 0.9 m.
      for (let z = z0 + 0.4; z < z1 - 0.2; z += 0.9) add(slab, new THREE.BoxGeometry(len - 0.4, 0.14, 0.12), wood('#5a3a22', { repeat: [3, 1] }), [0, -0.12, z - (z0 + z1) / 2]);
    }
    add(g, new THREE.BoxGeometry(0.22, 0.24, z1 - z0 + 1.0), wood('#5a3a22', { repeat: [3, 1] }), [0, ridge - 0.02, (z0 + z1) / 2]);
    add(g, new THREE.CylinderGeometry(0.13, 0.13, z1 - z0 + 1.0, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2), tiles([1, 4]), [0, ridge + 0.17, (z0 + z1) / 2]);
  }
  // Chimney with a little terracotta cap.
  add(g, new THREE.BoxGeometry(0.8, 2.0, 0.8), ochre, [-3, ridge, -10]);
  add(g, new THREE.BoxGeometry(1.0, 0.12, 1.0), new THREE.MeshStandardMaterial({ color: '#b5583a', roughness: 0.7 }), [-3, ridge + 1.05, -10]);
  // Inside the kitchen: its two inner walls, a beamed ceiling.
  add(g, new THREE.BoxGeometry(0.2, HOUSE.floor1, 6.0), inner, [0.1, HOUSE.floor1 / 2, -5]);
  add(g, new THREE.BoxGeometry(x1 - x0, HOUSE.floor1, 0.2), inner, [0, HOUSE.floor1 / 2, -8.1]);
  add(g, new THREE.BoxGeometry(0.02, HOUSE.floor1 - 0.1, 5.64), inner, [x0 + wall + 0.01, HOUSE.floor1 / 2, -5.2]);
  wallWithHoles(g, inner, [x0 + wall, 0.05, z1 - wall - 0.02], [0, HOUSE.floor1 - 0.05, z1 - wall], [
    { a0: KITCHEN_WIN.x - KITCHEN_WIN.w / 2, a1: KITCHEN_WIN.x + KITCHEN_WIN.w / 2, y0: KITCHEN_WIN.y - KITCHEN_WIN.h / 2, y1: KITCHEN_WIN.y + KITCHEN_WIN.h / 2 },
  ]);
  for (let x = x0 + 0.8; x < 0; x += 0.9) add(g, new THREE.BoxGeometry(0.16, 0.2, 6), wood('#4e321e', { repeat: [3, 1] }), [x, HOUSE.floor1 - 0.2, -5]);
  // The attic's inner face of the gable and of the back wall, pale and old.
  add(g, new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape([new THREE.Vector2(x0 + 0.4, attic), new THREE.Vector2(x1 - 0.4, attic), new THREE.Vector2(0, ridge - 0.25)]); return s; })(), { depth: 0.02, bevelEnabled: false }), inner, [0, 0, z0 + wall + 0.01]);
  return g;
}

/* ----------------------------------------------------------- the attic's junk --- */

/** An old trunk with brass corners. */
function trunk(parent, at, rot, colour = '#5a3a2a', size = [0.9, 0.5, 0.5]) {
  const t = new THREE.Group(); t.position.copy(at); t.rotation.y = rot; parent.add(t);
  const [w, h, d] = size;
  add(t, new THREE.BoxGeometry(w, h * 0.7, d), paint(colour, { rough: 0.65, coat: 0.1, grime: 0.5 }), [0, h * 0.35, 0]);
  add(t, new THREE.CylinderGeometry(d / 2, d / 2, w, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), paint(colour, { rough: 0.65, coat: 0.1, grime: 0.5 }), [0, h * 0.7, 0]).scale.set(1, 0.6, 1);
  const brass = metal('#b8913e', 0.35);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(t, new THREE.BoxGeometry(0.06, h * 0.7, 0.06), brass, [sx * (w / 2 - 0.02), h * 0.35, sz * (d / 2 - 0.02)]);
  for (const sx of [-0.3, 0.3]) add(t, new THREE.BoxGeometry(0.05, 0.02, d + 0.02), brass, [sx * w, h * 0.7, 0]);
  return t;
}
/** A wicker-covered wine demijohn (damigiana): green glass, a straw jacket round its belly. */
function demijohn(parent, at, colour = '#2f7a46', s = 1) {
  const d = new THREE.Group(); d.position.copy(at); d.scale.setScalar(s); parent.add(d);
  add(d, turned([[0, 0], [0.2, 0.02], [0.28, 0.2], [0.27, 0.42], [0.12, 0.6], [0.05, 0.68], [0.055, 0.78], [0, 0.78]]), new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.08, transparent: true, opacity: 0.75, clearcoat: 1 }));
  add(d, turned([[0, 0.0], [0.21, 0.02], [0.29, 0.18], [0.29, 0.3], [0, 0.3]]), new THREE.MeshStandardMaterial({ color: '#c9a25e', roughness: 1, map: burlap().map }));
  return d;
}
/** A wooden chair. */
function chair(parent, at, rot, colour = '#7a4a2a') {
  const c = new THREE.Group(); c.position.copy(at); c.rotation.y = rot; parent.add(c);
  const m = wood(colour, { repeat: [1, 1] });
  add(c, new THREE.BoxGeometry(0.45, 0.04, 0.42), m, [0, 0.46, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(c, new THREE.BoxGeometry(0.04, sz < 0 ? 1.0 : 0.46, 0.04), m, [sx * 0.2, sz < 0 ? 0.5 : 0.23, sz * 0.19]);
  for (let k = 0; k < 3; k++) add(c, new THREE.BoxGeometry(0.42, 0.05, 0.02), m, [0, 0.66 + k * 0.12, -0.19]);
  return c;
}
/** A woven basket. */
function basket(parent, at, colour = '#c7954f', s = 1) {
  const b = new THREE.Group(); b.position.copy(at); b.scale.setScalar(s); parent.add(b);
  add(b, turned([[0, 0], [0.22, 0], [0.26, 0.24], [0.25, 0.25], [0.21, 0.02], [0, 0.02]]), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, map: burlap().map, side: THREE.DoubleSide }));
  add(b, new THREE.TorusGeometry(0.25, 0.012, 6, 24, Math.PI), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.9 }), [0, 0.25, 0]);
  return b;
}

export function buildAttic() {
  const g = new THREE.Group();
  const y = HOUSE.attic;
  reseed(19);
  trunk(g, V(-2.6, y, -4.2), 0.3, '#3f5f8a');
  trunk(g, V(-3.0, y, -6.0), -0.2, '#7a2f2a', [1.0, 0.55, 0.55]);
  trunk(g, V(-2.9, y + 0.56, -6.0), 0.1, '#2f6a52', [0.7, 0.4, 0.4]);
  trunk(g, V(2.8, y, -7.5), -0.5, '#6a4a2a');
  demijohn(g, V(2.3, y, -4.6), '#2f8a52', 1.0);
  demijohn(g, V(2.95, y, -5.2), '#3a6fb0', 0.85);
  demijohn(g, V(-1.6, y, -8.4), '#2f8a52', 1.1);
  chair(g, V(1.9, y, -6.6), 0.9, '#8a5a3a');
  chair(g, V(-1.2, y, -5.4), -2.3, '#5a7a9a').rotation.z = 0.0;
  basket(g, V(-1.7, y, -3.4), '#c7954f', 1.1);
  basket(g, V(2.9, y, -3.6), '#b5803e', 0.9);
  // An old bicycle wheel leaning on a trunk, crates, a stack of tiles, an oil lamp.
  add(g, new THREE.TorusGeometry(0.34, 0.02, 8, 32), new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.6 }), [-2.2, y + 0.36, -4.75]).rotation.y = 0.3;
  for (let k = 0; k < 8; k++) add(g, new THREE.CylinderGeometry(0.004, 0.004, 0.66, 4), metal('#9a9a9a', 0.4), [-2.2, y + 0.36, -4.75]).rotation.set(0, 0.3, (k / 8) * Math.PI);
  for (const [cx, cz, cy] of [[3.0, -9.6, 0], [3.0, -9.6, 0.42], [2.4, -9.8, 0]]) add(g, new THREE.BoxGeometry(0.6, 0.4, 0.45), wood('#b08050', { repeat: [1, 1], coat: 0 }), [cx, y + cy + 0.2, cz]);
  add(g, turned([[0, 0], [0.09, 0], [0.1, 0.08], [0.05, 0.1], [0.06, 0.24], [0.04, 0.3], [0, 0.3]]), metal('#7a6a4a', 0.5), [-2.3, y, -3.0]);
  // Strings of garlic and dried peppers hanging from a rafter, for colour.
  for (let k = 0; k < 5; k++) {
    const x = -1.4 + k * 0.7, z = -6.5 - (k % 2) * 0.6, top = 8.4 - Math.abs(x) * 0.58;
    add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.6, 4), new THREE.MeshStandardMaterial({ color: '#9a8a6a' }), [x, top - 0.3, z]);
    for (let j = 0; j < 6; j++) add(g, new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshStandardMaterial({ color: k % 2 ? '#c8261e' : '#efe6d6', roughness: 0.5 }), [x + (j % 2 ? 0.04 : -0.04), top - 0.1 - j * 0.09, z]).scale.set(1, k % 2 ? 1.8 : 1, 1);
  }
  // Dust in the air: specks lit where the sunbeam crosses them (positions set in the scene).
  return g;
}

/* --------------------------------------------------------------- sack and seeds --- */

/** The old sack: a lumpy burlap bag tied at the neck with string. `spill(p)` tips it over and opens its neck. */
export function buildSack() {
  const s = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.26, 32, 24);
  { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const lump = 1 + 0.08 * Math.sin(x * 21 + z * 13) + 0.05 * Math.sin(y * 17); p.setXYZ(k, x * lump * (y < 0 ? 1.12 : 1 - y * 0.9), y * 1.25, z * lump * (y < 0 ? 1.12 : 1 - y * 0.9)); } geo.computeVertexNormals(); }
  const body = add(s, geo, burlap(), [0, 0.3, 0]);
  const neck = add(s, new THREE.CylinderGeometry(0.05, 0.09, 0.14, 16, 1, true), burlap(), [0, 0.66, 0]);
  neck.material = burlap().clone(); neck.material.side = THREE.DoubleSide;
  const string = add(s, new THREE.TorusGeometry(0.058, 0.009, 6, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8c9a0', roughness: 0.9 }), [0, 0.62, 0]);
  // Old stencilled marks, faded.
  const mark = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.12), new THREE.MeshStandardMaterial({ map: tex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(90,40,20,0.55)'; c.lineWidth = 7; c.strokeRect(20, 20, w - 40, h - 40); c.beginPath(); c.moveTo(40, h / 2); c.lineTo(w - 40, h / 2); c.stroke(); }), transparent: true, roughness: 1, depthWrite: false }));
  mark.position.set(0, 0.28, 0.33); body.add(mark); mark.position.set(0, -0.02, 0.27);
  return Object.assign(s, { body, neck, string });
}

/** Seeds: small shrivelled grains (instanced), grey-brown, `count` of them; the scene places them. */
export function buildSeeds(count = 160, size = 0.012) {
  const geo = new THREE.SphereGeometry(size, 10, 8);
  { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); p.setXYZ(k, x * 0.75 + 0.12 * size * Math.sin(z * 900), y * 0.62, z * 1.6); } geo.computeVertexNormals(); }
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const c = new THREE.Color();
  reseed(101);
  for (let k = 0; k < count; k++) mesh.setColorAt(k, c.set(['#8a7258', '#a08a68', '#6e5a44', '#9a8060', '#b09a72'][k % 5]).multiplyScalar(0.85 + rnd() * 0.3));
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}

/* ------------------------------------------------------------------- the wheat --- */

/** An ear of wheat along +y from its base: two rows of spikelets with long awns. `poulard` is plumper and redder. */
function earGeometry({ len = 0.09, poulard = false, awns = true, low = false } = {}) {
  const parts = [];
  const n = low ? 6 : 9, seg = low ? [5, 4] : [8, 6];
  for (let k = 0; k < n; k++) {
    const y = (k / (n - 1)) * len, side = k % 2 ? 1 : -1, r = len * (poulard ? 0.085 : 0.075) * (1 - 0.35 * (k / n));
    const s = new THREE.SphereGeometry(r, ...seg); s.scale(1, 1.7, 0.8); s.translate(side * r * 0.55, y, 0); parts.push(s);
    const s2 = new THREE.SphereGeometry(r, ...seg); s2.scale(0.8, 1.7, 1); s2.translate(0, y + r * 0.5, side * r * 0.55); parts.push(s2);
    if (awns) { const a = new THREE.CylinderGeometry(len * 0.006, len * 0.011, len * 0.8, 3); a.translate(0, len * 0.4, 0); a.rotateZ(side * 0.25); a.translate(side * r, y + r, 0); parts.push(a); }
  }
  return mergeGeometries(parts.map((p) => p.toNonIndexed ? p.toNonIndexed() : p).map((p) => { p.deleteAttribute('uv'); return p; }));
}
/** One ordinary wheat plant: a gently curved stalk and one ear, `h` tall, as one geometry (for instancing). */
export function wheatStalkGeometry(h = 0.85, low = true) {
  const stalk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.01, h * 0.5, 0), V(0.035, h * 0.93, 0)]), 6, 0.006, 4);
  const ear = earGeometry({ len: 0.14, low }); ear.rotateZ(-0.25); ear.translate(0.035, h * 0.93, 0);
  const leaf = new THREE.PlaneGeometry(0.022, 0.26); leaf.translate(0, 0.11, 0); leaf.rotateZ(-0.6); leaf.translate(0.006, h * 0.35, 0);
  return mergeGeometries([stalk.toNonIndexed(), ear, leaf.toNonIndexed()].map((p) => { if (p.attributes.uv) p.deleteAttribute('uv'); return p; }));
}

/** A field of ordinary wheat (instanced) over a rectangle, with a golden ground under it. */
export function buildField({ x0, x1, z0, z1 }, { density = 7, h = 0.85, colour = '#e2b858', seedN = 3, nearZ = [-6, 22], depth = 8 } = {}) {
  const g = new THREE.Group();
  add(g, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#a8823e', roughness: 1 }), [(x0 + x1) / 2, 0.01, (z0 + z1) / 2], false).receiveShadow = true;
  // Close rows are real stalks; farther away a tall golden "canopy" slab with a noisy top stands in for them.
  const items = [];
  reseed(seedN);
  const near = Math.min(x1, x0 + depth);
  for (let x = x0; x < near; x += 1 / density) for (let z = nearZ[0]; z < nearZ[1]; z += 1 / density) {
    items.push({ at: [x + (rnd() - 0.5) * 0.08, 0, z + (rnd() - 0.5) * 0.08], turn: [(rnd() - 0.5) * 0.12, rnd() * TAU, (rnd() - 0.5) * 0.12], size: 0.85 + rnd() * 0.3, colour: new THREE.Color(colour).multiplyScalar(0.8 + rnd() * 0.35) });
  }
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, side: THREE.DoubleSide });
  const stalks = scatter(g, wheatStalkGeometry(h), mat, items);
  const canopyTex = tex(512, 512, (c, w, hh) => pixels(c, w, hh, (u, v) => { const k = 0.7 + noise(u * 3, v * 3, 5, 8) * 0.5; return [226 * k, 184 * k, 92 * k]; }), { repeat: [6, 6] });
  const canopy = new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.95 });
  // The canopy fills everything that isn't real stalks: beyond them, and either side of their strip.
  add(g, new THREE.BoxGeometry(x1 - near, h * 0.95, z1 - z0), canopy, [(near + x1) / 2, h * 0.475, (z0 + z1) / 2]);
  if (nearZ[0] > z0) add(g, new THREE.BoxGeometry(near - x0, h * 0.95, nearZ[0] - z0), canopy, [(x0 + near) / 2, h * 0.475, (z0 + nearZ[0]) / 2]);
  if (nearZ[1] < z1) add(g, new THREE.BoxGeometry(near - x0, h * 0.95, z1 - nearZ[1]), canopy, [(x0 + near) / 2, h * 0.475, (nearZ[1] + z1) / 2]);
  return Object.assign(g, { stalks, items });
}

const POULARD = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide, vertexColors: false });

/**
 * The miracle wheat: one tall stalk whose head branches into seven ears (poulard wheat's branched spike), built so
 * it can grow: grow(p) 0 nothing .. 1 full height; ears(q) 0 none .. 1 all seven out; ripe(r) green to gold.
 * Height `h` to the head. Its ears are `earList` (centre one first) so the scene can count them.
 */
export function buildMiracleStalk(h = 1.75, { seedN = 1, s = 1 } = {}) {
  const g = new THREE.Group();
  reseed(seedN * 977 + 3);
  const lean = (rnd() - 0.5) * 0.12;
  const green = new THREE.Color('#5aa83a'), gold = new THREE.Color('#e0a83c');
  const stemMat = new THREE.MeshStandardMaterial({ color: green.clone(), roughness: 0.55 });
  const leafMat = new THREE.MeshStandardMaterial({ color: green.clone(), roughness: 0.6, side: THREE.DoubleSide });
  const earMat = new THREE.MeshStandardMaterial({ color: green.clone(), roughness: 0.6 });
  const stem = add(g, new THREE.CylinderGeometry(0.017 * s, 0.024 * s, 1, 10).translate(0, 0.5, 0), stemMat);
  // Nodes on the stem and long leaves.
  const leaves = [];
  for (let k = 0; k < 4; k++) {
    const y = 0.12 + k * 0.22;
    const leafGeo = new THREE.PlaneGeometry(0.045 * s, 0.5 * s, 1, 6).translate(0, 0.25 * s, 0);
    { const lp = leafGeo.attributes.position; for (let j = 0; j < lp.count; j++) { const ly = lp.getY(j) / (0.5 * s); lp.setX(j, lp.getX(j) * (1 - ly * 0.85)); lp.setZ(j, -ly * ly * 0.18 * s); } leafGeo.computeVertexNormals(); }
    const leaf = new THREE.Mesh(leafGeo, leafMat); leaf.castShadow = true;
    leaf.position.set(0, y, 0); leaf.rotation.set(0, k * 2.2 + rnd(), 0.55 + rnd() * 0.25); leaf.userData.y = y; g.add(leaf); leaves.push(leaf);
  }
  // The head: a central ear and six on short branches round it, splaying out and up.
  const head = new THREE.Group(); g.add(head);
  const earList = [];
  for (let k = 0; k < 7; k++) {
    const holder = new THREE.Group(); head.add(holder);
    const ear = new THREE.Mesh(earGeometry({ len: (k === 0 ? 0.3 : 0.24) * s, poulard: true }), earMat); ear.castShadow = true;
    if (k === 0) { holder.position.set(0, 0.0, 0); }
    else { const a = (k / 6) * TAU + 0.3, r = 0.05 * s; holder.position.set(Math.cos(a) * r, (-0.13 + (k % 2) * 0.06) * s, Math.sin(a) * r); holder.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6); }
    holder.add(ear); earList.push(holder);
  }
  let height = h;
  function grow(p) {
    const q = Math.max(0.001, p);
    stem.scale.set(0.6 + 0.4 * q, height * q, 0.6 + 0.4 * q);
    stem.rotation.z = lean * q;
    leaves.forEach((l) => { const show = q * height > l.userData.y * height * 0.6; l.visible = show; l.position.y = l.userData.y * height * q; l.scale.setScalar(Math.min(1, q * 1.5)); });
    head.position.set(-Math.sin(lean * q) * height * q, Math.cos(lean * q) * height * q, 0);
    g.visible = p > 0.002;
  }
  /** c: the centre ear 0..1; sides: the six side ears, each 0..1 (a number for all of them, or a list). */
  function ears(c, sides = c) { earList.forEach((e, k) => { const v = k === 0 ? c : Array.isArray(sides) ? sides[k - 1] : sides; e.scale.setScalar(Math.max(0.0001, Math.min(1.15, v))); }); }
  function ripe(r) { stemMat.color.copy(green).lerp(gold, r * 0.85); leafMat.color.copy(green).lerp(gold, r * 0.7); earMat.color.copy(green).lerp(gold, r); }
  grow(1); ears(1, 1); ripe(0.2);
  return Object.assign(g, { grow, ears, ripe, earList, head, setHeight: (v) => { height = v; } });
}

/** A whole field of grown miracle wheat (instanced, branched heads), for "today". */
export function buildMiracleField({ x0, x1, z0, z1 }, { density = 5, h = 1.55, nearZ = [-6, 22], depth = 9 } = {}) {
  const g = new THREE.Group();
  add(g, new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9a7238', roughness: 1 }), [(x0 + x1) / 2, 0.015, (z0 + z1) / 2], false);
  const parts = [];
  const stalk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0.01, h * 0.5, 0), V(0.03, h, 0)]), 6, 0.011, 4); parts.push(stalk.toNonIndexed());
  for (let k = 0; k < 7; k++) {
    const e = earGeometry({ len: k ? 0.17 : 0.22, poulard: true, awns: true, low: true });
    if (k) { const a = (k / 6) * TAU; e.rotateX(Math.sin(a) * 0.6); e.rotateZ(-Math.cos(a) * 0.6); e.translate(Math.cos(a) * 0.04, -0.1, Math.sin(a) * 0.04); }
    e.translate(0.03, h, 0); parts.push(e);
  }
  const geo = mergeGeometries(parts.map((p) => { if (p.attributes.uv) p.deleteAttribute('uv'); return p; }));
  const items = [];
  reseed(77);
  const near = Math.min(x1, x0 + depth);
  for (let x = x0; x < near; x += 1 / density) for (let z = nearZ[0]; z < nearZ[1]; z += 1 / density) items.push({ at: [x + (rnd() - 0.5) * 0.1, 0, z + (rnd() - 0.5) * 0.1], turn: [(rnd() - 0.5) * 0.1, rnd() * TAU, (rnd() - 0.5) * 0.1], size: 0.9 + rnd() * 0.2, colour: new THREE.Color('#d0902e').multiplyScalar(0.75 + rnd() * 0.3) });
  scatter(g, geo, POULARD, items);
  const canopyTex = tex(512, 512, (c, w, hh) => pixels(c, w, hh, (u, v) => { const k = 0.65 + noise(u * 3, v * 3, 5, 8) * 0.45; return [206 * k, 142 * k, 58 * k]; }), { repeat: [6, 6] });
  const canopy = new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.95 });
  add(g, new THREE.BoxGeometry(x1 - near, h, z1 - z0), canopy, [(near + x1) / 2, h / 2, (z0 + z1) / 2]);
  if (nearZ[0] > z0) add(g, new THREE.BoxGeometry(near - x0, h, nearZ[0] - z0), canopy, [(x0 + near) / 2, h / 2, (z0 + nearZ[0]) / 2]);
  if (nearZ[1] < z1) add(g, new THREE.BoxGeometry(near - x0, h, z1 - nearZ[1]), canopy, [(x0 + near) / 2, h / 2, (nearZ[1] + z1) / 2]);
  return g;
}

/* ------------------------------------------------------------- the yard and land --- */

export function buildLand() {
  const g = new THREE.Group();
  // The yard: packed dirt and gravel round the house; grass beyond; the far plain to the horizon.
  add(g, new THREE.CircleGeometry(1600, 64).rotateX(-Math.PI / 2), patchwork(), [0, -0.05, 0], false).receiveShadow = true;
  add(g, new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2), grass([30, 30]), [-20, -0.02, -10], false).receiveShadow = true;
  add(g, new THREE.PlaneGeometry(28, 26).rotateX(-Math.PI / 2), yardGround(), [0, 0.0, 6], false).receiveShadow = true;
  // A white gravel drive out to the road, lined with cypresses.
  add(g, new THREE.PlaneGeometry(4, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e6dcc6', roughness: 0.95 }), [-3, 0.005, 48], false).receiveShadow = true;
  reseed(301);
  const cypress = turned([[0, 0], [0.5, 0.3], [0.75, 1.5], [0.7, 4], [0.45, 6.5], [0.1, 8.2], [0, 8.4]], 14);
  const cyMat = new THREE.MeshStandardMaterial({ color: '#2f5a2c', roughness: 0.9, normalMap: normalMap(128, (u, v) => noise(u * 3, v * 3, 4, 8), 4, [3, 6]), normalScale: new THREE.Vector2(1.2, 1.2) });
  scatter(g, cypress, cyMat, Array.from({ length: 14 }, (_, k) => ({ at: [k % 2 ? -6 : 0.0, 0, 22 + Math.floor(k / 2) * 6], size: [1, 0.85 + rnd() * 0.3, 1] })));
  // Rows of poplars along the field edges in the distance, and a few big round trees.
  const poplar = turned([[0, 0], [0.2, 2], [1.1, 4], [1.2, 9], [0.7, 14], [0, 15.5]], 12);
  const popMat = new THREE.MeshStandardMaterial({ color: '#3f6e2c', roughness: 0.9, normalMap: normalMap(128, (u, v) => noise(u * 3, v * 3, 4, 8), 4, [3, 6]), normalScale: new THREE.Vector2(1.2, 1.2) });
  const rows = [];
  for (let k = 0; k < 30; k++) rows.push({ at: [-120 + k * 9, 0, -95 - rnd() * 2], size: [1, 0.9 + rnd() * 0.3, 1] });
  for (let k = 0; k < 24; k++) rows.push({ at: [75 + rnd() * 2, 0, -80 + k * 9], size: [1, 0.9 + rnd() * 0.3, 1] });
  for (let k = 0; k < 26; k++) rows.push({ at: [-160 + k * 12, 0, 160 + rnd() * 3], size: [1, 0.9 + rnd() * 0.3, 1] });
  scatter(g, poplar, popMat, rows);
  const round = new THREE.IcosahedronGeometry(3.2, 2);
  const roundMat = new THREE.MeshStandardMaterial({ color: '#3d6a2a', roughness: 0.9, flatShading: false, normalMap: normalMap(128, (u, v) => noise(u * 3, v * 3, 4, 8), 5, [2, 2]), normalScale: new THREE.Vector2(1.5, 1.5) });
  const trees = [[-22, -18], [-26, 8], [16, -26], [-18, 26], [32, 52]].map(([x, z]) => ({ at: [x, 4.6, z], size: [1.2, 1.0, 1.2] }));
  scatter(g, round, roundMat, trees);
  for (const [x, z] of [[-22, -18], [-26, 8], [16, -26], [-18, 26], [32, 52]]) add(g, new THREE.CylinderGeometry(0.25, 0.35, 3.5, 10), new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 0.9 }), [x, 1.75, z]);
  // The Apennines far to the south (beyond the field side), hazy blue, and a soft line of hills.
  const hills = new THREE.Group(); g.add(hills);
  for (let k = 0; k < 9; k++) {
    const m = add(hills, new THREE.ConeGeometry(160 + rnd() * 120, 70 + rnd() * 60, 24, 1), new THREE.MeshStandardMaterial({ color: '#7d93b0', roughness: 1, fog: true }), [-900 + k * 230, 30, -1100 - rnd() * 200], false);
    m.scale.z = 0.5; m.castShadow = false;
  }
  // Farm buildings: a big old barn with a wooden door, hay bales, a red tractor, a wooden cart, a vegetable plot.
  {
    const barn = new THREE.Group(); barn.position.set(-16, 0, -6); g.add(barn);
    const brick = brickWall([5, 3]);
    add(barn, new THREE.BoxGeometry(10, 6, 9), brick, [0, 3, 0]);
    // The east side: an open portico of three tall brick arches (a fienile), hay stacked inside, pale stone trim.
    const dark = new THREE.MeshStandardMaterial({ color: '#2a1c14', roughness: 1 });
    const stone = new THREE.MeshStandardMaterial({ color: '#efe4cc', roughness: 0.8 });
    for (const az of [-2.9, 0, 2.9]) {
      const arch = new THREE.Shape(); arch.moveTo(-1.0, 0); arch.lineTo(1.0, 0); arch.lineTo(1.0, 3.4); arch.absarc(0, 3.4, 1.0, 0, Math.PI, false); arch.lineTo(-1.0, 0);
      const hole = add(barn, new THREE.ShapeGeometry(arch, 24), dark, [5.02, 0.02, az], false); hole.rotation.y = Math.PI / 2;
      const hayFace = add(barn, new THREE.PlaneGeometry(1.9, 2.6), hayMat0(), [5.03, 1.3, az], false); hayFace.rotation.y = Math.PI / 2;
      const trim = add(barn, new THREE.TorusGeometry(1.05, 0.08, 8, 24, Math.PI), stone, [5.06, 3.4, az]); trim.rotation.y = Math.PI / 2;
    }
    for (const pz of [-4.35, -1.45, 1.45, 4.35]) add(barn, new THREE.BoxGeometry(0.3, 6, 0.5), brick, [5.12, 3, pz]);
    add(barn, new THREE.BoxGeometry(0.34, 0.25, 9.2), stone, [5.12, 5.85, 0]);
    const roofL = add(barn, new THREE.BoxGeometry(6, 0.16, 10), tiles([4, 7]), [-2.6, 7.0, 0]); roofL.rotation.z = 0.42;
    const roofR = add(barn, new THREE.BoxGeometry(6, 0.16, 10), tiles([4, 7]), [2.6, 7.0, 0]); roofR.rotation.z = -0.42;
    add(barn, new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-5, 6), new THREE.Vector2(5, 6), new THREE.Vector2(0, 8.2)]), { depth: 0.3, bevelEnabled: false }), brick, [0, 0, 4.2]);
    add(barn, new THREE.BoxGeometry(3.6, 4, 0.12), wood('#7a5030', { repeat: [2, 2] }), [1.5, 2, 4.52]);
    for (let k = 0; k < 6; k++) add(barn, new THREE.BoxGeometry(0.03, 4, 0.14), wood('#5a3a20'), [-0.25 + k * 0.7, 2, 4.53]);
    // Arched brick vents.
    for (const vx of [-3.5, -2]) add(barn, new THREE.BoxGeometry(0.7, 1.2, 0.1), new THREE.MeshStandardMaterial({ color: '#3a2218', roughness: 1 }), [vx, 4.2, 4.52]);
  }
  const hay = new THREE.CylinderGeometry(0.75, 0.75, 1.2, 24).rotateZ(Math.PI / 2);
  const hayMat = hayMat0();
  scatter(g, hay, hayMat, [{ at: [-12, 0.75, 3] }, { at: [-10.6, 0.75, 3.4], turn: [0, 0.3, 0] }, { at: [-11.3, 1.95, 3.2], turn: [0, 0.15, 0] }, { at: [-13.2, 0.75, 5.0], turn: [0, 1.2, 0] }]);
  return g;
}

/** An old red tractor, rounded and toy-like but detailed: bonnet, exhaust, big rear wheels with treads. */
export function buildTractor() {
  const t = new THREE.Group();
  const red = paint('#c8281e', { rough: 0.35, coat: 0.6, grime: 0.3 });
  const tyre = new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.85 });
  const rim = paint('#f0c020', { rough: 0.4, coat: 0.4 });
  add(t, new THREE.BoxGeometry(0.9, 0.7, 2.0), red, [0, 1.0, 0.5]).geometry.translate(0, 0, 0);
  add(t, new THREE.CylinderGeometry(0.42, 0.42, 1.6, 20).rotateX(Math.PI / 2), red, [0, 1.1, 0.7]);
  add(t, new THREE.BoxGeometry(1.2, 0.5, 0.9), red, [0, 1.1, -0.7]);
  add(t, new THREE.CylinderGeometry(0.05, 0.05, 0.8, 10), metal('#2a2a2a', 0.5), [0.25, 1.75, 1.1]);
  add(t, new THREE.BoxGeometry(0.5, 0.08, 0.45), new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.6 }), [0, 1.62, -0.75]);
  add(t, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 8).rotateX(-0.5), metal('#333', 0.4), [0, 1.65, -0.25]);
  add(t, new THREE.TorusGeometry(0.17, 0.025, 8, 20).rotateX(-0.6), new THREE.MeshStandardMaterial({ color: '#111' }), [0, 1.9, -0.1]);
  for (const sx of [-1, 1]) {
    const big = add(t, new THREE.CylinderGeometry(0.78, 0.78, 0.38, 28).rotateZ(Math.PI / 2), tyre, [sx * 0.85, 0.78, -0.7]);
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; add(big, new THREE.BoxGeometry(0.4, 0.07, 0.12), tyre, [0, Math.cos(a) * 0.79, Math.sin(a) * 0.79]).rotation.x = -a; }
    add(t, new THREE.CylinderGeometry(0.45, 0.45, 0.4, 24).rotateZ(Math.PI / 2), rim, [sx * 0.86, 0.78, -0.7]);
    add(t, new THREE.CylinderGeometry(0.42, 0.42, 0.25, 22).rotateZ(Math.PI / 2), tyre, [sx * 0.6, 0.42, 1.25]);
    add(t, new THREE.CylinderGeometry(0.22, 0.22, 0.27, 18).rotateZ(Math.PI / 2), rim, [sx * 0.6, 0.42, 1.25]);
    add(t, new THREE.BoxGeometry(0.42, 0.06, 1.1), red, [sx * 0.85, 1.6, -0.7]);
  }
  add(t, new THREE.SphereGeometry(0.08, 12, 10), lamp('#fff2c8', 0.6), [0.3, 1.25, 1.52]);
  add(t, new THREE.SphereGeometry(0.08, 12, 10), lamp('#fff2c8', 0.6), [-0.3, 1.25, 1.52]);
  return t;
}

/** The manure pile: a rounded heap with a pitchfork stuck in it, straw at its foot, low boards behind. */
export function buildPile() {
  const g = new THREE.Group(); g.position.copy(PILE);
  const geo = new THREE.SphereGeometry(2.0, 48, 24, 0, TAU, 0, Math.PI / 2);
  { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const bump = 1 + 0.07 * noise(x * 0.4 + 3, z * 0.4 + 5, 3, 4) + 0.05 * Math.sin(x * 4) * Math.sin(z * 5); p.setXYZ(k, x * bump, (y / 2.0) * PILE_TOP * (0.9 + 0.2 * noise(x * 0.3, z * 0.3, 2, 4)), z * bump); } geo.computeVertexNormals(); }
  add(g, geo, manure());
  // Straw scattered at its foot.
  reseed(55);
  const strawItems = Array.from({ length: 140 }, () => { const a = rnd() * TAU, r = 1.9 + rnd() * 1.2; return { at: [Math.cos(a) * r, 0.02, Math.sin(a) * r], turn: [Math.PI / 2, 0, rnd() * TAU], size: [1, 0.6 + rnd() * 0.8, 1] }; });
  scatter(g, new THREE.CylinderGeometry(0.006, 0.006, 0.3, 4), new THREE.MeshStandardMaterial({ color: '#e2c070', roughness: 0.9 }), strawItems, false);
  // Old boards behind it and a pitchfork.
  for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(5.2, 0.22, 0.06), wood('#7a6048', { repeat: [3, 1], coat: 0 }), [0, 0.15 + k * 0.25, -2.3]);
  for (const x of [-2.5, 0, 2.5]) add(g, new THREE.BoxGeometry(0.1, 1.1, 0.1), wood('#6a5038', { coat: 0 }), [x, 0.55, -2.3]);
  const fork = new THREE.Group(); fork.position.set(-1.2, 0.9, -0.4); fork.rotation.set(0.25, 0, 0.35); g.add(fork);
  add(fork, new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8), wood('#9a6a3a'), [0, 0.7, 0]);
  for (const x of [-0.05, 0, 0.05]) add(fork, new THREE.CylinderGeometry(0.006, 0.004, 0.3, 6), metal('#8a8a8a', 0.4), [x, -0.15, 0]);
  return g;
}

/** The pergola beside the house: posts and beams under a vine, a table with books, a bench. */
export function buildPergola() {
  const g = new THREE.Group(); g.position.copy(PERGOLA);
  const w = wood('#6a4a2e', { repeat: [1, 2], coat: 0.2 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.CylinderGeometry(0.07, 0.08, 2.6, 10), w, [sx * 1.8, 1.3, sz * 1.5]);
  for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(3.9, 0.14, 0.12), w, [0, 2.62, sz * 1.5]);
  for (let k = 0; k < 6; k++) add(g, new THREE.BoxGeometry(0.1, 0.1, 3.4), w, [-1.75 + k * 0.7, 2.72, 0]);
  // The vine: clumps of leaves over the beams, a few bunches of grapes.
  reseed(808);
  // Vine leaves: soft, flattened clumps, many shades of green, hanging a little over the edges.
  const leafGeo = new THREE.IcosahedronGeometry(0.16, 2).scale(1, 0.45, 1);
  const leafs = Array.from({ length: 320 }, () => { const x = (rnd() - 0.5) * 4.3, z = (rnd() - 0.5) * 3.7, edge = Math.max(Math.abs(x) / 2.15, Math.abs(z) / 1.85); return { at: [x, 2.82 + rnd() * 0.22 - Math.max(0, edge - 0.85) * 1.2, z], turn: [(rnd() - 0.5) * 0.8, rnd() * 6, (rnd() - 0.5) * 0.8], size: 0.6 + rnd() * 0.7, colour: new THREE.Color(['#3f7a2c', '#5a9a38', '#2f6424', '#6aa846', '#4a8a30'][Math.floor(rnd() * 5)]) }; });
  scatter(g, leafGeo, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, normalMap: normalMap(128, (u, v) => noise(u * 4, v * 4, 4, 8), 4, [2, 2]), normalScale: new THREE.Vector2(0.8, 0.8) }), leafs);
  for (let k = 0; k < 7; k++) { const gx = (rnd() - 0.5) * 3.2, gz = (rnd() - 0.5) * 2.6; for (let j = 0; j < 9; j++) add(g, new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#5a2a6a', roughness: 0.3, clearcoat: 0.6 }), [gx + (j % 3 - 1) * 0.05, 2.6 - Math.floor(j / 3) * 0.06, gz + ((j * 7) % 3 - 1) * 0.03]); }
  // Table and bench.
  const tw = wood('#9a6a3e', { repeat: [2, 1], coat: 0.4 });
  add(g, new THREE.BoxGeometry(2.0, 0.07, 0.95), tw, [0, 0.78, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(0.07, 0.78, 0.07), tw, [sx * 0.9, 0.39, sz * 0.4]);
  add(g, new THREE.BoxGeometry(1.9, 0.06, 0.35), tw, [0, 0.46, 0.85]);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.06, 0.46, 0.3), tw, [sx * 0.85, 0.23, 0.85]);
  // A checked tablecloth runner.
  add(g, new THREE.BoxGeometry(1.0, 0.005, 0.96), new THREE.MeshStandardMaterial({ map: tex(128, 128, (c, ww, hh) => { c.fillStyle = '#f4f0e6'; c.fillRect(0, 0, ww, hh); c.fillStyle = 'rgba(40,90,170,0.55)'; for (let k = 0; k < ww; k += 32) { c.fillRect(k, 0, 16, hh); c.fillRect(0, k, ww, 16); } }, { repeat: [3, 3] }), roughness: 0.9 }), [0, 0.818, 0]);
  return g;
}

/** A book: closed (a block with a coloured cover and pale page edges) or open (two page planes on a spine). */
export function buildBook({ colour = '#2a5a9a', w = 0.17, h = 0.24, d = 0.04, open = false, pages = null } = {}) {
  const b = new THREE.Group();
  const cover = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.55, clearcoat: 0.2 });
  const paper = new THREE.MeshStandardMaterial({ color: '#f3ead6', roughness: 0.9 });
  if (!open) {
    add(b, new THREE.BoxGeometry(w, d, h), cover, [0, d / 2, 0]);
    add(b, new THREE.BoxGeometry(w - 0.01, d - 0.008, h - 0.008), paper, [0.006, d / 2, 0]);
    add(b, new THREE.BoxGeometry(0.008, d * 0.2, h * 0.7), new THREE.MeshStandardMaterial({ color: '#e8c060', metalness: 0.8, roughness: 0.3 }), [-w / 2 - 0.001, d * 0.6, 0]);
    return b;
  }
  // Open: covers flat, pages curving up a little from the spine.
  for (const sx of [-1, 1]) {
    add(b, new THREE.BoxGeometry(w, 0.006, h), cover, [sx * (w / 2 + 0.003), 0.003, 0]);
    const g = new THREE.PlaneGeometry(w - 0.01, h - 0.012, 12, 1);
    { const p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), u = (x + (w - 0.01) / 2) / (w - 0.01); const fromSpine = sx > 0 ? u : 1 - u; p.setZ(k, 0.012 * Math.sin(Math.PI * Math.min(1, fromSpine * 1.6)) * (1 - fromSpine * 0.5)); } g.computeVertexNormals(); }
    g.rotateX(-Math.PI / 2);
    const pageMat = pages ? new THREE.MeshStandardMaterial({ map: pages[sx > 0 ? 1 : 0], roughness: 0.9 }) : paper;
    const page = add(b, g, pageMat, [sx * (w / 2), 0.012, 0]);
    add(b, new THREE.BoxGeometry(w - 0.01, 0.01, h - 0.012), paper, [sx * (w / 2), 0.008, 0]);
    if (sx > 0) b.userData.right = page; else b.userData.left = page;
  }
  return b;
}

/** Lines of grey "text" for a page that isn't read, with an optional heading. */
export function pageTexture({ heading = '', body = 18, picture = null, quote = '' } = {}) {
  return tex(512, 720, (c, w, h) => {
    c.fillStyle = '#f5ecd6'; c.fillRect(0, 0, w, h);
    const grad = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.75); grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(120,80,30,0.25)'); c.fillStyle = grad; c.fillRect(0, 0, w, h);
    let y = 70;
    if (heading) { c.fillStyle = '#7a1e1e'; c.font = 'bold 46px Georgia, serif'; c.textAlign = 'center'; c.fillText(heading, w / 2, y); y += 40; c.fillStyle = '#7a1e1e'; c.fillRect(w * 0.3, y - 18, w * 0.4, 3); y += 20; }
    if (picture) { picture(c, w, y, h); y += 330; }
    if (quote) {
      c.fillStyle = '#2a1a10'; c.font = 'italic 34px Georgia, serif'; c.textAlign = 'center';
      const words = quote.split(' '); let line = ''; const lines = [];
      for (const wd of words) { const tryL = line ? `${line} ${wd}` : wd; if (c.measureText(tryL).width > w - 80) { lines.push(line); line = wd; } else line = tryL; }
      lines.push(line); lines.forEach((l, k) => c.fillText(l, w / 2, y + 30 + k * 42)); y += 40 + lines.length * 42;
    }
    c.fillStyle = 'rgba(60,40,25,0.42)';
    for (let k = 0; k < body && y < h - 50; k++, y += 24) c.fillRect(48, y, (w - 96) * (k % 6 === 5 ? 0.55 : 0.92 + 0.08 * Math.sin(k * 3)), 7);
  });
}

/** The page picture: one golden stalk with seven ears, drawn like an old engraving. */
export function drawSevenEars(c, w, y0) {
  const cx = w / 2, base = y0 + 310, top = y0 + 90;
  c.strokeStyle = '#a8761e'; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx, base); c.quadraticCurveTo(cx - 10, (base + top) / 2, cx, top + 40); c.stroke();
  const ear = (x, y, ang, len) => {
    c.save(); c.translate(x, y); c.rotate(ang);
    for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? '#d9a032' : '#c48a22'; c.beginPath(); c.ellipse((k % 2 ? 7 : -7), -k * (len / 7), 9, 14, (k % 2 ? 0.4 : -0.4), 0, TAU); c.fill(); }
    c.strokeStyle = '#c89a40'; c.lineWidth = 1.5; for (let k = 0; k < 7; k++) { c.beginPath(); c.moveTo((k % 2 ? 10 : -10), -k * (len / 7) - 8); c.lineTo((k % 2 ? 22 : -22), -k * (len / 7) - 40); c.stroke(); }
    c.restore();
  };
  ear(cx, top + 40, 0, 95);
  for (let k = 0; k < 6; k++) { const side = k % 2 ? 1 : -1, row = Math.floor(k / 2); ear(cx + side * 14, top + 70 + row * 32, side * (0.45 + row * 0.12), 70); }
  c.strokeStyle = '#4a7a2e'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(cx, base - 60); c.quadraticCurveTo(cx + 60, base - 100, cx + 90, base - 70); c.stroke();
  c.beginPath(); c.moveTo(cx, base - 110); c.quadraticCurveTo(cx - 60, base - 150, cx - 85, base - 115); c.stroke();
}

/* -------------------------------------------------------------------- kitchen --- */

/** The kitchen: a brick wood-fired oven with fire inside, the table with bread, a shelf with the glass dome. */
export function buildKitchen() {
  const g = new THREE.Group();
  // The oven against the west wall: a brick base, a dome, an arched mouth with fire.
  const brickTex = tex(512, 512, (c, w, h) => { c.fillStyle = '#d8cbb4'; c.fillRect(0, 0, w, h); for (let r = 0; r < 16; r++) for (let k = 0; k < 9; k++) { const off = r % 2 ? 28 : 0; const s = 0.8 + noise(k * 0.3, r * 0.2, 2, 8) * 0.4; c.fillStyle = `rgb(${170 * s},${80 * s},${52 * s})`; c.fillRect(k * 58 - off + 2, r * 32 + 2, 54, 28); } }, { repeat: [1.5, 1] });
  const brick = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.9 });
  const oven = new THREE.Group(); oven.position.copy(OVEN); oven.rotation.y = Math.PI / 2; g.add(oven);
  add(oven, new THREE.BoxGeometry(1.6, 0.9, 1.4), brick, [0, 0.45, 0]);
  add(oven, new THREE.SphereGeometry(0.78, 32, 16, 0, TAU, 0, Math.PI / 2), brick, [0, 0.9, -0.05]).scale.set(1, 0.72, 0.9);
  add(oven, new THREE.BoxGeometry(1.0, 0.08, 0.5), new THREE.MeshStandardMaterial({ color: '#d0c0a0', roughness: 0.8 }), [0, 0.93, 0.6]);
  const mouthShape = new THREE.Shape(); mouthShape.moveTo(-0.28, 0); mouthShape.lineTo(0.28, 0); mouthShape.absarc(0, 0, 0.28, 0, Math.PI, false); mouthShape.closePath();
  const fire = add(oven, new THREE.ShapeGeometry(mouthShape), lamp('#ff7a1e', 2.4), [0, 0.95, 0.62], false);
  add(oven, new THREE.TorusGeometry(0.3, 0.05, 8, 20, Math.PI), brick, [0, 0.95, 0.62]);
  const glow = new THREE.PointLight('#ff9a40', 6, 6, 1.6); glow.position.set(0, 1.1, 1.0); oven.add(glow);
  // A wooden peel leaning on it, logs stacked beside.
  add(oven, new THREE.CylinderGeometry(0.02, 0.02, 1.6, 8), wood('#9a6a3a'), [0.75, 0.8, 0.75]).rotation.z = 0.25;
  for (let k = 0; k < 6; k++) add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.5, 8).rotateZ(Math.PI / 2), wood('#6a4a2a', { coat: 0 }), [OVEN.x + 0.4, 0.06 + Math.floor(k / 3) * 0.11, OVEN.z + 1.0 + (k % 3) * 0.13]);
  // The table with bread on a board, a knife, a jug of olive oil, a bowl of tomatoes.
  const tw = wood('#8a5a34', { repeat: [2, 1], coat: 0.3 });
  add(g, new THREE.BoxGeometry(1.8, 0.08, 0.95), tw, [TABLE.x, 0.78, TABLE.z]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(0.08, 0.78, 0.08), tw, [TABLE.x + sx * 0.8, 0.39, TABLE.z + sz * 0.38]);
  const board = add(g, new THREE.CylinderGeometry(0.25, 0.25, 0.03, 32), wood('#b07a48', { coat: 0.2 }), [TABLE.x + 0.2, 0.835, TABLE.z]);
  const loaf = buildLoaf(); loaf.position.set(TABLE.x + 0.2, 0.85, TABLE.z); g.add(loaf);
  const loaf2 = buildLoaf(0.75); loaf2.position.set(TABLE.x - 0.45, 0.82, TABLE.z + 0.15); loaf2.rotation.y = 1; g.add(loaf2);
  add(g, turned([[0, 0], [0.06, 0], [0.07, 0.1], [0.04, 0.2], [0.025, 0.24], [0, 0.24]]), new THREE.MeshPhysicalMaterial({ color: '#a8a040', roughness: 0.1, transparent: true, opacity: 0.8, clearcoat: 1 }), [TABLE.x - 0.6, 0.82, TABLE.z - 0.25]);
  const bowl = add(g, turned([[0, 0], [0.14, 0.0], [0.16, 0.08], [0.15, 0.08], [0.13, 0.01], [0, 0.01]]), new THREE.MeshStandardMaterial({ color: '#2a6ab0', roughness: 0.4, side: THREE.DoubleSide }), [TABLE.x + 0.62, 0.82, TABLE.z - 0.2]);
  for (let k = 0; k < 5; k++) add(bowl, new THREE.SphereGeometry(0.045, 12, 10), new THREE.MeshPhysicalMaterial({ color: '#d8261a', roughness: 0.3, clearcoat: 0.6 }), [Math.cos(k) * 0.06, 0.07 + (k > 3 ? 0.05 : 0), Math.sin(k) * 0.06]);
  // Chairs.
  chair(g, V(TABLE.x - 0.4, 0, TABLE.z + 0.75), Math.PI, '#7a4a2a');
  chair(g, V(TABLE.x + 0.5, 0, TABLE.z - 0.75), 0, '#7a4a2a');
  // The shelf on the west wall, with jars, plates, and the glass dome over the first seeds.
  const shelfW = wood('#6a4428', { repeat: [2, 1] });
  add(g, new THREE.BoxGeometry(0.32, 0.05, 1.6), shelfW, [SHELF.x, SHELF.y - 0.025, SHELF.z]);
  for (const dz of [-0.7, 0.7]) add(g, new THREE.BoxGeometry(0.3, 0.2, 0.04), shelfW, [SHELF.x, SHELF.y - 0.14, SHELF.z + dz]);
  const plateCols = ['#f0e8d8', '#e8c24a', '#3a7ac0'];
  for (let k = 0; k < 3; k++) { const pl = add(g, new THREE.CylinderGeometry(0.13, 0.12, 0.02, 24), new THREE.MeshPhysicalMaterial({ color: plateCols[k], roughness: 0.25, clearcoat: 0.8 }), [SHELF.x + 0.02, SHELF.y + 0.13, SHELF.z + 0.55 + (k - 1) * 0.05]); pl.rotation.z = Math.PI / 2 - 0.15; }
  for (let k = 0; k < 2; k++) add(g, turned([[0, 0], [0.06, 0], [0.065, 0.16], [0.05, 0.18], [0, 0.18]]), new THREE.MeshPhysicalMaterial({ color: k ? '#e8b030' : '#c84a2a', roughness: 0.3, clearcoat: 0.5 }), [SHELF.x, SHELF.y, SHELF.z - 0.55 + k * 0.17]);
  const dome = buildDome(); dome.position.copy(SHELF); g.add(dome);
  return Object.assign(g, { fire, glow, dome, loaf });
}

/** A rustic round loaf: a domed crust with deep score marks and a dusting of flour. */
export function buildLoaf(s = 1) {
  const g = new THREE.Group(); g.scale.setScalar(s);
  const geo = new THREE.SphereGeometry(0.15, 40, 20, 0, TAU, 0, Math.PI / 2);
  { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); const cut = Math.exp(-((x * 0.7 + z * 0.7) ** 2) / 0.0004) * 0.18 + Math.exp(-((x * 0.7 - z * 0.7 + 0.05) ** 2) / 0.0003) * 0.12; p.setXYZ(k, x * 1.08, y * 0.62 * (1 - cut), z); } geo.computeVertexNormals(); }
  const crust = new THREE.MeshPhysicalMaterial({ roughness: 0.6, clearcoat: 0.15, map: tex(256, 256, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.7 + noise(u * 3, v * 3, 4, 8) * 0.5, flour = noise(u * 9, v * 9, 2, 8) > 0.66 ? 1.5 : 1; return [Math.min(255, 176 * k * flour), Math.min(255, 104 * k * flour), Math.min(255, 48 * k * flour)]; })) });
  add(g, geo, crust);
  add(g, new THREE.CircleGeometry(0.16, 32).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a5020', roughness: 0.8 }), [0, 0.001, 0]);
  return g;
}

/** A glass dome on a wooden base, over a small dish of the first seeds and one dried seven-eared stalk. */
export function buildDome() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.15, 0.16, 0.035, 32), wood('#5a3420', { coat: 0.7 }), [0, 0.018, 0]);
  const dish = add(g, turned([[0, 0], [0.07, 0.0], [0.085, 0.025], [0.08, 0.025], [0.065, 0.006], [0, 0.006]]), new THREE.MeshPhysicalMaterial({ color: '#f2ead8', roughness: 0.3, clearcoat: 0.6, side: THREE.DoubleSide }), [0, 0.036, 0]);
  void dish;
  const seeds = buildSeeds(60, 0.008); g.add(seeds);
  reseed(404);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < 60; k++) { const a = rnd() * TAU, r = Math.sqrt(rnd()) * 0.062; m.compose(V(Math.cos(a) * r, 0.048 + (k % 3) * 0.006, Math.sin(a) * r), q.setFromEuler(e.set(rnd() * 3, rnd() * 3, rnd() * 3)), V(1, 1, 1)); seeds.setMatrixAt(k, m); }
  seeds.instanceMatrix.needsUpdate = true;
  const stalk = buildMiracleStalk(0.24, { seedN: 9, s: 0.38 }); stalk.position.set(0.04, 0.035, -0.05); stalk.rotation.z = -0.08; stalk.ripe(1); stalk.scale.setScalar(1); g.add(stalk);
  const bell = new THREE.MeshPhysicalMaterial({ color: '#eef6ff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2 });
  const glassDome = add(g, turned([[0.135, 0.035], [0.135, 0.26], [0.12, 0.33], [0.08, 0.37], [0.0, 0.385]], 48), bell, [0, 0, 0], false);
  glassDome.renderOrder = 5;
  add(g, new THREE.SphereGeometry(0.018, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#eef6ff', roughness: 0.05, transparent: true, opacity: 0.5, clearcoat: 1 }), [0, 0.395, 0], false);
  return Object.assign(g, { glassDome, stalk });
}

/* --------------------------------------------------------------------- church --- */

/** Stained glass: a colourful pattern of leaded panes in an arched window, drawn to a texture. */
function stainedGlass(seedN = 1) {
  return tex(256, 512, (c, w, h) => {
    const cols = ['#d8302a', '#2a5ad8', '#f0c020', '#2aa04a', '#9a3ad0', '#f07a20', '#30b8d8'];
    let s = seedN * 97 + 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    c.fillStyle = '#222'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { c.fillStyle = cols[Math.floor(r() * cols.length)]; c.fillRect(x + 2, y + 2, 28, 28); }
    // A cross and a halo in the middle.
    c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(w / 2, h * 0.35, 54, 0, TAU); c.fill();
    c.fillStyle = '#f6f0d8'; c.fillRect(w / 2 - 10, h * 0.25, 20, 140); c.fillRect(w / 2 - 50, h * 0.32, 100, 20);
  });
}

export function buildChurch() {
  const g = new THREE.Group(); g.position.copy(CHURCH);
  const W = 14, L = 34, H = 12;
  const wallM = plaster('#e2c9a2', { repeat: [4, 3], seedN: 23, stain: 0.08 });
  const marble = tex(512, 512, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const dark = (x + y) % 2; c.fillStyle = dark ? '#8a2e2a' : '#efe6d6'; c.fillRect(x * 64, y * 64, 64, 64); } c.globalAlpha = 0.15; for (let k = 0; k < 40; k++) { c.strokeStyle = '#888'; c.beginPath(); c.moveTo(Math.random() * w, Math.random() * h); c.lineTo(Math.random() * w, Math.random() * h); c.stroke(); } }, { repeat: [3, 7] });
  add(g, new THREE.BoxGeometry(W, 0.1, L), new THREE.MeshPhysicalMaterial({ map: marble, roughness: 0.25, clearcoat: 0.6 }), [0, -0.05, 0]);
  // Walls: the side walls have tall arched openings for the stained glass.
  const winZ = [-12, -4, 4, 12], winW = 2.0, winY0 = 4.0, winY1 = 9.5;
  for (const sx of [-1, 1]) {
    wallWithHoles(g, wallM, [sx * W / 2 - (sx > 0 ? 0.6 : 0), 0, -L / 2], [sx * W / 2 + (sx < 0 ? 0.6 : 0), H, L / 2], winZ.map((z) => ({ a0: z - winW / 2, a1: z + winW / 2, y0: winY0, y1: winY1 })));
    winZ.forEach((z, k) => {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winY1 - winY0), new THREE.MeshStandardMaterial({ map: stainedGlass(k + (sx > 0 ? 5 : 0)), emissive: '#ffffff', emissiveMap: stainedGlass(k + (sx > 0 ? 5 : 0)), emissiveIntensity: 2.2, roughness: 0.4 }));
      pane.position.set(sx * (W / 2 + 0.3), (winY0 + winY1) / 2, z); pane.rotation.y = -sx * Math.PI / 2; pane.castShadow = false; g.add(pane);
    });
    // Pilasters between windows.
    for (let z = -16; z <= 16; z += 8) add(g, new THREE.BoxGeometry(0.5, H, 0.8), plaster('#f6ecd8', { repeat: [1, 3], seedN: 29 }), [sx * (W / 2 - 0.25), H / 2, z]);
  }
  add(g, new THREE.BoxGeometry(W, H, 0.6), wallM, [0, H / 2, -L / 2]);
  add(g, new THREE.BoxGeometry(W, H, 0.6), wallM, [0, H / 2, L / 2]);
  // A painted barrel vault: deep blue with gold stars.
  const vaultTex = tex(512, 512, (c, w, h) => { c.fillStyle = '#1e3a7a'; c.fillRect(0, 0, w, h); c.fillStyle = '#f0c850'; for (let k = 0; k < 90; k++) { const x = (k * 97) % w, y = (k * 57) % h; c.beginPath(); for (let j = 0; j < 10; j++) { const a = (j / 10) * TAU, r = j % 2 ? 4 : 10; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } }, { repeat: [3, 6] });
  const vault = add(g, new THREE.CylinderGeometry(W / 2, W / 2, L, 32, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: vaultTex, roughness: 0.8, side: THREE.BackSide }), [0, H, 0]);
  vault.rotation.z = 0;
  // The altar at the far end (-z): steps, a table with a white cloth, gold candlesticks with flames, a painted apse.
  add(g, new THREE.BoxGeometry(8, 0.3, 4), new THREE.MeshPhysicalMaterial({ color: '#e8e0d0', roughness: 0.3, clearcoat: 0.5 }), [0, 0.15, -14.5]);
  add(g, new THREE.BoxGeometry(3, 1.0, 1.0), new THREE.MeshStandardMaterial({ color: '#f6f2ea', roughness: 0.8 }), [0, 0.8, -15]);
  add(g, new THREE.BoxGeometry(3.1, 0.25, 1.05), new THREE.MeshStandardMaterial({ color: '#c8302a', roughness: 0.7 }), [0, 1.1, -14.98]);
  const candles = [];
  for (const x of [-1.2, -0.6, 0.6, 1.2]) {
    add(g, turned([[0, 0], [0.08, 0], [0.03, 0.1], [0.025, 0.5], [0.06, 0.55], [0, 0.55]]), metal('#d8a830', 0.25), [x, 1.3, -15]);
    add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.3, 10), new THREE.MeshStandardMaterial({ color: '#f8f4ea', roughness: 0.6 }), [x, 2.0, -15]);
    const f = add(g, new THREE.SphereGeometry(0.03, 8, 8), lamp('#ffb040', 4), [x, 2.2, -15], false); f.scale.y = 1.8; candles.push(f);
  }
  const altarLight = new THREE.PointLight('#ffb060', 18, 14, 1.5); altarLight.position.set(0, 3, -13.5); g.add(altarLight);
  // A golden painted panel behind the altar.
  add(g, new THREE.PlaneGeometry(5, 6), new THREE.MeshStandardMaterial({ map: tex(256, 320, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f0c850'); gr.addColorStop(1, '#b07a20'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#2a4a9a'; c.fillRect(w * 0.3, h * 0.2, w * 0.4, h * 0.6); c.fillStyle = '#f6e8c0'; c.beginPath(); c.arc(w / 2, h * 0.3, 26, 0, TAU); c.fill(); }), roughness: 0.4, metalness: 0.4, emissive: '#3a2a10', emissiveIntensity: 0.3 }), [0, 4.5, -16.65]);
  // Pews: rows either side of the aisle, each with a book ledge on its back.
  const pewW = wood('#5a3420', { repeat: [3, 1], coat: 0.6 });
  // Dark wooden panelling round the walls to shoulder height, with a rail.
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.06, 1.4, L - 0.8), pewW, [sx * (W / 2 - 0.63), 0.7, 0]);
    add(g, new THREE.BoxGeometry(0.12, 0.08, L - 0.8), pewW, [sx * (W / 2 - 0.64), 1.42, 0]);
    for (let z = -L / 2 + 1.2; z < L / 2 - 0.8; z += 1.2) add(g, new THREE.BoxGeometry(0.08, 1.1, 0.05), pewW, [sx * (W / 2 - 0.65), 0.7, z]);
  }
  for (let r = 0; r < 9; r++) for (const sx of [-1, 1]) {
    const pew = new THREE.Group(); pew.position.set(sx * 3.4, 0, -9 + r * 2.2); g.add(pew);
    add(pew, new THREE.BoxGeometry(4.6, 0.07, 0.45), pewW, [0, 0.46, 0]);
    add(pew, new THREE.BoxGeometry(4.6, 0.6, 0.06), pewW, [0, 0.8, 0.25]).rotation.x = -0.12;
    add(pew, new THREE.BoxGeometry(4.6, 0.04, 0.16), pewW, [0, 1.06, 0.33]);
    for (const ex of [-2.3, 2.3]) add(pew, new THREE.BoxGeometry(0.08, 1.0, 0.6), pewW, [ex, 0.5, 0.05]);
  }
  // Coloured light from the windows on the floor: soft quads of colour, and faint beams through the air.
  const patch = (x, z, colour, s = 1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.8 * s, 3.2 * s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(x, 0.02, z); g.add(m); return m; };
  const beams = [];
  winZ.forEach((z, k) => {
    const colour = ['#ff6040', '#4080ff', '#ffd040', '#50e070'][k];
    patch(-2.2, z + 1.4, colour, 1.1); patch(-1.0, z + 0.6, ['#a050ff', '#ff9a30', '#40d0ff', '#ff5070'][k], 0.8);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(-4.2 + 2.0, 3.7, z + 0.8); beam.rotation.set(0.3, 0, 0.7); g.add(beam); beams.push(beam);
  });
  for (const sx of [-1, 1]) for (const z of winZ) { const pl = new THREE.PointLight(['#ffd8a0', '#a0c8ff'][sx > 0 ? 1 : 0], 5, 9, 1.8); pl.position.set(sx * 4.6, 6.5, z); g.add(pl); }
  return Object.assign(g, { candles, beams, W, L, H });
}

/** Plain fertiliser sack (no brand), white with a green band and the word printed on it. */
export function buildFertiliser() {
  const s = new THREE.Group();
  const geo = new THREE.BoxGeometry(0.5, 0.75, 0.22, 6, 8, 3);
  { const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k); p.setZ(k, z * (1 + 0.4 * Math.cos(x * 4) * Math.cos(y * 3))); p.setX(k, x * (1 - 0.08 * Math.abs(y))); } geo.computeVertexNormals(); }
  add(s, geo, new THREE.MeshStandardMaterial({ color: '#c4bfb0', roughness: 0.9 }), [0, 0.375, 0]);
  add(s, new THREE.BoxGeometry(0.47, 0.18, 0.33), new THREE.MeshStandardMaterial({ color: '#2f8a46', roughness: 0.7 }), [0, 0.56, 0]);
  return s;
}

/** Cracked dry earth, a texture of polygonal cracks, for the drought. */
export function crackedEarth() {
  return tex(1024, 1024, (c, w, h) => {
    c.fillStyle = '#c9a06a'; c.fillRect(0, 0, w, h);
    let s = 1234; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const pts = Array.from({ length: 140 }, () => [r() * w, r() * h]);
    c.strokeStyle = '#5a3a1e'; c.lineWidth = 5;
    for (const [x, y] of pts) { for (let k = 0; k < 3; k++) { const [x2, y2] = pts[Math.floor(r() * pts.length)]; if (Math.hypot(x2 - x, y2 - y) < 140) { c.beginPath(); c.moveTo(x, y); c.lineTo((x + x2) / 2 + (r() - 0.5) * 30, (y + y2) / 2 + (r() - 0.5) * 30); c.lineTo(x2, y2); c.stroke(); } } }
  }, { repeat: [4, 4] });
}
