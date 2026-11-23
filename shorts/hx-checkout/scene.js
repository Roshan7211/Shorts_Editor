/*
 * HEXAVO #2 "Unexpected item in the bagging area". One place, a self-checkout in a bright supermarket, one beat a line:
 *
 *   0  hook: the lamp flashes red, the screen says "Unexpected item"; the headline pops in (the cover)
 *   1  the bagging area turns see-through: the scales; the sugar is scanned; the till looks up its weight
 *   2  the sugar lands in the bag: the scales feel 1 kg, tick
 *   3  right weight, green; the milk goes in for an apple: wrong weight, red, everything stops
 *   4  an elbow leans on it, a handbag is put down, the bag is lifted: each time the numbers jump
 *   5  a birthday card is too light to feel: "please place the item"... it's already there
 *   6  just the maths: expected = felt, green
 *   7  the camera above the till; a cereal box slips past unscanned; the screen plays the replay
 *   8  the end card: HEXAVO, follow, the question
 *
 * Facts in script.js; the place in world.js; the account's labels and end card in kit/hexavo.js.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { BRAND, FONT, accent, brandHook, endCard, keyLabel } from './hexavo.js';
import { QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { SCAN, SHELF, buildApple, buildArm, buildCamera, buildCard, buildCereal, buildHandbag, buildMilk, buildShop, buildSugar, buildTill } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.1, gap: 0.12, pauses: { 0: 0.1, 2: 0.15, 3: 0.2, 4: 0.15, 5: 0.25, 6: 0.15, 7: 0.25 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.35;
const ASK = Math.max(starts[QUESTION.line], END + 0.55);
const CUT = starts.map((s, i) => (i ? s - 0.06 : 0)).slice(0, QUESTION.line);
const shotAt = (t) => { let s = 0; CUT.forEach((at, i) => { if (t >= at) s = i; }); return t >= END ? 9 : s; };
const at = (i, k, f = 0) => C(i, k) + f * ((k + 1 < VOICE[i].captions.length ? C(i, k + 1) : E(i)) - C(i, k));

const T = {
  heard: C(0, 1), know: C(0, 2),
  scales: C(1, 0), hidden: C(1, 1), scan: C(1, 2), looks: C(1, 3), should: C(1, 4),
  sugar: C(2, 0), kilo: C(2, 1), land: C(2, 2),
  right: C(3, 0), beep: C(3, 1), wrong: C(3, 2), stops: C(3, 3),
  moans: C(4, 0), lean: C(4, 1), handbag: C(4, 2), lift: C(4, 3), addup: C(4, 4),
  light: C(5, 0), card: C(5, 1), asks: C(5, 2), there: C(5, 3),
  thief: C(6, 0), maths: C(6, 1),
  twist: C(7, 0), cameras: C(7, 1), tills: C(7, 2), miss: C(7, 3), replay: C(7, 4), varr: C(7, 5), shopping: C(7, 6),
};
const DURATION = Math.ceil(Math.max(END + 3.0, ASK + VOICE[QUESTION.line].duration + 0.7) * 30) / 30;

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#f4f7ff',
  backdrop: ['#e8edf3', '#e8edf3'],
  envIntensity: 0.55,
  hemi: ['#ffffff', '#a39b90', 0.6],
  key: { color: '#fff6ea', intensity: 2.0, position: [2.2, 4.5, 3.2] },
  shadow: 2,
  lens: { focus: 2.5, aperture: 0.00003, maxblur: 0.004 },
  bloom: [0.1, 0.3, 2.2],
  softShadows: true,
  shadowMap: 4096,
  film: { grain: 0.02, vignette: 0.18, aberration: 0.0008, warmth: 0.015, saturation: 1.06, contrast: 1.05 },
});
scene.add(light.target);
const SUN = light.position.clone();
camera.near = 0.03; camera.far = 30; camera.updateProjectionMatrix();

const shop = buildShop();
const till = buildTill();
scene.add(shop, till);
// More tills down the row, out of focus behind.
for (const [x, z] of [[-1.7, -0.25], [1.75, -0.25]]) { const t2 = buildTill({ hero: false }); t2.position.set(x, 0, z); t2.show('welcome'); t2.light('#3ddc84', 0.6); scene.add(t2); }
const sugar = buildSugar(), cereal = buildCereal(), milk = buildMilk(), handbag = buildHandbag(), card = buildCard(), arm = buildArm(), cam = buildCamera();
const apples = [buildApple('#d62828'), buildApple('#7cb342'), buildApple('#d62828')];
scene.add(sugar, cereal, milk, handbag, card, arm, cam, ...apples);
cam.position.set(0.05, 2.3, 0.5);
apples.forEach((a, k) => a.position.set(-0.62 + k * 0.07, 0.815, 0.09 - k * 0.02));

// Where things rest.
const BAG = V(SHELF.x, SHELF.y + 0.008, SHELF.z - 0.02);
const HOME = { sugar: V(-0.8, 0.815, -0.04), milk: V(-0.66, 0.815, -0.06), cereal: V(-0.82, 0.815, 0.06) };
const GLASS = V(SCAN.x, SCAN.y + 0.06, SCAN.z);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const hook = brandHook(over, [
  { html: 'Unexpected item', at: 0.02, size: 80 },
  { html: accent('in the bagging area'), at: at(0, 0, 0.45), size: 62 },
  { html: 'How does it know?', at: T.know, size: 76 },
], { top: 262, fade: [starts[1] + 0.05, starts[1] + 0.3] });
const label = keyLabel(over, { top: 300 });
const end = endCard(over, { question: QUESTION.shown });
// The scales readout: what the till expects and what the scales feel.
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const panel = el({ left: '50%', top: '400px', width: '640px', marginLeft: '-320px', padding: '18px 26px 20px', boxSizing: 'border-box', borderRadius: '28px', background: 'rgba(255,255,255,.94)', border: `5px solid ${BRAND.navy}`, boxShadow: '0 18px 40px rgba(0,0,0,.3)', fontFamily: FONT, color: BRAND.navy, opacity: '0' });
const rowA = el({ position: 'relative', display: 'flex', justifyContent: 'space-between', fontSize: '44px', fontWeight: '700' }, panel);
const rowB = el({ position: 'relative', display: 'flex', justifyContent: 'space-between', fontSize: '44px', fontWeight: '800', marginTop: '8px' }, panel);
const verdict = el({ position: 'relative', textAlign: 'center', fontSize: '48px', fontWeight: '900', marginTop: '10px' }, panel);
function readout(t, from, { expect = null, felt = null, ok = null }) {
  const p = eBack(clamp(prog(t, from - 0.05, from + 0.18)));
  panel.style.opacity = String(clamp(p * 3));
  panel.style.transform = `scale(${0.8 + 0.2 * p})`;
  rowA.innerHTML = `<span>Should weigh</span><span>${expect ?? '…'}</span>`;
  rowB.innerHTML = `<span>Scales feel</span><span style="color:${ok === false ? '#d62828' : ok ? '#1f9d55' : BRAND.navy}">${felt ?? '…'}</span>`;
  verdict.innerHTML = ok === null ? '' : ok ? '<span style="color:#1f9d55">✓ Adds up</span>' : '<span style="color:#d62828">✗ Doesn\'t add up</span>';
  panel.style.borderColor = ok === false ? '#d62828' : ok ? '#1f9d55' : BRAND.navy;
}
const kg = (x) => `${x >= 0 ? '' : '−'}${Math.abs(x).toFixed(2)} kg`;
const plus = (x) => `${x >= 0 ? '+' : '−'}${Math.abs(x).toFixed(2)} kg`;

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 40]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
function frameLight(center, half) {
  light.target.position.copy(center);
  light.position.copy(center).add(SUN);
  const c = light.shadow.camera;
  if (c.right !== half) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); }
}
const push = (t, a, b, from, to) => mix(from, to, smooth(prog(t, a, b)));
const swoop = (t, a, from, to, len = 0.55) => mix(from, to, smooth(prog(t, a, a + len)));
/** A swoop that lands, then keeps drifting until `b` (a held camera reads as a freeze). */
const glide = (t, a, b, from, to, drift, len = 0.55) => (t < a + len ? swoop(t, a, from, to, len) : push(t, a + len, b, to, drift));

