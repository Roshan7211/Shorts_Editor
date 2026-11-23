/*
 * The haveli world, for Mehndi Craft: a henna artist's corner of a Rajasthani
 * haveli in the late afternoon. Golden sandstone walls, a cream marble floor,
 * a jharokha window whose carved jaali screen breaks the low sun into lace on
 * the floor, and in that light a low wooden chowki with a brass thali of
 * henna cones, lemon and cotton, and marigolds everywhere.
 *
 * The designs are the app's own printable stencils (staged by the ad into
 * `captures/haveli/`), printed true size on practice sheets. Each scene does
 * something to them:
 *   hero          — a bridal stencil fills with wet henna paste, every line
 *                   piped along its length, the whole hand in seconds;
 *   1st statement — more printed designs are dealt onto the marble floor;
 *   2nd statement — on the top sheet a cone traces a design step by step;
 *   3rd statement — the bridal paste dries, cracks off in flakes and leaves
 *                   its stain, orange at first and deepening to maroon;
 *   device / end  — the alcove itself, the window glowing.
 *
 * No religious symbols: the light, the stone and the henna are the subject.
 * One unit is one metre; every frame is a pure function of t.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, canvasTexture, clamp, col, eOut, prog, rng, smooth, studio } from './common3d.js';

const BASE = '../captures/haveli/';
const TAU = Math.PI * 2;

/** The back wall's face, the window in it, and the floor plan. */
const WALL_Z = -1.6, WALL_T = 0.34;
const WIN = { x: 0.1, sill: 0.62, spring: 2.05, apex: 2.95, w: 1.5 };
const ROOM = { left: -2.6, right: 2.8, ceiling: 3.7, front: 4.5 };
/** The chowki: centre of its top, and its size. */
const CHOWKI = { x: 0.12, z: -0.14, w: 1.2, d: 0.9, top: 0.32 };
/** An A3 sheet, and the printed design on it: the stencils are hands at about true size. */
const SHEET = { w: 0.297, h: 0.42, art: 0.37 };
const SHEET_A = V(-0.02, CHOWKI.top + 0.0015, 0.04);
/** The carved door in the back wall, left of the window: the end card stands in front of it. */
const DOOR = { x: -1.52, w: 1.08, h: 2.2 };
const FAN = V(-1.02, 0.006, 0.62);

/** Stencils of the app's, by role: the bridal sheet, the traced one, and the prints dealt on the floor. */
const BRIDAL = 's003', TRACED = 's036';
/** Photos of finished mehndi from the app's own collection: printed and dealt on the rug, the traced stencil last. */
const PHOTOS = ['i001', 'i013', 'i019', 'i009', 'i031', 'i037', 'i057', 'i063', 'i083', 'i089', 'i111', 'i113'];
const PRINTS = [...PHOTOS, TRACED];

/** The sun: late afternoon, low through the jaali from a little to the right, so its lace falls on the chowki and the prints. */
const SUN_EL = 0.74, SUN_AZ = -0.24;
const SUN_DIR = V(Math.sin(SUN_AZ) * Math.cos(SUN_EL), -Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL)).normalize();

export function haveliMoods() {
  const golden = { sun: '#FFC77F', sunOn: 1.0, fill: '#FFD7AE', fillOn: 1.0, sky: '#FFD39A', env: 0.32 };
  return {
    golden,
    clear: { ...golden, sun: '#FFD9A4', fillOn: 1.05 },
    overcast: { ...golden, sunOn: 0.55, fillOn: 1.25 },
    rain: { ...golden, sunOn: 0.45, fillOn: 1.2 },
    night: { ...golden, sun: '#FFB46A', sunOn: 0.7, fillOn: 0.8 },
  };
}

/* ------------------------------------------------------------- helpers --- */

function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, rx = 0, ry = 0, rz = 0 } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = cast;
  o.receiveShadow = receive;
  parent.add(o);
  return o;
}
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);

function loadImage(url) {
  return new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}

async function loadTex(url, { srgb = false, repeat = [1, 1] } = {}) {
  const im = await loadImage(url);
  if (!im) return null;
  const t = new THREE.Texture(im);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
function retile(t, repeat, rotation = 0) {
  if (!t) return null;
  const c = t.clone();
  c.repeat.set(...repeat);
  c.center.set(0.5, 0.5);
  c.rotation = rotation;
  c.needsUpdate = true;
  return c;
}

/* ------------------------------------------------------ the window arch --- */

/**
 * The outline of a cusped (multifoil) arch: straight jambs up to the spring,
 * then a pointed arch scalloped into lobes, as Rajput windows are carved.
 * `grow` pushes the whole outline outwards, for the carved frame round it.
 */
function archOutline({ x, sill, spring, apex, w }, grow = 0, lobes = 7) {
  const half = w / 2 + grow, base = sill - grow, top = apex + grow;
  const pts = [];
  pts.push([x - half, base]);
  pts.push([x - half, spring]);
  const rise = top - spring;
  const N = 140;
  for (let i = 1; i < N; i++) {
    const u = i / N;
    // A pointed arch: two arcs meeting at the apex.
    const side = u < 0.5 ? -1 : 1;
    const k = u < 0.5 ? u * 2 : (1 - u) * 2; // 0 at a spring, 1 at the apex
    const ang = k * (Math.PI / 2);
    let px = x + side * half * Math.cos(ang) ** 0.92;
    let py = spring + rise * Math.sin(ang) ** 1.15;
    // Cusps: each lobe bulges out, and they meet in points turned inwards.
    const lobe = Math.abs(Math.sin(Math.PI * lobes * u));
    const inward = (grow > 0 ? 0 : 0.055) * (1 - lobe) ** 2.2;
    const cx = x, cy = spring;
    const dx = px - cx, dy = py - cy, len = Math.hypot(dx, dy) || 1;
    px -= (dx / len) * inward;
    py -= (dy / len) * inward;
    pts.push([px, py]);
  }
  pts.push([x + half, spring]);
  pts.push([x + half, base]);
  return pts;
}
const shapeOf = (pts) => new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
const pathOf = (pts) => new THREE.Path(pts.map(([a, b]) => new THREE.Vector2(a, b)).reverse());

/** The jaali: a carved stone lattice of eight-petalled rosettes, as a mask (white = stone) over the window's box. */
function jaaliTexture(win) {
  const H = win.apex - win.sill, Wd = win.w;
  const px = 1400, py = Math.round((px * H) / Wd);
  return canvasTexture(px, py, (g, w, h) => {
    const s = w / Wd; // pixels per metre
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    // The arch, in stone.
    const outline = archOutline(win).map(([x, y]) => [(x - (win.x - Wd / 2)) * s, (win.apex - y) * s]);
    g.beginPath();
    outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fillStyle = '#fff';
    g.fill();
    // Cut the lattice out of it, inside a solid border.
    g.save();
    g.clip();
    g.globalCompositeOperation = 'destination-out';
    // A khatam lattice: eight-pointed stars in a square grid, crosses between them, thick stone bars.
    const cell = 0.072 * s;
    const cols = Math.ceil(w / cell) + 2, rows = Math.ceil(h / cell) + 2;
    const ox = (w - Math.floor(w / cell) * cell) / 2;
    const star = (cx, cy, ro, ri, turn = 0) => {
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k * TAU) / 16 + turn;
        const rr = k % 2 ? ri : ro;
        g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    };
    for (let r = -1; r < rows; r++) {
      for (let c = -1; c < cols; c++) {
        const cx = ox + c * cell, cy = h - r * cell;
        star(cx, cy, cell * 0.36, cell * 0.25, TAU / 32);
        // A small cross where four stars nearly meet.
        const sx = cx + cell / 2, sy = cy - cell / 2;
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k * TAU) / 8 + TAU / 16;
          const rr = k % 2 ? cell * 0.035 : cell * 0.15;
          g.lineTo(sx + Math.cos(a) * rr, sy + Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
      }
    }
    g.restore();
    // The solid border just inside the arch.
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#fff';
    g.lineWidth = 0.055 * s;
    g.beginPath();
    outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.stroke();
    // ...and a rail across at the spring, where the screen's two panels meet.
    g.fillRect(0, (win.apex - win.spring) * s - 0.025 * s, w, 0.05 * s);
  });
}

/* --------------------------------------------------- henna on a stencil --- */

/**
 * Reads a stencil and works out how it would be piped. Every brown line of
 * the design becomes paste (the grey hand outline doesn't: it is the edge of
 * the skin, not part of the design). Each piece of the design is piped from
 * one end along its own length — a walk through its pixels — and the pieces
 * are taken in turn: outwards from the palm for a time-lapse, or in steps.
 *
 * Returns the textures a sheet needs: the print (the design, faint), the
 * paste mask, its relief, and the moment each pixel is piped.
 */
