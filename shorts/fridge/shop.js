/*
 * Shop parts, copied from "What if the shopping trolley was never invented?" (shorts/trolley/world.js) for the fridge
 * that becomes a supermarket. The supermarket of the trolley video: one shop, every shot in it, so the
 * reference's wide view can come back again and again as the shop fills with sillier inventions. A tiled floor, an
 * aisle of stocked shelves, glass doors on the right with the street beyond, a till at the front, strip lights.
 * The things the story needs are built here too: an armful of shopping, baskets, eggs that break, porters' crates,
 * a conveyor belt, a cardboard box that grows wheels and a handle, the trolley itself, and the first trolley (a
 * folding frame with two baskets) for the true twist. All the packaging is made up: no real brands.
 *
 * Units: a toy person is 0.7 tall. The aisle runs along z at x 0, from z -2.6 to -0.6; the shop's front is +z.
 */
import * as THREE from 'three';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, plastic, roughMap, tex, wood } from './real.js';
import { rng } from './common3d.js';

export const DOOR_X = 2.2, DOOR_Z = 0.1, TILL = new THREE.Vector3(-1.45, 0, 0.35);
export const AISLE = { x: 0, z0: -2.6, z1: -0.6, half: 0.42 };
const matte = (color, rough = 0.8, extra = {}) => once(`matte|${color}|${rough}|${JSON.stringify(extra)}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra }));
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };

/* -------------------------------------------------------------- textures --- */

function tiles(colour, grout, n, check) {
  const c = new THREE.Color(colour), k2 = new THREE.Color(check), g = new THREE.Color(grout), rand = rng(4);
  const shade = Array.from({ length: n * n }, () => 0.94 + rand() * 0.08);
  return tex(512, 512, (ctx, w, h) => pixels(ctx, w, h, (u, v) => {
    const i = Math.floor(u * n), j = Math.floor(v * n), fu = u * n - i, fv = v * n - j;
    if (fu < 0.03 || fv < 0.03) return [g.r * 255, g.g * 255, g.b * 255];
    const base = (i + j) % 2 ? k2 : c, s = shade[j * n + i] * (0.97 + noise(u, v, 3, 8) * 0.06);
    return [base.r * 255 * s, base.g * 255 * s, base.b * 255 * s];
  }));
}
function plaster(colour) {
  const c = new THREE.Color(colour);
  return tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.95 + (noise(u, v, 5, 4) - 0.5) * 0.1; return [c.r * 255 * s, c.g * 255 * s, c.b * 255 * s]; }));
}
/** A packet's face: a colour, a band, a blob of a picture, a word. Made-up packaging. */
const label = (base, band, word) => once(`pack|${base}|${band}|${word}`, () => tex(256, 256, (ctx, w, h) => {
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = band; ctx.fillRect(0, h * 0.62, w, h * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(w / 2, h * 0.36, w * 0.28, h * 0.18, 0, 0, TAU); ctx.fill();
  if (word) { ctx.fillStyle = '#ffffff'; ctx.font = '900 54px "Arial Rounded MT Bold", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(word, w / 2, h * 0.72); }
}));

/* ------------------------------------------------------------------ shop --- */

/** The shop: floor, walls, ceiling with strip lights, the aisle's shelves, the doors, the till. */
export function buildShop() {
  const g = new THREE.Group();
  const floor = tiles('#efece4', '#b8b4aa', 16, '#d8d4ca'); floor.repeat.set(3, 3);
  add(g, new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: floor, roughness: 0.25, clearcoat: 0.5, clearcoatRoughness: 0.2 }), [0, 0, -0.8], false);
  const wallMat = new THREE.MeshStandardMaterial({ map: plaster('#f3efe6'), roughness: 0.9 });
  add(g, new THREE.PlaneGeometry(4.4, 1.8), wallMat, [0, 0.9, -3.0], false);
  add(g, new THREE.PlaneGeometry(4.6, 1.8).rotateY(Math.PI / 2), wallMat, [-2.2, 0.9, -0.7], false);
  // The right wall, with the doorway cut in it: two pieces either side of the doors and one over them.
  const right = new THREE.MeshStandardMaterial({ map: plaster('#f3efe6'), roughness: 0.9, side: THREE.DoubleSide });
  add(g, new THREE.PlaneGeometry(2.7, 1.8).rotateY(-Math.PI / 2), right, [DOOR_X, 0.9, -1.8], false);
  add(g, new THREE.PlaneGeometry(1.5, 1.8).rotateY(-Math.PI / 2), right, [DOOR_X, 0.9, 1.3], false);
  add(g, new THREE.PlaneGeometry(0.9, 0.85).rotateY(-Math.PI / 2), right, [DOOR_X, 1.375, DOOR_Z], false);
  add(g, new THREE.PlaneGeometry(4.4, 0.12), matte('#2a8a4a', 0.5), [0, 0.06, -2.99], false);
  add(g, new THREE.PlaneGeometry(6, 6).rotateX(Math.PI / 2), matte('#f6f4ee', 0.9), [0, 1.8, -0.8], false);
  for (const z of [-2.4, -1.4, -0.4, 0.6]) for (const x of [-1.2, 0, 1.2]) add(g, new THREE.BoxGeometry(0.7, 0.02, 0.08), lamp('#ffffff', 2.2), [x, 1.79, z], false);
  // Signs over the back wall.
  [['FRESH', '#2a8a4a', -1.3], ['BAKERY', '#c8562a', 0], ['DAIRY', '#2a6ab0', 1.3]].forEach(([w, c, x]) => {
    add(g, new THREE.BoxGeometry(0.8, 0.22, 0.03), matte(c, 0.5), [x, 1.3, -2.97]);
    const d = decal(w, 0.72, 0.17, { colour: '#ffffff', font: '900 160px "Arial Rounded MT Bold", Arial, sans-serif' }); d.position.set(x, 1.3, -2.95); g.add(d);
  });
  // The street outside the doors: bright, soft, out of focus.
  const street = tex(512, 256, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#bcdcf4'); sky.addColorStop(1, '#f2f6f8'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9a9a96'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
    for (let k = 0; k < 6; k++) { ctx.fillStyle = ['#c86a4a', '#e8d8b8', '#8aa8c8'][k % 3]; ctx.fillRect(k * 90 - 10, h * 0.2 + (k % 2) * 20, 80, h * 0.42); }
    ctx.fillStyle = '#5a8a4a'; for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.arc(40 + k * 110, h * 0.5, 34, 0, TAU); ctx.fill(); }
  });
  add(g, new THREE.PlaneGeometry(3, 1.8).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: street }), [DOOR_X + 1.2, 0.9, DOOR_Z], false);
  add(g, new THREE.PlaneGeometry(2, 3).rotateX(-Math.PI / 2), matte('#a8a8a4', 0.9), [DOOR_X + 1, 0.001, DOOR_Z], false);
  const day = new THREE.PointLight('#fff4e0', 1.2, 4, 1.5); day.position.set(DOOR_X + 0.4, 1.0, DOOR_Z); g.add(day);
  g.add(shelves(-AISLE.half - 0.2), shelves(AISLE.half + 0.2));
  return g;
}

/** A shelving unit along z at x, both faces stocked: cereal boxes, tins, bottles, in made-up packaging. */
export function shelves(x) {
  const g = new THREE.Group(); g.position.x = x;
  const L = AISLE.z1 - AISLE.z0, zc = (AISLE.z0 + AISLE.z1) / 2;
  const frame = paint('#e4e8ec', { rough: 0.35, coat: 0.3 });
  add(g, new THREE.BoxGeometry(0.06, 0.9, L), frame, [0, 0.45, zc]);
  for (let r = 0; r < 4; r++) {
    const y = 0.05 + r * 0.22;
    add(g, new THREE.BoxGeometry(0.42, 0.016, L), frame, [0, y, zc]);
    for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.008, 0.035, L), matte(['#e8312a', '#2a7ad8', '#f2b81a', '#2a9a5a'][r], 0.5), [s * 0.212, y + 0.005, zc]);
  }
  add(g, new THREE.BoxGeometry(0.44, 0.05, L + 0.02), matte('#2a2e34', 0.6), [0, 0.025, zc]);
  // Stock, as instances: three kinds, in rows, each a little different.
  const rand = rng(Math.round(x * 100) + 7);
  const kinds = [
    { geo: new THREE.BoxGeometry(0.06, 0.13, 0.09), lift: 0.065, colours: ['#e8312a', '#f2b81a', '#2a7ad8', '#8a4ac8'] },
    { geo: new THREE.CylinderGeometry(0.026, 0.026, 0.075, 16), lift: 0.0375, colours: ['#c8c8cc', '#e86a2a', '#2a9a5a', '#d82a6a'] },
    { geo: new THREE.CylinderGeometry(0.022, 0.028, 0.16, 14), lift: 0.08, colours: ['#f4f4f0', '#3a8ad8', '#f2d24a', '#5ac84a'] },
  ];
  kinds.forEach((k, ki) => {
    const items = [];
    for (let r = 0; r < 4; r++) if ((r + ki) % 3 === 0 || (r === 3 && ki === 0) || (r === 1 && ki === 1)) for (const s of [-1, 1]) for (let z = AISLE.z0 + 0.06; z < AISLE.z1 - 0.04; z += 0.075) {
      if (rand() < 0.08) continue;
      items.push({ x: s * 0.13, y: 0.058 + r * 0.22 + k.lift, z: z + (rand() - 0.5) * 0.01, c: k.colours[Math.floor(rand() * k.colours.length)], ry: (rand() - 0.5) * 0.15 });
    }
    const mesh = new THREE.InstancedMesh(k.geo, new THREE.MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.4 }), items.length);
    const m = new THREE.Matrix4(), c = new THREE.Color();
    items.forEach((it, i) => { m.makeRotationY(it.ry).setPosition(it.x, it.y, it.z); mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(it.c)); });
    mesh.castShadow = mesh.receiveShadow = true;
    g.add(mesh);
  });
  return g;
}

/** The glass doors: an aluminium frame, two leaves on hinges with push bars. `swing(a, b)` opens them. */
export function buildDoors() {
  const g = new THREE.Group(); g.position.set(DOOR_X, 0, DOOR_Z);
  const alu = metal('#b8bcc2', 0.3);
  add(g, new THREE.BoxGeometry(0.06, 0.06, 0.9), alu, [0, 0.96, 0]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.06, 0.96, 0.05), alu, [0, 0.48, s * 0.43]);
  const leaves = [-1, 1].map((s) => {
    const hinge = group(g, [0, 0, s * 0.4]);
    add(hinge, new THREE.BoxGeometry(0.02, 0.9, 0.4), new THREE.MeshPhysicalMaterial({ color: '#d8ecf4', roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }), [0, 0.47, -s * 0.2], false);
    add(hinge, new THREE.BoxGeometry(0.03, 0.9, 0.025), alu, [0, 0.47, -s * 0.39]);
    add(hinge, new THREE.BoxGeometry(0.03, 0.03, 0.4), alu, [0, 0.03, -s * 0.2]);
    add(hinge, new THREE.BoxGeometry(0.05, 0.025, 0.3), metal('#e0e2e6', 0.2), [-0.03, 0.5, -s * 0.2]);
    return hinge;
  });
  return Object.assign(g, { swing(a, b = a) { leaves[0].rotation.y = -a; leaves[1].rotation.y = b; } });
}

/** The till: a counter with a short belt, the register, a little screen. */
export function buildTill() {
  const g = new THREE.Group(); g.position.copy(TILL);
  add(g, new THREE.BoxGeometry(0.4, 0.3, 0.9), paint('#2f4a6a', { rough: 0.4 }), [0, 0.15, 0]);
  add(g, new THREE.BoxGeometry(0.42, 0.02, 0.92), matte('#e8e8e4', 0.4), [0, 0.31, 0]);
  add(g, new THREE.BoxGeometry(0.22, 0.012, 0.6), matte('#1a1a1c', 0.7), [0.02, 0.326, -0.1]);
  add(g, new THREE.BoxGeometry(0.16, 0.08, 0.14), matte('#2a2a2e', 0.4), [-0.08, 0.36, 0.33]);
  const scr = add(g, new THREE.BoxGeometry(0.02, 0.09, 0.12), lamp('#7ad8a8', 0.8), [-0.02, 0.44, 0.33]); scr.rotation.z = 0.3;
  return g;
}

/* ---------------------------------------------------------------- things --- */

/** One piece of shopping: milk, potatoes, rice, bread, cereal, juice, catfood. Stands on its base at y 0. */
export function buildItem(kind) {
  const g = new THREE.Group();
  if (kind === 'milk') {
    add(g, new THREE.BoxGeometry(0.09, 0.15, 0.09), new THREE.MeshPhysicalMaterial({ map: label('#f6f6f2', '#2a6ab0', 'MILK'), roughness: 0.3, clearcoat: 0.5 }), [0, 0.075, 0]);
    add(g, new THREE.CylinderGeometry(0.018, 0.018, 0.025, 12), plastic('#2a6ab0', 0.3), [0, 0.16, 0]);
  } else if (kind === 'potatoes') {
    const rand = rng(3);
    for (let k = 0; k < 9; k++) { const p = add(g, new THREE.SphereGeometry(0.035, 12, 10), matte('#b8884a', 0.85), [(rand() - 0.5) * 0.1, 0.035 + (k % 3) * 0.045, (rand() - 0.5) * 0.08]); p.scale.set(1.2, 0.9, 1); }
    add(g, new THREE.CylinderGeometry(0.075, 0.07, 0.15, 12, 1, true), new THREE.MeshStandardMaterial({ color: '#e8562a', wireframe: true }), [0, 0.075, 0], false);
  } else if (kind === 'rice') {
    const sack = add(g, new THREE.CapsuleGeometry(0.075, 0.12, 6, 16), new THREE.MeshPhysicalMaterial({ map: label('#f4efe2', '#c8302a', 'RICE'), roughness: 0.8 }), [0, 0.13, 0]);
    sack.scale.set(1.25, 1, 0.75);
  } else if (kind === 'bread') {
    const loaf = add(g, new THREE.CapsuleGeometry(0.045, 0.12, 6, 16).rotateZ(Math.PI / 2), matte('#c8843a', 0.7), [0, 0.045, 0]);
    loaf.scale.set(1, 0.95, 1.15);
  } else if (kind === 'cereal') {
    add(g, new THREE.BoxGeometry(0.13, 0.19, 0.05), new THREE.MeshPhysicalMaterial({ map: label('#f2b81a', '#e8312a', 'O\'S'), roughness: 0.4, clearcoat: 0.3 }), [0, 0.095, 0]);
  } else if (kind === 'juice') {
    add(g, new THREE.CylinderGeometry(0.03, 0.035, 0.17, 16), new THREE.MeshPhysicalMaterial({ color: '#f2a21a', roughness: 0.1, transparent: true, opacity: 0.85 }), [0, 0.085, 0]);
    add(g, new THREE.CylinderGeometry(0.015, 0.015, 0.02, 12), plastic('#2a9a5a', 0.3), [0, 0.18, 0]);
  } else if (kind === 'catfood') {
    // A tin with a cartoon cat on it: two triangles of ears, two dots of eyes.
    const face = tex(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#7a4ac8'; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f2b84a'; ctx.beginPath(); ctx.arc(w * 0.25, h * 0.58, 36, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.25 - 34, h * 0.45); ctx.lineTo(w * 0.25 - 22, h * 0.1); ctx.lineTo(w * 0.25 - 6, h * 0.36); ctx.fill();
      ctx.beginPath(); ctx.moveTo(w * 0.25 + 34, h * 0.45); ctx.lineTo(w * 0.25 + 22, h * 0.1); ctx.lineTo(w * 0.25 + 6, h * 0.36); ctx.fill();
      ctx.fillStyle = '#1a1a1a'; ctx.beginPath(); ctx.arc(w * 0.25 - 12, h * 0.55, 5, 0, TAU); ctx.arc(w * 0.25 + 12, h * 0.55, 5, 0, TAU); ctx.fill();
    });
    const tin = add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.05, 24, 1, true), new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.3, metalness: 0.2 }), [0, 0.025, 0]);
    tin.rotation.y = -Math.PI / 2;
    add(g, new THREE.CylinderGeometry(0.04, 0.04, 0.004, 24), metal('#d8dade', 0.2), [0, 0.051, 0]);
  }
  g.children.forEach((c) => { c.castShadow = true; });
  return g;
}

/** An armful: shopping piled up from the hands to over the head, each piece leaning a little. `wobble(t, a)` sways it. */
export function buildArmful() {
  const g = new THREE.Group();
  const pile = ['rice', 'cereal', 'milk', 'bread', 'juice'];
  const H = { rice: 0.2, cereal: 0.19, milk: 0.18, potatoes: 0.15, bread: 0.09, juice: 0.2 };
  let y = 0;
  const parts = pile.map((k, i) => {
    const it = buildItem(k);
    if (k === 'cereal' || k === 'rice') it.rotation.x = -Math.PI / 2;
    const h = k === 'cereal' ? 0.05 : k === 'rice' ? 0.12 : H[k];
    it.position.set((i % 2 ? 0.02 : -0.02), y + (k === 'cereal' ? 0.05 : k === 'rice' ? 0.07 : 0), 0);
    y += h;
    g.add(it);
    return it;
  });
  return Object.assign(g, { wobble(t, a = 1) { parts.forEach((p, i) => { p.rotation.z = Math.sin(t * 5 + i) * 0.06 * a * (i / 4); p.position.x = (i % 2 ? 0.02 : -0.02) + Math.sin(t * 3) * 0.012 * i * a; }); } });
}

/** A shop basket: red plastic, slotted sides, two black handles; full of shopping. */
export function buildBasket(full = true) {
  const g = new THREE.Group();
  const slots = once('slots', () => tex(128, 64, (ctx, w, h) => { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#000'; for (let k = 0; k < 8; k++) ctx.fillRect(6 + k * 15, 14, 8, 38); }, { data: true }));
  const red = once('basketmat', () => new THREE.MeshPhysicalMaterial({ color: '#d8262a', roughness: 0.35, clearcoat: 0.4, alphaMap: slots, alphaTest: 0.5, side: THREE.DoubleSide }));
  const W = 0.26, D = 0.17, Hh = 0.12;
  add(g, new THREE.BoxGeometry(W, 0.008, D), plastic('#d8262a', 0.35), [0, 0.004, 0]);
  for (const s of [-1, 1]) {
    add(g, new THREE.PlaneGeometry(W, Hh), red, [0, Hh / 2, s * D / 2], true);
    add(g, new THREE.PlaneGeometry(D, Hh).rotateY(Math.PI / 2), red, [s * W / 2, Hh / 2, 0], true);
    add(g, new THREE.TorusGeometry(0.06, 0.007, 6, 16, Math.PI), plastic('#1a1a1a', 0.4), [0, Hh, s * 0.03]).rotation.y = 0;
  }
  if (full) { [['cereal', -0.06, 0], ['milk', 0.06, -0.03], ['bread', 0.04, 0.04], ['juice', -0.02, 0.05]].forEach(([k, x, z]) => { const it = buildItem(k); it.position.set(x, 0.008, z); it.scale.setScalar(0.85); g.add(it); }); }
  return g;
}

/** A tray of eggs; `smash(p)` turns some of them to splats on the floor below. */
export function buildEggs() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.16, 0.03, 0.1), matte('#c8b89a', 0.95), [0, 0.015, 0]);
  const eggs = [];
  for (let i = 0; i < 6; i++) { const e = add(g, new THREE.SphereGeometry(0.02, 14, 10), matte('#f4ead8', 0.5), [-0.05 + (i % 3) * 0.05, 0.045, i < 3 ? -0.025 : 0.025]); e.scale.y = 1.3; eggs.push(e); }
  return Object.assign(g, { eggs });
}
/** A splat of egg: white, yolk in the middle. */
export function buildSplat() {
  const g = new THREE.Group();
  add(g, new THREE.CircleGeometry(0.06, 20).rotateX(-Math.PI / 2), matte('#f8f6ee', 0.15), [0, 0.002, 0], false).scale.set(1.3, 1, 1);
  add(g, new THREE.SphereGeometry(0.022, 14, 8, 0, TAU, 0, Math.PI / 2), matte('#f2b21a', 0.2), [0.01, 0.002, 0]);
  return g;
}

/** A porter's crate: a wooden tray stacked with shopping. */
export function buildCrate() {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.3, 0.06, 0.2), wood('#b8884a'), [0, 0.03, 0]);
  [['cereal', -0.08], ['milk', 0.0], ['juice', 0.08]].forEach(([k, x]) => { const it = buildItem(k); it.position.set(x, 0.06, 0); it.scale.setScalar(0.8); g.add(it); });
  return g;
}

/** The conveyor belt down the aisle: a dark belt that moves, rollers, side rails; shopping rides on it. */
export function buildBelt() {
  const g = new THREE.Group();
  const L = 2.6, z0 = -2.5;
  const stripes = tex(64, 256, (ctx, w, h) => { ctx.fillStyle = '#26282c'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#34373c'; for (let k = 0; k < 16; k++) ctx.fillRect(0, k * 16, w, 5); });
  stripes.repeat.set(1, 6);
  const belt = add(g, new THREE.BoxGeometry(0.24, 0.02, L), new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.7 }), [0, 0.2, z0 + L / 2]);
  for (const s of [-1, 1]) add(g, new THREE.BoxGeometry(0.02, 0.05, L), metal('#c8ccd0', 0.3), [s * 0.13, 0.21, z0 + L / 2]);
  for (let k = 0; k <= 6; k++) add(g, new THREE.BoxGeometry(0.03, 0.19, 0.03), metal('#8a8e94', 0.4), [0, 0.095, z0 + (k / 6) * L]);
  const riders = ['milk', 'bread', 'cereal', 'potatoes', 'juice', 'catfood', 'milk', 'bread', 'rice'].map((k) => { const it = buildItem(k); it.scale.setScalar(0.8); g.add(it); return it; });
  return Object.assign(g, {
    L, z0,
    run(t, speed = 0.35) {
      stripes.offset.y = -t * speed * 6 / L;
      riders.forEach((r, i) => { const z = z0 + ((i * 0.29 + t * speed) % L); r.position.set(0, 0.21, z); });
    },
    riders,
  });
}

/** A cardboard box, open at the top. `wheels(p)` and `handle(p)` pop its trolley parts on. */
export function buildBox() {
  const g = new THREE.Group();
  const card = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const s = 0.9 + noise(u, v, 4, 8) * 0.15 + Math.sin(v * 120) * 0.02; return [196 * s, 150 * s, 96 * s]; }));
  const m = new THREE.MeshStandardMaterial({ map: card, roughness: 0.9, side: THREE.DoubleSide });
  const W = 0.34, D = 0.24, H = 0.2, y0 = 0.06;
  const body = group(g, [0, y0, 0]);
  add(body, new THREE.BoxGeometry(W, 0.006, D), m, [0, 0.003, 0]);
  for (const s of [-1, 1]) { add(body, new THREE.PlaneGeometry(W, H), m, [0, H / 2, s * D / 2]); add(body, new THREE.PlaneGeometry(D, H).rotateY(Math.PI / 2), m, [s * W / 2, H / 2, 0]); }
  for (const s of [-1, 1]) { const f = add(body, new THREE.PlaneGeometry(W, 0.08), m, [0, H, s * (D / 2 + 0.035)]); f.rotation.x = s * -1.1; }
  add(body, new THREE.BoxGeometry(0.06, 0.02, 0.005), matte('#c8a070', 0.9), [0, H * 0.6, D / 2 + 0.002]);
  const stuff = group(body, [0, 0.006, 0]);
  [['cereal', -0.08, 0], ['milk', 0.05, -0.04], ['bread', 0.06, 0.05], ['juice', -0.02, 0.06]].forEach(([k, x, z]) => { const it = buildItem(k); it.position.set(x, 0, z); it.scale.setScalar(0.85); stuff.add(it); });
  const wheels = [];
  for (const [x, z] of [[-0.13, -0.08], [0.13, -0.08], [-0.13, 0.08], [0.13, 0.08]]) {
    const w = group(g, [x, 0.03, z]);
    add(w, new THREE.CylinderGeometry(0.03, 0.03, 0.025, 18).rotateX(Math.PI / 2), matte('#1a1a1a', 0.7));
    add(w, new THREE.CylinderGeometry(0.012, 0.012, 0.027, 10).rotateX(Math.PI / 2), metal('#c8ccd0', 0.3));
    wheels.push(w);
  }
  const handle = group(g, [-W / 2 - 0.01, y0 + H, 0]);
  for (const s of [-1, 1]) add(handle, new THREE.CylinderGeometry(0.006, 0.006, 0.16, 8).rotateZ(-0.6), metal('#c8ccd0', 0.3), [-0.045, 0.065, s * 0.09]);
  add(handle, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 12).rotateX(Math.PI / 2), plastic('#d8262a', 0.4), [-0.09, 0.13, 0]);
  return Object.assign(g, {
    wheels(p) { wheels.forEach((w, i) => { const q = Math.max(0, Math.min(1, p * 1.6 - i * 0.15)); w.scale.setScalar(q); w.visible = q > 0; }); body.position.y = y0 * Math.min(1, p * 1.5) + 0.0; },
    handle(p) { handle.scale.setScalar(p); handle.visible = p > 0; },
    roll(d) { wheels.forEach((w) => { w.rotation.z = -d / 0.03; }); },
    body,
  });
}

/** A modern trolley: a wire basket on a chassis, a red handle, four castors. Faces +x (the handle at -x). */
export function buildTrolley(full = false) {
  const g = new THREE.Group();
  const grid = once('grid', () => tex(128, 128, (ctx, w, h) => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#fff'; for (let k = 0; k < 8; k++) { ctx.fillRect(k * 16, 0, 3, h); ctx.fillRect(0, k * 16, w, 3); } }, { data: true }));
  const wire = once('wire', () => new THREE.MeshPhysicalMaterial({ color: '#d8dce2', metalness: 0.9, roughness: 0.25, alphaMap: grid, alphaTest: 0.5, side: THREE.DoubleSide }));
  const steel = metal('#c8ccd2', 0.25);
  const W = 0.42, D = 0.28, H = 0.22, y0 = 0.22;
  const basket = group(g, [0, y0, 0]);
  add(basket, new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2), wire, [0, 0, 0], false);
  for (const s of [-1, 1]) {
    add(basket, new THREE.PlaneGeometry(W, H), wire, [0, H / 2, s * D / 2], false);
    add(basket, new THREE.PlaneGeometry(D, H).rotateY(Math.PI / 2), wire, [s * W / 2, H / 2, 0], false);
  }
  // Rims round the top and the corners, so it reads as a solid thing.
  for (const s of [-1, 1]) {
    add(basket, new THREE.CylinderGeometry(0.006, 0.006, W, 8).rotateZ(Math.PI / 2), steel, [0, H, s * D / 2]);
    add(basket, new THREE.CylinderGeometry(0.006, 0.006, D, 8).rotateX(Math.PI / 2), steel, [s * W / 2, H, 0]);
    for (const t of [-1, 1]) add(basket, new THREE.CylinderGeometry(0.005, 0.005, H, 6), steel, [s * W / 2, H / 2, t * D / 2]);
  }
  // Chassis, castors, handle.
  for (const s of [-1, 1]) {
    add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.5, 8).rotateZ(Math.PI / 2), steel, [0, 0.06, s * 0.12]);
    for (const x of [-0.2, 0.2]) add(g, new THREE.CylinderGeometry(0.007, 0.007, y0 - 0.06, 8), steel, [x * 0.9, (y0 + 0.06) / 2, s * 0.12]);
  }
  const casters = [];
  for (const x of [-0.22, 0.22]) for (const s of [-1, 1]) { const c = group(g, [x, 0.03, s * 0.12]); add(c, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 16).rotateX(Math.PI / 2), matte('#1a1a1a', 0.7)); casters.push(c); }
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.007, 0.007, 0.2, 8).rotateZ(0.5), steel, [-W / 2 - 0.04, y0 + H + 0.06, s * 0.12]);
  add(g, new THREE.CylinderGeometry(0.014, 0.014, 0.3, 14).rotateX(Math.PI / 2), plastic('#d8262a', 0.35), [-W / 2 - 0.09, y0 + H + 0.14, 0]);
  if (full) [['cereal', -0.1, 0], ['milk', 0.05, -0.06], ['bread', 0.1, 0.06], ['rice', 0.0, 0.05], ['juice', -0.05, -0.07]].forEach(([k, x, z]) => { const it = buildItem(k); it.position.set(x, y0 + 0.005, z); it.scale.setScalar(0.9); g.add(it); });
  return Object.assign(g, { roll(d) { casters.forEach((c) => { c.rotation.z = -d / 0.03; }); } });
}

/** The first kind of trolley: a folding frame on four little wheels, with a basket on each of its two shelves. */
export function buildOldTrolley() {
  const g = new THREE.Group();
  const iron = paint('#3a3a36', { rough: 0.5 });
  for (const x of [-0.12, 0.12]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.007, 0.007, 0.62, 8), iron, [x, 0.33, s * 0.11]);
  for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.008, 0.008, 0.26, 8).rotateZ(Math.PI / 2), iron, [0, 0.64, s * 0.11]);
  add(g, new THREE.CylinderGeometry(0.01, 0.01, 0.24, 10).rotateX(Math.PI / 2), wood('#8a5a32'), [-0.13, 0.64, 0]);
  for (const y of [0.12, 0.4]) {
    const b = buildBasket(false); b.scale.set(0.95, 1.1, 1.2); b.position.y = y; g.add(b);
  }
  for (const x of [-0.12, 0.12]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.015, 14).rotateX(Math.PI / 2), matte('#1a1a1a', 0.7), [x, 0.025, s * 0.11]);
  return g;
}

/** A burst of little stars, for the moment something is invented. `burst(p)` throws them out and fades them. */
export function buildSparkle(n = 14) {
  const g = new THREE.Group(), rand = rng(9);
  const stars = Array.from({ length: n }, () => {
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2, transparent: true }));
    s.userData.dir = new THREE.Vector3(rand() - 0.5, rand() * 0.8 + 0.2, rand() - 0.5).normalize();
    g.add(s); return s;
  });
  return Object.assign(g, { burst(p) { g.visible = p > 0 && p < 1; stars.forEach((s) => { s.position.copy(s.userData.dir).multiplyScalar(0.25 * Math.sqrt(p)); s.material.opacity = 1 - p; s.rotation.set(p * 6, p * 4, 0); }); } });
}

/** A sign on a stand: PORTERS, with an arrow. */
export function buildSign(text, colour = '#d8262a') {
  const g = new THREE.Group();
  add(g, new THREE.CylinderGeometry(0.012, 0.012, 0.7, 8), metal('#c8ccd0', 0.3), [0, 0.35, 0]);
  add(g, new THREE.CylinderGeometry(0.08, 0.09, 0.02, 16), metal('#8a8e94', 0.4), [0, 0.01, 0]);
  add(g, new THREE.BoxGeometry(0.42, 0.16, 0.02), matte(colour, 0.5), [0, 0.72, 0]);
  const d = decal(text, 0.38, 0.12, { colour: '#ffffff', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); d.position.set(0, 0.72, 0.012); g.add(d);
  return g;
}
