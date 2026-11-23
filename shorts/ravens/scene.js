/*
 * The Tower of London sacked a raven: told the Wobbly Bridge's way in a toy London, made for the voice-first sound
 * of the million-view explainers (28 Oct 2026): a clear, full voice over a near-silent bed, few and quiet sounds,
 * silent beats where a joke lands, and a camera that never stops moving (every move linear, so none eases to a
 * standstill). One shot a line:
 *
 *   0  hook: a raven tearing a TV aerial off a Tudor roof, the White Tower and Tower Bridge behind it
 *   1  the legend: round the White Tower; it shakes, the crowns on its vanes topple
 *   2  six ravens hop into a row on Tower Green          8  posted: the crate lands at a zoo in Wales; the hills
 *   3  ...and a seventh lands at the end: the spare       9  Grog walks out of the gate
 *   4  the Ravenmaster, the trimmed wing, one flies off  10  ...and sits on a pub's sign
 *   5  enlisted: a salute; "sacked": the raven puffs up  11  Munin over the Thames, past the bridge, to Greenwich; the gym bag
 *   6  George along the rooftops, aerial after aerial    12  carried back in through the gate; up over the walls (the loop)
 *   7  the notice on the desk, the stamp                 13  the Tower and the bridge at golden hour; the question
 *
 * Facts are in script.js; the places are world.js; the people are the Wobbly Bridge's toys.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eOut, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { BRIDGE_X, DESK, GATE, GREEN, GREENWICH, HOOK_ROOF, HOUSES_Z, HOUSE_XS, PUB, RIDGE, RIVER, WALES, WHITE_TOWER, WT, buildCrate, buildDesk, buildGreenwich, buildRaven, buildTower, buildWales } from './world.js';
import { buildDad } from './crowd.js';
import { buildWalkers } from './street.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Short gaps: the rivals talk on; the silences are the script's own beats, and they stay silent.
const clock = timeline(VOICE, { lead: 0.12, gap: 0.2, pauses: { 0: 0.15, 5: 0.35, 7: 0.45, 11: 0.15 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.5) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.1 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  tear: C(0, 2) + 0.2, fall: C(1, 2), kingdom: C(1, 3), spare: C(3, 2), trim: C(4, 2), flyoff: C(4, 4) - 0.1,
  salute: C(5, 0), sacked: C(5, 2), notice: CUT[7], stamp: E(7) + 0.05, crate: CUT[8], wales: C(8, 1) - 0.1,
  pub: CUT[10], greenwich: C(11, 1) - 0.1, catch: C(11, 3) - 0.15, back: CUT[12], rise: C(12, 1) - 0.1,
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#eef3fa',
  backdrop: ['#4f8fdf', '#8dbcef', '#e2ecf3'],
  envIntensity: 0.55,
  hemi: ['#e4eeff', '#8f8f7a', 0.55],
  key: { color: '#fff0da', intensity: 2.4, position: [-22, 40, 30] },
  shadow: 30,
  lens: { focus: 10, aperture: 0.00012, maxblur: 0.003 },
  bloom: [0.1, 0.4, 1.0],
});
scene.fog = new THREE.Fog('#d4e2ee', 130, 520);
scene.add(light.target);
const SUN = light.position.clone(), SUN_COLOUR = light.color.clone(), GOLDEN = new THREE.Color('#ffc58a');
camera.far = 1500;

const tower = buildTower();
const greenwich = buildGreenwich();
const wales = buildWales();
const desk = buildDesk();
scene.add(tower, greenwich, wales, desk);
const crate = buildCrate();
scene.add(crate);

// The ravens: seven for the green, and the three whose stories these are.
const flock = Array.from({ length: 7 }, () => buildRaven(1.15));
const george = buildRaven(1.25), grog = buildRaven(1.25), munin = buildRaven(1.25);
scene.add(...flock, george, grog, munin);

/** The Ravenmaster: a Yeoman Warder in dark blue with red trim and a black Tudor bonnet. Nobody real. */
const keeper = buildDad();
keeper.dress('#1c2240', '#c8102e');
{
  const black = new THREE.MeshStandardMaterial({ color: '#141418', roughness: 0.6 });
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 24), black); brim.position.y = 0.06;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.07, 20), black); crown.position.y = 0.1;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 6, 20).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c8102e' })); band.position.y = 0.075;
  keeper.head.add(brim, crown, band);
  const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.1, 14), new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.7, roughness: 0.35 }));
  bucket.position.set(0, -0.14, 0.03); keeper.arms[0].elbow.add(bucket);
}
/** The birdwatcher: green jacket, binoculars on her chest, and the gym bag. */
const watcher = buildDad();
watcher.dress('#4a6a3a', '#d9a83c');
const bag = new THREE.Group();
{
  const navy = new THREE.MeshStandardMaterial({ color: '#1d3557', roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.16, 6, 12).rotateZ(Math.PI / 2), navy); body.castShadow = true; bag.add(body);
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: '#111' })); strap.position.y = 0.06; bag.add(strap);
  bag.position.set(0, -0.2, 0.03); watcher.arms[1].elbow.add(bag);
  const glass = new THREE.MeshStandardMaterial({ color: '#202020', roughness: 0.3 });
  for (const sx of [-0.025, 0.025]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.06, 10).rotateX(Math.PI / 2), glass); b.position.set(sx, 0.2, 0.11); watcher.body.add(b); }
}
scene.add(keeper, watcher);

