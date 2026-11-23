/*
 * The one place in "Teabags were meant to be cut open": a counter against a wall, round the origin in metres (top at
 * y 0.95, front edge z 0, wall z -0.7), dressed three ways at the same spot; the scene swaps between them:
 *
 *   shop      New York, about 1908: panelled wood, shelves of tins, a sign, a wooden counter, a brass scale
 *   home50s   Britain in the fifties: flowered paper, bunting, a dresser of plates, a table with a check cloth
 *   kitchen   today: white tiles, mint cupboards, a kettle
 *
 * And the things: a china teapot, teabags (silk, gauze, paper), scissors, a mug of tea with its skin, a lemon, a banana
 * plant, a tea cosy, bubbles and swirls.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, clamp, rng, smooth } from './common3d.js';

const TAU = Math.PI * 2;
export const TOP = 0.95;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, ry = 0, rx = 0, rz = 0 } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = cast; o.receiveShadow = receive;
  parent.add(o);
  return o;
}
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
const tex = (w, h, draw, repeat = null) => {
  const t = canvasTexture(w, h, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
export function label(lines, { w = 512, h = 256, bg = '#fff8e8', ink = '#1d2340' } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(({ text, size, colour = ink, y, weight = 800, font = 'Montserrat, Arial Rounded MT Bold, sans-serif' }) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = colour; g.fillText(text, w / 2, y); });
  });
}

/* ---------------------------------------------------------------- the room --- */

