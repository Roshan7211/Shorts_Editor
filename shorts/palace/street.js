/*
 * The places of "This skyscraper melted a car", as toys, in the Wobbly Bridge's London:
 *
 *   CITY (origin)    20 Fenchurch Street, the Walkie-Talkie, wider at the top and its south face curved like a
 *                    dish; Eastcheap below it, with pavements, shops and a barbershop on its far side, City blocks
 *                    round about, St Paul's far off; the beam of sunlight the face focuses onto the street.
 *   VEGAS (x = 900)  a curved glass hotel by a pool in the desert, with loungers, palms and a sign.
 *
 * Units are the Wobbly Bridge's: a person is about 0.65 tall (1 unit is about 2.8 m). The tower stands on the
 * origin; north is -z; Eastcheap runs along x south of it; the sun is high in the south, behind the camera.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { stPauls, stone, windows } from './london.js';

const TAU = Math.PI * 2;
export const VEGAS = new THREE.Vector3(900, 0, 0);
/** The tower: height, and its half-width (x) and half-depth (z) at a height y. */
export const TOWER_H = 56;
export const halfW = (y) => 8 + 1.2 * (y / TOWER_H) ** 2;
export const halfD = (y) => 6 + 5.5 * (y / TOWER_H) ** 2;
/** Eastcheap: the road between ROAD[0] and ROAD[1] in z; pavements either side; the shops' fronts at SHOPS. */
export const ROAD = [9, 13], SHOPS = 14.6;
/** Where the beam lands, and where the car parks in it: at the far kerb. */
export const SPOT = new THREE.Vector3(2.2, 0.02, 12.45);
/** Where the barbershop's door is. */
export const BARBER = new THREE.Vector3(-7, 0, SHOPS);

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

