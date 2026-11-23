/*
 * HEXAVO #3: how everyone gets the same daily puzzle, with Quiltdoku as the example. One place, a maple sewing table:
 *
 *   0  hook: three phones fanned on the table, the same board on each; the headline pops in (the cover)
 *   1  no server: the side phones slide away; the middle phone builds the puzzle itself, patch by patch
 *   2  a tear-off calendar pops up behind it: today's date
 *   3  a seed tag rises out of the calendar: one long number
 *   4  the side phones slide back; the seed hovers; all three build the same board together
 *   5  one answer: a magnifier; a second answer flickers in red; a clue glows and settles it
 *   6  the twist: a tablet slides in with a different board (built-in random), then rebuilds the same (our own)
 *   7  Quiltdoku: the real game on the phone (home, a solved board, the quilt), its icon, free on iPhone
 *   8  the end card
 *
 * Facts in script.js; the place in world.js; the account's labels and end card in kit/hexavo.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { BRAND, FONT, accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { TILING_A, TILING_B, buildCalendar, buildMagnifier, buildPhone, buildSeedTag, buildTable } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.1, 1: 0.1, 3: 0.15, 4: 0.2, 5: 0.2, 6: 0.25, 7: 0.15 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.4;
const ASK = Math.max(starts[QUESTION.line], END + 0.55);
const CUT = starts.map((s, i) => (i ? s - 0.06 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let s = 0; CUT.forEach((at, i) => { if (t >= at) s = i; }); return t >= END ? 9 : s; };

const T = {
  nobody: C(0, 2),
  server: C(1, 0), makes: C(1, 1), open: C(1, 2),
  how: C(2, 0), same: C(2, 1), date: C(2, 2),
  number: C(3, 0), seed: C(3, 1),
  recipe: C(4, 0), cake: C(4, 1), sameSeed: C(4, 2), samePuzzle: C(4, 3), every: C(4, 4),
  checks: C(5, 0), one: C(5, 1), second: C(5, 2), changes: C(5, 3), only: C(5, 4),
  twist: C(6, 0), random: C(6, 1), notSame: C(6, 2), own: C(6, 3), matches: C(6, 4),
  name: C(7, 0), solve: C(7, 1), quilt: C(7, 2), free: C(7, 3),
};
const DURATION = Math.ceil(Math.max(END + 3.0, ASK + VOICE[QUESTION.line].duration + 0.7) * 30) / 30;

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#fff3e2',
  backdrop: ['#efe0cb', '#efe0cb'],
  envIntensity: 0.6,
  hemi: ['#fff8ee', '#a08870', 0.7],
  key: { color: '#fff1dc', intensity: 2.3, position: [1.4, 2.4, 1.2] },
  shadow: 1,
  lens: { focus: 0.6, aperture: 0.00006, maxblur: 0.004 },
  bloom: [0.08, 0.3, 2.4],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.02, vignette: 0.2, aberration: 0.0008, warmth: 0.03, saturation: 1.06, contrast: 1.05 },
});
scene.add(light.target);
const SUN = light.position.clone();
camera.near = 0.01; camera.far = 12; camera.updateProjectionMatrix();

// The game's own screenshots and icon, loaded before the first frame.
const loader = new THREE.TextureLoader();
const load = (f) => new Promise((res, rej) => loader.load(f, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; res(t); }, undefined, rej));
const [shotHome, shotSolved, shotQuilt] = await Promise.all(['qd-home.png', 'qd-solving.png', 'qd-quilt.png'].map(load));

scene.add(buildTable());
const phones = [buildPhone(), buildPhone(), buildPhone()];
const tablet = buildPhone({ tablet: true });
const calendar = buildCalendar('SAT', '7', 'NOV');
const tag = buildSeedTag('2,583,336,729');
const lens = buildMagnifier();
scene.add(...phones, tablet, calendar, tag, lens);
{ const sun = new THREE.DirectionalLight('#ffe6c4', 0.9); sun.position.set(0.6, 1.2, -1.4); scene.add(sun); }

const FAN = [[-0.082, 0, 0.004, 0.1], [0, 0, -0.012, 0], [0.082, 0, 0.004, -0.1]];
const AWAY = [[-0.42, 0, 0.02, 0.4], null, [0.42, 0, 0.02, -0.4]];
const CAL = V(-0.075, 0, -0.135);
const TABLET = V(0.16, 0, -0.04);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: 'Same puzzle', at: 0.05, size: 92 },
  { html: accent('on every phone'), at: 0.5, size: 76 },
  { html: 'Nobody sends it 🤔', at: T.nobody, size: 70 },
], { top: 262, fade: [starts[1] + 0.05, starts[1] + 0.3] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown });
// The game's name, icon and the honest small print, for the reveal.
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const badge = el({ left: '50%', top: '290px', transform: 'translateX(-50%)', display: 'flex', alignItems: 'center', gap: '22px', padding: '16px 30px 16px 16px', borderRadius: '30px', background: 'rgba(255,253,246,.96)', border: `5px solid ${BRAND.navy}`, boxShadow: '0 16px 36px rgba(0,0,0,.3)', fontFamily: FONT, color: BRAND.navy, opacity: '0', whiteSpace: 'nowrap' });
const icon = document.createElement('img'); icon.src = 'qd-icon.png'; Object.assign(icon.style, { width: '110px', height: '110px', borderRadius: '26px' }); badge.appendChild(icon);
el({ position: 'relative' }, badge, `<div style="font-size:56px;font-weight:900;line-height:1">Quiltdoku</div><div style="font-size:34px;font-weight:700;color:#8a5a3c;margin-top:8px">Free on iPhone</div>`);
const small = el({ left: '50%', top: '458px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '700', fontSize: '30px', color: '#fff', whiteSpace: 'nowrap', opacity: '0', textShadow: `0 0 2px ${BRAND.navy}, 0 3px 0 ${BRAND.navy}, 3px 0 0 ${BRAND.navy}, -3px 0 0 ${BRAND.navy}, 0 -3px 0 ${BRAND.navy}` }, over, 'App Store · free download, contains ads');

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half) {
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const c = light.shadow.camera;
  if (c.right !== half) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const swoop = (t, a, from, to, len = 0.55) => mix(from, to, smooth(prog(t, a, a + len)));
const glide = (t, a, b, from, to, drift, len = 0.55) => (t < a + len ? swoop(t, a, from, to, len) : push(t, a + len, b, to, drift));

const VIEW = {
  fan: [0, 0.62, 0.34, 0, 0, -0.02, 40],
  fanIn: [0, 0.58, 0.31, 0, 0, -0.02, 40],
  phone: [0, 0.33, 0.19, 0, 0, -0.02, 40],
  phoneIn: [0, 0.31, 0.17, 0, 0, -0.02, 40],
  cal: [-0.035, 0.5, 0.25, -0.035, 0.03, -0.055, 40],
  calIn: [-0.035, 0.475, 0.23, -0.035, 0.03, -0.055, 40],
  seed: [-0.08, 0.27, 0.25, -0.08, 0.1, -0.085, 40],
  seedIn: [-0.08, 0.265, 0.23, -0.08, 0.1, -0.085, 40],
  lens: [0, 0.35, 0.2, 0, 0.01, -0.02, 40],
  lensIn: [0, 0.33, 0.18, 0, 0.01, -0.02, 40],
  twin: [0.095, 0.72, 0.46, 0.095, 0, -0.04, 40],
  twinIn: [0.095, 0.68, 0.42, 0.095, 0, -0.04, 40],
  reveal: [0, 0.3, 0.17, 0, 0, -0.02, 40],
  revealIn: [0, 0.29, 0.155, 0, 0, -0.02, 40],
  wide: [0, 0.8, 0.7, 0, 0, -0.12, 40],
  wideEnd: [0, 0.84, 0.76, 0, 0, -0.12, 40],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0, 'whoosh', 0.1, { dur: 0.45 }); say(0.35, 'clack', 0.1, { pitch: 1.4 });
  // The side phones away; the patches dropping in as the phone builds the puzzle.
  say(CUT[1], 'whoosh', 0.08, { dur: 0.45 });
  for (let k = 0; k < 10; k++) say(lerp(T.makes, E(1), k / 10), 'pop', 0.05, { pitch: 1.2 + (k % 3) * 0.15 });
  // The calendar; the seed tag.
  say(T.date, 'thud', 0.12, { pitch: 1.3 }); say(T.seed - 0.05, 'chime', 0.1, { pitch: 1318.5 });
  // The phones back; all three building at once.
  say(CUT[4], 'whoosh', 0.08, { dur: 0.45 });
  for (let k = 0; k < 10; k++) say(lerp(T.samePuzzle - 0.1, E(4), k / 10), 'pop', 0.05, { pitch: 1.3 });
  say(E(4) + 0.05, 'chime', 0.12, { pitch: 1568 });
  // One answer: the wrong one buzzes softly, the right one chimes.
  say(T.second, 'boing', 0.08, { pitch: 0.8 }); say(T.only + 0.1, 'chime', 0.12, { pitch: 1568 });
  // The twist: the tablet slides in; wrong; rebuilt; right.
  say(CUT[6] + 0.1, 'whoosh', 0.08, { dur: 0.45 }); say(T.notSame, 'clack', 0.1, { pitch: 0.7 });
  for (let k = 0; k < 9; k++) say(lerp(T.own, T.matches, k / 9), 'pop', 0.05, { pitch: 1.3 });
  say(E(6) + 0.05, 'chime', 0.12, { pitch: 2093 });
  // Quiltdoku: a soft sparkle for the name.
  say(T.name, 'chime', 0.1, { pitch: 1046.5 }); say(T.name + 0.08, 'chime', 0.08, { pitch: 1568 });
  end.sounds(END).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

function place(o, [x, y, z, ry]) { o.position.set(x, y, z); o.rotation.set(0, ry, 0); }
function slide(o, from, to, p) { place(o, from.map((v, i) => lerp(v, to[i], smooth(p)))); }

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  phones.forEach((p, k) => { p.visible = true; place(p, FAN[k]); p.show({ placed: 99 }); });
  tablet.visible = false; lens.visible = false;
  calendar.visible = false; tag.visible = false;
  label.hide(); badge.style.opacity = '0'; small.style.opacity = '0';
  let view;
  // The side phones: in the fan for the hook and the recipe, slid away otherwise.
  const sideIn = shot === 0 ? 1 : shot === 4 ? smooth(prog(t, CUT[4], CUT[4] + 0.5)) : shot === 5 ? 1 - smooth(prog(t, CUT[5], CUT[5] + 0.5)) : shot === 1 ? 1 - smooth(prog(t, CUT[1], CUT[1] + 0.5)) : 0;
  [0, 2].forEach((k) => { if (sideIn <= 0.001) phones[k].visible = false; else slide(phones[k], AWAY[k], FAN[k], sideIn); });
  // The calendar stays once it is up; the seed tag rises from it and flies off when its job is done.
  if (shot >= 2) {
    calendar.visible = true; calendar.position.copy(CAL); calendar.rotation.set(0, 0.3, 0);
    calendar.scale.setScalar(shot === 2 ? Math.max(0.001, eBack(clamp(prog(t, T.date - 0.1, T.date + 0.25)))) : 1);
  }

  if (shot === 0) {
    // The phones settle into the fan as we start.
    phones.forEach((p, k) => slide(p, [FAN[k][0] * 1.4, 0, FAN[k][2] + 0.06, FAN[k][3] * 1.6], FAN[k], clamp(t / 0.45)));
    view = push(t, 0, CUT[1], VIEW.fan, VIEW.fanIn);
    frameLight(V(0, 0, -0.03), 0.3);
  } else if (shot === 1) {
    // The middle phone builds today's puzzle itself.
    const build = prog(t, T.makes - 0.05, E(1) - 0.1);
    phones[1].show(t < T.makes - 0.05 ? { mode: 'blank' } : { placed: build * TILING_A.length });
    phones.forEach((p, k) => { if (k !== 1) p.show({ placed: 99 }); });
    view = glide(t, CUT[1], CUT[2], VIEW.fanIn, VIEW.phone, VIEW.phoneIn, 0.6);
    if (t > T.server + 0.3) label.show(t < T.makes - 0.05 ? '☁️ No server' : '📱 Made on your phone', t < T.makes - 0.05 ? T.server + 0.3 : T.makes - 0.05, t);
    frameLight(V(0, 0, -0.03), 0.2);
  } else if (shot === 2 || shot === 3) {
    // The calendar; then the seed tag rising out of it.
    if (shot === 3) {
      tag.visible = true;
      const up = smooth(prog(t, CUT[3], T.seed + 0.2));
      tag.position.set(lerp(CAL.x, -0.08, up), lerp(0.06, 0.1, up), lerp(CAL.z + 0.02, -0.085, up));
      tag.rotation.set(-0.35, 0, Math.sin(t * 2) * 0.03);
      tag.scale.setScalar(Math.max(0.001, up));
    }
    view = shot === 2 ? glide(t, CUT[2], CUT[3], VIEW.phoneIn, VIEW.cal, VIEW.calIn, 0.55) : glide(t, CUT[3], CUT[4], VIEW.calIn, VIEW.seed, VIEW.seedIn, 0.5);
    if (shot === 2 && t > T.date - 0.1) label.show('📅 Today\'s date', T.date - 0.1, t);
    if (shot === 3) label.show(t < T.seed - 0.05 ? '🔢 One long number' : '🌱 The seed', t < T.seed - 0.05 ? CUT[3] + 0.1 : T.seed - 0.05, t);
    frameLight(V(0.01, 0, -0.08), 0.22);
  } else if (shot === 4) {
    // The seed hovers over the fan; all three phones build the same board, together.
    { const p = smooth(prog(t, CUT[4], CUT[4] + 0.6)); tag.visible = true; tag.position.set(lerp(-0.08, 0, p), lerp(0.1, 0.075, p), lerp(-0.085, -0.06, p)); tag.rotation.set(-0.9, 0, Math.sin(t * 2) * 0.03); tag.scale.setScalar(1.15); }
    const build = prog(t, T.samePuzzle - 0.15, E(4) - 0.05);
    phones.forEach((p) => p.show(t < T.samePuzzle - 0.15 ? { mode: 'blank' } : { placed: build * TILING_A.length }));
    view = glide(t, CUT[4], CUT[5], VIEW.seedIn, VIEW.fan, VIEW.fanIn, 0.6);
    if (t > T.recipe - 0.05) label.show(t < T.sameSeed - 0.05 ? '🍰 Same recipe, same cake' : '🧵 Same seed, same puzzle', t < T.sameSeed - 0.05 ? T.recipe - 0.05 : T.sameSeed - 0.05, t);
    frameLight(V(0, 0, -0.04), 0.3);
  } else if (shot === 5) {
    // The seed flies off; the magnifier comes in; a second answer flickers; a clue settles it.
    if (t < CUT[5] + 0.5) { const p = smooth(prog(t, CUT[5], CUT[5] + 0.45)); tag.visible = true; tag.position.set(0, 0.075 + 0.4 * p, -0.06 - 0.2 * p); tag.rotation.set(-0.9, 0, 0); tag.scale.setScalar(1.15); }
    const alt = t > T.second - 0.05 && t < T.changes + 0.3 ? (Math.floor((t - T.second) * 5) % 2 ? 0.4 : 1) : 0;
    phones[1].show({ placed: 99, alt, fixed: smooth(prog(t, T.changes - 0.05, T.changes + 0.3)) });
    lens.visible = true;
    const inP = smooth(prog(t, T.checks - 0.1, T.checks + 0.35));
    lens.position.set(lerp(0.2, 0.012, inP), 0.035, lerp(-0.1, -0.012, inP)); lens.rotation.set(0, -0.6, 0);
    view = glide(t, CUT[5], CUT[6], VIEW.fanIn, VIEW.lens, VIEW.lensIn, 0.6);
    if (t > T.one - 0.05) label.show(t < T.second - 0.05 ? '☝️ Exactly one answer' : t < T.changes - 0.05 ? '❌ A second answer?' : t < T.only - 0.05 ? '🔧 Change a clue' : '✅ Only one answer', t < T.second - 0.05 ? T.one - 0.05 : t < T.changes - 0.05 ? T.second - 0.05 : t < T.only - 0.05 ? T.changes - 0.05 : T.only - 0.05, t);
    frameLight(V(0, 0, -0.02), 0.2);
  } else if (shot === 6) {
    // The magnifier leaves; a tablet slides in: different board with the built-in random, the same with our own.
    if (t < CUT[6] + 0.45) { const p = smooth(prog(t, CUT[6], CUT[6] + 0.4)); lens.visible = true; lens.position.set(lerp(0.012, 0.3, p), 0.035 + 0.1 * p, -0.012); lens.rotation.set(0, -0.6, 0); }
    tablet.visible = true;
    const inP = smooth(prog(t, CUT[6] + 0.1, CUT[6] + 0.6));
    place(tablet, [lerp(0.5, TABLET.x, inP), 0, TABLET.z, lerp(-0.4, -0.05, inP)]);
    const ours = t > T.own - 0.05;
    tablet.show(ours ? { placed: prog(t, T.own - 0.05, T.matches) * TILING_A.length, date: 'Sat 7 Nov' } : { placed: 99, tiling: TILING_B, palette: 1 });
    view = glide(t, CUT[6], CUT[7], VIEW.lensIn, VIEW.twin, VIEW.twinIn, 0.6);
    if (t > T.random - 0.05) label.show(!ours ? (t < T.notSame - 0.05 ? '🎲 Built-in random…' : '❌ Not always the same') : t < E(6) - 0.2 ? '🧵 So we wrote our own' : '✅ Matches everyone', !ours ? (t < T.notSame - 0.05 ? T.random - 0.05 : T.notSame - 0.05) : t < E(6) - 0.2 ? T.own - 0.05 : E(6) - 0.2, t);
    frameLight(V(0.08, 0, -0.03), 0.3);
  } else if (shot === 7) {
    // The real game: home with the daily patch, a solved board, the quilt.
    if (t < CUT[7] + 0.5) { tablet.visible = true; const p = smooth(prog(t, CUT[7], CUT[7] + 0.45)); place(tablet, [lerp(TABLET.x, 0.55, p), 0, TABLET.z, -0.05 - 0.3 * p]); tablet.show({ placed: 99 }); }
    phones[1].image(t < T.solve - 0.1 ? shotHome : t < T.quilt - 0.1 ? shotSolved : shotQuilt);
    view = glide(t, CUT[7], END, VIEW.twinIn, VIEW.reveal, VIEW.revealIn, 0.6);
    const b = eBack(clamp(prog(t, T.name - 0.05, T.name + 0.2)));
    badge.style.opacity = String(clamp(b * 3)); badge.style.transform = `translateX(-50%) scale(${0.8 + 0.2 * b})`;
    small.style.opacity = String(clamp(prog(t, T.free - 0.05, T.free + 0.2)));
    frameLight(V(0, 0, -0.02), 0.2);
  } else {
    // The end: the whole table, easing back; the phone still showing the quilt.
    phones[1].image(shotQuilt);
    view = glide(t, END - 0.05, DURATION, VIEW.revealIn, VIEW.wide, VIEW.wideEnd, 1.1);
    frameLight(V(0, 0, -0.1), 0.45);
  }
  aim(view);

  hook.update(t);
  end.update(t, shot === 9 ? END : Infinity, ASK);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((s, line) => ({ t: line === QUESTION.line ? ASK : s, line })),
  mix: { voice: 'clear', sounds: 0.4 },
  music: { mood: 'calm', seed: 1106, level: 0.3, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[4], kind: 'hero' }, { start: CUT[4], end: CUT[7], kind: 'device' }, { start: CUT[7], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[4], CUT[7]] },
  info: { cover: +(T.nobody + 0.6).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), end: +END.toFixed(2), ask: +ASK.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
