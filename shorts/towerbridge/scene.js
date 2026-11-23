/*
 * A London bus once jumped Tower Bridge: a toy Tower Bridge, told the rival way (each fix brings a new problem, the
 * end turns back on the start), voice-first (no captions, never silent, a camera that never stops). Shots:
 *
 *   0  hook: 1952, the bus in mid-air over the gap between the rising leaves, in slow motion; it lands and rolls on
 *   1  the Victorian river with no bridge; "Except": a tall ship sails in, masts towering
 *   2  the bridge rises out of the river; "two giant halves" lift; "steam": the engine room, flywheels turning
 *   3  "Perfect!": the ship sails through; "Except": the queue at the gate; "wait": tapping feet, a pocket watch
 *   4  "Easy": the walkways pop into place; one man strolls across them up top while the leaves are up
 *   5  the spiral stair, a man trudging up; "So nobody bothered": the queue again, the walkways empty above
 *   6  the empty walkway, a tumbleweed; "closed": the gate slams and is chained; "72 years": cobwebs, days flicker
 *   7  1997, blue and white: a barge coming; "split the motorcade": the leaves rise between the black cars
 *   8  1952: the watchman asleep under his newspaper, the bell silent; the leaves rise under the bus; faces in it
 *   9  "floored it": behind the bus up the leaf; the jump, full speed; "His reward?": the £10 envelope; the deckchair
 *  10  today: the glazed walkways; the glass floor and the people on it; looking down as the leaves open beneath
 *  11  golden hour, the bridge open, a ship going through; the question
 *
 * Facts are in script.js; the places are world.js; the people are the Wobbly Bridge's toys. No real person is shown.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import {
  ENGINE, GATE_Z, HINGE, LEAF, STAIRS, TOWER_Z, WALK_X, WALK_Y, WATER,
  buildBridge, buildBus, buildCar, buildCart, buildChair, buildDayOff, buildEngine, buildNewspaper, buildShip, buildStairs, buildTumbleweed,
  dressDriver, dressVictorian, stepAt,
} from './world.js';
import { buildDad } from './crowd.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Short, frequent pauses, as the rival's (median 0.6 s): each holds one punchy sound.
const clock = timeline(VOICE, { lead: 0.1, gap: 0.32, pauses: { 0: 1.0, 1: 0.45, 2: 0.6, 3: 0.35, 4: 0.35, 5: 0.9, 6: 0.8, 7: 0.55, 8: 0.6, 9: 0.8 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.5) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.1 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  ship: C(1, 1) - 0.1, halves: C(2, 1) - 0.1, steam: C(2, 2) - 0.1,
  queue: C(3, 1) - 0.1, wait: C(3, 2),
  walks: C(4, 1) - 0.1, cross: C(4, 2) - 0.1,
  nobody: C(5, 1) - 0.1, just: C(5, 2), waited: C(5, 3),
  closed: C(6, 1) - 0.1, years: C(6, 2) - 0.1,
  split: C(7, 1) - 0.1, two: C(7, 2),
  bell: C(8, 1) - 0.1, open: C(8, 2) - 0.1, onit: C(8, 3) - 0.1,
  jump: C(9, 1) + 0.15, reward: C(9, 2) - 0.1, ten: C(9, 3), dayoff: C(9, 4) - 0.1,
  glass: C(10, 1) - 0.1, pay: C(10, 2) - 0.1, watch: C(10, 3) - 0.1,
};

/* ------------------------------------------------------------- the bus jump --- */

