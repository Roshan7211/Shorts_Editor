/*
 * Boaty McBoatface: Britain let the internet name a £200 million ship, and the
 * name it chose ended up making a real scientific discovery. Filmed as if real,
 * with a long lens: slow, smooth camera moves, shallow focus, natural light.
 * Cut to the voice, line by line (each line is one shot or a few):
 *
 *   0  the hook: Boaty surfacing towards us; the ship's bow towering; the name on its side
 *   1  2016: the hull in a dry dock in Birkenhead, welding sparks, the length of it
 *   2  the public is asked to name it: a phone on a café table, the poll's form
 *   3  a radio presenter suggests Boaty McBoatface: a microphone, ON AIR; the name typed in
 *   4  it won by a mile: the results, Boaty's bar running away, the count rolling up
 *   5  ten times the name that came fifth: down the list to Sir David Attenborough
 *   6  the government says no: a desk, the printout, a rubber stamp
 *   7  and names the ship Sir David Attenborough: along her hull at sea to the name
 *   8  people not happy (the angry reactions); the deal: the yellow sub on the aft deck
 *   9  Boaty goes to work: lowered over the stern into the sea
 *  10  2017: the dive into the dark, 4,000 m; gliding over the sea floor, 180 km
 *  11  the discovery: its sensors; a storm of wind on the surface; warm and cold water churned together
 *  12  a real discovery (2019); 51 hours under the Antarctic ice
 *  13  the joke name made a discovery: Boaty surfacing among floes, penguins watching; "scientist."
 *  14  the credit, tagline and follow button over the polar evening
 *
 * Every move is slow and one way: a follow, a reveal, a push towards what is being read or said. Nothing pulses.
 * Facts and where they were checked are in script.js. The world is world.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { DEEP, DESK, PHONE_SET, SHIPYARD, STUDIO, UNDER_ICE, add, buildEnsign, buildGulls, buildHullFoam, buildJellies, buildRange, buildSeal, buildShoal, buildDesk, buildFloes, buildIceCeiling, buildIceberg, buildMixing, buildOcean, buildPenguin, buildPhoneSet, buildRain, buildSeafloor, buildShip, buildShipyard, buildSparks, buildStudio, buildSub, buildUnderwater, makeSky, metal, paint } from './world.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));

/* -------------------------------------------------------------- the timing --- */

// Brisk, with a held beat for "Big mistake", after "said no…", and before the last word.
const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.15, 5: 0.2, 6: 0.45, 12: 0.15, 13: 0.35 } });
const { starts, C, E } = clock;
const CREDIT = clock.end + 0.5;
const FOLLOW_AT = CREDIT + 0.9;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.1 : 0)), CREDIT - 0.1];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };
/** A cut inside a line, just before its k-th caption is spoken. */
const K = (line, k) => C(line, k) - 0.08;

const T = {
  bow: K(0, 1), name: K(0, 2),
  sparks: K(1, 1), along: K(1, 2),
  explorer: K(2, 2),
  typed: K(3, 2),
  mile: K(4, 1), count: K(4, 2),
  fifth: K(5, 1), attenborough: C(5, 2),
  no: C(6, 1),
  shipName: C(7, 1),
  deal: K(8, 1), little: K(8, 3), yellow: C(8, 4),
  dark: K(10, 1), antarctica: K(10, 2), floor: K(10, 3),
  storm: K(11, 1), churn: K(11, 2), mixing: C(11, 3),
  iceIn: K(12, 1), hours: C(12, 2),
  penguin: K(13, 1), discovery: K(13, 2), boatyName: K(13, 3), scientist: K(13, 4),
  credit: CREDIT,
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 30,
  tint: '#e8eef4',
  backdrop: ['#0d1014', '#1a1f26'],
  envIntensity: 0.6,
  hemi: ['#dfeaf5', '#3a4a52', 0.35],
  key: { color: '#fff1dc', intensity: 3, position: [-30, 40, 30] },
  shadow: 12,
  // A long lens, wide open: shallow focus everywhere, as a nature film shoots.
  lens: { focus: 5, aperture: 0.004, maxblur: 0.006 },
  bloom: [0.07, 0.4, 1.2],
  ao: { radius: 0.3, thickness: 1, blend: 0.8 },
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.014, vignette: 0.18, aberration: 0, warmth: 0.02, saturation: 1.08, contrast: 1.06 },
});
renderer.toneMapping = THREE.AgXToneMapping;
camera.near = 0.04;
camera.far = 3000;
camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const indoorEnv = scene.environment;

// The skies: a golden morning at sea, an overcast Mersey, a storm, and the low polar sun.
const SKIES = {
  golden: makeSky(renderer, { elevation: 38, azimuth: 100, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.24, cloudTint: '#ffffff', seed: 2 }),
  overcast: makeSky(renderer, { elevation: 30, azimuth: 200, turbidity: 9, rayleigh: 0.6, mie: 0.01, cover: 0.92, cloudTint: '#e6e8ea', dark: 0.25, seed: 5 }),
  storm: makeSky(renderer, { elevation: 18, azimuth: 160, turbidity: 12, rayleigh: 0.4, mie: 0.02, cover: 1.0, cloudTint: '#b8bec4', dark: 0.6, seed: 8 }),
  polar: makeSky(renderer, { elevation: 24, azimuth: 320, turbidity: 2, rayleigh: 1.3, mie: 0.003, cover: 0.2, cloudTint: '#ffffff', seed: 11 }),
};
const SUN_LIGHT = { golden: ['#fff4e4', 3.6, '#cfe4ff', 0.6], overcast: ['#e8ecef', 1.1, '#c6ccd2', 0.9], storm: ['#b8c2cc', 0.7, '#7a8692', 0.7], polar: ['#fff6ea', 3.4, '#d6e8ff', 0.65] };
const HAZE = { golden: '#dbe8f2', overcast: '#b9bec2', storm: '#59616a', polar: '#e6eef5' };

