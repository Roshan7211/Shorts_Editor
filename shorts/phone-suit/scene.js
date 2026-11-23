/*
 * Arthur builds a phone-charging suit: Watch It Change #5, the first to star Arthur, a real man
 * who explains it to camera. Made the way @unnecessaryengineering's umbrella video is told:
 * the problem already happening at frame 0; each fix assembled on screen; each problem acted out;
 * a wide reveal for "We've invented..."; the last shot matching the first, so it loops.
 *
 * Lines (script.js), and where: 0-1 Arthur's face, direct to camera (hook); 2-3 power bank on chest;
 * 4-9 the suit builds (cable holder, phone mount, stalk, periscope, mirror); 10-13 the reveal;
 * 14-16 the comment bait ("uses zero electricity"); 17-18 the loop back to power bank.
 */
import * as THREE from 'three';
import { createStage, finish, words } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline, captions } from './narration.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildWorld } from './world.js';
import { buildArthur } from './arthur.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.25) => clamp(prog(t, a, a + d));

const clock = timeline(VOICE, { lead: 0.00, gap: 0.42, pauses: { 1: 0.1, 2: 0.25, 4: 0.2, 6: 0.25, 8: 0.15, 10: 0.2, 11: 0.25, 13: 0.3, 15: 0.2, 17: 0.25, 19: 0.4, 21: 0.2 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.1;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i > LAST ? END : C(i, k) - 0.05);

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42, tint: '#fff6ea', backdrop: ['#e8efe4', '#f6f4ee'], envIntensity: 0.6, hemi: ['#fffaf0', '#a89880', 0.75],
  key: { color: '#fff0d8', intensity: 2.3, position: [2, 4, 3] }, shadow: 3,
  lens: { focus: 3, aperture: 0.00006, maxblur: 0.0015 }, bloom: [0.08, 0.3, 2.4], ao: { radius: 0.1, thickness: 1, blend: 0.85 },
  film: { grain: 0.02, vignette: 0.16, aberration: 0.0005, warmth: 0.035, saturation: 1.12, contrast: 1.05 }, softShadows: true,
});
scene.add(light.target);
const SKY = makeSky(renderer, { elevation: 40, azimuth: 120, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.2, seed: 12 });
scene.background = new THREE.Color('#e8ece4'); scene.environment = SKY.environment; scene.environmentIntensity = 0.45;
const SUN = V(2.4, 3.4, 2.2);

const WORLD = buildWorld(scene);
scene.add(WORLD);

const ARTHUR = buildArthur();
ARTHUR.position.set(0, 0, 0);
scene.add(ARTHUR);

camera.position.set(2.2, 1.1, 2.2);
camera.lookAt(0, 0.6, 0);

const capBox = captions(LINES, (c) => c, clock, { top: 1186, size: 72 });

let last = -1;
function render(t) {
  const beat = beatAt(t);
  const i = beat.i, k = beat.k;
  const p = clamp(prog(t, beat.a, beat.b));
  const q = smooth(clamp(prog(t, beat.a, beat.b + 0.3)));

  const faceClose = i <= 1 ? smooth(clamp(prog(t, 0, 1.2))) : 0;
  ARTHUR.position.set(0, 0.15 - faceClose * 0.35, 0);
  ARTHUR.head.rotation.y = i <= 1 ? 0 : 0.5;
  ARTHUR.look(i <= 1 ? 0 : 0.3, i <= 1 ? 0 : -0.3);

  if (i <= 1) ARTHUR.face('smile');
  else if (i === 14 || i === 15) ARTHUR.face('shrug');
  else if (i >= 16) ARTHUR.face('grin');
  else ARTHUR.face('smile');

  ARTHUR.glasses(i <= 1 ? 0 : q);

  if (i === 14 || i === 15) ARTHUR.shrug(t, 0.8);
  else ARTHUR.shrug(0, 0.4);

  const pb = i >= 2 && i <= 3 ? clamp(prog(t, at(2, 0), at(2, 0) + 0.8)) : i > 3 ? 1 : 0;
  WORLD.powerBank(pb);
  const ch = i >= 4 && i <= 5 ? clamp(prog(t, at(4, 0), at(4, 0) + 0.8)) : i > 5 ? 1 : 0;
  WORLD.cableHolder(ch);
  const pm = i >= 6 && i <= 7 ? clamp(prog(t, at(6, 0), at(6, 0) + 0.8)) : i > 7 ? 1 : 0;
  WORLD.phoneMount(pm);
  const st = i >= 8 && i <= 9 ? clamp(prog(t, at(8, 0), at(8, 0) + 0.8)) : i > 9 ? 1 : 0;
  WORLD.stalk(st);
  const ps = i >= 10 && i <= 11 ? clamp(prog(t, at(10, 0), at(10, 0) + 0.8)) : i > 11 ? 1 : 0;
  WORLD.periscope(ps);
  const mr = i >= 12 && i <= 13 ? clamp(prog(t, at(12, 0), at(12, 0) + 0.8)) : i > 13 ? 1 : 0;
  WORLD.mirror(mr);

  const camZoom = i <= 1 ? 1 - faceClose * 0.5 : 1;
  camera.fov = 42 * camZoom;
  camera.position.set(2.2 - faceClose * 1.2, 1.1 - faceClose * 0.4, 2.2 - faceClose * 1.0);
  camera.lookAt(0, 0.6 - faceClose * 0.3, 0);
  camera.updateProjectionMatrix();

  const centre = V(0, 0.6, 0);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 2.6) { Object.assign(sc, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.1, far: 14 }); sc.updateProjectionMatrix(); }

  capBox(t);
  composer.render();
}

const sounds = [
  { t: 0, kind: 'pop', gain: 0.6 },
  { t: at(2), kind: 'click', gain: 0.5 },
  { t: at(4), kind: 'click', gain: 0.5 },
  { t: at(6), kind: 'click', gain: 0.5 },
  { t: at(8), kind: 'whoosh', gain: 0.4 },
  { t: at(10), kind: 'click', gain: 0.5 },
  { t: at(12), kind: 'chime', gain: 0.6 },
  { t: at(14), kind: 'scrape', gain: 0.8 },
];

finish({
  duration: DURATION,
  render,
  sounds,
  loop: true,
  voice: starts.map((s, line) => ({ t: s, line })),
  music: { mood: 'cafe', seed: 3107.30, level: 0.36, warm: true, scenes: [{ start: 0, end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(12) + 1.2).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, shots: 1, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
