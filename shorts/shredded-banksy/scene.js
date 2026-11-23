/*
 * "I was a £1 million painting. Then I shredded myself.": told by the painting, in a London auction room (Roshan,
 * 22 Nov 2026: build it with a realistic world and improved graphics). The saleroom is built to scale with PBR
 * materials, soft shadows and a jointed crowd; the painting's canvas really slides down out of its frame and is cut into
 * strips. Voice from 0.0 s, no captions, a moving camera, a hard cut only between places or beats.
 *
 * Lines (script.js):
 *   0  the painting under its spotlight, pull back through the room; hammer raised     1  the hammer falls; alarm; heads turn
 *   2  the frame's slot, the canvas slides, strips; the crowd gasps, phones up           3  the auctioneer and staff shrug; "first live artwork"
 *   4  the painting stops halfway                          5  days later: an empty room, the buyer signs
 *   6  the new title card                                 7  "strange": a slow push through the empty room
 *   8  three years later: a full room                     9  the estimate on the screen
 *   10 bidding, paddles, the hammer; SOLD                 11 two stacks of gold: 1 against 18
 *   12 the question, over the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { rng } from './common3d.js';
import { PAINTING, RAIL, buildRoom, buildChairs, buildRostrum, buildPhoneBank, buildScreen, buildPainting, buildEasel, buildLabel, buildCoinStack, buildDesk } from './room.js';
import { buildPerson } from './people2.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const Q = QUESTION.line;
const END = E(Q - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[Q], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[Q].duration + 0.7) * 30) / 30;
const BEATS = [];
LINES.slice(0, Q).forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 38, tint: '#f4efe6', backdrop: ['#10151a', '#10151a'], envIntensity: 0.55,
  hemi: ['#f6efe2', '#4a3f36', 0.28], key: { color: '#fff1da', intensity: 2.1, position: [-3, 8, 6] }, shadow: 15,
  lens: null, bloom: null, ao: { radius: 0.5, thickness: 1.5, blend: 0.6 }, softShadows: true, shadowMap: 4096,
  film: { grain: 0.011, vignette: 0.2, aberration: 0, warmth: 0.03, saturation: 1.05, contrast: 1.07 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.95;
renderer.localClippingEnabled = true;
camera.near = 0.1; camera.far = 120; camera.updateProjectionMatrix();
scene.add(light.target);
light.position.set(-3, 8, 6); light.target.position.set(0, 0, -3);
Object.assign(light.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 }); light.shadow.camera.updateProjectionMatrix();
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.03;

/* ---------------------------------------------------------------- the world --- */

scene.add(buildRoom());
const chairs = buildChairs(); scene.add(chairs.group);
const rostrum = buildRostrum(); rostrum.position.set(RAIL.x, 0.2, RAIL.z); scene.add(rostrum);
const bank = buildPhoneBank(); bank.position.set(7.1, 0, -5.5); scene.add(bank);
const screen = buildScreen(); screen.position.set(7.88, 3.2, -5.2); screen.rotation.y = -Math.PI / 2; scene.add(screen);
const easel = buildEasel(); easel.position.set(PAINTING.x, 0.2, PAINTING.z); scene.add(easel);
const painting = buildPainting(); painting.group.position.set(PAINTING.x, 1.55, PAINTING.z + 0.12); scene.add(painting.group);
const label = buildLabel(); label.position.set(PAINTING.x + 1.0, 0.2, PAINTING.z + 0.7); label.rotation.y = -0.15; scene.add(label);
const stackA = buildCoinStack(2), stackB = buildCoinStack(20); stackA.position.set(-0.45, 0.2, -7.4); stackB.position.set(0.55, 0.2, -7.4); scene.add(stackA, stackB);
const desk = buildDesk(); desk.position.set(0.0, 0, -6.4); scene.add(desk);

// Lights beyond the room's own: a spot on the painting, a red alarm light beside it.
const spot = new THREE.SpotLight('#fff0d6', 70, 14, 0.34, 0.7, 2);
spot.position.set(PAINTING.x + 0.2, 4.7, PAINTING.z + 3.6); spot.target.position.set(PAINTING.x, 1.5, PAINTING.z); scene.add(spot, spot.target);
const spot2 = new THREE.SpotLight('#ffe9c8', 40, 14, 0.4, 0.8, 2);
spot2.position.set(RAIL.x - 0.4, 4.7, RAIL.z + 3.6); spot2.target.position.set(RAIL.x, 1.3, RAIL.z); scene.add(spot2, spot2.target);
const alarm = new THREE.PointLight('#ff2a1a', 0, 9, 2); alarm.position.set(PAINTING.x + 0.6, 2.7, PAINTING.z + 1.4); scene.add(alarm);

