/*
 * HEXAVO's Diwali greeting for Instagram (8 Nov 2026). Music only, no narration; about 20 s, one continuous move:
 *
 *   0-3    close on one clay diya at the edge of the rangoli: it catches and flickers alight
 *   3-7    the camera rises; the ring of diyas lights round the rangoli, then the steps and the door;
 *          the lanterns glow and the fairy lights come on along the roof
 *   7-8.5  the camera pulls back and tilts up past the roof to the night sky
 *   8.5-20 fireworks over the rooftops; "शुभ दीपावली / Happy Diwali" in gold; a wish; Team HEXAVO
 *
 * The place in world.js. Deities and religious symbols are left out on purpose: the lights are the subject.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, eBack, prog, smooth } from './common3d.js';
import { RANGOLI, WALL, buildFireworks, buildHome, buildNight, diya } from './world.js';

const DURATION = 20;
const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* --------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light, bokeh } = createStage({
  fov: 40,
  tint: '#1a1d3a',
  backdrop: ['#05061a', '#2a1f5c'],
  envIntensity: 0.18,
  hemi: ['#3b4a8f', '#24140f', 0.35],
  key: { color: '#9fb4ff', intensity: 0.5, position: [-3, 6, 4] },
  shadow: 3,
  lens: { focus: 1, aperture: 0.00004, maxblur: 0.006 },
  bloom: [0.6, 0.45, 1.1],
  softShadows: true,
  shadowMap: 2048,
  film: { grain: 0.025, vignette: 0.3, aberration: 0.0008, warmth: 0.05, saturation: 1.1, contrast: 1.06 },
});
camera.near = 0.02; camera.far = 200; camera.updateProjectionMatrix();

const home = buildHome();
const night = buildNight();
scene.add(home.group, night);

// The diyas: a ring round the rangoli (the front one first), three on each step, two big ones by the door.
const lamps = [];
for (let k = 0; k < 16; k++) {
  const a = Math.PI / 2 + (k / 16) * Math.PI * 2;
  lamps.push({ d: diya(home.group, RANGOLI.x + Math.cos(a) * (RANGOLI.r + 0.07), RANGOLI.z + Math.sin(a) * (RANGOLI.r + 0.07), 0, 1, k), order: Math.min(k, 16 - k) });
}
for (let s = 0; s < 3; s++) for (const x of [-0.75, 0, 0.75]) lamps.push({ d: diya(home.group, x - s * 0.0, WALL + 0.38 - s * 0.16 - 0.16 + 0.1, 0.15 * (s + 1), 1, 20 + s * 3 + x), order: 9 + s });
for (const x of [-0.82, 0.82]) lamps.push({ d: diya(home.group, x, WALL + 0.08, 0.45, 1.8, 40 + x), order: 12 });
// When each lights: the front diya first, then round the ring both ways, then up the steps.
const FIRST = -0.3, WAVE = [2.9, 6.6];
const litAt = (order) => (order === 0 ? FIRST : lerp(WAVE[0], WAVE[1], order / 12));

// Warm light from the diyas (a few lights for the many lamps), the door's glow, and the fireworks' flash.
const warm = [V(-0.45, 0.25, 0.35), V(0.45, 0.25, 0.35), V(0.025, 0.09, 0.93), V(0, 0.8, WALL + 0.5)].map((p, k) => { const l = new THREE.PointLight('#ffa64d', 0, k === 2 ? 0.9 : 3, k === 2 ? 2 : 1.6); l.position.copy(p); scene.add(l); return l; });
const flashLight = new THREE.DirectionalLight('#ffd6a0', 0); flashLight.position.set(0, 20, -20); scene.add(flashLight);

// The fireworks over the rooftops.
const G = '#ffd166', O = '#ff8c1a', P = '#ff3d8b', M = '#d63bff', C = '#3ce7ff', B = '#4d7cff', W = '#ffffff', R = '#ff3b3b', N = '#5dff7a';
const SHOWS = [
  { t: 8.7, at: [-3, 16, -24], colours: [G, O], kind: 'peony', n: 130 },
  { t: 9.5, at: [4, 19, -27], colours: [P, M, W], kind: 'peony', n: 120 },
  { t: 10.3, at: [0, 17.5, -30], colours: [N, C], kind: 'ring', n: 44, size: 11 },
  { t: 11.1, at: [-5, 21, -28], colours: [G], kind: 'willow', n: 120, size: 6 },
  { t: 11.8, at: [3.5, 14, -22], colours: [B, W], kind: 'peony', n: 110 },
  { t: 12.6, at: [-1, 18, -26], colours: [R, G], kind: 'peony', n: 130, crackle: true },
  { t: 13.3, at: [5, 18, -30], colours: [M, P], kind: 'ring', n: 44, size: 11 },
  { t: 14.0, at: [-4, 13, -22], colours: [N, G], kind: 'peony', n: 110 },
  { t: 14.8, at: [1.5, 20, -27], colours: [G, O], kind: 'willow', n: 140, size: 7 },
  { t: 15.5, at: [-3.5, 17, -25], colours: [P, W], kind: 'peony', n: 120 },
  { t: 16.1, at: [4, 15, -23], colours: [O, G], kind: 'peony', n: 120 },
  { t: 16.8, at: [0, 18, -31], colours: [G], kind: 'ring', n: 48, size: 12 },
  { t: 17.4, at: [-5, 19, -27], colours: [C, B], kind: 'peony', n: 120 },
  { t: 18.0, at: [3, 21, -28], colours: [M, G], kind: 'peony', n: 130, crackle: true },
  { t: 18.5, at: [-1.5, 15, -22], colours: [G, W], kind: 'willow', n: 130, size: 6 },
  { t: 19.0, at: [5, 18, -26], colours: [N, C], kind: 'ring', n: 44, size: 11 },
  // Far away, smaller and lower, for depth.
  { t: 9.9, at: [9, 11, -48], colours: [G], kind: 'peony', n: 70, size: 4.5 },
  { t: 12.0, at: [-10, 12, -50], colours: [P], kind: 'peony', n: 70, size: 4.5 },
  { t: 13.8, at: [8, 13, -52], colours: [C], kind: 'peony', n: 70, size: 4.5 },
  { t: 16.4, at: [-9, 11, -48], colours: [O], kind: 'willow', n: 70, size: 4 },
  { t: 17.8, at: [10, 12, -50], colours: [N], kind: 'peony', n: 70, size: 4.5 },
];
const fireworks = buildFireworks(SHOWS);
scene.add(fireworks.points, fireworks.smoke);

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const GOLD = 'linear-gradient(180deg, #fff3b0 0%, #ffd166 45%, #e09a1f 100%)';
const hindi = el({ left: '0', right: '0', top: '300px', textAlign: 'center', fontFamily: "'Kohinoor Devanagari', 'Devanagari Sangam MN', 'Noto Sans Devanagari', sans-serif", fontWeight: '600', fontSize: '64px', color: '#ffe7a3', textShadow: '0 0 18px rgba(255,180,60,.8), 0 4px 10px rgba(0,0,0,.6)', opacity: '0' }, over, 'शुभ दीपावली');
// An upright serif on one straight baseline (the script face sloped and bounced, and its tails were clipped).
const happy = el({ left: '0', right: '0', top: '384px', textAlign: 'center', fontFamily: "'Didot', 'Bodoni 72', 'Playfair Display', serif", fontWeight: '700', fontSize: '124px', lineHeight: '1', letterSpacing: '.03em', whiteSpace: 'nowrap', opacity: '0' }, over);
const happyFace = el({ position: 'relative', display: 'inline-block', padding: '6px 10px 22px', background: GOLD, backgroundSize: '100% 140%', webkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 0 14px rgba(255,170,40,.75)) drop-shadow(0 6px 10px rgba(0,0,0,.6))' }, happy, 'Happy Diwali');
const wish = el({ left: '0', right: '0', top: '590px', textAlign: 'center', fontFamily: "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif", fontWeight: '700', fontSize: '44px', color: '#ffffff', lineHeight: '1.3', textShadow: '0 0 12px rgba(0,0,0,.8), 0 3px 8px rgba(0,0,0,.7)', opacity: '0' }, over, 'May your home be full of light,<br>joy and success 🪔');
const pop = (node, t, at, base = 'translateX(0)') => { const p = eBack(clamp(prog(t, at, at + 0.45))); node.style.opacity = String(clamp(prog(t, at, at + 0.3))); node.style.transform = `${base} scale(${0.75 + 0.25 * p})`; };

/* -------------------------------------------------------------- the camera --- */

