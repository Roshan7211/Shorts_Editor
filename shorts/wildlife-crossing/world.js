/*
 * The wildlife crossing: a ten-lane freeway (cars run along x), golden California hills either side (z), and the
 * bridge across it at x = 0: piers, a deck that builds in segments from both ends, soil, planting, cranes, a ribbon.
 * Metres. Road surface y = 0, deck top y = DECK. Everything that changes over the story is returned for scene.js.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';
import { tex, noise, pixels, normalMap } from './sky.js';
import { put, std, phys, box, cyl, sph, steel, asphaltMat, TAU, FONT } from './props.js';
import { buildHatch, buildSaloon, buildVan, buildBus } from './cars.js';

export const DECK = 7.5, ROAD = 21, HALF_X = 14;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (p) => { p = clamp01(p); return p * p * (3 - 2 * p); };

/** Height of the land: flat road corridor, hills to the north and south, a plateau at deck level where the bridge lands. */
export function hillY(x, z) {
  const az = Math.abs(z);
  const e = sstep((az - 21) / 62);
  const n = noise(x * 0.004 + 0.3, z * 0.004 + 0.7, 5, 4);
  let h = e * (10 + 16 * n) + Math.max(0, az - 80) * 0.06;
  const w = 1 - sstep((Math.abs(x) - 24) / 30);
  h = h + (DECK - h) * w * sstep((az - 21) / 3);
  return az < 21 ? -0.3 : h;
}

