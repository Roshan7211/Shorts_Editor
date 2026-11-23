/*
 * The Pig War: how Britain and America nearly fought over one pig, in 1859.
 * A funny true story played out with painted wooden toys on a study table,
 * cut to the voice:
 *
 *   0  the hook: close on the pig, chewing; the camera pulls back fast to two armies facing off over it,
 *      and the headline pops in a phrase at a time with the voice
 *   1  1859: a little island, claimed by both (two flags spring up)
 *   2  a farmer finds a pig in his potatoes
 *   3  he loses his temper; the pig goes up to toy heaven (never shown being hurt)
 *   4  its owner wants $100; the farmer offers $10
 *   5  the British threaten to arrest him; the Americans send soldiers
 *   6  66 soldiers become 461, with 14 cannons
 *   7  Britain answers with five warships
 *   8  the admiral refuses to fight "over a squabble about a pig"
 *   9  so both sides share the island for twelve years, with sports days
 *  10  the German Emperor decides: America
 *  11  rangers still raise the British flag there every morning
 *  12  total casualties: one pig, floating over it all
 *  13  the post-credit beat: the Earth, the score, and the follow button
 *
 * Facts and where they were checked are in script.js. The toys and the
 * diorama are toys.js; the mascot and the follow button are the kit's.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { captions, punchIn, timeline } from './narration.js';
import { buildMascot } from './mascot.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { FARM, FIELD, HAGGLE, PATCH, TOP, UK_CAMP, US_CAMP, buildCannon, buildDiorama, buildPig, buildShip, flagpole, pegDoll } from './toys.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));

/* -------------------------------------------------------------- the timing --- */

// Room after a line for its joke or its picture: the pig's ascent, the fleet, the quote, the last word.
// Brisk: lines nearly back to back, with room only where a joke lands (the ascent, the quote, the last word).
const clock = timeline(VOICE, { lead: 0.12, gap: 0.1, pauses: { 0: 0.15, 1: 0.2, 3: 0.55, 6: 0.25, 8: 0.3, 12: 0.45 } });
const { starts, C, E } = clock;
const CREDIT = clock.end + 0.45;
const FOLLOW_AT = CREDIT + 0.9;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.12 : 0)), CREDIT - 0.1];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  claimed: C(1, 3),
  channels: C(1, 6),
  farmer: C(2, 1),
  spotted: C(2, 3),
  puff: C(3, 1),
  ascend: C(3, 2),
  ten: C(4, 3),
  hundred: C(4, 5),
  march: C(5, 2),
  grow: C(6, 1),
  cannons: C(6, 2),
  ships: C(7, 1),
  guns: C(7, 2),
  men: C(7, 3),
  refuse: C(8, 1),
  quote: C(8, 2),
  years: C(9, 2),
  sports: C(9, 3),
  emperor: C(10, 1),
  points: C(10, 3),
  raise: C(11, 2),
  onePig: C(12, 1),
  credit: CREDIT,
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 32,
  tint: '#ffe6c8',
  backdrop: ['#3a2a22', '#5a4030'],
  envIntensity: 0.6,
  hemi: ['#ffe9cf', '#6b5039', 0.65],
  key: { color: '#ffd6a3', intensity: 2.6, position: [-7, 9, 5] },
  shadow: 7,
  // Photographed like a model on a table: a shallow tilt-shift lens, contact shadows, soft light, film.
  lens: { focus: 4, aperture: 0.003, maxblur: 0.011 },
  bloom: [0.18, 0.55, 0.95],
  ao: { radius: 0.18, thickness: 1, blend: 1 },
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.035, vignette: 0.3, aberration: 0.0012, warmth: 0.08, saturation: 1.12, contrast: 1.08 },
});
{
  // A cool fill from the room side, so painted faces in shadow still read.
  const fill = new THREE.DirectionalLight('#bcd2ff', 0.55);
  fill.position.set(8, 5, 6);
  scene.add(fill);
}
scene.add(light.target);
const SUN = light.position.clone();
const diorama = buildDiorama();
scene.add(diorama.world);

/* ----------------------------------------------------------------- the cast --- */

const farmer = pegDoll({ coat: '#8a5a33', legs: '#3b4a6b', hat: 'straw', hatColour: '#dcb860' });
const owner = pegDoll({ coat: '#3f6b4a', legs: '#4a3a2a', hat: 'cap', hatColour: '#2b2b2b' });
const officer = pegDoll({ coat: '#c0282d', legs: '#1d1d2a', hat: 'shako', hatColour: '#151515', belts: '#f4f1ea' });
const admiral = pegDoll({ coat: '#1c2340', legs: '#f4f1ea', hat: 'bicorne', hatColour: '#111111' });
const emperor = pegDoll({ coat: '#2b3a55', legs: '#1a1a1a', hat: 'pickel', hatColour: '#151515', moustache: true, scale: 7 });
const ranger = pegDoll({ coat: '#6f7a4a', legs: '#4f4f36', hat: 'ranger', hatColour: '#b59a62' });
const cast = [farmer, owner, officer, admiral, emperor, ranger];
cast.forEach((d) => scene.add(d));

