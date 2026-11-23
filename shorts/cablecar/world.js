/*
 * The world of "The £60 million cable car": the Thames at North Greenwich on a sunny day. The river runs along x;
 * the cable car crosses it along z, from the Greenwich station by the O2 (south, -z) to the Royal Docks station
 * (north, +z), over two tall twisted white towers. Canary Wharf's towers rise to the west across the river; the O2's
 * white dome with its yellow masts sits west of the Greenwich station. Metres; water at y 0.
 */
import * as THREE from 'three';
import { add, makeNoise, noise, normalMap, once, pixels, tex, turned } from './real.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export const RIVER = { z0: -150, z1: 150 };
export const LINE_X = [-6, 6];                       // the two cable lines: out (north) on -6, back (south) on +6
export const TOWER_Z = [-175, 175], TOWER_H = 90;
export const STATION_Z = [-262, 262];
export const O2 = V(-260, 0, -330);
export const WHARF = V(-620, 0, 260);

/** The cable's path for a line: from the Greenwich station up over both towers, sagging over the river, down to the docks. */
export function cableCurve(x) {
  return new THREE.CatmullRomCurve3([
    V(x, 9, STATION_Z[0] - 6), V(x, 10, STATION_Z[0] + 8), V(x, 52, -222), V(x, TOWER_H, TOWER_Z[0]), V(x, 74, -90),
    V(x, 64, 0), V(x, 74, 90), V(x, TOWER_H, TOWER_Z[1]), V(x, 52, 222), V(x, 10, STATION_Z[1] - 8), V(x, 9, STATION_Z[1] + 6),
  ], false, 'catmullrom', 0.5);
}

const white = () => once('white', () => new THREE.MeshStandardMaterial({ color: '#e9e6df', roughness: 0.55, metalness: 0.05 }));
const steel = () => once('steel', () => new THREE.MeshStandardMaterial({ color: '#4a5058', roughness: 0.4, metalness: 0.6 }));
const glassMat = () => once('glass', () => new THREE.MeshPhysicalMaterial({ color: '#7fb3d0', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.32, clearcoat: 0.3, envMapIntensity: 0.5, depthWrite: false, side: THREE.DoubleSide }));

/** A tower: six white tubes twisting up from a wide base to a narrow top, rings between them, a cross-arm with sheaves. */
export function buildTower() {
  const g = new THREE.Group();
  const legs = 6, segs = 24;
  for (let k = 0; k < legs; k++) {
    const pts = [];
    for (let j = 0; j <= segs; j++) {
      const q = j / segs, r = 11 * (1 - q) + 2.6 * q, a = (k / legs) * TAU + q * Math.PI * 0.9;
      pts.push(V(Math.cos(a) * r, q * (TOWER_H - 6), Math.sin(a) * r));
    }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.55, 8), white());
  }
  for (let j = 1; j < 7; j++) { const q = j / 7, r = 11 * (1 - q) + 2.6 * q; add(g, new THREE.TorusGeometry(r, 0.3, 6, 32).rotateX(Math.PI / 2), white(), [0, q * (TOWER_H - 6), 0]); }
  add(g, new THREE.CylinderGeometry(13, 14, 2, 24), new THREE.MeshStandardMaterial({ color: '#b8b2a6', roughness: 0.85 }), [0, 1, 0]);
  // The head: a cross-arm along x carrying both lines, a sheave wheel at each end.
  add(g, new THREE.BoxGeometry(18, 2.2, 3), white(), [0, TOWER_H - 5, 0]);
  for (const x of LINE_X) add(g, new THREE.CylinderGeometry(2.2, 2.2, 0.8, 24).rotateZ(Math.PI / 2), steel(), [x, TOWER_H - 3.6, 0]);
  return g;
}

