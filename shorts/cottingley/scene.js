/*
 * The Cottingley Fairies: how two cousins fooled the man who invented Sherlock
 * Holmes with paper fairies. A funny true story made as a needle-felted model of
 * a Yorkshire village, where the only flat, painted things are the fairies, cut to the voice:
 *
 *   0  the hook, three cuts on its three phrases: a fairy dancing; Conan Doyle's eye through a magnifier;
 *      the fairy side on, a card on a hatpin
 *   1  1917, a Yorkshire village: the cousins come up the garden, wet feet dripping
 *   2  their excuse: playing with fairies by the stream (cut to where Frances points)
 *   3  they borrow the camera and come back with proof
 *   4  the photograph: four fairies dancing (sepia, still)
 *   5  Dad: "Cardboard."
 *   6  1920: the photos reach Conan Doyle at his desk, the deerstalker on its stand
 *   7  he believes them
 *   8  a famous magazine, sold out in days
 *   9  an expert: "entirely genuine" (a stamp)
 *  10  the fairies' very fashionable hairdos
 *  11  1983: the cousins confess; the camera goes round a fairy to show the card and the hatpin
 *  12  "we could only keep quiet": the cousins, old, laughing
 *  13  but one swore the last photo was real: the photograph on a museum wall
 *  14  the post-credit beat: the Earth in paper wings, and the follow button
 *
 * Every camera move has a reason (a reveal, an arrival, following the girls); nothing drifts or pulses.
 * Facts and where they were checked are in script.js. The world and its people are world.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { buildMascot } from './mascot.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { BECK_Z, BUSH, add, boxCamera, buildGarden, buildKitchen, buildMuseum, buildStudy, deerstalker, felt, gloss, magnifyingGlass, openBook, paperFairy, person, photograph } from './world.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));

/* -------------------------------------------------------------- the timing --- */

// Brisk, with a held beat after "Cardboard", after "believed them", and before the last word.
const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.15, 5: 0.5, 7: 0.4, 11: 0.3, 13: 0.45 } });
const { starts, C, E } = clock;
const CREDIT = clock.end + 0.45;
const FOLLOW_AT = CREDIT + 0.9;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.12 : 0)), CREDIT - 0.1];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  doyleEye: C(0, 1) - 0.05,
  paperSide: C(0, 2) - 0.05,
  feet: C(1, 4) - 0.1,
  point: C(2, 2) - 0.1,
  proof: C(3, 2) - 0.1,
  doyleName: C(6, 2) - 0.1,
  detective: C(6, 4) - 0.1,
  soldOut: C(8, 2),
  genuine: C(9, 2),
  cardboard: C(11, 2) - 0.1,
  book: C(11, 3) - 0.1,
  hatpins: C(11, 4) - 0.1,
  quote: C(12, 1),
  lastPhoto: C(13, 2),
  credit: CREDIT,
};

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eaf4ff',
  backdrop: ['#3f8fe0', '#7fbcef', '#d6ecf8'],
  envIntensity: 0.75,
  hemi: ['#eef6ff', '#7aa457', 0.8],
  key: { color: '#fff1da', intensity: 2.9, position: [-5, 9, 6] },
  shadow: 6,
  // Photographed like a felt model on a table on a summer's day: a shallow lens, contact shadows, soft sun, a little film.
  lens: { focus: 4, aperture: 0.0022, maxblur: 0.008 },
  bloom: [0.12, 0.45, 1.0],
  ao: { radius: 0.16, thickness: 1, blend: 0.9 },
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.028, vignette: 0.24, aberration: 0.0008, warmth: 0.05, saturation: 1.1, contrast: 1.06 },
});
// Close-ups come within a hand's width of the fairies: the lens must see that near.
camera.near = 0.03;
camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SUN = light.position.clone();
const garden = buildGarden();
scene.add(garden.world);
// The study sits far off, out of the garden's view, with its own light.
const study = buildStudy();
study.position.set(40, 0, 0);
scene.add(study);
const lamp = new THREE.PointLight('#ffd9a0', 2.2, 5);
lamp.position.set(40.8, 1.5, -0.4);
scene.add(lamp);
// A museum wall, a third place, for the last photograph.
const museum = buildMuseum();
museum.position.set(-40, 0, 0);
scene.add(museum);
// A spotlight on the last photograph.
const spot = new THREE.SpotLight('#fff1d6', 14, 6, 0.42, 0.6);
spot.position.set(-40, 3.6, 1.2);
spot.target.position.set(-40, 1.9, -0.5);
scene.add(spot, spot.target);
const kitchen = buildKitchen();
// Their teacups, on the near side of the table (put away while the book lies there).
const cups = kitchen.cups;
kitchen.position.set(0, 0, 40);
scene.add(kitchen);

/* ----------------------------------------------------------------- the cast --- */