function readStencil(im, { mode = 'radial', centre = [0.5, 0.5], steps = 1, printOnly = false } = {}) {
  const W = im.naturalWidth, H = im.naturalHeight;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(im, 0, 0);
  const src = g.getImageData(0, 0, W, H).data;
  const N = W * H;
  const L = new Float32Array(N), sat = new Float32Array(N);
  const hist = new Uint32Array(256);
  for (let i = 0; i < N; i++) {
    const r = src[i * 4], gg = src[i * 4 + 1], b = src[i * 4 + 2];
    L[i] = (0.299 * r + 0.587 * gg + 0.114 * b) / 255;
    sat[i] = (r - b) / 255;
    hist[Math.min(255, Math.round(L[i] * 255))]++;
  }
  // The paper's own tone: the brightest common level.
  let acc = 0, paper = 0.9;
  for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > N * 0.35) { paper = v / 255; break; } }
  const dark = new Float32Array(N);
  const paste = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    dark[i] = clamp((paper - L[i]) / Math.max(0.2, paper));
    paste[i] = dark[i] > 0.3 && sat[i] > 0.045 ? 1 : 0;
  }

  if (printOnly) return { W, H, aspect: W / H, printTex: printTexture(W, H, N, dark, paste, 0.95) };
  // Pieces of the design: 8-connected runs of paste.
  const comp = new Int32Array(N).fill(-1);
  const comps = [];
  const queue = new Int32Array(N);
  const NB = [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1];
  const cxp = centre[0] * W, cyp = centre[1] * H;
  for (let i = 0; i < N; i++) {
    if (!paste[i] || comp[i] >= 0) continue;
    const id = comps.length;
    let head = 0, tail = 0, best = i, bestD = Infinity, sx = 0, sy = 0;
    queue[tail++] = i;
    comp[i] = id;
    while (head < tail) {
      const p = queue[head++];
      const x = p % W, y = (p / W) | 0;
      sx += x; sy += y;
      const d = mode === 'steps' ? -y : (x - cxp) ** 2 + (y - cyp) ** 2;
      if (d < bestD) { bestD = d; best = p; }
      for (const o of NB) {
        const q = p + o;
        if (q < 0 || q >= N || comp[q] >= 0 || !paste[q]) continue;
        const qx = q % W;
        if (Math.abs(qx - x) > 1) continue;
        comp[q] = id;
        queue[tail++] = q;
      }
    }
    comps.push({ id, size: tail, seed: best, cx: sx / tail, cy: sy / tail });
  }
  // Specks are print noise, not design.
  for (const k of comps) if (k.size < 5) k.drop = true;

  // Each piece piped from its seed: distance walked through the piece.
  const dist = new Float32Array(N).fill(-1);
  for (const k of comps) {
    if (k.drop) continue;
    let head = 0, tail = 0, far = 0;
    queue[tail++] = k.seed;
    dist[k.seed] = 0;
    while (head < tail) {
      const p = queue[head++];
      const x = p % W;
      for (let n = 0; n < 8; n++) {
        const q = p + NB[n];
        if (q < 0 || q >= N || dist[q] >= 0 || comp[q] !== k.id) continue;
        if (Math.abs((q % W) - x) > 1) continue;
        dist[q] = dist[p] + (n < 4 ? 1 : 1.414);
        if (dist[q] > far) far = dist[q];
        queue[tail++] = q;
      }
    }
    k.len = Math.max(1, far);
  }
  const live = comps.filter((k) => !k.drop);
  const maxLen = Math.max(...live.map((k) => k.len));

  // When each piece starts and how long it takes.
  if (mode === 'steps') {
    // From the wrist up, a piece at a time; the steps are equal lengths of line, so a long
    // connected vine is split across them rather than piped all in the first.
    live.sort((a, b) => b.cy - a.cy);
    const total = live.reduce((sum, k) => sum + k.len, 0);
    let run = 0;
    for (const k of live) {
      k.start = (run / total) * steps;
      k.dur = (k.len / total) * steps;
      run += k.len;
    }
  } else {
    // Outwards from the palm, many pieces under way at once: a time-lapse.
    live.sort((a, b) => ((a.cx - cxp) ** 2 + (a.cy - cyp) ** 2) - ((b.cx - cxp) ** 2 + (b.cy - cyp) ** 2));
    live.forEach((k, r) => {
      k.start = 0.8 * (r / live.length) ** 0.85;
      k.dur = 0.03 + 0.17 * Math.sqrt(k.len / maxLen);
    });
    const end = Math.max(...live.map((k) => k.start + k.dur));
    for (const k of live) { k.start /= end; k.dur /= end; }
  }
  const byId = new Map(live.map((k) => [k.id, k]));
  const order = new Float32Array(N).fill(99);
  const front = [];
  for (let i = 0; i < N; i++) {
    const k = comp[i] >= 0 ? byId.get(comp[i]) : null;
    if (!k || dist[i] < 0) continue;
    order[i] = k.start + k.dur * (dist[i] / k.len);
    if (mode === 'steps' && (i % 7) === 0) front.push([order[i], (i % W) / W, ((i / W) | 0) / H]);
  }
  front.sort((a, b) => a[0] - b[0]);
  const spots = [];
  for (let i = 0; i < N; i += 97) if (order[i] < 50) spots.push([(i % W) / W, ((i / W) | 0) / H]);

  // The textures. The order map, nearest-sampled at the stencil's own size.
  const half = new Uint16Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) half[(H - 1 - y) * W + x] = THREE.DataUtils.toHalfFloat(order[y * W + x]);
  const orderTex = new THREE.DataTexture(half, W, H, THREE.RedFormat, THREE.HalfFloatType);
  orderTex.magFilter = orderTex.minFilter = THREE.NearestFilter;
  orderTex.needsUpdate = true;

  // The paste mask and the print, at twice the size so edges stay smooth up close.
  const one = document.createElement('canvas');
  one.width = W;
  one.height = H;
  const og = one.getContext('2d');
  const md = og.createImageData(W, H);
  for (let i = 0; i < N; i++) {
    const v = paste[i] && !(comp[i] >= 0 && byId.get(comp[i]) === undefined) ? Math.round(255 * clamp(dark[i] * 1.6)) : 0;
    md.data[i * 4] = md.data[i * 4 + 1] = md.data[i * 4 + 2] = v;
    md.data[i * 4 + 3] = 255;
  }
  og.putImageData(md, 0, 0);
  const W2 = W * 2, H2 = H * 2;
  const mask = document.createElement('canvas');
  mask.width = W2;
  mask.height = H2;
  const mg = mask.getContext('2d', { willReadFrequently: true });
  mg.imageSmoothingQuality = 'high';
  mg.drawImage(one, 0, 0, W2, H2);
  const maskTex = new THREE.CanvasTexture(mask);
  maskTex.anisotropy = 8;

  // Relief: the paste stands up in a rounded bead along every line.
  const blur = document.createElement('canvas');
  blur.width = W2;
  blur.height = H2;
  const bg = blur.getContext('2d', { willReadFrequently: true });
  bg.filter = 'blur(2.2px)';
  bg.drawImage(mask, 0, 0);
  const hd = bg.getImageData(0, 0, W2, H2).data;
  const nrm = bg.createImageData(W2, H2);
  const hAt = (x, y) => hd[(Math.min(H2 - 1, Math.max(0, y)) * W2 + Math.min(W2 - 1, Math.max(0, x))) * 4] / 255;
  for (let y = 0; y < H2; y++) {
    for (let x = 0; x < W2; x++) {
      const dx = (hAt(x + 1, y) - hAt(x - 1, y)) * 3.2;
      const dy = (hAt(x, y + 1) - hAt(x, y - 1)) * 3.2;
      const l = Math.hypot(dx, dy, 1);
      const o = (y * W2 + x) * 4;
      nrm.data[o] = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      nrm.data[o + 1] = Math.round(((dy / l) * 0.5 + 0.5) * 255);
      nrm.data[o + 2] = Math.round(((1 / l) * 0.5 + 0.5) * 255);
      nrm.data[o + 3] = 255;
    }
  }
  const nc = document.createElement('canvas');
  nc.width = W2;
  nc.height = H2;
  nc.getContext('2d').putImageData(nrm, 0, 0);
  const normalTex = new THREE.CanvasTexture(nc);
  normalTex.anisotropy = 8;

  const printTex = printTexture(W, H, N, dark, paste);

  const maxOrder = mode === 'steps' ? steps : 1;
  return { W, H, aspect: W / H, orderTex, maskTex, normalTex, printTex, front, maxOrder, spots };
}

