/*
 * The one place in HEXAVO #3 (the daily puzzle): a pale maple sewing table, as in Quiltdoku itself, in metres, the
 * table top at y 0. On it: spools, pins, a pincushion, a thimble, buttons, fabric squares, a folded quilt; and the
 * story's own things: phones (generic, no maker's design), a tablet, a tear-off calendar, the seed tag, a magnifier.
 *
 * The board on the phones is drawn here in Quiltdoku's style (fabric patches, cream stitching, ivory buttons with
 * numbers) so it can be animated; the real game is shown from its own screenshots (qd-*.png) at the end.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { metal, turned } from './real.js';

const TAU = Math.PI * 2;
const FONT = 'Montserrat, "Arial Rounded MT Bold", "Helvetica Neue", sans-serif';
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

/* ------------------------------------------------------------------ the board --- */

/** Two 6x6 answers: [row, col, rows, cols, buttonRow, buttonCol]. The second is the "other device" board. */
export const TILING_A = [[0, 0, 2, 2, 1, 0], [0, 2, 1, 4, 0, 4], [1, 2, 2, 2, 2, 3], [1, 4, 3, 2, 2, 5], [2, 0, 3, 1, 3, 0], [2, 1, 2, 1, 2, 1], [3, 2, 1, 2, 3, 2], [4, 1, 2, 3, 5, 2], [4, 4, 2, 2, 4, 4], [5, 0, 1, 1, 5, 0]];
export const TILING_B = [[0, 0, 1, 3, 0, 1], [0, 3, 2, 3, 1, 4], [1, 0, 3, 2, 2, 0], [1, 2, 2, 1, 1, 2], [2, 3, 1, 2, 2, 4], [2, 5, 4, 1, 4, 5], [3, 2, 1, 3, 3, 3], [4, 0, 2, 3, 5, 1], [4, 3, 2, 2, 4, 3]];
const FABRICS = ['#c9734a', '#8a5a9c', '#e3b23c', '#5f9e7a', '#6f9fc9', '#d98c9c', '#b5651d', '#7a8fb8', '#c9a227', '#9c6b4a'];
const PRINTS = ['gingham', 'dots', 'plain', 'stripes', 'sprig', 'plain', 'check', 'dots', 'stripes', 'plain'];

