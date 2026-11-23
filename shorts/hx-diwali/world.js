/*
 * HEXAVO's Diwali greeting (Instagram, 8 Nov 2026): the front step of a home on Diwali night, in metres, ground at
 * y 0, the house wall at z -1.2 facing +z. A rangoli in front (centre z 0.3), a ring of clay diyas round it, diyas on
 * the steps and by the door, a marigold toran over the door, paper lanterns, fairy lights along the roof; a night sky
 * with neighbours' roofs and the fireworks. No deities or religious symbols: the lights are the subject.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { makeNoise, metal, normalMap, roughMap, scatter, turned } from './real.js';

const TAU = Math.PI * 2;
export const RANGOLI = { x: 0, z: 0.3, r: 0.55 };
export const WALL = -1.2;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const phys = (color, extra = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...extra });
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
/** A soft round dot, for glows and sparks. */
export const DOT = (() => { const t = canvasTexture(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }); return t; })();

/* ------------------------------------------------------------------ the rangoli --- */

/** A rangoli of coloured powder: rings of petals, lotus points and dots, eightfold. */
function rangoliTexture() {
  return ctex(2048, 2048, (c, w) => {
    const cx = w / 2, R = (w / 2) / 1.07 - 8;
    c.clearRect(0, 0, w, w);
    const rand = rng(91);
    const grain = (r) => { // powder: speckle over the last fill (seeded, so every render is the same)
      for (let k = 0; k < 2200; k++) { const a = rand() * TAU, d = rand() * r; c.fillStyle = `rgba(255,255,255,${rand() * 0.12})`; c.fillRect(cx + Math.cos(a) * d, cx + Math.sin(a) * d, 2, 2); }
    };
    const ring = (r0, r1, colour) => { c.fillStyle = colour; c.beginPath(); c.arc(cx, cx, r1, 0, TAU); c.arc(cx, cx, r0, 0, TAU, true); c.fill(); };
    const petals = (n, rIn, rOut, width, colour, offset = 0) => {
      c.fillStyle = colour;
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + offset;
        c.save(); c.translate(cx, cx); c.rotate(a);
        c.beginPath(); c.moveTo(rIn, 0); c.quadraticCurveTo((rIn + rOut) / 2, width, rOut, 0); c.quadraticCurveTo((rIn + rOut) / 2, -width, rIn, 0); c.fill();
        c.restore();
      }
    };
    const dots = (n, r, size, colour, offset = 0) => { c.fillStyle = colour; for (let k = 0; k < n; k++) { const a = (k / n) * TAU + offset; c.beginPath(); c.arc(cx + Math.cos(a) * r, cx + Math.sin(a) * r, size, 0, TAU); c.fill(); } };
    // Outer border: magenta, then a white line, then deep blue.
    ring(R * 0.9, R, '#c2185b'); ring(R * 0.885, R * 0.9, '#ffffff'); ring(R * 0.78, R * 0.885, '#1e3a8a');
    petals(32, R * 0.79, R * 0.99, R * 0.035, '#ffb300', TAU / 64);
    dots(32, R * 0.835, R * 0.018, '#ffffff');
    // Green field with orange lotus petals.
    ring(R * 0.58, R * 0.78, '#2e7d32');
    petals(16, R * 0.5, R * 0.8, R * 0.09, '#ff6f00');
    petals(16, R * 0.56, R * 0.75, R * 0.045, '#ffd54f');
    petals(16, R * 0.55, R * 0.74, R * 0.05, '#e91e63', TAU / 32);
    dots(16, R * 0.77, R * 0.02, '#ffffff', TAU / 32);
    // Inner: yellow, red star, white, a magenta centre flower.
    ring(R * 0.34, R * 0.5, '#fdd835');
    petals(8, R * 0.18, R * 0.52, R * 0.11, '#d32f2f');
    petals(8, R * 0.2, R * 0.46, R * 0.05, '#ff8a65', TAU / 16);
    ring(R * 0.15, R * 0.2, '#ffffff');
    petals(8, R * 0.04, R * 0.17, R * 0.05, '#ad1457');
    c.fillStyle = '#ffeb3b'; c.beginPath(); c.arc(cx, cx, R * 0.05, 0, TAU); c.fill();
    dots(8, R * 0.42, R * 0.016, '#ffffff', TAU / 16);
    // Powder: every pixel takes its colour from a few pixels away (grainy borders), grain by grain lighter or
    // darker; the outer edge is broken up and loose grains are spilled round it.
    const src = c.getImageData(0, 0, w, w), dst = c.createImageData(w, w);
    const S = src.data, D = dst.data;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const jx = Math.min(w - 1, Math.max(0, x + Math.round((rand() - 0.5) * 9))), jy = Math.min(w - 1, Math.max(0, y + Math.round((rand() - 0.5) * 9)));
      const i = (y * w + x) * 4, j = (jy * w + jx) * 4;
      const d = Math.hypot(x - cx, y - cx);
      let a = S[j + 3];
      if (d > R * 0.97) a *= rand() < (R * 1.02 - d) / (R * 0.05) ? 1 : 0;
      const k = 0.82 + rand() * 0.3;
      D[i] = Math.min(255, S[j] * k); D[i + 1] = Math.min(255, S[j + 1] * k); D[i + 2] = Math.min(255, S[j + 2] * k); D[i + 3] = a;
    }
    c.putImageData(dst, 0, 0);
    const spill = ['#c2185b', '#1e3a8a', '#ffb300', '#ffffff'];
    for (let k = 0; k < 9000; k++) { const ang = rand() * TAU, d = R * (0.99 + Math.pow(rand(), 3) * 0.06); c.fillStyle = spill[k % 4]; c.globalAlpha = 0.4 + rand() * 0.5; c.fillRect(cx + Math.cos(ang) * d, cx + Math.sin(ang) * d, 2, 2); }
    c.globalAlpha = 1;
  });
}
/** Fine raised grains of powder, for the rangoli's surface. */
const powderGrain = makeNoise(17);
function rangoliBump() { return normalMap(512, (u, v) => powderGrain(u, v, 3, 96) * 0.6 + powderGrain(u, v, 2, 24) * 0.4, 3.5, [1, 1]); }