/** Words on a board, drawn once. */
export function lettering(w, h, background, lines, radius = 20) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = background;
    g.beginPath(); g.roundRect(0, 0, w, h, radius); g.fill();
    const total = lines.reduce((s, [, size]) => s + size * 1.15, 0);
    let y = (h - total) / 2;
    for (const [text, size, colour] of lines) {
      g.fillStyle = colour; g.font = `800 ${size}px "Montserrat", "Arial Rounded MT Bold", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top';
      g.fillText(text, w / 2, y + size * 0.08); y += size * 1.15;
    }
  });
}

/* ---------------------------------------------------------------- the tower --- */

/** Curtain wall: blue-green glass in floor bands, with pale mullions. */
function curtain(seed, repeatX) {
  const tex = canvasTexture(256, 256, (g, w, h) => {
    const rand = rng(seed);
    g.fillStyle = '#5f8fae'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { const k = 0.9 + rand() * 0.2; g.fillStyle = `rgb(${88 * k},${140 * k},${175 * k})`; g.fillRect(x + 3, y + 3, 26, 26); }
    g.fillStyle = 'rgba(235,240,245,.9)';
    for (let y = 0; y < h; y += 32) g.fillRect(0, y, w, 4);
    for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, TOWER_H / 2.2);
  return new THREE.MeshPhysicalMaterial({ map: tex, metalness: 0.35, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2, side: THREE.DoubleSide });
}

/**
 * One face of the tower as a curved sheet: across x from -halfW to +halfW, up y from 0 to TOWER_H; `z(x, y)` where
 * it is. The south face is a dish: further out the higher it goes, and pulled in at the middle.
 */
function face(material, zAt, sign, cols = 32, rows = 64) {
  const geo = new THREE.PlaneGeometry(1, 1, cols, rows);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, y = v * TOWER_H, x = (u - 0.5) * 2 * halfW(y);
    p.setXYZ(i, x * sign, y, zAt(x, y));
    uv.setXY(i, u, v);
  }
  geo.computeVertexNormals();
  return shade(new THREE.Mesh(geo, material));
}
function side(material, sign, rows = 64) {
  // The east and west ends: a strip from the north face to the south one at x = ±halfW.
  const geo = new THREE.PlaneGeometry(1, 1, 8, rows);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) + 0.5, y = v * TOWER_H;
    p.setXYZ(i, sign * halfW(y), y, (u - 0.5) * 2 * (halfD(y) - 0.4 * (1 - (2 * u - 1) ** 2)));
    uv.setXY(i, u * 0.5, v);
  }
  geo.computeVertexNormals();
  return shade(new THREE.Mesh(geo, material));
}
const dish = (x, y) => halfD(y) - 0.9 * (1 - (x / halfW(y)) ** 2);

/**
 * The Walkie-Talkie: four curved glass faces, a stone base, the Sky Garden's glass vault on top with its
 * terraces of plants, a crane while it is built (`build(p)` raises it), and the sunshade of fins that is bolted
 * to its south face (`shade(p)`).
 */
export function buildTower(renderer) {
  const g = new THREE.Group();
  const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), TOWER_H + 20);
  const glassS = curtain(3, 9), glassN = curtain(5, 9), glassE = curtain(7, 4);
  for (const m of [glassS, glassN, glassE]) m.clippingPlanes = [clip];
  const south = face(glassS, (x, y) => dish(x, y), 1);
  const north = face(glassN, (x, y) => -dish(x, y), -1);
  g.add(south, north, side(glassE, 1), side(glassE, -1));
  // A plinth of stone round its foot, and the entrance with its canopy.
  const base = stone('#d9d1c2', 8);
  put(g, new THREE.BoxGeometry(17.2, 1.2, 12.6), base, 0, 0.6, 0).material.clippingPlanes = [clip];
  put(g, new THREE.BoxGeometry(6, 0.18, 1.6), toy('#2b3440'), 0, 2.2, 6.6);
  // The roof: a sloping glass vault over the Sky Garden, its ribs, and the terraces under it.
  const top = new THREE.Group();
  top.position.y = TOWER_H;
  g.add(top);
  const W = halfW(TOWER_H), D = halfD(TOWER_H);
  const vaultGlass = new THREE.MeshPhysicalMaterial({ color: '#cfe6f2', metalness: 0, roughness: 0.05, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  const vault = new THREE.Shape();
  vault.moveTo(-D, 0); vault.lineTo(D, 0); vault.lineTo(D, 1.2); vault.quadraticCurveTo(0, 7.5, -D, 3.2); vault.lineTo(-D, 0);
  const vaultGeo = new THREE.ExtrudeGeometry(vault, { depth: 2 * W, bevelEnabled: false, curveSegments: 24 });
  vaultGeo.rotateY(Math.PI / 2); vaultGeo.translate(-W, 0, 0);
  const vaultMesh = new THREE.Mesh(vaultGeo, vaultGlass);
  vaultMesh.renderOrder = 5;
  top.add(vaultMesh);
  const steel = toy('#e8eef2', { metalness: 0.4, roughness: 0.35 });
  for (let x = -W; x <= W + 0.01; x += 1.6) {
    const rib = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 0, D), new THREE.Vector3(x, 1.2, D), new THREE.Vector3(x, 4.6, D * 0.25), new THREE.Vector3(x, 4.2, -D * 0.5), new THREE.Vector3(x, 3.2, -D)]);
    put(top, new THREE.TubeGeometry(rib, 24, 0.07, 6), steel);
  }
  // Inside: a floor, terraces stepping down to the south with plants, and visitors.
  put(top, new THREE.BoxGeometry(2 * W, 0.3, 2 * D), toy('#8a6a4a', { roughness: 0.7 }), 0, -0.15, 0);
  const leaf = [toy('#4f8f3f', { roughness: 0.8 }), toy('#3f7a33', { roughness: 0.8 }), toy('#6aa84f', { roughness: 0.8 }), toy('#2f6a2b', { roughness: 0.8 })];
  const rand = rng(2015);
  for (let k = 0; k < 4; k++) {
    const z = -D + 1.2 + k * 2.4, h = 2.4 - k * 0.55;
    put(top, new THREE.BoxGeometry(2 * W - 1, h, 2.2), toy('#cfc5b2'), 0, h / 2, z);
    for (let x = -W + 1; x < W - 0.5; x += 0.7) {
      put(top, new THREE.IcosahedronGeometry(0.35 + rand() * 0.3, 1), leaf[Math.floor(rand() * 4)], x + rand() * 0.3, h + 0.25, z + (rand() - 0.5) * 1.4);
      if (rand() < 0.18) { put(top, new THREE.CylinderGeometry(0.05, 0.07, 1.3, 6), toy('#6b5640'), x, h + 0.6, z); put(top, new THREE.IcosahedronGeometry(0.55, 1), leaf[Math.floor(rand() * 4)], x, h + 1.4, z); }
    }
  }
  // Planters along the south and west edges, low enough to see over.
  for (let x = -W + 0.6; x < W - 0.4; x += 0.55) put(top, new THREE.IcosahedronGeometry(0.2 + rand() * 0.1, 1), leaf[Math.floor(rand() * 4)], x, 0.2, D - 0.6);
  for (let z = -2; z < D - 0.6; z += 0.55) put(top, new THREE.IcosahedronGeometry(0.2 + rand() * 0.1, 1), leaf[Math.floor(rand() * 4)], -W + 0.6, 0.2, z);
  // The crane on top while it is built: a mast, a jib and its counterweight.
  const crane = new THREE.Group();
  const yellow = toy('#ffc21a');
  put(crane, new THREE.BoxGeometry(0.6, 9, 0.6), yellow, 0, 4.5, 0);
  put(crane, new THREE.BoxGeometry(16, 0.5, 0.5), yellow, 4, 9.2, 0);
  put(crane, new THREE.BoxGeometry(2, 1.2, 1), toy('#7b8088'), -3.2, 8.6, 0);
  put(crane, new THREE.BoxGeometry(1.2, 1, 1.2), toy('#3a4048'), 0.6, 8.4, 0);
  const hook = put(crane, new THREE.CylinderGeometry(0.02, 0.02, 6, 4), toy('#222'), 10, 6.2, 0);
  put(crane, new THREE.BoxGeometry(2.4, 0.6, 0.6), toy('#c8102e'), 10, 3, 0);
  crane.position.set(-2, 0, 0);
  g.add(crane);
  // The sunshade: horizontal fins across the upper south face, slid on from the side.
  const fins = new THREE.Group();
  const finMat = toy('#e3e7ea', { metalness: 0.5, roughness: 0.3 });
  for (let y = 10; y < TOWER_H - 1; y += 1.4) {
    const w = halfW(y) * 2 + 0.2;
    const fin = put(fins, new THREE.BoxGeometry(w, 0.16, 1.2), finMat, 0, y, dish(0, y) + 0.7);
    fin.rotation.x = 0.35;
    fin.userData.y = y;
  }
  g.add(fins);
  fins.visible = false;
  return Object.assign(g, {
    south, crane, fins, top, vaultMesh,
    build(p) {
      const h = Math.max(1.5, p * TOWER_H);
      clip.constant = p >= 1 ? TOWER_H + 20 : h;
      crane.position.y = Math.min(h, TOWER_H) - 0.2;
      crane.visible = p < 1;
      crane.rotation.y = p * 3;
      top.visible = p >= 1;
    },
    shade(p) {
      fins.visible = p > 0;
      fins.children.forEach((f, k) => { const q = Math.min(1, Math.max(0, p * 1.6 - k * 0.012)); f.position.x = (1 - q) * 40; f.visible = q > 0; });
    },
  });
}

/* ----------------------------------------------------------------- the City --- */

/** Eastcheap and round about: road, kerbs, pavements, shops with a barbershop, blocks, St Paul's far off. */
export function buildCity() {
  const g = new THREE.Group(), rand = rng(1666);
  // The ground: a plaza round the tower, pavements, the road with its markings.
  const paving = stone('#cfc8bb', 4), kerb = stone('#b3ab9e', 6);
  put(g, new THREE.BoxGeometry(400, 0.2, 400), stone('#bdb5a8', 2), 0, -0.1, 0);
  const asphalt = new THREE.MeshStandardMaterial({ color: '#4a4d52', roughness: 0.9, map: canvasTexture(256, 256, (c, w, h) => { const r2 = rng(5); c.fillStyle = '#55585d'; c.fillRect(0, 0, w, h); for (let i = 0; i < 3000; i++) { c.fillStyle = `rgba(${r2() < 0.5 ? '255,255,255' : '0,0,0'},${r2() * 0.08})`; c.fillRect(r2() * w, r2() * h, 2, 2); } }) });
  asphalt.map.wrapS = asphalt.map.wrapT = THREE.RepeatWrapping; asphalt.map.repeat.set(40, 1);
  put(g, new THREE.BoxGeometry(400, 0.04, ROAD[1] - ROAD[0]), asphalt, 0, 0.01, (ROAD[0] + ROAD[1]) / 2);
  for (const [z0, z1] of [[6.4, ROAD[0]], [ROAD[1], SHOPS]]) put(g, new THREE.BoxGeometry(400, 0.16, z1 - z0), paving, 0, 0.08, (z0 + z1) / 2);
  for (const z of [ROAD[0], ROAD[1]]) put(g, new THREE.BoxGeometry(400, 0.18, 0.12), kerb, 0, 0.09, z);
  const white = new THREE.MeshBasicMaterial({ color: '#f2f2ea' }), yellow = new THREE.MeshBasicMaterial({ color: '#f2c414' });
  for (let x = -80; x < 80; x += 2.2) put(g, new THREE.BoxGeometry(1.1, 0.01, 0.07), white, x, 0.035, (ROAD[0] + ROAD[1]) / 2);
  for (const z of [ROAD[0] + 0.25, ROAD[1] - 0.25]) for (const dz of [-0.05, 0.05]) put(g, new THREE.BoxGeometry(400, 0.01, 0.04), yellow, 0, 0.034, z + dz);
  // Shops along the south side of Eastcheap: Victorian fronts in brick and stone, each with a shopfront.
  // Seven fronts repeating; the seventh from the west end (x = -7) is the barber's.
  const shopColours = [['#2f5a3a', 'COFFEE'], ['#7a4a2a', 'BAKERY'], ['#1d3557', 'NEWS'], ['#e0a526', 'SANDWICHES'], ['#5b3a7a', 'PUB'], ['#2a6f8f', 'PHONES'], ['#8a1c2a', 'BARBER']];
  const brick = (tone) => new THREE.MeshStandardMaterial({ roughness: 0.85, map: canvasTexture(128, 128, (c, w, h) => { const r2 = rng(tone.length); c.fillStyle = '#d8cfc0'; c.fillRect(0, 0, w, h); for (let y = 0, row = 0; y < h; y += 8, row++) for (let x = -(row % 2) * 8; x < w; x += 16) { const k = 0.85 + r2() * 0.3; const col = new THREE.Color(tone).multiplyScalar(k); c.fillStyle = `#${col.getHexString()}`; c.fillRect(x + 1, y + 1, 14, 6); } }) });
  const bricks = ['#a8573e', '#b8784a', '#9b4a35', '#c9a070'].map(brick);
  let k = 0;
  for (let x = -40; x < 40; x += 5.5, k++) {
    // A lane between the shops opposite the beam's spot, as the City has everywhere: the view up to the tower.
    if (k === 8) continue;
    const shop = new THREE.Group();
    const h = 6 + (k % 3) * 1.2;
    const facade = bricks[k % bricks.length].clone();
    facade.map = facade.map.clone(); facade.map.needsUpdate = true; facade.map.wrapS = facade.map.wrapT = THREE.RepeatWrapping; facade.map.repeat.set(3, 4);
    put(shop, new THREE.BoxGeometry(5.4, h, 5), facade, 0, h / 2, 2.5);
    // Upper windows, white sashes.
    for (let fl = 0; fl < 3; fl++) for (const wx of [-1.5, 0, 1.5]) { put(shop, new THREE.BoxGeometry(0.8, 1.1, 0.08), new THREE.MeshPhysicalMaterial({ color: '#2b3f52', roughness: 0.1, clearcoat: 1 }), wx, 2.6 + fl * 1.5 + (k % 3) * 0.2, -0.02); put(shop, new THREE.BoxGeometry(0.95, 0.1, 0.14), toy('#f4f1ea'), wx, 2.0 + fl * 1.5 + (k % 3) * 0.2, -0.04); }
    put(shop, new THREE.BoxGeometry(5.6, 0.3, 5.2), stone('#e9e3d6', k), 0, h + 0.15, 2.5);
    // The shopfront: painted fascia with the trade on it, glass, a door.
    const [colour, word] = shopColours[k % shopColours.length];
    const fascia = put(shop, new THREE.BoxGeometry(5, 0.55, 0.12), new THREE.MeshStandardMaterial({ map: lettering(512, 56, colour, [[word, 38, '#fff6e0']], 6), roughness: 0.4 }), 0, 1.75, -0.08);
    fascia.material.map.colorSpace = THREE.SRGBColorSpace;
    put(shop, new THREE.BoxGeometry(3.4, 1.35, 0.06), new THREE.MeshPhysicalMaterial({ color: '#33485a', roughness: 0.05, clearcoat: 1, metalness: 0.2 }), -0.6, 0.8, -0.05);
    put(shop, new THREE.BoxGeometry(0.9, 1.4, 0.06), toy(colour), 1.7, 0.78, -0.05);
    put(shop, new THREE.BoxGeometry(5, 0.12, 0.2), toy(colour), 0, 1.45, -0.1);
    shop.position.set(x, 0.16, SHOPS);
    g.add(shop);
  }
  // The other City blocks: offices in stone and glass, filling the view, keeping clear the tower's square.
  const SKINS = [['#d9cdb8', '#5f7385'], ['#c4c9cf', '#3e5466'], ['#e2d7c4', '#6b7b8a'], ['#a9b6c2', '#2e4357'], ['#cdb9a0', '#56687a']].map(([b, gl], i) => windows(b, gl, 60 + i));
  for (let i = 0; i < 260; i++) {
    const x = (rand() - 0.5) * 260, z = (rand() - 0.5) * 260;
    // Nothing south of the tower's line (the views of it come from there), and its square kept clear.
    if (x > -36 && (z > -16 || (Math.abs(x) < 20 && z > -24))) continue;
    if (x < -120 && z > -20 && z < 40) continue;
    const w = 7 + rand() * 9, d = 7 + rand() * 9, h = 8 + rand() * (Math.hypot(x, z) > 60 ? 30 : 18);
    const tex = SKINS[i % SKINS.length].clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, w / 8), Math.max(1, h / 10));
    put(g, new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7 }), x, h / 2, z);
  }
  // The river to the south, beyond the shops, and St Paul's off to the west.
  put(g, new THREE.BoxGeometry(600, 0.1, 60), new THREE.MeshPhysicalMaterial({ color: '#3d6876', roughness: 0.15, clearcoat: 0.6 }), 0, 0.02, 175);
  const church = stPauls();
  church.position.set(-150, 0, 10);
  // (St Paul's has a clear space round it, as it does.)
  church.scale.setScalar(0.9);
  g.add(church);
  // Street things: lamp posts, a red phone box, a bus stop, bollards, a bin.
  const iron = toy('#23302a', { metalness: 0.5, roughness: 0.5 });
  for (let x = -36; x < 36; x += 9) { put(g, new THREE.CylinderGeometry(0.05, 0.08, 2.4, 8), iron, x, 1.2, ROAD[1] + 0.35); put(g, new THREE.SphereGeometry(0.16, 10, 8), toy('#fff4d6', { emissive: '#ffe9b0', emissiveIntensity: 0.3 }), x, 2.45, ROAD[1] + 0.35); }
  const box = new THREE.Group();
  put(box, new RoundedBoxGeometry(0.42, 1.1, 0.42, 2, 0.04), toy('#c8102e', { roughness: 0.35 }), 0, 0.55, 0);
  put(box, new THREE.SphereGeometry(0.21, 14, 8, 0, TAU, 0, Math.PI / 2), toy('#c8102e', { roughness: 0.35 }), 0, 1.1, 0).scale.set(1, 0.4, 1);
  box.position.set(9.5, 0.16, ROAD[1] + 0.6);
  g.add(box);
  for (let x = -14; x <= 14; x += 2) put(g, new THREE.CylinderGeometry(0.08, 0.08, 0.45, 10), toy('#2a2c30'), x, 0.38, ROAD[0] - 0.35).name = 'bollard';
  return g;
}

