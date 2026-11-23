/*
 * The Pig War as a wooden toy diorama on a study table: San Juan Island in
 * green felt, sat in a tray of glossy blue resin sea, with painted peg-doll
 * soldiers, lathe-turned fir trees, toy galleons with cloth sails and a pink
 * pull-along pig. Painted wood shows its grain through the paint and wears a
 * thin varnish; felt is matt and fuzzy; the sea is glassy.
 *
 * The island sits at the middle of the tray, its top at y = TOP. North is -z.
 * The farm and its potato patch are on the south-west, the American camp on
 * the south-east, the British camp on the north-west shore, and the British
 * ships lie off the west coast.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

export const TOP = 0.32;
const TAU = Math.PI * 2;

/* ------------------------------------------------------------ materials --- */

const cache = new Map();
const once = (key, make) => (cache.has(key) ? cache.get(key) : (cache.set(key, make()), cache.get(key)));

/** Wood's grain as a normal map: long wavy fibres with the odd knot, shared by everything wooden. */
const grainRelief = () => once('grain-relief', () => {
  const size = 256, h = new Float32Array(size * size), rand = rng(5);
  const knots = Array.from({ length: 3 }, () => [rand() * size, rand() * size, 6 + rand() * 10]);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let bend = Math.sin(y / 23) * 6 + Math.sin(y / 7.3) * 1.5;
    for (const [kx, ky, r] of knots) { const d = Math.hypot(x - kx, y - ky); bend += (r * r * 3) / (d * d + r * r) * Math.sign(x - kx); }
    h[y * size + x] = Math.sin((x + bend) * 0.9) * 0.5 + Math.sin((x + bend) * 0.23) * 0.8;
  }
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * 0.35, ny = (at(x, y - 1) - at(x, y + 1)) * 0.35, len = Math.hypot(nx, ny, 1), k = (y * size + x) * 4;
    img.data[k] = (nx / len * 0.5 + 0.5) * 255; img.data[k + 1] = (ny / len * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / len * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
});

