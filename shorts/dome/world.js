/*
 * The places of "The Millennium Dome diamond raid", as toys: the Dome on the Greenwich peninsula (a white tent with
 * yellow masts), the Thames in front of it with a jetty and the gang's speedboat, tall towers across the water; the
 * vault inside (dark blue, spotlit cases, a false wall); and an office across London with a safe. The things of the
 * story: a yellow digger, the Millennium Star (a flawless pear-cut diamond) and the blue diamonds around it, a fake
 * with a tag on it, sledgehammers, a nail gun, smoke bombs, mops. No company names or logos; no real person.
 *
 * Units: a toy person is 0.7 tall. The Dome is at the origin; the vault inside is built apart at x 60, the office at
 * x 100, so each can be lit and framed on its own.
 */
import * as THREE from 'three';
import { TAU, add, decal, glass, lamp, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, tex, wood } from './real.js';
import { rng } from './common3d.js';

export const DOME_R = 7, DOME_H = 2.4;
/** Where the digger breaks in: the Dome's wall on the river side, east. */
export const BREACH = new THREE.Vector3(5.2, 0, 4.6);
export const RIVER_Z = 10;
export const JETTY = new THREE.Vector3(6.5, 0, RIVER_Z + 0.2);
export const VAULT = new THREE.Vector3(60, 0, 0);
export const OFFICE = new THREE.Vector3(100, 0, 0);

const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };

/* ------------------------------------------------------------- outside --- */