const VIEW = {
  hook: [0.27, 1.45, 2.35, 0.14, 1.36, -0.1, 40],
  hookIn: [0.26, 1.44, 2.22, 0.14, 1.36, -0.1, 40],
  xray: [0.95, 1.32, 1.3, 0.42, 0.86, 0, 40],
  xrayIn: [0.92, 1.3, 1.2, 0.42, 0.86, 0, 40],
  scan: [-0.12, 1.42, 0.95, -0.2, 0.9, 0.0, 40],
  scanIn: [-0.11, 1.4, 0.88, -0.19, 0.9, 0.0, 40],
  bag: [0.5, 1.62, 1.0, 0.42, 0.86, 0.0, 40],
  bagIn: [0.49, 1.58, 0.93, 0.42, 0.86, 0.0, 40],
  gags: [0.56, 1.6, 1.3, 0.43, 0.88, 0.08, 40],
  gagsIn: [0.55, 1.56, 1.2, 0.43, 0.88, 0.08, 40],
  card: [0.6, 1.4, 1.0, 0.52, 0.86, 0.1, 40],
  cardIn: [0.59, 1.37, 0.94, 0.52, 0.86, 0.1, 40],
  camUp: [0.3, 1.62, 1.45, 0.05, 2.15, 0.45, 40],
  camUpIn: [0.28, 1.64, 1.33, 0.05, 2.15, 0.45, 40],
  swipe: [-0.12, 1.5, 1.15, -0.12, 1.0, 0.0, 40],
  screen: [0.03, 1.5, 1.0, 0.03, 1.33, -0.19, 40],
  screenIn: [0.03, 1.49, 0.94, 0.03, 1.33, -0.19, 40],
  wide: [0.25, 1.55, 3.0, 0.1, 1.25, -0.1, 40],
  wideEnd: [0.27, 1.58, 3.2, 0.1, 1.25, -0.1, 40],
};

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const BEEP = 2349, ERR = 523;
  // The hook: the handbag lands, the till's error tones from the first frame.
  say(0, 'thud', 0.16, { pitch: 1.2 }); say(0.05, 'chime', 0.12, { pitch: ERR }); say(0.3, 'chime', 0.1, { pitch: ERR * 0.8 });
  // The scales appear; the sugar's beep; its landing; the tick.
  say(T.scales - 0.05, 'whoosh', 0.08, { dur: 0.5 });
  say(T.looks - 0.25, 'chime', 0.14, { pitch: BEEP });
  say(T.land, 'thud', 0.14, { pitch: 0.9 }); say(T.land + 0.35, 'chime', 0.1, { pitch: 1568 });
  // Right, wrong.
  say(T.beep, 'chime', 0.14, { pitch: BEEP }); say(T.stops, 'thud', 0.12, { pitch: 0.8 }); say(T.stops + 0.05, 'chime', 0.12, { pitch: ERR });
  // The gags: the lean, the handbag, the lift; each an error tone.
  say(T.lean + 0.25, 'chime', 0.1, { pitch: ERR }); say(T.handbag + 0.2, 'thud', 0.14, { pitch: 1.1 }); say(T.handbag + 0.3, 'chime', 0.1, { pitch: ERR });
  say(T.lift + 0.25, 'rustle', 0.1, { dur: 0.4 }); say(T.lift + 0.35, 'chime', 0.1, { pitch: ERR });
  // The card lands without a sound; the till asks anyway.
  say(T.asks, 'chime', 0.1, { pitch: 784 }); say(E(5) + 0.1, 'trombone', 0.12);
  // Just the maths: a happy tick.
  say(T.maths + 0.3, 'chime', 0.12, { pitch: 1568 }); say(T.maths + 0.4, 'chime', 0.1, { pitch: 2093 });
  // The camera: a whirr as it turns; the cereal slides past; the replay's tone.
  say(T.cameras, 'whoosh', 0.08, { dur: 0.4, pitch: 1.4 }); say(T.miss + 0.2, 'scrape', 0.08, { dur: 0.4 }); say(T.replay, 'chime', 0.12, { pitch: 880 }); say(T.varr + 0.05, 'whoosh', 0.1, { dur: 0.5, pitch: 0.7 });
  end.sounds(END).forEach((s) => sounds.push(s));
}

