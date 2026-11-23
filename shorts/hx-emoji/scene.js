/*
 * HEXAVO shortcut #2: the emoji keyboard. A sunny café table, a mint laptop, one beat a line:
 *
 *   0  hook, from frame 0: "Congrats" types itself into a chat, key by key (the cover)
 *   1  down to the keys: ⊞ Win, then full stop, press and glow on their words
 *   2  up to the screen: the emoji panel bursts open, emojis cascading in
 *   3  "cake" types into its search; 🎂 is picked and drops into the message
 *   4  the bottom-row caps flip to Mac ones; control, command, space
 *   5  🎉 joins it; the message is sent; pull back over the café
 *   6  the end card: send this to a friend
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { BRAND, FONT, accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { GRID, buildCafe, buildLaptop } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

await document.fonts.load('64px "Noto Color Emoji"', '🎂🎉😀');

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.15, gap: 0.12, pauses: { 0: 0.05, 1: 0.1, 2: 0.2, 3: 0.35, 4: 0.15, 5: 0.25 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const ASK = Math.max(starts[QUESTION.line], END + 0.5);
const CUT = starts.map((s, i) => (i ? s - 0.06 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let s = 0; CUT.forEach((at, i) => { if (t >= at) s = i; }); return t >= END ? 9 : s; };
const T = {
  win: C(1, 1) + 0.25, dot: C(1, 2) + 0.2,
  boom: starts[2],
  search: starts[3] + 0.15, pick: E(3) + 0.05,
  mac: starts[4], ctrl: C(4, 1) + 0.15, cmd: C(4, 2), space: C(4, 3),
  any: starts[5], party: starts[5] + 0.45, send: E(5) - 0.1,
};
const DURATION = Math.ceil(Math.max(END + 2.9, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const HOOK = 'Congrats ';

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#fff4e6',
  backdrop: ['#f3e7d8', '#f3e7d8'],
  envIntensity: 0.75,
  hemi: ['#fff8ec', '#a68a6c', 0.85],
  key: { color: '#fff1d8', intensity: 2.4, position: [0.8, 1.6, -0.9] },
  shadow: 0.7,
  lens: { focus: 0.5, aperture: 0.00003, maxblur: 0.005 },
  bloom: [0.92, 0.3, 1.2],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.018, vignette: 0.16, aberration: 0.0007, warmth: 0.04, saturation: 1.07, contrast: 1.04 },
});
scene.add(light.target);
const SUN = light.position.clone();
camera.near = 0.01; camera.far = 12; camera.updateProjectionMatrix();
{ const fill = new THREE.DirectionalLight('#dbe9ff', 0.5); fill.position.set(-1, 0.8, 1.2); scene.add(fill); }

scene.add(buildCafe());
const lap = buildLaptop();
lap.group.position.set(-0.04, 0, 0.04);
scene.add(lap.group);
scene.updateMatrixWorld(true);

/** A point on the laptop screen (canvas pixels) in world space, and the screen's facing direction. */
const NORMAL = V(0, 0, 1).applyQuaternion(lap.lid.getWorldQuaternion(new THREE.Quaternion()));
function screenAt(px, py) { return lap.lid.localToWorld(V((px / 1600 - 0.5) * lap.SW, 0.103 + (0.5 - py / 1000) * lap.SH, 0.0015)); }
/** A view looking straight at screen pixel (px, py) from `d` metres. */
function screenView(px, py, d) { const p = screenAt(px, py), c = p.clone().addScaledVector(NORMAL, d); return [c.x, c.y, c.z, p.x, p.y, p.z, 40]; }
/** A key's world position. */
const keyAt = (name) => lap.keys[name].holder.getWorldPosition(new THREE.Vector3());

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: 'Still copying emojis', at: 0.05, size: 80 },
  { html: accent('from your phone? 📱'), at: 0.55, size: 80 },
], { top: 262, fade: [starts[1] - 0.3, starts[1] - 0.05] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown, series: 'Shortcut #2 ⌨️' });
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const keyRow = el({ left: '0', right: '0', top: '262px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '18px', fontFamily: FONT, opacity: '0' });
const capEls = [0, 1, 2].map((k) => {
  const plus = k ? el({ position: 'relative', color: '#fff', fontWeight: '900', fontSize: '64px', textShadow: '0 4px 12px rgba(0,0,0,.6)', opacity: '0' }, keyRow, '+') : null;
  const cap = el({ position: 'relative', minWidth: '170px', height: '170px', padding: '0 22px', boxSizing: 'border-box', borderRadius: '30px', background: 'linear-gradient(#ffffff, #e9e5dc)', border: `5px solid ${BRAND.navy}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: BRAND.navy, boxShadow: `0 14px 0 ${BRAND.navy}, 0 24px 30px rgba(0,0,0,.45)` }, keyRow);
  const big = el({ position: 'relative', fontSize: '76px', fontWeight: '800', lineHeight: '1' }, cap);
  const small = el({ position: 'relative', fontSize: '28px', fontWeight: '700', marginTop: '4px', color: '#5b6475' }, cap);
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
    const shown = eBack(clamp(prog(t, downs[k] - 0.12, downs[k] + 0.08)));
    const down = t >= downs[k] && t < up ? 1 : 0;
    if (plus) plus.style.opacity = String(clamp(shown * 3));
    cap.style.opacity = String(clamp(shown * 3));
    cap.style.transform = `translateY(${down * 12}px) scale(${0.6 + 0.4 * shown})`;
    cap.style.boxShadow = `0 ${14 - down * 11}px 0 ${BRAND.navy}, 0 ${24 - down * 14}px 30px rgba(0,0,0,.45)`;
    cap.style.background = down ? 'linear-gradient(#fff7dc, #ffe3a1)' : 'linear-gradient(#ffffff, #e9e5dc)';
  });
}
const WIN_SET = [['⊞', 'Win'], ['.', 'full stop']];
const MAC_SET = [['⌃', 'control'], ['⌘', 'command'], ['␣', 'space']];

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

const keysCentre = keyAt('s2').clone().add(keyAt('period')).multiplyScalar(0.5);
const macCentre = keyAt('s1').clone().add(keyAt('space')).multiplyScalar(0.5);
/** A close view of one key (or a point), from the front and above, `d` metres away. */
const keyView = (p, d = 0.3, dx = 0) => [p.x + dx, p.y + d * 0.78, p.z + d * 0.62, p.x + dx, p.y, p.z - 0.005, 40];
const VIEW = {
  win: keyView(keyAt('s2'), 0.3, 0.02),
  winIn: keyView(keyAt('s2'), 0.28, 0.02),
  dot: keyView(keyAt('period'), 0.3, -0.02),
  dotIn: keyView(keyAt('period'), 0.28, -0.02),
  chat: screenView(800, 560, 0.5),
  chatIn: screenView(800, 560, 0.46),
  panel: screenView(800, 560, 0.5),
  panelIn: screenView(800, 560, 0.47),
  keys: [keysCentre.x, keysCentre.y + 0.42, keysCentre.z + 0.44, keysCentre.x, keysCentre.y, keysCentre.z - 0.01, 40],
  keysIn: [keysCentre.x, keysCentre.y + 0.4, keysCentre.z + 0.42, keysCentre.x, keysCentre.y, keysCentre.z - 0.01, 40],
  mac: keyView(macCentre, 0.36, -0.022),
  macIn: keyView(macCentre, 0.34, -0.022),
  wide: [0.05, 0.62, 1.25, -0.03, 0.1, -0.08, 40],
  wideOut: [0.06, 0.66, 1.35, -0.03, 0.1, -0.08, 40],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
const typeTimes = (word, from, step) => [...word].map((_, k) => from + k * step);
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const tap = (t, pitch = 1.3) => say(t, 'click', 0.13, { pitch });
  const keyDown = (t, deep = 0.75) => { say(t, 'clack', 0.24, { pitch: deep }); say(t + 0.005, 'click', 0.1, { pitch: 0.8 }); };
  // Hook: "Congrats " typed from the first frame.
  typeTimes(HOOK, 0.0, 0.13).forEach((t, k) => tap(t, 1.2 + (k % 3) * 0.1));
  keyDown(T.win, 0.7); keyDown(T.dot, 0.85);
  // Boom: the panel bursts open, emojis cascade in.
  say(T.boom - 0.05, 'whoosh', 0.14, { dur: 0.35, pitch: 1.5 }); say(T.boom, 'pop', 0.26, { pitch: 1.1 });
  for (let k = 0; k < 12; k++) say(T.boom + 0.08 + k * 0.035, 'tick', 0.05, { pitch: 1.4 });
  // The search: "cake" typed; 🎂 picked, a pop and a chime as it lands.
  typeTimes('cake', T.search, 0.16).forEach((t) => tap(t, 1.35));
  say(T.pick, 'pop', 0.22, { pitch: 1.4 }); say(T.pick + 0.05, 'chime', 0.14, { pitch: 1568 });
  // The caps flip to Mac; control, command, space; the panel again.
  for (let k = 0; k < 6; k++) say(CUT[4] + 0.6 + k * 0.07, 'tick', 0.07, { pan: -0.6 + k * 0.2 });
  keyDown(T.ctrl, 0.7); keyDown(T.cmd, 0.72); keyDown(T.space, 0.55);
  // 🎉 joins; the message is sent with a whoosh.
  say(T.party, 'pop', 0.2, { pitch: 1.6 }); say(T.party + 0.04, 'chime', 0.12, { pitch: 2093 });
  say(T.send, 'whoosh', 0.18, { dur: 0.35, pitch: 1.7 }); say(T.send + 0.12, 'pop', 0.16, { pitch: 1.2 });
  end.sounds(END).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // What the chat shows.
  const typedN = Math.min(HOOK.length, Math.floor(t / 0.13) + 1);
  const filterN = t < T.search ? 0 : Math.min(4, Math.floor((t - T.search) / 0.16) + 1);
  const emojis = (t >= T.pick ? '🎂' : '') + (t >= T.party ? '🎉' : '');
  const panel = t < T.boom - 0.05 ? 0 : t < T.pick + 0.3 ? eBack(clamp(prog(t, T.boom - 0.05, T.boom + 0.25))) : 1 - smooth(clamp(prog(t, T.pick + 0.3, T.pick + 0.55)));
  // The Mac panel pops open as the camera arrives at the screen, after Space.
  const OPEN2 = T.space + 0.5;
  const panel2 = t > OPEN2 && t < T.party + 0.35 ? eBack(clamp(prog(t, OPEN2, OPEN2 + 0.25))) * (1 - smooth(clamp(prog(t, T.party + 0.1, T.party + 0.35)))) : 0;
  const filter = t > T.pick + 0.3 ? '' : 'cake'.slice(0, filterN);
  lap.show({
    typed: HOOK.slice(0, typedN).trimEnd() + (typedN >= HOOK.length ? ' ' : ''),
    emojis,
    panel: Math.round(Math.max(panel, panel2) * 40) / 40,
    cascade: Math.round(clamp(prog(t, T.boom, T.boom + 0.6)) * 20) / 20,
    filter: panel2 > 0 ? '' : filter,
    pick: t > T.pick - 0.25 && t < T.pick + 0.3 ? 0 : panel2 > 0 && t > T.party - 0.25 ? GRID.indexOf('🎉') : -1,
    sent: Math.round(clamp(prog(t, T.send, T.send + 0.35)) * 20) / 20,
    caret: Math.floor(t * 2.4) % 2 === 0,
  });
  // The keys.
  const held = (down, up) => (t < down ? 0 : t < down + 0.06 ? (t - down) / 0.06 : t < up ? 1 : Math.max(0, 1 - (t - up) / 0.08));
  lap.press('s2', held(T.win, T.boom + 0.25));
  lap.press('period', held(T.dot, T.boom + 0.25));
  lap.press('s1', held(T.ctrl, E(4) + 0.15));
  lap.press('s3', held(T.cmd, E(4) + 0.15));
  lap.press('space', held(T.space, E(4) + 0.15));
  lap.layout(clamp(prog(t, CUT[4] + 0.6, T.ctrl - 0.1)));

  keyRow.style.opacity = '0'; label.hide();
  let view;
  if (shot === 0) {
    view = push(t, 0, CUT[1], VIEW.chat, VIEW.chatIn);
    frameLight(V(-0.04, 0.1, -0.1), 0.4);
  } else if (shot === 1) {
    // Close on the Windows key as it goes down, then across to the full stop as that goes down.
    view = t < T.dot - 0.35 ? glide(t, CUT[1], T.dot - 0.35, VIEW.chatIn, VIEW.win, VIEW.winIn, 0.5) : glide(t, T.dot - 0.35, CUT[2], VIEW.winIn, VIEW.dot, VIEW.dotIn, 0.33);
    if (t < T.win - 0.15) label.show('⊞ On Windows', CUT[1] + 0.2, t);
    else showKeys(WIN_SET, t, [T.win, T.dot], T.boom + 0.25);
    frameLight(keysCentre, 0.3);
  } else if (shot === 2 || shot === 3) {
    view = shot === 2 ? glide(t, CUT[2], CUT[3], VIEW.dotIn, VIEW.panel, VIEW.panelIn, 0.45) : push(t, CUT[3], CUT[4], VIEW.panelIn, VIEW.panel);
    if (shot === 2 && t > T.boom + 0.15) label.show('💥 Every emoji', T.boom + 0.15, t);
    if (shot === 3) label.show(t < T.pick ? '🔍 Type to search' : '🎂 Found it', t < T.pick ? CUT[3] + 0.1 : T.pick, t);
    frameLight(V(-0.04, 0.1, -0.1), 0.4);
  } else if (shot === 4) {
    // Down to the keys for control, command, space; then straight back up to the screen to see what they did.
    view = t < T.space + 0.12 ? glide(t, CUT[4], T.space + 0.12, VIEW.panel, VIEW.mac, VIEW.macIn, 0.55) : swoop(t, T.space + 0.12, VIEW.macIn, VIEW.chat, 0.4);
    if (t < T.ctrl - 0.1) label.show('💻 On a Mac', T.mac + 0.2, t);
    else showKeys(MAC_SET, t, [T.ctrl, T.cmd, T.space], E(4) + 0.15);
    frameLight(macCentre, 0.3);
  } else if (shot === 5) {
    view = t < T.send ? push(t, CUT[5], T.send, VIEW.chat, VIEW.chatIn) : glide(t, T.send, END, VIEW.chatIn, VIEW.wide, VIEW.wideOut, 0.7);
    if (t > T.any) label.show(t < T.send ? '💬 Any app you type in' : '📨 Sent!', t < T.send ? T.any : T.send, t);
    frameLight(V(0, 0.05, -0.05), 0.6);
  } else {
    view = push(t, END, DURATION, VIEW.wideOut, [0.07, 0.69, 1.42, -0.03, 0.1, -0.08, 40]);
    frameLight(V(0, 0.05, -0.05), 0.6);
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
  music: { mood: 'whimsy', seed: 1213, level: 0.26, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[3], kind: 'hero' }, { start: CUT[3], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[2]] },
  info: { cover: 0.75, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), end: +END.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])) },
});
