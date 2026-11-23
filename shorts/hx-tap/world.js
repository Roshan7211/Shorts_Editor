/*
 * The one place in HEXAVO #1 "How does one tap pay?": a sunny café counter, in metres, counter top at y 0, its front
 * edge at z 0.25, the back wall at z -0.78. On the counter: the card terminal (origin), a takeaway coffee, a phone,
 * and the little town of banks that pops up out of the wood when the payment travels.
 *
 * Every object is made up: no bank, card scheme, wallet or café brand, no official contactless symbol (EMVCo's mark).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, clamp, prog, rng, smooth } from './common3d.js';
import { decal, metal, plastic, rubber, turned, wood } from './real.js';

const TAU = Math.PI * 2;
export const FRONT = 0.25, WALL = -0.78;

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
/** A texture that is drawn again whenever `set(state)` is given a new state; draw(g, w, h, state). */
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
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }
const FONT = 'Montserrat, "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';

/* ------------------------------------------------------------------ the café --- */

/** Light oak planks running left to right: fine straight grain, a few knots, thin seams. One tile is 40 x 40 cm. */
function oak() {
  const r = rng(21);
  const map = ctex(1024, 1024, (c, w, h) => {
    const planks = 4, ph = h / planks;
    for (let k = 0; k < planks; k++) {
      const base = [[182, 140, 98], [172, 130, 90], [188, 146, 104], [176, 136, 94]][k];
      c.fillStyle = `rgb(${base})`; c.fillRect(0, k * ph, w, ph);
      for (let i = 0; i < 70; i++) {
        const y = k * ph + r() * ph, a = 0.04 + r() * 0.08, dark = r() < 0.7;
        c.strokeStyle = dark ? `rgba(110,70,40,${a})` : `rgba(255,236,205,${a})`; c.lineWidth = 0.6 + r() * 2.2;
        c.beginPath(); c.moveTo(0, y);
        const f = 0.002 + r() * 0.004, amp = 1 + r() * 3, ph0 = r() * 6;
        for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * f + ph0) * amp);
        c.stroke();
      }
      for (let n = 0; n < 2; n++) { const x = r() * w, y = k * ph + ph * (0.3 + r() * 0.4); const g = c.createRadialGradient(x, y, 1, x, y, 14); g.addColorStop(0, 'rgba(90,55,30,.55)'); g.addColorStop(1, 'rgba(90,55,30,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, 22, 9, 0, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(70,45,25,.55)'; c.fillRect(0, k * ph, w, 2);
    }
  }, [8, 2.5]);
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.22 });
}

