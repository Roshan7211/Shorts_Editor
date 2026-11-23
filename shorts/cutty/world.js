/*
 * The places of "The Cutty Sark", in metres:
 *
 *   GREENWICH (origin)  the dry dock the ship stands in (bow +x), ground level y = G round it; the glass "sea" that
 *                       wraps the hull at ground level after the restoration (`glassSea(p)` grows it); paving, lawns,
 *                       trees; behind the ship (−z) the Old Royal Naval College's twin domed towers and colonnades;
 *                       beyond the river (+z far off) Canary Wharf's towers.
 *   SEA (2000, 0, 0)    open ocean for the ship racing under sail: water to the horizon, a low sun.
 *   STORE (3000, 0, 0)  a big shed where the masts, yards and planks lie on racks, safe.
 * Plus the fire (flames and smoke, `fire.set(t, p)`), two fire engines, and the industrial vacuum cleaner.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { L, B } from './ship.js';

export const G = 2.2;                         // ground level around the dock (a shallow dock, so the hull shows)
export const LIFT = 3.3;                      // the ship raised 3.3 m above the dock floor
export const SEA = new THREE.Vector3(2000, 0, 0);
export const STORE = new THREE.Vector3(8000, 0, 0);
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const matte = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough });

const portland = (repeat = [4, 4]) => new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(256, 256, (c, w, h) => pixels(c, w, h, (u, v) => { const j = (v * 8) % 1 < 0.03 || ((u * 4 + Math.floor(v * 8) * 0.5) % 1) < 0.015; const k = j ? 0.78 : 0.92 + noise(u * 6, v * 6, 3, 5) * 0.08; return [236 * k, 230 * k, 214 * k]; }), { repeat }) });
const paving = (repeat) => new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const j = (u * 6) % 1 < 0.02 || (v * 6) % 1 < 0.02; const k = j ? 0.55 : 0.7 + noise(u * 8, v * 8, 3, 5) * 0.12; return [140 * k, 134 * k, 124 * k]; }), { repeat }) });
const grass = (repeat) => new THREE.MeshStandardMaterial({ roughness: 0.95, map: tex(256, 256, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.75 + noise(u * 10, v * 10, 3, 5) * 0.3; return [70 * k, 122 * k, 52 * k]; }), { repeat }) });

/* ------------------------------------------------------------ greenwich --- */

/** One of the Naval College's twin towers: a square base with columns, a drum ringed with columns, a lead dome,
 * a lantern; a long colonnade running back from it. Faces +z. */
function collegeTower(parent, x, z) {
  const g = grp(parent, x, G, z), stone = portland([2, 3]);
  add(g, new THREE.BoxGeometry(16, 14, 16), stone, [0, 7, 0]);
  add(g, new THREE.BoxGeometry(17, 1.2, 17), stone, [0, 14.6, 0]);
  for (let k = -3; k <= 3; k++) add(g, new THREE.CylinderGeometry(0.55, 0.6, 12, 14), stone, [k * 2.1, 6.5, 8.6]);
  add(g, new THREE.CylinderGeometry(6, 6.4, 7, 32), stone, [0, 18.6, 0]);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; add(g, new THREE.CylinderGeometry(0.4, 0.45, 6.4, 10), stone, [Math.cos(a) * 6.7, 18.6, Math.sin(a) * 6.7]); }
  add(g, new THREE.CylinderGeometry(7.1, 7.1, 0.8, 32), stone, [0, 22.4, 0]);
  const lead = new THREE.MeshStandardMaterial({ color: '#7e8a8e', roughness: 0.55, metalness: 0.3 });
  add(g, new THREE.SphereGeometry(5.6, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lead, [0, 22.8, 0]).scale.set(1, 1.15, 1);
  add(g, new THREE.CylinderGeometry(1.1, 1.3, 3, 12), stone, [0, 30, 0]);
  add(g, new THREE.ConeGeometry(1.2, 2.2, 12), lead, [0, 32.6, 0]);
  add(g, new THREE.SphereGeometry(0.4, 10, 8), metal('#d8b04a', 0.3), [0, 34, 0]);
  // The colonnade running back from the tower.
  add(g, new THREE.BoxGeometry(14, 1, 60), stone, [0, 9.5, -38]);
  for (let k = 0; k < 18; k++) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.5, 0.55, 9, 12), stone, [s * 5.5, 4.5, -10 - k * 3.4]);
  add(g, new THREE.BoxGeometry(10, 9, 60), new THREE.MeshStandardMaterial({ color: '#c8c0ae', roughness: 0.9 }), [0, 4.5, -38]);
  return g;
}

