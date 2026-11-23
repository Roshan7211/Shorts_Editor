/*
 * The new pieces of "Big Ben is leaning" (the tower, the Palace, the river and the bridge come from westminster.js,
 * the Big Ben Short's toy Westminster):
 *
 *   SECTION (300, 0, 0)  a cutaway: the tower on its concrete foundation over a slice of earth cut open at z = FACE,
 *                        the three-level car park dug beside it, the Tube tunnel across the bottom with its boring
 *                        machine, a shaft and drill rig, and the grout pipes and blobs under the foundation.
 *   PUB (600, 0, 0)      a pub corner: floorboards, panelling, a window, a wobbly round table, a pint, a beer mat.
 *   and props for Westminster: the plumb line, the gap marker, the 96 m tape, a gold "stand here" spot, the giant beer
 *   mat, a surveyor's level on its tripod.
 *
 * Units are the Big Ben Short's: a person is about 0.65 tall (one unit is about 2.8 m); the tower is 4.4 wide.
 */
import * as THREE from 'three';
import { add, glass, lamp, metal, noise, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { buildTower } from './westminster.js';

export const SECTION = new THREE.Vector3(1000, 0, 0);
export const PUB = new THREE.Vector3(1300, 0, 0);
export const FACE = 2.6;                    // the cut face of the section, just in front of the tower
export const CAR = { x0: -15, x1: -6, y0: -7, y1: -0.6 };
export const TUBE = { y: -12, r: 2 };
export const SHAFT = { x0: 7, x1: 9, y0: -9 };
export const FOUND = { half: 3.2, depth: 3 };

const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const matte = (color, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough });

/* -------------------------------------------------------------- the lean --- */

/** The tower in a pivot at the middle of its foot: `lean(rad)` tips it to the west (left, seen from the river). */
export function leaningTower() {
  const pivot = new THREE.Group();
  const tower = buildTower();
  pivot.add(tower);
  return Object.assign(pivot, { tower, lean(a) { pivot.rotation.z = a; } });
}