const elsie = person('elsie'), frances = person('frances'), dad = person('dad'), doyle = person('doyle');
const expert = person('expert'), oldElsie = person('oldElsie'), oldFrances = person('oldFrances');
const cast = [elsie, frances, dad, doyle, expert, oldElsie, oldFrances];
cast.forEach((p) => scene.add(p));
const fairies = Array.from({ length: 4 }, (_, k) => { const f = paperFairy(k + 1); scene.add(f); return f; });
// The little box camera the girls took down to the beck.
const boxCam = boxCamera();
scene.add(boxCam);
// The glass plate they held up, and the photographs: the famous one, the last one, the one in Doyle's hand.
// A dark glass negative in a pale wooden slide, so it reads against the sky.
const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.15), gloss('#2f3a44', { rough: 0.05, coat: 1 }));
plate.material.side = THREE.DoubleSide;
add(plate, new RoundedBoxGeometry(0.25, 0.2, 0.012, 2, 0.004), gloss('#c9a06a', { rough: 0.4, coat: 0.4 }), [0, 0, -0.008]);
scene.add(plate);
// Wet feet: drops falling off the shoes, and a dark wet patch under each.
const wet = new THREE.Group();
const drops = Array.from({ length: 8 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), new THREE.MeshStandardMaterial({ color: '#8fc3ea', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.9 })); d.scale.y = 1.4; wet.add(d); return d; });
const puddles = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.07, 24), new THREE.MeshBasicMaterial({ color: '#3d5a48', transparent: true, opacity: 0.55 })); m.rotation.x = -Math.PI / 2; m.scale.set(1, 1.4, 1); wet.add(m); return m; });
scene.add(wet);
const handPhoto = photograph(0.3, 0.22);
scene.add(handPhoto);
const lastPhoto = photograph(1.2, 0.9);
lastPhoto.position.set(-40, 1.9, -0.52);
scene.add(lastPhoto);
// The magnifier, and Sherlock's deerstalker on a stand in the study.
const magnifier = magnifyingGlass();
// Doyle's eye as the lens shows it: huge, and looking about.
const bigEye = new THREE.Group();
bigEye.add(new THREE.Mesh(new THREE.CircleGeometry(0.075, 32), new THREE.MeshBasicMaterial({ color: '#fbf7f0' })));
const iris = new THREE.Group();
iris.add(new THREE.Mesh(new THREE.CircleGeometry(0.036, 28), new THREE.MeshBasicMaterial({ color: '#5b7a96' })));
const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.018, 20), new THREE.MeshBasicMaterial({ color: '#1c140f' }));
pupil.position.z = 0.001;
const glint = new THREE.Mesh(new THREE.CircleGeometry(0.008, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
glint.position.set(0.012, 0.013, 0.002);
iris.add(pupil, glint);
iris.position.z = 0.002;
bigEye.add(iris);
const lid = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.082, 32), new THREE.MeshBasicMaterial({ color: '#2b1d14' }));
bigEye.add(lid);
bigEye.position.z = 0.004;
magnifier.add(bigEye);
scene.add(magnifier);
// Sherlock's deerstalker on a turned hat stand, side on so its two peaks read.
const hatStand = new THREE.Group();
const standWood = gloss('#5a3622', { rough: 0.35, coat: 0.5 });
add(hatStand, new THREE.CylinderGeometry(0.025, 0.03, 1.55, 14), standWood, [0, 0.775, 0]);
add(hatStand, new THREE.CylinderGeometry(0.2, 0.24, 0.05, 24), standWood, [0, 0.025, 0]);
add(hatStand, new THREE.SphereGeometry(0.05, 14, 10), standWood, [0, 1.55, 0]);
const deer = deerstalker();
deer.position.set(0, 1.56, 0);
hatStand.add(deer);
hatStand.rotation.y = Math.PI / 2;
hatStand.position.set(38.9, 0, -1.0);
scene.add(hatStand);
// The magazine stack and its SOLD OUT card; the expert's GENUINE stamp; the children's book.
// A newsagent's round table for the stack (only in the magazine shot).
const magTable = new THREE.Group();
add(magTable, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 32), gloss('#6a3420', { rough: 0.32, coat: 0.6 }), [0, 0.74, 0]);
add(magTable, new THREE.CylinderGeometry(0.04, 0.05, 0.72, 12), gloss('#6a3420', { rough: 0.32, coat: 0.6 }), [0, 0.37, 0]);
magTable.position.set(0.1, 0, 0.3);
study.add(magTable);
const mags = Array.from({ length: 14 }, (_, k) => {
  const m = new THREE.Group();
  add(m, new RoundedBoxGeometry(0.42, 0.025, 0.58, 2, 0.006), felt(k % 2 ? '#c94f3c' : '#d65e48', { repeat: 1 }), [0, 0, 0]);
  add(m, new THREE.BoxGeometry(0.4, 0.02, 0.56), felt('#f4efe2', { repeat: 1 }), [0.012, 0, 0], false);
  m.position.set(0.1 * Math.sin(k), 0.78 + k * 0.026, 0.25 + 0.02 * Math.cos(k * 2));
  m.rotation.y = Math.sin(k * 3) * 0.08;
  study.add(m);
  return m;
});
const coverMag = photograph(0.42, 0.58);
coverMag.position.set(40.2, 1.15, 0.2);
coverMag.rotation.x = -0.2;
scene.add(coverMag);
const book = openBook(0.9, 0.6);
book.position.set(0, 0.77, 40.25);
scene.add(book);
const earth = buildMascot();
const wings = [-1, 1].map((sx) => {
  const w = new THREE.Mesh(new THREE.CircleGeometry(0.35, 28), new THREE.MeshBasicMaterial({ color: '#e6f3ff', transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
  w.scale.set(0.6, 1, 1);
  w.position.set(sx * 0.45, 0.25, -0.15);
  w.rotation.z = sx * 0.6;
  earth.add(w);
  return w;
});
scene.add(earth);

/* -------------------------------------------------------------- the pictures --- */

/** The famous photograph, painted onto a canvas: the girl behind the bush, four fairies dancing. */
function paintPhoto(c, { sunbath = false } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#d9c49a'); grad.addColorStop(1, '#8a6e48');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(70,50,30,.35)';
  for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(w * (0.1 + k * 0.1), h * (0.75 + (k % 3) * 0.05), 70, 40, 0, 0, TAU); g.fill(); }
  if (!sunbath) {
    g.fillStyle = '#e8d6b8'; g.beginPath(); g.arc(w * 0.5, h * 0.3, 52, 0, TAU); g.fill();
    g.fillStyle = '#5a4030'; g.beginPath(); g.ellipse(w * 0.5, h * 0.22, 64, 40, 0, Math.PI, TAU); g.fill();
    g.fillStyle = '#d9c4a4'; g.fillRect(w * 0.42, h * 0.4, w * 0.16, h * 0.5);
  }
  for (let k = 0; k < (sunbath ? 2 : 4); k++) {
    const x = w * (sunbath ? 0.35 + k * 0.3 : 0.2 + k * 0.2), y = h * (sunbath ? 0.45 : 0.62 - (k % 2) * 0.06);
    g.fillStyle = 'rgba(250,244,230,.9)'; g.beginPath(); g.ellipse(x - 20, y - 18, 16, 28, -0.5, 0, TAU); g.ellipse(x + 20, y - 18, 16, 28, 0.5, 0, TAU); g.fill();
    g.fillStyle = '#f2e6cc'; g.beginPath(); g.moveTo(x - 8, y - 10); g.lineTo(x + 8, y - 10); g.lineTo(x + 22, y + 26); g.lineTo(x - 22, y + 26); g.fill();
    g.beginPath(); g.arc(x, y - 22, 10, 0, TAU); g.fill();
  }
  // Grain and a darkened edge, as an old print has.
  for (let k = 0; k < 4000; k++) { g.fillStyle = `rgba(40,25,10,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.8);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(40,25,10,.55)');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
}
paintPhoto(handPhoto.canvas); handPhoto.texture.needsUpdate = true;
paintPhoto(lastPhoto.canvas, { sunbath: true }); lastPhoto.texture.needsUpdate = true;
{
  const c = coverMag.canvas, g = c.getContext('2d');
  g.fillStyle = '#c94f3c'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#f6efe0'; g.fillRect(40, 40, c.width - 80, c.height - 80);
  g.fillStyle = '#2a1e16'; g.textAlign = 'center'; g.font = '800 54px Georgia, serif';
  g.fillText('FAIRIES', c.width / 2, 120); g.fillText('PHOTOGRAPHED', c.width / 2, 180);
  g.font = 'italic 30px Georgia, serif'; g.fillText('An Epoch-Making Event', c.width / 2, 230);
  const inner = document.createElement('canvas'); inner.width = 640; inner.height = 480; paintPhoto(inner);
  g.drawImage(inner, 90, 260, c.width - 180, 190);
  coverMag.texture.needsUpdate = true;
}
{
  const c = book.canvas, g = c.getContext('2d');
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#c8b898'; g.fillRect(c.width / 2 - 3, 0, 6, c.height);
  g.fillStyle = '#3a2a1e'; g.font = 'italic 30px Georgia, serif'; g.textAlign = 'center';
  g.font = 'italic 28px Georgia, serif';
  g.fillText('The Fairies', c.width * 0.37, 80); g.fillText('Dance', c.width * 0.37, 114);
  for (let k = 0; k < 3; k++) {
    const x = c.width * (0.58 + k * 0.07), y = c.height * 0.55;
    g.strokeStyle = '#3a2a1e'; g.lineWidth = 3; g.fillStyle = ['#f2b8c6', '#b8d8f2', '#f6e3a1'][k];
    g.beginPath(); g.moveTo(x - 8, y - 20); g.lineTo(x + 8, y - 20); g.lineTo(x + 26, y + 40); g.lineTo(x - 26, y + 40); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#f6dcc6'; g.beginPath(); g.arc(x, y - 34, 13, 0, TAU); g.fill(); g.stroke();
  }
  for (let k = 0; k < 9; k++) { g.fillStyle = 'rgba(58,42,30,.4)'; g.fillRect(160, 150 + k * 28, 140, 4); }
  book.texture.needsUpdate = true;
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// A bold British sans for the captions, the hook and the labels.
const FONT = "'Gill Sans', 'Gill Sans MT', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const HAND = FONT;
const ROSE = '#ffb7c9', GOLD = '#ffd77a', SKY = '#a8d8ff', LEAF = '#bfe7a3';
const showCaption = captions(LINES, shown, clock, { colours: [ROSE, GOLD, LEAF, GOLD, ROSE, GOLD, SKY, GOLD, ROSE, GOLD, ROSE, GOLD, GOLD, ROSE], top: 1215, size: 70, font: FONT, ink: '#2b1d14', skip: [0] });
const hook = hookHeadline(over, [
  { html: 'Two kids fooled', at: C(0, 0), size: 84 },
  { html: `the man who invented <span style="color:${GOLD}">Sherlock Holmes</span>`, at: C(0, 1), size: 64 },
  { html: `with <span style="color:${ROSE}">paper fairies</span> 🧚`, at: C(0, 2), size: 92 },
], { font: FONT, ink: '#2b1d14', fill: '#fff8ec', fade: [CUT[1] - 0.25, CUT[1]] });
/** A label: a cream card with a dark border and a rose inner line. */
const note = (style, html = '') => el({ padding: '16px 34px 20px', background: '#fff8ec', color: '#2b1d14', fontFamily: HAND, fontWeight: '800', border: '4px solid #2b1d14', outline: '3px solid #e8708f', outlineOffset: '-12px', boxShadow: '0 14px 30px rgba(20,10,5,.4)', borderRadius: '10px', opacity: '0', whiteSpace: 'nowrap', ...style }, over, html);
const chip = note({ left: '50%', top: '268px', fontSize: '54px', transform: 'translateX(-50%) rotate(-2deg)', textAlign: 'center' });
const quote = note({ left: '130px', right: '130px', top: '300px', fontSize: '50px', whiteSpace: 'normal', textAlign: 'center', lineHeight: '1.25', transform: 'rotate(-1deg)' }, '“Two village kids and a brilliant man like Conan Doyle – well, we could only keep quiet.”<br><span style="font-size:36px">— one of the cousins, 1985</span>');
const stamp = el({ left: '230px', top: '560px', width: '620px', textAlign: 'center', font: `900 96px ${FONT}`, color: '#2f7a4a', border: '12px solid #2f7a4a', borderRadius: '18px', padding: '6px 0 12px', transform: 'rotate(-10deg)', opacity: '0', background: 'rgba(251,244,228,.85)' }, over, 'GENUINE ✓');
const soldOut = el({ left: '250px', top: '560px', width: '580px', textAlign: 'center', font: `900 104px ${FONT}`, color: '#b8312f', border: '12px solid #b8312f', borderRadius: '18px', padding: '6px 0 12px', transform: 'rotate(8deg)', opacity: '0', background: 'rgba(251,244,228,.9)' }, over, 'SOLD OUT');
// The photograph's own look: sepia over the scene and a white border, for the shot that is the famous photo.
const sepia = el({ inset: '0', background: '#8a6236', mixBlendMode: 'color', opacity: '0', pointerEvents: 'none' });
const border = el({ inset: '0', border: '46px solid #f6f0e2', boxShadow: 'inset 0 0 90px rgba(60,35,15,.6)', opacity: '0', pointerEvents: 'none' });
over.prepend(border); over.prepend(sepia);
const credit = el({ left: '120px', right: '120px', top: '330px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', opacity: '0' });
const CREDIT_HTML = `<span style="font-size:100px;white-space:nowrap">FAIRY <span style="color:${ROSE}">NUFF</span> <span style="font-size:84px">🧚</span></span>`;
el({ position: 'relative', color: '#2b1d14', webkitTextStroke: '24px #2b1d14' }, credit, CREDIT_HTML);
el({ left: '0', right: '0', top: '0', color: '#fff8ec' }, credit, CREDIT_HTML);
const tagline = note({ left: '50%', top: '1225px', fontSize: '42px', transform: 'translateX(-50%) rotate(-1deg)' }, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34]) {
  camera.position.set(px, py, pz);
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
  // The hook: a tinkle for the fairy on the first frame, a hard cut sound for each new shot, paper at "paper".
  [1568, 2093, 2637].forEach((pitch, k) => say(0.0 + k * 0.07, 'chime', 0.14, { pitch }));
  say(T.doyleEye, 'pop', 0.16, { pitch: 0.8 });
  say(T.paperSide, 'rustle', 0.2, { dur: 0.35 });
  // Wet feet: squelches.
  for (let k = 0; k < 4; k++) say(T.feet + 0.15 + k * 0.28, 'slap', 0.1);
  // The camera's shutter, and a sparkle for "proof".
  say(T.proof - 0.2, 'click', 0.22, { pitch: 0.7 });
  say(T.proof + 0.1, 'chime', 0.12, { pitch: 2349 });
  // The photograph: a flash-bulb pop as the shot cuts in.
  say(CUT[4] + 0.02, 'pop', 0.2, { pitch: 0.6 });
  // "Cardboard": a flat thud in the held beat after it.
  say(E(5) + 0.08, 'thud', 0.22, { pitch: 1.4 });
  // The envelope; Doyle's delight after "believed them".
  say(CUT[6] + 0.2, 'rustle', 0.14, { dur: 0.4 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(E(7) + 0.05 + k * 0.06, 'chime', 0.14, { pitch }));
  // Magazines going, then the stamp of SOLD OUT; the expert's GENUINE stamp.
  for (let k = 0; k < 8; k++) say(CUT[8] + 0.3 + k * 0.18, 'rustle', 0.07, { dur: 0.12 });
  say(T.soldOut + 0.05, 'thud', 0.26, { pitch: 0.9 });
  say(T.soldOut + 0.05, 'slap', 0.16);
  say(T.genuine + 0.05, 'thud', 0.26, { pitch: 0.9 });
  say(T.genuine + 0.05, 'slap', 0.16);
  // The hairdo: a snip.
  say(C(10, 2) + 0.1, 'snip', 0.12);
  // The reveal: a whoosh as the camera goes round, a ping on the hatpin.
  say(T.cardboard, 'whoosh', 0.12, { dur: 0.8 });
  say(T.hatpins + 0.15, 'glass', 0.16);
  // The last photo: a soft, unresolved chord in the beat before the end.
  [880, 1108.7, 1318.5].forEach((pitch, k) => say(E(13) + 0.05 + k * 0.05, 'chime', 0.1, { pitch }));
  say(T.credit, 'whoosh', 0.14, { dur: 0.45 });
  say(T.credit + 0.25, 'boing', 0.22, { pitch: 1.5 });
  sounds.push(...follow.sounds(FOLLOW_AT));
}

/* ------------------------------------------------------------------ render --- */

const place = (p, x, z, facing = 0) => { p.position.set(x, 0, z); p.rotation.set(0, facing, 0); p.visible = true; p.body.position.set(0, 0, 0); p.body.rotation.set(0, 0, 0); p.arms(0.15, 0.15); p.face('smile'); };
const walking = (p, t, k = 0) => { p.body.position.y = Math.abs(Math.sin(t * 8 + k)) * 0.03; p.arms(Math.sin(t * 8 + k) * 0.4, -Math.sin(t * 8 + k) * 0.4); };
/** The four fairies on the bush, bobbing a little on their pins as the air moves them. */
function fairiesOnBush(t, sideways = 0) {
  fairies.forEach((f, k) => {
    f.visible = true;
    f.position.set(BUSH.x - 0.18 + k * 0.12, 0.44 + (k % 2) * 0.07, BUSH.z + 0.2 + (k % 2) * 0.03);
    f.rotation.set(0, sideways, Math.sin(t * 3 + k) * 0.06);
    // The card's edge only when it is turned: from the front it would draw a hairline across the fairy.
    f.edge.visible = sideways !== 0;
  });
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  [...cast, ...fairies, boxCam, plate, handPhoto, magnifier, earth, wet, bigEye].forEach((o) => { o.visible = false; });
  book.visible = shot === 11 && t >= T.book && t < T.hatpins;
  cups.forEach((c) => { c.visible = !book.visible; });
  mags.forEach((m) => { m.visible = shot === 8; });
  coverMag.visible = magTable.visible = shot === 8;
  garden.fall.scale.y = 1 + Math.sin(t * 20) * 0.02;
  // "…a brilliant man like Conan Doyle": a cut back to him, photo held high, while the cousins tell it.
  const doyleCut = shot === 12 && t >= C(12, 2) - 0.1 && t < C(12, 4) - 0.1;
  lamp.visible = (shot >= 6 && shot <= 9) || doyleCut;

  let view;
  if (shot === 0) {
    if (t < T.doyleEye) {
      // A fairy dancing on the bush, close.
      fairiesOnBush(t);
      view = [BUSH.x, 0.66, BUSH.z + 1.15, BUSH.x, 0.6, BUSH.z + 0.2, 32];
      frameLight(BUSH.x, BUSH.z, 2);
    } else if (t < T.paperSide) {
      // Conan Doyle, his eye huge behind the magnifier, leaning in to look.
      place(doyle, 40.1, 0.4, 0);
      doyle.face('o');
      doyle.arms(0.15, 1.6, 1.2);
      magnifier.visible = true;
      magnifier.position.set(40.17, 1.09, 0.66);
      magnifier.rotation.set(0, 0, 0);
      bigEye.visible = true;
      iris.position.set(Math.sin(t * 2.2) * 0.022, Math.cos(t * 1.3) * 0.01, 0.002);
      view = [40.12, 1.1, 2.0, 40.12, 1.04, 0.45, 30];
      frameLight(40, 0, 3);
    } else {
      // The same fairy side on: a sheet of card on a hatpin.
      fairiesOnBush(t, 2.3);
      view = [BUSH.x + 0.75, 0.66, BUSH.z + 0.7, BUSH.x, 0.58, BUSH.z + 0.2, 30];
      frameLight(BUSH.x, BUSH.z, 2);
    }
  } else if (shot === 1) {
    if (t < C(1, 3) - 0.1) {
      // Arriving in Cottingley: down from the treetops to the cottage garden.
      view = mix([0.2, 6.5, 6.0, 0.2, 1.5, -3.0, 36], [0.2, 2.2, 5.2, 0.2, 0.9, -1.5, 36], smooth(prog(t, CUT[1], C(1, 3) - 0.1)));
    } else if (t < T.feet) {
      // The cousins coming up the garden from the beck.
      const up = prog(t, C(1, 3) - 0.1, T.feet + 1.5);
      place(elsie, -0.3, lerp(1.4, 0.2, up), Math.PI); place(frances, 0.15, lerp(1.6, 0.4, up), Math.PI);
      walking(elsie, t); walking(frances, t, 1);
      view = [0.0, 1.45, -2.3, -0.05, 0.65, 1.0, 36];
    } else {
      // Their feet: shoes dark with water, dripping.
      // In front of the bush, so nothing stands between us and their feet.
      const on = prog(t, T.feet, CUT[2]);
      place(elsie, -0.15, lerp(2.05, 2.3, on), 0); place(frances, 0.15, lerp(2.15, 2.4, on), 0);
      walking(elsie, t * 0.6); walking(frances, t * 0.6, 1);
      wet.visible = true;
      [elsie, frances].forEach((p, i) => {
        const sz = p === elsie ? 1.0 : 0.78;
        [-1, 1].forEach((sx, j) => {
          const x = p.position.x + sx * 0.075 * sz, z = p.position.z + 0.12 * sz, k = i * 2 + j;
          puddles[k].position.set(x, 0.004, z + 0.02);
          for (const d of [drops[k], drops[k + 4]]) {
            const f = ((t + k * 0.29 + (d === drops[k] ? 0 : 0.37)) % 0.55) / 0.55;
            d.position.set(x + sx * 0.01, p.body.position.y + 0.03 * sz - f * f * 0.03 * sz, z + 0.01);
            d.visible = f < 0.95;
          }
        });
      });
      view = [0.0, 0.4, 4.0, 0.0, 0.22, 2.3, 30];
    }
    frameLight(0, 0, 4);
  } else if (shot === 2) {
    if (t < T.point) {
      place(elsie, -0.22, 1.9, 0); place(frances, 0.18, 2.0, 0);
      elsie.arms(0.2, 1.1 + Math.sin(t * 6) * 0.2, 0.6);
      frances.face('grin');
      view = [0.0, 0.95, 4.4, -0.02, 0.7, 1.95, 34];
    } else {
      // Where Frances is pointing: the bush by the stream.
      place(frances, 0.6, 2.2, Math.PI - 0.3);
      frances.arms(0.2, 1.8, 1.2);
      view = [1.3, 1.35, 4.3, BUSH.x, 0.4, BUSH.z, 36];
    }
    frameLight(0.3, 1.5, 3);
  } else if (shot === 3) {
    if (t < C(3, 2) - 0.1) {
      // Dad hands over the camera.
      place(dad, 0.35, -1.7, -0.8); place(elsie, -0.25, -1.45, 0.7); place(frances, -0.5, -1.15, 0.6);
      dad.arms(0.15, 1.3, 0.9);
      boxCam.visible = true;
      boxCam.position.set(lerp(0.15, -0.05, smooth(prog(t, CUT[3] + 0.4, C(3, 2) - 0.4))), 0.8, -1.5);
      view = [0.0, 1.15, 0.9, 0.0, 0.8, -1.5, 36];
    } else {
      // Back up the garden, holding the plate up: proof.
      const run = smooth(prog(t, C(3, 2) - 0.1, C(3, 2) + 0.7));
      place(elsie, -0.15, lerp(0.6, -0.5, run), Math.PI); place(frances, 0.2, lerp(0.8, -0.35, run), Math.PI);
      if (run < 1) { walking(elsie, t * 1.6); walking(frances, t * 1.6, 1); }
      elsie.arms(0.3, 0.3, 2.6); elsie.face('grin'); frances.face('grin');
      plate.visible = true;
      elsie.updateMatrixWorld(true);
      const hand = elsie.right.children[1].getWorldPosition(new THREE.Vector3());
      // Up over her head, between her two hands.
      plate.position.set(elsie.position.x, hand.y + 0.15, elsie.position.z - 0.05);
      plate.rotation.set(0, Math.PI, 0);
      view = [0.1, 1.2, -2.6, 0.05, 0.92, 0.0, 36];
    }
    frameLight(0, 0.5, 3);
  } else if (shot === 4) {
    // The photograph: Frances behind the bush, four fairies dancing in front. A still photo, so a still camera.
    place(frances, BUSH.x, BUSH.z - 0.35, 0.1);
    frances.face('smile');
    frances.body.rotation.x = -0.05;
    fairiesOnBush(t);
    view = [BUSH.x, 0.75, BUSH.z + 1.45, BUSH.x, 0.62, BUSH.z - 0.1, 34];
    frameLight(BUSH.x, BUSH.z, 2);
  } else if (shot === 5) {
    // Dad: one look, then "Cardboard." Arms folded, mouth a flat line.
    place(dad, 0, 0.3, 0);
    dad.face(t > C(5, 2) - 0.1 ? 'flat' : 'o');
    dad.arms(0.2, 0.2, t > C(5, 2) - 0.1 ? 1.4 : 0.3);
    handPhoto.visible = t < C(5, 2) - 0.1;
    handPhoto.position.set(0.3, 0.74, 0.58);
    handPhoto.rotation.set(-0.3, -0.3, 0);
    view = [0.05, 1.05, 2.7, 0.0, 0.95, 0.3, 30];
    frameLight(0, 0.3, 2);
  } else if (shot === 6 || shot === 7 || doyleCut) {
    // 1920, Doyle's study: the photos out of their envelope; the camera goes in to him as he is named.
    place(doyle, 40.2, -0.85, 0);
    handPhoto.visible = true;
    // In his hand: low and to his right while he reads it, held up high when he believes it.
    const high = shot === 7 || doyleCut;
    doyle.arms(0.2, high ? 2.6 : 0.9, high ? 0.2 : 0.9);
    doyle.updateMatrixWorld(true);
    const hand = doyle.right.children[1].getWorldPosition(new THREE.Vector3());
    handPhoto.position.set(hand.x + 0.05, hand.y + (high ? 0.14 : 0.02), hand.z + 0.06);
    handPhoto.rotation.set(high ? 0 : -0.7, high ? -0.15 : -0.35, 0);
    if (shot === 6) {
      doyle.face(t > T.doyleName ? 'o' : 'smile');
      const inTo = smooth(prog(t, T.doyleName, T.doyleName + 1.0));
      view = t < T.detective - 0.05
        ? mix([40.3, 1.45, 2.9, 40.25, 1.05, -0.6, 36], [40.27, 1.3, 1.6, 40.25, 1.12, -0.7, 32], inTo)
        // "The greatest detective": the deerstalker on its stand behind him.
        : [39.6, 1.55, 0.5, 38.9, 1.55, -1.0, 32];
    } else {
      // He believes them: up out of his chair, grinning, the photo held high.
      doyle.body.position.y = doyleCut ? 0 : Math.abs(Math.sin((t - CUT[7]) * 9)) * 0.05 * (t < E(7) + 0.6 ? 1 : 0);
      doyle.face('grin');
      view = [40.28, 1.4, 1.7, 40.25, 1.25, -0.7, 34];
    }
    frameLight(40, 0, 3);
  } else if (shot === 8) {
    // The magazine on sale, the stack going down fast, then SOLD OUT.
    const sold = prog(t, CUT[8] + 0.3, T.soldOut);
    mags.forEach((m, k) => { m.visible = k < Math.round(mags.length * (1 - sold)); });
    view = [40.3, 1.6, 1.6, 40.2, 0.95, 0.1, 34];
    frameLight(40, 0, 3);
  } else if (shot === 9) {
    // The expert peers through his loupe at the print; GENUINE comes down.
    place(expert, 40.2, -0.85, 0);
    expert.arms(0.2, 1.5, 1.1);
    expert.face(t > T.genuine ? 'grin' : 'o');
    handPhoto.visible = true;
    handPhoto.position.set(40.2, 0.86, -0.25);
    handPhoto.rotation.set(-1.2, 0, 0);
    magnifier.visible = true;
    magnifier.position.set(40.28, 1.0, -0.42);
    magnifier.rotation.set(-0.6, 0, 0);
    view = [40.25, 1.55, 1.5, 40.2, 0.95, -0.5, 34];
    frameLight(40, 0, 3);
  } else if (shot === 10) {
    // A fairy's face, close: the very fashionable bob.
    fairiesOnBush(t);
    const f = fairies[1];
    view = [f.position.x, f.position.y + 0.25, f.position.z + 0.42, f.position.x, f.position.y + 0.24, f.position.z, 26];
    frameLight(BUSH.x, BUSH.z, 2);
  } else if (shot === 11) {
    if (t < T.cardboard) {
      // 1983: the cousins, grey now, at a kitchen table.
      place(oldElsie, -0.25, 39.45, 0.25); place(oldFrances, 0.25, 39.45, -0.25);
      oldElsie.face('smile'); oldFrances.face('smile');
      view = [0, 1.2, 42.6, 0, 0.8, 39.6, 34];
      frameLight(0, 40, 3);
    } else if (t < T.book) {
      // The reveal: round the fairy from the front to side on, and there is the card, and the pin.
      fairiesOnBush(t);
      const f = fairies[2], a = smooth(prog(t, T.cardboard, T.book - 0.1)) * 2.75;
      f.edge.visible = a > 0.6;
      view = [f.position.x + Math.sin(a) * 0.7, f.position.y + 0.2, f.position.z + Math.cos(a) * 0.7, f.position.x, f.position.y + 0.12, f.position.z, 30];
      frameLight(BUSH.x, BUSH.z, 2);
    } else if (t < T.hatpins) {
      // The children's book they copied them from.
      view = [0, 1.85, 41.25, 0, 0.78, 40.25, 32];
      frameLight(0, 40, 3);
    } else {
      // The hatpin, close.
      fairiesOnBush(t, 2.3);
      const f = fairies[2];
      view = [f.position.x + 0.36, f.position.y + 0.05, f.position.z + 0.3, f.position.x, f.position.y + 0.02, f.position.z, 30];
      frameLight(BUSH.x, BUSH.z, 2);
    }
  } else if (shot === 12) {
    // "We could only keep quiet": the two of them laughing over their tea.
    place(oldElsie, -0.25, 39.45, 0.25); place(oldFrances, 0.25, 39.45, -0.25);
    const laugh = t > C(12, 5) - 0.2;
    oldElsie.face(laugh ? 'grin' : 'smile'); oldFrances.face(laugh ? 'grin' : 'smile');
    if (laugh) { oldElsie.body.rotation.x = Math.sin(t * 10) * 0.04; oldFrances.body.rotation.x = Math.sin(t * 10 + 1) * 0.04; }
    view = [0, 1.15, 42.45, 0, 0.82, 39.6, 32];
    frameLight(0, 40, 3);
  } else if (shot === 13) {
    // The last photograph on a museum wall; the camera goes slowly in on it, the question left open.
    view = mix([-40, 1.7, 3.4, -40, 1.85, -0.5, 34], [-40, 1.85, 2.3, -40, 1.88, -0.5, 34], smooth(prog(t, CUT[13], E(13) + 0.4)));
    frameLight(-40, 0, 3);
  } else {
    // The post-credit beat: the Earth pops up in the garden in paper wings.
    const pop = eBack(prog(t, T.credit, T.credit + 0.35));
    earth.visible = true;
    earth.position.set(0, 0.95 * pop + 0.35, 1.5);
    earth.scale.setScalar(Math.max(0.01, pop * 0.42));
    earth.pose(t, { look: Math.sin((t - T.credit) * 2.6) * 0.6, bounce: 0.5 });
    wings.forEach((w, k) => { w.rotation.y = (k ? -1 : 1) * (0.3 + Math.sin(t * 14) * 0.4); });
    view = [0, 1.35, 3.4, 0, 1.3, 1.5, 34];
    frameLight(0, 1.5, 3);
  }
  aim(view);
  // Only the place the camera is in: the others are far off but in line, and would show as specks on the skyline.
  const near = (x, z) => Math.hypot(view[0] - x, view[2] - z) < 12;
  garden.world.visible = near(0, 0); study.visible = near(40, 0); museum.visible = near(-40, 0); kitchen.visible = near(0, 40);
  // Indoors is lit more softly than the garden in the sun: the study by its lamp and window, the gallery by its spotlight.
  const [key, sky, env] = study.visible ? [1.4, 0.5, 0.45] : kitchen.visible ? [1.6, 0.55, 0.5] : museum.visible ? [0.5, 0.3, 0.3] : [2.9, 0.8, 0.75];
  light.intensity = key; hemi.intensity = sky; scene.environmentIntensity = env;

  /* The overlays. */
  hook.update(t);
  const photoLook = shot === 4 ? 1 : 0;
  sepia.style.opacity = String(photoLook * 0.75);
  border.style.opacity = String(photoLook);
  const showChip = (html, from) => { chip.innerHTML = html; chip.style.opacity = String(clamp(prog(t, from - 0.1, from + 0.1))); };
  chip.style.opacity = '0';
  if (shot === 1) showChip('Cottingley, Yorkshire · 1917', CUT[1] + 0.3);
  if (shot === 4) showChip('The photograph, 1917 📷', CUT[4] + 0.2);
  if (shot === 6) showChip(t < T.detective - 0.05 ? '1920 ✉️' : 'Sherlock Holmes’s hat 🔍', t < T.detective - 0.05 ? CUT[6] + 0.2 : T.detective);
  if (shot === 10) showChip('Very fashionable 💇', C(10, 2));
  if (shot === 11) showChip(t < T.cardboard ? '1983' : t < T.book ? 'Cardboard ✂️' : t < T.hatpins ? 'From a children’s book 📖' : 'Hatpin 📌', t < T.cardboard ? CUT[11] + 0.2 : t < T.book ? T.cardboard : t < T.hatpins ? T.book : T.hatpins);
  if (shot === 13) showChip('The last photo… real? 🤔', T.lastPhoto);
  const st = prog(t, T.genuine - 0.1, T.genuine + 0.05);
  stamp.style.opacity = String(shot === 9 && st > 0 ? 1 : 0);
  stamp.style.transform = `rotate(-10deg) scale(${lerp(2.2, 1, st * st)})`;
  const so = prog(t, T.soldOut - 0.1, T.soldOut + 0.05);
  soldOut.style.opacity = String(shot === 8 && so > 0 ? 1 : 0);
  soldOut.style.transform = `rotate(8deg) scale(${lerp(2.2, 1, so * so)})`;
  quote.style.opacity = String(shot === 12 ? clamp(prog(t, T.quote - 0.1, T.quote + 0.15)) : 0);
  credit.style.opacity = String(shot === 14 ? clamp(prog(t, T.credit + 0.2, T.credit + 0.4)) : 0);
  tagline.style.opacity = String(shot === 14 ? clamp(prog(t, T.credit + 0.5, T.credit + 0.7)) : 0);
  follow.update(t, shot === 14 ? FOLLOW_AT : Infinity);
  showCaption(t);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // A plucked, music-box gentleness for a story about fairies; its first scene a moment long so the hook isn't muffled.
  music: { mood: 'calm', seed: 1917, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[6], kind: 'statement' }, { start: CUT[6], end: CUT[11], kind: 'device' }, { start: CUT[11], end: CUT[14], kind: 'statement' }, { start: CUT[14], end: DURATION, kind: 'end' }] },
  // The cover: the whole hook in, over the fairy on its pin.
  info: { cover: +Math.min(E(0) + 0.1, CUT[1] - 0.35).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Gill Sans"') },
});
