/*
 * Teabags were meant to be cut open, not dunked. One counter that is a New York tea shop, then a fifties British table,
 * then today's kitchen. The hook is one fixed shot, nothing on screen but the action and the words: a customer holds up
 * a silk sample bag, scissors offer to snip it, and she drops it straight into the teapot, splash. One shot a line:
 *
 *   0  the hook, one steady shot                                   7  a hundred cups: 3 lit, then 96; 100 million a day
 *   1  Thomas Sullivan heaves a heavy tin                           8  ⏩ today: the dad's teabag; a banana plant pops up beside it
 *   2  tiny silk bags pop up along the counter                      9  in the mug, see-through: tiny leaves, swirls of tea
 *   3  close: snip? no: the whole bag into the pot                  10 it floats on its air, bubbles out, sinks
 *   4  she loves it; a pile of gauze bags grows                     11 the skin forms and cracks; a squeeze of lemon clears it
 *   5  the twist: the Milwaukee patent slams down                    12 the follow button, the question
 *   6  ⏩ Britain, the fifties: a teapot in its cosy; the bags pushed away
 *
 * Facts in script.js; the place in world.js; the people in people.js.
 */
import * as THREE from 'three';
import { H, W, createStage, finish } from './stage.js';
import { clamp, eBack, eOut, prog, rng, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { TOP, buildBanana, buildBubbles, buildCosy, buildLemon, buildMug, buildRoom, buildScissors, buildSwirl, buildTeabag, buildTeapot, label } from './world.js';
import { person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.15, 3: 0.2, 4: 0.1, 5: 0.15, 10: 0.15 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.3;
const FOLLOW_AT = END + 0.1;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.08 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  cut: C(0, 1), dunk: C(0, 2),
  sullivan: C(1, 2), tins: C(1, 4),
  samples: C(2, 1), silk: C(2, 2),
  snip: C(3, 1), instead: C(3, 2), pot: C(3, 4),
  loved: C(4, 0), gauze: C(4, 2),
  twist: C(5, 0), milwaukee: C(5, 1), seven: C(5, 4),
  britain: CUT[6], fifties: C(6, 3), teapots: C(6, 5),
  three: C(7, 1), today: C(7, 3), ninety: C(7, 4), million: C(7, 5),
  yours: C(8, 1), banana: C(8, 3), wet: C(8, 4),
  tiny: C(9, 1), minutes: C(9, 5),
  floats: C(10, 0), air: C(10, 1), sinks: C(10, 4),
  skin: C(11, 0), milk: C(11, 2), hard: C(11, 3), lemon: C(11, 6), stops: C(11, 7),
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#fff1e0',
  backdrop: ['#f4efe6', '#f4efe6'],
  envIntensity: 0.85,
  hemi: ['#fff6ea', '#9b8a76', 0.8],
  key: { color: '#fff1dc', intensity: 2.4, position: [2.5, 5, 4] },
  shadow: 3,
  lens: { focus: 2, aperture: 0.00004, maxblur: 0.002 },
  // Bloom only on what gives off light (bubble-wrap, 23 Oct); no GTAO at counter scale (microwave, 23 Oct).
  bloom: [0.08, 0.3, 2.4],
  softShadows: true,
  shadowMap: 4096,
});
scene.add(light.target);
const SUN = light.position.clone();
camera.far = 60;
{ const lamp = new THREE.PointLight('#fff1d6', 2.0, 6, 1.4); lamp.position.set(0, 2.4, 1.3); scene.add(lamp); }