/* ----------------------------------------------------------------- the world --- */

const ocean = buildOcean();
scene.add(ocean);
const ship = buildShip();
ship.position.set(0, 0, -60);
scene.add(ship);
const sub = buildSub();
scene.add(sub);
const subLight = new THREE.SpotLight('#e8f4ff', 0, 40, 0.45, 0.5, 1.4);
subLight.castShadow = true;
scene.add(subLight, subLight.target);
// The sub's cradle on the aft deck, and the wire it is lowered on.
const cradle = new THREE.Group();
for (const x of [-0.9, 0.9]) add(cradle, new THREE.BoxGeometry(0.25, 0.5, 0.9), paint('#3c3f44', { rough: 0.6 }), [x, -0.15, 0]);
cradle.position.set(-45, ship.deck + 0.25, 0);
ship.add(cradle);
const wire = add(scene, new THREE.CylinderGeometry(0.012, 0.012, 1, 6), metal('#2a2a2a', 0.5), [0, 0, 0], false);
// The shipyard, with the ship as she was then.
const yard = buildShipyard();
yard.position.copy(SHIPYARD);
scene.add(yard);
const hull = buildShip({ built: false });
hull.position.copy(SHIPYARD);
scene.add(hull);
const sparks = buildSparks();
sparks.position.set(SHIPYARD.x + 22, 2.7, 12.05);
scene.add(sparks);
// The small sets.
const phoneSet = buildPhoneSet();
phoneSet.position.copy(PHONE_SET);
scene.add(phoneSet);
const studio = buildStudio();
studio.position.copy(STUDIO);
scene.add(studio);
const desk = buildDesk();
desk.position.copy(DESK);
scene.add(desk);
// Under the sea: light shafts and marine snow that travel with the camera, the floor, the mixing water.
const water = buildUnderwater();
scene.add(water);
const floor = buildSeafloor();
floor.position.set(DEEP.x, DEEP.y - 22, DEEP.z);
scene.add(floor);
const mixing = buildMixing();
scene.add(mixing);
const ceiling = buildIceCeiling();
ceiling.position.copy(UNDER_ICE);
scene.add(ceiling);
// Antarctica: floes, icebergs, penguins on the nearest floe.
const polar = new THREE.Group();
const floes = buildFloes(30, 70, 9);
polar.add(floes);
const hero = buildFloes(1, 0, 3);
hero.floes[0].position.set(0, 0, 0);
{
  // Sized to hold the penguins (about 2.4 m across its widest), not a field of snow.
  const box = new THREE.Box3().setFromObject(hero.floes[0]), size = box.getSize(new THREE.Vector3());
  const k = 4.8 / Math.max(size.x, size.z);
  hero.floes[0].scale.set(k, 1, k);
  hero.floes[0].updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(hero.floes[0]).getCenter(new THREE.Vector3());
  hero.floes[0].position.set(-c.x, 0, -c.z);
}
hero.position.set(-3.2, 0, 3.4);
polar.add(hero);
for (const [x, z, s] of [[-120, -260, 40], [180, -320, 55], [-300, -200, 30]]) { const b = buildIceberg(s, x * 0.01); b.position.set(x, 0, z); polar.add(b); }
const penguins = [[-3.0, 2.6, 0.4], [-2.3, 3.6, 0.9], [-3.8, 3.9, 0.2], [-2.7, 4.5, -0.3], [-4.2, 3.0, 1.2]].map(([x, z, r], k) => { const p = buildPenguin(k + 1); p.position.set(x, 0.34, z); p.rotation.y = r; p.scale.setScalar(1 + (k % 2) * 0.08); polar.add(p); return p; });
scene.add(polar);
const rain = buildRain();
scene.add(rain);
// Life and detail: gulls over the sea, the Red Ensign at the stern, foam along the hull, petrels and a seal in
// Antarctica with more penguins and the mountains of the continent behind, jellyfish in the deep, a shoal near the top.
const gulls = buildGulls(8);
scene.add(gulls);
const petrels = buildGulls(6, { white: true });
polar.add(petrels);
const ensign = buildEnsign();
ensign.position.set(-63.5, ship.deck, 0);
ensign.rotation.y = Math.PI;
ship.add(ensign);
buildHullFoam(ship);
polar.add(buildRange());
const floe2 = buildFloes(1, 0, 7);
floe2.floes[0].position.set(0, 0, 0);
{
  const box = new THREE.Box3().setFromObject(floe2.floes[0]), size = box.getSize(new THREE.Vector3());
  const k = 5.6 / Math.max(size.x, size.z);
  floe2.floes[0].scale.set(k, 1, k);
  floe2.floes[0].updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(floe2.floes[0]).getCenter(new THREE.Vector3());
  floe2.floes[0].position.set(-c.x, 0, -c.z);
}
floe2.position.set(-9, 0, -1.5);
polar.add(floe2);
const seal = buildSeal();
seal.position.set(-9.6, 0.32, -1.2);
seal.rotation.y = 0.4;
polar.add(seal);
const morePenguins = [[-8.0, -2.5, 0.8], [-8.6, -0.6, 1.4], [-7.6, -1.4, 0.2], [-9.4, -2.6, 2.0], [-2.6, 2.2, 1.0], [-3.9, 4.6, -0.6], [-4.4, 2.3, 0.7]].map(([x, z, r], k) => { const p = buildPenguin(k + 10); p.position.set(x, 0.34, z); p.rotation.y = r; polar.add(p); return p; });
const jellies = buildJellies(7);
scene.add(jellies);
const shoal = buildShoal(80);
scene.add(shoal);
// Splashes and spray: white droplets thrown up and falling, where `splash(t, at, start)` says.
const spray = (() => {
  const n = 900, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; })());
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, size: 0.035, transparent: true, opacity: 0.55, depthWrite: false, color: '#f4fbff' }));
  const seeds = Array.from({ length: n }, (_, i) => [Math.sin(i * 12.9) * 0.5 + 0.5, Math.sin(i * 78.2) * 0.5 + 0.5, Math.sin(i * 3.7) * 0.5 + 0.5]);
  return Object.assign(pts, {
    splash(t, [x, y, z], start, power = 1, loop = false) {
      const age = t - start;
      pts.visible = loop || (age > 0 && age < 1.6);
      seeds.forEach(([a, b, c], i) => {
        const v = power * (1.5 + b * 2.5), ang = a * TAU, life = loop ? (t * 1.5 + c) % 0.6 : ((age + c * 0.6) % 1.6);
        pos[i * 3] = x + Math.cos(ang) * v * 0.35 * life; pos[i * 3 + 2] = z + Math.sin(ang) * v * 0.35 * life; pos[i * 3 + 1] = y + v * life - 4.9 * life * life;
      });
      geo.attributes.position.needsUpdate = true;
    },
  });
})();
scene.add(spray);