/* ------------------------------------------------------------------ the beam --- */

/** A soft, round, white-to-clear spot, for glows. */
const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });

/**
 * The beam: sunlight off the dish of the south face, gathered into a cone that ends in a hot spot on the street;
 * shimmering air over the spot, and (for "it focuses sunlight") the rays drawn in: sun to face, face to spot.
 * `set(p, at)` turns it up and moves the spot; `rays(p)` draws the rays in.
 */
export function buildBeam() {
  const g = new THREE.Group();
  const hot = new THREE.Color(3.2, 2.6, 1.4);
  const fade = canvasTexture(4, 256, (c, w, h) => { const r = c.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,0.0)'); r.addColorStop(0.5, 'rgba(255,255,255,0.35)'); r.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = r; c.fillRect(0, 0, w, h); });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(9, 0.35, 1, 48, 1, true), new THREE.MeshBasicMaterial({ color: hot, map: fade, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  g.add(cone);
  const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hot, map: glowMap(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  g.add(spot);
  const light = new THREE.PointLight('#ffd890', 0, 6, 1.5);
  g.add(light);
  // Shimmer: little bright motes rising off the hot spot.
  const motes = [];
  const moteMap = glowMap(), rand = rng(91);
  for (let k = 0; k < 40; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: moteMap, color: new THREE.Color(2, 1.6, 1), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); s.userData = { a: rand() * TAU, r: rand(), ph: rand() }; g.add(s); motes.push(s); }
  // The rays: thin bright lines, from the sky to the face, and from the face to the spot.
  const rayMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 0.9), transparent: true, opacity: 0.85, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false });
  const rays = [];
  const hits = [[-6, 18], [-3, 30], [0, 24], [3, 36], [6, 22], [-5, 40], [5, 44]];
  for (const [x, y] of hits) {
    const onFace = new THREE.Vector3(x, y, dish(x, y));
    for (const leg of [0, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 6), rayMat); m.userData = { onFace, leg }; g.add(m); rays.push(m); }
  }
  const sunDir = new THREE.Vector3(0.15, 0.62, 1).normalize();
  const up = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3();
  const lay = (m, a, b) => { tmp.subVectors(b, a); const len = tmp.length(); m.scale.set(1, len, 1); m.position.copy(a).addScaledVector(tmp, 0.5); m.quaternion.setFromUnitVectors(up, tmp.normalize()); };
  const top = new THREE.Vector3(0, 30, dish(0, 30));
  let at = SPOT.clone();
  return Object.assign(g, {
    cone,
    shimmer(on) { motes.forEach((m) => { m.visible = on; }); },
    set(p, where = SPOT, t = 0, size = 1, from = top) {
      at = where.clone();
      g.visible = p > 0.001;
      lay(cone, at, from);
      cone.material.opacity = 0.2 * p;
      spot.position.set(at.x, at.y + 0.02, at.z);
      spot.scale.setScalar((0.9 + 0.1 * Math.sin(t * 9)) * size);
      spot.material.opacity = Math.min(1, p * 1.2);
      light.position.set(at.x, at.y + 0.6, at.z); light.intensity = p * 6;
      motes.forEach((s) => { const { a, r, ph } = s.userData; const life = (t * 0.7 + ph) % 1; s.position.set(at.x + Math.cos(a) * r * 0.7 * size, at.y + life * 1.6, at.z + Math.sin(a) * r * 0.5 * size); s.scale.setScalar(0.035 + 0.03 * (1 - life)); s.material.opacity = p * Math.sin(life * Math.PI) * 0.7; });
    },
    rays(p) {
      rays.forEach((m, i) => {
        const { onFace, leg } = m.userData;
        const k = Math.max(0, Math.min(1, p * 2 - leg));
        m.visible = k > 0.01;
        if (!m.visible) return;
        const far = onFace.clone().addScaledVector(sunDir, 60);
        if (leg === 0) lay(m, far, far.clone().lerp(onFace, k));
        else lay(m, onFace, onFace.clone().lerp(at, k));
      });
    },
  });
}

