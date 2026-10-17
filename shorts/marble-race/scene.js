/*
 * The marble race. Six glass marbles stand on a trapdoor at the top of a
 * wooden run fixed to a wall. The trapdoor drops, and they fall through a
 * field of brass pegs, down three ramps, through a revolving door, and over
 * two last ramps to the line. The camera follows the front of the race down
 * the wall; a strip at the top shows who is leading, and the winner is named.
 *
 * The race is real: course.js solves it, and tune.mjs chose this one from
 * hundreds for its lead changes and its close finish. Nothing is steered.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TAU, createStage, finish, words } from './stage.js';
import { V, canvasTexture, clamp, col, eBack, prog, rng, smooth } from './common3d.js';
import { FINISH_Y, GATE, GATE_OPENS, HZ, MARBLES, RADIUS, SPINNER, pieces, race } from './course.js';

/** The race tune.mjs chose: purple by a fifth of a second, after eleven changes of lead. */
const SEED = 60;
const R = race(SEED);
const N = MARBLES.length;
const WON = R.finish[R.placed[0]];
const DURATION = Math.ceil((WON + 3.4) * 2) / 2;
const at = (f, i) => (f * N + i) * 3;

/* ------------------------------------------------------------- the stage --- */

const { scene, camera, composer, light } = createStage({
  fov: 30,
  tint: '#fff0dc',
  envIntensity: 0.55,
  hemi: ['#ffffff', '#c9a37a', 0.6],
  key: { color: '#fff3e0', intensity: 2.2, position: [-3, 7, 18] },
  shadow: 12,
  bloom: [0.14, 0.5, 1.15],
});
scene.add(light.target);
const LIGHT_AT = light.position.clone();

/* The wall: warm paint with a little tooth, and behind the run a board of dark walnut, so pale ramps, brass and glass stand out on it. */
{
  const rand = rng(5);
  const paint = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#a8927a';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '150,110,70'},${rand() * 0.05})`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2);
    }
  });
  paint.wrapS = paint.wrapT = THREE.RepeatWrapping;
  paint.repeat.set(5, 14);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 90), new THREE.MeshStandardMaterial({ map: paint, roughness: 0.95 }));
  wall.position.set(0, -13, -0.95);
  wall.receiveShadow = true;
  scene.add(wall);
  const walnut = canvasTexture(256, 1024, (g, w, h) => {
    g.fillStyle = '#4b2f22';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      g.strokeStyle = `rgba(${rand() < 0.65 ? '20,8,4' : '170,110,70'},${0.06 + rand() * 0.16})`;
      g.lineWidth = 0.6 + rand() * 2.4;
      const x = rand() * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (rand() - 0.5) * 16, h * 0.3, x + (rand() - 0.5) * 16, h * 0.7, x + (rand() - 0.5) * 10, h);
      g.stroke();
    }
  });
  walnut.wrapS = walnut.wrapT = THREE.RepeatWrapping;
  walnut.repeat.set(1, 3);
  const board = new THREE.Mesh(new RoundedBoxGeometry(7.5, 33.4, 0.16, 3, 0.07), new THREE.MeshPhysicalMaterial({ map: walnut, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.4 }));
  board.position.set(0, -13.3, -0.8);
  board.receiveShadow = true;
  board.castShadow = true;
  scene.add(board);
}

/** Wood with a grain along its length: `tone` is its colour. */
function wood(tone, seed) {
  const rand = rng(seed);
  const grain = canvasTexture(512, 64, (g, w, h) => {
    g.fillStyle = tone;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) {
      g.strokeStyle = `rgba(${rand() < 0.6 ? '90,50,20' : '255,225,180'},${0.05 + rand() * 0.12})`;
      g.lineWidth = 0.6 + rand() * 1.6;
      const y = rand() * h;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + (rand() - 0.5) * 9, w * 0.7, y + (rand() - 0.5) * 9, w, y + (rand() - 0.5) * 5);
      g.stroke();
    }
  });
  return new THREE.MeshPhysicalMaterial({ map: grain, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.25 });
}
const WOODS = [wood('#f0c48a', 1), wood('#e6b574', 2), wood('#f5d09c', 3)];
const brass = new THREE.MeshPhysicalMaterial({ color: '#e8ae3c', metalness: 0.55, roughness: 0.28, clearcoat: 0.6 });
const DEPTH = 1.3;

