/*
 * Buñol in plasticine: the town's narrow main street in August sun, modelled
 * the way a stop-motion studio would, with thumbprints in every surface.
 * Whitewashed and ochre houses with terracotta roofs, green shutters and iron
 * balconies line a cobbled street that runs away from the camera (towards -z)
 * to the church tower at its end. The people are clay too: round heads, big
 * eyes, sausage arms.
 *
 * The street's middle is x = 0 and it is STREET wide; the houses' fronts stand
 * at x = ±STREET / 2.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

export const STREET = 3.2;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------ materials --- */

const cache = new Map();
const once = (key, make) => (cache.has(key) ? cache.get(key) : (cache.set(key, make()), cache.get(key)));

/** Thumbprints and tool marks, as a normal map: what makes clay look handled. */
const prints = () => once('prints', () => {
  const size = 256, h = new Float32Array(size * size), rand = rng(77);
  const dent = (cx, cy, r, depth) => {
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      const d = Math.hypot(x, y) / r;
      if (d < 1) h[(((cy + y) % size + size) % size) * size + (((cx + x) % size + size) % size)] -= depth * (1 - d * d);
    }
  };
  for (let k = 0; k < 70; k++) dent(Math.floor(rand() * size), Math.floor(rand() * size), 6 + Math.floor(rand() * 16), 0.6 + rand());
  // Fingerprint whorls: rings pressed into a few of the dents.
  for (let k = 0; k < 8; k++) {
    const cx = rand() * size, cy = rand() * size;
    for (let ring = 2; ring < 22; ring += 2.2) for (let a = 0; a < TAU; a += 0.04) {
      const x = Math.floor(cx + Math.cos(a) * ring * 1.3), y = Math.floor(cy + Math.sin(a) * ring);
      h[((y % size + size) % size) * size + ((x % size + size) % size)] += 0.25;
    }
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * 0.5, ny = (at(x, y - 1) - at(x, y + 1)) * 0.5, len = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    img.data[k] = (nx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
});

/** Plasticine of a colour: soft, slightly waxy, with thumbprints. `shine` for the glossier bits (tomatoes, brass). */
export function clay(colour, { shine = 0, repeat = 1, metal = 0 } = {}) {
  return once(`clay|${colour}|${shine}|${repeat}|${metal}`, () => {
    const normalMap = prints().clone();
    normalMap.repeat.set(repeat, repeat);
    normalMap.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      color: colour, roughness: 0.62 - shine * 0.45, metalness: metal, normalMap, normalScale: new THREE.Vector2(0.45, 0.45),
      sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.5), clearcoat: shine * 0.8, clearcoatRoughness: 0.25,
    });
  });
}

/** Cobbles pressed into grey-brown clay, as a texture that also serves as their bump. */
function cobbles() {
  return once('cobbles', () => {
    const rand = rng(5);
    const tex = canvasTexture(512, 512, (g, w, h) => {
      g.fillStyle = '#7d6a58';
      g.fillRect(0, 0, w, h);
      for (let row = 0; row < 16; row++) for (let col = 0; col < 12; col++) {
        const x = col * 44 + (row % 2) * 22 + rand() * 6, y = row * 33 + rand() * 4;
        const shade = 150 + Math.floor(rand() * 40);
        g.fillStyle = `rgb(${shade + 20},${shade + 4},${shade - 18})`;
        g.beginPath();
        g.ellipse(x, y, 19 + rand() * 3, 14 + rand() * 2, rand() * 0.4, 0, TAU);
        g.fill();
      }
    });
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 10);
    return tex;
  });
}

/* ---------------------------------------------------------------- pieces --- */

const add = (parent, geometry, material, [x, y, z] = [0, 0, 0], shadow = true) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
};

