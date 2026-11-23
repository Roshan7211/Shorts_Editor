/*
 * Dagen H: the night Sweden switched sides of the road. A funny true story in
 * paper craft, cut to the voice:
 *
 *   0  the hook as a headline: cars mid-swap on a village road at dawn
 *   1  until 1967 they drove on the left, in cars with the wheel on the left too
 *   2  Norway and Finland, next door, drove on the right (a card map)
 *   3  a vote: 83% said no thanks (a ballot box)
 *   4  the government did it anyway (a stamp)
 *   5  Dagen H: H for right-hand traffic (a big yellow H)
 *   6  350,000 signs, 8,000 buses, a song contest, and underwear
 *   7  ten to five on a Sunday: every car stops, crosses over and waits
 *   8  five o'clock: off on the right
 *   9  everyone expected chaos
 *  10  instead crashes went down: everyone crawling along, a snail overtaking
 *  11  two years to relax again
 *  12  the post-credit beat: the Earth, unsure which side to look
 *
 * Facts and where they were checked are in script.js. The village and the
 * cars are paper.js; the mascot is the kit's.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { buildMascot } from './mascot.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { LANE, ROAD, buildCar, buildVillage, card, cutout, lettering, roundRect } from './paper.js';

const TAU = Math.PI * 2;
const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));

/* -------------------------------------------------------------- the timing --- */

// Room after a line for its joke or its picture: the stamp, the stop at ten to five, the cars going, the chaos.
const clock = timeline(VOICE, { lead: 0.15, gap: 0.26, pauses: { 0: 0.6, 1: 0.3, 2: 0.4, 3: 0.3, 4: 0.9, 5: 0.4, 6: 0.3, 7: 1.2, 8: 1.4, 9: 0.9, 10: 0.6, 11: 0.3 } });
const { starts, C, E } = clock;
const CREDIT = clock.end + 0.5;
// The follow button comes up under the tagline once the joke has landed, and needs its full length after that.
const FOLLOW_AT = CREDIT + 0.9;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.12 : 0)), CREDIT - 0.1];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };

const T = {
  wheel: C(1, 3) - 0.1,
  vote: C(3, 1),
  stamp: E(4) + 0.1,
  bigH: C(5, 1),
  signs: C(6, 0),
  bus: C(6, 3),
  song: C(6, 4),
  pants: C(6, 6),
  stop: C(7, 3),
  cross: [C(7, 4), C(7, 5) + 0.3],
  go: C(8, 0) + 0.05,
  chaos: C(9, 1),
  snail: C(10, 0),
  years: C(11, 1),
  credit: CREDIT,
};

/* -------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 34,
  tint: '#ffe2d2',
  backdrop: ['#6b79c4', '#c99bc0', '#f6b29a', '#ffd9a0'],
  envIntensity: 0.55,
  hemi: ['#c3ccff', '#8aa35a', 0.75],
  key: { color: '#ffc9a0', intensity: 2.4, position: [-9, 7, 6] },
  shadow: 14,
  // Photographed like a real miniature: a tilt-shift lens, contact shading where card meets card, soft shadows, film.
  lens: { focus: 8, aperture: 0.0022, maxblur: 0.009 },
  bloom: [0.16, 0.5, 1.0],
  ao: { radius: 0.3, thickness: 1, blend: 1 },
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.04, vignette: 0.26, aberration: 0.0015, warmth: 0.06, saturation: 1.18, contrast: 1.07 },
});
{
  // The sun coming up behind the village: a warm rim on every edge that faces it.
  const rim = new THREE.DirectionalLight('#ffb27a', 0.9);
  rim.position.set(-14, 6, -40);
  scene.add(rim);
}
scene.fog = new THREE.Fog('#f3c7b4', 60, 190);
scene.add(light.target);
const SUN = light.position.clone();
const village = buildVillage();
scene.add(village.world);

/* The cars: eight, in two queues; half driving away (dir 1, towards -z), half towards the camera. */
const cars = Array.from({ length: 8 }, (_, k) => {
  const car = buildCar(k);
  scene.add(car);
  return { car, dir: k % 2 ? -1 : 1, slot: Math.floor(k / 2), speed: 1.6 + (k % 3) * 0.25 };
});
const SPACING = 2.6;

/** The away lane is x = side * LANE (left -LANE before, right +LANE after); the toward lane the other. */
const laneX = (c, side) => (c.dir > 0 ? side * LANE : -side * LANE);