const room = buildRoom();
const pot = buildTeapot();
const pot50 = buildTeapot('#f2e8cf', '#c1121f');
const cosy = buildCosy();
const silkBag = buildTeabag('silk');
const scissors = buildScissors();
const samples = Array.from({ length: 7 }, () => buildTeabag('silk'));
const gauzePile = Array.from({ length: 18 }, () => buildTeabag('gauze'));
const bag = buildTeabag('paper');
const mug = buildMug();
const lemon = buildLemon();
const banana = buildBanana();
const swirl = buildSwirl(28);
const bubbles = buildBubbles(14);
scene.add(room, pot, pot50, cosy, silkBag, scissors, ...samples, ...gauzePile, bag, mug, lemon, banana, swirl, bubbles);
// A heavy tin for Sullivan to heave.
const bigTin = new THREE.Group();
bigTin.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 24), new THREE.MeshStandardMaterial({ color: '#c1121f', metalness: 0.4, roughness: 0.35 })));
{ const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.04, 24), new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: 0.8, roughness: 0.25 })); lid.position.set(0, 0.13, 0); bigTin.add(lid); }
bigTin.traverse((o) => { if (o.isMesh) o.castShadow = true; });
scene.add(bigTin);
// The parcel the heavy tin is posted in: a cardboard box with a POST label and stamps.
const parcel = new THREE.Group();
{
  const card = new THREE.MeshStandardMaterial({ color: '#c89f6c', roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.24), card); body.position.y = 0.1; body.castShadow = true; parcel.add(body);
  for (const s of [-1, 1]) { const flap = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.006, 0.12), card); flap.position.set(0, 0.2, s * 0.06); flap.rotation.x = s * 0.9; flap.castShadow = true; parcel.add(flap); }
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.09), new THREE.MeshStandardMaterial({ map: label([{ text: 'POST', size: 120, y: 90, colour: '#c1121f' }, { text: '✉ 4 STAMPS', size: 60, y: 200, colour: '#1d3557' }], { bg: '#fff8e8' }) }));
  tag.position.set(0, 0.11, 0.121); parcel.add(tag);
}
scene.add(parcel);
// The box of new-fangled teabags the fifties housewife pushes away.
const box = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.13, 0.08), new THREE.MeshStandardMaterial({ map: label([{ text: 'NEW!', size: 90, y: 70, colour: '#c1121f' }, { text: 'TEA BAGS', size: 100, y: 180, colour: '#1d3557' }], { bg: '#ffe8a3' }), roughness: 0.6 }));
box.castShadow = true; scene.add(box);
// Splash drops from the pot.
const splash = new THREE.Group();
const dropM = new THREE.MeshPhysicalMaterial({ color: '#b08a63', roughness: 0.05, transparent: true, opacity: 0.9 });
const drops = Array.from({ length: 14 }, (_, k) => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), dropM); d.userData = { a: (k / 14) * Math.PI * 2, v: 0.25 + (k % 3) * 0.1 }; splash.add(d); return d; });
scene.add(splash);