export function buildCafe() {
  const g = new THREE.Group();
  // The bar: an oak top with a rounded front edge, dark panelling below.
  put(g, rbox(3.2, 0.045, FRONT - WALL + 0.02, 0.012), oak(), 0, -0.0225, (FRONT + WALL) / 2);
  put(g, rbox(3.2, 1.0, 0.04, 0.01), std('#26343a', { roughness: 0.55 }), 0, -0.55, FRONT - 0.03);
  put(g, new THREE.PlaneGeometry(8, 6).rotateX(-Math.PI / 2), std('#5b4636', { roughness: 0.8 }), 0, -1.05, 0, { cast: false });

  // The back wall: cream subway tiles to shoulder height, warm plaster above.
  const tiles = ctex(512, 512, (c, w, h) => {
    c.fillStyle = '#cdbfae'; c.fillRect(0, 0, w, h);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) {
      const x = i * 64 + (j % 2) * 32 + 2, y = j * 32 + 2, n = ((i * 7 + j * 13) % 9) / 9;
      const grad = c.createLinearGradient(x, y, x, y + 28);
      grad.addColorStop(0, `rgb(${250 - n * 8},${246 - n * 8},${236 - n * 10})`); grad.addColorStop(1, `rgb(${236 - n * 8},${230 - n * 8},${218 - n * 10})`);
      c.fillStyle = grad; c.fillRect(x, y, 60, 28);
    }
  }, [6, 2]);
  put(g, new THREE.PlaneGeometry(4, 0.9), std('#ffffff', { map: tiles, roughness: 0.25, metalness: 0 }), 0, 0.45, WALL, { cast: false });
  put(g, new THREE.PlaneGeometry(4, 1.6), std('#e9d9c2', { roughness: 0.95 }), 0, 1.7, WALL, { cast: false });
  // A sunny window in the back wall, right of centre: sky, a street of shopfronts across the road, a white frame.
  const view = ctex(512, 512, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#7fb6ef'); sky.addColorStop(1, '#d9ecfb');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const r = rng(9);
    for (let i = 0; i < 6; i++) { const x = i * 90 - 20, hh = 180 + r() * 120; c.fillStyle = ['#c98f6b', '#e8d6b8', '#9fb4a6', '#d7a9a0', '#b7c3d6', '#e3c58f'][i]; c.fillRect(x, h - hh, 92, hh); c.fillStyle = 'rgba(40,50,70,.55)'; for (let k = 0; k < 3; k++) for (let m = 0; m < 2; m++) c.fillRect(x + 14 + m * 38, h - hh + 24 + k * 54, 24, 34); }
    c.fillStyle = '#6aa05a'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(30 + i * 60, h - 70, 34 + r() * 14, 0, TAU); c.fill(); }
  });
  put(g, new THREE.PlaneGeometry(0.72, 0.62), new THREE.MeshBasicMaterial({ map: view, toneMapped: false, color: new THREE.Color(1.05, 1.05, 1.05) }), 0.62, 0.62, WALL + 0.004, { cast: false });
  for (const [w, h, x, y] of [[0.8, 0.04, 0.62, 0.95], [0.8, 0.05, 0.62, 0.29], [0.04, 0.68, 0.24, 0.62], [0.04, 0.68, 1.0, 0.62], [0.025, 0.62, 0.62, 0.62], [0.72, 0.02, 0.62, 0.62]]) put(g, new THREE.BoxGeometry(w, h, 0.03), std('#fafafa', { roughness: 0.4 }), x, y, WALL + 0.01);

  // Shelves on the left of the wall: cups, jars of beans, a plant.
  for (const y of [0.42, 0.72]) put(g, rbox(0.9, 0.025, 0.16, 0.005), wood('#7a5134', { repeat: [2, 1], seed: 4 }), -0.55, y, WALL + 0.08);
  const r = rng(3);
  for (let i = 0; i < 6; i++) {
    const cup = new THREE.Group(); cup.position.set(-0.92 + i * 0.13, 0.4325, WALL + 0.08);
    put(cup, turned([[0, 0], [0.028, 0], [0.034, 0.06], [0.032, 0.062], [0, 0.062]]), phys(['#f4f1ea', '#2f6f73', '#f4f1ea', '#d9744a', '#f4f1ea', '#2f4b7c'][i], { roughness: 0.25, clearcoat: 0.6 }));
    put(cup, new THREE.TorusGeometry(0.014, 0.004, 8, 16), phys('#f4f1ea', { roughness: 0.25 }), 0.036, 0.032, 0, { ry: 0 });
    g.add(cup);
  }
  for (let i = 0; i < 4; i++) {
    const jar = new THREE.Group(); jar.position.set(-0.9 + i * 0.16, 0.7325, WALL + 0.08); g.add(jar);
    put(jar, new THREE.CylinderGeometry(0.04, 0.04, 0.12, 24), phys('#ffffff', { transmission: 0.0, transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 0.06, 0, { cast: false });
    put(jar, new THREE.CylinderGeometry(0.037, 0.037, 0.08 + r() * 0.02, 24), std(['#4a2c1a', '#5e3a22', '#3b2416', '#6b4a2c'][i], { roughness: 0.9 }), 0, 0.045, 0);
    put(jar, new THREE.CylinderGeometry(0.042, 0.042, 0.015, 24), metal('#b08d57', 0.35), 0, 0.125, 0);
  }
  const fern = new THREE.Group(); fern.position.set(-0.2, 0.7325, WALL + 0.08); g.add(fern);
  put(fern, new THREE.CylinderGeometry(0.05, 0.04, 0.09, 20), std('#e9e4da', { roughness: 0.5 }), 0, 0.045, 0);
  for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; put(fern, new THREE.SphereGeometry(0.05, 10, 8).scale(0.35, 1.7, 0.12), std(k % 2 ? '#3f8f4f' : '#4fa35d', { roughness: 0.7 }), Math.cos(a) * 0.035, 0.15, Math.sin(a) * 0.035, { ry: -a, rz: Math.cos(a) * 0.7, rx: Math.sin(a) * 0.7 }); }
  // A chalk menu board.
  const menu = ctex(512, 640, (c, w, h) => {
    c.fillStyle = '#20262a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#f2efe6'; c.textAlign = 'center'; c.font = `800 64px ${FONT}`; c.fillText('MENU', w / 2, 90);
    c.font = `600 40px ${FONT}`; c.textAlign = 'left';
    [['Espresso', '£2.40'], ['Flat white', '£3.20'], ['Latte', '£3.40'], ['Tea', '£2.20'], ['Croissant', '£2.60']].forEach(([a, b], i) => { c.fillText(a, 46, 180 + i * 86); c.textAlign = 'right'; c.fillText(b, w - 46, 180 + i * 86); c.textAlign = 'left'; });
    c.strokeStyle = 'rgba(242,239,230,.5)'; c.lineWidth = 3; c.strokeRect(18, 18, w - 36, h - 36);
  });
  put(g, new THREE.PlaneGeometry(0.36, 0.45), std('#ffffff', { map: menu, roughness: 0.95 }), -0.15, 1.18, WALL + 0.015, { cast: false });
  put(g, new THREE.BoxGeometry(0.38, 0.47, 0.015), wood('#5a3a24', { seed: 2 }), -0.15, 1.18, WALL + 0.005);

  // The espresso machine at the back left of the bar: brushed steel, two group heads, cups warming on top.
  const em = new THREE.Group(); em.position.set(-0.52, 0, WALL + 0.24); g.add(em);
  put(em, rbox(0.5, 0.36, 0.3, 0.02), metal('#c9ccd0', 0.22), 0, 0.18, 0);
  put(em, rbox(0.46, 0.08, 0.02, 0.006), std('#8c1d22', { roughness: 0.35, metalness: 0.3 }), 0, 0.29, 0.152);
  for (const x of [-0.12, 0.12]) {
    put(em, new THREE.CylinderGeometry(0.035, 0.03, 0.05, 24), metal('#e3e5e8', 0.15), x, 0.2, 0.17);
    put(em, rbox(0.03, 0.015, 0.11, 0.005), std('#1b1b1b', { roughness: 0.6 }), x, 0.17, 0.23);
    put(em, turned([[0, 0], [0.024, 0], [0.028, 0.05], [0, 0.05]]), phys('#f4f1ea', { roughness: 0.2, clearcoat: 0.7 }), x, 0.03, 0.2);
  }
  put(em, rbox(0.46, 0.02, 0.14, 0.005), metal('#9ea3a8', 0.3), 0, 0.01, 0.22);
  put(em, new THREE.CylinderGeometry(0.006, 0.006, 0.16, 10), metal('#e3e5e8', 0.15), 0.21, 0.13, 0.17, { rz: 0.3 });
  for (let i = 0; i < 4; i++) put(em, turned([[0, 0], [0.024, 0], [0.028, 0.05], [0, 0.05]]), phys('#f4f1ea', { roughness: 0.2 }), -0.15 + i * 0.1, 0.36, -0.04);
  for (const x of [-0.08, 0.08]) put(em, new THREE.CylinderGeometry(0.018, 0.018, 0.006, 20).rotateX(Math.PI / 2), std('#f6f6f6', { roughness: 0.2 }), x, 0.27, 0.161);

  // A glass cake dome with pastries, back right; a sugar jar; a napkin holder.
  const cake = new THREE.Group(); cake.position.set(0.38, 0, WALL + 0.2); g.add(cake);
  put(cake, new THREE.CylinderGeometry(0.13, 0.13, 0.012, 32), phys('#fbfbfb', { roughness: 0.2, clearcoat: 0.5 }), 0, 0.06, 0);
  put(cake, new THREE.CylinderGeometry(0.02, 0.05, 0.06, 20), phys('#fbfbfb', { roughness: 0.2 }), 0, 0.03, 0);
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; put(cake, new THREE.TorusGeometry(0.026, 0.013, 10, 20, Math.PI * 1.2).rotateX(Math.PI / 2), std('#d39143', { roughness: 0.55 }), Math.cos(a) * 0.07, 0.075, Math.sin(a) * 0.07, { ry: a }); }
  put(cake, new THREE.SphereGeometry(0.14, 32, 16, 0, TAU, 0, Math.PI / 2), phys('#ffffff', { transparent: true, opacity: 0.18, roughness: 0.02, clearcoat: 1 }), 0, 0.066, 0, { cast: false });
  put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.09, 20), phys('#ffffff', { transparent: true, opacity: 0.4, roughness: 0.05 }), -0.25, 0.045, -0.5, { cast: false });
  put(g, new THREE.CylinderGeometry(0.032, 0.032, 0.06, 20), std('#f4efe2', { roughness: 0.8 }), -0.25, 0.03, -0.5);
  put(g, new THREE.CylinderGeometry(0.037, 0.037, 0.012, 20), metal('#c9ccd0', 0.25), -0.25, 0.096, -0.5);

  // Two pendant lamps over the bar: dark green shades, warm bulbs (matte, so the bloom leaves them alone).
  for (const x of [-0.32, 0.42]) {
    put(g, new THREE.CylinderGeometry(0.003, 0.003, 0.9, 6), std('#111111'), x, 1.2, -0.3, { cast: false });
    put(g, turned([[0.005, 0.12], [0.03, 0.11], [0.05, 0.06], [0.11, 0.0], [0.108, -0.004], [0.048, 0.055], [0.028, 0.104], [0.004, 0.114]], 40), std('#1f4a3d', { roughness: 0.45, metalness: 0.4, side: THREE.DoubleSide }), x, 0.62, -0.3, { cast: false });
    put(g, new THREE.SphereGeometry(0.035, 20, 12), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd7a0', emissiveIntensity: 2.0 }), x, 0.64, -0.3, { cast: false });
    const bulb = new THREE.PointLight('#ffcf94', 0.5, 1.4, 1.6); bulb.position.set(x, 0.6, -0.3); g.add(bulb);
  }
  return g;
}

