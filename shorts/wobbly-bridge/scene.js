/*
 * The Wobbly Bridge: why London's Millennium Bridge was shut two days after
 * it opened. A funny true story, told in thirteen shots cut to the voice:
 *
 *  11  the hook: the bridge at its worst, and how long it lasted
 *   0  the ribbon is cut
 *   1  ninety thousand people come, and the deck starts to sway
 *   2  not up and down but side to side, like a dad at a wedding
 *   3  only seven centimetres: a cup of tea on the handrail disagrees
 *   4  the people were making it worse
 *   5  how: each leans as the deck slides, and every step pushes it further
 *   6  metronomes on a plank do the same, out of step and then in it
 *   7  so it was shut: a calendar from opening day to closing day, a stamp, a sad trombone
 *   8  two years, five million pounds and about ninety dampers underneath
 *  12  the test: two thousand people in hard hats sent across to make it wobble
 *   9  they couldn't: the tea does not move, the dad still dances
 *  10  but the sign says what Londoners call it
 *
 * Facts are in script.js, with where they were checked. The world is
 * london.js, the people crowd.js, everything else props.js. Every shot keeps
 * what matters inside the frame a tall phone shows, clear of Shorts' buttons.
 */
import * as THREE from 'three';
import { H, W, createStage, finish } from './stage.js';
import { clamp, eBack, eOut, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { NORTH, PIERS, SOUTH, WIDTH, buildBridge, buildLondon, sway } from './london.js';
import { buildCrowd, buildDad } from './crowd.js';
import { buildClosed, buildDampers, buildDisco, buildMetronomes, buildOpening, buildSign, buildTea } from './props.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));

/* -------------------------------------------------------------- the timing --- */

// Room after a line for its joke or its picture: the calendar's stamp, the dad's dance, the metronomes falling
// into step, the trombone, the stillness.
const clock = timeline(VOICE, { lead: 0.15, gap: 0.28, pauses: { 0: 0.45, 2: 0.35, 3: 0.55, 4: 0.2, 7: 0.7, 8: 2.4, 9: 0.2, 10: 1.0, 11: 1.2 } });
const { starts, C, E } = clock;
// Over a minute with room to spare: TikTok's Creator Rewards count only videos longer than one.
const DURATION = Math.ceil((clock.end + 2.6) * 30) / 30;
/** Each shot is cut just before its line. */
const CUT = starts.map((s, i) => (i ? s - 0.12 : 0));
const shotAt = (t) => {
  let shot = 0;
  // A shot a line: the hook (11) first, then the story; the engineers' test (12) comes before the stillness (9).
  const map = [11, 0, 1, 2, 3, 4, 5, 6, 7, 8, 12, 9, 10];
  CUT.forEach((at, i) => { if (t >= at) shot = map[i]; });
  return shot;
};

// The moments the picture and the sound share.
const T = {
  snip: C(1, 1) + 0.15,
  flip: C(8, 2) - 0.1,
  // The stamp and the trombone wait for the line to finish, so neither lands on a word.
  stamp: E(8) + 0.08,
  count: [C(2, 0), C(2, 1) + 0.4],
  swayIn: C(2, 3) - 0.2,
  notUp: C(3, 0) + 0.1,
  sideways: C(3, 1),
  dad: C(3, 2) - 0.1,
  ball: C(3, 3),
  gauge: C(4, 1),
  spill: C(4, 2) + 0.1,
  worse: C(5, 2),
  arrows: C(6, 0) + 0.2,
  further: C(6, 4),
  metro: [C(7, 1), E(7) + 0.75],
  shut: C(8, 1),
  trombone: E(8) + 0.5,
  years: C(9, 1),
  money: [C(9, 2), C(9, 2) + 1.1],
  dampers: [C(9, 3), C(9, 5) + 0.3],
  test: [C(10, 1), C(10, 4) + 0.6],
  couldnt: C(11, 0),
  still: C(11, 2),
  slap: C(12, 2) - 0.1,
  forgets: C(12, 4),
};

/* -------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 32,
  tint: '#eaf2ff',
  backdrop: ['#4f8fdf', '#8dbcef', '#dfeaf2'],
  envIntensity: 0.8,
  hemi: ['#e4eeff', '#7d8f62', 0.7],
  key: { color: '#fff0da', intensity: 2.7, position: [26, 40, 30] },
  shadow: 34,
  lens: { focus: 20, aperture: 0.00025, maxblur: 0.004 },
  bloom: [0.12, 0.4, 1.1],
});
scene.fog = new THREE.Fog('#cddff1', 120, 430);
scene.add(light.target);
const SUN = light.position.clone();
camera.far = 900;

const london = buildLondon();
const bridge = buildBridge();
const crowd = buildCrowd(380, sway);
const dad = buildDad();
const disco = buildDisco();
const opening = buildOpening(bridge);
const tea = buildTea();
const closed = buildClosed();
const dampers = buildDampers();
const sign = buildSign();
const BENCH = { x: 3.4, y: -0.2, z: NORTH - 6.2 };
const metronomes = buildMetronomes(...T.metro);
metronomes.position.set(BENCH.x, BENCH.y, BENCH.z);
metronomes.rotation.y = Math.PI;
sign.position.set(-1.2, 0, SOUTH + 1.6);
// The calendar's stamp says it is shut; a sign on the barrier as well would not fit beside the dad in a tall frame.
closed.sign.visible = false;
scene.add(london.world, bridge, crowd.group, dad, disco, opening, tea, closed, dampers, sign, metronomes);

/* What is drawn over the people to say what they are doing: an arrow at the feet of each of the three nearest the
   camera in shot 5, showing which way their step pushes the deck. */
const arrows = [0, 1, 2].map(() => {
  const a = new THREE.Group();
  const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 0.35, 0.25), toneMapped: false });
  a.add(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10).rotateZ(Math.PI / 2).translate(0.08, 0, 0), red), new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.07, 14).rotateZ(-Math.PI / 2).translate(0.19, 0, 0), red));
  scene.add(a);
  return a;
});
const PINS = [{ i: 379, x: -0.28, z: 4.1 }, { i: 378, x: 0.05, z: 3.6 }, { i: 377, x: 0.33, z: 4.3 }].map((p) => ({ ...p, face: Math.PI }));

