/*
 * This skyscraper melted a car: the Walkie-Talkie, London, 2013, told the Wobbly Bridge's way: the ending first as
 * a headline, then the story with a gag on every line, toy people in a bright toy London, short captions, counters
 * in chips at the top, sound gags in the pauses. One shot a line:
 *
 *   0  hook: the car in the beam, mirror dripping           8  a reporter fries an egg on the pavement, eats it
 *   1  2013: the tower going up, fatter at the top          9  91°C; the papers: WALKIE SCORCHIE
 *   2  "Walkie-Talkie": a giant toy walkie-talkie pops up    10 Las Vegas, 2010: the same, by the pool
 *   3  the curved glass face, a glint up it                 11 £946 for the Jaguar; the sunshade slides on
 *   4  the rays: sun to the dish, dish to one hot spot      12 the award for the worst new building
 *   5  the dad parks his Jaguar in it, for an hour          13 the Sky Garden on top, and the view
 *   6  the mirror, melted; the badge, melted; his face      14 the dad parks again, looks up; the question
 *   7  the barbershop's doormat on fire
 *
 * Facts are in script.js; the places are world.js; the people are the Wobbly Bridge's (crowd.js).
 */
import * as THREE from 'three';
import { H, W, createStage, finish } from './stage.js';
import { clamp, eBack, eOut, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { BARBER, ROAD, SHOPS, SPOT, TOWER_H, VEGAS, buildBarber, buildBeam, buildCar, buildCity, buildPan, buildTower, buildVegas, buildWalkers, halfD, lettering } from './world.js';
import { buildDad } from './crowd.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// The Wobbly Bridge's pace: a breath between lines, longer where a gag lands.
const clock = timeline(VOICE, { lead: 0.15, gap: 0.26, pauses: { 0: 0.45, 2: 0.6, 4: 0.35, 6: 0.75, 7: 0.3, 8: 0.6, 9: 0.55, 12: 0.7, 13: 0.2 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.7) * 30) / 30;
const CUT = starts.map((s, i) => (i ? s - 0.12 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  build: [C(1, 1), C(1, 4) + 0.6], fatter: C(1, 3), walkie: C(2, 1) + 0.05,
  curved: C(3, 0) + 0.4, glass: C(3, 1), mirror: C(3, 2), well: C(3, 4),
  focus: CUT[4] + 0.1, park: [CUT[5], C(5, 1) + 0.3], hour: C(5, 2),
  back: CUT[6] + 0.1, melted: C(6, 2), badge: C(6, 3), trombone: E(6) + 0.15,
  street: CUT[7], fire: C(7, 3),
  pan: C(8, 1), egg: C(8, 2), ate: C(8, 4),
  temp: C(9, 1), paper: C(9, 3),
  vegas: CUT[10], same: C(10, 2),
  paid: CUT[11], shade: C(11, 1), award: C(12, 1), worst: C(12, 2), garden: CUT[13], dont: CUT[14],
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#eaf2ff',
  backdrop: ['#4f8fdf', '#8dbcef', '#dfeaf2'],
  envIntensity: 0.8,
  hemi: ['#e4eeff', '#8d8f7a', 0.7],
  key: { color: '#fff0da', intensity: 2.8, position: [20, 44, 34] },
  shadow: 34,
  lens: { focus: 20, aperture: 0.00025, maxblur: 0.004 },
  bloom: [0.14, 0.45, 1.05],
});
renderer.localClippingEnabled = true;
scene.fog = new THREE.Fog('#cddff1', 140, 520);
scene.add(light.target);
const SUN = light.position.clone();
camera.far = 1500;

const city = buildCity();
const tower = buildTower(renderer);
const beam = buildBeam();
const car = buildCar();
const barber = buildBarber();
const pan = buildPan();
const walkers = buildWalkers(140);
const vegas = buildVegas();
const vegasBeam = buildBeam();
const dad = buildDad();
const barberMan = buildDad();
barberMan.dress('#ffffff', '#1b1b1b');
const reporter = buildDad();
reporter.dress('#7bd389', '#1d3557');
// A reporter's notepad and fork, held.
const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), new THREE.MeshStandardMaterial({ color: '#d8dde2', metalness: 0.9, roughness: 0.2 }));
reporter.arms[1].elbow.add(fork);
fork.position.set(0, -0.14, 0.03);
const bollards = [];
city.traverse((o) => { if (o.name === 'bollard') bollards.push(o); });
scene.add(city, tower, beam, car, barber, pan, walkers.group, vegas, vegasBeam, dad, barberMan, reporter);

