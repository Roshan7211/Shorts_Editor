/*
 * La Tomatina: how a scuffle at a parade became the world's biggest food
 * fight, and how the town got it back with a funeral for a tomato. A funny
 * true story in plasticine, cut to the voice:
 *
 *   0  the hook: a tomato flies at the camera and splats on the lens, which wipes clear on the funeral;
 *      the headline pops in a phrase at a time with the voice
 *   1  1945, Buñol: a parade of giants and big heads
 *   2  one man's big head falls off; literally
 *   3  he's so angry he knocks everything over, including a vegetable stall
 *   4  within seconds the whole street is throwing tomatoes
 *   5  next year they come back with their own
 *   6  banned; they do it anyway and get arrested
 *   7  1957: a funeral, a coffin, a band, and inside one giant tomato
 *   8  it worked: back for good
 *   9  today: 20,000 people, 145 tonnes, one hour (a lorry tips them out)
 *  10  the rules: squash them first; stop at the second pistol shot
 *  11  afterwards the streets end up cleaner than before
 *  12  the post-credit beat: the Earth, splatted, and the follow button
 *
 * Facts and where they were checked are in script.js. The street and the
 * clay are clay.js; the mascot and the follow button are the kit's.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { captions, punchIn, timeline } from './narration.js';
import { buildMascot } from './mascot.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { STREET, buildBigHead, buildBunol, buildCoffin, buildInstrument, buildLorry, buildSplat, buildStall, buildTomato, clay, clayPerson } from './clay.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

/* -------------------------------------------------------------- the timing --- */

// Room for the head to fall, the stall to crash, the fight, the lid and the cheer.
// Brisk: lines nearly back to back, with room for the head to fall, the stall to crash, the fight, the lid and the shot.
const clock = timeline(VOICE, { lead: 0.12, gap: 0.12, pauses: { 0: 0.2, 2: 0.7, 3: 0.6, 4: 0.7, 7: 0.5, 10: 0.5, 11: 0.3 } });
const { starts, C, E } = clock;
const CREDIT = clock.end + 0.45;
const FOLLOW_AT = CREDIT + 0.9;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.12 : 0)), CREDIT - 0.1];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  parade: C(1, 3),
  falls: C(2, 2),
  literally: C(2, 3),
  angry: C(3, 0),
  crash: C(3, 3) + 0.4,
  fight: C(4, 2),
  baskets: C(5, 1),
  banned: C(6, 1),
  arrested: C(6, 3),
  coffin: C(7, 2),
  band: C(7, 3),
  inside: C(7, 5),
  reveal: C(7, 6),
  cheer: C(8, 0),
  people: C(9, 1),
  tonnes: C(9, 3),
  hour: C(9, 5),
  pole: C(10, 1),
  ham: C(10, 3) + 0.3,
  squash: C(10, 5),
  shot1: C(10, 7) - 0.1,
  shot2: C(10, 8) + 0.5,
  wash: C(11, 0),
  clean: C(11, 3),
  credit: CREDIT,
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 36,
  tint: '#fff0dc',
  backdrop: ['#2f6fd0', '#5a9be8', '#9cc8f2', '#f2e2c4'],
  envIntensity: 0.6,
  hemi: ['#cfe3ff', '#c99a6a', 0.75],
  key: { color: '#fff1d6', intensity: 3.0, position: [6, 12, 5] },
  shadow: 6,
  // A stop-motion set under hot sun: a lens with shallow focus, contact shading in the clay's creases, film.
  lens: { focus: 5, aperture: 0.0025, maxblur: 0.01 },
  bloom: [0.15, 0.5, 1.0],
  ao: { radius: 0.25, thickness: 1, blend: 1 },
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.03, vignette: 0.22, aberration: 0.001, warmth: 0.05, saturation: 1.18, contrast: 1.06 },
});
scene.add(light.target);
const SUN = light.position.clone();
const { world } = buildBunol();
scene.add(world);

/* ----------------------------------------------------------------- the cast --- */

const PERIOD = [['#e8dcc4', '#5a4634', '#3a2416', 'beret'], ['#f4f1ea', '#3e3e46', '#1a1410', null], ['#d9c49a', '#6b4a2e', '#2a1a12', 'beret'], ['#c9d6e3', '#4a4f5a', '#5a3a22', null], ['#f2e6d0', '#2f3a52', '#120d0a', 'cap']];
const SKIN = ['#e9b48f', '#d9a07a', '#f0c7a5', '#c98c63'];
const person = (k, extra = {}) => { const [shirt, trousers, hair, hat] = PERIOD[k % PERIOD.length]; const p = clayPerson({ shirt, trousers, hair, hat, skin: SKIN[k % SKIN.length], ...extra }); scene.add(p); return p; };

const crowd = Array.from({ length: 12 }, (_, k) => person(k));
const today = Array.from({ length: 28 }, (_, k) => { const p = clayPerson({ shirt: '#f6f3ee', trousers: ['#3a4f7a', '#2a2a2a', '#5a6b3a', '#7a3a3a'][k % 4], hair: ['#2a1a12', '#5a3a22', '#d9b46a', '#1a1410'][k % 4], skin: SKIN[k % SKIN.length] }); scene.add(p); return p; });
const wearer = clayPerson({ shirt: '#2c5a8a', trousers: '#2a2a2a', hair: '#1a1410', skin: '#e9b48f' });
scene.add(wearer);
const bigHead = buildBigHead();
scene.add(bigHead);
const otherHeads = [0, 1].map((k) => { const p = clayPerson({ shirt: k ? '#8a2f5a' : '#3f7a3a', trousers: '#2a2a2a' }); const h = buildBigHead(); h.scale.setScalar(0.95); scene.add(p, h); return { p, h }; });
const guard = clayPerson({ shirt: '#26304a', trousers: '#26304a', hat: 'cap', hair: '#1a1410' });
scene.add(guard);
const bearers = Array.from({ length: 4 }, (_, k) => person(k + 1, { shirt: '#1d1d24', trousers: '#1d1d24' }));
const tubist = person(2, { shirt: '#1d1d24', trousers: '#1d1d24' }), drummer = person(3, { shirt: '#1d1d24', trousers: '#1d1d24' });
const tuba = buildInstrument('tuba'), drum = buildInstrument('drum');
tubist.add(tuba);
tuba.position.set(0, 0.36, 0.14);
drummer.add(drum);
drum.position.set(0, 0.28, 0.16);
const stall = buildStall();
scene.add(stall);
const coffin = buildCoffin();
scene.add(coffin);
const lorry = buildLorry();
scene.add(lorry);
const everyone = [...crowd, ...today, wearer, ...otherHeads.map((o) => o.p), guard, ...bearers, tubist, drummer];