/* ---------------------------------------------------------------- the sway --- */

/** How far the middle of the main span is pushed sideways at t, in units, by shot. Sways once a second, as it did. */
function swayAt(t, shot) {
  const wave = Math.sin(TAU * 1.0 * (t - T.swayIn));
  let size = 0;
  if (shot === 1) size = 0.22 * smooth(prog(t, T.swayIn, T.swayIn + 1.4));
  else if (shot === 2) size = t < T.dad ? 0.14 : 0.12;
  else if (shot === 3) size = 0.03 + 0.012 * smooth(prog(t, T.spill - 0.6, T.spill));
  else if (shot === 4) size = 0.12;
  else if (shot === 5) size = 0.03 + 0.13 * smooth(prog(t, T.arrows, E(6)));
  // The hook shows it at its worst.
  else if (shot === 11) size = 0.26;
  return size * wave;
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// In single quotes, so it can go inside a style="" attribute as well as a style object.
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', RED = '#ff6f61', GREEN = '#57f2a2';
const showCaption = captions(LINES, shown, clock, { colours: [RED, YELLOW, YELLOW, YELLOW, YELLOW, RED, YELLOW, YELLOW, RED, YELLOW, YELLOW, GREEN, YELLOW], top: 1210, skip: [0] });

// The hook as a headline, whole from the very first frame: the apps offer only a few frames to choose a cover from,
// often the first, so the opening is itself the thumbnail. It says what the voice says, so line 0 has no caption.
const headline = el({ left: '120px', right: '120px', top: '290px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '128px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This bridge<br>lasted<br><span class="days" style="color:${RED}">2 days</span> <span style="font-size:110px">😅</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '30px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
const headFace = el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);

// A chip at the top: what the shot is counting.
const chip = el({ left: '50%', top: '262px', transform: 'translateX(-50%)', padding: '14px 34px 16px', borderRadius: '40px', background: 'rgba(8,11,34,.82)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', whiteSpace: 'nowrap', boxShadow: '0 10px 28px rgba(0,0,0,.35)', opacity: '0' });

// The calendar: a page for the day it opened, turned over to the day it shut, and stamped.
// It sits top right in the shot where the bridge is shut, clear of the dad's head.
const calendar = el({ left: '540px', top: '290px', width: '500px', height: '520px', perspective: '1400px', opacity: '0', transformOrigin: '0 0' });
const page = (day, date, colour) => `<div style="height:110px;background:${colour};border-radius:30px 30px 0 0;color:#fff;font:800 56px ${FONT};display:flex;align-items:center;justify-content:center;letter-spacing:.06em">JUNE 2000</div>`
  + `<div style="height:410px;background:#fffdf7;border-radius:0 0 30px 30px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:${FONT};color:#16264d"><div style="font-weight:800;font-size:250px;line-height:.95">${date}</div><div style="font-weight:800;font-size:52px;letter-spacing:.08em">${day}</div></div>`;
const under = el({ inset: '0', borderRadius: '30px', boxShadow: '0 22px 50px rgba(0,0,0,.45)' }, calendar, page('MONDAY', '12', '#d7263d'));
const leaf = el({ inset: '0', borderRadius: '30px', transformOrigin: '50% 0', backfaceVisibility: 'hidden' }, calendar, page('SATURDAY', '10', '#2f5aa8'));
const stamp = el({ left: '-30px', right: '-30px', top: '418px', textAlign: 'center', font: `800 92px ${FONT}`, color: '#d7263d', border: '12px solid #d7263d', borderRadius: '26px', padding: '4px 0 10px', transform: 'rotate(-9deg)', opacity: '0', background: 'rgba(255,253,247,.85)' }, calendar, 'CLOSED');

// "Not up and down / side to side": two cards, one crossed out and one ticked.
const ways = el({ left: '50%', top: '300px', transform: 'translateX(-50%)', display: 'flex', gap: '30px', opacity: '0' });
const wayCard = (arrow, mark, colour) => el({ position: 'relative', width: '220px', height: '220px', borderRadius: '36px', background: 'rgba(8,11,34,.82)', color: '#fff', font: `800 150px ${FONT}`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 12px 30px rgba(0,0,0,.4)' }, ways, `${arrow}<div class="mark" style="position:absolute;right:-22px;top:-22px;width:92px;height:92px;border-radius:50%;background:${colour};color:#fff;font:800 64px ${FONT};display:flex;align-items:center;justify-content:center;opacity:0;transform:scale(0)">${mark}</div>`);
const upDown = wayCard('↕', '✗', '#e63946'), sideways = wayCard('↔', '✓', '#21a35b');

// The gauge for seven centimetres: two ticks at the ends of the cup's travel, and a tag.
const gauge = el({ left: '0', top: '0', width: '0', height: '0', opacity: '0' });
const gaugeBar = el({ top: '0', height: '0', borderLeft: '6px solid #fff', borderRight: '6px solid #fff', boxSizing: 'border-box' }, gauge);
el({ left: '0', right: '0', top: '50%', borderTop: '5px solid #fff', height: '0' }, gaugeBar);
const gaugeTag = el({ top: '-120px', left: '50%', transform: 'translateX(-50%)', padding: '10px 24px 12px', borderRadius: '24px', background: '#ff4b3e', color: '#fff', font: `800 60px ${FONT}`, whiteSpace: 'nowrap', boxShadow: '0 8px 22px rgba(0,0,0,.4)' }, gauge, '7 cm');

// How far it sways, drawn as it grows: a trace across a card.
const graph = el({ left: '50%', top: '262px', width: '600px', height: '250px', transform: 'translateX(-50%)', borderRadius: '30px', background: 'rgba(8,11,34,.8)', boxShadow: '0 12px 30px rgba(0,0,0,.35)', opacity: '0', overflow: 'hidden' });
el({ left: '28px', top: '18px', color: '#fff', font: `800 40px ${FONT}`, letterSpacing: '.06em' }, graph, 'SWAY');
const trace = document.createElement('canvas');
trace.width = 560; trace.height = 170;
Object.assign(trace.style, { position: 'absolute', left: '20px', top: '66px' });
graph.appendChild(trace);

// Two years, five million pounds, ninety dampers: three chips stacked.
const bill = el({ left: '50%', top: '262px', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '18px' });
const billChip = () => el({ position: 'relative', padding: '12px 32px 14px', borderRadius: '36px', background: 'rgba(8,11,34,.84)', color: '#fff', font: `800 56px ${FONT}`, whiteSpace: 'nowrap', boxShadow: '0 10px 26px rgba(0,0,0,.35)', opacity: '0' }, bill);
const billYears = billChip(), billMoney = billChip(), billDampers = billChip();

/* -------------------------------------------------------------- the camera --- */

/** A view: where the camera is, what it looks at, its field of view, and how far it is focused. */
const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 32], t = 0, drift = 1) {
  camera.position.set(px + Math.sin(t * 0.6) * 0.04 * drift, py + Math.sin(t * 0.8 + 1) * 0.03 * drift, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** Close shots need a near plane close in, and a tight shadow around them; wide ones the opposite. */
function frameLight(center, half, near) {
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}

const TEA_Z = 3.0, TEA_X = WIDTH / 2 - 0.02, DAD_Z = SOUTH - 6.2;
/** Nobody between the camera and the cup, or standing at it. */
const TEA_CLEAR = [{ x: TEA_X, z: TEA_Z + 0.9, r: 0.45 }, { x: TEA_X, z: TEA_Z + 0.4, r: 0.35 }, { x: TEA_X, z: TEA_Z, r: 0.28 }, { x: 0.3, z: TEA_Z + 0.75, r: 0.45 }, { x: 0.05, z: TEA_Z + 0.55, r: 0.5 }, { x: 0.05, z: TEA_Z + 1.25, r: 0.5 }, { x: 0.35, z: TEA_Z - 0.3, r: 0.35 }];
const P = new THREE.Vector3();
function onPage(x, y, z) {
  camera.updateMatrixWorld();
  P.set(x, y, z).project(camera);
  return [(P.x * 0.5 + 0.5) * W, (-P.y * 0.5 + 0.5) * H];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: the deck groaning under a lurching crowd, and a boing on "two days".
  say(0, 'crowd', 0.16, { dur: CUT[1] + 0.2 });
  for (let at = 0.1; at < CUT[1]; at += 0.5) say(at, 'creak', 0.17, { dur: 0.6, pitch: 0.75 + (at % 1) * 0.3 });
  // Sounds that are part of a joke wait for the words to end; the rest are kept under the voice.
  say(E(0) + 0.05, 'boing', 0.34);
  // Opening day: a crowd waiting, the snip, a cheer.
  say(CUT[1], 'crowd', 0.1, { dur: CUT[2] - CUT[1] + 0.3 });
  say(T.snip, 'snip', 0.24);
  say(T.snip + 0.08, 'crowd', 0.22, { dur: 1.6 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.snip + 0.1 + k * 0.07, 'chime', 0.18, { pitch }));
  say(T.flip, 'whoosh', 0.16, { dur: 0.35 });
  say(T.stamp, 'thud', 0.55, { pitch: 0.9 });
  say(T.stamp, 'slap', 0.4);
  // Ninety thousand of them, and the deck beginning to groan.
  say(CUT[2], 'crowd', 0.15, { dur: CUT[6] - CUT[2] });
  for (let k = 0; k < 14; k++) say(lerp(T.count[0], T.count[1], k / 13), 'tick', 0.12);
  for (let at = T.swayIn + 0.3; at < CUT[6]; at += 1) if (at < CUT[4] || at > CUT[5]) say(at, 'creak', at < T.swayIn + 1.5 ? 0.14 : 0.2, { dur: 0.7, pitch: 0.8 + (at % 3) * 0.1 });
  say(T.notUp, 'clack', 0.18, { pitch: 0.5 });
  say(C(3, 2) - 0.12, 'boing', 0.26);
  say(T.ball - 0.25, 'whoosh', 0.18, { dur: 0.5 });
  [1568, 2093, 2637].forEach((pitch, k) => say(T.ball + 0.2 + k * 0.09, 'chime', 0.14, { pitch }));
  // The tea: it slops, and a little goes over.
  for (let k = 0; k < 3; k++) say(T.spill + k * 0.5, 'pop', 0.12, { pitch: 1.6 });
  // Every step a push.
  for (let at = T.arrows; at < CUT[7] - 0.2; at += 0.5) say(at, 'thud', 0.1 + 0.1 * prog(at, T.arrows, E(6)), { pitch: 2.2 });
  // The metronomes: each one's click, until they click as one.
  metronomes.ticks.forEach(({ t, i }) => { if (t > CUT[7] && t < CUT[8]) say(t, 'clack', 0.11, { pitch: 1.5 + i * 0.03, pan: (i - 2) / 4 }); });
  // Shut.
  say(T.shut, 'clack', 0.18, { pitch: 0.45 });
  say(T.trombone, 'trombone', 0.24);
  // Two years, five million pounds, ninety dampers.
  say(T.years, 'whoosh', 0.14, { dur: 0.35 });
  for (let k = 0; k < 10; k++) say(lerp(...T.money, k / 9), 'tick', 0.1);
  say(T.money[1], 'kaching', 0.24);
  for (let k = 0; k < dampers.count; k++) say(lerp(...T.dampers, (k + 0.5) / dampers.count), 'click', 0.16, { pitch: 0.8 + (k % 4) * 0.1 });
  // The test: two thousand pairs of boots on the beat, and the deck says nothing.
  say(CUT[10], 'crowd', 0.12, { dur: CUT[11] - CUT[10] });
  for (let at = T.test[0]; at < CUT[11] - 0.1; at += 1 / 1.9) say(at, 'thud', 0.16, { pitch: 1.5 });
  // Still, and the sticker.
  say(T.couldnt + 0.35, 'tick', 0.16);
  say(CUT[11], 'crowd', 0.1, { dur: CUT[12] - CUT[11] + 0.4 });
  [1046.5, 1568].forEach((pitch, k) => say(T.still + k * 0.12, 'chime', 0.14, { pitch }));
  say(T.slap, 'slap', 0.34);
  say(T.forgets + 0.95, 'boing', 0.3, { pitch: 1.4 });
  say(T.forgets + 0.7, 'chime', 0.2, { pitch: 1318.5 });
}

/* ------------------------------------------------------------------ render --- */

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  const s = swayAt(t, shot), phase = TAU * (t - T.swayIn);
  bridge.bend(s);
  london.flow(t);

  // What each shot shows, everything else put away.
  opening.visible = shot === 0;
  opening.cut(eOut(prog(t, T.snip, T.snip + 0.45)));
  closed.visible = shot === 7;
  dampers.visible = shot === 8;
  dampers.fit(smooth(prog(t, ...T.dampers)));
  sign.visible = shot === 10;
  sign.slap(prog(t, T.slap - 0.12, T.slap));
  metronomes.visible = shot === 6;
  metronomes.swing(t);
  tea.visible = shot === 3 || shot === 9;
  disco.visible = shot === 2;
  dad.visible = shot === 2 || shot === 7 || shot === 9;
  arrows.forEach((a) => { a.visible = false; });

  // The people: waiting, then over the bridge; none on it once it is shut, nor in the shots away from it.
  const state = { s, phase, on: 0, wait: 0, sync: 0, pins: [], clear: null };
  if (shot === 0) Object.assign(state, { wait: 150, on: t > T.snip + 0.3 ? 380 * smooth(prog(t, T.snip + 0.3, CUT[2])) : 0 });
  else if (shot >= 1 && shot <= 5) Object.assign(state, { on: 380 });
  else if (shot === 9 || shot === 10) Object.assign(state, { on: 300 });
  else if (shot === 11) Object.assign(state, { on: 380 });
  else if (shot === 12) Object.assign(state, { on: 380, hivis: true, stomp: smooth(prog(t, T.test[0], T.test[0] + 0.6)), sync: 1, phase: TAU * 0.95 * t });
  if (shot === 5) Object.assign(state, { sync: smooth(prog(t, T.arrows, T.further)), pins: PINS });
  state.on = Math.round(state.on);

  // The dad: dancing on the deck, then glum at the barrier, then dancing to no wobble at all.
  const dadAt = shot === 7 ? [-0.12, 0, SOUTH + 1.3] : shot === 9 ? [0.28, 0, TEA_Z - 0.9] : [0.05, 0, DAD_Z];
  dad.position.set(dadAt[0] + sway(dadAt[2]) * s, dadAt[1], dadAt[2]);
  dad.rotation.y = shot === 7 ? -0.2 : shot === 9 ? 0.6 : 0.9;
  dad.dance(t, shot === 2 ? smooth(prog(t, T.dad, T.dad + 0.25)) : shot === 9 ? 1 : 0);
  // At the barrier he hangs his head.
  dad.head.rotation.x = shot === 7 ? 0.38 : 0;
  disco.position.set(dad.position.x, 0, DAD_Z);
  disco.spin(t, eOut(prog(t, T.ball - 0.2, T.ball + 0.35)));

  // The cup on the handrail: it rides the rail, and the tea inside lags behind it.
  const railX = TEA_X + sway(TEA_Z) * s;
  tea.position.set(railX - 0.004, 0.38, TEA_Z);
  if (shot === 3) {
    const tilt = -0.32 * (s / 0.042) * Math.cos(0) ;
    const splashes = [0, 1, 2].map((k) => t - (T.spill + k * 0.5));
    tea.pour(tilt, splashes, t, 0);
  } else tea.pour(0, [], t, 1);

  // Cameras, shot by shot: [position, looked at, field of view].
  let view;
  if (shot === 0) {
    view = mix([1.5, 2.1, SOUTH + 8.6, 0, 4.6, -60, 41], [1.1, 1.8, SOUTH + 7.0, 0, 4.4, -60, 39], smooth(prog(t, CUT[1], CUT[2])));
    frameLight(new THREE.Vector3(0, 0, SOUTH - 6), 16, 0.3);
  } else if (shot === 1) {
    // Over the south bank between the plane trees, which start 6.5 units either side of the bridge.
    view = mix([3.6, 11, SOUTH + 14, -0.6, -1, -6, 34], [3.2, 9.5, SOUTH + 11, -0.4, -0.5, -8, 33], smooth(prog(t, CUT[2], CUT[3])));
    frameLight(new THREE.Vector3(0, 0, 0), 34, 0.5);
  } else if (shot === 2) {
    view = t < T.dad ? mix([2.6, 2.0, SOUTH + 2.5, 0, 0.2, -12, 34], [2.3, 1.8, SOUTH + 1.5, 0, 0.2, -12, 34], prog(t, CUT[3], T.dad))
      : mix([1.85, 0.75, DAD_Z + 1.2, 0.05, 0.42, DAD_Z, 32], [1.7, 0.72, DAD_Z + 1.05, 0.05, 0.44, DAD_Z, 31], prog(t, T.dad, CUT[4]));
    // Nobody between the camera and him.
    if (t >= T.dad) state.clear = [{ x: 0.05, z: DAD_Z, r: 0.42 }, { x: 0.55, z: DAD_Z + 0.35, r: 0.3 }];
    frameLight(new THREE.Vector3(0, 0, t < T.dad ? SOUTH - 10 : DAD_Z), t < T.dad ? 18 : 4, 0.05);
  } else if (shot === 3) {
    // From just outside the rail, over the water: the cup in front, the crowd swaying behind it.
    // Down the handrail at the cup, the crowd swaying along the deck beside and behind it.
    view = mix([TEA_X + 0.14, 0.62, TEA_Z + 1.0, TEA_X - 0.03, 0.3, TEA_Z - 0.6, 30], [TEA_X + 0.12, 0.6, TEA_Z + 0.9, TEA_X - 0.03, 0.3, TEA_Z - 0.6, 30], prog(t, CUT[4], CUT[5]));
    frameLight(new THREE.Vector3(TEA_X, 0.4, TEA_Z), 3, 0.02);
    state.clear = TEA_CLEAR;
  } else if (shot === 4) {
    view = mix([0.15, 1.7, 11.6, 0, 0.1, 1, 34], [0.12, 1.6, 11.0, 0, 0.1, 1, 34], prog(t, CUT[5], CUT[6]));
    frameLight(new THREE.Vector3(0, 0, 6), 7, 0.05);
    state.clear = [{ x: 0, z: view[2], r: 1.2 }, { x: 0, z: view[2] - 1.5, r: 0.8 }];
  } else if (shot === 5) {
    view = [0.02, 1.05, 7.4, 0.02, 0.2, 3.9, 34];
    frameLight(new THREE.Vector3(0, 0, 4), 5, 0.05);
    // The three held people stand alone in front, the crowd beyond them.
    state.clear = [{ x: 0, z: 6.4, r: 2.0 }, { x: 0, z: 3.9, r: 0.95 }];
  } else if (shot === 6) {
    // Along the row at an angle, so all five are seen, the river and the bridge beyond.
    view = mix([BENCH.x + 1.45, BENCH.y + 0.78, BENCH.z - 1.6, BENCH.x - 0.12, BENCH.y + 0.26, BENCH.z, 32], [BENCH.x + 1.35, BENCH.y + 0.74, BENCH.z - 1.5, BENCH.x - 0.12, BENCH.y + 0.26, BENCH.z, 32], prog(t, CUT[7], CUT[8]));
    frameLight(new THREE.Vector3(BENCH.x, BENCH.y, BENCH.z), 2.5, 0.05);
  } else if (shot === 7) {
    view = mix([0.04, 0.72, SOUTH + 3.8, -0.06, 0.05, SOUTH - 1], [0.02, 0.68, SOUTH + 3.5, -0.06, 0.05, SOUTH - 1], prog(t, CUT[8], CUT[9]));
    frameLight(new THREE.Vector3(0, 0, SOUTH), 6, 0.05);
  } else if (shot === 8) {
    view = mix([1.05, -0.95, PIERS[0] + 0.2, 0, -0.28, PIERS[0] - 5, 38], [0.9, -0.9, PIERS[0] - 0.4, 0, -0.28, PIERS[0] - 6, 38], smooth(prog(t, CUT[9], CUT[10])));
    frameLight(new THREE.Vector3(0, -0.3, PIERS[0] - 6), 10, 0.05);
  } else if (shot === 9) {
    view = mix([TEA_X + 0.22, 0.64, TEA_Z + 1.05, TEA_X - 0.2, 0.3, TEA_Z - 0.9, 31], [TEA_X + 0.2, 0.62, TEA_Z + 0.95, TEA_X - 0.2, 0.3, TEA_Z - 0.9, 31], prog(t, CUT[11], CUT[12]));
    frameLight(new THREE.Vector3(0, 0.3, TEA_Z - 1), 4, 0.02);
    // And a clear line to the dad, dancing behind it.
    state.clear = [...TEA_CLEAR, { x: 0.28, z: TEA_Z - 0.9, r: 0.45 }, { x: 0.45, z: TEA_Z - 0.2, r: 0.4 }, { x: 0.6, z: TEA_Z + 0.4, r: 0.35 }];
  } else if (shot === 11) {
    // The hook: the crowd lurching on a swaying deck, low over the south bank, St Paul's beyond.
    view = mix([2.4, 3.2, SOUTH + 6.5, -0.3, 0.2, 2, 34], [2.1, 2.9, SOUTH + 5.6, -0.3, 0.2, 2, 33], prog(t, 0, CUT[1]));
    frameLight(new THREE.Vector3(0, 0, SOUTH - 10), 18, 0.1);
  } else if (shot === 12) {
    // Two thousand in hard hats, marching at the camera along a deck that does not move.
    view = mix([0.1, 1.05, 10.6, 0, 0.25, 3, 34], [0.08, 0.98, 10.0, 0, 0.25, 3, 34], prog(t, CUT[10], CUT[11]));
    frameLight(new THREE.Vector3(0, 0, 7), 7, 0.05);
    state.clear = [{ x: 0, z: view[2], r: 1.2 }, { x: 0, z: view[2] - 1.4, r: 0.8 }];
  } else {
    const p = smooth(prog(t, CUT[12], DURATION));
    view = mix([-0.95, 0.66, SOUTH + 5.2, -1.15, 0.4, SOUTH + 1.6, 36], [-1.0, 0.64, SOUTH + 4.9, -1.15, 0.4, SOUTH + 1.6, 36], p);
    frameLight(new THREE.Vector3(-1.2, 0.5, SOUTH + 1.6), 4, 0.05);
  }
  aim(view, t, shot === 5 ? 0 : 1);
  crowd.update(t, state);

  // Shot 5's arrows: at the feet of the three held people, pointing the way their weight pushes the deck.
  if (shot === 5) {
    PINS.forEach((p, k) => {
      const a = arrows[k], push = Math.cos(phase) * (k % 2 ? 1 : 1);
      a.visible = t > T.arrows;
      a.position.set(p.x + sway(p.z) * s, 0.02, p.z + 0.1);
      a.rotation.y = push > 0 ? 0 : Math.PI;
      a.scale.setScalar(0.6 + 0.9 * Math.abs(push) * (0.4 + 0.6 * prog(t, T.arrows, E(6))));
    });
  }

  /* The overlays. */
  headline.style.opacity = String(shot === 11 ? 1 - smooth(prog(t, CUT[1] - 0.25, CUT[1])) : 0);
  // "2 days" gives a little jump as it is said.
  headFace.querySelector('.days').style.display = 'inline-block';
  headline.style.transform = `scale(${1 + 0.06 * Math.sin(Math.PI * clamp(prog(t, C(0, 2), C(0, 2) + 0.3)))})`;
  const shown = (o, on) => { o.style.opacity = String(on); };
  shown(calendar, shot === 7 && t > T.flip - 0.35 ? clamp((t - T.flip + 0.35) / 0.2) : 0);
  calendar.style.transform = `scale(${0.8 * (0.85 + 0.15 * eBack(prog(t, T.flip - 0.35, T.flip - 0.1)))})`;
  leaf.style.transform = `rotateX(${-180 * smooth(prog(t, T.flip, T.flip + 0.45))}deg)`;
  leaf.style.visibility = t > T.flip + 0.3 ? 'hidden' : 'visible';
  const st = prog(t, T.stamp - 0.12, T.stamp);
  stamp.style.opacity = String(st > 0 ? 1 : 0);
  stamp.style.transform = `rotate(-9deg) scale(${lerp(2.2, 1, st * st)})`;

  if (shot === 12) { chip.innerHTML = `👷 ${Math.round(2000 * smooth(prog(t, T.test[0], T.test[0] + 1.2))).toLocaleString('en-GB')}`; shown(chip, clamp(prog(t, T.test[0] - 0.1, T.test[0] + 0.1))); } else if (shot === 1) { chip.innerHTML = `👥 ${Math.round(90000 * smooth(prog(t, ...T.count))).toLocaleString('en-GB')}`; shown(chip, clamp(prog(t, T.count[0] - 0.1, T.count[0] + 0.1))); } else shown(chip, 0);

  shown(ways, shot === 2 && t < T.dad ? clamp(prog(t, CUT[3], CUT[3] + 0.15)) : 0);
  for (const [card, at] of [[upDown, T.notUp + 0.15], [sideways, T.sideways + 0.1]]) {
    const mark = card.querySelector('.mark'), p = eBack(prog(t, at, at + 0.2));
    mark.style.opacity = p > 0 ? '1' : '0';
    mark.style.transform = `scale(${p})`;
  }
  sideways.style.transform = `translateX(${Math.sin(t * TAU * 1.0) * 14 * prog(t, T.sideways, T.sideways + 0.3)}px)`;

  if (shot === 3) {
    // The cup's travel, measured on the picture: from one end of its swing to the other.
    const amp = 0.042;
    const [x0, y0] = onPage(TEA_X - amp + 0.02, 0.36, TEA_Z), [x1] = onPage(TEA_X + amp - 0.02, 0.36, TEA_Z);
    const g = eBack(prog(t, T.gauge, T.gauge + 0.2));
    Object.assign(gauge.style, { left: `${Math.min(x0, x1)}px`, top: `${y0 - 330}px`, opacity: String(clamp(g * 3)), transform: `scale(${g})`, transformOrigin: '50% 0' });
    Object.assign(gaugeBar.style, { width: `${Math.abs(x1 - x0)}px`, height: '44px' });
  } else shown(gauge, 0);

  if (shot === 5) {
    shown(graph, clamp(prog(t, CUT[6] + 0.1, CUT[6] + 0.3)));
    const g = trace.getContext('2d');
    g.clearRect(0, 0, trace.width, trace.height);
    g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, trace.height / 2); g.lineTo(trace.width, trace.height / 2); g.stroke();
    g.strokeStyle = '#ff6f61'; g.lineWidth = 7; g.lineJoin = 'round';
    g.beginPath();
    const span = CUT[7] - CUT[6], upTo = prog(t, CUT[6], CUT[7]);
    for (let k = 0; k <= upTo * 200; k++) {
      const tt = CUT[6] + (k / 200) * span, v = swayAt(tt, 5) / 0.16;
      const x = (k / 200) * trace.width, y = trace.height / 2 - v * (trace.height / 2 - 10);
      k ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  } else shown(graph, 0);

  const chips = [[billYears, T.years, () => `📅 2000 → ${t > T.years + 0.5 ? 2002 : 2000 + Math.floor(prog(t, T.years, T.years + 0.5) * 2)}`], [billMoney, T.money[0], () => `💷 £${Math.round(5000000 * smooth(prog(t, ...T.money))).toLocaleString('en-GB')}`], [billDampers, T.dampers[0], () => `🔩 ~${Math.round(90 * smooth(prog(t, ...T.dampers)))} dampers`]];
  chips.forEach(([c, at, text]) => { const p = shot === 8 ? eBack(prog(t, at - 0.1, at + 0.1)) : 0; c.style.opacity = String(clamp(p * 3)); c.style.transform = `scale(${p})`; if (p > 0) c.innerHTML = text(); });

  showCaption(t);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // Bright and silly: marimba and plucks, held back under the setup, in full once it starts to sway, quiet again when it is shut.
  music: { mood: 'upbeat', seed: 2000, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[5], kind: 'device' }, { start: CUT[5], end: CUT[8], kind: 'statement' }, { start: CUT[8], end: CUT[10], kind: 'statement' }, { start: CUT[10], end: CUT[12], kind: 'device' }, { start: CUT[12], end: DURATION, kind: 'end' }], drops: [T.swayIn] },
  info: { duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(2)) : +v.toFixed(2)])), dampers: dampers.count, ticks: metronomes.ticks.length, font: document.fonts.check('800 72px Montserrat') },
});
