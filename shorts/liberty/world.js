/*
 * The Statue of Liberty, as a toy that can be opened up (a person is about 0.65 tall; one unit is about 2.7 m):
 * her copper skin in two halves that slide apart, and inside it what holds her up: Eiffel's iron pylon with its
 * bracing, the secondary frame, the flexible armature bars the skin hangs from, the double-helix stair to the crown,
 * the crown's 25 windows, and the ladder up the arm to the torch (gated off). Around her: the granite pedestal,
 * the star-shaped fort on Liberty Island, the harbour, and Manhattan across the water.
 *
 * The statue faces +z; her feet are at STATUE_Y on top of the pedestal; Manhattan is out in front, to the left.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { ripples, stone, windows } from './london.js';

const TAU = Math.PI * 2;
/** Where her feet stand (top of the pedestal), and the heights of things on her, from her feet. */
export const STATUE_Y = 18.6, H = { shoulder: 11, neck: 12.3, head: 13.05, crown: 13.6, hand: 16.3, torch: 17.4 };
export const HAND = new THREE.Vector3(-2.5, H.hand, 0.25);

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
export const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
function rod(parent, a, b, r, mat, sides = 6) {
  const d = b.clone().sub(a), m = put(parent, new THREE.CylinderGeometry(r, r, 1, sides), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** The robe's outline, radius against height from her feet: wide hem, waist, chest, shoulders, neck. */
const ROBE = [[0, 0], [2.9, 0], [3.1, 0.3], [2.8, 2.5], [2.45, 5], [2.2, 7.6], [2.25, 9.2], [2.45, 10.3], [2.3, 11.0], [1.4, 11.7], [0.7, 12.0], [0.55, 12.4], [0, 12.4]];
/** The skin's radius at height y (for the armature bars to reach it). */
export const robeR = (y) => { for (let k = 1; k < ROBE.length; k++) if (y <= ROBE[k][1]) { const [r0, y0] = ROBE[k - 1], [r1, y1] = ROBE[k]; return r0 + (r1 - r0) * ((y - y0) / Math.max(1e-6, y1 - y0)); } return 0; };
/** Draped folds: soft vertical shading, for the copper. */
const foldsTex = () => { const t = canvasTexture(256, 256, (g, w, h) => { const r = rng(1886); g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 2) { const k = 0.78 + 0.22 * Math.sin(x * 0.11 + Math.sin(x * 0.031) * 3) + (r() - 0.5) * 0.04; g.fillStyle = `rgb(${255 * k},${255 * k},${255 * k})`; g.fillRect(x, 0, 2, h); } for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.05})`; g.fillRect(r() * w, r() * h, 3, 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return t; };

/**
 * The statue. `open(p)` slides the two halves of her skin apart (0 closed, 1 wide open); `copper(k)` colours her
 * from shiny brown (0) to green (1); `sway(a)` leans her (radians, about her feet); `flex(t, k)` wobbles the armature
 * bars. Halves: `left` (her right side, with the raised arm and torch) and `right` (with the tablet).
 */
export function buildStatue() {
  const g = new THREE.Group(); g.position.y = STATUE_Y;
  const body = new THREE.Group(); g.add(body);
  const skin = new THREE.MeshStandardMaterial({ map: foldsTex(), color: '#7fb5a0', metalness: 0.25, roughness: 0.5, side: THREE.DoubleSide });
  const plain = new THREE.MeshStandardMaterial({ color: '#7fb5a0', metalness: 0.25, roughness: 0.5, side: THREE.DoubleSide });
  const flame = new THREE.MeshStandardMaterial({ color: '#f2c14e', metalness: 1, roughness: 0.2, emissive: '#c88a10', emissiveIntensity: 0.35 });
  const dark = toy('#1f2a2a');
  const left = new THREE.Group(), right = new THREE.Group(); body.add(left, right);
  const robe = ROBE.map(([r, y]) => new THREE.Vector2(r, y));
  for (const [half, start] of [[right, 0], [left, Math.PI]]) {
    const m = put(half, new THREE.LatheGeometry(robe, 48, start, Math.PI), skin); m.scale.z = 0.82;
    // The head: half a sphere each side (three.js measures its phi from -x).
    const head = put(half, new THREE.SphereGeometry(1.0, 32, 24, start === 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI), plain, 0, H.head, 0.05);
    head.scale.set(0.92, 1.1, 1);
    // The crown band, its seven rays (front and sides), and the 25 windows across its front.
    put(half, new THREE.CylinderGeometry(1.13, 1.07, 0.48, 32, 1, true, start, Math.PI), plain, 0, H.crown, 0.02);
  }
  // Rays: four on her right half's side of the crown, three on the other.
  for (let k = 0; k < 7; k++) {
    const a = -1.25 + (k / 6) * 2.5, half = Math.sin(a) < 0 ? left : right;
    const ray = put(half, new THREE.ConeGeometry(0.15, 1.7, 4), plain, Math.sin(a) * 1.5, H.crown + 0.75, Math.cos(a) * 1.5);
    ray.lookAt(new THREE.Vector3(Math.sin(a) * 5, H.crown + 3.2, Math.cos(a) * 5));
    ray.rotateX(Math.PI / 2);
  }
  const crownWindows = [];
  for (let k = 0; k < 25; k++) {
    const a = -1.35 + (k / 24) * 2.7, half = Math.sin(a) < 0 ? left : right;
    const w = put(half, new THREE.BoxGeometry(0.09, 0.24, 0.03), dark, Math.sin(a) * 1.13, H.crown, Math.cos(a) * 1.13);
    w.rotation.y = a; crownWindows.push(w);
  }
  // The face: eyes and brow, a nose, lips; plain, calm.
  for (const sx of [-1, 1]) put(left, new THREE.SphereGeometry(0.08, 10, 8), dark, sx * 0.28, H.head + 0.14, 0.97).scale.set(1.3, 0.6, 0.5);
  put(left, new THREE.ConeGeometry(0.12, 0.36, 8), plain, 0, H.head - 0.05, 1.08).rotation.x = Math.PI / 2 + 0.3;
  // More of her face: brows, lips, a chin; waves of hair under the crown and a knot at the back.
  for (const sx of [-1, 1]) put(left, new THREE.BoxGeometry(0.3, 0.05, 0.08), plain, sx * 0.28, H.head + 0.3, 0.95).rotation.z = sx * -0.15;
  put(left, new THREE.TorusGeometry(0.1, 0.03, 6, 12, Math.PI), dark, 0, H.head - 0.38, 0.98).rotation.z = Math.PI;
  put(left, new THREE.SphereGeometry(0.22, 12, 10), plain, 0, H.head - 0.62, 0.78).scale.set(1, 0.7, 0.8);
  for (let k = 0; k < 14; k++) { const a = Math.PI * 0.35 + (k / 13) * Math.PI * 1.3, half = Math.sin(a) < 0 ? left : right; put(half, new THREE.SphereGeometry(0.24, 10, 8), plain, Math.sin(a) * 0.92, H.head - 0.25 - Math.abs(Math.cos(a)) * 0.1, Math.cos(a) * 0.92).scale.set(1, 0.7, 1); }
  put(right, new THREE.SphereGeometry(0.4, 14, 10), plain, 0.02, H.head - 0.4, -0.85);
  // The mantle, draped from her left shoulder across her body, and her toes under the hem.
  const mantle = put(right, new THREE.SphereGeometry(1, 24, 16), skin, 0.9, 8.6, 1.55); mantle.scale.set(0.55, 3.0, 0.32); mantle.rotation.z = -0.45;
  for (let k = 0; k < 4; k++) { const f = put(right, new THREE.CylinderGeometry(0.09, 0.12, 4.5, 8), plain, 0.35 + k * 0.42, 6.4 - k * 0.3, 1.95 - k * 0.12); f.rotation.z = -0.35; f.rotation.x = 0.12; }
  put(right, new RoundedBoxGeometry(0.7, 0.3, 0.9, 2, 0.12), plain, 0.7, 0.15, 2.45);
  // The raised arm (her right, on the left half), the torch's handle, balcony and gilded flame.
  const arm = new THREE.Group(); left.add(arm);
  const shoulder = new THREE.Vector3(-1.85, H.shoulder - 0.2, 0.1);
  // The arm in two halves along its length, front and back, so the front can be taken away to see the ladder.
  const armHalf = (start) => { const d = HAND.clone().sub(shoulder), m = put(arm, new THREE.CylinderGeometry(0.55, 0.6, 1, 24, 1, true, start, Math.PI), plain); m.position.copy(shoulder).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m; };
  const armFront = armHalf(-Math.PI / 2), armBack = armHalf(Math.PI / 2);
  void armBack;
  const shoulderBall = put(arm, new THREE.SphereGeometry(0.6, 16, 12), plain, shoulder.x, shoulder.y, shoulder.z);
  put(arm, new THREE.SphereGeometry(0.5, 16, 12), plain, HAND.x, HAND.y, HAND.z);
  const torch = new THREE.Group(); torch.position.copy(HAND); arm.add(torch);
  put(torch, new THREE.CylinderGeometry(0.28, 0.22, 1.0, 16), plain, 0, 0.6, 0);
  put(torch, new THREE.CylinderGeometry(0.62, 0.45, 0.22, 24), plain, 0, 1.15, 0);
  put(torch, new THREE.TorusGeometry(0.66, 0.04, 6, 32).rotateX(Math.PI / 2), plain, 0, 1.38, 0);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; put(torch, new THREE.BoxGeometry(0.03, 0.22, 0.03), plain, Math.cos(a) * 0.66, 1.28, Math.sin(a) * 0.66); }
  const fl = put(torch, new THREE.SphereGeometry(0.42, 20, 16), flame, 0, 1.75, 0); fl.scale.set(0.85, 1.45, 0.85);
  put(torch, new THREE.ConeGeometry(0.28, 0.6, 16), flame, 0, 2.35, 0);
  // The tablet arm (her left, on the right half).
  rod(right, new THREE.Vector3(1.95, 10.6, 0.1), new THREE.Vector3(2.3, 8.6, 0.8), 0.45, plain, 16);
  const tablet = put(right, new RoundedBoxGeometry(1.2, 2.0, 0.26, 2, 0.05), plain, 2.05, 9.3, 1.0);
  tablet.rotation.set(-0.12, 0.15, 0.25);
  // The broken chain at her feet.
  for (let k = 0; k < 5; k++) put(right, new THREE.TorusGeometry(0.12, 0.035, 6, 12), plain, 0.6 + k * 0.2, 0.35, 1.6).rotation.y = k % 2 ? 0 : Math.PI / 2;

  // Inside: Eiffel's pylon, four iron posts with X bracing, up the middle.
  const inside = new THREE.Group(); body.add(inside);
  const iron = toy('#7a3b2a', { metalness: 0.5, roughness: 0.5 });
  const P = 0.55, TOP = H.neck + 0.2, frontBrace = [];
  const post = (sx, sz, y) => new THREE.Vector3(sx * P * (1 - y / 30), y, sz * P * (1 - y / 30) * 0.9);
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rod(inside, post(sx, sz, 0), post(sx, sz, TOP), 0.06, iron);
  for (let y = 0; y < TOP - 0.6; y += 1.1) {
    const sides = [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]];
    for (const [[ax, az], [bx, bz]] of sides) { const ms = [rod(inside, post(ax, az, y), post(bx, bz, y + 1.1), 0.025, iron, 4), rod(inside, post(bx, bz, y), post(ax, az, y + 1.1), 0.025, iron, 4), rod(inside, post(ax, az, y), post(bx, bz, y), 0.035, iron, 4)]; if (az === 1 && bz === 1) frontBrace.push(...ms); }
  }
  // The secondary frame: rings that follow the robe a little inside it, tied back to the pylon.
  const bars = [];
  const flatBar = toy('#a85a3a', { metalness: 0.6, roughness: 0.4 });
  for (let y = 1; y < 11.5; y += 1.25) {
    const r = robeR(y) * 0.72;
    const ring = put(inside, new THREE.TorusGeometry(r, 0.035, 6, 48).rotateX(Math.PI / 2), iron, 0, y, 0); ring.scale.z = 0.82;
    for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; rod(inside, new THREE.Vector3(Math.sin(a) * P * 0.9, y, Math.cos(a) * P * 0.8), new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * 0.82), 0.03, iron, 4); }
    // The armature: flat bars from the ring out to the skin, which hangs on them.
    for (let k = 0; k < 18; k++) {
      const a = (k / 18) * TAU, R = robeR(y) * 0.97;
      const from = new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r * 0.82), to = new THREE.Vector3(Math.sin(a) * R, y + 0.25, Math.cos(a) * R * 0.82);
      const b = rod(inside, from, to, 0.022, flatBar, 4); b.userData = { from, to, ph: k + y };
      bars.push(b);
    }
  }
  // The double-helix stair up the middle of the pylon to the crown: two spirals of steps, half a turn apart.
  const steps = [toy('#9aa0a6', { metalness: 0.6 }), toy('#c9a227', { metalness: 0.6 })];
  const stair = new THREE.Group(); inside.add(stair);
  const TURN = 1.6, STEP = 0.105, N = Math.floor((H.crown - 0.4) / STEP);
  for (const [h, phase] of [[0, 0], [1, Math.PI]]) for (let k = 0; k < N; k++) {
    const y = 0.2 + k * STEP, a = phase + (y / TURN) * TAU;
    const s = put(stair, new THREE.BoxGeometry(0.3, 0.025, 0.12), steps[h], Math.sin(a) * 0.22, y, Math.cos(a) * 0.22); s.rotation.y = a + Math.PI / 2;
  }
    // The crown's floor, where the stair ends.
  put(inside, new THREE.CylinderGeometry(0.75, 0.75, 0.06, 24), toy('#6a6f75'), 0, H.crown - 0.25, 0.1);
  // Up the arm: a tube of frame and a ladder to the torch, with a locked gate at its foot.
  // In the arm's half, so it goes with the arm when she opens.
  const ladder = new THREE.Group(); left.add(ladder);
  const lb = shoulder.clone().add(new THREE.Vector3(0.1, 0.4, 0)), lt = HAND.clone().add(new THREE.Vector3(0, 1.0, 0));
  const across = new THREE.Vector3(0, 0, 0.12);
  rod(ladder, lb.clone().add(across), lt.clone().add(across), 0.025, iron, 4); rod(ladder, lb.clone().sub(across), lt.clone().sub(across), 0.025, iron, 4);
  for (let k = 1; k < 22; k++) { const p = lb.clone().lerp(lt, k / 22); rod(ladder, p.clone().add(across), p.clone().sub(across), 0.015, iron, 4); }
  for (let k = 0; k < 6; k++) { const p = shoulder.clone().lerp(HAND, k / 6); put(ladder, new THREE.TorusGeometry(0.46, 0.025, 4, 16), iron, p.x, p.y, p.z).lookAt(HAND); }
  const gate = new THREE.Group(); gate.position.copy(lb).add(new THREE.Vector3(0.05, -0.25, 0)); ladder.add(gate);
  for (let k = -2; k <= 2; k++) put(gate, new THREE.BoxGeometry(0.02, 0.45, 0.02), toy('#2a2d30', { metalness: 0.7 }), 0, 0, k * 0.07);
  put(gate, new THREE.BoxGeometry(0.02, 0.03, 0.32), toy('#2a2d30', { metalness: 0.7 }), 0, 0.22, 0);
  const lock = put(gate, new RoundedBoxGeometry(0.09, 0.1, 0.05, 2, 0.015), toy('#d9a83c', { metalness: 0.9, roughness: 0.25 }), 0.04, 0, 0);
  put(gate, new THREE.TorusGeometry(0.03, 0.01, 6, 12, Math.PI), toy('#9aa0a6', { metalness: 0.9 }), 0.04, 0.06, 0);
  void lock;
  const brown = new THREE.Color('#b8693d'), green = new THREE.Color('#7fb5a0');
  return Object.assign(g, {
    body, left, right, inside, stair, ladder, crownWindows, skin, armFront, shoulderBall, frontBrace,
    open(p) { left.position.x = -3.6 * p; right.position.x = 3.6 * p; },
    copper(k) { for (const m of [skin, plain]) { m.color.copy(brown).lerp(green, k); m.metalness = 0.65 - 0.4 * k; m.roughness = 0.3 + 0.2 * k; } },
    sway(a) { body.rotation.z = a; },
    flex(t, k) { bars.forEach((b) => { const { from, to, ph } = b.userData; const d = to.clone().add(new THREE.Vector3(0, Math.sin(t * 9 + ph) * 0.08 * k, 0)).sub(from); b.position.copy(from).addScaledVector(d, 0.5); b.scale.y = d.length(); b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }); },
    /** A point on stair `h` (0 up, 1 down) at height y, in world space. */
    stairAt(h, y) { const a = (h ? Math.PI : 0) + (y / TURN) * TAU; g.updateMatrixWorld(true); return new THREE.Vector3(Math.sin(a) * 0.22, y + 0.03, Math.cos(a) * 0.22).applyMatrix4(body.matrixWorld); },
    stairAngle(h, y) { return (h ? Math.PI : 0) + (y / TURN) * TAU; },
  });
}

/** The granite pedestal: a stepped base, a tall shaft with recessed panels, the loggia of columns, the cornice. */
function pedestal() {
  const g = new THREE.Group();
  const granite = stone('#c9c1b0', 77); granite.map.repeat.set(3, 4);
  const pale = stone('#d8d1c3', 78);
  put(g, new THREE.BoxGeometry(8, 3, 8), granite, 0, 1.5, 0);
  put(g, new THREE.BoxGeometry(7, 1, 7), pale, 0, 3.5, 0);
  put(g, new THREE.BoxGeometry(6, 8, 6), granite, 0, 8, 0);
  for (const [x, z, ry] of [[0, 3.01, 0], [0, -3.01, Math.PI], [3.01, 0, Math.PI / 2], [-3.01, 0, -Math.PI / 2]]) {
    const p = put(g, new THREE.PlaneGeometry(2.6, 5.4), toy('#b7ae9b', { roughness: 0.85 }), x, 8, z); p.rotation.y = ry;
    // The loggia: a row of columns and dark openings under the cornice.
    for (let k = -1; k <= 1; k++) { const w = put(g, new THREE.PlaneGeometry(0.55, 1.4), toy('#2b2f33'), x + (ry === 0 || ry === Math.PI ? k * 1.1 : 0), 13.4, z + (ry === 0 || ry === Math.PI ? 0 : k * 1.1)); w.rotation.y = ry; }
  }
  put(g, new THREE.BoxGeometry(6.6, 0.5, 6.6), pale, 0, 12.25, 0);
  put(g, new THREE.BoxGeometry(5.8, 2.6, 5.8), granite, 0, 13.8, 0);
  put(g, new THREE.BoxGeometry(6.4, 0.6, 6.4), pale, 0, 15.4, 0);
  put(g, new THREE.BoxGeometry(5.2, 1.0, 5.2), granite, 0, 16.2, 0);
  put(g, new THREE.BoxGeometry(5.6, 0.2, 5.6), pale, 0, 16.8, 0);
  return g;
}

/** Liberty Island: the eleven-pointed star of the old fort under the pedestal, lawns, trees, paths; the harbour. */
export function buildHarbour() {
  const g = new THREE.Group(), rand = rng(1885);
  const normals = ripples(); normals.repeat.set(40, 40);
  const water = put(g, new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#3f6f80', roughness: 0.12, normalMap: normals, normalScale: new THREE.Vector2(0.5, 0.5), clearcoat: 0.6 }), 0, -0.6, 0);
  water.castShadow = false;
  const grass = new THREE.MeshStandardMaterial({ color: '#6c9c4a', roughness: 0.95 });
  const island = put(g, new THREE.CylinderGeometry(34, 36, 1.2, 48), grass, 0, -0.3, 0); island.scale.z = 0.7;
  put(g, new THREE.CylinderGeometry(36.5, 37, 0.8, 48), stone('#bdb3a0', 3), 0, -0.5, 0).scale.z = 0.7;
  // Fort Wood: an eleven-pointed star of granite walls.
  const star = new THREE.Shape();
  for (let k = 0; k <= 22; k++) { const a = (k / 22) * TAU, r = k % 2 ? 9 : 13; const v = [Math.sin(a) * r, Math.cos(a) * r]; if (k) star.lineTo(...v); else star.moveTo(...v); }
  const fort = put(g, new THREE.ExtrudeGeometry(star, { depth: 1.6, bevelEnabled: false }).rotateX(-Math.PI / 2), stone('#cfc6b4', 9), 0, 0, 0);
  void fort;
  put(g, new THREE.CylinderGeometry(8.5, 8.5, 0.05, 32), toy('#d9d2c2', { roughness: 0.9 }), 0, 1.62, 0);
  const ped = pedestal(); ped.position.y = 1.6; g.add(ped);
  // Trees and paths round the lawns.
  const leaf = [toy('#4f8a3a', { roughness: 0.9 }), toy('#5f9a45', { roughness: 0.9 })];
  for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU, r = 19 + (k % 3) * 3; const x = Math.sin(a) * r, z = Math.cos(a) * r * 0.7; put(g, new THREE.CylinderGeometry(0.15, 0.22, 2, 6), toy('#6a5038'), x, 1, z); put(g, new THREE.IcosahedronGeometry(1.3 + rand() * 0.6, 1), leaf[k % 2], x, 2.8, z); }
  // Manhattan across the water, ahead and to the left: towers with lit windows, one very tall.
  const city = new THREE.Group(); g.add(city);
  for (let k = 0; k < 60; k++) {
    const x = -190 + k * 4.6 + (rand() - 0.5) * 2, z = 170 + rand() * 40, h = 8 + rand() * 30 + (k === 34 ? 60 : 0);
    const m = new THREE.MeshStandardMaterial({ map: windows(['#9fb0bd', '#b8c2ca', '#c9c2b4', '#8b9aa8'][k % 4], '#2c3e50', 900 + k), roughness: 0.4, metalness: 0.2 });
    m.map.repeat.set(2, h / 4);
    put(city, new THREE.BoxGeometry(4 + rand() * 2, h, 4 + rand() * 2), m, x, h / 2, z);
    if (k === 34) put(city, new THREE.ConeGeometry(0.4, 12, 6), toy('#c9ccd0', { metalness: 0.8 }), x, h + 6, z);
  }
  put(g, new THREE.BoxGeometry(260, 2, 60), stone('#a9a090', 15), -60, 0, 195);
  // A ferry, crossing.
  const ferry = new THREE.Group(); g.add(ferry);
  put(ferry, new RoundedBoxGeometry(9, 1.4, 3, 3, 0.3), toy('#f2f4f6'), 0, 0.3, 0);
  put(ferry, new THREE.BoxGeometry(6, 1.2, 2.6), toy('#1d3557'), -0.5, 1.5, 0);
  put(ferry, new THREE.BoxGeometry(6.2, 0.2, 2.8), toy('#f2f4f6'), -0.5, 2.2, 0);
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), r = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, r); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 14; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.85, depthWrite: false, fog: false })); const s = 60 + rand() * 50; c.scale.set(s, s / 2, 1); const a = rand() * TAU; c.position.set(Math.cos(a) * 280, 70 + rand() * 60, Math.sin(a) * 280); g.add(c); }
  return Object.assign(g, { ferry, flow(t) { normals.offset.set(t * 0.01, t * 0.015); ferry.position.set(-60 + ((t * 2.5) % 140), 0, 60); } });
}

/** A small Eiffel Tower, as an iron-lattice ghost beside the pylon: four curved legs, two decks, the spire. */
export function buildEiffel() {
  const g = new THREE.Group();
  const lattice = canvasTexture(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(122,59,42,1)'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke(); });
  lattice.wrapS = lattice.wrapT = THREE.RepeatWrapping; lattice.repeat.set(1, 6);
  const mat = new THREE.MeshStandardMaterial({ map: lattice, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, color: '#b3593c', metalness: 0.5 });
  const solid = toy('#7a3b2a', { metalness: 0.5 });
  put(g, new THREE.CylinderGeometry(0.15, 2.2, 6, 4, 1, true).rotateY(Math.PI / 4), mat, 0, 3, 0);
  put(g, new THREE.CylinderGeometry(0.05, 0.6, 5, 4, 1, true).rotateY(Math.PI / 4), mat, 0, 8.4, 0);
  put(g, new THREE.BoxGeometry(2.0, 0.15, 2.0), solid, 0, 2.2, 0);
  put(g, new THREE.BoxGeometry(1.0, 0.12, 1.0), solid, 0, 5.8, 0);
  put(g, new THREE.CylinderGeometry(0.02, 0.06, 1.4, 6), solid, 0, 11.6, 0);
  return g;
}

/** Wind: streaks of air blowing across. `blow(t, k)`. */
export function buildWind(centre) {
  const g = new THREE.Group(), map = canvasTexture(256, 16, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, h / 2 - 2, w, 4); });
  const streaks = Array.from({ length: 16 }, (_, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false })); s.userData = { y: 12 + (k % 8) * 3.3, z: ((k * 7) % 9) - 4, ph: (k * 0.37) % 1 }; s.scale.set(9, 0.6, 1); g.add(s); return s; });
  return Object.assign(g, { blow(t, k) { streaks.forEach((s) => { const life = (t * 0.6 + s.userData.ph) % 1; s.visible = k > 0; s.position.set(centre.x - 18 + life * 36, centre.y + s.userData.y, centre.z + s.userData.z + 3); s.material.opacity = k * Math.sin(life * Math.PI) * 0.7; }); } });
}

/** The close-up of how thin the skin is: a piece of her copper next to two coins, stacked, at the same scale. */
export const SHEET = new THREE.Vector3(500, 0, 0);
export function buildSheet() {
  const g = new THREE.Group(); g.position.copy(SHEET); g.scale.setScalar(4);
  const wood = canvasTexture(256, 256, (c, w, h) => { const r = rng(9); c.fillStyle = '#6b4a30'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { c.fillStyle = `rgba(${r() < 0.5 ? '30,18,8' : '150,105,65'},${r() * 0.18})`; c.fillRect(0, y, w, 2); } });
  put(g, new THREE.BoxGeometry(8, 0.2, 5), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55 }), 0, -0.1, 0);
  // A curl of green copper, 2.4 mm against coins of 1.5 mm each: shown 10 times life size.
  const copper = new THREE.MeshStandardMaterial({ map: foldsTex(), color: '#7fb5a0', metalness: 0.25, roughness: 0.5, side: THREE.DoubleSide });
  const edge = new THREE.MeshStandardMaterial({ color: '#c8794a', metalness: 0.8, roughness: 0.3 });
  const sheet = put(g, new THREE.BoxGeometry(2.4, 0.024, 1.6), [edge, edge, copper, copper, edge, edge], -0.65, 0.012, 0);
  void sheet;
  const coin = new THREE.MeshStandardMaterial({ color: '#c9a227', metalness: 0.9, roughness: 0.25 });
  const face = canvasTexture(128, 128, (c, w) => { c.fillStyle = '#d8b44a'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, TAU); c.fill(); c.strokeStyle = '#a8822a'; c.lineWidth = 6; c.beginPath(); c.arc(w / 2, w / 2, w / 2 - 8, 0, TAU); c.stroke(); c.fillStyle = '#b8902a'; c.beginPath(); c.ellipse(w / 2, w / 2, 22, 30, 0, 0, TAU); c.fill(); });
  const coins = [0, 1].map((k) => put(g, new THREE.CylinderGeometry(0.42, 0.42, 0.015, 40), [coin, new THREE.MeshStandardMaterial({ map: face, metalness: 0.7, roughness: 0.3 }), coin], 1.0, 0.0075 + k * 0.0152, 0.38));
  /** Slides the coins in from the right (0 away, 1 in place). */
  return Object.assign(g, { slide(p) { coins.forEach((c, k) => { c.position.x = 1.0 + (1 - p) * (1.4 + k * 0.5); }); } });
}
