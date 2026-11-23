/*
 * Hammersmith Bridge and the Thames, in metres, for "22,000 cars a day. Now zero.": a Victorian suspension bridge in
 * dark green and gold, its road along x (x = -105 .. +105 over the river, running on over land), the Thames flowing
 * along z. Photographic: physical sky, PBR iron / stone / brick / asphalt from canvas textures, a murky green Thames
 * that mirrors the bridge, brick terraces and plane trees on both banks.
 *
 *   DECK = 8 (road surface), WATER = 0, LAND = 7.8 (the banks), towers at x = +-72, legs at z = +-7.8.
 *   Each tower stands on a stone pier; each leg on a cast-iron pedestal (the "iron feet") whose panel can show a crack.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';
import { TAU, noise, tex, pixels, normalMap, roughMap } from './sky.js';

export const DECK = 8, LAND = 7.8, TX = 72, LEG_Z = 7.8, BANK = 105, TOP = 22;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };

/** Many copies of a shape, as one draw: items = [{at, turn, size, colour}]. */
export function scatter(parent, geometry, material, items, cast = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((it, i) => {
    p.set(...it.at); q.setFromEuler(e.set(...(it.turn ?? [0, 0, 0])));
    s.set(...(Array.isArray(it.size) ? it.size : [it.size ?? 1, it.size ?? 1, it.size ?? 1]));
    m.compose(p, q, s); mesh.setMatrixAt(i, m);
    if (it.colour) mesh.setColorAt(i, c.set(it.colour));
  });
  mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

/** A box whose faces are UV-mapped in metres / unit, so a stone or brick texture keeps its size on any block. */
export function boxM(w, h, d, unit = 4.4) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    const sw = ny > 0.5 ? w : nx > 0.5 ? d : w, sh = ny > 0.5 ? d : h;
    uv.setXY(i, (uv.getX(i) * sw) / unit, (uv.getY(i) * sh) / unit);
  }
  return g;
}

/* ------------------------------------------------------------------ materials --- */

