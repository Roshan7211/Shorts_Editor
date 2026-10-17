/*
 * Why only your key opens your door.
 *
 * A narrated explainer in ten shots, cut to the voice: a key rattles in a
 * front door; the lock is shown cut in half, with its five sprung stacks of
 * pins; each stack is split at its own height; with no key, and with the wrong
 * key, the splits miss the barrel's edge and it jams; the right key brings all
 * five level, the barrel turns and the door opens; one cut half a millimetre
 * out locks it again; and the key is left as what it is, five numbers in metal.
 *
 * The lock is real (lock.js): the pins ride whatever key is under them, so
 * nothing here is posed. It stands on a locksmith's bench (world.js), out of
 * focus behind it. Every shot is framed for the phone, not the file: tall
 * phones show only the middle 886px, and Shorts lays its own buttons over the
 * top, the bottom and the right, so what matters is kept inside SAFE. voice.js says when each caption of script.js is
 * spoken, and every shot, move and sound is timed from that.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { H, W, createStage, finish } from './stage.js';
import { V, canvasTexture, clamp, eBack, eOut, glowTexture, prog, rng, smooth } from './common3d.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { BACK, BARREL, BLADE, CODE, COLLAR, FRONT, HALF_MM, HEAD, LINE, PINS, PIN_R, WRONG, bladeGeometry, buildKey, buildLock, cut, edge, foot, stand } from './lock.js';
import { buildWorkshop } from './world.js';

const RAD = Math.PI / 180;
const lerp = (a, b, p) => a + (b - a) * p;

/* ------------------------------------------------------------- the timing --- */

// Lines follow each other a breath apart; after the barrel turns the door is given time to open.
const LEAD = 0.12, GAP = 0.3, PAYOFF = 1.55, TAIL = 0.75;
const starts = [];
{
  let at = LEAD;
  VOICE.forEach((v, i) => { starts.push(at); at += v.duration + GAP + (i === 6 ? PAYOFF : 0); });
}
/** When caption k of line i begins, and when line i ends. */
const C = (i, k) => starts[i] + VOICE[i].captions[k][0];
const E = (i) => starts[i] + VOICE[i].duration;
const DURATION = Math.ceil((E(8) + TAIL) * 30) / 30;
/** Each shot is cut to just before its line; the door opens in the pause after line 6. */
const CUT = starts.map((s, i) => (i ? s - 0.14 : 0));
const OPEN = E(6) + 0.14;

/* -------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 30,
  tint: '#dfe6ff',
  backdrop: ['#1c2566', '#10153d', '#070a20'],
  envIntensity: 0.75,
  hemi: ['#dfe6ff', '#4a3526', 0.5],
  key: { color: '#fff4e4', intensity: 2.3, position: [-7, 12, 15] },
  shadow: 13,
  // Sharp at the lock, soft by the wall behind it.
  lens: { focus: 24, aperture: 0.0007, maxblur: 0.005 },
  bloom: [0.3, 0.55, 1.0],
});
{
  const rim = new THREE.DirectionalLight('#9fc0ff', 1.1);
  rim.position.set(9, 5, -6);
  scene.add(rim);
}
const glow = glowTexture();
// A point this far in from the frame's edges is seen on any phone, clear of what Shorts draws over the video.
const SAFE = { left: 117, right: 963, top: 240, bottom: 1540, rail: 818 };

const shop = buildWorkshop();
scene.add(shop.world);

/* --------------------------------------------------------------- the lock --- */

const RED = '#ff4b3e', GREEN = '#21cf7c';
const rig = new THREE.Group();
const works = buildLock();
rig.add(works.lock, shop.stand);
scene.add(rig);

const HEIGHTS = { right: CODE.map(cut), wrong: WRONG.map(cut) };
const keys = { right: buildKey(CODE, GREEN), wrong: buildKey(WRONG, RED) };
works.lock.add(keys.right, keys.wrong);

/** The right key with its middle cut `d` of half a millimetre too deep; the blades are kept, as it is recut over a few frames. */
const recut = new Map();
function miscut(d) {
  const step = Math.round(d * 20);
  const heights = HEIGHTS.right.map((h, i) => (i === 2 ? h - (step / 20) * HALF_MM : h));
  if (!recut.has(step)) recut.set(step, bladeGeometry(heights));
  keys.right.blade.geometry = recut.get(step);
  return edge(heights);
}
const RIDE = { right: edge(HEIGHTS.right), wrong: edge(HEIGHTS.wrong) };

/* What is drawn over the lock to say what it is doing: a bar where each stack splits, the part of a pin that
   is in the way, the edge of the barrel as a broken line, and the beam along it when every split is on it. */
const WHITE = [1.7, 1.7, 1.7], BAD = [3.4, 0.42, 0.3], GOOD = [0.35, 3.0, 1.15];
const lit = (rgb, opacity = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(...rgb), transparent: true, opacity, toneMapped: false, depthWrite: false });
const FRONT_Z = PIN_R + 0.05;
const bars = PINS.map((x) => {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.055, 0.02), lit(WHITE));
  bar.position.set(x, 0, FRONT_Z);
  works.lock.add(bar);
  return bar;
});
const blocks = PINS.map((x) => {
  const block = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.2, 0.15), transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  block.position.set(x, 0, FRONT_Z - 0.02);
  works.lock.add(block);
  return block;
});
const dashes = new THREE.Mesh(new THREE.PlaneGeometry(BACK - FRONT + 0.7, 0.05), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, toneMapped: false, depthWrite: false, map: canvasTexture(64, 8, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w * 0.55, h); }) }));
dashes.material.map.wrapS = THREE.RepeatWrapping;
dashes.material.map.repeat.set(26, 1);
dashes.position.set(0, LINE, FRONT_Z + 0.01);
const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.085).translate(0.5, 0, 0), lit(GOOD, 0));
beam.position.set(FRONT - 0.35, LINE, FRONT_Z + 0.02);
const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: new THREE.Color(0.5, 3, 1.3), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
spark.scale.set(1.6, 1.6, 1);
// The line from split to split, that shows they are at five different heights.
const zigzag = [0, 1, 2, 3].map(() => new THREE.Mesh(new THREE.PlaneGeometry(1, 0.035).translate(0.5, 0, 0), lit(WHITE, 0)));
works.lock.add(dashes, beam, spark, ...zigzag);

