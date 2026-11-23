/*
 * Cottingley in 1917, painted like a children's book of the time: soft flat
 * washes of watercolour in three tones of light, every shape drawn round with
 * a brown ink line, and a sheet of rough watercolour paper over the whole
 * picture (see paperOverlay). The garden runs down from a stone cottage to the
 * beck, a little stream with stepping stones and a waterfall, among
 * foxgloves, harebells and ferns.
 *
 * The cottage stands at the back (towards -z); the beck crosses the garden
 * left to right near z = BECK_Z; the fairy bush is on its near bank at BUSH.
 */
import * as THREE from 'three';
import { canvasTexture, rng } from './common3d.js';

const TAU = Math.PI * 2;
export const BECK_Z = 0.6;
export const BUSH = new THREE.Vector3(0.35, 0, 1.25);
const INK = '#3a2a1e';

/* ------------------------------------------------------------ materials --- */

const cache = new Map();
const once = (key, make) => (cache.has(key) ? cache.get(key) : (cache.set(key, make()), cache.get(key)));

/** Three bands of light, as a painter lays them: shade, mid-tone, light. */
const bands = () => once('bands', () => {
  const data = new Uint8Array([90, 170, 255]);
  const t = new THREE.DataTexture(data, 3, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
});

/** A watercolour wash: the colour laid unevenly, pooling darker at its blooms, with the paper's grain in it. */
const wash = (seed) => once(`wash|${seed}`, () => {
  const rand = rng(seed);
  const t = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    for (let k = 0; k < 26; k++) {
      const x = rand() * w, y = rand() * h, r = 20 + rand() * 70;
      const grad = g.createRadialGradient(x, y, r * 0.2, x, y, r);
      grad.addColorStop(0, `rgba(0,0,0,${0.02 + rand() * 0.05})`);
      grad.addColorStop(0.85, `rgba(0,0,0,${0.05 + rand() * 0.08})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    }
    for (let k = 0; k < 3000; k++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.05})`; g.fillRect(rand() * w, rand() * h, 1, 1); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

/** Painted in watercolour: the colour, its wash, the three bands of light. */
export function paint(colour, { repeat = 1, glow = 0 } = {}) {
  return once(`paint|${colour}|${repeat}|${glow}`, () => {
    const map = wash(colour.length * 13 + repeat).clone();
    map.repeat.set(repeat, repeat);
    map.needsUpdate = true;
    return new THREE.MeshToonMaterial({ color: colour, map, gradientMap: bands(), emissive: colour, emissiveIntensity: glow });
  });
}

const inkMat = () => once('ink', () => new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));

/** Adds a mesh with an ink outline: the same shape, a little bigger, drawn from its back faces in ink. */
export function inked(parent, geometry, material, [x, y, z] = [0, 0, 0], line = 0.035) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  if (line > 0) {
    geometry.computeBoundingSphere();
    const r = geometry.boundingSphere.radius || 1;
    const outline = new THREE.Mesh(geometry, inkMat());
    outline.scale.setScalar(1 + line / r);
    outline.position.copy(geometry.boundingSphere.center).multiplyScalar(-line / r);
    m.add(outline);
  }
  parent.add(m);
  return m;
}

/**
 * The paper the picture is painted on, laid over the page: a cold-pressed watercolour sheet's tooth and fibres,
 * multiplied over everything (DOM overlay, so it is the same on every frame, as real paper would be).
 */
export function paperOverlay(over) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d'), rand = rng(1917);
  g.fillStyle = '#f7efe0';
  g.fillRect(0, 0, 512, 512);
  for (let k = 0; k < 9000; k++) { const v = 200 + rand() * 55; g.fillStyle = `rgba(${v},${v - 8},${v - 22},${0.18 + rand() * 0.2})`; g.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2, 1 + rand() * 2); }
  for (let k = 0; k < 260; k++) { g.strokeStyle = `rgba(120,95,70,${0.05 + rand() * 0.07})`; g.lineWidth = 0.6; g.beginPath(); const x = rand() * 512, y = rand() * 512, a = rand() * TAU; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * 10, y + Math.sin(a) * 6, x + Math.cos(a + 0.4) * 22, y + Math.sin(a + 0.4) * 14); g.stroke(); }
  const d = document.createElement('div');
  Object.assign(d.style, { position: 'absolute', inset: '0', backgroundImage: `url(${c.toDataURL('image/jpeg', 0.9)})`, backgroundSize: '512px 512px', mixBlendMode: 'multiply', opacity: '0.35', pointerEvents: 'none' });
  // A deckled, darker edge where the paint pools at the sheet's border.
  const edge = document.createElement('div');
  Object.assign(edge.style, { position: 'absolute', inset: '0', boxShadow: 'inset 0 0 110px 20px rgba(120,85,50,.22)', mixBlendMode: 'multiply', pointerEvents: 'none' });
  over.prepend(edge);
  over.prepend(d);
  return d;
}

