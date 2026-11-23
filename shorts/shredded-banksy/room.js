/*
 * The London auction room and the painting, in metres. The room: x -8..8 (left to right as seen from the back),
 * z -11 (front wall) .. +15 (back wall), height 5.2. The stage (a low dais) is at the front; the painting stands on an
 * easel at (-3.2, ., -9.3) facing +z; the rostrum at (1.8, ., -9.0); the big screen on the right wall; the phone bank
 * along the right wall; the windows on the left; chairs in two blocks with a centre aisle (|x| < 0.9).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';
import { TAU, noise, tex, pixels, normalMap, roughMap } from './sky.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
export const PAINTING = V(-3.2, 0, -9.3);
export const RAIL = { x: 1.8, z: -9.0 };

/* ----------------------------------------------------------------- materials --- */

const plaster = (() => {
  const map = tex(512, 512, (g, w, h) => {
    const r = rng(3); g.fillStyle = '#c9cdc3'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 14000; k++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '255,255,250' : '90,95,85'},${r() * 0.05})`; g.fillRect(r() * w, r() * h, 1 + r() * 5, 1 + r() * 5); }
  }, { repeat: [5, 2] });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.92, bumpMap: map, bumpScale: 0.25 });
})();
const WHITE = new THREE.MeshStandardMaterial({ color: '#efede6', roughness: 0.7 });
const DARKWALL = (() => {
  const map = tex(256, 256, (g, w, h) => { const r = rng(4); g.fillStyle = '#2b3a40'; g.fillRect(0, 0, w, h); for (let k = 0; k < 6000; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '120,150,150' : '8,16,20'},${r() * 0.07})`; g.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 4); } }, { repeat: [3, 1] });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.88 });
})();
/** Wood: grain along u. */
function wood(base, repeat = [1, 1], seed = 5, rough = 0.5) {
  const c = new THREE.Color(base), n = noise;
  const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const ring = Math.sin((v * 26 + n(u * 0.3, v, 4, 4) * 7) * Math.PI), k = 0.8 + ring * 0.09 + (n(u, v * 5, 4, 8) - 0.5) * 0.22;
    return [c.r * 255 * k * 1.12, c.g * 255 * k * 1.06, c.b * 255 * k];
  }), { repeat });
  return new THREE.MeshPhysicalMaterial({ map, roughness: rough, clearcoat: 0.45, clearcoatRoughness: 0.25, bumpMap: map, bumpScale: 0.6 });
}
const WALNUT = wood('#5a3b24', [1, 1], 5, 0.42);
/** Parquet: blocks of four planks, turned a quarter every other block, polished. */
const FLOOR = (() => {
  const r = rng(11);
  const map = tex(1024, 1024, (g, w, h) => {
    const cells = 8, cw = w / cells;
    for (let i = 0; i < cells; i++) for (let j = 0; j < cells; j++) {
      const horiz = (i + j) % 2 === 0, base = 104 + r() * 30 | 0;
      for (let p = 0; p < 4; p++) {
        const x = i * cw + (horiz ? 0 : p * (cw / 4)), y = j * cw + (horiz ? p * (cw / 4) : 0), pw = horiz ? cw : cw / 4, ph = horiz ? cw / 4 : cw;
        const v = (r() - 0.5) * 22; g.fillStyle = `rgb(${base + 40 + v},${base + 18 + v},${base - 20 + v})`; g.fillRect(x + 1, y + 1, pw - 2, ph - 2);
        g.fillStyle = 'rgba(40,20,5,.18)'; for (let k = 0; k < 7; k++) horiz ? g.fillRect(x, y + r() * ph, pw, 1) : g.fillRect(x + r() * pw, y, 1, ph);
      }
    }
  }, { repeat: [7, 11], aniso: 16 });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3, bumpMap: map, bumpScale: 0.4, envMapIntensity: 0.7 });
})();
const GOLD = new THREE.MeshPhysicalMaterial({ color: '#c99a3c', metalness: 1, roughness: 0.38, envMapIntensity: 0.95, bumpMap: tex(128, 128, (g, w, h) => { const r = rng(2); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let k = 0; k < 1500; k++) { const v = 100 + r() * 80 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(r() * w, r() * h, 2, 2); } }, { data: true, repeat: [2, 2] }), bumpScale: 1.4 });
const BRASS = new THREE.MeshStandardMaterial({ color: '#b78c3a', metalness: 1, roughness: 0.3 });
const IRON = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.5, metalness: 0.5 });
const LIGHTPANEL = new THREE.MeshStandardMaterial({ color: '#fff6e4', emissive: '#fff0d4', emissiveIntensity: 1.1, roughness: 0.6 });
const DAYLIGHT = new THREE.MeshStandardMaterial({ color: '#dfeaff', emissive: '#cfe0ff', emissiveIntensity: 0.9, roughness: 1 });
const CURTAIN = new THREE.MeshStandardMaterial({ color: '#4a3b34', roughness: 0.95 });

