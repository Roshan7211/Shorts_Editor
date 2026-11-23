/*
 * The one place in "The microwave was invented because a chocolate bar melted": a counter against a wall, built round
 * the origin in metres (counter top at y 0.92, its front edge at z 0, the wall at z -0.66). It is dressed two ways at
 * the same spot, and the scene swaps between them:
 *
 *   kitchen   today: white tiles, mint cupboards, a window, the microwave in the middle (x 0)
 *   lab       just after the war: green paint, gauges, a steel bench, the radar set with its horn
 *
 * Also here: the microwave itself (door, mesh window, keypad, turntable, its cutaway insides), the chocolate bar, the
 * first Radarange, popcorn, the egg in a kettle, water molecules, the waves.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, clamp, prog, rng, smooth } from './common3d.js';

const TAU = Math.PI * 2;
export const TOP = 0.92;

const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
function put(parent, geo, mat, x = 0, y = 0, z = 0, { cast = true, receive = true, ry = 0, rx = 0, rz = 0 } = {}) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z); o.rotation.set(rx, ry, rz);
  o.castShadow = cast; o.receiveShadow = receive;
  parent.add(o);
  return o;
}
const rbox = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
const tex = (w, h, draw, repeat = null) => {
  const t = canvasTexture(w, h, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
export function label(lines, { w = 512, h = 256, bg = '#fff8e8', ink = '#1d2340' } = {}) {
  return tex(w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach(({ text, size, colour = ink, y, weight = 800, font = 'Montserrat, Arial Rounded MT Bold, sans-serif' }) => { g.font = `${weight} ${size}px ${font}`; g.fillStyle = colour; g.fillText(text, w / 2, y); });
  });
}

/* ---------------------------------------------------------------- the room --- */

