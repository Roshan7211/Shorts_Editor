/*
 * Buckingham Palace has a secret door: a toy palace, in the voice-first style of the London Eye (no captions, never
 * silent, a camera that never stops). One shot a line:
 *
 *   0  hook: the palace front swings open like a doll's house, the rooms lit inside
 *   1  the White Drawing Room, guests; along the room to the great mirror
 *   2  close on the mirror; "push it": the mirror and cabinet swing open
 *   3  through it, down the passage behind
 *   4  the room from the far side: guests turn, shadows stretch out of the mirror, a corgi trots out
 *   5  the open palace: across its rooms; the bathrooms light up one after another
 *   6  the post office, the chapel, the cinema, the swimming pool, each in turn
 *   7  a corridor of clocks, pendulums swinging, one being wound
 *   8  the lake: bees round the hives on the island, the honey jar
 *   9  the front in scaffolding; a summer of days racing by; the pale new front
 *  10  golden hour, the flag; the question
 *
 * Facts are in script.js; the places are world.js; the people are the Wobbly Bridge's toys. No real person is shown.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { CLOCKS, LAKE, ROOM, buildClocks, buildCorgi, buildLake, buildPalace, buildRoom, dressGuard } from './world.js';
import { buildDad } from './crowd.js';
import { buildWalkers } from './street.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Beats where a line lands; filled with the place's sound, never silent.
const clock = timeline(VOICE, { lead: 0.12, gap: 0.37, pauses: { 0: 0.8, 1: 0.5, 2: 0.9, 3: 0.7, 4: 1.0, 5: 0.8, 6: 0.7, 7: 0.8, 8: 0.7, 9: 0.6 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.5) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.1 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  swing: C(2, 1) - 0.1, step: C(4, 3) - 0.2, baths: C(5, 2) - 0.1, post: C(6, 0), chapel: C(6, 1), cinema: C(6, 2), pool: C(6, 3),
  wind: C(7, 1), honey: C(8, 1), summer: C(9, 1) - 0.1, away: C(9, 2),
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 44,
  tint: '#eef3fa',
  backdrop: ['#4f8fdf', '#8dbcef', '#e2ecf3'],
  envIntensity: 0.6,
  hemi: ['#e4eeff', '#8f8f7a', 0.65],
  key: { color: '#fff0da', intensity: 2.4, position: [20, 45, 40] },
  shadow: 30,
  lens: { focus: 20, aperture: 0.00008, maxblur: 0.003 },
  bloom: [0.12, 0.4, 1.0],
});
scene.fog = new THREE.Fog('#d4e2ee', 160, 600);
scene.add(light.target);
const SUN = light.position.clone(), SUN_COLOUR = light.color.clone(), GOLDEN = new THREE.Color('#ffc58a');
const hemi = scene.children.find((o) => o.isHemisphereLight);
camera.far = 1500;

const palace = buildPalace();
const room = buildRoom();
const clocks = buildClocks();
const lake = buildLake();
scene.add(palace, room, clocks, lake);

// Guards in the sentry boxes; tourists at the railings; guests in the drawing room; a clockmaker; a corgi.
const guards = [-8, 8].map((x) => { const d = dressGuard(buildDad()); d.position.set(x, 0, 14.6); scene.add(d); return d; });
const tourists = buildWalkers(70, [23.2, 24.2, 25.4], 1837);
scene.add(tourists.group);
const DRESS = [['#1d3557', '#c8102e'], ['#141414', '#e2b04a'], ['#6a1424', '#141414'], ['#2a4a3a', '#e2b04a'], ['#141414', '#f6f2e8'], ['#3a2a5a', '#e2b04a']];
const guests = DRESS.map(([a, b], k) => { const d = buildDad(); d.dress(a, b); d.position.set(ROOM.x + [-1.8, 1.6, -0.6, 2.2, -2.4, 0.8][k], 0, [1.5, 0.8, -0.8, -2.4, -1.8, 2.8][k]); d.rotation.y = [0.6, -0.8, 2.6, 2.4, 1.2, -2.8][k]; scene.add(d); return d; });
const clockmaker = buildDad(); clockmaker.dress('#5a4a3a', '#2a2a2a'); scene.add(clockmaker);
const corgi = buildCorgi(); corgi.scale.setScalar(1.7); scene.add(corgi);
// The shadows of the royals stepping out: long soft shapes on the carpet.
const shadowMat = new THREE.MeshBasicMaterial({ color: '#2a1810', transparent: true, opacity: 0, depthWrite: false });
const shadows = [-0.25, 0.3].map((x) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1).rotateX(-Math.PI / 2), shadowMat); m.position.set(ROOM.x + x, 0.03, 0); scene.add(m); return m; });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 44], t = 0) {
  camera.position.set(px + Math.sin(t * 0.9) * 0.03, py + Math.sin(t * 1.1 + 1) * 0.02, pz + Math.cos(t * 0.7) * 0.03);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half, near, sun = SUN) {
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, far: 200 }); cam.updateProjectionMatrix(); }
}
const track = (t, a, b, from, to) => mix(from, to, clamp(prog(t, a, b)));
const R0 = (x, y, z) => [ROOM.x + x, y, ROOM.z + z];

function lighting(golden = 0) {
  light.color.copy(SUN_COLOUR).lerp(GOLDEN, golden);
  light.intensity = 2.4; hemi.intensity = 0.65;
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const span = (a, b, kind, gain, more = {}) => { if (b > a) say(a, kind, gain, { dur: b - a, ...more }); };
  const steps = (a, b, gap = 0.4, gain = 0.05) => { for (let at = a; at < b; at += gap) say(at, 'thud', gain, { pitch: 1.6 }); };
  // Outside: wind, birds, the crowd at the railings. Inside: the murmur of guests; a big clock ticking.
  for (const [a, b] of [[0, CUT[1]], [CUT[5], CUT[7]], [CUT[9], DURATION]]) { span(a, b, 'wind', 0.04); span(a, b, 'birds', 0.03, { density: 1.2 }); span(a, b, 'crowd', 0.04); }
  span(CUT[1], CUT[5], 'crowd', 0.06); for (let at = CUT[1]; at < CUT[5]; at += 1) say(at, 'tick', 0.05);
  // The front swinging open: a long creak, then a thud as it stops.
  say(0.02, 'creak', 0.14, { dur: 1.6, pitch: 0.6 }); say(1.7, 'thud', 0.12, { pitch: 0.6 });
  // The mirror: a soft click of the catch, the hinge creaking, in the beat after "swings open".
  say(T.swing - 0.05, 'click', 0.14, { pitch: 0.8 }); say(T.swing, 'creak', 0.14, { dur: 1.0, pitch: 0.9 });
  say(E(2) + 0.05, 'whoosh', 0.12, { dur: 0.5 });
  // The passage: our footsteps going in.
  steps(CUT[3], CUT[4], 0.42, 0.06);
  // The reception: a hush, then the corgi's paws and a little yip.
  say(T.step - 0.3, 'whoosh', 0.08, { dur: 0.4 }); for (let k = 0; k < 8; k++) say(T.step + 0.2 + k * 0.12, 'tick', 0.06);
  say(E(4) + 0.08, 'pop', 0.14, { pitch: 0.8 });
  // The rooms: a click as each bathroom lights.
  for (let k = 0; k < 8; k++) say(T.baths + k * 0.15, 'click', 0.06, { pitch: 1.2 + (k % 3) * 0.1 });
  // Post office, chapel, cinema, pool: a stamp, a chime, a projector, a splash.
  say(T.post + 0.2, 'slap', 0.1); say(T.chapel + 0.2, 'chime', 0.06, { pitch: 1046 }); say(T.cinema + 0.1, 'fan', 0.06, { dur: 0.8, pitch: 1.4 }); say(T.pool + 0.3, 'splash', 0.1);
  // Clocks: ticking everywhere, the key winding, a chime in the beat.
  for (let at = CUT[7]; at < CUT[8]; at += 0.25) say(at, 'tick', 0.05);
  for (let k = 0; k < 5; k++) say(T.wind + 0.2 + k * 0.2, 'click', 0.06, { pitch: 1.6 });
  say(E(7) + 0.05, 'chime', 0.16, { pitch: 1568 }); say(E(7) + 0.35, 'chime', 0.12, { pitch: 1318 });
  // Bees.
  span(CUT[8], CUT[9], 'buzz', 0.06, { pitch: 1.2 }); span(CUT[8], CUT[9], 'water', 0.05);
  // The summer: hammers on the scaffolding, days whooshing by.
  for (let k = 0; k < 8; k++) say(CUT[9] + 0.3 + k * 0.3, 'clack', 0.05, { pitch: 0.8 });
  for (let k = 0; k < 6; k++) say(T.summer + 0.2 + k * 0.4, 'whoosh', 0.04, { dur: 0.3 });
  say(E(9) + 0.05, 'chime', 0.12, { pitch: 2093 });
  const LASTS = { thud: 0.15, clack: 0.06, chime: 0.35, pop: 0.06, slap: 0.15, click: 0.05, splash: 0.5 };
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
const YELLOW = '#ffe14a';
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '96px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:72px">Buckingham Palace</span><br>has a <span style="color:${YELLOW}">secret door</span> 🚪`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

const bathRooms = palace.rooms.filter((r) => r.kind === 'bath');
const roomOf = (kind) => palace.rooms.find((r) => r.kind === kind);
const at = (p, q, fov = 44) => [p.x, p.y, p.z, q.x, q.y, q.z, fov];
/** A view into a room of the open palace, from just in front of it. */
const into = (r, dx = 0, back = 6.5, fov = 44) => { const c = r.getWorldPosition(new THREE.Vector3()); return at(V(c.x + dx, c.y + 1.6, back), V(c.x, c.y + 1.3, -3.5), fov); };