/* ------------------------------------------------------------------ a diya --- */

const clayNoise = makeNoise(41);
const clayMap = ctex(256, 256, (c, w, h) => { const img = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = clayNoise(x / w, y / h, 5, 6), f = 0.78 + n * 0.45 + (Math.random() - 0.5) * 0.08, i = (y * w + x) * 4; img.data[i] = 172 * f; img.data[i + 1] = 88 * f; img.data[i + 2] = 52 * f; img.data[i + 3] = 255; } c.putImageData(img, 0, 0); });
const clay = phys('#ffffff', { map: clayMap, roughness: 1, roughnessMap: roughMap(128, 0.8, 0.3, 8), normalMap: normalMap(256, (u, v) => clayNoise(u, v, 4, 24), 2.2, [2, 1]), normalScale: new THREE.Vector2(0.5, 0.5) });
const clayRim = phys('#b8653a', { roughness: 0.7 });
/** A candle-type flame: a blue root, a white-gold core, orange edges fading out, drawn soft. */
const FLAME = (() => { const t = canvasTexture(128, 256, (c, w, h) => {
  c.filter = 'blur(5px)';
  const tear = (cx, base, hw, ht) => { c.beginPath(); c.moveTo(cx, base - ht); c.bezierCurveTo(cx + hw * 0.55, base - ht * 0.55, cx + hw, base - ht * 0.15, cx, base); c.bezierCurveTo(cx - hw, base - ht * 0.15, cx - hw * 0.55, base - ht * 0.55, cx, base - ht); c.fill(); };
  c.fillStyle = 'rgba(255,120,30,.55)'; tear(w / 2, h - 18, 46, 220);
  c.fillStyle = 'rgba(255,190,70,.9)'; tear(w / 2, h - 22, 34, 185);
  c.fillStyle = 'rgba(255,240,190,1)'; tear(w / 2, h - 30, 20, 130);
  c.fillStyle = 'rgba(255,255,245,1)'; tear(w / 2, h - 34, 10, 70);
  c.filter = 'blur(3px)'; c.fillStyle = 'rgba(80,130,255,.7)'; c.beginPath(); c.ellipse(w / 2, h - 24, 14, 10, 0, 0, TAU); c.fill();
}); return t; })();
const oil = phys('#6b4a10', { roughness: 0.1, clearcoat: 1 });
const DIYA_SHAPE = [[0, 0], [0.018, 0], [0.026, 0.006], [0.034, 0.016], [0.036, 0.02], [0.033, 0.021], [0.026, 0.014], [0, 0.012]];
/** One clay diya; returns {group, set(on, t)} where `on` 0..1 lights it. */
export function diya(parent, x, z, y = 0, scale = 1, seed = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(scale); parent.add(g);
  put(g, turned(DIYA_SHAPE, 32), clay, 0, 0, 0);
  put(g, new THREE.TorusGeometry(0.034, 0.002, 6, 32).rotateX(Math.PI / 2), clayRim, 0, 0.02, 0, { cast: false });
  put(g, new THREE.CylinderGeometry(0.026, 0.026, 0.001, 24), oil, 0, 0.013, 0, { cast: false });
  // A cotton wick lying in the spout, its tip charred.
  put(g, new THREE.CylinderGeometry(0.0015, 0.002, 0.012, 6), std('#efe3c4', { roughness: 0.9 }), 0.02, 0.018, 0, { rz: -0.5, cast: false });
  put(g, new THREE.SphereGeometry(0.0016, 8, 6), std('#1a1410', { roughness: 0.9 }), 0.0245, 0.0215, 0, { cast: false });
  // The flame: a soft sprite rooted at the wick, swaying and stretching; a small warm halo round it.
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: FLAME, color: new THREE.Color(1.6, 1.45, 1.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  flame.center.set(0.5, 0.08); flame.position.set(0.0245, 0.021, 0); g.add(flame);
  const core = flame;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: new THREE.Color('#ff8a2a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  glow.position.set(0.0245, 0.032, 0); glow.scale.setScalar(0.07); g.add(glow);
  return {
    group: g,
    set(on, t) {
      const lit = on > 0.01;
      flame.visible = core.visible = glow.visible = lit;
      if (!lit) return;
      // Flicker: a slow breath, a quicker tremble, and now and then a gutter.
      const f = 1 + 0.1 * Math.sin(t * 9 + seed * 2.1) + 0.06 * Math.sin(t * 23 + seed) + 0.04 * Math.sin(t * 41 + seed * 3);
      flame.scale.set(0.011 * on * (2 - f), 0.034 * on * f, 1);
      flame.material.rotation = 0.07 * Math.sin(t * 5.3 + seed) + 0.03 * Math.sin(t * 13 + seed);
      glow.material.opacity = 0.42 * on * (0.85 + 0.15 * f);
      glow.scale.setScalar(0.07 * on * f);
    },
  };
}

/* ------------------------------------------------------------------ the home --- */

/** The front of the house: wall, arched door, steps, toran, lanterns, fairy lights. Returns {group, lanterns, fairy}. */
export function buildHome() {
  const g = new THREE.Group();
  // Courtyard: warm stone flags.
  const kn = makeNoise(23), kr = rng(5);
  const tones = Array.from({ length: 16 }, () => [96 + kr() * 14, 104 + kr() * 12, 98 + kr() * 10]);
  const flags = ctex(1024, 1024, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const tx = Math.floor(x / 256), ty = Math.floor(y / 256), [r0, g0, b0] = tones[ty * 4 + tx];
      const m = 0.82 + kn(x / w, y / h, 5, 6) * 0.35 + (Math.random() - 0.5) * 0.05;
      const seam = (x % 256 < 2 || y % 256 < 2) ? 0.55 : 1;
      const i = (y * w + x) * 4; img.data[i] = r0 * m * seam; img.data[i + 1] = g0 * m * seam; img.data[i + 2] = b0 * m * seam; img.data[i + 3] = 255;
    }
    c.putImageData(img, 0, 0);
  }, [8, 8]);
  put(g, new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), phys('#ffffff', { map: flags, roughness: 1, roughnessMap: roughMap(256, 0.55, 0.3, 6, [8, 8]), normalMap: normalMap(256, (u, v) => kn(u, v, 4, 16) * 0.5, 1.2, [8, 8]), normalScale: new THREE.Vector2(0.3, 0.3), clearcoat: 0.08, clearcoatRoughness: 0.5 }), 0, 0, 0, { cast: false });
  // Marigold and rose petals strewn round the rangoli, as it is decorated; a few drifted towards the steps.
  const pr = rng(61), petals = [];
  for (let k = 0; k < 420; k++) {
    const a = pr() * TAU, near = k < 340, d = near ? RANGOLI.r + 0.02 + Math.pow(pr(), 1.5) * 0.22 : RANGOLI.r + 0.2 + pr() * 0.9;
    const x = RANGOLI.x + Math.cos(a) * d, z = RANGOLI.z + Math.sin(a) * d;
    if (!near && z > RANGOLI.z + 0.3) continue;
    petals.push({ at: [x, 0.0035, z], turn: [(pr() - 0.5) * 0.4, pr() * 6, (pr() - 0.5) * 0.4], size: [0.006 + pr() * 0.004, 0.0012, 0.004 + pr() * 0.003], colour: ['#ff8c00', '#ffa000', '#ffc107', '#e65100', '#c2185b'][pr() < 0.12 ? 4 : Math.floor(pr() * 4)] });
  }
  // A petal: a curled, slightly cupped oval, not a flat chip.
  const petalGeo = new THREE.SphereGeometry(1, 18, 10, 0, TAU, 0, Math.PI * 0.5).scale(1, 0.6, 1);
  scatter(g, petalGeo, phys('#ffffff', { roughness: 0.7, sheen: 0.8, sheenColor: new THREE.Color('#ffd27a'), side: THREE.DoubleSide }), petals, false);
  const R = rangoliTexture();
  put(g, new THREE.CircleGeometry(RANGOLI.r * 1.07, 96).rotateX(-Math.PI / 2), std('#ffffff', { map: R, transparent: true, alphaTest: 0.05, roughness: 1, normalMap: rangoliBump(), normalScale: new THREE.Vector2(0.6, 0.6) }), RANGOLI.x, 0.002, RANGOLI.z, { cast: false });
  // Steps up to the door.
  const sn = makeNoise(9);
  const sandMap = ctex(512, 512, (c, w, h) => { const img = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = sn(x / w, (y / h) * 3, 5, 6), m = 0.9 + n * 0.18 + (Math.random() - 0.5) * 0.12, i = (y * w + x) * 4; img.data[i] = 190 * m; img.data[i + 1] = 176 * m; img.data[i + 2] = 158 * m; img.data[i + 3] = 255; } c.putImageData(img, 0, 0); }, [6, 2]);
  const stoneM = phys('#ffffff', { map: sandMap, roughness: 0.9, normalMap: normalMap(256, (u, v) => sn(u, v, 5, 20), 2.5, [3, 1]), normalScale: new THREE.Vector2(0.6, 0.6) });
  for (let k = 0; k < 3; k++) put(g, rbox(2.2 - k * 0.2, 0.15, 0.32, 0.01), stoneM, 0, 0.075 + k * 0.15, WALL + 0.48 - k * 0.16 - 0.16);
  // The wall: lime-washed, with a warm band; the arched doorway and a wooden door.
  const plaster = ctex(512, 512, (c, w, h) => { const img = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const n = sn(x / w + 0.3, y / h, 5, 5), m = 0.86 + n * 0.22 + (Math.random() - 0.5) * 0.04, i = (y * w + x) * 4; img.data[i] = 236 * m; img.data[i + 1] = 226 * m; img.data[i + 2] = 210 * m; img.data[i + 3] = 255; } c.putImageData(img, 0, 0); }, [4, 2]);
  const wallM = phys('#ffffff', { map: plaster, roughness: 0.95, normalMap: normalMap(256, (u, v) => sn(u + 0.5, v, 4, 12), 1.5, [4, 2]), normalScale: new THREE.Vector2(0.45, 0.45) });
  put(g, new THREE.BoxGeometry(8, 4.2, 0.3), wallM, 0, 2.1, WALL - 0.15);
  put(g, new THREE.BoxGeometry(8, 0.12, 0.34), std('#8d3b2c', { roughness: 0.7 }), 0, 3.3, WALL - 0.13);
  const doorG = new THREE.Group(); doorG.position.set(0, 0.45, WALL + 0.005); g.add(doorG);
  put(doorG, new THREE.BoxGeometry(1.2, 2.3, 0.08), std('#5d3a1a', { roughness: 0.55 }), 0, 1.15, 0.02);
  const wood = std('#7a4a24', { roughness: 0.5 });
  for (const x of [-0.29, 0.29]) {
    put(doorG, new THREE.BoxGeometry(0.54, 2.1, 0.05), wood, x, 1.07, 0.07);
    for (const y of [0.45, 1.05, 1.65]) put(doorG, new THREE.BoxGeometry(0.4, 0.42, 0.02), std('#6b3f1e', { roughness: 0.5 }), x, y, 0.105);
    for (let k = 0; k < 4; k++) put(doorG, new THREE.SphereGeometry(0.018, 12, 8), metal('#d4a537', 0.25), x, 0.3 + k * 0.5, 0.11);
  }
  put(doorG, new THREE.TorusGeometry(0.05, 0.008, 8, 20), metal('#d4a537', 0.25), -0.06, 1.05, 0.12);
  put(doorG, new THREE.TorusGeometry(0.05, 0.008, 8, 20), metal('#d4a537', 0.25), 0.06, 1.05, 0.12);
  // Frame and a carved lintel.
  put(doorG, new THREE.BoxGeometry(1.42, 0.16, 0.14), std('#4a2c12', { roughness: 0.6 }), 0, 2.36, 0.05);
  for (const x of [-0.66, 0.66]) put(doorG, new THREE.BoxGeometry(0.1, 2.3, 0.14), std('#4a2c12', { roughness: 0.6 }), x, 1.15, 0.05);
  // Toran: a marigold garland in a swag across the top, with mango leaves.
  const r = rng(11);
  const marigoldO = phys('#ff8c00', { roughness: 0.9, sheen: 0.6 }), marigoldY = phys('#ffc107', { roughness: 0.9, sheen: 0.6 }), leaf = std('#2e7d32', { roughness: 0.6, side: THREE.DoubleSide });
  const swag = (x0, x1, sag, y, n) => { for (let k = 0; k <= n; k++) { const p = k / n, x = x0 + (x1 - x0) * p; put(doorG, new THREE.SphereGeometry(0.035, 12, 10), k % 2 ? marigoldO : marigoldY, x, y - Math.sin(p * Math.PI) * sag, 0.14); } };
  swag(-0.72, 0.72, 0.18, 2.3, 30);
  for (let k = 0; k < 9; k++) { const x = -0.6 + k * 0.15; put(doorG, new THREE.SphereGeometry(0.05, 10, 8).scale(0.45, 1.3, 0.12), leaf, x, 2.12 - Math.sin(((x + 0.72) / 1.44) * Math.PI) * 0.16, 0.15, { rz: (r() - 0.5) * 0.3 }); }
  for (const x of [-0.72, 0.72]) for (let k = 0; k < 12; k++) put(doorG, new THREE.SphereGeometry(0.033, 10, 8), k % 2 ? marigoldO : marigoldY, x, 2.3 - k * 0.065, 0.14);
  // Two paper lanterns (akash kandil) hanging either side of the door.
  const lanterns = [-1.15, 1.15].map((x, k) => {
    const L = new THREE.Group(); L.position.set(x, 2.45, WALL + 0.35); g.add(L);
    put(L, new THREE.CylinderGeometry(0.004, 0.004, 0.6, 6), std('#222'), 0, 0.5, 0, { cast: false });
    const paperM = new THREE.MeshStandardMaterial({ color: k ? '#ff3d68' : '#ff9f1c', emissive: k ? '#ff2f5e' : '#ff8c1a', emissiveIntensity: 0, roughness: 0.8, side: THREE.DoubleSide });
    put(L, new THREE.CylinderGeometry(0.16, 0.16, 0.26, 6), paperM, 0, 0, 0, { cast: false });
    put(L, new THREE.ConeGeometry(0.16, 0.14, 6), paperM, 0, 0.2, 0, { cast: false });
    put(L, new THREE.ConeGeometry(0.16, 0.14, 6).rotateX(Math.PI), paperM, 0, -0.2, 0, { cast: false });
    for (let s = 0; s < 6; s++) { const a = (s / 6) * TAU; put(L, new THREE.CylinderGeometry(0.003, 0.003, 0.3, 4), std(k ? '#ffd166' : '#ff3d68'), Math.cos(a) * 0.13, -0.42, Math.sin(a) * 0.13, { cast: false }); }
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color: new THREE.Color(k ? '#ff5d7d' : '#ffb04a'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
    glow.scale.setScalar(1.0); L.add(glow);
    return { set(on) { paperM.emissiveIntensity = 2.6 * on; glow.material.opacity = 0.55 * on; } };
  });
  // Fairy lights: two swagged strings along the roof band.
  const fairy = [];
  const fairyG = new THREE.Group(); g.add(fairyG);
  const COL = ['#ffd166', '#ff6b6b', '#4cc9f0', '#80ed99', '#f72585'];
  for (const [y, n, z, r0] of [[3.18, 60, WALL + 0.03, 0.018], [3.44, 60, WALL + 0.03, 0.018], [4.4, 70, WALL + 0.24, 0.03]]) {
    for (let k = 0; k < n; k++) {
      const p = k / (n - 1), x = -4.1 + p * 8.2;
      const sag = Math.abs(Math.sin(p * Math.PI * 6)) * 0.08;
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(COL[k % COL.length]).multiplyScalar(0.25) });
      const b = put(fairyG, new THREE.SphereGeometry(r0, 8, 6), m, x, y - sag, z, { cast: false, receive: false });
      fairy.push({ m, base: new THREE.Color(COL[k % COL.length]), k });
    }
  }
  // Pots of marigolds by the steps.
  for (const x of [-1.25, 1.25]) {
    put(g, turned([[0, 0], [0.13, 0], [0.17, 0.26], [0.19, 0.28], [0, 0.28]], 24), phys('#b5532f', { roughness: 0.7 }), x, 0, WALL + 0.45);
    for (let k = 0; k < 14; k++) { const a = r() * TAU, d = r() * 0.13; put(g, new THREE.SphereGeometry(0.04, 10, 8), k % 3 ? marigoldO : marigoldY, x + Math.cos(a) * d, 0.32 + r() * 0.06, WALL + 0.45 + Math.sin(a) * d); }
  }
  return {
    group: g, lanterns,
    fairy(on, t) { fairy.forEach(({ m, base, k }) => { const tw = 0.75 + 0.25 * Math.sin(t * 4 + k * 1.7); m.color.copy(base).multiplyScalar(on > 0.01 ? 0.25 + 2.6 * on * tw : 0.15); }); },
  };
}

