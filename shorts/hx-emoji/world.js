/*
 * HEXAVO shortcut #2 (emoji keyboard): a sunny café table by a big window, in metres, table top at y 0. A mint-green
 * laptop at the origin (keyboard deck towards +z, screen hinged at the back), a flat white, a croissant, a notebook.
 * Everything is made up: the laptop, the chat app and its emoji panel are not any maker's design; the Windows key is
 * labelled "⊞ Win" (no Microsoft logo); no Apple logo.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { makeNoise, metal, normalMap, turned } from './real.js';

const TAU = Math.PI * 2;
const FONT = 'Montserrat, "Arial Rounded MT Bold", "Helvetica Neue", "Noto Color Emoji", sans-serif';
const EMOJI = '"Noto Color Emoji"';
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
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

/* ------------------------------------------------------------------ the café --- */

export function buildCafe() {
  const g = new THREE.Group();
  const n = makeNoise(12);
  // A round oak table top.
  const oak = ctex(1024, 1024, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const grain = Math.sin((x / w) * 48 + n(x / w, y / h * 0.3, 4, 4) * 9) * 0.5 + 0.5;
      const m = 0.82 + grain * 0.12 + n(x / w, y / h, 5, 6) * 0.18;
      const i = (y * w + x) * 4; img.data[i] = 214 * m; img.data[i + 1] = 172 * m; img.data[i + 2] = 124 * m; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  });
  put(g, new THREE.CylinderGeometry(0.62, 0.62, 0.035, 96), phys('#ffffff', { map: oak, roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.3, normalMap: normalMap(256, (u, v) => n(u * 3, v * 0.3, 3, 8) * 0.3, 1, [1, 1]), normalScale: new THREE.Vector2(0.12, 0.12) }), 0, -0.0175, -0.05);
  put(g, new THREE.CylinderGeometry(0.04, 0.05, 0.7, 24), metal('#2b2b2e', 0.4), 0, -0.38, -0.05);
  put(g, new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), std('#c9b8a3', { roughness: 0.9 }), 0, -0.74, 0, { cast: false });
  // The big window behind: a bright street, sunlight; a frame with mullions.
  const street = ctex(1024, 768, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h * 0.55); sky.addColorStop(0, '#8cc7f2'); sky.addColorStop(1, '#e6f3fb');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    const r = rng(4);
    for (let i = 0; i < 7; i++) { const x = i * 155 - 30, hh = 330 + r() * 200; c.fillStyle = ['#e9c9a6', '#f2e2c4', '#c7d9cc', '#f0c7b8', '#d3d9e8', '#f5dca0', '#cfe3d6'][i]; c.fillRect(x, h - hh, 160, hh); c.fillStyle = 'rgba(70,80,100,.5)'; for (let k = 0; k < 4; k++) for (let m = 0; m < 2; m++) c.fillRect(x + 24 + m * 64, h - hh + 40 + k * 76, 40, 50); c.fillStyle = ['#e63946', '#2a9d8f', '#f4a261', '#264653'][i % 4]; c.fillRect(x + 6, h - 120, 148, 26); }
    c.fillStyle = '#7fb069'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(40 + i * 120, h - 150 + (i % 2) * 20, 60, 0, TAU); c.fill(); }
  });
  put(g, new THREE.PlaneGeometry(3.2, 2.0), new THREE.MeshBasicMaterial({ map: street, toneMapped: false, color: new THREE.Color(1.08, 1.08, 1.08) }), 0, 0.55, -1.6, { cast: false });
  const frameM = std('#f5f1ea', { roughness: 0.5 });
  for (const x of [-1.6, -0.53, 0.53, 1.6]) put(g, new THREE.BoxGeometry(0.06, 2.0, 0.06), frameM, x, 0.55, -1.57);
  for (const y of [-0.45, 0.6, 1.55]) put(g, new THREE.BoxGeometry(3.26, 0.06, 0.06), frameM, 0, y, -1.57);
  // A flat white in a cup and saucer, back right.
  const cup = new THREE.Group(); cup.position.set(0.26, 0, -0.16); g.add(cup);
  put(cup, new THREE.CylinderGeometry(0.075, 0.07, 0.008, 40), phys('#fbfaf7', { roughness: 0.2, clearcoat: 0.8 }), 0, 0.004, 0);
  put(cup, turned([[0, 0.008], [0.03, 0.008], [0.045, 0.03], [0.05, 0.07], [0.046, 0.07], [0.041, 0.032], [0, 0.03]], 40), phys('#fbfaf7', { roughness: 0.2, clearcoat: 0.8 }));
  const art = ctex(256, 256, (c, w, h) => { c.fillStyle = '#c08552'; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, TAU); c.fill(); c.fillStyle = '#f7ead8'; c.beginPath(); c.moveTo(w / 2, h * 0.25); c.bezierCurveTo(w * 0.9, h * 0.2, w * 0.8, h * 0.7, w / 2, h * 0.82); c.bezierCurveTo(w * 0.2, h * 0.7, w * 0.1, h * 0.2, w / 2, h * 0.25); c.fill(); });
  put(cup, new THREE.CircleGeometry(0.044, 40).rotateX(-Math.PI / 2), std('#ffffff', { map: art, roughness: 0.3 }), 0, 0.064, 0, { cast: false });
  put(cup, new THREE.TorusGeometry(0.016, 0.004, 10, 20, Math.PI), phys('#fbfaf7', { roughness: 0.2 }), 0.05, 0.045, 0, { rz: -Math.PI / 2 });
  // A croissant on a plate, front right.
  const plate = new THREE.Group(); plate.position.set(0.3, 0, 0.12); g.add(plate);
  put(plate, turned([[0, 0], [0.08, 0], [0.095, 0.01], [0.09, 0.012], [0, 0.006]], 48), phys('#fbfaf7', { roughness: 0.2, clearcoat: 0.6 }));
  for (let k = 0; k < 5; k++) { const a = -0.9 + k * 0.45, r0 = 0.045; put(plate, new THREE.SphereGeometry(0.022 - Math.abs(k - 2) * 0.004, 16, 12).scale(1.2, 0.8, 1), std(k % 2 ? '#c9822f' : '#d99640', { roughness: 0.55 }), Math.cos(a) * r0, 0.025, Math.sin(a) * r0 - 0.02, { ry: -a }); }
  // A notebook and pen, back left; a little plant.
  put(g, rbox(0.15, 0.012, 0.2, 0.004), std('#e76f51', { roughness: 0.7 }), -0.3, 0.006, -0.2, { ry: 0.3 });
  put(g, new THREE.CylinderGeometry(0.004, 0.004, 0.14, 12), std('#1d3557', { roughness: 0.3 }), -0.27, 0.016, -0.18, { rz: Math.PI / 2, ry: -0.5 });
  const pot = new THREE.Group(); pot.position.set(-0.36, 0, 0.12); g.add(pot);
  put(pot, turned([[0, 0], [0.04, 0], [0.05, 0.08], [0, 0.08]], 32), std('#f2e8dc', { roughness: 0.6 }));
  const r = rng(5);
  for (let k = 0; k < 12; k++) { const a = r() * TAU, tilt = 0.4 + r() * 0.6; put(pot, new THREE.SphereGeometry(0.035, 10, 8).scale(0.6, 1.2, 0.15), std(k % 2 ? '#3f8f4f' : '#6aa84f', { roughness: 0.6 }), Math.cos(a) * 0.02, 0.12, Math.sin(a) * 0.02, { ry: -a, rz: Math.cos(a) * tilt, rx: Math.sin(a) * tilt }); }
  return g;
}