export function buildGreenwich() {
  const g = new THREE.Group();
  const DW = B + 9, DL = L + 14;
  // The ground around the dock: paving next to it, lawns beyond, the dock a pit with stone walls and floor.
  const pave = paving([20, 20]);
  for (const [x, z, w, d] of [[0, -DW / 2 - 30, 240, 60], [0, DW / 2 + 30, 240, 60], [-DL / 2 - 40, 0, 80, DW], [DL / 2 + 40, 0, 80, DW]]) add(g, new THREE.BoxGeometry(w, 0.4, d), pave, [x, G - 0.2, z]);
  add(g, new THREE.BoxGeometry(400, 0.3, 300), grass([40, 30]), [0, G - 0.5, -190]);
  const dockStone = new THREE.MeshStandardMaterial({ color: '#8c8478', roughness: 0.9, map: tex(256, 256, (c, w, h) => pixels(c, w, h, (u, v) => { const j = (v * 10) % 1 < 0.04 || ((u * 5 + Math.floor(v * 10) * 0.5) % 1) < 0.02; const k = j ? 0.7 : 0.88 + noise(u * 8, v * 8, 3, 5) * 0.12; return [150 * k, 142 * k, 128 * k]; }), { repeat: [10, 2] }) });
  add(g, new THREE.BoxGeometry(DL, 0.3, DW), dockStone, [0, -0.15, 0]);
  for (const s of [-1, 1]) { add(g, new THREE.BoxGeometry(DL, G, 0.6), dockStone, [0, G / 2, s * DW / 2]); add(g, new THREE.BoxGeometry(0.6, G, DW), dockStone, [s * DL / 2, G / 2, 0]); }
  // Iron railings round the dock's edge.
  const iron = paint('#1a1d20', { rough: 0.35, coat: 0.5 });
  for (const s of [-1, 1]) for (let x = -DL / 2; x <= DL / 2; x += 1.2) add(g, new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), iron, [x, G + 0.55, s * (DW / 2 + 0.3)]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(DL, 0.06, 0.06), iron, [0, G + 1.1, s * (DW / 2 + 0.3)]);
  // Keel blocks the old ship sat on.
  const blocks = grp(g); for (let x = -26; x <= 26; x += 4) add(blocks, new THREE.BoxGeometry(1.2, LIFT, 1.6), wood('#5a4028'), [x, LIFT / 2, 0]);
  // The college behind, across a lawn; the river and Canary Wharf far off in front.
  collegeTower(g, -30, -150); collegeTower(g, 30, -150);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(900, 160).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4a6a72', roughness: 0.15, clearcoat: 0.5 }));
  river.position.set(0, G - 1.2, 120); g.add(river);
  const cw = grp(g, 260, G, 360);
  { const glassy = new THREE.MeshPhysicalMaterial({ color: '#8aa0b4', roughness: 0.15, metalness: 0.6 });
    add(cw, new THREE.BoxGeometry(30, 230, 30), glassy, [0, 115, 0]); add(cw, new THREE.ConeGeometry(21, 22, 4), glassy, [0, 241, 0]).rotation.y = Math.PI / 4;
    for (const [x, h] of [[-50, 190], [45, 200], [-90, 150], [90, 140]]) add(cw, new THREE.BoxGeometry(26, h, 26), glassy, [x, h / 2, -20]); }
  // Trees along the paths.
  const leaf = [matte('#3f7a35'), matte('#4f8a3f'), matte('#356a2e')], trunk = matte('#5a4632');
  for (let k = 0; k < 26; k++) { const x = -110 + k * 9, z = k % 2 ? -42 : -60; add(g, new THREE.CylinderGeometry(0.3, 0.45, 4, 8), trunk, [x, G + 2, z]); const c = add(g, new THREE.IcosahedronGeometry(3.2, 1), leaf[k % 3], [x, G + 6, z]); c.scale.set(1, 1.2, 1); }
  // The glass "sea": a skirt from the hull at ground level out to the dock's edges, rippled, with the steel frame.
  const sea = grp(g);
  const seaGeo = new THREE.PlaneGeometry(DL - 1, DW - 1, 60, 16).rotateX(-Math.PI / 2);
  // From the hull's waterline (3.7 m above the ground at the middle) sloping down to the dock's edges, rippled.
  { const p = seaGeo.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k); const q = Math.min(1, Math.abs(z) / (DW / 2)); p.setY(k, 3.7 * (1 - q) ** 1.4 + 0.18 * Math.sin(x * 0.35 + z) * Math.cos(z * 0.6)); } seaGeo.computeVertexNormals(); }
  const seaMat = new THREE.MeshPhysicalMaterial({ color: '#4a86a8', roughness: 0.04, metalness: 0.5, transparent: true, opacity: 0.38, clearcoat: 1, side: THREE.DoubleSide });
  add(sea, seaGeo, seaMat, [0, G, 0], false);
  for (let x = -DL / 2 + 2; x < DL / 2; x += 4) { const pts = []; for (let k = 0; k <= 16; k++) { const z = -DW / 2 + (k / 16) * DW, q = Math.min(1, Math.abs(z) / (DW / 2)); pts.push(new THREE.Vector3(x, G + 3.7 * (1 - q) ** 1.4 + 0.05, z)); } add(sea, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.06, 6), metal('#d0d4d8', 0.3)); }
  sea.visible = false;
  return Object.assign(g, { sea, blocks, DW, DL, glassSea(p) { sea.visible = p > 0.01; sea.scale.set(1, 1, Math.max(0.01, p)); } });
}

