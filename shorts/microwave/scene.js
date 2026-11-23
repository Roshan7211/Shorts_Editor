/*
 * The microwave was invented because a chocolate bar melted. One place, a kitchen counter with the microwave in the
 * middle, that rewinds to the 1940s lab at the same spot and comes back. One shot a line:
 *
 *   0  inside: chocolate turning and melting; out to the microwave on the counter     7  the price; nobody had one at home
 *   1  ⏪ the counter becomes the lab; Percy Spencer at the radar                       8  ⏩ today, door open: waves, water molecules flipping, heat
 *   2  close on the horn: the part came from Birmingham                               9  waves bounce off the walls: hot and cold spots, the plate spins
 *   3  the radar on; the chocolate in his pocket runs                                 10 the door: a metal mesh, light through, the wave too big
 *   4  his trousers; he fetches popcorn                                               11 the dad takes the plate out, puts in a bar, 0:20
 *   5  pop, pop, pop; the egg in the kettle; it bursts over his colleague             12 spots 6 cm apart; x2 x the label = the speed of light
 *   6  the first microwave pops up beside him: as tall, 340 kg, a water pipe          13 the follow button, the question
 *
 * Facts in script.js; the place in world.js; the people in people.js (shared with bubble-wrap).
 */
import * as THREE from 'three';
import { H, W, createStage, finish } from './stage.js';
import { clamp, eBack, eOut, prog, rng, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { TOP, buildEggKettle, buildMicrowave, buildMolecules, buildPopcorn, buildRadarange, buildRoom, buildWave } from './world.js';
import { person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.1, 3: 0.15, 5: 0.35, 6: 0.15, 7: 0.1, 10: 0.1 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.3;
const FOLLOW_AT = END + 0.1;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.08 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  pull: C(0, 1), pocket: C(0, 4),
  percy: C(1, 1), radar: C(1, 3),
  brum: C(2, 3),
  stood: C(3, 1), goo: C(3, 4),
  trousers: C(4, 1), popcorn: C(4, 3),
  popped: C(5, 0), egg: C(5, 2), boom: C(5, 4), face: C(5, 5),
  box: C(6, 0), tall: C(6, 3), kilos: C(6, 4), pipe: C(6, 6),
  cost: C(7, 1), home: C(7, 3),
  yours: C(8, 1), waves: C(8, 3), flip: C(8, 4), billions: C(8, 6), heat: C(8, 9),
  walls: C(9, 1), hot: C(9, 3), cold: C(9, 5), spins: C(9, 7),
  dots: C(10, 0), mesh: C(10, 2), light: C(10, 3), big: C(10, 6),
  plateOut: C(11, 1), warm: C(11, 2), twenty: C(11, 4),
  spots: C(12, 0), six: C(12, 1), double: C(12, 3), back: C(12, 5), light2: C(12, 8),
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
  // Bloom only on what gives off light; a low threshold haloed every white surface (bubble-wrap, 23 Oct).
  bloom: [0.08, 0.3, 2.4],
  // No GTAO: at this small scale it drew dark hatching on the oven walls.
  softShadows: true,
  shadowMap: 4096,
});
scene.add(light.target);
const SUN = light.position.clone();
camera.far = 60;

const room = buildRoom();
const mw = buildMicrowave();
const range = buildRadarange();
const popcorn = buildPopcorn(46);
const kettle = buildEggKettle();
const mols = buildMolecules(9);
scene.add(room, mw, range, popcorn, kettle, mols);
{ const ceiling = new THREE.PointLight('#fff1d6', 2.2, 6, 1.4); ceiling.position.set(0, 2.4, 1.2); scene.add(ceiling); }

