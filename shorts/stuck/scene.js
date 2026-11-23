/*
 * Tower Bridge got stuck open: Ollie, the channel's guide, explains it to the viewer (Roshan, 6 Nov 2026). Golden hour
 * turning to night, the sun behind the camera (no glare), a new picture for every phrase, the camera always moving,
 * labels popping on the word (Zack D Films style), voice from 0.0 s, no captions.
 *
 * Lines (script.js): 0 Ollie to camera; the bridge stuck open     1 Ollie points at the arms; a boat, "9 m"; "FREE!"
 *   2 day/night lifts; "850 a year"     3 the tall ship; the arms up; Ollie shocked     4 engineers climb in; ⏰ 1 hour,
 *   5 hours; night falls     5 the night queue     6 ⏰ 12 hours; the arms come down     7 Ollie leans in; the summer
 *   before, stuck again; "2 summers in a row!"     8 the bridge "waving"; Ollie asks: wait or swim? Follow button.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { MOUTH } from './mouth.js';
import { HINGE, ROAD_W, SHORE_Z, TOWER_Z, buildBridge, buildShip } from './bridge.js';
import { buildHatch } from './cars.js';
import { buildOllie } from './ollie.js';
import { cap, person } from './people.js';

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
/** How open Ollie's mouth is at t: the voice's loudness, frame by frame. */
function mouthAt(t) {
  for (let i = 0; i < VOICE.length; i++) {
    const a = starts[i], d = VOICE[i].duration;
    if (t >= a && t < a + d) { const env = MOUTH[i]; return env[Math.min(env.length - 1, Math.floor((t - a) * 30))] ?? 0; }
  }
  return 0;
}

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40, tint: '#fff2e2', backdrop: ['#0c1020', '#141a30'], envIntensity: 0.6, hemi: ['#ffe6c8', '#5a5048', 0.5],
  key: { color: '#ffbf80', intensity: 2.6, position: [40, 12, 30] }, shadow: 40,
  lens: { focus: 10, aperture: 0.00006, maxblur: 0.004 }, bloom: [0.08, 0.4, 1.3],
  film: { grain: 0.025, vignette: 0.26, aberration: 0.0006, warmth: 0.06, saturation: 1.12, contrast: 1.08 }, softShadows: true,
});
scene.add(light.target);
camera.far = 1500;
const hemi = scene.children.find((o) => o.isHemisphereLight);
// Golden hour, the sun low behind the camera (no glare); and a moonlit night.
const SKY = makeSky(renderer, { elevation: 7, azimuth: 75, turbidity: 4, rayleigh: 2.2, mie: 0.006, cover: 0.3, seed: 31 });
const NIGHT = makeSky(renderer, { elevation: 1, azimuth: 75, turbidity: 3, rayleigh: 2.6, mie: 0.004, cover: 0.25, seed: 31, dark: 0.75 });
const BLOOM = composer.passes.find((p) => p.constructor.name === 'UnrealBloomPass');

/* ---------------------------------------------------------------- the world --- */