/* Everything on the course, from the same list the race was solved with. */
{
  // Pegs stand out from the board less far than the ramps, so their shadows stay short.
  const PEG = 0.85;
  const pegGeo = new THREE.CylinderGeometry(0.16, 0.16, PEG, 28).rotateX(Math.PI / 2);
  const capGeo = new THREE.SphereGeometry(0.16, 24, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  let k = 0;
  for (const p of pieces) {
    if (p.kind === 'chamber') continue;
    if (p.kind === 'peg') {
      const peg = new THREE.Mesh(pegGeo, brass);
      peg.position.set(p.ax, p.ay, -0.72 + PEG / 2);
      peg.castShadow = true;
      const cap = new THREE.Mesh(capGeo, brass);
      cap.position.z = PEG / 2;
      peg.add(cap);
      scene.add(peg);
      continue;
    }
    const len = Math.hypot(p.bx - p.ax, p.by - p.ay);
    const bar = new THREE.Mesh(new RoundedBoxGeometry(len + p.rad * 2, p.rad * 2, DEPTH + (p.kind === 'rail' ? 0.2 : 0), 4, p.rad * 0.8), WOODS[k++ % WOODS.length]);
    bar.position.set((p.ax + p.bx) / 2, (p.ay + p.by) / 2, -0.1);
    bar.rotation.z = Math.atan2(p.by - p.ay, p.bx - p.ax);
    bar.castShadow = true;
    bar.receiveShadow = true;
    scene.add(bar);
  }
  // The chamber of the revolving door: two bands of wood bent round it.
  for (const [from, to] of [[125, 245], [295, 415]]) {
    const band = new THREE.Mesh(new THREE.TorusGeometry(SPINNER.chamber, 0.1, 14, 64, ((to - from) * Math.PI) / 180), WOODS[1]);
    band.rotation.z = (from * Math.PI) / 180;
    band.scale.z = DEPTH / 0.2;
    band.position.set(SPINNER.x, SPINNER.y, -0.1);
    band.castShadow = true;
    band.receiveShadow = true;
    scene.add(band);
  }
}

/* The revolving door: two crossed arms striped like candy, on a brass hub. */
const door = new THREE.Group();
{
  const stripes = canvasTexture(256, 32, (g, w, h) => {
    g.fillStyle = '#fff6f0';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff4d6a';
    for (let x = -h; x < w; x += 40) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h, 0); g.lineTo(x + h + 20, 0); g.lineTo(x + 20, h); g.fill(); }
  });
  const candy = new THREE.MeshPhysicalMaterial({ map: stripes, roughness: 0.3, clearcoat: 0.8 });
  for (const turn of [0, Math.PI / 2]) {
    const arm = new THREE.Mesh(new RoundedBoxGeometry(SPINNER.arm * 2 + 0.22, 0.22, DEPTH - 0.2, 4, 0.1), candy);
    arm.rotation.z = turn;
    arm.castShadow = true;
    door.add(arm);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, DEPTH, 32).rotateX(Math.PI / 2), brass);
  hub.castShadow = true;
  door.add(hub);
  door.position.set(SPINNER.x, SPINNER.y, -0.1);
  scene.add(door);
}

/* The trapdoor: a brass bar that swings down from its left end and is gone. */
const gate = new THREE.Group();
{
  const bar = new THREE.Mesh(new RoundedBoxGeometry(GATE.bx - GATE.ax, GATE.rad * 2, DEPTH, 4, 0.07), brass);
  bar.position.x = (GATE.bx - GATE.ax) / 2;
  bar.castShadow = true;
  gate.add(bar);
  gate.position.set(GATE.ax, GATE.ay, -0.1);
  scene.add(gate);
}