/** Paint over wood: the colour, a brush's unevenness, and the grain showing faintly through, under a thin varnish. */
export function paint(colour, { gloss = 0.35, rough = 0.48, metal = 0 } = {}) {
  return once(`paint|${colour}|${gloss}|${rough}|${metal}`, () => {
    const rand = rng(colour.split('').reduce((a, ch) => a * 31 + ch.charCodeAt(0), 3) >>> 0);
    const map = canvasTexture(128, 128, (g, w, h) => {
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
      g.globalAlpha = 0.06;
      for (let k = 0; k < 60; k++) { g.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000'; g.fillRect(rand() * w, 0, 1 + rand() * 2, h); }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    const normalMap = grainRelief();
    return new THREE.MeshPhysicalMaterial({ map, normalMap, normalScale: new THREE.Vector2(0.25, 0.25), roughness: rough, metalness: metal, clearcoat: gloss, clearcoatRoughness: 0.35 });
  });
}

/** Bare wood, oiled: light beech for the turned parts, walnut for the table. */
export function wood(kind = 'beech') {
  return once(`wood|${kind}`, () => {
    const [light, dark] = kind === 'walnut' ? ['#7a4b2c', '#4e2c18'] : ['#e2bd8a', '#c2915a'];
    const rand = rng(kind.length * 7);
    const map = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = light;
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 1) {
        const v = Math.sin(x * 0.21 + Math.sin(x * 0.05) * 3) * 0.5 + 0.5;
        g.globalAlpha = 0.12 + v * 0.25;
        g.fillStyle = dark;
        g.fillRect(x + Math.sin(x) * 0.5, 0, 1, h);
      }
      g.globalAlpha = 0.08;
      for (let k = 0; k < 40; k++) { g.fillStyle = rand() > 0.5 ? '#ffffff' : dark; g.fillRect(rand() * w, rand() * h, 1, 20 + rand() * 60); }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    if (kind === 'walnut') map.repeat.set(6, 6);
    return new THREE.MeshPhysicalMaterial({ map, normalMap: grainRelief(), normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.55, clearcoat: kind === 'walnut' ? 0.5 : 0.2, clearcoatRoughness: 0.3 });
  });
}

/** Felt: matt, fuzzy, with a sheen where the light grazes it. */
export function felt(colour) {
  return once(`felt|${colour}`, () => {
    const rand = rng(11);
    const map = canvasTexture(256, 256, (g, w, h) => {
      g.fillStyle = colour;
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 9000; k++) {
        g.globalAlpha = 0.05 + rand() * 0.07;
        g.fillStyle = rand() > 0.5 ? '#ffffff' : '#000000';
        const x = rand() * w, y = rand() * h, a = rand() * TAU, l = 2 + rand() * 4;
        g.fillRect(x, y, Math.cos(a) * l + 0.6, Math.sin(a) * l + 0.6);
      }
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 4);
    return new THREE.MeshPhysicalMaterial({ map, roughness: 1, sheen: 1, sheenRoughness: 0.6, sheenColor: new THREE.Color(colour).lerp(new THREE.Color('#ffffff'), 0.4) });
  });
}

/** A flag's cloth, painted: 'us' (1859, thirty-odd stars), 'uk' (the Union Flag), or any colour. */
export function flagTexture(kind) {
  return once(`flag|${kind}`, () => canvasTexture(300, 180, (g, w, h) => {
    if (kind === 'us') {
      for (let k = 0; k < 13; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, (k * h) / 13, w, h / 13 + 1); }
      g.fillStyle = '#3c3b6e';
      g.fillRect(0, 0, w * 0.42, (h * 7) / 13);
      g.fillStyle = '#ffffff';
      for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) { g.beginPath(); g.arc(10 + c * 20 + (r % 2) * 10, 10 + r * 18, 3.2, 0, TAU); g.fill(); }
    } else if (kind === 'uk') {
      g.fillStyle = '#012169';
      g.fillRect(0, 0, w, h);
      g.lineCap = 'butt';
      const cross = (width, colour) => { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, h); g.moveTo(w, 0); g.lineTo(0, h); g.stroke(); };
      cross(36, '#ffffff');
      cross(12, '#c8102e');
      g.fillStyle = '#ffffff';
      g.fillRect(w / 2 - 30, 0, 60, h);
      g.fillRect(0, h / 2 - 30, w, 60);
      g.fillStyle = '#c8102e';
      g.fillRect(w / 2 - 18, 0, 36, h);
      g.fillRect(0, h / 2 - 18, w, 36);
    } else {
      g.fillStyle = kind;
      g.fillRect(0, 0, w, h);
    }
  }));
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

/** A flag on a pole: the cloth waves (call `wave(t)`), `raise(p)` runs it up the pole from 0 to 1. */
export function flagpole(kind, height = 0.9, size = 0.24) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.01, 0.012, height, 10), paint('#f2efe6'), [0, height / 2, 0]);
  add(g, new THREE.SphereGeometry(0.02, 12, 8), paint('#d8b04a', { metal: 0.6, rough: 0.3 }), [0, height + 0.01, 0]);
  const cloth = new THREE.PlaneGeometry(size, size * 0.6, 12, 4);
  cloth.translate(size / 2, 0, 0);
  const base = cloth.attributes.position.array.slice();
  const flag = add(g, cloth, new THREE.MeshStandardMaterial({ map: flagTexture(kind), roughness: 0.9, side: THREE.DoubleSide }), [0.012, height - size * 0.3, 0]);
  return Object.assign(g, {
    flag,
    wave(t) {
      const p = cloth.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3]; p.setZ(i, Math.sin(x * 22 - t * 6) * 0.025 * (x / size)); }
      p.needsUpdate = true;
      cloth.computeVertexNormals();
    },
    raise(p) { flag.position.y = 0.05 + (height - size * 0.3 - 0.05) * p; },
  });
}

/**
 * A peg doll: turned wood with painted clothes and a bead head. `coat`, `legs` and `hat` (kepi, shako, bicorne,
 * pickel, ranger, straw, cap or none) say who it is. Its arms swing from the shoulders: `arms(l, r)` in radians.
 * `face(c)` repaints its cheeks, for losing its temper.
 */
