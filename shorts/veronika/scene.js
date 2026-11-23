/*
 * Veronika, the first cow proven to use a tool (Current Biology, January 2026). A true story told the channel's
 * main way: the twist first, then how it happened, with a joke or two; one word at a time mid-screen, names
 * and numbers beside what they belong to. One place, her farm in the Gail valley under the Alps, from a golden
 * morning to sunset; the camera holds or drifts while a line is spoken and swoops (about half a second) only to
 * the next thing spoken about.
 *
 *   0  the hook: Veronika scratching her back with a broom          7  bristles for her back, the handle for her belly
 *   1  the farm, the mountains: a cow, in Austria, 13               8  one tool, two ends, close
 *   2  a pet; itchy                                                 9  humans, chimps... and a cow
 *   3  the fence; the stick picked up                               10 the science journal
 *   4  the stick on her back                                        11 the barn calendar, 1982 to 2026
 *   5  the phone filming her; sent to Vienna; no accident           12 sunset: very good at being itchy
 *   6  the broom on the ground, the research camera, 70 trials      13 the question, under the follow button
 *
 * Facts are in script.js; the farm and Veronika are world.js, on the kit's real.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { buildBrush, buildCow, buildFarm, buildJournal, buildPhone, buildRig, buildStick } from './world.js';
import { makeSky } from './real.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.05, gap: 0.05, pauses: { 0: 0.15, 4: 0.15, 11: 0.2 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.3;
const FOLLOW_AT = END + 0.2;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.3);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.05 : 0)), END];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at && i < QUESTION.line) shot = i; }); return shot; };

const T = {
  chimps: C(0, 1), meet: C(0, 3),
  cow: CUT[1], farm: C(1, 1), austria: C(1, 2), thirteen: C(1, 3),
  pet: C(2, 1), itchy: C(2, 3),
  fence: CUT[3], veronika: C(3, 1), stick: C(3, 2),
  back: CUT[4], scratched: C(4, 1),
  filmed: CUT[5], sent: C(5, 1), vienna: C(5, 2), look: C(5, 3), accident: C(5, 5),
  came: CUT[6], broom: C(6, 1), watched: C(6, 2), seventy: C(6, 3),
  tough: CUT[7], bristles: C(7, 1), belly: C(7, 2), flipped: C(7, 3), handle: C(7, 4),
  one: CUT[8], two: C(8, 1), purpose: C(8, 3),
  until: CUT[9], humans: C(9, 1), proven: C(9, 2),
  first: CUT[10], journal: C(10, 2),
  y1982: CUT[11], cartoon: C(11, 1), tools: C(11, 2), later: C(11, 3), real: C(11, 4),
  famous: CUT[12], good: C(12, 2), done: CUT[13],
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eef4ff',
  backdrop: ['#6fb0ea', '#d8ecf8'],
  envIntensity: 0.6,
  hemi: ['#eaf4ff', '#5a7a3a', 0.5],
  key: { color: '#fff1dc', intensity: 3, position: [30, 40, 30] },
  shadow: 10,
  lens: { focus: 5, aperture: 0.0012, maxblur: 0.004 },
  bloom: [0.12, 0.45, 0.95],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.18, aberration: 0, warmth: 0.03, saturation: 1.12, contrast: 1.06 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.8;
camera.near = 0.02;
camera.far = 3000;
camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKIES = {
  morning: makeSky(renderer, { elevation: 22, azimuth: 300, turbidity: 2.6, rayleigh: 1.4, mie: 0.004, cover: 0.3, cloudTint: '#fff2e0', seed: 3 }),
  day: makeSky(renderer, { elevation: 38, azimuth: 150, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.32, seed: 5 }),
  sunset: makeSky(renderer, { elevation: 6, azimuth: 310, turbidity: 5, rayleigh: 2.4, mie: 0.01, cover: 0.4, cloudTint: '#ffb48a', seed: 9 }),
};
// colour, sun, hemisphere, environment, exposure
const LIGHT = { morning: ['#ffe2b8', 2.8, 0.45, 0.5, 0.7], day: ['#fff3e0', 2.8, 0.5, 0.5, 0.72], sunset: ['#ffa060', 2.6, 0.4, 0.6, 0.8] };

/* ----------------------------------------------------------------- the world --- */