/* ---------------------------------------------------------------- people --- */

/**
 * A storybook person: a bell of a dress or coat, a round head with dot eyes and a pencil mouth, hair, arms that
 * swing. `who` picks the look: 'elsie', 'frances', 'dad', 'doyle', 'expert', 'oldElsie', 'oldFrances'.
 */
export function person(who) {
  const LOOK = {
    elsie: { height: 1.0, coat: '#6f9fc9', hair: '#6b4428', style: 'long', skin: '#f1d0b4' },
    frances: { height: 0.78, coat: '#e7a3ac', hair: '#d9b25e', style: 'bob', skin: '#f3d5bd' },
    dad: { height: 1.12, coat: '#7a5b3e', hair: '#4a3324', style: 'cap', skin: '#ecc6a6', tash: '#4a3324' },
    doyle: { height: 1.16, coat: '#2f3a4e', hair: '#6a5a4a', style: 'bald', skin: '#efc7a8', tash: '#7a6650', big: true },
    expert: { height: 1.1, coat: '#8a8a6a', hair: '#5a4a3a', style: 'short', skin: '#ecc8a8', specs: true },
    oldElsie: { height: 0.98, coat: '#7c6ba3', hair: '#d9d6d2', style: 'bun', skin: '#efcfb6', specs: true },
    oldFrances: { height: 0.86, coat: '#5f9a7a', hair: '#e2e0dc', style: 'curls', skin: '#f1d3bc' },
  }[who];
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const s = LOOK.height;
  const dress = inked(body, new THREE.ConeGeometry(0.22 * s, 0.62 * s, 22, 1, true), paint(LOOK.coat), [0, 0.36 * s, 0]);
  dress.material.side = THREE.DoubleSide;
  inked(body, new THREE.CylinderGeometry(0.11 * s, 0.13 * s, 0.22 * s, 18), paint(LOOK.coat), [0, 0.7 * s, 0]);
  if (LOOK.apron) inked(body, new THREE.BoxGeometry(0.2 * s, 0.34 * s, 0.02), paint(LOOK.apron), [0, 0.5 * s, 0.13 * s], 0.012);
  for (const sx of [-1, 1]) inked(body, new THREE.CylinderGeometry(0.03 * s, 0.03 * s, 0.12 * s, 10), paint('#3b2c24'), [sx * 0.07 * s, 0.05 * s, 0], 0.01);
  // Shoes, poking out in front of the hem.
  for (const sx of [-1, 1]) inked(body, new THREE.BoxGeometry(0.075 * s, 0.045 * s, 0.13 * s), paint('#2a1e18'), [sx * 0.075 * s, 0.022 * s, 0.07 * s], 0.008);
  const head = new THREE.Group();
  head.position.set(0, 0.92 * s, 0);
  body.add(head);
  const skin = paint(LOOK.skin);
  inked(head, new THREE.SphereGeometry(0.15 * s, 24, 18), skin);
  const ink = new THREE.MeshBasicMaterial({ color: INK });
  for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018 * s, 10, 8), ink); e.position.set(sx * 0.055 * s, 0.02 * s, 0.138 * s); head.add(e); }
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.035 * s, 0.006 * s, 6, 16, Math.PI), ink);
  mouth.position.set(0, -0.05 * s, 0.138 * s); mouth.rotation.z = Math.PI;
  head.add(mouth);
  const blush = new THREE.MeshBasicMaterial({ color: '#f08a8a', transparent: true, opacity: 0.45 });
  for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.CircleGeometry(0.025 * s, 14), blush); b.position.set(sx * 0.09 * s, -0.025 * s, 0.12 * s); b.lookAt(sx * 0.4, -0.1, 1.5); head.add(b); }
  const hair = paint(LOOK.hair);
  if (LOOK.style === 'long') {
    inked(head, new THREE.SphereGeometry(0.158 * s, 24, 14, 0, TAU, 0, Math.PI * 0.55), hair, [0, 0.01, -0.005]);
    inked(head, new THREE.CapsuleGeometry(0.11 * s, 0.22 * s, 6, 14), hair, [0, -0.12 * s, -0.08 * s]);
    inked(head, new THREE.TorusGeometry(0.04 * s, 0.015 * s, 8, 16), paint('#ffffff'), [0.11 * s, 0.11 * s, -0.02], 0.008);
  } else if (LOOK.style === 'bob') {
    const b = inked(head, new THREE.SphereGeometry(0.165 * s, 24, 14, 0, TAU, 0, Math.PI * 0.62), hair, [0, 0.0, -0.01]);
    b.scale.set(1.05, 1, 1);
  } else if (LOOK.style === 'cap') {
    inked(head, new THREE.CylinderGeometry(0.16 * s, 0.16 * s, 0.05 * s, 22), paint('#5a5048'), [0, 0.12 * s, 0]);
    inked(head, new THREE.SphereGeometry(0.15 * s, 22, 10, 0, TAU, 0, Math.PI / 2), paint('#5a5048'), [0, 0.1 * s, 0]).scale.y = 0.45;
    inked(head, new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 0.02 * s, 16, 1, false, -Math.PI / 2, Math.PI), paint('#5a5048'), [0, 0.11 * s, 0.12 * s], 0.008);
  } else if (LOOK.style === 'bald') {
    for (const sx of [-1, 1]) inked(head, new THREE.SphereGeometry(0.06 * s, 12, 10), hair, [sx * 0.13 * s, 0.0, -0.03 * s]);
  } else if (LOOK.style === 'short') {
    inked(head, new THREE.SphereGeometry(0.157 * s, 22, 12, 0, TAU, 0, Math.PI * 0.45), hair, [0, 0.01, -0.01]);
  } else if (LOOK.style === 'bun') {
    inked(head, new THREE.SphereGeometry(0.158 * s, 22, 12, 0, TAU, 0, Math.PI * 0.5), hair, [0, 0.01, -0.01]);
    inked(head, new THREE.SphereGeometry(0.07 * s, 14, 10), hair, [0, 0.14 * s, -0.08 * s]);
  } else if (LOOK.style === 'curls') {
    for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI - Math.PI / 2 + 0.2; inked(head, new THREE.SphereGeometry(0.055 * s, 12, 10), hair, [Math.sin(a) * 0.14 * s, 0.07 * s + Math.cos(a) * 0.06 * s, -0.04 * s], 0.01); }
  }
  if (LOOK.tash) {
    const t = inked(head, new THREE.CapsuleGeometry(0.025 * s * (LOOK.big ? 1.5 : 1), 0.13 * s * (LOOK.big ? 1.5 : 1), 4, 10), paint(LOOK.tash), [0, -0.035 * s, 0.14 * s], 0.01);
    t.rotation.z = Math.PI / 2;
  }
  if (LOOK.specs) for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.03 * s, 0.005 * s, 6, 18), ink); r.position.set(sx * 0.055 * s, 0.02 * s, 0.15 * s); head.add(r); }
  const arm = (sx) => {
    const p = new THREE.Group();
    p.position.set(sx * 0.13 * s, 0.78 * s, 0);
    inked(p, new THREE.CapsuleGeometry(0.035 * s, 0.22 * s, 4, 10), paint(LOOK.coat), [0, -0.13 * s, 0], 0.012);
    inked(p, new THREE.SphereGeometry(0.04 * s, 12, 10), skin, [0, -0.27 * s, 0], 0.01);
    body.add(p);
    return p;
  };
  const left = arm(-1), right = arm(1);
  return Object.assign(g, {
    body, head, left, right, mouth,
    /** Arms out to the sides (radians), and forwards. */
    arms(l, r, fwd = 0) { left.rotation.set(-fwd, 0, -l); right.rotation.set(-fwd, 0, r); },
    /** 'smile', 'grin' (an open laugh), 'o' (surprise), 'flat'. */
    face(kind) { mouth.scale.set(kind === 'o' ? 0.6 : 1, kind === 'grin' ? 1.7 : kind === 'o' ? 1.6 : kind === 'flat' ? 0.15 : 1, 1); mouth.rotation.z = kind === 'o' ? 0 : Math.PI; },
  });
}

