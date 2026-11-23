/*
 * The man who invented the Pringles can is buried in one: toy sets, told the reference's way (each fix brings a new
 * problem, the end comes back to the start), voice-first (no captions, never silent, a camera that never stops, every
 * subject whole in a medium-wide frame). It opens on "Did you know" at 0.0 s and runs straight on into the story.
 *
 *   0  hook: a churchyard; his children lower a red crisp tube into a little plot before a headstone
 *   1  a 1950s kitchen: a bag of crisps; a rolling pin cracks them; a plate of them goes stale; a bag that is half air
 *   2  Fred's lab: an idea (the bulb); a row of crisps pops up, every one exactly the same
 *   3  the machine: mash stirred; the press stamps the saddle shape; they stack; a tube comes down over the stack
 *   4  "Perfect!": Fred holds one up; bites; nothing; "years": the tube on a shelf, cobwebs, the clock spinning;
 *      another scientist salts them, and they both cheer
 *   5  the street: crisp makers with placards; "That's not a crisp!"
 *   6  America: an office, the flag; the stamp comes down and the tube says "chips made from dried potatoes"
 *   7  Britain: the courtroom; the barrister flips the tube; holds up a crisp; a pile of pound coins for the tax
 *   8  "They lost": the coins go, he slumps; the judges; the board flips to CRISPS
 *   9  Fred, old, at home in his armchair, hugging his tube
 *  10  the car on the lane; it stops at the shop; the aisle of tubes; they debate the flavour; they pick red
 *  11  the churchyard at golden hour, the tube in the plot; the question
 *
 * Facts are in script.js; the sets are world.js; the people are toys (people.js). No real person's likeness is shown,
 * and the tube is plain red: no maker's logo or mascot.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import {
  CEMETERY, COURT, FLAVOURS, HOME, KITCHEN, LAB, OFFICE, ROAD, SHOP, STREET, TUBE_H,
  buildBag, buildBulb, crispGeo, crispMat, buildCar, buildCemetery, buildCobweb, buildCoins, buildCourt, buildGrains, buildHome, buildKitchen, buildLab, buildMachine,
  buildOffice, buildPlacard, buildPlate, buildRoad, buildRollingPin, buildSaddle, buildShaker, buildShop, buildStamp, buildStreet, buildTube, buildVerdict, rulingBand,
} from './world.js';
import { barrister, cardigan, crispMaker, hairdo, judgeRobe, labCoat, person } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.18) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

// "Did you know…" runs straight into the answer (0.1 s); the rest pause briefly, each pause holding one sound.
const clock = timeline(VOICE, { lead: 0.02, gap: 0.3, pauses: { 0: -0.2, 1: 0.45, 2: 0.3, 3: 0.6, 4: 0.6, 5: 0.4, 6: 0.45, 7: 0.35, 8: 0.7, 9: 0.55, 10: 0.6 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.75;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.5) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.08 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  buried: C(0, 1),
  breaks: C(1, 1) - 0.05, stale: C(1, 2) - 0.05, air: C(1, 3) - 0.05,
  idea: C(2, 0) + 1.0, same: C(2, 1) - 0.05,
  press: C(3, 1) - 0.05, stack: C(3, 2) - 0.05, tube: C(3, 3) - 0.1,
  except: C(4, 1) - 0.05, years: C(4, 2) - 0.08, another: C(4, 3) - 0.08,
  notcrisp: C(5, 1) - 0.08,
  called: C(6, 1) - 0.05, dried: C(6, 2) - 0.1,
  court: C(7, 1) - 0.08, arent: C(7, 2) - 0.08, tax: C(7, 3) - 0.05,
  ruled: C(8, 1) - 0.08, are: C(8, 2) - 0.1,
  proud: C(9, 1) - 0.08, asked: C(9, 2) - 0.08,
  stopped: C(10, 1) - 0.08, bought: C(10, 2) - 0.08, debated: C(10, 3) - 0.08, original: C(10, 4) - 0.08,
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#f4ece0',
  backdrop: ['#1a1612', '#2a221a'],
  envIntensity: 0.55,
  hemi: ['#fff4e6', '#5a4a3a', 0.55],
  key: { color: '#fff1dc', intensity: 2.6, position: [2, 5, 3] },
  shadow: 3,
  lens: { focus: 2, aperture: 0.0012, maxblur: 0.004 },
  bloom: [0.1, 0.4, 1.1],
  ao: { radius: 0.12, thickness: 1, blend: 0.85 },
  film: { grain: 0.03, vignette: 0.26, aberration: 0.001, warmth: 0.05, saturation: 1.04, contrast: 1.03 },
  softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const ROOM_ENV = scene.environment, DARK = scene.background;
const SKIES = {
  day: makeSky(renderer, { elevation: 40, azimuth: 150, turbidity: 2.4, rayleigh: 1.2, mie: 0.003, cover: 0.3, seed: 3 }),
  golden: makeSky(renderer, { elevation: 9, azimuth: 120, turbidity: 3.5, rayleigh: 2.2, mie: 0.006, cover: 0.35, cloudTint: '#ffe2c4', seed: 7 }),
};
/** Indoors: the soft room to reflect, a warm key from the window side. Outdoors: a sky, and the sun from it. */
function setting(where) {
  if (where === 'in') {
    scene.background = DARK; scene.environment = ROOM_ENV; scene.environmentIntensity = 0.55; scene.fog = null;
    light.color.set('#fff1dc'); light.intensity = 2.6; hemi.color.set('#fff4e6'); hemi.groundColor.set('#5a4a3a'); hemi.intensity = 0.55;
    return V(1.6, 3.2, 2.4);
  }
  const sky = SKIES[where];
  scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = where === 'golden' ? 0.35 : 0.4;
  scene.fog = new THREE.Fog(where === 'golden' ? '#d8b898' : '#b8c8d6', 25, 70);
  light.color.set(where === 'golden' ? '#ffc890' : '#fff6e8'); light.intensity = where === 'golden' ? 2.2 : 1.9;
  hemi.color.set(where === 'golden' ? '#ffd8b0' : '#e6f0ff'); hemi.groundColor.set('#4a5a3a'); hemi.intensity = 0.35;
  return sky.sun.clone().multiplyScalar(6);
}