/* --------------------------------------------------------------- the door --- */

const DOOR = { w: 9, h: 24, x: -2.7, y: 0.4 };
const door = new THREE.Group();
const leaf = new THREE.Group();
const doorKeys = { right: buildKey(CODE, GREEN), wrong: buildKey(WRONG, RED) };
const hand = new THREE.Group(), keyhole = new THREE.Group();
const within = new THREE.PointLight('#ffc978', 0, 40, 1.4);
{
  const rand = rng(77);
  const paint = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#12586f';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '0,20,40'},${rand() * 0.035})`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 12 + rand() * 60);
    }
  });
  paint.wrapS = paint.wrapT = THREE.RepeatWrapping;
  paint.repeat.set(3, 6);
  const painted = (shade) => new THREE.MeshPhysicalMaterial({ map: paint, color: shade, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.35 });
  const add = (mesh, x, y, z, to = leaf) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; to.add(mesh); return mesh; };
  // The leaf hangs from its right edge, and is drawn from there.
  leaf.position.x = DOOR.w / 2;
  const mid = -DOOR.w / 2;
  add(new THREE.Mesh(new RoundedBoxGeometry(DOOR.w, DOOR.h, 0.6, 4, 0.08), painted('#ffffff')), mid, 0, -0.3);
  for (const y of [7.1, -6.3]) {
    add(new THREE.Mesh(new RoundedBoxGeometry(6.7, 7.6, 0.2, 4, 0.09), painted('#d6ecf5')), mid, y, 0.02);
    add(new THREE.Mesh(new RoundedBoxGeometry(5.5, 6.4, 0.2, 4, 0.09), painted('#b9d7e2')), mid, y, 0.1);
  }
  // The lock's face: a brass rose, and in it the end of the barrel with its slot.
  const brass = new THREE.MeshPhysicalMaterial({ color: '#e0ab42', metalness: 0.95, roughness: 0.24, clearcoat: 0.4 });
  const brushed = new THREE.MeshPhysicalMaterial({ color: '#f0c665', metalness: 0.9, roughness: 0.34 });
  const lx = DOOR.x - DOOR.w / 2;
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.62, 1.72, 0.2, 72).rotateX(Math.PI / 2), brass), lx, DOOR.y, 0.1);
  add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 16, 72), brass), lx, DOOR.y, 0.2);
  keyhole.position.set(lx, DOOR.y, 0.2);
  add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.04, 0.14, 64).rotateX(Math.PI / 2), brushed), 0, 0, 0.07, keyhole);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 1.2, 0.03), new THREE.MeshStandardMaterial({ color: '#1a1206', roughness: 0.9 }));
  slot.position.set(0, -0.275, 0.145);
  keyhole.add(slot);
  leaf.add(keyhole);
  // A key held to the slot: it points into the door, and turns about the barrel's axis.
  hand.position.set(lx, DOOR.y, 0.36 + BLADE.shoulder);
  hand.rotation.y = Math.PI / 2;
  hand.add(doorKeys.right, doorKeys.wrong);
  leaf.add(hand);
  door.add(leaf);
  // The frame it shuts against, the wall, and the lit hall behind.
  const trim = new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.6 });
  const wall = new THREE.MeshStandardMaterial({ color: '#d8c9b4', roughness: 0.9 });
  for (const side of [-1, 1]) {
    add(new THREE.Mesh(new RoundedBoxGeometry(1.1, DOOR.h + 2, 1.0, 3, 0.06), trim), side * (DOOR.w / 2 + 0.62), 0, -0.1, door);
    add(new THREE.Mesh(new THREE.BoxGeometry(40, DOOR.h + 2, 0.4), wall), side * (DOOR.w / 2 + 21.1), 0, -0.3, door);
  }
  const hall = new THREE.Mesh(new THREE.PlaneGeometry(60, 50), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.93, 0.5), toneMapped: false }));
  hall.position.set(0, 0, -9);
  door.add(hall);
  within.position.set(-DOOR.w / 2 + 0.2, DOOR.y, -2.2);
  door.add(within);
  scene.add(door);
}

/* ---------------------------------------------------------------- the key --- */

const hero = new THREE.Group();
const heroKey = buildKey(CODE, GREEN);
const sweep = new THREE.PointLight('#ffffff', 0, 9, 1.6);
const fill = new THREE.PointLight('#dfe8ff', 22, 30, 1.5);
fill.position.set(-1, 3, 9);
hero.add(heroKey, sweep, fill);
scene.add(hero);

