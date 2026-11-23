/*
 * The new pieces of "This bridge cost £53 million… and it doesn't exist", in the Wobbly Bridge's toy London (london.js:
 * the river along x, the banks at z = NORTH and SOUTH, St Paul's to the north, the Millennium Bridge along z at x = 0):
 *
 *   THE GARDEN BRIDGE (x = GX)  a wide planted deck arching gently across the river on two copper piers that flare out
 *                               under it; mounds of planting, about sixty trees, flower beds, a winding path, low rails.
 *                               `exist(p)` builds it (1) or makes it vanish slice by slice from the middle out (0).
 *   THE OFFICE (x = OFFICE)     a meeting room: a long table, chairs, stacks of paper, blueprints, the little model bridge.
 * Plus the toy people (`toyPerson`), a bike, the entrance sign, a stack of paper.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { NORTH, SOUTH, WATER } from './london.js';

export const GX = -46, GW = 4.2;               // the garden bridge's x and its deck width
export const OFFICE = new THREE.Vector3(2000, 0, 0);
const TAU = Math.PI * 2;
const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });

/** The deck's height at z: a gentle arch, highest mid-river. */
export const deckY = (z) => 0.25 + 1.3 * (1 - ((2 * (z - (SOUTH + NORTH) / 2)) / (SOUTH - NORTH)) ** 2);

/* ------------------------------------------------------------ the garden bridge --- */

/** The garden bridge, or a little model of it (`scale`). Faces along z, centred on x = 0 of its group. */
export function buildGardenBridge() {
  const g = new THREE.Group(), r = rng(270);
  const N = 22, len = SOUTH - NORTH, step = len / N;
  const deckM = toy('#c9b89a', { roughness: 0.85 }), edge = toy('#8a6a4a'), copper = new THREE.MeshPhysicalMaterial({ color: '#c98a5a', metalness: 0.75, roughness: 0.32, clearcoat: 0.4 });
  const leaf = ['#4f8f3f', '#3f7a33', '#5a9a44', '#6aa64c', '#7cb455'].map((c) => toy(c, { roughness: 0.9 })), trunk = toy('#6b5640');
  const beds = ['#e85a8a', '#f2c418', '#9a5ad8', '#ffffff', '#ff8a3a'].map((c) => toy(c, { roughness: 0.7 }));
  const path = toy('#e8dcc4', { roughness: 0.9 });
  const slices = [];
  for (let k = 0; k < N; k++) {
    const z0 = NORTH + k * step, zc = z0 + step / 2, y = deckY(zc);
    const s = new THREE.Group(); s.position.set(0, y, zc); g.add(s);
    // The deck slab, its brown edge, a soil mound of planting either side of the path.
    put(s, new THREE.BoxGeometry(GW, 0.35, step + 0.02), deckM, 0, -0.18, 0);
    for (const sx of [-1, 1]) put(s, new THREE.BoxGeometry(0.12, 0.5, step + 0.02), edge, sx * GW / 2, -0.05, 0);
    const wind = Math.sin(k * 0.55) * 0.55;
    for (const sx of [-1, 1]) { const m = put(s, new THREE.SphereGeometry(1, 16, 10, 0, TAU, 0, Math.PI / 2), leaf[(k + (sx > 0 ? 1 : 0)) % 5], sx * 1.2 + wind * 0.3, 0, 0); m.scale.set(0.85 - sx * wind * 0.25, 0.42, step * 0.55); }
    put(s, new THREE.BoxGeometry(0.75, 0.04, step + 0.02), path, wind, 0.01, 0);
    // Trees: two or three per slice, bigger towards mid-river (as the plan had: tall by the piers, small at the ends).
    const big = 1 - Math.abs((k + 0.5) / N - 0.5) * 2;
    for (let n = 0; n < 3; n++) {
      if (r() < 0.25) continue;
      const sx = n === 1 ? (r() < 0.5 ? -1 : 1) : n ? 1 : -1, h = 0.8 + big * 1.6 + r() * 0.4;
      const tx = sx * (1.1 + r() * 0.6) + wind * 0.2, tz = (r() - 0.5) * step;
      put(s, new THREE.CylinderGeometry(0.06, 0.09, h, 6), trunk, tx, h / 2, tz);
      put(s, new THREE.IcosahedronGeometry(0.45 + big * 0.55, 1), leaf[(n + k) % 5], tx, h + 0.25, tz);
    }
    // Flower dots along the bed edges.
    for (let n = 0; n < 6; n++) put(s, new THREE.SphereGeometry(0.07, 6, 5), beds[(n + k) % 5], (n % 2 ? -1 : 1) * (0.55 + r() * 0.3) + wind, 0.2, (r() - 0.5) * step);
    // Low wooden rails.
    for (const sx of [-1, 1]) put(s, new THREE.BoxGeometry(0.06, 0.06, step), edge, sx * (GW / 2 - 0.05), 0.55, 0);
    slices.push({ s, k });
  }
  // Two copper piers that flare out under the deck, standing in the river.
  const piers = [];
  for (const zp of [-11, 11]) {
    const p = new THREE.Group(); p.position.set(0, 0, (SOUTH + NORTH) / 2 + zp); g.add(p);
    const top = deckY(p.position.z) - 0.35;
    const prof = [[0.55, WATER - 1], [0.5, WATER + 0.5], [0.6, top - 2.5], [1.2, top - 1], [GW / 2 + 0.1, top]].map(([rr, y]) => new THREE.Vector2(rr, y));
    put(p, new THREE.LatheGeometry(prof, 32), copper).scale.set(1, 1, 1.8);
    piers.push(p);
  }
  return Object.assign(g, {
    slices, piers,
    /** 1 whole .. 0 gone: slices vanish from the middle outwards, shrinking into the water. */
    exist(p) {
      slices.forEach(({ s, k }) => { const d = Math.abs((k + 0.5) / N - 0.5) * 2, q = Math.max(0, Math.min(1, (p - (1 - d) * 0.6) / 0.4)); s.visible = q > 0.01; s.scale.setScalar(Math.max(0.01, q)); s.position.y = deckY(s.position.z) * q + (q - 1) * 2; });
      piers.forEach((pp) => { pp.visible = p > 0.05; pp.scale.y = Math.max(0.01, Math.min(1, p * 1.5)); });
    },
    /** Trees popping up, 0..1, along the bridge from the south end. */
    grow(p) { slices.forEach(({ s, k }) => s.children.forEach((c) => { if (c.geometry && c.geometry.type === 'IcosahedronGeometry') { const q = Math.max(0, Math.min(1, p * 1.4 - (N - 1 - k) / N * 0.4)); c.scale.setScalar(Math.max(0.01, q)); c.visible = q > 0.01; } })); },
  });
}

