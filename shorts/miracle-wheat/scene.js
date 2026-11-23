/*
 * "The seeds in the attic": a farmer near Parma throws his great-grandfather's dead-looking seeds onto the manure
 * pile, and up comes a wheat with seven ears on a stalk, straight out of Pharaoh's dream. Told as a story (Roshan,
 * 11 Nov 2026): long camera moves, few cuts, wide and colourful, shadows where they help.
 *
 * Three places, two cuts: the FARM (attic -> out of the window -> yard and pile -> field edge -> pergola), the
 * CHURCH (pew, Bible), the FARM again "today" (the field -> in through the kitchen window -> oven, shelf, table).
 *
 * Lines: 0 attic: clearing junk, the sack, the seeds spill     1 macro on the seeds; the old photo; his doubtful face
 *   2 out of the window over the farm; he carries the sack out; tosses it on the pile     3 time-lapse: shoots, stalks,
 *   taller than him     4 the ears; one ear on ordinary wheat; seven on this     5 the pergola, books, a shrug
 *   6 church: the Bible, the page turns, the seven ears on the page, his face     7 the field today, the heads
 *   8 drought: the modern strip wilts, the ground cracks; no fertiliser     9 into the kitchen: the bread; the dome
 *   10 the table, the question, the follow button
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky, tex } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildFarmer } from './farmer.js';
import {
  ATTIC_WIN, CHURCH, DOOR, FIELD, HOUSE, KITCHEN_WIN, OVEN, PERGOLA, PILE, PILE_TOP, SACK_AT, SHELF, TABLE,
  buildAttic, buildBook, buildChurch, buildFertiliser, buildField, buildHouse, buildKitchen, buildLand, buildLoaf, buildMiracleField,
  buildMiracleStalk, buildPergola, buildPile, buildSack, buildSeeds, buildTractor, crackedEarth, drawSevenEars, pageTexture, wheatStalkGeometry,
} from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.2, pauses: { 0: 0.15, 4: 0.25, 5: 0.15, 6: 0.25, 9: 0.15 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.4) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);
const endOf = (i, k = 0) => { const n = BEATS.findIndex((b) => b.i === i && b.k === k); return BEATS[n].b; };
/** Which set a line is in: the church for line 6, the farm otherwise. */
const setOf = (i) => (i === 6 ? 'church' : 'farm');
const CUT_IN = at(6), CUT_OUT = at(7);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40, tint: '#f3e6d6', backdrop: ['#6d9fd8', '#e8d6b6'], envIntensity: 1.0,
  hemi: ['#fff1dc', '#6a5a40', 0.45], key: { color: '#fff4e2', intensity: 3.0, position: [30, 40, 40] }, shadow: 20,
  lens: { focus: 8, aperture: 0.00003, maxblur: 0.004 }, bloom: [0, 0, 100], ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.014, vignette: 0.2, aberration: 0, warmth: 0.02, saturation: 1.12, contrast: 1.1 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.88;
const hemi = scene.children.find((o) => o.isHemisphereLight);
scene.add(light.target);
// A clear sunny day: deep blue sky, a few small white clouds, the sun high in front of the house.
const sky = makeSky(renderer, { elevation: 38, azimuth: 37, turbidity: 1.6, rayleigh: 3.4, mie: 0.0025, cover: 0.14, cloudTint: '#ffffff', seed: 12 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.85;
scene.fog = new THREE.Fog('#a8c4e8', 320, 2600);
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0002; light.shadow.normalBias = 0.02;

/* ---------------------------------------------------------------- the world --- */

scene.add(buildLand());
const house = buildHouse(); scene.add(house);
scene.add(buildAttic());
const kitchen = buildKitchen(); scene.add(kitchen);
scene.add(buildPile());
const pergola = buildPergola(); pergola.rotation.y = Math.PI; scene.add(pergola);
const tractor = buildTractor(); tractor.position.set(-6.5, 0, 9.5); tractor.rotation.y = 0.6; scene.add(tractor);
const field = buildField(FIELD); scene.add(field);
const todayField = buildMiracleField(FIELD); todayField.visible = false; scene.add(todayField);
// A few full-detail ripe stalks where the close-up looks, in front of the instanced field.
const todayHeroes = [[-0.35, 18.3], [-0.2, 18.8], [-0.45, 19.25], [-0.15, 19.7], [0.1, 18.55], [0.15, 19.4]].map(([dx, z], k) => { const s = buildMiracleStalk(1.5 + (k % 3) * 0.08, { seedN: 30 + k }); s.position.set(FIELD.x0 + dx, 0, z); s.rotation.y = k * 1.3; s.ripe(1); scene.add(s); return s; });
const church = buildChurch(); scene.add(church);

// Fill lights that only matter indoors: warm in the attic (no shadows, the sunbeam does that), the oven and window in the kitchen.
const atticFill = new THREE.PointLight('#ffd6a0', 6, 9, 1.4); atticFill.position.set(-0.5, 8.1, -5.5); scene.add(atticFill);
const kitchenFill = new THREE.PointLight('#ffe2c0', 4, 8, 1.5); kitchenFill.position.set(-2.4, 2.8, -4.2); scene.add(kitchenFill);

// The sunbeam through the attic window, and dust drifting in it.
const beamLen = 3.2;
const beam = new THREE.Mesh(new THREE.BoxGeometry(ATTIC_WIN.w * 0.95, ATTIC_WIN.h * 0.95, beamLen).translate(0, 0, -beamLen / 2), new THREE.MeshBasicMaterial({ color: '#ffe6b0', transparent: true, opacity: 0.07, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
beam.position.set(ATTIC_WIN.x, ATTIC_WIN.y, HOUSE.z1 - 0.2); beam.lookAt(beam.position.clone().sub(SUN)); beam.rotateY(Math.PI);
scene.add(beam);
const DUST = 260, dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DUST * 3), 3));
const dustTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: dustTex, color: '#fff2d0', size: 0.022, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
dust.frustumCulled = false; scene.add(dust);
const dustSeed = Array.from({ length: DUST }, (_, k) => [((k * 0.618) % 1), ((k * 0.414) % 1), ((k * 0.732) % 1), k * 1.3]);
function showDust(t, on) {
  dust.visible = on; if (!on) return;
  const pos = dustGeo.attributes.position;
  const back = SUN.clone().negate();
  dustSeed.forEach(([a, b, c, ph], k) => {
    const along = (c + t * 0.02) % 1;
    const p = V(ATTIC_WIN.x + (a - 0.5) * ATTIC_WIN.w * 1.1, ATTIC_WIN.y + (b - 0.5) * ATTIC_WIN.h * 1.1, HOUSE.z1 - 0.3).addScaledVector(back, along * 2.6);
    p.x += Math.sin(t * 0.7 + ph) * 0.05; p.y += Math.sin(t * 0.5 + ph * 2) * 0.05;
    // A speck right at the lens would fill the frame with light for a frame: none within 0.9 m of the camera.
    if (p.distanceTo(camera.position) < 0.9) p.set(0, -50, 0);
    pos.setXYZ(k, p.x, p.y, p.z);
  });
  pos.needsUpdate = true;
}

// The farmer, and what he handles.
const farmer = buildFarmer(); scene.add(farmer);
const sack = buildSack(); scene.add(sack);
const atticSeeds = buildSeeds(170, 0.011); scene.add(atticSeeds);
const tossSeeds = buildSeeds(120, 0.02); scene.add(tossSeeds);
// The old photo of the great-grandfather, propped on the trunk by the sack: sepia, a man and the house.
const photo = new THREE.Group(); scene.add(photo);
{
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.025), new THREE.MeshPhysicalMaterial({ color: '#4a2c18', roughness: 0.4, clearcoat: 0.6 }));
  frame.castShadow = true; photo.add(frame);
  const pic = tex(256, 320, (c, w, h) => {
    c.fillStyle = '#d8c09a'; c.fillRect(0, 0, w, h);
    const sky = c.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, '#e8d8b8'); sky.addColorStop(1, '#c8aa80'); c.fillStyle = sky; c.fillRect(10, 10, w - 20, h * 0.6);
    c.fillStyle = '#8a6a48'; c.fillRect(30, h * 0.3, w - 60, h * 0.35); c.beginPath(); c.moveTo(20, h * 0.31); c.lineTo(w / 2, h * 0.16); c.lineTo(w - 20, h * 0.31); c.fill();
    c.fillStyle = '#5a4030'; c.fillRect(w * 0.42, h * 0.48, 22, 40);
    c.fillStyle = '#9a7a58'; c.fillRect(10, h * 0.62, w - 20, h * 0.36);
    // The man: dark suit, hat, moustache, standing in front.
    c.fillStyle = '#3a2a1e'; c.fillRect(w * 0.6, h * 0.45, 36, 110); c.beginPath(); c.arc(w * 0.6 + 18, h * 0.42, 16, 0, Math.PI * 2); c.fillStyle = '#c8a888'; c.fill();
    c.fillStyle = '#2a1e16'; c.fillRect(w * 0.6 - 4, h * 0.36, 44, 8); c.fillRect(w * 0.6 + 6, h * 0.315, 24, 16); c.fillRect(w * 0.6 + 9, h * 0.43, 18, 4);
    c.strokeStyle = 'rgba(80,50,30,.5)'; c.lineWidth = 6; c.strokeRect(6, 6, w - 12, h - 12);
    const vg = c.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.7); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(60,35,15,0.45)'); c.fillStyle = vg; c.fillRect(0, 0, w, h);
  });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.28), new THREE.MeshStandardMaterial({ map: pic, roughness: 0.6 }));
  face.position.z = 0.013; photo.add(face);
  photo.position.set(-2.38, HOUSE.attic + 0.66, -4.02); photo.rotation.set(-0.15, 0.3 + 0.55, 0);
}

