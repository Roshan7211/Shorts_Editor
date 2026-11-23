/*
 * What if you had to build a road? One English village lane, built up layer by
 * layer as the story goes (each problem, then the fix, then its name), in the
 * style of a build-it-from-scratch explainer: the camera mostly still or pushing
 * in slowly, cutting between steps; the movement is the building itself, the
 * car, the weather; words one at a time in the middle of the screen; numbers
 * beside the thing they belong to.
 *
 *   0  a field, a car across it: a road. Until it rains     8  the camber; rain running off to the drains
 *   1  the car sinks in the mud                            9  dust and flying stones
 *   2  the soil dug out, stones poured in                  10 tar laid over the stones: tarmac, 1902
 *   3  round stones roll away under the wheels             11 traffic; ducks who can't cross
 *   4  broken stones, big below, small on top (the section) 12 the zebra stripes and Belisha beacons
 *   5  macadam, c. 1820                                    13 night: where does the road go?
 *   6  rain soaks in, freezes, cracks; cars knock it out   14 cat's eyes, Halifax 1934, wiping themselves clean
 *   7  a pothole                                           15 congratulations: the finished road, in the morning
 *
 * Facts are in script.js; the world is world.js, on the kit's real.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { BACK, CROSSING_Z, FRONT, HALF, RISE, ROAD_W, TRENCH, buildCar, buildCatsEye, buildCrossing, buildDucks, buildGround, buildLines, buildRoad, buildVillage, buildWeather } from './world.js';
import { makeSky } from './real.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Fast: almost no gaps; a beat after "Until it rains", "pothole", and the last line.
const clock = timeline(VOICE, { lead: 0.05, gap: 0.05, pauses: { 0: 0.15, 7: 0.2 } });
const { starts, C, E } = clock;
const END = clock.end + 0.5;
const FOLLOW_AT = END + 0.2;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.05 : 0)), END];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };
const K = (line, k) => C(line, k) - 0.05;

const T = {
  rains: C(0, 2), sink: CUT[1], dig: CUT[2], fill: C(2, 1), roll: CUT[3], smash: C(4, 0), below: C(4, 3), top: C(4, 4),
  macadam: CUT[5], soak: CUT[6], freeze: C(6, 1), crack: C(6, 2), knock: C(6, 3), pothole: CUT[7],
  camber: CUT[8], runoff: C(8, 2), camberName: C(8, 4), dust: CUT[9], tar: CUT[10], tarmac: C(10, 2),
  busy: CUT[11], stripes: CUT[12], globes: C(12, 1), zebra: C(12, 2), beacons: C(12, 3),
  night: CUT[13], eyes: CUT[14], shine: C(14, 1), halifax: C(14, 3), wipe: C(14, 4), clean: C(14, 5), done: CUT[15],
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eef4ff',
  backdrop: ['#6fb0ea', '#d8ecf8'],
  envIntensity: 0.6,
  hemi: ['#eaf4ff', '#7a9a5a', 0.6],
  key: { color: '#fff3e0', intensity: 3.2, position: [30, 50, 40] },
  shadow: 40,
  lens: { focus: 12, aperture: 0.0006, maxblur: 0.003 },
  bloom: [0.1, 0.4, 1.1],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.16, aberration: 0, warmth: 0.02, saturation: 1.15, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.78;
camera.near = 0.05;
camera.far = 1500;
camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKIES = {
  sunny: makeSky(renderer, { elevation: 40, azimuth: 140, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.3, seed: 3 }),
  rain: makeSky(renderer, { elevation: 30, azimuth: 140, turbidity: 9, rayleigh: 0.6, mie: 0.01, cover: 0.95, cloudTint: '#c9ced4', dark: 0.35, seed: 6 }),
  winter: makeSky(renderer, { elevation: 12, azimuth: 160, turbidity: 6, rayleigh: 1.4, mie: 0.006, cover: 0.85, cloudTint: '#e8edf2', dark: 0.1, seed: 9 }),
  night: makeSky(renderer, { elevation: -4, azimuth: 200, turbidity: 2, rayleigh: 2.5, mie: 0.003, cover: 0.15, cloudTint: '#20283a', dark: 0.7, seed: 12 }),
  morning: makeSky(renderer, { elevation: 14, azimuth: 100, turbidity: 3, rayleigh: 1.6, mie: 0.005, cover: 0.3, cloudTint: '#fff0e0', seed: 4 }),
};
const LIGHT = { sunny: ['#fff3e0', 2.8, 0.45, 0.45, 0.72], rain: ['#d8dde2', 1.0, 0.7, 0.45, 0.85], winter: ['#e8eef6', 1.5, 0.65, 0.5, 0.8], night: ['#7f9cd8', 0.3, 0.12, 0.15, 1.0], morning: ['#ffd9a8', 2.6, 0.45, 0.45, 0.75] };

/* ----------------------------------------------------------------- the world --- */

