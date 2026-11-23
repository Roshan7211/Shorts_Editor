/*
 * What if you were a popcorn kernel? One sunny kitchen, filmed like a nature
 * documentary of something very small: the camera swoops fast from angle to
 * angle (about half a second, eased, with a soft whoosh) and drifts slowly while
 * each thing is said, so there are almost no cuts. Cut to the voice:
 *
 *   0  the hook: you, trembling in hot oil, then BANG, you explode at the lens
 *   1  you look dry (on the worktop by the jar), but cut open: 14% water, sealed in
 *   2  the pan heats (the flames catch); at 100 °C, inside you, the water turns to steam
 *   3  a pressure cooker the size of a pea: you tremble
 *   4  nine times the air's pressure; the starch melts to goo (inside you again)
 *   5  at 170 °C a third of the pan pops; at 180 °C almost all of it
 *   6  your shell gives up: the pop, slowed right down, foam puffing out of you
 *   7  the weird part: the pop is the steam escaping (the replay, the sound made visible)
 *   8  caught on high-speed cameras in 2015 (the replay, as a camera's record)
 *   9  the starch leg, the kick, the backflip, followed through the air
 *  10  the old maids at the bottom of the bowl: not enough water inside
 *  11  too dry to fly
 *  12  so the next pop you hear: a tiny steam explosion doing a backflip; the kitchen, the credit
 *
 * Facts are in script.js; the world is world.js, built on the kit's real.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { captions, timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import { BOWL, HOB, JAR, PAN_Y, TUB, POP_GEOS, buildHero, buildKitchen, buildSteam, kernelCrowd, popcornMaterial } from './world.js';
import { TAU } from './real.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

// Fast: short gaps, only a beat after "You'd explode", "gives up", "backflip" and "too dry to fly".
const clock = timeline(VOICE, { lead: 0.05, gap: 0.08, pauses: { 0: 0.25, 9: 0.2, 11: 0.3 } });
const { starts, C, E } = clock;
const CREDIT = clock.end + 0.45;
const FOLLOW_AT = CREDIT + 0.8;
const DURATION = Math.ceil((FOLLOW_AT + FOLLOW_LENGTH) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.06 : 0)), CREDIT - 0.1];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at) shot = i; }); return shot; };
const K = (line, k) => C(line, k) - 0.12;

const T = {
  boom: C(0, 2) - 0.05,
  water: K(1, 1), shell: K(1, 2),
  flame: CUT[2] + 0.15, hundred: K(2, 1), steam: C(2, 2),
  goo: C(4, 3), nine: C(4, 1),
  third: C(5, 1), eighty: K(5, 2), all: C(5, 3),
  givesUp: C(6, 0) + 0.25,
  pop2: C(7, 1), steamOut: C(7, 3),
  rec: CUT[8],
  leg: C(9, 1), kick: C(9, 2), flip: C(9, 3),
  maids: K(10, 1), dry: K(10, 2),
  tooDry: CUT[11],
  nextPop: CUT[12], tiny: K(12, 1), flipEnd: C(12, 3),
  credit: CREDIT,
};

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 30,
  tint: '#fff2e0',
  backdrop: ['#f4efe6', '#e9e2d6'],
  envIntensity: 0.45,
  hemi: ['#fff6ea', '#a8865a', 0.35],
  key: { color: '#fff1dc', intensity: 2.5, position: [14, 26, 22] },
  shadow: 30,
  lens: { focus: 3, aperture: 0.002, maxblur: 0.005 },
  bloom: [0.08, 0.4, 1.15],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.2, aberration: 0, warmth: 0.02, saturation: 1.2, contrast: 1.12 },
});
// Neutral keeps the colours as they are (the kernels' gold, the tiles' mint, the tub's red).
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.85;
renderer.localClippingEnabled = true;
camera.near = 0.02;
camera.far = 800;
camera.updateProjectionMatrix();
scene.add(light.target);
light.target.position.set(0, 0, 0);
// Sun through the window behind, rimming everything with warm light.
const sun = new THREE.DirectionalLight('#ffd9a0', 1.6);
sun.position.set(-10, 40, -60);
scene.add(sun);
// A soft light over the front of the hob, so the steel knobs read.
const knobLight = new THREE.PointLight('#fff1dc', 30, 12);
knobLight.position.set(HOB.x + 1, 5, HOB.z + 13);
scene.add(knobLight);
scene.background = new THREE.Color('#e9efe8');

/* ----------------------------------------------------------------- the world --- */

