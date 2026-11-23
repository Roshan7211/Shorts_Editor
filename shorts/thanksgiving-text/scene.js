/*
 * "One wrong text, nine Thanksgivings": Wanda's kitchen in Arizona, Jamal's classroom, two phones with the real messages
 * (CBS, 18 Nov 2016), and a Thanksgiving table that fills up. Voice from 0.0 s, no captions, moving camera, a hard cut only
 * between places or beats. Everything is built to scale in metres (world.js). Phones are free-floating rigs with a hand; a
 * phone insert hides the holder so the camera can sit where their eyes are.
 *
 *   0  Wanda in her kitchen, texting                     1  the text goes out; cut to the classroom
 *   2  Jamal at his desk, the phone buzzes               3  "Who is this?"
 *   4  "Your grandma."                                   5  a photo is asked for, sent, laughed at
 *   6  the selfie; "Can I still get a plate?"            7  Wanda reads it and does not say sorry
 *   8  "Of course you can... feed everyone."             9  the door; they meet; Thanksgiving; the plate
 *   10 190,000 shares                                    11 "They kept going"
 *   12 nine Thanksgivings                                13 the diagnosis; the tradition continues
 *   14 the film on the TV                                15 the question
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth, rng } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { buildHouse, buildTable, buildSchool, buildPhone, chair, put } from './world.js';
import { buildPerson } from './people2.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const TAU = Math.PI * 2;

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
  fov: 36, tint: '#fff1dc', backdrop: ['#f2d9b0', '#f2d9b0'], envIntensity: 0.5,
  hemi: ['#fff1dc', '#8a6a4a', 0.5], key: { color: '#ffe6c0', intensity: 2.4, position: [-4, 5, 6] }, shadow: 9,
  lens: null, bloom: null, ao: { radius: 0.35, thickness: 1.2, blend: 0.55 }, softShadows: true, shadowMap: 4096,
  film: { grain: 0.01, vignette: 0.18, aberration: 0, warmth: 0.04, saturation: 1.06, contrast: 1.06 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.0;
camera.near = 0.05; camera.far = 80; camera.updateProjectionMatrix();
scene.add(light.target);
Object.assign(light.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); light.shadow.camera.updateProjectionMatrix();
light.shadow.bias = -0.0004; light.shadow.normalBias = 0.025;

/* ---------------------------------------------------------------- the world --- */

const SX = 60;                                   // the classroom is built beside the house
const house = buildHouse(); scene.add(house);
const school = buildSchool(); school.position.set(SX, 0, 0); scene.add(school);
const table = buildTable(); table.position.set(0, 0, -1.6); house.add(table);
const houseLamp = new THREE.PointLight('#ffd9a0', 5, 9, 1.6); houseLamp.position.set(0, 2.3, -1.2); house.add(houseLamp);
const kitchenLamp = new THREE.PointLight('#ffe2b4', 3, 7, 1.6); kitchenLamp.position.set(-3.0, 2.2, -2.0); house.add(kitchenLamp);
const schoolLamp = new THREE.PointLight('#f4f6ff', 6, 10, 1.4); schoolLamp.position.set(0, 2.6, 0.4); school.add(schoolLamp);

const SKIN_LIGHT = ['#f1c9a5', '#e5b48f', '#e8bd9a'];
const WANDA_LOOK = { seed: 5, kind: 'dress', female: true, skinColour: '#f0c8a4', hairColour: '#b9b4ac', longHair: true, topColour: '#4a7684', bottomColour: '#2f3440', glasses: false, scale: 0.95 };
const wanda = buildPerson(WANDA_LOOK), wandaT = buildPerson({ ...WANDA_LOOK, seated: true });
const ribbon = (() => { const g = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: '#ff5fa2', roughness: 0.4, emissive: '#c02060', emissiveIntensity: 0.25 }); for (const s of [-1, 1]) { const loop = put(g, new THREE.TorusGeometry(0.02, 0.006, 8, 14), m, s * 0.012, 0.014, 0, false); loop.rotation.z = s * 0.5; } for (const s of [-1, 1]) { const tail = put(g, new THREE.CapsuleGeometry(0.006, 0.03, 4, 6), m, s * 0.01, -0.025, 0, false); tail.rotation.z = s * 0.25; } return g; })();
ribbon.scale.setScalar(0.6); ribbon.position.set(0.1, 0.5, 0.122); wandaT.torso.add(ribbon); ribbon.visible = false;
scene.add(wanda.root, wandaT.root);
const jamalH = buildPerson({ seed: 9, kind: 'staff', female: false, skinColour: '#7a4f34', hairColour: '#15100c', topColour: '#3d4f78', bottomColour: '#2a2f3a', seated: true }); scene.add(jamalH.root);
const jamalS = buildPerson({ seed: 9, kind: 'staff', female: false, skinColour: '#7a4f34', hairColour: '#15100c', topColour: '#3d4f78', bottomColour: '#2a2f3a', seated: true }); scene.add(jamalS.root);
const jamalStand = buildPerson({ seed: 9, kind: 'staff', female: false, skinColour: '#7a4f34', hairColour: '#15100c', topColour: '#3d4f78', bottomColour: '#2a2f3a' }); scene.add(jamalStand.root);
const teacher = buildPerson({ seed: 21, kind: 'dress', female: true, topColour: '#7a3b34', hairColour: '#3a2a1e', longHair: true }); teacher.root.position.set(SX - 1.2, 0, -3.9); teacher.root.rotation.y = Math.PI; scene.add(teacher.root);
// Classmates (seated in the desks); Jamal's is row 2, column 1.
const rand = rng(33);
const classmates = school.desks.map((d, i) => {
  if (d.row === 2 && d.col === 1) return null;
  const p = buildPerson({ seed: 200 + i, kind: rand() < 0.5 ? 'staff' : 'dress', seated: true, scale: 0.94, detail: d.row < 3 });
  p.root.position.set(SX + d.x, 0, d.z + 0.62); p.root.rotation.y = Math.PI; scene.add(p.root);
  return { p, phase: rand() * 6 };
}).filter(Boolean);
const JD = school.desks.find((d) => d.row === 2 && d.col === 1);
const JAMAL_SEAT = V(SX + JD.x, 0, JD.z + 0.62);
jamalS.root.position.copy(JAMAL_SEAT); jamalS.root.rotation.y = Math.PI;