const bridge = buildBridge(); scene.add(bridge);
bridge.era('modern'); bridge.build(1); bridge.walk(1); bridge.closed(0); bridge.gate(0);
// The model's painted cloud cards glare (and glow at night): the sky has its own clouds.
bridge.traverse((o) => { if (o.isSprite) o.visible = false; });
const ship = buildShip('tall'); scene.add(ship);
const barge = buildShip('barge'); scene.add(barge);
const COLOURS = ['#d8262a', '#2a6ad8', '#f2f2ee', '#2e2e2e', '#f2b818', '#3a9a5a', '#8a8e94', '#6a2a8a'];
const queue = [];
for (const side of [-1, 1]) for (const lane of [-1, 1]) for (let n = 0; n < 8; n++) {
  const c = buildHatch(COLOURS[(n * 3 + lane + side * 3 + 8) % COLOURS.length]); scene.add(c);
  c.position.set(lane * ROAD_W / 4, 0, side * (TOWER_Z + 6 + n * 2.6)); c.rotation.y = side > 0 ? Math.PI : 0;
  queue.push(c);
}
const ollie = buildOllie(); ollie.scale.setScalar(0.36); scene.add(ollie);
const OLLIE_AT = V(16, 0, SHORE_Z + 5);
// Away from the bridge, through Ollie: cameras facing him stand on this side, so the bridge is behind him.
const AWAY = OLLIE_AT.clone().setY(0).normalize();
const FACE_CAM = (d, h, side = 0) => { const p = OLLIE_AT.clone().addScaledVector(AWAY, d); p.x += side; p.y = h; return p; };
const TO_BRIDGE = Math.atan2(-AWAY.x, -AWAY.z), TO_CAM = Math.atan2(AWAY.x, AWAY.z);
// Engineers in hi-vis with torches, on a ladder up the south tower's inner face by the hinge.
const engineers = [0, 1].map((j) => { const d = cap(person({ shirt: '#d8f02a', tie: '#ff8a1e', skin: ['#e8b48f', '#9b6845'][j], hair: '#2b1d14', trousers: '#2a3040' }), '#ffd21e'); scene.add(d); return d; });
const torches = engineers.map(() => { const l = new THREE.SpotLight('#fff2d0', 0, 9, 0.5, 0.6, 1.5); scene.add(l, l.target); return l; });
const ladder = new THREE.Group(); {
  const m = new THREE.MeshStandardMaterial({ color: '#b8bcc2', roughness: 0.4, metalness: 0.7 });
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5, 8), m); r.position.set(s * 0.25, 2.5, 0); ladder.add(r); }
  for (let y = 0.2; y < 5; y += 0.35) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6).rotateZ(Math.PI / 2), m); r.position.set(0, y, 0); ladder.add(r); }
  // On the tower's river face (north of the hinge), beside the raised arm.
  ladder.position.set(3.85, -1.2, HINGE - 0.35); scene.add(ladder);
}
// Every lamp, lit window and car light, to brighten as night falls; Ollie's street lamp.
const lamps = []; scene.traverse((o) => { if (o.isMesh && o.material && o.material.emissiveIntensity > 0 && !lamps.includes(o.material)) lamps.push(o.material); });
const lampLight = new THREE.PointLight('#ffd8a0', 0, 4, 2); scene.add(lampLight);

/** 0 golden hour .. 1 night. */
function sky(n) {
  const s = n < 0.5 ? SKY : NIGHT;
  scene.background = s.background; scene.environment = s.environment;
  scene.backgroundIntensity = lerp(0.42, 0.42, n); scene.environmentIntensity = lerp(0.42, 0.34, n);
  light.color.set(n < 0.5 ? '#ffbf80' : '#9ab4e8'); light.intensity = lerp(2.6, 1.2, n); hemi.intensity = lerp(0.5, 0.42, n);
  scene.fog = new THREE.Fog(n < 0.5 ? '#e8b890' : '#1a2238', 160, 600);
  if (BLOOM) { BLOOM.strength = lerp(0.06, 0.3, n); BLOOM.threshold = lerp(1.4, 1.0, n); }
  lamps.forEach((m) => { m.emissiveIntensity = lerp(0.4, 2.4, n); });
  lampLight.intensity = lerp(0, 1.6, n);
}

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** A drifting shot of `target`: from `dist` away, `h` up, at azimuth `az` (0 from +z), swinging by `swing`. */
function orbit(target, u, { dist = 10, h = 2, az = 0.3, swing = 0.1, push = 0.06, ly = 1, fov = 40 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half) {
  if (camera.near !== 0.02) { camera.near = 0.02; camera.updateProjectionMatrix(); }
  light.target.position.copy(center); light.position.copy(center).add(V(40, 12, 30));
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 300 }); cam.updateProjectionMatrix(); }
}
// The river-side view of the whole bridge, from the east, the sun behind.
const WIDE = (u, o = {}) => orbit(V(0, 8, 0), u, { dist: 56, h: -2, az: 1.22, swing: 0.07, ly: 0, fov: 42, ...o });

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  const creak = (t, g = 0.09, dur = 0.8) => say(t, 'creak', g, { dur, pitch: 0.55 });
  say(0.02, 'pop', 0.08, { pitch: 1.2 }); problem(at(0, 1) + 0.05); creak(at(0, 1) + 0.1);
  say(at(1) + 0.3, 'pop', 0.06, { pitch: 1.3 }); say(at(1, 1) + 0.6, 'pop', 0.07, { pitch: 1.5 }); fix(at(1, 2) + 0.1); say(at(1, 2) + 0.2, 'kaching', 0.06);
  for (let k = 0; k < 4; k++) creak(at(2) + k * 0.45, 0.05, 0.35); say(at(2, 1) + 0.3, 'pop', 0.09, { pitch: 1.2 }); say(at(2, 1) + 0.34, 'chime', 0.05, { pitch: 2093 });
  say(at(3) + 0.3, 'honk', 0.04, { pitch: 0.6 }); creak(at(3, 1) + 0.1, 0.1, 1.2); problem(at(3, 2) + 0.05);
  say(at(4) + 0.2, 'clack', 0.06, { pitch: 1.2 }); for (const k of [1, 2]) { say(at(4, k) + 0.05, 'pop', 0.08, { pitch: 1 + k * 0.1 }); for (let j = 0; j < 4; j++) say(at(4, k) + 0.1 + j * 0.12, 'tick', 0.045); }
  for (let k = 0; k < 5; k++) say(at(5) + 0.2 + k * 0.42, 'honk', 0.04, { pitch: 0.8 + (k % 3) * 0.15 });
  say(at(6) + 0.05, 'pop', 0.08, { pitch: 1.3 }); creak(at(6, 1) + 0.1, 0.1, 1.4); fix(at(6, 1) + 1.5);
  say(at(7) + 0.1, 'pop', 0.06, { pitch: 1.4 }); problem(at(7, 1) + 0.6); say(at(7, 2) + 0.2, 'boing', 0.05, { pitch: 1.2 }); say(at(7, 2) + 0.4, 'trombone', 0.04);
  for (let k = 0; k < 3; k++) creak(at(8) + 0.3 + k * 0.5, 0.05, 0.3); fix(at(8, 1) + 1.0);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// A gold label that pops in on the word (not captions): "9 m", "FREE!", "850 a year", the clock.
