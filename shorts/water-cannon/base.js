/*
 * The places of "This hill lasted 2 days", in the Wobbly Bridge's toy London (a person is about 0.65 tall; one unit is
 * about 2.8 m), bright and soft like that Short:
 *
 *   MARBLE ARCH (origin)  the white marble arch, three openings, columns, the attic; facing +z.
 *   THE MOUND (x = MX)    a stepped green hill beside it: three terraces of sedum panels (patchy, `patchy(p)`), small
 *                         trees, a zigzag stair up its +z face to a deck with railings on top; the scaffolding frame
 *                         it stands on shows at the edges. `grow(p)` raises it out of the ground; `strip(p)` takes it
 *                         apart from the top (panels, then the frame).
 *   Around: a road along +z with red buses and black cabs, cream terraces across it, Hyde Park's trees to the west and
 *   north, puffy clouds.
 * Plus the toy people (`toyPerson`), a ribbon and scissors, a crane, a red CLOSED sign, a FREE sign.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

export const MX = -15, MH = 9;                      // the Mound's centre x and its height (to the deck)
export const TERR = [[16, 14, 3.2], [12, 10.5, 6.2], [8.5, 7.5, 9]];   // terraces: width (x), depth (z), top height
const TAU = Math.PI * 2;
const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

/* -------------------------------------------------------------- textures --- */