/** The print: the design as a printer would lay it on white paper, a little faded, its grey cast gone. */
function printTexture(W, H, N, dark, paste, strength = 0.55) {
  const W2 = W * 2, H2 = H * 2;
  const pc = document.createElement('canvas');
  pc.width = W2;
  pc.height = H2;
  const pg = pc.getContext('2d');
  const pd = pg.createImageData(W, H);
  for (let i = 0; i < N; i++) {
    const k = Math.max(0, dark[i] - 0.1) / 0.9;
    const ink = paste[i] ? strength : 0.75; // the outline prints a touch stronger than the faded design under the paste
    pd.data[i * 4] = Math.round(255 - k * ink * (255 - 92));
    pd.data[i * 4 + 1] = Math.round(255 - k * ink * (255 - 70));
    pd.data[i * 4 + 2] = Math.round(255 - k * ink * (255 - 52));
    pd.data[i * 4 + 3] = 255;
  }
  const tmp = document.createElement('canvas');
  tmp.width = W;
  tmp.height = H;
  tmp.getContext('2d').putImageData(pd, 0, 0);
  pg.imageSmoothingQuality = 'high';
  pg.drawImage(tmp, 0, 0, W2, H2);
  const printTex = new THREE.CanvasTexture(pc);
  printTex.colorSpace = THREE.SRGBColorSpace;
  printTex.anisotropy = 8;

  return printTex;
}

/** Patches a material so it shows only the paste piped by `uProg`, and none that has flaked off (`uGone`). */
function pasteShader(mat, st, flakeTex) {
  mat.userData.uniforms = {
    uOrder: { value: st.orderTex },
    uProg: { value: 0 },
    uGone: { value: 0 },
    uFlake: { value: flakeTex },
    uSoft: { value: new THREE.Vector2(0.28, 0.5) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, mat.userData.uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uOrder; uniform sampler2D uFlake; uniform float uProg; uniform float uGone; uniform vec2 uSoft;')
      .replace('#include <alphamap_fragment>', `
        float pm = texture2D( alphaMap, vAlphaMapUv ).g;
        float po = texture2D( uOrder, vAlphaMapUv ).r;
        float pa = smoothstep( uSoft.x, uSoft.y, pm ) * step( po, uProg );
        pa *= step( uGone, texture2D( uFlake, vAlphaMapUv * vec2( 3.0, 4.2 ) ).r );
        diffuseColor.a *= pa;
      `);
  };
  mat.customProgramCacheKey = () => 'paste';
}

/** Dried paste breaks into chips: the value each chip of the sheet goes at. */
const flakeTexture = (seed) => {
  const t = canvasTexture(512, 512, (g, w, h) => {
    const r = rng(seed);
    const pts = Array.from({ length: 260 }, () => [r() * w, r() * h, r()]);
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let best = Infinity, v = 0;
        for (const [px, py, pv] of pts) {
          for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
            const d = (x - px - ox) ** 2 + (y - py - oy) ** 2;
            if (d < best) { best = d; v = pv; }
          }
        }
        const o = (y * w + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.round(v * 255);
        img.data[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  });
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
};

/* --------------------------------------------------------------- props --- */

/** A marigold head: rings of ruffled petals in a dome. */
function marigoldGeometry(r = 0.028) {
  const parts = [];
  const rand = rng(17);
  const rings = 7;
  for (let ring = 0; ring < rings; ring++) {
    const k = ring / (rings - 1);
    const count = Math.round(8 + 18 * (1 - k * 0.6));
    const pol = 0.15 + k * 1.25; // from the top down to the sides
    for (let i = 0; i < count; i++) {
      const p = new THREE.PlaneGeometry(r * 0.55, r * 0.42, 2, 2);
      const pos = p.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v), y = pos.getY(v);
        pos.setZ(v, Math.cos((x / (r * 0.55)) * Math.PI) * r * 0.06 + (y / r) * r * 0.08 + (rand() - 0.5) * r * 0.05);
      }
      p.translate(0, r * 0.2, 0);
      p.rotateX(-Math.PI / 2 + pol);
      p.translate(0, Math.cos(pol) * r * 0.35, 0);
      p.rotateY((i / count) * TAU + ring * 0.37 + rand() * 0.2);
      parts.push(p);
    }
  }
  const g = mergeGeometries(parts);
  g.computeVertexNormals();
  return g;
}


/** The light the room reflects: warm stone all round, the sunlit window behind, the bright floor below. No cool studio panels. */
function warmEnv(renderer) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#6E4A2E').multiplyScalar(0.6), side: THREE.BackSide })));
  const panel = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(6, 8, 0, 4, -10, '#FFD19A', 4);   // the window
  panel(20, 20, 0, -9, 0, '#E8C9A0', 1.1); // the marble floor
  panel(10, 6, 8, 3, 6, '#F2C38E', 1.2);   // a sunlit wall
  panel(10, 6, -8, 3, 6, '#C8915E', 0.8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  return map;
}