/* -------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); parent.appendChild(d); return d; };
// The corners fall away a little, as through a lens, and the eye is kept in the middle.
el({ inset: '0', background: 'radial-gradient(ellipse 78% 62% at 50% 44%, rgba(0,0,0,0) 55%, rgba(2,4,18,.5) 100%)' });
const FONT = '"Montserrat", "Montserrat ExtraBold", "Arial Rounded MT Bold", sans-serif';
const INK = '#080b22';

// Captions: one at a time, in capitals with a dark edge so they read over anything. They are kept to the 600px
// in the middle, which on a tall phone is clear of the buttons Shorts stacks down the right of the picture.
const EMPH = ['#ffe14a', '#ffe14a', '#ffe14a', '#ff6f61', '#ff6f61', '#57f2a2', '#57f2a2', '#ff6f61', '#ffe14a'];
const caption = el({ left: '240px', right: '240px', top: '1186px', textAlign: 'center', textWrap: 'balance', fontFamily: FONT, fontWeight: '800', fontSize: '72px', lineHeight: '1.08', textTransform: 'uppercase', letterSpacing: '-.01em' });
const edgeText = el({ position: 'relative', color: INK, webkitTextStroke: `18px ${INK}`, textShadow: '0 10px 24px rgba(0,0,0,.5)' }, caption);
const faceText = el({ left: '0', right: '0', top: '0', color: '#fff' }, caption);
const CAPTIONS = [];
LINES.forEach((line, i) => line.forEach((c, k) => {
  const html = shown(c).replace(/[.,]+(\*?)$/, '$1').replace(/\*(.+?)\*/g, `<span style="color:${EMPH[i]}">$1</span>`);
  CAPTIONS.push({ from: i + k ? C(i, k) - 0.05 : 0, to: k + 1 < line.length ? C(i, k + 1) - 0.05 : E(i) + 0.14, html });
}));
CAPTIONS.push({ from: OPEN + 0.3, to: CUT[7] - 0.08, html: `<span style="color:${EMPH[6]}">Unlocked</span>` });
let captioned = null;

// Half a millimetre: seen through a loupe held over the middle stack, and measured in it.
const LOUPE = { x: 667, y: 474, r: 208, span: 0.9 };
const loupe = el({ left: `${LOUPE.x}px`, top: `${LOUPE.y}px`, width: '0', height: '0', opacity: '0' });
el({ left: `${-LOUPE.r}px`, top: `${-LOUPE.r}px`, width: `${LOUPE.r * 2}px`, height: `${LOUPE.r * 2}px`, borderRadius: '50%', border: '10px solid #fff', boxSizing: 'border-box', boxShadow: '0 16px 44px rgba(0,0,0,.6), inset 0 0 0 4px rgba(8,11,34,.55), inset 0 0 50px rgba(8,11,34,.45)' }, loupe);
const stem = el({ left: '-4px', top: `${LOUPE.r - 2}px`, width: '8px', background: '#fff', borderRadius: '4px', boxShadow: '0 4px 12px rgba(0,0,0,.5)' }, loupe);
const gauge = el({ width: '0', height: '0', opacity: '0' }, loupe);
const gaugeGap = el({ left: '0', top: '0', width: '44px', borderTop: '6px solid #fff', borderBottom: '6px solid #fff', boxSizing: 'border-box' }, gauge);
const gaugeTag = el({ left: '-150px', top: '-128px', padding: '8px 20px 10px', borderRadius: '20px', background: '#ff4b3e', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '52px', whiteSpace: 'nowrap', boxShadow: '0 8px 22px rgba(0,0,0,.45)' }, gauge);
gaugeTag.textContent = '0.5 mm';

// The key's code: a digit for each cut, in a row like the boxes a password is typed into, each tied to its cut.
const SVG = 'http://www.w3.org/2000/svg';
const ties = document.createElementNS(SVG, 'svg');
ties.setAttribute('viewBox', `0 0 ${W} ${H}`);
Object.assign(ties.style, { position: 'absolute', left: '0', top: '0', width: `${W}px`, height: `${H}px` });
over.appendChild(ties);
const BOX = { w: 132, h: 156, top: 430, pitch: 150 };
const digits = CODE.map((code, i) => {
  const tie = document.createElementNS(SVG, 'line'), dot = document.createElementNS(SVG, 'circle');
  for (const [k, v] of Object.entries({ stroke: '#fff', 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0 })) tie.setAttribute(k, v);
  for (const [k, v] of Object.entries({ r: 10, fill: '#fff', opacity: 0 })) dot.setAttribute(k, v);
  ties.append(tie, dot);
  const x = W / 2 + (i - 2) * BOX.pitch;
  const box = el({ left: `${x - BOX.w / 2}px`, top: `${BOX.top}px`, width: `${BOX.w}px`, height: `${BOX.h}px`, borderRadius: '30px', background: 'rgba(9,13,40,.9)', border: '6px solid #fff', boxSizing: 'border-box', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '104px', lineHeight: `${BOX.h - 14}px`, textAlign: 'center', boxShadow: '0 12px 30px rgba(0,0,0,.5)', opacity: '0' });
  box.textContent = String(code);
  return { box, tie, dot, x };
});

/** Where a point of the world is on the page. */
const P = V(0, 0, 0);
function onPage(object, x, y, z = 0) {
  // The camera has been moved for this frame but not yet drawn from: without this it answers for the frame before.
  camera.updateMatrixWorld();
  object.updateWorldMatrix(true, false);
  P.set(x, y, z).applyMatrix4(object.matrixWorld).project(camera);
  return [(P.x * 0.5 + 0.5) * W, (-P.y * 0.5 + 0.5) * H];
}

/* -------------------------------------------------------------- the camera --- */

