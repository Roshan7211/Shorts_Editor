/*
 * The people on the bridge: toys, not people. A pill of a body in a bright
 * shirt, a round head with hair and two dots for eyes, legs and arms that
 * swing as they walk. They are drawn as instances, so there can be hundreds.
 *
 * Each walks a lane of the deck, one way or the other, at their own pace and
 * step. Their feet go where the deck goes, so when it sways they sway with it;
 * and they lean against it, and widen their stance, as anyone would. `dad` is
 * one of them made by hand, so he can dance.
 */
import * as THREE from 'three';
import { NORTH, SOUTH, WIDTH } from './london.js';
import { rng } from './common3d.js';

const TAU = Math.PI * 2;
const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c', '#f1faee', '#6c757d'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc', '#b33a1e'];

/** Where each part of a person hangs from, in their own space (facing +z): legs from the hips, arms from the shoulders. */
const HIP = 0.25, SHOULDER = 0.46, HEAD = 0.565;

function parts() {
  const leg = new THREE.CapsuleGeometry(0.033, 0.18, 4, 10).translate(0, -0.12, 0);
  const arm = new THREE.CapsuleGeometry(0.025, 0.15, 4, 8).translate(0, -0.1, 0);
  return {
    body: new THREE.CapsuleGeometry(0.082, 0.13, 6, 16),
    head: new THREE.SphereGeometry(0.072, 20, 14),
    hair: new THREE.SphereGeometry(0.077, 20, 10, 0, TAU, 0, Math.PI * 0.42).rotateX(-0.35),
    eye: new THREE.SphereGeometry(0.0115, 8, 6),
    // A hard hat: a dome and a short brim all round.
    hat: new THREE.LatheGeometry([new THREE.Vector2(0, 0.088), new THREE.Vector2(0.04, 0.083), new THREE.Vector2(0.068, 0.06), new THREE.Vector2(0.08, 0.02), new THREE.Vector2(0.096, 0.004), new THREE.Vector2(0.096, -0.004), new THREE.Vector2(0, -0.004)], 24),
    leg, arm,
  };
}

/**
 * The crowd. `count` people, each given a lane and a way to walk. Returns
 * {group, update(t, state)}: state is {s, on, wait, sync, phase}, where `s` is
 * the deck's sway now (as london.js `sway` takes it), `on` how many are on the
 * bridge, `wait` how many stand at its south end waiting to cross, `sync`
 * 0..1 how far their steps have fallen in with the sway, and `phase` the sway's
 * phase, for them to fall in with. `pins` holds some still, walking on the spot
 * ([{i, x, z, face}]), and nobody comes within `r` of any point in `clear`
 * ({x, z, r}, or a list of them): the camera, or the line it looks along.
 * `hivis` dresses them all in hi-vis and hard hats; `stomp` 0..1 makes them
 * march, high-stepping.
 */