/* ---------------------------------------------------------------- the world --- */

const cemetery = buildCemetery(), kitchen = buildKitchen(), lab = buildLab(), street = buildStreet(), office = buildOffice(), court = buildCourt(), home = buildHome(), shop = buildShop(), road = buildRoad();
scene.add(cemetery, kitchen, lab, street, office, court, home, shop, road);
const at = (O, x, y, z) => O.clone().add(V(x, y, z));
const place = (obj, O, x, y, z, ry = 0) => { obj.position.copy(at(O, x, y, z)); obj.rotation.set(0, ry, 0); return obj; };

// The kitchen: a bag lying flat for the rolling pin, a plate, and a bag standing against the tiles.
const bagFlat = buildBag(); bagFlat.rotation.x = -Math.PI / 2; bagFlat.position.copy(at(KITCHEN, -0.1, 0.415, -0.66)); scene.add(bagFlat);
const pin = buildRollingPin(); scene.add(pin);
// Crumbs that spill out round the bag as the pin cracks what is inside.
const crumbs = Array.from({ length: 14 }, (_, k) => {
  const c = new THREE.Mesh(crispGeo(300 + k, 0.014), crispMat()); c.castShadow = true;
  const a = (k / 14) * Math.PI * 2, r = 0.2 + (k % 3) * 0.03;
  c.userData.at = at(KITCHEN, -0.1 + Math.cos(a) * r * 0.9, 0.365, -0.87 + Math.sin(a) * r * 1.2);
  c.rotation.set(k * 0.7, k * 1.3, k * 0.4); scene.add(c); return c;
});
const plate = buildPlate(); place(plate, KITCHEN, 0.75, 0.36, -0.88); scene.add(plate);
const bagUp = buildBag('#f2c230'); place(bagUp, KITCHEN, -0.85, 0.36, -1.0, 0.15); bagUp.rotation.x = -0.12; scene.add(bagUp);
// The lab: the machine on the bench, the row of identical crisps, a crisp to hold, the shelf's tube, salt.
const BENCH_Y = 0.38;
const machine = buildMachine(); place(machine, LAB, 0.1, BENCH_Y, -0.8); scene.add(machine);
const benchTube = buildTube(); scene.add(benchTube);
const row = Array.from({ length: 7 }, (_, k) => { const c = buildSaddle(); place(c, LAB, -0.3 + k * 0.1, BENCH_Y + 0.016, -0.62); scene.add(c); return c; });
const held = buildSaddle(); scene.add(held);
const shelfTube = buildTube(); lab.shelf.add(shelfTube); shelfTube.position.set(0, 0.0125, 0.01); shelfTube.scale.setScalar(0.75);
const web = buildCobweb(0.16); lab.shelf.add(web); web.position.set(-0.05, 0.36, 0.0); web.rotation.z = Math.PI / 2;
const dust = new THREE.Mesh(new THREE.CylinderGeometry(0.0605, 0.0605, 0.002, 32), new THREE.MeshStandardMaterial({ color: '#b8b0a0', roughness: 1, transparent: true }));
shelfTube.add(dust); dust.position.y = TUBE_H + 0.022;
const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.0595, 0.0595, TUBE_H + 0.02, 32), new THREE.MeshStandardMaterial({ color: '#9a948a', roughness: 1, transparent: true, opacity: 0, depthWrite: false }));
shelfTube.add(sleeve); sleeve.position.y = TUBE_H / 2 + 0.01;
const shaker = buildShaker(); scene.add(shaker);
const grains = buildGrains(40); scene.add(grains);
const labPlate = buildPlate(); place(labPlate, LAB, 0.15, BENCH_Y, -0.6); labPlate.scale.setScalar(0.8); labPlate.visible = false; scene.add(labPlate);
const bulb = buildBulb(); scene.add(bulb);
// The street: placards, and a tube stood up on a crate for them to shout at.
const placards = ['NOT A CRISP!', 'REAL CRISPS!', 'NOT A CRISP!'].map((w) => { const p = buildPlacard(w); scene.add(p); return p; });
const crate = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: '#a8804a', roughness: 0.85 })); crate.castShadow = crate.receiveShadow = true;
place(crate, STREET, 0.42, 0.1, 0.45, 0.3); scene.add(crate);
const streetTube = buildTube(); place(streetTube, STREET, 0.42, 0.2, 0.45, -0.4); streetTube.scale.setScalar(1.2); scene.add(streetTube);
// The office: the tube on the desk, the stamp, the band it gets.
const officeTube = buildTube(); place(officeTube, OFFICE, 0.24, 0.315, -0.26); scene.add(officeTube);
const band = rulingBand(); officeTube.add(band); band.position.y = TUBE_H * 0.5;
const stamp = buildStamp(); scene.add(stamp);
const paperSlip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.002, 0.11), new THREE.MeshStandardMaterial({ color: '#f6f2e6', roughness: 0.9 })); place(paperSlip, OFFICE, -0.2, 0.316, -0.25); scene.add(paperSlip);
// The court: the barrister's tube and crisp, the coins, the verdict board.
const courtTube = buildTube(); scene.add(courtTube);
const courtCrisp = buildSaddle(); scene.add(courtCrisp);
const coins = buildCoins(); place(coins, COURT, 0.3, 0.425, 0.0); scene.add(coins);
const verdict = buildVerdict(); place(verdict, COURT, 0, 0.78, -0.74); scene.add(verdict);
// Home: his own tube. The shop: the car, the red tube they pick. The churchyard: the tube going into the plot.
const homeTube = buildTube(); scene.add(homeTube);
const car = buildCar(); car.scale.setScalar(1.5); scene.add(car);
const pick = buildTube(FLAVOURS[0]); scene.add(pick);
const grave = buildTube(); scene.add(grave);
const straps = [0, 1].map(() => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1, 0.003), new THREE.MeshStandardMaterial({ color: '#f4f0e6', roughness: 0.8 })); s.castShadow = true; scene.add(s); return s; });