/* The line: chequers across the board. */
{
  const flag = canvasTexture(512, 32, (g, w, h) => {
    for (let x = 0; x < w / 16; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#1c1c22' : '#ffffff'; g.fillRect(x * 16, y * 16, 16, 16); }
  });
  flag.magFilter = THREE.NearestFilter;
  flag.anisotropy = 8;
  const line = new THREE.Mesh(new THREE.PlaneGeometry(6.62, 0.42), new THREE.MeshStandardMaterial({ map: flag, color: '#c9c4bc', roughness: 0.7 }));
  line.position.set(0, FINISH_Y, -0.7);
  line.receiveShadow = true;
  scene.add(line);
  const name = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.5), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, map: canvasTexture(480, 100, (g, w, h) => {
    g.fillStyle = '#f5e2c4';
    g.font = '700 74px "Arial Rounded MT Bold", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('FINISH', w / 2, h / 2 + 4);
  }) }));
  name.position.set(1.9, FINISH_Y + 0.62, -0.7);
  scene.add(name);
}

/* The marbles: glass, each with a twist of white and a darker band inside, so you can see them roll. */
const marbles = MARBLES.map((m, i) => {
  const rand = rng(31 * (i + 2));
  const twist = canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = m.colour;
    g.fillRect(0, 0, w, h);
    const deep = col(m.colour).multiplyScalar(0.55).getStyle();
    for (const [tone, width, alpha] of [[deep, 46, 0.75], ['#ffffff', 26, 0.85], ['#ffffff', 9, 0.6]]) {
      g.strokeStyle = tone;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      const y0 = h * (0.25 + rand() * 0.5), sway = 50 + rand() * 50;
      g.beginPath();
      for (let x = -20; x <= w + 20; x += 8) g.lineTo(x, y0 + Math.sin((x / w) * TAU * 2 + i) * sway * 0.5);
      g.stroke();
    }
  });
  twist.anisotropy = 8;
  const mat = new THREE.MeshPhysicalMaterial({ map: twist, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, emissive: m.colour, emissiveIntensity: 0.22 });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(RADIUS, 40, 28), mat);
  ball.castShadow = true;
  ball.receiveShadow = true;
  // Tipped, so the twist is not seen end on.
  const tip = new THREE.Group();
  tip.add(ball);
  ball.rotation.set(0.9 + rand(), rand() * TAU, 0);
  scene.add(tip);
  return { ...m, tip, mat };
});

/* Confetti for the winner: paper thrown up from both sides of the line. */
const CONFETTI = 120;
const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.2, 0.12), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.6 }), CONFETTI);
paper.frustumCulled = false;
const bits = [];
{
  const rand = rng(8080);
  for (let k = 0; k < CONFETTI; k++) {
    const side = k % 2 ? 1 : -1;
    bits.push({ x: side * 3.3, y: FINISH_Y + 1 + rand() * 2, vx: -side * (1.5 + rand() * 4.5), vy: 5 + rand() * 6.5, late: rand() * 0.35, spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(), rate: 5 + rand() * 10, z: 0.5 + rand() * 0.8 });
    paper.setColorAt(k, col(MARBLES[Math.floor(rand() * N)].colour));
  }
  scene.add(paper);
}

/* --------------------------------------------------------------- the camera --- */

// It follows the front of the race, a little ahead of it, and comes to rest on the line.
// At the start the marbles stand a third of the way down the frame, clear of the title above them.
const TOP_VIEW = -2.5, END_VIEW = -22.3;
const view = new Float32Array(R.frames);
{
  for (let f = 0; f < R.frames; f++) {
    const ys = MARBLES.map((_, i) => R.track[at(f, i) + 1]).sort((a, b) => a - b);
    const front = ys[0] * 0.55 + ((ys[0] + ys[1] + ys[2]) / 3) * 0.45;
    view[f] = f / HZ < GATE_OPENS ? TOP_VIEW : clamp(front - 1.6, END_VIEW, TOP_VIEW);
  }
  for (let pass = 0; pass < 3; pass++) {
    const src = view.slice(), span = 26;
    for (let f = 0; f < R.frames; f++) {
      let sum = 0;
      for (let k = -span; k <= span; k++) sum += src[clamp(f + k, 0, R.frames - 1)];
      view[f] = sum / (span * 2 + 1);
    }
  }
}