/** The changeover: queued and still, then each car swings across to the other side, and waits. */
function changeover(c, t) {
  const z = c.dir > 0 ? 2.2 - c.slot * SPACING : -9 + c.slot * SPACING;
  const stagger = c.slot * 0.18 + (c.dir > 0 ? 0 : 0.1);
  const p = smooth(prog(t, T.cross[0] + stagger, T.cross[0] + stagger + 1.4));
  const x = lerp(laneX(c, -1), laneX(c, 1), p);
  // It turns into the swing and straightens out of it.
  const heading = (c.dir > 0 ? 0 : Math.PI) - Math.sin(p * Math.PI) * 0.55 * (c.dir > 0 ? 1 : 1);
  const creep = Math.sin(p * Math.PI) * 0.35 * (c.dir > 0 ? -1 : 1);
  return [x, z + creep, heading];
}

/* The things only one shot needs. */
const props = new THREE.Group();
scene.add(props);

// The map: a card of Scandinavia standing at the roadside, Sweden keeping left, its neighbours right.
const mapCard = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.75), new THREE.MeshStandardMaterial({ roughness: 1, map: (() => {
  const c = document.createElement('canvas');
  c.width = 880; c.height = 1100;
  const g = c.getContext('2d');
  g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 880, 1100);
  g.fillStyle = '#bfe0ef'; g.fillRect(30, 30, 820, 1040);
  const land = (pts, colour) => { g.fillStyle = colour; g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.stroke(); };
  // Rough card shapes, as a child would cut them: Norway along the west and north, Sweden down the middle, Finland east.
  land([[90, 980], [140, 820], [200, 690], [270, 540], [340, 420], [420, 300], [520, 190], [640, 110], [760, 90], [800, 160], [700, 190], [600, 250], [520, 330], [450, 420], [400, 520], [330, 640], [300, 760], [280, 880], [230, 990]], '#e07a6f');
  land([[300, 1000], [290, 880], [310, 760], [370, 640], [420, 530], [470, 430], [540, 340], [610, 270], [650, 330], [600, 430], [560, 540], [520, 650], [470, 760], [430, 880], [380, 1010]], '#f2c14e');
  land([[640, 330], [690, 230], [760, 220], [800, 300], [790, 420], [800, 540], [760, 660], [700, 740], [620, 760], [600, 650], [630, 540], [610, 430]], '#7cc49a');
  g.fillStyle = '#16264d'; g.textAlign = 'center'; g.font = '800 54px Montserrat, sans-serif';
  g.fillText('NORWAY', 230, 610); g.fillText('SWEDEN', 450, 760); g.fillText('FINLAND', 715, 520);
  g.font = '800 46px Montserrat, sans-serif';
  g.fillStyle = '#1e5bb8'; g.fillText('→ RIGHT', 230, 670); g.fillText('→ RIGHT', 715, 580);
  g.fillStyle = '#d7263d'; g.fillText('← LEFT', 450, 820);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
})() }));
const mapBoard = new THREE.Group();
const backing = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.85, 0.04), card('#7a5233'));
backing.position.z = -0.03;
mapBoard.add(mapCard, backing);
mapBoard.position.set(0, 1.55, -1);
mapBoard.scale.setScalar(0.75);
props.add(mapBoard);

// The ballot box, and the votes fluttering into it: NEJ, NEJ, NEJ.
const ballot = new THREE.Group();
{
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.6), card('#2f6fb3'));
  box.position.y = 0.35;
  box.castShadow = true;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.65), card('#244f80'));
  lid.position.y = 0.73;
  const label = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.22), new THREE.MeshStandardMaterial({ roughness: 1, map: lettering(600, 220, '#fbf3df', [['VOTE 1955', 90, '#16264d']], 18) }));
  label.position.set(0, 0.42, 0.302);
  ballot.add(box, lid, label);
  ballot.position.set(0, 0, 0);
  props.add(ballot);
}
const papers = Array.from({ length: 9 }, (_, k) => {
  const p = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide, map: lettering(240, 150, '#ffffff', [[k % 6 === 5 ? 'JA' : 'NEJ', 74, k % 6 === 5 ? '#2f8a4a' : '#d7263d']], 6) }));
  p.castShadow = true;
  props.add(p);
  return p;
});

