/*
 * "A £12 million lottery ticket was thrown in the bin… and she still won" (south Wales, news of 5 Dec 2026).
 * Every line has something that visibly changes (see script.js for the facts).
 *
 *   0  a shop checks the ticket: CHECKING… → NOT A WINNER        shop
 *   1  the ticket is thrown in the bin; £ bundles pile up         shop
 *   2  20 years of calendar pages flip; six balls light up        kitchen
 *   3  the bin is empty; she has nothing to show                  shop
 *   4  she walks to a bus shelter: £12M UNCLAIMED poster          street
 *   5  she points: it's mine! but proof?                          street
 *   6  four cards are pinned and ticked                           office
 *   7  a 180 DAYS stamp; the street time-lapse starts             office → street
 *   8  DAY counter runs, the seasons change, nobody comes         street
 *   9  nobody did; the phone rings: WINNER                        street → kitchen
 *  10  a ten-foot tree grows through the ceiling and the roof     cut-away living room
 *  11  a herd of reindeer lights up one by one                    front lawn, night
 *  12  the question and the follow button                         front lawn
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth, rng } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { LINES, QUESTION } from './script.js';
import { VOICE } from './voice.js';
import { makeSky } from './sky.js';
import { person } from './people.js';
import { SET, buildShop, buildHome, buildOffice, buildStreet, buildHouse, buildLawn } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const pop = (t, a, d = 0.22) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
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
  fov: 50, tint: '#eef2f6', backdrop: ['#4f86d0', '#cfe0f0'], envIntensity: 0.55,
  hemi: ['#dfeaff', '#7a7466', 0.35], key: { color: '#fff1dc', intensity: 3.0, position: [200, 260, 300] }, shadow: 30,
  lens: { focus: 8, aperture: 0.00003, maxblur: 0.0012 }, bloom: null, ao: { radius: 0.5, thickness: 1.5, blend: 0.6 }, softShadows: true, shadowMap: 4096,
  film: { grain: 0.012, vignette: 0.2, aberration: 0.0008, warmth: 0.04, saturation: 1.06, contrast: 1.08 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
camera.near = 0.05; camera.far = 4000; camera.updateProjectionMatrix();
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.04;
for (const pass of composer.passes) if (pass._overrideVisibility) pass._overrideVisibility = function () {
  const cache = this._visibilityCache;
  this.scene.traverse((o) => { if (o.visible && (o.isPoints || o.isLine || o.isSprite || (o.isMesh && o.material.transparent && !o.material.depthWrite) || (o.isMesh && o.userData.noAO))) { o.visible = false; cache.push(o); } });
};
const DAY = makeSky(renderer, { elevation: 40, azimuth: 190, turbidity: 1.8, rayleigh: 2.2, mie: 0.003, cover: 0.3, seed: 4 });
const LOW = makeSky(renderer, { elevation: 12, azimuth: 220, turbidity: 2.2, rayleigh: 2.4, mie: 0.004, cover: 0.35, cloudTint: '#ffe0c4', seed: 8 });
const DUSK = makeSky(renderer, { elevation: 2, azimuth: 250, turbidity: 2.4, rayleigh: 2.8, mie: 0.004, cover: 0.3, cloudTint: '#ffc9a8', seed: 5 });
const NIGHT = makeSky(renderer, { elevation: -1, azimuth: 250, turbidity: 2.2, rayleigh: 2.4, mie: 0.003, cover: 0.3, cloudTint: '#8a7fc8', seed: 2 });
renderer.localClippingEnabled = false;
const fog = new THREE.Fog('#b9c8d8', 400, 2400); scene.fog = fog;

/* ---------------------------------------------------------------- the world --- */

const world = new THREE.Group(); scene.add(world);
const shop = buildShop(world), home = buildHome(world), office = buildOffice(world), street = buildStreet(world), house = buildHouse(world), lawn = buildLawn(world);
const SETS = { shop, home, office, street, house, lawn };

// Her ticket's journey: the ticket group lives in the shop.
const woman = person(11, { female: true, short: false, coat: '#6a8fa6', legs: '#2a2d36', hair: '#4d3422', height: 1.66 });
const shopkeeper = person(23, { female: false, short: true, coat: '#2f6f4e', legs: '#2a2d36', hair: '#2a1d14', height: 1.76 });
const investigator = person(31, { female: true, short: false, coat: '#27374d', legs: '#27374d', hair: '#7a4428', clipboard: true, height: 1.7 });
const mum = person(41, { female: true, short: false, coat: '#a64b6b', legs: '#3b3f47', hair: '#b5ada0', height: 1.58 });
const walker = person(52, { female: false, short: false, coat: '#3c4a34', legs: '#2a2a2d', hair: '#1b1b1b', height: 1.78 });
const shopperA = person(71, { female: true, short: false, coat: '#e07a2b', legs: '#2a2d36', hair: '#2a1d14', height: 1.62 }), shopperB = person(83, { female: false, short: false, coat: '#6a3fb0', legs: '#2a2d36', hair: '#b8935a', height: 1.8 });
const cast = [woman, shopkeeper, investigator, mum, walker, shopperA, shopperB]; cast.forEach((m) => { m.visible = false; scene.add(m); });

