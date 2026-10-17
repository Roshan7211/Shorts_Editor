/*
 * Every bounce = +1 ball. One ball drops into a ring of beads. Each time a
 * ball strikes the ring, the bead it struck lights, a note sounds, and a new
 * ball splits off: 1, 2, 4, 8... until the ring is packed with a rainbow of
 * them, oldest at the bottom. Then the ring opens underneath, everything
 * pours out, it closes, and one ball drops in again: the Short loops.
 *
 * The whole thing is simulated once when the page loads (a small 2D solver of
 * its own: gravity, the ring, ball against ball) and stored, so render(t) only
 * looks positions up. The notes climb a pentatonic scale as the count doubles.
 */
import * as THREE from 'three';
import { TAU, createStage, finish, words } from './stage.js';
import { V, canvasTexture, clamp, col, glowTexture, prog, rng, smooth } from './common3d.js';

const DURATION = 15;
const RING = 3.7, BALL = 0.17, CAP = 440;
// Light gravity while the ring fills, so the doubling can be followed; ordinary gravity for the pour.
const GRAVITY = 6.6, POUR_GRAVITY = 9, WALL_BOUNCE = 0.97, KICK = 3.95, BALL_BOUNCE = 0.9;
/** A ball must strike the ring at least this fast to split: one resting against it does not. */
const SPLIT_SPEED = 0.95;
/** When the ring opens underneath, and when the next loop's first ball appears. */
const DRAIN = 9.6, REBORN = 14.4;
/**
 * The most balls there may be at t: doubling about once a second. While there are few, the balls
 * bounce less often than this allows, so every bounce splits; once there are dozens they would
 * outrun it, and it is what paces the fill to end at the same moment every time.
 */
const roomFor = (t) => Math.min(CAP, Math.floor(2 ** ((t + 0.9) / 0.95)));
// The first ball starts close to the ring and moving, so the first split comes within a second.
const START = { x: -1.5, y: -0.4, vx: -3.4, vy: -2.5 };
const HZ = 60, SUB = 4;

/* ------------------------------------------------------------ the physics --- */

/** Half the angle of the opening under the ring at time t: nothing, then a gate, then most of the bottom. */
const gapAt = (t) => (t < DRAIN ? 0 : 0.55 * smooth(prog(t, DRAIN, DRAIN + 0.5)) + 1.25 * smooth(prog(t, DRAIN + 1.2, DRAIN + 3.2)));
/** How big a ball born at `born` is at t: it swells out of the one it split from. */
const sizeAt = (t, born) => BALL * (0.35 + 0.65 * clamp((t - born) / 0.22));