const ground = buildGround();
scene.add(ground);
const road = buildRoad();
scene.add(road);
const crossing = buildCrossing();
scene.add(crossing);
const lines = buildLines();
scene.add(lines);
scene.add(buildVillage());
const weather = buildWeather();
scene.add(weather);
const car = buildCar('#c8202a');
scene.add(car);
const traffic = ['#2f6fb8', '#f2c218', '#ffffff'].map((c) => { const k = buildCar(c); scene.add(k); return k; });
const ducks = buildDucks();
ducks.position.z = CROSSING_Z;
scene.add(ducks);
// The cat's eye close-up: a full-size stud in the road's centre line, in place of a small one.
const STUD = lines.eyes[2];
const eye = buildCatsEye();
eye.position.set(0, 0.03 + RISE, STUD.z);
scene.add(eye);
// Dust and mud thrown up by wheels, and runoff water sliding to the gutters.
const spray = (() => {
  const n = 400, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; })());
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, size: 0.25, transparent: true, depthWrite: false, color: '#9a7a5a', opacity: 0.8 }));
  const seeds = Array.from({ length: n }, (_, i) => [Math.sin(i * 12.9) * 0.5 + 0.5, Math.sin(i * 78.2) * 0.5 + 0.5, Math.sin(i * 3.7) * 0.5 + 0.5]);
  return Object.assign(pts, {
    kick(t, at, kind) {
      pts.visible = true;
      pts.material.color.set(kind === 'mud' ? '#5a3e24' : kind === 'water' ? '#cfe6f4' : '#c8b8a0');
      pts.material.size = kind === 'dust' ? 0.9 : kind === 'water' ? 0.12 : 0.18;
      pts.material.opacity = kind === 'dust' ? 0.35 : 0.85;
      seeds.forEach(([a, b, c], i) => {
        const life = (t * (kind === 'water' ? 0.8 : 1.6) + c) % 1;
        if (kind === 'water') { const side = a < 0.5 ? -1 : 1; pos.set([side * (life * HALF), 0.07 + RISE * (1 - life * life) + 0.02, at.z - 12 + b * 24], i * 3); return; }
        const ang = a * Math.PI - Math.PI / 2;
        pos.set([at.x + Math.sin(ang) * life * (kind === 'dust' ? 4 : 2), at.y + (b * 2 + 1) * life - 4.9 * life * life * (kind === 'dust' ? 0.1 : 1), at.z - life * (kind === 'dust' ? 5 : 1.5) + (c - 0.5)], i * 3);
      });
      geo.attributes.position.needsUpdate = true;
    },
  });
})();
scene.add(spray);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Avenir Next', 'Futura', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffd23f', ORANGE = '#ff8a1e';
// Words one at a time, in the middle: each caption's words share its time by their length.
const WORDS = [];
LINES.forEach((line, i) => line.forEach((cap, k) => {
  const a = C(i, k), b = k + 1 < line.length ? C(i, k + 1) : E(i);
  const words = shown(cap).split(/\s+/).filter(Boolean);
  let hot = false;
  const parts = words.map((w) => { const starts = w.startsWith('*'); if (starts) hot = true; const word = w.replace(/\*/g, ''); const isHot = hot; if (w.endsWith('*') || w.endsWith('*,') || w.endsWith('*.') || /\*[.,?!]*$/.test(w)) hot = false; return { word, hot: isHot }; });
  const total = parts.reduce((s, p) => s + p.word.length + 2, 0);
  let at = a;
  parts.forEach((p) => { const d = ((p.word.length + 2) / total) * (b - a); WORDS.push({ ...p, at, end: at + d }); at += d; });
}));
const word = el({ left: '60px', right: '60px', top: '900px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', fontSize: '84px', color: '#ffffff', webkitTextStroke: '0px', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 8px 18px rgba(0,0,0,.45)' });
function showWord(t) {
  const w = WORDS.find((x) => t >= x.at && t < x.end + 0.06);
  word.textContent = w ? w.word : '';
  word.style.color = w && w.hot ? YELLOW : '#ffffff';
  const pop = w ? clamp(prog(t, w.at, w.at + 0.07)) : 0;
  word.style.transform = `scale(${0.85 + 0.15 * pop})`;
}
// Labels in the scene: a word or number beside the thing it is about, following it on screen.
const labels = [];
function label(html, colour = ORANGE, size = 64) {
  const d = el({ left: '0', top: '0', fontFamily: FONT, fontWeight: '900', fontSize: `${size}px`, color: colour, whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 8px 18px rgba(0,0,0,.4)' }, over, html);
  labels.push(d);
  return d;
}
const L = {
  big: label('≤ 7.5 cm stones'), small: label('2 cm on top', YELLOW), macadam: label('Macadam · c. 1820', '#ffffff', 70),
  frost: label('❄️ frost', '#bfe6ff'), pothole: label('POTHOLE', ORANGE, 80), camber: label('↑ camber', YELLOW), drains: label('drain', '#bfe6ff', 56),
  tarmac: label('Tarmac · 1902', '#ffffff', 70), zebra: label('zebra crossing', '#ffffff'), beacon: label('Belisha beacon', ORANGE, 56),
  eyes: label('cat\'s eyes · Halifax, 1934', YELLOW, 56), wipe: label('wiper', '#ffffff', 56),
};
const v3 = new THREE.Vector3();
function place(d, at, from, t, dx = 0, dy = 0) {
  if (t < from) { d.style.opacity = '0'; return; }
  v3.copy(at).project(camera);
  const half = d.offsetWidth / 2 + 20;
  let x = Math.min(1080 - 117 - half, Math.max(117 + half, (v3.x * 0.5 + 0.5) * 1080 + dx)), y = Math.min(1540, Math.max(260, (-v3.y * 0.5 + 0.5) * 1920 + dy));
  // Never over the word in the middle of the screen.
  if (y > 820 && y < 1080) y = y < 950 ? 780 : 1130;
  const pop = clamp(prog(t, from, from + 0.15));
  d.style.opacity = String(v3.z < 1 ? pop : 0);
  d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`;
}
// The question, at the top for the first seconds (and so on the cover), while the story starts underneath it.
const hook = hookHeadline(over, [{ html: `What if you had to <span style="color:${YELLOW}">build a road?</span> 🛣️`, at: 0.0, size: 84 }], { font: FONT, ink: '#14100c', fill: '#ffffff', fade: [2.6, 3.0] });
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** Held, or pushing slowly in, between a and b. */
const push = (t, a, b, from, to) => mix(from, to, smooth(clamp(prog(t, a, b))));
function sky(kind) {
  const s = SKIES[kind], [c, k, h, env, exp] = LIGHT[kind];
  scene.background = s.background; scene.environment = s.environment; scene.environmentIntensity = env;
  scene.backgroundIntensity = kind === 'night' ? 0.35 : 0.42;
  light.color.set(c); light.intensity = k; hemi.intensity = h;
  light.position.copy(look).addScaledVector(kind === 'night' ? V(-0.3, 0.8, 0.5).normalize() : s.sun, 80);
  light.target.position.copy(look);
  renderer.toneMappingExposure = exp;
  scene.fog = new THREE.Fog(kind === 'night' ? '#0b1020' : kind === 'rain' ? '#a8b0b8' : kind === 'winter' ? '#dfe6ee' : '#cfe0ee', 80, 260);
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.05, 'engine', 0.2, { dur: 2.5 });
  say(T.rains, 'rustle', 0.16, { dur: 3.5 });
  say(T.sink, 'slap', 0.22); say(T.sink + 0.2, 'engine', 0.2, { dur: 1.5, pitch: 1.4 });
  for (let k = 0; k < 8; k++) say(T.dig + k * 0.18, 'thud', 0.12, { pitch: 0.7 + (k % 3) * 0.1 });
  say(T.fill, 'roll', 0.16, { dur: 1.2 });
  say(T.roll, 'roll', 0.12, { dur: 1.4 });
  for (let k = 0; k < 5; k++) say(T.smash + k * 0.12, 'clack', 0.14);
  say(T.freeze, 'glass', 0.1); say(T.crack, 'creak', 0.14, { dur: 0.7 });
  say(T.knock, 'thud', 0.2); say(T.pothole, 'slap', 0.16);
  say(T.runoff, 'rustle', 0.12, { dur: 2 });
  say(T.dust, 'engine', 0.2, { dur: 1.6, pitch: 1.2 }); say(T.dust + 0.3, 'scrape', 0.12, { dur: 0.6 });
  say(T.tar, 'rustle', 0.14, { dur: 2.2 });
  for (let k = 0; k < 3; k++) say(T.busy + k * 0.5, 'whoosh', 0.14, { dur: 0.6 });
  for (let k = 0; k < 8; k++) say(T.stripes + k * 0.12, 'scrape', 0.06, { dur: 0.1 });
  for (let k = 0; k < 6; k++) say(T.globes + k * 1.5, 'tick', 0.08);
  say(T.zebra + 0.4, 'honk', 0.06, { pitch: 2.2 });
  say(T.night, 'engine', 0.12, { dur: 2.5, pitch: 0.8 });
  say(T.shine, 'chime', 0.08, { pitch: 1760 });
  say(T.wipe + 0.3, 'scrape', 0.14, { dur: 0.5 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.done + 0.1 + k * 0.06, 'chime', 0.12, { pitch }));
}

/* -------------------------------------------------------------- the render --- */

/** A car at z (driving towards +z), on the road surface for the state of the road, its wheels turned for z. */
function drive(c, x, z, y = 0.07 + RISE * 0.7, heading = 0) { c.visible = true; c.position.set(x, y, z); c.rotation.set(0, heading, 0); c.roll(z); }

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  car.visible = false; traffic.forEach((k) => { k.visible = false; k.headlights(0); }); car.headlights(0);
  spray.visible = false; weather.visible = false; ducks.visible = shot >= 11; eye.visible = false; STUD.e.visible = true;
  labels.forEach((d) => { d.style.opacity = '0'; });

  // The road's state, as built so far.
  const dug = shot >= 2 ? clamp(prog(t, T.dig, T.fill)) : 0;
  ground.dig(dug, t);
  ground.mud(shot === 0 && t > T.rains + 0.8 || shot === 1 ? 1 : 0);
  const filled = shot >= 2 ? clamp(prog(t, T.fill, T.fill + 1.2)) : 0;
  const broken = shot >= 4 && t >= T.smash ? 1 : 0;
  const camberP = shot >= 8 ? clamp(prog(t, T.camber, T.camber + 1.2)) : 0;
  const tarP = shot >= 10 ? clamp(prog(t, T.tar, T.tarmac)) : 0;
  road.state({ round: shot >= 2 && shot < 4 || (shot === 4 && !broken) ? filled : 0, broken, camber: camberP, tar: tarP });
  const cracked = shot === 6 ? clamp(prog(t, T.crack, T.crack + 0.6)) : shot === 7 ? 1 : 0;
  const opened = shot === 6 ? clamp(prog(t, T.knock, T.knock + 0.5)) : shot === 7 ? 1 : 0;
  road.pothole(cracked, opened, shot === 7 ? 1 : 0);
  crossing.visible = shot >= 12;
  crossing.paint(shot === 12 ? clamp(prog(t, T.stripes, T.globes)) : shot > 12 ? 1 : 0);
  crossing.poles(shot === 12 ? smooth(clamp(prog(t, T.globes, T.globes + 0.4))) : shot > 12 ? 1 : 0);
  crossing.flash(t, shot >= 12 && (shot !== 12 || t > T.globes) ? 1 : 0);
  lines.visible = shot >= 14;
  lines.paint(shot === 14 ? clamp(prog(t, T.eyes, T.eyes + 1)) : 1);
  lines.studs(shot >= 14);

  let view, weatherKind = 'sunny';
  if (shot === 0) {
    // A field and a car crossing it; then the rain.
    weatherKind = t < T.rains ? 'sunny' : 'rain';
    const z = lerp(-22, -6, smooth(clamp(prog(t, 0, T.rains + 0.6))));
    drive(car, 0.6, z, 0.02);
    view = push(t, 0, CUT[1], [10, 3.4, 18, 0, 0.6, -10, 34], [9, 3.2, 16, 0, 0.6, -10, 34]);
  } else if (shot === 1) {
    weatherKind = 'rain';
    const sink = smooth(clamp(prog(t, T.sink, T.sink + 1.0)));
    drive(car, 0.6, -6, 0.02 - sink * 0.42);
    car.body.rotation.z = Math.sin(t * 9) * 0.02 * sink;
    car.wheels.forEach((w) => { w.rotation.x = t * 20; });
    spray.kick(t, V(0.6, 0.1, -7.5), 'mud');
    view = push(t, CUT[1], CUT[2], [5, 1.6, 2, 0.6, 0.4, -6, 34], [4.4, 1.4, 1.2, 0.6, 0.35, -6, 34]);
  } else if (shot === 2) {
    // Dug out, front to back; then the stones poured in.
    view = push(t, CUT[2], CUT[3], [7, 2.6, 15, 0, -0.3, -2, 34], [6.2, 2.3, 13.5, 0, -0.3, -2, 34]);
  } else if (shot === 3) {
    // A car on the round stones: they roll and it lurches.
    const z = lerp(-20, 2, clamp(prog(t, T.roll, E(3))));
    drive(car, 0.6, z, 0.02, 0);
    car.body.rotation.z = Math.sin(t * 13) * 0.05;
    car.body.position.y = Math.abs(Math.sin(t * 11)) * 0.06;
    spray.kick(t, V(0.6, 0.05, z - 1.6), 'stones');
    view = push(t, CUT[3], CUT[4], [6, 1.4, 10, 0, 0.2, -2, 34], [5.6, 1.3, 9.2, 0, 0.2, -2, 34]);
  } else if (shot === 4) {
    // The section at the front: broken stones, big below, small on top.
    view = push(t, CUT[4], CUT[5], [0.9, 0.05, 8.9, 0.5, -0.2, 6, 30], [0.85, 0.0, 8.5, 0.5, -0.2, 6, 30]);
    place(L.big, V(-0.2, -0.32, FRONT), T.below, t);
    place(L.small, V(0.9, -0.05, FRONT), T.top, t);
  } else if (shot === 5) {
    view = push(t, CUT[5], CUT[6], [-9, 6, 20, 0, 0, -18, 34], [-8, 5.4, 18, 0, 0, -18, 34]);
    place(L.macadam, V(0, 2.2, -6), T.macadam + 0.1, t);
  } else if (shot === 6) {
    // Rain soaks in; winter; it freezes and cracks; a car knocks out the pieces.
    weatherKind = t < T.freeze ? 'rain' : 'winter';
    if (t > T.knock - 0.6) { const z = lerp(-14, 8, clamp(prog(t, T.knock - 0.6, E(6) + 0.6))); drive(car, 1.3, z, 0.02); if (Math.abs(z - 0.5) < 2) spray.kick(t, V(1.3, 0.05, 0.5), 'stones'); }
    view = push(t, CUT[6], CUT[7], [5, 2.6, 7, 1.3, 0, 0.5, 34], [4.6, 2.4, 6.4, 1.3, 0, 0.5, 34]);
    place(L.frost, V(2.2, 0.6, 0.5), T.freeze, t);
  } else if (shot === 7) {
    weatherKind = 'winter';
    view = push(t, CUT[7], CUT[8], [2.9, 1.5, 2.9, 1.3, 0, 0.5, 34], [2.7, 1.4, 2.6, 1.3, 0, 0.5, 34]);
    place(L.pothole, V(1.3, 0.75, 0.5), T.pothole, t);
  } else if (shot === 8) {
    // The middle raised: seen in the section; rain running off into drains at the edges.
    weatherKind = t > T.runoff ? 'rain' : 'sunny';
    if (t > T.runoff) spray.kick(t, V(0, 0, 0), 'water');
    view = push(t, CUT[8], CUT[9], [0, 0.7, 12.5, 0, 0.0, 4, 34], [0, 0.65, 11.6, 0, 0.0, 4, 34]);
    place(L.camber, V(0, RISE + 0.35, FRONT), T.camber + 0.4, t);
    place(L.drains, V(HALF - 0.25, 0.3, FRONT - 4), T.runoff, t, 0, -30);
  } else if (shot === 9) {
    // A car flinging dust and stones.
    const z = lerp(-30, 10, clamp(prog(t, T.dust, E(9) + 0.5)));
    drive(car, -1.4, z, 0.08, 0);
    spray.kick(t, V(-1.4, 0.2, z - 2.2), 'dust');
    view = push(t, CUT[9], CUT[10], [4.4, 1.0, 2, 0, 0.6, -8, 34], [4.2, 0.95, 1.4, 0, 0.6, -8, 34]);
  } else if (shot === 10) {
    view = push(t, CUT[10], CUT[11], [6, 3, 13, 0, 0, -4, 34], [5.4, 2.8, 12, 0, 0, -4, 34]);
    place(L.tarmac, V(0, 1.6, -4), T.tarmac + 0.1, t);
  } else if (shot === 11 || shot === 12) {
    // Traffic, ducks at the kerb; then the stripes, the beacons, the cars stopping, the ducks crossing.
    const stopped = shot === 12 && t > T.zebra;
    traffic.forEach((k, i) => {
      const dir = i % 2 ? -1 : 1, period = 2.4;
      let z = ((t * 14 + i * 13) % 60) - 40;
      if (dir < 0) z = -z - 20;
      if (stopped) z = dir > 0 ? CROSSING_Z - 4 - i * 6 : CROSSING_Z + 4 + i * 2;
      drive(k, dir * 1.5, z, 0.1 + RISE * 0.6, dir > 0 ? 0 : Math.PI);
    });
    ducks.walk(t, stopped ? clamp(prog(t, T.zebra + 0.2, E(12) + 0.4)) : 0);
    view = shot === 11 ? push(t, CUT[11], CUT[12], [4.1, 0.8, CROSSING_Z + 2.6, -4.2, 0.35, CROSSING_Z, 30], [4.0, 0.78, CROSSING_Z + 2.2, -4.2, 0.35, CROSSING_Z, 30])
      : push(t, CUT[12], CUT[13], [7, 3.2, CROSSING_Z + 10, 0, 0.6, CROSSING_Z, 34], [6.4, 3.0, CROSSING_Z + 9, 0, 0.6, CROSSING_Z, 34]);
    if (shot === 12) { place(L.zebra, V(0, 0.8, CROSSING_Z), T.zebra, t, 0, 90); place(L.beacon, V(HALF + 0.55, 3.4, CROSSING_Z), T.beacons, t, 0, -60); }
  } else if (shot === 13 || (shot === 14 && t < T.wipe)) {
    // Night: a car's headlights, then the cat's eyes shining back.
    weatherKind = 'night';
    const z = lerp(-60, 2, clamp(prog(t, T.night, T.wipe)));
    drive(car, 1.5, z, 0.1 + RISE * 0.6);
    car.headlights(1);
    lines.glow(z, shot === 14);
    view = push(t, T.night, T.wipe, [-3, 1.6, 12, 0, 0.3, -14, 34], [-2.6, 1.5, 11, 0, 0.3, -14, 34]);
    if (shot === 14) place(L.eyes, V(0, 0.5, -8), T.halifax, t);
  } else if (shot === 14) {
    // The cat's eye up close in the sun: a car's wheel rolls over it, the pad sinks, the glass comes up clean.
    eye.visible = true; STUD.e.visible = false;
    weatherKind = 'sunny';
    const over = T.wipe + 0.7, speed = 3.5;
    const z = STUD.z + 1.25 - (t - over) * speed;
    drive(car, 0.8, z, 0.1 + RISE * 0.6, Math.PI);
    const wheel = (wz) => Math.max(0, 1 - Math.abs(wz - STUD.z) / 0.3);
    eye.press(Math.max(wheel(z - 1.25), wheel(z + 1.25)), clamp(prog(t, over, over + 0.3)));
    view = push(t, T.wipe, T.done, [-0.5, RISE + 0.3, STUD.z + 0.85, 0.17, RISE + 0.11, STUD.z - 0.3, 30], [-0.45, RISE + 0.27, STUD.z + 0.75, 0.16, RISE + 0.1, STUD.z - 0.3, 30]);
    place(L.wipe, V(0.03, 0.07 + RISE, STUD.z + 0.09), over + 0.1, t, 0, 60);
  } else {
    // The finished road on a bright morning: a car, the ducks on the far side, the beacons blinking.
    weatherKind = 'morning';
    drive(car, -1.5, lerp(-30, -12, smooth(clamp(prog(t, T.done, DURATION)))), 0.1 + RISE * 0.6);
    ducks.walk(t, 1);
    view = push(t, T.done, DURATION, [9, 5, 20, 0, 0, -10, 34], [8, 4.6, 18, 0, 0, -10, 34]);
  }
  aim(view);
  sky(weatherKind === 'winter' ? 'winter' : weatherKind);
  if (weatherKind === 'rain' || weatherKind === 'winter') { weather.visible = true; weather.fall(t, [camera.position.x, camera.position.z - 8], weatherKind === 'winter'); }

  /* The words. */
  hook.update(t);
  showWord(t);
  tagline.style.opacity = String(shot >= 15 ? clamp(prog(t, T.done + 0.3, T.done + 0.5)) : 0);
  follow.update(t, shot >= 15 ? FOLLOW_AT : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // A busy, bright bed, nearer the voice than usual, as in the reference.
  music: { mood: 'upbeat', seed: 1820, level: 1.7, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[8], kind: 'statement' }, { start: CUT[8], end: CUT[13], kind: 'device' }, { start: CUT[13], end: CUT[15], kind: 'statement' }, { start: CUT[15], end: DURATION, kind: 'end' }] },
  info: { cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Avenir Next"') },
});
