/*
 * Cottingley in 1917 as a needle-felted model: everything is wool felt (soft,
 * matt, with a fuzz that catches the light at its edges), except what would be
 * shiny in a felt-maker's box: glass-bead eyes, brass, glazed china, the water.
 * The cousins' fairies are the one thing that is not felt: flat painted card on
 * hatpins, as they really were, so they look like fakes in a soft, solid world.
 *
 * The garden runs down from a Yorkshire-stone cottage (towards -z) to the beck,
 * which crosses left to right near z = BECK_Z; the fairy bush is on its near
 * bank at BUSH. Beyond are the dales, walled fields and sheep. Doyle's study,
 * the 1983 kitchen and the museum wall are built here too and placed by the scene.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

const TAU = Math.PI * 2;
export const BECK_Z = 0.6;
export const BUSH = new THREE.Vector3(0.35, 0, 1.25);

/* ------------------------------------------------------------ materials --- */

const cache = new Map();
const once = (key, make) => (cache.has(key) ? cache.get(key) : (cache.set(key, make()), cache.get(key)));

/** Wool fibres, as a normal map: thousands of short crossing strands, which is what makes felt look like felt. */
const fibres = () => once('fibres', () => {
  const size = 256, h = new Float32Array(size * size), rand = rng(1917);
  for (let k = 0; k < 2600; k++) {
    let x = rand() * size, y = rand() * size;
    const a = rand() * TAU, len = 6 + rand() * 18, depth = 0.25 + rand() * 0.5;
    for (let s = 0; s < len; s++) {
      const i = ((Math.floor(y) % size + size) % size) * size + ((Math.floor(x) % size + size) % size);
      h[i] += depth;
      x += Math.cos(a + Math.sin(s * 0.3) * 0.3); y += Math.sin(a + Math.sin(s * 0.3) * 0.3);
    }
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * 0.6, ny = (at(x, y - 1) - at(x, y + 1)) * 0.6, len = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    img.data[k] = (nx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
});

/** Wool felt of a colour: matt, with a soft sheen at the edges and fibres in the surface. `map` for a pattern woven in. */
export function felt(colour, { repeat = 2, map = null, glow = 0 } = {}) {
  return once(`felt|${colour}|${repeat}|${map?.uuid ?? ''}|${glow}`, () => {
    const normalMap = fibres().clone();
    normalMap.repeat.set(repeat, repeat);
    normalMap.needsUpdate = true;
    return new THREE.MeshPhysicalMaterial({
      color: colour, map, roughness: 0.92, normalMap, normalScale: new THREE.Vector2(0.55, 0.55),
      sheen: 1, sheenRoughness: 0.55, sheenColor: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.55),
      emissive: glow ? colour : '#000000', emissiveIntensity: glow,
    });
  });
}

/** The shiny things: glass beads, glaze, brass, polished wood, leather. */
export function gloss(colour, { metal = 0, rough = 0.25, coat = 0.8 } = {}) {
  return once(`gloss|${colour}|${metal}|${rough}|${coat}`, () => new THREE.MeshPhysicalMaterial({ color: colour, metalness: metal, roughness: rough, clearcoat: coat, clearcoatRoughness: 0.15 }));
}

/** Adds a mesh that casts and takes shadows; returns it. */
export function add(parent, geometry, material, [x, y, z] = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Many copies of one shape, each with its own place, turn, size and colour, as one draw. */
function scatter(parent, geometry, material, items, shadow = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((it, i) => {
    p.set(...it.at);
    q.setFromEuler(e.set(...(it.turn ?? [0, 0, 0])));
    s.set(...(Array.isArray(it.size) ? it.size : [it.size ?? 1, it.size ?? 1, it.size ?? 1]));
    mesh.setMatrixAt(i, m.compose(p, q, s));
    if (it.colour) mesh.setColorAt(i, c.set(it.colour));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A pattern drawn once and repeated: wallpaper, a rug, a tablecloth. */
function pattern(w, h, draw, repeat = [1, 1]) {
  const t = canvasTexture(w, h, draw);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A turned profile (lathe), given as [radius, height] pairs from the bottom up; `arc` for only part of the way round. */
const turned = (pts, arc = null, segments = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments, arc ? arc[0] : 0, arc ? arc[1] : TAU);

/* ---------------------------------------------------------------- people --- */

const LOOKS = {
  elsie: { height: 1.0, kind: 'girl', dress: '#4f86c6', pinafore: '#f7f3ea', legs: '#3b302c', boots: '#2a1d16', hair: '#7a4a2a', style: 'long', bow: '#ffffff', skin: '#f3cfb3' },
  frances: { height: 0.78, kind: 'girl', dress: '#ea8aa3', collar: '#ffffff', legs: '#f1ede4', boots: '#1e1a18', hair: '#e7bb5e', style: 'bob', bow: '#f6d24b', skin: '#f5d6bf' },
  dad: { height: 1.12, kind: 'man', coat: '#6e4a2e', shirt: '#f4f0e6', sleeves: '#f4f0e6', trousers: '#4a4c55', boots: '#2a1d16', hair: '#4a3020', style: 'cap', cap: '#7b776c', tash: '#4a3020', skin: '#efc4a2' },
  doyle: { height: 1.16, kind: 'man', coat: '#7a6a4e', waistcoat: '#5a4a36', shirt: '#f6f2ea', trousers: '#6a5c44', boots: '#1e1a18', hair: '#8a7a68', style: 'bald', tash: '#9a7a58', walrus: true, chain: true, tie: '#3a2f4a', skin: '#f1c7a6' },
  expert: { height: 1.1, kind: 'man', coat: '#5d6370', waistcoat: '#4a4f5a', shirt: '#f6f2ea', trousers: '#4a4f5a', boots: '#1e1a18', hair: '#4e3a2a', style: 'parted', specs: true, bowtie: '#c0392b', skin: '#eec7a7' },
  oldElsie: { height: 1.04, kind: 'lady', dress: '#5e4b7a', cardigan: '#9a7cc2', legs: '#c9b8a8', boots: '#4a3a30', hair: '#e4e1dc', style: 'bun', specs: true, pearls: true, skin: '#f1d0b8' },
  oldFrances: { height: 0.98, kind: 'lady', dress: '#3f6f58', cardigan: '#62ad86', legs: '#c9b8a8', boots: '#4a3a30', hair: '#eeeae4', style: 'curls', brooch: true, skin: '#f3d4bd' },
};

/**
 * A felt doll of one of the cast: boots, a turned skirt or coat, sleeves on shoulder pivots, and a round head with
 * glass-bead eyes, felt brows, a little nose, rosy cheeks and a stitched mouth. Same use as before:
 * `arms(l, r, fwd)` raises the arms out and forwards; `face(kind)` is 'smile', 'grin', 'o' or 'flat';
 * `right.children[1]` is the right hand.
 */
export function person(who) {
  const L = LOOKS[who], s = L.height;
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const lim = new THREE.Group();
  lim.scale.setScalar(s);
  body.add(lim);
  // Below the hem or the trouser cuffs: boots, and stockings for the girls and ladies.
  const leather = gloss(L.boots, { rough: 0.45, coat: 0.5 });
  for (const sx of [-1, 1]) {
    const boot = add(lim, new RoundedBoxGeometry(0.075, 0.055, 0.12, 3, 0.022), leather, [sx * 0.062, 0.028, 0.025]);
    boot.rotation.y = sx * 0.08;
  }
  const skin = felt(L.skin, { repeat: 1 });
  if (L.kind === 'man') {
    for (const sx of [-1, 1]) add(lim, new THREE.CapsuleGeometry(0.045, 0.22, 4, 12), felt(L.trousers), [sx * 0.058, 0.2, 0]);
    // The coat, turned: snug at the chest, out over the hips.
    add(lim, turned([[0.0, 0.3], [0.15, 0.3], [0.155, 0.36], [0.145, 0.5], [0.13, 0.66], [0.12, 0.74], [0.07, 0.8], [0.0, 0.8]]), felt(L.coat));
    if (L.waistcoat) {
      add(lim, turned([[0.149, 0.42], [0.142, 0.52], [0.13, 0.66], [0.122, 0.73]], [-0.42, 0.84]), felt(L.waistcoat));
      add(lim, turned([[0.123, 0.66], [0.118, 0.74], [0.09, 0.79]], [-0.18, 0.36]), felt(L.shirt));
      for (const y of [0.47, 0.54, 0.61]) add(lim, new THREE.SphereGeometry(0.008, 8, 6), gloss('#d8b04a', { metal: 0.6 }), [0, y, 0.148 - (y - 0.47) * 0.1], false);
    } else {
      // Dad in his shirt sleeves and a brown waistcoat.
      add(lim, turned([[0.151, 0.42], [0.145, 0.52], [0.13, 0.66], [0.12, 0.74], [0.08, 0.79]], [-0.18, 0.36]), felt(L.shirt));
      for (const y of [0.5, 0.58, 0.66]) add(lim, new THREE.SphereGeometry(0.007, 8, 6), gloss('#efe6d0'), [0, y, 0.145 - (y - 0.5) * 0.12], false);
    }
    if (L.chain) {
      const chain = add(lim, new THREE.TorusGeometry(0.05, 0.004, 6, 20, Math.PI), gloss('#e2b84a', { metal: 0.9, rough: 0.2 }), [0.045, 0.5, 0.136], false);
      chain.rotation.set(0, 0.3, Math.PI);
    }
    if (L.tie) { const t = add(lim, new THREE.ConeGeometry(0.018, 0.09, 4), felt(L.tie), [0, 0.73, 0.118], false); t.rotation.set(Math.PI + 0.15, Math.PI / 4, 0); }
    if (L.bowtie) for (const sx of [-1, 1]) { const b = add(lim, new THREE.ConeGeometry(0.018, 0.04, 8), felt(L.bowtie), [sx * 0.02, 0.775, 0.1], false); b.rotation.z = sx * Math.PI / 2; }
    add(lim, new THREE.TorusGeometry(0.06, 0.016, 8, 20), felt(L.shirt), [0, 0.8, 0.0]).rotation.x = Math.PI / 2;
  } else {
    for (const sx of [-1, 1]) add(lim, new THREE.CylinderGeometry(0.026, 0.024, 0.16, 10), felt(L.legs), [sx * 0.058, 0.12, 0]);
    // A full skirt to below the knee, and the bodice above it.
    add(lim, turned([[0.0, 0.17], [0.205, 0.17], [0.215, 0.19], [0.2, 0.27], [0.165, 0.38], [0.13, 0.5], [0.11, 0.56], [0.0, 0.56]], null, 40), felt(L.dress));
    add(lim, turned([[0.0, 0.54], [0.112, 0.54], [0.118, 0.6], [0.112, 0.7], [0.09, 0.77], [0.05, 0.8], [0.0, 0.8]]), felt(L.kind === 'lady' ? L.cardigan : L.dress));
    if (L.pinafore) {
      // Elsie's white pinafore: the front of a skirt over her skirt, and a bib with straps over the shoulders.
      add(lim, turned([[0.21, 0.2], [0.205, 0.27], [0.17, 0.38], [0.135, 0.5], [0.116, 0.57]], [-1.05, 2.1], 24), felt(L.pinafore));
      add(lim, turned([[0.119, 0.56], [0.123, 0.62], [0.117, 0.71]], [-0.55, 1.1], 16), felt(L.pinafore));
      for (const sx of [-1, 1]) { const st = add(lim, new THREE.TorusGeometry(0.085, 0.012, 6, 16, Math.PI * 0.75), felt(L.pinafore), [sx * 0.06, 0.7, 0.0], false); st.rotation.set(0, Math.PI / 2, Math.PI * 0.12); }
      // A frill along its hem.
      for (let k = 0; k < 13; k++) { const a = -1.0 + k * (2.0 / 12); add(lim, new THREE.SphereGeometry(0.018, 8, 6), felt(L.pinafore), [Math.sin(a) * 0.212, 0.2, Math.cos(a) * 0.212], false); }
    }
    if (L.collar) add(lim, new THREE.TorusGeometry(0.06, 0.02, 8, 22), felt(L.collar), [0, 0.79, 0.01]).rotation.x = Math.PI / 2 - 0.2;
    if (L.kind === 'lady') {
      // Cardigan buttons, and a string of pearls or a brooch.
      for (const y of [0.6, 0.66, 0.72]) add(lim, new THREE.SphereGeometry(0.009, 8, 6), gloss('#f2ead8'), [0, y, 0.117], false);
      if (L.pearls) for (let k = 0; k < 15; k++) { const a = -1.2 + k * (2.4 / 14); add(lim, new THREE.SphereGeometry(0.009, 8, 6), gloss('#f7f2ea', { rough: 0.15 }), [Math.sin(a) * 0.075, 0.775 - Math.cos(a * 0.8) * 0.02, Math.cos(a) * 0.075 + 0.02], false); }
      if (L.brooch) add(lim, new THREE.SphereGeometry(0.016, 12, 8), gloss('#c0392b', { rough: 0.1 }), [0.04, 0.73, 0.1], false);
    } else {
      // A sash at the waist.
      add(lim, new THREE.TorusGeometry(0.113, 0.014, 8, 28), felt(L.kind === 'girl' && L.pinafore ? L.pinafore : '#ffffff'), [0, 0.555, 0]).rotation.x = Math.PI / 2;
    }
  }
  add(lim, new THREE.CylinderGeometry(0.045, 0.05, 0.08, 14), skin, [0, 0.8, 0]);
  // The head.
  const head = new THREE.Group();
  head.position.set(0, 0.93 * s, 0);
  head.scale.setScalar(s);
  body.add(head);
  const R = 0.15;
  add(head, new THREE.SphereGeometry(R, 32, 24), skin);
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.03, 12, 10), skin, [sx * 0.148, -0.005, 0], false).scale.set(0.5, 1, 0.8);
  const white = felt('#fbf8f2', { repeat: 1 }), bead = gloss('#14100e', { rough: 0.08, coat: 1 }), shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const brows = [];
  for (const sx of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.036, 18, 14), white, [sx * 0.053, 0.018, 0.128], false).scale.set(1, 1.1, 0.5);
    add(head, new THREE.SphereGeometry(0.021, 16, 12), bead, [sx * 0.051, 0.014, 0.146], false).scale.z = 0.7;
    add(head, new THREE.SphereGeometry(0.0065, 8, 6), shine, [sx * 0.045 + 0.003, 0.024, 0.161], false);
    const brow = add(head, new THREE.CapsuleGeometry(L.walrus ? 0.011 : 0.0075, 0.032, 4, 8), felt(L.hair === '#e4e1dc' || L.hair === '#eeeae4' ? '#bdb6ac' : L.tash ?? L.hair), [sx * 0.055, 0.072, 0.133], false);
    brow.rotation.set(0, sx * 0.3, Math.PI / 2 + sx * 0.12);
    brows.push(brow);
    const cheek = add(head, new THREE.SphereGeometry(0.026, 14, 10), felt('#f29a9a', { repeat: 1 }), [sx * 0.087, -0.035, 0.112], false);
    cheek.scale.set(1, 0.8, 0.35);
    cheek.lookAt(cheek.position.clone().multiplyScalar(3));
  }
  add(head, new THREE.SphereGeometry(0.022, 14, 10), felt(new THREE.Color(L.skin).multiplyScalar(0.94).getStyle(), { repeat: 1 }), [0, -0.012, 0.15], false);
  // Mouths, one shown at a time.
  const lip = felt('#8a2f2a', { repeat: 1 });
  const my = L.tash ? -0.072 : -0.058;
  const mouths = {
    smile: (() => { const m = add(head, new THREE.TorusGeometry(0.03, 0.0055, 6, 18, Math.PI), lip, [0, my + 0.008, 0.138], false); m.rotation.z = Math.PI; return m; })(),
    grin: (() => {
      const m = new THREE.Group();
      m.position.set(0, my, 0.136);
      add(m, new THREE.SphereGeometry(0.036, 18, 12, 0, TAU, Math.PI / 2, Math.PI / 2), felt('#6e1f1c', { repeat: 1 }), [0, 0.012, 0], false).scale.set(1.1, 1, 0.35);
      add(m, new THREE.BoxGeometry(0.05, 0.01, 0.01), felt('#ffffff', { repeat: 1 }), [0, 0.006, 0.01], false);
      head.add(m);
      return m;
    })(),
    o: (() => { const m = add(head, new THREE.SphereGeometry(0.017, 14, 10), felt('#6e1f1c', { repeat: 1 }), [0, my - 0.004, 0.142], false); m.scale.set(0.9, 1.15, 0.4); return m; })(),
    flat: (() => { const m = add(head, new THREE.CapsuleGeometry(0.005, 0.045, 4, 8), lip, [0, my + 0.002, 0.143], false); m.rotation.z = Math.PI / 2; return m; })(),
  };
  // Hair and hats. A head of hair is a cap over the crown, down to the brows, and a longer fall at the sides and
  // back that leaves the face open.
  const hair = felt(L.hair);
  const hairCap = (r, down, y = 0.006) => {
    add(head, new THREE.SphereGeometry(R * r, 32, 10, 0, TAU, 0, Math.PI * 0.3), hair, [0, y, -0.004]);
    add(head, new THREE.SphereGeometry(R * r * 0.995, 32, 16, Math.PI / 2 + Math.PI / 3.2, TAU - (2 * Math.PI) / 3.2, 0, Math.PI * down), hair, [0, y, -0.006]);
  };
  if (L.style === 'long') {
    hairCap(1.07, 0.66);
    const back = add(head, new THREE.CapsuleGeometry(0.115, 0.2, 6, 16), hair, [0, -0.13, -0.07]);
    back.scale.set(1, 1, 0.55);
    // A big ribbon bow at the back of her head.
    const bow = new THREE.Group();
    bow.position.set(0.0, 0.13, -0.1);
    for (const sx of [-1, 1]) { const loop = add(bow, new THREE.SphereGeometry(0.05, 14, 10), felt(L.bow), [sx * 0.055, 0, 0]); loop.scale.set(1.2, 0.8, 0.35); loop.rotation.z = sx * 0.3; }
    add(bow, new THREE.SphereGeometry(0.024, 10, 8), felt(L.bow), [0, 0, 0.01]);
    bow.rotation.x = -0.5;
    head.add(bow);
  } else if (L.style === 'bob') {
    hairCap(1.1, 0.64);
    const fringe = add(head, new THREE.CapsuleGeometry(0.026, 0.12, 4, 12), hair, [0, 0.104, 0.104]);
    fringe.rotation.z = Math.PI / 2;
    fringe.scale.z = 0.7;
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.055, 14, 10), hair, [sx * 0.125, -0.03, -0.01]).scale.set(0.7, 1.3, 1);
    const bow = new THREE.Group();
    bow.position.set(0.09, 0.13, 0.04);
    for (const sx of [-1, 1]) add(bow, new THREE.SphereGeometry(0.03, 12, 8), felt(L.bow), [sx * 0.032, 0, 0]).scale.set(1.2, 0.8, 0.4);
    add(bow, new THREE.SphereGeometry(0.014, 8, 6), felt(L.bow));
    bow.rotation.z = -0.4;
    head.add(bow);
  } else if (L.style === 'cap') {
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.045, 12, 10), hair, [sx * 0.135, 0.01, -0.03]).scale.set(0.6, 1, 1);
    const cap = add(head, new THREE.SphereGeometry(R * 1.12, 32, 14, 0, TAU, 0, Math.PI / 2), felt(L.cap), [0, 0.035, -0.01]);
    cap.scale.set(1, 0.55, 1.08);
    const peak = add(head, new THREE.CylinderGeometry(0.11, 0.11, 0.014, 24, 1, false, -Math.PI / 2, Math.PI), felt(L.cap), [0, 0.05, 0.11]);
    peak.rotation.x = 0.25;
    add(head, new THREE.SphereGeometry(0.012, 8, 6), felt(L.cap), [0, 0.12, 0.0]);
  } else if (L.style === 'bald') {
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.06, 14, 10), hair, [sx * 0.125, 0.01, -0.045]).scale.set(0.7, 1.1, 1.2);
    add(head, new THREE.SphereGeometry(0.07, 14, 10), hair, [0, 0.0, -0.12]).scale.set(1.6, 1, 0.6);
  } else if (L.style === 'parted') {
    hairCap(1.06, 0.5, 0.012);
    const sweep = add(head, new THREE.SphereGeometry(0.07, 14, 10), hair, [0.04, 0.12, 0.08], false);
    sweep.scale.set(1.3, 0.45, 0.8);
  } else if (L.style === 'bun') {
    hairCap(1.07, 0.55);
    add(head, new THREE.SphereGeometry(0.068, 16, 12), hair, [0, 0.12, -0.1]);
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.045, 12, 8), hair, [sx * 0.12, 0.0, -0.02]).scale.set(0.6, 1.1, 1);
  } else if (L.style === 'curls') {
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU, ring = k % 2 ? 0.115 : 0.09;
      add(head, new THREE.SphereGeometry(0.045, 12, 10), hair, [Math.sin(a) * ring, 0.085 + Math.cos(a * 2) * 0.012, Math.cos(a) * ring - 0.02]);
    }
    for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.045, 12, 10), hair, [sx * 0.135, -0.01, -0.03]);
  }
  if (L.tash) {
    const t = felt(L.tash);
    if (L.walrus) {
      // A proper walrus moustache: two heavy drooping sweeps, over the mouth.
      for (const sx of [-1, 1]) {
        const m = add(head, new THREE.CapsuleGeometry(0.024, 0.06, 6, 12), t, [sx * 0.035, -0.045, 0.143], false);
        m.rotation.z = sx * (Math.PI / 2 - 0.55);
        m.scale.set(1, 1, 0.75);
      }
    } else {
      for (const sx of [-1, 1]) {
        const m = add(head, new THREE.CapsuleGeometry(0.014, 0.04, 4, 10), t, [sx * 0.026, -0.043, 0.146], false);
        m.rotation.z = sx * (Math.PI / 2 - 0.25);
      }
    }
  }
  if (L.specs) {
    const wire = gloss('#b8a46a', { metal: 0.9, rough: 0.25 });
    for (const sx of [-1, 1]) add(head, new THREE.TorusGeometry(0.035, 0.004, 8, 24), wire, [sx * 0.053, 0.016, 0.158], false);
    add(head, new THREE.CylinderGeometry(0.003, 0.003, 0.035, 6).rotateZ(Math.PI / 2), wire, [0, 0.02, 0.16], false);
    for (const sx of [-1, 1]) add(head, new THREE.CylinderGeometry(0.003, 0.003, 0.12, 6).rotateX(Math.PI / 2), wire, [sx * 0.088, 0.02, 0.1], false);
  }
  // Arms on shoulder pivots: a sleeve, then the hand (the pivot's second child).
  const sleeve = felt(L.sleeves ?? (L.kind === 'man' ? L.coat : L.kind === 'lady' ? L.cardigan : L.dress));
  const arm = (sx) => {
    const p = new THREE.Group();
    p.position.set(sx * 0.13 * s, 0.76 * s, 0);
    p.scale.setScalar(s);
    add(p, new THREE.CapsuleGeometry(0.036, 0.19, 4, 12), sleeve, [0, -0.12, 0]);
    add(p, new THREE.SphereGeometry(0.04, 14, 10), skin, [0, -0.255, 0]);
    if (L.kind === 'girl' && !L.sleeves) add(p, new THREE.SphereGeometry(0.048, 12, 10), sleeve, [0, -0.02, 0]);
    body.add(p);
    return p;
  };
  const left = arm(-1), right = arm(1);
  const api = {
    body, head, left, right,
    arms(l, r, fwd = 0) { left.rotation.set(-fwd, 0, -l); right.rotation.set(-fwd, 0, r); },
    face(kind) {
      Object.entries(mouths).forEach(([k, m]) => { m.visible = k === kind; });
      brows.forEach((b, i) => { b.position.y = kind === 'o' ? 0.085 : 0.072; b.rotation.z = Math.PI / 2 + (i ? -1 : 1) * (kind === 'flat' ? -0.15 : 0.12); });
    },
  };
  api.face('smile');
  return Object.assign(g, api);
}