// The miracle wheat on the pile: nine stalks round the top, the hero nearest the camera.
const pileY = (x, z) => { const r = Math.hypot(x - PILE.x, z - PILE.z); return PILE_TOP * Math.sqrt(Math.max(0, 1 - (r / 2.05) ** 2)) - 0.04; };
const STALK_SPOTS = [[0.1, 0.95], [-0.35, 0.3], [0.45, -0.05], [-0.1, -0.2], [0.05, 0.2], [-0.5, -0.35], [0.35, -0.5], [-0.65, 0.55], [0.7, 0.35]];
const stalks = STALK_SPOTS.map(([dx, dz], k) => { const s = buildMiracleStalk(1.75 + (k % 3) * 0.1, { seedN: k + 1, s: k ? 1 : 1.15 }); s.position.set(PILE.x + dx, pileY(PILE.x + dx, PILE.z + dz), PILE.z + dz); s.rotation.y = k * 1.7; scene.add(s); return s; });
const hero = stalks[0];
// The hero's head, worked out from its growth (not read back from the mesh, which may not be updated yet).
const HEAD = () => hero.position.clone().add(V(0, 1.9, 0));
const BEATS_T = { t: 0 };

// One ordinary wheat plant standing out at the field's edge, for "one ear on each stalk".
const NORMAL_AT = V(FIELD.x0 - 1.5, 0, 8.4);
const normal = new THREE.Mesh(wheatStalkGeometry(0.88, false), new THREE.MeshStandardMaterial({ color: '#e8c050', roughness: 0.7, side: THREE.DoubleSide }));
normal.position.copy(NORMAL_AT); normal.rotation.y = -0.4; normal.castShadow = true; scene.add(normal);
// A gold ring that circles the one ear.
const ringTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineWidth = 26; g.strokeStyle = 'rgba(30,20,10,.55)'; g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke(); g.lineWidth = 16; g.strokeStyle = '#ffd23a'; g.beginPath(); g.arc(128, 128, 100, 0, Math.PI * 2); g.stroke(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
ring.renderOrder = 10; scene.add(ring);
const EAR_AT = () => { normal.updateMatrixWorld(); return normal.localToWorld(V(0.06, 0.88 * 0.93 + 0.05, 0)); };

// The pergola's books: a stack, a couple open and tossed aside, and the book in his hands; a stalk in a jar.
const books = new THREE.Group(); scene.add(books);
{
  const cols = ['#2a5a9a', '#b8322a', '#2f7a46', '#d8a030', '#6a3a8a', '#2a7a8a', '#8a4a2a', '#c85a7a'];
  for (let k = 0; k < 8; k++) { const b = buildBook({ colour: cols[k], w: 0.17 + (k % 3) * 0.02, h: 0.24 + (k % 2) * 0.03, d: 0.035 + (k % 3) * 0.01 }); b.position.set(PERGOLA.x + 0.55 + (k > 4 ? 0.28 : 0), 0.815 + (k % 5) * 0.045, PERGOLA.z + 0.15 + (k > 4 ? -0.1 : 0)); b.rotation.y = (k * 0.7) % 0.6 - 0.3; books.add(b); }
  for (let k = 0; k < 3; k++) { const b = buildBook({ colour: cols[(k + 5) % 8], open: true, pages: [pageTexture({ heading: '' }), pageTexture({ heading: '' })] }); b.position.set(PERGOLA.x - 0.55 + k * 0.32, 0.822 + k * 0.004, PERGOLA.z - 0.05 + (k % 2) * 0.2); b.rotation.y = 0.4 * (k - 1); books.add(b); }
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 20, 1, true), new THREE.MeshPhysicalMaterial({ color: '#dff0ff', roughness: 0.05, transparent: true, opacity: 0.3, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }));
  jar.position.set(PERGOLA.x - 0.1, 0.905, PERGOLA.z + 0.25); books.add(jar);
  const s = buildMiracleStalk(0.42, { seedN: 21, s: 0.45 }); s.position.set(PERGOLA.x - 0.1, 0.83, PERGOLA.z + 0.25); s.ripe(0.5); s.scale.setScalar(1); books.add(s);
}
const handBook = buildBook({ colour: '#b8322a', open: true, w: 0.13, h: 0.19, pages: [pageTexture({ heading: 'GRANO' }), pageTexture({ heading: '' })] }); scene.add(handBook);

