/*
 * "£4.3 billion. It broke on day one.": Heathrow Terminal 5, London (Roshan, 22 Nov 2026: "make me a good video").
 * Photographic: a long terrazzo-floored hall under a steel-and-timber roof, a glass wall onto the apron, check-in
 * desks, a departures board, a baggage belt that jams. Voice from 0.0 s, no captions, a moving camera, a hard cut
 * only between places.
 *
 * Lines (script.js):
 *   0  the shining hall; "£4.3bn"                      1  the belt stops, red lamp, a few bags tumble; "day one"
 *   2  "meant to be smooth": the hall, passengers      3  a checklist board: the testing bar stops short
 *   4  staff stand puzzled by the belt desk            5  the doors open, crowds; the belt jams, bags fall
 *   6  the pile grows; check-in desks flip to CLOSED   7  a plane leaves; a trolley of bags is left behind
 *   8  the board cancels flight after flight: 34 + 34   9  a stamp: NATIONAL EMBARRASSMENT over the pile
 *   10 two signposts, OWNER and AIRLINE, point at each other   11 fixed: belt running, lamp green, no pile
 *   12 a tester with a clipboard                        13 the question, the follow button
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth, rng } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { makeSky, tex } from './sky.js';
import { HALL, BELT, put, buildHall, buildDesks, buildBoard, buildBelt, buildBags, buildApron, buildPost } from './world.js';
import { realPerson } from './people-real.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const Q = QUESTION.line;
const END = E(Q - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[Q], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[Q].duration + 0.7) * 30) / 30;
const BEATS = [];
LINES.slice(0, Q).forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 40, tint: '#eef0f3', backdrop: ['#5f93d6', '#cfe0f0'], envIntensity: 0.45,
  hemi: ['#f4f1ea', '#8a8478', 0.32], key: { color: '#fff1da', intensity: 3.8, position: [-40, 70, 110] }, shadow: 60,
  lens: null, bloom: null, ao: { radius: 0.9, thickness: 2.2, blend: 0.55 }, softShadows: true, shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.14, aberration: 0, warmth: 0.03, saturation: 1.06, contrast: 1.07 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.78;
camera.near = 0.2; camera.far = 3000; camera.updateProjectionMatrix();
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 34, azimuth: 18, turbidity: 0.8, rayleigh: 3.2, mie: 0.001, cover: 0.3, seed: 12 });
scene.backgroundIntensity = 0.85; scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.32;
scene.fog = new THREE.Fog('#a9c6e6', 500, 2600);
const SUN = sky.sun.clone().multiplyScalar(300);
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.12;

/* ---------------------------------------------------------------- the world --- */

scene.add(buildHall());
const desks = buildDesks(); scene.add(desks);
const board = buildBoard(); board.position.set(20, 6.9, HALL.z0 + 0.3); scene.add(board);
const belt = buildBelt(); scene.add(belt);
const apron = buildApron(); scene.add(apron);