// People: an auctioneer, six phone-bank staff, the buyer, and a crowd for each sale.
const auctioneer = buildPerson({ seed: 3, kind: 'auctioneer', female: false, hairColour: '#5a5a5c' }); auctioneer.root.position.set(RAIL.x + 0.05, 0.2, RAIL.z - 0.4); scene.add(auctioneer.root);
auctioneer.root.rotation.y = 0;
const gavel = rostrum.gavel; auctioneer.arms.r.elbow.add(gavel); gavel.position.set(0, -0.3, 0); gavel.rotation.set(0, -Math.PI / 2, 0);
const staff = Array.from({ length: 6 }, (_, k) => { const p = buildPerson({ seed: 40 + k, kind: 'staff' }); p.root.position.set(7.68, 0, -8.0 + k * 1.0); p.root.rotation.y = -Math.PI / 2; p.phone('r', 'ear'); scene.add(p.root); return p; });
const buyer = buildPerson({ seed: 77, kind: 'dress', female: true }); buyer.root.position.set(0.0, 0, -5.78); buyer.root.rotation.y = Math.PI; scene.add(buyer.root);
const rand = rng(17);
const crowd = chairs.seats.map((s, i) => {
  const p = buildPerson({ seed: 100 + i, seated: true, kind: rand() < 0.5 ? 'suit' : 'dress', detail: s.row <= 3 });
  p.root.position.set(s.x, 0, s.z + 0.01); p.root.rotation.y = Math.PI; scene.add(p.root);
  return { p, s, a: rand() < 0.62, b: rand() < 0.93, film: rand() < 0.5, mouth: rand() < 0.4, pad: rand() < 0.2, phase: rand() * 6, lag: rand() * 0.6 };
});

/* -------------------------------------------------------------- the camera --- */