// The Bible: open, with Genesis 41 on its pages, and a page that turns over.
const biblePages = [pageTexture({ heading: 'GENESIS', body: 22 }), pageTexture({ heading: 'GENESIS 41', picture: drawSevenEars, quote: '…seven heads of grain came up on one stalk, healthy and good.', body: 3 })];
const bible = buildBook({ colour: '#2a1a12', open: true, w: 0.2, h: 0.28, pages: biblePages }); scene.add(bible);
const leafPivot = new THREE.Group(); bible.add(leafPivot);
const turning = new THREE.Mesh(new THREE.PlaneGeometry(0.19, 0.27).translate(0.095, 0, 0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pageTexture({ heading: '', body: 22 }), roughness: 0.9, side: THREE.DoubleSide }));
leafPivot.add(turning); leafPivot.position.y = 0.016;
const pageGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.27).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd880', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
pageGlow.position.set(0.1, 0.02, 0); bible.add(pageGlow);

// The farm today: drought at the field's edge: cracked ground, a strip of modern wheat that wilts, a fertiliser sack.
const crack = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 26).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: crackedEarth(), roughness: 1, transparent: true, opacity: 0 }));
crack.position.set(FIELD.x0 - 1.6, 0.012, 8); crack.receiveShadow = true; scene.add(crack);
const modern = (() => {
  const items = [];
  for (let x = FIELD.x0 - 2.4; x < FIELD.x0 - 1.0; x += 0.16) for (let z = -2; z < 20; z += 0.16) items.push({ x: x + Math.sin(z * 37) * 0.04, z: z + Math.cos(x * 53) * 0.04, r: (x * 13 + z * 7) % 6.28 });
  const mesh = new THREE.InstancedMesh(wheatStalkGeometry(0.72), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }), items.length);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh);
  items.forEach((_, j) => mesh.setColorAt(j, new THREE.Color('#d8b04a')));
  return Object.assign(mesh, { items });
})();
const fert = buildFertiliser(); fert.position.set(FIELD.x0 - 1.7, 0, 13.2); fert.rotation.y = -0.6; fert.visible = false; scene.add(fert);
const fertLabel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.11), new THREE.MeshStandardMaterial({ map: tex(512, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#1a3a22'; c.font = '900 64px Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FERTILISER', w / 2, h / 2); }), transparent: true, roughness: 0.6, depthWrite: false }));
fertLabel.position.set(0, 0.3, 0.17); fertLabel.scale.setScalar(0.85); fert.add(fertLabel);

// Bread coming out of the oven on a wooden peel.
const peel = new THREE.Group(); scene.add(peel);
{
  const w = new THREE.MeshPhysicalMaterial({ color: '#b07a48', roughness: 0.55, clearcoat: 0.2 });
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 28), w); blade.castShadow = true; peel.add(blade);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.1, 10).rotateZ(Math.PI / 2), w); handle.position.x = 0.75; handle.castShadow = true; peel.add(handle);
  const l = buildLoaf(0.95); l.position.y = 0.008; peel.add(l);
}

/* --------------------------------------------------------------- the events --- */

