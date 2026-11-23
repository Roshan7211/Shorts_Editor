/*
 * HEXAVO shortcut #1: a desk at dusk, in metres, desk top at y 0. A chunky keyboard with cream and grey keycaps (front
 * edge at z 0.2), a monitor behind it showing a made-up browser, a mug, a plant, a lamp. Nothing is a real brand: no
 * Apple, Microsoft or browser logo; the browser and its tabs are invented.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { makeNoise, metal, normalMap, roughMap, turned } from './real.js';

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
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
function ctex(w, h, draw, repeat = null) {
  const t = canvasTexture(w, h, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

/* ------------------------------------------------------------------ the desk --- */

export function buildDesk() {
  const g = new THREE.Group();
  const n = makeNoise(5);
  const walnut = ctex(1024, 512, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const grain = Math.sin((y / h) * 60 + n(x / w * 0.3, y / h, 4, 4) * 10) * 0.5 + 0.5;
      const m = 0.7 + grain * 0.18 + n(x / w, y / h, 5, 6) * 0.25;
      const i = (y * w + x) * 4; img.data[i] = 104 * m; img.data[i + 1] = 66 * m; img.data[i + 2] = 42 * m; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, [2, 1]);
  put(g, rbox(1.8, 0.04, 0.9, 0.01), phys('#ffffff', { map: walnut, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25, normalMap: normalMap(256, (u, v) => n(u * 0.3, v * 3, 3, 8) * 0.4, 1, [2, 1]), normalScale: new THREE.Vector2(0.15, 0.15) }), 0, -0.02, -0.1);
  // A felt desk mat under the keyboard.
  put(g, rbox(0.62, 0.003, 0.3, 0.02), phys('#2c3440', { roughness: 0.95, sheen: 0.6, sheenColor: new THREE.Color('#5b6b80') }), -0.02, 0.0015, 0.12);
  // The wall behind: warm plaster, a framed print, the lamp's pool of light on it.
  put(g, new THREE.PlaneGeometry(4, 2.4), std('#3b3a44', { roughness: 0.95 }), 0, 0.9, -0.62, { cast: false });
  const print = ctex(512, 640, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f4a261'); gr.addColorStop(0.55, '#e76f51'); gr.addColorStop(1, '#264653'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,240,210,.85)'; c.beginPath(); c.arc(w * 0.6, h * 0.42, 70, 0, TAU); c.fill(); c.fillStyle = '#1d3a44'; c.beginPath(); c.moveTo(0, h * 0.75); c.lineTo(w * 0.35, h * 0.5); c.lineTo(w * 0.7, h * 0.72); c.lineTo(w, h * 0.6); c.lineTo(w, h); c.lineTo(0, h); c.fill(); });
  put(g, new THREE.BoxGeometry(0.34, 0.42, 0.02), std('#1a1a1a', { roughness: 0.5 }), -0.62, 0.62, -0.6);
  put(g, new THREE.PlaneGeometry(0.3, 0.38), std('#ffffff', { map: print, roughness: 0.8 }), -0.62, 0.62, -0.589, { cast: false });
  // Mug of coffee.
  const mug = new THREE.Group(); mug.position.set(0.3, 0, 0.1); g.add(mug);
  put(mug, turned([[0, 0], [0.04, 0], [0.042, 0.004], [0.042, 0.1], [0.038, 0.1], [0.038, 0.008], [0, 0.008]], 40), phys('#e9e4da', { roughness: 0.25, clearcoat: 0.6 }));
  put(mug, new THREE.CylinderGeometry(0.037, 0.037, 0.002, 32), phys('#3b2414', { roughness: 0.15, clearcoat: 1 }), 0, 0.085, 0);
  put(mug, new THREE.TorusGeometry(0.024, 0.006, 10, 24, Math.PI), phys('#e9e4da', { roughness: 0.25 }), 0.042, 0.05, 0, { rz: -Math.PI / 2 });
  // Plant in a pot, back left.
  const plant = new THREE.Group(); plant.position.set(-0.48, 0, -0.32); g.add(plant);
  put(plant, turned([[0, 0], [0.07, 0], [0.085, 0.13], [0, 0.13]], 32), phys('#c9734a', { roughness: 0.8 }));
  const r = rng(9);
  for (let k = 0; k < 16; k++) { const a = r() * TAU, tilt = 0.3 + r() * 0.6; put(plant, new THREE.SphereGeometry(0.06, 12, 8).scale(0.3, 1.8, 0.08), std(k % 3 ? '#3f8f4f' : '#5aa35d', { roughness: 0.6 }), Math.cos(a) * 0.03, 0.2, Math.sin(a) * 0.03, { ry: -a, rz: Math.cos(a) * tilt, rx: Math.sin(a) * tilt }); }
  // A desk lamp on the right, its head lit.
  const lampG = new THREE.Group(); lampG.position.set(0.55, 0, -0.3); g.add(lampG);
  put(lampG, new THREE.CylinderGeometry(0.07, 0.08, 0.02, 32), metal('#1f1f22', 0.4), 0, 0.01, 0);
  put(lampG, new THREE.CylinderGeometry(0.008, 0.008, 0.42, 12), metal('#1f1f22', 0.4), 0, 0.22, 0, { rz: 0.25 });
  put(lampG, turned([[0.01, 0], [0.06, -0.02], [0.08, -0.09], [0.075, -0.09], [0.055, -0.025], [0.008, 0.005]], 32), metal('#1f1f22', 0.35), -0.1, 0.44, 0.02, { rz: -0.5 });
  put(lampG, new THREE.SphereGeometry(0.02, 16, 10), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffd59a', emissiveIntensity: 2.5 }), -0.06, 0.4, 0.02, { cast: false });
  return g;
}

/* ------------------------------------------------------------------ the keyboard --- */

const U = 0.0195;
const MAC = { fn: 'fn', control: 'control', option: 'option', command: 'command', rcommand: 'command', roption: 'option' };
const WIN = { fn: 'Fn', control: 'Ctrl', option: 'Win', command: 'Alt', rcommand: 'Alt', roption: 'Ctrl' };
const SYMBOL = { command: '⌘', option: '⌥', control: '⌃', shift: '⇧', rshift: '⇧' };

function legend(text, sym, dark, small) {
  return ctex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = dark ? 'rgba(255,255,255,.92)' : 'rgba(40,36,32,.9)';
    c.textBaseline = 'middle';
    if (sym) {
      c.textAlign = 'right'; c.font = `500 64px ${FONT}`; c.fillText(sym, w - 22, 56);
      c.textAlign = 'left'; c.font = `600 ${small ? 44 : 48}px ${FONT}`; c.fillText(text, 22, h - 50);
    } else if (text.length === 1) {
      c.textAlign = 'center'; c.font = `600 112px ${FONT}`; c.fillText(text, w / 2, h / 2 + 6);
    } else {
      c.textAlign = 'left'; c.font = `600 ${text.length > 6 ? 40 : 48}px ${FONT}`; c.fillText(text, 22, h - 50);
    }
  });
}

