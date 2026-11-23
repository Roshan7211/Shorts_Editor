/*
 * The London Eye, as a toy in the Wobbly Bridge's London (a person is about 0.65 tall): the wheel itself, which can
 * lie flat on its platforms in the river or stand on its A-frame, its 32 numbered capsules, the boarding platform,
 * the barges that brought it up the Thames, the night of its opening (fireworks, a laser, Concorde).
 *
 * Westminster (westminster.js, from the Big Ben Short) is the far bank: the Elizabeth Tower at the origin, the river
 * from z = 6 to z = 118, the wheel's own South Bank from z = 120.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, rng } from './common3d.js';

const TAU = Math.PI * 2;
/** The wheel: its radius, where the bottom of its rim is hinged (the lift turns it about this), its turn. */
export const R = 24, HINGE = new THREE.Vector3(40, 2.2, 119.5), YAW = 0.32;
/** The river's surface, and the boarding platform at the foot of the wheel. */
export const WATER_Y = -2.4;

const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
export const glowMap = () => canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
/** A rod from a to b. */
function rod(parent, a, b, r, mat, sides = 6) {
  const d = b.clone().sub(a), m = put(parent, new THREE.CylinderGeometry(r, r, 1, sides), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}

/** One capsule: a glass egg on a steel ring, a bench inside, its number on a plate. */
function capsule(number) {
  const g = new THREE.Group();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#a9cde0', roughness: 0.1, metalness: 0, clearcoat: 0.4, transparent: true, opacity: 0.5, depthWrite: false, envMapIntensity: 0.5 });
  const shell = put(g, new THREE.CapsuleGeometry(0.85, 1.5, 8, 20).rotateZ(Math.PI / 2), glass);
  shell.scale.set(1, 0.9, 0.9); shell.castShadow = false;
  const steel = toy('#c9ced3', { metalness: 0.7, roughness: 0.3 });
  for (const x of [-0.95, 0, 0.95]) put(g, new THREE.TorusGeometry(0.78, 0.04, 6, 24).rotateY(Math.PI / 2), steel, x, 0, 0).scale.set(1, 0.92, 0.92);
  put(g, new THREE.BoxGeometry(3.0, 0.1, 1.3), steel, 0, -0.68, 0);
  put(g, new THREE.BoxGeometry(1.2, 0.18, 0.4), toy('#6a7480'), 0, -0.48, 0);
  const plate = canvasTexture(128, 96, (c, w, h) => { c.fillStyle = '#1d3557'; c.beginPath(); c.roundRect(0, 0, w, h, 12); c.fill(); c.fillStyle = '#ffffff'; c.font = '800 66px "Montserrat", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(number), w / 2, h / 2 + 4); });
  for (const s of [-1, 1]) { const p = put(g, new THREE.PlaneGeometry(0.5, 0.38), new THREE.MeshBasicMaterial({ map: plate }), 0, 0.42, s * 0.8); p.rotation.y = s > 0 ? 0 : Math.PI; p.castShadow = false; }
  return g;
}

/**
 * The London Eye. `lift(up)` stands it up from flat on the river (0) to upright (1) about the hinge at the foot of
 * its rim; `turn(a)` turns the rim (radians); `capsules(on)` hangs the capsules. The A-frame and the backstay cables
 * follow the hub. Its capsules are numbered 1 to 33 with no 13.
 */
export function buildEye() {
  const g = new THREE.Group();
  const white = toy('#e9e5dc', { roughness: 0.6, metalness: 0 });   // matte off-white: a pure glossy white wheel reads as glow
  const cable = toy('#cfd6dc', { metalness: 0.6, roughness: 0.35 });
  // Not `pivot`: three.js gives every object a `pivot` of its own, and a Group stored there breaks its matrix.
  const hinge = new THREE.Group(); hinge.position.copy(HINGE); hinge.rotation.order = 'YXZ'; hinge.rotation.y = YAW; g.add(hinge);
  const wheel = new THREE.Group(); wheel.position.y = R; hinge.add(wheel);
  const rim = new THREE.Group(); wheel.add(rim);
  // The rim: a triangular truss, three rings tied with diagonals.
  put(rim, new THREE.TorusGeometry(R, 0.28, 8, 128), white, 0, 0, 0.75);
  put(rim, new THREE.TorusGeometry(R, 0.28, 8, 128), white, 0, 0, -0.75);
  put(rim, new THREE.TorusGeometry(R - 1.3, 0.22, 8, 128), white, 0, 0, 0);
  for (let k = 0; k < 128; k++) {
    const a = (k / 128) * TAU, b = ((k + 1) / 128) * TAU;
    const o = (ang, r, z) => new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, z);
    rod(rim, o(a, R, 0.75), o(b, R - 1.3, 0), 0.06, white, 4);
    rod(rim, o(a, R, -0.75), o(b, R - 1.3, 0), 0.06, white, 4);
  }
  // Spokes: thin cables from the hub's two ends to the rim, crossing.
  for (let k = 0; k < 64; k++) {
    const a = (k / 64) * TAU, end = new THREE.Vector3(Math.cos(a) * (R - 1.3), Math.sin(a) * (R - 1.3), 0);
    rod(rim, new THREE.Vector3(0, 0, k % 2 ? 2.2 : -2.2), end, 0.04, cable, 4).castShadow = false;
  }
  // The hub and spindle.
  put(wheel, new THREE.CylinderGeometry(1.4, 1.4, 4.8, 24).rotateX(Math.PI / 2), white);
  put(wheel, new THREE.CylinderGeometry(0.6, 0.6, 7, 16).rotateX(Math.PI / 2), toy('#9aa3ab', { metalness: 0.7 }));
  // Capsules, numbered 1 to 33 with no 13, on arms outside the rim.
  const numbers = Array.from({ length: 33 }, (_, i) => i + 1).filter((n) => n !== 13);
  const pods = numbers.map((n, k) => { const c = capsule(n); c.userData = { a: -Math.PI / 2 + (k / 32) * TAU, n }; wheel.add(c); return c; });
  // The A-frame on the bank side: two legs from the ground to the spindle; and the backstays.
  const legs = [-1, 1].map(() => put(g, new THREE.CylinderGeometry(0.55, 0.75, 1, 12), white));
  const stays = [-1, 1].map(() => put(g, new THREE.CylinderGeometry(0.07, 0.07, 1, 6), cable));
  const feet = [-1, 1].map((s) => new THREE.Vector3(HINGE.x + s * 9, 0, HINGE.z + 15).sub(HINGE).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW).add(HINGE).setY(0));
  const anchors = [-1, 1].map((s) => new THREE.Vector3(HINGE.x + s * 4, 0, HINGE.z + 36).sub(HINGE).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW).add(HINGE).setY(0));
  for (const f of [...feet, ...anchors]) put(g, new THREE.BoxGeometry(2.2, 0.8, 2.2), toy('#a7a49c'), f.x, 0.4, f.z);
  const hub = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const between = (m, a, b) => { const d = b.clone().sub(a); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(1, d.length(), 1); m.quaternion.setFromUnitVectors(up, d.normalize()); };
  let turned = 0;
  function place() {
    g.updateMatrixWorld(true);
    wheel.getWorldPosition(hub);
    // Both legs of the A meet at the back end of the spindle, on the bank side.
    const back = new THREE.Vector3(0, 0, 3.4).applyMatrix4(wheel.matrixWorld);
    legs.forEach((l, k) => between(l, feet[k], back));
    stays.forEach((c, k) => between(c, anchors[k], back));
    // Each capsule stays level, whichever way the rim has turned and however far the wheel is up.
    const level = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(wheel.matrixWorld)).invert();
    pods.forEach((c) => { const a = c.userData.a + turned; c.position.set(Math.cos(a) * (R + 1.1), Math.sin(a) * (R + 1.1), 0); c.quaternion.copy(level).multiply(new THREE.Quaternion().setFromAxisAngle(up, YAW)); });
  }
  place();
  return Object.assign(g, {
    hinge, wheel, rim, pods, legs, stays,
    lift(p) { hinge.rotation.x = -(Math.PI / 2) * (1 - p); legs.forEach((l) => { l.visible = p > 0.6; }); place(); },
    turn(a) { turned = a; rim.rotation.z = a; place(); },
    capsules(on) { pods.forEach((c) => { c.visible = on; }); },
    /** Lit up at night: the white steel glows a soft blue. */
    glow(k) { white.emissive.set('#8fb8ff'); white.emissiveIntensity = k; },
    /** How many of the rim's 128 sections are built yet (0..1), for the assembly. */
    build(p) { const n = Math.floor(p * 128); rim.children.forEach((m, k) => { m.visible = k < 3 ? p > 0.98 : k < 259 ? (k - 3) < n * 2 : p > 0.98; }); },
    hubAt: () => { g.updateMatrixWorld(true); return wheel.getWorldPosition(new THREE.Vector3()); },
    podAt: (k) => { g.updateMatrixWorld(true); return pods[k].getWorldPosition(new THREE.Vector3()); },
  });
}

