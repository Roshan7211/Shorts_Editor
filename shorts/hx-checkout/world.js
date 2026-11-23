/*
 * The one place in HEXAVO #2 "Unexpected item in the bagging area": a bright supermarket, in metres, floor at y 0.
 * One self-checkout faces the shopper (+z) at the origin: the scanner on the left, the touchscreen and the light pole
 * behind it, the bagging area on the right with the scales hidden under its shelf. Behind: more tills, an aisle of
 * shelves, ceiling lights. Everything is made up: no supermarket, brand or logo.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, clamp, rng } from './common3d.js';
import { metal, plastic, rubber, turned } from './real.js';

const TAU = Math.PI * 2;
const FONT = 'Montserrat, "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
export const SHELF = { x: 0.42, y: 0.86, z: 0.02, w: 0.62, d: 0.5 };   // the bagging shelf's top
export const SCAN = { x: -0.22, y: 0.9, z: 0.04 };                      // the scanner glass

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.5, ...extra });
function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, ry = 0, rx = 0, rz = 0 } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = cast; o.receiveShadow = receive;
  parent.add(o);
  return o;
}
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
function ctex(w, h, draw, repeat = null) {
  const t = canvasTexture(w, h, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function liveTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  let key = null;
  return { texture: t, set(state) { const k = JSON.stringify(state); if (k === key) return; key = k; g.clearRect(0, 0, w, h); draw(g, w, h, state); t.needsUpdate = true; } };
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
/** A printed face for a pack: colour, a big word, a small line. */
function packFace(w, h, { bg, ink = '#ffffff', big, small, band }) {
  return ctex(w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    if (band) { c.fillStyle = band; c.fillRect(0, h * 0.62, w, h * 0.2); }
    c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 ${Math.round(w * 0.2)}px ${FONT}`; c.fillText(big, w / 2, h * 0.38);
    if (small) { c.font = `700 ${Math.round(w * 0.1)}px ${FONT}`; c.fillText(small, w / 2, h * 0.72); }
  });
}

/* ------------------------------------------------------------------ the shop --- */

export function buildShop() {
  const g = new THREE.Group();
  // Floor: big pale tiles with thin grout.
  const tiles = ctex(512, 512, (c, w, h) => { c.fillStyle = '#c9ccd2'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const n = ((i * 3 + j * 5) % 7) / 7; c.fillStyle = `rgb(${214 - n * 8},${208 - n * 8},${200 - n * 8})`; c.fillRect(i * 128 + 2, j * 128 + 2, 124, 124); } }, [12, 12]);
  put(g, new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), std('#ffffff', { map: tiles, roughness: 0.28 }), 0, 0, 0, { cast: false });
  // Ceiling with long light panels.
  put(g, new THREE.PlaneGeometry(14, 14).rotateX(Math.PI / 2), std('#f2f3f5', { roughness: 0.9 }), 0, 3.2, 0, { cast: false });
  for (let i = -3; i <= 3; i++) put(g, new THREE.BoxGeometry(0.25, 0.03, 2.4), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fffaf0', emissiveIntensity: 1.6 }), i * 1.4, 3.18, -1.2, { cast: false });
  // The back wall: an aisle of shelves full of colourful made-up products.
  put(g, new THREE.PlaneGeometry(14, 3.2), std('#bfe0d6', { roughness: 0.9 }), 0, 1.6, -3.4, { cast: false });
  const r = rng(12);
  const COLS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#ffd166', '#8ecae6', '#f28482', '#90be6d', '#b5838d', '#ffb703'];
  for (const sx of [-2.6, -0.9, 0.8, 2.5]) {
    const unit = new THREE.Group(); unit.position.set(sx, 0, -3.1); g.add(unit);
    put(unit, new THREE.BoxGeometry(1.6, 2.0, 0.5), std('#dfe3e8', { roughness: 0.5 }), 0, 1.0, -0.05);
    for (let s = 0; s < 5; s++) {
      const y = 0.2 + s * 0.38;
      put(unit, new THREE.BoxGeometry(1.6, 0.03, 0.55), std('#f5f6f8', { roughness: 0.4 }), 0, y, 0.02);
      let x = -0.76;
      while (x < 0.72) {
        const w = 0.08 + r() * 0.1, h = 0.14 + r() * 0.16, kind = r();
        const c = COLS[Math.floor(r() * COLS.length)];
        if (kind < 0.6) put(unit, new THREE.BoxGeometry(w, h, 0.18), std(c, { roughness: 0.5 }), x + w / 2, y + 0.015 + h / 2, 0.1);
        else put(unit, new THREE.CylinderGeometry(w * 0.4, w * 0.4, h, 16), std(c, { roughness: 0.35 }), x + w / 2, y + 0.015 + h / 2, 0.1);
        x += w + 0.015;
      }
    }
  }
  // A hanging aisle sign.
  const sign = ctex(512, 160, (c, w, h) => { c.fillStyle = '#2a9d8f'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `800 70px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Self-checkout', w / 2, h / 2 + 4); });
  const board = new THREE.Group(); g.add(board); g.sign = board;
  put(board, new THREE.BoxGeometry(1.4, 0.44, 0.03), std('#ffffff', { map: sign, roughness: 0.5 }), 0, 2.65, -1.4, { cast: false });
  for (const x of [-0.5, 0.5]) put(board, new THREE.CylinderGeometry(0.004, 0.004, 0.33, 6), metal('#9aa1ad', 0.3), x, 3.03, -1.4, { cast: false });
  return g;
}

/* ------------------------------------------------------------------ the till --- */

/**
 * The self-checkout. Returns the group with: show(state, opts) for the screen, light(colour, on) for the pole,
 * xray(p) to see the scales under the bagging shelf, and positions of its parts.
 */
export function buildTill({ hero = true } = {}) {
  const g = new THREE.Group();
  const body = phys('#f4f5f7', { roughness: 0.35, clearcoat: 0.3 });
  const dark = phys('#2b2f38', { roughness: 0.4 });
  const accent = phys('#2a9d8f', { roughness: 0.4 });
  // The scanner cabinet with its glass window and red laser lines.
  put(g, rbox(0.5, 0.88, 0.56, 0.02), body, SCAN.x, 0.44, 0);
  put(g, rbox(0.52, 0.04, 0.58, 0.015), dark, SCAN.x, 0.885, 0);
  const lasers = ctex(256, 256, (c, w, h) => { c.fillStyle = '#0d1a14'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,60,60,.9)'; c.lineWidth = 4; for (let k = -3; k <= 3; k++) { c.beginPath(); c.moveTo(w / 2 + k * 30, 0); c.lineTo(w / 2 - k * 30, h); c.stroke(); } c.beginPath(); c.moveTo(0, h / 2); c.lineTo(w, h / 2); c.stroke(); });
  const laserM = new THREE.MeshStandardMaterial({ map: lasers, emissive: '#ffffff', emissiveMap: lasers, emissiveIntensity: 0.9, roughness: 0.05 });
  put(g, new THREE.PlaneGeometry(0.3, 0.3).rotateX(-Math.PI / 2), laserM, SCAN.x, 0.9065, 0.03, { cast: false });
  put(g, rbox(0.3, 0.2, 0.04, 0.01), dark, SCAN.x, 1.0, -0.24);
  // The base the screen and pole stand on, a teal stripe along the front.
  put(g, rbox(1.16, 0.06, 0.04, 0.01), accent, 0.08, 0.8, 0.29);
  // The screen on its post, tilted towards you.
  put(g, new THREE.CylinderGeometry(0.025, 0.03, 0.4, 16), metal('#c9ccd0', 0.3), 0.05, 1.08, -0.24);
  const screenG = new THREE.Group(); screenG.position.set(0.05, 1.36, -0.2); screenG.rotation.x = -0.28; g.add(screenG);
  put(screenG, rbox(0.42, 0.32, 0.04, 0.02), dark, 0, 0, 0);
  const screen = liveTexture(840, 640, drawTill);
  screen.set({ s: 'welcome' });
  put(screenG, new THREE.PlaneGeometry(0.39, 0.29), new THREE.MeshStandardMaterial({ map: screen.texture, emissive: '#ffffff', emissiveMap: screen.texture, emissiveIntensity: 0.75, roughness: 0.15 }), 0, 0, 0.0205, { cast: false });
  // The card reader beside it.
  put(g, rbox(0.09, 0.15, 0.04, 0.01), dark, 0.36, 1.08, -0.2, { rx: -0.3 });
  put(g, rbox(0.07, 0.05, 0.002, 0.004), std('#7ee0ff', { emissive: '#7ee0ff', emissiveIntensity: 0.4 }), 0.36, 1.11, -0.178, { rx: -0.3, cast: false });
  // The light pole with its lamp at the top.
  put(g, new THREE.CylinderGeometry(0.015, 0.015, 0.92, 10), metal('#c9ccd0', 0.3), -0.3, 1.34, -0.22);
  const lampM = new THREE.MeshStandardMaterial({ color: '#203020', emissive: '#3ddc84', emissiveIntensity: 1.2, roughness: 0.3, transparent: true, opacity: 0.95 });
  put(g, new THREE.CylinderGeometry(0.05, 0.05, 0.11, 24), lampM, -0.3, 1.85, -0.22);
  put(g, new THREE.CylinderGeometry(0.055, 0.055, 0.015, 24), dark, -0.3, 1.91, -0.22);
  // The bagging area: the cabinet, the shelf plate on the scales, the bag rack and an open carrier bag.
  const BX = SHELF.x;
  const cab = put(g, rbox(SHELF.w, 0.78, SHELF.d, 0.02), body.clone(), BX, 0.39, SHELF.z);
  cab.material.transparent = true;
  const plateM = phys('#d9dde3', { roughness: 0.35, metalness: 0.2, transparent: true });
  const plate = put(g, rbox(SHELF.w - 0.02, 0.025, SHELF.d - 0.02, 0.008), plateM, BX, SHELF.y - 0.0125, SHELF.z);
  // The scales under the plate: a load cell block on a base, a cable to the till.
  const scales = new THREE.Group(); scales.position.set(BX, 0, SHELF.z); g.add(scales);
  put(scales, rbox(0.44, 0.025, 0.32, 0.006), phys('#2b2f38', { roughness: 0.4 }), 0, 0.775, 0);
  put(scales, rbox(0.24, 0.045, 0.06, 0.006), metal('#dfe4ea', 0.18), 0, 0.81, 0);
  put(scales, rbox(0.05, 0.03, 0.062, 0.004), std('#ffd166', { roughness: 0.35, emissive: '#ffd166', emissiveIntensity: 0.25 }), -0.03, 0.81, 0);
  put(scales, rbox(0.035, 0.035, 0.035, 0.004), std('#e63946', { roughness: 0.4 }), 0.15, 0.81, 0);

  put(scales, new THREE.CylinderGeometry(0.004, 0.004, 0.4, 8), std('#111'), -0.2, 0.8, -0.1, { rz: Math.PI / 2 });
  for (const [x, z] of [[-0.2, -0.13], [0.2, -0.13], [-0.2, 0.13], [0.2, 0.13]]) put(scales, new THREE.CylinderGeometry(0.012, 0.012, 0.04, 12), rubber('#333'), x, 0.82, z);
  scales.visible = false;
  // The rack: two posts, a rail with hooks, a reusable shopping bag hanging open.
  for (const x of [BX - 0.27, BX + 0.27]) put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.45, 10), metal('#c9ccd0', 0.3), x, SHELF.y + 0.225, SHELF.z - 0.2);
  put(g, new THREE.CylinderGeometry(0.01, 0.01, 0.56, 10).rotateZ(Math.PI / 2), metal('#c9ccd0', 0.3), BX, SHELF.y + 0.44, SHELF.z - 0.2);
  const bag = new THREE.Group(); bag.position.set(BX, SHELF.y, SHELF.z - 0.02); g.add(bag);
  const bagM = phys('#3a86ff', { roughness: 0.75, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#9cc3ff') });
  const shape = new THREE.Shape(); shape.moveTo(-0.17, -0.1); shape.lineTo(0.17, -0.1); shape.lineTo(0.17, 0.1); shape.lineTo(-0.17, 0.1); shape.closePath();
  shape.holes.push(new THREE.Path().moveTo(-0.165, -0.095).lineTo(-0.165, 0.095).lineTo(0.165, 0.095).lineTo(0.165, -0.095).closePath());
  put(bag, new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false }).rotateX(-Math.PI / 2), bagM, 0, 0.0, 0);
  put(bag, new THREE.BoxGeometry(0.34, 0.006, 0.2), bagM, 0, 0.003, 0);
  for (const x of [-0.11, 0.11]) put(bag, new THREE.TorusGeometry(0.06, 0.008, 8, 20, Math.PI), std('#1d4ed8', { roughness: 0.7 }), x, 0.14, -0.1, { ry: 0 });
  // Basket shelf on the left with the shopping waiting in a basket.
  put(g, rbox(0.42, 0.8, 0.5, 0.02), body, -0.72, 0.4, 0.0);
  const basket = new THREE.Group(); basket.position.set(-0.72, 0.8, 0.02); g.add(basket);
  const basketM = plastic('#e63946', 0.4);
  put(basket, rbox(0.38, 0.015, 0.28, 0.006), basketM, 0, 0.008, 0);
  for (const [w, d, x, z] of [[0.38, 0.012, 0, 0.134], [0.38, 0.012, 0, -0.134], [0.012, 0.28, 0.184, 0], [0.012, 0.28, -0.184, 0]]) {
    for (let k = 0; k < 4; k++) put(basket, new THREE.BoxGeometry(w, 0.012, d), basketM, x, 0.03 + k * 0.045, z);
  }
  put(basket, new THREE.BoxGeometry(0.05, 0.03, 0.05), metal('#c9ccd0', 0.3), 0, 0.2, 0, { cast: false });
  if (!hero) { scales.visible = false; }

  // The screen's states; the lamp's colour and blink.
  g.show = (s, opts = {}) => screen.set({ s, ...opts });
  g.light = (colour, on = 1) => { lampM.emissive.set(colour); lampM.emissiveIntensity = 0.2 + 2.6 * on; };
  /** p 0..1: the bagging cabinet and shelf go see-through and the scales show underneath. */
  g.xray = (p) => {
    scales.visible = p > 0.01;
    cab.material.opacity = 1 - 0.9 * p; cab.material.depthWrite = p < 0.5;
    plateM.opacity = 1 - 0.75 * p; plateM.depthWrite = p < 0.5;
  };
  /** Lifts the shelf plate by h metres (the exploded view that shows the scales; the scene lifts the bag with it). */
  const PLATE_Y = plate.position.y;
  g.lift = (h) => { plate.position.y = PLATE_Y + h; };
  g.bag = bag;
  g.basket = basket;
  g.screenAt = new THREE.Vector3(0.05, 1.36, -0.18);
  g.lampAt = new THREE.Vector3(-0.3, 1.85, -0.22);
  return g;
}

