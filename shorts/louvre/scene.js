/*
 * The Louvre heist: told the Wobbly Bridge's way, in a toy Paris, in Big Ben's recipe (action from the first
 * frame, captions only, the big sounds in the pauses). One shot a line:
 *
 *   0  hook: a glass case smashes, jewels lifted; the lift rising     7  the famous diamond, left in its case
 *      to the balcony; the truck                                      8  fire in the basket... it fizzles out
 *   1  the pyramid in the morning; the truck parks; the long front    9  the camera pointing away; the password
 *   2  two men in hi-vis ride the lift up                            10  the advert poster
 *   3  tourists walk past under them                                 11  police on the quay; the airport
 *   4  the window cut; two cases smashed; jewels taken               12  the empty cases
 *   5  the clock: eight minutes; out through the window              13  the Louvre at golden hour; the question
 *   6  scooters; the crown dropped on the road
 *
 * Facts are in script.js; the places are world.js; the two men are the Wobbly Bridge's dad in hi-vis.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eOut, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { AIRPORT, BALCONY, BASKET_STOP, CCTV, GALLERY, OFFICE, PYRAMID, TRUCK_AT, buildAdvert, buildAirport, buildCrown, buildFizzle, buildGallery, buildOffice, buildParis, buildPoliceCar, buildScooter, buildTruck, glowMap } from './world.js';
import { buildDad } from './crowd.js';
import { buildWalkers } from './street.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.45, gap: 0.26, pauses: { 0: 0.4, 3: 0.5, 4: 0.3, 5: 0.4, 6: 0.4, 7: 0.6, 8: 1.2, 9: 0.7, 11: 0.4, 12: 0.5 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.7) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.12 : 0)).slice(0, QUESTION.line);
// The hook: a case smashes at once; on "in broad daylight" the lift outside.
const HOOK_HIT = 0.1, HOOK_OUT = C(0, 1) - 0.08;
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  truck: C(1, 2) - 0.1, wide: C(1, 3) - 0.08, raise: C(2, 1) - 0.2, ride: C(2, 1) + 1.0,
  cut: [starts[4] - 0.4, C(4, 1) - 0.25], inside: C(4, 1) - 0.12, smashA: C(4, 1) + 0.3, smashB: C(4, 1) + 0.7, grab: C(4, 2), out: C(5, 2) - 0.1,
  scoot: CUT[6], drop: C(6, 1) + 0.35, close: C(6, 2) - 0.1, glint: E(7) + 0.06, fire: C(8, 0) + 0.3, fizzle: E(8) + 0.06,
  swing: C(9, 1), office: C(9, 2) - 0.1, type: C(9, 3), login: C(9, 4) - 0.05, ad: CUT[10], police: CUT[11], airport: C(11, 2) - 0.1,
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#fff6ea',
  backdrop: ['#4f8fdf', '#8dbcef', '#e6eef2'],
  envIntensity: 0.55,
  hemi: ['#e4eeff', '#9a907a', 0.5],
  key: { color: '#fff0da', intensity: 2.3, position: [-18, 40, 36] },
  shadow: 34,
  lens: { focus: 12, aperture: 0.00012, maxblur: 0.003 },
  bloom: [0.1, 0.4, 1.0],
});
scene.fog = new THREE.Fog('#d6e4f0', 120, 520);
scene.add(light.target);
const SUN = light.position.clone();
// The courtyard is filmed from its north side, so there the sun is put behind the camera.
const SUN_N = new THREE.Vector3(SUN.x, SUN.y, -SUN.z);
const SUN_COLOUR = light.color.clone(), GOLDEN = new THREE.Color('#ffc58a');
camera.far = 1500;

const paris = buildParis();
const gallery = buildGallery();
const office = buildOffice();
const airport = buildAirport();
const truck = buildTruck();
truck.position.copy(TRUCK_AT);
scene.add(paris, gallery, office, airport, truck);
truck.aimAt(BASKET_STOP);
const advert = buildAdvert();
advert.position.set(9.0, 0.24, 1.4);
advert.rotation.y = -0.25;
const fizzle = buildFizzle();
const police = [buildPoliceCar(), buildPoliceCar()];
police[0].position.set(0.6, 0.1, 4.6); police[0].rotation.y = 0.15;
police[1].position.set(-6.4, 0.1, 6.6); police[1].rotation.y = Math.PI - 0.2;
const scooters = [buildScooter('#2b2d33'), buildScooter('#3a3d44')];
const dropped = buildCrown(0.42);
scene.add(advert, fizzle, ...police, ...scooters, dropped);

// Tourists on the quay's pavement and in the courtyard; nobody looks up.
const quay = buildWalkers(70, [0.55, 1.05, 1.6, 2.15], 1911);
const yard = buildWalkers(120, [-13.6, -14.6, -15.6, -41.5, -43, -44.5, -50, -54, -57.5, -59.5], 1989);
scene.add(quay.group, yard.group);

/** One of the two men: the Wobbly Bridge's dad in a hi-vis vest with silver bands and a white hard hat. */
function workman(vest = '#d8f02a') {
  const d = buildDad();
  d.dress(vest, '#ff8a1a');
  const silver = new THREE.MeshStandardMaterial({ color: '#d8dade', metalness: 0.7, roughness: 0.25 });
  for (const y of [0.07, 0.17]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.113, 0.009, 6, 28).rotateX(Math.PI / 2), silver); band.position.y = y; d.body.add(band); }
  const hat = new THREE.MeshStandardMaterial({ color: '#f6f6f2', roughness: 0.35 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.086, 22, 12, 0, TAU, 0, Math.PI / 2), hat); dome.position.y = 0.02; dome.castShadow = true;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24), hat); brim.position.set(0, 0.022, 0.012); brim.castShadow = true;
  d.head.add(dome, brim);
  // An angle grinder in the right hand, hidden until needed.
  const tool = new THREE.Group();
  const orange = new THREE.MeshStandardMaterial({ color: '#f08a24', roughness: 0.45 });
  tool.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.035, 0.12), orange));
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.006, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a8f96', metalness: 0.8, roughness: 0.3 }));
  disc.position.set(0, -0.02, 0.07); disc.rotation.y = Math.PI / 2; tool.add(disc);
  tool.position.set(0, -0.13, 0.04);
  d.arms[1].elbow.add(tool);
  tool.visible = false;
  /** Waves with the right arm. */
  const wave = (t, k = 1) => { const { shoulder, elbow } = d.arms[1]; shoulder.rotation.z = 2.5 * k; shoulder.rotation.x = -0.2 * k; elbow.rotation.z = (0.3 + Math.sin(t * 12) * 0.45) * k; };
  /** Swings the right arm down at `at` (the smash). */
  const swing = (t, at) => { const { shoulder, elbow } = d.arms[1]; const up = smooth(prog(t, at - 0.5, at - 0.12)), down = eOut(clamp(prog(t, at - 0.12, at))); shoulder.rotation.x = -2.4 * up + 1.7 * down; elbow.rotation.x = -0.6 * up + 0.3 * down; };
  /** Walks on the spot. */
  const walk = (t, k = 1) => { d.dance(t, 0); d.arms.forEach(({ shoulder }, i) => { shoulder.rotation.x = Math.sin(t * 9 + i * Math.PI) * 0.6 * k; }); d.body.position.y = 0.27 + Math.abs(Math.sin(t * 9)) * 0.015 * k; };
  return Object.assign(d, { tool, wave, swing, walk });
}
const men = [workman('#d8f02a'), workman('#ffb21f')];
const inside = [workman('#d8f02a'), workman('#ffb21f')];
scene.add(...inside);
men.forEach((m) => truck.basket.add(m));
const riders = [workman('#d8f02a'), workman('#ffb21f')];
riders.forEach((r, k) => scooters[k].add(r));
riders.forEach((r) => { r.position.set(-0.06, 0.06, 0); r.rotation.y = Math.PI / 2; r.scale.setScalar(0.95); });
// Seated: legs forward, arms to the handlebars.
riders.forEach((r) => { r.children.filter((c) => c !== r.body).forEach((hip) => { hip.rotation.x = -1.3; }); r.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.x = -1.1; elbow.rotation.x = -0.4; }); });

