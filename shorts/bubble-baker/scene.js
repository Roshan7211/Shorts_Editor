/*
 * The donut tower. Five tinted bubbles float down one after another; each
 * settles, swells and pops into a glazed donut that drops onto the stack and
 * sets the whole tower jiggling, then sprinkles rain onto it. A cherry tops
 * it, and a big bubble grows around the tower and carries it up and away,
 * leaving the stand as the first frame found it: the Short loops unseen.
 * The baker stands behind the stand with his hands on the plate, watching
 * each bubble down, jumping at every pop, and waving the tower off.
 *
 * Everything is a pure function of t, and everything that idles (clouds,
 * drifting bubbles, the camera) repeats every LOOP seconds.
 *
 * AD_EVENTS lists the moments the sound is made from: see sound.py.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { V, canvasTexture, clamp, col, eBack, eOut, prog, rng, smooth } from './common3d.js';

const W = 1080, H = 1920, FOV = 30;
const LOOP = 18;
const TAU = Math.PI * 2;

/* -------------------------------------------------------------- the plan --- */

/** A donut: ring radius, tube radius, and how much it is flattened. */
const R = 1, TUBE = 0.46, FLAT = 0.82;
const RY = TUBE * FLAT;
/** Centre to centre in the stack: a little less than a donut's height, so they nestle. */
const HS = 0.7;

const FLAVOURS = ['#ff7fb0', '#86e2bd', '#ffdc5e', '#c09cff', '#7fcbff'];
const N = FLAVOURS.length;
/** When each bubble pops; it enters DESCEND before and touches down REST before. */
const POP = (i) => 1.3 + 2.5 * i;
const DESCEND = 1.6, REST = 0.5, FALL = 0.2;
const RB = 1.2;
const CHERRY = { pop: 13.6, enter: 12.5, rest: 0.35, fall: 0.16, rb: 0.62, radius: 0.6 };
const BIG = { grow: [14.7, 15.7], lift: [16.0, 17.5], rx: 2.5, ry: 2.95 };
const SPRINKLES = 84;

/** A damped bounce that starts from rest: what a soft thing does when something lands on it. */
const spring = (tau, amp, hz = 3.2, damp = 4.5) => (tau < 0 ? 0 : amp * Math.exp(-damp * tau) * Math.sin(TAU * hz * tau));

/** Seconds since `enter` if t is inside [enter, end), reading t across the loop's seam. */
function since(t, enter, end) {
  for (const tt of [t, t - LOOP, t + LOOP]) if (tt >= enter && tt < end) return tt - enter;
  return null;
}

/** The top of the stack once `n` donuts are on it. */
const stackTop = (n) => (n === 0 ? 0.02 : (n - 1) * HS + 2 * RY);

const bubbles = FLAVOURS.map((tint, i) => ({
  level: i, tint, rb: RB, enter: POP(i) - DESCEND, touch: POP(i) - REST, pop: POP(i), bottom: stackTop(i), seed: i * 1.7,
}));
bubbles.push({
  level: N, tint: '#ff5a6e', rb: CHERRY.rb, enter: CHERRY.enter, touch: CHERRY.pop - CHERRY.rest, pop: CHERRY.pop,
  bottom: stackTop(N) - 0.08, seed: 9.1,
});
/** Where a bubble's centre is the moment it pops: what comes out of it starts here. */
const popCentre = (b) => b.bottom + b.rb * 0.94 * 1.08;

/** Everything that lands on the tower, and how hard. */
const lands = [
  ...FLAVOURS.map((_, k) => ({ t: POP(k) + FALL, level: k, weight: 1 })),
  { t: CHERRY.pop + CHERRY.fall, level: N, weight: 0.3 },
];

/** How squashed donut j is at t: its own landing, then every landing and touch above it, a beat later per level. */
function squash(j, t) {
  let q = 0;
  for (const L of lands) {
    if (L.level < j) continue;
    const amp = L.level === j ? 0.28 : 0.12 * Math.pow(0.8, L.level - j - 1);
    q += spring(t - L.t - 0.025 * (L.level - j), amp * L.weight);
  }
  for (const b of bubbles) if (b.level > j) q += spring(t - b.touch - 0.02 * (b.level - 1 - j), 0.03);
  return q;
}

/** The tower's lean: each landing rocks it, the higher the further. */
function lean(t) {
  let a = 0;
  lands.forEach((L, k) => { a += spring(t - L.t, (k % 2 ? -1 : 1) * 0.011 * (L.level + 1) * L.weight, 1.7, 2.6); });
  return a;
}

/* ------------------------------------------------------------- the stage --- */

const canvas = document.getElementById('world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
// Neutral keeps candy colours as they are; filmic curves grey them.
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, W / H, 1, 400);
const CAM = V(0, 7.7, 18.8), LOOK = V(0, 2.75, 0);

/** A bright pastel room for the glaze and the stand to reflect. */
function candyRoom() {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: col('#ffe8f1').multiplyScalar(0.75), side: THREE.BackSide })));
  const panel = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(12, 8, -7, 12, 9, '#ffffff', 5);     // the big soft key, high front-left
  panel(2, 14, 12, 2, 4, '#fff1f6', 6);      // a tall strip, right: the long highlight on the glaze
  panel(10, 3, 0, -9, 8, '#ffc2dc', 2);      // pink bounce from the cloud below
  panel(12, 12, 0, 4, -14, '#bfe2ff', 1.2);  // sky behind
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  return map;
}
scene.environment = candyRoom();
scene.environmentIntensity = 0.5;