/** The piled platforms in the river the wheel was laid on: decks on piles, a grid under the flat wheel. */
export function buildPlatforms() {
  const g = new THREE.Group();
  const deck = toy('#7d6a52', { roughness: 0.9 }), pile = toy('#55504a', { roughness: 0.8 });
  const flat = (x, z) => new THREE.Vector3(x, 0, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW);
  for (const [x, z] of [[-16, -8], [16, -8], [-20, -22], [20, -22], [-16, -38], [16, -38], [0, -45], [0, -4], [-8, -24], [8, -24]]) {
    const p = flat(x, z).add(new THREE.Vector3(HINGE.x, 0, HINGE.z));
    put(g, new THREE.BoxGeometry(6, 0.4, 6), deck, p.x, HINGE.y - 1.0, p.z).rotation.y = YAW;
    for (const [dx, dz] of [[-2.4, -2.4], [2.4, -2.4], [-2.4, 2.4], [2.4, 2.4]]) { const q = flat(dx, dz); put(g, new THREE.CylinderGeometry(0.25, 0.25, HINGE.y - WATER_Y + 1, 8), pile, p.x + q.x, (HINGE.y + WATER_Y) / 2 - 1, p.z + q.z); }
  }
  return g;
}

/** A barge with a white section of rim on it, for floating the wheel up the Thames. */
export function buildBarge() {
  const g = new THREE.Group();
  put(g, new RoundedBoxGeometry(14, 1.4, 4.4, 3, 0.3), toy('#3c4650', { roughness: 0.7 }), 0, 0, 0);
  put(g, new THREE.BoxGeometry(13, 0.1, 3.8), toy('#6b5a46'), 0, 0.72, 0);
  const white = toy('#e9e5dc', { roughness: 0.6, metalness: 0 });   // matte off-white: a pure glossy white wheel reads as glow
  const arc = put(g, new THREE.TorusGeometry(R, 0.28, 8, 32, 0.5), white, -R * Math.cos(0.25) + 0.5, 1.2, 0);
  arc.rotation.set(Math.PI / 2, 0, -0.25);
  const arc2 = put(g, new THREE.TorusGeometry(R, 0.28, 8, 32, 0.5), white, -R * Math.cos(0.25) + 0.5, 1.2, 1.4);
  arc2.rotation.set(Math.PI / 2, 0, -0.25);
  for (let k = 0; k < 8; k++) put(g, new THREE.BoxGeometry(0.1, 0.1, 1.4), white, -5.5 + k * 1.6, 1.2, 0.7);
  put(g, new THREE.BoxGeometry(2, 2, 2.6), toy('#d9dde1'), 6, 1.7, 0);
  put(g, new THREE.BoxGeometry(1.6, 0.5, 2.2), toy('#2a3440', { roughness: 0.2 }), 6, 2.2, 0);
  return g;
}

