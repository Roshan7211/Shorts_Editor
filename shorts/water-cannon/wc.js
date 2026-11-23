/*
 * The places and props of "These trucks were never used", in the Wobbly Bridge's toy London (a person is about 0.65
 * tall; one unit is about 2.8 m), bright and soft like the Mound:
 *
 *   buildTruck()     a chunky blue-and-white water cannon: cab, tank, roof turret with its nozzle (`aim(yaw, pitch)`),
 *                    six wheels, a stripe, a plate. `rust(p)` turns it brown and spotty, `cap(p)` sends a hubcap
 *                    rolling off, `squash(p)` flattens it (the crusher). Faces +x, about 3.4 long.
 *   buildSheet()     a grey dust sheet to throw over a truck (`on` visible/hidden by the scene).
 *   buildGarage()    a long grey shed open at its +z face, with a roller door that comes down (`door(p)`, 0 open, 1 shut).
 *   buildScrap()     a scrapyard: gravel, a fence, piles of old cars, a crusher (`press(p)`: 0 lid up, 1 lid down) and
 *                    a gantry magnet (`magnet(x, y, z)`) with its cable.
 *   buildJet()       the water: a stream of drops along an arc from the nozzle (`update(from, yaw, pitch, t, on)`).
 *   buildPitch()     a little green football pitch with goals, a ball and a YOUTH CLUB sign.
 *   buildTumble()    a tumbleweed (`roll(p)`).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';
import { buildSign } from './base.js';

const TAU = Math.PI * 2;
const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });

/* ------------------------------------------------------------------ the truck --- */

export const TRUCK_L = 3.4, TRUCK_W = 1.1;