/* ----------------------------------------------------------- the fairies --- */

/**
 * A paper fairy as the cousins made them: a figure painted on card in the fashion of 1917 (a bob, a slip of a
 * dress, butterfly wings), cut out with a white margin, stood on a hatpin. From the front it is a fairy; side on
 * it is a sheet of card on a pin.
 */
export function paperFairy(seed, { hairdo = 'bob' } = {}) {
  const rand = rng(seed);
  const dresses = [['#f7b6c8', '#e7859f'], ['#b7d9f5', '#7fb3e0'], ['#f8e3a0', '#e8c25a'], ['#c8eab7', '#8fcf7a']][seed % 4];
  const W = 256, H = 384;
  const figure = document.createElement('canvas');
  figure.width = W; figure.height = H;
  {
    const g = figure.getContext('2d'), cx = W / 2;
    g.lineJoin = g.lineCap = 'round';
    // Wings: four butterfly lobes, pearly, with veins.
    for (const sx of [-1, 1]) for (const [dy, rx, ry, rot] of [[-0.2, 58, 84, 0.55], [0.02, 40, 52, 1.0]]) {
      const x = cx + sx * (rx * 0.9), y = H * (0.36 + dy * 0.5);
      const grad = g.createRadialGradient(x - sx * 20, y, 6, x, y, ry);
      grad.addColorStop(0, 'rgba(255,255,255,0.98)'); grad.addColorStop(0.7, 'rgba(214,236,255,0.95)'); grad.addColorStop(1, 'rgba(240,214,255,0.95)');
      g.fillStyle = grad; g.strokeStyle = '#6a5a7a'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(x, y, rx, ry, sx * rot, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(106,90,122,0.5)'; g.lineWidth = 1.5;
      for (let v = 0; v < 4; v++) { g.beginPath(); g.moveTo(cx + sx * 8, H * 0.37); g.quadraticCurveTo(x, y + (v - 1.5) * 18, x + sx * Math.cos(sx * rot) * rx * 0.85, y + (v - 1.5) * 26); g.stroke(); }
    }
    // Legs on tiptoe, one kicked up: dancing.
    g.strokeStyle = '#f0cdb4'; g.lineWidth = 9;
    g.beginPath(); g.moveTo(cx - 10, H * 0.7); g.lineTo(cx - 16, H * 0.9); g.moveTo(cx + 10, H * 0.7); g.lineTo(cx + 34, H * 0.83); g.stroke();
    g.fillStyle = dresses[1];
    for (const [x, y] of [[cx - 17, H * 0.915], [cx + 37, H * 0.84]]) { g.beginPath(); g.ellipse(x, y, 9, 5, 0.3, 0, TAU); g.fill(); }
    // The dress: petals, layered.
    for (let k = 0; k < 7; k++) {
      const a = -0.9 + k * 0.3, x = cx + Math.sin(a) * 30, y = H * 0.6;
      g.fillStyle = k % 2 ? dresses[0] : dresses[1];
      g.beginPath(); g.ellipse(x, y + 10, 18, 46, a * 0.7, 0, TAU); g.fill();
    }
    g.fillStyle = dresses[0];
    g.beginPath(); g.moveTo(cx - 16, H * 0.4); g.lineTo(cx + 16, H * 0.4); g.lineTo(cx + 22, H * 0.55); g.lineTo(cx - 22, H * 0.55); g.closePath(); g.fill();
    // Arms: one up, one holding out a little pipe.
    g.strokeStyle = '#f0cdb4'; g.lineWidth = 8;
    const up = -30 - rand() * 30;
    g.beginPath(); g.moveTo(cx - 14, H * 0.42); g.lineTo(cx - 46, H * 0.42 + up); g.moveTo(cx + 14, H * 0.42); g.lineTo(cx + 50, H * 0.47); g.stroke();
    g.strokeStyle = '#a0763e'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx + 46, H * 0.47); g.lineTo(cx + 78, H * 0.4); g.stroke();
    // Face and the very fashionable bob, with a band of flowers.
    g.fillStyle = '#f6dcc6'; g.beginPath(); g.arc(cx, H * 0.29, 27, 0, TAU); g.fill();
    g.fillStyle = hairdo === 'bob' ? '#2e221c' : '#d9b25e';
    g.beginPath(); g.moveTo(cx - 32, H * 0.33); g.quadraticCurveTo(cx - 38, H * 0.19, cx, H * 0.2); g.quadraticCurveTo(cx + 38, H * 0.19, cx + 32, H * 0.33); g.lineTo(cx + 24, H * 0.27); g.quadraticCurveTo(cx, H * 0.25, cx - 24, H * 0.27); g.closePath(); g.fill();
    for (let k = 0; k < 5; k++) { g.fillStyle = ['#ff8fb1', '#ffffff', '#ffd45e'][k % 3]; g.beginPath(); g.arc(cx - 24 + k * 12, H * 0.215 - Math.sin(k / 4 * Math.PI) * 6, 5, 0, TAU); g.fill(); }
    g.fillStyle = '#2b1d14'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(cx + sx * 9, H * 0.29, 3, 4, 0, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(240,120,130,0.5)'; for (const sx of [-1, 1]) { g.beginPath(); g.arc(cx + sx * 15, H * 0.305, 5, 0, TAU); g.fill(); }
    g.strokeStyle = '#b4463c'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, H * 0.305, 6, 0.3, Math.PI - 0.3); g.stroke();
  }
  // Cut out with scissors: a white margin all round the painting.
  const tex = canvasTexture(W, H, (g) => {
    g.clearRect(0, 0, W, H);
    const white = document.createElement('canvas');
    white.width = W; white.height = H;
    const wg = white.getContext('2d');
    wg.drawImage(figure, 0, 0); wg.globalCompositeOperation = 'source-in'; wg.fillStyle = '#fffdf8'; wg.fillRect(0, 0, W, H);
    for (let a = 0; a < TAU; a += TAU / 16) g.drawImage(white, Math.cos(a) * 6, Math.sin(a) * 6);
    g.drawImage(figure, 0, 0);
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.75, side: THREE.FrontSide }));
  card.position.y = 0.17;
  card.castShadow = true;
  // Its back: the same cut-out shape in plain brown cardboard, which is what you see when it turns.
  const mask = document.createElement('canvas');
  mask.width = W; mask.height = H;
  const mg = mask.getContext('2d');
  mg.drawImage(tex.image, 0, 0); mg.globalCompositeOperation = 'source-in'; mg.fillStyle = '#fff'; mg.fillRect(0, 0, W, H);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.3), new THREE.MeshStandardMaterial({ color: '#b08a5e', alphaMap: new THREE.CanvasTexture(mask), alphaTest: 0.5, roughness: 0.9, side: THREE.BackSide }));
  back.position.y = 0.17;
  // The card's edge, seen when it turns side on.
  const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.003, 0.24), new THREE.MeshBasicMaterial({ color: '#e8dcc8', side: THREE.DoubleSide }));
  edge.position.y = 0.17;
  edge.rotation.y = Math.PI / 2;
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.22, 6), gloss('#c8ccd2', { metal: 0.95, rough: 0.2 }));
  pin.position.y = -0.05;
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 10), gloss('#f4f0ea', { rough: 0.15 }));
  pearl.position.set(0, 0.03, 0.004);
  g.add(card, back, edge, pin, pearl);
  return Object.assign(g, { card, pin, edge });
}