const FRAMES = DURATION * HZ;
const track = new Float32Array(FRAMES * CAP * 2);
const born = new Float32Array(CAP).fill(Infinity);
const gone = new Float32Array(CAP).fill(Infinity);
const countAt = new Uint16Array(FRAMES);
const hits = [], knocks = [];
{
  const rand = rng(77123);
  const x = new Float32Array(CAP), y = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP);
  let n = 1;
  x[0] = START.x; y[0] = START.y; vx[0] = START.vx; vy[0] = START.vy; born[0] = -1;
  const CELL = BALL * 2.1, SPAN = 40, OFF = SPAN / 2;
  const head = new Int32Array(SPAN * SPAN), next = new Int32Array(CAP);
  const dt = 1 / (HZ * SUB);
  for (let f = 0; f < FRAMES; f++) {
    let inside = 0;
    for (let i = 0; i < n; i++) {
      track[(f * CAP + i) * 2] = x[i];
      track[(f * CAP + i) * 2 + 1] = y[i];
      if (gone[i] === Infinity) inside++;
    }
    countAt[f] = inside;
    for (let s = 0; s < SUB; s++) {
      const t = f / HZ + s * dt, gap = gapAt(t), draining = t >= DRAIN;
      const g = GRAVITY + (POUR_GRAVITY - GRAVITY) * prog(t, DRAIN, DRAIN + 0.5);
      head.fill(-1);
      for (let i = 0; i < n; i++) {
        if (gone[i] < t) continue;
        vy[i] -= g * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        const d = Math.hypot(x[i], y[i]), rad = sizeAt(t, born[i]);
        if (y[i] < -RING - 7) { gone[i] = t; continue; }
        // The ring, unless the ball is over the opening or already through it.
        const overGap = gap > 0 && Math.abs(Math.atan2(x[i], -y[i])) < gap;
        if (d > RING - rad && d < RING + 0.5 && !overGap) {
          const nx = x[i] / d, ny = y[i] / d, vn = vx[i] * nx + vy[i] * ny;
          x[i] = nx * (RING - rad);
          y[i] = ny * (RING - rad);
          if (vn > 0) {
            // Once the ring is full it stops throwing them back, and the pile settles.
            const lively = vn > SPLIT_SPEED && !draining && n < CAP;
            const out = lively ? Math.max(vn * WALL_BOUNCE, KICK) : vn * 0.3;
            vx[i] -= (vn + out) * nx;
            vy[i] -= (vn + out) * ny;
            if (lively || (vn > 2.2 && !draining)) hits.push({ t, a: Math.atan2(y[i], x[i]), v: vn, count: n });
            if (lively) {
              if (n < roomFor(t)) {
                // The new ball leaves the same spot, turned a little aside.
                const turn = (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.4), c = Math.cos(turn), sn = Math.sin(turn);
                x[n] = x[i]; y[n] = y[i];
                vx[n] = (vx[i] * c - vy[i] * sn) * 0.92;
                vy[n] = (vx[i] * sn + vy[i] * c) * 0.92;
                born[n] = t;
                n++;
              }
            }
          }
        }
        const cx = Math.floor(x[i] / CELL) + OFF, cy = Math.floor(y[i] / CELL) + OFF;
        if (cx < 1 || cy < 1 || cx >= SPAN - 1 || cy >= SPAN - 1) { next[i] = -2; continue; }
        next[i] = head[cy * SPAN + cx];
        head[cy * SPAN + cx] = i;
      }
      // Ball against ball: pushed apart, and bounced if they were closing.
      for (let i = 0; i < n; i++) {
        if (gone[i] < t || next[i] === -2) continue;
        const cx = Math.floor(x[i] / CELL) + OFF, cy = Math.floor(y[i] / CELL) + OFF, ri = sizeAt(t, born[i]);
        for (let gy = cy - 1; gy <= cy + 1; gy++) {
          for (let gx = cx - 1; gx <= cx + 1; gx++) {
            for (let j = head[gy * SPAN + gx]; j >= 0; j = next[j]) {
              if (j <= i) continue;
              const dx = x[j] - x[i], dy = y[j] - y[i], reach = ri + sizeAt(t, born[j]);
              const d2 = dx * dx + dy * dy;
              if (d2 >= reach * reach || d2 === 0) continue;
              const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (reach - d) / 2;
              x[i] -= nx * push; y[i] -= ny * push; x[j] += nx * push; y[j] += ny * push;
              const closing = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
              if (closing > 0) {
                const k = closing * (1 + BALL_BOUNCE) / 2;
                vx[i] -= k * nx; vy[i] -= k * ny; vx[j] += k * nx; vy[j] += k * ny;
                if (closing > 2.4) knocks.push({ t, v: closing, x: x[i] });
              }
            }
          }
        }
      }
    }
  }
}
const total = born.filter((b) => b < Infinity).length;
/** The moment the last ball is born: the ring is full. */
const full = born[CAP - 1] < Infinity ? born[CAP - 1] : null;

/* ------------------------------------------------------------ the picture --- */

const { scene, camera, composer } = createStage({
  fov: 20,
  tint: '#d9e4ff',
  backdrop: ['#0b0f2e', '#171247', '#2b1552'],
  envIntensity: 0.5,
  hemi: ['#ffffff', '#6b63c8', 0.8],
  key: { color: '#ffffff', intensity: 2.0, position: [-6, 10, 16] },
  bloom: [0.28, 0.6, 1.1],
});
const CENTRE = V(0, -1.0, 0);
const CAM = V(0, -1.0, 47.5);

/* Behind the ring: a soft pool of light, and a sprinkle of far stars. */
{
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#5a4cff', transparent: true, opacity: 0.38, depthWrite: false }));
  pool.position.set(0, CENTRE.y, -3);
  scene.add(pool);
  const rand = rng(99);
  const stars = new THREE.Mesh(new THREE.PlaneGeometry(30, 52), new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: canvasTexture(512, 1024, (g, w, h) => {
      for (let i = 0; i < 260; i++) {
        g.fillStyle = `rgba(255,255,255,${0.15 + rand() * 0.45})`;
        g.beginPath(); g.arc(rand() * w, rand() * h, 0.5 + rand() * 1.4, 0, TAU); g.fill();
      }
    }),
  }));
  stars.position.z = -6;
  scene.add(stars);
}

/* The ring: beads on a circle. Struck, a bead flares; at the end the lowest ones draw back to let everything out. */
const BEADS = 108;
const beadGeo = new THREE.SphereGeometry(1, 24, 16);
const beads = new THREE.InstancedMesh(beadGeo, new THREE.MeshPhysicalMaterial({ roughness: 0.2, clearcoat: 1, emissive: '#ffffff', emissiveIntensity: 0 }), BEADS);
// A bead's own colour carries its flare: the material multiplies it.
beads.material.emissive = col('#000000');
scene.add(beads);
const flares = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), BEADS);
scene.add(flares);
const beadAngle = (k) => (k / BEADS) * TAU;