/* --------------------------------------------------------- the phone's screen --- */

const SCREEN = phoneSet.screen.canvas, sg = SCREEN.getContext('2d');
const UI = '-apple-system, "Helvetica Neue", Arial, sans-serif';
// Only what was reported: Boaty's 124,109 (a third of the vote, the runner-up a ninth) and Attenborough's ~11,000 in fifth.
const ROWS = [['Boaty McBoatface', 1, '124,109'], [null, 0.33], [null, 0.17], [null, 0.12], ['Sir David Attenborough', 0.089, '~11,000']];
function screenFrame(title) {
  const w = SCREEN.width, h = SCREEN.height;
  sg.fillStyle = '#f4f6f8'; sg.fillRect(0, 0, w, h);
  sg.fillStyle = '#0d3b66'; sg.fillRect(0, 0, w, 250);
  sg.fillStyle = '#ffffff'; sg.font = `600 34px ${UI}`; sg.fillText('9:41', 40, 60);
  sg.font = `800 62px ${UI}`; sg.fillText(title, 40, 180);
  sg.font = `500 30px ${UI}`; sg.fillStyle = 'rgba(255,255,255,.75)'; sg.fillText('#NameOurShip', 40, 228);
}
/** The poll's form: `typed` letters of `text` in the box, and the button pressed at `press`. */
function drawForm(text, typed, press = 0) {
  screenFrame('Name our ship');
  sg.fillStyle = '#1b2733'; sg.font = `500 34px ${UI}`;
  ['Help us name our new £200m', 'polar research ship!'].forEach((l, k) => sg.fillText(l, 40, 330 + k * 46));
  sg.fillStyle = '#ffffff'; sg.strokeStyle = '#9aa6b2'; sg.lineWidth = 3;
  sg.beginPath(); sg.roundRect(40, 450, 640, 110, 18); sg.fill(); sg.stroke();
  const shownText = text.slice(0, Math.floor(typed));
  sg.font = `600 44px ${UI}`;
  if (shownText) { sg.fillStyle = '#111111'; sg.fillText(shownText, 70, 522); } else { sg.fillStyle = '#9aa6b2'; sg.fillText('e.g. RRS Endeavour', 70, 522); }
  if (Math.floor(typed * 2) % 2 === 0 || typed < text.length) { const x = 70 + sg.measureText(shownText).width + 4; sg.fillStyle = '#1a73e8'; sg.fillRect(x, 482, 4, 56); }
  sg.fillStyle = press > 0 ? '#0b57b0' : '#1a73e8';
  sg.beginPath(); sg.roundRect(40, 600, 640, 110, 55); sg.fill();
  sg.fillStyle = '#ffffff'; sg.font = `700 44px ${UI}`; sg.textAlign = 'center'; sg.fillText(press > 0.5 ? 'Thanks for voting ✓' : 'Suggest this name', 360, 670); sg.textAlign = 'left';
  phoneSet.screen.texture.needsUpdate = true;
}
/** The results: bars growing by `grow` (0..1), Boaty's count rolling up, `angry` reactions flooding in. */
function drawResults(grow, roll, angry = 0) {
  screenFrame('Poll results');
  ROWS.forEach(([name, share, count], k) => {
    const y = 320 + k * 190, frac = share * grow;
    sg.fillStyle = '#ffffff'; sg.beginPath(); sg.roundRect(30, y - 70, 660, 175, 20); sg.fill();
    sg.fillStyle = '#5b6b7b'; sg.font = `700 34px ${UI}`; sg.fillText(`#${k + 1}`, 50, y - 18);
    if (name) { sg.fillStyle = '#111111'; sg.font = `700 42px ${UI}`; sg.fillText(name, 120, y - 18); } else { sg.fillStyle = '#d5dbe1'; sg.beginPath(); sg.roundRect(120, y - 50, 260 + ((k * 97) % 120), 38, 10); sg.fill(); }
    sg.fillStyle = '#e6eaee'; sg.beginPath(); sg.roundRect(50, y + 18, 620, 30, 15); sg.fill();
    sg.fillStyle = k === 0 ? '#f2b705' : '#7d93a8'; sg.beginPath(); sg.roundRect(50, y + 18, Math.max(30, 620 * frac), 30, 15); sg.fill();
    sg.fillStyle = '#33414f'; sg.font = `600 32px ${UI}`; sg.textAlign = 'right';
    if (k === 0) sg.fillText(`${Math.round(124109 * roll).toLocaleString('en-GB')} votes`, 670, y + 82);
    else if (count) sg.fillText(`${count} votes`, 670, y + 82);
    sg.textAlign = 'left';
  });
  if (angry > 0) {
    const faces = ['😡', '😤', '👎', '😠', '😡', '👎'];
    for (let k = 0; k < Math.floor(angry * 26); k++) { sg.font = `${70 + (k % 3) * 20}px "Noto Color Emoji"`; sg.fillText(faces[k % faces.length], 40 + ((k * 137) % 600), 1450 - ((k * 211) % 1000) - angry * 200); }
  }
  phoneSet.screen.texture.needsUpdate = true;
}