/** The boarding platform at the foot of the wheel, a rope barrier, and a little queue. */
export function buildPlatform() {
  const g = new THREE.Group();
  // Right alongside the capsules, at their floor's height, so people step straight in.
  const p = new THREE.Vector3(0, 0, 1.95).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW).add(new THREE.Vector3(HINGE.x, 0, HINGE.z));
  const deck = put(g, new THREE.BoxGeometry(14, 0.42, 2.4), toy('#b9bec4', { metalness: 0.3 }), p.x, 0.21, p.z);
  deck.rotation.y = YAW;
  // The rope barrier, for the night nobody could ride it.
  const rope = new THREE.Group(); rope.position.copy(p).add(new THREE.Vector3(0, 0.42, 0.6).applyAxisAngle(new THREE.Vector3(0, 1, 0), YAW)); rope.rotation.y = YAW; g.add(rope);
  const brass = toy('#d9a83c', { metalness: 0.9, roughness: 0.25 });
  for (const x of [-2.5, 0, 2.5]) { put(rope, new THREE.CylinderGeometry(0.06, 0.12, 0.9, 12), brass, x, 0.45, 0); put(rope, new THREE.SphereGeometry(0.09, 10, 8), brass, x, 0.92, 0); }
  for (const x of [-1.25, 1.25]) { const r = put(rope, new THREE.TorusGeometry(1.25, 0.04, 6, 20, Math.PI), toy('#b3122e'), x, 0.85, 0); r.rotation.z = Math.PI; r.scale.y = 0.18; }
  return Object.assign(g, { rope, at: p });
}

