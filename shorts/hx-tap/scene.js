/*
 * HEXAVO "Everyday tech, explained" #1: How does one tap pay? One place, a sunny café counter, one shot a line:
 *
 *   0  hook: the card swings in and taps; the headline pops in with the voice (the cover)
 *   1  the reader's field rises; the card turns see-through: coil, energy, the chip wakes
 *   2  the one-time code pops out and goes in; a red copy tries again and breaks
 *   3  the card goes, the phone comes: card number flips to a stand-in number; tap
 *   4  the town of banks rises out of the counter; the payment races shop's bank -> network -> your bank; approved
 *   5  the twist: the coins only go on hold; the phone says pending; later they move
 *   6  the end card: HEXAVO, follow, the question
 *
 * Facts in script.js; the place in world.js; the account's end card and labels in kit/hexavo.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { buildCafe, buildCard, buildCode, buildCup, buildField, buildPhone, buildTerminal, buildTown } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.1, 1: 0.05, 2: 0.3, 3: 0.1, 4: 0.4, 5: 0.25 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const ASK = Math.max(starts[QUESTION.line], END + 0.55);
const CUT = starts.map((s, i) => (i ? s - 0.06 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let s = 0; CUT.forEach((at, i) => { if (t >= at) s = i; }); return t >= END ? 6 : s; };
const at = (i, k, f = 0) => C(i, k) + f * ((k + 1 < VOICE[i].captions.length ? C(i, k + 1) : E(i)) - C(i, k));

const T = {
  how: C(0, 1), tap: at(0, 1, 0.8), coffee: C(0, 2),
  field: C(1, 1), bring: C(1, 2), coil: C(1, 3), hidden: C(1, 4), catches: C(1, 5), wake: C(1, 6),
  sends: C(2, 0), code: C(2, 1), only: C(2, 2), copy: C(2, 3), useless: C(2, 4),
  phone: C(3, 0), real: C(3, 1), standin: C(3, 2), made: C(3, 3),
  races: C(4, 0), shopB: C(4, 1), netB: C(4, 2), yours: C(4, 3), checks: C(4, 4), enough: C(4, 5), word: C(4, 6), approved: C(4, 7),
  twist: C(5, 0), moved: C(5, 1), hold: C(5, 2), pending: C(5, 3), app: C(5, 4), later: C(5, 5),
};
const DURATION = Math.ceil(Math.max(END + 3.0, ASK + VOICE[QUESTION.line].duration + 0.7) * 30) / 30;

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#fff3e2',
  backdrop: ['#e9d9c2', '#e9d9c2'],
  envIntensity: 0.75,
  hemi: ['#f4f7ff', '#9a8a7a', 0.8],
  key: { color: '#fff7ec', intensity: 2.6, position: [1.6, 2.6, 1.4] },
  shadow: 1,
  lens: { focus: 0.3, aperture: 0.00012, maxblur: 0.004 },
  // Bloom only on what gives off light (the packet, the LEDs); white surfaces stay clean.
  bloom: [0.1, 0.3, 2.2],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.02, vignette: 0.2, aberration: 0.0008, warmth: 0.015, saturation: 1.06, contrast: 1.06 },
});
scene.add(light.target);
const SUN = light.position.clone();
camera.near = 0.01; camera.far = 12; camera.updateProjectionMatrix();

const cafe = buildCafe();
const terminal = buildTerminal();
const cardM = buildCard();
const phone = buildPhone();
const cup = buildCup();
const town = buildTown();
const field = buildField(4);
const code = buildCode('7F·A3·9C');
const copy = buildCode('7F·A3·9C', '#ff6b6b');
scene.add(cafe, terminal, cardM, phone, cup, town.group, field, code, copy);
cup.position.set(0.13, 0, -0.06);
field.position.set(0, 0.034, -0.045);
// Sunlight through the window behind, a soft fill from the room.
{ const sun = new THREE.DirectionalLight('#ffe2b8', 1.1); sun.position.set(0.8, 1.2, -1.6); scene.add(sun); }

const HOVER = V(0, 0.052, -0.046);           // the card held over the screen
const TAP_AT = V(0, 0.04, -0.046);           // touching it
const PHONE_REST = V(-0.12, 0.0041, 0.03);      // where the phone lies after paying
const PHONE_HOVER = V(0, 0.07, -0.058);         // held over the reader, tilted 0.35 towards you
const CHIP = () => cardM.localToWorld(cardM.chipAt.clone());

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: 'Your card has', at: C(0, 0), size: 90 },
  { html: accent('no battery'), at: at(0, 0, 0.55), size: 120 },
  { html: 'So how does', at: T.how, size: 84 },
  { html: 'it pay?', at: at(0, 1, 0.35), size: 84 },
], { top: 262, fade: [starts[1] + 0.1, starts[1] + 0.35] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], focus = null) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = focus ?? camera.position.distanceTo(look);
}
/** Keeps the key light's shadows sharp around what is in shot. */
function frameLight(center, half) {
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const swoop = (t, a, from, to, len = 0.55) => mix(from, to, smooth(prog(t, a, a + len)));
/** Lifts a camera move in an arc (p 0..1 along it), so it passes over what lies between, not through it. */
const arc = (v, p, lift = 0.3) => { const w = [...v]; w[1] += Math.sin(clamp(p) * Math.PI) * lift; return w; };

// The views (x, y, z, look x, y, z, fov).
const VIEW = {
  hook: [0.085, 0.19, 0.37, -0.004, 0.035, -0.05, 40],
  hookIn: [0.075, 0.2, 0.33, -0.006, 0.04, -0.048, 40],
  top: [0.05, 0.33, 0.2, 0, 0.04, -0.035, 40],
  topIn: [0.045, 0.31, 0.18, 0, 0.04, -0.035, 40],
  code: [0.05, 0.18, 0.27, 0.008, 0.06, -0.046, 40],
  codeIn: [0.045, 0.17, 0.25, 0.008, 0.058, -0.046, 40],
  phone: [0.026, 0.34, 0.19, -0.009, 0.06, -0.06, 40],
  phoneIn: [0.022, 0.31, 0.165, -0.009, 0.06, -0.06, 40],
  town: [0.06, 1.08, 0.5, 0, 0.0, -0.245, 40],
  townIn: [0.055, 1.03, 0.45, 0, 0.0, -0.255, 40],
  coins: [-0.125, 0.43, -0.13, -0.045, 0.03, -0.5, 40],
  coinsIn: [-0.11, 0.39, -0.17, -0.045, 0.025, -0.5, 40],
  app: [-0.128, 0.4, 0.075, -0.128, 0.0, 0.032, 40],
  appIn: [-0.128, 0.38, 0.071, -0.128, 0.0, 0.032, 40],
  wide: [0.12, 0.5, 0.6, 0, 0.06, -0.3, 40],
  wideOut: [0.15, 0.56, 0.72, 0, 0.06, -0.3, 40],
  wideEnd: [0.17, 0.6, 0.78, 0, 0.06, -0.3, 40],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: the card swinging in from the first frame, the tap and the terminal's beep.
  say(0, 'whoosh', 0.12, { dur: 0.5 }); say(T.tap, 'click', 0.16); say(T.tap + 0.05, 'chime', 0.12, { pitch: 2637 });
  // The field: a soft rise; the coil filling with energy, the chip waking.
  say(T.field - 0.05, 'whoosh', 0.08, { dur: 0.6, pitch: 1.4 });
  for (let k = 0; k < 5; k++) say(T.catches + k * 0.09, 'tick', 0.05);
  say(T.wake + 0.2, 'chime', 0.1, { pitch: 1318.5 });
  // The code: out with a pop, in with a click; the copy breaks in the pause.
  say(T.code, 'pop', 0.14, { pitch: 1.3 }); say(T.only + 0.4, 'click', 0.12);
  say(T.copy, 'pop', 0.1, { pitch: 0.9 }); say(T.useless + 0.05, 'glass', 0.2);
  // The phone: in, the number flipping, the tap.
  say(starts[3] - 0.05, 'whoosh', 0.1, { dur: 0.45 }); say(T.standin, 'click', 0.1, { pitch: 1.4 }); say(E(3) - 0.15, 'chime', 0.12, { pitch: 2637 });
  // The town: each building lands, the payment runs, the bank checks, approved in the pause.
  [T.shopB, T.netB, T.yours].forEach((t) => { say(t - 0.1, 'thud', 0.16, { pitch: 1.3 }); say(t - 0.05, 'pop', 0.08, { pitch: 1.6 }); });
  say(T.races, 'whoosh', 0.1, { dur: 0.5, pitch: 1.2 });
  for (let k = 0; k < 4; k++) say(T.checks + k * 0.12, 'tick', 0.06);
  say(T.approved + 0.25, 'chime', 0.16, { pitch: 1568 }); say(E(4) + 0.08, 'kaching', 0.2);
  // The twist: the dome and lock clunk down; the app pings; later the coins roll on.
  say(T.hold + 0.25, 'clack', 0.16, { pitch: 0.8 }); say(T.hold + 0.4, 'click', 0.12);
  say(T.pending - 0.05, 'chime', 0.08, { pitch: 1046.5 });
  say(T.later, 'whoosh', 0.08, { dur: 0.6 }); say(T.later + 0.3, 'roll', 0.08, { dur: 0.8 }); say(E(5) + 0.1, 'kaching', 0.14);
  end.sounds(END).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

function setCard(pos, { rx = 0, ry = 0, rz = 0, show = true } = {}) {
  cardM.visible = show;
  cardM.position.copy(pos);
  cardM.rotation.set(rx, ry, rz);
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // Everything back to rest; each shot sets what it shows.
  cardM.xray(0); terminal.show('pay'); phone.show('wallet', 0);
  phone.visible = true; phone.position.copy(PHONE_REST); phone.rotation.set(0, 0.15, 0);
  code.visible = false; copy.visible = false; code.shatter(0); copy.shatter(0);
  field.update(t, 0);
  town.rise(0, 0, 0); town.road(0); town.packet(0, { show: false }); town.hold(0); town.spin(t);
  town.coins.visible = false; town.coins.position.copy(town.COIN); town.coins.scale.setScalar(1);
  label.hide();
  let view, focus = null;

  if (shot === 0) {
    // The card swings in from the top right, slows over the screen and taps at "tap".
    const p = smooth(prog(t, 0, T.tap));
    const from = V(0.02, 0.105, -0.03);
    const pos = from.clone().lerp(HOVER, p);
    pos.y += Math.sin(p * Math.PI) * 0.015;
    if (t > T.tap) pos.lerp(TAP_AT, 1 - Math.abs(prog(t, T.tap, T.tap + 0.3) * 2 - 1));
    setCard(pos, { rz: 0.5 * (1 - p), ry: 0.6 * (1 - p), rx: 0.1 * (1 - p) });
    if (t > T.tap) terminal.show('read', { p: prog(t, T.tap, E(0) + 0.3), leds: Math.min(4, 1 + Math.floor((t - T.tap) / 0.12)) });
    view = push(t, 0, CUT[1], VIEW.hook, VIEW.hookIn);
    focus = camera.position.distanceTo(cardM.position) * 0.6 + camera.position.distanceTo(V(0, 0.03, -0.045)) * 0.4;
    frameLight(V(0, 0, -0.03), 0.25);
  } else if (shot <= 2) {
    // Over the screen: the field, then the see-through card; then the code.
    const hoverY = HOVER.y + 0.004 * Math.sin(t * 2.2);
    setCard(V(0, hoverY, HOVER.z));
    const fieldOn = shot === 1 ? smooth(prog(t, T.field - 0.1, T.field + 0.3)) : 1 - smooth(prog(t, T.useless, E(2) + 0.2)) * 0.6;
    field.update(t, fieldOn);
    const x = shot === 1 ? smooth(prog(t, T.coil - 0.15, T.coil + 0.35)) : 1 - smooth(prog(t, T.only, T.only + 0.4));
    cardM.xray(x, { energy: shot === 1 ? smooth(prog(t, T.catches - 0.1, T.catches + 0.6)) : 1, awake: shot === 1 ? smooth(prog(t, T.wake + 0.1, T.wake + 0.5)) : 1 });
    terminal.show('read', { p: shot === 1 ? 0.25 : 0.25 + 0.75 * smooth(prog(t, T.only, T.only + 0.8)), leds: shot === 1 ? 1 + Math.round(2 * smooth(prog(t, T.catches, T.wake + 0.3))) : 4 });
    if (shot === 1) {
      view = t < T.coil - 0.2 ? push(t, CUT[1], T.coil - 0.2, VIEW.hookIn, VIEW.top) : push(t, T.coil - 0.2, CUT[2], VIEW.top, VIEW.topIn);
      if (t < T.coil - 0.2) view = swoop(t, CUT[1], VIEW.hookIn, VIEW.top, 0.6);
      if (t > T.field - 0.1) label.show(t < T.coil - 0.1 ? '📡 Radio field' : t < T.wake - 0.05 ? '🌀 Coil of wire' : '⚡ The chip wakes up', t < T.coil - 0.1 ? T.field - 0.1 : t < T.wake - 0.05 ? T.coil - 0.1 : T.wake - 0.05, t);
    } else {
      // The code rises from the chip, hangs to be read, and dives into the reader.
      const chip = CHIP();
      const rise = eBack(clamp(prog(t, T.code - 0.05, T.code + 0.3)));
      const dive = smooth(prog(t, T.only + 0.1, T.only + 0.55));
      code.visible = t > T.code - 0.05 && dive < 1;
      code.position.set(lerp(chip.x, 0, rise), lerp(chip.y, 0.078, rise), chip.z + 0.006);
      code.position.y = lerp(code.position.y, 0.034, dive);
      code.scale.setScalar(Math.max(0.001, rise * (1 - 0.6 * dive)));
      // The copy: the same code in red. It drops onto the card, is refused, and breaks apart in plain view.
      const made = eBack(clamp(prog(t, T.copy - 0.05, T.copy + 0.22)));
      const go = smooth(prog(t, T.copy + 0.25, T.useless + 0.1));
      copy.visible = t > T.copy - 0.05;
      copy.position.set(lerp(0.03, 0.012, go), lerp(0.088, 0.064, go), -0.03);
      copy.scale.setScalar(Math.max(0.001, made));
      copy.shatter(clamp(prog(t, T.useless + 0.1, T.useless + 0.8)));
      view = push(t, CUT[2], CUT[3], VIEW.code, VIEW.codeIn);
      if (t > T.sends && t < T.code - 0.08) label.show('📤 Your card details', T.sends, t);
      if (t > T.code - 0.08) label.show(t < T.copy - 0.05 ? '🔑 One-time code' : t < T.useless ? '📋 A copy?' : '❌ Useless', t < T.copy - 0.05 ? T.code - 0.08 : t < T.useless ? T.copy - 0.05 : T.useless, t);
    }
    frameLight(V(0, 0.03, -0.045), 0.2);
  } else if (shot === 3) {
    // The card slides away right; the phone comes in, screen up, its number flips; it taps.
    const away = smooth(prog(t, CUT[3], CUT[3] + 0.45));
    setCard(V(lerp(0, 0.16, away), HOVER.y + away * 0.03, HOVER.z), { rz: -0.4 * away, show: away < 1 });
    const come = smooth(prog(t, CUT[3] + 0.1, T.real));
    const tap = 1 - Math.abs(prog(t, E(3) - 0.35, E(3) + 0.15) * 2 - 1);
    phone.position.set(lerp(-0.18, 0, come), lerp(0.09, PHONE_HOVER.y, come) - 0.004 * clamp(tap), lerp(-0.02, PHONE_HOVER.z, come));
    phone.rotation.set(0.35 * come, lerp(0.6, 0, come), 0);
    phone.show('wallet', smooth(prog(t, T.standin - 0.1, T.standin + 0.3)));
    terminal.show(t > E(3) - 0.2 ? 'wait' : 'pay', { p: prog(t, E(3) - 0.2, E(3) + 0.4), leds: t > E(3) - 0.2 ? 4 : 0 });
    view = t < CUT[3] + 0.5 ? swoop(t, CUT[3], VIEW.codeIn, VIEW.phone, 0.5) : push(t, CUT[3] + 0.5, CUT[4], VIEW.phone, VIEW.phoneIn);
    if (t > T.standin - 0.05) label.show('📱 A phone-only number', T.standin - 0.05, t);
    frameLight(V(0, 0.03, -0.05), 0.25);
  } else if (shot === 4) {
    // The town rises; the road lights up building by building; the payment runs ahead; the answer comes back.
    const up = (a) => eBack(clamp(prog(t, a - 0.18, a + 0.22)));
    town.rise(up(T.shopB), up(T.netB), up(T.yours));
    // The phone that just paid is laid down beside the reader as the camera rises (it used to jump there).
    const land = smooth(prog(t, CUT[4], CUT[4] + 0.6));
    phone.position.lerpVectors(PHONE_HOVER, PHONE_REST, land);
    phone.position.y += Math.sin(land * Math.PI) * 0.02;
    phone.rotation.set(0.35 * (1 - land), 0.15 * land, 0);
    phone.show('wallet', 1);
    const U = [0.28, 0.62, 1]; // the road's length to each building
    const reach = t < T.shopB ? 0.12 * smooth(prog(t, T.races, T.shopB)) : t < T.netB ? lerp(0.12, U[0], smooth(prog(t, T.shopB, T.netB))) : t < T.yours ? lerp(U[0], U[1], smooth(prog(t, T.netB, T.yours))) : lerp(U[1], U[2], smooth(prog(t, T.yours, T.yours + 0.5)));
    town.road(Math.min(1, reach + 0.02));
    const back = t > T.approved;
    town.packet(back ? 1 - smooth(prog(t, T.approved, T.approved + 0.45)) : reach, { show: t > T.races && (!back || t < T.approved + 0.45), back });
    town.coins.visible = t > T.enough - 0.1;
    town.coins.scale.setScalar(Math.max(0.001, eBack(clamp(prog(t, T.enough - 0.1, T.enough + 0.2)))));
    terminal.show(t > T.approved + 0.42 ? 'ok' : 'wait', { p: (t * 0.7) % 1, leds: 4 });
    view = t < T.approved ? push(t, CUT[4], T.approved, VIEW.town, VIEW.townIn) : push(t, T.approved, CUT[5], VIEW.townIn, VIEW.town);
    if (t < CUT[4] + 0.6) view = swoop(t, CUT[4], VIEW.phoneIn, VIEW.town, 0.6);
    // The signs are too small to read on a phone, so the label names each building as the payment reaches it.
    const LABELS = [[T.shopB - 0.1, "🏦 Shop's bank"], [T.netB - 0.1, '🌐 Card network'], [T.yours - 0.1, '🏛️ Your bank'], [T.checks - 0.05, '🔍 Code ✓  Money ✓'], [T.approved - 0.05, '✅ Approved']];
    const now = LABELS.filter(([a]) => t > a).pop();
    if (now) label.show(now[1], now[0], t);
    frameLight(V(0, 0, -0.27), 0.45);
  } else if (shot === 5) {
    town.rise(1, 1, 1); town.road(1); terminal.show('ok', { leds: 0 });
    town.coins.visible = true;
    // On hold: the dome and its lock come down over the coins.
    town.hold(eBack(clamp(prog(t, T.hold + 0.1, T.hold + 0.4))) * (1 - smooth(prog(t, T.later, T.later + 0.3))));
    // Later: they slide back along the road to the shop's bank.
    if (t > T.later) {
      const u = 1 - 0.72 * smooth(prog(t, T.later + 0.2, E(5) + 0.2));
      const p = town.curve.getPointAt(u);
      town.coins.position.set(p.x, 0, p.z);
    }
    phone.show('bank');
    // Each swoop lands and then keeps drifting slowly while the line is said (a held camera read as a freeze).
    if (t < T.pending - 0.1) view = t < CUT[5] + 0.6 ? swoop(t, CUT[5], VIEW.town, VIEW.coins, 0.6) : push(t, CUT[5] + 0.6, T.pending - 0.1, VIEW.coins, VIEW.coinsIn);
    else if (t < T.later - 0.1) view = t < T.pending + 0.4 ? arc(swoop(t, T.pending - 0.1, VIEW.coinsIn, VIEW.app, 0.5), prog(t, T.pending - 0.1, T.pending + 0.4), 0.6) : push(t, T.pending + 0.4, T.later - 0.1, VIEW.app, VIEW.appIn);
    else view = t < T.later + 0.45 ? swoop(t, T.later - 0.1, VIEW.appIn, VIEW.town, 0.55) : push(t, T.later + 0.45, END, VIEW.town, VIEW.townIn);
    if (t > T.moved - 0.05 && t <= T.hold) label.show('💷 Not moved yet', T.moved - 0.05, t);
    if (t > T.hold) label.show(t < T.pending - 0.1 ? '🔒 On hold' : t < T.later - 0.1 ? '⏳ Pending' : '💸 The money moves later', t < T.pending - 0.1 ? T.hold : t < T.later - 0.1 ? T.pending - 0.1 : T.later - 0.1, t);
    frameLight(V(-0.05, 0, -0.2), 0.5);
  } else {
    // The end: the whole counter, the camera easing back while the card comes up.
    town.rise(1, 1, 1); town.road(1); terminal.show('ok', { leds: 0 });
    town.coins.visible = true; const p = town.curve.getPointAt(0.28); town.coins.position.set(p.x, 0, p.z);
    phone.show('bank');
    view = t < END + 1.15 ? swoop(t, END - 0.05, VIEW.townIn, VIEW.wideOut, 1.2) : push(t, END + 1.15, DURATION, VIEW.wideOut, VIEW.wideEnd);
    frameLight(V(0, 0, -0.25), 0.6);
  }
  if (shot >= 4) { cardM.visible = false; }
  // The phone is only on the counter once it has been used to pay.
  if (shot < 3) phone.visible = false;
  aim(view, focus);

  hook.update(t);
  end.update(t, shot === 6 ? END : Infinity, ASK);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((s, line) => ({ t: line === QUESTION.line ? ASK : s, line })),
  mix: { voice: 'clear', sounds: 0.4 },
  music: { mood: 'cafe', seed: 1107, level: 0.3, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[4], kind: 'hero' }, { start: CUT[4], end: CUT[5], kind: 'device' }, { start: CUT[5], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[4]] },
  info: { cover: +(T.how + 0.6).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), end: +END.toFixed(2), ask: +ASK.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