/** Both dressings of the counter. Returns { kitchen, lab, era(p) }: p 0 shows today, 1 the lab. */
export function buildRoom() {
  const g = new THREE.Group();
  const kitchen = new THREE.Group(), lab = new THREE.Group();
  g.add(kitchen, lab);
  const floorTex = tex(256, 256, (c, w, h) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { c.fillStyle = (i + j) % 2 ? '#e9e2d4' : '#d9cfbd'; c.fillRect(i * w / 4, j * h / 4, w / 4, h / 4); } }, [8, 8]);
  put(g, new THREE.PlaneGeometry(12, 10).rotateX(-Math.PI / 2), std('#ffffff', { map: floorTex, roughness: 0.5 }), 0, 0, 3, { cast: false });
  put(g, new THREE.PlaneGeometry(12, 8).rotateX(Math.PI / 2), std('#f4efe6', { roughness: 0.9 }), 0, 2.7, 2, { cast: false });

  // Today: a wall of white tiles, mint cupboards over the counter, a window on the right.
  const tiles = tex(256, 256, (c, w, h) => { c.fillStyle = '#9fb1b8'; c.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { c.fillStyle = '#fbfbf8'; c.fillRect(i * 64 + (j % 2) * 32 + 2, j * 32 + 2, 60, 28); } }, [6, 4]);
  put(kitchen, new THREE.PlaneGeometry(8, 2.7), std('#ffffff', { map: tiles, roughness: 0.35 }), 0, 1.35, -0.66, { cast: false });
  put(kitchen, rbox(4.4, 0.06, 0.68, 0.015), std('#f2f0ea', { roughness: 0.25 }), 0, TOP - 0.03, -0.33);
  put(kitchen, rbox(4.36, 0.86, 0.64, 0.02), std('#7fc8b4', { roughness: 0.5 }), 0, 0.45, -0.33);
  for (let i = -3; i <= 3; i++) { put(kitchen, rbox(0.56, 0.78, 0.02, 0.01), std('#8fd3c0', { roughness: 0.45 }), i * 0.6, 0.47, -0.005); put(kitchen, rbox(0.12, 0.02, 0.03, 0.01), std('#d9d9d9', { metalness: 0.8, roughness: 0.2 }), i * 0.6, 0.8, 0.012); }
  for (const x of [-1.2, 1.25]) { put(kitchen, rbox(1.1, 0.7, 0.35, 0.02), std('#7fc8b4', { roughness: 0.5 }), x, 2.05, -0.48); put(kitchen, rbox(0.12, 0.02, 0.03, 0.01), std('#d9d9d9', { metalness: 0.8, roughness: 0.2 }), x, 1.75, -0.29); }
  put(kitchen, new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({ color: new THREE.Color('#cfe9ff').multiplyScalar(1.1) }), 1.3, 1.45, -0.655, { cast: false });
  for (const [w, h, x, y] of [[0.98, 0.05, 1.3, 1.81], [0.98, 0.05, 1.3, 1.09], [0.05, 0.75, 0.83, 1.45], [0.05, 0.75, 1.77, 1.45], [0.03, 0.7, 1.3, 1.45]]) put(kitchen, new THREE.BoxGeometry(w, h, 0.04), std('#ffffff', { roughness: 0.4 }), x, y, -0.64);
  // Things on the counter: a kettle, a bowl of fruit, a jar of spoons, a plant.
  const kettle = new THREE.Group(); kettle.position.set(-0.85, TOP, -0.35); kitchen.add(kettle);
  put(kettle, new THREE.CylinderGeometry(0.09, 0.11, 0.22, 28), std('#e63946', { roughness: 0.3, metalness: 0.2 }), 0, 0.11, 0);
  put(kettle, new THREE.TorusGeometry(0.07, 0.015, 8, 20, Math.PI), std('#1d2340'), 0, 0.24, 0);
  put(kettle, new THREE.CylinderGeometry(0.015, 0.025, 0.1, 10).rotateZ(-0.9), std('#e63946', { roughness: 0.3 }), 0.12, 0.15, 0);
  const bowl = new THREE.Group(); bowl.position.set(0.72, TOP, -0.3); kitchen.add(bowl);
  put(bowl, new THREE.SphereGeometry(0.14, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1), std('#2a9d8f', { side: THREE.DoubleSide }), 0, 0.08, 0);
  [['#ffd166', -0.04, 0.03], ['#e63946', 0.05, -0.02], ['#f4a261', 0, 0.06], ['#90be6d', 0.03, 0.04]].forEach(([c, x, z]) => put(bowl, new THREE.SphereGeometry(0.045, 16, 12), std(c, { roughness: 0.4 }), x, 0.1, z));
  const jar = new THREE.Group(); jar.position.set(-1.25, TOP, -0.45); kitchen.add(jar);
  put(jar, new THREE.CylinderGeometry(0.06, 0.06, 0.16, 20), std('#f4a261', { roughness: 0.5 }), 0, 0.08, 0);
  for (let k = 0; k < 4; k++) put(jar, new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), std('#8a5a3b'), (k - 1.5) * 0.02, 0.2, (k % 2) * 0.02, { rz: (k - 1.5) * 0.12 });
  const plant = new THREE.Group(); plant.position.set(1.6, TOP, -0.4); kitchen.add(plant);
  put(plant, new THREE.CylinderGeometry(0.08, 0.06, 0.14, 20), std('#ffffff', { roughness: 0.5 }), 0, 0.07, 0);
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; put(plant, new THREE.SphereGeometry(0.06, 12, 8).scale(0.45, 1.6, 0.2), std('#3a9d5d'), Math.cos(a) * 0.04, 0.22, Math.sin(a) * 0.04, { ry: -a, rz: Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 }); }

  // Just after the war: green paint, a chart and two gauges on the wall, a steel bench, the radar set.
  put(lab, new THREE.PlaneGeometry(8, 2.7), std('#5f7f6a', { roughness: 0.9 }), 0, 1.35, -0.66, { cast: false });
  put(lab, new THREE.PlaneGeometry(8, 1.0), std('#3f5c4b', { roughness: 0.9 }), 0, 0.5, -0.655, { cast: false });
  put(lab, rbox(4.4, 0.05, 0.7, 0.01), std('#9aa4ab', { metalness: 0.6, roughness: 0.35 }), 0, TOP - 0.025, -0.33);
  put(lab, rbox(4.3, 0.86, 0.6, 0.01), std('#6c7a83', { metalness: 0.3, roughness: 0.5 }), 0, 0.45, -0.35);
  const chart = label([{ text: 'RADAR', size: 70, y: 60, colour: '#1d2340' }, { text: '~ ~ ~ ~ ~', size: 80, y: 150, colour: '#e63946' }, { text: 'TEST No. 7', size: 40, y: 220, colour: '#555', weight: 700 }], { bg: '#f3ead2' });
  put(lab, new THREE.PlaneGeometry(0.62, 0.32), std('#ffffff', { map: chart, roughness: 0.9 }), 1.2, 1.6, -0.65, { cast: false });
  for (const x of [-1.5, -1.15]) {
    put(lab, new THREE.CylinderGeometry(0.11, 0.11, 0.04, 28).rotateX(Math.PI / 2), std('#2b2d42', { metalness: 0.5 }), x, 1.7, -0.63);
    put(lab, new THREE.CircleGeometry(0.09, 28), std('#f3ead2'), x, 1.7, -0.605, { cast: false });
    put(lab, new THREE.BoxGeometry(0.008, 0.08, 0.004), std('#e63946'), x, 1.72, -0.6, { rz: x * 0.6 });
  }
  // The radar set: a cabinet of dials and the magnetron, a horn pointing out across the bench.
  const radar = new THREE.Group(); radar.position.set(-0.45, TOP, -0.32); lab.add(radar);
  put(radar, rbox(0.62, 0.5, 0.48, 0.02), std('#4a5a52', { roughness: 0.45, metalness: 0.2 }), 0, 0.25, 0);
  for (let i = 0; i < 3; i++) put(radar, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 20).rotateX(Math.PI / 2), std('#e9ecef', { metalness: 0.4 }), -0.18 + i * 0.18, 0.34, 0.245);
  const glowM = new THREE.MeshStandardMaterial({ color: '#552', emissive: '#ffb703', emissiveIntensity: 0 });
  for (let i = 0; i < 5; i++) put(radar, new THREE.SphereGeometry(0.018, 10, 8), glowM, -0.2 + i * 0.1, 0.15, 0.245, { cast: false });
  const horn = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.06, 0.34, 4, 1, true).rotateZ(-Math.PI / 2).rotateX(Math.PI / 4), std('#adb5bd', { metalness: 0.75, roughness: 0.3, side: THREE.DoubleSide }));
  horn.position.set(0.48, 0.3, 0.05); horn.castShadow = true; radar.add(horn);
  put(radar, new THREE.BoxGeometry(0.2, 0.06, 0.06), std('#adb5bd', { metalness: 0.75, roughness: 0.3 }), 0.33, 0.3, 0.05);
  // Cables to the wall.
  for (const [y, c] of [[0.1, '#1b1b1b'], [0.18, '#7a1f1f']]) put(radar, new THREE.TorusGeometry(0.2, 0.012, 8, 24, Math.PI), std(c), -0.3, y, -0.25, { ry: Math.PI / 2 });

  function era(p) { kitchen.visible = p < 0.5; lab.visible = p >= 0.5; }
  function radarOn(on, t) { glowM.emissiveIntensity = on ? (Math.sin(t * 9) > 0 ? 3 : 1.2) : 0; }
  era(0);
  return Object.assign(g, { kitchen, lab, era, radarOn, HORN: new THREE.Vector3(0.1, TOP + 0.3, -0.27) });
}