export function buildSite(parent) {
  const g = new THREE.Group(); parent.add(g);
  const r = rng(5);

  /* ---- the land ---- */
  const SEG = 200, SIZE = 420;
  const land = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const pos = land.attributes.position, cols = new Float32Array(pos.count * 3), gold = new THREE.Color('#ecd477'), green = new THREE.Color('#4fb23a'), olive = new THREE.Color('#a9c452'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = hillY(x, z); pos.setY(i, y);
    const n = noise(x * 0.02 + 5, z * 0.02 + 9, 4, 4), m = noise(x * 0.07, z * 0.07, 3, 4);
    c.copy(gold).lerp(olive, n).lerp(green, Math.max(0, m - 0.45) * 2.4);
    const az = Math.abs(z); if (az < 22) c.set('#7d8a52'); // the cutting under the road
    cols.set([c.r, c.g, c.b], i * 3);
  }
  land.setAttribute('color', new THREE.BufferAttribute(cols, 3)); land.computeVertexNormals();
  const landMat = std('#ffffff', 0.95, 0, { vertexColors: true, map: tex(256, 256, (cc, w, h) => { cc.fillStyle = '#ffffff'; cc.fillRect(0, 0, w, h); for (let k = 0; k < 9000; k++) { cc.fillStyle = `rgba(${r() < 0.5 ? '70,60,20' : '255,255,200'},${0.05 + r() * 0.1})`; cc.fillRect(r() * w, r() * h, 1.5, 4); } }, { repeat: [120, 120] }) });
  const landMesh = put(g, land, landMat, 0, 0, 0, false); landMesh.receiveShadow = true;
  // Bushes and trees scattered over the hills (chaparral: dark green + a few oaks).
  const bushGeo = new THREE.IcosahedronGeometry(1, 1);
  const NB = 520, bushes = new THREE.InstancedMesh(bushGeo, std('#ffffff', 0.9), NB); bushes.castShadow = true; bushes.receiveShadow = true; g.add(bushes);
  const dm = new THREE.Object3D(); let nb = 0;
  while (nb < NB) {
    const x = (r() - 0.5) * 380, z = (r() - 0.5) * 380; if (Math.abs(z) < 30 || (Math.abs(x) < 32 && Math.abs(z) < 60)) continue; if (Math.hypot(x + 95, z - 38) < 16 || (x < -50 && x > -95 && z > 14 && z < 34)) continue;
    const y = hillY(x, z), s = 1.2 + r() * 2.4; dm.position.set(x, y + s * 0.5, z); dm.scale.set(s * (1 + r() * 0.5), s * 0.8, s * (1 + r() * 0.5)); dm.rotation.set(0, r() * TAU, 0); dm.updateMatrix(); bushes.setMatrixAt(nb, dm.matrix);
    bushes.setColorAt(nb, new THREE.Color().setHSL(0.22 + r() * 0.08, 0.5 + r() * 0.2, 0.2 + r() * 0.12)); nb++;
  }

  /* ---- the freeway ---- */
  const road = box(g, 420, 0.3, ROAD * 2 + 5, asphaltMat([70, 6]), 0, -0.15, 0); road.castShadow = false;
  const rail = std('#d9dce0', 0.5);
  box(g, 420, 0.9, 0.9, rail, 0, 0.45, 0, false); // concrete median barrier
  for (const s of [-1, 1]) box(g, 420, 0.8, 0.3, rail, 0, 0.4, s * (ROAD + 1.4), false);
  const paint = new THREE.MeshStandardMaterial({ color: '#f5f5ef', roughness: 0.6 }), yellow = new THREE.MeshStandardMaterial({ color: '#f5c518', roughness: 0.6 });
  for (const s of [-1, 1]) { box(g, 420, 0.02, 0.18, yellow, 0, 0.012, s * 1.5, false); box(g, 420, 0.02, 0.18, paint, 0, 0.012, s * (ROAD - 0.6), false); }
  const dashes = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 0.02, 0.15), paint, 8 * 46); let nd = 0;
  for (const s of [-1, 1]) for (let k = 1; k <= 4; k++) for (let x = -207; x < 207; x += 9) { dm.position.set(x, 0.013, s * (2 + 3.6 * k)); dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.updateMatrix(); dashes.setMatrixAt(nd++, dm.matrix); }
  dashes.count = nd; g.add(dashes);
  // Lane lights (for "ten lanes"): one glowing strip per lane, hidden until line 6.
  const laneStrips = [];
  for (let k = 0; k < 10; k++) {
    const s = k < 5 ? 1 : -1, j = k % 5, z = s * (2 + 3.6 * j + 1.8);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(60, 3.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2fd0ff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); m.position.set(0, 0.03, z); m.userData.noAO = true; g.add(m); laneStrips.push(m);
  }

  /* ---- the traffic ---- */
  const palette = ['#e63946', '#2b6fe0', '#f4a300', '#2a9d8f', '#ffffff', '#c9ced6', '#7b4fd1', '#101114', '#ff6b9a', '#6ccf4a'];
  const traffic = [];
  for (let n = 0; n < 46; n++) {
    const kind = n % 9 === 4 ? buildVan : n % 9 === 7 ? buildBus : n % 2 ? buildSaloon : buildHatch;
    const car = kind === buildBus ? kind() : kind(palette[n % palette.length]);
    const lane = n % 10, dir = lane < 5 ? 1 : -1, z = (lane < 5 ? 1 : -1) * (2 + 3.6 * (lane % 5) + 1.8);
    car.position.set(0, 0.02, z); car.rotation.y = dir > 0 ? 0 : Math.PI; g.add(car);
    traffic.push({ car, dir, z, x0: r() * 360, v: 17 + r() * 9 + (lane % 5) * 2 });
  }

  /* ---- the bridge: piers, deck segments, parapets ---- */
  const concrete = std('#c9c3b6', 0.85, 0, { map: tex(256, 256, (cc, w, h) => { cc.fillStyle = '#ffffff'; cc.fillRect(0, 0, w, h); for (let k = 0; k < 3000; k++) { cc.fillStyle = `rgba(0,0,0,${r() * 0.08})`; cc.fillRect(r() * w, r() * h, 2, 2); } for (let y = 0; y < h; y += 64) { cc.fillStyle = 'rgba(0,0,0,.14)'; cc.fillRect(0, y, w, 2); } }, { repeat: [4, 2] }) });
  const piers = [];
  for (const z of [-22.5, -11, 0, 11, 22.5]) for (const x of [-11.5, -4, 4, 11.5]) {
    if (z === -11 || z === 11) continue; // piers stand on the shoulders and the median; the deck spans the lanes between
    const p = cyl(g, 0.95, 1.15, DECK - 1.0, concrete, x, (DECK - 1.0) / 2, z, 20); p.userData.h = DECK - 1.0; piers.push(p);
  }
  const capBeams = [];
  for (const z of [-22.5, 0, 22.5]) { const b = box(g, 28.4, 0.7, 2.6, concrete, 0, DECK - 1.35, z); capBeams.push(b); }
  const NSEG = 13, SEGL = 52 / NSEG, deck = [];
  for (let k = 0; k < NSEG; k++) {
    const z = -26 + SEGL * (k + 0.5), seg = new THREE.Group(); seg.position.set(0, 0, z); g.add(seg);
    box(seg, 28, 1.3, SEGL - 0.04, concrete, 0, DECK - 0.65, 0);
    for (const s of [-1, 1]) { box(seg, 0.5, 1.1, SEGL - 0.04, concrete, s * HALF_X, DECK + 0.55, 0); }
    deck.push({ seg, z, order: Math.min(k, NSEG - 1 - k) });
  }

  /* ---- soil, the grass it turns into, a dirt trail, planting ---- */
  const soilMat = std('#7a5636', 0.95, 0, { map: tex(256, 256, (cc, w, h) => { cc.fillStyle = '#ffffff'; cc.fillRect(0, 0, w, h); for (let k = 0; k < 7000; k++) { cc.fillStyle = `rgba(${r() < 0.5 ? '40,25,10' : '255,255,230'},${0.05 + r() * 0.12})`; cc.fillRect(r() * w, r() * h, 2, 2); } }, { repeat: [10, 18] }) });
  const soil = box(g, 27.2, 0.6, 52, soilMat, 0, DECK + 0.3, 0, false); soil.receiveShadow = true;
  const trail = box(g, 2.4, 0.04, 52, std('#c9a46a', 0.95), 0, DECK + 0.62, 0, false); trail.userData.noAO = true;
  const treeGeo = (() => { const t = new THREE.CylinderGeometry(0.12, 0.18, 1.6, 7).translate(0, 0.8, 0); const a = new THREE.IcosahedronGeometry(1.0, 1).translate(0, 2.2, 0), b = new THREE.IcosahedronGeometry(0.75, 1).translate(0.5, 1.7, 0.2), c2 = new THREE.IcosahedronGeometry(0.7, 1).translate(-0.45, 1.8, -0.2); [t, a, b, c2].forEach((q) => { q.setAttribute('color', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 3).fill(0), 3)); }); const paintG = (q, col) => { const cc = new THREE.Color(col), arr = q.attributes.color.array; for (let i = 0; i < arr.length; i += 3) { arr[i] = cc.r; arr[i + 1] = cc.g; arr[i + 2] = cc.b; } }; paintG(t, '#5a3d27'); [a, b, c2].forEach((q) => paintG(q, '#ffffff')); return mergeGeometries([t, a, b, c2].map((q) => q.toNonIndexed())); })();
  const NT = 70, trees = new THREE.InstancedMesh(treeGeo, std('#ffffff', 0.85, 0, { vertexColors: true }), NT); trees.castShadow = true; trees.receiveShadow = true; g.add(trees);
  const NS = 150, shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), std('#ffffff', 0.9), NS); shrubs.castShadow = true; g.add(shrubs);
  const NF = 260, flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 }), NF); g.add(flowers);
  const trailX = (z) => Math.sin(z * 0.16) * 2.2;
  const place = (n, spread) => Array.from({ length: n }, () => { let x, z; do { x = (r() - 0.5) * 2 * spread; z = (r() - 0.5) * 50; } while (Math.abs(x - trailX(z)) < 3.4); return { x, z, s: 0.8 + r() * 0.7, rot: r() * TAU, t: r() }; });
  const treeP = place(NT, 12.4), shrubP = place(NS, 12.6), flowerP = place(NF, 12.6);
  trees.userData.p = treeP; shrubs.userData.p = shrubP; flowers.userData.p = flowerP;
  treeP.forEach((_, i) => trees.setColorAt(i, new THREE.Color().setHSL(0.24 + r() * 0.06, 0.55, 0.3 + r() * 0.1)));
  shrubP.forEach((_, i) => shrubs.setColorAt(i, new THREE.Color().setHSL(0.2 + r() * 0.1, 0.5, 0.28 + r() * 0.1)));
  flowerP.forEach((_, i) => flowers.setColorAt(i, new THREE.Color(['#ff5a8a', '#ffd23f', '#ffffff', '#b98cff', '#ff8a3d'][i % 5])));

  /* ---- cranes ---- */
  const craneMat = std('#ffc21a', 0.45, 0.1), dark = std('#2c2f33', 0.6);
  const cranes = [[-21, -31], [21, 31], [-21, 31]].map(([x, z], n) => {
    const c = new THREE.Group(); c.position.set(x, hillY(x, z), z); g.add(c);
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) box(c, 0.18, 24, 0.18, craneMat, dx, 12, dz, false);
    for (let y = 1; y < 24; y += 1.6) { box(c, 1.3, 0.1, 0.1, craneMat, 0, y, 0.6, false); box(c, 1.3, 0.1, 0.1, craneMat, 0, y, -0.6, false); }
    const head = new THREE.Group(); head.position.y = 24; c.add(head);
    box(head, 26, 0.6, 0.8, craneMat, 8, 0.3, 0, false); box(head, 6, 0.6, 0.8, craneMat, -4, 0.3, 0, false); box(head, 2.4, 1.6, 1.6, std('#e8e8e8', 0.5), -2, 0.9, 0, false); box(head, 2.6, 2.4, 1.2, dark, -7, 0.3, 0, false);
    const hook = new THREE.Group(); hook.position.set(14, 0, 0); head.add(hook); const cable = box(hook, 0.05, 1, 0.05, dark, 0, -0.5, 0, false); const load = box(hook, 1.8, 0.8, 1.4, concrete, 0, -6, 0); cable.scale.y = 12; cable.position.y = -6;
    return { c, head, hook, cable, load, n };
  });

  /* ---- ribbon and sign (line 7), the not-yet-open sign (line 9) ---- */
  const gate = new THREE.Group(); gate.position.set(0, DECK + 0.6, 24.6); g.add(gate);
  const signTex = tex(1024, 256, (cc, w, h) => { cc.fillStyle = '#2f8f5b'; cc.fillRect(0, 0, w, h); cc.strokeStyle = '#fff'; cc.lineWidth = 10; cc.strokeRect(14, 14, w - 28, h - 28); cc.fillStyle = '#fff'; cc.font = `900 120px ${FONT}`; cc.textAlign = 'center'; cc.textBaseline = 'middle'; cc.fillText('ANIMALS ONLY', w / 2, h / 2 + 6); });
  for (const s of [-1, 1]) box(gate, 0.3, 4.2, 0.3, std('#e8e8e8', 0.5), s * 4.4, 2.1, 0);
  const sign = put(gate, new THREE.BoxGeometry(9.2, 1.6, 0.25), std('#ffffff', 0.5, 0, { map: signTex }), 0, 4.6, 0); sign.visible = false;
  const ribbonL = box(gate, 4.3, 0.35, 0.05, std('#e63946', 0.4), -2.25, 1.6, 0.05, false), ribbonR = box(gate, 4.3, 0.35, 0.05, std('#e63946', 0.4), 2.25, 1.6, 0.05, false);
  ribbonL.geometry.translate(2.15, 0, 0); ribbonL.position.x = -4.4; ribbonR.geometry.translate(-2.15, 0, 0); ribbonR.position.x = 4.4;
  const closedTex = tex(512, 256, (cc, w, h) => { cc.fillStyle = '#d4101c'; cc.fillRect(0, 0, w, h); cc.fillStyle = '#fff'; cc.font = `900 76px ${FONT}`; cc.textAlign = 'center'; cc.textBaseline = 'middle'; cc.fillText('NOT YET', w / 2, 80); cc.fillText('OPEN', w / 2, 175); });
  const closed = new THREE.Group(); closed.position.set(2.6, DECK + 0.62, 18.2); g.add(closed);
  box(closed, 0.1, 1.1, 0.1, steel('#8a8f96'), 0, 0.55, 0, false); put(closed, new THREE.BoxGeometry(1.6, 0.8, 0.08), std('#ffffff', 0.5, 0, { map: closedTex }), 0, 1.3, 0);
  for (const [x, z] of [[0.8, 0.4], [-1.0, -0.2], [1.6, -0.6]]) { const co = new THREE.Group(); co.position.set(x, 0, z); closed.add(co); put(co, new THREE.ConeGeometry(0.3, 0.8, 16), std('#ff7a1a', 0.5), 0, 0.4, 0); put(co, new THREE.CylinderGeometry(0.31, 0.31, 0.1, 16), std('#ffffff', 0.5), 0, 0.5, 0, false); }

  return { g, land, traffic, piers, capBeams, deck, soil, soilMat, trail, trees, shrubs, flowers, cranes, gate, sign, ribbonL, ribbonR, closed, laneStrips, trailX, concrete };
}