export function buildTruck() {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const blue = toy('#1d5fc4', { roughness: 0.4 }), white = toy('#f2f4f7', { roughness: 0.45 }), dark = toy('#1b1f26', { roughness: 0.5 });
  const glass = toy('#9fd2f2', { roughness: 0.15, metalness: 0.1 });
  const paints = [blue, white];
  // Chassis and the long tank body, the cab at the front (+x).
  put(g, new RoundedBoxGeometry(TRUCK_L, 0.3, TRUCK_W - 0.1, 2, 0.05), dark, 0, 0.36, 0);
  put(g, new RoundedBoxGeometry(2.2, 0.85, TRUCK_W, 4, 0.18), blue, -0.5, 0.98, 0);
  put(g, new RoundedBoxGeometry(2.24, 0.2, TRUCK_W + 0.02, 3, 0.06), white, -0.5, 0.95, 0);       // the white stripe
  put(g, new RoundedBoxGeometry(0.95, 0.95, TRUCK_W - 0.04, 4, 0.2), blue, 1.2, 1.03, 0);          // the cab
  put(g, new THREE.BoxGeometry(0.06, 0.34, TRUCK_W - 0.18), glass, 1.68, 1.3, 0).rotation.z = 0.25;   // windscreen
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.46, 0.3, 0.04), glass, 1.16, 1.3, s * (TRUCK_W / 2 - 0.01));
  put(g, new RoundedBoxGeometry(0.1, 0.34, TRUCK_W - 0.1, 2, 0.04), white, 1.72, 0.7, 0);          // bumper
  for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.075, 12, 8), toy('#fff2b8', { emissive: '#fff2b8', emissiveIntensity: 0.5 }), 1.72, 0.9, s * 0.34);
  // The light bar on the cab roof, blue.
  for (const s of [-1, 1]) put(g, new RoundedBoxGeometry(0.1, 0.09, 0.32, 2, 0.03), toy('#2f86ff', { emissive: '#2f86ff', emissiveIntensity: 0.7 }), 1.2, 1.55, s * 0.2);
  // The plate on the back, a little sign on the side.
  const plate = canvasTexture(256, 96, (c, w, h) => { c.fillStyle = '#f7f7f2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#16131f'; c.lineWidth = 8; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#16131f'; c.font = '900 54px "Montserrat", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('WW 9000', w / 2, h / 2 + 3); });
  put(g, new THREE.BoxGeometry(0.02, 0.2, 0.52), new THREE.MeshStandardMaterial({ map: plate }), -1.62, 0.5, 0).rotation.y = Math.PI;
  const word = canvasTexture(512, 128, (c, w, h) => { c.fillStyle = '#f2f4f7'; c.font = '900 92px "Montserrat", Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('POLIZEI', w / 2, h / 2 + 4); });
  word.colorSpace = THREE.SRGBColorSpace;
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: word, transparent: true })); m.position.set(-0.5, 1.18, s * (TRUCK_W / 2 + 0.012)); m.rotation.y = s > 0 ? 0 : Math.PI; g.add(m); }
  // The roof turret: a base, a swivel, a barrel with a flared nozzle.
  const turret = new THREE.Group(); turret.position.set(-0.4, 1.46, 0); g.add(turret);
  put(turret, new THREE.CylinderGeometry(0.2, 0.26, 0.14, 20), white, 0, 0.05, 0);
  const barrel = new THREE.Group(); barrel.position.y = 0.2; turret.add(barrel);
  put(barrel, new THREE.CylinderGeometry(0.1, 0.1, 0.34, 14).rotateZ(Math.PI / 2), dark, 0, 0, 0).position.x = 0.12;
  put(barrel, new THREE.CylinderGeometry(0.09, 0.14, 0.26, 14).rotateZ(-Math.PI / 2), white, 0.4, 0, 0);
  put(barrel, new THREE.CylinderGeometry(0.16, 0.16, 0.1, 14).rotateZ(Math.PI / 2), dark, -0.08, 0, 0);
  // Six wheels: three a side, with hubcaps.
  const wheels = [], caps = [];
  for (const x of [1.15, -0.7, -1.35]) for (const s of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(x, 0.3, s * (TRUCK_W / 2 - 0.02)); g.add(w); wheels.push(w);
    put(w, new THREE.CylinderGeometry(0.3, 0.3, 0.26, 20).rotateX(Math.PI / 2), toy('#15171a', { roughness: 0.8 }), 0, 0, 0);
    const cap = put(w, new THREE.CylinderGeometry(0.14, 0.14, 0.04, 16).rotateX(Math.PI / 2), toy('#cfd5dc', { metalness: 0.7, roughness: 0.3 }), 0, 0, s * 0.14);
    caps.push({ cap, w, s, x });
  }
  // Rust: spots of brown over every painted surface, faded in.
  const rustTex = canvasTexture(128, 128, (c, w, h) => { const r = rng(5); c.clearRect(0, 0, w, h); for (let k = 0; k < 40; k++) { c.fillStyle = `rgba(${130 + r() * 40},${62 + r() * 24},22,${0.45 + r() * 0.4})`; c.beginPath(); c.arc(r() * w, r() * h, 3 + r() * 11, 0, TAU); c.fill(); } });
  const rustM = [];
  g.traverse((o) => { if (o.isMesh && (o.material === blue || o.material === white)) { const m = o.material.clone(); m.userData.base = o.material.color.clone(); m.map = null; o.material = m; rustM.push(m); } });
  const rusty = new THREE.Color('#a3622c'), grey = new THREE.Color('#6e7276');
  return Object.assign(root, {
    turret, barrel,
    aim(yaw, pitch) { turret.rotation.y = yaw; barrel.rotation.z = pitch; },
    rust(p) { rustM.forEach((m) => { if (p < 0.5) m.color.copy(m.userData.base).lerp(grey, p * 1.8); else m.color.copy(grey).lerp(rusty, (p - 0.5) * 1.7); m.roughness = 0.55 + 0.4 * p; }); return root; },
    // The hubcap of the front left wheel pops off and rolls away across the ground (p 0..1).
    cap(p) {
      const c = caps[1].cap, w = caps[1].w;
      if (p <= 0) { w.add(c); c.position.set(0, 0, caps[1].s * 0.14); c.rotation.set(Math.PI / 2, 0, 0); return; }
      root.add(c); const d = p * 5, hop = Math.abs(Math.sin(p * 11)) * 0.18 * (1 - p);
      c.position.set(1.15 + 0.4 * Math.min(1, p * 3), 0.14 + hop, caps[1].s * (0.6 + d * 0.5)); c.rotation.set(Math.PI / 2, 0, p * 40);
    },
    squash(p) { g.scale.y = 1 - 0.78 * p; g.scale.x = 1 + 0.12 * p; g.scale.z = 1 + 0.2 * p; return root; },
    spin(d) { wheels.forEach((w) => { w.children[0].rotation.z -= d / 0.3; }); },
  });
}