/* ------------------------------------------------------------------ the laptop --- */

const U = 0.0172;
// The bottom row's swapping keys: [Windows, Mac].
export const SWAP = { s0: ['Ctrl', 'fn'], s1: ['Fn', 'control'], s2: ['⊞ Win', 'option'], s3: ['Alt', 'command'], s4: ['Alt', 'command'], s5: ['Ctrl', 'option'] };
const MAC_SYM = { control: '⌃', option: '⌥', command: '⌘' };

function legend(text, sym) {
  return ctex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.95)';
    c.textBaseline = 'middle';
    if (sym) {
      c.textAlign = 'right'; c.font = `500 64px ${FONT}`; c.fillText(sym, w - 24, 60);
      c.textAlign = 'left'; c.font = `600 44px ${FONT}`; c.fillText(text, 22, h - 52);
    } else if (text.length <= 1) {
      c.textAlign = 'center'; c.font = `600 ${text === '.' ? 150 : 104}px ${FONT}`; c.fillText(text, w / 2, h / 2 + (text === '.' ? -20 : 6));
    } else {
      c.textAlign = 'center'; c.font = `700 ${text.length > 4 ? 58 : 66}px ${FONT}`; c.fillText(text, w / 2, h / 2 + 4);
    }
  });
}

/** The laptop: deck, chiclet keys, trackpad, the screen; press(name, p), layout(p) (0 Windows legends .. 1 Mac). */
export function buildLaptop() {
  const g = new THREE.Group();
  const shell = phys('#9fd8c4', { roughness: 0.35, metalness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3 });
  const DW = 0.31, DD = 0.215;
  put(g, rbox(DW, 0.012, DD, 0.008), shell, 0, 0.006, 0);
  // The keyboard well and keys.
  const kbZ = -0.03;
  put(g, rbox(15 * U + 0.008, 0.001, 5 * U + 0.008, 0.004), std('#1b2b27', { roughness: 0.8 }), 0, 0.0122, kbZ);
  const keyM = phys('#232a2e', { roughness: 0.55, clearcoat: 0.2, clearcoatRoughness: 0.5, emissive: new THREE.Color('#ffb703'), emissiveIntensity: 0 });
  const rows = [
    [['`'], ['1'], ['2'], ['3'], ['4'], ['5'], ['6'], ['7'], ['8'], ['9'], ['0'], ['-'], ['='], ['⌫', 2]],
    [['⇥', 1.5], ['Q'], ['W'], ['E'], ['R'], ['T'], ['Y'], ['U'], ['I'], ['O'], ['P'], ['['], [']'], ['\\', 1.5]],
    [['caps', 1.75], ['A'], ['S'], ['D'], ['F'], ['G'], ['H'], ['J'], ['K'], ['L'], [';'], ["'"], ['⏎', 2.25]],
    [['⇧', 2.25], ['Z'], ['X'], ['C'], ['V'], ['B'], ['N'], ['M'], [','], ['.', 1, 'period'], ['/'], ['⇧', 2.75]],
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
      const glowM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc145').multiplyScalar(0.9), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
      put(g, new THREE.PlaneGeometry(w + 0.006, U + 0.006).rotateX(-Math.PI / 2), glowM, x + w / 2, 0.0127, z, { cast: false, receive: false });
      const swap = SWAP[name];
      const lab = name === 'space' ? '' : swap ? swap[0] : name;
      const winM = new THREE.MeshBasicMaterial({ map: legend(lab, null), transparent: true, depthWrite: false });
      const macM = swap ? new THREE.MeshBasicMaterial({ map: legend(swap[1], MAC_SYM[swap[1]]), transparent: true, depthWrite: false }) : null;
      const plane = put(holder, new THREE.PlaneGeometry(Math.min(w, U * 1.3) - 0.003, U - 0.003).rotateX(-Math.PI / 2), winM, 0, 0.0019, 0, { cast: false, receive: false });
      keys[id ?? name] = { holder, capM, glowM, plane, winM, macM, x: x + w / 2 };
      x += w;
    });
  });
  // Trackpad.
  put(g, rbox(0.12, 0.0006, 0.072, 0.006), phys('#b5e3d3', { roughness: 0.3, metalness: 0.3, clearcoat: 0.6 }), 0, 0.0122, 0.062);
  // The screen, hinged at the back, opened back 105°.
  const lid = new THREE.Group(); lid.position.set(0, 0.012, -DD / 2 + 0.004); lid.rotation.x = -0.26; g.add(lid);
  put(lid, rbox(DW, 0.205, 0.007, 0.008), shell, 0, 0.1025, -0.0035);
  put(lid, rbox(DW - 0.012, 0.193, 0.001, 0.005), phys('#0b0d10', { roughness: 0.1, clearcoat: 1 }), 0, 0.103, 0.0005, { cast: false });
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 1000;
  const cx = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const SW = DW - 0.02, SH = SW * 1000 / 1600;
  put(lid, new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.9, 0.9, 0.9) }), 0, 0.103, 0.0012, { cast: false });
  let key = '';
  return {
    group: g, keys, lid, SW, SH,
    press(name, p) {
      const k = keys[name];
      k.holder.position.y = 0.0125 - 0.0012 * p;
      k.glowM.opacity = Math.min(0.8, p * 1.2);
      k.capM.emissiveIntensity = 0.28 * p;
    },
    layout(p) {
      Object.values(keys).forEach((k) => {
        if (!k.macM) return;
        const local = Math.min(1, Math.max(0, p * 1.7 - (k.x + 0.16) * 2.3));
        k.holder.rotation.z = local * Math.PI * 2;
        k.holder.position.y = Math.max(k.holder.position.y, 0.0125 + Math.sin(local * Math.PI) * 0.01);
        k.plane.material = local > 0.5 ? k.macM : k.winM;
      });
    },
    show(state) {
      const k = JSON.stringify(state);
      if (k !== key) { key = k; drawChat(cx, cv.width, cv.height, state); tex.needsUpdate = true; }
    },
  };
}