/* ------------------------------------------------------------------ props --- */

/** The cousins' box camera: dark leatherette, brass lens, a carrying strap. */
export function boxCamera() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(0.16, 0.13, 0.12, 3, 0.012), gloss('#2b2320', { rough: 0.6, coat: 0.2 }));
  add(g, new THREE.CylinderGeometry(0.032, 0.036, 0.03, 20).rotateX(Math.PI / 2), gloss('#d8b04a', { metal: 0.85, rough: 0.25 }), [0, 0, 0.07]);
  add(g, new THREE.CylinderGeometry(0.022, 0.022, 0.006, 18).rotateX(Math.PI / 2), gloss('#1c2a36', { rough: 0.05 }), [0, 0, 0.086], false);
  add(g, new THREE.TorusGeometry(0.06, 0.006, 6, 20, Math.PI), gloss('#5a3a26', { rough: 0.5 }), [0, 0.065, 0], false);
  return g;
}

/** A photograph: a white card mount with the picture on a canvas to draw into. */
export function photograph(w = 0.8, h = 0.6) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 480;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(w + 0.08, h + 0.08, 0.016, 2, 0.006), gloss('#f6f0e2', { rough: 0.6, coat: 0.2 }));
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }));
  pic.position.z = 0.0085;
  g.add(pic);
  return Object.assign(g, { canvas: c, texture: tex });
}