function fabric(g, x, y, w, h, colour, print, k) {
  g.save(); rr(g, x, y, w, h, 10); g.clip();
  g.fillStyle = colour; g.fillRect(x, y, w, h);
  g.globalAlpha = 0.22; g.fillStyle = '#ffffff'; g.strokeStyle = '#ffffff'; g.lineWidth = 3;
  if (print === 'gingham' || print === 'check') { for (let i = 0; i < w; i += 18) g.fillRect(x + i, y, 8, h); for (let j = 0; j < h; j += 18) g.fillRect(x, y + j, w, 8); }
  else if (print === 'dots') { for (let j = 8; j < h; j += 20) for (let i = 8 + ((j / 20) % 2) * 10; i < w; i += 20) { g.beginPath(); g.arc(x + i, y + j, 3, 0, TAU); g.fill(); } }
  else if (print === 'stripes') { for (let i = 0; i < w; i += 16) g.fillRect(x + i, y, 6, h); }
  else if (print === 'sprig') { for (let j = 14; j < h; j += 30) for (let i = 14 + (k % 2) * 8; i < w; i += 30) { g.beginPath(); g.arc(x + i, y + j, 4, 0, TAU); g.fill(); g.fillRect(x + i - 1, y + j + 3, 2, 8); } }
  g.globalAlpha = 1; g.restore();
  // Cream stitching just inside the edge.
  g.setLineDash([9, 7]); g.strokeStyle = 'rgba(255,248,230,.9)'; g.lineWidth = 3; rr(g, x + 9, y + 9, w - 18, h - 18, 6); g.stroke(); g.setLineDash([]);
}
function button(g, cx, cy, r, text, glow = 0) {
  if (glow) { g.fillStyle = `rgba(255,214,102,${0.7 * glow})`; g.beginPath(); g.arc(cx, cy, r * 1.6, 0, TAU); g.fill(); }
  const grad = g.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r);
  grad.addColorStop(0, '#fffdf6'); grad.addColorStop(1, '#e9dfc9');
  g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(120,95,60,.45)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = '#4a3a2a'; g.font = `800 ${Math.round(r * 1.1)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cx, cy + 1);
}
/**
 * The board: `tiling`, `placed` patches of it sewn (0..n, fractional = the last one dropping in), the buttons always
 * shown; `alt` 0..1 shows a second answer as red dashed outlines; `fixed` 0..1 the clue that settles it, glowing.
 */
export function drawBoard(g, x, y, size, { tiling = TILING_A, placed = 99, alt = 0, fixed = 0, palette = 0 } = {}) {
  const cell = size / 6, pad = 6;
  g.fillStyle = '#b5532f'; rr(g, x - 14, y - 14, size + 28, size + 28, 18); g.fill();
  g.fillStyle = '#f3ead8'; rr(g, x - 4, y - 4, size + 8, size + 8, 10); g.fill();
  g.strokeStyle = 'rgba(160,140,110,.35)'; g.lineWidth = 1.5;
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + i * cell, y); g.lineTo(x + i * cell, y + size); g.stroke(); g.beginPath(); g.moveTo(x, y + i * cell); g.lineTo(x + size, y + i * cell); g.stroke(); }
  tiling.forEach(([r, c, h, w], k) => {
    const shown = Math.min(1, Math.max(0, placed - k));
    if (shown <= 0) return;
    const s = 0.7 + 0.3 * shown;
    const px = x + c * cell + pad, py = y + r * cell + pad, pw = w * cell - pad * 2, ph = h * cell - pad * 2;
    g.save(); g.globalAlpha = shown; g.translate(px + pw / 2, py + ph / 2); g.scale(s, s); g.translate(-(px + pw / 2), -(py + ph / 2));
    fabric(g, px, py, pw, ph, FABRICS[(k + palette * 3) % FABRICS.length], PRINTS[(k + palette) % PRINTS.length], k);
    g.restore();
  });
  tiling.forEach(([r, c, h, w, br, bc], k) => button(g, x + (bc + 0.5) * cell, y + (br + 0.5) * cell, cell * 0.24, String(h * w), k === 2 ? fixed : 0));
  if (alt > 0) {
    // A second way to cut the same two patches: the 2x2 and the 1x2 swapped round.
    g.save(); g.globalAlpha = alt; g.setLineDash([10, 8]); g.strokeStyle = '#e63946'; g.lineWidth = 7;
    rr(g, x + 2 * cell + 4, y + cell + 4, 2 * cell - 8, cell - 8, 8); g.stroke();
    rr(g, x + 2 * cell + 4, y + 2 * cell + 4, 2 * cell - 8, 2 * cell - 8, 8); g.stroke();
    g.setLineDash([]); g.restore();
  }
}

/** A phone screen in the game's colours: header, the board, a bottom bar. */
function drawScreen(g, w, h, { mode = 'board', ...opts }) {
  g.fillStyle = '#efe2c8'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#1c1f2b'; g.beginPath(); g.arc(w / 2, 30, 11, 0, TAU); g.fill();
  if (mode === 'blank') {
    g.fillStyle = '#6b5a45'; g.font = `700 34px ${FONT}`; g.textAlign = 'center'; g.fillText('Making today\'s puzzle…', w / 2, h / 2);
    return;
  }
  g.fillStyle = '#fbf6ea'; rr(g, 24, 70, w - 48, 96, 26); g.fill();
  g.fillStyle = '#c9542f'; rr(g, 38, 84, 68, 68, 16); g.fill();
  g.fillStyle = '#fff'; g.font = `800 26px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('6×6', 72, 119);
  g.fillStyle = '#3b2f24'; g.textAlign = 'left'; g.font = `800 38px ${FONT}`; g.fillText('Daily patch', 124, 106);
  g.fillStyle = '#8a7660'; g.font = `600 26px ${FONT}`; g.fillText(opts.date ?? 'Sat 7 Nov', 124, 140);
  drawBoard(g, 50, 250, w - 100, opts);
  g.fillStyle = '#e3b23c'; rr(g, 70, h - 170, w - 140, 84, 42); g.fill();
  g.fillStyle = '#4a3a2a'; g.font = `800 32px ${FONT}`; g.textAlign = 'center'; g.fillText('Hint', w / 2, h - 127);
}

/* ------------------------------------------------------------------ the table --- */

/** Light maple, long boards running left to right. */
function maple() {
  const r = rng(31);
  const map = ctex(1024, 1024, (c, w, h) => {
    const planks = 4, ph = h / planks;
    for (let k = 0; k < planks; k++) {
      c.fillStyle = `rgb(${[[226, 196, 156], [220, 188, 146], [230, 202, 162], [222, 192, 150]][k]})`; c.fillRect(0, k * ph, w, ph);
      for (let i = 0; i < 60; i++) {
        const y = k * ph + r() * ph, a = 0.03 + r() * 0.06;
        c.strokeStyle = r() < 0.7 ? `rgba(150,105,60,${a})` : `rgba(255,240,215,${a})`; c.lineWidth = 0.6 + r() * 2;
        c.beginPath(); c.moveTo(0, y); const f = 0.002 + r() * 0.004, amp = 1 + r() * 3, o = r() * 6;
        for (let x = 0; x <= w; x += 16) c.lineTo(x, y + Math.sin(x * f + o) * amp);
        c.stroke();
      }
      c.fillStyle = 'rgba(120,85,50,.35)'; c.fillRect(0, k * ph, w, 2);
    }
  }, [5, 2]);
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3 });
}