/** Fireworks over the river: bursts of sparks that open, fall and fade. `show(t, on)` plays them. */
export function buildFireworks(centre) {
  const g = new THREE.Group(), rand = rng(2000), map = glowMap();
  const colours = ['#ff4d6d', '#ffd23f', '#4cc9f0', '#80ffdb', '#ffffff', '#c77dff'];
  const bursts = Array.from({ length: 7 }, (_, b) => {
    const at = new THREE.Vector3(centre.x + (rand() - 0.5) * 70, 30 + rand() * 25, centre.z + (rand() - 0.5) * 30);
    const colour = colours[b % colours.length], ph = rand();
    const sparks = Array.from({ length: 40 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color: colour, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(); s.userData.dir = dir; g.add(s); return s; });
    const light = new THREE.PointLight(colour, 0, 120, 1.2); light.position.copy(at); g.add(light);
    return { at, ph, sparks, light };
  });
  return Object.assign(g, {
    show(t, on) {
      bursts.forEach(({ at, ph, sparks, light }) => {
        const life = (t * 0.45 + ph) % 1;
        light.intensity = on ? 600 * Math.max(0, 1 - life * 3) : 0;
        sparks.forEach((s) => { s.visible = on; const r = 9 * Math.sqrt(life); s.position.copy(at).addScaledVector(s.userData.dir, r).add(new THREE.Vector3(0, -6 * life * life, 0)); s.scale.setScalar(1.1 * (1 - life) + 0.2); s.material.opacity = 1 - life; });
      });
    },
  });
}

/** Concorde: a white needle with a drooped nose and a delta wing, four engines under it. */
export function buildConcorde() {
  const g = new THREE.Group();
  const white = toy('#f4f6f8', { roughness: 0.3 });
  put(g, new THREE.CapsuleGeometry(0.7, 16, 8, 20).rotateZ(Math.PI / 2), white, 0, 0, 0);
  const nose = put(g, new THREE.ConeGeometry(0.7, 4, 16).rotateZ(-Math.PI / 2), white, 10.4, -0.2, 0); nose.rotation.z = -Math.PI / 2 - 0.08;
  const delta = new THREE.Shape([new THREE.Vector2(4, 0), new THREE.Vector2(-8, 7.5), new THREE.Vector2(-9, 7.5), new THREE.Vector2(-9, -7.5), new THREE.Vector2(-8, -7.5)]);
  const wing = put(g, new THREE.ExtrudeGeometry(delta, { depth: 0.25, bevelEnabled: false }).rotateX(Math.PI / 2), white, 0, -0.2, 0);
  void wing;
  put(g, new THREE.BoxGeometry(3.4, 4, 0.2), white, -7.8, 2, 0).rotation.z = -0.4;
  for (const s of [-1, 1]) put(g, new THREE.BoxGeometry(4, 0.6, 1.8), toy('#d4d8dc'), -5.5, -0.7, s * 3);
  for (const s of [-1, 1]) { const l = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap(), color: s > 0 ? '#3cff6a' : '#ff3c3c', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.position.set(-8.5, -0.2, s * 7.5); l.scale.setScalar(1.6); g.add(l); }
  return g;
}

/** A laser beam across the river: a thin green line, glowing. */
export function buildLaser(from, to) {
  const g = new THREE.Group();
  const d = to.clone().sub(from);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 8), new THREE.MeshBasicMaterial({ color: '#7dff7a', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
  const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), new THREE.MeshBasicMaterial({ color: '#2aff4a', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }));
  for (const m of [beam, glow]) { m.position.copy(from).addScaledVector(d, 0.5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); g.add(m); }
  return g;
}

/** The night sky: deep blue to near-black, with stars. */
export const nightSky = () => canvasTexture(64, 512, (c, w, h) => { const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#04081a'); gr.addColorStop(0.6, '#0d1838'); gr.addColorStop(1, '#25335c'); c.fillStyle = gr; c.fillRect(0, 0, w, h); const r = rng(7); for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`; c.fillRect(r() * w, r() * h * 0.7, 1, 1); } });