export function buildCrowd(count = 380, sway) {
  const g = parts(), rand = rng(2000);
  const mat = () => new THREE.MeshStandardMaterial({ roughness: 0.55 });
  const sets = {
    body: new THREE.InstancedMesh(g.body, mat(), count), head: new THREE.InstancedMesh(g.head, mat(), count), hair: new THREE.InstancedMesh(g.hair, mat(), count),
    legL: new THREE.InstancedMesh(g.leg, new THREE.MeshStandardMaterial({ color: '#2f3a4a', roughness: 0.7 }), count), legR: new THREE.InstancedMesh(g.leg, new THREE.MeshStandardMaterial({ color: '#2f3a4a', roughness: 0.7 }), count),
    armL: new THREE.InstancedMesh(g.arm, mat(), count), armR: new THREE.InstancedMesh(g.arm, mat(), count),
    eyeL: new THREE.InstancedMesh(g.eye, new THREE.MeshBasicMaterial({ color: '#141414' }), count), eyeR: new THREE.InstancedMesh(g.eye, new THREE.MeshBasicMaterial({ color: '#141414' }), count),
    hat: new THREE.InstancedMesh(g.hat, new THREE.MeshStandardMaterial({ color: '#f7f7f2', roughness: 0.35 }), count),
  };
  const shirts = [], vests = [];
  const group = new THREE.Group();
  const people = [];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const dir = rand() < 0.5 ? 1 : -1;
    const p = {
      dir, lane: dir * (0.07 + rand() * 0.43), z0: NORTH + rand() * (SOUTH - NORTH), speed: 0.34 + rand() * 0.18,
      step: 1.75 + rand() * 0.3, phase: rand() * TAU, size: 0.9 + rand() * 0.2,
      // Where they stand waiting for it to open: in a loose crowd off the south end.
      wx: (rand() - 0.5) * 2.6, wz: SOUTH + 0.8 + rand() * 4.2, look: (rand() - 0.5) * 0.6,
    };
    people.push(p);
    const shirt = SHIRTS[Math.floor(rand() * SHIRTS.length)];
    shirts.push(shirt);
    vests.push(i % 3 ? '#ffd21f' : '#ff7a1a');
    sets.body.setColorAt(i, c.set(shirt));
    sets.armL.setColorAt(i, c.set(shirt));
    sets.armR.setColorAt(i, c.set(shirt));
    sets.head.setColorAt(i, c.set(SKIN[Math.floor(rand() * SKIN.length)]));
    sets.hair.setColorAt(i, c.set(HAIR[Math.floor(rand() * HAIR.length)]));
  }
  for (const m of Object.values(sets)) { m.castShadow = !m.geometry.parameters?.radius || m.geometry.parameters.radius > 0.02; m.receiveShadow = true; m.frustumCulled = false; group.add(m); }

  const root = new THREE.Matrix4(), part = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  const place = (set, i, x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
    part.compose(P.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), S.set(sx, sy, sz));
    sets[set].setMatrixAt(i, out.multiplyMatrices(root, part));
  };

  // Their own shirts, or (for the engineers' test) hi-vis and hard hats.
  let dressed = null;
  function dress(hivis) {
    if (dressed === hivis) return;
    dressed = hivis;
    people.forEach((_, i) => { for (const set of ['body', 'armL', 'armR']) sets[set].setColorAt(i, c.set(hivis ? vests[i] : shirts[i])); });
    for (const set of ['body', 'armL', 'armR']) sets[set].instanceColor.needsUpdate = true;
  }

  function update(t, { s = 0, on = count, wait = 0, sync = 0, phase = 0, pins = [], clear = null, hivis = false, stomp = 0 } = {}) {
    dress(hivis);
    people.forEach((p, i) => {
      const waiting = i < wait, walking = !waiting && i >= count - on;
      if (!waiting && !walking) { for (const set of Object.values(sets)) set.setMatrixAt(i, HIDE); return; }
      let x, z, face, stride, step;
      const pin = pins.find((q) => q.i === i);
      if (pin) {
        ({ x, z, face } = pin);
        step = (1 - sync) * (p.phase + TAU * p.step * t) + sync * (phase * 2 + (i % 2) * Math.PI);
        stride = 0.3;
      } else if (waiting) {
        // Shifting from foot to foot, looking up the bridge.
        x = p.wx; z = p.wz; face = Math.PI + p.look; stride = 0.08; step = p.phase + t * 3.2;
      } else {
        const span = SOUTH - NORTH - 1.2;
        z = NORTH + 0.6 + ((((p.z0 - NORTH + p.dir * p.speed * t) % span) + span) % span);
        face = p.dir > 0 ? 0 : Math.PI;
        // A step every half beat of the sway once they have fallen in with it.
        step = (1 - sync) * (p.phase + TAU * p.step * t) + sync * (phase * 2 + (p.dir > 0 ? 0 : Math.PI));
        stride = 0.5;
        x = p.lane;
      }
      if (!pin && clear && [clear].flat().some((c) => Math.hypot(x - c.x, z - c.z) < c.r)) { for (const set of Object.values(sets)) set.setMatrixAt(i, HIDE); return; }
      const deck = waiting ? 0 : sway(z) * s;
      // Leaning into the sway, feet set wider the further it goes.
      const lean = -deck * 0.9, wide = Math.min(0.35, Math.abs(deck) * 3);
      const bob = Math.abs(Math.sin(step)) * (0.012 + stomp * 0.03), side = Math.sin(step) * 0.012 * (1 + sync * 2);
      root.compose(P.set(x + deck + side, bob, z), q.setFromEuler(e.set(0, face, lean)), S.setScalar(p.size));
      const swing = Math.sin(step) * stride * (1 + stomp * 0.5);
      place('legL', i, -0.04, HIP, 0, swing, wide);
      place('legR', i, 0.04, HIP, 0, -swing, -wide);
      place('body', i, 0, 0.375, 0);
      place('armL', i, -0.1, SHOULDER, 0, -swing * 0.8, 0.12 + wide * 1.5);
      place('armR', i, 0.1, SHOULDER, 0, swing * 0.8, -0.12 - wide * 1.5);
      place('head', i, 0, HEAD, 0);
      place('hair', i, 0, HEAD + 0.004, -0.004);
      place('eyeL', i, -0.026, HEAD + 0.012, 0.064);
      place('eyeR', i, 0.026, HEAD + 0.012, 0.064);
      if (hivis) place('hat', i, 0, HEAD + 0.03, 0); else sets.hat.setMatrixAt(i, HIDE);
    });
    for (const set of Object.values(sets)) set.instanceMatrix.needsUpdate = true;
  }
  return { group, update, people };
}

/**
 * A dad, at a wedding, on a bridge. Made by hand, a little bigger than the
 * rest: a shirt that is losing to his middle, a red tie, glasses, not much
 * hair. `dance(t, energy)` moves him: hips, knees, and the arms that point.
 */