// The people.
const sullivan = person({ shirt: '#ffffff', tie: '#1d3557', hair: 'band', hairColour: '#4a3b2a', coat: '#efe6d2', glasses: false });
const lady = person({ shirt: '#b8a1d9', tie: null, hair: 'bun', hairColour: '#5a3a22', glasses: false, skirt: '#6d597a' });
const mum = person({ shirt: '#e76f51', tie: null, hair: 'full', hairColour: '#3b2a1e', glasses: false, skirt: '#1d3557' });
const dad = person({ shirt: '#9cc9f5', tie: '#d62828' });
scene.add(sullivan, lady, mum, dad);
// His moustache; her hat.
{
  const tash = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.05, 4, 10).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.8 }));
  tash.position.set(0, -0.012, 0.074); sullivan.head.add(tash);
  const hatM = new THREE.MeshStandardMaterial({ color: '#2b2d42', roughness: 0.6 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 32), hatM); brim.position.y = 0.07; lady.head.add(brim);
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.06, 24), hatM); crown.position.y = 0.105; lady.head.add(crown);
  const flower = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 8), new THREE.MeshStandardMaterial({ color: '#e63946' })); flower.position.set(0.07, 0.1, 0.02); lady.head.add(flower);
}
// A cup for the lady to sip from.
const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.05, 20), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.2 }));
cup.castShadow = true; scene.add(cup);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', PINK = '#ff8fb8', CYAN = '#7ee0ff', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [ORANGE, YELLOW, CYAN, ORANGE, PINK, YELLOW, CYAN, YELLOW, YELLOW, ORANGE, CYAN, YELLOW], top: 1210, skip: [QUESTION.line] });
const counter = el({ left: '50%', top: '250px', transform: 'translateX(-50%)', padding: '12px 30px 14px', borderRadius: '40px', background: 'rgba(8,11,34,.82)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '50px', whiteSpace: 'nowrap', boxShadow: '0 10px 28px rgba(0,0,0,.35)', opacity: '0' });
const chip = el({ left: '50%', top: '352px', transform: 'translateX(-50%)', padding: '10px 26px 12px', borderRadius: '30px', background: '#fffdf6', color: '#14100c', border: '4px solid #14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', whiteSpace: 'nowrap', opacity: '0' });
const setChip = (html, from, t) => { chip.innerHTML = html; const p = eBack(clamp(prog(t, from - 0.08, from + 0.12))); chip.style.opacity = String(clamp(p * 3)); chip.style.transform = `translateX(-50%) scale(${p})`; };
const setCounter = (html) => { counter.innerHTML = html; counter.style.opacity = '1'; };
// The patent.
const patent = el({ left: '50%', top: '430px', width: '660px', marginLeft: '-330px', padding: '28px 30px 30px', background: '#fbf6e9', borderRadius: '10px', boxShadow: '0 30px 60px rgba(0,0,0,.45)', fontFamily: FONT, textAlign: 'center', opacity: '0', border: '3px solid #c9b88f' }, over,
  `<div style="font:700 30px Georgia,serif;letter-spacing:.18em;color:#6b5b3a">UNITED STATES PATENT</div><div style="height:3px;background:#6b5b3a;margin:14px 40px 18px"></div><div style="font:800 64px/1.05 ${FONT};color:#1d2340;text-transform:uppercase">Tea-Leaf<br>Holder</div><div style="font:700 34px Georgia,serif;color:#444;margin-top:12px">R. Lawson &amp; M. McLaren · Milwaukee</div><div style="position:absolute;right:22px;bottom:-26px;font:900 40px ${FONT};color:#d62828;border:6px solid #d62828;border-radius:14px;padding:4px 14px;transform:rotate(-10deg);background:rgba(251,246,233,.9)">7 YEARS EARLIER</div>`);
const stamp = patent.lastElementChild;
// A hundred cups: lit as the share grows.
const cups = el({ left: '50%', top: '420px', width: '700px', marginLeft: '-350px', padding: '22px 22px 18px', background: '#fffdf6', borderRadius: '28px', border: '6px solid #14100c', boxShadow: '0 22px 44px rgba(0,0,0,.4)', display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: '4px', opacity: '0' });
const cupCells = Array.from({ length: 100 }, () => el({ position: 'relative', width: '56px', height: '56px', borderRadius: '50%', fontSize: '36px', lineHeight: '56px', textAlign: 'center', fontFamily: FONT, background: '#ececec', filter: 'grayscale(1)', opacity: '0.45' }, cups, '☕'));
const band = el({ left: '0', right: '0', top: '0', bottom: '0', background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.95), rgba(255,255,255,0))', opacity: '0' });

const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half, near = 0.02) {
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));