const shot = (a, ...keys) => ({ a, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const PX = PAINTING.x, PZ = PAINTING.z;
const SHOTS = [
  // 0: the painting under its spotlight, then back down the aisle.
  shot(0, [0, [PX + 0.1, 1.55, PZ + 3.3], [PX, 1.5, PZ], 36], [at(0, 1), [-0.5, 2.35, -2.2], [-2.4, 1.35, PZ], 42], [at(0, 2), [-0.3, 2.45, 1.6], [-1.4, 1.4, PZ], 46], [at(1) - 0.05, [-0.2, 2.5, 3.4], [-0.9, 1.4, PZ], 46]),
  // 1: the hammer falls, then the whole room as the alarm sounds.
  shot(at(1), [at(1), [0.0, 1.75, -6.5], [RAIL.x - 0.1, 1.3, RAIL.z - 0.1], 34], [at(1, 1) - 0.02, [0.3, 1.75, -6.7], [RAIL.x - 0.1, 1.3, RAIL.z - 0.1], 34]),
  shot(at(1, 1), [at(1, 1), [0.0, 2.3, 10.4], [-0.8, 1.35, -8], 42], [at(2), [0.0, 2.3, 9.2], [-0.8, 1.35, -8], 42]),
  // 2: the slot, the strips, the crowd.
  shot(at(2), [at(2), [PX, 0.95, PZ + 1.9], [PX, 1.0, PZ + 0.1], 34], [at(2, 1), [PX + 0.1, 0.98, PZ + 1.55], [PX, 1.0, PZ + 0.1], 34]),
  shot(at(2, 1), [at(2, 1), [PX - 0.3, 1.2, PZ + 3.0], [PX, 1.1, PZ], 40], [at(2, 2), [PX - 0.2, 1.25, PZ + 2.5], [PX, 1.1, PZ], 40]),
  shot(at(2, 2), [at(2, 2), [-6.6, 1.7, -9.0], [1.5, 1.1, 0.5], 48], [at(3) - 0.05, [-6.2, 1.75, -8.6], [1.5, 1.1, 0.5], 48]),
  // 3: the auctioneer and staff; the painting from the side.
  shot(at(3), [at(3), [0.7, 2.35, -2.0], [RAIL.x + 0.2, 1.5, RAIL.z], 44], [at(3) + 0.25, [0.75, 2.35, -2.0], [RAIL.x + 0.4, 1.5, RAIL.z], 44], [at(3, 1) - 0.03, [0.9, 2.35, -2.0], [7.6, 1.7, -5.6], 52]),
  shot(at(3, 1), [at(3, 1), [-1.4, 1.5, -7.6], [PX - 0.1, 1.15, PZ], 38], [at(4) - 0.05, [-1.9, 1.4, -7.5], [PX - 0.1, 1.15, PZ], 38]),
  // 4: the painting stops halfway.
  shot(at(4), [at(4), [PX + 0.3, 1.3, PZ + 3.5], [PX, 1.2, PZ], 36], [at(4, 2), [PX + 0.2, 1.25, PZ + 3.3], [PX, 1.15, PZ], 36], [at(5) - 0.05, [PX, 1.2, PZ + 3.0], [PX, 1.1, PZ], 36]),
  // 5: days later; the empty room, the buyer signs.
  shot(at(5), [at(5), [-2.6, 1.45, -5.95], [0.0, 1.05, -6.1], 40], [at(6) - 0.05, [-2.3, 1.4, -5.95], [0.0, 1.02, -6.1], 38]),
  // 6: the new title.
  shot(at(6), [at(6), [PX + 1.2, 0.95, PZ + 2.0], [PX + 1.0, 0.85, PZ + 0.7], 30], [at(7) - 0.05, [PX + 1.0, 0.95, PZ + 1.7], [PX + 1.0, 0.85, PZ + 0.7], 28]),
  // 7: strange: a slow push through the empty room.
  shot(at(7), [at(7), [0.0, 1.6, 7.0], [PX, 1.3, PZ], 42], [at(8) - 0.05, [-1.2, 1.55, -2.4], [PX, 1.3, PZ], 42]),
  // 8: three years later; a full room.
  shot(at(8), [at(8), [0.0, 2.1, 9.8], [0.0, 1.4, -9], 44], [at(9) - 0.05, [0.0, 1.95, 4.6], [0.0, 1.4, -9], 44]),
  // 9: the estimate on the screen.
  shot(at(9), [at(9), [2.4, 1.9, 0.4], [7.8, 3.0, -5.2], 38], [at(10) - 0.05, [3.0, 2.0, -0.8], [7.8, 3.0, -5.2], 38]),
  // 10: bidding, then the hammer.
  shot(at(10), [at(10), [0.0, 2.45, 3.2], [0.4, 1.4, -8.6], 40], [at(10, 1) - 0.03, [0.0, 2.35, 1.4], [0.4, 1.4, -8.6], 40]),
  shot(at(10, 1), [at(10, 1), [0.5, 1.7, -6.3], [RAIL.x - 0.1, 1.3, RAIL.z - 0.1], 36], [at(11) - 0.05, [0.7, 1.72, -6.4], [RAIL.x - 0.1, 1.3, RAIL.z - 0.1], 36]),
  // 11: one against eighteen.
  shot(at(11), [at(11), [0.05, 1.25, -2.4], [0.05, 0.7, -7.4], 38], [at(12) - 0.05, [0.05, 1.5, -2.9], [0.05, 0.78, -7.4], 40]),
  // 12: the question.
  shot(at(12), [at(12), [-0.2, 2.3, -1.6], [-1.0, 1.3, -9], 42], [END + 2, [0.0, 3.0, 5.0], [-0.8, 1.3, -9], 46]),
];
const shotId = (t) => { let n = 0; while (n + 1 < SHOTS.length && SHOTS[n + 1].a <= t) n++; return n; };
function rawCamera(t) {
  const s = SHOTS[shotId(t)], k = s.keys;
  let n = 0; while (n + 1 < k.length - 1 && k[n + 1].t <= t) n++;
  const a = k[n], b = k[Math.min(n + 1, k.length - 1)];
  const u = b.t > a.t ? clamp(prog(t, a.t, b.t)) : 1, e = 0.6 * u + 0.4 * smooth(u);
  return [a.p.clone().lerp(b.p, e), a.l.clone().lerp(b.l, e), lerp(a.f, b.f, e)];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);

/* ---------------------------------------------------------------- the story --- */

const T = {
  strike1: starts[1] + VOICE[1].captions[0][1] - 0.12,   // the first hammer: the end of "Then the hammer fell"
  alarm0: at(1, 1) + 0.1,
  shred0: at(2) + 0.25, shredEnd: at(4, 2) + 0.3,
  signed: at(5, 1) + 0.9,
  strike2: at(10, 1) + 0.35,
};
/** How far the canvas has slid down, in metres, at t (stutters like a machine; stops at 0.5). */
function slide(t) {
  if (t < T.shred0) return 0;
  const u = clamp(prog(t, T.shred0, T.shredEnd));
  let d = 0.5 * (0.88 * u + 0.12 * smooth(u));
  d += 0.012 * Math.sin(t * 38) * (1 - u) * (u > 0.02 ? 1 : 0);          // the shredder's chatter
  return clamp(d, 0, 0.5);
}
const saleroom = (t) => t < at(5) || t >= at(8);
const crowdA = (t) => t < at(5), crowdB = (t) => t >= at(8);

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.05, 'whoosh', 0.05, { pitch: 0.9 }); say(0.55, 'tick', 0.04, { pitch: 1.4 });
  say(T.strike1, 'clack', 0.14, { pitch: 0.65 }); say(T.strike1 + 0.02, 'thud', 0.12, { pitch: 0.5 });
  for (let k = 0; k < 8; k++) say(T.alarm0 + k * 0.26, 'chime', 0.045, { pitch: k % 2 ? 1568 : 1976 });
  for (let k = 0; k < 22; k++) say(T.shred0 + k * 0.2, 'scrape', 0.04, { dur: 0.16, pitch: 1.5 + (k % 3) * 0.1 });
  for (let k = 0; k < 6; k++) say(T.shred0 + 0.5 + k * 0.7, 'rustle', 0.04);
  say(at(2, 2) + 0.2, 'whoosh', 0.05, { pitch: 1.2 }); say(at(2, 2) + 0.55, 'whoosh', 0.04, { pitch: 0.9 });
  say(at(3) + 0.3, 'boing', 0.04, { pitch: 1.1 }); say(at(3, 1) + 0.4, 'chime', 0.04, { pitch: 1047 });
  say(T.shredEnd - 0.1, 'clack', 0.1, { pitch: 0.5 }); say(T.shredEnd, 'thud', 0.1, { pitch: 0.45 });
  say(at(5) + 0.3, 'click', 0.05); say(T.signed, 'click', 0.07); say(T.signed + 0.05, 'pop', 0.05, { pitch: 1.3 });
  say(at(6) + 0.2, 'click', 0.06); say(at(6, 1) + 0.15, 'chime', 0.05, { pitch: 1319 });
  say(at(7) + 0.3, 'whoosh', 0.05, { pitch: 0.7 });
  say(at(8) + 0.2, 'whoosh', 0.05); say(at(9) + 0.3, 'pop', 0.06, { pitch: 1.1 }); say(at(9, 1) + 0.2, 'chime', 0.05, { pitch: 1568 });
  for (let k = 0; k < 14; k++) say(at(10) + 0.1 + k * 0.1, 'kaching', 0.03, { pitch: 0.9 + k * 0.03 });
  say(T.strike2, 'clack', 0.14, { pitch: 0.65 }); say(T.strike2 + 0.02, 'thud', 0.11, { pitch: 0.5 });
  for (let k = 0; k < 30; k++) say(T.strike2 + 0.2 + k * 0.06, 'tick', 0.02, { pitch: 1.5 + (k % 4) * 0.2 });
  say(at(11) + 0.3, 'pop', 0.06, { pitch: 1.0 }); say(at(11) + 1.3, 'kaching', 0.08); say(at(11, 1) + 0.4, 'trombone', 0.04);
  say(at(12) + 0.2, 'click', 0.06); say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '88px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `£1 million<br>painting shreds<br><span style="color:#ff4a4a">itself</span> 😳`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const place = el({ left: '0', right: '0', top: '560px', textAlign: 'center', opacity: '0' });
el({ position: 'relative', display: 'inline-block', padding: '12px 30px', borderRadius: '26px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '44px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, place, '📍 Auction house, London');
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);
const money = (n) => `£${Math.round(n).toLocaleString('en-GB')}`;

/* ---------------------------------------------------------------- render --- */

const COVER = 0.4;
const look = new THREE.Vector3();
const faceTo = (c, tx, tz) => {   // head yaw for a seated person (facing -z) to look at (tx, tz)
  const dx = tx - c.s.x, dz = tz - c.s.z;
  return Math.atan2(-dx, -dz);
};
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = afterEnd ? Q : beat.i, k = afterEnd ? 0 : beat.k;

  // Camera.
  const id = shotId(t), p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  camera.position.copy(p); look.copy(l); camera.lookAt(look);
  if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
  camera.near = clamp(p.distanceTo(l) * 0.03, 0.06, 0.6); camera.updateProjectionMatrix();

  // The painting: the canvas slides, strips fall; the alarm light pulses; the spotlight steadies.
  const d = coverStill ? 0 : slide(t);
  painting.set(d, t);
  const alarmOn = !coverStill && t >= T.alarm0 && t < at(3);
  alarm.intensity = alarmOn ? 26 * (0.5 + 0.5 * Math.sin((t - T.alarm0) * 13)) : 0;
  spot.intensity = 70 * (alarmOn ? 0.75 + 0.25 * Math.sin(t * 17) : 1);

  // The auctioneer and the gavel: raised before the strike, down on it, then at rest; again for the second sale.
  const raise1 = ease(t, 0.2, T.strike1 - 0.15), strike1 = ease(t, T.strike1 - 0.12, T.strike1);
  const raise2 = ease(t, at(10, 1) - 0.1, T.strike2 - 0.2), strike2 = ease(t, T.strike2 - 0.12, T.strike2);
  const inSale2 = t >= at(8);
  const up = inSale2 ? raise2 * (1 - strike2) : raise1 * (1 - strike1) + (t > T.strike1 ? 0 : 0);
  auctioneer.arm('r', lerp(-0.35, -1.5, up), 0.1, lerp(-1.45, -0.9, up));
  auctioneer.arm('l', -0.3, 0.1, -1.0);
  auctioneer.look(0, 0.08);
  // Staff on the phones; they turn to each other at "no idea".
  const shrug = ease(t, at(3), at(3) + 0.5) * (1 - ease(t, at(3, 2), at(3, 2) + 0.5));
  staff.forEach((s, j) => { s.look(Math.sin(t * 0.6 + j) * 0.1 + shrug * (j % 2 ? 0.5 : -0.5), 0); s.arm('l', -0.1 - shrug * 0.9, 0.2 + shrug * 0.7, -0.5 - shrug * 0.3); });
  // The buyer: signs at the desk in line 5.
  desk.visible = buyer.root.visible = !coverStill && t >= at(5) - 0.2 && t < at(6);
  { const w = 0.5 + 0.5 * Math.sin(t * 7); buyer.lean(0.55); buyer.look(0, 0.5); buyer.arm('r', -1.0 - 0.0, -0.1, -0.5 + w * 0.12); buyer.arm('l', -0.4, 0.2, -0.9); }

  // The crowd: faces the rostrum; turns to the painting after the alarm; phones, hands to mouths; paddles in sale two.
  const turn = ease(t, T.alarm0 + 0.05, T.alarm0 + 0.7) * (1 - ease(t, at(4, 2) + 0.4, at(5) - 0.1));
  const bid = ease(t, at(10), at(10) + 0.5);
  crowd.forEach((c) => {
    const here = coverStill ? c.a : crowdA(t) ? c.a : crowdB(t) ? c.b : false;
    c.p.root.visible = !!here; if (!here) return;
    const toRail = faceTo(c, RAIL.x, RAIL.z), toArt = faceTo(c, PX, PZ);
    const tu = clamp(turn - c.lag * 0.3);
    const yaw = lerp(toRail, toArt, tu);
    c.p.look(yaw + Math.sin(t * 0.7 + c.phase) * 0.03, 0.04);
    c.p.lean(-0.08 * tu);
    c.p.phone('r', false); c.p.phone('l', false); c.p.paddle('r', false);
    if (crowdA(t)) {
      if (tu > 0.4 && c.film) { c.p.phone('r', 'film'); }
      else if (tu > 0.4 && c.mouth) { c.p.arm('r', -1.15, 0.02, -2.3); c.p.arm('l', -0.1, 0.1, -1.1); }
      else c.p.rest();
    } else {
      const myBid = c.pad && bid > 0.05 && t < T.strike2 + 0.4;
      if (myBid) { c.p.paddle('r', true, String(10 + Math.floor(c.phase * 20))); c.p.lean(0.05); }
      else if (t > T.strike2 + 0.1 && t < at(12)) { const cl = Math.sin((t - T.strike2) * 14 + c.phase); c.p.arm('l', -1.1, 0.0, -1.3 + cl * 0.2); c.p.arm('r', -1.1, 0.0, -1.3 - cl * 0.2); }
      else c.p.rest();
      if (!myBid) c.p.look(toRail + Math.sin(t * 0.7 + c.phase) * 0.03, 0.03);
    }
  });

  // The screen.
  if (t < at(8)) screen.draw(t < T.strike1 ? { heading: 'CONTEMPORARY ART EVENING AUCTION', price: '£860,000', sub: 'LIVE BIDDING', tag: '' } : { heading: 'CONTEMPORARY ART EVENING AUCTION', price: '£860,000', sub: 'incl. fees £1,042,000', tag: 'SOLD', tagColour: '#ff4a4a' });
  else if (t < at(10)) screen.draw({ heading: 'CONTEMPORARY ART', price: '£4M – £6M', sub: 'ESTIMATE', tag: '' });
  else if (t < T.strike2) { const q = ease(t, at(10) + 0.05, T.strike2 - 0.1); screen.draw({ heading: 'CONTEMPORARY ART', price: money(Math.round((4000000 + 12000000 * q) / 100000) * 100000), sub: 'LIVE BIDDING', tag: '' }); }
  else screen.draw({ heading: 'CONTEMPORARY ART', price: '£16,000,000', sub: 'incl. fees £18,582,000', tag: 'SOLD', tagColour: '#6dff8a' });

  // The gold: one coin for the first sale, eighteen and a half for the second.
  const showStacks = !coverStill && t >= at(11) - 0.1 && t < at(12);
  stackA.visible = stackB.visible = showStacks;
  stackA.coins.count = Math.round(ease(t, at(11) + 0.2, at(11) + 0.4) * 1);
  stackB.coins.count = Math.round(ease(t, at(11) + 0.8, at(11, 1) + 0.9) * 19);
  // The label with the new title appears from line 6.
  label.visible = coverStill ? false : t >= at(6) - 0.3;

  // Words.
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, at(1) + 0.05, at(1) + 0.4));
  place.style.top = `${lerp(560, 405, coverStill ? 0 : ease(t, at(1) + 0.1, at(1) + 0.5))}px`;
  place.style.opacity = String(coverStill ? 1 : (t < at(3) - 0.2 ? 1 : 1 - ease(t, at(3) - 0.2, at(3) + 0.15)));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 1) ch = ['🚨 alarm!', pop(t, beat.a + 0.1)];
    else if (i === 2 && k === 0) ch = ['✂️ shredding', pop(t, beat.a + 0.2)];
    else if (i === 2 && k === 2) ch = ['😱 live', pop(t, beat.a + 0.1)];
    else if (i === 3 && k === 0) ch = ['🤷 "no idea"', pop(t, beat.a + 0.2)];
    else if (i === 3 && k === 1) ch = ['🎨 first live artwork', pop(t, beat.a + 0.1)];
    else if (i === 4 && k === 1) ch = ['💥 destroy it all?', pop(t, beat.a + 0.2)];
    else if (i === 4 && k === 2) ch = ['⏸️ stopped halfway', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 0) ch = ['📅 days later', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 2) ch = ['✍️ sale agreed', pop(t, beat.a + 0.1)];
    else if (i === 6 && k === 1) ch = ['🏷️ new title', pop(t, beat.a + 0.1)];
    else if (i === 7) ch = ['❓ strange', pop(t, beat.a + 0.2)];
    else if (i === 8 && k === 0) ch = ['📅 3 years later', pop(t, beat.a + 0.1)];
    else if (i === 9 && k === 1) ch = ['💷 £4–6M', pop(t, beat.a + 0.1)];
    else if (i === 10 && k === 1) ch = ['💷 £18.6M', pop(t, beat.a + 0.1)];
    else if (i === 11 && k === 0) ch = ['×18', pop(t, beat.a + 0.3)];
    else if (i === 11 && k === 1) ch = ['✂️ still half shredded', pop(t, beat.a + 0.1)];
  }
  chipShow(...ch);
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(coverStill ? 0 : asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'luxe', seed: 2018, level: 0.55, warm: true, scenes: [{ start: 0, end: at(1), kind: 'hero' }, { start: at(1), end: at(5), kind: 'device' }, { start: at(5), end: at(8), kind: 'statement' }, { start: at(8), end: at(11), kind: 'reveal' }, { start: at(11), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2) },
});
