/*
 * How does Tesla's new Roadster drive upside down? The demo of 15 October 2026 explained: tyre grip is the limit;
 * fans under the floor (with skirts) take air from beneath, so the air above pins the car down, even upside down;
 * cold-gas thrusters push four to five times harder than the tyres can. Told as an explainer with x-ray cutaways,
 * one word at a time mid-screen, names and numbers beside the parts; in one place, a rocket test site in Texas in
 * the sun. The camera holds or drifts while a line is spoken and swoops (about half a second) only to the next
 * thing spoken about, or follows the car; hard cuts only between places (pad, ramp, jump lane, launch lane, gate).
 *
 *   0  the hook: upside down on the ramp, it lets go, rolls and lands   8  the valve, the blast, an angry balloon
 *   1  the car rolls in: Tesla's new Roadster                          9  force arrows: tyres x1, thrusters x4-5
 *   2  wheelspin and smoke: tyre grip                                  10 the demo again, with labels
 *   3  x-ray on: two tricks; fans                                      11 the jump over five cars and a lorry
 *   4  under the floor: the fans, the air, the skirts dropping         12 the dummy in the spacesuit, nodding
 *   5  the air above pressing down; less under it; pinned              13 0-60 off the line; the board: 0.81 s
 *   6  held on the ramp's ceiling, x-ray                               14 the air running out; the public road
 *   7  the tanks: 600 litres                                           15 it hops: very, very expensively
 *                                                                      16 the question, under the follow button
 *
 * Facts are in script.js; the site and the car are world.js, on the kit's real.js.
 */
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { hookHeadline } from './hook.js';
import { LINES, QUESTION, shown } from './script.js';
import { VOICE } from './voice.js';
import { makeSky } from './real.js';
import { BOARD, JUMP_X, RAMP, RAMP_END, ROAD_Z, arrowGeo, buildBalloon, buildBoard, buildCar, buildLorry, buildParticles, buildRamp, buildRoadster, buildSite, curve, rampPath, skin } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const mix = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
let COVER_T = 1.15;
window.setCover = (v) => { COVER_T = v; };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.05, gap: 0.05, pauses: { 0: 0.15, 8: 0.35, 11: 0.5, 12: 0.25, 15: 0.3 } });
const { starts, C, E } = clock;
const END = E(QUESTION.line - 1) + 0.25;
const FOLLOW_AT = END + 0.15;
const ASK = Math.max(starts[QUESTION.line], FOLLOW_AT + 0.3);
const DURATION = Math.ceil(Math.max(FOLLOW_AT + FOLLOW_LENGTH, ASK + VOICE[QUESTION.line].duration + 0.6) * 30) / 30;
const CUT = [...starts.map((s, i) => (i ? s - 0.05 : 0)), END];
const shotAt = (t) => { let shot = 0; CUT.forEach((at, i) => { if (t >= at && i <= 16) shot = i; }); return shot; };

const T = {
  release: 0.62, land: 0.62 + 1.75,
  grip: C(2, 1), spin: C(2, 3),
  tricks: C(3, 0), trickOne: C(3, 1), fans: C(3, 2),
  floor: CUT[4], suck: C(4, 1), skirts: C(4, 2), seal: C(4, 3),
  above: CUT[5], tonnes: C(5, 2), away: C(5, 3), pinned: C(5, 4),
  hold: CUT[6], upside: C(6, 1),
  trickTwo: CUT[7], thrusters: C(7, 1), tanks: C(7, 2), litres: C(7, 3),
  valve: CUT[8], blast: C(8, 1), noFire: C(8, 2), balloon: C(8, 3),
  says: CUT[9], times: C(9, 1), tyres: C(9, 2),
  demo: CUT[10], fansOn: C(10, 1), upsideDown: C(10, 2), fire: C(10, 3), rolls: C(10, 4), lands: C(10, 5),
  jumped: CUT[11], lorry: C(11, 1),
  driver: CUT[12], dummy: C(12, 1),
  nought: CUT[13], screen: C(13, 1), secs: C(13, 2),
  catchy: CUT[14], air: C(14, 1), flying: C(14, 2), roads: C(14, 3),
  fly: CUT[15], jumps: C(15, 1), pricey: C(15, 2),
};
T.launch = T.nought + 0.35;
T.takeoff = T.jumped + 0.9;

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 34, tint: '#eef4ff', backdrop: ['#6fb0ea', '#d8ecf8'], envIntensity: 0.6, hemi: ['#eaf4ff', '#5a6a4a', 0.5],
  key: { color: '#fff3e2', intensity: 3, position: [-30, 40, 30] }, shadow: 14,
  lens: { focus: 12, aperture: 0.00015, maxblur: 0.0018 }, bloom: [0.07, 0.3, 1.3], ao: { radius: 0.35, thickness: 1, blend: 1 },
  softShadows: true, shadowMap: 4096,
  film: { grain: 0.01, vignette: 0.18, aberration: 0, warmth: 0.02, saturation: 1.14, contrast: 1.07 },
});
renderer.toneMappingExposure = 0.6;
// The contact shading (GTAO) is worked out from a pass that draws everything as solid; see-through things (the jets,
// the x-ray shell, glass, glows) would get dark rims in it, so they sit that pass out, as particles already do.
{
  const gtao = composer.passes.find((pass) => pass.constructor.name === 'GTAOPass');
  const hide = gtao._overrideVisibility.bind(gtao);
  gtao._overrideVisibility = function () {
    hide();
    this.scene.traverse((o) => { if (o.visible && o.isMesh && (o.material.transparent || o.material.isShaderMaterial)) { o.visible = false; this._visibilityCache.push(o); } });
  };
  // The kit mends not-a-number pixels before the contact shading, but that pass can make one of its own (a normal
  // of no length), which the lens blur then spreads into a black disc. Mend again after it.
  const mend = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1 / 1080, 1 / 1920) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 texel; varying vec2 vUv;
      // Written so the compiler cannot fold it away (isnan can be, on some GPUs): a number is either below, above or
      // equal to nought; one that is none of them is not a number. Huge ones are treated the same.
      bool nan1(float v) { return !(v < 0.0 || v > 0.0 || v == 0.0); }
      bool bad(vec3 c) { return nan1(c.r) || nan1(c.g) || nan1(c.b) || any(greaterThan(abs(c), vec3(1e4))); }
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        if (bad(c)) {
          vec4 sum = vec4(0.0);
          for (int k = 0; k < 8; k++) {
            float a = float(k) * 0.785398;
            vec3 n = texture2D(tDiffuse, vUv + texel * 2.0 * vec2(cos(a), sin(a))).rgb;
            if (!bad(n)) sum += vec4(n, 1.0);
          }
          c = sum.a > 0.0 ? sum.rgb / sum.a : vec3(0.5);
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  composer.insertPass(mend, composer.passes.indexOf(gtao) + 1);
}
// Near plane at 25 cm: any closer and the depth buffer cannot tell the pad from the grass under it far off.
camera.near = 0.25; camera.far = 4000; camera.updateProjectionMatrix();
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 38, azimuth: 200, turbidity: 2.4, rayleigh: 1.2, mie: 0.003, cover: 0.35, seed: 21 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.55; scene.backgroundIntensity = 0.5;
scene.fog = new THREE.Fog('#c8d8e6', 500, 2600);

