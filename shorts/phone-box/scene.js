/*
 * Arthur builds a phone box: Watch It Change #5, the first with Arthur (shorts/arthur/arthur.js). Made the way the
 * road sweeper and bin lorry were: a plain, muted world with only Arthur and the build in colour; close shots and
 * full shots alternating, a new angle each phrase, the camera backing off just enough to fit the whole build; one wide
 * shot for the reveal; captions; frame 0 the problem, close (his phone dying in his hand), and the last shot his
 * shrug at the same distance, so it loops.
 *
 * Arthur is deadpan and faces us: before the walls he stands beside the pole, the phone's screen turned to the camera;
 * inside, he stands beside it looking out through the glazed top of the front door. Dusk turns to night on line 9
 * ("pitch black in there"), until the lamp goes on.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { DECK, PHONE_AT, buildBox, buildCoin, buildPhone, buildPromenade, buildRain, buildSparkle } from './world.js';
import { buildArthur, palm } from './arthur.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.3) => clamp(prog(t, a, a + d));
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.5, pauses: { 1: 0.1, 2: 0.15, 4: 0.2, 8: 0.25, 10: 0.15, 12: 0.15, 13: 0.2, 15: 0.35, 16: 0.2 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.4;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i > LAST ? END : C(i, k) - 0.05);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40, tint: '#e8e4dc', backdrop: ['#8a92a0', '#c8c0b8'], envIntensity: 0.5, hemi: ['#c8ccd8', '#4a4840', 0.8],
  key: { color: '#ffd8b0', intensity: 1.8, position: [2, 4, 3] }, shadow: 4,
  lens: { focus: 3, aperture: 0.00005, maxblur: 0.0015 }, bloom: [0.08, 0.35, 2.4], ao: null,
  film: { grain: 0.03, vignette: 0.28, aberration: 0.0006, warmth: 0.02, saturation: 1.15, contrast: 1.14 }, softShadows: true,
});
renderer.toneMappingExposure = 1.25;
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
// A grey-gold dusk over the sea.
// Overcast, the low sun behind the camera: in front of it, it blew the whole picture out and left his face in shadow.
const SKY = makeSky(renderer, { elevation: 4, azimuth: 15, turbidity: 8, rayleigh: 1.4, mie: 0.006, cover: 0.92, seed: 51 });
scene.background = SKY.background; scene.environment = SKY.environment;
scene.fog = new THREE.Fog('#9a9ca4', 14, 70);
const FOG_DUSK = new THREE.Color('#9a9ca4'), FOG_NIGHT = new THREE.Color('#2a3038');
// The low sun off to the left over the sea, so faces facing the camera are lit from the side.
const SUN = V(-2.0, 3.0, 3.6);
// Lamp posts' warm pools.
for (const x of [-2.2, 3.4]) { const p = new THREE.PointLight('#ffc888', 1.4, 5, 1.6); p.position.set(x, 3.1, -1.4); scene.add(p); }

/* ---------------------------------------------------------------- the world --- */

scene.add(buildPromenade());
const BOX = V(0, 0, -0.45);
const box = buildBox(); box.position.copy(BOX); scene.add(box);
const phone = buildPhone(); scene.add(phone);
const arthur = buildArthur(); scene.add(arthur);
const LOOKS = [{ shirt: '#c85a4a', hair: '#8a5a2a', skin: '#c88c62', trousers: '#2a3a5a' }, { shirt: '#3a8a5a', hair: '#d8c08a', skin: '#f2c8a8', trousers: '#5a4a3a' }, { shirt: '#f2c84a', hair: '#141210', skin: '#7a4e30', trousers: '#3a3a3a' }, { shirt: '#8a6ac8', hair: '#5a3a24', skin: '#e0a882', trousers: '#2a2a30' }];
const strangers = LOOKS.map((o) => { const s = buildArthur({ ...o, check: 0, glasses: false, braces: false, badge: false, spanner: false, watch: false }); scene.add(s); return s; });
const coins = strangers.map(() => { const c = buildCoin(); scene.add(c); return c; });
const rain = buildRain(); scene.add(rain);
const sparkle = buildSparkle(); scene.add(sparkle);

