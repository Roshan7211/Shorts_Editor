/*
 * A sunny kitchen at fifty times life size, so a lens can sit beside a popcorn
 * kernel: an oak worktop under a window, mint tiles, a gas hob with its blue
 * flames, a steel pan of shimmering oil full of kernels, a glass jar of them, a
 * red-striped popcorn tub, a bowl with the old maids in it, and the clutter of a
 * real kitchen (herbs, butter, salt, a wooden spoon, a tea towel, a kettle).
 *
 * One unit is 2 cm of the real thing; a kernel is about 0.45 long. The worktop
 * top is y = 0. The hob's burner is at HOB, the pan on it, the jar at JAR, the
 * bowl at BOWL, the tub at TUB.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, scatter, tex, turned, wood } from './real.js';

export const HOB = new THREE.Vector3(0, 0, 0);
export const PAN_Y = 1.25;
export const JAR = new THREE.Vector3(-17, 0, -4);
export const BOWL = new THREE.Vector3(15, 0, 3);
export const TUB = new THREE.Vector3(21, 0, -6);

/* -------------------------------------------------------------- kernels --- */

/** The kernel's shape: a unit sphere pressed into a flat, rounded teardrop with a little dent in its crown. */
function kernelShape(x, y, z) {
  const taper = y < 0 ? 1 + y * 0.55 : 1 - Math.max(0, y - 0.7) * 0.25;
  const dent = y > 0.55 ? (y - 0.55) * 0.18 * Math.max(0, 1 - Math.abs(x) * 1.8) : 0;
  return [x * 0.175 * taper, y * 0.225 - dent * 0.2, z * 0.11 * taper * (1 - dent)];
}
const KERNEL_GEO = once('kernelGeo', () => {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...kernelShape(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  return g;
});

/** The hull: glossy gold with streaks, a paler germ on its face, the white tip where it grew on the cob. */
export function kernelMaterial(seed = 1) {
  return once(`kernelMat|${seed % 4}`, () => {
    const n = makeNoise(40 + (seed % 4));
    const map = tex(512, 256, (c, w, h) => pixels(c, w, h, (u, v) => {
      const streak = (n(u * 6, v * 0.5, 3, 8) - 0.5) * 0.25;
      const germ = Math.max(0, 1 - Math.hypot((u - 0.25) * 3.2, (v - 0.55) * 2.0));
      const tip = Math.max(0, (v - 0.86) * 7);
      const gold = [224 * (1 + streak), 128 * (1 + streak * 1.2), 14 * (1 + streak)];
      const pale = [250, 222, 150];
      const ivory = [244, 236, 214];
      const k = Math.min(1, germ * 1.4);
      let col = gold.map((g, i) => g * (1 - k) + pale[i] * k);
      col = col.map((g, i) => g * (1 - Math.min(1, tip)) + ivory[i] * Math.min(1, tip));
      return col;
    }));
    return new THREE.MeshPhysicalMaterial({
      map, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.12, sheen: 0.25, sheenColor: new THREE.Color('#ffb84a'),
      normalMap: once('kernelN', () => normalMap(256, (u, v) => n(u * 4, v, 4, 16) * 0.3, 2, [1, 1])), normalScale: new THREE.Vector2(0.3, 0.3),
      side: THREE.DoubleSide,
    });
  });
}

/** A kernel mesh (shares one shape), posed by the caller. */
export function kernel(seed = 1) {
  const m = new THREE.Mesh(KERNEL_GEO, kernelMaterial(seed));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** Many kernels as one instanced mesh, for the jar and the pan. */
export function kernelCrowd(count, seed = 1) {
  const mesh = new THREE.InstancedMesh(KERNEL_GEO, kernelMaterial(seed), count);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/* -------------------------------------------------------------- popcorn --- */

/**
 * The popped shape, as popcorn really is: a knot of crinkled, puffed lobes of starch foam bunched round where
 * the kernel burst, creamy white with butter-yellow in the creases, and a curl of the gold hull still at its foot.
 */
export function popcornGeometry(seed) {
  const rand = rng(seed), n = makeNoise(seed + 5);
  const parts = [];
  const lobes = 9 + Math.floor(rand() * 5);
  for (let k = 0; k < lobes; k++) {
    const r = 0.15 + rand() * 0.15;
    const g = mergeVertices(new THREE.IcosahedronGeometry(r, 4).deleteAttribute('uv').deleteAttribute('normal'));
    const c = new THREE.Vector3((rand() - 0.5) * 0.62, (rand() - 0.25) * 0.5, (rand() - 0.5) * 0.55);
    const p = g.attributes.position, v = new THREE.Vector3(), colors = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const d = v.clone().normalize();
      // Crinkles: folds of the foam where it set.
      const crinkle = 1 + (n(d.x * 0.5 + 0.5 + k * 0.13, d.y * 0.5 + 0.5 + d.z * 0.3, 4, 6) - 0.5) * 0.35 + Math.sin(d.x * 9 + d.y * 7 + k) * 0.03;
      v.multiplyScalar(crinkle).add(c);
      p.setXYZ(i, v.x, v.y, v.z);
      const crease = Math.max(0, 0.15 - v.y) * 1.2 + (crinkle < 0.94 ? 0.25 : 0);
      colors.push(1, 0.98 - crease * 0.08, 0.92 - crease * 0.38);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  }
  // The burst hull, curled at the foot: gold.
  const hull = new THREE.SphereGeometry(0.17, 16, 10, 0, Math.PI * 1.3, Math.PI * 0.55, Math.PI * 0.4);
  hull.translate(0, -0.12, 0);
  hull.deleteAttribute('uv');
  hull.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: hull.attributes.position.count }, () => [0.85, 0.5, 0.08]).flat(), 3));
  parts.push(hull);
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeBoundingSphere();
  return g;
}
export const POP_GEOS = Array.from({ length: 5 }, (_, k) => popcornGeometry(k + 1));
export const popcornMaterial = () => once('popMat', () => new THREE.MeshPhysicalMaterial({
  color: '#ffffff', vertexColors: true, roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#fffaf0'), sheenRoughness: 0.5,
  emissive: '#fff2d6', emissiveIntensity: 0.06, side: THREE.DoubleSide,
}));