/* ------------------------------------------------------------------- the car --- */

/**
 * A long, low, dark British saloon, as a toy, facing +x: body, glasshouse, chrome, wheels, lights, a leaping-cat
 * badge on the bonnet and wing mirrors. `melt(p)` droops the mirror on the beam's side and the badge, dripping.
 */
export function buildCar(colour = '#1f3d5c') {
  const g = new THREE.Group();
  const paint = new THREE.MeshPhysicalMaterial({ color: colour, metalness: 0.5, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: '#e8ecef', metalness: 1, roughness: 0.12 });
  const glass = new THREE.MeshPhysicalMaterial({ color: '#16202a', roughness: 0.35, clearcoat: 0.3, metalness: 0, envMapIntensity: 0.4 });
  const tyre = toy('#1a1a1c', { roughness: 0.85 });
  // The body: a saloon's side profile (boot, rear window, roof, windscreen, long bonnet), pushed out across its width.
  const profile = new THREE.Shape();
  [[-0.98, 0.14], [-1.0, 0.36], [-0.64, 0.43], [-0.44, 0.68], [0.22, 0.7], [0.5, 0.45], [0.96, 0.4], [1.0, 0.2], [0.94, 0.12]].forEach(([x, y], i) => (i ? profile.lineTo(x, y) : profile.moveTo(x, y)));
  profile.lineTo(-0.98, 0.14);
  const bodyGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.62, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 4 });
  bodyGeo.translate(0, 0, -0.31);
  put(g, bodyGeo, paint);
  // The glasshouse: side windows, windscreen and rear window, standing just proud of the body.
  const win = new THREE.Shape();
  [[-0.4, 0.46], [-0.31, 0.65], [0.19, 0.67], [0.41, 0.46]].forEach(([x, y], i) => (i ? win.lineTo(x, y) : win.moveTo(x, y)));
  const winGeo = new THREE.ExtrudeGeometry(win, { depth: 0.8, bevelEnabled: false });
  winGeo.translate(0, 0, -0.4);
  put(g, winGeo, glass);
  for (const [a, b] of [[[0.5, 0.45], [0.22, 0.7]], [[-0.64, 0.43], [-0.44, 0.68]]]) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const pane = put(g, new THREE.BoxGeometry(len * 0.9, 0.012, 0.58), glass, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 0.03, 0);
    pane.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }
  put(g, new THREE.BoxGeometry(2.0, 0.035, 0.75), chrome, 0, 0.3, 0);
  put(g, new RoundedBoxGeometry(0.06, 0.12, 0.46, 2, 0.02), chrome, 1.02, 0.27, 0);
  for (const sz of [-1, 1]) {
    put(g, new THREE.SphereGeometry(0.06, 12, 8), toy('#fffbea', { emissive: '#fff4c0', emissiveIntensity: 0.4 }), 1.0, 0.33, sz * 0.24).scale.set(0.4, 0.7, 1.3);
    put(g, new THREE.BoxGeometry(0.03, 0.06, 0.14), toy('#c81010', { emissive: '#a00', emissiveIntensity: 0.3 }), -1.03, 0.33, sz * 0.25);
  }
  for (const [x, z] of [[0.62, 0.37], [0.62, -0.37], [-0.62, 0.37], [-0.62, -0.37]]) {
    put(g, new THREE.CylinderGeometry(0.17, 0.17, 0.14, 24).rotateX(Math.PI / 2), tyre, x, 0.17, z);
    put(g, new THREE.CylinderGeometry(0.1, 0.1, 0.15, 16).rotateX(Math.PI / 2), chrome, x, 0.17, z);
  }
  // Number plates: our own made-up one.
  for (const [x, ry, bg] of [[1.06, Math.PI / 2, '#f6f6f0'], [-1.06, -Math.PI / 2, '#f2c414']]) {
    const plate = put(g, new THREE.PlaneGeometry(0.34, 0.08), new THREE.MeshStandardMaterial({ map: lettering(340, 80, bg, [['SC0RCH', 56, '#111']], 6) }), x, 0.22, 0);
    plate.rotation.y = ry;
  }
  // The wing mirrors, each on a stalk; the one facing the street (+z) is the one that melts.
  const mirrors = [-1, 1].map((sz) => {
    const pivot = new THREE.Group();
    pivot.position.set(0.42, 0.48, sz * 0.38);
    put(pivot, new RoundedBoxGeometry(0.1, 0.07, 0.11, 2, 0.02), paint, 0, 0, sz * 0.07);
    put(pivot, new THREE.PlaneGeometry(0.06, 0.05), chrome, -0.051, 0, sz * 0.07).rotation.y = -Math.PI / 2;
    g.add(pivot);
    return pivot;
  });
  // The badge: a little silver cat leaping off the bonnet's nose.
  const badge = new THREE.Group();
  put(badge, new THREE.CapsuleGeometry(0.018, 0.08, 4, 8).rotateZ(Math.PI / 2 - 0.25), chrome, 0, 0, 0);
  put(badge, new THREE.SphereGeometry(0.02, 8, 6), chrome, 0.06, 0.015, 0);
  put(badge, new THREE.CapsuleGeometry(0.006, 0.05, 3, 6).rotateZ(-0.5), chrome, -0.06, 0.02, 0);
  badge.position.set(0.9, 0.47, 0);
  g.add(badge);
  // Drips of melted plastic and chrome, hanging.
  const dripMat = new THREE.MeshPhysicalMaterial({ color: '#1b2c3e', roughness: 0.2, clearcoat: 1 });
  const drips = [[mirrors[1], 0, -0.03, 0.07, dripMat], [badge, 0.02, -0.02, 0, chrome]].map(([parent, x, y, z, m]) => { const d = put(parent, new THREE.CapsuleGeometry(0.014, 0.05, 4, 8).translate(0, -0.03, 0), m, x, y, z); d.scale.y = 0.01; return d; });
  // Goo: strands of melted paint and chrome running from the mirror and the badge down to puddles on the road.
  const gooPaint = paint.clone();
  // A drip: thin where it leaves, a fat drop at the bottom about to fall.
  const tear = (r) => new THREE.LatheGeometry([[0, 0], [0.55, -0.02], [0.32, -0.35], [0.42, -0.7], [0.85, -0.86], [0.75, -0.97], [0.001, -1]].map(([x, y]) => new THREE.Vector2(x * r, y)), 20);
  const strand = (x, y, z, mat, r) => { const s2 = put(g, tear(r), mat, x, y, z, false); s2.scale.y = 0.01; return s2; };
  const goo = [strand(0.45, 0.46, 0.5, gooPaint, 0.028), strand(0.49, 0.44, 0.48, gooPaint, 0.016), strand(1.035, 0.43, 0.0, chrome, 0.03)];
  const falling = [0, 1, 2].map(() => put(g, new THREE.SphereGeometry(0.018, 10, 8), gooPaint, 0, -1, 0, false));
  const pools = [[0.47, 0.5, gooPaint, 0.16]].map(([x, z, mat, r]) => put(g, new THREE.CircleGeometry(r, 32).rotateX(-Math.PI / 2), mat, x, 0.015, z, false));
  // Smoke curling off what melts.
  const smokeMap = glowMap();
  const smoke = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeMap, color: '#d8d8d8', transparent: true, depthWrite: false })); g.add(s); return s; });
  return Object.assign(g, {
    mirrors, badge,
    melt(p, t = 0) {
      const m = mirrors[1];
      m.rotation.set(1.3 * p, 0, -0.9 * p);
      m.scale.set(1 + 0.4 * p, 1 - 0.6 * p, 1 + 0.3 * p);
      badge.rotation.z = -1.4 * p;
      badge.scale.set(1 + 0.4 * p, 1 - 0.65 * p, 1 + 0.3 * p);
      drips.forEach((d, i) => { d.scale.y = 0.01 + p * (3.5 + Math.sin(t * 3 + i) * 0.5); d.scale.x = d.scale.z = 1 + p * 0.4; });
      const run = Math.max(0, (p - 0.3) / 0.7);
      goo.forEach((s2, i) => { const len = (i === 2 ? 0.14 : 0.22 - i * 0.08) * Math.min(1, run * 1.4) * (1 + 0.12 * Math.sin(t * 3 + i * 2)); s2.scale.set(1, Math.max(0.01, len), 1); s2.visible = run > 0.02; });
      // Drops falling from the mirror's drip into the puddle.
      falling.forEach((d, i) => { const life = (t * 1.3 + i / 3) % 1; d.visible = run > 0.4; d.position.set(0.45, 0.24 - life * 0.22, 0.5); d.scale.setScalar(1 - life * 0.3); });
      pools.forEach((q, i) => { q.visible = run > 0.5; q.scale.setScalar(Math.max(0.01, (run - 0.5) * 2) * (1 + 0.05 * Math.sin(t * 2 + i))); });
      smoke.forEach((s, i) => {
        const life = (t * 0.55 + i / smoke.length) % 1, from = i % 2 ? new THREE.Vector3(0.42, 0.5, 0.5) : new THREE.Vector3(0.9, 0.5, 0);
        s.position.set(from.x + Math.sin(i * 3 + t) * 0.05, from.y + life * 0.9, from.z + Math.cos(i * 2) * 0.04);
        s.scale.setScalar(0.06 + life * 0.25);
        s.material.opacity = p * Math.sin(life * Math.PI) * 0.6;
      });
    },
  });
}

