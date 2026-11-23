/*
 * The departures hall of a brand-new airport terminal, in metres, for "£4.3 billion. It broke on day one.": a long hall
 * (x -44..44, z -16..16, floor y = 0) with a pale terrazzo floor, a steel-and-timber roof, a glass wall on the +z side
 * looking out on the apron, a row of check-in desks on the -z side, a big departures board on the back wall, and a
 * baggage belt (x 0..24, z = 3) that bags come out onto through a hatch at x = 0 in a wall of rubber flaps.
 * No logos: plain colours, generic city names.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from './common3d.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, tex, pixels, normalMap, roughMap } from './sky.js';

export const HALL = { x0: -44, x1: 44, z0: -16, z1: 16, h: 13 };
export const BELT = { x0: 0, x1: 24, z: 3, y: 0.85, w: 1.5 };
export const put = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; parent.add(m); return m; };
const std = (colour, rough = 0.6, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, ...extra });

/* ------------------------------------------------------------------ materials --- */

/** Polished pale terrazzo: speckled chips, a faint grid of joints, a glossy clear-coat. */
function floorMaterial() {
  const rand = rng(5);
  const map = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#a9a69f'; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 26000; k++) { const v = rand(), c = v < 0.3 ? '90,88,84' : v < 0.6 ? '240,238,232' : v < 0.85 ? '150,140,128' : '70,88,100'; g.fillStyle = `rgba(${c},${0.25 + rand() * 0.4})`; g.beginPath(); g.ellipse(rand() * w, rand() * h, 1 + rand() * 4, 1 + rand() * 3, rand() * 3, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(60,58,54,.55)'; g.lineWidth = 3; g.strokeRect(0, 0, w, h);
  }, { repeat: [28, 10], aniso: 16 });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.22, roughnessMap: roughMap(256, 0.22, 0.25, 6, [28, 10]), clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.9, bumpMap: map, bumpScale: 0.12 });
}
const FLOOR = floorMaterial();
const STEEL = std('#aeb4ba', 0.35, 0.9, { envMapIntensity: 1.1 });
const STEEL_DARK = std('#3b4148', 0.4, 0.8, { envMapIntensity: 1 });
const TIMBER = (() => {
  const rand = rng(11);
  const map = tex(512, 512, (g, w, h) => { g.fillStyle = '#b98b55'; g.fillRect(0, 0, w, h); for (let k = 0; k < 700; k++) { g.strokeStyle = `rgba(${rand() < 0.5 ? '70,40,16' : '230,190,130'},${0.08 + rand() * 0.14})`; g.lineWidth = 1 + rand() * 2; g.beginPath(); const y = rand() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rand() * 10 - 5, w * 0.6, y + rand() * 10 - 5, w, y + rand() * 8 - 4); g.stroke(); } }, { repeat: [10, 1] });
  return std('#ffffff', 0.5, 0, { map, bumpMap: map, bumpScale: 0.3 });
})();
const WALL = (() => { const rand = rng(21); const map = tex(512, 512, (g, ww, hh) => { g.fillStyle = '#d3d0c9'; g.fillRect(0, 0, ww, hh); for (let k = 0; k < 9000; k++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '90,86,80'},${rand() * 0.06})`; g.fillRect(rand() * ww, rand() * hh, 2 + rand() * 6, 2 + rand() * 6); } g.strokeStyle = 'rgba(70,66,60,.22)'; g.lineWidth = 2; g.strokeRect(0, 0, ww, hh); }, { repeat: [40, 6] }); return std('#ffffff', 0.8, 0, { map, bumpMap: map, bumpScale: 0.5 }); })();
const RUBBER = std('#1c1d20', 0.75);
const BELT_MAT = (() => {
  const map = tex(256, 256, (g, w, h) => { g.fillStyle = '#26282b'; g.fillRect(0, 0, w, h); g.fillStyle = '#34373b'; for (let x = 0; x < w; x += 16) g.fillRect(x, 0, 8, h); }, { repeat: [24, 1] });
  return std('#ffffff', 0.7, 0.1, { map });
})();

/* ------------------------------------------------------------------- the hall --- */

export function buildHall() {
  const g = new THREE.Group();
  const { x0, x1, z0, z1, h } = HALL, L = x1 - x0, D = z1 - z0;
  put(g, new THREE.PlaneGeometry(L, D).rotateX(-Math.PI / 2), FLOOR, 0, 0, 0, false);
  // Back wall (-z) with a big board recess; end walls; the glass wall (+z) with mullions and a lintel.
  put(g, new THREE.BoxGeometry(L, h, 0.6), WALL, 0, h / 2, z0 - 0.3);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.6, h, D), WALL, s * (x1 + 0.3), h / 2, 0);
  put(g, new THREE.BoxGeometry(L, 3.2, 0.7), WALL, 0, h - 1.6, z1 + 0.35);
  const glass = new THREE.MeshPhysicalMaterial({ color: '#cfe6f2', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.12, metalness: 0, envMapIntensity: 1.5, depthWrite: false });
  put(g, new THREE.PlaneGeometry(L, h - 3.2), glass, 0, (h - 3.2) / 2, z1, false);
  for (let x = x0; x <= x1; x += 4) put(g, new THREE.BoxGeometry(0.18, h - 3.2, 0.3), STEEL, x, (h - 3.2) / 2, z1);
  for (const y of [3.6, 7.4]) put(g, new THREE.BoxGeometry(L, 0.14, 0.3), STEEL, 0, y, z1);
  // Roof: timber ceiling panels over steel trusses every 8 m.
  put(g, new THREE.BoxGeometry(L, 0.3, D), TIMBER, 0, h + 0.15, 0, true);
  for (let x = x0 + 4; x < x1; x += 8) {
    put(g, new THREE.BoxGeometry(0.5, 0.9, D), STEEL_DARK, x, h - 0.45, 0);
    for (let z = z0 + 3; z < z1; z += 6) { const a = put(g, new THREE.BoxGeometry(0.14, 0.14, 6.4), STEEL, x, h - 1.6, z - 0); a.rotation.x = 0.0; }
    put(g, new THREE.CylinderGeometry(0.34, 0.52, h, 24), std('#e9e8e4', 0.45, 0.1, { envMapIntensity: 0.9 }), x, h / 2, z1 - 1.5); put(g, new THREE.CylinderGeometry(0.58, 0.58, 0.3, 24), STEEL, x, 0.15, z1 - 1.5);
  }
  // Light strips under the roof.
  const light = std('#ffffff', 0.5, 0, { emissive: '#fff6e6', emissiveIntensity: 1.6 });
  for (let x = x0 + 8; x < x1; x += 8) for (const z of [-8, 0, 8]) put(g, new THREE.BoxGeometry(5.5, 0.08, 0.5), light, x, h - 0.95, z, false);
  // Skirting, a bench or two, plants in planters for scale.
  put(g, new THREE.BoxGeometry(L, 0.3, 0.1), STEEL_DARK, 0, 0.15, z0 + 0.05);
  for (let k = 0; k < 6; k++) {
    const x = -34 + k * 13, bench = new THREE.Group(); bench.position.set(x, 0, -2.5); g.add(bench);
    put(bench, new THREE.BoxGeometry(3.2, 0.1, 0.6), TIMBER, 0, 0.5, 0); put(bench, new THREE.BoxGeometry(3.0, 0.06, 0.08), STEEL_DARK, 0, 0.24, 0);
    for (const s of [-1, 1]) put(bench, new THREE.BoxGeometry(0.08, 0.5, 0.5), STEEL_DARK, s * 1.4, 0.25, 0);
  }
  return g;
}

/* --------------------------------------------------------------- check-in desks --- */

/** A row of check-in desks along the -z wall, each with a conveyor, a monitor and a flip sign that can read OPEN or CLOSED. */
export function buildDesks() {
  const g = new THREE.Group(), signs = [];
  const body = std('#2f5d8a', 0.45, 0.1, { envMapIntensity: 0.9 }), top = std('#e9e8e4', 0.3, 0.1, { envMapIntensity: 1 });
  const open = signTex('OPEN', '#1f8f4d'), closed = signTex('CLOSED', '#c0392b');
  for (let k = 0; k < 10; k++) {
    const x = -32 + k * 4.2, d = new THREE.Group(); d.position.set(x, 0, -10.5); g.add(d);
    put(d, new THREE.BoxGeometry(3.4, 1.0, 1.1), body, 0, 0.5, 0);
    put(d, new THREE.BoxGeometry(3.5, 0.08, 1.2), top, 0, 1.04, 0);
    put(d, new THREE.BoxGeometry(2.4, 0.16, 0.9), BELT_MAT, -0.35, 1.16, 0.5 + 0.55 - 0.55);
    put(d, new THREE.BoxGeometry(0.6, 0.4, 0.06), std('#14171a', 0.2, 0.2, { emissive: '#274a63', emissiveIntensity: 0.6 }), 1.1, 1.3, -0.1);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshBasicMaterial({ map: open, toneMapped: false }));
    sign.position.set(0, 4.2, -1.1); sign.castShadow = false; d.add(sign);
    put(d, new THREE.BoxGeometry(0.1, 3.4, 0.1), STEEL_DARK, 0, 2.5, -1.1);
    signs.push({ sign, open, closed });
  }
  // Queue barriers in front of the desks: chrome posts joined by belts.
  const chrome = std('#c9ccd0', 0.25, 0.95, { envMapIntensity: 1.2 }), tape = std('#1f3f7a', 0.6);
  for (let k = 0; k < 20; k++) { const x = -34 + k * 2.1; put(g, new THREE.CylinderGeometry(0.03, 0.03, 0.95, 10), chrome, x, 0.5, -6.6); put(g, new THREE.CylinderGeometry(0.17, 0.2, 0.03, 16), chrome, x, 0.02, -6.6); put(g, new THREE.SphereGeometry(0.05, 10, 8), chrome, x, 1.0, -6.6); if (k < 19) put(g, new THREE.BoxGeometry(2.0, 0.07, 0.012), tape, x + 1.05, 0.88, -6.6, false); }
  return Object.assign(g, { signs });
}
function signTex(text, colour) {
  return tex(512, 256, (g, w, h) => { g.fillStyle = colour; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#fff'; g.font = `800 ${text.length > 6 ? 84 : 120}px Montserrat, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 6); }, { aniso: 8 });
}