/* ----------------------------------------------------------- the microwave --- */

/** Today's microwave on the counter, front at z = -0.05. Returns the group with door, plate, chocolate, cutaway(p). */
export function buildMicrowave() {
  const g = new THREE.Group(); g.position.set(0, TOP, -0.27);
  const W = 0.56, Hh = 0.33, D = 0.42;
  const shell = new THREE.Group(); g.add(shell);
  const body = std('#2b2d42', { roughness: 0.35, metalness: 0.3 });
  // The shell, open at the front, so we can see in when the door goes.
  put(shell, rbox(W, 0.03, D, 0.012), body, 0, Hh - 0.015, 0);
  put(shell, rbox(W, 0.03, D, 0.012), body, 0, 0.015, 0);
  for (const x of [-W / 2 + 0.015, W / 2 - 0.015]) put(shell, rbox(0.03, Hh, D, 0.012), body, x, Hh / 2, 0);
  put(shell, rbox(W, Hh, 0.03, 0.012), body, 0, Hh / 2, -D / 2 + 0.015);
  for (const x of [-0.2, 0.2]) for (const z of [-0.15, 0.15]) put(shell, new THREE.CylinderGeometry(0.015, 0.015, 0.012, 12), std('#111'), x, -0.006, z);
  // The cavity: pale enamel walls inside, lit.
  const cavM = std('#d6d0c4', { roughness: 0.6 });
  const cav = new THREE.Group(); g.add(cav);
  const CW = 0.4, CH = 0.25, CD = 0.36, CX = -0.065;
  put(cav, new THREE.PlaneGeometry(CW, CD).rotateX(-Math.PI / 2), cavM, CX, 0.035, 0, { cast: false });
  put(cav, new THREE.PlaneGeometry(CW, CD).rotateX(Math.PI / 2), cavM, CX, 0.035 + CH, 0, { cast: false });
  put(cav, new THREE.PlaneGeometry(CD, CH).rotateY(Math.PI / 2), cavM, CX - CW / 2, 0.035 + CH / 2, 0, { cast: false });
  put(cav, new THREE.PlaneGeometry(CD, CH).rotateY(-Math.PI / 2), cavM, CX + CW / 2, 0.035 + CH / 2, 0, { cast: false });
  put(cav, new THREE.PlaneGeometry(CW, CH), cavM, CX, 0.035 + CH / 2, -CD / 2, { cast: false });
  const lamp = new THREE.PointLight('#ffe7b0', 0, 0.8, 1.5); lamp.position.set(CX + 0.12, 0.25, 0.05); g.add(lamp);
  // The turntable: a glass plate on a ring.
  const plate = new THREE.Group(); plate.position.set(CX, 0.045, 0); g.add(plate);
  put(plate, new THREE.CylinderGeometry(0.15, 0.15, 0.008, 48), new THREE.MeshPhysicalMaterial({ color: '#e8f4ff', transparent: true, opacity: 0.5, roughness: 0.05, clearcoat: 1 }), 0, 0, 0, { cast: false });
  put(plate, new THREE.TorusGeometry(0.1, 0.006, 8, 32).rotateX(Math.PI / 2), std('#888'), 0, -0.008, 0);
  // Hot and cold spots, drawn on a disc over the plate when we show them.
  const heatTex = tex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const spots = [[0.3, 0.3, '230,57,70'], [0.7, 0.33, '58,134,255'], [0.52, 0.72, '230,57,70'], [0.24, 0.68, '58,134,255'], [0.78, 0.7, '255,120,40'], [0.5, 0.5, '58,134,255']];
    for (const [x, y, col] of spots) { const gr = c.createRadialGradient(x * w, y * h, 2, x * w, y * h, w * 0.19); gr.addColorStop(0, `rgba(${col},1)`); gr.addColorStop(0.55, `rgba(${col},.85)`); gr.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gr; c.fillRect(0, 0, w, h); }
  });
  const heatM = new THREE.MeshBasicMaterial({ map: heatTex, transparent: true, opacity: 0, depthWrite: false });
  put(plate, new THREE.CircleGeometry(0.15, 48).rotateX(-Math.PI / 2), heatM, 0, 0.006, 0, { cast: false });
  // The chocolate bar on the plate: squares that can sag and run.
  const choc = new THREE.Group(); plate.add(choc);
  const chocM = std('#3d2014', { roughness: 0.35 }), wrapM = std('#7b2cbf', { roughness: 0.5 });
  const squares = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) squares.push(put(choc, rbox(0.032, 0.012, 0.032, 0.004), chocM, -0.085 + i * 0.034, 0.012, -0.017 + j * 0.034));
  put(choc, new THREE.BoxGeometry(0.08, 0.008, 0.075), wrapM, -0.13, 0.008, 0, { cast: false });
  const puddle = put(choc, new THREE.CircleGeometry(0.12, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4a2716', roughness: 0.15, transparent: true, opacity: 0 }), 0, 0.006, 0, { cast: false });
  /** Melting, 0..1: the squares slump and lose their edges, a glossy puddle spreads. */
  function melt(p) {
    squares.forEach((s, k) => { s.scale.set(1 + 0.25 * p, Math.max(0.2, 1 - 0.75 * p), 1 + 0.25 * p); s.position.y = 0.012 * (1 - 0.6 * p); });
    puddle.material.opacity = 0.9 * clamp(p * 1.4 - 0.2); puddle.scale.setScalar(0.6 + 0.5 * p);
  }
  // The door: frame, a window of glass with the dot mesh, a handle. Hinged on the left.
  const door = new THREE.Group(); door.position.set(-W / 2 + 0.01, 0, D / 2 + 0.005); g.add(door);
  const dW = 0.42;
  const doorM = std('#1d1f2e', { roughness: 0.3, metalness: 0.3 });
  // A frame round a real window, so the lit inside shows through the mesh.
  const winB = Hh / 2 - 0.1, winT = Hh / 2 + 0.1;
  put(door, new THREE.BoxGeometry(dW, winB - 0.005, 0.02), doorM, dW / 2, (winB + 0.005) / 2, 0);
  put(door, new THREE.BoxGeometry(dW, Hh - 0.005 - winT, 0.02), doorM, dW / 2, (Hh - 0.005 + winT) / 2, 0);
  put(door, new THREE.BoxGeometry(0.04, winT - winB, 0.02), doorM, 0.02, Hh / 2, 0);
  put(door, new THREE.BoxGeometry(0.08, winT - winB, 0.02), doorM, dW - 0.04, Hh / 2, 0);
  const meshTex = tex(256, 256, (c, w, h) => { c.fillStyle = 'rgba(15,17,28,.0)'; c.clearRect(0, 0, w, h); c.fillStyle = 'rgba(10,12,20,.82)'; c.fillRect(0, 0, w, h); for (let j = 0; j < 22; j++) for (let i = 0; i < 22; i++) { c.clearRect(i * w / 22 + 2.5 + (j % 2) * 2.9, j * h / 22 + 2.5, 6, 6); } }, [3, 2]);
  const glass = put(door, new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshBasicMaterial({ map: meshTex, transparent: true, depthWrite: false }), 0.19, Hh / 2, 0.0115, { cast: false });
  put(door, rbox(0.025, 0.2, 0.03, 0.01), std('#adb5bd', { metalness: 0.8, roughness: 0.2 }), dW - 0.035, Hh / 2, 0.02);
  // The control panel on the right: a display and buttons.
  const panel = new THREE.Group(); panel.position.set(W / 2 - 0.065, Hh / 2, D / 2 + 0.005); g.add(panel);
  put(panel, rbox(0.12, Hh - 0.01, 0.02, 0.01), std('#2b2d42', { roughness: 0.35 }), 0, 0, 0);
  const displayCanvas = document.createElement('canvas'); displayCanvas.width = 256; displayCanvas.height = 96;
  const displayTex = new THREE.CanvasTexture(displayCanvas); displayTex.colorSpace = THREE.SRGBColorSpace;
  put(panel, new THREE.PlaneGeometry(0.09, 0.034), new THREE.MeshBasicMaterial({ map: displayTex }), 0, 0.1, 0.011, { cast: false });
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) put(panel, rbox(0.022, 0.016, 0.006, 0.003), std(j === 3 && i === 2 ? '#2a9d8f' : '#adb5bd', { roughness: 0.4 }), -0.03 + i * 0.03, 0.04 - j * 0.026, 0.012);
  let shown = '';
  function display(text) {
    if (text === shown) return; shown = text;
    const c = displayCanvas.getContext('2d'); c.fillStyle = '#0b1d14'; c.fillRect(0, 0, 256, 96);
    c.font = '700 64px Menlo, monospace'; c.fillStyle = '#62ff9a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 128, 50);
    displayTex.needsUpdate = true;
  }
  display('12:00');
  /** On: the inside lights up and the plate turns. */
  function run(on, t, spin = true) { lamp.intensity = on ? 0.9 : 0; if (on && spin) plate.rotation.y = t * 1.6; }
  /** The cutaway, 0..1: the door swings open so we can see in. */
  // Seen edge-on, the mesh turns to moiré: hide it while the door stands open.
  function open(p) { door.rotation.y = -1.9 * smooth(p); glass.visible = p < 0.35; }
  return Object.assign(g, { plate, choc, melt, display, run, open, door, glass, heatM, squares, CAV: new THREE.Vector3(CX, TOP + 0.16, -0.27), cavity: { CX, CW, CH, CD } });
}