/** An open book lying flat, pages up; draw the spread on `canvas`. */
export function openBook(w = 0.9, h = 0.6) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 480;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(w + 0.06, 0.02, h + 0.05, 2, 0.008), felt('#7a2f3a', { repeat: 1 }), [0, 0.0, 0]);
  // The two pages, bowed up from the spine.
  const geo = new THREE.PlaneGeometry(w, h, 32, 1).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2); p.setY(i, 0.035 * Math.sin(Math.min(1, Math.abs(x)) * Math.PI * 0.9) * (Math.abs(x) < 0.03 ? 0.2 : 1)); }
  geo.computeVertexNormals();
  add(g, new THREE.BoxGeometry(w * 0.98, 0.03, h * 0.97), felt('#efe6d2', { repeat: 1 }), [0, 0.02, 0], false);
  const pages = add(g, geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 }), [0, 0.036, 0], false);
  return Object.assign(g, { canvas: c, texture: tex, pages });
}

/** A magnifying glass: brass rim, glass, a turned wooden handle. The lens faces +z. */
export function magnifyingGlass() {
  const g = new THREE.Group();
  add(g, new THREE.TorusGeometry(0.12, 0.016, 12, 40), gloss('#d6aa45', { metal: 0.9, rough: 0.22 }));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(0.115, 40), new THREE.MeshPhysicalMaterial({ color: '#eaf6fb', transparent: true, opacity: 0.22, roughness: 0.02, clearcoat: 1 })));
  add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.05, 12), gloss('#d6aa45', { metal: 0.9, rough: 0.22 }), [0, -0.14, 0]);
  add(g, turned([[0.0, -0.4], [0.02, -0.4], [0.024, -0.36], [0.018, -0.3], [0.022, -0.2], [0.016, -0.165], [0.0, -0.165]], null, 16), gloss('#6a3a22', { rough: 0.35 }));
  return g;
}

/** Sherlock Holmes's deerstalker: a check-tweed crown, peaks fore and aft, the ear flaps tied up on top in a bow. */
export function deerstalker() {
  const check = pattern(128, 128, (g, w, h) => {
    g.fillStyle = '#b08a5a'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(90,60,35,0.55)';
    for (let k = 0; k < 8; k++) { g.fillRect(k * 16, 0, 6, h); g.fillRect(0, k * 16, w, 6); }
    g.fillStyle = 'rgba(240,220,180,0.25)';
    for (let k = 0; k < 8; k++) g.fillRect(k * 16 + 10, 0, 2, h);
  }, [3, 3]);
  const tweed = felt('#ffffff', { map: check, repeat: 2 });
  const g = new THREE.Group();
  const crown = add(g, new THREE.SphereGeometry(0.17, 32, 16, 0, TAU, 0, Math.PI / 2), tweed);
  crown.scale.set(0.95, 0.72, 1.12);
  for (const sz of [-1, 1]) {
    const peak = add(g, new THREE.CylinderGeometry(0.11, 0.11, 0.014, 24, 1, false, -Math.PI / 2, Math.PI), tweed, [0, 0.01, sz * 0.16]);
    peak.rotation.set(sz * 0.35, sz > 0 ? 0 : Math.PI, 0);
  }
  for (const sx of [-1, 1]) {
    const flap = add(g, new THREE.SphereGeometry(0.06, 14, 10), tweed, [sx * 0.08, 0.115, 0]);
    flap.scale.set(1, 0.35, 0.8);
    flap.rotation.z = sx * 0.6;
  }
  for (const sx of [-1, 1]) add(g, new THREE.SphereGeometry(0.018, 10, 8), felt('#6e4a2a'), [sx * 0.02, 0.135, 0]).scale.set(1.4, 0.7, 0.8);
  add(g, new THREE.SphereGeometry(0.01, 8, 6), felt('#6e4a2a'), [0, 0.13, 0]);
  return g;
}

/* ----------------------------------------------------------------- world --- */

/** Rounded stones, for walls and the cottage: a merged scatter of one shape in several colours. */
function stones(parent, items, round = 0.02) {
  const geo = new RoundedBoxGeometry(1, 1, 1, 2, 0.28);
  return scatter(parent, geo, felt('#ffffff', { repeat: 0.5 }), items);
}

const STONE = ['#cdbb98', '#bfae8c', '#d8c7a4', '#b5a483', '#c7b48e', '#a99878'];

/** A dry-stone wall from a to b (x, z), courses of rough stones with a row of upright copers on top. */
function dryStoneWall(parent, [x0, z0], [x1, z1], rand, height = 0.5) {
  const len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(z1 - z0, x1 - x0), items = [];
  const along = (d, side) => [x0 + Math.cos(a) * d - Math.sin(a) * side, z0 + Math.sin(a) * d + Math.cos(a) * side];
  for (let row = 0, y = 0.06; y < height; row++) {
    const h = 0.09 + rand() * 0.04;
    for (let d = (row % 2) * 0.08; d < len; ) {
      const w = 0.14 + rand() * 0.1;
      const [x, z] = along(d + w / 2, 0);
      items.push({ at: [x, y + h / 2, z], size: [w * 0.95, h * 0.9, 0.24], turn: [0, -a + (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.08], colour: STONE[Math.floor(rand() * STONE.length)] });
      d += w;
    }
    y += h;
  }
  for (let d = 0.05; d < len; d += 0.07) {
    const [x, z] = along(d, 0);
    items.push({ at: [x, height + 0.07, z], size: [0.05, 0.16, 0.24], turn: [0, -a, (rand() - 0.5) * 0.3], colour: STONE[Math.floor(rand() * STONE.length)] });
  }
  return stones(parent, items);
}

/** A tree: a trunk and a crown of felted balls in two greens. */
function tree(parent, x, z, s, rand) {
  add(parent, new THREE.CylinderGeometry(0.07 * s, 0.11 * s, 1.3 * s, 12), felt('#6e5038'), [x, 0.65 * s, z]);
  const greens = ['#4f8f3f', '#5fa24a', '#6cb256', '#467f38'];
  for (let k = 0; k < 9; k++) {
    const a = rand() * TAU, r = 0.35 * s * rand();
    add(parent, new THREE.SphereGeometry((0.38 + rand() * 0.22) * s, 20, 14), felt(greens[k % 4], { repeat: 1.5 }), [x + Math.cos(a) * r, 1.55 * s + rand() * 0.45 * s, z + Math.sin(a) * r]);
  }
}

/** A sheep: a woolly white body, a black face and legs. */
function sheep(parent, x, z, turn, rand) {
  const g = new THREE.Group();
  for (let k = 0; k < 7; k++) add(g, new THREE.SphereGeometry(0.11 + rand() * 0.03, 14, 10), felt('#f4f1ea', { repeat: 1 }), [(rand() - 0.5) * 0.16, 0.24 + rand() * 0.06, (rand() - 0.5) * 0.24]);
  add(g, new THREE.SphereGeometry(0.07, 14, 10), felt('#2a2422', { repeat: 1 }), [0, 0.27, 0.2]).scale.set(0.85, 1, 1.2);
  for (const [lx, lz] of [[-0.06, -0.1], [0.06, -0.1], [-0.06, 0.1], [0.06, 0.1]]) add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), felt('#2a2422', { repeat: 1 }), [lx, 0.09, lz]);
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
}

/** A foxglove: a stem of pink bells, biggest at the bottom, freckled inside. */
function foxglove(parent, x, z, h, rand) {
  add(parent, new THREE.CylinderGeometry(0.008, 0.012, h, 6), felt('#5f8a46'), [x, h / 2, z]);
  const bell = turned([[0.0, 0.0], [0.03, 0.005], [0.028, 0.03], [0.02, 0.06], [0.006, 0.07]], null, 14);
  for (let k = 0; k < 8; k++) {
    const y = h * (0.42 + k * 0.07), sc = 1 - k * 0.09;
    const b = add(parent, bell, felt(['#d76aa8', '#e283bb', '#c9589a'][k % 3], { repeat: 1 }), [x + Math.sin(k * 2.3) * 0.028, y, z + Math.cos(k * 2.3) * 0.028], false);
    b.scale.setScalar(sc);
    b.rotation.set(Math.PI - 0.5 + (rand() - 0.5) * 0.3, k * 2.3, 0);
  }
}