/* --------------------------------------------------------------- the office --- */

function blueprint() {
  return canvasTexture(512, 360, (c, w, h) => {
    c.fillStyle = '#1e4a8a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 1; for (let x = 0; x < w; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.strokeStyle = '#ffffff'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(40, 200); c.quadraticCurveTo(w / 2, 120, w - 40, 200); c.stroke();
    c.beginPath(); c.moveTo(40, 230); c.quadraticCurveTo(w / 2, 150, w - 40, 230); c.stroke();
    for (const x of [180, 330]) { c.beginPath(); c.moveTo(x - 10, 215); c.lineTo(x - 25, 320); c.moveTo(x + 10, 215); c.lineTo(x + 25, 320); c.stroke(); }
    for (let k = 0; k < 12; k++) { const x = 70 + k * 32; c.beginPath(); c.arc(x, 175 - Math.sin((k / 11) * Math.PI) * 40, 12, 0, TAU); c.stroke(); }
    c.fillStyle = '#ffffff'; c.font = '700 26px Arial, sans-serif'; c.fillText('GARDEN BRIDGE - ELEVATION', 40, 40);
  });
}

export function buildOffice() {
  const g = new THREE.Group(); g.position.copy(OFFICE);
  const wood = toy('#8a5a34', { roughness: 0.5 });
  put(g, new THREE.BoxGeometry(12, 0.1, 10), toy('#7a8a96', { roughness: 0.9 }), 0, -0.05, 0);
  for (const [x, z, w, d] of [[0, -5, 12, 0.2], [-6, 0, 0.2, 10], [6, 0, 0.2, 10]]) put(g, new THREE.BoxGeometry(w, 4, d), toy('#e8e2d6', { roughness: 0.9 }), x, 2, z);
  // A window strip with the city outside (just a light band), a clock.
  put(g, new THREE.BoxGeometry(8, 1.6, 0.05), new THREE.MeshStandardMaterial({ color: '#cfe4f6', emissive: '#bcd6ee', emissiveIntensity: 0.25 }), 0, 2.3, -4.88);
  // The long table.
  const table = new THREE.Group(); table.position.set(0, 0, 0); g.add(table);
  put(table, new RoundedBoxGeometry(5, 0.12, 2, 2, 0.04), wood, 0, 0.78, 0);
  for (const [x, z] of [[-2.2, -0.8], [2.2, -0.8], [-2.2, 0.8], [2.2, 0.8]]) put(table, new THREE.CylinderGeometry(0.05, 0.05, 0.78, 8), toy('#3a3a3e'), x, 0.39, z);
  // Blueprints on it, stacks of paper, coffee cups.
  const bp = new THREE.MeshStandardMaterial({ map: blueprint(), roughness: 0.8 });
  const sheets = [[-1.4, 0.2, 0.15], [-0.5, -0.4, -0.2], [1.5, 0.3, 0.3]].map(([x, z, a]) => { const m = put(table, new THREE.BoxGeometry(1.2, 0.01, 0.85), [null, null, bp, null, null, null].map((t, i) => (i === 2 ? bp : toy('#1e4a8a'))), x, 0.85, z); m.rotation.y = a; return m; });
  const paper = toy('#f6f4ee', { roughness: 0.9 });
  const stacks = [];
  // Each pile has its own sheet-edge texture (fine grey lines), so a scene can stretch a pile and keep the sheets thin
  // by raising the texture's repeat with it.
  for (const [x, z, h] of [[1.9, -0.6, 0.35], [2.1, 0.55, 0.5], [-2.0, -0.5, 0.28]]) {
    const map = canvasTexture(64, 64, (c, w, hh) => { c.fillStyle = '#f5f2ea'; c.fillRect(0, 0, w, hh); for (let y = 0; y < hh; y += 8) { c.fillStyle = (y / 8) % 2 ? '#c9c0ad' : '#b3a990'; c.fillRect(0, y, w, 2); } });
    map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1, h * 4);
    stacks.push(put(table, new THREE.BoxGeometry(0.42, h, 0.3), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }), x, 0.84 + h / 2, z));
  }
  for (const [x, z] of [[-0.9, 0.7], [0.6, -0.75], [1.1, 0.75]]) { put(table, new THREE.CylinderGeometry(0.05, 0.04, 0.1, 12), toy('#ffffff'), x, 0.89, z); }
  // The model bridge on a little board in the middle.
  const model = buildGardenBridge(); model.scale.setScalar(0.03); model.position.set(0.3, 0.86, 0); model.rotation.y = Math.PI / 2; table.add(model);
  put(table, new THREE.BoxGeometry(2.1, 0.03, 0.9), toy('#4a7a9a', { roughness: 0.3 }), 0.3, 0.855, 0);
  // Chairs round the table.
  const chairs = [];
  for (let k = 0; k < 8; k++) { const x = -1.8 + (k % 4) * 1.2, z = k < 4 ? -1.35 : 1.35; const c = new THREE.Group(); c.position.set(x, 0, z); g.add(c); put(c, new THREE.BoxGeometry(0.5, 0.06, 0.5), toy('#2a2e36'), 0, 0.48, 0); put(c, new THREE.BoxGeometry(0.5, 0.6, 0.06), toy('#2a2e36'), 0, 0.8, k < 4 ? -0.24 : 0.24); chairs.push(c); }
  const lamp = new THREE.PointLight('#fff2dc', 1.6, 14, 2); lamp.position.set(0, 3.4, 0); g.add(lamp);
  return Object.assign(g, { table, model, sheets, stacks, chairs });
}