/* -------------------------------------------------------- the desk's paper --- */

const PAPER = desk.paper.canvas, pg = PAPER.getContext('2d');
function drawPaper(stamped) {
  const w = PAPER.width, h = PAPER.height;
  pg.fillStyle = '#f7f5ef'; pg.fillRect(0, 0, w, h);
  pg.fillStyle = '#1d2733'; pg.font = '700 40px "Times New Roman", serif'; pg.fillText('NAME OUR SHIP', 70, 120);
  pg.font = '400 30px "Times New Roman", serif'; pg.fillText('Result of the public poll', 70, 170);
  pg.fillRect(70, 200, 710, 3);
  pg.font = '400 32px "Courier New", monospace';
  pg.fillText('Most votes:', 70, 330);
  pg.font = '700 64px "Helvetica Neue", Arial'; pg.fillText('BOATY', 70, 470); pg.fillText('McBOATFACE', 70, 545);
  pg.font = '400 32px "Courier New", monospace'; pg.fillText('124,109 votes', 70, 620);
  for (let k = 0; k < 9; k++) { pg.fillStyle = 'rgba(29,39,51,.25)'; pg.fillRect(70, 700 + k * 36, 400 + ((k * 89) % 300), 10); }
  if (stamped) {
    pg.save(); pg.translate(560, 500); pg.rotate(-0.25);
    pg.strokeStyle = 'rgba(190,20,20,0.85)'; pg.lineWidth = 16; pg.strokeRect(-200, -110, 400, 220);
    pg.fillStyle = 'rgba(190,20,20,0.85)'; pg.font = '900 170px "Helvetica Neue", Arial'; pg.textAlign = 'center'; pg.fillText('NO', 0, 62);
    pg.restore();
  }
  desk.paper.texture.needsUpdate = true;
}
drawPaper(false);
let paperStamped = false;

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// A clean, documentary geometric sans; labels as dark glass, as a nature film titles its places.
const FONT = "Futura, 'Avenir Next', 'Noto Color Emoji', sans-serif";
const GOLD = '#ffd23f', RED = '#ff5a4e', SKY = '#7fd4ff', MINT = '#7cf0c0';
const showCaption = captions(LINES, shown, clock, { colours: [GOLD, SKY, SKY, GOLD, GOLD, GOLD, RED, SKY, GOLD, GOLD, SKY, MINT, MINT, GOLD], top: 1215, size: 72, font: FONT, ink: '#0b0f14', skip: [0] });
const hook = hookHeadline(over, [
  { html: 'Britain let the internet', at: C(0, 0), size: 76 },
  { html: `name a <span style="color:${GOLD}">£200 million</span> ship`, at: C(0, 1), size: 76 },
  { html: `<span style="color:${RED}">Big mistake.</span> 🚢`, at: C(0, 2), size: 104 },
], { font: FONT, ink: '#0b0f14', fill: '#ffffff', fade: [CUT[1] - 0.25, CUT[1]] });
const chip = el({ left: '50%', top: '268px', transform: 'translateX(-50%)', padding: '14px 32px 16px', background: 'rgba(10,14,20,.62)', color: '#ffffff', fontFamily: FONT, fontWeight: '700', fontSize: '50px', borderRadius: '40px', border: '2px solid rgba(255,255,255,.35)', backdropFilter: 'blur(6px)', whiteSpace: 'nowrap', opacity: '0' });
const credit = el({ left: '80px', right: '80px', top: '330px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', opacity: '0' });
const CREDIT_HTML = `<span style="font-size:96px">SCIENCE</span><br><span style="font-size:86px;color:${GOLD};white-space:nowrap">McSCIENCEFACE</span><br><span style="font-size:76px">🔬</span>`;
el({ position: 'relative', color: '#0b0f14', webkitTextStroke: '22px #0b0f14' }, credit, CREDIT_HTML);
el({ left: '0', right: '0', top: '0', color: '#ffffff' }, credit, CREDIT_HTML);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: 'rgba(10,14,20,.62)', color: '#ffffff', fontFamily: FONT, fontWeight: '700', fontSize: '42px', borderRadius: '36px', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 30], aperture = 0.004) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
  // Mostly sharp: the lens only softens the far background a little.
  bokeh.uniforms.aperture.value = aperture * 0.3;
}
/** A move from one framing to another over [a, b], eased in and out: slow, one way. */
const glide = (t, a, b, from, to) => mix(from, to, smooth(clamp(prog(t, a, b))));