const usArmy = Array.from({ length: 32 }, () => pegDoll({ coat: '#2e4f9a', legs: '#7e8db3', hat: 'kepi', hatColour: '#24365f', detail: false }));
const ukArmy = Array.from({ length: 16 }, () => pegDoll({ coat: '#c0282d', legs: '#1d1d2a', hat: 'shako', hatColour: '#151515', belts: '#f4f1ea', detail: false }));
[...usArmy, ...ukArmy].forEach((d) => scene.add(d));
const cannons = Array.from({ length: 6 }, () => { const c = buildCannon(); scene.add(c); return c; });
const ships = Array.from({ length: 5 }, () => { const s = buildShip(); scene.add(s); return s; });
const pig = buildPig();
pig.scale.setScalar(0.62);
scene.add(pig);
[...cast, ...usArmy, ...ukArmy, pig].forEach((d) => { d.userData.size = d.scale.x; });

// Two big flags that spring up when the island is "claimed by both".
const claims = ['us', 'uk'].map((kind, k) => { const f = flagpole(kind, 1.3, 0.42); f.position.set(k ? -0.45 : 0.45, TOP, 0.1); scene.add(f); return f; });

// The two channels the treaty could have meant, either side of the island: dashed gold lines drawn on the sea.
const channels = [-1, 1].map((side) => {
  const g = new THREE.Group();
  for (let k = 0; k < 22; k++) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.02, 0.24), new THREE.MeshStandardMaterial({ color: '#ffd84a', emissive: '#ffb800', emissiveIntensity: 0.9 }));
    dash.position.set(side * 3.3 + Math.sin(k * 0.6) * 0.15, 0.05, -4.6 + k * 0.44);
    g.add(dash);
  }
  scene.add(g);
  return g;
});

// The rope for the tug of war.
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 8).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#d9c49a', roughness: 1 }));
const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.08, 0.015), new THREE.MeshStandardMaterial({ color: '#ffcc33', roughness: 0.6 }));
rope.add(ribbon);
ribbon.position.y = -0.04;
scene.add(rope);

// A puff of smoke, cotton-wool white, where the pig met its end.
const puff = Array.from({ length: 9 }, (_, k) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.07 + (k % 3) * 0.025, 16, 12), new THREE.MeshStandardMaterial({ color: '#f6f3ee', roughness: 1, transparent: true }));
  scene.add(m);
  return m;
});

// The emperor's balance, held out over the island.
const balance = new THREE.Group();
{
  const brass = new THREE.MeshPhysicalMaterial({ color: '#cfa64a', metalness: 0.8, roughness: 0.28, clearcoat: 0.6 });
  balance.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 12), brass));
  const beam = new THREE.Group();
  beam.position.y = 0.3;
  beam.add(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.9, 10).rotateZ(Math.PI / 2), brass));
  const pans = [-1, 1].map((sx, k) => {
    const pan = new THREE.Group();
    pan.position.set(sx * 0.43, 0, 0);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(0.11, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), brass);
    dish.position.y = -0.22;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.22, 6), brass);
    chain.position.y = -0.11;
    const f = flagpole(k ? 'uk' : 'us', 0.2, 0.12);
    f.position.y = -0.2;
    pan.add(dish, chain, f);
    beam.add(pan);
    return pan;
  });
  balance.add(beam);
  balance.userData = { beam, pans };
  scene.add(balance);
}

const earth = buildMascot();
scene.add(earth);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// A vintage poster's slab serif, for a story from 1859; the captions and the labels share it.
const FONT = "Rockwell, 'Rockwell Extra Bold', 'American Typewriter', Georgia, 'Noto Color Emoji', serif";
const GOLD = '#ffcf4a', RED = '#ff6b5e', SKY = '#9cc8ff', PINK = '#ffa7c4';
const showCaption = captions(LINES, shown, clock, { colours: [GOLD, GOLD, PINK, RED, GOLD, RED, SKY, RED, GOLD, GOLD, GOLD, RED, PINK], top: 1215, size: 70, font: FONT, skip: [0] });

// The hook pops in with the voice, a phrase at a time, over a picture that is already moving.
const hook = hookHeadline(over, [
  { html: `<span style="color:${PINK}">This pig</span> 🐷`, at: C(0, 0), size: 118 },
  { html: 'nearly started', at: C(0, 1), size: 84 },
  { html: `<span style="color:${RED}">a war</span>`, at: C(0, 2), size: 156 },
], { font: FONT, ink: '#1b120d', fill: '#fff8ea', fade: [CUT[1] - 0.25, CUT[1]] });