/* ------------------------------------------------------------------ props --- */

/** A bicycle, side on along x: two wheels, a red frame. */
export function buildBike() {
  const g = new THREE.Group(), red = toy('#d7263d', { roughness: 0.4 }), tyre = toy('#151515');
  for (const x of [-0.32, 0.32]) put(g, new THREE.TorusGeometry(0.2, 0.025, 8, 24), tyre, x, 0.22, 0);
  for (const [a, b] of [[[-0.32, 0.22], [0, 0.45]], [[0, 0.45], [0.32, 0.22]], [[-0.32, 0.22], [0.05, 0.22]], [[0.05, 0.22], [0, 0.45]], [[0, 0.45], [0.28, 0.5]]]) {
    const A = new THREE.Vector3(a[0], a[1], 0), Bp = new THREE.Vector3(b[0], b[1], 0), len = A.distanceTo(Bp);
    const m = put(g, new THREE.CylinderGeometry(0.018, 0.018, len, 6), red, (A.x + Bp.x) / 2, (A.y + Bp.y) / 2, 0); m.rotation.z = Math.atan2(Bp.x - A.x, Bp.y - A.y) * -1;
  }
  put(g, new THREE.BoxGeometry(0.16, 0.03, 0.08), tyre, -0.02, 0.5, 0);
  put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6).rotateX(Math.PI / 2), toy('#2a2a2a'), 0.28, 0.52, 0);
  return g;
}