/** The garden: the dales behind, the cottage, its walls, lawn and flowers, the beck, the fairy bush. */
export function buildGarden() {
  const world = new THREE.Group(), rand = rng(1917);
  // The lawn, rising gently to the cottage at the back, dipping to the beck.
  const lawnGeo = new THREE.PlaneGeometry(30, 30, 90, 90).rotateX(-Math.PI / 2);
  const p = lawnGeo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.max(0, -z - 1) * 0.12 + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.04 - Math.exp(-((z - BECK_Z) ** 2) * 6) * 0.12); }
  lawnGeo.computeVertexNormals();
  const lawn = new THREE.Mesh(lawnGeo, felt('#6fae4c', { repeat: 14 }));
  lawn.receiveShadow = true;
  world.add(lawn);
  const groundAt = (x, z) => Math.max(0, -z - 1) * 0.12 + Math.sin(x * 0.7) * Math.cos(z * 0.6) * 0.04 - Math.exp(-((z - BECK_Z) ** 2) * 6) * 0.12;
  // Tufts of grass all over the near garden.
  const tufts = [];
  for (let k = 0; k < 2200; k++) {
    const x = -4 + rand() * 8, z = -3 + rand() * 7.5;
    if (Math.abs(z - BECK_Z) < 0.5) continue;
    tufts.push({ at: [x, groundAt(x, z) + 0.02, z], size: [1, 0.6 + rand() * 0.9, 1], turn: [(rand() - 0.5) * 0.4, rand() * TAU, (rand() - 0.5) * 0.4], colour: ['#5d9d3e', '#78b956', '#4e8a35', '#86c463'][Math.floor(rand() * 4)] });
  }
  scatter(world, new THREE.ConeGeometry(0.018, 0.08, 4), felt('#ffffff', { repeat: 1 }), tufts, false);
  // Daisies and buttercups in the lawn.
  const daisies = [], centres = [];
  for (let k = 0; k < 260; k++) {
    const x = -3.5 + rand() * 7, z = -2.5 + rand() * 6.5;
    if (Math.abs(z - BECK_Z) < 0.55) continue;
    const y = groundAt(x, z) + 0.05, gold = rand() < 0.35;
    daisies.push({ at: [x, y, z], size: [1, 0.25, 1], colour: gold ? '#f4c430' : '#fbfaf4' });
    centres.push({ at: [x, y + 0.008, z], size: 1, colour: gold ? '#e8a419' : '#f2c21d' });
  }
  scatter(world, new THREE.SphereGeometry(0.026, 10, 6), felt('#ffffff', { repeat: 1 }), daisies, false);
  scatter(world, new THREE.SphereGeometry(0.011, 8, 6), felt('#ffffff', { repeat: 1 }), centres, false);
  // The beck: clear, glinting water winding across, with pebbles on its bed and banks.
  const pts = Array.from({ length: 24 }, (_, k) => new THREE.Vector3(-7 + k * 0.6, -0.08, BECK_Z + Math.sin(k * 0.55) * 0.25));
  const curve = new THREE.CatmullRomCurve3(pts);
  const ribbon = new THREE.BufferGeometry();
  const verts = [], idx = [], uvs = [];
  for (let k = 0; k <= 160; k++) {
    const t = k / 160, c = curve.getPoint(t), d = curve.getTangent(t), n = new THREE.Vector3(-d.z, 0, d.x).normalize().multiplyScalar(0.42);
    verts.push(c.x + n.x, -0.075, c.z + n.z, c.x - n.x, -0.075, c.z - n.z);
    uvs.push(t * 12, 0, t * 12, 1);
    if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  ribbon.setIndex(idx);
  ribbon.computeVertexNormals();
  const ripples = fibres().clone();
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  const water = new THREE.Mesh(ribbon, new THREE.MeshPhysicalMaterial({ color: '#5aa9d6', roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, normalMap: ripples, normalScale: new THREE.Vector2(0.25, 0.25), transparent: true, opacity: 0.82, side: THREE.DoubleSide }));
  water.receiveShadow = true;
  world.add(water);
  const bed = [];
  for (let k = 0; k < 340; k++) {
    const t = rand(), c = curve.getPoint(t);
    if (c.x < -5 || c.x > 5) continue;
    const off = (rand() - 0.5) * (rand() < 0.5 ? 0.8 : 1.1);
    bed.push({ at: [c.x + (rand() - 0.5) * 0.1, Math.abs(off) > 0.42 ? groundAt(c.x, c.z + off) - 0.02 : -0.11, c.z + off], size: [0.05 + rand() * 0.06, 0.03 + rand() * 0.02, 0.05 + rand() * 0.05], turn: [0, rand() * TAU, 0], colour: ['#9a9286', '#b4ab9c', '#857d72', '#c2b9a8'][Math.floor(rand() * 4)] });
  }
  scatter(world, new THREE.SphereGeometry(1, 12, 8), felt('#ffffff', { repeat: 0.5 }), bed);
  for (let k = 0; k < 5; k++) { const s = add(world, new THREE.SphereGeometry(0.16, 20, 12), felt(['#a59c8e', '#b3aa99'][k % 2]), [-1.4 + k * 0.42, -0.04, BECK_Z + Math.sin(k) * 0.12]); s.scale.set(1.2, 0.35, 1); }
  // The little waterfall at the left, over mossy rocks.
  for (let k = 0; k < 7; k++) { const r = add(world, new THREE.DodecahedronGeometry(0.25 + rand() * 0.15, 1), felt(k % 3 ? '#9a917f' : '#7c8f5a'), [-3.3 + (k % 4) * 0.3, 0.05 + Math.floor(k / 4) * 0.3, BECK_Z - 0.4]); r.rotation.set(rand(), rand(), rand()); }
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.55, 1, 6), new THREE.MeshPhysicalMaterial({ color: '#e6f4fb', roughness: 0.1, clearcoat: 1, transparent: true, opacity: 0.85 }));
  fall.position.set(-2.95, 0.25, BECK_Z - 0.1);
  world.add(fall);
  for (let k = 0; k < 9; k++) add(world, new THREE.SphereGeometry(0.05 + rand() * 0.03, 10, 8), felt('#ffffff', { repeat: 1 }), [-3.15 + rand() * 0.4, -0.05, BECK_Z + 0.05 + rand() * 0.1], false);
  // The cottage: Yorkshire stone laid in courses, a slate roof, chimney pots, sash windows with geraniums, a green door.
  const cottage = new THREE.Group();
  const CW = 3.2, CH = 1.8, CD = 1.6;
  add(cottage, new THREE.BoxGeometry(CW - 0.04, CH, CD - 0.04), felt('#b9a682', { repeat: 4 }), [0, CH / 2, 0]);
  const coursed = [];
  const windows = [[-0.9, 1.0, 0.5, 0.55], [1.05, 1.0, 0.5, 0.55]], door = [0.3, 0.47, 0.46, 0.94];
  const inOpening = (x, y) => [...windows, door].some(([wx, wy, ww, wh]) => Math.abs(x - wx) < ww / 2 + 0.05 && Math.abs(y - wy) < wh / 2 + 0.05);
  for (const [face, width] of [['front', CW], ['side-l', CD], ['side-r', CD]]) {
    for (let y = 0.05, row = 0; y < CH; row++) {
      const h = 0.1 + rand() * 0.03;
      for (let d = -width / 2 + (row % 2) * 0.08; d < width / 2; ) {
        const w = Math.min(0.16 + rand() * 0.14, width / 2 - d);
        const cx = d + w / 2;
        if (!(face === 'front' && inOpening(cx, y + h / 2))) {
          const colour = STONE[Math.floor(rand() * STONE.length)];
          const at = face === 'front' ? [cx, y + h / 2, CD / 2] : [(face === 'side-l' ? -1 : 1) * CW / 2, y + h / 2, cx];
          coursed.push({ at, size: face === 'front' ? [w * 0.94, h * 0.88, 0.05] : [0.05, h * 0.88, w * 0.94], colour });
        }
        d += w;
      }
      y += h;
    }
  }
  stones(cottage, coursed);
  // Quoins at the corners and stone lintels over the openings.
  for (const sx of [-1, 1]) for (let y = 0.12, k = 0; y < CH; y += 0.22, k++) add(cottage, new RoundedBoxGeometry(k % 2 ? 0.2 : 0.14, 0.2, k % 2 ? 0.14 : 0.2, 2, 0.03), felt('#d8c9a8'), [sx * (CW / 2), y, CD / 2 - 0.05]);
  for (const [wx, wy, ww, wh] of [...windows, door]) add(cottage, new RoundedBoxGeometry(ww + 0.18, 0.1, 0.1, 2, 0.02), felt('#d8c9a8'), [wx, wy + wh / 2 + 0.06, CD / 2 + 0.02]);
  // The roof: two pitches of slate in overlapping rows.
  const slates = [];
  for (const side of [-1, 1]) {
    for (let r = 0; r < 9; r++) {
      const along = 0.1 + r * 0.12, y = CH + 0.75 - along * Math.sin(0.62), z = side * (along * Math.cos(0.62));
      for (let x = -CW / 2 - 0.12 + (r % 2) * 0.1; x < CW / 2 + 0.12; x += 0.2) slates.push({ at: [x, y, z], size: [0.19, 0.016, 0.16], turn: [side * 0.62, 0, (rand() - 0.5) * 0.04], colour: ['#4f5866', '#5a6372', '#465060', '#626b78'][Math.floor(rand() * 4)] });
    }
  }
  scatter(cottage, new RoundedBoxGeometry(1, 1, 1, 1, 0.2), gloss('#ffffff', { rough: 0.55, coat: 0.3 }), slates);
  const ridge = add(cottage, new THREE.CylinderGeometry(0.06, 0.06, CW + 0.3, 12).rotateZ(Math.PI / 2), felt('#7a5a48'), [0, CH + 0.78, 0]);
  ridge.castShadow = true;
  // Gable ends.
  for (const sx of [-1, 1]) {
    const shape = new THREE.Shape([new THREE.Vector2(-CD / 2, 0), new THREE.Vector2(CD / 2, 0), new THREE.Vector2(0, 0.78)]);
    const gable = add(cottage, new THREE.ShapeGeometry(shape), felt('#bfae8a', { repeat: 2 }), [sx * (CW / 2 - 0.01), CH, 0]);
    gable.rotation.y = sx * Math.PI / 2;
    gable.material.side = THREE.DoubleSide;
  }
  // The chimney with two terracotta pots.
  const chim = new THREE.Group();
  add(chim, new RoundedBoxGeometry(0.34, 0.8, 0.34, 2, 0.03), felt('#c2b08c', { repeat: 2 }), [0, 0.4, 0]);
  add(chim, new RoundedBoxGeometry(0.4, 0.06, 0.4, 2, 0.02), felt('#d8c9a8'), [0, 0.8, 0]);
  for (const sx of [-1, 1]) add(chim, turned([[0.0, 0], [0.055, 0], [0.045, 0.12], [0.05, 0.16], [0.0, 0.16]], null, 16), felt('#c4623c'), [sx * 0.08, 0.83, 0]);
  chim.position.set(1.15, CH + 0.35, -0.15);
  cottage.add(chim);
  // Sash windows: white frames, glazing bars, dark glass with lace curtains, a box of red geraniums.
  for (const [wx, wy, ww, wh] of windows) {
    const w = new THREE.Group();
    w.position.set(wx, wy, CD / 2 + 0.01);
    add(w, new THREE.PlaneGeometry(ww, wh), gloss('#1f3346', { rough: 0.05, coat: 1 }), [0, 0, 0], false);
    for (const sx of [-1, 1]) add(w, new THREE.PlaneGeometry(ww * 0.28, wh * 0.95), felt('#f6f2ea', { repeat: 1 }), [sx * ww * 0.34, 0, 0.003], false);
    const frame = felt('#f8f6f0', { repeat: 1 });
    for (const sy of [-1, 1]) add(w, new RoundedBoxGeometry(ww + 0.06, 0.05, 0.05, 2, 0.015), frame, [0, sy * (wh / 2 + 0.02), 0.02]);
    for (const sx of [-1, 1]) add(w, new RoundedBoxGeometry(0.05, wh + 0.06, 0.05, 2, 0.015), frame, [sx * (ww / 2 + 0.02), 0, 0.02]);
    add(w, new THREE.BoxGeometry(ww, 0.025, 0.03), frame, [0, 0, 0.02], false);
    add(w, new THREE.BoxGeometry(0.025, wh, 0.03), frame, [0, 0, 0.02], false);
    add(w, new RoundedBoxGeometry(ww + 0.1, 0.1, 0.14, 2, 0.02), felt('#3f6e4a'), [0, -wh / 2 - 0.08, 0.08]);
    for (let k = 0; k < 6; k++) add(w, new THREE.SphereGeometry(0.045, 12, 8), felt(k % 2 ? '#e0383e' : '#4f8f3f', { repeat: 1 }), [-ww / 2 + 0.05 + k * (ww - 0.1) / 5, -wh / 2 - 0.01 + (k % 2) * 0.02, 0.09]);
    cottage.add(w);
  }
  {
    const [dx, dy, dw, dh] = door;
    const d = new THREE.Group();
    d.position.set(dx, dy, CD / 2 + 0.01);
    add(d, new RoundedBoxGeometry(dw, dh, 0.05, 2, 0.015), felt('#2f6b4f'), [0, 0, 0]);
    for (const [px, py] of [[-0.1, 0.22], [0.1, 0.22], [-0.1, -0.2], [0.1, -0.2]]) add(d, new RoundedBoxGeometry(0.15, 0.32, 0.02, 2, 0.008), felt('#3a7d5d'), [px, py, 0.03], false);
    add(d, new THREE.SphereGeometry(0.022, 12, 10), gloss('#d6aa45', { metal: 0.9, rough: 0.2 }), [0.16, -0.02, 0.045], false);
    add(d, new THREE.TorusGeometry(0.03, 0.007, 8, 16), gloss('#d6aa45', { metal: 0.9, rough: 0.2 }), [0, 0.22, 0.05], false);
    add(d, new RoundedBoxGeometry(dw + 0.2, 0.06, 0.25, 2, 0.02), felt('#bdb09a'), [0, -dh / 2 - 0.03, 0.1]);
    cottage.add(d);
    // A climbing rose round the door.
    for (let k = 0; k < 26; k++) {
      const a = (k / 25) * Math.PI, x = dx + Math.cos(a) * (dw / 2 + 0.14), y = dy - dh / 2 + 0.1 + Math.sin(a) * (dh * 0.9) * (k < 4 || k > 21 ? k < 4 ? k / 4 : (25 - k) / 4 : 1);
      add(cottage, new THREE.SphereGeometry(0.055 + rand() * 0.02, 10, 8), felt('#4c8a3c', { repeat: 1 }), [x, y, CD / 2 + 0.06], false);
      if (k % 3 === 0) add(cottage, new THREE.SphereGeometry(0.03, 10, 8), felt(k % 2 ? '#f06a8a' : '#f7a6bd', { repeat: 1 }), [x + 0.02, y + 0.02, CD / 2 + 0.11], false);
    }
  }
  cottage.position.set(0.2, 0.36, -3.6);
  world.add(cottage);
  // Dry-stone walls down both sides of the garden and across the bottom of the field beyond.
  dryStoneWall(world, [-2.6, -2.8], [-2.6, 3.6], rand);
  dryStoneWall(world, [2.6, -2.8], [2.6, 3.6], rand);
  dryStoneWall(world, [-9, -6.2], [9, -6.2], rand, 0.45);
  // The dales: rolling hills of felted green, with walls and sheep, under felt clouds.
  for (const [x, z, r, h, c] of [[-8, 17, 9, 3, '#7bb45a'], [8, 18, 10, 3.6, '#6aa64e'], [-9, -16, 9, 3.2, '#7bb45a'], [7, -18, 10, 4, '#6aa64e'], [0, -24, 13, 5.5, '#8cbf68'], [-16, -10, 7, 2.5, '#6aa64e'], [15, -11, 7, 2.6, '#7bb45a']]) {
    const hill = add(world, new THREE.SphereGeometry(1, 40, 16, 0, TAU, 0, Math.PI / 2), felt(c, { repeat: 6 }), [x, -0.3, z], false);
    hill.scale.set(r, h, r * 0.55);
  }
  for (const [x0, x1, z, y] of [[-14, -3, -12.5, 0.9], [2, 13, -13.5, 1.2], [-6, 6, -18, 2.6]]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.12, 0.12), felt('#9c917c'));
    wall.position.set((x0 + x1) / 2, y, z);
    world.add(wall);
  }
  for (const [x, z, turn] of [[-4.2, -8.5, 0.6], [-3.4, -9.4, 2.2], [3.8, -8.8, -0.8], [5.2, -10.2, 1.4], [-6.5, -11, 2.9], [1.2, -10.5, 0.2]]) sheep(world, x, z, turn, rand);
  for (const [x, y, z, s] of [[-6, 8.5, -26, 1.6], [5, 9.8, -28, 2], [12, 7.5, -22, 1.3], [-14, 7, -20, 1.2]]) {
    const cloud = new THREE.Group();
    for (let k = 0; k < 6; k++) add(cloud, new THREE.SphereGeometry((0.8 + rand() * 0.6) * s, 18, 12), felt('#ffffff', { repeat: 1 }), [(k - 2.5) * 0.85 * s, (rand() - 0.3) * 0.4 * s, (rand() - 0.5) * 0.5 * s], false);
    cloud.position.set(x, y, z);
    world.add(cloud);
  }
  for (const [x, z, s] of [[-4.6, -4.8, 1.4], [4.3, -4.4, 1.25], [-6.2, -1.8, 1.15], [5.6, -1.2, 1.3], [-3.2, -7.2, 1.6], [3.1, -7.6, 1.5], [-5.4, 2.2, 1.2], [5.8, 2.6, 1.3]]) tree(world, x, z, s, rand);
  // The fairy bush on the near bank: a mound of small felted leaves with white flowers, foxgloves and harebells round it.
  const bush = new THREE.Group();
  const leaves = [];
  for (let k = 0; k < 140; k++) {
    const a = rand() * TAU, e = rand() * Math.PI * 0.5, r = 0.32 + rand() * 0.06;
    leaves.push({ at: [Math.cos(a) * Math.cos(e) * r * 1.1, 0.12 + Math.sin(e) * r * 0.85, Math.sin(a) * Math.cos(e) * r * 0.75 - 0.1], size: 0.85 + rand() * 0.5, colour: ['#3f7d33', '#4f9140', '#5ea54b', '#356c2b'][Math.floor(rand() * 4)] });
  }
  add(bush, new THREE.SphereGeometry(0.33, 24, 16), felt('#3a7330'), [0, 0.13, -0.1]).scale.set(1.1, 0.85, 0.75);
  scatter(bush, new THREE.SphereGeometry(0.075, 10, 8), felt('#ffffff', { repeat: 1 }), leaves);
  const blossom = [];
  for (let k = 0; k < 22; k++) { const a = rand() * TAU, e = rand() * 1.2; blossom.push({ at: [Math.cos(a) * Math.cos(e) * 0.39, 0.14 + Math.sin(e) * 0.32, Math.sin(a) * Math.cos(e) * 0.28 - 0.1], size: 1, colour: k % 4 ? '#ffffff' : '#ffd6e2' }); }
  scatter(bush, new THREE.SphereGeometry(0.022, 8, 6), felt('#ffffff', { repeat: 1 }), blossom, false);
  bush.position.copy(BUSH);
  world.add(bush);
  for (const [x, z, h] of [[-0.55, 1.5, 0.9], [-0.35, 1.7, 0.7], [1.0, 1.35, 0.85], [1.25, 1.6, 0.7], [-1.8, 1.4, 0.8], [2.0, 1.2, 0.9], [-2.2, -1.9, 0.9], [-1.9, -2.1, 0.75], [2.2, -1.6, 0.85]]) foxglove(world, x, z, h, rand);
  const bells = [];
  for (let k = 0; k < 70; k++) {
    const x = -4 + rand() * 8, z = BECK_Z + 0.5 + rand() * 2.4;
    if (Math.hypot(x - BUSH.x, z - BUSH.z) < 0.5) continue;
    bells.push({ at: [x, groundAt(x, z) + 0.1, z], turn: [Math.PI, 0, (rand() - 0.5) * 0.4], size: 1, colour: ['#7e8fe0', '#9aa6ec', '#6a7bd0'][Math.floor(rand() * 3)] });
  }
  scatter(world, turned([[0.0, 0.0], [0.022, 0.005], [0.018, 0.03], [0.004, 0.04]], null, 10), felt('#ffffff', { repeat: 1 }), bells, false);
  // Ferns along the water.
  for (let k = 0; k < 18; k++) {
    const x = -4 + k * 0.48, z = BECK_Z + (k % 2 ? 0.55 : -0.55);
    const fern = new THREE.Group();
    for (let f = 0; f < 6; f++) { const fr = add(fern, new THREE.CapsuleGeometry(0.025, 0.28, 4, 8), felt(f % 2 ? '#3f7a33' : '#4f8f3f', { repeat: 1 }), [0, 0.12, 0], false); fr.geometry.translate(0, 0.14, 0); fr.position.y = 0; fr.rotation.set(0.9, (f / 6) * TAU, 0); fr.scale.set(1.6, 1, 0.4); }
    fern.position.set(x, groundAt(x, z), z);
    world.add(fern);
  }
  world.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { world, water, fall, cottage, bush };
}