const PER_UNIT = (dist) => H / (2 * dist * Math.tan(15 * RAD));
/**
 * A view of the lock: turned `yaw` and raised `pitch` degrees about it, from
 * `dist` away, with the point (x, y) of the cut `down` pixels from the top.
 */
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const look = V(0, 0, 0);
/** How far the camera is from what it is looking at: where the lens is focused. */
let reach = 24;
function view([yaw, pitch, dist, x, y, down], shake = 0, t = 0) {
  reach = dist;
  look.set(x + Math.sin(t * 61) * shake, y - (H / 2 - down) / PER_UNIT(dist) + Math.cos(t * 53) * shake, 0);
  const a = (yaw + Math.sin(t * 0.7) * 0.6) * RAD, b = (pitch + Math.sin(t * 0.9 + 1) * 0.4) * RAD;
  camera.position.set(look.x + dist * Math.sin(a) * Math.cos(b), look.y + dist * Math.sin(b), dist * Math.cos(a) * Math.cos(b));
  camera.lookAt(look);
}

/** The lock and the key home in it, as wide as the safe frame allows; and the lock alone. Both stand between the safe top and the captions. */
const FIT = (from, to) => H / (2 * Math.tan(15 * RAD)) / ((SAFE.right - SAFE.left) / (to - from));
const WHOLE = [(HEAD + BACK + 0.22) / 2, FIT(HEAD, BACK + 0.22) * 1.02], ALONE = [(FRONT - COLLAR + BACK + 0.22) / 2, 24.6];
const withKey = (yaw, pitch, closer = 1) => [yaw, pitch, WHOLE[1] * closer, WHOLE[0], 1.52, 692];
const alone = (yaw, pitch, closer = 1) => [yaw, pitch, ALONE[1] * closer, ALONE[0], 1.52, 704];

// The loupe: the same lock through a second camera, four times closer, shown in a round glass held to the first.
const loupeCamera = new THREE.PerspectiveCamera(6, 1, 1, 60);
loupeCamera.position.set(PINS[2], LINE - 0.02, LOUPE.span / 2 / Math.tan(3 * RAD));
loupeCamera.lookAt(PINS[2], LINE - 0.02, 0);
const loupeView = new THREE.WebGLRenderTarget(832, 832, { type: THREE.HalfFloatType, samples: 4 });
const glass = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.MeshBasicMaterial({ map: loupeView.texture, toneMapped: false, transparent: true, depthTest: false }));
glass.renderOrder = 999;
glass.visible = false;
camera.add(glass);
scene.add(camera);
/** Where a point of the cut is in the glass, on the page. */
function inGlass(x, y) {
  loupeCamera.updateMatrixWorld();
  P.set(x, y, FRONT_Z).project(loupeCamera);
  return [P.x * LOUPE.r, -P.y * LOUPE.r];
}

/* -------------------------------------------------------------- the moves --- */

/** A blow that is stopped: a jolt one way, a rattle back, and still. */
const jolt = (tau) => (tau < 0 ? 0 : Math.exp(-tau * 9) * Math.sin(tau * 34) * 1.55);
/** A pin flicked up and let go: up, then bouncing on its spring to rest. */
const hop = (tau) => (tau < 0 ? 0 : tau < 0.12 ? eOut(tau / 0.12) : Math.exp(-(tau - 0.12) * 6.5) * Math.abs(Math.cos((tau - 0.12) * 19)));
/** How far short of home a key is, pushed in between two moments. */
const OUTSIDE = 4.0;
const pushed = (t, from, to) => OUTSIDE * (1 - smooth(prog(t, from, to)));
/** When a key's nose reaches each pin, for the click it makes there. */
function meets(from, to) {
  return PINS.map((x) => {
    let t = from;
    while (t < to && pushed(t, from, to) > BLADE.tip - x + 0.2) t += 1 / 240;
    return t;
  });
}

// The moments the picture and the sound share.
const T = {
  doorKeyIn: [0.0, 0.5],
  rattles: [C(0, 1) + 0.02, C(0, 2) + 0.3],
  dive: CUT[1] - 0.24,
  ripple: C(1, 2),
  flick: C(1, 3) + 0.05,
  part: PINS.map((_, i) => C(2, 1) + 0.02 + i * 0.1),
  join: E(2) - 0.12,
  zig: C(2, 2),
  line: C(3, 1),
  jam: [C(3, 2) + 0.06, C(3, 2) + 0.52],
  wrongIn: [CUT[4] + 0.08, C(4, 1) + 0.32],
  wrongSeen: PINS.map((_, i) => C(4, 2) + 0.12 + i * 0.08),
  wrongJam: [C(4, 3) + 0.06, C(4, 3) + 0.46],
  rightIn: [C(5, 0) + 0.12, C(5, 3) + 0.28],
  rightSeen: PINS.map((_, i) => C(5, 4) + 0.06 + i * 0.15),
  level: C(5, 6) + 0.2,
  turn: [C(6, 2) + 0.02, C(6, 3) + 0.34],
  bolt: OPEN + 0.06,
  swing: [OPEN + 0.2, OPEN + 1.5],
  recut: [C(7, 1), C(7, 1) + 0.42],
  loupe: C(7, 0) + 0.12,
  gauge: C(7, 2) + 0.05,
  locked: [C(7, 4) + 0.08, C(7, 4) + 0.46],
  digits: CODE.map((_, i) => C(8, 2) - 0.1 + i * 0.13),
  shine: [C(8, 3) + 0.05, C(8, 3) + 0.7],
};
const TURN = 88 * RAD;