/* ------------------------------------------------------------------ the chat app --- */

export const GRID = ['😀', '😂', '🥰', '😎', '🤩', '😴', '🎉', '🎂', '🍕', '☕', '🔥', '👍', '❤️', '✨', '🙌', '😅', '🥳', '🍰', '🧁', '🌮', '🚀', '🌈', '🐶', '🎁'];

/**
 * state: { typed: text in the box, emojis: emoji appended to it, panel: 0..1 (open), filter: search text,
 * pick: index into the shown grid being picked (glows) or -1, sent: 0..1 (the message flies into the chat) }
 */
function drawChat(c, SW, SH, s) {
  // The desktop: a soft wallpaper; the chat app is a window in the middle, so a tall frame can show all of it.
  const wall = c.createLinearGradient(0, 0, SW, SH); wall.addColorStop(0, '#ffd6a5'); wall.addColorStop(0.5, '#fdffb6'); wall.addColorStop(1, '#caffbf');
  c.fillStyle = wall; c.fillRect(0, 0, SW, SH);
  c.save(); c.translate(460, 30);
  c.shadowColor = 'rgba(0,0,0,.2)'; c.shadowBlur = 40; c.shadowOffsetY = 10;
  c.fillStyle = '#f6f4f1'; rr(c, 0, 0, 680, 940, 28); c.fill();
  c.shadowColor = 'transparent';
  rr(c, 0, 0, 680, 940, 28); c.clip();
  drawWindow(c, 680, 940, s);
  c.restore();
}

