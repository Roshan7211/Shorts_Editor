/*
 * Bodge builds a road sweeper: Watch It Change #3, made to what the scissor lift taught (review of 2 Nov 2026):
 * - the build is a contraption nobody has seen: the original broom stays at the front, every other part is a home-made
 *   everyday thing, and only the words name the real machine;
 * - a plain, muted background (dark drive, lawn, fence, one tree, sky) so only Bodge, the leaves and the build are bright;
 * - a darker, contrastier picture than the pale kitchen;
 * - the camera close, the build and Bodge filling most of the frame, a new angle on every phrase (about every 2 s), one
 *   wide shot, for "We've invented the road sweeper";
 * - captions back, as the reference shows them;
 * - frame 0 is the problem, close: sweeping while the leaves keep falling.
 *
 * Lines (script.js): 0-3 sweeping with the broom, then the wider broom and the heavy pile; 4-9 the cart builds round it
 * on the flat (pallet, vacuum and bin, spinning broom, dust, water, too heavy); 10-13 the slope (wheels, rolling back,
 * engine, running); 14-19 riding it along the top (seat, spray, greenhouse and bin lid, gnome, finally, the reveal);
 * 20-22 emptying the bin, the drive covered again, "We'll need a broom."
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { SEAT_Y, buildBroom, buildCart, buildDrops, buildFlyingLeaves, buildGarden, buildGnome, buildPathLeaves, buildPile, buildPuffs, buildSparkle, buildSweat, ground, slope } from './world.js';
import { buildBodge } from './bodge.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.25) => clamp(prog(t, a, a + d));
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.46, pauses: { 1: 0.1, 2: 0.15, 4: 0.15, 6: 0.15, 10: 0.2, 11: 0.1, 12: 0.15, 16: 0.15, 17: 0.15, 19: 0.35, 20: 0.2 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 1.3;
const DURATION = Math.ceil(END * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i > LAST ? END : C(i, k) - 0.05);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 40, tint: '#f4f0e8', backdrop: ['#9fb2c2', '#d6dde0'], envIntensity: 0.5, hemi: ['#dfe8f0', '#5a6a48', 0.55],
  key: { color: '#ffe8c8', intensity: 2.3, position: [2, 4, 3] }, shadow: 3,
  lens: { focus: 2, aperture: 0.00008, maxblur: 0.002 }, bloom: [0.06, 0.3, 2.4], ao: null,
  film: { grain: 0.025, vignette: 0.26, aberration: 0.0006, warmth: 0.03, saturation: 1.2, contrast: 1.16 }, softShadows: true,
});
// No ambient occlusion: its depth pass took the soft dust and smoke sprites for solid cards and blacked out the
// frame behind them. The reference's flat light needs none.
// Darker than the kitchen (its mean brightness was 191 against the reference's 123).
renderer.toneMappingExposure = 0.84;
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const SKY = makeSky(renderer, { elevation: 28, azimuth: 200, turbidity: 3.5, rayleigh: 1.4, mie: 0.004, cover: 0.55, seed: 21 });
scene.background = SKY.background; scene.environment = SKY.environment; scene.environmentIntensity = 0.35; scene.backgroundIntensity = 0.42;
scene.fog = new THREE.Fog('#b8c4cc', 6, 16);
// A low autumn sun from the front left, behind the camera: faces lit, long shadows back towards the fence.
const SUN = V(-1.6, 3.0, 3.2);

/* ---------------------------------------------------------------- the world --- */

scene.add(buildGarden());
const leaves = buildPathLeaves(); scene.add(leaves);
const pile = buildPile(); scene.add(pile);
const flying = buildFlyingLeaves(); scene.add(flying);
const broom = buildBroom(); scene.add(broom);
const cart = buildCart(); scene.add(cart);
const drill = cart.drill; scene.add(drill);
const gnome = buildGnome(); scene.add(gnome);
const bodge = buildBodge(); scene.add(bodge);
const dust = buildPuffs(36, '#c8bca8'); scene.add(dust);
const smoke = buildPuffs(14, '#8a8a8a'); scene.add(smoke);
const drops = buildDrops(90); scene.add(drops);
const sparkle = buildSparkle(); scene.add(sparkle);
const sweat = buildSweat(); bodge.head.add(sweat);
const GNOME_AT = V(3.35, 0, 0.12);

/* --------------------------------------------------------------- where it is --- */