/* ------------------------------------------------------------------ the terminal --- */

/** The card terminal, lying on the bar with its screen at the back (-z) and keys at the front. Origin at its base. */
export function buildTerminal() {
  const g = new THREE.Group();
  const shell = phys('#23262d', { roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 });
  put(g, rbox(0.08, 0.026, 0.172, 0.01), shell, 0, 0.013, 0);
  // The raised screen end, tilted towards the customer.
  const head = new THREE.Group(); head.position.set(0, 0.026, -0.045); head.rotation.x = -0.12; g.add(head);
  put(head, rbox(0.08, 0.012, 0.085, 0.008), shell, 0, 0.0, 0);
  const screen = liveTexture(480, 600, drawScreen);
  screen.set({ s: 'pay' });
  put(head, new THREE.PlaneGeometry(0.062, 0.0775).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: screen.texture, emissive: '#ffffff', emissiveMap: screen.texture, emissiveIntensity: 0.9, roughness: 0.15 }), 0, 0.0062, 0.002, { cast: false });
  // Four status lights in a row above the screen, lit one by one as the card is read.
  const leds = [0, 1, 2, 3].map((k) => put(head, new THREE.CylinderGeometry(0.0022, 0.0022, 0.001, 16), new THREE.MeshStandardMaterial({ color: '#0c2b14', emissive: '#3bff78', emissiveIntensity: 0, roughness: 0.3 }), -0.012 + k * 0.008, 0.0062, -0.0395, { cast: false }));
  // The paper slot at the back.
  put(g, new THREE.BoxGeometry(0.056, 0.002, 0.004), std('#050505'), 0, 0.034, -0.088, { cast: false });
  // The keypad: twelve keys, a row of red/yellow/green, numbers printed on top.
  const keyM = rubber('#3a3e47');
  const KX = [-0.021, 0, 0.021], KZ = [0.012, 0.03, 0.048, 0.066];
  KZ.forEach((z) => KX.forEach((x) => put(g, rbox(0.017, 0.004, 0.012, 0.0025), keyM, x, 0.0275, z)));
  ['#d83a3a', '#e8c53a', '#3fae5a'].forEach((c, k) => put(g, rbox(0.017, 0.004, 0.011, 0.0025), plastic(c, 0.4), KX[k], 0.0275, 0.0815));
  const keyTex = ctex(256, 384, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.fillStyle = '#f2f2f2'; c.font = `700 40px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    // The plane spans x -0.04..0.04 and z -0.03..0.09, its top edge at the back.
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].forEach((d, i) => c.fillText(d, ((KX[i % 3] + 0.04) / 0.08) * w, ((KZ[Math.floor(i / 3)] + 0.03) / 0.12) * h));
  });
  const keyLabels = put(g, new THREE.PlaneGeometry(0.08, 0.12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: keyTex, transparent: true, depthWrite: false }), 0, 0.0298, 0.03, { cast: false, receive: false });
  keyLabels.renderOrder = 2;

  /** state: 'pay' | 'read' (p 0..1) | 'wait' | 'ok' | 'no'; leds: how many lights are on (0..4). */
  g.show = (state, { p = 0, leds: n = 0 } = {}) => {
    screen.set({ s: state, p: Math.round(p * 20) / 20 });
    leds.forEach((l, k) => { l.material.emissiveIntensity = k < n ? 3.2 : 0; });
  };
  /** Where a card or phone held over the screen is, in the terminal's space. */
  g.over = new THREE.Vector3(0, 0.045, -0.045);
  return g;
}

function drawScreen(g, w, h, { s, p = 0 }) {
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, s === 'ok' ? '#0f5132' : s === 'no' ? '#6b1414' : '#10183a'); bg.addColorStop(1, s === 'ok' ? '#0b3a24' : s === 'no' ? '#4a0d0d' : '#070b1f');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff';
  // The screen is read from the customer's side (the front, +z): its top is at the back.
  g.font = `600 34px ${FONT}`; g.globalAlpha = 0.75; g.fillText('Café', w / 2, 60); g.globalAlpha = 1;
  if (s === 'ok' || s === 'no') {
    g.fillStyle = s === 'ok' ? '#3ddc84' : '#ff5a5a'; g.beginPath(); g.arc(w / 2, h * 0.43, 110, 0, TAU); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = 26; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
    if (s === 'ok') { g.moveTo(w / 2 - 52, h * 0.43 + 4); g.lineTo(w / 2 - 12, h * 0.43 + 44); g.lineTo(w / 2 + 58, h * 0.43 - 40); }
    else { g.moveTo(w / 2 - 44, h * 0.43 - 44); g.lineTo(w / 2 + 44, h * 0.43 + 44); g.moveTo(w / 2 + 44, h * 0.43 - 44); g.lineTo(w / 2 - 44, h * 0.43 + 44); }
    g.stroke();
    g.fillStyle = '#ffffff'; g.font = `800 64px ${FONT}`; g.fillText(s === 'ok' ? 'Approved' : 'Declined', w / 2, h * 0.75);
    return;
  }
  g.font = `800 112px ${FONT}`; g.fillText('£3.20', w / 2, 175);
  if (s === 'pay') {
    // A card above a tray, with an arrow: tap here. Not the contactless mark.
    g.strokeStyle = '#7ee0ff'; g.lineWidth = 9; roundRect(g, w / 2 - 80, 300, 160, 100, 14); g.stroke();
    g.fillStyle = '#7ee0ff'; g.fillRect(w / 2 - 50, 330, 34, 26);
    g.beginPath(); g.moveTo(w / 2, 418); g.lineTo(w / 2, 452); g.stroke(); g.beginPath(); g.moveTo(w / 2 - 18, 438); g.lineTo(w / 2, 458); g.lineTo(w / 2 + 18, 438); g.stroke();
    g.fillStyle = '#ffffff'; g.font = `700 52px ${FONT}`; g.fillText('Tap here', w / 2, 530);
  } else {
    g.font = `700 50px ${FONT}`; g.fillText(s === 'read' ? 'Reading…' : 'Checking…', w / 2, 330);
    g.fillStyle = 'rgba(255,255,255,.18)'; roundRect(g, 70, 410, w - 140, 26, 13); g.fill();
    g.fillStyle = '#7ee0ff'; roundRect(g, 70, 410, Math.max(26, (w - 140) * (s === 'read' ? p : 0.5 + 0.5 * p)), 26, 13); g.fill();
  }
}

/* ------------------------------------------------------------------ the card --- */

/** A plain debit card, 85.6 x 54 mm, lying flat (face up, +y), with its insides for the see-through shots. */
export function buildCard() {
  const g = new THREE.Group();
  const W = 0.0856, D = 0.054, T = 0.0008;
  const faceTex = ctex(856, 540, (c, w, h) => {
    roundRect(c, 0, 0, w, h, 34); c.save(); c.clip();
    const bg = c.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#173d6b'); bg.addColorStop(0.55, '#145a74'); bg.addColorStop(1, '#0f7a72');
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = 'rgba(255,255,255,.07)'; c.lineWidth = 3;
    for (let k = 0; k < 14; k++) { c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, h * 0.25 + k * 26 + Math.sin(x / 90 + k * 0.6) * 22); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.9)'; c.font = `700 40px ${FONT}`; c.textAlign = 'right'; c.fillText('DEBIT', w - 52, 80);
    c.textAlign = 'left'; c.font = `600 50px "Courier New", monospace`; c.fillText('••••  ••••  ••••  1234', 60, 355);
    c.font = `600 30px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.7)'; c.fillText('VALID THRU 08/29', 60, 478);
    c.restore();
  });
  const faceM = new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, transparent: true, opacity: 1 });
  const bodyM = new THREE.MeshPhysicalMaterial({ color: '#145066', roughness: 0.4, transparent: true, opacity: 1 });
  const body = put(g, rbox(W, T, D, 0.0028), bodyM, 0, 0, 0);
  const face = put(g, new THREE.PlaneGeometry(W - 0.0004, D - 0.0004).rotateX(-Math.PI / 2), faceM, 0, T / 2 + 0.00005, 0, { cast: false });
  // The chip: gold contacts on the face, left of centre.
  const chipTex = ctex(128, 96, (c, w, h) => {
    const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f3d27a'); gr.addColorStop(0.5, '#d8a943'); gr.addColorStop(1, '#f0cd6e');
    c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = '#8a6a22'; c.lineWidth = 3;
    c.strokeRect(4, 4, w - 8, h - 8); c.beginPath(); c.moveTo(w / 2, 4); c.lineTo(w / 2, h - 4); c.moveTo(4, h / 2); c.lineTo(w / 2 - 14, h / 2); c.moveTo(w / 2 + 14, h / 2); c.lineTo(w - 4, h / 2); c.moveTo(4, h * 0.25); c.lineTo(w / 2 - 14, h * 0.25); c.moveTo(w / 2 + 14, h * 0.75); c.lineTo(w - 4, h * 0.75); c.stroke();
  });
  const chipM = new THREE.MeshPhysicalMaterial({ map: chipTex, metalness: 0.85, roughness: 0.25, transparent: true });
  const CHIP = new THREE.Vector3(-0.026, 0, -0.004);
  const chip = put(g, rbox(0.0118, 0.0003, 0.0092, 0.0015), chipM, CHIP.x, T / 2 + 0.0002, CHIP.z, { cast: false });
  // Inside: the coil antenna (three loops round the edge) and the chip's die, wired to it.
  const inside = new THREE.Group(); g.add(inside);
  const coilM = new THREE.MeshStandardMaterial({ color: '#c8742f', metalness: 0.9, roughness: 0.3, emissive: '#ffb347', emissiveIntensity: 0 });
  for (let k = 0; k < 3; k++) {
    const m = 0.004 + k * 0.0018, x0 = -W / 2 + m, x1 = W / 2 - m, z0 = -D / 2 + m, z1 = D / 2 - m;
    const path = new THREE.CurvePath();
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]];
    for (let i = 0; i < 4; i++) path.add(new THREE.LineCurve3(new THREE.Vector3(pts[i][0], 0, pts[i][1]), new THREE.Vector3(pts[i + 1][0], 0, pts[i + 1][1])));
    put(inside, new THREE.TubeGeometry(path, 64, 0.00042, 6, false), coilM, 0, 0, 0, { cast: false });
  }
  for (const dz of [-0.003, 0.003]) put(inside, new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(-W / 2 + 0.004, 0, CHIP.z + dz), new THREE.Vector3(CHIP.x - 0.003, 0, CHIP.z + dz)), 4, 0.00035, 6, false), coilM, 0, 0, 0, { cast: false });
  const dieM = new THREE.MeshStandardMaterial({ color: '#111622', roughness: 0.3, emissive: '#7ee0ff', emissiveIntensity: 0 });
  put(inside, new THREE.BoxGeometry(0.006, 0.0006, 0.006), dieM, CHIP.x, 0, CHIP.z, { cast: false });
  inside.visible = false;

  /** x: 0 a normal card, 1 see-through (face faded, insides shown); energy 0..1 lights the coil; awake lights the chip. */
  g.xray = (x, { energy = 0, awake = 0 } = {}) => {
    inside.visible = x > 0.01;
    faceM.opacity = 1 - 0.82 * x; bodyM.opacity = 1 - 0.85 * x; chipM.opacity = 1 - 0.6 * x;
    faceM.depthWrite = bodyM.depthWrite = x < 0.5;
    coilM.emissiveIntensity = energy * 2.6;
    dieM.emissiveIntensity = awake * 3.4;
  };
  g.chipAt = CHIP.clone().setY(T);
  g.size = [W, D];
  return g;
}