/* ----------------------------------------------------------- the fairies --- */

/**
 * A paper fairy as the cousins made them: a figure painted on card, cut out, stood on a hatpin. From the front it
 * is a fairy; side on it is a sheet of card on a pin.
 */
export function paperFairy(seed, { hairdo = 'bob' } = {}) {
  const rand = rng(seed);
  const dresses = ['#f2b8c6', '#b8d8f2', '#f6e3a1', '#c7e6b8'];
  const tex = canvasTexture(256, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.lineWidth = 4; g.strokeStyle = INK; g.lineJoin = 'round';
    // Wings: two pale, veined ovals behind.
    g.fillStyle = 'rgba(225,240,255,0.95)';
    for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(w / 2 + sx * 60, h * 0.33, 52, 90, sx * 0.5, 0, TAU); g.fill(); g.stroke(); g.beginPath(); g.moveTo(w / 2, h * 0.36); g.lineTo(w / 2 + sx * 85, h * 0.2); g.stroke(); }
    // Dress, a bell of watercolour.
    g.fillStyle = dresses[seed % dresses.length];
    g.beginPath(); g.moveTo(w / 2 - 22, h * 0.36); g.lineTo(w / 2 + 22, h * 0.36); g.lineTo(w / 2 + 70, h * 0.74); g.quadraticCurveTo(w / 2, h * 0.8, w / 2 - 70, h * 0.74); g.closePath(); g.fill(); g.stroke();
    // Legs on tiptoe, arms up dancing.
    g.strokeStyle = INK; g.lineWidth = 6;
    g.beginPath(); g.moveTo(w / 2 - 14, h * 0.76); g.lineTo(w / 2 - 22, h * 0.92); g.moveTo(w / 2 + 14, h * 0.76); g.lineTo(w / 2 + 30, h * 0.88); g.stroke();
    g.beginPath(); g.moveTo(w / 2 - 18, h * 0.4); g.lineTo(w / 2 - 60, h * 0.22 + rand() * 30); g.moveTo(w / 2 + 18, h * 0.4); g.lineTo(w / 2 + 64, h * 0.26 + rand() * 30); g.stroke();
    // Face and the very fashionable hair.
    g.lineWidth = 4;
    g.fillStyle = '#f6dcc6'; g.beginPath(); g.arc(w / 2, h * 0.26, 30, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = hairdo === 'bob' ? '#3b2a20' : '#d9b25e';
    g.beginPath(); g.moveTo(w / 2 - 34, h * 0.29); g.quadraticCurveTo(w / 2 - 38, h * 0.16, w / 2, h * 0.165); g.quadraticCurveTo(w / 2 + 38, h * 0.16, w / 2 + 34, h * 0.29); g.lineTo(w / 2 + 20, h * 0.24); g.lineTo(w / 2 - 20, h * 0.24); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = INK; for (const sx of [-1, 1]) { g.beginPath(); g.arc(w / 2 + sx * 10, h * 0.265, 3.5, 0, TAU); g.fill(); }
    g.strokeStyle = '#a0463c'; g.beginPath(); g.arc(w / 2, h * 0.28, 8, 0.2, Math.PI - 0.2); g.stroke();
  });
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.FrontSide }));
  card.position.y = 0.17;
  // Its back: the same cut-out shape in plain brown cardboard, which is what you see when it turns.
  // Its shape as a solid mask (the painting's own colours would make it see-through in places).
  const mask = document.createElement('canvas');
  mask.width = tex.image.width; mask.height = tex.image.height;
  const mg = mask.getContext('2d');
  mg.drawImage(tex.image, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, mask.width, mask.height);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshBasicMaterial({ color: '#b08a5e', alphaMap: new THREE.CanvasTexture(mask), alphaTest: 0.5, side: THREE.BackSide }));
  back.position.y = 0.17;
  // The card's edge, seen when it turns side on: a thin pale strip that faces sideways, so from the front it is
  // edge-on and never shows across the fairy.
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.003, 0.24), new THREE.MeshBasicMaterial({ color: '#e8dcc8', side: THREE.DoubleSide }));
  edge.position.y = 0.17;
  edge.rotation.y = Math.PI / 2;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.22, 6), new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 0.9, roughness: 0.25 }));
  pin.position.y = -0.05;
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), new THREE.MeshStandardMaterial({ color: '#f4f0ea', roughness: 0.3 }));
  pearl.position.set(0, 0.03, 0.004);
  g.add(card, back, edge, pin, pearl);
  return Object.assign(g, { card, pin, edge });
}

