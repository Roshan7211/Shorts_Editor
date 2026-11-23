/*
 * HEXAVO shortcut #1: reopen a closed tab. One desk, one beat a line:
 *
 *   0  hook, from frame 0: the pointer is on the tab's ✕; click; the tab shrinks away, whoosh (the cover)
 *   1  down to the keyboard: command, shift, T press in time with the words, each glowing; big keys on screen
 *   2  up to the screen: the tab springs back, sparkle and chime
 *   3  wide: T again, the tab before comes back too
 *   4  the Mac caps flip over to Windows ones; control, shift, T
 *   5  pull back on the desk: the four browsers named
 *   6  the end card: save this
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { BRAND, FONT, accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { buildDesk, buildKeyboard, buildMonitor } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.15, gap: 0.12, pauses: { 0: 0.05, 1: 0.1, 2: 0.25, 3: 0.2, 4: 0.15, 5: 0.15 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.3;
const ASK = Math.max(starts[QUESTION.line], END + 0.5);
const CUT = starts.map((s, i) => (i ? s - 0.06 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let s = 0; CUT.forEach((at, i) => { if (t >= at) s = i; }); return t >= END ? 9 : s; };
const T = {
  click: 0.12,
  cmd: C(1, 0) + 0.25, shift: C(1, 1), t1: C(1, 2),
  back: starts[2],
  again: C(3, 0) + 0.25, before: C(3, 1),
  windows: C(4, 0), ctrl: C(4, 1) + 0.2, shift2: C(4, 2), t2: C(4, 3),
  browsers: starts[5],
};
const DURATION = Math.ceil(Math.max(END + 2.9, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#2a2c3a',
  backdrop: ['#2b2a33', '#2b2a33'],
  envIntensity: 0.45,
  hemi: ['#d8dcff', '#3a2a22', 0.45],
  key: { color: '#ffd9a8', intensity: 1.6, position: [0.9, 1.4, 0.6] },
  shadow: 0.8,
  lens: { focus: 0.5, aperture: 0.00009, maxblur: 0.005 },
  bloom: [0.92, 0.3, 1.2],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.022, vignette: 0.24, aberration: 0.0008, warmth: 0.04, saturation: 1.08, contrast: 1.06 },
});
scene.add(light.target);
const SUN = light.position.clone();
camera.near = 0.01; camera.far = 10; camera.updateProjectionMatrix();

scene.add(buildDesk());
const kb = buildKeyboard();
const mon = buildMonitor();
scene.add(kb.group, mon.group);
// The screen's cool light on the keyboard and desk, and the lamp's warm pool.
{ const s = new THREE.PointLight('#a9c4ff', 0.9, 1.2, 1.6); s.position.set(0, 0.37, -0.15); scene.add(s); }
{ const l = new THREE.PointLight('#ffcf94', 1.1, 1.6, 1.5); l.position.set(0.45, 0.4, -0.25); scene.add(l); }

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: 'Closed a tab', at: 0.05, size: 96 },
  { html: accent('by mistake? 😱'), at: 0.45, size: 96 },
], { top: 262, fade: [starts[1] - 0.3, starts[1] - 0.05] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown, series: 'Shortcut #1 ⌨️' });
// Big keycaps at the top, pressed in time with the 3D keys: for anyone watching with the sound off.
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const keyRow = el({ left: '0', right: '0', top: '262px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '18px', fontFamily: FONT, opacity: '0' });
const capEls = [0, 1, 2].map((k) => {
  const plus = k ? el({ position: 'relative', color: '#fff', fontWeight: '900', fontSize: '64px', textShadow: '0 4px 12px rgba(0,0,0,.6)', opacity: '0' }, keyRow, '+') : null;
  const cap = el({ position: 'relative', minWidth: '170px', height: '170px', padding: '0 22px', boxSizing: 'border-box', borderRadius: '30px', background: 'linear-gradient(#ffffff, #e9e5dc)', border: `5px solid ${BRAND.navy}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: BRAND.navy, boxShadow: `0 14px 0 ${BRAND.navy}, 0 24px 30px rgba(0,0,0,.45)` }, keyRow);
  const big = el({ position: 'relative', fontSize: '82px', fontWeight: '800', lineHeight: '1' }, cap);
  const small = el({ position: 'relative', fontSize: '28px', fontWeight: '700', marginTop: '4px', color: '#5b6475' }, cap);
  return { cap, big, small, plus };
});
function showKeys(set, t, downs, up) {
  keyRow.style.opacity = '1';
  set.forEach(([b, s], k) => { capEls[k].big.textContent = b; capEls[k].small.textContent = s; });
  capEls.forEach(({ cap, plus }, k) => {
    const shown = eBack(clamp(prog(t, downs[k] - 0.12, downs[k] + 0.08)));
    // The plus before a key appears with it, never on its own.
    if (plus) plus.style.opacity = String(clamp(shown * 3));
    const down = t >= downs[k] && t < up ? 1 : 0;
    cap.style.opacity = String(clamp(shown * 3));
    cap.style.transform = `translateY(${down * 12}px) scale(${0.6 + 0.4 * shown})`;
    cap.style.boxShadow = `0 ${14 - down * 11}px 0 ${BRAND.navy}, 0 ${24 - down * 14}px 30px rgba(0,0,0,.45)`;
    cap.style.background = down ? 'linear-gradient(#e9fbff, #c5f1ff)' : 'linear-gradient(#ffffff, #e9e5dc)';
  });
}
const MAC_SET = [['⌘', 'command'], ['⇧', 'shift'], ['T', '']];
const WIN_SET = [['Ctrl', 'control'], ['⇧', 'shift'], ['T', '']];
const chipRow = el({ left: '0', right: '0', top: '300px', display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px', padding: '0 150px', fontFamily: FONT, opacity: '0' });
const chips = ['Chrome', 'Safari', 'Edge', 'Firefox'].map((n) => el({ position: 'relative', padding: '12px 26px 14px', borderRadius: '999px', background: 'rgba(11,16,40,.86)', border: `4px solid ${BRAND.cyan}`, color: '#fff', fontWeight: '800', fontSize: '46px' }, chipRow, `${n} ✓`));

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
const swoop = (t, a, from, to, len = 0.5) => mix(from, to, smooth(prog(t, a, a + len)));
const glide = (t, a, b, from, to, drift, len = 0.5) => (t < a + len ? swoop(t, a, from, to, len) : push(t, a + len, b, to, drift));

const VIEW = {
  tabs: [-0.085, 0.515, 0.11, -0.085, 0.505, -0.29, 40],
  tabsIn: [-0.085, 0.513, 0.08, -0.085, 0.505, -0.29, 40],
  keys: [-0.097, 0.27, 0.6, -0.097, 0.022, 0.135, 40],
  keysIn: [-0.097, 0.26, 0.57, -0.097, 0.022, 0.135, 40],
  tabs2: [0.02, 0.515, 0.14, 0.02, 0.505, -0.29, 40],
  tabs2In: [0.02, 0.513, 0.11, 0.02, 0.505, -0.29, 40],
  wide: [-0.06, 0.44, 1.0, -0.07, 0.27, -0.1, 40],
  wideIn: [-0.06, 0.43, 0.95, -0.07, 0.27, -0.1, 40],
  board: [-0.093, 0.3, 0.62, -0.093, 0.022, 0.135, 40],
  boardIn: [-0.093, 0.29, 0.59, -0.093, 0.022, 0.135, 40],
  desk: [0.0, 0.58, 1.12, -0.02, 0.2, -0.1, 40],
  deskOut: [0.0, 0.61, 1.2, -0.02, 0.2, -0.1, 40],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const keyDown = (t, deep = 0.7) => { say(t, 'clack', 0.3, { pitch: deep }); say(t + 0.005, 'click', 0.12, { pitch: 0.7 }); };
  const keyUp = (t) => say(t, 'tick', 0.08);
  // Hook: the mouse click, the tab whooshing away, a little pop as it goes.
  say(0.02, 'whoosh', 0.06, { dur: 0.25, pitch: 1.6 }); say(T.click, 'click', 0.22, { pitch: 1.1 }); say(T.click + 0.05, 'whoosh', 0.16, { dur: 0.4, pitch: 1.3 }); say(T.click + 0.35, 'pop', 0.12, { pitch: 0.7 });
  // Command, shift, T.
  keyDown(T.cmd, 0.65); keyDown(T.shift, 0.62); keyDown(T.t1, 0.8);
  // It's back: pop, sparkle chimes, keys up.
  say(T.back - 0.05, 'pop', 0.22, { pitch: 1.4 }); say(T.back, 'chime', 0.16, { pitch: 1568 }); say(T.back + 0.07, 'chime', 0.12, { pitch: 2093 }); say(T.back + 0.3, 'tick', 0.08);
  // Again: T taps, the second tab back.
  keyDown(T.again, 0.8); say(T.before + 0.05, 'pop', 0.2, { pitch: 1.5 }); say(T.before + 0.1, 'chime', 0.14, { pitch: 2349 }); keyUp(T.before + 0.4);
  // The caps flip to Windows: a run of ticks across the row; then control, shift, T.
  for (let k = 0; k < 8; k++) say(T.windows + 0.05 + k * 0.06, 'tick', 0.07, { pan: -0.6 + k * 0.17 });
  keyDown(T.ctrl, 0.65); keyDown(T.shift2, 0.62); keyDown(T.t2, 0.8); keyUp(E(4) + 0.15);
  // The browsers: a pop for each.
  [0, 1, 2, 3].forEach((k) => say(C(5, 0) + 0.25 + k * 0.45, 'pop', 0.1, { pitch: 1.2 + k * 0.1 }));
  end.sounds(END).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */


function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // The tabs: 'trip' was closed before we start; 'brief' closes at the click; both come back.
  const briefW = t < T.back - 0.1 ? 1 - smooth(clamp(prog(t, T.click + 0.02, T.click + 0.38))) : eBack(clamp(prog(t, T.back - 0.1, T.back + 0.25)));
  const tripW = t < T.before - 0.05 ? 0 : eBack(clamp(prog(t, T.before - 0.05, T.before + 0.3)));
  const active = t < T.click + 0.1 ? 'brief' : t < T.back - 0.1 ? 'sales' : t < T.before - 0.05 ? 'brief' : 'trip';
  const sparkle = t > T.back - 0.1 && t < T.back + 0.6 ? { id: 'brief', p: Math.round(prog(t, T.back - 0.1, T.back + 0.6) * 20) / 20 }
    : t > T.before - 0.05 && t < T.before + 0.6 ? { id: 'trip', p: Math.round(prog(t, T.before - 0.05, T.before + 0.6) * 20) / 20 } : null;
  // The pointer: on the brief tab's ✕ at the start, then away.
  const away = smooth(clamp(prog(t, T.click + 0.2, T.click + 0.7)));
  const cursor = away < 1 ? [Math.round(lerp(676, 840, away)), Math.round(lerp(112, 420, away))] : null;
  mon.show({ tabs: [{ id: 'sales', w: 1 }, { id: 'brief', w: +briefW.toFixed(3) }, { id: 'trip', w: +tripW.toFixed(3) }, { id: 'recipe', w: 1 }], active, cursor, press: t > T.click - 0.03 && t < T.click + 0.08 ? 1 : 0, hover: t < T.click + 0.05 ? 'brief' : null, sparkle });

  // The keys: each goes down on its word and stays down while held; all come up after the result.
  const held = (down, up) => (t < down ? 0 : t < down + 0.06 ? (t - down) / 0.06 : t < up ? 1 : Math.max(0, 1 - (t - up) / 0.08));
  ['command', 'shift', 'T', 'control'].forEach((k) => kb.press(k, 0));
  kb.press('command', Math.max(held(T.cmd, T.back + 0.3), held(T.again - 0.3, T.before + 0.4) * (t < T.windows ? 1 : 0)));
  kb.press('shift', Math.max(held(T.shift, T.back + 0.3), held(T.again - 0.3, T.before + 0.4) * (t < T.windows ? 1 : 0), held(T.shift2, E(4) + 0.15)));
  kb.press('T', Math.max(held(T.t1, T.back + 0.3), held(T.again, T.again + 0.18), held(T.t2, E(4) + 0.15)));
  kb.press('control', held(T.ctrl, E(4) + 0.15));
  kb.layout(clamp(prog(t, CUT[4] + 0.65, T.ctrl - 0.1)));

  keyRow.style.opacity = '0'; chipRow.style.opacity = '0'; label.hide();
  let view;
  if (shot === 0) {
    view = push(t, 0, CUT[1], VIEW.tabs, VIEW.tabsIn);
    frameLight(V(-0.1, 0.4, -0.3), 0.4);
  } else if (shot === 1) {
    view = glide(t, CUT[1], CUT[2], VIEW.tabsIn, VIEW.keys, VIEW.keysIn, 0.5);
    showKeys(MAC_SET, t, [T.cmd, T.shift, T.t1], T.back + 0.3);
    frameLight(V(-0.08, 0, 0.12), 0.25);
  } else if (shot === 2) {
    view = glide(t, CUT[2], CUT[3], VIEW.keysIn, VIEW.tabs, VIEW.tabsIn, 0.45);
    showKeys(MAC_SET, t, [T.cmd, T.shift, T.t1], T.back + 0.3);
    if (t > T.back + 0.05) label.show('🎉 It\'s back!', T.back + 0.05, t);
    if (t > T.back + 0.05) keyRow.style.opacity = '0';
    frameLight(V(-0.1, 0.4, -0.3), 0.4);
  } else if (shot === 3) {
    // Stay on the tabs, moving across to where the one before comes back.
    view = glide(t, CUT[3], CUT[4], VIEW.tabsIn, VIEW.tabs2, VIEW.tabs2In, 0.5);
    showKeys(MAC_SET, t, [CUT[3], CUT[3], T.again], T.before + 0.4);
    frameLight(V(-0.05, 0.4, -0.3), 0.4);
  } else if (shot === 4) {
    view = glide(t, CUT[4], CUT[5], VIEW.tabs2In, VIEW.board, VIEW.boardIn, 0.6);
    if (t < T.ctrl - 0.1) label.show('🪟 On Windows', T.windows, t);
    else showKeys(WIN_SET, t, [T.ctrl, T.shift2, T.t2], E(4) + 0.15);
    frameLight(V(-0.02, 0, 0.12), 0.3);
  } else if (shot === 5) {
    view = glide(t, CUT[5], END, VIEW.boardIn, VIEW.desk, VIEW.deskOut, 0.6);
    chipRow.style.opacity = '1';
    chips.forEach((c, k) => { const p = eBack(clamp(prog(t, C(5, 0) + 0.25 + k * 0.45, C(5, 0) + 0.45 + k * 0.45))); c.style.opacity = String(clamp(p * 3)); c.style.transform = `scale(${0.6 + 0.4 * p})`; });
    frameLight(V(0, 0.2, -0.1), 0.7);
  } else {
    view = push(t, END, DURATION, VIEW.deskOut, [0.0, 0.64, 1.27, -0.02, 0.2, -0.1, 40]);
    frameLight(V(0, 0.2, -0.1), 0.7);
  }
  aim(view);
  bokeh.uniforms.aperture.value = shot === 1 || shot === 4 ? 0.00006 : 0.000015;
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
  mix: { voice: 'clear', sounds: 0.45 },
  music: { mood: 'upbeat', seed: 1112, level: 0.26, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[3], kind: 'hero' }, { start: CUT[3], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[2]] },
  info: { cover: 0.62, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), end: +END.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])) },
});