/* ------------------------------------------------------------ the barbershop --- */

/** The barber's pole that turns, the doormat, and the little fire on it. `burn(p, t)`. */
export function buildBarber() {
  const g = new THREE.Group();
  const stripes = canvasTexture(64, 256, (c, w, h) => { for (let k = -8; k < 16; k++) { c.fillStyle = ['#d62828', '#ffffff', '#1d3557', '#ffffff'][((k % 4) + 4) % 4]; c.beginPath(); c.moveTo(0, k * 32); c.lineTo(w, k * 32 + 40); c.lineTo(w, k * 32 + 72); c.lineTo(0, k * 32 + 32); c.fill(); } });
  stripes.wrapS = stripes.wrapT = THREE.RepeatWrapping;
  const pole = put(g, new THREE.CylinderGeometry(0.12, 0.12, 0.9, 24), new THREE.MeshPhysicalMaterial({ map: stripes, roughness: 0.2, clearcoat: 1 }), 2.3, 1.2, -0.25);
  put(g, new THREE.SphereGeometry(0.13, 16, 10), toy('#e8ecef', { metalness: 0.8, roughness: 0.2 }), 2.3, 1.7, -0.25);
  put(g, new THREE.SphereGeometry(0.13, 16, 10), toy('#e8ecef', { metalness: 0.8, roughness: 0.2 }), 2.3, 0.72, -0.25);
  const mat = put(g, new THREE.BoxGeometry(0.9, 0.03, 0.55), new THREE.MeshStandardMaterial({ map: lettering(256, 160, '#7a3a24', [['WELCOME', 40, '#f4d9a0']], 8), roughness: 0.9 }), 1.7, 0.18, -0.4);
  // Flames: bright sprites that lick up off the mat.
  const flameMap = canvasTexture(64, 128, (c, w, h) => { const r = c.createRadialGradient(w / 2, h * 0.7, 2, w / 2, h * 0.6, w * 0.5); r.addColorStop(0, 'rgba(255,250,210,1)'); r.addColorStop(0.35, 'rgba(255,170,50,.95)'); r.addColorStop(0.75, 'rgba(230,70,10,.5)'); r.addColorStop(1, 'rgba(120,20,0,0)'); c.fillStyle = r; c.beginPath(); c.ellipse(w / 2, h * 0.6, w * 0.5, h * 0.45, 0, 0, TAU); c.fill(); });
  const flames = Array.from({ length: 16 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flameMap, transparent: true, depthWrite: false, color: '#ffd080' })); s.userData = { x: (i / 15 - 0.5) * 0.7, ph: i * 0.37 }; g.add(s); return s; });
  const glow = new THREE.PointLight('#ff8a30', 0, 4, 1.5);
  glow.position.set(1.7, 0.6, -0.6);
  g.add(glow);
  g.position.set(BARBER.x, 0.16, SHOPS);
  return Object.assign(g, {
    turn(t) { stripes.offset.y = -t * 0.6; },
    burn(p, t) {
      flames.forEach((s) => { const { x, ph } = s.userData; const life = (t * 1.6 + ph) % 1; s.visible = p > 0; s.position.set(1.7 + x, 0.35 + life * 0.7 * p, -0.4 + Math.sin(ph * 5) * 0.12); s.scale.set(0.45 * p * (1 - life * 0.5), 0.85 * p * (1 - life * 0.3), 1); s.material.opacity = (1 - life) * p; });
      mat.material.color.set('#ffffff').lerp(new THREE.Color('#3a2a20'), p * 0.7);
      glow.intensity = p * (2 + Math.sin(t * 20) * 0.6);
    },
  });
}