/** The peninsula: grass and paths, the Dome, its twelve yellow masts and their cables, the river wall. */
export function buildDome() {
  const g = new THREE.Group();
  const grass = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const n = noise(u, v, 5, 8); return [88 * (0.85 + n * 0.3), 150 * (0.9 + n * 0.2), 70 * (0.85 + n * 0.3)]; }), { repeat: [14, 14] });
  // Grass up to the river wall, not over the river.
  add(g, new THREE.PlaneGeometry(120, 70).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: grass, roughness: 0.95 }), [0, -0.01, RIVER_Z - 35], false);
  const paving = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 6) % 1 < 0.04 || (v * 6) % 1 < 0.04; const s = e ? 0.8 : 0.93 + noise(u, v, 3, 8) * 0.08; return [176 * s, 170 * s, 160 * s]; }), { repeat: [10, 10] });
  add(g, new THREE.RingGeometry(DOME_R - 0.1, DOME_R + 2.8, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paving, roughness: 0.85 }), [0, 0.002, 0], false);
  add(g, new THREE.PlaneGeometry(40, 2.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paving, roughness: 0.85 }), [0, 0.003, RIVER_Z - 1.3], false);
  // The canopy: a shallow dome of white fabric, its seams running from the top to the rim, a little scalloped.
  const fabric = tex(1024, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e4e2dc'; ctx.fillRect(0, 0, w, h);
    for (let k = 0; k < 72; k++) { ctx.fillStyle = 'rgba(160,160,150,0.35)'; ctx.fillRect((k * w) / 72, 0, 2, h); }
    for (let k = 1; k < 8; k++) { ctx.fillStyle = 'rgba(160,160,150,0.25)'; ctx.fillRect(0, (k * h) / 8, w, 2); }
  });
  const canopyGeo = new THREE.SphereGeometry(1, 96, 24, 0, TAU, 0, Math.PI / 2);
  { const p = canopyGeo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = Math.atan2(v.z, v.x); v.y *= 1 - 0.04 * Math.abs(Math.sin(a * 36)) * (1 - v.y); p.setXYZ(i, v.x, v.y, v.z); } canopyGeo.computeVertexNormals(); }
  const canopy = add(g, canopyGeo, new THREE.MeshPhysicalMaterial({ map: fabric, roughness: 0.55, sheen: 0.4, side: THREE.DoubleSide }), [0, 0, 0]);
  canopy.scale.set(DOME_R, DOME_H, DOME_R);
  // A band of glass doors and a low wall at its foot.
  add(g, new THREE.CylinderGeometry(DOME_R * 0.995, DOME_R * 0.995, 0.4, 96, 1, true), new THREE.MeshPhysicalMaterial({ color: '#2a3a48', roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide }), [0, 0.2, 0]);
  // Twelve yellow masts leaning out of the canopy, each held by cables.
  const yellow = paint('#f2c418', { rough: 0.35, coat: 0.5 });
  const cable = new THREE.MeshStandardMaterial({ color: '#d8d8d4', roughness: 0.5, metalness: 0.4 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + 0.13, r = DOME_R * 0.72;
    const base = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r);
    const top = new THREE.Vector3(Math.cos(a) * (r + 0.9), DOME_H * 2.1, Math.sin(a) * (r + 0.9));
    const mast = add(g, new THREE.CylinderGeometry(0.05, 0.07, base.distanceTo(top), 12), yellow, [0, 0, 0]);
    mast.position.copy(base).add(top).multiplyScalar(0.5);
    mast.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(base).normalize());
    for (const t of [-1, 1]) {
      const end = new THREE.Vector3(Math.cos(a + t * 0.22) * DOME_R * 0.45, DOME_H * 0.8, Math.sin(a + t * 0.22) * DOME_R * 0.45);
      const c = add(g, new THREE.CylinderGeometry(0.008, 0.008, top.distanceTo(end), 4), cable, [0, 0, 0], false);
      c.position.copy(top).add(end).multiplyScalar(0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(top).normalize());
    }
  }
  // The river wall, railings along it, lamp posts.
  add(g, new THREE.BoxGeometry(40, 0.5, 0.3), matte('#9a9488', 0.9), [0, -0.15, RIVER_Z]);
  for (let k = 0; k < 40; k++) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.3, 6), metal('#3a4a4a', 0.4), [-19.5 + k, 0.25, RIVER_Z - 0.1]);
  add(g, new THREE.CylinderGeometry(0.01, 0.01, 40, 6).rotateZ(Math.PI / 2), metal('#3a4a4a', 0.4), [0, 0.4, RIVER_Z - 0.1]);
  for (const x of [-6, -2, 2, 16]) { const p = group(g, [x, 0, RIVER_Z - 0.4]); add(p, new THREE.CylinderGeometry(0.02, 0.03, 1.1, 8), metal('#2a3a3a', 0.4), [0, 0.55, 0]); add(p, new THREE.SphereGeometry(0.045, 12, 8), lamp('#fff2c8', 0.5), [0, 1.12, 0]); }
  // The perimeter fence the digger comes through, on the east side.
  const fence = group(g, [BREACH.x + 2.4, 0, BREACH.z + 0.8]);
  fence.rotation.y = -0.9;
  for (let k = 0; k < 9; k++) add(fence, new THREE.CylinderGeometry(0.012, 0.012, 0.55, 6), metal('#5a6a6a', 0.4), [-2 + k * 0.5, 0.275, 0]);
  const mesh = add(fence, new THREE.PlaneGeometry(4, 0.5), new THREE.MeshStandardMaterial({ color: '#7a8a8a', metalness: 0.5, roughness: 0.4, transparent: true, opacity: 0.4, side: THREE.DoubleSide }), [0, 0.28, 0], false);
  g.fence = fence; g.fenceMesh = mesh;
  // The breach: dark torn opening and fabric flaps where the digger goes in.
  const hole = group(g, [BREACH.x, 0, BREACH.z]);
  hole.rotation.y = Math.atan2(BREACH.x, BREACH.z);
  add(hole, new THREE.PlaneGeometry(1.1, 0.9), matte('#0a0c10', 1), [0, 0.45, 0.04], false);
  for (const s of [-1, 1]) { const f = add(hole, new THREE.PlaneGeometry(0.4, 0.8), new THREE.MeshStandardMaterial({ color: '#e8e6de', roughness: 0.7, side: THREE.DoubleSide }), [s * 0.6, 0.45, 0.1], false); f.rotation.y = s * 0.9; }
  hole.visible = false;
  g.hole = hole;
  return g;
}

