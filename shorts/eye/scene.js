/*
 * The London Eye was built lying down in the river: told the Wobbly Bridge's way in a toy London, in the Tower
 * Ravens' voice-first style (no captions, never silent, a camera that never stops). One shot a line:
 *
 *   0  hook: low over the Thames to the wheel lying flat on its platforms, then up to see it whole
 *   1  barges bring it up the Thames in pieces; laid flat, the rim goes together
 *   2  the hinge, the cables taut: "stand it up"            7  nobody could ride it: the rope across the platform
 *   3  first try: a cable lets go, the wheel drops back      8  a mechanic under a capsule; then spring, and people
 *   4  a month later: rising, slowly                        9  five years: days and nights going by
 *   5  all weekend; upright at 2:27 in the night, the clock 10  capsules 11, 12... 14: no 13
 *   6  New Year's Eve: fireworks, the laser, Concorde       11  it never stops: someone steps on as it moves
 *                                                           12  golden hour round the wheel; the question
 *
 * Facts are in script.js; the wheel and its things are world.js; Westminster is the Big Ben Short's.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { HINGE, R, WATER_Y, YAW, glowMap, buildBarge, buildConcorde, buildEye, buildFireworks, buildLaser, buildPlatform, buildPlatforms, nightSky } from './world.js';
import { FACE_Y, TW, buildTower, buildWestminster } from './westminster.js';
import { buildDad } from './crowd.js';
import { buildWalkers } from './street.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Beats where a joke lands; they are filled with the place's sound, never silent.
const clock = timeline(VOICE, { lead: 0.12, gap: 0.25, pauses: { 0: 0.3, 2: 0.4, 3: 0.5, 5: 0.5, 6: 0.4, 7: 0.6, 9: 0.5, 10: 0.4 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.5) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.1 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  aerial: C(0, 2) - 0.1, flat: C(1, 3) - 0.1, loose: C(3, 1) + 0.3, slowly: C(4, 1), night: C(5, 1) - 0.1, upright: C(5, 2) + 0.6,
  laser: C(6, 2), concorde: C(6, 3) - 0.2, spring: C(8, 2) - 0.1, n12: C(10, 0), n14: C(10, 2), step: C(11, 1),
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 44,
  tint: '#eef3fa',
  backdrop: ['#4f8fdf', '#8dbcef', '#e2ecf3'],
  envIntensity: 0.55,
  hemi: ['#e4eeff', '#8f8f7a', 0.6],
  key: { color: '#fff0da', intensity: 2.4, position: [-25, 45, -30] },
  shadow: 40,
  lens: { focus: 30, aperture: 0.00008, maxblur: 0.003 },
  bloom: [0.12, 0.4, 1.0],
});
scene.fog = new THREE.Fog('#d4e2ee', 160, 600);
scene.add(light.target);
const SUN = light.position.clone(), SUN_COLOUR = light.color.clone(), GOLDEN = new THREE.Color('#ffc58a');
const DAY_SKY = scene.background, NIGHT_SKY = nightSky(), FOG_DAY = new THREE.Color('#d4e2ee'), FOG_NIGHT = new THREE.Color('#0d1838');
const hemi = scene.children.find((o) => o.isHemisphereLight);
camera.far = 1500;

const westminster = buildWestminster();
const tower = buildTower();
const eye = buildEye();
const platforms = buildPlatforms();
const platform = buildPlatform();
const barges = [buildBarge(), buildBarge(), buildBarge()];
const fireworks = buildFireworks(V(30, 0, 70));
const concorde = buildConcorde();
const laser = buildLaser(V(TW / 2 + 1, FACE_Y - 6, 3), eye.hubAt().clone().setY(20));
scene.add(westminster, tower, eye, platforms, platform, ...barges, fireworks, concorde, laser);
// A light on the clock face, for the night it stood up at 2:27.
const faceLight = new THREE.PointLight('#fff2c8', 0, 12, 1.5); faceLight.position.set(0, FACE_Y, TW / 2 + 3); scene.add(faceLight);
// The wheel's own glow at night.
const hubLight = new THREE.PointLight('#9cc4ff', 0, 90, 1.1); scene.add(hubLight);

/** A builder in hi-vis and a white hard hat (the Wobbly Bridge's dad). */
function builder(vest = '#d8f02a') {
  const d = buildDad();
  d.dress(vest, '#ff8a1a');
  const hat = new THREE.MeshStandardMaterial({ color: '#f6f6f2', roughness: 0.35 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.086, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), hat); dome.position.y = 0.02;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24), hat); brim.position.set(0, 0.022, 0.012);
  d.head.add(dome, brim);
  return d;
}
const crew = [builder('#d8f02a'), builder('#ffb21f'), builder('#d8f02a')];
const mechanic = builder('#ffb21f');
const rider = buildDad(); rider.dress('#e63946', '#1d3557');
scene.add(...crew, mechanic, rider);
// People on the South Bank, and a queue at the platform in spring.
const bank = buildWalkers(70, [126, 127.2, 128.4], 2000);
scene.add(bank.group);
const queue = Array.from({ length: 6 }, (_, k) => { const p = buildDad(); p.dress(['#457b9d', '#e9c46a', '#2a9d8f', '#f4a261', '#8d5bd6', '#e63946'][k], '#1d3557'); p.scale.setScalar(0.9); scene.add(p); return p; });
// Blossom trees at the foot, for March.
const blossom = new THREE.Group();
{
  const pink = [new THREE.MeshStandardMaterial({ color: '#f7b7c8', roughness: 0.8 }), new THREE.MeshStandardMaterial({ color: '#fbd3df', roughness: 0.8 })];
  for (const [dx, dz] of [[-3.8, 12], [3.8, 12.5], [-12, 8], [12, 9]]) {
    const p = V(dx, 0, dz).applyAxisAngle(V(0, 1, 0), YAW).add(V(HINGE.x, 0, HINGE.z));
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 2.4, 8), new THREE.MeshStandardMaterial({ color: '#6a5038' })); trunk.position.set(p.x, 1.2, p.z); blossom.add(trunk);
    for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), pink[k % 2]); b.position.set(p.x + Math.sin(k * 2) * 0.9, 2.8 + (k % 3) * 0.4, p.z + Math.cos(k * 2) * 0.9); b.castShadow = true; blossom.add(b); }
  }
  scene.add(blossom);
}
// The cable that lets go on the first try: a loose end whipping about.
const loose = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), new THREE.MeshStandardMaterial({ color: '#cfd6dc', metalness: 0.6, roughness: 0.35 }));
scene.add(loose);
// A spanner and sparks for the mechanic.
const SPARK = glowMap();
const sparks = Array.from({ length: 18 }, (_, k) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: SPARK, color: '#ffd27a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.userData.a = k * 2.4; scene.add(s); return s; });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 44], t = 0) {
  camera.position.set(px + Math.sin(t * 0.9) * 0.05, py + Math.sin(t * 1.1 + 1) * 0.04, pz + Math.cos(t * 0.7) * 0.05);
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
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, far: 200 }); cam.updateProjectionMatrix(); }
}
/** Linear between two views over [a, b]: the camera keeps moving at one speed and never settles. */
const track = (t, a, b, from, to) => mix(from, to, clamp(prog(t, a, b)));
const orbit = (t, a, b, c, r, h, a0, a1, lift = 0, fov = 44) => { const ang = lerp(a0, a1, clamp(prog(t, a, b))); return [c.x + Math.cos(ang) * r, c.y + h, c.z + Math.sin(ang) * r, c.x, c.y + lift, c.z, fov]; };
// Directions in the wheel's frame: along its plane (ALONG), and out of its front towards the river (FRONT).
const ALONG = V(Math.cos(YAW), 0, -Math.sin(YAW)), FRONT = V(-Math.sin(YAW), 0, -Math.cos(YAW));
const W = (along, up, front) => HINGE.clone().addScaledVector(ALONG, along).addScaledVector(FRONT, front).add(V(0, up, 0));
const at = (p, q, fov = 44) => [p.x, p.y, p.z, q.x, q.y, q.z, fov];

