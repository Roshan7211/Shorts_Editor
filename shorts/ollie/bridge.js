/*
 * The places of "A London bus once jumped Tower Bridge", as toys in the Wobbly Bridge's style (a person is about 0.65
 * tall, one unit about 2.8 m):
 *
 *   BRIDGE (origin)    Tower Bridge across the Thames: the river runs along x, the bridge along z (north is -z). The
 *                      road's top is y = 0, the water y = WATER. Two stone towers (centres z = ±TOWER_Z) on piers in
 *                      the river; between them the two bascules (leaves), each hinged at a tower's inner face
 *                      (z = ±HINGE) and meeting in the middle; the two high walkways at y = WALK_Y; the side spans
 *                      hung from curving chains to the shore towers; the banks, with Victorian warehouses, the
 *                      Tower of London, and (in the modern era) the Shard and the City.
 *   ENGINE (x = 400)   the steam engine room under the bridge: boilers, two engines with flywheels, an accumulator.
 *   STAIRS (x = 800)   inside a tower: the spiral stair up to the walkways.
 *
 * `era('victorian' | 'fifties' | 'nineties' | 'modern')` dresses the bridge and the banks for the time: chocolate brown steel
 * and smoking chimneys, then the same with buses' London, then blue and white with glass walkways and towers.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { ripples, stone, windows } from './london.js';

const TAU = Math.PI * 2;
export const ENGINE = new THREE.Vector3(400, 0, 0), STAIRS = new THREE.Vector3(800, 0, 0);
export const WATER = -3.6, HINGE = 11, LEAF = 11, TOWER_Z = 14.2, TOWER_D = 6.4, TOWER_W = 8.4, WALK_Y = 11.6, WALK_H = 2.2;
export const ROAD_W = 4.6, SHORE_Z = 42, WALK_X = [-2.3, 2.3], WALK_W = 1.9;
/** The gate where traffic waits on the north side, and the watchman's hut beside it. */
export const GATE_Z = -(TOWER_Z + TOWER_D / 2) - 1.2;

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const gold = () => new THREE.MeshStandardMaterial({ color: '#e9b84a', metalness: 1, roughness: 0.25 });
const glassMat = (opacity = 0.25) => new THREE.MeshPhysicalMaterial({ color: '#cfe8f4', roughness: 0.05, metalness: 0, transparent: true, opacity, clearcoat: 1, depthWrite: false });

/** Words on a board, drawn once. */
export function board(w, h, bg, lines, { ink = '#14100c', font = 'Montserrat, Arial, sans-serif', border = null } = {}) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    if (border) { g.strokeStyle = border; g.lineWidth = h * 0.06; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
    g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(([text, size, y], k) => { g.font = `800 ${size}px ${font}`; g.fillText(text, w / 2, y ?? (h * (k + 1)) / (lines.length + 1)); });
  });
}

/* ------------------------------------------------------------------ textures --- */