// Family and a table of chairs. The two stars sit on the far side, facing the camera and the window glow behind them.
const FAMILY = [
  { x: -0.9, z: 0, name: 'a', skin: SKIN_LIGHT[0], suit: '#7a3b34' }, { x: -0.3, z: 0, name: 'b', skin: SKIN_LIGHT[1], suit: '#40344f' },
  { x: 0.9, z: 0, name: 'c', skin: SKIN_LIGHT[2], suit: '#2f4a5a' },
];
const seatAt = (x, z, yawPerson, fabric) => { const c = chair(fabric); c.position.set(x, 0, z); c.rotation.y = yawPerson - Math.PI; house.add(c); return c; };
const T0 = V(0, 0, -1.6);
const SEATS = [   // [x, z, person yaw]: far side faces +z (yaw 0), near side faces -z (yaw PI), ends face in
  [-0.9, -2.46, 0], [-0.3, -2.46, 0], [0.3, -2.46, 0], [0.9, -2.46, 0],
  [-0.9, -0.74, Math.PI], [-0.3, -0.74, Math.PI], [0.3, -0.74, Math.PI], [0.9, -0.74, Math.PI],
  [1.7, -1.6, -Math.PI / 2], [-1.7, -1.6, Math.PI / 2],
];
SEATS.forEach(([x, z, yaw], i) => seatAt(x, z, yaw, ['#cdb894', '#bfae8e', '#d6c4a2', '#b9a47e'][i % 4]));
const WANDA_SEAT = SEATS[1], JAMAL_SEAT_T = SEATS[2];            // side by side, far side
const guests = [0, 3, 4, 5, 6, 7, 8, 9].map((s, n) => {
  const [x, z, yaw] = SEATS[s], isF = n % 2 === 0;
  const p = buildPerson({ seed: 300 + n * 7, seated: true, kind: isF ? 'dress' : 'staff', skinColour: SKIN_LIGHT[n % 3], scale: n === 3 ? 0.85 : 0.97 });
  p.root.position.set(x, 0, z); p.root.rotation.y = yaw; scene.add(p.root); return { p, yaw, phase: rand() * 6, s };
});
jamalH.root.position.set(JAMAL_SEAT_T[0], 0, JAMAL_SEAT_T[1]); jamalH.root.rotation.y = 0;
const wandaSeatP = V(WANDA_SEAT[0], 0, WANDA_SEAT[1]);

/* -------------------------------------------------------------- phones, hand --- */

function buildRig(skin, sleeve) {
  const g = new THREE.Group(), phone = buildPhone(); g.add(phone);
  const hand = new THREE.Group(); g.add(hand);
  const sk = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.6 });
  // Everything but the thumb sits behind the phone, so nothing crosses the screen.
  put(hand, new THREE.CapsuleGeometry(0.03, 0.04, 6, 12), sk, 0.0, -0.045, -0.03, false);
  for (let k = 0; k < 4; k++) { const f = put(hand, new THREE.CapsuleGeometry(0.0085, 0.03, 4, 8), sk, 0.04, -0.045 + k * 0.026, -0.015, false); f.rotation.z = Math.PI / 2; }
  const thumb = put(hand, new THREE.CapsuleGeometry(0.0095, 0.045, 4, 8), sk, -0.043, -0.03, 0.002, false); thumb.rotation.z = -0.15;
  put(hand, new THREE.CapsuleGeometry(0.036, 0.4, 6, 12), new THREE.MeshStandardMaterial({ color: sleeve, roughness: 0.85 }), 0.0, -0.3, -0.05, false);
  return Object.assign(g, { phone, thumb });
}
const rigW = buildRig('#f0c8a4', '#4a7684'); scene.add(rigW);
const rigJ = buildRig('#7a4f34', '#3d4f78'); scene.add(rigJ);
const rigS = buildRig('#7a4f34', '#3d4f78'); scene.add(rigS);