/* ------------------------------------------------------------------ the phone --- */

/** A plain phone, screen up (+y), 72 x 148 mm; screens: 'wallet' (p 0 card number, 1 stand-in number) or 'bank'. */
export function buildPhone() {
  const g = new THREE.Group();
  put(g, rbox(0.0725, 0.0082, 0.148, 0.009), metal('#3b4048', 0.35), 0, 0, 0);
  put(g, rbox(0.071, 0.0012, 0.1465, 0.0085), phys('#050608', { roughness: 0.08, clearcoat: 1 }), 0, 0.0038, 0, { cast: false });
  const screen = liveTexture(540, 1120, drawPhone);
  screen.set({ s: 'wallet', p: 0 });
  const glow = new THREE.MeshStandardMaterial({ map: screen.texture, emissive: '#ffffff', emissiveMap: screen.texture, emissiveIntensity: 0.85, roughness: 0.1 });
  put(g, new THREE.PlaneGeometry(0.0675, 0.1405).rotateX(-Math.PI / 2), glow, 0, 0.0045, 0, { cast: false });
  // The bright banking app needs far less glow than the dark wallet, or it burns out white.
  g.show = (s, p = 0) => { screen.set({ s, p: Math.round(p * 24) / 24 }); glow.emissiveIntensity = s === 'bank' ? 0.12 : 0.85; glow.color.set(s === 'bank' ? '#d8dbe2' : '#ffffff'); };
  return g;
}