/** The Thames: moving water with ripples, out to the far bank with its tall towers. `flow(t)` moves it. */
export function buildRiver() {
  const g = new THREE.Group();
  const ripples = normalMap(256, (u, v) => noise(u, v, 5, 8) * 0.8 + Math.sin((u + v) * TAU * 6) * 0.05, 3, [16, 6]);
  const water = new THREE.MeshPhysicalMaterial({ color: '#2f4f58', roughness: 0.3, metalness: 0.05, clearcoat: 0.5, clearcoatRoughness: 0.25, normalMap: ripples, normalScale: new THREE.Vector2(0.5, 0.5) });
  add(g, new THREE.PlaneGeometry(120, 40).rotateX(-Math.PI / 2), water, [0, -0.35, RIVER_Z + 20], false);
  // The far bank: a quay, and a cluster of glass towers, one with a pyramid top.
  add(g, new THREE.BoxGeometry(120, 0.6, 6), matte('#8a8478', 0.9), [0, -0.1, RIVER_Z + 26]);
  const rand = rng(17);
  const towers = [[-8, 3.2, 1.6, 0], [-3, 5.6, 1.8, 1], [0.8, 4.4, 1.6, 0], [4.6, 3.8, 1.5, 0], [-12, 2.4, 2.2, 0], [9, 2.8, 2, 0]];
  towers.forEach(([x, h, w, pyramid]) => {
    const t = group(g, [x, 0, RIVER_Z + 28 + rand() * 2]);
    const facade = tex(128, 256, (ctx, cw, ch) => { ctx.fillStyle = '#9ab0c4'; ctx.fillRect(0, 0, cw, ch); for (let y = 0; y < ch; y += 8) { ctx.fillStyle = 'rgba(40,60,80,0.35)'; ctx.fillRect(0, y, cw, 2); } for (let x2 = 0; x2 < cw; x2 += 16) { ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(x2, 0, 2, ch); } });
    add(t, new THREE.BoxGeometry(w, h, w), new THREE.MeshPhysicalMaterial({ map: facade, roughness: 0.2, metalness: 0.5 }), [0, h / 2, 0]);
    if (pyramid) { add(t, new THREE.ConeGeometry(w * 0.72, w * 0.5, 4).rotateY(Math.PI / 4), metal('#c8ccd2', 0.25), [0, h + w * 0.25, 0]); add(t, new THREE.SphereGeometry(0.06, 8, 6), lamp('#ffffff', 2), [0, h + w * 0.52, 0]); }
  });
  return Object.assign(g, { flow(t) { ripples.offset.set(t * 0.01, t * 0.02); } });
}

/** A jetty: a little pier off the river wall with a ladder. */
export function buildJetty() {
  const g = new THREE.Group(); g.position.copy(JETTY);
  const deck = wood('#8a6a48', { repeat: [4, 1] });
  add(g, new THREE.BoxGeometry(0.7, 0.05, 1.6), deck, [0, -0.2, 0.8]);
  for (const [x, z] of [[-0.3, 0.2], [0.3, 0.2], [-0.3, 1.5], [0.3, 1.5]]) add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.8, 8), wood('#5a4430'), [x, -0.45, z]);
  return g;
}

/** The speedboat: a white hull with a blue stripe, a windscreen, an outboard. Faces +x. `bob(t)` rocks it. */
export function buildBoat() {
  const g = new THREE.Group(), hull = group(g);
  const shape = new THREE.Shape(); shape.moveTo(-0.55, -0.2); shape.lineTo(0.35, -0.2); shape.quadraticCurveTo(0.7, -0.2, 0.75, 0); shape.quadraticCurveTo(0.7, 0.2, 0.35, 0.2); shape.lineTo(-0.55, 0.2); shape.lineTo(-0.55, -0.2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 });
  geo.rotateX(Math.PI / 2).translate(0, 0.22, 0);
  add(hull, geo, paint('#f4f4f0', { rough: 0.25, coat: 0.9 }), [0, 0, 0]);
  add(hull, new THREE.BoxGeometry(1.25, 0.04, 0.42), paint('#2a5ab0', { rough: 0.3 }), [0.05, 0.12, 0]);
  add(hull, new THREE.BoxGeometry(0.06, 0.12, 0.34), glass('#1a2a38', 0.05), [0.12, 0.3, 0]).rotation.z = 0.5;
  add(hull, new THREE.BoxGeometry(0.4, 0.06, 0.3), matte('#c8b89a', 0.8), [-0.2, 0.25, 0]);
  add(hull, new THREE.BoxGeometry(0.1, 0.25, 0.1), plastic('#1a1a1a', 0.4), [-0.6, 0.18, 0]);
  return Object.assign(g, { bob(t) { hull.rotation.z = Math.sin(t * 1.7) * 0.03; hull.rotation.x = Math.sin(t * 1.3) * 0.04; hull.position.y = Math.sin(t * 2.1) * 0.015; } });
}

/** The digger: a yellow body and cab on big black wheels, a front bucket on two arms, a back arm folded. Faces +x.
 * `lift(p)` raises the front bucket (0 down, 1 up), `roll(d)` turns the wheels. */
