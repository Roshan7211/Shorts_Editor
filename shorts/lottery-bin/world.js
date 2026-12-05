/*
 * The places of the lottery story, each a detailed, bright, colourful set far from the others so a shot only sees its own:
 * the corner shop (x 0), the kitchen (x 40), the investigators' office (x 80), a south Wales terraced street climbing a
 * valley side (x 160), the cut-away living room for the tree (x 260) and the front lawn for the reindeer (x 330).
 * Metres. The front (+z) of every interior is open to the camera, which sits wide inside the room's volume.
 */
import * as THREE from 'three';
import { rng } from './common3d.js';
import { tex, noise } from './sky.js';
import {
  put, std, phys, box, rbox, cyl, sph, labelTex, FONT, TAU, brickMat, slateMat, floorMat, checkerMat, tilesMat, plasterMat, paperMat, carpetMat, pavingMat, asphaltMat, woodMat, glassMat, emissive, steel,
  stockRow, cardWall, curtain, plant, mug, books, frame, sunsetPic, abstractPic, walesPic, panelLight, clock,
} from './props.js';
import { buildHatch, buildSaloon, buildVan, buildBus } from './cars.js';

export { put, std };
export const SET = { shop: 0, home: 40, office: 80, street: 160, house: 260, lawn: 330 };

/* ------------------------------------------------------------------- the shop --- */