/** A station: a low glass-and-steel hall the cabins glide through, with a curving roof, and ticket gates at the front. */
export function buildStation(facing = 1) {
  const g = new THREE.Group();
  const glass = glassMat();
  add(g, new THREE.BoxGeometry(34, 0.3, 40), new THREE.MeshStandardMaterial({ color: '#9ea3a8', roughness: 0.8 }), [0, 0.15, 0]);   // floor, flush with the plaza
  const roofShape = new THREE.Shape(); roofShape.moveTo(-17, 0); roofShape.quadraticCurveTo(0, 9, 17, 0); roofShape.lineTo(17, 0.6); roofShape.quadraticCurveTo(0, 9.6, -17, 0.6);
  const roof = add(g, new THREE.ExtrudeGeometry(roofShape, { depth: 40, bevelEnabled: false }), white(), [0, 13, -20]);
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.4, 12.7, 40), glass, [sx * 16.8, 6.65, 0], false);
  for (let z = -18; z <= 18; z += 6) for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.5, 13, 0.5), white(), [sx * 16.8, 6.5, z]);
  // The bullwheel inside, where cabins turn round.
  add(g, new THREE.CylinderGeometry(7, 7, 0.8, 32), steel(), [0, 10.5, facing * 10]);
  // Ticket gates and a card reader at the front (the land side).
  const front = -facing * 20;
  for (let k = 0; k < 5; k++) {
    add(g, new THREE.BoxGeometry(0.4, 1.1, 1.6), new THREE.MeshStandardMaterial({ color: '#8f989f', roughness: 0.35, metalness: 0.5 }), [-6 + k * 3, 0.85, front - facing * 1.5]);
    add(g, new THREE.BoxGeometry(0.3, 0.12, 0.36), new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.4 }), [-6 + k * 3, 1.46, front - facing * 1.0]);
  }
  // A paved plaza in front, and a big sign over the entrance.
  const paving = tex(512, 512, (c, w, h) => { c.fillStyle = '#9c9286'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 128 + ((x * 37 + y * 53) % 5) * 6; c.fillStyle = `rgb(${v + 22},${v + 12},${v})`; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } });
  paving.wrapS = paving.wrapT = THREE.RepeatWrapping; paving.repeat.set(11, 8.5);
  add(g, new THREE.BoxGeometry(44, 0.3, 34), new THREE.MeshStandardMaterial({ map: paving, roughness: 0.85 }), [0, 0.15, front - facing * 17], false).receiveShadow = true;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 2.6), new THREE.MeshStandardMaterial({ roughness: 0.5, map: tex(1024, 190, (c, w, h) => { c.fillStyle = '#1d3557'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.font = '900 120px Arial Black, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CABLE CAR', w / 2, h / 2 + 6); }) }));
  sign.position.set(0, 9, front - facing * 0.3); if (facing > 0) sign.rotation.y = Math.PI; g.add(sign);
  // Glass paddles on each gate, so they read as ticket barriers.
  for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.05, 0.7, 0.6), glass, [-6 + k * 3 + sx * 0.6, 0.95, front - facing * 1.5], false);
  void roof;
  return Object.assign(g, { gateX: (k) => -6 + k * 3, gateZ: front - facing * 1.5 });
}

/** A cabin: a rounded glass pod with a coloured roof and floor band, on a hanger arm up to its grip on the cable. */
export function buildCabin(colour) {
  const g = new THREE.Group();                // origin = the grip on the cable
  const swing = new THREE.Group(); g.add(swing);
  const roofM = new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.35, clearcoat: 0.4 });
  add(swing, new THREE.CylinderGeometry(0.12, 0.12, 4.2, 8), steel(), [0, -2.1, 0]);
  add(swing, new THREE.BoxGeometry(0.5, 0.5, 1.2), steel(), [0, -0.2, 0]);
  const pod = new THREE.Group(); pod.position.y = -6.2; swing.add(pod);
  const shell = add(pod, new THREE.SphereGeometry(1.9, 28, 18), glassMat(), [0, 0, 0], false); shell.scale.set(1, 1.0, 1.25);
  const cap = add(pod, new THREE.SphereGeometry(1.95, 28, 10, 0, TAU, 0, Math.PI * 0.32), roofM, [0, 0.05, 0]); cap.scale.set(1, 1.0, 1.27);
  const base = add(pod, new THREE.SphereGeometry(1.95, 28, 10, 0, TAU, Math.PI * 0.68, Math.PI * 0.32), roofM, [0, -0.05, 0]); base.scale.set(1, 1.0, 1.27);
  add(pod, new THREE.TorusGeometry(1.9, 0.07, 6, 32).rotateX(Math.PI / 2), roofM, [0, -0.55, 0]).scale.set(1, 1.25, 1);
  add(pod, new THREE.BoxGeometry(2.6, 0.18, 3.6), new THREE.MeshStandardMaterial({ color: '#5a6068', roughness: 0.7 }), [0, -0.95, 0]);
  for (const sz of [-1, 1]) add(pod, new THREE.BoxGeometry(2.4, 0.45, 0.6), new THREE.MeshStandardMaterial({ color: '#3a4048', roughness: 0.7 }), [0, -0.68, sz * 1.25]);
  // Riders: up to four simple people on the benches; `suit` is the commuter's seat.
  const people = new THREE.Group(); pod.add(people);
  const mk = (x, z, shirt) => {
    const p = new THREE.Group(); p.position.set(x, -0.45, z); people.add(p);
    add(p, new THREE.CapsuleGeometry(0.22, 0.45, 6, 12), new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.6 }), [0, 0.3, 0]);
    add(p, new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshStandardMaterial({ color: ['#f1c7a0', '#c98b62', '#8a5a3a', '#e8b48f'][Math.floor(Math.abs(x * 7 + z * 3)) % 4], roughness: 0.6 }), [0, 0.92, 0]);
    const arm = new THREE.Group(); arm.position.set(0.24, 0.55, 0); p.add(arm);
    add(arm, new THREE.CapsuleGeometry(0.07, 0.4, 4, 8).translate(0, 0.25, 0), new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.6 }));
    return Object.assign(p, { arm });
  };
  const suit = mk(0.45, -1.05, '#26304a');
  add(suit, new THREE.BoxGeometry(0.1, 0.4, 0.05), new THREE.MeshStandardMaterial({ color: '#c8261e' }), [0, 0.45, 0.21]);   // a red tie
  add(suit, new THREE.BoxGeometry(0.55, 0.4, 0.15), new THREE.MeshStandardMaterial({ color: '#4a2c18', roughness: 0.5 }), [0.35, -0.1, 0.2]); // briefcase
  const tourists = [mk(-0.6, 1.05, '#e63946'), mk(0.6, 1.05, '#ffd23a'), mk(-0.6, -1.05, '#2a9d8f')];
  return Object.assign(g, { swing, pod, suit, tourists, shell, roofM });
}