export function buildDigger() {
  const g = new THREE.Group();
  const yellow = paint('#f2b818', { rough: 0.35, coat: 0.6, grime: 0.35 });
  const black = matte('#1a1a1a', 0.8);
  add(g, new THREE.BoxGeometry(0.9, 0.22, 0.42), yellow, [0, 0.3, 0]);
  add(g, new THREE.BoxGeometry(0.4, 0.2, 0.4), yellow, [-0.25, 0.5, 0]);
  const cab = group(g, [0.1, 0.42, 0]);
  add(cab, new THREE.BoxGeometry(0.34, 0.4, 0.36), glass('#24343e', 0.05), [0, 0.2, 0]);
  for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) add(cab, new THREE.BoxGeometry(0.03, 0.42, 0.03), yellow, [x, 0.2, z]);
  add(cab, new THREE.BoxGeometry(0.38, 0.03, 0.4), yellow, [0, 0.41, 0]);
  add(cab, new THREE.SphereGeometry(0.03, 10, 8), lamp('#ff9a2a', 2), [0, 0.45, 0]);
  const wheels = [];
  for (const [x, z, r] of [[0.3, 0.24, 0.16], [0.3, -0.24, 0.16], [-0.3, 0.24, 0.2], [-0.3, -0.24, 0.2]]) {
    const w = group(g, [x, r, z]);
    add(w, new THREE.CylinderGeometry(r, r, 0.12, 22).rotateX(Math.PI / 2), black);
    add(w, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.125, 14).rotateX(Math.PI / 2), yellow);
    wheels.push([w, r]);
  }
  // Front loader: two arms pivoting at the cab, the bucket on their ends.
  const loader = group(g, [0.2, 0.42, 0]);
  for (const s of [-1, 1]) add(loader, new THREE.BoxGeometry(0.55, 0.06, 0.05), yellow, [0.27, 0, s * 0.2]);
  const bucket = group(loader, [0.58, 0, 0]);
  add(bucket, new THREE.BoxGeometry(0.06, 0.22, 0.5), black, [0.04, -0.06, 0]);
  add(bucket, new THREE.BoxGeometry(0.2, 0.04, 0.5), black, [0.12, -0.17, 0]);
  for (let k = 0; k < 5; k++) add(bucket, new THREE.BoxGeometry(0.06, 0.02, 0.03), metal('#9a9a9a', 0.4), [0.24, -0.17, -0.2 + k * 0.1]);
  // Back arm, folded over the rear.
  const back = group(g, [-0.45, 0.42, 0]);
  add(back, new THREE.BoxGeometry(0.06, 0.5, 0.06), yellow, [-0.05, 0.22, 0]).rotation.z = 0.5;
  add(back, new THREE.BoxGeometry(0.05, 0.34, 0.05), yellow, [-0.22, 0.32, 0]).rotation.z = -0.9;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return Object.assign(g, {
    lift(p) { loader.rotation.z = -0.35 + 0.75 * p; bucket.rotation.z = 0.35 - 0.75 * p; },
    roll(d) { wheels.forEach(([w, r]) => { w.rotation.z = -d / r; }); },
  });
}

/* --------------------------------------------------------------- vault --- */

/** A diamond: a pear-shaped brilliant, faceted; `colour` for the blue ones. */
export function buildDiamond(size = 0.07, colour = '#ffffff') {
  const pts = [[0, -1], [0.55, -0.35], [0.62, 0], [0.5, 0.12], [0.25, 0.2], [0, 0.2]].map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.scale(size, size, size * 1.35);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z > 0) p.setX(i, p.getX(i) * (1 - 0.45 * Math.min(1, z / (size * 1.35)))); }
  geo.computeVertexNormals();
  const gem = new THREE.Mesh(geo.toNonIndexed(), new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0, metalness: 0.2, transmission: 0.6, thickness: size, ior: 2.4, iridescence: 1, iridescenceIOR: 2.0, clearcoat: 1, envMapIntensity: 4, emissive: colour === '#ffffff' ? '#cfe8ff' : '#3a6ad8', emissiveIntensity: 0.35, flatShading: true }));
  const glint = new THREE.PointLight(colour === '#ffffff' ? '#eaf6ff' : '#8ab8ff', 0.6, 0.6, 1.5); gem.add(glint);
  gem.geometry.computeVertexNormals();
  gem.castShadow = true;
  return gem;
}

