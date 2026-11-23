/*
 * This hill lasted 2 days: the Marble Arch Mound, told and shot like our first hit, the Wobbly Bridge (bright toy
 * London, crowds of pill people, a hook line on screen at frame 0, small dark chips for the numbers, the calendar and
 * its CLOSED stamp), no captions, voice from 0.0 s, the camera always moving.
 *
 * Lines (script.js): 0 the hill and the arch, people on top, "THIS HILL LASTED 2 DAYS 😅"     1 the hill rises out of
 *   the ground; the arch, the hill beside it     2 up the stair to the top; the city ahead     3 the ribbon is cut;
 *   people climb; on the deck; the view: tree tops     4 patchy panels; scaffolding underneath     5 the calendar, 26 to
 *   28, CLOSED; the refund chip     6 £3.3m chip, then £6m     7 FREE sign, people climb; the "worst attraction" chip
 *   8 the calendar to January; a crane lifts it away piece by piece     9 the Wobbly Bridge, wobbling, St Paul's behind
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { MH, MX, buildAround, buildArch, buildCrane, buildMound, buildRibbon, buildSign, toyPerson } from './world.js';
import { buildBridge, buildLondon } from './london.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.4;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.15) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

// The Wobbly Bridge's stage: a bright gradient sky, a warm key, a soft blue haze.
const { scene, camera, composer, light, bokeh } = createStage({
  // Bloom turned right down (9 Nov): the white marble, pale paving and signs glowed into a soft white veil.
  fov: 32, tint: '#eaf2ff', backdrop: ['#3f80d8', '#7fb2ea', '#cfe0ee'], envIntensity: 0.6,
  hemi: ['#e4eeff', '#6f8456', 0.6], key: { color: '#fff0da', intensity: 2.3, position: [26, 40, 30] }, shadow: 34,
  lens: { focus: 20, aperture: 0.00012, maxblur: 0.003 }, bloom: [0.03, 0.3, 1.6],
});
scene.fog = new THREE.Fog('#b8cfe6', 140, 520);
scene.add(light.target);
camera.far = 1200;

/* ---------------------------------------------------------------- the world --- */