const marble = () => { const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#e6e0d4'; g.fillRect(0, 0, w, h); const r = rng(7); for (let k = 0; k < 70; k++) { g.strokeStyle = `rgba(140,130,118,${0.12 + r() * 0.16})`; g.lineWidth = 1; g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (r() - 0.4) * 40; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } for (let y = 0; y < h; y += 32) { g.fillStyle = 'rgba(120,110,100,0.18)'; g.fillRect(0, y, w, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 }); };
/** Sedum panels: green squares with seams; `bald` (0..1) fraction of panels showing brown soil and gaps. */
function sedum(seed, bald) {
  const t = canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed); const n = 8, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const brown = r() < bald;
      g.fillStyle = brown ? '#8a6a44' : ['#5f9a3e', '#6aa646', '#4f8a35', '#73ad4c'][Math.floor(r() * 4)];
      g.fillRect(i * s, j * s, s, s);
      for (let k = 0; k < 60; k++) { g.fillStyle = brown ? `rgba(${100 + r() * 40},${70 + r() * 30},40,0.6)` : `rgba(${60 + r() * 60},${120 + r() * 60},${40 + r() * 30},0.6)`; g.beginPath(); g.arc(i * s + r() * s, j * s + r() * s, 2 + r() * 4, 0, TAU); g.fill(); }
      if (brown) for (let k = 0; k < 6; k++) { g.fillStyle = '#7aa64a'; g.beginPath(); g.arc(i * s + r() * s, j * s + r() * s, 3 + r() * 5, 0, TAU); g.fill(); }
      g.strokeStyle = 'rgba(40,50,30,0.18)'; g.lineWidth = 2; g.strokeRect(i * s, j * s, s, s);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/* ------------------------------------------------------------ marble arch --- */

export function buildArch() {
  const g = new THREE.Group(), m = marble();
  const W = 8, D = 2.4, H = 4.9;
  // The body: one block with three round-headed openings cut through it, extruded front to back.
  const body = new THREE.Shape(); body.moveTo(-W / 2, 0); body.lineTo(W / 2, 0); body.lineTo(W / 2, H - 0.4); body.lineTo(-W / 2, H - 0.4); body.lineTo(-W / 2, 0);
  const opening = (x, w, h) => { const p = new THREE.Path(); const r = w / 2; p.moveTo(x - r, 0); p.lineTo(x - r, h - r); p.absarc(x, h - r, r, Math.PI, 0, true); p.lineTo(x + r, 0); p.lineTo(x - r, 0); return p; };
  body.holes.push(opening(0, 2.1, 3.5), opening(-2.7, 1.1, 2.5), opening(2.7, 1.1, 2.5));
  put(g, new THREE.ExtrudeGeometry(body, { depth: D, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -D / 2), m);
  put(g, new THREE.BoxGeometry(W + 0.3, 0.25, D + 0.3), m, 0, H - 0.35, 0);       // cornice
  put(g, new THREE.BoxGeometry(W - 1.2, 0.5, D - 0.3), m, 0, H + 0.05, 0);        // attic
  // Keystones and a moulding round each arch head.
  for (const [x, w, h] of [[0, 2.1, 3.5], [-2.7, 1.1, 2.5], [2.7, 1.1, 2.5]]) for (const s2 of [-1, 1]) { put(g, new THREE.TorusGeometry(w / 2 + 0.06, 0.06, 6, 24, Math.PI), m, x, h - w / 2, s2 * (D / 2 + 0.02)); put(g, new THREE.BoxGeometry(0.22, 0.3, 0.1), m, x, h + 0.05, s2 * (D / 2 + 0.04)); }
  // Columns on the front and back faces.
  for (const s of [-1, 1]) for (const x of [-3.15, -2.25, 2.25, 3.15]) { put(g, new THREE.CylinderGeometry(0.16, 0.18, H - 1.9, 16), m, x, (H - 1.9) / 2 + 0.25, s * (D / 2 + 0.18)); put(g, new THREE.BoxGeometry(0.42, 0.25, 0.42), m, x, 0.12, s * (D / 2 + 0.18)); put(g, new THREE.BoxGeometry(0.42, 0.18, 0.42), m, x, H - 1.6, s * (D / 2 + 0.18)); }
  // Carved panels (lighter) and a wreath over the side openings.
  for (const s of [-1, 1]) for (const x of [-2.7, 2.7]) put(g, new THREE.BoxGeometry(1.1, 0.7, 0.05), toy('#fbf9f4', { roughness: 0.4 }), x, H - 1.05, s * (D / 2 + 0.02));
  // Gates in the middle opening: black iron, gilded tips.
  const iron = toy('#1c1f22', { metalness: 0.6, roughness: 0.4 });
  for (let x = -0.95; x <= 0.95; x += 0.12) put(g, new THREE.CylinderGeometry(0.018, 0.018, 1.7, 6), iron, x, 0.85, 0);
  put(g, new THREE.BoxGeometry(2, 0.06, 0.06), iron, 0, 1.6, 0);
  // A little lawn and paving island it stands on.
  put(g, new THREE.CylinderGeometry(7, 7, 0.15, 48), toy('#8fbf5f', { roughness: 0.95 }), 0, -0.07, 0);
  return g;
}

/* ---------------------------------------------------------------- the mound --- */

export function buildMound() {
  const root = new THREE.Group(); root.position.x = MX;
  const hill = new THREE.Group(); root.add(hill);
  const tex = [sedum(3, 0.0), sedum(5, 0.42)];
  const green = new THREE.MeshStandardMaterial({ map: tex[0], roughness: 0.95 }), patchyM = new THREE.MeshStandardMaterial({ map: tex[1], roughness: 0.95 });
  const panels = [];
  // Terraces: each a block, its sides sloped in a little; panels on the top and sides.
  let base = 0;
  TERR.forEach(([w, d, top], k) => {
    const h = top - base, geo = new THREE.BoxGeometry(w, h, d);
    const pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 0) { pos.setX(i, pos.getX(i) * 0.93); pos.setZ(i, pos.getZ(i) * 0.93); }
    geo.computeVertexNormals();
    const block = put(hill, geo, green, 0, base + h / 2, -k * 0.6); green.map.repeat.set(w / 4, h / 3);
    panels.push(block);
    // A few small trees on each terrace's top, round the edges.
    const r = rng(40 + k);
    for (let n = 0; n < 7 - k * 2; n++) {
      const a = (n / (7 - k * 2)) * TAU + r(); const tx = Math.cos(a) * w * 0.38, tz = Math.sin(a) * d * 0.38 - k * 0.6;
      const tree = new THREE.Group(); tree.position.set(tx, top, tz); hill.add(tree);
      put(tree, new THREE.CylinderGeometry(0.06, 0.08, 0.7, 6), toy('#6b5640'), 0, 0.35, 0);
      put(tree, new THREE.IcosahedronGeometry(0.42 + r() * 0.2, 1), toy(['#4f8f3f', '#3f7a33', '#5a9a44'][n % 3], { roughness: 0.9 }), 0, 0.95, 0);
      panels.push(tree);
    }
    base = top;
  });
  // The deck on top: boards, a railing all round.
  const deck = new THREE.Group(); deck.position.set(0, MH, -1.2); hill.add(deck);
  put(deck, new THREE.BoxGeometry(5, 0.12, 4), toy('#b08a5a', { roughness: 0.8 }), 0, 0.06, 0);
  const rail = toy('#2a2e34', { metalness: 0.4, roughness: 0.4 });
  for (const [x, z, w, d] of [[0, -2, 5, 0.06], [0, 2, 5, 0.06], [-2.5, 0, 0.06, 4], [2.5, 0, 0.06, 4]]) { put(deck, new THREE.BoxGeometry(w, 0.05, d), rail, x, 0.55, z); for (let k = -1; k <= 1; k += 0.25) put(deck, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 5), rail, x + (w > 1 ? k * w / 2 : 0), 0.3, z + (d > 1 ? k * d / 2 : 0)); }
  panels.push(deck);
  // The zigzag stair up the +z face: flights of steps between landings.
  const steps = new THREE.Group(); hill.add(steps);
  const flights = [[-6, 7.6, 0, -1, 7.0, 3.2], [-1, 7.0, 3.2, 3.6, 5.6, 6.2], [3.6, 5.6, 6.2, 0, 3.4, 9]];   // x0,z0,y0 -> x1,z1,y1
  const stepM = toy('#d8d2c4', { roughness: 0.7 });
  const PATH = [];
  for (const [x0, z0, y0, x1, z1, y1] of flights) {
    const n = 14;
    for (let k = 0; k < n; k++) { const q = k / n; put(steps, new THREE.BoxGeometry(0.9, 0.12, 0.5), stepM, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, z0 + (z1 - z0) * q).rotation.y = Math.atan2(x1 - x0, z1 - z0); }
    for (const s of [-1, 1]) { const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0); const rl = put(steps, new THREE.CylinderGeometry(0.025, 0.025, len, 6), rail, (x0 + x1) / 2, (y0 + y1) / 2 + 0.5, (z0 + z1) / 2); rl.lookAt(new THREE.Vector3(x1, y1 + 0.5, z1).add(root.position)); rl.rotateX(Math.PI / 2); rl.position.x += s * 0.45 * Math.cos(Math.atan2(x1 - x0, z1 - z0)); rl.position.z -= s * 0.45 * Math.sin(Math.atan2(x1 - x0, z1 - z0)); }
    PATH.push(new THREE.Vector3(x0, y0, z0));
  }
  PATH.push(new THREE.Vector3(0, MH, 1.0), new THREE.Vector3(0.4, MH, -1.2));
  panels.push(steps);
  // The scaffolding frame underneath, showing round the bottom edges and wherever panels are gone.
  const frame = new THREE.Group(); root.add(frame);
  const pipe = new THREE.MeshStandardMaterial({ color: '#a8aeb4', metalness: 0.8, roughness: 0.35 });
  for (let x = -7.5; x <= 7.5; x += 1.5) for (let z = -6.5; z <= 6.5; z += 1.5) {
    let hgt = 0; for (const [w, d, top] of TERR) if (Math.abs(x) <= w / 2 && Math.abs(z) <= d / 2) hgt = top;
    if (!hgt) continue;
    put(frame, new THREE.CylinderGeometry(0.04, 0.04, hgt, 5), pipe, x, hgt / 2, z);
  }
  for (let y = 1; y < MH; y += 1.4) for (const s of [-1, 1]) { put(frame, new THREE.CylinderGeometry(0.035, 0.035, 15, 5).rotateZ(Math.PI / 2), pipe, 0, y, s * 6.6 * (1 - y / 20)); put(frame, new THREE.CylinderGeometry(0.035, 0.035, 13, 5).rotateX(Math.PI / 2), pipe, s * 7.6 * (1 - y / 20), y, 0); }
  // Path the climbers walk, in world space.
  const path = new THREE.CatmullRomCurve3(PATH.map((p) => p.clone().add(root.position)), false, 'catmullrom', 0.1);
  return Object.assign(root, {
    hill, frame, deck, path, panels,
    grow(p) { root.visible = p > 0.01; root.scale.set(1, Math.max(0.01, p), 1); },
    patchy(p) { panels.forEach((b) => { if (b.material === green || b.material === patchyM) b.material = p > 0.5 ? patchyM : green; }); patchyM.map.repeat.copy(green.map.repeat); },
    strip(p) {
      // Top terrace first, then the middle, then the base; trees and the deck with their terrace; then the frame.
      const order = panels.length;
      panels.forEach((b, k) => { const q = 1 - k / order; b.visible = p < q * 0.8; });
      frame.visible = p < 0.95; frame.scale.y = Math.max(0.01, p < 0.8 ? 1 : 1 - (p - 0.8) / 0.15);
    },
  });
}