export function buildTable() {
  const g = new THREE.Group();
  put(g, rbox(2.4, 0.05, 1.4, 0.01), maple(), 0, -0.025, -0.25);
  put(g, new THREE.PlaneGeometry(8, 6).rotateX(-Math.PI / 2), std('#6b5546', { roughness: 0.85 }), 0, -0.75, 0, { cast: false });
  // A warm wall behind, a window's light on it.
  put(g, new THREE.PlaneGeometry(6, 3), std('#efe0cb', { roughness: 0.95 }), 0, 0.8, -1.0, { cast: false });
  put(g, new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4dc').multiplyScalar(1.05), toneMapped: false }), 0.55, 0.65, -0.995, { cast: false });
  const r = rng(7);
  // Spools of thread.
  [['#c9542f', -0.32, -0.32], ['#5f9e7a', -0.26, -0.4], ['#e3b23c', 0.34, -0.36], ['#8a5a9c', 0.4, -0.27]].forEach(([c, x, z]) => {
    const s = new THREE.Group(); s.position.set(x, 0, z); g.add(s);
    put(s, new THREE.CylinderGeometry(0.022, 0.022, 0.006, 24), std('#e8d3b0', { roughness: 0.5 }), 0, 0.003, 0);
    put(s, new THREE.CylinderGeometry(0.018, 0.018, 0.038, 24), std(c, { roughness: 0.8 }), 0, 0.025, 0);
    put(s, new THREE.CylinderGeometry(0.022, 0.022, 0.006, 24), std('#e8d3b0', { roughness: 0.5 }), 0, 0.047, 0);
  });
  // A tomato pincushion with pins.
  const pc = new THREE.Group(); pc.position.set(-0.36, 0, -0.12); g.add(pc);
  put(pc, new THREE.SphereGeometry(0.04, 24, 16).scale(1, 0.7, 1), phys('#d1453b', { roughness: 0.7, sheen: 0.5 }), 0, 0.026, 0);
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; const p = new THREE.Group(); p.position.set(Math.cos(a) * 0.022, 0.045, Math.sin(a) * 0.022); p.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); pc.add(p); put(p, new THREE.CylinderGeometry(0.0007, 0.0007, 0.03, 6), metal('#d9dde3', 0.2), 0, 0.012, 0, { cast: false }); put(p, new THREE.SphereGeometry(0.004, 10, 8), phys(['#e3b23c', '#6f9fc9', '#ffffff', '#5f9e7a'][k % 4], { roughness: 0.2, clearcoat: 1 }), 0, 0.028, 0); }
  // A thimble.
  put(g, turned([[0, 0.022], [0.009, 0.021], [0.011, 0.012], [0.012, 0], [0, 0]], 24), metal('#c9ccd0', 0.25), 0.3, 0, -0.08);
  // Buttons scattered about.
  const btnTex = ctex(64, 64, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(0,0,0,.45)'; for (const [x, y] of [[24, 24], [40, 24], [24, 40], [40, 40]]) { c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill(); } });
  for (let k = 0; k < 9; k++) {
    const x = (r() - 0.5) * 0.9, z = -0.5 + r() * 0.15;
    put(g, new THREE.CylinderGeometry(0.009 + r() * 0.006, 0.009 + r() * 0.006, 0.003, 20), std(['#e3b23c', '#5f9e7a', '#c9542f', '#f3ead8', '#6f9fc9'][k % 5], { map: btnTex, roughness: 0.35 }), x, 0.0015, z, { ry: r() * 3 });
  }
  // Fabric squares and a folded quilt at the back.
  [[-0.2, -0.55, '#d98c9c', 0.2], [0.18, -0.6, '#6f9fc9', -0.3], [0.0, -0.66, '#e3b23c', 0.1]].forEach(([x, z, c, ry]) => put(g, new THREE.BoxGeometry(0.16, 0.002, 0.16), std(c, { roughness: 0.9 }), x, 0.001, z, { ry }));
  const quilt = new THREE.Group(); quilt.position.set(-0.05, 0, -0.78); g.add(quilt);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) put(quilt, new THREE.BoxGeometry(0.1, 0.022, 0.08), std(FABRICS[(i + k * 3) % FABRICS.length], { roughness: 0.9 }), -0.15 + i * 0.1, 0.011 + k * 0.023, 0);
  return g;
}

/* ------------------------------------------------------------------ the devices --- */

