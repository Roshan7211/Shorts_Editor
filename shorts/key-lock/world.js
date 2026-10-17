/*
 * Where the lock is looked at: a locksmith's bench at night. A board of key
 * blanks on the wall behind, a lamp hung over it, a worn wooden top with a
 * few keys and loose pins left on it, and the lock itself held up on a stand.
 *
 * The lock's axis is at y = 0, as in lock.js; the bench top is BENCH below it
 * and the wall WALL behind it. It is all kept darker and bluer than the lock,
 * and the lens throws it out of focus, so it is a place and not a distraction.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, glowTexture, rng } from './common3d.js';
import { BODY, MAT, buildKey } from './lock.js';

export const BENCH = -3.4, WALL = -8.5;

function planks() {
  const rand = rng(41);
  const tex = canvasTexture(1024, 1024, (g, w, h) => {
    const boards = 5;
    for (let b = 0; b < boards; b++) {
      const y = (b * h) / boards, tone = 96 + rand() * 30;
      g.fillStyle = `rgb(${tone + 34},${tone * 0.66 + 10},${tone * 0.36})`;
      g.fillRect(0, y, w, h / boards);
      for (let i = 0; i < 70; i++) {
        g.strokeStyle = `rgba(${rand() < 0.6 ? '50,24,8' : '255,214,160'},${0.05 + rand() * 0.13})`;
        g.lineWidth = 0.6 + rand() * 2.2;
        const gy = y + rand() * (h / boards);
        g.beginPath();
        g.moveTo(0, gy);
        g.bezierCurveTo(w * 0.3, gy + (rand() - 0.5) * 14, w * 0.7, gy + (rand() - 0.5) * 14, w, gy + (rand() - 0.5) * 8);
        g.stroke();
      }
      g.fillStyle = 'rgba(20,8,2,.7)';
      g.fillRect(0, y, w, 5);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 4);
  tex.anisotropy = 8;
  return tex;
}

/** Pegboard: hardboard drilled in a grid, painted. */
function pegboard() {
  const rand = rng(12);
  const tex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#1b2656';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '0,0,30'},${rand() * 0.04})`; g.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 2 + rand() * 4); }
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      const cx = x * 64 + 32, cy = y * 64 + 32;
      g.fillStyle = '#070a22';
      g.beginPath(); g.arc(cx, cy, 9, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(150,175,255,.25)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy + 1, 9, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 11);
  tex.anisotropy = 8;
  return tex;
}