/* ------------------------------------------------------------------ props --- */

/** A plate camera on its tripod: a mahogany box, a brass lens, the bellows. */
export function plateCamera() {
  const g = new THREE.Group();
  inked(g, new THREE.BoxGeometry(0.22, 0.2, 0.2), paint('#7a3f24'), [0, 0.95, 0], 0.012);
  inked(g, new THREE.BoxGeometry(0.18, 0.16, 0.12), paint('#2a2420'), [0, 0.95, 0.15], 0.01);
  inked(g, new THREE.CylinderGeometry(0.05, 0.06, 0.08, 18).rotateX(Math.PI / 2), paint('#c9a14a'), [0, 0.95, 0.24], 0.01);
  for (const a of [0, TAU / 3, (2 * TAU) / 3]) {
    const leg = inked(g, new THREE.CylinderGeometry(0.012, 0.015, 0.95, 8), paint('#9a7048'), [Math.sin(a) * 0.14, 0.45, Math.cos(a) * 0.14], 0.008);
    leg.rotation.set(Math.cos(a) * 0.28, 0, -Math.sin(a) * 0.28);
  }
  return g;
}

/** A photograph on a stand: white border, the picture on a canvas you draw into. */
export function photograph(w = 0.8, h = 0.6) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 480;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  inked(g, new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.02), paint('#f6f0e2'), [0, 0, 0], 0.01);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  pic.position.z = 0.012;
  g.add(pic);
  return Object.assign(g, { canvas: c, texture: tex });
}

