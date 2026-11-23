/*
 * What's inside the Statue of Liberty? A toy statue opened up, in the voice-first style of the London Eye and the
 * Tower Ravens (no captions, never silent, a camera that never stops). One shot a line:
 *
 *   0  hook: in from the harbour to her; "open her up": the two halves slide apart
 *   1  her skin: a piece of copper beside two stacked coins, thinner than both
 *   2  up the iron pylon inside her; an Eiffel Tower rises from the lawn beside her
 *   3  the armature bars, flexing, the skin hanging on them
 *   4  closed again: the wind, and she sways; the torch most
 *   5  a visitor climbing the stair, round and round
 *   6  down the middle of the double helix: one going up, one coming down, never meeting
 *   7  the crown's 25 windows; then the view out of them over the harbour to New York
 *   8  up the arm: the ladder to the torch, and the locked gate at its foot
 *   9  copper to green: days and nights going by, the brown going green
 *  10  golden hour round her; the question
 *
 * Facts are in script.js; the statue and its island are world.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { H, HAND, SHEET, STATUE_Y, buildEiffel, buildHarbour, buildSheet, buildStatue, buildWind } from './world.js';
import { buildDad } from './crowd.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Beats where a line lands; they are filled with the harbour's sound, never silent.
const clock = timeline(VOICE, { lead: 0.12, gap: 0.3, pauses: { 0: 0.7, 1: 0.5, 2: 0.3, 3: 0.5, 4: 0.6, 5: 0.3, 6: 0.6, 7: 0.6, 8: 0.7, 9: 0.3 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.5) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.1 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  open: C(0, 1), eiffel: C(2, 2) - 0.1, sway: C(4, 1), meet: C(6, 3), view: C(7, 2) - 0.1, gate: C(8, 2) - 0.1, green: C(9, 1),
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 44,
  tint: '#eef3fa',
  backdrop: ['#4f8fdf', '#8dbcef', '#e2ecf3'],
  envIntensity: 0.6,
  hemi: ['#e4eeff', '#8f8f7a', 0.6],
  key: { color: '#fff0da', intensity: 2.4, position: [-30, 50, 40] },
  shadow: 30,
  lens: { focus: 30, aperture: 0.00008, maxblur: 0.003 },
  bloom: [0.1, 0.4, 1.0],
});
scene.fog = new THREE.Fog('#d4e2ee', 200, 700);
scene.add(light.target);
const SUN = light.position.clone(), SUN_COLOUR = light.color.clone(), GOLDEN = new THREE.Color('#ffc58a');
const hemi = scene.children.find((o) => o.isHemisphereLight);
camera.far = 1500;

const harbour = buildHarbour();
const statue = buildStatue();
const sheet = buildSheet();
const eiffel = buildEiffel();
const wind = buildWind(V(0, STATUE_Y, 0));
scene.add(harbour, statue, sheet, eiffel, wind);
eiffel.position.set(14, 1.6, -4);
// Two small visitors on the stair: one climbing, one coming down.
const climbers = [buildDad(), buildDad()];
climbers[0].dress('#e63946', '#1d3557'); climbers[1].dress('#457b9d', '#e9c46a');
climbers.forEach((c) => { c.scale.setScalar(0.45); scene.add(c); });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 44], t = 0) {
  camera.position.set(px + Math.sin(t * 0.9) * 0.03, py + Math.sin(t * 1.1 + 1) * 0.02, pz + Math.cos(t * 0.7) * 0.03);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half, near) {
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, far: 200 }); cam.updateProjectionMatrix(); }
}
const track = (t, a, b, from, to) => mix(from, to, clamp(prog(t, a, b)));
const orbit = (t, a, b, c, r, h, a0, a1, lift = 0, fov = 44) => { const ang = lerp(a0, a1, clamp(prog(t, a, b))); return [c.x + Math.sin(ang) * r, c.y + h, c.z + Math.cos(ang) * r, c.x, c.y + lift, c.z, fov]; };
const S = (x, y, z) => V(x, STATUE_Y + y, z);
const at = (p, q, fov = 44) => [p.x, p.y, p.z, q.x, q.y, q.z, fov];

/** Day, night or between. */
function lighting(night, golden = 0) {
  light.color.copy(SUN_COLOUR).lerp(GOLDEN, golden).lerp(new THREE.Color('#8fa8ff'), night);
  light.intensity = lerp(2.4, 0.4, night);
  hemi.intensity = lerp(0.6, 0.15, night);
}