/** What the lock is doing at t: which key is where, how far the barrel is turned, and what is marked. */
function lockAt(t, shot) {
  const s = { key: null, out: 0, turn: 0, free: false, ride: null, lift: [0, 0, 0, 0, 0], apart: [0, 0, 0, 0, 0], mark: [0, 0, 0, 0, 0], judged: [0, 0, 0, 0, 0], dashes: 0, beam: 0, zig: 0, shake: 0 };
  if (shot === 1) {
    PINS.forEach((_, i) => { s.lift[i] = 0.16 * hop(t - T.ripple - i * 0.07) + 0.62 * hop(t - T.flick - i * 0.09); });
  } else if (shot === 2) {
    PINS.forEach((_, i) => {
      s.apart[i] = 0.34 * eBack(prog(t, T.part[i], T.part[i] + 0.2)) * (1 - smooth(prog(t, T.join + i * 0.03, T.join + 0.2 + i * 0.03)));
      s.mark[i] = prog(t, T.part[i], T.part[i] + 0.12);
    });
    s.zig = prog(t, T.zig, T.zig + 0.5);
  } else if (shot === 3) {
    s.dashes = smooth(prog(t, T.line, T.line + 0.3));
    PINS.forEach((_, i) => { s.mark[i] = 1; s.judged[i] = prog(t, T.jam[0] - 0.06 + i * 0.03, T.jam[0] + 0.06 + i * 0.03); });
    s.turn = (jolt(t - T.jam[0]) + 0.8 * jolt(t - T.jam[1])) * 6 * RAD;
    s.shake = Math.abs(jolt(t - T.jam[0])) + 0.7 * Math.abs(jolt(t - T.jam[1]));
  } else if (shot === 4) {
    s.key = 'wrong';
    s.out = pushed(t, ...T.wrongIn);
    s.dashes = 1;
    PINS.forEach((_, i) => { s.mark[i] = 1; s.judged[i] = prog(t, T.wrongSeen[i], T.wrongSeen[i] + 0.1); });
    s.turn = (jolt(t - T.wrongJam[0]) + 0.8 * jolt(t - T.wrongJam[1])) * 6 * RAD;
    s.shake = Math.abs(jolt(t - T.wrongJam[0])) + 0.7 * Math.abs(jolt(t - T.wrongJam[1]));
  } else if (shot === 5) {
    s.key = 'right';
    s.out = pushed(t, ...T.rightIn);
    const level = prog(t, T.level, T.level + 0.38);
    s.dashes = 1 - level;
    s.beam = level;
    PINS.forEach((_, i) => { s.mark[i] = 1 - smooth(prog(t, T.level + 0.25, T.level + 0.6)); s.judged[i] = prog(t, T.rightSeen[i], T.rightSeen[i] + 0.1); });
  } else if (shot === 6) {
    s.key = 'right';
    s.turn = TURN * eBack(smooth(prog(t, ...T.turn)));
    s.free = s.turn > 0.02;
    s.beam = 1 - prog(t, T.turn[0] - 0.1, T.turn[0] + 0.15);
    s.shake = 0.5 * Math.abs(jolt(t - T.turn[1] + 0.06));
  } else if (shot === 7) {
    s.key = 'right';
    const d = smooth(prog(t, ...T.recut));
    s.ride = miscut(d);
    s.dashes = prog(d, 0.2, 0.6);
    s.beam = 1 - prog(d, 0.1, 0.5);
    PINS.forEach((_, i) => { s.mark[i] = i === 2 ? prog(d, 0.1, 0.4) : 0; s.judged[i] = 1; });
    s.turn = (jolt(t - T.locked[0]) + 0.8 * jolt(t - T.locked[1])) * 6 * RAD;
    s.shake = Math.abs(jolt(t - T.locked[0])) + 0.7 * Math.abs(jolt(t - T.locked[1]));
  }
  return s;
}

/**
 * The views of the lock, shot by shot: [yaw, pitch, distance, x, y, pixels down the page]. None comes closer than
 * shows the whole lock, and its key with it once there is one: a key coming in is met by a camera that starts
 * far enough back to hold both, and closes as the key does.
 */
