/*
 * Shared materials and small props for the lottery story: real surface textures (with normal maps), printed packaging,
 * curtains, plants, books, mugs, picture frames, ceiling lights. Bright, saturated and detailed, never flat.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './common3d.js';
import { tex, noise, pixels, normalMap } from './sky.js';

export const TAU = Math.PI * 2;
export const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
export const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
export const std = (c, rough = 0.8, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...extra });
export const phys = (c, rough = 0.4, extra = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, ...extra });
export const box = (parent, w, h, d, mat, x = 0, y = 0, z = 0, cast = true) => put(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z, cast);
export const rbox = (parent, w, h, d, mat, x = 0, y = 0, z = 0, r = 0.02, cast = true) => put(parent, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), mat, x, y, z, cast);
export const cyl = (parent, r0, r1, h, mat, x = 0, y = 0, z = 0, seg = 20, cast = true) => put(parent, new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z, cast);
export const sph = (parent, r, mat, x = 0, y = 0, z = 0, cast = true) => put(parent, new THREE.SphereGeometry(r, 18, 12), mat, x, y, z, cast);
export const labelTex = (w, h, draw) => tex(w, h, (g, ww, hh) => { draw(g, ww, hh); });
const speckle = (g, w, h, n, a = 0.06) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${a})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };
const R0 = rng(77);
const frac = (x) => x - Math.floor(x);
const smoothstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------ surfaces --- */