/* ------------------------------------------------------------------ sea --- */

export function buildSea() {
  const g = new THREE.Group(); g.position.copy(SEA);
  // Kept well clear of Greenwich (x 0) and the store: a sea plane reaching under them showed through their floors.
  const geo = new THREE.PlaneGeometry(1600, 1600, 80, 80).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhysicalMaterial({ color: '#1e4a64', roughness: 0.18, metalness: 0.1, clearcoat: 0.6 });
  const water = add(g, geo, mat, [0, 0, 0], false);
  const base = geo.attributes.position.array.slice();
  return Object.assign(g, {
    wave(t) {
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) { const x = base[k * 3], z = base[k * 3 + 2]; if (Math.abs(x) > 400 || Math.abs(z) > 400) continue; p.setY(k, 0.5 * Math.sin(x * 0.05 + t * 1.3) + 0.35 * Math.sin(z * 0.08 + t * 1.7) + 0.2 * Math.sin((x + z) * 0.15 + t * 2.3)); }
      p.needsUpdate = true; geo.computeVertexNormals(); void water;
    },
  });
}

/* ---------------------------------------------------------------- store --- */

/** A big shed: a steel frame, corrugated walls, racks with the masts and yards laid on them, stacks of planks, crates
 * labelled with what's inside. */
export function buildStore() {
  const g = new THREE.Group(); g.position.copy(STORE);
  add(g, new THREE.BoxGeometry(80, 0.3, 40), matte('#7a766e', 0.9), [0, -0.15, 0]);
  const corr = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.4, side: THREE.BackSide, map: tex(256, 64, (c, w, h) => { for (let x = 0; x < w; x += 8) { c.fillStyle = x % 16 ? '#9aa2a8' : '#848c92'; c.fillRect(x, 0, 8, h); } }, { repeat: [20, 1] }) });
  add(g, new THREE.BoxGeometry(80, 16, 40), corr, [0, 8, 0]);
  for (let x = -36; x <= 36; x += 8) add(g, new THREE.BoxGeometry(0.4, 16, 0.4), metal('#5a6066', 0.4), [x, 8, -19.5]);
  for (let x = -30; x <= 30; x += 15) { const l = new THREE.PointLight('#fff2dc', 1.4, 40, 2); l.position.set(x, 14, 0); g.add(l); add(g, new THREE.BoxGeometry(2, 0.2, 0.6), lamp('#fff6e8', 2), [x, 15.6, 0]); }
  const rack = metal('#c8641e', 0.5), spar = paint('#e8e2d4', { rough: 0.45 }), dark = paint('#2a2018', { rough: 0.5 });
  // Masts on racks.
  for (let k = 0; k < 3; k++) { const z = 2 + k * 4; for (let x = -30; x <= 30; x += 10) add(g, new THREE.BoxGeometry(0.4, 1.4 + k * 0.6, 1.2), rack, [x, 0.7 + k * 0.3, z]); add(g, new THREE.CylinderGeometry(0.4, 0.5, 60, 12).rotateZ(Math.PI / 2), k ? dark : spar, [0, 1.6 + k * 0.6, z]); }
  // Planks in stacks; crates.
  const plank = wood('#8a6a42');
  for (let s = 0; s < 4; s++) for (let r = 0; r < 8; r++) add(g, new THREE.BoxGeometry(12, 0.25, 0.4), plank, [-24 + s * 15, 0.2 + r * 0.28, -10 + (r % 2) * 0.1]);
  const crate = wood('#a07a48');
  [['DECKHOUSE', -20], ['RIGGING', -5], ['FITTINGS', 10], ['WHEEL', 24]].forEach(([word, x]) => { add(g, new THREE.BoxGeometry(5, 3, 3), crate, [x, 1.5, -15]); const d = decal(word, 4, 0.8, { colour: '#1a1410', font: '900 200px Arial, sans-serif' }); d.position.set(x, 1.8, -13.48); g.add(d); });
  return g;
}

