/*
 * Review clip: Ollie explains "Tower Bridge got stuck open" (about 20 s). A test of the new guide, the new voice and
 * the richer look (golden hour turning to night, shallow focus, busy scenes) before a full video is made with them.
 *
 * Lines (script.js): 0 Ollie to camera on the south bank, then the bridge stuck open     1 Ollie points: the arms;
 * the ship coming; the road lifting     2 the ship sails through; the arms up, up; Ollie's gasp     3 night: the
 * traffic stuck both sides     4 the bridge lit up, still open; Ollie laughs and waves at it
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { MOUTH } from './mouth.js';
import { ROAD_W, SHORE_Z, TOWER_Z, buildBridge, buildShip } from './bridge.js';
import { buildHatch } from './cars.js';
import { buildOllie } from './ollie.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;
/** How open Ollie's mouth is at t: the voice's loudness, frame by frame. */
function mouthAt(t) {
  for (let i = 0; i < VOICE.length; i++) {
    const a = starts[i], d = VOICE[i].duration;
    if (t >= a && t < a + d) { const env = MOUTH[i]; return env[Math.min(env.length - 1, Math.floor((t - a) * 30))] ?? 0; }
  }
  return 0;
}

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40, tint: '#fff2e2', backdrop: ['#0c1020', '#141a30'], envIntensity: 0.6, hemi: ['#ffe6c8', '#5a5048', 0.5],
  key: { color: '#ffbf80', intensity: 2.6, position: [40, 12, 30] }, shadow: 40,
  lens: { focus: 10, aperture: 0.00006, maxblur: 0.004 }, bloom: [0.08, 0.4, 1.3],
  film: { grain: 0.025, vignette: 0.28, aberration: 0.0006, warmth: 0.06, saturation: 1.12, contrast: 1.08 }, softShadows: true,
});
scene.add(light.target);
camera.far = 1500;
const hemi = scene.children.find((o) => o.isHemisphereLight);
// Golden hour: the sun low in the west, behind the camera's left; it sets as the story turns to night.
const SKY = makeSky(renderer, { elevation: 7, azimuth: 75, turbidity: 4, rayleigh: 2.2, mie: 0.006, cover: 0.3, seed: 31 });
const DUSK = makeSky(renderer, { elevation: 1, azimuth: 75, turbidity: 3, rayleigh: 2.6, mie: 0.004, cover: 0.25, seed: 31, dark: 0.75 });
const BLOOM = composer.passes.find((p) => p.constructor.name === 'UnrealBloomPass');
/** 0 golden hour .. 1 night. */
function sky(n) {
  const s = n < 0.5 ? SKY : DUSK;
  scene.background = s.background; scene.environment = s.environment;
  scene.backgroundIntensity = lerp(0.42, 0.4, n); scene.environmentIntensity = lerp(0.42, 0.32, n);
  light.color.set(n < 0.5 ? '#ffbf80' : '#9ab4e8'); light.intensity = lerp(2.6, 1.1, n); hemi.intensity = lerp(0.5, 0.4, n);
  lampLight.intensity = lerp(0, 1.6, n);
  scene.fog = new THREE.Fog(n < 0.5 ? '#e8b890' : '#1a2238', 160, 600);
  if (BLOOM) { BLOOM.strength = lerp(0.06, 0.32, n); BLOOM.threshold = lerp(1.4, 1.0, n); }
  lamps.forEach((m) => { m.emissiveIntensity = lerp(0.4, 2.4, n); });
}

/* ---------------------------------------------------------------- the world --- */

