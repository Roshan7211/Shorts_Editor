/*
 * The Millennium Dome diamond raid, 7 November 2000: told and shot the reference's way (a new angle on each phrase,
 * the camera always moving, the subject whole and medium-wide, small captions low down), voice from 0.0 s.
 *
 * Lines (script.js) and where they are seen:
 *   0 the digger through the fence, at the Dome; the diamond in its case      1 the vault, the Millennium Star
 *   2-4 the plan: the gang by the digger, their tools, smoke, the speedboat  5 "Perfect! Except…": the police
 *   6 the tip-off; the swap; the fake with its tag                         7 the false wall; the cleaners
 *   8 the digger bursts through the Dome and into the vault                9 hammering the glass; the fake
 *  10 the cleaners drop their mops: police                               11 the boat waits; the gang caught
 *  12 the real diamond, in a safe across London; the follow button
 * No one is named or shown as themselves: the people are toys.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES, shown } from './script.js';
import { VOICE } from './voice.js';
import {
  BREACH, DOME_R, JETTY, OFFICE, RIVER_Z, VAULT,
  buildBoat, buildBucket, buildDiamond, buildDigger, buildDome, buildGrenade, buildHammer, buildJetty, buildMop, buildNailGun, buildOffice, buildRiver, buildSmoke, buildSparkle, buildTag, buildVault,
} from './world.js';
import { cleaner, hairdo, person, police, raider } from './people.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.14, pauses: { 4: 0.1, 5: 0.15, 9: 0.15, 11: 0.1 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.3;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.15) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatAt = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return BEATS[n]; };
const at = (i, k = 0) => C(i, k) - 0.05;

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 50,
  tint: '#eef2f8',
  backdrop: ['#0c1020', '#141a30'],
  envIntensity: 0.6,
  hemi: ['#f4f8ff', '#6a6458', 0.6],
  key: { color: '#fff4e2', intensity: 2.4, position: [3, 6, 4] },
  shadow: 6,
  lens: { focus: 3, aperture: 0.00015, maxblur: 0.002 },
  bloom: [0.12, 0.45, 1.1],
  ao: { radius: 0.15, thickness: 1, blend: 0.8 },
  film: { grain: 0.025, vignette: 0.22, aberration: 0.0008, warmth: 0.03, saturation: 1.1, contrast: 1.05 },
  softShadows: true,
});
scene.add(light.target);
const hemi = scene.children.find((o) => o.isHemisphereLight);
const ROOM = { bg: scene.background, env: scene.environment };
const SKY = makeSky(renderer, { elevation: 28, azimuth: 140, turbidity: 3, rayleigh: 1.3, mie: 0.004, cover: 0.35, seed: 6 });
// The glow (bloom) spread the bright sky over the whole frame as a white veil: outdoors it is turned well down.
const BLOOM = composer.passes.find((p) => p.constructor.name === 'UnrealBloomPass');
function setting(where) {
  if (where === 'out') {
    // A deeper sky and a bluer, farther haze: the white glare along the horizon washed the picture out.
    if (BLOOM) { BLOOM.strength = 0.03; BLOOM.threshold = 1.6; }
    scene.background = SKY.background; scene.backgroundIntensity = 0.32; scene.environment = SKY.environment; scene.environmentIntensity = 0.3;
    scene.fog = new THREE.Fog('#8fa8c0', 70, 160); light.color.set('#fff4e2'); light.intensity = 1.8; hemi.intensity = 0.4;
    return SKY.sun.clone().multiplyScalar(12);
  }
  if (BLOOM) { BLOOM.strength = 0.12; BLOOM.threshold = 1.1; }
  scene.background = ROOM.bg; scene.backgroundIntensity = 1; scene.environment = ROOM.env; scene.fog = null;
  if (where === 'vault') { scene.environmentIntensity = 0.55; light.color.set('#c8d6ff'); light.intensity = 1.2; hemi.intensity = 0.45; }
  else { scene.environmentIntensity = 0.45; light.color.set('#ffe8cc'); light.intensity = 1.3; hemi.intensity = 0.45; }
  return V(1.5, 3.5, 2.5);
}

/* ---------------------------------------------------------------- the world --- */