/* ------------------------------------------------------------ the departures board --- */

const CITIES = ['PARIS', 'FRANKFURT', 'MADRID', 'NEW YORK', 'DUBAI', 'ROME', 'ZURICH', 'DUBLIN', 'LISBON', 'OSLO', 'BOSTON', 'VIENNA', 'MILAN', 'ATHENS'];
/** A tall wall board of 14 flights; `set(cancelled)` redraws it with that many rows struck out in red. */
export function buildBoard() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 720;
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const g = new THREE.Group(), ctx = c.getContext('2d');
  put(g, new THREE.BoxGeometry(9.2, 10.4, 0.5), STEEL_DARK, 0, 0, 0);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 9.9), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
  screen.position.z = 0.27; g.add(screen);
  let last = -1;
  function set(cancelled) {
    if (cancelled === last) return; last = cancelled;
    ctx.fillStyle = '#0b1522'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffd21e'; ctx.font = '800 44px Montserrat, Arial, sans-serif'; ctx.fillText('DEPARTURES', 24, 40);
    ctx.fillStyle = '#7f95aa'; ctx.font = '700 22px Montserrat, Arial, sans-serif'; ctx.fillText('TIME    TO              STATUS', 24, 88);
    CITIES.forEach((city, i) => {
      const y = 132 + i * 40, dead = i < cancelled;
      ctx.fillStyle = dead ? 'rgba(192,57,43,.30)' : 'rgba(255,255,255,.05)'; ctx.fillRect(10, y - 17, c.width - 20, 34);
      ctx.font = '700 25px Montserrat, Arial, sans-serif'; ctx.fillStyle = dead ? '#ff8a7a' : '#f4f1e6';
      ctx.fillText(`${String(9 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '45' : '15'}`, 24, y);
      ctx.fillText(city, 140, y);
      ctx.fillStyle = dead ? '#ff4a3a' : '#4be37f'; ctx.font = '800 24px Montserrat, Arial, sans-serif'; ctx.fillText(dead ? 'CANCELLED' : 'ON TIME', 390, y);
      if (dead) { ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 3; ctx.font = '700 25px Montserrat, Arial, sans-serif'; ctx.beginPath(); ctx.moveTo(136, y); ctx.lineTo(144 + ctx.measureText(city).width, y); ctx.stroke(); }
    });
    map.needsUpdate = true;
  }
  set(0);
  return Object.assign(g, { set });
}