/** Brick with mortar: colour map and a normal map from the same pattern. */
const brickH = (cols, rows) => (u, v) => { const row = Math.floor(v * rows), bu = frac(u * cols + (row % 2) * 0.5), bv = frac(v * rows); return smoothstep(0, 0.09, Math.min(bu, 1 - bu, bv * 1.6, (1 - bv) * 1.6)); };
export const brickMat = (hue = 10, repeat = [3, 3], light = 0.42) => {
  const cols = 6, rows = 16;
  const map = tex(512, 512, (g, w, h) => { g.fillStyle = '#9d9585'; g.fillRect(0, 0, w, h); for (let y = 0; y < rows; y++) for (let x = -1; x < cols + 1; x++) { g.fillStyle = `hsl(${hue + R0() * 10},${52 + R0() * 18}%,${light * 100 + (R0() - 0.5) * 16}%)`; g.fillRect((x + (y % 2) * 0.5) * (w / cols) + 2, y * (h / rows) + 2, w / cols - 4, h / rows - 4); } speckle(g, w, h, 2500, 0.08); }, { repeat });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92, normalMap: normalMap(256, brickH(cols, rows), 2.4, repeat), normalScale: new THREE.Vector2(1, 1) });
};
export const slateMat = (repeat = [6, 3]) => new THREE.MeshStandardMaterial({
  map: tex(256, 256, (g, w, h) => { g.fillStyle = '#26303a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) { g.fillStyle = `hsl(${212 + R0() * 14},${14 + R0() * 12}%,${24 + R0() * 14}%)`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } speckle(g, w, h, 500); }, { repeat }),
  roughness: 0.6, normalMap: normalMap(256, brickH(8, 16), 2, repeat), metalness: 0.05,
});
/** Wide wooden floorboards. */
export const floorMat = (base = '#c98a4b', repeat = [4, 4]) => {
  const c = new THREE.Color(base);
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => { const plank = Math.floor(u * 6), seam = Math.min(frac(u * 6), 1 - frac(u * 6)) < 0.012 ? 0.45 : 1; const kk = (0.82 + 0.2 * noise(plank * 3.1, v * 0.4, 3, 3)) * (0.9 + 0.2 * noise(u, v, 3, 8)) * seam; return [c.r * 255 * kk, c.g * 255 * kk, c.b * 255 * kk]; }), { repeat });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.5, normalMap: normalMap(256, (u, v) => 0.5 * noise(u, v, 3, 8) + 0.6 * smoothstep(0.0, 0.03, Math.min(frac(u * 6), 1 - frac(u * 6))), 1.4, repeat), normalScale: new THREE.Vector2(0.4, 0.4) });
};
export const checkerMat = (a = '#d2232a', b = '#fff4de', repeat = [6, 4]) => new THREE.MeshPhysicalMaterial({
  map: tex(256, 256, (g, w, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 128, y * 128, 128, 128); } speckle(g, w, h, 700, 0.07); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h); g.strokeRect(0, 0, w / 2, h / 2); g.strokeRect(w / 2, h / 2, w / 2, h / 2); }, { repeat }),
  roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5,
});
export const tilesMat = (a = '#f6f6f0', grout = '#cfd2cc', repeat = [8, 4], n = 4) => new THREE.MeshPhysicalMaterial({
  map: tex(256, 256, (g, w, h) => { g.fillStyle = grout; g.fillRect(0, 0, w, h); const s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = a; g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6); const gr = g.createLinearGradient(x * s, y * s, x * s + s, y * s + s); gr.addColorStop(0, 'rgba(255,255,255,.25)'); gr.addColorStop(1, 'rgba(0,0,0,.12)'); g.fillStyle = gr; g.fillRect(x * s + 3, y * s + 3, s - 6, s - 6); } }, { repeat }),
  roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08,
});
export const plasterMat = (c = '#ffffff', repeat = [3, 2], rough = 0.92) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, map: tex(256, 256, (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); speckle(g, w, h, 1200, 0.05); }, { repeat }), normalMap: normalMap(256, (u, v) => noise(u, v, 3, 18), 0.9, repeat), normalScale: new THREE.Vector2(0.35, 0.35) });
/** Vertical-stripe wallpaper. */
export const paperMat = (a = '#f4c23d', b = '#f9d97a', repeat = [6, 2]) => new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(128, 128, (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b; g.fillRect(0, 0, w / 2, h); for (let y = 12; y < h; y += 24) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(w * 0.75, y, 3, 0, TAU); g.fill(); } speckle(g, w, h, 300, 0.05); }, { repeat }) });
export const carpetMat = (c = '#6e5aa3', repeat = [5, 5]) => new THREE.MeshStandardMaterial({ roughness: 1, map: tex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 4200; i++) { g.fillStyle = `rgba(${R0() < 0.5 ? '255,255,255' : '0,0,0'},${0.05 + R0() * 0.1})`; g.fillRect(R0() * w, R0() * h, 2, 2); } }, { repeat }), normalMap: normalMap(128, (u, v) => noise(u, v, 3, 40), 1.4, repeat), normalScale: new THREE.Vector2(0.5, 0.5) });
export const pavingMat = (repeat = [40, 2]) => new THREE.MeshStandardMaterial({ roughness: 0.9, map: tex(256, 256, (g, w, h) => { g.fillStyle = '#7e7b72'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(40,${6 + R0() * 6}%,${60 + R0() * 10}%)`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } speckle(g, w, h, 1500); }, { repeat }), normalMap: normalMap(256, (u, v) => smoothstep(0, 0.03, Math.min(frac(u * 4), 1 - frac(u * 4), frac(v * 4), 1 - frac(v * 4))), 2, repeat), normalScale: new THREE.Vector2(0.7, 0.7) });
export const asphaltMat = (repeat = [12, 2]) => new THREE.MeshStandardMaterial({ roughness: 0.88, map: tex(256, 256, (g, w, h) => { g.fillStyle = '#4a4d52'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, 0.1); }, { repeat }), normalMap: normalMap(256, (u, v) => noise(u, v, 3, 60), 1.5, repeat), normalScale: new THREE.Vector2(0.6, 0.6) });
export const woodMat = (c = '#b86b35', repeat = [1, 1], rough = 0.45) => {
  const col = new THREE.Color(c);
  const map = tex(256, 256, (g, w, h) => pixels(g, w, h, (u, v) => { const k = 0.8 + 0.1 * Math.sin((v * 14 + noise(u, v, 3, 4) * 5) * Math.PI) + 0.1 * noise(u, v, 3, 8); return [col.r * 255 * k, col.g * 255 * k, col.b * 255 * k]; }), { repeat });
  return new THREE.MeshPhysicalMaterial({ roughness: rough, clearcoat: 0.35, clearcoatRoughness: 0.3, map });
};
export const glassMat = (tint = '#cfe9f5', opacity = 0.22) => new THREE.MeshPhysicalMaterial({ color: tint, roughness: 0.04, metalness: 0, transparent: true, opacity, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false });
export const emissive = (c, i = 1.5) => new THREE.MeshStandardMaterial({ color: '#111', emissive: c, emissiveIntensity: i, roughness: 0.4 });
export const steel = (c = '#b9bec4', rough = 0.28) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: rough, clearcoat: 0.2 });

/* ------------------------------------------------------ printed packaging --- */

const PACK = ['#e63946', '#f4a300', '#2a9d8f', '#2b6fe0', '#8d3fc4', '#ff6f91', '#00a86b', '#ff7a00', '#f7d51d', '#1ec8e6'];
const packTex = (n, kind) => labelTex(256, 384, (g, w, h) => {
  const c = PACK[n % PACK.length], c2 = PACK[(n * 3 + 4) % PACK.length];
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,.18)'); gr.addColorStop(0.3, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = c2; g.beginPath(); g.moveTo(0, h * 0.62); g.quadraticCurveTo(w * 0.5, h * 0.42, w, h * 0.62); g.lineTo(w, h); g.lineTo(0, h); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(w / 2, h * 0.42, 66, 0, TAU); g.fill();
  g.fillStyle = c2; g.beginPath(); g.arc(w / 2, h * 0.42, 52, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.font = `900 ${kind === 'can' ? 54 : 46}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['POP', 'YUM', 'ZING', 'MAX', 'FIZZ', 'CRUNCH', 'BIG', 'TASTY', 'FUN', 'COOL'][n % 10], w / 2, h * 0.42 + 3);
  g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(24, h * 0.8, w - 48, 10); g.fillRect(24, h * 0.86, (w - 48) * 0.6, 10);
});
let _packs; const packs = () => _packs ??= Array.from({ length: 10 }, (_, n) => ({ box: [0, 1, 2, 3, 4, 5].map((f) => (f === 4 ? new THREE.MeshStandardMaterial({ map: packTex(n, 'box'), roughness: 0.45 }) : new THREE.MeshStandardMaterial({ color: PACK[n % PACK.length], roughness: 0.55 }))), can: new THREE.MeshPhysicalMaterial({ map: packTex(n, 'can'), roughness: 0.28, metalness: 0.45, clearcoat: 0.4 }) }));
/** A row of colourful packaging along x on a shelf at (0,0,0): boxes, cans, bottles. */
export function stockRow(parent, x0, x1, y, z, seed, { maxH = 0.36 } = {}) {
  const r = rng(seed), P = packs(); let x = x0;
  while (x < x1) {
    const n = (r() * 10) | 0, h = 0.2 + r() * (maxH - 0.14), p = P[n], k = r();
    if (k < 0.45) { const w = 0.16 + r() * 0.08; rbox(parent, w, h, 0.17, p.box, x + w / 2, y + h / 2, z, 0.012, false); x += w + 0.015; }
    else if (k < 0.8) { const rad = 0.045 + r() * 0.02, hh = Math.min(h, 0.2); const m = put(parent, new THREE.CylinderGeometry(rad, rad, hh, 16), p.can, x + rad, y + hh / 2, z, false); m.rotation.y = -Math.PI / 2; x += rad * 2 + 0.012; }
    else { const rad = 0.04 + r() * 0.012, hh = 0.26 + r() * 0.08, col = new THREE.Color().setHSL(r(), 0.8, 0.5); put(parent, new THREE.CylinderGeometry(rad, rad * 1.05, hh, 14), phys(col, 0.15, { transparent: true, opacity: 0.8, clearcoat: 1 }), x + rad, y + hh / 2, z, false); cyl(parent, rad * 0.5, rad * 0.5, 0.05, std('#f2f2f2', 0.4), x + rad, y + hh + 0.02, z, 10, false); x += rad * 2 + 0.014; }
  }
}
/** A wall rack full of scratchcards and magazines: little coloured printed rectangles in a grid. */
export function cardWall(parent, cols, rows, w, h, seed, x = 0, y = 0, z = 0) {
  const r = rng(seed), P = packs();
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const p = P[(r() * 10) | 0]; rbox(parent, w * 0.88, h * 0.88, 0.012, p.box[4], x + (i - (cols - 1) / 2) * w, y + (j - (rows - 1) / 2) * h, z, 0.004, false); }
}