function lockView(t, shot) {
  // A key `out` short of home needs the frame that much wider, and centred half that much further left.
  const meeting = (yaw, pitch, out) => [yaw, pitch, FIT(HEAD - out, BACK + 0.22) * 1.02, WHOLE[0] - out / 2, 1.52, 692];
  if (shot === 1) {
    const out = eOut(prog(t, CUT[1], CUT[1] + 0.7));
    return mix(mix([-26, 8, ALONE[1] * 0.93, ALONE[0], 1.52, 704], alone(-12, 5), out), alone(-5, 4, 0.985), prog(t, CUT[1] + 0.7, CUT[2]));
  }
  if (shot === 2) return mix(alone(-5, 4, 0.985), alone(5, 3, 0.96), smooth(prog(t, CUT[2], CUT[3])));
  if (shot === 3) return mix(alone(-30, 9, 1.1), alone(-23, 8, 1.06), prog(t, CUT[3], CUT[4]));
  if (shot === 4) return mix(meeting(-11, 5, pushed(t, ...T.wrongIn)), withKey(-4, 4), smooth(prog(t, ...T.wrongIn)));
  if (shot === 5) return mix(mix(meeting(10, 5, pushed(t, ...T.rightIn)), withKey(4, 4), smooth(prog(t, ...T.rightIn))), withKey(0, 3, 0.99), smooth(prog(t, T.rightSeen[4], T.level + 0.4)));
  if (shot === 6) return mix(withKey(-38, 14, 1.1), withKey(-31, 12, 1.07), smooth(prog(t, CUT[6], T.turn[1])));
  return mix(withKey(6, 3), withKey(3, 3, 0.99), smooth(prog(t, CUT[7], T.gauge + 0.4)));
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const SCALE = [523.25, 587.33, 659.25, 783.99, 880];
  const jammed = (t, pan = 0) => { say(t, 'thud', 0.5, { pan }); say(t, 'click', 0.36, { pitch: 0.55, pan }); say(t + 0.09, 'click', 0.2, { pitch: 0.6, pan }); say(t + 0.18, 'click', 0.1, { pitch: 0.66, pan }); };
  // The door: a key pushed in, and rattled twice.
  say(T.doorKeyIn[0], 'scrape', 0.26, { dur: 0.5 });
  say(T.doorKeyIn[1], 'click', 0.34, { pitch: 0.7 });
  T.rattles.forEach((at) => jammed(at, -0.2));
  say(T.dive - 0.1, 'whoosh', 0.2, { dur: 0.55 });
  // The pins: touched along the row, then flicked against their springs.
  PINS.forEach((x, i) => {
    say(T.ripple + i * 0.07, 'tick', 0.16, { pan: x / 3 });
    say(T.flick + i * 0.09, 'click', 0.2, { pitch: 1.1 + i * 0.07, pan: x / 3 });
    say(T.flick + i * 0.09 + 0.37, 'tick', 0.12, { pan: x / 3 });
    say(T.part[i], 'mallet', 0.24, { pitch: SCALE[i], pan: x / 3 });
  });
  say(T.zig, 'whoosh', 0.1, { dur: 0.5 });
  say(T.line, 'whoosh', 0.08, { dur: 0.35 });
  T.jam.forEach((at) => jammed(at));
  // The wrong key: in over the pins, judged, forced, and out again.
  say(T.wrongIn[0], 'scrape', 0.2, { dur: T.wrongIn[1] - T.wrongIn[0] });
  meets(...T.wrongIn).forEach((at, i) => say(at, 'click', 0.13, { pitch: 1.2, pan: PINS[i] / 3 }));
  say(T.wrongIn[1] - 0.05, 'click', 0.26, { pitch: 0.7 });
  T.wrongSeen.forEach((at, i) => say(at, 'mallet', 0.2, { pitch: [311.1, 277.2, 261.6, 233.1, 207.7][i], pan: PINS[i] / 3 }));
  T.wrongJam.forEach((at) => jammed(at));
  // The right key: the same, but each stack clicks home on a rising note, and the line rings.
  say(T.rightIn[0], 'scrape', 0.15, { dur: T.rightIn[1] - T.rightIn[0] });
  meets(...T.rightIn).forEach((at, i) => say(at, 'click', 0.13, { pitch: 1.2, pan: PINS[i] / 3 }));
  say(T.rightIn[1] - 0.06, 'click', 0.28, { pitch: 0.7 });
  T.rightSeen.forEach((at, i) => { say(at, 'click', 0.3, { pitch: 1 + i * 0.06, pan: PINS[i] / 3 }); say(at, 'mallet', 0.3, { pitch: [523.25, 659.25, 783.99, 880, 1046.5][i], pan: PINS[i] / 3 }); });
  say(T.level - 0.05, 'whoosh', 0.14, { dur: 0.45 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.level + 0.12 + k * 0.05, 'chime', 0.3 - k * 0.05, { pitch }));
  // The barrel turns, the bolt goes back, the door opens.
  say(T.turn[0], 'roll', 0.34, { dur: T.turn[1] - T.turn[0] });
  say(T.turn[1] - 0.06, 'thud', 0.42, { pitch: 1.3 });
  say(T.turn[1] - 0.06, 'click', 0.4, { pitch: 0.5 });
  say(T.bolt, 'thud', 0.6, { pitch: 0.85 });
  say(T.bolt, 'click', 0.3, { pitch: 0.45 });
  say(T.swing[0], 'whoosh', 0.22, { dur: 1.0 });
  [783.99, 1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.swing[0] + 0.12 + k * 0.09, 'chime', 0.3 - k * 0.04, { pitch }));
  // Half a millimetre: a file on the key, the pin drops, and it is locked.
  say(T.recut[0], 'scrape', 0.2, { dur: 0.42 });
  say(T.recut[1], 'mallet', 0.26, { pitch: 196 });
  say(T.gauge, 'tick', 0.3);
  T.locked.forEach((at) => jammed(at));
  // The code, a note to a digit.
  say(T.loupe, 'pop', 0.22, { pitch: 1.3 });
  say(CUT[8] - 0.05, 'whoosh', 0.16, { dur: 0.5 });
  T.digits.forEach((at, i) => { say(at, 'mallet', 0.3, { pitch: [659.25, 783.99, 880, 1046.5, 1318.5][i], pan: PINS[i] / 3 }); say(at, 'click', 0.16, { pitch: 1.3, pan: PINS[i] / 3 }); });
  say(T.shine[0] + 0.3, 'chime', 0.28, { pitch: 1568 });
  say(T.shine[0] + 0.36, 'chime', 0.2, { pitch: 2093 });
}

/* ------------------------------------------------------------------ render --- */

{
  const lights = [...shop.unfocused, ...bars, ...blocks, dashes, beam, spark, ...zigzag];
  const measure = bokeh.render.bind(bokeh);
  bokeh.render = (...args) => {
    const seen = lights.map((o) => o.visible);
    lights.forEach((o) => { o.visible = false; });
    measure(...args);
    lights.forEach((o, i) => { o.visible = seen[i]; });
  };
}