/** Where and in what light: sets the sky, fog, sun and which of the world's parts are shown. */
function setPlace(place, mood = 'golden', t = 0) {
  const outside = place === 'sea' || place === 'yard';
  ocean.visible = place === 'sea';
  ship.visible = place === 'sea' && mood !== 'storm';
  polar.visible = place === 'sea' && mood === 'polar';
  rain.visible = place === 'sea' && mood === 'storm';
  yard.visible = hull.visible = sparks.visible = place === 'yard';
  phoneSet.visible = place === 'phone'; studio.visible = place === 'studio'; desk.visible = place === 'desk';
  water.visible = place === 'deep' || place === 'ice';
  floor.visible = mixing.visible = place === 'deep';
  ceiling.visible = place === 'ice';
  if (outside) {
    const sky = SKIES[mood], [c, k, hc, hk] = SUN_LIGHT[mood];
    scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = mood === 'storm' ? 0.6 : 0.55;
    scene.backgroundIntensity = mood === 'storm' ? 1 : 0.5;
    scene.fog = new THREE.Fog(HAZE[mood], place === 'yard' ? 300 : 400, place === 'yard' ? 1400 : 2400);
    light.color.set(c); light.intensity = k; hemi.color.set(hc); hemi.intensity = hk;
    light.position.copy(look).addScaledVector(sky.sun, 120);
    light.target.position.copy(look);
    renderer.toneMappingExposure = mood === 'storm' ? 0.95 : 0.75;
    // Calm polar water is glassy: small ripples only.
    ocean.material.normalScale.setScalar(mood === 'polar' ? 0.12 : 0.45);
  } else if (place === 'deep' || place === 'ice') {
    scene.environment = SKIES.golden.environment; scene.environmentIntensity = 0.12;
    light.color.set('#9fd8ff'); light.intensity = place === 'ice' ? 1.2 : 0.4; hemi.color.set('#4aa0c8'); hemi.intensity = place === 'ice' ? 0.6 : 0.25;
    light.position.copy(look).add(new THREE.Vector3(5, 60, 10));
    light.target.position.copy(look);
    renderer.toneMappingExposure = 1.15;
  } else {
    scene.background = new THREE.Color('#0a0c10');
    scene.environment = indoorEnv; scene.environmentIntensity = 0.55;
    scene.fog = null;
    light.color.set('#ffe6c8'); light.intensity = place === 'studio' ? 1.0 : 1.8; hemi.color.set('#ffe9d6'); hemi.intensity = 0.25;
    light.position.copy(look).add(new THREE.Vector3(-6, 12, 8));
    light.target.position.copy(look);
    renderer.toneMappingExposure = 1.0;
  }
  const cam = light.shadow.camera, half = place === 'yard' ? 90 : place === 'sea' ? 30 : 8;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, far: 400 }); cam.updateProjectionMatrix(); }
}
/** The underwater look at a depth from 0 (sunlit, near the surface) to 1 (the deep dark). */
function underwater(depth, centre) {
  const c = new THREE.Color('#1f7d96').lerp(new THREE.Color('#00060b'), depth);
  scene.background = c;
  scene.fog = new THREE.FogExp2(c.getHex(), lerp(0.045, 0.09, depth));
  water.position.copy(centre);
  water.rays.forEach((r) => { r.visible = depth < 0.6; });
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: the sea, the sub breaking the surface, a deep horn for the ship, a thud for "Big mistake".
  say(0, 'whoosh', 0.22, { dur: 1.6 });
  say(0.15, 'slap', 0.18);
  say(T.bow, 'engine', 0.2, { dur: 1.6, pitch: 0.5 });
  say(T.name + 0.6, 'thud', 0.24, { pitch: 0.8 });
  // The yard: welding crackle, the clang of steel.
  for (let k = 0; k < 10; k++) say(T.sparks + k * 0.11, 'click', 0.06, { pitch: 1.6 });
  say(CUT[1] + 0.2, 'mallet', 0.12);
  // Typing, a tap, a notification.
  for (let k = 0; k < 16; k++) say(T.typed + 0.05 + k * 0.07, 'click', 0.07);
  say(T.typed + 1.25, 'pop', 0.14);
  say(CUT[4] + 0.05, 'chime', 0.12, { pitch: 1568 });
  say(T.count, 'roll', 0.08, { dur: 0.9 });
  // The stamp; the crowd's groan; the deal.
  say(T.no + 0.12, 'thud', 0.3, { pitch: 0.9 });
  say(T.no + 0.12, 'slap', 0.18);
  say(CUT[8] + 0.1, 'crowd', 0.12, { dur: 1.4 });
  // Into the sea: the winch, the splash; sonar pings in the deep.
  say(CUT[9] + 0.1, 'creak', 0.12, { dur: 0.8 });
  say(E(9) - 0.2, 'slap', 0.22);
  say(E(9) - 0.2, 'whoosh', 0.16, { dur: 0.6 });
  [T.dark, T.antarctica, T.floor].forEach((t) => say(t + 0.2, 'chime', 0.09, { pitch: 1320 }));
  // Wind and rain on the surface; the churn below.
  say(T.storm, 'whoosh', 0.22, { dur: 1.6 });
  say(T.churn, 'whoosh', 0.12, { dur: 1.4 });
  // Ice creaking; a penguin's squawk for "scientist".
  say(T.iceIn + 0.3, 'creak', 0.1, { dur: 1.0, pitch: 0.6 });
  say(T.scientist + 0.55, 'honk', 0.12, { pitch: 1.6 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.credit + 0.1 + k * 0.06, 'chime', 0.1, { pitch }));
}

