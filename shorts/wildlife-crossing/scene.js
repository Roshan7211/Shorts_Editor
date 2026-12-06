/*
 * "A bridge for animals, over ten lanes of motorway" (Los Angeles, opened 2 Dec 2026). See script.js for the facts.
 * 3D, modern and bright; drawn on the cloud Mac (1.5x supersampling, 3-sample motion blur, real shop-style reflections off the sky).
 *   0 a deer at the road edge, traffic rushing          1 aerial: the freeway splits the hills; 📍 Los Angeles
 *   2 piers rise, deck segments drop in, ANIMALS ONLY   3 day counter, cranes, then record rain stalls the work
 *   4 the price counter £42M -> £88M while the deck finishes   5 soil, then trees and plants pop in
 *   6 road-level view, the ten lanes light up one by one       7 ribbon, then the cut
 *   8 night camera: coyotes trot across               9 a NOT YET OPEN sign they ignore
 *  10 dawn: cars below, deer + coyotes above          11 the pull-up: two worlds      12 question + follow
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth, rng } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { makeSky } from './sky.js';
import { DECK, hillY, buildSite, buildDeer, buildCoyote, walk } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const back = (q) => (q <= 0 ? 0 : 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2);
const DEG = Math.PI / 180;
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.12, pauses: {} });
const { starts, C, E } = clock;
const Q = QUESTION.line;
const END = E(Q - 1) + 0.35;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[Q], FOLLOW_AT + 0.35);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[Q].duration + 0.7) * 30) / 30;
const BEATS = [];
LINES.slice(0, Q).forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 55, tint: '#eef2f6', backdrop: ['#4f86d0', '#cfe0f0'], envIntensity: 0.55,
  hemi: ['#dfeaff', '#8a8466', 0.4], key: { color: '#fff1dc', intensity: 3.0, position: [60, 90, 40] }, shadow: 60,
  lens: { focus: 40, aperture: 0.00002, maxblur: 0.001 }, bloom: null, ao: { radius: 1.2, thickness: 2, blend: 0.5 }, softShadows: true, shadowMap: 4096, ss: 1.5,
  film: { grain: 0.01, vignette: 0.18, aberration: 0.0007, warmth: 0.03, saturation: 1.1, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
camera.near = 0.2; camera.far = 4000; camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.06;
for (const pass of composer.passes) if (pass._overrideVisibility) pass._overrideVisibility = function () {
  const cache = this._visibilityCache;
  this.scene.traverse((o) => { if (o.visible && (o.isPoints || o.isLine || o.isSprite || (o.isMesh && o.material.transparent && !o.material.depthWrite) || (o.isMesh && o.userData.noAO))) { o.visible = false; cache.push(o); } });
};
const DAYSKY = makeSky(renderer, { elevation: 52, azimuth: 200, turbidity: 1.6, rayleigh: 2.2, mie: 0.003, cover: 0.3, seed: 4 });
const GREY = makeSky(renderer, { elevation: 40, azimuth: 200, turbidity: 6, rayleigh: 1.2, mie: 0.02, cover: 0.95, cloudTint: '#8d96a3', seed: 9 });
const GOLD = makeSky(renderer, { elevation: 14, azimuth: 235, turbidity: 2.2, rayleigh: 2.6, mie: 0.004, cover: 0.3, cloudTint: '#ffd3a4', seed: 8 });
const NIGHT = makeSky(renderer, { elevation: -4, azimuth: 250, turbidity: 2.2, rayleigh: 2.4, mie: 0.003, cover: 0.2, cloudTint: '#7c86c8', seed: 2 });
const fog = new THREE.Fog('#c9d8e8', 500, 3200); scene.fog = fog;

const world = new THREE.Group(); scene.add(world);
const site = buildSite(world);
const deer1 = buildDeer(), deer2 = buildDeer(), deer3 = buildDeer(), deer4 = buildDeer(), coyA = buildCoyote(), coyB = buildCoyote(), coyC = buildCoyote(), coyD = buildCoyote(), coyE = buildCoyote();
const animals = [deer1, deer2, deer3, deer4, coyA, coyB, coyC, coyD, coyE];
animals.forEach((a) => { a.scale.setScalar(2.3); a.visible = false; scene.add(a); });

// Rain: thin falling streaks in a box that follows the camera.
const NR = 700;
const rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.04, 1.4, 0.04), new THREE.MeshBasicMaterial({ color: '#dfe9f5', transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false }), NR);
rain.userData.noAO = true; rain.frustumCulled = false; rain.visible = false; scene.add(rain);
const rr = rng(21); const rd = Array.from({ length: NR }, () => ({ x: (rr() - 0.5) * 120, y: rr() * 60, z: (rr() - 0.5) * 120, v: 28 + rr() * 8 }));
const dm = new THREE.Object3D();
// Ribbon confetti.
const NC = 90;
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.28, 0.16), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NC); confetti.userData.noAO = true; confetti.frustumCulled = false; confetti.visible = false; scene.add(confetti);
const cd = []; for (let i = 0; i < NC; i++) { confetti.setColorAt(i, new THREE.Color().setHSL(rr(), 0.9, 0.58)); cd.push({ vx: (rr() - 0.5) * 7, vy: 4 + rr() * 5, vz: (rr() - 0.5) * 5, s: rr() * 6, w: 4 + rr() * 8 }); }

/* ---------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const headline = el({ left: '60px', right: '60px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '90px', lineHeight: '1.02', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `A bridge <span style="color:#7dffb0">for animals</span><br>over 10 lanes 🦌`;
el({ position: 'relative', color: '#06182a', webkitTextStroke: '28px #06182a', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = (top, bg, color, size, pad = '12px 32px') => { const w = el({ left: '0', right: '0', top: `${top}px`, textAlign: 'center', opacity: '0' }); const i = el({ position: 'relative', display: 'inline-block', padding: pad, borderRadius: '28px', background: bg, color, fontFamily: FONT, fontWeight: '900', fontSize: `${size}px`, boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap', transformOrigin: '50% 50%' }, w); return { w, i }; };
const place = chip(640, 'rgba(22,26,36,.88)', '#fff', 46);
const dayC = chip(1330, 'rgba(255,214,64,.96)', '#1b1b1b', 70);
const priceC = chip(1330, 'rgba(255,214,64,.96)', '#1b1b1b', 78);
const laneC = chip(1330, 'rgba(47,208,255,.96)', '#06182a', 76);
const rainC = chip(1230, 'rgba(40,52,76,.9)', '#fff', 50);
const show = (c, q, text) => { c.w.style.opacity = q > 0.01 ? '1' : '0'; c.i.style.transform = `scale(${Math.max(0.01, q)})`; if (text !== undefined && c.i.innerHTML !== text) c.i.innerHTML = text; };
// Night-camera overlay.
const cam = el({ left: '0', top: '0', width: '1080px', height: '1920px', opacity: '0' });
el({ left: '70px', top: '230px', fontFamily: 'Menlo, Courier, monospace', fontWeight: '700', fontSize: '44px', color: '#e8ffe8', textShadow: '0 0 6px #000' }, cam, '<span style="color:#ff3b30">●</span> REC&nbsp;&nbsp;CAM 02');
const camTime = el({ right: '70px', top: '230px', fontFamily: 'Menlo, Courier, monospace', fontWeight: '700', fontSize: '44px', color: '#e8ffe8', textShadow: '0 0 6px #000' }, cam, '03:14:07');
el({ left: '0', top: '0', width: '1080px', height: '1920px', background: 'repeating-linear-gradient(0deg, rgba(0,0,0,.18) 0 2px, rgba(0,0,0,0) 2px 5px)', mixBlendMode: 'multiply' }, cam);
el({ left: '40px', top: '210px', width: '1000px', height: '1500px', border: '3px solid rgba(232,255,232,.55)', borderRadius: '14px' }, cam);
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the story clock --- */