// People: tourists in the Tower, on the street by the pub, on the promenade at Greenwich.
const tourists = buildWalkers(50, [7.5, 8.5, 9.5, 12], 1078);
const street = buildWalkers(50, [-47.2, -48.4], 1840);
const promenade = buildWalkers(40, [-3, -4.5, -6], 1694);
scene.add(tourists.group, street.group, promenade.group);

// Scissors, for the trim.
const scissors = new THREE.Group();
{
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 0.85, roughness: 0.25 }), red = new THREE.MeshStandardMaterial({ color: '#c8102e' });
  for (const s of [-1, 1]) { const blade = new THREE.Group(); blade.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.012, 0.02).translate(0.08, 0, 0), steel))); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 14), red); ring.position.set(-0.04, 0, 0); blade.add(ring); blade.userData.s = s; scissors.add(blade); }
  scene.add(scissors);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', RED = '#ff6f61', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [RED, YELLOW, YELLOW, YELLOW, YELLOW, RED, YELLOW, RED, YELLOW, YELLOW, YELLOW, YELLOW, YELLOW, ORANGE], top: 1210, skip: [QUESTION.line] });

const headline = el({ left: '100px', right: '100px', top: '270px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '96px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:72px">The Tower of London</span><br><span style="color:${RED}">sacked</span> a <span style="color:${YELLOW}">raven</span> 📺`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);

const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], t = 0) {
  // A little handheld drift on top of every move, so even the slowest shot breathes.
  camera.position.set(px + Math.sin(t * 0.9) * 0.03, py + Math.sin(t * 1.1 + 1) * 0.02, pz + Math.cos(t * 0.7) * 0.03);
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
/** Linear from one view to another over [a, b]: the camera keeps moving at one speed and never settles. */
const track = (t, a, b, from, to) => mix(from, to, clamp(prog(t, a, b)));
/** Round a point: radius r, height h, from angle a0 to a1 over [a, b]; looking at the point raised by `lift`. */
const orbit = (t, a, b, c, r, h, a0, a1, lift = 0, fov = 40) => { const ang = lerp(a0, a1, clamp(prog(t, a, b))); return [c.x + Math.cos(ang) * r, c.y + h, c.z + Math.sin(ang) * r, c.x, c.y + lift, c.z, fov]; };

/* --------------------------------------------------------------- the sound --- */

// The voice on top, and under it the place it is in, never silent: air, birds and far-off visitors at the Tower,
// pub chatter, the river, the Welsh hills; and a sound for every bit of action, the bigger ones in the beats.
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const span = (a, b, kind, gain, more = {}) => { if (b > a) say(a, kind, gain, { dur: b - a, ...more }); };
  const flaps = (a, n, gap = 0.16, gain = 0.09) => { for (let k = 0; k < n; k++) say(a + k * gap, 'flap', gain); };
  const steps = (a, b, gap = 0.45, gain = 0.05) => { for (let at = a; at < b; at += gap) say(at, 'thud', gain, { pitch: 1.7 }); };
  // The places.
  for (const [a, b] of [[0, CUT[7]], [CUT[9], CUT[11]], [CUT[12], DURATION]]) { span(a, b, 'wind', 0.05); span(a, b, 'birds', 0.035, { density: 1.6 }); }
  span(CUT[1], CUT[7], 'crowd', 0.035); span(CUT[9], CUT[10], 'crowd', 0.03); span(CUT[12], DURATION, 'crowd', 0.035);
  span(CUT[7], CUT[8], 'fan', 0.025, { pitch: 0.6 });
  span(CUT[8], CUT[9], 'wind', 0.07); span(CUT[8], CUT[9], 'birds', 0.04, { density: 2 });
  span(CUT[10], CUT[11], 'crowd', 0.08);
  span(CUT[11], CUT[12], 'water', 0.06); span(CUT[11], CUT[12], 'wind', 0.04); span(T.greenwich, CUT[12], 'crowd', 0.03);
  // The hook: the aerial creaking over, torn off, clattering down; wings.
  say(0.0, 'creak', 0.12, { dur: 0.7, pitch: 1.6 });
  for (let k = 0; k < 4; k++) say(0.15 + k * 0.5, 'clack', 0.05, { pitch: 1.5 });
  say(T.tear, 'clack', 0.12, { pitch: 1.4 }); say(T.tear + 0.35, 'clack', 0.1, { pitch: 1.2 }); say(T.tear + 0.6, 'clack', 0.08, { pitch: 1.1 });
  flaps(T.tear + 0.1, 5, 0.13, 0.1);
  // The legend: the Tower rumbles in the beat after "fall"; the crowns tumble and ring.
  span(T.fall, T.fall + 1.4, 'roll', 0.12);
  say(E(1) - 1.2, 'thud', 0.3, { pitch: 0.45 }); say(E(1) - 1.15, 'creak', 0.2, { dur: 0.8, pitch: 0.5 });
  for (let k = 0; k < 4; k++) say(T.kingdom + 0.3 + k * 0.12, 'glass', 0.08, { pitch: 1.6 + k * 0.1 });
  // Six arrive, wings and little landings; the spare.
  for (let k = 0; k < 6; k++) { flaps(CUT[2] + 0.35 * k - 0.3, 3, 0.14, 0.06); say(CUT[2] + 0.35 * k + 0.6, 'tick', 0.06); }
  flaps(T.spare - 0.55, 4, 0.13, 0.09);
  // The Ravenmaster's footsteps and bucket; the snip; the short hop; the one that gets away.
  steps(CUT[4], T.trim - 0.3); say(CUT[4] + 0.4, 'clack', 0.06, { pitch: 0.8 });
  say(T.trim + 0.4, 'snip', 0.14); say(T.trim + 0.65, 'snip', 0.12);
  flaps(C(4, 3), 3, 0.14, 0.08);
  flaps(T.flyoff, 7, 0.12, 0.1); say(T.flyoff, 'whoosh', 0.1, { dur: 0.6 });
  // Enlisted; sacked: the croak, in the beat after the word.
  flaps(T.sacked, 2, 0.12, 0.08);
  say(E(5) + 0.05, 'caw', 0.32, { pitch: 0.95 });
  // George along the roofs: a hop's wings and an aerial going over at each house.
  for (let k = 0; k < 3; k++) { const at = CUT[6] + (CUT[7] - CUT[6]) * ((k + 0.55) / 3); flaps(at, 3, 0.13, 0.08); say(at + 0.45, 'clack', 0.1, { pitch: 1.3 }); }
  // The notice: paper, then the stamp in its beat.
  say(CUT[7] + 0.1, 'rustle', 0.12, { dur: 0.5 });
  say(T.stamp, 'slap', 0.34); say(T.stamp + 0.01, 'thud', 0.2, { pitch: 0.7 });
  // Posted: the crate drops in and lands; a sheep has an opinion.
  say(T.crate, 'whoosh', 0.1, { dur: 0.45 }); say(T.crate + 0.5, 'thud', 0.14, { pitch: 0.8 });
  say(E(8) + 0.05, 'baa', 0.22); say(C(8, 1) + 0.6, 'baa', 0.08, { pitch: 1.15 });
  // Grog's little steps out of the gate.
  steps(CUT[9], CUT[10], 0.3, 0.04);
  // The pub: glasses.
  say(T.pub + 0.5, 'glass', 0.06, { pitch: 1.3 }); say(T.pub + 1.3, 'glass', 0.05, { pitch: 1.5 });
  // Munin's wingbeats over the river; landing; the bag.
  for (let at = CUT[11]; at < T.greenwich + 0.6; at += 0.2) say(at, 'flap', 0.07);
  say(T.catch + 0.25, 'rustle', 0.12, { dur: 0.4 }); say(T.catch + 0.45, 'scrape', 0.08, { dur: 0.35 });
  // Carried back in; up over the walls.
  steps(CUT[12], T.rise, 0.45, 0.05); say(T.rise, 'whoosh', 0.1, { dur: 1.2 });
  // The end.
  say(END + 0.05, 'caw', 0.22, { pitch: 1.05 }); flaps(END + 0.4, 3, 0.14, 0.07);
  // Anything that would sound over a word, for as long as it lasts, is kept softer.
  const LASTS = { caw: 0.32, slap: 0.15, thud: 0.15, glass: 0.12, clack: 0.06, snip: 0.12, baa: 0.7, flap: 0.12 };
  const speaking = LINES.map((_, i) => (i === QUESTION.line ? [ASK, ASK + VOICE[i].duration] : [starts[i], E(i)]));
  for (const e of sounds) {
    const end = e.t + (e.dur ?? LASTS[e.kind] ?? 0.3);
    if (e.gain > 0.14 && speaking.some(([a, b]) => Math.min(end, b - 0.05) - Math.max(e.t, a + 0.05) > 0)) e.gain = 0.14;
  }
}