/** A grey dust sheet draped over a truck. */
export function buildSheet() {
  const g = new THREE.Group();
  const m = toy('#b9bec6', { roughness: 0.95 });
  const geo = new RoundedBoxGeometry(TRUCK_L + 0.35, 2.1, TRUCK_W + 0.4, 6, 0.55); geo.translate(0, 1.02, 0);
  const pos = geo.attributes.position, r = rng(17);
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); const f = 0.05 * Math.sin(x * 5 + z * 3) + 0.03 * Math.sin(z * 9 + y * 4); pos.setXYZ(i, x + f, y + (y > 0.2 ? f : 0), z + f * 0.8); if (y < 0.08) pos.setY(i, 0.04); }
  geo.computeVertexNormals();
  put(g, geo, m);
  return g;
}

/* ----------------------------------------------------------------- the garage --- */

export const GARAGE = { w: 11, d: 9, h: 5 };

export function buildGarage() {
  const g = new THREE.Group(), { w, d, h } = GARAGE;
  const wall = toy('#a9b0bd', { roughness: 0.85 }), roof = toy('#7a828c', { roughness: 0.7 });
  put(g, new THREE.BoxGeometry(w + 14, 0.2, d + 20), toy('#9a9ea4', { roughness: 0.95 }), 0, -0.1, 4);          // concrete apron
  put(g, new THREE.BoxGeometry(w, 0.12, d), toy('#b8bcc2', { roughness: 0.9 }), 0, 0.02, 0);                    // floor
  put(g, new THREE.BoxGeometry(w, h, 0.3), wall, 0, h / 2, -d / 2);                                              // back wall
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(0.3, h, d), wall, s * w / 2, h / 2, 0);                  // side walls
  put(g, new THREE.BoxGeometry(w + 0.6, 0.35, d + 0.6), roof, 0, h + 0.15, 0);                                  // roof
  put(g, new THREE.BoxGeometry(w + 0.2, 0.9, 0.4), wall, 0, h - 0.45, d / 2);                                    // the lintel
  // A hazard stripe along the lintel, yellow and black, so the front is not a blank wall.
  for (let k = 0; k < 22; k++) put(g, new THREE.BoxGeometry(0.5, 0.3, 0.06), toy(k % 2 ? '#f2c418' : '#1b1d20', { roughness: 0.6 }), -w / 2 + 0.4 + k * 0.5, h - 0.2, d / 2 + 0.18).rotation.z = 0;
  // Roller door: a stack of slats that lowers from the lintel.
  const door = new THREE.Group(); door.position.set(0, h - 0.9, d / 2 - 0.05); g.add(door);
  const slats = [];
  const slatM = toy('#e8ebee', { roughness: 0.5 });
  const slatM2 = toy('#c3c9d2', { roughness: 0.5 });
  for (let k = 0; k < 14; k++) { const s = put(door, new THREE.BoxGeometry(w - 0.4, 0.3, 0.1), k % 2 ? slatM2 : slatM, 0, -0.15 - k * 0.3, 0); slats.push(s); }
  // A few shelves and drums at the back, so the shed looks used.
  const r = rng(3);
  for (let k = 0; k < 6; k++) put(g, new THREE.CylinderGeometry(0.28, 0.28, 0.7, 12), toy(['#d8453a', '#e8b422', '#3d7fd6'][k % 3], { roughness: 0.5 }), -4.6 + k * 0.55, 0.4, -d / 2 + 0.7);
  for (let k = 0; k < 3; k++) put(g, new THREE.BoxGeometry(1.4, 0.9 + r() * 0.6, 0.9), toy('#c79a5a', { roughness: 0.8 }), 3.2 + k * 0.9, 0.5, -d / 2 + 0.8);
  return Object.assign(g, { door(p) { slats.forEach((s, k) => { s.position.y = -0.15 - k * 0.3 * p; }); } });
}

/* ---------------------------------------------------------------- the scrapyard --- */