function drawPhone(g, w, h, { s, p }) {
  // The screen's top is at -z (away from the customer).
  if (s === 'wallet') {
    g.fillStyle = '#0b0d14'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1c1f2b'; g.beginPath(); g.arc(w / 2, 34, 13, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `700 40px ${FONT}`; g.fillText('Hold near reader', w / 2, 150);
    // The card, as it shows in the wallet.
    g.save(); roundRect(g, 50, 220, w - 100, (w - 100) * 0.63, 26); g.clip();
    const bg = g.createLinearGradient(50, 220, w - 50, 520); bg.addColorStop(0, '#173d6b'); bg.addColorStop(0.55, '#145a74'); bg.addColorStop(1, '#0f7a72');
    g.fillStyle = bg; g.fillRect(50, 220, w - 100, 300);
    g.fillStyle = '#e2bb5a'; roundRect(g, 90, 300, 66, 50, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.9)'; g.font = `700 26px ${FONT}`; g.textAlign = 'right'; g.fillText('DEBIT', w - 80, 268);
    g.restore();
    // What is sent: the card number, then the stand-in number made for this phone.
    const flip = Math.abs(Math.cos(p * Math.PI));
    const which = p < 0.5;
    g.textAlign = 'center';
    g.fillStyle = which ? 'rgba(255,255,255,.6)' : '#7ee0ff'; g.font = `700 34px ${FONT}`;
    g.fillText(which ? 'Card number' : 'Sends a phone-only number', w / 2, 640);
    g.save(); g.translate(w / 2, 720); g.scale(1, Math.max(0.05, flip));
    g.fillStyle = '#ffffff'; g.font = `700 50px "Courier New", monospace`;
    g.fillText(which ? '•••• 1234' : '•••• 8841', 0, 0);
    g.restore();
    if (!which) { g.strokeStyle = '#7ee0ff'; g.lineWidth = 5; roundRect(g, 70, 670, w - 140, 100, 22); g.stroke(); }
    return;
  }
  // 'bank': a made-up banking app's list of payments, the newest pending.
  g.fillStyle = '#f4f6fb'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, 300);
  g.fillStyle = '#1c1f2b'; g.beginPath(); g.arc(w / 2, 34, 13, 0, TAU); g.fill();
  g.fillStyle = '#0b1028'; g.textAlign = 'left'; g.font = `800 46px ${FONT}`; g.fillText('My account', 40, 130);
  g.fillStyle = '#6b7280'; g.font = `600 30px ${FONT}`; g.fillText('Recent activity', 40, 240);
  const row = (y, name, amount, pending, icon) => {
    g.fillStyle = '#ffffff'; roundRect(g, 24, y, w - 48, 150, 24); g.fill();
    g.fillStyle = pending ? '#fff1d6' : '#e8ecf6'; g.beginPath(); g.arc(98, y + 75, 42, 0, TAU); g.fill();
    g.font = `40px ${FONT}, "Noto Color Emoji"`; g.textAlign = 'center'; g.fillStyle = '#0b1028'; g.fillText(icon, 98, y + 89);
    g.textAlign = 'left'; g.font = `700 36px ${FONT}`; g.fillStyle = '#0b1028'; g.fillText(name, 160, y + 66);
    g.textAlign = 'right'; g.fillText(amount, w - 50, y + 66);
    if (pending) { g.fillStyle = '#f59e0b'; roundRect(g, w - 210, y + 88, 160, 44, 22); g.fill(); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `800 26px ${FONT}`; g.fillText('PENDING', w - 130, y + 119); }
    else { g.fillStyle = '#6b7280'; g.textAlign = 'left'; g.font = `600 26px ${FONT}`; g.fillText('Yesterday', 160, y + 112); }
  };
  row(290, 'Café', '−£3.20', true, '☕');
  row(460, 'Bakery', '−£2.10', false, '🥐');
  row(630, 'Bookshop', '−£8.99', false, '📚');
}