const K_ = buildKitchen();
scene.add(K_.world);
const { flames, pan, oil, jar, bowl, maids, knobs } = K_;
const panCentre = V(HOB.x, PAN_Y + 0.37, HOB.z);
const OIL_Y = PAN_Y + 0.37 + 0.11;
// "You": the hero kernel; and one of the old maids, to cut open at the end.
const hero = buildHero(7);
scene.add(hero);
const maid = buildHero(21);
scene.add(maid);
// The kernels in the pan, and what each becomes when it pops (with the hop it makes).
const N = 72, rand = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const crowd = kernelCrowd(N, 2);
scene.add(crowd);
const spots = [], pops = [];
for (let k = 0; k < N; k++) {
  let a, r, x, z;
  do { a = rand() * TAU; r = Math.sqrt(rand()) * 6.0; x = Math.cos(a) * r; z = Math.sin(a) * r; } while (Math.hypot(x - 1.9, z - 1.1) < 2.4);
  spots.push({ x: HOB.x + x, z: HOB.z + z, turn: rand() * TAU, third: k % 3 === 0, ph: rand(), hop: 0.6 + rand() * 1.2, spin: (rand() - 0.5) * 8 });
  const m = new THREE.Mesh(POP_GEOS[k % POP_GEOS.length], popcornMaterial());
  m.castShadow = true;
  m.visible = false;
  scene.add(m);
  pops.push(m);
}
const HERO_SPOT = V(HOB.x + 1.9, OIL_Y, HOB.z + 1.1);
const WORKTOP_SPOT = V(JAR.x + 5.5, 0.11, JAR.z + 6.5);
const steam = buildSteam(70);
scene.add(steam);
// The sound of the pop, made visible: rings of air spreading from where the steam comes out.
const rings = [0, 1, 2].map(() => { const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.012, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); scene.add(r); return r; });
// The backflip's path, dotted.
const trail = Array.from({ length: 18 }, () => { const d = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 })); d.visible = false; scene.add(d); return d; });
// Tiny bubbles in the hot oil round the kernels.
const bubbles = (() => {
  const n = 500, pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
  for (let i = 0; i < n; i++) { const a = rand() * TAU, r = Math.sqrt(rand()) * 6.5; pos[i * 3] = HOB.x + Math.cos(a) * r; pos[i * 3 + 1] = OIL_Y - 0.08; pos[i * 3 + 2] = HOB.z + Math.sin(a) * r; }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = new THREE.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); const r = g.createRadialGradient(16, 16, 2, 16, 16, 15); r.addColorStop(0, 'rgba(255,255,255,0.1)'); r.addColorStop(0.7, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return c; })());
  return new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color: '#fff6d8', size: 0.035, transparent: true, opacity: 0, depthWrite: false }));
})();
scene.add(bubbles);

/* ---------------------------------------------------- inside the kernel --- */

/**
 * The cut face of a kernel: starch granules in a gold-rimmed shell, with water as blue drops, turning (heat
 * 0..1) to steam bubbles that crowd the shell, then the starch going glassy and gooey (goo 0..1). `dry` leaves
 * only a few drops: an old maid.
 */