const farm = buildFarm();
scene.add(farm);
const cow = buildCow();
scene.add(cow);
const brush = buildBrush();
scene.add(brush);
const stick = buildStick();
scene.add(stick);
const phone = buildPhone();
phone.position.set(1.0, 1.25, 2.6);
scene.add(phone);
const rig = buildRig();
rig.position.set(1.6, 0, 3.4);
rig.rotation.y = -2.3;
scene.add(rig);
const journal = buildJournal();
journal.position.set(-5.5, 0.82, -4.5);
journal.rotation.y = 0.3;
scene.add(journal);
// The phone films her: its own camera, drawn into a texture on its screen.
const phoneView = new THREE.WebGLRenderTarget(360, 760, { colorSpace: THREE.SRGBColorSpace });
const phoneCam = new THREE.PerspectiveCamera(50, 360 / 760, 0.05, 2000);
phone.screen.material.map = phoneView.texture;
phone.screen.material.needsUpdate = true;
// Itch: little squiggles over her back.
const itchMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(6, 40); for (let x = 6; x < 58; x += 8) g.quadraticCurveTo(x + 4, x % 16 ? 18 : 46, x + 8, 32); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const itches = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: itchMap, transparent: true, depthWrite: false, opacity: 0 })); s.scale.setScalar(0.22); scene.add(s); return s; });

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Avenir Next', 'Futura', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffd23f', ORANGE = '#ff8a1e', GREEN = '#9af07a';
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
function label(html, colour = ORANGE, size = 60) {
  const d = el({ left: '0', top: '0', fontFamily: FONT, fontWeight: '900', fontSize: `${size}px`, color: colour, whiteSpace: 'nowrap', opacity: '0', textShadow: EDGE }, over, html);
  labels.push(d);
  return d;
}
const L = {
  name: label('Veronika 🐄', '#ffffff', 66), place: label('Gail valley, Austria 🇦🇹', '#ffffff', 52), age: label('13 years old', YELLOW, 56),
  stick: label('a stick', ORANGE, 58), vienna: label('→ scientists in Vienna 🔬', '#ffffff', 50), tally: label('trial 1 / 70', YELLOW, 60),
  bristles: label('bristles → back', ORANGE, 56), handle: label('handle → belly', YELLOW, 56),
  humans: label('🧑 humans ✓', '#ffffff', 58), chimps: label('🐒 chimps ✓', '#ffffff', 58), cows: label('🐄 cows ✓', GREEN, 64),
  journal: label('Current Biology · Jan 2026', '#ffffff', 48),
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
/** A label pinned to the screen (x, y in px), popping in at `from`. */
function pin(d, x, y, from, t, until = Infinity) {
  if (t < from || t > until) { d.style.opacity = '0'; return; }
  const pop = clamp(prog(t, from, from + 0.15));
  d.style.opacity = String(pop);
  d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`;
}
const hook = hookHeadline(over, [{ html: `The first cow ever <span style="color:${YELLOW}">proven to use a tool</span> 🐄`, at: 0.0, size: 82 }], { font: FONT, ink: '#14100c', fill: '#ffffff', fade: [2.6, 3.0] });
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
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
function sky(kind) {
  const s = SKIES[kind], [c, k, h, env, exp] = LIGHT[kind];
  scene.background = s.background; scene.environment = s.environment; scene.environmentIntensity = env;
  scene.backgroundIntensity = 0.5;
  light.color.set(c); light.intensity = k; hemi.intensity = h;
  light.position.copy(look).addScaledVector(s.sun.clone().setY(Math.max(0.2, s.sun.y)).normalize(), 40);
  light.target.position.copy(look);
  renderer.toneMappingExposure = exp;
  scene.fog = new THREE.Fog(kind === 'sunset' ? '#e8b898' : kind === 'morning' ? '#e8e0d0' : '#d8e4ee', 120, 1400);
}

/* ---------------------------------------------------------------- the cow --- */

const BACK = V(-0.3, 1.52, 0.12), BELLY = V(0.05, 0.72, 0.36);
const mouthW = new THREE.Vector3(), dir = new THREE.Vector3(), X = V(1, 0, 0);
/**
 * Her pose: `look` turns her head (yaw about the shoulder, + towards the camera side), `nod` raises/lowers it.
 * A tool held in her mouth reaches to `target` with its `end` (+1 bristles, -1 handle) touching it.
 */
function pose(yaw, nod) { cow.neck.rotation.set(0, -yaw, nod); cow.head.rotation.set(0, -yaw * 0.25, nod * 0.4); }
function hold(tool, target, end, len = 0.62) {
  cow.updateMatrixWorld(true);
  cow.mouth.getWorldPosition(mouthW);
  dir.copy(target).sub(mouthW).normalize();
  tool.visible = true;
  tool.quaternion.setFromUnitVectors(X, dir.clone().multiplyScalar(end));
  tool.position.copy(target).addScaledVector(dir, -len);
}
/** Scratching: the target slides to and fro, the head with it. */
const rub = (t, at, span = 0.16, rate = 3.2) => at.clone().add(V(Math.sin(t * rate) * span, Math.abs(Math.sin(t * rate)) * 0.02, 0));

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const bell = (t, g = 0.06) => say(t, 'mallet', g, { pitch: 880 + Math.random() * 60 });
  say(0, 'whoosh', 0.14, { dur: 0.5 });
  for (let k = 0; k < 6; k++) say(0.2 + k * 0.32, 'scrape', 0.07, { dur: 0.22 });
  bell(0.4); bell(1.6); bell(T.cow + 0.4); bell(T.itchy + 0.2, 0.08); bell(T.itchy + 0.45, 0.06);
  say(T.meet, 'chime', 0.06, { pitch: 1568 });
  say(T.itchy, 'rustle', 0.1, { dur: 0.6 });
  say(T.stick, 'snip', 0.08); say(T.stick + 0.2, 'pop', 0.06);
  for (let k = 0; k < 6; k++) say(T.scratched + k * 0.3, 'scrape', 0.07, { dur: 0.2 });
  say(T.filmed + 0.2, 'click', 0.1); say(T.sent, 'whoosh', 0.12, { dur: 0.5 }); say(T.vienna, 'chime', 0.06, { pitch: 1318.5 });
  say(T.accident, 'boing', 0.08);
  for (let k = 0; k < 10; k++) say(T.watched + k * ((T.tough - T.watched) / 10), 'tick', 0.05);
  for (let k = 0; k < 5; k++) say(T.bristles + k * 0.28, 'scrape', 0.07, { dur: 0.2 });
  for (let k = 0; k < 5; k++) say(T.handle + k * 0.3, 'scrape', 0.05, { dur: 0.2, pitch: 1.4 });
  say(T.one, 'clack', 0.08); say(T.two, 'clack', 0.08); say(T.purpose, 'chime', 0.06, { pitch: 1046.5 });
  say(T.humans, 'pop', 0.08); say(T.humans + 0.4, 'pop', 0.08); say(T.proven + 0.3, 'kaching', 0.08);
  say(T.journal, 'rustle', 0.1, { dur: 0.6 });
  for (let k = 0; k < 6; k++) say(T.later + k * 0.15, 'rustle', 0.06, { dur: 0.12 });
  say(T.real, 'chime', 0.07, { pitch: 1568 });
  bell(T.famous + 0.3); bell(T.good, 0.07);
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.done + 0.1 + k * 0.06, 'chime', 0.08, { pitch }));
}

/* -------------------------------------------------------------- the render --- */

const COW_SIDE = (d, h = 1.2, ly = 1.05, a = 0.9, fov = 34) => [Math.sin(a) * d, h, Math.cos(a) * d, 0.1, ly, 0, fov];

function render(t) {
  // Stills asked for past the end are for checking her: from the side, and her head close.
  const check = t >= DURATION + 1 ? Math.floor(t - DURATION) : 0;
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = check ? 2 : shotAt(t);
  labels.forEach((d) => { d.style.opacity = '0'; });
  brush.visible = stick.visible = false; phone.visible = shot === 5; rig.visible = shot === 6;
  itches.forEach((s) => { s.material.opacity = 0; });
  phone.sent.material.opacity = 0;
  farm.flip(shot === 11 ? smooth(clamp(prog(t, T.later - 0.3, T.real))) : shot > 11 ? 1 : 0);
  cow.idle(t);
  cow.position.set(0, 0, 0); cow.rotation.set(0, 0, 0);
  let view, mood = shot >= 12 ? 'sunset' : 'morning';

  if (shot === 0) {
    // The hook: her head turned back, the brush on her back.
    pose(2.0, 0.25);
    hold(brush, rub(t, BACK), 1);
    view = push(t, 0, CUT[1], COW_SIDE(6.2, 2.3, 1.15, -0.5), COW_SIDE(5.4, 2.2, 1.15, -0.58));
    pin(L.humans, 330, 1250, T.chimps, t); pin(L.chimps, 750, 1250, T.chimps + 0.25, t);
    place(L.name, V(0.9, 2.0, 0), T.meet, t, 0, -40);
  } else if (shot === 1) {
    // The farm and the mountains; the cow grazing, then looking up.
    const up = smooth(clamp(prog(t, T.austria, T.austria + 0.6)));
    pose(Math.sin(t * 0.6) * 0.15 * up, lerp(-0.85, 0.05, up));
    view = push(t, CUT[1], CUT[2], [4.5, 2.2, 10.5, -3.2, 2.6, -10, 34], [4.0, 2.0, 9.4, -3.0, 2.4, -10, 34]);
    place(L.place, V(-6, 6, -16), T.austria, t, 0, 0);
    place(L.age, V(0.6, 2.1, 0), T.thirteen, t, 0, -40);
  } else if (shot === 2) {
    // A pet; itchy: a twitch down her back, the tail flicking, squiggles.
    const itchy = clamp(prog(t, T.itchy, T.itchy + 0.2));
    pose(Math.sin(t * 9) * 0.05 * itchy, 0.05);
    cow.rotation.x = Math.sin(t * 30) * 0.008 * itchy;
    cow.tail.rotation.x += Math.sin(t * 14) * 0.5 * itchy;
    view = push(t, CUT[2], CUT[3], COW_SIDE(5.2, 1.6, 1.1, 1.1), COW_SIDE(4.4, 1.5, 1.15, 1.0));
  } else if (shot === 3) {
    // The fence behind her; then the stick on the grass, picked up.
    const grab = smooth(clamp(prog(t, T.stick - 0.4, T.stick + 0.3)));
    if (t < T.stick + 0.3) { pose(-0.2, lerp(0.05, -0.9, grab)); stick.visible = true; stick.position.set(1.35, 0.03, 0.25); stick.rotation.set(0, 0.4, 0); }
    else { pose(0.3, -0.2); stick.visible = true; cow.updateMatrixWorld(true); cow.mouth.getWorldPosition(mouthW); stick.position.copy(mouthW); stick.rotation.set(0, -0.3, 0.1); }
    view = t < T.veronika
      ? push(t, CUT[3], T.veronika, [3.5, 1.5, 3.6, 0, 0.9, -3.2, 34], [3.2, 1.45, 3.2, 0, 0.9, -3.2, 34])
      : swoop(t, T.veronika, [3.2, 1.45, 3.2, 0, 0.9, -3.2, 34], push(t, T.veronika + SWOOP, CUT[4], [2.6, 0.9, 2.4, 1.2, 0.5, 0.2, 34], [2.4, 1.0, 2.2, 1.0, 0.6, 0.2, 34]));
    place(L.stick, V(1.35, 0.3, 0.25), T.stick, t, 0, 60, T.stick + 0.6);
  } else if (shot === 4) {
    // The stick on her back.
    pose(2.0, 0.25);
    hold(stick, rub(t, BACK, 0.14, 3.6), 1, 0.4);
    view = push(t, CUT[4], CUT[5], COW_SIDE(5.4, 2.1, 1.25, -0.5), COW_SIDE(4.8, 2.05, 1.25, -0.58));
  } else if (shot === 5) {
    // Her owner's phone on the fence post, filming; then sent, off to Vienna.
    pose(2.0, 0.25);
    hold(stick, rub(t, BACK, 0.14, 3.6), 1, 0.4);
    // Its back camera to her, its screen to us.
    phone.lookAt(phone.position.clone().multiplyScalar(2).sub(V(0, 1.2, 0)));
    phoneCam.position.copy(phone.position); phoneCam.lookAt(0, 1.15, 0);
    phone.visible = false;
    renderer.setRenderTarget(phoneView); renderer.render(scene, phoneCam); renderer.setRenderTarget(null);
    phone.visible = true;
    phone.sent.material.opacity = clamp(prog(t, T.sent + 0.3, T.sent + 0.5));
    const toSky = smooth(clamp(prog(t, T.vienna, T.vienna + 0.7)));
    const atPhone = [phone.position.x + 0.32, phone.position.y + 0.06, phone.position.z + 0.36, phone.position.x, phone.position.y, phone.position.z, 34];
    view = toSky > 0 ? mix(atPhone, [3, 2.2, 8, -40, 60, -400, 40], toSky) : push(t, CUT[5], T.vienna, [phone.position.x + 0.55, phone.position.y + 0.12, phone.position.z + 0.7, phone.position.x - 0.3, phone.position.y, phone.position.z - 0.6, 34], atPhone);
    if (t > T.look) view = push(t, T.look, CUT[6], COW_SIDE(5.4, 2.1, 1.25, -0.5), COW_SIDE(4.9, 2.05, 1.25, -0.56));
    place(L.vienna, V(-40, 60, -400), T.vienna + 0.2, t, 0, 0, T.look);
  } else if (shot === 6) {
    // The broom laid on the grass; the research camera; the trials counted.
    const count = Math.max(1, Math.min(70, Math.round(lerp(1, 70, clamp(prog(t, T.watched, T.tough - 0.2))))));
    L.tally.textContent = `trial ${count} / 70`;
    const picked = t > T.watched + 0.4;
    if (!picked) { pose(-0.1, lerp(0.05, -0.8, smooth(clamp(prog(t, T.broom + 0.3, T.watched + 0.4))))); brush.visible = true; brush.position.set(1.35, 0.05, 0.6); brush.rotation.set(0, 0.9, 0); }
    else { pose(2.0, 0.25); hold(brush, rub(t, BACK), 1); }
    view = push(t, CUT[6], CUT[7], [-1.6, 1.9, 7.8, 0.15, 0.85, 0.4, 34], [-1.4, 1.85, 7.1, 0.15, 0.9, 0.4, 34]);
    place(L.tally, V(1.6, 1.7, 3.4), T.watched, t, 0, -40);
  } else if (shot === 7) {
    // Bristles on her back; then flipped round, the smooth handle on her belly.
    if (t < T.belly) { pose(2.0, 0.25); hold(brush, rub(t, BACK), 1); place(L.bristles, BACK, T.bristles, t, 0, -110); }
    else { pose(1.55, -0.75); hold(brush, rub(t, BELLY, 0.1, 2.4), -1); place(L.handle, BELLY, T.handle, t, 60, 140); }
    view = t < T.belly ? push(t, CUT[7], T.belly, COW_SIDE(5.2, 2.15, 1.25, -0.45), COW_SIDE(4.7, 2.1, 1.25, -0.52))
      : swoop(t, T.belly, COW_SIDE(4.7, 2.1, 1.25, -0.52), push(t, T.belly + SWOOP, CUT[8], COW_SIDE(5.2, 1.0, 0.85, -0.15), COW_SIDE(4.7, 1.0, 0.85, -0.1)));
  } else if (shot === 8) {
    // One tool, two ends: close on the brush in her mouth.
    pose(2.0, 0.25); hold(brush, rub(t, BACK, 0.08, 2), 1);
    cow.updateMatrixWorld(true); cow.mouth.getWorldPosition(mouthW);
    view = push(t, CUT[8], CUT[9], [-0.9, 1.95, 4.3, 0.1, 1.35, 0.1, 34], [-0.7, 1.9, 3.8, 0.1, 1.35, 0.1, 34]);
    place(L.bristles, brush.localToWorld(V(0.66, 0, 0)), T.two, t, 0, -90);
    place(L.handle, brush.localToWorld(V(-0.62, 0, 0)), T.two + 0.2, t, 0, 90);
  } else if (shot === 9) {
    // Humans, chimps... and now a cow.
    pose(2.0, 0.25); hold(brush, rub(t, BACK), 1);
    view = push(t, CUT[9], CUT[10], COW_SIDE(6.2, 1.8, 1.2, -0.7), COW_SIDE(5.6, 1.75, 1.2, -0.62));
    pin(L.humans, 540, 420, T.humans, t); pin(L.chimps, 540, 520, T.humans + 0.3, t); pin(L.cows, 540, 640, T.proven + 0.3, t);
  } else if (shot === 10) {
    // The science journal, open on the table outside the house.
    pose(2.0, 0.25); hold(brush, rub(t, BACK), 1);
    const J = journal.position;
    view = t < T.journal
      ? push(t, CUT[10], T.journal, COW_SIDE(6.4, 2.1, 1.2, -0.42), COW_SIDE(5.8, 2.05, 1.2, -0.48))
      : swoop(t, T.journal, COW_SIDE(5.8, 2.05, 1.2, -0.48), push(t, T.journal + SWOOP, CUT[11], [J.x + 0.16, J.y + 1.05, J.z + 0.5, J.x - 0.01, J.y, J.z - 0.01, 34], [J.x + 0.14, J.y + 0.98, J.z + 0.46, J.x - 0.01, J.y, J.z - 0.01, 34]));
    pin(L.journal, 540, 1260, T.journal + 0.3, t);
  } else if (shot === 11) {
    // The calendar on the barn wall, 1982 to 2026; then her, at it again.
    const cal = farm.calendar.position;
    if (t < T.real) {
      pose(0, 0.05);
      view = push(t, CUT[11], T.real, [cal.x + 0.5, cal.y + 0.1, cal.z + 2.0, cal.x, cal.y, cal.z, 34], [cal.x + 0.45, cal.y + 0.05, cal.z + 1.7, cal.x, cal.y, cal.z, 34]);
    } else {
      pose(2.0, 0.25); hold(brush, rub(t, BACK), 1);
      view = swoop(t, T.real, [cal.x + 0.45, cal.y + 0.05, cal.z + 1.7, cal.x, cal.y, cal.z, 34], COW_SIDE(5.4, 2.1, 1.25, -0.5));
    }
  } else {
    // Sunset in the meadow, scratching away; the question at the end.
    pose(2.0, 0.25); hold(brush, rub(t, BACK, 0.16, 2.6), 1);
    view = push(t, CUT[12], DURATION, COW_SIDE(7.6, 2.0, 1.3, -0.42), COW_SIDE(6.8, 1.95, 1.3, -0.5));
  }

  if (check === 1) { pose(0, 0.05); view = [0.0, 1.1, 6.2, 0.0, 1.0, 0, 34]; }
  if (check === 2) { pose(0, 0.05); view = [1.5, 1.45, 1.3, 1.25, 1.3, 0, 34]; }
  if (check === 3) { pose(0, 0.05); view = [5.2, 1.5, 4.4, 0.5, 1.0, 0, 34]; }
  if (check === 4) { pose(0.3, 0.05); view = [2.6, 1.5, 1.1, 1.4, 1.25, 0, 30]; }
  aim(view);
  sky(mood);
  // The journal's white pages in full sun: a stop down for them.
  if (shot === 10 && t > T.journal + 0.3) renderer.toneMappingExposure = 0.5;

  /* The words. */
  hook.update(t);
  showWord(t);
  tagline.style.opacity = String(shot >= 12 && t > END ? clamp(prog(t, END, END + 0.2)) : 0);
  follow.update(t, t > END ? FOLLOW_AT : Infinity);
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
  // Bright and bouncing, for a sunny farm.
  music: { mood: 'upbeat', seed: 2026, level: 1.5, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[5], kind: 'statement' }, { start: CUT[5], end: CUT[9], kind: 'device' }, { start: CUT[9], end: CUT[12], kind: 'statement' }, { start: CUT[12], end: DURATION, kind: 'end' }] },
  info: { cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Avenir Next"') },
});