/* ------------------------------------------------------------------ the belt --- */

/** The baggage belt with its hatch of rubber flaps at x = 0, side rails, a red stop light and a control desk. */
export function buildBelt() {
  const g = new THREE.Group(), { x0, x1, z, y, w } = BELT;
  put(g, new THREE.BoxGeometry(x1 - x0, 0.2, w), BELT_MAT, (x0 + x1) / 2, y - 0.1, z);
  put(g, new THREE.BoxGeometry(x1 - x0, y - 0.2, w - 0.3), STEEL, (x0 + x1) / 2, (y - 0.2) / 2, z);
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(x1 - x0, 0.1, 0.08), STEEL, (x0 + x1) / 2, y + 0.02, z + s * (w / 2));
  // The wall of black rubber flaps the bags come out through.
  put(g, new THREE.BoxGeometry(0.5, 4.6, 5.2), std('#2b3139', 0.7, 0.2), x0 - 0.45, 2.3, z);
  put(g, new THREE.BoxGeometry(0.52, 0.18, 5.2), std('#e0b020', 0.5), x0 - 0.44, 3.4, z);
  for (let k = 0; k < 14; k++) put(g, new THREE.BoxGeometry(0.05, 1.5, 0.2), RUBBER, x0 - 0.12 + (k % 2) * 0.03, y + 0.82, z - 1.3 + k * 0.2);
  put(g, new THREE.BoxGeometry(0.1, 0.07, 1.9), STEEL, x0 - 0.08, y + 1.62, z);
  put(g, new THREE.PlaneGeometry(3.2, 0.7), new THREE.MeshBasicMaterial({ map: signTex('BAGGAGE', '#1d4f8f'), toneMapped: false }), x0 + 0.01, 4.05, z).rotation.y = Math.PI / 2;
  put(g, new THREE.BoxGeometry(0.1, 1.2, 1.6), std('#1d2a35', 0.5), x0 - 0.2, y + 2.6, z);
  const lamp = put(g, new THREE.SphereGeometry(0.28, 20, 12), std('#ff2a1a', 0.3, 0, { emissive: '#ff1a0a', emissiveIntensity: 0 }), x0 + 0.4, y + 2.4, z - 1.9);
  put(g, new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10), STEEL_DARK, x0 + 0.4, y + 1.6, z - 1.9);
  return Object.assign(g, { lamp });
}