// Tomatoes in flight, a pool used by every fight; and the splats they leave on the walls and the cobbles.
const flying = Array.from({ length: 40 }, () => { const tm = buildTomato(1.6); scene.add(tm); return tm; });
const splats = Array.from({ length: 34 }, (_, k) => {
  const s = buildSplat(k + 3, 0.9 + hash(k) * 0.8);
  // Where a tall frame looking down the street can see them: the walls a little way off, the middle of the cobbles.
  const wall = k % 3 !== 2, side = k % 2 ? 1 : -1;
  if (wall) { s.position.set(side * (STREET / 2 - 0.005), 0.35 + hash(k + 9) * 1.3, -1.6 - hash(k + 5) * 4.5); s.rotation.y = -side * Math.PI / 2; }
  else { s.position.set((hash(k + 2) - 0.5) * 1.2, 0.006, 1.2 - hash(k + 7) * 4); s.rotation.x = -Math.PI / 2; }
  s.userData.at = hash(k + 11);
  scene.add(s);
  return s;
});

// The squashing hand: a big clay palm and four fingers, over a tomato on the cobbles.
const hand = new THREE.Group();
{
  const skin = clay('#e9b48f');
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 24, 16), skin);
  palm.scale.set(1, 0.4, 1.15);
  hand.add(palm);
  for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.16, 4, 10), skin); f.rotation.x = Math.PI / 2; f.position.set(-0.13 + k * 0.087, -0.02, 0.27); hand.add(f); }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.12, 4, 10), skin);
  thumb.rotation.set(Math.PI / 2, 0, 0.9);
  thumb.position.set(0.22, -0.02, 0.08);
  hand.add(thumb);
  hand.traverse((o) => { o.castShadow = true; });
  scene.add(hand);
}
const squashed = buildTomato(2.2);
scene.add(squashed);
const puddle = buildSplat(99, 2.2);
puddle.rotation.x = -Math.PI / 2;
scene.add(puddle);

// The starter pistol, a toy one, with a BANG! flag that pops out of it.
const pistol = new THREE.Group();
{
  const red = clay('#d63a2f', { shine: 0.5 });
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.1), red);
  grip.position.set(0, -0.08, -0.05);
  pistol.add(grip);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16).rotateX(Math.PI / 2), clay('#2a2a2e', { shine: 0.6 }));
  barrel.position.z = 0.08;
  pistol.add(barrel);
  const bang = document.createElement('canvas');
  bang.width = 320; bang.height = 160;
  const g = bang.getContext('2d');
  g.fillStyle = '#fff6d8'; g.fillRect(0, 0, 320, 160);
  g.fillStyle = '#d63a2f'; g.font = '900 96px "Arial Rounded MT Bold", sans-serif'; g.textAlign = 'center'; g.fillText('BANG!', 160, 115);
  const tex = new THREE.CanvasTexture(bang); tex.colorSpace = THREE.SRGBColorSpace;
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.2), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, side: THREE.DoubleSide }));
  flag.position.set(0, 0, 0.42);
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 6).rotateX(Math.PI / 2), clay('#1e1e1e'));
  stick.position.z = 0.28;
  pistol.add(flag, stick);
  pistol.userData = { flag, stick };
  pistol.traverse((o) => { o.castShadow = true; });
  scene.add(pistol);
}

// The Palo Jabón: a tall pole greased shiny, with a ham hung at the top.
const pole = new THREE.Group();
{
  const greasy = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.5, 18), clay('#8a5a34', { shine: 0.9 }));
  greasy.position.y = 1.25;
  const ham = new THREE.Group();
  const leg = new THREE.Mesh(new THREE.SphereGeometry(0.13, 18, 14), clay('#c4655a', { shine: 0.4 }));
  leg.scale.set(0.8, 1.3, 0.8);
  const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.16, 10), clay('#f2ead8'));
  bone.position.y = 0.2;
  ham.add(leg, bone);
  ham.position.set(0.24, 2.3, 0.05);
  pole.add(greasy, ham);
  pole.traverse((o) => { o.castShadow = true; });
  pole.position.set(0, 0, -0.5);
  pole.userData.ham = ham;
  scene.add(pole);
}

// The fire hose: a brass nozzle and a jet of water, and sparkles on the clean cobbles.
const hose = new THREE.Group();
{
  // Built pointing down the street, towards -z: the brass nozzle, then the jet.
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.04, 0.3, 16).rotateX(Math.PI / 2), clay('#d9a63a', { shine: 0.9, metal: 0.6 }));
  hose.add(nozzle);
  const water = new THREE.MeshPhysicalMaterial({ color: '#cfeaff', emissive: '#6fb6e8', emissiveIntensity: 0.25, roughness: 0.05, transparent: true, opacity: 0.85, clearcoat: 1 });
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.035, 2.6, 16, 1, true).rotateX(Math.PI / 2), water);
  jet.position.z = -1.45;
  hose.add(jet);
  hose.userData.jet = jet;
  scene.add(hose);
}
const sparkles = Array.from({ length: 22 }, (_, k) => {
  const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  s.position.set((hash(k + 40) - 0.5) * STREET * 0.8, 0.05 + hash(k + 41) * 0.25, 1 - hash(k + 42) * 5);
  scene.add(s);
  return s;
});