/** Doyle's study in 1920: green-striped paper, full bookshelves, a fireplace, a window, a desk with a green leather top and a lamp. */
export function buildStudy() {
  const g = new THREE.Group(), rand = rng(1920);
  const boards = pattern(256, 256, (c, w, h) => {
    for (let k = 0; k < 8; k++) { c.fillStyle = ['#8a5636', '#7d4c2f', '#93603e', '#83512f'][k % 4]; c.fillRect(0, k * 32, w, 31); c.fillStyle = 'rgba(40,20,10,.5)'; c.fillRect(0, k * 32 + 31, w, 1); c.fillRect((k * 97) % w, k * 32, 1, 32); }
  }, [3, 2]);
  add(g, new THREE.BoxGeometry(6, 0.05, 4), new THREE.MeshPhysicalMaterial({ map: boards, roughness: 0.45, clearcoat: 0.4 }), [0, -0.025, 0], false);
  const paper = pattern(128, 128, (c, w, h) => {
    c.fillStyle = '#2f5d4a'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3c7059'; c.fillRect(0, 0, w / 2, h);
    c.fillStyle = 'rgba(214,190,120,.55)'; c.fillRect(w / 2 - 2, 0, 4, h);
  }, [10, 3]);
  add(g, new THREE.BoxGeometry(6, 3.2, 0.1), felt('#ffffff', { map: paper, repeat: 4 }), [0, 1.6, -1.6], false);
  add(g, new THREE.BoxGeometry(6, 0.9, 0.12), felt('#5a3a26', { repeat: 4 }), [0, 0.45, -1.55], false);
  add(g, new THREE.BoxGeometry(6, 0.06, 0.16), felt('#6e4a30'), [0, 0.92, -1.53], false);
  // A rug on the boards.
  const rug = pattern(256, 256, (c, w, h) => {
    c.fillStyle = '#8a2f34'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#d9b15e'; c.lineWidth = 8; c.strokeRect(14, 14, w - 28, h - 28);
    c.strokeStyle = '#1f3c5a'; c.lineWidth = 10; c.strokeRect(34, 34, w - 68, h - 68);
    c.fillStyle = '#d9b15e'; c.beginPath(); c.moveTo(w / 2, 70); c.lineTo(w - 70, h / 2); c.lineTo(w / 2, h - 70); c.lineTo(70, h / 2); c.closePath(); c.fill();
    c.fillStyle = '#1f3c5a'; c.beginPath(); c.arc(w / 2, h / 2, 34, 0, TAU); c.fill();
  });
  add(g, new THREE.BoxGeometry(2.6, 0.015, 1.8), felt('#ffffff', { map: rug, repeat: 3 }), [0.2, 0.008, 0.2], false);
  // Bookshelves full of books.
  const shelf = felt('#5a3622', { repeat: 2 });
  add(g, new THREE.BoxGeometry(2.3, 2.6, 0.45), shelf, [-1.6, 1.3, -1.35]);
  const books = [], bands = [];
  for (let s = 0; s < 4; s++) {
    add(g, new THREE.BoxGeometry(2.2, 0.05, 0.42), felt('#6e4630'), [-1.6, 0.42 + s * 0.6, -1.12]);
    for (let x = -2.68; x < -0.55; ) {
      const w = 0.06 + rand() * 0.05, h = 0.36 + rand() * 0.14, lean = rand() < 0.08 ? 0.15 : 0;
      const colour = ['#8a2f2a', '#2f4e7a', '#3f6e3a', '#9a7a3a', '#5a2f5a', '#2a2a2a', '#b05a2a'][Math.floor(rand() * 7)];
      books.push({ at: [x + w / 2, 0.45 + s * 0.6 + h / 2, -1.12], size: [w, h, 0.3], turn: [0, 0, lean], colour });
      bands.push({ at: [x + w / 2, 0.45 + s * 0.6 + h * 0.82, -0.965], size: [w * 0.85, 0.012, 0.004], colour: '#e0bd5a' });
      x += w + 0.004;
    }
  }
  scatter(g, new RoundedBoxGeometry(1, 1, 1, 1, 0.08), felt('#ffffff', { repeat: 1 }), books);
  scatter(g, new THREE.BoxGeometry(1, 1, 1), gloss('#e0bd5a', { metal: 0.8, rough: 0.3 }), bands, false);
  // The window, with daylight in it and velvet curtains.
  add(g, new THREE.PlaneGeometry(1.1, 1.3), new THREE.MeshBasicMaterial({ color: '#d8ecf6' }), [1.4, 1.85, -1.54], false);
  for (const y of [1.85]) add(g, new THREE.BoxGeometry(1.1, 0.04, 0.04), felt('#f4f0e6'), [1.4, y, -1.52], false);
  add(g, new THREE.BoxGeometry(0.04, 1.3, 0.04), felt('#f4f0e6'), [1.4, 1.85, -1.52], false);
  for (const sx of [-1, 1]) add(g, new THREE.CapsuleGeometry(0.12, 1.4, 4, 12), felt('#7a1f2a'), [1.4 + sx * 0.66, 1.8, -1.45]).scale.set(1, 1, 0.5);
  add(g, new THREE.CylinderGeometry(0.02, 0.02, 1.7, 8).rotateZ(Math.PI / 2), gloss('#d6aa45', { metal: 0.8 }), [1.4, 2.6, -1.42]);
  // A fireplace with a clock on the mantel, a glow in the grate.
  const fire = new THREE.Group();
  add(fire, new RoundedBoxGeometry(1.0, 0.95, 0.28, 2, 0.03), felt('#efe6d6', { repeat: 2 }), [0, 0.475, 0]);
  add(fire, new THREE.BoxGeometry(0.55, 0.5, 0.05), felt('#1c1614'), [0, 0.3, 0.13], false);
  add(fire, new THREE.SphereGeometry(0.12, 12, 8), felt('#ff8a30', { glow: 1.2, repeat: 1 }), [0, 0.12, 0.12], false).scale.set(1.4, 0.6, 0.6);
  add(fire, new RoundedBoxGeometry(1.15, 0.06, 0.36, 2, 0.02), felt('#d8ccb8'), [0, 0.98, 0.02]);
  add(fire, new RoundedBoxGeometry(0.2, 0.24, 0.1, 2, 0.03), gloss('#5a3622', { rough: 0.3 }), [0.25, 1.13, 0]);
  add(fire, new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: '#f6f0e2' }), [0.25, 1.14, 0.052], false);
  fire.position.set(2.5, 0, -1.4);
  g.add(fire);
  // The desk: mahogany, a green leather top, brass lamp with a green glass shade, inkwell and pen, papers, an envelope.
  const wood = gloss('#6a3420', { rough: 0.32, coat: 0.6 });
  add(g, new RoundedBoxGeometry(1.7, 0.08, 0.85, 2, 0.02), wood, [0.2, 0.78, -0.3]);
  add(g, new THREE.BoxGeometry(1.5, 0.006, 0.66), felt('#2f5e3e', { repeat: 2 }), [0.2, 0.823, -0.3], false);
  for (const sx of [-1, 1]) add(g, new RoundedBoxGeometry(0.45, 0.72, 0.78, 2, 0.02), wood, [0.2 + sx * 0.6, 0.38, -0.3]);
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
    add(g, new THREE.BoxGeometry(0.38, 0.18, 0.02), gloss('#7a3e26', { rough: 0.35 }), [0.2 + sx * 0.6, 0.6 - k * 0.22, 0.095], false);
    add(g, new THREE.SphereGeometry(0.015, 8, 6), gloss('#d6aa45', { metal: 0.9 }), [0.2 + sx * 0.6, 0.6 - k * 0.22, 0.11], false);
  }
  const lamp = new THREE.Group();
  add(lamp, new THREE.CylinderGeometry(0.07, 0.08, 0.025, 20), gloss('#d6aa45', { metal: 0.9, rough: 0.25 }), [0, 0.0125, 0]);
  add(lamp, new THREE.CylinderGeometry(0.012, 0.012, 0.36, 10), gloss('#d6aa45', { metal: 0.9, rough: 0.25 }), [0, 0.19, 0]);
  const shade = add(lamp, new THREE.CylinderGeometry(0.06, 0.15, 0.1, 24, 1, true, 0, Math.PI), new THREE.MeshPhysicalMaterial({ color: '#2f8a4e', emissive: '#4fbf6a', emissiveIntensity: 0.45, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }), [0, 0.38, 0]);
  shade.rotation.y = Math.PI;
  lamp.position.set(0.8, 0.826, -0.55);
  g.add(lamp);
  add(g, new THREE.CylinderGeometry(0.035, 0.04, 0.05, 16), gloss('#1d2a3a', { rough: 0.05 }), [-0.35, 0.85, -0.5]);
  const quill = add(g, new THREE.CapsuleGeometry(0.008, 0.18, 4, 8), felt('#f4f0e6', { repeat: 1 }), [-0.33, 0.95, -0.48], false);
  quill.rotation.z = -0.4;
  for (let k = 0; k < 3; k++) { const sheet = add(g, new THREE.BoxGeometry(0.21, 0.004, 0.29), felt('#f8f4ea', { repeat: 1 }), [-0.05 + k * 0.03, 0.828 + k * 0.004, -0.4 + k * 0.02], false); sheet.rotation.y = k * 0.15 - 0.1; }
  const env = add(g, new THREE.BoxGeometry(0.24, 0.006, 0.15), felt('#e8d9b4', { repeat: 1 }), [0.45, 0.83, -0.15], false);
  env.rotation.y = 0.3;
  // A red leather wing chair beside the fire.
  const chair = new THREE.Group();
  const leather = gloss('#8a2a24', { rough: 0.45, coat: 0.5 });
  add(chair, new RoundedBoxGeometry(0.7, 0.3, 0.7, 3, 0.08), leather, [0, 0.35, 0]);
  add(chair, new RoundedBoxGeometry(0.7, 0.75, 0.16, 3, 0.07), leather, [0, 0.8, -0.3]);
  for (const sx of [-1, 1]) add(chair, new RoundedBoxGeometry(0.14, 0.32, 0.66, 3, 0.06), leather, [sx * 0.33, 0.58, 0]);
  chair.position.set(2.0, 0, -0.5);
  chair.rotation.y = -0.6;
  g.add(chair);
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