/** A hull shard: a curved, glossy piece of the burst shell. */
function shard(seed) {
  const g = new THREE.SphereGeometry(1, 16, 12, seed * 1.3, 1.6, 0.6, 1.4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...kernelShape(p.getX(i), p.getY(i), p.getZ(i)));
  g.computeVertexNormals();
  return new THREE.Mesh(g, kernelMaterial(seed));
}

/**
 * The hero kernel, which pops: the whole kernel until `pop(p)` takes p past 0, then its hull splits into shards
 * that fly a little and its foam puffs out from inside, overshooting and settling, up to about fifty times its
 * volume. `cutaway(on)` cuts it open along its middle (a clipping plane) and shows the section, a canvas the
 * scene draws on: starch, water, steam. `leg(p)` pushes out the starch leg it vaults on.
 */
export function buildHero(seed = 7) {
  const g = new THREE.Group(), rand = rng(seed);
  const shellMat = kernelMaterial(seed).clone();
  shellMat.clippingPlanes = [];
  const shell = new THREE.Mesh(KERNEL_GEO, shellMat);
  shell.castShadow = true;
  g.add(shell);
  // The cut face: the kernel's outline at its middle, painted with what is inside.
  const c = document.createElement('canvas');
  c.width = 512; c.height = 640;
  const sectionTex = new THREE.CanvasTexture(c);
  sectionTex.colorSpace = THREE.SRGBColorSpace;
  const faceGeo = new THREE.CircleGeometry(1, 96);
  const fp = faceGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) { const [x, y] = kernelShape(fp.getX(i), fp.getY(i), 0); fp.setXYZ(i, x * 0.985, y * 0.985, 0); }
  const uv = faceGeo.attributes.uv;
  for (let i = 0; i < fp.count; i++) uv.setXY(i, fp.getX(i) / 0.36 + 0.5, fp.getY(i) / 0.46 + 0.5);
  const face = new THREE.Mesh(faceGeo, new THREE.MeshPhysicalMaterial({ map: sectionTex, roughness: 0.45, clearcoat: 0.6, emissive: '#ffffff', emissiveMap: sectionTex, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
  face.visible = false;
  g.add(face);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);
  // The pop: shards of hull and the foam.
  const shards = [0, 1, 2].map((k) => { const s = shard(seed + k); s.castShadow = true; s.visible = false; g.add(s); return s; });
  const foam = new THREE.Mesh(POP_GEOS[seed % POP_GEOS.length], popcornMaterial());
  foam.castShadow = true;
  foam.visible = false;
  g.add(foam);
  const legMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 6, 12), popcornMaterial());
  legMesh.geometry.translate(0, -0.2, 0);
  legMesh.visible = false;
  g.add(legMesh);
  const dirs = shards.map((_, k) => new THREE.Vector3(Math.cos(k * 2.1), 0.3 + rand() * 0.4, Math.sin(k * 2.1)).normalize());
  return Object.assign(g, {
    section: { canvas: c, texture: sectionTex },
    pop(p) {
      const popped = p > 0;
      shell.visible = !popped;
      shards.forEach((s, k) => { s.visible = popped; const d = Math.min(1, p * 1.5); s.position.copy(dirs[k]).multiplyScalar(d * 0.35); s.rotation.set(d * 1.5 * (k + 1), d * k, d * 0.8); });
      foam.visible = popped;
      const grow = popped ? Math.min(1.08, 1 - Math.pow(1 - Math.min(1, p * 1.6), 3) * 1) + Math.max(0, Math.sin(Math.min(1, p) * Math.PI)) * 0.08 : 0.01;
      foam.scale.setScalar(Math.max(0.05, grow));
      foam.rotation.set(p * 0.6, p * 1.2, 0);
    },
    leg(p) { legMesh.visible = p > 0; legMesh.scale.set(1, Math.max(0.01, p), 1); },
    cutaway(on, worldMatrix) {
      face.visible = on;
      if (on) { plane.normal.set(0, 0, -1).transformDirection(worldMatrix); plane.constant = -plane.normal.dot(new THREE.Vector3().setFromMatrixPosition(worldMatrix)); shellMat.clippingPlanes = [plane]; }
      else shellMat.clippingPlanes = [];
      shellMat.needsUpdate = true;
    },
  });
}