/* ---------------------------------------------------------------- render --- */

/** Moves `o` from `a` to `b` over p in an arc `h` high. */
function arcTo(o, a, b, p, h = 0.12) { o.position.lerpVectors(a, b, p); o.position.y += Math.sin(p * Math.PI) * h; }
/** Through the scanner: from the basket, across the glass (left to right), into the bag. */
function scanPath(o, t, t0, t1, t2, home, dest = BAG) {
  if (t < t0) { o.position.copy(home); return; }
  if (t < t1) {
    const p = smooth(prog(t, t0, t1));
    if (p < 0.4) arcTo(o, home, V(GLASS.x - 0.12, GLASS.y, GLASS.z), p / 0.4, 0.1);
    else o.position.set(lerp(GLASS.x - 0.12, GLASS.x + 0.12, (p - 0.4) / 0.6), GLASS.y, GLASS.z);
    return;
  }
  arcTo(o, V(GLASS.x + 0.12, GLASS.y, GLASS.z), dest, smooth(prog(t, t1, t2)), 0.14);
}

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  // Everything at rest; each beat sets what it shows.
  till.xray(0); till.lift(0); till.light('#3ddc84', 1); till.show('welcome');
  sugar.position.copy(HOME.sugar); sugar.rotation.set(0, 0.2, 0);
  milk.position.copy(HOME.milk); milk.rotation.set(0, 0, 0);
  cereal.position.copy(HOME.cereal); cereal.rotation.set(0, 0.3, 0);
  handbag.visible = false; card.visible = false; arm.visible = false;
  till.bag.position.set(SHELF.x, SHELF.y, SHELF.z - 0.02);
  panel.style.opacity = '0'; label.hide();
  const blink = (Math.floor(t * 3) % 2) ? 1 : 0.25;
  const LIST1 = [['Sugar 1kg', '£1.15']], LIST2 = [['Sugar 1kg', '£1.15'], ['Apples', '£0.45']], LIST3 = [['Sugar 1kg', '£1.15'], ['Apples', '£0.45'], ['Milk', '£1.25']];
  let view;

  if (shot === 0) {
    // The handbag has just been put down: red lamp blinking, the screen's warning; the camera eases in.
    handbag.visible = true; handbag.position.set(0.42, SHELF.y + 0.04 * Math.max(0, 1 - t * 4), 0.17); handbag.rotation.set(0, -0.3, 0);
    till.light('#ff3b3b', blink); till.show('unexpected');
    view = push(t, 0, CUT[1], VIEW.hook, VIEW.hookIn);
    frameLight(V(0.1, 0.9, 0), 1.4);
  } else if (shot <= 2) {
    // See-through bagging area; the sugar through the scanner and into the bag.
    till.xray(shot === 1 ? smooth(prog(t, T.scales - 0.1, T.scales + 0.4)) : 1);
    // The exploded view: plate and bag rise to show the scales, and settle again as the sugar is scanned.
    const up = shot === 1 ? 0.16 * smooth(prog(t, T.scales, T.scales + 0.45)) * (1 - smooth(prog(t, T.scan - 0.2, T.scan + 0.3))) : 0;
    till.lift(up);
    till.bag.position.y = SHELF.y + up;
    if (shot === 1 && t < CUT[1] + 0.5) {
      const p = smooth(prog(t, CUT[1], CUT[1] + 0.45));
      handbag.visible = true; handbag.position.set(0.42, SHELF.y + 0.5 * p, 0.17 + 0.4 * p); handbag.rotation.set(0, -0.3, 0.2 * p);
    }
    scanPath(sugar, t, T.scan - 0.1, T.looks + 0.05, shot === 2 ? T.land + 0.05 : Infinity, HOME.sugar);
    if (shot === 2 && t > T.land + 0.05) sugar.position.copy(BAG);
    const scanned = t > T.looks - 0.25;
    till.show(scanned ? 'list' : 'welcome', { items: scanned ? LIST1 : [], note: scanned ? '£1.15' : '' });
    if (shot === 1) {
      view = t < T.scan - 0.15 ? glide(t, CUT[1], T.scan - 0.15, VIEW.hookIn, VIEW.xray, VIEW.xrayIn, 0.6) : glide(t, T.scan - 0.15, CUT[2], VIEW.xrayIn, VIEW.scan, VIEW.scanIn, 0.5);
      if (t > starts[1] + 0.35) label.show(t < T.scan - 0.1 ? '⚖️ Hidden scales' : t < T.looks - 0.1 ? '📦 Scan it…' : '🔎 Looks up its weight', t < T.scan - 0.1 ? starts[1] + 0.35 : t < T.looks - 0.1 ? T.scan - 0.1 : T.looks - 0.1, t);
      if (t > T.should - 0.1) readout(t, T.should - 0.1, { expect: '1.00 kg' });
    } else {
      view = glide(t, CUT[2], CUT[3], VIEW.scanIn, VIEW.bag, VIEW.bagIn, 0.55);
      const landed = t > T.land + 0.05;
      readout(t, CUT[2], { expect: '1.00 kg', felt: landed ? kg(Math.min(1, prog(t, T.land + 0.05, T.land + 0.35))) : '0.00 kg', ok: t > T.land + 0.35 ? true : null });
      label.show('🍬 About a kilo', T.kilo - 0.05, t);
    }
    frameLight(V(0.2, 0.9, 0), 1.0);
  } else if (shot === 3) {
    // Right weight: beep, green. Then the milk goes in where an apple was scanned: red, stop.
    till.xray(1);
    sugar.position.copy(BAG);
    const wrong = t > T.wrong - 0.1;
    if (wrong) arcTo(milk, HOME.milk, V(BAG.x + 0.06, BAG.y, BAG.z + 0.02), smooth(prog(t, T.wrong - 0.1, T.stops - 0.05)), 0.2);
    const stopped = t > T.stops - 0.05;
    till.light(stopped ? '#ff3b3b' : '#3ddc84', stopped ? blink : 1);
    till.show(stopped ? 'unexpected' : 'list', { items: wrong ? LIST2 : LIST1, note: wrong ? '£1.60' : '£1.15' });
    if (!wrong) readout(t, CUT[3], { expect: '1.00 kg', felt: '1.00 kg', ok: true });
    else readout(t, T.wrong - 0.1, { expect: '🍎 0.20 kg', felt: stopped ? '🥛 1.10 kg' : '…', ok: stopped ? false : null });
    label.show(stopped ? '🛑 Everything stops' : t > T.wrong - 0.1 ? '❓ Wrong weight?' : '✅ Right weight', stopped ? T.stops - 0.05 : t > T.wrong - 0.1 ? T.wrong - 0.1 : CUT[3], t);
    view = glide(t, CUT[3], CUT[4], VIEW.bagIn, VIEW.gags, VIEW.gagsIn, 0.5);
    frameLight(V(0.3, 0.9, 0), 0.9);
  } else if (shot === 4) {
    // Three ways to upset it: lean, handbag, lift the bag. Each makes the scales jump.
    sugar.position.copy(BAG);
    const lean = t > T.lean - 0.1 && t < T.handbag - 0.1, bagDown = t > T.handbag - 0.1 && t < T.lift - 0.1, lifted = t > T.lift - 0.1;
    // The milk from the last beat goes back to the basket.
    if (t < CUT[4] + 0.5) arcTo(milk, V(BAG.x + 0.06, BAG.y, BAG.z + 0.02), HOME.milk, smooth(prog(t, CUT[4], CUT[4] + 0.45)), 0.25);
    // The arm leans in, and pulls back out of shot as the handbag comes.
    if (t > T.lean - 0.1 && t < T.handbag + 0.2) {
      arm.visible = true;
      const p = smooth(prog(t, T.lean - 0.1, T.lean + 0.2)), back = smooth(prog(t, T.handbag - 0.15, T.handbag + 0.15));
      arm.position.set(0.36, SHELF.y + 0.05 * (1 - p) + 0.1 * back, 0.15 + 0.5 * back); arm.rotation.set(0, 0.35, 0);
    }
    // The handbag is put down, then picked up and taken away just before the bag is lifted.
    if (t > T.handbag - 0.1 && t < T.lift + 0.15) {
      handbag.visible = true;
      const p = smooth(prog(t, T.handbag - 0.1, T.handbag + 0.2)), off = smooth(prog(t, T.lift - 0.35, T.lift + 0.1));
      handbag.position.set(0.47, SHELF.y + 0.25 * (1 - p) + 0.5 * off, 0.17 + 0.35 * off); handbag.rotation.set(0, -0.3, 0.2 * (1 - p));
    }
    if (lifted) {
      // Lifted, then put back down once the point is made.
      const p = smooth(prog(t, T.lift - 0.1, T.lift + 0.3)) * (1 - smooth(prog(t, T.addup + 0.5, T.addup + 0.9)));
      till.bag.position.y = SHELF.y + 0.18 * p;
      sugar.position.y = BAG.y + 0.18 * p;
    }
    const jump = lean ? 2.4 : bagDown ? 0.9 : lifted ? -1.0 : 0;
    const bad = t > T.lean + 0.15;
    till.light(bad ? '#ff3b3b' : '#3ddc84', bad ? blink : 1);
    till.show(bad ? 'unexpected' : 'list', { items: LIST1, note: '£1.15' });
    readout(t, CUT[4], { expect: '+0.00 kg', felt: bad ? plus(jump) : '+0.00 kg', ok: bad ? false : null });
    if (t > T.lean - 0.1) label.show(lean ? '💪 Leaning on it' : bagDown ? '👜 Handbag down' : t < T.addup - 0.1 ? '🛍️ Bag lifted' : '🧮 Doesn\'t add up', lean ? T.lean - 0.1 : bagDown ? T.handbag - 0.1 : t < T.addup - 0.1 ? T.lift - 0.1 : T.addup - 0.1, t);
    view = push(t, CUT[4], CUT[5], VIEW.gagsIn, VIEW.gags);
    frameLight(V(0.4, 0.9, 0.1), 0.8);
  } else if (shot === 5) {
    // The birthday card: the scales don't notice it; the till asks for it anyway.
    sugar.position.copy(BAG);
    card.visible = true;
    const p = smooth(prog(t, T.card - 0.1, T.card + 0.3));
    card.position.set(0.6, SHELF.y + 0.003 + 0.12 * (1 - p), 0.16); card.rotation.set(0.3 * (1 - p), -0.4, 0);
    const asks = t > T.asks - 0.1;
    till.light(asks ? '#f59e0b' : '#3ddc84', asks ? blink : 1);
    till.show(asks ? 'place' : 'list', { items: [...LIST1, ['Birthday card', '£2.50']], note: '£3.65' });
    readout(t, CUT[5], { expect: '+0.04 kg', felt: '+0.00 kg', ok: t > T.card + 0.4 ? false : null });
    if (t > T.light - 0.05) label.show(t < T.asks - 0.1 ? '🎂 Too light to feel' : t < T.there - 0.05 ? '🙄 "Place the item"…' : '👀 It\'s already there', t < T.asks - 0.1 ? T.light - 0.05 : t < T.there - 0.05 ? T.asks - 0.1 : T.there - 0.05, t);
    view = glide(t, CUT[5], CUT[6], VIEW.gags, VIEW.card, VIEW.cardIn, 0.55);
    frameLight(V(0.45, 0.9, 0.1), 0.7);
  } else if (shot === 6) {
    // Just the maths: back to the sugar alone, the numbers matching, green.
    sugar.position.copy(BAG);
    till.light('#3ddc84', 1);
    till.show('list', { items: LIST1, note: '£1.15' });
    readout(t, CUT[6], { expect: '1.00 kg', felt: '1.00 kg', ok: t > T.maths - 0.05 ? true : null });
    if (t > T.thief - 0.05) label.show(t < T.maths - 0.05 ? '🙅 Not calling you a thief' : '🧮 Just maths', t < T.maths - 0.05 ? T.thief - 0.05 : T.maths - 0.05, t);
    view = glide(t, CUT[6], CUT[7], VIEW.cardIn, VIEW.bag, VIEW.bagIn, 0.55);
    frameLight(V(0.3, 0.9, 0), 0.9);
  } else if (shot === 7) {
    // The camera above the till; a cereal box slides past the glass without a beep; the replay on the screen.
    sugar.position.copy(BAG);
    if (t > T.miss - 0.1) {
      const p = smooth(prog(t, T.miss - 0.1, T.replay - 0.05));
      // Lifted high over the glass (no beep) and into the bag.
      if (p < 0.5) arcTo(cereal, HOME.cereal, V(GLASS.x, GLASS.y + 0.18, GLASS.z), p / 0.5, 0.05);
      else arcTo(cereal, V(GLASS.x, GLASS.y + 0.18, GLASS.z), V(BAG.x - 0.06, BAG.y, BAG.z - 0.03), (p - 0.5) / 0.5, 0.05);
    }
    const replaying = t > T.replay - 0.05;
    till.light(replaying ? '#ff3b3b' : '#3ddc84', replaying ? blink : 1);
    till.show(replaying ? 'replay' : 'list', { items: LIST1, note: '£1.15', p: replaying ? Math.round(((t - T.replay) * 0.35 % 1) * 30) / 30 : 0 });
    if (t < T.miss - 0.1) view = glide(t, CUT[7], T.miss - 0.1, VIEW.bagIn, VIEW.camUp, VIEW.camUpIn, 0.6);
    else if (t < T.replay - 0.1) view = swoop(t, T.miss - 0.1, VIEW.camUpIn, VIEW.swipe, 0.5);
    else view = glide(t, T.replay - 0.1, END, VIEW.swipe, VIEW.screen, VIEW.screenIn, 0.5);
    if (t > T.cameras - 0.05) label.show(t < T.miss - 0.1 ? '📹 Cameras above the tills' : t < T.replay - 0.1 ? '🙈 Missed a scan?' : '⏪ Instant replay', t < T.miss - 0.1 ? T.cameras - 0.05 : t < T.replay - 0.1 ? T.miss - 0.1 : T.replay - 0.1, t);
    frameLight(V(0.0, 1.0, 0), 1.2);
  } else {
    // The end: the whole till again, easing back.
    sugar.position.copy(BAG);
    till.light('#3ddc84', 1); till.show('list', { items: LIST1, note: '£1.15' });
    view = glide(t, END - 0.05, DURATION, VIEW.screenIn, VIEW.wide, VIEW.wideEnd, 1.1);
    frameLight(V(0.1, 0.9, 0), 1.4);
  }
  // The birthday card stays where it was put.
  if (shot >= 6) { card.visible = true; card.position.set(0.6, SHELF.y + 0.003, 0.16); card.rotation.set(0, -0.4, 0); }
  // The aisle sign crowds the look up at the camera; nothing else sees it from these angles.
  shop.sign.visible = shot !== 7;
  aim(view);

  hook.update(t);
  end.update(t, shot === 9 ? END : Infinity, ASK);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((s, line) => ({ t: line === QUESTION.line ? ASK : s, line })),
  mix: { voice: 'clear', sounds: 0.4 },
  music: { mood: 'whimsy', seed: 2611, level: 0.28, warm: true, scenes: [{ start: 0, end: CUT[1], kind: 'device' }, { start: CUT[1], end: CUT[4], kind: 'hero' }, { start: CUT[4], end: CUT[7], kind: 'device' }, { start: CUT[7], end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }], drops: [CUT[4], CUT[7]] },
  info: { cover: +(T.know + 0.6).toFixed(2), duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), end: +END.toFixed(2), ask: +ASK.toFixed(2), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 72px Montserrat') },
});