export function buildRoom() {
  const g = new THREE.Group();
  const shop = new THREE.Group(), home = new THREE.Group(), kitchen = new THREE.Group();
  g.add(shop, home, kitchen);
  put(g, new THREE.PlaneGeometry(12, 8).rotateX(Math.PI / 2), std('#f4efe6', { roughness: 0.9 }), 0, 2.8, 2, { cast: false });

  // New York, 1908: boards on the floor, panelled walls, shelves of tins, a sign, a wooden counter.
  const boards = tex(256, 256, (c, w, h) => { const r = rng(3); for (let k = 0; k < 8; k++) { c.fillStyle = `hsl(28, 45%, ${30 + r() * 8}%)`; c.fillRect(0, k * h / 8, w, h / 8); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(0, k * h / 8, w, 2); } }, [6, 6]);
  put(shop, new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2), std('#ffffff', { map: boards, roughness: 0.7 }), 0, 0, 3, { cast: false });
  put(shop, new THREE.PlaneGeometry(8, 2.8), std('#7a4b2a', { roughness: 0.8, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#7a4b2a'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(40,20,8,.6)'; c.lineWidth = 6; for (let i = 0; i < 4; i++) c.strokeRect(i * 64 + 8, 120, 48, 120); c.fillStyle = '#5a3a1e'; c.fillRect(0, 100, w, 10); }, [6, 1]) }), 0, 1.4, -0.7, { cast: false });
  for (const y of [1.3, 1.65, 2.0]) {
    put(shop, new THREE.BoxGeometry(2.6, 0.04, 0.25), std('#5a3a1e'), 0, y, -0.58);
    const r = rng(y * 100);
    for (let i = 0; i < 11; i++) {
      const tin = new THREE.Group(); tin.position.set(-1.2 + i * 0.24, y + 0.12, -0.58); shop.add(tin);
      const col = ['#c1121f', '#2a9d8f', '#e9c46a', '#264653', '#bc6c25', '#6a4c93'][Math.floor(r() * 6)];
      put(tin, new THREE.CylinderGeometry(0.07, 0.07, 0.2, 20), std(col, { metalness: 0.4, roughness: 0.35 }), 0, 0, 0);
      put(tin, new THREE.CylinderGeometry(0.072, 0.072, 0.03, 20), std('#d4af37', { metalness: 0.8, roughness: 0.25 }), 0, 0.1, 0);
    }
  }
  put(shop, new THREE.PlaneGeometry(1.4, 0.36), std('#ffffff', { map: label([{ text: "SULLIVAN'S", size: 92, y: 90, colour: '#f4e3b2', font: 'Georgia, serif', weight: 700 }, { text: 'FINE TEAS · NEW YORK', size: 44, y: 190, colour: '#f4e3b2', font: 'Georgia, serif', weight: 700 }], { w: 1024, h: 256, bg: '#1d3b2a' }) }), 0, 2.45, -0.68, { cast: false });
  // The counter: dark wood with panels, a lighter top.
  put(shop, rbox(2.4, 0.9, 0.62, 0.02), std('#5a3a1e', { roughness: 0.6 }), 0, 0.45, -0.31);
  for (let i = -3; i <= 3; i++) put(shop, new THREE.BoxGeometry(0.28, 0.6, 0.01), std('#6b4423'), i * 0.33, 0.45, 0.005);
  put(shop, rbox(2.5, 0.06, 0.7, 0.01), std('#a0703f', { roughness: 0.4 }), 0, TOP - 0.03, -0.32);
  // A brass scale.
  const scale = new THREE.Group(); scale.position.set(0.75, TOP, -0.35); shop.add(scale);
  const brass = std('#c9a227', { metalness: 0.85, roughness: 0.25 });
  put(scale, new THREE.CylinderGeometry(0.08, 0.1, 0.03, 24), brass, 0, 0.015, 0);
  put(scale, new THREE.CylinderGeometry(0.01, 0.01, 0.25, 10), brass, 0, 0.14, 0);
  put(scale, new THREE.BoxGeometry(0.34, 0.012, 0.012), brass, 0, 0.26, 0);
  for (const s of [-1, 1]) put(scale, new THREE.CylinderGeometry(0.07, 0.05, 0.02, 24), brass, s * 0.16, 0.2, 0);

  // Britain, the fifties: flowered wallpaper, bunting, a dresser of plates, a table with a check cloth.
  put(home, new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2), std('#ffffff', { map: tex(256, 256, (c, w, h) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { c.fillStyle = (i + j) % 2 ? '#c8553d' : '#f2e8cf'; c.fillRect(i * w / 8, j * h / 8, w / 8, h / 8); } }, [10, 10]), roughness: 0.6 }), 0, 0, 3, { cast: false });
  put(home, new THREE.PlaneGeometry(8, 2.8), std('#ffffff', { roughness: 0.9, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#f3e9d2'; c.fillRect(0, 0, w, h); const r = rng(5); for (let k = 0; k < 40; k++) { const x = r() * w, y = r() * h; c.fillStyle = ['#e07a5f', '#81b29a', '#f2cc8f'][k % 3]; for (let p = 0; p < 5; p++) { c.beginPath(); c.arc(x + Math.cos(p * 1.26) * 6, y + Math.sin(p * 1.26) * 6, 5, 0, TAU); c.fill(); } } }, [5, 2]) }), 0, 1.4, -0.7, { cast: false });
  for (let i = 0; i < 14; i++) { const tri = put(home, new THREE.CircleGeometry(0.07, 3), std(['#c1121f', '#ffffff', '#1d3557'][i % 3], { side: THREE.DoubleSide }), -1.3 + i * 0.2, 2.45 - Math.sin(i / 13 * Math.PI) * 0.12, -0.66, { cast: false }); tri.rotation.z = -Math.PI / 2; }
  const dresser = new THREE.Group(); dresser.position.set(-0.95, 0, -0.55); home.add(dresser);
  put(dresser, rbox(0.7, 1.9, 0.3, 0.02), std('#7fb7be', { roughness: 0.6 }), 0, 0.95, 0);
  for (const y of [1.25, 1.6]) for (let i = 0; i < 3; i++) put(dresser, new THREE.CylinderGeometry(0.08, 0.08, 0.015, 24).rotateX(Math.PI / 2 - 0.2), std('#ffffff', { roughness: 0.3 }), -0.2 + i * 0.2, y, 0.12);
  put(home, rbox(2.3, 0.05, 0.7, 0.01), std('#ffffff', { roughness: 0.8, map: tex(128, 128, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(29,53,87,.55)'; for (let i = 0; i < 8; i += 2) { c.fillRect(i * 16, 0, 16, h); c.fillRect(0, i * 16, w, 16); } }, [6, 2]) }), 0, TOP - 0.025, -0.32);
  for (const x of [-1.05, 1.05]) for (const z of [-0.6, -0.05]) put(home, new THREE.BoxGeometry(0.05, TOP - 0.05, 0.05), std('#8a5a3b'), x, (TOP - 0.05) / 2, z);

  // Today: tiles, mint cupboards, a kettle, a window.
  put(kitchen, new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2), std('#ffffff', { map: tex(256, 256, (c, w, h) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { c.fillStyle = (i + j) % 2 ? '#e9e2d4' : '#d9cfbd'; c.fillRect(i * w / 4, j * h / 4, w / 4, h / 4); } }, [8, 8]), roughness: 0.5 }), 0, 0, 3, { cast: false });
  put(kitchen, new THREE.PlaneGeometry(8, 2.8), std('#ffffff', { roughness: 0.35, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#9fb1b8'; c.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { c.fillStyle = '#fbfbf8'; c.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } }, [6, 4]) }), 0, 1.4, -0.7, { cast: false });
  put(kitchen, rbox(2.5, 0.06, 0.7, 0.015), std('#f2f0ea', { roughness: 0.25 }), 0, TOP - 0.03, -0.33);
  put(kitchen, rbox(2.45, 0.9, 0.64, 0.02), std('#7fc8b4', { roughness: 0.5 }), 0, 0.46, -0.33);
  for (let i = -2; i <= 2; i++) put(kitchen, rbox(0.46, 0.8, 0.02, 0.01), std('#8fd3c0', { roughness: 0.45 }), i * 0.5, 0.48, -0.005);
  put(kitchen, new THREE.PlaneGeometry(0.8, 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfe9ff') }), 0.9, 1.55, -0.69, { cast: false });
  const kettle = new THREE.Group(); kettle.position.set(-0.7, TOP, -0.4); kitchen.add(kettle);
  put(kettle, new THREE.CylinderGeometry(0.09, 0.11, 0.22, 28), std('#e63946', { roughness: 0.3, metalness: 0.2 }), 0, 0.11, 0);
  put(kettle, new THREE.TorusGeometry(0.07, 0.015, 8, 20, Math.PI), std('#1d2340'), 0, 0.24, 0);

  function era(k) { shop.visible = k === 0; home.visible = k === 1; kitchen.visible = k === 2; }
  era(0);
  return Object.assign(g, { shop, home, kitchen, era });
}

/* --------------------------------------------------------------- the things --- */

/** A china teapot, its lid able to come off; the hole on top at local (0, 0.2, 0). */
export function buildTeapot(colour = '#ffffff', band = '#2a6f97') {
  const g = new THREE.Group();
  const china = std(colour, { roughness: 0.2 }), blue = std(band, { roughness: 0.2 });
  put(g, new THREE.SphereGeometry(0.13, 32, 20).scale(1, 0.8, 1), china, 0, 0.11, 0);
  put(g, new THREE.TorusGeometry(0.128, 0.01, 8, 40).rotateX(Math.PI / 2), blue, 0, 0.11, 0);
  put(g, new THREE.CylinderGeometry(0.012, 0.025, 0.16, 12).rotateZ(-0.9), china, 0.16, 0.15, 0);
  put(g, new THREE.TorusGeometry(0.06, 0.013, 8, 20, Math.PI * 1.3).rotateZ(-0.6), china, -0.14, 0.13, 0);
  const lid = new THREE.Group(); lid.position.set(0, 0.2, 0); g.add(lid);
  put(lid, new THREE.SphereGeometry(0.06, 24, 12, 0, TAU, 0, Math.PI / 2).scale(1, 0.5, 1), china, 0, 0, 0);
  put(lid, new THREE.SphereGeometry(0.015, 12, 8), blue, 0, 0.035, 0);
  return Object.assign(g, { lid });
}

/** A teabag: kind 'silk' (a little white pouch tied with string), 'gauze', or 'paper' (today's, with a tag). */
export function buildTeabag(kind = 'paper') {
  const g = new THREE.Group();
  const col = kind === 'silk' ? '#f7f3ea' : kind === 'gauze' ? '#efe6d2' : '#f1e7d0';
  const bagTex = tex(128, 128, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(120,80,40,.18)'; const r = rng(kind.length); for (let k = 0; k < 120; k++) c.fillRect(r() * w, r() * h, 3, 3); if (kind !== 'silk') { c.strokeStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i < w; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); } } });
  const bag = put(g, kind === 'silk' ? new THREE.SphereGeometry(0.03, 20, 14).scale(1, 1.25, 0.6) : rbox(0.055, 0.065, 0.012, 0.005), new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.9, transparent: kind !== 'silk', opacity: kind === 'silk' ? 1 : 0.92 }), 0, 0, 0);
  if (kind === 'silk') put(g, new THREE.TorusGeometry(0.012, 0.003, 6, 16).rotateX(Math.PI / 2), std('#c1121f'), 0, 0.035, 0);
  put(g, new THREE.CylinderGeometry(0.0012, 0.0012, 0.1, 4), std('#f4f1de'), 0, 0.085, 0, { cast: false });
  if (kind === 'paper') put(g, new THREE.BoxGeometry(0.028, 0.02, 0.002), std('#e63946'), 0, 0.14, 0);
  // Leaf bits, seen when the bag goes see-through.
  const bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.004, 0), std('#3b2416', { roughness: 0.8 }), 40);
  const m = new THREE.Matrix4(), r = rng(7);
  for (let i = 0; i < 40; i++) { m.makeTranslation((r() - 0.5) * 0.04, (r() - 0.5) * 0.05, (r() - 0.5) * 0.006); bits.setMatrixAt(i, m); }
  bits.visible = false; g.add(bits);
  /** See-through, 0..1: the paper fades to show the chopped leaves inside. */
  function xray(p) { bag.material.transparent = true; bag.material.opacity = 1 - 0.75 * p; bits.visible = p > 0.05; }
  return Object.assign(g, { bag, xray });
}

/** A pair of scissors, snipping: `snip(p)` opens and closes the blades. */
export function buildScissors() {
  const g = new THREE.Group();
  const steel = std('#c9d1d9', { metalness: 0.9, roughness: 0.2 }), grip = std('#e63946', { roughness: 0.4 });
  const blades = [0, 1].map((k) => { const b = new THREE.Group(); g.add(b); put(b, new THREE.BoxGeometry(0.11, 0.008, 0.004), steel, 0.055, 0, 0); put(b, new THREE.TorusGeometry(0.018, 0.005, 6, 16), grip, -0.02, (k ? -1 : 1) * 0.02, 0); return b; });
  function snip(p) { const a = 0.35 * Math.abs(Math.sin(p * Math.PI)); blades[0].rotation.z = a; blades[1].rotation.z = -a; }
  return Object.assign(g, { snip });
}

/** A mug of tea, the brew's colour adjustable; the skin on top, which forms, cracks and clears. */
export function buildMug() {
  const g = new THREE.Group();
  const mugM = std('#2a9d8f', { roughness: 0.3 });
  put(g, new THREE.CylinderGeometry(0.06, 0.055, 0.12, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#2a9d8f', roughness: 0.3, side: THREE.DoubleSide }), 0, 0.06, 0);
  put(g, new THREE.CylinderGeometry(0.055, 0.055, 0.005, 40), mugM, 0, 0.0025, 0);
  put(g, new THREE.TorusGeometry(0.035, 0.009, 10, 24, Math.PI * 1.2).rotateZ(-Math.PI * 0.6), mugM, 0.066, 0.065, 0);
  put(g, new THREE.TorusGeometry(0.06, 0.003, 8, 40).rotateX(Math.PI / 2), std('#ffffff', { roughness: 0.3 }), 0, 0.12, 0);
  const teaM = new THREE.MeshStandardMaterial({ color: '#c9b79c', roughness: 0.15, transparent: true, opacity: 0.92 });
  const tea = put(g, new THREE.CircleGeometry(0.058, 40).rotateX(-Math.PI / 2), teaM, 0, 0.105, 0, { cast: false });
  // The skin: a shiny grey film with a crazed pattern of cracks.
  const skinTex = tex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(150,140,125,.55)'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(240,235,225,.85)'; c.lineWidth = 3; const r = rng(11);
    for (let k = 0; k < 18; k++) { let x = w / 2 + (r() - 0.5) * w * 0.8, y = h / 2 + (r() - 0.5) * h * 0.8; c.beginPath(); c.moveTo(x, y); for (let s = 0; s < 4; s++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; c.lineTo(x, y); } c.stroke(); }
  });
  const skinM = new THREE.MeshStandardMaterial({ map: skinTex, transparent: true, opacity: 0, roughness: 0.1, metalness: 0.3, depthWrite: false });
  put(g, new THREE.CircleGeometry(0.057, 40).rotateX(-Math.PI / 2), skinM, 0, 0.1062, 0, { cast: false });
  /** brew 0..1 (water to strong tea with milk), skin 0..1 */
  function set(brew, skin) { teaM.color.set('#dcecf2').lerp(new THREE.Color('#b08a63'), brew); teaM.opacity = 0.5 + 0.45 * brew; skinM.opacity = skin; }
  set(0, 0);
  return Object.assign(g, { set, tea, TOPY: 0.105 });
}

/** A lemon wedge that squeezes: `squeeze(p)` flattens it and drops fall. */
export function buildLemon() {
  const g = new THREE.Group();
  const wedge = put(g, new THREE.SphereGeometry(0.035, 20, 14, 0, Math.PI, 0, Math.PI).scale(1, 0.8, 1.4), std('#ffd60a', { roughness: 0.5, side: THREE.DoubleSide }), 0, 0, 0);
  put(g, new THREE.CircleGeometry(0.03, 20).scale(1, 0.8, 1).rotateY(Math.PI / 2), std('#fff3b0', { roughness: 0.4, side: THREE.DoubleSide }), 0, 0, 0, { cast: false });
  const drops = [0, 1, 2].map(() => put(g, new THREE.SphereGeometry(0.005, 10, 8).scale(1, 1.4, 1), new THREE.MeshPhysicalMaterial({ color: '#fff9c4', roughness: 0.05, transmission: 0.3 }), 0, 0, 0, { cast: false }));
  function squeeze(p, t) {
    wedge.scale.set(1, 0.8 * (1 - 0.35 * Math.sin(Math.PI * clamp(p))), 1.4);
    drops.forEach((d, k) => { const q = ((t * 2 + k / 3) % 1); d.visible = p > 0.1 && p < 1; d.position.set(0, -0.03 - q * 0.12, 0); });
  }
  return Object.assign(g, { squeeze });
}

/** A banana plant in a pot, for the paper's cousin. */
export function buildBanana() {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.09, 0.07, 0.12, 20), std('#bc6c25'), 0, 0.06, 0);
  put(g, new THREE.CylinderGeometry(0.025, 0.035, 0.32, 12), std('#6a994e'), 0, 0.28, 0);
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; put(g, new THREE.SphereGeometry(0.12, 12, 8).scale(0.35, 0.08, 1.2), std('#52b788', { side: THREE.DoubleSide }), Math.cos(a) * 0.08, 0.46 + (k % 2) * 0.04, Math.sin(a) * 0.08, { ry: -a + Math.PI / 2, rz: 0.5 }); }
  put(g, new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), std('#ffd60a'), 0.04, 0.36, 0.03, { rz: 0.6 });
  put(g, new THREE.CapsuleGeometry(0.012, 0.06, 4, 8), std('#ffd60a'), 0.055, 0.35, 0.0, { rz: 0.8 });
  return g;
}

/** A knitted tea cosy: stripes and a bobble. */
export function buildCosy() {
  const g = new THREE.Group();
  const knit = tex(128, 128, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = ['#e63946', '#f1faee', '#457b9d', '#e9c46a'][i % 4]; c.fillRect(0, i * h / 8, w, h / 8); } c.strokeStyle = 'rgba(0,0,0,.15)'; for (let x = 0; x < w; x += 8) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 4, h); c.stroke(); } });
  put(g, new THREE.SphereGeometry(0.16, 28, 16, 0, TAU, 0, Math.PI / 2).scale(1, 1.15, 0.85), std('#ffffff', { map: knit, roughness: 1 }), 0, 0.02, 0);
  put(g, new THREE.SphereGeometry(0.03, 16, 12), std('#e63946', { roughness: 1 }), 0, 0.2, 0);
  return g;
}