scene.add(new THREE.HemisphereLight('#ffffff', '#ff9cc4', 0.75));
const key = new THREE.DirectionalLight('#fff6ee', 2.1);
key.position.set(-6, 14, 9);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 9, bottom: -5, near: 2, far: 40 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.03;
key.shadow.radius = 5;
scene.add(key);

/* The sky: cream at the horizon, through pink and lilac, to blue overhead. */
scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(200, 32, 24),
  new THREE.MeshBasicMaterial({
    side: THREE.BackSide,
    map: canvasTexture(8, 512, (g, w, h) => {
      const v = g.createLinearGradient(0, h, 0, 0);
      // The camera looks down on the tower, so the frame ends at the horizon: the colours are set below it.
      v.addColorStop(0.0, '#ffd9c4');
      v.addColorStop(0.36, '#ffc9dc');
      v.addColorStop(0.43, '#f3b6e6');
      v.addColorStop(0.475, '#b9b4ff');
      v.addColorStop(0.5, '#8fc4ff');
      v.addColorStop(1.0, '#7db6ff');
      g.fillStyle = v;
      g.fillRect(0, 0, w, h);
    }),
  }),
));

/* A rainbow, far behind and out of focus. */
{
  const bow = new THREE.Group();
  ['#ff9aa8', '#ffc48a', '#fff0a0', '#a8ecc0', '#a6d4ff', '#cdb4ff'].forEach((c, i) => {
    const arc = new THREE.Mesh(new THREE.TorusGeometry(11 - i * 0.56, 0.3, 8, 80, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 }));
    bow.add(arc);
  });
  bow.position.set(0.8, -4.6, -34);
  scene.add(bow);
}

/* Clouds: the one the stand sits on, and banks of them behind. */
const puffs = [];
{
  const rand = rng(20261012);
  // The floor: a bed of puffs whose tops are level under the stand and rise away from it.
  for (let i = 0; i < 150; i++) {
    const a = rand() * TAU, d = Math.sqrt(rand()) * 15;
    const x = Math.cos(a) * d * 1.05, z = Math.sin(a) * d - 1.5;
    const near = Math.hypot(x, z) < 3.2;
    const r = near ? 1.2 + rand() * 0.6 : 1.5 + rand() * 1.9;
    // In front of the stand the bed stays below its foot; behind, it rolls up into the banks.
    const top = near ? -1.52 - rand() * 0.1 : z > -2 ? -1.6 - rand() * 0.5 : -1.5 + (rand() - 0.35) * 0.9 + Math.max(0, Math.hypot(x, z) - 6) * 0.1;
    puffs.push({ x, y: top - r, z, r, ph: rand() * TAU });
  }
  // Small puffs over the big ones, so the bed reads as cloud rather than as balls.
  for (let i = 0; i < 170; i++) {
    const a = rand() * TAU, d = 3.4 + Math.sqrt(rand()) * 11;
    const x = Math.cos(a) * d, z = Math.sin(a) * d - 1.5;
    const r = 0.45 + rand() * 0.7;
    const top = z > -2 ? -1.5 - rand() * 0.35 : -1.2 + rand() * 0.9 + Math.max(0, Math.hypot(x, z) - 6) * 0.12;
    puffs.push({ x, y: top - r * 0.6, z, r, ph: rand() * TAU });
  }
  // Banks behind: three piles, left, right and far centre.
  for (const [cx, cy, cz, n, spread] of [[-9.5, 1.5, -15, 30, 4.2], [10, 3.2, -19, 30, 4.6], [0.5, -0.5, -24, 26, 6]]) {
    for (let i = 0; i < n; i++) {
      const r = 1.0 + rand() * 1.9;
      puffs.push({ x: cx + (rand() - 0.5) * spread * 2, y: cy + (rand() - 0.6) * spread * 0.7, z: cz + (rand() - 0.5) * 4, r, ph: rand() * TAU });
    }
  }
}
const cloud = new THREE.InstancedMesh(
  new THREE.SphereGeometry(1, 28, 20),
  new THREE.MeshStandardMaterial({ color: '#fff6fa', roughness: 1, emissive: '#ff8fc0', emissiveIntensity: 0.05 }),
  puffs.length,
);
cloud.receiveShadow = true;
scene.add(cloud);

/* The cake stand: one turned piece of glazed white china. */
{
  const profile = [
    [0, -1.5], [0.98, -1.5], [1.04, -1.44], [1.0, -1.38], [0.56, -1.28], [0.26, -1.02], [0.2, -0.62], [0.3, -0.3],
    [0.7, -0.17], [1.9, -0.12], [2.08, -0.09], [2.12, -0.03], [2.08, 0.02], [1.96, 0.02], [0, 0.02],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const stand = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 96),
    new THREE.MeshPhysicalMaterial({ color: '#fffafc', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06 }),
  );
  stand.castShadow = true;
  stand.receiveShadow = true;
  scene.add(stand);
  // A band of pink round the rim.
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.045, 12, 96), new THREE.MeshPhysicalMaterial({ color: '#ff8fbd', roughness: 0.25, clearcoat: 1 }));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.03;
  scene.add(rim);
}

/* ------------------------------------------------------------ the donuts --- */