/* ---------------------------------------------------------------- render --- */

// From the hook's chimney: the White Tower one way, Tower Bridge a little to its right; the camera looks between.
const TO_WT = V(WHITE_TOWER.x - HOOK_ROOF.x, 0, WHITE_TOWER.z - HOOK_ROOF.z).normalize();
const TO_BRIDGE = V(BRIDGE_X - HOOK_ROOF.x, 0, (RIVER[0] + RIVER[1]) / 2 - HOOK_ROOF.z).normalize();
const DIR = TO_WT.clone().add(TO_BRIDGE).normalize();
const SIDE = V(-DIR.z, 0, DIR.x);
// The hook's raven stands beside the aerial's mast, side-on to the camera, so its beak is seen at work.
const MAST = tower.aerials[HOUSE_XS.indexOf(-12)].position;
const HOOK = V(MAST.x + SIDE.x * 0.21, HOOK_ROOF.y, MAST.z + SIDE.z * 0.21);
const tmp = new THREE.Vector3();
const flying = (r, t, speed = 14) => r.pose({ open: 1, flap: t * speed });
const walking = (r, t, k = 1) => r.pose({ hop: Math.abs(Math.sin(t * 9)) * 0.03 * k, peck: Math.max(0, Math.sin(t * 3)) * 0.2 });

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.25 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 13 : shotAt(t);
  tower.flow(t); greenwich.flow(t);
  // Each far-off set only in its own shots, so Wales's mountains don't stand behind the Tower.
  wales.visible = shot === 8; greenwich.visible = shot === 11 && t >= T.greenwich; desk.visible = shot === 7; tower.visible = !(shot === 7 || shot === 8 || (shot === 11 && t >= T.greenwich));
  tower.keep.position.copy(WHITE_TOWER);
  tower.keep.vanes.forEach(({ crown }) => { crown.position.set(0, 0.95, 0); crown.rotation.set(0, 0, 0); });
  tower.aerials.forEach((a) => { a.visible = true; a.yank(0, t); });
  for (const r of [...flock, george, grog, munin]) { r.visible = false; r.rotation.set(0, 0, 0); r.pose(); }
  munin.scale.setScalar(1.25);
  keeper.visible = watcher.visible = crate.visible = scissors.visible = false;
  keeper.dance(t, 0); watcher.dance(t, 0); keeper.shock(0); watcher.shock(0);
  bag.visible = true;
  tourists.group.visible = street.group.visible = promenade.group.visible = false;
  desk.stamp(0);
  light.color.copy(SUN_COLOUR);
  let view;

  if (shot === 0) {
    // The hook: on top of the chimney a raven yanks at the aerial; it bends, tears off and slides away; the bird
    // flaps up in triumph. Behind it, on one line, the White Tower and Tower Bridge.
    const a = tower.aerials[HOUSE_XS.indexOf(-12)];
    a.yank(clamp(prog(t, 0, T.tear + 0.8)) * 0.6 + clamp(prog(t, T.tear, T.tear + 0.9)) * 0.4, t);
    george.visible = true;
    george.position.copy(HOOK);
    george.rotation.y = Math.atan2(-SIDE.x, -SIDE.z);
    const tug = t < T.tear ? Math.max(0, Math.sin(t * 7)) : 0;
    const up = clamp(prog(t, T.tear + 0.1, T.tear + 0.6));
    george.pose({ peck: 0.4 + tug * 0.5, open: up, flap: t * 16, hop: up * 0.25 * Math.abs(Math.sin(t * 8)) });
    // Low behind the bird, drifting round it, the line to the Tower and the bridge running out behind.
    const p = clamp(prog(t, 0, CUT[1])), ang = lerp(-0.35, 0.05, p);
    const off = DIR.clone().multiplyScalar(-Math.cos(ang) * 1.9).add(SIDE.clone().multiplyScalar(Math.sin(ang) * 1.9));
    const R = HOOK;
    view = coverStill ? [R.x - DIR.x * 2.6, R.y + 0.55, R.z - DIR.z * 2.6, R.x + DIR.x * 6, R.y + 1.6, R.z + DIR.z * 6, 56]
      : [R.x + off.x, R.y + 0.35 + p * 0.15, R.z + off.z, R.x + DIR.x * 3 + SIDE.x * 0.6, R.y + 0.8, R.z + DIR.z * 3 + SIDE.z * 0.6, 56];
    frameLight(V(R.x + DIR.x * 4, 3, R.z + DIR.z * 4), 14, 0.05);
  } else if (shot === 1) {
    // The legend: round the White Tower. "The Tower will fall": it shudders. "The kingdom": the crowns topple.
    const shake = clamp(prog(t, T.fall, T.fall + 0.25)) * (1 - clamp(prog(t, T.fall + 0.9, T.fall + 1.4)));
    tower.keep.position.x = WHITE_TOWER.x + Math.sin(t * 60) * 0.12 * shake;
    tower.keep.vanes.forEach(({ crown }, k) => { const d = clamp(prog(t, T.kingdom + k * 0.12, T.kingdom + 0.6 + k * 0.12)); crown.rotation.z = d * 1.6 * (k % 2 ? 1 : -1); crown.position.y = 0.95 - d * d * 3.5; crown.position.x = d * 0.6 * (k % 2 ? 1 : -1); });
    flock.slice(0, 5).forEach((r, k) => { r.visible = true; r.position.set(GREEN.x + 2 + k * 1.3, 0.05, GREEN.z + 3 + (k % 2) * 0.8); r.rotation.y = 0.8 + k; walking(r, t + k); });
    tourists.group.visible = true; tourists.update(t);
    view = orbit(t, CUT[1], CUT[2], V(WHITE_TOWER.x, 0, WHITE_TOWER.z), 36, 9, Math.PI * 0.66, Math.PI * 0.4, 6.5, 46);
    frameLight(V(WHITE_TOWER.x - 4, 3, WHITE_TOWER.z), 22, 0.3);
  } else if (shot === 2 || shot === 3) {
    // Six ravens hop into a row on the green; at "and a spare", a seventh lands at the end of it.
    // A line running away from the camera (a tall frame cannot hold a row across it), the spare at the near end.
    const row = (k) => V(GREEN.x - 2.8 + k * 0.5, 0.05, GREEN.z - 3.4 + k * 1.15);
    flock.forEach((r, k) => {
      const arrive = CUT[2] + 0.35 * k;
      if (k < 6) { const p = clamp(prog(t, arrive, arrive + 0.6)); r.visible = t > arrive - 0.6; r.position.copy(row(k)).add(V((1 - p) * 2, Math.sin(p * Math.PI) * 0.4, 0)); r.rotation.y = 0.35; r.pose({ hop: 0, open: p < 1 ? 0.6 : 0, flap: t * 14, look: p >= 1 ? Math.sin(t * 2 + k) * 0.4 : 0 }); }
      else { const p = clamp(prog(t, T.spare - 0.6, T.spare + 0.1)); r.visible = shot === 3 && t > T.spare - 0.8; r.position.copy(row(6)).add(V(1.5 * (1 - p), (1 - p) * 2.2, -(1 - p))); r.rotation.y = 0.35; r.pose({ open: 1 - clamp(prog(t, T.spare + 0.1, T.spare + 0.4)), flap: t * 16 }); }
    });
    // A slow truck along the row, low, from the first bird to the last; the White Tower behind.
    view = track(t, CUT[2], CUT[4], [GREEN.x + 1.6, 1.3, GREEN.z + 7.6, GREEN.x - 0.6, 0.2, GREEN.z - 0.6, 42], [GREEN.x + 0.4, 1.0, GREEN.z + 6.4, GREEN.x - 0.5, 0.2, GREEN.z + 0.2, 42]);
    frameLight(V(GREEN.x, 1, GREEN.z), 8, 0.05);
  } else if (shot === 4) {
    // The Ravenmaster walks out with his bucket; ravens hop to him. The trim. One that can't fly far; one that can.
    keeper.visible = true;
    const p = clamp(prog(t, CUT[4], CUT[5]));
    keeper.position.set(GREEN.x - 3 + p * 3.5, 0, GREEN.z + 3.5); keeper.rotation.y = Math.PI / 2;
    keeper.dance(t * 0.5, 0); keeper.arms[1].shoulder.rotation.x = Math.sin(t * 6) * 0.4;
    flock.slice(0, 4).forEach((r, k) => { r.visible = true; r.position.set(keeper.position.x + 0.6 + k * 0.5, 0.05, GREEN.z + 3 + (k % 2) * 0.5); r.rotation.y = -Math.PI / 2; walking(r, t + k); });
    const hero = flock[4]; hero.visible = true;
    if (t < T.flyoff) {
      // Close on a wing being trimmed, then a flap that gets nowhere much.
      hero.position.set(keeper.position.x + 0.35, 0.05, GREEN.z + 3.6); hero.rotation.y = -Math.PI / 2;
      const short = clamp(prog(t, C(4, 3) - 0.05, C(4, 3) + 0.8));
      hero.pose({ open: t > T.trim && t < T.trim + 0.9 ? 1 : short > 0 ? 1 - Math.abs(short * 2 - 1) : 0, flap: t > T.trim + 0.9 ? t * 18 : 0.3, hop: Math.sin(short * Math.PI) * 0.35 });
      scissors.visible = t > T.trim - 0.2 && t < T.trim + 1.1;
      scissors.position.copy(hero.position).add(V(-0.05, 0.28, 0.25));
      scissors.children.forEach((b) => { b.rotation.y = b.userData.s * (0.15 + Math.abs(Math.sin(t * 9)) * 0.25); });
      view = t < T.trim - 0.25 ? track(t, CUT[4], T.trim - 0.25, [GREEN.x - 4.4, 1.3, GREEN.z + 6.6, GREEN.x - 1.8, 0.55, GREEN.z + 3.5, 44], [GREEN.x - 3.2, 1.2, GREEN.z + 6.4, GREEN.x - 1.2, 0.55, GREEN.z + 3.5, 44])
        : track(t, T.trim - 0.25, T.flyoff, [hero.position.x - 0.5, 0.7, hero.position.z + 1.7, hero.position.x, 0.35, hero.position.z, 40], [hero.position.x + 0.4, 0.75, hero.position.z + 1.6, hero.position.x, 0.4, hero.position.z, 40]);
    } else {
      // "Mostly": one raven beats its wings, rises over the wall and away; the camera tilts up after it.
      const q = clamp(prog(t, T.flyoff, CUT[5] + 0.3));
      hero.position.set(keeper.position.x + 0.35 + q * 6, 0.05 + q * q * 9, GREEN.z + 3.6 - q * 12); hero.rotation.y = Math.PI * 0.85;
      flying(hero, t);
      view = [GREEN.x - 1, 1.2 + q * 2, GREEN.z + 7.5, hero.position.x, hero.position.y + 0.2, hero.position.z, 44];
    }
    frameLight(V(GREEN.x, 1, GREEN.z + 3), 8, 0.05);
  } else if (shot === 5) {
    // Enlisted: a raven on the wall's battlement; the Ravenmaster salutes. "Sacked": it puffs up in shock.
    const r = flock[0]; r.visible = true;
    r.position.set(-21.9, 4.72, 7); r.rotation.y = Math.PI / 2;
    const shock = clamp(prog(t, T.sacked, T.sacked + 0.25));
    r.pose({ puff: shock, look: shock * 0.4, open: shock * 0.5, flap: 0.6 });
    keeper.visible = true; keeper.position.set(-19.6, 0, 7.6); keeper.rotation.y = -Math.PI * 0.55;
    const sal = clamp(prog(t, T.salute, T.salute + 0.3)) * (1 - clamp(prog(t, T.sacked - 0.2, T.sacked)));
    keeper.arms[1].shoulder.rotation.z = 2.3 * sal; keeper.arms[1].elbow.rotation.z = 1.9 * sal;
    // Round the bird on its battlement, close, from inside the walls.
    view = orbit(t, CUT[5], CUT[6], V(-21.9, 4.72, 7), 2.4, -0.35, -0.65, 0.6, 0.18, 44);
    frameLight(V(-21, 4, 7), 5, 0.05);
  } else if (shot === 6) {
    // George along the rooftops: he hops from chimney to chimney, and each aerial goes over as he leaves it.
    george.visible = true;
    const p = clamp(prog(t, CUT[6], CUT[7]));
    const xs = HOUSE_XS, seg = p * (xs.length - 1), k = Math.min(xs.length - 2, Math.floor(seg)), f = seg - k;
    const hopF = clamp((f - 0.55) / 0.45);
    george.position.set(lerp(xs[k], xs[k + 1], hopF) - 0.35, HOOK_ROOF.y + Math.sin(hopF * Math.PI) * 0.6, HOOK_ROOF.z);
    george.rotation.y = Math.PI / 2;
    george.pose({ peck: f < 0.5 ? 0.5 + Math.max(0, Math.sin(t * 9)) * 0.4 : 0, open: hopF > 0 && hopF < 1 ? 1 : 0, flap: t * 16 });
    tower.aerials.forEach((a, i) => { const at = (i + 0.5) / (xs.length - 1); a.yank(clamp((p - at + 0.12) / 0.2), t); if (i === xs.length - 1) a.yank(0, t); });
    // Following him along the roofs from in front and above, at a steady pace.
    // The camera follows where he is on average over the next second or so, not each hop, so it glides instead of
    // jerking after him; the aim stays at roof height and the hops happen inside the frame.
    const xAt = (pp) => { const sg = clamp(pp) * (xs.length - 1), kk = Math.min(xs.length - 2, Math.floor(sg)); return lerp(xs[kk], xs[kk + 1], clamp((sg - kk - 0.55) / 0.45)) - 0.35; };
    let gx = 0; for (let j = -8; j <= 8; j++) gx += xAt(p + j * 0.012); gx /= 17;
    view = [gx - 0.8, RIDGE + 2.5, HOUSES_Z + 3.8, gx, HOOK_ROOF.y + 0.3, HOOK_ROOF.z, 50];
    frameLight(V(-14, RIDGE, HOUSES_Z), 9, 0.05);
  } else if (shot === 7) {
    // The notice: the camera glides over it; in the beat after the words, the stamp comes down.
    desk.stamp(clamp(prog(t, T.stamp - 0.35, T.stamp + 0.35)));
    view = track(t, CUT[7], CUT[8], [DESK.x - 0.7, 4.3, DESK.z + 1.9, DESK.x - 0.05, 0, DESK.z - 0.35, 50], [DESK.x + 0.5, 2.7, DESK.z + 1.35, DESK.x + 0.1, 0, DESK.z + 0.3, 50]);
    frameLight(V(DESK.x, 0, DESK.z), 3, 0.05);
  } else if (shot === 8) {
    // Posted: the crate drops in at the zoo gate; George looks out over the top; the camera cranes up to the hills.
    crate.visible = george.visible = true;
    const land = eOut(clamp(prog(t, T.crate, T.crate + 0.5)));
    crate.position.set(WALES.x, 3 * (1 - land), WALES.z + 2.5); crate.rotation.y = 0.2;
    george.position.set(WALES.x, 0.62 + (land >= 1 ? clamp(prog(t, T.crate + 0.6, T.crate + 0.9)) * 0.12 : -0.5), WALES.z + 2.5); george.rotation.y = 0.4;
    george.visible = t > T.crate + 0.55; george.pose({ look: Math.sin(t * 1.5) * 0.6 });
    wales.sheep.forEach((s, k) => { s.rotation.y += 0; s.position.y = Math.abs(Math.sin(t * 2 + k)) * 0.02; });
    const q = clamp(prog(t, CUT[8], CUT[9]));
    view = [WALES.x + 0.7 + q * 4, 0.6 + q * 5.3, WALES.z + 5.6 + q * 6, WALES.x - 0.4 + q * 2, 0.45 + q * 3, WALES.z + 2.5 - q * 14, 44];
    frameLight(V(WALES.x, 1, WALES.z), 10, 0.1);
  } else if (shot === 9) {
    // Grog walks out of the gate: the camera tracks alongside him and he goes under the arch.
    grog.visible = true;
    const p = clamp(prog(t, CUT[9] - 0.5, CUT[10]));
    grog.position.set(GATE.x + 4 - p * 7, 0.05, GATE.z); grog.rotation.y = -Math.PI / 2; walking(grog, t * 1.3);
    // From inside the walls, on the gate's centre line: he walks away from us, out under the arch.
    const P = grog.position, swing = clamp(prog(t, CUT[9], CUT[10]));
    view = [GATE.x + 6.5 - swing * 2.2, 0.85, GATE.z + 0.35, P.x - 0.8, 0.35, P.z, 40];
    frameLight(V(GATE.x, 1, GATE.z), 7, 0.05);
  } else if (shot === 10) {
    // Last seen outside a pub: on its sign, looking down at the street; the camera comes along the pavement.
    grog.visible = true;
    grog.position.set(PUB.x + 4.9, 4.82, PUB.z + 3.7); grog.rotation.y = 0.3; grog.pose({ look: Math.sin(t * 1.3) * 0.6 });
    street.group.visible = true; street.update(t, { offset: V(PUB.x + 4, 0, 0) });
    view = track(t, CUT[10], CUT[11], [PUB.x + 9.5, 1.4, PUB.z + 9.5, PUB.x + 4.4, 3.6, PUB.z + 3.4, 44], [PUB.x + 8.2, 1.9, PUB.z + 7.8, PUB.x + 4.6, 4.0, PUB.z + 3.6, 40]);
    frameLight(V(PUB.x + 3, 2, PUB.z + 3), 9, 0.1);
  } else if (shot === 11 && t < T.greenwich) {
    // Munin over the Thames, past Tower Bridge, the camera chasing her.
    munin.visible = true;
    const p = clamp(prog(t, CUT[11], T.greenwich));
    munin.position.set(BRIDGE_X - 52 + p * 30, 6 + Math.sin(t * 2) * 0.3, (RIVER[0] + RIVER[1]) / 2); munin.rotation.y = Math.PI / 2;
    flying(munin, t);
    const M = munin.position;
    view = [M.x - 3, M.y + 0.2, M.z + 0.6, M.x + 5, M.y + 0.8, M.z - 0.6, 50];
    frameLight(V(M.x, 4, M.z), 14, 0.1);
  } else if (shot === 11) {
    // Greenwich: she lands on the railing; the birdwatcher with binoculars; the bag comes down; her head pokes out.
    const G = GREENWICH;
    watcher.visible = true; munin.visible = true;
    watcher.position.set(G.x + 1.1, 0, G.z - 1.2); watcher.rotation.y = -Math.PI / 2;
    const land = clamp(prog(t, T.greenwich, T.greenwich + 0.6));
    const caught = t > T.catch + 0.35;
    const swing = clamp(prog(t, T.catch, T.catch + 0.35));
    watcher.arms[1].shoulder.rotation.x = -1.9 * Math.sin(swing * Math.PI * 0.85);
    if (!caught) {
      munin.position.set(G.x - 1.4 * (1 - land) + 0.2, 1.05 + (1 - land) * 3, G.z + 0.1); munin.rotation.y = Math.PI / 2;
      if (land < 1) flying(munin, t); else munin.pose({ look: Math.sin(t * 2) * 0.5 });
      watcher.arms[0].shoulder.rotation.x = t < T.catch - 0.6 ? -1.2 : 0;
      watcher.arms[0].elbow.rotation.x = t < T.catch - 0.6 ? -1.6 : 0;
    } else {
      // In the bag: only her head out of the top, looking about.
      bag.updateMatrixWorld(true);
      bag.getWorldPosition(tmp);
      munin.position.copy(tmp).add(V(0, -0.02, 0)); munin.rotation.y = Math.PI / 2;
      munin.pose({ look: Math.sin(t * 3) * 0.6 });
      munin.scale.setScalar(0.85);
    }
    promenade.group.visible = true; promenade.update(t, { offset: V(G.x, 0, 0), avoid: [{ x: G.x + 0.5, z: -3, r: 2.5 }] });
    const q = clamp(prog(t, T.greenwich, CUT[12]));
    view = [G.x + 3.6 - q * 1.2, 1.3, G.z + 3.8 - q * 0.6, G.x + 0.4, 0.95, G.z - 0.6, 44];
    frameLight(V(G.x, 1, G.z), 8, 0.05);
  } else if (shot === 12) {
    // Brought straight back: in through the gate with the bag. Then up over the walls to the White Tower: the loop.
    watcher.visible = true; munin.visible = true; munin.scale.setScalar(0.85);
    const p = clamp(prog(t, CUT[12], CUT[12] + 2.4));
    watcher.position.set(GATE.x - 6 + p * 7, 0, GATE.z); watcher.rotation.y = Math.PI / 2; watcher.dance(t, 0);
    watcher.arms[0].shoulder.rotation.x = Math.sin(t * 9) * 0.5;
    bag.updateMatrixWorld(true); bag.getWorldPosition(tmp); munin.position.copy(tmp).add(V(0, -0.02, 0)); munin.rotation.y = Math.PI / 2; munin.pose({ look: Math.sin(t * 3) * 0.5 });
    // Following her in, just behind and to the side; then from there up over the walls.
    const follow = (time) => { const x = GATE.x - 6 + clamp(prog(time, CUT[12], CUT[12] + 2.4)) * 7; return [x - 2.6, 1.0, GATE.z + 0.3, x + 0.8, 0.55, GATE.z]; };
    const q = clamp(prog(t, T.rise, END)), from = follow(Math.min(t, T.rise));
    if (t >= T.rise) watcher.visible = munin.visible = false;
    // Then a crane from above the walls, lifting away to the White Tower: "if the ravens ever leave…".
    view = t < T.rise ? [...from, 42]
      : track(t, T.rise, END, [GATE.x - 7, 7.5, GATE.z + 12, WHITE_TOWER.x, 5, WHITE_TOWER.z, 44], [GATE.x - 18, 19, GATE.z + 16, WHITE_TOWER.x, 7, WHITE_TOWER.z, 44]);
    frameLight(V(GATE.x + 10 * q, 2, GATE.z), 10 + q * 14, 0.1);
  } else {
    // The Tower and the bridge at golden hour: the ravens on the green, the camera still drifting round.
    light.color.copy(SUN_COLOUR).lerp(GOLDEN, 0.7);
    flock.forEach((r, k) => { r.visible = true; r.position.set(GREEN.x - 4 + k * 1.3, 0.05, GREEN.z + 1); r.rotation.y = Math.PI * 0.9; walking(r, t + k * 0.7, 0.5); });
    tourists.group.visible = true; tourists.update(t);
    view = orbit(t, END, DURATION, V(WHITE_TOWER.x + 4, 0, WHITE_TOWER.z + 4), 46, 18, Math.PI * 1.32, Math.PI * 1.22, 6, 48);
    frameLight(V(WHITE_TOWER.x, 3, WHITE_TOWER.z), 30, 0.3);
  }
  aim(view, t);

  /* The overlays. */
  headline.style.opacity = coverStill ? '1' : '0';
  // No captions: an English-speaking audience hears it, and they covered the picture (Roshan, 28 Oct 2026).
  showCaption(-1);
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
  // A bed well under the voice (about 33dB), so the gaps are never empty but every word sits clear of it.
  music: { mood: 'whimsy', seed: 1986, level: 0.2, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[9], kind: 'device' }, { start: CUT[9], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'clear', sounds: 0.3 },
  info: { sfx: sounds.map((s) => [+s.t.toFixed(2), s.kind, s.gain]), speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
