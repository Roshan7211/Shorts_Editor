/*
 * The two back gardens for "Kevin", in metres. A leafy hedge runs down x = 0 from the houses (z = -4.6) to the camera side.
 * Kevin's house and garden are on the left (x < 0), his neighbour's on the right. The houses stand at z = -5 facing +z.
 * Props: birthday table + cake, firework launcher, easel plan, speaker, sign, trophy, bird-watchers' kit, clock.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

export const TAU = Math.PI * 2;
const std = (c, r = 0.75, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
export const put = (g, geo, m, x = 0, y = 0, z = 0, cast = true) => { const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = true; g.add(mesh); return mesh; };
const rbox = (w, h, d, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, r);
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";

/** Noise-speckled texture in a base colour. */
function speckle(base, seed, { repeat = [1, 1], size = 512, amt = 0.14, blades = 0 } = {}) {
  const t = canvasTexture(size, size, (g, w, h) => {
    const r = rng(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let k = 0; k < size * 38; k++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(255,255,220,${r() * amt})` : `rgba(10,40,10,${r() * amt * 1.4})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 5); }
    for (let k = 0; k < blades; k++) { g.strokeStyle = `rgba(${40 + r() * 50},${120 + r() * 70},${40},.5)`; g.lineWidth = 1.5; g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 8, y - 8 - r() * 10); g.stroke(); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

/** A semi-detached half: a coloured house front with a door, windows, a roof and a chimney. */
function house({ wall, roof, door, trim = '#f6f1e6', x, seed }) {
  const g = new THREE.Group(); g.position.set(x, 0, -5.0);
  const wallM = new THREE.MeshStandardMaterial({ map: speckle(wall, seed, { repeat: [3, 2], amt: 0.1 }), roughness: 0.9 });
  const w = 5.6, d = 4, h = 3.3;
  put(g, new THREE.BoxGeometry(w, h, d), wallM, 0, h / 2, -d / 2);
  // Roof: a prism.
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.3, 0); sh.lineTo(w / 2 + 0.3, 0); sh.lineTo(0, 1.7); sh.lineTo(-w / 2 - 0.3, 0);
  const roofG = new THREE.ExtrudeGeometry(sh, { depth: d + 0.6, bevelEnabled: false }); roofG.translate(0, 0, -d - 0.3);
  put(g, roofG, std(roof, 0.8), 0, h, 0.3);
  put(g, rbox(0.55, 1.2, 0.55, 0.05), std('#9a5a44', 0.9), w * 0.28, h + 1.5, -1.4);
  // Door (hinged on its left edge) with a dark doorway behind it.
  put(g, rbox(1.2, 2.25, 0.18, 0.03), std(trim, 0.6), 0, 1.12, 0.01, false);
  put(g, new THREE.BoxGeometry(0.98, 2.1, 0.12), std('#1c1512', 0.8), 0, 1.07, 0.02, false);
  const hinge = new THREE.Group(); hinge.position.set(-0.49, 0, 0.1); g.add(hinge);
  put(hinge, rbox(0.98, 2.1, 0.07, 0.02), std(door, 0.45), 0.49, 1.07, 0, false);
  put(hinge, new THREE.SphereGeometry(0.055, 14, 10), std('#d8b24a', 0.25, { metalness: 0.8 }), 0.84, 1.05, 0.06, false);
  put(hinge, new THREE.CylinderGeometry(0.2, 0.2, 0.02, 20).rotateX(Math.PI / 2), std('#e8c860', 0.3, { metalness: 0.7 }), 0.49, 1.62, 0.045, false);
  // Windows.
  const glass = std('#b9dcff', 0.1, { metalness: 0.1, envMapIntensity: 1.2 }); glass.userData.glass = true;
  for (const [wx, wy] of [[-1.9, 1.5], [1.9, 1.5], [-1.9, 2.65], [1.9, 2.65]].filter((p) => p[1] < 2) ) {
    put(g, rbox(1.2, 1.2, 0.14, 0.03), std(trim, 0.6), wx, wy, 0.02, false); put(g, new THREE.BoxGeometry(1.02, 1.02, 0.05), glass, wx, wy, 0.1, false);
    put(g, new THREE.BoxGeometry(0.04, 1.02, 0.06), std(trim), wx, wy, 0.13, false); put(g, new THREE.BoxGeometry(1.02, 0.04, 0.06), std(trim), wx, wy, 0.13, false);
    put(g, rbox(1.35, 0.12, 0.3, 0.03), std('#8a5a3a', 0.8), wx, wy - 0.66, 0.12, false);
  }
  for (const wx of [-1.9, 1.9]) { put(g, rbox(1.2, 1.1, 0.14, 0.03), std(trim, 0.6), wx, 2.75, 0.02, false); put(g, new THREE.BoxGeometry(1.02, 0.92, 0.05), glass, wx, 2.75, 0.1, false); put(g, new THREE.BoxGeometry(0.04, 0.92, 0.06), std(trim), wx, 2.75, 0.13, false); }
  // Step.
  put(g, rbox(1.8, 0.14, 0.7, 0.04), std('#aaa49a', 0.85), 0, 0.07, 0.45);
  return { g, hinge };
}

/** A leafy hedge: a dark core and a few hundred instanced leaf-balls. */
function hedge(len, height, seed) {
  const g = new THREE.Group(), r = rng(seed);
  put(g, rbox(0.7, height, len, 0.2), std('#235a2a', 0.95), 0, height / 2, 0);
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const n = 900, inst = new THREE.InstancedMesh(geo, std('#ffffff', 0.9), n); inst.castShadow = true; inst.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = 0.1 + r() * 0.12; const x = (r() - 0.5) * 0.7, y = 0.05 + r() * (height - 0.05), z = (r() - 0.5) * len;
    m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(s, s * 0.9, s)); inst.setMatrixAt(i, m);
    inst.setColorAt(i, c.setHSL(0.27 + r() * 0.06, 0.55 + r() * 0.2, 0.2 + r() * 0.16));
  }
  g.add(inst); return g;
}