/** Brown swirls of tea spreading from a point: `spread(p, t)`. */
export function buildSwirl(n = 24) {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#8a5a3b', transparent: true, opacity: 0.6, depthWrite: false });
  const r = rng(13);
  const puffs = Array.from({ length: n }, () => { const s = put(g, new THREE.SphereGeometry(0.01, 10, 8), m, 0, 0, 0, { cast: false }); s.userData = { a: r() * TAU, rad: 0.005 + r() * 0.03, dy: -r() * 0.06, sp: 0.5 + r() }; return s; });
  function spread(p, t) { puffs.forEach((s) => { const u = s.userData; const q = clamp(p * u.sp); s.visible = p > 0; s.position.set(Math.cos(u.a + t * 0.8) * u.rad * q, u.dy * q, Math.sin(u.a + t * 0.8) * u.rad * q); s.scale.setScalar(0.5 + q * 1.4); }); m.opacity = 0.55 * clamp(p * 2); }
  return Object.assign(g, { spread });
}

/** Bubbles rising from a point: `rise(on, t)`. */
export function buildBubbles(n = 12) {
  const g = new THREE.Group();
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.7, roughness: 0.05, depthWrite: false });
  const r = rng(17);
  const bs = Array.from({ length: n }, () => { const b = put(g, new THREE.SphereGeometry(0.004 + r() * 0.004, 10, 8), m, 0, 0, 0, { cast: false }); b.userData = { x: (r() - 0.5) * 0.04, z: (r() - 0.5) * 0.03, ph: r() }; return b; });
  function rise(on, t) { bs.forEach((b) => { const q = (t * 1.6 + b.userData.ph) % 1; b.visible = on; b.position.set(b.userData.x, q * 0.06, b.userData.z); }); }
  return Object.assign(g, { rise });
}