/* ----------------------------------------------------------------------- room --- */

export function buildRoom() {
  const g = new THREE.Group();
  const W = 16, D = 26, Hh = 5.2, z0 = -11, zc = (z0 + z0 + D) / 2;
  put(g, new THREE.BoxGeometry(W, 0.2, D), FLOOR, 0, -0.1, zc, false);
  // Dais at the front.
  put(g, new RoundedBoxGeometry(11.5, 0.2, 3.8, 2, 0.02), wood('#3a2a1e', [2, 1], 8, 0.5), 0, 0.1, -9.1);
  // Walls (no shadows: the room is lit from inside, they only receive).
  const wall = (w, h, d, x, y, z, m = plaster) => put(g, new THREE.BoxGeometry(w, h, d), m, x, y, z, false);
  wall(W, Hh, 0.2, 0, Hh / 2, z0, DARKWALL); wall(W, Hh, 0.2, 0, Hh / 2, z0 + D, plaster);
  wall(0.2, Hh, D, -W / 2, Hh / 2, zc); wall(0.2, Hh, D, W / 2, Hh / 2, zc);
  wall(W, 0.2, D, 0, Hh, zc, WHITE);
  // Mouldings: skirting, dado rail, cornice, picture rail along the long walls and the back.
  for (const sx of [-1, 1]) {
    put(g, new THREE.BoxGeometry(0.07, 0.22, D), WHITE, sx * (W / 2 - 0.1), 0.11, zc, false);
    put(g, new THREE.BoxGeometry(0.06, 0.08, D), WHITE, sx * (W / 2 - 0.1), 1.0, zc, false);
    put(g, new THREE.BoxGeometry(0.16, 0.22, D), WHITE, sx * (W / 2 - 0.16), Hh - 0.14, zc, false);
  }
  put(g, new THREE.BoxGeometry(W, 0.22, 0.07), WHITE, 0, 0.11, z0 + D - 0.1, false);
  put(g, new THREE.BoxGeometry(W, 0.22, 0.16), WHITE, 0, Hh - 0.14, z0 + D - 0.16, false);
  put(g, new THREE.BoxGeometry(W, 0.22, 0.16), WHITE, 0, Hh - 0.14, z0 + 0.16, false);
  // Wall panels (shallow raised rectangles) above the dado on both long walls.
  const WINDOWS = [-5.5, 0.5, 6.5, 12.0];
  for (const sx of [-1, 1]) for (let z = -8.5; z < 14; z += 3.2) { if (sx < 0 && WINDOWS.some((wz) => Math.abs(z + 1.3 - wz) < 2.0)) continue; put(g, new THREE.BoxGeometry(0.03, 2.3, 2.6), WHITE, sx * (W / 2 - 0.12), 2.5, z + 1.3, false); put(g, new THREE.BoxGeometry(0.035, 2.12, 2.42), plaster, sx * (W / 2 - 0.125), 2.5, z + 1.3, false); }
  // Tall windows on the left wall: bright panes, frames, glazing bars and curtains.
  for (const z of WINDOWS) {
    put(g, new THREE.BoxGeometry(0.05, 3.2, 1.7), DAYLIGHT, -W / 2 + 0.07, 2.6, z, false);
    for (const [y, sy, sz] of [[2.6, 3.3, 0.07], [4.25, 0.07, 1.84], [0.97, 0.07, 1.84]]) put(g, new THREE.BoxGeometry(0.09, sy, sz), WHITE, -W / 2 + 0.1, y, z, false);
    for (const dz of [-0.85, 0.85]) put(g, new THREE.BoxGeometry(0.09, 3.3, 0.07), WHITE, -W / 2 + 0.1, 2.6, z + dz, false);
    put(g, new THREE.BoxGeometry(0.05, 3.2, 0.04), WHITE, -W / 2 + 0.1, 2.6, z, false);
    for (const dz of [-1.15, 1.15]) put(g, new THREE.BoxGeometry(0.16, 3.7, 0.55), CURTAIN, -W / 2 + 0.2, 2.5, z + dz);
  }
  // Ceiling light panels and recessed spots.
  for (const x of [-4.2, 0, 4.2]) put(g, new THREE.BoxGeometry(0.5, 0.05, D - 3), LIGHTPANEL, x, Hh - 0.06, zc, false);
  for (const x of [-4.2, 0, 4.2]) for (let z = -8; z < 14; z += 3) put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 16), LIGHTPANEL, x * 0.5, Hh - 0.05, z, false);
  // Front wall: a pair of doors and a dado.
  for (const x of [-6.2, 6.2]) { put(g, new THREE.BoxGeometry(1.3, 2.6, 0.07), WALNUT, x, 1.3, z0 + 0.12, false); put(g, new THREE.BoxGeometry(0.05, 0.3, 0.05), BRASS, x + (x < 0 ? 0.5 : -0.5), 1.15, z0 + 0.19, false); }
  return g;
}