/** Pictures drawn on a plane (the plan on the easel, signs, icing). */
export function sign(w, h, draw, { rough = 0.7, emissive = 0 } = {}) {
  const px = 512, tex = canvasTexture(px, Math.round(px * h / w), draw); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: rough, emissive: emissive ? '#ffffff' : '#000000', emissiveMap: emissive ? tex : null, emissiveIntensity: emissive }));
}

export function buildWorld() {
  const root = new THREE.Group();
  const ground = put(root, new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: speckle('#5fa83c', 3, { repeat: [10, 8], blades: 5000 }), roughness: 1 }), 0, 0, 2, false);
  ground.castShadow = false;
  // Paths from each back door; a stone terrace beside each house.
  for (const x of [-3.5, 3.5]) { put(root, new THREE.BoxGeometry(1.4, 0.03, 4.2), std('#c8bfae', 0.9), x, 0.015, -2.9, false); put(root, new THREE.BoxGeometry(3.2, 0.03, 1.6), std('#bcb3a2', 0.9), x, 0.015, -4.2, false); }
  const kevinH = house({ wall: '#e9d58a', roof: '#6a4a6a', door: '#2f6fb3', x: -3.5, seed: 11 });
  const bobH = house({ wall: '#e2a08a', roof: '#4a5a6a', door: '#c13a3a', x: 3.5, seed: 12 });
  root.add(kevinH.g, bobH.g);
  const hed = hedge(9.2, 1.15, 21); hed.position.set(0, 0, -0.35); root.add(hed);
  // Fences at the garden edges, and round trees behind, for depth.
  const fenceM = std('#f0e9d8', 0.8);
  for (const sx of [-1, 1]) for (let z = -4.6; z < 3.8; z += 0.45) { put(root, rbox(0.12, 1.0, 0.07, 0.02), fenceM, sx * 7.2, 0.5, z); }
  for (const sx of [-1, 1]) { put(root, new THREE.BoxGeometry(0.06, 0.1, 8.6), fenceM, sx * 7.2, 0.8, -0.4); put(root, new THREE.BoxGeometry(0.06, 0.1, 8.6), fenceM, sx * 7.2, 0.3, -0.4); }
  const tr = rng(5);
  for (const [x, z, s] of [[-9.5, -8, 1.6], [-5.8, -9.5, 1.3], [-1.2, -10, 1.8], [2.8, -9.6, 1.4], [6.8, -9.8, 1.7], [10, -8, 1.5], [-10.5, -3, 1.2], [10.6, -2, 1.4]]) {
    put(root, new THREE.CylinderGeometry(0.18 * s, 0.26 * s, 1.6 * s, 10), std('#6a4a2a', 0.9), x, 0.8 * s, z);
    for (let k = 0; k < 4; k++) put(root, new THREE.IcosahedronGeometry((0.9 + tr() * 0.4) * s, 1), std(`hsl(${95 + tr() * 25},45%,${28 + tr() * 12}%)`, 0.9), x + (tr() - 0.5) * s, 2.0 * s + (tr() - 0.3) * s, z + (tr() - 0.5) * s * 0.6);
  }
  // Flower beds.
  const fr = rng(9);
  for (const sx of [-1, 1]) for (let k = 0; k < 26; k++) {
    const x = sx * (5.2 + fr() * 1.7), z = -3.6 + fr() * 2.2;
    put(root, new THREE.CylinderGeometry(0.012, 0.012, 0.3, 5), std('#3a7a2a'), x, 0.15, z, false);
    put(root, new THREE.SphereGeometry(0.07, 10, 8), std(['#ff6f9d', '#ffd23a', '#ff7a3a', '#b46aff'][k % 4], 0.6), x, 0.32, z, false);
  }

  /* ---- props ---- */
  // The birthday table on Kevin's lawn.
  const table = new THREE.Group(); table.position.set(-2.3, 0, -1.4); root.add(table);
  put(table, new THREE.CylinderGeometry(0.62, 0.62, 0.06, 32), std('#f4efe2', 0.5), 0, 0.76, 0);
  put(table, new THREE.CylinderGeometry(0.05, 0.05, 0.74, 10), std('#9a8a7a', 0.5), 0, 0.38, 0);
  put(table, new THREE.CylinderGeometry(0.34, 0.34, 0.04, 20), std('#9a8a7a', 0.5), 0, 0.02, 0);
  const cloth = put(table, new THREE.CylinderGeometry(0.66, 0.7, 0.05, 32), std('#ff6f9d', 0.8), 0, 0.745, 0); cloth.visible = true;
  // Balloons tied to the table.
  const balloons = new THREE.Group(); balloons.position.set(-2.9, 0, -1.9); root.add(balloons);
  [['#ff4f6f', 0, 1.9], ['#ffd23a', 0.25, 2.1], ['#3fa7ff', -0.22, 2.0]].forEach(([c, x, y], i) => { put(balloons, new THREE.SphereGeometry(0.19, 20, 16).scale(1, 1.2, 1), std(c, 0.25, { envMapIntensity: 1 }), x, y, 0); put(balloons, new THREE.CylinderGeometry(0.004, 0.004, y - 0.2, 4), std('#ddd'), x * 0.5, (y - 0.2) / 2, 0, false); });
  // Party hat bunting between two poles over the lawn.
  // The sheet cake (two textures: birthday, then the apology).
  const cakeTex = (text, hue) => { const m = sign(0.6, 0.4, (g, w, h) => { g.fillStyle = '#fff3e0'; g.fillRect(0, 0, w, h); g.fillStyle = hue; g.fillRect(14, 14, w - 28, h - 28); g.fillStyle = '#fff6ee'; g.fillRect(26, 26, w - 52, h - 52); g.fillStyle = '#d63a6a'; g.font = `800 ${text.size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; text.lines.forEach((ln, i) => g.fillText(ln, w / 2, h / 2 + (i - (text.lines.length - 1) / 2) * text.size * 1.15)); for (let i = 0; i < 18; i++) { g.fillStyle = ['#ff7aa8', '#ffd23a', '#58b8ff'][i % 3]; g.beginPath(); g.arc(30 + i * 26, 22, 7, 0, TAU); g.fill(); g.beginPath(); g.arc(30 + i * 26, h - 22, 7, 0, TAU); g.fill(); } }, { rough: 0.5 }); return m.material; };
  function makeCake(text, hue, candles) {
    const g = new THREE.Group();
    put(g, rbox(0.62, 0.12, 0.42, 0.05), std('#e8b878', 0.7), 0, 0.06, 0);
    put(g, rbox(0.6, 0.1, 0.4, 0.04), std('#ffe6ef', 0.5), 0, 0.17, 0);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.37).rotateX(-Math.PI / 2), cakeTex(text, hue)); top.position.y = 0.224; top.receiveShadow = true; g.add(top);
    const flames = [];
    if (candles) for (let k = 0; k < 3; k++) {
      put(g, new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8), std(['#ff6f9d', '#ffd23a', '#58b8ff'][k]), -0.18 + k * 0.18, 0.28, -0.05, false);
      const f = put(g, new THREE.SphereGeometry(0.02, 10, 8).scale(1, 1.6, 1), new THREE.MeshBasicMaterial({ color: '#ffcb5a' }), -0.18 + k * 0.18, 0.355, -0.05, false); flames.push(f);
    }
    g.userData.flames = flames; return g;
  }
  const cakeA = makeCake({ lines: ['HAPPY', 'BIRTHDAY!'], size: 52 }, '#ffc0d4', true); cakeA.position.set(-2.3, 0.78, -1.4); root.add(cakeA);
  const cakeB = makeCake({ lines: ['Thanks for', 'the bird 🐦'], size: 50 }, '#bfe3ff', false); cakeB.visible = false; root.add(cakeB);

  // Firework launcher on the neighbour's lawn: a tube on a stand.
  const launcher = new THREE.Group(); launcher.position.set(2.2, 0, -1.3); root.add(launcher);
  put(launcher, new THREE.CylinderGeometry(0.1, 0.12, 0.6, 14), std('#c33', 0.5), 0, 0.3, 0);
  put(launcher, new THREE.CylinderGeometry(0.11, 0.11, 0.05, 14), std('#222'), 0, 0.62, 0);
  const rocket = new THREE.Group(); root.add(rocket);
  put(rocket, new THREE.CylinderGeometry(0.05, 0.05, 0.4, 12), std('#e8403a', 0.4), 0, 0, 0);
  put(rocket, new THREE.ConeGeometry(0.05, 0.14, 12), std('#f4f1ea', 0.4), 0, 0.27, 0);
  put(rocket, new THREE.CylinderGeometry(0.008, 0.008, 0.5, 4), std('#a07a45'), 0, -0.4, 0, false);
  const rocketFlame = put(rocket, new THREE.ConeGeometry(0.05, 0.3, 10).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffb23a' }), 0, -0.34, 0, false);
  rocket.visible = false;
  // Spark pool: instanced spheres for the burst and the fuse.
  const SPARKS = 140, sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: '#ffffff' }), SPARKS);
  sparks.frustumCulled = false; root.add(sparks);
  const sparkCol = new THREE.Color(); for (let i = 0; i < SPARKS; i++) sparks.setColorAt(i, sparkCol.setHSL((i * 0.07) % 1, 1, 0.6));

  // The easel with Kevin's plan.
  const easel = new THREE.Group(); easel.position.set(-3.7, 0, -1.7); easel.rotation.y = 0.35; root.add(easel);
  for (const [x, a] of [[-0.45, 0.12], [0.45, -0.12], [0, 0]]) { const leg = put(easel, new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), std('#8a5a3a', 0.8), x, 0.92, a ? 0.0 : -0.25); leg.rotation.z = a; if (!a) leg.rotation.x = 0.25; }
  const board = sign(1.1, 0.8, (g, w, h) => {
    g.fillStyle = '#fbf8ee'; g.fillRect(0, 0, w, h); g.fillStyle = '#c8302a'; g.font = `800 ${h * 0.14}px ${FONT}`; g.textAlign = 'center'; g.fillText('MY REVENGE PLAN', w / 2, h * 0.17);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 5; g.lineCap = 'round';
    g.fillStyle = '#222'; g.fillRect(w * 0.1, h * 0.36, w * 0.18, h * 0.2); g.strokeRect(w * 0.1, h * 0.36, w * 0.18, h * 0.2);
    g.font = `700 ${h * 0.1}px ${FONT}`; g.fillText('🔊', w * 0.19, h * 0.5);
    g.beginPath(); g.moveTo(w * 0.32, h * 0.46); g.lineTo(w * 0.66, h * 0.46); g.lineTo(w * 0.6, h * 0.4); g.moveTo(w * 0.66, h * 0.46); g.lineTo(w * 0.6, h * 0.52); g.stroke();
    g.fillStyle = '#2f8a3a'; g.beginPath(); g.arc(w * 0.78, h * 0.46, h * 0.12, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = `700 ${h * 0.09}px ${FONT}`; g.fillText('HEDGE', w * 0.78, h * 0.49);
    g.fillStyle = '#222'; g.font = `700 ${h * 0.09}px ${FONT}`; g.textAlign = 'left'; g.fillText('1. Hide speaker', w * 0.08, h * 0.74); g.fillText('2. Annoy him 😈', w * 0.08, h * 0.88);
  });
  board.position.set(0, 1.45, 0.06); board.rotation.x = -0.08; easel.add(board);
  const tick = sign(0.5, 0.5, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = '#1fa84a'; g.lineWidth = 36; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(w * 0.16, h * 0.54); g.lineTo(w * 0.4, h * 0.78); g.lineTo(w * 0.86, h * 0.2); g.stroke(); });
  tick.material.transparent = true; tick.position.set(0.25, 1.3, 0.075); easel.add(tick); tick.visible = false;

  // The speaker, small and black, with a green light.
  const speaker = new THREE.Group(); root.add(speaker);
  put(speaker, rbox(0.2, 0.24, 0.14, 0.03), std('#1b1d22', 0.4), 0, 0, 0);
  put(speaker, new THREE.CircleGeometry(0.07, 20), std('#3a3d44', 0.5), 0, -0.02, 0.071, false);
  put(speaker, new THREE.CircleGeometry(0.028, 16), std('#2a2c32', 0.5), 0, 0.075, 0.071, false);
  const led = put(speaker, new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: '#35ff6a' }), 0.07, 0.09, 0.072, false);
  const dial = put(speaker, new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12).rotateX(Math.PI / 2), std('#c8c8c8', 0.3, { metalness: 0.8 }), -0.065, 0.09, 0.075, false);
  const rings = []; for (let k = 0; k < 3; k++) { const r = put(speaker, new THREE.TorusGeometry(0.2, 0.01, 6, 36), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0 }), 0, -0.02, 0.1, false); rings.push(r); }
  // Little musical notes that float up while it chirps.
  const notes = []; for (let k = 0; k < 4; k++) { const n = sign(0.28, 0.28, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `${h * 0.8}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['🎵', '🐦', '🎶', '🐤'][k], w / 2, h / 2); }); n.material.transparent = true; n.visible = false; root.add(n); notes.push(n); }

  // The sign Bob paints: KEVIN, THE RARE BIRD.
  const kSign = new THREE.Group(); root.add(kSign);
  put(kSign, new THREE.CylinderGeometry(0.025, 0.025, 1.0, 6), std('#8a5a3a'), 0, 0.5, 0);
  const sBoard = sign(0.95, 0.5, (g, w, h) => { g.fillStyle = '#fff6da'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7a4a1a'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.fillStyle = '#c8302a'; g.font = `800 ${h * 0.34}px ${FONT}`; g.textAlign = 'center'; g.fillText('KEVIN', w / 2, h * 0.46); g.fillStyle = '#2a2a2a'; g.font = `700 ${h * 0.17}px ${FONT}`; g.fillText('RARE BIRD 🐦', w / 2, h * 0.8); });
  sBoard.position.set(0, 1.05, 0.03); kSign.add(sBoard); kSign.visible = false;

  // The trophy.
  const trophy = new THREE.Group(); root.add(trophy);
  const gold = std('#ffcc2a', 0.22, { metalness: 0.95, envMapIntensity: 1.3 });
  put(trophy, new THREE.CylinderGeometry(0.13, 0.05, 0.22, 20, 1, true), std('#ffcc2a', 0.22, { metalness: 0.95, side: THREE.DoubleSide }), 0, 0.28, 0); put(trophy, new THREE.CylinderGeometry(0.03, 0.03, 0.14, 10), gold, 0, 0.1, 0); put(trophy, new THREE.CylinderGeometry(0.1, 0.12, 0.05, 16), gold, 0, 0.02, 0);
  for (const s of [-1, 1]) put(trophy, new THREE.TorusGeometry(0.06, 0.012, 8, 16, Math.PI), gold, s * 0.14, 0.3, 0).rotation.z = s * -Math.PI / 2;
  put(trophy, new THREE.IcosahedronGeometry(0.05, 1), gold, 0, 0.45, 0);
  trophy.visible = false;

  // A big alarm clock for the 3 a.m. beat.
  const clock = new THREE.Group(); root.add(clock);
  put(clock, new THREE.CylinderGeometry(0.28, 0.28, 0.14, 32).rotateX(Math.PI / 2), std('#e8403a', 0.35), 0, 0, 0);
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.235, 40), new THREE.MeshStandardMaterial({ map: (() => { const t = canvasTexture(256, 256, (g, w, h) => { g.fillStyle = '#fffbea'; g.fillRect(0, 0, w, h); g.fillStyle = '#222'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.beginPath(); g.arc(w / 2 + Math.sin(a) * w * 0.4, h / 2 - Math.cos(a) * h * 0.4, k % 3 ? 4 : 8, 0, TAU); g.fill(); } g.strokeStyle = '#222'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 - 0.0, h / 2 - h * 0.2); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 0.0, h / 2 - h * 0.34); g.stroke(); }); t.colorSpace = THREE.SRGBColorSpace; return t; })(), roughness: 0.4 })); face.position.z = 0.075; clock.add(face);
  // At 3:00 the hour hand points at 3 and the minute hand at 12: redraw hands as meshes.
  const hHand = put(clock, new THREE.BoxGeometry(0.17, 0.025, 0.01), std('#111'), 0.085, 0, 0.082, false);
  const mHand = put(clock, new THREE.BoxGeometry(0.025, 0.24, 0.01), std('#111'), 0, 0.12, 0.084, false);
  for (const s of [-1, 1]) put(clock, new THREE.SphereGeometry(0.07, 14, 10), std('#ffd23a', 0.3, { metalness: 0.7 }), s * 0.2, 0.26, 0, false);
  clock.visible = false;

  return { root, kevinH, bobH, hedge: hed, table, cakeA, cakeB, launcher, rocket, rocketFlame, sparks, easel, tick, speaker, led, dial, rings, notes, kSign, trophy, clock };
}

