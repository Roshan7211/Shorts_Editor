/*
 * What if you had to build a toilet? Built a step at a time (each problem, then the fix, then its name), in the
 * build-it-from-scratch style of the road: one word at a time mid-screen, numbers and names beside the thing,
 * the camera mostly still or pushing in, swooping only to the next thing spoken about, cutting between places.
 *
 *   0  a hole in the garden, until the rain fills it     7  the cistern, empty: who fills it?
 *   1  a deep pit, a privy dropped on it; the street      8  the ball rises with the water and shuts the valve
 *      stinks: tulips wilt, windows slam                  9  where does it go? down the drain... into the river
 *   2  indoors: a box seat, a bucket down the pipe        10 1858: the Thames stinks; Parliament's curtains
 *   3  buckets pile up                                    11 the brick sewer dug; through it; still in use
 *   4  the pan and the high cistern: pull, flush          12 congratulations: the whole house, flushing to the sewer
 *   5  the smell creeps back up the pipe
 *   6  the pipe bends into an S, water seals it
 *
 * Facts are in script.js; the places are world.js, on the kit's real.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { FACE, HOUSE, PIPE_Z, RIVER, SEAL_Y, SEWER, bucket, buildGarden, buildHouse, buildRain, buildRiver, wisps } from './world.js';
import { makeSky } from './real.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const H = HOUSE.x, R = RIVER.x;

/* -------------------------------------------------------------- the timing --- */

// Fast: almost no gaps; a beat after "fills up", "gets old fast" and "the Great Stink".
const clock = timeline(VOICE, { lead: 0.05, gap: 0.05, pauses: { 0: 0.15, 3: 0.15, 10: 0.2 } });
const { starts, C, E } = clock;
const END = clock.end + 0.5;
const FOLLOW_AT = END + 0.2;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.05 : 0)), END];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at && i < 13) shot = i; }); return shot; };