/* ---------------------------------------------------------------- chairs, rostrum --- */

const FABRICS = ['#4a2a30', '#2a3a40', '#3a3040', '#33402f', '#4f3a2c', '#30343c'];
/** Rows of chairs in two blocks; returns {group, seats: [{x, z}]}. */
export function buildChairs() {
  const g = new THREE.Group(), seats = [];
  const rows = 8, rowGap = 1.2;
  for (let r = 0; r < rows; r++) for (const sx of [-1, 1]) for (let c = 0; c < 8; c++) seats.push({ x: sx * (1.25 + c * 0.64), z: -5.0 + r * rowGap, row: r });
  const seat = new RoundedBoxGeometry(0.5, 0.09, 0.5, 3, 0.035).translate(0, 0.46, 0), back = new RoundedBoxGeometry(0.5, 0.52, 0.07, 3, 0.03).translate(0, 0.78, 0.23);
  const fabric = mergeGeometries([seat, back]);
  const legs = mergeGeometries([[-0.21, -0.2], [0.21, -0.2], [-0.21, 0.2], [0.21, 0.2]].map(([x, z]) => new THREE.CylinderGeometry(0.018, 0.016, 0.45, 8).translate(x, 0.225, z)).concat([new THREE.BoxGeometry(0.46, 0.04, 0.04).translate(0, 0.1, 0.2)]));
  const m = new THREE.Matrix4(), c = new THREE.Color();
  const fm = new THREE.InstancedMesh(fabric, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 }), seats.length), lm = new THREE.InstancedMesh(legs, new THREE.MeshStandardMaterial({ color: '#8a6a2a', metalness: 0.8, roughness: 0.35 }), seats.length);
  seats.forEach((s, i) => { m.makeTranslation(s.x, 0, s.z); fm.setMatrixAt(i, m); lm.setMatrixAt(i, m); fm.setColorAt(i, c.set(FABRICS[(s.row + (s.x < 0 ? 1 : 0)) % FABRICS.length])); });
  for (const im of [fm, lm]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im); }
  return { group: g, seats };
}

/** The rostrum: a walnut desk with a sloped top, a brass plate, a sound block, a microphone, a gavel that strikes. */
export function buildRostrum() {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(1.25, 1.1, 0.7, 2, 0.02), WALNUT, 0, 0.55, 0);
  put(g, new THREE.BoxGeometry(1.1, 0.8, 0.02), wood('#4a3020', [1, 1], 6, 0.5), 0, 0.55, 0.356, false);
  put(g, new THREE.BoxGeometry(1.4, 0.06, 0.82), WALNUT, 0, 1.12, 0);
  put(g, new THREE.BoxGeometry(0.34, 0.1, 0.045), BRASS, 0, 0.6, 0.37, false);
  put(g, new THREE.CylinderGeometry(0.06, 0.07, 0.04, 20), WALNUT, 0.1, 1.17, -0.12);
  put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.32, 8), IRON, 0.35, 1.3, 0.05, false); put(g, new THREE.SphereGeometry(0.025, 12, 8), IRON, 0.35, 1.46, 0.05, false);
  const gavel = new THREE.Group();
  put(gavel, new THREE.CylinderGeometry(0.014, 0.014, 0.3, 8).rotateZ(Math.PI / 2), WALNUT, 0.14, 0, 0, false);
  put(gavel, new THREE.CylinderGeometry(0.035, 0.035, 0.1, 14), WALNUT, 0.3, 0, 0, false);
  return Object.assign(g, { gavel });
}