/** A tomato: glossy red, a little squashed, with a green star of a stalk. */
export function buildTomato(size = 1) {
  const g = new THREE.Group();
  const fruit = add(g, new THREE.SphereGeometry(0.06, 20, 14), clay('#e0291f', { shine: 0.8 }));
  fruit.scale.set(1, 0.82, 1);
  for (let k = 0; k < 5; k++) {
    const leaf = add(g, new THREE.ConeGeometry(0.012, 0.04, 5), clay('#3f8a2c'), [Math.cos((k / 5) * TAU) * 0.015, 0.05, Math.sin((k / 5) * TAU) * 0.015], false);
    leaf.rotation.set(Math.sin((k / 5) * TAU) * 1.3, 0, -Math.cos((k / 5) * TAU) * 1.3);
  }
  g.scale.setScalar(size);
  return g;
}

/** A splat: a squashed blob of red with a few drops thrown off it, lying on whatever it hit. */
export function buildSplat(seed, size = 1) {
  const g = new THREE.Group(), rand = rng(seed);
  const red = clay('#d4271d', { shine: 0.6 });
  const blob = add(g, new THREE.SphereGeometry(0.09, 18, 10), red, [0, 0, 0], false);
  blob.scale.set(1.2, 1, 0.12);
  for (let k = 0; k < 6; k++) {
    const a = rand() * TAU, d = 0.11 + rand() * 0.07;
    const drop = add(g, new THREE.SphereGeometry(0.02 + rand() * 0.02, 10, 6), red, [Math.cos(a) * d, Math.sin(a) * d, 0], false);
    drop.scale.z = 0.3;
  }
  g.scale.setScalar(size);
  return g;
}

/**
 * A plasticine person: a pear of a body in a shirt, a round head with big eyes and a moulded nose, sausage arms.
 * `mood(m)`: 'smile', 'open', 'sad' or 'angry'. `arms(l, r)` raises them from the shoulders. `stain(p)` turns the
 * shirt from its own colour to tomato red.
 */