/** A tie-on tag that says FAKE. */
export function buildTag() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.07, 0.036, 0.002), matte('#d8ccb0', 0.9), [0.06, -0.02, 0], false);
  const w = decal('FAKE', 0.068, 0.034, { colour: '#c4161c', font: '900 160px "Arial Rounded MT Bold", Arial, sans-serif' }); w.position.set(0.06, -0.02, 0.002); g.add(w);
  const back = w.clone(); back.position.z = -0.002; back.rotation.y = Math.PI; g.add(back);
  add(g, new THREE.CylinderGeometry(0.001, 0.001, 0.05, 4).rotateZ(Math.PI / 2.6), matte('#c8a050', 0.8), [0.015, -0.005, 0], false);
  return g;
}

/** A display case: a plinth, a glass box, a spotlight from above; the diamond on a little stand. `crack(p)` cracks it. */
function displayCase(parent, at, big = true) {
  const g = group(parent, at);
  const W = big ? 0.42 : 0.26, H = big ? 0.42 : 0.3;
  add(g, new THREE.BoxGeometry(W, 0.55, W), paint('#141a2a', { rough: 0.4 }), [0, 0.275, 0]);
  add(g, new THREE.BoxGeometry(W * 0.9, 0.01, W * 0.9), matte('#1e2a4a', 0.5), [0, 0.555, 0], false);
  const glassBox = add(g, new THREE.BoxGeometry(W * 0.92, H, W * 0.92), new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', roughness: 0.02, transmission: 0.9, thickness: 0.01, transparent: true, opacity: 0.35, depthWrite: false }), [0, 0.55 + H / 2, 0], false);
  const cracks = tex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h); ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 2;
    const rand = rng(41);
    for (let k = 0; k < 14; k++) { ctx.beginPath(); ctx.moveTo(w / 2, h / 2); let x = w / 2, y = h / 2; const a = (k / 14) * TAU; for (let s = 0; s < 6; s++) { x += Math.cos(a + (rand() - 0.5) * 0.6) * 22; y += Math.sin(a + (rand() - 0.5) * 0.6) * 22; ctx.lineTo(x, y); } ctx.stroke(); }
    for (let r = 1; r < 4; r++) { ctx.beginPath(); ctx.arc(w / 2, h / 2, r * 28, 0, TAU); ctx.stroke(); }
  });
  cracks.wrapS = cracks.wrapT = THREE.ClampToEdgeWrapping;
  const crackFront = add(g, new THREE.PlaneGeometry(W * 0.92, H), new THREE.MeshBasicMaterial({ map: cracks, transparent: true, opacity: 0, depthWrite: false }), [0, 0.55 + H / 2, W * 0.46 + 0.002], false);
  add(g, new THREE.CylinderGeometry(0.012, 0.02, 0.06, 12), metal('#c8ccd2', 0.2), [0, 0.59, 0]);
  const spot = new THREE.SpotLight('#eaf2ff', big ? 16 : 7, 3.5, 0.45, 0.5, 1.0); spot.position.set(0, 2.2, 0.4); spot.target.position.set(0, 0.6, 0); g.add(spot, spot.target);
  return Object.assign(g, { gemAt: new THREE.Vector3(0, 0.66, 0), crack(p) { crackFront.material.opacity = p; glassBox.material.opacity = 0.35 + 0.3 * p; } });
}