/* ------------------------------------------------------------- the people --- */

const arm = (who, k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = who.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };
function walk(who, t, rate = 1.6, amount = 0.38) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  who.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  who.knees.forEach((kn, k) => { kn.rotation.x = Math.max(0, (k ? a : -a)) * 0.9; });
  who.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
  who.body.position.y = who.HIP + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.02;
}
/** Holding the phone up in his right hand in front of his chest, turned to us. */
const holdPhone = () => { arm(arthur, 0, 1.25, 0.18, 1.55); }; // up by his chin, so it's in his close-ups

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40]) {
  // Never through the railing (z -1.6) or under the promenade.
  camera.position.set(px, Math.max(py, 0.15), Math.max(pz, -1.3));
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function orbit(tg, u, { dist = 2, h = 1.5, az = 0.4, swing = 0.18, push = 0.06, ly = 1.4, fov = 40 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [tg.x + Math.sin(a) * d, h + 0.08 * e, tg.z + Math.cos(a) * d, tg.x, ly, tg.z, fov];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
const problem = (t) => { say(t, 'thud', 0.13, { pitch: 0.55 }); say(t + 0.01, 'clack', 0.05, { pitch: 0.45 }); };
const fix = (t) => { say(t, 'pop', 0.1, { pitch: 0.9 }); say(t + 0.05, 'chime', 0.04, { pitch: 1568 }); };
{
  say(0.15, 'caw', 0.04); say(1.2, 'tick', 0.06); say(1.25, 'deflate', 0.025, { dur: 0.45 });
  say(at(1) + 0.2, 'click', 0.08, { pitch: 0.8 });
  fix(at(2) + 0.3); for (let k = 0; k < 3; k++) say(at(2) + 0.6 + k * 0.22, 'scrape', 0.05, { dur: 0.18 });
  say(at(3) + 0.3, 'chime', 0.04, { pitch: 2093 }); problem(at(3, 1) + 0.1); say(at(3, 1) + 0.25, 'creak', 0.06, { dur: 0.7, pitch: 0.6 });
  fix(at(4) + 0.25); say(at(4) + 0.45, 'roll', 0.05, { dur: 0.5 }); fix(at(4, 1) + 0.05); say(at(4, 1) + 0.35, 'clack', 0.08, { pitch: 0.7 });
  problem(at(5, 1) + 0.05);
  fix(at(6) + 0.2); say(at(6) + 0.75, 'thud', 0.09, { pitch: 1.0 });
  problem(at(7) + 0.05); say(at(7) + 0.2, 'whoosh', 0.06, { dur: 0.9 }); say(at(7) + 1.0, 'whoosh', 0.05, { dur: 0.7 });
  fix(at(8) + 0.2); for (let k = 0; k < 4; k++) say(at(8) + 0.35 + k * 0.2, 'thud', 0.08, { pitch: 0.9 + k * 0.08 }); say(at(8, 1) + 0.3, 'creak', 0.06, { dur: 0.5, pitch: 1.2 });
  say(at(9, 1) - 0.05, 'click', 0.08, { pitch: 0.6 }); problem(at(9, 1) + 0.25);
  fix(at(10) + 0.2); say(at(10) + 0.6, 'click', 0.09, { pitch: 1.1 }); say(at(10) + 0.65, 'chime', 0.04, { pitch: 2637 });
  problem(at(11) + 0.05); for (let k = 0; k < 8; k++) say(at(11) + 0.2 + k * 0.2, 'thud', 0.035, { pitch: 1.8 });
  fix(at(12) + 0.2); for (let k = 0; k < 3; k++) say(at(12, 1) + 0.15 + k * 0.45, 'kaching', 0.035);
  fix(at(13) + 0.1); for (let k = 0; k < 4; k++) say(at(13) + 0.3 + k * 0.2, 'scrape', 0.05, { dur: 0.15 });
  [1047, 1319, 1568].forEach((f, k) => say(at(14, k) + 0.1, 'chime', 0.04, { pitch: f }));
  fix(at(15) + 0.1); [1047, 1319, 1568, 2093].forEach((f, k) => say(at(15) + 0.2 + k * 0.12, 'chime', 0.05, { pitch: f })); say(at(15) + 1.2, 'kaching', 0.035);
  say(at(16, 1) + 0.1, 'creak', 0.06, { dur: 0.5, pitch: 1.1 }); for (let k = 0; k < 5; k++) say(at(16, 1) + 0.5 + k * 0.3, 'thud', 0.04, { pitch: 1.7 });
  problem(at(17) + 0.4);
  say(at(LAST) + 0.1, 'boing', 0.05, { pitch: 0.9 }); problem(at(LAST) + 0.3);
  // The rain as a light patter of drips from line 5, never a hiss; gulls now and then.
  for (let t = at(5, 1), k = 0; t < DURATION - 0.1; t += 0.11, k++) say(t, 'drip', 0.017 + (k % 4 === 0 ? 0.01 : 0), { pitch: 0.7 + ((k * 0.37) % 1) * 0.9 });
  for (const t of [at(2) - 0.2, at(4) - 0.3, E(LAST) + 0.3]) say(t, 'caw', 0.03);
  for (let i = 0; i < LAST; i++) if (starts[i + 1] - E(i) > 0.3 && starts[i + 1] < at(5, 1)) say(E(i) + 0.05, 'tick', 0.04, { pitch: 1 });
  for (let t = E(LAST) + 0.1; t < DURATION - 0.05; t += 0.3) say(t, 'tick', 0.05, { pitch: 1 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const caption = el({ left: '130px', right: '130px', top: '1415px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '56px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 4px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 10px 20px rgba(0,0,0,.4)' });

/* ---------------------------------------------------------------- render --- */

const P = new THREE.Vector3();
const local = (x, y, z) => BOX.clone().add(V(x, y, z));
function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  arthur.rest(); arthur.visible = true; arthur.rotation.set(0, 0, 0); arthur.position.set(0, 0, 0);
  strangers.forEach((s) => { s.rest(); s.visible = false; s.rotation.set(0, 0, 0); });
  coins.forEach((c) => { c.visible = false; });
  sparkle.burst(0);
  box.reset();

  /* the build */
  box.trolley(pop(t, at(4) + 0.2));
  box.pole(pop(t, at(4) + 0.4, 0.35));
  box.roof(clamp(prog(t, at(6) + 0.15, at(6) + 0.85)));
  box.walls(clamp(prog(t, at(8) + 0.2, at(8) + 1.6)));
  box.lamp(pop(t, at(10) + 0.2));
  box.glow(ease(t, at(10) + 0.55, at(10) + 0.75));
  box.piggy(pop(t, at(12) + 0.15, 0.4));
  box.red(clamp(prog(t, at(13) + 0.2, at(13) + 1.2)));
  const doorOpen = i === 8 ? 0 : i === 16 && k === 1 ? 1.3 * ease(t, at(16, 1), at(16, 1) + 0.4) : i > 16 ? 1.3 * (1 - ease(t, at(17) + 0.3, at(17) + 0.9)) : 0;
  box.open(doorOpen);

  /* the light: dusk, then night from line 9 */
  const night = ease(t, at(9) + 0.4, at(9, 1) + 0.1);
  light.intensity = lerp(1.8, 0.2, night); hemi.intensity = lerp(0.8, 0.2, night);
  scene.backgroundIntensity = lerp(0.6, 0.05, night); scene.environmentIntensity = lerp(0.5, 0.06, night);
  scene.fog.color.copy(FOG_DUSK).lerp(FOG_NIGHT, night);

  /* the phone: in his hand, then on its pole */
  const onPole = ease(t, at(4, 1) + 0.05, at(4, 1) + 0.6);
  phone.battery(pop(t, at(2) + 0.3, 0.45));
  phone.level(t < 1.1 ? 0.01 * (1 - pop(t, 1.0, 0.1)) + 0.0 : t < at(2) + 0.7 ? 0 : t < at(3) ? clamp(prog(t, at(2) + 0.7, at(3))) : 1);
  if (t < 1.0) phone.level(0.01);
  phone.wet(i === 5 && k === 1 ? ease(t, at(5, 1), at(5, 1) + 0.6) : i === 6 ? 1 - ease(t, at(6) + 0.8, at(6) + 1.2) : i === 7 ? 0.6 : 0);

  /* Arthur */
  const SIDE = local(0.62, 0, 0.75), INSIDE = local(0.17, DECK, 0.02);
  if (i <= 3) {
    // On the promenade, phone up, facing us.
    arthur.position.set(0.5, 0, 0.6); arthur.rotation.y = -0.15; holdPhone();
    if (i === 0) { arthur.face('flat'); arthur.look(-0.3, -0.5); arthur.head.rotation.x = 0.1; if (k === 1) { arthur.look(0, 0); arthur.head.rotation.x = 0; } }
    else if (i === 1) { arthur.face('flat'); arthur.glasses(1 - ease(t, at(1) + 0.15, at(1) + 0.4)); arm(arthur, 1, 2.2, 0.2, 2.4 - 0.4 * ease(t, at(1) + 0.15, at(1) + 0.4)); }
    else if (i === 2) { arthur.face('flat'); arthur.look(-0.4, -0.5); }
    else if (k === 0) { arthur.face('smile'); }
    else { const h = ease(t, at(3, 1), at(3, 1) + 0.35); arm(arthur, 0, lerp(0.95, 0.15, h), 0.12, lerp(1.15, 0.2, h)); arm(arthur, 1, lerp(0, 0.5, h), 0.1, 0.4 * h); arthur.body.rotation.set(0.2 * h, 0, -0.12 * h); arthur.knees.forEach((kn) => { kn.rotation.x = 0.25 * h; }); arthur.legs.forEach((l) => { l.rotation.x = -0.12 * h; }); arthur.body.position.y -= 0.04 * h; arthur.face('flat'); arthur.glasses(h); }
  } else if (i <= 7) {
    // Beside the trolley, the phone on its pole at his right; arms crossed; wiping the screen; braced against the wind.
    arthur.position.copy(SIDE); arthur.rotation.y = -0.25;
    if (i === 4 && onPole < 1) { holdPhone(); arm(arthur, 0, lerp(0.95, 1.4, onPole), 0.12 + 0.6 * onPole, lerp(1.15, 0.3, onPole)); arthur.face('flat'); }
    else if (i === 4) { arthur.face('smile'); }
    else if (i === 5 && k === 0) { arm(arthur, 0, 0.15, 0.35, 0.25); arm(arthur, 1, 0.15, 0.35, 0.25); arthur.face('smug'); arthur.head.rotation.z = 0.08; }
    else if (i === 5) { arm(arthur, 0, 1.45, 0.75, 0.35 + 0.15 * Math.sin(t * 14)); arthur.face('flat'); arthur.head.rotation.y = -0.5; }
    else if (i === 6) { arthur.face('smile'); arthur.head.rotation.x = -0.3; arthur.look(0, 0.8); }
    else { arthur.body.rotation.set(0.12, 0, -0.12 + 0.02 * Math.sin(t * 40)); arthur.head.rotation.set(0.25, -0.3, 0); arm(arthur, 0, 0.2, 0.05, 0.3); arm(arthur, 1, 0.2, 0.05, 0.3); arthur.face('sad'); arthur.glasses(0.6); arthur.legs[1].rotation.z = 0.12; }
  } else if (i <= 15) {
    // Inside, on the trolley's deck, beside the phone, looking out through the glazed top of the door.
    const inP = ease(t, at(8) + 0.0, at(8) + 0.55);
    if (i === 8 && inP < 1) { arthur.position.copy(SIDE).lerp(INSIDE, inP); arthur.position.y += Math.sin(Math.PI * inP) * 0.12; walk(arthur, t, 1.8, 0.3); arthur.rotation.y = -0.6 + 0.6 * inP; }
    else { arthur.position.copy(INSIDE); arthur.rotation.y = 0; }
    arthur.face('flat');
    if (i === 8) arthur.face(k === 1 ? 'smile' : 'flat');
    if (i === 9) { arthur.face(k === 0 ? 'smug' : 'flat'); if (k === 1) { arthur.look(0.6, 0); arthur.glasses(0.5); } }
    if (i === 10) { arthur.head.rotation.x = -0.35; arthur.look(0, 1); arthur.face('smile'); }
    if (i === 11) { arthur.head.rotation.y = 0.55; arthur.look(1, 0); arthur.face('oh'); }
    if (i === 12) { arthur.face('smug'); arthur.head.rotation.x = 0.15; }
    if (i === 13) { arthur.face('grin'); }
    if (i === 14) { arm(arthur, 0, 0.35, 0.85, 0.35); arthur.head.rotation.y = -0.45; arthur.face(k === 2 ? 'smug' : 'smile'); }
    if (i === 15) { arm(arthur, 1, 2.7, 0.3, 0.3 + 0.25 * Math.sin(t * 10)); arthur.face('grin'); }
  } else {
    // Out of the door and off to the shops; stops; looks back at it; the shrug to camera.
    const out = ease(t, at(16, 1) + 0.35, at(16, 1) + 0.9), go = clamp(prog(t, at(16, 1) + 0.9, at(17) + 0.3));
    const DOOR = local(0.1, 0, 0.85), CLEAR = local(0.05, 0, 1.55), AWAY = V(-1.35, 0, 0.75);
    if (i === 16 && k === 0) { arthur.position.copy(INSIDE); arthur.face('smug'); }
    else if (i === 16 && out < 1) { arthur.position.copy(INSIDE).lerp(DOOR, out); arthur.position.y = lerp(DECK, 0, out); walk(arthur, t, 1.6, 0.3); arthur.face('flat'); }
    else if (i === 16 || (i === 17 && go < 1)) { const g1 = clamp(go / 0.35), g2 = clamp((go - 0.35) / 0.65); if (go < 0.35) { arthur.position.copy(DOOR).lerp(CLEAR, g1); arthur.rotation.y = -0.9 * smooth(g1); } else { arthur.position.copy(CLEAR).lerp(AWAY, smooth(g2)); arthur.rotation.y = lerp(-0.9, -Math.PI / 2 + 0.3, clamp(g2 * 3)); } walk(arthur, t, 1.6, 0.35); arthur.face('smile'); }
    else if (i === 17) { arthur.position.copy(AWAY); arthur.rotation.y = 0.35; arthur.head.rotation.y = 0.6; arthur.look(1, 0); arthur.face('flat'); arm(arthur, 0, -0.2, 0.15, 0.3); arm(arthur, 1, -0.2, 0.15, 0.3); }
    else { arthur.position.copy(AWAY); arthur.rotation.y = 0.15; arthur.shrug(ease(t, at(LAST) + 0.05, at(LAST) + 0.4)); }
  }

  /* where the phone is */
  if (i <= 1) {
    // Held up just below his chin, screen to us, for the close-ups (lower, it fell out of frame 0).
    arm(arthur, 0, 1.45, 0.05, 2.15);
    arthur.updateMatrixWorld(true);
    phone.position.copy(arthur.head.localToWorld(V(-0.07, -0.06, 0.2))); phone.rotation.set(-0.1, arthur.rotation.y, 0);
  } else if (i === 2 || (i === 3 && k === 0)) {
    // Both hands, in front of his chest: by his face the car battery hid it.
    arm(arthur, 0, 1.05, 0.12, 1.05); arm(arthur, 1, 1.05, 0.12, 1.05);
    arthur.updateMatrixWorld(true);
    phone.position.copy(arthur.body.localToWorld(V(0, 0.28, 0.36))); phone.rotation.set(-0.1, arthur.rotation.y, 0);
  } else if (onPole <= 0 && i <= 4) {
    const p = palm(arthur, 0); phone.position.copy(p).add(V(0.02, 0.07, 0.04)); phone.rotation.set(0.05, -0.15, 0);
    if (i === 3 && k === 1) phone.rotation.x = 0.4;
  } else {
    const p0 = palm(arthur, 0).add(V(0.02, 0.07, 0.04)), p1 = local(PHONE_AT.x, PHONE_AT.y, PHONE_AT.z);
    phone.position.copy(i === 4 ? p0.lerp(p1, onPole) : p1); phone.rotation.set(0, 0, 0);
  }

  /* the queue: four strangers walk up along the promenade and wait in a line; coins into the piggy bank */
  if (i >= 11 && i <= 15) strangers.forEach((s, j) => {
    s.visible = true;
    // Close behind each other, walking in from just out of shot, so the whole queue is in the wide shot.
    const spot = local(0.95 + j * 0.5 + (i === 13 ? 0.5 : 0), 0, 0.75 + (j % 2) * 0.08), from = spot.clone().add(V(1.8, 0, 0));
    // On line 13 they stand back while he paints, so no half a stranger at the frame's edge.
    const w = i === 11 ? clamp(prog(t, at(11) + j * 0.15, at(11) + 1.1 + j * 0.15)) : 1;
    s.position.copy(from).lerp(spot, smooth(w)); s.rotation.y = -Math.PI / 2;
    if (w < 1) walk(s, t + j * 0.3, 1.7, 0.35);
    s.face(['smile', 'flat', 'smile', 'oh'][j]);
    if (i === 12 && k === 1 && j === 0) {
      const q = clamp(prog(t, at(12, 1) + 0.0, at(12, 1) + 0.9));
      arm(s, 1, 1.3 * Math.sin(Math.PI * Math.min(1, q * 1.3)), 0.1, 0.3);
      const c = coins[j], hand = palm(s, 1), slot = box.front.leaf.localToWorld(V(0.12, -0.03, 0.07));
      c.visible = q < 0.95; c.position.copy(hand).lerp(slot, smooth(clamp(q * 1.4 - 0.3)));
    }
    if (i === 15) {
      // Cheering beside the box, not in front of it: a loose arc to its right, a metre apart, facing us.
      s.position.copy(local(1.0 + j * 0.5, 0, 0.15 + [0.35, 0.0, 0.3, -0.05][j])); s.rotation.y = -0.35;
      arm(s, 1, 2.6, 0.3, 0.3 + 0.2 * Math.sin(t * 9 + j)); arm(s, 0, 2.4, 0.3, 0.3 + 0.2 * Math.sin(t * 8 + j * 2));
    }
  });

  /* sparkles on each new part */
  const PARTS = [[at(2) + 0.3, () => phone.position.clone()], [at(4) + 0.2, () => local(0, 0.3, 0)], [at(6) + 0.6, () => local(0, 2.3, 0)], [at(8) + 0.3, () => local(0, 1.2, 0.45)], [at(10) + 0.2, () => local(0.18, 2.5, 0.1)], [at(12) + 0.15, () => box.front.leaf.localToWorld(V(0.12, 0, 0.1))], [at(13) + 0.2, () => local(0, 1.2, 0.5)], [at(15) + 0.1, () => local(0, 2.2, 0.3)]];
  for (const [s, where] of PARTS) if (t >= s && t < s + 0.7) { sparkle.position.copy(where()); sparkle.burst(clamp(prog(t, s, s + 0.7)), s === at(15) + 0.1 ? 1.2 : 0.5); }

  /* the camera */
  box.updateMatrixWorld(true);
  const A = V(arthur.position.x, 0, arthur.position.z);
  const BOXC = local(0.05, 0, 0.1);
  const face = (az, dist = 0.95, swing = 0.12) => orbit(A, u, { dist, h: arthur.position.y + 1.68, ly: arthur.position.y + 1.62, az, swing, push: 0.08 });
  const half = (az, swing = 0.15) => orbit(A, u, { dist: 1.9, h: 1.45, ly: 1.3, az, swing });
  const full = (az, swing = 0.18, dist = 4.3) => orbit(BOXC, u, { dist, h: 1.45, ly: 1.32, az, swing, push: 0.03 });
  const SHOTS = {
    0: [orbit(A, u, { dist: 1.05, h: 1.6, ly: 1.55, az: -0.1, swing: 0.12, push: 0.08 }), face(0.15, 0.95, -0.1)],
    1: [face(0.0, 0.8, 0.1)],
    2: [orbit(A, u, { dist: 1.6, h: 1.6, ly: 1.42, az: 0.4, swing: -0.18 })],
    3: [half(-0.25, 0.2), orbit(A, u, { dist: 2.6, h: 1.2, ly: 1.0, az: 0.5, swing: -0.15 })],
    4: [full(0.5, -0.2, 3.6), orbit(local(0.3, 0, 0.35), u, { dist: 3.7, h: 1.3, ly: 0.95, az: -0.15, swing: 0.15 })],
    5: [full(0.25, 0.18, 3.4), orbit(local(PHONE_AT.x, 0, PHONE_AT.z), u, { dist: 0.9, h: 1.55, ly: 1.48, az: 0.3, swing: -0.12 })],
    6: [orbit(local(0.3, 0, 0.35), u, { dist: 4.4, h: 1.4, ly: 1.2, az: -0.2, swing: 0.2 })],
    7: [half(0.55, -0.2)],
    8: [full(0.4, -0.2), full(0.6, -0.3, 4.0)], // not past 0.8: there the street lamp stood on the roof's corner
    9: [orbit(A, u, { dist: 1.5, h: 1.85, ly: 1.78, az: -0.2, swing: 0.12 }), orbit(A, u, { dist: 1.25, h: 1.85, ly: 1.8, az: 0.15, swing: -0.08 })],
    10: [full(0.55, -0.2)],
    11: [orbit(local(1.1, 0, 0.45), u, { dist: 7.2, h: 1.6, ly: 1.2, az: -0.45, swing: 0.1 }), orbit(local(0.9, 0, 0.45), u, { dist: 7.0, h: 1.5, ly: 1.2, az: -0.3, swing: 0.08 })],
    12: [orbit(box.front.leaf.localToWorld(V(0.12, 0, 0)), u, { dist: 2.0, h: 1.3, ly: 1.1, az: -0.5, swing: 0.15 }), orbit(local(0.5, 0, 0.6), u, { dist: 3.2, h: 1.45, ly: 1.15, az: 0.25, swing: -0.12 })],
    13: [full(0.3, -0.25)],
    14: [full(-0.3, 0.2), orbit(A, u, { dist: 1.6, h: 1.85, ly: 1.75, az: -0.1, swing: 0.1 }), full(0.6, -0.2)],
    15: [orbit(local(1.15, 0, 0.3), u, { dist: 7.6, h: 1.5, ly: 1.3, az: 0.3, swing: -0.18, push: -0.04 })],
    16: [orbit(A, u, { dist: 1.7, h: 1.85, ly: 1.75, az: 0.0, swing: 0.1 }), full(0.1, -0.15, 4.4)],
    17: [orbit(V(-0.6, 0, 0.25), u, { dist: 5.9, h: 1.5, ly: 1.1, az: 0.05, swing: -0.1 })],
    18: [orbit(A, u, { dist: 1.75, h: 1.55, ly: 1.4, az: -0.1, swing: 0.1, push: 0.06 })],
  };
  const list = SHOTS[i];
  aim(list[Math.min(k, list.length - 1)]);

  /* the rain, from line 5; the wind on line 7 */
  const amount = t < at(5, 1) ? 0 : ease(t, at(5, 1), at(5, 1) + 0.6) * (i === 7 ? 1 : 0.7);
  rain.visible = amount > 0;
  if (rain.visible) rain.fall(t, look.clone().setY(0), amount, i === 7 ? 0.65 : 0.15, undefined, camera.position);

  const centre = V(look.x, 0, look.z);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 4) { Object.assign(sc, { left: -4, right: 4, top: 4, bottom: -4, near: 0.1, far: 20 }); sc.updateProjectionMatrix(); }

  const text = t < E(LAST) + 0.3 ? shown(LINES[beat.i][beat.k]) : '';
  if (caption.textContent !== text) caption.textContent = text;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: true,
  voice: starts.map((s, line) => ({ t: s, line })),
  music: { mood: 'gallery', seed: 5521, level: 0.36, warm: true, scenes: [{ start: 0, end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(14, 1) + 0.6).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