// One continuous move through keyframes: [t, position, look].
const KEYS = [
  [0, [0.15, 0.11, 1.22], [0.01, 0.035, 0.93]],
  [2.6, [0.12, 0.3, 1.55], [0, 0.03, 0.75]],
  [6.4, [0, 1.95, 2.7], [0, 0.15, -0.15]],
  [8.4, [0, 3.3, 6.4], [0, 15.2, -20]],
  [20, [0, 3.45, 7.0], [0, 15.6, -20]],
];
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function cameraAt(t) {
  let k = 0;
  while (k < KEYS.length - 2 && t > KEYS[k + 1][0]) k++;
  const [t0, p0, l0] = KEYS[k], [t1, p1, l1] = KEYS[k + 1];
  const p = k === KEYS.length - 2 ? clamp(prog(t, t0, t1)) : smooth(clamp(prog(t, t0, t1)));
  camPos.set(...p0.map((v, i) => lerp(v, p1[i], p)));
  camLook.set(...l0.map((v, i) => lerp(v, l1[i], p)));
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  bokeh.uniforms.focus.value = t < 7 ? camPos.distanceTo(camLook) : 30;
  bokeh.uniforms.aperture.value = lerp(0.00022, 0.00004, smooth(clamp(prog(t, 1.5, 5.5))));
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  let seed = 3;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const sid = () => Math.floor(rnd() * 1e6);
  const clearOfShow = (t, before = 0.25, after = 0.7) => !SHOWS.some((s) => t > s.t - before && t < s.t + after);
  // Diwali night all round, from the first second: shells booming far off, strings of firecrackers (ladi) rattling
  // in the lanes, now and then a single bomb going off nearer, a rocket whistling up somewhere.
  for (let t = 0.3; t < DURATION; t += (t < 8.4 ? 0.35 : 0.5) + rnd() * 0.8) {
    const pan = (rnd() - 0.5) * 1.0, pick = rnd(), quiet = t > 8.4 ? 0.3 : 1.5;
    if (pick < 0.45) {
      if (clearOfShow(t)) say(t, 'boom', (0.1 + rnd() * 0.1) * quiet, { type: rnd() < 0.3 ? 'salute' : 'peony', pitch: 0.8 + rnd() * 0.5, far: 0.7 + rnd() * 0.3, pan, seed: sid() });
    } else if (pick < 0.72) {
      say(t, 'ladi', (0.05 + rnd() * 0.05) * quiet, { dur: 1.2 + rnd() * 3, far: 0.55 + rnd() * 0.4, pan, seed: sid() });
    } else if (pick < 0.86) {
      if (clearOfShow(t)) say(t, 'boom', (0.12 + rnd() * 0.08) * quiet, { type: 'salute', pitch: 1.1 + rnd() * 0.3, far: 0.45 + rnd() * 0.25, pan, seed: sid() });
    } else {
      say(t, 'whistle', 0.04 * quiet, { dur: 0.8 + rnd() * 0.5, pan, seed: sid() });
      if (clearOfShow(t + 1.1)) say(t + 1.1, 'boom', 0.1 * quiet, { type: 'peony', far: 0.8, pan, seed: sid() });
    }
  }
  // Far off down the lanes, a string of crackers going while the first diya burns (never a dead-quiet moment).
  say(1.25, 'ladi', 0.09, { dur: 2.2, far: 0.85, pan: -0.35, seed: 777 });
  // A match struck for the first diya, and its flame catching; the others catch softly as the wave goes round.
  say(0.0, 'scrape', 0.14, { dur: 0.22, pitch: 1.6 }); say(0.12, 'whoosh', 0.14, { dur: 0.45, pitch: 0.55 });
  for (let o = 1; o <= 12; o += 2) say(litAt(o), 'whoosh', 0.04, { dur: 0.3, pitch: 0.6 });
  // The show. Each shell sounds like what it is: launch, whistle or hiss, the burst (heard a moment after the flash,
  // light being faster than sound), then what follows: crackle, the splits of a crossette, a willow's long hiss.
  for (const s of SHOWS) {
    const pan = Math.max(-0.5, Math.min(0.5, s.at[0] / 10));
    const far = s.at[2] < -40;
    const delay = Math.hypot(s.at[0], s.at[1], s.at[2] - 6) / 340;
    const base = Math.floor(s.t * 1000);
    const type = s.kind === 'willow' ? 'willow' : (s.colours.includes(W) && !s.crackle ? 'salute' : 'peony');
    const big = (s.n ?? 110) >= 130 || s.kind === 'willow';
    if (!far) { say(s.t - 1.05, 'launch', 0.18 + rnd() * 0.06, { pan: pan * 0.5, seed: base + 1 }); say(s.t - 1.0, 'whistle', 0.1 + rnd() * 0.05, { dur: 0.98, pan, seed: base + 2 }); }
    say(s.t + delay, 'boom', far ? 0.34 : (type === 'willow' ? 0.85 : 0.55 + rnd() * 0.12), { type, pitch: big ? 0.8 + rnd() * 0.1 : 0.95 + rnd() * 0.2, far: far ? 0.7 : 0.05 + rnd() * 0.1, pan, seed: base + 3 });
    if (type === 'willow') say(s.t + delay + 0.4, 'sizzle', 0.09, { dur: 2.6, pan, seed: base + 4 });
    else if (s.crackle) say(s.t + delay + 0.3, 'crackle', 0.22, { dur: 1.0, seed: base + 5, density: 1.9, pan });
    else if (s.kind === 'ring' || s.t === 16.1) say(s.t + delay + 0.25, 'crossette', 0.18, { pan, seed: base + 6 });
    else if (type !== 'salute') say(s.t + delay + 0.35, 'crackle', 0.09, { dur: 1.2, seed: base + 7, density: 0.7, pan });
  }
}