/** A sign on a post at the bridge's entrance: `lines` in white on `bg`. Faces +z. */
export function buildSign(lines, bg, w = 1.6, h = 0.9) {
  const g = new THREE.Group();
  const t = canvasTexture(512, Math.round((512 * h) / w), (c, cw, ch) => { c.fillStyle = bg; c.beginPath(); c.roundRect(6, 6, cw - 12, ch - 12, 26); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.stroke(); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = Math.min(78, (ch - 40) / lines.length * 0.8); c.font = `900 ${fs}px "Montserrat", "Arial Black", sans-serif`; const widest = Math.max(...lines.map((l) => c.measureText(l).width)); if (widest > cw - 60) { fs *= (cw - 60) / widest; c.font = `900 ${fs}px "Montserrat", "Arial Black", sans-serif`; } lines.forEach((l, k) => c.fillText(l, cw / 2, ch / 2 + (k - (lines.length - 1) / 2) * fs * 1.12)); });
  put(g, new RoundedBoxGeometry(w, h, 0.06, 2, 0.03), [null, null, null, null, null, null].map((_, k) => new THREE.MeshStandardMaterial(k === 4 ? { map: t, roughness: 0.5 } : { color: bg, roughness: 0.5 })), 0, 1.2, 0);
  put(g, new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), toy('#3a3e44'), 0, 0.6, -0.05);
  return g;
}

/* ------------------------------------------------------------ toy people --- */

const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc', '#b33a1e'];
/** One of the Wobbly Bridge's people: a pill in a bright shirt, a round head with hair and dot eyes, swinging limbs. */
export function toyPerson(k, shirt) {
  const p = new THREE.Group(), body = new THREE.Group(); p.add(body);
  const shirtM = toy(shirt ?? SHIRTS[k % SHIRTS.length]), skin = toy(SKIN[(k * 7) % SKIN.length]), hair = toy(HAIR[(k * 3) % HAIR.length], { roughness: 0.7 }), legM = toy('#2f3a4a', { roughness: 0.7 });
  put(body, new THREE.CapsuleGeometry(0.082, 0.13, 6, 16), shirtM, 0, 0.36, 0);
  const head = put(body, new THREE.SphereGeometry(0.072, 20, 14), skin, 0, 0.565, 0);
  put(body, new THREE.SphereGeometry(0.077, 20, 10, 0, TAU, 0, Math.PI * 0.42).rotateX(-0.35), hair, 0, 0.565, 0);
  for (const s of [-1, 1]) put(body, new THREE.SphereGeometry(0.0115, 8, 6), new THREE.MeshBasicMaterial({ color: '#141414' }), s * 0.026, 0.575, 0.066);
  const legs = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.04, 0.25, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.033, 0.18, 4, 10).translate(0, -0.12, 0), legM); return h; });
  const arms = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.1, 0.46, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.025, 0.15, 4, 8).translate(0, -0.1, 0), shirtM); return h; });
  return Object.assign(p, {
    head, legs, arms, body,
    walk(t, a = 0.5) { const s = Math.sin(t * 9) * a; legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.set(-s * 0.8, 0, 0); arms[1].rotation.set(s * 0.8, 0, 0); body.position.y = Math.abs(Math.sin(t * 9)) * 0.015; },
    still() { legs.forEach((l) => { l.rotation.set(0, 0, 0); }); arms.forEach((l) => { l.rotation.set(0, 0, 0); }); body.position.y = 0; body.rotation.set(0, 0, 0); },
    sit() { legs.forEach((l) => { l.rotation.x = -1.5; }); body.position.y = -0.12; },
    talk(t) { arms[1].rotation.set(-1.0 - 0.3 * Math.sin(t * 7), 0, 0); },
  });
}

/* ------------------------------------------------------ props for the rules --- */

