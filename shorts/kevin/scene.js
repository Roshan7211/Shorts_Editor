/*
 * "Kevin": an invented story told with funny, differently shaped people. A beanpole plans revenge on his beach-ball
 * neighbour; every revenge accidentally makes the neighbour happier; the neighbour knew all along.
 * Voice from 0.0 s; headline over the first seconds (it is also the cover); styled captions all the way; a new shot
 * on every caption; the post-credit follow button and the spoken question at the end.
 *
 *   0 the plan and the neighbour          1 it worked; the knock; the cake       2 the birthday fireworks
 *   3 the speaker at night, 3 a.m.        4 "a rare bird": Kevin the sign        5 bird-watchers arrive
 *   6 louder; the trophy                  7 switched off; heartbroken; revenge   8 the knock
 *   9-10 "week one"; "named him Kevin"    11 the cake: "Thanks for the bird"     12 the question
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth, canvasTexture } from './common3d.js';
import { timeline, captions } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, styled } from './script.js';
import { VOICE } from './voice.js';
import { buildToon, CAST } from './toons.js';
import { buildWorld, binoculars, bigCamera, put, sign, TAU } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12 });
const { starts, C, E } = clock;
const Q = QUESTION.line;
const END = E(Q - 1) + 0.45;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[Q], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[Q].duration + 0.7) * 30) / 30;
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);
const BEATS = [];
LINES.slice(0, Q).forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: at(i, k) })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 36, tint: '#fff1dc', backdrop: ['#7fc4ff', '#dff0ff'], envIntensity: 0.55,
  hemi: ['#fff4e0', '#7a9a5a', 0.7], key: { color: '#ffe9c4', intensity: 2.5, position: [-5, 9, 7] }, shadow: 11,
  lens: null, bloom: null, ao: { radius: 0.4, thickness: 1.2, blend: 0.5 }, softShadows: true, shadowMap: 4096,
  film: { grain: 0.01, vignette: 0.16, aberration: 0, warmth: 0.04, saturation: 1.12, contrast: 1.05 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
camera.near = 0.05; camera.far = 90; camera.updateProjectionMatrix();
camera.setViewOffset(1080, 1920, 0, 190, 1080, 1920);   // lift the picture so the captions sit below the subjects
scene.add(light.target);
Object.assign(light.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); light.shadow.camera.updateProjectionMatrix();
light.shadow.bias = -0.0004; light.shadow.normalBias = 0.025;
const hemi = scene.children.find((c) => c.isHemisphereLight);
const DAY_BG = canvasTexture(8, 512, (g, w, h) => { const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#5aaaf5'); v.addColorStop(0.6, '#bfe1fb'); v.addColorStop(1, '#f4f0dc'); g.fillStyle = v; g.fillRect(0, 0, w, h); });
const NIGHT_BG = canvasTexture(8, 512, (g, w, h) => { const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, '#0a1130'); v.addColorStop(0.7, '#1c2a5a'); v.addColorStop(1, '#2d3a6a'); g.fillStyle = v; g.fillRect(0, 0, w, h); });

/* ---------------------------------------------------------------- the world --- */

const W = buildWorld(); scene.add(W.root);
const glassMats = new Set(); W.root.traverse((m) => { if (m.material?.userData?.glass) glassMats.add(m.material); });
// Stars and a moon, for the night (hidden by day).
const moon = new THREE.Group(); scene.add(moon);
put(moon, new THREE.SphereGeometry(1.1, 24, 18), new THREE.MeshBasicMaterial({ color: '#fff6d8' }), -6, 9, -14, false);
for (let k = 0; k < 90; k++) { const a = (k * 2.399) % TAU, r = 3 + ((k * 37) % 17); put(moon, new THREE.SphereGeometry(0.04 + (k % 3) * 0.02, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), Math.cos(a) * r * 1.6, 6 + Math.abs(Math.sin(a * 1.3)) * 7, -14, false); }
moon.visible = false;
const nightLamp = new THREE.PointLight('#fff2c0', 6, 6, 1.5); scene.add(nightLamp);