/** The first microwave, a Radarange: a steel cabinet as tall as a man, with a water pipe up to the ceiling. */
export function buildRadarange() {
  const g = new THREE.Group();
  const steel = std('#c7ced6', { metalness: 0.65, roughness: 0.3 });
  put(g, rbox(0.75, 1.72, 0.65, 0.04), steel, 0, 0.86, 0);
  put(g, rbox(0.55, 0.42, 0.03, 0.02), std('#2b2d42', { roughness: 0.3 }), 0, 1.15, 0.33);
  put(g, new THREE.PlaneGeometry(0.4, 0.26), std('#ffd27a', { emissive: '#ffb347', emissiveIntensity: 0.5 }), 0, 1.15, 0.347, { cast: false });
  for (let i = 0; i < 3; i++) put(g, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 18).rotateX(Math.PI / 2), std('#1d2340'), -0.18 + i * 0.18, 0.75, 0.335);
  put(g, new THREE.PlaneGeometry(0.42, 0.1), std('#ffffff', { map: label([{ text: 'RADARANGE', size: 90, y: 128, colour: '#1d2340' }], { w: 1024, h: 256, bg: '#e9ecef' }) }), 0, 1.55, 0.334, { cast: false });
  // The water pipe: up the side and away to the ceiling.
  const pipe = std('#3a86ff', { roughness: 0.35, metalness: 0.2 });
  put(g, new THREE.CylinderGeometry(0.045, 0.045, 1.1, 16), pipe, 0.45, 2.2, 0);
  put(g, new THREE.CylinderGeometry(0.045, 0.045, 0.16, 16).rotateZ(Math.PI / 2), pipe, 0.4, 1.65, 0);
  put(g, new THREE.CylinderGeometry(0.045, 0.045, 1.6, 16).rotateZ(Math.PI / 2), pipe, 1.2, 1.25, 0);
  put(g, new THREE.CylinderGeometry(0.045, 0.045, 0.45, 16), pipe, 0.45, 1.45, 0);
  put(g, new THREE.TorusGeometry(0.04, 0.015, 8, 16), std('#1d2340'), 0.42, 1.65, 0);
  return g;
}

