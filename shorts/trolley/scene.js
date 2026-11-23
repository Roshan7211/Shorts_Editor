/*
 * What if the shopping trolley was never invented? One toy supermarket, told the reference's way: each fix brings a
 * new problem, and the chain ends by inventing the trolley again; then the one true twist. Voice from 0.0 s, about
 * three words a second, very short pauses; no noise in the pauses, only a punch where each problem starts and where
 * each fix lands (Roshan, 1 Nov 2026). Every subject whole in a medium-wide frame; the wide view of the shop comes
 * back as it fills with ever sillier inventions.
 *
 *   0  hook: a shopper pushes a trolley; on "never invented" it vanishes in a puff of stars
 *   1  an armful of shopping piled over his face; he walks into the end of the shelves
 *   2  two baskets                       3  "Except": he can't open the door, bumps it with his head
 *   4  a basket on his back              5  "Except": he bends down… the eggs fly out and splat
 *   6  porters with crates (wide)        7  "Except": three porters, a queue out of the door (wide)
 *   8  a conveyor belt down the aisle    9  "Except": it all comes out mixed; bread in, cat food out
 *  10  everyone gets a box              11  "But": too heavy to drag; wheels pop on, then a handle
 *  12  "Congratulations!": the box becomes a trolley; the whole shop pushing trolleys (wide)
 *  13  the true twist, in old sepia: the first trolley, and shoppers walking straight past it
 *  14  the shopper with his trolley; the question
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import {
  AISLE, DOOR_X, DOOR_Z, TILL,
  buildArmful, buildBasket, buildBelt, buildBox, buildCrate, buildDoors, buildEggs, buildItem, buildOldTrolley, buildShop, buildSign, buildSparkle, buildSplat, buildTill, buildTrolley,
} from './world.js';
import { cap, hairdo, oldHat, person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.18) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

// From 0.0 s, lines nearly back to back: very short gaps, so it never drags.
const clock = timeline(VOICE, { lead: 0.0, gap: 0.14, pauses: { 12: 0.1 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.1;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.3);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.2) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.06 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };
const T = {
  vanish: C(0, 1) + 0.25, feet: C(1, 2),
  baskets: C(2, 1) - 0.05, door: C(3, 1),
  back: C(4, 1) - 0.05, eggs: C(5, 1) - 0.1,
  porters: C(6, 1) - 0.05, queue: C(7, 1) - 0.05,
  belt: starts[8] + 0.1, perfect: C(8, 2) - 0.05,
  bread: C(9, 1) - 0.05, cat: C(9, 2) - 0.05,
  box: C(10, 1) - 0.05, wheels: C(11, 1) + 0.3, handle: C(11, 2) - 0.02,
  congrats: starts[12], invented: C(12, 1) - 0.05,
  first: C(13, 1) - 0.05, nobody: C(13, 2) - 0.05,
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#f6f2ea',
  backdrop: ['#1a1612', '#2a221a'],
  envIntensity: 0.6,
  hemi: ['#fffaf0', '#6a6458', 0.6],
  key: { color: '#fff6ea', intensity: 2.4, position: [2, 5, 3] },
  shadow: 3,
  lens: { focus: 2.5, aperture: 0.0008, maxblur: 0.003 },
  bloom: [0.08, 0.4, 1.2],
  ao: { radius: 0.12, thickness: 1, blend: 0.85 },
  film: { grain: 0.03, vignette: 0.24, aberration: 0.001, warmth: 0.04, saturation: 1.05, contrast: 1.03 },
  softShadows: true,
});
scene.add(light.target);
const SUN = V(1.4, 3.6, 2.2);
const world = document.getElementById('world');

/* ---------------------------------------------------------------- the world --- */