/* --------------------------------------------------------------- the egg --- */

/** A frying pan on the pavement and an egg in it that cooks (`cook(p)`) and is eaten (`eaten`). */
export function buildPan() {
  const g = new THREE.Group();
  const black = toy('#1d1e21', { metalness: 0.6, roughness: 0.35 });
  put(g, new THREE.CylinderGeometry(0.2, 0.17, 0.05, 32), black, 0, 0.025, 0);
  put(g, new THREE.CylinderGeometry(0.18, 0.18, 0.012, 32), toy('#2c2e33', { metalness: 0.7, roughness: 0.3 }), 0, 0.045, 0);
  put(g, new THREE.CapsuleGeometry(0.018, 0.26, 4, 8).rotateZ(Math.PI / 2), toy('#3a2a20'), 0.33, 0.05, 0);
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, transparent: true, opacity: 0.7, clearcoat: 1 });
  const albumen = put(g, new THREE.CircleGeometry(0.13, 32).rotateX(-Math.PI / 2), white, -0.01, 0.054, 0.01);
  albumen.scale.set(1.1, 1, 0.9);
  const yolk = put(g, new THREE.SphereGeometry(0.05, 20, 12), new THREE.MeshPhysicalMaterial({ color: '#ffb81c', roughness: 0.2, clearcoat: 1 }), 0, 0.06, 0);
  yolk.scale.y = 0.6;
  const steamMap = glowMap();
  const steam = Array.from({ length: 10 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamMap, color: '#ffffff', transparent: true, depthWrite: false })); s.userData.ph = i / 10; g.add(s); return s; });
  return Object.assign(g, {
    cook(p, t) {
      white.opacity = 0.7 + 0.3 * p; white.color.set('#dfe6ea').lerp(new THREE.Color('#ffffff'), p);
      steam.forEach((s) => { const life = (t * 0.8 + s.userData.ph) % 1; s.position.set(Math.sin(s.userData.ph * 20) * 0.08, 0.1 + life * 0.5, Math.cos(s.userData.ph * 13) * 0.06); s.scale.setScalar(0.05 + life * 0.15); s.material.opacity = p * Math.sin(life * Math.PI) * 0.5; });
    },
    eaten(gone) { albumen.visible = yolk.visible = !gone; },
  });
}

