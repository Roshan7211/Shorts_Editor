/*
 * A Swedish village at dawn, made of card: Falu-red cottages with white
 * corners, birches turning yellow, paper hills one behind another, and a
 * two-lane road through the middle. Everything is cut from coloured card, so
 * its faces carry a paper grain and its cut edges show the paler core.
 *
 * The road runs along z, away from the camera towards -z; its middle is x = 0
 * and it is ROAD wide. Before Dagen H a car driving away keeps to the left
 * (x < 0); after it, to the right.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

export const ROAD = 2.4, LANE = 0.6;
const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;

/* ---------------------------------------------------------------- card --- */

/**
 * The relief of paper, as a normal map: a mat of short fibres and a faint cockle, so light rakes across a card's
 * face the way it does across real paper. One for every repeat that is asked for.
 */
const reliefs = new Map();
function relief(repeat) {
  if (reliefs.has(repeat)) return reliefs.get(repeat);
  const size = 256, height = new Float32Array(size * size), rand = rng(31);
  for (let k = 0; k < 2600; k++) {
    const x0 = rand() * size, y0 = rand() * size, a = rand() * TAU, len = 3 + rand() * 9, h = (rand() - 0.4) * 0.9;
    for (let s = 0; s < len; s++) { const x = Math.floor(x0 + Math.cos(a) * s + size) % size, y = Math.floor(y0 + Math.sin(a) * s + size) % size; height[y * size + x] += h; }
  }
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) height[y * size + x] += 0.8 * Math.sin((x / size) * TAU * 2 + Math.sin((y / size) * TAU) * 1.5) * Math.sin((y / size) * TAU * 3);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * 0.6, ny = (at(x, y - 1) - at(x, y + 1)) * 0.6, len = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    img.data[k] = (nx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat * 2, repeat * 2);
  reliefs.set(repeat, tex);
  return tex;
}

const grains = new Map();
/**
 * Card of a colour: its face has fibres, a little unevenness and the soft sheen of paper; `edge` is the paler core
 * seen at a cut.
 */
export function card(colour, { edge = null, rough = 0.95, repeat = 1, emissive = null } = {}) {
  const key = `${colour}|${repeat}`;
  if (!grains.has(key)) {
    const rand = rng(colour.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7) >>> 0);
    const tex = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1800; i++) {
        g.strokeStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '40,20,10'},${rand() * 0.06})`;
        g.lineWidth = 0.6 + rand();
        const x = rand() * w, y = rand() * h, a = rand() * TAU, l = 2 + rand() * 7;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    grains.set(key, tex);
  }
  const face = new THREE.MeshPhysicalMaterial({ map: grains.get(key), roughness: rough, normalMap: relief(repeat), normalScale: new THREE.Vector2(0.35, 0.35), sheen: 0.35, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff4e6'), ...(emissive ? { emissive, emissiveIntensity: 1 } : {}) });
  if (!edge) return face;
  return [face, new THREE.MeshStandardMaterial({ color: edge, roughness: 1, normalMap: relief(1), normalScale: new THREE.Vector2(0.5, 0.5) })];
}
const CORE = '#f2ead8';

/** A flat shape cut out of card `depth` thick: its two faces in `colour`, its edges in the card's pale core. */
export function cutout(shape, colour, depth = 0.03, opts = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(g, card(colour, { edge: opts.edge ?? CORE, ...opts }));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function roundRect(w, h, r, x = 0, y = 0) {
  const s = new THREE.Shape();
  s.moveTo(x - w / 2 + r, y - h / 2);
  s.lineTo(x + w / 2 - r, y - h / 2); s.quadraticCurveTo(x + w / 2, y - h / 2, x + w / 2, y - h / 2 + r);
  s.lineTo(x + w / 2, y + h / 2 - r); s.quadraticCurveTo(x + w / 2, y + h / 2, x + w / 2 - r, y + h / 2);
  s.lineTo(x - w / 2 + r, y + h / 2); s.quadraticCurveTo(x - w / 2, y + h / 2, x - w / 2, y + h / 2 - r);
  s.lineTo(x - w / 2, y - h / 2 + r); s.quadraticCurveTo(x - w / 2, y - h / 2, x - w / 2 + r, y - h / 2);
  return s;
}

/** Words on a card, drawn once: `lines` are [text, px, colour]. */
export function lettering(w, h, background, lines, radius = 20) {
  return canvasTexture(w, h, (g) => {
    if (background) { g.fillStyle = background; g.beginPath(); g.roundRect(0, 0, w, h, radius); g.fill(); }
    const total = lines.reduce((sum, [, size]) => sum + size * 1.12, 0);
    let y = (h - total) / 2;
    for (const [text, size, colour] of lines) {
      g.fillStyle = colour;
      g.font = `800 ${size}px "Montserrat", "Arial Rounded MT Bold", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(text, w / 2, y + size * 0.06);
      y += size * 1.12;
    }
  });
}

