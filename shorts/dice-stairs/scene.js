/*
 * Dice stairs. Dice tumble down four flights of glossy steps fixed to a
 * wall, one every beat, and every step is a bar of a xylophone: it rings and
 * lights as a die strikes it, so the fall plays a run of notes, over and over.
 *
 * One die's fall is simulated (cannon-es) and every die on screen is that
 * same fall, started a beat later than the one ahead. That is what makes the
 * loop perfect: the picture repeats exactly every COLOURS beats, with no cut
 * to find. The fall is chosen from many tries: one that makes it all the way
 * down in good time and never lets a die catch the one in front.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, createStage, finish } from './stage.js';
import { V, canvasTexture, clamp, col, glowTexture } from './common3d.js';
import { BEAT, PER_FLIGHT, SIZE, bumpers, clearance, fall, played, steps } from './course.js';

const DURATION = 18;
/** A die leaves the top every BEAT seconds, in COLOURS colours: the picture repeats every BEAT * COLOURS. */
const COLOURS = ['#ff5d8f', '#ffb238', '#3ecf8e', '#4aa8ff', '#a070ff'];

/* The throw, chosen by tune.mjs from a few thousand: every step struck, and the dice never closer than this. */
const THROW = { vx: 0.7030237734331861, spin: [1.3265784898896604, 0.8046795755180901, -4.178304094671413], turn: [5.349402361931277, 1.3069365462759226, 5.949884666777734] };
const best = fall(THROW);
best.clear = clearance(best.path);
best.played = played(best.hits);
const SLOTS = Math.ceil(best.length / BEAT);
const CYCLE = SLOTS * BEAT;

/** The first time each step is struck in the fall: when it rings and lights. */
const struck = new Map();
for (const h of best.hits) if (h.step >= 0 && !struck.has(h.step) && h.v > 0.5) struck.set(h.step, h);

/* -------------------------------------------------------------- the picture --- */

const { scene, camera, composer } = createStage({
  fov: 30,
  tint: '#f1e6ff',
  envIntensity: 0.6,
  hemi: ['#ffffff', '#b9a6e8', 0.7],
  key: { color: '#fff5ea', intensity: 2.2, position: [-5, 10, 15] },
  shadow: 12,
  bloom: [0.3, 0.7, 0.95],
});
const CAM = V(6.2, 3.6, 29), LOOK = V(0, 0.4, 0);

/* The wall: deep indigo paint, so candy colours and the glow of a struck bar stand out, with a faint grid of dots so it has a scale. */
{
  const paint = canvasTexture(512, 1024, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, '#2b2a6b');
    v.addColorStop(0.5, '#3a2b74');
    v.addColorStop(1, '#5a2f78');
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,255,255,.16)';
    for (let y = 16; y < h; y += 32) for (let x = 16 + ((y / 32) % 2) * 16; x < w; x += 32) { g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); }
    // Darker towards the edges, so the eye stays on the stairs.
    const edge = g.createRadialGradient(w / 2, h / 2, h * 0.18, w / 2, h / 2, h * 0.62);
    edge.addColorStop(0, 'rgba(10,6,30,0)');
    edge.addColorStop(1, 'rgba(10,6,30,.6)');
    g.fillStyle = edge;
    g.fillRect(0, 0, w, h);
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(22, 44), new THREE.MeshStandardMaterial({ map: paint, roughness: 0.9 }));
  wall.position.set(0, 0, -0.78);
  wall.receiveShadow = true;
  scene.add(wall);
}