function shotAt(t) {
  if (t >= OPEN && t < CUT[7]) return 'open';
  let shot = 0;
  CUT.forEach((at, i) => { if (t >= at) shot = i; });
  return shot;
}

const tint = new THREE.Color();
const paint = (material, from, to, p) => material.color.setRGB(lerp(from[0], to[0], p), lerp(from[1], to[1], p), lerp(from[2], to[2], p));

function drawLock(t, shot) {
  const s = lockAt(t, shot);
  const ride = s.ride ?? (s.key ? RIDE[s.key] : null);
  if (shot !== 7) keys.right.blade.geometry = recut.get(0) ?? (miscut(0), recut.get(0));
  for (const name of ['right', 'wrong']) {
    keys[name].visible = s.key === name;
    keys[name].position.x = -s.out;
    keys[name].rotation.x = s.turn;
  }
  works.barrel.rotation.x = s.turn;
  const splits = PINS.map((_, i) => stand(works, i, (ride ? foot(ride, i, s.out) : foot(() => -Infinity, i, 0)) + s.lift[i], s.apart[i], s.free));
  const pulse = 0.75 + 0.25 * Math.sin(t * 16);
  PINS.forEach((_, i) => {
    const level = Math.abs(splits[i] - BARREL) < 0.02;
    bars[i].position.y = splits[i] + s.apart[i] / 2;
    bars[i].material.opacity = s.mark[i] * (s.free ? 0 : 1);
    paint(bars[i].material, WHITE, level ? GOOD : BAD, s.judged[i]);
    // What is in the way: the length of pin between the split and the barrel's edge.
    const span = Math.abs(splits[i] - LINE);
    blocks[i].visible = !level && s.judged[i] > 0 && span > 0.01;
    blocks[i].scale.y = span;
    blocks[i].position.y = (splits[i] + LINE) / 2;
    blocks[i].material.opacity = 0.75 * s.judged[i] * pulse;
  });
  dashes.material.opacity = 0.7 * s.dashes;
  beam.scale.x = Math.max(0.001, (BACK - FRONT + 0.7) * s.beam);
  beam.material.opacity = s.beam > 0 ? 1 : 0;
  spark.position.set(FRONT - 0.35 + (BACK - FRONT + 0.7) * s.beam, LINE, FRONT_Z + 0.1);
  spark.material.opacity = s.beam > 0 && s.beam < 1 ? 1 : 0;
  zigzag.forEach((seg, i) => {
    const ax = PINS[i], ay = bars[i].position.y, bx = PINS[i + 1], by = bars[i + 1].position.y;
    const shownTo = clamp(s.zig * 4 - i);
    seg.position.set(ax, ay, FRONT_Z + 0.005);
    seg.rotation.z = Math.atan2(by - ay, bx - ax);
    seg.scale.x = Math.max(0.001, Math.hypot(bx - ax, by - ay) * shownTo);
    seg.material.opacity = shownTo > 0 ? 0.85 * (1 - prog(t, T.join - 0.1, T.join + 0.1)) : 0;
  });
  view(lockView(t, shot), s.shake * 0.05, t);

  // The loupe: its glass is held square to the camera at the lock's distance, where the lens is sharp; its rim, the
  // stem down to the stack it is over, and the gauge between the barrel's edge and the split, are drawn on the page.
  const held = shot === 7 ? eBack(prog(t, T.loupe, T.loupe + 0.22)) : 0;
  glass.visible = held > 0;
  loupe.style.opacity = String(clamp(held * 3));
  if (held > 0) {
    const scale = PER_UNIT(reach);
    glass.position.set((LOUPE.x - W / 2) / scale, (H / 2 - LOUPE.y) / scale, -reach);
    glass.scale.setScalar((LOUPE.r / scale) * held);
    const [, y] = onPage(works.lock, PINS[2], LINE, FRONT_Z);
    loupe.style.transform = `scale(${held})`;
    stem.style.height = `${Math.max(0, y - LOUPE.y - LOUPE.r - 6)}px`;
    const measured = eBack(prog(t, T.gauge, T.gauge + 0.18));
    const [gx, top] = inGlass(PINS[2] + PIN_R + 0.03, LINE), [, bottom] = inGlass(PINS[2] + PIN_R + 0.03, splits[2]);
    Object.assign(gauge.style, { left: `${gx}px`, top: `${top - 3}px`, opacity: String(clamp(measured * 3)), transform: `scale(${measured})`, transformOrigin: '0 0' });
    gaugeGap.style.height = `${Math.max(14, bottom - top + 6)}px`;
  }
}