/* ------------------------------------------------------------------ the night --- */

/** The sky (a gradient dome with stars) and the neighbours' roofs with lit windows. */
export function buildNight() {
  const g = new THREE.Group();
  const sky = ctex(64, 1024, (c, w, h) => { const v = c.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#05061a'); v.addColorStop(0.45, '#0c1240'); v.addColorStop(0.75, '#2a1f5c'); v.addColorStop(1, '#5a2f5f'); c.fillStyle = v; c.fillRect(0, 0, w, h); });
  const dome = put(g, new THREE.SphereGeometry(120, 32, 16), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, depthWrite: false, fog: false }), 0, 0, 0, { cast: false, receive: false });
  dome.renderOrder = -1;
  // Stars.
  const r = rng(77), n = 900, pos = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) { const a = r() * TAU, e = 0.12 + r() * 1.2; pos[k * 3] = Math.cos(a) * Math.cos(e) * 110; pos[k * 3 + 1] = Math.sin(e) * 110; pos[k * 3 + 2] = Math.sin(a) * Math.cos(e) * 110; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#dfe6ff', size: 0.35, sizeAttenuation: true, map: DOT, transparent: true, depthWrite: false })));
  // Neighbours' houses behind: a row of terraces and taller blocks, windows lit warm, strings of lights on top.
  const walls = ['#16141c', '#1b1820', '#141219', '#1d1a22'];
  for (let k = -7; k <= 7; k++) {
    // Low behind the house, so they sit as a skyline under the fireworks; taller only off to the sides.
    const x = k * 4.6 + (r() - 0.5) * 1.2, side = Math.abs(x) > 10;
    const w = 3.2 + r() * 2.4, h = side ? 8 + r() * 5 : 6.5 + r() * 3, z = -17 - r() * 8;
    put(g, new THREE.BoxGeometry(w, h, 3), std(walls[(k + 7) % walls.length], { roughness: 0.9 }), x, h / 2, z, { cast: false });
    put(g, new THREE.BoxGeometry(w + 0.2, 0.25, 3.2), std('#120f1e', { roughness: 0.9 }), x, h + 0.12, z, { cast: false });
    // Windows: rows of small ones, most lit warm, a few with a cooler tube light, some dark.
    const cols = Math.max(3, Math.floor(w / 0.75)), rows = Math.floor((h - 0.8) / 1.25);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      if (r() < 0.28) continue;
      const warm = new THREE.Color(r() < 0.82 ? '#ffb85c' : '#e8f0ff').multiplyScalar(0.45 + r() * 0.7);
      put(g, new THREE.PlaneGeometry(0.34, 0.5), new THREE.MeshBasicMaterial({ color: warm }), x - w / 2 + (i + 0.5) * (w / cols), 1.0 + j * 1.25, z + 1.51, { cast: false, receive: false });
    }
    // A black water tank or two on the roof, as on so many Indian rooftops.
    for (let q = 0; q < 1 + Math.floor(r() * 2); q++) put(g, new THREE.CylinderGeometry(0.45, 0.45, 0.9, 16), std('#0d0c10', { roughness: 0.6 }), x + (r() - 0.5) * (w - 1), h + 0.7, z + (r() - 0.5) * 1.5, { cast: false });
    const bulbs = 12 + Math.floor(w * 3);
    for (let i = 0; i < bulbs; i++) put(g, new THREE.SphereGeometry(0.07, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(['#ffd166', '#ff6b6b', '#4cc9f0', '#80ed99', '#f72585'][i % 5]).multiplyScalar(2.2) }), x - w / 2 + (i / (bulbs - 1)) * w, h - 0.15 - Math.abs(Math.sin(i * 0.9)) * 0.25, z + 1.6, { cast: false, receive: false });
  }
  // The house's own roofline above the wall.
  put(g, new THREE.BoxGeometry(8.4, 0.25, 1.2), std('#5b2c22', { roughness: 0.8 }), 0, 4.3, WALL - 0.4);
  g.dome = dome;
  return g;
}

