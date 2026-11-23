/*
 * What if you had to build a lighthouse in the sea? The Eddystone, off Plymouth: three towers on one rock, each
 * fixing what killed the last, told in the build-it-from-scratch style (one word at a time mid-screen, names and
 * numbers beside the thing), and shot for beauty: a real sea in golden light, a sunset, a storm at night, a fire,
 * a candlelit desk, and Plymouth Hoe in the sun. The camera holds or drifts while a line is spoken and swoops
 * (about half a second) only to the next thing spoken about; hard cuts only between places.
 *
 *   0  a ship sails onto the rock: put a light on it      7  the rock bare again; a ghostly oak; Smeaton's tower
 *   1  1698: Winstanley's tower rises, decorated              rises into its shape
 *   2  sunset round its galleries; the sky turns          8  one course of granite, dovetailed, lowered in
 *   3  1703: the Great Storm takes it                     9  1759: the 24 candles lit; storms break over it
 *   4  Rudyerd's tower: stone inside, wood outside;       10 cracks open in the rock under it
 *      the sun goes round and round                       11 Plymouth Hoe: the red and white tower, the camera
 *   5  night: the lantern roof catches fire                  climbing it
 *   6  the lead drips; Dr Spry's desk, the lump on        12 congratulations: the Hoe and the Sound
 *      his scales
 *
 * Facts are in script.js; the places are world.js, on the kit's real.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { BASE_Y, DESK, HOE, JIGSAW, SMEATON_H, buildDesk, buildFire, buildHoe, buildJigsaw, buildOak, buildOcean, buildRain, buildRock, buildRudyerd, buildShip, buildSmeaton, buildSpray, buildWinstanley } from './world.js';
import { makeSky } from './real.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Quick: almost no gaps; a beat after "Winstanley with it", "in his stomach" and "before the lighthouse did".
const clock = timeline(VOICE, { lead: 0.05, gap: 0.05, pauses: { 3: 0.25, 6: 0.2, 10: 0.2 } });
const { starts, C, E } = clock;
// The story ends with "You built a lighthouse"; the question to the viewer follows, over the follow button.
const END = E(QUESTION.line - 1) + 0.3;
const FOLLOW_AT = END + 0.2;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.3);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.05 : 0)), END];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at && i < 13) shot = i; }); return shot; };

const T = {
  smash: C(0, 0) + 0.9, light: C(0, 2),
  y1698: CUT[1], showman: C(1, 1), tower: C(1, 2), fancy: C(1, 3),
  proud: CUT[2], wished: C(2, 1), storm: C(2, 2),
  y1703: CUT[3], wish: C(3, 1), took: C(3, 2), withIt: C(3, 3),
  heavier: CUT[4], wooden: C(4, 1), stone: C(4, 2), fifty: C(4, 3),
  fire: CUT[5], roof: C(5, 1),
  keeper: CUT[6], looked: C(6, 1), lead: C(6, 2), doctor: C(6, 3), stomach: C(6, 4),
  smeaton: CUT[7], copies: C(7, 1), oak: C(7, 2), wide: C(7, 3), narrow: C(7, 4),
  block: CUT[8], lock: C(8, 1), jigsaw: C(8, 2), cement: C(8, 3),
  y1759: CUT[9], candles: C(9, 1), budge: C(9, 2), years: C(9, 3),
  end: CUT[10], rock: C(10, 1), before: C(10, 2),
  apart: CUT[11], hoe: C(11, 1), climb: C(11, 2), done: CUT[12],
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eef4ff',
  backdrop: ['#6fb0ea', '#d8ecf8'],
  envIntensity: 0.6,
  hemi: ['#eaf4ff', '#3a5a6a', 0.5],
  key: { color: '#fff1dc', intensity: 3, position: [-30, 40, 30] },
  shadow: 30,
  lens: { focus: 40, aperture: 0.0004, maxblur: 0.003 },
  bloom: [0.14, 0.45, 0.95],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.2, aberration: 0, warmth: 0.03, saturation: 1.15, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.8;
renderer.localClippingEnabled = true;
camera.near = 0.05;
camera.far = 3000;
camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKIES = {
  golden: makeSky(renderer, { elevation: 9, azimuth: 250, turbidity: 3.5, rayleigh: 1.6, mie: 0.006, cover: 0.35, cloudTint: '#ffe2c0', seed: 3 }),
  sunset: makeSky(renderer, { elevation: 1.5, azimuth: 255, turbidity: 6, rayleigh: 2.6, mie: 0.012, cover: 0.45, cloudTint: '#ffb48a', seed: 5 }),
  storm: makeSky(renderer, { elevation: -3, azimuth: 200, turbidity: 12, rayleigh: 0.4, mie: 0.02, cover: 1, cloudTint: '#5a6470', dark: 0.75, seed: 7 }),
  night: makeSky(renderer, { elevation: -6, azimuth: 160, turbidity: 2, rayleigh: 2.8, mie: 0.003, cover: 0.25, cloudTint: '#28324a', dark: 0.65, seed: 11 }),
  day: makeSky(renderer, { elevation: 40, azimuth: 160, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.32, seed: 13 }),
  dusk: makeSky(renderer, { elevation: 4, azimuth: 240, turbidity: 4, rayleigh: 2.2, mie: 0.008, cover: 0.4, cloudTint: '#ffc8a8', seed: 17 }),
};
// colour, sun, hemisphere, environment, exposure, sea colour, background
const LIGHT = {
  golden: ['#ffd29a', 3.2, 0.45, 0.6, 0.78, '#0d3a4c', 0.55],
  sunset: ['#ff9a5a', 2.6, 0.35, 0.65, 0.82, '#1a3040', 0.6],
  storm: ['#8a9aaa', 0.7, 0.35, 0.35, 0.95, '#14242c', 0.5],
  night: ['#7f9cd8', 0.35, 0.18, 0.25, 1.0, '#0a1a28', 0.45],
  day: ['#fff3e0', 2.7, 0.45, 0.42, 0.68, '#0a3448', 0.45],
  dusk: ['#ffb070', 2.4, 0.4, 0.6, 0.82, '#162e40', 0.6],
  desk: ['#ffb060', 0.0, 0.14, 0.05, 0.85, '#000000', 0.0],
};

/* ----------------------------------------------------------------- the world --- */