/* ------------------------------------------------------------------ animals --- */

/** A stylised but properly proportioned quadruped facing +x on y = 0: chest, haunch, tapered neck, head with muzzle and
 *  ears, jointed legs (userData.legs: [{hip, knee}]), tail. Fur is a speckled map so it reads as fur, not plastic. */
const furMap = (base, spots) => tex(128, 128, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); const q = rng(3); for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${q() < 0.5 ? '255,235,200' : '40,24,12'},${0.05 + q() * 0.12})`; g.fillRect(q() * w, q() * h, 1.5, 4); } if (spots) for (let k = 0; k < 26; k++) { g.fillStyle = 'rgba(255,248,230,.55)'; g.beginPath(); g.ellipse(q() * w, q() * h, 4 + q() * 3, 3 + q() * 2, 0, 0, TAU); g.fill(); } }, { repeat: [2, 2] });
function quadruped({ body, back, belly, legL, bodyL, bodyH, neckL, headL, snout, earL, tailL, tailCol, stag = false, spots = false, rump = null }) {
  const a = new THREE.Group();
  const fur = (c, sp) => new THREE.MeshStandardMaterial({ color: '#ffffff', map: furMap(c, sp), roughness: 0.95 });
  const m = fur(body, spots), mb = std(belly, 0.95), mk = std(back, 0.95), dark = std('#241a12', 0.5), hoof = std('#17120e', 0.4);
  const bz = bodyH * 0.5, y0 = legL + bodyH * 0.5;
  // trunk: ribcage + belly + hindquarters, so the silhouette tapers like a real animal
  const rib = put(a, new THREE.SphereGeometry(1, 20, 14), m, bodyL * 0.12, y0, 0); rib.scale.set(bodyL * 0.42, bodyH * 0.55, bz * 0.8);
  const hind = put(a, new THREE.SphereGeometry(1, 20, 14), m, -bodyL * 0.24, y0 + bodyH * 0.04, 0); hind.scale.set(bodyL * 0.3, bodyH * 0.56, bz * 0.78);
  const chest = put(a, new THREE.SphereGeometry(1, 18, 12), m, bodyL * 0.34, y0 - bodyH * 0.02, 0); chest.scale.set(bodyL * 0.2, bodyH * 0.5, bz * 0.7);
  const bel = put(a, new THREE.SphereGeometry(1, 16, 10), mb, bodyL * 0.04, y0 - bodyH * 0.2, 0, false); bel.scale.set(bodyL * 0.46, bodyH * 0.32, bz * 0.7);
  const spine = put(a, new THREE.CapsuleGeometry(bodyH * 0.1, bodyL * 0.7, 4, 10).rotateZ(Math.PI / 2), mk, -bodyL * 0.02, y0 + bodyH * 0.46, 0, false); spine.scale.set(1, 1, 1.4);
  if (rump) { const r = put(a, new THREE.SphereGeometry(1, 14, 10), std(rump, 0.9), -bodyL * 0.43, y0 + bodyH * 0.12, 0, false); r.scale.set(bodyL * 0.07, bodyH * 0.3, bz * 0.5); }
  // neck: a tapered cone leaning up and forward from the shoulder
  const neck = new THREE.Group(); neck.position.set(bodyL * 0.38, y0 + bodyH * 0.25, 0); a.add(neck);
  const nk = put(neck, new THREE.CylinderGeometry(bodyH * 0.17, bodyH * 0.27, neckL, 12).translate(0, neckL / 2, 0), m, 0, 0, 0); nk.rotation.z = -0.95;
  const head = new THREE.Group(); head.position.set(Math.sin(0.95) * neckL, Math.cos(0.95) * neckL, 0); neck.add(head); head.rotation.z = -0.35;
  const skull = put(head, new THREE.SphereGeometry(1, 16, 12), m, 0, 0, 0); skull.scale.set(headL * 0.5, headL * 0.4, headL * 0.36);
  const muz = put(head, new THREE.CylinderGeometry(headL * 0.12, headL * 0.2, snout, 12).rotateZ(Math.PI / 2).translate(headL * 0.44 + snout * 0.3, -headL * 0.1, 0), mb); void muz;
  put(head, new THREE.SphereGeometry(headL * 0.075, 10, 8), dark, headL * 0.44 + snout * 0.62, -headL * 0.1, 0, false);
  for (const sd of [-1, 1]) {
    put(head, new THREE.SphereGeometry(headL * 0.06, 8, 8), dark, headL * 0.24, headL * 0.1, sd * headL * 0.3, false);
    const ear = put(head, new THREE.SphereGeometry(1, 12, 8), m, -headL * 0.12, headL * 0.46, sd * headL * 0.26, false); ear.scale.set(headL * 0.09, earL, headL * 0.2); ear.rotation.x = sd * 0.5; ear.rotation.z = 0.2;
    put(ear, new THREE.SphereGeometry(0.6, 8, 6), std('#e8c9ab', 0.9), 0.0, 0, sd * 0.45, false).scale.set(0.5, 0.9, 0.2);
    if (stag) {
      const ant = std('#e9dcc2', 0.75), main = new THREE.Group(); main.position.set(-headL * 0.1, headL * 0.36, sd * headL * 0.2); head.add(main); main.rotation.x = sd * 0.3;
      const beam = put(main, new THREE.CylinderGeometry(0.02, 0.035, 0.85, 7).translate(0, 0.42, 0), ant, 0, 0, 0, false); beam.rotation.z = 0.25;
      for (const [yy, ang, len] of [[0.25, -0.9, 0.34], [0.45, -0.8, 0.34], [0.65, -0.7, 0.28], [0.8, 0.5, 0.2]]) { const t = put(main, new THREE.CylinderGeometry(0.012, 0.024, len, 6).translate(0, len / 2, 0), ant, Math.sin(0.25) * yy, yy, 0, false); t.rotation.z = ang; }
    }
  }
  // legs: hip -> thigh cone -> knee -> shin -> hoof
  const legs = [], T = legL * 0.52, Sh = legL * 0.55;
  for (const [x, zs, front] of [[bodyL * 0.34, 1, true], [bodyL * 0.34, -1, true], [-bodyL * 0.3, 1, false], [-bodyL * 0.3, -1, false]]) {
    const hip = new THREE.Group(); hip.position.set(x, y0 - bodyH * 0.18, zs * bz * 0.5); a.add(hip);
    put(hip, new THREE.CylinderGeometry(bodyH * (front ? 0.13 : 0.17), bodyH * 0.075, T, 10).translate(0, -T / 2, 0), m);
    const knee = new THREE.Group(); knee.position.y = -T; hip.add(knee);
    put(knee, new THREE.CylinderGeometry(bodyH * 0.07, bodyH * 0.05, Sh, 8).translate(0, -Sh / 2, 0), mb);
    put(knee, new THREE.CylinderGeometry(bodyH * 0.055, bodyH * 0.07, legL * 0.1, 8).translate(0, -Sh - legL * 0.04, 0), hoof, 0, 0, 0, false);
    legs.push({ hip, knee, front });
  }
  const tl = new THREE.Group(); tl.position.set(-bodyL * 0.46, y0 + bodyH * 0.3, 0); a.add(tl);
  const tail = put(tl, new THREE.CapsuleGeometry(bodyH * (stag ? 0.07 : 0.12), tailL, 6, 10).translate(0, -tailL * 0.5, 0), std(tailCol, 0.95), 0, 0, 0, false); tail.rotation.z = stag ? 0.4 : 0.15;
  a.userData = { legs, neck, head, tail: tl };
  a.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return a;
}
export const buildDeer = () => quadruped({ body: '#a9693a', back: '#7d4a28', belly: '#efe2c9', legL: 1.15, bodyL: 1.7, bodyH: 0.7, neckL: 0.75, headL: 0.5, snout: 0.22, earL: 0.17, tailL: 0.18, tailCol: '#fff4e0', stag: true, spots: false, rump: '#fff1da' });
export const buildCoyote = () => quadruped({ body: '#a99373', back: '#5b4a38', belly: '#e0d3b8', legL: 0.62, bodyL: 1.05, bodyH: 0.42, neckL: 0.36, headL: 0.34, snout: 0.3, earL: 0.15, tailL: 0.5, tailCol: '#6a5a46' });
/** Walk cycle: phase in radians; diagonal pairs swing together, knees bend on the back-swing. */
export function walk(a, phase, amp = 0.6) {
  a.userData.legs.forEach((l, n) => {
    const ph = phase + (n === 1 || n === 2 ? Math.PI : 0), sw = Math.sin(ph) * amp * 0.75;
    l.hip.rotation.z = sw; l.knee.rotation.z = -Math.max(0, -Math.sin(ph + 0.6)) * amp * (l.front ? 1.3 : -1.0) * 0.9 - (l.front ? 0 : 0.05);
  });
  a.userData.head.rotation.z = -0.35 + Math.sin(phase * 2) * 0.04 * Math.min(1, amp * 2); a.userData.tail.rotation.z = Math.sin(phase * 0.8) * 0.12;
}