// The checklist board: bars that fill, then stop short (line 3).
const CK = document.createElement('canvas'); CK.width = 560; CK.height = 560;
const ckMap = new THREE.CanvasTexture(CK); ckMap.colorSpace = THREE.SRGBColorSpace; ckMap.anisotropy = 8;
const checklist = new THREE.Group(); checklist.position.set(-12, 8.2, HALL.z0 + 0.3); scene.add(checklist);
put(checklist, new THREE.BoxGeometry(4.5, 4.5, 0.3), new THREE.MeshStandardMaterial({ color: '#2a3038', roughness: 0.4, metalness: 0.5 }), 0, 0, 0);
const ckScreen = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.2), new THREE.MeshBasicMaterial({ map: ckMap, toneMapped: false })); ckScreen.position.z = 0.16; checklist.add(ckScreen);
const ROWS = [['BAGGAGE TEST', 0.55], ['STAFF TRAINING', 0.4], ['SECURITY', 0.7], ['CAR PARK', 0.6]];
let ckKey = '';
function drawChecklist(t) {
  const fill = ease(t, at(3), at(3, 1) + 0.6), late = ease(t, at(3, 1) + 0.2, at(3, 1) + 0.8), key = `${fill.toFixed(2)}${late.toFixed(2)}`;
  if (key === ckKey) return; ckKey = key;
  const g = CK.getContext('2d'); g.fillStyle = '#0d1824'; g.fillRect(0, 0, 560, 560); g.textBaseline = 'middle';
  g.fillStyle = '#ffd21e'; g.font = '800 40px Montserrat, Arial, sans-serif'; g.fillText('OPENING DAY', 30, 44);
  ROWS.forEach(([name, stop], i) => {
    const y = 140 + i * 88; g.fillStyle = '#9fb3c8'; g.font = '700 26px Montserrat, Arial, sans-serif'; g.fillText(name, 30, y - 24);
    g.fillStyle = '#1d2c3d'; g.fillRect(30, y, 500, 28);
    g.fillStyle = '#35c36d'; g.fillRect(30, y, 500 * stop * fill, 28);
    g.fillStyle = '#ff4a3a'; g.fillRect(30 + 500 * stop * fill, y, 500 * (1 - stop * fill) * late * 0.0 + 0, 28);
    if (late > 0.5) { g.strokeStyle = '#ff4a3a'; g.lineWidth = 4; g.strokeRect(30, y, 500, 28); }
  });
  if (late > 0.5) { g.fillStyle = '#ff4a3a'; g.font = '800 34px Montserrat, Arial, sans-serif'; g.fillText('NOT FINISHED', 30, 520); }
  ckMap.needsUpdate = true;
}

/* bags: flowing on the belt, the pile of tumbled ones, and a few on the apron trolley */
const NF = 16, NP = 130;
const bags = buildBags(NF + NP); scene.add(bags.group);
const trolleyBags = buildBags(10); scene.add(trolleyBags.group);
{ const r = rng(5); for (let i = 0; i < 10; i++) trolleyBags.place(i, -4 + (i % 5) * 0.8 - 1.6, 0.85 + 0.38 + Math.floor(i / 5) * 0.8, 34 - 0.5 + (i % 2) * 0.7, r() * 0.5, 0); trolleyBags.done(); }
const pileSlots = (() => {
  const r = rng(31), CX = 5.2, CZ = 6.6;
  return Array.from({ length: NP }, (_, j) => {
    const a = r() * Math.PI * 2, rad = 0.4 + Math.sqrt(r()) * 3.0, up = (1 - rad / 3.4) * (j / NP) * 2.3 + 0.3;
    return { x: CX + Math.cos(a) * rad * 1.3, z: CZ + Math.sin(a) * rad * 0.9, y: up, ry: r() * 6.28, rz: (r() - 0.5) * 1.6 };
  });
})();
const flowX = (i, te) => 0.8 + ((i * 1.5 + 2.1 * te) % 22);

/* people: passengers walking, staff by the belt */
const COATS = ['#3d4f63', '#9a4a3f', '#4a6a45', '#2f2f35', '#8a7a58', '#6d4c8a', '#c98a2b', '#2a7a8a', '#b04a6a', '#3f3f8a'];
const walkers = Array.from({ length: 44 }, (_, k) => {
  const p = realPerson(k + 3, COATS[k % COATS.length]); scene.add(p);
  const case_ = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.56, 0.22, 3, 0.04), new THREE.MeshPhysicalMaterial({ color: COATS[(k + 4) % COATS.length], roughness: 0.35, clearcoat: 0.6 })); case_.position.set(0.34, 0.31, 0.12); case_.castShadow = true; p.add(case_);
  return p;
});
const WALK = Array.from({ length: 44 }, (_, k) => { const r = rng(900 + k); return { x0: -42 + r() * 84, z: -6 + (k % 7) * 2.2 + (r() - 0.5) * 1.5, dir: k % 3 === 0 ? -1 : 1, v: 1.0 + r() * 0.6 }; });
const staff = [[2.6, 1.4], [4.0, 0.9], [5.5, 1.5], [3.3, -0.2]].map(([x, z], k) => { const p = realPerson(20 + k, '#ff7a1a', true); p.position.set(x, 0, z); p.rotation.y = Math.PI * 0.5 - (k % 2) * 0.5; scene.add(p); return p; });
const qTex = tex(128, 128, (g) => { g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.fillStyle = '#e6402a'; g.font = '800 90px Montserrat, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70); }, { aniso: 4 });
const qs = staff.map((p) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: qTex, transparent: true, depthTest: false, toneMapped: false })); s.renderOrder = 10; s.scale.setScalar(0.7); scene.add(s); return s; });
const tester = realPerson(30, '#ff7a1a', true); scene.add(tester);
const clip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.01), new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.6 })); clip.scale.set(2.4, 2.4, 2.4); clip.position.set(0.0, 1.18, 0.2); tester.add(clip);
const tick = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(128, 128, (g) => { g.fillStyle = '#2fb35e'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(36, 66); g.lineTo(56, 88); g.lineTo(94, 42); g.stroke(); }, { aniso: 4 }), transparent: true, depthTest: false, toneMapped: false }));
tick.renderOrder = 10; tick.scale.setScalar(0.9); scene.add(tick);

