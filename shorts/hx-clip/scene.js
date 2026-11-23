/*
 * HEXAVO shortcut #3: get back what you copied. A sunny home-office desk, a Windows laptop and a Mac side by side:
 *
 *   0  hook from frame 0: copies fly into a stack on the Windows screen, a counter runs to 25 (the cover)
 *   1  down to the keys: ⊞ Win and V press and glow; up: the clipboard panel, the pointer clicks "Turn on"
 *   2  Win + V again: recent copies cascade in; the address is picked and lands in the note
 *   3  the pin on the address; the screen restarts; Win + V: only the pinned one is left
 *   4  across to the Mac: a card copied from a website (pink, bold); down to ⌥ ⇧ ⌘ V; up: it lands in the letter
 *      in the letter's own style
 *   5  the end card: which will you try first?
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { BRAND, FONT, accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { COPIES, PINNED, WIN_SPOTS, buildDesk, buildLaptop, paintMac, paintWindows } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

await document.fonts.load('64px "Noto Color Emoji"', '📋📌🌅☕📝🎉🌐');

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.12, gap: 0.12, pauses: { 0: 0.05, 1: 0.15, 2: 0.25, 3: 0.3, 4: 0.2 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.4;
const ASK = Math.max(starts[QUESTION.line], END + 0.5);
const dur = (i, k) => VOICE[i].captions[k][1] - VOICE[i].captions[k][0];
// Word times measured with Whisper on the trimmed lines (15 Nov 2026), from the start of each line.
const T = {
  win: starts[1] + 0.2, v: starts[1] + 0.74,
  up1: starts[1] + 0.95, turnOn: starts[1] + 1.75,
  win2: starts[2] + 0.2, v2: starts[2] + 0.78, list: starts[2] + 0.95,
  pick: starts[2] + 2.55,
  open3: starts[3] - 0.4, pin: starts[3] + 0.3,
  restart: starts[3] + 1.6, back: starts[3] + 2.95,
  mac: starts[4] - 0.25, keysM: starts[4] + 0.5,
  opt: starts[4] + 0.96, shift: starts[4] + 1.68, cmd: starts[4] + 2.3, mv: starts[4] + 2.8,
  up4: starts[4] + 3.15, fly: starts[4] + 3.5,
};
T.reopen = T.back + 0.25;
const DURATION = Math.ceil(Math.max(END + 2.9, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#fff6ea',
  backdrop: ['#efe6da', '#efe6da'],
  envIntensity: 0.6,
  hemi: ['#fff8ee', '#8a6f55', 0.85],
  key: { color: '#fff1da', intensity: 2.3, position: [0.9, 1.5, -0.7] },
  shadow: 0.7,
  lens: null,
  bloom: null,
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.016, vignette: 0.14, aberration: 0.0005, warmth: 0.03, saturation: 1.06, contrast: 1.04 },
});
scene.add(light.target);
const SUN = light.position.clone();
camera.near = 0.01; camera.far = 12; camera.updateProjectionMatrix();
{ const fill = new THREE.DirectionalLight('#dbe9ff', 0.45); fill.position.set(-1, 0.8, 1.2); scene.add(fill); }

scene.add(buildDesk());
const win = buildLaptop({ paint: paintWindows });
win.group.position.set(-0.2, 0, 0.02); win.group.rotation.y = 0.07;
scene.add(win.group);
const mac = buildLaptop({ mac: true, paint: paintMac });
mac.group.position.set(0.21, 0, 0.02); mac.group.rotation.y = -0.07;
scene.add(mac.group);
scene.updateMatrixWorld(true);

const normalOf = (lap) => V(0, 0, 1).applyQuaternion(lap.lid.getWorldQuaternion(new THREE.Quaternion()));
const screenAt = (lap, px, py) => lap.lid.localToWorld(V((px / 1600 - 0.5) * lap.SW, 0.1035 + (0.5 - py / 1000) * lap.SH, 0.0015));
function screenView(lap, px, py, d) { const p = screenAt(lap, px, py), c = p.clone().addScaledVector(normalOf(lap), d); return [c.x, c.y, c.z, p.x, p.y, p.z, 40]; }
const keyAt = (lap, name) => lap.keys[name].holder.getWorldPosition(new THREE.Vector3());
const mid = (a, b) => a.clone().add(b).multiplyScalar(0.5);
const keyView = (p, d = 0.3, dx = 0) => [p.x + dx, p.y + d * 0.78, p.z + d * 0.62, p.x + dx, p.y, p.z - 0.005, 40];

const winKeys = mid(keyAt(win, 's2'), keyAt(win, 'V'));
const macKeys = mid(mid(keyAt(mac, 's2'), keyAt(mac, 's3')), mid(keyAt(mac, 'lshift'), keyAt(mac, 'V')));
const VIEW = {
  hook: screenView(win, 800, 430, 0.6), hookIn: screenView(win, 800, 430, 0.56),
  win: screenView(win, 800, 520, 0.52), winIn: screenView(win, 800, 520, 0.48),
  winKeys: keyView(winKeys, 0.3), winKeysIn: keyView(winKeys, 0.27),
  both: (() => { const a = screenAt(win, 1300, 520), b = screenAt(mac, 300, 520), m = mid(a, b); const n = normalOf(win).add(normalOf(mac)).normalize(); const c = m.clone().addScaledVector(n, 0.75); return [c.x, c.y + 0.06, c.z, m.x, m.y - 0.04, m.z, 40]; })(),
  mac: screenView(mac, 800, 520, 0.52), macIn: screenView(mac, 800, 520, 0.48),
  macKeys: keyView(macKeys, 0.32), macKeysIn: keyView(macKeys, 0.29),
  wide: [0.0, 0.62, 1.2, 0.0, 0.1, -0.12, 40], wideOut: [0.0, 0.66, 1.3, 0.0, 0.1, -0.12, 40],
};

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: 'Your PC remembers', at: 0, size: 74 },
  { html: accent('your last'), at: 0.4, size: 74 },
  { html: accent('25 copies 📋'), at: 0.6, size: 74 },
], { top: 262, fade: [starts[1] - 0.3, starts[1] - 0.05] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown, series: 'Shortcut #3 ⌨️' });
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const keyRow = el({ left: '0', right: '0', top: '262px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', fontFamily: FONT, opacity: '0' });
const capEls = [0, 1, 2, 3].map((k) => {
  const plus = k ? el({ position: 'relative', color: '#fff', fontWeight: '900', fontSize: '54px', textShadow: '0 4px 12px rgba(0,0,0,.6)', opacity: '0' }, keyRow, '+') : null;
  const cap = el({ position: 'relative', minWidth: '150px', height: '150px', padding: '0 18px', boxSizing: 'border-box', borderRadius: '28px', background: 'linear-gradient(#ffffff, #e9e5dc)', border: `5px solid ${BRAND.navy}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: BRAND.navy, boxShadow: `0 12px 0 ${BRAND.navy}, 0 22px 28px rgba(0,0,0,.45)` }, keyRow);
  const big = el({ position: 'relative', fontSize: '66px', fontWeight: '800', lineHeight: '1' }, cap);
  const small = el({ position: 'relative', fontSize: '24px', fontWeight: '700', marginTop: '4px', color: '#5b6475' }, cap);
  return { cap, big, small, plus };
});
function showKeys(set, t, downs, up) {
  keyRow.style.opacity = '1';
  capEls.forEach(({ cap, big, small, plus }, k) => {
    const on = k < set.length;
    cap.style.display = on ? 'flex' : 'none';
    if (plus) plus.style.display = on ? 'block' : 'none';
    if (!on) return;
    big.textContent = set[k][0]; small.textContent = set[k][1];
    small.style.display = set[k][1] ? 'block' : 'none';
    const shown = eBack(clamp(prog(t, downs[k] - 0.12, downs[k] + 0.08)));
    const down = t >= downs[k] && t < up ? 1 : 0;
    if (plus) plus.style.opacity = String(clamp(shown * 3));
    cap.style.opacity = String(clamp(shown * 3));
    cap.style.transform = `translateY(${down * 10}px) scale(${0.6 + 0.4 * shown})`;
    cap.style.boxShadow = `0 ${12 - down * 9}px 0 ${BRAND.navy}, 0 ${22 - down * 12}px 28px rgba(0,0,0,.45)`;
    cap.style.background = down ? 'linear-gradient(#fff7dc, #ffe3a1)' : 'linear-gradient(#ffffff, #e9e5dc)';
  });
}
const WIN_SET = [['⊞', 'Win'], ['V', '']];
const MAC_SET = [['⌥', 'option'], ['⇧', 'shift'], ['⌘', 'command'], ['V', '']];

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (bokeh) bokeh.uniforms.focus.value = camera.position.distanceTo(look);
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
/** Through a middle view: from `a` to `m` then on to `b`, over `len`. */
const via = (t, at, a, m, b, len) => { const p = prog(t, at, at + len); return p < 0.5 ? mix(a, m, smooth(p * 2)) : mix(m, b, smooth(p * 2 - 1)); };

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const keyDown = (t, deep = 0.75) => { say(t, 'clack', 0.24, { pitch: deep }); say(t + 0.005, 'click', 0.1, { pitch: 0.8 }); };
  const click = (t) => say(t, 'click', 0.16, { pitch: 1.25 });
  // Hook: copies landing on the stack, faster and faster.
  for (let k = 0; k < 25; k++) say(hookAt(k + 1), 'tick', 0.07 + (k % 5 === 0 ? 0.04 : 0), { pitch: 1.2 });
  say(hookAt(25) + 0.05, 'pop', 0.2, { pitch: 1.1 });
  keyDown(T.win, 0.7); keyDown(T.v, 0.85);
  say(T.up1, 'whoosh', 0.12, { dur: 0.35 }); say(T.up1 + 0.2, 'pop', 0.16, { pitch: 1.2 });
  click(T.turnOn); say(T.turnOn + 0.05, 'chime', 0.12, { pitch: 1568 });
  keyDown(T.win2, 0.7); keyDown(T.v2, 0.85);
  for (let k = 0; k < 5; k++) say(T.list + k * 0.07, 'tick', 0.07, { pitch: 1.3 });
  click(T.pick); say(T.pick + 0.15, 'pop', 0.18, { pitch: 1.3 });
  for (let k = 0; k < 10; k++) say(T.pick + 0.25 + k * 0.035, 'tick', 0.04);
  say(T.open3, 'pop', 0.14, { pitch: 1.1 });
  click(T.pin); say(T.pin + 0.04, 'chime', 0.12, { pitch: 2093 });
  say(T.restart, 'whoosh', 0.14, { dur: 0.5, pitch: 0.7 }); say(T.back, 'chime', 0.12, { pitch: 1046.5 });
  say(T.reopen, 'pop', 0.16, { pitch: 1.2 });
  say(T.mac, 'whoosh', 0.16, { dur: 0.7 });
  say(T.keysM, 'whoosh', 0.1, { dur: 0.35 });
  keyDown(T.opt, 0.7); keyDown(T.shift, 0.66); keyDown(T.cmd, 0.72); keyDown(T.mv, 0.85);
  say(T.up4, 'whoosh', 0.12, { dur: 0.35 });
  say(T.fly + 0.4, 'pop', 0.2, { pitch: 1.2 }); say(T.fly + 0.5, 'chime', 0.12, { pitch: 1318 });
  end.sounds(END).forEach((s) => sounds.push(s));
}
/** When copy number `n` (1..25) lands in the hook: quick, then quicker. */
function hookAt(n) { const span = Math.max(1.8, starts[1] - 0.9); return span * Math.pow((n - 1) / 24, 0.75); }
function hookCount(t) { let n = 0; for (let k = 1; k <= 25; k++) if (t >= hookAt(k)) n = k; return n; }