const dome = buildDome(), river = buildRiver(), jetty = buildJetty(), vault = buildVault(), office = buildOffice();
scene.add(dome, river, jetty, vault, office);
const digger = buildDigger(); scene.add(digger);
const boat = buildBoat(); scene.add(boat);
const smoke = buildSmoke(); scene.add(smoke);
const sparkle = buildSparkle(); scene.add(sparkle);
// The Millennium Star (the real one and the fake look the same), the fake's tag, the blue diamonds in the small cases.
const star = buildDiamond(0.1); scene.add(star);
const fake = buildDiamond(0.1); scene.add(fake);
const tag = buildTag(); fake.add(tag); tag.position.set(0.03, 0.03, 0.0); tag.scale.setScalar(2.2);
const realOne = buildDiamond(0.1); scene.add(realOne);
const blues = vault.smalls.map((c) => { const d = buildDiamond(0.04, '#7ab0ff'); d.position.copy(c.gemAt); c.add(d); return d; });
const hammers = [0, 1].map(() => { const h = buildHammer(); scene.add(h); return h; });
const nailGun = buildNailGun(); scene.add(nailGun);
const grenade = buildGrenade(); scene.add(grenade);
const mops = [0, 1].map(() => { const m = buildMop(); scene.add(m); return m; });
const bucket = buildBucket(); scene.add(bucket);
// The museum label for the fake, in front of its case.
const museum = new THREE.Group(); { const card = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.01), new THREE.MeshStandardMaterial({ color: '#f4efe0', roughness: 0.8 })); museum.add(card); const c = document.createElement('canvas'); c.width = 512; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#1a1a1a'; g.font = '900 64px Georgia, serif'; g.textAlign = 'center'; g.fillText('EVIDENCE', 256, 80); g.font = '40px Georgia, serif'; g.fillText('Replica, 2000', 256, 150); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const w = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.11), new THREE.MeshBasicMaterial({ map: tx, transparent: true })); w.position.z = 0.006; museum.add(w); museum.position.copy(VAULT).add(V(0, 0.45, -0.3 + 0.23)); museum.rotation.x = -0.3; } scene.add(museum);
const phone = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.015), new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.4 })); scene.add(phone);

// The gang (four, and the man in the boat), the officers behind the wall, the two "cleaners", the officer on the phone.
const gang = [0, 1, 2, 3].map(() => raider(person({ skin: '#f1c7a0' })));
const boatman = raider(person({ skin: '#e8b48f' }));
const hidden = [['#2a3a5a', '#f6d3b3', '#2b1d14'], ['#2a3a5a', '#9b6845', '#1b1b1b'], ['#2a3a5a', '#e8b48f', '#5a3a22'], ['#2a3a5a', '#c98b62', '#2b1d14']].map(([s, k, h]) => { const d = police(hairdo(person({ shirt: s, tie: s, skin: k, hair: h, trousers: '#1a1e26' }), h)); d.vest.visible = true; return d; });
const cleaners = [['#f6d3b3', '#8a4b2a'], ['#6e4630', '#1b1b1b']].map(([k, h]) => police(cleaner(person({ skin: k, hair: h, trousers: '#2a2e36' }))));
const caller = police(hairdo(person({ shirt: '#e8e2d4', tie: '#2a3a5a', skin: '#f1c7a0', hair: '#5a3a22' }), '#5a3a22'));
const PEOPLE = [...gang, boatman, ...hidden, ...cleaners, caller];
PEOPLE.forEach((d) => scene.add(d));

/* -------------------------------------------------------------- the people --- */