scene.add(buildShop());
const doors = buildDoors(); scene.add(doors);
const till = buildTill(); scene.add(till);
const belt = buildBelt(); scene.add(belt);
const sign = buildSign('PORTERS'); sign.position.set(1.0, 0, 0.0); sign.rotation.y = -0.6; scene.add(sign);
const trolley = buildTrolley(true); scene.add(trolley);
const sparkle = buildSparkle(); scene.add(sparkle);
const armful = buildArmful(); scene.add(armful);
const baskets = [buildBasket(), buildBasket()]; baskets.forEach((b) => scene.add(b));
const backBasket = buildBasket(false); scene.add(backBasket);
const eggs = buildEggs(); scene.add(eggs);
const splats = Array.from({ length: 3 }, () => { const s = buildSplat(); scene.add(s); return s; });
const crates = Array.from({ length: 3 }, () => { const c = buildCrate(); scene.add(c); return c; });
const catfood = buildItem('catfood'); scene.add(catfood);
const bread = buildItem('bread'); scene.add(bread);
const heap = ['milk', 'catfood', 'bread', 'cereal', 'juice', 'potatoes', 'milk', 'catfood'].map((k) => { const it = buildItem(k); it.scale.setScalar(0.8); scene.add(it); return it; });
const box = buildBox(); scene.add(box);
const extraTrolleys = Array.from({ length: 4 }, () => { const t = buildTrolley(true); scene.add(t); return t; });
const oldTrolley = buildOldTrolley(); scene.add(oldTrolley);