/** The vault: a dark blue room, a starry ceiling, the big case in the middle, smaller cases round it, the false wall. */
export function buildVault() {
  const g = group(null, VAULT.toArray());
  const floor = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.85 + noise(u, v, 4, 8) * 0.2; return [26 * s, 30 * s, 46 * s]; }), { repeat: [4, 4] });
  add(g, new THREE.PlaneGeometry(9, 8).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: floor, roughness: 0.25, clearcoat: 0.8 }), [0, 0, 0], false);
  const wall = matte('#24345e', 0.85);
  add(g, new THREE.PlaneGeometry(9, 2.6), wall, [0, 1.3, -3.2], false);
  for (const s of [-1, 1]) add(g, new THREE.PlaneGeometry(8, 2.6).rotateY(-s * Math.PI / 2), wall, [s * 4.5, 1.3, 0.8], false);
  add(g, new THREE.PlaneGeometry(9, 2.6).rotateY(Math.PI), wall, [0, 1.3, 4.8], false);
  const stars = tex(512, 512, (ctx, w, h) => { ctx.fillStyle = '#0a1024'; ctx.fillRect(0, 0, w, h); const rand = rng(5); for (let k = 0; k < 400; k++) { ctx.fillStyle = `rgba(200,220,255,${0.3 + rand() * 0.7})`; ctx.fillRect(rand() * w, rand() * h, 2, 2); } });
  add(g, new THREE.PlaneGeometry(9, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: stars }), [0, 2.6, 0.8], false);
  // The breach wall at the back: a panel that bursts inward (see `burst`).
  const panel = group(g, [0, 0, -3.18]);
  const plate = add(panel, new THREE.BoxGeometry(1.4, 1.2, 0.06), paint('#24304e', { rough: 0.5 }), [0, 0.6, 0]);
  const shards = Array.from({ length: 10 }, (_, k) => { const s = add(g, new THREE.BoxGeometry(0.2, 0.18, 0.04), paint('#24304e', { rough: 0.5 }), [0, 0, 0]); s.userData.dir = new THREE.Vector3((k % 5 - 2) * 0.3, 0.3 + (k % 3) * 0.2, 1); s.visible = false; return s; });
  const light = add(panel, new THREE.PlaneGeometry(1.3, 1.1), new THREE.MeshBasicMaterial({ color: '#fff6e0', transparent: true, opacity: 0 }), [0, 0.6, -0.04], false);
  const big = displayCase(g, [0, 0, -0.3], true);
  const smalls = [[-1.6, -1.2], [1.6, -1.2], [-2.2, 0.6], [2.2, 0.6]].map(([x, z]) => displayCase(g, [x, 0, z], false));
  // The false wall on the left: a plain panel; behind it the space where the officers wait.
  const falseWall = add(g, new THREE.BoxGeometry(0.06, 1.8, 2.2), matte('#1a2440', 0.85), [-3.3, 0.9, 1.6]);
  // A sign by the case, a rope barrier, a CCTV camera on the wall.
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.02, 0.025, 0.4, 12), metal('#d8b04a', 0.3), [s * 0.6, 0.2, 0.6]);
  const rope = add(g, new THREE.TorusGeometry(0.6, 0.012, 6, 24, Math.PI), new THREE.MeshStandardMaterial({ color: '#8a1a2a', roughness: 0.6 }), [0, 0.38, 0.6], false); rope.rotation.z = Math.PI;
  const cctv = group(g, [3.8, 2.2, -3.0]);
  add(cctv, new THREE.BoxGeometry(0.2, 0.08, 0.08), plastic('#e8e8e8', 0.4), [0, 0, 0.1]).rotation.y = -0.6;
  add(cctv, new THREE.SphereGeometry(0.01, 6, 4), lamp('#ff2a2a', 2), [0.05, 0.03, 0.15]);
  for (const x of [-3, 0, 3]) for (const z of [-1.5, 2]) { const l = new THREE.PointLight('#7a9ae8', 1.4, 5, 1.2); l.position.set(x, 2.2, z); g.add(l); }
  return Object.assign(g, {
    big, smalls, falseWall,
    /** The digger coming through the back wall: p 0 intact, then the plate bursts in and the shards fly. */
    burst(p) {
      plate.visible = p <= 0.05; light.material.opacity = p > 0.05 ? 0.9 : 0;
      shards.forEach((s, k) => { s.visible = p > 0.05 && p < 1; const q = Math.min(1, (p - 0.05) * 1.6); s.position.set(s.userData.dir.x * q * 1.6 + ((k % 5) - 2) * 0.25, Math.max(0.03, 0.4 + (k % 3) * 0.25 + s.userData.dir.y * q - 1.4 * q * q), -3.1 + s.userData.dir.z * q * 1.8); s.rotation.set(q * 5 + k, q * 3, q * 4); });
    },
  });
}

