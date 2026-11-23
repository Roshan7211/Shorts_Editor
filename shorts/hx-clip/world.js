/*
 * HEXAVO shortcut #3 (clipboard history): a sunny home-office desk by a window, in metres, desk top at y 0. Two
 * laptops side by side: a graphite Windows laptop (⊞ Win key, a Windows-style desktop with a centred taskbar and
 * _ □ ✕ window buttons) on the left, a silver Mac-style laptop (camera notch, ⌃ ⌥ ⌘ keys, a top menu bar and
 * red/yellow/green window buttons) on the right. Neither carries a maker's logo; the apps on them are made up.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { makeNoise, metal, normalMap, turned } from './real.js';

const TAU = Math.PI * 2;
export const FONT = 'Montserrat, "Arial Rounded MT Bold", "Helvetica Neue", "Noto Color Emoji", sans-serif';
const SERIF = 'Georgia, "Times New Roman", "Noto Color Emoji", serif';
const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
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
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

/* ------------------------------------------------------------------ the room --- */

export function buildDesk() {
  const g = new THREE.Group();
  const n = makeNoise(21);
  // A walnut desk top with a long grain.
  const walnut = ctex(1024, 1024, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const grain = Math.sin((y / h) * 70 + n(x / w * 0.25, y / h, 3, 5) * 10) * 0.5 + 0.5;
      const m = 0.78 + grain * 0.14 + n(x / w, y / h, 6, 7) * 0.16;
      const i = (y * w + x) * 4; img.data[i] = 150 * m; img.data[i + 1] = 98 * m; img.data[i + 2] = 64 * m; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  put(g, rbox(1.6, 0.03, 0.8, 0.008), std('#ffffff', { map: walnut, roughness: 0.55, normalMap: normalMap(256, (u, v) => n(u * 0.3, v * 4, 3, 8) * 0.3, 1, [1, 1]), normalScale: new THREE.Vector2(0.1, 0.1) }), 0, -0.015, -0.05);
  put(g, new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), std('#b9a58c', { roughness: 0.9 }), 0, -0.74, 0, { cast: false });
  // The wall behind: warm off-white plaster, a window with a garden in the sun, a shelf with books.
  const plaster = ctex(512, 512, (c, w, h) => { c.fillStyle = '#efe6da'; c.fillRect(0, 0, w, h); const r = rng(3); for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${r() > 0.5 ? 255 : 120},${r() > 0.5 ? 240 : 110},${r() > 0.5 ? 225 : 100},.05)`; c.fillRect(r() * w, r() * h, 2, 2); } }, [4, 3]);
  put(g, new THREE.PlaneGeometry(6, 3), std('#ffffff', { map: plaster, roughness: 0.95 }), 0, 0.6, -0.62, { cast: false });
  const garden = ctex(1024, 768, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.62); sky.addColorStop(0, '#78b6e8'); sky.addColorStop(1, '#cfe6f6');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    // Soft clouds, a far tree line, a hedge and a lawn.
    c.fillStyle = 'rgba(255,255,255,.75)'; [[200, 120, 90], [300, 100, 70], [700, 160, 80], [790, 140, 60]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x, y, r * 1.6, r * 0.55, 0, 0, TAU); c.fill(); });
    const r = rng(9);
    c.fillStyle = '#6f9a74'; c.beginPath(); c.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 32) c.lineTo(x, h * (0.5 + 0.06 * Math.sin(x * 0.013) + r() * 0.03));
    c.lineTo(w, h * 0.62); c.closePath(); c.fill();
    c.fillStyle = '#4f7f53'; c.fillRect(0, h * 0.6, w, h * 0.1);
    const lawn = c.createLinearGradient(0, h * 0.7, 0, h); lawn.addColorStop(0, '#8fbf72'); lawn.addColorStop(1, '#a9cf86');
    c.fillStyle = lawn; c.fillRect(0, h * 0.7, w, h * 0.3);
  });
  put(g, new THREE.PlaneGeometry(1.5, 1.0), new THREE.MeshBasicMaterial({ map: garden, toneMapped: false, color: new THREE.Color(1.0, 1.0, 1.0) }), 0.15, 0.95, -0.615, { cast: false });
  const frameM = std('#f8f5f0', { roughness: 0.5 });
  for (const x of [-0.6, 0.15, 0.9]) put(g, new THREE.BoxGeometry(0.05, 1.04, 0.05), frameM, x, 0.95, -0.6);
  for (const y of [0.43, 1.47]) put(g, new THREE.BoxGeometry(1.55, 0.05, 0.06), frameM, 0.15, y, -0.6);
  // A shelf with books, left.
  put(g, rbox(0.5, 0.025, 0.16, 0.004), std('#f2ede6', { roughness: 0.6 }), -0.95, 0.3, -0.54);
  const r = rng(12);
  let bx = -1.15;
  for (let k = 0; k < 9; k++) { const w = 0.025 + r() * 0.02, h = 0.15 + r() * 0.08; put(g, rbox(w, h, 0.12, 0.003), std(['#e76f51', '#2a9d8f', '#264653', '#e9c46a', '#f4a261', '#8ab17d', '#577590', '#d62828', '#ffffff'][k], { roughness: 0.7 }), bx + w / 2, 0.3125 + h / 2, -0.54); bx += w + 0.004; }
  // A mug, a phone face down, a notebook and pen, a little plant.
  const mug = new THREE.Group(); mug.position.set(0.0, 0, -0.27); g.add(mug);
  put(mug, turned([[0, 0], [0.038, 0], [0.04, 0.095], [0.036, 0.095], [0.034, 0.006], [0, 0.006]], 40), std('#f7c548', { roughness: 0.35 }));
  put(mug, new THREE.CylinderGeometry(0.034, 0.034, 0.002, 32), std('#5a3a22', { roughness: 0.2 }), 0, 0.08, 0);
  put(mug, new THREE.TorusGeometry(0.022, 0.006, 10, 20, Math.PI), std('#f7c548', { roughness: 0.35 }), 0.04, 0.05, 0, { rz: -Math.PI / 2 });
  put(g, rbox(0.072, 0.008, 0.15, 0.008), std('#2b2d33', { roughness: 0.4, metalness: 0.3 }), 0.48, 0.004, 0.12, { ry: -0.3 });
  put(g, rbox(0.15, 0.01, 0.21, 0.004), std('#3d5a80', { roughness: 0.7 }), -0.5, 0.005, 0.1, { ry: 0.25 });
  put(g, new THREE.CylinderGeometry(0.004, 0.004, 0.14, 12), std('#e63946', { roughness: 0.3 }), -0.47, 0.014, 0.12, { rz: Math.PI / 2, ry: -0.4 });
  const pot = new THREE.Group(); pot.position.set(0.62, 0, -0.3); g.add(pot);
  put(pot, turned([[0, 0], [0.05, 0], [0.06, 0.1], [0, 0.1]], 32), std('#d8c3a5', { roughness: 0.7 }));
  for (let k = 0; k < 16; k++) { const a = r() * TAU, tilt = 0.3 + r() * 0.7; put(pot, new THREE.SphereGeometry(0.045, 10, 8).scale(0.5, 1.4, 0.12), std(k % 2 ? '#2f7d4a' : '#5aa05f', { roughness: 0.6 }), Math.cos(a) * 0.025, 0.15, Math.sin(a) * 0.025, { ry: -a, rz: Math.cos(a) * tilt, rx: Math.sin(a) * tilt }); }
  return g;
}

/* ------------------------------------------------------------------ the laptops --- */

const U = 0.0172;
const WIN_ROW = { s0: 'Ctrl', s1: 'Fn', s2: '⊞ Win', s3: 'Alt', s4: 'Alt', s5: 'Ctrl' };
const MAC_ROW = { s0: ['fn', '🌐'], s1: ['control', '⌃'], s2: ['option', '⌥'], s3: ['command', '⌘'], s4: ['command', '⌘'], s5: ['option', '⌥'] };

function legend(text, sym) {
  return ctex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.95)';
    c.textBaseline = 'middle';
    if (sym) {
      c.textAlign = 'right'; c.font = `500 64px ${FONT}`; c.fillText(sym, w - 24, 60);
      c.textAlign = 'left'; c.font = `600 44px ${FONT}`; c.fillText(text, 22, h - 52);
    } else if ([...text].length <= 1) {
      c.textAlign = 'center'; c.font = `600 104px ${FONT}`; c.fillText(text, w / 2, h / 2 + 6);
    } else {
      c.textAlign = 'center'; c.font = `700 ${text.length > 4 ? 58 : 66}px ${FONT}`; c.fillText(text, w / 2, h / 2 + 4);
    }
  });
}

/**
 * A laptop: deck, keys, trackpad, the screen. `mac`: silver with a notch and Mac keys; otherwise graphite with a ⊞ Win
 * key and a webcam dot. press(name, p); show(state) redraws the screen with `paint(c, w, h, state)`.
 */
export function buildLaptop({ mac = false, paint }) {
  const g = new THREE.Group();
  const shell = mac ? std('#cdd0d5', { roughness: 0.32, metalness: 0.75 }) : std('#3b4048', { roughness: 0.4, metalness: 0.55 });
  const DW = 0.31, DD = 0.215;
  put(g, rbox(DW, 0.012, DD, 0.008), shell, 0, 0.006, 0);
  const kbZ = -0.03;
  put(g, rbox(15 * U + 0.008, 0.001, 5 * U + 0.008, 0.004), std(mac ? '#9da1a8' : '#24272c', { roughness: 0.7, metalness: mac ? 0.5 : 0.2 }), 0, 0.0122, kbZ);
  const keyM = std('#17191c', { roughness: 0.6, emissive: new THREE.Color('#ffb703'), emissiveIntensity: 0 });
  const rows = [
    [['`'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7'], ['8'], ['9'], ['0'], ['-'], ['='], ['⌫', 2]],
    [['⇥', 1.5], ['Q'], ['W'], ['E'], ['R'], ['T'], ['Y'], ['U'], ['I'], ['O'], ['P'], ['['], [']'], ['\\', 1.5]],
    [['caps', 1.75], ['A'], ['S'], ['D'], ['F'], ['G'], ['H'], ['J'], ['K'], ['L'], [';'], ["'"], ['⏎', 2.25]],
    [['⇧', 2.25, 'lshift'], ['Z'], ['X'], ['C'], ['V'], ['B'], ['N'], ['M'], [','], ['.'], ['/'], ['⇧', 2.75, 'rshift']],
    [['s0', 1], ['s1', 1], ['s2', 1.25], ['s3', 1.25], ['space', 5.5], ['s4', 1.25], ['s5', 1.25], ['◀', 1], ['▲', 1], ['▶', 1]],
  ];
  const keys = {};
  rows.forEach((row, j) => {
    const total = row.reduce((s, k) => s + (k[1] ?? 1), 0);
    let x = -total * U / 2;
    const z = kbZ - 2 * U + j * U;
    row.forEach(([name, size = 1, id]) => {
      const w = size * U;
      const holder = new THREE.Group(); holder.position.set(x + w / 2, 0.0125, z); g.add(holder);
      const capM = keyM.clone();
      put(holder, rbox(w - 0.0022, 0.0018, U - 0.0022, 0.0018), capM, 0, 0.0009, 0);
      const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc145').multiplyScalar(0.85), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      put(g, new THREE.PlaneGeometry(w + 0.005, U + 0.005).rotateX(-Math.PI / 2), glowM, x + w / 2, 0.0131, z, { cast: false, receive: false });
      const macLab = mac ? MAC_ROW[name] : null;
      const lab = name === 'space' ? '' : macLab ? macLab[0] : (WIN_ROW[name] ?? name);
      const mat = new THREE.MeshBasicMaterial({ map: legend(lab, macLab ? macLab[1] : (mac && name === 'lshift' ? null : null)), transparent: true, depthWrite: false });
      put(holder, new THREE.PlaneGeometry(Math.min(w, U * 1.3) - 0.003, U - 0.003).rotateX(-Math.PI / 2), mat, 0, 0.0019, 0, { cast: false, receive: false });
      keys[id ?? name] = { holder, capM, glowM };
      x += w;
    });
  });
  put(g, rbox(0.12, 0.0006, 0.072, 0.006), std(mac ? '#c3c6cb' : '#454a53', { roughness: 0.3, metalness: 0.4 }), 0, 0.0122, 0.062);
  // The lid: opened back about 105°, a thin black bezel; a notch (Mac) or a webcam dot (Windows).
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -DD / 2 + 0.004); lid.rotation.x = -0.26; g.add(lid);
  put(lid, rbox(DW, 0.205, 0.007, 0.008), shell, 0, 0.1025, -0.0035);
  put(lid, rbox(DW - 0.006, 0.199, 0.001, 0.006), std('#07080a', { roughness: 0.25 }), 0, 0.1025, 0.0005, { cast: false });
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const SW = DW - 0.016, SH = SW * 1000 / 1600;
  const scr = put(lid, new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.92, 0.92, 0.92) }), 0, 0.1035, 0.0012, { cast: false });
  if (mac) put(lid, rbox(0.03, 0.007, 0.0012, 0.003), std('#000000', { roughness: 0.4 }), 0, 0.1035 + SH / 2 - 0.0025, 0.0016, { cast: false });
  else put(lid, new THREE.CylinderGeometry(0.0012, 0.0012, 0.001, 16).rotateX(Math.PI / 2), std('#000000'), 0, 0.1035 + SH / 2 + 0.0038, 0.0012, { cast: false });
  let last = '';
  return {
    group: g, keys, lid, SW, SH, screen: scr,
    press(name, p) {
      const k = keys[name];
      k.holder.position.y = 0.0125 - 0.0012 * p;
      k.glowM.opacity = Math.min(0.8, p * 1.2);
      k.capM.emissiveIntensity = 0.3 * p;
    },
    show(state) {
      const key = JSON.stringify(state);
      if (key !== last) { last = key; paint(cx, cv.width, cv.height, state); tex.needsUpdate = true; }
    },
  };
}