/* The balls: glossy, and coloured by generation: each doubling is a step round the rainbow, pink first, violet last. */
const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhysicalMaterial({ roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 }), CAP);
balls.frustumCulled = false;
// Half by generation, half by birth order: the first few differ at a glance, and the last, biggest generation is not one colour.
const hueOf = (i) => col('#000').setHSL(((0.94 - (0.5 * Math.log2(i + 1) / Math.log2(CAP) + 0.5 * i / CAP) * 0.86) + 1) % 1, 0.95, 0.54);
for (let i = 0; i < CAP; i++) balls.setColorAt(i, hueOf(i));
scene.add(balls);
/* While there are only a few, each ball draws a tail behind it. */
const TAILED = 16, TAIL = 14;
const tails = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4, depthWrite: false }), TAILED * TAIL);
tails.frustumCulled = false;
for (let i = 0; i < TAILED; i++) for (let k = 0; k < TAIL; k++) tails.setColorAt(i * TAIL + k, hueOf(i));
scene.add(tails);
/* The next loop's first ball, swelling into place as this one ends. */
const reborn = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshPhysicalMaterial({ color: hueOf(0), roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 }));
scene.add(reborn);

const title = words('EVERY BOUNCE = +1 BALL', 226, 54, { letterSpacing: '.04em' });
const counter = words('1', 296, 132);
const label = words('BALLS', 440, 30, { letterSpacing: '.3em', opacity: 0.75 });

/* -------------------------------------------------------------- the sound --- */

const PENTATONIC = [0, 2, 4, 7, 9];
// The note climbs a step of the scale each time the count grows by about a fifth: three octaves from one ball to all of them.
const noteFor = (count) => { const m = Math.min(15, Math.floor(Math.log2(count + 1) * 1.8)); return 261.63 * 2 ** ((12 * Math.floor(m / 5) + PENTATONIC[m % 5]) / 12); };
const sounds = [];
{
  let last = -1;
  for (const h of hits) {
    // Once there are hundreds, only some bounces are heard: all of them would be a roar.
    if (h.t - last < 0.045) continue;
    last = h.t;
    sounds.push({ t: h.t, kind: 'mallet', pitch: noteFor(h.count), gain: clamp(h.v / 12, 0.2, 0.55), pan: Math.cos(h.a) * 0.8 });
  }
  last = -1;
  for (const k of knocks) {
    if (k.t - last < 0.03) continue;
    last = k.t;
    sounds.push({ t: k.t, kind: 'glass', pitch: 0.8, gain: clamp(k.v / 60, 0.03, 0.1), pan: k.x / RING });
  }
  if (full !== null) sounds.push({ t: full, kind: 'chime', pitch: 1046.5, gain: 0.42 }, { t: full + 0.09, kind: 'chime', pitch: 1568, gain: 0.3 });
  sounds.push({ t: DRAIN, kind: 'whoosh', dur: 1.2, gain: 0.3 });
  sounds.push({ t: DRAIN + 0.2, kind: 'roll', dur: 3.4, gain: 0.22 });
  sounds.push({ t: REBORN + 0.1, kind: 'pop', pitch: 1.2, gain: 0.35 });
}

/* ---------------------------------------------------------------- render --- */

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(0, 0, 0), S = V(1, 1, 1), C = new THREE.Color();
const flare = new Float32Array(BEADS);
const beadBase = col('#cfd6ff');
let cursor = 0;