/* --------------------------------------------------------------- the words --- */

const title = words('WHICH MARBLE WINS?', 228, 64, { letterSpacing: '.02em' });
const hint = words('pick one before they drop', 312, 34, { opacity: 0.9, fontWeight: 400 });
const strip = document.createElement('div');
Object.assign(strip.style, { position: 'absolute', left: '0', right: '0', top: '226px', height: '90px' });
document.getElementById('over').appendChild(strip);
const chips = MARBLES.map((m) => {
  const el = document.createElement('div');
  Object.assign(el.style, { position: 'absolute', top: '0', width: '62px', height: '62px', borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, #fff 0%, ${m.colour} 38%, ${m.colour} 100%)`, boxShadow: '0 4px 14px rgba(60,30,0,.35), inset 0 -6px 10px rgba(0,0,0,.18)', border: '4px solid #fff' });
  strip.appendChild(el);
  return el;
});
const lead = words('1ST', 300, 26, { letterSpacing: '.18em', textAlign: 'left', left: '0', right: 'auto', width: '120px' });
strip.appendChild(lead);
const winner = MARBLES[R.placed[0]];
const banner = words(`${winner.name} WINS!`, 330, 104, { color: winner.colour, webkitTextStroke: '5px #fff', paintOrder: 'stroke fill', textShadow: '0 8px 26px rgba(60,30,0,.4)' });
const asked = words('Did you call it?', 462, 40);

/* ---------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const last = {};
  // Louder for a harder blow; and none within a few hundredths of the last of its kind, or a pile of marbles is a buzz.
  const VOICE = {
    peg: (h) => ({ kind: 'glass', pitch: 1.25, gain: clamp(h.v / 22, 0.06, 0.32) }),
    marble: (h) => ({ kind: 'glass', pitch: 0.85, gain: clamp(h.v / 26, 0.05, 0.26) }),
    ramp: (h) => ({ kind: 'clack', pitch: 0.5, gain: clamp(h.v / 22, 0.06, 0.34) }),
    tray: (h) => ({ kind: 'clack', pitch: 0.45, gain: clamp(h.v / 22, 0.06, 0.34) }),
    rail: (h) => ({ kind: 'clack', pitch: 0.62, gain: clamp(h.v / 28, 0.05, 0.24) }),
    chamber: (h) => ({ kind: 'clack', pitch: 0.58, gain: clamp(h.v / 28, 0.05, 0.24) }),
    spinner: (h) => ({ kind: 'thud', pitch: 2.4, gain: clamp(h.v / 24, 0.06, 0.3) }),
  };
  for (const h of R.hits) {
    if (h.t > DURATION || !VOICE[h.kind] || h.t - (last[h.kind] ?? -1) < 0.028) continue;
    last[h.kind] = h.t;
    sounds.push({ t: h.t, pan: h.x / 3.4, ...VOICE[h.kind](h) });
  }
  // Rolling, in half-second stretches, as loud as the share of them that are on a ramp.
  for (let f = 0; f + 30 < R.frames && f / HZ < DURATION - 0.6; f += 27) {
    let share = 0;
    for (let k = 0; k < 30; k++) share += R.rolling[f + k] / 30;
    if (share > 0.04) sounds.push({ t: f / HZ, kind: 'roll', dur: 0.56, gain: 0.1 + share * 0.3 });
  }
  sounds.push({ t: GATE_OPENS, kind: 'clack', pitch: 0.4, gain: 0.4 }, { t: GATE_OPENS, kind: 'whoosh', dur: 0.4, gain: 0.16 });
  [1046.5, 1318.5, 1568, 2093].forEach((pitch, k) => sounds.push({ t: WON + k * 0.085, kind: 'chime', pitch, gain: 0.4 - k * 0.04 }));
  sounds.push({ t: WON + 0.05, kind: 'whoosh', dur: 0.9, gain: 0.22 });
}

/* ---------------------------------------------------------------- render --- */

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(0, 0, 0), S = V(1, 1, 1);

function render(t) {
  t = clamp(t, 0, DURATION);
  const f = Math.min(R.frames - 1, Math.round(t * HZ));
  const y = view[f];
  camera.position.set(3.6, y + 1.4, 27.4);
  camera.lookAt(0, y, 0);
  light.position.copy(LIGHT_AT).setY(LIGHT_AT.y + y);
  light.target.position.set(0, y, 0);

  marbles.forEach((m, i) => {
    m.tip.position.set(R.track[at(f, i)], R.track[at(f, i) + 1], 0);
    m.tip.rotation.z = R.track[at(f, i) + 2];
    // The winner glows once it is home.
    m.mat.emissiveIntensity = i === R.placed[0] && t > WON ? 0.4 + 0.3 * Math.sin((t - WON) * 9) ** 2 : 0.22;
  });
  door.rotation.z = SPINNER.speed * t;
  const drop = smooth(prog(t, GATE_OPENS, GATE_OPENS + 0.22));
  gate.rotation.z = -drop * 1.45;
  gate.visible = t < GATE_OPENS + 0.9;
  gate.scale.x = 1 - smooth(prog(t, GATE_OPENS + 0.35, GATE_OPENS + 0.9));

  // Who is where: those home by their time, the rest by how far down they are.
  const rank = MARBLES.map((_, i) => i).sort((a, b) => {
    const fa = R.finish[a] !== null && R.finish[a] <= t, fb = R.finish[b] !== null && R.finish[b] <= t;
    if (fa || fb) return fa && fb ? R.finish[a] - R.finish[b] : fa ? -1 : 1;
    return R.track[at(f, a) + 1] - R.track[at(f, b) + 1];
  });
  const racing = smooth(prog(t, 2.5, 3.0)) * (1 - smooth(prog(t, WON + 0.1, WON + 0.5)));
  title.style.opacity = hint.style.opacity = String(1 - smooth(prog(t, 2.1, 2.6)));
  strip.style.opacity = String(racing);
  rank.forEach((i, place) => {
    chips[i].style.left = `${540 - 3 * 84 + place * 84 + (place ? 22 : 0)}px`;
    chips[i].style.transform = `scale(${place === 0 ? 1.22 : 0.92})`;
  });
  lead.style.left = `${540 - 3 * 84 - 14}px`;
  lead.style.top = '78px';

  const home = t - WON;
  banner.style.opacity = asked.style.opacity = String(clamp(home / 0.12));
  banner.style.transform = `scale(${home > 0 ? 0.6 + 0.4 * eBack(clamp(home / 0.45)) : 0.6})`;
  asked.style.opacity = String(smooth(prog(home, 0.7, 1.1)));

  bits.forEach((b, k) => {
    const tau = home - b.late;
    if (tau < 0 || tau > 3.2) return paper.setMatrixAt(k, M.makeScale(0, 0, 0));
    // Thrown, then slowed by the air and left to flutter down.
    const drag = (1 - Math.exp(-tau * 1.6)) / 1.6;
    P.set(b.x + b.vx * drag + Math.sin(tau * 5 + k) * 0.18, b.y + b.vy * drag - 2.6 * tau * tau * 0.5 - tau * 0.6, b.z);
    paper.setMatrixAt(k, M.compose(P, Q.setFromAxisAngle(b.spin, tau * b.rate + k), S.setScalar(1 - smooth(prog(tau, 2.6, 3.2)))));
  });
  paper.instanceMatrix.needsUpdate = true;

  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  info: { seed: SEED, winner: winner.name, won: WON, duration: DURATION, order: R.placed.map((i) => `${MARBLES[i].name} ${R.finish[i].toFixed(2)}`), leadChanges: R.leadChanges, hits: R.hits.length, homeByEnd: R.finish.filter((v) => v !== null && v < DURATION).length },
});