export function pegDoll({ coat = '#2e4f9a', legs = '#22314f', hat = 'none', hatColour = null, belts = null, skin = '#f0c9a0', scale = 1, moustache = false, detail = true } = {}) {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  add(body, new THREE.CylinderGeometry(0.055, 0.07, 0.15, 20), paint(legs), [0, 0.075, 0]);
  add(body, new THREE.CylinderGeometry(0.06, 0.06, 0.13, 20), paint(coat), [0, 0.2, 0]);
  add(body, new THREE.SphereGeometry(0.062, 20, 14, 0, TAU, 0, Math.PI / 2), paint(coat), [0, 0.265, 0]);
  if (belts) {
    const belt = new THREE.TorusGeometry(0.0625, 0.008, 6, 24);
    for (const r of [0.6, -0.6]) { const b = add(body, belt, paint(belts), [0, 0.2, 0], false); b.rotation.set(Math.PI / 2 + r, 0, 0); b.scale.set(1, 1, 1); }
  }
  if (detail) for (const y of [0.235, 0.19, 0.145]) add(body, new THREE.SphereGeometry(0.008, 8, 6), paint('#e8c75a', { metal: 0.5, rough: 0.3 }), [0, y, 0.059], false);
  const skinPaint = new THREE.MeshPhysicalMaterial({ color: skin, roughness: 0.45, clearcoat: 0.3, normalMap: grainRelief(), normalScale: new THREE.Vector2(0.15, 0.15) });
  const head = add(body, new THREE.SphereGeometry(0.058, 24, 18), skinPaint, [0, 0.335, 0]);
  const eye = new THREE.SphereGeometry(0.009, 10, 8), ink = paint('#1a1414', { gloss: 0.8, rough: 0.2 });
  for (const sx of [-1, 1]) add(head, eye, ink, [sx * 0.021, 0.008, 0.054], false);
  const smile = add(head, new THREE.TorusGeometry(0.014, 0.003, 6, 12, Math.PI), ink, [0, -0.016, 0.055], false);
  smile.rotation.z = Math.PI;
  const cheeks = new THREE.MeshBasicMaterial({ color: '#ff7b7b', transparent: true, opacity: 0.45 });
  if (detail) for (const sx of [-1, 1]) { const c = add(head, new THREE.CircleGeometry(0.011, 12), cheeks, [sx * 0.035, -0.008, 0.047], false); c.lookAt(sx * 0.2, -0.03, 0.4); }
  if (moustache) for (const sx of [-1, 1]) { const m = add(head, new THREE.TorusGeometry(0.018, 0.006, 6, 12, Math.PI * 0.8), paint('#f4f1ea'), [sx * 0.016, -0.006, 0.056], false); m.rotation.set(0, 0, sx > 0 ? Math.PI * 1.1 : -0.1 * Math.PI); }
  const hc = hatColour ?? coat;
  if (hat === 'kepi') {
    const k = add(body, new THREE.CylinderGeometry(0.045, 0.058, 0.07, 20), paint(hc), [0, 0.405, -0.008]);
    k.rotation.x = -0.25;
    add(body, new THREE.CylinderGeometry(0.035, 0.035, 0.006, 16, 1, false, -Math.PI / 2, Math.PI), paint('#151515', { gloss: 0.8 }), [0, 0.376, 0.04]);
  } else if (hat === 'shako') {
    add(body, new THREE.CylinderGeometry(0.055, 0.05, 0.11, 20), paint(hc), [0, 0.43, 0]);
    add(body, new THREE.SphereGeometry(0.016, 10, 8), paint('#ffffff'), [0, 0.495, 0.03]);
    add(body, new THREE.CylinderGeometry(0.035, 0.035, 0.006, 16, 1, false, -Math.PI / 2, Math.PI), paint('#151515', { gloss: 0.8 }), [0, 0.38, 0.045]);
  } else if (hat === 'bicorne') {
    const b = add(body, new THREE.CylinderGeometry(0.06, 0.06, 0.02, 24, 1, false, 0, Math.PI), paint(hc), [0, 0.39, 0]);
    b.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    b.scale.set(1.4, 1, 1);
    add(body, new THREE.SphereGeometry(0.012, 8, 6), paint('#e8c75a', { metal: 0.5 }), [0, 0.405, 0.012]);
  } else if (hat === 'pickel') {
    add(body, new THREE.SphereGeometry(0.062, 20, 12, 0, TAU, 0, Math.PI / 2), paint(hc, { gloss: 0.9, rough: 0.2 }), [0, 0.36, 0]);
    add(body, new THREE.ConeGeometry(0.012, 0.06, 10), paint('#d8b04a', { metal: 0.7, rough: 0.25 }), [0, 0.45, 0]);
  } else if (hat === 'ranger' || hat === 'straw') {
    add(body, new THREE.CylinderGeometry(0.11, 0.11, 0.008, 28), paint(hc), [0, 0.375, 0]);
    add(body, new THREE.CylinderGeometry(0.04, 0.05, 0.06, 4 + (hat === 'straw' ? 16 : 0)), paint(hc), [0, 0.405, 0]);
    if (hat === 'ranger') add(body, new THREE.TorusGeometry(0.049, 0.006, 6, 20), paint('#5a3b22'), [0, 0.38, 0], false).rotation.x = Math.PI / 2;
  } else if (hat === 'cap') {
    add(body, new THREE.SphereGeometry(0.06, 20, 10, 0, TAU, 0, Math.PI / 2), paint(hc), [0, 0.36, 0]);
    add(body, new THREE.CylinderGeometry(0.04, 0.04, 0.006, 16, 1, false, -Math.PI / 2, Math.PI), paint(hc), [0, 0.362, 0.045]);
  }
  const arm = () => {
    const pivot = new THREE.Group();
    add(pivot, new THREE.CapsuleGeometry(0.017, 0.08, 4, 10), paint(coat), [0, -0.05, 0]);
    add(pivot, new THREE.SphereGeometry(0.019, 10, 8), skinPaint, [0, -0.1, 0], false);
    return pivot;
  };
  const left = arm(), right = arm();
  left.position.set(-0.07, 0.26, 0);
  right.position.set(0.07, 0.26, 0);
  body.add(left, right);
  g.scale.setScalar(scale);
  return Object.assign(g, {
    body, head, left, right, skinPaint,
    arms(l, r) { left.rotation.z = -l; right.rotation.z = r; },
    face(red) { skinPaint.color.set(skin).lerp(new THREE.Color('#e5322b'), red); },
  });
}