const T = {
  junk: 0.15,                                           // he lifts a crate aside
  sackOut: at(0, 1) + 0.1,                              // drags the sack into the sun
  spill: at(0, 2) + 0.35,                               // unties it; it tips and the seeds spill
  outWin: at(2) + 0.1,                                  // the camera leaves through the window
  walk0: at(2, 1) - 0.3, walk1: at(2, 2) + 0.15,        // he carries the sack from the door to the pile
  toss: at(2, 2) + 0.55,                                // and tosses the seeds
  grow0: at(3) + 0.4, grow1: endOf(3, 2) - 0.2,         // the time-lapse
  ears0: at(4) + 0.1, sides0: at(4, 2) + 0.15,          // the centre ears, then the six side ears, counted
  turn: at(6, 1) + 0.3,                                 // the Bible's page turns
  glowP: at(6, 2) + 0.1,
  wilt0: at(8) + 0.2, wilt1: endOf(8) - 0.2,
  peel0: at(9) + 0.5, peel1: at(9) + 1.6,
};
T.count = (k) => T.sides0 + (k - 2) * 0.13;            // when ear k (2..7) pops
const growP = (t) => clamp(prog(t, T.grow0, T.grow1));
// The farmer's path from the door to the foot of the pile.
const DOOR_OUT = V(DOOR.x, 0, HOUSE.z1 + 0.5), TOSS_SPOT = V(PILE.x - 1.6, 0, PILE.z - 2.1);
const TOSS_FROM = () => farmer.localToWorld(V(0, 1.25, 0.35));

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 40) => [V(px, py, pz), V(lx, ly, lz), fov];
const SEEDS_AT = SACK_AT.clone().add(V(0.35, 0, 0.3));
/** The framing each beat wants at t: [position, look at, fov]. */
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  const y = HOUSE.attic;
  switch (`${i},${k}`) {
    // Attic, wide-angle from the window corner: the junk, him at work, the sunbeam slanting in.
    case '0,0': return P(1.75 - 0.35 * u, y + 1.45, -2.65 - 0.1 * u, -1.0, y + 1.3, -4.6, 56);
    case '0,1': return P(1.25 - 0.25 * u, y + 1.3, -2.55, -0.85, y + 0.85, -4.0, 56);
    case '0,2': return P(1.15 + 0.1 * u, y + 1.15, -2.5, -0.8, y + 0.8, -4.0, 56);
    // The seeds on the boards; the old photo on the trunk; him, doubtful, seeds in his palm.
    case '1,0': return P(SEEDS_AT.x + 0.28 - 0.08 * u, y + 0.95, SEEDS_AT.z + 0.32, SEEDS_AT.x - 0.08 - 0.04 * u, y + 0.0, SEEDS_AT.z - 0.12, 40);
    case '1,1': return P(-1.25 - 0.1 * u, y + 1.2, -3.0, -2.38, y + 0.7, -4.02, 42);
    case '1,2': { const h = farmer.position.clone(); return P(h.x + 1.0, y + 1.6, h.z + 1.6, h.x - 0.05, y + 1.3, h.z, 42); }
    // Out through the window and back over the yard: the whole farm.
    case '2,0': {
      const q = ease(t, T.outWin, b + 0.4);
      // Pulling back out of the window, still facing him, until the whole house and yard are in view.
      const inside = V(-0.1, y + 1.3, -2.85), win = V(0, ATTIC_WIN.y - 0.02, HOUSE.z1 + 0.9), wide = V(3.5, 8.5, 24);
      const p = q < 0.35 ? inside.clone().lerp(win, smooth(q / 0.35)) : win.clone().lerp(wide, smooth((q - 0.35) / 0.65));
      // Eyes on him through the window until the house is small, then onto the yard.
      const lq = smooth(clamp((q - 0.45) / 0.55));
      const look = V(lerp(-1.1, 2.5, lq), lerp(y + 1.0, 2.6, lq), lerp(-4.35, 1.0, lq));
      return [p, look, lerp(50, 46, q)];
    }
    case '2,1': { const f = farmer.position; return P(f.x - 5.8 + 0.6 * u, 2.5, f.z + 5.2, f.x + 0.4, 1.0, f.z + 0.3, 42); }
    case '2,2': return P(0.6 + 0.4 * u, 2.7, 14.6, PILE.x - 0.9, 1.0, PILE.z - 1.0, 42);
    // The time-lapse, beside the pile, rising with the stalks; then back to see them tower over him.
    case '3,0': return P(PILE.x - 0.9, 2.1, PILE.z + 5.4, PILE.x - 0.5, 1.0, PILE.z, 40);
    case '3,1': return P(PILE.x - 1.2, 2.2 + 0.7 * u, PILE.z + 6.0, PILE.x - 0.5, 1.3 + 0.6 * u, PILE.z, 40);
    case '3,2': return P(PILE.x - 7.4 - 0.8 * u, 2.5, PILE.z + 7.6 + 0.6 * u, PILE.x - 0.7, 1.9, PILE.z - 0.2, 42);
    // The ears: at the heads; across to the ordinary wheat (one ear, ringed); back to the hero's seven.
    case '4,0': { const h = HEAD(); return P(h.x - 1.5, h.y + 0.5, h.z + 2.2, h.x + 0.1, h.y - 0.15, h.z - 0.2, 42); }
    case '4,1': return P(NORMAL_AT.x - 0.95 - 0.1 * u, 1.95, NORMAL_AT.z + 1.05, NORMAL_AT.x + 0.05, 0.85, NORMAL_AT.z, 40);
    case '4,2': { const h = HEAD(); return P(h.x - 0.85 - 0.1 * u, h.y + 0.5, h.z + 1.15, h.x, h.y - 0.05, h.z, 40); }
    // The pergola: the whole vine-covered table, him reading; then closer, puzzled.
    case '5,0': return P(PERGOLA.x + 3.8 - 0.5 * u, 2.4, PERGOLA.z + 5.4, PERGOLA.x, 1.0, PERGOLA.z - 0.4, 42);
    case '5,1': return P(PERGOLA.x + 1.3, 1.55, PERGOLA.z + 1.9, PERGOLA.x + 0.05, 1.15, PERGOLA.z - 0.85, 40);
    // Church: wide down the aisle under the painted vault; over his shoulder to the Bible; the page; his face.
    case '6,0': return P(CHURCH.x + 4.4, 2.6, CHURCH.z + 5.5 - 1.8 * u, CHURCH.x - 3.6, 2.8, CHURCH.z - 5.5, 56);
    case '6,1': { const p = PEW_AT; return P(p.x + 0.3, 1.6, p.z - 1.7, p.x, 1.02, p.z - 0.35, 40); }
    case '6,2': {
      const p = PEW_AT, q = ease(t, a + 1.5, a + 2.6);
      return [V(p.x + lerp(0.12, 0.3, q), lerp(1.22, 1.32, q), p.z + lerp(-0.72, -1.6, q)), V(p.x, lerp(0.86, 1.2, q), p.z + lerp(-0.42, 0, q)), lerp(34, 40, q)];
    }
    // The farm today: high over the yard and field; low over the heads.
    case '7,0': return P(-15 + 3 * u, 16, 31 - 2 * u, 12, 0.5, 5, 46);
    case '7,1': return P(FIELD.x0 - 2.0 + 0.3 * u, 1.0, 21.0 - 0.3 * u, FIELD.x0 - 0.1, 1.7, 18.9, 42);
    // Drought: along the edge, the modern strip wilting in front of the tall wheat; the fertiliser sack.
    case '8,0': return P(FIELD.x0 - 7.0 + 0.8 * u, 2.1, 17.5 - 2 * u, FIELD.x0 - 1.5, 0.6, 9, 42);
    case '8,1': return P(FIELD.x0 - 4.6, 1.5, 16.6, fert.position.x + 0.3, 0.5, fert.position.z - 0.4, 42);
    // Into the kitchen through its window; the oven and him; the shelf and the dome.
    case '9,0': {
      const q = ease(t, a, a + 1.4);
      // Straight in through the middle of the window (z from outside to just inside the wall), then across the room.
      const out = V(KITCHEN_WIN.x, KITCHEN_WIN.y + 0.15, 3.5), win = V(KITCHEN_WIN.x, KITCHEN_WIN.y + 0.05, HOUSE.z1 - HOUSE.wall - 0.5), inside = V(-0.7, 1.75, -3.4);
      const p = q < 0.6 ? out.clone().lerp(win, smooth(q / 0.6)) : win.clone().lerp(inside, smooth((q - 0.6) / 0.4));
      return [p, V(lerp(KITCHEN_WIN.x, OVEN.x + 1.0, q), lerp(1.4, 0.95, q), lerp(-3, OVEN.z + 0.3, q)), lerp(44, 52, q)];
    }
    case '9,1': return P(SHELF.x + 1.35 - 0.1 * u, SHELF.y + 0.45, SHELF.z + 0.85 - 0.05 * u, SHELF.x, SHELF.y + 0.18, SHELF.z, 38);
    default: { const e = clamp(prog(t, a, DURATION)); return P(TABLE.x + 2.1 - 0.2 * e, 1.85, TABLE.z + 1.9 - 0.1 * e, TABLE.x - 0.4, 0.95, TABLE.z - 0.8, 50); }
  }
}
// Blend windows: how long each beat's move takes, and how late it sits against the words.
const W_OF = { '0,1': 1.0, '0,2': 0.8, '1,0': 0.7, '1,1': 1.0, '1,2': 0.9, '2,0': 0.6, '2,1': 1.0, '2,2': 0.9, '3,0': 1.0, '3,1': 0.9, '3,2': 1.2, '4,0': 1.0, '4,1': 0.9, '4,2': 0.8, '5,0': 1.2, '5,1': 0.9, '6,1': 1.4, '6,2': 0.6, '7,1': 1.2, '8,0': 1.3, '8,1': 1.0, '9,0': 1.1, '9,1': 1.0, '10,0': 1.2 };
const LATE_OF = { '0,1': 0.4, '0,2': 0.1, '1,0': 0.15, '4,1': 0.05, '5,0': 0.6 };
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => W_OF[keyOf(m)] ?? 0.9;
  const LATE = (m) => LATE_OF[keyOf(m)] ?? 0;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  // No blending across a cut: the set changes on the frame the line starts.
  const seg = (m) => (BEATS[m].i < 6 ? 0 : BEATS[m].i === 6 ? 1 : 2), sameSet = (m1, m2) => seg(m1) === seg(m2);
  const w = next > n && sameSet(n, next) ? smooth(clamp(prog(t, BEATS[next].a + LATE(next) - 0.55 * W(next), BEATS[next].a + LATE(next) + 0.45 * W(next)))) : 0;
  const w0 = n > 0 && sameSet(prev, n) ? smooth(clamp(prog(t, BEATS[n].a + LATE(n) - 0.55 * W(n), BEATS[n].a + LATE(n) + 0.45 * W(n)))) : 1;
  let [p, l, f] = pose(t, n);
  if (w0 < 1) { const [pp, lp, fp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); f = lerp(fp, f, w0); }
  if (w > 0) { const [pn, ln, fn] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); f = lerp(f, fn, w); }
  // Moves that would pass through something swing round it: in the church, out over the next pew past him.
  // ...and the long moves across the farm lift up and over the yard like a crane, instead of skimming walls and the pile.
  const AROUND = { '6,1': V(1.4, 0.7, 0), '5,0': V(0, 3.5, 2), '9,0': V(0, 4.5, 3) };
  if (w > 0 && AROUND[keyOf(next)]) p = p.clone().addScaledVector(AROUND[keyOf(next)], Math.sin(Math.PI * w));
  if (w0 < 1 && AROUND[keyOf(n)]) p = p.clone().addScaledVector(AROUND[keyOf(n)], Math.sin(Math.PI * w0));
  return [p, l, f];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);