const WANDA_K = V(-3.35, 0, -1.4);          // in her kitchen, facing the room (+x)
const wandaPose = (t) => {
  if (t < at(9)) return { pos: WANDA_K, ry: Math.PI / 2, seated: false };
  if (t < at(9, 2)) return { pos: V(1.0, 0, 1.55), ry: 0, seated: false };                      // in the hall by the door
  return { pos: wandaSeatP, ry: 0, seated: true };
};
/** A phone held in front of a person's chest, its screen to their face: {pos, quat, up, normal}. */
function rigPose(who, t) {
  const j = (a, b) => Math.sin(t * a) * b;
  let base, ry, h = 1.22, off = [0.1, 0.32];
  if (who === 'W') { base = WANDA_K; ry = Math.PI / 2; }
  else if (who === 'J') { base = JAMAL_SEAT; ry = Math.PI; h = 0.98; off = [0.05, 0.3]; }
  else { base = V(0.0, 0, -1.6); ry = Math.PI; h = 1.22; off = [0, 0.0]; }
  const px = base.x + off[0] * Math.cos(ry) + off[1] * Math.sin(ry), pz = base.z - off[0] * Math.sin(ry) + off[1] * Math.cos(ry);
  const pos = V(px + j(1.3, 0.003), h + j(1.7, 0.003), pz + j(1.1, 0.003));
  const e = new THREE.Euler(-0.62 + j(0.9, 0.02), ry + Math.PI + j(0.7, 0.025), j(0.6, 0.015), 'YXZ'), quat = new THREE.Quaternion().setFromEuler(e);
  return { pos, quat, normal: V(0, 0, 1).applyQuaternion(quat), up: V(0, 1, 0).applyQuaternion(quat) };
}
/** An insert shot: the camera in front of a phone's screen. */
const insert = (who, dist, f, drift = 0.04) => (t, t0 = 0) => {
  const r = rigPose(who, t), d = dist + drift * (t - t0), p = r.pos.clone().addScaledVector(r.normal, d).addScaledVector(r.up, 0.004);
  return [p, r.pos.clone().addScaledVector(r.up, -0.004), f, r.up];
};

/* ----------------------------------------------------------- the conversation --- */

const GRANDSON = 'Thanksgiving is at my house on Nov. 24 at 3:00 p.m. Let me know if you\'re coming.';
const events = {
  W: [
    { t: at(0, 2) + 0.7, from: 'me', text: GRANDSON },
    { t: at(4) + 0.1, from: 'them', text: 'Who is this?' },
    { t: C(4, 1) + 0.15, from: 'me', text: 'Your grandma 😊' },
    { t: at(5, 1) + 0.4, from: 'me', image: 'grandma' },
    { t: at(6, 1) + 0.1, from: 'them', image: 'selfie' },
    { t: at(6, 1) + 0.9, from: 'them', text: 'You not my grandma' },
    { t: at(6, 2) + 0.35, from: 'them', text: 'Can I still get a plate tho?' },
    { t: at(8, 1) + 0.35, from: 'me', text: 'Of course you can. That\'s what grandma\'s do…feed everyone.' },
  ],
  J: [
    { t: at(2, 1) + 0.15, from: 'them', text: GRANDSON },
    { t: at(3, 2) + 0.1, from: 'me', text: 'Who is this?' },
    { t: at(4, 1) + 0.15, from: 'them', text: 'Your grandma 😊' },
    { t: at(5, 1) + 0.4, from: 'them', image: 'grandma' },
  ],
};
const typing = { W: [[at(4) - 0.7, at(4) + 0.1], [at(6, 1) - 0.4, at(6, 1) + 0.1], [at(6, 1) + 0.5, at(6, 1) + 0.9], [at(6, 2) - 0.2, at(6, 2) + 0.35]], J: [[at(4, 1) - 0.5, at(4, 1) + 0.15], [at(5) - 0.1, at(5, 1) + 0.4]] };
const msgsAt = (who, t, limit = 4) => { const m = events[who].filter((e) => e.t <= t); const lastBig = m.slice(-limit); return lastBig; };
const inWindow = (w, t) => w.some(([a, b]) => t >= a && t < b);

/* --------------------------------------------------------------- the camera --- */