/** Smoke: soft grey puffs that billow out from a point and rise. `puff(t0, t)` lays them out, or hides them. */
export function buildSmoke(n = 24) {
  const g = new THREE.Group(), rand = rng(23);
  const puffs = Array.from({ length: n }, () => {
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 2), new THREE.MeshStandardMaterial({ color: '#c8ccd2', roughness: 1, transparent: true, opacity: 0.6, depthWrite: false }));
    m.userData = { dir: new THREE.Vector3(rand() - 0.5, rand() * 0.5, rand() - 0.5).normalize(), delay: rand() * 0.8, s: 0.6 + rand() * 0.8 };
    g.add(m); return m;
  });
  return Object.assign(g, {
    puff(age) {
      g.visible = age > 0;
      puffs.forEach((m) => { const a = Math.max(0, age - m.userData.delay); m.visible = a > 0; m.position.copy(m.userData.dir).multiplyScalar(1.2 * (1 - Math.exp(-a * 1.2))).add(new THREE.Vector3(0, a * 0.15, 0)); m.scale.setScalar(m.userData.s * (0.4 + Math.min(1.6, a * 0.8))); m.material.opacity = 0.55 * Math.min(1, a * 3) * Math.max(0.2, 1 - a * 0.12); });
    },
  });
}

/** A sledgehammer, a nail gun, a smoke grenade, a mop and bucket: the props of the story. */
export function buildHammer() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.01, 0.012, 0.4, 8), wood('#b88a5a'), [0, -0.2, 0]);
  add(g, new THREE.BoxGeometry(0.1, 0.05, 0.05), metal('#5a5e66', 0.4), [0, -0.4, 0]);
  return g;
}
export function buildNailGun() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.16, 0.05, 0.04), plastic('#e86a1a', 0.4), [0.03, 0, 0]);
  add(g, new THREE.BoxGeometry(0.04, 0.08, 0.035), plastic('#1a1a1a', 0.5), [-0.02, -0.05, 0]);
  add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.05, 8).rotateZ(Math.PI / 2), metal('#9a9a9a', 0.3), [0.13, -0.01, 0]);
  return g;
}
export function buildGrenade() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.08, 14), paint('#4a5a3a', { rough: 0.6 }), [0, 0, 0]);
  add(g, new THREE.CylinderGeometry(0.01, 0.01, 0.02, 8), metal('#9a9a9a', 0.3), [0, 0.05, 0]);
  return g;
}
export function buildMop() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.6, 8), plastic('#3a7ad8', 0.4), [0, 0, 0]);
  const head = group(g, [0, -0.32, 0]);
  for (let k = 0; k < 9; k++) add(head, new THREE.CylinderGeometry(0.01, 0.006, 0.08, 6), matte('#ece8d8', 0.9), [Math.cos(k * 0.7) * 0.025, -0.03, Math.sin(k * 0.7) * 0.025]);
  return g;
}
export function buildBucket() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.07, 0.055, 0.12, 18, 1, true), plastic('#f2c418', 0.4), [0, 0.06, 0]);
  add(g, new THREE.CircleGeometry(0.055, 18).rotateX(-Math.PI / 2), plastic('#f2c418', 0.4), [0, 0.002, 0]);
  add(g, new THREE.CircleGeometry(0.066, 18).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#6a9ab0', roughness: 0.1, transparent: true, opacity: 0.8 }), [0, 0.1, 0], false);
  return g;
}

/* -------------------------------------------------------------- office --- */