const tag = el({ left: '0', right: '0', top: '330px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', fontSize: '96px', color: '#16131f', transformOrigin: '50% 50%' });
const tagInner = el({ position: 'relative', display: 'inline-block', padding: '14px 40px', borderRadius: '40px', background: '#ffcf33', boxShadow: '0 10px 0 #b8860b, 0 18px 40px rgba(0,0,0,.35)' }, tag);
function label(text, q) { tag.style.opacity = q > 0.01 ? '1' : '0'; tag.style.transform = `scale(${Math.max(0.01, q)})`; tagInner.innerHTML = text; tag.style.fontSize = text.length > 14 ? '62px' : '96px'; tag.style.whiteSpace = 'nowrap'; }
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:76px">Tower Bridge</span><br><span style="color:#ffe14a;font-size:112px">got stuck</span><br><span style="font-size:80px">open 😳</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 1.2 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 1 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  bridge.flow(t);
  ollie.visible = false; ollie.rest(); ollie.rotation.set(0, 0, 0);
  engineers.forEach((d) => { d.visible = false; }); torches.forEach((l) => { l.intensity = 0; });
  barge.visible = false; ship.visible = false;
  let open = 1.42, shipX = 90, night = 0, v, centre = V(0, 4, 0), half = 40, shake = 0, lbl = ['', 0];
  const talking = () => mouthAt(t) * 1.25;
  const ollieFace = (m, d = 1.05, side = -0.08, h = 0.6, fov = 36) => {
    ollie.visible = true; ollie.position.copy(OLLIE_AT); ollie.rotation.y = TO_CAM; ollie.face(m); ollie.talk(talking());
    ollie.blink((t % 3.4) > 3.27 ? 0.9 : 0);
    lampLight.position.copy(OLLIE_AT).add(V(0.4, 1.1, 0.6));
    centre = OLLIE_AT.clone(); half = 6;
    const c = FACE_CAM(d - 0.12 * u, h, side);
    v = [c.x, c.y, c.z, OLLIE_AT.x - 0.05, 0.56, OLLIE_AT.z, fov];
  };
  const presenting = () => { const a = ollie.arms[0]; a.shoulder.rotation.set(-0.45, 0, a.sx * 2.1); a.elbow.rotation.set(0, 0, 0); a.hand.rotation.set(0, 0, 0); };

  if (i === 0) {
    if (k === 0) { ollieFace('excited'); presenting(); }
    else v = WIDE(u);
  } else if (i === 1) {
    if (k === 0) {
      // Over his shoulder, umbrella up at the arms.
      ollieFace('excited'); ollie.rotation.y = TO_BRIDGE; ollie.point(1, 0.75); ollie.look(0, 0.5);
      centre = V(8, 4, 24); half = 40;
      const c = FACE_CAM(1.5 + 0.2 * u, 0.72, 0); v = [c.x, c.y, c.z, 0, 4, 0, 44];
    } else if (k === 1) {
      // A sailing barge comes up; its mast is over 9 metres; the arms rise for it.
      barge.visible = true; barge.position.set(lerp(-40, -16, smooth(u)), -3.6, 0); barge.rotation.y = Math.PI / 2; barge.sway(t);
      open = 1.42 * smooth(clamp(prog(t, beat.a + 0.6, beat.b)));
      lbl = ['9 m tall ⛵', pop(t, beat.a + 0.35)];
      v = WIDE(u, { az: 1.3, dist: 50 });
    } else {
      // "For free!" Ollie grins at you.
      ollieFace('grin', 0.95, 0.05); ollie.explain(0.9, t);
      lbl = ['FREE! 💸', pop(t, beat.a + 0.05)];
    }
  } else if (i === 2) {
    // Day or night, up and down: a time-lapse of lifts, and the count.
    const cycle = (t - at(2)) * 1.6;
    open = 1.42 * (0.5 - 0.5 * Math.cos(cycle * Math.PI * 2));
    night = k === 0 ? (Math.floor((t - at(2)) / 0.55) % 2) : 0;
    lbl = k === 1 ? ['850 a year! 🌉', pop(t, beat.a + 0.1)] : ['', 0];
    v = WIDE(u, { az: k ? 1.1 : 1.3, dist: k ? 60 : 52, h: k ? 2 : -2 });
  } else if (i === 3) {
    if (k === 0) {
      open = 0; ship.visible = true; ship.position.set(lerp(-70, -28, smooth(u)), -3.6, 0); ship.rotation.y = Math.PI / 2; ship.sway(t);
      v = orbit(V(-24, 4, 0), u, { dist: 40, h: 0, az: 1.35, swing: 0.08, ly: 2, fov: 42 });
    } else if (k === 1) {
      ship.visible = true; ship.position.set(lerp(-28, 2, smooth(u)), -3.6, 0); ship.rotation.y = Math.PI / 2; ship.sway(t);
      open = 1.42 * smooth(clamp(prog(t, beat.a, beat.a + 1.6))); shake = 0.02;
      v = orbit(V(0, 9, 4), u, { dist: 30, h: -3, az: 1.3, swing: -0.08, ly: 2, fov: 46 });
    } else {
      // "…they won't come down!" Ollie, shocked, hands to his head.
      const g = smooth(clamp(prog(t, beat.a + 0.2, beat.a + 0.5)));
      ollieFace(g > 0.5 ? 'wow' : 'excited', 1.2, -0.25); ollie.shock(g);
    }
  } else if (i === 4) {
    night = k === 0 ? 0.15 : k === 1 ? 0.3 : k === 2 ? 0.55 : 0.6 + 0.4 * smooth(u);
    if (k === 0) {
      // Engineers climb the ladder by the hinge, torches on.
      engineers.forEach((d, j) => {
        d.visible = true; const y = lerp(-1.0, 2.2, clamp(u * 1.1 - j * 0.25));
        d.position.set(3.85, y, HINGE - 0.55); d.rotation.y = 0;
        d.legs.forEach((l, n) => { l.rotation.x = Math.sin(t * 6 + n * Math.PI + j) * 0.4; });
        d.arms.forEach(({ shoulder }, n) => { shoulder.rotation.x = -2.6 + Math.sin(t * 6 + n * Math.PI + j) * 0.3; });
      });
      v = orbit(V(3.85, 1.2, HINGE - 0.6), u, { dist: 6.5, h: 0.8, az: 2.45, swing: -0.15, ly: 0.6, fov: 44 });
      centre = V(4, 1, HINGE); half = 8;
    } else {
      // The clock: one hour, five hours; the sky going down; and night falls on the bridge, still open.
      lbl = k === 1 ? ['⏰ 1 hour', pop(t, beat.a + 0.05)] : k === 2 ? ['⏰ 5 hours', pop(t, beat.a + 0.05)] : ['', 0];
      v = WIDE(u, { az: k === 3 ? 1.05 : 1.25 + k * 0.03, dist: 54 + k * 2 });
    }
  } else if (i === 5) {
    // The queue at night, headlights both ways; Ollie stuck in it, arms folded.
    night = 1;
    ollie.visible = true; ollie.position.set(0, 0, 32.4); ollie.rotation.y = 0.6; ollie.face('flat'); ollie.talk(talking()); ollie.shrug(0.6);
    lampLight.position.set(0.5, 1.0, 33.2); lampLight.intensity = 2.2;
    v = orbit(V(0, 0.35, 32.0), u, { dist: 4.2, h: 0.75, az: 0.55, swing: -0.15, ly: 0.2, fov: 46 });
    centre = V(0, 0, 28); half = 12;
  } else if (i === 6) {
    night = 1;
    if (k === 0) { lbl = ['⏰ 12 hours!', pop(t, beat.a + 0.05)]; v = WIDE(u, { dist: 58, az: 1.18 }); }
    else { open = 1.42 * (1 - smooth(clamp(prog(t, beat.a + 0.1, beat.b - 0.2)))); v = orbit(V(0, 6, 0), u, { dist: 40, h: 0, az: 1.25, swing: -0.06, ly: 1, fov: 42 }); }
  } else if (i === 7) {
    if (k === 0) { ollieFace('smile', 0.85, 0.02); ollie.explain(1, t); ollie.head.rotation.z = 0.12; night = 0; }
    else if (k === 1) {
      // The summer before: daylight, a smaller boat, the bridge stuck again.
      night = 0; open = 1.42; barge.visible = true; barge.position.set(lerp(6, 22, u), -3.6, 0); barge.rotation.y = Math.PI / 2; barge.sway(t);
      lbl = ['…the summer before 🙄', pop(t, beat.a + 0.1)];
      v = WIDE(u, { az: 1.3, dist: 52 });
    } else { ollieFace('grin', 1.0, -0.1); ollie.laugh(t, 1); ollie.shrug(0.7); lbl = ['2 summers in a row! 😂', pop(t, beat.a + 0.05)]; }
  } else {
    night = 1;
    if (k === 0 && t < END) {
      // "…just waving at everyone": the arms bob up and down like a wave.
      open = 1.1 + 0.3 * Math.sin((t - at(8)) * 5);
      v = WIDE(u, { dist: 54, az: 1.2 });
    } else {
      // "Would you wait, or swim?" Ollie asks you, then laughs and waves back at the bridge.
      ollieFace(t > END - 0.3 ? 'grin' : 'excited', 1.0, -0.08); ollie.explain(1, t);
      if (t > END - 0.2) { ollie.laugh(t, 1); const w = ollie.arms[0]; w.shoulder.rotation.set(-0.2, 0, w.sx * 2.6); w.elbow.rotation.set(0, 0, w.sx * (0.3 + 0.35 * Math.sin(t * 12))); }
    }
  }

  if (coverStill) {
    // The cover: the bridge stuck wide open at golden hour, room above for the headline.
    night = 0; open = 1.42; v = WIDE(0.5, { dist: 74, h: 2, ly: 10 });
  }
  sky(night);
  bridge.open(open);
  if (!ship.visible) ship.position.set(90, -3.6, 0);
  // Torches at night on the climbing engineers.
  engineers.forEach((d, j) => { if (d.visible) { torches[j].intensity = 2; torches[j].position.copy(d.position).add(V(0, 0.6, -0.2)); torches[j].target.position.copy(d.position).add(V(0, 1.5, 1.5)); } });
  frameLight(centre, half);
  aim(v, t, shake);

  // No captions: the voice carries the story. Gold labels pop on their words.
  label(...lbl);
  if (coverStill) label('', 0);
  headline.style.opacity = coverStill ? '1' : '0';
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'upbeat', seed: 2021, level: 0.26, warm: true, scenes: [{ start: 0, end: at(3, 2), kind: 'hero' }, { start: at(3, 2), end: at(6, 1), kind: 'device' }, { start: at(6, 1), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