function drawDoor(t, opening) {
  doorKeys.wrong.visible = !opening;
  doorKeys.right.visible = opening;
  const key = opening ? doorKeys.right : doorKeys.wrong;
  key.position.x = opening ? 0 : -3.5 * (1 - eOut(prog(t, ...T.doorKeyIn)));
  const twist = opening ? TURN : (jolt(t - T.rattles[0]) + 0.85 * jolt(t - T.rattles[1])) * 9 * RAD;
  key.rotation.x = twist;
  keyhole.rotation.z = -twist;
  const swing = opening ? eOut(prog(t, ...T.swing)) : 0;
  leaf.rotation.y = -swing * 25 * RAD;
  within.intensity = swing * 6;
  // From along the wall, so the key is seen side on: [degrees round from square on, degrees up, distance, and the point looked at].
  // It opens seen nearly square on, where the gap it leaves at the frame can be looked into.
  let from;
  if (opening) from = mix([-4, 5, 25, DOOR.x + 0.3, DOOR.y - 2.2, 0], [-9, 4, 23, DOOR.x + 0.3, DOOR.y - 2.2, 0], smooth(prog(t, OPEN, CUT[7])));
  else {
    const wide = mix([54, 7, 27, DOOR.x, DOOR.y - 2.3, 2.5], [50, 6, 25, DOOR.x, DOOR.y - 2.15, 2.3], prog(t, 0, T.dive));
    from = mix(wide, [40, 4, 14, DOOR.x, DOOR.y - 1.0, 1.4], prog(t, T.dive, CUT[1]) ** 2);
  }
  const shake = opening ? 0 : (Math.abs(jolt(t - T.rattles[0])) + Math.abs(jolt(t - T.rattles[1]))) * 0.05;
  const [round, up, dist, x, y, z] = from;
  reach = dist;
  look.set(x + Math.sin(t * 61) * shake, y + Math.cos(t * 53) * shake, z);
  camera.position.set(x - dist * Math.sin(round * RAD) * Math.cos(up * RAD), y + dist * Math.sin(up * RAD), z + dist * Math.cos(round * RAD) * Math.cos(up * RAD));
  camera.lookAt(look);
}

const LEAN = 34;
function drawKey(t) {
  const tau = t - CUT[8];
  const arrive = eBack(prog(tau, 0, 0.45));
  heroKey.scale.setScalar(0.55 + 0.45 * arrive);
  // Held up over the bench and looked down on, so it is seen against the plain wood and throws its shadow there.
  // It is tipped back towards the camera, but not square to it: square on, polished metal mirrors the lamp and glares.
  heroKey.rotation.set(0.08 * Math.sin(t * 1.3) - (LEAN - 17) * RAD, 0.2 * Math.sin(t * 0.9 + 0.4) + (1 - arrive) * -1.4, 0.03 * Math.sin(t * 1.1));
  const shine = prog(t, ...T.shine);
  sweep.intensity = Math.sin(shine * Math.PI) * 9;
  sweep.position.set(lerp(-6, 3.5, shine), 0.9, 2.6);
  view([0, LEAN, FIT(HEAD, BLADE.tip) * 1.06, (HEAD + BLADE.tip) / 2, -0.27, 880], 0, t);
  digits.forEach(({ box, tie, dot, x }, i) => {
    const pop = eBack(prog(t, T.digits[i], T.digits[i] + 0.16)), seen = clamp(pop * 3);
    const ink = prog(t, T.shine[0] + 0.25 + i * 0.05, T.shine[0] + 0.3 + i * 0.05) > 0 ? '#57f2a2' : '#fff';
    const [cx, cy] = onPage(heroKey, PINS[i], cut(CODE[i]) + 0.02);
    Object.assign(box.style, { opacity: String(seen), transform: `scale(${pop})`, borderColor: ink, color: ink });
    const from = BOX.top + BOX.h + 8;
    for (const [k, v] of Object.entries({ x1: x, y1: from, x2: lerp(x, cx, clamp(pop)), y2: lerp(from, cy - 12, clamp(pop)), opacity: 0.85 * seen, stroke: ink })) tie.setAttribute(k, v);
    for (const [k, v] of Object.entries({ cx, cy: cy - 12, opacity: prog(pop, 0.8, 1), fill: ink })) dot.setAttribute(k, v);
  });
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  const onDoor = shot === 0 || shot === 'open', onKey = shot === 8;
  door.visible = onDoor;
  hero.visible = onKey;
  rig.visible = !onDoor && !onKey;
  shop.world.visible = !onDoor;
  shop.drift(t);
  glass.visible = false;
  loupe.style.opacity = '0';
  // The key alone is all polished metal facing the lamp: lit as hard as the lock, it glares and its cuts are lost.
  light.intensity = onDoor ? 2.0 : onKey ? 1.3 : 2.3;
  ties.style.display = onKey ? 'block' : 'none';
  if (!onKey) digits.forEach(({ box }) => { box.style.opacity = '0'; });
  if (onDoor) drawDoor(t, shot === 'open');
  else if (onKey) drawKey(t);
  else drawLock(t, shot);

  const now = CAPTIONS.find((c) => t >= c.from && t < c.to) ?? null;
  if (now !== captioned) {
    captioned = now;
    edgeText.innerHTML = faceText.innerHTML = now ? now.html : '';
  }
  if (now) caption.style.transform = `scale(${0.8 + 0.2 * eBack(prog(t, now.from, now.from + 0.1))})`;
  bokeh.uniforms.focus.value = reach;
  if (glass.visible) {
    glass.visible = false;
    renderer.setRenderTarget(loupeView);
    renderer.render(scene, loupeCamera);
    renderer.setRenderTarget(null);
    glass.visible = true;
  }
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // Quiet under the question, a pulse with no kick through the explaining, and the beat let in as the door opens.
  music: { mood: 'pulse', seed: 20261012, scenes: [{ start: 0, end: CUT[1], kind: 'hero' }, { start: CUT[1], end: OPEN, kind: 'statement' }, { start: OPEN, end: CUT[8], kind: 'device' }, { start: CUT[8], end: DURATION, kind: 'end' }] },
  info: { duration: DURATION, lines: starts.map((s, i) => `${s.toFixed(2)}-${E(i).toFixed(2)}`), cuts: CUT.map((c) => +c.toFixed(2)), open: +OPEN.toFixed(2), moments: T, font: document.fonts.check('800 84px Montserrat') },
});