function render(t) {
  t = ((t % DURATION) + DURATION) % DURATION;
  const f = Math.min(FRAMES - 1, Math.round(t * HZ));
  const turn = (t / DURATION) * TAU;
  camera.position.copy(CAM).add(V(Math.sin(turn) * 1.6, Math.sin(turn * 2) * 0.6, 0));
  camera.lookAt(CENTRE);

  // Balls.
  let n = 0;
  for (let i = 0; i < CAP; i++) {
    if (born[i] > t) { balls.setMatrixAt(i, M.makeScale(0, 0, 0)); continue; }
    n++;
    P.set(track[(f * CAP + i) * 2] + CENTRE.x, track[(f * CAP + i) * 2 + 1] + CENTRE.y, 0);
    // Anything still about when the next loop's ball appears shrinks away.
    const size = sizeAt(t, born[i]) * (1 - smooth(prog(t, REBORN - 0.5, REBORN - 0.1)));
    balls.setMatrixAt(i, M.compose(P, Q.identity(), S.setScalar(gone[i] < t ? 0 : size)));
  }
  balls.instanceMatrix.needsUpdate = true;

  // Tails, fading out as the ring fills.
  const tailed = clamp(1 - (n - 14) / 26) * (t < DRAIN ? 1 : 0);
  for (let i = 0; i < TAILED; i++) {
    for (let k = 0; k < TAIL; k++) {
      const g = f - (k + 1);
      if (tailed <= 0 || born[i] > g / HZ || g < 0) { tails.setMatrixAt(i * TAIL + k, M.makeScale(0, 0, 0)); continue; }
      P.set(track[(g * CAP + i) * 2] + CENTRE.x, track[(g * CAP + i) * 2 + 1] + CENTRE.y, -0.05);
      tails.setMatrixAt(i * TAIL + k, M.compose(P, Q.identity(), S.setScalar(BALL * tailed * (1 - (k + 1) / (TAIL + 1)) * 0.9)));
    }
  }
  tails.instanceMatrix.needsUpdate = true;

  // The ring: each bead flares with the strikes near it in the last third of a second.
  flare.fill(0);
  while (cursor > 0 && hits[cursor - 1].t > t - 0.34) cursor--;
  while (cursor < hits.length && hits[cursor].t <= t - 0.34) cursor++;
  for (let h = cursor; h < hits.length && hits[h].t <= t; h++) {
    const at = (((hits[h].a / TAU) % 1) + 1) % 1 * BEADS, glow = Math.exp(-(t - hits[h].t) * 9);
    for (let k = -3; k <= 3; k++) {
      const b = (((Math.round(at) + k) % BEADS) + BEADS) % BEADS;
      flare[b] = Math.min(1.6, flare[b] + glow * Math.exp(-(k * k) / 2.2));
    }
  }
  // Full: the whole ring rings once.
  const filled = full !== null && t >= full ? Math.exp(-(t - full) * 2.6) : 0;
  for (let k = 0; k < BEADS; k++) flare[k] = Math.min(1.6, flare[k] + filled * 0.55);
  const gap = gapAt(t), closing = smooth(prog(t, REBORN - 0.5, REBORN + 0.3));
  for (let k = 0; k < BEADS; k++) {
    const a = beadAngle(k);
    // Beads over the opening draw back; they return before the loop starts again.
    const fromBottom = Math.abs(Math.atan2(Math.cos(a), -Math.sin(a)));
    const open = clamp((gap - fromBottom) / 0.12) * (1 - closing);
    const rad = RING + 0.15 + open * 0.9;
    P.set(Math.cos(a) * rad + CENTRE.x, Math.sin(a) * rad + CENTRE.y, 0);
    beads.setMatrixAt(k, M.compose(P, Q.identity(), S.setScalar(0.105 * (1 - open) * (1 + flare[k] * 0.3))));
    beads.setColorAt(k, C.copy(beadBase).multiplyScalar(1 + Math.min(1, flare[k]) * 1.1));
    flares.setMatrixAt(k, M.compose(P.setZ(0.2), Q.identity(), S.setScalar(flare[k] > 0.02 ? 0.95 * Math.min(1, flare[k]) * (1 - open) : 0)));
    flares.setColorAt(k, C.set('#9fb4ff').multiplyScalar(Math.min(1, flare[k]) * 0.4));
  }
  beads.instanceMatrix.needsUpdate = true;
  beads.instanceColor.needsUpdate = true;
  flares.instanceMatrix.needsUpdate = true;
  flares.instanceColor.needsUpdate = true;

  // The first ball of the next loop.
  const again = smooth(prog(t, REBORN, REBORN + 0.3));
  reborn.visible = again > 0;
  reborn.position.set(START.x + CENTRE.x, START.y + CENTRE.y, 0);
  reborn.scale.setScalar(Math.max(0.001, BALL * again * (1 + Math.sin(again * Math.PI) * 0.5)));

  // The count: how many are in the ring, and a jump in the number each time it grows.
  const shown = t >= REBORN ? 1 : countAt[f];
  counter.textContent = String(shown);
  let lastBirth = -9;
  for (let i = 0; i < CAP; i++) if (born[i] <= t && born[i] > lastBirth) lastBirth = born[i];
  const jump = t < DRAIN ? Math.exp(-(t - lastBirth) * 9) : 0;
  counter.style.transform = `scale(${1 + jump * 0.16 + filled * 0.22})`;
  counter.style.color = full !== null && t >= full && t < DRAIN ? '#ffe27a' : '#ffffff';
  title.style.opacity = String(0.92);
  label.style.opacity = '0.75';

  composer.render();
}

/** When the count first reached each power of two: how the Short is paced. */
const pace = {};
for (let p = 1; p <= CAP; p *= 2) pace[p] = hits.find((h) => h.count >= p)?.t.toFixed(2) ?? null;
finish({
  duration: DURATION,
  render,
  sounds,
  info: { total, full, pace, hits: hits.length, knocks: knocks.length, leftAtReborn: countAt[Math.round((REBORN - 0.5) * HZ)], insideAtDrain: countAt[Math.round(DRAIN * HZ)] },
});