/** An office across London: a window on the skyline, a desk, and a wall safe with the real diamond in it. */
export function buildOffice() {
  const g = group(null, OFFICE.toArray());
  const carpet = tex(128, 128, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.85 + noise(u, v, 5, 16) * 0.25; return [60 * s, 70 * s, 86 * s]; }), { repeat: [6, 6] });
  add(g, new THREE.PlaneGeometry(6, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: carpet, roughness: 1 }), [0, 0, 0], false);
  const wall = matte('#cfc6b4', 0.9);
  add(g, new THREE.PlaneGeometry(6, 2.4), wall, [0, 1.2, -2], false);
  for (const s of [-1, 1]) add(g, new THREE.PlaneGeometry(5, 2.4).rotateY(-s * Math.PI / 2), wall, [s * 3, 1.2, 0.5], false);
  add(g, new THREE.PlaneGeometry(6, 5).rotateX(Math.PI / 2), matte('#f4f2ec', 0.9), [0, 2.4, 0.5], false);
  // The window: the London skyline at dusk, the Dome far off on the river.
  const view = tex(512, 256, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#6a8ac8'); sky.addColorStop(1, '#f4c89a'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    const rand = rng(8); ctx.fillStyle = '#3a4258';
    for (let x = 0; x < w; x += 14) { const bh = 40 + rand() * 110; ctx.fillRect(x, h - bh, 12, bh); }
    ctx.fillStyle = '#f6f4ee'; ctx.beginPath(); ctx.ellipse(w * 0.72, h - 30, 40, 18, 0, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = '#f2c418'; ctx.lineWidth = 2; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(w * 0.72 - 30 + k * 12, h - 36); ctx.lineTo(w * 0.72 - 34 + k * 13, h - 62); ctx.stroke(); }
  });
  add(g, new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshBasicMaterial({ map: view }), [-1.2, 1.25, -1.99], false);
  for (const [x, y, w, h] of [[-1.2, 1.86, 2.5, 0.05], [-1.2, 0.64, 2.5, 0.05], [-2.43, 1.25, 0.05, 1.25], [0.03, 1.25, 0.05, 1.25], [-1.2, 1.25, 0.04, 1.2]]) add(g, new THREE.BoxGeometry(w, h, 0.05), metal('#3a3e46', 0.4), [x, y, -1.97]);
  // The desk and its chair, a lamp, papers.
  const desk = group(g, [-1.0, 0, -0.6]);
  add(desk, new THREE.BoxGeometry(1.0, 0.03, 0.5), wood('#5a3a22', { repeat: [2, 1] }), [0, 0.36, 0]);
  for (const s of [-1, 1]) add(desk, new THREE.BoxGeometry(0.04, 0.36, 0.46), wood('#4a3020'), [s * 0.47, 0.18, 0]);
  add(desk, new THREE.BoxGeometry(0.2, 0.004, 0.28), matte('#f6f2e6', 0.9), [0.2, 0.38, 0.02], false);
  // The wall safe, its door swung open; inside, a velvet cushion and the diamond.
  const safe = group(g, [1.4, 0.9, -1.95]);
  // Hollow: a back plate, four thick sides round the opening, a soft dark lining.
  add(safe, new THREE.BoxGeometry(0.62, 0.62, 0.02), metal('#5a5e66', 0.35), [0, 0, 0.01]);
  for (const [x, y, w, h] of [[0, 0.28, 0.62, 0.06], [0, -0.28, 0.62, 0.06], [-0.28, 0, 0.06, 0.5], [0.28, 0, 0.06, 0.5]]) add(safe, new THREE.BoxGeometry(w, h, 0.12), metal('#5a5e66', 0.35), [x, y, 0.06]);
  add(safe, new THREE.BoxGeometry(0.5, 0.5, 0.004), matte('#2a2430', 0.9), [0, 0, 0.022], false);
  add(safe, new THREE.BoxGeometry(0.3, 0.06, 0.08), new THREE.MeshPhysicalMaterial({ color: '#7a1a2a', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#ff8aa0') }), [0, -0.18, 0.07]);
  const hinge = group(safe, [0.31, 0, 0.12]);
  const door = group(hinge, [-0.31, 0, 0]);
  add(door, new THREE.BoxGeometry(0.62, 0.62, 0.06), metal('#6a6e76', 0.3), [0, 0, 0.03]);
  add(door, new THREE.CylinderGeometry(0.07, 0.07, 0.03, 24).rotateX(Math.PI / 2), metal('#c8ccd2', 0.2), [0, 0, 0.075]);
  for (let k = 0; k < 4; k++) add(door, new THREE.BoxGeometry(0.012, 0.09, 0.012), metal('#c8ccd2', 0.2), [Math.cos(k * Math.PI / 2) * 0.05, Math.sin(k * Math.PI / 2) * 0.05, 0.09]).rotation.z = k * Math.PI / 2;
  const glowLight = new THREE.PointLight('#eaf2ff', 1.5, 1.2, 1.5); glowLight.position.set(0, 0, 0.3); safe.add(glowLight);
  const lampL = new THREE.PointLight('#ffe2b0', 0.8, 5, 1.5); lampL.position.set(0, 2.1, 0.5); g.add(lampL);
  return Object.assign(g, { safe, gemAt: new THREE.Vector3(1.4, 0.9 - 0.12, -1.95 + 0.03), open(a) { hinge.rotation.y = a; } });
}

/** A burst of little stars, for a reveal. `burst(p)` throws them out and fades them. */
export function buildSparkle(n = 16) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    // Glints: thin four-pointed stars, white with a little blue.
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.012).scale(0.35, 1.6, 0.35), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#d8ecff', emissiveIntensity: 3, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p, r = 0.3) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(r * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}