/* ---------------------------------------------------------------- render --- */

function pointerPath(t, keys) {
  // keys: [[time, [x, y]], ...]; eases between them.
  let p = keys[0][1];
  for (let k = 1; k < keys.length; k++) { const [at, to] = keys[k]; if (t < at - 0.35) break; const q = smooth(prog(t, at - 0.35, at)); p = [lerp(p[0], to[0], q), lerp(p[1], to[1], q)]; }
  return p;
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const held = (down, up) => (t < down ? 0 : t < down + 0.06 ? (t - down) / 0.06 : t < up ? 1 : Math.max(0, 1 - (t - up) / 0.08));

  // The Windows screen.
  const on = t >= T.turnOn + 0.08;
  const openA = clamp(prog(t, T.up1 + 0.15, T.up1 + 0.45)) * (1 - clamp(prog(t, T.pick + 0.2, T.pick + 0.45)));
  const openB = clamp(prog(t, T.open3, T.open3 + 0.3)) * (1 - clamp(prog(t, T.restart - 0.05, T.restart + 0.1)));
  const openC = clamp(prog(t, T.reopen, T.reopen + 0.3));
  const panel = t < T.pick + 0.5 ? openA : t < T.restart + 0.2 ? openB : openC;
  const rs = t > T.restart && t < T.back ? prog(t, T.restart, T.back) : 0;
  const pasteText = COPIES[PINNED].text;
  const pasted = t < T.pick + 0.25 ? '' : pasteText.slice(0, Math.round(clamp(prog(t, T.pick + 0.25, T.pick + 0.6)) * pasteText.length));
  let ptr = null, click = 0;
  if (t > T.up1 && t < T.turnOn + 0.6) { ptr = pointerPath(t, [[0, [1150, 820]], [T.turnOn, WIN_SPOTS.turnOn]]); click = clamp(1 - Math.abs(t - T.turnOn) / 0.15); }
  else if (t > T.list && t < T.pick + 0.6) { ptr = pointerPath(t, [[0, [1120, 700]], [T.pick, WIN_SPOTS.item(PINNED)]]); click = clamp(1 - Math.abs(t - T.pick) / 0.15); }
  else if (t > T.open3 && t < T.restart) { ptr = pointerPath(t, [[0, [1150, 800]], [T.pin, WIN_SPOTS.pin(PINNED)]]); click = clamp(1 - Math.abs(t - T.pin) / 0.15); }
  win.show({
    count: t < starts[1] ? hookCount(t) : 0,
    panel: Math.round(panel * 20) / 20, on, hoverOn: t > T.turnOn - 0.05 && t < T.turnOn + 0.1 ? 1 : 0,
    list: t < T.list ? 0 : 5, cascade: Math.round(clamp(prog(t, T.list, T.list + 0.4)) * 10) / 10,
    only: t >= T.back, pinned: t < T.pin ? 0 : Math.round(clamp(prog(t, T.pin, T.pin + 0.3)) * 10) / 10 + (t > T.pin + 0.3 ? 0.001 : 0),
    pick: t > T.pick - 0.05 && t < T.pick + 0.4 ? PINNED : -1,
    pasted, caret: Math.floor(t * 2.4) % 2 === 0 && t > T.pick, restart: Math.round(rs * 30) / 30,
    pointer: ptr ? ptr.map(Math.round) : null, click: Math.round(click * 10) / 10,
  });
  mac.show({
    copied: t > T.mac + 0.2 ? Math.round(clamp(prog(t, T.mac + 0.2, T.mac + 0.5)) * 10) / 10 : 0,
    fly: Math.round(clamp(prog(t, T.fly, T.fly + 0.45)) * 20) / 20,
    pasted: Math.round(clamp(prog(t, T.fly + 0.35, T.fly + 1.2)) * 20) / 20,
  });
  // The keys.
  win.press('s2', held(T.win, T.up1 + 0.1)); win.press('V', held(T.v, T.up1 + 0.1));
  mac.press('s2', held(T.opt, T.up4 + 0.1)); mac.press('lshift', held(T.shift, T.up4 + 0.1)); mac.press('s3', held(T.cmd, T.up4 + 0.1)); mac.press('V', held(T.mv, T.up4 + 0.1));

  keyRow.style.opacity = '0'; label.hide();
  let view;
  const K1 = starts[1] - 0.4;
  if (t < K1) {
    view = push(t, 0, K1, VIEW.hook, VIEW.hookIn);
    frameLight(win.group.position, 0.4);
  } else if (t < T.up1) {
    view = glide(t, K1, T.up1, VIEW.hookIn, VIEW.winKeys, VIEW.winKeysIn, 0.4);
    showKeys(WIN_SET, t, [T.win, T.v], T.up1 + 0.1);
    frameLight(winKeys, 0.3);
  } else if (t < T.mac) {
    view = t < starts[2] ? glide(t, T.up1, starts[2], VIEW.winKeysIn, VIEW.win, VIEW.winIn, 0.45) : push(t, starts[2], T.mac, VIEW.winIn, VIEW.win);
    if (t < starts[2]) label.show('📋 Turn on clipboard history', T.up1 + 0.3, t);
    else if (t < T.list + 0.1) showKeys(WIN_SET, t, [T.win2, T.v2], T.list);
    else if (t < T.open3) label.show('🕘 Your recent copies', T.list + 0.1, t);
    else if (t < T.restart) label.show('📌 Pin the ones you use', T.open3 + 0.1, t);
    else label.show('🔄 Still there after a restart', T.restart + 0.1, t);
    frameLight(win.group.position, 0.4);
  } else if (t < T.keysM) {
    view = via(t, T.mac, VIEW.win, VIEW.both, VIEW.mac, T.keysM - T.mac - 0.02);
    if (t > T.mac + 0.1) label.show('💻 On a Mac', T.mac + 0.1, t);
    frameLight(V(0, 0.05, 0), 0.5);
  } else if (t < T.up4) {
    view = glide(t, T.keysM, T.up4, VIEW.mac, VIEW.macKeys, VIEW.macKeysIn, 0.45);
    showKeys(MAC_SET, t, [T.opt, T.shift, T.cmd, T.mv], T.up4 + 0.1);
    frameLight(macKeys, 0.3);
  } else if (t < END) {
    view = glide(t, T.up4, END, VIEW.macKeysIn, VIEW.mac, VIEW.macIn, 0.45);
    if (t > T.fly + 0.4) label.show('✨ Matches the text around it', T.fly + 0.4, t);
    frameLight(mac.group.position, 0.4);
  } else {
    view = push(t, END, DURATION, VIEW.wide, VIEW.wideOut);
    frameLight(V(0, 0.05, -0.05), 0.6);
  }
  aim(view);
  hook.update(t);
  end.update(t, t >= END ? END : Infinity, ASK);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((s, line) => ({ t: line === QUESTION.line ? ASK : s, line })),
  mix: { voice: 'clear', sounds: 0.45 },
  music: { mood: 'lofi', seed: 1503, level: 0.26, warm: true, scenes: [{ start: 0, end: starts[1], kind: 'device' }, { start: starts[1], end: T.mac, kind: 'hero' }, { start: T.mac, end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [T.list, T.fly] },
  info: { cover: 1.6, duration: DURATION, end: +END.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])) },
});
