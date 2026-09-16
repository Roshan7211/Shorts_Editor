import * as THREE from 'three';
import { loadVRM, makeActor, loadMixamoClip } from '../render3d/vrm-actor.js';

/**
 * Rumour Run — the render3d cast driven in real time.
 *
 * The body is animated by the same Mixamo clips the offline renderer uses,
 * retargeted through `loadMixamoClip` and cross-faded by speed. An earlier
 * version of this file generated the gait from sines instead; it was legible
 * as motion but read as a puppet on strings, which is why the real clips are
 * worth the extra three seconds of load time.
 */

// ---------------------------------------------------------------- config

const ARENA = 20;             // half-width of the yard, metres
const WALK = 2.6;             // m/s — matched to the Walking.fbx stride
const SPRINT = 5.4;           // matched to Running.fbx
const ACCEL = 18;
const TURN_RATE = 9;          // rad/s
const ORB_COUNT = 7;
const ORB_RADIUS = 1.0;
const ROUND_SECONDS = 60;
const STEP = 1 / 60;

const SKY_TOP = 0x6fb7e8;
const SKY_LOW = 0xcfe6f5;

// ---------------------------------------------------------------- renderer

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.1, 260);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// ---------------------------------------------------------------- sky

/** Vertical gradient as a 2px-wide canvas. Cheaper than a shader, and the
 *  fog colour can be sampled straight off the bottom stop so the horizon
 *  doesn't show a seam where the ground meets the sky. */
function skyTexture() {
  const c = document.createElement('canvas');
  c.width = 2; c.height = 256;
  const g = c.getContext('2d').createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#' + SKY_TOP.toString(16).padStart(6, '0'));
  g.addColorStop(1, '#' + SKY_LOW.toString(16).padStart(6, '0'));
  const ctx = c.getContext('2d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 2, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.background = skyTexture();
scene.fog = new THREE.Fog(SKY_LOW, 45, 130);

// ---------------------------------------------------------------- lighting

scene.add(new THREE.HemisphereLight(0xbcd8ff, 0x6b6a55, 2.0));

const sun = new THREE.DirectionalLight(0xfff3dd, 2.2);
sun.position.set(14, 22, 10);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 70;
const s = ARENA + 6;
Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s });
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0012;
scene.add(sun);

// ---------------------------------------------------------------- the yard

/**
 * Painted playground surface, drawn once into a canvas rather than shipped as
 * an image: the backgrounds in assets/ are 576x1024 stills meant for a 9:16
 * video frame, so they cannot tile across a ground plane or survive being
 * stretched to a landscape viewport.
 */
function courtTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const x = c.getContext('2d');

  x.fillStyle = '#6d6f70';
  x.fillRect(0, 0, 1024, 1024);

  // Tarmac speckle. Flat grey asphalt reads as a missing texture.
  for (let i = 0; i < 9000; i++) {
    x.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`;
    x.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
  }

  x.strokeStyle = 'rgba(255,250,235,0.62)';
  x.lineWidth = 7;
  x.strokeRect(70, 70, 884, 884);            // court outline
  x.beginPath(); x.moveTo(512, 70); x.lineTo(512, 954); x.stroke();  // halfway
  x.beginPath(); x.arc(512, 512, 132, 0, Math.PI * 2); x.stroke();   // centre circle

  x.strokeStyle = 'rgba(255,214,102,0.5)';
  x.beginPath(); x.arc(70, 512, 190, -Math.PI / 2, Math.PI / 2); x.stroke();
  x.beginPath(); x.arc(954, 512, 190, Math.PI / 2, -Math.PI / 2); x.stroke();

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  return t;
}

const court = new THREE.Mesh(
  new THREE.PlaneGeometry(ARENA * 2, ARENA * 2),
  new THREE.MeshStandardMaterial({ map: courtTexture(), roughness: 0.95 }),
);
court.rotation.x = -Math.PI / 2;
court.receiveShadow = true;
scene.add(court);

// Grass apron, well past the fog so the world has no visible edge.
const grass = new THREE.Mesh(
  new THREE.PlaneGeometry(400, 400),
  new THREE.MeshStandardMaterial({ color: 0x6f8f4a, roughness: 1 }),
);
grass.rotation.x = -Math.PI / 2;
grass.position.y = -0.04;
scene.add(grass);

/** Perimeter fence, one InstancedMesh for every post — 4 draw calls for the
 *  whole boundary instead of 160. */
function buildFence() {
  const postGeo = new THREE.BoxGeometry(0.1, 2.3, 0.1);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.7, metalness: 0.3 });
  const perSide = 40;
  const posts = new THREE.InstancedMesh(postGeo, postMat, perSide * 4);
  posts.castShadow = true;
  const m = new THREE.Matrix4();
  let i = 0;
  for (let k = 0; k < perSide; k++) {
    const t = -ARENA + (k / (perSide - 1)) * ARENA * 2;
    for (const [px, pz] of [[t, -ARENA], [t, ARENA], [-ARENA, t], [ARENA, t]]) {
      posts.setMatrixAt(i++, m.makeTranslation(px, 1.15, pz));
    }
  }
  posts.instanceMatrix.needsUpdate = true;
  scene.add(posts);

  // Two horizontal rails per side, as thin boxes.
  const railMat = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, roughness: 0.7, metalness: 0.3 });
  for (const y of [0.75, 2.15]) {
    for (const [rx, rz, rot] of [[0, -ARENA, 0], [0, ARENA, 0], [-ARENA, 0, Math.PI / 2], [ARENA, 0, Math.PI / 2]]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(ARENA * 2, 0.07, 0.07), railMat);
      rail.position.set(rx, y, rz);
      rail.rotation.y = rot;
      scene.add(rail);
    }
  }
}
buildFence();

/** Trees outside the fence: instanced trunk + instanced canopy, 2 draw calls. */
function buildTrees() {
  const n = 34;
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.17, 0.24, 2.6, 5),
    new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 1 }), n,
  );
  const canopy = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1.75, 0),
    new THREE.MeshStandardMaterial({ color: 0x4e7c3a, roughness: 1, flatShading: true }), n,
  );
  canopy.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.12;
    const r = ARENA + 4 + Math.random() * 16;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * r;
    const h = 0.85 + Math.random() * 0.5;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6.28);
    trunk.setMatrixAt(i, m.compose(new THREE.Vector3(x, 1.3 * h, z), q, sc.set(1, h, 1)));
    canopy.setMatrixAt(i, m.compose(new THREE.Vector3(x, 3.2 * h, z), q, sc.setScalar(h)));
  }
  trunk.instanceMatrix.needsUpdate = true;
  canopy.instanceMatrix.needsUpdate = true;
  scene.add(trunk, canopy);
}
buildTrees();

/** A couple of benches, purely so the yard has something at human scale in it. */
function buildBenches() {
  const wood = new THREE.MeshStandardMaterial({ color: 0xb07a45, roughness: 0.9 });
  const legMat = new THREE.MeshStandardMaterial({ color: 0x4a4a52, roughness: 0.6, metalness: 0.4 });
  for (const [bx, bz, ry] of [[-ARENA + 2.5, -6, Math.PI / 2], [ARENA - 2.5, 7, -Math.PI / 2], [4, -ARENA + 2.2, 0]]) {
    const g = new THREE.Group();
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.62), wood);
    seat.position.y = 0.46; seat.castShadow = true; seat.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.42, 0.09), wood);
    back.position.set(0, 0.82, -0.26); back.castShadow = true;
    g.add(seat, back);
    for (const lx of [-1.0, 1.0]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.46, 0.55), legMat);
      leg.position.set(lx, 0.23, 0);
      g.add(leg);
    }
    g.position.set(bx, 0, bz);
    g.rotation.y = ry;
    scene.add(g);
  }
}
buildBenches();

// ---------------------------------------------------------------- orbs

const orbGeo = new THREE.IcosahedronGeometry(0.32, 1);
const orbMat = new THREE.MeshStandardMaterial({
  color: 0xffd166, emissive: 0xff8f1c, emissiveIntensity: 1.6, roughness: 0.3,
});

// Flat ring painted on the tarmac under each orb. Without it an orb 20m away
// is a single bright pixel against a bright sky and effectively invisible —
// the marker is what makes the yard readable at a glance.
const ringGeo = new THREE.RingGeometry(0.75, 1.0, 20);
const ringMat = new THREE.MeshBasicMaterial({
  color: 0xffc14d, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false,
});

const orbs = [];
for (let i = 0; i < ORB_COUNT; i++) {
  const mesh = new THREE.Mesh(orbGeo, orbMat);
  mesh.castShadow = true;
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  scene.add(mesh, ring);
  orbs.push({ mesh, ring, phase: Math.random() * Math.PI * 2 });
}

function placeOrb(orb, awayFrom) {
  for (let tries = 0; tries < 24; tries++) {
    const x = (Math.random() * 2 - 1) * (ARENA - 2.5);
    const z = (Math.random() * 2 - 1) * (ARENA - 2.5);
    if (!awayFrom || Math.hypot(x - awayFrom.x, z - awayFrom.z) > 6) {
      orb.mesh.position.set(x, 0.9, z);
      orb.ring.position.set(x, 0.03, z);   // just off the tarmac, or it z-fights
      return;
    }
  }
}
orbs.forEach((o) => placeOrb(o));

// ---------------------------------------------------------------- input

const held = new Set();
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') restart();
  const k = KEYS[e.code];
  if (k) { held.add(k); e.preventDefault(); }
});
addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) held.delete(k); });
addEventListener('blur', () => held.clear());

// ---------------------------------------------------------------- state

const player = {
  pos: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  yaw: 0,
  joy: 0,
};

let score = 0;
let timeLeft = ROUND_SECONDS;
let running = false;

const el = {
  score: document.getElementById('score'),
  timer: document.getElementById('timer'),
  banner: document.getElementById('banner'),
};

// ---------------------------------------------------------------- avatar

el.banner.innerHTML = '<h1>Loading Rosh…</h1><p>avatar</p>';
const vrm = await loadVRM('../assets/avatars/Rosh.vrm');
const actor = makeActor(vrm, { id: 'player', seed: 3 });
actor.root.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
scene.add(actor.root);

el.banner.innerHTML = '<h1>Loading Rosh…</h1><p>retargeting motion clips</p>';

/**
 * Three clips, all playing at once with weights that sum to 1. Cross-fading by
 * weight rather than by `fadeIn/fadeOut` keeps the blend continuous — the
 * player can be at any speed between a standstill and a sprint, so there is no
 * discrete moment at which a transition could be triggered.
 */
const CLIPS = {
  idle: '../assets/motions/Idle.fbx',
  walk: '../assets/motions/Walking.fbx',
  run: '../assets/motions/Running.fbx',
};

const mixer = actor.mixer;
const anim = {};
for (const [name, url] of Object.entries(CLIPS)) {
  const { clip } = await loadMixamoClip(url, vrm);
  const action = mixer.clipAction(clip);
  action.setLoop(THREE.LoopRepeat, Infinity);
  action.enabled = true;
  action.setEffectiveWeight(name === 'idle' ? 1 : 0);
  action.play();
  anim[name] = action;
}

restart();

// ---------------------------------------------------------------- simulation

function restart() {
  score = 0;
  timeLeft = ROUND_SECONDS;
  player.pos.set(0, 0, 0);
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.joy = 0;
  orbs.forEach((o) => placeOrb(o, player.pos));
  el.score.textContent = '0';
  el.banner.classList.add('hidden');
  running = true;
}

function simulate(dt) {
  // The camera sits at -z looking toward +z, so screen-forward is world +z and
  // screen-right is world -x. Both axes are negated relative to the raw key
  // pairs for that reason — get this wrong and W walks the character straight
  // at the camera, which is exactly how the first version shipped.
  const ix = (held.has('left') ? 1 : 0) - (held.has('right') ? 1 : 0);
  const iz = (held.has('up') ? 1 : 0) - (held.has('down') ? 1 : 0);

  const wish = new THREE.Vector3(ix, 0, iz);
  if (wish.lengthSq() > 0) wish.normalize();

  const top = held.has('sprint') ? SPRINT : WALK;
  const target = wish.multiplyScalar(top);

  const dv = target.clone().sub(player.vel);
  const maxDv = ACCEL * dt;
  if (dv.lengthSq() > maxDv * maxDv) dv.setLength(maxDv);
  player.vel.add(dv);

  player.pos.addScaledVector(player.vel, dt);

  const lim = ARENA - 1;
  if (Math.abs(player.pos.x) > lim) { player.pos.x = Math.sign(player.pos.x) * lim; player.vel.x = 0; }
  if (Math.abs(player.pos.z) > lim) { player.pos.z = Math.sign(player.pos.z) * lim; player.vel.z = 0; }

  const speed = player.vel.length();

  if (speed > 0.12) {
    // rotateVRM0 leaves the avatar facing +Z, so atan2(x, z) is the yaw that
    // points its front down the heading.
    const want = Math.atan2(player.vel.x, player.vel.z);
    let delta = want - player.yaw;
    delta = Math.atan2(Math.sin(delta), Math.cos(delta));   // shortest way round
    player.yaw += THREE.MathUtils.clamp(delta, -TURN_RATE * dt, TURN_RATE * dt);
  }

  player.joy = Math.max(0, player.joy - dt * 0.7);

  for (const orb of orbs) {
    const d = Math.hypot(orb.mesh.position.x - player.pos.x, orb.mesh.position.z - player.pos.z);
    if (d < ORB_RADIUS) {
      score++;
      player.joy = 1;
      el.score.textContent = String(score);
      placeOrb(orb, player.pos);
    }
  }

  timeLeft -= dt;
  if (timeLeft <= 0) {
    timeLeft = 0;
    running = false;
    el.banner.innerHTML = `<h1>${score} rumours</h1><p>press R to run it back</p>`;
    el.banner.classList.remove('hidden');
  }
}

// ---------------------------------------------------------------- posing

function pose(dt) {
  const speed = player.vel.length();

  actor.root.position.copy(player.pos);
  actor.root.rotation.y = player.yaw;

  // Weights across idle → walk → run. Only ever two are non-zero.
  let wIdle, wWalk, wRun;
  if (speed <= WALK) {
    const t = THREE.MathUtils.clamp(speed / WALK, 0, 1);
    wIdle = 1 - t; wWalk = t; wRun = 0;
  } else {
    const t = THREE.MathUtils.clamp((speed - WALK) / (SPRINT - WALK), 0, 1);
    wIdle = 0; wWalk = 1 - t; wRun = t;
  }
  anim.idle.setEffectiveWeight(wIdle);
  anim.walk.setEffectiveWeight(wWalk);
  anim.run.setEffectiveWeight(wRun);

  // Retime the locomotion clips to the actual ground speed, or the feet skate.
  // Clamped low: at a crawl an unclamped ratio slows the clip to a standstill
  // and the blend with idle does the work instead.
  anim.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / WALK, 0.55, 1.6));
  anim.run.setEffectiveTimeScale(THREE.MathUtils.clamp(speed / SPRINT, 0.6, 1.5));

  // Mixer first: it writes the normalised humanoid pose that vrm.update() then
  // pushes onto the real skeleton. Anything additive has to land between them.
  mixer.update(dt);

  if (player.joy > 0.05 && actor.head) actor.head.rotation.z += 0.12 * player.joy;

  actor.clearExpressions();
  if (player.joy > 0.05) actor.setExpression('happy', Math.min(1, player.joy));

  vrm.update(dt);
}

// ---------------------------------------------------------------- camera

// Higher and further back than a cinematic third-person shot would be. The
// avatar is smaller for it, but at 3.6m you cannot see far enough ahead to
// plan a route between orbs, which is the whole game.
const camOffset = new THREE.Vector3(0, 5.6, -7.4);
const camTarget = new THREE.Vector3();

function trackCamera(dt) {
  const want = player.pos.clone().add(camOffset);
  // Frame-rate independent damping; a plain lerp(0.1) is tied to frame rate.
  const k = 1 - Math.exp(-5 * dt);
  camera.position.lerp(want, k);
  camTarget.lerp(player.pos.clone().setY(1.15), k);
  camera.lookAt(camTarget);
}

// ---------------------------------------------------------------- loop

let last = performance.now();
let acc = 0;

function frame(now) {
  requestAnimationFrame(frame);

  // Clamped, or an alt-tab of a minute tries to simulate 3600 steps at once.
  const dt = Math.min((now - last) / 1000, 0.25);
  last = now;

  if (running) {
    acc += dt;
    while (acc >= STEP) { simulate(STEP); acc -= STEP; }
  }

  const t = now / 1000;
  for (const orb of orbs) {
    orb.mesh.position.y = 0.9 + Math.sin(t * 2 + orb.phase) * 0.18;
    orb.mesh.rotation.y = t * 1.4 + orb.phase;
  }

  pose(dt);
  trackCamera(dt);

  el.timer.textContent = String(Math.ceil(timeLeft));
  el.timer.classList.toggle('low', timeLeft <= 10);

  renderer.render(scene, camera);
}

requestAnimationFrame(frame);

// Deliberate debug handle — tune the feel from the console without a reload.
globalThis.__game = { player, orbs, scene, actor, camera, anim, get score() { return score; } };