/** Which side of a cut t is on: 0 farm before the church, 1 church, 2 farm today. */
const side = (t) => (t < CUT_IN ? 0 : t < CUT_OUT ? 1 : 2);

/** The camera's path averaged over a short window, never across a cut: [position, look at, fov]. */
function smoothCamera(t, where) {
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = clamp(t + d, 0, DURATION - 1e-4); if (side(tt) !== where) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  return [p.multiplyScalar(1 / sum), l.multiplyScalar(1 / sum), f / sum];
}

/* -------------------------------------------------------------- the farmer --- */

const PEW_AT = V(CHURCH.x - 2.2, 0, CHURCH.z - 2.4);
const SIT_Y = 0.58 - 0.95;
function sit(p = 1) { farmer.legs.forEach((l) => { l.rotation.x = -1.45 * p; }); farmer.knees.forEach((k) => { k.rotation.x = 1.45 * p; }); }
/** Puts the farmer where he is at t, doing what he does, and moves the props he handles. */
function placeFarmer(t) {
  farmer.rest(); farmer.visible = true; sack.visible = true; handBook.visible = false; peel.visible = false; bible.visible = false;
  sack.rotation.set(0, 0, 0); sack.scale.setScalar(1);
  const y = HOUSE.attic;
  if (t < T.outWin + 1.3) {
    // In the attic.
    const f = V(-1.15, y, -4.35);
    farmer.position.copy(f); farmer.rotation.y = 0.75;
    if (t < T.sackOut) {
      // Lifting a crate of junk aside: bent, arms forward, swinging.
      const s = Math.sin(clamp(prog(t, T.junk, T.junk + 1.6)) * Math.PI);
      farmer.carry(0.9); farmer.body.rotation.x = 0.35 * s + 0.1; farmer.rotation.y = 0.75 + 0.6 * s - 0.3;
      farmer.face('flat');
    } else if (t < T.spill) {
      // Dragging the sack into the sunlight, then crouching over it.
      farmer.carry(0.75); farmer.body.rotation.x = 0.55; farmer.face('oh');
    } else {
      farmer.body.rotation.x = lerp(0.55, 0.15, ease(t, T.spill + 0.6, T.spill + 1.4)); farmer.face(t > at(1, 2) - 0.2 ? 'puzzled' : 'oh');
      // He holds a few seeds in his right palm and looks at them.
      const arm = farmer.arms[0]; arm.shoulder.rotation.set(-0.9, 0, 0.1); arm.elbow.rotation.set(-1.3, 0, 0); farmer.head.rotation.x = 0.35; farmer.look(0, -1);
    }
    // The sack: tucked behind the trunk, dragged out into the sun, then tipped over spilling seeds.
    const drag = ease(t, T.sackOut, T.sackOut + 0.9);
    sack.position.copy(V(-1.35, y, -3.25).lerp(SACK_AT, drag));
    const tip = ease(t, T.spill, T.spill + 0.45);
    sack.rotation.set(0, 0.9, -1.25 * tip); sack.position.y = y + 0.02 + 0.06 * tip;
    sack.string.visible = t < T.spill;
    return;
  }
  if (t < at(3)) {
    // The yard: out of the door, carrying the sack to the pile, then the toss.
    const q = ease(t, T.walk0, T.walk1);
    const pos = DOOR_OUT.clone().lerp(TOSS_SPOT, q);
    farmer.position.copy(pos);
    const dir = TOSS_SPOT.clone().sub(DOOR_OUT); farmer.rotation.y = Math.atan2(dir.x, dir.z);
    if (q > 0 && q < 1) farmer.walk((t - T.walk0) * 1.1, 0.45);
    farmer.face('smile');
    const tossQ = ease(t, T.toss - 0.35, T.toss + 0.25);
    if (t < T.toss - 0.35) farmer.carry(1);
    else farmer.toss(tossQ < 0.5 ? 0 : (tossQ - 0.5) * 2);
    farmer.updateMatrixWorld();
    sack.position.copy(farmer.localToWorld(V(0, 1.02 + 0.35 * tossQ, 0.32 + 0.1 * tossQ)));
    sack.rotation.set(-1.2 * tossQ, farmer.rotation.y, 0);
    sack.visible = t > T.walk0 - 0.2;
    if (t < T.walk0 - 0.2) farmer.visible = false;
    return;
  }
  if (t < at(5)) {
    // By the pile: watching it grow, looking up at the stalks; at the ears, beaming.
    sack.visible = false;
    farmer.position.copy(V(PILE.x - 2.4, 0, PILE.z - 0.2)); farmer.rotation.y = Math.PI / 2;
    const up = ease(t, at(3, 2) - 0.2, at(3, 2) + 0.8);
    farmer.lookUp(up * 0.9); farmer.face(t > at(4, 2) ? 'grin' : up > 0.3 ? 'wow' : 'smile');
    if (t > at(3, 2) + 0.4 && t < at(4)) farmer.shock(ease(t, at(3, 2) + 0.4, at(3, 2) + 0.9) * 0.6);
    return;
  }
  if (t < CUT_IN) {
    // The pergola: sitting with a book; then the shrug and a scratch of the head.
    sack.visible = false;
    farmer.position.set(PERGOLA.x + 0.1, SIT_Y, PERGOLA.z - 0.85); farmer.rotation.y = 0;
    sit(1);
    const shrugQ = ease(t, at(5, 1) + 0.1, at(5, 1) + 0.5);
    if (shrugQ < 0.01) { farmer.read(1, t); farmer.face('flat'); handBook.visible = true; farmer.updateMatrixWorld(); handBook.position.copy(farmer.localToWorld(V(0, 1.12, 0.36))); handBook.rotation.set(-0.95, 0, 0); }
    else { farmer.shrug(shrugQ); farmer.face('puzzled'); farmer.look(0.4, 0.3); }
    return;
  }
  if (t < CUT_OUT) {
    // The church pew, holding the open Bible; then looking up amazed.
    sack.visible = false; bible.visible = true;
    farmer.position.set(PEW_AT.x, SIT_Y, PEW_AT.z); farmer.rotation.y = Math.PI;
    sit(1);
    const wow = ease(t, at(6, 2) + 1.6, at(6, 2) + 2.1);
    farmer.read(1 - wow * 0.7); if (wow > 0.1) { farmer.head.rotation.x = lerp(0.3, -0.05, wow); farmer.look(0, 0); farmer.face('wow'); } else farmer.face('flat');
    farmer.updateMatrixWorld();
    bible.position.copy(farmer.localToWorld(V(0, 1.2, 0.42))); bible.rotation.set(0, Math.PI, 0); bible.rotateX(0.5 * (1 - wow * 0.3));
    return;
  }
  // The farm today.
  sack.visible = false;
  if (t < at(9)) {
    // Walking along the field's edge, hand brushing the heads.
    const q = clamp(prog(t, CUT_OUT, at(9)));
    farmer.position.set(FIELD.x0 - 3.4, 0, lerp(2, 12, q)); farmer.rotation.y = 0; farmer.walk(t * 0.9, 0.4); farmer.face('smile');
    farmer.arms[0].shoulder.rotation.set(-0.3, 0, -0.5);
    return;
  }
  // The kitchen: at the oven with the peel; then by the table, pleased.
  farmer.position.set(-2.55, 0, -6.6); farmer.rotation.y = -Math.PI / 2 - 0.25;
  const pull = ease(t, T.peel0, T.peel1);
  farmer.carry(0.55); farmer.face(t > T.peel1 ? 'grin' : 'smile');
  peel.visible = t < at(10) + 0.2;
  peel.position.set(lerp(OVEN.x + 0.35, OVEN.x + 1.15, pull), 0.98, OVEN.z + 0.05); peel.rotation.set(0, 0, 0);
  if (t > at(10) - 0.3) { farmer.position.set(TABLE.x - 0.9, 0, TABLE.z - 0.85); farmer.rotation.y = 0.75; farmer.carry(0); farmer.face('grin'); peel.visible = false; }
}