const T_PIERS = [at(2) + 0.1, at(2, 1) + 0.2];
const T_RAIN = [at(3, 1) - 0.15, at(3, 1) + 2.0];
const T_DAYS = [at(3) + 0.1, at(4) + 0.2];
const T_PRICE = [at(4) + 0.15, at(4, 1) + 0.9];
const T_SOIL = [at(5) + 0.1, at(5) + 1.3];
const T_PLANT = [at(5, 1) - 0.1, at(5, 1) + 2.3];
const T_LANES = [at(6) + 0.2, at(6, 1) + 1.8];
const T_CUT = C(7, 1) - 0.15;
const NC_ON = at(7, 1) + 0.3, NC_OFF = at(10) - 0.1;
const deckProg = (t) => 0.5 * ease(t, at(2, 1), at(3, 1) - 0.1) + 0.5 * ease(t, T_RAIN[1] - 0.2, at(4) + 0.9);
const rainAmt = (t) => ease(t, T_RAIN[0], T_RAIN[0] + 0.6) * (1 - ease(t, T_RAIN[1] - 0.5, T_RAIN[1] + 0.3));
const isNight = (t) => t >= NC_ON && t < NC_OFF;

/* -------------------------------------------------------------- the camera --- */

const shot = (a, ...keys) => ({ a, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const SHOTS = [
  shot(0, [0, [-100, 4.6, 40], [-72, 2.6, 17], 60], [at(0, 1), [-98, 4.4, 39], [-70, 2.4, 16], 58], [at(1) - 0.01, [-96, 4.6, 38], [-68, 2.2, 15], 58]),
  shot(at(1), [at(1), [-62, 26, 64], [0, 5, 4], 62], [at(1, 1), [-88, 48, 98], [0, 6, 2], 60], [at(2), [-94, 54, 106], [0, 6, 2], 60]),
  shot(at(2), [at(2), [-72, 36, 82], [0, 6, 0], 62], [at(2, 1), [-62, 32, 68], [0, 6.5, 0], 62], [at(3) - 0.01, [-58, 30, 62], [0, 7, 0], 62]),
  shot(at(3), [at(3), [64, 34, 72], [0, 9, 4], 62], [at(3, 1), [52, 30, 62], [0, 8, 2], 62], [at(4) - 0.01, [44, 26, 56], [0, 8, 0], 62]),
  shot(at(4), [at(4), [-48, 5.5, -20.6], [0, 8, 0], 62], [at(4, 1), [-36, 6.5, -20.6], [0, 8, 2], 60], [at(5) - 0.01, [-28, 7.5, -20.6], [0, 8, 4], 58]),
  shot(at(5), [at(5), [-34, 20, 44], [0, 8.5, 12], 62], [at(5, 1), [-26, 16, 38], [0, 8.6, 14], 60], [at(6) - 0.01, [-18, 13, 34], [0, 9, 14], 60]),
  shot(at(6), [at(6), [-66, 2.6, 0.2], [0, 6.8, 0], 62], [at(6, 1), [-52, 2.8, 0.2], [0, 6.8, 0], 60], [at(7) - 0.01, [-40, 3.4, 0.2], [0, 7.2, 0], 58]),
  shot(at(7), [at(7), [-12, 11.5, 42], [0, 9, 24], 58], [at(7, 1), [-8, 11, 38], [0, 9, 24], 56], [NC_ON, [-6, 10.5, 36], [0, 9, 24], 56]),
  shot(NC_ON, [NC_ON, [6, 17, -34], [0, 8.4, 6], 62], [at(8, 1), [5, 16.5, -33], [0, 8.4, 5], 62], [at(9) - 0.01, [4.5, 16, -32], [0, 8.4, 4], 62]),
  shot(at(9), [at(9), [9, 13.5, 2], [1.0, 8.4, 17], 58], [at(9, 1), [8, 13, 4], [1.0, 8.4, 18], 56], [NC_OFF - 0.01, [7.5, 12.6, 6], [1.0, 8.4, 18.5], 56]),
  shot(at(10), [at(10), [-30, 22, 10], [0, 8.6, 16], 58], [at(10, 1), [-28, 21, 4], [0, 8.6, 10], 56], [at(11), [-27, 21, -2], [0, 8.6, 4], 56], [at(11, 1), [-27, 21, -8], [0, 8.6, -2], 56], [at(12) - 0.01, [-27, 21, -14], [0, 8.6, -8], 56]),
  shot(at(11), [at(11), [-34, 17, -34], [0, 8.4, 2], 60], [at(11, 1), [-46, 24, -46], [0, 8.2, 2], 60], [at(12), [-52, 27, -52], [0, 8.2, 2], 60]),
  shot(at(12), [at(12), [-52, 27, -52], [0, 8.2, 2], 60], [END + 6, [-64, 36, -64], [0, 8, 2], 60]),
];
const shotId = (t) => { let n = 0; while (n + 1 < SHOTS.length && SHOTS[n + 1].a <= t) n++; return n; };
function rawCamera(t) {
  const s = SHOTS[shotId(t)], k = s.keys;
  let n = 0; while (n + 1 < k.length - 1 && k[n + 1].t <= t) n++;
  const a = k[n], b = k[Math.min(n + 1, k.length - 1)];
  const u = b.t > a.t ? clamp(prog(t, a.t, b.t)) : 1, e = 0.6 * u + 0.4 * smooth(u);
  return [a.p.clone().lerp(b.p, e), a.l.clone().lerp(b.l, e), lerp(a.f, b.f, e)];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  say(0.2, 'whoosh', 0.05, { pitch: 0.6 }); say(1.1, 'whoosh', 0.05, { pitch: 0.7 }); say(at(0, 1) + 0.3, 'whoosh', 0.05, { pitch: 0.65 });
  say(at(1) + 0.3, 'chime', 0.05, { pitch: 740 });
  for (let k = 0; k < 8; k++) { say(T_PIERS[0] + k * 0.12, 'thud', 0.07, { pitch: 0.5 + (k % 3) * 0.05 }); }
  for (let k = 0; k < 10; k++) { say(at(2, 1) + 0.2 + k * 0.22, 'clack', 0.06, { pitch: 0.6 + (k % 4) * 0.08 }); }
  say(at(2, 1) + 0.2, 'mallet', 0.08, { pitch: 0.5 });
  for (let k = 0; k < 14; k++) say(T_DAYS[0] + k * ((T_DAYS[1] - T_DAYS[0]) / 14), 'tick', 0.035, { pitch: 0.8 + k * 0.03 });
  for (let k = 0; k < 9; k++) say(T_RAIN[0] + 0.2 + k * 0.2, 'drip', 0.035, { pitch: 0.9 + (k % 3) * 0.1 });
  for (let k = 0; k < 12; k++) say(T_PRICE[0] + k * ((T_PRICE[1] - T_PRICE[0]) / 12), 'tick', 0.04, { pitch: 0.9 + k * 0.04 }); say(T_PRICE[1] + 0.05, 'chime', 0.07, { pitch: 1047 });
  say(T_SOIL[0], 'rustle', 0.05, { dur: 1.2 }); for (let k = 0; k < 8; k++) say(T_PLANT[0] + k * 0.28, 'pop', 0.045, { pitch: 0.9 + (k % 4) * 0.1 });
  for (let k = 0; k < 10; k++) say(T_LANES[0] + 0.3 + k * 0.17, 'chime', 0.04, { pitch: 523 * Math.pow(2, k / 12) });
  say(T_CUT - 0.1, 'whoosh', 0.04, { pitch: 1.2 }); say(T_CUT, 'click', 0.1); say(T_CUT + 0.05, 'chime', 0.07, { pitch: 988 }); say(T_CUT + 0.15, 'crowd', 0.05, { dur: 1.2 });
  say(at(8) + 0.3, 'rustle', 0.04); say(at(9) + 0.6, 'tick', 0.03, { pitch: 0.7 }); say(at(10) + 0.2, 'chime', 0.06, { pitch: 659 }); say(at(10, 1) + 0.2, 'chime', 0.05, { pitch: 784 });
  say(at(11) + 0.3, 'whoosh', 0.04, { pitch: 0.6 }); say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* ---------------------------------------------------------------- render --- */

const COVER = 0.5;
const look = new THREE.Vector3();
const lerpC = (a, b, p) => new THREE.Color(a).lerp(new THREE.Color(b), p);
const DECKTOP = DECK + 0.62;
// A path an animal follows along the deck's trail, z0 -> z1 over [a, b]; returns false if not on it.
function onTrail(an, t, a, b, z0, z1, ph = 0, dx = 0) {
  const u = clamp(prog(t, a, b)); if (!(t >= a - 0.01 && t <= b + 0.01)) return;
  an.visible = true;
  const z = lerp(z0, z1, u), x = site.trailX(z) + dx, dir = Math.sign(z1 - z0);
  an.position.set(x, DECKTOP, z); an.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  walk(an, (t - a) * 6.5 + ph, 0.55);
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = afterEnd ? Q : beat.i;
  const id = shotId(t);
  const night = isNight(t), rainy = rainAmt(t);

  /* ---- sky and light ---- */
  let sky = DAYSKY, keyI = 3.0, keyCol = '#fff1dc', exposure = 0.82, hemiI = 0.5, env = 0.55, sunDir = V(0.35, 0.8, 0.3).normalize(), fogC = '#c9d8e8';
  if (night) { sky = NIGHT; keyI = 1.5; keyCol = '#a9bcff'; exposure = 1.2; hemiI = 0.8; env = 0.45; sunDir = V(-0.4, 0.7, -0.3).normalize(); fogC = '#202a45'; }
  else if (t >= at(7)) { sky = GOLD; keyI = 3.4; keyCol = '#ffc890'; exposure = 0.8; hemiI = 0.55; env = 0.55; sunDir = V(-0.8, 0.28, 0.45).normalize(); fogC = '#f1cdb0'; }
  if (rainy > 0.01) { sky = GREY; keyI = lerp(3.0, 1.1, rainy); keyCol = '#e8eef7'; exposure = lerp(0.82, 0.9, rainy); hemiI = lerp(0.5, 0.75, rainy); fogC = '#9fa9b7'; }
  scene.background = sky.background; scene.environment = sky.environment;
  scene.backgroundIntensity = night ? 1.1 : 0.9; scene.environmentIntensity = env;
  light.intensity = keyI; light.color.set(keyCol); hemi.intensity = hemiI; renderer.toneMappingExposure = exposure;
  fog.color.set(fogC); fog.near = 380; fog.far = 3000;
  light.target.position.set(0, 4, 0); light.position.set(0, 4, 0).add(sunDir.clone().setLength(260));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - 62) > 0.3) { Object.assign(sc, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 700 }); sc.updateProjectionMatrix(); }
  for (const cv of document.querySelectorAll('canvas')) cv.style.filter = night ? 'grayscale(1) sepia(1) hue-rotate(58deg) saturate(2.6) contrast(1.15) brightness(1.15)' : '';

  /* ---- the camera ---- */
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  const sh = night ? 0.012 : 0.02; p.x += sh * (Math.sin(t * 1.9) + 0.5 * Math.sin(t * 4.7)); p.y += sh * Math.sin(t * 1.4 + 1);
  camera.position.copy(p); look.copy(l); camera.lookAt(look); camera.fov = f;
  const dist = p.distanceTo(l); camera.near = clamp(dist * 0.01, 0.1, 1.2); camera.updateProjectionMatrix(); if (bokeh) bokeh.uniforms.focus.value = dist;

  /* ---- traffic ---- */
  for (const c of site.traffic) { const x = ((c.x0 + c.dir * c.v * t + 5000 * 360) % 360) - 180; c.car.position.x = x; }

  /* ---- the bridge builds ---- */
  const pierP = (n) => clamp(prog(t, T_PIERS[0] + n * 0.1, T_PIERS[0] + n * 0.1 + 0.9));
  site.piers.forEach((pr, n) => { const q = pierP(n), s = Math.max(0.001, q <= 0 ? 0 : back(q)); pr.scale.y = s; pr.position.y = pr.userData.h / 2 * s; pr.visible = q > 0.001; });
  site.capBeams.forEach((b, n) => { const q = clamp(prog(t, T_PIERS[1] - 0.2 + n * 0.12, T_PIERS[1] + 0.5 + n * 0.12)); b.visible = q > 0; b.position.y = DECK - 1.35 + (1 - smooth(q)) * 12; });
  const dp = deckProg(t);
  site.deck.forEach(({ seg, order }) => { const q = clamp(dp * 7.2 - order); seg.visible = q > 0.001; seg.position.y = (1 - smooth(q)) * 16; });
  const finished = dp >= 0.999;
  // Cranes swing while the work goes on and stop in the rain.
  const work = t >= T_PIERS[0] - 0.3 && t < at(7) - 4 ? 1 - rainy : 0;
  site.cranes.forEach((cr) => { cr.head.rotation.y = 0.7 * Math.sin(t * 0.55 + cr.n * 2) * (cr.n === 1 ? -1 : 1) + cr.n * 0.8; const hl = 10 + 6 * Math.sin(t * 0.9 + cr.n); cr.cable.scale.y = hl; cr.cable.position.y = -hl / 2; cr.load.position.y = -hl; cr.load.visible = t < at(5) - 1 && t >= T_PIERS[0] - 0.3; });
  void work;
  site.gate.visible = t >= at(2, 1) + 0.4; site.sign.visible = t >= at(2, 1) + 0.8 && t >= at(2, 1) + 0.8;
  site.sign.scale.setScalar(Math.max(0.001, back(clamp(prog(t, at(2, 1) + 0.8, at(2, 1) + 1.3)))));

  /* ---- soil and planting ---- */
  const sq = ease(t, T_SOIL[0], T_SOIL[1]);
  site.soil.visible = sq > 0.001; site.soil.scale.y = Math.max(0.001, sq); site.soil.position.y = DECK + 0.3 * sq;
  site.trail.visible = sq > 0.5; site.trail.position.y = DECK + 0.6 * sq + 0.03;
  site.soilMat.color.copy(lerpC('#7a5636', '#79a845', ease(t, T_PLANT[0], T_PLANT[1])));
  const setInst = (mesh, base, scale) => {
    const P = mesh.userData.p;
    P.forEach((q, n) => { const a = T_PLANT[0] + q.t * (T_PLANT[1] - T_PLANT[0] - 0.5), s = back(clamp(prog(t, a, a + 0.5))) * q.s * scale; dm.position.set(q.x, DECK + 0.62 + base, q.z); dm.rotation.set(0, q.rot, 0); dm.scale.setScalar(Math.max(0.0001, s)); dm.updateMatrix(); mesh.setMatrixAt(n, dm.matrix); });
    mesh.instanceMatrix.needsUpdate = true; mesh.visible = t > T_PLANT[0] - 0.2;
  };
  setInst(site.trees, 0, 0.62); setInst(site.shrubs, 0.35, 0.55); setInst(site.flowers, 0.12, 0.7);

  /* ---- the ten lanes, the ribbon, the signs ---- */
  site.laneStrips.forEach((m, n) => { const a = T_LANES[0] + 0.3 + n * 0.17, q = clamp(prog(t, a, a + 0.25)), hold = 1 - clamp(prog(t, at(7) - 0.5, at(7))); m.material.opacity = 0.5 * Math.min(1, q) * hold * (t < at(7) ? 1 : 0); m.visible = m.material.opacity > 0.005; });
  const cut = clamp(prog(t, T_CUT, T_CUT + 0.8));
  site.ribbonL.rotation.z = -cut * 1.3; site.ribbonR.rotation.z = cut * 1.3; site.ribbonL.position.y = 1.6 - cut * 1.1; site.ribbonR.position.y = 1.6 - cut * 1.1;
  site.ribbonL.visible = site.ribbonR.visible = t >= at(7) - 0.3 && t < T_CUT + 1.4;
  site.closed.visible = t >= at(7, 1) && t < at(10);
  confetti.visible = t >= T_CUT && t < T_CUT + 2.6;
  if (confetti.visible) { const s = t - T_CUT; cd.forEach((d, n) => { dm.position.set(d.vx * s * 0.8, DECK + 2.4 + d.vy * s - 5.5 * s * s, 24.4 + d.vz * s * 0.8); dm.rotation.set(d.s + d.w * s, d.s + d.w * s * 0.6, 0); dm.scale.setScalar(1); dm.updateMatrix(); confetti.setMatrixAt(n, dm.matrix); }); confetti.instanceMatrix.needsUpdate = true; }

  /* ---- rain ---- */
  rain.visible = rainy > 0.01;
  if (rain.visible) { rd.forEach((d, n) => { const y = ((d.y - d.v * t) % 60 + 60) % 60; dm.position.set(p.x + d.x, p.y - 20 + y, p.z + d.z); dm.rotation.set(0, 0, 0.12); dm.scale.setScalar(1); dm.updateMatrix(); rain.setMatrixAt(n, dm.matrix); }); rain.instanceMatrix.needsUpdate = true; rain.material.opacity = 0.4 * rainy; }

  /* ---- the animals ---- */
  animals.forEach((a) => { a.visible = false; });
  // 0: a deer at the road edge steps up, jumps back as a lorry roars past; 1-2: herds on both hills.
  { const a = deer1, u = ease(t, 0.5, 1.5) * (1 - ease(t, 2.0, 2.6)); if (t < at(1) + 0.01) { a.visible = true; a.position.set(-72, hillY(-72, 25.2 - u * 1.8) + 0.1, 25.2 - u * 1.8); a.rotation.y = Math.PI / 2; walk(a, t * 5, 0.5 * (u > 0.02 && u < 0.98 ? 1 : 0.0)); a.userData.neck.rotation.z = -0.25 * u; } }
  if (t < at(3)) { for (const [a, x, z, ry] of [[deer2, -28, -33, 1.2], [deer3, -22, -38, 0.6], [coyA, -45, 32, 3.8], [deer4, -33, 40, 2.4]]) { a.visible = t >= at(1) - 0.01 || a === deer2; if (a === deer2) a.visible = t >= at(1) - 0.01; const y = hillY(x, z) + 0.05; a.position.set(x, y, z); a.rotation.y = ry; walk(a, 0, 0); a.userData.neck.rotation.z = -0.5 * (0.5 + 0.5 * Math.sin(t * 0.8 + x)); } }
  // 8-9 night camera: coyotes trot across; one stops at the sign.
  onTrail(coyA, t, NC_ON + 0.3, at(8, 1) + 1.4, 18, -12, 0, 0.3);
  onTrail(coyB, t, NC_ON + 1.5, at(8, 1) + 2.6, 20, -12, 2, -0.4);
  if (t >= at(9) - 0.3 && t < NC_OFF) {
    const a = coyC, u = clamp(prog(t, at(9) - 0.2, NC_OFF)), stop = ease(t, at(9) + 0.7, at(9) + 1.1) * (1 - ease(t, at(9, 1) + 0.2, at(9, 1) + 0.6)); a.visible = true;
    const z = lerp(6, 25, u * u * (3 - 2 * u) * 0.6 + u * 0.4 * (1 - stop * 0)); const zz = 10 + 12.5 * u + (stop > 0.01 ? 0 : 0); a.position.set(site.trailX(zz) + 0.4, DECKTOP, zz); void z; a.rotation.y = -Math.PI / 2 + 0.1 * Math.sin(t * 3);
    walk(a, t * 6.5, 0.5 * (1 - stop)); a.userData.neck.rotation.z = -0.9 * stop;
  }
  // 10-12 day: cars below, a deer and coyotes cross the top.
  onTrail(deer1, t, at(10) - 0.1, at(12, 0) + 4.5, 24, -24, 0, 0);
  onTrail(coyD, t, at(10) + 0.9, at(12, 0) + 5.2, 24, -24, 1.5, 1.1);
  onTrail(coyE, t, at(10, 1) + 0.5, at(12, 0) + 5.6, 24, -24, 3, -1.2);
  onTrail(deer4, t, at(11) - 0.2, at(12, 0) + 6, 24, -24, 2, -0.5);

  /* ---- words ---- */
  const hide = night ? 0 : 1;
  headline.style.opacity = String(hide * (1 - ease(t, at(7, 1) - 0.2, at(7, 1) + 0.1)) * (t > at(10) - 0.1 ? 1 : 1));
  headline.style.display = t >= at(7, 1) + 0.0 && t < NC_OFF ? 'none' : 'block';
  show(place, t >= at(1) ? back(clamp(prog(t, at(1) + 0.1, at(1) + 0.4))) * (1 - ease(t, at(2) - 0.2, at(2))) : 0, '📍 Los Angeles, USA');
  const dq = back(clamp(prog(t, T_DAYS[0], T_DAYS[0] + 0.3))) * (1 - ease(t, at(4) + 0.1, at(4) + 0.3));
  show(dayC, dq, `🗓️ DAY ${Math.round(1460 * clamp(prog(t, T_DAYS[0], T_DAYS[1])) ** 1.05)}`);
  const rq = back(clamp(prog(t, T_RAIN[0] + 0.2, T_RAIN[0] + 0.5))) * (1 - ease(t, T_RAIN[1] - 0.4, T_RAIN[1]));
  show(rainC, rq, '🌧️ Record rain stops work');
  const prq = back(clamp(prog(t, T_PRICE[0], T_PRICE[0] + 0.3))) * (1 - ease(t, at(5) - 0.2, at(5) + 0.05));
  show(priceC, prq, `💷 £${Math.round(lerp(42, 88, ease(t, T_PRICE[0] + 0.2, T_PRICE[1])))}M`);
  const lq = back(clamp(prog(t, T_LANES[0], T_LANES[0] + 0.3))) * (1 - ease(t, at(7) - 0.4, at(7) - 0.1));
  show(laneC, lq, `🛣️ ${Math.min(10, 1 + Math.floor(clamp(prog(t, T_LANES[0] + 0.3, T_LANES[0] + 0.3 + 10 * 0.17)) * 10 - 1e-6)) === 10 || t > T_LANES[0] + 0.3 + 1.7 ? '10 LANES' : 'LANE ' + Math.min(10, 1 + Math.floor(clamp(prog(t, T_LANES[0] + 0.3, T_LANES[0] + 2.0)) * 10))}`);
  cam.style.opacity = night ? '1' : '0'; if (night) camTime.textContent = `03:14:${String(7 + Math.floor((t - NC_ON) * 1)).padStart(2, '0')}`;
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  question.style.opacity = String(ease(t, ASK, ASK + 0.3));
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'pulse', seed: 1207, level: 0.6, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(6), kind: 'device' }, { start: at(6), end: at(7, 1), kind: 'statement' }, { start: at(7, 1), end: at(10), kind: 'reveal' }, { start: at(10), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  blur: { samples: 3, shutter: 0.5 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((x) => +x.toFixed(2)), cover: COVER },
});