function drawTill(g, w, h, { s, items = [], p = 0, note = '' }) {
  const red = s === 'unexpected', amber = s === 'place';
  g.fillStyle = '#f7f8fb'; g.fillRect(0, 0, w, h);
  // Header bar.
  g.fillStyle = red ? '#d62828' : amber ? '#f59e0b' : '#2a9d8f'; g.fillRect(0, 0, w, 110);
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 44px ${FONT}`;
  g.fillText(s === 'replay' ? 'Please watch the replay' : red ? 'Unexpected item' : amber ? 'Place item in bagging area' : s === 'welcome' ? 'Scan your first item' : 'Your shopping', 36, 57);
  if (s === 'replay') {
    // A replay of the scanner from above: a box sliding past the glass, never beeped, in slow motion.
    g.fillStyle = '#16181d'; g.fillRect(40, 140, w - 80, h - 190);
    g.fillStyle = '#2b2f38'; g.fillRect(w / 2 - 120, 220, 240, 300);
    g.strokeStyle = 'rgba(255,70,70,.8)'; g.lineWidth = 4; for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(w / 2 + k * 30, 240); g.lineTo(w / 2 - k * 30, 500); g.stroke(); }
    const x = 90 + p * (w - 300);
    g.fillStyle = '#f4a261'; g.fillRect(x, 300, 130, 150); g.fillStyle = '#fff'; g.font = `800 34px ${FONT}`; g.textAlign = 'center'; g.fillText('CEREAL', x + 65, 375);
    g.fillStyle = '#d62828'; rr(g, 60, 160, 170, 54, 12); g.fill(); g.fillStyle = '#fff'; g.font = `800 32px ${FONT}`; g.fillText('● REPLAY', 145, 188);
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = `700 30px ${FONT}`; g.fillText('Item not scanned', w / 2, h - 80);
    return;
  }
  if (red || amber) {
    g.fillStyle = red ? '#d62828' : '#f59e0b'; g.beginPath(); g.arc(w / 2, 300, 96, 0, TAU); g.fill();
    g.fillStyle = '#fff'; g.font = `900 130px ${FONT}`; g.textAlign = 'center'; g.fillText('!', w / 2, 306);
    g.fillStyle = '#1d2340'; g.font = `700 40px ${FONT}`;
    g.fillText(red ? 'in the bagging area' : 'Please place the item', w / 2, 460);
    g.font = `600 32px ${FONT}`; g.fillStyle = '#6b7280'; g.fillText(red ? 'Please wait for help' : 'in the bagging area', w / 2, 515);
    return;
  }
  if (s === 'welcome') {
    g.fillStyle = '#1d2340'; for (let k = 0; k < 18; k++) g.fillRect(w / 2 - 140 + k * 16, 220, k % 3 ? 6 : 10, 200);
    g.fillStyle = '#6b7280'; g.font = `600 36px ${FONT}`; g.textAlign = 'center'; g.fillText('Hold the barcode over the glass', w / 2, 500);
    return;
  }
  // The list of what has been scanned.
  g.textAlign = 'left'; g.font = `700 40px ${FONT}`;
  items.forEach(([name, price], i) => {
    const y = 175 + i * 80;
    g.fillStyle = i === items.length - 1 ? '#e7f6f3' : '#ffffff'; rr(g, 24, y - 34, w - 48, 68, 14); g.fill();
    g.fillStyle = '#1d2340'; g.fillText(name, 50, y); g.textAlign = 'right'; g.fillText(price, w - 50, y); g.textAlign = 'left';
  });
  g.fillStyle = '#1d2340'; g.font = `800 46px ${FONT}`; g.fillText('Total', 50, h - 60);
  g.textAlign = 'right'; g.fillText(note || '', w - 50, h - 60);
}

/* ------------------------------------------------------------------ the shopping --- */

/** A 1 kg paper bag of sugar (made-up brand-free pack). */
export function buildSugar() {
  const g = new THREE.Group();
  const face = packFace(256, 384, { bg: '#ffffff', ink: '#d6336c', big: 'SUGAR', small: 'GRANULATED · 1 kg', band: '#fde2ec' });
  const mats = [std('#f6f2ee', { roughness: 0.85 }), std('#f6f2ee', { roughness: 0.85 }), std('#f6f2ee', { roughness: 0.85 }), std('#f6f2ee', { roughness: 0.85 }), std('#ffffff', { map: face, roughness: 0.8 }), std('#ffffff', { map: face, roughness: 0.8 })];
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.06), mats);
  m.position.y = 0.08; m.castShadow = true; m.receiveShadow = true; g.add(m);
  put(g, new THREE.BoxGeometry(0.1, 0.012, 0.03), std('#f6f2ee', { roughness: 0.85 }), 0, 0.166, 0);
  return g;
}
/** A cereal box, the item the replay catches. */
export function buildCereal() {
  const g = new THREE.Group();
  const face = packFace(256, 384, { bg: '#f4a261', ink: '#ffffff', big: 'OATY', small: 'CRUNCH', band: '#e76f51' });
  const side = std('#f4a261', { roughness: 0.6 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.28, 0.07), [side, side, side, side, std('#ffffff', { map: face, roughness: 0.6 }), std('#ffffff', { map: face, roughness: 0.6 })]);
  m.position.y = 0.14; m.castShadow = true; m.receiveShadow = true; g.add(m);
  return g;
}
/** A bottle of milk and some apples, for the basket. */
export function buildMilk() {
  const g = new THREE.Group();
  put(g, turned([[0, 0], [0.045, 0], [0.048, 0.02], [0.048, 0.16], [0.03, 0.2], [0.018, 0.22], [0, 0.22]], 32), phys('#fbfbfb', { roughness: 0.3, clearcoat: 0.4 }));
  put(g, new THREE.CylinderGeometry(0.02, 0.02, 0.02, 20), std('#2a9d8f', { roughness: 0.4 }), 0, 0.23, 0);
  put(g, new THREE.CylinderGeometry(0.0485, 0.0485, 0.06, 32, 1, true), std('#2a9d8f', { roughness: 0.5 }), 0, 0.1, 0, { cast: false });
  return g;
}
export function buildApple(colour = '#d62828') {
  const g = new THREE.Group();
  put(g, new THREE.SphereGeometry(0.038, 20, 14).scale(1, 0.9, 1), phys(colour, { roughness: 0.35, clearcoat: 0.5 }), 0, 0.034, 0);
  put(g, new THREE.CylinderGeometry(0.002, 0.003, 0.02, 6), std('#5a3a24'), 0, 0.072, 0);
  return g;
}
/** A handbag: tan leather, a strap, a clasp. */
export function buildHandbag() {
  const g = new THREE.Group();
  const leather = phys('#b5651d', { roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.4 });
  put(g, rbox(0.26, 0.18, 0.1, 0.03), leather, 0, 0.09, 0);
  put(g, new THREE.TorusGeometry(0.09, 0.008, 8, 24, Math.PI), std('#7f3f12', { roughness: 0.5 }), 0, 0.18, 0);
  put(g, rbox(0.04, 0.03, 0.01, 0.004), metal('#e0b44c', 0.25), 0, 0.15, 0.051);
  return g;
}
/** A birthday card in its pink envelope. */
export function buildCard() {
  const g = new THREE.Group();
  const env = ctex(256, 180, (c, w, h) => { c.fillStyle = '#ffb3c6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#ff8fab'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(w / 2, h * 0.55); c.lineTo(w, 0); c.stroke(); c.fillStyle = '#d6336c'; c.font = `800 30px ${FONT}`; c.textAlign = 'center'; c.fillText('Happy Birthday!', w / 2, h * 0.82); });
  put(g, new THREE.BoxGeometry(0.16, 0.004, 0.11), std('#ffffff', { map: env, roughness: 0.7 }), 0, 0.002, 0);
  return g;
}
/** A forearm in a sweater sleeve and a hand, to lean on the shelf. Origin at the palm. */
export function buildArm() {
  const g = new THREE.Group();
  const skin = phys('#e0ac8a', { roughness: 0.55, sheen: 0.3 });
  put(g, rbox(0.085, 0.03, 0.1, 0.014), skin, 0, 0.015, 0);
  for (let k = 0; k < 4; k++) put(g, new THREE.CapsuleGeometry(0.009, 0.05, 4, 8).rotateX(Math.PI / 2), skin, -0.03 + k * 0.02, 0.012, -0.075);
  put(g, new THREE.CapsuleGeometry(0.035, 0.32, 6, 14).rotateX(Math.PI / 2 - 0.35), phys('#6d597a', { roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color('#b8a7c9') }), 0, 0.09, 0.21);
  return g;
}
/** An overhead camera on a bracket from the ceiling. */
export function buildCamera() {
  const g = new THREE.Group();
  const dark = phys('#2b2f38', { roughness: 0.4 });
  put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.8, 10), metal('#c9ccd0', 0.3), 0, 0.4, 0);
  put(g, rbox(0.18, 0.11, 0.26, 0.025), phys('#3a3f4b', { roughness: 0.35, clearcoat: 0.4 }), 0, -0.03, 0.05, { rx: 0.6 });
  put(g, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), phys('#0b0d12', { roughness: 0.1, clearcoat: 1 }), 0, -0.09, 0.15, { rx: 0.6 + Math.PI / 2 });
  put(g, new THREE.CylinderGeometry(0.028, 0.028, 0.032, 24), phys('#1d3557', { roughness: 0.05, clearcoat: 1, metalness: 0.4 }), 0, -0.095, 0.155, { rx: 0.6 + Math.PI / 2 });
  put(g, new THREE.SphereGeometry(0.01, 10, 8), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff3b3b', emissiveIntensity: 3 }), 0.06, -0.02, 0.14, { cast: false });
  return g;
}

export { clamp };