export function buildScrap() {
  const g = new THREE.Group(), r = rng(31);
  put(g, new THREE.BoxGeometry(120, 0.2, 90), toy('#a59a86', { roughness: 1 }), 0, -0.1, 0);                       // gravel
  const fence = toy('#7a828c', { metalness: 0.5, roughness: 0.5 });
  for (let x = -40; x <= 40; x += 2.5) { put(g, new THREE.CylinderGeometry(0.05, 0.05, 3, 6), fence, x, 1.5, -30); }
  put(g, new THREE.BoxGeometry(80, 0.08, 0.08), fence, 0, 2.7, -30); put(g, new THREE.BoxGeometry(80, 0.08, 0.08), fence, 0, 1.2, -30);
  // Piles of old cars: boxes in faded colours, stacked and crushed.
  const tones = ['#a64b3c', '#4a6f9a', '#8a8f55', '#b89a3c', '#6a6e75', '#7a4e8a'];
  const pile = (x, z, n) => { for (let k = 0; k < n; k++) { const row = Math.floor(k / 3), col = k % 3; const s = 1.2 + r() * 0.5; const m = put(g, new RoundedBoxGeometry(2.1 * s, 0.7 + r() * 0.3, 1.2 * s, 2, 0.08), toy(tones[(k + Math.abs(Math.round(x))) % 6], { roughness: 0.7, metalness: 0.2 }), x + (col - 1) * 2.3 + r() * 0.3, 0.45 + row * 0.8, z + r() * 0.4); m.rotation.y = (r() - 0.5) * 0.4; } };
  pile(-18, -16, 9); pile(16, -18, 12); pile(-26, 2, 6); pile(24, 6, 6); pile(0, -24, 9);
  // The crusher at the middle: a base plate, two posts, a lid that drops (`press`).
  const steel = toy('#d6a21f', { roughness: 0.45, metalness: 0.3 }), grey = toy('#575d66', { roughness: 0.4, metalness: 0.6 });
  put(g, new THREE.BoxGeometry(6, 0.3, 4), grey, 0, 0.15, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, new THREE.BoxGeometry(0.4, 4.6, 0.4), steel, sx * 2.9, 2.3, sz * 1.9);
  put(g, new THREE.BoxGeometry(6.4, 0.5, 4.4), steel, 0, 4.7, 0);
  const lid = new THREE.Group(); g.add(lid);
  put(lid, new THREE.BoxGeometry(5.4, 0.7, 3.4), grey, 0, 0, 0);
  for (let k = -2; k <= 2; k++) put(lid, new THREE.BoxGeometry(0.18, 0.25, 3.4), toy('#2a2e34'), k * 1.0, -0.4, 0);
  // The gantry magnet: a rail across the yard, a trolley, a cable and a round magnet.
  const gantry = new THREE.Group(); g.add(gantry);
  for (const s of [-1, 1]) put(gantry, new THREE.BoxGeometry(0.5, 9, 0.5), steel, s * 10, 4.5, -0.8);
  put(gantry, new THREE.BoxGeometry(20.5, 0.6, 0.6), steel, 0, 9, -0.8);
  const trolley = new THREE.Group(); gantry.add(trolley); trolley.position.set(0, 8.6, -0.8);
  put(trolley, new THREE.BoxGeometry(1.4, 0.5, 1), grey, 0, 0, 0);
  const cable = put(trolley, new THREE.CylinderGeometry(0.05, 0.05, 1, 6), toy('#1b1d20'), 0, -1, 0);
  const mag = new THREE.Group(); g.add(mag);
  put(mag, new THREE.CylinderGeometry(0.9, 1.05, 0.5, 24), toy('#c43a3a', { roughness: 0.4 }), 0, 0, 0);
  put(mag, new THREE.CylinderGeometry(0.95, 0.95, 0.12, 24), toy('#222'), 0, -0.3, 0);
  return Object.assign(g, {
    press(p) { lid.position.y = 4.35 - p * 3.15; },
    hideMagnet(b) { mag.visible = !b; cable.visible = !b; },
    /** Puts the magnet at (x, y, z); the trolley and cable follow. */
    magnet(x, y, z) { mag.position.set(x, y, z); trolley.position.x = x; trolley.position.z = z; const len = 8.4 - y; cable.scale.y = Math.max(0.01, len); cable.position.y = -len / 2; },
  });
}

/* ------------------------------------------------------------------- the water --- */