const IRON_NORMAL = normalMap(256, (u, v) => noise(u, v, 4, 16) + noise(u * 3, v * 3, 2, 16) * 0.3, 1.4, [3, 3]);
/** Painted ironwork: the bridge's dark green, with wear in the roughness and a little orange-peel. */
const ironPaint = (colour, rough = 0.42) => new THREE.MeshPhysicalMaterial({ color: colour, roughness: 1, roughnessMap: roughMap(256, rough, 0.3, 6, [3, 3]), normalMap: IRON_NORMAL, normalScale: new THREE.Vector2(0.22, 0.22), metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.9 });
export const GREEN = ironPaint('#1f4a35'), GREEN_DARK = ironPaint('#16352a', 0.5);
export const GOLD = new THREE.MeshPhysicalMaterial({ color: '#dcab3c', metalness: 1, roughness: 0.28, clearcoat: 0.2, envMapIntensity: 1.2 });
/** The iron foot: cast panels with a raised border and rivets, a recessed middle, and rust streaks low down. */
const CAST = (() => {
  const rand = rng(41);
  const map = tex(512, 410, (g, w, h) => {
    g.fillStyle = '#2d4a3a'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 14000; k++) { const v = rand(); g.fillStyle = `rgba(${v < 0.5 ? '10,24,16' : '120,150,125'},${0.05 + rand() * 0.12})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3); }
    g.fillStyle = '#3f6450'; g.fillRect(22, 22, w - 44, 26); g.fillRect(22, h - 48, w - 44, 26); g.fillRect(22, 22, 26, h - 44); g.fillRect(w - 48, 22, 26, h - 44);
    g.fillStyle = '#244035'; g.fillRect(60, 60, w - 120, h - 120);
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 3; g.strokeRect(60, 60, w - 120, h - 120); g.strokeRect(22, 22, w - 44, h - 44);
    for (let x = 46; x < w - 30; x += 44) for (const y of [35, h - 35]) { g.fillStyle = '#5e836c'; g.beginPath(); g.arc(x, y, 6.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.arc(x + 1.5, y + 2, 4, 0, TAU); g.fill(); }
    for (let y = 80; y < h - 40; y += 44) for (const x of [35, w - 35]) { g.fillStyle = '#5e836c'; g.beginPath(); g.arc(x, y, 6.5, 0, TAU); g.fill(); }
    // The gold rosette in the middle of the recessed panel.
    g.fillStyle = '#c99a35'; g.beginPath(); g.arc(w / 2, h / 2, 46, 0, TAU); g.fill(); g.fillStyle = '#2d4a3a'; g.beginPath(); g.arc(w / 2, h / 2, 33, 0, TAU); g.fill(); g.fillStyle = '#c99a35'; g.beginPath(); g.arc(w / 2, h / 2, 14, 0, TAU); g.fill();
    // Rust and damp streaks running down from the border.
    for (let k = 0; k < 90; k++) { const x = rand() * w, y0 = 40 + rand() * (h - 120); g.fillStyle = `rgba(${rand() < 0.5 ? '130,70,30' : '60,50,30'},${0.04 + rand() * 0.12})`; g.fillRect(x, y0, 2 + rand() * 4, 20 + rand() * 90); }
  });
  return new THREE.MeshStandardMaterial({ map, bumpMap: map, bumpScale: 1.6, metalness: 0.3, roughness: 0.62, envMapIntensity: 0.7 });
})();

/** Stone blocks in courses, for piers and the river wall: weathered Portland / granite. */
function stoneMaterial(base = '#9b9684', repeat = [1, 1], seed = 11) {
  const rand = rng(seed);
  const map = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#58554a'; g.fillRect(0, 0, w, h);
    const rows = 8, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let x = (r % 2) * 40 - 30;
      while (x < w) {
        const bw = 70 + rand() * 60, v = (rand() - 0.5) * 26;
        g.fillStyle = `rgb(${118 + v},${112 + v},${98 + v})`; g.fillRect(x + 3, r * rh + 3, bw - 5, rh - 5);
        g.fillStyle = 'rgba(30,28,22,.7)'; g.fillRect(x, r * rh, 4, rh); x += bw;
      }
      g.fillStyle = 'rgba(30,28,22,.75)'; g.fillRect(0, r * rh, w, 4);
    }
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '40,36,28'},${rand() * 0.07})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1 + rand() * 3); }
    // Green algae and wet staining low down the blocks.
    for (let k = 0; k < 1400; k++) { g.fillStyle = `rgba(58,88,50,${rand() * 0.12})`; g.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 3 + rand() * 12); }
  }, { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9, bumpMap: map, bumpScale: 0.6 });
}
export const STONE = stoneMaterial(), STONE_WALL = stoneMaterial('#8c8874', [1, 1], 5);
const STONE_ROUND = (() => { const m = STONE.clone(); m.map = STONE.map.clone(); m.map.repeat.set(2.2, 3); m.map.needsUpdate = true; m.bumpMap = m.map; return m; })();

/** The road: one 54 m tile of asphalt with a white dashed centre line, edge lines, kerbs and paving either side. */
function roadMaterial(len = 54, width = 15.6) {
  const rand = rng(9);
  const px = 2048, py = Math.round(px * width / len);
  const map = tex(px, py, (g, w, h) => {
    const zpx = (z) => (z + width / 2) / width * h, xpx = (x) => x / len * w;
    g.fillStyle = '#3a3b3e'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90000; k++) { const v = 50 + rand() * 50 | 0; g.fillStyle = `rgba(${v},${v},${v + 2},${0.18 + rand() * 0.25})`; g.fillRect(rand() * w, zpx(-4.2) + rand() * (zpx(4.2) - zpx(-4.2)), 1 + rand() * 2.5, 1 + rand() * 2); }
    // Worn tyre tracks, darker patches, and a patch of newer tarmac.
    for (const z of [-2.7, -1.6, 1.6, 2.7]) { g.fillStyle = 'rgba(20,20,22,.22)'; g.fillRect(0, zpx(z - 0.5), w, zpx(z + 0.5) - zpx(-0.0) + zpx(0) - zpx(0)); }
    g.fillStyle = 'rgba(25,25,28,.4)'; g.fillRect(xpx(11), zpx(-3.5), xpx(5), zpx(-1) - zpx(-3.5));
    // Paving: pale slabs with joints, beside a granite kerb.
    for (const s of [-1, 1]) {
      const z0 = s < 0 ? -width / 2 : 4.2 + 0.2, z1 = s < 0 ? -4.4 : width / 2;
      g.fillStyle = '#9a9890'; g.fillRect(0, zpx(z0), w, zpx(z1) - zpx(z0));
      for (let x = 0; x < len; x += 0.9) for (let z = z0; z < z1; z += 0.6) { const v = (rand() - 0.5) * 24; g.fillStyle = `rgb(${150 + v},${148 + v},${140 + v})`; g.fillRect(xpx(x) + 1, zpx(z) + 1, xpx(0.9) - 2, zpx(z + 0.6) - zpx(z) - 2); }
      g.fillStyle = '#bdbab0'; g.fillRect(0, zpx(s < 0 ? -4.4 : 4.2), w, zpx(0.2) - zpx(0));
    }
    // Lines: edge lines, a dashed centre line and the stop-line marks.
    g.fillStyle = '#e9e6dc'; for (let x = 0; x < len; x += 9) g.fillRect(xpx(x), zpx(-0.08), xpx(3), zpx(0.08) - zpx(-0.08));
    g.fillStyle = '#d8c640'; for (const z of [-4.05, 4.05]) g.fillRect(0, zpx(z), w, zpx(z + 0.1) - zpx(z));
  }, { repeat: [1, 1], aniso: 16 });
  const rough = roughMap(256, 0.92, 0.2, 8, [1, 1]);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.9, roughnessMap: rough, bumpMap: map, bumpScale: 0.3 });
}
const ROAD = roadMaterial();
export const roadStrip = (x0, x1) => {
  const len = x1 - x0, m = ROAD.clone(); m.map = ROAD.map.clone(); m.map.needsUpdate = true; m.map.repeat.set(len / 54, 1); m.bumpMap = m.map; m.roughnessMap = ROAD.roughnessMap;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(len, 15.6).rotateX(-Math.PI / 2), m);
  mesh.position.set((x0 + x1) / 2, DECK + 0.005, 0); mesh.receiveShadow = true; return mesh;
};

/* ----------------------------------------------------------------- the bridge --- */

/** The hanging chain's height at x: a parabola from the tower top to the middle of the span. */
const chainY = (x) => {
  const a = Math.abs(x);
  if (a <= TX) return (DECK + 2.4) + (TOP - 1.2 - (DECK + 2.4)) * (a / TX) ** 2;
  return (TOP - 1.2) + ((DECK + 1.6) - (TOP - 1.2)) * ((a - TX) / (BANK + 8 - TX));
};

export function buildBridge() {
  const g = new THREE.Group();
  const deckLen = 2 * BANK;

  // Deck: slab, the road on it, edge girders with gold roundels, cross-beams beneath.
  put(g, new THREE.BoxGeometry(deckLen, 0.5, 15.6), GREEN_DARK, 0, DECK - 0.3, 0);
  g.add(roadStrip(-BANK, BANK));
  for (const s of [-1, 1]) {
    put(g, new THREE.BoxGeometry(deckLen, 1.5, 0.35), GREEN, 0, DECK - 0.95, s * LEG_Z);
    put(g, new THREE.BoxGeometry(deckLen, 0.22, 0.6), GOLD, 0, DECK - 0.1, s * LEG_Z);       // gold top rail of the girder
  }
  const rounds = [], beams = [];
  for (let x = -BANK + 1.5; x < BANK; x += 3) for (const s of [-1, 1]) rounds.push({ at: [x, DECK - 0.95, s * (LEG_Z + 0.2)], turn: [Math.PI / 2, 0, 0], size: 1 });
  scatter(g, new THREE.CylinderGeometry(0.46, 0.46, 0.06, 20), GOLD, rounds, false);
  for (let x = -BANK + 1.5; x < BANK; x += 3) beams.push({ at: [x, DECK - 1.2, 0] });
  scatter(g, new THREE.BoxGeometry(0.45, 0.85, 15.4), GREEN_DARK, beams, false);

  // Railings: posts with gold ball finials and two rails, on both footways.
  const posts = [], finials = [];
  for (let x = -BANK; x <= BANK; x += 2) for (const s of [-1, 1]) { posts.push({ at: [x, DECK + 0.55, s * 7.25] }); finials.push({ at: [x, DECK + 1.18, s * 7.25] }); }
  scatter(g, new THREE.BoxGeometry(0.1, 1.1, 0.1), GREEN, posts, false);
  scatter(g, new THREE.SphereGeometry(0.09, 10, 8), GOLD, finials, false);
  for (const s of [-1, 1]) for (const y of [0.45, 0.85]) put(g, new THREE.BoxGeometry(deckLen, 0.06, 0.07), GREEN, 0, DECK + y, s * 7.25, false);

  // Piers and the towers.
  for (const sx of [-1, 1]) {
    const tower = new THREE.Group(); tower.position.x = sx * TX; g.add(tower);
    // The pier: stone with rounded cutwaters facing up and down river.
    put(tower, boxM(5.4, DECK + 3.4, 17), STONE, 0, (DECK - 3.4 - 0.9) / 2 - 0.2, 0);
    for (const z of [-8.5, 8.5]) put(tower, new THREE.CylinderGeometry(2.7, 2.7, DECK + 3.4, 24, 1, false, 0, Math.PI).rotateY(z > 0 ? -Math.PI / 2 : Math.PI / 2), STONE_ROUND, 0, (DECK - 3.4 - 0.9) / 2 - 0.2, z);
    put(tower, new THREE.BoxGeometry(6.2, 0.5, 17.8), new THREE.MeshStandardMaterial({ color: '#b9b4a2', roughness: 0.8 }), 0, DECK - 0.95, 0);   // the coping
    for (const s of [-1, 1]) {
      const z = s * LEG_Z, leg = new THREE.Group(); leg.position.set(0, 0, z); tower.add(leg);
      // The iron foot: a cast pedestal with a raised panel on each face (its +z/-z face is built to show a crack).
      put(leg, new THREE.BoxGeometry(3.0, 2.35, 3.0), CAST, 0, DECK - 0.75 + 1.17, 0);
      put(leg, new THREE.BoxGeometry(3.3, 0.28, 3.3), GREEN, 0, DECK + 0.55 + 0.9, 0);
      put(leg, new THREE.BoxGeometry(3.3, 0.3, 3.3), GREEN, 0, DECK - 0.7, 0);
      // The leg: a tapering fluted column with gold bands, a gold capital and a dome.
      put(leg, new THREE.CylinderGeometry(0.62, 1.0, TOP - DECK - 1.6, 14), GREEN, 0, (DECK + 1.6 + TOP) / 2, 0);
      for (const y of [DECK + 3.2, DECK + 6.4, DECK + 9.6, DECK + 12.2]) put(leg, new THREE.TorusGeometry(0.9 - (y - DECK) * 0.026, 0.1, 8, 24).rotateX(Math.PI / 2), GOLD, 0, y, 0, false);
      put(leg, new THREE.CylinderGeometry(1.15, 0.7, 0.9, 14), GOLD, 0, TOP + 0.2, 0);
      put(leg, new THREE.SphereGeometry(0.85, 16, 10, 0, TAU, 0, Math.PI / 2), GOLD, 0, TOP + 0.65, 0);
      put(leg, new THREE.SphereGeometry(0.22, 10, 8), GOLD, 0, TOP + 1.6, 0, false);
    }
    // The portal between the legs: a cross-beam, an arch with gold roundels, and a crown over the middle.
    put(tower, new THREE.BoxGeometry(1.0, 1.1, 14.0), GREEN, 0, TOP - 1.5, 0);
    put(tower, new THREE.BoxGeometry(1.15, 0.2, 14.4), GOLD, 0, TOP - 0.85, 0, false);
    const arch = put(tower, new THREE.TorusGeometry(6.0, 0.34, 10, 48, Math.PI).rotateY(Math.PI / 2), GREEN, 0, TOP - 7.2, 0);
    put(tower, new THREE.TorusGeometry(6.0, 0.13, 8, 48, Math.PI).rotateY(Math.PI / 2), GOLD, 0, TOP - 7.2, 0, false);
    const spokes = [];
    for (let a = 0.25; a < Math.PI - 0.2; a += 0.22) spokes.push({ at: [0, TOP - 7.2 + Math.sin(a) * 5.4, -Math.cos(a) * 5.4], size: 1 });
    scatter(tower, new THREE.TorusGeometry(0.42, 0.06, 6, 16).rotateY(Math.PI / 2), GOLD, spokes, false);
    put(tower, new THREE.CylinderGeometry(1.55, 1.9, 2.4, 8), GREEN, 0, TOP + 0.3, 0);
    put(tower, new THREE.CylinderGeometry(0.0, 1.9, 2.6, 8), GOLD, 0, TOP + 2.8, 0);
    put(tower, new THREE.SphereGeometry(0.4, 12, 10), GOLD, 0, TOP + 4.3, 0, false);
    put(tower, new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), GOLD, 0, TOP + 4.9, 0, false);
  }

  // Chains: two strands a side, joined by plates, with a hanger every 3 m down to the girder.
  const chains = [];
  for (const s of [-1, 1]) for (const dy of [0, -1.5]) {
    const pts = []; for (let x = -(BANK + 8); x <= BANK + 8; x += 4) pts.push(V(x, chainY(x) + dy + 0.4, s * LEG_Z));
    const curve = new THREE.CatmullRomCurve3(pts);
    put(g, new THREE.TubeGeometry(curve, 160, 0.26, 10), GREEN, 0, 0, 0);
    chains.push(curve);
  }
  const plates = [], hangers = [];
  for (let x = -(BANK + 6); x <= BANK + 6; x += 2.4) for (const s of [-1, 1]) {
    const y0 = chainY(x) + 0.4, slope = Math.atan2(chainY(x + 0.5) - chainY(x - 0.5), 1);
    plates.push({ at: [x, y0 - 0.75, s * LEG_Z], turn: [0, 0, slope], size: [1, 1, 1] });
  }
  scatter(g, new THREE.BoxGeometry(0.55, 1.95, 0.5), GREEN, plates, false);
  for (let x = -BANK + 1.2; x <= BANK - 1; x += 3.6) for (const s of [-1, 1]) { const top = chainY(x) + 0.4 - 1.5, h = top - (DECK + 0.1); hangers.push({ at: [x, DECK + 0.1 + h / 2, s * LEG_Z], size: [1, h, 1] }); }
  scatter(g, new THREE.CylinderGeometry(0.07, 0.07, 1, 6), GREEN_DARK, hangers, false);
  // Anchorages: stone blocks at either end where the chains go into the ground.
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, boxM(9, 12, 6.4), STONE_WALL, sx * (BANK + 9), LAND - 1, sz * 10.9);

  g.userData = { chains };
  return g;
}

/** A crack for a pedestal's face, drawn as a jagged dark line with a rust halo and a thin glow, on a transparent card. */
export function buildCrack(w = 1.9, h = 1.15) {
  const rand = rng(77);
  const map = tex(512, 512, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    const path = []; let x = W * 0.06, y = H * 0.5;
    while (x < W * 0.92) { path.push([x, y]); x += 14 + rand() * 20; y += (rand() - 0.62) * 54; y = Math.max(H * 0.32, Math.min(H * 0.68, y)); }
    const stroke = (wd, col) => { g.lineWidth = wd; g.strokeStyle = col; g.lineJoin = 'round'; g.beginPath(); path.forEach(([px, py], i) => (i ? g.lineTo(px, py) : g.moveTo(px, py))); g.stroke(); };
    stroke(34, 'rgba(120,60,20,.18)'); stroke(18, 'rgba(150,70,25,.35)'); stroke(7, '#0a0605'); stroke(2.5, 'rgba(255,150,60,.9)');
    // Small branches.
    for (let k = 0; k < 6; k++) { const [bx, by] = path[(2 + k * 2) % path.length]; g.lineWidth = 3; g.strokeStyle = '#0a0605'; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + (rand() - 0.5) * 50, by + (rand() - 0.4) * 60); g.stroke(); }
  });
  map.repeat.set(1, 1);
  const mat = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, emissive: '#ff6a1a', emissiveMap: map, emissiveIntensity: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  return mesh;
}

/* ------------------------------------------------------------------ the river --- */

export function buildWater() {
  const ripples = normalMap(256, (u, v) => noise(u, v, 5, 8) + noise(u * 2 + 0.3, v * 2, 4, 8) * 0.5, 5, [400, 400]);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#3b4d41', roughness: 0.16, metalness: 0, transparent: true, opacity: 0.84, normalMap: ripples, normalScale: new THREE.Vector2(0.4, 0.4), envMapIntensity: 0.95, clearcoat: 0, ior: 1.33 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), mat);
  water.receiveShadow = true;
  water.userData.flow = (t) => { ripples.offset.set(0.0, -t * 0.006); };
  return water;
}

/** Everything that is mirrored in the river: the bridge, banks and buildings, copied upside down below the water. */
export function mirrorOf(root) {
  const m = root.clone(true);
  m.scale.y = -1;
  m.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
  return m;
}

/* ------------------------------------------------------------ the banks and the town --- */

function brickMaterial(seed, wall) {
  const rand = rng(seed);
  return tex(256, 512, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    // Courses of bricks, 5.6 m wide x 11 m: draw 7.5 cm courses.
    for (let y = 0; y < h; y += 6) { g.fillStyle = 'rgba(40,30,22,.32)'; g.fillRect(0, y, w, 1); for (let x = (y / 6) % 2 ? 0 : 6; x < w; x += 12) g.fillRect(x, y, 1, 6); }
    for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,235,210' : '40,22,14'},${rand() * 0.1})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 6, 1 + rand() * 4); }
    // Storeys: ground (door + window), first and second floors (two sash windows each).
    const sash = (x, y, ww, hh) => { g.fillStyle = '#f2efe6'; g.fillRect(x - 4, y - 4, ww + 8, hh + 8); const gr = g.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, '#8aa0b2'); gr.addColorStop(0.5, '#33414e'); gr.addColorStop(1, '#202c36'); g.fillStyle = gr; g.fillRect(x, y, ww, hh); g.fillStyle = '#f2efe6'; g.fillRect(x + ww / 2 - 1.5, y, 3, hh); g.fillRect(x, y + hh * 0.48, ww, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x - 5, y + hh + 4, ww + 10, 5); };
    for (const [y0, ] of [[96], [232], [352]]) { sash(52, y0, 52, 82); sash(152, y0, 52, 82); }
    sash(152, 408, 52, 70);
    g.fillStyle = ['#1c3f6e', '#7a1f1f', '#1f5a3a', '#2b2b2b'][seed % 4]; g.fillRect(48, 396, 58, 100); g.fillStyle = '#e9e5da'; g.fillRect(40, 386, 74, 12); g.fillStyle = '#d6a93a'; g.fillRect(92, 450, 6, 6);
    g.fillStyle = '#e9e5da'; g.fillRect(0, 496, w, 16);       // plinth
  });
}
const BRICKS = [['#9d5b44', 3], ['#b4734f', 4], ['#c9ad7a', 5], ['#8e4c3a', 6], ['#a8704b', 7], ['#b98e63', 8]];

export function buildTerrace({ count, spacing = 5.6, rows = 1 }, place) {
  // place(i) -> {x, z, ry}: where house i stands and which way its front faces.
  const g = new THREE.Group(), body = new RoundedBoxGeometry(5.5, 11, 8.5, 1, 0.01);
  const fronts = BRICKS.map(([c, s]) => brickMaterial(s, c));
  const sides = new THREE.MeshStandardMaterial({ color: '#8d5440', roughness: 0.95 }), top = new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: 0.8 });
  // One instanced mesh per brick colour, each with its own front.
  const groups = BRICKS.map(() => []);
  for (let i = 0; i < count; i++) groups[i % BRICKS.length].push(place(i));
  const box = new THREE.BoxGeometry(5.5, 11, 8.5);
  const roof = (() => { const s = new THREE.Shape(); s.moveTo(-4.8, 0); s.lineTo(4.8, 0); s.lineTo(0, 2.7); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 5.7, bevelEnabled: false }); e.translate(0, 0, -2.85); e.rotateY(Math.PI / 2); return e; })();
  const roofMat = new THREE.MeshStandardMaterial({ color: '#4b5058', roughness: 0.7, metalness: 0.1 });
  const chim = new THREE.BoxGeometry(0.9, 2.4, 0.9), chimMat = new THREE.MeshStandardMaterial({ color: '#8a4f3b', roughness: 0.95 });
  groups.forEach((list, k) => {
    if (!list.length) return;
    const mats = [sides, sides, top, top, new THREE.MeshStandardMaterial({ map: fronts[k], roughness: 0.88 }), sides];
    const mesh = new THREE.InstancedMesh(box, mats, list.length), rf = new THREE.InstancedMesh(roof, roofMat, list.length), ch = new THREE.InstancedMesh(chim, chimMat, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    list.forEach((it, i) => {
      q.setFromEuler(new THREE.Euler(0, it.ry, 0));
      const h = it.h ?? 1; s.set(1, h, 1);
      m.compose(p.set(it.x, LAND + (11 * h) / 2, it.z), q, s); mesh.setMatrixAt(i, m);
      m.compose(p.set(it.x, LAND + 11 * h, it.z), q, new THREE.Vector3(1, 1, 1)); rf.setMatrixAt(i, m);
      const off = new THREE.Vector3(1.8, 0, 0.5).applyQuaternion(q);
      m.compose(p.set(it.x + off.x, LAND + 11 * h + 2.1, it.z + off.z), q, new THREE.Vector3(1, 1, 1)); ch.setMatrixAt(i, m);
    });
    for (const im of [mesh, rf, ch]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im); }
  });
  return g;
}

/** Plane trees and limes: a trunk with limbs and a canopy of many leaf cards (a drawn leaf-cluster with a cut-out edge),
 * shaded dark inside and light on top, in varied greens. `s` is the tree's size (about 1.4 to 2.3). */
export function buildTrees(list) {
  const g = new THREE.Group(), rand = rng(31);
  const leafTex = tex(256, 256, (c, w, h) => {
    const r = rng(8); c.clearRect(0, 0, w, h);
    const greens = ['#2f4f25', '#3b6029', '#486f31', '#58803b', '#3a5a2a', '#66893f'];
    for (let k = 0; k < 150; k++) {
      const x = 20 + r() * (w - 40), y = 20 + r() * (h - 40), a = r() * Math.PI, len = 15 + r() * 14;
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = greens[(r() * greens.length) | 0]; c.beginPath(); c.ellipse(0, 0, len, len * 0.46, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(20,35,15,.5)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-len, 0); c.lineTo(len, 0); c.stroke();
      c.restore();
    }
  });
  const cards = [];
  for (let k = 0; k < 230; k++) {
    // A point inside a flattened sphere, biased to the outside so the canopy is a shell with some depth.
    let x, y, z; do { x = rand() * 2 - 1; y = rand() * 2 - 1; z = rand() * 2 - 1; } while (x * x + y * y + z * z > 1);
    const d = Math.hypot(x, y, z) || 1, k2 = 0.55 + 0.45 * d;
    x = (x / d) * k2 * 2.7; y = (y / d) * k2 * 2.1; z = (z / d) * k2 * 2.7;
    const geo = new THREE.PlaneGeometry(1.5 + rand() * 0.9, 1.5 + rand() * 0.9);
    geo.rotateY(rand() * Math.PI); geo.rotateX((rand() - 0.5) * 1.2); geo.rotateZ(rand() * Math.PI);
    geo.translate(x, 5.6 + y, z);
    const shade = 0.5 + 0.5 * Math.min(1, Math.max(0, (y + 2.1) / 4.2)) * (0.6 + 0.4 * d), col = new Float32Array(12);
    for (let i = 0; i < 4; i++) { col[i * 3] = shade; col[i * 3 + 1] = shade; col[i * 3 + 2] = shade; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); cards.push(geo);
  }
  const crown = mergeGeometries(cards);
  const leaf = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.85, color: '#ffffff' });
  const limb = (a, b, r0, r1) => { const d = V(...b).sub(V(...a)), geo = new THREE.CylinderGeometry(r1, r0, d.length(), 7); geo.translate(0, d.length() / 2, 0); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); geo.translate(...a); return geo; };
  const trunk = mergeGeometries([limb([0, 0, 0], [0, 4.4, 0], 0.4, 0.22), limb([0, 3.6, 0], [1.5, 6.3, 0.3], 0.2, 0.08), limb([0, 3.9, 0], [-1.3, 6.5, -0.6], 0.2, 0.08), limb([0, 4.2, 0], [0.2, 6.9, 1.3], 0.16, 0.07)]);
  const bark = new THREE.MeshStandardMaterial({ color: '#4a4036', roughness: 0.95 });
  const greens = ['#ffffff', '#f2f6e8', '#e8f0d8', '#f7f9ee', '#dfe9cc'];
  const sz = (t) => t.s * 0.62;
  scatter(g, crown, leaf, list.map((t, i) => ({ at: [t.x, t.y ?? LAND, t.z], turn: [0, rand() * TAU, 0], size: sz(t), colour: greens[i % greens.length] })));
  scatter(g, trunk, bark, list.map((t) => ({ at: [t.x, t.y ?? LAND, t.z], size: sz(t) })));
  return g;
}

/** The green on the Barnes side: a gravel path, hedges, flower beds, benches, shrubs and a few park trees. */
export function buildPark() {
  const g = new THREE.Group(), rand = rng(63);
  const gravel = tex(256, 256, (c, w, h) => { const r = rng(2); c.fillStyle = '#b3a487'; c.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { const v = 120 + r() * 100 | 0; c.fillStyle = `rgba(${v},${v - 10},${v - 30},${0.3 + r() * 0.4})`; c.fillRect(r() * w, r() * h, 1 + r() * 2.5, 1 + r() * 2.5); } }, { repeat: [14, 1] });
  const gm = new THREE.MeshStandardMaterial({ map: gravel, roughness: 1, bumpMap: gravel, bumpScale: 0.5 });
  const path = (x0, z0, x1, z1, w = 3.2) => { const d = Math.hypot(x1 - x0, z1 - z0), m = put(g, new THREE.BoxGeometry(d, 0.08, w), gm, (x0 + x1) / 2, LAND + 0.05, (z0 + z1) / 2, false); m.rotation.y = -Math.atan2(z1 - z0, x1 - x0); };
  path(110, 20, 200, 20); path(150, -70, 150, 70); path(120, -30, 150, 20, 2.4);
  // Hedges: dense, clipped, a little uneven.
  const hedgeTex = tex(256, 128, (c, w, h) => { const r = rng(6); c.fillStyle = '#2f4d26'; c.fillRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { c.fillStyle = `rgba(${r() < 0.5 ? '70,110,50' : '30,60,28'},${0.4 + r() * 0.4})`; c.beginPath(); c.arc(r() * w, r() * h, 2 + r() * 4, 0, TAU); c.fill(); } }, { repeat: [6, 1] });
  const hm = new THREE.MeshStandardMaterial({ map: hedgeTex, roughness: 0.95 });
  for (const [x, z, len, ry] of [[132, 2, 28, 0], [168, -12, 22, Math.PI / 2], [168, 56, 18, Math.PI / 2]]) { const m = put(g, new THREE.BoxGeometry(len, 1.3, 1.1), hm, x, LAND + 0.65, z); m.rotation.y = ry; }
  // Flower beds: dark soil with many small blooms.
  const blooms = []; const bed = (cx, cz, w, d) => { put(g, new THREE.BoxGeometry(w, 0.2, d), new THREE.MeshStandardMaterial({ color: '#3a2a1c', roughness: 1 }), cx, LAND + 0.1, cz, false); for (let k = 0; k < 90; k++) blooms.push({ at: [cx + (rand() - 0.5) * (w - 0.6), LAND + 0.32, cz + (rand() - 0.5) * (d - 0.6)], size: 0.7 + rand() * 0.6, colour: ['#d94a4a', '#f0c63a', '#c46ad8', '#f08ab0', '#f5f5f0', '#e8872a'][(rand() * 6) | 0] }); };
  bed(124, 8, 8, 5); bed(124, 32, 8, 5); bed(176, 8, 7, 4); bed(176, 34, 7, 4); bed(150, -44, 10, 5);
  scatter(g, new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), blooms, false);
  // Benches: timber slats on cast-iron ends, along the path.
  const wood = new THREE.MeshStandardMaterial({ color: '#6b4a2b', roughness: 0.7 }), iron = new THREE.MeshStandardMaterial({ color: '#1f2a24', roughness: 0.5, metalness: 0.4 });
  for (const [x, z, ry] of [[126, 16.4, 0], [126, 23.6, Math.PI], [140, 16.4, 0], [172, 23.6, Math.PI], [158, -20, Math.PI / 2], [158, -56, Math.PI / 2]]) {
    const b = new THREE.Group(); b.position.set(x, LAND, z); b.rotation.y = ry; g.add(b);
    for (let k = 0; k < 4; k++) put(b, new THREE.BoxGeometry(1.9, 0.05, 0.1), wood, 0, 0.46, -0.16 + k * 0.1, false);
    for (let k = 0; k < 3; k++) put(b, new THREE.BoxGeometry(1.9, 0.05, 0.1), wood, 0, 0.72 + k * 0.1, -0.28 - k * 0.02, false);
    for (const sx of [-0.85, 0.85]) { put(b, new THREE.BoxGeometry(0.05, 0.46, 0.5), iron, sx, 0.23, 0, false); put(b, new THREE.BoxGeometry(0.05, 0.5, 0.05), iron, sx, 0.7, -0.28, false); }
  }
  // Shrubs and park trees around the edges, leaving the middle open for the story.
  const small = [], big = [];
  for (let k = 0; k < 46; k++) { const x = 114 + rand() * 90, z = -92 + rand() * 166; if (x < 112 && z > -12 && z < 12) continue; (rand() < 0.65 ? small : big).push({ x, z, s: rand() < 0.65 ? 0.55 + rand() * 0.45 : 1.5 + rand() * 0.7 }); }
  const keep = (t) => !((t.x > 119 && t.x < 168 && t.z > -62 && t.z < -8) || (t.x > 112 && t.x < 168 && t.z > 22 && t.z < 58) || (t.x > 112 && t.x < 205 && Math.abs(t.z - 20) < 5) || (Math.abs(t.x - 150) < 4));
  g.add(buildTrees(small.filter(keep))); g.add(buildTrees(big.filter(keep).filter((t) => t.x > 168 || t.z < -66 || t.z > 62)));
  return g;
}

/** Grass and the ground beyond the river wall, with the road continuing along x and a towpath along z. */
export function buildLand() {
  const g = new THREE.Group();
  const grass = tex(512, 512, (c, w, h) => { const r = rng(4); c.fillStyle = '#5a7a3a'; c.fillRect(0, 0, w, h); for (let k = 0; k < 30000; k++) { const v = r(); c.fillStyle = `rgba(${v < 0.5 ? '38,66,28' : '128,150,72'},${0.1 + r() * 0.25})`; c.fillRect(r() * w, r() * h, 1 + r() * 2, 2 + r() * 5); } }, { repeat: [90, 90] });
  const gm = new THREE.MeshStandardMaterial({ map: grass, roughness: 1 });
  for (const s of [-1, 1]) {
    const land = put(g, new THREE.BoxGeometry(900, 1.2, 1400), gm, s * (BANK + 450), LAND - 0.6, 0, false);
    // River wall: faced stone from the water up to the bank, with a coping.
    const wall = put(g, boxM(1.2, LAND + 3, 1400), STONE_WALL, s * (BANK + 0.4), (LAND - 3) / 2, 0);
    put(g, new THREE.BoxGeometry(1.8, 0.35, 1400), new THREE.MeshStandardMaterial({ color: '#b9b4a2', roughness: 0.8 }), s * (BANK + 0.9), LAND, 0, false);
    // A towpath along the bank.
    put(g, new THREE.BoxGeometry(4.5, 0.14, 1400), new THREE.MeshStandardMaterial({ color: '#8a7e69', roughness: 1 }), s * (BANK + 4), LAND + 0.04, 0, false);
  }
  g.add(roadStrip(-520, -BANK)); g.add(roadStrip(BANK, 520));
  return g;
}

export function buildBank() {
  const g = new THREE.Group(), rand = rng(21), trees = [], houses = [];
  const row = (i) => ({ x: 0, z: 0, ry: 0 });
  // Hammersmith (x < 0): brick terraces facing the river along z, and facing the approach road along x.
  const T = [];
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 90; k++) { const z = -250 + k * 5.6; if (Math.abs(z) < 60 && sx < 0) continue; if (sx > 0 && z > -95 && z < 75) continue; T.push({ x: sx * (BANK + 42), z, ry: sx < 0 ? Math.PI / 2 : -Math.PI / 2, h: 0.85 + rand() * 0.25 }); }
  }
  // Along the approach road on the Hammersmith side, both sides, fronts to the road.
  for (let k = 0; k < 34; k++) { const x = -BANK - 30 - k * 5.6; for (const s of [-1, 1]) T.push({ x, z: s * 26, ry: s < 0 ? 0 : Math.PI, h: 0.9 + rand() * 0.2 }); }
  g.add(buildTerrace({ count: T.length }, (i) => T[i]));
  // Plane trees along both towpaths and either side of the approach road.
  for (const sx of [-1, 1]) for (let z = -330; z <= 330; z += 9 + rand() * 6) trees.push({ x: sx * (BANK + 8 + rand() * 3), z: z + rand() * 3, s: 2.2 + rand() * 1.4 });
  const clearing = (t) => t.x > BANK && t.x < 200 && t.z > -95 && t.z < 75;   // the Barnes-side green where the story's props stand
  for (let k = 0; k < 40; k++) for (const s of [-1, 1]) trees.push({ x: -BANK - 20 - k * 8.2 - rand() * 3, z: s * (13 + rand() * 2), s: 2.0 + rand() * 1.2 });
  for (const sx of [1]) for (let k = 0; k < 120; k++) trees.push({ x: BANK + 20 + rand() * 260, z: (rand() - 0.5) * 520, s: 2.4 + rand() * 1.8 });   // the Barnes side is woods and park
  for (let k = 0; k < 70; k++) trees.push({ x: -BANK - 25 - rand() * 250, z: (rand() < 0.5 ? -1 : 1) * (45 + rand() * 180), s: 2.2 + rand() * 1.4 });
  g.add(buildTrees(trees.filter((t) => !clearing(t))));
  // Road lamps and benches would crowd the frame; a few lamp posts on the approach road for scale.
  const lamps = []; for (let x = -BANK - 14; x > -BANK - 300; x -= 30) for (const s of [-1, 1]) lamps.push({ at: [x, LAND + 3.2, s * 8.6] });
  scatter(g, new THREE.CylinderGeometry(0.07, 0.11, 6.4, 8), GREEN_DARK, lamps);
  scatter(g, new THREE.SphereGeometry(0.28, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff3d0', emissive: '#ffe9b0', emissiveIntensity: 0.4 }), lamps.map((l) => ({ at: [l.at[0], l.at[1] + 3.3, l.at[2]] })), false);
  return g;
}

/* ------------------------------------------------------------------------ props --- */

/** A label on a card: text drawn on a canvas. */
export function label(text, w, h, { bg = '#ffffff', fg = '#101418', size = 0.62, font = 'Montserrat, Arial, sans-serif', weight = 800, border = null } = {}) {
  const px = 1024, py = Math.round(px * h / w);
  const map = tex(px, py, (g, W, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    if (border) { g.strokeStyle = border; g.lineWidth = H * 0.06; g.strokeRect(H * 0.05, H * 0.05, W - H * 0.1, H - H * 0.1); }
    g.fillStyle = fg; g.font = `${weight} ${Math.round(H * size)}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + H * 0.03);
  });
  map.repeat.set(1, 1);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.5 });
}