// The bus crosses north to south (+z) in the left-hand lane. Its leaf (north) rises faster than the far one, so it
// leaves a higher edge and drops onto the lower leaf. Story time `s`: the same in the hook (slowed) and in shot 9.
const LANE = 0.75, A_N = 0.27, A_S = 0.11, G = 12, D_FLOOR = 4.2, V_CRUISE = 0.9;
const leafAngles = (s) => {
  const up = smooth(clamp(prog(s, T.open, T.jump)));
  const down = smooth(clamp(prog(s, T.jump + 2.2, T.jump + 4.5)));
  return [A_N * up * (1 - down), A_S * up * (1 - down)];
};
const launch = (() => {
  const [aN] = leafAngles(T.jump);
  const p0 = { z: -HINGE + LEAF * Math.cos(aN), y: LEAF * Math.sin(aN) };
  const v = 6.2;
  return { aN, p0, vz: v * Math.cos(aN), vy: v * Math.sin(aN), v };
})();
const landing = (() => {
  const [, aS] = leafAngles(T.jump + 0.6);
  // Solve y(τ) = height of the south leaf under z(τ), once the bus is past its tip.
  for (let tau = 0.02; tau < 2; tau += 0.002) {
    const z = launch.p0.z + launch.vz * tau, y = launch.p0.y + launch.vy * tau - 0.5 * G * tau * tau;
    if (z > HINGE - LEAF * Math.cos(aS) && y <= (HINGE - z) * Math.tan(aS)) return { tau, z, aS };
  }
  return { tau: 0.7, z: 3, aS };
})();
/** Where the bus is at story time s: {pos, pitch, dist (for the wheels), air (0..1 through the flight), landed}. */
function busAt(s) {
  const [aN, aS] = leafAngles(s);
  if (s < T.jump) {
    // Cruising, then floored from T.floor (the start of line 9) so the middle of the bus reaches the north tip at T.jump.
    const tf = starts[9];
    let d;
    if (s < tf) d = D_FLOOR - V_CRUISE * (tf - s);
    else { const U = T.jump - tf, u = s - tf, acc = 2 * (LEAF - D_FLOOR - V_CRUISE * U) / (U * U); d = D_FLOOR + V_CRUISE * u + 0.5 * acc * u * u; }
    const on = d > 0;
    const z = on ? -HINGE + d * Math.cos(aN) : -HINGE + d, y = on ? d * Math.sin(aN) : 0;
    return { pos: V(LANE, y, z), pitch: on ? -aN : 0, dist: d, air: 0, landed: false };
  }
  const tau = s - T.jump;
  if (tau < landing.tau) {
    const z = launch.p0.z + launch.vz * tau, y = launch.p0.y + launch.vy * tau - 0.5 * G * tau * tau;
    const q = tau / landing.tau;
    return { pos: V(LANE, y, z), pitch: lerp(-launch.aN, aS + 0.12, q), dist: LEAF + launch.v * tau, air: q, landed: false };
  }
  // Landed: a bounce, then rolling down the south leaf and off it, slowing.
  const u = tau - landing.tau;
  const e0 = (HINGE - landing.z) / Math.cos(aS);
  // The driver brakes: 4.5 units a second at touch-down, stopping about 2.5 units down the leaf.
  const e = e0 - 2.5 * (1 - Math.exp(-u * 1.8));
  const bounce = 0.32 * Math.abs(Math.sin(u * 9)) * Math.exp(-u * 4.5);
  const on = e > 0;
  const z = on ? HINGE - e * Math.cos(aS) : HINGE - e, y = (on ? e * Math.sin(aS) : 0) + bounce;
  return { pos: V(LANE, y, z), pitch: (on ? aS : 0) + Math.sin(u * 9) * 0.06 * Math.exp(-u * 4), dist: LEAF + launch.v * landing.tau + (e0 - e), air: 1, landed: true, u };
}
// The hook plays the jump slowed down from just after take-off, then at full speed once it has landed.
const HOOK_SLOW = 0.42, HOOK_FROM = T.jump + 0.06;
const HOOK_LAND = (landing.tau - 0.06) / HOOK_SLOW;
// After landing it rolls on at half speed, so the bus stays out on the leaf, in full view, until the hook ends.
const hookStory = (t) => (t < HOOK_LAND ? HOOK_FROM + t * HOOK_SLOW : T.jump + landing.tau + (t - HOOK_LAND) * 0.8);

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 44,
  tint: '#eef3fa',
  backdrop: ['#4a8be0', '#8cbcef', '#e4edf3'],
  envIntensity: 0.6,
  hemi: ['#e4eeff', '#8f8f7a', 0.65],
  key: { color: '#fff0da', intensity: 2.4, position: [30, 45, 25] },
  shadow: 30,
  lens: { focus: 20, aperture: 0.00006, maxblur: 0.0025 },
  bloom: [0.12, 0.4, 1.0],
});
scene.fog = new THREE.Fog('#d4e2ee', 170, 650);
scene.add(light.target);
const SUN = light.position.clone(), SUN_COLOUR = light.color.clone(), GOLDEN = new THREE.Color('#ffc58a');
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKY = scene.background;
camera.far = 1500;

const bridge = buildBridge();
const engine = buildEngine();
const stairs = buildStairs();
scene.add(bridge, engine, stairs);
const tallShip = buildShip('tall'), barge = buildShip('barge');
scene.add(tallShip, barge);
const bus = buildBus(); scene.add(bus);
const cars = Array.from({ length: 6 }, () => { const c = buildCar(); scene.add(c); return c; });
const cart = buildCart(); scene.add(cart);
const tumble = buildTumbleweed(); scene.add(tumble);
const dayOff = buildDayOff(); dayOff.position.set(4.6, 0, 45.4); scene.add(dayOff);