export function buildShop(parent) {
  const g = new THREE.Group(); g.position.x = SET.shop; parent.add(g);
  const wallUp = paperMat('#f7c331', '#fbd966', [8, 2]), wallLo = tilesMat('#ffffff', '#c9d3d0', [12, 2], 2), trimM = phys('#1f8f5f', 0.35, { clearcoat: 0.5 });
  const floor = box(g, 11, 0.1, 13, checkerMat('#d3202b', '#fff2d6', [22, 26]), 0, -0.05, 3.0); floor.castShadow = false;
  // Walls: back, left, right (long, so wide lenses always see them), a ceiling that casts no shadow.
  box(g, 11, 3.8, 0.15, wallUp, 0, 1.9, -3.1); box(g, 11, 1.15, 0.2, wallLo, 0, 0.575, -3.0);
  box(g, 0.15, 3.8, 13, wallUp, -5.5, 1.9, 3.0); box(g, 0.2, 1.15, 13, wallLo, -5.4, 0.575, 3.0);
  box(g, 0.15, 3.8, 13, wallUp, 5.5, 1.9, 3.0); box(g, 0.2, 1.15, 13, wallLo, 5.4, 0.575, 3.0);
  box(g, 11, 0.07, 0.24, trimM, 0, 1.17, -2.97); box(g, 0.24, 0.07, 13, trimM, -5.38, 1.17, 3.0); box(g, 0.24, 0.07, 13, trimM, 5.38, 1.17, 3.0);
  box(g, 11, 0.16, 0.22, trimM, 0, 0.08, -2.95); box(g, 11, 0.16, 0.2, std('#f4f0e6', 0.6), 0, 3.72, -3.0);
  const ceil = box(g, 11, 0.1, 13, std('#fbf6ea', 0.9), 0, 3.85, 3.0, false); ceil.receiveShadow = false;
  for (const [x, z] of [[-2.5, -1], [2.5, -1], [-2.5, 3.2], [2.5, 3.2], [0, 6.6], [-3.4, 6.6], [3.4, 6.6]]) panelLight(g, 1.6, 0.5, x, 3.8, z);
  // The shelving wall: white steel uprights, five shelves, rows of packaging, each row a different mix.
  const SH = new THREE.Group(); g.add(SH);
  for (const x of [-4.9, -2.6, -0.3, 2.0, 4.3]) box(SH, 0.06, 2.9, 0.4, steel('#e9edf0', 0.35), x, 1.65, -2.82);
  for (let row = 0; row < 5; row++) {
    const y = 0.62 + row * 0.5; box(SH, 9.4, 0.04, 0.46, steel('#f2f4f6', 0.3), -0.3, y, -2.82);
    stockRow(SH, -4.85, 4.2, y + 0.02, -2.84, 100 + row, { maxH: 0.42 });
    box(SH, 9.4, 0.05, 0.02, std(['#e63946', '#2b6fe0', '#f4a300', '#2a9d8f', '#8d3fc4'][row], 0.4), -0.3, y - 0.07, -2.58, false);
  }
  const signT = labelTex(1024, 192, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#26b57a'); gr.addColorStop(1, '#0f7a4f'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff6df'; c.lineWidth = 8; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = '#fff6df'; c.font = `900 120px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CORNER SHOP', w / 2, h / 2 + 6); });
  rbox(g, 4.4, 0.8, 0.1, new THREE.MeshStandardMaterial({ map: signT, roughness: 0.4 }), 0, 3.15, -2.98, 0.04);
  // Scratchcard wall behind the till, a big clock, price flags.
  box(g, 3.3, 1.8, 0.05, std('#1c2a4a', 0.5), 1.5, 2.1, -2.95); cardWall(g, 11, 6, 0.29, 0.29, 7, 1.5, 2.1, -2.91);
  clock(g, -3.6, 3.1, -2.98, 0.3);
  // Left wall: chiller with lit glass doors, bottles and cartons, an ice-cream sign.
  { const ch = new THREE.Group(); ch.position.set(-5.0, 0, 0.4); g.add(ch);
    box(ch, 0.75, 2.1, 3.6, steel('#e6eaee', 0.3), -0.05, 1.05, 0); box(ch, 0.8, 0.14, 3.62, trimM, -0.05, 2.17, 0);
    box(ch, 0.06, 1.85, 3.4, new THREE.MeshStandardMaterial({ color: '#eaf8ff', emissive: '#bfe6ff', emissiveIntensity: 0.55, transparent: true, opacity: 0.55, roughness: 0.05, depthWrite: false }), 0.33, 1.05, 0, false);
    for (let row = 0; row < 4; row++) { box(ch, 0.56, 0.03, 3.3, steel('#c9d0d6'), 0.0, 0.25 + row * 0.5, 0); for (let q = 0; q < 17; q++) { const c = new THREE.Color().setHSL((q * 0.11 + row * 0.2) % 1, 0.85, 0.5); cyl(ch, 0.055, 0.055, 0.26, phys(c, 0.18, { clearcoat: 1 }), 0.1, 0.42 + row * 0.5, -1.55 + q * 0.19, 12, false); } }
    const ice = labelTex(256, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#ff5d8f'); gr.addColorStop(1, '#ffb347'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = `900 70px ${FONT}`; c.textAlign = 'center'; c.fillText('ICE', w / 2, 110); c.fillText('CREAM', w / 2, 190); c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(w / 2, 320, 60, 0, TAU); c.fill(); c.fillStyle = '#c9783a'; c.beginPath(); c.moveTo(w / 2 - 50, 340); c.lineTo(w / 2 + 50, 340); c.lineTo(w / 2, 450); c.fill(); });
    box(g, 0.05, 1.3, 0.7, new THREE.MeshStandardMaterial({ map: ice, roughness: 0.4 }), -5.4, 3.0, 0.4); }
  // Right wall: the big lottery poster, a newspaper and magazine rack, a security mirror.
  { const poster = labelTex(512, 768, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a62d6'); gr.addColorStop(1, '#1a2c78'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = `900 150px ${FONT}`; c.textAlign = 'center'; c.fillText('LOTTO', w / 2, 190); c.fillStyle = '#fff'; c.font = `900 120px ${FONT}`; c.fillText('£12M', w / 2, 350); c.font = `800 56px ${FONT}`; c.fillText('JACKPOT', w / 2, 425); for (let i = 0; i < 6; i++) { c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(70 + i * 74, 570, 30, 0, TAU); c.fill(); c.fillStyle = '#1a2c78'; c.font = `900 34px ${FONT}`; c.fillText(String([8, 10, 26, 30, 35, 42][i]), 70 + i * 74, 582); } });
    rbox(g, 0.06, 2.1, 1.4, new THREE.MeshStandardMaterial({ map: poster, roughness: 0.4 }), 5.4, 2.2, 0.2, 0.02);
    const rk = new THREE.Group(); rk.position.set(5.0, 0, 3.0); g.add(rk); box(rk, 0.7, 1.5, 3.0, steel('#586169', 0.45), 0, 0.75, 0); cardWall(rk, 8, 4, 0.34, 0.3, 21, -0.37, 1.0, 0); for (const m of rk.children.slice(-32)) { m.rotation.y = Math.PI / 2; m.position.set(-0.38, 0.55 + Math.floor((rk.children.indexOf(m) - 1) % 4) * 0.34, -1.2 + Math.floor((rk.children.indexOf(m) - 1) / 4) * 0.34); }
    const mir = put(g, new THREE.SphereGeometry(0.45, 28, 14, 0, TAU, 0, Math.PI / 2), steel('#e8f0f8', 0.04), 5.1, 3.2, -2.2); mir.rotation.set(Math.PI / 2, 0, Math.PI / 2); mir.scale.set(0.5, 1, 1); }
  // The counter: wood front, white worktop, till, card reader, sweets display with jars, lottery stand.
  const counter = new THREE.Group(); counter.position.set(0, 0, -0.7); g.add(counter);
  box(counter, 4.4, 1.05, 0.85, woodMat('#a4571f', [3, 1]), 0, 0.525, 0); box(counter, 4.5, 0.06, 0.98, phys('#f4f1ea', 0.25, { clearcoat: 0.8 }), 0, 1.08, 0.02);
  for (let k = 0; k < 7; k++) rbox(counter, 0.5, 0.82, 0.02, woodMat('#8c4513', [0.5, 1]), -1.8 + k * 0.6, 0.5, 0.435, 0.01);
  box(counter, 4.4, 0.12, 0.88, steel('#d5dade', 0.3), 0, 0.06, 0.01);
  const term = new THREE.Group(); term.position.set(-0.55, 1.11, 0.0); counter.add(term);
  rbox(term, 0.56, 0.1, 0.42, std('#2a2d33', 0.4), 0, 0.05, 0, 0.03);
  const screenTilt = new THREE.Group(); screenTilt.position.set(0, 0.1, -0.1); screenTilt.rotation.x = -0.28; term.add(screenTilt);
  rbox(screenTilt, 0.62, 0.42, 0.05, std('#1f2227', 0.4), 0, 0.22, 0, 0.02);
  const sc = document.createElement('canvas'); sc.width = 512; sc.height = 340; const sg = sc.getContext('2d');
  const scTex = new THREE.CanvasTexture(sc); scTex.colorSpace = THREE.SRGBColorSpace; scTex.anisotropy = 8;
  const screen = put(screenTilt, new THREE.PlaneGeometry(0.56, 0.37), new THREE.MeshBasicMaterial({ map: scTex, toneMapped: false }), 0, 0.22, 0.03, false);
  let shown = '';
  const setScreen = (state, p = 0) => {
    const key = state + (state === 'check' ? Math.floor(p * 12) : '');
    if (key === shown) return; shown = key;
    if (state === 'lose') { sg.fillStyle = '#c4121f'; sg.fillRect(0, 0, 512, 340); sg.fillStyle = '#fff'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.font = `900 108px ${FONT}`; sg.fillText('NOT A', 256, 120); sg.fillText('WINNER', 256, 232); sg.font = `900 58px ${FONT}`; sg.fillText('✗', 256, 306); }
    else { sg.fillStyle = '#12306a'; sg.fillRect(0, 0, 512, 340); sg.fillStyle = '#9fd0ff'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.font = `900 76px ${FONT}`; sg.fillText('CHECKING', 256, 110); sg.fillStyle = '#0a1e44'; sg.fillRect(60, 200, 392, 36); sg.fillStyle = '#5fc1ff'; sg.fillRect(62, 202, 388 * p, 32); sg.fillStyle = '#9fd0ff'; sg.font = `800 40px ${FONT}`; sg.fillText('LOTTO TICKET', 256, 290); }
    scTex.needsUpdate = true;
  };
  setScreen('check', 0);
  box(term, 0.34, 0.03, 0.12, std('#0a0a0a', 0.3), 0.06, 0.115, 0.1);
  rbox(counter, 0.5, 0.2, 0.4, steel('#d5dade', 0.3), 1.1, 1.21, -0.1, 0.03);
  const r = rng(5);
  { const jar = new THREE.Group(); jar.position.set(1.7, 1.11, 0.1); counter.add(jar);
    for (let j = 0; j < 3; j++) { put(jar, new THREE.CylinderGeometry(0.15, 0.13, 0.36, 22), glassMat('#dff3fb', 0.3), j * 0.36 - 0.36, 0.18, 0, false); cyl(jar, 0.12, 0.12, 0.06, std(['#e63946', '#2b6fe0', '#f4a300'][j], 0.4), j * 0.36 - 0.36, 0.39, 0, 14, false); for (let k = 0; k < 30; k++) sph(jar, 0.028, std(new THREE.Color().setHSL(r(), 0.9, 0.55), 0.25), j * 0.36 - 0.36 + (r() - 0.5) * 0.16, 0.04 + r() * 0.26, (r() - 0.5) * 0.16, false); }
    for (let k = 0; k < 8; k++) rbox(counter, 0.16, 0.025, 0.07, std(new THREE.Color().setHSL(r(), 0.85, 0.5), 0.4), -1.9 + (k % 4) * 0.19, 1.13 + Math.floor(k / 4) * 0.026, 0.3, 0.008, false); }
  // The ticket.
  const ticket = new THREE.Group(); g.add(ticket);
  const tt = labelTex(256, 540, (c, w, h) => { c.fillStyle = '#fffdf3'; c.fillRect(0, 0, w, h); c.fillStyle = '#e4002b'; c.fillRect(0, 0, w, 96); c.fillStyle = '#fff'; c.font = `900 66px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LOTTO', w / 2, 52); c.fillStyle = '#333'; c.font = `800 38px ${FONT}`; ['08 10 26', '30 35 42', '', '06 JUNE'].forEach((s, n) => c.fillText(s, w / 2, 160 + n * 62)); for (let k = 0; k < 30; k++) { c.fillStyle = '#222'; c.fillRect(30 + k * 6.6, 440, 2 + (k % 3), 70); } });
  put(ticket, new THREE.BoxGeometry(0.17, 0.36, 0.006), std('#ffffff', 0.7, 0, { map: tt }), 0, 0, 0);
  ticket.visible = false;
  // The bin: steel body, hinged lid, a bag of rubbish.
  const bin = new THREE.Group(); bin.position.set(1.85, 0, -1.7); g.add(bin);
  put(bin, new THREE.CylinderGeometry(0.34, 0.28, 0.78, 32, 1, true), steel('#a5adb5', 0.3), 0, 0.39, 0).material.side = THREE.DoubleSide;
  put(bin, new THREE.CylinderGeometry(0.28, 0.28, 0.03, 28), std('#6d737a', 0.5, 0.6), 0, 0.02, 0);
  put(bin, new THREE.TorusGeometry(0.34, 0.018, 8, 32).rotateX(Math.PI / 2), steel('#d0d6dc', 0.25), 0, 0.78, 0);
  for (let k = 0; k < 7; k++) put(bin, new THREE.IcosahedronGeometry(0.08 + r() * 0.05, 0), std(['#f2e9c9', '#9ed4a4', '#d9ae6e', '#a8b8d8'][k % 4], 0.9), (r() - 0.5) * 0.32, 0.64 + r() * 0.04, (r() - 0.5) * 0.32, false);
  const lidPivot = new THREE.Group(); lidPivot.position.set(0, 0.8, -0.34); bin.add(lidPivot);
  put(lidPivot, new THREE.CylinderGeometry(0.36, 0.36, 0.04, 32), steel('#8c949c', 0.35), 0, 0.02, 0.34);
  put(lidPivot, new THREE.TorusGeometry(0.05, 0.015, 8, 12), std('#2a2d33', 0.5), 0, 0.07, 0.34);
  // Cash that piles up beside the bin (line 1): green bundles with a paper band.
  const bundleMat = [0, 1, 2, 3, 4, 5].map((f) => (f === 4 || f === 5 ? std('#35b34a', 0.5) : f === 2 || f === 3 ? std('#2a9a3e', 0.6) : std('#7fd88c', 0.55)));
  const bundles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.07, 0.1), std('#3db652', 0.45, 0.05), 150);
  bundles.castShadow = true; bundles.receiveShadow = true; g.add(bundles);
  const bd = []; { const rr = rng(21); for (let i = 0; i < 150; i++) { const a = rr() * TAU, rad = 0.45 + Math.sqrt(rr()) * 1.05, layer = Math.floor((1.5 - rad) * 5 + rr() * 3); bd.push({ x: 1.85 + Math.cos(a) * rad, z: -1.7 + Math.sin(a) * rad * 0.9, y: 0.04 + layer * 0.075, rot: rr() * TAU, t0: i / 150 }); } }
  // A gondola of crisps in the aisle, crates of fruit by the door, a basket.
  for (const sx of [-1]) { const gd = new THREE.Group(); gd.position.set(-3.7, 0, 4.2); gd.rotation.y = Math.PI / 2; g.add(gd); box(gd, 4.6, 1.5, 0.8, steel('#dde2e6', 0.4), 0, 0.75, 0); for (let rr2 = 0; rr2 < 4; rr2++) { box(gd, 4.5, 0.03, 0.72, steel('#f4f6f8', 0.4), 0, 0.28 + rr2 * 0.34, 0); stockRow(gd, -2.2, 2.2, 0.3 + rr2 * 0.34, rr2 % 2 ? 0.18 : -0.18, 300 + rr2 + (sx > 0 ? 10 : 0), { maxH: 0.26 }); } rbox(gd, 4.6, 0.12, 0.84, trimM, 0, 1.56, 0, 0.03); box(gd, 4.6, 0.5, 0.05, std(sx > 0 ? '#2b6fe0' : '#e63946', 0.4), 0, 1.9, 0); }
  { const gd = new THREE.Group(); gd.position.set(4.5, 0, 4.4); gd.rotation.y = -Math.PI / 2; g.add(gd); box(gd, 4.0, 1.5, 0.8, steel('#dde2e6', 0.4), 0, 0.75, 0); for (let rr2 = 0; rr2 < 4; rr2++) { box(gd, 3.9, 0.03, 0.72, steel('#f4f6f8', 0.4), 0, 0.28 + rr2 * 0.34, 0); stockRow(gd, -1.9, 1.9, 0.3 + rr2 * 0.34, rr2 % 2 ? 0.18 : -0.18, 330 + rr2, { maxH: 0.26 }); } rbox(gd, 4.0, 0.12, 0.84, trimM, 0, 1.56, 0, 0.03); box(gd, 4.0, 0.5, 0.05, std('#2a9d8f', 0.4), 0, 1.9, 0); }
  rbox(g, 2.4, 0.03, 1.4, std('#1c1c20', 0.95), 0, 0.02, 8.4, 0.01, false);
  { const wf = new THREE.Group(); wf.position.set(1.6, 0, 3.6); g.add(wf); const sg = labelTex(128, 192, (c, ww, hh) => { c.fillStyle = '#ffd23f'; c.fillRect(0, 0, ww, hh); c.fillStyle = '#111'; c.font = `900 26px ${FONT}`; c.textAlign = 'center'; c.fillText('WET', ww / 2, 50); c.fillText('FLOOR', ww / 2, 82); c.beginPath(); c.moveTo(ww / 2, 100); c.lineTo(ww / 2 + 36, 170); c.lineTo(ww / 2 - 36, 170); c.fill(); }); const l = rbox(wf, 0.42, 0.62, 0.02, std('#fff', 0.5, 0, { map: sg }), 0, 0.32, 0.12, 0.01); l.rotation.x = -0.2; const l2 = rbox(wf, 0.42, 0.62, 0.02, std('#fff', 0.5, 0, { map: sg }), 0, 0.32, -0.12, 0.01); l2.rotation.x = 0.2; for (let b = 0; b < 3; b++) { const bk = new THREE.Group(); bk.position.set(-1.8 + b * 0.0, 0.13 * b, 2.0); } }
  { const fr = new THREE.Group(); fr.position.set(-4.8, 0, 4.4); fr.rotation.y = Math.PI / 2; g.add(fr); for (let c = 0; c < 3; c++) { rbox(fr, 0.9, 0.35, 0.6, woodMat('#c98a4b', [1, 1]), c * 1.0 - 1.0, 0.17, 0, 0.02); for (let k = 0; k < 14; k++) sph(fr, 0.09, std(['#e63946', '#f4a300', '#7ed321'][c], 0.4), c * 1.0 - 1.0 + (r() - 0.5) * 0.7, 0.42 + (k > 8 ? 0.12 : 0), (r() - 0.5) * 0.4, false); } }
  plant(g, -4.4, 0, 6.0, 1.6, '#e07a2b'); plant(g, 4.4, 0, 7.0, 1.4, '#2b8ed6');
  const lamp = new THREE.PointLight('#fff0d4', 0, 20, 1.1); lamp.position.set(0, 3.2, 1.0); g.add(lamp);
  const lamp2 = new THREE.PointLight('#fff0d4', 0, 16, 1.1); lamp2.position.set(1.6, 3.0, -1.2); g.add(lamp2);
  return { g, term, setScreen, ticket, bin, lidPivot, bundles, bd, lamps: [lamp, lamp2], counter, screen };
}

/* ----------------------------------------------------------------- the kitchen --- */

export function buildHome(parent) {
  const g = new THREE.Group(); g.position.x = SET.home; parent.add(g);
  const wallUp = paperMat('#ffe08a', '#fff0b8', [7, 2]), tile = tilesMat('#2fb8a5', '#e7f3f0', [10, 1], 4);
  box(g, 9, 0.1, 12, floorMat('#d8934d', [3, 4]), 0, -0.05, 2.0).castShadow = false;
  box(g, 9, 3.7, 0.15, wallUp, 0, 1.85, -2.7); box(g, 9, 1.2, 0.2, tile, 0, 0.6, -2.6); box(g, 0.15, 3.7, 12, wallUp, -4.5, 1.85, 2.0); box(g, 0.2, 1.2, 12, tile, -4.4, 0.6, 2.0); box(g, 0.15, 3.7, 12, wallUp, 4.5, 1.85, 2.0); box(g, 0.2, 1.2, 12, tile, 4.4, 0.6, 2.0);
  box(g, 9, 0.12, 0.2, std('#ffffff', 0.4), 0, 0.06, -2.55); box(g, 9, 0.1, 0.2, std('#f6efe0', 0.5), 0, 3.65, -2.6);
  box(g, 9, 0.1, 12, std('#fffaf0', 0.9), 0, 3.75, 2.0, false);
  // The window onto the valley, with sky, hills and a curtain either side.
  const view = labelTex(512, 400, (c, w, h) => { const sk = c.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#3f8fe8'); sk.addColorStop(1, '#bfe1fb'); c.fillStyle = sk; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, s] of [[110, 70, 1], [300, 50, 0.8], [420, 100, 0.6]]) { c.beginPath(); c.ellipse(x, y, 70 * s, 22 * s, 0, 0, TAU); c.ellipse(x + 50 * s, y + 8, 50 * s, 18 * s, 0, 0, TAU); c.ellipse(x - 40 * s, y + 10, 44 * s, 16 * s, 0, 0, TAU); c.fill(); } for (let l = 0; l < 3; l++) { c.fillStyle = ['#5fae5a', '#3f9a4a', '#2b8a3e'][l]; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, 190 + l * 55 - 50 * noise(x / w + l * 3, 0.3, 3, 3) - 25 * Math.sin(x / 90 + l)); c.lineTo(w, h); c.fill(); } });
  const win = new THREE.Group(); win.position.set(1.6, 1.85, -2.58); g.add(win);
  put(win, new THREE.PlaneGeometry(2.2, 1.6), new THREE.MeshBasicMaterial({ map: view, toneMapped: false }), 0, 0, 0, false);
  const wf = std('#ffffff', 0.35); for (const [w, h, x, y] of [[2.4, 0.12, 0, 0.86], [2.5, 0.14, 0, -0.86], [0.12, 1.8, -1.14, 0], [0.12, 1.8, 1.14, 0], [0.06, 1.6, 0, 0], [2.2, 0.06, 0, 0]]) box(win, w, h, 0.12, wf, x, y, 0.03);
  box(win, 2.6, 0.06, 0.22, std('#f4efe4', 0.4), 0, -0.97, 0.12); curtain(g, 0.9, 2.1, '#e63946', 0.3, 2.95, -2.46, 1); curtain(g, 0.9, 2.1, '#e63946', 2.9, 2.95, -2.46, 1); box(g, 3.3, 0.05, 0.05, steel('#c9a35a', 0.3), 1.6, 3.0, -2.44);
  plant(g, 2.7, 0.0, -2.1, 1.3, '#2b8ed6');
  // Cupboards, worktop, hob, kettle, toaster, shelves of mugs and jars.
  { const cab = phys('#2f9e8f', 0.35, { clearcoat: 0.6 }), top = phys('#f1ece0', 0.25, { clearcoat: 0.7 });
    box(g, 3.4, 0.9, 0.62, cab, -2.8, 0.45, -2.3); box(g, 3.5, 0.06, 0.7, top, -2.8, 0.93, -2.3); for (let k = 0; k < 4; k++) { box(g, 0.012, 0.8, 0.02, std('#102', 0.4), -4.2 + k * 0.84 + 0.42, 0.45, -1.98, false); cyl(g, 0.012, 0.012, 0.14, steel('#d9dde0'), -4.2 + k * 0.84 + 0.2, 0.78, -1.97, 8, false).rotation.z = Math.PI / 2; }
    for (const x of [-3.5, -2.1]) { box(g, 1.3, 0.8, 0.4, cab, x, 2.55, -2.45); cyl(g, 0.012, 0.012, 0.14, steel('#d9dde0'), x + 0.5, 2.2, -2.23, 8, false); }
    box(g, 0.6, 0.02, 0.52, std('#222', 0.3, 0.5), -2.1, 0.97, -2.3); for (const [dx, dz] of [[-0.12, -0.1], [0.12, -0.1], [-0.12, 0.1], [0.12, 0.1]]) cyl(g, 0.07, 0.07, 0.015, std('#111', 0.3), -2.1 + dx, 0.99, -2.3 + dz, 18, false);
    cyl(g, 0.1, 0.13, 0.24, steel('#d6d9dd', 0.2), -3.55, 1.05, -2.3); rbox(g, 0.34, 0.2, 0.2, steel('#c9ccd0', 0.25), -3.0, 1.03, -2.3, 0.04); mug(g, -2.55, 0.96, -2.2, '#ff7a00'); mug(g, -2.4, 0.96, -2.2, '#2b6fe0');
    for (let k = 0; k < 5; k++) { cyl(g, 0.05, 0.05, 0.14, glassMat('#e8f6ff', 0.5), -3.9 + k * 0.14, 3.05 + 0.07, -2.5, 12, false); cyl(g, 0.04, 0.04, 0.1, std(['#e63946', '#f4a300', '#2a9d8f', '#8d3fc4', '#2b6fe0'][k], 0.4), -3.9 + k * 0.14, 3.05 + 0.06, -2.5, 12, false); }
    box(g, 1.6, 0.04, 0.3, woodMat('#a4571f'), -2.2, 3.05, -2.52); for (let k = 0; k < 5; k++) mug(g, -2.8 + k * 0.17, 3.07, -2.5, ['#e63946', '#f4a300', '#2a9d8f', '#8d3fc4', '#2b6fe0'][k]);
    // A fridge-freezer with magnets and a child's drawing.
    rbox(g, 1.0, 2.0, 0.8, phys('#f3f6f8', 0.25, { clearcoat: 0.6 }), 3.8, 1.0, -2.1, 0.03); box(g, 0.98, 0.02, 0.02, std('#9aa3aa', 0.4), 3.8, 1.4, -1.69, false); box(g, 0.03, 0.4, 0.05, steel('#b6bcc2'), 3.4, 1.65, -1.66, false);
    for (let k = 0; k < 6; k++) { rbox(g, 0.18, 0.14, 0.01, std(['#fff6a8', '#ffd0e0', '#c8f0d8'][k % 3], 0.8), 3.55 + (k % 3) * 0.24, 1.7 + Math.floor(k / 3) * 0.2, -1.69, 0.003, false); cyl(g, 0.02, 0.02, 0.012, std(['#e63946', '#2b6fe0', '#f4a300'][k % 3], 0.3), 3.55 + (k % 3) * 0.24 + 0.05, 1.74 + Math.floor(k / 3) * 0.2, -1.68, 10, false).rotation.x = Math.PI / 2; } }
  // The table, with the balls on a tray.
  const table = new THREE.Group(); table.position.set(0, 0, -0.35); g.add(table);
  box(table, 2.4, 0.07, 1.2, woodMat('#b86b35', [2, 1]), 0, 0.76, 0); box(table, 2.0, 0.005, 0.7, std('#e63946', 0.8), 0, 0.797, 0.1, false);
  for (const [x, z] of [[-1.05, -0.5], [1.05, -0.5], [-1.05, 0.5], [1.05, 0.5]]) rbox(table, 0.08, 0.74, 0.08, woodMat('#8c4a1f'), x, 0.37, z, 0.02);
  rbox(table, 1.7, 0.03, 0.36, std('#2d2a3a', 0.4, 0.2), 0, 0.8, 0.0, 0.01);
  const balls = [];
  [8, 10, 26, 30, 35, 42].forEach((n, k) => {
    const t = labelTex(512, 256, (c, w, h) => { c.fillStyle = ['#e63946', '#2b6fe0', '#f4a300', '#2a9d8f', '#8d3fc4', '#ff7a00'][k]; c.fillRect(0, 0, w, h); for (const cx of [128, 384]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, 128, 78, 0, TAU); c.fill(); c.fillStyle = '#16161a'; c.font = `900 96px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(cx, 132); c.scale(0.5, 1); c.fillText(String(n).padStart(2, '0'), 0, 0); c.restore(); } });
    const m = phys('#ffffff', 0.15, { map: t, emissive: '#ffb300', emissiveIntensity: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
    const b = put(table, new THREE.SphereGeometry(0.135, 32, 22), m, -0.68 + k * 0.272, 0.96, 0); b.rotation.y = -0.3; b.userData = { n, k, home: new THREE.Vector3(-0.68 + k * 0.272, 0.96, 0) }; balls.push(b);
  });
  const phone = new THREE.Group(); phone.position.set(0.45, 0.8, 0.3); phone.rotation.y = 0.3; table.add(phone);
  rbox(phone, 0.1, 0.012, 0.2, std('#1a1d22', 0.25, 0.6), 0, 0.012, 0, 0.012);
  const pscr = put(phone, new THREE.PlaneGeometry(0.088, 0.18), new THREE.MeshBasicMaterial({ color: '#1c2c44', toneMapped: false }), 0, 0.0195, 0, false); pscr.rotation.x = -Math.PI / 2;
  // A fruit bowl, a vase of flowers and a teapot on the table.
  { const fb = new THREE.Group(); fb.position.set(-0.95, 0.8, 0.2); table.add(fb); put(fb, new THREE.SphereGeometry(0.22, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1), phys('#ffffff', 0.15, { clearcoat: 1 }), 0, 0.12, 0); for (let n = 0; n < 8; n++) sph(fb, 0.065, std(['#e63946', '#f4a300', '#7ed321', '#ffd23f'][n % 4], 0.35), Math.cos(n * 1.1) * 0.09, 0.14 + (n > 4 ? 0.08 : 0), Math.sin(n * 1.1) * 0.09, false);
    const vase = new THREE.Group(); vase.position.set(0.95, 0.8, 0.15); table.add(vase); cyl(vase, 0.06, 0.09, 0.26, phys('#2b6fe0', 0.1, { clearcoat: 1 }), 0, 0.13, 0, 18); for (let n = 0; n < 7; n++) { cyl(vase, 0.006, 0.006, 0.3, std('#3f9a4a', 0.6), (n - 3) * 0.02, 0.38, 0, 6, false).rotation.z = (n - 3) * 0.12; sph(vase, 0.05, std(['#ff4d6d', '#ffd23f', '#ff7a00', '#fff'][n % 4], 0.5), (n - 3) * 0.055, 0.55 + (n % 2) * 0.03, (n % 3 - 1) * 0.03, false); } }
  // Chairs with cushions.
  const chair = (x, z, ry, c) => { const ch = new THREE.Group(); ch.position.set(x, 0, z); ch.rotation.y = ry; g.add(ch); rbox(ch, 0.5, 0.05, 0.5, woodMat('#8c4a1f'), 0, 0.46, 0, 0.02); rbox(ch, 0.46, 0.08, 0.46, std(c, 0.9), 0, 0.51, 0, 0.03); rbox(ch, 0.5, 0.6, 0.05, woodMat('#8c4a1f'), 0, 0.78, -0.22, 0.02); for (const [dx, dz] of [[-0.21, -0.21], [0.21, -0.21], [-0.21, 0.21], [0.21, 0.21]]) box(ch, 0.045, 0.46, 0.045, woodMat('#7a3f19'), dx, 0.23, dz); };
  chair(-0.7, -1.4, 0, '#2a9d8f'); chair(0.7, -1.4, 0, '#f4a300'); chair(-1.7, 0.2, Math.PI / 2, '#e63946'); chair(1.7, 0.2, -Math.PI / 2, '#2b6fe0');
  // A big rug under the table; pictures; a clock.
  put(g, new THREE.CylinderGeometry(2.0, 2.0, 0.02, 48), new THREE.MeshStandardMaterial({ roughness: 1, map: labelTex(256, 256, (c, w, h) => { c.fillStyle = '#c1121f'; c.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { c.strokeStyle = ['#ffd23f', '#fff', '#2b6fe0', '#ffd23f'][k]; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h / 2, 110 - k * 26, 0, TAU); c.stroke(); } }) }), 0, 0.011, -0.35, false);
  frame(g, 0.9, 0.7, 3.2, 2.5, -2.6, sunsetPic, 0, '#ffd23f'); frame(g, 0.6, 0.8, 4.4, 2.2, -0.5, abstractPic, -Math.PI / 2, '#2b6fe0'); frame(g, 0.7, 0.5, -4.4, 2.2, 0.5, walesPic, Math.PI / 2, '#e63946'); clock(g, 0.6, 3.25, -2.6, 0.28);
  // The wall calendar: a big page-a-week calendar whose pages flip away.
  const cal = new THREE.Group(); cal.position.set(-1.0, 1.9, -2.58); g.add(cal);
  box(cal, 1.15, 1.5, 0.04, std('#1f4fb0', 0.5), 0, 0, 0);
  const pages = [];
  for (let n = 0; n < 9; n++) {
    const pt = labelTex(256, 320, (c, w, h) => { c.fillStyle = '#fffdf6'; c.fillRect(0, 0, w, h); c.fillStyle = '#e03030'; c.fillRect(0, 0, w, 54); c.fillStyle = '#fff'; c.font = `900 38px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP'][n], w / 2, 30); c.strokeStyle = '#bbb'; c.lineWidth = 2; for (let r = 0; r < 5; r++) for (let q = 0; q < 7; q++) { c.strokeRect(14 + q * 32, 70 + r * 46, 32, 46); c.fillStyle = '#555'; c.font = `700 18px ${FONT}`; c.fillText(String(1 + r * 7 + q).replace(/^3[2-9]$|^[4-9]\d$/, ''), 30 + q * 32, 96 + r * 46); } });
    const pivot = new THREE.Group(); pivot.position.set(0, 0.68, 0.03 + n * 0.0035); cal.add(pivot);
    const pg = put(pivot, new THREE.PlaneGeometry(1.05, 1.3), new THREE.MeshStandardMaterial({ map: pt, roughness: 0.8, side: THREE.DoubleSide }), 0, -0.66, 0, false); pg.userData.noAO = true;
    pages.push(pivot);
  }
  // The pendant lamp over the table.
  { put(g, new THREE.CylinderGeometry(0.01, 0.01, 1.4, 6), std('#222', 0.5), 0, 3.1, -0.35); put(g, new THREE.ConeGeometry(0.38, 0.28, 28, 1, true), std('#ff9f1c', 0.35, 0.2, { side: THREE.DoubleSide }), 0, 2.78, -0.35); put(g, new THREE.SphereGeometry(0.09, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff3c8', toneMapped: false }), 0, 2.72, -0.35, false); }
  plant(g, -4.0, 0, 2.5, 1.5, '#e63946'); plant(g, 4.0, 0, 3.5, 1.7, '#f4a300');
  const lamp = new THREE.PointLight('#fff0d4', 0, 18, 1.1); lamp.position.set(0, 3.0, 1.2); g.add(lamp);
  return { g, balls, pages, phone, pscr, table, lamp };
}

/* ------------------------------------------------------------------- the office --- */

export function buildOffice(parent) {
  const g = new THREE.Group(); g.position.x = SET.office; parent.add(g);
  const wall = phys('#3f7fe0', 0.55, { clearcoat: 0.2 }), panel = woodMat('#c9884a', [4, 1]);
  box(g, 11, 0.1, 13, carpetMat('#2c5f7a', [10, 10]), 0, -0.05, 3.0).castShadow = false;
  box(g, 11, 3.9, 0.15, plasterMat('#f0f5ff'), 0, 1.95, -2.7); box(g, 11, 1.3, 0.2, panel, 0, 0.65, -2.6);
  box(g, 0.15, 3.9, 13, plasterMat('#e8f0ff'), -5.5, 1.95, 3.0); box(g, 0.2, 1.3, 13, panel, -5.4, 0.65, 3.0); box(g, 0.15, 3.9, 13, plasterMat('#e8f0ff'), 5.5, 1.95, 3.0); box(g, 0.2, 1.3, 13, panel, 5.4, 0.65, 3.0);
  box(g, 11, 0.1, 0.22, std('#ffffff', 0.4), 0, 1.33, -2.5); box(g, 11, 0.12, 0.2, std('#ffffff', 0.4), 0, 0.06, -2.5);
  box(g, 11, 0.1, 13, std('#fafcff', 0.9), 0, 3.95, 3.0, false);
  for (const [x, z] of [[-3, -1], [0, -1], [3, -1], [-3, 3], [0, 3], [3, 3], [0, 6.5]]) panelLight(g, 1.8, 0.6, x, 3.9, z);
  // The cork board the evidence is pinned to, framed in oak, with red string threads.
  rbox(g, 3.7, 3.4, 0.1, woodMat('#a4571f', [2, 2]), 0, 2.0, -2.6, 0.04); box(g, 3.5, 3.2, 0.05, new THREE.MeshStandardMaterial({ roughness: 1, map: tex(128, 128, (c, w, h) => { c.fillStyle = '#c99556'; c.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { c.fillStyle = `rgba(${[90, 40, 20][k % 3] + 90},${[70, 40, 20][k % 3] + 40},40,.5)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); } }) }), 0, 2.0, -2.55);
  const mk = (title, sub, draw, bg) => labelTex(384, 512, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,.95)'; c.fillRect(18, 18, w - 36, h - 36); draw(c, w, h); c.fillStyle = '#111'; c.font = `900 50px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(title, w / 2, 330); c.font = `800 42px ${FONT}`; c.fillStyle = '#444'; c.fillText(sub, w / 2, 400); });
  const cardDefs = [
    ['PLAYER', 'CARD', (c) => { c.fillStyle = '#1f5fd0'; c.beginPath(); c.roundRect(70, 80, 244, 150, 18); c.fill(); c.fillStyle = '#ffd23f'; c.fillRect(96, 118, 60, 44); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) c.fillRect(96 + i * 52, 184, 40, 12); }, '#1f5fd0'],
    ['HOW SHE', 'PLAYS', (c) => { c.strokeStyle = '#e4002b'; c.lineWidth = 12; c.beginPath(); c.moveTo(60, 200); c.lineTo(130, 140); c.lineTo(190, 170); c.lineTo(250, 100); c.lineTo(324, 130); c.stroke(); c.fillStyle = '#333'; for (let i = 0; i < 6; i++) c.fillRect(66 + i * 44, 210, 28, 6); }, '#e4002b'],
    ['WHERE SHE', 'BOUGHT IT', (c) => { c.fillStyle = '#d33'; c.beginPath(); c.arc(192, 130, 62, Math.PI, 0); c.lineTo(192, 230); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(192, 132, 24, 0, TAU); c.fill(); }, '#d33'],
    ['YEARS OF', 'TICKETS', (c) => { for (let i = 0; i < 4; i++) { c.save(); c.translate(120 + i * 48, 150); c.rotate((i - 1.5) * 0.14); c.fillStyle = '#fffdf3'; c.strokeStyle = '#555'; c.lineWidth = 3; c.fillRect(-38, -62, 76, 130); c.strokeRect(-38, -62, 76, 130); c.fillStyle = '#e4002b'; c.fillRect(-38, -62, 76, 22); c.restore(); } }, '#1fa760'],
  ];
  const cards = cardDefs.map(([a, b, d, bg], n) => {
    const grp = new THREE.Group(); grp.position.set(-0.7 + (n % 2) * 1.4, 2.75 - Math.floor(n / 2) * 1.5, -2.46); g.add(grp);
    put(grp, new THREE.BoxGeometry(1.1, 1.4, 0.03), std('#ffffff', 0.6, 0, { map: mk(a, b, d, bg) }), 0, 0, 0);
    put(grp, new THREE.SphereGeometry(0.04, 10, 8), std('#d22', 0.3), 0, 0.66, 0.03);
    const tick = new THREE.Group(); tick.position.set(0.34, -0.54, 0.05); grp.add(tick);
    put(tick, new THREE.CircleGeometry(0.19, 28), new THREE.MeshBasicMaterial({ color: '#16a34a', toneMapped: false }), 0, 0, 0, false);
    const tk = put(tick, new THREE.BoxGeometry(0.22, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), -0.05, -0.03, 0.01, false); tk.rotation.z = -0.8;
    const tk2 = put(tick, new THREE.BoxGeometry(0.105, 0.05, 0.01), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), -0.13, -0.07, 0.01, false); tk2.rotation.z = 0.8;
    grp.userData = { tick, rest: grp.position.clone() };
    return grp;
  });
  // Big windows over the city, a wall clock, bookcase, flag, watercooler, filing cabinets.
  { const city = labelTex(512, 400, (c, w, h) => { const sk = c.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#3f8fe8'); sk.addColorStop(1, '#cfe8fb'); c.fillStyle = sk; c.fillRect(0, 0, w, h); const rc = rng(4); for (let x = 0; x < w; x += 34) { const bh = 90 + rc() * 190; c.fillStyle = `hsl(${200 + rc() * 40},${30 + rc() * 25}%,${42 + rc() * 14}%)`; c.fillRect(x, h - bh, 32, bh); c.fillStyle = 'rgba(255,255,255,.7)'; for (let yy = h - bh + 10; yy < h - 12; yy += 18) for (let xx = x + 5; xx < x + 28; xx += 11) c.fillRect(xx, yy, 5, 8); } });
    for (const x of [-4.1, 4.1]) { put(g, new THREE.PlaneGeometry(2.4, 2.2), new THREE.MeshBasicMaterial({ map: city, toneMapped: false }), x, 2.6, -2.58, false); for (const [w, h, xx, y] of [[2.6, 0.12, 0, 1.12], [2.6, 0.12, 0, -1.12], [0.12, 2.3, -1.25, 0], [0.12, 2.3, 1.25, 0], [0.06, 2.2, 0, 0]]) box(g, w, h, 0.12, std('#ffffff', 0.35), x + xx, 2.6 + y, -2.56); }
    clock(g, 2.6, 3.4, -2.6, 0.3);
    box(g, 1.4, 2.7, 0.45, woodMat('#7a3f19', [1, 2]), 5.0, 1.35, -0.4).rotation.y = -0.0; for (let q = 0; q < 5; q++) books(g, 4.4, 0.35 + q * 0.5, -0.25, 12, q + 3, 0.34);
    for (let k = 0; k < 3; k++) rbox(g, 0.6, 1.4, 0.55, steel(['#9aa5b1', '#7d8fa3', '#b6bdc5'][k], 0.4), -5.0, 0.7, -2.0 + k * 0.62, 0.02);
    cyl(g, 0.17, 0.17, 0.9, std('#d7ecf7', 0.2), -5.0, 1.15, 1.3, 20); cyl(g, 0.2, 0.2, 0.7, std('#ffffff', 0.4), -5.0, 0.35, 1.3, 20); cyl(g, 0.16, 0.16, 0.5, glassMat('#9fd8ff', 0.6), -5.0, 1.55, 1.3, 20, false); }
  // The desk, laptop, paperwork, lamp, mugs.
  const desk = new THREE.Group(); desk.position.set(0, 0, -0.5); g.add(desk);
  rbox(desk, 3.2, 0.07, 1.3, woodMat('#c9884a', [2, 1]), 0, 0.76, 0, 0.02); rbox(desk, 3.0, 0.7, 0.05, std('#a4571f', 0.6), 0, 0.4, -0.58, 0.01); for (const x of [-1.5, 1.5]) rbox(desk, 0.06, 0.74, 1.2, std('#a4571f', 0.6), x, 0.37, 0, 0.01);
  const lap = new THREE.Group(); lap.position.set(-0.9, 0.8, 0.1); desk.add(lap); rbox(lap, 0.46, 0.02, 0.32, steel('#c9ced4', 0.3), 0, 0, 0, 0.01);
  const lid = new THREE.Group(); lid.position.set(0, 0.01, -0.15); lid.rotation.x = -0.25; lap.add(lid); rbox(lid, 0.46, 0.3, 0.015, steel('#c9ced4', 0.3), 0, 0.15, 0, 0.01);
  put(lid, new THREE.PlaneGeometry(0.42, 0.26), new THREE.MeshBasicMaterial({ color: '#6fb1f0', toneMapped: false }), 0, 0.15, 0.01, false);
  for (let k = 0; k < 5; k++) { const s = box(desk, 0.28, 0.01 + k * 0.004, 0.2, std('#fffdf6', 0.9), 0.65 + k * 0.02, 0.81 + k * 0.012, 0.0); s.rotation.y = 0.1 * k; }
  mug(desk, 1.2, 0.8, 0.2, '#e63946'); mug(desk, -0.2, 0.8, 0.28, '#ffd23f');
  { const dl = new THREE.Group(); dl.position.set(1.3, 0.8, -0.3); desk.add(dl); cyl(dl, 0.1, 0.12, 0.03, std('#1c1c20', 0.4), 0, 0.015, 0); box(dl, 0.02, 0.4, 0.02, steel('#222', 0.4), 0, 0.2, 0).rotation.z = 0.2; cone(dl); }
  function cone(p) { put(p, new THREE.ConeGeometry(0.12, 0.14, 18, 1, true), std('#2fbf8f', 0.4, 0.1, { side: THREE.DoubleSide }), -0.05, 0.42, 0, false); }
  for (const [dx, dz] of [[-3.3, 1.8], [3.3, 1.8], [-3.3, 4.8], [3.3, 4.8]]) { const d2 = new THREE.Group(); d2.position.set(dx, 0, dz); d2.rotation.y = dx < 0 ? 0.3 : -0.3; g.add(d2); const q = (dx > 0 ? 1 : 0) + (dz > 3 ? 2 : 0); rbox(d2, 2.0, 0.07, 0.9, woodMat('#c9884a', [2, 1]), 0, 0.76, 0, 0.02); for (const x of [-0.95, 0.95]) rbox(d2, 0.06, 0.74, 0.8, std('#a4571f', 0.6), x, 0.37, 0, 0.01); rbox(d2, 0.7, 0.45, 0.04, std('#16181c', 0.3), 0, 1.1, -0.2, 0.01); put(d2, new THREE.PlaneGeometry(0.64, 0.38), new THREE.MeshBasicMaterial({ color: ['#6fb1f0', '#8fe0a8', '#ffd27a', '#f08fb0'][q], toneMapped: false }), 0, 1.1, -0.175, false); box(d2, 0.06, 0.3, 0.06, steel('#333'), 0, 0.93, -0.2); const ch = new THREE.Group(); ch.position.set(0, 0, 0.9); d2.add(ch); rbox(ch, 0.5, 0.08, 0.5, std(['#e63946', '#2a9d8f', '#f4a300', '#2b6fe0'][q], 0.8), 0, 0.5, 0, 0.03); rbox(ch, 0.5, 0.55, 0.07, std('#333', 0.8), 0, 0.82, 0.22, 0.03); cyl(ch, 0.03, 0.03, 0.45, steel('#222'), 0, 0.25, 0, 8); mug(d2, 0.7, 0.8, 0.1, '#ffd23f'); }
  plant(g, -4.9, 0, 0.0, 1.7, '#e07a2b'); plant(g, 4.9, 0, -0.5, 1.5, '#2b8ed6'); plant(g, -4.9, 0, 7.5, 1.9, '#2a9d8f');
  const lamp = new THREE.PointLight('#f5f8ff', 0, 20, 1.1); lamp.position.set(0, 3.3, 1.0); g.add(lamp);
  return { g, cards, lamp };
}

/* -------------------------------------------------------------------- the street --- */

export function buildStreet(parent) {
  const g = new THREE.Group(); g.position.x = SET.street; parent.add(g);
  // Road and pavements.
  box(g, 160, 0.1, 6.0, asphaltMat([30, 2]), 0, -0.05, 0).castShadow = false;
  box(g, 160, 0.14, 2.6, pavingMat([60, 2]), 0, 0.07, -4.3); box(g, 160, 0.14, 2.0, pavingMat([60, 2]), 0, 0.07, 4.0);
  box(g, 160, 0.2, 0.18, std('#c9c6bd', 0.7), 0, 0.1, -3.05); box(g, 160, 0.2, 0.18, std('#c9c6bd', 0.7), 0, 0.1, 3.05);
  for (let x = -76; x < 76; x += 6) box(g, 2.6, 0.012, 0.16, std('#f7f3e0', 0.6), x, 0.012, 0, false);
  box(g, 160, 0.013, 0.12, std('#f2c200', 0.6), 0, 0.012, -2.7, false);
  // The row of terraced houses on the valley side: bright painted walls, bay windows, porches, chimney pots, doors with fanlights.
  const cols = ['#e7a3b6', '#efcf6a', '#78c3bd', '#e6a070', '#a9cf86', '#8fb0e0', '#d98aa6', '#f1dc9a', '#86cbb1', '#e59a8c'];
  const brickM = brickMat(10, [2, 3]);
  const glow = [];
  const winMat = std('#a9d2ee', 0.08, 0.1, { emissive: '#ffcf80', emissiveIntensity: 0 });
  const doorCols = ['#1b4f9c', '#c1121f', '#0f7a4f', '#1c1c1f', '#f4a300'];
  for (let n = -12; n <= 12; n++) {
    const x = n * 4.3, h = new THREE.Group(); h.position.set(x, 0, -8.2); g.add(h);
    const idx = (n + 12) % cols.length, paint = plasterMat(cols[idx], [2, 3]);
    box(h, 4.3, 6.4, 5.2, (n + 12) % 4 === 3 ? brickM : paint, 0, 3.2, 0);
    box(h, 4.34, 0.22, 5.3, std('#fff7e8', 0.7), 0, 3.15, 0); box(h, 4.36, 0.3, 5.35, std('#fff7e8', 0.7), 0, 6.45, 0);
    box(h, 4.4, 0.5, 5.3, std('#4b4f56', 0.9), 0, 0.25, 0);
    const side = n % 2 ? -1 : 1, dc = doorCols[(n + 12) % 5];
    // Door with fanlight, brass letterbox, step and a porch hood.
    rbox(h, 1.0, 2.1, 0.12, phys(dc, 0.3, { clearcoat: 0.7 }), side * 1.15, 1.05, 2.64, 0.02); box(h, 0.8, 0.28, 0.1, glassMat('#bfe3ff', 0.55), side * 1.15, 2.3, 2.66, false); box(h, 0.3, 0.05, 0.03, steel('#d9b44a', 0.3), side * 1.15, 1.5, 2.72, false); cyl(h, 0.04, 0.04, 0.03, steel('#d9b44a', 0.3), side * 1.4, 1.1, 2.72, 12, false).rotation.x = Math.PI / 2;
    rbox(h, 1.4, 0.07, 0.6, std('#fff7e8', 0.5), side * 1.15, 2.55, 2.9, 0.02); box(h, 1.3, 0.12, 0.6, std('#d7d2c6', 0.8), side * 1.15, 0.06, 2.95);
    // Windows: frame, glazing bars, sill, a curtain colour showing, a bay on the ground floor.
    for (const [wx, wy, bay] of [[-side * 1.2, 1.55, true], [-1.1, 4.55, false], [1.1, 4.55, false]]) {
      rbox(h, 1.2, 1.6, 0.1, std('#ffffff', 0.35), wx, wy, 2.63, 0.02); box(h, 1.0, 1.4, 0.06, winMat, wx, wy, 2.7); box(h, 0.05, 1.4, 0.08, std('#ffffff', 0.35), wx, wy, 2.73); box(h, 1.0, 0.05, 0.08, std('#ffffff', 0.35), wx, wy, 2.73);
      box(h, 1.1, 0.5, 0.04, std(cols[(idx + 4) % cols.length], 0.9), wx, wy + 0.45, 2.73, false);
      box(h, 1.4, 0.08, 0.26, std('#e7e1d3', 0.6), wx, wy - 0.84, 2.78);
      if (bay) { box(h, 1.5, 1.7, 0.4, paint, wx, wy, 2.85); box(h, 1.3, 1.4, 0.06, winMat, wx, wy, 3.07); box(h, 1.6, 0.1, 0.5, std('#fff7e8', 0.5), wx, wy + 0.9, 2.9); box(h, 0.04, 1.4, 0.08, std('#fff', 0.4), wx - 0.22, wy, 3.1); box(h, 0.04, 1.4, 0.08, std('#fff', 0.4), wx + 0.22, wy, 3.1); }
    }
    // Flower pot by the door, a bin, a satellite dish, chimney stack with pots.
    cyl(h, 0.16, 0.12, 0.28, std('#c25a2b', 0.6), side * 1.9, 0.14, 3.15, 14); for (let k = 0; k < 6; k++) sph(h, 0.07, std(['#ff4d6d', '#ffd23f', '#fff', '#ff9f1c'][k % 4], 0.5), side * 1.9 + (Math.random() - 0.5) * 0.18, 0.34 + Math.random() * 0.08, 3.15 + (Math.random() - 0.5) * 0.18, false);
    if (n % 3 === 0) { rbox(h, 0.5, 0.9, 0.5, std(['#2e8b57', '#2b6fe0', '#555'][(n + 12) % 3], 0.6), -side * 1.8, 0.45, 3.3, 0.05); }
    if (n % 4 === 1) { const d = cyl(h, 0.28, 0.28, 0.04, std('#e9ecef', 0.4), side * -1.6, 5.5, 2.7, 20, false); d.rotation.x = Math.PI / 2 - 0.3; }
    box(h, 0.8, 1.4, 0.8, brickM, 1.6, 7.1, 0.2); for (let k = 0; k < 2; k++) cyl(h, 0.14, 0.18, 0.4, std('#b0481c', 0.7), 1.35 + k * 0.5, 8.0, 0.2, 10);
    glow.push({ x, h });
  }
  // Two long slate roofs for the row, with a ridge.
  for (const s of [-1, 1]) { const roof = box(g, 120, 0.22, 3.7, slateMat([30, 3]), 0, 8.35, -8.2 + s * 1.7); roof.rotation.x = s * -0.5; roof.position.y = 7.55; }
  box(g, 120, 0.2, 0.35, std('#3a3f45', 0.6), 0, 8.4, -8.2);
  // The hill: a valley side that rises gently behind the row, patchwork fields, hedges, woods.
  const hillY = (x, z) => (z < -11 ? Math.pow(-z - 11, 1.12) * 0.42 + 5 * noise(x / 400 + 0.3, z / 260, 4, 6) * Math.min(1, (-z - 11) / 30) : -0.3);
  const hill = new THREE.PlaneGeometry(400, 260, 200, 110); hill.rotateX(-Math.PI / 2);
  const pos = hill.attributes.position, colr = new Float32Array(pos.count * 3);
  const fields = [['#7fd04a', 0.9], ['#4fb23a', 0.9], ['#b7d44a', 0.85], ['#62c040', 0.9], ['#9ad642', 0.85], ['#3fa238', 0.9], ['#d9c84a', 0.85]];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    pos.setY(i, hillY(x, z - 40));
    const fx = Math.floor(x / 22 + 7 * noise(x / 300, z / 300, 2, 3)), fz = Math.floor(z / 17 + 5 * noise(z / 250, x / 250, 2, 3));
    const f = fields[Math.abs((fx * 7 + fz * 13)) % fields.length];
    const edge = Math.min(Math.abs(x / 22 - Math.round(x / 22)), Math.abs(z / 17 - Math.round(z / 17)));
    const c = new THREE.Color(f[0]).multiplyScalar((0.85 + 0.3 * noise(x / 30 + 9, z / 30, 3, 5)) * (edge < 0.05 && z < -14 ? 0.5 : 1));
    colr[i * 3] = c.r; colr[i * 3 + 1] = c.g; colr[i * 3 + 2] = c.b;
  }
  hill.setAttribute('color', new THREE.BufferAttribute(colr, 3)); hill.computeVertexNormals();
  const hillMat = std('#ffffff', 0.95, 0, { vertexColors: true, map: tex(256, 256, (c, ww, hh) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, ww, hh); for (let k = 0; k < 9000; k++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,50,0' : '255,255,190'},${0.05 + Math.random() * 0.09})`; c.fillRect(Math.random() * ww, Math.random() * hh, 1.5, 4); } }, { repeat: [200, 130] }) });
  const hillMesh = put(g, hill, hillMat, 0, -0.1, -40); hillMesh.castShadow = false;
  // Trees: broadleaf ones shift with the seasons, dark conifers stay. More, bigger, with layered foliage.
  const leaf = std('#4fa83f', 0.8), bare = std('#4a3a2e', 0.9), pine = std('#1c5a32', 0.85);
  const trees = []; const rr = rng(9);
  const tree = (x, z, s) => { const y = hillY(x, z) - 0.1; const t = new THREE.Group(); t.position.set(x, y, z); g.add(t); put(t, new THREE.CylinderGeometry(0.16 * s, 0.26 * s, 3.2 * s, 8), bare, 0, 1.6 * s, 0); const lv = new THREE.Group(); t.add(lv); for (let k = 0; k < 7; k++) { const b = put(lv, new THREE.IcosahedronGeometry((0.9 + rr() * 0.6) * s, 1), leaf, (rr() - 0.5) * 2.2 * s, (3.2 + rr() * 1.6) * s, (rr() - 0.5) * 2.2 * s); b.scale.y = 0.85; } trees.push({ lv }); };
  const conifer = (x, z, s) => { const y = hillY(x, z) - 0.1; const t = new THREE.Group(); t.position.set(x, y, z); g.add(t); put(t, new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 1.4 * s, 6), bare, 0, 0.7 * s, 0); for (let k = 0; k < 5; k++) put(t, new THREE.ConeGeometry((1.4 - k * 0.24) * s, 1.8 * s, 9), pine, 0, (1.6 + k * 0.95) * s, 0); };
  for (let k = 0; k < 110; k++) { const x = (rr() - 0.5) * 190, z = -16 - rr() * 80; if (rr() < 0.62) tree(x, z, 1.5 + rr() * 1.3); else conifer(x, z, 1.4 + rr() * 1.4); }
  // Foreground: a stone wall and hedge along the verge, and big broadleaf trees framing the view (they change with the seasons).
  { const stone = std('#9a948a', 0.95, 0, { map: tex(128, 128, (c, ww, hh) => { c.fillStyle = '#7d776d'; c.fillRect(0, 0, ww, hh); for (let y = 0; y < 6; y++) for (let x = -1; x < 5; x++) { c.fillStyle = `hsl(35,6%,${48 + Math.random() * 20}%)`; c.fillRect(x * 32 + (y % 2) * 16 + 1, y * 22 + 1, 30, 20); } }, { repeat: [60, 1] }) });
    box(g, 160, 0.9, 0.5, stone, 0, 0.45, 9.0); const hd = std('#2f8a3a', 0.9); for (let x = -78; x < 78; x += 1.0) put(g, new THREE.IcosahedronGeometry(0.42 + Math.random() * 0.12, 1), hd, x, 1.0, 9.0).scale.set(1.3, 0.8, 1);
    for (const [x, z, s] of [[-13, 12.5, 2.1], [14, 11.5, 2.4], [-26, 13, 1.9], [27, 12.5, 2.0]]) tree(x, z, s); }
  // Sheep and stone walls dotting the fields, a farmhouse, a row of wind turbines on the ridge.
  { const sheepM = std('#f4f1ea', 0.95), face = std('#2b2b2e', 0.8); for (let k = 0; k < 46; k++) { const x = (rr() - 0.5) * 140, z = -18 - rr() * 40, s = 1.4 + rr() * 0.6, sh = new THREE.Group(); sh.position.set(x, hillY(x, z) - 0.05, z); sh.rotation.y = rr() * TAU; g.add(sh); const b = put(sh, new THREE.SphereGeometry(0.5 * s, 10, 8), sheepM, 0, 0.55 * s, 0, false); b.scale.set(1.3, 0.9, 0.9); put(sh, new THREE.SphereGeometry(0.2 * s, 8, 6), face, 0.62 * s, 0.6 * s, 0, false); for (const [dx, dz] of [[-0.3, -0.2], [-0.3, 0.2], [0.3, -0.2], [0.3, 0.2]]) put(sh, new THREE.CylinderGeometry(0.04 * s, 0.04 * s, 0.4 * s, 5), face, dx * s, 0.2 * s, dz * s, false); }
    for (let k = 0; k < 6; k++) { const x = -60 + k * 24 + rr() * 10, z = -76 - rr() * 30, y = hillY(x, z) + 14; const t = new THREE.Group(); t.position.set(x, 0, z); g.add(t); put(t, new THREE.CylinderGeometry(0.4, 0.7, y, 10), std('#f4f6f8', 0.4), 0, y / 2 - 6, 0, false); const hub = new THREE.Group(); hub.position.set(0, y - 6, 0.5); t.add(hub); for (let b = 0; b < 3; b++) { const bl = put(hub, new THREE.BoxGeometry(0.4, 12, 0.12), std('#f4f6f8', 0.4), 0, 0, 0, false); bl.geometry.translate(0, 6, 0); bl.rotation.z = (b * TAU) / 3 + k; } } }
  // Street lamps and telegraph poles.
  const lampMat = std('#fff2cf', 0.3, 0, { emissive: '#ffd680', emissiveIntensity: 0 });
  for (let x = -45; x <= 45; x += 15) { const l = new THREE.Group(); l.position.set(x, 0, -3.6); g.add(l); put(l, new THREE.CylinderGeometry(0.07, 0.09, 6, 8), steel('#3a3f45', 0.45), 0, 3, 0); box(l, 1.0, 0.08, 0.12, steel('#3a3f45', 0.45), 0.5, 6.0, 0); put(l, new THREE.SphereGeometry(0.2, 12, 8), lampMat, 1.0, 5.9, 0, false); }
  // Parked cars along the kerb, bright colours.
  [[-12, '#e63946', buildHatch], [13, '#f4a300', buildHatch], [19, '#ffffff', buildVan], [-20, '#2a9d8f', buildSaloon], [27, '#8d3fc4', buildHatch], [-30, '#ff6f91', buildHatch]].forEach(([x, c, fn]) => { const car = fn(c); car.position.set(x, 0, 2.2); car.rotation.y = Math.PI; g.add(car); });
  [[-1, '#c1121f', buildHatch], [-14, '#f7d51d', buildHatch]].forEach(([x, c, fn]) => { const car = fn(c); car.position.set(x, 0, -2.2); g.add(car); });
  // The bus shelter with the poster.
  const shelter = new THREE.Group(); shelter.position.set(5.2, 0.14, -3.95); g.add(shelter);
  const glass = glassMat('#bfe0ee', 0.25), frameM = steel('#2e3238', 0.4);
  for (const x of [-1.5, 1.5]) for (const z of [0.6, -0.6]) put(shelter, new THREE.BoxGeometry(0.07, 2.5, 0.07), frameM, x, 1.25, z);
  box(shelter, 3.4, 0.1, 1.6, std('#e63946', 0.4), 0, 2.56, 0); box(shelter, 0.03, 2.3, 1.2, glass, -1.5, 1.2, 0, false);
  box(shelter, 1.9, 0.07, 0.4, woodMat('#a4571f'), -0.3, 0.5, 0.2);
  const poster = labelTex(512, 768, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a62d6'); gr.addColorStop(1, '#162a72'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#ffd23f'; c.font = `900 70px ${FONT}`; c.textAlign = 'center'; c.fillText('UNCLAIMED', w / 2, 120); c.fillStyle = '#fff'; c.font = `900 190px ${FONT}`; c.fillText('£12M', w / 2, 330); c.font = `800 54px ${FONT}`; c.fillText('PRIZE NEAR YOU', w / 2, 420); c.fillStyle = '#ffd23f'; c.font = `800 46px ${FONT}`; c.fillText('Check your old tickets', w / 2, 520); c.fillStyle = '#ffd23f'; c.beginPath(); c.arc(w / 2, 640, 56, 0, TAU); c.fill(); c.fillStyle = '#162a72'; c.font = `900 90px ${FONT}`; c.fillText('?', w / 2, 672); });
  const posterMat = new THREE.MeshBasicMaterial({ map: poster, toneMapped: false });
  put(shelter, new THREE.PlaneGeometry(1.3, 1.95), posterMat, 0.9, 1.35, -0.55, false); /* poster faces +z */
  put(shelter, new THREE.BoxGeometry(1.4, 2.05, 0.05), std('#e8e8e8', 0.5), 0.9, 1.35, -0.6);
  const sLight = new THREE.PointLight('#fff4dd', 0, 8, 1.4); sLight.position.set(0.9, 2.2, 0.4); shelter.add(sLight);
  // Red double-deckers for the time-lapse.
  const buses = [0, 1].map((n) => { const b = buildBus(); b.scale.setScalar(0.95); b.visible = false; g.add(b); return b; });
  // Fairy lights on the houses (come on at the end).
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false });
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), bulbMat, 25 * 24); bulbs.frustumCulled = false; let bi = 0;
  const m4 = new THREE.Matrix4(); const rb = rng(3);
  for (const { x } of glow) for (let k = 0; k < 24; k++) { const sag = Math.sin((k / 23) * Math.PI) * -0.25; m4.makeTranslation(x - 2.0 + (k / 23) * 4.0, 2.9 + sag, -8.2 + 2.72); bulbs.setMatrixAt(bi++, m4); bulbs.setColorAt(bi - 1, new THREE.Color().setHSL(rb(), 0.9, 0.6)); }
  g.add(bulbs); bulbs.visible = false;
  return { g, glow, winMat, hillMat, leaf, trees, lampMat, shelter, poster: posterMat, sLight, buses, bulbs, bare };
}