const kevin = buildToon(CAST.kevin); scene.add(kevin.root);
const bob = buildToon(CAST.bob); scene.add(bob.root);
const bobN = buildToon({ ...CAST.bob, hat: 'nightcap', top: '#3a6ac8', bottom: '#8ab0e8', hatColour: '#ffd23a' }); scene.add(bobN.root);
const WATCH = [
  buildToon({ legLen: 0.95, torsoH: 0.55, torsoW: 0.2, torsoD: 0.16, headR: 0.13, nose: 1.2, armLen: 0.72, skin: '#e2a982', hair: '#e8d8a0', hairStyle: 'long', top: '#8a4fb0', bottom: '#2a2f44', hat: 'wide', hatColour: '#e8b84a', female: true }),         // a heron of a woman
  buildToon({ legLen: 0.3, torsoH: 0.5, torsoW: 0.3, torsoD: 0.24, headR: 0.19, nose: 1.1, armLen: 0.4, legR: 0.07, skin: '#b07a52', hair: '#222', hairStyle: 'mop', top: '#e86a2a', bottom: '#2a5a7a', hat: 'deer', cheeks: true }),                               // tiny, huge head
  buildToon({ legLen: 0.95, torsoH: 0.78, torsoW: 0.44, torsoD: 0.3, headR: 0.15, nose: 0.9, armLen: 0.7, legR: 0.1, armR: 0.075, skin: '#8a5a3c', hair: '#111', hairStyle: 'bald', moustache: '#2a1a0e', top: '#7a8a4a', bottom: '#4a4a3a', hat: 'cap', hatColour: '#556b2f' }), // a wardrobe
  buildToon({ legLen: 0.5, torsoH: 0.55, torsoW: 0.36, torsoD: 0.3, headR: 0.17, nose: 1.0, armLen: 0.5, skin: '#f0c9a8', hair: '#f4f4f4', hairStyle: 'bun', top: '#30a0a0', bottom: '#6a3a6a', glasses: true, female: true }),                                   // a round gran
];
WATCH.forEach((p) => scene.add(p.root));
const bino = WATCH.map(() => { const b = binoculars(); b.visible = false; return b; });
WATCH.forEach((p, i) => { p.head.add(bino[i]); bino[i].position.set(0, 0.02, p.head.children[0].geometry.parameters.radius * 1.1); bino[i].scale.setScalar(1.4); });
const camLens = bigCamera(); WATCH[1].head.add(camLens); camLens.position.set(0, 0.0, 0.2); camLens.scale.setScalar(1.3); camLens.visible = false;
// Held things.
const partyHat = put(kevin.head, new THREE.ConeGeometry(0.1, 0.3, 16), new THREE.MeshStandardMaterial({ color: '#ff4f9a', roughness: 0.5 }), 0, 0.22, 0, false); partyHat.rotation.z = 0.3; partyHat.visible = false;
const mug = new THREE.Group(); put(mug, new THREE.CylinderGeometry(0.045, 0.04, 0.09, 14), new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.4 }), 0, 0, 0, false); put(mug, new THREE.TorusGeometry(0.03, 0.01, 6, 12), new THREE.MeshStandardMaterial({ color: '#f4f1ea' }), 0.05, 0, 0, false); bob.arms.r.hand.add(mug); mug.position.set(0, -0.02, 0.05);
const remote = put(kevin.arms.r.hand, new THREE.BoxGeometry(0.06, 0.14, 0.03), new THREE.MeshStandardMaterial({ color: '#2a2a30', roughness: 0.4 }), 0, 0, 0.04, false); remote.visible = false;
put(remote, new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff4a4a' }), 0, 0.04, 0.02, false);
const carried = W.speaker; // moves from Kevin's hand to the hedge
const towel = (() => { const m = sign(0.68, 0.48, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#e24a4a'; for (let x = 0; x < w; x += 64) g.fillRect(x, 0, 32, h); for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 32); g.globalAlpha = 0.5; }); m.rotation.x = -Math.PI / 2; return m; })();
scene.add(towel);
// Tears.
const TEARS = 14, tears = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 8, 6).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({ color: '#7ad0ff' }), TEARS); tears.frustumCulled = false; scene.add(tears);
const hearts = []; for (let k = 0; k < 6; k++) { const h = sign(0.3, 0.3, (g, w, ht) => { g.clearRect(0, 0, w, ht); g.font = `${ht * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('❤️', w / 2, ht / 2); }); h.material.transparent = true; h.visible = false; scene.add(h); hearts.push(h); }

/* ----------------------------------------------------------------- places --- */

const KDOOR = V(-3.5, 0, -5.0), SPK = V(0.3, 1.0, -0.2);
const lineAt = (t) => { let n = 0; while (n + 1 < starts.length && starts[n + 1] <= t) n++; return n; };
const holdAt = (p, x, y, z, ry) => { p.root.position.set(x, y, z); p.root.rotation.y = ry; };
/** A position a distance in front of a person. */
const front = (p, d, y) => V(p.root.position.x + Math.sin(p.root.rotation.y) * d, y, p.root.position.z + Math.cos(p.root.rotation.y) * d);

/* --------------------------------------------------------------- the camera --- */

const shot = (a, ...keys) => ({ a, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const SHOTS = [
  // 0: Kevin plots; the plan; the neighbour.
  shot(at(0), [at(0), [-1.2, 1.6, 3.4], [-2.7, 1.2, -0.8], 50], [at(0, 1) - 0.05, [-0.8, 1.9, 6.8], [-1.2, 1.2, -1.2], 54]),
  shot(at(0, 1), [at(0, 1), [-1.6, 1.6, 3.8], [-3.0, 1.2, -1.5], 52], [at(0, 2) - 0.05, [-1.8, 1.6, 3.6], [-3.0, 1.2, -1.5], 50]),
  shot(at(0, 2), [at(0, 2), [0.6, 1.4, 2.3], [2.5, 1.0, -1.7], 48], [at(1) - 0.05, [0.9, 1.4, 2.1], [2.5, 1.0, -1.7], 44]),
  // 1: the tick; the knock; the cake.
  shot(at(1), [at(1), [-1.8, 1.6, 3.8], [-3.1, 1.2, -1.5], 52], [at(1, 1) - 0.05, [-2.0, 1.6, 3.6], [-3.1, 1.2, -1.5], 50]),
  shot(at(1, 1), [at(1, 1), [-0.9, 1.5, -0.2], [-3.5, 1.0, -4.2], 50], [at(1, 2) - 0.05, [-1.2, 1.5, -0.1], [-3.5, 1.0, -4.2], 46]),
  shot(at(1, 2), [at(1, 2), [-1.6, 1.3, -1.0], [-3.3, 0.95, -3.75], 44], [at(2) - 0.05, [-1.9, 1.3, -1.2], [-3.3, 0.95, -3.75], 38]),
  // 2: the fireworks, the cake, the hedge.
  shot(at(2), [at(2), [0.5, 1.8, 7.8], [0.3, 1.0, -1.3], 54], [at(2, 1) - 0.05, [0.5, 1.8, 7.6], [0.3, 1.0, -1.3], 54]),
  shot(at(2, 1), [at(2, 1), [0.4, 1.8, 8.6], [0.2, 1.1, -1.3], 54], [at(2, 2) - 0.05, [-0.1, 1.6, 6.0], [-0.9, 1.1, -1.2], 48]),
  shot(at(2, 2), [at(2, 2), [-0.8, 1.5, 4.8], [-0.9, 1.0, -1.0], 50], [at(3) - 0.05, [-0.8, 1.5, 4.5], [-0.9, 1.0, -1.0], 46]),
  // 3: night: sneaking, the speaker, 3 a.m.
  shot(at(3), [at(3), [-1.8, 1.5, 4.2], [-1.9, 1.1, -0.3], 55], [at(3, 1) - 0.05, [-1.6, 1.5, 3.6], [-1.2, 1.1, -0.3], 52]),
  shot(at(3, 1), [at(3, 1), [2.0, 1.3, 2.6], [0.0, 1.2, -0.2], 48], [at(3, 2) - 0.05, [1.8, 1.3, 2.4], [0.0, 1.2, -0.2], 44]),
  shot(at(3, 2), [at(3, 2), [3.4, 1.5, 4.2], [2.1, 1.4, -0.9], 56], [at(4) - 0.05, [3.2, 1.5, 3.9], [2.1, 1.4, -0.9], 52]),
  // 4: morning: the neighbour hears it; the binoculars; the sign.
  shot(at(4), [at(4), [1.9, 1.3, 3.6], [1.0, 1.0, -0.2], 46], [at(4, 1) - 0.05, [1.8, 1.3, 3.3], [1.0, 1.0, -0.2], 44]),
  shot(at(4, 1), [at(4, 1), [2.1, 1.3, 2.5], [0.8, 1.2, -0.2], 42], [at(4, 2) - 0.05, [2.0, 1.3, 2.3], [0.8, 1.2, -0.2], 38]),
  shot(at(4, 2), [at(4, 2), [3.0, 1.4, 3.6], [1.0, 0.9, 0.2], 48], [at(5) - 0.05, [2.8, 1.4, 3.4], [1.0, 0.9, 0.2], 46]),
  // 5: the bird-watchers come: one sweep.
  shot(at(5), [at(5), [4.5, 1.8, 6.2], [1.4, 0.9, -0.4], 58], [at(5, 1), [3.6, 1.8, 6.2], [1.4, 0.9, -0.4], 58], [at(6) - 0.05, [2.2, 1.8, 6.0], [1.4, 0.9, -0.4], 58]),
  // 6: louder; the crowd cheers; the trophy.
  shot(at(6), [at(6), [-3.2, 1.7, 4.0], [-1.0, 1.2, -0.25], 54], [at(6, 1) - 0.05, [-3.0, 1.7, 3.8], [-1.0, 1.2, -0.25], 52]),
  shot(at(6, 1), [at(6, 1), [4.4, 1.8, 4.6], [1.5, 0.9, -0.5], 56], [at(6, 2) - 0.05, [3.8, 1.8, 4.4], [1.5, 0.9, -0.5], 56]),
  shot(at(6, 2), [at(6, 2), [3.4, 1.5, 3.4], [1.4, 1.2, -0.4], 56], [at(7) - 0.05, [3.2, 1.5, 3.2], [1.4, 1.2, -0.4], 52]),
  // 7: off; heartbroken; revenge.
  shot(at(7), [at(7), [-2.8, 1.7, 4.0], [-1.0, 1.2, -0.25], 54], [at(7, 1) - 0.05, [-2.6, 1.7, 3.8], [-1.0, 1.2, -0.25], 52]),
  shot(at(7, 1), [at(7, 1), [3.2, 1.2, 2.6], [1.2, 0.9, 0.2], 46], [at(7, 2) - 0.05, [3.0, 1.2, 2.4], [1.2, 0.9, 0.2], 42]),
  shot(at(7, 2), [at(7, 2), [-3.0, 1.7, 4.4], [-1.1, 1.3, -0.25], 58], [at(8) - 0.05, [-2.8, 1.7, 4.2], [-1.1, 1.3, -0.25], 55]),
  // 8: the knock.
  shot(at(8), [at(8), [-2.6, 1.7, 3.8], [-1.0, 1.4, -0.2], 50], [at(9) - 0.05, [-2.4, 1.7, 3.5], [-1.0, 1.4, -0.2], 44]),
  // 9: at the door.
  shot(at(9), [at(9), [-0.2, 1.3, -2.6], [-3.45, 1.1, -3.95], 50], [at(9, 1) - 0.05, [-0.4, 1.3, -2.6], [-3.45, 1.1, -3.95], 46]),
  shot(at(9, 1), [at(9, 1), [-1.4, 1.2, -2.6], [-3.4, 1.0, -3.4], 46], [at(9, 2) - 0.05, [-1.5, 1.2, -2.6], [-3.4, 1.0, -3.4], 42]),
  shot(at(9, 2), [at(9, 2), [-1.7, 1.5, -2.8], [-3.5, 1.5, -4.5], 42], [at(10) - 0.05, [-1.8, 1.5, -2.8], [-3.5, 1.5, -4.5], 38]),
  // 10: "named him after you".
  shot(at(10), [at(10), [-1.8, 1.5, -2.8], [-3.5, 1.5, -4.5], 40], [at(10, 1) - 0.05, [-1.8, 1.5, -2.8], [-3.5, 1.5, -4.5], 36]),
  shot(at(10, 1), [at(10, 1), [-1.4, 1.2, -2.6], [-3.4, 1.0, -3.4], 44], [at(10, 2) - 0.05, [-1.5, 1.2, -2.6], [-3.4, 1.0, -3.4], 40]),
  shot(at(10, 2), [at(10, 2), [-1.7, 1.3, -2.6], [-3.4, 1.15, -3.4], 36], [at(11) - 0.05, [-1.8, 1.3, -2.6], [-3.4, 1.15, -3.4], 32]),
  // 11: the cake.
  shot(at(11), [at(11), [-1.2, 1.3, -2.4], [-3.45, 1.1, -3.9], 48], [at(11, 1) - 0.05, [-1.5, 1.3, -2.4], [-3.45, 1.1, -3.9], 44]),
  shot(at(11, 1), [at(11, 1), [-1.9, 2.1, -2.2], [-3.05, 1.0, -3.86], 36], [at(11, 2) - 0.05, [-2.0, 2.2, -2.3], [-3.05, 1.0, -3.86], 34]),
  shot(at(11, 2), [at(11, 2), [-2.0, 2.3, -2.2], [-3.05, 1.0, -3.86], 34], [END + 0.3, [-2.1, 2.4, -2.3], [-3.05, 1.0, -3.86], 31]),
  // 12: the question: a slow pull-back to both of them at the door.
  shot(END + 0.3, [END + 0.3, [-1.2, 1.6, -0.5], [-3.4, 1.2, -4.0], 50], [DURATION + 2, [0.4, 2.0, 0.5], [-3.4, 1.1, -4.0], 54]),
];
const shotId = (t) => { let n = 0; while (n + 1 < SHOTS.length && SHOTS[n + 1].a <= t) n++; return n; };
const UP = V(0, 1, 0);
function rawCamera(t) {
  const s = SHOTS[shotId(t)], k = s.keys; let n = 0; while (n + 1 < k.length - 1 && k[n + 1].t <= t) n++;
  const a = k[n], b = k[Math.min(n + 1, k.length - 1)];
  const u = b.t > a.t ? clamp(prog(t, a.t, b.t)) : 1, e = 0.6 * u + 0.4 * smooth(u);
  return [a.p.clone().lerp(b.p, e), a.l.clone().lerp(b.l, e), lerp(a.f, b.f, e)];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);

/* ------------------------------------------------------------------ the sound --- */

const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
// Event times used by both the picture and the sound.
const FUSE = at(2) + 0.5, LAUNCH = at(2, 1) + 0.05, FLIGHT = 0.8, BOOM = LAUNCH + FLIGHT;
const SPEAKER_ON = at(3, 1) + 0.55;
const KNOCKS = [at(8) + 0.35, at(8) + 0.75, at(8) + 1.15];
const OPEN = at(9) - 0.25;
{
  say(at(0) + 0.5, 'chime', 0.03, { pitch: 659 });
  say(at(1) + 0.55, 'pop', 0.06, { pitch: 1.2 }); say(at(1) + 0.58, 'chime', 0.06, { pitch: 1319 });
  for (const k of [at(1, 1) + 0.3, at(1, 1) + 0.7, at(1, 1) + 1.1]) say(k, 'thud', 0.09, { pitch: 1.5 });
  say(FUSE, 'crackle', 0.05, { dur: 0.7 }); say(LAUNCH, 'launch', 0.08); say(BOOM, 'boom', 0.11); say(BOOM + 0.5, 'slap', 0.1, { pitch: 0.8 }); say(BOOM + 0.85, 'trombone', 0.04);
  say(at(3, 0) + 0.2, 'rustle', 0.04); say(SPEAKER_ON - 0.1, 'click', 0.06);
  for (let k = 0; k < 4; k++) say(SPEAKER_ON + 0.1 + k * 0.52, 'birds', 0.06, { dur: 0.5 });
  say(at(3, 2) + 0.3, 'whine', 0.03);
  say(at(4, 1) + 0.1, 'pop', 0.06, { pitch: 1.4 }); say(at(4, 2) + 0.35, 'pop', 0.06, { pitch: 1.0 }); say(at(4, 2) + 0.4, 'chime', 0.05, { pitch: 988 });
  for (let k = 0; k < 4; k++) say(at(5) + k * 0.4, 'tick', 0.03, { pitch: 1.2 + 0.1 * k });
  say(at(5, 1), 'crowd', 0.04, { dur: 1.6 });
  say(at(6) + 0.5, 'click', 0.06); for (let k = 0; k < 5; k++) say(at(6) + 0.7 + k * 0.4, 'birds', 0.07, { dur: 0.4 });
  say(at(6, 1) + 0.1, 'crowd', 0.06, { dur: 1.6 }); say(at(6, 2) + 0.4, 'kaching', 0.05);
  say(at(7) + 0.45, 'click', 0.07); say(at(7) + 0.7, 'deflate', 0.06);
  say(at(7, 1) + 0.2, 'trombone', 0.05); say(at(7, 2) + 0.3, 'boing', 0.06, { pitch: 1.3 });
  for (const k of KNOCKS) say(k, 'thud', 0.12, { pitch: 1.8 });
  say(OPEN, 'creak', 0.07);
  say(at(10) + 0.2, 'chime', 0.04, { pitch: 784 });
  say(at(11, 1) + 0.25, 'whoosh', 0.06, { pitch: 1.1 }); say(at(11, 2) + 0.05, 'chime', 0.06, { pitch: 1047 }); say(at(11, 2) + 0.3, 'chime', 0.05, { pitch: 1319 }); say(at(11, 2) + 0.9, 'birds', 0.05, { dur: 1.2 });
  say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '88px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `3 years of <span style="color:#ff5a5a">revenge</span> 😈<br>then a <span style="color:#ffd23a">knock</span> 🚪`;
el({ position: 'relative', color: '#1a1008', webkitTextStroke: '28px #1a1008', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tag = el({ left: '0', right: '0', top: '580px', textAlign: 'center', opacity: '0' });
el({ position: 'relative', display: 'inline-block', padding: '10px 28px', borderRadius: '24px', background: 'rgba(24,16,10,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '42px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, tag, 'A made-up story 📖');
const chip = el({ left: '0', right: '0', top: '270px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '14px 32px', borderRadius: '30px', background: 'rgba(24,16,10,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '54px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 8px 20px rgba(0,0,0,.5)' }, over, QUESTION.shown);
const COLOURS = ['#ffd23a', '#ff6a5a', '#ff9a3a', '#7ad0ff', '#7dff9a', '#7dff9a', '#ffd23a', '#ff6a8a', '#ff6a5a', '#7ad0ff', '#ffd23a', '#ff8ac8'];
const showCaption = captions(LINES, styled, clock, { colours: COLOURS, top: 1200, size: 74, font: FONT, ink: '#150b18', skip: [Q] });

/* ---------------------------------------------------------------- render --- */

const COVER = 0.45;
const look = new THREE.Vector3();
const lerpV = (a, b, p) => a.clone().lerp(b, p);
const tmp = V(0, 0, 0);

function resetActors() {
  for (const p of [kevin, bob, bobN, ...WATCH]) { p.root.visible = false; p.rest(); p.skinM.color.set(p === kevin ? CAST.kevin.skin : p.skinM.color); }
  W.cakeB.visible = false; W.cakeA.visible = false; W.rocket.visible = false; W.kSign.visible = false; W.trophy.visible = false; W.clock.visible = false; W.tick.visible = false;
  towel.visible = false; partyHat.visible = false; remote.visible = false; bino.forEach((b) => (b.visible = false)); camLens.visible = false; W.speaker.visible = false; W.sparks.visible = false;
  hearts.forEach((h) => (h.visible = false)); W.notes.forEach((n) => (n.visible = false)); W.rings.forEach((r) => (r.material.opacity = 0));
  tears.count = 0; mug.visible = false; bobBin.visible = false;
}

function sparkBurst(at0, x, y, z, t, { n = 60, speed = 3.2, life = 1.0 } = {}) {
  const u = t - at0; if (u < 0 || u > life) return;
  W.sparks.visible = true; const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  for (let i = 0; i < n; i++) {
    const a = i * 2.399963, b = (i * 0.618) % 1, sp = speed * (0.45 + ((i * 7) % 10) / 12);
    const dx = Math.cos(a) * Math.sqrt(1 - (2 * b - 1) ** 2) * sp, dy = (2 * b - 1) * sp, dz = Math.sin(a) * Math.sqrt(1 - (2 * b - 1) ** 2) * sp;
    const p = V(x + dx * u, y + dy * u - 2.4 * u * u, z + dz * u), s = Math.max(0.01, 1 - u / life);
    m.compose(p, q, V(s, s, s)); W.sparks.setMatrixAt(i, m);
  }
  W.sparks.count = n; W.sparks.instanceMatrix.needsUpdate = true;
}

function weep(p, t, a, b, side = 1) {
  const u = t - a; if (u < 0 || t > b) return; const m = new THREE.Matrix4(), q = new THREE.Quaternion(); const hp = V(0, 0, 0); p.head.getWorldPosition(hp); tears.count = TEARS;
  const yaw = p.root.rotation.y, rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
  for (let i = 0; i < TEARS; i++) {
    const s = i % 2 ? 1 : -1, ph = ((u * 1.8 + i * 0.37) % 1), spread = 0.35 + (i % 3) * 0.2;
    const x = hp.x + rx * s * 0.07 + fx * 0.17 + rx * s * ph * spread * 0.5, y = hp.y - 0.0 + 0.0 - ph * 0.5 + 0.9 * (ph * (1 - ph)) * 0.3, z = hp.z + rz * s * 0.07 + fz * 0.17 + rz * s * ph * spread * 0.5;
    m.compose(V(x, y, z), q, V(1, 1, 1)); tears.setMatrixAt(i, m);
  }
  tears.instanceMatrix.needsUpdate = true;
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), li = afterEnd ? Q : beat.i, k = afterEnd ? 0 : beat.k;
  const night = li === 3;
  resetActors();

  // Day or night.
  scene.background = night ? NIGHT_BG : DAY_BG; moon.visible = night;
  light.color.set(night ? '#8aa6ff' : '#ffe9c4'); light.intensity = night ? 0.7 : 2.5;
  hemi.color.set(night ? '#4a5a9a' : '#fff4e0'); hemi.groundColor.set(night ? '#1a2a3a' : '#7a9a5a'); hemi.intensity = night ? 0.32 : 0.7;
  scene.environmentIntensity = night ? 0.08 : 0.55;
  for (const g of glassMats) { g.emissive.set(night ? '#ffd27a' : '#000000'); g.emissiveIntensity = night ? 0.9 : 0; }
  nightLamp.intensity = night ? 2.2 : 0; nightLamp.position.set(0.2, 1.8, 0.4);
  light.position.set(night ? 3 : -5, 9, 7); light.target.position.set(0, 0, -1.5); light.target.updateMatrixWorld();

  // The speaker: where it is, whether it sings.
  const chirping = (li === 3 && t >= SPEAKER_ON) || li === 4 || li === 5 || li === 6 || (li === 7 && k === 0 && t < at(7) + 0.45) || li === 11 && t >= at(11, 2) || (afterEnd);
  const loud = li === 6 && t >= at(6) + 0.55;
  const sp = W.speaker;
  const speakerOnHedge = (li === 3 && t >= at(3, 1) + 0.35) || (li >= 4 && li <= 7) || li >= 11 && false;
  sp.visible = speakerOnHedge || (li === 3 && t < at(3, 1) + 0.35);

  // Kevin's default; per phase below.
  holdAt(kevin, -3.0, 0, -1.0, 0.3); kevin.root.visible = true;
  holdAt(bob, 2.5, 0, -1.5, -0.25);

  /* ---- 0: the plan ---- */
  if (li === 0) {
    bob.root.visible = true; mug.visible = true; holdAt(bob, 2.5, 0, -1.7, -0.35); bob.arm('r', 1.7, 0, 1.9).arm('l', 0.2, 0.2, 0.2).mood(1).look(Math.sin(t * 0.7) * 0.2, 0.05 + 0.08 * Math.sin(t * 1.3));
    const sip = Math.max(0, Math.sin(t * 1.6)); bob.arm('r', 1.2 + sip * 0.9, 0.1, 1.5 + sip * 0.4);
    if (k === 0) { holdAt(kevin, -2.7, 0, -0.8, 0.5); const r = Math.sin(t * 16) * 0.08; kevin.arm('l', 0.95, 0.15, 1.5 + r).arm('r', 0.95, 0.15, 1.5 - r).mood(1).brows(-1).lean(0.1).look(0.2, 0.0).talk(0.0); kevin.head.rotation.z = Math.sin(t * 5) * 0.05; }
    else if (k === 1) { holdAt(kevin, -2.5, 0, -0.5, 0.25); kevin.arm('l', 0.3, 1.45, 0.15).arm('r', 0.2, 0.15, 0.1).mood(1).brows(-0.8).look(-0.55, -0.03).lean(0.04); kevin.head.rotation.z = 0; }
    else { kevin.root.visible = false; }
  }
  /* ---- 1: it worked; the knock; the cake ---- */
  if (li === 1) {
    if (k === 0) { holdAt(kevin, -2.5, 0, -0.5, 0.25); const u = t - at(1); const fist = ease(t, at(1) + 0.8, at(1) + 1.1); W.tick.visible = u > 0.5; kevin.arm('l', 0.4 + 0.9 * (u < 0.7 ? 1 : 0), 1.3 - 0.3 * (u < 0.7 ? 1 : 0), 0.3 + 0.4 * fist).arm('r', 0.3 + fist * 1.7, 0.2 + fist * 0.2, 0.4 + fist * 1.4).mood(1).brows(-0.3).look(-0.3 * (1 - fist), -0.05).lean(-0.06 * fist); kevin.talk(0.25 * fist * Math.abs(Math.sin(t * 9))); }
    else { kevin.root.visible = false; }
    if (k === 0) W.tick.visible = t - at(1) > 0.5;
    if (k >= 1) {
      bob.root.visible = true;
      if (k === 1) { holdAt(bob, -3.5, 0, -4.15, Math.PI); const kn = KNOCKS.map((tt) => Math.max(0, 1 - Math.abs(t - tt - 0.06) / 0.1)).reduce((a, b) => a + b, 0); bob.arm('r', 1.2 + kn * 0.3, 0.1, 1.2 + kn * 0.3).arm('l', 0.9, 0.2, 0.1).look(0, 0.0).mood(0.2); }
      else { holdAt(bob, -3.3, 0, -3.75, 0.55); bob.arm('l', 1.1, 0.2, 0.5).arm('r', 1.1, 0.2, 0.5).look(0.1, 0.02).mood(0.2).brows(0.5); bob.talk(0); }
      W.cakeB.visible = true; towel.visible = true;
      const c = front(bob, 0.62, 0.96); W.cakeB.position.copy(c); W.cakeB.rotation.y = bob.root.rotation.y; towel.position.set(c.x, c.y + 0.235, c.z); towel.rotation.set(-Math.PI / 2, 0, -bob.root.rotation.y);
      // The door shakes with each knock.
      if (k === 1) { const sh = KNOCKS.map((tt) => Math.max(0, 1 - Math.abs(t - tt) / 0.12)).reduce((a, b) => a + b, 0); W.kevinH.hinge.rotation.y = sh * 0.02; }
    }
  }
  if (li !== 1) W.kevinH.hinge.rotation.y = li >= 9 ? -1.5 : 0;

  /* ---- 2: the birthday ---- */
  if (li === 2) {
    kevin.root.visible = true; bob.root.visible = true; W.cakeA.visible = true; partyHat.visible = true;
    holdAt(kevin, -1.35, 0, -1.2, 0.0); holdAt(bob, 3.0, 0, -1.2, -0.7);
    W.cakeA.position.set(-2.3, 0.78, -1.4); W.cakeA.rotation.set(0, 0, 0); W.cakeA.userData.flames.forEach((f) => (f.scale.y = 1.6 + 0.3 * Math.sin(t * 20)));
    const sing = Math.abs(Math.sin(t * 9));
    kevin.arm('l', 0.1, 0.1, 0.1).arm('r', 0.1, 0.1, 0.1).mood(1).talk(t < LAUNCH ? 0.5 * sing : 0).look(Math.sin(t * 1.5) * 0.1, 0).brows(0.3);
    bob.arm('r', 0.9, 0.3, 0.8).arm('l', 0.2, 0.3, 0.2).mood(1).brows(-0.3).look(0.4, 0.3);
    W.rocket.visible = false;
    W.launcher.visible = true;
    if (t >= FUSE && t < LAUNCH) { W.sparks.visible = true; const m = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < 12; i++) { const a = i * 0.9 + t * 30; m.compose(V(2.2 + Math.cos(a) * 0.08, 0.68 + (i % 5) * 0.03, -1.3 + Math.sin(a) * 0.08), q, V(0.6, 0.6, 0.6)); W.sparks.setMatrixAt(i, m); } W.sparks.count = 12; W.sparks.instanceMatrix.needsUpdate = true; }
    if (t >= LAUNCH && t < BOOM) {
      const u = (t - LAUNCH) / FLIGHT; W.rocket.visible = true;
      const x = lerp(2.2, -2.3, u), y = lerp(0.7, 1.0, u) + Math.sin(u * Math.PI) * 1.4, z = -1.3 - 0.1 * u;
      W.rocket.position.set(x, y, z); W.rocket.rotation.set(0, 0, Math.PI / 2 + Math.atan2(Math.cos(u * Math.PI) * 1.4 * Math.PI / FLIGHT, 4.5 / FLIGHT) * -1 * 0 + 0);
      W.rocket.rotation.z = Math.PI / 2 + (u < 0.5 ? -0.5 + u : 0.5 - (1 - u) * 1.0);
      W.rocketFlame.scale.y = 0.8 + 0.4 * Math.sin(t * 60);
    }
    if (t >= BOOM) {
      sparkBurst(BOOM, -2.3, 1.0, -1.4, t, { n: 90, speed: 3.6, life: 1.2 });
      const u = clamp((t - BOOM) / 0.7), x = lerp(-2.3, -0.2, u), y = 0.8 + 4.0 * u * (1 - u) * 1.3 + lerp(0, 0.15, u), z = lerp(-1.4, -0.95, u);
      W.cakeA.position.set(x, y, z); W.cakeA.rotation.set(u * 5, u * 3, u * 4 * (1 - u) + (u >= 1 ? 0 : 0));
      if (u >= 1) { W.cakeA.position.set(-0.22, 0.95, -0.95); W.cakeA.rotation.set(Math.PI / 2 + 0.1, 0.3, 0.2); }
      // Soot and big eyes.
      const soot = ease(t, BOOM + 0.1, BOOM + 0.3); kevin.skinM.color.set(new THREE.Color(CAST.kevin.skin).lerp(new THREE.Color('#2e2824'), soot));
      kevin.brows(1).mood(-0.8 * soot + 0.4 * (1 - soot)).talk(0.0).arm('l', 0.0, 0.4, 0.4).arm('r', 0.0, 0.4, 0.4).look(0.7 * Math.min(1, soot * 2) * (u > 0.5 ? 1 : 0.2), 0);
      kevin.head.rotation.z = 0.2 * soot; kevin.lean(-0.1 * soot);
    }
  }
  if (li === 2 && t < BOOM) { /* the cake stays on the table until the blast */ }

  /* ---- 3: night: the sneak, the speaker, 3 a.m. ---- */
  if (li === 3) {
    nightLamp.position.set(0.2, 1.8, 0.4);
    if (k === 0) { kevin.root.visible = true; const u = ease(t, at(3), at(3, 1) - 0.1); holdAt(kevin, lerp(-3.0, -0.8, u), 0, lerp(-0.2, -0.3, u), Math.PI / 2 - 0.3); kevin.walk(t * 6, u < 1 ? 0.7 : 0).lean(0.18).arm('r', 0.9, 0.0, 1.0).arm('l', 0.1, 0.2, 0.2).mood(0.8).brows(-0.5).look(-0.3, 0.05); sp.position.copy(kevin.arms.r.hand.getWorldPosition(tmp)); sp.rotation.set(0, 0, 0); sp.scale.setScalar(1.2); }
    if (k >= 1) {
      kevin.root.visible = true; holdAt(kevin, -0.95, 0, -0.25, Math.PI / 2 + 0.4); const u = ease(t, at(3, 1), at(3, 1) + 0.35);
      kevin.arm('r', 1.45, 0.05, 0.3 - 0.2 * u).arm('l', 0.1, 0.2, 0.2).lean(0.3).mood(1).brows(-0.6).look(0.25, 0.1);
      sp.scale.setScalar(1.2);
      if (u < 1 && t < at(3, 1) + 0.35) sp.position.copy(kevin.arms.r.hand.getWorldPosition(tmp)); else { sp.position.copy(SPK); sp.rotation.set(0, Math.PI / 2, 0); sp.scale.setScalar(1.2); }
    }
    if (k === 2) { bobN.root.visible = true; holdAt(bobN, 2.6, 0, -1.2, -0.8); bobN.arm('l', 1.5, 0.3, 1.4).arm('r', 0.3, 0.4, 0.2).look(-0.6, -0.1).mood(-0.3).brows(0.8).blink(0.0); bobN.head.rotation.z = Math.sin(t * 9) * 0.05; W.clock.visible = true; W.clock.position.set(1.15, 2.1, -0.2); W.clock.rotation.set(0, 0.25, 0.07 * Math.sin(t * 40)); W.clock.scale.setScalar(1.4); }
  }
  // The little light when it sings; rings and notes.
  if (sp.visible && li !== 3 || (li === 3 && t >= SPEAKER_ON)) {
    if (li !== 3) { sp.position.copy(SPK); sp.rotation.set(0, Math.PI / 2, 0); sp.scale.setScalar(1.2); }
    const on = chirping && !(li === 7 && t >= at(7) + 0.45);
    W.led.material.color.set(li === 7 && t >= at(7) + 0.45 ? '#ff3a3a' : '#35ff6a');
    if (on) {
      W.rings.forEach((r, i) => { const ph = ((t * (loud ? 3.2 : 1.9) + i / 3) % 1); r.scale.setScalar(0.5 + ph * (loud ? 2.4 : 1.4)); r.material.opacity = (1 - ph) * 0.8; });
      W.notes.forEach((n, i) => { const ph = ((t * 0.8 + i * 0.27) % 1); n.visible = true; n.position.set(SPK.x + 0.3 + ph * 0.5 + Math.sin(ph * 9 + i) * 0.06, SPK.y + 0.1 + ph * 0.9, SPK.z + (i - 1.5) * 0.12); n.material.opacity = 1 - ph; n.scale.setScalar(1.0 + (loud ? 0.5 : 0)); n.rotation.y = 0.5; });
    }
    // The speaker shivers when it sings.
    if (on) sp.position.y += Math.sin(t * 50) * 0.003;
  }

  /* ---- 4: morning ---- */
  if (li === 4) {
    bob.root.visible = true; sp.visible = true; holdAt(bob, 1.2, 0, -0.2, -Math.PI / 2 + 0.25);
    kevin.root.visible = false;
    if (k === 0) { bob.arm('r', 1.9, 0.4, 2.0).arm('l', 0.3, 0.3, 0.3).look(0.0, 0.0).brows(0.6).mood(-0.1).talk(0.0); bob.head.rotation.z = 0.2; }
    else if (k === 1) { const u = ease(t, at(4, 1), at(4, 1) + 0.3); bino[0].visible = false; bob.arm('r', 1.8 * u + 0.3, 0.2, 1.8 * u).arm('l', 1.8 * u + 0.3, 0.2, 1.8 * u).brows(1).mood(0.9).talk(0.5 * Math.abs(Math.sin(t * 12))).look(0, 0); bob.head.rotation.x = -0.05; /* the binoculars on the head of bob */ bobBin.visible = u > 0.5; bob.head.scale.setScalar(1 + 0.04 * Math.sin(t * 20)); }
    else { bob.arm('r', 0.4, 0.2, 1.5).arm('l', 0.3, 1.1, 0.2).mood(1).brows(0.9).look(0.35, -0.05).talk(0.4 * Math.abs(Math.sin(t * 10))); W.kSign.visible = true; W.kSign.position.set(0.95, 0, 0.55); W.kSign.rotation.y = 0.55; const s = pop(t, at(4, 2) + 0.15, 0.25); W.kSign.scale.setScalar(Math.max(0.01, s)); }
  }
  /* ---- 5: bird-watchers ---- */
  if (li === 5) {
    sp.visible = true; W.kSign.visible = true; W.kSign.position.set(0.95, 0, 0.55); W.kSign.rotation.y = 0.55; W.kSign.scale.setScalar(1);
    const stand = [[1.3, -1.35], [1.3, 1.05], [1.75, -2.6], [1.45, 2.1]];
    bob.root.visible = true; holdAt(bob, 1.25, 0, -0.2, -Math.PI / 2 + 0.2); bob.arm('r', 0.6, 0.2, 0.6).arm('l', 0.6, 0.2, 0.6).mood(1).brows(0.6);
    WATCH.forEach((p, i) => {
      p.root.visible = true; const arrive = at(5) + i * 0.45, u = ease(t, arrive, arrive + 1.5), x0 = 8.5;
      holdAt(p, lerp(x0, stand[i][0], u), 0, stand[i][1] + (1 - u) * 0.0, u < 1 ? -Math.PI / 2 : -Math.PI / 2 + 0.1);
      p.walk(t * 8 + i, u > 0 && u < 1 ? 0.8 : 0); p.mood(1);
      if (u >= 1) { bino[i].visible = i !== 1; camLens.visible = i === 1; p.arm('r', 1.7, 0.1, 1.8).arm('l', 1.7, 0.1, 1.8).brows(0.6); }
    });
  }
  /* ---- 6: louder; trophy ---- */
  if (li === 6) {
    sp.visible = true; W.kSign.visible = true; W.kSign.position.set(0.95, 0, 0.55); W.kSign.rotation.y = 0.55; W.kSign.scale.setScalar(1);
    if (k === 0) { kevin.root.visible = true; holdAt(kevin, -1.0, 0, -0.25, Math.PI / 2 - 0.5); remote.visible = true; const u = ease(t, at(6) + 0.4, at(6) + 0.55); kevin.arm('r', 1.1, 0.1, 1.2).arm('l', 0.1, 0.2, 0.2).lean(0.2).mood(1).brows(-0.9).talk(0.2 + 0.5 * Math.abs(Math.sin(t * 14))).look(0.2, 0.0); remote.rotation.x = 0.1 * u; }
    const stand = [[1.3, -1.35], [1.3, 1.05], [1.75, -2.6], [1.45, 2.1]];
    if (k >= 1 || t > at(6) + 0.55) {
      bob.root.visible = true; holdAt(bob, 1.25, 0, -0.2, -Math.PI / 2 + 0.3);
      const j = (i) => Math.abs(Math.sin(t * 7 + i)) * 0.12;
      WATCH.forEach((p, i) => { p.root.visible = true; holdAt(p, stand[i][0], j(i) * (k >= 1 ? 1 : 0), stand[i][1], -Math.PI / 2 + 0.1); bino[i].visible = i !== 1 && k < 1; camLens.visible = k < 1; if (k >= 1) p.arm('r', 0.4 + Math.sin(t * 7 + i) * 0.5, 0.2, 0.3).arm('l', 2.6, 0.3, 0.4).mood(1).talk(0.6 * Math.abs(Math.sin(t * 8 + i))); else p.arm('r', 1.7, 0.1, 1.8).arm('l', 1.7, 0.1, 1.8); });
      bob.arm('r', 0.5, 0.2, 0.4).arm('l', 0.5, 0.2, 0.4).mood(1).brows(0.6).look(0.3, 0);
    }
    if (k === 0 && t <= at(6) + 0.55) { bob.root.visible = true; holdAt(bob, 1.25, 0, -0.2, -Math.PI / 2 + 0.3); bob.arm('r', 0.6, 0.2, 0.6).arm('l', 0.6, 0.2, 0.6).mood(1); WATCH.forEach((p, i) => { p.root.visible = true; holdAt(p, stand[i][0], 0, stand[i][1], -Math.PI / 2 + 0.1); bino[i].visible = i !== 1; camLens.visible = true; p.arm('r', 1.7, 0.1, 1.8).arm('l', 1.7, 0.1, 1.8); }); }
    if (k === 2) {
      W.trophy.visible = true; const u = ease(t, at(6, 2), at(6, 2) + 0.55);
      WATCH[0].arm('l', 1.6 * (1 - u) + 0.3, 0.1, 0.5).arm('r', 0.3, 0.2, 0.2);
      const hand0 = WATCH[0].arms.l.hand.getWorldPosition(tmp).clone(), bh = bob.head.getWorldPosition(V(0, 0, 0)).add(V(0, 0.4, 0.1));
      W.trophy.position.copy(hand0.clone().lerp(bh, u)); W.trophy.rotation.y = t * 2; W.trophy.scale.setScalar(1.6);
      bob.arm('r', 2.7, 0.2, 0.2).arm('l', 2.7, 0.2, 0.2).mood(1).brows(1).talk(0.4).look(0.1, -0.1);
    }
  }
  /* ---- 7: off; heartbroken; revenge ---- */
  if (li === 7) {
    sp.visible = true; W.kSign.visible = true; W.kSign.position.set(0.95, 0, 0.55); W.kSign.rotation.y = 0.55; W.kSign.scale.setScalar(1);
    if (k === 0) { kevin.root.visible = true; holdAt(kevin, -1.0, 0, -0.25, Math.PI / 2 - 0.5); remote.visible = true; const press = Math.max(0, 1 - Math.abs(t - at(7) - 0.45) / 0.12); kevin.arm('r', 1.1 + 0.2 * press, 0.1, 1.2).arm('l', 0.1, 0.2, 0.2).lean(0.15).mood(1).brows(-0.7).look(0.2, 0.0); }
    if (k >= 1) {
      bob.root.visible = true; holdAt(bob, 1.3, 0, 0.25, 0.6);
      bob.arm('r', 1.0, 0.6, 0.6).arm('l', 1.0, 0.6, 0.6).mood(-1).brows(-0.9).look(0.0, 0.25).talk(0.3 + 0.3 * Math.abs(Math.sin(t * 6))); bob.lean(0.12 + 0.04 * Math.sin(t * 8));
      bob.head.rotation.z = 0.15 * Math.sin(t * 6);
      weep(bob, t, at(7, 1), at(8));
      WATCH.forEach((p, i) => { p.root.visible = true; holdAt(p, [1.5, 1.7, 2.2, 1.9][i], 0, [-1.1, 1.8, -2.3, 2.8][i], -Math.PI / 2 + 0.3); p.arm('r', 0.2, 0.15, 0.3).arm('l', 0.2, 0.15, 0.3).mood(-0.8).brows(-0.6).look(0, 0.2).lean(0.1); });
      W.kSign.position.set(1.0, 0, -0.55); W.kSign.rotation.y = 0.5;
    }
    if (k === 2) { kevin.root.visible = true; holdAt(kevin, -1.1, 0, -0.25, Math.PI / 2 - 0.6); const j = Math.sin(t * 16); kevin.arm('l', 2.8, 0.3, 0.2).arm('r', 2.8, 0.3, 0.2).mood(1).brows(-1).talk(0.4 + 0.5 * Math.abs(j)).lean(-0.12).look(0.2, -0.2); kevin.root.position.y = Math.abs(j) * 0.08; }
  }
  /* ---- 8: the knock ---- */
  if (li === 8) {
    sp.visible = true; W.kSign.visible = true; W.kSign.position.set(0.95, 0, 0.55); W.kSign.rotation.y = 0.55; W.kSign.scale.setScalar(1);
    kevin.root.visible = true; holdAt(kevin, -1.1, 0, -0.25, Math.PI / 2 - 0.6);
    const kn = KNOCKS.map((tt) => Math.max(0, 1 - Math.abs(t - tt) / 0.1)).reduce((a, b) => a + b, 0);
    const heard = ease(t, KNOCKS[0], KNOCKS[0] + 0.2);
    kevin.arm('l', 2.8 * (1 - heard) + 0.1, 0.3, 0.2).arm('r', 2.8 * (1 - heard) + 0.1, 0.3, 0.2).mood(1 - 1.6 * heard).brows(-1 + 2 * heard).look(0.2 - 0.9 * heard, 0).lean(-0.12 * (1 - heard) + 0.05 * kn);
    kevin.head.rotation.x = 0.0; kevin.root.scale.setScalar(1 + 0.0);
  }
  /* ---- 9-11: at the door ---- */
  if (li >= 9 && li <= 11) {
    kevin.root.visible = true; bob.root.visible = true;
    holdAt(kevin, -3.5, 0, -4.5, 0.6); holdAt(bob, -3.4, 0, -3.35, Math.PI - 0.6);
    if ((li === 9 && k === 1) || (li === 10 && k >= 1)) bob.root.rotation.y = Math.PI - 1.15;   // turns so we see his face
    const talkB = (a, b) => (t >= a && t < b ? 0.5 * Math.abs(Math.sin(t * 11)) : 0);
    bob.talk(talkB(at(9), E(10))).mood(0.1).brows(0.3).look(0.1, 0.0);
    bob.arm('l', 1.1, 0.2, 0.5).arm('r', 1.1, 0.2, 0.5);
    kevin.arm('l', 0.1, 0.25, 0.1).arm('r', 0.1, 0.25, 0.1);
    if (li === 9) {
      const j = ease(t, at(9, 2), at(9, 2) + 0.25); kevin.mood(-0.2 - 0.6 * j).brows(0.9).look(0.0, 0.0).arm('r', 1.0 * j, 0.3, 1.0 * j); kevin.talk(0.5 * j); kevin.lean(-0.1 * j);
      if (k >= 2) { bob.look(0.2, 0); }
    }
    if (li === 10) {
      if (k === 0) { const u = ease(t, at(10) + 0.5, at(10) + 0.8); kevin.arm('r', 1.2 * u, 0.4 * u, 1.9 * u).mood(0.0).brows(1).talk(0.3 * u).look(0.2, 0.0); kevin.arm('r', 1.2, 0.2, 1.9); kevin.head.rotation.z = 0.15; }
      else { const u = ease(t, at(10, 1), at(10, 1) + 0.5); kevin.mood(-0.2 + 0.9 * u).brows(0.7).look(0.1, 0); kevin.arm('l', 0.3 * u, 0.3, 0.3).arm('r', 0.9 * u, 0.2, 1.7 * u); weep(kevin, t, at(10, 2) - 0.2, at(11)); }
      if (k === 2) { bob.mood(0.8).brows(0.2); }
    }
    if (li === 11) {
      kevin.mood(0.9).brows(0.8).look(0.1, 0).arm('l', 0.5, 0.3, 0.5).arm('r', 0.5, 0.3, 0.5);
      W.cakeB.visible = true; towel.visible = true; const rise = ease(t, at(11), at(11) + 0.5), c = front(bob, 0.62, 0.96 + 0.2 * rise);
      W.cakeB.position.copy(c); W.cakeB.rotation.y = bob.root.rotation.y; W.cakeB.rotation.x = -0.35 * ease(t, at(11, 1), at(11, 1) + 0.4);
      const whip = ease(t, at(11, 1) + 0.25, at(11, 1) + 0.7);
      towel.position.set(c.x + 0.9 * whip, c.y + 0.235 + 1.2 * whip, c.z + 0.2 * whip); towel.rotation.set(-Math.PI / 2 + whip * 2, whip * 3, -bob.root.rotation.y); towel.visible = whip < 0.98;
      bob.arm('l', 1.6 + 0.4 * rise, 0.2, 0.5).arm('r', 1.6 + 0.4 * rise, 0.2, 0.5).mood(1).brows(0.8).talk(talkB(at(11, 1), E(11)));
      if (t >= at(11, 1) + 0.3) {   // the icing turns to the viewer, text upright
        const face = ease(t, at(11, 1) + 0.3, at(11, 1) + 0.8);
        const cp = c.clone().add(V(0, 0.1 * face, 0));
        const toCam = rawCamera(t)[0].clone().sub(cp).normalize(), yv = V(0, 1, 0).lerp(toCam, face).normalize();
        const upProj = V(0, 1, 0).sub(yv.clone().multiplyScalar(yv.y)).normalize(), zv = upProj.clone().multiplyScalar(-1), xv = yv.clone().cross(zv).normalize();
        W.cakeB.position.copy(cp); W.cakeB.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xv, yv, zv));
      }
    }
  }
  /* ---- 12: the question ---- */
  if (afterEnd || li === 12) {
    kevin.root.visible = true; bob.root.visible = true; W.cakeB.visible = true;
    holdAt(kevin, -3.5, 0, -4.35, 0.7); holdAt(bob, -3.2, 0, -3.4, Math.PI - 0.7);
    kevin.mood(1).brows(0.5).look(0.2, 0.1).arm('r', 1.1, 0.2, 0.6).arm('l', 1.1, 0.2, 0.6);
    bob.mood(1).brows(0.4).look(0.0, 0).arm('l', 1.1, 0.2, 0.5).arm('r', 1.1, 0.2, 0.5).lean(0.02 * Math.sin(t * 3));
    const c = front(bob, 0.62, 1.0); W.cakeB.position.copy(c); W.cakeB.rotation.y = bob.root.rotation.y; W.cakeB.rotation.x = -0.3; towel.visible = false;
    hearts.forEach((h, i) => { const ph = ((t * 0.5 + i / 6) % 1); h.visible = true; h.position.set(-3.45 + Math.sin(i * 2.1 + t) * 0.5, 1.9 + ph * 1.0, -3.9 + (i % 2) * 0.3); h.material.opacity = Math.min(1, ph * 6) * (1 - ph); h.scale.setScalar(0.8 + 0.5 * ph); });
  }
  W.cakeA.visible = li === 2;
  if (li === 2 && t < BOOM) W.cakeA.visible = true;

  /* ---- chips ---- */
  let ch = ['', 0];
  if (!coverStill && t > 2.8) {
    const q = pop(t, beat.a + 0.1);
    if (li === 0 && k === 1) ch = ['📝 the plan', q];
    else if (li === 1 && k === 0) ch = ['✅ it worked', q];
    else if (li === 1 && k === 2) ch = ['🍰 a cake?!', q];
    else if (li === 2 && k === 0) ch = ['⏪ 3 years earlier', q];
    else if (li === 2 && k === 1) ch = ['🎆 fireworks', q];
    else if (li === 3 && k === 0) ch = ['🌙 night mission', q];
    else if (li === 3 && k === 2) ch = ['⏰ 3:00 a.m.', q];
    else if (li === 4 && k === 1) ch = ['🔭 a rare bird?', q];
    else if (li === 4 && k === 2) ch = ['🪧 “Kevin”', q];
    else if (li === 5) ch = ['🧳 bird-watchers', q];
    else if (li === 6 && k === 0) ch = ['🔊 volume up', q];
    else if (li === 6 && k === 2) ch = ['🏆 a trophy', q];
    else if (li === 7 && k === 1) ch = ['😭 heartbroken', q];
    else if (li === 7 && k === 2) ch = ['😈 revenge!', q];
    else if (li === 8) ch = ['🚪 knock knock', q];
    else if (li === 9 && k === 2) ch = ['📅 week one', q];
    else if (li === 10 && k === 0) ch = ['🐦 named after…', q];
    else if (li === 11 && k === 2) ch = ['🍰 thanks for the bird', q];
  }
  chipShow('', 0);   // no text at the top: the captions say it all
  const fade = coverStill ? 1 : 1 - ease(t, 2.4, 2.8);
  headline.style.display = 'none'; tag.style.display = 'none'; chip.style.display = 'none';
  if (coverStill) over.querySelectorAll('.cap').forEach(() => {});
  showCaption(coverStill ? -1 : t);
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(coverStill ? 0 : asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;

  // Camera.
  const id = shotId(t), p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  camera.position.copy(p); camera.up.copy(UP); look.copy(l); camera.lookAt(look);
  if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }
  composer.render();
}

// Binoculars on Bob's face (his own, for the "rare bird" moment).
var bobBin;
bobBin = binoculars(); bob.head.add(bobBin); bobBin.position.set(0, 0.02, 0.24); bobBin.scale.setScalar(1.7); bobBin.visible = false;

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'whimsy', seed: 4417, level: 0.55, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(4), kind: 'device' }, { start: at(4), end: at(8), kind: 'statement' }, { start: at(8), end: END, kind: 'reveal' }, { start: END, end: DURATION, kind: 'cta' }] },
  mix: { voice: 'lively', sounds: 0.5 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2) },
});