/** The towers' stone: pale Portland blocks over granite, with rows of pointed Gothic windows. */
function towerTex(seed, rows = 3, bays = 3) {
  const tex = canvasTexture(512, 512, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = '#e2dccd'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -14 : 0; x < w; x += 30) { const k = 0.92 + rand() * 0.12; g.fillStyle = `rgb(${226 * k},${220 * k},${205 * k})`; g.fillRect(x + 1, y + 1, 28, 14); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,250,235' : '100,90,70'},${rand() * 0.06})`; g.fillRect(rand() * w, rand() * h, 3, 3); }
    const bw = w / bays, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let b = 0; b < bays; b++) {
      const cx = b * bw + bw / 2, cy = r * rh + rh * 0.55, ww = 40, wh = 92;
      g.fillStyle = '#b9b09a'; g.beginPath(); g.moveTo(cx - ww / 2 - 8, cy + wh / 2 + 6); g.lineTo(cx - ww / 2 - 8, cy - wh / 2 + 14); g.quadraticCurveTo(cx - ww / 2 - 8, cy - wh / 2 - 14, cx, cy - wh / 2 - 30); g.quadraticCurveTo(cx + ww / 2 + 8, cy - wh / 2 - 14, cx + ww / 2 + 8, cy - wh / 2 + 14); g.lineTo(cx + ww / 2 + 8, cy + wh / 2 + 6); g.fill();
      g.fillStyle = '#26323c'; g.beginPath(); g.moveTo(cx - ww / 2, cy + wh / 2); g.lineTo(cx - ww / 2, cy - wh / 2 + 14); g.quadraticCurveTo(cx - ww / 2, cy - wh / 2 - 6, cx, cy - wh / 2 - 20); g.quadraticCurveTo(cx + ww / 2, cy - wh / 2 - 6, cx + ww / 2, cy - wh / 2 + 14); g.lineTo(cx + ww / 2, cy + wh / 2); g.fill();
      g.fillStyle = '#b9b09a'; g.fillRect(cx - 3, cy - wh / 2, 6, wh); g.fillRect(cx - ww / 2, cy + 4, ww, 5);
      g.fillStyle = 'rgba(200,225,240,.25)'; g.fillRect(cx - ww / 2 + 4, cy - wh / 2 + 10, 8, wh - 16);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
const slateTex = (seed = 5) => { const r = rng(seed); const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#4e5662'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 10) for (let x = (y / 10) % 2 ? 8 : 0; x < w; x += 16) { const k = 0.85 + r() * 0.25; g.fillStyle = `rgb(${78 * k},${86 * k},${98 * k})`; g.fillRect(x + 1, y + 1, 14, 8); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const brickTex = (seed, base = [150, 74, 52]) => { const r = rng(seed); const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#6a5a4a'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < w; x += 16) { const k = 0.8 + r() * 0.3; g.fillStyle = `rgb(${base[0] * k},${base[1] * k},${base[2] * k})`; g.fillRect(x + 1, y + 1, 14, 6); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
/** A warehouse front: brick, with rows of small-paned windows and loading doors. */
const wharfTex = (seed, base) => { const r = rng(seed); const t = canvasTexture(256, 256, (g, w, h) => { g.drawImage(brickTex(seed, base).image, 0, 0); for (let y = 18; y < h; y += 40) for (let x = 14; x < w; x += 40) { g.fillStyle = '#2c3640'; g.fillRect(x, y, 18, 24); g.fillStyle = 'rgba(255,240,200,.5)'; if (r() < 0.2) g.fillRect(x + 2, y + 2, 14, 20); g.fillStyle = '#c9b8a0'; g.fillRect(x - 2, y + 24, 22, 3); } g.fillStyle = '#4a3020'; g.fillRect(w / 2 - 12, 0, 24, h); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const asphalt = () => { const r = rng(77); const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#4a4d52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 4000; i++) { const k = 60 + r() * 50; g.fillStyle = `rgba(${k},${k},${k + 4},.5)`; g.fillRect(r() * w, r() * h, 2, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
const webTex = () => canvasTexture(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.6;
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w, Math.sin(a) * h); g.stroke(); }
  for (let r = 20; r < w; r += 22) { g.beginPath(); for (let k = 0; k <= 9; k++) { const a = (k / 9) * Math.PI / 2; const rr = r * (0.92 + 0.08 * Math.sin(k * 3)); k ? g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.stroke(); }
});

/* ------------------------------------------------------------------ the bridge --- */

/** Steel lattice: a girder `len` long along z, `h` tall, with top and bottom chords, posts and diagonals. */
function lattice(parent, mats, len, h, x, y, z, { bay = 1.1, chord = 0.22, depth = 0.22 } = {}) {
  const [main, trim] = mats;
  put(parent, new THREE.BoxGeometry(depth, chord, len), main, x, y + h - chord / 2, z);
  put(parent, new THREE.BoxGeometry(depth, chord, len), main, x, y + chord / 2, z);
  const n = Math.round(len / bay), step = len / n;
  for (let k = 0; k <= n; k++) put(parent, new THREE.BoxGeometry(depth * 0.8, h, 0.12), main, x, y + h / 2, z - len / 2 + k * step);
  const diag = Math.hypot(step, h - chord * 2);
  for (let k = 0; k < n; k++) { const m = put(parent, new THREE.BoxGeometry(depth * 0.6, diag, 0.08), trim, x, y + h / 2, z - len / 2 + (k + 0.5) * step); m.rotation.x = (k % 2 ? 1 : -1) * Math.atan2(step, h - chord * 2); }
}

/** One bascule: a hinge at the tower's inner face, the leaf reaching LEAF towards the middle along its local +z. */
function bascule(mats, road) {
  const hinge = new THREE.Group(), lift = new THREE.Group(); hinge.add(lift);
  const { steel, trim, pave, white } = mats;
  put(lift, new THREE.BoxGeometry(ROAD_W + 1.0, 0.8, LEAF), steel, 0, -0.42, LEAF / 2);
  // The road: asphalt, raised pavements, a dashed line; the steel ribs underneath.
  put(lift, new THREE.BoxGeometry(3.0, 0.04, LEAF - 0.02), road, 0, 0.0, LEAF / 2);
  for (const s of [-1, 1]) put(lift, new THREE.BoxGeometry(0.8, 0.12, LEAF - 0.02), pave, s * 1.9, 0.04, LEAF / 2);
  for (let z = 0.6; z < LEAF - 0.4; z += 1.4) put(lift, new THREE.BoxGeometry(0.08, 0.05, 0.7), white, 0, 0.02, z);
  for (let z = 0.8; z < LEAF; z += 1.8) put(lift, new THREE.BoxGeometry(ROAD_W + 0.6, 0.45, 0.18), steel, 0, -1.0, z);
  // Parapets: lattice rails each side; two lamp posts each side.
  for (const s of [-1, 1]) {
    lattice(lift, [steel, trim], LEAF, 0.7, s * (ROAD_W / 2 + 0.25), 0.0, LEAF / 2, { bay: 0.9, chord: 0.1, depth: 0.12 });
    for (const z of [3, 8.4]) {
      put(lift, new THREE.CylinderGeometry(0.06, 0.09, 1.9, 8), steel, s * (ROAD_W / 2 + 0.25), 0.95, z);
      put(lift, new THREE.BoxGeometry(0.26, 0.34, 0.26), toy('#2a2a2a'), s * (ROAD_W / 2 + 0.25), 2.0, z);
      put(lift, new THREE.BoxGeometry(0.2, 0.24, 0.2), new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd890', emissiveIntensity: 0.5 }), s * (ROAD_W / 2 + 0.25), 2.0, z);
    }
  }
  // The meeting edge: a toothed steel lip.
  put(lift, new THREE.BoxGeometry(ROAD_W + 1.0, 0.85, 0.12), toy('#2a2a2a', { metalness: 0.5 }), 0, -0.42, LEAF - 0.06);
  return { hinge, lift };
}

/** A tower: a pier in the river, four shafts the road passes between, the Gothic upper body, turrets and roofs. */
function tower(mats) {
  const g = new THREE.Group();
  const face = new THREE.MeshStandardMaterial({ map: towerTex(41, 3, 3), roughness: 0.85 });
  const narrow = new THREE.MeshStandardMaterial({ map: towerTex(42, 3, 2), roughness: 0.85 });
  const granite = stone('#a9a49a', 43); granite.map.repeat.set(4, 2);
  const plain = stone('#e2dccd', 44);
  const slate = new THREE.MeshStandardMaterial({ map: slateTex(9), roughness: 0.6 });
  // The pier: granite, with cutwaters pointing up and down the river.
  put(g, new THREE.BoxGeometry(TOWER_W + 1.6, -WATER + 1.2, TOWER_D + 1.6), granite, 0, (WATER - 1.2) / 2, 0);
  for (const s of [-1, 1]) { const c = put(g, new THREE.CylinderGeometry((TOWER_D + 1.6) / 2, (TOWER_D + 1.6) / 2, -WATER + 1.2, 3), granite, s * (TOWER_W / 2 + 0.8), (WATER - 1.2) / 2, 0); c.rotation.y = s > 0 ? 0 : Math.PI; c.scale.x = 0.6; }
  // The four shafts at road level, and the arch over the road.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(1.7, 6.2, 1.7), plain, sx * (TOWER_W / 2 - 0.85), 3.1, sz * (TOWER_D / 2 - 0.85));
  for (const sx of [-1, 1]) put(g, new THREE.BoxGeometry(1.7, 6.2, TOWER_D - 3.4), face, sx * (TOWER_W / 2 - 0.85), 3.1, 0);
  const archShape = new THREE.Shape([new THREE.Vector2(-TOWER_W / 2 + 1.7, 0), new THREE.Vector2(TOWER_W / 2 - 1.7, 0), new THREE.Vector2(TOWER_W / 2 - 1.7, 1.6), new THREE.Vector2(-TOWER_W / 2 + 1.7, 1.6)]);
  const hole = new THREE.Path(); hole.moveTo(-TOWER_W / 2 + 1.7, 0); hole.lineTo(TOWER_W / 2 - 1.7, 0); hole.quadraticCurveTo(TOWER_W / 2 - 1.7, 1.2, 0, 1.25); hole.quadraticCurveTo(-TOWER_W / 2 + 1.7, 1.2, -TOWER_W / 2 + 1.7, 0);
  archShape.holes.push(hole);
  for (const s of [-1, 1]) put(g, new THREE.ExtrudeGeometry(archShape, { depth: 0.6, bevelEnabled: false }), plain, 0, 4.6, s * (TOWER_D / 2) - (s > 0 ? 0.6 : 0));
  put(g, new THREE.BoxGeometry(TOWER_W - 3.4, 1.4, TOWER_D - 1.2), plain, 0, 6.5, 0);
  // The upper body, with its Gothic windows; a string course; the walkway doors on the inner face.
  const H0 = 6.2, H1 = 18.2;
  put(g, new THREE.BoxGeometry(TOWER_W - 1.0, H1 - H0, TOWER_D - 0.6), [narrow, narrow, plain, plain, face, face], 0, (H0 + H1) / 2, 0);
  for (const y of [H0 + 0.1, WALK_Y - 0.25, H1 - 0.1]) put(g, new THREE.BoxGeometry(TOWER_W - 0.6, 0.3, TOWER_D - 0.2), plain, 0, y, 0);
  // Corner turrets: octagonal, with tall slate spires and gold finials.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (TOWER_W / 2 - 0.55), z = sz * (TOWER_D / 2 - 0.55);
    put(g, new THREE.CylinderGeometry(0.95, 1.0, H1 + 1.6 - H0, 8), plain, x, (H0 + H1 + 1.6) / 2, z);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; put(g, new THREE.BoxGeometry(0.26, 0.4, 0.26), plain, x + Math.cos(a) * 0.86, H1 + 1.8, z + Math.sin(a) * 0.86); }
    put(g, new THREE.ConeGeometry(0.95, 3.6, 8), slate, x, H1 + 1.6 + 1.8, z);
    put(g, new THREE.SphereGeometry(0.16, 10, 8), gold(), x, H1 + 1.6 + 3.7, z);
    put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.7, 6), gold(), x, H1 + 1.6 + 4.1, z);
  }
  // The great roof: a steep slate pyramid, dormers, a lantern and a spire.
  const roof = put(g, new THREE.ConeGeometry(TOWER_W / 2 * 1.2, 5.6, 4).rotateY(Math.PI / 4), slate, 0, H1 + 2.8, 0); roof.scale.z = (TOWER_D) / (TOWER_W);
  for (const s of [-1, 1]) { put(g, new THREE.BoxGeometry(1.0, 1.2, 0.8), plain, 0, H1 + 1.2, s * (TOWER_D / 2 - 0.9)); put(g, new THREE.ConeGeometry(0.75, 1.0, 4).rotateY(Math.PI / 4), slate, 0, H1 + 2.2, s * (TOWER_D / 2 - 0.9)); }
  put(g, new THREE.CylinderGeometry(0.5, 0.6, 1.4, 8), plain, 0, H1 + 5.8, 0);
  put(g, new THREE.ConeGeometry(0.55, 2.6, 8), slate, 0, H1 + 7.8, 0);
  put(g, new THREE.SphereGeometry(0.18, 10, 8), gold(), 0, H1 + 9.2, 0);
  const pole = put(g, new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), toy('#e8e8e8'), 0, H1 + 10.3, 0);
  void pole; void mats;
  return g;
}

/** A shore tower at the end of a side span: small, square, with a turret roof. */
function shoreTower() {
  const g = new THREE.Group(), plain = stone('#e2dccd', 46), slate = new THREE.MeshStandardMaterial({ map: slateTex(12), roughness: 0.6 });
  const face = new THREE.MeshStandardMaterial({ map: towerTex(47, 2, 2), roughness: 0.85 });
  for (const s of [-1, 1]) {
    put(g, new THREE.BoxGeometry(1.6, 7.5, 2.6), [face, face, plain, plain, face, face], s * (ROAD_W / 2 + 1.1), 3.75, 0);
    put(g, new THREE.ConeGeometry(1.3, 2.4, 4).rotateY(Math.PI / 4), slate, s * (ROAD_W / 2 + 1.1), 8.7, 0);
    put(g, new THREE.SphereGeometry(0.12, 8, 6), gold(), s * (ROAD_W / 2 + 1.1), 10.0, 0);
  }
  return g;
}

/**
 * Tower Bridge. Returns the group, with:
 *   open(north, south = north)   the leaves' angles, radians (0 down, about 1.45 fully up)
 *   build(p)                     raised out of the river, 0 nothing to 1 finished (piers, towers, then the decks)
 *   walk(p)                      the walkways popping into place, 0..1
 *   era(name)                    'victorian' | 'fifties' | 'modern'
 *   closed(p, webs)              the walkway's gate shut and chained (p), cobwebs grown over it (webs)
 *   gate(p)                      the road gates across the north approach swung shut (p)
 *   flow(t)                      the river moving
 *   leafPoint(side, d, out)      where a point d along a leaf is now (side -1 north, 1 south), and its slope
 */
export function buildBridge() {
  const g = new THREE.Group(), rand = rng(1894);
  const steel = toy('#6b4a36', { roughness: 0.6, metalness: 0.2 }), trim = toy('#8a6a50', { roughness: 0.6 });
  const pave = stone('#cfc8b8', 51); pave.map.repeat.set(1, 8);
  const white = toy('#f2f2ee');
  const roadTex = asphalt(); roadTex.repeat.set(1, 6);
  const road = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 });
  const mats = { steel, trim, pave, white };

  // The river and the banks.
  const normals = ripples(); normals.repeat.set(40, 8);
  const river = put(g, new THREE.PlaneGeometry(700, SHORE_Z * 2 + 4).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4d6f78', roughness: 0.12, normalMap: normals, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.6 }), 0, WATER, 0);
  river.castShadow = false;
  const embank = stone('#bdb3a0', 52); embank.map.repeat.set(60, 1);
  const ground = stone('#cbc2ae', 53); ground.map.repeat.set(40, 6);
  for (const s of [-1, 1]) {
    put(g, new THREE.BoxGeometry(700, -WATER + 0.4, 1.2), embank, 0, (WATER - 0.4) / 2 + 0.2, s * (SHORE_Z + 1.2));
    put(g, new THREE.BoxGeometry(700, 0.4, 70), ground, 0, -0.2, s * (SHORE_Z + 1.8 + 35));
    // Railings along the embankment.
    for (let x = -120; x <= 120; x += 1.2) if (Math.abs(x) > 4) put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.7, 5), toy('#222'), x, 0.35, s * (SHORE_Z + 0.75));
    put(g, new THREE.BoxGeometry(240, 0.06, 0.06), toy('#222'), 0, 0.7, s * (SHORE_Z + 0.75));
  }

  // The towers, the shore towers, the fixed roads through and beside them.
  const towers = [-1, 1].map((s) => { const t = tower(mats); t.position.z = s * TOWER_Z; g.add(t); return t; });
  const shores = [-1, 1].map((s) => { const t = shoreTower(); t.position.z = s * SHORE_Z; g.add(t); return t; });
  const fixed = new THREE.Group(); g.add(fixed);
  const fixedRoad = (z0, z1) => {
    const len = Math.abs(z1 - z0), zc = (z0 + z1) / 2;
    put(fixed, new THREE.BoxGeometry(ROAD_W + 1.0, 0.8, len), steel, 0, -0.42, zc);
    put(fixed, new THREE.BoxGeometry(3.0, 0.04, len), road, 0, 0, zc);
    for (const s of [-1, 1]) put(fixed, new THREE.BoxGeometry(0.8, 0.12, len), pave, s * 1.9, 0.04, zc);
    for (let z = Math.min(z0, z1) + 0.6; z < Math.max(z0, z1) - 0.4; z += 1.4) put(fixed, new THREE.BoxGeometry(0.08, 0.05, 0.7), white, 0, 0.02, z);
  };
  for (const s of [-1, 1]) { fixedRoad(s * HINGE, s * (SHORE_Z + 40)); }
  // Side-span parapets and the curving chains, with hangers down to the deck.
  const chains = new THREE.Group(); g.add(chains);
  const chainMat = steel;
  for (const s of [-1, 1]) for (const sx of [-1, 1]) {
    lattice(chains, [steel, trim], SHORE_Z - (TOWER_Z + TOWER_D / 2), 0.7, sx * (ROAD_W / 2 + 0.25), 0, s * (TOWER_Z + TOWER_D / 2 + SHORE_Z) / 2, { bay: 0.9, chord: 0.1, depth: 0.12 });
    const z0 = s * (TOWER_Z + TOWER_D / 2 - 0.2), z1 = s * (SHORE_Z - 1.0), pts = [];
    for (let k = 0; k <= 20; k++) { const u = k / 20, z = z0 + (z1 - z0) * u; const y = 1.4 + 11.2 * (1 - u) ** 2 * (1 - 0.15 * u) + 4.6 * u ** 3; pts.push(new THREE.Vector3(sx * (ROAD_W / 2 + 0.55), y, z)); }
    put(chains, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.28, 8), chainMat);
    for (let k = 2; k < 20; k += 2) put(chains, new THREE.CylinderGeometry(0.05, 0.05, pts[k].y - 0.4, 5), trim, sx * (ROAD_W / 2 + 0.55), (pts[k].y + 0.4) / 2, pts[k].z);
  }

  // The leaves.
  const leaves = [-1, 1].map((s) => {
    const { hinge, lift } = bascule(mats, road);
    hinge.position.z = s * HINGE;
    if (s > 0) hinge.rotation.y = Math.PI;
    g.add(hinge);
    return { hinge, lift, s };
  });

  // The walkways: lattice girders between the towers; glazed and roofed in the modern era; a glass strip in the
  // east walkway's floor; the gate at the north end of the west one.
  const walks = new THREE.Group(); g.add(walks);
  const glazing = new THREE.Group(), floors = { solid: [], glass: null };
  const span = 2 * HINGE, zc = 0;
  WALK_X.forEach((x, k) => {
    const w = new THREE.Group(); w.position.x = x; walks.add(w);
    for (const sx of [-1, 1]) lattice(w, [steel, trim], span, WALK_H, sx * WALK_W / 2, WALK_Y, zc, { bay: 1.25, chord: 0.24, depth: 0.24 });
    const floorMat = toy('#8f8778', { roughness: 0.8 });
    if (k === 1) {
      for (const [a, b] of [[-HINGE, -3.6], [3.6, HINGE]]) put(w, new THREE.BoxGeometry(WALK_W, 0.3, b - a), floorMat, 0, WALK_Y - 0.15, (a + b) / 2);
      const mid = put(w, new THREE.BoxGeometry(WALK_W, 0.3, 7.2), floorMat, 0, WALK_Y - 0.15, 0); floors.solid.push(mid);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(WALK_W - 0.3, 0.08, 7.2), glassMat(0.18)); glass.position.set(0, WALK_Y - 0.04, 0); w.add(glass); floors.glass = glass;
      // The steel frame of the glass, a grid of thin beams.
      const frame = new THREE.Group(); frame.position.y = WALK_Y - 0.1; w.add(frame); floors.frame = frame;
      for (let z = -3.6; z <= 3.61; z += 1.2) put(frame, new THREE.BoxGeometry(WALK_W - 0.3, 0.1, 0.06), toy('#3a3f45', { metalness: 0.6 }), 0, 0, z);
      for (const sx of [-1, 1]) put(frame, new THREE.BoxGeometry(0.15, 0.1, 7.2), toy('#3a3f45', { metalness: 0.6 }), sx * (WALK_W / 2 - 0.15), 0, 0);
    } else {
      put(w, new THREE.BoxGeometry(WALK_W, 0.3, span), floorMat, 0, WALK_Y - 0.15, 0);
    }
    // Modern: glass panes in the sides, a roof, warm lights inside.
    const gl = new THREE.Group(); gl.position.x = x; glazing.add(gl);
    for (const sx of [-1, 1]) put(gl, new THREE.PlaneGeometry(span, WALK_H - 0.5).rotateY(Math.PI / 2), glassMat(0.16), sx * (WALK_W / 2 - 0.05), WALK_Y + WALK_H / 2, 0).castShadow = false;
    put(gl, new THREE.BoxGeometry(WALK_W + 0.3, 0.25, span), toy('#e8ecef'), 0, WALK_Y + WALK_H + 0.1, 0);
    for (let z = -HINGE + 2; z < HINGE; z += 3) put(gl, new THREE.BoxGeometry(0.5, 0.04, 0.5), new THREE.MeshStandardMaterial({ color: '#fff7e0', emissive: '#ffe8b0', emissiveIntensity: 0.8 }), 0, WALK_Y + WALK_H - 0.05, z);
  });
  g.add(glazing);
  // The gate and its sign, at the north end of the west walkway; and the cobwebs that grow over it.
  const gateGrp = new THREE.Group(); gateGrp.position.set(WALK_X[0], WALK_Y, -HINGE + 0.5); g.add(gateGrp);
  const iron = toy('#1e1e22', { metalness: 0.5, roughness: 0.4 });
  const gateDoor = new THREE.Group(); gateDoor.position.x = -WALK_W / 2 + 0.1; gateGrp.add(gateDoor);
  for (let k = 0; k < 9; k++) put(gateDoor, new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), iron, 0.1 + k * 0.2, 0.9, 0);
  for (const y of [0.2, 1.0, 1.75]) put(gateDoor, new THREE.BoxGeometry(1.75, 0.06, 0.05), iron, 0.9, y, 0);
  const sign = put(gateDoor, new THREE.PlaneGeometry(0.9, 0.4), new THREE.MeshStandardMaterial({ map: board(450, 200, '#f4efe2', [['CLOSED', 120, 104]], { ink: '#b3121b', border: '#b3121b' }), roughness: 0.6 }), 0.9, 1.25, 0.06);
  const chainLinks = new THREE.Group(); gateGrp.add(chainLinks);
  for (let k = 0; k < 8; k++) { const l = put(chainLinks, new THREE.TorusGeometry(0.05, 0.015, 6, 12), toy('#8a8a8a', { metalness: 0.8, roughness: 0.3 }), 0.65 + k * 0.07, 0.95 + Math.sin(k * 0.6) * 0.06, 0.08); l.rotation.y = k % 2 ? Math.PI / 2 : 0; }
  put(chainLinks, new THREE.BoxGeometry(0.14, 0.16, 0.06), gold(), 0.95, 0.82, 0.1);
  const webs = new THREE.Group(); gateGrp.add(webs);
  const webMat = new THREE.MeshBasicMaterial({ map: webTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (const [x, y, rz] of [[-WALK_W / 2 + 0.05, WALK_H - 0.05, -Math.PI / 2], [WALK_W / 2 - 0.05, WALK_H - 0.05, Math.PI], [WALK_W / 2 - 0.05, 0.05, Math.PI / 2], [-WALK_W / 2 + 0.05, 0.05, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0).translate(0.5, 0.5, 0), webMat); m.position.set(x, y, 0.3); m.rotation.z = rz; webs.add(m); }
  // Dust on the walkway floor: grey speckles that thicken with the years.
  const dustMat = new THREE.MeshBasicMaterial({ map: canvasTexture(256, 256, (c, w, h) => { const r = rng(5); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(150,140,125,${0.2 + r() * 0.4})`; c.fillRect(r() * w, r() * h, 2 + r() * 4, 2 + r() * 4); } }), transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Mesh(new THREE.PlaneGeometry(WALK_W - 0.2, span - 1).rotateX(-Math.PI / 2), dustMat); dust.position.set(WALK_X[0], WALK_Y + 0.02, 0); g.add(dust);

  // The road gates across the north approach, and the watchman's hut and warning bell beside them.
  const gates = [-1, 1].map((sx) => { const h = new THREE.Group(); h.position.set(sx * (ROAD_W / 2 - 0.1), 0, GATE_Z); g.add(h); for (let k = 0; k < 6; k++) put(h, new THREE.CylinderGeometry(0.025, 0.025, 1.0, 5), iron, -sx * (0.2 + k * 0.35), 0.5, 0); put(h, new THREE.BoxGeometry(2.1, 0.05, 0.05), iron, -sx * 1.05, 0.95, 0); put(h, new THREE.BoxGeometry(2.1, 0.05, 0.05), iron, -sx * 1.05, 0.15, 0); return h; });
  // On the west pavement, just behind the gate (the deck ends at the parapets, so nothing stands outside them).
  const hut = new THREE.Group(); hut.position.set(-ROAD_W / 2 + 0.38, 0.1, GATE_Z - 2.0); g.add(hut);
  put(hut, new THREE.BoxGeometry(0.75, 1.4, 0.9), toy('#2c4a3a'), 0, 0.7, 0);
  put(hut, new THREE.BoxGeometry(0.9, 0.1, 1.05), toy('#1c2a22'), 0, 1.45, 0);
  put(hut, new THREE.PlaneGeometry(0.6, 0.45), glassMat(0.35), 0.38, 0.95, 0).rotation.y = Math.PI / 2;
  // The bell on an iron bracket, by the hut.
  const bell = new THREE.Group(); bell.position.set(-ROAD_W / 2 - 0.25, 2.4, GATE_Z - 0.6); g.add(bell);
  put(bell, new THREE.BoxGeometry(0.06, 0.06, 0.6), iron, 0, 0.35, 0);
  put(bell, new THREE.CylinderGeometry(0.03, 0.03, 2.8, 6), iron, 0, -1.0, -0.3);
  const bellBody = put(bell, new THREE.LatheGeometry([[0, 0.32], [0.08, 0.32], [0.14, 0.26], [0.17, 0.12], [0.22, 0.0], [0.24, -0.02]].map(([r, y]) => new THREE.Vector2(r, y)), 20), new THREE.MeshStandardMaterial({ color: '#c99a3a', metalness: 0.9, roughness: 0.25 }), 0, 0, 0.2);
  bellBody.material.side = THREE.DoubleSide;

  // The banks: warehouses and their chimneys; the Tower of London to the north-west; the modern city.
  const banks = new THREE.Group(); g.add(banks);
  const smokes = [];
  const puffTex = glowMap();
  for (const s of [-1, 1]) for (let x = -160; x < 160; x += 12) {
    if (Math.abs(x) < 9) continue;
    if (s < 0 && x > -50 && x < -12) continue;
    const h = 5 + rand() * 6, d = 7 + rand() * 3, base = [[150, 74, 52], [130, 90, 70], [165, 110, 80]][Math.floor(rand() * 3)];
    const t = wharfTex(600 + x + s * 1000, base); t.repeat.set(2, Math.max(1, h / 5));
    put(banks, new THREE.BoxGeometry(11, h, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }), x, h / 2, s * (SHORE_Z + 3 + d / 2));
    put(banks, new THREE.BoxGeometry(11.2, 0.3, d + 0.2), toy('#5a4a40'), x, h + 0.15, s * (SHORE_Z + 3 + d / 2));
    if (rand() < 0.45) {
      const cz = s * (SHORE_Z + 3 + d / 2 + 1), cx = x + (rand() - 0.5) * 6;
      put(banks, new THREE.CylinderGeometry(0.4, 0.55, 5, 10), new THREE.MeshStandardMaterial({ map: brickTex(700 + x), roughness: 0.9 }), cx, h + 2.5, cz);
      for (let k = 0; k < 4; k++) { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#8d8a86', transparent: true, opacity: 0.5, depthWrite: false })); p.position.set(cx, h + 5.5, cz); banks.add(p); smokes.push({ p, x: cx, y: h + 5.5, z: cz, k, seed: rand() * 10 }); }
    }
  }
  // The Tower of London, as seen from the river: the White Tower and its four cupolas, the curtain wall.
  const tol = new THREE.Group(); tol.position.set(-32, 0, -(SHORE_Z + 18)); banks.add(tol);
  const keep = stone('#e4dcc8', 61); keep.map.repeat.set(3, 2);
  put(tol, new THREE.BoxGeometry(12, 10, 10), keep, 0, 5, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { put(tol, new THREE.BoxGeometry(2.4, 12.5, 2.4), keep, sx * 5.2, 6.25, sz * 4.2); put(tol, new THREE.LatheGeometry([1.3, 1.4, 1.2, 0.8, 0.35, 0.1, 0].map((r, k) => new THREE.Vector2(r, k * 0.42)), 20), toy('#7d8994', { metalness: 0.35 }), sx * 5.2, 12.5, sz * 4.2); }
  for (const [x0, x1] of [[-14, 14]]) put(tol, new THREE.BoxGeometry(x1 - x0 + 4, 4, 1.4), keep, 0, 2, 9);
  // The modern city: the Shard to the south-west, glass towers and the Gherkin to the north.
  const modern = new THREE.Group(); g.add(modern);
  const shard = put(modern, new THREE.ConeGeometry(6, 52, 4, 1, false, Math.PI / 4), new THREE.MeshPhysicalMaterial({ color: '#a9c4d8', metalness: 0.5, roughness: 0.1, clearcoat: 1 }), -55, 26, SHORE_Z + 40); shard.scale.z = 0.8;
  for (let k = 0; k < 18; k++) {
    const x = -110 + rand() * 170, z = -(SHORE_Z + 40 + rand() * 50), h = 14 + rand() * 26;
    const t = windows(['#b8c2ca', '#c9c2b4', '#9fb0bd'][k % 3], '#2c3e50', 900 + k); t.repeat.set(2, h / 4);
    put(modern, new THREE.BoxGeometry(8 + rand() * 6, h, 8 + rand() * 6), new THREE.MeshStandardMaterial({ map: t, roughness: 0.4, metalness: 0.2 }), x, h / 2, z);
  }
  const gherkin = put(modern, new THREE.SphereGeometry(5, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#5f8fae', metalness: 0.4, roughness: 0.15, clearcoat: 1 }), -10, 14, -(SHORE_Z + 70)); gherkin.scale.set(1, 2.8, 1);
  // Clouds.
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, r); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 16; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const s = 60 + rand() * 60; c.scale.set(s, s / 2, 1); const a = rand() * TAU; c.position.set(Math.cos(a) * 300, 70 + rand() * 60, Math.sin(a) * 300); g.add(c); }

  const BROWN = { steel: '#6b4a36', trim: '#8a6a50' }, BLUE = { steel: '#5f9bc8', trim: '#f2f4f5' };
  const tmp = new THREE.Vector3();
  const self = Object.assign(g, {
    leaves, towers, walks, glazing, gateGrp, hut, bell, bellBody, gates, banks, modern, river,
    open(n, s = n) { leaves[0].lift.rotation.x = -n; leaves[1].lift.rotation.x = -s; },
    build(p) {
      // Piers and towers rise out of the water; then the chains, the side decks, the leaves.
      const part = (a, b) => Math.min(1, Math.max(0, (p - a) / (b - a)));
      towers.forEach((t, k) => { const q = part(0.0 + k * 0.08, 0.5 + k * 0.08); t.scale.y = Math.max(1e-3, q); t.position.y = (1 - q) * WATER; t.visible = q > 0; });
      shores.forEach((t) => { const q = part(0.3, 0.6); t.scale.y = Math.max(1e-3, q); t.visible = q > 0; });
      const f = part(0.45, 0.75); fixed.visible = f > 0; fixed.scale.set(1, 1, Math.max(1e-3, f));
      const c = part(0.6, 0.85); chains.visible = c > 0; chains.scale.set(1, Math.max(1e-3, c), 1);
      leaves.forEach((l, k) => { const q = part(0.7 + k * 0.08, 0.92 + k * 0.08); l.hinge.visible = q > 0; l.lift.scale.set(1, 1, Math.max(1e-3, q)); });
    },
    walk(p) {
      // Grown out from the middle of the span at its own height, not up from the road.
      walks.visible = p > 0;
      const sy = Math.max(1e-3, Math.min(1, p * 1.3)), sz = Math.max(1e-3, p);
      walks.children.forEach((w) => { w.scale.set(1, sy, sz); w.position.y = (1 - sy) * WALK_Y; });
    },
    era(name) {
      // Blue and white from 1977; walkways glazed from 1982; the glass floors from 2014; the Gherkin 2004, the Shard 2012.
      const late = name === 'modern' || name === 'nineties';
      const c = late ? BLUE : BROWN;
      steel.color.set(c.steel); trim.color.set(c.trim);
      glazing.visible = late; modern.visible = late; shard.visible = gherkin.visible = name === 'modern';
      if (floors.glass) { floors.glass.visible = name === 'modern'; floors.frame.visible = name === 'modern'; floors.solid.forEach((m) => { m.visible = name !== 'modern'; }); }
      smokes.forEach(({ p }) => { p.visible = name === 'victorian'; });
      hut.visible = bell.visible = name === 'fifties';
    },
    closed(p, w = 0) {
      gateGrp.visible = p > 0;
      gateDoor.rotation.y = -(1 - p) * 1.4;
      chainLinks.visible = p > 0.95;
      sign.visible = p > 0.5;
      webs.visible = w > 0; webs.children.forEach((m) => m.scale.setScalar(Math.max(1e-3, w)));
      dustMat.opacity = w * 0.9;
    },
    // Open gates are left out of the picture: swung back, their bars only clutter the shots beside them.
    gate(p) { gates.forEach((h, k) => { h.visible = p > 0; h.rotation.y = (k ? -1 : 1) * (1 - p) * 1.5; }); },
    flow(t) {
      normals.offset.set(t * 0.015, t * 0.004);
      smokes.forEach(({ p, x, y, z, k, seed }) => { const u = ((t * 0.25 + k / 4 + seed) % 1); p.position.set(x + u * 3, y + u * 6, z - u * 1); const s = 1.5 + u * 5; p.scale.set(s, s, 1); p.material.opacity = 0.45 * (1 - u); });
    },
    /** Where a point d along a leaf is now (from its hinge), its height, and the leaf's angle. */
    leafPoint(side, d, out = tmp) {
      const a = -leaves[side < 0 ? 0 : 1].lift.rotation.x;
      return { pos: out.set(0, d * Math.sin(a), side * (HINGE - d * Math.cos(a))), angle: a };
    },
  });
  self.era('victorian'); self.walk(1); self.closed(0); self.gate(0);
  return self;
}

/* ------------------------------------------------------------------ the ships --- */

/**
 * A ship sailing along x: 'tall' a three-masted Victorian sailing ship (white sails), 'barge' a Thames sailing barge
 * (red-brown spritsail). `sway(t)` rocks it on the water. Its waterline is at y = 0 of the group.
 */
export function buildShip(kind = 'tall') {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const tall = kind === 'tall';
  const L = tall ? 10 : 8, B = tall ? 2.4 : 2.2, Hh = tall ? 1.7 : 1.2;
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-L / 2, 0); hullShape.lineTo(L / 2 - 1.4, 0); hullShape.quadraticCurveTo(L / 2, 0, L / 2 + (tall ? 0.4 : 0), Hh); hullShape.lineTo(-L / 2 - 0.2, Hh); hullShape.lineTo(-L / 2, 0);
  const hullGeo = new THREE.ExtrudeGeometry(hullShape, { depth: B, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.4, bevelSegments: 3 }).translate(0, -0.6, -B / 2);
  put(body, hullGeo, toy(tall ? '#1e1e24' : '#2a1e16', { roughness: 0.5 }));
  put(body, new THREE.BoxGeometry(L - 0.4, 0.18, B + 0.7), toy(tall ? '#e8d9b0' : '#8a6a40'), 0, Hh - 0.55, 0);
  if (tall) put(body, new THREE.BoxGeometry(L - 0.2, 0.22, B + 0.85), toy('#f2efe6'), 0, 0.15, 0);
  // The deck, a deckhouse, the wheel.
  put(body, new THREE.BoxGeometry(L - 1, 0.1, B + 0.4), new THREE.MeshStandardMaterial({ color: '#b08a5a', roughness: 0.8 }), 0, Hh - 0.6, 0);
  put(body, new THREE.BoxGeometry(1.6, 0.8, 1.4), toy('#8a5a3a'), -L / 2 + 1.6, Hh - 0.15, 0);
  const sailMat = new THREE.MeshStandardMaterial({ color: tall ? '#f6f0e0' : '#9a3f24', roughness: 0.9, side: THREE.DoubleSide });
  const wood = toy('#6e4a2a', { roughness: 0.8 });
  const sails = [];
  const sailGeo = (w, h, belly) => { const geo = new THREE.PlaneGeometry(w, h, 8, 6); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2); p.setZ(i, belly * (1 - x * x) * (1 - 0.4 * y * y)); } geo.computeVertexNormals(); return geo.rotateY(Math.PI / 2); };
  if (tall) {
    [[-2.8, 11], [0.4, 12.5], [3.4, 10.5]].forEach(([x, h]) => {
      put(body, new THREE.CylinderGeometry(0.09, 0.14, h, 8), wood, x, Hh - 0.6 + h / 2, 0);
      for (let k = 0; k < 3; k++) {
        const y = Hh - 0.6 + 2.6 + k * (h - 3.4) / 3, w = 3.0 - k * 0.6, sh = (h - 3.4) / 3 - 0.25;
        put(body, new THREE.CylinderGeometry(0.05, 0.05, w + 0.3, 6).rotateX(Math.PI / 2), wood, x, y + sh / 2 + 0.1, 0);
        const s = put(body, sailGeo(w, sh, 0.35), sailMat, x + 0.1, y, 0); s.castShadow = true; sails.push(s);
      }
      put(body, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 4), wood, x, Hh + h, 0);
    });
    // Bowsprit and jibs; rigging lines down to the rails.
    put(body, new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6).rotateZ(Math.PI / 2 - 0.2), wood, L / 2 + 1.4, Hh + 0.2, 0);
    const jib = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(2.8, 0), new THREE.Vector2(0, 5)]);
    put(body, new THREE.ShapeGeometry(jib), sailMat, L / 2 - 0.4, Hh + 0.2, 0);
    const line = toy('#3a3026');
    for (const [x, h] of [[-2.8, 11], [0.4, 12.5], [3.4, 10.5]]) for (const s of [-1, 1]) { const top = new THREE.Vector3(x, Hh - 0.6 + h - 0.5, 0), bot = new THREE.Vector3(x - 0.6, Hh - 0.4, s * (B / 2 + 0.3)); const len = top.distanceTo(bot); const m = put(body, new THREE.CylinderGeometry(0.015, 0.015, len, 4), line, (top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2); m.lookAt(top); m.rotateX(Math.PI / 2); }
    // A red ensign at the stern.
    const ens = put(body, new THREE.PlaneGeometry(0.9, 0.5), new THREE.MeshStandardMaterial({ color: '#c8102e', side: THREE.DoubleSide }), -L / 2 - 0.6, Hh + 1.2, 0); ens.rotation.y = Math.PI / 2;
  } else {
    // A barge: one mast, a big spritsail, a topsail, leeboards.
    put(body, new THREE.CylinderGeometry(0.1, 0.14, 10, 8), wood, 1.0, Hh - 0.6 + 5, 0);
    const sprit = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-4.2, 0.3), new THREE.Vector2(-4.4, 6.2), new THREE.Vector2(0, 8.0)]);
    put(body, new THREE.ShapeGeometry(sprit), sailMat, 0.9, Hh - 0.2, 0.05);
    const top = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-1.8, 0), new THREE.Vector2(0, 2.4)]);
    put(body, new THREE.ShapeGeometry(top), sailMat, 0.9, Hh + 7.9, 0.05);
    for (const s of [-1, 1]) put(body, new THREE.BoxGeometry(1.4, 1.6, 0.08), toy('#3a2a1e'), 0.6, 0.3, s * (B / 2 + 0.45));
  }
  return Object.assign(g, { sails, sway(t) { body.rotation.x = Math.sin(t * 1.1) * 0.03; body.rotation.z = Math.sin(t * 0.8 + 1) * 0.015; body.position.y = Math.sin(t * 1.4) * 0.05; } });
}

/* ------------------------------------------------------------------ the engines --- */

/** The engine room: brick walls, two boilers with glowing fireboxes, two engines whose flywheels turn, pipes, a
 * pressure gauge, and the tall accumulator whose weight rises. `run(t, on)` turns it all over. */
export function buildEngine() {
  const g = new THREE.Group(); g.position.copy(ENGINE);
  const brick = new THREE.MeshStandardMaterial({ map: brickTex(81, [140, 70, 50]), roughness: 0.9 }); brick.map.repeat.set(6, 3);
  const tiles = new THREE.MeshStandardMaterial({ map: canvasTexture(256, 256, (c, w, h) => { for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { c.fillStyle = ((x + y) / 32) % 2 ? '#c9b48a' : '#8a3a2a'; c.fillRect(x, y, 32, 32); } }), roughness: 0.6 }); tiles.map.wrapS = tiles.map.wrapT = THREE.RepeatWrapping; tiles.map.repeat.set(8, 6);
  put(g, new THREE.BoxGeometry(18, 0.2, 12), tiles, 0, -0.1, 0);
  put(g, new THREE.BoxGeometry(18, 8, 0.4), brick, 0, 4, -6);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.4, 8, 12), brick, s * 9, 4, 0);
  put(g, new THREE.BoxGeometry(18, 0.4, 12), toy('#3a2a22'), 0, 8, 0);
  // Arched windows high on the back wall, lit from outside.
  for (let k = -3; k <= 3; k += 2) put(g, new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffe2a8', emissiveIntensity: 0.9 }), k * 2, 5.6, -5.78);
  const green = toy('#2f5a3e', { roughness: 0.35, metalness: 0.3 }), brass = new THREE.MeshStandardMaterial({ color: '#d4a84a', metalness: 0.9, roughness: 0.25 }), red = toy('#a3241c', { roughness: 0.4 }), black = toy('#1d1d1f', { roughness: 0.4, metalness: 0.4 });
  // Boilers, along the back.
  const fires = [];
  for (const x of [-5.5, 5.5]) {
    put(g, new THREE.CylinderGeometry(1.4, 1.4, 4.2, 24).rotateX(Math.PI / 2), black, x, 1.6, -3.6);
    for (const z of [-5, -3.6, -2.2]) put(g, new THREE.TorusGeometry(1.42, 0.06, 6, 24), brass, x, 1.6, z);
    const door = put(g, new THREE.CircleGeometry(0.5, 20), new THREE.MeshStandardMaterial({ color: '#ff8a2a', emissive: '#ff6a10', emissiveIntensity: 1.6 }), x, 1.2, -1.48); fires.push(door);
    put(g, new THREE.CylinderGeometry(0.25, 0.25, 4, 10), black, x, 5.8, -4.2);
  }
  // Two engines: cylinder, piston rod, crank, flywheel.
  const wheels = [], rods = [];
  for (const [x, dir] of [[-3, 1], [3, -1]]) {
    const e = new THREE.Group(); e.position.set(x, 0, 1); g.add(e);
    put(e, new THREE.BoxGeometry(4.2, 0.8, 1.6), green, 0, 0.4, 0);
    put(e, new THREE.CylinderGeometry(0.55, 0.55, 1.8, 20).rotateZ(Math.PI / 2), green, -dir * 1.2, 1.35, 0);
    for (const dx of [-0.9, 0.9]) put(e, new THREE.TorusGeometry(0.56, 0.05, 6, 20).rotateY(Math.PI / 2), brass, -dir * 1.2 + dx, 1.35, 0);
    const wheel = new THREE.Group(); wheel.position.set(dir * 1.6, 1.8, 0); e.add(wheel);
    put(wheel, new THREE.TorusGeometry(1.4, 0.14, 10, 40), red, 0, 0, 0);
    for (let k = 0; k < 6; k++) put(wheel, new THREE.BoxGeometry(0.1, 2.7, 0.1), red, 0, 0, 0).rotation.z = (k / 6) * Math.PI;
    put(wheel, new THREE.CylinderGeometry(0.22, 0.22, 0.3, 14).rotateX(Math.PI / 2), brass, 0, 0, 0);
    const rod = put(e, new THREE.BoxGeometry(2.2, 0.1, 0.1), brass, 0, 1.6, 0.35);
    wheels.push(wheel); rods.push({ rod, dir, e });
    put(e, new THREE.BoxGeometry(0.4, 1.4, 0.3), black, dir * 1.6, 0.7, -0.4);
  }
  // Pipes, a pressure gauge, the accumulator with its rising weight.
  put(g, new THREE.CylinderGeometry(0.16, 0.16, 12, 10).rotateZ(Math.PI / 2), brass, 0, 4.6, -2.4);
  for (const x of [-3, 3]) put(g, new THREE.CylinderGeometry(0.12, 0.12, 3, 10), brass, x, 3.2, -1.2);
  const gauge = new THREE.Group(); gauge.position.set(0, 3.6, -5.7); g.add(gauge);
  put(gauge, new THREE.CylinderGeometry(0.6, 0.6, 0.12, 24).rotateX(Math.PI / 2), brass, 0, 0, 0);
  put(gauge, new THREE.CircleGeometry(0.5, 24), toy('#f6f1e2'), 0, 0, 0.07);
  const needle = put(gauge, new THREE.BoxGeometry(0.04, 0.42, 0.02).translate(0, 0.18, 0), red, 0, 0, 0.09);
  const acc = new THREE.Group(); acc.position.set(7.2, 0, 2.5); g.add(acc);
  put(acc, new THREE.CylinderGeometry(0.5, 0.5, 7.2, 16), black, 0, 3.6, 0);
  const weight = put(acc, new THREE.BoxGeometry(1.8, 1.4, 1.8), toy('#4a4a4e', { metalness: 0.6 }), 0, 1.5, 0);
  const steam = [];
  const puffTex = glowMap();
  for (let k = 0; k < 10; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); g.add(s); steam.push({ s, k, x: k % 2 ? -4.2 : 4.2 }); }
  const lamp = new THREE.PointLight('#ffb070', 30, 14, 1.6); lamp.position.set(0, 2.5, 0); g.add(lamp);
  return Object.assign(g, {
    run(t, on = 1, lift = 0) {
      const a = t * 5 * on;
      wheels.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * a; });
      rods.forEach(({ rod, dir }) => { rod.position.x = dir * 0.3 + Math.cos(a) * 0.6 * dir; rod.rotation.z = Math.sin(a) * 0.08; });
      fires.forEach((f, k) => { f.material.emissiveIntensity = 1.4 + Math.sin(t * 11 + k * 2) * 0.3 + Math.sin(t * 23) * 0.15; });
      needle.rotation.z = 1.2 - on * 1.9 - Math.sin(t * 7) * 0.05 * on;
      weight.position.y = 1.5 + lift * 4.6;
      steam.forEach(({ s, k, x }) => { const u = ((t * 0.7 + k / 10) % 1); s.position.set(x + (k % 3 - 1) * 0.3, 3.0 + u * 3.5, -1.2 + u * 0.6); const sc = 0.6 + u * 2.4; s.scale.set(sc, sc, 1); s.material.opacity = on * 0.55 * (1 - u); });
      lamp.intensity = 26 + Math.sin(t * 13) * 3;
    },
  });
}

/* ------------------------------------------------------------------ the stair --- */

/** Inside a tower: a spiral stair round a stone newel, slit windows, a lamp, about 200 steps winding up out of
 * sight. STEPS of them are built, each `RISE` up and `TURN` round from the last. `stepAt(k)` is where step k is. */
export const RISE = 0.17, TURN = TAU / 18, STEPS = 120;
export function buildStairs() {
  const g = new THREE.Group(); g.position.copy(STAIRS);
  const wall = stone('#8f8472', 91); wall.map.repeat.set(6, 8); wall.side = THREE.BackSide;
  const H = STEPS * RISE + 4;
  put(g, new THREE.CylinderGeometry(2.6, 2.6, H, 40, 1, true), wall, 0, H / 2 - 0.5, 0).castShadow = false;
  put(g, new THREE.CylinderGeometry(0.32, 0.32, H, 16), stone('#bdb4a0', 92), 0, H / 2 - 0.5, 0);
  put(g, new THREE.CylinderGeometry(2.6, 2.6, 0.2, 40), stone('#b8af9a', 93), 0, -0.6, 0);
  const tread = stone('#e6dfcd', 94), nosing = toy('#5a5044', { roughness: 0.9 });
  for (let k = 0; k < STEPS; k++) {
    const s = new THREE.Group(); s.position.y = k * RISE; s.rotation.y = k * TURN; g.add(s);
    put(s, new THREE.BoxGeometry(2.3, RISE, 0.62), tread, 1.45, -RISE / 2, 0);
    // A worn dark nosing on each step's edge, so the steps read one by one.
    put(s, new THREE.BoxGeometry(2.3, 0.04, 0.05), nosing, 1.45, -0.02, -0.3);
  }
  // Slit windows letting the daylight in, every turn and a half.
  for (let k = 8; k < STEPS; k += 14) { const a = k * TURN + 0.6, y = k * RISE + 1.4; const m = put(g, new THREE.PlaneGeometry(0.28, 1.1), new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#fff0c8', emissiveIntensity: 1.2, side: THREE.DoubleSide }), Math.cos(a) * 2.58, y, -Math.sin(a) * 2.58); m.rotation.y = a + Math.PI / 2; m.castShadow = false; }
  for (let k = 20; k < STEPS; k += 40) { const l = new THREE.PointLight('#ffd9a0', 6, 8, 1.6); const a = k * TURN; l.position.set(Math.cos(a) * 1.6, k * RISE + 1.6, -Math.sin(a) * 1.6); g.add(l); }
  return g;
}
/** Where on the stair step k is (its middle, on its tread), in world units, and the way up it faces. */
export function stepAt(k, r = 1.5) {
  const a = k * TURN;
  return { pos: new THREE.Vector3(STAIRS.x + Math.cos(a) * r, k * RISE, STAIRS.z - Math.sin(a) * r), face: a - Math.PI / 2 };
}

/* ------------------------------------------------------------------ the vehicles --- */

/** A 1950s London double-decker, route 78 (its board shows only the number: where it ran to in 1952 is not checked), nose to +z: red, cream band, the cab front right, the open platform at
 * the back left, faces in the windows. The group's origin is on the road between its wheels. `spin(d)` turns the
 * wheels for distance d; `faces(p)` turns the passengers' faces to O. */
export function buildBus() {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const red = toy('#c8102e', { roughness: 0.35, metalness: 0.1 }), cream = toy('#efe6c8'), dark = toy('#1f2328', { roughness: 0.2 }), black = toy('#151515'), chrome = new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 1, roughness: 0.2 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#25303a', roughness: 0.05, clearcoat: 1 });
  const L = 3.0, W = 1.0;
  put(body, new RoundedBoxGeometry(W, 0.8, L, 3, 0.08), red, 0, 0.62, 0);
  put(body, new THREE.BoxGeometry(W + 0.02, 0.1, L - 0.05), cream, 0, 1.06, 0);
  put(body, new RoundedBoxGeometry(W, 0.66, L - 0.1, 4, 0.18), red, 0, 1.43, -0.04);
  // Windows, both decks, both sides; the windscreen and the front upper windows.
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) put(body, new THREE.BoxGeometry(0.02, 0.26, 0.42), glassM, s * (W / 2 + 0.005), 0.82, -1.0 + k * 0.5);
    for (let k = 0; k < 6; k++) put(body, new THREE.BoxGeometry(0.02, 0.26, 0.38), glassM, s * (W / 2 + 0.005), 1.45, -1.15 + k * 0.44);
  }
  put(body, new THREE.BoxGeometry(0.85, 0.26, 0.02), glassM, 0, 1.45, L / 2 - 0.06);
  put(body, new THREE.BoxGeometry(0.42, 0.3, 0.02), glassM, 0.25, 0.86, L / 2 + 0.005);
  // The front: radiator, lamps, bumper; the route board above the windscreen.
  put(body, new THREE.BoxGeometry(0.34, 0.36, 0.04), chrome, -0.2, 0.5, L / 2 + 0.01);
  for (let k = 0; k < 5; k++) put(body, new THREE.BoxGeometry(0.3, 0.02, 0.05), dark, -0.2, 0.38 + k * 0.06, L / 2 + 0.02);
  for (const s of [-1, 1]) put(body, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#fff8e0', emissive: '#fff0b0', emissiveIntensity: 0.6 }), s * 0.36, 0.42, L / 2 + 0.02);
  put(body, new THREE.BoxGeometry(W - 0.1, 0.06, 0.06), black, 0, 0.25, L / 2 + 0.03);
  put(body, new THREE.PlaneGeometry(0.62, 0.17), new THREE.MeshBasicMaterial({ map: board(372, 102, '#141414', [['78', 84, 56]], { ink: '#f4f4f4' }) }), -0.05, 1.22, L / 2 + 0.02);
  // The open platform at the back left, with its pole.
  put(body, new THREE.BoxGeometry(0.45, 0.66, 0.5), dark, -0.3, 0.62, -L / 2 + 0.26);
  put(body, new THREE.CylinderGeometry(0.02, 0.02, 0.66, 6), chrome, -0.48, 0.62, -L / 2 + 0.05);
  // Wheels.
  const wheels = [];
  for (const z of [0.95, -0.85]) for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(s * 0.44, 0.22, z); body.add(w); put(w, new THREE.CylinderGeometry(0.22, 0.22, 0.16, 18).rotateZ(Math.PI / 2), black, 0, 0, 0); put(w, new THREE.CylinderGeometry(0.11, 0.11, 0.17, 12).rotateZ(Math.PI / 2), toy('#b8b8b8', { metalness: 0.6 }), 0, 0, 0); put(w, new THREE.BoxGeometry(0.17, 0.05, 0.05), toy('#7a7a7a'), 0, 0.07, 0); wheels.push(w); }
  // Faces in the windows: passengers, and the driver in his cab.
  const skins = ['#f6d3b3', '#e8b48f', '#c98b62', '#f1c7a0', '#9b6845'], hats = ['#3a2a1e', '#1d3557', '#6a1424', '#2a4a3a'];
  const faces = [];
  const face = (x, y, z, k, side) => { const h = new THREE.Group(); h.position.set(x, y, z); body.add(h); put(h, new THREE.SphereGeometry(0.075, 14, 10), toy(skins[k % skins.length]), 0, 0, 0); put(h, new THREE.CylinderGeometry(0.07, 0.08, 0.05, 12), toy(hats[k % hats.length]), 0, 0.07, 0); const eyes = []; for (const e of [-1, 1]) eyes.push(put(h, new THREE.SphereGeometry(0.011, 6, 4), toy('#111'), side * 0.07, 0.01, e * 0.025)); const mouth = put(h, new THREE.TorusGeometry(0.014, 0.005, 6, 12), toy('#111'), side * 0.072, -0.03, 0); mouth.rotation.y = Math.PI / 2; mouth.visible = false; faces.push({ h, mouth }); return h; };
  let k = 0;
  for (const s of [-1, 1]) { for (const z of [-0.5, 0.5, 1.0]) face(s * 0.36, 0.86, z, k++, s); for (const z of [-0.8, 0.0, 0.9]) face(s * 0.36, 1.48, z, k++, s); }
  const driver = new THREE.Group(); driver.position.set(0.25, 0.82, L / 2 - 0.3); body.add(driver);
  put(driver, new THREE.SphereGeometry(0.085, 16, 12), toy('#f1c7a0'), 0, 0, 0);
  put(driver, new THREE.CylinderGeometry(0.08, 0.09, 0.06, 14), toy('#1f2a3a'), 0, 0.08, 0);
  put(driver, new THREE.BoxGeometry(0.17, 0.02, 0.06), toy('#1f2a3a'), 0, 0.055, 0.07);
  const dEyes = [-1, 1].map((e) => put(driver, new THREE.SphereGeometry(0.014, 6, 4), toy('#111'), e * 0.03, 0.01, 0.075));
  const dMouth = put(driver, new THREE.TorusGeometry(0.018, 0.006, 6, 12), toy('#111'), 0, -0.035, 0.078); dMouth.visible = false;
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return Object.assign(g, {
    body, wheels, driver,
    spin(d) { wheels.forEach((w) => { w.rotation.x = d / 0.22; }); },
    faces(p) { faces.forEach(({ mouth }) => { mouth.visible = p > 0.5; }); dMouth.visible = p > 0.5; dEyes.forEach((e) => e.scale.setScalar(1 + p * 0.6)); },
  });
}

/** A black saloon of a motorcade, nose to +z, with little flags on its front wings (stars and stripes). */
export function buildCar() {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: '#050608', roughness: 0.35, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#1a2026', roughness: 0.05, clearcoat: 1 });
  put(g, new RoundedBoxGeometry(0.8, 0.32, 1.9, 3, 0.08), paint, 0, 0.3, 0);
  put(g, new RoundedBoxGeometry(0.72, 0.28, 1.0, 3, 0.1), paint, 0, 0.56, -0.1);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.02, 0.18, 0.8), glassM, s * 0.365, 0.57, -0.1);
  put(g, new THREE.BoxGeometry(0.62, 0.18, 0.02), glassM, 0, 0.57, 0.41).rotation.x = 0.4;
  for (const z of [0.62, -0.62]) for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14).rotateZ(Math.PI / 2), toy('#111'), s * 0.38, 0.14, z);
  for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff6d8', emissiveIntensity: 1 }), s * 0.27, 0.32, 0.96);
  const flag = canvasTexture(96, 64, (c, w, h) => { for (let k = 0; k < 7; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#b22234'; c.fillRect(0, (k * h) / 7, w, h / 7 + 1); } c.fillStyle = '#3c3b6e'; c.fillRect(0, 0, w * 0.42, h * 0.54); c.fillStyle = '#fff'; for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) c.fillRect(4 + x * 7, 4 + y * 8, 2, 2); });
  for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.01, 0.01, 0.3, 4), toy('#ccc', { metalness: 1 }), s * 0.36, 0.6, 0.85); const f = put(g, new THREE.PlaneGeometry(0.2, 0.13), new THREE.MeshStandardMaterial({ map: flag, side: THREE.DoubleSide }), s * 0.36, 0.69, 0.74); f.rotation.y = Math.PI / 2; }
  return g;
}

/** A horse and a two-wheeled cart, nose to +z, with a driver's bench. `walk(t, k)` moves the horse's legs. */
export function buildCart(coat = '#7a4a2a') {
  const g = new THREE.Group(), horse = new THREE.Group(); horse.position.z = 1.2; g.add(horse);
  const hide = toy(coat, { roughness: 0.7 }), dark = toy('#2a1a10');
  const torso = put(horse, new THREE.CapsuleGeometry(0.22, 0.6, 8, 16).rotateX(Math.PI / 2), hide, 0, 0.75, 0);
  const neck = put(horse, new THREE.CapsuleGeometry(0.11, 0.3, 6, 12), hide, 0, 1.0, 0.42); neck.rotation.x = 0.6;
  const head = put(horse, new THREE.CapsuleGeometry(0.09, 0.26, 6, 12), hide, 0, 1.15, 0.62); head.rotation.x = 1.3;
  for (const s of [-1, 1]) put(horse, new THREE.ConeGeometry(0.03, 0.09, 6), hide, s * 0.05, 1.3, 0.55);
  put(horse, new THREE.BoxGeometry(0.04, 0.3, 0.25), dark, 0, 1.12, 0.38).rotation.x = 0.6;
  const legs = [];
  for (const [x, z] of [[-0.12, 0.3], [0.12, 0.3], [-0.12, -0.3], [0.12, -0.3]]) { const hip = new THREE.Group(); hip.position.set(x, 0.62, z); horse.add(hip); put(hip, new THREE.CapsuleGeometry(0.045, 0.45, 4, 8).translate(0, -0.28, 0), hide, 0, 0, 0); put(hip, new THREE.CylinderGeometry(0.05, 0.055, 0.06, 8), dark, 0, -0.56, 0); legs.push(hip); }
  put(horse, new THREE.CapsuleGeometry(0.04, 0.3, 4, 8), dark, 0, 0.8, -0.5).rotation.x = -0.7;
  const wood = toy('#8a6a40', { roughness: 0.8 });
  put(g, new THREE.BoxGeometry(1.0, 0.35, 1.2), wood, 0, 0.75, -0.2);
  for (const s of [-1, 1]) { put(g, new THREE.TorusGeometry(0.42, 0.04, 6, 20).rotateY(Math.PI / 2), toy('#5a3a20'), s * 0.56, 0.42, -0.2); for (let k = 0; k < 6; k++) put(g, new THREE.BoxGeometry(0.02, 0.8, 0.03), toy('#5a3a20'), s * 0.56, 0.42, -0.2).rotation.x = (k / 6) * Math.PI; }
  for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5).rotateX(Math.PI / 2), wood, s * 0.3, 0.75, 0.75);
  // Barrels in the cart.
  for (const [x, z] of [[-0.25, -0.4], [0.25, -0.4], [0, 0.05]]) put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.4, 14), toy('#7a5030'), x, 1.12, z);
  return Object.assign(g, { walk(t, k = 1) { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 6 + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI / 2 : 0)) * 0.4 * k; }); head.rotation.x = 1.3 + Math.sin(t * 2) * 0.08; } });
}

/* ------------------------------------------------------------------ people's things --- */

/** Victorian dress for one of the toy people: a dark coat, a top hat (or a bonnet and a long skirt). */
export function dressVictorian(d, k) {
  const coats = [['#2a2a34', '#7a1a1a'], ['#3a2a20', '#d8c8a0'], ['#1d2a3a', '#e8e0d0'], ['#4a3a2a', '#2a4a3a'], ['#2f2a3a', '#b38a4a']];
  const [coat, tie] = coats[k % coats.length];
  d.dress(coat, tie);
  if (k % 3 === 2) {
    const bonnet = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 10, 0, TAU, 0, Math.PI * 0.55), toy(['#8a3a4a', '#4a5a8a', '#6a4a8a'][k % 3])); bonnet.position.y = 0.01; bonnet.rotation.x = -0.3; bonnet.castShadow = true; d.head.add(bonnet);
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.32, 16, 1, true), toy(coat)); skirt.position.y = 0.17; skirt.material.side = THREE.DoubleSide; skirt.castShadow = true; d.add(skirt);
  } else {
    const hat = new THREE.Group(); hat.position.y = 0.06; d.head.add(hat);
    const m = toy('#141414', { roughness: 0.35 });
    const crown = shade(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.062, 0.13, 16), m)); crown.position.y = 0.07; hat.add(crown);
    hat.add(shade(new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.012, 20), m)));
  }
  return d;
}

/** A 1950s bus driver's cap and jacket, for the toy dad. */
export function dressDriver(d) {
  d.dress('#2a3346', '#1a1a1a');
  const cap = new THREE.Group(); cap.position.y = 0.055; d.head.add(cap);
  cap.add(shade(new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, 0.05, 16), toy('#1f2a3a'))));
  const peak = shade(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, 0.07), toy('#111'))); peak.position.set(0, -0.02, 0.07); cap.add(peak);
  return d;
}

/** The watchman of 1952: a dark uniform and a peaked cap; he sits in a chair, a newspaper over his face. */
export function buildChair() {
  const g = new THREE.Group(), wood = toy('#7a5a3a', { roughness: 0.8 });
  put(g, new THREE.BoxGeometry(0.42, 0.05, 0.4), wood, 0, 0.3, 0);
  put(g, new THREE.BoxGeometry(0.42, 0.45, 0.05), wood, 0, 0.55, -0.2);
  for (const [x, z] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), wood, x, 0.15, z);
  return g;
}
export function buildNewspaper() {
  const tex = canvasTexture(256, 180, (c, w, h) => { c.fillStyle = '#f1ece0'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; c.font = '800 30px Georgia, serif'; c.textAlign = 'center'; c.fillText('EVENING NEWS', w / 2, 34); c.fillRect(10, 44, w - 20, 3); for (let y = 60; y < h - 8; y += 9) for (let x = 12; x < w - 12; x += 62) c.fillRect(x, y, 52, 3); });
  const m = shade(new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.9 })));
  return m;
}

/** A striped deckchair, a little table, a cup of tea with steam, and the brown pay envelope marked £10. */
export function buildDayOff() {
  const g = new THREE.Group(), wood = toy('#c89a60', { roughness: 0.7 });
  const stripes = canvasTexture(64, 256, (c, w, h) => { for (let x = 0; x < w; x += 16) { c.fillStyle = (x / 16) % 2 ? '#f4efe2' : '#d23a3a'; c.fillRect(x, 0, 16, h); } });
  const chair = new THREE.Group(); g.add(chair);
  for (const s of [-1, 1]) { put(chair, new THREE.BoxGeometry(0.04, 0.04, 0.9), wood, s * 0.26, 0.4, 0).rotation.x = -0.9; put(chair, new THREE.BoxGeometry(0.04, 0.04, 0.6), wood, s * 0.26, 0.22, 0.12).rotation.x = 0.7; }
  const seat = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.9, 1, 8), new THREE.MeshStandardMaterial({ map: stripes, side: THREE.DoubleSide, roughness: 0.8 }));
  const p = seat.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -0.08 * Math.cos((p.getY(i) / 0.45) * Math.PI / 2)); seat.geometry.computeVertexNormals();
  seat.position.set(0, 0.42, -0.02); seat.rotation.x = -0.9 - Math.PI / 2 + Math.PI / 2; seat.rotation.x = -0.65; shade(seat); chair.add(seat);
  const table = new THREE.Group(); table.position.set(0.55, 0, 0.25); g.add(table);
  put(table, new THREE.CylinderGeometry(0.2, 0.2, 0.03, 20), toy('#f4f1ea'), 0, 0.42, 0);
  put(table, new THREE.CylinderGeometry(0.02, 0.03, 0.42, 8), toy('#3a3a3a', { metalness: 0.6 }), 0, 0.21, 0);
  put(table, new THREE.CylinderGeometry(0.045, 0.038, 0.08, 14), toy('#ffffff'), -0.06, 0.475, 0.04);
  put(table, new THREE.CylinderGeometry(0.04, 0.04, 0.005, 14), toy('#a0683a'), -0.06, 0.51, 0.04);
  put(table, new THREE.TorusGeometry(0.022, 0.007, 6, 12), toy('#ffffff'), -0.01, 0.48, 0.04);
  const env = put(table, new THREE.BoxGeometry(0.2, 0.012, 0.12), new THREE.MeshStandardMaterial({ map: board(300, 180, '#c9a46a', [['£10', 96, 96]], { ink: '#3a2410' }), roughness: 0.85 }), 0.06, 0.442, -0.05);
  env.rotation.y = 0.3;
  const steam = [];
  const puffTex = glowMap();
  for (let k = 0; k < 4; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); table.add(s); steam.push({ s, k }); }
  return Object.assign(g, { chair, table, env, steam(t) { steam.forEach(({ s, k }) => { const u = (t * 0.5 + k / 4) % 1; s.position.set(-0.06 + Math.sin(u * 6 + k) * 0.02, 0.53 + u * 0.3, 0.04); s.scale.setScalar(0.05 + u * 0.1); s.material.opacity = 0.5 * (1 - u); }); } });
}

/** A tumbleweed: a loose ball of dry twigs. */
export function buildTumbleweed() {
  const g = new THREE.Group(), m = toy('#a8865a', { roughness: 0.9 }), rand = rng(17);
  for (let k = 0; k < 14; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.16 + rand() * 0.05, 0.008, 4, 18), m); t.rotation.set(rand() * TAU, rand() * TAU, rand() * TAU); t.castShadow = true; g.add(t); }
  return g;
}