/* ----------------------------------------------------------------- fire --- */

/** Flames and smoke along the ship: sprites, additive flames that flicker, dark smoke that rises. `set(t, p)` with p
 * the fire's strength (0 out .. 1 raging); `place(points)` where along the ship they burn. Orange lights go with it. */
export function buildFire(n = 46) {
  const g = new THREE.Group();
  const flameTex = tex(128, 256, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h * 0.75, 2, w / 2, h * 0.6, h * 0.55); gr.addColorStop(0, 'rgba(255,250,210,1)'); gr.addColorStop(0.25, 'rgba(255,190,60,0.95)'); gr.addColorStop(0.6, 'rgba(255,90,20,0.6)'); gr.addColorStop(1, 'rgba(120,20,0,0)'); c.fillStyle = gr; c.beginPath(); c.moveTo(w / 2, 0); c.quadraticCurveTo(w, h * 0.55, w / 2, h); c.quadraticCurveTo(0, h * 0.55, w / 2, 0); c.fill(); });
  const smokeTex = tex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(60,56,52,0.85)'); gr.addColorStop(1, 'rgba(40,38,36,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const flames = [], smokes = [], spots = [];
  for (let k = 0; k < n; k++) {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameTex, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false }));
    g.add(f); flames.push(f);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })); g.add(s); smokes.push(s);
  }
  const lights = [0, 1, 2].map(() => { const l = new THREE.PointLight('#ff7a2a', 0, 90, 2); g.add(l); return l; });
  return Object.assign(g, {
    place(points) { spots.length = 0; spots.push(...points); },
    set(t, p) {
      g.visible = p > 0.01;
      flames.forEach((f, k) => {
        const s = spots[k % spots.length] ?? new THREE.Vector3(); const ph = k * 1.37;
        const flick = 0.75 + 0.25 * Math.sin(t * 11 + ph) + 0.15 * Math.sin(t * 23 + ph * 2);
        const h = (5 + (k % 6) * 1.4) * p * flick;
        f.position.set(s.x + Math.sin(ph) * 1.2, s.y + h * 0.45, s.z + Math.cos(ph) * 1.6); f.scale.set(h * 0.55, h, 1);
        f.material.opacity = Math.min(1, p * 1.4);
      });
      smokes.forEach((sm, k) => {
        const s = spots[k % spots.length] ?? new THREE.Vector3(); const u = ((t * 0.25 + k / smokes.length) % 1);
        sm.position.set(s.x + u * 6 + Math.sin(k) * 2, s.y + 4 + u * 30, s.z + Math.cos(k) * 2); sm.scale.setScalar((4 + u * 16) * p);
        sm.material.opacity = 0.75 * (1 - u) * p;
      });
      lights.forEach((l, k) => { const s = spots[Math.floor((k / 3) * spots.length)] ?? new THREE.Vector3(); l.position.set(s.x, s.y + 6, s.z + (k - 1) * 9); l.intensity = 4000 * p * (0.8 + 0.2 * Math.sin(t * 13 + k)); });
    },
  });
}