/** The O2: a vast white dome, seamed, with twelve yellow masts leaning out through it. */
export function buildO2() {
  const g = new THREE.Group(); g.position.copy(O2);
  const seams = tex(1024, 256, (c, w, h) => { c.fillStyle = '#efece6'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(150,140,125,.55)'; c.lineWidth = 3; for (let x = 0; x < w; x += w / 72) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } for (let y = 0; y < h; y += h / 6) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } });
  const dome = add(g, new THREE.SphereGeometry(120, 72, 24, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ map: seams, roughness: 0.75 }));
  dome.scale.y = 0.36;
  const yellow = new THREE.MeshStandardMaterial({ color: '#f2c200', roughness: 0.45, metalness: 0.2 });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU + 0.13, r = 72;
    const mast = add(g, new THREE.CylinderGeometry(0.9, 1.2, 100, 10), yellow, [Math.cos(a) * r, 46, Math.sin(a) * r]);
    mast.rotation.set(Math.sin(a) * 0.18, 0, -Math.cos(a) * 0.18);
    for (let j = 0; j < 4; j++) add(g, new THREE.CylinderGeometry(0.06, 0.06, 60, 4), steel(), [Math.cos(a) * (r - 20), 52, Math.sin(a) * (r - 20)]).rotation.set(Math.sin(a + j) * 0.9, 0, -Math.cos(a + j) * 0.9);
  }
  return g;
}

/** A glass tower's facade. */
function facade(base, glass, rows, seedN) {
  return once(`fac|${base}|${glass}|${rows}|${seedN}`, () => {
    const b = new THREE.Color(base), gl = new THREE.Color(glass), n = makeNoise(seedN);
    return new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.2, map: tex(256, 512, (c, w, h) => pixels(c, w, h, (u, v) => {
      const cu = (u * 8) % 1, cv = (v * rows) % 1, win = cu > 0.12 && cu < 0.88 && cv > 0.18 && cv < 0.9;
      if (!win) return [b.r * 255, b.g * 255, b.b * 255];
      const k = 0.75 + n(Math.floor(u * 8) * 0.3, Math.floor(v * rows) * 0.2, 2, 8) * 0.4 + (1 - v) * 0.2;
      return [gl.r * 255 * k, gl.g * 255 * k, gl.b * 255 * k];
    })) });
  });
}