function drawWindow(c, W, H, s) {
  c.fillStyle = '#f6f4f1'; c.fillRect(0, 0, W, H);
  // Header.
  c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, 120);
  c.fillStyle = '#2a9d8f'; c.beginPath(); c.arc(80, 60, 36, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.font = `800 34px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', 80, 61);
  c.fillStyle = '#1d2433'; c.textAlign = 'left'; c.font = `800 38px ${FONT}`; c.fillText('Mia', 136, 48);
  c.fillStyle = '#5bb98c'; c.font = `600 26px ${FONT}`; c.fillText('online', 136, 86);
  // The conversation so far.
  const bubble = (text, mine, y) => {
    c.font = `600 34px ${FONT}`;
    const tw = c.measureText(text).width + 56;
    const x = mine ? W - 30 - tw : 30;
    c.fillStyle = mine ? '#3a86ff' : '#ffffff'; rr(c, x, y, tw, 78, 39); c.fill();
    c.fillStyle = mine ? '#ffffff' : '#1d2433'; c.textAlign = 'left'; c.fillText(text, x + 30, y + 41);
  };
  bubble('Guess what… I got the job!!', false, 170);
  bubble('No way!', true, 270);
  const sent = s.sent ?? 0;
  const message = `${s.typed}${s.emojis}`;
  if (sent > 0) {
    c.save(); c.globalAlpha = Math.min(1, sent * 2); c.translate(0, (1 - sent) * 260);
    c.font = `600 42px ${FONT}`;
    const tw = c.measureText(message).width + 70;
    c.fillStyle = '#3a86ff'; rr(c, W - 30 - tw, 380, tw, 92, 46); c.fill();
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(message, W - 30 - tw + 35, 428);
    c.restore();
  }
  // The text box.
  c.fillStyle = '#ffffff'; rr(c, 24, H - 130, W - 150, 100, 50); c.fill();
  c.strokeStyle = '#d9dde4'; c.lineWidth = 3; rr(c, 24, H - 130, W - 150, 100, 50); c.stroke();
  const inBox = sent > 0.05 ? '' : message;
  c.font = `600 46px ${FONT}`; c.fillStyle = '#1d2433'; c.textAlign = 'left';
  c.fillText(inBox, 66, H - 78);
  const cw = c.measureText(inBox).width;
  if (s.caret) { c.fillStyle = '#3a86ff'; c.fillRect(68 + cw, H - 106, 4, 56); }
  c.fillStyle = '#3a86ff'; c.beginPath(); c.arc(W - 70, H - 80, 46, 0, TAU); c.fill();
  c.fillStyle = '#fff'; c.font = `800 44px ${FONT}`; c.textAlign = 'center'; c.fillText('➤', W - 68, H - 78);
  // The emoji panel: pops up above the text box from its caret.
  const p = s.panel ?? 0;
  if (p > 0.01) {
    const pw = W - 48, ph = 520, px = 24, py = H - 150 - ph;
    c.save();
    c.translate(px + 40, py + ph); c.scale(p, p); c.translate(-(px + 40), -(py + ph));
    c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 40; c.shadowOffsetY = 12;
    c.fillStyle = '#ffffff'; rr(c, px, py, pw, ph, 36); c.fill();
    c.shadowColor = 'transparent';
    c.fillStyle = '#f0f1f5'; rr(c, px + 30, py + 28, pw - 60, 70, 35); c.fill();
    c.fillStyle = s.filter ? '#1d2433' : '#9aa1ad'; c.font = `600 34px ${FONT}`; c.textAlign = 'left';
    c.fillText(s.filter ? s.filter : '🔍  Search', px + 60, py + 64);
    const list = s.filter ? GRID.filter((e) => ({ cake: ['🎂', '🍰', '🧁'], party: ['🎉', '🥳', '🎁'] }[s.filter] ?? GRID).includes(e)) : GRID;
    const cols = 6, cell = (pw - 40) / cols;
    list.forEach((e, i) => {
      const gx = px + 20 + (i % cols) * cell, gy = py + 116 + Math.floor(i / cols) * cell * 0.95;
      const pop = Math.min(1, Math.max(0, (s.cascade ?? 1) * 1.6 - i * 0.05));
      if (pop <= 0) return;
      if (i === s.pick) { c.fillStyle = '#ffe8a3'; rr(c, gx + 6, gy + 4, cell - 12, cell - 12, 22); c.fill(); }
      c.save(); c.translate(gx + cell / 2, gy + cell / 2 - 4); c.scale(pop, pop);
      c.font = `58px ${EMOJI}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(e, 0, 0);
      c.restore();
    });
    c.restore();
  }
}