/** The UK "road closed" gate: red and white boards on two feet, pivoting at one end; `swing` 0 = shut across the road. */
export function buildGate(len = 8.6) {
  const g = new THREE.Group(), pivot = new THREE.Group(); g.add(pivot);
  const stripes = tex(256, 64, (c, w, h) => { for (let x = -h; x < w + h; x += 64) { c.fillStyle = '#d7263d'; c.beginPath(); c.moveTo(x, h); c.lineTo(x + 32, h); c.lineTo(x + 64, 0); c.lineTo(x + 32, 0); c.fill(); } c.globalCompositeOperation = 'destination-over'; c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); }, { repeat: [len / 1.4, 1] });
  const board = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.45 });
  for (const y of [0.55, 1.15]) put(pivot, new THREE.BoxGeometry(0.06, 0.5, len), board, 0, y, len / 2);
  for (const z of [0.4, len - 0.4]) { put(pivot, new THREE.BoxGeometry(0.1, 1.5, 0.1), new THREE.MeshStandardMaterial({ color: '#e9e9e4', roughness: 0.5 }), 0, 0.75, z); put(pivot, new THREE.BoxGeometry(0.9, 0.12, 0.12), new THREE.MeshStandardMaterial({ color: '#e9e9e4', roughness: 0.5 }), 0, 0.06, z); }
  put(pivot, new THREE.BoxGeometry(0.06, 0.9, 1.8), label('ROAD CLOSED', 1.8, 0.9, { bg: '#d7263d', fg: '#ffffff', size: 0.17, border: '#ffffff' }), 0, 1.95, len / 2);
  const lamp = put(pivot, new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshStandardMaterial({ color: '#ffb000', emissive: '#ff9c00', emissiveIntensity: 1.2 }), 0, 1.58, 0.4, false);
  return Object.assign(g, { pivot, len, lamp });
}

