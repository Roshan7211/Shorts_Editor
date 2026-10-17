/*
 * The things the story needs besides the bridge and the people: the ribbon
 * that is cut and the bunting along the rails, a cup of tea on the handrail,
 * a disco ball for the dad, the barrier and sign when it is shut, the dampers
 * fitted under the deck, the sign at the south end and the sticker that ends
 * it, and the metronomes on their board.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { canvasTexture, glowTexture, rng } from './common3d.js';
import { NORTH, PIERS, SOUTH, WIDTH } from './london.js';

const TAU = Math.PI * 2;
const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
/** Puts an object at x, y, z and hands it back, for building in one expression. */
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

/** A board of words, drawn once: `lines` are [text, size px, colour], top to bottom. */
function lettering(w, h, background, lines, radius = 24) {
  return canvasTexture(w, h, (g) => {
    g.fillStyle = background;
    g.beginPath();
    g.roundRect(0, 0, w, h, radius);
    g.fill();
    let y = 0;
    const total = lines.reduce((sum, [, size]) => sum + size * 1.15, 0);
    y = (h - total) / 2;
    for (const [text, size, colour] of lines) {
      g.fillStyle = colour;
      g.font = `800 ${size}px "Montserrat", "Arial Rounded MT Bold", sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(text, w / 2, y + size * 0.08);
      y += size * 1.15;
    }
  });
}

/* --------------------------------------------------------- opening day --- */

/** The ribbon across the south end, with a bow, cut at `cut(t)` 0..1; and red, white and blue flags along both rails. */
export function buildOpening(bridge) {
  const group = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: '#d7263d', roughness: 0.45, side: THREE.DoubleSide });
  const posts = new THREE.MeshStandardMaterial({ color: '#c9a227', metalness: 0.9, roughness: 0.3 });
  for (const side of [-1, 1]) {
    const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.6, 12), posts));
    post.position.set(side * (WIDTH / 2 + 0.2), 0.3, SOUTH + 0.35);
    group.add(post);
  }
  const halves = [-1, 1].map((side) => {
    const half = new THREE.Group();
    half.position.set(side * (WIDTH / 2 + 0.2), 0.48, SOUTH + 0.35);
    const strip = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(WIDTH / 2 + 0.2, 0.07).translate(-side * (WIDTH / 4 + 0.1), 0, 0), red));
    half.add(strip);
    group.add(half);
    return { half, side };
  });
  const bow = new THREE.Group();
  for (const side of [-1, 1]) {
    const loop = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 8, 20), red));
    loop.scale.set(1.3, 0.8, 0.5);
    loop.position.x = side * 0.07;
    bow.add(loop);
    const tail = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(0.04, 0.16), red));
    tail.position.set(side * 0.03, -0.09, 0);
    tail.rotation.z = side * 0.3;
    bow.add(tail);
  }
  bow.position.set(0, 0.48, SOUTH + 0.36);
  group.add(bow);

  // Bunting: a string of little flags hung along each handrail, bending with it.
  const colours = ['#d7263d', '#ffffff', '#1d4e9e'];
  const flags = colours.map(() => []);
  for (const side of [-1, 1]) {
    const x = side * (WIDTH / 2 + 0.005);
    let k = 0;
    for (let z = NORTH + 0.4; z < SOUTH - 0.2; z += 0.16, k++) {
      const flag = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(x, 0.355, z - 0.06), new THREE.Vector3(x, 0.355, z + 0.06), new THREE.Vector3(x, 0.24, z)]);
      flag.setIndex([0, 1, 2, 2, 1, 0]);
      flag.computeVertexNormals();
      flags[k % 3].push(flag);
    }
  }
  flags.forEach((list, k) => {
    const m = new THREE.Mesh(bridge.follow(mergeGeometries(list)), new THREE.MeshStandardMaterial({ color: colours[k], roughness: 0.6, side: THREE.DoubleSide }));
    m.castShadow = true;
    bridge.add(m);
  });

  /** p: 0 whole, 1 cut and fallen. */
  const cut = (p) => {
    bow.visible = p < 0.05;
    halves.forEach(({ half, side }) => { half.rotation.y = 0; half.rotation.z = side * -p * 1.45; });
  };
  cut(0);
  return Object.assign(group, { cut });
}

/* ---------------------------------------------------------------- tea --- */

/** A cup of tea on a saucer, twice life size so it reads. `pour(tilt, slop)` tips the tea's surface by `tilt` radians and throws `slop` 0..1 of it out. */
export function buildTea() {
  const cup = new THREE.Group();
  const china = new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.18, clearcoat: 1 });
  const band = new THREE.MeshPhysicalMaterial({ color: '#2f5aa8', roughness: 0.2, clearcoat: 1 });
  const R = 0.028, Hc = 0.045;
  const profile = [new THREE.Vector2(0, 0), new THREE.Vector2(R * 0.6, 0), new THREE.Vector2(R * 0.62, 0.004), new THREE.Vector2(R * 0.8, Hc * 0.25), new THREE.Vector2(R * 0.97, Hc * 0.75), new THREE.Vector2(R, Hc), new THREE.Vector2(R * 0.92, Hc), new THREE.Vector2(R * 0.88, Hc * 0.72), new THREE.Vector2(R * 0.7, Hc * 0.2), new THREE.Vector2(0, Hc * 0.12)];
  cup.add(shadowed(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), china)));
  const stripe = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(R * 0.985, R * 0.95, 0.006, 40, 1, true), band));
  stripe.position.y = Hc * 0.86;
  cup.add(stripe);
  const handle = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0032, 8, 20, Math.PI * 1.2), china));
  handle.rotation.z = -Math.PI * 0.6;
  handle.position.set(R * 0.98, Hc * 0.55, 0);
  cup.add(handle);
  const saucer = shadowed(new THREE.Mesh(new THREE.LatheGeometry([new THREE.Vector2(0, 0), new THREE.Vector2(R * 1.6, 0.002), new THREE.Vector2(R * 1.75, 0.008), new THREE.Vector2(R * 1.72, 0.01), new THREE.Vector2(0, 0.004)], 40), china));
  saucer.position.y = -0.004;
  cup.add(saucer);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(R * 0.9, 32).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#6b3514', roughness: 0.08, clearcoat: 1, side: THREE.DoubleSide }));
  tea.position.y = Hc * 0.86;
  cup.add(tea);
  const drops = [];
  const dropGeo = new THREE.SphereGeometry(0.0038, 8, 6), dropMat = tea.material;
  for (let k = 0; k < 10; k++) { const d = new THREE.Mesh(dropGeo, dropMat); d.visible = false; cup.add(d); drops.push(d); }
  // Steam, for when it is still.
  const steam = [];
  const puff = glowTexture();
  for (let k = 0; k < 6; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); cup.add(s); steam.push(s); }
  cup.scale.setScalar(2);

  /** The tea's surface tipped by `tilt`; `spill` (a list of seconds since each splash) throws drops; `still` 0..1 lets it steam. */
  function pour(tilt, spill = [], t = 0, still = 0) {
    tea.rotation.z = tilt;
    tea.position.y = Hc * 0.86 + Math.abs(tilt) * 0.004;
    drops.forEach((d, k) => {
      const splash = spill[Math.floor(k / 3)], j = k % 3;
      if (splash === undefined || splash < 0 || splash > 0.5) { d.visible = false; return; }
      const side = Math.sign(tilt) || 1;
      d.visible = true;
      d.position.set(side * (R + splash * (0.05 + j * 0.02)), Hc + splash * (0.12 - j * 0.03) - 4.5 * splash * splash, (j - 1) * 0.008);
    });
    steam.forEach((s, k) => {
      const u = ((t * 0.35 + k / steam.length) % 1);
      s.position.set(Math.sin(u * 6 + k) * 0.006, Hc + u * 0.08, 0);
      s.scale.setScalar(0.02 + u * 0.03);
      s.material.opacity = still * 0.35 * Math.sin(u * Math.PI);
    });
  }
  pour(0);
  return Object.assign(cup, { pour });
}

/* --------------------------------------------------------------- disco --- */

/** A mirror ball on a wire, and the spots of light it throws. `spin(t, drop)`: drop 0 up out of sight, 1 down. */
export function buildDisco() {
  const ball = new THREE.Group();
  const facets = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 3), new THREE.MeshStandardMaterial({ color: '#f2f4f8', metalness: 1, roughness: 0.12, flatShading: true }));
  const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 3, 6).translate(0, 1.5 + 0.1, 0), new THREE.MeshStandardMaterial({ color: '#333' }));
  ball.add(facets, wire);
  const spots = [];
  const spot = glowTexture();
  const rand = rng(77);
  for (let k = 0; k < 26; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: spot, color: ['#ffffff', '#ffd6f5', '#c9f2ff', '#fff2b0'][k % 4], transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    s.scale.setScalar(0.07 + rand() * 0.05);
    spots.push({ s, a: rand() * TAU, r: 0.4 + rand() * 0.9, y: -0.3 - rand() * 0.6 });
    ball.add(s);
  }
  function spin(t, drop) {
    ball.position.y = 1.9 - 1.15 * drop;
    facets.rotation.y = t * 1.6;
    spots.forEach(({ s, a, r, y }) => {
      const angle = a + t * 1.6;
      s.position.set(Math.cos(angle) * r, y + 0.25, Math.sin(angle) * r);
      s.material.opacity = drop > 0.9 ? 0.9 : 0;
    });
  }
  spin(0, 0);
  return Object.assign(ball, { spin });
}

/* --------------------------------------------------------------- shut --- */

/** Barriers across the south end, a sign on them, and two cones. */
export function buildClosed() {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: '#c8ccd2', metalness: 0.9, roughness: 0.35 });
  for (let k = -1; k <= 1; k++) {
    const bars = [];
    bars.push(new THREE.BoxGeometry(0.62, 0.025, 0.025).translate(0, 0.42, 0), new THREE.BoxGeometry(0.62, 0.025, 0.025).translate(0, 0.08, 0));
    for (let b = -0.29; b <= 0.29; b += 0.058) bars.push(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 6).translate(b, 0.25, 0));
    for (const s of [-1, 1]) bars.push(new THREE.BoxGeometry(0.025, 0.46, 0.025).translate(s * 0.31, 0.23, 0), new THREE.BoxGeometry(0.03, 0.02, 0.22).translate(s * 0.31, 0.01, 0));
    const fence = shadowed(new THREE.Mesh(mergeGeometries(bars), steel));
    fence.position.set(k * 0.64, 0, SOUTH + 0.6);
    group.add(fence);
  }
  const sign = shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.3, 0.02, 2, 0.008), [null, null, null, null, null, null].map((_, k) => new THREE.MeshStandardMaterial(k === 4 ? { map: lettering(620, 300, '#d7263d', [['BRIDGE', 92, '#ffffff'], ['CLOSED', 92, '#ffffff']], 18), roughness: 0.5 } : { color: '#d7263d', roughness: 0.5 }))));
  sign.position.set(0, 0.32, SOUTH + 0.62);
  group.add(sign);
  const orange = new THREE.MeshStandardMaterial({ color: '#ff6a13', roughness: 0.5 }), white = new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.4 });
  for (const x of [-1.15, 1.1]) {
    const cone = new THREE.Group();
    cone.add(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.07, 0.24, 20).translate(0, 0.13, 0), orange)), shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.05, 20, 1, true).translate(0, 0.16, 0), white)), shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.17).translate(0, 0.01, 0), orange)));
    cone.position.set(x, 0, SOUTH + 0.9);
    group.add(cone);
  }
  return Object.assign(group, { sign });
}

/* ------------------------------------------------------------- dampers --- */

/**
 * What was fitted under the deck: viscous dampers, yellow pistons set in a V
 * between the deck and its arms, and tuned mass dampers, red weights on
 * springs. `fit(p)` shows the first p of them (0..1), each popping into place.
 */
export function buildDampers() {
  const group = new THREE.Group(), all = [];
  const yellow = new THREE.MeshStandardMaterial({ color: '#f2c230', metalness: 0.3, roughness: 0.4 }), chrome = new THREE.MeshStandardMaterial({ color: '#f0f2f5', metalness: 1, roughness: 0.15 });
  const red = new THREE.MeshStandardMaterial({ color: '#d7263d', metalness: 0.2, roughness: 0.45 }), coil = new THREE.MeshStandardMaterial({ color: '#cfd4da', metalness: 1, roughness: 0.25 });
  const piston = (a, b) => {
    const d = new THREE.Group();
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), len = from.distanceTo(to);
    const body = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len * 0.6, 14).translate(0, len * 0.3, 0), yellow));
    const rod = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len * 0.5, 10).translate(0, len * 0.75, 0), chrome));
    d.add(body, rod);
    d.position.copy(from);
    d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    return d;
  };
  // Along the middle span, where the sway was worst: a V of pistons every arm, a weight on springs between.
  for (let z = PIERS[0] - 1.3; z > PIERS[1] + 1; z -= 2.6) {
    const v = new THREE.Group();
    v.add(piston([-0.5, -0.12, z], [0, -0.42, z - 0.9]), piston([0.5, -0.12, z], [0, -0.42, z - 0.9]));
    group.add(v);
    all.push({ o: v, z });
    const tmd = new THREE.Group();
    const springs = [];
    for (const sx of [-0.12, 0.12]) {
      class Helix extends THREE.Curve { getPoint(u, out = new THREE.Vector3()) { const a = u * TAU * 5; return out.set(sx + Math.cos(a) * 0.03, -0.11 - u * 0.12, Math.sin(a) * 0.03); } }
      springs.push(new THREE.TubeGeometry(new Helix(), 80, 0.006, 6));
    }
    tmd.add(shadowed(new THREE.Mesh(mergeGeometries(springs), coil)), shadowed(new THREE.Mesh(new RoundedBoxGeometry(0.38, 0.11, 0.2, 2, 0.02).translate(0, -0.29, 0), red)));
    tmd.position.z = z - 1.3;
    group.add(tmd);
    all.push({ o: tmd, z: z - 1.3 });
  }
  all.sort((a, b) => b.z - a.z);
  function fit(p, wobble = 0) {
    all.forEach(({ o }, k) => {
      const shown = Math.min(1, Math.max(0, p * all.length - k));
      o.visible = shown > 0;
      const pop = shown < 1 ? 1 + 2.5 * (shown - 1) ** 3 + 1.5 * (shown - 1) ** 2 : 1;
      o.scale.setScalar(Math.max(0.001, pop));
    });
  }
  fit(0);
  return Object.assign(group, { fit, count: all.length });
}

/* --------------------------------------------------------------- sign --- */

/** The name board at the south end, on two posts, and a yellow sticker that is slapped across it: `slap(p)`, 0..1. */
export function buildSign() {
  const group = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: '#16264d', roughness: 0.5 });
  const board = shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.42, 0.03, 2, 0.01), [0, 1, 2, 3, 4, 5].map((k) => (k === 4 ? new THREE.MeshStandardMaterial({ map: lettering(1000, 420, '#16264d', [['MILLENNIUM', 150, '#ffffff'], ['BRIDGE', 150, '#ffffff']], 26), roughness: 0.5 }) : navy))));
  board.position.y = 0.62;
  group.add(board);
  for (const x of [-0.42, 0.42]) group.add(at(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.62, 10).translate(0, 0.31, 0), new THREE.MeshStandardMaterial({ color: '#2b2f36', metalness: 0.7, roughness: 0.4 }))), x, 0, -0.02));
  const sticker = shadowed(new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.2), new THREE.MeshStandardMaterial({ map: lettering(900, 200, '#ffd60a', [['WOBBLY', 158, '#16264d']], 30), roughness: 0.6, transparent: true })));
  sticker.position.set(0, 0.705, 0.02);
  sticker.rotation.z = 0.07;
  group.add(sticker);
  function slap(p) {
    sticker.visible = p > 0;
    const s = p < 1 ? 1.6 - 0.6 * (1 - (1 - p) ** 3) : 1;
    sticker.scale.setScalar(s);
    sticker.position.z = 0.02 + (1 - p) * 0.25;
    sticker.rotation.z = 0.07 + (1 - p) * 0.4;
  }
  slap(0);
  return Object.assign(group, { slap });
}

/* ---------------------------------------------------------- metronomes --- */

/**
 * Five metronomes on a plank laid on two drinks cans, on a bench by the river.
 * They are started out of step, and the plank, free to roll, pulls them into
 * step: the phases are solved here once (Kuramoto's model of coupled clocks)
 * from `start` to `end` seconds, the coupling growing as they go.
 * `swing(t)` poses them; `ticks` lists when each one clicks, for the sound.
 */
export function buildMetronomes(start, end) {
  const group = new THREE.Group();
  const N = 5, HZ = 240, rand = rng(1665);
  const omega = Array.from({ length: N }, () => TAU * (1.25 + (rand() - 0.5) * 0.06));
  let theta = Array.from({ length: N }, (_, i) => [0.2, 2.6, 4.4, 1.3, 5.6][i]);
  const frames = Math.ceil((end - start) * HZ) + 1, track = new Float32Array(frames * N), ticks = [];
  for (let f = 0; f < frames; f++) {
    const u = f / (frames - 1), K = 9 * Math.min(1, Math.max(0, (u - 0.12) / 0.55));
    const next = theta.map((a, i) => a + (omega[i] + (K / N) * theta.reduce((sum, b) => sum + Math.sin(b - a), 0)) / HZ);
    next.forEach((a, i) => { if (Math.floor(a / Math.PI) > Math.floor(theta[i] / Math.PI)) ticks.push({ t: start + f / HZ, i }); });
    theta = next;
    theta.forEach((a, i) => { track[f * N + i] = a; });
  }

  const wood = new THREE.MeshPhysicalMaterial({ color: '#8b4f2b', roughness: 0.35, clearcoat: 0.8 });
  const face = new THREE.MeshStandardMaterial({ color: '#f3e6c8', roughness: 0.6 }), brass = new THREE.MeshStandardMaterial({ color: '#e0b347', metalness: 1, roughness: 0.25 });
  // The bench: slats on iron ends.
  const slat = new THREE.MeshStandardMaterial({ color: '#9b6b43', roughness: 0.7 }), iron = new THREE.MeshStandardMaterial({ color: '#1f2a25', metalness: 0.5, roughness: 0.5 });
  for (let k = 0; k < 4; k++) group.add(at(shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.03, 0.08, 2, 0.01), slat)), 0, 0.15, -0.14 + k * 0.095));
  for (const x of [-0.6, 0.6]) group.add(at(shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.36), iron)), x, 0.075, 0));
  // The cans, lying so the plank can roll on them, and the plank.
  const can = new THREE.MeshStandardMaterial({ color: '#c41e3a', metalness: 0.8, roughness: 0.3 });
  const cans = [-0.32, 0.32].map((x) => { const c = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.12, 24).rotateX(Math.PI / 2), can)); c.position.set(x, 0.197, 0); group.add(c); return c; });
  const plank = new THREE.Group();
  plank.position.y = 0.235;
  plank.add(shadowed(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.014, 0.2, 2, 0.005), new THREE.MeshStandardMaterial({ color: '#d9b98c', roughness: 0.6 }))));
  group.add(plank);
  const arms = [];
  for (let i = 0; i < N; i++) {
    const m = new THREE.Group();
    m.position.set(-0.36 + i * 0.18, 0.007, 0);
    const box = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.16, 4, 1).rotateY(Math.PI / 4).translate(0, 0.08, 0), wood));
    box.scale.z = 0.8;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.11), face);
    plate.position.set(0, 0.085, 0.036);
    plate.rotation.x = -0.18;
    const arm = new THREE.Group();
    arm.position.set(0, 0.03, 0.045);
    arm.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.15, 6).translate(0, 0.075, 0), brass), at(shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.014, 12), brass)), 0, 0.095 + i * 0.004, 0));
    m.add(box, plate, arm);
    plank.add(m);
    arms.push(arm);
  }
  function swing(t) {
    const f = Math.min(frames - 1, Math.max(0, Math.round((t - start) * HZ)));
    let push = 0;
    arms.forEach((arm, i) => {
      const a = t < start ? [0.2, 2.6, 4.4, 1.3, 5.6][i] + omega[i] * (t - start) : track[f * N + i] + (t > end ? omega[0] * (t - end) : 0);
      arm.rotation.z = 0.5 * Math.sin(a);
      push += Math.sin(a);
    });
    // The plank goes the other way to the swing of the rods, and the cans roll under it.
    plank.position.x = -push * 0.006;
    cans.forEach((c) => { c.rotation.z = -plank.position.x / 0.032 / 2; c.position.x = (c.userData.x ??= c.position.x) + plank.position.x / 2; });
  }
  swing(start);
  return Object.assign(group, { swing, ticks });
}