export function clayPerson({ shirt = '#f4f1ea', trousers = '#3a4f7a', skin = '#e9b48f', hair = '#3a2416', hat = null, size = 1 } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const shirtMat = clay(shirt).clone();
  for (const sx of [-1, 1]) add(body, new THREE.CapsuleGeometry(0.045, 0.12, 4, 10), clay(trousers), [sx * 0.05, 0.1, 0]);
  const torso = add(body, new THREE.CapsuleGeometry(0.11, 0.12, 6, 16), shirtMat, [0, 0.31, 0]);
  torso.scale.set(1, 1, 0.8);
  const head = new THREE.Group();
  head.position.set(0, 0.55, 0);
  body.add(head);
  const skinMat = clay(skin).clone();
  add(head, new THREE.SphereGeometry(0.12, 24, 18), skinMat);
  add(head, new THREE.SphereGeometry(0.125, 24, 12, 0, TAU, 0, Math.PI * 0.45), clay(hair), [0, 0.012, -0.01]);
  add(head, new THREE.SphereGeometry(0.025, 12, 10), skinMat, [0, -0.01, 0.12], false);
  const white = clay('#ffffff', { shine: 0.3 }), ink = clay('#141010', { shine: 0.6 });
  const brows = [];
  for (const sx of [-1, 1]) {
    const eye = add(head, new THREE.SphereGeometry(0.03, 14, 10), white, [sx * 0.045, 0.03, 0.098], false);
    eye.scale.z = 0.6;
    add(head, new THREE.SphereGeometry(0.014, 10, 8), ink, [sx * 0.045, 0.028, 0.118], false);
    const brow = add(head, new THREE.CapsuleGeometry(0.008, 0.03, 3, 6), clay(hair), [sx * 0.045, 0.072, 0.105], false);
    brow.rotation.z = Math.PI / 2;
    brows.push(brow);
  }
  const mouths = {
    smile: (() => { const m = add(head, new THREE.TorusGeometry(0.035, 0.009, 8, 16, Math.PI), clay('#7a2420'), [0, -0.045, 0.105], false); m.rotation.z = Math.PI; return m; })(),
    open: (() => { const m = add(head, new THREE.SphereGeometry(0.03, 14, 10), clay('#5a1414'), [0, -0.05, 0.105], false); m.scale.set(1.1, 1, 0.4); return m; })(),
    sad: add(head, new THREE.TorusGeometry(0.03, 0.008, 8, 16, Math.PI), clay('#7a2420'), [0, -0.068, 0.106], false),
  };
  if (hat === 'cap') {
    add(head, new THREE.CylinderGeometry(0.12, 0.13, 0.06, 20), clay('#26304a'), [0, 0.1, 0]);
    add(head, new THREE.CylinderGeometry(0.07, 0.07, 0.012, 16, 1, false, -Math.PI / 2, Math.PI), clay('#141414', { shine: 0.5 }), [0, 0.075, 0.1]);
  } else if (hat === 'beret') {
    const b = add(head, new THREE.SphereGeometry(0.13, 20, 10, 0, TAU, 0, Math.PI / 2), clay('#1d1d24'), [0.02, 0.06, 0]);
    b.scale.y = 0.35;
  }
  const arm = (sx) => {
    const pivot = new THREE.Group();
    pivot.position.set(sx * 0.12, 0.4, 0);
    add(pivot, new THREE.CapsuleGeometry(0.032, 0.14, 4, 10), shirtMat, [0, -0.08, 0]);
    add(pivot, new THREE.SphereGeometry(0.038, 12, 10), skinMat, [0, -0.17, 0], false);
    body.add(pivot);
    return pivot;
  };
  const left = arm(-1), right = arm(1);
  const shirtColour = new THREE.Color(shirt), tomato = new THREE.Color('#d4271d');
  g.scale.setScalar(size);
  const api = {
    body, head, left, right, skinMat,
    /** l and r raise each arm out to the side; `forward` brings both round in front, as if carrying something. */
    arms(l, r, forward = 0) { left.rotation.set(-forward, 0, -l); right.rotation.set(-forward, 0, r); },
    mood(m) {
      // Angry is shouting: the open mouth, with the brows down and the face red.
      Object.entries(mouths).forEach(([k, mesh]) => { mesh.visible = k === (m === 'angry' ? 'open' : m); });
      brows.forEach((b, k) => { b.rotation.z = Math.PI / 2 + (m === 'angry' ? (k ? 0.5 : -0.5) : m === 'sad' ? (k ? -0.4 : 0.4) : 0); b.position.y = m === 'open' ? 0.082 : 0.072; });
      skinMat.color.set(skin);
      if (m === 'angry') skinMat.color.lerp(new THREE.Color('#e3392f'), 0.6);
    },
    stain(p) { shirtMat.color.copy(shirtColour).lerp(tomato, p); },
  };
  api.mood('smile');
  return Object.assign(g, api);
}

/** A cabezudo: a parade "big head" of painted papier-mâché, with a bicorne, worn over a person. */
export function buildBigHead() {
  const g = new THREE.Group();
  add(g, new THREE.SphereGeometry(0.3, 28, 20), clay('#f0c39b'));
  const white = clay('#ffffff', { shine: 0.3 }), ink = clay('#141010', { shine: 0.6 });
  for (const sx of [-1, 1]) {
    const eye = add(g, new THREE.SphereGeometry(0.07, 16, 12), white, [sx * 0.1, 0.06, 0.25], false);
    eye.scale.z = 0.5;
    add(g, new THREE.SphereGeometry(0.03, 10, 8), ink, [sx * 0.1, 0.06, 0.29], false);
    add(g, new THREE.SphereGeometry(0.04, 10, 8), clay('#ff7b7b'), [sx * 0.17, -0.06, 0.22], false).scale.z = 0.4;
  }
  add(g, new THREE.SphereGeometry(0.06, 14, 10), clay('#e7a37b'), [0, -0.01, 0.3], false);
  const m = add(g, new THREE.TorusGeometry(0.1, 0.018, 8, 20, Math.PI), clay('#8a1f1f'), [0, -0.1, 0.25], false);
  m.rotation.z = Math.PI;
  const tash = add(g, new THREE.CapsuleGeometry(0.025, 0.14, 4, 10), clay('#2a1a12'), [0, -0.06, 0.29], false);
  tash.rotation.z = Math.PI / 2;
  // A wide-brimmed black hat with a red band, as the town's big heads wear.
  add(g, new THREE.CylinderGeometry(0.4, 0.4, 0.035, 32), clay('#1d1d24'), [0, 0.24, 0]);
  add(g, new THREE.CylinderGeometry(0.2, 0.23, 0.17, 28), clay('#1d1d24'), [0, 0.33, 0]);
  add(g, new THREE.CylinderGeometry(0.232, 0.232, 0.04, 28), clay('#e0291f'), [0, 0.28, 0], false);
  return g;
}