/* --------------------------------------------------------------- village --- */

/** A Falu-red cottage: walls and gables, a black roof, white corners, lit windows (it is not yet five). */
function cottage(rand, w, d, h) {
  const house = new THREE.Group();
  const gable = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(w / 2, h), new THREE.Vector2(0, h + w * 0.42), new THREE.Vector2(-w / 2, h)]);
  const walls = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), card(rand() < 0.85 ? '#a8322b' : '#d9b44a', { repeat: 2 }));
  walls.castShadow = walls.receiveShadow = true;
  house.add(walls);
  const slope = Math.hypot(w / 2, w * 0.42) + 0.08, pitch = Math.atan2(w * 0.42, w / 2);
  for (const side of [-1, 1]) {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(slope, 0.05, d + 0.14), card('#2b2a2e'));
    roof.position.set(side * (w / 4), h + w * 0.21 + 0.03, 0);
    roof.rotation.z = -side * pitch;
    roof.castShadow = roof.receiveShadow = true;
    house.add(roof);
  }
  const white = card('#f6f1e6');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const corner = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), white);
    corner.position.set(sx * (w / 2), h / 2, sz * (d / 2));
    house.add(corner);
  }
  // Windows on the long sides: white frames, crossed glazing bars, warm light behind, a box of red flowers under.
  const lit = card('#ffd27a', { emissive: '#ffb84a' }), dark = card('#3b4b63');
  const n = Math.max(1, Math.round(d / 0.9));
  const flowers = card('#d7263d'), leaves = card('#4f8a3c'), box = card('#6b4a2f');
  for (const sx of [-1, 1]) for (let k = 0; k < n; k++) {
    const z = -d / 2 + (k + 0.5) * (d / n);
    // The door takes the middle window's place on the side facing the road (+x before the house is turned).
    if (sx > 0 && k === Math.floor(n / 2) && n > 1) continue;
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.42, 0.34), white);
    frame.position.set(sx * (w / 2 + 0.012), h * 0.55, z);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.34, 0.26), rand() < 0.55 ? lit : dark);
    pane.position.set(sx * (w / 2 + 0.016), h * 0.55, z);
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.34, 0.018), white);
    barV.position.set(sx * (w / 2 + 0.02), h * 0.55, z);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.018, 0.26), white);
    barH.position.set(sx * (w / 2 + 0.02), h * 0.55, z);
    house.add(frame, pane, barV, barH);
    if (rand() < 0.7) {
      const planter = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.3), box);
      planter.position.set(sx * (w / 2 + 0.04), h * 0.55 - 0.23, z);
      house.add(planter);
      for (let f = 0; f < 5; f++) {
        const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), f % 2 ? flowers : leaves);
        bloom.position.set(sx * (w / 2 + 0.05), h * 0.55 - 0.19, z - 0.12 + f * 0.06);
        house.add(bloom);
      }
    }
  }
  // The front door, white-framed, with two steps up to it.
  const doorZ = -d / 2 + (Math.floor(n / 2) + 0.5) * (d / n);
  const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.62, 0.36), white);
  doorFrame.position.set(w / 2 + 0.012, 0.31, n > 1 ? doorZ : d * 0.25);
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.56, 0.28), card(['#2f5fa8', '#3f7a52', '#f2efe6', '#1f2f4a'][Math.floor(rand() * 4)]));
  door.position.set(w / 2 + 0.016, 0.29, doorFrame.position.z);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshStandardMaterial({ color: '#d9b45a', metalness: 0.9, roughness: 0.3 }));
  knob.position.set(w / 2 + 0.035, 0.29, doorFrame.position.z + 0.09);
  house.add(doorFrame, door, knob);
  for (let st = 0; st < 2; st++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.16 - st * 0.07, 0.05, 0.4), card('#bdb5a6'));
    step.position.set(w / 2 + 0.08 - st * 0.035, 0.025 + st * 0.05, doorFrame.position.z);
    step.castShadow = step.receiveShadow = true;
    house.add(step);
  }
  // A chimney through the roof.
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.16), card('#8f2c26'));
  chimney.position.set(-w * 0.18, h + w * 0.3, (rand() - 0.5) * d * 0.5);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), card('#2b2a2e'));
  cap.position.set(chimney.position.x, chimney.position.y + 0.22, chimney.position.z);
  chimney.castShadow = cap.castShadow = true;
  house.add(chimney, cap);
  return house;
}