/* ------------------------------------------------------------------------ bags --- */

const BAG_COLOURS = ['#1c2530', '#2f5d8a', '#8a2f3a', '#2d6b52', '#c9792b', '#5a3a7a', '#7d7f86', '#d8b73a', '#101216', '#a33a2a', '#2a6f8f', '#4d4d52', '#c9ced4', '#6a1f2e'];
const TAGS = ['#ff7a1a', '#f4f4f0', '#ffd21e', '#e63946'];
const ni = (g) => (g.index ? g.toNonIndexed() : g);
/** `n` hard-shell suitcases as three instanced meshes: a ridged, clear-coated shell (own colour), black trim (wheels,
 * handles) and a luggage tag. Returns {group, place(i, x, y, z, ry, rz, visible), done(), size[]}. */
export function buildBags(n) {
  const g = new THREE.Group(), rand = rng(77);
  const shellParts = [new RoundedBoxGeometry(0.46, 0.68, 0.26, 5, 0.05)];
  for (let r = -2; r <= 2; r++) for (const s of [-1, 1]) shellParts.push(new THREE.BoxGeometry(0.016, 0.56, 0.012).translate(r * 0.072, 0, s * 0.13));
  const trimParts = [new THREE.BoxGeometry(0.17, 0.035, 0.05).translate(0, 0.352, 0), new THREE.BoxGeometry(0.035, 0.15, 0.055).translate(0.233, 0, 0)];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) trimParts.push(new THREE.CylinderGeometry(0.036, 0.036, 0.03, 12).rotateZ(Math.PI / 2).translate(sx * 0.17, -0.372, sz * 0.075));
  for (const sx of [-1, 1]) trimParts.push(new THREE.BoxGeometry(0.05, 0.05, 0.27).translate(sx * 0.2, -0.325, 0));
  const shell = new THREE.InstancedMesh(mergeGeometries(shellParts.map(ni)), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.32, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.2, envMapIntensity: 0.9 }), n);
  const trim = new THREE.InstancedMesh(mergeGeometries(trimParts.map(ni)), new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.55 }), n);
  const tag = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.12, 0.006).translate(0.262, -0.07, 0.01), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 }), n);
  const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
  const size = Array.from({ length: n }, () => 0.85 + rand() * 0.35);
  for (let i = 0; i < n; i++) { shell.setColorAt(i, c.set(BAG_COLOURS[(i * 5 + (i >> 2)) % BAG_COLOURS.length])); tag.setColorAt(i, c.set(TAGS[(i * 3) % TAGS.length])); }
  shell.instanceColor.needsUpdate = tag.instanceColor.needsUpdate = true;
  for (const mesh of [shell, trim, tag]) { mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh); }
  function place(i, x, y, z, ry = 0, rz = 0, visible = true) {
    const k = visible ? size[i] : 0.0001;
    q.setFromEuler(e.set(0, ry, rz, 'YXZ')); p.set(x, y, z); s.set(k, k, k);
    m.compose(p, q, s); shell.setMatrixAt(i, m); trim.setMatrixAt(i, m); tag.setMatrixAt(i, m);
  }
  const done = () => { shell.instanceMatrix.needsUpdate = trim.instanceMatrix.needsUpdate = tag.instanceMatrix.needsUpdate = true; };
  return { group: g, place, done, size, count: n };
}