// The stamp (line 7), the confetti (line 9).
const stampTex = (() => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, 640, 360); g.strokeStyle = '#d4101c'; g.lineWidth = 22; g.strokeRect(16, 16, 608, 328); g.fillStyle = '#d4101c'; g.font = `900 176px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('180', 320, 128); g.font = `900 120px ${FONT}`; g.fillText('DAYS', 320, 258); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const stamp = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.18), new THREE.MeshBasicMaterial({ map: stampTex, transparent: true, toneMapped: false, depthWrite: false })); stamp.userData.noAO = true; stamp.position.set(SET.office, 1.7, -2.4); office.g.parent.add(stamp); stamp.visible = false;
const NCON = 220;
const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.12, 0.07), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), NCON); confetti.userData.noAO = true; confetti.frustumCulled = false; scene.add(confetti);
const cd = []; { const r = rng(13); for (let i = 0; i < NCON; i++) { confetti.setColorAt(i, new THREE.Color().setHSL(r(), 0.9, 0.58)); cd.push({ vx: (r() - 0.5) * 3.2, vy: 3.2 + r() * 2.6, vz: (r() - 0.5) * 2.4, s: r() * 6, w: 4 + r() * 8 }); } }
confetti.visible = false;
const dummy = new THREE.Object3D();

/* ---------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const headline = el({ left: '70px', right: '70px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.02', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `A £12M ticket<br>in the <span style="color:#ff5a4a">bin</span> 🗑️`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const place = el({ left: '0', right: '0', top: '640px', textAlign: 'center', opacity: '0' });
const placeIn = el({ position: 'relative', display: 'inline-block', padding: '12px 30px', borderRadius: '26px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '46px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, place, '📍 South Wales');
const chip = el({ left: '0', right: '0', top: '300px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '16px 34px', borderRadius: '30px', background: 'rgba(22,26,36,.88)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '60px', boxShadow: '0 10px 30px rgba(0,0,0,.3)', whiteSpace: 'nowrap' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
const money = el({ left: '0', right: '0', top: '420px', textAlign: 'center', opacity: '0' });
const moneyIn = el({ position: 'relative', display: 'inline-block', padding: '10px 40px', borderRadius: '30px', background: 'rgba(255,214,64,.97)', color: '#1b1b1b', fontFamily: FONT, fontWeight: '900', fontSize: '96px', boxShadow: '0 10px 30px rgba(0,0,0,.4)', whiteSpace: 'nowrap', letterSpacing: '.01em' }, money, '£0');
const dayChip = el({ left: '0', right: '0', top: '1330px', textAlign: 'center', opacity: '0' });
const dayIn = el({ position: 'relative', display: 'inline-block', padding: '10px 36px', borderRadius: '26px', background: 'rgba(255,214,64,.95)', color: '#1b1b1b', fontFamily: FONT, fontWeight: '900', fontSize: '66px', boxShadow: '0 10px 30px rgba(0,0,0,.35)', whiteSpace: 'nowrap' }, dayChip, 'DAY 0');
const meas = el({ left: '0', top: '0', width: '0', height: '0', opacity: '0' });
const mLine = el({ height: '10px', background: '#ffd23f', borderRadius: '5px', transformOrigin: '0 50%', boxShadow: '0 0 0 3px rgba(0,0,0,.55)' }, meas);
const mCapA = el({ width: '10px', height: '56px', background: '#ffd23f', transformOrigin: '50% 50%', boxShadow: '0 0 0 3px rgba(0,0,0,.55)' }, meas);
const mCapB = el({ width: '10px', height: '56px', background: '#ffd23f', transformOrigin: '50% 50%', boxShadow: '0 0 0 3px rgba(0,0,0,.55)' }, meas);
const mLabel = el({ padding: '8px 26px', borderRadius: '22px', background: '#ffd23f', color: '#111', fontFamily: FONT, fontWeight: '900', fontSize: '74px', transform: 'translate(-50%,-50%)', whiteSpace: 'nowrap', boxShadow: '0 8px 24px rgba(0,0,0,.5)' }, meas, '');
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * 1080, (-p.y * 0.5 + 0.5) * 1920]; };
function measure(a, b, text, labelDy = 0, labelDx = 0) {
  camera.updateMatrixWorld(); const [ax, ay] = toScreen(a), [bx, by] = toScreen(b), dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
  Object.assign(mLine.style, { left: `${ax}px`, top: `${ay - 5}px`, width: `${len}px`, transform: `rotate(${ang}rad)` });
  Object.assign(mCapA.style, { left: `${ax - 5}px`, top: `${ay - 28}px`, transform: `rotate(${ang}rad)` });
  Object.assign(mCapB.style, { left: `${bx - 5}px`, top: `${by - 28}px`, transform: `rotate(${ang}rad)` });
  Object.assign(mLabel.style, { left: `${(ax + bx) / 2 + labelDx}px`, top: `${(ay + by) / 2 + labelDy}px` }); if (mLabel.textContent !== text) mLabel.textContent = text;
}
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 0 8px 18px rgba(0,0,0,.45)' }, over, QUESTION.shown);

/* -------------------------------------------------------------- the story clock --- */

const T_BIN = at(1) + 0.1;                      // the ticket leaves the shopkeeper's hand
const T_PILE = [at(1, 1) + 0.1, at(1, 1) + 1.7];  // the cash piles up; the counter runs to £12,000,000
const T_FLIP = [at(2) + 0.1, at(2, 1) - 0.15];  // 20 years of calendar pages
const T_BALL = at(2, 1) + 0.25;                 // the first ball; six, 0.42 s apart
const T_CARD = [at(6) + 0.25, at(6) + 1.2, C(6, 1) + 0.15, C(6, 1) + 1.35];
const T_STAMP = at(7) + 0.25;
const T_DAYS = [C(7, 1) + 0.9, at(9) - 0.15];   // DAY 0 → 180
const T_WIN = E(9) - 0.45, T_ANS = T_WIN - 0.5, T_RING = Math.max(T_ANS - 1.0, at(9, 1) + 0.05);
const T_GROW = [at(10) + 0.75, at(10, 1) + 0.9];
const growAt = (t) => ease(t, T_GROW[0], T_GROW[1]);
const T_POKE = (() => { for (let t = T_GROW[0]; t < T_GROW[1] + 1; t += 0.01) if (growAt(t) > 0.86) return t; return T_GROW[1]; })();
const T_REIN = at(11) + 0.2;
const dayAt = (t) => Math.round(180 * clamp(prog(t, T_DAYS[0], T_DAYS[1])) ** 1.05);

/* -------------------------------------------------------------- the camera --- */

const shot = (a, setName, ...keys) => ({ a, set: setName, keys: keys.map(([t, p, l, f]) => ({ t, p: V(...p), l: V(...l), f })) });
const X = (s, x, y, z) => [SET[s] + x, y, z];
const SHOTS = [
  // WIDE LENSES: the world is the subject, people are small figures inside it.
  // 0 the check: the whole corner shop, then a push in towards the till.
  shot(0, 'shop', [0, X('shop', 0.4, 1.5, 8.8), X('shop', -0.2, 2.6, -1.0), 62], [0.45, X('shop', 0.3, 1.5, 8.0), X('shop', -0.3, 2.4, -1.0), 60], [1.5, X('shop', -0.15, 1.75, 2.1), X('shop', -0.55, 1.42, -0.7), 40], [at(0, 1), X('shop', -0.15, 1.75, 1.9), X('shop', -0.55, 1.42, -0.7), 38]),
  shot(at(0, 1), 'shop', [at(0, 1), X('shop', -0.15, 1.75, 1.9), X('shop', -0.55, 1.42, -0.7), 38], [at(0, 1) + 1.0, X('shop', 0.0, 1.8, 2.2), X('shop', -0.2, 1.4, -0.9), 40], [at(1) - 0.05, X('shop', 1.6, 1.8, 3.0), X('shop', 0.4, 1.3, -1.2), 46]),
  // 1 the bin, then the money.
  shot(at(1), 'shop', [at(1), X('shop', 3.6, 1.9, 1.6), X('shop', 0.9, 1.2, -1.2), 46], [at(1) + 0.9, X('shop', 4.0, 1.9, 1.0), X('shop', 1.7, 0.7, -1.6), 46], [at(1, 1), X('shop', 3.6, 2.4, 5.4), X('shop', 1.7, 0.8, -1.5), 56]),
  shot(at(1, 1), 'shop', [at(1, 1), X('shop', 3.0, 3.0, 6.6), X('shop', 1.7, 0.6, -1.4), 58], [at(2), X('shop', 2.6, 3.2, 7.0), X('shop', 1.7, 0.6, -1.4), 60]),
  // 2 the kitchen: calendar, then the balls.
  shot(at(2), 'home', [at(2), X('home', 0.6, 2.0, 3.6), X('home', -1.0, 1.9, -2.5), 48], [at(2, 1), X('home', 0.0, 2.0, 3.2), X('home', -1.0, 1.9, -2.5), 46]),
  shot(at(2, 1), 'home', [at(2, 1), X('home', 0.0, 2.2, 4.4), X('home', 0.0, 0.95, -0.4), 50], [at(3), X('home', 0.0, 2.0, 3.8), X('home', 0.0, 0.95, -0.4), 46]),
  // 3 the empty bin; the woman with nothing.
  shot(at(3), 'shop', [at(3), X('shop', 3.0, 2.5, 6.0), X('shop', 1.85, 0.6, -1.7), 54], [at(3, 1), X('shop', 2.8, 2.3, 5.8), X('shop', 1.85, 0.6, -1.7), 54]),
  shot(at(3, 1), 'shop', [at(3, 1), X('shop', -0.3, 1.5, 8.6), X('shop', -0.4, 2.3, 0.0), 62], [at(4), X('shop', -0.2, 1.5, 7.8), X('shop', -0.4, 2.2, 0.0), 60]),
  // 4 the street: she walks; the poster.
  shot(at(4), 'street', [at(4), X('street', -6.5, 2.8, 8.5), X('street', 2.5, 3.6, -5.0), 70], [at(4, 1), X('street', -1.0, 2.6, 8.5), X('street', 3.8, 3.4, -5.0), 68]),
  shot(at(4, 1), 'street', [at(4, 1), X('street', 3.0, 1.9, 1.6), X('street', 5.4, 1.6, -4.4), 46], [at(5), X('street', 4.2, 1.8, 1.0), X('street', 5.6, 1.6, -4.4), 40]),
  // 5 she points; the question mark.
  shot(at(5), 'street', [at(5), X('street', 4.2, 1.8, 1.0), X('street', 5.6, 1.6, -4.4), 40], [at(5, 1), X('street', 5.0, 1.8, 0.8), X('street', 5.8, 1.6, -4.4), 40]),
  shot(at(5, 1), 'street', [at(5, 1), X('street', 1.2, 5.0, 8.0), X('street', 5.0, 1.6, -4.8), 64], [at(6), X('street', 1.8, 5.2, 8.4), X('street', 5.0, 1.6, -4.8), 64]),
  // 6 the office board, then the investigator.
  shot(at(6), 'office', [at(6), X('office', 0, 2.8, 9.0), X('office', 0, 2.3, -2.5), 62], [at(6, 1), X('office', 0.2, 2.7, 8.4), X('office', 0, 2.3, -2.5), 62]),
  shot(at(6, 1), 'office', [at(6, 1), X('office', 1.4, 2.8, 8.4), X('office', 0.6, 2.2, -2.4), 64], [at(7), X('office', 1.8, 2.9, 8.0), X('office', 0.8, 2.2, -2.4), 62]),
  // 7 the stamp, then the time-lapse street.
  shot(at(7), 'office', [at(7), X('office', 0, 2.6, 7.4), X('office', 0, 2.2, -2.4), 58], [at(7, 1) - 0.01, X('office', 0, 2.5, 6.2), X('office', 0, 2.2, -2.4), 56]),
  shot(at(7, 1), 'street', [at(7, 1), X('street', -6.0, 3.6, 17.0), X('street', 3.0, 8.2, -14.0), 68], [at(9), X('street', -3.0, 3.8, 16.0), X('street', 3.0, 8.2, -14.0), 68]),
  // 9 nobody did (dusk, lights) then the call.
  shot(at(9), 'street', [at(9), X('street', -6.0, 3.4, 16.0), X('street', 3.0, 7.6, -14.0), 66], [at(9, 1), X('street', -3.0, 3.6, 15.0), X('street', 3.0, 7.6, -14.0), 66]),
  shot(at(9, 1), 'home', [at(9, 1), X('home', 0.6, 1.8, 5.4), X('home', 0.2, 1.2, -0.8), 58], [at(10) + 0.7, X('home', 0.5, 1.8, 4.8), X('home', 0.2, 1.2, -0.8), 56]),
  // 10 the tree grows through the ceiling and the roof.
  shot(at(10) + 0.7, 'house', [at(10) + 0.7, X('house', 0.2, 2.0, 12.5), X('house', 0.3, 1.7, -1.0), 62], [at(10, 1), X('house', 0.2, 2.2, 12.0), X('house', 0.3, 2.6, -1.0), 62]),
  shot(at(10, 1), 'house', [at(10, 1), X('house', 0.2, 2.4, 11.8), X('house', 0.3, 3.0, -1.0), 62], [at(11), X('house', 0.2, 2.6, 11.4), X('house', 0.3, 3.6, -1.0), 62]),
  // 11 the herd lights up; the family watches.
  shot(at(11), 'lawn', [at(11), X('lawn', 0, 3.2, 19.0), X('lawn', 0, 2.2, -2.0), 60], [at(11, 1), X('lawn', 0, 3.0, 17.5), X('lawn', 0, 2.2, -2.0), 60]),
  shot(at(11, 1), 'lawn', [at(11, 1), X('lawn', -5.5, 1.9, 14.0), X('lawn', 0.5, 1.8, -2.0), 58], [END, X('lawn', -4.0, 2.0, 14.0), X('lawn', 0.5, 1.8, -2.0), 58]),
  shot(END, 'lawn', [END, X('lawn', 0, 4.2, 21.0), X('lawn', 0, 2.4, -3.0), 60], [END + 5, X('lawn', 0, 4.8, 22.5), X('lawn', 0, 2.4, -3.0), 60]),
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
  for (let k = 0; k < 6; k++) say(0.2 + k * 0.14, 'tick', 0.04, { pitch: 1.0 + k * 0.04 }); say(0.08, 'scrape', 0.05, { pitch: 1.3 });
  say(at(0, 1) + 0.12, 'clack', 0.1, { pitch: 0.55 }); say(at(0, 1) + 0.12, 'thud', 0.08, { pitch: 0.45 }); say(at(0, 1) + 0.5, 'chime', 0.03, { pitch: 220 });
  say(T_BIN - 0.2, 'creak', 0.05, { pitch: 0.9 }); say(T_BIN, 'whoosh', 0.05, { pitch: 0.7 }); say(T_BIN + 0.62, 'thud', 0.09, { pitch: 0.5 }); say(T_BIN + 0.66, 'rustle', 0.05); say(T_BIN + 1.0, 'clack', 0.07, { pitch: 0.5 });
  for (let k = 0; k < 18; k++) say(T_PILE[0] + k * 0.085, 'pop', 0.045, { pitch: 0.8 + k * 0.045 }); say(T_PILE[1], 'chime', 0.06, { pitch: 1047 });
  for (let k = 0; k < 14; k++) say(T_FLIP[0] + k * ((T_FLIP[1] - T_FLIP[0]) / 14), 'click', 0.04, { pitch: 0.9 + (k % 3) * 0.08 });
  [523, 587, 659, 784, 880, 1047].forEach((f, k) => { say(T_BALL + k * 0.42, 'chime', 0.06, { pitch: f }); say(T_BALL + k * 0.42, 'pop', 0.04, { pitch: 1 + k * 0.05 }); });
  say(at(3) + 0.3, 'creak', 0.05, { pitch: 0.9 }); for (let k = 0; k < 3; k++) say(at(3) + 0.8 + k * 0.5, 'drip', 0.04, { pitch: 0.9 + k * 0.1 }); say(at(3, 1) + 0.4, 'rustle', 0.04);
  say(at(4) + 0.1, 'whoosh', 0.04, { pitch: 0.7 }); say(at(4, 1) + 0.3, 'chime', 0.05, { pitch: 740 }); for (let k = 0; k < 6; k++) say(at(4) + 0.3 + k * 0.5, 'tick', 0.025, { pitch: 0.7 });
  say(at(5) + 0.2, 'chime', 0.05, { pitch: 988 }); say(at(5, 1) + 0.5, 'chime', 0.04, { pitch: 330 });
  T_CARD.forEach((t, k) => { say(t, 'whoosh', 0.05, { pitch: 0.9 }); say(t + 0.28, 'thud', 0.08, { pitch: 0.7 }); say(t + 0.75, 'chime', 0.06, { pitch: 659 + k * 110 }); });
  say(T_STAMP + 0.35, 'mallet', 0.12, { pitch: 0.5 }); say(T_STAMP + 0.35, 'thud', 0.12, { pitch: 0.4 });
  for (let k = 0; k < 14; k++) say(T_DAYS[0] + k * ((T_DAYS[1] - T_DAYS[0]) / 14), 'tick', 0.035, { pitch: 0.8 + k * 0.03 });
  say(T_DAYS[1] + 0.05, 'chime', 0.06, { pitch: 1319 });
  for (let k = 0; k < 4; k++) { say(T_RING + k * 0.28, 'chime', 0.05, { pitch: 1175 }); say(T_RING + k * 0.28 + 0.1, 'chime', 0.05, { pitch: 1568 }); }
  say(T_ANS, 'click', 0.06); for (let k = 0; k < 16; k++) say(T_WIN + k * 0.05, 'pop', 0.05, { pitch: 0.9 + (k % 5) * 0.12 }); say(T_WIN, 'crowd', 0.05, { dur: 1.2 }); say(T_WIN + 0.1, 'chime', 0.07, { pitch: 1047 }); say(T_WIN + 0.25, 'chime', 0.07, { pitch: 1319 });
  say(T_GROW[0], 'rustle', 0.05, { dur: 1.2 }); say(T_POKE - 0.12, 'creak', 0.1, { pitch: 0.6 }); say(T_POKE, 'thud', 0.12, { pitch: 0.5 }); for (let k = 0; k < 6; k++) say(T_POKE + 0.1 + k * 0.1, 'clack', 0.05, { pitch: 0.7 + k * 0.08 });
  for (let k = 0; k < 14; k++) { say(T_REIN + k * 0.17, 'chime', 0.045, { pitch: 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 9, 7, 4, 2, 0, 4, 7, 12][k] / 12) }); say(T_REIN + k * 0.17, 'pop', 0.035, { pitch: 1.0 }); }
  say(END + 0.3, 'pop', 0.06, { pitch: 1.2 });
}

/* ---------------------------------------------------------------- render --- */

const COVER = 0.5;
const look = new THREE.Vector3();
const leafSummer = new THREE.Color('#4f8f43'), leafAutumn = new THREE.Color('#c97a28'), leafBrown = new THREE.Color('#6b4a2d');
const hillSummer = new THREE.Color('#ffffff'), hillAutumn = new THREE.Color('#e3bf85'), hillWinter = new THREE.Color('#aeb0a0');
const tmpC = new THREE.Color();
function seasonColor(s, a, b, c) { return s < 0.55 ? tmpC.copy(a).lerp(b, s / 0.55) : tmpC.copy(b).lerp(c, (s - 0.55) / 0.45); }

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const afterEnd = t >= END && !coverStill;
  const beat = beatAt(Math.min(t, END - 0.01)), i = afterEnd ? Q : beat.i, k = afterEnd ? 0 : beat.k;
  const id = shotId(t), S = SHOTS[id], setName = S.set;
  for (const [n, s] of Object.entries(SETS)) s.g.visible = n === setName;
  stamp.visible = setName === 'office' && t >= T_STAMP - 0.1 && t < at(7, 1);
  const sn = clamp(dayAt(t) / 180);          // 0..1 through the seasons
  const streetNight = setName === 'street' && t >= at(9) - 0.3;

  /* ---- sky and light for this set ---- */
  let sky = DAY, sunDir = V(-0.35, 0.85, 0.5).normalize(), keyI = 2.8, keyCol = '#fff1dc', exposure = 0.78, hemiI = 0.5, env = 0.5, bg = 0.85;
  if (setName === 'street') {
    const elev = streetNight ? 3 : lerp(48, 16, sn), az = lerp(180, 215, sn);
    sky = streetNight ? DUSK : sn > 0.6 ? LOW : DAY;
    sunDir = V(Math.sin(az * DEG) * Math.cos(elev * DEG), Math.sin(elev * DEG), -Math.cos(az * DEG) * Math.cos(elev * DEG));
    keyI = streetNight ? 0.9 : lerp(2.3, 1.8, sn); keyCol = streetNight ? '#ffb88a' : sn > 0.6 ? '#ffd9b0' : '#fff1dc'; exposure = streetNight ? 1.15 : 0.7; hemiI = streetNight ? 0.5 : 0.4; env = streetNight ? 0.4 : 0.45;
  } else if (setName === 'lawn') { sky = NIGHT; sunDir = V(-0.3, 0.8, 0.5).normalize(); keyI = 0.9; keyCol = '#a9b8e8'; exposure = 0.9; hemiI = 0.4; env = 0.3; bg = 1.15; }
  else if (setName === 'house') { sky = NIGHT; keyI = 1.4; keyCol = '#d8dcf5'; exposure = 0.95; hemiI = 0.5; env = 0.4; }
  else if (setName === 'home' || setName === 'shop' || setName === 'office') { keyI = 2.0; exposure = 0.72; hemiI = 0.45; env = 0.5; }
  scene.background = sky.background; scene.environment = sky.environment;
  scene.backgroundIntensity = bg; scene.environmentIntensity = env;
  light.intensity = keyI; light.color.set(keyCol);
  hemi.intensity = hemiI; renderer.toneMappingExposure = exposure;
  fog.color.set(streetNight ? '#c4a999' : setName === 'lawn' || setName === 'house' ? '#10151f' : '#b9c8d8'); fog.near = 400; fog.far = 2400;
  shop.lamps.forEach((l) => { l.intensity = setName === 'shop' ? 14 : 0; }); home.lamp.intensity = setName === 'home' ? 16 : 0;
  office.lamp.intensity = setName === 'office' ? 18 : 0;
  house.lamp.intensity = setName === 'house' ? 20 * (0.4 + 0.6 * growAt(t)) : 0; house.lampW.intensity = setName === 'house' ? 26 : 0;
  lawn.lamp.intensity = setName === 'lawn' ? 90 : 0; lawn.lamp2.intensity = setName === 'lawn' ? 40 : 0;
  street.sLight.intensity = setName === 'street' ? (streetNight ? 36 : 12) : 0;

  /* ---- the camera ---- */
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = t + d; if (shotId(tt) !== id || tt < 0) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  p.multiplyScalar(1 / sum); l.multiplyScalar(1 / sum); f /= sum;
  camera.position.copy(p); look.copy(l); camera.lookAt(look); camera.fov = f;
  const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.01, 0.03, 0.6); camera.updateProjectionMatrix(); if (bokeh) bokeh.uniforms.focus.value = dist;
  const k0 = S.keys[0], d0 = k0.p.distanceTo(k0.l);
  const half = clamp(Math.max(d0 * 0.95, 7), 6, 60);
  const focus = k0.l.clone().lerp(k0.p, 0.25);
  { const texel = (2 * half) / 4096; focus.set(Math.round(focus.x / texel) * texel, Math.round(focus.y / texel) * texel, Math.round(focus.z / texel) * texel); }
  light.target.position.copy(focus); light.position.copy(focus).add(sunDir.clone().setLength(Math.max(80, half * 3)));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.3) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 1, far: half * 6 + 200 }); sc.updateProjectionMatrix(); }

  cast.forEach((m) => { m.visible = false; });

  /* ---- shop ---- */
  {
    const O = SET.shop;
    // The check: the ticket slides into the reader, the bar fills, then NOT A WINNER.
    const lose = t >= at(0, 1) + 0.12;
    shop.setScreen(lose ? 'lose' : 'check', clamp(prog(t, 0.55, at(0, 1) + 0.05)));
    const slide = ease(t, 0.0, 0.7);
    const tk = shop.ticket;
    tk.visible = false; tk.scale.setScalar(1.7);
    if (setName === 'shop') {
      if (t < T_BIN) {
        tk.visible = true; tk.rotation.set(-Math.PI / 2 + 0.25, 0, Math.PI / 2);
        if (t < 1.6) tk.position.set(O + lerp(0.1, -0.5, slide), 1.17 + 0.0 + 0.05 * (1 - slide), -0.5 - 0.25 * slide + (slide >= 1 ? 0 : 0.28 * (1 - slide)));
        else tk.position.set(O - 0.34 + 0.03 * ease(t, at(0, 1), T_BIN), 1.18, -0.54 + 0.02 * ease(t, at(0, 1), T_BIN));
        if (t >= at(0, 1) + 0.12) { const g = ease(t, at(0, 1) + 0.15, T_BIN - 0.05); tk.position.lerp(V(O + 0.35, 1.22, -1.25), g); tk.rotation.set(lerp(-Math.PI / 2 + 0.25, -0.3, g), 0, lerp(Math.PI / 2, 0, g)); }
      } else if (t < T_BIN + 0.75) {
        tk.visible = true; const u = clamp(prog(t, T_BIN, T_BIN + 0.62)), from = V(O + 0.35, 1.22, -1.25), to = V(O + 1.85, 0.85, -1.7);
        tk.position.lerpVectors(from, to, u); tk.position.y += Math.sin(u * Math.PI) * 0.55 - 0.3 * u * u; tk.rotation.set(-0.3 + u * 5.5, u * 3, u * 4);
        if (u >= 1) tk.visible = false;
      }
    }
    // The lid opens for the throw and closes after.
    const lid = ease(t, T_BIN - 0.3, T_BIN + 0.05) * (1 - ease(t, T_BIN + 0.8, T_BIN + 1.2)); shop.lidPivot.rotation.x = -2.3 * lid;
    const lid2 = ease(t, at(3) - 0.2, at(3) + 0.25) * (1 - ease(t, at(3, 1) + 0.1, at(3, 1) + 0.5)); if (t >= at(3) - 0.5) shop.lidPivot.rotation.x = -2.3 * Math.max(lid2, t < at(3) - 0.5 ? lid : 0);
    // £ bundles pop up around the bin, one by one.
    const dm = new THREE.Object3D(); const gone = t >= at(3) - 0.6;
    shop.bd.forEach((b, n) => { const q = gone ? 0 : clamp(prog(t, T_PILE[0] + b.t0 * (T_PILE[1] - T_PILE[0]), T_PILE[0] + b.t0 * (T_PILE[1] - T_PILE[0]) + 0.28)); const sp = q <= 0 ? 0 : 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2; dm.position.set(O + b.x - SET.shop, b.y + 0.5 * (1 - q), b.z); dm.rotation.set(0, b.rot, 0); dm.scale.setScalar(Math.max(0.0001, sp)); dm.updateMatrix(); shop.bundles.setMatrixAt(n, dm.matrix); });
    shop.bundles.instanceMatrix.needsUpdate = true; shop.bundles.visible = setName === 'shop';
    // The people.
    if (setName === 'shop') {
      woman.visible = shopkeeper.visible = shopperA.visible = shopperB.visible = true;
      shopperA.visible = shopperB.visible = i !== 1 && i !== 3; shopperA.stand(); shopperA.position.set(O - 2.5, 0, 2.2); shopperA.rotation.y = -Math.PI / 2; shopperB.stand(); shopperB.position.set(O + 3.9, 0, 0.8); shopperB.rotation.y = Math.PI / 2 + 0.3;
      shopkeeper.stand(); shopkeeper.position.set(O + 0.4, 0, -1.7); shopkeeper.rotation.y = 0.15;
      if (t > at(0, 1)) shopkeeper.shrug(0.7); if (t >= T_BIN - 0.3 && t < T_BIN + 0.8) shopkeeper.point(0.8);
      woman.stand(); woman.position.set(O - 1.45, 0, 0.35); woman.rotation.y = i >= 3 ? 0.2 : Math.PI - 0.5;
      if (t > at(0, 1) + 0.4 && i < 1) woman.headHold(0.2, t); if (i === 3 && k === 1) woman.shrug(0.9);
    }
  }

  /* ---- kitchen ---- */
  if (setName === 'home') {
    const O = SET.home;
    home.pages.forEach((pg, n) => { pg.visible = !(t >= T_FLIP[0] + n * ((T_FLIP[1] - T_FLIP[0]) / home.pages.length) * 0.82 + ((T_FLIP[1] - T_FLIP[0]) / home.pages.length) * 1.5 * 0.9); const per = (T_FLIP[1] - T_FLIP[0]) / home.pages.length, a = T_FLIP[0] + n * per * 0.82; const q = clamp(prog(t, a, a + per * 1.5)); pg.rotation.x = -Math.PI * 0.98 * smooth(q) - 0.0; });
    home.balls.forEach((b) => { b.visible = i === 2; });
    home.balls.forEach((b, n) => { const a = T_BALL + n * 0.42, q = clamp(prog(t, a, a + 0.32)), sp = q <= 0 ? 0 : 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2; b.position.y = b.userData.home.y + 0.22 * sp; b.scale.setScalar(1 + 0.3 * sp); b.material.emissiveIntensity = 1.4 * sp; b.rotation.y = -0.3 + q * 0.9; });
    // The phone rings, she answers.
    const ringing = t >= T_RING && t < T_ANS; home.phone.position.set(0.45 + (ringing ? 0.012 * Math.sin(t * 90) : 0), 0.8, 0.3 + (ringing ? 0.01 * Math.cos(t * 70) : 0));
    if (t >= T_ANS) home.phone.position.y = 0.8 + 0.0;
    woman.visible = true; woman.position.set(O + 0.0, 0, -1.4); woman.rotation.y = 0; woman.stand();
    if (i === 2 && k === 1) woman.clap(t * 1.2 > 0 ? t : 0);
    if (t >= T_ANS && t < T_WIN) woman.photo(1); if (t >= T_WIN) woman.cheer(t);
    home.pscr.material.color.set(t >= T_RING && t < T_ANS ? (Math.floor(t * 8) % 2 ? '#35e06f' : '#e8fff0') : t >= T_ANS && t < T_WIN ? '#e8fff0' : '#1c2c44');
    if (t >= T_WIN - 0.1 && i <= 10) { mum.visible = true; mum.position.set(O + 1.4, 0, -0.9); mum.rotation.y = -0.4; mum.cheer(t + 1.3); }
  }
  // Confetti.
  confetti.visible = setName === 'home' && t >= T_WIN - 0.02 && t < T_WIN + 4.5;
  if (confetti.visible) { const a = t - T_WIN; for (let n = 0; n < NCON; n++) { const c = cd[n], tt = a - (n % 8) * 0.012, fall = Math.min(tt, 1.4); dummy.position.set(SET.home + 0.25 + c.vx * tt * 0.9 + 0.12 * Math.sin(c.s + tt * c.w), 1.5 + (c.vy - 1.2) * tt * 0.75 - 2.4 * tt * tt * (tt < 1.4 ? 1 : 1) - Math.max(0, tt - 1.4) * 0.8, -0.3 + c.vz * tt * 0.5); dummy.rotation.set(c.s + tt * c.w, tt * c.w * 0.7, 0); dummy.scale.setScalar(tt < 0 ? 0 : 1); if (dummy.position.y < 0.05) dummy.position.y = 0.03; dummy.updateMatrix(); confetti.setMatrixAt(n, dummy.matrix); } confetti.instanceMatrix.needsUpdate = true; }

  /* ---- office ---- */
  if (setName === 'office') {
    office.cards.forEach((c, n) => {
      const a = T_CARD[n], q = clamp(prog(t, a, a + 0.28)), r = c.userData.rest, drop = q <= 0 ? 0 : 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2;
      c.visible = q > 0; c.position.set(r.x, r.y + 2.6 * (1 - q), r.z + 0.9 * (1 - q)); c.scale.setScalar(Math.max(0.0001, drop)); c.rotation.z = 0.25 * (1 - q) * (n % 2 ? 1 : -1);
      const tq = clamp(prog(t, a + 0.55, a + 0.8)), ts = tq <= 0 ? 0 : 1 + 2.2 * (tq - 1) ** 3 + 1.2 * (tq - 1) ** 2; c.userData.tick.scale.setScalar(Math.max(0.0001, ts));
    });
    investigator.visible = true; investigator.position.set(SET.office + 1.75, 0, -1.7); investigator.rotation.y = -0.45; investigator.stand(); if (t > at(6, 1)) investigator.point(0.8);
    // The stamp slams on.
    const sq = clamp(prog(t, T_STAMP, T_STAMP + 0.35)); stamp.position.set(SET.office, 1.7 + (1 - sq) * 0.3, -2.42 + (1 - sq) * 1.1); stamp.scale.setScalar(lerp(2.6, 1.0, sq * sq) * (1 + 0.04 * Math.sin((t - T_STAMP - 0.35) * 40) * Math.exp(-(t - T_STAMP - 0.35) * 8) * (t > T_STAMP + 0.35 ? 1 : 0))); stamp.material.opacity = clamp(sq * 3);
  }

  /* ---- street ---- */
  if (setName === 'street') {
    const O = SET.street;
    street.leaf.color.copy(seasonColor(sn, leafSummer, leafAutumn, leafBrown));
    street.trees.forEach((tr) => { tr.lv.scale.setScalar(lerp(1, 0.06, ease(sn, 0.62, 0.9))); });
    street.hillMat.color.copy(seasonColor(sn, hillSummer, hillAutumn, hillWinter));
    const lit = streetNight ? 1 : 0;
    street.winMat.emissiveIntensity = lit * 1.4; street.lampMat.emissiveIntensity = lit * 3; street.bulbs.visible = streetNight;
    street.buses.forEach((b, n) => { const on = t >= at(7, 1) && t < at(9) - 0.2; b.visible = on; const sp = 36, x = n ? 60 - ((t * sp + n * 50) % 160) : -60 + ((t * sp + 20) % 160); b.position.set(O + x, 0, n ? -1.5 : 1.5); b.rotation.y = n ? Math.PI : 0; });
    if (i === 4 || i === 5) {
      woman.visible = true; const w = clamp(prog(t, at(4), at(4, 1) + 1.0)); const x = lerp(-5.5, 4.9, smooth(w));
      woman.position.set(O + Math.min(x, 4.5), 0.14, w < 0.98 ? -3.3 - 0.7 * smooth(clamp((x - 3.0) / 1.5)) : -4.0); woman.rotation.y = w < 1 ? Math.PI / 2 : Math.PI * 0.8;
      if (w < 0.98) woman.walk(t * 1.8, 0.45); else { woman.stand(); woman.lookUp(0.3); if (i === 5 && t > at(5) + 0.2) woman.point(0.9); }
      if (i === 5 && k === 1) woman.shrug(0.7);
      walker.visible = true; walker.position.set(O - 20 + (t - at(4)) * 1.6, 0.14, -3.25); walker.rotation.y = Math.PI / 2; walker.walk(t * 1.6 + 2, 0.4);
    }
  }

  /* ---- the cut-away living room ---- */
  if (setName === 'house') {
    const gr = growAt(t), s = Math.max(0.08, gr);
    house.tree.scale.setScalar(s); house.star.rotation.y = t * 1.2;
    house.lights.visible = gr > 0.3;
    // The ceiling cracks open, then the tiles above it lift and fly.
    const cq = clamp(prog(t, T_POKE - 0.25, T_POKE + 0.35));
    house.ceil.forEach((c) => { c.rotation.z = c.userData.s * -0.55 * smooth(cq); c.position.y = 2.5 + 0.3 * smooth(cq); });
    house.tiles.forEach((tl) => {
      const u = tl.userData; tl.position.copy(u.home); tl.rotation.set(0, 0, 0);
      if (u.d < 1.6) { const tau = Math.max(0, t - T_POKE - u.d * 0.05), a = clamp(1.8 - u.d) , dx = (tl.position.x - 0.3) * 1.3, dz = (tl.position.z + 0.9) * 0.9; tl.position.set(u.home.x + dx * tau * 1.2, u.home.y + (3.6 + 2 * u.r) * tau * a - 4.9 * tau * tau * 0.9, u.home.z + dz * tau * 1.0); tl.rotation.set(tau * (4 + 5 * u.a), tau * 3 * u.r, tau * 5 * u.a); if (tl.position.y < u.home.y - 0.25) tl.position.y = u.home.y - 0.25; }
    });
    woman.visible = true; woman.position.set(SET.house - 1.7, 0, 0.9); woman.rotation.y = 0.55; woman.stand(); if (t > T_POKE + 0.2) woman.cheer(t); else woman.point(0.7);
    mum.visible = t > T_POKE + 0.4; mum.position.set(SET.house + 2.1, 0, 0.9); mum.rotation.y = -0.55; mum.cheer(t + 1.3);
  }

  /* ---- the lawn ---- */
  if (setName === 'lawn') {
    lawn.herd.forEach(({ d, glow, pool, k: n }) => {
      const a = T_REIN + n * 0.17, q = clamp(prog(t, a, a + 0.3)), sp = q <= 0 ? 0 : 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2;
      const u = Math.min(1, sp); d.userData.body.emissiveIntensity = 0.9 * u; d.userData.nose.material.emissiveIntensity = 3 * u; d.userData.bulb.color.setRGB(0.3 + 0.7 * u, 0.3 + 0.62 * u, 0.3 + 0.38 * u).multiplyScalar(0.8 + 0.6 * u); pool.material.opacity = 0.75 * u;
      glow.material.opacity = 0.3 * Math.min(1, sp); glow.scale.setScalar(3.0 * (0.8 + 0.2 * sp));
      d.position.y = 0.04 * Math.sin(t * 5 + n) * (q >= 1 ? 1 : 0);
    });
    woman.visible = mum.visible = true; const O = SET.lawn;
    woman.position.set(O - 1.0, 0, 10.2); woman.rotation.y = Math.PI; woman.stand(); woman.point(0.5 + 0.4 * Math.sin(t * 0.7));
    mum.position.set(O + 0.4, 0, 10.4); mum.rotation.y = Math.PI; mum.cheer(t * 0.9 + 1.1);
  }

  /* ---- the words ---- */
  headline.style.opacity = coverStill ? '1' : String(1 - ease(t, at(0, 1) + 0.55, at(0, 1) + 0.9));
  let ch = ['', 0];
  if (!coverStill && !afterEnd) {
    const c = (a, text) => { ch = [text, pop(t, beat.a + a)]; };
    if (i === 0 && k === 1) c(0.5, '❌ not a winner'); else if (i === 1 && k === 0) c(0.5, '🗑️ into the bin');
    else if (i === 2 && k === 0) c(0.3, `📅 ${Math.max(1, Math.round(20 * clamp(prog(t, T_FLIP[0], T_FLIP[1]))))} YEARS`); else if (i === 2 && k === 1) c(0.2, '🎱 all six match');
    else if (i === 3 && k === 0) c(0.3, '🗑️ gone'); else if (i === 3 && k === 1) c(0.3, '🤷 no proof');
    else if (i === 4 && k === 0) c(0.3, '📢 £12M unclaimed'); else if (i === 4 && k === 1) c(0.2, '📍 near her home');
    else if (i === 5 && k === 0) c(0.2, '☝️ that’s hers!'); else if (i === 5 && k === 1) c(0.2, '❓ how to prove it');
    else if (i === 6 && k === 0) c(0.2, '🔎 they check'); else if (i === 6 && k === 1) c(0.2, '✅ everything');
    else if (i === 7 && k === 0) c(0.3, '⚖️ one last rule'); else if (i === 7 && k === 1) c(0.2, '⏳ 180 days');
    else if (i === 8 && k === 0) c(0.2, '👀 anyone else?'); else if (i === 8 && k === 1) c(0.2, '🎟️ with that ticket');
    else if (i === 9 && k === 0) c(0.1, '🚫 nobody'); else if (i === 9 && k === 1) c(Math.max(0.9, T_WIN - beat.a), '🎉 YOU WON');
    else if (i === 10 && k === 0) c(0.3, '🎄 10 ft tree'); else if (i === 10 && k === 1) c(0.6, '🏠 won’t fit');
    else if (i === 11 && k === 0) c(0.2, '🦌 a whole herd'); else if (i === 11 && k === 1) c(0.2, '💡 for her mum');
  }
  chipShow(...ch);
  place.style.opacity = !coverStill && i === 4 ? String(ease(t, at(4) + 0.05, at(4) + 0.3) * (1 - ease(t, at(4, 1) + 0.3, at(4, 1) + 0.5))) : '0';
  // The £ counter on the pile (line 1b).
  const mq = !coverStill && t >= T_PILE[0] - 0.05 && t < at(2) - 0.05;
  money.style.opacity = mq ? String(ease(t, T_PILE[0] - 0.05, T_PILE[0] + 0.2)) : '0';
  if (mq) { const v = Math.round(12_000_000 * ease(t, T_PILE[0], T_PILE[1])); moneyIn.textContent = `£${v.toLocaleString('en-GB')}`; }
  // The day counter during the wait.
  const showDay = !coverStill && !afterEnd && t >= T_DAYS[0] - 0.2 && t < at(9, 1) - 0.15;
  dayChip.style.opacity = showDay ? '1' : '0'; if (showDay) dayIn.textContent = t >= T_DAYS[1] ? 'DAY 180 ✅' : `DAY ${dayAt(t)}`;
  // The ten feet.
  const ms = !coverStill && setName === 'house' && t >= T_GROW[1] - 0.6 && t < at(11) - 0.2;
  meas.style.opacity = ms ? String(ease(t, T_GROW[1] - 0.6, T_GROW[1] - 0.3)) : '0';
  if (ms) { const topY = 0.35 + 2.75 * growAt(t); measure(V(SET.house + 1.4, 0.05, -0.2), V(SET.house + 1.4, Math.min(3.05, topY), -0.2), '10 ft', 0, 120); }
  follow.update(t, afterEnd ? FOLLOW_AT : Infinity);
  const asked = clamp(prog(t, ASK, ASK + 0.15));
  question.style.opacity = String(coverStill ? 0 : asked);
  question.style.transform = `translateX(-50%) scale(${0.7 + 0.3 * asked})`;
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: line === Q ? ASK : tt, line })),
  music: { mood: 'pulse', seed: 1206, level: 0.6, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(6), kind: 'device' }, { start: at(6), end: at(7, 1), kind: 'statement' }, { start: at(7, 1), end: at(9, 1), kind: 'reveal' }, { start: at(9, 1), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), ask: +ASK.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').split(/\s+/).filter(Boolean).length, cover: +COVER.toFixed(2) },
});