// x of the broom's head along the drive, over the film (see the header for what happens where).
const HEAD = [
  [0, -1.72], [at(3) + 0.1, -1.72], [at(3, 1) - 0.1, -1.22], [at(5) + 0.2, -1.22], [at(6) - 0.1, -0.9], [at(7, 1) - 0.1, -0.35],
  [at(10) + 0.5, -0.35], [at(11) - 0.05, 1.0], [at(11) + 1.1, -0.55], [at(13) + 0.1, -0.55], [at(14) - 0.05, 2.1],
  [at(17) + 0.1, 2.75], [at(17) + 1.0, 3.45], [at(19), 3.95], [END + 1, 3.95],
];
function headX(t) {
  let n = 0; while (n + 1 < HEAD.length && HEAD[n + 1][0] <= t) n++;
  if (n + 1 >= HEAD.length) return HEAD[n][1];
  const [a, x0] = HEAD[n], [b, x1] = HEAD[n + 1];
  let p = clamp((t - a) / (b - a));
  // Rolling back down the drive: it gathers speed. Everything else eases.
  p = a === at(11) - 0.05 ? p * p : smooth(p);
  return lerp(x0, x1, p);
}
/** How far along it has swept (the furthest the head has been since sweeping began), for the leaves left behind. */
function sweptTo(t) { if (t < at(3) + 0.1) return -9; let m = -9; for (let s = at(3) + 0.1; s <= t; s += 0.1) m = Math.max(m, headX(s)); return Math.max(m, headX(t)); }

/* ------------------------------------------------------------- the people --- */