/** A kitchen in 1983: patterned paper, a dresser of plates, a net-curtained window, a round table with a checked cloth and tea. */
export function buildKitchen() {
  const g = new THREE.Group(), rand = rng(1983);
  const paper = pattern(256, 256, (c, w, h) => {
    c.fillStyle = '#f0dfb4'; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) {
      const x = k * 64 + (j % 2) * 32 + 16, y = j * 64 + 32;
      c.fillStyle = '#d9822b'; c.beginPath(); c.arc(x, y, 18, 0, TAU); c.fill();
      c.fillStyle = '#a0521c'; c.beginPath(); c.arc(x, y, 8, 0, TAU); c.fill();
      c.fillStyle = '#8a9a3a'; c.beginPath(); c.ellipse(x + 20, y + 16, 10, 5, 0.6, 0, TAU); c.fill();
    }
  }, [5, 3]);
  add(g, new THREE.BoxGeometry(6, 3.2, 0.1), felt('#ffffff', { map: paper, repeat: 4 }), [0, 1.6, -1.2], false);
  const tiles = pattern(128, 128, (c, w, h) => { for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) { c.fillStyle = (k + j) % 2 ? '#c84a2c' : '#e8dcc4'; c.fillRect(k * 32, j * 32, 32, 32); } }, [8, 6]);
  add(g, new THREE.BoxGeometry(6, 0.05, 4), new THREE.MeshPhysicalMaterial({ map: tiles, roughness: 0.4, clearcoat: 0.6 }), [0, -0.025, 0.4], false);
  // The window with net curtains and a plant on the sill.
  add(g, new THREE.PlaneGeometry(1.0, 0.9), new THREE.MeshBasicMaterial({ color: '#dcefd8' }), [1.3, 1.65, -1.14], false);
  add(g, new THREE.PlaneGeometry(1.0, 0.5), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, roughness: 1 }), [1.3, 1.45, -1.12], false);
  for (const sx of [-1, 1]) add(g, new RoundedBoxGeometry(0.06, 1.0, 0.06, 2, 0.02), felt('#f6f2ea'), [1.3 + sx * 0.52, 1.65, -1.12]);
  add(g, new RoundedBoxGeometry(1.15, 0.06, 0.18, 2, 0.02), felt('#f6f2ea'), [1.3, 1.18, -1.08]);
  add(g, new THREE.CylinderGeometry(0.06, 0.045, 0.1, 14), felt('#c4623c'), [1.55, 1.26, -1.06]);
  for (let k = 0; k < 5; k++) add(g, new THREE.SphereGeometry(0.05, 10, 8), felt('#4f9140', { repeat: 1 }), [1.55 + (rand() - 0.5) * 0.1, 1.36 + rand() * 0.08, -1.06 + (rand() - 0.5) * 0.08], false);
  // The dresser: a cupboard below, shelves of blue-and-white plates above.
  const dresser = new THREE.Group();
  const pine = felt('#b07a42', { repeat: 2 });
  add(dresser, new RoundedBoxGeometry(1.3, 0.85, 0.5, 2, 0.02), pine, [0, 0.425, 0]);
  add(dresser, new RoundedBoxGeometry(1.3, 1.1, 0.1, 2, 0.02), pine, [0, 1.4, -0.2]);
  for (let s = 0; s < 2; s++) {
    add(dresser, new THREE.BoxGeometry(1.24, 0.03, 0.2), pine, [0, 1.15 + s * 0.42, -0.1]);
    for (let k = 0; k < 4; k++) {
      const plate = add(dresser, new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24).rotateX(Math.PI / 2 - 0.2), gloss('#f6f4ee', { rough: 0.15 }), [-0.45 + k * 0.3, 1.29 + s * 0.42, -0.12]);
      add(plate, new THREE.TorusGeometry(0.09, 0.012, 6, 24), gloss('#2f5aa0', { rough: 0.15 }), [0, 0, 0], false).rotation.x = -0.2;
    }
  }
  dresser.position.set(-1.6, 0, -0.9);
  g.add(dresser);
  // The table: a red-checked cloth, a teapot in a knitted cosy, cups and saucers, a plate of biscuits.
  const check = pattern(128, 128, (c, w, h) => {
    c.fillStyle = '#fbf6ec'; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(200,50,50,.55)'; for (let k = 0; k < 8; k += 2) { c.fillRect(k * 16, 0, 16, h); c.fillRect(0, k * 16, w, 16); }
  }, [4, 4]);
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 0.7, 14), felt('#8a5a32'), [0, 0.35, 0.2]);
  add(g, turned([[0.0, 0.7], [0.82, 0.7], [0.83, 0.74], [0.0, 0.76]], null, 48), felt('#ffffff', { map: check, repeat: 3 }), [0, 0, 0.2]);
  const china = gloss('#f7f4ec', { rough: 0.12 });
  const cups = [0.42, -0.42].map((x) => {
    const c = new THREE.Group();
    add(c, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24), china, [0, 0.0, 0]);
    add(c, turned([[0.0, 0.006], [0.035, 0.006], [0.055, 0.03], [0.06, 0.075], [0.055, 0.075], [0.05, 0.035], [0.0, 0.03]], null, 24), china);
    add(c, new THREE.CylinderGeometry(0.05, 0.05, 0.004, 20), gloss('#9a5a2a', { rough: 0.05 }), [0, 0.062, 0], false);
    add(c, new THREE.TorusGeometry(0.022, 0.006, 6, 14), china, [0.065, 0.045, 0], false);
    c.position.set(x, 0.76, 0.55);
    g.add(c);
    return c;
  });
  const pot = new THREE.Group();
  const cosy = add(pot, new THREE.SphereGeometry(0.16, 24, 16, 0, TAU, 0, Math.PI * 0.62), felt('#e0a03a', { repeat: 2 }), [0, 0.02, 0]);
  cosy.scale.set(1, 1.05, 0.9);
  for (let k = 0; k < 3; k++) add(pot, new THREE.TorusGeometry(0.15 - k * 0.03, 0.012, 6, 28), felt(k % 2 ? '#c0392b' : '#3f7a5a', { repeat: 1 }), [0, 0.05 + k * 0.05, 0], false).rotation.x = Math.PI / 2;
  add(pot, new THREE.SphereGeometry(0.04, 12, 10), felt('#c0392b', { repeat: 1 }), [0, 0.19, 0]);
  add(pot, new THREE.CylinderGeometry(0.012, 0.022, 0.12, 10), china, [0.17, 0.04, 0], false).rotation.z = -1.0;
  pot.position.set(0.62, 0.76, -0.25);
  g.add(pot);
  add(g, new THREE.CylinderGeometry(0.15, 0.13, 0.015, 24), china, [-0.66, 0.765, -0.2]);
  for (let k = 0; k < 6; k++) add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.012, 16), felt(k % 2 ? '#c98a4a' : '#8a5428', { repeat: 1 }), [-0.66 + Math.cos(k) * 0.07, 0.78 + (k > 3 ? 0.012 : 0), -0.2 + Math.sin(k) * 0.07], false);
  // A framed photo on the wall, a clock.
  add(g, new RoundedBoxGeometry(0.42, 0.34, 0.04, 2, 0.01), gloss('#6a3a22', { rough: 0.3 }), [-0.2, 1.9, -1.13]);
  add(g, new THREE.PlaneGeometry(0.32, 0.24), new THREE.MeshStandardMaterial({ color: '#c9b08a' }), [-0.2, 1.9, -1.105], false);
  add(g, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 32).rotateX(Math.PI / 2), felt('#f6f2ea'), [0.45, 2.15, -1.13]);
  for (const a of [0.4, 2.0]) { const hand = add(g, new THREE.BoxGeometry(0.012, 0.1, 0.006), felt('#1c1614'), [0.45 + Math.sin(a) * 0.04, 2.15 + Math.cos(a) * 0.04, -1.1], false); hand.rotation.z = -a; }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return Object.assign(g, { cups });
}