export async function buildHaveli(ctx) {
  const { scene, scenes, renderer, theme } = ctx;
  const rand = rng(theme.seed || 7);
  const events = { magic: [], rustles: [], drops: [], scribbles: [], clinks: [] };
  const TX = ctx.textures || '../assets/textures/';
  const [sandD, sandN, sandR, marbleD, marbleN, marbleR, woodD, woodN, woodR] = await Promise.all([
    loadTex(TX + 'sandstone_diff.jpg', { srgb: true }), loadTex(TX + 'sandstone_nor_gl.jpg'), loadTex(TX + 'sandstone_rough.jpg'),
    loadTex(TX + 'marble_diff.jpg', { srgb: true }), loadTex(TX + 'marble_nor_gl.jpg'), loadTex(TX + 'marble_rough.jpg'),
    loadTex(TX + 'chowki_diff.jpg', { srgb: true }), loadTex(TX + 'chowki_nor_gl.jpg'), loadTex(TX + 'chowki_rough.jpg'),
  ]);
  const stencilImages = Object.fromEntries(await Promise.all(
    [...new Set([BRIDAL, ...PRINTS])].map(async (id) => [id, await loadImage(`${BASE}${id}.webp`)]),
  ));

  /* ------------------------------------------------------------ the room --- */

  scene.background = col('#2A1A10');
  scene.environment = warmEnv(renderer);
  const stone = (repeat, tint = '#F0D2A8', rough = 0.88) => new THREE.MeshStandardMaterial({
    color: tint, map: retile(sandD, repeat), normalMap: retile(sandN, repeat), roughnessMap: retile(sandR, repeat),
    normalScale: new THREE.Vector2(1.1, 1.1), roughness: rough, envMapIntensity: 0.25,
  });

  // The floor: cream marble in big slabs.
  const floorMat = new THREE.MeshStandardMaterial({
    color: '#FFF6EA', map: retile(marbleD, [4.5, 4.5]), normalMap: retile(marbleN, [4.5, 4.5]), roughnessMap: retile(marbleR, [4.5, 4.5]),
    roughness: 0.55, envMapIntensity: 0.35,
  });
  const floor = put(scene, new THREE.PlaneGeometry(ROOM.right - ROOM.left, ROOM.front - WALL_Z), floorMat,
    (ROOM.left + ROOM.right) / 2, 0, (WALL_Z + ROOM.front) / 2, { rx: -Math.PI / 2, cast: false });
  floor.receiveShadow = true;

  // The back wall, with the jharokha window and two niches cut through it.
  const wallShape = shapeOf([[ROOM.left, 0], [ROOM.right, 0], [ROOM.right, ROOM.ceiling], [ROOM.left, ROOM.ceiling]]);
  wallShape.holes.push(pathOf(archOutline(WIN)));
  const NICHE = (x) => ({ x, sill: 0.95, spring: 1.55, apex: 1.95, w: 0.46 });
  const niches = [NICHE(1.95)];
  for (const n of niches) wallShape.holes.push(pathOf(archOutline(n, 0, 5)));
  const wallGeo = new THREE.ExtrudeGeometry(wallShape, { depth: WALL_T, bevelEnabled: false, curveSegments: 4 });
  // Extrude UVs are in metres; the stone texture spans about 1.6 m.
  const wall = put(scene, wallGeo, stone([0.62, 0.62]), 0, 0, WALL_Z - WALL_T);
  // The niches' backs: shallow recesses.
  for (const n of niches) {
    const back = put(scene, new THREE.PlaneGeometry(n.w + 0.1, n.apex - n.sill + 0.1), stone([0.3, 0.3], '#E2BE8E'), n.x, (n.sill + n.apex) / 2, WALL_Z - WALL_T + 0.12, { cast: false });
    back.receiveShadow = true;
  }

  // Carved frame round the window: a raised band following the arch, and a sill.
  const frameShape = shapeOf(archOutline(WIN, 0.13, 7));
  frameShape.holes.push(pathOf(archOutline(WIN)));
  put(scene, new THREE.ExtrudeGeometry(frameShape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 4 }),
    stone([0.62, 0.62], '#F4D8AE'), 0, 0, WALL_Z - 0.01);
  for (const n of niches) {
    const fs = shapeOf(archOutline(n, 0.07, 5));
    fs.holes.push(pathOf(archOutline(n, 0, 5)));
    put(scene, new THREE.ExtrudeGeometry(fs, { depth: 0.035, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 4 }),
      stone([0.62, 0.62], '#F4D8AE'), 0, 0, WALL_Z - 0.01);
  }
  put(scene, new RoundedBoxGeometry(WIN.w + 0.5, 0.07, WALL_T + 0.16, 3, 0.02), stone([0.4, 0.4], '#F4D8AE'), WIN.x, WIN.sill - 0.035, WALL_Z - WALL_T / 2 + 0.08);
  // The chhajja: a stone eave over the window on carved brackets.
  put(scene, new RoundedBoxGeometry(WIN.w + 0.8, 0.09, 0.42, 3, 0.03), stone([0.5, 0.5], '#F2D3A6'), WIN.x, WIN.apex + 0.32, WALL_Z + 0.16);
  put(scene, new RoundedBoxGeometry(WIN.w + 0.6, 0.06, 0.3, 3, 0.02), stone([0.5, 0.5], '#E9C899'), WIN.x, WIN.apex + 0.25, WALL_Z + 0.12);
  for (const dx of [-0.62, -0.2, 0.2, 0.62]) {
    const brk = new THREE.Shape();
    brk.moveTo(0, 0);
    brk.lineTo(0.3, 0);
    brk.quadraticCurveTo(0.26, -0.12, 0.08, -0.17);
    brk.quadraticCurveTo(0.02, -0.22, 0, -0.3);
    brk.lineTo(0, 0);
    const bg = new THREE.ExtrudeGeometry(brk, { depth: 0.07, bevelEnabled: true, bevelSize: 0.01, bevelThickness: 0.01, bevelSegments: 2 });
    bg.rotateY(-Math.PI / 2);
    put(scene, bg, stone([1, 1], '#EDCB9C'), WIN.x + dx + 0.035, WIN.apex + 0.21, WALL_Z);
  }
  // A dado: a band of moulding at hip height along the wall.
  put(scene, new RoundedBoxGeometry(ROOM.right - ROOM.left, 0.05, 0.05, 2, 0.015), stone([2, 0.2], '#F2D3A6'), (ROOM.left + ROOM.right) / 2, 0.58, WALL_Z + 0.02);
  put(scene, new RoundedBoxGeometry(ROOM.right - ROOM.left, 0.12, 0.03, 2, 0.01), stone([2, 0.2], '#E5C291'), (ROOM.left + ROOM.right) / 2, 0.06, WALL_Z + 0.015);

  // The jaali in the window, set back in the wall's thickness.
  const jaaliMask = jaaliTexture(WIN);
  jaaliMask.colorSpace = THREE.NoColorSpace;
  const jaaliMat = new THREE.MeshStandardMaterial({
    color: '#F2D6AE', map: retile(sandD, [0.9, 1.3]), normalMap: retile(sandN, [0.9, 1.3]), alphaMap: jaaliMask, alphaTest: 0.5,
    roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.2,
  });
  const jaali = put(scene, new THREE.PlaneGeometry(WIN.w, WIN.apex - WIN.sill), jaaliMat, WIN.x, (WIN.sill + WIN.apex) / 2, WALL_Z - WALL_T * 0.55);
  // A second face a little behind, so the lattice has depth when seen at an angle.
  const jaaliBack = put(scene, new THREE.PlaneGeometry(WIN.w, WIN.apex - WIN.sill), jaaliMat, WIN.x, (WIN.sill + WIN.apex) / 2, WALL_Z - WALL_T * 0.55 - 0.035);
  jaaliBack.castShadow = false;

  // Side walls and the ceiling, so no shot sees out of the room.
  put(scene, new THREE.PlaneGeometry(ROOM.front - WALL_Z, ROOM.ceiling), stone([2.5, 2.2], '#E6C496'), ROOM.left, ROOM.ceiling / 2, (WALL_Z + ROOM.front) / 2, { ry: Math.PI / 2, cast: false });
  put(scene, new THREE.PlaneGeometry(ROOM.front - WALL_Z, ROOM.ceiling), stone([2.5, 2.2], '#E6C496'), ROOM.right, ROOM.ceiling / 2, (WALL_Z + ROOM.front) / 2, { ry: -Math.PI / 2, cast: false });
  put(scene, new THREE.PlaneGeometry(ROOM.right - ROOM.left, ROOM.front - WALL_Z), stone([3, 3], '#C9A274'), (ROOM.left + ROOM.right) / 2, ROOM.ceiling, (WALL_Z + ROOM.front) / 2, { rx: Math.PI / 2, cast: false });

  // Outside the window: a warm late sky over the courtyard, bright but never white.
  const skyMat = new THREE.MeshBasicMaterial({
    map: canvasTexture(256, 512, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#E9B47A');
      gr.addColorStop(0.55, '#F6CC93');
      gr.addColorStop(1, '#F9D9A6');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      // Far domes and a parapet of the haveli across the courtyard.
      g.fillStyle = '#C98A52';
      g.fillRect(0, h * 0.72, w, h);
      for (const [x, r] of [[0.22, 0.09], [0.7, 0.12]]) {
        g.beginPath();
        g.ellipse(x * w, h * 0.72, r * w, r * w * 1.25, 0, Math.PI, TAU);
        g.fill();
        g.fillRect(x * w - 3, h * 0.72 - r * w * 1.25 - 26, 6, 26);
      }
    }),
    color: new THREE.Color(1.15, 1.08, 1.0),
  });
  put(scene, new THREE.PlaneGeometry(8, 5), skyMat, WIN.x, 2.0, WALL_Z - 3.2, { cast: false, receive: false });

  /* ------------------------------------------------------------- lights --- */

  const sun = new THREE.DirectionalLight('#FFC77F', 3.4);
  const aim = V(CHOWKI.x - 0.35, 0, 0.35);
  sun.position.copy(aim).addScaledVector(SUN_DIR, -9);
  sun.target.position.copy(aim);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  const sc = sun.shadow.camera;
  sc.left = -2.4; sc.right = 2.4; sc.top = 2.6; sc.bottom = -2.6; sc.near = 4; sc.far = 16;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.012;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  // Light bouncing off the sunlit marble and walls: warm, from low and in front.
  const hemi = new THREE.HemisphereLight('#FFE2BF', '#B07848', 0.75);
  scene.add(hemi);
  const bounce = new THREE.PointLight('#FFC994', 3.2, 6, 1.6);
  bounce.position.set(0.2, 0.5, 1.2);
  scene.add(bounce);
  // A soft key from the camera side, so the sheets read even in the jaali's shadow.
  const key = new THREE.SpotLight('#FFE9D0', 9, 7, 0.75, 0.9, 1.5);
  key.position.set(0.8, 2.6, 2.4);
  key.target.position.set(-0.3, 0.2, 0.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  // Sunlight off the floor, falling on the door.
  const doorLight = new THREE.SpotLight('#FFD6A8', 6, 10, 0.9, 1, 1.0);
  doorLight.position.set(DOOR.x + 0.2, 1.6, 3.0);
  doorLight.target.position.set(DOOR.x, 0.9, WALL_Z);
  scene.add(doorLight, doorLight.target);


  /* ------------------------------------------------------------ the door --- */

  const brass = new THREE.MeshPhysicalMaterial({ color: '#D7A94B', metalness: 1, roughness: 0.3, envMapIntensity: 0.9 });

  // A haveli door: two leaves of dark teak in raised panels, studded with brass, in a carved stone surround.
  {
    const teak = new THREE.MeshPhysicalMaterial({
      color: '#E8B48A', map: retile(woodD, [0.6, 1.4], Math.PI / 2), normalMap: retile(woodN, [0.6, 1.4], Math.PI / 2), roughnessMap: retile(woodR, [0.6, 1.4], Math.PI / 2),
      roughness: 0.6, clearcoat: 0.08, envMapIntensity: 0.12,
    });
    const g = new THREE.Group();
    g.position.set(DOOR.x, 0, WALL_Z + 0.01);
    scene.add(g);
    const leafW = DOOR.w / 2 - 0.006;
    const studGeo = new THREE.SphereGeometry(0.011, 12, 8, 0, TAU, 0, Math.PI / 2);
    studGeo.rotateX(Math.PI / 2);
    const studs = [];
    for (const side of [-1, 1]) {
      const cx = side * (leafW / 2 + 0.003);
      put(g, new RoundedBoxGeometry(leafW, DOOR.h, 0.06, 2, 0.008), teak, cx, DOOR.h / 2, 0.03);
      // Three raised panels down each leaf.
      const panels = [[1.72, 0.62], [1.02, 0.6], [0.36, 0.5]];
      for (const [py, ph] of panels) {
        put(g, new RoundedBoxGeometry(leafW - 0.14, ph, 0.03, 3, 0.012), teak, cx, py, 0.07);
        put(g, new RoundedBoxGeometry(leafW - 0.22, ph - 0.1, 0.02, 3, 0.008), teak, cx, py, 0.086);
      }
      // Brass studs along the rails and stiles.
      for (const y of [0.08, 0.66, 1.36, 2.08]) for (let k = 0; k < 5; k++) studs.push([cx - leafW / 2 + 0.06 + (k * (leafW - 0.12)) / 4, y]);
      for (let k = 1; k < 13; k++) { const y = 0.08 + (k * 2.0) / 13; studs.push([cx - side * (leafW / 2 - 0.03), y]); studs.push([cx + side * (leafW / 2 - 0.03), y]); }
      // A ring handle each side of the meeting stiles.
      put(g, new THREE.TorusGeometry(0.045, 0.007, 10, 36), brass, side * 0.07, 1.08, 0.075);
      put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 24), brass, side * 0.07, 1.13, 0.065, { rx: Math.PI / 2 });
    }
    const si = new THREE.InstancedMesh(studGeo, brass, studs.length);
    const mm = new THREE.Matrix4();
    studs.forEach(([x, y], i) => { mm.makeTranslation(x, y, 0.062); si.setMatrixAt(i, mm); });
    si.castShadow = true;
    g.add(si);
    // The stone surround: jambs, a lintel and a little chhajja over it.
    const surround = stone([0.6, 0.6], '#F2D3A6');
    put(g, new RoundedBoxGeometry(0.16, DOOR.h + 0.16, 0.1, 2, 0.02), surround, -DOOR.w / 2 - 0.08, (DOOR.h + 0.16) / 2, 0.04);
    put(g, new RoundedBoxGeometry(0.16, DOOR.h + 0.16, 0.1, 2, 0.02), surround, DOOR.w / 2 + 0.08, (DOOR.h + 0.16) / 2, 0.04);
    put(g, new RoundedBoxGeometry(DOOR.w + 0.4, 0.18, 0.12, 2, 0.02), surround, 0, DOOR.h + 0.09, 0.05);
    put(g, new RoundedBoxGeometry(DOOR.w + 0.62, 0.07, 0.3, 2, 0.02), surround, 0, DOOR.h + 0.22, 0.13);
    put(g, new RoundedBoxGeometry(DOOR.w + 0.36, 0.04, 0.16, 2, 0.01), surround, 0, 0.02, 0.08);
  }


  /* -------------------------------------------------------------- the rug --- */

  // A hand-woven dhurrie under the prints: a maroon field, borders of gold and indigo, small woven motifs.
  {
    const tex = canvasTexture(2048, 1640, (g, w, h) => {
      const r = rng(31);
      g.fillStyle = '#5E1A1C';
      g.fillRect(0, 0, w, h);
      const band = (inset, width, colour) => { g.strokeStyle = colour; g.lineWidth = width; g.strokeRect(inset, inset, w - inset * 2, h - inset * 2); };
      band(40, 50, '#2C2A4E');
      band(90, 16, '#C9963E');
      band(140, 60, '#7A2426');
      band(185, 10, '#C9963E');
      // A row of woven diamonds in the wide border.
      g.fillStyle = '#C9963E';
      for (let x = 160; x < w - 140; x += 64) for (const y of [140, h - 140]) { g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 18, y); g.lineTo(x, y + 18); g.lineTo(x - 18, y); g.closePath(); g.fill(); }
      for (let y = 200; y < h - 180; y += 64) for (const x of [140, w - 140]) { g.beginPath(); g.moveTo(x, y - 18); g.lineTo(x + 18, y); g.lineTo(x, y + 18); g.lineTo(x - 18, y); g.closePath(); g.fill(); }
      // Small motifs scattered over the field.
      for (let y = 300; y < h - 260; y += 150) for (let x = 300 + ((y / 150) % 2) * 75; x < w - 260; x += 150) {
        g.fillStyle = '#8E3A2E';
        g.beginPath(); g.moveTo(x, y - 26); g.lineTo(x + 26, y); g.lineTo(x, y + 26); g.lineTo(x - 26, y); g.closePath(); g.fill();
        g.fillStyle = '#C9963E';
        g.fillRect(x - 5, y - 5, 10, 10);
      }
      // The weave: fine streaks of light and dark along the warp.
      for (let i = 0; i < 26000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(255,220,180,.05)'; g.fillRect(r() * w, r() * h, 1 + r() * 2, 5 + r() * 9); }
    });
    tex.anisotropy = 8;
    const rugMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.97, envMapIntensity: 0.1 });
    const rugMesh = put(scene, new THREE.PlaneGeometry(2.0, 1.6), rugMat, FAN.x + 0.05, 0.0025, FAN.z - 0.3, { rx: -Math.PI / 2, cast: false });
    rugMesh.receiveShadow = true;
  }

  /* ------------------------------------------------------------ the chowki --- */

  const wood = (repeat, rotation = 0) => new THREE.MeshPhysicalMaterial({
    color: '#FFE6D2', map: retile(woodD, repeat, rotation), normalMap: retile(woodN, repeat, rotation), roughnessMap: retile(woodR, repeat, rotation),
    roughness: 0.6, clearcoat: 0.12, clearcoatRoughness: 0.4, envMapIntensity: 0.12,
  });
  const chowki = new THREE.Group();
  chowki.position.set(CHOWKI.x, 0, CHOWKI.z);
  scene.add(chowki);
  put(chowki, new RoundedBoxGeometry(CHOWKI.w, 0.045, CHOWKI.d, 3, 0.012), wood([1, 1], Math.PI / 2), 0, CHOWKI.top - 0.0225, 0);
  // Apron with a carved scallop, and turned legs with brass caps.
  for (const [w, d, x, z] of [[CHOWKI.w - 0.08, 0.025, 0, CHOWKI.d / 2 - 0.05], [CHOWKI.w - 0.08, 0.025, 0, -CHOWKI.d / 2 + 0.05], [0.025, CHOWKI.d - 0.08, CHOWKI.w / 2 - 0.05, 0], [0.025, CHOWKI.d - 0.08, -CHOWKI.w / 2 + 0.05, 0]]) {
    put(chowki, new RoundedBoxGeometry(w, 0.07, d, 2, 0.008), wood([1, 0.2]), x, CHOWKI.top - 0.08, z);
  }
  const leg = lathe([[0.001, 0], [0.032, 0], [0.034, 0.02], [0.022, 0.05], [0.03, 0.09], [0.036, 0.13], [0.024, 0.18], [0.02, 0.22], [0.03, 0.25], [0.03, 0.276], [0.001, 0.276]], 24);
  const cap = lathe([[0.001, 0], [0.034, 0], [0.036, 0.012], [0.02, 0.02], [0.001, 0.02]], 24);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    put(chowki, leg, wood([0.3, 0.3]), sx * (CHOWKI.w / 2 - 0.07), 0, sz * (CHOWKI.d / 2 - 0.07));
    put(chowki, cap, brass, sx * (CHOWKI.w / 2 - 0.07), 0, sz * (CHOWKI.d / 2 - 0.07));
  }

  // A gaddi along the back wall: a low mattress in maroon silk with bolsters.
  const silk = new THREE.MeshPhysicalMaterial({ color: '#7A1F23', roughness: 0.55, sheen: 1, sheenColor: new THREE.Color('#E58A6E'), sheenRoughness: 0.45 });
  const gold = new THREE.MeshPhysicalMaterial({ color: '#C9973D', roughness: 0.4, metalness: 0.6, sheen: 0.6, sheenColor: new THREE.Color('#FFD98A') });
  put(scene, new RoundedBoxGeometry(1.9, 0.12, 0.62, 4, 0.05), silk, 1.65, 0.06, WALL_Z + 0.36);
  put(scene, new RoundedBoxGeometry(1.92, 0.02, 0.64, 2, 0.008), gold, 1.65, 0.115, WALL_Z + 0.36);
  for (const x of [0.95, 2.38]) {
    const b = put(scene, new THREE.CapsuleGeometry(0.1, 0.36, 8, 24), silk, x, 0.21, WALL_Z + 0.3, { rz: Math.PI / 2 });
    for (const dx of [-0.2, 0.2]) put(scene, new THREE.TorusGeometry(0.098, 0.008, 8, 32), gold, x + dx, 0.21, WALL_Z + 0.3, { ry: Math.PI / 2 });
    b.rotation.y = 0.12;
  }

  /* -------------------------------------------- the thali and its things --- */

  const thali = new THREE.Group();
  thali.position.set(SHEET_A.x + 0.52, CHOWKI.top, SHEET_A.z - 0.2);
  scene.add(thali);
  put(thali, lathe([[0.001, 0], [0.15, 0], [0.165, 0.004], [0.175, 0.016], [0.18, 0.02], [0.172, 0.02], [0.16, 0.008], [0.001, 0.006]], 64), brass, 0, 0, 0);
  // Engraving: fine rings on the plate.
  for (const r of [0.05, 0.095, 0.13]) put(thali, new THREE.TorusGeometry(r, 0.0012, 4, 64), new THREE.MeshPhysicalMaterial({ color: '#8A6420', metalness: 1, roughness: 0.5 }), 0, 0.0065, 0, { rx: Math.PI / 2, cast: false });
  // A steel katori of fresh paste.
  const steel = new THREE.MeshPhysicalMaterial({ color: '#D9DCE0', metalness: 1, roughness: 0.18, envMapIntensity: 1 });
  put(thali, lathe([[0.001, 0], [0.03, 0], [0.045, 0.012], [0.052, 0.034], [0.054, 0.036], [0.05, 0.036], [0.048, 0.034], [0.04, 0.014], [0.026, 0.004], [0.001, 0.004]], 48), steel, -0.06, 0.007, -0.05);
  const pasteMat = new THREE.MeshPhysicalMaterial({ color: '#3A2010', roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  put(thali, new THREE.CircleGeometry(0.047, 40), pasteMat, -0.06, 0.035, -0.05, { rx: -Math.PI / 2 });
  // Henna cones: clear film round dark paste, the tip cut, the top folded and taped.
  const film = new THREE.MeshPhysicalMaterial({ color: '#E2CDB0', roughness: 0.12, transparent: true, opacity: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false });
  const coneGeo = new THREE.ConeGeometry(0.017, 0.13, 24, 1, true);
  const pasteCone = new THREE.ConeGeometry(0.0155, 0.125, 24);
  const tape = new THREE.MeshStandardMaterial({ color: '#F1EAD8', roughness: 0.7 });
  const makeCone = () => {
    const g = new THREE.Group();
    put(g, pasteCone, pasteMat, 0, 0, 0);
    put(g, coneGeo, film, 0, 0.002, 0, { cast: false });
    // The cone's tip is at +y; its wide end, folded over and taped, at -y.
    put(g, new THREE.CylinderGeometry(0.012, 0.0175, 0.026, 20), film, 0, -0.078, 0, { cast: false });
    put(g, new THREE.CylinderGeometry(0.012, 0.0075, 0.022, 20), new THREE.MeshPhysicalMaterial({ color: '#E7DCC8', roughness: 0.35, transparent: true, opacity: 0.6 }), 0, -0.1, 0);
    put(g, new THREE.CylinderGeometry(0.0182, 0.0182, 0.012, 20), tape, 0, -0.05, 0);
    return g;
  };
  for (const [x, z, ry] of [[0.05, 0.05, 0.4], [0.075, -0.02, 0.15], [0.02, 0.1, 0.75]]) {
    const c = makeCone();
    c.rotation.set(0, ry, Math.PI / 2 - 0.08);
    c.position.set(x, 0.024, z);
    thali.add(c);
  }

  // Beside the sheet, in the hero's frame: a cone ready to use and a couple of flowers.
  {
    const c = makeCone();
    c.position.set(SHEET_A.x + 0.03, CHOWKI.top + 0.017, SHEET_A.z - SHEET.h / 2 - 0.06);
    c.rotation.set(0, 0.12, Math.PI / 2 - 0.05);
    scene.add(c);
  }
  // Lemon halves and cotton.
  const rind = new THREE.MeshPhysicalMaterial({ color: '#F2C71E', roughness: 0.5, clearcoat: 0.3 });
  const lemonFace = new THREE.MeshStandardMaterial({
    roughness: 0.45,
    map: canvasTexture(256, 256, (g, w) => {
      g.fillStyle = '#F7E27C';
      g.fillRect(0, 0, w, w);
      g.fillStyle = '#FFF4C2';
      g.beginPath(); g.arc(w / 2, w / 2, w * 0.47, 0, TAU); g.fill();
      g.fillStyle = '#F4D850';
      for (let k = 0; k < 9; k++) {
        g.beginPath();
        g.moveTo(w / 2, w / 2);
        g.arc(w / 2, w / 2, w * 0.43, (k * TAU) / 9 + 0.05, ((k + 1) * TAU) / 9 - 0.05);
        g.fill();
      }
      g.fillStyle = '#FFF4C2';
      g.beginPath(); g.arc(w / 2, w / 2, w * 0.05, 0, TAU); g.fill();
    }),
  });
  for (const [x, z, ry] of [[-0.11, 0.06, 0.3], [-0.05, 0.11, 1.4]]) {
    const l = new THREE.Group();
    put(l, new THREE.SphereGeometry(0.028, 24, 12, 0, TAU, 0, Math.PI / 2), rind, 0, 0, 0, { rx: Math.PI });
    put(l, new THREE.CircleGeometry(0.028, 32), lemonFace, 0, 0.0005, 0, { rx: -Math.PI / 2 });
    l.position.set(x, 0.035, z);
    l.rotation.set(-0.15, ry, 0.1);
    thali.add(l);
  }
  const cottonGeo = new THREE.IcosahedronGeometry(0.016, 3);
  {
    const p = cottonGeo.attributes.position;
    const r2 = rng(5);
    for (let i = 0; i < p.count; i++) { const k = 1 + (r2() - 0.5) * 0.35; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
    cottonGeo.computeVertexNormals();
  }
  const cotton = new THREE.MeshStandardMaterial({ color: '#FBF8F2', roughness: 1 });
  for (const [x, z] of [[0.1, -0.09], [0.125, -0.06], [0.09, -0.12]]) put(thali, cottonGeo, cotton, x, 0.02, z);

  /* ------------------------------------------------------------ marigolds --- */

  const marigold = marigoldGeometry();
  const petalOrange = new THREE.MeshStandardMaterial({ color: '#F28A12', roughness: 0.62, side: THREE.DoubleSide });
  const petalYellow = new THREE.MeshStandardMaterial({ color: '#F7B70C', roughness: 0.62, side: THREE.DoubleSide });
  const heads = [
    [SHEET_A.x + SHEET.w / 2 + 0.06, CHOWKI.top + 0.02, SHEET_A.z - 0.12, 1], [SHEET_A.x - SHEET.w / 2 - 0.05, CHOWKI.top + 0.02, SHEET_A.z - 0.16, 0],
    [CHOWKI.x - 0.52, CHOWKI.top + 0.02, CHOWKI.z - 0.3, 1], [CHOWKI.x + 0.2, CHOWKI.top + 0.04, CHOWKI.z - 0.2, 0],
    [-0.62, 0.02, 1.18, 1], [-1.62, 0.02, 0.2, 0], [-1.5, 0.02, 0.32, 1], [0.95, 0.02, 0.7, 1], [1.05, 0.02, 0.58, 0],
  ];
  for (const [x, y, z, o] of heads) {
    const m = put(scene, marigold, o ? petalOrange : petalYellow, x, y, z, { ry: rand() * TAU });
    m.scale.setScalar(0.85 + rand() * 0.3);
  }
  // Loose petals scattered on the chowki's edges and the floor.
  const petalGeo = new THREE.CircleGeometry(0.0075, 12);
  {
    const p = petalGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 1.25, y = p.getY(i) * 0.85;
      // Cupped, with a frilled edge.
      const r = Math.hypot(x, y) / 0.0094;
      p.setXYZ(i, x, y, r * r * 0.0022 + Math.sin(Math.atan2(y, x) * 7) * 0.0004 * r);
    }
    petalGeo.computeVertexNormals();
  }
  const loose = [];
  const scatter = (n, cx, cz, rx, rz, y, avoid) => {
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 2 * rx, z = cz + (rand() - 0.5) * 2 * rz;
      if (avoid && avoid(x, z)) continue;
      loose.push([x, y + rand() * 0.002, z, rand() * TAU, rand() < 0.6]);
    }
  };
  const onSheet = (x, z) => Math.abs(x - SHEET_A.x) < SHEET.w / 2 + 0.02 && Math.abs(z - SHEET_A.z) < SHEET.h / 2 + 0.02;
  const onThali = (x, z) => Math.hypot(x - thali.position.x, z - thali.position.z) < 0.19;
  scatter(70, CHOWKI.x, CHOWKI.z, CHOWKI.w / 2 - 0.03, CHOWKI.d / 2 - 0.03, CHOWKI.top + 0.001, (x, z) => onSheet(x, z) || onThali(x, z) || Math.hypot(x - CHOWKI.x, (z - CHOWKI.z) * 1.4) < 0.42);
  const onFan = (x, z) => Math.abs(x - FAN.x - 0.05) < 1.04 && Math.abs(z - FAN.z + 0.3) < 0.84;
  const onChowkiFoot = (x, z) => Math.abs(x - CHOWKI.x) < CHOWKI.w / 2 + 0.02 && Math.abs(z - CHOWKI.z) < CHOWKI.d / 2 + 0.02;
  scatter(260, -0.4, 0.55, 1.9, 1.1, 0.0015, (x, z) => onFan(x, z) || onChowkiFoot(x, z) || (rand() < Math.min(0.85, Math.hypot(x + 0.6, z - 0.6) * 0.45)));
  for (const [mat, pick] of [[petalOrange, true], [petalYellow, false]]) {
    const items = loose.filter((l) => l[4] === pick);
    const inst = new THREE.InstancedMesh(petalGeo, mat, items.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    items.forEach(([x, y, z, r], i) => {
      e.set(-Math.PI / 2 + (rand() - 0.5) * 0.3, 0, r);
      q.setFromEuler(e);
      m4.compose(V(x, y, z), q, V(1, 1, 1).multiplyScalar(0.8 + rand() * 0.5));
      inst.setMatrixAt(i, m4);
    });
    inst.castShadow = true;
    inst.receiveShadow = true;
    scene.add(inst);
  }

  // Marigold strands hanging either side of the door.
  for (const side of [-1, 1]) {
    for (let k = 0; k < 15; k++) {
      const m = put(scene, marigold, k % 2 ? petalYellow : petalOrange, DOOR.x + side * (DOOR.w / 2 - 0.19), 2.12 - k * 0.07, WALL_Z + 0.12, { rx: Math.PI / 2 });
      m.scale.setScalar(1.15);
    }
  }
  // A brass vase of marigolds in each niche.
  for (const n of niches) {
    const v = new THREE.Group();
    v.position.set(n.x, n.sill, WALL_Z - WALL_T + 0.24);
    scene.add(v);
    put(v, lathe([[0.001, 0], [0.05, 0], [0.07, 0.06], [0.075, 0.1], [0.05, 0.16], [0.035, 0.2], [0.05, 0.23], [0.001, 0.23]], 40), brass, 0, 0, 0);
    for (let k = 0; k < 5; k++) {
      const a = (k * TAU) / 5;
      const m = put(v, marigold, k % 2 ? petalYellow : petalOrange, Math.cos(a) * 0.05, 0.26 + (k % 2) * 0.03, Math.sin(a) * 0.04);
      m.rotation.set(Math.cos(a) * 0.5, a, Math.sin(a) * 0.5);
    }
  }

  /* ------------------------------------------------------------ the sheets --- */

  const flakes = flakeTexture(theme.seed || 3);
  const paperMat = (st) => new THREE.MeshStandardMaterial({ color: '#FFFDF8', map: st?.printTex ?? null, roughness: 0.92, envMapIntensity: 0.15 });
  /** A sheet: paper, and the design's place on it, as a group lying flat at `at`. */
  function makeSheet(st, at, ry) {
    const g = new THREE.Group();
    g.position.copy(at);
    g.rotation.y = ry;
    scene.add(g);
    // The paper, white past the printed area.
    put(g, new THREE.PlaneGeometry(SHEET.w, SHEET.h), new THREE.MeshStandardMaterial({ color: '#FFFDF8', roughness: 0.92, envMapIntensity: 0.15 }), 0, 0, 0, { rx: -Math.PI / 2, cast: true });
    if (!st) return { g };
    const artH = SHEET.art, artW = artH * st.aspect;
    put(g, new THREE.PlaneGeometry(artW, artH), paperMat(st), 0, 0.0002, 0.005, { rx: -Math.PI / 2, cast: false });
    return { g, artW, artH };
  }
  /** Paste on a sheet's design, and the stain it leaves under it. */
  function addPaste(sheet, st) {
    const geo = new THREE.PlaneGeometry(sheet.artW, sheet.artH);
    const wet = new THREE.MeshPhysicalMaterial({
      color: '#3B1A0B', roughness: 0.3, clearcoat: 0.85, clearcoatRoughness: 0.12,
      normalMap: st.normalTex, normalScale: new THREE.Vector2(1.6, 1.6), alphaMap: st.maskTex,
      alphaToCoverage: true, envMapIntensity: 0.9,
    });
    pasteShader(wet, st, flakes);
    const paste = put(sheet.g, geo, wet, 0, 0.0009, 0.005, { rx: -Math.PI / 2, cast: false });
    const stainMat = new THREE.MeshStandardMaterial({ color: '#D46A1C', roughness: 0.75, alphaMap: st.maskTex, alphaToCoverage: true });
    pasteShader(stainMat, st, flakes);
    stainMat.userData.uniforms.uSoft.value.set(0.22, 0.55);
    const stain = put(sheet.g, geo, stainMat, 0, 0.0004, 0.005, { rx: -Math.PI / 2, cast: false });
    stain.visible = false;
    return { paste, wet, stain, stainMat };
  }

  const bridalSt = stencilImages[BRIDAL] ? readStencil(stencilImages[BRIDAL], { mode: 'radial', centre: [0.5, 0.56] }) : null;
  const sheetA = makeSheet(bridalSt, SHEET_A, 0.05);
  const pasteA = bridalSt ? addPaste(sheetA, bridalSt) : null;

  // The prints, dealt on to the marble one after another; the traced one lands last, on top.
  const tracedSt = stencilImages[TRACED] ? readStencil(stencilImages[TRACED], { mode: 'steps', steps: 4 }) : null;
  // A loose pile, dealt one on another; the traced design last, square on top.
  const rp = rng(23);
  const FAN_POSE = PRINTS.map((_, n) => (n === PRINTS.length - 1 ? [0.04, -0.5, 0.04] : [((n % 4) - 1.5) * 0.17 + (rp() - 0.5) * 0.06, (Math.floor(n / 4) - 1) * 0.2 + 0.06 + (rp() - 0.5) * 0.06, (rp() - 0.5) * 0.7]));
  /** A glossy photo print with a thin white border, lying flat. */
  const PHOTO = { w: 0.2, h: 0.34, border: 0.008 };
  function makePhoto(im, at, ry) {
    const g = new THREE.Group();
    g.position.copy(at);
    g.rotation.y = ry;
    scene.add(g);
    put(g, new THREE.PlaneGeometry(PHOTO.w + PHOTO.border * 2, PHOTO.h + PHOTO.border * 2), new THREE.MeshStandardMaterial({ color: '#FBF8F2', roughness: 0.6 }), 0, 0, 0, { rx: -Math.PI / 2 });
    if (im) {
      const t = new THREE.Texture(im);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      t.needsUpdate = true;
      put(g, new THREE.PlaneGeometry(PHOTO.w, PHOTO.h), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.25 }), 0, 0.0003, 0, { rx: -Math.PI / 2, cast: false });
    }
    return { g };
  }
  const prints = PRINTS.map((id, n) => {
    const [dx, dz, ry] = FAN_POSE[n];
    const rest = V(FAN.x + dx, FAN.y + n * 0.0011, FAN.z + dz);
    const sh = id === TRACED ? makeSheet(tracedSt, rest, ry) : makePhoto(stencilImages[id], rest, ry);
    return { ...sh, rest, ry };
  });
  const sheetB = prints[prints.length - 1];
  const pasteB = tracedSt ? addPaste(sheetB, tracedSt) : null;

  // The cone that traces sheet B.
  const tracer = makeCone();
  // Seen up close and moving: a solid cone. The clear film doubles up under motion blur, and its shadow reads as a smudge.
  const coneFilm = new THREE.MeshPhysicalMaterial({ color: '#A8693A', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.8 });
  tracer.traverse((o) => { if (o.isMesh) { o.castShadow = false; if (o.material === film) o.material = coneFilm; } });
  
  scene.add(tracer);
  tracer.visible = false;

  /* ------------------------------------------------------- the story beats --- */

  let statements = 0;
  const roles = scenes.map((s) =>
    s.kind === 'hero' ? 'pipe'
      : s.kind === 'statement' ? ['prints', 'steps', 'stain'][Math.min(statements++, 2)]
        : s.kind === 'end' ? 'end' : 'wide');
  const sceneOf = (role) => scenes[roles.indexOf(role)];
  const pipeS = sceneOf('pipe'), printsS = sceneOf('prints'), stepsS = sceneOf('steps'), stainS = sceneOf('stain');

  // Bridal paste: piped through the hero.
  const pipeA = pipeS ? { a: pipeS.start - 0.8, b: pipeS.end - 0.6 } : { a: -1, b: 0 };
  if (pipeS) { events.magic.push(pipeA.a); events.drops.push(pipeS.end); }
  // Prints: one lands every so often through the first statement.
  const deal = printsS ? prints.map((_, n) => printsS.start - 0.35 + n * Math.min(0.26, (printsS.end - printsS.start - 0.6) / prints.length)) : prints.map(() => -1);
  if (stepsS) deal[deal.length - 1] = stepsS.start - 0.75;
  deal.forEach((t) => t > 0 && events.rustles.push(t + 0.38));
  // Tracing: four steps, a short pause between each.
  const stepWin = stepsS ? { a: stepsS.start + 0.3, b: stepsS.end - 0.45 } : null;
  if (stepWin) for (let k = 0; k < 4; k++) events.scribbles.push(stepWin.a + ((stepWin.b - stepWin.a) * k) / 4);
  // Stain: dry, flake, deepen.
  const stainT = stainS ? { dry: stainS.start - 0.1, flake: stainS.start + 1.0, gone: stainS.start + Math.min(2.7, (stainS.end - stainS.start) * 0.62), deep: stainS.end + 0.2 } : null;

  const tracedProg = (t) => {
    if (!stepWin || t < stepWin.a) return -1;
    const u = clamp((t - stepWin.a) / (stepWin.b - stepWin.a)) * 4;
    const k = Math.min(3, Math.floor(u));
    // Each step: pipe for 78% of its time, then hold.
    return k + Math.min(1, (u - k) / 0.78);
  };
  /** Where the tracing cone's tip is: the middle of the paste most recently piped. */
  const tipAt = (p) => {
    const f = tracedSt.front;
    if (!f.length) return null;
    let lo = 0, hi = f.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (f[mid][0] < p) lo = mid + 1; else hi = mid; }
    let sx = 0, sy = 0, n = 0;
    for (let i = Math.max(0, lo - 14); i < lo; i++) { sx += f[i][1]; sy += f[i][2]; n++; }
    if (!n) return null;
    return [sx / n, sy / n];
  };

  // Dried-paste crumbs that drop on to the sheet as the paste comes away.
  const crumbs = [];
  if (pasteA && stainT) {
    const geo = new THREE.DodecahedronGeometry(0.0016, 0);
    const mat = new THREE.MeshStandardMaterial({ color: '#3E2716', roughness: 0.95 });
    const count = 90;
    const inst = new THREE.InstancedMesh(geo, mat, count);
    inst.castShadow = true;
    const rc = rng(41);
    for (let i = 0; i < count; i++) {
      crumbs.push({
        ...(() => { const q = bridalSt.spots[Math.floor(rc() * bridalSt.spots.length)] || [0.5, 0.5]; return { x: (q[0] - 0.5) * sheetA.artW, z: (q[1] - 0.5) * sheetA.artH + 0.005 }; })(),
        at: stainT.flake + rc() * (stainT.gone - stainT.flake), dx: (rc() - 0.5) * 0.008, dz: (rc() - 0.5) * 0.008, s: 0.5 + rc() * 0.8, r: rc() * TAU,
      });
    }
    sheetA.g.add(inst);
    crumbs.inst = inst;
  }

  /* --------------------------------------------------------------- shots --- */

  const A = SHEET_A, B = sheetB.rest;
  /**
   * A framing of a flat thing on the floor or the chowki: `d` metres away,
   * `el` above the horizontal, from `yaw` round to the right. The look point
   * sits a little beyond the target, so the target lands below the middle of
   * the frame, under the headline.
   */
  const orbit = (target, d, el, yaw = 0, below = 0.05) => {
    const dir = V(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    const p = target.clone().addScaledVector(dir, d);
    const away = V(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar((d * below) / Math.sin(el));
    return { p, l: target.clone().add(away) };
  };
  const SHOTS = {
    pipe: () => ({ from: orbit(V(A.x, A.y, A.z + 0.03), 0.82, 1.08, 0.12, 0.01), to: orbit(A, 1.36, 1.0, 0.04) }),
    prints: () => ({ from: orbit(FAN, 2.75, 1.1, -0.22, 0.07), to: orbit(FAN, 2.55, 1.12, -0.15, 0.07) }),
    steps: () => ({ from: orbit(B, 1.42, 0.92, 0.16), to: orbit(B, 1.32, 0.95, 0.1) }),
    stain: () => ({ from: orbit(A, 1.3, 1.12, -0.35), to: orbit(A, 1.2, 1.15, -0.28) }),
    wide: () => ({ from: { p: V(1.25, 1.05, 2.0), l: V(1.75, 0.95, -1.6) }, to: { p: V(1.15, 1.08, 1.85), l: V(1.7, 0.97, -1.6) } }),
    end: () => ({ from: { p: V(DOOR.x + 0.06, 1.12, 1.45), l: V(DOOR.x, 1.08, WALL_Z) }, to: { p: V(DOOR.x + 0.03, 1.1, 1.3), l: V(DOOR.x, 1.07, WALL_Z) } }),
  };
  const shotFor = (s, i) => ({ ...SHOTS[roles[i]](), glide: roles[i] === 'end' ? 1.0 : 0.75, lift: roles[i] === 'prints' ? 0.25 : 0 });

  /* -------------------------------------------------------------- update --- */

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const wetCol = col('#3B1A0B'), dryCol = col('#6B4A30'), orange = col('#D9681A'), deep = col('#6A1E10');
  return {
    shotFor,
    events,
    lens: {
      // Nothing glows and nothing is soft: everything in the frame stays sharp and clean.
      bloom: { strength: 0, threshold: 10 },
      aperture: { hero: 0.00002, statement: 0.00002, device: 0.00002, icons: 0.00002, features: 0.00002, end: 0.00002 },
    },
    update(t, m) {
      scene.environmentIntensity = m.env;
      sun.color.copy(m.sun);
      sun.intensity = 3.4 * m.sunOn;
      hemi.color.copy(m.fill);
      hemi.intensity = 0.75 * m.fillOn;
      skyMat.color.setRGB(1.15, 1.08, 1.0).multiplyScalar(0.85 + 0.15 * m.sunOn);

      // Sheet A: piped in the hero, then later dried, flaked and stained.
      if (pasteA) {
        const u = pasteA.wet.userData.uniforms;
        const p = pipeS ? eOut(prog(t, pipeA.a, pipeA.b)) * 0.7 + prog(t, pipeA.a, pipeA.b) * 0.3 : 1;
        u.uProg.value = p * 1.0005;
        const dry = stainT ? smooth(prog(t, stainT.dry, stainT.flake + 0.2)) : 0;
        pasteA.wet.color.copy(wetCol).lerp(dryCol, dry);
        pasteA.wet.roughness = 0.3 + 0.55 * dry;
        pasteA.wet.clearcoat = 0.85 * (1 - dry);
        pasteA.wet.normalScale.setScalar(1.6 - 0.5 * dry);
        u.uGone.value = stainT ? prog(t, stainT.flake, stainT.gone) * 1.02 : 0;
        const su = pasteA.stainMat.userData.uniforms;
        su.uProg.value = u.uProg.value;
        pasteA.stain.visible = Boolean(stainT) && t > stainT.flake - 0.05;
        if (stainT) pasteA.stainMat.color.copy(orange).lerp(deep, smooth(prog(t, stainT.flake + 0.3, stainT.deep)));
        if (crumbs.inst) {
          crumbs.forEach((c, i) => {
            const lt = t - c.at;
            const on = lt > 0;
            const k = eOut(clamp(lt / 0.35));
            const hop = on ? Math.sin(Math.PI * clamp(lt / 0.35)) * 0.006 : 0;
            e.set(c.r, c.r * 2, 0);
            q.setFromEuler(e);
            m4.compose(V(c.x + c.dx * k, on ? 0.0011 + hop : -1, c.z + c.dz * k), q, V(1, 0.5, 1).multiplyScalar(on ? c.s : 0.0001));
            crumbs.inst.setMatrixAt(i, m4);
          });
          crumbs.inst.instanceMatrix.needsUpdate = true;
        }
      }

      // The prints: each falls flat on to the floor with a little drift, then lies still.
      prints.forEach((pr, n) => {
        const t0 = deal[n];
        const lt = t0 < 0 ? 1 : t - t0;
        pr.g.visible = lt > 0;
        if (lt <= 0) return;
        const k = clamp(lt / 0.42);
        const fall = 1 - eOut(k);
        pr.g.position.set(pr.rest.x - 0.12 * fall, pr.rest.y + 0.28 * fall * fall, pr.rest.z + 0.05 * fall);
        pr.g.rotation.set(0.35 * fall * Math.sin(lt * 9), pr.ry - 0.5 * fall, 0.2 * fall * Math.cos(lt * 7));
      });

      // Sheet B: traced step by step, the cone at the tip.
      if (pasteB) {
        const p = tracedProg(t);
        pasteB.wet.userData.uniforms.uProg.value = p;
        const tracing = stepWin && t > stepWin.a && t < stepWin.b + 0.2 && p < 4;
        tracer.visible = Boolean(tracing);
        if (tracing) {
          const tip = tipAt(Math.max(0.0001, p));
          if (tip) {
            const local = V((tip[0] - 0.5) * sheetB.artW, 0, (tip[1] - 0.5) * sheetB.artH + 0.005);
            local.applyAxisAngle(V(0, 1, 0), sheetB.ry);
            // Lifted between strokes (a pause), down on the paper while piping.
            const frac = p - Math.floor(p);
            const lift = frac > 0.995 || frac < 0.002 ? 0.025 : 0.002;
            // Tip down, leaning back towards the camera like a hand holds it.
            tracer.scale.setScalar(1.15 * Math.max(0.01, eOut(prog(t, stepWin.a, stepWin.a + 0.3))));
            tracer.rotation.set(Math.PI - 0.5, 0.35, 0);
            const off = V(0, 0.065 * 1.15, 0).applyEuler(tracer.rotation);
            tracer.position.set(B.x + local.x - off.x, B.y + lift - off.y, B.z + local.z - off.z);
          }
        }
      }
    },
  };
}