/** Day, night or between: sky, fog, sun and the wheel's glow. */
function lighting(night, golden = 0) {
  scene.background = night > 0.5 ? NIGHT_SKY : DAY_SKY;
  scene.fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, night);
  light.color.copy(SUN_COLOUR).lerp(GOLDEN, golden).lerp(new THREE.Color('#8fa8ff'), night);
  light.intensity = lerp(2.4, 0.35, night);
  hemi.intensity = lerp(0.6, 0.12, night);
  eye.glow(night * 0.6);
  hubLight.position.copy(eye.hubAt()).addScaledVector(FRONT, 6); hubLight.intensity = night * 900;
  faceLight.intensity = night * 6;
}

/* --------------------------------------------------------------- the sound --- */

// The voice on top; under it the river and the city, never silent; a sound for each bit of action.
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const span = (a, b, kind, gain, more = {}) => { if (b > a) say(a, kind, gain, { dur: b - a, ...more }); };
  const day = [[0, T.night], [CUT[7] + 0.01, DURATION]];
  // The river and the city by day: water at the wall, wind, gulls far off, people, now and then traffic.
  span(0, DURATION, 'water', 0.05);
  for (const [a, b] of day) { span(a, b, 'wind', 0.04); span(a, b, 'birds', 0.03, { density: 1.2 }); span(a, b, 'crowd', 0.03); }
  span(T.night, CUT[7], 'wind', 0.03);
  // The hook: a tug's engine as we skim the water.
  span(0, CUT[1], 'engine', 0.05, { pitch: 0.7 }); say(0.0, 'whoosh', 0.12, { dur: 0.8 });
  // Barges up the river; building: clanks and a rivet gun.
  span(CUT[1], T.flat, 'engine', 0.06, { pitch: 0.6 }); say(CUT[1] + 0.3, 'honk', 0.06, { dur: 0.5, pitch: 0.6 });
  for (let k = 0; k < 10; k++) say(T.flat + k * 0.28, 'clack', 0.07, { pitch: 0.7 + (k % 3) * 0.1 });
  // Stand it up: the cables tighten.
  say(CUT[2] + 0.2, 'creak', 0.14, { dur: 1.2, pitch: 0.5 });
  // First try: a strain, the snap, the wheel thumping back down.
  say(CUT[3] + 0.2, 'creak', 0.12, { dur: 1.0, pitch: 0.45 });
  say(T.loose, 'clack', 0.14, { pitch: 0.5 }); say(T.loose + 0.02, 'whoosh', 0.14, { dur: 0.35 });
  say(T.loose + 0.6, 'thud', 0.14, { pitch: 0.45 });
  say(E(3) + 0.05, 'trombone', 0.16, { pitch: 0.85 });
  // Slowly up: the long groan of the jacks, ticking.
  span(CUT[4], T.night, 'creak', 0.07, { pitch: 0.4 });
  for (let at = CUT[4]; at < T.night; at += 0.7) say(at, 'click', 0.05, { pitch: 0.6 });
  // Night: quiet, the last clunk upright at 2:27, and the bell across the river.
  say(T.upright, 'thud', 0.14, { pitch: 0.5 });
  say(E(5) + 0.05, 'mallet', 0.16, { pitch: 165 });
  // New Year's Eve: fireworks, a cheer, the laser's hum, Concorde's roar.
  for (let k = 0; k < 9; k++) { say(CUT[6] + 0.2 + k * 0.45, 'pop', 0.08, { pitch: 0.6 }); say(CUT[6] + 0.25 + k * 0.45, 'rustle', 0.05, { dur: 0.3 }); }
  span(CUT[6], CUT[7], 'crowd', 0.06);
  say(T.laser, 'whine', 0.05, { dur: 0.8, pitch: 2 });
  say(T.concorde, 'jet', 0.12, { dur: 1.6 });
  // Nobody can ride it: the rope, a sad note.
  say(E(7) + 0.05, 'boing', 0.14, { pitch: 0.7 });
  // The mechanic; spring.
  for (let k = 0; k < 6; k++) say(CUT[8] + 0.2 + k * 0.22, 'clack', 0.06, { pitch: 1.4 });
  say(T.spring, 'chime', 0.08, { pitch: 1568 });
  // Five years: days and nights going by.
  for (let k = 0; k < 5; k++) say(CUT[9] + 0.2 + k * 0.5, 'whoosh', 0.05, { dur: 0.4 });
  // The capsules gliding past; the missing number.
  span(CUT[10], END, 'fan', 0.035, { pitch: 0.5 });
  say(T.n14 + 0.05, 'pop', 0.08, { pitch: 1.4 });
  // Stepping on.
  say(T.step + 0.3, 'thud', 0.08, { pitch: 1.6 }); say(T.step + 0.6, 'thud', 0.07, { pitch: 1.7 });
  say(END + 0.05, 'chime', 0.1, { pitch: 2093 });
  const LASTS = { thud: 0.15, clack: 0.06, mallet: 0.4, boing: 0.4, pop: 0.06, chime: 0.35, trombone: 2.6 };
  const speaking = LINES.map((_, i) => (i === QUESTION.line ? [ASK, ASK + VOICE[i].duration] : [starts[i], E(i)]));
  for (const e of sounds) {
    const end = e.t + (e.dur ?? LASTS[e.kind] ?? 0.3);
    if (e.gain > 0.14 && speaking.some(([a, b]) => Math.min(end, b - 0.05) - Math.max(e.t, a + 0.05) > 0)) e.gain = 0.14;
  }
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', RED = '#ff6f61';
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:70px">The London Eye was built</span><br><span style="color:${YELLOW}">lying down</span> in the <span style="color:${RED}">river</span> 🎡`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