// The frame on which the camera, pulling back out of the attic, passes through the window into the sunlight.
let T_CROSS = Infinity;
for (let tt = T.outWin; tt < at(2, 1); tt += 1 / 30) { placeFarmer(tt); farmer.updateMatrixWorld(); if (smoothCamera(tt, 0)[0].z > HOUSE.z1 + 0.02) { T_CROSS = tt; break; } }

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  // The attic: a creak and the crate set down; the sack dragged; the seeds patter out.
  say(0.02, 'creak', 0.05, { pitch: 0.8 }); say(T.junk + 0.9, 'thud', 0.06, { pitch: 0.7 }); say(T.junk + 0.95, 'creak', 0.03);
  say(T.sackOut + 0.05, 'scrape', 0.05, { pitch: 0.7 }); say(T.sackOut + 0.5, 'rustle', 0.05);
  say(T.spill - 0.1, 'snip', 0.04); say(T.spill + 0.05, 'rustle', 0.06);
  for (let k = 0; k < 14; k++) say(T.spill + 0.2 + k * 0.05 + (k % 3) * 0.013, 'tick', 0.025, { pitch: 1.6 + (k % 5) * 0.12 });
  say(at(1, 1) + 0.1, 'whoosh', 0.03); say(at(1, 2) + 0.05, 'whoosh', 0.03);
  // Out of the window; the door; footsteps; the toss and the seeds landing.
  say(T.outWin + 0.05, 'whoosh', 0.07);
  say(T.walk0 - 0.15, 'creak', 0.04, { pitch: 1.1 });
  for (let k = 0; k < 7; k++) say(T.walk0 + 0.15 + k * ((T.walk1 - T.walk0) / 7), 'tick', 0.03, { pitch: 0.55 });
  say(T.toss, 'whoosh', 0.06, { pitch: 1.2 }); say(T.toss + 0.45, 'rustle', 0.06); say(T.toss + 0.5, 'slap', 0.03, { pitch: 0.6 });
  // The time-lapse: rising pops as the shoots break through, a long whoosh up the stalks.
  for (let k = 0; k < 9; k++) say(T.grow0 + 0.1 + k * 0.18, 'pop', 0.035, { pitch: 1.2 + k * 0.05 });
  say(at(3, 1) + 0.1, 'whoosh', 0.04, { pitch: 0.9 }); say(at(3, 2) + 0.2, 'whoosh', 0.05, { pitch: 0.7 });
  // The ears: one pop for the centre ears, a whoosh across, then counting pops up to seven and a chime.
  say(T.ears0 + 0.2, 'pop', 0.05, { pitch: 1.0 }); say(at(4, 1) - 0.05, 'whoosh', 0.04); say(at(4, 1) + 0.6, 'tick', 0.04, { pitch: 1.3 });
  say(at(4, 2) - 0.05, 'whoosh', 0.04);
  for (let k = 2; k <= 7; k++) say(T.count(k), 'pop', 0.05, { pitch: 1.0 + (k - 2) * 0.1 });
  say(T.count(7) + 0.25, 'chime', 0.05, { pitch: 1568 });
  // Books: pages and a book set down; the shrug.
  say(at(5) + 0.2, 'rustle', 0.04); say(at(5) + 1.0, 'rustle', 0.04); say(at(5) + 1.6, 'thud', 0.04, { pitch: 1.3 }); say(at(5, 1) + 0.5, 'boing', 0.03, { pitch: 0.8 });
  // Church: the page turns, the reveal chime.
  say(CUT_IN + 0.05, 'whoosh', 0.04, { pitch: 0.6 }); say(T.turn, 'rustle', 0.06, { pitch: 1.2 }); say(T.glowP + 0.05, 'chime', 0.06, { pitch: 1319 }); say(T.glowP + 0.35, 'chime', 0.04, { pitch: 1976 });
  // Today: a whoosh out over the field; the dry crackle of the drought; the sack flops.
  say(CUT_OUT + 0.05, 'whoosh', 0.05); say(at(7, 1) + 0.05, 'whoosh', 0.04);
  for (let k = 0; k < 6; k++) say(T.wilt0 + 0.2 + k * 0.25, 'snip', 0.025, { pitch: 0.6 + k * 0.05 });
  say(at(8, 1) + 0.2, 'thud', 0.05, { pitch: 0.9 });
  // Kitchen: in through the window; the peel slides; the glass dome rings.
  say(at(9) + 0.05, 'whoosh', 0.06); say(T.peel0 + 0.1, 'scrape', 0.04, { pitch: 1.1 }); say(at(9, 1) + 0.5, 'glass', 0.04, { pitch: 1.2 });
  say(at(10) + 0.1, 'whoosh', 0.03);
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '100px', right: '100px', top: '260px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '86px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `What he found<br>in his <span style="color:#ffd23a">attic…</span> 😳`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '26px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.86)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const ask = el({ left: '0', right: '0', top: '1300px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '50px', color: '#fff' }, over, '<span style="display:inline-block;padding:14px 30px;border-radius:26px;background:rgba(22,26,36,.86)">Would you eat this bread? 🍞👇</span>');
const follow = followButton(over, { top: 1440, font: FONT });