export function buildJet(n = 46) {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: '#8fd3ff', roughness: 0.1, metalness: 0, transparent: true, opacity: 0.85, emissive: '#3aa0ff', emissiveIntensity: 0.15 });
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 8, 6), m, n); mesh.frustumCulled = false; g.add(mesh);
  const o = new THREE.Object3D();
  return Object.assign(g, {
    /** `from` the nozzle tip (world), the stream heading along `yaw` (about y) and rising at `pitch`, speed `v`, shown if `on`. */
    update(from, yaw, pitch, t, on, v = 9.5) {
      mesh.visible = on; if (!on) return;
      const dx = Math.cos(yaw) * Math.cos(pitch), dz = -Math.sin(yaw) * Math.cos(pitch), dy = Math.sin(pitch);
      for (let k = 0; k < n; k++) {
        const life = (((t * 1.6 + k / n) % 1) + 1) % 1, tt = life * 1.25;
        o.position.set(from.x + dx * v * tt, Math.max(0.06, from.y + dy * v * tt - 4.9 * tt * tt), from.z + dz * v * tt);
        o.scale.setScalar(0.6 + 0.8 * life); o.updateMatrix(); mesh.setMatrixAt(k, o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/* --------------------------------------------------------------- the youth pitch --- */

export function buildPitch() {
  const g = new THREE.Group();
  put(g, new THREE.BoxGeometry(80, 0.2, 60), toy('#7fb85a', { roughness: 0.95 }), 0, -0.1, 0);
  put(g, new THREE.BoxGeometry(24, 0.04, 14), toy('#5fa042', { roughness: 0.95 }), 0, 0.02, 0);
  const line = toy('#f4f2e8'); for (const [x, z, w, d] of [[0, -7, 24, 0.12], [0, 7, 24, 0.12], [-12, 0, 0.12, 14], [12, 0, 0.12, 14], [0, 0, 0.12, 14]]) put(g, new THREE.BoxGeometry(w, 0.05, d), line, x, 0.06, z);
  put(g, new THREE.TorusGeometry(1.8, 0.05, 6, 30).rotateX(Math.PI / 2), line, 0, 0.07, 0);
  for (const s of [-1, 1]) { const post = toy('#ffffff'); for (const z of [-1.4, 1.4]) put(g, new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8), post, s * 12, 0.65, z); put(g, new THREE.BoxGeometry(0.06, 0.06, 2.9), post, s * 12, 1.3, 0); }
  const ball = put(g, new THREE.SphereGeometry(0.14, 16, 12), toy('#ffffff', { roughness: 0.4 }), 0, 0.16, 0);
  const sign = buildSign(['YOUTH', 'CLUB'], '#2a9d3f'); sign.scale.setScalar(2.2); sign.position.set(-9, 0, 9); g.add(sign);
  const trees = rng(9); for (let k = 0; k < 24; k++) { const x = -34 + trees() * 68, z = -26 - trees() * 6; put(g, new THREE.CylinderGeometry(0.15, 0.22, 2.2, 6), toy('#6b5640'), x, 1.1, z); put(g, new THREE.IcosahedronGeometry(1.7, 1), toy(['#4f8f3f', '#3f7a33', '#5a9a44'][k % 3], { roughness: 0.9 }), x, 3.2, z); }
  return Object.assign(g, { ball });
}

/** A tumbleweed: a spiky brown ball that rolls and hops. */
export function buildTumble() {
  const g = new THREE.Group();
  const m = toy('#a98a52', { roughness: 1 });
  const r = rng(2); for (let k = 0; k < 14; k++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.3 + r() * 0.15, 0.025, 4, 14), m); t.rotation.set(r() * 3, r() * 3, r() * 3); g.add(t); }
  return Object.assign(g, { roll(p) { g.rotation.z = -p * 18; g.rotation.x = p * 7; } });
}

/** A big gold padlock on the shut garage door (placed at the garage's front: the scene sets its x). */
export function buildPadlock() {
  const g = new THREE.Group(), gold = toy('#e0b04a', { metalness: 0.9, roughness: 0.25 });
  const body = put(g, new RoundedBoxGeometry(1.3, 1.1, 0.5, 4, 0.12), gold, 0, 1.7, GARAGE.d / 2 + 0.35);
  put(g, new THREE.TorusGeometry(0.42, 0.11, 10, 24, Math.PI), gold, 0, 2.25, GARAGE.d / 2 + 0.35);
  put(g, new THREE.CylinderGeometry(0.11, 0.11, 0.1, 12).rotateX(Math.PI / 2), toy('#2a2118'), 0, 1.75, GARAGE.d / 2 + 0.62);
  put(g, new THREE.BoxGeometry(0.08, 0.3, 0.1), toy('#2a2118'), 0, 1.55, GARAGE.d / 2 + 0.62);
  return g;
}