/* ----------------------------------------------------------------- the world --- */

scene.add(buildSite());
scene.add(buildRamp());
const car = buildRoadster({ colour: '#a30c18' });
scene.add(car);
const board = buildBoard();
board.position.copy(BOARD);
board.rotation.y = -Math.PI / 2 - 0.5;
scene.add(board);
// The line jumped: a two-seat pod, a pickup, the lorry in the middle, an SUV and a saloon, side by side.
[['pod', '#e8e8e4'], ['pickup', '#8e959c'], null, ['suv', '#1d2430'], ['sedan', '#2b5aa0']].forEach((k, i) => {
  const v = k ? buildCar(...k) : buildLorry();
  v.position.set(JUMP_X, 0, -7 + i * 3.5);
  v.rotation.y = Math.PI / 2;
  scene.add(v);
});
const balloon = buildBalloon();
scene.add(balloon);

// Mist from the jets, dust and smoke (soft white), and the air drawn under the car (bright, additive).
const mist = buildParticles(2600);
scene.add(mist);
const flow = buildParticles(700, true);
scene.add(flow);

// The air pressing on the car: arrows over the body, in the car's frame (so they turn with it).
const pressMat = new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#7fd8ff', emissiveIntensity: 1.6, transparent: true, opacity: 0 });
const ARROWS = [];
for (let i = 0; i < 5; i++) for (let k = 0; k < 9; k++) {
  const x = -0.72 + i * 0.36, s = 0.08 + k * 0.105;
  ARROWS.push({ x, z: -2.25 + s * 4.5, top: skin(s, Math.PI / 2).y * (1 - (Math.abs(x) / 1.1) ** 3 * 0.25) });
}
const press = new THREE.InstancedMesh(arrowGeo(0.7, 0.028), pressMat, ARROWS.length);
press.frustumCulled = false;
car.body.add(press);
// The air under the floor, as a glowing cushion that thins as the fans take it away.
const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 2.16), new THREE.MeshBasicMaterial({ color: '#58c8ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
cushion.position.set(0, 0.075, 0);
car.add(cushion);
// Force arrows for "four to five times": the tyres' push and the thrusters', forwards.
const forceGreen = new THREE.Mesh(arrowGeo(1, 0.05).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#5cf07a', emissiveIntensity: 1.5 }));
const forceOrange = new THREE.Mesh(arrowGeo(1, 0.09).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ff8a1e', emissiveIntensity: 1.7 }));
for (const a of [forceGreen, forceOrange]) { a.visible = false; car.add(a); }

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Futura', 'Avenir Next', 'Noto Color Emoji', sans-serif";
const RED = '#ff3b3b', CYAN = '#7fe3ff', ORANGE = '#ff9a2e', YELLOW = '#ffd23f', GREEN = '#6cf08a';
const EDGE = '0 0 2px #000, 0 4px 0 #000, 4px 0 0 #000, -4px 0 0 #000, 0 -4px 0 #000, 3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 8px 18px rgba(0,0,0,.45)';
const WORDS = [];
LINES.forEach((line, i) => i !== QUESTION.line && line.forEach((cap, k) => {
  const a = C(i, k), b = k + 1 < line.length ? C(i, k + 1) : E(i);
  const words = shown(cap).split(/\s+/).filter(Boolean);
  let hot = false;
  const parts = words.map((w) => { if (w.startsWith('*')) hot = true; const wd = w.replace(/\*/g, ''); const isHot = hot; if (/\*[.,?!']*$/.test(w)) hot = false; return { word: wd, hot: isHot }; });
  const total = parts.reduce((s, p) => s + p.word.length + 2, 0);
  let at = a;
  parts.forEach((p) => { const d = ((p.word.length + 2) / total) * (b - a); WORDS.push({ ...p, at, end: at + d }); at += d; });
}));
const word = el({ left: '60px', right: '60px', top: '880px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '86px', color: '#ffffff', textShadow: EDGE, textTransform: 'uppercase' });
function showWord(t) {
  const w = WORDS.find((x) => t >= x.at && t < x.end + 0.06);
  word.textContent = w ? w.word.replace(/[.,:]$/, '') : '';
  word.style.color = w && w.hot ? YELLOW : '#ffffff';
  const pop = w ? clamp(prog(t, w.at, w.at + 0.07)) : 0;
  word.style.transform = `scale(${0.85 + 0.15 * pop})`;
}
const labels = [];
function label(html, colour = ORANGE, size = 56) {
  const d = el({ left: '0', top: '0', fontFamily: FONT, fontWeight: '800', fontSize: `${size}px`, color: colour, whiteSpace: 'nowrap', opacity: '0', textShadow: EDGE }, over, html);
  labels.push(d);
  return d;
}
const L = {
  roadster: label('Tesla Roadster · 2026', '#ffffff', 54),
  grip: label('tyre grip', GREEN, 58),
  fans: label('fans', CYAN, 60), skirts: label('skirts', ORANGE, 58),
  tonnes: label('≈ 10 tonnes on every m²', CYAN, 50), less: label('less air under', CYAN, 52),
  tanks: label('600 litres of air', CYAN, 58), valve: label('valve', YELLOW, 52),
  tyreX: label('tyres ×1', GREEN, 56), thrustX: label('thrusters ×4–5', ORANGE, 60),
  fansOn: label('fans on', CYAN, 56), fire: label('thrusters', ORANGE, 58),
  board: label('Tesla\'s figure', '#ffffff', 46),
  gauge: label('', CYAN, 60), road: label('not approved for public roads', RED, 46),
};
const v3 = new THREE.Vector3();
// Labels are placed after the camera is set for the frame (they are projected through it), so `place` only queues them.
let queued = [];
const place = (...args) => queued.push(args);
function placeNow(d, at, from, t, dx = 0, dy = 0, until = Infinity) {
  if (t < from || t > until) { d.style.opacity = '0'; return; }
  v3.copy(at).project(camera);
  const half = d.offsetWidth / 2 + 16;
  let x = Math.min(1080 - 117 - half, Math.max(117 + half, (v3.x * 0.5 + 0.5) * 1080 + dx)), y = Math.min(1540, Math.max(300, (-v3.y * 0.5 + 0.5) * 1920 + dy));
  if (y > 830 && y < 1060) y = y < 945 ? 790 : 1110;
  const pop = clamp(prog(t, from, from + 0.15));
  d.style.opacity = String(v3.z < 1 ? pop : 0);
  d.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${0.6 + 0.4 * pop})`;
}
const hook = hookHeadline(over, [{ html: `How does this car drive <span style="color:${YELLOW}">upside down?</span> 🤯`, at: 0.0, size: 82 }], { font: FONT, ink: '#0c0f14', fill: '#ffffff', fade: [2.5, 2.9] });
const tagline = el({ left: '50%', top: '1225px', transform: 'translateX(-50%)', padding: '12px 30px 14px', background: '#fffdf6', color: '#14100c', fontFamily: FONT, fontWeight: '800', fontSize: '42px', borderRadius: '16px', border: '4px solid #14100c', whiteSpace: 'nowrap', opacity: '0' }, over, 'A new true story every day 🌍');
const follow = followButton(over, { top: 1345, font: FONT });
const question = el({ left: '50%', top: '1480px', transform: 'translateX(-50%)', fontFamily: FONT, fontWeight: '800', fontSize: '46px', color: '#ffffff', whiteSpace: 'nowrap', opacity: '0', textShadow: EDGE }, over, QUESTION.shown);

/* ----------------------------------------------------------- the car's moves --- */

const RO = V(RAMP.x, 0, RAMP.z);
function basis(fwd, up) { const left = new THREE.Vector3().crossVectors(up, fwd).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(left, up, fwd)); }
const UP = V(0, 1, 0), FWD = V(0, 0, 1);

/** Off the end of the ramp's overhang at `t0`: thrusters push it away, it rolls upright, falls and lands (`dur` s). */
function dropFromRamp(t, t0, dur, speed = 4) {
  const end = rampPath(RAMP_END);
  const c0 = RO.clone().add(end.p).addScaledVector(end.up, 0.55);
  const tau = clamp((t - t0) / dur);
  const z = c0.z - speed * (Math.min(t, t0 + dur) - t0) * (1 - 0.3 * tau) - (t > t0 + dur ? speed * 0.49 * (1 - Math.exp(-(t - t0 - dur) / 0.7)) : 0);
  const centre = V(c0.x, lerp(c0.y, 0.55, smooth(tau)), z);
  const a = Math.PI * (1 - smooth(clamp((tau - 0.12) / 0.55)));
  const up = V(-Math.sin(a), Math.cos(a), 0);
  const jets = {};
  if (t >= t0 && tau < 0.14) { jets.left = jets.right = jets.front = 1; }
  else if (tau >= 0.14 && tau < 0.4) jets.left = 1;
  else if (tau >= 0.4 && tau < 0.66) jets.right = 0.8;
  else if (tau >= 0.7 && tau < 1) { jets.left = jets.right = jets.front = 0.75 * (1 - clamp((tau - 0.93) / 0.07)); }
  return { centre, fwd: end.fwd.clone(), up, jets, dist: RAMP_END + (c0.z - z), fans: 1, skirt: 1 - clamp((tau - 0.1) / 0.3) };
}
/** On the ramp at distance u (the running surface under the wheels). */
function onRamp(u) {
  const { p, fwd, up } = rampPath(u);
  return { centre: RO.clone().add(p).addScaledVector(up, 0.55), fwd, up, jets: {}, dist: u, fans: 1, skirt: 1 };
}
const still = (x = 0, z = 0, dist = 0) => ({ centre: V(x, 0.55, z), fwd: FWD.clone(), up: UP.clone(), jets: {}, dist, fans: 0, skirt: 0 });

// The demo run: along the approach, round the loop, slowly along the ceiling, then off.
const demoU = curve([[T.demo, 24], [T.fansOn + 0.6, 60], [T.upsideDown + 0.15, 60 + Math.PI * RAMP.R], [T.fire, RAMP_END]]);
const DEMO_DROP = Math.max(1.5, T.lands + 0.3 - T.fire);
// The jump: 14 m/s along the lane, off at -14, over the line and down at +14 (2 s in the air), rolling once.
const JUMP_V = 14, AIR = 2.0;
function jumpPose(t) {
  const tau = t - T.takeoff;
  let z, y = 0.55, roll = 0;
  const jets = {};
  if (tau < 0) z = -14 + JUMP_V * tau;
  else if (tau < AIR) { z = -14 + JUMP_V * tau; y = 0.55 + 9.8 * tau - 4.9 * tau * tau; roll = TAU * smooth(clamp((tau - 0.35) / 1.2)); }
  else { const d = Math.min(2.5, tau - AIR); z = 14 + JUMP_V * d * (1 - d / 5); }
  if (tau > -0.15 && tau < 0.3) { jets.rear = 1; jets.left = jets.right = 0.9; }
  if (tau > 0.4 && tau < 0.9) jets.left = 0.9;
  if (tau > 0.9 && tau < 1.5) jets.right = 0.9;
  if (tau > 1.65 && tau < AIR) { jets.left = jets.right = jets.front = 0.8; }
  return { centre: V(JUMP_X, y, z), fwd: FWD.clone(), up: V(-Math.sin(roll), Math.cos(roll), 0), jets, dist: z, fans: tau < 0 ? 1 : 0, skirt: 0 };
}
// 0-60: 33 m/s² for 0.81 s (Tesla's time), then on at 60 mph.
function launchPose(t) {
  const tau = t - T.launch, a = 26.82 / 0.81;
  let z = -20;
  if (tau > 0) z += tau < 0.81 ? 0.5 * a * tau * tau : 0.5 * a * 0.81 * 0.81 + 26.82 * (tau - 0.81);
  const p = still(0, z, z);
  if (tau > -0.05 && tau < 1.2) p.jets.rear = 1 - clamp((tau - 0.9) / 0.3);
  return p;
}

/** Where the car is and what it is doing at t: a pure function of t, so the particles can ask about the past. */
function pose(t) {
  const shot = shotAt(t);
  if (shot === 0) return t < T.release ? onRamp(RAMP_END - 2.5 + (2.5 * t) / T.release) : dropFromRamp(t, T.release, T.land - T.release);
  if (shot === 1) { const p = smooth(clamp(prog(t, CUT[1], CUT[1] + 1.6))); return still(0, -9 * (1 - p), -9 * (1 - p)); }
  if (shot === 2) { const s = still(); s.spin = (t - T.grip) * 55; s.smoke = t > T.grip; return s; }
  if (shot >= 3 && shot <= 5) { const s = still(); s.fans = shot >= 4 || t > T.fans ? 1 : 0; s.skirt = shot > 4 || t > T.skirts ? 1 : 0; return s; }
  if (shot === 6) return onRamp(RAMP_END - 3.2);
  if (shot >= 7 && shot <= 9) {
    const s = still();
    if (shot === 8 && t > T.blast) s.jets.rear = 1 - clamp(prog(t, T.balloon + 0.2, T.balloon + 0.6)) * 0.7;
    return s;
  }
  if (shot === 10) {
    if (t < T.fire) { const s = onRamp(demoU(t)); s.skirt = t > T.fansOn ? 1 : 0; return s; }
    return dropFromRamp(t, T.fire, DEMO_DROP);
  }
  if (shot === 11) return jumpPose(t);
  if (shot === 12) return jumpPose(T.takeoff + AIR + 2.6);
  if (shot === 13) return launchPose(t);
  if (shot === 14) {
    if (t < T.flying) { const s = still(); const d = clamp(prog(t, T.catchy + 0.2, T.air + 0.9)); s.jets.rear = d > 0 && d < 1 ? (1 - d) * (0.7 + 0.3 * Math.sin(t * 40)) : 0; return s; }
    return still(0, ROAD_Z - 17);
  }
  if (shot === 15) {
    const s = still();
    const hop = clamp(prog(t, T.jumps - 0.1, T.jumps + 1.0));
    if (hop > 0 && hop < 1) { s.centre.y += Math.sin(hop * Math.PI) * 1.4; const on = hop < 0.35 || hop > 0.75 ? 0.9 : 0; s.jets.left = s.jets.right = s.jets.front = on; }
    return s;
  }
  return still();
}

/* -------------------------------------------------------------- the particles --- */

const WHITE = new THREE.Color('#eef3f6'), DUST = new THREE.Color('#c9b9a0'), SMOKE = new THREE.Color('#d8d8d6'), AIRC = new THREE.Color('#9fe6ff');
const Q = new THREE.Quaternion();
const NOZ = car.nozzles.map((n) => ({ at: n.at.clone(), dir: n.dir.clone(), group: n.group }));
function carMatrix(p) {
  const origin = p.centre.clone().addScaledVector(p.up, -0.55);
  return new THREE.Matrix4().compose(origin, basis(p.fwd, p.up), V(1, 1, 1));
}
const LANDINGS = [];
function mistAt(t) {
  const list = [];
  const shot = shotAt(t);
  const dt = 1 / 50, life = 1.6;
  for (let tb = Math.floor((t - life) / dt) * dt; tb <= t; tb += dt) {
    if (tb < CUT[shot] || shotAt(tb) !== shot) continue;
    const p = pose(tb);
    if (!Object.values(p.jets).some((v) => v > 0.05) && !p.smoke) continue;
    const age = t - tb;
    // Only while it lives: past its life (1 - age/life) goes below nought, and a fractional power of that is not a number.
    if (age < 0 || age >= life) continue;
    const m = carMatrix(p), rot = new THREE.Matrix3().setFromMatrix4(m);
    for (const nz of NOZ) {
      const pw = p.jets[nz.group] ?? 0;
      if (pw < 0.05) continue;
      for (let k = 0; k < 2; k++) {
        const seed = tb * 1000 + nz.at.x * 37 + nz.at.z * 11 + k * 0.5;
        const dir = nz.dir.clone().applyMatrix3(rot).normalize();
        const jitter = V(hash(seed) - 0.5, hash(seed + 1) - 0.5, hash(seed + 2) - 0.5).multiplyScalar(0.6);
        const pos = nz.at.clone().applyMatrix4(m).addScaledVector(dir.add(jitter).normalize(), ((1 - Math.exp(-age * 3)) / 3) * 14 * pw);
        pos.y = Math.max(0.05, pos.y + age * 0.5);
        list.push({ p: pos, size: 0.25 + age * 1.4, alpha: 0.26 * pw * (1 - age / life) ** 1.4, colour: WHITE });
      }
    }
    if (p.smoke) {
      for (const sx of [-0.8, 0.8]) for (let k = 0; k < 5; k++) {
        const seed = tb * 977 + sx * 5 + k;
        const pos = V(sx * 1.3 + (hash(seed) - 0.5) * 0.2, 0.15, -1.75).applyMatrix4(m);
        pos.add(V((hash(seed + 1) - 0.5) * age * 1.6 + sx * age * 0.6, age * 0.9, -age * 1.4 - hash(seed + 2) * age));
        list.push({ p: pos, size: 0.2 + age * 1.0, alpha: 0.14 * (1 - age / life) ** 1.2, colour: SMOKE });
      }
    }
  }
  // Dust where it landed.
  for (const L0 of LANDINGS) {
    const age = t - L0.t;
    if (age < 0 || age > 2.2 || shotAt(L0.t) !== shot) continue;
    for (let k = 0; k < 60; k++) {
      const a = hash(k * 3.1 + L0.t) * TAU, r = (0.8 + hash(k + 9.7) * 1.4) * (1 - Math.exp(-age * 2.5)) * 2.6;
      list.push({ p: V(L0.at.x + Math.cos(a) * r, 0.15 + age * 0.35 * hash(k + 2.2), L0.at.z + Math.sin(a) * r), size: 0.5 + age * 1.2, alpha: 0.3 * (1 - age / 2.2), colour: DUST });
    }
  }
  return list;
}
// The air under the car: in from the floor's edges, into the two fans, back along the ducts and out behind.
function flowAt(t, m, strength, sealed) {
  const list = [];
  if (strength <= 0.01) return list;
  for (let k = 0; k < 220; k++) {
    const side = k % 4, sx = hash(k + 0.3) * 2 - 1;
    if (sealed && hash(k + 7) > 0.3) continue;
    const start = side === 0 ? V(0.86, 0.06, sx * 1.05) : side === 1 ? V(-0.86, 0.06, sx * 1.05) : side === 2 ? V(sx * 0.8, 0.06, 1.1) : V(sx * 0.8, 0.06, -1.1);
    const fan = V(start.x > 0 ? 0.34 : -0.34, 0.12, -0.62);
    const path = [start, fan, V(fan.x, 0.28, -0.62), V(fan.x, 0.3, -2.25), V(fan.x * 1.4, 0.36, -3.6)];
    const ph = (t * (sealed ? 0.6 : 0.4) + hash(k + 1.7)) % 1;
    const seg = Math.min(3, Math.floor(ph * 4)), f = ph * 4 - seg;
    list.push({ p: path[seg].clone().lerp(path[seg + 1], f).applyMatrix4(m), size: 0.05, alpha: 0.9 * strength * Math.min(1, (1 - ph) * 5), colour: AIRC });
  }
  return list;
}

/* -------------------------------------------------------------- the camera --- */

const look = new THREE.Vector3();
function aim([px, py, pz, lx, ly, lz, fov = 34]) {
  camera.position.set(px, py, pz);
  look.set(lx, ly, lz);
  camera.lookAt(look);
  if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
const push = (t, a, b, from, to) => mix(from, to, smooth(clamp(prog(t, a, b))));
const SWOOP = 0.55;
const swoop = (t, at, from, to) => mix(from, to, smooth(clamp(prog(t, at, at + SWOOP))));
/** Round the pad's car: angle (0 = from the front, +90° from its left), distance, height, look height. */
const around = (deg, d, h, ly, fov = 34, cx = 0, cz = 0) => { const a = THREE.MathUtils.degToRad(deg); return [cx + Math.sin(a) * d, h, cz + Math.cos(a) * d, cx, ly, cz, fov]; };
function sunFor(target, spread) {
  light.position.copy(target).addScaledVector(sky.sun.clone().normalize(), 60);
  light.target.position.copy(target);
  const s = clamp(spread, 7, 45);
  Object.assign(light.shadow.camera, { left: -s, right: s, top: s, bottom: -s, far: 140 });
  light.shadow.camera.updateProjectionMatrix();
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (t, kind, gain, more = {}) => sounds.push({ t, kind, gain, ...more });
  // The hook: it lets go with a blast, rolls on side jets, lands.
  say(0.0, 'fan', 0.12, { dur: 0.7 }); say(0.0, 'whoosh', 0.14, { dur: 0.6 }); say(T.release, 'jet', 0.24, { dur: 0.35 });
  say(T.release + 0.3, 'jet', 0.22, { dur: 0.45, pan: -0.3 }); say(T.release + 0.75, 'jet', 0.18, { dur: 0.4, pan: 0.3 });
  say(T.land - 0.5, 'jet', 0.22, { dur: 0.5 }); say(T.land, 'thud', 0.24, { pitch: 0.4 });
  say(CUT[1] + 0.05, 'whine', 0.1, { dur: 1.4, pitch: 0.7 });
  say(T.grip - 0.1, 'whine', 0.12, { dur: 1.2, pitch: 1.4 }); say(T.grip, 'squeal', 0.16, { dur: Math.max(0.8, CUT[3] - T.grip) });
  say(T.trickOne, 'whoosh', 0.1, { dur: 0.5 }); say(T.fans, 'fan', 0.14, { dur: CUT[6] - T.fans });
  say(T.skirts, 'clack', 0.14, { pitch: 0.6 }); say(T.skirts + 0.06, 'clack', 0.1, { pitch: 0.55 });
  say(T.pinned, 'thud', 0.18, { pitch: 0.5 });
  say(T.hold, 'fan', 0.12, { dur: CUT[7] - T.hold });
  say(T.trickTwo + 0.1, 'whoosh', 0.1, { dur: 0.5 }); say(T.litres, 'chime', 0.06, { pitch: 1046.5 });
  say(T.valve + 0.1, 'click', 0.2, { pitch: 0.7 }); say(T.blast, 'jet', 0.3, { dur: T.balloon + 0.4 - T.blast });
  say(E(8) + 0.02, 'deflate', 0.26, { dur: 1.0 });
  say(T.times, 'whoosh', 0.1, { dur: 0.6 });
  // The demo: motor, the loop, the blast off the ceiling, the rolls, the landing.
  say(T.demo, 'whine', 0.12, { dur: T.fansOn + 0.6 - T.demo, pitch: 1.1 }); say(T.fansOn, 'fan', 0.1, { dur: T.fire - T.fansOn });
  say(T.fire, 'jet', 0.32, { dur: 0.35 }); say(T.fire + 0.3, 'jet', 0.2, { dur: 0.5, pan: -0.3 }); say(T.fire + 0.75, 'jet', 0.18, { dur: 0.45, pan: 0.3 });
  say(T.fire + DEMO_DROP - 0.5, 'jet', 0.2, { dur: 0.5 }); say(T.fire + DEMO_DROP, 'thud', 0.3, { pitch: 0.4 });
  say(T.jumped, 'whine', 0.12, { dur: 0.9, pitch: 1.3 }); say(T.takeoff - 0.15, 'jet', 0.34, { dur: 0.45 });
  say(T.takeoff + 0.4, 'jet', 0.16, { dur: 0.5, pan: -0.3 }); say(T.takeoff + 0.9, 'jet', 0.16, { dur: 0.6, pan: 0.3 });
  say(T.takeoff + 1.65, 'jet', 0.2, { dur: 0.35 }); say(T.takeoff + AIR, 'thud', 0.3, { pitch: 0.42 });
  say(E(12) + 0.04, 'boing', 0.12, { pitch: 1.1 });
  say(T.launch - 0.05, 'jet', 0.36, { dur: 1.1 }); say(T.launch, 'whine', 0.14, { dur: 1.2, pitch: 1.6 }); say(T.launch + 0.81, 'tick', 0.3);
  say(T.secs, 'chime', 0.08, { pitch: 1318.5 });
  say(T.catchy + 0.2, 'jet', 0.24, { dur: T.air + 0.7 - T.catchy - 0.2 }); say(T.air + 0.85, 'pop', 0.14, { pitch: 1.5 });
  say(T.flying - 0.05, 'whoosh', 0.1, { dur: 0.5 });
  say(T.jumps - 0.1, 'jet', 0.26, { dur: 0.4 }); say(T.jumps + 0.6, 'jet', 0.18, { dur: 0.35 }); say(T.jumps + 0.95, 'thud', 0.22, { pitch: 0.45 });
  say(E(15) + 0.05, 'kaching', 0.16);
  for (const s of follow.sounds(FOLLOW_AT)) sounds.push(s);
}
LANDINGS.push({ t: T.land, at: dropFromRamp(T.land, T.release, T.land - T.release).centre });
LANDINGS.push({ t: T.fire + DEMO_DROP, at: dropFromRamp(T.fire + DEMO_DROP, T.fire, DEMO_DROP).centre });
LANDINGS.push({ t: T.takeoff + AIR, at: V(JUMP_X, 0, 14) });

/* -------------------------------------------------------------- the render --- */

function render(t) {
  // A still asked for past the end is the cover: the hook's moment, under the headline.
  const coverStill = t >= DURATION + 1;
  if (coverStill && t < DURATION + 10) COVER_T = t - DURATION - 1;
  if (coverStill) t = COVER_T;
  t = clamp(t, 0, DURATION - 1e-4);
  const shot = shotAt(t);
  labels.forEach((d) => { d.style.opacity = '0'; });

  // The car.
  const p = pose(t);
  car.quaternion.copy(basis(p.fwd, p.up));
  car.position.copy(p.centre).addScaledVector(p.up, -0.55);
  car.roll(p.dist);
  if (p.spin) car.wheels.slice(2).forEach((w) => { w.spin.rotation.x = p.spin; });
  car.jets(p.jets, t);
  car.spinFans(p.fans ? t * 40 : 0);
  car.body.position.y = 0;
  car.head.rotation.x = 0;
  let xray = 0, skirtGlow = 0, glass = 0, air = 0, tank = 0, flowStrength = 0, sealed = false;
  press.visible = false; cushion.material.opacity = 0; forceGreen.visible = forceOrange.visible = false;
  balloon.visible = false;
  let view;

  if (shot === 0) {
    // Upside down on the ramp's ceiling; it lets go, rolls, lands. The camera tilts down after it.
    const c = p.centre, follow = smooth(clamp(prog(t, 0.5, 2.3)));
    const base = push(t, 0, CUT[1], [RAMP.x + 8, 3.6, -25, RAMP.x, 11.2, -5.5, 40], [RAMP.x + 6.5, 2.0, -22.5, RAMP.x, 1.4, -11, 40]);
    view = [base[0], base[1], base[2], base[3], lerp(base[4], c.y + 0.2, follow * 0.7), lerp(base[5], c.z, follow * 0.7), base[6]];
  } else if (shot === 1) {
    // It rolls in and stops in front of us: the name.
    view = push(t, CUT[1], CUT[2], around(34, 16, 1.2, 1.9, 34, 0, p.centre.z * 0.8), around(26, 14.5, 1.1, 1.9, 34, 0, p.centre.z * 0.8));
    place(L.roadster, V(0, 1.8, 0), C(1, 0) + 0.15, t, 0, -40);
  } else if (shot === 2) {
    // The rear wheel spinning, smoke off it, the car going nowhere.
    view = push(t, CUT[2], CUT[3], around(62, 15.5, 1.3, 1.7), around(70, 14.5, 1.2, 1.7));
    place(L.grip, V(0.8, 0.0, -1.42), T.grip, t, 0, 110);
  } else if (shot === 3) {
    // Round to its side as it turns see-through: the fans glow in the floor.
    xray = smooth(clamp(prog(t, T.trickOne - 0.2, T.fans + 0.2)));
    view = swoop(t, T.tricks + 0.1, around(70, 14.5, 1.2, 1.7), push(t, T.tricks + 0.1 + SWOOP, CUT[4], around(80, 15.5, 3.2, 1.4), around(86, 15, 3.4, 1.4)));
    place(L.fans, V(0, 0.24, -0.62), T.fans, t, 0, 90);
  } else if (shot === 4) {
    // Down at floor level: the air drawn in under it, through the fans and out the back; the skirts drop.
    xray = 1;
    flowStrength = 1; sealed = t > T.seal;
    skirtGlow = t > T.skirts ? 1.2 : 0;
    view = swoop(t, T.floor, around(86, 15, 3.4, 1.4), push(t, T.floor + SWOOP, CUT[5], [12.6, 0.5, 9.4, 0, 1.0, -0.3, 34], [12.0, 0.48, 8.9, 0, 1.0, -0.3, 34]));
    place(L.fans, V(0.34, 0.24, -0.62), T.suck, t, 0, -120);
    place(L.skirts, V(0.84, 0.0, 0.6), T.skirts, t, 0, 90);
  } else if (shot === 5) {
    // From above: the air pressing on it. Then down low: less under it; it squats.
    xray = 0.55;
    press.visible = true;
    const low = t > T.away;
    view = low
      ? swoop(t, T.away, around(54, 14.5, 8.7, 0.6), push(t, T.away + SWOOP, CUT[6], [12.6, 0.55, 9.4, 0, 1.05, -0.3, 34], [12.0, 0.52, 8.9, 0, 1.05, -0.3, 34]))
      : swoop(t, T.above, [12.0, 0.48, 8.9, 0, 1.0, -0.3, 34], push(t, T.above + SWOOP, T.away, around(58, 15, 8.4, 0.6), around(54, 14.5, 8.7, 0.6)));
    cushion.material.opacity = low ? 0.4 * (1 - clamp(prog(t, T.away + 0.3, T.pinned))) : 0.4;
    flowStrength = low ? 1 : 0; sealed = true;
    car.body.position.y = -0.04 * clamp(prog(t, T.pinned, T.pinned + 0.25));
    place(L.tonnes, V(0, 2.3, 0), T.tonnes, t, 0, -60, T.away);
    place(L.less, V(0.9, 0.05, 0.5), T.away + 0.25, t, 0, 120);
  } else if (shot === 6) {
    // On the ramp's ceiling, not moving, see-through: the air pushes it up against the deck.
    xray = 0.7;
    press.visible = true;
    flowStrength = 1; sealed = true;
    const c = p.centre;
    view = push(t, CUT[6], CUT[7], [c.x + 13, c.y - 7.5, c.z + 8, c.x, c.y - 0.6, c.z, 34], [c.x + 12, c.y - 7.2, c.z + 7, c.x, c.y - 0.6, c.z, 34]);
    place(L.fansOn, c.clone(), T.upside, t, 0, 130);
  } else if (shot <= 8) {
    // The tanks; then the valve opens and the air goes, out of the back.
    xray = 1;
    tank = 1;
    if (shot === 7) {
      view = push(t, CUT[7], CUT[8], around(-148, 11.5, 5.2, 0.9), around(-142, 10.5, 5.0, 0.9));
      place(L.tanks, V(-0.2, 1.0, -0.6), T.tanks, t, 0, -150);
    } else {
      air = clamp(prog(t, T.valve + 0.1, T.blast));
      view = swoop(t, T.valve, around(-142, 10.5, 5.0, 0.9), push(t, T.valve + SWOOP, CUT[9], [13.6, 3.2, -10.6, 0, 1.0, -0.2, 34], [12.9, 3.1, -10.1, 0, 1.0, -0.2, 34]));
      place(L.valve, V(0, 0.3, -1.5), T.valve + 0.15, t, 0, -130, T.blast + 0.6);
      // The balloon: let go beside the car, it zips about and flies off.
      const k = t - (T.balloon - 0.1);
      if (k > 0 && k < 2.2) {
        balloon.visible = true;
        balloon.position.set(2.4 + Math.sin(k * 7) * 0.8 * k, 1.5 + k * 1.5 + Math.sin(k * 11) * 0.3, -4.2 + Math.cos(k * 5) * 0.9 * k + k * 0.4);
        balloon.rotation.set(Math.sin(k * 13) * 1.2, k * 9, Math.cos(k * 9) * 1.3);
        balloon.scale.setScalar(1.6 * (1 - 0.55 * clamp(k / 2)));
      }
    }
  } else if (shot === 9) {
    // From the side, painted again: the tyres' push, then the thrusters' four or five times bigger.
    const g = smooth(clamp(prog(t, T.says + 0.2, T.says + 0.6))), o = smooth(clamp(prog(t, T.times, T.times + 0.7)));
    forceGreen.visible = true; forceGreen.scale.set(1, 1, 0.9 * g + 0.001); forceGreen.position.set(1.3, 0.4, -1.9 + 0.9 * g);
    forceOrange.visible = o > 0; forceOrange.scale.set(1, 1, 4.0 * o + 0.001); forceOrange.position.set(0, 1.75, -2.0 + 4.0 * o);
    view = push(t, CUT[9], CUT[10], around(90, 17.5, 2.6, 3.2), around(86, 17, 2.5, 3.2));
    place(L.tyreX, V(1.3, 0.4, -1.45), T.says + 0.3, t, 0, 100);
    place(L.thrustX, V(0, 1.75, 0.0), T.times + 0.2, t, 0, -90);
  } else if (shot === 10) {
    // The demo: the camera at the ramp's side, turning to follow it up, over, off and down.
    const c = p.centre;
    // Out to its right, keeping pace with it: along the approach, up and over the loop, off the ceiling, down.
    // Following it along the approach; side-on to the whole loop while it goes round and along the ceiling (the
    // loop's own kerbs would hide it from close by); following again as it drops and lands.
    const chase = [c.x + 16, Math.max(1.6, c.y * 0.5 + 2.0), c.z + 4, c.x, c.y + 0.4, c.z, 38];
    const sz = lerp(-0.7, c.z, 0.35), side = [RAMP.x + 44, 6.5, sz, RAMP.x, 7.4, sz, 46];
    view = mix(chase, side, smooth(clamp(prog(t, T.fansOn + 0.1, T.fansOn + 0.7))) * (1 - smooth(clamp(prog(t, T.fire + 0.15, T.fire + 0.75)))));
    skirtGlow = t > T.fansOn && t < T.fire ? 0.8 : 0;
    place(L.fansOn, c.clone(), T.fansOn, t, 0, 120, T.upsideDown + 0.6);
    place(L.fire, c.clone(), T.fire + 0.05, t, 0, -140, T.lands);
  } else if (shot === 11) {
    // Behind it as it goes, then holding while it flies over the line and lands beyond.
    const c = p.centre;
    const chase = [c.x + 2.6, 2.3, c.z - 10.5, c.x - 0.4, 1.7, c.z + 8, 40];
    const hold = [JUMP_X + 17, 3.2, 6, c.x, c.y * 0.8 + 0.6, c.z, 40];
    view = mix(chase, hold, smooth(clamp(prog(t, T.takeoff - 0.5, T.takeoff + 0.2))));
  } else if (shot === 12) {
    // Through the glass: the dummy at the wheel, giving a little nod as the car settles.
    glass = 1;
    const c = p.centre;
    car.head.rotation.x = Math.sin((t - T.driver) * 9) * Math.exp(-(t - T.driver) * 1.6) * 0.25;
    view = push(t, CUT[12], CUT[13], [c.x + 2.0, 2.15, c.z + 2.5, c.x + 0.3, 1.25, c.z - 0.6, 34], [c.x + 1.8, 2.05, c.z + 2.25, c.x + 0.3, 1.25, c.z - 0.6, 34]);
  } else if (shot === 13) {
    // Off the line, jets towards us; then to the board as the time stops.
    board.show('0–60 MPH', `${clamp(t - T.launch, 0, 0.81).toFixed(2)} s`);
    view = swoop(t, T.secs - 0.2, push(t, CUT[13], T.secs - 0.2, [-3.4, 1.4, -28.5, 0.4, 1.6, -12, 40], [-3.1, 1.45, -28, 0.9, 2.0, -6, 40]), push(t, T.secs + 0.35, CUT[14], [-2.5, 3.6, BOARD.z - 15.5, BOARD.x, 6.6, BOARD.z, 34], [-1.8, 3.7, BOARD.z - 14.5, BOARD.x, 6.6, BOARD.z, 34]));
    place(L.board, V(BOARD.x, 6.0, BOARD.z), T.secs + 0.2, t, 0, -40);
  } else if (shot === 14) {
    if (t < T.flying) {
      // The air running out: the tanks drain, the jet dies.
      xray = 1;
      const d = clamp(prog(t, T.catchy + 0.2, T.air + 0.9));
      tank = 1 - d;
      air = 1 - d;
      L.gauge.textContent = `air ${Math.round((1 - d) * 100)}%`;
      L.gauge.style.color = d > 0.8 ? RED : CYAN;
      view = push(t, CUT[14], T.flying, [13.6, 3.2, -10.6, 0, 1.0, -0.2, 34], [12.9, 3.1, -10.1, 0, 1.0, -0.2, 34]);
      place(L.gauge, V(-0.2, 1.4, -0.6), T.catchy + 0.15, t, 0, -170);
    } else {
      // At the gate, the public road beyond it.
      const c = p.centre;
      view = push(t, T.flying - 0.05, CUT[15], [1.8, 2.4, c.z - 12, -0.6, 1.3, ROAD_Z - 2, 40], [1.6, 2.3, c.z - 11, -0.6, 1.3, ROAD_Z - 2, 40]);
      place(L.road, V(0, 2.6, ROAD_Z - 12), T.roads, t, 0, -160);
    }
  } else if (shot === 15) {
    // A hop on its jets.
    view = push(t, CUT[15], CUT[16], around(28, 15.5, 1.3, 2.1), around(22, 14.5, 1.2, 2.1));
  } else {
    // The end: the car on the pad, the ramp behind; the follow button below.
    view = push(t, END, DURATION, around(-24, 17, 3.2, -0.6), around(-18, 16, 3.0, -0.6));
  }

  aim(view);
  camera.updateMatrixWorld();
  queued.forEach((args) => placeNow(...args));
  queued = [];
  sunFor(look, camera.position.distanceTo(look) * 0.9 + 6);
  car.xray(xray);
  car.skirt(p.skirt ?? 0, skirtGlow);
  car.air(air, tank);
  car.clearGlass(glass);

  // Arrows of air pressing on the body, sliding in as if pushing.
  if (press.visible) {
    const m = new THREE.Matrix4(), from = shot === 5 ? T.above + 0.2 : CUT[6];
    pressMat.opacity = 0.9 * smooth(clamp(prog(t, from, from + 0.5)));
    const strong = shot === 5 ? 1 + 0.25 * clamp(prog(t, T.pinned, T.pinned + 0.2)) : 1;
    ARROWS.forEach((a, i) => {
      const cyc = (t * 1.3 + hash(i)) % 1;
      m.compose(V(a.x, a.top + 0.04 + (1 - cyc) * 0.25 * strong, a.z), Q.identity(), V(1, strong, 1));
      press.setMatrixAt(i, m);
    });
    press.instanceMatrix.needsUpdate = true;
  }

  mist.set(mistAt(t), camera.fov);
  flow.set(flowAt(t, carMatrix(p), flowStrength, sealed), camera.fov);

  /* The words. */
  hook.update(coverStill ? 0.6 : t);
  showWord(coverStill ? -1 : t);
  tagline.style.opacity = String(shot >= 16 ? clamp(prog(t, END + 0.2, END + 0.4)) : 0);
  follow.update(t, shot >= 16 ? FOLLOW_AT : Infinity);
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
  // A pulsing synth with a four-to-the-floor: a launch-day mood (last used two videos ago, on Boaty).
  music: { mood: 'pulse', seed: 2028, level: 1.3, scenes: [{ start: 0, end: 0.3, kind: 'hero' }, { start: 0.3, end: CUT[3], kind: 'statement' }, { start: CUT[3], end: CUT[10], kind: 'device' }, { start: CUT[10], end: CUT[14], kind: 'statement' }, { start: CUT[14], end: DURATION, kind: 'end' }], drops: [T.release, T.fire, T.takeoff] },
  info: { cover: 1.15, duration: DURATION, cuts: CUT.map((c) => +c.toFixed(2)), moments: Object.fromEntries(Object.entries(T).map(([k, v]) => [k, +v.toFixed(2)])), font: document.fonts.check('800 70px "Futura"') },
});