/** The pig: a pink pull-along toy on four turned legs, with a curly tail. `angel(p)` gives it wings and a halo. */
export function buildPig() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const pink = paint('#f4a3b4', { gloss: 0.6 }), deep = paint('#e07d93', { gloss: 0.6 }), ink = paint('#1a1414', { gloss: 0.8, rough: 0.2 });
  const trunk = add(body, new THREE.CapsuleGeometry(0.1, 0.16, 6, 20), pink, [0, 0.16, 0]);
  trunk.rotation.x = Math.PI / 2;
  const head = add(body, new THREE.SphereGeometry(0.09, 24, 18), pink, [0, 0.2, 0.15]);
  add(head, new THREE.CylinderGeometry(0.04, 0.045, 0.035, 20).rotateX(Math.PI / 2), deep, [0, -0.015, 0.085]);
  for (const sx of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.007, 8, 6), ink, [sx * 0.014, -0.015, 0.104], false);
    add(head, new THREE.SphereGeometry(0.01, 10, 8), ink, [sx * 0.035, 0.03, 0.074], false);
    const ear = add(head, new THREE.ConeGeometry(0.03, 0.06, 12), deep, [sx * 0.055, 0.075, 0]);
    ear.rotation.set(0.3, 0, -sx * 0.5);
  }
  for (const [x, z] of [[-0.055, 0.09], [0.055, 0.09], [-0.055, -0.09], [0.055, -0.09]]) add(body, new THREE.CylinderGeometry(0.02, 0.018, 0.09, 12), deep, [x, 0.045, z]);
  const tail = add(body, new THREE.TorusGeometry(0.025, 0.007, 8, 20, Math.PI * 1.6), deep, [0, 0.2, -0.19]);
  tail.rotation.y = Math.PI / 2;
  const angel = new THREE.Group();
  const halo = add(angel, new THREE.TorusGeometry(0.06, 0.009, 10, 32), new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffcc33', emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.4 }), [0, 0.36, 0.13]);
  halo.rotation.x = Math.PI / 2;
  const wings = [-1, 1].map((sx) => {
    const w = add(angel, new THREE.SphereGeometry(0.1, 18, 12), paint('#ffffff', { gloss: 0.5 }), [sx * 0.11, 0.25, -0.02]);
    w.scale.set(0.25, 0.7, 1);
    return w;
  });
  angel.visible = false;
  body.add(angel);
  return Object.assign(g, {
    body,
    trot(t, speed = 1) { body.position.y = Math.abs(Math.sin(t * 9 * speed)) * 0.02; body.rotation.z = Math.sin(t * 9 * speed) * 0.05; tail.rotation.x = Math.sin(t * 12) * 0.4; },
    rootle(t) { head.rotation.x = 0.35 + Math.sin(t * 10) * 0.15; tail.rotation.x = Math.sin(t * 14) * 0.5; },
    angelic(on, t = 0) { angel.visible = on; head.rotation.x = 0; wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * (0.3 + Math.sin(t * 14) * 0.45); }); },
  });
}