export function buildDad() {
  const dad = new THREE.Group(), body = new THREE.Group();
  const m = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
  const shirt = m('#9cc9f5'), skin = m('#f1c7a0'), trousers = m('#3b3f4a', { roughness: 0.75 }), black = m('#151515', { roughness: 0.3 });
  const mesh = (geo, mat, parent, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  const limb = (r, len, mat) => new THREE.CapsuleGeometry(r, len, 4, 12).translate(0, -(len / 2 + r) + r, 0);
  const legs = [-1, 1].map((sx) => { const hip = new THREE.Group(); hip.position.set(sx * 0.05, 0.27, 0); mesh(limb(0.038, 0.2, trousers), trousers, hip, 0, 0, 0); dad.add(hip); return hip; });
  body.position.y = 0.27;
  dad.add(body);
  const belly = mesh(new THREE.CapsuleGeometry(0.1, 0.12, 8, 20), shirt, body, 0, 0.13, 0);
  belly.scale.set(1.12, 1, 1.12);
  mesh(new THREE.BoxGeometry(0.03, 0.15, 0.012), m('#d62828'), body, 0, 0.17, 0.112).rotation.x = -0.12;
  mesh(new THREE.BoxGeometry(0.045, 0.03, 0.015), m('#d62828'), body, 0, 0.255, 0.1);
  const head = new THREE.Group();
  head.position.y = 0.34;
  body.add(head);
  mesh(new THREE.SphereGeometry(0.078, 24, 16), skin, head, 0, 0, 0);
  // What is left of his hair: a band round the back.
  mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 24, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(Math.PI * 0.375 + Math.PI), m('#8a6a4a'), head, 0, -0.01, -0.005);
  for (const sx of [-1, 1]) {
    mesh(new THREE.TorusGeometry(0.019, 0.004, 6, 16), black, head, sx * 0.028, 0.012, 0.074);
    mesh(new THREE.SphereGeometry(0.008, 8, 6), black, head, sx * 0.028, 0.012, 0.072);
  }
  mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), black, head, 0, 0.014, 0.077);
  // A grin, and the round mouth he makes when something goes wrong.
  const grin = mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 16, Math.PI), black, head, 0, -0.02, 0.07);
  grin.rotation.z = Math.PI;
  const oh = mesh(new THREE.TorusGeometry(0.014, 0.006, 8, 16), black, head, 0, -0.026, 0.072);
  oh.visible = false;
  const arms = [-1, 1].map((sx) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.12, 0.22, 0);
    mesh(limb(0.03, 0.11, shirt), shirt, shoulder, 0, 0, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.13;
    mesh(limb(0.026, 0.1, skin), skin, elbow, 0, 0, 0);
    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow, sx };
  });

  /** The moves: a hip sway on the beat, a bounce at the knees, and, at full energy, the finger pointed at the sky. */
  function dance(t, energy = 1) {
    const beat = t * Math.PI * 2 * 1.05;
    body.position.x = Math.sin(beat) * 0.03 * energy;
    body.rotation.z = Math.sin(beat) * 0.18 * energy;
    body.position.y = 0.27 - Math.abs(Math.sin(beat)) * 0.025 * energy;
    head.rotation.z = -Math.sin(beat) * 0.15 * energy;
    legs.forEach((hip, k) => { hip.rotation.z = (k ? -1 : 1) * (0.12 + 0.08 * Math.sin(beat)) * energy; });
    const swap = Math.sin(beat / 2) > 0;
    arms.forEach(({ shoulder, elbow, sx }) => {
      const up = (sx > 0) === swap;
      // One arm up and pointing, the other bent at the hip, swapping every bar.
      shoulder.rotation.z = energy * (up ? sx * 2.6 : sx * 0.5);
      shoulder.rotation.x = energy * (up ? -0.2 : 0.3 * Math.sin(beat));
      elbow.rotation.z = energy * (up ? sx * 0.15 : -sx * 1.5);
    });
  }
  dance(0, 0);
  /** Shocked: mouth an O, arms up. */
  function shock(p) {
    grin.visible = p < 0.5; oh.visible = p >= 0.5;
    if (p > 0) arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.z = sx * 2.3 * p; shoulder.rotation.x = -0.4 * p; elbow.rotation.z = sx * 0.6 * p; });
  }
  /** Recolours his shirt and tie, for another character built the same way. */
  function dress(shirtColour, tieColour) {
    dad.traverse((o) => { if (!o.isMesh) return; const h = o.material.color.getHexString(); if (h === '9cc9f5' || o.userData.shirt) { o.material = o.material.clone(); o.material.color.set(shirtColour); o.userData.shirt = true; } else if (h === 'd62828' || o.userData.tie) { o.material = o.material.clone(); o.material.color.set(tieColour); o.userData.tie = true; } });
  }
  return Object.assign(dad, { dance, head, arms, shock, dress, body });
}