/** A gallery in a museum: a deep green wall, a gilt frame for the last photograph, a brass plaque, rope posts. */
export function buildMuseum() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(8, 4, 0.1), felt('#1f4a44', { repeat: 6 }), [0, 2, -0.6], false);
  add(g, new THREE.BoxGeometry(8, 0.25, 0.14), felt('#e8e0cc'), [0, 0.12, -0.55], false);
  const boards = pattern(256, 256, (c, w, h) => { for (let k = 0; k < 8; k++) { c.fillStyle = ['#a77a4a', '#9a6e40', '#b0844f'][k % 3]; c.fillRect(0, k * 32, w, 31); } }, [4, 3]);
  add(g, new THREE.BoxGeometry(8, 0.05, 4), new THREE.MeshPhysicalMaterial({ map: boards, roughness: 0.35, clearcoat: 0.6 }), [0, -0.025, 1.2], false);
  // The frame round the last photograph (the photograph itself is the scene's), and frames either side.
  const gilt = gloss('#c9a04a', { metal: 0.85, rough: 0.3 });
  const frame = (x, y, w, h) => {
    for (const sy of [-1, 1]) add(g, new RoundedBoxGeometry(w + 0.16, 0.08, 0.08, 2, 0.02), gilt, [x, y + sy * (h / 2 + 0.04), -0.5]);
    for (const sx of [-1, 1]) add(g, new RoundedBoxGeometry(0.08, h + 0.16, 0.08, 2, 0.02), gilt, [x + sx * (w / 2 + 0.04), y, -0.5]);
  };
  frame(0, 1.9, 1.28, 0.98);
  for (const sx of [-1, 1]) {
    frame(sx * 2.3, 1.95, 0.8, 1.0);
    add(g, new THREE.PlaneGeometry(0.8, 1.0), new THREE.MeshStandardMaterial({ color: sx > 0 ? '#b49a74' : '#9a8a6a' }), [sx * 2.3, 1.95, -0.54], false);
  }
  add(g, new RoundedBoxGeometry(0.5, 0.12, 0.02, 2, 0.008), gloss('#d6aa45', { metal: 0.9, rough: 0.25 }), [0, 1.22, -0.54]);
  // Rope posts in front.
  for (const sx of [-1, 0, 1]) {
    add(g, new THREE.CylinderGeometry(0.03, 0.04, 0.9, 14), gloss('#d6aa45', { metal: 0.9, rough: 0.25 }), [sx * 1.2, 0.45, 0.5]);
    add(g, new THREE.SphereGeometry(0.05, 14, 10), gloss('#d6aa45', { metal: 0.9, rough: 0.25 }), [sx * 1.2, 0.92, 0.5]);
    add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.03, 20), gloss('#d6aa45', { metal: 0.9, rough: 0.25 }), [sx * 1.2, 0.015, 0.5]);
  }
  for (const sx of [-1, 1]) {
    const rope = new THREE.CatmullRomCurve3([new THREE.Vector3(sx * 1.2, 0.88, 0.5), new THREE.Vector3(sx * 0.6, 0.7, 0.5), new THREE.Vector3(0, 0.88, 0.5)]);
    add(g, new THREE.TubeGeometry(rope, 20, 0.022, 8), felt('#9a1f2a'), [0, 0, 0]);
  }
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}