/** A toy cannon: a black iron barrel on a wooden carriage with spoked wheels. */
export function buildCannon() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(0.1, 0.06, 0.2, 2, 0.01), paint('#6b4226'), [0, 0.07, 0]);
  const barrel = add(g, new THREE.CylinderGeometry(0.026, 0.034, 0.26, 18).rotateX(Math.PI / 2), paint('#1d1d22', { gloss: 0.7, rough: 0.25, metal: 0.6 }), [0, 0.12, 0.05]);
  barrel.rotation.x = -0.18;
  for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.055, 0.055, 0.02, 20).rotateZ(Math.PI / 2), paint('#8a5a34'), [sx * 0.065, 0.055, -0.02]);
  return g;
}

/** A toy galleon: black hull with a cream gun deck, three masts of billowing sails, a Union Flag at the stern. */
export function buildShip() {
  const g = new THREE.Group();
  const profile = new THREE.Shape();
  profile.moveTo(-0.75, 0.22); profile.lineTo(0.62, 0.22); profile.quadraticCurveTo(0.82, 0.24, 0.9, 0.3);
  profile.quadraticCurveTo(0.72, 0.02, 0.45, -0.02); profile.lineTo(-0.6, -0.02); profile.quadraticCurveTo(-0.78, 0.05, -0.8, 0.3); profile.lineTo(-0.75, 0.22);
  const hullGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 });
  hullGeo.translate(0, 0, -0.17);
  add(g, hullGeo, paint('#22201f', { gloss: 0.5 }));
  add(g, new THREE.BoxGeometry(1.3, 0.05, 0.42), paint('#e9dcc0'), [-0.03, 0.15, 0]);
  for (let k = 0; k < 7; k++) for (const sz of [-1, 1]) add(g, new THREE.BoxGeometry(0.05, 0.03, 0.01), paint('#151515'), [-0.55 + k * 0.17, 0.15, sz * 0.212], false);
  add(g, new THREE.BoxGeometry(1.45, 0.02, 0.36), wood('beech'), [-0.02, 0.255, 0]);
  const cloth = new THREE.MeshStandardMaterial({ color: '#f6efe0', roughness: 0.95, side: THREE.DoubleSide });
  const sails = [];
  for (const [x, h] of [[-0.45, 0.9], [0.05, 1.1], [0.5, 0.85]]) {
    add(g, new THREE.CylinderGeometry(0.014, 0.018, h, 10), wood('beech'), [x, 0.25 + h / 2, 0]);
    for (const [y, w] of [[0.38, 0.42], [0.72, 0.34]].map(([f, w]) => [0.25 + h * f, w * (h / 1)])) {
      const sg = new THREE.PlaneGeometry(0.36, w * 0.7, 8, 6);
      const p = sg.attributes.position;
      for (let i = 0; i < p.count; i++) { const sx = p.getX(i) / 0.18, sy = p.getY(i) / (w * 0.35); p.setZ(i, (1 - sx * sx) * (1 - sy * sy * 0.5) * 0.07); }
      sg.computeVertexNormals();
      const s = add(g, sg, cloth, [x, y, 0], true);
      s.rotation.y = Math.PI / 2;
      sails.push(s);
    }
  }
  const ensign = flagpole('uk', 0.42, 0.2);
  ensign.position.set(-0.78, 0.25, 0);
  ensign.rotation.y = Math.PI;
  g.add(ensign);
  return Object.assign(g, { ensign, sails });
}