/** The bench. `stand` is what holds the lock up, to be put away with it; `drift` moves the dust in the lamplight. */
export function buildWorkshop() {
  const world = new THREE.Group(), stand = new THREE.Group();
  const put = (mesh, x, y, z, to = world) => { mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; to.add(mesh); return mesh; };
  const wood = new THREE.MeshPhysicalMaterial({ map: planks(), color: '#b3a391', roughness: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3a2413', roughness: 0.7 });

  put(new THREE.Mesh(new THREE.BoxGeometry(140, 1.2, 64), wood), 0, BENCH - 0.6, WALL + 32);
  put(new THREE.Mesh(new THREE.PlaneGeometry(140, 44), new THREE.MeshStandardMaterial({ map: pegboard(), roughness: 0.9 })), 0, BENCH + 22, WALL);
  // A rail along the back of the bench, and a shelf of parts boxes high on the wall.
  put(new THREE.Mesh(new RoundedBoxGeometry(140, 1.0, 0.5, 2, 0.08), dark), 0, BENCH + 0.5, WALL + 0.25);
  put(new THREE.Mesh(new RoundedBoxGeometry(140, 0.4, 2.6, 2, 0.08), dark), 0, 14.2, WALL + 1.3);
  const rand = rng(2026);
  const BOXES = ['#c9503c', '#d9a23a', '#3e8f7a', '#4a6fd0', '#b8b2a4', '#7a55c8'];
  for (let x = -40; x < 40;) {
    const w = 1.6 + rand() * 1.6, h = 1.3 + rand() * 1.5;
    put(new THREE.Mesh(new RoundedBoxGeometry(w, h, 1.8, 2, 0.1), new THREE.MeshStandardMaterial({ color: BOXES[Math.floor(rand() * BOXES.length)], roughness: 0.6 })), x + w / 2, 14.4 + h / 2, WALL + 1.3);
    x += w + 0.25 + rand() * 0.9;
  }

  // The board of blanks: a peg, a ring, a key hanging from it, row on row.
  const HEADS = ['#d8553f', '#e2b23c', '#2fae82', '#3f7fe0', '#e8e4da', '#9a6fe6', '#e58a3a', '#c9a24a'];
  const spots = [];
  for (let row = 0; row < 5; row++) for (let x = -31 + (row % 2) * 1.05; x <= 31; x += 2.1) spots.push({ x: x + (rand() - 0.5) * 0.2, y: 0.2 + row * 2.75, lean: (rand() - 0.5) * 0.22, tone: Math.floor(rand() * HEADS.length) });
  const head = new THREE.Shape();
  head.absarc(0, 0, 0.62, 0, Math.PI * 2, false);
  const eye = new THREE.Path();
  eye.absarc(0, 0.2, 0.17, 0, Math.PI * 2, true);
  head.holes.push(eye);
  const parts = [
    [new THREE.ExtrudeGeometry(head, { depth: 0.1, bevelEnabled: false, curveSegments: 20 }), new THREE.MeshStandardMaterial({ color: '#8e8e8e', roughness: 0.55 }), true],
    [new THREE.BoxGeometry(0.34, 1.75, 0.07).translate(0, -1.35, 0.05), new THREE.MeshStandardMaterial({ color: '#8f97a6', metalness: 0.8, roughness: 0.45 }), false],
    [new THREE.CylinderGeometry(0.05, 0.05, 0.55, 10).rotateX(Math.PI / 2).translate(0, 0.28, 0.1), new THREE.MeshStandardMaterial({ color: '#aeb6c4', metalness: 0.9, roughness: 0.3 }), false],
  ];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1), AT = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), tone = new THREE.Color();
  for (const [geometry, material, tinted] of parts) {
    const mesh = new THREE.InstancedMesh(geometry, material, spots.length);
    spots.forEach((s, k) => {
      mesh.setMatrixAt(k, M.compose(AT.set(s.x, BENCH + 6.2 + s.y, WALL + 0.32), Q.setFromAxisAngle(Z, tinted || geometry.type === 'BoxGeometry' ? s.lean : 0), S));
      if (tinted) mesh.setColorAt(k, tone.set(HEADS[s.tone]));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    world.add(mesh);
  }

  // The lamp over the bench: an enamel shade, its bulb, and the pool of light it throws on the board.
  const lamp = new THREE.Group();
  lamp.position.set(-4.2, 9.4, -4.6);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.5, 40, 1, true), new THREE.MeshStandardMaterial({ color: '#1d6a55', roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide }));
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 20, 8), dark);
  cord.position.y = 10.7;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.6, 1.5), toneMapped: false }));
  bulb.position.y = -0.55;
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffc27a', transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.position.y = -0.6;
  glow.scale.set(9, 9, 1);
  const warm = new THREE.PointLight('#ffb866', 95, 46, 1.7);
  warm.position.y = -1.2;
  lamp.add(shade, cord, bulb, glow, warm);
  world.add(lamp);

  // Left on the bench: a few cut keys, loose pins and springs, a brass dish.
  const flat = (key, x, z, turn) => { key.rotation.set(-Math.PI / 2, 0, turn); key.position.set(x, BENCH + 0.08, z); world.add(key); };
  flat(buildKey([1, 3, 0, 4, 2], '#e2b23c'), -11.5, -4.6, 0.5);
  flat(buildKey([5, 2, 4, 1, 3], '#3f7fe0'), 11.8, -4.2, 2.5);
  put(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.0, 0.34, 40), MAT.brass), -8.2, BENCH + 0.17, -1.2);
  for (let k = 0; k < 16; k++) {
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5 + rand() * 0.7, 16), k % 2 ? MAT.lower : MAT.upper);
    pin.rotation.set(Math.PI / 2, 0, rand() * Math.PI);
    // The loose ones lie out to the sides: the middle of the bench is where the captions and the key are read.
    put(pin, k < 7 ? -8.2 + (rand() - 0.5) * 1.3 : (k % 2 ? 1 : -1) * (7 + rand() * 6), BENCH + (k < 7 ? 0.5 : 0.2), k < 7 ? -1.2 + (rand() - 0.5) * 1.3 : -5 + rand() * 5);
  }

  // The stand: a turned post on a block, with a cradle under the lock's case.
  put(new THREE.Mesh(new RoundedBoxGeometry(3.6, 0.5, 2.2, 3, 0.1), dark), 0, BENCH + 0.25, -0.55, stand);
  put(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, -BODY - BENCH - 0.5, 24), MAT.spring), 0, (BENCH + 0.5 - BODY) / 2, -0.55, stand);
  put(new THREE.Mesh(new RoundedBoxGeometry(2.2, 0.22, 1.2, 3, 0.06), MAT.spring), 0, -BODY - 0.08, -0.6, stand);

  // Dust in the lamplight, between the lock and the wall.
  const motes = [];
  const mote = glowTexture();
  for (let k = 0; k < 46; k++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mote, color: '#ffd9a8', transparent: true, opacity: 0.1 + rand() * 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
    const size = 0.1 + rand() * 0.26;
    sprite.scale.set(size, size, 1);
    motes.push({ sprite, x: (rand() - 0.5) * 22, y: rand() * 20, z: -1.5 - rand() * 5.5, rise: 0.1 + rand() * 0.25, sway: rand() * 6.28 });
    world.add(sprite);
  }
  const drift = (t) => motes.forEach((m) => m.sprite.position.set(m.x + Math.sin(t * 0.5 + m.sway) * 0.4, BENCH + 0.5 + ((m.y + t * m.rise) % 20), m.z));
  return { world, stand, drift, unfocused: [glow, ...motes.map((m) => m.sprite)] };
}