/* -------------------------------------------------------------- the render --- */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** The sub, placed and turned (yaw: 0 is nose to +x), pitched, its propeller and lights going. */
function placeSub(t, [x, y, z], yaw = 0, pitch = 0, lit = false) {
  sub.visible = true;
  sub.position.set(x, y, z);
  sub.rotation.set(0, yaw, pitch);
  sub.spin(t);
  sub.lights(lit, t);
  if (lit) {
    subLight.intensity = 160;
    const nose = V(1.9, -0.1, 0).applyEuler(sub.rotation).add(sub.position);
    subLight.position.copy(nose);
    subLight.target.position.copy(V(12, -4, 0).applyEuler(sub.rotation).add(sub.position));
  }
}
/** A point on the ship (her own coordinates) in the world. */
const onShip = (x, y, z) => V(x, y, z).applyMatrix4(ship.matrixWorld);

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  sub.visible = false; wire.visible = false; spray.visible = false; cradle.visible = false; subLight.intensity = 0;
  ship.position.set(0, 0, -60);
  ship.rotation.set(Math.sin(t * 0.5) * 0.008, 0, Math.sin(t * 0.37) * 0.012);
  ship.updateMatrixWorld(true);
  ship.spin(t);
  ocean.set({ time: t + 20, height: 0.8, chop: 0.7, foam: 0.6 });
  let view, ap = 0.004, place = 'sea', mood = 'golden';

  if (shot === 0) {
    if (t < T.bow) {
      // Boaty breaking the surface, coming towards us.
      // Calm water, low: she comes at us awash, pushing a bow wave.
      ocean.set({ time: t + 20, height: 0.3, chop: 0.6, foam: 0.7 });
      // (The sun behind us.)
      const x = lerp(-7.0, -4.4, prog(t, 0, T.bow + 0.3));
      placeSub(t, [x, -0.12 + ocean.heightAt(x, 0.3, t + 20, 0.3) * 0.6, 0.3], 0, 0.02);
      spray.splash(t, [x + 1.75, 0.0, 0.3], 0, 0.45, true);
      view = [0.6, 0.3, 1.25, x + 1.6, 0.05, 0.3, 30]; ap = 0.006;
    } else if (t < T.name) {
      // The ship: up from the water to her bow, towering.
      const b = onShip(70, 8, 0);
      view = glide(t, T.bow, T.name + 0.3, [b.x + 20, 1.2, b.z + 30, b.x - 2, 5, b.z, 32], [b.x + 20, 1.4, b.z + 30, b.x - 6, 14, b.z, 32]); ap = 0.002;
    } else {
      // Close on the name along Boaty's side, the sea washing over it: we slide along it as it is read.
      ocean.set({ time: t + 20, height: 0.3, chop: 0.6, foam: 0.7 });
      ship.position.set(0, 0, 400);
      ship.updateMatrixWorld(true);
      placeSub(t, [0, 0.1 + ocean.heightAt(0, 0.3, t + 20, 0.3) * 0.5, 0.3], 0, 0);
      view = glide(t, T.name, CUT[1], [-0.15, 0.6, 7.2, -0.05, 0.22, 0.66, 28], [0.15, 0.6, 7.0, 0.05, 0.22, 0.66, 28]); ap = 0.003;
    }
  } else if (shot === 1) {
    place = 'yard';
    const Y = SHIPYARD;
    if (t < T.sparks) {
      // The dry dock from above, coming down past the gantry to the hull.
      view = glide(t, CUT[1], T.sparks + 0.5, [Y.x - 100, 22, 66, Y.x - 5, 3, 0, 34], [Y.x - 88, 15, 58, Y.x, 3, 0, 34]); ap = 0.0012;
    } else if (t < T.along) {
      // A welder at work on the hull, through the scaffolding.
      sparks.sparks(t);
      view = glide(t, T.sparks, T.along, [Y.x + 18.5, 2.9, 16.4, Y.x + 22, 2.7, 12.1, 26], [Y.x + 19.3, 2.85, 16.2, Y.x + 22, 2.7, 12.1, 26]); ap = 0.005;
    } else {
      // Along the length of her, low, moving with it.
      view = glide(t, T.along, CUT[2], [Y.x + 92, -6.8, 19, Y.x + 10, 6, 2, 34], [Y.x + 84, -6.8, 19, Y.x + 2, 6, 2, 34]); ap = 0.0015;
    }
    sparks.sparks(t);
  } else if (shot === 2) {
    place = 'phone';
    drawForm('', 0);
    const P = PHONE_SET;
    // Towards the phone as we read what it asks.
    view = glide(t, CUT[2], CUT[3], [P.x + 0.1, 3.0, P.z + 1.75, P.x, 0.0, P.z + 0.33, 36], [P.x + 0.06, 2.8, P.z + 1.62, P.x, 0.0, P.z + 0.33, 36]); ap = 0.004;
  } else if (shot === 3) {
    if (t < T.typed) {
      place = 'studio';
      const S = STUDIO;
      // Round the microphone, the ON AIR light coming into view behind it.
      const a = lerp(0.3, 0.1, smooth(prog(t, CUT[3], T.typed)));
      view = [S.x - 0.35 + Math.sin(a) * 3.8, S.y + 3.4, S.z + 0.37 + Math.cos(a) * 3.8, S.x - 0.35, S.y + 3.2, S.z + 0.3, 32]; ap = 0.006;
    } else {
      place = 'phone';
      const typed = prog(t, T.typed + 0.05, T.typed + 1.15) * 16;
      drawForm('Boaty McBoatface', typed, t > T.typed + 1.25 ? 1 : 0);
      const P = PHONE_SET;
      view = glide(t, T.typed, CUT[4], [P.x + 0.06, 2.8, P.z + 1.62, P.x, 0.0, P.z + 0.33, 36], [P.x + 0.04, 2.65, P.z + 1.52, P.x, 0.0, P.z + 0.33, 36]); ap = 0.004;
    }
  } else if (shot === 4 || shot === 5) {
    place = 'phone';
    const grow = smooth(prog(t, CUT[4], T.mile + 0.5));
    const roll = shot === 5 ? 1 : smooth(prog(t, T.count - 0.3, E(4)));
    drawResults(grow, roll);
    const P = PHONE_SET;
    if (shot === 4) {
      // Low across the screen, along Boaty's bar as it runs away.
      view = glide(t, CUT[4], CUT[5], [P.x + 0.1, 3.0, P.z + 1.75, P.x, 0.0, P.z + 0.33, 36], [P.x + 0.06, 2.8, P.z + 1.62, P.x, 0.0, P.z + 0.33, 36]); ap = 0.004;
    } else {
      // Down the list to the name that came fifth.
      view = glide(t, CUT[5], T.attenborough + 0.3, [P.x + 0.06, 2.8, P.z + 1.62, P.x, 0.0, P.z + 0.33, 36], [P.x + 0.04, 2.65, P.z + 1.52, P.x, 0.0, P.z + 0.33, 36]); ap = 0.004;
    }
  } else if (shot === 6) {
    place = 'desk';
    const D = DESK;
    const press = t < T.no ? 0 : t < T.no + 0.12 ? prog(t, T.no, T.no + 0.12) : t < T.no + 0.7 ? 1 : 1 - smooth(prog(t, T.no + 0.7, T.no + 1.1));
    desk.stamp.press(press);
    if (press > 0.95 && !paperStamped) { drawPaper(true); paperStamped = true; }
    if (t < T.no && paperStamped) { drawPaper(false); paperStamped = false; }
    // Over the desk, towards the paper, the stamp coming down into frame.
    view = glide(t, CUT[6], CUT[7], [D.x + 0.3, 6.2, D.z + 4.6, D.x + 0.1, 0.0, D.z + 0.5, 30], [D.x + 0.25, 5.8, D.z + 4.3, D.x + 0.1, 0.0, D.z + 0.5, 30]); ap = 0.003;
  } else if (shot === 7) {
    // Along her hull at sea, low over the water, to her new name.
    // Far enough out that the whole of her name is in frame, drifting along it as it is read.
    const a = onShip(11.5, 6.5, 13), b = onShip(15.5, 6.5, 13);
    const at = a.clone().lerp(b, smooth(prog(t, CUT[7], CUT[8])));
    view = [at.x + 1.5, 3.6, at.z + 112, at.x + 1.5, 8, at.z, 30]; ap = 0.001;
  } else if (shot === 8) {
    if (t < T.deal) {
      place = 'phone';
      drawResults(1, 1, smooth(prog(t, CUT[8], T.deal)));
      const P = PHONE_SET;
      view = glide(t, CUT[8], T.deal, [P.x + 0.1, 3.0, P.z + 1.75, P.x, 0.0, P.z + 0.33, 36], [P.x + 0.06, 2.8, P.z + 1.62, P.x, 0.0, P.z + 0.33, 36]); ap = 0.004;
    } else {
      // On the aft deck: the little yellow sub in its cradle; closer as she is named.
      cradle.visible = true;
      const s = onShip(-45, ship.deck + 0.6, 0);
      placeSub(t, [s.x, s.y, s.z], 0, 0);
      sub.rotation.set(ship.rotation.x, 0, ship.rotation.z);
      if (t < T.yellow - 0.15) view = glide(t, T.deal, T.yellow, [s.x + 0.8, s.y + 4.6, s.z + 11.5, s.x, s.y + 0.2, s.z, 32], [s.x + 0.6, s.y + 4.0, s.z + 10.5, s.x, s.y + 0.2, s.z, 32]);
      else view = glide(t, T.yellow - 0.15, CUT[9], [s.x - 0.15, s.y + 0.9, s.z + 7.4, s.x - 0.05, s.y + 0.2, s.z + 0.36, 28], [s.x + 0.15, s.y + 0.9, s.z + 7.2, s.x + 0.05, s.y + 0.2, s.z + 0.36, 28]);
      ap = 0.006;
    }
  } else if (shot === 9) {
    // Lowered over the stern on the A-frame's wire, into the sea.
    const p = prog(t, CUT[9], E(9) - 0.15);
    const top = onShip(-66, 15, 0);
    const y = lerp(7, -0.4, smooth(p));
    placeSub(t, [top.x - 1.5, y, top.z], Math.PI / 2 * 0, 0);
    wire.visible = true;
    wire.scale.y = Math.max(0.1, top.y - y);
    wire.position.set(top.x - 1.5, (top.y + y) / 2, top.z);
    spray.splash(t, [top.x - 1.5, 0.1, top.z], E(9) - 0.2, 1.4);
    view = [top.x - 10, 3.2, top.z + 9, top.x - 1.5, 3.6, top.z, 32]; ap = 0.0025;
  } else if (shot === 10) {
    place = 'deep';
    const D = DEEP;
    const depth = smooth(prog(t, CUT[10], T.antarctica));
    const x = D.x + (t - CUT[10]) * 1.1, y = lerp(D.y + 16, D.y - 18, smooth(prog(t, CUT[10], T.floor)));
    placeSub(t, [x, y, D.z], 0, t < T.floor ? -0.22 : -0.02, depth > 0.45);
    underwater(depth, V(x, y, D.z));
    // Alongside her as she goes down, then over the floor in her own light.
    view = t < T.floor ? [x - 5, y + 2.6, D.z + 11.5, x + 0.3, y - 0.2, D.z, 34] : glide(t, T.floor, CUT[11], [x - 2.5, y + 1.8, D.z + 12, x, y - 0.8, D.z, 34], [x - 2, y + 1.6, D.z + 11.5, x, y - 0.8, D.z, 34]);
    ap = 0.005;
  } else if (shot === 11 && t >= T.storm && t < T.churn) {
    // The surface in a gale: big seas, foam, rain driving across.
    mood = 'storm';
    ocean.set({ time: t + 50, height: 2.0, chop: 0.95, foam: 0.42 });
    rain.fall(t, 0, 0);
    view = glide(t, T.storm, T.churn, [-6, 7, 8, 20, 1.5, -10, 34], [-4, 7.4, 7, 22, 1.8, -10, 34]); ap = 0.0015;
  } else if (shot === 11 || (shot === 12 && t < T.iceIn)) {
    place = 'deep';
    const D = DEEP, x = D.x + 30 + (t - CUT[11]) * 0.6, y = D.y - 12;
    placeSub(t, [x, y, D.z], 0, 0, true);
    underwater(0.85, V(x, y, D.z));
    mixing.visible = t >= T.churn;
    mixing.position.set(x, y, D.z);
    mixing.flow(t, shot === 12 ? 1 : smooth(prog(t, T.mixing - 0.2, T.mixing + 1.2)));
    if (t < T.storm) view = glide(t, CUT[11], T.storm, [x + 6.5, y + 1.4, D.z + 6.5, x + 0.4, y, D.z, 32], [x + 6.0, y + 1.3, D.z + 6.2, x + 0.4, y, D.z, 32]);
    else view = glide(t, T.churn, T.iceIn, [x - 4, y + 2, D.z + 13, x + 0.3, y, D.z, 34], [x - 3.2, y + 1.5, D.z + 12, x + 0.3, y, D.z, 34]);
    ap = 0.005;
  } else if (shot === 12) {
    // Under the ice: a ceiling of it glowing blue above her.
    place = 'ice';
    const I = UNDER_ICE, x = I.x + (t - T.iceIn) * 0.9, y = I.y - 10;
    placeSub(t, [x, y, I.z], 0, 0, true);
    underwater(0.3, V(x, y, I.z));
    scene.fog = new THREE.FogExp2('#06303d', 0.035);
    scene.background = new THREE.Color('#06303d');
    view = glide(t, T.iceIn, CUT[13], [x - 4.5, y - 1.0, I.z + 11.5, x, y + 1.6, I.z, 38], [x - 3.8, y - 1.0, I.z + 10.8, x, y + 1.8, I.z, 38]); ap = 0.002;
  } else {
    // Antarctica in the evening: Boaty up among the floes, penguins on the nearest one watching her.
    mood = 'polar';
    ocean.set({ time: t + 80, height: 0.35, chop: 0.5, foam: 0.9 });
    const bob = ocean.heightAt(1, 1, t + 80, 0.35);
    placeSub(t, [1.2, -0.08 + bob * 0.6, 1.2], -0.5, 0);
    penguins.forEach((p, k) => p.pose(t, k === 1 && t > T.scientist ? -0.6 : 0.3));
    if (shot === 14 || t < T.penguin) view = glide(t, shot === 14 ? CUT[14] - 1 : CUT[13], shot === 14 ? DURATION : T.penguin, [-9, 2.0, 12, -1, 0.6, 1.5, 32], [-11, 2.4, 14.5, -1, 0.7, 1.5, 32]);
    else if (t < T.discovery) view = glide(t, T.penguin, T.discovery, [-0.6, 0.85, 6.4, -2.6, 0.6, 3.5, 28], [-0.8, 0.85, 6.6, -2.6, 0.6, 3.5, 28]);
    else if (t < T.boatyName) view = glide(t, T.discovery, T.boatyName, [7.5, 1.4, 9.5, 1.0, 0.2, 1.2, 36], [7.0, 1.3, 9.0, 1.2, 0.2, 1.2, 36]);
    else if (t < T.scientist) view = [-5.0, 1.4, 9.4, -2.4, 0.55, 3.2, 32];
    else view = glide(t, T.scientist, CUT[14], [-0.9, 0.8, 6.8, -2.7, 0.55, 3.5, 28], [-1.0, 0.85, 7.1, -2.7, 0.55, 3.5, 28]);
    ap = t < T.penguin || shot === 14 ? 0.003 : 0.008;
    ship.position.set(-150, 0, -260);
    ship.rotation.set(0, 0.6, 0);
    ship.updateMatrixWorld(true);
  }
  aim(view, ap);
  setPlace(place, mood, t);
  ensign.wave(t);
  gulls.visible = (place === 'sea' && mood === 'golden') || place === 'yard';
  if (gulls.visible) gulls.fly(t, place === 'yard' ? [SHIPYARD.x, 0, 0] : [camera.position.x + 10, 0, camera.position.z - 30], place === 'yard' ? 60 : 40, place === 'yard' ? 30 : 16);
  if (polar.visible) { petrels.fly(t, [-4, 0, -8], 25, 12); morePenguins.forEach((p, k) => p.pose(t + k, 0.2)); }
  jellies.visible = place === 'deep';
  if (jellies.visible) { jellies.position.copy(sub.position); jellies.drift(t); }
  shoal.visible = shot === 10 && t < T.dark;
  if (shoal.visible) { shoal.position.copy(sub.position).add(new THREE.Vector3(1, 1.5, -2)); shoal.swim(t); }
  if (place === 'sea') ocean.follow(camera.position.x, camera.position.z);
  if (place === 'deep' || place === 'ice') water.drift(t);

  /* The overlays. */
  hook.update(t);
  const showChip = (html, from) => { chip.innerHTML = html; chip.style.opacity = String(clamp(prog(t, from - 0.1, from + 0.1))); };
  chip.style.opacity = '0';
  if (shot === 1) showChip('📍 Birkenhead, 2016', CUT[1] + 0.3);
  if (shot === 2) showChip('#NameOurShip 🗳️', CUT[2] + 0.3);
  if (shot === 5) showChip('5th place 🫠', T.fifth + 0.2);
  if (shot === 7) showChip('RRS Sir David Attenborough', T.shipName + 0.1);
  if (shot === 8 && t >= T.yellow) showChip('🟡 Boaty McBoatface', T.yellow);
  if (shot === 10) showChip(t < T.antarctica ? `▼ ${Math.round(4000 * smooth(prog(t, T.dark - 0.4, T.antarctica))).toLocaleString('en-GB')} m` : t < T.floor ? '📍 Southern Ocean, 2017' : `→ ${Math.round(180 * smooth(prog(t, T.floor, CUT[11])))} km`, t < T.antarctica ? T.dark - 0.4 : t < T.floor ? T.antarctica : T.floor);
  if (shot === 11 && t >= T.churn) showChip('🔥 warm + ❄️ cold', T.churn + 0.1);
  if (shot === 12) showChip(t < T.iceIn ? 'Published, 2019 🔬' : `⏱️ ${Math.round(51 * smooth(prog(t, T.hours - 0.2, CUT[13] - 0.3)))} hours under ice`, t < T.iceIn ? CUT[12] + 0.2 : T.iceIn + 0.2);
  credit.style.opacity = String(shot === 14 ? clamp(prog(t, T.credit + 0.15, T.credit + 0.35)) : 0);
  tagline.style.opacity = String(shot === 14 ? clamp(prog(t, T.credit + 0.45, T.credit + 0.65)) : 0);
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
  // Driving and bright under the story, its first scene a moment long so the hook isn't muffled.
  music: { mood: 'pulse', seed: 2016, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[6], kind: 'statement' }, { start: CUT[6], end: CUT[10], kind: 'device' }, { start: CUT[10], end: CUT[13], kind: 'statement' }, { start: CUT[13], end: DURATION, kind: 'end' }] },
  // The cover: the whole hook in, over the name on Boaty's side.
  info: { cover: +Math.min(E(0) + 0.1, CUT[1] - 0.35).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('700 70px Futura') },
});