/* ------------------------------------------------------------------ the apron --- */

/** What is beyond the glass: apron tarmac with markings, an aeroplane (plain white and slate blue), a bag trolley. */
export function buildApron() {
  const g = new THREE.Group();
  const tar = (() => { const rand = rng(3); const map = tex(1024, 1024, (c, w, h) => { c.fillStyle = '#4a4c50'; c.fillRect(0, 0, w, h); for (let k = 0; k < 40000; k++) { const v = 55 + rand() * 45 | 0; c.fillStyle = `rgba(${v},${v},${v + 3},${0.2 + rand() * 0.3})`; c.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 2); } c.fillStyle = '#e4cf45'; c.fillRect(0, h * 0.5 - 6, w, 12); }, { repeat: [12, 6] }); return std('#ffffff', 0.9, 0, { map, bumpMap: map, bumpScale: 0.2 }); })();
  put(g, new THREE.PlaneGeometry(900, 500).rotateX(-Math.PI / 2), tar, 0, -0.02, 160, false);
  const plane = buildPlane(); plane.position.set(0, 0, 70); g.add(plane);
  const trolley = buildTrolley(); trolley.position.set(-4, 0, 34); g.add(trolley);
  // The rest of the airport on the horizon: terminal blocks, a control tower, a parked aircraft, a baggage tractor.
  const concrete = std('#9aa3ad', 0.6, 0.2), glassy = std('#6d8aa3', 0.25, 0.6, { envMapIntensity: 1.2 });
  const rr = rng(8);
  for (let k = 0; k < 14; k++) { const hh = 14 + rr() * 16, ww = 40 + rr() * 50; put(g, new THREE.BoxGeometry(ww, hh, 30), k % 3 ? concrete : glassy, -330 + k * 52, hh / 2, 330 + rr() * 30); }
  put(g, new THREE.CylinderGeometry(4, 6, 78, 18), concrete, 150, 39, 290); put(g, new THREE.CylinderGeometry(11, 7, 12, 18), glassy, 150, 84, 290);
  const parked = buildPlane(); parked.position.set(-150, 0, 200); parked.rotation.y = 0.25; parked.scale.setScalar(0.9); g.add(parked);
  const tractor = new THREE.Group(); put(tractor, new THREE.BoxGeometry(2.6, 1.2, 1.5), std('#e0b020', 0.5), 0, 0.9, 0); put(tractor, new THREE.BoxGeometry(1.2, 0.9, 1.4), std('#2d3138', 0.4), -0.4, 1.9, 0);
  for (const x of [-0.9, 0.9]) for (const z of [-0.8, 0.8]) put(tractor, new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14).rotateX(Math.PI / 2), std('#17181a', 0.8), x, 0.4, z);
  for (let c = 0; c < 3; c++) { put(tractor, new THREE.BoxGeometry(3, 0.2, 2), std('#c9ccd0', 0.4, 0.6), 3.4 + c * 3.4, 0.55, 0); for (const z of [-0.9, 0.9]) put(tractor, new THREE.CylinderGeometry(0.28, 0.28, 0.2, 12).rotateX(Math.PI / 2), std('#17181a', 0.8), 3.4 + c * 3.4, 0.28, z); }
  tractor.position.set(30, 0, 36); tractor.rotation.y = 0.1; g.add(tractor);
  return Object.assign(g, { plane, trolley });
}
function buildPlane() {
  const g = new THREE.Group(), white = std('#f2f3f5', 0.35, 0.1, { envMapIntensity: 1 }), blue = std('#2c3e63', 0.4, 0.1);
  const L = 62, R = 3.4;
  const fus = put(g, new THREE.CapsuleGeometry(R, L - 2 * R, 16, 32).rotateZ(Math.PI / 2), white, 0, 7.6, 0);
  put(g, new THREE.CylinderGeometry(R + 0.02, R + 0.02, 1.0, 32).rotateZ(Math.PI / 2), blue, 6, 7.6, 0);
  for (let k = 0; k < 24; k++) put(g, new THREE.BoxGeometry(0.5, 0.6, 0.05), std('#1a2230', 0.2), -20 + k * 1.2, 8.6, R * 0.94 - 0.0, false);
  const wing = (s) => { const w = put(g, new THREE.BoxGeometry(7, 0.35, 26), white, 2, 6.2, s * 13); w.rotation.y = s * 0.35; w.rotation.x = s * 0.06; w.geometry.translate(0, 0, 0); put(g, new THREE.CylinderGeometry(1.15, 1.0, 4.4, 24).rotateZ(Math.PI / 2), std('#cfd3d8', 0.3, 0.7), 5.6, 4.8, s * 9.2); };
  wing(1); wing(-1);
  const fin = put(g, new THREE.BoxGeometry(7, 10, 0.5), blue, -27, 13.4, 0); fin.rotation.z = -0.35;
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(5, 0.3, 9), white, -27, 8.6, s * 5);
  for (const x of [8, -4, -4]) for (const s of x === 8 ? [0] : [-1, 1]) { const wl = put(g, new THREE.CylinderGeometry(0.9, 0.9, 0.6, 20).rotateX(Math.PI / 2), std('#17181a', 0.8), x, 0.9, s * 3.2 + 0); put(g, new THREE.CylinderGeometry(0.12, 0.12, 4, 8), STEEL_DARK, x, 3.2, s * 3.2 + 0); }
  g.rotation.y = 0; return g;
}
function buildTrolley() {
  const g = new THREE.Group();
  put(g, new THREE.BoxGeometry(5, 0.3, 2.4), std('#d9a521', 0.5, 0.3), 0, 0.7, 0);
  for (const x of [-2.2, 2.2]) for (const z of [-1, 1]) put(g, new THREE.CylinderGeometry(0.3, 0.3, 0.22, 14).rotateX(Math.PI / 2), std('#17181a', 0.8), x, 0.3, z * 1.1);
  put(g, new THREE.BoxGeometry(0.12, 1.6, 2.3), std('#d9a521', 0.5, 0.3), 2.5, 1.6, 0);
  return g;
}