/* ------------------------------------------------------------------ the coffee --- */

export function buildCup() {
  const g = new THREE.Group();
  put(g, turned([[0, 0], [0.028, 0], [0.04, 0.115], [0, 0.115]], 40), phys('#fbfaf6', { roughness: 0.55 }), 0, 0, 0);
  put(g, turned([[0.0335, 0.035], [0.0375, 0.085], [0.0385, 0.085], [0.0345, 0.035]], 40), std('#b98a5a', { roughness: 0.9, side: THREE.DoubleSide }), 0, 0, 0);
  put(g, turned([[0, 0.114], [0.042, 0.114], [0.043, 0.122], [0.035, 0.126], [0.03, 0.132], [0, 0.133]], 40), phys('#ffffff', { roughness: 0.3, clearcoat: 0.3 }), 0, 0, 0);
  put(g, new THREE.BoxGeometry(0.012, 0.002, 0.004), std('#1a1a1a'), 0.014, 0.1335, 0, { cast: false });
  return g;
}

/* ------------------------------------------------------------------ the town of banks --- */

const SIGN = { font: '800 120px Montserrat, "Arial Rounded MT Bold", sans-serif', colour: '#0b1028' };
/** A sign on a white board, w wide, standing in front of a building. */
function sign(parent, text, w, y, z) {
  const board = put(parent, rbox(w, w * 0.24, 0.003, 0.002), std('#ffffff', { roughness: 0.4 }), 0, y, z);
  const d = decal(text, w * 0.9, w * 0.2, SIGN);
  d.position.set(0, y, z + 0.0018);
  parent.add(d);
  return board;
}