/* ------------------------------------------------------------------ the Windows screen --- */

/** The things copied in the video: made up (07700 900xxx is an Ofcom drama number, so nobody's real one). */
export const COPIES = [
  { text: 'Meet at 7 at the café ☕' },
  { text: 'Flat 4, 12 Rose Lane' },
  { text: '07700 900456' },
  { text: 'Order no. 48213' },
  { photo: true, text: 'Photo' },
];
export const PINNED = 1;

const WIN = { x: 470, y: 40, w: 660, h: 860 };

/**
 * state: { count: copies flying in the hook (0..25), toast: 0..1, panel: 0..1 open, on: history turned on,
 * hoverOn: the Turn on button pressed, list: how many items show (0..5), only: show only the pinned one,
 * pinned: 0..1, pick: index highlighted or -1, pasted: text pasted into the note so far, restart: 0..1 (black screen),
 * pointer: [x, y] or null, click: 0..1 }
 */
export function paintWindows(c, W, H, s) {
  const wall = c.createLinearGradient(0, 0, W, H); wall.addColorStop(0, '#6fa8ff'); wall.addColorStop(0.55, '#a9c8ff'); wall.addColorStop(1, '#d8e6ff');
  c.fillStyle = wall; c.fillRect(0, 0, W, H);
  c.save(); c.globalAlpha = 0.35; c.fillStyle = '#ffffff';
  c.beginPath(); c.ellipse(W * 0.5, H * 1.05, W * 0.6, H * 0.45, 0, 0, TAU); c.fill(); c.restore();
  // The note-taking app: a window with _ □ ✕ at the top right.
  c.save(); c.shadowColor = 'rgba(0,0,0,.22)'; c.shadowBlur = 40; c.shadowOffsetY = 10;
  c.fillStyle = '#ffffff'; rr(c, WIN.x, WIN.y, WIN.w, WIN.h, 14); c.fill(); c.restore();
  c.fillStyle = '#f3f3f3'; rr(c, WIN.x, WIN.y, WIN.w, 64, [14, 14, 0, 0]); c.fill();
  c.fillStyle = '#1f1f1f'; c.font = `600 26px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText('📝  Notes', WIN.x + 24, WIN.y + 33);
  c.strokeStyle = '#333'; c.lineWidth = 2.5;
  const bx = WIN.x + WIN.w - 150;
  c.beginPath(); c.moveTo(bx, WIN.y + 34); c.lineTo(bx + 18, WIN.y + 34); c.stroke();
  c.strokeRect(bx + 52, WIN.y + 25, 17, 17);
  c.beginPath(); c.moveTo(bx + 104, WIN.y + 25); c.lineTo(bx + 121, WIN.y + 42); c.moveTo(bx + 121, WIN.y + 25); c.lineTo(bx + 104, WIN.y + 42); c.stroke();
  // The note.
  c.fillStyle = '#1f1f1f'; c.font = `800 44px ${FONT}`; c.fillText('Party plan 🎉', WIN.x + 40, WIN.y + 130);
  c.font = `500 32px ${FONT}`; c.fillStyle = '#3a3a3a';
  c.fillText('Saturday, bring snacks!', WIN.x + 40, WIN.y + 200);
  c.fillText('Address:', WIN.x + 40, WIN.y + 260);
  if (s.pasted) { c.fillStyle = '#0f62fe'; c.font = `700 32px ${FONT}`; c.fillText(s.pasted, WIN.x + 180, WIN.y + 260); }
  if (s.caret) { c.font = `700 32px ${FONT}`; const w = s.pasted ? c.measureText(s.pasted).width : 0; c.fillStyle = '#0f62fe'; c.fillRect(WIN.x + 182 + w, WIN.y + 240, 3, 40); }
  c.fillStyle = '#e9edf5'; [320, 370, 420].forEach((y, k) => { rr(c, WIN.x + 40, WIN.y + y, [480, 400, 520][k], 18, 9); c.fill(); });
  // The taskbar: frosted, its icons in the middle.
  c.fillStyle = 'rgba(243,246,252,.86)'; c.fillRect(0, H - 76, W, 76);
  const icons = ['#0f62fe', '#ffb900', '#16a34a', '#e11d48', '#7c3aed', '#0ea5e9'];
  icons.forEach((col, k) => { const x = W / 2 - 3 * 64 + k * 64; c.fillStyle = col; rr(c, x + 10, H - 62, 44, 44, 10); c.fill(); });
  c.fillStyle = '#1f1f1f'; c.font = `600 22px ${FONT}`; c.textAlign = 'right'; c.fillText('09:41', W - 30, H - 50); c.fillText('15/11/2026', W - 30, H - 24);
  // The hook: copies flying into a stack, a counter.
  if ((s.count ?? 0) > 0) {
    const n = Math.min(25, Math.floor(s.count));
    for (let k = 0; k < Math.min(n, 6); k++) {
      c.save(); c.translate(W / 2, 640 - k * 12); c.rotate((k % 2 ? 1 : -1) * 0.04 * k);
      c.fillStyle = '#ffffff'; c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 20;
      rr(c, -230, -40, 460, 80, 18); c.fill(); c.shadowColor = 'transparent';
      c.fillStyle = '#3a3a3a'; c.font = `600 28px ${FONT}`; c.textAlign = 'left';
      c.fillText(COPIES[(n - 1 - k + 50) % 5].text, -200, 2); c.restore();
    }
    c.save(); c.fillStyle = '#0f62fe'; rr(c, W / 2 + 150, 520, 140, 84, 42); c.fill();
    c.fillStyle = '#fff'; c.font = `900 48px ${FONT}`; c.textAlign = 'center'; c.fillText(String(n), W / 2 + 220, 563); c.restore();
  }
  // The clipboard panel: above the taskbar, centred.
  const p = s.panel ?? 0;
  if (p > 0.01) {
    const pw = 600, ph = 640, px = W / 2 - pw / 2, py = H - 96 - ph;
    c.save(); c.globalAlpha = Math.min(1, p * 1.5); c.translate(0, (1 - p) * 60);
    c.shadowColor = 'rgba(0,0,0,.28)'; c.shadowBlur = 50; c.shadowOffsetY = 14;
    c.fillStyle = 'rgba(250,250,252,.98)'; rr(c, px, py, pw, ph, 22); c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = '#1f1f1f'; c.font = `800 34px ${FONT}`; c.textAlign = 'left'; c.fillText('📋 Clipboard', px + 34, py + 52);
    if (!s.on) {
      c.font = `700 30px ${FONT}`; c.fillStyle = '#1f1f1f'; c.fillText('Clipboard history is off', px + 34, py + 170);
      c.font = `500 24px ${FONT}`; c.fillStyle = '#5f6368';
      c.fillText('Turn it on to keep the things', px + 34, py + 220); c.fillText('you copy, and paste them later.', px + 34, py + 254);
      const press = s.hoverOn ?? 0;
      c.save(); c.translate(px + 34 + 150, py + 340); c.scale(1 - press * 0.06, 1 - press * 0.06);
      c.fillStyle = '#0f62fe'; rr(c, -150, -38, 300, 76, 14); c.fill();
      c.fillStyle = '#fff'; c.font = `800 30px ${FONT}`; c.textAlign = 'center'; c.fillText('Turn on', 0, 2); c.restore();
    } else {
      c.fillStyle = '#5f6368'; c.font = `600 22px ${FONT}`; c.textAlign = 'right'; c.fillText('Clear all', px + pw - 34, py + 52);
      const items = s.only ? [PINNED] : COPIES.map((_, k) => k).slice(0, s.list ?? 5);
      if (!items.length) { c.textAlign = 'center'; c.fillStyle = '#5f6368'; c.font = `600 26px ${FONT}`; c.fillText('Copy something to see it here', W / 2, py + 200); }
      items.forEach((k, i) => {
        const it = COPIES[k], y = py + 96 + i * 106, a = Math.min(1, Math.max(0, ((s.cascade ?? 1) * 6 - i)));
        if (a <= 0) return;
        c.save(); c.globalAlpha *= a; c.translate((1 - a) * 40, 0);
        c.fillStyle = s.pick === k ? '#dbe7ff' : '#ffffff'; rr(c, px + 24, y, pw - 48, 92, 14); c.fill();
        c.strokeStyle = s.pick === k ? '#0f62fe' : '#e3e5ea'; c.lineWidth = 2.5; c.stroke();
        if (it.photo) {
          const pg = c.createLinearGradient(px + 44, y + 14, px + 160, y + 78); pg.addColorStop(0, '#ffb703'); pg.addColorStop(1, '#fb5607');
          c.fillStyle = pg; rr(c, px + 44, y + 14, 116, 64, 10); c.fill(); c.fillStyle = '#fff'; c.font = `30px ${FONT}`; c.textAlign = 'center'; c.fillText('🌅', px + 102, y + 47);
        } else { c.fillStyle = '#1f1f1f'; c.font = `600 28px ${FONT}`; c.textAlign = 'left'; c.fillText(it.text, px + 46, y + 47); }
        // The pin and the ••• menu.
        const isPinned = k === PINNED && (s.pinned ?? 0) > 0.5;
        c.save(); c.translate(px + pw - 110, y + 46); const pp = k === PINNED ? 1 + 0.4 * Math.sin(Math.min(1, s.pinned ?? 0) * Math.PI) : 1; c.scale(pp, pp);
        if (!isPinned) { c.filter = 'grayscale(1)'; c.globalAlpha *= 0.35; } c.font = `26px ${FONT}`; c.textAlign = 'center'; c.fillText('📌', 0, 0); c.filter = 'none'; c.restore();
        c.fillStyle = '#5f6368'; c.font = `800 26px ${FONT}`; c.textAlign = 'center'; c.fillText('•••', px + pw - 58, y + 44);
        c.restore();
      });
    }
    c.restore();
  }
  // Restarting: the screen goes dark, a spinner, then comes back.
  const rs = s.restart ?? 0;
  if (rs > 0) {
    c.fillStyle = `rgba(0,0,0,${Math.min(1, rs * 3)})`; c.fillRect(0, 0, W, H);
    if (rs > 0.25) {
      c.save(); c.globalAlpha = Math.min(1, (rs - 0.25) * 4); c.translate(W / 2, H / 2 - 30);
      c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.lineCap = 'round';
      for (let k = 0; k < 5; k++) { const a = rs * 18 + k * 0.5; c.globalAlpha *= 0.85; c.beginPath(); c.arc(Math.cos(a) * 40, Math.sin(a) * 40, 3, 0, TAU); c.stroke(); }
      c.restore();
      c.fillStyle = '#ffffff'; c.font = `600 34px ${FONT}`; c.textAlign = 'center'; c.fillText('Restarting', W / 2, H / 2 + 60);
    }
  }
  pointer(c, s);
}

function pointer(c, s) {
  if (!s.pointer) return;
  const [x, y] = s.pointer, k = 1 - 0.15 * (s.click ?? 0);
  if ((s.click ?? 0) > 0) { c.save(); c.globalAlpha = 0.35 * s.click; c.fillStyle = '#0f62fe'; c.beginPath(); c.arc(x, y, 34 * (1.6 - s.click), 0, TAU); c.fill(); c.restore(); }
  c.save(); c.translate(x, y); c.scale(k * 1.5, k * 1.5);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 30); c.lineTo(8, 23); c.lineTo(13, 34); c.lineTo(18, 32); c.lineTo(13, 21); c.lineTo(23, 21); c.closePath();
  c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#111'; c.lineWidth = 2; c.stroke(); c.restore();
}
/** Where things are on the Windows screen, for the pointer. */
export const WIN_SPOTS = {
  turnOn: [1600 / 2 - 300 + 34 + 150, 1000 - 96 - 640 + 340],
  item: (i) => [1600 / 2 - 60, 1000 - 96 - 640 + 96 + i * 106 + 46],
  pin: (i) => [1600 / 2 + 300 - 110, 1000 - 96 - 640 + 96 + i * 106 + 46],
  caret: [WIN.x + 190, WIN.y + 260],
};

/* ------------------------------------------------------------------ the Mac screen --- */

/** state: { copied: 0..1 (the card from a website shows), fly: 0..1 (it drops into the letter), pasted: 0..1 (it's there, matching) } */
export function paintMac(c, W, H, s) {
  const wall = c.createLinearGradient(0, 0, W, H); wall.addColorStop(0, '#f9a8d4'); wall.addColorStop(0.5, '#c4b5fd'); wall.addColorStop(1, '#93c5fd');
  c.fillStyle = wall; c.fillRect(0, 0, W, H);
  // The menu bar along the top (no logo): an app name and its menus, the time at the right.
  c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, 0, W, 40);
  c.fillStyle = '#111'; c.font = `800 22px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle';
  c.fillText('Letters', 330, 21); c.font = `500 22px ${FONT}`;
  ['File', 'Edit', 'Format', 'View'].forEach((m, k) => c.fillText(m, 440 + k * 82, 21));
  c.textAlign = 'right'; c.fillText('Sat 15 Nov  09:41', W - 330, 21);
  // A window with red, yellow and green buttons.
  const X = 450, Y = 80, Wd = 700, Hd = 820;
  c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 50; c.shadowOffsetY = 14;
  c.fillStyle = '#ffffff'; rr(c, X, Y, Wd, Hd, 22); c.fill(); c.restore();
  c.fillStyle = '#f4f4f6'; rr(c, X, Y, Wd, 60, [22, 22, 0, 0]); c.fill();
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, k) => { c.fillStyle = col; c.beginPath(); c.arc(X + 34 + k * 30, Y + 30, 10, 0, TAU); c.fill(); });
  c.fillStyle = '#333'; c.font = `600 22px ${FONT}`; c.textAlign = 'center'; c.fillText('Thank-you note', X + Wd / 2, Y + 31);
  // The letter in a serif, and the pasted line.
  c.textAlign = 'left'; c.fillStyle = '#2b2b2b'; c.font = `400 36px ${SERIF}`;
  const lines = ['Dear Sam,', '', 'Thank you for a lovely', 'dinner on Friday.'];
  lines.forEach((l, k) => c.fillText(l, X + 50, Y + 140 + k * 54));
  const pasted = s.pasted ?? 0;
  if (pasted > 0) {
    c.save(); c.globalAlpha = Math.min(1, pasted * 2);
    const y = Y + 140 + 4 * 54 + (1 - Math.min(1, pasted * 1.5)) * -20;
    c.fillStyle = '#2b2b2b'; c.font = `400 36px ${SERIF}`; c.fillText('Here is that recipe:', X + 50, y);
    c.fillText('Lemon & herb chicken.', X + 50, y + 54);
    // A soft highlight sweeps across as it lands.
    const sw = Math.min(1, pasted * 1.4);
    c.globalAlpha = Math.max(0, 0.22 * (1 - Math.max(0, pasted - 0.7) / 0.3)); c.fillStyle = '#28c840'; c.fillRect(X + 44, y - 30, 420 * sw, 112);
    c.restore();
  } else { c.fillStyle = '#0a84ff'; c.fillRect(X + 52, Y + 140 + 4 * 54 - 20, 3, 40); }
  c.fillStyle = '#2b2b2b'; c.font = `400 36px ${SERIF}`; c.fillText('Love, Alex', X + 50, Y + 140 + 7 * 54 + 20);
  // The copied card: text from a website, big pink bold with a yellow highlight.
  const cp = s.copied ?? 0, fly = s.fly ?? 0;
  if (cp > 0 && fly < 1) {
    c.save(); c.globalAlpha = Math.min(1, cp * 2) * (1 - fly);
    const cx = X + Wd / 2, cy = Y + 700 - fly * 310;
    c.translate(cx, cy); c.scale(1 - fly * 0.4, 1 - fly * 0.4);
    c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 30; c.fillStyle = '#fffaf0'; rr(c, -300, -110, 600, 220, 18); c.fill(); c.shadowColor = 'transparent';
    c.fillStyle = '#6b7280'; c.font = `600 20px ${FONT}`; c.textAlign = 'left'; c.fillText('Copied from a website', -270, -76);
    c.fillStyle = '#fde047'; c.fillRect(-275, -40, 520, 120);
    c.fillStyle = '#db2777'; c.font = `900 italic 42px ${FONT}`; c.fillText('Here is that recipe:', -265, -6);
    c.fillText('Lemon & herb chicken.', -265, 50);
    c.restore();
  }
}
