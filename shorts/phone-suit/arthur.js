/*
 * Arthur, the real-man engineer of Watch It Change (@watchitchange): early 30s, slightly rumpled,
 * deadpan sincere. Thick black-rimmed glasses, untucked shirt, suspenders, giant wristwatch. Built
 * for Video 5 ("phone-charging suit"). Rig matches Bodge's (bodge.js): body, head, arms[{shoulder,
 * elbow, sx}], legs, plus face(mood), blink(p), look(x, y), glasses(p), shrug(t, a).
 * Units: ~0.62 tall to top of head, same as Bodge.
 */
import * as THREE from 'three';
import { add, metal, plastic, tex } from './real.js';

const SKIN = '#e8c89a', HAIR = '#2b2a28', SHIRT = '#ffffff', SUSPENDERS = '#1a3a5a', BELT = '#4a3a2a', WATCH = '#b0a890', INK = '#1d1410', GLASS = '#8fb4c8';

const soft = (color, rough = 0.75) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') });
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14).translate(0, -(len / 2 + r) + r, 0);

export function buildArthur() {
  const man = new THREE.Group();
  const body = group(man, 0, 0.33, 0);
  const head = group(body, 0, 0.28, 0);

  const faceMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 32), soft(SKIN));
  faceMesh.position.set(0, 0.06, 0.08);
  head.add(faceMesh);

  const eyes = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 16), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
    e.position.set(sx * 0.035, 0.075, 0.105);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), new THREE.MeshBasicMaterial({ color: INK }));
    pupil.position.set(0, 0, 0.036);
    e.add(pupil);
    head.add(e);
    eyes.push({ mesh: e, pupil, sx });
  }
  function look(x = 0, y = 0) {
    eyes.forEach(({ mesh, pupil, sx }) => {
      mesh.position.x = sx * 0.035 + x * 0.008;
      mesh.position.y = 0.075 + y * 0.008;
      pupil.position.set(x * 0.01, y * 0.01, 0.036);
    });
  }

  const brows = [];
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.01), new THREE.MeshBasicMaterial({ color: HAIR }));
    b.position.set(sx * 0.03, 0.105, 0.11);
    b.userData = { sx };
    head.add(b);
    brows.push(b);
  }

  const mouthGeom = new THREE.TorusGeometry(0.022, 0.008, 8, 16, Math.PI);
  const mouths = {};
  for (const [k, rot] of Object.entries({ smile: new THREE.Euler(0, 0, 0), oh: new THREE.Euler(Math.PI / 2, 0, 0), flat: new THREE.Euler(0, 0, 0.15), grin: new THREE.Euler(0, 0, -0.1), shrug: new THREE.Euler(0, 0, 0) })) {
    const m = new THREE.Mesh(mouthGeom, new THREE.MeshBasicMaterial({ color: '#8a5a4a' }));
    m.position.set(0, 0.04, 0.108);
    m.rotation.copy(rot);
    m.visible = k === 'smile';
    head.add(m);
    mouths[k] = m;
  }
  let currentMood = 'smile';
  function face(mood = 'smile') {
    currentMood = mood;
    const m = mood === 'angry' ? 'flat' : mood === 'smug' ? 'grin' : mood === 'shout' ? 'oh' : mood;
    for (const [k, o] of Object.entries(mouths)) o.visible = k === m;
    brows.forEach((b) => {
      const sx = b.userData.sx;
      const cross = mood === 'angry' || mood === 'shout';
      b.position.y = mood === 'oh' ? 0.118 : cross ? 0.095 : mood === 'flat' ? 0.098 : 0.105;
      b.rotation.z = cross ? sx * 0.5 : mood === 'oh' ? -sx * 0.25 : mood === 'flat' ? 0 : -sx * 0.12;
    });
    eyes.forEach(({ mesh }) => mesh.scale.setScalar(mood === 'oh' ? 0.75 : 1));
  }

  const glassesFrame = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 16), soft('#1a1a1a', 0.1));
  glassesFrame.rotation.x = Math.PI / 2;
  glassesFrame.position.set(0, 0.078, 0.105);
  const leftLens = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), soft(GLASS, 0.05));
  leftLens.position.set(-0.042, 0, 0.002);
  const rightLens = new THREE.Mesh(new THREE.SphereGeometry(0.042, 16, 16), soft(GLASS, 0.05));
  rightLens.position.set(0.042, 0, 0.002);
  glassesFrame.add(leftLens, rightLens);
  head.add(glassesFrame);
  function glassesDown(p) {
    glassesFrame.rotation.x = -Math.PI / 2 + p * 0.45;
    glassesFrame.position.set(0, 0.078 - p * 0.03, 0.105 + p * 0.01);
  }

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.125, 32, 32), soft(HAIR));
  hair.position.set(0, 0.14, 0.05);
  hair.scale.set(1, 0.85, 1);
  head.add(hair);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.22, 8, 16), soft(SHIRT));
  torso.position.set(0, 0.18, 0);
  torso.rotation.x = Math.PI / 2;
  body.add(torso);

  const suspenders = new THREE.Group();
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), soft(SUSPENDERS));
    s.position.set(sx * 0.035, 0.14, 0);
    s.rotation.z = sx * 0.1;
    suspenders.add(s);
  }
  body.add(suspenders);

  const beltMesh = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.012, 8, 16), soft(BELT));
  beltMesh.rotation.x = Math.PI / 2;
  beltMesh.position.set(0, 0.03, 0.02);
  body.add(beltMesh);
  const watch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.015), soft(WATCH));
  watch.position.set(0.11, 0.02, 0.005);
  body.add(watch);

  const arms = [];
  for (const sx of [-1, 1]) {
    const shoulder = group(body, sx * 0.095, 0.16, 0);
    const upper = new THREE.Mesh(limb(0.022, 0.18), soft(SHIRT));
    upper.position.set(0, -0.09, 0);
    shoulder.add(upper);
    const elbow = group(upper, 0, -0.18, 0);
    const lower = new THREE.Mesh(limb(0.019, 0.16), soft(SHIRT));
    lower.position.set(0, -0.08, 0);
    elbow.add(lower);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 12), soft(SKIN));
    hand.position.set(0, -0.16, 0);
    lower.add(hand);
    arms.push({ shoulder, elbow, sx, hand });
    shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0);
  }
  function arm(i, targetZ, targetX, speed) {
    const { shoulder, elbow } = arms[i];
    shoulder.rotation.z = targetZ * speed;
    elbow.rotation.z = targetX * speed;
  }

  const legs = [];
  for (const sx of [-1, 1]) {
    const hip = group(body, sx * 0.045, -0.04, 0);
    const leg = new THREE.Mesh(limb(0.026, 0.22), soft(SHIRT));
    leg.position.set(0, -0.11, 0);
    hip.add(leg);
    legs.push({ hip, leg });
    hip.rotation.set(0, 0, 0); leg.rotation.set(0, 0, 0);
  }

  function shrug(t, a = 0.4) {
    arms.forEach(({ shoulder, elbow, sx }) => {
      const sway = a < 0 ? -0.2 : Math.sin(t * 6) * 0.18 * Math.abs(a);
      shoulder.rotation.z = sx * (0.6 + sway);
      shoulder.rotation.x = -0.3 * a;
      elbow.rotation.z = sx * 0.4 * a;
    });
  }

  function blink(p) { /* eyelids kept simple */ }
  function tongueOut(p, reach = 1) { /* no-op for Arthur */ }

  function shock(p) {
    face(p >= 0.5 ? 'oh' : 'smile');
    if (p > 0) arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.z = sx * 2.3 * p; shoulder.rotation.x = -0.4 * p; elbow.rotation.z = sx * 0.6 * p; });
  }
  function angry(p) { if (p > 0.3) face('angry'); }
  function rest() {
    body.position.set(0, 0.15, 0); body.rotation.set(0, 0, 0);
    head.rotation.set(0, 0, 0); head.position.set(0, 0.33, 0.08);
    legs.forEach((l) => l.hip.rotation.set(0, 0, 0));
    arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
    face('smile'); look(0, 0); glassesDown(0); tongueOut(0); shrug(0, 0.4);
  }

  man.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  rest();
  return Object.assign(man, { body, head, arms, legs, face, blink, look, glasses: glassesDown, tongue: tongueOut, shrug, shock, angry, rest, dance() {} });
}