/** The land both sides, the river, the Royal Docks basin, Canary Wharf, low city blocks, trees and the river walls. */
export function buildLand() {
  const g = new THREE.Group();
  const wn = normalMap(256, (u, v) => noise(u * 2, v * 2, 5, 8), 3, [40, 40]);
  const water = new THREE.MeshPhysicalMaterial({ color: '#1f5f86', roughness: 0.45, metalness: 0, envMapIntensity: 0.45, specularIntensity: 0.4, normalMap: wn, normalScale: new THREE.Vector2(0.18, 0.18) });
  add(g, new THREE.PlaneGeometry(6000, RIVER.z1 - RIVER.z0 + 20).rotateX(-Math.PI / 2), water, [0, 0, 0], false).receiveShadow = true;
  const grass = new THREE.MeshStandardMaterial({ color: '#4f8238', roughness: 0.95 });
  const paving = new THREE.MeshStandardMaterial({ color: '#b9ab92', roughness: 0.9 });
  for (const sz of [-1, 1]) {
    const z0 = sz < 0 ? RIVER.z0 : RIVER.z1;
    add(g, new THREE.BoxGeometry(6000, 6, 3000), grass, [0, -1.5, z0 + sz * 1500], false).receiveShadow = true;
    add(g, new THREE.BoxGeometry(6000, 0.4, 24), paving, [0, 1.7, z0 + sz * 12], false).receiveShadow = true;   // the riverside walk
    add(g, new THREE.BoxGeometry(6000, 4, 1.2), new THREE.MeshStandardMaterial({ color: '#8f8676', roughness: 0.9 }), [0, -0.5, z0], false);
  }
  // The Royal Docks: a long basin of water north of the station.
  add(g, new THREE.PlaneGeometry(900, 110).rotateX(-Math.PI / 2), water, [250, 1.65, 380], false);
  // Canary Wharf: a cluster of glass towers, the tallest square with a pyramid top.
  const w = new THREE.Group(); w.position.copy(WHARF); g.add(w);
  seed = 21;
  const towers = [[0, 0, 22, 235, '#c9ced4', '#7f99b8', true], [-55, -40, 26, 200, '#b8c2cc', '#5f7f9f'], [50, -45, 24, 200, '#d4d0c8', '#6a86a3'], [-30, 60, 20, 150, '#9fb0bf', '#4f6f8f'], [60, 50, 22, 165, '#c4c9cf', '#7a94b0'], [-90, 20, 18, 120, '#e0dbd2', '#86a0bb'], [100, 0, 18, 140, '#aeb9c4', '#58789a']];
  for (const [x, z, s, h, base, gl, pyr] of towers) {
    add(w, new THREE.BoxGeometry(s * 2, h, s * 2), facade(base, gl, Math.round(h / 4), Math.floor(x + z + h)), [x, h / 2, z]);
    if (pyr) add(w, new THREE.ConeGeometry(s * 1.41, 22, 4), new THREE.MeshStandardMaterial({ color: '#d8dde2', roughness: 0.35, metalness: 0.5 }), [x, h + 11, z]).rotation.y = Math.PI / 4;
  }
  // Low city blocks and trees along both banks, kept clear of the cable and the O2.
  const blockCols = [['#c9b48e', '#6d87a3'], ['#b8664a', '#7c96b2'], ['#e7dccb', '#8aa0b8'], ['#5b6f86', '#9ab8d8'], ['#d8cdb8', '#7d93ad']];
  for (let k = 0; k < 70; k++) {
    const sz = k % 2 ? 1 : -1, x = -900 + rnd() * 1800, z = sz * (210 + rnd() * 500);
    if (Math.abs(x) < 50 && Math.abs(z) < 320) continue;
    if (Math.hypot(x - O2.x, z - O2.z) < 150 || Math.hypot(x - WHARF.x, z - WHARF.z) < 150) continue;
    if (z > 320 && z < 440 && x > -200 && x < 700) continue;   // the docks
    const [base, gl] = blockCols[Math.floor(rnd() * blockCols.length)], h = 14 + rnd() * 40, s = 14 + rnd() * 18;
    add(g, new THREE.BoxGeometry(s, h, s), facade(base, gl, Math.round(h / 3.5), k), [x, h / 2, z]);
  }
  const crown = new THREE.IcosahedronGeometry(4.2, 2), trunk = new THREE.CylinderGeometry(0.4, 0.55, 5, 8);
  const leaf = new THREE.MeshStandardMaterial({ color: '#3f7a2c', roughness: 0.85 }), bark = new THREE.MeshStandardMaterial({ color: '#5a4030', roughness: 0.9 });
  for (let k = 0; k < 80; k++) {
    const sz = k % 2 ? 1 : -1, x = -500 + (k / 80) * 1000 + rnd() * 8, z = sz * (178 + rnd() * 10);
    if (Math.abs(x) < 25) continue;
    add(g, trunk, bark, [x, 2.5, z]); add(g, crown, leaf, [x, 7.5, z]).scale.setScalar(0.85 + rnd() * 0.4);
  }
  return Object.assign(g, { water });
}

