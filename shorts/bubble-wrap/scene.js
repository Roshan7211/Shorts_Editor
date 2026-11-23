/*
 * Bubble wrap was meant to go on your walls. The first "things in your house" story: told to you, something happening
 * from the first frame (a finger popping bubbles), no headline card, a running counter of bubbles popped at the top,
 * about 4 words a second. One shot a line, cut on the line:
 *
 *   0  a finger pops a row; out to the room: the wall IS bubble wrap; the dad leans on it, pop
 *   1  the 1950s workshop, two engineers (📍 New Jersey); one wipes the table      9  the computer on a lorry; a wardrobe pops up beside it; the lorry jolts over a bump
 *   2  two shower curtains run into the hot rollers                               10 wrapped in bubbles; over the bump, boing; arrives; more lorries of rolls race past
 *   3  the sheet comes out covered in bubbles; shock                              11 the radio studio: ON AIR, the presenter pops it into the mic
 *   4  the wallpaper shop, NEW! BUBBLE WALLPAPER                                  12 a calendar: the last Monday of January
 *   5  shoppers walk past; one leans on it: pop; she jumps                        13 the sofa: the dad squeezes the no-pop kind, cross; the promise
 *   6  three years: the rolls pile up, the engineers glum                         14 the dad slides along the wall, popping a stripe
 *   7  a light bulb; an egg wrapped in bubbles drops, bounces, whole              15 the follow button and the question
 *   8  the patent: "laminated cushioning material". Catchy.
 *
 * Facts are in script.js; the places in world.js; the people in people.js.
 */
import * as THREE from 'three';
import { H, W, createStage, finish } from './stage.js';
import { clamp, eBack, eOut, prog, rng, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { RADIO_X, ROAD_X, SHOP_X, STORE_X, bubbleRoll, buildComputer, buildLorry, buildRadio, buildRoad, buildRoom, buildStore, buildStrips, buildWardrobe, buildWorkshop } from './world.js';
import { person } from './people.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Fast: a tenth of a second between lines, a little more only where a gag has to land.
const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.15, 3: 0.15, 5: 0.35, 7: 0.3, 9: 0.2, 11: 0.15 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.3;
const FOLLOW_AT = END + 0.1;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.08 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  reveal: C(0, 2), walls: C(0, 4),
  wipe: C(1, 6), heat: C(2, 3), trapped: C(3, 0), bubbles: C(3, 2),
  lean: C(5, 1), pops: C(5, 2), years: C(6, 0),
  idea: C(7, 1), drop: C(7, 4) - 0.25, pillow: C(7, 5) - 0.08, squash: C(7, 7), back: C(7, 9), patent: C(8, 0), catchy: C(8, 4),
  wardrobe: C(9, 2), drive: C(9, 3),
  wrapped: C(10, 0), safe: C(10, 2), off: C(10, 4),
  radio: CUT[11], popped: C(11, 5), live: C(11, 6),
  calendar: C(12, 0), monday: C(12, 2),
  noPop: C(13, 2), upset: C(13, 7), promise: C(13, 8),
  slide: C(14, 1), failed: C(14, 3),
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 42,
  tint: '#fff1e0',
  backdrop: ['#6fb3f2', '#a9d4f7', '#e4f1fb'],
  envIntensity: 0.9,
  hemi: ['#fff6ea', '#9b8a76', 0.85],
  key: { color: '#fff1dc', intensity: 2.6, position: [3, 7, 6] },
  shadow: 5,
  lens: { focus: 4, aperture: 0.0002, maxblur: 0.003 },
  // Bloom only on things that give off light (ON AIR, lamps): at a low threshold it haloed every white shirt and bubble.
  bloom: [0.08, 0.3, 2.4],
  ao: { radius: 0.25, thickness: 1, blend: 0.8 },
  softShadows: true,
  shadowMap: 4096,
});
renderer.localClippingEnabled = true;
scene.add(light.target);
const SUN = light.position.clone();
camera.far = 300;

const room = buildRoom();
const shop = buildWorkshop();
const store = buildStore();
const road = buildRoad();
const radio = buildRadio();
const computer = buildComputer();
const lorry = buildLorry('#e63946');
lorry.add(computer);
computer.position.copy(lorry.BED).add(V(0.3, 0, 0));
computer.rotation.y = 0;
const convoy = ['#3a86ff', '#2a9d8f'].map((c) => {
  const l = buildLorry(c);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const r = bubbleRoll(1.4, 0.24); r.rotation.x = Math.PI / 2; r.position.set(-1.5 + i * 0.5, 0.95 + j * 0.42, (j ? 0 : 0.25) - 0.12); l.add(r); }
  return l;
});
const wardrobe = buildWardrobe();
const strips = buildStrips(5, 7);
scene.add(room, shop, store, road, radio, lorry, ...convoy, wardrobe, strips);

// The people.
const dad = person({ shirt: '#9cc9f5', tie: '#d62828' });
const engA = person({ shirt: '#ffffff', tie: '#1d3557', hair: 'band' });
const engB = person({ shirt: '#fefae0', tie: '#2a9d8f', hair: 'full', hairColour: '#3b2a1e', glasses: false });
const shopper1 = person({ shirt: '#e76f51', tie: null, hair: 'full', hairColour: '#222222', glasses: false });
const lady = person({ shirt: '#ff9fb2', tie: null, hair: 'bun', hairColour: '#7a4a2a', glasses: false, skirt: '#d62828' });
const shopper3 = person({ shirt: '#457b9d', tie: '#ffd166', hair: 'band' });
const dj = person({ shirt: '#f4a261', tie: null, hair: 'full', hairColour: '#5a3a22' });
const boss = person({ shirt: '#ffffff', tie: '#e63946', hair: 'full', hairColour: '#9a9a9a' });
const people = [dad, engA, engB, shopper1, lady, shopper3, dj, boss];
scene.add(...people);
// The presenter's headphones.
{
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.01, 8, 24, Math.PI), new THREE.MeshStandardMaterial({ color: '#1b1b1b', roughness: 0.4 }));
  band.position.y = 0.01; dj.head.add(band);
  for (const sx of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 18).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 })); cup.position.set(sx * 0.083, 0, 0); dj.head.add(cup); }
}
// A rag for wiping the table.
const rag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.05), new THREE.MeshStandardMaterial({ color: '#e9c46a', roughness: 0.9 }));
engB.arms[1].elbow.add(rag); rag.position.set(0, -0.14, 0.02);