// Two signposts that point at each other (line 10).
const owner = buildPost('OWNER'), airline = buildPost('AIRLINE');
owner.position.set(18.2, 0, 7.5); airline.position.set(21.8, 0, 7.5); owner.arm.position.y = 3.5; airline.arm.position.y = 2.6; scene.add(owner, airline);

/* -------------------------------------------------------------- the camera --- */

const shot = (a, ...keys) => ({ a, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const SHOTS = [
  shot(0, [0, [10.5, 1.8, 10.5], [4.2, 1.5, 4.4], 38], [at(0, 1), [13, 3.2, 12.5], [4.6, 1.5, 4.8], 40]),
  shot(at(0, 1), [at(0, 1), [-38, 3.0, 10], [-6, 4.5, -4], 42], [at(1), [-24, 2.6, 9], [8, 4.4, -4], 44]),
  shot(at(1), [at(1), [12, 1.6, 9], [4, 1.4, 3.4], 38], [at(1, 1) + 0.2, [10, 1.5, 8], [3, 1.3, 3.4], 36], [at(2), [9, 1.5, 7.5], [2.5, 1.3, 3.6], 34]),
  shot(at(2), [at(2), [36, 2.6, 8], [8, 4, -6], 42], [at(2, 1), [24, 2.4, 10], [-4, 5, -8], 44], [at(3), [14, 2.5, 10], [-12, 6, -8], 46]),
  shot(at(3), [at(3), [-12, 3.2, 5.5], [-12, 8.8, -15.5], 40], [E(3) + 0.1, [-12, 3.4, 3.0], [-12, 8.8, -15.5], 38]),
  shot(at(4), [at(4), [10, 1.6, -4.5], [3.8, 1.2, 1.0], 38], [E(4) + 0.1, [9, 1.6, -3.5], [3.8, 1.3, 1.0], 36]),
  shot(at(5), [at(5), [-30, 2.2, 9], [-6, 1.8, -2], 40], [at(5, 1), [-22, 2.2, 9], [0, 1.8, 0], 40]),
  shot(at(5, 1), [at(5, 1), [9, 2.0, 10.5], [3.6, 1.8, 3.5], 36], [E(5), [10, 3.2, 11.5], [4.4, 2.0, 4.5], 38]),
  shot(at(6), [at(6), [12, 3.2, 12.5], [5, 1.5, 5.8], 38], [at(6, 1), [16, 6.0, 13.5], [5, 1.8, 5.8], 42]),
  shot(at(6, 1), [at(6, 1), [-2, 2.6, 2], [-14, 2.4, -10.5], 40], [E(6) + 0.1, [-8, 2.8, 0], [-20, 2.2, -10.5], 40]),
  shot(at(7), [at(7), [-4, 1.9, 8], [-12, 4.2, 52], 48], [E(7) + 0.1, [-4, 2.0, 9], [8, 4.2, 52], 48]),
  shot(at(8), [at(8), [20, 3.0, -2], [20, 7.0, -15.6], 46], [E(8) + 0.2, [20, 3.2, 1], [20, 7.0, -15.6], 50]),
  shot(at(9), [at(9), [18, 4.5, 13.5], [5, 2, 5.5], 42], [E(9) + 0.1, [16, 3.6, 12.5], [5, 2, 5.5], 42]),
  shot(at(10), [at(10), [19.4, 2.8, -11], [19.4, 3.0, 7.5], 46], [E(10) + 0.1, [19.4, 2.8, -8], [19.4, 3.0, 7.5], 44]),
  shot(at(11), [at(11), [24, 2.4, 9.5], [8, 1.6, 3.4], 40], [E(11) + 0.1, [18, 2.6, 10], [4, 1.6, 3.4], 38]),
  shot(at(12), [at(12), [10, 1.7, -4.5], [3.6, 1.3, 1.6], 38], [E(12) + 0.1, [8.5, 1.7, -3.0], [3.6, 1.3, 1.6], 36]),
  shot(at(13), [at(13), [-38, 4, 10], [0, 4.5, -5], 44], [END + 2, [-32, 5, 11], [4, 5, -5], 46]),
];
const shotId = (t) => { let n = 0; while (n + 1 < SHOTS.length && SHOTS[n + 1].a <= t) n++; return n; };
function rawCamera(t) {
  const s = SHOTS[shotId(t)], k = s.keys;
  let n = 0; while (n + 1 < k.length - 1 && k[n + 1].t <= t) n++;
  const a = k[n], b = k[Math.min(n + 1, k.length - 1)];
  const u = b.t > a.t ? clamp(prog(t, a.t, b.t)) : 1, e = 0.6 * u + 0.4 * smooth(u);
  return [a.p.clone().lerp(b.p, e), a.l.clone().lerp(b.l, e), lerp(a.f, b.f, e)];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);

/* ---------------------------------------------------------------- the story --- */

const T = {
  stop1: at(1, 1) + 0.15,        // the belt stops, the first bags tumble
  go: at(2) - 0.1,               // "meant to be smooth": it runs again
  jam: at(5, 1) + 0.2,           // the real jam
  fix: at(11) - 0.05,            // fixed
  closed: at(6, 1) + 0.1,        // desks flip to CLOSED
  plane: at(7), cancel0: at(8), cancel1: at(8, 1),
};
/** Belt time: runs, stops at stop1, runs from go to jam, stops, runs again from fix. */
const beltClock = (t) => (t < T.stop1 ? t : t < T.go ? T.stop1 : t < T.jam ? T.stop1 + (t - T.go) : t < T.fix ? T.stop1 + (T.jam - T.go) : T.stop1 + (T.jam - T.go) + (t - T.fix));
const beltRunning = (t) => t < T.stop1 || (t >= T.go && t < T.jam) || t >= T.fix;
/** Walkers' time: they freeze between line 6 and the fix (a crowd standing), then walk on. */
const walkClock = (t) => (t < at(6) ? t : t < T.fix ? at(6) : t - (T.fix - at(6)));

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  for (let k = 0; k < 9; k++) say(0.15 + k * 0.12, 'thud', 0.07, { pitch: 0.6 + (k % 4) * 0.12 }); say(at(0, 1) + 0.2, 'chime', 0.04, { pitch: 659 });
  say(T.stop1, 'thud', 0.14, { pitch: 0.5 }); say(T.stop1 + 0.05, 'clack', 0.08, { pitch: 0.6 });
  for (let k = 0; k < 4; k++) say(T.stop1 + 0.3 + k * 0.3, 'thud', 0.06, { pitch: 0.7 + k * 0.1 });
  say(at(1, 1) + 0.9, 'trombone', 0.04);
  say(at(2) + 0.4, 'chime', 0.04, { pitch: 784 });
  for (let k = 0; k < 8; k++) say(at(3) + 0.2 + k * 0.17, 'tick', 0.03, { pitch: 1.0 + k * 0.05 });
  say(at(3, 1) + 0.9, 'thud', 0.12, { pitch: 0.4 }); say(at(3, 1) + 1.2, 'clack', 0.07, { pitch: 0.6 });
  qs.forEach((_, k) => say(at(4) + 0.4 + k * 0.35, 'boing', 0.05, { pitch: 0.9 + k * 0.1 }));
  say(at(5) + 0.1, 'whoosh', 0.05, { pitch: 0.8 });
  for (let k = 0; k < 18; k++) say(T.jam + 0.15 + k * 0.22, 'thud', 0.05, { pitch: 0.7 + (k % 4) * 0.1 });
  say(T.jam, 'clack', 0.1, { pitch: 0.5 });
  for (let k = 0; k < 14; k++) say(at(6) + 0.2 + k * 0.17, 'thud', 0.04, { pitch: 0.8 + (k % 3) * 0.1 });
  say(T.closed, 'clack', 0.09, { pitch: 0.7 }); say(T.closed + 0.25, 'clack', 0.08, { pitch: 0.8 }); say(T.closed + 0.5, 'clack', 0.08, { pitch: 0.9 });
  say(at(7) + 0.2, 'whoosh', 0.07, { pitch: 0.6 }); say(at(7, 1) + 0.6, 'boing', 0.05, { pitch: 0.8 });
  for (let k = 0; k < 14; k++) say(T.cancel0 + 0.15 + k * 0.17, 'tick', 0.04, { pitch: 0.8 + k * 0.03 });
  say(T.cancel1 + 0.1, 'pop', 0.07, { pitch: 1.1 }); say(T.cancel1 + 0.9, 'trombone', 0.05);
  say(at(9) + 0.45, 'thud', 0.16, { pitch: 0.45 }); say(at(9) + 0.47, 'clack', 0.08, { pitch: 0.7 });
  say(at(10) + 0.3, 'pop', 0.07, { pitch: 1.0 }); say(at(10) + 1.2, 'pop', 0.07, { pitch: 1.3 }); say(at(10, 1) + 0.2, 'boing', 0.05);
  say(T.fix, 'chime', 0.06, { pitch: 523 }); say(T.fix + 0.2, 'chime', 0.06, { pitch: 659 }); say(at(11, 1) + 0.3, 'chime', 0.05, { pitch: 784 });
  say(at(12) + 0.6, 'click', 0.07); say(at(12, 1) + 0.3, 'pop', 0.06, { pitch: 1.3 }); say(at(12, 1) + 0.7, 'chime', 0.06, { pitch: 1047 });
  say(at(13) + 0.2, 'click', 0.07); say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `£4.3 billion.<br>It broke on<br><span style="color:#ff4a4a">day one</span> 💥`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const place = el({ left: '0', right: '0', top: '560px', textAlign: 'center', opacity: '0' });
el({ position: 'relative', display: 'inline-block', padding: '12px 30px', borderRadius: '26px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '42px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, place, '📍 Heathrow Terminal 5, London');
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const stamp = el({ left: '0', right: '0', top: '760px', textAlign: 'center', opacity: '0', transformOrigin: '50% 50%' });
el({ position: 'relative', display: 'inline-block', padding: '14px 34px', border: '12px solid #e0302a', borderRadius: '18px', color: '#e0302a', background: 'rgba(255,255,255,.92)', fontFamily: FONT, fontWeight: '900', fontSize: '76px', lineHeight: '1.05', textTransform: 'uppercase', letterSpacing: '.01em', boxShadow: '0 12px 34px rgba(0,0,0,.35)' }, stamp, 'National<br>embarrassment');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

const COVER = 1.0;
const look = new THREE.Vector3();
const hide = new THREE.Vector3(0, -50, 0);
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = afterEnd ? Q : beat.i, k = afterEnd ? 0 : beat.k;

  const id = shotId(t), p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  p.y = Math.max(p.y, 1.2); p.z = Math.min(p.z, 15.2); p.x = clamp(p.x, -43, 43);
  camera.position.copy(p); look.copy(l); camera.lookAt(look);
  if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
  const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.012, 0.08, 1.0); camera.updateProjectionMatrix();
  const half = clamp(dist * 0.9, 14, 60);
  light.target.position.copy(l); light.position.copy(l).add(SUN.clone().setLength(Math.max(120, half * 3)));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.5) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 8 + 200 }); sc.updateProjectionMatrix(); }

  // The belt and its bags.
  const bt = beltClock(t), running = beltRunning(t) && !coverStill;
  belt.lamp.material.emissiveIntensity = running ? 0 : (0.4 + 1.8 * (Math.sin(t * 8) > 0 ? 1 : 0));
  belt.lamp.material.color.set(running ? '#2fd070' : '#ff2a1a'); belt.lamp.material.emissive.set(running ? '#1fe060' : '#ff1a0a');
  if (running && t >= T.fix) belt.lamp.material.emissiveIntensity = 0.9;
  for (let b = 0; b < NF; b++) { const x = flowX(b, coverStill ? 0 : bt); bags.place(b, x, BELT.y + 0.04 + bags.size[b] * 0.4, BELT.z + ((b * 7) % 5 - 2) * 0.1, ((b * 13) % 7) * 0.2 - 0.3, 0); }
  // The pile: each bag arcs from the hatch to its slot. The first few appear in line 1 only; all of them from the jam to the fix.
  for (let j = 0; j < NP; j++) {
    const s = pileSlots[j], tsA = T.stop1 + 0.3 + j * 0.3, tsB = T.jam + 0.15 + j * ((E(6) - T.jam - 0.6) / NP);
    let ts = tsB, on = !coverStill && t >= tsB && t < T.fix;
    if (j < 4 && !coverStill && t >= tsA && t < T.go) { ts = tsA; on = true; }
    const ts0 = 0.0 + j * 0.03;
    if (j < 36 && t >= ts0 && t < at(0, 1) + 0.05 && !(on && ts === tsA)) { ts = ts0; on = true; }
    if (!on) { bags.place(NF + j, 0, -50, 0, 0, 0, false); continue; }
    const u = clamp((t - ts) / 0.55), arc = Math.sin(u * Math.PI) * 1.4;
    bags.place(NF + j, lerp(0.4, s.x, smooth(u)), lerp(1.4, s.y + bags.size[NF + j] * 0.3, u) + arc, lerp(BELT.z, s.z, smooth(u)), s.ry * u, s.rz * u);
  }
  bags.done();

  // Check-in desk signs flip to CLOSED one by one.
  desks.signs.forEach((d, n) => { const closed = !coverStill && t >= T.closed + n * 0.06 && t < T.fix; d.sign.material.map = closed ? d.closed : d.open; });

  // Boards.
  const cancelled = coverStill || t < T.cancel0 ? 0 : t < T.cancel1 ? Math.min(14, 1 + Math.floor((t - T.cancel0) / 0.17)) : 14;
  board.set(t >= T.fix ? 0 : cancelled);
  drawChecklist(t);
  checklist.visible = !coverStill && t >= at(3) - 0.2 && t < at(4);

  // The apron: the plane taxis away in line 7.
  const pu = ease(t, T.plane, E(7) + 1.0);
  apron.plane.position.set(lerp(-34, 34, pu), 0, 52); apron.plane.scale.setScalar(0.5); apron.plane.rotation.y = 0;
  apron.trolley.visible = t < T.fix; trolleyBags.group.visible = t < T.fix;

  // Passengers.
  const wt = walkClock(coverStill ? 3 : t);
  walkers.forEach((w, n) => {
    const q = WALK[n], span = 90, x = -45 + ((((q.x0 + 45 + q.dir * q.v * wt) % span) + span) % span);
    w.still(); w.position.set(x, 0.02, q.z); w.rotation.y = q.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    const stopped = t >= at(6) && t < T.fix && !coverStill;
    if (stopped) { w.rotation.y = n % 2 ? 0.2 : -0.3; if (n % 3 === 0) w.wave(t + n); } else w.walk(wt * 0.9 + n, 0.5);
    w.visible = !(coverStill && n > 30);
  });
  // Staff: puzzled in line 4 and until the jam; busy afterwards.
  staff.forEach((s, n) => {
    s.still(); s.visible = !coverStill;
    if (t >= at(4) && t < T.jam) { s.rotation.y = Math.PI * 0.5 - n * 0.4 + Math.sin(t * 1.6 + n) * 0.2; s.body.rotation.z = Math.sin(t * 2 + n) * 0.06; }
    else if (t >= T.jam && t < T.fix) { s.wave(t + n); s.rotation.y = n % 2 ? 2.4 : 3.6; }
    s.position.y = 0.02;
    const on = !coverStill && t >= at(4) && t < at(5) + 0.4;
    qs[n].visible = on; qs[n].position.set(s.position.x, 2.2 + 0.08 * Math.sin(t * 5 + n), s.position.z); qs[n].scale.setScalar(0.7 * pop(t, at(4) + 0.3 + n * 0.3, 0.2));
  });
  // The tester (line 12): checks a bag off with a tick.
  const tOn = !coverStill && t >= at(12) - 0.1 && t < at(13);
  tester.visible = tick.visible = tOn;
  if (tOn) { tester.still(); tester.position.set(3.4, 0.02, 1.6); tester.rotation.y = Math.PI * 0.25; tester.arms[1].rotation.set(-0.9, 0, 0); tester.arms[0].rotation.set(-0.7 + 0.2 * Math.sin(t * 6), 0, 0); tick.position.set(3.4, 2.4, 1.6); tick.scale.setScalar(0.9 * pop(t, at(12, 1) + 0.15, 0.25)); }

  // Signposts: arrows spin without agreeing, then point at each other (line 10).
  const settle = ease(t, at(10) + 0.9, at(10, 1) + 0.2);
  owner.arm.rotation.y = 0 * settle + (1 - settle) * (Math.sin(t * 3) * 2.2 + t * 1.2);
  airline.arm.rotation.y = Math.PI * settle + (1 - settle) * (Math.sin(t * 2.4 + 2) * 2.2 - t * 1.0);
  owner.visible = airline.visible = !coverStill && t >= at(10) - 0.1 && t < at(11);

  // Words.
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, at(1) + 0.05, at(1) + 0.35));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 1) ch = ['💥 it broke', pop(t, beat.a + 0.1)];
    else if (i === 2) ch = ['✨ meant to be smooth', pop(t, beat.a + 0.15)];
    else if (i === 3 && k === 0) ch = ['🏗️ finished late', pop(t, beat.a + 0.1)];
    else if (i === 3 && k === 1) ch = ['⏱️ less time to test', pop(t, beat.a + 0.1)];
    else if (i === 4) ch = ['🤷 barely learned', pop(t, beat.a + 0.2)];
    else if (i === 5 && k === 0) ch = ['🚪 doors open', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 1) ch = ['🧳 bags jam', pop(t, beat.a + 0.1)];
    else if (i === 6 && k === 0) ch = ['🧳 piling up', pop(t, beat.a + 0.1)];
    else if (i === 6 && k === 1) ch = ['⛔ check-in stops', pop(t, beat.a + 0.15)];
    else if (i === 7) ch = ['✈️ hand luggage only', pop(t, beat.a + 0.15)];
    else if (i === 8 && k === 0) ch = [`❌ ${Math.min(34, Math.round(34 * ease(t, T.cancel0, T.cancel0 + 1.6)))} flights`, pop(t, beat.a + 0.1)];
    else if (i === 8 && k === 1) ch = ['❌ 34 + 34 more', pop(t, beat.a + 0.1)];
    else if (i === 10) ch = ['🤝 both to blame', pop(t, beat.a + 0.2)];
    else if (i === 11 && k === 0) ch = ['🔧 fixed', pop(t, beat.a + 0.1)];
    else if (i === 11 && k === 1) ch = ['✅ works today', pop(t, beat.a + 0.1)];
    else if (i === 12 && k === 1) ch = ['🧪 test with real people', pop(t, beat.a + 0.1)];
  }
  place.style.top = `${lerp(560, 405, coverStill ? 0 : ease(t, at(1) + 0.1, at(1) + 0.5))}px`;
  place.style.opacity = String(coverStill ? 1 : (t < at(3) - 0.2 ? 1 : 1 - ease(t, at(3) - 0.2, at(3) + 0.15)));
  chipShow(...ch);
  const sp = coverStill ? 0 : pop(t, at(9) + 0.4, 0.18);
  stamp.style.opacity = !coverStill && t >= at(9) + 0.4 && t < at(10) - 0.1 ? '1' : '0';
  stamp.style.transform = `rotate(-6deg) scale(${Math.max(0.01, sp)})`;
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(coverStill ? 0 : asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'lofi', seed: 2008, level: 0.6, warm: true, scenes: [{ start: 0, end: at(1), kind: 'hero' }, { start: at(1), end: at(5), kind: 'device' }, { start: at(5), end: at(9), kind: 'statement' }, { start: at(9), end: at(11), kind: 'reveal' }, { start: at(11), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2) },
});