/** A popped piece, posed by the caller. */
export function popcorn(k) {
  const m = new THREE.Mesh(POP_GEOS[k % POP_GEOS.length], popcornMaterial());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/* -------------------------------------------------------------- kitchen --- */

/** Gas flames: a ring of flickering blue tongues with yellow tips, as `flicker(t, on)` sets them. */
function buildFlames() {
  const g = new THREE.Group();
  // A flame fades from bright at its root to nothing at its tip.
  const fade = tex(16, 128, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.6, 'rgba(255,255,255,0.45)'); l.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = l; c.fillRect(0, 0, w, h); }, { data: true });
  const blue = new THREE.MeshBasicMaterial({ color: '#3f7dff', alphaMap: fade, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const core = new THREE.MeshBasicMaterial({ color: '#9fd0ff', alphaMap: fade, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const tips = [];
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * TAU;
    const f = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.2, 2.2, 10, 1, true), blue);
    outer.position.y = 1.1;
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.1, 1.2, 8, 1, true), core);
    inner.position.y = 0.6;
    f.add(outer, inner);
    f.position.set(Math.cos(a) * 2.4, 0.2, Math.sin(a) * 2.4);
    f.rotation.set(Math.sin(a) * 1.45, 0, -Math.cos(a) * 1.45);
    g.add(f);
    tips.push(f);
  }
  const glow = new THREE.PointLight('#5a8dff', 0, 14);
  glow.position.y = 0.3;
  g.add(glow);
  // The blue of the flames spilling out round the pan onto the black glass.
  const spill = tex(256, 256, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, w * 0.25, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(90,150,255,0.9)'); r.addColorStop(0.45, 'rgba(70,120,255,0.35)'); r.addColorStop(1, 'rgba(60,100,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(22, 22).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spill, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  ring.position.y = -0.3;
  g.add(ring);
  return Object.assign(g, { flicker(t, on) { tips.forEach((f, k) => { const s = on * (0.85 + 0.25 * Math.sin(t * 23 + k * 2.7) * Math.sin(t * 13 + k)); f.scale.set(1, Math.max(0.01, s), 1); f.visible = on > 0.02; }); glow.intensity = on * 40; ring.material.opacity = on * (0.5 + 0.08 * Math.sin(t * 17)); } });
}

/** The kitchen: worktop, wall, window, hob and pan, jar, bowl, tub and props. Returns the parts the scene moves. */
export function buildKitchen() {
  const world = new THREE.Group(), rand = rng(2015);
  // The worktop: oak, end to end, with a front edge.
  const top = add(world, new RoundedBoxGeometry(90, 3, 34, 2, 0.4), wood('#8a5228', { repeat: [3, 1], coat: 0.5, seed: 11 }), [0, -1.5, 0]);
  top.receiveShadow = true;
  // The wall: mint metro tiles with white grout, a white window frame with the garden beyond in sun.
  const tiles = tex(512, 512, (c, w, h) => {
    c.fillStyle = '#e9efe8'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let k = 0; k < 4; k++) {
      const x = k * 128 + (r % 2) * 64 - 64, y = r * 64;
      const g2 = c.createLinearGradient(x, y, x, y + 64);
      const hue = ['#8fd3c1', '#86ccb9', '#95d8c6', '#7fc6b2'][(r + k) % 4];
      g2.addColorStop(0, hue); g2.addColorStop(1, '#6fb9a4');
      c.fillStyle = g2; c.fillRect(x + 4, y + 4, 120, 56);
      for (const xx of [x + 128]) { c.fillStyle = g2; c.fillRect(xx + 4, y + 4, 120, 56); }
    }
  }, { repeat: [6, 3] });
  const tileN = normalMap(256, (u, v) => { const gu = Math.abs(((u * 4 + (Math.floor(v * 8) % 2) * 0.5) % 1) - 0.5) > 0.47, gv = Math.abs(((v * 8) % 1) - 0.5) > 0.44; return gu || gv ? -1 : 0; }, 3, [6, 3]);
  add(world, new THREE.BoxGeometry(90, 40, 1), new THREE.MeshPhysicalMaterial({ map: tiles, normalMap: tileN, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.15, clearcoat: 1, clearcoatRoughness: 0.05 }), [0, 20, -17.5], false);
  const win = new THREE.Group();
  add(win, new THREE.PlaneGeometry(36, 22), new THREE.MeshBasicMaterial({ color: '#cfe9ff', toneMapped: true }), [0, 0, -0.8], false);
  const garden = tex(1024, 640, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fbff2'); sky.addColorStop(0.55, '#cfe9ff'); sky.addColorStop(0.56, '#6fb04a'); sky.addColorStop(1, '#4f8f36');
    c.fillStyle = sky; c.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) { c.fillStyle = ['#5fa24a', '#4f9140', '#7fbf5a', '#3f7f33'][k % 4]; c.beginPath(); c.arc(Math.random() * w, h * 0.55 + Math.random() * 40, 40 + Math.random() * 90, 0, TAU); c.fill(); }
    for (let k = 0; k < 30; k++) { c.fillStyle = ['#f06a8a', '#f7d24a', '#ffffff', '#c86af0'][k % 4]; c.beginPath(); c.arc(Math.random() * w, h * 0.7 + Math.random() * h * 0.3, 6 + Math.random() * 8, 0, TAU); c.fill(); }
  });
  add(win, new THREE.PlaneGeometry(36, 22), new THREE.MeshBasicMaterial({ map: garden }), [0, 0, -0.7], false);
  const frame = paint('#f8f8f4', { rough: 0.3, coat: 0.6, grime: 0.05 });
  for (const sy of [-1, 1]) add(win, new RoundedBoxGeometry(38, 1.2, 1.4, 2, 0.2), frame, [0, sy * 11.4, 0]);
  for (const sx of [-1, 0, 1]) add(win, new RoundedBoxGeometry(1.2, 23.6, 1.4, 2, 0.2), frame, [sx * 18.6, 0, 0]);
  add(win, new RoundedBoxGeometry(40, 0.8, 4, 2, 0.2), frame, [0, -12, 1.4]);
  win.position.set(0, 24, -16.6);
  world.add(win);
  // A herb pot and a little cactus on the sill.
  const pot = new THREE.Group();
  add(pot, turned([[0, 0], [1.3, 0], [1.6, 2.4], [1.7, 2.6], [0, 2.6]], 32), paint('#c96a3c', { rough: 0.7, coat: 0.1 }));
  for (let k = 0; k < 26; k++) { const leaf = add(pot, new THREE.SphereGeometry(0.55, 12, 8), new THREE.MeshPhysicalMaterial({ color: ['#4f9a3a', '#5fae46', '#3f8a33'][k % 3], roughness: 0.5, sheen: 0.4, side: THREE.DoubleSide }), [(rand() - 0.5) * 2.4, 2.8 + rand() * 2.2, (rand() - 0.5) * 2.4]); leaf.scale.set(1, 0.25, 0.7); leaf.rotation.set(rand(), rand() * TAU, rand()); }
  pot.position.set(-9, 12.4, -14.6);
  world.add(pot);
  // The hob: black glass with a gas burner, its brass cap and cast-iron grate, and the knobs.
  add(world, new RoundedBoxGeometry(22, 0.4, 20, 2, 0.15), new THREE.MeshPhysicalMaterial({ color: '#0d0e10', roughness: 0.08, clearcoat: 1, metalness: 0.1 }), [HOB.x, 0.2, HOB.z]);
  add(world, new THREE.CylinderGeometry(2.6, 2.8, 0.35, 40), metal('#3a3b3e', 0.4), [HOB.x, 0.55, HOB.z]);
  add(world, new THREE.CylinderGeometry(1.7, 1.9, 0.28, 36), metal('#c9a14a', 0.3), [HOB.x, 0.85, HOB.z]);
  const iron = new THREE.MeshPhysicalMaterial({ color: '#1a1a1c', roughness: 0.65, metalness: 0.6 });
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + Math.PI / 4; const arm = add(world, new THREE.BoxGeometry(5.2, 0.35, 0.45), iron, [HOB.x + Math.cos(a) * 3.6, 1.0, HOB.z + Math.sin(a) * 3.6]); arm.rotation.y = -a; }
  add(world, new THREE.TorusGeometry(6.2, 0.22, 8, 48), iron, [HOB.x, 0.95, HOB.z]).rotation.x = Math.PI / 2;
  const knobs = [-7, -2.4, 2.4, 7].map((x) => {
    const kb = new THREE.Group();
    add(kb, new THREE.CylinderGeometry(0.9, 1.0, 1.0, 40), metal('#c9ccd0', 0.22), [0, 0, 0]);
    add(kb, new THREE.BoxGeometry(0.3, 0.32, 1.7), metal('#9a9da1', 0.28), [0, 0.62, 0]);
    add(kb, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), new THREE.MeshBasicMaterial({ color: '#d9262e' }), [0, 0.79, -0.7], false);
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; add(kb, new THREE.BoxGeometry(0.04, 0.9, 0.05), metal('#b9bcc0', 0.3), [Math.cos(a) * 0.96, 0, Math.sin(a) * 0.96], false).rotation.y = -a; }
    kb.position.set(HOB.x + x, 0.9, HOB.z + 9);
    world.add(kb);
    return kb;
  });
  // A ring of flame marks printed by the knobs.
  for (const x of [-7, -2.4, 2.4, 7]) { const mk = decal('🔥 ●', 1.6, 0.6, { colour: '#c9ccd0', font: '700 120px "Avenir Next", Arial' }); mk.rotation.x = -Math.PI / 2; mk.position.set(HOB.x + x, 0.42, HOB.z + 7.4); world.add(mk); }
  const flames = buildFlames();
  flames.position.set(HOB.x, 0.72, HOB.z);
  world.add(flames);
  // The pan: brushed steel, a thick base, a long black handle; a skin of oil that shimmers.
  const pan = new THREE.Group();
  const steel = new THREE.MeshPhysicalMaterial({ color: '#d8dce0', metalness: 1, roughness: 0.16, roughnessMap: roughMap(256, 0.18, 0.2, 12, [6, 1]), normalMap: normalMap(256, (u, v) => noise(u, v, 3, 16) * 0.05, 3, [1, 1]), normalScale: new THREE.Vector2(0.08, 0.08), side: THREE.DoubleSide });
  add(pan, turned([[0, 0], [6.6, 0], [6.9, 0.15], [7.2, 0.6], [7.6, 1.8], [7.75, 1.95], [7.6, 1.95], [7.05, 0.65], [6.7, 0.35], [0, 0.35]], 96), steel);
  const handle = new THREE.Group();
  add(handle, new RoundedBoxGeometry(8.5, 0.8, 1.3, 3, 0.35), new THREE.MeshPhysicalMaterial({ color: '#141416', roughness: 0.5, clearcoat: 0.3 }), [4.2, 0, 0]);
  add(handle, new THREE.CylinderGeometry(0.35, 0.35, 0.2, 16).rotateZ(Math.PI / 2), metal('#9a9da1', 0.25), [8.5, 0, 0]);
  add(handle, new THREE.BoxGeometry(1.4, 0.6, 1.0), steel, [0, -0.1, 0]);
  handle.position.set(7.5, 1.6, 0);
  handle.rotation.z = 0.12;
  pan.add(handle);
  const oilN = normalMap(256, (u, v) => noise(u, v, 4, 6) + noise(u * 2, v * 2, 3, 8) * 0.4, 3, [3, 3]);
  const oil = add(pan, new THREE.CircleGeometry(6.75, 96).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#ffc63a', transparent: true, opacity: 0.22, roughness: 0.01, envMapIntensity: 1.5, clearcoat: 1, clearcoatRoughness: 0, normalMap: oilN, normalScale: new THREE.Vector2(0.25, 0.25), ior: 1.47 }), [0, 0.37, 0], false);
  pan.position.set(HOB.x, PAN_Y, HOB.z);
  pan.rotation.y = 0.35;
  world.add(pan);
  // The glass jar of kernels, with a cork stopper; kernels filling it (positions set here, once).
  const jar = new THREE.Group();
  add(jar, turned([[0, 0.05], [2.9, 0.05], [3.1, 0.3], [3.1, 6.6], [2.6, 7.2], [2.6, 7.9], [2.45, 7.9], [2.45, 7.25], [2.95, 6.6], [2.95, 0.3], [0, 0.25]], 64), new THREE.MeshPhysicalMaterial({ color: '#eef6f4', transmission: 1, thickness: 0.6, roughness: 0.02, ior: 1.5, clearcoat: 1, attenuationColor: new THREE.Color('#cfe8de'), attenuationDistance: 3, specularIntensity: 1, envMapIntensity: 1.6 }));
  // A paper label on the jar.
  const label = decal('POPCORN', 4.2, 1.1, { colour: '#d9262e', font: '900 200px "Avenir Next", Arial' });
  label.position.set(0, 3.2, 3.13);
  jar.add(label);
  add(jar, new THREE.CylinderGeometry(2.4, 2.3, 1.4, 36), new THREE.MeshPhysicalMaterial({ color: '#c9a274', roughness: 0.9, normalMap: normalMap(256, (u, v) => noise(u, v, 6, 32), 5, [2, 1]), normalScale: new THREE.Vector2(1, 1) }), [0, 8.3, 0]);
  const fill = kernelCrowd(900, 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  for (let k = 0; k < 900; k++) {
    const a = rand() * TAU, r = Math.sqrt(rand()) * 2.7, y = 0.3 + rand() * 5.4;
    p3.set(Math.cos(a) * r, y, Math.sin(a) * r);
    fill.setMatrixAt(k, m4.compose(p3, q.setFromEuler(e.set(rand() * TAU, rand() * TAU, rand() * TAU)), s3));
  }
  jar.add(fill);
  jar.position.copy(JAR);
  world.add(jar);
  // A wooden spoon, a salt pot, a butter dish, a tea towel over the oven rail, a chrome kettle further back.
  const spoon = new THREE.Group();
  add(spoon, new THREE.CylinderGeometry(0.3, 0.38, 13, 14).rotateZ(Math.PI / 2), wood('#c8955a', { seed: 5 }), [0, 0.38, 0]);
  add(spoon, new THREE.SphereGeometry(1.4, 24, 16), wood('#c8955a', { seed: 5 }), [7.6, 0.45, 0]).scale.set(1.3, 0.35, 1);
  spoon.position.set(-9, 0, 7);
  spoon.rotation.y = 0.5;
  world.add(spoon);
  const salt = new THREE.Group();
  add(salt, turned([[0, 0], [1.2, 0], [1.3, 0.2], [1.2, 3.6], [1.0, 3.9], [0, 3.95]], 40), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, clearcoat: 1 }));
  add(salt, new THREE.SphereGeometry(1.05, 28, 14, 0, TAU, 0, Math.PI / 2), metal('#d8dbe0', 0.15), [0, 3.85, 0]);
  salt.position.set(-25, 0, 3);
  world.add(salt);
  const butter = new THREE.Group();
  add(butter, new RoundedBoxGeometry(6, 0.5, 4, 3, 0.2), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.1, clearcoat: 1 }), [0, 0.25, 0]);
  add(butter, new RoundedBoxGeometry(4.2, 1.6, 2.4, 3, 0.25), new THREE.MeshPhysicalMaterial({ color: '#f7d469', roughness: 0.35, clearcoat: 0.4, sheen: 0.5, sheenColor: new THREE.Color('#fff2b0') }), [0, 1.2, 0]);
  butter.position.set(9, 0, 9);
  butter.rotation.y = -0.4;
  world.add(butter);
  const towel = tex(256, 256, (c, w) => { c.fillStyle = '#f6f2ea'; c.fillRect(0, 0, w, w); c.fillStyle = 'rgba(214,52,52,.7)'; for (let k = 0; k < 8; k += 2) { c.fillRect(k * 32, 0, 32, w); c.fillRect(0, k * 32, w, 32); } }, { repeat: [2, 2] });
  const cloth = new THREE.PlaneGeometry(8, 12, 12, 16);
  const cp = cloth.attributes.position;
  for (let i = 0; i < cp.count; i++) cp.setZ(i, Math.sin(cp.getX(i) * 0.8) * 0.4 + Math.sin(cp.getY(i) * 0.5) * 0.2);
  cloth.computeVertexNormals();
  add(world, cloth, new THREE.MeshPhysicalMaterial({ map: towel, roughness: 0.9, sheen: 0.6, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide }), [-6, -7.5, 17.4]);
  const kettle = new THREE.Group();
  add(kettle, turned([[0, 0], [3.6, 0], [3.9, 0.4], [4.0, 3.0], [3.4, 6.0], [1.2, 7.2], [0, 7.3]], 48), metal('#e4e7eb', 0.08));
  add(kettle, new THREE.TorusGeometry(2.6, 0.35, 10, 24, Math.PI), new THREE.MeshPhysicalMaterial({ color: '#1a1a1c', roughness: 0.4 }), [0, 7.2, 0]).rotation.y = Math.PI / 2;
  add(kettle, new THREE.CylinderGeometry(0.35, 0.7, 4, 12), metal('#e4e7eb', 0.08), [4.2, 3.6, 0]).rotation.z = -0.8;
  kettle.position.set(-30, 0, -10);
  world.add(kettle);
  // A blue bowl, white inside: a few popped pieces up its sides, the old maids at the bottom.
  const bowl = new THREE.Group();
  add(bowl, turned([[0, 0.05], [2.8, 0.05], [3.0, 0.5], [6.4, 4.2], [6.8, 4.6], [6.6, 4.7], [6.1, 4.3], [2.8, 0.75], [0, 0.7]], 72), new THREE.MeshPhysicalMaterial({ color: '#2f6fb8', roughness: 0.12, clearcoat: 1, side: THREE.DoubleSide }));
  add(bowl, turned([[0, 0.72], [2.75, 0.76], [6.05, 4.28], [6.5, 4.62]], 72), new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }));
  const bowlPop = [];
  for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU + rand() * 0.3, r = 4.0 + rand() * 1.6; const pc = popcorn(k); pc.position.set(Math.cos(a) * r, 1.6 + (r - 3.5) * 1.05 + rand() * 0.4, Math.sin(a) * r); pc.rotation.set(rand() * TAU, rand() * TAU, 0); bowl.add(pc); bowlPop.push(pc); }
  const maids = [[0.3, -0.4, 0.3], [-0.7, 0.2, 1.8], [0.9, 0.6, 2.6], [-0.2, 1.1, 0.9], [1.4, -0.9, 4.2]].map(([x, z, r], k) => { const m = kernel(k + 20); m.position.set(x, 0.82, z); m.rotation.set(Math.PI / 2 - 0.15, r, 0); bowl.add(m); return m; });
  for (let k = 0; k < 40; k++) add(bowl, new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, transmission: 0.4 }), [(rand() - 0.5) * 3.5, 0.78, (rand() - 0.5) * 3.5], false);
  bowl.position.copy(BOWL);
  world.add(bowl);
  // The red-and-white striped paper tub, heaped with popcorn.
  const tub = new THREE.Group();
  const stripes = tex(512, 256, (c, w, h) => { for (let k = 0; k < 12; k++) { c.fillStyle = k % 2 ? '#fdfaf2' : '#d9262e'; c.fillRect((k * w) / 12, 0, w / 12 + 1, h); } c.fillStyle = 'rgba(0,0,0,0.05)'; for (let k = 0; k < 800; k++) c.fillRect(Math.random() * w, Math.random() * h, 2, 2); });
  add(tub, new THREE.CylinderGeometry(4.2, 3.0, 9, 48, 1, true), new THREE.MeshPhysicalMaterial({ map: stripes, roughness: 0.6, side: THREE.DoubleSide, sheen: 0.3 }), [0, 4.5, 0]);
  add(tub, new THREE.CylinderGeometry(3.0, 3.0, 0.1, 48), new THREE.MeshPhysicalMaterial({ color: '#fdfaf2', roughness: 0.7 }), [0, 0.05, 0]);
  for (let k = 0; k < 36; k++) { const a = rand() * TAU, r = Math.sqrt(rand()) * 3.6; const pc = popcorn(k + 3); pc.position.set(Math.cos(a) * r, 9.2 + rand() * 1.6 - r * 0.25, Math.sin(a) * r); pc.rotation.set(rand() * TAU, rand() * TAU, 0); tub.add(pc); }
  tub.position.copy(TUB);
  world.add(tub);
  // Crumbs of popcorn and salt crystals on the worktop by the tub and bowl.
  for (let k = 0; k < 6; k++) { const pc = popcorn(k + 9); pc.position.set(TUB.x - 6 + rand() * 9, 0.55, TUB.z + 6 + rand() * 4); pc.rotation.set(rand() * TAU, rand() * TAU, 0); world.add(pc); }
  world.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return { world, flames, pan, oil, jar, fill, bowl, maids, tub, knobs };
}

/** Steam: soft white wisps that rise and fade from where `puff(t, at, start, power)` puts them. */
export function buildSteam(count = 60) {
  const g = new THREE.Group();
  const wisp = tex(128, 128, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,0.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
  const rand = rng(17), puffs = [];
  for (let k = 0; k < count; k++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: wisp, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    g.add(m);
    puffs.push({ m, d: new THREE.Vector3(rand() - 0.5, 0.6 + rand(), rand() - 0.5).normalize(), sp: 0.6 + rand() * 1.2, sz: 0.2 + rand() * 0.4, ph: rand() });
  }
  return Object.assign(g, {
    puff(t, at, start, power = 1, life = 1.4) {
      const age = t - start;
      g.visible = age > 0 && age < life + 0.5;
      puffs.forEach(({ m, d, sp, sz, ph }) => {
        const a = Math.max(0, age - ph * 0.3);
        m.position.copy(at).addScaledVector(d, a * sp * power);
        m.scale.setScalar(sz * power * (0.4 + a * 0.9));
        m.material.opacity = a > 0 ? Math.max(0, 0.1 * (1 - a / life)) : 0;
      });
    },
  });
}