/** A label: white bold words on a dark rounded card, facing +z. */
export function label(text, w, h, { bg = 'rgba(16,18,26,.88)', fg = '#ffffff', accent = null } = {}) {
  const map = tex(512, Math.round((512 * h) / w), (c, cw, ch) => {
    c.clearRect(0, 0, cw, ch);
    c.fillStyle = bg; c.beginPath(); c.roundRect(4, 4, cw - 8, ch - 8, ch * 0.3); c.fill();
    if (accent) { c.strokeStyle = accent; c.lineWidth = 8; c.stroke(); }
    c.fillStyle = fg; c.font = `900 ${Math.round(ch * 0.62)}px "Montserrat", "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, cw / 2, ch / 2 + ch * 0.04);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
  m.renderOrder = 12;
  return m;
}

/** The plumb line: a white cord hanging from a little arm, a brass bob at the bottom. `set(top, bottom)` in world. */
export function buildPlumb() {
  const g = new THREE.Group();
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
  g.add(cord);
  const bob = add(g, new THREE.ConeGeometry(0.22, 0.5, 16).rotateX(Math.PI), metal('#c9a44a', 0.25));
  return Object.assign(g, {
    set(top, bottom) { const h = top.y - bottom.y; cord.scale.y = h; cord.position.set(top.x, bottom.y + h / 2 + 0.25, top.z); bob.position.set(top.x, bottom.y + 0.25, top.z); },
  });
}

/** The gap at the top between the plumb line and the tower: a gold double arrow and its "44 cm" label. */
export function buildGap() {
  const g = new THREE.Group();
  const goldM = new THREE.MeshBasicMaterial({ color: '#ffcf33', toneMapped: false });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 8).rotateZ(Math.PI / 2), goldM); g.add(bar);
  const heads = [-1, 1].map((s) => { const h = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 12).rotateZ(-s * Math.PI / 2), goldM); g.add(h); return h; });
  const tag = label('44 cm', 2.6, 1.0, { bg: 'rgba(255,207,51,.95)', fg: '#16131f' }); g.add(tag);
  return Object.assign(g, {
    /** From x0 to x1 at height y (world, z fixed by the group's z). `grow` 0..1 scales the whole marker in. */
    span(x0, x1, y, grow = 1) {
      const w = Math.max(0.01, (x1 - x0) * grow), mid = x0 + (x1 - x0) / 2;
      bar.scale.x = Math.max(0.01, w - 0.6); bar.position.set(mid, y, 0);
      heads[0].position.set(mid - w / 2 + 0.2, y, 0); heads[1].position.set(mid + w / 2 - 0.2, y, 0);
      tag.position.set(mid, y + 1.0, 0.05); tag.scale.setScalar(Math.max(0.01, grow));
      g.visible = grow > 0.01;
    },
  });
}

/** A yellow measuring tape up the tower's side: `unroll(p)` raises it, with "96 m" at the top. */
export function buildTape(height = 37) {
  const g = new THREE.Group();
  const marks = tex(64, 1024, (c, w, h) => { c.fillStyle = '#ffd21e'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1a1a'; for (let k = 0; k < 96; k++) { const y = h - (k / 96) * h; c.fillRect(0, y, k % 10 ? w * 0.35 : w * 0.7, k % 10 ? 2 : 4); } });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshBasicMaterial({ map: marks, toneMapped: false }));
  g.add(strip);
  const reel = add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.35, 24).rotateX(Math.PI / 2), plastic('#ffd21e', 0.4));
  const tag = label('96 m', 6.4, 2.6, { bg: 'rgba(255,210,30,.96)', fg: '#16131f' }); g.add(tag);
  return Object.assign(g, {
    unroll(p) { const h = Math.max(0.01, height * p); strip.scale.y = h; strip.position.y = h / 2; strip.material.map.repeat.set(1, p || 0.001); strip.material.map.offset.y = 0; reel.position.y = 0; tag.position.set(-1.5, h + 2.0, 0.1); tag.visible = p > 0.95; tag.scale.setScalar(p > 0.95 ? 1 : 0.01); },
  });
}

/** A gold X on the pavement: "stand here". */
export function buildSpot() {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: '#ffcf33', toneMapped: false });
  for (const a of [0.785, -0.785]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.02, 0.14), m); b.rotation.y = a; g.add(b); }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 32).rotateX(Math.PI / 2), m); g.add(ring);
  return g;
}

/** A beer mat: a round card, white with a red ring and a plain gold centre (no brand). `size` is its radius. */
export function buildBeerMat(size = 1) {
  const map = tex(512, 512, (c, w) => {
    c.fillStyle = '#f6f2e8'; c.beginPath(); c.arc(w / 2, w / 2, w / 2, 0, 7); c.fill();
    c.strokeStyle = '#c8202a'; c.lineWidth = 40; c.beginPath(); c.arc(w / 2, w / 2, w * 0.4, 0, 7); c.stroke();
    c.fillStyle = '#e8b030'; c.beginPath(); c.arc(w / 2, w / 2, w * 0.22, 0, 7); c.fill();
    c.fillStyle = '#c8202a'; c.font = '900 64px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('CHEERS', w / 2, w / 2 + 4);
  });
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(size, size, size * 0.06, 48), new THREE.MeshStandardMaterial({ map, roughness: 0.85 }), [0, size * 0.03, 0]);
  return g;
}

/** A surveyor's level on a tripod: yellow legs, the instrument, a red beam (`beam(len)`, along +z of the group). */
export function buildLevel() {
  const g = new THREE.Group(), yellow = paint('#f2c418', { rough: 0.4, coat: 0.4 });
  for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI * 2; const l = add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.75, 8), yellow, [Math.sin(a) * 0.14, 0.35, Math.cos(a) * 0.14]); l.rotation.set(Math.cos(a) * 0.4, 0, -Math.sin(a) * 0.4); }
  const head = grp(g, 0, 0.74, 0);
  add(head, new THREE.BoxGeometry(0.16, 0.12, 0.26), plastic('#e8e8e4', 0.3));
  add(head, new THREE.CylinderGeometry(0.045, 0.05, 0.18, 14).rotateX(Math.PI / 2), plastic('#2a2a2e', 0.3), [0, 0.07, 0.05]);
  const ray = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: '#ff3030', toneMapped: false, transparent: true, opacity: 0.9 }));
  ray.position.set(0, 0.07, 0.14); head.add(ray);
  return Object.assign(g, { head, beam(len) { ray.visible = len > 0.01; ray.scale.z = Math.max(0.01, len); } });
}

/** A yellow digger (front loader). Faces +x. `lift(p)`, `roll(d)`. Made for the Dome Short; bigger here. */
export function buildDigger() {
  const g = new THREE.Group();
  const yellow = paint('#f2b818', { rough: 0.35, coat: 0.6, grime: 0.35 }), black = matte('#1a1a1a', 0.8);
  add(g, new THREE.BoxGeometry(0.9, 0.22, 0.42), yellow, [0, 0.3, 0]);
  add(g, new THREE.BoxGeometry(0.4, 0.2, 0.4), yellow, [-0.25, 0.5, 0]);
  const cab = grp(g, 0.1, 0.42, 0);
  add(cab, new THREE.BoxGeometry(0.34, 0.4, 0.36), glass('#24343e', 0.05), [0, 0.2, 0]);
  for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) add(cab, new THREE.BoxGeometry(0.03, 0.42, 0.03), yellow, [x, 0.2, z]);
  add(cab, new THREE.BoxGeometry(0.38, 0.03, 0.4), yellow, [0, 0.41, 0]);
  add(cab, new THREE.SphereGeometry(0.03, 10, 8), lamp('#ff9a2a', 2), [0, 0.45, 0]);
  const wheels = [];
  for (const [x, z, r] of [[0.3, 0.24, 0.16], [0.3, -0.24, 0.16], [-0.3, 0.24, 0.2], [-0.3, -0.24, 0.2]]) {
    const w = grp(g, x, r, z);
    add(w, new THREE.CylinderGeometry(r, r, 0.12, 22).rotateX(Math.PI / 2), black);
    add(w, new THREE.CylinderGeometry(r * 0.5, r * 0.5, 0.125, 14).rotateX(Math.PI / 2), yellow);
    wheels.push([w, r]);
  }
  const loader = grp(g, 0.2, 0.42, 0);
  for (const s of [-1, 1]) add(loader, new THREE.BoxGeometry(0.55, 0.06, 0.05), yellow, [0.27, 0, s * 0.2]);
  const bucket = grp(loader, 0.58, 0, 0);
  add(bucket, new THREE.BoxGeometry(0.06, 0.22, 0.5), black, [0.04, -0.06, 0]);
  add(bucket, new THREE.BoxGeometry(0.2, 0.04, 0.5), black, [0.12, -0.17, 0]);
  const dirt = add(bucket, new THREE.SphereGeometry(0.14, 12, 8), matte('#6a4a2e'), [0.1, -0.1, 0]); dirt.scale.set(1, 0.6, 1.4);
  return Object.assign(g, {
    lift(p) { loader.rotation.z = -0.35 + 0.75 * p; bucket.rotation.z = 0.35 - 0.75 * p; },
    roll(d) { wheels.forEach(([w, r]) => { w.rotation.z = -d / r; }); },
    dirt(on) { dirt.visible = on; },
  });
}

/* ------------------------------------------------------------- section --- */

/** A box of earth whose texture is laid by world position, so the layers run on across boxes: paving at the top,
 * made ground, then the blue-grey London clay with darker bands. */
function soilMat() {
  const map = tex(1024, 1024, (c, w, h) => pixels(c, w, h, (u, v) => {
    const depth = v * 20;                               // 0 at the top (y 0) to 20 down
    const n = noise(u * 12, v * 12, 3, 4), fine = noise(u * 80, v * 80, 2, 3);
    if (depth < 0.3) { const j = (u * 60) % 1 < 0.04; const k = j ? 0.55 : 0.78 + fine * 0.1; return [170 * k, 166 * k, 158 * k]; }
    if (depth < 3) { const k = 0.7 + n * 0.25 + fine * 0.08; return [124 * k, 92 * k, 62 * k]; }
    if (depth < 5) { const k = 0.75 + n * 0.25 + fine * 0.1; return [168 * k, 140 * k, 96 * k]; }  // gravel
    const band = Math.sin(depth * 1.3 + n * 2) > 0.85 ? 0.85 : 1;
    const k = (0.72 + n * 0.22 + fine * 0.08) * band; return [104 * k, 112 * k, 118 * k];       // London clay
  }));
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.95 });
}
function soilBox(parent, mat, x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) + 30) / 60, 1 - (-p.getY(k)) / 20);
  const m = add(parent, geo, mat);
  return m;
}

/** A small toy car (a parked car in the car park), facing +x. */
export function buildCar(colour) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(1.3, 0.32, 0.6), paint(colour, { rough: 0.25, coat: 0.9 }), [0, 0.3, 0]);
  add(g, new THREE.BoxGeometry(0.7, 0.26, 0.56), glass('#1a2630', 0.05), [-0.08, 0.58, 0]);
  for (const x of [-0.42, 0.42]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.15, 0.15, 0.1, 16).rotateX(Math.PI / 2), rubber(), [x, 0.15, s * 0.28]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.02, 0.07, 0.12), lamp('#fff6d8', 1.2), [0.66, 0.36, s * 0.2]);
  return g;
}

/** The tunnel boring machine, cut in half like the tunnel: a yellow shield, the cutter wheel (`spin(a)`), the gantry
 * behind it. Faces +x; length about 7. */
export function buildBorer() {
  const g = new THREE.Group(), r = TUBE.r - 0.12;
  const yellow = paint('#f2b818', { rough: 0.35, coat: 0.5, grime: 0.3 });
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 4, 32, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), yellow);
  shield.material = yellow.clone(); shield.material.side = THREE.DoubleSide; shield.castShadow = true; g.add(shield);
  const wheel = grp(g, 2.05, 0, 0);
  const steel = metal('#8a8e94', 0.35);
  add(wheel, new THREE.CylinderGeometry(r, r, 0.25, 32, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), steel);
  const spokes = grp(wheel, 0.15, 0, 0);
  for (let k = 0; k < 6; k++) { const s = add(spokes, new THREE.BoxGeometry(0.12, r * 2, 0.22), metal('#5a5e64', 0.4)); s.rotation.x = (k / 6) * Math.PI; }
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, rr = r * (0.3 + (k % 3) * 0.25); add(spokes, new THREE.ConeGeometry(0.08, 0.2, 6).rotateZ(-Math.PI / 2), metal('#d8dade', 0.2), [0.12, Math.sin(a) * rr, Math.cos(a) * rr]); }
  // The gantry behind: a little train of frames and a conveyor.
  for (let k = 0; k < 3; k++) { const f = grp(g, -3 - k * 1.6, -r + 0.6, -0.4); add(f, new THREE.BoxGeometry(1.4, 0.9, 0.9), paint('#d8d8d4', { rough: 0.5 })); add(f, new THREE.SphereGeometry(0.06, 8, 6), lamp('#ffcf70', 2), [0, 0.55, 0.3]); }
  add(g, new THREE.BoxGeometry(5, 0.08, 0.4), rubber('#222'), [-4, -r + 1.2, -0.2]);
  return Object.assign(g, { spin(a) { spokes.rotation.x = a; } });
}

/**
 * The cutaway: earth cut open at z = FACE with the car park, tunnel and shaft as hollows; the tower on its
 * foundation (both in `tilt`, pivoting at the middle of the foundation's foot); grout pipes and blobs; a back wall.
 */
export function buildSection() {
  const g = new THREE.Group(); g.position.copy(SECTION);
  const soil = soilMat();
  const Z0 = -20, D = 20;
  // Earth around the hollows: left of the car park, under it, the strip between it and the shaft (round the
  // foundation), right of the shaft, and everything below down to the tunnel and under it.
  soilBox(g, soil, -30, CAR.x0, TUBE.y + TUBE.r, 0, Z0, FACE);
  soilBox(g, soil, CAR.x0, CAR.x1, TUBE.y + TUBE.r, CAR.y0, Z0, FACE);
  soilBox(g, soil, CAR.x0, CAR.x1, CAR.y1, 0, Z0, FACE);
  soilBox(g, soil, CAR.x1, SHAFT.x0, TUBE.y + TUBE.r, 0, Z0, FACE);
  soilBox(g, soil, SHAFT.x0, SHAFT.x1, TUBE.y + TUBE.r, SHAFT.y0, Z0, FACE);
  soilBox(g, soil, SHAFT.x1, 30, TUBE.y + TUBE.r, 0, Z0, FACE);
  soilBox(g, soil, -30, 30, -20, TUBE.y - TUBE.r, Z0, FACE);
  // The car park: concrete walls behind, three decks, lights, parked cars added by the scene.
  const conc = new THREE.MeshStandardMaterial({ color: '#a8a49c', roughness: 0.9 });
  const park = grp(g, 0, 0, 0);
  add(park, new THREE.BoxGeometry(CAR.x1 - CAR.x0, CAR.y1 - CAR.y0, 0.3), conc, [(CAR.x0 + CAR.x1) / 2, (CAR.y0 + CAR.y1) / 2, -6]);
  const decks = [CAR.y0, -4.8, -2.7].map((y) => add(park, new THREE.BoxGeometry(CAR.x1 - CAR.x0, 0.22, 6 + FACE), conc, [(CAR.x0 + CAR.x1) / 2, y + 0.11, (FACE - 6) / 2]));
  for (const y of [-5.0, -2.9, -0.8]) for (let x = CAR.x0 + 1; x < CAR.x1; x += 2.5) add(park, new THREE.BoxGeometry(0.8, 0.06, 0.2), lamp('#f4f8ff', 1.4), [x, y, -1]);
  for (const x of [CAR.x0 + 0.1, CAR.x1 - 0.1]) add(park, new THREE.BoxGeometry(0.2, CAR.y1 - CAR.y0, 6 + FACE), conc, [x, (CAR.y0 + CAR.y1) / 2, (FACE - 6) / 2]);
  // Painted bays on the decks.
  const bay = new THREE.MeshBasicMaterial({ color: '#f4f2e8' });
  for (const y of [CAR.y0, -4.8, -2.7]) for (let x = CAR.x0 + 0.6; x < CAR.x1; x += 1.6) add(park, new THREE.BoxGeometry(0.05, 0.01, 1.6), bay, [x, y + 0.23, 0.4], false);
  // The tunnel: the back half of a tube along x, grey segments.
  const seg = tex(256, 64, (c, w, h) => { c.fillStyle = '#76767a'; c.fillRect(0, 0, w, h); c.fillStyle = '#7a7a76'; for (let x = 0; x < w; x += 32) c.fillRect(x, 0, 3, h); for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 2); }, { repeat: [20, 1] });
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(TUBE.r, TUBE.r, 60, 40, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: seg, roughness: 0.8, side: THREE.DoubleSide }));
  tunnel.position.set(0, TUBE.y, FACE); tunnel.receiveShadow = true; g.add(tunnel);
  // The shaft: concrete-lined, with a ladder.
  add(g, new THREE.BoxGeometry(SHAFT.x1 - SHAFT.x0, -SHAFT.y0, 0.2), conc, [(SHAFT.x0 + SHAFT.x1) / 2, SHAFT.y0 / 2, -0.6]);
  for (let y = SHAFT.y0 + 0.5; y < 0; y += 0.5) add(g, new THREE.BoxGeometry(0.5, 0.04, 0.04), metal('#c8c8c8', 0.3), [SHAFT.x0 + 0.4, y, -0.4]);
  // The tower and its foundation, tilting together.
  const tilt = grp(g, 0, -FOUND.depth, 0);
  const found = add(tilt, new THREE.BoxGeometry(FOUND.half * 2, FOUND.depth, FOUND.half * 2 + 0.6), new THREE.MeshStandardMaterial({ color: '#8c8880', roughness: 0.9 }), [0, FOUND.depth / 2, -0.3 + 0.0]);
  found.scale.z = (FACE + 0.02 + FOUND.half) / (FOUND.half * 2 + 0.6); found.position.z = (FACE + 0.02 - FOUND.half) / 2;
  const tower = buildTower(); tower.position.y = FOUND.depth; tilt.add(tower);
  // The gap that opens under the foundation as it tips: a dark wedge on its high (east) side.
  const wedge = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#16110c' }));
  wedge.position.z = FACE + 0.02; g.add(wedge);
  // The grout: pipes from the shaft under the foundation, the blobs they feed.
  const pipes = [], blobs = [];
  const grey = new THREE.MeshStandardMaterial({ color: '#c4c2bc', roughness: 0.6 });
  [-2.2, -0.6, 1.0, 2.4].forEach((x, k) => {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(SHAFT.x0 + 0.3, -6 + k * 0.5, FACE + 0.08), new THREE.Vector3(4.5, -4.6 + k * 0.2, FACE + 0.08), new THREE.Vector3(x, -FOUND.depth - 0.7, FACE + 0.08)]);
    const pipe = add(g, new THREE.TubeGeometry(curve, 30, 0.1, 8), paint('#e8501a', { rough: 0.4 })); pipes.push(pipe);
    const blob = add(g, new THREE.SphereGeometry(1, 24, 16), grey, [x, -FOUND.depth - 0.7, FACE + 0.05]); blob.scale.set(1.2, 0.5, 0.2); blobs.push(blob);
  });
  // Behind it all: the sky is the stage's; a pale stone wall of the Palace far behind for scale.
  return Object.assign(g, {
    tilt, tower, park, decks,
    lean(a) {
      tilt.rotation.z = a;
      // The wedge: from the foundation's east corner down to where the soil was.
      const s = Math.max(0, a), h = Math.sin(s) * FOUND.half, d = -FOUND.depth;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute([0, d, 0, FOUND.half, d, 0, FOUND.half * Math.cos(s), d + h, 0], 3));
      wedge.geometry.dispose(); wedge.geometry = geo; wedge.visible = h > 0.01;
    },
    pipes(p) { pipes.forEach((m, k) => { m.visible = p > k * 0.15; }); },
    grout(p) { blobs.forEach((b, k) => { const q = Math.max(0, Math.min(1, p * 1.3 - k * 0.1)); b.visible = q > 0.01; b.scale.set(1.2 * q, 0.5 * q, 0.2); }); },
  });
}

/** The drill rig at the top of the shaft: a tracked base, a tall mast, a turning drill rod down into the shaft. */
export function buildRig() {
  const g = new THREE.Group(), red = paint('#d8402a', { rough: 0.35, coat: 0.5 });
  add(g, new THREE.BoxGeometry(1.6, 0.4, 1.0), rubber('#202020'), [0, 0.2, 0]);
  add(g, new THREE.BoxGeometry(1.4, 0.7, 0.9), red, [0, 0.75, 0]);
  add(g, new THREE.BoxGeometry(0.5, 0.5, 0.8), glass('#24343e', 0.05), [-0.4, 1.35, 0]);
  const mast = add(g, new THREE.BoxGeometry(0.25, 4, 0.25), red, [0.55, 2.6, 0]);
  void mast;
  const rod = add(g, new THREE.CylinderGeometry(0.08, 0.08, 1, 8), metal('#b8bcc2', 0.3));
  return Object.assign(g, { drill(depth, a) { rod.scale.y = depth + 4; rod.position.set(0.55, 4.5 - (depth + 4) / 2, 0); rod.rotation.y = a; } });
}

/* ------------------------------------------------------------------ pub --- */

/** A pub corner: dark floorboards, wood panelling, a window with warm light, a round table on three legs (one short,
 * `wobble(a)` rocks it), a pint (`slosh(a)`), and the beer mat (placed by the scene). Table top at y 0.27. */
export function buildPub() {
  const g = new THREE.Group(); g.position.copy(PUB);
  add(g, new THREE.BoxGeometry(3, 0.02, 3), wood('#3a2416', { repeat: [4, 4], coat: 0.6 }), [0, -0.01, 0]);
  const panel = wood('#5a3420', { repeat: [3, 1], coat: 0.7 });
  add(g, new THREE.BoxGeometry(3, 1.2, 0.04), panel, [0, 0.6, -0.8]);
  add(g, new THREE.BoxGeometry(0.04, 1.2, 3), panel, [-1.2, 0.6, 0]);
  add(g, new THREE.BoxGeometry(0.6, 0.45, 0.02), lamp('#ffcf88', 0.5), [0.35, 0.65, -0.775]);
  for (const x of [0.05, 0.35, 0.65]) add(g, new THREE.BoxGeometry(0.02, 0.47, 0.03), wood('#2a1a10'), [x, 0.65, -0.77]);
  const glow = new THREE.PointLight('#ffcf88', 1.6, 3, 2); glow.position.set(0.3, 0.8, -0.3); g.add(glow);
  const table = grp(g, 0, 0, 0);
  const top = add(table, new THREE.CylinderGeometry(0.22, 0.22, 0.025, 40), wood('#6a3a1c', { coat: 0.9 }), [0, 0.27, 0]);
  void top;
  add(table, new THREE.CylinderGeometry(0.025, 0.03, 0.2, 12), metal('#2a2a2a', 0.4), [0, 0.16, 0]);
  const feet = [0, 1, 2].map((k) => { const a = (k / 3) * Math.PI * 2 + 0.5; const f = add(table, new THREE.BoxGeometry(0.17, 0.02, 0.03), metal('#2a2a2a', 0.4), [Math.cos(a) * 0.08, 0.012 + (k === 0 ? 0.004 : 0), Math.sin(a) * 0.08]); f.rotation.y = -a; return f; });
  void feet;
  add(table, new THREE.CylinderGeometry(0.025, 0.03, 0.06, 12), metal('#2a2a2a', 0.4), [0, 0.04, 0]);
  const pint = grp(table, 0.06, 0.283, 0.03);
  add(pint, new THREE.CylinderGeometry(0.028, 0.024, 0.09, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transmission: 0.9, transparent: true, opacity: 0.35, side: THREE.DoubleSide }), [0, 0.045, 0]);
  const beer = add(pint, new THREE.CylinderGeometry(0.026, 0.022, 0.07, 24), new THREE.MeshPhysicalMaterial({ color: '#c8781c', roughness: 0.1, transparent: true, opacity: 0.92 }), [0, 0.036, 0]);
  const foam = add(pint, new THREE.CylinderGeometry(0.027, 0.026, 0.014, 24), matte('#f4ecd8', 0.9), [0, 0.078, 0]);
  return Object.assign(g, { table, pint, wobble(a) { table.rotation.z = a; }, slosh(a) { beer.rotation.z = -a * 0.6; foam.rotation.z = -a * 0.6; } });
}