/** Bunting: strings of red, white and blue triangles, from `a` to `b`, sagging. */
export function buildBunting(a, b, sag = 3) {
  const g = new THREE.Group(), n = 26, cols = ['#d8261a', '#f6f6f2', '#1d4fa8'];
  const tri = new THREE.BufferGeometry().setFromPoints([V(-0.35, 0, 0), V(0.35, 0, 0), V(0, -0.8, 0)]); tri.computeVertexNormals();
  for (let k = 0; k <= n; k++) {
    const q = k / n, p = a.clone().lerp(b, q); p.y -= Math.sin(q * Math.PI) * sag;
    const f = new THREE.Mesh(tri, new THREE.MeshStandardMaterial({ color: cols[k % 3], side: THREE.DoubleSide, roughness: 0.7 })); f.position.copy(p);
    f.lookAt(p.clone().add(V(1, 0, 0))); g.add(f);
  }
  const line = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(V(0, -sag, 0)), b]), 20, 0.04, 4);
  g.add(new THREE.Mesh(line, steel()));
  return g;
}

/** A Thames Clipper: a long low catamaran, navy hulls, a white-and-blue cabin with a band of windows, and a white wake. */
export function buildBoat() {
  const g = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: '#1c2f5c', roughness: 0.5 }), whiteM = new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.5 });
  const winM = new THREE.MeshStandardMaterial({ color: '#203040', roughness: 0.15, metalness: 0.3 });
  for (const sz of [-1, 1]) add(g, new THREE.CapsuleGeometry(1.3, 30, 6, 12).rotateZ(Math.PI / 2), navy, [0, 0.6, sz * 3.2]);
  add(g, new THREE.BoxGeometry(32, 1.2, 8.4), navy, [0, 1.8, 0]);
  add(g, new THREE.BoxGeometry(24, 3.2, 7.6), whiteM, [-1.5, 4.0, 0]);
  add(g, new THREE.BoxGeometry(23.2, 1.3, 7.7), winM, [-1.5, 4.3, 0], false);
  add(g, new THREE.BoxGeometry(24.4, 0.5, 8.0), new THREE.MeshStandardMaterial({ color: '#2f6fd1', roughness: 0.5 }), [-1.5, 5.85, 0]);
  add(g, new THREE.BoxGeometry(5, 2.2, 5), whiteM, [-8, 7.2, 0]);
  add(g, new THREE.BoxGeometry(5.1, 0.9, 5.1), winM, [-8, 7.5, 0], false);
  // The wake: two pale fans behind, and a curl of white at the bows.
  const foam = new THREE.MeshStandardMaterial({ color: '#e8f2f6', roughness: 0.9, transparent: true, opacity: 0.7, depthWrite: false });
  const wake = new THREE.Shape(); wake.moveTo(0, -4); wake.lineTo(-60, -14); wake.lineTo(-60, -9); wake.lineTo(0, -2.5); wake.moveTo(0, 4); wake.lineTo(-60, 14); wake.lineTo(-60, 9); wake.lineTo(0, 2.5);
  const wk = add(g, new THREE.ShapeGeometry(wake).rotateX(Math.PI / 2), foam, [-15, 0.12, 0], false);
  add(g, new THREE.PlaneGeometry(40, 6).rotateX(-Math.PI / 2), foam, [-34, 0.1, 0], false);
  void wk;
  return g;
}

/** The DLR: a concrete viaduct along the north bank and a three-car red, white and blue train. */
export function buildDLR() {
  const g = new THREE.Group();
  const conc = new THREE.MeshStandardMaterial({ color: '#c4bdb0', roughness: 0.85 });
  add(g, new THREE.BoxGeometry(3000, 1.6, 7), conc, [0, 11, 0]);
  for (let x = -1500; x <= 1500; x += 30) add(g, new THREE.CylinderGeometry(0.9, 1.1, 10.4, 10), conc, [x, 5.2, 0]);
  const train = new THREE.Group(); g.add(train);
  const red = new THREE.MeshStandardMaterial({ color: '#d8261a', roughness: 0.4 }), wh = new THREE.MeshStandardMaterial({ color: '#f4f4f0', roughness: 0.4 }), blu = new THREE.MeshStandardMaterial({ color: '#1d4fa8', roughness: 0.4 });
  const win = new THREE.MeshStandardMaterial({ color: '#22303e', roughness: 0.15 });
  for (let k = 0; k < 3; k++) {
    const x = (k - 1) * 29;
    add(train, new THREE.BoxGeometry(28, 3.4, 2.8), wh, [x, 13.9, 0]);
    add(train, new THREE.BoxGeometry(28.1, 0.8, 2.85), red, [x, 12.5, 0]);
    add(train, new THREE.BoxGeometry(26, 1.2, 2.9), win, [x, 14.4, 0], false);
    add(train, new THREE.BoxGeometry(28.1, 0.4, 2.85), blu, [x, 15.7, 0]);
  }
  return Object.assign(g, { train });
}