function drawSection(target, t, { heat = 0, goo = 0, dry = false } = {}) {
  const c = target.section.canvas, g = c.getContext('2d'), w = c.width, h = c.height;
  const outline = [];
  for (let k = 0; k <= 96; k++) {
    const a = (k / 96) * TAU, x = Math.cos(a), y = Math.sin(a);
    const taper = y < 0 ? 1 + y * 0.55 : 1 - Math.max(0, y - 0.7) * 0.25;
    outline.push([(x * 0.175 * taper / 0.36 + 0.5) * w, (1 - (y * 0.225 / 0.46 + 0.5)) * h]);
  }
  g.fillStyle = '#e8b13a'; g.fillRect(0, 0, w, h);
  g.save();
  g.beginPath(); outline.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
  g.fillStyle = goo > 0 ? `rgb(${248 - goo * 20},${238 - goo * 30},${200 - goo * 60})` : '#f6eedb'; g.fill();
  g.clip();
  // Starch granules (fading as they melt).
  let s = 7;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(255,255,255,${0.45 * (1 - goo)})`; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 6, 0, TAU); g.fill(); g.strokeStyle = `rgba(200,170,110,${0.25 * (1 - goo)})`; g.stroke(); }
  // The germ, a paler, oilier patch near the tip.
  g.fillStyle = 'rgba(255,236,170,0.8)'; g.beginPath(); g.ellipse(w * 0.5, h * 0.72, w * 0.12, h * 0.12, 0, 0, TAU); g.fill();
  // Water: blue drops; with heat they wobble, shrink and give way to steam bubbles that rush outwards.
  const drops = dry ? 5 : 46;
  for (let k = 0; k < drops; k++) {
    const x = w * (0.28 + r() * 0.44), y = h * (0.2 + r() * 0.55), size = 7 + r() * 9, ph = r() * TAU;
    const wob = heat * 5 * Math.sin(t * 20 + ph);
    if (heat < 0.6) { g.fillStyle = `rgba(70,160,255,${0.9 - heat})`; g.beginPath(); g.arc(x + wob, y, size * (1 - heat * 0.6), 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(x + wob - size * 0.3, y - size * 0.3, size * 0.25, 0, TAU); g.fill(); }
    if (heat > 0.3) {
      const out = Math.min(1, (heat - 0.3) * 1.6), cx = w * 0.5, cy = h * 0.45;
      const bx = lerp(x, cx + (x - cx) * 1.6, out * (0.6 + 0.4 * Math.sin(t * 9 + ph))), by = lerp(y, cy + (y - cy) * 1.5, out * (0.6 + 0.4 * Math.cos(t * 8 + ph)));
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 3; g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(bx, by, size * (0.8 + out * 0.6), 0, TAU); g.fill(); g.stroke();
    }
  }
  g.restore();
  // The shell, thick gold, darker at its edge.
  g.lineWidth = 26; g.strokeStyle = '#d99a22';
  g.beginPath(); outline.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
  g.lineWidth = 6; g.strokeStyle = '#a8701a'; g.stroke();
  target.section.texture.needsUpdate = true;
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// A heavy, friendly sans; labels as little popcorn-tub cards.
const FONT = "'Avenir Next', 'Futura', 'Noto Color Emoji', sans-serif";
const BUTTER = '#ffd23f', RED = '#ff4d4d', SKY = '#6fd0ff', MINT = '#7cf0c0';
const showCaption = captions(LINES, shown, clock, { colours: [BUTTER, SKY, RED, BUTTER, BUTTER, RED, BUTTER, SKY, BUTTER, BUTTER, SKY, RED, BUTTER], top: 1215, size: 76, font: FONT, ink: '#14100c', skip: [0] });
const hook = hookHeadline(over, [
  { html: 'What if you were', at: C(0, 0), size: 80 },
  { html: `a <span style="color:${BUTTER}">popcorn kernel?</span> 🍿`, at: C(0, 1), size: 90 },
  { html: `<span style="color:${RED}">You'd explode.</span>`, at: C(0, 2), size: 104 },
], { font: FONT, ink: '#14100c', fill: '#ffffff', fade: [CUT[1] - 0.25, CUT[1]] });
const chip = el({ left: '50%', top: '268px', transform: 'translateX(-50%)', padding: '14px 34px 16px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '52px', borderRadius: '18px', border: '5px solid #d9262e', boxShadow: '0 12px 28px rgba(0,0,0,.28)', whiteSpace: 'nowrap', opacity: '0' });
const rec = el({ inset: '60px', border: '4px solid rgba(255,255,255,.85)', borderRadius: '24px', opacity: '0', pointerEvents: 'none' });
el({ left: '40px', top: '36px', color: '#ff3b30', fontFamily: FONT, fontWeight: '800', fontSize: '46px', textShadow: '0 2px 8px rgba(0,0,0,.6)' }, rec, '● REC');
el({ right: '40px', top: '36px', color: '#ffffff', fontFamily: FONT, fontWeight: '800', fontSize: '42px', textShadow: '0 2px 8px rgba(0,0,0,.6)' }, rec, 'SLOW-MO');
const credit = el({ left: '80px', right: '80px', top: '330px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', opacity: '0' });
const CREDIT_HTML = `<span style="font-size:112px;white-space:nowrap">POP <span style="color:${BUTTER}">SCIENCE</span></span><br><span style="font-size:90px">🍿</span>`;
el({ position: 'relative', color: '#14100c', webkitTextStroke: '24px #14100c' }, credit, CREDIT_HTML);
el({ left: '0', right: '0', top: '0', color: '#ffffff' }, credit, CREDIT_HTML);
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #d9262e', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 30], aperture = 0.002) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
  bokeh.uniforms.aperture.value = aperture;
}
const SWOOP = 0.5;
/**
 * The camera's whole journey, as framings it swoops to: each key {at, from, to} swoops (SWOOP seconds, eased, on a
 * slight arc) from wherever the camera was to `from`, then drifts slowly to `to` until the next key. `cut: true`
 * jumps there instead (only where the story resets).
 */
function track(t, keys) {
  let k = 0;
  while (k + 1 < keys.length && t >= keys[k + 1].at) k++;
  const key = keys[k], end = k + 1 < keys.length ? keys[k + 1].at : DURATION;
  const settled = mix(key.from, key.to, smooth(clamp(prog(t, key.at + (k && !key.cut ? SWOOP : 0), end))));
  if (k === 0 || key.cut || t >= key.at + SWOOP) return settled;
  const prev = keys[k - 1], was = prev.to;
  const e = smooth(clamp(prog(t, key.at, key.at + SWOOP)));
  const v = mix(was, key.from, e);
  // The arc: up and out a little in the middle of the move, as a crane would.
  const lift = Math.sin(e * Math.PI) * 0.12 * Math.hypot(key.from[0] - was[0], key.from[2] - was[2]);
  v[1] += lift;
  return v;
}
/** A framing round a point: the camera at point + off, looking at point + at. */
const round = (p, off, at = [0, 0, 0], fov = 30) => [p.x + off[0], p.y + off[1], p.z + off[2], p.x + at[0], p.y + at[1], p.z + at[2], fov];

const H = HERO_SPOT, W = WORKTOP_SPOT, P = panCentre, B = V(BOWL.x, 0.9, BOWL.z), J = V(JAR.x, 3.5, JAR.z);
const KEYS = [
  // The hook: close on you trembling in the oil; along the pan; back to you as you explode at us.
  { at: 0, from: round(H, [0.75, 0.32, 1.25], [0, 0.03, 0], 28), to: round(H, [0.62, 0.3, 1.1], [0, 0.03, 0], 28) },
  { at: K(0, 1), from: round(H, [-2.6, 0.75, 2.6], [0.4, 0, 0], 32), to: round(H, [-2.3, 0.7, 2.3], [0.4, 0, 0], 32) },
  { at: T.boom - 0.15, from: round(H, [1.6, 0.8, 3.4], [0, 0.35, 0], 30), to: round(H, [2.6, 1.5, 5.6], [0, 0.5, 0], 30) },
  // You on the worktop by the jar: the jar in the sun, then down to you, cut open, then low to see your shell.
  { at: CUT[1], from: round(J, [11, 3.5, 24], [0, 0.4, 0], 30), to: round(J, [10, 3.2, 22], [0, 0.4, 0], 30) },
  { at: T.water, from: round(W, [0.15, 1.05, 1.15], [0, 0, 0], 30), to: round(W, [0.1, 0.95, 1.0], [0, 0, 0], 30) },
  { at: T.shell, from: round(W, [0.95, 0.75, 0.85], [0, 0, 0], 30), to: round(W, [0.8, 0.7, 1.0], [0, 0, 0], 30) },
  // The hob: the flames catch under the pan; into you in the oil, cut open, as the water turns to steam.
  // The knob turned: click, and the blue of the flames lights up the hob.
  // Low across the hob: the gas catches and blue flames lick out under the pan.
  // Under the pan, between the arms of the grate: the ring of blue flame catching, the steel above lit blue.
  { at: CUT[2], from: round(P, [-3, 8.5, 21], [0, -1.2, 3.5], 32), to: round(P, [-2.5, 7.8, 19.5], [0, -1.2, 3.5], 32) },
  { at: T.hundred, from: round(H, [0.15, 1.1, 1.05], [0, 0, 0], 30), to: round(H, [0.1, 1.0, 0.95], [0, 0, 0], 30) },
  // A pressure cooker the size of a pea: low and close beside you as you tremble.
  { at: CUT[3], from: round(H, [1.3, 0.25, 0.8], [0, 0.04, 0], 28), to: round(H, [1.15, 0.24, 1.05], [0, 0.04, 0], 28) },
  // Inside again: nine times the air's pressure; the starch melting.
  { at: CUT[4], from: round(H, [-0.2, 1.1, 1.0], [0, 0, 0], 30), to: round(H, [-0.15, 1.0, 0.9], [0, 0, 0], 30) },
  // The pan from above as a third of it pops; lower and wider for "almost all".
  { at: CUT[5], from: round(P, [0.5, 13, 9], [0, 0, 0.5], 34), to: round(P, [0.5, 12, 8.4], [0, 0, 0.5], 34) },
  { at: T.eighty, from: round(P, [9, 3.4, 9], [0, 0.4, 0], 34), to: round(P, [8, 3.0, 8.4], [0, 0.4, 0], 34) },
  // Your shell gives up: close, going round you as you burst.
  { at: CUT[6], from: round(H, [1.6, 0.9, 2.2], [0, 0.15, 0], 30), to: round(H, [-2.6, 2.6, 4.2], [0, 0.4, 0], 30) },
  // The replay from the other side: the steam jet and the sound; then held as a camera's record.
  { at: CUT[7], cut: true, from: round(H, [-2.6, 2.4, -2.6], [0, -0.2, 0], 30), to: round(H, [-2.9, 2.6, -2.3], [0, -0.15, 0], 30) },
  { at: CUT[8], from: round(H, [3.0, 2.6, -2.6], [0, -0.15, 0], 30), to: round(H, [3.2, 2.7, -2.3], [0, -0.15, 0], 30) },
  // The leg, the kick, the backflip: low beside you, then up with you through the flip.
  { at: CUT[9], cut: true, from: round(H, [2.0, 2.2, 2.6], [0, 0.3, 0], 30), to: round(H, [1.8, 2.1, 2.8], [0, 0.3, 0], 30) },
  { at: T.flip, from: round(H, [3.4, 2.8, 4.4], [0.3, 1.0, 0], 32), to: round(H, [3.2, 3.0, 4.8], [0.3, 1.0, 0], 32) },
  // The bowl: over it, then down to the old maids at the bottom; one cut open; close on it.
  { at: CUT[10], from: round(B, [14, 24, 40], [0, 1.5, 0], 30), to: round(B, [12, 22, 37], [0, 1.5, 0], 30) },
  { at: T.maids, from: round(B, [1.8, 4.2, 4.8], [0.3, -0.1, 0.5], 30), to: round(B, [1.6, 3.9, 4.4], [0.3, -0.1, 0.5], 30) },
  { at: T.dry, from: round(V(BOWL.x + 0.3, 0.9, BOWL.z - 0.4), [0.1, 1.0, 0.9], [0, 0, 0], 30), to: round(V(BOWL.x + 0.3, 0.9, BOWL.z - 0.4), [0.08, 0.92, 0.85], [0, 0, 0], 30) },
  { at: CUT[11], from: round(V(BOWL.x + 0.3, 0.9, BOWL.z - 0.4), [1.1, 0.35, 0.8], [0, 0.03, 0], 28), to: round(V(BOWL.x + 0.3, 0.9, BOWL.z - 0.4), [1.0, 0.33, 0.95], [0, 0.03, 0], 28) },
  // The next pop you hear: out over the kitchen, then to the pan as a piece flips; the credit over the sunny kitchen.
  { at: CUT[12], from: [8, 9, 34, 3, 3, 0, 34], to: [6, 8.5, 31, 3, 3, 0, 34] },
  { at: T.tiny, from: round(H, [3.2, 2.8, 4.4], [0, 0.8, 0], 32), to: round(H, [3.5, 3.0, 4.8], [0, 0.8, 0], 32) },
  { at: CUT[13], from: [10, 11, 38, 4, 4, -2, 34], to: [8, 10, 35, 4, 4, -2, 34] },
];

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // A soft whoosh with every swoop of the camera.
  KEYS.forEach((k, i) => { if (i && !k.cut) say(k.at, 'whoosh', 0.07, { dur: SWOOP + 0.1 }); });
  // The hook: sizzle from the first frame, the BANG.
  say(0, 'rustle', 0.12, { dur: 3 });
  say(T.boom, 'pop', 0.34, { pitch: 0.55 });
  say(T.boom, 'thud', 0.24, { pitch: 0.7 });
  // The gas catching; sizzling; the pops of the pan.
  say(T.flame, 'click', 0.18, { pitch: 1.2 });
  say(T.flame + 0.08, 'whoosh', 0.18, { dur: 0.5 });
  for (let k = 0; k < 6; k++) say(CUT[2] + 0.6 + k * 1.2, 'rustle', 0.08, { dur: 1.3 });
  // The pan popping: at 170 a third, at 180 almost all.
  spots.forEach((sp, k) => { for (const story of [false, true]) { const tp = popTime(k, story); if (tp < (story ? DURATION : CUT[1])) say(tp, 'pop', 0.08 + (k % 5) * 0.015, { pitch: 0.8 + (k % 7) * 0.08 }); } });
  // Your pop, and its replays, and the backflip.
  [T.givesUp + 0.15, T.pop2, C(9, 0) + 0.2].forEach((t) => { say(t, 'pop', 0.3, { pitch: 0.6 }); say(t, 'whoosh', 0.1, { dur: 0.4 }); });
  say(T.rec, 'chime', 0.08, { pitch: 1760 });
  say(T.kick, 'boing', 0.16);
  say(T.flip, 'whoosh', 0.14, { dur: 0.7 });
  // Too dry to fly: the sad trombone.
  say(T.tooDry + 0.1, 'trombone', 0.14);
  say(T.flipEnd, 'pop', 0.2, { pitch: 0.7 });
  [1046.5, 1318.5, 1568].forEach((pitch, k) => say(T.credit + 0.1 + k * 0.06, 'chime', 0.1, { pitch }));
}