function render(t) {
  const coverStill = t >= DURATION + 1;
  // The cover is the secret door itself: open, light spilling out, the corgi in the doorway.
  t = coverStill ? T.step + 0.9 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 4 : t > END ? 10 : shotAt(t);
  lake.flow(t); lake.buzz(t); clocks.tick(t); palace.wave(t);
  lighting(0);
  palace.open(0); palace.weather(1); palace.scaffold.visible = false;
  palace.rooms.forEach((r) => r.light(0));
  room.swing(0); shadowMat.opacity = 0; corgi.visible = false; clockmaker.visible = false;
  tourists.group.visible = false;
  guards.forEach((g) => g.dance(t, 0));
  guests.forEach((g, k) => { g.dance(t * 0.3 + k, 0.08); g.shock(0); });
  let view;

  if (shot === 0) {
    // The front swings open like a doll's house; the rooms lit up behind it.
    palace.open(smooth(clamp(prog(t, 0.05, 1.7))));
    tourists.group.visible = true; tourists.update(t);
    view = coverStill ? [16, 10, 52, 2, 5, -2, 50] : track(t, 0, CUT[1], [22, 6, 60, 2, 5, -2, 48], [10, 7, 36, 0, 4.5, -3, 48]);
    frameLight(V(0, 4, 0), 30, 0.3);
  } else if (shot === 1) {
    // The White Drawing Room: along it, between the guests, to the mirror at the far end.
    view = track(t, CUT[1], CUT[2], R0(0.6, 1.6, 5.2).concat([ROOM.x, 1.9, -5.5, 46]), R0(0.3, 1.7, 0.4).concat([ROOM.x, 2.0, -5.5, 46]));
    frameLight(ROOM.clone().add(V(0, 1, 0)), 7, 0.05);
  } else if (shot === 2) {
    // Close on the mirror; "push it": it swings open.
    room.swing(smooth(clamp(prog(t, T.swing, T.swing + 1.2))));
    view = track(t, CUT[2], CUT[3], R0(0.5, 1.9, -1.8).concat([ROOM.x, 1.8, -5.5, 44]), R0(0.9, 1.8, -2.8).concat([ROOM.x - 0.2, 1.7, -5.5, 44]));
    frameLight(ROOM.clone().add(V(0, 1, -4)), 5, 0.05);
  } else if (shot === 3) {
    // Through it, down the passage behind.
    room.swing(1);
    view = track(t, CUT[3], CUT[4], R0(0.1, 1.7, -3.6).concat([ROOM.x, 1.7, -12, 50]), R0(0, 1.7, -8.2).concat([ROOM.x, 1.6, -13, 50]));
    frameLight(ROOM.clone().add(V(0, 1, -7)), 5, 0.05);
  } else if (shot === 4) {
    // The reception, from the far side: guests turn; shadows stretch out of the mirror; a corgi trots out.
    room.swing(1);
    const turn = smooth(clamp(prog(t, T.step - 0.6, T.step)));
    guests.forEach((g, k) => { g.rotation.y = lerp([0.6, -0.8, 2.6, 2.4, 1.2, -2.8][k], Math.atan2(ROOM.x - g.position.x, -5.5 - g.position.z), turn); });
    const out = smooth(clamp(prog(t, T.step, T.step + 1.0)));
    shadowMat.opacity = 0.35 * out;
    shadows.forEach((s) => { s.scale.set(1, 1 + out * 3.5, 1); s.position.z = -5.4 + (1 + out * 3.5) / 2; });
    corgi.visible = t > T.step; corgi.position.set(ROOM.x + 0.1, 0, lerp(-5.8, -2.6, clamp(prog(t, T.step + 0.2, CUT[5])))); corgi.rotation.y = 0; corgi.trot(t, 1);
    view = track(t, CUT[4], CUT[5], R0(1.6, 1.3, 2.6).concat([ROOM.x - 0.1, 1.1, -4.6, 46]), R0(0.9, 0.7, 0.4).concat([ROOM.x, 0.5, -4.0, 44]));
    frameLight(ROOM.clone().add(V(0, 1, -1)), 7, 0.05);
  } else if (shot === 5) {
    // The open palace: across its rooms; on "bathrooms", the bathrooms light up one after another.
    palace.open(1);
    bathRooms.forEach((r, k) => r.light(clamp(prog(t, T.baths + k * 0.15, T.baths + k * 0.15 + 0.25))));
    view = track(t, CUT[5], CUT[6], [16, 8, 24, 4, 4.5, -3, 50], [-6, 9, 22, -6, 4.5, -3, 50]);
    frameLight(V(0, 4, -2), 26, 0.3);
  } else if (shot === 6) {
    // The post office, the chapel, the cinema and the pool, each in turn.
    palace.open(1);
    const which = t < T.chapel ? 'post' : t < T.cinema ? 'chapel' : t < T.pool ? 'cinema' : 'pool';
    const from = { post: T.post, chapel: T.chapel, cinema: T.cinema, pool: T.pool }[which];
    const r = roomOf(which); r.light(clamp(prog(t, from, from + 0.3)) * 0.6);
    const a = into(r, -1.2, 7), b = into(r, 1.2, 6);
    const until = { post: T.chapel, chapel: T.cinema, cinema: T.pool, pool: CUT[7] }[which];
    view = mix(a, b, clamp(prog(t, from - 0.1, until)));
    frameLight(r.getWorldPosition(new THREE.Vector3()), 6, 0.1);
  } else if (shot === 7) {
    // A corridor of clocks; a clockmaker winding one.
    clockmaker.visible = true; clockmaker.position.set(CLOCKS.x - 1.2, 0, -2.4); clockmaker.rotation.y = -Math.PI / 2;
    clockmaker.arms[1].shoulder.rotation.x = -1.6; clockmaker.arms[1].elbow.rotation.z = Math.sin(t * 8) * 0.6;
    view = track(t, CUT[7], CUT[8], [CLOCKS.x + 0.6, 1.7, 9, CLOCKS.x - 0.4, 1.6, -4, 46], [CLOCKS.x + 0.2, 1.6, 1.8, CLOCKS.x - 1.4, 1.5, -3.2, 46]);
    frameLight(CLOCKS.clone().add(V(0, 1, 0)), 8, 0.05);
  } else if (shot === 8) {
    // The lake: round the island, bees at the hives; then in to the jar of honey.
    const L = LAKE;
    view = t < T.honey ? track(t, CUT[8], T.honey, [L.x - 7, 2.2, L.z + 9, L.x - 0.6, 1.0, L.z + 0.8, 44], [L.x + 2, 2.0, L.z + 8, L.x, 1.0, L.z + 0.8, 44])
      : track(t, T.honey, CUT[9], [L.x + 4.6, 1.2, L.z + 4.4, L.x + 3.4, 0.6, L.z + 2.2, 40], [L.x + 4.1, 0.95, L.z + 3.7, L.x + 3.4, 0.6, L.z + 2.2, 40]);
    frameLight(L.clone().add(V(0, 1, 1)), 10, 0.05);
  } else if (shot === 9) {
    // The old sooty front in scaffolding; a summer of days racing by; the pale new front.
    const q = clamp(prog(t, T.summer, E(9) - 0.2));
    palace.scaffold.visible = q < 0.85; palace.weather(smooth(clamp(prog(q, 0.4, 0.9))));
    const day = q * 6 * Math.PI * 2;
    const sun = V(Math.cos(day) * 50, 30 + Math.sin(day) * 15, 40);
    lighting(0); light.intensity = q > 0 && q < 1 ? 1.6 + Math.sin(day) * 0.8 : 2.4;
    tourists.group.visible = true; tourists.update(t * (1 + q * 8));
    view = track(t, CUT[9], END, [-16, 16, 30, 0, 5, 0, 50], [14, 15, 30, 0, 5, 0, 50]);
    frameLight(V(0, 4, 0), 30, 0.3, q > 0 && q < 1 ? sun : SUN);
  } else {
    // Golden hour, the flag flying.
    lighting(0.7);
    tourists.group.visible = true; tourists.update(t);
    view = track(t, END, DURATION, [5, 13, 31, 0, 5.5, 0, 50], [-5, 12.5, 31, 0, 5.5, 0, 50]);
    frameLight(V(0, 4, 10), 40, 0.3);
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
  music: { mood: 'gallery', seed: 1913, level: 0.2, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[5], kind: 'device' }, { start: CUT[5], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'clear', sounds: 0.3 },
  info: { speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