const earth = buildMascot();
const earthSplat = buildSplat(7, 1.4);
earthSplat.position.set(0.18, 0.18, 0.47);
earthSplat.rotation.y = 0.35;
earth.add(earthSplat);
scene.add(earth);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// Round, soft letters, like the clay: the captions and the headline.
const FONT = "'Arial Rounded MT Bold', 'Chalkboard SE', 'Noto Color Emoji', sans-serif";
const TILE = "'Chalkboard SE', 'Marker Felt', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const TOMATO = '#ff4b3a', YELLOW = '#ffd43b', GREEN = '#7ee07a', BLUE = '#8fc3ff';
const showCaption = captions(LINES, shown, clock, { colours: [TOMATO, YELLOW, YELLOW, TOMATO, TOMATO, TOMATO, TOMATO, TOMATO, GREEN, TOMATO, YELLOW, BLUE], top: 1215, size: 72, font: FONT, ink: '#2a0c08', skip: [0] });

// The hook pops in with the voice, a phrase at a time, once the splat has wiped off the lens.
const hook = hookHeadline(over, [
  { html: 'They held', at: C(0, 0), size: 92 },
  { html: `<span style="color:${YELLOW}">a funeral</span>`, at: C(0, 1), size: 130 },
  { html: `for a <span style="color:${TOMATO}">tomato</span> 🍅`, at: C(0, 2), size: 96 },
], { font: FONT, ink: '#2a0c08', fill: '#fffaf0', fade: [CUT[1] - 0.25, CUT[1]] });
// The splat on the lens: blobs of tomato that hit the glass on the first beat, then slide off it.
const lensSplat = el({ left: '0', top: '0', width: '1080px', height: '1920px', opacity: '0', pointerEvents: 'none' });
[[540, 900, 520], [300, 640, 260], [820, 1180, 300], [420, 1300, 200], [760, 560, 180], [600, 1500, 150], [220, 1050, 140]].forEach(([x, y, r], k) => {
  // Flat, wet blobs with a soft edge, like juice on glass, each with a drip running down from it.
  el({ left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r * (k ? 1 : 0.9)}px`, borderRadius: `${48 + (k % 3) * 4}% ${52 - (k % 2) * 6}% ${46 + (k % 4) * 3}% ${54 - (k % 3) * 5}%`, background: 'radial-gradient(circle at 35% 30%, rgba(255,150,120,.55) 0%, rgba(230,40,25,.92) 28%, rgba(200,22,12,.9) 75%, rgba(170,10,5,0) 100%)', boxShadow: 'inset 0 -14px 30px rgba(120,0,0,.35)' }, lensSplat);
  el({ left: `${x - r * 0.12}px`, top: `${y + r * 0.6}px`, width: `${r * 0.22}px`, height: `${r * (0.8 + (k % 3) * 0.3)}px`, borderRadius: '0 0 999px 999px', background: 'linear-gradient(rgba(215,30,18,.9), rgba(190,15,8,.85))' }, lensSplat);
});
const SPLAT_AT = 0.3;

/** A painted azulejo tile: white glaze, a cobalt border with a corner flourish, cobalt lettering. */
const tile = (style, html = '') => el({ padding: '18px 36px 22px', background: 'radial-gradient(circle at 30% 25%, #ffffff, #eef3fb)', color: '#1d4fa3', fontFamily: TILE, fontWeight: '700', border: '8px solid #1d4fa3', borderRadius: '12px', outline: '3px solid #1d4fa3', outlineOffset: '-18px', boxShadow: '0 14px 30px rgba(30,20,10,.4)', opacity: '0', whiteSpace: 'nowrap', ...style }, over, html);
const chip = tile({ left: '50%', top: '268px', fontSize: '54px', transform: 'translateX(-50%) rotate(-1.5deg)', textAlign: 'center' });
const credit = el({ left: '120px', right: '120px', top: '320px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', opacity: '0' });
const CREDIT_HTML = `<span style="font-size:92px">KETCHUP,</span><br><span style="font-size:92px">ANYONE? 🍅</span>`;
el({ position: 'relative', color: '#2a0c08', webkitTextStroke: '24px #2a0c08' }, credit, CREDIT_HTML);
el({ left: '0', right: '0', top: '0', color: '#fffaf0' }, credit, CREDIT_HTML);
const tagline = tile({ left: '50%', top: '1225px', fontSize: '42px', transform: 'translateX(-50%) rotate(-1deg)' }, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 36], t = 0) {
  camera.position.set(px + Math.sin(t * 0.5) * 0.02, py + Math.sin(t * 0.7 + 1) * 0.015, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(x, z, half) {
  light.target.position.set(x, 0, z);
  light.position.set(x + SUN.x, SUN.y, z + SUN.z);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}

/* -------------------------------------------------------------- the fights --- */

/**
 * A tomato fight between t0 and t1, staged for a tall frame: `n` tomatoes thrown down the middle of the street,
 * from the group nearest the camera (at z `near`) to the one further off (at z `far`) and back.
 */
function fight(t, t0, t1, n, near = 1.1, far = -1.8) {
  for (let k = 0; k < n && k < flying.length; k++) {
    const tm = flying[k], at = t0 + ((k * 0.37 + hash(k) * 0.6) % 1) * (t1 - t0 - 0.8), u = (t - at) / 0.8;
    if (u < 0 || u > 1) continue;
    tm.visible = true;
    const out = k % 2 === 0, sx = (hash(k + 1) - 0.5) * 0.9, ex = (hash(k + 3) - 0.5) * 1.1;
    const sz = out ? near : far, ez = out ? far - 0.3 + hash(k + 4) * 0.6 : near + 0.2 - hash(k + 4) * 0.6;
    tm.position.set(lerp(sx, ex, u), lerp(0.55, 0.35 + hash(k + 5) * 0.4, u) + Math.sin(u * Math.PI) * 0.55, lerp(sz, ez, u));
    tm.rotation.set(u * 9, u * 7, 0);
  }
}
/** Splats appear as the fight goes on (all of them by `full`), and wash away from `wash` on. */
function splatter(t, from, full, wash = Infinity, over = 1.2) {
  splats.forEach((s) => {
    const shown = t > lerp(from, full, s.userData.at);
    const clean = clamp((t - wash - s.userData.at * over) / 0.5);
    s.visible = shown && clean < 1;
    s.scale.setScalar(s.visible ? (1 - clean) * eBack(clamp((t - lerp(from, full, s.userData.at)) / 0.15)) * (0.9 + hash(s.id) * 0.8) : 0.001);
  });
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: the tomato whooshing in, a wet SPLAT on the lens, then the funeral's bass drum and the tuba's sigh.
  say(0.0, 'whoosh', 0.16, { dur: 0.32 });
  say(SPLAT_AT, 'slap', 0.5);
  say(SPLAT_AT, 'thud', 0.32, { pitch: 1.1 });
  say(SPLAT_AT + 0.6, 'thud', 0.1, { pitch: 0.7 });
  say(E(0) + 0.08, 'trombone', 0.2);
  // The parade: a drum roll and a cheer under the line, kept soft.
  for (let k = 0; k < 6; k++) say(T.parade + k * 0.12, 'tick', 0.08);
  say(CUT[1] + 0.2, 'crowd', 0.08, { dur: 1.6 });
  // The head comes off in the pause after "lost his head": a pop, a bonk, a boing as it rolls.
  say(T.falls - 0.05, 'pop', 0.12, { pitch: 0.8 });
  say(E(2) + 0.12, 'thud', 0.3, { pitch: 1.2 });
  say(E(2) + 0.35, 'boing', 0.26, { pitch: 0.8 });
  // The stall goes over after the line: crates, a crash, tomatoes everywhere.
  say(E(3) + 0.05, 'thud', 0.36, { pitch: 0.8 });
  say(E(3) + 0.1, 'clack', 0.3);
  for (let k = 0; k < 6; k++) say(E(3) + 0.2 + k * 0.09, 'slap', 0.14);
  // The fight: splats in the pause after the line, and a soft crowd under it.
  say(CUT[4] + 0.1, 'crowd', 0.09, { dur: 2.5 });
  for (let k = 0; k < 8; k++) say(E(4) + 0.08 + k * 0.12, 'slap', 0.18 + (k % 3) * 0.04);
  // Next year: baskets set down.
  say(T.baskets + 0.6, 'thud', 0.1, { pitch: 1.4 });
  // Banned: a stamp in the gap after the word; a whistle-ish chime for the arrest, after the line.
  say(T.banned + 0.45, 'thud', 0.22, { pitch: 0.9 });
  say(T.banned + 0.45, 'slap', 0.16);
  say(E(6) + 0.1, 'chime', 0.16, { pitch: 2349 });
  // The funeral: drum and tuba under the line, soft; the lid creaks; a choir-like chord for the tomato, after.
  for (let k = 0; k < 6; k++) say(T.band + k * 0.6, 'thud', 0.08, { pitch: 0.7 });
  say(T.inside - 0.3, 'creak', 0.12);
  [523.25, 659.25, 783.99, 1046.5].forEach((pitch, k) => say(E(7) + 0.08 + k * 0.05, 'chime', 0.12, { pitch }));
  // It worked: a cheer in the pause.
  say(E(8) + 0.05, 'crowd', 0.2, { dur: 1.2 });
  // Today: the lorry's engine and the tomatoes pouring, soft under the numbers.
  say(CUT[9] + 0.1, 'engine', 0.1, { dur: 2.0, pitch: 0.8 });
  for (let k = 0; k < 10; k++) say(T.tonnes + k * 0.1, 'roll', 0.05, { dur: 0.25 });
  // The rules: a squelch on "squash", then the two pistol shots, the second in the pause after the line.
  say(T.squash + 0.3, 'slap', 0.14);
  say(T.shot1, 'pop', 0.14, { pitch: 0.6 });
  say(E(10) + 0.12, 'pop', 0.32, { pitch: 0.5 });
  say(E(10) + 0.16, 'thud', 0.22, { pitch: 1.3 });
  // Afterwards: the hose, and a sparkle for the clean street in the gap after.
  say(T.wash, 'whoosh', 0.1, { dur: 2.2 });
  [1568, 2093, 2637].forEach((pitch, k) => say(E(11) + 0.05 + k * 0.08, 'chime', 0.14, { pitch }));
  say(T.credit, 'whoosh', 0.16, { dur: 0.45 });
  say(T.credit + 0.25, 'slap', 0.26);
  sounds.push(...follow.sounds(FOLLOW_AT));
}

/* ------------------------------------------------------------------ render --- */

const put = (p, x, z, facing = 0) => {
  p.position.set(x, 0, z); p.rotation.set(0, facing, 0); p.visible = true;
  p.body.position.set(0, 0, 0); p.body.rotation.set(0, 0, 0); p.arms(0.15, 0.15); p.mood('smile'); p.stain(0); p.head.visible = true; p.head.scale.setScalar(1);
};
const walk = (p, t, k = 0) => { p.body.position.y = Math.abs(Math.sin(t * 7 + k)) * 0.025; p.arms(Math.sin(t * 7 + k) * 0.35, -Math.sin(t * 7 + k) * 0.35); };
const throwing = (p, t, k = 0) => { const s = (t * 1.6 + hash(k)) % 1; p.arms(0.3, s < 0.6 ? lerp(0.2, 2.9, s / 0.6) : lerp(2.9, 0.2, (s - 0.6) / 0.4)); p.body.rotation.y = Math.sin(s * TAU) * 0.2; p.mood(k % 3 ? 'open' : 'smile'); };

/** The coffin on four shoulders, the band behind, walking slowly towards the camera; the coffin at `z`. */
function procession(t, open, z) {
  coffin.visible = true;
  coffin.position.set(0, 0.5 + Math.abs(Math.sin(t * 3)) * 0.01, z);
  coffin.open(open);
  bearers.forEach((b, k) => { put(b, (k % 2 ? 0.37 : -0.37), z + (k < 2 ? 0.35 : -0.35), 0); b.mood('sad'); b.arms(k % 2 ? 2.6 : 0.2, k % 2 ? 0.2 : 2.6); b.body.position.y = Math.abs(Math.sin(t * 3 + k)) * 0.012; });
  put(tubist, -0.35, z - 1.1, 0);
  tubist.mood('sad');
  tubist.arms(1.2, 1.2);
  put(drummer, 0.35, z - 1.1, 0);
  drummer.mood('sad');
  drummer.arms(1.0 + Math.abs(Math.sin(t * 3.3)) * 0.5, 0.9);
  // Mourners at the roadside with their heads bowed.
  crowd.slice(0, 6).forEach((p, k) => { put(p, (k % 2 ? 1 : -1) * 1.15, z + 0.6 - Math.floor(k / 2) * 0.7, (k % 2 ? -1 : 1) * 1.2); p.mood('sad'); p.head.rotation.x = 0.3; });
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  [...everyone, bigHead, ...otherHeads.map((o) => o.h), stall, coffin, lorry, ...flying, ...splats, hand, squashed, puddle, pistol, hose, pole, ...sparkles, earth].forEach((o) => { o.visible = false; });
  everyone.forEach((p) => { p.head.rotation.set(0, 0, 0); });
  stall.top.rotation.set(0, 0, 0);
  stall.top.position.set(0, 0, 0);

  let view;
  if (shot === 0) {
    procession(t, 1, lerp(-2.4, -2.1, prog(t, 0, CUT[1])));
    // A tomato flies straight at the lens; once it hits, the camera pushes in on the coffin as the glass clears.
    if (t < SPLAT_AT) { const tm = flying[0], u = t / SPLAT_AT; tm.visible = true; tm.position.set(lerp(0.4, 0.22, u), lerp(1.3, 0.92, u) + Math.sin(u * Math.PI) * 0.15, lerp(-2.5, 1.35, u * u)); tm.rotation.set(u * 8, u * 5, 0); }
    view = mix([0.25, 1.0, 1.75, 0, 0.75, -2.0, 40], [0.15, 0.88, 1.2, 0, 0.78, -2.0, 36], smooth(prog(t, SPLAT_AT, CUT[1])));
    frameLight(0, -2, 3);
  } else if (shot === 1 || shot === 2 || shot === 3) {
    // The parade: the big heads walking up the street between the townspeople; the stall at the roadside.
    stall.visible = true;
    stall.position.set(1.05, 0, -1.6);
    stall.rotation.y = -Math.PI / 2;
    const zWalk = lerp(-3.4, -1.3, smooth(prog(t, CUT[1], T.falls)));
    put(wearer, -0.15, zWalk, 0);
    otherHeads.forEach(({ p, h }, k) => { put(p, k ? 0.55 : -0.75, zWalk - 0.9 - k * 0.4, 0); walk(p, t, k); p.head.visible = false; h.visible = true; h.position.set(p.position.x, 0.55 + p.body.position.y, p.position.z); h.rotation.y = Math.sin(t * 2 + k) * 0.15; });
    crowd.forEach((p, k) => { put(p, (k % 2 ? 1 : -1) * (1.15 + (k % 3) * 0.08), 0.6 - Math.floor(k / 2) * 0.75, (k % 2 ? -1 : 1) * 1.3); p.arms(2.4 + Math.sin(t * 6 + k) * 0.3, 0.2); });
    // His own big head, until it comes off.
    const off = clamp((t - T.falls) / 0.9);
    bigHead.visible = true;
    if (t < T.falls) {
      walk(wearer, t);
      wearer.head.visible = false;
      bigHead.position.set(wearer.position.x, 0.55 + wearer.body.position.y, wearer.position.z);
      bigHead.rotation.set(0, Math.sin(t * 2) * 0.12, 0);
    } else {
      // Up, a somersault, and down on the cobbles, where it rolls away a little.
      wearer.head.visible = true;
      const roll = clamp((t - T.falls - 0.9) / 1.2);
      bigHead.position.set(wearer.position.x - off * 0.55 - roll * 0.4, off < 1 ? 0.55 + Math.sin(off * Math.PI) * 0.6 - off * 0.27 : 0.28, wearer.position.z - off * 0.1 - roll * 0.5);
      bigHead.visible = shot === 2;
      bigHead.rotation.set(off * 4 + roll * 3, 0, -off * 1.2 - roll * 2);
      wearer.mood(t > T.literally ? 'open' : 'smile');
      wearer.head.scale.setScalar(1 + (t > T.literally && t < T.literally + 0.4 ? Math.sin((t - T.literally) * 30) * 0.06 : 0));
    }
    if (shot === 3) {
      // Hopping mad, he barges into the stall, which goes over and spills its tomatoes.
      wearer.mood('angry');
      const charge = smooth(prog(t, T.angry + 0.4, T.crash));
      wearer.position.set(lerp(-0.15, 0.55, charge), 0, lerp(wearer.position.z, -1.6, charge));
      wearer.rotation.y = lerp(0, Math.PI / 2, charge);
      wearer.body.position.y = Math.abs(Math.sin(t * 16)) * 0.05;
      wearer.arms(2.2 + Math.sin(t * 18) * 0.6, 2.2 - Math.sin(t * 18) * 0.6);
      const over = smooth(prog(t, T.crash, T.crash + 0.45));
      stall.top.rotation.x = -over * 1.4;
      stall.top.position.set(0, -over * 0.25, over * 0.25);
      crowd.forEach((p) => { if (t > T.crash) p.mood('open'); });
      // The crates' tomatoes bounce out across the cobbles.
      flying.slice(0, 14).forEach((tm, k) => {
        const u = clamp((t - T.crash - 0.15 - k * 0.03) / 1.4);
        if (u <= 0) return;
        tm.visible = true;
        const dx = -0.3 - hash(k + 20) * 1.4, dz = (hash(k + 21) - 0.3) * 1.6;
        tm.position.set(1.05 + dx * u, 0.07 + Math.abs(Math.sin(u * Math.PI * 2.5)) * 0.35 * (1 - u), -1.6 + dz * u);
        tm.rotation.set(u * 12, 0, u * 9);
      });
    }
    if (shot === 1) view = mix([0.3, 1.5, 2.6, 0, 0.55, -2.4, 38], [0.25, 1.35, 2.2, 0, 0.55, -2.4, 38], prog(t, CUT[1], CUT[2]));
    else if (shot === 2) view = [-0.05, 0.95, wearer.position.z + 1.55, -0.05, 0.6, wearer.position.z - 0.2, 34];
    else view = mix([-0.4, 1.15, 0.9, 0.55, 0.45, -1.6, 38], [-0.45, 1.2, 1.0, 0.65, 0.4, -1.6, 38], prog(t, CUT[3], CUT[4]));
    frameLight(0, -1.6, 3);
  } else if (shot === 4) {
    crowd.forEach((p, k) => { const front = k < 5; put(p, front ? -0.44 + k * 0.22 : -0.62 + (k - 5) * 0.2, front ? 1.1 + (k % 2) * 0.22 : -1.8 - (k % 2) * 0.3, front ? Math.PI + (hash(k) - 0.5) * 0.6 : (hash(k) - 0.5) * 0.6); throwing(p, t, k); p.stain(clamp((t - CUT[4]) / 2.5) * (0.3 + hash(k + 1) * 0.7)); });
    fight(t, CUT[4], CUT[5] + 0.3, 40);
    splatter(t, CUT[4] + 0.3, CUT[5] - 0.2);
    view = mix([0.1, 1.25, 3.25, 0, 0.5, -0.7, 40], [0.08, 1.2, 3.05, 0, 0.5, -0.7, 40], prog(t, CUT[4], CUT[5]));
    frameLight(0, -1, 4);
  } else if (shot === 5) {
    // A year on: they come back up the street, arms full of their own tomatoes.
    crowd.slice(0, 8).forEach((p, k) => {
      put(p, (k % 2 ? 0.35 : -0.35) + (k % 4 > 1 ? 0.35 : -0.35), lerp(-3.2, -0.6, prog(t, CUT[5], CUT[6])) - Math.floor(k / 4) * 0.9, 0);
      walk(p, t, k);
      p.arms(0.25, 0.25, 1.1);
    });
    flying.slice(0, 16).forEach((tm, k) => { const p = crowd[k % 8]; tm.visible = true; tm.position.set(p.position.x + ((k >> 3) ? 0.05 : -0.05), 0.42 + (k >> 3) * 0.08, p.position.z + 0.17); tm.rotation.set(0, k, 0); });
    view = [0.2, 1.05, 1.6, 0, 0.5, -1.6, 38];
    frameLight(0, -1.5, 3);
  } else if (shot === 6) {
    // The guard marches one of them off by the arm, past the others.
    const z = lerp(-2.6, -0.6, prog(t, CUT[6], CUT[7]));
    put(guard, 0.18, z, 0);
    walk(guard, t);
    guard.mood(t > T.banned ? 'angry' : 'smile');
    guard.arms(0.2, 1.2);
    const caught = crowd[1];
    put(caught, -0.18, z + 0.05, 0);
    walk(caught, t, 1);
    caught.mood('sad');
    caught.stain(0.8);
    caught.arms(0.3, 0.6);
    crowd.slice(2, 8).forEach((p, k) => { put(p, (k % 2 ? 1 : -1) * 1.15, z + 0.4 - Math.floor(k / 2) * 0.7, (k % 2 ? -1 : 1) * 1.2); p.mood('open'); p.stain(0.6); });
    view = [0.15, 1.0, z + 1.65, 0, 0.5, z - 0.1, 36];
    frameLight(0, z, 3);
  } else if (shot === 7) {
    procession(t, smooth(prog(t, T.inside - 0.2, T.inside + 0.6)), lerp(-1.8, -1.2, prog(t, CUT[7], CUT[8])));
    const z = coffin.position.z;
    const reveal = smooth(prog(t, T.inside, T.reveal + 0.4));
    view = mix([0.6, 1.2, z + 2.3, 0, 0.7, z - 0.2, 36], [0.15, 1.45, z + 0.95, 0, 0.75, z, 34], reveal);
    frameLight(0, z, 3);
  } else if (shot === 8) {
    // Allowed back: everybody cheering, tomatoes flying again.
    crowd.forEach((p, k) => { const front = k < 5; put(p, front ? -0.44 + k * 0.22 : -0.62 + (k - 5) * 0.2, front ? 1.1 + (k % 2) * 0.22 : -1.8 - (k % 2) * 0.3, front ? Math.PI : 0); p.arms(2.7 + Math.sin(t * 9 + k) * 0.3, 2.7 - Math.sin(t * 9 + k) * 0.3); p.body.position.y = Math.abs(Math.sin(t * 8 + k)) * 0.06; p.mood('open'); });
    fight(t, CUT[8] + 0.6, CUT[9] + 0.3, 24);
    view = mix([0.1, 1.25, 3.25, 0, 0.5, -0.7, 40], [0.08, 1.2, 3.05, 0, 0.5, -0.7, 40], prog(t, CUT[8], CUT[9]));
    frameLight(0, -1, 4);
  } else if (shot === 9) {
    // Today: the street packed with white T-shirts going red, and a lorry tipping its load into them.
    today.forEach((p, k) => { put(p, ((k % 5) - 2) * 0.62 + (hash(k) - 0.5) * 0.2, 1.4 - Math.floor(k / 5) * 0.75 - (k > 14 ? 1.8 : 0), (hash(k + 2) - 0.5) * 1.6); throwing(p, t, k); p.stain(clamp((t - CUT[9]) / 4) * (0.4 + hash(k) * 0.6)); });
    lorry.visible = true;
    lorry.position.set(0, 0, lerp(-6.5, -4.2, smooth(prog(t, CUT[9], T.tonnes))));
    lorry.tip(smooth(prog(t, T.tonnes - 0.2, T.tonnes + 1.0)));
    fight(t, CUT[9], CUT[10], 40, 1.8);
    splatter(t, CUT[9] - 3, CUT[9]);
    view = mix([0.1, 2.9, 3.6, 0, 0.3, -2.4, 40], [0.05, 3.1, 3.3, 0, 0.3, -2.6, 40], prog(t, CUT[9], CUT[10]));
    frameLight(0, -1.5, 5);
  } else if (shot === 10 && t < C(10, 4) - 0.1) {
    // It starts: someone shins up the greasy pole in the middle of the crowd; at "ham" it drops and they cheer.
    pole.visible = true;
    const climber = today[0], up = smooth(prog(t, CUT[10], T.ham));
    put(climber, 0.12, -0.5, Math.PI);
    climber.position.y = lerp(0.1, 1.3, up) + Math.abs(Math.sin(t * 10)) * 0.03;
    climber.arms(2.8 + Math.sin(t * 10) * 0.2, 2.8 - Math.sin(t * 10) * 0.2);
    pole.userData.ham.position.y = t < T.ham ? 2.3 : Math.max(0.12, 2.3 - (t - T.ham) ** 2 * 9);
    pole.userData.ham.rotation.z = t < T.ham ? Math.sin(t * 3) * 0.1 : (t - T.ham) * 6;
    today.slice(1, 11).forEach((p, k) => { put(p, Math.cos(k * 0.63) * 0.75, -0.6 + Math.sin(k * 0.63) * 0.65, Math.atan2(-Math.cos(k * 0.63), -Math.sin(k * 0.63))); p.stain(0); p.arms(2.5 + Math.sin(t * 9 + k) * 0.3, 2.5 - Math.sin(t * 9 + k) * 0.3); p.mood(t > T.ham ? 'open' : 'smile'); p.body.position.y = t > T.ham ? Math.abs(Math.sin(t * 8 + k)) * 0.06 : 0; });
    view = mix([0.3, 0.9, 2.2, 0, 1.05, -0.5, 40], [0.25, 1.1, 2.3, 0, 1.4, -0.5, 40], smooth(prog(t, CUT[10], T.ham + 0.3)));
    frameLight(0, -0.5, 3);
  } else if (shot === 10) {
    if (t < T.shot1 - 0.15) {
      // Rule one: a big clay hand squashes a tomato flat before it is thrown.
      const press = smooth(prog(t, T.squash - 0.1, T.squash + 0.4));
      squashed.visible = true;
      squashed.position.set(0, 0.13 * (1 - press * 0.75), 0);
      squashed.scale.set(2.2 * (1 + press * 0.5), 2.2 * (1 - press * 0.7), 2.2 * (1 + press * 0.5));
      puddle.visible = press > 0.6;
      puddle.position.set(0, 0.005, 0);
      puddle.scale.setScalar(2.2 * eBack(prog(t, T.squash + 0.2, T.squash + 0.5)));
      hand.visible = true;
      hand.position.set(0.02, lerp(0.75, 0.2, press) + 0.05, 0.05);
      hand.rotation.set(0.05, 0.3, 0);
      view = [0.0, 0.85, 1.25, 0, 0.18, 0, 34];
      frameLight(0, 0, 1.5);
    } else {
      // Rule two: the toy pistol goes off twice; at the second, everyone stops.
      pistol.visible = true;
      pistol.position.set(0.3, 0.85, -0.2);
      pistol.scale.setScalar(0.85);
      pistol.rotation.set(-1.0, -0.45, 0);
      const pop = Math.max(prog(t, T.shot1, T.shot1 + 0.25) * (t < T.shot1 + 0.7 ? 1 : 0), prog(t, E(10) + 0.12, E(10) + 0.4));
      pistol.userData.flag.visible = pistol.userData.stick.visible = pop > 0;
      pistol.userData.flag.scale.setScalar(Math.max(0.01, eBack(pop)));
      today.slice(0, 10).forEach((p, k) => { put(p, ((k % 5) - 2) * 0.55, -0.6 - Math.floor(k / 5) * 0.7, 0); p.stain(0.9); p.rotation.y = (hash(k) - 0.5) * 0.8; t > E(10) + 0.12 ? p.arms(0.1, 0.1) : throwing(p, t, k); if (t > E(10) + 0.12) p.mood('open'); });
      view = [0.35, 1.25, 1.75, 0.12, 0.95, -0.35, 38];
      frameLight(0, -0.5, 3);
    }
  } else if (shot === 11) {
    // Afterwards: the hose sweeps the street; the splats wash off and the cobbles sparkle.
    hose.visible = true;
    hose.position.set(-0.12, 0.98, 1.55);
    hose.rotation.set(-0.3, -0.08 + Math.sin(t * 1.4) * 0.14, 0);
    hose.userData.jet.scale.set(1, 1, 1 + Math.sin(t * 20) * 0.03);
    // The splats go one by one across the whole line, so the washing is seen happening.
    splatter(t, -10, -9, T.wash, Math.max(1.2, T.clean - T.wash - 0.4));
    sparkles.forEach((s, k) => { s.visible = t > T.clean - 0.3 + k * 0.05; s.rotation.set(t * 3, t * 2, 0); s.scale.setScalar(Math.max(0.001, Math.abs(Math.sin(t * 6 + k)))); });
    view = mix([0.4, 1.6, 3.0, 0, 0.35, -1.6, 40], [0.3, 1.5, 2.6, 0, 0.35, -1.6, 40], prog(t, CUT[11], CUT[12]));
    frameLight(0, -1, 4);
  } else {
    // The post-credit beat: the Earth bounces into the clean street, and gets hit by one last tomato.
    const pop = eBack(prog(t, T.credit, T.credit + 0.35));
    earth.visible = true;
    earth.position.set(0, 0.9 * pop + 0.25, -1.2);
    earth.scale.setScalar(Math.max(0.01, pop * 0.62));
    earth.pose(t, { look: Math.sin((t - T.credit) * 2.6) * 0.6, bounce: 0.5 });
    earthSplat.visible = t > T.credit + 0.25;
    earthSplat.scale.setScalar(1.4 * eBack(prog(t, T.credit + 0.25, T.credit + 0.45)));
    view = [0, 1.1, 1.7, 0, 1.08, -1.2, 36];
    frameLight(0, -1, 3);
  }
  aim(view, t);
  // Something new every couple of seconds: a quick push-in on alternate captions (not in the hook, which moves on its own).
  if (shot > 0 && shot < 12) { camera.fov = view[6] * punchIn(VOICE, clock, t); camera.updateProjectionMatrix(); }
  if (pistol.visible) { pistol.updateMatrixWorld(); pistol.userData.flag.quaternion.copy(pistol.quaternion).invert().multiply(camera.quaternion); }

  /* The overlays. */
  hook.update(t);
  const slide = prog(t, SPLAT_AT + 0.25, SPLAT_AT + 0.9);
  lensSplat.style.opacity = String(t < SPLAT_AT ? 0 : 1 - slide * slide);
  lensSplat.style.transform = `translateY(${slide * 500}px) scale(${eBack(prog(t, SPLAT_AT, SPLAT_AT + 0.12)) * (1 + slide * 0.1)})`;
  const showChip = (html, from) => { chip.innerHTML = html; chip.style.opacity = String(clamp(prog(t, from - 0.1, from + 0.1))); };
  chip.style.opacity = '0';
  if (shot === 1) showChip('📍 Buñol, Spain · 1945', CUT[1] + 0.3);
  if (shot === 5) showChip('1946 🧺🍅', CUT[5] + 0.2);
  if (shot === 6 && t > T.banned) showChip('🚫 BANNED', T.banned);
  if (shot === 7) showChip(t < T.inside ? '1957 · a funeral 🎺' : 'R.I.P. 🍅', t < T.inside ? CUT[7] + 0.2 : T.reveal);
  if (shot === 8) showChip('✅ Allowed back, for good', T.cheer + 0.3);
  if (shot === 9) showChip(`👥 20,000 people${t > T.tonnes ? '<br>🍅 145 tonnes' : ''}${t > T.hour ? ' · ⏱️ 1 hour' : ''}`, T.people);
  if (shot === 10 && t < C(10, 4) - 0.1) showChip(t < T.ham ? 'First: the greasy pole 🍖' : 'Ham down. GO! 🍅', t < T.ham ? T.pole : T.ham);
  else if (shot === 10) showChip(t < T.shot1 - 0.15 ? 'Rule 1: squash it first ✋' : 'Rule 2: stop at the 2nd shot 🛑', t < T.shot1 - 0.15 ? T.squash : T.shot1);
  if (shot === 11 && t > T.clean - 0.2) showChip('✨ Cleaner than before', T.clean - 0.2);
  credit.style.opacity = String(shot === 12 ? clamp(prog(t, T.credit + 0.2, T.credit + 0.4)) : 0);
  tagline.style.opacity = String(shot === 12 ? clamp(prog(t, T.credit + 0.5, T.credit + 0.7)) : 0);
  follow.update(t, shot === 12 ? FOLLOW_AT : Infinity);
  showCaption(t);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // A Spanish street band: nylon guitar and marimba over the Andalusian chords, hand claps.
  // The first scene is a moment long: the music's soft opening would otherwise muffle the hook.
  music: { mood: 'fiesta', seed: 1945, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[1], kind: 'statement' }, { start: CUT[1], end: CUT[4], kind: 'device' }, { start: CUT[4], end: CUT[7], kind: 'statement' }, { start: CUT[7], end: CUT[8], kind: 'device' }, { start: CUT[8], end: CUT[12], kind: 'statement' }, { start: CUT[12], end: DURATION, kind: 'end' }], drops: [T.fight] },
  info: { cover: +Math.min(E(0) + 0.1, CUT[1] - 0.35).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), fonts: [document.fonts.check('800 72px "Arial Rounded MT Bold"'), document.fonts.check('700 54px "Chalkboard SE"')] },
});