/** Popcorn: kernels in a bag that burst into puffs and jump. `pop(t, from, to)` animates. */
export function buildPopcorn(count = 40) {
  const g = new THREE.Group();
  const bag = new THREE.Group(); g.add(bag);
  put(bag, new THREE.CylinderGeometry(0.06, 0.05, 0.14, 4, 1, true).rotateY(Math.PI / 4), std('#ffffff', { side: THREE.DoubleSide, map: tex(128, 64, (c, w, h) => { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#e63946'; c.fillRect(i * w / 8, 0, w / 8 + 1, h); } }) }), 0, 0.07, 0);
  const puff = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.018, 1), std('#fff3c4', { roughness: 0.8 }), count);
  puff.castShadow = true; g.add(puff);
  const r = rng(4);
  const seeds = Array.from({ length: count }, (_, i) => ({ at: r(), vx: (r() - 0.5) * 0.8, vz: (r() - 0.5) * 0.5, vy: 0.9 + r() * 0.9, s: 0.7 + r() * 0.6 }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  function pop(t, from, to) {
    seeds.forEach((s, i) => {
      const t0 = from + s.at * (to - from), dt = t - t0;
      if (dt < 0) { m.makeScale(0, 0, 0); puff.setMatrixAt(i, m); return; }
      const fly = Math.min(dt, 0.9);
      P.set(s.vx * fly, Math.max(0.02, 0.12 + s.vy * fly - 2.2 * fly * fly), s.vz * fly);
      q.setFromAxisAngle(new THREE.Vector3(1, 0.4, 0).normalize(), dt * 9);
      const k = Math.min(1, dt / 0.05) * s.s; S.set(k, k, k);
      m.compose(P, q, S); puff.setMatrixAt(i, m);
    });
    puff.instanceMatrix.needsUpdate = true;
  }
  puff.frustumCulled = false;
  pop(-1, 0, 1);
  return Object.assign(g, { pop });
}

/** An old kettle with an egg in it, and the splat. `blow(p)` 0..1 bursts it. */
export function buildEggKettle() {
  const g = new THREE.Group();
  put(g, new THREE.CylinderGeometry(0.08, 0.1, 0.14, 24), std('#adb5bd', { metalness: 0.7, roughness: 0.3 }), 0, 0.07, 0);
  put(g, new THREE.TorusGeometry(0.06, 0.012, 8, 20, Math.PI), std('#2b2d42'), 0, 0.17, 0);
  const egg = put(g, new THREE.SphereGeometry(0.035, 20, 14).scale(1, 1.3, 1), std('#f6efe2', { roughness: 0.5 }), 0, 0.17, 0);
  const splat = new THREE.InstancedMesh(new THREE.SphereGeometry(0.014, 10, 8), std('#ffd166', { roughness: 0.3 }), 26);
  splat.frustumCulled = false; g.add(splat);
  const white = new THREE.InstancedMesh(new THREE.SphereGeometry(0.016, 10, 8), std('#ffffff', { roughness: 0.4 }), 18);
  white.frustumCulled = false; g.add(white);
  const r = rng(9);
  const bits = Array.from({ length: 44 }, () => ({ d: new THREE.Vector3(0.4 + r() * 0.9, (r() - 0.2) * 0.8, (r() - 0.3) * 0.7), s: 0.6 + r() * 0.8 }));
  const m = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion();
  function blow(p) {
    egg.visible = p <= 0;
    bits.forEach((b, i) => {
      const mesh = i < 26 ? splat : white, k = i < 26 ? i : i - 26;
      if (p <= 0) { m.makeScale(0, 0, 0); mesh.setMatrixAt(k, m); return; }
      P.copy(b.d).multiplyScalar(0.55 * Math.min(1, p * 1.4)).add(new THREE.Vector3(0, 0.17 - 0.3 * p * p, 0));
      const s = b.s * (1 - 0.3 * p); m.compose(P, Q, new THREE.Vector3(s, s, s)); mesh.setMatrixAt(k, m);
    });
    splat.instanceMatrix.needsUpdate = true; white.instanceMatrix.needsUpdate = true;
  }
  blow(0);
  return Object.assign(g, { blow, egg });
}

/** Water molecules, big: an oxygen and two hydrogens each, which turn back and forth with the field and warm up. */
export function buildMolecules(n = 9) {
  const g = new THREE.Group();
  const r = rng(12);
  const mols = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Group();
    const oM = new THREE.MeshStandardMaterial({ color: '#e63946', roughness: 0.3, emissive: '#ff2200', emissiveIntensity: 0 });
    put(m, new THREE.SphereGeometry(0.05, 24, 16), oM, 0, 0, 0);
    for (const s of [-1, 1]) put(m, new THREE.SphereGeometry(0.03, 20, 14), std('#f8f9fa', { roughness: 0.3 }), s * 0.045, -0.035, 0.0);
    m.position.set((i % 3 - 1) * 0.16 + (r() - 0.5) * 0.04, (Math.floor(i / 3) - 1) * 0.14 + (r() - 0.5) * 0.04, (r() - 0.5) * 0.06);
    m.userData = { ph: r() * TAU, oM };
    g.add(m); mols.push(m);
  }
  /** `flip` 0..1 how hard the field shakes them, `heat` 0..1 how hot they glow. */
  function update(t, flip, heat) {
    mols.forEach((m) => { m.rotation.z = Math.sin(t * 30 + m.userData.ph) * 1.2 * flip; m.position.x += 0; m.userData.oM.emissiveIntensity = 0.9 * heat; m.scale.setScalar(1 + 0.05 * heat * Math.sin(t * 40 + m.userData.ph)); });
  }
  return Object.assign(g, { update });
}

/** A wave, drawn as a glowing ribbon: `wave(len, amp, cycles)`; `show(p, t)` sets how much is drawn and slides it. */
export function buildWave(len = 1, amp = 0.04, cycles = 3, colour = '#7ee0ff') {
  const pts = [];
  for (let i = 0; i <= 200; i++) { const u = i / 200; pts.push(new THREE.Vector3(u * len, Math.sin(u * cycles * TAU) * amp, 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(colour).multiplyScalar(1.6), transparent: true, opacity: 0.95, toneMapped: false });
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, amp * 0.12, 8, false), mat);
  mesh.geometry.setDrawRange(0, 0);
  const total = mesh.geometry.index.count;
  function show(p) { mesh.geometry.setDrawRange(0, Math.floor(total * clamp(p)) - (Math.floor(total * clamp(p)) % 3)); mesh.visible = p > 0; }
  show(0);
  return Object.assign(mesh, { show });
}