/** Binoculars: two tubes. Held up to the eyes by `p.arm`. */
export function binoculars() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) { put(g, new THREE.CylinderGeometry(0.035, 0.04, 0.14, 12).rotateX(Math.PI / 2), std('#1d1f24', 0.4), s * 0.04, 0, 0, false); put(g, new THREE.CylinderGeometry(0.043, 0.043, 0.02, 12).rotateX(Math.PI / 2), std('#3a6ab8', 0.2, { metalness: 0.6 }), s * 0.04, 0, 0.075, false); }
  put(g, new THREE.BoxGeometry(0.05, 0.03, 0.06), std('#1d1f24'), 0, 0, 0, false);
  return g;
}
/** A camera with a huge lens. */
export function bigCamera() {
  const g = new THREE.Group();
  put(g, rbox(0.16, 0.12, 0.1, 0.02), std('#222', 0.4), 0, 0, 0, false);
  put(g, new THREE.CylinderGeometry(0.06, 0.07, 0.34, 16).rotateX(Math.PI / 2), std('#1a1a1c', 0.35), 0, 0, 0.2, false);
  put(g, new THREE.CylinderGeometry(0.075, 0.075, 0.05, 16).rotateX(Math.PI / 2), std('#c9ccd2', 0.3, { metalness: 0.8 }), 0, 0, 0.38, false);
  return g;
}