/** The shop's bank: a small glass tower. */
function shopBank() {
  const g = new THREE.Group();
  const glassM = phys('#5d8fc9', { roughness: 0.08, metalness: 0.3, clearcoat: 1 });
  put(g, rbox(0.06, 0.012, 0.06, 0.003), std('#d9dde3', { roughness: 0.5 }), 0, 0.006, 0);
  put(g, rbox(0.05, 0.12, 0.05, 0.003), glassM, 0, 0.072, 0);
  for (let k = 0; k < 7; k++) put(g, new THREE.BoxGeometry(0.0515, 0.0018, 0.0515), std('#e8edf2', { roughness: 0.4 }), 0, 0.025 + k * 0.017, 0, { cast: false });
  for (const x of [-0.0255, 0.0255]) for (const z of [-0.0255, 0.0255]) put(g, new THREE.BoxGeometry(0.003, 0.12, 0.003), std('#e8edf2'), x, 0.072, z);
  sign(g, "SHOP'S BANK", 0.058, 0.03, 0.0275);
  return g;
}
/** The card network: a round hub with a globe of links on top. */
function network() {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.036, 0.04, 0.05, 40), phys('#e9ecf4', { roughness: 0.35, clearcoat: 0.4 }), 0, 0.025, 0);
  put(g, new THREE.CylinderGeometry(0.037, 0.037, 0.01, 40), phys('#545aeb', { roughness: 0.35 }), 0, 0.047, 0);
  const globe = new THREE.Group(); globe.position.y = 0.085; g.add(globe);
  put(globe, new THREE.SphereGeometry(0.03, 32, 16), phys('#9fd7f0', { roughness: 0.15, transparent: true, opacity: 0.45, clearcoat: 1 }), 0, 0, 0, { cast: false });
  const ringM = std('#09b7dc', { roughness: 0.3, metalness: 0.4 });
  for (let k = 0; k < 3; k++) put(globe, new THREE.TorusGeometry(0.0305, 0.0012, 8, 48), ringM, 0, 0, 0, { rx: Math.PI / 2, ry: (k / 3) * Math.PI, cast: false });
  put(globe, new THREE.TorusGeometry(0.0305, 0.0012, 8, 48), ringM, 0, 0, 0, { rx: Math.PI / 2 + Math.PI / 2, cast: false });
  put(g, new THREE.CylinderGeometry(0.004, 0.006, 0.012, 12), std('#9aa1ad', { metalness: 0.6, roughness: 0.3 }), 0, 0.058, 0);
  sign(g, 'CARD NETWORK', 0.066, 0.02, 0.041);
  g.globe = globe;
  return g;
}
/** Your bank: stone steps, columns and a pediment. */
function yourBank() {
  const g = new THREE.Group();
  const stone = phys('#efe6d6', { roughness: 0.6 });
  put(g, rbox(0.085, 0.006, 0.06, 0.002), stone, 0, 0.003, 0);
  put(g, rbox(0.08, 0.006, 0.055, 0.002), stone, 0, 0.009, 0);
  put(g, rbox(0.07, 0.06, 0.04, 0.002), phys('#e3d7c2', { roughness: 0.6 }), 0, 0.042, -0.004);
  for (let k = 0; k < 5; k++) put(g, new THREE.CylinderGeometry(0.0035, 0.004, 0.05, 16), stone, -0.028 + k * 0.014, 0.037, 0.02);
  put(g, rbox(0.078, 0.008, 0.05, 0.002), stone, 0, 0.066, 0);
  const ped = new THREE.Shape(); ped.moveTo(-0.039, 0); ped.lineTo(0.039, 0); ped.lineTo(0, 0.02); ped.closePath();
  put(g, new THREE.ExtrudeGeometry(ped, { depth: 0.046, bevelEnabled: false }), stone, 0, 0.07, -0.023);
  put(g, rbox(0.014, 0.024, 0.002, 0.001), std('#5a3a24'), 0, 0.024, 0.0165);
  sign(g, 'YOUR BANK', 0.06, 0.0855, 0.026);
  return g;
}

/**
 * The town that pops up behind the terminal: shop's bank, card network, your bank, joined by a glowing road the
 * payment races along, and three coins that wait under a hold dome before they move. Returns its parts.
 */