/** A birch: a white trunk with black marks, and a few paper leaf clouds going yellow for September. */
function birch(rand) {
  const tree = new THREE.Group();
  const bark = canvasTexture(64, 256, (g, w, h) => {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1e1e1e';
    for (let i = 0; i < 18; i++) g.fillRect(rand() * w * 0.7, rand() * h, 8 + rand() * 20, 2 + rand() * 5);
  });
  const height = 1.6 + rand() * 0.9;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, height, 8), new THREE.MeshStandardMaterial({ map: bark, roughness: 1 }));
  trunk.position.y = height / 2;
  trunk.castShadow = true;
  tree.add(trunk);
  const greens = ['#9cbf4a', '#c9c44a', '#e0b23a', '#88b04a'];
  for (let k = 0; k < 5; k++) {
    const leaf = new THREE.Shape();
    const r = 0.28 + rand() * 0.18;
    for (let a = 0; a <= 16; a++) { const t = (a / 16) * TAU, rr = r * (0.8 + 0.2 * Math.sin(t * 3 + k)); leaf.lineTo(Math.cos(t) * rr, Math.sin(t) * rr * 1.25); }
    const m = cutout(leaf, greens[Math.floor(rand() * greens.length)], 0.03);
    m.position.set((rand() - 0.5) * 0.35, height - 0.1 + rand() * 0.45, (rand() - 0.5) * 0.3);
    m.rotation.y = rand() * Math.PI;
    tree.add(m);
  }
  return tree;
}