/** The dough: golden top and bottom, with the pale band a fried donut has round its middle. */
function doughGeometry() {
  const g = new THREE.TorusGeometry(R, TUBE, 28, 96);
  g.rotateX(Math.PI / 2);
  g.scale(1, FLAT, 1);
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const gold = col('#d6914a'), pale = col('#f6dcae'), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const yn = pos.getY(i) / RY;
    c.copy(gold).lerp(pale, Math.exp(-(yn * yn) / 0.075));
    colors.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

/** Glaze poured over the top: thick in the middle, thin at its edge, running down the outside in drips. */
function glazeGeometry(rand) {
  const U = 144, S = 18;
  const ph = [rand() * TAU, rand() * TAU, rand() * TAU];
  const drips = 5 + Math.floor(rand() * 3);
  // How far down the outside the glaze reaches at angle u, in radians from the top.
  const edge = (u) => 1.22 + 0.14 * Math.sin(3 * u + ph[0]) + 0.08 * Math.sin(7 * u + ph[1]) + 0.6 * Math.pow(Math.sin(drips * u * 0.5 + ph[2]) ** 2, 5);
  const pos = [], idx = [];
  for (let i = 0; i < U; i++) {
    const u = (i / U) * TAU, out = edge(u), inn = 1.15;
    for (let s = 0; s <= S; s++) {
      const q = s / S;
      const a = -inn + (out + inn) * q;
      const rg = TUBE * (1.006 + 0.055 * Math.pow(Math.sin(Math.PI * q), 0.55));
      const rad = R + rg * Math.sin(a);
      pos.push(rad * Math.cos(u), rg * Math.cos(a) * FLAT, rad * Math.sin(u));
    }
  }
  for (let i = 0; i < U; i++) {
    for (let s = 0; s < S; s++) {
      const a = i * (S + 1) + s, b = ((i + 1) % U) * (S + 1) + s;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const SPRINKLE_COLOURS = ['#ffffff', '#ff4f9a', '#ffd23f', '#4fc8ff', '#62dd8b', '#a66bff', '#ff8552'];
const sprinkleGeo = new THREE.CapsuleGeometry(0.034, 0.1, 3, 8);
const sprinkleMat = new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 0.6 });
const dough = doughGeometry();
const doughMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });

/** The tower leans about the plate; `carry` is what the big bubble lifts. */
const carry = new THREE.Group();
const tower = new THREE.Group();
carry.add(tower);
scene.add(carry);

const events = { duration: LOOP, touches: [], pops: [], lands: [], ticks: [], inflate: { start: BIG.grow[0], end: BIG.grow[1] }, lift: { start: BIG.lift[0], end: BIG.lift[1] } };

const donuts = FLAVOURS.map((glaze, j) => {
  const rand = rng(7919 * (j + 3));
  const group = new THREE.Group();
  const body = new THREE.Mesh(dough, doughMat);
  const top = new THREE.Mesh(glazeGeometry(rand), new THREE.MeshPhysicalMaterial({ color: glaze, roughness: 0.2, clearcoat: 0.9, clearcoatRoughness: 0.12, side: THREE.DoubleSide }));
  for (const m of [body, top]) { m.castShadow = true; m.receiveShadow = true; }
  const spin = new THREE.Group();
  spin.rotation.y = rand() * TAU;
  spin.add(body, top);
  group.add(spin);

  // Sprinkles: each has a place on the glaze, a moment it starts to fall, and a way of lying.
  const mesh = new THREE.InstancedMesh(sprinkleGeo, sprinkleMat, SPRINKLES);
  mesh.castShadow = true;
  const bits = [];
  const c = new THREE.Color();
  for (let k = 0; k < SPRINKLES; k++) {
    const u = rand() * TAU, a = -0.85 + rand() * 1.75;
    const rg = TUBE * 1.062 + 0.03;
    const n = V(Math.sin(a) * Math.cos(u), Math.cos(a), Math.sin(a) * Math.sin(u)).normalize();
    const at = V((R + rg * Math.sin(a)) * Math.cos(u), rg * Math.cos(a) * FLAT, (R + rg * Math.sin(a)) * Math.sin(u));
    const t1 = V(-Math.sin(u), 0, Math.cos(u)), t2 = n.clone().cross(t1);
    const psi = rand() * TAU;
    const lie = t1.multiplyScalar(Math.cos(psi)).add(t2.multiplyScalar(Math.sin(psi))).normalize();
    const rest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(lie.clone().cross(n), lie, n));
    const start = POP(j) + 0.42 + Math.pow(rand(), 0.8) * 0.85;
    const fall = 0.36 + rand() * 0.1;
    const axis = V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    bits.push({ at, rest, start, fall, axis, turns: 4 + rand() * 6, drift: (rand() - 0.5) * 0.5 });
    mesh.setColorAt(k, c.set(SPRINKLE_COLOURS[Math.floor(rand() * SPRINKLE_COLOURS.length)]));
    events.ticks.push({ t: start + fall, pan: at.x / 1.5, level: j });
  }
  group.add(mesh);
  tower.add(group);
  return { group, mesh, bits, spawnY: popCentre(bubbles[j]) };
});

/* The cherry: a glossy ball and a stalk. */
const cherry = new THREE.Group();
{
  const ball = new THREE.Mesh(new THREE.SphereGeometry(CHERRY.radius, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#e3122f', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 }));
  ball.castShadow = true;
  const curve = new THREE.CatmullRomCurve3([V(0, CHERRY.radius * 0.9, 0), V(0.05, CHERRY.radius + 0.35, 0), V(0.22, CHERRY.radius + 0.68, 0.02), V(0.46, CHERRY.radius + 0.86, 0.04)]);
  const stalk = new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.028, 8), new THREE.MeshStandardMaterial({ color: '#5c8a2e', roughness: 0.6 }));
  stalk.castShadow = true;
  cherry.add(ball, stalk);
  tower.add(cherry);
}

