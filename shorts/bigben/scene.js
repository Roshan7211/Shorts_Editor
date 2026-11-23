/*
 * Big Ben is cracked, and kept on time with pennies: told the Wobbly Bridge's way, in its toy London: the ending
 * first as a headline, then the story with a gag on every line, short captions, counter chips at the top, comic
 * sound words, sound gags in the pauses. One shot a line:
 *
 *   0  hook: the tower over the Thames                       7  three years silent: the hands spin, the crowd waits
 *   1  1856: the new bell in the yard, a crowd               8  turn the bell, a lighter hammer
 *   2  tested: the hammer, CRACK, the crowd jumps            9  still cracked: the crack up close, a wobbly BONG
 *  3  the new bell hauled up the tower                      10 1949: starlings land on the minute hand, it drags
 *   4  July 1859: BONG, the crowd cheers                     11 the clock room: the pendulum and the pennies
 *   5  two months later: CRACK again, in the belfry          12 one more penny: +0.4 s a day
 *   6  the hammer twice as heavy as it should be             13 the tower, loose change; the question
 *
 * Facts are in script.js; the places are world.js; the people are the Wobbly Bridge's toys.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, eOut, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { BELFRY, BELFRY_Y, CLOCKROOM, FACE_R, FACE_Y, TW, YARD, buildBelfry, buildBell, buildClockRoom, buildHammer, buildOnlookers, buildStarlings, buildTower, buildWestminster, buildYard } from './world.js';
import { buildDad } from './crowd.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.15, gap: 0.26, pauses: { 0: 0.45, 2: 0.7, 4: 0.7, 5: 0.6, 7: 0.5, 8: 0.6, 9: 0.6, 12: 0.4 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.7) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.12 : 0)).slice(0, QUESTION.line);
// The hook: the hammer hits at once, the crack runs; on "kept on time" a penny drops.
const HOOK_HIT = 0.08, HOOK_PENNY = C(0, 1) - 0.08;
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  bell: C(1, 0), crack1: E(2) + 0.06, melt: CUT[3], tonnes: C(3, 2), haul: [C(3, 3), E(3) + 0.3],
  bong: E(4) + 0.06, crack2: E(5) + 0.06, twice: C(6, 1), silent: CUT[7], nobong: C(7, 2),
  idea: CUT[8], turn: C(8, 2), light: C(8, 4), still: CUT[9], off: E(9) + 0.06,
  birds: C(10, 1), sat: C(10, 2), slow: C(10, 3), pennies: C(11, 3), add: CUT[12], drop: C(12, 0) + 0.4, change: C(13, 2),
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eaf2ff',
  backdrop: ['#4f8fdf', '#8dbcef', '#dfeaf2'],
  envIntensity: 0.8,
  hemi: ['#e4eeff', '#8d8f7a', 0.7],
  key: { color: '#fff0da', intensity: 2.8, position: [-20, 44, 34] },
  shadow: 34,
  lens: { focus: 20, aperture: 0.00025, maxblur: 0.004 },
  bloom: [0.12, 0.45, 1.05],
});
scene.fog = new THREE.Fog('#cddff1', 160, 600);
scene.add(light.target);
const SUN = light.position.clone();
camera.far = 1500;

const westminster = buildWestminster();
const tower = buildTower();
const yard = buildYard();
const belfry = buildBelfry();
const room = buildClockRoom();
const birds = buildStarlings();
const crowdYard = buildOnlookers(Array.from({ length: 22 }, (_, k) => [YARD.x + Math.cos(k * 0.6) * (3.2 + (k % 3) * 0.7) + 0.6, Math.abs(Math.sin(k * 0.6)) * (2.2 + (k % 3) * 0.6) + 1.2]), V(YARD.x, 0, 0));
const crowdBank = buildOnlookers(Array.from({ length: 30 }, (_, k) => [-7 + (k % 15) * 1.0 + (k > 14 ? 0.5 : 0), 3.2 + (k > 14 ? 0.9 : 0)]), V(0, 0, 0));
// The bell being hauled up the outside of the tower (a toy's liberty: it went up inside), on its rope.
const hauled = buildBell(1.4);
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), new THREE.MeshStandardMaterial({ color: '#8a6a40' }));
// The man in charge: the Wobbly Bridge's dad, in a Victorian frock coat.
const foreman = buildDad();
foreman.dress('#3a3a44', '#7a1c1c');
foreman.position.set(YARD.x + 2.2, 0, 1.6);
foreman.rotation.y = -0.9;
// The two hammers side by side on the belfry floor: the one they fitted, and the one they should have.
const hammerHeavy = buildHammer(0.44), hammerLight = buildHammer(0.2);
// Hung side by side from a beam in the yard, as in a museum.
const HAM = V(YARD.x + 7, 0, 5);
for (const [h, x] of [[hammerHeavy, -0.6], [hammerLight, 0.65]]) { h.position.set(HAM.x + x, 2.9, HAM.z); h.arm.rotation.z = 0; }
const beam = new THREE.Group();
{ const wood = new THREE.MeshStandardMaterial({ color: '#8a6a48', roughness: 0.9 }); const m = (g, x, y, z) => { const o = new THREE.Mesh(g, wood); o.position.set(x, y, z); o.castShadow = true; beam.add(o); }; m(new THREE.BoxGeometry(2.6, 0.18, 0.18), HAM.x, 3.0, HAM.z); for (const sx of [-1, 1]) m(new THREE.BoxGeometry(0.16, 3.0, 0.16), HAM.x + sx * 1.25, 1.5, HAM.z); }
scene.add(beam);
scene.add(westminster, tower, yard, belfry, room, birds, crowdYard, crowdBank, hauled, rope, foreman, hammerHeavy, hammerLight);

// Loose change: old pennies tumbling down past the camera at the end.
const coinTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#c47a42'; g.beginPath(); g.arc(32, 32, 30, 0, TAU); g.fill(); g.strokeStyle = '#8a4a22'; g.lineWidth = 4; g.beginPath(); g.arc(32, 32, 25, 0, TAU); g.stroke(); g.fillStyle = 'rgba(255,230,190,.5)'; g.beginPath(); g.arc(24, 22, 8, 0, TAU); g.fill(); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
const coins = Array.from({ length: 40 }, (_, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: coinTex, transparent: true })); s.userData = { x: Math.sin(k * 12.9) * 9, z: 20 + Math.sin(k * 7.1) * 8, ph: (k * 0.618) % 1, sp: 0.8 + (k % 5) * 0.1 }; scene.add(s); return s; });

// Sound you can see: rings that spread from the bell.
const ringMap = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,1)'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 56, 0, TAU); g.stroke(); const tx = new THREE.CanvasTexture(c); return tx; })();
const rings = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringMap, transparent: true, depthWrite: false, color: '#fff6c8' })); scene.add(s); return s; });
function ringOut(t, at, from, size, wobble = 0) {
  rings.forEach((s, k) => {
    const life = (t - at - k * 0.35) / 1.4;
    s.visible = life > 0 && life < 1;
    if (!s.visible) return;
    s.position.copy(from).add(V(Math.sin(life * 20) * wobble, 0, 0));
    s.scale.set(size * (0.3 + life * 1.6) * (1 + Math.sin(life * 25) * wobble * 0.3), size * (0.3 + life * 1.6), 1);
    s.material.opacity = (1 - life) * 0.9;
  });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', RED = '#ff6f61', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [RED, YELLOW, RED, YELLOW, YELLOW, RED, RED, YELLOW, YELLOW, RED, YELLOW, YELLOW, YELLOW, ORANGE], top: 1210, skip: [QUESTION.line] });

const headline = el({ left: '110px', right: '110px', top: '280px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '104px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `Big Ben is <span style="color:${RED}">cracked</span><br><span style="font-size:76px">and runs on <span style="color:${YELLOW}">pennies</span> 🪙</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);

const chip = el({ left: '50%', top: '262px', transform: 'translateX(-50%)', padding: '14px 34px 16px', borderRadius: '40px', background: 'rgba(8,11,34,.82)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', whiteSpace: 'nowrap', boxShadow: '0 10px 28px rgba(0,0,0,.35)', opacity: '0' });
const setChip = (html, from, t) => { chip.innerHTML = html; const p = eBack(clamp(prog(t, from - 0.1, from + 0.12))); chip.style.opacity = String(clamp(p * 3)); chip.style.transform = `translateX(-50%) scale(${p})`; };
// Comic sound words, popping in where the sound is.
const word = el({ left: '50%', top: '520px', fontFamily: FONT, fontWeight: '900', fontSize: '150px', color: '#fff', whiteSpace: 'nowrap', opacity: '0', webkitTextStroke: '10px #080b22', paintOrder: 'stroke fill', textShadow: '0 12px 30px rgba(0,0,0,.45)' });
function pop(text, colour, at, t, { len = 1.1, x = 540, y = 600, tilt = -8, size = 150 } = {}) {
  const p = clamp(prog(t, at, at + 0.15)), out = clamp(prog(t, at + len - 0.2, at + len));
  if (t < at || t > at + len) return false;
  word.textContent = text; word.style.color = colour; word.style.fontSize = `${size}px`;
  word.style.opacity = String(1 - out);
  word.style.transform = `translate(${x - 540}px, ${y - 600}px) translateX(-50%) rotate(${tilt}deg) scale(${0.4 + 0.6 * eBack(p)})`;
  return true;
}

const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34], t = 0) {
  camera.position.set(px + Math.sin(t * 0.6) * 0.04, py + Math.sin(t * 0.8 + 1) * 0.03, pz);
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
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const swoop = (t, at, from, to, len = 0.55) => mix(from, to, smooth(prog(t, at, at + len)));

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const bong = (t, gain = 0.4, pitch = 164.8) => { say(t, 'mallet', gain, { pitch }); say(t + 0.01, 'mallet', gain * 0.6, { pitch: pitch * 2.01 }); say(t, 'thud', gain * 0.4, { pitch: 0.6 }); };
  const crack = (t) => { say(t, 'clack', 0.4, { pitch: 0.45 }); say(t + 0.04, 'glass', 0.18, { pitch: 0.5 }); say(t + 0.06, 'creak', 0.2, { dur: 0.5 }); };
  // The hook: a bong that is not quite right.
  bong(HOOK_HIT, 0.4); crack(HOOK_HIT + 0.05);
  say(HOOK_PENNY + 0.75, 'clack', 0.22, { pitch: 2.2 }); say(HOOK_PENNY + 0.8, 'chime', 0.1, { pitch: 2637 });
  // The yard: a crowd's murmur, the test, the crack, the jump, the trombone.
  say(CUT[1], 'crowd', 0.12, { dur: CUT[3] - CUT[1] });
  say(T.crack1 - 0.25, 'whoosh', 0.14, { dur: 0.25 });
  bong(T.crack1, 0.3); crack(T.crack1 + 0.05);
  say(E(2) + 0.2, 'trombone', 0.24);
  // Melted, recast, hauled: a sizzle, clanks, the rope creaking up.
  say(T.melt + 0.2, 'rustle', 0.14, { dur: 0.8 });
  for (let k = 0; k < 4; k++) say(C(3, 1) + k * 0.14, 'clack', 0.1, { pitch: 0.6 });
  say(T.tonnes, 'thud', 0.3, { pitch: 0.5 });
  for (let at = T.haul[0]; at < T.haul[1]; at += 0.35) say(at, 'creak', 0.1, { dur: 0.3, pitch: 0.9 + (at % 1) * 0.2 });
  // The first bong, the cheer.
  bong(T.bong, 0.5); say(T.bong + 0.3, 'crowd', 0.24, { dur: 2.2 });
  // Cracked again, in the belfry; the heavy hammer.
  say(T.crack2 - 0.25, 'whoosh', 0.14, { dur: 0.25 }); bong(T.crack2, 0.4); crack(T.crack2 + 0.05);
  say(T.twice, 'thud', 0.34, { pitch: 0.5 }); say(T.twice + 0.5, 'thud', 0.3, { pitch: 0.45 });
  // Silence: ticks, the hands spinning, one sad trombone.
  for (let k = 0; k < 16; k++) say(T.silent + k * 0.22, 'tick', 0.08);
  say(E(7) + 0.1, 'trombone', 0.18, { pitch: 0.8 });
  // The idea: a ding; the bell turning; the lighter hammer's good bong.
  say(T.idea + 0.2, 'chime', 0.14, { pitch: 1568 });
  say(T.turn, 'creak', 0.2, { dur: 0.8 });
  bong(E(8) + 0.06, 0.4);
  // Still cracked: the wobbly bong.
  bong(T.off, 0.38, 158); say(T.off + 0.05, 'boing', 0.14, { pitch: 0.6 });
  // Starlings: a flutter, chirps, a groan of the hand.
  say(T.birds - 0.2, 'rustle', 0.2, { dur: 1.2 });
  for (let k = 0; k < 10; k++) say(T.birds + k * 0.13, 'pop', 0.07, { pitch: 2.4 + (k % 3) * 0.3 });
  say(T.slow, 'creak', 0.16, { dur: 1.2, pitch: 0.7 });
  // The clock room: tick tock; the penny drops.
  for (let at = CUT[11]; at < CUT[13]; at += 1) say(at, 'tick', 0.09);
  say(T.drop + 0.35, 'clack', 0.22, { pitch: 2.2 }); say(T.drop + 0.4, 'chime', 0.1, { pitch: 2637 });
  say(E(12) + 0.1, 'kaching', 0.22);
  // Loose change: a jingle, the end's chimes.
  for (let k = 0; k < 5; k++) say(T.change + k * 0.08, 'clack', 0.12, { pitch: 2.4 + k * 0.1 });
  bong(END + 0.05, 0.3);
  // Anything still landing on a word is kept soft, so every word is heard.
  const speaking = LINES.map((_, i) => (i === QUESTION.line ? [ASK, ASK + VOICE[i].duration] : [starts[i], E(i)]));
  for (const e of sounds) if (e.gain > 0.14 && speaking.some(([a, b]) => e.t > a + 0.05 && e.t < b - 0.05)) e.gain = 0.14;
}

/* ---------------------------------------------------------------- render --- */