export function buildTown() {
  const g = new THREE.Group();
  const SPOTS = { shop: [-0.105, -0.2], net: [0.1, -0.36], bank: [-0.075, -0.53] };
  const shop = shopBank(), net = network(), bank = yourBank();
  shop.position.set(SPOTS.shop[0], 0, SPOTS.shop[1]); shop.rotation.y = 0.35;
  net.position.set(SPOTS.net[0], 0, SPOTS.net[1]);
  bank.position.set(SPOTS.bank[0], 0, SPOTS.bank[1]); bank.rotation.y = 0.2;
  g.add(shop, net, bank);
  // The road: from the terminal's back, past each building's door, to your bank.
  const P = (x, z) => new THREE.Vector3(x, 0.0016, z);
  const curve = new THREE.CatmullRomCurve3([P(0, -0.09), P(-0.05, -0.15), P(SPOTS.shop[0] + 0.03, SPOTS.shop[1] + 0.05), P(0.0, -0.27), P(SPOTS.net[0] - 0.02, SPOTS.net[1] + 0.06), P(0.04, -0.46), P(SPOTS.bank[0] + 0.02, SPOTS.bank[1] + 0.05)], false, 'catmullrom', 0.4);
  const roadGeo = new THREE.TubeGeometry(curve, 240, 0.0035, 8, false).scale(1, 0.25, 1);
  const roadM = new THREE.MeshStandardMaterial({ color: '#0a2a44', emissive: '#09b7dc', emissiveIntensity: 1.6, roughness: 0.4 });
  const road = put(g, roadGeo, roadM, 0, 0, 0, { cast: false });
  const roadIndex = roadGeo.index.count;
  // The payment: a bright capsule with a short tail of beads; and the answer coming back, green.
  const packetM = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#7ee0ff', emissiveIntensity: 4.5 });
  const packet = put(g, new THREE.CapsuleGeometry(0.0055, 0.008, 6, 12).rotateX(Math.PI / 2), packetM, 0, 0.01, 0, { cast: false });
  const tail = [0, 1, 2, 3].map((k) => put(g, new THREE.SphereGeometry(0.0035 - k * 0.0006, 10, 8), packetM, 0, 0.01, 0, { cast: false }));
  // The coins beside your bank, and the hold dome with its padlock.
  const coins = new THREE.Group(); g.add(coins);
  const COIN = new THREE.Vector3(SPOTS.bank[0] + 0.07, 0, SPOTS.bank[1] + 0.035);
  const gold = metal('#e0b44c', 0.28);
  const coinList = [0, 1, 2].map((k) => put(coins, new THREE.CylinderGeometry(0.011, 0.011, 0.0035, 32), gold, 0, 0.002 + k * 0.0037, 0));
  coins.position.copy(COIN);
  const dome = new THREE.Group(); dome.position.copy(COIN); g.add(dome);
  put(dome, new THREE.SphereGeometry(0.022, 32, 16, 0, TAU, 0, Math.PI / 2), phys('#9fd7f0', { transparent: true, opacity: 0.32, roughness: 0.05, clearcoat: 1 }), 0, 0, 0, { cast: false });
  put(dome, new THREE.TorusGeometry(0.022, 0.0012, 8, 48).rotateX(Math.PI / 2), std('#f59e0b', { roughness: 0.4 }), 0, 0.0006, 0, { cast: false });
  const lock = new THREE.Group(); lock.position.set(0, 0.03, 0); dome.add(lock);
  put(lock, rbox(0.012, 0.01, 0.005, 0.0015), metal('#f0b429', 0.3), 0, 0, 0);
  put(lock, new THREE.TorusGeometry(0.0038, 0.0011, 8, 20, Math.PI), metal('#c9ccd0', 0.2), 0, 0.005, 0);

  const pop = (o, p) => { o.visible = p > 0.001; o.scale.set(1, Math.max(0.001, p), 1); };
  return {
    group: g, shop, net, bank, curve, coins, coinList, dome, COIN,
    /** Each building's rise, 0..1 (eased with overshoot by the caller). */
    rise(ps, pn, pb) { pop(shop, ps); pop(net, pn); pop(bank, pb); },
    /** How much of the road is lit, 0..1. */
    road(p) { road.visible = p > 0.002; roadGeo.setDrawRange(0, Math.floor((roadIndex / 6) * p) * 6); },
    /** The payment at u (0 the terminal .. 1 your bank) along the road; back: green, heading home. */
    packet(u, { show = true, back = false } = {}) {
      packet.visible = show;
      tail.forEach((b) => { b.visible = show; });
      if (!show) return;
      packetM.emissive.set(back ? '#5dff9a' : '#7ee0ff');
      const at = (v) => curve.getPointAt(clamp(v));
      const p = at(u), q = at(u + (back ? -0.01 : 0.01));
      packet.position.set(p.x, 0.008, p.z);
      packet.lookAt(q.x, 0.008, q.z);
      tail.forEach((b, k) => { const s = at(u + (back ? 1 : -1) * (k + 1) * 0.022); b.position.set(s.x, 0.008, s.z); });
    },
    spin(t) { net.globe.rotation.y = t * 0.8; },
    /** The hold: 0 none, 1 dome and lock down over the coins. */
    hold(p) { dome.visible = p > 0.001; dome.scale.setScalar(Math.max(0.001, p)); },
  };
}

/** The one-time code: a small bright tag carrying `text`; red, it is the copy that will not work. */
export function buildCode(text, colour = '#7ee0ff') {
  const g = new THREE.Group();
  const t = ctex(512, 160, (c, w, h) => {
    c.fillStyle = '#071a2c'; roundRect(c, 4, 4, w - 8, h - 8, 36); c.fill();
    c.strokeStyle = colour; c.lineWidth = 10; c.stroke();
    c.fillStyle = colour; c.font = `800 84px "Courier New", monospace`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 4);
  });
  const m = new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.3, transparent: true, side: THREE.DoubleSide });
  put(g, new THREE.PlaneGeometry(0.032, 0.01), m, 0, 0, 0, { cast: false });
  // Shards for when it breaks.
  const shards = new THREE.Group(); g.add(shards);
  const r = rng(text.length * 7);
  for (let k = 0; k < 10; k++) {
    const s = put(shards, new THREE.BoxGeometry(0.004 + r() * 0.004, 0.003 + r() * 0.003, 0.0006), new THREE.MeshStandardMaterial({ color: '#071a2c', emissive: colour, emissiveIntensity: 1.2 }), 0, 0, 0, { cast: false });
    s.userData.v = new THREE.Vector3((r() - 0.5) * 0.08, (r() - 0.2) * 0.06, (r() - 0.5) * 0.04);
    s.userData.spin = (r() - 0.5) * 20;
  }
  shards.visible = false;
  g.material = m;
  /** Breaks it apart over b 0..1. */
  g.shatter = (b) => {
    g.children[0].visible = b <= 0;
    shards.visible = b > 0;
    shards.children.forEach((s) => { s.position.copy(s.userData.v).multiplyScalar(b * 0.6); s.position.y -= b * b * 0.02; s.rotation.set(b * s.userData.spin, b * s.userData.spin * 0.7, 0); s.material.opacity = 1 - b; s.material.transparent = true; });
  };
  return g;
}

/** Rings of the reader's field: flat glowing hoops that rise from the screen and fade. */
export function buildField(n = 4) {
  const g = new THREE.Group();
  const rings = Array.from({ length: n }, () => {
    const m = new THREE.MeshBasicMaterial({ color: '#7ee0ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.02, 0.0225, 64).rotateX(-Math.PI / 2), m);
    g.add(ring);
    return ring;
  });
  /** on 0..1 how strong; t the clock. */
  g.update = (t, on) => {
    rings.forEach((ring, k) => {
      const f = ((t * 0.9 + k / n) % 1);
      ring.position.y = f * 0.03;
      ring.scale.setScalar(0.9 + f * 0.9);
      ring.material.opacity = on * 0.45 * Math.sin(f * Math.PI);
    });
  };
  return g;
}

export { smooth, prog };