// The people.
const fred = labCoat(person({ hair: '#4a3020', skin: '#f1c7a0' }));
const liepa = labCoat(hairdo(person({ hair: '#1b1b1b', skin: '#d8a27a' }), '#1b1b1b'));
const oldFred = cardigan(person({ hair: '#dcd8d0', skin: '#f0c8a8', trousers: '#5a5248' }));
const makers = ['#c8473a', '#3a6a9a', '#5a8a3a'].map((c, k) => hairdo(crispMaker(person({ hair: ['#2b1d14', '#8a4b2a', '#c8a050'][k], skin: ['#e8b48f', '#f6d3b3', '#9b6845'][k] }), c), ['#2b1d14', '#8a4b2a', '#c8a050'][k]));
const official = hairdo(person({ shirt: '#3a4256', tie: '#8a1a1a', hair: '#3a2a1a', trousers: '#3a4256' }), '#3a2a1a');
const judges = [['#d9d4cc', '#f1c7a0'], ['#5a3a22', '#c98b62'], ['#9a9590', '#f6d3b3']].map(([h, s], k) => { const j = judgeRobe(person({ hair: h, skin: s })); if (k === 1) hairdo(j, h, true); return j; });
const counsel = barrister(person({ hair: '#5a3a22', skin: '#f1c7a0' }));
const kids = [
  person({ shirt: '#2b3340', tie: '#1a1a1a', hair: '#6a4a32', skin: '#f1c7a0', trousers: '#22262e' }),
  hairdo(person({ shirt: '#3a3040', tie: '#3a3040', hair: '#8a5a3a', skin: '#f1c7a0', trousers: '#2a2430' }), '#8a5a3a', true),
  hairdo(person({ shirt: '#2a2f2a', tie: '#1a1a1a', hair: '#b8a890', skin: '#f1c7a0', trousers: '#22262e' }), '#b8a890'),
];
const PEOPLE = [fred, liepa, oldFred, ...makers, official, ...judges, counsel, ...kids];
PEOPLE.forEach((d) => scene.add(d));

/* -------------------------------------------------------------- the people --- */