/** A Heras-style fence panel: a frame and mesh in a pair of concrete feet. */
export function buildFence(w = 3.4, h = 2.0) {
  const g = new THREE.Group();
  const mesh = tex(512, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = '#c6cbd0'; c.lineWidth = 3.5; for (let x = 12; x < W; x += 34) { c.beginPath(); c.moveTo(x, 8); c.lineTo(x, H - 8); c.stroke(); } for (let y = 12; y < H; y += 34) { c.beginPath(); c.moveTo(8, y); c.lineTo(W - 8, y); c.stroke(); } }, { repeat: [1, 1] });
  const fm = new THREE.MeshStandardMaterial({ map: mesh, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.4 });
  put(g, new THREE.PlaneGeometry(w, h), fm, 0, h / 2 + 0.1, 0, false);
  const tube = new THREE.MeshStandardMaterial({ color: '#bfc4c9', metalness: 0.8, roughness: 0.35 });
  for (const x of [-w / 2, w / 2]) put(g, new THREE.CylinderGeometry(0.035, 0.035, h + 0.1, 8), tube, x, h / 2 + 0.1, 0);
  for (const y of [0.1, h + 0.1]) put(g, new THREE.CylinderGeometry(0.035, 0.035, w, 8).rotateZ(Math.PI / 2), tube, 0, y, 0);
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) put(g, new THREE.BoxGeometry(0.6, 0.18, 0.28), new THREE.MeshStandardMaterial({ color: '#8e8d88', roughness: 0.95 }), x, 0.09, 0);
  return g;
}