/** A kite: a red and yellow diamond, spars and a bow tail, facing +z. `broken(q)` tears it apart (0 whole, 1 in bits). */
export function buildKite() {
  const g = new THREE.Group(), C = [0, 0.04];
  const P = { t: [0, 0.24], r: [0.15, 0.04], b: [0, -0.2], l: [-0.15, 0.04] };
  const parts = [['t', 'r', '#e63946'], ['r', 'b', '#ffd21e'], ['b', 'l', '#e63946'], ['l', 't', '#ffd21e']].map(([a, b, col]) => {
    const sh = new THREE.Shape(); sh.moveTo(...C); sh.lineTo(...P[a]); sh.lineTo(...P[b]); sh.lineTo(...C);
    const m = put(g, new THREE.ShapeGeometry(sh), toy(col, { side: THREE.DoubleSide, roughness: 0.5 }));
    const d = new THREE.Vector3((P[a][0] + P[b][0]) / 2 - C[0], (P[a][1] + P[b][1]) / 2 - C[1], 0).normalize();
    return { m, d };
  });
  const wood = toy('#5a3a22');
  const spars = [put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.44, 5), wood, 0, 0.02, 0.004), put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.3, 5).rotateZ(Math.PI / 2), wood, 0, 0.04, 0.004)];
  const tail = [0, 1, 2, 3].map((k) => put(g, new THREE.BoxGeometry(0.05, 0.025, 0.005), toy(k % 2 ? '#3fbf6f' : '#457b9d'), 0, -0.24 - k * 0.07, 0));
  return Object.assign(g, {
    fly(t) { tail.forEach((b, k) => { b.position.x = Math.sin(t * 6 + k) * 0.03 * (k + 1); b.rotation.z = Math.sin(t * 6 + k) * 0.6; }); },
    broken(q) {
      parts.forEach(({ m, d }, k) => { m.position.set(d.x * q * 0.25, d.y * q * 0.25 - q * q * 0.3, 0); m.rotation.set(q * (k + 1) * 0.9, q * (k - 1.5), q * 2 * (k % 2 ? 1 : -1)); });
      spars.forEach((s, k) => { s.rotation.z = q * (k ? -1.2 : 0.9); s.position.y = 0.03 - q * q * 0.25; });
      tail.forEach((b) => { b.visible = q < 0.3; });
    },
  });
}

/** A brass trumpet along z, the bell at +z. */
export function buildTrumpet() {
  const g = new THREE.Group(), gold = toy('#e9b434', { roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide });
  put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8).rotateX(Math.PI / 2), gold, 0, 0, 0);
  put(g, new THREE.CylinderGeometry(0.045, 0.012, 0.06, 14, 1, true).rotateX(Math.PI / 2), gold, 0, 0, 0.11);
  for (const x of [-0.015, 0, 0.015]) put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.03, 6), gold, x, 0.02, -0.01);
  return g;
}

/** A wooden soapbox to stand on and give a speech. */
export function buildCrate() {
  const g = new THREE.Group(), wood = toy('#b07a45', { roughness: 0.8 }), dark = toy('#7a5230', { roughness: 0.8 });
  put(g, new THREE.BoxGeometry(0.3, 0.15, 0.22), wood, 0, 0.075, 0);
  for (const y of [0.04, 0.11]) put(g, new THREE.BoxGeometry(0.305, 0.012, 0.225), dark, 0, y, 0);
  return g;
}

/** A phone, its screen lit, facing +z. */
export function buildPhone() {
  const g = new THREE.Group();
  put(g, new THREE.BoxGeometry(0.036, 0.066, 0.007), toy('#16181d', { roughness: 0.3 }));
  put(g, new THREE.PlaneGeometry(0.03, 0.058), new THREE.MeshBasicMaterial({ color: '#7fc4ff' }), 0, 0, 0.004);
  return g;
}

/** Iron gates across the bridge's end, `w` wide, with a red CLOSED sign in front. */
export function buildGate(w = GW + 0.4) {
  const g = new THREE.Group(), metal = toy('#22302a', { roughness: 0.4, metalness: 0.4 });
  for (const x of [-w / 2, w / 2]) put(g, new THREE.BoxGeometry(0.12, 1.3, 0.12), metal, x, 0.65, 0);
  for (const y of [0.12, 1.2]) put(g, new THREE.BoxGeometry(w, 0.06, 0.05), metal, 0, y, 0);
  const n = Math.round(w / 0.16);
  for (let k = 0; k < n; k++) put(g, new THREE.CylinderGeometry(0.015, 0.015, 1.15, 6), metal, -w / 2 + (k + 0.5) * (w / n), 0.66, 0);
  const closed = buildSign(['CLOSED'], '#b0202a', 0.9, 0.34); closed.position.set(0, -0.45, 0.12); g.add(closed);
  return g;
}