// The joke for "Walkie-Talkie": a toy walkie-talkie as tall as the tower, popping up beside it.
const walkie = new THREE.Group();
{
  const body = new THREE.MeshStandardMaterial({ color: '#ffcc1a', roughness: 0.45 }), black = new THREE.MeshStandardMaterial({ color: '#1e2126', roughness: 0.5 });
  const m = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; walkie.add(o); return o; };
  m(new THREE.BoxGeometry(14, 36, 7), body, 0, 18, 0);
  m(new THREE.BoxGeometry(10, 8, 0.5), black, 0, 25, 3.6);
  for (let k = 0; k < 6; k++) m(new THREE.BoxGeometry(8, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: '#40454d' }), 0, 9 + k * 1.6, 3.6);
  m(new THREE.CylinderGeometry(0.8, 1.1, 16, 12), black, 4, 44, 0);
  m(new THREE.SphereGeometry(1.4, 16, 10), new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.4 }), 4, 52.5, 0);
  m(new THREE.CylinderGeometry(1.6, 1.6, 1.2, 20).rotateX(Math.PI / 2), black, -4, 31.5, 3.6);
  m(new THREE.BoxGeometry(2.6, 1.6, 0.6), new THREE.MeshStandardMaterial({ color: '#e63946' }), 0, 4, 3.6);
}
walkie.position.set(-22, 0, 4);
scene.add(walkie);
// A pink rubber ring on the Vegas lounger, which the beam deflates.
const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.13, 16, 32).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#ff7aa2', roughness: 0.25, clearcoat: 1 }));
ring.position.copy(vegas.SPOT).add(V(0, 0.08, 0));
scene.add(ring);
// The glint that runs up the curved glass.
const glint = new THREE.Mesh(new THREE.PlaneGeometry(22, 3), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 2.4, 2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, map: (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d'); const r = g.createLinearGradient(0, 0, 0, 64); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.5, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 4, 64); const t = new THREE.CanvasTexture(c); return t; })() }));
scene.add(glint);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffe14a', RED = '#ff6f61', ORANGE = '#ffa63d';
const showCaption = captions(LINES, shown, clock, { colours: [RED, YELLOW, YELLOW, YELLOW, ORANGE, YELLOW, RED, RED, YELLOW, ORANGE, YELLOW, YELLOW, RED, YELLOW, RED], top: 1210, skip: [0, QUESTION.line] });

// The hook as a headline, whole from the first frame (the cover), the voice saying the same.
const headline = el({ left: '110px', right: '110px', top: '280px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '112px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `This skyscraper<br><span class="hot" style="color:${RED}">melted a car</span> <span style="font-size:100px">🫠</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);

// A chip at the top: what the shot is counting.
const chip = el({ left: '50%', top: '262px', transform: 'translateX(-50%)', padding: '14px 34px 16px', borderRadius: '40px', background: 'rgba(8,11,34,.82)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '58px', whiteSpace: 'nowrap', boxShadow: '0 10px 28px rgba(0,0,0,.35)', opacity: '0' });
const setChip = (html, from, t) => { chip.innerHTML = html; const p = eBack(clamp(prog(t, from - 0.1, from + 0.12))); chip.style.opacity = String(clamp(p * 3)); chip.style.transform = `translateX(-50%) scale(${p})`; };

// The newspaper that spins in: WALKIE SCORCHIE.
const paper = el({ left: '50%', top: '300px', width: '700px', padding: '26px 30px 34px', marginLeft: '-380px', background: '#f4efe2', borderRadius: '10px', boxShadow: '0 30px 60px rgba(0,0,0,.45)', fontFamily: FONT, textAlign: 'center', opacity: '0' }, over,
  `<div style="font:800 42px Georgia,serif;letter-spacing:.04em;color:#111;border-bottom:4px double #111;padding-bottom:10px">THE DAILY CITY</div><div style="font:900 104px/0.95 ${FONT};color:#d62828;margin-top:18px;text-transform:uppercase">Walkie<br>Scorchie!</div><div style="font:700 34px Georgia,serif;color:#333;margin-top:14px">Skyscraper fries egg, melts Jag</div>`);
// The award: a red rosette card with a trophy.
const award = el({ left: '50%', top: '300px', width: '640px', marginLeft: '-320px', padding: '30px 26px 34px', background: '#fffdf7', borderRadius: '34px', border: '10px solid #d62828', boxShadow: '0 26px 50px rgba(0,0,0,.45)', fontFamily: FONT, textAlign: 'center', opacity: '0' }, over,
  `<div style="font-size:120px;line-height:1">🏆</div><div style="font:800 46px ${FONT};color:#16264d;margin-top:8px;letter-spacing:.02em">WORST NEW BUILDING</div><div style="font:800 40px ${FONT};color:#d62828">IN BRITAIN · 2015</div>`);
// The thermometer: a tall pill that fills with red.
const thermo = el({ left: '820px', top: '420px', width: '70px', height: '420px', borderRadius: '40px', background: 'rgba(255,255,255,.92)', border: '8px solid #080b22', opacity: '0', overflow: 'hidden' });
const mercury = el({ left: '0', right: '0', bottom: '0', height: '0%', background: '#e63946' }, thermo);

const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34], t = 0, drift = 1) {
  camera.position.set(px + Math.sin(t * 0.6) * 0.04 * drift, py + Math.sin(t * 0.8 + 1) * 0.03 * drift, pz);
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
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half }); cam.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const swoop = (t, at, from, to, len = 0.55) => mix(from, to, smooth(prog(t, at, at + len)));

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: a sizzle, the city's hum, and a boing on "melted a car".
  say(0, 'crowd', 0.08, { dur: CUT[1] });
  say(0, 'rustle', 0.2, { dur: CUT[1] + 0.2 });
  for (let k = 0; k < 4; k++) say(0.2 + k * 0.45, 'drip', 0.12, { pitch: 0.6 + k * 0.1 });
  say(E(0) + 0.05, 'boing', 0.32);
  // Going up: clanks on the beat of the floors.
  for (let k = 0; k < 10; k++) say(lerp(...T.build, k / 9), 'clack', 0.1, { pitch: 0.6 + (k % 3) * 0.1 });
  say(T.fatter, 'boing', 0.16, { pitch: 0.8 });
  // The walkie-talkie: a pop and a radio squelch.
  say(T.walkie, 'pop', 0.3, { pitch: 0.7 }); say(T.walkie + 0.25, 'scrape', 0.12, { dur: 0.3 }); say(E(2) + 0.1, 'boing', 0.26, { pitch: 1.3 });
  // The glint, and the rays converging.
  say(T.glass, 'chime', 0.12, { pitch: 2093 }); say(T.well + 0.4, 'whoosh', 0.18, { dur: 0.6 });
  say(T.focus, 'whoosh', 0.22, { dur: 0.7 }); say(T.focus + 0.6, 'rustle', 0.16, { dur: 1.4 }); [1046.5, 1568].forEach((pitch, k) => say(T.focus + 0.55 + k * 0.08, 'chime', 0.12, { pitch }));
  // The Jaguar arriving, the door, the clock.
  say(T.park[0], 'engine', 0.2, { dur: 1.4 }); say(T.park[1] + 0.2, 'thud', 0.18, { pitch: 1.6 });
  for (let k = 0; k < 10; k++) say(T.hour + k * 0.1, 'tick', 0.1);
  // Melted: a sizzle, the drip, the trombone.
  say(T.melted - 0.1, 'rustle', 0.2, { dur: 1 }); say(T.melted + 0.2, 'drip', 0.16, { pitch: 0.5 }); say(T.badge + 0.25, 'drip', 0.16, { pitch: 0.7 });
  say(T.trombone, 'trombone', 0.26);
  // The barbershop: the flames, a yelp of a boing.
  say(T.fire - 0.1, 'rustle', 0.24, { dur: 1.4 }); say(T.fire + 0.15, 'boing', 0.22, { pitch: 1.6 });
  // The egg: a crack, the sizzle, a gulp.
  say(T.egg - 0.15, 'clack', 0.2, { pitch: 1.4 }); say(T.egg, 'rustle', 0.2, { dur: 2.0 }); say(T.ate + 0.35, 'pop', 0.28, { pitch: 0.6 }); say(E(8) + 0.15, 'chime', 0.14, { pitch: 1318.5 });
  // The temperature climbing, the paper landing.
  for (let k = 0; k < 9; k++) say(T.temp + k * 0.09, 'tick', 0.1);
  say(T.paper - 0.2, 'whoosh', 0.2, { dur: 0.4 }); say(T.paper + 0.15, 'slap', 0.34);
  // Vegas.
  say(T.vegas, 'whoosh', 0.16, { dur: 0.5 }); say(T.same + 0.3, 'rustle', 0.14, { dur: 1 }); say(E(10) - 0.2, 'trombone', 0.12, { pitch: 1.5 });
  // Paid, and the sunshade sliding on in pieces.
  say(C(11, 0) + 0.6, 'kaching', 0.24);
  for (let k = 0; k < 12; k++) say(T.shade + 0.2 + k * 0.09, 'clack', 0.1, { pitch: 1.2 });
  // The award, and its fanfare that is a trombone.
  say(T.worst, 'thud', 0.4, { pitch: 0.9 }); say(T.worst + 0.05, 'slap', 0.3); say(E(12) + 0.2, 'trombone', 0.24);
  // The garden: birds, the breeze.
  say(T.garden, 'whoosh', 0.14, { dur: 0.8 }); [1568, 2093, 1760].forEach((pitch, k) => say(T.garden + 0.6 + k * 0.35, 'chime', 0.07, { pitch }));
  // Parked again: a nervous gulp, then the chimes of the end.
  say(T.dont + 0.2, 'engine', 0.12, { dur: 1 }); say(E(14) + 0.1, 'boing', 0.2, { pitch: 1.2 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(END + 0.1 + k * 0.06, 'chime', 0.12, { pitch }));
}

/* ---------------------------------------------------------------- render --- */

const CAR_AT = V(SPOT.x, 0.03, SPOT.z);
const PAN_AT = V(-1.6, 0.16, ROAD[1] + 0.75);
const tmp = new THREE.Vector3();
/** A walk: a hand-made person stepping from a to b over p, arms swinging, facing the way they go. */
function walk(p0, a, b, p, t) {
  p0.position.lerpVectors(a, b, p);
  p0.position.y += Math.abs(Math.sin(t * 9)) * 0.015 * (p > 0 && p < 1 ? 1 : 0);
  p0.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  const sw = p > 0 && p < 1 ? Math.sin(t * 9) * 0.5 : 0;
  p0.arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(sx * sw, 0, sx * 0.12); elbow.rotation.set(0, 0, 0); });
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // Everything put away, then each shot takes what it needs.
  tower.build(shot === 1 ? smooth(prog(t, ...T.build)) : 1);
  tower.shade(shot >= 11 ? (shot === 11 ? smooth(prog(t, T.shade, T.shade + 1.4)) : 1) : 0);
  beam.set(0); beam.rays(0); vegasBeam.set(0); beam.shimmer(true);
  car.visible = false; car.melt(0, t);
  dad.visible = barberMan.visible = reporter.visible = pan.visible = false;
  dad.shock(0); dad.dance(t, 0); reporter.shock(0); barberMan.shock(0);
  walkie.visible = false; glint.material.opacity = 0; ring.visible = false;
  barber.turn(t); barber.burn(0, t);
  bollards.forEach((b) => { b.visible = shot !== 7; });
  let walkState = { avoid: [] }, view;

  if (shot === 0) {
    // The hook: the car cooking in the beam, the tower looming over it.
    car.visible = true; car.position.copy(CAR_AT); car.rotation.y = 0; car.melt(0.75 + 0.25 * smooth(prog(t, 0, CUT[1])), t);
    beam.set(0.55, SPOT, t, 0.75);
    view = push(t, 0, CUT[1], [4.9, 0.85, 15.6, 1.5, 1.3, 11.2, 46], [4.7, 0.82, 15.3, 1.5, 1.3, 11.2, 46]);
    beam.cone.material.opacity = 0.08;
    walkState.avoid = [{ x: 3.5, z: 14, r: 2.5 }];
    frameLight(V(2, 0, 11), 10, 0.1);
  } else if (shot <= 2) {
    // The skyline, the tower rising in it; then the walkie-talkie beside it.
    view = shot === 1 ? push(t, CUT[1], CUT[2], [26, 18, 110, 0, 29, 0, 34], [22, 17, 102, 0, 29, 0, 34]) : push(t, CUT[2], CUT[3], [-8, 22, 150, -8, 30, 0, 38], [-8, 22, 142, -8, 30, 0, 38]);
    if (shot === 2) { walkie.visible = true; const p = eBack(clamp(prog(t, T.walkie, T.walkie + 0.35))); walkie.scale.set(p, p, p); walkie.rotation.z = Math.sin(t * 6) * 0.03 * p; }
    frameLight(V(0, 20, 0), 60, 1);
  } else if (shot === 3) {
    // Up the curved glass; a glint running up it.
    view = push(t, CUT[3], CUT[4], [44, 4, 30, 0, 30, 2, 44], [38, 6, 27, 0, 31, 2, 44]);
    const g = prog(t, T.glass - 0.2, T.glass + 1.2);
    glint.material.opacity = 0;
    glint.position.set(0, 4 + g * 46, halfD(4 + g * 46) + 0.3);
    glint.lookAt(camera.position);
    frameLight(V(0, 20, 6), 40, 0.5);
  } else if (shot === 4) {
    // The rays: in from the sun, off the dish, all to one spot on the road.
    const p = prog(t, T.focus - 0.2, E(4) + 0.2);
    beam.rays(p);
    beam.set(clamp(prog(t, T.focus + 0.55, T.focus + 0.9)), SPOT, t);
    view = push(t, CUT[4], CUT[5], [46, 20, 46, 0, 18, 6, 42], [42, 18, 42, 0, 17, 6, 42]);
    frameLight(V(0, 15, 8), 40, 0.5);
  } else if (shot === 5) {
    // The dad parks his Jaguar in the spot, gets out and goes; an hour goes by on the chip.
    const drive = smooth(prog(t, ...T.park));
    car.visible = true; car.position.set(lerp(-14, CAR_AT.x, drive), CAR_AT.y, CAR_AT.z); car.rotation.y = 0;
    dad.visible = t > T.park[1];
    const leave = prog(t, T.park[1] + 0.3, T.hour + 0.6);
    walk(dad, V(CAR_AT.x - 0.1, 0.16, CAR_AT.z + 0.75), V(CAR_AT.x + 6, 0.16, CAR_AT.z + 1.1), leave, t);
    beam.set(1, SPOT, t);
    car.melt(0.35 * prog(t, T.hour, CUT[6]), t);
    view = push(t, CUT[5], CUT[6], [CAR_AT.x + 4.6, 1.5, ROAD[0] + 0.4, CAR_AT.x - 0.2, 0.45, CAR_AT.z, 38], [CAR_AT.x + 4.0, 1.4, ROAD[0] + 0.6, CAR_AT.x - 0.1, 0.45, CAR_AT.z, 38]);
    beam.cone.visible = false;
    walkState.avoid = [{ x: CAR_AT.x + 1, z: CAR_AT.z + 1, r: 2.2 }];
    frameLight(V(CAR_AT.x, 0, CAR_AT.z), 6, 0.05);
  } else if (shot === 6) {
    // Back: the mirror drooped and dripping; then the badge; his face.
    car.visible = true; car.position.copy(CAR_AT); car.rotation.y = 0;
    car.melt(0.35 + 0.65 * smooth(prog(t, T.melted - 0.3, T.melted + 0.4)), t);
    beam.set(1, SPOT, t);
    dad.visible = true;
    walk(dad, V(CAR_AT.x - 2.5, 0.16, CAR_AT.z + 1.0), V(CAR_AT.x - 0.4, 0.16, CAR_AT.z + 0.95), smooth(prog(t, T.back, T.melted)), t);
    if (t > T.melted) { dad.rotation.y = 0.6; dad.shock(smooth(prog(t, T.melted, T.melted + 0.2))); }
    const mirror = [CAR_AT.x + 1.0, 0.72, 13.95, CAR_AT.x + 0.42, 0.4, CAR_AT.z + 0.5, 40];
    const badge = [CAR_AT.x + 1.9, 0.78, 13.7, CAR_AT.x + 0.88, 0.5, CAR_AT.z, 40];
    view = t < T.badge ? push(t, CUT[6], T.badge, [CAR_AT.x + 3.2, 1.0, 14.1, CAR_AT.x + 0.6, 0.55, CAR_AT.z + 0.3, 42], mirror) : swoop(t, T.badge, mirror, badge);
    beam.cone.visible = false;
    walkState.avoid = [{ x: CAR_AT.x + 2, z: 13.8, r: 3.5 }];
    frameLight(V(CAR_AT.x, 0, CAR_AT.z), 4, 0.03);
  } else if (shot === 7) {
    // Down the street, the beam on the barber's doorstep; the mat goes up; the barber jumps.
    const door = V(BARBER.x + 1.7, 0.2, SHOPS - 0.4);
    beam.set(0.6, door, t, 0.5);
    barber.burn(smooth(prog(t, T.fire - 0.4, T.fire)), t);
    barberMan.visible = true;
    barberMan.position.set(BARBER.x + 1.2, 0.16 + Math.max(0, Math.sin(Math.PI * clamp(prog(t, T.fire + 0.1, T.fire + 0.6)))) * 0.25, SHOPS - 0.55);
    barberMan.rotation.y = 0.4;
    barberMan.shock(t > T.fire + 0.05 ? 1 : 0);
    beam.cone.visible = false;
    view = push(t, CUT[7], CUT[8], [BARBER.x + 0.5, 1.5, 6.7, BARBER.x + 0.4, 1.35, SHOPS, 58], [BARBER.x + 0.5, 1.48, 7.1, BARBER.x + 0.4, 1.35, SHOPS, 58]);
    walkState.avoid = [{ x: BARBER.x + 1.5, z: SHOPS - 1, r: 2.5 }, { x: BARBER.x + 0.6, z: 6.5, r: 3.4 }];
    frameLight(V(BARBER.x + 1.4, 0, SHOPS), 5, 0.05);
  } else if (shot === 8) {
    // The reporter, a frying pan in the beam, the egg; then he eats it.
    pan.visible = true; pan.position.copy(PAN_AT);
    beam.set(0.25, V(PAN_AT.x, 0.17, PAN_AT.z), t, 0.45);
    beam.shimmer(false);
    pan.cook(smooth(prog(t, T.egg, T.egg + 1.2)), t);
    pan.eaten(t > T.ate + 0.3);
    reporter.visible = true;
    reporter.position.set(PAN_AT.x + 0.45, 0.16, PAN_AT.z + 0.35);
    reporter.rotation.y = -Math.PI / 2 - 0.5;
    const eat = clamp(prog(t, T.ate, T.ate + 0.35)) * (1 - clamp(prog(t, T.ate + 0.6, T.ate + 0.9)));
    reporter.arms[1].shoulder.rotation.set(-2.2 * eat, 0, 0.2);
    reporter.arms[1].elbow.rotation.set(-1.2 * eat, 0, 0);
    reporter.head.rotation.x = Math.sin(t * 16) * 0.06 * clamp(prog(t, T.ate + 0.4, T.ate + 0.5));
    fork.visible = t > T.pan;
    beam.cone.visible = false;
    view = push(t, CUT[8], CUT[9], [PAN_AT.x - 1.7, 0.85, PAN_AT.z - 0.35, PAN_AT.x + 0.25, 0.42, PAN_AT.z + 0.25, 40], [PAN_AT.x - 1.5, 0.82, PAN_AT.z - 0.3, PAN_AT.x + 0.25, 0.42, PAN_AT.z + 0.25, 40]);
    walkState.avoid = [{ x: PAN_AT.x - 0.5, z: PAN_AT.z, r: 2.6 }];
    frameLight(V(PAN_AT.x, 0, PAN_AT.z), 3, 0.03);
  } else if (shot === 9) {
    // The whole street in the beam's glare, the car still sitting in it.
    car.visible = true; car.position.copy(CAR_AT); car.rotation.y = 0; car.melt(1, t);
    beam.set(1, SPOT, t, 1.2);
    view = push(t, CUT[9], CUT[10], [5.4, 2.2, 26, 1.5, 7, 6, 46], [5.0, 2.1, 24, 1.5, 7, 6, 46]);
    walkState.avoid = [];
    frameLight(V(2, 0, 11), 14, 0.3);
  } else if (shot === 10) {
    // Las Vegas: the crescent hotel and its beam on a lounger's rubber ring.
    const from = V(VEGAS.x, 20, -6);
    vegasBeam.set(1, vegas.SPOT, t, 1.3, from);
    vegasBeam.cone.visible = false;
    ring.visible = true;
    const sag = smooth(prog(t, T.same, T.same + 1.2));
    ring.scale.set(1 + sag * 0.4, 1 - sag * 0.7, 1 + sag * 0.3);
    view = push(t, CUT[10], CUT[11], [VEGAS.x + 2, 7.5, 33, VEGAS.x - 1.5, 6, 8, 52], [VEGAS.x + 1.8, 7.3, 31.8, VEGAS.x - 1.5, 6, 8, 52]);
    frameLight(V(VEGAS.x, 0, 10), 30, 0.5);
  } else if (shot <= 12) {
    // The sunshade slides on, the beam goes; then the award.
    beam.set(shot === 11 ? 1 - smooth(prog(t, T.shade + 0.4, T.shade + 1.4)) : 0, SPOT, t);
    view = shot === 11 ? push(t, CUT[11], CUT[12], [18, 8, 50, 0, 27, 4, 40], [16, 8, 46, 0, 28, 4, 40]) : push(t, CUT[12], CUT[13], [16, 8, 46, 0, 28, 4, 40], [14, 7.5, 42, 0, 28, 4, 40]);
    frameLight(V(0, 20, 6), 40, 0.5);
  } else if (shot === 13) {
    // The Sky Garden: the glass vault, the plants, visitors at the rail, London below.
    view = swoop(t, CUT[13], [0, TOWER_H + 14, 40, 0, TOWER_H + 1, 0, 40], push(t, CUT[13] + 0.6, CUT[14], [-4.5, TOWER_H + 2.4, 2.5, -150, 10, 25, 46], [-5.2, TOWER_H + 2.35, 2.6, -150, 9, 25, 46]), 0.6);
    walkState = { avoid: [{ x: -5, z: 2.5, r: 1.2 }], offset: V(0, TOWER_H - 0.16, -9), clipX: 8.6, on: 90 };
    frameLight(V(0, TOWER_H, 0), 14, 0.1);
  } else {
    // Parked again, under the sunshade now: he looks up, and gives it a thumbs-up.
    car.visible = true; car.position.set(lerp(-12, CAR_AT.x, smooth(prog(t, T.dont, T.dont + 1.0))), CAR_AT.y, CAR_AT.z);
    dad.visible = t > T.dont + 1.1;
    dad.position.set(CAR_AT.x + 0.3, 0.03, CAR_AT.z - 0.75); dad.rotation.y = Math.PI * 0.75;
    dad.head.rotation.x = -0.5 * smooth(prog(t, T.dont + 1.2, T.dont + 1.5));
    dad.dance(t, t > END + 0.8 ? 0.6 : 0);
    view = push(t, CUT[14], DURATION, [7.4, 1.9, 10.2, 1.8, 0.2, 12.4, 44], [7.0, 1.85, 10.2, 1.8, 0.2, 12.4, 44]);
    walkState.avoid = [{ x: 4, z: 9, r: 2.5 }];
    frameLight(V(CAR_AT.x, 0, CAR_AT.z), 8, 0.05);
  }
  aim(view, t);
  walkers.update(t, walkState);

  /* The overlays. */
  headline.style.opacity = String(shot === 0 ? 1 - smooth(prog(t, CUT[1] - 0.25, CUT[1])) : 0);
  headline.style.transform = `scale(${1 + 0.05 * Math.sin(Math.PI * clamp(prog(t, C(0, 1), C(0, 1) + 0.3)))})`;
  chip.style.opacity = '0';
  if (shot === 1) setChip('🏗️ 2013', CUT[1] + 0.2, t);
  else if (shot === 5 && t > T.hour - 0.1) { const m = Math.round(60 * smooth(prog(t, T.hour, T.hour + 1))); setChip(`⏱️ ${m < 60 ? `${m} min` : '1 hour'}`, T.hour, t); }
  else if (shot === 10) setChip('🎰 Las Vegas · 2010', T.vegas + 0.1, t);
  else if (shot === 11) setChip(`🔧 £${Math.round(946 * smooth(prog(t, C(11, 0) + 0.1, C(11, 0) + 0.6)))} repairs`, C(11, 0) + 0.1, t);
  else if (shot === 13) setChip('🌳 Sky Garden · free', T.garden + 0.6, t);
  // The thermometer, filling to 91°C, with a chip of the number.
  const th = shot === 9 ? clamp(prog(t, T.temp - 0.1, T.temp + 0.1)) * (1 - clamp(prog(t, T.paper - 0.3, T.paper - 0.1))) : 0;
  thermo.style.opacity = String(th);
  mercury.style.height = `${91 * smooth(prog(t, T.temp, T.temp + 0.9))}%`;
  if (shot === 9 && t < T.paper - 0.1) setChip(`🌡️ ${Math.round(91 * smooth(prog(t, T.temp, T.temp + 0.9)))}°C`, T.temp, t);
  // The paper spinning in, and the award slapping down.
  const pp = shot === 9 ? clamp(prog(t, T.paper - 0.25, T.paper + 0.15)) : 0;
  paper.style.opacity = String(pp > 0 ? 1 : 0);
  paper.style.transform = `rotate(${(1 - pp) * 720 - 4}deg) scale(${0.1 + 0.9 * eOut(pp)})`;
  const ap = shot === 12 ? clamp(prog(t, T.worst - 0.15, T.worst)) : 0;
  award.style.opacity = String(ap > 0 ? 1 : 0);
  award.style.transform = `rotate(-5deg) scale(${lerp(2.2, 1, ap * ap)})`;

  showCaption(t);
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
  // The Wobbly Bridge's bright marimba-and-plucks family, a new tune.
  music: { mood: 'upbeat', seed: 2013, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[4], kind: 'hero' }, { start: CUT[4], end: CUT[10], kind: 'device' }, { start: CUT[10], end: CUT[13], kind: 'statement' }, { start: CUT[13], end: DURATION, kind: 'end' }], drops: [T.focus] },
  info: { cover: 0, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(2)) : +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