/** A pile of big gold coins, one per 1 million pounds: `count` of them show. */
export function buildCoins(max = 320) {
  const g = new THREE.Group();
  const edge = normalMap(128, (u, v) => (Math.floor(u * 60) % 2) * 0.5, 2, [1, 1]);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.75, roughness: 0.34, normalMap: edge, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.9 });
  const geo = new THREE.CylinderGeometry(2.4, 2.4, 0.1, 40);
  const mesh = new THREE.InstancedMesh(geo, mat, max), rand = rng(5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < max; i++) { q.setFromEuler(new THREE.Euler(0, rand() * TAU, 0)); m.compose(p.set((rand() - 0.5) * 0.12, 0.05 + i * 0.1, (rand() - 0.5) * 0.12), q, s); mesh.setMatrixAt(i, m); mesh.setColorAt(i, new THREE.Color(['#e8b52a', '#d49b1c', '#f0c443', '#c98e14'][i % 4])); }
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; g.add(mesh);
  return Object.assign(g, { coins: mesh, max });
}

/** A signpost with one arrow board that turns: `arm` pivots about the post. */
export function buildPost(text, colour = '#e8e6df') {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.16, 0.2, 5.2, 10), GREEN_DARK, 0, 2.6, 0);
  put(g, new THREE.SphereGeometry(0.28, 12, 8), GOLD, 0, 5.3, 0, false);
  const arm = new THREE.Group(); arm.position.y = 4.4; g.add(arm);
  const s = new THREE.Shape(); s.moveTo(0, -0.7); s.lineTo(4.6, -0.7); s.lineTo(5.8, 0); s.lineTo(4.6, 0.7); s.lineTo(0, 0.7); s.closePath();
  const board = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); board.translate(0, 0, -0.06);
  // The arrow board points along +x of the arm. Text goes on its two faces.
  put(arm, board, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.45 }), 0, 0, 0);
  for (const f of [1, -1]) { const txt = put(arm, new THREE.PlaneGeometry(4.3, 1.1), label(text, 4.3, 1.1, { bg: colour, fg: '#12202c', size: 0.5 }), 2.25, 0, f * 0.075, false); if (f < 0) txt.rotation.y = Math.PI; }
  return Object.assign(g, { arm });
}