const S = (x, y, z) => [SX + x, y, z];
const shot = (a, ...keys) => ({ a, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const dyn = (a, fn, t0 = a) => ({ a, fn: (t) => fn(t, t0) });
const JH = [SX + JD.x, 1.3, JD.z + 0.62];                // Jamal's head
const WH = [WANDA_K.x, 1.45, WANDA_K.z];                 // Wanda's head
const SHOTS = [
  // 0: the kitchen: wide, then Wanda, then her phone.
  shot(0, [0, [2.6, 1.55, 1.4], [-3.0, 1.2, -1.5], 42], [at(0, 1) - 0.05, [1.6, 1.5, 0.7], [-3.1, 1.25, -1.45], 38]),
  shot(at(0, 1), [at(0, 1), [-1.5, 1.55, -0.3], [WH[0] + 0.1, 1.4, WH[2]], 38], [at(0, 2) - 0.05, [-1.8, 1.58, -0.5], [WH[0] + 0.1, 1.42, WH[2]], 34]),
  dyn(at(0, 2), insert('W', 0.34, 30)),
  // 1: the text is sent; cut to the classroom.
  dyn(at(1), insert('W', 0.4, 30), at(1)),
  shot(at(1, 1), [at(1, 1), S(3.6, 1.8, 3.9), S(-0.6, 1.2, -1.2), 42], [at(2) - 0.05, S(3.2, 1.75, 3.7), S(-0.4, 1.2, -1.0), 42]),
  // 2: Jamal at his desk.
  shot(at(2), [at(2), S(2.6, 1.6, 4.0), JH, 38], [at(2, 1) - 0.05, S(1.5, 1.5, 3.2), JH, 36]),
  shot(at(2, 1), [at(2, 1), S(0.9, 1.35, 0.1), [JH[0], 1.18, JH[2]], 34], [at(3) - 0.05, S(0.7, 1.35, 0.3), [JH[0], 1.18, JH[2]], 31]),
  // 3: "His name was Jamal." / the phone.
  shot(at(3), [at(3), S(1.0, 1.4, -0.2), [JH[0], 1.2, JH[2]], 32], [at(3, 1) - 0.05, S(0.7, 1.4, 0.1), [JH[0], 1.2, JH[2]], 29]),
  dyn(at(3, 1), insert('J', 0.38, 30), at(3, 1)),
  // 4: the house; her reply.
  shot(at(4), [at(4), [-1.6, 1.5, -0.7], [WH[0] + 0.1, 1.45, WH[2]], 34], [at(4, 1) - 0.05, [-1.9, 1.52, -0.8], [WH[0] + 0.1, 1.45, WH[2]], 31]),
  dyn(at(4, 1), insert('W', 0.38, 30), at(4, 1)),
  // 5: a photo is asked for (his phone), sent (hers), and he laughs.
  dyn(at(5), insert('J', 0.38, 30), at(5)),
  dyn(at(5, 1), insert('W', 0.36, 30), at(5, 1)),
  shot(at(5, 2), [at(5, 2), S(0.9, 1.3, 0.0), [JH[0], 1.2, JH[2]], 32], [at(6) - 0.05, S(0.75, 1.3, 0.2), [JH[0], 1.2, JH[2]], 29]),
  // 6: the selfie; then her phone for the replies.
  shot(at(6), [at(6), S(1.2, 1.5, 0.1), [JH[0] - 0.05, 1.28, JH[2]], 30], [at(6, 1) - 0.05, S(1.0, 1.5, 0.35), [JH[0] - 0.05, 1.28, JH[2]], 28]),
  dyn(at(6, 1), insert('W', 0.38, 30), at(6, 1)),
  // 7: Wanda reads it and does not say sorry.
  shot(at(7), [at(7), [-1.0, 1.55, -0.6], [WANDA_K.x, 1.4, WANDA_K.z], 32], [at(8) - 0.05, [-1.3, 1.55, -0.75], [WANDA_K.x, 1.38, WANDA_K.z], 29]),
  // 8: the reply; then the laden table: "feed everyone".
  dyn(at(8), insert('W', 0.38, 30), at(8)),
  shot(at(8, 2), [at(8, 2), [0.5, 1.75, 1.4], [0.0, 0.9, -1.7], 40], [at(9) - 0.05, [0.3, 1.7, 0.6], [0.0, 0.9, -1.7], 36]),
  // 9: the door; the meeting; the table; his plate.
  shot(at(9), [at(9), [1.0, 1.5, 0.1], [1.8, 1.15, 3.4], 38], [at(9, 1) - 0.05, [1.1, 1.5, 0.3], [1.8, 1.15, 3.4], 36]),
  shot(at(9, 1), [at(9, 1), [-0.7, 1.45, 1.0], [1.45, 1.25, 2.0], 36], [at(9, 2) - 0.05, [-0.5, 1.45, 1.1], [1.45, 1.25, 2.0], 34]),
  shot(at(9, 2), [at(9, 2), [0.0, 1.55, 1.2], [0.0, 1.0, -2.2], 46], [at(9, 3) - 0.05, [0.1, 1.5, 0.9], [0.0, 1.0, -2.2], 42]),
  shot(at(9, 3), [at(9, 3), [0.7, 1.2, 0.6], [JAMAL_SEAT_T[0] - 0.1, 0.98, JAMAL_SEAT_T[1]], 32], [at(10) - 0.05, [0.5, 1.2, 0.2], [JAMAL_SEAT_T[0] - 0.1, 1.0, JAMAL_SEAT_T[1]], 29]),
  // 10: the screenshot goes round.
  dyn(at(10), insert('S', 0.36, 30, 0.02), at(10)),
  // 11: "But here's the twist. They kept going."
  shot(at(11), [at(11), [-1.2, 1.5, 0.2], [0.0, 1.1, -2.3], 40], [at(11, 1) - 0.05, [-0.6, 1.5, 0.4], [0.0, 1.1, -2.3], 40]),
  shot(at(11, 1), [at(11, 1), [1.4, 1.4, 0.9], [-0.1, 1.15, -2.4], 40], [at(12) - 0.05, [0.5, 1.45, 1.1], [-0.1, 1.15, -2.4], 40]),
  // 12: nine of them: a slow orbit round the table.
  shot(at(12), [at(12), [2.4, 1.6, 0.6], [0.0, 1.0, -1.8], 42], [at(12, 1), [0.0, 1.9, 1.9], [0.0, 1.0, -1.8], 44], [at(13) - 0.05, [-2.2, 1.6, 0.8], [0.0, 1.0, -1.8], 42]),
  // 13: the diagnosis, and the tradition carries on.
  shot(at(13), [at(13), [-0.1, 1.4, -0.7], [WANDA_SEAT[0], 1.12, WANDA_SEAT[1]], 33], [at(13, 1) - 0.05, [-0.2, 1.38, -0.9], [WANDA_SEAT[0], 1.1, WANDA_SEAT[1]], 30]),
  shot(at(13, 1), [at(13, 1), [0.3, 1.4, -0.2], [0.0, 1.15, -2.4], 34], [at(14) - 0.05, [0.0, 1.5, 0.3], [0.0, 1.15, -2.4], 36]),
  // 14: the film on the TV, then back to the table.
  shot(at(14), [at(14), [0.9, 1.7, -1.2], [4.37, 1.65, 0.1], 38], [at(14, 1) - 0.05, [2.2, 1.65, -0.5], [4.37, 1.65, 0.1], 30]),
  shot(at(14, 1), [at(14, 1), [0.8, 1.4, 0.6], [0.0, 1.2, -2.4], 34], [END + 0.2, [0.4, 1.4, 0.9], [0.0, 1.2, -2.4], 34]),
  // 15: the question: the whole table, easing back.
  shot(END + 0.2, [END + 0.2, [0.0, 1.8, 2.2], [0.0, 1.0, -2.2], 46], [DURATION + 2, [0.0, 2.1, 3.0], [0.0, 1.0, -2.2], 48]),
];
const shotId = (t) => { let n = 0; while (n + 1 < SHOTS.length && SHOTS[n + 1].a <= t) n++; return n; };
const UP = V(0, 1, 0);
function rawCamera(t) {
  const s = SHOTS[shotId(t)];
  if (s.fn) return s.fn(t);
  const k = s.keys; let n = 0; while (n + 1 < k.length - 1 && k[n + 1].t <= t) n++;
  const a = k[n], b = k[Math.min(n + 1, k.length - 1)];
  const u = b.t > a.t ? clamp(prog(t, a.t, b.t)) : 1, e = 0.6 * u + 0.4 * smooth(u);
  return [a.p.clone().lerp(b.p, e), a.l.clone().lerp(b.l, e), lerp(a.f, b.f, e), UP];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);

/* ---------------------------------------------------------------- the places --- */

/** 0: Wanda's house; 1: the classroom. */
const placeAt = (t) => (t >= at(1, 1) && t < at(4) ? 1 : t >= at(5) && t < at(5, 1) ? 1 : t >= at(5, 2) && t < at(6, 1) ? 1 : 0);
const insidePhone = (t, w) => { const s = SHOTS[shotId(t)]; return !!s.fn && s.who === w; };
// Mark which phone each insert shows, to hide its holder.
[[2, 'W'], [3, 'W'], [4, 'J'], [5, 'J'], [6, 'W'], [7, 'W'], [8, 'W'], [9, 'W'], [10, 'W']];

/* ------------------------------------------------------------------ the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.12, 'tick', 0.04, { pitch: 1.2 }); for (let k = 0; k < 5; k++) say(at(0, 2) - 0.1 + k * 0.12, 'tick', 0.03, { pitch: 1.4 + (k % 3) * 0.2 });
  say(at(0, 2) + 0.7, 'whoosh', 0.07, { pitch: 1.3 }); say(at(0, 2) + 0.75, 'pop', 0.06, { pitch: 1.1 });
  say(at(1, 1) + 0.05, 'whoosh', 0.05, { pitch: 0.8 });
  say(at(2, 1) + 0.15, 'chime', 0.06, { pitch: 1319 }); say(at(2, 1) + 0.35, 'chime', 0.05, { pitch: 1568 });
  say(at(3, 2) + 0.1, 'pop', 0.05, { pitch: 1.0 });
  say(at(4) + 0.1, 'chime', 0.05, { pitch: 1319 }); say(C(4, 1) + 0.15, 'pop', 0.05, { pitch: 1.2 });
  say(at(4, 1) + 0.15, 'chime', 0.05, { pitch: 1568 });
  say(at(5, 1) + 0.4, 'whoosh', 0.05, { pitch: 1.1 }); say(at(5, 1) + 0.45, 'pop', 0.05);
  say(at(5, 2) + 0.6, 'boing', 0.04, { pitch: 1.2 });
  say(at(6, 1) + 0.1, 'chime', 0.05, { pitch: 1175 }); say(at(6, 1) + 0.9, 'chime', 0.05, { pitch: 1319 }); say(at(6, 2) + 0.35, 'chime', 0.05, { pitch: 1568 });
  say(at(8) + 0.25, 'tick', 0.03, { pitch: 1.3 }); for (let k = 0; k < 6; k++) say(at(8, 1) - 0.1 + k * 0.1, 'tick', 0.03, { pitch: 1.3 + (k % 3) * 0.2 });
  say(at(8, 1) + 0.35, 'whoosh', 0.06, { pitch: 1.3 }); say(at(8, 1) + 0.4, 'pop', 0.05, { pitch: 1.1 });
  say(at(8, 2) + 0.15, 'kaching', 0.04, { pitch: 1.0 });
  say(at(9) + 0.6, 'chime', 0.05, { pitch: 988 }); say(at(9) + 0.95, 'chime', 0.05, { pitch: 784 });
  say(at(9, 1) + 0.3, 'pop', 0.05, { pitch: 1.2 });
  say(at(9, 2) + 0.1, 'whoosh', 0.04, { pitch: 0.9 }); say(at(9, 3) + 0.4, 'click', 0.05); say(at(9, 3) + 0.7, 'pop', 0.05, { pitch: 1.1 });
  for (let k = 0; k < 26; k++) say(at(10) + 0.1 + k * ((E(10) - at(10) - 0.4) / 26), 'tick', 0.025, { pitch: 1.2 + (k % 5) * 0.1 });
  say(at(11) + 0.2, 'whoosh', 0.05, { pitch: 0.8 });
  for (let k = 0; k < 9; k++) say(at(12) + 0.1 + k * ((C(12, 1) - at(12) - 0.2) / 9), 'pop', 0.045, { pitch: 0.9 + k * 0.06 });
  say(at(13) + 0.3, 'chime', 0.045, { pitch: 880 }); say(at(13, 1) + 0.3, 'chime', 0.05, { pitch: 1047 });
  say(at(14) + 0.3, 'whoosh', 0.05, { pitch: 1.0 }); say(at(14, 1) + 0.3, 'pop', 0.05, { pitch: 1.2 });
  say(at(15) + 0.2, 'click', 0.06); say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '88px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `One wrong text.<br><span style="color:#ffb84a">9 Thanksgivings</span> 🦃`;
el({ position: 'relative', color: '#1d1209', webkitTextStroke: '28px #1d1209', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const place = el({ left: '0', right: '0', top: '560px', textAlign: 'center', opacity: '0' });
el({ position: 'relative', display: 'inline-block', padding: '12px 30px', borderRadius: '26px', background: 'rgba(30,22,14,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '44px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, place, '📍 Arizona, USA');
const chip = el({ left: '0', right: '0', top: '270px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '14px 32px', borderRadius: '30px', background: 'rgba(30,22,14,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '56px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

const COVER = 0.4;
const look = new THREE.Vector3(), upv = new THREE.Vector3();
const filmTV = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 540; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 1024, 540); g.addColorStop(0, '#1b1230'); g.addColorStop(1, '#6a2a1a'); x.fillStyle = g; x.fillRect(0, 0, 1024, 540); x.fillStyle = '#ffd9a0'; x.textAlign = 'center'; x.font = `800 70px ${FONT}`; x.fillText('THE', 512, 200); x.fillText('THANKSGIVING TEXT', 512, 290); x.fillStyle = '#ffffff'; x.font = `600 40px ${FONT}`; x.fillText('a film', 512, 370); x.fillStyle = '#34c759'; x.beginPath(); x.roundRect(250, 420, 280, 70, 34); x.fill(); x.fillStyle = '#e5e5ea'; x.beginPath(); x.roundRect(500, 440, 280, 70, 34); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const tvMat = new THREE.MeshStandardMaterial({ map: filmTV, emissive: '#ffffff', emissiveMap: filmTV, emissiveIntensity: 0.9, roughness: 0.3 });
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = afterEnd ? Q : beat.i, k = afterEnd ? 0 : beat.k;
  const pl = placeAt(t), inSchool = pl === 1;
  house.visible = !inSchool; school.visible = inSchool;
  light.position.set(inSchool ? SX - 4 : -4, 5, 6); light.target.position.set(inSchool ? SX : 0, 0, inSchool ? 0 : -2); light.target.updateMatrixWorld();

  // People: who is where.
  const wp = wandaPose(t); wanda.root.visible = !inSchool && !wp.seated; wanda.root.position.copy(wp.pos); wanda.root.rotation.y = wp.ry;
  const seatedNow = wp.seated;
  wandaT.root.visible = !inSchool && seatedNow; wandaT.root.position.copy(wp.pos); wandaT.root.rotation.y = wp.ry;
  jamalS.root.visible = inSchool; teacher.root.visible = inSchool; classmates.forEach((c) => (c.p.root.visible = inSchool));
  const atTable = t >= at(9, 2), inHall = t >= at(9, 1) && t < at(9, 2);
  jamalH.root.visible = !inSchool && atTable; jamalStand.root.visible = !inSchool && inHall;
  if (inHall) jamalStand.root.position.set(1.8, 0, 2.35), jamalStand.root.rotation.y = Math.PI;
  guests.forEach((g) => (g.p.root.visible = !inSchool && atTable));
  ribbon.visible = !coverStill && t >= at(13) - 0.1 && t < END;

  // Wanda: texting, reading, welcoming, sitting.
  const wl = ease(t, at(7), at(7) + 0.4);
  if (!seatedNow && t < at(9)) {
    const reading = t < at(8, 1) ? 1 : 0;
    wanda.look(0.0, 0.35 - wl * 0.1); wanda.lean(0.05);
    wanda.arm('r', -1.15, -0.08, -1.45); wanda.arm('l', -0.4, 0.2, -1.0);
    wanda.look(Math.sin(t * 0.8) * 0.04, 0.3);
  } else if (!seatedNow) {                                   // the hall: arms open to welcome
    const open = ease(t, at(9, 1), at(9, 1) + 0.5);
    wanda.look(0, -0.02); wanda.lean(0); wanda.arm('r', -0.6 * open, 0.9 * open, -0.5 * open); wanda.arm('l', -0.6 * open, 0.9 * open, -0.5 * open);
  } else {
    const toJ = ease(t, at(9, 3), at(9, 3) + 0.5);
    wandaT.look(-0.35 * Math.min(1, toJ + (t > at(11) ? 1 : 0)) + Math.sin(t * 0.9) * 0.04, 0.0); wandaT.lean(0.0);
    const pass = t >= at(9, 3) + 0.3 && t < at(9, 3) + 1.6;
    wandaT.arm('r', pass ? -1.0 : -0.3, pass ? -0.2 : 0.1, pass ? -0.5 : -1.1); wandaT.arm('l', -0.1, 0.1, -1.1);
  }
  // Jamal in the classroom: phone buzzes, he looks down, shows it, laughs, takes a selfie.
  {
    const down = ease(t, at(2, 1) - 0.1, at(2, 1) + 0.3);
    const laugh = t >= at(5, 2) + 0.4 && t < at(6) ? Math.sin(t * 22) * 0.04 : 0;
    jamalS.look(lerp(0.0, 0.0, down), lerp(0.0, 0.5, down) * (t < at(6) ? 1 : 0.3) + laugh);
    jamalS.lean(0.1 * down);
    jamalS.arm('l', -0.45, 0.12, -1.35); jamalS.arm('r', -0.45, 0.12, -1.35);
    if (t >= at(6) && t < at(6, 1)) { jamalS.arm('r', -1.5, 0.15, -0.9); jamalS.look(0.1, 0); jamalS.lean(0); }
  }
  teacher.look(Math.sin(t * 0.5) * 0.15, 0); teacher.arm('r', -1.7, -0.1, -0.3 + Math.sin(t * 2.4) * 0.12); teacher.arm('l', -0.1, 0.1, -0.3);
  classmates.forEach((c) => { c.p.look(Math.sin(t * 0.6 + c.phase) * 0.12, 0.12); c.p.rest(); c.p.look(Math.sin(t * 0.6 + c.phase) * 0.1, 0.1); });
  // Jamal at the dinner table, and the guests: eating, laughing, turning to look.
  {
    const turn = ease(t, at(9, 2), at(9, 2) + 0.5);
    const talk = Math.sin(t * 1.3) * 0.05;
    jamalH.look(0.28 * Math.min(1, turn) + talk, 0.05); jamalH.arm('r', -0.5, 0.05, -1.2); jamalH.arm('l', -0.2, 0.1, -1.2);
    guests.forEach((g, n) => { g.p.look(Math.sin(t * 0.7 + g.phase) * 0.3 + (g.s >= 4 && g.s <= 7 ? 0 : 0), 0.05); g.p.arm('l', -0.45, 0.05, -1.3); g.p.arm('r', -0.45 + Math.sin(t * 1.4 + g.phase) * 0.1, 0.05, -1.3); });
  }

  // Phones.
  const holdW = [2, 3, 4, 6, 7, 8, 10, 12].length;
  const whoShows = (tt) => { const s = SHOTS[shotId(tt)]; return s.fn ? s.keyWho : null; };
  for (const [rig, who] of [[rigW, 'W'], [rigJ, 'J'], [rigS, 'S']]) {
    const p = rigPose(who, t); rig.position.copy(p.pos); rig.quaternion.copy(p.quat);
  }
  const isIns = (id) => SHOTS[shotId(t)].fn !== undefined && SHOTS[shotId(t)].a === id;
  const insNow = SHOTS[shotId(t)].fn ? SHOTS[shotId(t)].who : null;
  rigW.visible = (!inSchool && t < at(9)) && !!insNow === false ? false : false;

  // Screens.
  const wMsgs = msgsAt('W', t), jMsgs = msgsAt('J', t);
  rigW.phone.draw({ header: 'Messages', msgs: wMsgs, typing: inWindow(typing.W, t) });
  rigJ.phone.draw({ header: 'Unknown', msgs: jMsgs, typing: inWindow(typing.J, t) });
  rigS.phone.draw({ header: 'Wrong number', shares: 190000 * ease(t, at(10) + 0.1, E(10) - 0.2) * (t >= at(10) ? 1 : 0) });
  house.tv.material = tvMat;

  // Camera.
  const id = shotId(t), p = V(0, 0, 0), l = V(0, 0, 0), u = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff, uu] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); u.addScaledVector(uu, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); u.multiplyScalar(1 / sum); f /= sum;
  camera.position.copy(p); camera.up.copy(u.normalize()); look.copy(l); camera.lookAt(look);
  if (Math.abs(camera.fov - f) > 1e-3) { camera.fov = f; camera.updateProjectionMatrix(); }

  // Which phone is on screen? Show only that rig, and hide its holder. (An insert looks from the holder's eyes.)
  const sh = SHOTS[id]; const showRig = sh.fn ? sh.who : null;
  rigW.visible = showRig === 'W'; rigJ.visible = showRig === 'J'; rigS.visible = showRig === 'S';
  if (showRig === 'W') { wanda.root.visible = false; wandaT.root.visible = false; }
  if (showRig === 'J') jamalS.root.visible = false;
  if (showRig === 'S') { jamalH.root.visible = false; wanda.root.visible = wanda.root.visible; }

  // Words.
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, 2.4, 2.8));
  place.style.top = `${lerp(560, 405, coverStill ? 0 : ease(t, 2.4, 2.8))}px`;
  place.style.opacity = String(coverStill ? 1 : (t < at(0, 2) - 0.05 ? 1 : 1 - ease(t, at(0, 2) - 0.05, at(0, 2) + 0.15)));
  let ch = ['', 0];
  if (!coverStill && t > 2.8) {
    if (i === 0 && k === 1) ch = ['👵 Wanda', pop(t, beat.a + 0.1)];
    else if (i === 0 && k === 2) ch = ['💬 “you coming?”', pop(t, beat.a + 0.1)];
    else if (i === 1 && k === 1) ch = ['😬 wrong number', pop(t, beat.a + 0.1)];
    else if (i === 2 && k === 0) ch = ['🧑 Jamal, 17', pop(t, beat.a + 0.1)];
    else if (i === 3 && k === 2) ch = ['❓ who is this?', pop(t, beat.a + 0.1)];
    else if (i === 4 && k === 1) ch = ['👵 your grandma', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 0) ch = ['🤨 send a photo', pop(t, beat.a + 0.1)];
    else if (i === 5 && k === 2) ch = ['😂 not his grandma', pop(t, beat.a + 0.1)];
    else if (i === 6 && k === 2) ch = ['🍗 a plate?', pop(t, beat.a + 0.1)];
    else if (i === 7 && k === 2) ch = ['🙂 she didn\'t', pop(t, beat.a + 0.1)];
    else if (i === 8 && k === 2) ch = ['💛 feed everyone', pop(t, beat.a + 0.1)];
    else if (i === 9 && k === 0) ch = ['🗓️ two days later', pop(t, beat.a + 0.1)];
    else if (i === 9 && k === 3) ch = ['🦃 his plate', pop(t, beat.a + 0.1)];
    else if (i === 10) ch = [`💬 ${(Math.round(190000 * ease(t, at(10) + 0.1, E(10) - 0.2) / 1000) * 1000).toLocaleString('en-GB')}${t >= E(10) - 0.25 ? '+' : ''} shares`, pop(t, beat.a + 0.1)];
    else if (i === 11 && k === 1) ch = ['🔁 they kept going', pop(t, beat.a + 0.1)];
    else if (i === 12) { const n = Math.min(9, 1 + Math.floor(clamp(prog(t, at(12), C(12, 1))) * 9)); ch = [`🦃 Thanksgiving #${n}${t >= C(12, 1) ? '+' : ''}`, 1]; }
    else if (i === 13 && k === 0) ch = ['🎗️ diagnosed with cancer', pop(t, beat.a + 0.1)];
    else if (i === 13 && k === 1) ch = ['💛 tradition goes on', pop(t, beat.a + 0.1)];
    else if (i === 14 && k === 0) ch = ['🎬 a film announced', pop(t, beat.a + 0.1)];
    else if (i === 14 && k === 1) ch = ['📱 one wrong number', pop(t, beat.a + 0.1)];
  }
  chipShow(...ch);
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(coverStill ? 0 : asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;
  composer.render();
}

// Which phone each insert shot shows (hides its holder and shows its rig).
const WHO = new Map([[2, 'W'], [3, 'W']]);
SHOTS.forEach((s) => { if (s.fn) s.who = null; });
[
  [at(0, 2), 'W'], [at(1), 'W'], [at(3, 1), 'J'], [at(4, 1), 'W'], [at(5), 'J'], [at(5, 1), 'W'], [at(6, 1), 'W'], [at(8), 'W'], [at(10), 'S'],
].forEach(([a, who]) => { const s = SHOTS.find((x) => x.fn && Math.abs(x.a - a) < 1e-6); if (s) s.who = who; });

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'calm', seed: 2016, level: 0.55, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(9), kind: 'device' }, { start: at(9), end: at(12), kind: 'statement' }, { start: at(12), end: END, kind: 'reveal' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2) },
});