/* ------------------------------------------------------------------ fireworks --- */

/*
 * Fireworks as they look on camera, a pure function of t. `shows` is a list of
 * {t (burst), at [x, y, z], colours [...], kind: 'peony' | 'ring' | 'willow', n, size, crackle}.
 *
 * - Each spark is a continuous streak: its head plus a dozen samples just behind it in time, so the streak is long
 *   while it flies fast and shortens as air drag slows it.
 * - Colour over a spark's life: white-hot for a moment, then its colour, then dimming to an orange ember.
 * - Sparks start a little way out from the centre and fade in over a few hundredths of a second, so a burst is a
 *   sharp flash and not a glowing ball; the flash itself is one brief bright point and a flash of the sky.
 * - Willows hang and droop with long gold trails; `crackle` makes the dying sparks strobe white (glitter).
 * - Rockets climb with a wobble and a sparkling tail; faint smoke is left where each burst was, lit by it.
 */
export function buildFireworks(shows, { rise = 1.05 } = {}) {
  const r = rng(2026);
  const TRAIL = 22; // samples per spark: willows use all of them, closer together, for smooth hanging strands
  const sparks = [];
  for (const s of shows) {
    const n = s.n ?? 110;
    const speed = s.size ?? 7;
    const willow = s.kind === 'willow';
    for (let k = 0; k < n; k++) {
      let dir;
      if (s.kind === 'ring') { const a = (k / n) * TAU; dir = new THREE.Vector3(Math.cos(a), Math.sin(a), 0); dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.35); dir.applyAxisAngle(new THREE.Vector3(1, 0, 0), -0.25); }
      else { const u = r() * 2 - 1, a = r() * TAU, q = Math.sqrt(1 - u * u); dir = new THREE.Vector3(q * Math.cos(a), u, q * Math.sin(a)); }
      sparks.push({
        s, dir, willow,
        v: speed * (s.kind === 'ring' ? 0.96 + r() * 0.08 : 0.8 + r() * 0.3),
        colour: new THREE.Color(s.colours[k % s.colours.length]),
        life: (willow ? 3.0 : 1.8) * (0.85 + r() * 0.3),
        size: (willow ? 0.2 : 0.14) * (0.8 + r() * 0.4),
        seed: r() * 1000,
        crackle: (s.crackle || willow) && r() < 0.7,
      });
    }
  }
  const total = sparks.length * TRAIL + shows.length * (TRAIL + 6 + 1);
  const pos = new Float32Array(total * 3), col = new Float32Array(total * 3), size = new Float32Array(total);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const material = new THREE.ShaderMaterial({
    uniforms: { map: { value: DOT }, scale: { value: 1920 / (2 * Math.tan(THREE.MathUtils.degToRad(20))) } },
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 vColor; uniform float scale;
      void main() { vColor = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, size * scale / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D map; varying vec3 vColor;
      void main() { float a = texture2D(map, gl_PointCoord).a; gl_FragColor = vec4(vColor * a, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;

  // Smoke: a few soft grey puffs per burst, left hanging and drifting, faintly lit by the burst.
  const smoke = new THREE.Group();
  const puffs = [];
  shows.forEach((s, i) => {
    for (let k = 0; k < 4; k++) {
      const m = new THREE.SpriteMaterial({ map: DOT, color: '#8890b0', transparent: true, opacity: 0, depthWrite: false });
      const p = new THREE.Sprite(m);
      const off = new THREE.Vector3((r() - 0.5) * 4, (r() - 0.5) * 3, (r() - 0.5) * 2);
      smoke.add(p);
      puffs.push({ p, m, s, off, grow: 5 + r() * 4, tint: new THREE.Color(s.colours[0]) });
    }
  });

  const WHITE = new THREE.Color('#fff6e8'), EMBER = new THREE.Color('#ff7a2a'), GOLD = new THREE.Color('#ffc46b');
  const tmp = new THREE.Color();
  const hash = (x) => { const v = Math.sin(x) * 43758.5453; return v - Math.floor(v); };
  const place = (sp, tau) => {
    const k = sp.willow ? 1.5 : 2.6; // air drag
    const d = sp.v * (1 - Math.exp(-k * tau)) / k;
    const fall = (sp.willow ? 1.9 : 1.2) * tau * tau;
    return [sp.s.at[0] + sp.dir.x * (0.25 + d), sp.s.at[1] + sp.dir.y * (0.25 + d) - fall, sp.s.at[2] + sp.dir.z * (0.25 + d)];
  };

  return {
    points, smoke,
    /** Draws everything at time t; returns {flash, colour}: how much burst light there is now, and its colour. */
    update(t) {
      let i = 0;
      const write = (x, y, z, c, a, sz) => { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; col[i * 3] = c.r * a; col[i * 3 + 1] = c.g * a; col[i * 3 + 2] = c.b * a; size[i] = sz; i++; };
      const hide = () => write(0, -999, 0, WHITE, 0, 0);
      let flash = 0;
      const flashColour = new THREE.Color(0, 0, 0);
      for (const s of shows) {
        // The rocket: a wobbling climb with a sparkling gold tail, gone at the burst.
        const p0 = t - (s.t - rise);
        for (let j = 0; j < TRAIL + 6; j++) {
          const q = (p0 - j * 0.022) / rise;
          if (p0 <= 0 || p0 >= rise || q <= 0) { hide(); continue; }
          const ease = 1 - (1 - q) * (1 - q);
          const wob = Math.sin(q * 9 + s.t) * 0.18 * (1 - q);
          const jitter = j ? (hash(j * 7.1 + Math.floor(t * 30)) - 0.5) * 0.12 * j * 0.3 : 0;
          write(s.at[0] + wob + jitter, s.at[1] - 10 * (1 - ease) - j * 0.01, s.at[2], j ? GOLD : WHITE, j ? 1.6 * (1 - j / (TRAIL + 6)) * (0.5 + hash(j + t * 50)) : 3.5, j ? 0.07 : 0.12);
        }
        // The burst flash: one bright point, very brief.
        const f = t - s.t;
        if (f > 0 && f < 0.12) {
          const k = 1 - f / 0.12;
          write(s.at[0], s.at[1], s.at[2], tmp.copy(WHITE).lerp(new THREE.Color(s.colours[0]), 0.4), 2.0 * k, 0.5 * (0.5 + 0.5 * k));
          const w = k * k * (s.n ?? 110) / 110;
          flash += w; flashColour.add(new THREE.Color(s.colours[0]).multiplyScalar(w));
        } else hide();
      }
      for (const sp of sparks) {
        const tau = t - sp.s.t;
        if (tau <= 0 || tau > sp.life) { for (let j = 0; j < TRAIL; j++) hide(); continue; }
        const age = tau / sp.life;
        // Colour: white-hot, then the spark's own, then an ember.
        tmp.copy(sp.colour);
        const hot = sp.willow ? 0.05 : 0.12;
        if (tau < hot) tmp.lerp(WHITE, 1 - tau / hot);
        if (age > 0.55) tmp.lerp(sp.willow ? GOLD : EMBER, (age - 0.55) / 0.45 * 0.6);
        // A willow's many sparks start packed together: they brighten as they spread, or they merge into a ball.
        let bright = (sp.willow ? 2.2 * Math.min(1, tau / 0.25) : 3.0 * Math.min(1, tau / 0.05)) * Math.pow(1 - age, sp.willow ? 0.8 : 1.4);
        if (sp.crackle && age > 0.6) bright *= hash(sp.seed + Math.floor(t * 24)) > 0.7 ? 2.2 : 0.25;
        const spacing = sp.willow ? 0.02 : 0.014, count = sp.willow ? TRAIL : 12;
        for (let j = 0; j < TRAIL; j++) {
          const u = tau - j * spacing;
          if (j >= count || u <= 0) { hide(); continue; }
          const [x, y, z] = place(sp, u);
          const fadeTail = Math.pow(1 - j / count, 1.6);
          write(x, y, z, j ? tmp : (sp.crackle && age > 0.6 ? WHITE : tmp), bright * fadeTail, sp.size * (j ? 0.75 : 1));
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.attributes.size.needsUpdate = true;
      // Smoke: appears with the burst, spreads and thins over a few seconds, lit for a moment by it.
      for (const pf of puffs) {
        const a = t - pf.s.t;
        if (a < 0.1 || a > 5) { pf.p.visible = false; continue; }
        pf.p.visible = true;
        pf.p.position.set(pf.s.at[0] + pf.off.x + a * 0.25, pf.s.at[1] + pf.off.y - a * 0.4, pf.s.at[2] + pf.off.z);
        pf.p.scale.setScalar(pf.grow * (0.5 + 0.5 * Math.min(1, a / 1.5)));
        const lit = Math.max(0, 1 - a / 0.6);
        pf.m.color.set('#6e7596').lerp(pf.tint, 0.6 * lit);
        pf.m.opacity = 0.09 * Math.min(1, a / 0.6) * (1 - a / 5) + 0.12 * lit;
      }
      if (flash > 0) flashColour.multiplyScalar(1 / flash);
      return { flash, colour: flashColour };
    },
  };
}