/* -------------------------------------------------------------- the render --- */

/**
 * When pan kernel k pops. In the hook (story false) only a few pop. In the story, which starts again with a full
 * pan, a third pop at 170 °C and almost all the rest at 180 °C; a few never do.
 */
function popTime(k, story) {
  const sp = spots[k];
  if (!story) return k % 11 === 0 && k < 50 ? 0.5 + (k / 50) * (CUT[1] - 0.8) : Infinity;
  if (k % 17 === 5) return Infinity;
  if (sp.third) return T.third + sp.ph * (T.eighty - T.third - 0.2);
  return T.all - 0.1 + sp.ph * 1.6;
}
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), s4 = new THREE.Vector3(), p4 = new THREE.Vector3();
/** The pan's kernels and popcorn at t. `hookOnly`: before the story starts, only the hook's few have popped. */
function drawPan(t, reset) {
  const tremble = t > CUT[2] ? 0.6 : 0.3;
  spots.forEach((sp, k) => {
    const tp = popTime(k, reset);
    const age = t - tp, popped = age >= 0;
    const jig = Math.sin(t * 40 + k) * 0.01 * tremble;
    p4.set(sp.x + jig, OIL_Y, sp.z);
    q4.setFromEuler(e4.set(-Math.PI / 2, 0, sp.turn + jig * 3));
    crowd.setMatrixAt(k, m4.compose(p4, q4, s4.setScalar(popped ? 0.0001 : 1)));
    const pc = pops[k];
    pc.visible = popped;
    if (popped) {
      const hopT = Math.min(age, 0.55), hop = sp.hop * (hopT * 1.8 - hopT * hopT * 3.3);
      pc.position.set(sp.x, OIL_Y + 0.25 + Math.max(0, hop), sp.z);
      const grow = Math.min(1, age * 7);
      pc.scale.setScalar(0.3 + 0.7 * (1 - Math.pow(1 - grow, 3)));
      pc.rotation.set(sp.turn + Math.min(age, 0.55) * sp.spin, sp.turn, 0.3);
    }
  });
  crowd.instanceMatrix.needsUpdate = true;
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  steam.visible = false; rings.forEach((r) => { r.material.opacity = 0; }); trail.forEach((d) => { d.visible = false; });
  maid.visible = false;
  maids[0].visible = true;
  hero.visible = true;
  hero.leg(0);
  // The gas: lit from the hook on (the pan's already hot then); off for the cool start of the story, lit at "heats up".
  flames.flicker(t, shot === 0 ? 1 : shot === 1 ? 0 : clamp(prog(t, T.flame, T.flame + 0.25)));
  oil.material.normalMap.offset.set(t * 0.02, t * 0.013);
  knobs[2].rotation.y = -(Math.PI / 2) * (shot === 0 ? 1 : shot === 1 ? 0 : clamp(prog(t, T.flame - 0.3, T.flame)));
  bubbles.material.opacity = shot === 0 || shot >= 2 ? 0.7 : 0;
  bubbles.position.y = Math.sin(t * 30) * 0.004;
  drawPan(t, shot >= 1);

  /* You, and what happens to you. */
  let at = H.clone(), popP = -1, cut = false, rot = [-Math.PI / 2, 0, 0.6], heat = 0, goo = 0;
  if (shot === 0) {
    popP = t >= T.boom ? prog(t, T.boom, T.boom + 1.4) : -1;
    if (popP < 0) rot[2] += Math.sin(t * 47) * 0.04;
  } else if (shot === 1) {
    at = W.clone();
    cut = t >= T.water;
    heat = 0;
  } else if (shot === 2) {
    cut = t >= T.hundred;
    heat = smooth(prog(t, T.hundred, E(2)));
  } else if (shot === 3) {
    rot[2] += Math.sin(t * 55) * 0.05;
    at.y += Math.abs(Math.sin(t * 31)) * 0.02;
    heat = 1;
  } else if (shot === 4) {
    cut = true; heat = 1; goo = smooth(prog(t, T.goo - 0.3, E(4)));
    rot[2] += Math.sin(t * 60) * 0.02;
  } else if (shot === 5) {
    rot[2] += Math.sin(t * 60) * 0.05;
  } else if (shot === 6) {
    popP = t >= T.givesUp ? prog(t, T.givesUp, E(6) + 0.3) * 0.9 : -1;
    if (popP > 0) steam.puff(t, at.clone().add(V(0, 0.2, 0)), T.givesUp, 1.0, 2.2);
  } else if (shot === 7 || shot === 8) {
    // The replay, slowed further: the steam bursting out first, then the foam.
    popP = t >= T.pop2 ? prog(t, T.pop2, E(8) + 0.2) * 0.75 : -1;
    if (popP > 0) {
      steam.puff(t, at.clone().add(V(0, 0.15, 0)), T.pop2, 1.3, 3.5);
      rings.forEach((r, k) => { const a = ((t - T.pop2) * 0.8 + k * 0.33) % 1; r.position.copy(at).add(V(0, 0.25, 0)); r.scale.setScalar(0.2 + a * 2.2); r.rotation.x = Math.PI / 2; r.material.opacity = (1 - a) * 0.8; });
    }
  } else if (shot === 9) {
    // Popped, the leg comes out and kicks the pan, and you flip, up and over.
    const p0 = C(9, 0) + 0.2;
    popP = t >= p0 ? Math.min(1, prog(t, p0, T.leg)) : -1;
    hero.leg(clamp(prog(t, T.leg, T.kick)));
    const f = clamp(prog(t, T.kick, E(9) + 0.4));
    at.y += 1.3 * 4 * f * (1 - f);
    at.x += f * 0.6;
    rot = [-Math.PI / 2 + f * (500 / 180) * Math.PI, 0, 0.6];
    for (let k = 0; k < trail.length; k++) { const g = k / (trail.length - 1); if (g > f) break; trail[k].visible = true; trail[k].position.set(H.x + g * 0.6, H.y + 0.25 + 1.3 * 4 * g * (1 - g), H.z); }
  } else if (shot === 10 || shot === 11) {
    hero.visible = false;
    const M = maids[0];
    M.updateMatrixWorld(true);
    maid.visible = shot === 11 || t >= T.dry;
    M.visible = !maid.visible;
    maid.position.setFromMatrixPosition(M.matrixWorld);
    maid.position.y += 0.002;
    maid.rotation.set(-Math.PI / 2, 0, 0.2 + (shot === 11 ? Math.sin(t * 3) * 0.06 : 0));
    maid.updateMatrixWorld(true);
    maid.pop(-1);
    maid.cutaway(shot === 10 && t >= T.dry, maid.matrixWorld);
    if (shot === 10 && t >= T.dry) drawSection(maid, t, { dry: true });
  } else if (shot === 12) {
    popP = t >= T.tiny ? prog(t, T.tiny, T.tiny + 1.0) : -1;
    hero.leg(popP > 0 ? clamp(prog(t, T.tiny + 0.25, T.tiny + 0.55)) : 0);
    const f = clamp(prog(t, T.tiny + 0.55, T.flipEnd + 0.3));
    at.y += 1.2 * 4 * f * (1 - f);
    rot = [-Math.PI / 2 + f * (500 / 180) * Math.PI, 0, 0.6];
  } else {
    popP = 1;
  }
  if (hero.visible) {
    hero.position.copy(at);
    hero.rotation.set(...rot);
    hero.updateMatrixWorld(true);
    hero.pop(popP);
    hero.cutaway(cut && popP < 0, hero.matrixWorld);
    if (cut && popP < 0) drawSection(hero, t, { heat, goo });
  }

  /* The camera. */
  aim(track(t, KEYS), shot === 0 && t < K(0, 1) ? 0.004 : 0.002);

  /* The overlays. */
  hook.update(t);
  const showChip = (html, from) => { chip.innerHTML = html; chip.style.opacity = String(clamp(prog(t, from - 0.1, from + 0.1))); };
  chip.style.opacity = '0';
  if (shot === 1 && t >= T.water) showChip('💧 14% water', T.water + 0.1);
  if (shot === 2 && t >= T.hundred) showChip(`🌡️ ${Math.round(lerp(20, 100, smooth(prog(t, T.hundred - 0.4, T.hundred + 0.6))))}°C`, T.hundred);
  if (shot === 4) showChip(t < T.goo ? `⏲️ ${(lerp(1, 9, smooth(prog(t, T.nine - 0.6, T.nine + 0.5)))).toFixed(0)}× air pressure` : '🫠 starch → goo', t < T.goo ? CUT[4] + 0.15 : T.goo);
  if (shot === 5) showChip(t < T.eighty ? '🌡️ 170°C · ⅓ pop' : '🌡️ 180°C · almost all', t < T.eighty ? T.third - 0.2 : T.eighty + 0.1);
  if (shot === 6 && t >= C(6, 4)) showChip('💥 up to 50× bigger', C(6, 4));
  if (shot === 7 && t >= T.steamOut) showChip('🔊 pop = steam escaping', T.steamOut);
  if (shot === 9 && t >= T.leg) showChip(t < T.flip ? '🦵 a leg of starch' : '🤸 backflip!', t < T.flip ? T.leg : T.flip);
  if (shot === 10 && t >= T.dry) showChip('💧 not enough water', T.dry + 0.1);
  if (shot === 11) showChip('Too dry to fly 🥲', CUT[11] + 0.1);
  rec.style.opacity = String(shot === 8 ? clamp(prog(t, T.rec, T.rec + 0.15)) : 0);
  credit.style.opacity = String(shot === 13 ? clamp(prog(t, T.credit + 0.15, T.credit + 0.35)) : 0);
  tagline.style.opacity = String(shot === 13 ? clamp(prog(t, T.credit + 0.45, T.credit + 0.65)) : 0);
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
  // A driving beat under a fast story; its first scene a moment long so the hook isn't muffled.
  music: { mood: 'luxe', seed: 2015, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[5], kind: 'statement' }, { start: CUT[5], end: CUT[10], kind: 'device' }, { start: CUT[10], end: CUT[13], kind: 'statement' }, { start: CUT[13], end: DURATION, kind: 'end' }] },
  // The cover: the whole hook in, as you explode.
  info: { cover: +Math.min(E(0) + 0.1, CUT[1] - 0.3).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Avenir Next"') },
});