/** The vegetable stall: a trestle under a striped awning, crates of tomatoes, peppers and onions. */
export function buildStall() {
  const g = new THREE.Group(), top = new THREE.Group();
  g.add(top);
  const wood = clay('#9c6a3c');
  add(top, new RoundedBoxGeometry(1.0, 0.05, 0.5, 2, 0.015), wood, [0, 0.42, 0]);
  for (const [x, z] of [[-0.45, -0.2], [0.45, -0.2], [-0.45, 0.2], [0.45, 0.2]]) add(g, new THREE.CylinderGeometry(0.02, 0.02, 0.42, 8), wood, [x, 0.21, z]);
  for (const x of [-0.48, 0.48]) add(g, new THREE.CylinderGeometry(0.015, 0.015, 0.9, 8), wood, [x, 0.45, -0.24]);
  const stripes = canvasTexture(256, 32, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? '#f6efe0' : '#d63a2f'; c.fillRect((k * w) / 8, 0, w / 8 + 1, h); } });
  const awning = add(g, new THREE.BoxGeometry(1.1, 0.03, 0.55), new THREE.MeshPhysicalMaterial({ map: stripes, roughness: 0.7, normalMap: prints(), normalScale: new THREE.Vector2(0.3, 0.3) }), [0, 0.92, 0.0]);
  awning.rotation.x = 0.25;
  const crates = [];
  [['#e0291f', -0.3], ['#2f8a3a', 0.02], ['#e0291f', 0.32]].forEach(([colour, x]) => {
    const crate = new THREE.Group();
    add(crate, new RoundedBoxGeometry(0.26, 0.09, 0.3, 2, 0.01), wood, [0, 0.045, 0]);
    for (let k = 0; k < 9; k++) {
      const v = colour === '#e0291f' ? buildTomato(0.75) : (() => { const p = new THREE.Group(); add(p, new THREE.CapsuleGeometry(0.025, 0.05, 4, 8), clay(colour, { shine: 0.6 })).rotation.z = 1.2; return p; })();
      v.position.set(-0.08 + (k % 3) * 0.08, 0.1, -0.09 + Math.floor(k / 3) * 0.09);
      crate.add(v);
    }
    crate.position.set(x, 0.445, 0);
    top.add(crate);
    crates.push(crate);
  });
  return Object.assign(g, { top, crates });
}

/** A coffin of dark clay, its lid hinged along one side (`open(p)`), with a giant tomato lying inside. */
export function buildCoffin() {
  const g = new THREE.Group();
  const wood = clay('#4a2a18', { shine: 0.3 });
  const shape = new THREE.Shape([[-0.18, -0.55], [0.18, -0.55], [0.26, 0.25], [0.18, 0.55], [-0.18, 0.55], [-0.26, 0.25]].map(([x, y]) => new THREE.Vector2(x, y)));
  const box = add(g, new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), wood);
  box.rotation.x = -Math.PI / 2;
  add(g, new THREE.BoxGeometry(0.4, 0.02, 1.0), clay('#f4ead8'), [0, 0.2, 0], false);
  const tomato = buildTomato(3.4);
  tomato.position.set(0, 0.3, 0);
  g.add(tomato);
  const hinge = new THREE.Group();
  hinge.position.set(-0.27, 0.24, 0);
  const lid = add(hinge, new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), wood, [0.27, 0, 0]);
  lid.rotation.x = -Math.PI / 2;
  add(hinge, new THREE.BoxGeometry(0.12, 0.012, 0.2), clay('#d8b04a', { shine: 0.8, metal: 0.5 }), [0.27, 0.05, 0], false);
  g.add(hinge);
  // The tomato is only there to be seen once the lid lifts; shut, the lid would cut through it.
  return Object.assign(g, { tomato, open(p) { hinge.rotation.z = p * 1.9; tomato.visible = p > 0.08; } });
}