const around = buildAround(); scene.add(around);
const arch = buildArch(); scene.add(arch);
const mound = buildMound(); scene.add(mound);
const ribbon = buildRibbon(); scene.add(ribbon);
const crane = buildCrane(); crane.scale.setScalar(0.75); crane.position.set(MX + 9, 0, 2); crane.rotation.y = Math.PI * 0.85; scene.add(crane);
const free = buildSign(['FREE', 'ENTRY'], '#2a9d3f'); free.position.set(MX - 5, 0, 9.2); scene.add(free);
const shut = buildSign(['HILL', 'CLOSED'], '#d7263d'); shut.position.set(MX - 6.5, 0, 9.4); scene.add(shut);
// The callback: the Wobbly Bridge's London, far off to the east.
const OFF = 3000;
const london = buildLondon(); london.world.position.x = OFF; scene.add(london.world);
const bridge = buildBridge(); bridge.position.x = OFF; scene.add(bridge);
// The crowd: people climbing the stair, standing on the deck, queueing at the foot.
const people = Array.from({ length: 44 }, (_, k) => { const p = toyPerson(k); p.scale.setScalar(1.15); scene.add(p); return p; });
const FOOT = V(MX - 6, 0, 8.6);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 32], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function orbit(target, u, { dist = 40, h = 8, az = 0.5, swing = 0.12, push = 0.06, ly = 4, fov = 32 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half) {
  if (camera.near !== 0.1) { camera.near = 0.1; camera.updateProjectionMatrix(); }
  light.target.position.copy(center); light.position.copy(center).add(V(26, 40, 30));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 300 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  say(0.02, 'pop', 0.08, { pitch: 1.2 }); problem(at(0, 2) + 0.05);
  say(at(1) + 0.2, 'creak', 0.08, { dur: 1.0, pitch: 0.6 }); say(at(1) + 1.1, 'thud', 0.1, { pitch: 0.7 }); fix(at(1, 1) + 0.3);
  for (let k = 0; k < 6; k++) say(at(2, 1) + 0.1 + k * 0.18, 'tick', 0.04, { pitch: 1 + k * 0.08 }); say(at(2, 2) + 0.4, 'chime', 0.05, { pitch: 2093 });
  say(at(3) + 0.25, 'snip', 0.09); say(at(3) + 0.35, 'pop', 0.07, { pitch: 1.3 });
  for (let k = 0; k < 6; k++) say(at(3, 1) + 0.1 + k * 0.2, 'tick', 0.035);
  problem(at(3, 3) + 0.1); say(at(3, 3) + 0.5, 'trombone', 0.05);
  say(at(4) + 0.2, 'rustle', 0.05); say(at(4, 1) + 0.3, 'clack', 0.06, { pitch: 1.2 });
  say(at(5) + 0.2, 'pop', 0.07, { pitch: 1.2 }); say(at(5, 1) + 0.2, 'slap', 0.07); problem(at(5, 1) + 0.25); say(at(5, 2) + 0.3, 'kaching', 0.06);
  say(at(6, 1) + 0.2, 'pop', 0.08, { pitch: 1.1 }); problem(at(6, 2) + 0.05); say(at(6, 2) + 0.15, 'kaching', 0.07);
  fix(at(7, 1) + 0.1); say(at(7, 3) + 0.2, 'trombone', 0.05);
  say(at(8) + 0.2, 'pop', 0.07, { pitch: 1.2 }); for (let k = 0; k < 5; k++) say(at(8, 1) + 0.2 + k * 0.3, 'clack', 0.05, { pitch: 0.8 + k * 0.1 });
  say(at(9, 1) + 0.2, 'creak', 0.08, { dur: 1.2, pitch: 0.7 }); say(at(9, 2) + 0.3, 'boing', 0.05, { pitch: 1.2 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// The hook line at the top, as the Wobbly Bridge had it (and the cover).
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '96px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This hill<br>lasted<br><span style="color:#ff4a4a">2 days</span> 😅`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
// The Wobbly Bridge's small dark chips for numbers.
const chip = el({ left: '0', right: '0', top: '330px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '64px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; chipIn.innerHTML = text; }
// The calendar: month, day, a red CLOSED stamp.
const cal = el({ left: '50%', top: '300px', width: '300px', marginLeft: '-150px', background: '#fff', borderRadius: '26px', overflow: 'hidden', boxShadow: '0 14px 40px rgba(0,0,0,.35)', textAlign: 'center', fontFamily: FONT, transformOrigin: '50% 50%' });
const calMonth = el({ position: 'relative', background: '#d7263d', color: '#fff', fontWeight: '900', fontSize: '44px', padding: '10px 0' }, cal, 'JULY');
const calDay = el({ position: 'relative', color: '#16131f', fontWeight: '900', fontSize: '150px', lineHeight: '1.1', padding: '6px 0 14px' }, cal, '26');
const stamp = el({ left: '20px', top: '150px', padding: '6px 18px', border: '8px solid #d7263d', borderRadius: '14px', color: '#d7263d', fontWeight: '900', fontSize: '58px', transform: 'rotate(-14deg)', background: 'rgba(255,255,255,.85)' }, cal, 'CLOSED');
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

const TOP = V(MX, MH, -1.2);

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.6 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  around.flow(t); london.flow(t); around.cars(true);
  let grow = 1, patchy = 0, strip = 0, cut = 1, climbers = 0, onDeck = 8, queue = 6, free_ = false, shut_ = false, wob = 0;
  let v, centre = V(MX, 4, 0), half = 30, ch = ['', 0], calendar = null, shake = 0;
  crane.visible = false;

  if (i === 0) {
    // Frame 0: the hill beside the arch, busy with people, the hook line over it.
    climbers = 12; queue = 6;
    v = orbit(V(-8, 3, 0), u, { dist: 58, h: 8, az: 0.12, swing: 0.05, ly: 2 });
  } else if (i === 1) {
    if (k === 0) { grow = smooth(clamp(prog(t, beat.a + 0.2, beat.b))); shake = grow < 1 ? 0.06 : 0; onDeck = 0; queue = 0; v = orbit(V(MX, 3, 0), u, { dist: 38, h: 4, az: 0.6, swing: -0.1, ly: 3 }); }
    else { onDeck = 0; queue = 0; v = orbit(V(-4, 2, 2), u, { dist: 26, h: 2, az: 0.15, swing: -0.25, ly: 2 }); }
  } else if (i === 2) {
    onDeck = 0; queue = 0;
    // Up the stair, the camera climbing with it, to the top and the view ahead.
    // Every beat its own angle (Roshan, 9 Nov: the same wide shot kept coming back). Low at the stair's foot, looking up.
    if (k === 0) v = [MX - 4 + 0.8 * u, 0.9, 12.5 - 0.6 * u, TOP.x, TOP.y + 1, TOP.z, 46];
    // Climbing: a slow ride up part of the stair (the whole stair in a second was dizzying).
    else if (k === 1) { const p = mound.path.getPoint(0.3 + 0.07 * u); v = [p.x + 5, p.y + 3.2, p.z + 9, p.x - 0.5, p.y + 1, p.z - 1, 42]; }
    // The promise: from the top, out over Marble Arch and the city (the trees come later, as the punchline).
    else { const e = smooth(u); v = [TOP.x + 1.5, TOP.y + 2.2, TOP.z + 0.5, lerp(17, 19.5, e), 5, lerp(1, 3, e), 46]; }
  } else if (i === 3) {
    if (k === 0) { cut = clamp(prog(t, beat.a + 0.1, beat.b)); onDeck = 0; queue = 10; v = orbit(FOOT.clone().add(V(0, 0.5, 0)), u, { dist: 5, h: 0.6, az: 0.3, swing: -0.15, ly: 0.2 }); centre = FOOT.clone(); half = 10; }
    else if (k === 1) { climbers = 12; onDeck = 3; v = orbit(V(MX, 4, 3), u, { dist: 26, h: 5, az: -0.75, swing: 0.1, ly: 1 }); }
    else if (k === 2) { onDeck = 10; v = [TOP.x + 3.2 - 0.8 * u, TOP.y + 1.1, TOP.z + 4.2 - 0.6 * u, TOP.x, TOP.y + 0.6, TOP.z, 36]; centre = TOP.clone(); half = 12; }
    else {
      // The view, from the deck: tree tops. Lots of them.
      onDeck = 10; const e = smooth(u);
      v = [TOP.x + 0.5, TOP.y + 1.4, TOP.z - 0.5, TOP.x - 18 - e * 4, TOP.y - 1, TOP.z - 22, 38];
      ch = ['🌳🌳🌳', pop(t, beat.a + 0.35)];
    }
  } else if (i === 4) {
    patchy = 1; onDeck = 4; climbers = 4;
    if (k === 0) v = [MX + 4 - 1.2 * u, 15, 6 - 0.5 * u, MX + 1, 6, 0, 44];
    else if (k === 1) v = [MX + 9.5, 0.9, 9.2 - 0.6 * u, MX + 6, 2.6, 3, 40];
    // "holding it all up": the other corner, low, looking up the scaffold legs.
    else v = [MX - 9.8 + 0.5 * u, 0.5, 8.8, MX - 6, 4, 2.5, 48];
  } else if (i === 5) {
    patchy = 1; onDeck = 0; queue = 0;
    if (k === 0) { calendar = { day: t > beat.a + 0.8 ? '28' : t > beat.a + 0.45 ? '27' : '26', stamp: false, q: pop(t, beat.a) }; v = orbit(V(MX, 3, 0), u, { dist: 34, h: 2, az: 1.25, swing: -0.06, ly: 3 }); }
    else if (k === 1) { around.cars(false); calendar = { day: '28', stamp: t > beat.a + 0.15, q: 1 }; shut_ = true; v = orbit(V(MX - 6.5, 1, 9.4), u, { dist: 10, h: 1, az: 0.35, swing: -0.1, ly: 0.5 }); centre = V(MX - 6, 1, 9); half = 12; }
    else { around.cars(false); shut_ = true; queue = 5; ch = ['💷 REFUND', pop(t, beat.a + 0.1)]; v = [MX - 3.5 - 0.8 * u, 1.1, 14, MX - 6.5, 1.3, 9.4, 46]; centre = V(MX - 6, 1, 9); half = 12; }
  } else if (i === 6) {
    patchy = 1; onDeck = 0; queue = 0; shut_ = true;
    ch = k === 0 ? ['', 0] : k === 1 ? ['💷 £3.3 million', pop(t, beat.a + 0.1)] : ['💷 £6 million!', pop(t, beat.a + 0.05)];
    if (k === 0) v = [MX + 4 + 2 * u, 38, 20 - 2 * u, MX, 0, 0, 40];                                       // from high above
    else if (k === 1) v = orbit(V(MX, 3, 0), u, { dist: 34, h: 7, az: -1.45, swing: 0.1, ly: 3 });     // from the park side
    else v = orbit(V(MX, 4, 2), u, { dist: 24, h: 1, az: 0.05, swing: 0.05, push: 0.25, ly: 2 });   // pushing in, low
  } else if (i === 7) {
    patchy = 1;
    if (k === 0) { free_ = true; queue = 8; climbers = 8; v = orbit(V(MX - 5, 1.2, 9.2), u, { dist: 12, h: 2.5, az: 0.25, swing: -0.12, ly: 1 }); centre = V(MX - 4, 1, 8); half = 14; }
    else if (k === 1) { free_ = true; climbers = 12; ch = ['FREE!', pop(t, beat.a + 0.05)]; const p = mound.path.getPoint(0.45); v = [p.x - 5 + u, p.y + 2, p.z + 6, p.x, p.y + 0.5, p.z, 42]; }
    else if (k === 2) { free_ = true; climbers = 6; onDeck = 6; v = [MX + 7 - 2 * u, 1.0, 18, MX, 5, 0, 46]; centre = V(MX, 3, 6); half = 26; }
    else { free_ = true; climbers = 6; onDeck = 6; ch = ['⭐ London\'s worst attraction?', pop(t, beat.a + 0.1)]; v = orbit(V(MX, 3, 0), u, { dist: 44, h: 20, az: -0.45, swing: 0.08, ly: 0 }); }
  } else if (i === 8) {
    patchy = 1; onDeck = 0; queue = 0; climbers = 0;
    if (k === 0) { calendar = { month: 'JANUARY', day: '9', stamp: false, q: pop(t, beat.a) }; v = orbit(V(MX, 3, 0), u, { dist: 40, h: 10, az: -0.95, swing: 0.06, ly: 2 }); }
    else { strip = smooth(clamp(prog(t, beat.a, beat.b))); crane.visible = strip < 0.9; crane.jib.rotation.y = Math.sin(t * 1.5) * 0.4; crane.lift(((t - beat.a) * 1.4) % 1); v = orbit(V(MX, 4, 0), u, { dist: 44, h: 8, az: 0.65, swing: -0.1, ly: 3 }); }
  } else {
    // The Wobbly Bridge, swaying, St Paul's behind it: "laughing".
    grow = 1; onDeck = 0; queue = 0;
    wob = (k >= 1 ? 1 : 0.6) * Math.sin(t * Math.PI * 2 * 1.1) * 1.0;
    const B = V(OFF, 0, 0);
    // The Wobbly Bridge's own hook framing: from above its south end, down the deck towards St Paul's.
    const e = t > END ? clamp(prog(t, END, DURATION)) : u;
    if (t > END || k === 0) v = [OFF + 2.5 - 1.5 * e, 7 + (t > END ? 1 : 0), 44 - 3 * e, OFF, 2, -20, 40];   // down the deck to St Paul's
    else if (k === 1) v = [OFF - 6 + 2 * u, 1.6, 31, OFF, 1.2, 12, 42];                                       // low at the south end, along the deck
    else v = [OFF + 9 - u, 4.5, 38, OFF, 2, -5, 40];                                                         // from the bank, St Paul's behind
    centre = B; half = 40;
  }
  if (coverStill) { onDeck = 10; climbers = 10; queue = 6; v = orbit(V(MX * 0.5, 3, 0), 0.4, { dist: 46, h: 5, az: 0.45, swing: 0, ly: 6 }); }

  // The world's state.
  mound.grow(grow); mound.patchy(patchy); mound.strip(strip); ribbon.position.copy(FOOT); ribbon.visible = cut < 1; ribbon.cut(cut);
  free.visible = free_; shut.visible = shut_ && !free_;
  bridge.bend(wob);
  // People: on the deck (standing, looking out, some cheering), climbing the stair, queueing at its foot.
  let n = 0;
  for (let j = 0; j < onDeck && n < people.length; j++, n++) { const p = people[n]; p.visible = true; p.still(); p.position.copy(TOP).add(V(-1.8 + (j % 4) * 1.2, 0.12, -1.2 + Math.floor(j / 4) * 1.1)); p.rotation.y = -Math.PI * 0.75 + (j % 3) * 0.3; if (i === 0 && j % 3 === 0) p.cheer(t + j); }
  for (let j = 0; j < climbers && n < people.length; j++, n++) { const p = people[n]; p.visible = true; const s = ((t * 0.04 + j / Math.max(1, climbers)) % 1) * 0.92; const q = mound.path.getPoint(s), q2 = mound.path.getPoint(Math.min(1, s + 0.01)); p.position.copy(q).add(V(0, 0.06, 0)); p.rotation.y = Math.atan2(q2.x - q.x, q2.z - q.z); p.walk(t + j); }
  for (let j = 0; j < queue && n < people.length; j++, n++) { const p = people[n]; p.visible = true; p.position.copy(FOOT).add(V(0.4 + (j % 2) * 0.5, 0, 1 + j * 0.7)); p.rotation.y = Math.PI; p.still(); }
  // Passers-by on the pavement round the arch and along the road (the Wobbly Bridge's busy toy crowds).
  const strollers = i <= 1 || i === 6 || (i === 7 && k >= 2) || coverStill ? 10 : 0;
  for (let j = 0; j < strollers && n < people.length; j++, n++) { const p = people[n]; p.visible = true; const dir = j % 2 ? 1 : -1, x = -30 + ((t * 1.1 * dir + j * 7.3) % 40 + 40) % 40; p.position.set(x, 0, 10.8 + (j % 3) * 0.6); p.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; p.walk(t + j); }
  for (; n < people.length; n++) people[n].visible = false;

  frameLight(centre, half);
  aim(v, t, shake);

  // Overlays.
  headline.style.opacity = coverStill || (i === 0 && t < at(1)) ? '1' : '0';
  chipShow(...(coverStill ? ['', 0] : ch));
  if (calendar && !coverStill) { cal.style.opacity = '1'; cal.style.transform = `scale(${Math.max(0.01, calendar.q)})`; calMonth.textContent = calendar.month ?? 'JULY'; calDay.textContent = calendar.day; stamp.style.opacity = calendar.stamp ? '1' : '0'; }
  else cal.style.opacity = '0';
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'upbeat', seed: 2021, level: 0.26, warm: true, scenes: [{ start: 0, end: at(3), kind: 'hero' }, { start: at(3), end: at(6), kind: 'device' }, { start: at(6), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length, cover: 0.6 },
});