const HUB_UP = HINGE.clone().add(V(0, R, 0));
/** The hub when the wheel lies flat on the river. */
const HUB_FLAT = HINGE.clone().addScaledVector(V(-Math.sin(YAW), 0, -Math.cos(YAW)), R);
/** Where on the wheel's turn capsule k (0-based, of 32) is at the bottom. */
const bottomFor = (k) => -k * (Math.PI * 2 / 32);

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.3 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 12 : shotAt(t);
  westminster.flow(t);
  tower.set(10, 10);
  lighting(0);
  eye.visible = true; eye.lift(1); eye.turn(t * 0.02); eye.capsules(true); eye.build(1);
  eye.stays.forEach((s) => { s.visible = true; });
  platforms.visible = false; platform.rope.visible = false;
  barges.forEach((b) => { b.visible = false; });
  fireworks.show(t, false); concorde.visible = laser.visible = false;
  crew.forEach((c) => { c.visible = false; c.dance(t, 0); c.shock(0); });
  mechanic.visible = rider.visible = false; queue.forEach((q) => { q.visible = false; });
  blossom.visible = false; loose.visible = false; sparks.forEach((s) => { s.visible = false; });
  bank.group.visible = true; bank.update(t, { offset: V(40, 0, 0), clipX: 60 });
  let view;

  if (shot <= 3) { eye.capsules(false); platforms.visible = true; }
  if (shot === 0) {
    // Low over the water to the wheel lying flat; then up to see the whole of it on the river, Big Ben behind.
    eye.lift(0);
    // From behind it on the South Bank, craning up: the wheel flat on the river, Westminster and Big Ben beyond.
    view = coverStill ? [52, 40, 165, 26, 4, 75, 50] : track(t, 0, CUT[1], [44, 12, 140, 29, 2, 88, 50], [52, 40, 165, 26, 4, 75, 50]);
    frameLight(HUB_FLAT, 36, 0.3);
  } else if (shot === 1) {
    if (t < T.flat) {
      // Barges carry the pieces up the Thames, past Westminster.
      eye.visible = false; platforms.visible = true;
      barges.forEach((b, k) => { b.visible = true; const p = clamp(prog(t, CUT[1] - 2, T.flat + 1)); b.position.set(-70 + p * 60 + k * 18, WATER_Y + 0.7, 70 - k * 9); b.rotation.y = 0; });
      const B = barges[1].position;
      const q = clamp(prog(t, CUT[1], T.flat));
      view = [B.x - 8 + q * 12, 3.5 - q * 1.2, B.z - 13 + q * 2, B.x + 3, 1.5, B.z, 44];
      frameLight(B, 20, 0.3);
    } else {
      // Laid flat on the platforms, the rim goes together, piece by piece.
      eye.lift(0); eye.build(clamp(prog(t, T.flat, CUT[2] - 0.2)));
      eye.stays.forEach((s) => { s.visible = false; });
      view = track(t, T.flat, CUT[2], [62, 46, 150, HUB_FLAT.x, 2, HUB_FLAT.z, 50], [50, 52, 158, HUB_FLAT.x, 2, HUB_FLAT.z, 50]);
      frameLight(HUB_FLAT, 36, 0.3);
    }
  } else if (shot === 2 || shot === 3) {
    // The hinge at the foot, the cables taut. First try: it lifts a hair, a cable lets go, it drops back.
    let up = 0;
    if (shot === 3) { const rise = clamp(prog(t, CUT[3], T.loose)) * 0.035; const fall = clamp(prog(t, T.loose + 0.2, T.loose + 0.6)); up = rise * (1 - fall); }
    eye.lift(up);
    crew.forEach((c, k) => { c.visible = true; const p = W(-5 + k * 1.6, 0, -6 - k * 0.6); c.position.set(p.x, 0, p.z); c.rotation.y = YAW + Math.PI; c.shock(shot === 3 && t > T.loose ? clamp(prog(t, T.loose, T.loose + 0.2)) : 0); });
    if (shot === 3 && t > T.loose) {
      // One backstay lets go: its end flails.
      eye.stays[0].visible = false;
      const anchor = eye.stays[1].position.clone();
      const end = W(-5, 6 + Math.sin(t * 22) * 1.5, -12 + Math.cos(t * 17) * 2);
      loose.visible = true; const d = end.clone().sub(anchor); loose.position.copy(anchor).addScaledVector(d, 0.5); loose.scale.set(1, d.length(), 1); loose.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    }
    view = shot === 2 ? track(t, CUT[2], CUT[3], at(HUB_FLAT.clone().addScaledVector(ALONG, 44).addScaledVector(FRONT, -22).add(V(0, 30, 0)), HUB_FLAT, 50), at(HUB_FLAT.clone().addScaledVector(ALONG, 40).addScaledVector(FRONT, -26).add(V(0, 28, 0)), HUB_FLAT, 50))
      : track(t, CUT[3], CUT[4], at(W(-7, 3.2, -16), W(0, 4, 12), 48), at(W(-9, 3.8, -18), W(0, 5, 12), 48));
    frameLight(W(0, 0, 0), 30, 0.3);
  } else if (shot === 4 || (shot === 5 && t < T.night)) {
    // Rising: slowly, the camera circling.
    const up = shot === 4 ? lerp(0.05, 0.42, clamp(prog(t, CUT[4], CUT[5]))) : lerp(0.42, 0.72, clamp(prog(t, CUT[5], T.night)));
    eye.lift(up); eye.capsules(false); platforms.visible = up < 0.3;
    const hub = eye.hubAt(), ang = lerp(Math.PI * 1.3, Math.PI * 1.45, clamp(prog(t, CUT[4], T.night)));
    view = [HINGE.x + Math.cos(ang) * 95, 30, HINGE.z + Math.sin(ang) * 95, hub.x, hub.y, hub.z, 54];
    frameLight(W(0, 10, 10), 40, 0.3);
  } else if (shot === 5) {
    // The middle of the night: upright at last, and across the river the clock says 2:27.
    lighting(1); tower.set(2, 27);
    eye.lift(lerp(0.72, 1, smooth(clamp(prog(t, T.night, T.upright))))); eye.capsules(false);
    const clockAt = C(5, 2) - 0.1;
    view = t < clockAt ? track(t, T.night, clockAt, at(V(20, 6, 40), V(36, 22, 112), 50), at(V(17, 7, 37), V(36, 24, 112), 50))
      : track(t, clockAt, CUT[6], [3.4, 21.2, 13, 0, FACE_Y, TW / 2, 40], [2.4, 21.8, 11, 0, FACE_Y, TW / 2, 40]);
    frameLight(t < clockAt ? W(0, 10, 10) : V(0, FACE_Y, 2), t < clockAt ? 40 : 8, 0.3);
  } else if (shot === 6) {
    // New Year's Eve: fireworks over the river, the laser across it, Concorde over the top.
    lighting(1);
    fireworks.show(t, true);
    laser.visible = t > T.laser - 0.2;
    const q = clamp(prog(t, T.concorde, CUT[7] + 0.5));
    concorde.visible = q > 0 && q < 1; concorde.position.set(-10 + q * 100, 60, 112); concorde.rotation.y = 0;
    view = track(t, CUT[6], CUT[7], at(V(10, 4, 30), V(36, 26, 110), 54), at(V(18, 5, 28), V(36, 30, 110), 54));
    frameLight(W(0, 10, 10), 40, 0.3);
  } else if (shot === 7) {
    // And nobody could ride it: the empty capsules sliding by, the rope across the platform.
    lighting(1); eye.glow(0.2); platform.rope.visible = true;
    crew[0].visible = true; const c = W(1.5, 0, -6); crew[0].position.set(c.x, 0.4, c.z); crew[0].rotation.y = YAW + Math.PI; crew[0].shock(0.3);
    view = track(t, CUT[7], CUT[8], at(W(-7, 1.5, -12), W(0, 1.3, -3), 50), at(W(-5, 1.6, -12.5), W(0, 1.3, -3), 50));
    frameLight(W(0, 1, -2), 10, 0.1);
  } else if (shot === 8) {
    if (t < T.spring) {
      // A mechanic under a capsule, spanner going, sparks.
      eye.turn(bottomFor(4)); const pod = eye.podAt(4);
      mechanic.visible = true; mechanic.position.set(pod.x, 0.42, pod.z).addScaledVector(FRONT, -1.25); mechanic.rotation.y = YAW + Math.PI;
      mechanic.arms[1].shoulder.rotation.x = -1.8 + Math.sin(t * 14) * 0.3;
      sparks.forEach((s) => { const life = (t * 3 + s.userData.a) % 1; s.visible = true; s.position.copy(pod).add(V(Math.cos(s.userData.a) * life * 0.8, -0.6 + life * 0.4 - life * life, Math.sin(s.userData.a) * life * 0.8)).addScaledVector(FRONT, 0.5); s.scale.setScalar(0.12 * (1 - life)); });
      view = track(t, CUT[8], T.spring, at(pod.clone().addScaledVector(FRONT, -5).addScaledVector(ALONG, -1.8).setY(1.5), pod.clone().addScaledVector(FRONT, -0.6).setY(0.9), 44), at(pod.clone().addScaledVector(FRONT, -4.4).addScaledVector(ALONG, 1.4).setY(1.4), pod.clone().addScaledVector(FRONT, -0.6).setY(0.9), 44));
      frameLight(pod, 6, 0.1);
    } else {
      // March: blossom, and the first people walking on.
      blossom.visible = true;
      queue.forEach((q, k) => { q.visible = true; const p = W(-6 + k * 0.9 + (t - T.spring) * 0.6, 0.42, -2.1); q.position.set(p.x, 0.42, p.z); q.rotation.y = YAW + Math.PI / 2; q.dance(t, 0); });
      view = track(t, T.spring, CUT[9], at(W(-2.5, 2.2, -16.5), W(0, 1.6, -4), 46), at(W(-1, 2.5, -17), W(0, 1.8, -4), 46));
      frameLight(W(0, 1, -2), 20, 0.1);
    }
  } else if (shot === 9) {
    // Only meant to stay five years: days and nights go by over it.
    const cycles = clamp(prog(t, CUT[9] + 0.2, CUT[10] - 0.3)) * 5;
    const night = cycles > 0 && cycles < 5 ? Math.max(0, Math.sin(cycles * Math.PI)) ** 2 : 0;
    lighting(night);
    view = orbit(t, CUT[9], CUT[10], HUB_UP.clone().setY(0), 95, 18, Math.PI * 1.45, Math.PI * 1.6, 22, 48);
    frameLight(W(0, 10, 10), 40, 0.3);
  } else if (shot === 10) {
    // Capsule 11, 12... and the next one is 14.
    // Stopping on each: 11, then 12, then (no 13) 14.
    // ...and the wheel still creeping on between them, because it never stops.
    const k = 9.9 + smooth(clamp(prog(t, C(10, 1) - 0.5, C(10, 1) + 0.3))) + smooth(clamp(prog(t, C(10, 2) - 0.5, C(10, 2) + 0.3))) + 0.25 * clamp(prog(t, CUT[10], CUT[11]));
    eye.turn(bottomFor(k));
    const B = W(0, 1.1, 0);
    view = track(t, CUT[10], CUT[11], at(B.clone().addScaledVector(FRONT, 6.4).addScaledVector(ALONG, -3.0).setY(0.9), B.clone().addScaledVector(ALONG, -0.4).setY(1.6), 44), at(B.clone().addScaledVector(FRONT, 5.4).addScaledVector(ALONG, -0.6).setY(1.2), B.clone().addScaledVector(ALONG, 0.2).setY(1.7), 44));
    frameLight(B, 8, 0.1);
  } else if (shot === 11) {
    // It never stops: a man steps into a capsule as it slides by.
    const k = lerp(12, 13, clamp(prog(t, CUT[11], END)));
    eye.turn(bottomFor(k));
    const pod = eye.podAt(13);
    rider.visible = true;
    const on = clamp(prog(t, T.step, T.step + 0.8));
    const from = pod.clone().addScaledVector(FRONT, -1.6).setY(0.42), into = pod.clone().setY(0.44);
    rider.position.copy(from).lerp(into, on); rider.rotation.y = YAW + Math.PI; rider.dance(t * (on > 0 && on < 1 ? 2 : 0.3), on > 0 && on < 1 ? 0.3 : 0);
    view = track(t, CUT[11], END, at(pod.clone().addScaledVector(FRONT, -6).addScaledVector(ALONG, -3).setY(1.6), pod.clone().addScaledVector(FRONT, -0.8).setY(0.9), 46), at(pod.clone().addScaledVector(FRONT, -5.2).addScaledVector(ALONG, -0.8).setY(1.7), pod.clone().addScaledVector(FRONT, -0.8).setY(0.9), 46));
    frameLight(W(0, 1, -2), 10, 0.1);
  } else {
    // Golden hour round the wheel, Big Ben across the river.
    lighting(0, 0.7);
    view = orbit(t, END, DURATION, HUB_UP.clone().setY(0), 110, 8, Math.PI * 1.36, Math.PI * 1.44, 24, 46);
    frameLight(W(0, 10, 10), 40, 0.3);
  }
  aim(view, t);

  headline.style.opacity = coverStill ? '1' : '0';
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
  music: { mood: 'calm', seed: 1999, level: 0.2, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[6], kind: 'device' }, { start: CUT[6], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'clear', sounds: 0.3 },
  info: { sfx: sounds.map((s) => [+s.t.toFixed(2), s.kind, s.gain]), speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