// The Victorian queue at the gate, and a man for the walkway and the stair.
const QUEUE = [[-1.6, 0.2], [-0.9, 0.6], [-1.9, 1.3], [-1.2, 2.0], [-1.7, 2.8], [-0.8, 3.4], [-1.5, 4.2], [1.7, 0.4], [1.9, 1.4], [1.6, 2.3], [1.9, 3.3], [1.5, 4.4]];
const queue = QUEUE.map(([x, dz], k) => { const d = dressVictorian(buildDad(), k); d.position.set(x, 0.12, GATE_Z - 0.8 - dz); d.rotation.y = (k % 4 - 1.5) * 0.15; scene.add(d); return d; });
const walker = dressVictorian(buildDad(), 1); scene.add(walker);
const climber = dressVictorian(buildDad(), 0); scene.add(climber);
// 1952: the watchman in his chair by the hut, a newspaper over his face. The driver on his day off.
const watchman = buildDad(); watchman.dress('#26303e', '#c9a04a'); scene.add(watchman);
const chair = buildChair(); scene.add(chair);
const paper = buildNewspaper(); paper.position.set(0, 0.0, 0.095); watchman.head.add(paper);
const driver = dressDriver(buildDad()); scene.add(driver);
// Today: visitors on the glass floor.
const VISITORS = [['#e63946', '#f4a261'], ['#2a9d8f', '#e9c46a'], ['#457b9d', '#ff7aa2'], ['#ff9f1c', '#2b2d42'], ['#8d5bd6', '#3fbf6f']];
const visitors = VISITORS.map(([a, b]) => { const d = buildDad(); d.dress(a, b); scene.add(d); return d; });
const legsOf = (d) => d.children.filter((o) => o.isGroup && o !== d.body).slice(0, 2);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 44], t = 0, shake = 0) {
  camera.position.set(px + Math.sin(t * 0.9) * 0.03 + Math.sin(t * 37) * shake, py + Math.sin(t * 1.1 + 1) * 0.02 + Math.sin(t * 43 + 1) * shake, pz + Math.cos(t * 0.7) * 0.03);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half, near, sun = SUN) {
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, far: 200 }); cam.updateProjectionMatrix(); }
}
const track = (t, a, b, from, to) => mix(from, to, clamp(prog(t, a, b)));
/** The establishing view, the reference's "whole thing in frame": the full central span, both towers, from the
 * south-east and a little above. Three points on one slow arc, so each return to it moves on a little. */