/**
 * The keyboard. Returns {group, keys, press(name, p), layout(p)}: `press` sinks a key by p (0..1) and lights it;
 * `layout(p)` flips the bottom-row caps over, Mac legends to Windows ones, as a wave across the row.
 */
export function buildKeyboard() {
  const g = new THREE.Group();
  g.position.set(-0.02, 0.003, 0.12);
  g.rotation.x = 0.07;
  const W = 15 * U + 0.026, D = 5 * U + 0.026;
  put(g, rbox(W, 0.022, D, 0.008), phys('#2b2d33', { roughness: 0.35, metalness: 0.6, clearcoat: 0.3 }), 0, 0.011, 0);
  put(g, rbox(W - 0.012, 0.004, D - 0.012, 0.004), std('#15161a', { roughness: 0.8 }), 0, 0.0215, 0);
  const cream = phys('#ece5d6', { roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const grey = phys('#7d828c', { roughness: 0.5, clearcoat: 0.15, clearcoatRoughness: 0.5 });
  const rows = [
    [['`'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7'], ['8'], ['9'], ['0'], ['-'], ['='], ['delete', 2, 'g']],
    [['tab', 1.5, 'g'], ['Q'], ['W'], ['E'], ['R'], ['T'], ['Y'], ['U'], ['I'], ['O'], ['P'], ['['], [']'], ['\\', 1.5]],
    [['caps', 1.75, 'g'], ['A'], ['S'], ['D'], ['F'], ['G'], ['H'], ['J'], ['K'], ['L'], [';'], ["'"], ['return', 2.25, 'g']],
    [['shift', 2.25, 'g'], ['Z'], ['X'], ['C'], ['V'], ['B'], ['N'], ['M'], [','], ['.'], ['/'], ['rshift', 2.75, 'g']],
    [['fn', 1, 'g'], ['control', 1, 'g'], ['option', 1, 'g'], ['command', 1.25, 'g'], ['space', 5.5], ['rcommand', 1.25, 'g'], ['roption', 1, 'g'], ['◀', 1, 'g'], ['▲▼', 1, 'g'], ['▶', 1, 'g']],
  ];
  const keys = {};
  const capH = 0.0105, gap = 0.0018;
  rows.forEach((row, j) => {
    let x = -W / 2 + 0.013;
    const z = -D / 2 + 0.013 + (j + 0.5) * U;
    row.forEach(([name, size = 1, kind]) => {
      const w = size * U;
      const dark = kind === 'g';
      const holder = new THREE.Group(); holder.position.set(x + w / 2, 0.0235, z); g.add(holder);
      // A sculpted keycap: wider at the foot, a dished top.
      const capM = (dark ? grey : cream).clone();
      capM.emissive = new THREE.Color('#38d6ff');
      capM.emissiveIntensity = 0;
      const cap = put(holder, rbox(w - gap, capH, U - gap, 0.0028), capM, 0, capH / 2, 0);
      put(holder, rbox(w - gap - 0.0035, 0.001, U - gap - 0.0035, 0.002), capM, 0, capH + 0.0003, 0, { cast: false });
      // Glow under the cap when pressed (backlight).
      const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38d6ff').multiplyScalar(2.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      const glow = put(g, new THREE.PlaneGeometry(w + 0.009, U + 0.009).rotateX(-Math.PI / 2), glowM, x + w / 2, 0.0238, z, { cast: false, receive: false });
      const isMod = name in MAC || name === 'shift' || name === 'rshift';
      const label = name === 'space' ? '' : name === 'rshift' ? 'shift' : (MAC[name] ?? name);
      const legM = new THREE.MeshBasicMaterial({ map: legend(label, SYMBOL[name], dark, w < U * 1.1), transparent: true, depthWrite: false });
      const legendPlane = put(holder, new THREE.PlaneGeometry(Math.min(w, U * 1.3) - 0.004, U - 0.004).rotateX(-Math.PI / 2), legM, (w > U * 1.4 ? -(w - U * 1.3) / 2 : 0), capH + 0.0009, 0, { cast: false, receive: false });
      const winLeg = MAC[name] ? new THREE.MeshBasicMaterial({ map: legend(WIN[name], null, dark, true), transparent: true, depthWrite: false }) : null;
      keys[name] = { holder, cap, capM, glowM, legendPlane, macLeg: legM, winLeg, x: x + w / 2, z, col: (x + w / 2) };
      x += w;
    });
  });
  const press = (name, p) => {
    const k = keys[name];
    k.holder.position.y = 0.0235 - 0.0042 * p;
    k.glowM.opacity = Math.min(1, p * 1.4);
    k.capM.emissiveIntensity = 0.55 * p;
  };
  const layout = (p) => {
    // Each Mac/Windows cap turns over in a wave from left to right; its legend swaps at the half turn.
    Object.values(keys).forEach((k) => {
      if (!k.winLeg) return;
      const local = Math.min(1, Math.max(0, p * 1.6 - (k.x + 0.16) * 2.2));
      k.holder.rotation.z = local * Math.PI * 2;
      k.holder.position.y = Math.max(k.holder.position.y, 0.0235 + Math.sin(local * Math.PI) * 0.012);
      k.legendPlane.material = local > 0.5 ? k.winLeg : k.macLeg;
    });
  };
  return { group: g, keys, press, layout };
}

/* ------------------------------------------------------------------ the screen --- */

export const TABS = [
  { id: 'sales', title: 'Weekly sales', colour: '#2a9d8f' },
  { id: 'brief', title: 'Client brief', colour: '#e76f51' },
  { id: 'trip', title: 'Holiday plans', colour: '#f4a261' },
  { id: 'recipe', title: 'Recipes', colour: '#8e7dbe' },
];

function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect(x, y, w, h, r); }

/**
 * Draws the made-up browser. state: { tabs: [{id, w}] (w 0..1+ is each tab's width share, for closing and reopening
 * with a bounce), active: id, cursor: [x, y] | null, press: 0..1, sparkle: {id, p} | null }.
 */
function drawBrowser(c, W, H, s) {
  c.fillStyle = '#e9ebf0'; c.fillRect(0, 0, W, H);
  // Window frame and the tab strip.
  c.fillStyle = '#d4d8e0'; c.fillRect(0, 0, W, 150);
  // Traffic-light-free, neutral window buttons on the right instead (a made-up browser).
  ['#b9bec8', '#b9bec8', '#b9bec8'].forEach((col, i) => { c.fillStyle = col; c.beginPath(); c.arc(W - 120 + i * 38, 46, 11, 0, TAU); c.fill(); });
  const full = 345, x0 = 24;
  let x = x0;
  const pos = {};
  s.tabs.forEach((t) => {
    const w = full * t.w;
    if (w < 2) { x += w; return; }
    const tab = TABS.find((q) => q.id === t.id);
    const active = t.id === s.active;
    c.save();
    c.globalAlpha = Math.min(1, t.w * 1.6);
    c.fillStyle = active ? '#ffffff' : '#c3c8d2';
    rr(c, x + 4, 66, w - 8, 84, [20, 20, 0, 0]); c.fill();
    c.beginPath(); rr(c, x + 4, 66, w - 8, 84, [20, 20, 0, 0]); c.clip();
    c.fillStyle = tab.colour; c.beginPath(); c.arc(x + 42, 108, 15, 0, TAU); c.fill();
    c.fillStyle = '#1d2433'; c.font = `700 30px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'left';
    c.fillText(tab.title, x + 68, 109);
    // The close cross.
    c.strokeStyle = active ? '#5b6475' : '#6d7586'; c.lineWidth = 4;
    const cx = x + w - 36, cy = 108;
    if (s.hover === t.id) { c.fillStyle = 'rgba(29,36,51,.14)'; c.beginPath(); c.arc(cx, cy, 20, 0, TAU); c.fill(); }
    c.beginPath(); c.moveTo(cx - 8, cy - 8); c.lineTo(cx + 8, cy + 8); c.moveTo(cx + 8, cy - 8); c.lineTo(cx - 8, cy + 8); c.stroke();
    c.restore();
    pos[t.id] = [x, w];
    x += w;
  });
  // New-tab plus.
  c.fillStyle = '#5b6475'; c.font = `500 44px ${FONT}`; c.textAlign = 'center'; c.fillText('+', x + 34, 110);
  // Address bar.
  c.fillStyle = '#ffffff'; c.fillRect(0, 150, W, 84);
  c.fillStyle = '#eef0f4'; rr(c, 120, 166, W - 240, 52, 26); c.fill();
  const act = TABS.find((q) => q.id === s.active);
  c.fillStyle = '#4a5263'; c.font = `500 28px ${FONT}`; c.textAlign = 'left';
  c.fillText(`${act.title.toLowerCase().replace(/ /g, '-')}.example`, 150, 193);
  ['◀', '▶'].forEach((a, i) => { c.fillStyle = '#7a8293'; c.font = `500 26px ${FONT}`; c.fillText(a, 34 + i * 40, 193); });
  // The page: a document in the active tab's colour.
  c.fillStyle = '#ffffff'; c.fillRect(0, 234, W, H - 234);
  c.fillStyle = act.colour; c.fillRect(0, 234, W, 120);
  c.fillStyle = '#ffffff'; c.font = `800 54px ${FONT}`; c.fillText(act.title, 80, 296);
  const r = rng(act.title.length * 13);
  for (let k = 0; k < 9; k++) { c.fillStyle = k % 4 === 0 ? '#c7ccd6' : '#e2e5eb'; rr(c, 80, 400 + k * 56, (W - 160) * (k % 4 === 0 ? 0.45 : 0.6 + r() * 0.35), k % 4 === 0 ? 30 : 20, 10); c.fill(); }
  c.fillStyle = act.colour; c.globalAlpha = 0.18; rr(c, W - 520, 400, 440, 300, 24); c.fill(); c.globalAlpha = 1;
  // Sparkle where a tab came back.
  if (s.sparkle && pos[s.sparkle.id]) {
    const [sx, sw] = pos[s.sparkle.id], p = s.sparkle.p;
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU, d = 30 + p * 140;
      c.globalAlpha = Math.max(0, 1 - p);
      c.fillStyle = k % 2 ? '#38d6ff' : '#ffd166';
      c.beginPath(); c.arc(sx + sw / 2 + Math.cos(a) * d * 1.6, 108 + Math.sin(a) * d * 0.6, 7 * (1 - p) + 2, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }
  // The mouse pointer.
  if (s.cursor) {
    const [mx, my] = s.cursor, k = 1 - 0.15 * (s.press ?? 0);
    c.save(); c.translate(mx, my); c.scale(1.5 * k, 1.5 * k);
    c.fillStyle = '#111'; c.strokeStyle = '#fff'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 30); c.lineTo(8, 23); c.lineTo(13, 34); c.lineTo(18, 32); c.lineTo(13, 21); c.lineTo(23, 21); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }
  return pos;
}

/** The monitor: thin bezel, a stand; its screen shows the browser, redrawn whenever its state changes. */
export function buildMonitor() {
  const g = new THREE.Group();
  g.position.set(0, 0, -0.3);
  const SW = 0.62, SH = 0.3875;
  put(g, rbox(SW + 0.016, SH + 0.016, 0.018, 0.006), phys('#18191d', { roughness: 0.3, clearcoat: 0.4 }), 0, 0.37, 0);
  put(g, rbox(0.06, 0.2, 0.025, 0.006), metal('#8f949c', 0.3), 0, 0.12, -0.03, { rx: 0.08 });
  put(g, rbox(0.22, 0.012, 0.16, 0.006), metal('#8f949c', 0.3), 0, 0.006, -0.02);
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const screen = put(g, new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.86, 0.86, 0.86) }), 0, 0.37, 0.0095, { cast: false });
  let key = '';
  let pos = {};
  return {
    group: g, screen, SW, SH,
    show(state) {
      const k = JSON.stringify(state);
      if (k !== key) { key = k; pos = drawBrowser(cx, cv.width, cv.height, state); tex.needsUpdate = true; }
      return pos;
    },
    /** A point on the screen (canvas pixels) in world space. */
    at(px, py) { return new THREE.Vector3((px / cv.width - 0.5) * SW, 0.37 + (0.5 - py / cv.height) * SH, -0.3 + 0.01); },
  };
}

export { std, phys, put, rbox, roughMap };