/* ----------------------------------------------------------------- world --- */

/** A foxglove: a stem of pink bells, biggest at the bottom. */
function foxglove(parent, x, z, h, rand) {
  inked(parent, new THREE.CylinderGeometry(0.008, 0.012, h, 6), paint('#5f8a46'), [x, h / 2, z], 0.006);
  for (let k = 0; k < 7; k++) {
    const y = h * (0.45 + k * 0.08), r = 0.035 * (1 - k * 0.1);
    const b = inked(parent, new THREE.ConeGeometry(r, r * 2.2, 10, 1, true), paint(['#d771a8', '#e08bbb', '#c95f9a'][k % 3]), [x + Math.sin(k * 2.3) * 0.03, y, z + Math.cos(k * 2.3) * 0.03], 0.006);
    b.material.side = THREE.DoubleSide;
    b.rotation.z = Math.PI + (rand() - 0.5) * 0.4;
  }
}

/** The garden: grass, the beck with its stones and waterfall, the cottage, walls, flowers, ferns and trees. */
export function buildGarden() {
  const world = new THREE.Group(), rand = rng(1917);
  // Grass, a gentle bank rising to the cottage at the back.
  const grassGeo = new THREE.PlaneGeometry(30, 30, 60, 60).rotateX(-Math.PI / 2);
  const p = grassGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.max(0, -z - 1) * 0.12 + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.06 - Math.exp(-((z - BECK_Z) ** 2) * 6) * 0.12); }
  grassGeo.computeVertexNormals();
  const grass = new THREE.Mesh(grassGeo, paint('#8bb862', { repeat: 6 }));
  grass.receiveShadow = true;
  world.add(grass);
  // The beck: a ribbon of water winding across, catching the light.
  const pts = Array.from({ length: 24 }, (_, k) => new THREE.Vector3(-7 + k * 0.6, -0.08, BECK_Z + Math.sin(k * 0.55) * 0.25));
  const curve = new THREE.CatmullRomCurve3(pts);
  const ribbon = new THREE.BufferGeometry();
  const verts = [], idx = [];
  for (let k = 0; k <= 120; k++) {
    const t = k / 120, c = curve.getPoint(t), d = curve.getTangent(t), n = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(0.42);
    verts.push(c.x + n.x, -0.07, c.z + n.z, c.x - n.x, -0.07, c.z - n.z);
    if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  ribbon.setIndex(idx);
  ribbon.computeVertexNormals();
  const water = new THREE.Mesh(ribbon, new THREE.MeshToonMaterial({ color: '#7fb6d6', gradientMap: bands(), emissive: '#4a8ab0', emissiveIntensity: 0.25, side: THREE.DoubleSide }));
  world.add(water);
  // Stepping stones and the little waterfall at the left.
  for (let k = 0; k < 5; k++) { const s = inked(world, new THREE.SphereGeometry(0.16, 14, 10), paint('#a69d8e'), [-1.4 + k * 0.42, -0.04, BECK_Z + Math.sin(k) * 0.12], 0.012); s.scale.set(1.2, 0.35, 1); }
  for (let k = 0; k < 6; k++) { const r = inked(world, new THREE.DodecahedronGeometry(0.25 + rand() * 0.15), paint('#9a917f'), [-3.2 + (k % 3) * 0.35, 0.05 + Math.floor(k / 3) * 0.3, BECK_Z - 0.35], 0.015); r.rotation.set(rand(), rand(), rand()); }
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.55), new THREE.MeshBasicMaterial({ color: '#e8f4fb', transparent: true, opacity: 0.85 }));
  fall.position.set(-2.9, 0.25, BECK_Z - 0.12);
  world.add(fall);
  // The cottage: Yorkshire stone, a slate roof, a chimney, a red door, small windows.
  const cottage = new THREE.Group();
  inked(cottage, new THREE.BoxGeometry(3.2, 1.8, 1.6), paint('#d9c7a2', { repeat: 2 }), [0, 0.9, 0], 0.03);
  const roof = inked(cottage, new THREE.CylinderGeometry(1.15, 1.15, 3.4, 3), paint('#5e6670'), [0, 2.15, 0], 0.03);
  roof.rotation.set(0, 0, Math.PI / 2); roof.scale.set(0.55, 1, 1);
  inked(cottage, new THREE.BoxGeometry(0.3, 0.7, 0.3), paint('#c9b48c'), [1.1, 2.6, -0.2], 0.02);
  inked(cottage, new THREE.BoxGeometry(0.45, 0.9, 0.04), paint('#b4453a'), [0.3, 0.45, 0.81], 0.012);
  for (const x of [-0.9, 1.05]) inked(cottage, new THREE.BoxGeometry(0.5, 0.45, 0.04), paint('#f3e7b8', { glow: 0.15 }), [x, 1.0, 0.81], 0.012);
  cottage.position.set(0.2, 0.36, -3.6);
  world.add(cottage);
  // Drystone walls either side of the garden.
  for (const sx of [-1, 1]) for (let k = 0; k < 8; k++) { const st = inked(world, new THREE.BoxGeometry(0.42, 0.24, 0.3), paint(['#b9ad97', '#a89c86', '#c4b9a3'][k % 3]), [sx * 2.6, 0.12 + (k % 2) * 0.22, -2.6 + Math.floor(k / 2) * 0.44], 0.01); st.rotation.y = rand() * 0.2; }
  // Trees beyond, lollipops of wash on ink trunks.
  for (const [x, z, s] of [[-4.5, -5, 1.4], [4.2, -4.5, 1.2], [-6, -2, 1.1], [5.5, -1.5, 1.3], [-3, -7, 1.6], [3, -7.5, 1.5]]) {
    inked(world, new THREE.CylinderGeometry(0.08 * s, 0.11 * s, 1.4 * s, 10), paint('#7a5a3e'), [x, 0.7 * s, z], 0.015);
    inked(world, new THREE.SphereGeometry(0.85 * s, 18, 14), paint(['#6f9a52', '#7fa95e'][Math.round(s * 10) % 2]), [x, 1.75 * s, z], 0.03);
  }
  // The fairy bush on the near bank, foxgloves and harebells round it, ferns along the water.
  const bush = new THREE.Group();
  for (let k = 0; k < 6; k++) inked(bush, new THREE.SphereGeometry(0.22 + rand() * 0.08, 16, 12), paint(['#5e8f45', '#6fa152'][k % 2]), [Math.cos(k) * 0.22, 0.2 + (k % 3) * 0.08, Math.sin(k) * 0.14 - 0.1], 0.02);
  bush.position.copy(BUSH);
  world.add(bush);
  for (const [x, z, h] of [[-0.55, 1.5, 0.9], [-0.35, 1.7, 0.7], [1.0, 1.35, 0.85], [1.25, 1.6, 0.7], [-1.8, 1.4, 0.8], [2.0, 1.2, 0.9]]) foxglove(world, x, z, h, rand);
  for (let k = 0; k < 40; k++) {
    const x = -4 + rand() * 8, z = BECK_Z + 0.5 + rand() * 2.2;
    if (Math.hypot(x - BUSH.x, z - BUSH.z) < 0.5) continue;
    const bell = inked(world, new THREE.ConeGeometry(0.02, 0.04, 8, 1, true), paint('#7e8fd8'), [x, 0.12, z], 0.004);
    bell.rotation.z = Math.PI;
    bell.material.side = THREE.DoubleSide;
  }
  for (let k = 0; k < 16; k++) { const f = inked(world, new THREE.ConeGeometry(0.12, 0.4, 5), paint('#4f7d3e'), [-4 + k * 0.55, 0.05, BECK_Z + (k % 2 ? 0.5 : -0.5)], 0.01); f.rotation.set((k % 2 ? 1 : -1) * 0.5, k, 0); }
  world.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { world, water, fall, cottage, bush };
}