const clipping = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 1000)];
const ocean = buildOcean();
scene.add(ocean);
const rock = buildRock();
scene.add(rock);
const winstanley = buildWinstanley();
scene.add(winstanley);
const rudyerd = buildRudyerd(clipping);
scene.add(rudyerd);
const smeaton = buildSmeaton();
scene.add(smeaton);
const oak = buildOak();
scene.add(oak);
const ship = buildShip();
scene.add(ship);
const jigsaw = buildJigsaw();
scene.add(jigsaw);
const desk = buildDesk();
scene.add(desk);
const hoe = buildHoe();
scene.add(hoe);
const rain = buildRain();
scene.add(rain);
const spray = buildSpray();
scene.add(spray);
const fire = buildFire();
scene.add(fire);
// A wash of water over the course of granite, for "sets underwater".
const wash = new THREE.Mesh(new THREE.CircleGeometry(4.2, 64).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#2a6a7a', roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.55, normalMap: ocean.material.normalMap }));
wash.position.copy(JIGSAW);
scene.add(wash);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Avenir Next', 'Futura', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffd23f', ORANGE = '#ff8a1e', BLUE = '#8fd8ff';
const EDGE = '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 8px 18px rgba(0,0,0,.45)';
const WORDS = [];
LINES.forEach((line, i) => i !== QUESTION.line && line.forEach((cap, k) => {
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
const labels = [];
function label(html, colour = ORANGE, size = 62) {
  const d = el({ left: '0', top: '0', fontFamily: FONT, fontWeight: '900', fontSize: `${size}px`, color: colour, whiteSpace: 'nowrap', opacity: '0', textShadow: EDGE }, over, html);
  labels.push(d);
  return d;
}
const L = {
  winstanley: label('Henry Winstanley · 1698', '#ffffff', 56), storm: label('The Great Storm · 1703', ORANGE, 62),
  rudyerd: label('stone inside', '#ffffff', 56), wood: label('wood outside', YELLOW, 56),
  keeper: label('Henry Hall, 94', '#ffffff', 58), lead: label('≈ 200 g of lead', ORANGE, 64),
  smeaton: label('John Smeaton', '#ffffff', 60), dovetail: label('dovetailed granite', '#ffffff', 58),
  candles: label('24 candles', YELLOW, 66), years: label('120+ years', ORANGE, 70),
  hoe: label('Smeaton\'s Tower · Plymouth Hoe', '#ffffff', 50),
};
const v3 = new THREE.Vector3();
function place(d, at, from, t, dx = 0, dy = 0, until = Infinity) {
  if (t < from || t > until) { d.style.opacity = '0'; return; }
  v3.copy(at).project(camera);
  const half = d.offsetWidth / 2 + 20;
  let x = Math.min(1080 - 117 - half, Math.max(117 + half, (v3.x * 0.5 + 0.5) * 1080 + dx)), y = Math.min(1540, Math.max(260, (-v3.y * 0.5 + 0.5) * 1920 + dy));
  if (y > 820 && y < 1080) y = y < 950 ? 780 : 1130;
  const pop = clamp(prog(t, from, from + 0.15));
  d.style.opacity = String(v3.z < 1 ? pop : 0);
  d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`;
}
const hook = hookHeadline(over, [{ html: `What if you had to build a <span style="color:${YELLOW}">lighthouse in the sea?</span> 🌊`, at: 0.0, size: 80 }], { font: FONT, ink: '#14100c', fill: '#ffffff', fade: [2.6, 3.0] });
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
// The question, under the button, as the narrator asks it.
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '900', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: EDGE }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
const push = (t, a, b, from, to) => mix(from, to, smooth(clamp(prog(t, a, b))));
const SWOOP = 0.55;
const swoop = (t, at, from, to) => mix(from, to, smooth(clamp(prog(t, at, at + SWOOP))));
/** An orbit about the rock: angle (radians, 0 = from +z), distance, camera height, look height. */
const orbit = (a, d, h, ly, fov = 34, cx = 0, cz = 0) => [cx + Math.sin(a) * d, h, cz + Math.cos(a) * d, cx, ly, cz, fov];
let sunTurn = null;
function sky(kind) {
  const s = SKIES[kind === 'desk' ? 'night' : kind], [c, k, h, env, exp, sea, bg] = LIGHT[kind];
  scene.background = kind === 'desk' ? new THREE.Color('#050302') : s.background;
  scene.environment = s.environment; scene.environmentIntensity = env;
  scene.backgroundIntensity = bg;
  light.color.set(c); light.intensity = k; hemi.intensity = h;
  const dir = sunTurn ?? (kind === 'night' || kind === 'storm' ? V(-0.4, 0.8, 0.45).normalize() : s.sun.clone());
  if (dir.y < 0.12) dir.y = 0.12;
  light.position.copy(look).addScaledVector(dir.normalize(), 120);
  light.target.position.copy(look);
  renderer.toneMappingExposure = exp;
  scene.fog = kind === 'storm' ? new THREE.Fog('#3a444c', 30, 220) : kind === 'night' ? new THREE.Fog('#0a1220', 60, 400) : kind === 'desk' ? null : new THREE.Fog(kind === 'sunset' || kind === 'dusk' ? '#e8b898' : kind === 'golden' ? '#f0d8b8' : '#cfe0ee', 160, 900);
  return sea;
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.0, 'whoosh', 0.16, { dur: 0.6 }); say(0.0, 'rustle', 0.08, { dur: 3 });
  say(T.smash, 'thud', 0.3, { pitch: 0.5 }); say(T.smash + 0.05, 'creak', 0.16, { dur: 0.8 }); say(T.smash + 0.1, 'splash', 0.16);
  say(T.light, 'chime', 0.08, { pitch: 1318.5 });
  for (let k = 0; k < 10; k++) say(T.y1698 + 0.2 + k * 0.28, 'clack', 0.08, { pitch: 0.6 + (k % 3) * 0.1 });
  say(T.fancy, 'chime', 0.06, { pitch: 1568 }); say(T.fancy + 0.12, 'chime', 0.05, { pitch: 2093 });
  say(T.storm, 'whoosh', 0.2, { dur: 2.2 });
  say(T.y1703, 'thud', 0.28, { pitch: 0.35 }); say(T.y1703 + 0.2, 'rustle', 0.12, { dur: 4 });
  say(T.took, 'creak', 0.2, { dur: 1.0 }); say(T.took + 0.15, 'splash', 0.24); say(T.took + 0.3, 'thud', 0.2, { pitch: 0.4 });
  say(T.withIt + 0.6, 'thud', 0.16, { pitch: 0.3 });
  for (let k = 0; k < 8; k++) say(T.heavier + 0.15 + k * 0.3, 'thud', 0.1, { pitch: 0.7 + (k % 2) * 0.2 });
  say(T.fifty, 'whoosh', 0.1, { dur: 1.6 });
  say(T.roof, 'rustle', 0.2, { dur: 3.2 }); say(T.roof + 0.1, 'whoosh', 0.14, { dur: 0.8 });
  say(T.lead, 'drip', 0.12, { pitch: 0.5 }); say(T.lead + 0.35, 'drip', 0.1, { pitch: 0.45 });
  say(T.stomach + 0.2, 'mallet', 0.12, { pitch: 196 });
  say(T.oak, 'chime', 0.06, { pitch: 1046.5 });
  for (let k = 0; k < 8; k++) say(T.wide + k * 0.22, 'clack', 0.08, { pitch: 0.5 });
  for (let k = 0; k < 9; k++) say(T.block + 0.2 + k * 0.32, 'thud', 0.12, { pitch: 0.9 });
  say(T.cement, 'splash', 0.1); say(T.cement + 0.1, 'gurgle', 0.06, { dur: 0.8 });
  [1046.5, 1318.5, 1568, 2093].forEach((pitch, k) => say(T.candles + 0.1 + k * 0.12, 'chime', 0.06, { pitch }));
  for (let k = 0; k < 3; k++) say(T.budge + k * 0.7, 'splash', 0.12);
  say(T.rock, 'creak', 0.18, { dur: 1.2 }); say(T.before, 'glass', 0.06, { pitch: 0.6 });
  say(T.apart, 'whoosh', 0.12, { dur: 0.6 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.done + 0.1 + k * 0.06, 'chime', 0.1, { pitch }));
}

/* -------------------------------------------------------------- the render --- */

const LANTERN_W = V(0, BASE_Y + 17.35 + 1.3, 0), LANTERN_R = V(0, BASE_Y + 20.25 + 1.1, 0), LANTERN_S = V(0, BASE_Y + SMEATON_H + 1.8, 0);

function render(t) {
  // A still asked for past the end is the cover: Winstanley's finished tower in the golden light, under the headline.
  const coverStill = t >= DURATION + 1;
  if (coverStill) t = T.fancy + 1.3;
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  labels.forEach((d) => { d.style.opacity = '0'; });
  // What stands on the rock when.
  winstanley.visible = shot >= 1 && shot <= 3;
  rudyerd.visible = shot >= 4 && shot <= 6;
  smeaton.visible = shot >= 7 && shot <= 10;
  oak.fade(0); ship.visible = false; rain.visible = false; fire.burn(t, LANTERN_R, 0, 0); fire.drip(t, LANTERN_R, 0, 0);
  spray.burst(t, V(0, -50, 0), { amount: 0 });
  winstanley.lan.light(0); rudyerd.lan.light(0); smeaton.lan.light(0);
  clipping[0].constant = 1000;
  sunTurn = null;
  let view, mood = 'golden', waves = { height: 0.7, chop: 0.7, foam: 0.6 }, surf = 1, at = 'sea';

  if (shot === 0) {
    // The ship comes on under full sail and strikes; then a light for the rock.
    ship.visible = true;
    const x = lerp(34, 13.5, smooth(clamp(prog(t, 0, T.smash))));
    const hit = clamp(prog(t, T.smash, T.smash + 0.6));
    ship.position.set(x, -0.6 - hit * 0.8 + ocean.heightAt(x, 2, t + 10, 0.7) * 0.4, 3 + hit * 0.6);
    ship.rotation.set(Math.sin(t * 0.9) * 0.03 + hit * 0.18, Math.PI + 0.12, Math.sin(t * 0.7) * 0.025 - hit * 0.12);
    if (t > T.smash) spray.burst(t - T.smash, V(13, 0.5, 3), { height: 10, spread: 7, period: 3, amount: 1 - clamp(prog(t, T.smash + 1.4, T.smash + 2)) });
    view = push(t, 0, CUT[1], [-34, 5.5, 42, 14, 5, 0, 34], [-27, 4.5, 33, 12, 4.5, 0, 34]);
  } else if (shot <= 2) {
    // Winstanley's tower going up in a golden morning; then round its galleries at sunset, the sky turning.
    winstanley.build(shot === 1 ? smooth(clamp(prog(t, T.y1698 + 0.1, T.fancy + 0.9))) : 1);
    if (shot === 1) {
      mood = 'golden';
      winstanley.lan.light(0.4, t);
      view = push(t, CUT[1], CUT[2], orbit(-0.55, 58, 9, 13), orbit(-0.35, 54, 10, 13.5));
      place(L.winstanley, V(0, BASE_Y + 27, 0), T.showman, t, 0, -40);
    } else {
      const stormy = smooth(clamp(prog(t, T.storm, T.storm + 1.2)));
      mood = stormy > 0.5 ? 'storm' : 'sunset';
      waves = { height: 0.7 + stormy * 1.6, chop: 0.75 + stormy * 0.2, foam: 0.6 - stormy * 0.25 };
      winstanley.lan.light(1 - stormy * 0.5, t);
      view = swoop(t, CUT[2], orbit(-0.35, 54, 10, 13.5), push(t, CUT[2] + SWOOP, CUT[3], orbit(0.5, 22, BASE_Y + 15, BASE_Y + 15.5), orbit(0.75, 21, BASE_Y + 14, BASE_Y + 15.5)));
      if (stormy > 0) { rain.visible = true; rain.fall(t, camera.position.x * 0.5, camera.position.z * 0.5); }
    }
  } else if (shot === 3) {
    // The Great Storm, at night: the waves climbing the tower, and then it is gone.
    mood = 'storm';
    waves = { height: 2.4, chop: 0.95, foam: 0.35 };
    surf = 2;
    rain.visible = true; rain.fall(t, 0, 10);
    const gone = clamp(prog(t, T.took + 0.1, T.took + 1.6));
    winstanley.build(1);
    if (gone > 0) winstanley.wreck(gone);
    winstanley.lan.light(gone > 0 ? 0 : 0.6, t);
    spray.burst(t, V(-2, 1, 4), { height: 18 + gone * 10, spread: 9, period: 1.9, amount: 0.6 });
    // Lightning: two quick flashes.
    const flash = [T.y1703 + 0.2, T.wish + 0.3, T.took].some((f) => t > f && t < f + 0.12) ? 1 : 0;
    view = push(t, CUT[3], CUT[4], orbit(0.3, 62, 7, 12), orbit(0.22, 56, 6, 11));
    place(L.storm, V(0, BASE_Y + 31, 0), T.y1703 + 0.1, t, 0, -20);
    aim(view);
    sky(mood);
    if (flash) { light.intensity = 3.5; scene.environmentIntensity = 0.7; }
  } else if (shot === 4) {
    // Rudyerd's: stone inside (cut away at first), timber over it; then the sun round and round.
    mood = 'day';
    const up = smooth(clamp(prog(t, T.heavier + 0.1, T.stone + 0.6)));
    rudyerd.build(up);
    if (t < T.fifty) clipping[0].constant = 0;
    else { const spin = (t - T.fifty) * 3.2; sunTurn = V(Math.sin(spin), 0.55 + Math.sin(spin * 0.5) * 0.2, Math.cos(spin)); }
    view = t < T.fifty
      ? push(t, CUT[4], T.fifty, orbit(0, 52, 9, 12), orbit(0.08, 46, 9, 12))
      : swoop(t, T.fifty, orbit(0.08, 46, 9, 12), push(t, T.fifty + SWOOP, CUT[5], orbit(-0.6, 62, 6, 13), orbit(-0.4, 60, 6, 13)));
    place(L.rudyerd, V(-2, BASE_Y + 5, 2.5), T.stone, t, 0, 0, T.fifty);
    place(L.wood, V(2.4, BASE_Y + 14, 0), T.wooden, t, 0, 0, T.fifty);
  } else if (shot <= 6 && !(shot === 6 && t >= T.doctor)) {
    // Night; the candles set the lantern roof alight; the lead running off it.
    mood = 'night';
    rudyerd.build(1);
    rudyerd.lan.light(1, t);
    const burning = clamp(prog(t, T.roof, T.roof + 0.8));
    const roofTop = V(0, BASE_Y + 20.25 + 2.6, 0);
    fire.burn(t, roofTop, 1.2, burning);
    fire.drip(t, V(0, BASE_Y + 20.25 + 2.3, 0), 1.3, shot === 6 ? 1 : 0, 3.2);
    view = shot === 5
      ? swoop(t, CUT[5], orbit(-0.4, 60, 6, 13), push(t, CUT[5] + SWOOP, CUT[6], orbit(-0.2, 40, BASE_Y + 12, BASE_Y + 18), orbit(-0.1, 36, BASE_Y + 14, BASE_Y + 19)))
      : swoop(t, CUT[6], orbit(-0.1, 36, BASE_Y + 14, BASE_Y + 19), push(t, CUT[6] + SWOOP, T.doctor, orbit(0.1, 11, BASE_Y + 20, BASE_Y + 22), orbit(0.18, 10, BASE_Y + 20.4, BASE_Y + 22.2)));
    if (shot === 6) place(L.keeper, V(0, BASE_Y + 20.5, 0), T.keeper + 0.1, t, 0, 140);
  } else if (shot === 6) {
    // Dr Spry's desk: the casebook, the scales, the lead.
    at = 'desk'; mood = 'desk';
    desk.flicker(t);
    const D = DESK;
    view = swoop(t, T.stomach - 0.1, push(t, T.doctor, T.stomach, [D.x + 0.15, D.y + 2.5, D.z + 1.7, D.x + 0.05, D.y + 0.85, D.z - 0.05, 34], [D.x + 0.15, D.y + 2.3, D.z + 1.5, D.x + 0.05, D.y + 0.85, D.z - 0.05, 34]), push(t, T.stomach + 0.45, CUT[7], [D.x + 0.22, D.y + 1.2, D.z + 0.5, D.x - 0.09, D.y + 1.06, D.z - 0.15, 34], [D.x + 0.18, D.y + 1.17, D.z + 0.42, D.x - 0.09, D.y + 1.06, D.z - 0.15, 34]));
    place(L.lead, V(D.x + 0.2 - 0.29, D.y + 0.8 + 0.24, D.z - 0.15), T.stomach + 0.4, t, 0, -260);
  } else if (shot === 7) {
    // A bare rock in the sun; the oak's shape; Smeaton's granite rising into it.
    mood = 'day';
    oak.fade(clamp(prog(t, T.oak - 0.2, T.oak + 0.3)) * (1 - clamp(prog(t, T.narrow, T.narrow + 0.8))));
    smeaton.build(smooth(clamp(prog(t, T.wide - 0.2, CUT[8] - 0.1))));
    view = push(t, CUT[7], CUT[8], orbit(0.9, 60, 8, 13), orbit(0.75, 56, 8, 13.5));
    place(L.smeaton, V(0, BASE_Y + 30, 0), T.copies, t, 0, -20);
  } else if (shot === 8) {
    // One course of the granite, from above: the blocks lowered in, locked; water washing over.
    at = 'jigsaw'; mood = 'day';
    jigsaw.place(clamp(prog(t, T.block + 0.1, T.cement - 0.1)));
    const washing = clamp(prog(t, T.cement, T.cement + 0.6));
    wash.visible = washing > 0; wash.position.y = JIGSAW.y + 0.72 + washing * 0.05; wash.material.opacity = 0.55 * washing;
    view = push(t, CUT[8], CUT[9], [JIGSAW.x + 1.6, 12.5, JIGSAW.z + 4.4, JIGSAW.x, 0.2, JIGSAW.z, 34], [JIGSAW.x + 1.2, 11.2, JIGSAW.z + 3.4, JIGSAW.x, 0.3, JIGSAW.z, 34]);
    place(L.dovetail, V(JIGSAW.x, 0.8, JIGSAW.z - 3.4), T.lock, t, 0, -60);
  } else if (shot === 9) {
    // 1759: the lantern lit at dusk; then storms break over it, year after year, and it stands.
    smeaton.build(1);
    const lit = clamp(prog(t, T.candles, T.candles + 0.8));
    smeaton.lan.light(lit, t);
    if (t < T.budge) {
      mood = 'dusk';
      view = swoop(t, CUT[9], [JIGSAW.x + 1.2, 11.2, JIGSAW.z + 3.4, JIGSAW.x, 0.3, JIGSAW.z, 34], push(t, CUT[9] + SWOOP, T.budge, orbit(0.6, 13, BASE_Y + 19, BASE_Y + SMEATON_H + 1.4), orbit(0.7, 12, BASE_Y + 19.5, BASE_Y + SMEATON_H + 1.6)));
      place(L.candles, LANTERN_S, T.candles + 0.1, t, 0, -170);
    } else {
      mood = 'storm';
      waves = { height: 2.2, chop: 0.95, foam: 0.38 };
      surf = 2;
      rain.visible = true; rain.fall(t, 0, 10);
      spray.burst(t, V(-2, 1, 4), { height: 24, spread: 9, period: 1.6, amount: 0.6 });
      sunTurn = V(Math.sin(t * 2.5), 0.6, Math.cos(t * 2.5));
      view = swoop(t, T.budge, orbit(0.7, 12, BASE_Y + 19.5, BASE_Y + SMEATON_H + 1.6), push(t, T.budge + SWOOP, CUT[10], orbit(-0.2, 64, 6, 13), orbit(-0.1, 60, 6, 13)));
      place(L.years, V(0, BASE_Y + 30, 0), T.years, t, 0, -30);
    }
  } else if (shot === 10) {
    // The rock under it cracking.
    mood = 'day';
    smeaton.build(1);
    rock.crack(smooth(clamp(prog(t, T.rock, T.before + 0.8))));
    view = push(t, CUT[10], CUT[11], orbit(0.25, 20, BASE_Y + 5, BASE_Y - 0.2), orbit(0.3, 17, BASE_Y + 4.2, BASE_Y - 0.2));
  } else {
    // Plymouth Hoe: the tower in red and white on the grass; up to its gallery; the Hoe and the Sound.
    at = 'hoe'; mood = 'golden';
    hoe.wave(t);
    hoe.tower.lan.light(0.3, t);
    const Tw = V(HOE.x, 23, -22);
    if (shot === 11) {
      view = t < T.climb
        ? push(t, CUT[11], T.climb, [Tw.x + 18, 25, -22 + 46, Tw.x, 33, -22, 34], [Tw.x + 16, 25.5, -22 + 42, Tw.x, 33, -22, 34])
        : swoop(t, T.climb, [Tw.x + 16, 25.5, -22 + 42, Tw.x, 33, -22, 34], push(t, T.climb + SWOOP, CUT[12], [Tw.x + 7.5, 23 + SMEATON_H + 0.5, -22 + 9, Tw.x, 23 + SMEATON_H + 1.2, -22, 40], [Tw.x + 6.6, 23 + SMEATON_H + 1.0, -22 + 8, Tw.x, 23 + SMEATON_H + 1.4, -22, 40]));
      place(L.hoe, V(Tw.x, 23 + SMEATON_H + 5, -22), T.hoe, t, 0, -20, T.climb);
    } else {
      view = push(t, T.done, DURATION, [Tw.x - 30, 26, -22 - 40, Tw.x, 33, -22, 34], [Tw.x - 28, 26.5, -22 - 37, Tw.x, 33, -22, 34]);
    }
  }

  // The cover: the whole tower, lit, at sunset, low in the frame under the headline.
  if (coverStill) { view = orbit(-0.45, 74, 6, 21); mood = 'sunset'; winstanley.build(1); winstanley.lan.light(1, t); }
  if (shot !== 3) { aim(view); sky(mood); }
  // The sea, the rock and the places, by where we are.
  const seaColour = LIGHT[mood][5];
  ocean.visible = at === 'sea' || at === 'hoe' || at === 'jigsaw';
  rock.visible = at === 'sea';
  jigsaw.visible = at === 'jigsaw'; if (at !== 'jigsaw') wash.visible = false;
  desk.visible = at === 'desk';
  hoe.visible = at === 'hoe';
  ocean.set({ time: t + 30, ...waves, colour: seaColour });
  ocean.follow(camera.position.x, camera.position.z);
  if (at === 'jigsaw') ocean.position.y = -1.5; else ocean.position.y = 0;
  rock.surf(t, surf);

  /* The words. */
  hook.update(coverStill ? 0.6 : t);
  showWord(coverStill ? -1 : t);
  if (coverStill) labels.forEach((d) => { d.style.opacity = '0'; });
  tagline.style.opacity = String(shot >= 12 ? clamp(prog(t, T.done + 0.3, T.done + 0.5)) : 0);
  follow.update(t, shot >= 12 ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t: line === QUESTION.line ? ASK : t, line })),
  // A piano and strings in a hall: for the sea, the storm and the tower that stood.
  music: { mood: 'gallery', seed: 1759, level: 1.5, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[3], kind: 'statement' }, { start: CUT[3], end: CUT[7], kind: 'device' }, { start: CUT[7], end: CUT[11], kind: 'statement' }, { start: CUT[11], end: DURATION, kind: 'end' }] },
  info: { cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Avenir Next"') },
});