// The big H, a yellow letter on a blue card disc, risen up on the road.
const bigH = new THREE.Group();
{
  const disc = cutout(new THREE.Shape().absarc(0, 0, 0.9, 0, TAU), '#1e5bb8', 0.06);
  const hShape = new THREE.Shape([[-0.42, -0.5], [-0.2, -0.5], [-0.2, -0.1], [0.2, -0.1], [0.2, -0.5], [0.42, -0.5], [0.42, 0.5], [0.2, 0.5], [0.2, 0.12], [-0.2, 0.12], [-0.2, 0.5], [-0.42, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  const letter = cutout(hShape, '#ffd21f', 0.08);
  letter.position.z = 0.07;
  bigH.add(disc, letter);
  bigH.position.set(0, 1.4, -2.2);
  props.add(bigH);
}

// A bus with doors on both sides, as 8,000 were rebuilt.
const bus = new THREE.Group();
{
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.8, 3.0, 4, 0.12), card('#e8b23c'));
  body.position.y = 0.55;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.25, 3.02), card('#fbf3df'));
  stripe.position.y = 0.72;
  const glass = new THREE.MeshStandardMaterial({ color: '#9fb6c9', roughness: 0.3 });
  bus.add(body, stripe);
  for (const sx of [-1, 1]) {
    for (let z = -1.1; z <= 1.1; z += 0.45) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.34), glass); w.position.set(sx * 0.462, 0.75, z); bus.add(w); }
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.55, 0.36), card('#3f9a73'));
    door.position.set(sx * 0.46, 0.45, -1.15);
    bus.add(door);
    for (const z of [-1, 0.9]) { const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 18).rotateZ(Math.PI / 2), card('#1d1d1f')); wheel.position.set(sx * 0.42, 0.15, z); bus.add(wheel); }
  }
  bus.traverse((o) => { o.castShadow = true; });
  props.add(bus);
}

// A washing line between two birches: the Dagen H underwear, pegged out to dry.
const washing = new THREE.Group();
{
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 2.4, 6).rotateZ(Math.PI / 2), card('#f6f1e6'));
  line.position.y = 1.5;
  washing.add(line);
  for (let k = 0; k < 3; k++) {
    const pants = new THREE.Shape();
    pants.moveTo(-0.22, 0); pants.lineTo(0.22, 0); pants.lineTo(0.22, -0.12); pants.quadraticCurveTo(0.12, -0.14, 0.06, -0.3); pants.lineTo(-0.06, -0.3); pants.quadraticCurveTo(-0.12, -0.14, -0.22, -0.12);
    const m = cutout(pants, ['#7cc0ef', '#ffffff', '#f6b3c8'][k], 0.02);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshStandardMaterial({ transparent: true, roughness: 1, map: lettering(160, 160, null, [['H', 140, '#ffd21f']]) }));
    h.position.set(0, -0.11, 0.012);
    const piece = new THREE.Group();
    piece.add(m, h);
    piece.position.set(-0.7 + k * 0.7, 1.5, 0);
    washing.add(piece);
  }
  washing.position.set(0, 0, -1);
  props.add(washing);
}

// A paper snail, overtaking.
const snail = new THREE.Group();
{
  const shell = new THREE.Shape();
  for (let a = 0; a <= 40; a++) { const t = (a / 40) * TAU * 1.6, r = 0.02 + t * 0.016; shell.lineTo(Math.cos(t) * r, Math.sin(t) * r); }
  shell.lineTo(0, 0);
  const s = cutout(new THREE.Shape().absarc(0, 0, 0.12, 0, TAU), '#d99a4e', 0.08);
  const swirl = new THREE.Mesh(new THREE.ShapeGeometry(shell), card('#8a5a2b'));
  swirl.position.z = 0.045;
  const foot = cutout(roundRect(0.36, 0.07, 0.035), '#b7c47a', 0.06);
  foot.position.set(0.04, -0.11, 0);
  const eyes = [0.14, 0.18].map((x, i) => { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6), card('#b7c47a')); st.position.set(x, -0.03 + i * 0.01, 0); st.rotation.z = -0.3; const b = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), card('#1d1d1f')); b.position.set(x + 0.015, 0.02 + i * 0.01, 0); return [st, b]; }).flat();
  snail.add(s, swirl, foot, ...eyes);
  // Its head (+x) towards -z, the way the traffic on this side goes.
  snail.rotation.y = Math.PI / 2;
  snail.scale.setScalar(1.5);
  props.add(snail);
}

// Music notes cut from card, floating up from the drivers while the song plays.
const notes = Array.from({ length: 10 }, (_, k) => {
  const n = new THREE.Shape();
  n.absellipse(0, 0, 0.07, 0.05, 0, Math.PI * 2, false, 0.4);
  const head = cutout(n, ['#16264d', '#d7263d', '#1e5bb8'][k % 3], 0.02);
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.2, 0.02), card(['#16264d', '#d7263d', '#1e5bb8'][k % 3]));
  stem.position.set(0.06, 0.1, 0);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.02), card(['#16264d', '#d7263d', '#1e5bb8'][k % 3]));
  flag.position.set(0.09, 0.19, 0);
  flag.rotation.z = -0.5;
  const g = new THREE.Group();
  g.add(head, stem, flag);
  props.add(g);
  return g;
});