/* ----------------------------------------------------------------- around --- */

export function buildAround() {
  const g = new THREE.Group(), r = rng(2021);
  // Ground: paving round the arch and mound, the road along +z, the park lawn to the west and north.
  const slabs = canvasTexture(512, 512, (c, w, h) => { const rr = rng(11); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const k = 0.86 + rr() * 0.12; c.fillStyle = `rgb(${Math.round(190 * k)},${Math.round(182 * k)},${Math.round(168 * k)})`; c.fillRect(i * 64, j * 64, 64, 64); c.strokeStyle = 'rgba(90,84,74,0.45)'; c.lineWidth = 2; c.strokeRect(i * 64, j * 64, 64, 64); } });
  slabs.wrapS = slabs.wrapT = THREE.RepeatWrapping; slabs.repeat.set(30, 15);
  put(g, new THREE.BoxGeometry(120, 0.2, 60), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.9 }), -10, -0.12, -2);
  put(g, new THREE.BoxGeometry(200, 0.18, 7), toy('#5a5e66', { roughness: 0.9 }), 0, -0.1, 14);
  for (let x = -90; x < 90; x += 3) put(g, new THREE.BoxGeometry(1.4, 0.02, 0.12), toy('#f4f2e8'), x, 0.0, 14);
  put(g, new THREE.BoxGeometry(200, 0.2, 150), toy('#8fbf5f', { roughness: 0.95 }), -40, -0.14, -100);
  // Hyde Park's trees: rows of big round trees to the west and north.
  const leaf = ['#4f8f3f', '#3f7a33', '#5a9a44', '#6aa64c'];
  for (let k = 0; k < 140; k++) {
    const x = -70 + r() * 70 - 25, z = -12 - r() * 70; if (x > -8 && z > -14) continue;
    const s = 1.4 + r() * 1.2; put(g, new THREE.CylinderGeometry(0.15 * s, 0.22 * s, 2.2 * s, 6), toy('#6b5640'), x, 1.1 * s, z);
    put(g, new THREE.IcosahedronGeometry(1.6 * s, 1), toy(leaf[k % 4], { roughness: 0.9 }), x, 3.2 * s, z);
  }
  // Cream terraces across the road, with windows; a few red and grey roofs.
  const cream = toy('#efe6d2', { roughness: 0.8 }), win = toy('#2e3a44', { roughness: 0.2 });
  // East of the arch (behind it in the wide shots), facing west towards it.
  for (let z = -30; z < 10; z += 9) {
    const h = 7 + r() * 4;
    put(g, new THREE.BoxGeometry(6, h, 8.6), cream, 24, h / 2, z);
    for (let wy = 1.5; wy < h - 1; wy += 1.6) for (let wz = -3.4; wz <= 3.4; wz += 1.15) put(g, new THREE.BoxGeometry(0.05, 0.85, 0.55), win, 20.98, wy, z + wz);
    put(g, new THREE.BoxGeometry(6.2, 0.4, 8.8), toy(['#5a6470', '#8a4a3a'][Math.floor(r() * 2)]), 24, h + 0.2, z);
  }
  // A ground that reaches the horizon, and the city beyond: blocks of offices and flats east and south.
  put(g, new THREE.BoxGeometry(1200, 0.2, 1200), toy('#7fa85a', { roughness: 0.95 }), 0, -0.3, 0);
  const tones = ['#efe6d2', '#d8d2c8', '#c8d2dc', '#e8dcc8', '#b8c8d8'];
  for (let k = 0; k < 90; k++) {
    const a = -1.1 + r() * 2.2, d = 45 + r() * 110, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.9 + 10;
    if (x < 28 && z < 30) continue;
    const h = 6 + r() * 22, w = 5 + r() * 6;
    put(g, new THREE.BoxGeometry(w, h, w), toy(tones[k % 5], { roughness: 0.7 }), x, h / 2, z);
    for (let wy = 1.5; wy < h - 1; wy += 1.8) put(g, new THREE.BoxGeometry(w + 0.02, 0.5, w * 0.8), win, x, wy, z);
  }
  // Clouds: soft cards high up, like the Wobbly Bridge's.
  const puff = canvasTexture(256, 128, (gr, w, h) => { for (let k = 0; k < 9; k++) { const x = w * (0.2 + 0.6 * (k / 8)), y = h * (0.62 - 0.25 * Math.sin((k / 8) * Math.PI)), rr = h * (0.22 + 0.12 * Math.sin((k / 8) * Math.PI)); const grad = gr.createRadialGradient(x, y, 0, x, y, rr); grad.addColorStop(0, 'rgba(255,255,255,.95)'); grad.addColorStop(1, 'rgba(255,255,255,0)'); gr.fillStyle = grad; gr.fillRect(0, 0, w, h); } });
  for (let k = 0; k < 14; k++) { const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, opacity: 0.9, depthWrite: false, fog: false })); const s = 40 + r() * 40; c.scale.set(s, s / 2, 1); const a = r() * TAU; c.position.set(Math.cos(a) * 220, 55 + r() * 40, Math.sin(a) * 220); g.add(c); }
  // Plane trees and black lamp posts along both pavements.
  // Far side of the road only: on the near side they stood in front of the arch and the hill.
  for (let x = -80; x <= 80; x += 10) for (const z of [18.6]) {
    if (x > -45 && x < 25) continue;   // a gap opposite the hill and the arch, so the wide shots see them
    put(g, new THREE.CylinderGeometry(0.18, 0.26, 2.6, 7), toy('#6b5640'), x, 1.3, z);
    put(g, new THREE.IcosahedronGeometry(1.7, 1), toy(leaf[(x / 10 + (z > 12 ? 1 : 0)) & 3], { roughness: 0.9 }), x, 3.6, z);
    put(g, new THREE.CylinderGeometry(0.05, 0.07, 2.4, 6), toy('#1c1f22', { metalness: 0.5, roughness: 0.4 }), x + 5, 1.2, z);
    put(g, new THREE.SphereGeometry(0.16, 10, 8), toy('#fff2c8', { roughness: 0.4 }), x + 5, 2.5, z);
  }
  // Traffic: red buses and black cabs along the road.
  const traffic = [];
  for (let k = 0; k < 8; k++) {
    const bus = k % 3 === 0, v = new THREE.Group(); g.add(v);
    if (bus) { put(v, new RoundedBoxGeometry(3.6, 1.5, 1.0, 3, 0.15), toy('#d22630', { roughness: 0.35 }), 0, 0.95, 0); for (const y of [0.85, 1.45]) put(v, new THREE.BoxGeometry(3.3, 0.3, 1.02), toy('#2a3440', { roughness: 0.2 }), 0, y, 0); }
    else { put(v, new RoundedBoxGeometry(1.6, 0.7, 0.8, 3, 0.15), toy('#16181c', { roughness: 0.3 }), 0, 0.45, 0); put(v, new RoundedBoxGeometry(0.9, 0.4, 0.75, 3, 0.1), toy('#16181c', { roughness: 0.3 }), -0.1, 0.9, 0); put(v, new THREE.BoxGeometry(0.2, 0.08, 0.2), toy('#ffcf33', { emissive: '#ffcf33', emissiveIntensity: 0.4 }), -0.1, 1.14, 0); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) put(v, new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12).rotateX(Math.PI / 2), toy('#151515'), x * (bus ? 1.2 : 0.55), 0.2, z * (bus ? 0.48 : 0.38));
    traffic.push({ v, lane: k % 2 ? 12.4 : 15.6, dir: k % 2 ? 1 : -1, off: k * 25 });
  }
  return Object.assign(g, { cars(on) { traffic.forEach(({ v }) => { v.visible = on; }); }, flow(t) { traffic.forEach(({ v, lane, dir, off }) => { const x = ((((t * 4 * dir + off) % 180) + 180) % 180) - 90; v.position.set(x, 0, lane); v.rotation.y = dir > 0 ? 0 : Math.PI; }); } });
}