// The weight that squashes the bubbles in the "how it works" close-up: a cast-iron kilo with a handle.
const weight = new THREE.Group();
{
  const iron = new THREE.MeshStandardMaterial({ color: '#3b3f46', metalness: 0.6, roughness: 0.45 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.09, 32), iron); body.position.y = 0.045; body.castShadow = true; weight.add(body);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.012, 10, 24, Math.PI), iron); handle.position.y = 0.09; handle.castShadow = true; weight.add(handle);
}
scene.add(weight);

// "You": a finger, pressing in from below the frame.
const finger = new THREE.Group();
{
  const skin = new THREE.MeshStandardMaterial({ color: '#f1c7a0', roughness: 0.55 });
  const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.3, 8, 20).translate(0, 0.184, 0), skin);
  f.castShadow = true; finger.add(f);
  const nail = new THREE.Mesh(new THREE.SphereGeometry(0.026, 16, 10).scale(1, 1.3, 0.35), new THREE.MeshStandardMaterial({ color: '#f7d9d2', roughness: 0.25 }));
  nail.position.set(0, 0.05, -0.028); finger.add(nail);
  for (const y of [0.13, 0.15]) { const crease = new THREE.Mesh(new THREE.TorusGeometry(0.0345, 0.0025, 6, 20, Math.PI).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9a483' })); crease.position.set(0, y, 0); crease.rotation.y = Math.PI; finger.add(crease); }
  finger.quaternion.setFromUnitVectors(V(0, 1, 0), V(0.15, -0.55, 0.82).normalize());
}
scene.add(finger);

/* ------------------------------------------------------------ the popping --- */

// Every pop is planned here, from what touches the bubbles, before anything is drawn.
const pops = [];   // { t, gain } for the soundtrack
const sheetAt = (sheet, origin) => (i) => { const s = sheet.at(i); return { x: origin.x + s.x, y: origin.y + s.y }; };

// The hook: the finger's path over the wall at x 0.25, y 1.32, four strokes, then away.
const MACRO = { x: 0.25, y: 1.32 };
const FIT = (T.reveal - 0.08) / 1.66;
const STROKES = [[0.05, 0.42, 1.48, 1], [0.46, 0.83, 1.38, -1], [0.87, 1.24, 1.28, 1], [1.28, 1.66, 1.18, -1]].map(([a, b, y, d]) => [a * FIT, b * FIT, y, d]);
const LIFT = STROKES[3][1];
function fingerAt(t) {
  for (const [a, b, y, dir] of STROKES) {
    if (t >= a && t <= b) { const p = smooth(prog(t, a, b)); return { x: MACRO.x + dir * lerp(-0.13, 0.13, p), y, down: 1 }; }
  }
  // Between strokes it lifts a little and moves down to the next row.
  const k = STROKES.findIndex(([a]) => t < a);
  if (k > 0) { const [, b0, y0, d0] = STROKES[k - 1], [a1, , y1, d1] = STROKES[k]; const p = smooth(prog(t, b0, a1)); return { x: MACRO.x + lerp(d0 * 0.13, d1 * -0.13, p), y: lerp(y0, y1, p), down: 1 - Math.sin(Math.PI * p) * 0.8 }; }
  if (k === 0) return { x: MACRO.x - 0.13, y: 1.48, down: smooth(prog(t, -0.3, 0.05)) };
  return { x: MACRO.x - 0.13, y: 1.18, down: 1 - smooth(prog(t, LIFT, LIFT + 0.12)) };
}
{
  const wall = room.sheet, where = sheetAt(wall, { x: 0, y: 1.32 });
  for (let t = 0; t < LIFT + 0.01; t += 1 / 240) {
    const f = fingerAt(t);
    if (f.down < 0.9) continue;
    for (let i = 0; i < wall.n; i++) {
      if (wall.times[i] !== Infinity) continue;
      const s = where(i);
      if (Math.hypot(s.x - f.x, s.y - f.y) < 0.042) wall.times[i] = t;
    }
  }
  // The dad leans back into the wall on "walls": a ring of pops round his shoulders.
  const back = { x: -1.05, y: 1.18 };
  for (let i = 0; i < wall.n; i++) {
    const s = where(i), d = Math.hypot((s.x - back.x) * 1.2, s.y - back.y);
    if (d < 0.3 && wall.times[i] === Infinity) wall.times[i] = T.walls + 0.02 + d * 0.5;
  }
  // The end: he slides along it with his back to it, from x -2.3 to -0.75, a stripe of pops behind him.
  const SL = [T.slide, T.failed + 0.5];
  for (let i = 0; i < wall.n; i++) {
    const s = where(i);
    if (wall.times[i] !== Infinity || Math.abs(s.y - 1.12) > 0.34 || s.x < -2.55 || s.x > -0.5) continue;
    wall.times[i] = lerp(SL[0], SL[1], (s.x + 2.55) / 2.05) + Math.abs(s.y - 1.12) * 0.15;
  }
  // Sounds: not one per bubble, but enough to hear the rattle of them; soft, the voice is over them.
  const ts = [...wall.times].filter((t) => t < Infinity).sort((a, b) => a - b);
  let lastT = -1;
  ts.forEach((t) => { if (t - lastT > 0.045) { pops.push({ t, gain: t < 2 ? 0.16 : 0.12 }); lastT = t; } });
}
{
  // The shop: the lady's back against the panel, on "pops".
  const panel = store.sheet, where = sheetAt(panel, { x: 0.55, y: 1.2 });
  const back = { x: 0.2, y: 1.2 };
  for (let i = 0; i < panel.n; i++) { const s = where(i), d = Math.hypot((s.x - back.x) * 1.2, s.y - back.y); if (d < 0.32) panel.times[i] = T.pops + d * 0.4; }
  [0, 0.05, 0.09, 0.14, 0.2].forEach((dt) => pops.push({ t: T.pops + dt, gain: 0.3 }));
}
{
  // The radio: the presenter pops the sheet a bubble at a time, faster and faster, into the microphone.
  const sh = radio.sheet;
  const order = [...Array(sh.n).keys()].sort((a, b) => (sh.at(a).y - sh.at(b).y) * 10 + (sh.at(a).x - sh.at(b).x));
  const from = T.popped - 0.05, to = CUT[13] - 0.2;
  order.forEach((i, k) => { const p = k / order.length; sh.times[i] = from + (to - from) * Math.pow(p, 0.8); });
  let lastT = -1;
  [...sh.times].sort((a, b) => a - b).forEach((t) => { if (t - lastT > 0.07) { pops.push({ t, gain: t < T.live + 0.6 ? 0.34 : 0.12 }); lastT = t; } });
}
/** How many bubbles have popped on screen by t. */
const sheets = [room.sheet, store.sheet, radio.sheet];
const totals = sheets.map((s) => [...s.times].filter((x) => x < Infinity).sort((a, b) => a - b));
const poppedBy = (t) => totals.reduce((n, list) => { let lo = 0, hi = list.length; while (lo < hi) { const m = (lo + hi) >> 1; if (list[m] <= t) lo = m + 1; else hi = m; } return n + lo; }, 0);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', PINK = '#ff8fb8', CYAN = '#7ee0ff', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [CYAN, YELLOW, PINK, CYAN, ORANGE, PINK, YELLOW, YELLOW, CYAN, YELLOW, CYAN, ORANGE, CYAN, PINK, CYAN], top: 1210, skip: [QUESTION.line] });

// The counter at the top, all the way through: bubbles popped in this video.
const counter = el({ left: '50%', top: '250px', transform: 'translateX(-50%)', padding: '12px 30px 14px', borderRadius: '40px', background: 'rgba(8,11,34,.82)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '50px', whiteSpace: 'nowrap', boxShadow: '0 10px 28px rgba(0,0,0,.35)', fontVariantNumeric: 'tabular-nums' });
// A second chip under it: where, or when.
const chip = el({ left: '50%', top: '352px', transform: 'translateX(-50%)', padding: '10px 26px 12px', borderRadius: '30px', background: '#fffdf6', color: '#14100c', border: '4px solid #14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', whiteSpace: 'nowrap', opacity: '0' });
const setChip = (html, from, t) => { chip.innerHTML = html; const p = eBack(clamp(prog(t, from - 0.08, from + 0.12))); chip.style.opacity = String(clamp(p * 3)); chip.style.transform = `translateX(-50%) scale(${p})`; };
// The light bulb over the engineer's head.
const bulb = el({ left: '0', top: '0', fontSize: '130px', lineHeight: '1', opacity: '0', filter: 'drop-shadow(0 0 30px rgba(255,220,80,.9))' }, over, '💡');
// The patent.
const patent = el({ left: '50%', top: '430px', width: '660px', marginLeft: '-330px', padding: '28px 30px 30px', background: '#fbf6e9', borderRadius: '10px', boxShadow: '0 30px 60px rgba(0,0,0,.45)', fontFamily: FONT, textAlign: 'center', opacity: '0', border: '3px solid #c9b88f' }, over,
  `<div style="font:700 30px Georgia,serif;letter-spacing:.18em;color:#6b5b3a">UNITED STATES PATENT</div><div style="height:3px;background:#6b5b3a;margin:14px 40px 18px"></div><div style="font:800 62px/1.05 ${FONT};color:#1d2340;text-transform:uppercase">Laminated<br>Cushioning<br>Material</div><div style="position:absolute;right:22px;bottom:-26px;font:900 40px ${FONT};color:#d62828;border:6px solid #d62828;border-radius:14px;padding:4px 14px;transform:rotate(-10deg);background:rgba(251,246,233,.9)">CATCHY? 🤔</div>`);
const stamp = patent.lastElementChild;
// The calendar.
const calendar = el({ left: '50%', top: '430px', width: '600px', marginLeft: '-300px', background: '#ffffff', borderRadius: '26px', boxShadow: '0 30px 60px rgba(0,0,0,.45)', fontFamily: FONT, overflow: 'hidden', opacity: '0' }, over, (() => {
  let days = '';
  const first = 4; // a Friday-first January
  for (let k = 0; k < 35; k++) { const d = k - first + 1; const on = d === 25; days += `<div style="height:58px;display:flex;align-items:center;justify-content:center;font:800 30px ${FONT};color:${d < 1 || d > 31 ? 'transparent' : on ? '#fff' : '#334'};${on ? 'background:#e63946;border-radius:50%;width:58px;margin:0 auto;' : ''}">${d < 1 || d > 31 ? '·' : d}</div>`; }
  return `<div style="background:#e63946;color:#fff;font:900 54px ${FONT};padding:16px 0 12px;text-align:center;letter-spacing:.06em">JANUARY</div><div style="display:grid;grid-template-columns:repeat(7,1fr);padding:10px 18px 4px;font:800 24px ${FONT};color:#889;text-align:center"><div>M</div><div>T</div><div>W</div><div>T</div><div>F</div><div>S</div><div>S</div></div><div style="display:grid;grid-template-columns:repeat(7,1fr);row-gap:4px;padding:0 18px 18px">${days}</div><div style="background:#e8f7ff;font:800 34px ${FONT};color:#1d3557;text-align:center;padding:14px 10px 18px">🫧 Bubble Wrap Appreciation Day</div>`;
})());
// The promise.
const promise = el({ left: '50%', top: '440px', width: '700px', marginLeft: '-350px', padding: '30px 34px 32px', background: '#fffdf6', borderRadius: '28px', border: '6px solid #14100c', boxShadow: '0 22px 44px rgba(0,0,0,.4)', fontFamily: FONT, textAlign: 'center', opacity: '0' }, over,
  `<div style="font:800 54px/1.1 ${FONT};color:#1d3557">“The original isn't<br>going anywhere.”</div><div style="font:700 32px ${FONT};color:#6c757d;margin-top:12px">— the company, 2015 🫧</div>`);

const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 42]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half, near = 0.05) {
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const swoop = (t, at, from, to, len = 0.5) => mix(from, to, smooth(prog(t, at, at + len)));
const toScreen = (v) => { camera.updateMatrixWorld(); const p = v.clone().project(camera); return { x: (p.x + 1) / 2 * W, y: (1 - p.y) / 2 * H }; };
/** Shifts a camera view [px, py, pz, lx, ly, lz, fov] by x. */
const at = (x, view) => [view[0] + x, view[1], view[2], view[3] + x, view[4], view[5], view[6]];

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const r = rng(57);
  pops.forEach(({ t, gain }) => say(t, 'pop', gain, { pitch: 0.75 + r() * 0.6, pan: (r() - 0.5) * 0.6 }));
  // The workshop: the machine's hum, the rollers' sizzle, the sheet coming out.
  say(T.wipe, 'rustle', 0.1, { dur: 0.5 });
  say(CUT[2] + 0.1, 'fan', 0.12, { dur: CUT[4] - CUT[2] });
  say(T.heat - 0.1, 'rustle', 0.16, { dur: 1.0 });
  say(T.bubbles - 0.05, 'boing', 0.18, { pitch: 1.2 }); say(E(3) + 0.05, 'chime', 0.12, { pitch: 1568 });
  // The shop: footsteps of a sort, and the trombone after her jump.
  say(T.pops + 0.3, 'boing', 0.22, { pitch: 1.5 }); say(E(5) + 0.05, 'trombone', 0.2);
  // Three years: the rolls dropping onto the pile.
  for (let k = 0; k < 8; k++) say(CUT[6] + 0.15 + k * 0.2, 'thud', 0.1, { pitch: 1.1 + (k % 3) * 0.15 });
  // The idea: a ding; the egg: a whoosh down and a boing.
  say(T.idea, 'chime', 0.2, { pitch: 2093 }); say(T.drop + 0.05, 'whoosh', 0.12, { dur: 0.3 }); say(T.drop + 0.32, 'boing', 0.3, { pitch: 1.1 }); say(T.drop + 0.62, 'boing', 0.16, { pitch: 1.3 });
  say(T.pillow, 'whoosh', 0.12, { dur: 0.3 }); say(T.squash + 0.08, 'thud', 0.22, { pitch: 1.2 }); say(T.back + 0.05, 'boing', 0.2, { pitch: 1.4 });
  // The patent: a stamp; "catchy": a sad trombone.
  say(T.patent + 0.1, 'whoosh', 0.14, { dur: 0.3 }); say(T.catchy - 0.1, 'slap', 0.3); say(E(8) + 0.02, 'trombone', 0.14, { pitch: 1.4 });
  // The computer: the wardrobe pops up; the lorry starts, hits the bump, things rattle.
  say(T.wardrobe, 'pop', 0.26, { pitch: 0.6 }); say(T.wardrobe + 0.25, 'boing', 0.16);
  say(T.drive, 'engine', 0.2, { dur: E(9) - T.drive + 0.3 });
  say(bumpTime(9), 'thud', 0.34, { pitch: 0.8 }); say(bumpTime(9) + 0.05, 'clack', 0.24, { pitch: 0.7 }); say(bumpTime(9) + 0.12, 'clack', 0.18, { pitch: 1.1 }); say(E(9) + 0.05, 'trombone', 0.12, { pitch: 0.8 });
  // Wrapped: a rustle of plastic; the bump again, and this time a soft boing; arrived; the convoy.
  say(T.wrapped + 0.1, 'rustle', 0.16, { dur: 0.5 }); say(T.wrapped + 0.25, 'pop', 0.2, { pitch: 1.3 });
  say(C(10, 1), 'engine', 0.16, { dur: T.off - C(10, 1) + 1 });
  say(bumpTime(10), 'boing', 0.32, { pitch: 0.8 });
  say(T.safe + 0.4, 'kaching', 0.2);
  say(T.off - 0.1, 'whoosh', 0.22, { dur: 0.6 }); say(T.off + 0.25, 'whoosh', 0.2, { dur: 0.6 }); say(T.off + 0.15, 'honk', 0.16);
  // The radio: a jingle of chimes as ON AIR lights.
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.live + k * 0.07, 'chime', 0.12, { pitch }));
  // The calendar: a page flip, a ding on the day.
  say(T.calendar + 0.05, 'whoosh', 0.16, { dur: 0.3 }); say(T.monday + 0.1, 'chime', 0.16, { pitch: 1760 });
  // The no-pop kind: squeaks instead of pops; the promise: a chime.
  for (let k = 0; k < 6; k++) say(T.noPop + 0.1 + k * 0.42, 'squeal', 0.1, { pitch: 1.4 + (k % 2) * 0.2 });
  say(T.promise + 0.1, 'chime', 0.16, { pitch: 1318.5 }); say(T.promise + 0.2, 'chime', 0.14, { pitch: 1568 });
  // The end chimes and the follow button.
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(END + 0.05 + k * 0.06, 'chime', 0.12, { pitch }));
  follow.sounds(FOLLOW_AT).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- the lorry --- */