/** A fir tree as a toymaker turns it: three stacked cones on a short trunk, painted, on a little round base. */
function fir(size, colour) {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.025, 0.03, 0.12, 10), wood('beech'), [0, 0.06, 0]);
  [[0.16, 0.22, 0.17], [0.13, 0.2, 0.3], [0.09, 0.17, 0.42]].forEach(([r, h, y]) => add(g, new THREE.ConeGeometry(r, h, 18), paint(colour, { gloss: 0.4 }), [0, y, 0]));
  g.scale.setScalar(size);
  return g;
}

/** A log cabin: stained walls, a shingle roof, a chimney and a red door. */
function cabin() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(0.62, 0.36, 0.46, 2, 0.02), paint('#8d5a35'), [0, 0.18, 0]);
  for (let y = 0.04; y < 0.36; y += 0.06) for (const sz of [-1, 1]) add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.64, 8).rotateZ(Math.PI / 2), paint('#6f4426'), [0, y, sz * 0.232], false);
  const roof = new THREE.CylinderGeometry(0.34, 0.34, 0.7, 3, 1);
  const r = add(g, roof, paint('#5b3a2a', { gloss: 0.2 }), [0, 0.42, 0]);
  r.rotation.set(0, 0, Math.PI / 2);
  r.scale.set(0.55, 1, 0.9);
  add(g, new THREE.BoxGeometry(0.08, 0.2, 0.08), paint('#9a8f86'), [0.18, 0.55, -0.08]);
  add(g, new THREE.BoxGeometry(0.1, 0.18, 0.01), paint('#b8312f'), [0, 0.09, 0.236]);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.09, 0.08, 0.01), paint('#f3d58a', { gloss: 0.8 }), [sx * 0.19, 0.2, 0.236], false);
  return g;
}

/** The Royal Marines' blockhouse at English Camp: whitewashed boards, a grey shingled roof. */
function blockhouse() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(0.42, 0.34, 0.42, 2, 0.015), paint('#f2eee4'), [0, 0.17, 0]);
  add(g, new RoundedBoxGeometry(0.52, 0.18, 0.52, 2, 0.015), paint('#f2eee4'), [0, 0.43, 0]);
  const roof = add(g, new THREE.ConeGeometry(0.42, 0.2, 4), paint('#6f7173'), [0, 0.62, 0]);
  roof.rotation.y = Math.PI / 4;
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.05, 0.03, 0.01), paint('#2a2a2a'), [sx * 0.12, 0.44, 0.262], false);
  add(g, new THREE.BoxGeometry(0.09, 0.16, 0.01), paint('#3d5a7a'), [0, 0.08, 0.212]);
  return g;
}

/** A blob of a shape, for the island and its beach: a circle pushed in and out. */
function blob(r, wobble, seed, n = 64) {
  const rand = rng(seed), bumps = Array.from({ length: 5 }, () => [rand() * TAU, 1 + Math.floor(rand() * 4), rand() * wobble]);
  const s = new THREE.Shape();
  for (let k = 0; k <= n; k++) {
    const a = (k / n) * TAU;
    const rr = r * (1 + bumps.reduce((sum, [ph, f, amp]) => sum + Math.sin(a * f + ph) * amp, 0));
    k ? s.lineTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr * 1.25, Math.sin(a) * rr);
  }
  return s;
}

/* ----------------------------------------------------------------- world --- */

export const FARM = new THREE.Vector3(-1.7, TOP, 0.9);
export const PATCH = new THREE.Vector3(-1.05, TOP, 1.25);
export const US_CAMP = new THREE.Vector3(1.55, TOP, 1.1);
export const UK_CAMP = new THREE.Vector3(-1.9, TOP, -1.35);
export const FIELD = new THREE.Vector3(0.3, TOP, -0.3);
/** Where the farmer and the owner argue, in front of the patch's fence. */
export const HAGGLE = new THREE.Vector3(-1.05, TOP, 1.87);

/**
 * The study and the diorama: a walnut table, the tray of sea, the island and everything fixed on it. Returns the
 * world, the sea (whose ripples move with `sea.flow(t)`), the British flagpole and the potato patch's potatoes.
 */