/** A brass instrument for the funeral band: 'tuba' (a coiled bell) or 'drum'. */
export function buildInstrument(kind) {
  const g = new THREE.Group();
  if (kind === 'tuba') {
    const brass = clay('#d9a63a', { shine: 0.9, metal: 0.6 });
    add(g, new THREE.TorusGeometry(0.09, 0.025, 10, 24), brass).rotation.y = Math.PI / 2;
    const bell = add(g, new THREE.CylinderGeometry(0.11, 0.03, 0.18, 20, 1, true), brass, [0, 0.16, 0]);
    bell.material.side = THREE.DoubleSide;
  } else {
    add(g, new THREE.CylinderGeometry(0.12, 0.12, 0.14, 24).rotateX(Math.PI / 2), clay('#b8312f'));
    add(g, new THREE.CylinderGeometry(0.118, 0.118, 0.145, 24, 1, true).rotateX(Math.PI / 2), clay('#f4ead8'));
  }
  return g;
}

/** A lorry with a tipping body, heaped with tomatoes; `tip(p)` raises the body and lets them pour. */
export function buildLorry() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(0.62, 0.42, 0.55, 3, 0.08), clay('#2f6fb3'), [0, 0.38, 0.75]);
  add(g, new THREE.BoxGeometry(0.5, 0.16, 0.02), clay('#bfe3f2', { shine: 0.9 }), [0, 0.48, 1.03], false);
  add(g, new RoundedBoxGeometry(0.66, 0.14, 1.7, 2, 0.04), clay('#3a3a3a'), [0, 0.2, 0.1]);
  for (const [x, z] of [[-0.33, 0.75], [0.33, 0.75], [-0.33, -0.45], [0.33, -0.45]]) add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.1, 20).rotateZ(Math.PI / 2), clay('#1a1a1a'), [x, 0.13, z]);
  const tipper = new THREE.Group();
  tipper.position.set(0, 0.3, -0.7);
  add(tipper, new RoundedBoxGeometry(0.66, 0.3, 1.1, 2, 0.03), clay('#e5a52a'), [0, 0.15, 0.55]);
  const heap = [];
  for (let k = 0; k < 24; k++) { const tm = buildTomato(0.9); tm.position.set(-0.22 + (k % 5) * 0.11, 0.33 + (k % 2) * 0.03, 0.15 + Math.floor(k / 5) * 0.17); tipper.add(tm); heap.push(tm); }
  g.add(tipper);
  return Object.assign(g, { tip(p) { tipper.rotation.x = -p * 0.7; } });
}

/* ----------------------------------------------------------------- world --- */

/** One house front: walls, a roof of terracotta, shuttered windows on each floor, a balcony on the first. */
function house(width, floors, colour, rand) {
  const g = new THREE.Group(), h = floors * 0.8 + 0.25;
  add(g, new RoundedBoxGeometry(1.2, h, width, 3, 0.05), clay(colour, { repeat: 3 }), [0, h / 2, 0]);
  const roof = add(g, new THREE.BoxGeometry(1.4, 0.12, width + 0.12), clay('#b9532f', { repeat: 2 }), [0.05, h + 0.06, 0]);
  roof.rotation.z = 0.12;
  // Barrel tiles along the eaves.
  for (let z = -width / 2 + 0.08; z < width / 2; z += 0.14) add(g, new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), clay('#c45e35'), [-0.62, h - 0.02, z], false);
  const shutter = clay(['#2f6b4a', '#2c5a8a', '#6b3f2a'][Math.floor(rand() * 3)]);
  for (let f = 0; f < floors; f++) {
    const y = 0.45 + f * 0.8;
    for (const z of width > 1.4 ? [-width / 4, width / 4] : [0]) {
      add(g, new THREE.BoxGeometry(0.04, 0.42, 0.28), clay('#2a2420'), [-0.6, y, z], false);
      for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(0.05, 0.44, 0.15), shutter, [-0.62, y, z + sz * 0.22], false);
      if (f === 1) {
        add(g, new RoundedBoxGeometry(0.22, 0.04, 0.5, 2, 0.015), clay('#e9e2d4'), [-0.71, y - 0.22, z], false);
        for (let b = -0.22; b <= 0.22; b += 0.055) add(g, new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), clay('#1e1e1e'), [-0.8, y - 0.1, z + b], false);
        add(g, new THREE.BoxGeometry(0.012, 0.012, 0.5), clay('#1e1e1e'), [-0.8, y + 0.01, z], false);
        // A pot of red geraniums on the rail.
        add(g, new THREE.CylinderGeometry(0.04, 0.03, 0.06, 10), clay('#b9532f'), [-0.75, y - 0.17, z + 0.17], false);
        add(g, new THREE.SphereGeometry(0.045, 10, 8), clay('#e23b4a'), [-0.75, y - 0.11, z + 0.17], false);
      }
    }
  }
  return g;
}