/* ------------------------------------------------------------ toy people --- */

const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc', '#b33a1e'];
/** One of the Wobbly Bridge's people: a pill in a bright shirt, a round head with hair and dot eyes, swinging limbs. */
export function toyPerson(k) {
  const p = new THREE.Group(), body = new THREE.Group(); p.add(body);
  const shirt = toy(SHIRTS[k % SHIRTS.length]), skin = toy(SKIN[(k * 7) % SKIN.length]), hair = toy(HAIR[(k * 3) % HAIR.length], { roughness: 0.7 }), legM = toy('#2f3a4a', { roughness: 0.7 });
  put(body, new THREE.CapsuleGeometry(0.082, 0.13, 6, 16), shirt, 0, 0.36, 0);
  const head = put(body, new THREE.SphereGeometry(0.072, 20, 14), skin, 0, 0.565, 0);
  put(body, new THREE.SphereGeometry(0.077, 20, 10, 0, TAU, 0, Math.PI * 0.42).rotateX(-0.35), hair, 0, 0.565, 0);
  for (const s of [-1, 1]) put(body, new THREE.SphereGeometry(0.0115, 8, 6), new THREE.MeshBasicMaterial({ color: '#141414' }), s * 0.026, 0.575, 0.066);
  const legs = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.04, 0.25, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.033, 0.18, 4, 10).translate(0, -0.12, 0), legM); return h; });
  const arms = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.1, 0.46, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.025, 0.15, 4, 8).translate(0, -0.1, 0), shirt); return h; });
  return Object.assign(p, { head, legs, arms, walk(t, a = 0.5) { const s = Math.sin(t * 9) * a; legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.x = -s * 0.8; arms[1].rotation.x = s * 0.8; body.position.y = Math.abs(Math.sin(t * 9)) * 0.015; }, still() { legs.forEach((l) => { l.rotation.x = 0; }); arms.forEach((l) => { l.rotation.set(0, 0, 0); }); body.position.y = 0; }, cheer(t) { arms.forEach((a, i) => { a.rotation.set(0, 0, (i ? -1 : 1) * (2.6 + 0.2 * Math.sin(t * 10 + i))); }); } });
}