/* ----------------------------------------------------- the living room (the tree) --- */

export function buildHouse(parent) {
  const g = new THREE.Group(); g.position.x = SET.house; parent.add(g);
  const wall = paperMat('#e8506a', '#f27a8e', [8, 2]);
  box(g, 8.4, 0.1, 10, floorMat('#c98a4b', [3, 3]), 0, -0.05, 2.0).castShadow = false;
  box(g, 8.4, 3.0, 0.15, wall, 0, 1.5, -2.3); box(g, 0.15, 3.0, 10, wall, -4.2, 1.5, 2.0); box(g, 0.15, 3.0, 10, wall, 4.2, 1.5, 2.0);
  box(g, 8.4, 0.14, 0.2, std('#fff', 0.4), 0, 0.07, -2.2); box(g, 8.4, 0.12, 0.2, std('#fff7e8', 0.4), 0, 2.94, -2.2);
  // The ceiling in two halves, and the attic and slate roof over it (opened by the tree).
  const ceil = [-1, 1].map((s) => { const c = new THREE.Group(); c.position.set(s * 2.1, 2.5, 0); g.add(c); box(c, 4.2, 0.12, 10, std('#fff6ea', 0.9), 0, 0, 2.0); c.userData.s = s; return c; });
  const roofL = new THREE.Group(); g.add(roofL);
  const tiles = []; const rt = rng(14);
  for (let i = 0; i < 9; i++) for (let j = 0; j < 10; j++) { const t = box(g, 0.95, 0.09, 0.9, slateMat([1, 1]), -3.8 + i * 0.95, 2.86, -2.2 + j * 0.92); t.userData = { home: t.position.clone(), r: rt(), a: rt(), d: Math.hypot(t.position.x - 0.3, t.position.z + 0.9) }; tiles.push(t); }
  // Furniture: sofa with cushions, TV on a unit with the lights of the show, bookshelf, window with night view and curtains, fireplace with stockings, rug, presents.
  { const sofa = new THREE.Group(); sofa.position.set(-2.4, 0, -1.6); g.add(sofa); rbox(sofa, 2.6, 0.5, 1.0, std('#1fa7a0', 0.85), 0, 0.28, 0, 0.12); rbox(sofa, 2.6, 0.7, 0.25, std('#188f89', 0.85), 0, 0.7, -0.4, 0.1); for (const x of [-1.2, 1.2]) rbox(sofa, 0.25, 0.65, 1.0, std('#188f89', 0.85), x, 0.4, 0, 0.1); for (let k = 0; k < 3; k++) rbox(sofa, 0.42, 0.42, 0.14, std(['#ffd23f', '#e63946', '#fff'][k], 0.9), -0.8 + k * 0.7, 0.62, -0.1, 0.06).rotation.set(-0.2, 0.2 * k - 0.2, 0.15 * k);
    const tv = new THREE.Group(); tv.position.set(2.8, 0, -2.0); g.add(tv); rbox(tv, 1.7, 0.55, 0.5, woodMat('#7a3f19', [1, 1]), 0, 0.28, 0, 0.02); rbox(tv, 1.5, 0.9, 0.06, std('#0f1114', 0.2), 0, 1.15, 0.0, 0.02); put(tv, new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ map: labelTex(256, 144, (c, w, h) => { const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#ff5d8f'); gr.addColorStop(1, '#4a7bff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.beginPath(); c.arc(w / 2, h / 2, 26, 0, TAU); c.fill(); }), toneMapped: false }), 0, 1.15, 0.035, false);
    const bs = new THREE.Group(); bs.position.set(-3.6, 0, 1.2); bs.rotation.y = Math.PI / 2; g.add(bs); rbox(bs, 1.6, 2.2, 0.4, woodMat('#7a3f19', [1, 2]), 0, 1.1, 0, 0.02); for (let q = 0; q < 4; q++) books(bs, -0.7, 0.2 + q * 0.5, 0.05, 12, q + 11, 0.34);
    const win = labelTex(256, 256, (c, w, h) => { const sk = c.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#0b1a5a'); sk.addColorStop(1, '#3a4fb0'); c.fillStyle = sk; c.fillRect(0, 0, w, h); for (let k = 0; k < 40; k++) { c.fillStyle = '#fff'; c.fillRect(Math.random() * w, Math.random() * h * 0.7, 2, 2); } c.fillStyle = '#ffe08a'; c.beginPath(); c.arc(190, 60, 20, 0, TAU); c.fill(); c.fillStyle = '#16204a'; for (let k = 0; k < 6; k++) c.fillRect(k * 44, 170 + (k % 3) * 14, 36, 90); });
    put(g, new THREE.PlaneGeometry(1.7, 1.4), new THREE.MeshBasicMaterial({ map: win, toneMapped: false }), -0.2, 1.5, -2.2, false); for (const [w, h, x, y] of [[1.9, 0.1, 0, 0.74], [1.9, 0.1, 0, -0.74], [0.1, 1.5, -0.9, 0], [0.1, 1.5, 0.9, 0], [0.05, 1.4, 0, 0]]) box(g, w, h, 0.1, std('#fff', 0.35), -0.2 + x, 1.5 + y, -2.18);
    curtain(g, 0.8, 2.2, '#ffd23f', -1.1, 2.6, -2.1); curtain(g, 0.8, 2.2, '#ffd23f', 0.7, 2.6, -2.1);
    // Mantelpiece with hanging stockings.
    box(g, 1.8, 0.1, 0.4, woodMat('#7a3f19'), 3.1, 1.3, -2.1); box(g, 1.6, 1.3, 0.3, brickMat(8, [2, 2]), 3.1, 0.65, -2.15); for (let k = 0; k < 3; k++) { rbox(g, 0.18, 0.4, 0.06, std(['#e63946', '#2a9d8f', '#ffd23f'][k], 0.8), 2.6 + k * 0.5, 1.05, -1.95, 0.03); rbox(g, 0.2, 0.08, 0.07, std('#fff', 0.9), 2.6 + k * 0.5, 1.28, -1.95, 0.03); }
    for (let k = 0; k < 6; k++) rbox(g, 0.4 + (k % 2) * 0.12, 0.3 + (k % 3) * 0.08, 0.4, std(['#e63946', '#2b6fe0', '#ffd23f', '#2a9d8f', '#ff7a00', '#8d3fc4'][k], 0.5), 1.6 + k * 0.3, 0.15 + (k % 3) * 0.04, 0.0 + (k % 2) * 0.5, 0.03).rotation.y = k * 0.4; }
  put(g, new THREE.CircleGeometry(1.9, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 1, map: labelTex(256, 256, (c, w, h) => { c.fillStyle = '#fff6df'; c.fillRect(0, 0, w, h); for (let k = 0; k < 5; k++) { c.strokeStyle = ['#e63946', '#2a9d8f', '#ffd23f', '#2b6fe0', '#e63946'][k]; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, h / 2, 118 - k * 24, 0, TAU); c.stroke(); } }) }), 0.2, 0.012, -0.2, false);
  frame(g, 0.8, 1.0, -4.1, 1.8, -1.0, walesPic, Math.PI / 2, '#ffd23f');
  // The tree: trunk, tiers of needled branches, baubles, tinsel, lights, star.
  const tree = new THREE.Group(); tree.position.set(0.3, 0, -0.9); g.add(tree);
  put(tree, new THREE.CylinderGeometry(0.06, 0.09, 0.4, 10), std('#6b4a30', 0.8), 0, 0.2, 0);
  const green = [std('#1fa04a', 0.75), std('#15803d', 0.75), std('#27b857', 0.75)];
  for (let k = 0; k < 7; k++) { const r = 0.85 - k * 0.11; put(tree, new THREE.ConeGeometry(r, 0.7, 24, 1), green[k % 3], 0, 0.55 + k * 0.4, 0); for (let b = 0; b < 12; b++) { const a = b * TAU / 12 + k, d = r * 0.8; const br = put(tree, new THREE.ConeGeometry(0.1, 0.4, 6), green[(b + k) % 3], Math.cos(a) * d, 0.45 + k * 0.4, Math.sin(a) * d, false); br.rotation.set(Math.sin(a) * 1.3, 0, -Math.cos(a) * 1.3); } }
  const star = put(tree, new THREE.OctahedronGeometry(0.13, 0), std('#ffd23f', 0.3, 0.2, { emissive: '#ffb300', emissiveIntensity: 1.2 }), 0, 3.16, 0); star.scale.set(1, 1.3, 0.4);
  const rb = rng(8);
  for (let k = 0; k < 55; k++) { const h = 0.5 + rb() * 2.4, rad = (0.86 - (h - 0.5) * 0.28) * 0.95, a = rb() * TAU; put(tree, new THREE.SphereGeometry(0.06, 14, 10), phys(['#e63946', '#ffd23f', '#2b6fe0', '#e5e8ec', '#ff7a00'][k % 5], 0.12, { metalness: 0.6, clearcoat: 1 }), Math.cos(a) * rad, h, Math.sin(a) * rad, false); }
  const lights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.04, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffd9a0', toneMapped: false }), 110); lights.frustumCulled = false;
  for (let k = 0; k < 110; k++) { const h = 0.45 + (k / 110) * 2.5, rad = (0.9 - (h - 0.5) * 0.28) * 0.98, a = k * 0.9; const m = new THREE.Matrix4().makeTranslation(Math.cos(a) * rad, h, Math.sin(a) * rad); lights.setMatrixAt(k, m); lights.setColorAt(k, new THREE.Color().setHSL((k * 0.13) % 1, 0.9, 0.62)); }
  tree.add(lights);
  const lamp = new THREE.PointLight('#ffd9a0', 0, 14, 1.2); lamp.position.set(0, 1.8, 1.4); g.add(lamp);
  const lampW = new THREE.PointLight('#ffe9c8', 0, 16, 1.1); lampW.position.set(-1.5, 2.2, 2.0); g.add(lampW);
  return { g, tree, ceil, tiles, star, lights, lamp, lampW, roofL };
}

/* ------------------------------------------------- the lawn (the reindeer herd) --- */

export function buildReindeer() {
  const g = new THREE.Group();
  // A light-up reindeer: a dark tube frame wrapped in warm-white bulbs; unlit it is grey, lit it blazes.
  const body = std('#3c4046', 0.5, 0.5, { emissive: '#ffd890', emissiveIntensity: 0 });
  const wire = body;
  const bulbM = new THREE.MeshBasicMaterial({ color: '#4a4a4a', toneMapped: false });
  const bd = put(g, new THREE.CapsuleGeometry(0.3, 0.62, 8, 18).rotateZ(Math.PI / 2), wire, 0, 0.98, 0); bd.scale.set(1, 0.95, 0.85);
  for (const [x, z] of [[-0.4, -0.15], [-0.4, 0.15], [0.4, -0.15], [0.4, 0.15]]) { put(g, new THREE.CylinderGeometry(0.055, 0.04, 0.82, 10), wire, x, 0.41, z); put(g, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 10), std('#222', 0.7), x, 0.04, z); }
  const neck = put(g, new THREE.CylinderGeometry(0.11, 0.17, 0.62, 12), wire, 0.62, 1.32, 0); neck.rotation.z = -0.55;
  const head = put(g, new THREE.SphereGeometry(0.18, 18, 12), wire, 0.86, 1.64, 0); head.scale.set(1.45, 1, 0.9);
  const nose = put(g, new THREE.SphereGeometry(0.065, 12, 10), std('#e4002b', 0.3, 0, { emissive: '#ff2a2a', emissiveIntensity: 0 }), 1.08, 1.6, 0);
  for (const z of [-0.1, 0.1]) { const a = put(g, new THREE.CylinderGeometry(0.016, 0.024, 0.55, 8), wire, 0.8, 1.92, z * 1.5); a.rotation.set(z * 2.5, 0, 0.3); for (const dz of [0.1, 0.2, 0.3]) { const b = put(g, new THREE.CylinderGeometry(0.012, 0.018, 0.28, 8), wire, 0.86 + dz * 0.1, 2.0 + dz * 0.5, z * 1.5 + Math.sign(z) * dz * 0.9); b.rotation.set(Math.sign(z) * 0.9, 0, 0.5); } }
  // Bulbs wound round the body, legs, neck and antlers.
  const ring = (cx, cy, cz, rx, ry, n, rotY = 0) => { for (let k = 0; k < n; k++) { const a = k * TAU / n; const bl = put(g, new THREE.SphereGeometry(0.035, 6, 5), bulbM, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cz, false); bl.userData.noAO = true; } };
  for (const z of [-0.26, 0.26]) ring(0, 0.98, z, 0.52, 0.3, 16);
  for (let k = 0; k < 8; k++) for (const [x, z] of [[-0.4, -0.2], [-0.4, 0.2], [0.4, -0.2], [0.4, 0.2]]) { const bl = put(g, new THREE.SphereGeometry(0.03, 6, 5), bulbM, x, 0.1 + k * 0.1, z * 0.95, false); bl.userData.noAO = true; }
  for (let k = 0; k < 7; k++) { const bl = put(g, new THREE.SphereGeometry(0.032, 6, 5), bulbM, 0.45 + k * 0.07, 1.1 + k * 0.1, 0.17, false); bl.userData.noAO = true; }
  for (const z of [-0.15, 0.15]) for (let k = 0; k < 8; k++) { const bl = put(g, new THREE.SphereGeometry(0.028, 6, 5), bulbM, 0.8 + k * 0.025, 1.85 + k * 0.07, z * 1.6 + Math.sign(z) * k * 0.03, false); bl.userData.noAO = true; }
  g.userData = { body, nose, bulb: bulbM };
  return g;
}

export function buildLawn(parent) {
  const g = new THREE.Group(); g.position.x = SET.lawn; parent.add(g);
  const grass = new THREE.MeshStandardMaterial({ color: '#17482a', roughness: 0.95, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); for (let k = 0; k < 6000; k++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? '0,60,0' : '255,255,200'},${0.06 + Math.random() * 0.1})`; c.fillRect(Math.random() * w, Math.random() * h, 1.5, 4); } }, { repeat: [24, 20] }) });
  box(g, 120, 0.2, 90, grass, 0, -0.1, 0).castShadow = false;
  // The front of the house: bright brick, white-framed windows with curtains, a wreath on the red door, roofline lights.
  const front = new THREE.Group(); front.position.set(0, 0, -9); g.add(front);
  box(front, 12, 6.4, 0.3, brickMat(10, [4, 3]), 0, 3.2, 0);
  const roof = box(front, 12.8, 0.3, 4.6, slateMat([8, 3]), 0, 6.7, -1.4); roof.rotation.x = 0.4; box(front, 12.6, 0.3, 0.5, std('#fff7e8', 0.6), 0, 6.4, 0.2);
  const warm = std('#ffe2a0', 0.3, 0, { emissive: '#ffcf80', emissiveIntensity: 1.2 });
  for (const [x, y] of [[-3.4, 4.4], [3.4, 4.4], [-3.4, 1.9], [3.4, 1.9]]) { rbox(front, 1.8, 1.9, 0.12, std('#ffffff', 0.35), x, y, 0.2, 0.02); box(front, 1.55, 1.65, 0.06, warm, x, y, 0.26); box(front, 0.06, 1.65, 0.08, std('#fff', 0.35), x, y, 0.3); box(front, 1.55, 0.06, 0.08, std('#fff', 0.35), x, y, 0.3); box(front, 2.0, 0.1, 0.3, std('#e7e1d3', 0.6), x, y - 1.02, 0.35); box(front, 0.4, 1.7, 0.05, std('#f7e9c8', 0.9), x - 0.65, y, 0.34); box(front, 0.4, 1.7, 0.05, std('#f7e9c8', 0.9), x + 0.65, y, 0.34); }
  rbox(front, 1.4, 2.5, 0.14, phys('#c1121f', 0.3, { clearcoat: 0.7 }), 0, 1.25, 0.2, 0.03); const wr = put(front, new THREE.TorusGeometry(0.28, 0.07, 10, 28), std('#1f8f4a', 0.7), 0, 1.7, 0.32); for (let k = 0; k < 5; k++) sph(front, 0.04, std('#ff2a2a', 0.3), Math.cos(k * 1.3) * 0.28, 1.7 + Math.sin(k * 1.3) * 0.28, 0.4, false);
  box(front, 3.0, 0.2, 1.3, std('#d7d2c6', 0.8), 0, 0.1, 0.9);
  const eaves = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff0c8', toneMapped: false }), 60); eaves.frustumCulled = false;
  for (let k = 0; k < 60; k++) { eaves.setMatrixAt(k, new THREE.Matrix4().makeTranslation(-6 + k * 0.2, 6.35 - Math.sin((k % 15) / 14 * Math.PI) * 0.15, 0.55)); eaves.setColorAt(k, new THREE.Color().setHSL((k * 0.17) % 1, 0.9, 0.62)); } front.add(eaves);
  // The path, hedges, a garden wall, lamp posts, neighbours' houses either side, trees with lights.
  put(g, new THREE.PlaneGeometry(2.2, 17).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ roughness: 0.85, map: tex(128, 256, (c, w, h) => { c.fillStyle = '#9a958a'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 3; x++) { c.fillStyle = `hsl(35,8%,${68 + Math.random() * 8}%)`; c.fillRect(x * 42 + 2, y * 32 + 2, 38, 28); } }) }), 0, 0.03, -0.5, false);
  const hedge = std('#1f7a38', 0.9); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) put(g, new THREE.IcosahedronGeometry(0.85, 1), hedge, s * (2.4 + k * 1.2), 0.6, 1.2 - k * 0.0, true).scale.set(1.3, 0.85, 1);
  for (const s of [-1, 1]) { const n = new THREE.Group(); n.position.set(s * 17, 0, -10); g.add(n); box(n, 9, 6, 7, brickMat(14 + s * 4, [3, 2]), 0, 3, 0); const r2 = box(n, 9.6, 0.3, 4.2, slateMat([8, 3]), 0, 6.5, 0); r2.rotation.x = 0.4; for (const [x, y] of [[-2.2, 4], [2.2, 4], [-2.2, 1.7], [2.2, 1.7]]) box(n, 1.3, 1.5, 0.1, warm, x, y, 3.55); }
  const rr = rng(2);
  for (const x of [-10, 10, -22, 24, -28, 30]) { const t = new THREE.Group(); t.position.set(x, 0, -3 + rr() * 5); g.add(t); put(t, new THREE.CylinderGeometry(0.2, 0.3, 3.4, 8), std('#4a3a2e', 0.9), 0, 1.7, 0); for (let k = 0; k < 7; k++) { const b = put(t, new THREE.IcosahedronGeometry(1.6 + rr() * 0.6, 1), std('#1e8a3e', 0.85), (rr() - 0.5) * 2.4, 3.8 + rr() * 1.4, (rr() - 0.5) * 2.4); b.scale.y = 0.9; for (let q = 0; q < 6; q++) { const bl = put(t, new THREE.SphereGeometry(0.07, 6, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHSL(rr(), 0.9, 0.62), toneMapped: false }), (rr() - 0.5) * 3.4, 3.2 + rr() * 2.4, (rr() - 0.5) * 3.4, false); bl.userData.noAO = true; } } }
  for (const x of [-7, 7, -14, 14]) { const l = new THREE.Group(); l.position.set(x, 0, 6); g.add(l); put(l, new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8), steel('#3a3f45', 0.4), 0, 2.2, 0); put(l, new THREE.SphereGeometry(0.22, 12, 8), std('#fff2cf', 0.3, 0, { emissive: '#ffd680', emissiveIntensity: 2.5 }), 0, 4.5, 0, false); }
  // The herd.
  const herd = [], r = rng(31);
  const places = [];
  for (let k = 0; k < 14; k++) { const row = k < 5 ? 0 : k < 10 ? 1 : 2; const n = row === 2 ? 4 : 5; const idx = row === 0 ? k : row === 1 ? k - 5 : k - 10; places.push([(idx - (n - 1) / 2) * 2.3 + (row === 1 ? 0.6 : 0), 3.6 - row * 3.4, -0.3 - row * 0.2 + (r() - 0.5) * 0.3]); }
  places.forEach(([x, z, ry], k) => { const d = buildReindeer(); d.position.set(x, 0, z + 2.0); d.rotation.y = Math.PI / 2 + (r() - 0.5) * 0.5 + (x < 0 ? 0.35 : -0.35); d.scale.setScalar(1.35 + r() * 0.15); g.add(d); const glowM = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW(), color: '#ffe2a0', transparent: true, depthWrite: false, opacity: 0 })); glowM.scale.set(4.2, 4.2, 1); glowM.position.set(x, 1.2, z + 2.0); glowM.userData.noAO = true; g.add(glowM); const pool = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: GLOW(), color: '#ffd890', transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending, toneMapped: false })); pool.position.set(x, 0.05, z + 2.0); pool.userData.noAO = true; g.add(pool); herd.push({ d, glow: glowM, pool, k }); });
  const lamp = new THREE.PointLight('#ffe2b0', 0, 50, 1.1); lamp.position.set(0, 8, 8); g.add(lamp);
  const lamp2 = new THREE.PointLight('#ffd9a0', 0, 36, 1.2); lamp2.position.set(0, 3, -2); g.add(lamp2);
  return { g, herd, lamp, lamp2, front };
}
let _glow; function GLOW() { return _glow ??= tex(128, 128, (c, w, h) => { const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,230,170,.95)'); gr.addColorStop(0.35, 'rgba(255,215,140,.4)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }); }