/** A toll gate: a booth and a boom that lifts. `boom.rotation.z` 0 = down across the road. */
export function buildToll() {
  const g = new THREE.Group();
  put(g, new THREE.BoxGeometry(2.4, 3.0, 2.2), new THREE.MeshStandardMaterial({ color: '#e8e6df', roughness: 0.6 }), 0, 1.5, 4.8);
  put(g, new THREE.BoxGeometry(2.45, 1.0, 2.25), GLASS_BOOTH, 0, 2.1, 4.8, false);
  put(g, new THREE.BoxGeometry(2.8, 0.25, 2.6), GREEN, 0, 3.12, 4.8);
  put(g, new THREE.BoxGeometry(0.06, 0.8, 2.2), label('TOLL', 2.2, 0.8, { bg: '#0f2f5f', fg: '#ffffff', size: 0.5 }), -1.22, 3.9, 4.8);
  const boom = new THREE.Group(); boom.position.set(0, 1.05, 3.5); g.add(boom);
  const stripes = tex(256, 32, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); c.fillStyle = '#d7263d'; for (let x = 0; x < w; x += 64) c.fillRect(x, 0, 32, h); }, { repeat: [1, 1] });
  put(boom, new THREE.BoxGeometry(0.18, 0.18, 7.4), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.45 }), 0, 0, -3.7);
  put(g, new THREE.CylinderGeometry(0.25, 0.3, 1.1, 10), new THREE.MeshStandardMaterial({ color: '#e8e6df', roughness: 0.6 }), 0, 0.55, 3.5);
  return Object.assign(g, { boom });
}
const GLASS_BOOTH = new THREE.MeshPhysicalMaterial({ color: '#1a2b36', roughness: 0.05, metalness: 0.2, clearcoat: 1, envMapIntensity: 1.2 });