// Sparks from the cutter.
const sparkMap = glowMap();
const sparks = Array.from({ length: 44 }, (_, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkMap, color: '#ffe08a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.userData = { a: (k * 2.39) % TAU, ph: (k * 0.618) % 1, sp: 0.6 + (k % 5) * 0.15 }; scene.add(s); return s; });
function spray(t, at, until, from, dir) {
  sparks.forEach((s) => {
    const { a, ph, sp } = s.userData, life = (t * 3 + ph) % 1;
    s.visible = t > at && t < until;
    if (!s.visible) return;
    const out = V(Math.cos(a) * 0.6, 0.35 + Math.sin(a) * 0.45, 0).add(dir).multiplyScalar(life * 0.7 * sp);
    s.position.copy(from).add(out).add(V(0, -life * life * 0.4, 0));
    s.scale.setScalar(0.07 * (1 - life) + 0.02);
    s.material.opacity = 1 - life;
  });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', RED = '#ff6f61', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [RED, YELLOW, YELLOW, YELLOW, YELLOW, RED, YELLOW, RED, RED, RED, YELLOW, YELLOW, RED, ORANGE], top: 1210, skip: [QUESTION.line] });

const headline = el({ left: '100px', right: '100px', top: '270px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '100px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `They robbed the <span style="color:${RED}">Louvre</span><br><span style="font-size:76px">with a <span style="color:${YELLOW}">furniture lift</span> 🪜</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);

const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], t = 0) {
  camera.position.set(px + Math.sin(t * 0.6) * 0.02, py + Math.sin(t * 0.8 + 1) * 0.015, pz);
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
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const G = (x, y, z) => [GALLERY.x + x, y, GALLERY.z + z];
const g7 = (a, b, fov) => [...a, ...b, fov];

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const smash = (t, gain = 0.45) => { say(t, 'thud', gain * 0.6, { pitch: 0.8 }); for (let k = 0; k < 6; k++) say(t + k * 0.035, 'glass', gain * (1 - k * 0.12), { pitch: 0.8 + k * 0.15 }); say(t + 0.25, 'clack', gain * 0.3, { pitch: 1.6 }); say(t + 0.33, 'clack', gain * 0.2, { pitch: 1.9 }); };
  const sparkle = (t, gain = 0.2) => { say(t, 'chime', gain, { pitch: 2093 }); say(t + 0.08, 'chime', gain * 0.7, { pitch: 3136 }); };
  // The hook: the case smashes; the jewels sparkle away; outside, the lift whirs.
  say(0.0, 'whoosh', 0.2, { dur: 0.12 });
  smash(HOOK_HIT, 0.5);
  sparkle(HOOK_HIT + 0.5, 0.12);
  say(HOOK_OUT + 0.05, 'whine', 0.1, { dur: CUT[1] - HOOK_OUT - 0.1, pitch: 0.5 });
  // The courtyard in the morning; the truck pulls up.
  say(CUT[1], 'crowd', 0.08, { dur: T.truck - CUT[1] });
  say(T.truck, 'engine', 0.16, { dur: 1.6, pitch: 1 }); say(T.truck + 1.3, 'squeal', 0.06, { dur: 0.3 });
  // The lift goes up.
  say(T.raise, 'whine', 0.12, { dur: 1.5, pitch: 0.45 }); say(T.ride, 'whine', 0.12, { dur: E(2) - T.ride, pitch: 0.55 });
  say(T.raise + 0.2, 'creak', 0.1, { dur: 0.6 });
  // Footsteps past them.
  say(CUT[3], 'crowd', 0.08, { dur: E(3) - CUT[3] });
  // The cutter, in the pause; the cases; the jewels.
  say(T.cut[0], 'buzz', 0.3, { dur: T.cut[1] - T.cut[0], pitch: 4 });
  smash(T.smashA, 0.3); smash(T.smashB, 0.3);
  sparkle(T.grab + 0.3, 0.12);
  say(E(4) + 0.06, 'whoosh', 0.2, { dur: 0.3 });
  // The clock spinning; out of the window.
  for (let k = 0; k < 16; k++) say(CUT[5] + 0.3 + k * 0.12, 'tick', 0.08);
  say(T.out, 'whoosh', 0.14, { dur: 0.4 });
  // Scooters away; the crown hits the road.
  say(T.scoot, 'engine', 0.16, { dur: 1.6, pitch: 1.8 });
  say(T.drop + 0.3, 'clack', 0.4, { pitch: 1.4 }); say(T.drop + 0.32, 'chime', 0.14, { pitch: 2637 }); say(T.drop + 0.6, 'clack', 0.25, { pitch: 1.6 }); say(T.drop + 0.8, 'clack', 0.15, { pitch: 1.8 });
  say(E(6) + 0.08, 'boing', 0.24, { pitch: 0.8 });
  // The diamond they left: a glint, in the pause.
  sparkle(T.glint, 0.3);
  // Fire... and the fizzle.
  say(T.fire, 'rustle', 0.14, { dur: E(8) - T.fire });
  say(T.fizzle, 'deflate', 0.3, { dur: 0.6 }); say(T.fizzle + 0.15, 'trombone', 0.2, { pitch: 0.8 });
  // The camera turning away; the typing; the tick.
  say(T.swing, 'whine', 0.08, { dur: 0.5, pitch: 0.8 });
  'LOUVR'.split('').forEach((_, k) => say(T.type + 0.15 + k * 0.17, 'click', 0.14, { pitch: 0.9 + (k % 2) * 0.1 }));
  say(T.login, 'click', 0.14);
  say(E(9) + 0.06, 'kaching', 0.32);
  // The advert: a cheesy little jingle of chimes.
  [1568, 1976, 2349].forEach((p, k) => say(T.ad + 0.15 + k * 0.12, 'chime', 0.1, { pitch: p }));
  // Police; the airport.
  say(T.police, 'honk', 0.08, { dur: 0.3, pitch: 1.3 });
  say(T.airport, 'jet', 0.14, { dur: 1.2 });
  // The jewels still missing: a sad note.
  say(E(12) + 0.06, 'mallet', 0.3, { pitch: 110 });
  sparkle(END + 0.05, 0.18);
  // Anything still landing on a word is kept soft, so every word is heard.
  // A sound that starts in a pause but holds on into a line counts as landing on it: how long each one sounds.
  const LASTS = { trombone: 2.6, kaching: 0.5, chime: 0.35, mallet: 0.4, boing: 0.4, glass: 0.12, clack: 0.06, thud: 0.15, click: 0.05, tick: 0.02, pop: 0.06, honk: 0.35 };
  const speaking = LINES.map((_, i) => (i === QUESTION.line ? [ASK, ASK + VOICE[i].duration] : [starts[i], E(i)]));
  for (const e of sounds) {
    const end = e.t + (e.dur ?? LASTS[e.kind] ?? 0.3);
    if (e.gain > 0.14 && speaking.some(([a, b]) => Math.min(end, b - 0.05) - Math.max(e.t, a + 0.05) > 0)) e.gain = e.dur && e.dur > 0.5 ? 0.11 : 0.14;
  }
}

/* ---------------------------------------------------------------- render --- */

function lift(p, u) { truck.pose(p); truck.ride(u); }
/** The two men in the basket, facing the street; `k` how much the right one waves. */
function inBasket(t, k = 0) {
  men.forEach((m, i) => { m.visible = true; m.position.set(i ? 0.11 : -0.1, 0.02, i ? -0.06 : 0.07); m.rotation.y = -truck.basket.rotation.y + (i ? -0.3 : 0.25); m.dance(t, 0); m.shock(0); m.tool.visible = false; });
  if (k > 0) men[1].wave(t, k);
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.01 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 13 : shotAt(t);
  paris.flow(t);
  gallery.reset(); gallery.dim(1); gallery.time(30);
  // The diamond's case and its spotlight only in its own shot: elsewhere it sits just out of frame and glares.
  gallery.regent.visible = shot === 7;
  paris.pane.visible = true; paris.bars.visible = true; paris.cam.look(Math.PI * 0.85);
  truck.position.copy(TRUCK_AT); truck.visible = true;
  lift(1, 1);
  men.forEach((m) => { m.visible = false; if (m.parent !== truck.basket) truck.basket.add(m); });
  inside.forEach((m) => { m.visible = false; m.tool.visible = false; m.dance(t, 0); m.shock(0); });
  scooters.forEach((s) => { s.visible = false; });
  dropped.visible = false;
  fizzle.visible = false;
  police.forEach((p) => { p.visible = false; });
  sparks.forEach((s) => { s.visible = false; });
  quay.group.visible = yard.group.visible = false;
  light.color.copy(SUN_COLOUR);
  let view;

  if (shot === 0 && t < HOOK_OUT && !coverStill) {
    // The hook, from the first frame: a man brings his arm down and the case bursts; the jewels lift away.
    const m = inside[0];
    m.visible = true; m.position.set(GALLERY.x - 0.52, 0, 1.8); m.rotation.y = Math.PI / 2;
    m.tool.visible = true;
    m.swing(t + 0.4, HOOK_HIT + 0.4);
    gallery.smash(1, clamp(prog(t, HOOK_HIT, HOOK_HIT + 0.9)));
    gallery.take(1, smooth(prog(t, HOOK_HIT + 0.45, HOOK_OUT)));
    inside[1].visible = true; inside[1].position.set(GALLERY.x - 0.5, 0, 3.3); inside[1].rotation.y = 2.2; inside[1].walk(t, 0.4);
    view = push(t, 0, HOOK_OUT, [...G(0.55, 1.0, 0.0), ...G(-0.3, 0.6, 1.9), 44], [...G(0.45, 0.95, 0.3), ...G(-0.3, 0.6, 1.9), 44]);
    frameLight(V(GALLERY.x, 1, 2), 4, 0.05);
  } else if (shot === 0) {
    // In broad daylight: the basket rising to the balcony, the men waving; then out to the truck.
    const u = coverStill ? 0.97 : lerp(0.62, 1, smooth(prog(t, HOOK_OUT, CUT[1] - 0.2)));
    lift(1, u);
    inBasket(t, coverStill ? 1 : clamp(prog(t, HOOK_OUT + 0.2, HOOK_OUT + 0.5)));
    quay.group.visible = true; quay.update(t + 20, { avoid: [{ x: -2.2, z: 1.5, r: 1.2 }] });
    const B = truck.basket.getWorldPosition(new THREE.Vector3());
    view = coverStill ? [0.5, 1.6, 13.6, -2.0, 3.3, 2.4, 50]
      : t < C(0, 2) - 0.08 ? [B.x + 1.6, B.y - 0.3, B.z + 3.2, B.x - 0.05, B.y + 0.35, B.z, 44]
        : push(t, C(0, 2) - 0.08, CUT[1], [-0.2, 1.4, 11.2, -1.6, 2.4, 2.4, 50], [0.2, 1.2, 12.6, -1.6, 2.4, 2.4, 50]);
    frameLight(V(-1, 2, 2), 8, 0.1);
  } else if (shot === 1) {
    if (t < T.truck) {
      // One Sunday morning: the pyramid, people crossing the courtyard.
      yard.group.visible = true; yard.update(t);
      truck.visible = false;
      view = push(t, CUT[1], T.truck, [5.5, 2.2, -66, 0, 3.6, PYRAMID.z, 46], [4.2, 2.1, -63.5, 0, 3.6, PYRAMID.z, 46]);
      frameLight(V(0, 2, PYRAMID.z), 22, 0.3, SUN_N);
    } else {
      // A little truck pulls up beside the museum; then the long river front with it tiny beside it.
      const p = eOut(clamp(prog(t, T.truck, T.truck + 1.5)));
      truck.position.x = lerp(TRUCK_AT.x - 12, TRUCK_AT.x, p);
      lift(0, 0); men.forEach((m) => { m.visible = false; });
      quay.group.visible = true; quay.update(t);
      view = t < T.wide ? push(t, T.truck, T.wide, [2.5, 1.0, 9.0, -3.2, 1.2, 3.0, 40], [2.0, 1.0, 8.4, -2.6, 1.3, 3.0, 40])
        : push(t, T.wide, CUT[2], [10, 7, 24, -2, 5, 0, 44], [15, 10, 34, -3, 6, -2, 44]);
      frameLight(V(-2, 3, 2), t < T.wide ? 8 : 24, 0.2);
    }
  } else if (shot === 2) {
    // Two men in hi-vis climb into the basket; the ladder swings up; the basket rides to the balcony.
    const p = smooth(prog(t, T.raise, T.ride)), u = smooth(prog(t, T.ride, E(2) + 0.2));
    lift(p, u);
    inBasket(t, t > C(2, 2) ? clamp(prog(t, C(2, 2), C(2, 2) + 0.3)) : 0);
    quay.group.visible = true; quay.update(t, { avoid: [{ x: -2.2, z: 2.5, r: 1.6 }] });
    const B = truck.basket.getWorldPosition(new THREE.Vector3());
    view = t < T.raise + 0.2 ? push(t, CUT[2], T.raise + 0.2, [B.x + 1.0, B.y + 0.35, B.z + 2.0, B.x, B.y + 0.35, B.z, 40], [B.x + 0.9, B.y + 0.35, B.z + 1.8, B.x, B.y + 0.35, B.z, 40])
      : [lerp(B.x + 2.2, 2.4, u), lerp(B.y + 0.6, 3.6, u), B.z + lerp(4.2, 5.5, u), B.x - 0.1, B.y + 0.3, B.z, 44];
    frameLight(V(-1, 2, 2), 8, 0.1);
  } else if (shot === 3) {
    // Nobody stopped them: people stroll past below, the two men up at the balcony.
    inBasket(t, 0);
    quay.group.visible = true; quay.update(t);
    view = push(t, CUT[3], CUT[4], [-7.5, 0.7, 6.4, -1.0, 2.6, 1.2, 42], [-6.6, 0.75, 6.0, -1.0, 2.7, 1.2, 42]);
    frameLight(V(-3, 2, 2), 10, 0.1);
  } else if (shot === 4 && t < T.inside) {
    // They cut the window: sparks from the grinder; then the glass is gone.
    const cutDone = t > T.cut[1];
    paris.pane.visible = !cutDone; paris.bars.visible = !cutDone;
    men.forEach((m, i) => { m.visible = true; truck.basket.remove(m); scene.add(m); m.position.set(BALCONY.x + (i ? -0.55 : 0.3), BALCONY.y, i ? 0.3 : 0.4); m.rotation.y = Math.PI + (i ? -0.5 : 0.35); m.dance(t, 0); m.tool.visible = i === 0; });
    men[0].arms[1].shoulder.rotation.x = -1.3; men[0].arms[1].elbow.rotation.x = -0.3;
    spray(t, T.cut[0], T.cut[1], V(BALCONY.x + 0.08, BALCONY.y + 0.8, 0.16), V(-0.3, 0.1, 0.6));
    view = push(t, CUT[4], T.inside, [-2.4, BALCONY.y + 1.3, 2.4, 0.0, BALCONY.y + 0.85, 0.3, 42], [-2.1, BALCONY.y + 1.25, 2.1, 0.0, BALCONY.y + 0.85, 0.3, 42]);
    frameLight(V(0, BALCONY.y, 1), 4, 0.1);
  } else if (shot === 4 || (shot === 5 && t < C(5, 0) + 0.01)) {
    // Inside: two cases smashed, the jewels and the crown taken.
    inside.forEach((m, i) => { m.visible = true; m.tool.visible = true; m.position.set(GALLERY.x + (i ? 0.52 : -0.52), 0, i ? 4.6 : 1.8); m.rotation.y = i ? -Math.PI / 2 : Math.PI / 2; m.swing(t, i ? T.smashB : T.smashA); });
    gallery.smash(1, clamp(prog(t, T.smashA, T.smashA + 0.9))); gallery.smash(0, clamp(prog(t, T.smashB, T.smashB + 0.9)));
    gallery.take(1, smooth(prog(t, T.grab, T.grab + 0.7))); gallery.take(0, smooth(prog(t, T.grab + 0.3, T.grab + 1.0)));
    gallery.crown.visible = t < T.grab + 0.8;
    view = push(t, T.inside, CUT[5], [...G(0.1, 1.3, -1.4), ...G(0, 0.45, 3.4), 50], [...G(0.08, 1.25, -0.9), ...G(0, 0.45, 3.4), 50]);
    frameLight(V(GALLERY.x, 1, 3), 5, 0.05);
  } else if (shot === 5) {
    gallery.smash(1, 1); gallery.smash(0, 1); gallery.take(1, 1); gallery.take(0, 1); gallery.crown.visible = false;
    if (t < T.out) {
      // Eight minutes on the clock: 9:30 to 9:38.
      gallery.time(30 + 8 * smooth(prog(t, CUT[5] + 0.3, C(5, 1) + 0.9)));
      const c = gallery.clock.getWorldPosition(new THREE.Vector3());
      view = push(t, CUT[5], T.out, [c.x + 2.0, c.y - 0.1, c.z + 0.3, c.x, c.y - 0.05, c.z, 40], [c.x + 1.7, c.y - 0.1, c.z + 0.25, c.x, c.y - 0.05, c.z, 40]);
    } else {
      // Only four of them inside: out through the window they go.
      gallery.time(38);
      // Out through the window, over the railing and down onto the lift's basket, out of sight.
      inside.forEach((m, i) => { const p = prog(t, T.out + i * 0.25, CUT[6] - 0.5); const over = clamp(prog(p, 0.75, 1)); m.visible = p < 1; m.position.set(GALLERY.x + (i ? 0.25 : -0.25), 0.45 * Math.sin(over * Math.PI) - over * over * 1.6, lerp(5.2 + i * 0.4, 8.9, Math.min(p / 0.75, 1)) + over * 0.5); m.rotation.y = 0; m.walk(t * 1.4); });
      view = push(t, T.out, CUT[6], [...G(0.9, 1.3, 2.6), ...G(0, 1.0, 8.2), 44], [...G(0.8, 1.25, 3.0), ...G(0, 1.0, 8.2), 44]);
    }
    frameLight(V(GALLERY.x, 1, 4), 6, 0.05);
  } else if (shot === 6) {
    // Scooters speed off along the quay; the crown falls out and bounces to a stop.
    lift(1, 1);
    const run = (k) => -prog(t, T.scoot, T.scoot + 5) * 15 - k * 1.3 - 2.5;
    scooters.forEach((s, k) => { s.visible = true; s.position.set(run(k), 0.1, 4.55 + k * 0.5); s.rotation.y = Math.PI; });
    // Falls from the second scooter at T.drop, bounces, slides to the kerb.
    const d = t - T.drop;
    if (d > 0) {
      dropped.visible = true;
      const x0 = -prog(T.drop, T.scoot, T.scoot + 5) * 15 - 1.3 - 2.5;
      const slide = Math.min(d, 1.2), h = Math.max(0, Math.abs(Math.sin(d * 7)) * 0.4 * Math.exp(-d * 3.5));
      dropped.position.set(x0 - eOut(clamp(slide / 1.2)) * 1.2, 0.1 + h + (d < 0.3 ? (0.3 - d) * 1.0 : 0), 5.05 - eOut(clamp(slide / 1.2)) * 0.5);
      dropped.rotation.set(Math.sin(d * 9) * 0.3 * Math.exp(-d * 3), d * 2 * Math.exp(-d), Math.sin(d * 7) * 0.4 * Math.exp(-d * 3));
    }
    const rest = dropped.position;
    quay.group.visible = true; quay.update(t, { avoid: t > T.close ? [{ x: rest.x, z: 1.5, r: 3.5 }] : [] });
    view = t < T.close ? push(t, CUT[6], T.close, [-4.4, 1.2, 8.1, -6.4, 0.4, 4.6, 46], [-5.4, 1.15, 8.0, -8.0, 0.4, 4.6, 46])
      : push(t, T.close, CUT[7], [rest.x + 0.55, 0.32, rest.z + 0.85, rest.x, 0.18, rest.z, 38], [rest.x + 0.42, 0.28, rest.z + 0.66, rest.x, 0.18, rest.z, 38]);
    frameLight(t < T.close ? V(-6, 0, 5) : rest, t < T.close ? 6 : 2, 0.03);
  } else if (shot === 7) {
    // The famous diamond, still in its case, spot-lit; the empty cases behind.
    gallery.smash(1, 1); gallery.smash(0, 1); gallery.take(1, 1); gallery.take(0, 1); gallery.crown.visible = false;
    gallery.shine(t); gallery.dim(0.7);
    const r = gallery.regent.getWorldPosition(new THREE.Vector3());
    // Wide with the smashed cases, then in on the diamond as the line lands.
    view = t < C(7, 2) - 0.1 ? push(t, CUT[7], C(7, 2) - 0.1, [...G(0.5, 1.35, -3.4), r.x - 0.2, 0.62, r.z + 0.2, 44], [...G(0.6, 1.3, -2.8), r.x - 0.15, 0.62, r.z + 0.2, 44])
      : push(t, C(7, 2) - 0.1, CUT[8], [r.x - 1.3, 1.0, r.z + 1.2, r.x, 0.7, r.z, 40], [r.x - 1.05, 0.95, r.z + 0.95, r.x, 0.7, r.z, 40]);
    frameLight(V(r.x, 1, r.z), 4, 0.03);
  } else if (shot === 8) {
    // A fire in the empty basket, which sputters and goes out.
    lift(1, 1);
    paris.pane.visible = false; paris.bars.visible = false;
    fizzle.visible = true;
    fizzle.position.copy(truck.basket.getWorldPosition(new THREE.Vector3())).add(V(0, 0.03, 0));
    fizzle.burn(t, smooth(prog(t, T.fire, T.fire + 0.4)), clamp(prog(t, T.fizzle - 0.25, T.fizzle + 0.2)));
    const B = fizzle.position;
    view = push(t, CUT[8], CUT[9], [B.x + 1.1, B.y + 0.95, B.z + 1.9, B.x, B.y + 0.2, B.z, 40], [B.x + 0.9, B.y + 0.8, B.z + 1.6, B.x, B.y + 0.2, B.z, 40]);
    frameLight(B, 4, 0.05);
  } else if (shot === 9 && t < T.office) {
    // The camera on the wall, looking the other way while the men stand on the balcony behind it.
    paris.pane.visible = false; paris.bars.visible = false;
    men.forEach((m, i) => { m.visible = true; truck.basket.remove(m); scene.add(m); m.position.set(BALCONY.x + (i ? 0.35 : -0.3), BALCONY.y, 0.45); m.rotation.y = Math.PI + (i ? 0.25 : -0.2); m.dance(t, 0); m.tool.visible = false; });
    paris.cam.look(lerp(-0.3, -0.1, smooth(prog(t, T.swing, T.swing + 0.5))));
    view = push(t, CUT[9], T.office, [CCTV.x + 2.6, CCTV.y + 0.55, 1.5, 1.1, BALCONY.y + 0.9, 0.3, 46], [CCTV.x + 2.3, CCTV.y + 0.5, 1.4, 1.1, BALCONY.y + 0.9, 0.3, 46]);
    frameLight(V(1.2, BALCONY.y + 0.6, 0.5), 4, 0.05);
  } else if (shot === 9) {
    // The password: L-O-U-V-R-E, typed; the box goes green.
    const n = Math.min(6, Math.floor(prog(t, T.type + 0.1, T.login) * 6) + (t > T.type + 0.1 ? 1 : 0));
    office.type('LOUVRE', t < T.login ? Math.min(n, 5) : 6, t >= T.login, t < T.login && Math.floor(t * 3) % 2 === 0);
    const s = office.screen.getWorldPosition(new THREE.Vector3());
    view = push(t, T.office, CUT[10], [s.x + 0.08, s.y + 0.3, s.z + 2.3, s.x, s.y - 0.05, s.z, 44], [s.x + 0.06, s.y + 0.25, s.z + 2.0, s.x, s.y - 0.05, s.z, 44]);
    frameLight(V(OFFICE.x, 1, 0), 4, 0.05);
  } else if (shot === 10) {
    // The lift's makers turned it into an advert: the poster on the quay, the lift itself behind.
    lift(1, 1);
    quay.group.visible = true; quay.update(t, { avoid: [{ x: advert.position.x, z: advert.position.z + 0.6, r: 1.2 }] });
    const a = advert.position;
    view = push(t, CUT[10], CUT[11], [a.x + 0.7, 1.5, a.z + 4.8, a.x - 0.15, 1.75, a.z, 42], [a.x + 0.45, 1.6, a.z + 4.0, a.x - 0.15, 1.75, a.z, 42]);
    frameLight(V(a.x - 2, 2, 2), 8, 0.1);
  } else if (shot === 11) {
    police.forEach((p) => { p.visible = true; p.flash(t); });
    airport.flash(t);
    if (t < T.airport) {
      // Police on the quay, the truck still there.
      lift(1, 1);
      view = push(t, CUT[11], T.airport, [-1.0, 2.2, 12.8, -1.0, 1.5, 4.2, 64], [-1.0, 2.15, 12.3, -1.0, 1.5, 4.2, 64]);
      frameLight(V(1, 1, 4), 9, 0.1);
    } else {
      // One caught at the airport.
      view = push(t, T.airport, CUT[12], [AIRPORT.x + 9.5, 1.3, 15.5, AIRPORT.x + 1.0, 1.2, 5.6, 44], [AIRPORT.x + 9.0, 1.25, 14.8, AIRPORT.x + 1.0, 1.2, 5.6, 44]);
      frameLight(V(AIRPORT.x, 1, 6), 10, 0.2);
    }
  } else if (shot === 12) {
    // But the jewels? The empty cases, the lights low.
    gallery.smash(1, 1); gallery.smash(0, 1); gallery.take(1, 1); gallery.take(0, 1); gallery.crown.visible = false;
    gallery.dim(0.55);
    view = push(t, CUT[12], END, [...G(1.3, 1.5, -3.4), ...G(0, 0.45, 3.0), 44], [...G(1.1, 1.4, -2.6), ...G(0, 0.45, 3.0), 44]);
    frameLight(V(GALLERY.x, 1, 3), 5, 0.05);
  } else {
    // The Louvre and its pyramid at golden hour.
    light.color.copy(SUN_COLOUR).lerp(GOLDEN, 0.7);
    yard.group.visible = true; yard.update(t);
    truck.visible = false;
    view = push(t, END, DURATION, [-5.5, 2.3, -66, 0, 3.8, PYRAMID.z, 46], [-4.2, 2.2, -63.5, 0, 3.8, PYRAMID.z, 46]);
    frameLight(V(0, 2, PYRAMID.z), 24, 0.3, SUN_N);
  }
  aim(view, t);

  /* The overlays. */
  headline.style.opacity = coverStill ? '1' : '0';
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
  music: { mood: 'luxe', seed: 2025, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[4], kind: 'hero' }, { start: CUT[4], end: CUT[9], kind: 'device' }, { start: CUT[9], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [T.smashA] },
  info: { sfx: sounds.map((s) => [+s.t.toFixed(2), s.kind, s.gain]), speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(2)) : +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