const FRONT = V(0, FACE_Y, TW / 2 + 0.36);
const tmp = new THREE.Vector3();

function render(t) {
  // A still asked for past the end is the cover: the headline over the tower.
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.01 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 13 : shotAt(t);
  westminster.flow(t);
  tower.set(9, 59 + (shot === 7 ? 0 : 0));
  hauled.visible = rope.visible = false;
  crowdYard.visible = shot <= 2 || shot === 6;
  beam.visible = shot === 6; crowdBank.visible = shot === 4 || shot === 7 || shot >= 13;
  foreman.visible = shot <= 2;
  birds.visible = shot === 10;
  rings.forEach((r) => { r.visible = false; });
  yard.bell.crack(shot === 2 ? smooth(prog(t, T.crack1, T.crack1 + 0.3)) : 0);
  yard.hammer.strike(0);
  belfry.heavy.visible = shot <= 7; belfry.light.visible = shot >= 8;
  belfry.heavy.strike(0); belfry.light.strike(0);
  belfry.bell.crack(shot === 5 ? smooth(prog(t, T.crack2, T.crack2 + 0.3)) : shot > 5 ? 1 : 0);
  belfry.bell.rotation.y = 0;
  room.swing(t); room.drop(0);
  const rain = shot === 13 && t < END ? clamp(prog(t, T.change - 0.2, T.change + 0.3)) * (1 - clamp(prog(t, END - 0.4, END))) : 0;
  coins.forEach((c) => { const { x, z, ph, sp } = c.userData; c.visible = rain > 0; c.material.opacity = rain; const life = (t * 0.35 * sp + ph) % 1; c.position.set(x, 30 - life * 32, z); c.scale.set(0.9 * Math.abs(Math.cos(t * 4 + ph * 9)) + 0.15, 0.9, 1); });
  hammerHeavy.visible = hammerLight.visible = false;
  let view, word0 = false;

  if (shot === 0 && t < HOOK_PENNY) {
    // The hook, from the first frame: the hammer swings into Big Ben and the crack runs up it.
    const B = BELFRY, sw = prog(t, 0, HOOK_HIT);
    belfry.heavy.strike(t < HOOK_HIT ? 0.3 + 0.7 * sw * sw : 1 - smooth(prog(t, HOOK_HIT, HOOK_HIT + 0.5)) * 0.6);
    belfry.bell.ring(t, HOOK_HIT);
    belfry.bell.rotation.y = 0.3;
    belfry.bell.crack(smooth(prog(t, HOOK_HIT, HOOK_HIT + 0.4)));
    ringOut(t, HOOK_HIT, V(B.x, 3.6, 2.4), 3);
    view = push(t, 0, HOOK_PENNY, [B.x + 2.2, 3.3, B.z + 5.8, B.x + 1.3, 3.5, B.z, 62], [B.x + 2.05, 3.3, B.z + 5.3, B.x + 1.3, 3.5, B.z, 62]);
    frameLight(V(B.x, 3, 0), 8, 0.05);
  } else if (shot === 0) {
    // ...and a penny drops onto the little pile on the pendulum.
    const R = CLOCKROOM;
    room.drop(clamp(prog(t, HOOK_PENNY + 0.05, HOOK_PENNY + 0.75)));
    view = push(t, HOOK_PENNY, CUT[1], [R.x + 0.9, 2.0, R.z + 2.4, R.x, 1.25, R.z + 0.4, 38], [R.x + 0.8, 1.95, R.z + 2.2, R.x, 1.25, R.z + 0.4, 38]);
    frameLight(V(R.x, 2, 0), 6, 0.05);
  } else if (shot === 13) {
    // The tower over the Thames, from across the river.
    view = coverStill ? [12, 5, 70, -1, 28, 0, 40] : push(t, CUT[13], DURATION, [14, 7, 54, -2, 21, 0, 38], [12, 6.6, 47, -2, 20, 0, 38]);
    crowdBank.update(t, { up: 0.4 });
    frameLight(V(0, 15, 0), 40, 0.5);
  } else if (shot <= 2) {
    // The yard: the new bell in its frame, the crowd, the man in charge; then the test and the crack.
    crowdYard.update(t, { up: 0.15, jump: shot === 2 ? T.crack1 : null });
    foreman.dance(t, 0); foreman.shock(shot === 2 ? smooth(prog(t, T.crack1, T.crack1 + 0.2)) : 0);
    if (shot === 2) { const sw = prog(t, T.crack1 - 0.35, T.crack1); yard.hammer.strike(t < T.crack1 ? sw * sw : 1 - smooth(prog(t, T.crack1, T.crack1 + 0.5)) * 0.6); yard.bell.ring(t, T.crack1); }
    view = shot === 1 ? push(t, CUT[1], CUT[2], [YARD.x + 2.5, 3.4, 12, YARD.x - 0.5, 2.6, -2, 38], [YARD.x + 2.2, 3.2, 10.5, YARD.x - 0.5, 2.6, -2, 38])
      : push(t, CUT[2], CUT[3], [YARD.x + 1.6, 2.4, 6.6, YARD.x, 2.4, 0, 38], [YARD.x + 1.4, 2.35, 6.0, YARD.x, 2.4, 0, 38]);
    
    frameLight(V(YARD.x, 1, 0), 10, 0.1);
  } else if (shot === 3) {
    // The new bell rising up the tower's face on its rope.
    const up = smooth(prog(t, ...T.haul));
    hauled.visible = rope.visible = true;
    // Up to just under the clock, from where it goes in.
    const y = lerp(1.6, FACE_Y - FACE_R - 2.4, up);
    hauled.position.set(0, y, TW / 2 + 1.8);
    hauled.rotation.z = Math.sin(t * 2.2) * 0.04;
    const topY = FACE_Y - FACE_R - 0.6;
    rope.position.set(0, (y + topY) / 2, TW / 2 + 1.8); rope.scale.y = Math.max(0.1, topY - y);
    view = push(t, CUT[3], CUT[4], [9, 2, 26, 0, 8, 0, 44], [9, lerp(4, 18, up), 26, 0, lerp(8, 24, up), 0, 44]);
    frameLight(V(0, 14, 2), 20, 0.5);
  } else if (shot === 4) {
    // The first BONG, from the embankment; the crowd cheering.
    crowdBank.update(t, { up: 0.5, cheer: smooth(prog(t, T.bong + 0.3, T.bong + 0.8)) });
    ringOut(t, T.bong, V(0, BELFRY_Y[0] + 1.8, TW / 2 + 0.5), 10);
    
    view = push(t, CUT[4], CUT[5], [7, 2.2, 32, 0, 21, 0, 46], [6.4, 2.2, 29.5, 0, 21, 0, 46]);
    frameLight(V(0, 10, 3), 24, 0.3);
  } else if (shot <= 9) {
    // The belfry: CRACK again; the heavy hammer; (the tower outside for the silence); turning the bell.
    if (shot === 7) {
      crowdBank.update(t, { up: 0.6 });
      const spin = smooth(prog(t, T.silent, E(7)));
      tower.set(9 + spin * 26, 59 + spin * 26 * 60);
      view = push(t, CUT[7], CUT[8], [-6, 2.2, 31, 0, 21, 0, 46], [-5.6, 2.2, 28.8, 0, 21, 0, 46]);
      
      frameLight(V(0, 10, 3), 24, 0.3);
    } else {
      const B = BELFRY;
      if (shot === 5) {
        const sw = prog(t, T.crack2 - 0.35, T.crack2);
        belfry.heavy.strike(t < T.crack2 ? sw * sw : 1 - smooth(prog(t, T.crack2, T.crack2 + 0.5)) * 0.6);
        belfry.bell.ring(t, T.crack2);
        belfry.bell.rotation.y = 0.3;
        
        view = push(t, CUT[5], CUT[6], [B.x + 1.6, 3.4, B.z + 5.4, B.x + 1.0, 3.8, B.z, 62], [B.x + 1.5, 3.4, B.z + 5.1, B.x + 1.0, 3.8, B.z, 62]);
      } else if (shot === 6) {
        // The heavy hammer, and beside it in outline the one it should have been.
        hammerHeavy.visible = true; hammerLight.visible = t > T.twice;
        hammerLight.position.y = 2.9 + (1 - eBack(clamp(prog(t, T.twice, T.twice + 0.3)))) * 0.8;
        hammerHeavy.arm.rotation.z = Math.sin(t * 2) * 0.04;
        view = push(t, CUT[6], CUT[7], [HAM.x, 1.6, HAM.z + 6.4, HAM.x, 1.3, HAM.z, 44], [HAM.x, 1.58, HAM.z + 6.0, HAM.x, 1.3, HAM.z, 44]);
      } else if (shot === 8) {
        // Turn the bell an eighth, the crack away from the hammer; the lighter hammer swings.
        belfry.light.position.set(B.x + 2.35, 3.9, 0.9);
        belfry.bell.rotation.y = -0.8 * smooth(prog(t, T.turn, T.turn + 0.9));
        const sw = prog(t, T.light + 0.25, T.light + 0.6);
        belfry.light.strike(t < T.light + 0.6 ? sw * sw : 1 - smooth(prog(t, T.light + 0.6, T.light + 1.1)) * 0.6);
        if (t > T.light + 0.6) { belfry.bell.ring(t, T.light + 0.6); ringOut(t, T.light + 0.6, V(B.x, 3.6, 2.4), 3); }
        view = push(t, CUT[8], CUT[9], [B.x + 0.4, 3.3, B.z + 6.0, B.x + 0.1, 3.7, B.z, 56], [B.x + 0.35, 3.25, B.z + 5.6, B.x + 0.1, 3.7, B.z, 56]);
        // "...with a lighter hammer": the two hammers in the yard again, the small one lit up.
        if (t > T.light - 0.1) {
          beam.visible = hammerHeavy.visible = hammerLight.visible = crowdYard.visible = true;
          hammerLight.position.y = 2.9; hammerLight.arm.rotation.z = Math.sin(t * 5) * 0.12;
          view = [HAM.x + 0.5, 1.8, HAM.z + 4.4, HAM.x + 0.5, 1.6, HAM.z, 40];
          frameLight(V(HAM.x, 1, HAM.z), 6, 0.1);
          aim(view, t);
        }
      } else {
        // The crack, close; the bong that wobbles.
        belfry.bell.rotation.y = -0.8;
        belfry.light.position.set(B.x + 2.35, 3.9, 0.9);
        const sw = prog(t, T.off - 0.3, T.off);
        belfry.light.strike(t < T.off ? sw * sw : 1 - smooth(prog(t, T.off, T.off + 0.5)) * 0.6);
        belfry.bell.ring(t, T.off);
        ringOut(t, T.off, V(B.x, 3.6, 2.6), 3, 0.25);
        
        belfry.bell.updateMatrixWorld(true);
        const cr = belfry.bell.localToWorld(V(0, -1.1, 0.8));
        view = push(t, CUT[9], CUT[10], [cr.x - 2.0, cr.y + 0.6, cr.z + 2.8, cr.x, cr.y + 0.3, cr.z, 42], [cr.x - 1.8, cr.y + 0.55, cr.z + 2.4, cr.x, cr.y + 0.3, cr.z, 42]);
      }
      if (!(shot === 8 && t > T.light - 0.1)) frameLight(V(B.x, 3, 0), 8, 0.05);
    }
  } else if (shot === 10) {
    // The clock face, close: starlings fly in and sit along the minute hand, which sags back.
    const face = tower.clocks[0];
    const land = smooth(prog(t, T.birds - 0.3, T.sat + 0.3));
    const sag = smooth(prog(t, T.slow, E(10)));
    face.set(9, 45 - sag * 4.5);
    birds.perch(t, face.minute, FACE_R * 0.85, land);
    view = push(t, CUT[10], CUT[11], [FRONT.x - 1.6, FRONT.y - 0.8, FRONT.z + 7.4, FRONT.x - 0.8, FRONT.y + 0.1, FRONT.z, 34], [FRONT.x - 1.5, FRONT.y - 0.7, FRONT.z + 6.6, FRONT.x - 0.8, FRONT.y + 0.1, FRONT.z, 34]);
    frameLight(V(0, FACE_Y, 3), 6, 0.1);
  } else {
    // The clock room: the pendulum and its pennies; one more penny.
    const R = CLOCKROOM;
    if (shot === 12) room.drop(clamp(prog(t, T.drop, T.drop + 0.4)));
    view = shot === 11 ? push(t, CUT[11], CUT[12], [R.x + 2.4, 3.2, R.z + 8.5, R.x + 0.2, 1.8, R.z, 44], [R.x + 1.2, 2.2, R.z + 3.6, R.x, 1.6, R.z + 0.4, 38])
      : push(t, CUT[12], CUT[13], [R.x + 0.7, 2.0, R.z + 1.7, R.x, 1.55, R.z + 0.4, 34], [R.x + 0.6, 1.95, R.z + 1.5, R.x, 1.55, R.z + 0.4, 34]);
    frameLight(V(R.x, 2, 0), 6, 0.05);
  }
  aim(view, t);

  /* The overlays. */
  headline.style.opacity = coverStill ? '1' : '0';
  if (!word0) word.style.opacity = '0';
  chip.style.opacity = '0';

  showCaption(coverStill ? -1 : t);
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
  music: { mood: 'upbeat', seed: 1859, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[4], kind: 'hero' }, { start: CUT[4], end: CUT[10], kind: 'device' }, { start: CUT[10], end: CUT[13], kind: 'statement' }, { start: CUT[13], end: DURATION, kind: 'end' }], drops: [T.bong] },
  info: { sfx: sounds.map((s) => [+s.t.toFixed(2), s.kind, s.gain]), speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(2)) : +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