// The radar's own waves, from the horn towards Percy.
const radarWaves = [0, 1, 2].map((k) => { const w = buildWave(0.55, 0.035, 4, '#7ee0ff'); scene.add(w); w.position.set(0.12, TOP + 0.3 - k * 0.05, -0.12 + k * 0.03); w.rotation.y = -0.85; return w; });
// The oven's waves, inside the cavity, bouncing wall to wall.
const CAV = mw.cavity;
const ovenWaves = [0, 1, 2, 3].map((k) => { const w = buildWave(CAV.CW - 0.02, 0.016, 3 + k % 2, k % 2 ? '#ffd166' : '#7ee0ff'); mw.add(w); w.position.set(CAV.CX - CAV.CW / 2 + 0.01, 0.08 + k * 0.05, -0.1 + k * 0.06); return w; });
// The wave at the door: one long wave, too big for the holes.
const bigWave = buildWave(0.36, 0.06, 1.2, '#7ee0ff');
mw.add(bigWave);
// Light through the holes: thin rays.
const rays = new THREE.Group();
for (let k = 0; k < 7; k++) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.0015, 0.0015, 0.3, 6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.85 })); r.position.set(-0.06 + (k % 4) * 0.035, 0.12 + Math.floor(k / 4) * 0.05, 0.2); rays.add(r); }
mw.add(rays);
// The chocolate bar for the experiment, flat on the oven floor, in a line along x; its three melted spots.
const bar = new THREE.Group();
const barM = new THREE.MeshStandardMaterial({ color: '#5b3220', roughness: 0.4 });
for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.01, 0.03), barM); s.position.set(-0.11 + i * 0.0275, 0.04, 0); s.castShadow = true; bar.add(s); }
const melts = [-0.06, 0, 0.06].map((x) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.018, 20, 12).scale(1, 0.35, 1), new THREE.MeshPhysicalMaterial({ color: '#3a1d10', roughness: 0.08, clearcoat: 1 })); m.position.set(x, 0.046, 0); bar.add(m); return m; });
bar.position.set(CAV.CX, 0, 0.02);
mw.add(bar);
// A ruler laid in front of the bar.
const ruler = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.004, 0.025), new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.5, map: (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ffd166'; g.fillRect(0, 0, 512, 64); g.fillStyle = '#1d2340'; for (let i = 0; i <= 20; i++) g.fillRect(i * 25.6 - 1, 0, 2, i % 5 ? 18 : 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })() }));
ruler.position.set(CAV.CX, 0.042, 0.06);
mw.add(ruler);

// The people.
const percy = person({ shirt: '#f1faee', tie: '#3d5a80', hair: 'band', hairColour: '#c9c2b8', coat: '#fdfdfd' });
const mate = person({ shirt: '#e9c46a', tie: '#264653', hair: 'full', hairColour: '#3b2a1e', glasses: false });
const dad = person({ shirt: '#9cc9f5', tie: '#d62828' });
scene.add(percy, mate, dad);
// The chocolate in Percy's top pocket, and what it becomes.
const pocketBar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.012), new THREE.MeshStandardMaterial({ color: '#7b2cbf', roughness: 0.5 }));
pocketBar.position.set(-0.055, 0.2, 0.105); percy.body.add(pocketBar);
const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.035, 6, 10), new THREE.MeshStandardMaterial({ color: '#4a2716', roughness: 0.15 }));
drip.position.set(-0.055, 0.15, 0.11); percy.body.add(drip);
// Egg on the colleague's face.
const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12).scale(1, 0.85, 0.3), new THREE.MeshStandardMaterial({ color: '#ffd166', roughness: 0.25 }));
yolk.position.set(0.01, 0.0, 0.072); mate.head.add(yolk);
// The plate in the dad's hands for the experiment is the microwave's own plate, moved.
const PLATE_HOME = mw.plate.position.clone();

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', PINK = '#ff8fb8', CYAN = '#7ee0ff', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [ORANGE, YELLOW, CYAN, ORANGE, PINK, YELLOW, CYAN, YELLOW, CYAN, ORANGE, CYAN, YELLOW, YELLOW], top: 1210, skip: [QUESTION.line] });
// The counter at the top: here, a thermometer for whatever is heating up, then the numbers that matter.
const counter = el({ left: '50%', top: '250px', transform: 'translateX(-50%)', padding: '12px 30px 14px', borderRadius: '40px', background: 'rgba(8,11,34,.82)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '50px', whiteSpace: 'nowrap', boxShadow: '0 10px 28px rgba(0,0,0,.35)', fontVariantNumeric: 'tabular-nums', opacity: '0' });
const chip = el({ left: '50%', top: '352px', transform: 'translateX(-50%)', padding: '10px 26px 12px', borderRadius: '30px', background: '#fffdf6', color: '#14100c', border: '4px solid #14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', whiteSpace: 'nowrap', opacity: '0' });
const setChip = (html, from, t) => { chip.innerHTML = html; const p = eBack(clamp(prog(t, from - 0.08, from + 0.12))); chip.style.opacity = String(clamp(p * 3)); chip.style.transform = `translateX(-50%) scale(${p})`; };
const setCounter = (html) => { counter.innerHTML = html; counter.style.opacity = '1'; };
// The sum at the end, built up line by line.
const sum = el({ left: '50%', top: '410px', width: '760px', marginLeft: '-380px', padding: '26px 30px 28px', background: '#fffdf6', borderRadius: '28px', border: '6px solid #14100c', boxShadow: '0 22px 44px rgba(0,0,0,.4)', fontFamily: FONT, textAlign: 'center', opacity: '0', fontWeight: '800', color: '#1d2340' });
const sumLines = ['↔️ 6 cm × 2 = <span style="color:#e76f51">12 cm</span>', '× 2,450,000,000 a second', '= <span style="color:#2a9d8f">294,000 km/s</span>', '⚡ the speed of light!'].map((h, k) => el({ position: 'relative', fontSize: k === 3 ? '54px' : '46px', lineHeight: '1.25', opacity: '0' }, sum, h));
// A rewind / fast-forward band.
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
const swoop = (t, at, from, to, len = 0.5) => mix(from, to, smooth(prog(t, at, at + len)));

// The views used again and again (x, y, z, look x, y, z, fov).
const CX = CAV.CX, MW_Z = -0.27;
const VIEW = {
  inside: [CX + 0.02, TOP + 0.24, MW_Z + 0.44, CX, TOP + 0.06, MW_Z, 44],
  counter: [0.05, TOP + 0.38, 1.55, 0.0, TOP + 0.18, MW_Z, 40],
  lab: [0.2, 1.42, 3.3, 0.18, 1.08, 0, 42],
  horn: [0.35, TOP + 0.42, 0.75, 0.02, TOP + 0.3, MW_Z + 0.05, 40],
  range: [0.55, 1.3, 3.7, 0.62, 1.12, 0, 42],
  open: [CX + 0.03, TOP + 0.24, 0.62, CX, TOP + 0.13, MW_Z, 40],
  door: [-0.07, TOP + 0.17, MW_Z + 0.42, -0.07, TOP + 0.165, MW_Z + 0.2, 34],
  dad: [0.25, 1.3, 2.4, 0.2, 1.1, 0, 42],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const r = rng(45);
  // The hook: no hum bed (a continuous hum under the voice read as a buzz): a click from the very first frame, a soft
  // sizzle as the chocolate goes, the door shutting, a ding as we come out.
  say(0, 'click', 0.22); say(0.5, 'rustle', 0.08, { dur: 1.2 }); say(T.pull + 0.55, 'clack', 0.16, { pitch: 0.9 }); say(E(0) + 0.02, 'chime', 0.18, { pitch: 2093 });
  // The rewinds: a whoosh down, and up.
  say(CUT[1] - 0.15, 'whoosh', 0.22, { dur: 0.5, pitch: 0.7 }); say(CUT[8] - 0.15, 'whoosh', 0.22, { dur: 0.5, pitch: 1.3 });
  // The radar humming, the pocket goo.
  // The radar switching on: one click and a short rise, not a buzz under the voice (that was a fly sound).
  say(T.radar, 'click', 0.18, { pitch: 0.8 }); say(T.radar + 0.05, 'whoosh', 0.1, { dur: 0.5 }); say(T.goo - 0.1, 'drip', 0.22, { pitch: 0.6 }); say(T.goo + 0.15, 'drip', 0.18, { pitch: 0.5 });
  say(T.trousers + 0.2, 'boing', 0.18, { pitch: 1.3 });
  // Popcorn: a burst of pops in the pause after "It popped".
  for (let k = 0; k < 16; k++) say(T.popped - 0.1 + r() * 0.9, 'pop', 0.1 + r() * 0.12, { pitch: 1.2 + r() * 0.8, pan: (r() - 0.5) * 0.6 });
  // The egg: a pop and a splat, then a trombone for the colleague.
  say(T.boom, 'pop', 0.34, { pitch: 0.5 }); say(T.boom + 0.06, 'splash', 0.28); say(E(5) + 0.05, 'trombone', 0.18);
  // The box: a clunk as it lands, a gurgle in the pipe, the price.
  say(T.box + 0.15, 'thud', 0.32, { pitch: 0.7 }); say(T.tall, 'boing', 0.16, { pitch: 0.8 }); say(T.pipe, 'gurgle', 0.2, { dur: 1 }); say(T.cost + 0.1, 'kaching', 0.24);
  // How it works: the hum again; the flips, a fast tick; heat, a sizzle; the spinning plate.
  say(T.waves - 0.1, 'whoosh', 0.1, { dur: 0.4 }); for (let k = 0; k < 14; k++) say(T.billions + k * 0.06, 'tick', 0.08); say(T.heat, 'rustle', 0.14, { dur: 0.8 });
  // The door: a chime as the light gets through, a bonk as the wave doesn't.
  say(T.light + 0.1, 'chime', 0.12, { pitch: 1568 }); say(T.big + 0.1, 'boing', 0.2, { pitch: 0.7 });
  // The experiment: the plate out, the door, the countdown ticks, the ding.
  say(T.plateOut + 0.1, 'clack', 0.18, { pitch: 1.4 }); say(T.twenty + 0.05, 'clack', 0.2, { pitch: 0.8 }); for (let k = 0; k < 8; k++) say(T.twenty + 0.4 + k * 0.17, 'tick', 0.12); say(E(11) + 0.05, 'chime', 0.2, { pitch: 2093 });
  // The sum: a chime for each line, a ta-da for light.
  [T.six, T.double, T.back].forEach((t, k) => say(t + 0.05, 'chime', 0.1, { pitch: [1046.5, 1318.5, 1568][k] }));
  say(T.light2 + 0.1, 'kaching', 0.22);
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(END + 0.05 + k * 0.06, 'chime', 0.12, { pitch }));
  follow.sounds(FOLLOW_AT).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

function place(p, x, y, z, ry = 0) { p.visible = true; p.position.set(x, y, z); p.rotation.set(0, ry, 0); p.rest(); }
const temp = (t, a, b, from = 21, to = 34) => Math.round(lerp(from, to, smooth(prog(t, a, b))));

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  [percy, mate, dad].forEach((p) => { p.visible = false; });
  range.visible = false; popcorn.visible = false; kettle.visible = false; mols.visible = false;
  radarWaves.forEach((w) => w.show(0)); ovenWaves.forEach((w) => w.show(0)); bigWave.show(0); rays.visible = false;
  bar.visible = false; ruler.visible = false; melts.forEach((m) => { m.visible = false; });
  mw.visible = true; mw.door.visible = true; mw.open(0); mw.run(false, t); mw.melt(0); mw.choc.visible = true; mw.heatM.opacity = 0;
  mw.plate.position.copy(PLATE_HOME); mw.plate.rotation.set(0, 0, 0);
  mw.display('12:00');
  room.radarOn(false, t);
  drip.visible = false; yolk.visible = false; pocketBar.visible = true;
  counter.style.opacity = '0'; chip.style.opacity = '0'; sum.style.opacity = '0';
  const lab = shot >= 1 && shot <= 7;
  room.era(lab ? 1 : 0);
  mw.visible = !lab;
  let view;

  if (shot === 0) {
    // Inside the oven: the bar turning on the plate and slumping; then out, the door shutting, the oven humming.
    mw.run(true, t);
    mw.melt(smooth(prog(t, 0.2, T.pull + 1.2)));
    mw.door.visible = t > T.pull;
    mw.open(1 - smooth(prog(t, T.pull, T.pull + 0.7)));
    const secs = Math.max(0, 20 - Math.floor(t * 3));
    mw.display(`0:${String(secs).padStart(2, '0')}`);
    view = t < T.pull ? push(t, 0, T.pull, VIEW.inside, [CX + 0.02, TOP + 0.23, MW_Z + 0.41, CX, TOP + 0.06, MW_Z, 44]) : swoop(t, T.pull, [CX + 0.02, TOP + 0.23, MW_Z + 0.41, CX, TOP + 0.06, MW_Z, 44], VIEW.counter, 0.7);
    setCounter(`🌡️ ${temp(t, 0.2, T.pull + 0.6)}°C`);
    frameLight(V(0, TOP, -0.2), 1.2);
  } else if (lab) {
    // The lab, at the same counter.
    place(percy, 0.5, 0, 0.36, -0.2);
    room.radarOn(shot >= 3 || t > T.radar, t);
    if (shot === 1) {
      percy.wave(t, smooth(prog(t, T.percy, T.percy + 0.25)) * (1 - smooth(prog(t, C(1, 3), C(1, 3) + 0.3))));
      view = push(t, CUT[1], CUT[2], VIEW.lab, [0.2, 1.4, 3.1, 0.18, 1.08, 0, 42]);
      frameLight(V(0.1, 1, 0), 2);
    } else if (shot === 2) {
      percy.visible = false;
      radarWaves.forEach((w, k) => w.show(prog(t, CUT[2] + 0.2 + k * 0.15, CUT[2] + 1.2 + k * 0.15)));
      view = push(t, CUT[2], CUT[3], VIEW.horn, [0.33, TOP + 0.41, 0.68, 0.02, TOP + 0.3, MW_Z + 0.05, 40]);
      frameLight(V(0, TOP, -0.2), 1.2);
    } else if (shot <= 5) {
      radarWaves.forEach((w) => w.show(1));
      if (shot === 3) {
        // The pocket goes: a drip grows down his coat; he looks down.
        const g = smooth(prog(t, T.goo - 0.6, T.goo + 0.2));
        drip.visible = g > 0; drip.scale.set(1, 0.3 + 1.4 * g, 1); drip.position.y = 0.15 - 0.05 * g;
        pocketBar.scale.y = 1 - 0.5 * g;
        if (t > T.goo) { percy.head.rotation.x = 0.45 * smooth(prog(t, T.goo, T.goo + 0.25)); percy.shock(smooth(prog(t, T.goo + 0.1, T.goo + 0.3))); }
        setCounter(`🌡️ ${temp(t, T.stood, T.goo + 0.2)}°C`);
        view = push(t, CUT[3], CUT[4], [0.3, 1.45, 2.7, 0.25, 1.18, 0.1, 40], [0.3, 1.43, 2.55, 0.25, 1.18, 0.1, 40]);
      } else {
        // Popcorn in front of the horn; then the egg in a kettle, and his colleague leaning in.
        drip.visible = true; drip.scale.set(1, 1.7, 1); drip.position.y = 0.1; pocketBar.scale.y = 0.5;
        popcorn.visible = true; popcorn.position.set(0.12, TOP, -0.04);
        if (shot === 4) {
          if (t < T.popcorn) { percy.head.rotation.x = 0.5; percy.glum(0.5); }
          else { percy.hold(1, 0.7); }
          popcorn.pop(t, 99, 100);
          view = push(t, CUT[4], CUT[5], [0.3, 1.4, 2.8, 0.28, 1.12, 0.1, 40], [0.3, 1.38, 2.65, 0.28, 1.12, 0.1, 40]);
        } else {
          popcorn.pop(t, T.popped - 0.2, T.popped + 0.8);
          popcorn.visible = t < T.egg + 0.2;
          kettle.visible = t >= T.egg - 0.2; kettle.position.set(0.12, TOP, -0.04);
          kettle.blow(clamp(prog(t, T.boom, T.boom + 0.35)));
          place(mate, 0.95, 0, 0.12, -0.8);
          mate.body.rotation.x = 0.25 * smooth(prog(t, T.egg, T.egg + 0.4));
          if (t > T.boom + 0.12) { yolk.visible = true; yolk.scale.setScalar(eBack(clamp(prog(t, T.boom + 0.12, T.boom + 0.3)))); mate.body.rotation.x = 0; mate.shock(1); }
          setCounter(t < T.egg ? '🍿 Popped!' : `🌡️ ${temp(t, T.egg, T.boom, 21, 100)}°C`);
          view = push(t, CUT[5], CUT[6], [0.6, 1.42, 3.1, 0.6, 1.12, 0.0, 40], [0.6, 1.4, 2.95, 0.6, 1.12, 0.0, 40]);
        }
      }
      frameLight(V(0.3, 1, 0), 1.6);
    } else {
      // The first microwave, popped up beside him, as tall as he is; the pipe; the price.
      drip.visible = true; drip.scale.set(1, 1.7, 1); drip.position.y = 0.1; pocketBar.scale.y = 0.5;
      range.visible = true;
      const up = eBack(clamp(prog(t, T.box + 0.05, T.box + 0.4)));
      range.scale.set(1, Math.max(0.001, up), 1);
      range.position.set(1.25, 0, 0.1);
      range.rotation.y = -0.35;
      if (shot === 7) { percy.glum(smooth(prog(t, T.home, T.home + 0.3))); }
      else percy.rotation.y = 0.5;
      if (shot === 6) {
        if (t > T.kilos) setCounter('⚖️ 340 kg');
        if (t > T.tall - 0.1) setChip(t < T.kilos ? '📏 As tall as a man' : t < T.pipe ? '📦 The first microwave' : '💧 Water-cooled', t < T.kilos ? T.tall - 0.1 : t < T.pipe ? T.kilos : T.pipe, t);
      } else {
        setCounter('💲 Thousands of dollars');
        if (t > T.home - 0.1) setChip('🏠 At home: nobody', T.home - 0.1, t);
      }
      view = push(t, CUT[6], CUT[8], VIEW.range, [0.6, 1.28, 3.4, 0.66, 1.12, 0, 42]);
      frameLight(V(0.7, 1, 0), 2);
    }
    if (shot === 1) setChip('⏪ Just after the war', CUT[1] + 0.1, t);
    else if (shot === 2) setChip('📍 Birmingham, UK 🇬🇧', T.brum - 0.1, t);
  } else if (shot <= 10) {
    // Today again: the oven, door open so we can see in.
    mw.choc.visible = shot === 8 && t < T.flip;
    if (shot === 8) {
      mw.open(smooth(prog(t, CUT[8] + 0.1, T.yours + 0.4)));
      mw.run(true, t);
      ovenWaves.forEach((w, k) => w.show(prog(t, T.waves - 0.1 + k * 0.12, T.waves + 0.6 + k * 0.12)));
      // The water in your food, magnified: molecules turning with the field, then hot.
      const magnify = t >= T.flip - 0.1;
      if (magnify) {
        mols.visible = true; mols.position.set(CX, TOP + 0.15, MW_Z + 0.33);
        mols.scale.setScalar(0.55 * eBack(clamp(prog(t, T.flip - 0.1, T.flip + 0.15))));
        mols.update(t, smooth(prog(t, T.flip + 0.2, T.billions)), smooth(prog(t, T.heat - 0.3, T.heat + 0.3)));
        setCounter(t < T.billions ? '💧 Water' : t < T.heat ? '🔄 2,450,000,000 flips a second' : `🌡️ ${temp(t, T.heat - 0.2, T.heat + 0.6, 21, 75)}°C`);
      }
      view = t < T.flip - 0.1 ? push(t, CUT[8], T.flip, VIEW.counter, VIEW.open) : swoop(t, T.flip - 0.1, VIEW.open, [CX, TOP + 0.16, MW_Z + 0.72, CX, TOP + 0.15, MW_Z + 0.3, 40], 0.4);
    } else if (shot === 9) {
      // Bouncing waves; hot and cold spots on the plate; the plate turning blends them.
      mw.open(1); mw.run(true, t, t > T.spins - 0.2);
      mw.choc.visible = false;
      ovenWaves.forEach((w, k) => { w.show(1); w.rotation.y = Math.sin(t * 2 + k) * 0.35; });
      mw.heatM.opacity = 1.0 * smooth(prog(t, T.hot - 0.3, T.hot + 0.1)) * (t > T.spins ? 1 - 0.5 * smooth(prog(t, T.spins, E(9))) : 1);
      setCounter(t < T.cold ? '🔴 Hot spots' : '🔴 Hot  🔵 Cold');
      view = push(t, CUT[9], CUT[10], [CX + 0.02, TOP + 0.3, MW_Z + 0.47, CX, TOP + 0.045, MW_Z, 40], [CX + 0.02, TOP + 0.29, MW_Z + 0.43, CX, TOP + 0.045, MW_Z, 40]);
    } else {
      // The door, up close: the mesh; light comes out through the holes, the long wave bounces off.
      mw.run(true, t);
      mw.choc.visible = false;
      rays.visible = t > T.light - 0.1;
      rays.children.forEach((r, k) => { r.position.z = 0.06 + ((t * 0.5 + k * 0.13) % 0.3); });
      bigWave.position.set(-0.26, 0.11, 0.12 + 0.05 * Math.abs(Math.sin((t - T.big) * 3)));
      bigWave.show(clamp(prog(t, T.big - 0.4, T.big + 0.2)));
      setCounter(t < T.big ? '🕳️ Holes: about 2 mm' : '〰️ Waves: about 12 cm');
      view = push(t, CUT[10], CUT[11], VIEW.door, [-0.07, TOP + 0.17, MW_Z + 0.38, -0.07, TOP + 0.165, MW_Z + 0.2, 34]);
    }
    frameLight(V(0, TOP, -0.2), 1);
  } else {
    // The experiment: the dad takes the plate out, puts in a bar, twenty seconds; then the spots and the sum.
    place(dad, 0.55, 0, 0.32, -0.35);
    if (shot === 11) {
      mw.choc.visible = false;
      const out = smooth(prog(t, T.plateOut - 0.1, T.plateOut + 0.5));
      mw.open(1 - smooth(prog(t, T.twenty - 0.3, T.twenty)));
      mw.plate.position.lerpVectors(PLATE_HOME, V(0.55, 0.15, 0.85), out);
      dad.hold(out, 0.8);
      bar.visible = t > T.warm; bar.position.y = 0.06 * (1 - smooth(prog(t, T.warm, T.warm + 0.3)));
      if (t > T.twenty) { mw.run(true, t, false); mw.display(`0:${String(Math.max(0, 20 - Math.floor((t - T.twenty) * 12))).padStart(2, '0')}`); }
      view = push(t, CUT[11], CUT[12], VIEW.dad, [0.22, 1.28, 2.2, 0.18, 1.1, 0, 42]);
    } else {
      mw.choc.visible = false;
      mw.plate.visible = false;
      mw.open(smooth(prog(t, CUT[12], CUT[12] + 0.4)));
      bar.visible = true;
      melts.forEach((m, k) => { const p = smooth(prog(t, T.spots + k * 0.15, T.spots + 0.4 + k * 0.15)); m.visible = p > 0; m.scale.setScalar(Math.max(0.001, p)); });
      ruler.visible = t > T.six - 0.2;
      const s = clamp(prog(t, T.six - 0.1, T.six + 0.1));
      sum.style.opacity = String(s > 0 ? 1 : 0);
      sum.style.transform = `scale(${s > 0 ? 0.8 + 0.2 * eBack(s) : 0.8})`;
      [T.six, T.double + 0.4, T.back + 0.6, T.light2].forEach((at, k) => { sumLines[k].style.opacity = String(clamp(prog(t, at - 0.05, at + 0.15))); });
      if (t > T.light2) dad.cheer(t, smooth(prog(t, T.light2, T.light2 + 0.2)));
      view = t < T.light2 - 0.2 ? push(t, CUT[12], T.light2 - 0.2, [CX + 0.02, TOP + 0.2, MW_Z + 0.44, CX, TOP + 0.075, MW_Z + 0.02, 40], [CX + 0.02, TOP + 0.19, MW_Z + 0.4, CX, TOP + 0.075, MW_Z + 0.02, 40])
        : swoop(t, T.light2 - 0.2, [CX + 0.02, TOP + 0.19, MW_Z + 0.4, CX, TOP + 0.075, MW_Z + 0.02, 40], VIEW.dad, 0.6);
      setCounter('⚡ Speed of light');
    }
    if (shot === 11 && t > T.twenty) setChip('⏱️ 20 seconds, no plate', T.twenty, t);
    frameLight(V(0.3, 1, 0), 1.6);
  }
  mw.plate.visible = mw.plate.visible !== false && !(shot === 12);
  if (shot !== 12) mw.plate.visible = true;
  aim(view);
  if (t > END) { dad.visible = true; dad.rest(); dad.cheer(t, 1); }

  // The rewind and fast-forward flashes.
  const flash = Math.max(1 - Math.abs(t - CUT[1]) / 0.18, 1 - Math.abs(t - CUT[8]) / 0.18, 0);
  band.style.opacity = String(flash);
  band.style.transform = `translateX(${(t < CUT[4] ? -1 : 1) * (1 - flash) * 300}px)`;

  showCaption(t);
  const ending = t > END;
  if (ending) { sum.style.opacity = '0'; }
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
  music: { mood: 'upbeat', seed: 1945, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[8], kind: 'hero' }, { start: CUT[8], end: CUT[11], kind: 'device' }, { start: CUT[11], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[1], CUT[8]] },
  info: { cover: +(T.pull + 0.8).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