const bridge = buildBridge(); scene.add(bridge);
// The model's painted cloud cards glare (and glow at night): the sky has its own clouds.
bridge.traverse((o) => { if (o.isSprite) o.visible = false; });
bridge.era('modern'); bridge.build(1); bridge.walk(1); bridge.closed(0); bridge.gate(0);
const ship = buildShip('tall'); scene.add(ship);
// The traffic: two queues of cars on each approach, nose to the bridge, headlights on at night.
const COLOURS = ['#d8262a', '#2a6ad8', '#f2f2ee', '#2e2e2e', '#f2b818', '#3a9a5a', '#8a8e94', '#6a2a8a'];
const queue = [];
for (const side of [-1, 1]) for (const lane of [-1, 1]) for (let n = 0; n < 7; n++) {
  const c = buildHatch(COLOURS[(n * 3 + lane + side * 3 + 8) % COLOURS.length]); scene.add(c);
  c.position.set(lane * ROAD_W / 4, 0, side * (TOWER_Z + 6 + n * 2.6)); c.rotation.y = side > 0 ? Math.PI : 0;
  c.userData = { side, n }; queue.push(c);
}
const ollie = buildOllie(); ollie.scale.setScalar(0.36); scene.add(ollie);
// Ollie on the south bank, by the approach, the bridge behind him.
const OLLIE_AT = V(16, 0, SHORE_Z + 5);
// Away from the bridge, through Ollie: cameras facing him stand on this side, so the bridge is behind him.
const AWAY = OLLIE_AT.clone().sub(V(0, 0, 0)).setY(0).normalize();
const FACE_CAM = (d, h, side = 0) => { const p = OLLIE_AT.clone().addScaledVector(AWAY, d); p.x += side; p.y = h; return p; };
const TO_BRIDGE = Math.atan2(-AWAY.x, -AWAY.z), TO_CAM = Math.atan2(AWAY.x, AWAY.z);
// A street lamp beside him, for when it's dark.
const lampLight = new THREE.PointLight('#ffd8a0', 0, 4, 2); scene.add(lampLight);
// Every lamp, lit window and car light, to brighten as night falls (Ollie has none).
const lamps = []; scene.traverse((o) => { if (o.isMesh && o.material && o.material.emissiveIntensity > 0 && !lamps.includes(o.material)) lamps.push(o.material); });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** A drifting shot of `target`: from `dist` away, `h` up, at azimuth `az` (0 from +z), swinging by `swing`. */
function orbit(target, u, { dist = 10, h = 2, az = 0.3, swing = 0.12, push = 0.06, ly = 1, fov = 40 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half) {
  if (camera.near !== 0.02) { camera.near = 0.02; camera.updateProjectionMatrix(); }
  light.target.position.copy(center); light.position.copy(center).add(V(40, 12, 30));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 300 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  say(0.02, 'pop', 0.08, { pitch: 1.2 }); say(at(0, 1) + 0.1, 'thud', 0.12, { pitch: 0.5 }); say(at(0, 1) + 0.12, 'creak', 0.08, { dur: 0.6, pitch: 0.6 });
  say(at(1) + 0.3, 'pop', 0.06, { pitch: 1.3 });
  say(at(1, 2) + 0.2, 'creak', 0.09, { dur: 1.0, pitch: 0.5 });
  say(at(2) + 0.4, 'honk', 0.05, { pitch: 0.6 });
  say(at(2, 1) + 0.1, 'creak', 0.1, { dur: 1.2, pitch: 0.55 });
  say(at(2, 2) + 0.55, 'thud', 0.14, { pitch: 0.45 }); say(at(2, 2) + 0.57, 'clack', 0.08, { pitch: 0.45 });
  for (let k = 0; k < 4; k++) say(at(3) + 0.2 + k * 0.35, 'honk', 0.045, { pitch: 0.9 + (k % 2) * 0.2 });
  fix(at(4, 1) + 0.6);
}

/* ---------------------------------------------------------------- render --- */

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = t >= END ? LAST : beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  bridge.flow(t);
  ollie.visible = false; ollie.rest(); ollie.rotation.set(0, 0, 0);
  ollie.talk(mouthAt(t) * 1.25); ollie.blink((t % 3.4) > 3.27 ? 0.9 : 0);
  // The night falls through line 3.
  const night = smooth(clamp(prog(t, at(3) - 0.2, at(3) + 1.2)));
  sky(night);
  queue.forEach((c) => { c.visible = true; });
  let open = 1.42, shipX = 60, v, centre = V(0, 4, 0), half = 40, shake = 0;
  const ollieFace = (m) => { ollie.visible = true; ollie.position.copy(OLLIE_AT); ollie.rotation.y = TO_CAM; ollie.face(m); ollie.talk(mouthAt(t) * 1.25); lampLight.position.copy(OLLIE_AT).add(V(0.4, 1.1, 0.6)); };

  if (i === 0 && k === 0) {
    // Frame 0: Ollie, close, to camera, the umbrella pointing back over his shoulder at the bridge behind him.
    // The umbrella raised up and out over his shoulder, at the bridge behind him.
    ollieFace('excited'); ollie.rotation.y = TO_CAM;
    const ua = ollie.arms[0]; ua.shoulder.rotation.set(-0.45, 0, ua.sx * 2.1); ua.elbow.rotation.set(0, 0, 0); ua.hand.rotation.set(0, 0, 0);
    centre = OLLIE_AT.clone(); half = 6;
    const c = FACE_CAM(1.05 - 0.12 * u, 0.6, -0.08);
    v = [c.x, c.y, c.z, OLLIE_AT.x - 0.05, 0.56, OLLIE_AT.z, 36];
  } else if (i === 0) {
    // The bridge, stuck wide open, the queues either side.
    v = orbit(V(0, 8, 0), u, { dist: 58, h: -2, az: 1.2, swing: 0.08, ly: 0, fov: 42 });
  } else if (i === 1 && k === 0) {
    // "See these two giant arms?" Over Ollie's shoulder, umbrella up at them.
    ollieFace('excited'); ollie.rotation.y = TO_BRIDGE; ollie.point(1, 0.75); ollie.look(0, 0.5);
    centre = V(8, 4, 24); half = 40;
    const c = FACE_CAM(1.5 + 0.2 * u, 0.72, 0.0);
    v = [c.x, c.y, c.z, 0, 4, 0, 44];
  } else if (i === 1) {
    // The ship coming; the arms coming up for it.
    shipX = lerp(-70, -24, smooth(clamp(prog(t, at(1, 1), at(2)))));
    open = k === 1 ? 0 : 1.42 * smooth(clamp(prog(t, at(1, 2), at(1, 2) + 1.4)));
    if (k === 2) shake = 0.02;
    v = k === 1 ? orbit(V(-24, 4, 0), u, { dist: 40, h: 0, az: 1.35, swing: 0.08, ly: 2, fov: 42 }) : orbit(V(0, 8, 0), u, { dist: 55, h: -2, az: 1.15, swing: 0.08, ly: 0, fov: 42 });
  } else if (i === 2) {
    if (k === 0) { shipX = lerp(-24, 4, smooth(u)); v = orbit(V(0, 6, 0), u, { dist: 48, h: -1, az: 1.3, swing: 0.1, ly: 2, fov: 42 }); }
    else if (k === 1) { shipX = lerp(4, 20, u); v = orbit(V(0, 9, 4), u, { dist: 30, h: -3, az: 1.3, swing: -0.08, ly: 2, fov: 46 }); }
    else {
      // "…and then… they won't come down!" Ollie, shocked, hands to his head.
      shipX = 30;
      const g = smooth(clamp(prog(t, beat.a + 0.45, beat.a + 0.75)));
      ollieFace(g > 0.5 ? 'wow' : 'excited'); ollie.shock(g);
      centre = OLLIE_AT.clone(); half = 6;
      const c = FACE_CAM(1.25 - 0.2 * u, 0.62, -0.25);
      v = [c.x, c.y, c.z, OLLIE_AT.x, 0.56, OLLIE_AT.z, 34];
    }
  } else if (i === 3) {
    // Night: the bridge still up, headlights queued both ways.
    shipX = 90;
    v = k === 0 ? orbit(V(0, 2, 26), u, { dist: 16, h: 1.5, az: 0.25, swing: -0.1, ly: 2.5, fov: 44 }) : orbit(V(0, 8, 0), u, { dist: 56, h: 4, az: 1.2, swing: 0.08, ly: 0, fov: 42 });
  } else {
    shipX = 90;
    if (k === 0 && t < END - 0.6) v = orbit(V(0, 8, 0), u, { dist: 54, h: -2, az: 1.25, swing: -0.08, ly: 0, fov: 42 });
    else {
      // "…just waving at everyone." Ollie laughs and waves back at it, the lit bridge behind him.
      ollieFace('grin'); ollie.rotation.y = TO_CAM - 0.3; ollie.laugh(t, 1);
      const w = ollie.arms[1]; w.shoulder.rotation.set(-0.2, 0, w.sx * 2.6); w.elbow.rotation.set(0, 0, w.sx * (0.3 + 0.35 * Math.sin(t * 12)));
      centre = OLLIE_AT.clone(); half = 6;
      const c = FACE_CAM(1.7, 0.62, 0.6);
      v = [c.x, c.y, c.z, OLLIE_AT.x - 0.3, 0.6, OLLIE_AT.z, 38];
    }
  }
  bridge.open(open);
  ship.visible = true; ship.position.set(shipX, -3.6, 0); ship.rotation.y = Math.PI / 2; ship.sway(t);
  frameLight(centre, half);
  aim(v, t, shake);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'upbeat', seed: 2021, level: 0.26, warm: true, scenes: [{ start: 0, end: at(2, 2), kind: 'hero' }, { start: at(2, 2), end: END, kind: 'statement' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), starts: starts.map((s) => +s.toFixed(2)) },
});