const WIDE = [[77, 18, 28, 0, 8.5, 0, 50], [73, 14, 34, 0, 8.5, 0, 50], [69, 16, 39, 0, 9, 0, 50]];
function lighting(golden = 0, k = 1) {
  light.color.copy(SUN_COLOUR).lerp(GOLDEN, golden);
  light.intensity = 2.4 * k; hemi.intensity = 0.65 * (0.4 + 0.6 * k);
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const span = (a, b, kind, gain, more = {}) => { if (b > a) say(a, kind, gain, { dur: b - a, ...more }); };
  // No noise beds: the river, wind and steam were swelling noise that sounded like breathing, and the engine's firing
  // pulses a buzz (Roshan, 1 Nov 2026). As in the reference, the voice sits over the soft music; gulls now and then;
  // the punch is in the pauses, one clean sound each.
  for (let at = 1.5; at < DURATION; at += 7.3) say(at, 'caw', 0.012, { pitch: 1.6 });
  // Hook: the bus slamming down, the bounce, tyres. Hiss-like sounds (whoosh, squeal, crowd) go in the pauses, never
  // under the words, where they read as the narrator breathing.
  say(HOOK_LAND - 0.02, 'thud', 0.16, { pitch: 0.55 }); say(HOOK_LAND, 'clack', 0.14, { pitch: 0.6 }); say(HOOK_LAND + 0.05, 'boing', 0.06, { pitch: 0.7 });
  say(HOOK_LAND + 0.1, 'squeal', 0.04, { dur: 0.4 });
  say(E(0) + 0.05, 'whoosh', 0.12, { dur: 0.75 });
  // The ship: creaking timbers, a flap of canvas.
  say(T.ship, 'creak', 0.08, { dur: 1.2, pitch: 1.4 }); say(T.ship + 0.2, 'flap', 0.08);
  say(E(1) + 0.05, 'whoosh', 0.1, { dur: 0.4 });
  // The bridge rising out of the water: thuds as each part lands; the leaves groaning up.
  for (let k = 0; k < 6; k++) say(starts[2] + 0.15 + k * 0.22, 'thud', 0.07, { pitch: 0.6 + k * 0.08 });
  say(T.halves + 0.05, 'creak', 0.12, { dur: 1.4, pitch: 0.5 });
  // The steam engine: its pistons as soft clanks, not a drone.
  for (let at = T.steam + 0.1; at < CUT[3] - 0.1; at += 0.36) say(at, 'clack', 0.035, { pitch: 0.45 });
  say(E(2) + 0.02, 'clack', 0.14, { pitch: 0.5 });
  // The ship through; a watch ticking.
  say(starts[3] + 0.05, 'chime', 0.08, { pitch: 1568 });
  for (let at = T.wait; at < CUT[4]; at += 0.5) say(at, 'tick', 0.06);
  say(E(3) + 0.05, 'thud', 0.08, { pitch: 1.2 }); say(E(3) + 0.15, 'creak', 0.07, { dur: 0.6, pitch: 1.4 });
  // The walkways popping into place; footsteps up top.
  say(T.walks + 0.1, 'pop', 0.12, { pitch: 0.8 }); say(T.walks + 0.35, 'pop', 0.12, { pitch: 0.7 });
  for (let at = T.cross + 0.1; at < CUT[5]; at += 0.38) say(at, 'thud', 0.035, { pitch: 1.8 });
  say(E(4) + 0.05, 'whoosh', 0.1, { dur: 0.4 });
  // The stair: footsteps; then the sad trombone for "waited".
  for (let at = CUT[5] + 0.1; at < T.nobody; at += 0.42) say(at, 'thud', 0.05, { pitch: 1.4 });
  say(E(5) + 0.02, 'trombone', 0.07);
  // The empty walkway: the tumbleweed; the gate clanging, the chain; the years ticking by.
  say(CUT[6] + 0.3, 'rustle', 0.06);
  say(T.closed + 0.25, 'clack', 0.16, { pitch: 0.5 }); say(T.closed + 0.45, 'scrape', 0.04, { dur: 0.25 }); say(T.closed + 0.7, 'click', 0.1, { pitch: 0.7 });
  for (let k = 0; k < 6; k++) say(T.years + 0.2 + k * 0.32, 'tick', 0.05);
  say(E(6) + 0.05, 'chime', 0.06, { pitch: 1046 });
  // 1997: the leaves rising between the cars, a horn.
  say(T.split + 0.5, 'creak', 0.12, { dur: 1.2, pitch: 0.55 });
  say(T.two + 0.1, 'squeal', 0.04, { dur: 0.3 }); say(E(7) + 0.05, 'honk', 0.1);
  // 1952: the paper rustling as he snores; the bell that does not ring; the leaves groaning; the bus.
  say(starts[8] + 0.3, 'rustle', 0.04); say(T.bell + 0.3, 'tick', 0.05);
  say(T.open + 0.1, 'creak', 0.12, { dur: 1.6, pitch: 0.5 });
  say(E(8) + 0.05, 'whoosh', 0.1, { dur: 0.35 });
  // The jump: a short rush of air at take-off, the slam, the bounce.
  say(T.jump - 0.05, 'whoosh', 0.05, { dur: 0.4 });
  say(T.jump + landing.tau, 'thud', 0.16, { pitch: 0.55 }); say(T.jump + landing.tau + 0.02, 'clack', 0.12, { pitch: 0.6 });
  say(T.reward + 0.1, 'rustle', 0.06); say(T.ten + 0.05, 'kaching', 0.1);
  say(E(9) + 0.05, 'gurgle', 0.05, { dur: 0.4, pitch: 1.4 });
  // Today: footsteps on glass, the leaves rising below.
  for (let at = T.glass + 0.1; at < T.watch; at += 0.4) say(at, 'glass', 0.04);
  say(T.watch + 0.2, 'creak', 0.12, { dur: 1.6, pitch: 0.55 });
  span(END, DURATION, 'birds', 0.03, { density: 1.2 }); say(DURATION - 0.75, 'caw', 0.03, { pitch: 1.6 }); say(DURATION - 0.38, 'caw', 0.025, { pitch: 1.75 });
  const LASTS = { thud: 0.15, clack: 0.06, chime: 0.35, pop: 0.06, click: 0.05, tick: 0.03, glass: 0.1, kaching: 0.6, honk: 0.35, trombone: 1.6, flap: 0.3, rustle: 0.3, caw: 0.4, boing: 0.5 };
  const speaking = LINES.map((_, i) => (i === QUESTION.line ? [ASK, ASK + VOICE[i].duration] : [starts[i], E(i)]));
  for (const e of sounds) {
    const end = e.t + (e.dur ?? LASTS[e.kind] ?? 0.3);
    if (e.gain > 0.12 && speaking.some(([a, b]) => Math.min(end, b - 0.05) - Math.max(e.t, a + 0.05) > 0)) e.gain = 0.12;
  }
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a';
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:70px">A London bus</span><br><span style="color:${YELLOW}">jumped</span><br>Tower Bridge 🚌`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

/** Puts the bus where the story has it at story time s; returns its state. */
function placeBus(s) {
  const b = busAt(s);
  bus.visible = true;
  bus.position.copy(b.pos);
  bus.rotation.set(b.pitch, 0, 0);
  bus.spin(b.dist);
  return b;
}
/** Walks a toy dad: legs and arms swinging at `rate` steps a second. */
function stride(d, t, rate = 1.8, amount = 0.5) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  legsOf(d).forEach((l, k) => { l.rotation.x = k ? -a : a; });
  d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; shoulder.rotation.z = 0; });
  d.body.position.y = 0.27 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.015;
}
function sit(d, recline = 0.2) {
  legsOf(d).forEach((l) => { l.rotation.x = -1.45; });
  d.body.rotation.x = -recline;
}
function resetPeople() {
  for (const d of [...queue, walker, climber, watchman, driver, ...visitors]) {
    d.visible = false; d.body.rotation.set(0, 0, 0); d.head.rotation.set(0, 0, 0); d.dance(0, 0); d.shock(0);
    legsOf(d).forEach((l) => l.rotation.set(0, 0, 0));
  }
}
function showQueue(t, mood = 0) {
  queue.forEach((d, k) => {
    d.visible = true;
    d.dance(t * 0.4 + k, 0.04);
    // Toe-tapping, arms folded; one checks his pocket watch; one yawns.
    d.body.position.y = 0.27 + Math.max(0, Math.sin(t * 7 + k * 1.3)) * 0.01 * mood;
    if (k === 8) { d.arms[0].shoulder.rotation.set(-1.2, 0, 0.4); d.arms[0].elbow.rotation.z = -1.2; d.head.rotation.x = 0.35; }
    if (k === 5 && mood > 1) { d.head.rotation.x = -0.45 * clamp(Math.sin(t * 1.4)); d.arms[0].shoulder.rotation.z = -2.6 * clamp(Math.sin(t * 1.4)); }
  });
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  // The cover is the hook: the bus in the air over the gap.
  t = coverStill ? 0.25 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 11 : shotAt(t);
  bridge.flow(t); engine.run(t, 0); tallShip.sway(t); barge.sway(t);
  lighting(0); scene.background = SKY;
  bridge.era('victorian'); bridge.build(1); bridge.walk(1); bridge.closed(0); bridge.gate(0); bridge.open(0);
  tallShip.visible = barge.visible = bus.visible = cart.visible = tumble.visible = dayOff.visible = chair.visible = paper.visible = false;
  cars.forEach((c) => { c.visible = false; });
  resetPeople();
  bus.faces(0);
  let view, shake = 0;

  if (shot === 0) {
    // 1952. The bus in mid-air over the gap, slowed down; it slams onto the far leaf and rolls on.
    bridge.era('fifties');
    const s = hookStory(t);
    bridge.open(...leafAngles(s));
    const b = placeBus(s); bus.faces(b.landed ? 0 : 1);
    shake = b.landed ? 0.05 * Math.exp(-(b.u ?? 0) * 6) : 0;
    const z = clamp(b.pos.z, -1, 6);
    // From low on the water, east of the span: the bus flies at us, the north tower and its raised leaf behind.
    const bz = clamp(b.pos.z, -1.5, 9);
    view = coverStill ? [15, 4.2, 4.5, 0.5, 2.5, 0.2, 52] : [15, 4.2 + t * 0.05, 4.5 + bz * 0.3, 0.5, 2.4, bz * 0.95, 52];
    frameLight(V(0, 2, 0), 22, 0.3);
  } else if (shot === 1) {
    // The Victorian river with no bridge; "Except": a tall ship sails in, masts towering.
    bridge.build(0); bridge.walk(0);
    tallShip.visible = true;
    // The tall ship is the subject for the whole line, sailing up the river with the camera alongside.
    const sx = lerp(-30, -8, clamp(prog(t, CUT[1], CUT[2] + 0.5)));
    tallShip.position.set(sx, WATER, 2);
    view = track(t, CUT[1], CUT[2], [sx + 22, 2.2, 19, sx, 5.5, 2, 52], [sx + 19, 3.0, 17, sx, 6, 2, 52]);
    frameLight(V(0, 0, 0), 40, 0.3);
  } else if (shot === 2) {
    if (t < T.steam) {
      // The bridge rises out of the river; then the two halves lift.
      bridge.build(smooth(clamp(prog(t, CUT[2], T.halves - 0.05))));
      bridge.walk(0);
      const a = smooth(clamp(prog(t, T.halves, T.steam))) * 1.3;
      bridge.open(a);
      view = track(t, CUT[2], T.steam, WIDE[0], WIDE[1]);
      frameLight(V(0, 6, 0), 36, 0.3);
    } else {
      // Steam: the engine room, flywheels turning, the weight rising.
      engine.run(t, 1, clamp(prog(t, T.steam, CUT[3])));
      view = track(t, T.steam, CUT[3], [ENGINE.x - 0.5, 3.8, 11, ENGINE.x - 2.4, 1.8, 0.5, 50], [ENGINE.x - 1.3, 3.6, 10, ENGINE.x - 2.4, 1.8, 0.5, 50]);
      frameLight(ENGINE.clone().add(V(0, 2, 0)), 12, 0.1);
    }
  } else if (shot === 3) {
    bridge.walk(0); bridge.open(1.3);
    tallShip.visible = true;
    if (t < T.queue) {
      // "Perfect!": the ship sails through the open bridge.
      tallShip.position.set(lerp(-14, 8, clamp(prog(t, CUT[3], T.queue + 0.5))), WATER, 0);
      view = track(t, CUT[3], T.queue, WIDE[1], WIDE[2]);
      frameLight(V(0, 4, 0), 30, 0.3);
    } else {
      // "Except": the queue at the gate; "wait": tapping feet, a pocket watch.
      tallShip.position.set(lerp(2, 16, clamp(prog(t, T.queue, CUT[4]))), WATER, 0);
      showQueue(t, 1);
      cart.visible = true; cart.position.set(LANE, 0.12, GATE_Z - 6.6); cart.walk(t, 0.15);
      bridge.gate(1);
      // From inside the tower's arch, a little above: the gate, the whole queue facing us, the cart behind.
      view = t < T.wait ? track(t, T.queue, T.wait, [1.0, 3.0, GATE_Z + 3.2, -0.1, 0.5, GATE_Z - 3.4, 50], [0.9, 3.0, GATE_Z + 2.9, -0.1, 0.5, GATE_Z - 3.4, 50])
        : track(t, T.wait, CUT[4], [0.9, 2.8, GATE_Z + 2.6, 0.3, 0.55, GATE_Z - 3.0, 48], [0.8, 2.75, GATE_Z + 2.3, 0.3, 0.55, GATE_Z - 3.0, 48]);
      frameLight(V(0, 1, GATE_Z - 3), 12, 0.2);
    }
  } else if (shot === 4) {
    // "Easy": the walkways pop into place; a man strolls across while the leaves are up.
    bridge.open(1.3);
    bridge.walk(t < T.walks ? 0 : smooth(clamp(prog(t, T.walks, T.walks + 0.6))));
    if (t > T.cross) { walker.visible = true; walker.position.set(WALK_X[1], WALK_Y, lerp(-9, 4, clamp(prog(t, T.cross, CUT[5] + 0.5)))); walker.rotation.y = 0; stride(walker, t); }
    view = t < T.cross ? track(t, CUT[4], T.cross, WIDE[2], WIDE[0])
      : (() => { const wz = walker.position.z; return [WALK_X[1] + 1.0, WALK_Y + 5.5, wz + 4.6, WALK_X[1], WALK_Y + 0.3, wz - 0.6, 48]; })();
    frameLight(V(0, 10, 0), 22, 0.3);
  } else if (shot === 5) {
    if (t < T.nobody) {
      // The spiral stair, a man trudging up it.
      const k = lerp(6, 15, clamp(prog(t, CUT[5], T.nobody)));
      const { pos, face } = stepAt(k, 1.45);
      climber.visible = true; climber.position.copy(pos).add(V(0, 0.02, 0)); climber.rotation.y = face; stride(climber, t, 1.2, 0.6);
      climber.body.rotation.x = 0.25; climber.head.rotation.x = 0.2;
      const cam = stepAt(k - 5.5, 1.95).pos, at = stepAt(k + 0.3, 1.45).pos;
      view = [cam.x, cam.y + 1.2, cam.z, at.x, at.y + 0.45, at.z, 64];
      frameLight(STAIRS.clone().add(V(0, k * 0.17, 0)), 4, 0.05);
    } else {
      // "So nobody bothered": the queue again, the walkways empty above. "They just… waited."
      bridge.open(1.3); bridge.gate(1);
      showQueue(t, 2);
      cart.visible = true; cart.position.set(LANE, 0.12, GATE_Z - 6.6); cart.walk(t, 0.1);
      tallShip.visible = true; tallShip.position.set(lerp(-6, 6, clamp(prog(t, T.nobody, CUT[6]))), WATER, 0);
      view = t < T.just ? track(t, T.nobody, T.just, WIDE[0], WIDE[1])
        : track(t, T.just, CUT[6], [-0.4, 2.7, GATE_Z + 2.6, -0.7, 0.55, GATE_Z - 3.2, 48], [-0.4, 2.6, GATE_Z + 2.2, -0.8, 0.55, GATE_Z - 3.2, 48]);
      frameLight(V(0, 3, GATE_Z - 2), 14, 0.2);
    }
  } else if (shot === 6) {
    // Inside the empty west walkway: a tumbleweed; "closed": the gate slams and is chained; "72 years": cobwebs, days flicker.
    bridge.closed(t < T.closed ? 0 : smooth(clamp(prog(t, T.closed + 0.05, T.closed + 0.4))), clamp(prog(t, T.years, CUT[7] - 0.2)));
    const x = WALK_X[0];
    if (t < T.closed + 0.3) { tumble.visible = true; const u = prog(t, CUT[6], T.closed + 0.3); tumble.position.set(x + Math.sin(u * 9) * 0.2, WALK_Y + 0.2 + Math.abs(Math.sin(u * 14)) * 0.25, lerp(6, -8.5, u)); tumble.rotation.x = -u * 22; }
    if (t > T.years) {
      // Days and nights racing by.
      const q = prog(t, T.years, CUT[7] - 0.2), day = q * 9 * Math.PI * 2;
      lighting(0, 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(day)));
    }
    view = t < T.closed ? track(t, CUT[6], T.closed, [x + 0.3, WALK_Y + 1.1, 9, x, WALK_Y + 0.6, -6, 50], [x + 0.2, WALK_Y + 1.05, 5, x, WALK_Y + 0.7, -8, 50])
      : track(t, T.closed, CUT[7], [x + 0.2, WALK_Y + 1.05, -4.2, x, WALK_Y + 0.9, -10.5, 50], [x + 0.1, WALK_Y + 1.0, -6.4, x, WALK_Y + 0.95, -10.5, 50]);
    frameLight(V(x, WALK_Y, -4), 8, 0.05);
  } else if (shot === 7) {
    // 1997, blue and white: the barge coming; the leaves rise between the black cars of the motorcade.
    bridge.era('nineties'); bridge.closed(0);
    barge.visible = true; barge.position.set(lerp(-30, -9, clamp(prog(t, starts[7] - 0.2, CUT[8]))), WATER, -7);
    const rise = smooth(clamp(prog(t, T.split + 0.3, T.two + 0.8))) * 1.15;
    bridge.open(rise);
    // The front three are past the far hinge as the leaves start up; the back three, further behind, stop at the near one.
    const V_CAR = 4.2, Z0 = 12.5 - V_CAR * (T.split + 0.3 - starts[7]);
    cars.forEach((c, k) => {
      c.visible = true; c.rotation.set(0, 0, 0);
      let z = Z0 + V_CAR * (t - starts[7]) + (k < 3 ? -k * 2.8 : -k * 2.8 - 22);
      if (k >= 3) z = Math.min(z, -HINGE - 1.4 - (k - 3) * 2.6);
      c.position.set(LANE, 0.02, z);
    });
    view = t < T.split ? [barge.position.x + 7, 3.0, 15, barge.position.x - 0.5, 4.8, -7, 50]
      : track(t, T.split, CUT[8], [1.9, 3.0, 28, 0.4, 2.0, 6, 48], [1.9, 3.1, 27, 0.4, 2.4, 6, 48]);
    frameLight(V(0, 2, 0), 26, 0.3);
  } else if (shot === 8) {
    // 1952: the watchman asleep, the bell silent; "the bridge opened": the leaves rise under the bus; faces.
    bridge.era('fifties');
    const s = t;
    bridge.open(...leafAngles(s));
    const b = placeBus(s);
    watchman.visible = chair.visible = paper.visible = true;
    // Asleep in his chair on the pavement, facing the road, the paper over his face rising and falling.
    chair.position.set(-1.95, 0.1, GATE_Z - 0.6); chair.rotation.y = Math.PI / 2;
    watchman.position.set(-1.95, 0.14, GATE_Z - 0.6); watchman.rotation.y = Math.PI / 2; sit(watchman, 0.35);
    watchman.head.rotation.x = -0.55 + Math.sin(t * 1.6) * 0.04;
    if (t < T.open) {
      // From the road just south of the open gate: the watchman asleep in front of his hut, the bell above.
      view = track(t, CUT[8], T.open, [0.4, 1.5, GATE_Z + 1.1, -1.95, 0.8, GATE_Z - 0.8, 48], [0.2, 1.55, GATE_Z + 0.8, -1.95, 0.85, GATE_Z - 0.8, 48]);
      frameLight(V(-1.9, 1, GATE_Z), 6, 0.05);
    } else if (t < T.onit) {
      view = track(t, T.open, T.onit, [14, 4.5, b.pos.z + 2.5, 0, 1.6, b.pos.z + 0.8, 48], [13.5, 4.8, b.pos.z + 3.2, 0, 1.9, b.pos.z + 1.0, 48]);
      frameLight(V(0, 1, -5), 16, 0.2);
    } else {
      bus.faces(1);
      view = track(t, T.onit, CUT[9], [b.pos.x + 4.4, b.pos.y + 2.4, b.pos.z + 5.2, b.pos.x, b.pos.y + 0.8, b.pos.z, 46], [b.pos.x + 4.0, b.pos.y + 2.3, b.pos.z + 4.8, b.pos.x, b.pos.y + 0.8, b.pos.z, 46]);
      frameLight(b.pos.clone(), 8, 0.1);
    }
  } else if (shot === 9) {
    bridge.era('fifties');
    if (t < T.reward) {
      // "Floored it": behind the bus up the leaf; "jumped the gap": from the side, full speed.
      bridge.open(...leafAngles(t));
      const b = placeBus(t); bus.faces(b.air > 0 && !b.landed ? 1 : 0);
      if (t < T.jump - 0.35) {
        view = [b.pos.x + 10, b.pos.y + 3.6, b.pos.z - 1.0, b.pos.x, b.pos.y + 1.0, b.pos.z + 0.3, 48];
        frameLight(b.pos.clone(), 10, 0.1);
      } else {
        shake = b.landed ? 0.06 * Math.exp(-(b.u ?? 0) * 6) : 0;
        const fz = clamp(b.pos.z, -1.5, 7);
        view = [16, 3.5, fz * 0.5 + 0.2, 0.5, 2.1, fz * 0.9 + 0.3, 48];
        frameLight(V(0, 2, 0), 18, 0.3);
      }
    } else {
      // "His reward?": the £10 envelope on the table; "a day off": the driver in his deckchair, the bridge behind.
      dayOff.visible = true; dayOff.steam(t);
      driver.visible = true;
      const c = dayOff.chair.getWorldPosition(new THREE.Vector3());
      driver.position.set(c.x, 0.12, c.z); driver.rotation.y = 0; sit(driver, 0.6);
      driver.arms[0].shoulder.rotation.set(-0.3, 0, -0.5);
      const env = dayOff.env.getWorldPosition(new THREE.Vector3());
      // The table whole (tea, envelope), then the driver whole in his deckchair with the bridge behind him.
      view = t < T.dayoff ? track(t, T.reward, T.dayoff, [env.x + 1.1, env.y + 0.95, env.z + 1.3, env.x - 0.2, env.y, env.z - 0.1, 44], [env.x + 1.0, env.y + 0.85, env.z + 1.15, env.x - 0.2, env.y, env.z - 0.1, 44])
        : track(t, T.dayoff, CUT[10], [c.x + 0.7, 1.25, c.z + 3.2, c.x - 0.5, 1.0, c.z - 6, 48], [c.x + 0.6, 1.35, c.z + 3.7, c.x - 0.6, 1.2, c.z - 6.5, 48]);
      frameLight(c.clone(), 6, 0.05);
    }
  } else if (shot === 10) {
    // Today: the glazed walkways; the glass floor and its visitors; looking down as the leaves open below.
    bridge.era('modern');
    const x = WALK_X[1];
    const opening = smooth(clamp(prog(t, T.watch, END + 0.2))) * 0.95;
    bridge.open(opening);
    if (t < T.glass) {
      view = track(t, CUT[10], T.glass, [26, 6, 32, 0, 10, 0, 48], [24, 7, 30, 0, 10.5, 0, 48]);
      frameLight(V(0, 8, 0), 26, 0.3);
    } else {
      visitors.forEach((d, k) => {
        d.visible = true;
        const zs = [-2.4, -1.1, 0.4, 1.6, 2.8][k], arrive = t < T.pay ? 1 : clamp(prog(t, T.pay + k * 0.15, T.pay + 0.9 + k * 0.15));
        d.position.set(x + [-0.45, 0.4, -0.3, 0.45, -0.2][k], WALK_Y, zs - (1 - arrive) * 3);
        d.rotation.y = [0.4, -2.6, 1.4, -1.0, 3.0][k];
        if (arrive < 1) stride(d, t);
        d.head.rotation.x = 0.5; if (k === 1) d.shock(1);
      });
      if (t < T.watch) {
        view = track(t, T.glass, T.watch, [x + 0.1, WALK_Y + 1.25, -6.8, x, WALK_Y + 0.25, -0.5, 52], [x + 0.05, WALK_Y + 1.3, -5.6, x, WALK_Y + 0.2, 0, 52]);
      } else {
        // Straight down through the glass: the road below, the leaves lifting towards us.
        // Down through the glass towards the north leaf: as it lifts, its edge comes up at us.
        view = track(t, T.watch, END, [x + 0.05, WALK_Y + 1.5, 1.4, x - 0.3, 0, -5.5, 62], [x + 0.05, WALK_Y + 1.45, 1.8, x - 0.3, 1.8, -6, 62]);
      }
      frameLight(V(x, WALK_Y, 0), 10, 0.05);
    }
  } else {
    // Golden hour, the bridge open, a tall ship going through; the question.
    bridge.era('modern');
    lighting(0.7);
    bridge.open(1.25);
    // Far enough back that the bridge sits in the top of the frame and only river is behind the button and question.
    view = track(t, END, DURATION, [36, 3.5, 36, 0, 3.0, 0, 56], [33, 3.8, 34, 0, 3.2, 0, 56]);
    frameLight(V(0, 6, 0), 34, 0.3);
  }
  aim(view, t, shake);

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
  music: { mood: 'whimsy', seed: 1952, level: 0.28, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[8], kind: 'device' }, { start: CUT[8], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), landing: +landing.tau.toFixed(2), hookLand: +HOOK_LAND.toFixed(2), font: document.fonts.check('800 72px Montserrat') },
});