const arm = (k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = bodge.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };
function walk(t, rate = 1.8, amount = 0.45, swing = true) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  bodge.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  if (swing) bodge.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.8 : -a * 0.8; });
  bodge.body.position.y = 0.15 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.015;
}
const sit = () => bodge.legs.forEach((l) => { l.rotation.x = -1.45; });
const push = (lean = 0.25) => { arm(0, 1.35, 0.15, 0.25); arm(1, 1.35, 0.15, 0.25); bodge.body.rotation.x = lean; };

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40]) {
  camera.position.set(px, Math.max(py, ground(px) + 0.06), Math.max(pz, -0.55));
  look.set(lx, ly, lz); camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** An orbit shot of `tg`, `dist` away, `h` above it, at azimuth `az` (0 from +z, positive towards +x, the way it
 * drives), looking at `ly` above it; over the beat it swings by `swing`, pushes in by `push` and rises a little. */
function orbit(tg, u, { dist = 1.6, h = 0.45, az = 0.6, swing = 0.18, push = 0.06, ly = 0.3, fov = 40, fit = null } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e;
  let d = dist * (1 - push * e);
  // `fit`: the half-length (along x) and half-depth (along z) of what must be in shot. The upright frame is narrow, so
  // from a side-on angle the camera backs off until all of it fits, with a margin: nothing is ever cut at the edges.
  if (fit) { const halfW = fit[0] * Math.abs(Math.cos(a)) + fit[1] * Math.abs(Math.sin(a)) + 0.06; d = Math.max(d, halfW / (Math.tan((fov * Math.PI) / 360) * (1080 / 1920))); }
  return [tg.x + Math.sin(a) * d, tg.y + h + 0.06 * e, tg.z + Math.cos(a) * d, tg.x, tg.y + ly, tg.z, fov];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
const problem = (t) => { say(t, 'thud', 0.13, { pitch: 0.55 }); say(t + 0.01, 'clack', 0.05, { pitch: 0.45 }); };
const fix = (t) => { say(t, 'pop', 0.1, { pitch: 0.9 }); say(t + 0.05, 'chime', 0.04, { pitch: 1568 }); };
const sweep = (t, n, gap = 0.4) => { for (let k = 0; k < n; k++) say(t + k * gap, 'scrape', 0.05, { dur: 0.3 }); };
{
  sweep(0.1, 5, 0.45); for (let k = 0; k < 6; k++) say(0.3 + k * 0.38, 'rustle', 0.05, { dur: 0.3 });
  say(at(0, 1) + 0.4, 'boing', 0.05, { pitch: 1.6 });
  say(at(1) + 0.15, 'clack', 0.09, { pitch: 0.5 }); for (let k = 0; k < 3; k++) say(at(1) + 0.45 + k * 0.09, 'click', 0.05, { pitch: 0.7 });
  fix(at(2) + 0.3); say(at(2) + 0.45, 'whoosh', 0.04, { dur: 0.35 }); for (let k = 0; k < 4; k++) say(at(2) + 0.7 + k * 0.08, 'snip', 0.05);
  say(at(3) + 0.15, 'scrape', 0.08, { dur: 1.2 }); say(at(3) + 0.2, 'rustle', 0.07, { dur: 1.2 });
  problem(at(3, 1) + 0.1); say(at(3, 1) + 0.2, 'creak', 0.06, { dur: 0.9, pitch: 0.7 });
  fix(at(4) + 0.25); say(at(4) + 0.35, 'thud', 0.09, { pitch: 1.0 }); fix(at(4, 1) + 0.05); say(at(4, 1) + 0.3, 'clack', 0.08, { pitch: 0.6 });
  say(at(4, 1) + 0.6, 'whine', 0.03, { dur: 0.6, pitch: 1.5 });
  say(at(5) + 0.1, 'scrape', 0.07, { dur: 0.8 }); problem(at(5, 1) + 0.05); say(at(5, 1) + 0.3, 'deflate', 0.025, { dur: 0.5 });
  fix(at(6) + 0.3); say(at(6) + 0.55, 'whine', 0.04, { dur: 0.9, pitch: 1.3 }); for (let k = 0; k < 8; k++) say(at(6, 1) + k * 0.11, 'rustle', 0.06, { dur: 0.15 });
  say(at(7) + 0.2, 'chime', 0.04, { pitch: 2093 }); problem(at(7, 1)); say(at(7, 1) + 0.1, 'whoosh', 0.07, { dur: 1.1 });
  fix(at(8) + 0.25); for (let k = 0; k < 10; k++) say(at(8) + 0.55 + k * 0.13, 'drip', 0.05, { pitch: 0.9 + (k % 3) * 0.15 });
  problem(at(9, 1) + 0.05); say(at(9, 1) + 0.25, 'creak', 0.06, { dur: 0.8, pitch: 0.6 });
  for (let k = 0; k < 4; k++) say(at(10) + 0.15 + k * 0.1, 'pop', 0.07, { pitch: 1.2 }); say(at(10) + 0.15, 'chime', 0.04, { pitch: 1568 }); say(at(10) + 0.5, 'roll', 0.06, { dur: 1.3 });
  say(at(11) + 0.05, 'roll', 0.09, { dur: 1.2 }); say(at(11) + 0.2, 'squeal', 0.025, { dur: 0.6 }); problem(at(11) + 1.15);
  fix(at(12) + 0.2); say(at(12) + 0.55, 'scrape', 0.06, { dur: 0.25 }); for (let k = 0; k < 8; k++) say(at(12) + 0.85 + k * 0.12, 'thud', 0.05, { pitch: 1.9 });
  // Quiet and sparse under the words: louder and faster, it masked the "v" in "drives" (heard as "dries").
  for (let tt = at(13); tt < E(13) + 0.3; tt += 0.2) say(tt, 'thud', 0.022, { pitch: 2.4 }); for (let k = 0; k < 9; k++) say(at(13, 1) + k * 0.14, 'tick', 0.05, { pitch: 1.1 });
  problem(at(13, 1) + 0.05);
  fix(at(14) + 0.25); say(at(14) + 0.6, 'thud', 0.07, { pitch: 1.3 });
  for (let k = 0; k < 9; k++) say(at(15) + 0.1 + k * 0.12, 'drip', 0.06, { pitch: 1 + (k % 2) * 0.2 }); problem(at(15) + 0.4);
  fix(at(16) + 0.3); say(at(16) + 0.65, 'glass', 0.05, { pitch: 0.8 }); fix(at(16, 1) + 0.1); say(at(16, 1) + 0.3, 'clack', 0.06, { pitch: 1.2 });
  say(at(17) + 0.5, 'whoosh', 0.07, { dur: 0.4 }); say(at(17) + 0.9, 'boing', 0.06, { pitch: 1.2 }); say(at(17) + 1.2, 'clack', 0.07, { pitch: 1.4 });
  [1047, 1319, 1568].forEach((f, k) => say(at(18, k) + 0.1, 'chime', 0.04, { pitch: f }));
  fix(at(19) + 0.1); [1047, 1319, 1568, 2093].forEach((f, k) => say(at(19) + 0.2 + k * 0.12, 'chime', 0.05, { pitch: f })); say(at(19) + 1.2, 'kaching', 0.035);
  say(at(20, 1) + 0.15, 'creak', 0.06, { dur: 0.5 }); say(at(20, 1) + 0.6, 'rustle', 0.09, { dur: 1.3 }); say(at(20, 1) + 0.7, 'thud', 0.07, { pitch: 1.2 });
  say(at(21) + 0.2, 'trombone', 0.045, { pitch: 0.9 });
  problem(at(LAST) + 0.05);
  // A rustle of leaves in every pause (no long noise beds: they read as breathing).
  for (let i = 0; i < LAST; i++) if (starts[i + 1] - E(i) > 0.3) say(E(i) + 0.03, 'rustle', 0.06, { dur: Math.min(0.5, starts[i + 1] - E(i)) });
  for (let t = E(LAST) + 0.1; t < DURATION - 0.05; t += 0.25) say(t, 'rustle', 0.06, { dur: 0.22 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over) => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
// The reference's captions: bold white sentence case with a dark edge, one phrase at a time, in the lower third.
const caption = el({ left: '130px', right: '130px', top: '1415px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '56px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 4px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 10px 20px rgba(0,0,0,.4)' });

/* ---------------------------------------------------------------- render --- */

const P = new THREE.Vector3();
function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = beat.i, k = beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  bodge.rest(); bodge.visible = true; bodge.rotation.set(0, 0, 0); bodge.position.set(0, 0, 0); bodge.wag(t, 0.5); sweat.drip(t, false);
  flying.clear(); dust.clear(); smoke.clear(); drops.clear(); sparkle.burst(0);
  cart.reset();

  /* the broom and the cart, where the script has them */
  const hx = headX(t), MX = hx - 0.5, gy = ground(hx), tilt = slope(MX);
  broom.position.set(hx, gy, 0); broom.rotation.set(0, 0, tilt);
  broom.widen(ease(t, at(2) + 0.25, at(2) + 1.1));
  const built = t >= at(4) + 0.2;
  broom.handle(ease(t, at(4) + 0.05, at(4) + 0.45));
  const spinning = t >= at(6) + 0.35;
  broom.spin(spinning ? (t - at(6) - 0.35) * 18 : 0);
  cart.position.set(MX, ground(MX), 0); cart.rotation.set(0, 0, tilt);
  cart.pallet(pop(t, at(4) + 0.2, 0.3));
  cart.bin(pop(t, at(4, 1) + 0.0, 0.3));
  cart.vacuum(clamp(prog(t, at(4, 1) + 0.15, at(4, 1) + 0.75)));
  cart.water(pop(t, at(8) + 0.2, 0.4));
  cart.wheels(clamp(prog(t, at(10) + 0.1, at(10) + 0.6)));
  cart.roll(hx);
  cart.engine(pop(t, at(12) + 0.15, 0.35));
  cart.cordPull(i === 12 ? Math.max(0, Math.sin(Math.PI * clamp(prog(t, at(12) + 0.55, at(12) + 0.85)))) : 0);
  cart.seat(pop(t, at(14) + 0.2, 0.35));
  cart.greenhouse(clamp(prog(t, at(16) + 0.15, at(16) + 0.65)));
  cart.steering(pop(t, at(16, 1) + 0.05, 0.3));
  cart.cone(pop(t, at(19) + 0.05, 0.35));
  cart.flash(t, t > at(19) + 0.3);
  cart.lidOn(t < at(16, 1) + 0.05 ? 1 : 0);
  cart.binLeaves.visible = built && t > at(6) + 0.6 && t < at(20, 1) + 0.6;
  // The drill rides on the +z end of the broom's axle from line 6.
  drill.visible = t >= at(6) + 0.1;
  if (drill.visible) { broom.updateMatrixWorld(true); drill.position.copy(broom.roller.localToWorld(V(0, 0, 0.47))); drill.rotation.set(0, 0, tilt); drill.scale.setScalar(springIn(clamp(prog(t, at(6) + 0.1, at(6) + 0.4)))); }
  // Emptying the bin over the back (line 20).
  // Emptying it: a cat flap at the back of the bin swings open and the leaves pour out (tipping the bin flung the
  // greenhouse and Bodge with it).
  cart.flap(ease(t, at(20, 1) + 0.05, at(20, 1) + 0.3) * (1 - ease(t, at(21) + 0.8, at(21) + 1.1)));
  cart.updateMatrixWorld(true);

  /* the leaves */
  const swept = sweptTo(t);
  const back = t > at(20, 1) + 0.3 ? clamp(prog(t, at(20, 1) + 0.3, at(21) + 0.4)) : 0;
  leaves.layout(-1.78, swept, back, MX - 0.45, 1.3);
  // The pile pushed ahead of the broom: grows as he pushes (3-5), sucked away when it spins (6).
  const pileAmt = t < at(3) + 0.1 ? 0 : t < at(6) + 0.35 ? clamp((Math.min(swept, -0.9) + 1.75) / 0.85) : 1 - ease(t, at(6) + 0.35, at(6, 1) + 0.5);
  pile.position.set(hx + 0.17, ground(hx + 0.17), 0); pile.rotation.set(0, 0, tilt); pile.amount(pileAmt);
  // Leaves in the air: falling from the tree at the start and the end; flicked into the nozzle while it spins.
  let f = 0;
  const falling = t < at(2) + 0.3 || t > at(21) - 0.2;
  if (falling) for (let j = 0; j < 22 && f < flying.n; j++, f++) {
    const ph = (t * 0.28 + j * 0.137) % 1, x0 = -2.4 + ((j * 0.61) % 1) * 3.4 + (t > at(21) - 0.2 ? 4.3 : 0) - 0.6;
    P.set(x0 + Math.sin(ph * 9 + j) * 0.12, 2.2 - ph * 2.2 + ground(x0), -0.35 + ((j * 0.37) % 1) * 0.7);
    flying.put(f, P, ph * 12 + j, ph < 0.97 ? 1 : 0);
  }
  if (t > at(6) + 0.35 && t < at(7, 1) && pileAmt > 0.02) for (let j = 0; j < 18; j++, f++) {
    const ph = (t * 1.7 + j * 0.31) % 1;
    P.set(hx + 0.12 - ph * 0.3, ground(hx) + 0.05 + Math.sin(Math.PI * ph) * 0.16, -0.38 + ((j * 0.43) % 1) * 0.76);
    flying.put(f, P, ph * 20 + j, 1 - ph * 0.5);
  }
  // Pouring out of the cat flap.
  if (t > at(20, 1) + 0.25 && t < at(21) + 0.7) {
    cart.binGroup.updateMatrixWorld(true);
    const mouth = cart.binGroup.localToWorld(V(-0.16, 0.12, 0));
    for (let j = 0; j < 20 && f < flying.n - 1; j++, f++) { const ph = (t * 1.8 + j * 0.05) % 1; P.copy(mouth).add(V(-ph * 0.45, Math.sin(Math.PI * ph) * 0.12 - ph * 0.12, ((j * 0.37) % 1 - 0.5) * 0.4 * ph)); flying.put(f, P, ph * 15 + j, 1); }
  }
  // A leaf lands on his head at the very start (the hook).
  if (t < at(1)) { const q = clamp(prog(t, 0.5, 1.6)); P.set(lerp(hx - 0.2, hx - 0.42, q), lerp(1.4, 0.66, smooth(q)), 0.03); flying.put(flying.n - 1, P, q * 5, 1.4); }

  /* dust, water, smoke */
  const dustOn = t > at(7, 1) - 0.05 ? clamp(prog(t, at(7, 1) - 0.05, at(7, 1) + 0.6)) * (1 - ease(t, at(8) + 0.5, at(8, 1) + 0.6)) : 0;
  if (dustOn > 0) for (let j = 0; j < dust.n; j++) {
    const a = j * 2.4, r = 0.1 + ((j * 0.37) % 1) * 0.5 * dustOn;
    P.set(hx - 0.2 + Math.cos(a + t * 0.6) * r, ground(hx) + 0.08 + ((j * 0.53) % 1) * 0.7 * dustOn, Math.sin(a + t * 0.5) * r * 0.9);
    dust.set(j, P, 0.18 + ((j * 0.29) % 1) * 0.3, 0.55 * dustOn);
  }
  const sprayOn = t > at(8) + 0.5 && t < at(20);
  if (sprayOn) {
    cart.sprinkler.updateMatrixWorld(true);
    const backwards = i === 15 ? ease(t, at(15), at(15) + 0.3) : 0;
    for (let j = 0; j < drops.n; j++) {
      const ph = (t * 2.2 + j * 0.173) % 1, z = -0.4 + ((j * 0.41) % 1) * 0.8;
      const start = cart.sprinkler.localToWorld(V(0.01, -0.012, z));
      // Forward and down onto the drive; on line 15, up and back over his head.
      const dir = backwards > 0.5 ? V(-0.5, 0.6, 0) : V(0.35, -0.6, 0);
      P.copy(start).addScaledVector(dir, ph * 0.5); P.y -= backwards > 0.5 ? ph * ph * 0.5 : ph * ph * 0.2;
      if (P.y < ground(P.x)) continue;
      drops.set(j, P, V(dir.x, dir.y - ph * 0.8, 0));
    }
  }
  if (t > at(12) + 0.85 && t < at(20, 1)) {
    cart.exhaust.updateMatrixWorld(true);
    const top = cart.exhaust.localToWorld(V(0, 0.16, -0.02));
    for (let j = 0; j < smoke.n; j++) { const ph = (t * 0.9 + j / smoke.n) % 1; P.copy(top).add(V(-ph * 0.25, ph * 0.5, Math.sin(j) * ph * 0.08)); smoke.set(j, P, 0.05 + ph * 0.18, 0.4 * (1 - ph)); }
  }

  /* the gnome: on the lawn edge of the drive until it's swept up, then sitting on the vacuum like a bonnet mascot */
  const gq = clamp(prog(t, at(17) + 0.45, at(17) + 1.05));
  gnome.visible = true; gnome.scale.setScalar(1.3);
  if (gq <= 0) { gnome.position.set(GNOME_AT.x, ground(GNOME_AT.x), GNOME_AT.z); gnome.rotation.set(0, 0.6, 0); }
  else {
    cart.updateMatrixWorld(true);
    const perch = cart.localToWorld(V(0.2, 0.116 + cart.lift + 0.15, 0.16));
    gnome.position.copy(V(GNOME_AT.x, ground(GNOME_AT.x), GNOME_AT.z).lerp(perch, smooth(gq))); gnome.position.y += Math.sin(Math.PI * gq) * 0.5;
    gnome.rotation.set(0, Math.PI / 2 + gq * Math.PI * 2 * (gq < 1 ? 1 : 0), 0);
  }

  /* Bodge */
  const behind = (d = 0.55) => V(MX - d, ground(MX - d), 0.0);
  cart.binGroup.updateMatrixWorld(true);
  const seatAt = cart.binGroup.localToWorld(V(-0.03, 0.44 + 0.035 - 0.1, 0));
  if (i <= 3) {
    // Sweeping: behind the broom, paws on the handle, pushing.
    bodge.position.set(hx - 0.48, ground(hx - 0.48), 0.02); bodge.rotation.y = Math.PI / 2;
    push(0.18); arm(0, 1.1, 0.2, 0.4); arm(1, 1.1, 0.2, 0.4);
    if (i === 0) {
      const w = Math.sin(t * 5.2) * 0.07; broom.position.x += w; bodge.position.x += w;
      walk(t, 0.85, 0.2, false); bodge.face(k === 0 ? 'flat' : 'angry'); bodge.rotation.y = Math.PI / 2 - 0.35;
      if (t > 1.6) { bodge.head.rotation.x = -0.2; bodge.look(0.2, 0.9); bodge.face('flat'); }
    } else if (i === 1) {
      bodge.rotation.y = 0.6; bodge.goggles(ease(t, at(1) + 0.1, at(1) + 0.3)); bodge.face('grin');
      arm(0, 1.0 + 0.25 * Math.sin(t * 14), 0.3, 1.6); arm(1, 1.0 + 0.25 * Math.sin(t * 14 + 1), 0.3, 1.6); bodge.body.rotation.x = 0;
    } else if (i === 2) { bodge.goggles(1); bodge.face('grin'); bodge.rotation.y = Math.PI / 2 - 0.5; }
    else {
      bodge.goggles(1);
      if (k === 0) { walk(t, 1.6, 0.4, false); bodge.face('grin'); }
      else { bodge.body.rotation.x = 0.4; bodge.legs[0].rotation.x = 0.5; bodge.legs[1].rotation.x = -0.6; bodge.face('angry'); sweat.drip(t, true); bodge.position.x += Math.sin(t * 40) * 0.006; }
    }
  } else if (i <= 13) {
    const P0 = behind();
    bodge.position.copy(P0); bodge.rotation.y = Math.PI / 2; bodge.goggles(i <= 8 ? 1 : 0);
    const moving = (i === 5 && k === 0) || i === 6 || (i === 7 && k === 0) || i === 10;
    if (i === 4 || i === 8) { bodge.rotation.y = 0.9; bodge.face('grin'); arm(0, 1.2, 0.3, 1.3); }
    else if (moving) { push(0.25); walk(t, 1.7, 0.4, false); bodge.face('grin'); }
    else if (i === 5 || (i === 7 && k === 1)) { bodge.rotation.y = 0.8; bodge.face('oh'); arm(0, 0.4, 0.3, 0.2); arm(1, 0.4, 0.3, 0.2); if (i === 7) { arm(0, 1.6, 0.3, 2.0); arm(1, 1.6, 0.3, 2.0); } }
    else if (i === 7) { push(0.2); bodge.face('grin'); }
    else if (i === 9) { push(0.45); bodge.legs[0].rotation.x = 0.6; bodge.legs[1].rotation.x = -0.7; bodge.face(k === 0 ? 'angry' : 'flat'); sweat.drip(t, true); bodge.position.x += Math.sin(t * 40) * 0.006; }
    else if (i === 11) {
      // It rolls back at him: he backs away down the drive in front of it, arms up.
      bodge.position.copy(behind(0.62)); bodge.rotation.y = Math.PI / 2; walk(t, 3.2, 0.7, false); bodge.shock(1); bodge.wag(t, 1);
    } else if (i === 12) {
      bodge.position.copy(behind(0.5)); bodge.rotation.y = Math.PI / 2 + 0.3;
      const pull = Math.max(0, Math.sin(Math.PI * clamp(prog(t, at(12) + 0.55, at(12) + 0.85))));
      arm(0, 1.2 - 1.0 * pull, 0.4 + 0.4 * pull, 0.3); bodge.face(t > at(12) + 0.9 ? 'grin' : 'flat'); bodge.body.rotation.x = -0.15 * pull;
    } else {
      // Running to keep up: arms forward on the pallet, legs going.
      bodge.position.copy(behind(0.56)); walk(t, 3.4, 0.85, false); arm(0, 1.5, 0.15, 0.1); arm(1, 1.5, 0.15, 0.1); bodge.body.rotation.x = 0.35; bodge.face(k === 1 ? 'oh' : 'grin'); bodge.wag(t, 1);
    }
  } else {
    // Up on the deckchair on the bin, facing the way it drives.
    const up = clamp(prog(t, at(14) + 0.5, at(14) + 0.9));
    const from = behind(0.5);
    if (i === 14 && up < 1) {
      const q = smooth(up); bodge.position.copy(from).lerp(seatAt, q); bodge.position.y += Math.sin(Math.PI * up) * 0.25; bodge.rotation.y = Math.PI / 2; bodge.face('grin');
    } else {
      bodge.position.copy(seatAt); bodge.rotation.set(0, Math.PI / 2, 0); sit();
      bodge.body.rotation.x = -0.12; arm(0, 0.9, 0.25, 0.6); arm(1, 0.9, 0.25, 0.6);
      if (i === 14) { bodge.face('smug'); arm(0, 2.6, 0.5, 2.3); arm(1, 2.6, 0.5, 2.3); }
      else if (i === 15) { bodge.face('oh'); sweat.drip(t * 1.5, true); bodge.wag(t, -1); arm(0, 2.7, 0.6, 0.6); }
      else if (i === 16) { bodge.face('grin'); if (k === 1) { arm(0, 1.1, 0.2, 0.5); arm(1, 1.1, 0.2, 0.5); } }
      else if (i === 17) { bodge.face(gq > 0.6 ? 'oh' : 'grin'); arm(0, 1.1, 0.2, 0.5); arm(1, 1.1, 0.2, 0.5); if (gq > 0.6) { bodge.head.rotation.y = 0.5; } }
      else if (i === 18) { bodge.face(k === 2 ? 'smug' : 'grin'); arm(0, 1.1, 0.2, 0.5); arm(1, 1.1, 0.2, 0.5); bodge.wag(t, 1); }
      else if (i === 19) { bodge.rotation.y = Math.PI / 2 - 0.5; bodge.face('grin'); arm(1, 2.6, 0.6, 0.3 + 0.3 * Math.sin(t * 12)); }
      else if (i === 20) { bodge.rotation.y = Math.PI / 2 - 0.4; bodge.face(k === 0 ? 'grin' : 'smile'); if (k === 1) { arm(0, 1.8, 0.8, 0.2); } }
      else if (i === 21) { bodge.rotation.y = Math.PI / 2 - 0.9; bodge.head.rotation.set(0.25, -0.3, 0); bodge.look(-0.4, -0.7); bodge.face('flat'); bodge.wag(t, -1); }
      else { bodge.rotation.y = Math.PI / 2 - 0.6; bodge.head.rotation.set(0.35, 0.5, 0); bodge.look(0.6, -0.8); bodge.face('flat'); bodge.wag(t, -1); }
    }
  }

  /* sparkles on each new part */
  const PARTS = [[at(2) + 0.3, () => broom.position.clone().add(V(0, 0.08, 0))], [at(4) + 0.2, () => cart.position.clone().add(V(0, 0.2, 0))], [at(4, 1) + 0.05, () => cart.position.clone().add(V(0, 0.4, 0))], [at(6) + 0.15, () => drill.position.clone()], [at(8) + 0.25, () => cart.position.clone().add(V(0.4, 0.25, 0))], [at(10) + 0.15, () => cart.position.clone().add(V(0, 0.1, 0.34))], [at(12) + 0.2, () => cart.position.clone().add(V(-0.3, 0.3, 0.15))], [at(14) + 0.25, () => seatAt.clone().add(V(0, 0.2, 0))], [at(16) + 0.3, () => seatAt.clone().add(V(0, 0.45, 0))], [at(16, 1) + 0.1, () => seatAt.clone().add(V(0.15, 0.3, 0))], [at(19) + 0.1, () => cart.position.clone().add(V(0, 0.8, 0))]];
  for (const [s, where] of PARTS) if (t >= s && t < s + 0.7) { sparkle.position.copy(where()); sparkle.burst(clamp(prog(t, s, s + 0.7)), s === at(19) + 0.1 ? 0.8 : 0.3); }

  /* the camera: close on the action, a new angle each phrase, one wide shot for the reveal */
  const B = V(bodge.position.x, ground(bodge.position.x), 0);
  const mid = V((hx + bodge.position.x) / 2, ground((hx + bodge.position.x) / 2), 0);
  // The middle of the whole build, Bodge to broom: on foot behind it until line 13, riding it after.
  const C0 = V(MX + (i >= 14 ? 0.08 : -0.04), ground(MX), 0);
  // (The broom's tips may leave a full shot; Bodge and the build never do.)
  // Lines 0-2 are close on Bodge and the problem (the hook), not fitted round the whole broom.
  const FIT = i <= 2 ? null : i <= 3 ? [0.42, 0.4] : i <= 13 ? [0.62, 0.3] : [0.56, 0.4];
  const ob = (tg, uu, o) => orbit(tg, uu, { ...o, fit: FIT });
  // Two kinds of shot, alternating as the reference's do: `full`, the whole build from low down (the camera at about
  // Bodge's eye height, so no empty lawn in front), as near as it can be and still fit; and `near`, close on the new
  // part or Bodge's face.
  // (Looking a little up at a point above the build's middle: the build sits just above the captions, sky above it,
  // not a field of empty lawn below it.)
  const full = (az, swing = 0.2) => orbit(C0, u, { dist: 0, h: 0.44, az, swing, ly: 0.6, push: 0, fit: FIT });
  const near = (tg, az, dist, h, ly, swing = 0.2) => orbit(tg, u, { dist, h, az, swing, ly });
  const SHOTS = {
    0: [ob(V(hx - 0.3, gy, 0), u, { dist: 1.79, h: 0.54, az: 0.95, swing: -0.2, ly: 0.36 }), ob(V(hx - 0.35, gy, 0), u, { dist: 1.49, h: 0.74, az: 0.55, swing: 0.2, ly: 0.42 })],
    1: [ob(B, u, { dist: 1.25, h: 0.54, az: 0.55, swing: -0.12, ly: 0.42, push: 0.12 })],
    2: [ob(V(hx - 0.1, gy, 0), u, { dist: 1.61, h: 0.90, az: 1.25, swing: -0.3, ly: 0.12 })],
    3: [full(0.95, -0.2), near(V(hx - 0.1, gy, 0), 1.25, 1.5, 0.35, 0.2, -0.2)],
    4: [near(C0, 0.8, 2.2, 0.55, 0.3, -0.25), full(0.3, 0.25)],
    5: [full(1.0, -0.2), near(V(hx - 0.05, gy, 0), 1.35, 1.6, 0.28, 0.08, -0.15)],
    6: [near(V(hx - 0.05, gy, 0.3), 0.4, 1.7, 0.35, 0.12, 0.25), full(1.1, -0.25)],
    7: [full(-0.3, 0.3), full(0.65, 0.2)],
    8: [near(V(hx - 0.1, gy, 0), 1.0, 1.9, 0.5, 0.2, -0.25), full(0.35, 0.2)],
    9: [near(B, 0.35, 1.9, 0.45, 0.32, 0.2), full(-0.35, 0.25)],
    10: [full(0.55, 0.25)],
    11: [full(-0.5, 0.3)],
    12: [near(V(MX - 0.4, ground(MX - 0.4), 0.1), 0.35, 1.75, 0.42, 0.28, -0.2)],
    13: [full(0.5, 0.15), full(0.2, 0.2)],
    14: [ob(C0, u, { dist: 3.26, h: 0.90, az: 0.6, swing: -0.2, ly: 0.55 })],
    15: [ob(C0.clone().add(V(-0.05, 0, 0)), u, { dist: 2.63, h: 0.90, az: 0.95, swing: -0.2, ly: 0.75 })],
    16: [ob(C0, u, { dist: 3.56, h: 1.14, az: 0.4, swing: 0.2, ly: 0.65 }), ob(C0.clone().add(V(0.0, 0, 0)), u, { dist: 2.40, h: 1.14, az: 1.15, swing: -0.2, ly: 0.8 })],
    17: [ob(C0.clone().add(V(0.3, 0, 0)), u, { dist: 3.56, h: 0.72, az: 1.0, swing: -0.25, ly: 0.55 })],
    18: [ob(C0, u, { dist: 3.41, h: 0.84, az: 0.45, swing: 0.2, ly: 0.6 }), ob(C0, u, { dist: 3.10, h: 0.48, az: 1.25, swing: -0.2, ly: 0.65 }), ob(C0, u, { dist: 3.26, h: 1.02, az: -0.2, swing: 0.25, ly: 0.6 })],
    19: [ob(C0, u, { dist: 3.8, h: 0.90, az: 1.2, swing: -0.75, push: -0.05, ly: 0.6 })],
    20: [ob(C0, u, { dist: 3.10, h: 1.02, az: 0.65, swing: -0.2, ly: 0.65 }), ob(C0.clone().add(V(-0.4, 0, 0)), u, { dist: 3.41, h: 1.08, az: -0.4, swing: 0.25, ly: 0.5 })],
    21: [ob(C0.clone().add(V(-0.35, 0, 0)), u, { dist: 3.56, h: 1.32, az: -0.15, swing: 0.25, ly: 0.45 })],
    22: [ob(C0, u, { dist: 2.79, h: 0.96, az: 0.85, swing: -0.15, ly: 0.7, push: 0.12 })],
  };
  const list = SHOTS[i];
  aim(list[Math.min(k, list.length - 1)]);

  // The sun's shadows follow the action.
  const centre = V(look.x, 0, look.z);
  light.target.position.copy(centre); light.position.copy(centre).add(SUN);
  const sc = light.shadow.camera;
  if (sc.right !== 2.6) { Object.assign(sc, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 0.1, far: 14 }); sc.updateProjectionMatrix(); }
  hemi.intensity = 0.55;

  const text = t < E(LAST) + 0.3 ? shown(LINES[beat.i][beat.k]) : '';
  if (caption.textContent !== text) caption.textContent = text;
  composer.render();
}
const springIn = (p) => (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2);

finish({
  duration: DURATION,
  render,
  sounds,
  loop: true,
  voice: starts.map((s, line) => ({ t: s, line })),
  music: { mood: 'upbeat', seed: 3311, level: 0.36, warm: true, scenes: [{ start: 0, end: DURATION, kind: 'device' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, cover: +(at(19) + 1.1).toFixed(2), end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length },
});