/** A rowing eight on the river, facing +z, with oars that move. */
export function buildEight() {
  const g = new THREE.Group(), hull = new THREE.MeshPhysicalMaterial({ color: '#f1f1ec', roughness: 0.22, clearcoat: 0.8 });
  const shell = new THREE.CapsuleGeometry(0.28, 15.5, 6, 16).rotateX(Math.PI / 2); shell.scale(1, 0.45, 1);
  put(g, shell, hull, 0, 0.22, 0);
  put(g, new THREE.BoxGeometry(0.58, 0.04, 14), new THREE.MeshStandardMaterial({ color: '#0f3b7a', roughness: 0.4 }), 0, 0.29, 0, false);
  const oars = [], crew = [];
  for (let i = 0; i < 8; i++) {
    const z = -5.6 + i * 1.6, rower = new THREE.Group(); rower.position.set(0, 0.4, z); g.add(rower);
    put(rower, new THREE.CapsuleGeometry(0.15, 0.4, 4, 10), new THREE.MeshStandardMaterial({ color: i % 2 ? '#0f3b7a' : '#9ecbff', roughness: 0.7 }), 0, 0.42, 0);
    put(rower, new THREE.SphereGeometry(0.11, 12, 8), new THREE.MeshStandardMaterial({ color: '#d9a07c', roughness: 0.7 }), 0, 0.86, 0, false);
    crew.push(rower);
    const side = i % 2 ? 1 : -1, oar = new THREE.Group(); oar.position.set(side * 0.55, 0.55, z); g.add(oar);
    put(oar, new THREE.CylinderGeometry(0.018, 0.018, 3.0, 6).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d8d8d2', roughness: 0.4 }), side * 1.2, 0, 0, false);
    put(oar, new THREE.BoxGeometry(0.62, 0.02, 0.2), new THREE.MeshStandardMaterial({ color: i % 2 ? '#0f3b7a' : '#9ecbff', roughness: 0.4 }), side * 2.55, -0.05, 0, false);
    oars.push(oar);
  }
  return Object.assign(g, { oars, crew, row(t) { oars.forEach((o, i) => { const w = Math.sin(t * 2.4 + i * 0.04); o.rotation.y = w * 0.42; o.rotation.z = (i % 2 ? 1 : -1) * Math.max(0, -w) * 0.12; }); crew.forEach((c) => { c.position.z += 0; c.children[0].rotation.x = Math.sin(t * 2.4) * 0.35; }); } });
}

export function buildCone() {
  const g = new THREE.Group(), o = new THREE.MeshStandardMaterial({ color: '#ff6a13', roughness: 0.45 });
  put(g, new THREE.CylinderGeometry(0.06, 0.2, 0.7, 14), o, 0, 0.4, 0); put(g, new THREE.BoxGeometry(0.46, 0.04, 0.46), o, 0, 0.04, 0);
  put(g, new THREE.CylinderGeometry(0.115, 0.14, 0.12, 14), new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.4 }), 0, 0.42, 0);
  return g;
}