// The mascot, for the post-credit beat.
const earth = buildMascot();
earth.scale.setScalar(1.3);
props.add(earth);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const YELLOW = '#ffd21f', RED = '#ff6f61', BLUE = '#8fc3ff', GREEN = '#7ee2a8';
const showCaption = captions(LINES, shown, clock, { colours: [YELLOW, RED, BLUE, RED, RED, YELLOW, YELLOW, YELLOW, GREEN, RED, GREEN, YELLOW], top: 1210, skip: [0] });

// The hook as a headline from the first frame, so whichever early frame an app offers as the cover, it says it.
const headline = el({ left: '117px', right: '117px', top: '270px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '112px', lineHeight: '1.04', textTransform: 'uppercase', letterSpacing: '-.01em' });
// Three lines in three sizes, so the longest still fits the 846px every phone shows.
const HEADLINE = `<span style="font-size:128px">Sweden</span><br><span style="font-size:84px">switched sides</span><br><span style="font-size:116px;color:${YELLOW}">overnight</span> <span style="font-size:92px">🚗</span>`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '28px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.45)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);

/** A card of paper with words, slightly askew, as if pinned up: the craft look of the overlays. */
const paperCard = (style, html) => el({ padding: '18px 34px 22px', borderRadius: '14px', background: '#fbf3df', color: '#16264d', fontFamily: FONT, fontWeight: '800', boxShadow: '0 12px 28px rgba(40,20,10,.35)', opacity: '0', whiteSpace: 'nowrap', ...style }, over, html);
const chip = paperCard({ left: '50%', top: '262px', fontSize: '50px', maxWidth: '800px', whiteSpace: 'normal', textAlign: 'center', lineHeight: '1.2', transform: 'translateX(-50%) rotate(-2deg)' }, '');
const stampCard = paperCard({ left: '170px', top: '330px', width: '740px', fontSize: '50px', whiteSpace: 'normal', textAlign: 'center', lineHeight: '1.25' }, 'REFERENDUM 1955<br><span style="font-size:96px;color:#d7263d">83% NO</span>');
const stamp = el({ left: '210px', top: '600px', width: '660px', textAlign: 'center', font: `800 86px ${FONT}`, color: '#1e5bb8', border: '12px solid #1e5bb8', borderRadius: '22px', padding: '4px 0 10px', transform: 'rotate(-10deg)', opacity: '0', background: 'rgba(251,243,223,.85)' }, over, 'DOING IT ANYWAY');
const calendar = paperCard({ left: '50%', top: '290px', fontSize: '130px', transform: 'translateX(-50%) rotate(2deg)' }, '1967');
const credit = el({ left: '120px', right: '120px', top: '330px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', opacity: '0' });
el({ position: 'relative', fontSize: '96px', color: '#16131f', webkitTextStroke: '24px #16131f' }, credit, 'WHICH SIDE<br>AGAIN? 😅');
el({ left: '0', right: '0', top: '0', fontSize: '96px', color: '#fff' }, credit, 'WHICH SIDE<br>AGAIN? 😅');
// An arrow on the picture, pointing at the steering wheel.
const pointer = el({ left: '0', top: '0', fontFamily: FONT, fontWeight: '800', fontSize: '54px', color: '#16264d', background: '#fbf3df', padding: '10px 26px 14px', borderRadius: '40px', boxShadow: '0 10px 24px rgba(40,20,10,.35)', whiteSpace: 'nowrap', opacity: '0' }, over, '⬅ wheel on the left!');
const P = new THREE.Vector3();
function onPage(object) {
  camera.updateMatrixWorld();
  object.getWorldPosition(P).project(camera);
  return [(P.x * 0.5 + 0.5) * 1080, (-P.y * 0.5 + 0.5) * 1920];
}
const tagline = paperCard({ left: '50%', top: '1225px', fontSize: '46px', transform: 'translateX(-50%) rotate(-1.5deg)' }, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34], t = 0) {
  camera.position.set(px + Math.sin(t * 0.6) * 0.03, py + Math.sin(t * 0.8 + 1) * 0.02, pz);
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
const STREET = [1.0, 2.3, 7.4, -0.1, 0.2, -6, 34];

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // Engines idling under every street shot, a horn now and then.
  for (const [a, b] of [[0, CUT[2]], [CUT[7], CUT[9]], [CUT[10], CUT[12]]]) for (let at = a; at < b - 0.3; at += 1.6) say(at, 'engine', 0.09, { dur: 1.7 });
  say(0.9, 'honk', 0.14, { pitch: 1.1 });
  say(T.wheel, 'rustle', 0.16, { dur: 0.35 });
  say(CUT[2], 'rustle', 0.2, { dur: 0.5 });
  for (let k = 0; k < 9; k++) say(T.vote - 0.6 + k * 0.17, 'rustle', 0.08, { dur: 0.15 });
  say(T.stamp, 'thud', 0.55, { pitch: 0.9 });
  say(T.stamp, 'slap', 0.34);
  say(T.stamp + 0.35, 'boing', 0.26, { pitch: 1.2 });
  say(T.bigH - 0.2, 'whoosh', 0.14, { dur: 0.5 });
  [783.99, 1046.5].forEach((pitch, k) => say(T.bigH + 0.25 + k * 0.08, 'chime', 0.12, { pitch }));
  for (let k = 0; k < 3; k++) say(T.signs + 0.1 + k * 0.22, 'click', 0.12, { pitch: 0.8 });
  say(T.bus, 'engine', 0.14, { dur: 1.6, pitch: 1.4 });
  [523.25, 659.25, 783.99, 659.25, 523.25].forEach((pitch, k) => say(T.song + k * 0.22, 'mallet', 0.12, { pitch }));
  say(T.pants - 0.1, 'rustle', 0.14, { dur: 0.6 });
  // Ten to five: a station clock ticks, the engines die away one by one, then cross and wait.
  for (let k = 0; k < 8; k++) say(CUT[7] + 0.2 + k, 'tick', 0.1);
  for (let k = 0; k < 6; k++) say(T.cross[0] + k * 0.22, 'engine', 0.1, { dur: 1.3, pitch: 1.3 });
  // The clock strikes five in the breath before she says so; the horns wait for the end of the line.
  say(C(8, 0) - 0.22, 'chime', 0.3, { pitch: 1046.5 });
  for (let k = 0; k < 5; k++) say(T.go + 0.3 + k * 0.12, 'engine', 0.12, { dur: 1.5, pitch: 1.6 });
  say(E(8) + 0.1, 'honk', 0.2, { pitch: 1.0 });
  say(E(8) + 0.35, 'honk', 0.16, { pitch: 1.2 });
  // The chaos everyone feared: horns, a boing, kept for the pause after the word.
  say(E(9) + 0.05, 'honk', 0.22, { pitch: 0.9 });
  say(E(9) + 0.2, 'honk', 0.18, { pitch: 1.3 });
  say(E(9) + 0.3, 'boing', 0.24);
  // Careful: tiny pops as the snail goes past.
  say(T.snail + 1.2, 'pop', 0.12, { pitch: 1.5 });
  // Two years: pages turning, then a relaxed horn toot.
  say(T.years, 'rustle', 0.16, { dur: 0.4 });
  say(T.years + 0.5, 'rustle', 0.16, { dur: 0.4 });
  // The post-credit beat.
  say(T.credit, 'whoosh', 0.16, { dur: 0.45 });
  say(T.credit + 0.25, 'boing', 0.26, { pitch: 1.3 });
  sounds.push(...follow.sounds(FOLLOW_AT));
}

/* ------------------------------------------------------------------ render --- */

function placeCars(t, mode) {
  cars.forEach((c) => {
    let x, z, h;
    if (mode === 'left' || mode === 'right' || mode === 'slow' || mode === 'easy') {
      const side = mode === 'left' ? -1 : 1, speed = mode === 'slow' ? 0.18 : mode === 'easy' ? 1.3 : 1;
      const span = 30, along = (((c.slot * 7.3 + (c.dir > 0 ? 0 : 3.4) + c.speed * speed * t) % span) + span) % span;
      x = laneX(c, side); z = c.dir > 0 ? 7 - along : -23 + along; h = c.dir > 0 ? 0 : Math.PI;
    } else if (mode === 'changeover' || mode === 'hook') {
      // In the hook the swap plays while the headline is read, so the first second already moves.
      [x, z, h] = changeover(c, mode === 'hook' ? T.cross[0] - 0.3 + t * 0.8 : t);
    } else if (mode === 'go') {
      const [x0, z0] = changeover(c, T.cross[1] + 3);
      const away = c.dir > 0 ? -1 : 1, run = Math.max(0, t - T.go - c.slot * 0.12);
      x = x0; z = z0 + away * 1.4 * run * run * 0.5 * (run < 2 ? 1 : 1); h = c.dir > 0 ? 0 : Math.PI;
    } else if (mode === 'chaos') {
      const a = t * (1.2 + c.slot * 0.2) + c.slot * 1.3 + (c.dir > 0 ? 0 : Math.PI);
      x = Math.cos(a) * (0.6 + c.slot * 0.35); z = -2 + Math.sin(a) * (0.6 + c.slot * 0.35); h = -a + (c.slot % 2 ? 0.4 : -0.3) + Math.sin(t * 7 + c.slot) * 0.2;
    }
    c.car.position.set(x, 0, z);
    c.car.rotation.y = h;
    // The swap reads only with one queue: in the hook and the changeover, just the cars driving away from us.
    if (['hook', 'changeover', 'go'].includes(mode) && c.dir < 0) c.car.visible = false;
    c.car.userData.roof.visible = true;
    const d = c.car.userData.driver;
    // Drivers lean right over the wheel when they are being careful.
    if (d) { d.rotation.x = mode === 'slow' ? -0.35 : 0; d.position.z = mode === 'slow' ? -0.12 : -0.05; }
  });
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // Props are each shown only in their own shot.
  mapBoard.visible = shot === 2;
  ballot.visible = shot === 3;
  papers.forEach((p) => { p.visible = shot === 3; });
  bigH.visible = shot === 5;
  bus.visible = shot === 6 && t >= T.bus - 0.12 && t < T.song - 0.12;
  washing.visible = shot === 6 && t >= T.pants - 0.12;
  snail.visible = shot === 10;
  notes.forEach((n) => { n.visible = shot === 6 && t >= T.song - 0.12 && t < T.pants - 0.12; });
  earth.visible = shot === 12;
  village.clock.visible = true;
  cars.forEach((c) => { c.car.visible = ![2, 3, 4, 5].includes(shot) && !(shot === 6 && t >= T.bus - 0.12 && t < T.song - 0.12) && shot !== 12; });

  // The clock: ten to five through the changeover, then five.
  const minute = shot === 7 ? 50 + Math.min(9, (t - CUT[7]) * 1.1) : shot === 8 ? 60 : 50;
  village.clock.set(minute >= 60 ? 5 : 4, minute >= 60 ? 0 : Math.floor(minute), (minute % 1) * 60);
  // The signs turn over as the montage begins, and stay turned after.
  village.signs.forEach((s, k) => s.flip(shot >= 6 ? smooth(prog(t, T.signs + k * 0.22, T.signs + k * 0.22 + 0.35)) : 0));

  let view = STREET;
  if (shot === 0) { placeCars(t, 'hook'); view = mix([1.4, 2.6, 6.8, 0, 0.2, -5, 36], [1.2, 2.4, 6.2, 0, 0.2, -5, 35], prog(t, 0, CUT[1])); frameLight(0, -1, 10); }
  else if (shot === 1) {
    placeCars(t, 'left');
    view = t < T.wheel ? mix([1.0, 2.2, 7.8, -0.2, 0.25, -6, 34], [0.9, 2.0, 7.0, -0.2, 0.25, -6, 34], prog(t, CUT[1], T.wheel))
      : [0.9, 6.6, 6.2 - (t - T.wheel) * 0.3, -0.4, 0.1, 1.6 - (t - T.wheel) * 0.35, 28];
    // From above, one car with its roof off: the wheel on the left, next to the verge.
    const show = cars[0];
    // It keeps rolling, slowly, so the picture never stands still.
    show.car.userData.wheel.scale.setScalar(t >= T.wheel ? 1.7 : 1);
    if (t >= T.wheel) { show.car.position.set(-LANE, 0, 2.0 - (t - T.wheel) * 0.35); show.car.rotation.y = 0; show.car.userData.roof.visible = false; cars.forEach((c, k) => { if (k) c.car.visible = Math.abs(c.car.position.z - 2) > 2.2; }); }
    frameLight(0, 0, 10);
  } else if (shot === 2) {
    // Easing in on the map as it sways a little on its post.
    mapBoard.rotation.set(Math.sin(t * 1.6) * 0.03, Math.sin(t * 1.1) * 0.08, Math.sin(t * 1.3) * 0.02);
    view = mix([0.1, 1.6, 5.9, 0, 1.5, -1, 34], [0.05, 1.55, 5.45, 0, 1.5, -1, 34], smooth(prog(t, CUT[2], CUT[3])));
    frameLight(0, -1, 4);
  }
  else if (shot === 3) {
    view = [0.25, 1.55, 3.9, 0, 0.55, 0, 34];
    papers.forEach((p, k) => {
      const at = T.vote - 0.6 + k * 0.17, u = clamp((t - at) / 0.9);
      p.position.set(lerp((k % 3 - 1) * 0.9, 0, u), lerp(1.8 + (k % 2) * 0.4, 0.78, u * u), lerp(0.4, 0, u));
      // Fluttering, but always more or less facing the camera, so NEJ reads the right way round.
      p.rotation.set(Math.sin(t * 3 + k) * 0.5 * (1 - u), Math.sin(t * 2 + k) * 0.6, Math.sin(t * 2.3 + k) * 0.4 * (1 - u));
      p.visible = u < 1 && t > at;
    });
    // The box gulps each vote down.
    const gulp = papers.reduce((sum, _, k) => { const d = t - (T.vote - 0.6 + k * 0.17 + 0.9); return sum + (d > 0 ? Math.exp(-d * 9) * Math.sin(d * 30) : 0); }, 0);
    ballot.scale.set(1 + gulp * 0.04, 1 - gulp * 0.06, 1 + gulp * 0.04);
    frameLight(0, 0, 3);
  } else if (shot === 4) { view = mix([0.3, 1.2, 3.4, 0, 0.6, -2, 34], [0.25, 1.15, 3.0, 0, 0.6, -2, 34], prog(t, CUT[4], CUT[5])); frameLight(0, -1, 5); }
  else if (shot === 5) {
    const rise = eBack(prog(t, CUT[5] + 0.05, CUT[5] + 0.6));
    bigH.position.y = lerp(-1.2, 1.35, rise);
    bigH.rotation.y = Math.sin(t * 1.5) * 0.2;
    view = [0.2, 1.4, 5.2, 0, 1.3, -2.2, 34];
    frameLight(0, -2, 4);
  } else if (shot === 6) {
    if (t < T.bus - 0.12) { placeCars(t, 'right'); view = [-1.2, 1.7, 0.4, ROAD / 2 + 0.6, 1.25, -6, 32]; frameLight(1, -5, 6); }
    else if (t < T.song - 0.12) {
      // The bus, side on, its doors on the right now as well as the left.
      bus.position.set(LANE, 0, lerp(3, -1.2, smooth(prog(t, T.bus - 0.12, T.song))));
      // From the middle of the road, the bus coming past on the right, its new right-hand door towards us.
      view = [-0.7, 1.35, 4.4, LANE, 0.55, -0.4, 34];
      frameLight(0, 0, 4);
    } else if (t < T.pants - 0.12) {
      placeCars(t, 'right');
      // Notes rising from the cars, as if every driver were singing it.
      notes.forEach((n, k) => {
        const c = cars[k % cars.length].car, u = ((t - T.song) * 0.7 + k * 0.17) % 1;
        n.visible = c.visible;
        n.position.set(c.position.x + Math.sin(u * 6 + k) * 0.25, 0.8 + u * 1.6, c.position.z);
        n.rotation.z = Math.sin(u * 5 + k) * 0.4;
        n.scale.setScalar(1.6 * Math.sin(Math.PI * u));
      });
      view = mix([0.4, 1.6, 6.5, 0, 0.6, -4, 34], [0.3, 1.5, 6.0, 0, 0.6, -4, 34], prog(t, T.song, T.pants));
      frameLight(0, 0, 8);
    } else {
      washing.children.slice(1).forEach((p, k) => { p.rotation.z = Math.sin(t * 2.2 + k) * 0.12; p.rotation.y = Math.sin(t * 1.4 + k) * 0.3; });
      view = [0.1, 1.45, 1.6, 0, 1.36, -1, 32];
      frameLight(0, -1, 3);
    }
  } else if (shot === 7) {
    placeCars(t, 'changeover');
    view = t < T.stop ? mix([ROAD / 2 - 0.2, 2.05, -0.1, ROAD / 2 + 0.55, 2.2, -3.2, 30], [ROAD / 2 - 0.12, 2.08, -0.35, ROAD / 2 + 0.55, 2.22, -3.2, 30], smooth(prog(t, CUT[7], T.stop))) : mix([0.9, 3.4, 6.6, 0, 0.1, -3.5, 36], [0.7, 3.2, 6.0, 0, 0.1, -3.5, 36], prog(t, T.stop, CUT[8]));
    frameLight(0, -2, 10);
  } else if (shot === 8) {
    placeCars(t, t < T.go ? 'changeover' : 'go');
    view = t < T.go + 0.4 ? [ROAD / 2 - 0.2, 2.05, -0.1, ROAD / 2 + 0.55, 2.2, -3.2, 30] : [0.9, 3.0, 6.0, 0, 0.1, -3.5, 36];
    frameLight(0, -2, 10);
  } else if (shot === 9) { placeCars(t, 'chaos'); view = [0.2, 4.6, 4.4, 0, 0, -2, 36]; frameLight(0, -2, 6); }
  else if (shot === 10) {
    placeCars(t, 'slow');
    // The snail on the white line between the two crawling lanes, filmed from the pavement above the car roofs and
    // travelling with it: a paper cut-out reads only side on, and the cars beside it fall slowly behind.
    const sz = lerp(3.8, 0.4, prog(t, CUT[10], CUT[11])), held = t - CUT[10];
    snail.position.set(0, 0.2, sz);
    // Two crawling cars right beside it, one in each lane, slower than the snail, so they drop back as it goes.
    cars.forEach((c, k) => { c.car.visible = k < 2; });
    cars[0].car.position.set(LANE, 0, sz + 0.55 + held * 0.16);
    cars[0].car.rotation.y = 0;
    cars[1].car.position.set(-LANE, 0, sz - 0.9 + held * 0.05);
    cars[1].car.rotation.y = Math.PI;
    view = [ROAD / 2 + 0.75, 2.25, sz + 0.9, -0.05, 0.25, sz - 0.05, 38];
    frameLight(0.5, 2, 5);
  } else if (shot === 11) { placeCars(t, 'easy'); view = STREET; frameLight(0, -2, 10); }
  else {
    // The post-credit beat: the Earth on the road, looking one way, then the other.
    const pop = eBack(prog(t, T.credit, T.credit + 0.35));
    // Smaller and higher than the rest of the story's props, so the tagline and the follow button sit under its grin.
    earth.position.set(0, 0.75 * pop + 0.27, 1.2);
    earth.scale.setScalar(Math.max(0.01, pop * 0.8));
    earth.pose(t, { look: Math.sin((t - T.credit) * 3.2) > 0 ? -1 : 1, bounce: 0.3 });
    view = [0, 1.15, 5.6, 0, 0.95, 1.2, 34];
    frameLight(0, 1, 4);
  }
  aim(view, t);

  /* The overlays. */
  headline.style.opacity = String(shot === 0 ? 1 - smooth(prog(t, CUT[1] - 0.25, CUT[1])) : 0);
  const showChip = (text, from) => { chip.innerHTML = text; chip.style.opacity = String(clamp(prog(t, from - 0.1, from + 0.1))); };
  chip.style.opacity = '0';
  if (shot === 1 && t >= T.wheel) showChip('9 in 10 cars: wheel on the left 🚗', T.wheel + 0.2);
  const pointed = shot === 1 && t >= T.wheel + 0.35;
  pointer.style.opacity = pointed ? String(clamp(prog(t, T.wheel + 0.35, T.wheel + 0.5))) : '0';
  if (pointed) { const [px, py] = onPage(cars[0].car.userData.wheel); pointer.style.transform = `translate(${px + 40}px, ${py - 40}px) scale(${eBack(prog(t, T.wheel + 0.35, T.wheel + 0.6))})`; pointer.style.transformOrigin = '0 50%'; }
  if (shot === 3) showChip(`🗳️ ${Math.round(83 * smooth(prog(t, T.vote, T.vote + 0.9)))}% said NO`, T.vote);
  if (shot === 5) showChip('H = Högertrafik ➜ right-hand traffic', T.bigH + 0.4);
  if (shot === 6 && t < T.bus - 0.12) showChip(`🪧 ${Math.round(350000 * smooth(prog(t, T.signs, T.signs + 1.2))).toLocaleString('en-GB')} signs`, T.signs);
  if (shot === 6 && t >= T.bus - 0.12 && t < T.song - 0.12) showChip('🚌 8,000 buses rebuilt', T.bus);
  if (shot === 6 && t >= T.song - 0.12 && t < T.pants - 0.12) showChip('🎵 “Keep to the right, Svensson”', T.song);
  if (shot === 10) showChip('Crashes ⬇️', C(10, 1));
  stampCard.style.opacity = String(shot === 4 ? clamp(prog(t, CUT[4], CUT[4] + 0.2)) : 0);
  const st = prog(t, T.stamp - 0.12, T.stamp);
  stamp.style.opacity = String(shot === 4 && st > 0 ? 1 : 0);
  stamp.style.transform = `rotate(-10deg) scale(${lerp(2.2, 1, st * st)})`;
  calendar.style.opacity = String(shot === 11 ? clamp(prog(t, CUT[11], CUT[11] + 0.2)) : 0);
  calendar.innerHTML = t > T.years + 0.5 ? '1969' : t > T.years ? '1968' : '1967';
  credit.style.opacity = String(shot === 12 ? clamp(prog(t, T.credit + 0.2, T.credit + 0.4)) : 0);
  tagline.style.opacity = String(shot === 12 ? clamp(prog(t, T.credit + 0.5, T.credit + 0.7)) : 0);
  follow.update(t, shot === 12 ? FOLLOW_AT : Infinity);
  showCaption(t);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  // A café trio, bossa and nylon guitar: the sixties, early on a Sunday.
  music: { mood: 'cafe', seed: 1967, scenes: [{ start: 0, end: CUT[1], kind: 'hero' }, { start: CUT[1], end: CUT[7], kind: 'device' }, { start: CUT[7], end: T.go, kind: 'statement' }, { start: T.go, end: CUT[12], kind: 'device' }, { start: CUT[12], end: DURATION, kind: 'end' }], drops: [T.go] },
  info: { duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, Array.isArray(v) ? v.map((x) => +x.toFixed(2)) : +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