/** A fire engine: red, a white stripe, a ladder on top, blue lights that flash (`flash(t)`). Faces +x. */
export function buildFireEngine() {
  const g = new THREE.Group(), red = paint('#c81810', { rough: 0.3, coat: 0.8 });
  add(g, new THREE.BoxGeometry(8, 2.6, 2.5), red, [0, 2.0, 0]);
  add(g, new THREE.BoxGeometry(2.4, 2.2, 2.5), red, [4.6, 1.9, 0]);
  add(g, new THREE.BoxGeometry(0.05, 1.0, 2.2), glass('#1a2630', 0.05), [5.82, 2.4, 0]).rotation.z = 0.15;
  add(g, new THREE.BoxGeometry(10.4, 0.35, 2.55), paint('#f4f0e0', { rough: 0.4 }), [0.8, 1.3, 0]);
  for (const x of [-2.6, 1.2, 4.6]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.55, 0.55, 0.4, 18).rotateX(Math.PI / 2), rubber(), [x, 0.55, s * 1.15]);
  const ladder = grp(g, -3, 3.4, 0); for (const s of [-1, 1]) add(ladder, new THREE.BoxGeometry(9, 0.12, 0.12), metal('#c8ccd0', 0.3), [4.5, 0, s * 0.45]); for (let x = 0.3; x < 9; x += 0.6) add(ladder, new THREE.BoxGeometry(0.08, 0.08, 0.9), metal('#c8ccd0', 0.3), [x, 0, 0]);
  ladder.rotation.z = 0.5;
  const blues = [-1, 1].map((s) => add(g, new THREE.BoxGeometry(0.3, 0.25, 0.4), new THREE.MeshStandardMaterial({ color: '#2040ff', emissive: '#3a5aff', emissiveIntensity: 0 }), [5.3, 3.1, s * 0.8], false));
  const glow = new THREE.PointLight('#3a5aff', 0, 25, 2); glow.position.set(5.3, 3.4, 0); g.add(glow);
  return Object.assign(g, { ladder, flash(t) { const on = Math.floor(t * 4) % 2; blues.forEach((b, k) => { b.material.emissiveIntensity = (k === on ? 4 : 0.2); }); glow.intensity = on ? 60 : 10; } });
}

/** A jet of water from a hose: sprites along a falling arc from `from` towards `to`. `set(t, on)`. */
export function buildJet(n = 30) {
  const g = new THREE.Group();
  const t2 = tex(64, 64, (c, w, h) => { const gr = c.createRadialGradient(w / 2, h / 2, 1, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(220,240,255,0.9)'); gr.addColorStop(1, 'rgba(200,230,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); });
  const drops = Array.from({ length: n }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t2, transparent: true, depthWrite: false })); g.add(s); return s; });
  return Object.assign(g, {
    set(t, from, to, on) {
      g.visible = on;
      drops.forEach((d, k) => { const u = ((t * 1.4 + k / n) % 1); d.position.lerpVectors(from, to, u); d.position.y += Math.sin(u * Math.PI) * 6; d.scale.setScalar(0.6 + u * 1.6); d.material.opacity = 0.8 * (1 - u * 0.6); });
    },
  });
}

/** The industrial vacuum cleaner: a yellow drum on castors, a grey hose; `overheat(p)` makes its motor glow and smoke. */
export function buildVacuum() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.32, 0.3, 0.7, 24), plastic('#f2c418', 0.4), [0, 0.45, 0]);
  add(g, new THREE.CylinderGeometry(0.34, 0.34, 0.18, 24), plastic('#2a2a2e', 0.4), [0, 0.88, 0]);
  const motor = add(g, new THREE.CylinderGeometry(0.2, 0.22, 0.14, 20), new THREE.MeshStandardMaterial({ color: '#3a3a3e', emissive: '#ff3a10', emissiveIntensity: 0 }), [0, 1.02, 0]);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; add(g, new THREE.SphereGeometry(0.05, 8, 6), rubber(), [Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26]); }
  const hose = new THREE.CatmullRomCurve3([[0.3, 0.6, 0], [0.8, 0.3, 0.2], [1.3, 0.08, 0.6], [2.0, 0.06, 0.4]].map((p) => new THREE.Vector3(...p)));
  add(g, new THREE.TubeGeometry(hose, 30, 0.045, 8), rubber('#5a5e64'));
  const lightV = new THREE.PointLight('#ff5a1a', 0, 3, 2); lightV.position.set(0, 1.2, 0); g.add(lightV);
  return Object.assign(g, { overheat(p) { motor.material.emissiveIntensity = 3 * p; lightV.intensity = 4 * p; } });
}