/* --------------------------------------------------------------- the people --- */

const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c', '#6c757d', '#2b2d42'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc'];

/**
 * City workers on the pavements of Eastcheap, the Wobbly Bridge's toy people: walking along x both ways, some
 * with briefcases. `update(t, {avoid})` walks them; anyone within `r` of a point in `avoid` steps out of the way
 * (hidden), so the camera's line is clear. `jump` makes everyone near a point leap (for the fire).
 */
export function buildWalkers(count = 120, lanes = [7.0, 7.8, 8.5, 13.4, 13.9], seed = 2013) {
  const rand = rng(seed);
  const leg = new THREE.CapsuleGeometry(0.033, 0.18, 4, 10).translate(0, -0.12, 0);
  const arm = new THREE.CapsuleGeometry(0.025, 0.15, 4, 8).translate(0, -0.1, 0);
  const geo = { body: new THREE.CapsuleGeometry(0.082, 0.13, 6, 16), head: new THREE.SphereGeometry(0.072, 20, 14), hair: new THREE.SphereGeometry(0.077, 20, 10, 0, TAU, 0, Math.PI * 0.42).rotateX(-0.35), eye: new THREE.SphereGeometry(0.0115, 8, 6), legL: leg, legR: leg, armL: arm, armR: arm, eyeL: null, eyeR: null, case: new RoundedBoxGeometry(0.12, 0.09, 0.03, 2, 0.01) };
  geo.eyeL = geo.eye; geo.eyeR = geo.eye;
  const mats = { body: toy('#fff'), head: toy('#fff'), hair: toy('#fff'), legL: toy('#2f3a4a', { roughness: 0.7 }), legR: toy('#2f3a4a', { roughness: 0.7 }), armL: toy('#fff'), armR: toy('#fff'), eyeL: new THREE.MeshBasicMaterial({ color: '#141414' }), eyeR: new THREE.MeshBasicMaterial({ color: '#141414' }), case: toy('#3a2a20') };
  const sets = {}, group = new THREE.Group();
  for (const k of Object.keys(mats)) { sets[k] = new THREE.InstancedMesh(geo[k], mats[k], count); sets[k].castShadow = true; sets[k].receiveShadow = true; sets[k].frustumCulled = false; group.add(sets[k]); }
  const c = new THREE.Color(), people = [];
  for (let i = 0; i < count; i++) {
    const dir = rand() < 0.5 ? 1 : -1, shirt = SHIRTS[Math.floor(rand() * SHIRTS.length)];
    people.push({ dir, z: lanes[Math.floor(rand() * lanes.length)] + (rand() - 0.5) * 0.25, x0: (rand() - 0.5) * 70, speed: 0.4 + rand() * 0.2, step: 1.8 + rand() * 0.3, ph: rand() * TAU, size: 0.92 + rand() * 0.16, bag: rand() < 0.35 });
    for (const k of ['body', 'armL', 'armR']) sets[k].setColorAt(i, c.set(shirt));
    sets.head.setColorAt(i, c.set(SKIN[Math.floor(rand() * SKIN.length)]));
    sets.hair.setColorAt(i, c.set(HAIR[Math.floor(rand() * HAIR.length)]));
  }
  const root = new THREE.Matrix4(), part = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  const place = (set, i, x, y, z, rx = 0, rz = 0) => { part.compose(P.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), S.set(1, 1, 1)); sets[set].setMatrixAt(i, out.multiplyMatrices(root, part)); };
  function update(t, { avoid = [], on = count, jump = null, offset = new THREE.Vector3(), clipX = Infinity } = {}) {
    people.forEach((p, i) => {
      const span = 70;
      const x = -35 + ((((p.x0 + 35 + p.dir * p.speed * t) % span) + span) % span) + offset.x;
      const z = p.z + offset.z;
      if (i >= on || Math.abs(x) > clipX || avoid.some((a) => Math.hypot(x - a.x, z - a.z) < a.r)) { for (const s of Object.values(sets)) s.setMatrixAt(i, HIDE); return; }
      const step = p.ph + TAU * p.step * t, swing = Math.sin(step) * 0.5;
      let hop = Math.abs(Math.sin(step)) * 0.012;
      if (jump && Math.hypot(x - jump.x, z - jump.z) < jump.r) hop += Math.max(0, Math.sin(Math.min(1, jump.p) * Math.PI)) * 0.25;
      root.compose(P.set(x, 0.16 + hop + offset.y, z), q.setFromEuler(e.set(0, p.dir > 0 ? Math.PI / 2 : -Math.PI / 2, 0)), S.setScalar(p.size));
      place('legL', i, -0.04, 0.25, 0, swing); place('legR', i, 0.04, 0.25, 0, -swing);
      place('body', i, 0, 0.375, 0);
      place('armL', i, -0.1, 0.46, 0, -swing * 0.8, 0.12); place('armR', i, 0.1, 0.46, 0, swing * 0.8, -0.12);
      place('head', i, 0, 0.565, 0); place('hair', i, 0, 0.569, -0.004);
      place('eyeL', i, -0.026, 0.577, 0.064); place('eyeR', i, 0.026, 0.577, 0.064);
      if (p.bag) place('case', i, 0.12, 0.28, 0.02 + swing * 0.08); else sets.case.setMatrixAt(i, HIDE);
    });
    for (const s of Object.values(sets)) s.instanceMatrix.needsUpdate = true;
  }
  return { group, update };
}