/* The steps: bars of a xylophone, pink at the top through to violet at the bottom, each on two brass pins. */
const brass = new THREE.MeshPhysicalMaterial({ color: '#e8b65a', metalness: 1, roughness: 0.28 });
const pinGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16);
const glowGeo = new THREE.PlaneGeometry(1, 1), glowMap = glowTexture();
const bars = steps.map((s) => {
  const hue = col('#000').setHSL(((0.93 - (s.n / (steps.length - 1)) * 0.72) + 1) % 1, 0.92, 0.6);
  const mat = new THREE.MeshPhysicalMaterial({ color: hue, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: hue, emissiveIntensity: 0 });
  const bar = new THREE.Mesh(new RoundedBoxGeometry(s.w, s.h, 1.5, 5, 0.11), mat);
  bar.position.set(s.x, s.y, 0);
  bar.rotation.z = s.tilt;
  bar.castShadow = true;
  bar.receiveShadow = true;
  scene.add(bar);
  for (const side of [-1, 1]) {
    const pin = new THREE.Mesh(pinGeo, brass);
    pin.position.set(side * s.w * 0.3, s.h / 2, 0.46);
    bar.add(pin);
  }
  // The light a struck bar throws on the wall behind it.
  const spill = new THREE.Mesh(glowGeo, new THREE.MeshBasicMaterial({ map: glowMap, color: hue, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  spill.position.set(s.x, s.y - 0.1, -0.765);
  spill.scale.setScalar(4.2);
  scene.add(spill);
  return { ...s, bar, mat, spill, home: s.y };
});
/* The pads at the turns: soft white, a band of the flight's colour round the middle. */
bumpers.forEach((b, f) => {
  const pad = new THREE.Mesh(new RoundedBoxGeometry(b.w, b.h, 1.5, 5, 0.14), new THREE.MeshPhysicalMaterial({ color: '#b9aee6', roughness: 0.6, clearcoat: 0.3 }));
  pad.position.set(b.x, b.y, 0);
  pad.castShadow = true;
  pad.receiveShadow = true;
  scene.add(pad);
  const band = new THREE.Mesh(new RoundedBoxGeometry(b.w + 0.035, 0.26, 1.535, 4, 0.11), bars[f * PER_FLIGHT + PER_FLIGHT - 1].mat);
  band.position.set(b.x, b.y - 0.6, 0);
  scene.add(band);
});

/* The dice: rounded, glossy, white pips, opposite faces adding to seven. */
const PIPS = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
const dieGeo = new RoundedBoxGeometry(SIZE, SIZE, SIZE, 6, SIZE * 0.17);
const skins = COLOURS.map((c) => [1, 6, 2, 5, 3, 4].map((n) => {
  const face = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = c;
    g.fillRect(0, 0, w, w);
    for (const [px, py] of PIPS[n]) {
      // A pip is a dimple: a shadow on its upper lip, white inside.
      g.fillStyle = 'rgba(0,0,0,.2)';
      g.beginPath(); g.arc(w / 2 + px * 58, w / 2 + py * 58 - 3, 27, 0, TAU); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(w / 2 + px * 58, w / 2 + py * 58, 25, 0, TAU); g.fill();
    }
  });
  face.anisotropy = 8;
  return new THREE.MeshPhysicalMaterial({ map: face, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
}));
const dice = Array.from({ length: SLOTS }, () => {
  const m = new THREE.Mesh(dieGeo, skins[0]);
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
  return m;
});

/* ---------------------------------------------------------------- the sound --- */

// The bars are tuned to a pentatonic scale, top of the wall to the bottom: any notes that overlap agree.
const PENTATONIC = [0, 2, 4, 7, 9];
const note = (step) => { const m = steps.length - 1 - step; return 261.63 * 2 ** ((12 * Math.floor(m / 5) + PENTATONIC[m % 5]) / 12); };
const sounds = [];
for (let k = 0; k < DURATION / BEAT; k++) {
  const seen = new Set();
  for (const h of best.hits) {
    const t = (k * BEAT + h.tau) % DURATION, pan = h.x / 4;
    if (h.step >= 0 && !seen.has(h.step) && h.v > 0.5) {
      seen.add(h.step);
      sounds.push({ t, kind: 'mallet', pitch: note(h.step), gain: clamp(h.v / 9, 0.16, 0.5), pan });
    } else if (h.step < 0 && h.v > 1.5) {
      // The pads at the turns are soft: a die meets them with a dull knock.
      sounds.push({ t, kind: 'thud', pitch: 2.2, gain: clamp(h.v / 30, 0.03, 0.09), pan });
    } else if (h.v > 3) {
      sounds.push({ t, kind: 'clack', gain: clamp(h.v / 14, 0.04, 0.14), pan });
    }
  }
}

/* ---------------------------------------------------------------- render --- */

function render(t) {
  const turn = (t / DURATION) * TAU;
  camera.position.copy(CAM).add(V(Math.sin(turn) * 0.7, Math.sin(turn * 2) * 0.25, 0));
  camera.lookAt(LOOK);

  dice.forEach((die, j) => {
    const u = (((t - j * BEAT) % CYCLE) + CYCLE) % CYCLE;
    const i = Math.round(u * 120) * 6;
    die.visible = i < best.path.length;
    if (!die.visible) return;
    die.position.set(best.path[i], best.path[i + 1], 0);
    die.quaternion.set(best.path[i + 2], best.path[i + 3], best.path[i + 4], best.path[i + 5]);
    // Which die this is, counted from the first to leave the top: that fixes its colour for the whole fall.
    const born = Math.round((t - u) / BEAT);
    die.material = skins[((born % COLOURS.length) + COLOURS.length) % COLOURS.length];
  });

  for (const s of bars) {
    const h = struck.get(s.n);
    if (!h) continue;
    // Struck once a beat: the bar flashes, lights the wall, dips under the blow and comes back.
    const since = (((t - h.tau) % BEAT) + BEAT) % BEAT;
    const ring = Math.exp(-since * 9);
    s.mat.emissiveIntensity = ring * 1.1;
    s.bar.position.y = s.home - Math.exp(-since * 14) * Math.sin(since * 46) * 0.035 - ring * 0.012;
    s.spill.material.opacity = Math.exp(-since * 6) * 0.55;
  }
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  info: { length: best.length, slots: SLOTS, clear: best.clear, played: best.played, of: steps.length, hits: best.hits.length },
});