/** A generic phone lying screen up: show(state) draws the board screen; image(tex) shows a real screenshot instead. */
export function buildPhone({ tablet = false } = {}) {
  const g = new THREE.Group();
  const W = tablet ? 0.16 : 0.0725, D = tablet ? 0.23 : 0.148;
  put(g, rbox(W, 0.008, D, tablet ? 0.014 : 0.009), metal(tablet ? '#b8bcc4' : '#3b4048', 0.35), 0, 0.004, 0);
  put(g, rbox(W - 0.0015, 0.0012, D - 0.0015, 0.0085), phys('#050608', { roughness: 0.08, clearcoat: 1 }), 0, 0.0083, 0, { cast: false });
  const screen = liveTexture(540, Math.round(540 * (D - 0.008) / (W - 0.006)), drawScreen);
  const mat = new THREE.MeshStandardMaterial({ map: screen.texture, emissive: '#ffffff', emissiveMap: screen.texture, emissiveIntensity: 0.32, roughness: 0.12 });
  put(g, new THREE.PlaneGeometry(W - 0.006, D - 0.008).rotateX(-Math.PI / 2), mat, 0, 0.0091, 0, { cast: false });
  g.show = (state) => { mat.map = screen.texture; mat.emissiveMap = screen.texture; screen.set(state); };
  g.image = (tex) => { if (mat.map !== tex) { mat.map = tex; mat.emissiveMap = tex; mat.needsUpdate = true; } };
  g.size = [W, D];
  return g;
}

/** A tear-off desk calendar, standing, showing a date. */
export function buildCalendar(day = 'SAT', date = '7', month = 'NOV') {
  const g = new THREE.Group();
  const page = ctex(400, 440, (c, w, h) => {
    c.fillStyle = '#fffdf7'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#c9542f'; c.fillRect(0, 0, w, 110);
    c.fillStyle = '#fff'; c.font = `800 64px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(month, w / 2, 58);
    c.fillStyle = '#3b2f24'; c.font = `900 210px ${FONT}`; c.fillText(date, w / 2, 265);
    c.fillStyle = '#8a7660'; c.font = `700 52px ${FONT}`; c.fillText(day, w / 2, 395);
  });
  put(g, rbox(0.1, 0.11, 0.035, 0.006), std('#3b2f24', { roughness: 0.5 }), 0, 0.055, -0.004, { rx: -0.2 });
  put(g, new THREE.PlaneGeometry(0.09, 0.099), std('#ffffff', { map: page, roughness: 0.8 }), 0, 0.058, 0.0145, { rx: -0.2, cast: false });
  for (const x of [-0.025, 0.025]) put(g, new THREE.TorusGeometry(0.006, 0.0012, 8, 16), metal('#c9ccd0', 0.2), x, 0.111, 0.002, { ry: Math.PI / 2 });
  return g;
}

/** The seed: a paper tag on a red thread, carrying the long number. */
export function buildSeedTag(number) {
  const g = new THREE.Group();
  const tex = ctex(640, 260, (c, w, h) => {
    c.fillStyle = '#fff8e6'; c.beginPath(); c.moveTo(60, 0); c.lineTo(w, 0); c.lineTo(w, h); c.lineTo(60, h); c.lineTo(0, h / 2); c.closePath(); c.fill();
    c.strokeStyle = '#c9542f'; c.lineWidth = 8; c.stroke();
    c.fillStyle = '#c9542f'; c.beginPath(); c.arc(52, h / 2, 14, 0, TAU); c.fill();
    c.fillStyle = '#8a7660'; c.font = `700 40px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SEED', w / 2 + 30, 62);
    c.fillStyle = '#3b2f24'; c.font = `900 78px ${FONT}`; c.fillText(number, w / 2 + 30, 160);
  });
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, roughness: 0.8 });
  put(g, new THREE.PlaneGeometry(0.1, 0.041), m, 0, 0, 0, { cast: false });
  g.material = m;
  return g;
}

/** A magnifying glass, lens towards -y. */
export function buildMagnifier() {
  const g = new THREE.Group();
  put(g, new THREE.TorusGeometry(0.035, 0.005, 12, 40).rotateX(Math.PI / 2), metal('#c9a227', 0.3), 0, 0, 0);
  put(g, new THREE.CylinderGeometry(0.034, 0.034, 0.002, 40), phys('#dff3ff', { transparent: true, opacity: 0.25, roughness: 0.02, clearcoat: 1 }), 0, 0, 0, { cast: false });
  put(g, new THREE.CylinderGeometry(0.006, 0.007, 0.07, 14).rotateZ(Math.PI / 2), std('#5a3a24', { roughness: 0.5 }), 0.072, 0, 0);
  return g;
}