/* --------------------------------------------------------------- Las Vegas --- */

/** A curved glass hotel by a pool in the desert, palms, loungers, a sign; the same kind of beam on a lounger. */
export function buildVegas() {
  const g = new THREE.Group(), rand = rng(2010);
  g.position.copy(VEGAS);
  // Desert ground and far hills.
  put(g, new THREE.BoxGeometry(600, 0.2, 600), toy('#d9b98a', { roughness: 0.95 }), 0, -0.1, 0);
  for (let k = 0; k < 14; k++) { const m = put(g, new THREE.ConeGeometry(30 + rand() * 30, 18 + rand() * 20, 6), toy(['#b88a68', '#a77a5a', '#c99a72'][k % 3], { flatShading: true, roughness: 0.95 }), -200 + k * 32, 8, -230 - rand() * 60); m.rotation.y = rand(); }
  // The hotel: a tall crescent of glass, its hollow facing the pool.
  const R = 26, A = 1.6, Hh = 30;
  const glass = curtain(11, 14);
  const arc = new THREE.Mesh(new THREE.CylinderGeometry(R, R, Hh, 64, 32, true, Math.PI - A / 2, A), glass);
  arc.position.set(0, Hh / 2, -R + 16);
  arc.material.side = THREE.DoubleSide;
  shade(arc); g.add(arc);
  const crown = put(g, new THREE.CylinderGeometry(R + 0.3, R + 0.3, 1.4, 64, 1, true, Math.PI - A / 2, A), toy('#e8e4dc'), 0, Hh, -R + 16);
  crown.material.side = THREE.DoubleSide;
  // The pool deck: tiles, water, loungers with umbrellas, palms.
  put(g, new THREE.BoxGeometry(40, 0.2, 26), toy('#f1ece2'), 0, 0.1, 12);
  put(g, new RoundedBoxGeometry(18, 0.2, 7, 4, 1.5), new THREE.MeshPhysicalMaterial({ color: '#29b6d8', roughness: 0.05, clearcoat: 1, transmission: 0 }), 0, 0.15, 12);
  const loungers = [];
  for (let k = 0; k < 8; k++) {
    const l = new THREE.Group();
    put(l, new RoundedBoxGeometry(0.75, 0.08, 0.28, 2, 0.03), toy('#ffffff'), 0, 0.18, 0);
    put(l, new RoundedBoxGeometry(0.3, 0.08, 0.28, 2, 0.03), toy('#ffffff'), -0.42, 0.3, 0).rotation.z = -0.7;
    put(l, new RoundedBoxGeometry(0.7, 0.03, 0.26, 2, 0.01), toy(['#ff7aa2', '#ffd23f', '#57c7e3'][k % 3]), 0, 0.235, 0);
    l.position.set(-8 + k * 2.2, 0.2, 17.5);
    l.rotation.y = -Math.PI / 2;
    g.add(l); loungers.push(l);
    if (k % 2 === 0) { put(g, new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6), toy('#eee'), l.position.x + 0.5, 1.0, 17.5); put(g, new THREE.ConeGeometry(0.8, 0.35, 12), toy(['#ff5d5d', '#ffffff'][k % 4 ? 1 : 0]), l.position.x + 0.5, 1.8, 17.5); }
  }
  for (const [x, z] of [[-14, 6], [14, 6], [-13, 20], [13, 20], [-20, 14], [20, 14]]) {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.3, 2.5, 0), new THREE.Vector3(0.6, 5, 0.2)]);
    put(g, new THREE.TubeGeometry(curve, 12, 0.18, 8), toy('#8a6a4a', { roughness: 0.9 }), x, 0, z);
    for (let k = 0; k < 7; k++) { const f = put(g, new THREE.ConeGeometry(0.25, 2.6, 4), toy('#3f8f3a', { flatShading: true }), x + 0.6, 5.1, z + 0.2); f.geometry = f.geometry.clone().translate(0, 1.3, 0); f.rotation.set(1.1, (k / 7) * TAU, 0); }
  }
  // The sign at the gate: a diamond board on two poles.
  const sign = new THREE.Group();
  const board = put(sign, new THREE.PlaneGeometry(4.4, 2.4), new THREE.MeshStandardMaterial({ map: lettering(880, 480, '#fff8e6', [['WELCOME TO', 70, '#1d3557'], ['LAS VEGAS', 150, '#d62828']], 40), side: THREE.DoubleSide, emissive: '#fff2c0', emissiveIntensity: 0.05 }), 0, 4.2, 0);
  for (const sx of [-1, 1]) put(sign, new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8), toy('#c9ccd0', { metalness: 0.6 }), sx * 1.2, 1.6, -0.05);
  sign.position.set(-5.5, 0, 22);
  sign.rotation.y = 0.35;
  sign.scale.setScalar(0.8);
  g.add(sign);
  return Object.assign(g, { loungers, SPOT: new THREE.Vector3(VEGAS.x - 8 + 3 * 2.2, 0.45, 17.5) });
}