/* --------------------------------------------------------------- the sound --- */

// The voice on top; under it the harbour, never silent: water, wind, gulls, a ferry's horn; and the action.
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const span = (a, b, kind, gain, more = {}) => { if (b > a) say(a, kind, gain, { dur: b - a, ...more }); };
  span(0, DURATION, 'water', 0.05);
  span(0, DURATION, 'wind', 0.04);
  span(0, DURATION, 'birds', 0.03, { density: 1.0 });
  // Gulls, now and then (the bird chirps pitched up); a ferry horn far off.
  say(0.4, 'whoosh', 0.12, { dur: 1.0 });
  say(CUT[2] - 0.6, 'honk', 0.04, { dur: 0.8, pitch: 0.35 });
  // Opening her up: a long metal groan, a clunk as the halves stop.
  say(T.open - 0.1, 'creak', 0.14, { dur: 1.2, pitch: 0.5 }); say(T.open + 1.0, 'thud', 0.14, { pitch: 0.5 });
  // The skin and the coins: a coin set down, a tap on the copper.
  say(CUT[1] + 0.3, 'clack', 0.1, { pitch: 1.6 }); say(CUT[1] + 0.5, 'clack', 0.08, { pitch: 1.8 }); say(E(1) + 0.05, 'glass', 0.1, { pitch: 1.2 });
  // Up the iron: ticks and creaks of the frame; the Eiffel Tower rising.
  for (let at = CUT[2]; at < T.eiffel; at += 0.45) say(at, 'click', 0.05, { pitch: 0.5 });
  say(T.eiffel, 'whoosh', 0.12, { dur: 0.8 }); say(T.eiffel + 0.8, 'chime', 0.08, { pitch: 1568 });
  // The armature flexing: little metal creaks.
  for (let k = 0; k < 6; k++) say(CUT[3] + 0.3 + k * 0.45, 'creak', 0.06, { dur: 0.3, pitch: 1.4 });
  // The wind: a big gust, the statue creaking as she leans.
  say(T.sway - 0.3, 'wind', 0.14, { dur: 3.2 }); say(T.sway + 0.4, 'creak', 0.1, { dur: 1.4, pitch: 0.4 });
  // Footsteps on metal stairs, up and up; then two lots, passing.
  for (let at = CUT[5]; at < CUT[7]; at += 0.28) say(at, 'click', 0.045, { pitch: 0.7 + ((at * 7) % 1) * 0.2 });
  // The crown: the wind at the windows; a gull; then the view, a ferry horn.
  say(T.view, 'honk', 0.05, { dur: 0.9, pitch: 0.35 });
  // The arm: the ladder rattles; the gate's lock clacks shut, in the beat.
  for (let k = 0; k < 5; k++) say(CUT[8] + 0.2 + k * 0.32, 'clack', 0.05, { pitch: 0.9 });
  say(E(8) + 0.05, 'clack', 0.2, { pitch: 0.6 }); say(E(8) + 0.1, 'thud', 0.14, { pitch: 0.8 });
  // Twenty years: days going by.
  for (let k = 0; k < 6; k++) say(CUT[9] + 0.3 + k * 0.5, 'whoosh', 0.04, { dur: 0.4 });
  say(END + 0.05, 'chime', 0.1, { pitch: 2093 });
  const LASTS = { thud: 0.15, clack: 0.06, chime: 0.35, glass: 0.12 };
  const speaking = LINES.map((_, i) => (i === QUESTION.line ? [ASK, ASK + VOICE[i].duration] : [starts[i], E(i)]));
  for (const e of sounds) {
    const end = e.t + (e.dur ?? LASTS[e.kind] ?? 0.3);
    if (e.gain > 0.14 && speaking.some(([a, b]) => Math.min(end, b - 0.05) - Math.max(e.t, a + 0.05) > 0)) e.gain = 0.14;
  }
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a';
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '96px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:72px">What's inside the</span><br><span style="color:${YELLOW}">Statue of Liberty?</span> 🗽`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

/** A visitor on stair h at height y, facing along the stair. */
function onStair(c, h, y, t) {
  c.visible = true;
  c.position.copy(statue.stairAt(h, y));
  const a = statue.stairAngle(h, y);
  c.rotation.y = a + (h ? -Math.PI / 2 : Math.PI / 2);
  c.dance(t * 2, 0); c.arms.forEach(({ shoulder }, i) => { shoulder.rotation.x = Math.sin(t * 8 + i * Math.PI) * 0.5; });
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.2 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 10 : shotAt(t);
  harbour.flow(t);
  lighting(0);
  statue.open(0); statue.copper(1); statue.sway(0); statue.flex(t, 0); statue.armFront.visible = statue.shoulderBall.visible = true; statue.frontBrace.forEach((m) => { m.visible = true; });
  eiffel.visible = false; wind.blow(t, 0);
  climbers.forEach((c) => { c.visible = false; });
  let view;

  if (shot === 0) {
    // In from the water to her, and on "open her up" she comes apart down the middle.
    statue.open(coverStill ? 0 : smooth(clamp(prog(t, T.open, T.open + 1.1))));
    view = coverStill ? [6, 10, 34, 0, STATUE_Y + 5, 0, 50] : track(t, 0, CUT[1], [20, 4, 62, 0, STATUE_Y + 6, 0, 50], [5, 17, 26, 0, STATUE_Y + 7, 0, 50]);
    frameLight(S(0, 6, 0), 20, 0.3);
  } else if (shot === 1) {
    // Her skin, beside two coins, seen dead level and from the same distance: thinner than the two together.
    sheet.slide(smooth(clamp(prog(t, CUT[1], CUT[1] + 1.4))));
    view = track(t, CUT[1], CUT[2], [SHEET.x + 3.3, 0.06, SHEET.z + 11.5, SHEET.x + 2.35, 0.06, SHEET.z + 3.2, 13], [SHEET.x + 1.7, 0.06, SHEET.z + 7.0, SHEET.x + 2.35, 0.06, SHEET.z + 3.2, 9]);
    frameLight(SHEET, 4, 0.02);
  } else if (shot === 2) {
    // Up the iron inside her; then, beside her, the Eiffel Tower rising out of the lawn.
    statue.open(1);
    if (t < T.eiffel) {
      const q = clamp(prog(t, CUT[2], T.eiffel));
      view = [0.8, STATUE_Y + 0.8 + q * 10, 5.6, 0, STATUE_Y + 2.5 + q * 10, 0, 50];
      frameLight(S(0, 6, 0), 10, 0.05);
    } else {
      eiffel.visible = true; const grow = smooth(clamp(prog(t, T.eiffel, T.eiffel + 1.2)));
      eiffel.scale.set(2.2, 2.2 * Math.max(0.01, grow), 2.2);
      view = track(t, T.eiffel, CUT[3], [30, 14, 34, 6, 14, 0, 50], [34, 16, 30, 6, 15, 0, 50]);
      frameLight(V(6, 10, 0), 24, 0.3);
    }
  } else if (shot === 3) {
    // The armature bars, flexing; the skin hanging on them.
    statue.open(0.35); statue.flex(t, 1);
    view = track(t, CUT[3], CUT[4], [0.6, STATUE_Y + 6.4, 3.4, -1.4, STATUE_Y + 6, 0, 46], [0.2, STATUE_Y + 7.2, 3.2, -1.4, STATUE_Y + 7, 0, 46]);
    frameLight(S(0, 7, 0), 6, 0.05);
  } else if (shot === 4) {
    // Closed again; the wind blows, and she sways, the torch most of all.
    const gust = clamp(prog(t, T.sway - 0.4, T.sway + 0.3)) * (1 - clamp(prog(t, CUT[5] - 0.6, CUT[5])));
    statue.sway(Math.sin(t * 2.2) * 0.03 * gust);
    wind.blow(t, gust);
    view = track(t, CUT[4], CUT[5], [-38, 12, 6, 0, STATUE_Y + 7, 0, 50], [-12, 28, 34, 0, STATUE_Y + 9, 0, 50]);
    frameLight(S(0, 8, 0), 20, 0.3);
  } else if (shot === 5) {
    // A visitor climbing the stair, round and round; the camera going up with them.
    statue.open(1);
    const y = lerp(0.6, 5.5, clamp(prog(t, CUT[5], CUT[6])));
    onStair(climbers[0], 0, y, t);
    // From the open cut, rising with them at the same speed: the stair turning, not the camera.
    const c = statue.stairAt(0, y);
    statue.frontBrace.forEach((m) => { m.visible = false; });
    view = [0.5, c.y + 0.5, 4.2, 0, c.y + 0.2, 0, 34];
    frameLight(c, 4, 0.05);
  } else if (shot === 6) {
    // Down the middle of the stair from the crown: one going up, one coming down, never meeting.
    statue.open(1);
    const q = clamp(prog(t, CUT[6], CUT[7]));
    onStair(climbers[0], 0, lerp(4, 9, q), t); onStair(climbers[1], 1, lerp(11, 6, q), t + 0.4);
    statue.frontBrace.forEach((m) => { m.visible = false; });
    view = [0.02, STATUE_Y + 12.6 - q * 0.8, 0.03, 0, STATUE_Y + 3, 0, 62];
    frameLight(S(0, 7, 0), 5, 0.05);
  } else if (shot === 7) {
    if (t < T.view) {
      // The crown's 25 windows, close, the camera sweeping across them.
      const q = clamp(prog(t, CUT[7], T.view)), a = lerp(-0.9, 0.9, q);
      view = [Math.sin(a) * 3.2, STATUE_Y + H.crown + 0.2, Math.cos(a) * 3.2, 0, STATUE_Y + H.crown + 0.1, 0, 40];
      frameLight(S(0, H.crown, 0), 4, 0.05);
    } else {
      // Out of them, over the harbour to New York.
      const q = clamp(prog(t, T.view, CUT[8]));
      view = [-0.1, STATUE_Y + H.crown, 1.3, -70 + q * 60, STATUE_Y + H.crown - 6, 120, 50];
      frameLight(S(0, H.crown, 10), 30, 0.05);
    }
  } else if (shot === 8) {
    // Up the arm, along the ladder to the torch; then the locked gate at the bottom.
    statue.open(1); statue.armFront.visible = false; statue.shoulderBall.visible = false;
    const off = V(-3.6, STATUE_Y, 0);
    const lb = V(-1.75, H.shoulder + 0.2, 0.1).add(off), lt = HAND.clone().add(V(0, 1.0, 0)).add(off);
    if (t < T.gate) {
      const q = clamp(prog(t, CUT[8], T.gate)), p = lb.clone().lerp(lt, 0.15 + q * 0.75);
      // From the open cut side: the front of the arm is taken away, the ladder inside it.
      view = [-2.2, p.y - 0.2, p.z + 2.8, p.x, p.y + 0.3, p.z, 46];
    } else {
      view = track(t, T.gate, CUT[9], [-2.6, lb.y + 0.6, lb.z + 1.6, lb.x, lb.y - 0.2, lb.z, 42], [-3.4, lb.y, lb.z + 0.6, lb.x, lb.y - 0.2, lb.z, 36]);
    }
    frameLight(lb, 6, 0.05);
  } else if (shot === 9) {
    // Twenty years: day after day going by, and the shiny brown going green.
    const q = clamp(prog(t, CUT[9] + 0.2, END - 0.2));
    statue.copper(smooth(clamp(prog(t, T.green - 0.3, END - 0.4))));
    lighting(q > 0 && q < 1 ? Math.max(0, Math.sin(q * 6 * Math.PI)) ** 2 * 0.8 : 0);
    view = track(t, CUT[9], END, [22, 12, 34, 0, STATUE_Y + 7, 0, 46], [4, 22, 34, 0, STATUE_Y + 8, 0, 46]);
    frameLight(S(0, 8, 0), 20, 0.3);
  } else {
    // Golden hour round her, New York beyond.
    lighting(0, 0.7);
    view = orbit(t, END, DURATION, S(0, 0, 0), 32, -2, 0.2, 1.0, 6, 50);
    frameLight(S(0, 6, 0), 26, 0.3);
  }
  aim(view, t);

  headline.style.opacity = coverStill ? '1' : '0';
  const ending = t > END;
  tagline.style.opacity = String(ending ? clamp(prog(t, END, END + 0.2)) : 0);
  follow.update(t, ending ? FOLLOW_AT : Infinity);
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
  music: { mood: 'calm', seed: 1886, level: 0.2, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[7], kind: 'device' }, { start: CUT[7], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'clear', sounds: 0.3 },
  info: { speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