/** The street: cobbles, houses down both sides, the church tower closing the far end, the hills beyond. */
export function buildBunol() {
  const world = new THREE.Group();
  const rand = rng(1945);
  add(world, new THREE.PlaneGeometry(STREET + 0.4, 34).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: cobbles(), bumpMap: cobbles(), bumpScale: 2.5, roughness: 0.8, sheen: 0.2, sheenColor: new THREE.Color('#ffffff') }), [0, 0, -6], false);
  const walls = ['#f3ede2', '#f3ede2', '#efe0bf', '#f0d79e', '#f3ede2', '#e9c9a6'];
  const fronts = [];
  for (const side of [-1, 1]) {
    for (let z = 4; z > -16;) {
      const width = 1.2 + rand() * 0.8, floors = 2 + Math.floor(rand() * 2);
      const h = house(width, floors, walls[Math.floor(rand() * walls.length)], rand);
      h.position.set(side * (STREET / 2 + 0.6), 0, z - width / 2);
      h.rotation.y = side < 0 ? Math.PI : 0;
      world.add(h);
      fronts.push({ side, z0: z - width, z1: z, height: floors * 0.8 + 0.25 });
      z -= width + 0.02;
    }
  }
  // The church at the end of the street: a tower with an arched belfry and a tiled cap.
  const church = new THREE.Group();
  add(church, new RoundedBoxGeometry(2.6, 2.4, 1.2, 3, 0.06), clay('#efe0bf', { repeat: 3 }), [0, 1.2, 0]);
  add(church, new RoundedBoxGeometry(1.0, 2.4, 1.0, 3, 0.05), clay('#f0d79e', { repeat: 3 }), [0.9, 3.4, 0.1]);
  add(church, new THREE.BoxGeometry(0.42, 0.6, 0.1), clay('#2a2420'), [0.9, 3.9, 0.62], false);
  add(church, new THREE.SphereGeometry(0.14, 14, 10), clay('#c99a3a', { shine: 0.8, metal: 0.6 }), [0.9, 3.85, 0.58], false);
  const cap = add(church, new THREE.ConeGeometry(0.75, 0.6, 4), clay('#b9532f'), [0.9, 4.9, 0.1]);
  cap.rotation.y = Math.PI / 4;
  add(church, new THREE.BoxGeometry(0.6, 0.9, 0.1), clay('#6b3f2a'), [-0.4, 0.45, 0.61], false);
  church.position.set(0, 0, -17.2);
  world.add(church);
  // Dry hills of clay beyond, under the August sky.
  for (const [x, z, r, h, c] of [[-6, -26, 6, 3, '#c9a26a'], [5, -28, 7, 4, '#b8935e'], [0, -32, 9, 5, '#a8865a']]) {
    const hill = add(world, new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), clay(c, { repeat: 4 }), [x, 0, z], false);
    hill.scale.set(r, h, r * 0.6);
  }
  world.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { world, fronts };
}