// The shopper: an orange hoodie, dark hair. Porters in red caps. The queue and the shop's other shoppers.
const hero = hairdo(person({ shirt: '#f08a1c', tie: '#f08a1c', hair: '#3a2a1a', skin: '#e8b48f', trousers: '#2a3a5a' }), '#3a2a1a');
const porters = [0, 1, 2].map((k) => cap(person({ shirt: '#c8262a', tie: '#f4f4f4', hair: ['#2b1d14', '#8a4b2a', '#1b1b1b'][k], skin: ['#f6d3b3', '#9b6845', '#e8b48f'][k], trousers: '#2a2a2e' }), '#c8262a'));
const SHIRTS = ['#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#f4a261', '#6c757d'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc'];
const crowd = SHIRTS.map((c, k) => { const d = person({ shirt: c, tie: c, hair: HAIR[k % 6], skin: SKIN[k % 6], trousers: ['#2a3a5a', '#3a3a3a', '#5a4a3a'][k % 3] }); if (k % 2) hairdo(d, HAIR[k % 6], k % 4 === 1); return d; });
const oldies = [['#5a4a3a', '#3a2a1a', false], ['#2a3a4a', '#6a2a3a', true], ['#4a4a3a', '#2a2a2a', false], ['#6a5a4a', '#3a4a6a', true]].map(([coat, hat, round]) => { const d = person({ shirt: coat, tie: '#8a1a1a', trousers: '#3a3a3a' }); if (round) hairdo(d, '#5a3a22', true); return oldHat(d, hat, round); });
const PEOPLE = [hero, ...porters, ...crowd, ...oldies];
PEOPLE.forEach((d) => scene.add(d));

/* -------------------------------------------------------------- the people --- */

function rest(d) {
  d.visible = false;
  d.position.set(0, 0, 0); d.rotation.set(0, 0, 0);
  d.body.rotation.set(0, 0, 0); d.body.position.set(0, 0.27, 0); d.head.rotation.set(0, 0, 0);
  d.dance(0, 0); d.shock(0); d.angry(0);
  d.legs.forEach((l) => l.rotation.set(0, 0, 0));
  d.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
}
function stand(d, x, z, ry = 0) { d.visible = true; d.position.set(x, 0, z); d.rotation.y = ry; return d; }
function arm(d, k, fwd, out = 0, bend = 0) {
  const { shoulder, elbow, sx } = d.arms[k];
  shoulder.rotation.set(-fwd, 0, sx * out);
  elbow.rotation.set(-bend, 0, 0);
}
const hand = (d, k) => { d.updateMatrixWorld(true); return d.arms[k].elbow.localToWorld(V(0, -0.135, 0.01)); };
const front = (d, x, y, z) => { d.updateMatrixWorld(true); return d.localToWorld(V(x, y, z)); };
function legs(d, t, rate = 1.8, amount = 0.45) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  d.body.position.y = 0.27 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.012;
}
function walk(d, t, rate = 1.8, amount = 0.45) {
  legs(d, t, rate, amount);
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
}
function cheer(d, t, k = 0) { const b = Math.abs(Math.sin(t * 9 + k)); d.body.position.y = 0.27 + b * 0.03; arm(d, 0, 2.6, 0.3, 0.2 * b); arm(d, 1, 2.6, 0.3, 0.2 * b); }
/** Pushing something in front: both arms forward, hands at the handle. */
function pushing(d) { arm(d, 0, 1.25, -0.15, 0.25); arm(d, 1, 1.25, -0.15, 0.25); }

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], t = 0, shake = 0) {
  camera.position.set(px + Math.sin(t * 0.9) * 0.01 + Math.sin(t * 37) * shake, py + Math.sin(t * 1.1 + 1) * 0.008 + Math.sin(t * 43 + 1) * shake, pz + Math.cos(t * 0.7) * 0.01);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
// Half eased, half steady: the camera never quite comes to rest at either end of a move.
const track = (t, a, b, from, to) => { const p = clamp(prog(t, a, b)); return mix(from, to, 0.5 * smooth(p) + 0.5 * p); };
/** A medium shot of a point: the camera in front of it and a little to the right, looking at it. */
const onto = (p, dist = 1.6, side = 0.35, up = 0.45, ly = 0.34) => [p.x + side, up + 0.2, p.z + dist, p.x, ly, p.z, 40];
/** The wide view of the shop, the reference's "whole thing in frame": three points on one slow arc. */
const WIDE = [[1.55, 1.4, 2.5, -0.15, 0.32, -0.9, 40], [1.2, 1.35, 2.7, -0.15, 0.32, -0.9, 40], [0.8, 1.4, 2.85, -0.1, 0.32, -0.9, 40]];
function frameLight(center, half = 2.5) {
  if (camera.near !== 0.05) { camera.near = 0.05; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 30 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

// Nothing in the pauses but the music (Roshan, 1 Nov 2026): a punch where each problem starts, a pop and a ding where
// each fix lands, and the few sounds of the action itself (the eggs, the door). No whooshes, no beds, no drones.
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.07, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  say(T.vanish, 'pop', 0.13, { pitch: 1.2 }); say(T.vanish + 0.03, 'chime', 0.04, { pitch: 2093 });
  problem(starts[1] + 0.02); say(T.feet + 0.35, 'thud', 0.08, { pitch: 0.9 });
  fix(T.baskets + 0.1);
  problem(starts[3]); say(T.door + 0.45, 'thud', 0.09, { pitch: 0.8 }); say(T.door + 0.95, 'thud', 0.09, { pitch: 0.8 });
  fix(T.back + 0.1);
  problem(starts[5]); for (let k = 0; k < 3; k++) say(T.eggs + 0.55 + k * 0.1, 'clack', 0.08, { pitch: 2.2 - k * 0.2 });
  fix(T.porters + 0.1);
  problem(starts[7]);
  say(T.belt, 'pop', 0.08, { pitch: 0.8 }); fix(T.perfect + 0.05);
  problem(starts[9]); say(T.cat + 0.15, 'boing', 0.05, { pitch: 0.8 });
  fix(T.box + 0.1);
  problem(starts[11]); say(T.wheels + 0.05, 'click', 0.08, { pitch: 1.1 }); say(T.wheels + 0.2, 'click', 0.08, { pitch: 1.0 });
  fix(T.handle + 0.15);
  say(T.congrats + 0.05, 'pop', 0.12, { pitch: 0.8 }); say(T.congrats + 0.1, 'kaching', 0.06);
  problem(T.nobody + 0.1);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a';
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '96px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:70px">What if the</span><br><span style="color:${YELLOW}">trolley</span><br>never existed? 🛒`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

/** The whole shop pushing trolleys: the hero at the front, four others up and down the aisle. */
function everyonePushing(t, heroToo = true) {
  const spots = [[0.05, -1.9, 0], [-0.1, -1.2, Math.PI], [0.9, -0.2, -Math.PI / 2], [-1.0, 0.6, Math.PI / 2]];
  extraTrolleys.forEach((tr, k) => {
    const [x, z, ry] = spots[k], d = crowd[k], s = Math.sin(t * 0.5 + k) * 0.15;
    const dir = V(Math.sin(ry), 0, Math.cos(ry));
    tr.visible = true; tr.scale.setScalar(0.8); tr.position.set(x + dir.x * s, 0, z + dir.z * s); tr.rotation.set(0, ry - Math.PI / 2, 0); tr.roll(s * 3);
    stand(d, tr.position.x - dir.x * 0.32, tr.position.z - dir.z * 0.32, ry); walk(d, t + k, 1.4, 0.25); pushing(d);
  });
  if (heroToo) {
    // Towards us, his face to the camera, his trolley in front of him.
    const th = 0.3, hz = 0.0 + Math.sin(t * 0.6) * 0.05;
    stand(hero, 0.35, hz, th); walk(hero, t, 1.4, 0.2); pushing(hero);
    trolley.visible = true; trolley.scale.setScalar(0.8); trolley.position.set(0.35 + Math.sin(th) * 0.34, 0, hz + Math.cos(th) * 0.34); trolley.rotation.set(0, th - Math.PI / 2, 0); trolley.roll(t);
  }
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.15 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 14 : shotAt(t);
  PEOPLE.forEach(rest);
  for (const o of [trolley, armful, ...baskets, backBasket, eggs, ...splats, ...crates, catfood, bread, ...heap, box, ...extraTrolleys, oldTrolley, sign, belt]) o.visible = false;
  sparkle.burst(0); doors.swing(0); belt.run(t);
  world.style.filter = '';
  let v, shake = 0, centre = V(0, 0, -0.5);

  if (shot === 0) {
    // A shopper pushes his trolley out of the aisle towards us; on "never invented" it vanishes in a puff of stars.
    const z = lerp(-1.2, 0.2, clamp(t / 3.2));
    stand(hero, 0, z, 0); walk(hero, t, 1.6, 0.35);
    const gone = t > T.vanish;
    if (!gone) { pushing(hero); trolley.visible = true; trolley.scale.setScalar(0.8); trolley.position.set(0, 0, z + 0.36); trolley.rotation.set(0, -Math.PI / 2, 0); trolley.roll(z * 3); }
    else { hero.shock(1); hero.legs.forEach((l) => l.rotation.set(0, 0, 0)); }
    sparkle.position.set(0, 0.3, z + 0.36); sparkle.burst(clamp(prog(t, T.vanish, T.vanish + 0.6)));
    v = coverStill ? [0.6, 0.85, 1.95, 0, 0.36, -0.45, 40] : track(t, 0, CUT[1], [0.7, 0.85, z + 2.05, 0, 0.3, z + 0.18, 40], [0.35, 0.83, z + 1.95, 0, 0.3, z + 0.18, 40]);
    centre = V(0, 0, z);
  } else if (shot === 1) {
    // Everything in his arms, piled over his face, wobbling; he walks into the end of the shelves.
    const z = lerp(-2.0, -0.85, clamp(prog(t, CUT[1], T.feet + 0.35)));
    const bump = t > T.feet + 0.35 ? Math.exp(-(t - T.feet - 0.35) * 6) : 0;
    stand(hero, 0.05, z - 0.08 * bump, Math.PI * 0.02);
    if (bump === 0) walk(hero, t, 1.6, 0.35); else hero.body.rotation.x = -0.25 * bump;
    arm(hero, 0, 1.3, -0.25, 0.9); arm(hero, 1, 1.3, -0.25, 0.9);
    armful.visible = true; armful.scale.setScalar(0.8); armful.position.copy(front(hero, 0, 0.36, 0.17)); armful.rotation.y = hero.rotation.y; armful.wobble(t, 1 + bump * 3);
    v = track(t, CUT[1], CUT[2], [0.3, 0.95, 0.15, 0.05, 0.45, -1.55, 40], [0.25, 0.92, 0.55, 0.05, 0.45, -1.0, 40]);
    centre = V(0, 0, -1.2);
  } else if (shot === 2) {
    // Two baskets, one in each hand, full.
    stand(hero, 0.0, -0.6, 0.2); walk(hero, t, 1.4, 0.25);
    const on = pop(t, T.baskets);
    arm(hero, 0, 0.1, 0.25, 0); arm(hero, 1, 0.1, 0.25, 0);
    baskets.forEach((b, k) => { b.visible = on > 0; b.scale.setScalar(on); const h = hand(hero, k); b.position.copy(h).add(V(0, -0.13, 0)); b.rotation.y = hero.rotation.y; });
    v = track(t, CUT[2], CUT[3], onto(V(0, 0, -0.6), 1.55, 0.4), onto(V(0, 0, -0.6), 1.45, 0.2));
  } else if (shot === 3) {
    // At the doors, hands full: he leans in and bumps the glass with his head; it will not budge.
    const x = DOOR_X - 0.32;
    stand(hero, x, DOOR_Z, Math.PI / 2);
    arm(hero, 0, 0.1, 0.25, 0); arm(hero, 1, 0.1, 0.25, 0);
    const b1 = Math.sin(Math.PI * clamp(prog(t, T.door + 0.25, T.door + 0.55))), b2 = Math.sin(Math.PI * clamp(prog(t, T.door + 0.75, T.door + 1.05)));
    hero.body.rotation.x = 0.35 * Math.max(b1, b2); hero.position.x = x + 0.04 * Math.max(b1, b2);
    shake = (b1 > 0.9 || b2 > 0.9) ? 0.003 : 0;
    baskets.forEach((b, k) => { b.visible = true; b.scale.setScalar(1); const h = hand(hero, k); b.position.copy(h).add(V(0, -0.13, 0)); b.rotation.y = hero.rotation.y; });
    v = track(t, CUT[3], CUT[4], [x - 0.6, 0.75, DOOR_Z + 1.5, x + 0.05, 0.4, DOOR_Z, 40], [x - 0.75, 0.73, DOOR_Z + 1.4, x + 0.05, 0.4, DOOR_Z, 40]);
    centre = V(x, 0, DOOR_Z);
  } else if (shot === 4 || shot === 5) {
    // A basket on his back; then he bends to the bottom shelf and the eggs fly out over his head.
    const x = 0.05, z = -1.3;
    stand(hero, x, z, -Math.PI / 2 + 0.35);
    const on = shot === 4 ? pop(t, T.back) : 1;
    backBasket.visible = on > 0; backBasket.scale.setScalar(0.85 * on);
    if (shot === 4) hero.head.rotation.y = 0.25 * Math.sin(t * 2);
    const bend = shot === 5 ? smooth(clamp(prog(t, starts[5] + 0.3, T.eggs + 0.2))) : 0;
    hero.body.rotation.x = 1.0 * bend; hero.head.rotation.x = -0.3 * bend;
    if (bend > 0) { arm(hero, 0, 1.2 * bend, 0.1, 0); arm(hero, 1, 1.2 * bend, 0.1, 0); }
    hero.updateMatrixWorld(true);
    backBasket.position.copy(hero.body.localToWorld(V(0, 0.08, -0.15))); backBasket.quaternion.copy(hero.body.getWorldQuaternion(new THREE.Quaternion()));
    if (shot === 5) {
      // The eggs tip out over his head in an arc and splat on the floor in front of him.
      const fly = clamp(prog(t, T.eggs, T.eggs + 0.55));
      const from = backBasket.position.clone().add(V(0, 0.08, 0)), to = front(hero, 0, 0, 0.42);
      eggs.visible = fly < 1; eggs.position.copy(from.clone().lerp(to, fly)).add(V(0, Math.sin(Math.PI * fly) * 0.25, 0)); eggs.rotation.set(fly * 3, 0, fly * 2);
      splats.forEach((s, k) => { const p = pop(t, T.eggs + 0.55 + k * 0.1, 0.12); s.visible = p > 0; s.scale.setScalar(p); s.position.copy(to).add(V((k - 1) * 0.09, 0, (k % 2) * 0.07)); });
      if (t > T.eggs + 0.8) hero.shock(1);
    } else { eggs.visible = true; eggs.scale.setScalar(on * 0.9); eggs.position.copy(backBasket.position).add(V(0, 0.01, 0)); eggs.quaternion.copy(backBasket.quaternion); }
    v = track(t, CUT[4], CUT[6], [x + 0.3, 0.8, z + 1.75, x, 0.3, z, 40], [x + 0.12, 0.78, z + 1.9, x, 0.3, z + 0.05, 40]);
    centre = V(x, 0, z);
  } else if (shot === 6 || shot === 7) {
    // Porters, carrying crates for the shoppers; then only three of them, and the queue out of the door.
    sign.visible = true;
    porters.forEach((d, k) => {
      const z = -2.1 + k * 0.55 + (t - CUT[6]) * 0.22;
      stand(d, [-0.12, 0.12, -0.05][k], z, 0); walk(d, t + k, 1.6, 0.3);
      arm(d, 0, 1.3, -0.2, 0.6); arm(d, 1, 1.3, -0.2, 0.6);
      const c = crates[k]; c.visible = pop(t, T.porters + k * 0.12) > 0 || shot === 7; c.scale.setScalar(shot === 7 ? 1 : pop(t, T.porters + k * 0.12));
      c.position.copy(front(d, 0, 0.33, 0.16)); c.rotation.y = d.rotation.y;
    });
    if (shot === 7) {
      // The queue: from the PORTERS sign, along the front of the shop and out through the open doors.
      doors.swing(1.2, 1.2);
      const n = crowd.length, grow = clamp(prog(t, starts[7], T.queue + 0.6));
      crowd.forEach((d, k) => {
        if (k >= Math.ceil(n * grow)) return;
        const u = k / (n - 1), x = lerp(1.0, DOOR_X + 0.9, u), z = lerp(0.3, DOOR_Z, Math.min(1, u * 1.4));
        stand(d, x, z, -Math.PI / 2); d.body.position.y = 0.27 + Math.max(0, Math.sin(t * 6 + k)) * 0.008; d.angry(k % 3 === 0 ? 1 : 0);
        if (k % 4 === 1) { arm(d, 0, 0.9, -0.5, 1.6); arm(d, 1, 0.9, -0.5, 1.6); }
      });
    }
    v = shot === 6 ? track(t, CUT[6], CUT[7], WIDE[0], WIDE[1]) : track(t, CUT[7], CUT[8], [0.9, 1.25, 2.85, 1.75, 0.35, 0.1, 40], [0.7, 1.25, 2.95, 1.75, 0.35, 0.1, 40]);
    centre = V(0.5, 0, -0.5);
  } else if (shot === 8 || shot === 9) {
    // A conveyor belt down the aisle to the till; "Perfect!"; then it all comes out mixed: bread in, cat food out.
    const up = shot === 8 ? pop(t, T.belt, 0.35) : 1;
    belt.visible = up > 0; belt.scale.set(1, up, 1);
    if (shot === 8) {
      stand(hero, 0.35, -0.3, -0.6); if (t > T.perfect) cheer(hero, t);
      v = track(t, CUT[8], CUT[9], WIDE[1], WIDE[2]);
    } else {
      // At the end of the belt, a heap of everyone's shopping; he put in bread, he gets cat food.
      heap.forEach((h, k) => { h.visible = true; h.position.set(-0.08 + (k % 3) * 0.08, 0.21 + Math.floor(k / 3) * 0.06, 0.12 + (k % 2) * 0.05); h.rotation.set(k * 0.4, k, k * 0.3); });
      stand(hero, 0.3, 0.25, -0.45);
      if (t < T.cat) {
        arm(hero, 0, 1.4, 0.1, 0.4);
        bread.visible = true; bread.position.copy(hand(hero, 0)).add(V(0, 0.01, 0)); bread.rotation.y = hero.rotation.y;
        hero.head.rotation.y = 0.3 * Math.sin(t * 4);
      } else {
        hero.shock(t > T.cat + 0.3 ? 1 : 0); hero.head.rotation.x = 0.15;
        arm(hero, 0, 1.55, 0.1, 0.2);
        catfood.visible = true; catfood.scale.setScalar(1.6); catfood.position.copy(hand(hero, 0)).add(V(0, 0.01, 0)); catfood.rotation.set(0, hero.rotation.y + 0.6, 0);
      }
      v = track(t, CUT[9], CUT[10], [0.75, 0.9, 2.25, 0.12, 0.34, 0.12, 40], [0.55, 0.88, 2.15, 0.12, 0.34, 0.12, 40]);
    }
    centre = V(0, 0, -0.6);
  } else if (shot === 10 || shot === 11) {
    // His own box, carried; then on the floor: too heavy to drag; wheels pop on, then a handle; he pushes it off.
    const z = shot === 10 ? -0.6 : -0.45;
    if (shot === 10) {
      stand(hero, 0.0, z, 0.15); walk(hero, t, 1.3, 0.2);
      const on = pop(t, T.box);
      arm(hero, 0, 1.2, -0.2, 0.7); arm(hero, 1, 1.2, -0.2, 0.7);
      box.visible = on > 0; box.scale.setScalar(on * 0.7); box.wheels(0); box.handle(0);
      const hm = hand(hero, 0).add(hand(hero, 1)).multiplyScalar(0.5);
      box.position.copy(hm).add(V(0, -0.15, 0)); box.rotation.set(0, hero.rotation.y + Math.PI / 2, 0);
      v = track(t, CUT[10], CUT[11], onto(V(0, 0, z), 1.55, 0.4), onto(V(0, 0, z), 1.45, 0.25));
    } else {
      const wheel = clamp(prog(t, T.wheels, T.wheels + 0.45)), grip = pop(t, T.handle);
      const push = clamp(prog(t, T.handle + 0.35, CUT[12] + 0.3));
      const bx = 0.12 + 0.45 * push;
      box.visible = true; box.scale.setScalar(0.9); box.wheels(wheel); box.handle(grip); box.roll(bx);
      box.position.set(bx, 0, z); box.rotation.set(0, 0, 0);
      if (t < T.wheels) {
        // Pushing with all his weight: leaning in, hands low on the box, feet slipping; it hardly moves.
        stand(hero, bx - 0.3, z, Math.PI / 2); arm(hero, 0, 1.0, 0.1, 0.1); arm(hero, 1, 1.0, 0.1, 0.1);
        hero.body.rotation.x = 0.4; hero.head.rotation.x = -0.3; legs(hero, t, 2.6, 0.25); hero.angry(1);
        box.position.x = bx + 0.008 * Math.sin(t * 20);
      } else {
        stand(hero, bx - 0.36, z, Math.PI / 2); if (push > 0) walk(hero, t, 1.4, 0.25); pushing(hero);
      }
      const mid = bx - 0.15, drift = clamp(prog(t, CUT[11], CUT[12]));
      v = [mid + 0.45 - 0.25 * drift, 0.86 - 0.03 * drift, z + 1.9 - 0.1 * drift, mid, 0.32, z, 40];
    }
    centre = V(0, 0, z);
  } else if (shot === 12) {
    // The box becomes a trolley in a burst of stars; then the whole shop is pushing trolleys.
    const morph = clamp(prog(t, T.congrats, T.congrats + 0.4));
    const x = 0.3;
    stand(hero, x - 0.36, -0.45, morph > 0.5 ? Math.PI / 2 - 0.9 : Math.PI / 2);
    if (morph < 0.5) { box.visible = true; box.scale.setScalar(0.9 * (1 - morph * 2)); box.wheels(1); box.handle(1); box.position.set(x, 0, -0.45); pushing(hero); }
    trolley.visible = morph > 0.5; trolley.scale.setScalar(0.8 * pop(t, T.congrats + 0.2, 0.25)); trolley.position.set(x + 0.05, 0, -0.45); trolley.rotation.set(0, 0, 0);
    sparkle.position.set(x, 0.25, -0.45); sparkle.burst(clamp(prog(t, T.congrats + 0.1, T.congrats + 0.8)));
    if (t < T.invented) { if (morph > 0.5) cheer(hero, t); v = track(t, CUT[12], T.invented, onto(V(x - 0.15, 0, -0.45), 1.85, 0.4), onto(V(x - 0.15, 0, -0.45), 1.75, 0.3)); }
    else { trolley.visible = false; everyonePushing(t); v = track(t, T.invented, CUT[13], WIDE[2], WIDE[0]); }
  } else if (shot === 13) {
    // The true twist, in old sepia: the first trolley in the middle of the shop, and shoppers walking right past it.
    world.style.filter = 'sepia(0.85) contrast(1.06) brightness(0.96)';
    oldTrolley.visible = true; oldTrolley.position.set(0.0, 0, -0.5); oldTrolley.rotation.y = 0.4;
    oldies.forEach((d, k) => {
      const z = -2.3 + k * 0.35 + (t - CUT[13]) * 0.18, x = [-0.24, 0.26, -0.22, 0.28][k];
      stand(d, x, z, 0); walk(d, t + k, 1.5, 0.3);
      if (t > T.nobody && k === 1) { d.rotation.y = 0.8; arm(d, 0, 0.9, -0.5, 1.6); arm(d, 1, 0.9, -0.5, 1.6); d.head.rotation.y = 0.5 * Math.sin(t * 7); d.legs.forEach((l) => l.rotation.set(0, 0, 0)); d.position.set(-0.24, 0, -0.18); }
    });
    v = track(t, CUT[13], END, [0.65, 1.05, 1.8, -0.04, 0.32, -0.65, 40], [0.3, 1.03, 1.72, -0.1, 0.32, -0.6, 40]);
  } else {
    // The end: the shop full of trolleys, our shopper waving; the question.
    everyonePushing(t, false);
    stand(hero, 0.2, 0.05, 0.3); arm(hero, 1, 2.6, 0.3, 0.3 + 0.3 * Math.sin(t * 8));
    trolley.visible = true; trolley.scale.setScalar(0.8); trolley.position.set(-0.15, 0, 0.0); trolley.rotation.set(0, -0.3, 0);
    v = track(t, END, DURATION, [1.2, 1.7, 2.7, 0.0, -0.05, -0.6, 40], [0.85, 1.7, 2.8, 0.0, -0.05, -0.6, 40]);
  }
  frameLight(centre);
  aim(v, t, shake);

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
  music: { mood: 'upbeat', seed: 2026, level: 0.28, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[12], kind: 'device' }, { start: CUT[12], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