/** The village and the road. Returns {world, signs: [{sign, flip(p)}], clock: {set(h, m)}, dawn(t)}. */
export function buildVillage() {
  const world = new THREE.Group(), rand = rng(1967);
  const add = (m, x, y, z, parent = world) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

  // Ground: meadow card either side, and the road, grey card with a dashed white line and white edges.
  add(new THREE.Mesh(new THREE.BoxGeometry(80, 0.06, 140), card('#7fa34e', { repeat: 30 })), 0, -0.03, -50);
  // Asphalt: grey card printed with grit, patches and the darker tracks of tyres.
  const asphalt = canvasTexture(256, 1024, (g, w, h) => {
    const r = rng(77);
    g.fillStyle = '#5c6067'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.08})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    for (const x of [0.25, 0.75]) { g.fillStyle = 'rgba(20,20,25,.12)'; g.fillRect(w * x - 18, 0, 36, h); }
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,72,78' : '90,92,98'},.6)`; g.fillRect(r() * w * 0.8, r() * h, 30 + r() * 60, 20 + r() * 50); }
  });
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(1, 14);
  asphalt.anisotropy = 8;
  add(new THREE.Mesh(new THREE.BoxGeometry(ROAD, 0.07, 140), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.92 })), 0, -0.02, -50);
  for (let z = 18; z > -120; z -= 1.4) add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.7), card('#f6f1e6')), 0, -0.015, z);
  for (const sx of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.075, 140), card('#f6f1e6')), sx * (ROAD / 2 - 0.08), -0.015, -50);
  // A pavement each side.
  for (const sx of [-1, 1]) add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.1, 140), card('#c9c1b1', { repeat: 20 })), sx * (ROAD / 2 + 0.35), 0, -50);

  // Cottages and birches along both sides, close in near the camera, thinning out up the road.
  for (const sx of [-1, 1]) {
    for (let z = 6, k = 0; z > -70; k++) {
      const w = 1.3 + rand() * 0.6, d = 1.6 + rand() * 1.1, h = 0.9 + rand() * 0.35;
      const house = cottage(rand, w, d, h);
      house.position.set(sx * (ROAD / 2 + 1.2 + w / 2 + rand() * 0.6), 0, z - d / 2);
      house.rotation.y = Math.PI / 2;
      world.add(house);
      const tree = birch(rand);
      tree.position.set(sx * (ROAD / 2 + 0.85), 0, z - d - 0.4);
      world.add(tree);
      z -= d + 1.2 + rand() * 1.6;
    }
  }

  // A white picket fence along each pavement's outer edge, broken at every garden path.
  const picket = card('#f6f1e6'), fence = [];
  for (const sx of [-1, 1]) for (let z = 6; z > -60; z -= 0.16) {
    if (Math.abs(((z % 4.3) + 4.3) % 4.3 - 2) < 0.25) continue;
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.05), picket);
    p.position.set(sx * (ROAD / 2 + 0.72), 0.13, z);
    p.castShadow = true;
    world.add(p);
  }
  for (const sx of [-1, 1]) for (const y of [0.08, 0.2]) add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 66), picket), sx * (ROAD / 2 + 0.74), y, -27);
  // Lamp posts along the left, telephone poles along the right with their wires sagging between them.
  const iron = card('#2b2f36'), wood = card('#7a5233');
  for (let z = 4; z > -60; z -= 6) {
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.9, 8), iron), -(ROAD / 2 + 0.55), 0.95, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.025), iron), -(ROAD / 2 + 0.38), 1.88, z);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.1, 12, 1, true), iron), -(ROAD / 2 + 0.2), 1.83, z);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), card('#fff2c9', { emissive: '#ffd27a' })), -(ROAD / 2 + 0.2), 1.79, z);
  }
  const poles = [];
  for (let z = 1, k = 0; z > -60; z -= 7, k++) {
    // Tall enough that the wires run above the station clock, not across its face.
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 3.6, 8), wood), ROAD / 2 + 1.0, 1.8, z);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 0.04), wood), ROAD / 2 + 1.0, 3.42, z);
    poles.push(z);
  }
  for (const dx of [-0.2, 0, 0.2]) for (let k = 0; k + 1 < poles.length; k++) {
    const pts = [];
    for (let u = 0; u <= 1.0001; u += 0.1) pts.push(new THREE.Vector3(ROAD / 2 + 1.0 + dx, 3.46 - Math.sin(Math.PI * u) * 0.18, lerp(poles[k], poles[k + 1], u)));
    const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.006, 4), iron);
    world.add(wire);
  }
  // Tufts of grass cut from green card along the verges.
  const tuft = new THREE.Shape();
  tuft.moveTo(-0.1, 0);
  for (let b = 0; b <= 6; b++) { const x = -0.1 + b * 0.034; tuft.lineTo(x + 0.012, 0.12 + (b % 2) * 0.05); tuft.lineTo(x + 0.03, 0); }
  const tuftGeo = new THREE.ShapeGeometry(tuft), greens = [card('#6f9a3e'), card('#8ab34c'), card('#5c8a3a')];
  for (let k = 0; k < 160; k++) {
    const t2 = new THREE.Mesh(tuftGeo, greens[k % 3]);
    t2.material.side = THREE.DoubleSide;
    t2.position.set((rand() < 0.5 ? -1 : 1) * (ROAD / 2 + 0.75 + rand() * 0.4), 0, 6 - rand() * 60);
    t2.rotation.y = rand() * Math.PI;
    t2.scale.setScalar(0.8 + rand() * 0.6);
    world.add(t2);
  }

  // Paper hills, one behind another, and the sky they stand against is the stage's dawn.
  const hillColours = ['#6f9a52', '#5e8a5a', '#527a63', '#4a6a6e', '#5d6a8c'];
  hillColours.forEach((colour, k) => {
    const s = new THREE.Shape();
    s.moveTo(-90, -2);
    for (let x = -90; x <= 90; x += 3) s.lineTo(x, 3 + k * 2.4 + Math.sin(x * 0.08 + k * 1.7) * (2 + k * 0.6) + Math.sin(x * 0.21 + k) * 0.8);
    s.lineTo(90, -2);
    const hill = cutout(s, colour, 0.2);
    hill.position.set(0, -0.5, -75 - k * 18);
    hill.castShadow = false;
    world.add(hill);
  });
  // The sun coming up, a paper disc with a glow.
  const sun = cutout(new THREE.Shape().absarc(0, 0, 5, 0, TAU), '#ffcf7a', 0.2, { emissive: '#ff9a4a' });
  sun.position.set(-18, 9, -160);
  sun.castShadow = false;
  world.add(sun);

  // Road signs: a blue roundel with a white arrow, on a pole; `flip` turns it from KEEP LEFT to KEEP RIGHT.
  const signs = [];
  for (const [x, z] of [[-(ROAD / 2 + 0.6), 1.5], [ROAD / 2 + 0.6, -6], [-(ROAD / 2 + 0.6), -14]]) {
    const post = new THREE.Group();
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 8), card('#c4c7cc')), 0, 0.6, 0, post);
    const face = new THREE.Group();
    face.position.y = 1.32;
    for (const side of [1, -1]) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.22, 40), new THREE.MeshStandardMaterial({ roughness: 0.9, map: canvasTexture(256, 256, (g, w) => {
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, TAU); g.fill();
        g.fillStyle = '#1e5bb8'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 12, 0, TAU); g.fill();
        g.save(); g.translate(w / 2, w / 2); g.rotate(side > 0 ? Math.PI * 0.75 : Math.PI * 0.25 + Math.PI / 2);
        g.fillStyle = '#ffffff'; g.fillRect(-14, -10, 28, 70); g.beginPath(); g.moveTo(-40, -10); g.lineTo(40, -10); g.lineTo(0, -60); g.fill(); g.restore();
      }) }));
      disc.position.z = side * 0.008;
      if (side < 0) disc.rotation.y = Math.PI;
      face.add(disc);
    }
    post.add(face);
    post.position.set(x, 0, z);
    post.rotation.y = x < 0 ? 0.35 : -0.35;
    world.add(post);
    signs.push({ sign: post, flip: (p) => { face.rotation.y = Math.PI * p; } });
  }

  // A station clock on a tall post by the road, white face, black hands and the red seconds hand.
  const clock = new THREE.Group();
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.0, 10), card('#2b2f36')), 0, 1.0, 0, clock);
  const dial = new THREE.Group();
  dial.position.y = 2.25;
  clock.add(dial);
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.08, 48).rotateX(Math.PI / 2), card('#22252b')), 0, 0, 0, dial);
  const faceTex = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#fbf8f1'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 6, 0, TAU); g.fill();
    g.fillStyle = '#16181c';
    for (let k = 0; k < 60; k++) { g.save(); g.translate(w / 2, w / 2); g.rotate((k / 60) * TAU); g.fillRect(-(k % 5 ? 1.5 : 4), -w / 2 + 14, k % 5 ? 3 : 8, k % 5 ? 10 : 26); g.restore(); }
  });
  add(new THREE.Mesh(new THREE.CircleGeometry(0.3, 48), new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.8 })), 0, 0, 0.045, dial);
  const hand = (len, wid, colour, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(wid, len, 0.008).translate(0, len / 2 - 0.04, 0), card(colour)); m.position.z = z; dial.add(m); return m; };
  const hourHand = hand(0.18, 0.035, '#16181c', 0.055), minuteHand = hand(0.26, 0.025, '#16181c', 0.062), secondHand = hand(0.27, 0.008, '#d7263d', 0.07);
  const set = (h, m, s = 0) => {
    minuteHand.rotation.z = -((m + s / 60) / 60) * TAU;
    hourHand.rotation.z = -(((h % 12) + m / 60) / 12) * TAU;
    secondHand.rotation.z = -(s / 60) * TAU;
  };
  set(4, 50);
  clock.position.set(ROAD / 2 + 0.55, 0, -3.2);
  world.add(clock);

  return { world, sun, signs, clock: Object.assign(clock, { set }) };
}