/** A long table for the phone bank, along the right wall. */
export function buildPhoneBank() {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(0.9, 0.05, 6.2, 2, 0.015), WALNUT, 0, 0.78, 0); put(g, new THREE.BoxGeometry(0.88, 0.7, 6.1), wood('#3a2a1e', [1, 1], 9, 0.55), 0, 0.38, 0, false);
  for (let k = 0; k < 6; k++) { put(g, new RoundedBoxGeometry(0.2, 0.025, 0.14, 2, 0.01), IRON, 0.1, 0.82, -2.5 + k * 1.0, false); }
  return g;
}

/* ------------------------------------------------------------------ the screen --- */

export function buildScreen() {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const face = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.4 });
  put(g, new THREE.BoxGeometry(3.6, 2.1, 0.08), IRON, 0, 0, -0.02);
  const screen = put(g, new THREE.PlaneGeometry(3.4, 1.9), face, 0, 0, 0.025, false);
  let last = '';
  const draw = ({ lot = '', heading = 'CONTEMPORARY ART', price = '', sub = '', tag = '', tagColour = '#ffd24a' }) => {
    const key = [lot, heading, price, sub, tag, tagColour].join('|'); if (key === last) return; last = key;
    const x = c.getContext('2d');
    x.fillStyle = '#0a1018'; x.fillRect(0, 0, 1280, 720);
    x.fillStyle = '#16212e'; x.fillRect(0, 0, 1280, 110); x.fillStyle = '#9fb4c8'; x.font = '700 46px Montserrat, Arial, sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(heading, 54, 56);
    x.fillStyle = '#ffffff'; x.textAlign = 'right'; x.fillText(lot, 1226, 56);
    x.textAlign = 'center'; x.fillStyle = '#e8f1fa'; x.font = '800 150px Montserrat, Arial, sans-serif'; x.fillText(price, 640, 340);
    x.fillStyle = '#8fa6bb'; x.font = '600 52px Montserrat, Arial, sans-serif'; x.fillText(sub, 640, 500);
    if (tag) { x.fillStyle = tagColour; x.font = '900 92px Montserrat, Arial, sans-serif'; x.fillText(tag, 640, 620); }
    t.needsUpdate = true;
  };
  draw({});
  return Object.assign(g, { draw });
}

/* ------------------------------------------------------------------ the painting --- */