/** A museum label: cream card, a thin red rule inside its edge, slab-serif type. */
const label = (style, html = '') => el({ padding: '16px 34px 20px', background: '#fbf3e1', color: '#2a1a12', fontFamily: FONT, fontWeight: '800', border: '4px solid #2a1a12', outline: '3px solid #b8312f', outlineOffset: '-12px', boxShadow: '0 14px 30px rgba(20,10,5,.45)', opacity: '0', whiteSpace: 'nowrap', ...style }, over, html);
const chip = label({ left: '50%', top: '268px', fontSize: '54px', transform: 'translateX(-50%)', textAlign: 'center' });
const quote = label({ left: '150px', right: '150px', top: '300px', fontSize: '56px', whiteSpace: 'normal', textAlign: 'center', lineHeight: '1.18', fontStyle: 'italic' }, '“…over a squabble<br>about a <span style="color:#d6336c">pig</span>.”<br><span style="font-size:40px;font-style:normal">— the British admiral, 1859</span>');
const credit = el({ left: '120px', right: '120px', top: '320px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', opacity: '0' });
const CREDIT_HTML = `<span style="font-size:110px">PIG <span style="color:${PINK}">1</span></span><br><span style="font-size:80px">EMPIRES <span style="color:${RED}">0</span> 🐷</span>`;
el({ position: 'relative', color: '#1b120d', webkitTextStroke: '24px #1b120d' }, credit, CREDIT_HTML);
el({ left: '0', right: '0', top: '0', color: '#fff8ea' }, credit, CREDIT_HTML);
const tagline = label({ left: '50%', top: '1225px', fontSize: '44px', transform: 'translateX(-50%)' }, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 32], t = 0) {
  camera.position.set(px + Math.sin(t * 0.5) * 0.02, py + Math.sin(t * 0.7 + 1) * 0.015, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(x, z, half) {
  light.target.position.set(x, 0, z);
  light.position.set(x + SUN.x, SUN.y, z + SUN.z);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: a toy squeak on the first frame, a whoosh as the camera pulls back, a timpani hit under "war".
  say(0.0, 'pop', 0.24, { pitch: 1.9 });
  say(0.04, 'boing', 0.12, { pitch: 1.8 });
  say(0.2, 'whoosh', 0.14, { dur: 1.0 });
  say(C(0, 2) - 0.02, 'thud', 0.3, { pitch: 0.55 });
  // Claimed by both: two flags spring up, one after the other.
  say(T.claimed + 0.05, 'boing', 0.12, { pitch: 1.2 });
  say(T.claimed + 0.3, 'boing', 0.12, { pitch: 1.5 });
  // The pig at the potatoes: a crunch or two, and the farmer's surprise in the pause.
  for (let k = 0; k < 4; k++) say(CUT[2] + 0.3 + k * 0.45, 'click', 0.08, { pitch: 0.6 });
  say(E(2) + 0.05, 'boing', 0.22, { pitch: 0.9 });
  // A puff, not a shot; then a little harp of a chime as it floats up, and the sad trombone after the line.
  say(T.puff, 'whoosh', 0.1, { dur: 0.35 });
  say(T.puff + 0.05, 'pop', 0.11, { pitch: 0.7 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.ascend + 0.1 + k * 0.12, 'chime', 0.1, { pitch }));
  say(E(3) + 0.1, 'trombone', 0.3);
  // Ten dollars, a hundred: a till each time.
  say(T.ten + 0.25, 'kaching', 0.09);
  say(E(4) + 0.05, 'kaching', 0.2);
  // Soldiers: boots in step on the march, and the cannons rolling in.
  for (let k = 0; k < 7; k++) say(T.march + 0.1 + k * 0.32, 'thud', 0.1, { pitch: 1.6 });
  for (let k = 0; k < 6; k++) say(T.grow + k * 0.2, 'tick', 0.08);
  for (let k = 0; k < 3; k++) say(T.cannons + 0.2 + k * 0.35, 'roll', 0.08, { dur: 0.4 });
  // The fleet: water, a creak of timber, a bell.
  say(CUT[7] + 0.1, 'whoosh', 0.09, { dur: 1.2 });
  say(T.ships + 0.4, 'creak', 0.07);
  say(E(7) + 0.1, 'chime', 0.16, { pitch: 784 });
  // The admiral: a stamp of refusal, in the gap after his quote.
  say(E(8) + 0.12, 'slap', 0.2);
  // Twelve years: pages, a whistle-like chime for the sports day, a boing as the rope gives.
  say(T.years, 'rustle', 0.14, { dur: 0.5 });
  say(T.sports + 0.3, 'chime', 0.08, { pitch: 2093 });
  say(E(9) + 0.1, 'boing', 0.2, { pitch: 1.3 });
  // The emperor: a heavy step, a clink of the balance.
  say(starts[10] - 0.2, 'thud', 0.26, { pitch: 0.6 });
  say(T.points + 0.15, 'glass', 0.09);
  // Dawn at English Camp: a bell, and the halyard's squeak.
  say(CUT[11] + 0.2, 'chime', 0.12, { pitch: 1318.5 });
  for (let k = 0; k < 4; k++) say(T.raise + k * 0.4, 'creak', 0.06);
  // One pig: a heavenly chord in the pause, then the post-credit beat.
  [1046.5, 1318.5, 1568, 2093].forEach((pitch, k) => say(E(12) + 0.1 + k * 0.06, 'chime', 0.1, { pitch }));
  say(T.credit, 'whoosh', 0.16, { dur: 0.45 });
  say(T.credit + 0.25, 'boing', 0.24, { pitch: 1.4 });
  sounds.push(...follow.sounds(FOLLOW_AT));
}

/* ------------------------------------------------------------------ render --- */

// Placing a doll also stands it up straight again: no lean, size or pose carried over from another shot.
const place = (d, x, z, facing = 0, y = TOP) => {
  d.position.set(x, y, z); d.rotation.set(0, facing, 0); d.scale.setScalar(d.userData.size); d.visible = true;
  d.body.position.set(0, 0, 0); d.body.rotation.set(0, 0, 0); d.arms?.(0.08, 0.08);
};
const march = (d, t, k = 0) => { d.body.position.y = Math.abs(Math.sin(t * 8 + k)) * 0.015; d.arms(Math.sin(t * 8 + k) * 0.4, -Math.sin(t * 8 + k) * 0.4); };
const still = (d, t, k = 0) => { d.body.position.y = 0; d.body.rotation.z = Math.sin(t * 1.3 + k) * 0.02; d.arms(0.08, 0.08); };

/**
 * Two lines facing each other across the field, staged front to back for a tall frame: the red coats on the far
 * side facing us, the blue coats on the near side with their backs to us, four abreast.
 */
function standoff(t, n = 8) {
  ukArmy.forEach((d, k) => { if (k < n) { place(d, FIELD.x - 0.33 + (k % 4) * 0.22, FIELD.z - 0.45 - Math.floor(k / 4) * 0.2, 0); still(d, t, k); } });
  usArmy.forEach((d, k) => { if (k < n) { place(d, FIELD.x - 0.33 + (k % 4) * 0.22, FIELD.z + 0.45 + Math.floor(k / 4) * 0.2, Math.PI); still(d, t, k + 3); } });
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // Everything movable starts hidden; each shot shows its own.
  [...cast, ...usArmy, ...ukArmy, ...cannons, ...ships, pig, rope, balance, earth, ...claims, ...puff, ...channels].forEach((o) => { o.visible = false; });
  pig.angelic(false);
  pig.rotation.set(0, 0, 0);
  farmer.face(0);
  diorama.sea.flow(t);
  diorama.ukFlag.wave(t);
  diorama.usFlag.wave(t);
  diorama.ukFlag.raise(1);
  diorama.potatoes.forEach((p, k) => { p.visible = !(shot >= 2 && k % 4 === 1 && t > CUT[2] + 0.5 + k * 0.08); });
  ships.forEach((s) => s.ensign.wave(t));

  let view;
  if (shot === 0) {
    standoff(t);
    // Close on the pig munching in the gap between the lines; at "war" both armies throw their arms up.
    place(pig, FIELD.x, FIELD.z, 0);
    pig.rootle(t);
    if (t > C(0, 2)) [...ukArmy, ...usArmy].slice(0, 16).forEach((d, k) => d.arms(2.5 + Math.sin(t * 12 + k) * 0.2, 2.5 - Math.sin(t * 12 + k) * 0.2));
    ships.slice(0, 3).forEach((s, k) => { s.visible = true; s.position.set(-4.4 - k * 0.6, 0.02, -1.2 + k * 1.1); s.rotation.y = 0.3; s.rotation.z = Math.sin(t * 1.4 + k) * 0.02; });
    // From the pig's snout to the whole standoff in just over a second.
    view = mix([FIELD.x + 0.05, TOP + 0.3, FIELD.z + 0.62, FIELD.x, TOP + 0.13, FIELD.z, 34], [FIELD.x, TOP + 1.75, FIELD.z + 1.7, FIELD.x, TOP - 0.12, FIELD.z - 1.0, 40], smooth(prog(t, 0.15, 1.35)));
    frameLight(0, 0, 4);
  } else if (shot === 1) {
    // From high over the tray: the island in its sea; at "both" the two flags spring up in the middle.
    claims.forEach((f, k) => { f.visible = t > T.claimed + k * 0.25; f.scale.setScalar(eBack(prog(t, T.claimed + k * 0.25, T.claimed + k * 0.25 + 0.4)) || 0.001); f.wave(t); });
    // At "the treaty", up and back to show both channels; each draws itself down the sea as it is named.
    channels.forEach((g, k) => { g.visible = t > C(1, 5) + k * 0.5; g.children.forEach((d, i) => { d.visible = t > C(1, 5) + k * 0.5 + i * 0.03; }); });
    const wide = smooth(prog(t, C(1, 4) - 0.2, C(1, 5) + 0.3));
    view = mix(mix([0.4, 7.4, 6.2, 0, 0, 0.2, 34], [0.3, 6.6, 5.4, 0, 0, 0.1, 34], smooth(prog(t, CUT[1], C(1, 4)))), [0, 13.5, 6.5, 0, 0, -0.3, 46], wide);
    frameLight(0, 0, 6);
  } else if (shot === 2 || shot === 3) {
    // The potato patch: the pig snuffling in the rows; the farmer comes round the fence.
    place(pig, PATCH.x + 0.12, PATCH.z - 0.02, -0.6, TOP + 0.02);
    pig.rootle(t);
    const walk = smooth(prog(t, T.farmer, T.spotted - 0.1));
    place(farmer, lerp(PATCH.x + 1.1, PATCH.x + 0.5, walk), lerp(PATCH.z + 0.75, PATCH.z + 0.42, walk), -2.0);
    if (shot === 2) {
      walk < 1 ? march(farmer, t) : still(farmer, t);
      if (t > T.spotted) farmer.arms(2.4, 2.4);
      view = mix([PATCH.x + 1.05, TOP + 0.95, PATCH.z + 2.2, PATCH.x + 0.4, TOP + 0.1, PATCH.z + 0.1, 32], [PATCH.x + 0.95, TOP + 0.9, PATCH.z + 2.0, PATCH.x + 0.4, TOP + 0.1, PATCH.z + 0.1, 32], prog(t, CUT[2], CUT[3]));
    } else {
      // Red in the face and hopping mad; then a puff, and the pig floats up, winged and haloed.
      farmer.face(clamp((t - CUT[3]) * 2));
      farmer.body.position.y = Math.abs(Math.sin(t * 22)) * 0.03;
      farmer.arms(2.2 + Math.sin(t * 20) * 0.5, 2.2 - Math.sin(t * 20) * 0.5);
      const gone = t > T.puff + 0.2;
      pig.visible = !gone || t > T.ascend - 0.1;
      if (t > T.puff) puff.forEach((m, k) => {
        const u = prog(t, T.puff, T.puff + 1.6), a = (k / puff.length) * TAU;
        m.visible = u < 1;
        m.position.set(PATCH.x + 0.12 + Math.cos(a) * 0.12 * (0.4 + u), TOP + 0.12 + (k % 3) * 0.06 + u * 0.15, PATCH.z - 0.02 + Math.sin(a) * 0.1 * (0.4 + u));
        m.scale.setScalar(eBack(Math.min(1, u * 4)) * (1 - u * 0.5));
        m.material.opacity = 1 - u * u;
      });
      if (t > T.ascend - 0.1) {
        pig.angelic(true, t);
        const up = smooth(prog(t, T.ascend - 0.1, CUT[4]));
        pig.position.set(PATCH.x + 0.12, TOP + 0.05 + up * 0.75, PATCH.z - 0.02);
        pig.rotation.y = Math.sin(t * 2) * 0.3 + 0.4;
      }
      view = mix([PATCH.x + 0.95, TOP + 0.9, PATCH.z + 2.0, PATCH.x + 0.4, TOP + 0.15, PATCH.z + 0.1, 32], [PATCH.x + 0.95, TOP + 1.0, PATCH.z + 2.4, PATCH.x + 0.3, TOP + 0.45, PATCH.z, 34], smooth(prog(t, T.ascend - 0.2, CUT[4])));
    }
    frameLight(PATCH.x, PATCH.z, 2);
  } else if (shot === 4) {
    // The farmer and the pig's owner at the farm gate, haggling.
    place(farmer, HAGGLE.x + 0.13, HAGGLE.z, -1.4);
    place(owner, HAGGLE.x - 0.13, HAGGLE.z, 1.4);
    still(farmer, t);
    still(owner, t, 2);
    if (t > T.ten) farmer.arms(0.1, 1.4 + Math.sin(t * 6) * 0.1);
    if (t > T.hundred) owner.arms(1.5 + Math.sin(t * 9) * 0.25, 0.1);
    view = [HAGGLE.x + 0.05, TOP + 0.5, HAGGLE.z + 1.75, HAGGLE.x, TOP + 0.2, HAGGLE.z, 30];
    frameLight(HAGGLE.x, HAGGLE.z, 2);
  } else if (shot === 5) {
    if (t < T.march - 0.1) {
      // A British officer wags his finger at the farmer.
      place(officer, HAGGLE.x - 0.13, HAGGLE.z, 1.4);
      place(farmer, HAGGLE.x + 0.13, HAGGLE.z, -1.4);
      still(farmer, t);
      officer.arms(0.1, 2.6 + Math.sin(t * 14) * 0.25);
      farmer.arms(0.6, 0.6);
      view = [HAGGLE.x + 0.05, TOP + 0.5, HAGGLE.z + 1.75, HAGGLE.x, TOP + 0.2, HAGGLE.z, 30];
      frameLight(HAGGLE.x, HAGGLE.z, 2);
    } else {
      // Blue coats marching up from the south shore in two files.
      usArmy.forEach((d, k) => {
        if (k >= 12) return;
        const run = (t - T.march) * 0.55 - Math.floor(k / 2) * 0.18;
        place(d, US_CAMP.x - 0.2 + (k % 2) * 0.22, lerp(-0.4, 1.7, clamp(run / 2.4)), 0);
        march(d, t, k);
      });
      view = [US_CAMP.x - 0.09, TOP + 0.8, 3.3, US_CAMP.x - 0.09, TOP + 0.12, 0.7, 34];
      frameLight(US_CAMP.x, 1.5, 3);
    }
  } else if (shot === 6) {
    // The American camp fills up, rank by rank, and the cannons roll in in front.
    const shown = Math.round(lerp(8, usArmy.length, smooth(prog(t, T.grow - 0.2, T.cannons))));
    usArmy.forEach((d, k) => {
      if (k >= shown) return;
      const pop = eBack(prog(t, CUT[6] + k * 0.05, CUT[6] + k * 0.05 + 0.3));
      place(d, US_CAMP.x - 0.6 + (k % 8) * 0.19, US_CAMP.z - 0.75 + Math.floor(k / 8) * 0.22, 0);
      d.scale.setScalar(Math.max(0.001, pop));
      still(d, t, k);
    });
    cannons.forEach((c, k) => {
      const roll = smooth(prog(t, T.cannons + k * 0.12, T.cannons + k * 0.12 + 0.8));
      c.visible = t > T.cannons;
      c.position.set(US_CAMP.x - 0.55 + k * 0.24, TOP, lerp(US_CAMP.z + 0.9, US_CAMP.z + 0.25, roll));
      c.rotation.y = Math.PI;
    });
    view = mix([US_CAMP.x - 0.1, 1.2, US_CAMP.z + 2.3, US_CAMP.x - 0.05, TOP + 0.1, US_CAMP.z - 0.15, 34], [US_CAMP.x - 0.1, 1.35, US_CAMP.z + 2.6, US_CAMP.x - 0.05, TOP + 0.1, US_CAMP.z - 0.15, 36], prog(t, CUT[6], CUT[7]));
    frameLight(US_CAMP.x, US_CAMP.z, 2.5);
  } else if (shot === 7 || shot === 8) {
    // The fleet sails in from the west and lines up off the shore.
    ships.forEach((s, k) => {
      // Already sailing into view as the shot opens, so the ships are there when "five warships" is said.
      const come = smooth(prog(t, CUT[7] - 0.4 + k * 0.15, T.ships + 0.5 + k * 0.12));
      s.visible = true;
      s.position.set(lerp(-11, -3.7 - (k % 2) * 0.9, come), 0.02 + Math.sin(t * 1.6 + k) * 0.01, -2.4 + k * 1.15);
      s.rotation.set(0, 0.05, Math.sin(t * 1.4 + k) * 0.025);
    });
    if (shot === 7) {
      view = mix([-1.3, 1.7, 3.6, -4.9, 0.3, -0.2, 36], [-1.5, 1.6, 3.3, -4.8, 0.3, -0.2, 36], prog(t, CUT[7], CUT[8]));
      frameLight(-5, 0, 4);
    } else {
      // On the nearest deck, the admiral shaking his head; the halo'd pig drifts past at "pig".
      const s = ships[2];
      place(admiral, s.position.x + 0.15, s.position.z + 0.02, Math.PI / 2 + 0.3, 0.29);
      still(admiral, t);
      if (t > T.refuse) { admiral.body.rotation.y = Math.sin((t - T.refuse) * 9) * 0.45 * Math.exp(-(t - T.refuse) * 0.8); admiral.arms(0.9, 0.9); }
      if (t > T.quote + 0.6) {
        pig.visible = true;
        pig.angelic(true, t);
        pig.position.set(s.position.x + 0.15 + lerp(0.9, -0.2, prog(t, T.quote + 0.6, CUT[9])), 0.75 + Math.sin(t * 2) * 0.04, s.position.z - 0.25);
        pig.rotation.y = -Math.PI / 2;
      }
      view = [s.position.x + 1.7, 0.95, s.position.z + 0.95, s.position.x + 0.1, 0.55, s.position.z, 30];
      frameLight(s.position.x, s.position.z, 2);
    }
  } else if (shot === 9) {
    // Twelve years of sharing: a tug of war on the field, red against blue, the ribbon going back and forth.
    const tug = Math.sin((t - CUT[9]) * 2.2) * 0.12 + (t > E(9) ? (t - E(9)) * 0.5 : 0);
    rope.visible = true;
    rope.position.set(FIELD.x + tug, TOP + 0.2, FIELD.z + 0.2);
    for (let k = 0; k < 3; k++) {
      const red = ukArmy[k], blue = usArmy[k];
      place(red, FIELD.x - 0.16 - k * 0.15 + tug, FIELD.z + 0.2, Math.PI / 2);
      place(blue, FIELD.x + 0.16 + k * 0.15 + tug, FIELD.z + 0.2, -Math.PI / 2);
      for (const [d, lean] of [[red, 0.35], [blue, -0.35]]) { d.body.rotation.z = 0; d.rotation.z = lean * (1 + Math.sin(t * 6 + k) * 0.1); d.arms(1.4, 1.4); }
    }
    // Spectators of both sides cheering at the touchline.
    for (let k = 4; k < 9; k++) {
      const d = k % 2 ? usArmy[k] : ukArmy[k];
      place(d, FIELD.x - 0.4 + (k - 4) * 0.2, FIELD.z - 0.3, 0.1);
      d.arms(2.6 + Math.sin(t * 9 + k) * 0.3, 2.6 - Math.sin(t * 9 + k) * 0.3);
      d.body.position.y = Math.abs(Math.sin(t * 9 + k)) * 0.025;
    }
    view = mix([FIELD.x, TOP + 0.8, FIELD.z + 2.3, FIELD.x, TOP + 0.18, FIELD.z, 44], [FIELD.x, TOP + 0.75, FIELD.z + 2.15, FIELD.x, TOP + 0.18, FIELD.z, 44], prog(t, CUT[9], CUT[10]));
    frameLight(FIELD.x, FIELD.z, 2);
  } else if (shot === 10) {
    // The German Emperor, a giant beyond the tray, holds a balance over the island; it tips to America.
    place(emperor, 0, -6.3, 0, 0);
    still(emperor, t);
    emperor.arms(0.15, 1.2);
    balance.visible = true;
    balance.position.set(0.95, 1.35, -5.6);
    const tip = t > T.points ? -0.32 * eBack(prog(t, T.points, T.points + 0.6)) : Math.sin(t * 2.4) * 0.12;
    balance.userData.beam.rotation.z = tip;
    balance.userData.pans.forEach((p) => { p.rotation.z = -tip; p.children[2].wave(t); });
    view = mix([0.35, 1.05, -0.6, 0.25, 1.55, -6.0, 40], [0.35, 1.0, -0.9, 0.25, 1.6, -6.0, 40], prog(t, CUT[10], CUT[11]));
    frameLight(0, -4, 6);
  } else if (shot === 11) {
    // Dawn at English Camp: a ranger runs the Union Flag up the pole.
    const pole = diorama.ukFlag;
    place(ranger, pole.position.x - 0.12, pole.position.z + 0.12, 0.4);
    const pull = prog(t, T.raise - 0.6, E(11) + 0.2);
    pole.raise(smooth(pull));
    ranger.arms(0.2, 2.2 + Math.sin(t * 10) * 0.35 * (pull < 1 ? 1 : 0));
    view = mix([pole.position.x + 0.4, TOP + 0.55, pole.position.z + 2.0, pole.position.x - 0.06, TOP + 0.45, pole.position.z, 38], [pole.position.x + 0.38, TOP + 0.6, pole.position.z + 1.85, pole.position.x - 0.06, TOP + 0.55, pole.position.z, 38], prog(t, CUT[11], CUT[12]));
    frameLight(pole.position.x, pole.position.z, 2);
  } else if (shot === 12) {
    // Everyone lined up, peaceful; and above them the only casualty, floating in glory.
    standoff(t, 12);
    pig.visible = true;
    pig.angelic(true, t);
    pig.position.set(FIELD.x, TOP + 0.75 + Math.sin(t * 2) * 0.04, FIELD.z);
    pig.rotation.y = Math.sin(t * 1.2) * 0.4;
    const tilt = smooth(prog(t, T.onePig - 0.3, T.onePig + 0.5));
    view = mix([FIELD.x, TOP + 1.3, FIELD.z + 2.1, FIELD.x, TOP + 0.25, FIELD.z - 0.1, 40], [FIELD.x, TOP + 1.2, FIELD.z + 2.0, FIELD.x, TOP + 0.45, FIELD.z - 0.1, 40], tilt);
    frameLight(FIELD.x, FIELD.z, 2.5);
  } else {
    // The post-credit beat: the Earth pops up over the field, small and high, with the score.
    standoff(t, 6);
    const pop = eBack(prog(t, T.credit, T.credit + 0.35));
    earth.visible = true;
    earth.position.set(FIELD.x, TOP + 0.62 * pop + 0.2, FIELD.z + 0.3);
    earth.scale.setScalar(Math.max(0.01, pop * 0.36));
    earth.pose(t, { look: Math.sin((t - T.credit) * 2.6) * 0.6, bounce: 0.5 });
    view = [FIELD.x, TOP + 0.85, FIELD.z + 2.6, FIELD.x, TOP + 0.78, FIELD.z + 0.3, 34];
    frameLight(FIELD.x, FIELD.z, 2.5);
  }
  aim(view, t);
  // Something new every couple of seconds: a quick push-in on alternate captions (not in the hook, which moves on its own).
  if (shot > 0 && shot < 13) { camera.fov = view[6] * punchIn(VOICE, clock, t); camera.updateProjectionMatrix(); }

  /* The overlays. */
  hook.update(t);
  const showChip = (html, from) => { chip.innerHTML = html; chip.style.opacity = String(clamp(prog(t, from - 0.1, from + 0.1))); };
  chip.style.opacity = '0';
  if (shot === 1) showChip(t < T.channels ? '📍 San Juan Island, 1859' : 'Which channel? 🤷', t < T.channels ? CUT[1] + 0.3 : T.channels);
  if (shot === 4 && t >= T.ten) showChip(t < T.hundred ? 'Farmer: <span style="color:#2f7d4a">$10</span> 💵' : 'Owner: <span style="color:#b8312f">$100</span> 💰', t < T.hundred ? T.ten : T.hundred);
  if (shot === 5 && t < T.march - 0.1) showChip('“You’re under arrest!” 😤', CUT[5] + 0.4);
  if (shot === 6) showChip(`🪖 ${Math.round(lerp(66, 461, smooth(prog(t, T.grow, T.grow + 1.4))))} soldiers${t > T.cannons ? ' · 14 cannons' : ''}`, CUT[6] + 0.1);
  if (shot === 7) showChip(`⚓ 5 warships${t > T.guns ? ' · 70 guns' : ''}${t > T.men ? '<br>2,000+ men' : ''}`, T.ships);
  if (shot === 9) showChip(`🗓️ ${Math.round(lerp(1860, 1872, smooth(prog(t, T.years - 0.3, T.sports + 0.5))))}`, T.years - 0.3);
  if (shot === 10 && t > T.points) showChip('🇺🇸 The island goes to America', T.points + 0.2);
  if (shot === 11) showChip('🇬🇧 Raised every morning', T.raise);
  quote.style.opacity = String(shot === 8 ? clamp(prog(t, T.quote - 0.1, T.quote + 0.15)) : 0);
  credit.style.opacity = String(shot === 13 ? clamp(prog(t, T.credit + 0.2, T.credit + 0.4)) : 0);
  tagline.style.opacity = String(shot === 13 ? clamp(prog(t, T.credit + 0.5, T.credit + 0.7)) : 0);
  follow.update(t, shot === 13 ? FOLLOW_AT : Infinity);
  showCaption(t);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // Piano, strings and a cello: mock-heroic, as grand as two empires and as small as a pig.
  // The first scene is a moment long: the music's soft opening would otherwise muffle the hook.
  music: { mood: 'gallery', seed: 1859, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[1], kind: 'statement' }, { start: CUT[1], end: CUT[5], kind: 'device' }, { start: CUT[5], end: CUT[9], kind: 'statement' }, { start: CUT[9], end: CUT[13], kind: 'device' }, { start: CUT[13], end: DURATION, kind: 'end' }], drops: [T.march] },
  // The cover: the whole headline in, over the standoff.
  // Inside the hook shot, after its last phrase is in and before it fades for the cut.
  info: { cover: +Math.min(E(0) + 0.1, CUT[1] - 0.35).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Rockwell') },
});