const POT = V(0, TOP, -0.25), MUG = V(0, TOP, -0.25);
const VIEW = {
  shop: [0, 1.35, 2.5, 0, 1.12, -0.25, 40],
  hook: [0.0, 1.3, 3.3, 0.0, 1.18, -0.2, 22],
  sullivan: [0.3, 1.42, 2.25, 0.3, 1.3, -0.4, 40],
  counter: [0.05, TOP + 0.35, 0.95, 0.05, TOP + 0.08, -0.25, 40],
  pot: [0.03, TOP + 0.36, 0.6, 0, TOP + 0.14, -0.25, 40],
  home: [0, 1.35, 2.5, 0, 1.12, -0.25, 40],
  mug: [0, TOP + 0.4, 0.04, 0, TOP + 0.09, -0.25, 40],
  mugTop: [0, TOP + 0.3, -0.05, 0, TOP + 0.1, -0.25, 40],
  dad: [0.2, 1.32, 2.3, 0.18, 1.12, -0.1, 40],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: the snip of scissors, then the plop and a splash as the bag goes in whole.
  say(0.05, 'clack', 0.12, { pitch: 1.6 }); [T.cut + 0.1, T.cut + 0.35].forEach((t) => say(t, 'snip', 0.2));
  // The splash lands just after the word "dunked" ends: on top of it, it turned the word into "dumped".
  say(E(0) + 0.02, 'drip', 0.3, { pitch: 0.45 }); say(E(0) + 0.05, 'splash', 0.22); say(E(0) + 0.3, 'boing', 0.14, { pitch: 1.3 });
  // The heavy tin: a groan of a creak and a thud.
  say(T.tins - 0.2, 'creak', 0.18); say(T.tins + 0.4, 'thud', 0.3, { pitch: 0.7 });
  // The samples popping up.
  for (let k = 0; k < 7; k++) say(T.samples + 0.15 + k * 0.12, 'pop', 0.16, { pitch: 1 + k * 0.08 });
  // Snip? No: plop.
  say(T.snip + 0.1, 'snip', 0.2); say(E(3) + 0.02, 'drip', 0.3, { pitch: 0.45 }); say(E(3) + 0.05, 'splash', 0.2);
  // Loved it: a happy chime; the gauze pile growing.
  say(T.loved + 0.1, 'chime', 0.16, { pitch: 1568 }); for (let k = 0; k < 8; k++) say(T.gauze + k * 0.1, 'pop', 0.08, { pitch: 1.3 });
  // The twist: a whoosh and the stamp.
  say(T.milwaukee - 0.15, 'whoosh', 0.16, { dur: 0.3 }); say(T.seven - 0.1, 'slap', 0.3); say(E(5) + 0.05, 'trombone', 0.12, { pitch: 1.4 });
  // Fast-forwards.
  say(CUT[6] - 0.15, 'whoosh', 0.22, { dur: 0.5, pitch: 1.2 }); say(CUT[8] - 0.15, 'whoosh', 0.22, { dur: 0.5, pitch: 1.4 });
  say(T.teapots + 0.1, 'clack', 0.14, { pitch: 0.9 });
  // The cups lighting up.
  for (let k = 0; k < 3; k++) say(T.three + k * 0.1, 'tick', 0.12); for (let k = 0; k < 16; k++) say(T.ninety + k * 0.04, 'tick', 0.09); say(T.ninety + 0.75, 'chime', 0.14, { pitch: 1318.5 });
  // The banana plant.
  say(T.banana + 0.05, 'pop', 0.24, { pitch: 0.7 }); say(T.banana + 0.3, 'boing', 0.14, { pitch: 1.2 });
  // In the mug: the plop, the swirl, the bubbles; the sink.
  say(CUT[9] + 0.1, 'drip', 0.24, { pitch: 0.45 }); say(T.floats + 0.2, 'gurgle', 0.12, { dur: 1.2 }); say(T.sinks + 0.1, 'drip', 0.2, { pitch: 0.35 });
  // The skin: a crackle; the lemon: a squelch of a drip and a chime.
  say(T.skin + 0.3, 'rustle', 0.1, { dur: 0.5 }); say(T.lemon + 0.1, 'drip', 0.22, { pitch: 1.2 }); say(T.stops + 0.1, 'chime', 0.18, { pitch: 1568 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(END + 0.05 + k * 0.06, 'chime', 0.12, { pitch }));
  follow.sounds(FOLLOW_AT).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

function place(p, x, y, z, ry = 0) { p.visible = true; p.position.set(x, y, z); p.rotation.set(0, ry, 0); p.rest(); }
function splashAt(at, t, from) {
  const p = clamp(prog(t, from, from + 0.5));
  splash.visible = p > 0 && p < 1;
  splash.position.copy(at);
  drops.forEach((d) => { const u = d.userData; d.position.set(Math.cos(u.a) * 0.12 * p, u.v * p - 0.6 * p * p, Math.sin(u.a) * 0.12 * p); });
}
/** A bag falling from `from` into the pot's opening between a and b. */
function drop(obj, from, to, t, a, b) {
  const p = clamp(prog(t, a, b));
  obj.position.lerpVectors(from, to, p); obj.position.y = lerp(from.y, to.y, p * p);
  obj.rotation.z = p * 1.5; obj.visible = p < 1;
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  [sullivan, lady, mum, dad].forEach((p) => { p.visible = false; });
  [pot, pot50, cosy, silkBag, scissors, bag, mug, lemon, banana, bigTin, box, cup, parcel].forEach((o) => { o.visible = false; });
  samples.forEach((s) => { s.visible = false; }); gauzePile.forEach((s) => { s.visible = false; });
  swirl.spread(0, t); bubbles.rise(false, t); splash.visible = false;
  pot.lid.visible = true; bag.xray(0); silkBag.scale.setScalar(1.6); bag.scale.setScalar(1);
  counter.style.opacity = '0'; chip.style.opacity = '0'; patent.style.opacity = '0'; cups.style.opacity = '0';
  const era = shot <= 5 ? 0 : shot <= 7 ? 1 : 2;
  room.era(era);
  let view;

  if (era === 0) {
    pot.visible = true; pot.position.copy(POT);
    place(sullivan, 0.42, 0, -0.5, -0.15);
    if (shot === 0) {
      // The hook, one steady shot: she holds up the silk bag; the scissors offer; in it goes, whole. Splash.
      place(lady, -0.62, 0, 0.12, 0.9); lady.hold(1, 1);
      sullivan.position.set(0.3, 0, -0.5);
      pot.lid.visible = false;
      silkBag.visible = true; silkBag.scale.setScalar(2.2);
      const hand = V(-0.1, TOP + 0.42, -0.1);
      if (t < E(0) - 0.3) { silkBag.position.copy(hand); silkBag.position.y += Math.sin(t * 6) * 0.006; silkBag.rotation.set(0, 0, Math.sin(t * 3) * 0.1); }
      else drop(silkBag, hand, V(0, TOP + 0.2, -0.25), t, E(0) - 0.3, E(0));
      scissors.visible = t > T.cut - 0.1 && t < T.dunk + 0.3;
      scissors.position.set(0.02, TOP + 0.47, -0.05); scissors.rotation.set(0, 0, -0.4);
      scissors.scale.setScalar(2.4 * eBack(clamp(prog(t, T.cut - 0.1, T.cut + 0.15))) * (1 - clamp(prog(t, T.dunk, T.dunk + 0.3))) + 1e-3);
      scissors.snip(t * 3);
      splashAt(V(0, TOP + 0.2, -0.25), t, E(0));
      if (t > E(0)) sullivan.shock(smooth(prog(t, E(0), E(0) + 0.2)));
      view = VIEW.hook;
    } else if (shot === 1) {
      // Sullivan heaves a heavy tin onto the counter.
      // He heaves the heavy tin into a parcel for the post; the box sags and thuds.
      bigTin.visible = true; parcel.visible = true; pot.visible = false;
      parcel.position.set(0.02, TOP, -0.12);
      const lift = smooth(prog(t, CUT[1] + 0.2, T.tins - 0.3)), drop = smooth(prog(t, T.tins - 0.3, T.tins + 0.1));
      bigTin.position.set(lerp(0.16, 0.02, drop), TOP + 0.13 + lift * 0.12 * (1 - drop) + drop * 0.02, lerp(-0.1, -0.12, drop));
      bigTin.rotation.z = Math.sin(t * 12) * 0.04 * lift * (1 - drop);
      const sag = t > T.tins + 0.1 ? Math.exp(-(t - T.tins - 0.1) * 6) * Math.sin((t - T.tins - 0.1) * 30) : 0;
      parcel.scale.set(1 + 0.06 * sag, 1 - 0.1 * Math.abs(sag), 1 + 0.06 * sag);
      sullivan.hold(1, 0.55); sullivan.body.rotation.x = 0.12 * lift * (1 - drop);
      if (t > T.tins + 0.2) { sullivan.rest(); sullivan.glum(smooth(prog(t, T.tins + 0.2, T.tins + 0.5))); }
      view = push(t, CUT[1], CUT[2], VIEW.sullivan, [0.3, 1.4, 2.15, 0.3, 1.3, -0.4, 40]);
    } else if (shot === 2) {
      // Tiny silk bags pop up along the counter.
      pot.visible = false;
      samples.forEach((s, k) => { const p = eBack(clamp(prog(t, CUT[2] + 0.2 + k * 0.14, CUT[2] + 0.5 + k * 0.14))); s.visible = p > 0; s.scale.setScalar(Math.max(1e-3, p) * 2); s.position.set(-0.17 + k * 0.06, TOP + 0.075, -0.08); });
      sullivan.wave(t, smooth(prog(t, T.silk, T.silk + 0.3)));
      view = push(t, CUT[2], CUT[3], [0.12, TOP + 0.2, 1.7, 0.12, TOP + 0.06, -0.2, 40], [0.12, TOP + 0.2, 1.6, 0.12, TOP + 0.06, -0.2, 40]);
    } else if (shot === 3) {
      // Close on the pot: the scissors offer, but in goes the whole bag.
      pot.lid.visible = false;
      silkBag.visible = true;
      const hand = V(-0.04, TOP + 0.27, -0.22);
      if (t < E(3) - 0.3) silkBag.position.copy(hand); else drop(silkBag, hand, V(0, TOP + 0.2, -0.25), t, E(3) - 0.3, E(3));
      scissors.visible = t > T.snip - 0.1 && t < T.instead + 0.2; scissors.position.set(0.05, TOP + 0.31, -0.17); scissors.snip(t * 3); scissors.scale.setScalar(1.3);
      splashAt(V(0, TOP + 0.2, -0.25), t, E(3));
      view = push(t, CUT[3], CUT[4], [0.03, TOP + 0.34, 0.7, 0, TOP + 0.2, -0.25, 40], [0.03, TOP + 0.33, 0.66, 0, TOP + 0.2, -0.25, 40]);
    } else if (shot === 4) {
      // She loves it; behind the counter, a pile of gauze bags grows.
      place(lady, -0.42, 0, 0.32, 0.65);
      cup.visible = true; cup.position.set(-0.3, 1.25, 0.42);
      lady.hold(1, 0.6); lady.head.rotation.x = -0.1;
      if (t > T.loved) lady.cheer(t, smooth(prog(t, T.loved, T.loved + 0.2)) * (t < T.gauze ? 1 : 0));
      gauzePile.forEach((s, k) => { const p = eBack(clamp(prog(t, T.gauze + k * 0.06, T.gauze + 0.25 + k * 0.06))); s.visible = p > 0; s.scale.setScalar(Math.max(1e-3, p) * 2.2); s.position.set(0.06 + (k % 6) * 0.06, TOP + 0.02 + Math.floor(k / 6) * 0.03, 0.0 + (k % 2) * 0.03); s.rotation.set(-Math.PI / 2, 0, k * 0.5); });
      view = push(t, CUT[4], CUT[5], [-0.14, 1.36, 3.3, -0.12, 1.14, -0.25, 40], [-0.14, 1.34, 3.2, -0.12, 1.14, -0.25, 40]);
    } else {
      // The twist: the patent slams down; Sullivan's face.
      if (t > T.seven) sullivan.shock(smooth(prog(t, T.seven, T.seven + 0.2)));
      gauzePile.forEach((s, k) => { s.visible = true; s.scale.setScalar(2.2); s.position.set(0.06 + (k % 6) * 0.06, TOP + 0.02 + Math.floor(k / 6) * 0.03, 0.0 + (k % 2) * 0.03); s.rotation.set(-Math.PI / 2, 0, k * 0.5); });
      view = push(t, CUT[5], CUT[6], VIEW.sullivan, [0.3, 1.4, 2.15, 0.3, 1.3, -0.4, 40]);
      setChip('📍 Milwaukee, USA', T.milwaukee, t);
    }
    if (shot === 1) setChip(t < T.tins - 0.3 ? '📍 New York' : '📦 Posting heavy tins', t < T.tins - 0.3 ? CUT[1] + 0.2 : T.tins - 0.3, t);
    if (shot === 2) setChip('🎁 Free silk samples', CUT[2] + 0.2, t);
    if (shot === 4 && t > T.gauze - 0.1) setChip('🧵 Gauze bags, on purpose', T.gauze - 0.1, t);
    frameLight(V(0, 1, -0.2), 1.6);
  } else if (era === 1) {
    // Britain, the fifties: the teapot in its cosy; the box of teabags pushed away.
    pot50.visible = true; pot50.position.set(0.18, TOP, -0.25);
    cosy.visible = t > T.teapots - 0.2; cosy.position.set(0.18, TOP, -0.25); cosy.scale.setScalar(Math.max(1e-3, eBack(clamp(prog(t, T.teapots - 0.2, T.teapots + 0.1)))));
    // The box of teabags arrives on the table; she is not impressed and pushes it away, then pats her teapot's cosy.
    const arrive = eBack(clamp(prog(t, C(6, 2) - 0.1, C(6, 2) + 0.2))), away = smooth(prog(t, C(6, 4) - 0.2, C(6, 4) + 0.4));
    box.visible = shot === 6 ? arrive > 0 : false; box.scale.setScalar(Math.max(1e-3, arrive) * 1.6);
    box.position.set(lerp(-0.12, -0.55, away), TOP + 0.1, -0.15); box.rotation.y = 0.25 + away * 0.6;
    place(mum, 0, 0, -0.52, 0);
    mum.cross(shot === 6 ? smooth(prog(t, CUT[6] + 0.1, CUT[6] + 0.4)) : 0);
    const push2 = Math.sin(Math.PI * clamp(prog(t, C(6, 4) - 0.3, C(6, 4) + 0.5)));
    if (push2 > 0) { mum.arms[1].shoulder.rotation.x = -1.3 * push2; mum.arms[1].shoulder.rotation.z = -0.5 * push2; }
    if (shot === 7) {
      // A hundred cups: 3 lit, then 96.
      const s = clamp(prog(t, CUT[7], CUT[7] + 0.2));
      cups.style.opacity = String(s > 0 ? 1 : 0); cups.style.transform = `scale(${0.8 + 0.2 * eBack(s)})`;
      const lit = t < T.ninety ? Math.round(3 * clamp(prog(t, T.three, T.three + 0.3))) : 3 + Math.round(93 * smooth(prog(t, T.ninety, T.ninety + 0.7)));
      cupCells.forEach((c, k) => { const on = k < lit; c.style.filter = on ? 'none' : 'grayscale(1)'; c.style.opacity = on ? '1' : '0.45'; c.style.background = on ? '#ffb703' : '#ececec'; });
      setCounter(t < T.today ? `☕ ${Math.min(3, lit)} in 100` : `☕ ${lit} in 100`);
      if (t > T.million - 0.1) setChip('🇬🇧 100 million cups a day', T.million - 0.1, t);
    } else if (t > T.britain + 0.1) setChip('⏩ Britain, the fifties', T.britain + 0.1, t);
    view = push(t, CUT[6], CUT[8], VIEW.home, [0, 1.33, 2.3, 0, 1.12, -0.25, 40]);
    frameLight(V(0, 1, -0.2), 1.6);
  } else {
    // Today: the dad's tea.
    mug.visible = true; mug.position.copy(MUG);
    if (shot === 8) {
      bag.visible = true; bag.scale.setScalar(1.8); bag.position.set(0.06, TOP + 0.21, -0.12); bag.rotation.set(0, Math.sin(t * 2) * 0.3, 0);
      if (t > T.wet) { const d = smooth(prog(t, T.wet, T.wet + 0.6)); bag.position.set(lerp(0.06, 0, d), lerp(TOP + 0.21, TOP + 0.12, d), lerp(-0.12, -0.25, d)); }
      banana.visible = t > T.banana - 0.05; banana.position.set(-0.2, TOP, -0.3); banana.scale.setScalar(Math.max(1e-3, eBack(clamp(prog(t, T.banana - 0.05, T.banana + 0.3)))));
      mug.set(0.15 * smooth(prog(t, T.wet, T.wet + 1)), 0);
      view = push(t, CUT[8], CUT[9], [0.0, TOP + 0.32, 0.85, -0.05, TOP + 0.18, -0.22, 40], [0.0, TOP + 0.31, 0.8, -0.05, TOP + 0.18, -0.22, 40]);
      if (t > T.yours) setChip(t < T.banana ? '🫖 Your teabag' : '🍌 Abacá: a banana cousin', t < T.banana ? T.yours : T.banana, t);
    } else if (shot <= 10) {
      // In the mug: the bag see-through, its tiny leaves; swirls of tea; then floating on its air, and sinking.
      bag.visible = true; bag.scale.setScalar(1.5);
      const sink = shot === 10 ? smooth(prog(t, T.sinks - 0.2, T.sinks + 0.5)) : 0;
      bag.position.set(0, TOP + mug.TOPY - 0.005 - sink * 0.07, -0.25); bag.rotation.set(-Math.PI / 2 + 0.25, 0, 0.2);
      bag.xray(shot === 9 ? smooth(prog(t, T.tiny - 0.2, T.tiny + 0.3)) : 0.3);
      swirl.position.set(0, TOP + 0.09, -0.25);
      swirl.spread(shot === 9 ? clamp(prog(t, CUT[9] + 0.2, T.minutes + 0.4)) : 0, t);
      mug.set(shot === 9 ? 0.15 + 0.7 * smooth(prog(t, T.tiny, T.minutes + 0.5)) : 0.85, 0);
      bubbles.position.set(0, TOP + 0.1, -0.25); bubbles.rise(shot === 10 && t > T.air - 0.2 && t < T.sinks + 0.4, t);
      if (shot === 9 && t > T.minutes - 0.1) setCounter('⏱️ About 2 minutes');
      if (shot === 10) setCounter(t < T.sinks ? '🫧 Air keeps it up' : '⬇️ Air out: it sinks');
      view = push(t, CUT[shot], CUT[shot + 1], VIEW.mug, [0, TOP + 0.39, 0.01, 0, TOP + 0.09, -0.25, 40]);
    } else {
      // The skin forms, cracks; a squeeze of lemon, and it clears.
      mug.set(0.85, smooth(prog(t, T.skin, T.skin + 0.8)) * (1 - smooth(prog(t, T.stops - 0.3, T.stops + 0.3))));
      lemon.visible = t > T.lemon - 0.4; lemon.position.set(0.02, TOP + 0.12, -0.31); lemon.rotation.set(0.3, 0.4, 0.5); lemon.scale.setScalar(0.5);
      lemon.squeeze(clamp(prog(t, T.lemon, T.stops + 0.2)), t);
      setCounter(t < T.milk ? '🫖 That skin?' : t < T.hard ? '🥛 Not the milk' : t < T.lemon ? '💧 Hard water + tea' : '🍋 Lemon stops it');
      view = push(t, CUT[11], END, VIEW.mugTop, [0, TOP + 0.29, -0.07, 0, TOP + 0.1, -0.25, 40]);
    }
    frameLight(V(0, TOP, -0.25), 1);
  }
  if (t > END) {
    // The end: the dad with his tea, delighted.
    room.era(2); mug.visible = true; mug.set(0.85, 0); lemon.visible = false;
    place(dad, 0.45, 0, 0.3, -0.5); dad.cheer(t, 1);
    view = VIEW.dad;
    frameLight(V(0.3, 1, 0), 1.6);
  }
  aim(view);

  // The patent and its stamp.
  const pt = shot === 5 ? clamp(prog(t, T.milwaukee + 0.4, T.milwaukee + 0.65)) : 0;
  patent.style.opacity = String(pt > 0 ? 1 : 0);
  patent.style.transform = `translateY(${(1 - eOut(pt)) * 700}px) rotate(${-2 + (1 - pt) * 6}deg)`;
  const st = clamp(prog(t, T.seven - 0.12, T.seven));
  stamp.style.opacity = String(st > 0 ? 1 : 0);
  stamp.style.transform = `rotate(-10deg) scale(${lerp(2.4, 1, st * st)})`;
  // The fast-forward flashes.
  const flash = Math.max(1 - Math.abs(t - CUT[6]) / 0.18, 1 - Math.abs(t - CUT[8]) / 0.18, 0);
  band.style.opacity = String(flash);

  showCaption(t);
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
  // A gentler family than the last two: the café trio (nylon guitar, keys, brushes), no buzzy synth pad.
  music: { mood: 'cafe', seed: 1908, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[6], kind: 'hero' }, { start: CUT[6], end: CUT[8], kind: 'statement' }, { start: CUT[8], end: END, kind: 'device' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[6], CUT[8]] },
  info: { cover: +(T.dunk + 0.5).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