/* ------------------------------------------------------------------ props --- */

/** A red ribbon across the stair's foot and big gold scissors that snip it (`cut(p)`). */
export function buildRibbon() {
  const g = new THREE.Group();
  const red = toy('#d7263d', { roughness: 0.4 });
  const left = put(g, new THREE.BoxGeometry(1.2, 0.12, 0.02), red, -0.6, 0.55, 0), right = put(g, new THREE.BoxGeometry(1.2, 0.12, 0.02), red, 0.6, 0.55, 0);
  for (const s of [-1, 1]) put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.7, 8), toy('#c9a44a', { metalness: 0.8, roughness: 0.3 }), s * 1.25, 0.35, 0);
  const sc = new THREE.Group(); g.add(sc); sc.position.set(0, 0.58, 0.15);
  const gold = toy('#e0b04a', { metalness: 0.9, roughness: 0.25 });
  const blades = [-1, 1].map((s) => { const b = new THREE.Group(); sc.add(b); put(b, new THREE.BoxGeometry(0.5, 0.04, 0.02), gold, 0.25, 0, 0); put(b, new THREE.TorusGeometry(0.08, 0.02, 8, 16), gold, -0.08, s * 0.05, 0); return b; });
  return Object.assign(g, { cut(p) { const o = 0.35 * (1 - Math.min(1, p * 2)); blades[0].rotation.z = o; blades[1].rotation.z = -o; const f = Math.max(0, p - 0.5) * 2; left.rotation.z = -f * 1.2; right.rotation.z = f * 1.2; left.position.y = 0.55 - f * 0.25; right.position.y = 0.55 - f * 0.25; sc.visible = p < 0.95; } });
}