/* ------------------------------------------------------ furnishing props --- */

/** A pleated curtain (a wavy sheet) of width w and height h, hanging from y 0 down. */
export function curtain(parent, w, h, colour, x, y, z, side = 1) {
  const g = new THREE.PlaneGeometry(w, h, 24, 2); const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i) / w + 0.5; pos.setZ(i, Math.sin(u * TAU * 4) * 0.045 + (1 - (pos.getY(i) / h + 0.5)) * 0.01); }
  g.computeVertexNormals();
  const m = put(parent, g, new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, side: THREE.DoubleSide }), x, y - h / 2, z, true); m.scale.x = side; return m;
}
export function plant(parent, x, y, z, s = 1, pot = '#c25a2b') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); parent.add(g);
  put(g, new THREE.CylinderGeometry(0.22, 0.16, 0.4, 18), phys(pot, 0.5, { clearcoat: 0.3 }), 0, 0.2, 0); put(g, new THREE.CylinderGeometry(0.205, 0.205, 0.03, 18), std('#4a3322', 1), 0, 0.4, 0, false);
  const r = rng(Math.round(x * 31 + z * 17 + 5)), L = [std('#2f9e44', 0.55), std('#3fb950', 0.55), std('#1f7a3a', 0.6), std('#6cc04a', 0.55)];
  for (let k = 0; k < 16; k++) { const a = k * 2.4 + r(), up = 0.35 + r() * 0.9; const leaf = put(g, new THREE.SphereGeometry(0.15, 10, 8), L[k % 4], Math.cos(a) * (0.1 + up * 0.14), 0.52 + up * 0.55, Math.sin(a) * (0.1 + up * 0.14), false); leaf.scale.set(0.45, 1.5 + r() * 0.7, 0.2); leaf.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
  return g;
}
export function mug(parent, x, y, z, c = '#e63946') { const m = std(c, 0.3); cyl(parent, 0.04, 0.035, 0.09, m, x, y + 0.045, z, 16, false); const h = put(parent, new THREE.TorusGeometry(0.03, 0.007, 8, 14, Math.PI), m, x + 0.045, y + 0.05, z, false); h.rotation.z = -Math.PI / 2; cyl(parent, 0.034, 0.034, 0.005, std('#5a2f19', 0.3), x, y + 0.085, z, 16, false); }
export function books(parent, x, y, z, n, seed, h = 0.24) { const r = rng(seed); let xx = x; for (let i = 0; i < n; i++) { const w = 0.03 + r() * 0.03, hh = h * (0.8 + r() * 0.4); box(parent, w, hh, 0.18, std(new THREE.Color().setHSL(r(), 0.65, 0.42), 0.65), xx + w / 2, y + hh / 2, z, false); xx += w + 0.003; } return xx; }
/** A framed picture (print on canvas) with a bevelled frame. */
export function frame(parent, w, h, x, y, z, draw, rotY = 0, col = '#5b3a1e') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY; parent.add(g);
  const t = 0.05; box(g, w, h, 0.04, woodMat(col), 0, 0, 0); put(g, new THREE.PlaneGeometry(w - t * 2, h - t * 2), new THREE.MeshStandardMaterial({ map: labelTex(256, Math.round(256 * h / w), draw), roughness: 0.6 }), 0, 0, 0.022, false);
  return g;
}
export const sunsetPic = (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2b6fe0'); s.addColorStop(0.6, '#ffb35c'); s.addColorStop(1, '#ff6b4a'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#1d3b5a'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.62 - 28 * noise(x / w * 3, 0.5, 3, 3)); g.lineTo(w, h); g.fill(); g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(w * 0.7, h * 0.5, 22, 0, TAU); g.fill(); };
export const abstractPic = (g, w, h) => { g.fillStyle = '#fff6df'; g.fillRect(0, 0, w, h); const cols = ['#e63946', '#2b6fe0', '#f4a300', '#2a9d8f']; for (let i = 0; i < 4; i++) { g.fillStyle = cols[i]; g.beginPath(); g.arc(w * (0.25 + i * 0.17), h * (0.35 + 0.25 * (i % 2)), w * 0.14, 0, TAU); g.fill(); } };
export const walesPic = (g, w, h) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h); g.fillStyle = '#00a651'; g.fillRect(0, h / 2, w, h / 2); g.fillStyle = '#d4021d'; g.beginPath(); g.moveTo(w * 0.2, h * 0.75); g.quadraticCurveTo(w * 0.35, h * 0.2, w * 0.55, h * 0.45); g.quadraticCurveTo(w * 0.8, h * 0.3, w * 0.9, h * 0.62); g.quadraticCurveTo(w * 0.6, h * 0.8, w * 0.2, h * 0.75); g.fill(); };
/** A ceiling light panel: a glowing rectangle in a frame. */
export function panelLight(parent, w, d, x, y, z, colour = '#fff7e6', i = 1.6) { box(parent, w + 0.08, 0.05, d + 0.08, std('#e8e8e8', 0.5), x, y + 0.01, z, false); const m = box(parent, w, 0.03, d, new THREE.MeshBasicMaterial({ color: colour, toneMapped: false }), x, y - 0.02, z, false); m.userData.noAO = true; return m; }
/** A round wall clock. */
export function clock(parent, x, y, z, r = 0.24) { const c = new THREE.Group(); c.position.set(x, y, z); parent.add(c); cyl(c, r + 0.025, r + 0.025, 0.04, std('#1c1c20', 0.4), 0, 0, 0).rotation.x = Math.PI / 2; const f = cyl(c, r, r, 0.045, std('#fffdf6', 0.35), 0, 0, 0.002); f.rotation.x = Math.PI / 2; for (let k = 0; k < 12; k++) box(c, 0.012, k % 3 ? 0.03 : 0.05, 0.01, std('#222', 0.5), Math.sin(k * Math.PI / 6) * (r - 0.04), Math.cos(k * Math.PI / 6) * (r - 0.04), 0.03, false).rotation.z = -k * Math.PI / 6; box(c, 0.015, r * 0.55, 0.012, std('#222', 0.5), 0, r * 0.25, 0.04, false); box(c, 0.012, r * 0.75, 0.012, std('#d22', 0.5), r * 0.2, r * 0.15, 0.045, false).rotation.z = -1.1; return c; }