export function buildDiorama() {
  const world = new THREE.Group();
  // The table, and the room behind it: a wall of books and a tall window of evening light, far off and soft.
  add(world, new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), wood('walnut'), [0, -0.02, 0], false);
  const wall = new THREE.Group();
  add(wall, new THREE.PlaneGeometry(60, 20), new THREE.MeshStandardMaterial({ color: '#c9b79c', roughness: 0.9 }), [0, 9, 0], false);
  const rand = rng(17), spines = ['#7a2e2a', '#2f4f3a', '#20365a', '#a67c32', '#5b3b5e', '#d7c9a7', '#3f2a1c'];
  for (let shelf = 0; shelf < 4; shelf++) {
    add(wall, new THREE.BoxGeometry(14, 0.12, 0.8), wood('walnut'), [3, 1 + shelf * 1.6, 0.4], false);
    for (let x = -3.8; x < 9.8;) {
      const w = 0.12 + rand() * 0.14, h = 0.9 + rand() * 0.45;
      add(wall, new THREE.BoxGeometry(w, h, 0.6), paint(spines[Math.floor(rand() * spines.length)], { gloss: 0.15, rough: 0.7 }), [x, 1.06 + shelf * 1.6 + h / 2, 0.35], false);
      x += w + 0.01;
    }
  }
  const glow = add(wall, new THREE.PlaneGeometry(4.5, 7), new THREE.MeshBasicMaterial({ color: '#ffd9a8' }), [-8, 4.6, 0.02], false);
  glow.material.color.multiplyScalar(1.6);
  wall.position.set(0, -0.02, -15);
  world.add(wall);

  // The tray: a walnut frame around a sheet of glossy blue resin with ripples in it.
  const ripples = canvasTexture(256, 256, (g, w, h) => {
    const r2 = rng(9);
    g.fillStyle = '#8080ff';
    g.fillRect(0, 0, w, h);
    for (let k = 0; k < 220; k++) { g.strokeStyle = `rgba(${r2() > 0.5 ? 150 : 110},${r2() > 0.5 ? 150 : 110},255,0.5)`; g.lineWidth = 2 + r2() * 4; g.beginPath(); g.arc(r2() * w, r2() * h, 8 + r2() * 30, r2() * TAU, r2() * TAU + 1.4); g.stroke(); }
  });
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.repeat.set(5, 5);
  const seaMat = new THREE.MeshPhysicalMaterial({ color: '#2f78a8', roughness: 0.08, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.05, normalMap: ripples, normalScale: new THREE.Vector2(0.35, 0.35) });
  const sea = add(world, new THREE.PlaneGeometry(16, 11).rotateX(-Math.PI / 2), seaMat, [0, 0.03, 0], false);
  for (const [w, d, x, z] of [[16.6, 0.3, 0, -5.65], [16.6, 0.3, 0, 5.65], [0.3, 11, -8.15, 0], [0.3, 11, 8.15, 0]]) add(world, new RoundedBoxGeometry(w, 0.16, d, 2, 0.04), wood('walnut'), [x, 0.06, z]);
  Object.assign(sea, { flow(t) { ripples.offset.set(t * 0.012, t * 0.008); } });

  // The island: sand-coloured felt a little wider than the green on top, and soft felt hills to the north.
  const beach = add(world, new THREE.ExtrudeGeometry(blob(2.5, 0.07, 4), { depth: 0.18, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.08, bevelSegments: 4 }).rotateX(-Math.PI / 2), felt('#e2cc9b'), [0, 0.0, 0]);
  beach.receiveShadow = true;
  const grass = add(world, new THREE.ExtrudeGeometry(blob(2.3, 0.07, 4), { depth: 0.06, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.05, bevelSegments: 4 }).rotateX(-Math.PI / 2), felt('#6f9a4a'), [0, 0.2, 0]);
  grass.receiveShadow = true;
  for (const [x, z, r, h] of [[-0.4, -1.6, 0.9, 0.35], [0.8, -1.4, 0.7, 0.28], [2.0, -0.6, 0.55, 0.2], [-2.6, 0.2, 0.5, 0.16]]) {
    const hill = add(world, new THREE.SphereGeometry(1, 32, 16, 0, TAU, 0, Math.PI / 2), felt('#5d8a3e'), [x, TOP - 0.02, z]);
    hill.scale.set(r, h, r * 0.8);
  }

  // Firs everywhere the camps, the farm and the field are not.
  // Clearings: each place where something happens keeps the trees back far enough for the camera to see it.
  const r3 = rng(23), keepOut = [[FARM, 0.85], [PATCH, 1.0], [US_CAMP, 1.15], [UK_CAMP, 1.25], [FIELD, 1.45], [HAGGLE, 0.7]];
  for (let k = 0; k < 90; k++) {
    const a = r3() * TAU, d = Math.sqrt(r3()) * 2.4, x = Math.cos(a) * d * 1.2, z = Math.sin(a) * d * 0.95;
    if (keepOut.some(([p, r]) => Math.hypot(p.x - x, p.z - z) < r) || Math.hypot(x / 1.25, z) > 2.2) continue;
    const onHill = Math.max(0, 0.3 - Math.hypot(x + 0.4, z + 1.6) * 0.3);
    const tree = fir(0.7 + r3() * 0.6, ['#2f5a33', '#3b6b3b', '#285030'][k % 3]);
    tree.position.set(x, TOP - 0.02 + onHill, z);
    tree.rotation.y = r3() * TAU;
    world.add(tree);
  }

  // The farm: the cabin, a fence, and the potato patch, its rows of felt with wooden potatoes in them.
  const home = cabin();
  home.position.copy(FARM);
  home.rotation.y = 0.5;
  world.add(home);
  const patch = new THREE.Group();
  add(patch, new THREE.BoxGeometry(0.9, 0.03, 0.62), felt('#6b4a2e'), [0, 0.0, 0]);
  const potatoes = [];
  for (let row = 0; row < 4; row++) {
    add(patch, new THREE.CylinderGeometry(0.04, 0.04, 0.84, 10).rotateZ(Math.PI / 2), felt('#5a3c24'), [0, 0.025, -0.22 + row * 0.15]);
    for (let k = 0; k < 6; k++) {
      const p = add(patch, new THREE.SphereGeometry(0.03, 12, 8), paint('#c99a5b', { gloss: 0.2 }), [-0.33 + k * 0.13, 0.06, -0.22 + row * 0.15]);
      p.scale.set(1.2, 0.8, 1);
      potatoes.push(p);
      const sprig = add(patch, new THREE.ConeGeometry(0.025, 0.06, 6), paint('#4f8a3a'), [-0.33 + k * 0.13, 0.1, -0.22 + row * 0.15]);
      sprig.rotation.z = (k % 2 ? 1 : -1) * 0.3;
    }
  }
  patch.position.copy(PATCH);
  world.add(patch);
  for (let k = 0; k < 9; k++) add(world, new THREE.BoxGeometry(0.02, 0.1, 0.02), wood('beech'), [PATCH.x - 0.5 + k * 0.125, TOP + 0.05, PATCH.z + 0.38]);
  add(world, new THREE.BoxGeometry(1.02, 0.015, 0.012), wood('beech'), [PATCH.x, TOP + 0.08, PATCH.z + 0.38]);

  // English Camp: the blockhouse and its flag, which a ranger still raises.
  const camp = blockhouse();
  camp.position.copy(UK_CAMP);
  camp.rotation.y = 0.4;
  world.add(camp);
  const ukFlag = flagpole('uk', 1.0, 0.28);
  ukFlag.position.set(UK_CAMP.x + 0.55, TOP, UK_CAMP.z + 0.25);
  world.add(ukFlag);

  // American Camp: a white tent or two.
  for (const [dx, dz] of [[0.35, -0.35], [0.7, -0.15]]) {
    const tent = add(world, new THREE.ConeGeometry(0.17, 0.22, 4), paint('#f4efe3'), [US_CAMP.x + dx, TOP + 0.11, US_CAMP.z + dz]);
    tent.rotation.y = Math.PI / 4;
  }
  const usFlag = flagpole('us', 0.8, 0.24);
  usFlag.position.set(US_CAMP.x + 0.95, TOP, US_CAMP.z - 0.45);
  world.add(usFlag);

  world.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { world, sea, ukFlag, usFlag, potatoes };
}