/** The lorry's run in shot `line`: from x0 to x1 (road-local), over the bump at 2. */
function run(line) {
  return line === 9 ? { a: T.drive, b: E(9) + 0.25, x0: -3.2, x1: 5.5 } : { a: C(10, 1) - 0.1, b: T.off - 0.2, x0: -3.2, x1: 5.0 };
}
function lorryX(line, t) { const r = run(line); return lerp(r.x0, r.x1, smooth(prog(t, r.a, r.b))); }
/** When the lorry's back wheels reach the bump. */
function bumpTime(line) {
  const r = run(line);
  // Solve x(t) + (-1.3) = 2 for t by search.
  for (let t = r.a; t < r.b; t += 0.01) if (lorryX(line, t) - 1.3 >= 2) return t;
  return r.b;
}

/* ---------------------------------------------------------------- render --- */

function place(p, x, y, z, ry = 0) { p.visible = true; p.position.set(x, y, z); p.rotation.set(0, ry, 0); p.rest(); }

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  people.forEach((p) => { p.visible = false; });
  finger.visible = false; weight.visible = false;
  shop.egg.visible = false; rag.visible = false;
  lorry.visible = false; convoy.forEach((l) => { l.visible = false; }); wardrobe.visible = false; strips.visible = false;
  computer.coat.visible = false;
  sheets.forEach((s) => s.update(t));
  shop.heat(0); shop.feed(0, t); shop.pile(0, t);
  radio.air(t, false);
  let view;

  if (shot === 0) {
    // The finger on the wall, close; then out to the room, where the dad leans back on it.
    const f = fingerAt(t);
    finger.visible = t < T.reveal + 0.12;
    finger.position.set(f.x, f.y - (1 - f.down) * 0.25, 0.035 + (1 - f.down) * 0.3);
    place(dad, -1.05, 0, 0.3);
    if (t > T.walls - 0.15) { dad.lean(smooth(prog(t, T.walls - 0.15, T.walls))); }
    if (t > T.walls + 0.35) { dad.rest(); const j = smooth(prog(t, T.walls + 0.35, T.walls + 0.6)); dad.position.z = 0.3 + 0.3 * j; dad.position.x = -1.05 + 0.5 * j; dad.rotation.y = -0.5 * j; dad.shock(1); dad.position.y = Math.max(0, Math.sin(Math.PI * clamp(prog(t, T.walls + 0.35, T.walls + 0.7)))) * 0.12; }
    const macro = [MACRO.x + 0.02, MACRO.y - 0.02, 0.86, MACRO.x, MACRO.y, 0, 40];
    const wide = push(t, T.reveal + 0.55, CUT[1], [-0.55, 1.3, 4.2, -0.62, 1.12, 0, 46], [-0.57, 1.28, 4.0, -0.62, 1.12, 0, 46]);
    view = t < T.reveal ? push(t, 0, T.reveal, macro, [MACRO.x + 0.02, MACRO.y - 0.02, 0.92, MACRO.x, MACRO.y - 0.01, 0, 40]) : swoop(t, T.reveal, [MACRO.x + 0.02, MACRO.y - 0.02, 0.92, MACRO.x, MACRO.y - 0.01, 0, 40], wide, 0.55);
    frameLight(V(-0.3, 1, 0.5), 4);
  } else if (shot <= 3 || shot === 6 || shot === 7) {
    // The workshop.
    const X = SHOP_X;
    if (shot === 1) {
      place(engA, X - 0.55, 0, 2.15, 0.25); place(engB, X + 0.55, 0, 2.2, -0.25);
      engA.wave(t, smooth(prog(t, CUT[1] + 0.2, CUT[1] + 0.5)) * (1 - smooth(prog(t, C(1, 3), C(1, 3) + 0.3))));
      // "Wipe it clean": a rag over the table.
      if (t > T.wipe - 0.4) { rag.visible = true; const a = engB.arms[1]; a.shoulder.rotation.x = -1.35 + 0.2 * Math.cos(t * 14); a.shoulder.rotation.z = 0.35 + 0.3 * Math.sin(t * 14); a.elbow.rotation.x = -0.5; }
      view = push(t, CUT[1], CUT[2], [X, 1.7, 6.6, X, 1.2, 0.8, 46], [X, 1.68, 6.3, X, 1.2, 0.8, 46]);
      frameLight(V(X, 1, 0.5), 4);
    } else if (shot === 2) {
      shop.heat(smooth(prog(t, T.heat - 0.3, T.heat + 0.4)));
      shop.feed(0, t);
      place(engA, X - 1.3, 0, 0.3, 0.6);
      view = push(t, CUT[2], CUT[3], [X + 1.5, 3.05, 3.3, X, 0.9, -0.45, 46], [X + 1.4, 3.0, 3.1, X, 0.9, -0.45, 46]);
      frameLight(V(X, 1, -0.3), 4);
    } else if (shot === 3) {
      shop.heat(1);
      const p = clamp(prog(t, CUT[3] + 0.05, T.bubbles + 0.5));
      shop.feed(p, t);
      place(engA, X - 1.2, 0, 1.25, 0.6); place(engB, X + 1.2, 0, 1.25, -0.6);
      const s = smooth(prog(t, T.bubbles - 0.1, T.bubbles + 0.1));
      engA.shock(s); engB.shock(s);
      view = push(t, CUT[3], CUT[4], [X + 0.1, 2.45, 4.6, X, 0.95, 0.9, 50], [X + 0.1, 2.4, 4.4, X, 0.95, 0.9, 50]);
      frameLight(V(X, 1, 0.8), 3.5);
    } else if (shot === 6) {
      shop.heat(0); shop.feed(1, t);
      shop.pile(clamp(prog(t, CUT[6], E(6) + 0.1)), t);
      place(engA, X - 1.7, 0, -0.55, 0.5); place(engB, X - 1.05, 0, -0.35, -0.2);
      engA.glum(smooth(prog(t, C(6, 1), C(6, 1) + 0.3))); engB.glum(smooth(prog(t, C(6, 2) - 0.1, C(6, 2) + 0.2)));
      view = push(t, CUT[6], CUT[7], [X - 0.5, 1.6, 2.7, X - 2.2, 0.95, -1.4, 50], [X - 0.6, 1.58, 2.5, X - 2.2, 0.95, -1.4, 50]);
      frameLight(V(X - 1.8, 1, -1), 4);
    } else {
      // The idea, and the egg.
      shop.heat(0); shop.feed(1, t); shop.pile(1, t);
      place(engA, X - 0.4, 0, 2.3, 0.2); place(engB, X + 0.55, 0, 2.35, -0.2);
      engB.hold(1, 0.9);
      const dropAt = T.drop, fall = clamp(prog(t, dropAt, dropAt + 0.3));
      const hand = V(X + 0.48, 1.06, 2.62);
      shop.egg.visible = true;
      const bounce = t < dropAt ? 0 : t < dropAt + 0.3 ? 0 : Math.abs(Math.sin((t - dropAt - 0.3) * 9)) * 0.35 * Math.exp(-(t - dropAt - 0.3) * 4);
      const y = t < dropAt ? hand.y : t < dropAt + 0.3 ? lerp(hand.y, 0.12, fall * fall) : 0.12 + bounce;
      shop.egg.position.set(hand.x - SHOP_X, y, hand.z);
      shop.egg.rotation.z = t > dropAt ? (t - dropAt) * 3 : 0;
      if (t > dropAt) engB.hold(0);
      if (t > dropAt + 0.5) { engA.cheer(t, smooth(prog(t, dropAt + 0.5, dropAt + 0.7))); engB.cheer(t + 0.3, smooth(prog(t, dropAt + 0.55, dropAt + 0.75))); }
      view = push(t, CUT[7], T.pillow, [X + 0.1, 1.55, 6.4, X + 0.1, 1.2, 2.2, 46], [X + 0.1, 1.53, 6.2, X + 0.1, 1.2, 2.2, 46]);
      frameLight(V(X, 1, 2.2), 3);
      if (t >= T.pillow) {
        // How it works: close on the sheet; a weight comes down, the bubbles under it squash, and push it back up.
        const down = smooth(prog(t, T.squash - 0.25, T.squash + 0.1)), up = smooth(prog(t, T.back - 0.05, T.back + 0.3));
        const k = down * (1 - 0.75 * up);
        weight.visible = true;
        weight.position.set(X + 0.02, 0.89 + (1 - down) * 0.35 + up * 0.1 * Math.max(0, Math.sin((t - T.back) * 9)) - k * 0.03, 0.95);
        shop.out.update(t, { x: 0.02, y: -0.02, r: 0.2, k });
        view = push(t, T.pillow, CUT[8], [X + 0.05, 1.08, 1.6, X, 0.88, 0.95, 40], [X + 0.05, 1.06, 1.52, X, 0.88, 0.95, 40]);
        frameLight(V(X, 0.9, 0.95), 1);
      }
    }
  } else if (shot === 8) {
    // The patent card over the two of them, deadpan.
    const X = SHOP_X;
    shop.feed(1, t); shop.pile(1, t);
    place(engA, X - 0.4, 0, 2.3, 0.2); place(engB, X + 0.55, 0, 2.35, -0.2);
    if (t > T.catchy - 0.1) { engA.glum(0.6); engB.cross(1); }
    view = push(t, CUT[8], CUT[9], [X + 0.1, 1.5, 6.2, X + 0.1, 1.3, 2.2, 46], [X + 0.1, 1.48, 6.0, X + 0.1, 1.3, 2.2, 46]);
    frameLight(V(X, 1, 2.2), 3);
  } else if (shot <= 5) {
    // The wallpaper shop.
    const X = STORE_X;
    place(engA, X + 1.25, 0, 0.42, -0.3);
    engA.wave(t, shot === 4 ? smooth(prog(t, C(4, 1), C(4, 1) + 0.3)) : 0);
    if (shot === 5) engA.glum(smooth(prog(t, CUT[5] + 0.2, CUT[5] + 0.5)));
    if (shot === 4 && t > T.wipe) engA.cheer(t, 0);
    // Shoppers stroll past and don't stop.
    const strollers = [[shopper1, CUT[4] - 0.2, 0.95], [shopper3, CUT[4] + 0.9, 1.2]];
    strollers.forEach(([p, from, z]) => {
      const q = prog(t, from, from + 3.2);
      if (q <= 0 || q >= 1) return;
      place(p, X - 1.6 + q * 4.2, 0, z, Math.PI / 2); p.walkPose(t, 1);
      p.head.rotation.y = -0.9 * Math.sin(Math.PI * q);
    });
    if (shot === 5) {
      // The lady walks up, turns, leans back on it... and it pops.
      const arrive = smooth(prog(t, CUT[5], T.lean - 0.1));
      const jump = prog(t, T.pops + 0.05, T.pops + 0.45), leave = smooth(prog(t, T.pops + 0.5, E(5) + 0.5));
      place(lady, lerp(X - 1.2, X + 0.2, arrive) + leave * 2.4, 0, lerp(1.4, 0.33, arrive) + jump * 0.25 + leave * 0.5, arrive < 1 ? Math.PI / 2 : 0);
      if (arrive < 1) lady.walkPose(t, 1);
      else if (t < T.pops + 0.05) lady.lean(smooth(prog(t, T.lean, T.lean + 0.25)));
      else { lady.shock(1); lady.position.y = Math.sin(Math.PI * clamp(jump)) * 0.2; if (leave > 0) { lady.rotation.y = Math.PI / 2; lady.walkPose(t * 1.6, 1); } }
    }
    view = shot === 4 ? push(t, CUT[4], CUT[5], [X + 0.55, 1.95, 5.0, X + 0.55, 1.85, 0, 46], [X + 0.55, 1.93, 4.8, X + 0.55, 1.85, 0, 46])
      : push(t, CUT[5], CUT[6], [X + 0.4, 1.45, 4.4, X + 0.35, 1.3, 0, 46], [X + 0.38, 1.43, 4.2, X + 0.35, 1.3, 0, 46]);
    frameLight(V(X + 0.5, 1, 1), 4);
  } else if (shot <= 10) {
    // The road and the lorry.
    const X = ROAD_X;
    lorry.visible = true;
    computer.run(t, 1);
    const line = shot;
    if (line === 9 && t < T.drive) {
      // Parked, close on the computer; a wardrobe pops up beside it, the same size.
      lorry.position.set(X - 3.2, 0, 0); lorry.drive(0, 0);
      wardrobe.visible = t > T.wardrobe - 0.05;
      const w = eBack(clamp(prog(t, T.wardrobe - 0.05, T.wardrobe + 0.25)));
      wardrobe.scale.setScalar(Math.max(0.001, w));
      wardrobe.position.set(X - 4.4, 0, 1.95);
      view = push(t, CUT[9], T.drive, [X - 3.7, 1.7, 7.4, X - 3.9, 1.25, 0.4, 44], [X - 3.7, 1.68, 7.1, X - 3.9, 1.25, 0.4, 44]);
      frameLight(V(X - 3.6, 1, 0.8), 4);
    } else {
      // Rolling: the camera tracks it along the road; over the bump.
      const x = lorryX(line, t);
      const bt = bumpTime(line);
      const hit = Math.exp(-Math.max(0, t - bt) * 6) * (t > bt ? 1 : 0);
      const jolt = line === 9 ? hit * Math.sin((t - bt) * 30) : hit * Math.sin((t - bt) * 14) * 0.4;
      lorry.position.set(X + x, 0, 0); lorry.drive(x, Math.abs(jolt));
      computer.coat.visible = line === 10;
      if (line === 10) { const c = eBack(clamp(prog(t, T.wrapped + 0.1, T.wrapped + 0.4))); computer.coat.scale.setScalar(Math.max(0.001, c)); }
      computer.rotation.z = line === 9 ? jolt * 0.12 : jolt * 0.04;
      computer.position.y = lorry.BED.y + (line === 9 ? Math.abs(jolt) * 0.12 : Math.abs(jolt) * 0.25);
      if (line === 9 && t > bt) computer.run(t, Math.sin(t * 40) > 0 ? 1 : 0);
      // The customer, at the office, waiting; then delighted.
      place(boss, X + 8.2, 0, 1.8, -0.6);
      if (line === 10 && t > T.safe) boss.cheer(t, smooth(prog(t, T.safe, T.safe + 0.2)));
      if (line === 9) boss.visible = false;
      const cx = line === 10 ? x + 0.9 : clamp(x, -2.6, 6.2) + 0.2;
      if (line === 10 && t < C(10, 1) - 0.1) {
        view = push(t, CUT[10], C(10, 1) - 0.1, [X - 3.7, 1.8, 6.6, X - 3.9, 1.2, 0, 44], [X - 3.7, 1.78, 6.3, X - 3.9, 1.2, 0, 44]);
      } else if (line === 10 && t > T.off - 0.35) {
        // "Took off": more lorries, piled with rolls, race past the office.
        lorry.visible = false;
        convoy.forEach((l, k) => { l.visible = true; const q = prog(t, T.off - 0.35 + k * 0.35, T.off + 0.9 + k * 0.35); l.position.set(X + lerp(-2, 16, q), 0, 1.0 - k * 0.0); l.drive(q * 18, Math.abs(Math.sin(t * 20)) * 0.2); });
        view = [X + 7.4, 1.4, 7.6, X + 7.6, 1.05, 0, 46];
      } else {
        view = [X + cx, 1.45, 7.4, X + cx, 0.95, 0, 48];
      }
      frameLight(V(X + cx, 1, 0.5), 6);
    }
  } else if (shot <= 12) {
    // The radio studio; the calendar over it.
    const X = RADIO_X;
    place(dj, X + 0.25, 0, -0.35);
    radio.air(t, t > T.live - 0.05);
    const holding = t > C(11, 4) - 0.2;
    if (holding) dj.hold(1, 0.85);
    radio.sheet.visible = holding;
    radio.sheet.position.set(-0.12, 1.2, 0.25);
    if (t > T.live) dj.head.rotation.z = Math.sin(t * 8) * 0.08;
    const medium = push(t, CUT[11], T.popped - 0.3, [X + 0.3, 1.65, 3.4, X + 0.2, 1.45, 0, 46], [X + 0.3, 1.63, 3.2, X + 0.2, 1.45, 0, 46]);
    view = shot === 11 ? (t < T.popped - 0.3 ? medium : swoop(t, T.popped - 0.3, medium, [X + 0.18, 1.42, 1.75, X + 0.12, 1.3, 0.2, 42], 0.45))
      : push(t, CUT[12], CUT[13], [X + 0.4, 1.5, 4.4, X + 0.2, 1.7, 0, 46], [X + 0.4, 1.5, 4.2, X + 0.2, 1.7, 0, 46]);
    frameLight(V(X, 1, 0), 3);
  } else {
    // Back home.
    if (shot === 13) {
      // On the sofa, squeezing the new kind: nothing pops, the air just moves along.
      place(dad, 0.55, 0.05, 0.75); dad.sit(1); dad.hold(1, 0.75);
      strips.visible = true;
      strips.position.set(0.55, 0.98, 1.12); strips.rotation.set(Math.PI / 2.4, 0, 0); strips.scale.setScalar(0.55);
      const squeeze = t > T.noPop - 0.2 && t < T.promise ? Math.max(0, Math.sin((t - T.noPop) * 7.5)) : 0;
      strips.press(3, 2, squeeze);
      if (t > T.noPop + 0.3 && t < T.promise) dad.cross(smooth(prog(t, T.noPop + 0.3, T.noPop + 0.6)));
      if (t > T.promise + 0.1) { strips.visible = false; dad.rest(); dad.sit(1); dad.cheer(t, smooth(prog(t, T.promise + 0.1, T.promise + 0.3))); }
      view = push(t, CUT[13], CUT[14], [0.6, 1.4, 4.0, 0.55, 1.1, 0.6, 46], [0.6, 1.38, 3.8, 0.55, 1.1, 0.6, 46]);
      frameLight(V(0.5, 1, 1), 3);
    } else {
      // He stands with his back to the wall and slides along it: a stripe of pops behind him. Then he dances.
      const p = clamp(prog(t, T.slide, T.failed + 0.5));
      place(dad, lerp(-2.3, -0.75, smooth(p)), 0, 0.3);
      dad.lean(t < T.failed + 0.55 ? 1 : 1 - smooth(prog(t, T.failed + 0.55, T.failed + 0.75)));
      if (t > END) { dad.rest(); dad.cheer(t, 1); }
      const follow = lerp(-1.9, -1.05, smooth(prog(t, T.slide, T.failed + 0.6)));
      view = [follow, 1.3, 4.0, follow - 0.05, 1.12, 0, 46];
      frameLight(V(0, 1, 0.5), 4);
    }
  }
  aim(view);

  /* The overlays. */
  const n = poppedBy(t);
  counter.innerHTML = `🫧 Popped: ${n.toLocaleString('en-GB')}`;
  const bumpScale = 1 + 0.06 * Math.exp(-((t * 30) % 3));
  counter.style.transform = `translateX(-50%) scale(${n ? bumpScale : 1})`;
  chip.style.opacity = '0';
  if (shot === 1) setChip('📍 New Jersey', CUT[1] + 0.25, t);
  else if (shot === 5) setChip('🧾 Rolls sold: 0', T.lean - 0.3, t);
  else if (shot === 6) setChip(`📅 ${Math.min(3, 1 + Math.floor(prog(t, CUT[6], E(6)) * 3))} year${prog(t, CUT[6], E(6)) * 3 >= 1 ? 's' : ''}`, CUT[6] + 0.1, t);
  else if (shot === 7 && t > T.squash - 0.2) setChip(t < T.back - 0.1 ? '⬇️ Squash' : '💨 Air pushes back', t < T.back - 0.1 ? T.squash - 0.2 : T.back - 0.1, t);
  else if (shot === 9) setChip('🖥️ IBM · 1960', CUT[9] + 0.15, t);
  else if (shot === 10 && t > T.off - 0.3) setChip('📈 Orders: ↑↑↑', T.off - 0.2, t);
  else if (shot === 11) setChip('📻 Indiana', CUT[11] + 0.2, t);
  else if (shot === 13 && t < T.promise) setChip('🚫 Can\'t pop', T.noPop, t);
  // The light bulb.
  const b = shot === 7 ? clamp(prog(t, T.idea - 0.05, T.idea + 0.1)) * (1 - clamp(prog(t, T.drop - 0.1, T.drop + 0.1))) : 0;
  bulb.style.opacity = String(b);
  if (b > 0) { const s = toScreen(V(SHOP_X - 0.4, 1.95, 2.3)); bulb.style.transform = `translate(${s.x - 65}px, ${s.y - 110}px) scale(${eBack(clamp(prog(t, T.idea - 0.05, T.idea + 0.15)))})`; }
  // The patent, and its stamp on "catchy".
  const pt = shot === 8 ? clamp(prog(t, T.patent, T.patent + 0.25)) : 0;
  patent.style.opacity = String(pt > 0 ? 1 : 0);
  patent.style.transform = `translateY(${(1 - eOut(pt)) * 700}px) rotate(${-2 + (1 - pt) * 6}deg)`;
  const st = clamp(prog(t, T.catchy - 0.12, T.catchy));
  stamp.style.opacity = String(st > 0 ? 1 : 0);
  stamp.style.transform = `rotate(-10deg) scale(${lerp(2.4, 1, st * st)})`;
  // The calendar, the day circled.
  const ca = shot === 12 ? clamp(prog(t, T.calendar, T.calendar + 0.2)) : 0;
  calendar.style.opacity = String(ca > 0 ? 1 : 0);
  calendar.style.transform = `perspective(1200px) rotateX(${(1 - eOut(ca)) * 80}deg)`;
  // The promise.
  const pr = shot === 13 ? clamp(prog(t, T.promise, T.promise + 0.18)) : 0;
  promise.style.opacity = String(pr > 0 ? 1 : 0);
  promise.style.transform = `scale(${pr > 0 ? 0.7 + 0.3 * eBack(pr) : 0.7}) rotate(-2deg)`;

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
  music: { mood: 'upbeat', seed: 1957, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[7], kind: 'hero' }, { start: CUT[7], end: CUT[11], kind: 'device' }, { start: CUT[11], end: CUT[14], kind: 'statement' }, { start: CUT[14], end: DURATION, kind: 'end' }], drops: [T.reveal, T.off] },
  info: { cover: +(T.walls + 0.05).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), popped: poppedBy(DURATION), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