const T = {
  dig: C(0, 1), fills: C(0, 2), deeper: CUT[1], shed: C(1, 1), stinks: C(1, 2),
  indoors: CUT[2], pipe: C(2, 1), bucket: C(2, 2), buckets: CUT[3], old: C(3, 1),
  tank: CUT[4], pull: C(4, 1), godson: C(4, 2), smell: CUT[5], creeps: C(5, 1),
  bend: CUT[6], trapped: C(6, 1), blocks: C(6, 2), sbend: C(6, 3), y1775: C(6, 5),
  who: CUT[7], ball: CUT[8], rises: C(8, 1), lifts: C(8, 2), shuts: C(8, 3),
  where: CUT[9], river: C(9, 1), summer: CUT[10], thames: C(10, 1), parliament: C(10, 2), stink: C(10, 4),
  tunnels: CUT[11], away: C(11, 2), bazalgette: C(11, 3), miles: C(11, 4), today: C(11, 5), done: CUT[12],
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eef4ff',
  backdrop: ['#6fb0ea', '#d8ecf8'],
  envIntensity: 0.6,
  hemi: ['#eaf4ff', '#7a9a5a', 0.6],
  key: { color: '#fff3e0', intensity: 3.2, position: [30, 50, 40] },
  shadow: 30,
  lens: { focus: 10, aperture: 0.0005, maxblur: 0.003 },
  bloom: [0.12, 0.4, 1.0],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.16, aberration: 0, warmth: 0.02, saturation: 1.15, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.localClippingEnabled = true;
camera.near = 0.03;
camera.far = 1500;
camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKIES = {
  sunny: makeSky(renderer, { elevation: 42, azimuth: 150, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.3, seed: 3 }),
  rain: makeSky(renderer, { elevation: 30, azimuth: 150, turbidity: 9, rayleigh: 0.6, mie: 0.01, cover: 0.95, cloudTint: '#c9ced4', dark: 0.35, seed: 6 }),
  hot: makeSky(renderer, { elevation: 58, azimuth: 200, turbidity: 7, rayleigh: 0.8, mie: 0.012, cover: 0.08, cloudTint: '#fff4d8', seed: 8 }),
};
// colour, sun, hemisphere, environment, exposure
const LIGHT = { sunny: ['#fff3e0', 2.9, 0.5, 0.5, 0.78], rain: ['#d8dde2', 1.7, 0.9, 0.55, 0.9], hot: ['#ffe2a8', 3.2, 0.5, 0.45, 0.76], room: ['#fff3e0', 1.7, 0.45, 0.4, 0.72], sewer: ['#ffd9a8', 0.0, 0.05, 0.06, 1.15] };

/* ----------------------------------------------------------------- the world --- */

const clipping = [new THREE.Plane(new THREE.Vector3(0, 0, -1), PIPE_Z)];
const garden = buildGarden();
scene.add(garden);
const house = buildHouse(clipping);
scene.add(house);
const river = buildRiver();
scene.add(river);
const rain = buildRain();
scene.add(rain);
const smell = wisps(90);
scene.add(smell);
// The bucket that is poured, and the pile that grows of the ones that followed it.
const pour = bucket(true);
scene.add(pour);
const pile = Array.from({ length: 10 }, () => { const b = bucket(false); scene.add(b); return b; });
const PILE = [[0, 0, 0], [0.42, 0, 0], [0.84, 0, 0], [0.21, 0.31, 0], [0.63, 0.31, 0], [0.42, 0.62, 0], [0, 0, 0.42], [0.42, 0, 0.42], [0.21, 0.31, 0.42], [0.84, 0, 0.42]];
// A stream of water from the bucket's lip into the seat.
const streamMat = new THREE.MeshPhysicalMaterial({ color: '#9fd4f0', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.8, depthWrite: false });
const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 1, 16, 1, true), streamMat);
scene.add(stream);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Avenir Next', 'Futura', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffd23f', ORANGE = '#ff8a1e', BLUE = '#8fd8ff', GREEN = '#b6f06a';
const EDGE = '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 8px 18px rgba(0,0,0,.45)';
// Words one at a time, in the middle: each caption's words share its time by their length.
const WORDS = [];
LINES.forEach((line, i) => line.forEach((cap, k) => {
  const a = C(i, k), b = k + 1 < line.length ? C(i, k + 1) : E(i);
  const words = shown(cap).split(/\s+/).filter(Boolean);
  let hot = false;
  const parts = words.map((w) => { if (w.startsWith('*')) hot = true; const word = w.replace(/\*/g, ''); const isHot = hot; if (/\*[.,?!']*$/.test(w)) hot = false; return { word, hot: isHot }; });
  const total = parts.reduce((s, p) => s + p.word.length + 2, 0);
  let at = a;
  parts.forEach((p) => { const d = ((p.word.length + 2) / total) * (b - a); WORDS.push({ ...p, at, end: at + d }); at += d; });
}));
const word = el({ left: '60px', right: '60px', top: '900px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', fontSize: '84px', color: '#ffffff', textShadow: EDGE });
function showWord(t) {
  const w = WORDS.find((x) => t >= x.at && t < x.end + 0.06);
  word.textContent = w ? w.word : '';
  word.style.color = w && w.hot ? YELLOW : '#ffffff';
  const pop = w ? clamp(prog(t, w.at, w.at + 0.07)) : 0;
  word.style.transform = `scale(${0.85 + 0.15 * pop})`;
}
// Labels in the scene, beside the thing they name, following it on screen.
const labels = [];
function label(html, colour = ORANGE, size = 62) {
  const d = el({ left: '0', top: '0', fontFamily: FONT, fontWeight: '900', fontSize: `${size}px`, color: colour, whiteSpace: 'nowrap', opacity: '0', textShadow: EDGE }, over, html);
  labels.push(d);
  return d;
}
const L = {
  harington: label('Sir John Harington · 1590s', '#ffffff', 54), cistern: label('cistern', BLUE, 56),
  sbend: label('S-bend · 1775', YELLOW, 70), seal: label('water seal', BLUE, 56), smell: label('smell', GREEN, 56),
  ball: label('float', ORANGE, 58), valve: label('valve shuts', '#ffffff', 52),
  stink: label('The Great Stink · 1858', ORANGE, 62), lime: label('chloride of lime', '#ffffff', 52),
  sewer: label('Bazalgette\'s sewers', '#ffffff', 62), miles: label('1,100 miles', YELLOW, 70),
};
const v3 = new THREE.Vector3();
function place(d, at, from, t, dx = 0, dy = 0, until = Infinity) {
  if (t < from || t > until) { d.style.opacity = '0'; return; }
  v3.copy(at).project(camera);
  const half = d.offsetWidth / 2 + 20;
  let x = Math.min(1080 - 117 - half, Math.max(117 + half, (v3.x * 0.5 + 0.5) * 1080 + dx)), y = Math.min(1540, Math.max(260, (-v3.y * 0.5 + 0.5) * 1920 + dy));
  // Never over the word in the middle of the screen.
  if (y > 820 && y < 1080) y = y < 950 ? 780 : 1130;
  const pop = clamp(prog(t, from, from + 0.15));
  d.style.opacity = String(v3.z < 1 ? pop : 0);
  d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`;
}
// The question at the top for the first seconds (and so on the cover), while the story starts under it.
const hook = hookHeadline(over, [{ html: `What if you had to <span style="color:${YELLOW}">build a toilet?</span> 🚽`, at: 0.0, size: 84 }], { font: FONT, ink: '#14100c', fill: '#ffffff', fade: [2.6, 3.0] });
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
/** A quick eased swoop (0.5 s) from one framing to the next at `at`, each drifting as it holds. */
const SWOOP = 0.5;
const swoop = (t, at, from, to) => mix(from, to, smooth(clamp(prog(t, at, at + SWOOP))));
function sky(kind) {
  const s = SKIES[kind === 'room' || kind === 'sewer' ? 'sunny' : kind], [c, k, h, env, exp] = LIGHT[kind];
  scene.background = s.background; scene.environment = s.environment; scene.environmentIntensity = env;
  scene.backgroundIntensity = 0.45;
  light.color.set(c); light.intensity = k; hemi.intensity = h;
  light.position.copy(look).addScaledVector(kind === 'room' ? V(-0.75, 0.6, 0.35).normalize() : s.sun, 60);
  light.target.position.copy(look);
  renderer.toneMappingExposure = exp;
  scene.fog = kind === 'sewer' ? new THREE.Fog('#0a0806', 8, 40) : new THREE.Fog(kind === 'rain' ? '#a8b0b8' : kind === 'hot' ? '#e8dcc0' : '#cfe0ee', kind === 'hot' ? 60 : 80, kind === 'hot' ? 240 : 260);
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.0, 'whoosh', 0.16, { dur: 0.5 });
  for (let k = 0; k < 4; k++) say(T.dig + k * 0.22, 'thud', 0.14, { pitch: 0.8 + (k % 2) * 0.15 });
  say(T.fills - 0.1, 'rustle', 0.16, { dur: 2.4 });
  for (let k = 0; k < 5; k++) say(T.fills + 0.3 + k * 0.3, 'drip', 0.08, { pitch: 0.8 + k * 0.1 });
  for (let k = 0; k < 3; k++) say(T.deeper + k * 0.2, 'thud', 0.12, { pitch: 0.7 });
  say(T.shed + 0.35, 'thud', 0.24, { pitch: 0.6 }); say(T.shed + 0.4, 'creak', 0.1, { dur: 0.5 });
  say(T.stinks, 'buzz', 0.1, { dur: 2.2 }); say(T.stinks + 0.5, 'slap', 0.14); say(T.stinks + 0.75, 'slap', 0.1);
  say(T.bucket, 'splash', 0.18); say(T.bucket + 0.3, 'gurgle', 0.12, { dur: 1.0 });
  for (let k = 0; k < PILE.length; k++) say(T.buckets + 0.15 + k * 0.18, 'clack', 0.08, { pitch: 0.5 });
  say(T.tank + 0.2, 'thud', 0.14, { pitch: 1.4 });
  say(T.pull, 'click', 0.14); say(T.pull + 0.12, 'flush', 0.22, { dur: 2.0 });
  say(T.creeps, 'buzz', 0.05, { dur: 1.2, pitch: 0.9 });
  say(T.bend, 'creak', 0.12, { dur: 0.6 }); say(T.trapped, 'gurgle', 0.12, { dur: 0.6 });
  for (let k = 0; k < 4; k++) say(T.blocks + 0.1 + k * 0.22, 'pop', 0.08, { pitch: 1.4 });
  say(T.who, 'drip', 0.12); say(T.who + 0.5, 'drip', 0.08, { pitch: 1.2 });
  say(T.ball, 'gurgle', 0.1, { dur: 2.8, density: 6 });
  say(T.shuts, 'click', 0.16); say(T.shuts + 0.05, 'chime', 0.05, { pitch: 1568 });
  say(T.where + 0.1, 'gurgle', 0.12, { dur: 0.9 }); say(T.river, 'splash', 0.2); say(T.river + 0.2, 'gurgle', 0.12, { dur: 1.4 });
  say(T.thames, 'buzz', 0.08, { dur: 2.5 }); say(T.parliament + 0.3, 'drip', 0.08); say(T.parliament + 0.7, 'drip', 0.08, { pitch: 1.1 });
  say(T.stink, 'trombone', 0.12);
  for (let k = 0; k < 4; k++) say(T.tunnels + k * 0.16, 'clack', 0.1, { pitch: 0.6 });
  say(T.bazalgette, 'whoosh', 0.12, { dur: 1.0 }); say(T.miles, 'gurgle', 0.08, { dur: 2, density: 5 });
  say(T.done + 0.25, 'flush', 0.14, { dur: 1.8 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.done + 0.1 + k * 0.06, 'chime', 0.1, { pitch }));
}

/* -------------------------------------------------------------- the render --- */

const SHED = V(0, 2.0, 3.25), PAN = V(H + 0.6, 0.45, -1.6), CIST = V(H + 0.6, 2.4, -1.89);

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  labels.forEach((d) => { d.style.opacity = '0'; });
  rain.visible = false; pour.visible = false; stream.visible = false; pile.forEach((b) => { b.visible = false; });
  smell.drift(t, [], 0);
  house.flow(t, false); house.gush(0); house.pull(0); house.open(false); house.level(1, false);
  house.dug(shot >= 11);
  house.stage(shot >= 4 ? 1 : 0);
  house.bend(shot > 6 ? 1 : shot === 6 ? smooth(clamp(prog(t, T.bend + 0.1, T.bend + 0.9))) : 0);
  house.seal(shot > 6 ? 1 : shot === 6 ? smooth(clamp(prog(t, T.trapped, T.trapped + 0.6))) : 0);
  garden.buzz(t, false);
  river.flow(t); river.boats(t); river.buzz(t, null); river.soak(t, 0);
  house.sewage.material.normalMap.offset.set(0, t * 0.4);
  let view, weather = 'sunny';

  if (shot <= 1) {
    // The garden: dig, rain, the pit, the privy, the stink.
    const dig = shot === 0 ? clamp(prog(t, T.dig, T.dig + 1.0)) : 1 + smooth(clamp(prog(t, T.deeper, T.deeper + 0.9)));
    garden.dig(dig);
    garden.flood(shot === 0 ? smooth(clamp(prog(t, T.fills + 0.1, T.fills + 1.4))) : 0);
    const drop = shot === 1 ? clamp(prog(t, T.shed, T.shed + 0.35)) : 0;
    garden.shed(drop * drop, drop >= 1);
    const stink = shot === 1 ? smooth(clamp(prog(t, T.stinks, T.stinks + 1.2))) : 0;
    garden.wilt(stink); garden.slam(stink > 0 ? clamp(prog(t, T.stinks + 0.4, T.stinks + 0.6)) : 0);
    garden.flap(t);
    garden.buzz(t, shot === 1 && t > T.shed + 0.3);
    if (shot === 0 && t > T.fills) { weather = 'rain'; rain.visible = true; rain.fall(t, [0, 2]); }
    if (stink > 0) smell.drift(t, [{ count: 60, life: 2.6, size: 0.9, at: (s, it) => V(SHED.x + it.side * 7 * s, 1.2 + s * 3 + it.k, SHED.z - 1 - s * 9 * it.k) }], stink);
    view = shot === 0
      ? push(t, 0, CUT[1], [3.0, 2.3, 10.6, 0, 0.1, 1.8, 34], [2.1, 1.7, 8.8, 0, -0.1, 2.3, 34])
      : swoop(t, T.stinks, push(t, CUT[1], T.stinks, [3.0, 2.3, 11.2, 0, 0.6, 2.4, 34], [2.7, 2.2, 10.6, 0, 0.7, 2.4, 34]), [5.2, 6.4, 15.5, -0.6, 1.6, -2.2, 34]);
  } else if (shot <= 4) {
    // Indoors: the box seat and the bucket, the pile of buckets; then the pan and the cistern, and the flush.
    weather = 'room';
    if (shot === 2) {
      const tip = smooth(clamp(prog(t, T.pipe, T.bucket + 0.2)));
      pour.visible = true;
      pour.position.set(H + 0.95 - tip * 0.15, 0.65 + tip * 0.15, -1.75);
      pour.rotation.set(0, 0, tip * 1.9);
      pour.water.visible = tip < 0.6;
      const flowing = t > T.bucket - 0.1 && t < T.bucket + 1.2;
      if (flowing) { stream.visible = true; const top = V(H + 0.68, 0.72, -1.75), bottom = V(H + 0.6, 0.45, -1.8); stream.position.copy(top).add(bottom).multiplyScalar(0.5); stream.scale.set(1, top.distanceTo(bottom), 1); stream.rotation.set(0, 0, 0.3); }
      house.flow(t, t > T.bucket && t < T.bucket + 2.4, { speed: 1.2 });
    }
    if (shot === 3) {
      PILE.forEach(([x, y, z], k) => {
        const at = T.buckets + 0.1 + k * 0.18, p = clamp(prog(t, at, at + 0.22));
        pile[k].visible = p > 0;
        pile[k].position.set(H + 1.45 + x * 0.9, y + (1 - p * p) * 2.5, -1.75 + z * 0.9);
        pile[k].rotation.set(0, k * 0.7, Math.sin(k) * 0.05);
      });
    }
    if (shot === 4) {
      const pull = clamp(prog(t, T.pull, T.pull + 0.15)) - clamp(prog(t, T.pull + 0.5, T.pull + 0.7));
      house.pull(pull);
      const gush = clamp(prog(t, T.pull + 0.1, T.pull + 0.3)) * (1 - clamp(prog(t, T.pull + 1.6, T.pull + 2.2)));
      house.gush(gush);
      house.level(1 - clamp(prog(t, T.pull + 0.1, T.pull + 1.4)), false);
      house.flow(t, gush > 0.2, { speed: 1.4 });
      place(L.harington, V(H + 0.6, 2.95, -1.9), T.godson, t, 0, -40);
    }
    view = shot === 4
      ? swoop(t, CUT[4], [H + 1.0, 1.4, FACE + 7.6, H + 0.6, -0.5, -1.0, 34], push(t, CUT[4] + SWOOP, CUT[5], [H + 1.6, 1.55, FACE + 4.3, H + 0.6, 1.35, -1.6, 34], [H + 1.45, 1.5, FACE + 3.9, H + 0.6, 1.35, -1.6, 34]))
      : push(t, CUT[2], CUT[4], [H + 1.1, 1.5, FACE + 8.2, H + 0.6, -0.5, -1.0, 34], [H + 1.0, 1.4, FACE + 7.6, H + 0.6, -0.5, -1.0, 34]);
  } else if (shot <= 6) {
    // Under the floor: the smell up the pipe; the S-bend and its water stopping it.
    weather = 'room';
    const curve = house.curve;
    if (shot === 5) {
      smell.drift(t, [
        { count: 26, life: 1.6, size: 0.16, at: (s) => curve.getPoint(1 - s).setZ(PIPE_Z - 0.02).add(HOUSE) },
        { count: 14, life: 2.0, size: 0.5, at: (s, it) => V(PAN.x + it.side * 0.3 * s, PAN.y + s * 1.6, PAN.z + 0.2 * it.k) },
      ], clamp(prog(t, T.smell + 0.1, T.smell + 0.6)));
      place(L.smell, curve.getPoint(0.75).add(HOUSE), T.creeps, t, 140, 0);
    } else {
      const sealed = t > T.blocks;
      smell.drift(t, [{ count: 30, life: 1.4, size: 0.15, at: (s) => curve.getPoint(1 - s * 0.42).setZ(PIPE_Z - 0.02).add(HOUSE), fade: (s) => (sealed ? 1 - smooth(clamp((s - 0.7) / 0.3)) : 1) }], 1);
      place(L.seal, V(H + 0.88, SEAL_Y - 0.4, PIPE_Z), T.trapped + 0.3, t, 0, 60);
      place(L.sbend, V(H + 1.0, -0.6, PIPE_Z), T.sbend, t, 0, -90);
    }
    view = shot === 5
      ? swoop(t, CUT[5], [H + 1.45, 1.5, FACE + 3.9, H + 0.6, 1.35, -1.6, 34], [H + 1.0, -1.15, FACE + 3.7, H + 0.95, -1.3, PIPE_Z, 34])
      : push(t, CUT[6], CUT[7], [H + 1.0, -1.15, FACE + 3.7, H + 0.95, -1.3, PIPE_Z, 34], [H + 0.98, -1.1, FACE + 3.1, H + 0.95, -1.2, PIPE_Z, 34]);
  } else if (shot <= 8) {
    // The cistern opened up: empty, then the water rising, the ball with it, until the valve shuts.
    weather = 'room';
    house.open(true);
    if (shot === 7) house.level(0.04, false);
    else {
      const p = smooth(clamp(prog(t, T.ball + 0.2, T.shuts + 0.1)));
      house.level(0.04 + 0.96 * p, t < T.shuts + 0.1);
      place(L.ball, V(CIST.x + 0.15, CIST.y - 0.05, CIST.z), T.ball + 0.2, t, 0, 120);
      place(L.valve, V(CIST.x - 0.23, CIST.y + 0.2, CIST.z), T.shuts, t, 0, -110);
    }
    view = shot === 7
      ? swoop(t, CUT[7], [H + 0.98, -1.1, FACE + 3.1, H + 0.95, -1.2, PIPE_Z, 34], [H + 0.72, 2.5, CIST.z + 3.3, CIST.x, CIST.y - 0.02, CIST.z, 30])
      : push(t, CUT[8], CUT[9], [H + 0.72, 2.5, CIST.z + 3.3, CIST.x, CIST.y - 0.02, CIST.z, 30], [H + 0.7, 2.48, CIST.z + 2.9, CIST.x, CIST.y - 0.02, CIST.z, 30]);
  } else if (shot === 9 && t < T.river) {
    // Down the drain, out of the cellar floor... to where?
    weather = 'room';
    house.flow(t, true, { from: 0.6, to: 1, speed: 1.5, n: 12 });
    view = swoop(t, CUT[9], [H + 0.7, 2.48, CIST.z + 2.9, CIST.x, CIST.y - 0.02, CIST.z, 30], push(t, CUT[9] + SWOOP, T.river, [H + 3.2, -1.6, FACE + 21, H + 0.9, -3.6, -1, 34], [H + 3.0, -2.2, FACE + 20, H + 1.0, -4.6, -1, 34]));
  } else if (shot <= 10) {
    // The Thames in 1858: the outfall pouring in; the stink rising off the water; Parliament's curtains.
    weather = 'hot';
    river.gush(true);
    const close = river.CLOSE;
    if (shot === 9) {
      view = push(t, T.river, CUT[10], [R + 3.6, 1.9, 18.0, R, 0.8, 25, 34], [R + 3.2, 1.8, 18.8, R, 0.8, 25, 34]);
      smell.drift(t, [{ count: 30, life: 2.4, size: 1.4, at: (s, it) => V(R + it.side * 3, 0.6 + s * 4, 22 - s * 4 * it.k) }], clamp(prog(t, T.river + 0.3, T.river + 1)));
    } else {
      const atWindow = t > T.parliament;
      const soak = smooth(clamp(prog(t, T.parliament + 0.6, T.parliament + 2.0)));
      river.soak(t, soak);
      river.buzz(t, atWindow ? V(close.x - R + 0.9, close.y + 2.4 , close.z + 1.2) : V(10, 3, 0));
      smell.drift(t, [{ count: 50, life: 3.2, size: 3, at: (s, it) => V(R + it.side * 40, 0.5 + s * 7, -6 - it.k * 30) }], atWindow ? 0 : 0.8);
      if (atWindow) place(L.lime, V(close.x, close.y + 0.6, close.z), T.parliament + 0.8, t, 0, 0);
      place(L.stink, atWindow ? V(close.x, close.y + 4.6, close.z) : V(R + 10, 18, -52), T.stink, t);
      view = swoop(t, T.parliament, push(t, CUT[10], T.parliament, [R + 4, 5.5, 22, R + 14, 9, -50, 34], [R + 5, 5, 18, R + 16, 9, -50, 34]), push(t, T.parliament + SWOOP, CUT[11], [close.x + 0.25, close.y + 2.0, close.z + 6.2, close.x, close.y + 1.9, close.z, 34], [close.x + 0.2, close.y + 1.95, close.z + 5.7, close.x, close.y + 1.9, close.z, 34]));
    }
  } else if (shot === 11) {
    // The sewer dug under the house; then down it, the lamps going by, the flow under us.
    const inside = t > T.bazalgette;
    weather = inside ? 'sewer' : 'room';
    house.flow(t, true, { from: 0.7, to: 1, speed: 1.2, n: 10 });
    house.dug(t > T.tunnels + 0.25);
    const wide = [H + 3.2, -1.6, FACE + 23, H + 0.7, -3.4, -1, 34];
    const mouth = [H + SEWER.x + 0.05, SEWER.y + 0.15, FACE + 1.6, H + SEWER.x, SEWER.y - 0.05, FACE - 6, 40];
    // Held on the section as the sewer appears, then closing in on its mouth to go in.
    if (!inside) view = push(t, T.tunnels + 0.6, T.bazalgette, wide, [H + 2.0, SEWER.y + 1.6, FACE + 9.5, H + SEWER.x, SEWER.y - 0.2, -1, 34]);
    else {
      const go = smooth(clamp(prog(t, T.bazalgette, CUT[12] + 0.2)));
      const into = clamp(prog(t, T.bazalgette, T.bazalgette + 0.6));
      const z = FACE + 1.6 - go * 38;
      const inTunnel = [H + SEWER.x + 0.05, SEWER.y + 0.15, z, H + SEWER.x, SEWER.y - 0.05, z - 6, 40];
      view = into < 1 ? mix([H + 2.0, SEWER.y + 1.6, FACE + 9.5, H + SEWER.x, SEWER.y - 0.2, -1, 34], mouth, smooth(into)) : inTunnel;
      place(L.sewer, V(H + SEWER.x, SEWER.y + 0.9, z - 5), T.bazalgette + 0.3, t, 0, -120, T.miles);
      place(L.miles, V(H + SEWER.x, SEWER.y + 0.9, z - 5), T.miles, t, 0, -120);
    }
  } else {
    // The whole house, in the sun: the pan flushes, and the water runs down to the sewer.
    weather = 'room';
    house.pull(clamp(prog(t, T.done + 0.2, T.done + 0.35)) - clamp(prog(t, T.done + 0.7, T.done + 0.9)));
    const gush = clamp(prog(t, T.done + 0.3, T.done + 0.5)) * (1 - clamp(prog(t, T.done + 1.8, T.done + 2.4)));
    house.gush(gush);
    house.flow(t, t > T.done + 0.4, { speed: 0.9, n: 30 });
    view = push(t, T.done, DURATION, [H + 3.4, -1.0, FACE + 21.5, H + 0.7, -3.0, -1, 34], [H + 3.0, -1.1, FACE + 20.5, H + 0.7, -3.0, -1, 34]);
  }
  aim(view);
  sky(weather);

  /* The words. */
  hook.update(t);
  showWord(t);
  tagline.style.opacity = String(shot >= 12 ? clamp(prog(t, T.done + 0.3, T.done + 0.5)) : 0);
  follow.update(t, shot >= 12 ? FOLLOW_AT : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // A café trio, bright and bouncing, near the voice as in the reference.
  music: { mood: 'cafe', seed: 1858, level: 1.6, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[4], kind: 'statement' }, { start: CUT[4], end: CUT[9], kind: 'device' }, { start: CUT[9], end: CUT[12], kind: 'statement' }, { start: CUT[12], end: DURATION, kind: 'end' }] },
  info: { cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Avenir Next"') },
});