function rest(d) {
  d.visible = false;
  d.position.set(0, 0, 0); d.rotation.set(0, 0, 0);
  d.body.rotation.set(0, 0, 0); d.body.position.set(0, 0.27, 0); d.head.rotation.set(0, 0, 0);
  d.dance(0, 0); d.shock(0); d.angry(0);
  d.legs.forEach((l) => l.rotation.set(0, 0, 0));
  d.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
}
function stand(d, O, x, z, ry = 0) { d.visible = true; d.position.copy(at(O, x, 0, z)); d.rotation.y = ry; return d; }
/** Arm k (0 his right, 1 his left) raised forward by `fwd` and out by `out` radians, the elbow bent by `bend`. */
function arm(d, k, fwd, out = 0, bend = 0) {
  const { shoulder, elbow, sx } = d.arms[k];
  shoulder.rotation.set(-fwd, 0, sx * out);
  elbow.rotation.set(-bend, 0, 0);
}
/** Where arm k's hand is, in the world. */
const hand = (d, k) => { d.updateMatrixWorld(true); return d.arms[k].elbow.localToWorld(V(0, -0.135, 0.01)); };
function walk(d, t, rate = 1.8, amount = 0.45) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
  d.body.position.y = 0.27 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.012;
}
function sit(d, recline = 0.25) {
  d.legs.forEach((l) => { l.rotation.x = -1.45; });
  d.body.rotation.x = -recline;
}
/** A happy little bounce: cheering. */
function cheer(d, t, k = 0) {
  const b = Math.abs(Math.sin(t * 9 + k));
  d.body.position.y = 0.27 + b * 0.03;
  arm(d, 0, 2.6, 0.3, 0.2 * b); arm(d, 1, 2.6, 0.3, 0.2 * b);
}
/** Stood up with a crisp tube in both hands in front of the chest. */
function holdTube(d, tube, s = 0.8) {
  arm(d, 0, 1.0, -0.25, 0.7); arm(d, 1, 1.0, -0.25, 0.7);
  const a = hand(d, 0), b = hand(d, 1);
  tube.visible = true;
  tube.scale.setScalar(s);
  tube.position.copy(a.add(b).multiplyScalar(0.5)).add(V(0, -TUBE_H * s * 0.45, 0));
  tube.rotation.set(0, d.rotation.y, 0);
}

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40], t = 0, shake = 0) {
  camera.position.set(px + Math.sin(t * 0.9) * 0.01 + Math.sin(t * 37) * shake, py + Math.sin(t * 1.1 + 1) * 0.008 + Math.sin(t * 43 + 1) * shake, pz + Math.cos(t * 0.7) * 0.01);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** A view in set O: camera at (x, y, z) looking at (lx, ly, lz), all relative to the set. */
const view = (O, [x, y, z, lx, ly, lz, fov = 40]) => [O.x + x, O.y + y, O.z + z, O.x + lx, O.y + ly, O.z + lz, fov];
const track = (t, a, b, from, to) => mix(from, to, smooth(clamp(prog(t, a, b))));
function frameLight(center, half, sun) {
  if (camera.near !== 0.05) { camera.near = 0.05; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 30 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

// No noise beds or drones (Roshan, 1 Nov 2026: they read as breathing and buzz). The voice over soft music; one
// clean sound in each pause; small sounds on the actions. Hiss-like sounds (whoosh, rustle) only in the pauses.
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const P = (i) => E(i) + 0.05;
  // The churchyard: birds far off.
  say(0.0, 'birds', 0.025, { dur: CUT[1], density: 1.5 });
  // The kitchen: the pin rolling, the crunch; the sad droop; the bag's crinkle.
  for (let k = 0; k < 5; k++) say(T.breaks + 0.15 + k * 0.06, 'clack', 0.07, { pitch: 1.6 + k * 0.1 });
  say(T.stale + 0.2, 'boing', 0.04, { pitch: 0.6 });
  say(P(1), 'pop', 0.1, { pitch: 0.7 });
  // The lab: the idea's ding; the crisps popping into a row.
  say(T.idea, 'chime', 0.08, { pitch: 1568 });
  row.forEach((_, k) => say(T.same + 0.1 + k * 0.08, 'pop', 0.06, { pitch: 1.1 + k * 0.06 }));
  say(P(2), 'whoosh', 0.08, { dur: 0.35 });
  // The machine: stirring, the press's thump, the stack clicking up, the tube sliding home.
  say(T.press + 0.3, 'thud', 0.12, { pitch: 0.9 }); say(T.press + 0.32, 'clack', 0.08, { pitch: 0.8 });
  for (let k = 0; k < 8; k++) say(T.stack + 0.1 + k * 0.12, 'tick', 0.05);
  say(T.tube + 0.35, 'pop', 0.12, { pitch: 0.6 });
  say(P(3), 'chime', 0.07, { pitch: 1318 });
  // "Perfect!", the bite, the sad trombone for "nothing"; the clock for "years"; the salt; the cheer.
  say(starts[4] + 0.05, 'chime', 0.06, { pitch: 2093 });
  say(T.except + 0.35, 'clack', 0.08, { pitch: 1.8 });
  say(T.except + 0.75, 'trombone', 0.05, { pitch: 1 });
  for (let k = 0; k < 10; k++) say(T.years + k * 0.09, 'tick', 0.05);
  say(P(4), 'kaching', 0.06);
  // The protest: stamping feet; the shout.
  for (let k = 0; k < 6; k++) say(starts[5] + 0.1 + k * 0.32, 'thud', 0.05, { pitch: 1.3 });
  say(P(5), 'honk', 0.07);
  // America: the stamp coming down.
  say(T.dried + 0.25, 'slap', 0.14); say(T.dried + 0.27, 'thud', 0.08, { pitch: 1.1 });
  say(P(6), 'whoosh', 0.07, { dur: 0.35 });
  // Britain: the flip, the coins.
  say(starts[7] + 0.5, 'boing', 0.05, { pitch: 1.2 });
  say(T.tax + 0.1, 'kaching', 0.08);
  say(P(7), 'click', 0.08, { pitch: 0.7 });
  // "They lost": the trombone; the board flips.
  say(starts[8] + 0.2, 'trombone', 0.05, { pitch: 0.9 });
  say(T.are + 0.15, 'clack', 0.12, { pitch: 0.6 }); say(T.are + 0.2, 'chime', 0.06, { pitch: 1046 });
  say(P(8), 'creak', 0.05, { dur: 0.5, pitch: 1.5 });
  // Home: the fire's crackle is too hissy; a clock ticking instead.
  for (let at = starts[9] + 0.2; at < E(9); at += 0.5) say(at, 'tick', 0.03);
  say(P(9), 'whoosh', 0.07, { dur: 0.4 });
  // The lane: the car pulling up; the shop door's bell; the tubes; the pick.
  say(T.stopped + 0.45, 'thud', 0.05, { pitch: 0.8 });
  say(T.bought + 0.05, 'chime', 0.06, { pitch: 2637 });
  say(T.debated + 0.3, 'pop', 0.05, { pitch: 1.3 }); say(T.debated + 0.7, 'pop', 0.05, { pitch: 1.1 });
  say(T.original + 0.25, 'kaching', 0.06);
  // The end: birds in the evening.
  say(END - 0.2, 'birds', 0.03, { dur: DURATION - END + 0.2, density: 1.2 });
  say(DURATION - 0.8, 'caw', 0.02, { pitch: 1.7 }); say(DURATION - 0.5, 'caw', 0.025, { pitch: 1.55 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a';
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '96px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:68px">The Pringles inventor</span><br>is <span style="color:${YELLOW}">buried</span><br>in the can 🥫`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* ---------------------------------------------------------------- render --- */

/** The plot in the churchyard: the tube at depth `down`, two children lowering it on straps, the third beside. */
function burial(t, down, golden) {
  const [a, b, c] = kids;
  stand(a, CEMETERY, -0.36, 0.02, 1.2); stand(c, CEMETERY, 0.36, 0.02, -1.2); stand(b, CEMETERY, -0.5, -0.62, 0.7);
  grave.visible = true; grave.scale.setScalar(1); grave.position.copy(at(CEMETERY, 0, 0.02 - down, 0)); grave.rotation.set(0, 0.3, 0);
  if (!golden) {
    for (const [d, k] of [[a, 1], [c, 0]]) arm(d, k, 0.9, -0.1, 0.4);
    [a, c].forEach((d, i) => {
      const h = hand(d, i ? 0 : 1), foot = at(CEMETERY, i ? 0.07 : -0.07, 0.02 - down, 0);
      const s = straps[i]; s.visible = true;
      s.position.copy(h).add(foot).multiplyScalar(0.5);
      s.scale.set(1, h.distanceTo(foot), 1);
      s.quaternion.setFromUnitVectors(V(0, 1, 0), h.clone().sub(foot).normalize());
    });
    b.visible = false;
  } else {
    // Evening: they stand together, and the middle one has an arm round the others.
    a.position.copy(at(CEMETERY, -0.36, 0, 0.02)); c.position.copy(at(CEMETERY, 0.34, 0, 0.02)); b.position.copy(at(CEMETERY, 0.5, 0, -0.4));
    a.rotation.y = 0.35; b.rotation.y = -0.6; c.rotation.y = -0.35;
    arm(a, 1, 0.3, 0.9, 0.2);
  }
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.9 : clamp(t, 0, DURATION - 1e-4);
  const shot = coverStill ? 0 : t > END ? 11 : shotAt(t);
  PEOPLE.forEach(rest);
  crumbs.forEach((c) => { c.visible = false; });
  for (const o of [benchTube, held, shaker, bulb, courtTube, courtCrisp, homeTube, pick, grave, car, pin, ...straps]) o.visible = false;
  grains.fall(t, false);
  row.forEach((c) => { c.visible = false; });
  placards.forEach((p) => { p.visible = false; });
  band.visible = false; labPlate.visible = false; machine.visible = true; machine.stack.show(0); machine.fresh.visible = false;
  dust.material.opacity = sleeve.material.opacity = 0; web.scale.setScalar(0.2); lab.minute.rotation.z = 0; lab.hour.rotation.z = -1;
  bagFlat.crush(0); bagUp.see(0); plate.stale(0); coins.show(0); verdict.rotation.x = -Math.PI / 2;
  let v, shake = 0, sun = V(1.6, 3.2, 2.4), centre = V();

  if (shot === 0) {
    // The churchyard, by day: the red tube going down into the little plot, his children on straps either side.
    sun = setting('day');
    burial(t, coverStill ? 0.02 : 0.02 + 0.2 * smooth(clamp(prog(t, 0, CUT[1] + 0.2))), false);
    const a = clamp(prog(t, 0, CUT[1]));
    v = coverStill ? view(CEMETERY, [0.4, 1.05, 2.45, 0, 0.38, -0.1, 40]) : view(CEMETERY, [lerp(0.7, 0.2, a), lerp(1.0, 0.9, a), lerp(2.45, 2.3, a), 0, 0.2, -0.1, 40]);
    centre = CEMETERY;
  } else if (shot === 1) {
    // The kitchen. A bag on the counter; the rolling pin cracks it; a plate goes stale; a bag that is half air.
    sun = setting('in');
    const roll = clamp(prog(t, T.breaks, T.stale - 0.05));
    pin.visible = t < T.stale + 0.4;
    const pz = lerp(-0.5, -1.16, roll), onBag = smooth(clamp((pz + 0.6) / -0.08)) * smooth(clamp((pz + 1.14) / 0.08));
    const bagTop = 0.415 + 0.055 * (1 - 0.7 * smooth(clamp(prog(t, T.breaks + 0.1, T.stale - 0.1))));
    pin.position.copy(at(KITCHEN, -0.1, 0.36 + 0.045 + (bagTop - 0.36) * onBag, pz));
    pin.rotation.set(roll * 6, 0, 0);
    const crush = smooth(clamp(prog(t, T.breaks + 0.1, T.stale - 0.1)));
    bagFlat.crush(crush);
    crumbs.forEach((c, k) => { const p = clamp((crush - 0.2 - (k % 5) * 0.08) / 0.3); c.visible = p > 0; c.position.copy(c.userData.at).lerp(at(KITCHEN, -0.1, 0.42, -0.87), 1 - p); c.position.y = KITCHEN.y + 0.365 + 0.04 * Math.sin(Math.PI * p); });
    plate.stale(smooth(clamp(prog(t, T.stale + 0.1, T.air - 0.1))));
    bagUp.see(smooth(clamp(prog(t, T.air + 0.05, T.air + 0.45))));
    if (t < T.breaks) v = track(t, CUT[1], T.breaks, view(KITCHEN, [0.3, 1.25, 0.55, -0.1, 0.4, -0.88, 40]), view(KITCHEN, [0.15, 1.22, 0.5, -0.1, 0.4, -0.88, 40]));
    else if (t < T.stale) v = track(t, T.breaks, T.stale, view(KITCHEN, [0.05, 1.2, 0.48, -0.1, 0.4, -0.9, 40]), view(KITCHEN, [-0.05, 1.18, 0.45, -0.1, 0.4, -0.9, 40]));
    else if (t < T.air) v = track(t, T.stale, T.air, view(KITCHEN, [0.85, 0.95, 0.15, 0.75, 0.38, -0.88, 40]), view(KITCHEN, [0.78, 0.92, 0.1, 0.75, 0.38, -0.88, 40]));
    else v = track(t, T.air, CUT[2], view(KITCHEN, [-0.72, 0.75, 0.15, -0.85, 0.57, -1.0, 40]), view(KITCHEN, [-0.8, 0.73, 0.1, -0.85, 0.57, -1.0, 40]));
    centre = at(KITCHEN, 0, 0.36, -0.8);
  } else if (shot <= 4) {
    sun = setting('in');
    centre = at(LAB, 0, 0.4, -0.6);
    if (shot === 2) {
      // Fred at the bench, scratching his head; the bulb; a row of crisps, all the same, pops up in front of him.
      machine.visible = false;
      stand(fred, LAB, t < T.same ? -0.55 : -0.95, -0.32, 0.35);
      const think = 1 - clamp(prog(t, T.idea - 0.1, T.idea + 0.1));
      arm(fred, 0, 2.4 * think + 0.2, 0.3, 1.9 * think);
      fred.head.rotation.z = 0.15 * think;
      if (t >= T.idea && t < T.same) { bulb.visible = true; bulb.scale.setScalar(pop(t, T.idea)); bulb.position.copy(fred.position).add(V(0.02, 0.84, 0.12)); arm(fred, 1, 2.2, 0.2, 0.3); }
      row.forEach((c, k) => { const s = pop(t, T.same + 0.1 + k * 0.08); c.visible = s > 0; c.scale.setScalar(s); c.rotation.y = 0.0; });
      v = t < T.same ? track(t, CUT[2], T.same, view(LAB, [-0.1, 0.75, 1.15, -0.45, 0.48, -0.35, 40]), view(LAB, [-0.2, 0.72, 1.0, -0.45, 0.5, -0.35, 40]))
        : track(t, T.same, CUT[3], view(LAB, [0.0, 1.55, 1.35, 0.0, 0.39, -0.66, 40]), view(LAB, [0.08, 1.52, 1.27, 0.0, 0.39, -0.66, 40]));
    } else if (shot === 3) {
      // The machine, left to right: the mash stirred, the press stamping, the stack growing, the tube over it.
      stand(fred, LAB, -0.75, -0.3, 0.6);
      machine.spoon.rotation.set(0.3 * Math.sin(t * 7), t * 4, 0.3 * Math.cos(t * 7));
      const down = Math.sin(Math.PI * clamp(prog(t, T.press + 0.15, T.press + 0.55)));
      machine.ram.position.y = 0.25 - 0.17 * down;
      machine.fresh.visible = t > T.press + 0.35;
      machine.fresh.position.set(lerp(0, 0.42, clamp(prog(t, T.stack - 0.1, T.stack + 0.3))), 0.07 + 0.08 * Math.sin(Math.PI * clamp(prog(t, T.stack - 0.1, T.stack + 0.3))), 0);
      machine.stack.show(70 * clamp(prog(t, T.stack + 0.2, T.tube)));
      const slide = smooth(clamp(prog(t, T.tube, T.tube + 0.4)));
      benchTube.visible = t > T.tube - 0.05;
      benchTube.position.copy(machine.tray.getWorldPosition(V())).add(V(0, 0.02 + 0.5 * (1 - slide), 0));
      benchTube.rotation.set(0, 0.3, 0);
      benchTube.lid.position.y = TUBE_H + 0.1 * (1 - clamp(prog(t, T.tube + 0.45, T.tube + 0.6)));
      if (t > T.tube + 0.6) { arm(fred, 0, 2.5, 0.2, 0.3); }
      const pan = smooth(clamp(prog(t, CUT[3], T.tube + 0.2)));
      const x = lerp(-0.32, 0.5, pan), back = smooth(clamp(prog(t, T.tube + 0.2, CUT[4])));
      v = view(LAB, [x + 0.15 + back * 0.1, 0.78 + back * 0.08, 0.35 + back * 0.4, x - 0.02 * back, 0.5, -0.8, 40]);
    } else {
      // "Perfect!" Fred holds one up, bites it: nothing. Years on the shelf. Another chemist and the salt; cheers.
      machine.stack.show(70);
      benchTube.visible = true; benchTube.position.copy(machine.tray.getWorldPosition(V())).add(V(0, 0.02, 0)); benchTube.lid.position.y = TUBE_H;
      if (t < T.years) {
        stand(fred, LAB, -0.35, -0.25, 0.25);
        const bite = clamp(prog(t, T.except + 0.15, T.except + 0.4));
        arm(fred, 0, lerp(2.6, 1.6, bite), 0.25, lerp(0.2, 1.6, bite));
        held.visible = true; held.scale.setScalar(1.4);
        held.position.copy(hand(fred, 0)).add(V(0, 0.03, 0.02)); held.rotation.set(-1.2 * bite + 0.3, 0, 0.4);
        if (t > T.except + 0.45) { fred.shock(0.6); arm(fred, 0, 0.35, 0.75, 0.6); arm(fred, 1, 0.35, 0.75, 0.6); held.visible = false; fred.head.rotation.z = 0.15; }
        v = track(t, CUT[4], T.years, view(LAB, [0.25, 0.8, 1.75, -0.3, 0.42, -0.3, 40]), view(LAB, [0.1, 0.78, 1.6, -0.3, 0.42, -0.3, 40]));
      } else if (t < T.another) {
        const y = clamp(prog(t, T.years, T.another));
        lab.minute.rotation.z = -y * 40; lab.hour.rotation.z = -y * 3.3;
        dust.material.opacity = y; dust.scale.y = 1 + y * 2; sleeve.material.opacity = 0.55 * y;
        web.scale.setScalar(0.2 + 0.8 * y);
        v = track(t, T.years, T.another, view(LAB, [0.7, 0.98, -0.1, 0.95, 0.98, -1.1, 40]), view(LAB, [0.78, 0.98, -0.2, 0.95, 0.99, -1.1, 40]));
      } else {
        stand(fred, LAB, -0.22, -0.3, 0.3); stand(liepa, LAB, 0.2, -0.36, -0.9); benchTube.visible = false;
        const salting = clamp(prog(t, T.another + 0.2, T.another + 1.2)), on = salting > 0 && salting < 1;
        arm(fred, 0, 1.25, -0.2, 0.5); arm(fred, 1, 1.25, -0.2, 0.5);
        const a = hand(fred, 0), b = hand(fred, 1);
        labPlate.visible = true; labPlate.scale.setScalar(0.55); labPlate.position.copy(a.add(b).multiplyScalar(0.5)).add(V(0, -0.012, 0));
        arm(liepa, 0, 2.2 + (on ? 0.12 * Math.sin(t * 18) : 0), 0.2, 0.5);
        const h = hand(liepa, 0);
        shaker.visible = t < E(4) - 0.4; shaker.position.copy(h).add(V(0, -0.02, 0)); shaker.rotation.set(0, 0, Math.PI);
        grains.position.set(h.x, labPlate.position.y + 0.01, h.z); grains.fall(t, on, h.y - labPlate.position.y - 0.13);
        if (t > E(4) - 0.4) { fred.body.position.y = 0.27 + Math.abs(Math.sin(t * 9)) * 0.03; cheer(liepa, t, 1); }
        v = track(t, T.another, CUT[5], view(LAB, [0.2, 0.95, 1.95, 0.1, 0.42, -0.35, 40]), view(LAB, [0.05, 0.92, 1.8, 0.1, 0.42, -0.35, 40]));
      }
    }
  } else if (shot === 5) {
    // The street: three crisp makers, placards up, stamping, shouting at the tube on the crate.
    sun = setting('day');
    makers.forEach((d, k) => {
      stand(d, STREET, -0.38 + k * 0.3, -0.05 - k * 0.04, 0.55);
      d.angry(1);
      d.body.position.y = 0.27 + Math.abs(Math.sin(t * 7 + k)) * 0.025;
      d.legs.forEach((l, i) => { l.rotation.x = 0.25 * Math.sin(t * 7 + k + i * Math.PI); });
      arm(d, 0, 2.85, 0.05, 0.1 + 0.15 * Math.sin(t * 7 + k));
      const p = placards[k]; p.visible = true; p.scale.setScalar(0.8); p.position.copy(hand(d, 0)).add(V(0, -0.3, 0.03)); p.rotation.set(0, d.rotation.y - 0.3, 0.1 * Math.sin(t * 7 + k));
      if (t > T.notcrisp && k === 1) { arm(d, 1, 1.5, -0.1, 0); d.shock(0.6); d.body.rotation.x = 0.15; }
    });
    v = track(t, CUT[5], CUT[6], view(STREET, [0.3, 0.95, 2.9, -0.04, 0.5, 0.1, 40]), view(STREET, [-0.05, 0.92, 2.75, -0.04, 0.5, 0.1, 40]));
    centre = STREET;
  } else if (shot === 6) {
    // America: the office and its flag; the official's stamp comes down; the tube is "made from dried potatoes".
    sun = setting('in');
    stand(official, OFFICE, -0.05, -0.68, 0);
    const up = clamp(prog(t, T.called, T.dried + 0.1)), slam = clamp(prog(t, T.dried + 0.1, T.dried + 0.25));
    arm(official, 0, 1.45, 0, 0); paperSlip.position.copy(hand(official, 0)); paperSlip.position.y = OFFICE.y + 0.316;
    arm(official, 0, lerp(1.45, 2.5, up * (1 - slam)), 0, 0);
    stamp.visible = true; stamp.position.copy(hand(official, 0)).add(V(0, -0.14, 0)); stamp.rotation.set(0, 0, 0);
    band.visible = t > T.dried + 0.25; band.scale.setScalar(t > T.dried + 0.25 ? pop(t, T.dried + 0.25, 0.2) : 0);
    shake = t > T.dried + 0.25 && t < T.dried + 0.45 ? 0.004 : 0;
    v = t < T.called ? track(t, CUT[6], T.called, view(OFFICE, [0.25, 0.88, 2.2, -0.15, 0.5, -0.5, 40]), view(OFFICE, [0.1, 0.86, 2.05, -0.15, 0.5, -0.5, 40]))
      : track(t, T.called, CUT[7], view(OFFICE, [0.2, 0.8, 1.35, 0.03, 0.47, -0.33, 40]), view(OFFICE, [0.1, 0.78, 1.25, 0.03, 0.47, -0.33, 40]));
    centre = at(OFFICE, 0, 0.4, -0.4);
  } else if (shot <= 8) {
    // Britain: the court. The barrister flips the tube; holds up a crisp; the coins; then he loses, and the board flips.
    sun = setting('in');
    judges.forEach((j, k) => { stand(j, COURT, -0.5 + k * 0.5, -1.22, 0); j.position.y = COURT.y + 0.32; j.head.rotation.x = 0.15; });
    stand(counsel, COURT, 0.5, -0.05, -1.2);
    coins.show(shot === 7 ? smooth(clamp(prog(t, T.tax, T.tax + 0.5))) : 1 - smooth(clamp(prog(t, starts[8], starts[8] + 0.6))));
    if (shot === 7) {
      if (t < T.arent) {
        const flip = smooth(clamp(prog(t, starts[7] + 0.4, starts[7] + 1.0)));
        arm(counsel, 1, 1.3, 0, 0.5);
        courtTube.visible = true; courtTube.scale.setScalar(0.8);
        courtTube.position.copy(hand(counsel, 1)).add(V(0, 0.06 - 0.14 * Math.cos(flip * Math.PI * 2), 0)); courtTube.rotation.set(0, 0, flip * Math.PI * 2);
      } else {
        arm(counsel, 1, 1.55, 0.1, 0.1);
        courtCrisp.visible = true; courtCrisp.scale.setScalar(0.9); courtCrisp.position.copy(hand(counsel, 1)).add(V(0, 0.03, 0)); courtCrisp.rotation.set(1.35, 0, 0.2);
        counsel.head.rotation.y = 0.35 * Math.sin(t * 6);
      }
      v = t < T.court ? track(t, CUT[7], T.court, view(COURT, [0.35, 1.0, 2.5, 0.05, 0.6, -0.55, 40]), view(COURT, [0.15, 0.98, 2.4, 0.05, 0.6, -0.55, 40]))
        : track(t, T.court, CUT[8], view(COURT, [0.55, 0.8, 1.55, 0.35, 0.48, -0.1, 40]), view(COURT, [0.45, 0.78, 1.45, 0.35, 0.48, -0.1, 40]));
    } else {
      const slump = smooth(clamp(prog(t, starts[8] + 0.1, starts[8] + 0.5)));
      counsel.body.rotation.x = 0.35 * slump; counsel.head.rotation.x = 0.4 * slump; counsel.wig.rotation.z = 0.25 * slump; counsel.wig.position.x = 0.02 * slump;
      if (t > T.ruled) arm(judges[1], 0, 2.2 + 0.1 * Math.sin(t * 5), 0.1, 0.3);
      verdict.rotation.x = -Math.PI / 2 * (1 - smooth(clamp(prog(t, T.are, T.are + 0.25))));
      v = t < T.ruled ? track(t, CUT[8], T.ruled, view(COURT, [0.55, 0.8, 1.5, 0.35, 0.48, -0.1, 40]), view(COURT, [0.5, 0.82, 1.4, 0.35, 0.48, -0.1, 40]))
        : track(t, T.ruled, CUT[9], view(COURT, [0.35, 1.0, 2.5, 0.12, 0.6, -0.75, 40]), view(COURT, [0.22, 1.0, 2.4, 0.12, 0.61, -0.75, 40]));
    }
    centre = at(COURT, 0, 0.5, -0.6);
  } else if (shot === 9) {
    // Fred, old, in his armchair by the fire, hugging his tube; he lifts it, proud.
    sun = setting('in');
    stand(oldFred, HOME, -0.35, -0.42, 0.25); oldFred.position.y = HOME.y + 0.08; sit(oldFred, 0.2);
    // His tube on his lap, both arms round it; at "buried in it" he lifts it a little and looks down at it, fond.
    const lift = smooth(clamp(prog(t, T.asked, T.asked + 0.4)));
    arm(oldFred, 0, 1.0 + 0.2 * lift, -0.45, 0.9); arm(oldFred, 1, 1.0 + 0.2 * lift, -0.45, 0.9);
    homeTube.visible = true; homeTube.scale.setScalar(0.55);
    oldFred.updateMatrixWorld(true);
    homeTube.position.copy(oldFred.localToWorld(V(0.02, 0.3 + 0.05 * lift, 0.17))); homeTube.rotation.set(0, oldFred.rotation.y, 0);
    oldFred.head.rotation.x = 0.25 * lift + 0.06 * Math.sin(t * 2) * (1 - lift);
    // A slow arc round his chair, from his left to his right, so the shot is never still.
    const arc = clamp(prog(t, CUT[9], CUT[10]));
    v = view(HOME, [lerp(0.5, -0.3, arc), lerp(0.82, 0.77, arc), lerp(1.3, 1.2, arc), -0.32, 0.4, -0.45, 40]);
    centre = at(HOME, 0, 0.4, -0.6);
  } else if (shot === 10) {
    if (t < T.bought) {
      // The lane: the car comes along and pulls up at the little shop; they get out.
      sun = setting('day');
      const drive = 1 - (1 - clamp(prog(t, CUT[10], T.stopped + 0.5))) ** 2;
      const x = lerp(-3.2, 0.1, drive);
      car.visible = true; car.position.copy(at(ROAD, x, 0, 0.42)); car.rotation.set(0, 0, 0); car.roll(x);
      v = t < T.stopped ? view(ROAD, [x * 0.6 + 0.5, 0.9, 3.7, x * 0.8, 0.4, 0.1, 40]) : track(t, T.stopped, T.bought, view(ROAD, [0.5, 0.95, 3.7, 0.0, 0.5, -0.2, 40]), view(ROAD, [0.3, 0.95, 3.6, 0.0, 0.5, -0.25, 40]));
      centre = at(ROAD, 0, 0, 0);
    } else {
      // The aisle of tubes: which flavour? They point at different ones, heads turning; then they pick red.
      sun = setting('in');
      // The two at the sides turned to the shelf, pointing; the one in the middle turned to us, looking from one to the other.
      const [a, b, c] = kids;
      stand(a, SHOP, -0.36, -0.42, Math.PI + 0.75); stand(b, SHOP, 0.0, -0.3, 0); stand(c, SHOP, 0.36, -0.42, Math.PI - 0.75);
      if (t < T.original) {
        const deb = t > T.debated;
        arm(a, 1, 1.9 + (deb ? 0.25 * Math.sin(t * 5) : 0), 0.2, 0.1);
        if (deb) arm(c, 0, 1.9 + 0.25 * Math.sin(t * 5 + 2), 0.2, 0.1);
        b.head.rotation.y = deb ? 0.6 * Math.sin(t * 3) : 0;
        if (!deb) arm(b, 0, 1.5, 0.2, 0.6);
      } else {
        arm(b, 0, 2.5, 0.1, 0.2);
        pick.visible = true; pick.scale.setScalar(0.6); pick.position.copy(hand(b, 0)).add(V(0, -0.04, 0)); pick.rotation.set(0, 0, 0);
        cheer(a, t, 0); cheer(c, t, 2); a.rotation.y = 0.5; c.rotation.y = -0.5;
      }
      v = t < T.original ? track(t, T.bought, T.original, view(SHOP, [0.25, 0.85, 1.75, 0.0, 0.5, -0.5, 40]), view(SHOP, [0.0, 0.83, 1.65, 0.0, 0.5, -0.5, 40]))
        : track(t, T.original, CUT[10] + 99, view(SHOP, [0.05, 0.82, 1.6, 0.0, 0.52, -0.4, 40]), view(SHOP, [0.0, 0.8, 1.5, 0.0, 0.52, -0.4, 40]));
      centre = at(SHOP, 0, 0.4, -0.6);
    }
  } else {
    // Golden hour in the churchyard: the tube in the plot with the flowers, the three of them; the question.
    sun = setting('golden');
    burial(t, 0.2, true);
    v = track(t, END, DURATION, view(CEMETERY, [0.4, 1.4, 2.9, 0.07, -0.12, -0.1, 40]), view(CEMETERY, [0.12, 1.38, 2.8, 0.07, -0.12, -0.1, 40]));
    centre = CEMETERY;
  }
  frameLight(centre, 2.2, sun);
  aim(v, t, shake);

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
  music: { mood: 'lofi', seed: 1956, level: 0.28, warm: true, scenes: [{ start: 0, end: CUT[2], kind: 'hero' }, { start: CUT[2], end: CUT[7], kind: 'device' }, { start: CUT[7], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { speech: LINES.map((_, i) => [+starts[i].toFixed(2), +E(i).toFixed(2)]), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