/** Our own stencil in the spirit of the news story: a small dark child reaching for a red balloon, on pale canvas. */
function paintingTexture() {
  return tex(1024, 1312, (g, w, h) => {
    const r = rng(21);
    g.fillStyle = '#e4e0d6'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 90000; k++) { const v = r(); g.fillStyle = `rgba(${v < 0.5 ? '255,255,250' : '120,112,98'},${r() * 0.06})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
    // Canvas weave.
    g.globalAlpha = 0.06; g.fillStyle = '#6a6252'; for (let y = 0; y < h; y += 5) g.fillRect(0, y, w, 1); for (let x = 0; x < w; x += 5) g.fillRect(x, 0, 1, h); g.globalAlpha = 1;
    // The balloon: a red round balloon high up, its string running down to the child's hand.
    const bx = 610, by = 330, br = 118;
    g.fillStyle = '#d6221f'; g.beginPath(); g.ellipse(bx, by, br, br * 1.08, 0.08, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(bx - 40, by - 50, 26, 40, -0.5, 0, TAU); g.fill();
    g.strokeStyle = '#16140f'; g.lineWidth = 6; g.beginPath(); g.moveTo(bx - 4, by + br * 1.06); g.bezierCurveTo(bx - 60, by + 300, bx - 160, by + 420, bx - 200, by + 640); g.stroke();
    // The child: a black stencil silhouette (hair, head, dress, legs, reaching arm).
    g.fillStyle = '#14120f';
    g.beginPath(); g.arc(300, 840, 62, 0, TAU); g.fill();                                                    // head
    g.beginPath(); g.ellipse(262, 810, 70, 54, -0.5, Math.PI, TAU * 0.92); g.fill();                         // hair
    g.beginPath(); g.moveTo(262, 900); g.lineTo(350, 900); g.lineTo(396, 1100); g.lineTo(220, 1100); g.closePath(); g.fill();   // dress
    g.lineWidth = 26; g.lineCap = 'round'; g.strokeStyle = '#14120f'; g.beginPath(); g.moveTo(340, 930); g.lineTo(420, 800); g.lineTo(388, 690); g.stroke();   // reaching arm
    g.beginPath(); g.moveTo(270, 1100); g.lineTo(262, 1250); g.moveTo(350, 1100); g.lineTo(366, 1250); g.stroke();   // legs
    // A little spray splatter near the stencil.
    for (let k = 0; k < 60; k++) { g.fillStyle = `rgba(20,18,15,${r() * 0.5})`; g.beginPath(); g.arc(200 + r() * 340, 1100 + r() * 180, 1 + r() * 3, 0, TAU); g.fill(); }
  }, { repeat: [1, 1] });
}

/** The framed painting, with a canvas that slides down out of the frame and is cut into strips as it goes. */
export function buildPainting() {
  const g = new THREE.Group();
  const W = 0.78, H = 1.0, OW = 0.96, OH = 1.2;
  const map = paintingTexture();
  const weave = normalMap(256, (u, v) => noise(u * 4, v * 4, 3, 16) + Math.sin(u * 190) * 0.05 + Math.sin(v * 190) * 0.05, 1.2, [3, 3]);
  const clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const canvasMat = new THREE.MeshStandardMaterial({ map, roughness: 0.82, normalMap: weave, normalScale: new THREE.Vector2(0.25, 0.25), clippingPlanes: [clipPlane], clipShadows: false });
  // Frame: an outer gilded ring with a step, a cream liner, a deep back box (where the shredder is hidden).
  const ring = (ow, oh, iw, ih, depth, bevel) => {
    const s = new THREE.Shape(); s.moveTo(-ow / 2, -oh / 2); s.lineTo(ow / 2, -oh / 2); s.lineTo(ow / 2, oh / 2); s.lineTo(-ow / 2, oh / 2); s.closePath();
    const hole = new THREE.Path(); hole.moveTo(-iw / 2, -ih / 2); hole.lineTo(-iw / 2, ih / 2); hole.lineTo(iw / 2, ih / 2); hole.lineTo(iw / 2, -ih / 2); hole.closePath(); s.holes.push(hole);
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3 });
  };
  put(g, ring(OW, OH, W + 0.1, H + 0.1, 0.05, 0.012), GOLD, 0, 0, 0.0);
  put(g, ring(OW - 0.1, OH - 0.1, W + 0.04, H + 0.04, 0.05, 0.01), GOLD, 0, 0, 0.06);
  put(g, ring(W + 0.07, H + 0.07, W + 0.0, H + 0.0, 0.05, 0.004), new THREE.MeshStandardMaterial({ color: '#e9e2cf', roughness: 0.8 }), 0, 0, 0.02);
  put(g, new THREE.BoxGeometry(OW - 0.04, 0.1, 0.14), GOLD, 0, -OH / 2 + 0.02, -0.02);                      // the deep bottom lip: the hidden shredder
  put(g, new THREE.BoxGeometry(OW - 0.12, 0.012, 0.03), IRON, 0, -OH / 2 - 0.03, 0.05, false);                // the slot
  put(g, new THREE.BoxGeometry(W + 0.1, H + 0.1, 0.02), new THREE.MeshStandardMaterial({ color: '#efeadb', roughness: 0.85 }), 0, 0, -0.06, false);   // the board behind
  const canvas = put(g, new THREE.PlaneGeometry(W, H), canvasMat, 0, 0, -0.035, false);
  // Strips.
  const N = 34, SEG = 8, strips = [], rand = rng(9);
  const stripMat = new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < N; i++) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 2 * 3), 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 2 * 2), 2));
    const idx = []; for (let j = 0; j < SEG; j++) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } geometry.setIndex(idx);
    const m = new THREE.Mesh(geometry, stripMat); m.castShadow = true; m.frustumCulled = false; g.add(m);
    strips.push({ m, i, len: 0.82 + rand() * 0.18, curl: (rand() - 0.5) * 0.12 + 0.05, sway: rand() * TAU, x: -W / 2 + (i + 0.5) * (W / N) });
  }
  const BOTTOM = -OH / 2 - 0.03;   // where the strips come out
  const api = {
    /** `d`: how far the canvas has slid down (0 to 0.5 m); `t` for the strips' sway. */
    set(d, t = 0) {
      canvas.position.y = -d;
      const wy = g.position.y + (-H / 2);            // world height of the frame opening's bottom edge
      clipPlane.constant = -wy;
      const L = Math.max(0, d - 0.1);
      strips.forEach((s) => {
        s.m.visible = L > 0.004;
        if (!s.m.visible) return;
        const len = L * s.len, pos = s.m.geometry.attributes.position, uv = s.m.geometry.attributes.uv, w = W / N * 0.86;
        for (let j = 0; j <= SEG; j++) {
          const f = j / SEG, y = BOTTOM - f * len, curl = s.curl * f * f * len * 2.2 + Math.sin(t * 1.6 + s.sway + f * 2) * 0.006 * f, sway = Math.sin(t * 1.1 + s.sway) * 0.004 * f;
          for (const [k, sx] of [[0, -1], [1, 1]]) { pos.setXYZ(j * 2 + k, s.x + sx * w / 2 + sway, y, 0.07 + curl); uv.setXY(j * 2 + k, (s.i + (sx + 1) / 2) / N, Math.max(0, len / H * (1 - f))); }
        }
        pos.needsUpdate = true; uv.needsUpdate = true;
      });
    },
    group: g, W, H, OW, OH,
  };
  api.set(0);
  return api;
}

/** The easel the painting stands on. */
export function buildEasel() {
  const g = new THREE.Group(), w = wood('#4a3320', [1, 1], 4, 0.55);
  for (const x of [-0.45, 0.45]) { const leg = put(g, new THREE.BoxGeometry(0.05, 1.9, 0.05), w, x, 0.95, 0.08); leg.rotation.x = -0.08; const back = put(g, new THREE.BoxGeometry(0.05, 1.9, 0.05), w, x * 0.6, 0.95, -0.55); back.rotation.x = 0.28; }
  for (const x of [-0.47, 0.47]) put(g, new THREE.BoxGeometry(0.09, 0.05, 0.14), w, x, 0.74, 0.1);   // two small rests, so the strips hang clear
  put(g, new THREE.BoxGeometry(1.0, 0.04, 0.05), w, 0, 1.78, 0.02);
  put(g, new THREE.BoxGeometry(0.06, 1.3, 0.04), w, 0, 1.1, -0.05);
  return g;
}

/** A small brass-and-card label on a stand: the title. */
export function buildLabel(text = 'LOVE IS IN THE BIN') {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 768; c.height = 320; const x = c.getContext('2d');
  x.fillStyle = '#f4f1e8'; x.fillRect(0, 0, 768, 320); x.strokeStyle = '#b78c3a'; x.lineWidth = 8; x.strokeRect(14, 14, 740, 292);
  x.fillStyle = '#17120c'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 62px Montserrat, Arial, sans-serif'; x.fillText(text, 384, 130);
  x.fillStyle = '#6a604c'; x.font = '600 34px Montserrat, Arial, sans-serif'; x.fillText('Banksy', 384, 228);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  put(g, new THREE.CylinderGeometry(0.015, 0.02, 0.62, 10), BRASS, 0, 0.31, 0);
  put(g, new THREE.CylinderGeometry(0.12, 0.13, 0.02, 20), BRASS, 0, 0.01, 0);
  const card = put(g, new THREE.BoxGeometry(0.34, 0.14, 0.012), new THREE.MeshStandardMaterial({ map: t, roughness: 0.55 }), 0, 0.72, 0);
  card.rotation.x = -0.25;
  return g;
}

/** A stack of gold coins, one per £1 million: `count` of them show. */
export function buildCoinStack(max = 20) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0.8, roughness: 0.3, envMapIntensity: 0.9 });
  const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 40), mat, max), rand = rng(5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < max; i++) { q.setFromEuler(new THREE.Euler(0, rand() * TAU, 0)); m.compose(p.set((rand() - 0.5) * 0.01, 0.03 + i * 0.062, (rand() - 0.5) * 0.01), q, s); mesh.setMatrixAt(i, m); mesh.setColorAt(i, new THREE.Color(['#e8b52a', '#d49b1c', '#f0c443', '#c98e14'][i % 4])); }
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; g.add(mesh);
  return Object.assign(g, { coins: mesh, max });
}

/** A small side table with a document and a pen, for the buyer to sign. */
export function buildDesk() {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(1.2, 0.05, 0.7, 2, 0.015), WALNUT, 0, 0.75, 0);
  for (const [x, z] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) put(g, new THREE.CylinderGeometry(0.025, 0.02, 0.73, 8), WALNUT, x, 0.37, z);
  put(g, new THREE.BoxGeometry(0.3, 0.004, 0.4), new THREE.MeshStandardMaterial({ color: '#f6f4ee', roughness: 0.7 }), 0.1, 0.78, 0, false);
  put(g, new THREE.CylinderGeometry(0.006, 0.006, 0.14, 6).rotateZ(Math.PI / 2), BRASS, 0.2, 0.785, 0.05, false);
  return g;
}