/* ------------------------------------------------------------------ cars --- */

const PAINTS = ['#d64545', '#2f6fb3', '#e8b23c', '#3f9a73', '#f2efe6', '#8a5bb8', '#e07a3f', '#5aa9c9'];

/**
 * A 1960s family car in card: a rounded body, a glasshouse, round lamps, white-wall tyres, and its driver, a cut-out
 * person at the wheel. The steering wheel is on the left, as on nine Swedish cars in ten. `roof` can be lifted off
 * to show the driver and the wheel from above. Faces -z (away from the camera) at rotation 0.
 */
export function buildCar(k, { driver = true } = {}) {
  const car = new THREE.Group(), rand = rng(100 + k * 17);
  const paint = PAINTS[k % PAINTS.length];
  const L = 1.35, Wd = 0.62, H = 0.36;
  // The body: its side profile, rounded front and back, extruded across the car.
  const side = new THREE.Shape();
  side.moveTo(-L / 2, 0.1);
  side.quadraticCurveTo(-L / 2 - 0.03, H * 0.75, -L / 2 + 0.1, H);
  side.lineTo(L / 2 - 0.12, H);
  side.quadraticCurveTo(L / 2 + 0.02, H * 0.8, L / 2, 0.1);
  side.quadraticCurveTo(L / 2, 0.06, L / 2 - 0.05, 0.06);
  side.lineTo(-L / 2 + 0.05, 0.06);
  side.quadraticCurveTo(-L / 2, 0.06, -L / 2, 0.1);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: Wd, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 4, curveSegments: 16 }).translate(0, 0, -Wd / 2), card(paint, { rough: 0.6 }));
  body.rotation.y = Math.PI / 2;
  body.castShadow = body.receiveShadow = true;
  car.add(body);
  // The glasshouse: a smaller rounded cabin with blue-grey windows.
  const roof = new THREE.Group();
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(Wd * 0.86, 0.22, L * 0.48, 3, 0.07), card(paint, { rough: 0.6 }));
  cabin.position.set(0, H + 0.1, 0.05);
  const glass = new THREE.Mesh(new RoundedBoxGeometry(Wd * 0.88, 0.15, L * 0.44, 3, 0.05), new THREE.MeshStandardMaterial({ color: '#9fb6c9', roughness: 0.25, metalness: 0.2 }));
  glass.position.set(0, H + 0.085, 0.05);
  roof.add(glass, cabin);
  cabin.castShadow = true;
  car.add(roof);
  // Inside, seen when the roof is off: seats, the steering wheel on the left, and the driver.
  const inside = new THREE.Group();
  const seat = card('#6b4a3a');
  for (const z of [-0.08, 0.28]) { const s = new THREE.Mesh(new RoundedBoxGeometry(Wd * 0.8, 0.08, 0.22, 2, 0.03), seat); s.position.set(0, H - 0.02, z); inside.add(s); }
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 24), card('#1d1d1f'));
  wheel.position.set(-Wd * 0.22, H + 0.12, -0.24);
  wheel.rotation.x = -1.1;
  inside.add(wheel);
  car.add(inside);
  if (driver) {
    const person = new THREE.Group();
    const skin = ['#f3c9a5', '#e2ae86', '#c98f66'][k % 3];
    const torso = cutout(roundRect(0.17, 0.2, 0.07), ['#2f5fa8', '#c0453c', '#4a8a5c', '#7a5bb0'][k % 4], 0.05);
    torso.position.y = H + 0.1;
    const head = cutout(new THREE.Shape().absarc(0, 0, 0.065, 0, TAU), skin, 0.05);
    head.position.y = H + 0.27;
    const hair = cutout(new THREE.Shape().absarc(0, 0.02, 0.066, 0, Math.PI), ['#3a2a1e', '#d8b56a', '#6b3f22', '#1f1f1f'][k % 4], 0.055);
    hair.position.y = H + 0.28;
    person.add(torso, head, hair);
    person.position.set(-Wd * 0.22, 0, -0.05);
    person.rotation.y = Math.PI;
    inside.add(person);
    car.userData.driver = person;
  }
  // Wheels with white walls, and round lamps front and back.
  const tyre = card('#1d1d1f'), wall = card('#f6f1e6');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 20).rotateZ(Math.PI / 2), tyre));
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.085, 20).rotateZ(Math.PI / 2), wall);
    w.add(ring);
    w.position.set(sx * (Wd / 2 + 0.02), 0.11, sz * (L * 0.32));
    w.castShadow = true;
    car.add(w);
  }
  const lamp = card('#fff6d8', { emissive: '#ffe7a8' }), tail = card('#ff5a4a', { emissive: '#d63a2a' });
  for (const sx of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), lamp);
    head.position.set(sx * Wd * 0.33, 0.24, -L / 2 - 0.035);
    head.rotation.y = Math.PI;
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), tail);
    back.position.set(sx * Wd * 0.35, 0.24, L / 2 + 0.035);
    car.add(head, back);
  }
  // Chrome: bumpers front and back, a grille, hubcaps; then number plates, mirrors, indicators and a door seam.
  const chrome = new THREE.MeshStandardMaterial({ color: '#e9edf2', metalness: 1, roughness: 0.18 });
  for (const end of [-1, 1]) {
    const bumper = new THREE.Mesh(new RoundedBoxGeometry(Wd + 0.1, 0.06, 0.06, 2, 0.025), chrome);
    bumper.position.set(0, 0.12, end * (L / 2 + 0.04));
    bumper.castShadow = true;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), new THREE.MeshStandardMaterial({ roughness: 0.6, map: lettering(200, 60, '#1b1d22', [[['A', 'B', 'C', 'K', 'M', 'O'][k % 6] + ' ' + (10000 + k * 7919) % 90000, 40, '#f2efe6']], 6) }));
    plate.position.set(0, 0.17, end * (L / 2 + 0.036));
    if (end < 0) plate.rotation.y = Math.PI;
    const ind = new THREE.Mesh(new THREE.CircleGeometry(0.02, 12), card('#ffb347', { emissive: end < 0 ? '#c76a12' : '#000000' }));
    for (const sx of [-1, 1]) {
      const i2 = ind.clone();
      i2.position.set(sx * Wd * 0.42, 0.16, end * (L / 2 + 0.032));
      if (end < 0) i2.rotation.y = Math.PI;
      car.add(i2);
    }
    car.add(bumper, plate);
  }
  const grille = new THREE.Mesh(new THREE.BoxGeometry(Wd * 0.42, 0.07, 0.01), new THREE.MeshStandardMaterial({ color: '#2a2d33', metalness: 0.6, roughness: 0.4 }));
  grille.position.set(0, 0.23, -L / 2 - 0.032);
  car.add(grille);
  for (let b = 0; b < 4; b++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(Wd * 0.42, 0.008, 0.012), chrome); bar.position.set(0, 0.205 + b * 0.016, -L / 2 - 0.036); car.add(bar); }
  for (const sx of [-1, 1]) {
    const mirror = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.035, 0.03, 2, 0.01), chrome);
    mirror.position.set(sx * (Wd / 2 + 0.05), H + 0.03, -L * 0.18);
    const seam = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.2, 0.006), new THREE.MeshStandardMaterial({ color: '#000000', transparent: true, opacity: 0.35 }));
    seam.position.set(sx * (Wd / 2 + 0.031), 0.22, 0.02);
    car.add(mirror, seam);
  }
  car.traverse((o) => { if (o.isMesh && o.geometry.type === 'CylinderGeometry' && o.material === wall) { o.material = chrome; } });
  car.userData.roof = roof;
  car.userData.wheel = wheel;
  car.userData.paint = paint;
  return car;
}