/* ------------------------------------------------------------------ small props --- */

/** A pole with an arrow sign that can turn (`arm`), carrying a word: for "who is to blame". */
export function buildPost(word, colour = '#f0eee6') {
  const g = new THREE.Group(), arm = new THREE.Group(); arm.position.y = 2.6; g.add(arm);
  put(g, new THREE.CylinderGeometry(0.1, 0.12, 3.9, 12), STEEL_DARK, 0, 1.95, 0);
  const label = tex(512, 160, (c, w, h) => { c.fillStyle = colour; c.fillRect(0, 0, w, h); c.fillStyle = '#d02a2a'; c.fillRect(0, 0, 16, h); c.fillStyle = '#1b1f27'; c.font = '800 80px Montserrat, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(word, w / 2 + 6, h / 2 + 6); }, { aniso: 8 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.76, 0.1), [std('#999'), std('#999'), std('#999'), std('#999'), std('#ffffff', 0.5, 0, { map: label }), std('#ffffff', 0.5, 0, { map: label })]);
  sign.position.x = 1.2; sign.castShadow = true; arm.add(sign);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 3), std(colour, 0.5)); tip.rotation.z = -Math.PI / 2; tip.position.x = 2.7; arm.add(tip);
  return Object.assign(g, { arm });
}

export { noise, pixels, normalMap };
