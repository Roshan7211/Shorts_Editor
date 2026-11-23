/*
 * The place and the build of "Arthur builds a phone box" (Watch It Change #5).
 *
 * A British seaside promenade at dusk in the drizzle, plain and muted like the last two worlds: grey-green railings over
 * a dark grey sea, a pier and a headland on the horizon, Victorian lamp posts, wet paving, a bench. The only strong
 * colours are Arthur and the build, which ends red. The build is home-made from everyday things round the original
 * object, the phone: a car battery taped to its back; a pole on a flat trolley; a corrugated roof on four broom
 * handles; walls of four mismatched old front doors (glazed at the top, so his face shows); a bedside lamp on the
 * roof; a piggy bank and a hand-written "PHONE 50p" card on the door; then red paint. No brands anywhere.
 *
 * Units are metres. The promenade runs along x; the railing is at z -1.6 with the sea beyond; the camera looks in from
 * +z. The build stands at the origin, its door facing +z.
 */
import * as THREE from 'three';
import { add, decal, glass, lamp, metal, noise, once, paint, pixels, plastic, rubber, tex, wood } from './real.js';
import { clamp, rng } from './common3d.js';

export const RAIL_Z = -1.6, DECK = 0.15, BOXW = 0.92, DOORH = 2.05;
const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
export const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);
const show = (o, p) => { o.visible = p > 0.001; o.scale.setScalar(springIn(clamp(p))); };
function bar(parent, a, b, thick, material, round = true) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const geo = round ? new THREE.CylinderGeometry(thick / 2, thick / 2, d.length(), 12) : new THREE.BoxGeometry(thick, d.length(), thick);
  const m = add(parent, geo, material, A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/* -------------------------------------------------------------- promenade --- */

export function buildPromenade() {
  const g = new THREE.Group();
  const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 2) % 1 < 0.025 || (v * 2) % 1 < 0.025; const s = e ? 0.62 : 0.88 + noise(u, v, 4, 10) * 0.16; return [128 * s, 124 * s, 116 * s]; }), { repeat: [24, 6] });
  add(g, new THREE.PlaneGeometry(40, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.32, metalness: 0.05 }), [0, 0, RAIL_Z + 5], false).receiveShadow = true;
  // The sea wall's edge and the drop to the beach; the beach below; the sea, dark and slightly shiny, out to the horizon.
  add(g, new THREE.BoxGeometry(40, 0.18, 0.3), matte('#8a8680', 0.85), [0, -0.09, RAIL_Z - 0.1]);
  add(g, new THREE.PlaneGeometry(40, 3).rotateX(-Math.PI / 2), matte('#8a7e68', 0.95), [0, -2.2, RAIL_Z - 1.7], false);
  const waves = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const n = noise(u * 2, v * 8, 4, 6); const s = 0.85 + n * 0.25; return [62 * s, 76 * s, 86 * s]; }), { repeat: [8, 24] });
  add(g, new THREE.PlaneGeometry(400, 300).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: waves, roughness: 0.25, metalness: 0.1, clearcoat: 0.6 }), [0, -2.25, RAIL_Z - 153], false);
  for (let k = 0; k < 9; k++) add(g, new THREE.PlaneGeometry(40, 0.05).rotateX(-Math.PI / 2), matte('#d8dcd8', 0.7), [0, -2.24, RAIL_Z - 3.4 - k * 1.3 - (k % 3) * 0.2], false);
  // Railings: posts, top rail, a lower rail, little curls between, painted seaside green.
  const rail = paint('#5a8a80', { rough: 0.45, coat: 0.4, grime: 0.2 });
  bar(g, [-20, 1.0, RAIL_Z], [20, 1.0, RAIL_Z], 0.05, rail);
  bar(g, [-20, 0.25, RAIL_Z], [20, 0.25, RAIL_Z], 0.03, rail);
  for (let x = -20; x <= 20; x += 0.9) { bar(g, [x, 0, RAIL_Z], [x, 1.02, RAIL_Z], 0.04, rail); add(g, new THREE.SphereGeometry(0.035, 12, 8), rail, [x, 1.04, RAIL_Z]); }
  for (let x = -19.55; x < 20; x += 0.9) add(g, new THREE.TorusGeometry(0.12, 0.01, 6, 20), rail, [x, 0.6, RAIL_Z]);
  // Victorian lamp posts along the railing, lit for the evening.
  const lampM = lamp('#ffd9a0', 2.4);
  for (const x of [-6, -2.2, 3.4, 8]) {
    const p = group(g, [x, 0, RAIL_Z + 0.2]);
    add(p, new THREE.CylinderGeometry(0.06, 0.09, 0.4, 12), paint('#2a3a38', { rough: 0.4 }), [0, 0.2, 0]);
    add(p, new THREE.CylinderGeometry(0.035, 0.045, 2.9, 12), paint('#2a3a38', { rough: 0.4 }), [0, 1.65, 0]);
    add(p, new THREE.CylinderGeometry(0.11, 0.07, 0.3, 8, 1, true), glass('#fff2d8', 0.1), [0, 3.25, 0]);
    add(p, new THREE.SphereGeometry(0.07, 14, 10), lampM, [0, 3.24, 0], false);
    add(p, new THREE.ConeGeometry(0.15, 0.14, 8), paint('#2a3a38', { rough: 0.4 }), [0, 3.47, 0]);
  }
  // A bench facing the sea.
  const bench = group(g, [-3.6, 0, RAIL_Z + 0.55]);
  for (let k = 0; k < 3; k++) add(bench, new THREE.BoxGeometry(1.5, 0.03, 0.09), wood('#8a6a4a', { seed: 3 }), [0, 0.45, -0.12 + k * 0.11]);
  for (let k = 0; k < 2; k++) add(bench, new THREE.BoxGeometry(1.5, 0.09, 0.03), wood('#8a6a4a', { seed: 4 }), [0, 0.62 + k * 0.13, -0.24]);
  for (const sx of [-1, 1]) add(bench, new THREE.BoxGeometry(0.05, 0.45, 0.4), metal('#2a2e30', 0.5), [sx * 0.65, 0.225, -0.08]);
  // On the horizon: a pier on legs with its pavilion, and a headland, soft in the haze.
  const far = matte('#6a7680', 0.95);
  add(g, new THREE.BoxGeometry(1.5, 0.3, 40), far, [-24, 2.5, -50]);
  for (let k = 0; k < 14; k++) add(g, new THREE.CylinderGeometry(0.15, 0.15, 5, 6), far, [-24, 0, -32 - k * 3]);
  add(g, new THREE.BoxGeometry(6, 3, 5), far, [-24, 4.2, -72]);
  add(g, new THREE.ConeGeometry(2.6, 2.4, 4), far, [-24, 6.8, -72]);
  add(g, new THREE.SphereGeometry(30, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), matte('#5a6670', 0.95), [70, -8, -150]).scale.set(1.6, 0.6, 1);
  g.traverse((o) => { if (o.isMesh && o.castShadow === false && o.receiveShadow === false) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/* ------------------------------------------------------------------ the phone --- */

/**
 * The phone, the original object: black, rounded, its screen showing a battery that can be set from flat (red, 1%)
 * to full (green). `battery(p)` adds the car battery taped to its back; `level(p)` sets the screen; `wet(p)` puts
 * raindrops on the screen. Origin at the phone's middle; screen faces +z.
 */
export function buildPhone() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.075, 0.155, 0.009), plastic('#16181c', 0.25));
  const canvas = document.createElement('canvas'); canvas.width = 150; canvas.height = 310;
  const screenTex = new THREE.CanvasTexture(canvas); screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = add(g, new THREE.PlaneGeometry(0.068, 0.146), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 1.1, roughness: 0.15 }), [0, 0, 0.0047], false);
  let shown = -1;
  const draw = (p) => {
    const ctx = canvas.getContext('2d'), w = 150, h = 310;
    ctx.fillStyle = p <= 0 ? '#000000' : '#101826'; ctx.fillRect(0, 0, w, h);
    if (p > 0) {
      const col = p < 0.2 ? '#e8302a' : p < 0.5 ? '#f2b81a' : '#3ac85a';
      ctx.strokeStyle = '#e8ecf0'; ctx.lineWidth = 6; ctx.strokeRect(40, 110, 64, 110); ctx.fillStyle = '#e8ecf0'; ctx.fillRect(62, 98, 20, 12);
      ctx.fillStyle = col; const fh = Math.max(6, 98 * p); ctx.fillRect(47, 213 - fh, 50, fh);
      ctx.font = '800 30px Arial'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.fillText(`${Math.max(1, Math.round(p * 100))}%`, 75, 268);
    }
    screenTex.needsUpdate = true;
  };
  const car = group(g, [0, -0.02, -0.105]);
  add(car, new THREE.BoxGeometry(0.24, 0.17, 0.19), plastic('#1c1e22', 0.45));
  add(car, new THREE.BoxGeometry(0.245, 0.02, 0.195), plastic('#2a2e34', 0.4), [0, 0.08, 0]);
  add(car, new THREE.CylinderGeometry(0.014, 0.016, 0.025, 12), metal('#d84a3a', 0.35), [-0.08, 0.1, 0]);
  add(car, new THREE.CylinderGeometry(0.014, 0.016, 0.025, 12), metal('#3a3a3a', 0.35), [0.08, 0.1, 0]);
  add(car, new THREE.BoxGeometry(0.1, 0.035, 0.002), matte('#f2c21a', 0.5), [0, 0.0, 0.096]);
  // Grey tape round the phone and the battery, three times.
  const tape = matte('#a8acb0', 0.45);
  for (const y of [-0.06, 0.0, 0.06]) add(car, new THREE.BoxGeometry(0.248, 0.022, 0.215), tape, [0, y + 0.02, 0.012]).scale.set(1, 1, 1);
  const tapeFront = [-0.05, 0.0, 0.05].map((y) => add(g, new THREE.BoxGeometry(0.079, 0.018, 0.013), tape, [0, y, 0]));
  const drops = group(g, [0, 0, 0.006]);
  const rand = rng(12);
  for (let k = 0; k < 9; k++) add(drops, new THREE.SphereGeometry(0.004 + rand() * 0.003, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#dff0ff', roughness: 0.02, transmission: 0.4, clearcoat: 1 }), [(rand() - 0.5) * 0.06, (rand() - 0.5) * 0.13, 0], false).scale.set(1, 1.3, 0.4);
  shadowAll(g);
  return Object.assign(g, {
    battery(p) { show(car, p); tapeFront.forEach((t) => { t.visible = p > 0.6; }); },
    level(p) { const q = Math.round(p * 100) / 100; if (q !== shown) { shown = q; draw(q); } },
    wet(p) { drops.visible = p > 0.01; drops.children.forEach((d, k) => { d.visible = k < p * 9; }); },
    screen,
  });
}

/* ------------------------------------------------------------------- the build --- */

/** One old front door: panels below, four small panes above, a knob, a letterbox, a number. Hinge side at x 0. */
function door(colour, num, glazeTint) {
  const g = new THREE.Group();
  const W = BOXW - 0.06, H = DOORH;
  const m = paint(colour, { rough: 0.35, coat: 0.6, grime: 0.15 });
  const leaf = group(g, [W / 2, H / 2, 0]);
  // The frame round the panes, and the lower panels, as one painted slab with a hole cut by four rails.
  add(leaf, new THREE.BoxGeometry(W, H * 0.52, 0.045), m, [0, -H * 0.24, 0]);
  add(leaf, new THREE.BoxGeometry(W, 0.1, 0.045), m, [0, H / 2 - 0.05, 0]);
  for (const sx of [-1, 1]) add(leaf, new THREE.BoxGeometry(0.1, H * 0.48, 0.045), m, [sx * (W / 2 - 0.05), H * 0.24 - 0.0, 0]);
  add(leaf, new THREE.BoxGeometry(W - 0.2, 0.05, 0.045), m, [0, H * 0.24, 0]);
  add(leaf, new THREE.BoxGeometry(0.05, H * 0.48 - 0.1, 0.045), m, [0, H * 0.24, 0]);
  const pane = new THREE.MeshPhysicalMaterial({ color: glazeTint, roughness: 0.05, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) add(leaf, new THREE.PlaneGeometry((W - 0.25) / 2, H * 0.48 / 2 - 0.06), pane, [sx * (W - 0.15) / 4 + sx * 0.0, H * 0.24 + sy * (H * 0.12), 0], false).renderOrder = 3;
  for (const sy of [-1, 1]) add(leaf, new THREE.BoxGeometry(W - 0.3, H * 0.18, 0.008), m, [0, -H * 0.24 + sy * H * 0.12, 0.026]);
  add(leaf, new THREE.SphereGeometry(0.028, 12, 10), metal('#c8a84a', 0.3), [W / 2 - 0.1, -0.02, 0.04]);
  add(leaf, new THREE.BoxGeometry(0.26, 0.05, 0.012), metal('#c8a84a', 0.3), [0, -0.12, 0.03]);
  const n = decal(String(num), 0.08, 0.08, { colour: '#e8c86a', font: '900 160px Georgia, serif' }); n.position.set(0, H * 0.24 - 0.0, 0.03); n.visible = false; leaf.add(n);
  const nb = decal(String(num), 0.09, 0.09, { colour: '#e8c86a', font: '900 160px Georgia, serif' }); nb.position.set(0, -H * 0.03, 0.028); leaf.add(nb);
  shadowAll(g);
  return Object.assign(g, { mat: m, leaf });
}

/**
 * The phone box as it grows. Local frame: floor y 0, the door facing +z. Setters, p 0..1: trolley (the flat trolley),
 * pole, roof (four broom handles and a corrugated sheet), walls (the four doors, one by one), lamp (and its light),
 * piggy (the piggy bank and the card), red (the paint, sweeping up the doors). Then open(a) swings the front door,
 * glow(p) lights the lamp, roll(d) turns the castors. `PHONE_AT` is where the phone sits on its pole.
 */
// Left of centre and to the front, so it shows through the door glass beside him; its pole right behind the battery.
export const PHONE_AT = new THREE.Vector3(-0.2, 1.48, 0.0);
const POLE_Z = PHONE_AT.z - 0.24;
export function buildBox() {
  const g = new THREE.Group();
  const half = BOXW / 2;

  /* the flat trolley: plywood deck, steel edge, four castors, a push handle */
  const trolley = group(g);
  add(trolley, new THREE.BoxGeometry(BOXW, 0.03, BOXW), wood('#c8a06a', { coat: 0.2, seed: 6 }), [0, DECK - 0.015, 0]);
  for (const s of [-1, 1]) { add(trolley, new THREE.BoxGeometry(BOXW + 0.02, 0.04, 0.03), metal('#5a6068', 0.4), [0, DECK - 0.04, s * (half + 0.0)]); add(trolley, new THREE.BoxGeometry(0.03, 0.04, BOXW), metal('#5a6068', 0.4), [s * half, DECK - 0.04, 0]); }
  const castors = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => { const c = group(trolley, [sx * (half - 0.08), 0.05, sz * (half - 0.08)]); add(c, new THREE.CylinderGeometry(0.05, 0.05, 0.035, 18).rotateZ(Math.PI / 2), rubber()); add(c, new THREE.BoxGeometry(0.05, 0.06, 0.03), metal('#9aa2ac'), [0, 0.06, 0]); return c; });
  const handleBar = group(trolley, [0, DECK, -half]);
  bar(handleBar, [-0.35, 0, 0], [-0.35, 0.85, -0.05], 0.03, metal('#5a6068', 0.4)); bar(handleBar, [0.35, 0, 0], [0.35, 0.85, -0.05], 0.03, metal('#5a6068', 0.4)); bar(handleBar, [-0.35, 0.85, -0.05], [0.35, 0.85, -0.05], 0.035, rubber('#1a1a1a'));

  /* the pole and its clamp */
  const pole = group(g);
  bar(pole, [PHONE_AT.x, DECK, POLE_Z], [PHONE_AT.x, PHONE_AT.y - 0.02, POLE_Z], 0.04, metal('#c8ccd2', 0.25));
  add(pole, new THREE.BoxGeometry(0.12, 0.03, 0.12), metal('#5a6068', 0.4), [PHONE_AT.x, DECK + 0.015, POLE_Z]);
  // The clamp: a block on the pole and a bracket reaching forward to the back of the battery.
  add(pole, new THREE.BoxGeometry(0.07, 0.08, 0.07), plastic('#1e1e22', 0.5), [PHONE_AT.x, PHONE_AT.y - 0.06, POLE_Z]);
  add(pole, new THREE.BoxGeometry(0.05, 0.04, 0.06), plastic('#1e1e22', 0.5), [PHONE_AT.x, PHONE_AT.y - 0.06, POLE_Z + 0.04]);

  /* the roof: four broom handles, a corrugated sheet */
  const roof = group(g);
  const posts = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => bar(roof, [sx * (half - 0.03), DECK, sz * (half - 0.03)], [sx * (half - 0.03), DECK + DOORH + 0.08, sz * (half - 0.03)], 0.03, wood('#c09058', { seed: 8 })));
  const sheetGeo = new THREE.PlaneGeometry(BOXW + 0.16, BOXW + 0.16, 40, 1).rotateX(-Math.PI / 2);
  { const pos = sheetGeo.attributes.position; for (let k = 0; k < pos.count; k++) pos.setY(k, Math.sin(pos.getX(k) * 70) * 0.012); sheetGeo.computeVertexNormals(); }
  const sheet = add(roof, sheetGeo, new THREE.MeshPhysicalMaterial({ color: '#9aa4a8', roughness: 0.35, metalness: 0.6, side: THREE.DoubleSide }), [0, DECK + DOORH + 0.1, 0]);
  sheet.rotation.x = 0.06;

  /* the walls: four old front doors; the front one on hinges */
  const walls = group(g);
  const D = [['#24345a', 14, '#dfeef6'], ['#2f5a3a', 27, '#e8f2e0'], ['#1e1e22', 3, '#e8e8f0'], ['#e8b828', 42, '#f6f0dc']].map(([c, n, t]) => door(c, n, t));
  const placeDoor = (d, x, z, ry) => { d.position.set(x, DECK, z); d.rotation.y = ry; walls.add(d); };
  placeDoor(D[2], half - 0.03, -half, Math.PI);   // back
  placeDoor(D[1], -half, half - 0.03, Math.PI / 2);    // left side (its +x runs to -z)
  placeDoor(D[3], half, -half + 0.03, -Math.PI / 2);   // right side (its +x runs to +z)
  placeDoor(D[0], -half + 0.03, half, 0);              // front, hinged at its left
  const front = D[0];

  /* the bedside lamp on the roof */
  const lampG = group(g, [0.18, DECK + DOORH + 0.12, 0.1]);
  add(lampG, new THREE.CylinderGeometry(0.06, 0.07, 0.04, 18), plastic('#e8dcc8', 0.4), [0, 0.02, 0]);
  add(lampG, new THREE.CylinderGeometry(0.008, 0.008, 0.2, 8), metal('#c8a84a', 0.3), [0, 0.13, 0]);
  const shadeM = new THREE.MeshStandardMaterial({ color: '#f4e8d0', emissive: '#ffb860', emissiveIntensity: 0, roughness: 0.7, side: THREE.DoubleSide });
  add(lampG, new THREE.CylinderGeometry(0.07, 0.13, 0.15, 20, 1, true), shadeM, [0, 0.27, 0]);
  const bulb = add(lampG, new THREE.SphereGeometry(0.035, 12, 10), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffd9a0', emissiveIntensity: 0 }), [0, 0.24, 0], false);
  const glowL = new THREE.PointLight('#ffc070', 0, 6, 1.6); glowL.position.set(0, 0.2, 0); lampG.add(glowL);
  // Its light inside the box too: the lamp's flex runs down through the roof to a bulb hung over him.
  const inside = new THREE.PointLight('#ffc888', 0, 2.2, 1.5); inside.position.set(0, DECK + 1.95, 0); g.add(inside);
  const flex = group(g); bar(flex, [0.18, DECK + DOORH + 0.14, 0.1], [0.18, DECK + DOORH + 0.02, 0.1], 0.01, plastic('#f4f4f0'));

  /* the piggy bank on a little shelf on the door, and the card */
  const piggy = group(front.leaf, [0.12, -0.1, 0.07]);
  add(piggy, new THREE.BoxGeometry(0.22, 0.02, 0.12), wood('#a87a48', { seed: 9 }), [0, -0.08, 0]);
  const pink = plastic('#f49ab0', 0.35);
  add(piggy, new THREE.SphereGeometry(0.07, 20, 14), pink, [0, 0.0, 0]).scale.set(1.3, 1, 1);
  add(piggy, new THREE.CylinderGeometry(0.025, 0.025, 0.03, 14).rotateZ(Math.PI / 2), pink, [0.095, -0.005, 0]);
  for (const sz of [-1, 1]) { add(piggy, new THREE.ConeGeometry(0.02, 0.03, 8), pink, [0.05, 0.065, sz * 0.03]); for (const sx of [-1, 1]) add(piggy, new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), pink, [sx * 0.05, -0.065, sz * 0.035]); }
  add(piggy, new THREE.BoxGeometry(0.04, 0.004, 0.006), matte('#2a1a1a'), [0, 0.07, 0]);
  for (const sz of [-1, 1]) add(piggy, new THREE.SphereGeometry(0.006, 8, 6), matte('#1a1a1a'), [0.085, 0.02, sz * 0.025]);
  // On the lower panel, below the piggy bank (on the glass it hid his face).
  const card = group(front.leaf, [0, -0.5, 0.035]); card.rotation.z = -0.06;
  add(card, new THREE.BoxGeometry(0.34, 0.16, 0.003), matte('#f6f2e6', 0.8));
  const words = decal('PHONE 50p', 0.31, 0.11, { colour: '#1e2a6a', font: 'italic 800 130px "Comic Sans MS", "Marker Felt", Arial, sans-serif' }); words.position.z = 0.002; card.add(words);
  shadowAll(g);
  [words].forEach((o) => { o.castShadow = false; });
  const RED = new THREE.Color('#c8201a');
  const startCols = D.map((d) => d.mat.color.clone());

  return Object.assign(g, {
    front, glowL, inside,
    trolley(p) { show(trolley, p); },
    pole(p) { pole.visible = p > 0.001; pole.scale.set(1, Math.max(0.001, springIn(clamp(p))), 1); },
    roof(p) {
      roof.visible = p > 0.001;
      posts.forEach((o, k) => { const q = clamp(p * 2 - k * 0.15); o.visible = q > 0.01; o.scale.set(1, Math.max(0.001, springIn(q)), 1); });
      const q = clamp(p * 2 - 1); sheet.visible = q > 0.01; sheet.position.y = DECK + DOORH + 0.1 + (1 - springIn(q)) * 0.8;
    },
    walls(p) { walls.visible = p > 0.001; D.forEach((d, k) => { const q = clamp(p * 1.6 - k * 0.2); d.visible = q > 0.01; d.scale.set(1, Math.max(0.001, springIn(q)), 1); }); },
    lamp(p) { show(lampG, p); flex.visible = p > 0.5; },
    glow(p) { shadeM.emissiveIntensity = 1.4 * p; bulb.material.emissiveIntensity = 3 * p; glowL.intensity = 2.2 * p; inside.intensity = 1.2 * p; },
    piggy(p) { show(piggy, p); show(card, clamp(p * 1.5 - 0.5)); },
    red(p) { D.forEach((d, k) => { const q = clamp(p * 1.5 - k * 0.15); d.mat.color.copy(startCols[k]).lerp(RED, q); }); },
    open(a) { front.rotation.y = -a; },
    roll(d) { castors.forEach((c) => { c.children[0].rotation.x = d / 0.05; }); },
    reset() { this.trolley(0); this.pole(0); this.roof(0); this.walls(0); this.lamp(0); this.glow(0); this.piggy(0); this.red(0); this.open(0); },
  });
}