/* ---------------------------------------------------------------- render --- */

function render(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  cameraAt(t);
  // Diyas.
  let lit = 0;
  lamps.forEach(({ d, order }) => { const on = smooth(clamp(prog(t, litAt(order), litAt(order) + 0.35))); d.set(on, t); lit += on; });
  const glow = lit / lamps.length;
  warm.forEach((l, k) => { l.intensity = (k === 3 ? 2.0 * smooth(clamp(prog(t, 6.2, 7.0))) : (k === 2 ? 0 : 0.9 * glow) + (k === 2 ? 0.05 * smooth(clamp(prog(t, FIRST, FIRST + 0.4))) * (1 + 0.15 * Math.sin(t * 9) + 0.08 * Math.sin(t * 23)) : 0)) * (1 + 0.04 * Math.sin(t * 11 + k)); });
  // Lanterns and fairy lights switch on as the wave reaches the door.
  const deco = smooth(clamp(prog(t, 6.6, 7.4)));
  home.lanterns.forEach((L) => L.set(deco));
  home.fairy(deco, t);
  // Fireworks, and their flash on the house.
  const { flash, colour } = fireworks.update(t);
  flashLight.intensity = 0.8 * flash;
  if (flash > 0) flashLight.color.copy(colour);
  // The sky brightens for a moment with each burst, in its colour.
  night.dome.material.color.setRGB(1 + 0.5 * flash * colour.r, 1 + 0.5 * flash * colour.g, 1 + 0.5 * flash * colour.b);
  // Words.
  [hindi, happy, wish].forEach((n) => { n.style.opacity = '0'; });
  if (t > 9.0) pop(hindi, t, 9.0);
  if (t > 9.25) pop(happy, t, 9.25);
  if (t > 10.6) pop(wish, t, 10.6);
  // A slow shimmer across the gold words.
  happyFace.style.backgroundPosition = `0 ${50 + Math.sin(t * 1.5) * 20}%`;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  // No music: the night's own sound, fireworks in open air.
  mix: { space: 'outdoor', loudness: -18 },
  info: { cover: 12.2, duration: DURATION, fonts: { serif: document.fonts.check("700 124px 'Didot'"), deva: document.fonts.check("64px 'Kohinoor Devanagari'") } },
});