function rest(d) {
  d.visible = false; d.position.set(0, 0, 0); d.rotation.set(0, 0, 0);
  d.body.rotation.set(0, 0, 0); d.body.position.set(0, 0.27, 0); d.head.rotation.set(0, 0, 0);
  d.dance(0, 0); d.shock(0); d.angry(0);
  d.legs.forEach((l) => l.rotation.set(0, 0, 0));
  d.arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
}
function stand(d, p, ry = 0) { d.visible = true; d.position.copy(p); d.rotation.y = ry; return d; }
function arm(d, k, fwd, out = 0, bend = 0) { const { shoulder, elbow, sx } = d.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); }
const hand = (d, k) => { d.updateMatrixWorld(true); return d.arms[k].elbow.localToWorld(V(0, -0.135, 0.01)); };
/** Puts a prop in arm k's hand, lined up with the forearm. */
function inHand(o, d, k) { d.updateMatrixWorld(true); o.visible = true; o.position.copy(hand(d, k)); d.arms[k].elbow.getWorldQuaternion(o.quaternion); }
function walk(d, t, rate = 1.8, amount = 0.4) {
  const a = Math.sin(t * Math.PI * 2 * rate) * amount;
  d.legs.forEach((l, k) => { l.rotation.x = k ? -a : a; });
  d.arms.forEach(({ shoulder }, k) => { shoulder.rotation.x = k ? a * 0.7 : -a * 0.7; });
  d.body.position.y = 0.27 + Math.abs(Math.sin(t * Math.PI * 2 * rate)) * 0.012;
}
function cheer(d, t, k = 0) { const b = Math.abs(Math.sin(t * 9 + k)); d.body.position.y = 0.27 + b * 0.03; arm(d, 0, 2.7, 0.35, 0.2 * b); arm(d, 1, 2.7, 0.35, 0.2 * b); }
function handsUp(d, t, k = 0) { arm(d, 0, 2.9, 0.4, 0.1); arm(d, 1, 2.9, 0.4, 0.1); d.shock(1); d.body.position.y = 0.27 + Math.abs(Math.sin(t * 6 + k)) * 0.008; }
function folded(d) { arm(d, 0, 0.9, -0.5, 1.6); arm(d, 1, 0.9, -0.5, 1.6); }
/** Swinging a hammer down onto the glass, again and again. */
function swing(d, t, k = 0) { const s = Math.abs(Math.sin(t * 5 + k)); arm(d, 0, 1.2 + 1.6 * s, 0.05, 0.2); arm(d, 1, 1.0 + 1.4 * s, 0.05, 0.2); d.body.rotation.x = 0.2 * (1 - s); }

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 50], t, shake = 0) {
  camera.position.set(px + Math.sin(t * 37) * shake, py + Math.sin(t * 43 + 1) * shake, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
/** An orbit shot of `target`, always moving: from `dist` away (×1.3), `h` up, at azimuth `az` (0 is from +z), swinging by `swing`. */
function orbit(target, u, { dist = 1.6, h = 0.5, az = 0.4, swing = 0.22, push = 0.08, ly = 0.3, fov = 50 } = {}) {
  const e = 0.5 * smooth(u) + 0.5 * u, a = az + swing * e, d = dist * 1.3 * (1 - push * e);
  return [target.x + Math.sin(a) * d, target.y + h, target.z + Math.cos(a) * d, target.x, target.y + ly, target.z, fov];
}
function frameLight(center, half, sun) {
  if (camera.near !== 0.04) { camera.near = 0.04; camera.updateProjectionMatrix(); }
  light.target.position.copy(center);
  light.position.copy(center).add(sun);
  const cam = light.shadow.camera;
  if (cam.right !== half) { Object.assign(cam, { left: -half, right: half, top: half, bottom: -half, near: 0.1, far: 60 }); cam.updateProjectionMatrix(); }
}

/* --------------------------------------------------------------- the sound --- */

// Nothing in the pauses but the music: a punch where trouble starts, a pop and a ding where things land, and the
// sounds of the action itself (the crash, the glass, the hammers). No whooshes, beds or drones (Roshan, 1 Nov 2026).
const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  const problem = (t) => { say(t, 'thud', 0.14, { pitch: 0.5 }); say(t + 0.01, 'clack', 0.06, { pitch: 0.45 }); };
  const fix = (t) => { say(t, 'pop', 0.11, { pitch: 0.9 }); say(t + 0.04, 'chime', 0.045, { pitch: 1568 }); };
  const crash = (t) => { say(t, 'thud', 0.16, { pitch: 0.45 }); say(t + 0.02, 'clack', 0.12, { pitch: 0.5 }); say(t + 0.05, 'creak', 0.08, { dur: 0.5, pitch: 0.7 }); };
  crash(0.9); say(at(0, 2) + 0.1, 'chime', 0.06, { pitch: 2637 });
  say(at(1) + 0.1, 'chime', 0.05, { pitch: 2093 }); say(at(1, 2) + 0.05, 'chime', 0.05, { pitch: 3136 });
  fix(at(2, 1)); say(at(3) + 0.3, 'clack', 0.08, { pitch: 1.4 }); say(at(3, 1) + 0.3, 'click', 0.08, { pitch: 1.2 });
  say(at(4) + 0.2, 'pop', 0.08, { pitch: 0.7 }); fix(at(4, 1) + 0.1);
  fix(at(5)); problem(at(5, 1)); problem(at(5, 2) + 0.05);
  say(at(6) + 0.2, 'tick', 0.06); say(at(6) + 0.4, 'tick', 0.06); fix(at(6, 2) + 0.05);
  problem(at(7)); say(at(7, 2) + 0.2, 'slap', 0.05);
  crash(at(8) + 0.4); crash(at(8, 1) + 0.15);
  for (let k = 0; k < 6; k++) say(at(9) + 0.3 + k * 0.32, 'glass', 0.07);
  problem(at(9, 1)); say(at(9, 1) + 0.4, 'trombone', 0.05);
  say(at(10) + 0.3, 'clack', 0.08, { pitch: 1.2 }); problem(at(10, 1));
  say(at(11) + 0.4, 'boing', 0.04, { pitch: 0.7 }); problem(at(11, 1));
  fix(at(12, 1) + 0.4); say(at(12, 1) + 0.5, 'chime', 0.05, { pitch: 2637 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const caption = el({ left: '140px', right: '140px', top: '1330px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '56px', lineHeight: '1.12', color: '#ffffff', textWrap: 'balance', textShadow: '0 0 3px #000, 0 3px 0 #000, 3px 0 0 #000, -3px 0 0 #000, 0 -3px 0 #000, 2px 2px 0 #000, -2px 2px 0 #000, 2px -2px 0 #000, -2px -2px 0 #000, 0 8px 18px rgba(0,0,0,.35)' });
const headline = el({ left: '90px', right: '90px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '92px', lineHeight: '1.0', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `<span style="font-size:66px">They drove a</span><br><span style="color:#ffe14a">digger</span> into<br><span style="font-size:76px">the Dome 💎</span>`;
el({ position: 'relative', color: '#080b22', webkitTextStroke: '28px #080b22', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const follow = followButton(over, { top: 1345, font: FONT });

/* ---------------------------------------------------------------- render --- */

const START = BREACH.clone().add(V(4.6, 0, 2.2));
const HEADING = Math.atan2(-(BREACH.z - START.z), BREACH.x - START.x);
/** The digger outside, `p` of the way from the far side of the fence to the Dome's wall. */
function diggerOutside(p, t) {
  digger.visible = true; digger.position.copy(START).lerp(BREACH, p); digger.rotation.set(0, HEADING, 0); digger.roll(p * 5); digger.lift(0.35 + 0.1 * Math.sin(t * 3));
  const throughFence = p > 0.42;
  dome.fence.rotation.x = throughFence ? -1.3 : 0; dome.fenceMesh.visible = !throughFence;
}
/** The digger inside the vault, nosing through the back wall: `p` 0 outside, 1 in. */
function diggerInside(p) {
  digger.visible = true; digger.position.copy(VAULT).add(V(0, 0, lerp(-4.6, -3.0, p))); digger.rotation.set(0, -Math.PI / 2, 0); digger.lift(0.55); digger.roll(p * 3);
}
const CASE = VAULT.clone().add(V(0, 0, -0.3));
const GEM = CASE.clone().add(vault.big.gemAt);
/** The gang round the case: four raiders, two with hammers, one with the nail gun, one with the smoke bomb. */
function gangAtCase(t, smash) {
  const spots = [[-0.42, 0.05, Math.PI / 2], [0.42, 0.05, -Math.PI / 2], [-0.25, 0.48, 2.6], [0.28, 0.5, -2.6]];
  gang.forEach((d, k) => { const [x, z, ry] = spots[k]; stand(d, CASE.clone().add(V(x, 0, z)), ry); });
  if (smash) {
    swing(gang[0], t, 0); swing(gang[1], t, 1.5);
    inHand(hammers[0], gang[0], 0); inHand(hammers[1], gang[1], 0);
    arm(gang[2], 0, 1.5, 0.1, 0.2); inHand(nailGun, gang[2], 0); nailGun.rotateX(Math.PI / 2);
    arm(gang[3], 0, 1.2 + 0.3 * Math.sin(t * 6), 0.2, 0.3);
  }
}

function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? 0.7 : clamp(t, 0, DURATION - 1e-4);
  const beat = beatAt(Math.min(t, END - 0.01)), i = coverStill ? 0 : t >= END ? LAST : beat.i, k = coverStill ? 0 : beat.k;
  const u = clamp(prog(t, beat.a, beat.b));
  PEOPLE.forEach(rest);
  museum.visible = false;
  for (const o of [digger, fake, realOne, ...hammers, nailGun, grenade, ...mops, bucket, phone]) o.visible = false;
  hidden.forEach((d) => { d.vest.visible = true; }); cleaners.forEach((d) => { d.vest.visible = false; });
  star.visible = true; star.position.copy(GEM); star.rotation.set(0, t * 0.8, 0);
  vault.big.crack(0); vault.burst(0); dome.hole.visible = false; dome.fence.rotation.x = 0; dome.fenceMesh.visible = true; dome.fence.visible = true;
  smoke.puff(0); smoke.scale.setScalar(1); sparkle.burst(0); river.flow(t); boat.bob(t); office.open(0);
  boat.position.copy(JETTY).add(V(0.7, -0.3, 1.3)); boat.rotation.y = 0;
  let v, sun = V(1.5, 3.5, 2.5), centre = V(), half = 3, shake = 0;
  const outside = () => { sun = setting('out'); half = 10; };
  const inVault = () => { sun = setting('vault'); centre = CASE.clone(); half = 4; };

  if (i === 0) {
    if (k <= 1) {
      // The digger smashes through the fence and drives at the Dome; then the whole Dome, the digger at its side.
      outside();
      const p = k === 0 ? 0.15 + 0.5 * smooth(u) : 0.65 + 0.33 * smooth(u);
      diggerOutside(p, t);
      if (k === 1 && u > 0.85) { dome.hole.visible = true; shake = 0.03; }
      v = k === 0 ? orbit(digger.position, u, { dist: 2.8, h: 0.8, az: -0.7, swing: 0.35, ly: 0.4 }) : orbit(BREACH.clone().add(V(0, 0, 1)), u, { dist: 9.5, h: 4.5, az: 0.85, swing: -0.15, ly: 1.2 });
      dome.fence.visible = !coverStill;
      if (coverStill) v = orbit(digger.position.clone().add(V(-0.6, 0, -0.4)), 0.4, { dist: 3.4, h: 0.9, az: 1.25, swing: 0, ly: 0.75 });
      centre = digger.position.clone();
    } else {
      inVault();
      sparkle.position.copy(GEM); sparkle.burst((t * 0.8) % 1, 0.25);
      v = orbit(CASE, u, { dist: 1.15, h: 0.85, az: 0.3, swing: -0.3, ly: 0.62 });
    }
  } else if (i === 1) {
    // The Millennium Star in its case: from across the room, then close, turning in the spotlight.
    inVault();
    sparkle.position.copy(GEM); sparkle.burst((t * 0.9) % 1, 0.22);
    v = [orbit(CASE, u, { dist: 2.6, h: 1.2, az: -0.4, swing: 0.3, ly: 0.5 }), orbit(CASE, u, { dist: 0.9, h: 0.75, az: 0.5, swing: -0.3, ly: 0.66, push: 0.15 }), orbit(CASE, u, { dist: 0.75, h: 0.72, az: -0.2, swing: 0.4, ly: 0.66, push: 0.1 }), orbit(CASE, u, { dist: 3.0, h: 1.5, az: 0.6, swing: -0.3, ly: 0.45 })][k];
    if (k === 3) sparkle.burst((t * 1.3) % 1, 0.35);
  } else if (i <= 4) {
    // The plan, by the river: the gang round the digger; their tools; smoke; the speedboat waiting at the jetty.
    outside();
    const base = START.clone().add(V(-0.6, 0, 0.6));
    digger.visible = true; digger.position.copy(START); digger.rotation.set(0, HEADING, 0); digger.lift(0.35);
    gang.forEach((d, j) => stand(d, base.clone().add(V(-0.5 + j * 0.34, 0, 0.55 + (j % 2) * 0.15)), -0.4 + j * 0.1));
    centre = base;
    if (i === 2) {
      if (k === 0) { arm(gang[1], 0, 1.6, 0.2, 0); gang[1].rotation.y = 0.9; v = orbit(base.clone().add(V(-0.1, 0, 0.6)), u, { dist: 2.0, h: 0.75, az: -0.35, swing: 0.25, ly: 0.4 }); }
      else { diggerOutside(0.05 + 0.3 * smooth(u), t); gang.forEach((d, j) => { cheer(d, t, j); }); v = orbit(START.clone().add(V(-1.0, 0, -0.3)), u, { dist: 3.0, h: 1.1, az: -1.3, swing: 0.2, ly: 0.45 }); }
    } else if (i === 3) {
      // Hammers held up, the nail gun shown off.
      arm(gang[0], 0, 2.4, 0.2, 0.2); inHand(hammers[0], gang[0], 0);
      arm(gang[1], 0, 2.4, 0.2, 0.2); inHand(hammers[1], gang[1], 0);
      arm(gang[2], 0, 1.5, 0.1, 0.1); inHand(nailGun, gang[2], 0); nailGun.rotateX(Math.PI / 2);
      v = k === 0 ? orbit(base.clone().add(V(-0.25, 0, 0.6)), u, { dist: 1.5, h: 0.6, az: -0.3, swing: 0.3, ly: 0.45 }) : orbit(base.clone().add(V(0.0, 0, 0.6)), u, { dist: 1.3, h: 0.55, az: 0.35, swing: -0.25, ly: 0.45 });
    } else {
      if (k === 0) { arm(gang[3], 0, 2.2 - 1.5 * smooth(clamp(u * 2)), 0.1, 0.2); grenade.visible = true; if (u < 0.5) inHand(grenade, gang[3], 0); else { grenade.position.copy(base).add(V(0.5, 0.05, 1.4)); } smoke.position.copy(base).add(V(0.9, 0.1, 1.6)); smoke.scale.setScalar(0.45); smoke.puff(Math.max(0, (u - 0.45) * 2)); v = orbit(base.clone().add(V(0.3, 0, 1.0)), u, { dist: 2.2, h: 0.75, az: 0.4, swing: -0.3, ly: 0.4 }); }
      else if (k === 1) { sparkle.position.copy(GEM); sparkle.burst((t * 0.9) % 1, 0.25); inVault(); gang.forEach((d) => { d.visible = false; }); digger.visible = false; arm(gang[0], 0, 1.4, 0, 0.2); stand(gang[0], CASE.clone().add(V(0.0, 0, 0.45)), Math.PI); arm(gang[0], 0, 1.7 - 0.3 * u, 0, 0.1); v = orbit(CASE, u, { dist: 1.5, h: 0.85, az: 0.6, swing: -0.3, ly: 0.55 }); }
      else {
        // The speedboat, ready at the jetty, the driver at the wheel; it roars off in their plan.
        gang.forEach((d) => { d.visible = false; }); digger.visible = false;
        const go = smooth(clamp(prog(t, at(4, 2), E(4) + 0.1)));
        boat.position.copy(JETTY).add(V(0.7 + go * 3.5, -0.3, 1.3 + go * 1.2)); boat.rotation.y = -0.3 * go;
        stand(boatman, boat.position.clone().add(V(-0.2, -0.05, 0)), Math.PI / 2 - 0.3 * go); boatman.legs.forEach((l) => { l.rotation.x = -1.2; }); arm(boatman, 0, 1.2, 0, 0.3); arm(boatman, 1, 1.2, 0, 0.3);
        centre = boat.position.clone();
        v = k === 2 ? orbit(boat.position.clone().add(V(0.2, 0, 0.1)), u, { dist: 3.3, h: 1.1, az: -0.4, swing: 0.2, ly: 0.2 }) : orbit(JETTY.clone().add(V(3.4, -0.3, 2.3)), u, { dist: 4.2, h: 2.0, az: 0.6, swing: -0.2, ly: 0.1 });
      }
    }
  } else if (i === 5) {
    if (k <= 1) {
      // "Perfect!" The gang cheering by the digger; "Except…" they freeze.
      outside();
      const base = START.clone().add(V(-0.6, 0, 0.6));
      digger.visible = true; digger.position.copy(START); digger.rotation.set(0, HEADING, 0); digger.lift(0.35);
      gang.forEach((d, j) => { stand(d, base.clone().add(V(-0.5 + j * 0.34, 0, 0.55 + (j % 2) * 0.15)), -0.3 + j * 0.1); if (k === 0) cheer(d, t, j); else { d.shock(1); d.head.rotation.y = 0.4 * Math.sin(t * 6 + j); } });
      centre = base;
      v = k === 0 ? orbit(base.clone().add(V(0, 0, 0.6)), u, { dist: 1.9, h: 0.7, az: 0.4, swing: -0.3, ly: 0.4 }) : orbit(base.clone().add(V(0, 0, 0.6)), u, { dist: 1.3, h: 0.55, az: -0.3, swing: 0.25, ly: 0.42, push: 0.15 });
    } else {
      // The police already knew: officers in the vault, arms folded, nodding.
      inVault();
      hidden.forEach((d, j) => { stand(d, CASE.clone().add(V(-0.6 + j * 0.4, 0, 0.9)), 0); folded(d); d.head.rotation.x = 0.1 * Math.sin(t * 4 + j); });
      v = orbit(CASE.clone().add(V(0, 0, 0.8)), u, { dist: 1.9, h: 0.7, az: 0.2, swing: -0.25, ly: 0.42 });
    }
  } else if (i === 6) {
    if (k === 0) {
      // The tip-off: an officer at his desk takes the call.
      sun = setting('office'); half = 3;
      const at0 = OFFICE.clone().add(V(-1.0, 0, -0.15));
      stand(caller, at0, Math.PI * 0.05); arm(caller, 0, 2.2, 0.5, 2.4); phone.visible = true; phone.position.copy(hand(caller, 0)).add(V(0, 0.02, 0)); caller.head.rotation.z = 0.15; caller.vest.visible = false;
      centre = at0;
      v = orbit(at0, u, { dist: 1.6, h: 0.65, az: 0.4, swing: -0.3, ly: 0.4 });
    } else {
      // The swap: an officer lifts the real diamond out of the case, and puts in a fake with a tag on it.
      inVault();
      const d = hidden[0]; d.vest.visible = false; stand(d, CASE.clone().add(V(0, 0, 0.38)), Math.PI);
      arm(d, 0, 1.75, 0.0, 0.15);
      const h = hand(d, 0);
      if (k === 1) { star.position.copy(GEM).lerp(h.clone().add(V(0, 0.02, 0)), smooth(clamp(u * 2))); }
      else { star.visible = false; fake.visible = true; fake.position.copy(h).lerp(GEM, smooth(clamp(u * 2))); fake.rotation.set(0, t * 0.8, 0); sparkle.position.copy(GEM); sparkle.burst(clamp((u - 0.5) * 2), 0.2); }
      v = orbit(CASE, u, { dist: k === 1 ? 1.4 : 1.05, h: 0.85, az: k === 1 ? 0.7 : -0.5, swing: k === 1 ? -0.3 : 0.3, ly: 0.6 });
    }
  } else if (i === 7) {
    // They hid: officers ducking behind the false wall; seen over the top; the cleaners mopping in front of the case.
    inVault();
    star.visible = false; fake.visible = true; fake.position.copy(GEM); fake.rotation.set(0, t * 0.8, 0);
    const wall = vault.falseWall.position.clone().add(VAULT);
    hidden.forEach((d, j) => { stand(d, wall.clone().add(V(-0.45, 0, -0.7 + j * 0.42)), Math.PI / 2); folded(d); d.body.rotation.x = 0.15; if (k === 0) { walk(d, t + j, 1.8, 0.3); d.position.x = wall.x - 0.45 - 0.6 * (1 - smooth(u)) * (j % 2 ? 1 : 0.6); } });
    if (k === 2) {
      cleaners.forEach((d, j) => { stand(d, CASE.clone().add(V(j ? 0.45 : -0.45, 0, 0.62)), j ? -0.6 : 0.6); arm(d, 0, 0.7 + 0.25 * Math.sin(t * 5 + j), 0.1, 0.4); arm(d, 1, 0.9 + 0.25 * Math.sin(t * 5 + j), -0.1, 0.4); inHand(mops[j], d, 0); mops[j].rotation.set(0.25 * Math.sin(t * 5 + j), d.rotation.y, 0.2); mops[j].position.y = 0.32; });
      bucket.visible = true; bucket.position.copy(CASE).add(V(0.62, 0, 0.85));
      v = orbit(CASE.clone().add(V(0, 0, 0.5)), u, { dist: 2.1, h: 0.85, az: 0.15, swing: -0.25, ly: 0.42 });
    } else {
      v = k === 0 ? orbit(wall.clone().add(V(0.1, 0, 0)), u, { dist: 2.4, h: 2.2, az: 1.0, swing: -0.25, ly: 0.1 }) : orbit(wall.clone().add(V(-0.5, 0, -0.3)), u, { dist: 2.1, h: 1.05, az: 0.12, swing: -0.12, ly: 0.35 });
      centre = wall.clone();
    }
  } else if (i === 8) {
    if (k === 0) {
      // On the day: the digger hits the Dome; the wall gives.
      outside();
      const p = 0.7 + 0.3 * smooth(clamp(u * 1.6));
      diggerOutside(p, t);
      if (p > 0.97) { dome.hole.visible = true; shake = 0.025 * Math.exp(-(u - 0.6) * 8); }
      v = orbit(BREACH.clone().add(V(0.8, 0, 0.6)), u, { dist: 3.4, h: 1.1, az: 0.75, swing: -0.25, ly: 0.45 });
      centre = BREACH.clone();
    } else {
      // Inside, the back wall of the vault bursts and the digger's bucket comes through; the clock on the wall says on time.
      inVault();
      star.visible = false; fake.visible = true; fake.position.copy(GEM); fake.rotation.set(0, t * 0.8, 0);
      const p = smooth(clamp(u * 2));
      diggerInside(p); vault.burst(Math.min(0.999, p * 1.1));
      shake = p < 1 ? 0.02 : 0.005;
      gang.forEach((d, j) => { stand(d, VAULT.clone().add(V(-0.6 + j * 0.4, 0, -2.6 + p * 0.6)), 0); if (p > 0.6) walk(d, t + j, 2, 0.35); d.visible = p > 0.5; });
      v = orbit(VAULT.clone().add(V(0, 0, -2.2)), u, { dist: 2.6, h: 1.1, az: 0.35, swing: -0.25, ly: 0.5 });
      centre = VAULT.clone().add(V(0, 0, -2));
    }
  } else if (i === 9) {
    // Hammering at the glass, smoke rolling; then close: the "diamond" has a tag on it, FAKE.
    inVault();
    star.visible = false; fake.visible = true; fake.position.copy(GEM); fake.rotation.set(0, t * 0.8, 0);
    diggerInside(1); vault.burst(0.999);
    gangAtCase(t, k === 0);
    vault.big.crack(k === 0 ? clamp(u * 1.3) : 0.35);
    smoke.position.copy(CASE).add(V(1.6, 0.05, -1.6)); smoke.scale.setScalar(0.6); smoke.puff(k === 0 ? 1 + (t - at(9)) * 0.8 : 0);
    if (k === 1) { gang.forEach((d, j) => { d.shock(1); d.head.rotation.x = 0.3; }); fake.rotation.set(0, 0.15 + Math.sin(t * 2) * 0.1, 0); }
    v = k === 0 ? orbit(CASE, u, { dist: 1.7, h: 0.9, az: 0.5, swing: -0.3, ly: 0.5 }) : orbit(GEM.clone().setY(0), u, { dist: 0.45, h: 0.72, az: 0.15, swing: 0.25, ly: 0.66, push: 0.15 });
  } else if (i === 10) {
    // The cleaners drop their mops and turn out to be police; officers pour out from behind the wall; hands up.
    inVault();
    star.visible = false; fake.visible = true; fake.position.copy(GEM);
    diggerInside(1); vault.burst(0.999); vault.big.crack(1);
    smoke.position.copy(CASE).add(V(1.6, 0.05, -1.6)); smoke.scale.setScalar(0.6); smoke.puff(1 + (t - at(9)) * 0.8);
    gangAtCase(t, false);
    gang.forEach((d, j) => handsUp(d, t, j));
    const drop = clamp(prog(t, at(10) + 0.2, at(10) + 0.6));
    cleaners.forEach((d, j) => {
      stand(d, CASE.clone().add(V(j ? 0.62 : -0.62, 0, 0.78)), j ? -0.7 : 0.7);
      d.vest.visible = drop > 0.5; arm(d, 0, 1.4 * drop, 0.1, 0.2); arm(d, 1, 1.4 * drop, -0.1, 0.2);
      mops[j].visible = true; mops[j].position.copy(d.position).add(V(j ? -0.12 : 0.12, 0.3 - 0.25 * drop, 0.1)); mops[j].rotation.set(0, 0, (j ? -1 : 1) * 1.4 * drop);
    });
    if (k >= 1) hidden.forEach((d, j) => { const out = smooth(clamp(prog(t, at(10, 1), at(10, 1) + 0.6))); stand(d, CASE.clone().add(V(-1.4 + out * 0.4, 0, -0.6 + j * 0.45)), Math.PI / 2 - 0.2); arm(d, 0, 1.4, 0, 0.3); arm(d, 1, 1.4, 0, 0.3); });
    v = k === 0 ? orbit(CASE.clone().add(V(0, 0, 0.5)), u, { dist: 2.0, h: 0.8, az: -0.3, swing: 0.3, ly: 0.45 }) : k === 1 ? orbit(CASE.clone().add(V(-0.2, 0, 0.1)), u, { dist: 2.8, h: 1.6, az: 0.6, swing: -0.3, ly: 0.35 }) : orbit(CASE.clone().add(V(-0.3, 0, 0.2)), u, { dist: 3.4, h: 2.6, az: -0.5, swing: 0.3, ly: 0.2 });
  } else if (i === 11) {
    if (k === 0) {
      // The speedboat still at the jetty, its driver looking at his watch.
      outside();
      stand(boatman, boat.position.clone().add(V(-0.2, -0.05, 0)), Math.PI / 2); boatman.legs.forEach((l) => { l.rotation.x = -1.2; });
      arm(boatman, 0, 1.5, -0.3, 1.5); boatman.head.rotation.x = 0.4 * smooth(u);
      v = orbit(boat.position, u, { dist: 2.2, h: 0.9, az: -0.4, swing: 0.35, ly: 0.2 });
      centre = boat.position.clone();
    } else {
      // The whole gang caught: hands up, officers all round; then the Dome from across the river.
      if (k === 1) {
        inVault();
        star.visible = false; fake.visible = true; fake.position.copy(GEM); vault.big.crack(1);
        diggerInside(1); vault.burst(0.999);
        gangAtCase(t, false); gang.forEach((d, j) => handsUp(d, t, j));
        [...hidden, ...cleaners].forEach((d, j) => { d.vest.visible = true; const a = (j / 6) * Math.PI * 2; stand(d, CASE.clone().add(V(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0)), Math.atan2(-Math.cos(a), -Math.sin(a))); arm(d, 0, 1.4, 0, 0.3); arm(d, 1, 1.4, 0, 0.3); });
        v = orbit(CASE, u, { dist: 2.4, h: 2.2, az: 0.3, swing: 0.35, ly: 0.2 });
      } else {
        outside();
        diggerOutside(1, t); dome.hole.visible = true;
        v = orbit(V(0, 0, 0), u, { dist: 14.5, h: 3.6, az: 0.45, swing: -0.15, ly: 1.6 });
        centre = V(2, 0, 4);
      }
    }
  } else if (i === LAST && k >= 3 && t < END) {
    // And the fake? On show in a police museum: its case, its tag, a label.
    inVault();
    star.visible = false; fake.visible = true; fake.position.copy(GEM); fake.rotation.set(0, t * 0.6, 0);
    fake.rotation.set(0, 0.15 + Math.sin(t * 1.5) * 0.12, 0);
    v = k === 3 ? orbit(CASE, u, { dist: 1.6, h: 0.9, az: 0.25, swing: -0.2, ly: 0.55 }) : orbit(CASE, u, { dist: 0.6, h: 0.72, az: 0.1, swing: 0.15, ly: 0.66, push: 0.1 });
  } else {
    // The real one: in a safe, in an office across London, sparkling the whole time.
    sun = setting('office'); half = 3;
    star.visible = false;
    const open = smooth(clamp(prog(t, at(12, 1), at(12, 1) + 0.6)));
    office.open(-1.9 * (k === 0 ? 0 : open));
    realOne.visible = true; realOne.scale.setScalar(0.7); realOne.position.copy(OFFICE).add(office.gemAt).add(V(0, 0.04, 0)); realOne.rotation.set(0, t * 0.7, 0);
    sparkle.position.copy(realOne.position); sparkle.burst(k > 0 ? (t * 0.9) % 1 : 0, 0.2);
    const S = OFFICE.clone().add(V(1.4, 0, -1.6));
    centre = S;
    v = t > END ? orbit(OFFICE.clone().add(V(0.2, 0, -0.8)), clamp(prog(t, END, DURATION)), { dist: 2.4, h: 1.0, az: -0.3, swing: 0.2, ly: 0.7 })
      : k === 0 ? orbit(S, u, { dist: 2.0, h: 1.0, az: -0.3, swing: 0.25, ly: 0.85 }) : k === 1 ? orbit(S, u, { dist: 1.1, h: 0.95, az: 0.1, swing: -0.25, ly: 0.85, push: 0.12 }) : orbit(OFFICE.clone().add(V(0.2, 0, -0.8)), u, { dist: 2.4, h: 1.0, az: -0.3, swing: 0.2, ly: 0.7 });
  }
  frameLight(centre, half, sun);
  aim(v, t, shake);

  // No captions (Roshan, 2 Nov 2026): the voice carries the story.
  headline.style.opacity = coverStill ? '1' : '0';
  follow.update(t, t > END ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((t, line) => ({ t, line })),
  music: { mood: 'pulse', seed: 2000, level: 0.28, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(8), kind: 'device' }, { start: at(8), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.length, starts: starts.map((s) => +s.toFixed(2)), words: LINES.flat().join(' ').replace(/\[[a-z ]+\]|\*/g, '').split(/\s+/).filter(Boolean).length },
});