/* --------------------------------------------------------------------- effects --- */

/** Rain: thin streaks through a box round `centre`; `wind` slants them. */
export function buildRain(n = 1100) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.004, 0.16, 0.004), new THREE.MeshBasicMaterial({ color: '#c8d4e0', transparent: true, opacity: 0.4, depthWrite: false }), n);
  const rand = rng(61), seeds = Array.from({ length: n }, () => [rand(), rand(), rand(), rand()]);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), Z = new THREE.Matrix4().makeScale(0, 0, 0);
  mesh.frustumCulled = false;
  return Object.assign(mesh, {
    fall(t, centre, amount = 1, wind = 0.15, size = [6, 4, 5], eye = null) {
      E.set(0, 0, wind); Q.setFromEuler(E);
      seeds.forEach(([a, b, c, sp], k) => {
        if (k / n > amount) { mesh.setMatrixAt(k, Z); return; }
        const y = 4 - ((t * (5 + sp * 2) + b * 9) % 4);
        P.set(centre.x + (a - 0.5) * size[0] - (4 - y) * wind * 1.2, y, centre.z + (c - 0.5) * size[2]);
        // None right up against the lens: there one streak drew a thick white bar across his face.
        if (eye && P.distanceTo(eye) < 0.9) { mesh.setMatrixAt(k, Z); return; }
        M.compose(P, Q, S); mesh.setMatrixAt(k, M);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  });
}

/** A burst of little stars, for each new part. */
export function buildSparkle(n = 18) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.035), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p, r = 0.6) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(r * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}

/** A pound coin. */
export function buildCoin() {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.0035, 12).rotateX(Math.PI / 2), metal('#e8c24a', 0.25));
  return g;
}