/** A yellow crane: a tower, a jib and a hook that lifts a panel (`lift(p)`). */
export function buildCrane() {
  const g = new THREE.Group(), yel = toy('#f2c418', { roughness: 0.4 });
  put(g, new THREE.BoxGeometry(0.6, 16, 0.6), yel, 0, 8, 0);
  const jib = new THREE.Group(); jib.position.y = 16; g.add(jib);
  put(jib, new THREE.BoxGeometry(14, 0.5, 0.5), yel, 4, 0, 0);
  put(jib, new THREE.BoxGeometry(1.2, 1.2, 1.2), toy('#3a3e44'), -2.5, -0.2, 0);
  const cable = put(jib, new THREE.CylinderGeometry(0.03, 0.03, 1, 6), toy('#222'), 9, -3, 0);
  const load = put(jib, new THREE.BoxGeometry(2.2, 0.3, 2.2), new THREE.MeshStandardMaterial({ map: sedum(9, 0.3), roughness: 0.95 }), 9, -6, 0);
  return Object.assign(g, { jib, lift(p) { const d = 12 - 9 * p; cable.scale.y = d; cable.position.y = -d / 2; load.position.y = -d; } });
}

/** A sign on a post: `text` lines in white on `bg`. Faces +z. */
export function buildSign(lines, bg) {
  const g = new THREE.Group();
  const t = canvasTexture(512, 256, (c, w, h) => { c.fillStyle = bg; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 26); c.fill(); c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.stroke(); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 84px "Montserrat", "Arial Black", sans-serif'; lines.forEach((l, k) => c.fillText(l, w / 2, h / 2 + (k - (lines.length - 1) / 2) * 90)); });
  put(g, new RoundedBoxGeometry(1.6, 0.8, 0.06, 2, 0.03), [null, null, null, null, null, null].map((_, k) => new THREE.MeshStandardMaterial(k === 4 ? { map: t, roughness: 0.5 } : { color: bg, roughness: 0.5 })), 0, 1.2, 0);
  put(g, new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), toy('#3a3e44'), 0, 0.6, -0.05);
  return g;
}