/* ----------------------------------------------------------- the bubbles --- */

/**
 * A soap bubble: nearly nothing face on, a bright rim, colours that swim over
 * it like oil on water, and two window-shaped glints. The skin ripples; how
 * much is set per frame, most just after the bubble touches down.
 */
function bubbleMaterial(tint) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uWobble: { value: 0.4 }, uTint: { value: col(tint) }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uTime, uWobble;
      varying vec3 vNormal, vView, vObj;
      void main() {
        vec3 n = normal;
        float d = sin(n.y * 3.0 + uTime * 5.0) * 0.5 + sin(n.x * 4.0 - uTime * 3.7 + 1.3) * 0.3 + sin(n.z * 5.0 + uTime * 4.3) * 0.2;
        vec3 p = position + n * d * 0.035 * uWobble;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vObj = position;
        vNormal = normalize(normalMatrix * n);
        vView = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uOpacity;
      uniform vec3 uTint;
      varying vec3 vNormal, vView, vObj;
      void main() {
        vec3 N = normalize(vNormal);
        if (!gl_FrontFacing) N = -N;
        float ndv = clamp(dot(N, vView), 0.0, 1.0);
        float rim = pow(1.0 - ndv, 2.4);
        // The film: thicker towards the bottom, stirred slowly.
        float film = vObj.y * 1.3 + sin(vObj.x * 3.0 + uTime * 1.3) * 0.35 + sin(vObj.z * 2.3 - uTime * 0.9) * 0.3 + rim * 1.4;
        vec3 oil = 0.5 + 0.5 * cos(6.28318 * (film * 0.55 + vec3(0.0, 0.33, 0.67)));
        vec3 c = mix(uTint, oil, 0.5) * (0.3 + rim * 1.5);
        vec3 r = reflect(-vView, N);
        float glint = smoothstep(0.955, 0.992, dot(r, normalize(vec3(-0.45, 0.62, 0.64))));
        float glint2 = smoothstep(0.985, 0.998, dot(r, normalize(vec3(0.5, -0.35, 0.79))));
        float face = gl_FrontFacing ? 1.0 : 0.45;
        c += vec3(1.0) * (glint * 2.2 + glint2 * 0.9) * face;
        float a = (0.05 + rim * 0.8) * face + glint * 0.9 + glint2 * 0.5;
        gl_FragColor = vec4(c, clamp(a, 0.0, 1.0) * uOpacity);
      }`,
  });
}
const bubbleGeo = new THREE.SphereGeometry(1, 72, 48);

for (const b of bubbles) {
  b.mat = bubbleMaterial(b.tint);
  b.mesh = new THREE.Mesh(bubbleGeo, b.mat);
  b.mesh.renderOrder = 2;
  scene.add(b.mesh);
  events.touches.push({ t: b.touch, level: b.level, size: b.rb / RB });
  events.pops.push({ t: b.pop, level: b.level, size: b.rb / RB });
}
for (const L of lands) events.lands.push({ t: L.t, level: L.level, weight: L.weight });

const big = new THREE.Mesh(bubbleGeo, bubbleMaterial('#ffb3d6'));
big.renderOrder = 3;
carry.add(big);

/* Small bubbles adrift in the air, rising, each a whole number of times per loop. */
const motes = [];
{
  const rand = rng(424242);
  for (let i = 0; i < 26; i++) {
    const m = { x: (rand() - 0.5) * 13, z: -11 + rand() * 15, r: 0.12 + rand() * 0.32, n: 1 + Math.floor(rand() * 2), ph: rand(), k: 1 + Math.floor(rand() * 3), a: rand() * TAU };
    // Not through the tower or the baker: the air in front of them and beside them is theirs.
    if (Math.abs(m.x) < 2.6 && m.z > -7 && m.z < 2.6) m.x += m.x < 0 ? -2.8 : 2.8;
    m.mat = bubbleMaterial(FLAVOURS[i % N]);
    m.mesh = new THREE.Mesh(bubbleGeo, m.mat);
    scene.add(m.mesh);
    motes.push(m);
  }
}

/* --------------------------------------------------------------- the pop --- */

/** What a bubble leaves: a ring of light, droplets thrown outwards, and a few sparkles. */
const fx = new THREE.Group();
scene.add(fx);
const DROPS = 34, STARS = 7;
const starTex = canvasTexture(128, 128, (g, w) => {
  g.translate(w / 2, w / 2);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, w / 2);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.2, 'rgba(255,255,255,.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(-w / 2, -w / 2, w, w);
  g.fillStyle = '#fff';
  for (let i = 0; i < 2; i++) {
    g.rotate(Math.PI / 2);
    g.beginPath();
    g.moveTo(-w / 2, 0); g.quadraticCurveTo(0, -5, w / 2, 0); g.quadraticCurveTo(0, 5, -w / 2, 0);
    g.fill();
  }
});
const droplets = new THREE.InstancedMesh(
  new THREE.SphereGeometry(1, 12, 8),
  new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85 }),
  bubbles.length * DROPS,
);
droplets.frustumCulled = false;
scene.add(droplets);
const pops = bubbles.map((b, n) => {
  const rand = rng(1009 * (n + 2));
  const tint = col(b.tint).lerp(col('#ffffff'), 0.45);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.955, 1, 96),
    new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(2.2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  );
  fx.add(ring);
  const drops = [];
  for (let k = 0; k < DROPS; k++) {
    const z = rand() * 2 - 1, a = rand() * TAU, s = Math.sqrt(1 - z * z);
    drops.push({ dir: V(s * Math.cos(a), z * 0.8 + 0.25, s * Math.sin(a)).normalize(), speed: (2.4 + rand() * 3.4) * b.rb, size: (0.035 + rand() * 0.06) * Math.sqrt(b.rb) });
    droplets.setColorAt(n * DROPS + k, tint);
  }
  const stars = [];
  for (let k = 0; k < STARS; k++) {
    const a = (k / STARS) * TAU + rand(), m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: starTex, color: col('#ffffff').multiplyScalar(1.6), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    fx.add(m);
    stars.push({ m, dir: V(Math.cos(a), Math.sin(a) * 0.9 + 0.1, (rand() - 0.5) * 0.6).normalize(), size: (0.35 + rand() * 0.4) * b.rb, late: rand() * 0.1 });
  }
  return { b, ring, drops, stars, centre: V(0, popCentre(b), 0) };
});

/* ------------------------------------------------------------- the baker --- */

/**
 * The baker: a round toy of a boy in whites, big behind the stand. The tower
 * grows up in front of his jacket until only his face looks over the top of
 * it. He is built from balls, so everything about him that moves is a ball
 * moving: eyes that follow, brows that jump, a mouth that opens.
 */
const baker = new THREE.Group();
baker.position.set(0, 0, -4.3);
scene.add(baker);
const UNIT = new THREE.SphereGeometry(1, 40, 28);
const skin = new THREE.MeshPhysicalMaterial({ color: '#ffd8bf', roughness: 0.6, sheen: 0.6, sheenColor: col('#ff9a8a'), sheenRoughness: 0.5 });
const whites = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 });
const kerchief = new THREE.MeshPhysicalMaterial({ color: '#ff5f9e', roughness: 0.4, clearcoat: 0.5 });
const ink = new THREE.MeshPhysicalMaterial({ color: '#2a1a1f', roughness: 0.15, clearcoat: 1 });
const hair = new THREE.MeshStandardMaterial({ color: '#8a5632', roughness: 0.8 });
const lips = new THREE.MeshStandardMaterial({ color: '#8f3044', roughness: 0.5 });
const ball = (parent, mat, r, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(UNIT, mat);
  m.position.set(x, y, z);
  m.scale.set(r * sx, r * sy, r * sz);
  m.castShadow = true;
  parent.add(m);
  return m;
};

// The jacket: one round body, double-breasted, a pink kerchief at the neck.
const BODY = { y: 1.25, rx: 2.05, ry: 1.85, rz: 1.75 };
ball(baker, whites, 1, 0, BODY.y, 0, BODY.rx, BODY.ry, BODY.rz).receiveShadow = true;
for (const side of [-1, 1]) {
  for (let row = 0; row < 3; row++) {
    const x = side * 0.42, y = 2.3 - row * 0.5;
    ball(baker, kerchief, 0.11, x, y, BODY.rz * Math.sqrt(1 - (x / BODY.rx) ** 2 - ((y - BODY.y) / BODY.ry) ** 2) + 0.03);
  }
}
{
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.2, 12, 48), kerchief);
  band.rotation.x = Math.PI / 2;
  band.position.y = 2.93;
  baker.add(band);
  ball(baker, kerchief, 0.26, 0, 2.8, 1.02, 1.2, 0.9, 0.8);
}

// The head, and everything on it. HEAD is its radius before the whole head is scaled up; its features sit on its surface.
const HEAD = 1.2;
const head = new THREE.Group();
head.scale.setScalar(1.22);
baker.add(head);
ball(head, skin, HEAD, 0, 0, 0, 1.06, 1, 1);
const onFace = (x, y) => Math.sqrt(Math.max(0, HEAD * HEAD - (x / 1.06) ** 2 - y * y));
for (const side of [-1, 1]) ball(head, skin, 0.24, side * 1.27, -0.08, 0);
for (const [x, y, z, r] of [[-0.72, 0.78, 0.62, 0.34], [-0.3, 0.9, 0.78, 0.33], [0.18, 0.92, 0.78, 0.34], [0.64, 0.82, 0.66, 0.33], [-1.03, 0.48, 0.2, 0.33], [1.03, 0.48, 0.2, 0.33]]) ball(head, hair, r, x, y, z);
// The toque: a band, and a cloud of cloth above it.
{
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 0.97, 0.56, 48), whites);
  band.position.y = 1.08;
  band.castShadow = true;
  head.add(band);
  ball(head, whites, 0.8, 0, 1.62, 0);
  for (let i = 0; i < 6; i++) ball(head, whites, 0.6, Math.cos((i / 6) * TAU) * 0.72, 1.5, Math.sin((i / 6) * TAU) * 0.72);
}
const EYE = { x: 0.44, y: 0.06 };
const eyes = [-1, 1].map((side) => {
  const g = new THREE.Group();
  g.position.set(side * EYE.x, EYE.y, onFace(EYE.x, EYE.y) - 0.03);
  head.add(g);
  const open = new THREE.Group();
  g.add(open);
  ball(open, ink, 0.15, 0, 0, 0, 1, 1.15, 0.6).castShadow = false;
  const glint = new THREE.Mesh(UNIT, new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  glint.position.set(0.05, 0.07, 0.085);
  glint.scale.setScalar(0.045);
  open.add(glint);
  // Shut with joy: an arch where the eye was.
  const arch = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.036, 8, 24, Math.PI), ink);
  arch.position.z = 0.05;
  g.add(arch);
  const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.2, 3, 8), hair);
  brow.rotation.z = Math.PI / 2 - side * 0.16;
  brow.position.set(side * EYE.x, 0.44, onFace(EYE.x, 0.44) + 0.01);
  head.add(brow);
  return { g, open, arch, brow, home: g.position.clone() };
});
for (const side of [-1, 1]) {
  const cheek = new THREE.Mesh(UNIT, new THREE.MeshBasicMaterial({ color: '#ff8fa8', transparent: true, opacity: 0.55, depthWrite: false }));
  cheek.position.set(side * 0.74, -0.3, onFace(0.74, -0.3) - 0.02);
  cheek.lookAt(cheek.position.clone().multiplyScalar(2));
  cheek.scale.set(0.25, 0.2, 0.06);
  head.add(cheek);
}
ball(head, new THREE.MeshStandardMaterial({ color: '#f7b295', roughness: 0.6 }), 0.11, 0, -0.1, onFace(0, -0.1) + 0.04).castShadow = false;
const smile = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.036, 8, 28, Math.PI), lips);
smile.rotation.z = Math.PI;
smile.position.set(0, -0.36, onFace(0, -0.42) + 0.01);
head.add(smile);
// Three mouths: the smile he wears, the "o" of a bubble bursting, and the open grin after it.
const mouth = new THREE.Mesh(UNIT, lips);
mouth.position.set(0, -0.5, onFace(0, -0.5) - 0.03);
head.add(mouth);
const grin = new THREE.Mesh(new THREE.CircleGeometry(0.27, 28, Math.PI, Math.PI), new THREE.MeshBasicMaterial({ color: '#8f3044' }));
grin.position.set(0, -0.3, onFace(0, -0.4) + 0.035);
head.add(grin);

// Arms: a sleeve from each shoulder to wherever the hand is.
const UP = V(0, 1, 0);
const arms = [-1, 1].map((side) => {
  const shoulder = V(side * 1.62, 2.3, 0.3);
  ball(baker, whites, 0.56, shoulder.x, shoulder.y, shoulder.z);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.4, 1, 24), whites);
  sleeve.castShadow = true;
  baker.add(sleeve);
  const hand = ball(baker, skin, 0.46, 0, 0, 0);
  // At rest the hands hold the rim of the plate; a cheer throws them up and out.
  return { side, shoulder, sleeve, hand, rest: V(side * 1.78, 0.44, 2.95), cheer: V(side * 2.3, 2.5, 2.3) };
});

/** 0 outside [a, d], 1 across [b, c], straight between. */
const bump = (x, a, b, c, d) => (x <= a || x >= d ? 0 : x < b ? (x - a) / (b - a) : x <= c ? 1 : (d - x) / (d - c));
const BLINKS = [2.7, 5.5, 8.2, 10.6, 14.3, 15.4];
const HAND = V(0, 0, 0), DIR = V(0, 0, 0);

function updateBaker(t, turn, lp, gone) {
  // What he is looking at: the bubble in the air if there is one, else the top of the stack, else the tower leaving.
  let landed = 0;
  for (const L of lands) landed += smooth(prog(t, L.t - 0.25, L.t));
  let gy = gone ? 9.5 : stackTop(Math.min(N, Math.round(landed))) + (landed % 1) * 0.3, gx = 0;
  if (!gone && lp > 0) gy += (Math.min(9.5, 2.2 + carry.position.y) - gy) * smooth(prog(t, BIG.lift[0], BIG.lift[0] + 0.3));
  for (const b of bubbles) {
    const tau = since(t, b.enter, b.pop);
    if (tau === null) continue;
    const w = smooth(prog(tau, 0, 0.28));
    gy += (Math.min(9.5, b.mesh.position.y) - gy) * w;
    gx = b.mesh.position.x * w;
  }
  const lookY = clamp((gy - 4.5) / 3.5, -1, 1), lookX = clamp(gx / 3, -1, 1);

  // What he feels: wide eyes as a bubble bursts, then delight; and delight as the tower goes.
  let hop = 0, wide = 0, happy = 0, cheer = 0;
  for (const b of bubbles) {
    const tau = t - b.pop, k = b.rb / RB;
    if (tau < 0) continue;
    if (tau > 0.05) hop += 0.22 * k * Math.exp(-5 * (tau - 0.05)) * Math.abs(Math.sin(TAU * 2.4 * (tau - 0.05)));
    wide = Math.max(wide, bump(tau, 0, 0.05, 0.22, 0.32));
    happy = Math.max(happy, bump(tau, 0.3, 0.4, 0.95, 1.1));
    cheer = Math.max(cheer, bump(tau, 0, 0.14, 0.3, 0.8) * k);
  }
  const wave = bump(t, 16.2, 16.6, 17.45, 17.9);
  happy = Math.max(happy, bump(t, 16.4, 16.6, 17.4, 17.6));
  let blink = 0;
  for (const at of BLINKS) blink = Math.max(blink, bump(t - at, 0, 0.05, 0.08, 0.14));

  baker.position.y = hop + Math.sin(turn * 4) * 0.03;
  head.position.set(0, 4.5 + Math.sin(turn * 4 + 0.5) * 0.02, 0.2);
  head.rotation.set(0.04 - lookY * 0.2 - wide * 0.07, lookX * 0.25, Math.sin(turn * 2) * 0.03 + Math.sin(turn * 9) * 0.05 * happy);

  for (const e of eyes) {
    e.g.position.set(e.home.x + lookX * 0.08, e.home.y + lookY * 0.08, e.home.z);
    const shut = happy > 0.5;
    e.arch.visible = shut;
    e.open.visible = !shut;
    e.open.scale.set(1 + wide * 0.15, Math.max(0.05, (1 + wide * 0.25) * (1 - blink * 0.92) * (1 - 1.4 * Math.min(happy, 0.5))), 1);
    e.brow.position.y = 0.44 + wide * 0.1 + happy * 0.04;
  }
  mouth.visible = wide > 0.3 && wide >= happy;
  grin.visible = !mouth.visible && happy > 0.3;
  smile.visible = !mouth.visible && !grin.visible;
  mouth.scale.set(0.15, 0.19 * wide, 0.05);
  grin.scale.set(0.85 + happy * 0.15, happy, 1);

  for (const a of arms) {
    HAND.copy(a.rest);
    HAND.y -= baker.position.y;
    HAND.lerp(a.cheer, smooth(cheer));
    if (a.side > 0) {
      HAND.lerp(DIR.set(2.55, 4.1, 1.6), smooth(wave));
      HAND.x += Math.sin(t * 13) * 0.28 * wave;
    } else {
      HAND.y += wave * 0.5;
    }
    a.hand.position.copy(HAND);
    a.sleeve.position.copy(HAND).add(a.shoulder).multiplyScalar(0.5);
    a.sleeve.quaternion.setFromUnitVectors(UP, DIR.subVectors(a.shoulder, HAND).normalize());
    a.sleeve.scale.set(1, a.shoulder.distanceTo(HAND), 1);
  }
}

/* -------------------------------------------------------------- the lens --- */

/**
 * Depth of field, with the pop's flat cards left out of the depth it is
 * measured from: a card is mostly empty, and the sky showing through it would
 * come out as a sharp square.
 */
class Lens extends BokehPass {
  render(...args) {
    fx.visible = false;
    super.render(...args);
    fx.visible = true;
  }
}
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new Lens(scene, camera, { focus: CAM.distanceTo(LOOK), aperture: 0.0006, maxblur: 0.012 }));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.14, 0.5, 1.15));
composer.addPass(new OutputPass());

/* ---------------------------------------------------------------- render --- */

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(0, 0, 0), S = V(1, 1, 1);

function render(t) {
  t = ((t % LOOP) + LOOP) % LOOP;
  const turn = (t / LOOP) * TAU;

  // The camera: locked off, with a breath of drift that closes on itself.
  camera.position.copy(CAM).add(V(Math.sin(turn) * 0.14, Math.sin(turn * 2 + 0.6) * 0.07, 0));
  camera.lookAt(LOOK);

  // Clouds breathe.
  puffs.forEach((p, i) => {
    const s = p.r * (1 + Math.sin(turn * 2 + p.ph) * 0.018);
    cloud.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), Q.identity(), S.setScalar(s)));
  });
  cloud.instanceMatrix.needsUpdate = true;

  for (const m of motes) {
    const f = (((t / LOOP) * m.n + m.ph) % 1 + 1) % 1;
    m.mesh.position.set(m.x + Math.sin(turn * m.k + m.a) * 0.7, -2.5 + f * 15, m.z);
    m.mesh.scale.setScalar(m.r * Math.sqrt(Math.sin(Math.PI * f)));
    m.mat.uniforms.uTime.value = turn * m.k + m.a;
  }

  // The big bubble, and the lift.
  const gone = t >= BIG.lift[1];
  const grown = eBack(prog(t, BIG.grow[0], BIG.grow[1]));
  const lp = prog(t, BIG.lift[0], BIG.lift[1]);
  const wob = spring(t - BIG.grow[1], 0.05, 2.2, 2.5);
  const stretch = 1 + 0.08 * Math.sin(lp * Math.PI);
  big.visible = t >= BIG.grow[0] && !gone;
  if (big.visible) {
    const sx = BIG.rx * grown * (1 + wob * 0.6) / Math.sqrt(stretch), sy = BIG.ry * grown * (1 - wob) * stretch;
    big.scale.set(Math.max(sx, 0.001), Math.max(sy, 0.001), Math.max(sx, 0.001));
    big.position.set(0, sy * 0.97 - 0.04, 0);
    big.material.uniforms.uTime.value = t - BIG.grow[0];
    big.material.uniforms.uWobble.value = 0.5 + 1.4 * Math.exp(-2.5 * Math.max(0, t - BIG.grow[1])) + lp * 0.8;
  }
  carry.position.set(Math.sin(lp * 3.2) * 0.4 * lp, 14.5 * Math.pow(lp, 2.3), 0);
  tower.rotation.z = lean(t) + Math.sin(lp * 4.0) * 0.03 * lp;

  // The donuts: compressed by what is above, riding on what is below.
  let floor = 0;
  donuts.forEach((d, j) => {
    const tau = t - POP(j);
    const q = squash(j, t);
    const sy = 1 - q, sxz = 1 + q * 0.55;
    const rest = floor + RY * sy;
    floor += HS * sy;
    d.group.visible = tau >= 0 && !gone;
    if (!d.group.visible) return;
    const fp = prog(tau, 0, FALL);
    const size = Math.max(0.05, 0.2 + 0.8 * eBack(prog(tau, 0, 0.17)));
    d.group.position.set(0, rest + (d.spawnY - (RY + j * HS)) * (1 - fp * fp), 0);
    d.group.scale.set(size * sxz, size * sy, size * sxz);
    d.group.rotation.set((1 - fp) * 0.22, 0, (1 - fp) * -0.16);
    d.bits.forEach((b, k) => {
      const ft = t - b.start;
      if (ft < 0) return d.mesh.setMatrixAt(k, M.makeScale(0, 0, 0));
      const p = clamp(ft / b.fall);
      P.copy(b.at);
      P.y += 6.2 * (1 - p * p);
      P.x += b.drift * (1 - p);
      Q.setFromAxisAngle(b.axis, (1 - p) * b.turns).premultiply(b.rest);
      d.mesh.setMatrixAt(k, M.compose(P, Q, S.setScalar(Math.min(1, ft / 0.06))));
    });
    d.mesh.instanceMatrix.needsUpdate = true;
  });

  // The cherry, nestled in the top donut's hole.
  {
    const tau = t - CHERRY.pop;
    cherry.visible = tau >= 0 && !gone;
    if (cherry.visible) {
      const fp = prog(tau, 0, CHERRY.fall);
      const q = spring(tau - CHERRY.fall, 0.14, 5, 6);
      const rest = floor - HS * (1 - squash(N - 1, t)) + RY * (1 - squash(N - 1, t)) + 0.3;
      const from = popCentre(bubbles[N]);
      const size = Math.max(0.05, 0.2 + 0.8 * eBack(prog(tau, 0, 0.15)));
      cherry.position.set(0, rest + (from - (RY + (N - 1) * HS + 0.3)) * (1 - fp * fp), 0);
      cherry.scale.set(size * (1 + q * 0.5), size * (1 - q), size * (1 + q * 0.5));
      cherry.rotation.z = -0.25 + spring(tau - CHERRY.fall, 0.25, 2.4, 3);
    }
  }

  // The bubbles: down, settle, swell, gone.
  for (const b of bubbles) {
    const tau = since(t, b.enter, b.pop);
    b.mesh.visible = tau !== null;
    if (tau === null) continue;
    const tt = b.enter + tau;
    const p = prog(tt, b.enter, b.touch);
    const tc = tt - b.touch;
    const sq = spring(tc, 0.2, 3.0, 4.2);
    const swell = 1 + 0.08 * Math.pow(prog(tt, b.pop - 0.14, b.pop), 2);
    const sy = (1 - sq) * swell, sx = (1 + sq * 0.6) * swell;
    b.mesh.position.set(Math.sin(tau * 2.2 + b.seed) * 0.5 * (1 - p), b.bottom + b.rb * 0.94 * sy + 9.5 * Math.pow(1 - p, 1.7), 0);
    b.mesh.scale.set(b.rb * sx, b.rb * sy, b.rb * sx);
    b.mat.uniforms.uTime.value = tau;
    b.mat.uniforms.uWobble.value = 0.5 + (tc > 0 ? 1.3 * Math.exp(-3 * tc) : 0);
  }

  // The pops.
  pops.forEach((pop, n) => {
    const tau = t - pop.b.pop;
    const live = tau >= 0 && tau < 0.7;
    const rp = clamp(tau / 0.32);
    pop.ring.visible = live && tau < 0.32;
    if (pop.ring.visible) {
      pop.ring.position.copy(pop.centre);
      pop.ring.quaternion.copy(camera.quaternion);
      pop.ring.scale.setScalar(pop.b.rb * (1 + 0.9 * eOut(rp)));
      pop.ring.material.opacity = Math.pow(1 - rp, 2) * 0.6;
    }
    pop.drops.forEach((d, k) => {
      const dp = clamp(tau / 0.62);
      if (!live || dp >= 1) return droplets.setMatrixAt(n * DROPS + k, M.makeScale(0, 0, 0));
      P.copy(d.dir).multiplyScalar(pop.b.rb + d.speed * tau * (1 - 0.55 * dp)).add(pop.centre);
      P.y -= 7 * tau * tau;
      droplets.setMatrixAt(n * DROPS + k, M.compose(P, Q.identity(), S.setScalar(d.size * (1 - dp * dp))));
    });
    for (const s of pop.stars) {
      const sp = clamp((tau - s.late) / 0.5);
      s.m.visible = live && sp > 0 && sp < 1;
      if (!s.m.visible) continue;
      s.m.position.copy(s.dir).multiplyScalar(pop.b.rb * (1.1 + 1.1 * eOut(sp))).add(pop.centre);
      s.m.quaternion.copy(camera.quaternion);
      s.m.rotateZ(sp * 1.6);
      s.m.scale.setScalar(Math.max(0.001, s.size * Math.sin(Math.PI * sp)));
    }
  });
  droplets.instanceMatrix.needsUpdate = true;

  updateBaker(t, turn, lp, gone);
  composer.render();
}

window.render = render;
window.AD_EVENTS = events;
window.AD_READY = Promise.resolve(true);

const query = new URLSearchParams(location.search);
if (query.has('play')) {
  const t0 = performance.now();
  const tick = () => { render((performance.now() - t0) / 1000); requestAnimationFrame(tick); };
  tick();
} else {
  render(Number(query.get('t')) || 0);
}