/* ---------------------------------------------------------------- render --- */

const COVER = 1.2;
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3();
const SEED_FAN = Array.from({ length: 170 }, (_, k) => ({ a: -0.9 + ((k * 0.618) % 1) * 1.8, r: 0.06 + ((k * 0.381) % 1) ** 0.7 * 0.55, d: ((k * 0.7548) % 1) * 0.35, spin: [k * 1.3, k * 2.1, k * 0.7] }));
const TOSS_FAN = Array.from({ length: 120 }, (_, k) => ({ x: (((k * 0.618) % 1) - 0.5) * 1.6, z: (((k * 0.381) % 1) - 0.5) * 1.4, d: ((k * 0.7548) % 1) * 0.25 }));
const WILT_GREEN = new THREE.Color('#9cc048'), WILT_BROWN = new THREE.Color('#7a5a30');
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];
  const where = side(t);
  BEATS_T.t = t;

  // Today or before: the field's crop, the drought props.
  const today = where === 2;
  field.visible = !today; todayField.visible = today; normal.visible = !today;
  modern.visible = today; crack.visible = today; fert.visible = today;
  stalks.forEach((s) => { s.visible = !today; });
  todayHeroes.forEach((s) => { s.visible = today; });

  // The farmer first: some camera framings follow him.
  placeFarmer(t);
  farmer.updateMatrixWorld();

  // The miracle wheat: shoots, stalks, full height; ears; ripening to gold as the day passes.
  if (!today) {
    const g = growP(t), centre = ease(t, T.ears0, T.ears0 + 0.6);
    stalks.forEach((s, j) => {
      const lag = j * 0.04, gg = clamp((g - lag) / (1 - lag));
      s.grow(gg < 0.2 ? gg * 0.4 : 0.08 + (gg - 0.2) * 1.15);
      // The hero's side ears pop one at a time with the count; the others' come out together.
      const sides = j === 0 ? [2, 3, 4, 5, 6, 7].map((e) => pop(t, T.count(e), 0.22)) : ease(t, T.sides0, T.sides0 + 1.4);
      s.ears(centre, sides);
      s.ripe(clamp(prog(t, at(4, 2), at(5) + 1)) * 0.6 + 0.1);
    });
  }

  // The camera: averaged over a short window, never across a cut.
  const [p, l, f] = smoothCamera(t, where);
  camera.position.copy(p); camera.lookAt(l);

  if (Math.abs(camera.fov - f) > 1e-3) camera.fov = f;
  const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.02, 0.01, 0.5); camera.far = where === 1 ? 120 : 3000; camera.updateProjectionMatrix();
  bokeh.uniforms.focus.value = dist;
  // Depth of field eased with distance (a step here made the picture soften in one frame).
  bokeh.uniforms.aperture.value = dist <= 1.2 ? 0.00008 : dist <= 2.5 ? lerp(0.00008, 0.00003, (dist - 1.2) / 1.3) : dist <= 5 ? lerp(0.00003, 0.000015, (dist - 2.5) / 2.5) : 0.000015;

  // Light: the sun over the farm (sweeping during the time-lapse); dim and coloured in the church.
  const lapse = ease(t, T.grow0, T.grow1) * (t < at(4) + 0.6 ? 1 : 0);
  const sunDir = SUN.clone().applyAxisAngle(V(0, 1, 0), lapse > 0 && lapse < 1 ? Math.sin(lapse * Math.PI * 2) * 0.6 : 0);
  const half = where === 1 ? 14 : clamp(dist * 0.9, 3, 40);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(sunDir, Math.max(30, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: half * 6 + 80 }); sc.updateProjectionMatrix(); }
  // How indoors the light is: 1 in the attic until the camera is out of the window, 1 in the kitchen once it is in;
  // eased so the exposure never jumps.
  const attic = where === 0 ? 1 - ease(t, T.outWin + 0.6, T.outWin + 1.5) : 0, kitch = where === 2 ? ease(t, at(9) + 0.55, at(9) + 1.25) : 0;
  const indoorsAttic = attic > 0.001, inKitchen = kitch > 0.001;
  light.intensity = where === 1 ? 0 : 3.0 * (1 - 0.15 * Math.sin(lapse * Math.PI * 4) ** 2);
  hemi.intensity = where === 1 ? 0.7 : lerp(lerp(0.42, 0.22, attic), 0.35, kitch);
  scene.environmentIntensity = where === 1 ? 0.35 : lerp(lerp(0.6, 0.22, attic), 0.3, kitch);
  atticFill.visible = indoorsAttic; atticFill.intensity = 6 * attic; kitchenFill.visible = inKitchen; kitchenFill.intensity = 4 * kitch; kitchen.glow.visible = where === 2;
  kitchen.glow.intensity = 6 + 1.5 * Math.sin(t * 13) + Math.sin(t * 7.3);
  // The sunbeam is a see-through block of light: a camera passing out through its side would see the whole frame
  // veiled for a frame. It fades away whenever the camera comes within ~0.6 m of it.
  const inBeam = beam.worldToLocal(camera.position.clone()), bw = ATTIC_WIN.w * 0.95 / 2, bh = ATTIC_WIN.h * 0.95 / 2;
  const outside = Math.hypot(Math.max(0, Math.abs(inBeam.x) - bw), Math.max(0, Math.abs(inBeam.y) - bh), Math.max(0, inBeam.z, -beamLen - inBeam.z));
  const beamQ = smooth(clamp((outside - 0.05) / 0.55));
  beam.visible = indoorsAttic && beamQ > 0.001; beam.material.opacity = 0.07 * attic * beamQ; showDust(t, indoorsAttic); dust.material.opacity = 0.8 * attic;
  church.candles.forEach((c, j) => { c.scale.set(1, 1.8 + 0.3 * Math.sin(t * 17 + j * 2), 1); });

  // Attic seeds: hidden in the sack until it tips, then they pour out in a fan over the boards.
  {
    const show = where === 0 && t > T.spill && t < at(2) + 1.0;
    atticSeeds.visible = show;
    if (show) {
      const mouth = sack.localToWorld(V(0, 0.66, 0));
      SEED_FAN.forEach((s, j) => {
        const q = clamp(prog(t, T.spill + 0.15 + s.d, T.spill + 0.75 + s.d));
        const end = V(SACK_AT.x + Math.cos(s.a + 0.6) * s.r + 0.25, HOUSE.attic + 0.01, SACK_AT.z + Math.sin(s.a + 0.6) * s.r + 0.25);
        p4.copy(mouth).lerp(end, smooth(q)); p4.y += Math.sin(q * Math.PI) * 0.06 - (q < 1 ? 0 : 0);
        if (q <= 0) p4.copy(mouth);
        m4.compose(p4, q4.setFromEuler(e4.set(s.spin[0] * q, s.spin[1], s.spin[2] * q)), s4.setScalar(q > 0 ? 1 : 0.001)); atticSeeds.setMatrixAt(j, m4);
      });
      atticSeeds.instanceMatrix.needsUpdate = true;
    }
  }
  // The toss: a stream of seeds out of the sack in an arc onto the pile.
  {
    const show = where === 0 && t > T.toss - 0.05 && t < at(3) + 1.5;
    tossSeeds.visible = show;
    if (show) {
      const from = sack.localToWorld(V(0, 0.6, 0));
      TOSS_FAN.forEach((s, j) => {
        const q = clamp(prog(t, T.toss + s.d, T.toss + 0.55 + s.d));
        const to = V(PILE.x + s.x * 0.8, 0, PILE.z + s.z * 0.8); to.y = pileY(to.x, to.z) + 0.04;
        p4.copy(from).lerp(to, q); p4.y += Math.sin(q * Math.PI) * 0.9;
        m4.compose(p4, q4.setFromEuler(e4.set(q * 9, j, q * 5)), s4.setScalar(q > 0 ? 1 : 0.001)); tossSeeds.setMatrixAt(j, m4);
      });
      tossSeeds.instanceMatrix.needsUpdate = true;
    }
  }

  // The church: the page turns over, then the picture glows.
  if (where === 1) {
    leafPivot.rotation.z = Math.PI * ease(t, T.turn, T.turn + 0.7);
    turning.visible = t < T.turn + 0.75;
    pageGlow.material.opacity = 0.35 * ease(t, T.glowP, T.glowP + 0.4) * (1 - ease(t, T.glowP + 1.6, T.glowP + 2.4));
  }

  // Drought: the ground cracks, the modern strip droops and browns, the tall wheat stands.
  if (today) {
    const dq = ease(t, T.wilt0, T.wilt1);
    crack.material.opacity = 0.15 + 0.85 * dq;
    const c = new THREE.Color();
    modern.items.forEach((it, j) => { m4.compose(p4.set(it.x, 0, it.z), q4.setFromEuler(e4.set(0, it.r, 0.15 + 1.05 * dq * (0.7 + 0.3 * Math.sin(j)))), s4.set(1, 1 - 0.25 * dq, 1)); modern.setMatrixAt(j, m4); modern.setColorAt(j, c.copy(WILT_GREEN).lerp(WILT_BROWN, dq)); });
    modern.instanceMatrix.needsUpdate = true; modern.instanceColor.needsUpdate = true;
    fert.position.y = 0; fert.scale.setScalar(t > at(8, 1) ? pop(t, at(8, 1) + 0.1, 0.35) || 0.001 : 0.001);
    kitchen.dome.glassDome.material.opacity = 0.16;
  }

  // The ring round the ordinary ear while "one ear on each stalk" is said.
  const ringQ = coverStill ? 0 : pop(t, at(4, 1) + 0.45, 0.25) * (1 - ease(t, at(4, 2) - 0.3, at(4, 2)));
  ring.visible = ringQ > 0.01;
  if (ring.visible) { ring.position.copy(EAR_AT()); ring.scale.setScalar(0.42 * ringQ * (1 + 0.06 * Math.sin(t * 9))); }

  // Words.
  headline.style.opacity = String(coverStill ? 1 : 1 - ease(t, 2.25, 2.55));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 1) ch = ['🇮🇹 northern Italy', pop(t, a + 0.3)];
    else if (i === 3 && k === 2) ch = ['🌾 taller than him!', pop(t, a + 0.6)];
    else if (i === 4 && k === 1) ch = ['1 ear', pop(t, a + 0.35)];
    else if (i === 4 && k === 2) { const got = 1 + [2, 3, 4, 5, 6, 7].filter((e) => t >= T.count(e)).length; ch = [got >= 7 ? '7 ears! 🤯' : `${got} ears`, got > 1 ? pop(t, T.count(Math.max(2, got))) * 0.15 + 0.85 : pop(t, a + 0.1)]; }
    else if (i === 6 && k === 1) ch = ['📖 Genesis 41', pop(t, a + 0.3)];
    else if (i === 7 && k === 0) ch = ['✅ true story', pop(t, a + 0.25)];
    else if (i === 7 && k === 1) ch = ['🏺 ancient wheat', pop(t, a + 0.3)];
    else if (i === 8 && k === 0) ch = ['☀️ survives drought', pop(t, a + 0.3)];
    else if (i === 8 && k === 1) ch = ['🚫 no fertiliser', pop(t, a + 0.3)];
  }
  chip.style.top = '300px';
  chipShow(...ch);
  const endQ = coverStill ? 0 : ease(t, END - 0.2, END + 0.3);
  ask.style.opacity = String(endQ);
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds: [...sounds],
  loop: false,
  voice: starts.map((tt, line) => ({ t: tt, line })),
  music: { mood: 'whimsy', seed: 1915, level: 0.26, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(5), kind: 'device' }, { start: at(5), end: CUT_OUT, kind: 'reveal' }, { start: CUT_OUT, end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cross: +T_CROSS.toFixed(2), end: +END.toFixed(2), cutIn: +CUT_IN.toFixed(2), cutOut: +CUT_OUT.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: COVER },
});