/** A study in 1920: a desk under a lamp, bookshelves, a window; for Conan Doyle. */
export function buildStudy() {
  const g = new THREE.Group();
  inked(g, new THREE.BoxGeometry(6, 0.05, 4), paint('#8a5a3a', { repeat: 3 }), [0, 0, 0], 0);
  inked(g, new THREE.BoxGeometry(6, 3.2, 0.1), paint('#b7a27c', { repeat: 2 }), [0, 1.6, -1.6], 0);
  for (let s = 0; s < 3; s++) {
    inked(g, new THREE.BoxGeometry(2.2, 0.06, 0.4), paint('#6a4630'), [-1.6, 0.9 + s * 0.6, -1.4], 0.01);
    for (let k = 0; k < 12; k++) inked(g, new THREE.BoxGeometry(0.14, 0.4 + (k % 3) * 0.05, 0.3), paint(['#8a3b2e', '#2f4e6a', '#4e6a3a', '#9a7a3a'][k % 4]), [-2.55 + k * 0.17, 1.13 + s * 0.6, -1.4], 0.006);
  }
  const win = inked(g, new THREE.BoxGeometry(1.2, 1.4, 0.05), paint('#cfe3ef', { glow: 0.5 }), [1.4, 1.8, -1.54], 0.02);
  win.material = paint('#cfe3ef', { glow: 0.5 });
  inked(g, new THREE.BoxGeometry(1.6, 0.08, 0.8), paint('#6a4630'), [0.2, 0.78, -0.3], 0.015);
  for (const [x, z] of [[-0.5, -0.6], [0.9, -0.6], [-0.5, 0.0], [0.9, 0.0]]) inked(g, new THREE.BoxGeometry(0.07, 0.76, 0.07), paint('#5a3a26'), [x, 0.38, z], 0.008);
  inked(g, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), paint('#c9a14a'), [0.8, 1.0, -0.5], 0.006);
  inked(g, new THREE.ConeGeometry(0.16, 0.16, 18, 1, true), paint('#3e7a4e', { glow: 0.2 }), [0.8, 1.22, -0.5], 0.008).material.side = THREE.DoubleSide;
  return g;
}
