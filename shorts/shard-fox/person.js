/*
 * (Copied from shorts/miracle-wheat/farmer.js for the Bean, with `cap: false` and `moustache: false` options so
 * the same rig can dress as other people.)
 *
 * The farmer: a grain farmer in northern Italy, about forty. Built on Ollie's adult rig (shorts/ollie/ollie.js: metres,
 * feet at y 0, facing +z, a slightly large head so his face reads on a phone), dressed for the farm instead: a brown
 * tweed flat cap, a thick dark moustache, a red-and-cream check shirt with the sleeves rolled up, olive work trousers
 * and brown leather boots. No names: the script calls him "a farmer".
 *
 * Rig: body, head, arms [{shoulder, elbow, hand, sx}], legs, knees; face(mood), talk(p), blink(p), look(x, y),
 * walk(t, a), carry(p) (both arms forward round a sack), toss(p), lookUp(p), read(p, t), shrug(p), shock(p), rest().
 */
import * as THREE from 'three';
import { add, tex } from './real.js';

const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16).translate(0, -len / 2, 0);
const cloth = (map, rough = 0.85) => new THREE.MeshPhysicalMaterial({ map, roughness: rough, sheen: 0.5, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff') });

/** Woven cloth; `check` draws a tartan-style check of the second colour over the first. */
function weave(colour, { check = null, twill = false, tweed = false, repeat = 3 } = {}) {
  const c = new THREE.Color(colour);
  return tex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = `#${c.getHexString()}`; ctx.fillRect(0, 0, w, h);
    if (check) {
      ctx.fillStyle = check; ctx.globalAlpha = 0.55;
      for (let k = 0; k < w; k += 64) { ctx.fillRect(k, 0, 22, h); ctx.fillRect(0, k, w, 22); }
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#2a1410';
      for (let k = 30; k < w; k += 64) { ctx.fillRect(k, 0, 4, h); ctx.fillRect(0, k, w, 4); }
      ctx.globalAlpha = 1;
    }
    for (let y = 0; y < h; y += 2) { ctx.fillStyle = `rgba(255,255,255,${0.025 + (y % 4 ? 0 : 0.03)})`; ctx.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { ctx.fillStyle = 'rgba(0,0,0,0.05)'; ctx.fillRect(x, 0, 1, h); }
    if (twill) for (let k = -h; k < w; k += 5) { ctx.strokeStyle = 'rgba(255,255,255,0.06)'; ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + h, h); ctx.stroke(); }
    if (tweed) for (let k = 0; k < 2200; k++) { ctx.fillStyle = `rgba(${k % 3 ? '40,28,18' : '210,190,150'},0.35)`; ctx.fillRect(Math.random() * w, Math.random() * h, 2, 1); }
  }, { repeat: [repeat, repeat] });
}

export const FARMER = { shirt: '#b8322a', check: '#f1e3c4', trousers: '#5d6440', cap: '#7a5a3a', hair: '#2e2018', skin: '#d9a07a', eyes: '#4a3420', boots: '#5a3a22' };

export function buildFarmer(opts = {}) {
  const withCap = opts.cap !== false, withMoustache = opts.moustache !== false;
  const L = { ...FARMER, ...opts };
  const man = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({ color: L.skin, roughness: 0.55, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd8c8'), clearcoat: 0.05 });
  const shirtM = cloth(weave(L.shirt, { check: L.check }));
  const trouserM = cloth(weave(L.trousers, { twill: true }));
  const capM = cloth(weave(L.cap, { tweed: true, repeat: 2 }), 0.95);
  const hairM = new THREE.MeshStandardMaterial({ color: L.hair, roughness: 0.8 });
  const bootM = new THREE.MeshPhysicalMaterial({ color: L.boots, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.5 });
  const ink = new THREE.MeshStandardMaterial({ color: '#1a0e0c', roughness: 0.4 });
  const lip = new THREE.MeshStandardMaterial({ color: '#a8604f', roughness: 0.5 });

  /* legs: work trousers, leather boots */
  const HIP = 0.95;
  const knees = [];
  const legs = [-1, 1].map((sx) => {
    const hip = group(man, sx * 0.105, HIP, 0);
    add(hip, limb(0.08, 0.38), trouserM, [0, -0.02, 0]);
    const knee = group(hip, 0, -0.44, 0);
    add(knee, limb(0.068, 0.34), trouserM);
    add(knee, new THREE.CylinderGeometry(0.068, 0.07, 0.14, 16), bootM, [0, -0.39, 0]);
    const toe = add(knee, new THREE.CapsuleGeometry(0.062, 0.16, 6, 14).rotateX(Math.PI / 2), bootM, [0, -0.44, 0.06]);
    toe.scale.set(1.05, 0.72, 1);
    add(knee, new THREE.BoxGeometry(0.125, 0.025, 0.3), new THREE.MeshStandardMaterial({ color: '#2a1a10', roughness: 0.8 }), [0, -0.478, 0.055]);
    knees.push(knee);
    return hip;
  });

  /* body: the check shirt, tucked into the trousers under a brown leather belt */
  const body = group(man, 0, HIP, 0);
  add(body, new THREE.CapsuleGeometry(0.14, 0.06, 8, 20).rotateZ(Math.PI / 2).scale(1, 0.8, 0.72), trouserM, [0, 0.03, 0]);
  const torso = add(body, new THREE.CapsuleGeometry(0.175, 0.27, 10, 28), shirtM, [0, 0.27, 0]); torso.scale.set(1.22, 1, 0.78);
  const belt = add(body, new THREE.TorusGeometry(0.19, 0.022, 8, 32).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#4a2c18', roughness: 0.45, clearcoat: 0.4 }), [0, 0.08, 0]);
  belt.scale.set(1.08, 1, 0.8);
  add(body, new THREE.BoxGeometry(0.05, 0.04, 0.012), new THREE.MeshPhysicalMaterial({ color: '#c8a050', metalness: 1, roughness: 0.3 }), [0, 0.08, 0.155]);
  // Open collar and a button placket.
  for (const sx of [-1, 1]) { const c = add(body, new THREE.BoxGeometry(0.07, 0.05, 0.012), shirtM, [sx * 0.05, 0.5, 0.11]); c.rotation.set(-0.3, 0, sx * 0.5); }
  for (let k = 0; k < 4; k++) add(body, new THREE.SphereGeometry(0.008, 8, 6), new THREE.MeshStandardMaterial({ color: '#efe6d2' }), [0, 0.42 - k * 0.09, 0.142]);
  add(body, new THREE.CylinderGeometry(0.05, 0.057, 0.08, 16), skin, [0, 0.55, 0]);

  /* arms: shirt to the elbow, sleeves rolled, forearms and hands */
  const arms = [-1, 1].map((sx) => {
    const shoulder = group(body, sx * 0.225, 0.46, 0);
    add(shoulder, new THREE.SphereGeometry(0.062, 16, 12), shirtM, [0, -0.01, 0]);
    add(shoulder, limb(0.055, 0.25), shirtM, [0, -0.01, 0]);
    const elbow = group(shoulder, 0, -0.3, 0);
    add(elbow, new THREE.TorusGeometry(0.052, 0.022, 8, 18).rotateX(Math.PI / 2), shirtM, [0, -0.01, 0]);
    add(elbow, limb(0.042, 0.2), skin);
    const hand = group(elbow, 0, -0.26, 0);
    add(hand, new THREE.CapsuleGeometry(0.037, 0.05, 6, 12).scale(1, 1, 0.55), skin, [0, -0.04, 0]);
    const thumb = add(hand, new THREE.CapsuleGeometry(0.013, 0.035, 4, 8), skin, [0, -0.02, 0.03]); thumb.rotation.set(0.5, 0, sx * 0.4);
    return { shoulder, elbow, hand, sx };
  });

  /* head: face, ears, nose, eyes with lids and brows, a thick moustache, mouths, short hair under a flat cap */
  const head = group(body, 0, 0.6, 0);
  const skullGeo = new THREE.SphereGeometry(0.118, 48, 36);
  { const pos = skullGeo.attributes.position; for (let k = 0; k < pos.count; k++) { const y = pos.getY(k), z = pos.getZ(k); if (y < 0) { const q = -y / 0.118; pos.setX(k, pos.getX(k) * (1 - 0.14 * q)); pos.setZ(k, z * (1 - 0.08 * q) + 0.02 * q * (z > 0 ? 1 : 0)); pos.setY(k, y * 1.1); } } skullGeo.computeVertexNormals(); }
  add(head, skullGeo, skin, [0, 0.125, 0]).scale.set(0.94, 1.03, 0.98);
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.027, 14, 10), skin, [sx * 0.108, 0.115, -0.005]).scale.set(0.45, 1, 0.8);
  add(head, new THREE.SphereGeometry(0.018, 16, 12), skin, [0, 0.106, 0.114]).scale.set(1.05, 0.95, 0.9);
  add(head, new THREE.CapsuleGeometry(0.008, 0.02, 4, 8), skin, [0, 0.124, 0.109]);
  // Cheeks a touch rosy from working outdoors.
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.024, 12, 10), new THREE.MeshStandardMaterial({ color: '#d98a6e', roughness: 0.6, transparent: true, opacity: 0.55 }), [sx * 0.06, 0.098, 0.088], false).scale.set(1, 0.7, 0.4);
  const eyes = [], lids = [], brows = [];
  for (const sx of [-1, 1]) {
    const eye = group(head, sx * 0.041, 0.144, 0.094);
    add(eye, new THREE.SphereGeometry(0.0175, 18, 14), new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.15, clearcoat: 1 }));
    const iris = group(eye);
    add(iris, new THREE.CircleGeometry(0.0102, 20), new THREE.MeshStandardMaterial({ color: L.eyes, roughness: 0.3 }), [0, 0, 0.0172], false);
    add(iris, new THREE.CircleGeometry(0.0054, 16), ink, [0, 0, 0.0174], false);
    add(iris, new THREE.CircleGeometry(0.0023, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.003, 0.003, 0.0176], false);
    eyes.push(iris);
    const lid = group(eye);
    add(lid, new THREE.SphereGeometry(0.0188, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), (() => { const m = skin.clone(); m.side = THREE.DoubleSide; return m; })());
    lids.push(lid);
    const brow = add(head, new THREE.CapsuleGeometry(0.0075, 0.032, 4, 8).rotateZ(Math.PI / 2), hairM, [sx * 0.042, 0.169, 0.106]);
    brow.userData.sx = sx; brows.push(brow);
  }
  // The moustache: two thick curved lumps under the nose.
  if (withMoustache) for (const sx of [-1, 1]) { const m = add(head, new THREE.CapsuleGeometry(0.014, 0.03, 6, 10).rotateZ(Math.PI / 2), hairM, [sx * 0.022, 0.085, 0.111]); m.rotation.set(0, sx * -0.35, sx * -0.28); }
  const mouthAt = group(head, 0, 0.06, 0.109);
  const MOUTHS = {
    flat: add(mouthAt, new THREE.BoxGeometry(0.034, 0.005, 0.004), new THREE.MeshStandardMaterial({ color: '#7a3e36', roughness: 0.5 })),
    smile: add(mouthAt, new THREE.TorusGeometry(0.021, 0.0048, 6, 16, Math.PI * 0.85).rotateZ(Math.PI * 1.075), lip, [0, 0.01, 0]),
    grin: (() => { const g = group(mouthAt); add(g, new THREE.CircleGeometry(0.024, 20, Math.PI, Math.PI), ink); add(g, new THREE.BoxGeometry(0.036, 0.006, 0.002), new THREE.MeshStandardMaterial({ color: '#f6f4ee' }), [0, -0.004, 0.001]); return g; })(),
    oh: add(mouthAt, new THREE.CircleGeometry(0.013, 16), ink),
  };
  MOUTHS.oh.scale.set(1, 1.35, 1);
  // Short dark hair at the back and sides, under the cap.
  add(head, new THREE.SphereGeometry(0.121, 28, 18), hairM, [0, 0.13, -0.03]).scale.set(0.97, 0.95, 0.94);
  for (const sx of [-1, 1]) add(head, new THREE.BoxGeometry(0.014, 0.05, 0.03), hairM, [sx * 0.104, 0.15, 0.03]);
  // The flat cap: a crown flattened and pulled forward, and a short stiff peak.
  const cap = group(head, 0, 0.215, 0.012); cap.visible = withCap;
  // Without a cap: a fuller head of hair on top.
  if (!withCap) add(head, new THREE.SphereGeometry(0.124, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM, [0, 0.135, -0.005]).scale.set(1, 0.9, 1.05);
  add(cap, new THREE.SphereGeometry(0.128, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), capM).scale.set(1.0, 0.42, 1.08);
  add(cap, new THREE.CylinderGeometry(0.126, 0.127, 0.03, 32), capM, [0, -0.008, 0]).scale.set(1, 1, 1.08);
  const peak = add(cap, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 24, 1, false, -Math.PI / 2 - 0.9, 1.8), capM, [0, -0.02, 0.07]);
  peak.rotation.x = 0.16; peak.scale.set(1.05, 1, 0.75);

  man.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  head.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });

  /* expressions */
  const MOODS = {
    smile: { mouth: 'smile', brow: [0.165, -0.08], lid: 0.06 },
    grin: { mouth: 'grin', brow: [0.169, -0.14], lid: 0.1 },
    oh: { mouth: 'oh', brow: [0.175, -0.22], lid: 0 },
    flat: { mouth: 'flat', brow: [0.161, 0.05], lid: 0.25 },
    puzzled: { mouth: 'flat', brow: [0.168, 0.18], lid: 0.12 },
    wow: { mouth: 'oh', brow: [0.178, -0.26], lid: 0 },
  };
  let mood = MOODS.smile;
  function face(m = 'smile') {
    mood = MOODS[m] ?? MOODS.smile;
    for (const [k, o] of Object.entries(MOUTHS)) o.visible = k === mood.mouth;
    // Puzzled: one brow up, one down.
    brows.forEach((b) => { const odd = m === 'puzzled' && b.userData.sx > 0; b.position.y = mood.brow[0] + 0.013 + (odd ? 0.012 : 0); b.rotation.z = b.userData.sx * -(odd ? -0.2 : mood.brow[1]); });
    blink(mood.lid);
  }
  function blink(p) { lids.forEach((l) => { l.rotation.x = -1.65 + 1.5 * p; }); }
  function look(x = 0, y = 0) { eyes.forEach((e) => { e.position.set(x * 0.006, y * 0.005, 0); }); }
  /** A walk cycle, phase t (seconds), stride a. */
  function walk(t, a = 0.45) {
    const s = Math.sin(t * 7.5) * a;
    legs[0].rotation.x = s; legs[1].rotation.x = -s; knees[0].rotation.x = Math.max(0, -s) * 0.9; knees[1].rotation.x = Math.max(0, s) * 0.9;
    body.position.y = HIP + Math.abs(Math.cos(t * 7.5)) * 0.02;
  }
  /** Both arms forward and bent, hugging something against the chest (the sack). */
  function carry(p) {
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.rotation.set(-0.75 * p, 0, sx * 0.18 * p); elbow.rotation.set(-1.2 * p, sx * -0.4 * p, 0); hand.rotation.set(0, 0, 0); });
  }
  /** The swing of a toss: p 0 drawn back low, 1 arms up and out in front. */
  function toss(p) {
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(-0.2 - 1.9 * p, 0, sx * 0.15); elbow.rotation.set(-0.9 + 0.75 * p, 0, 0); });
    body.rotation.x = 0.15 - 0.2 * p;
  }
  function lookUp(p) { head.rotation.x = -0.45 * p; look(0, 1.4 * p); }
  /** Head down over an open book held in both hands; t turns the pages now and then. */
  function read(p, t = 0) {
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.rotation.set(-0.55 * p, 0, sx * 0.1 * p); elbow.rotation.set(-1.25 * p, sx * -0.3 * p, 0); hand.rotation.set(0, 0, sx * 0.3 * p); });
    head.rotation.x = 0.32 * p; look(0, -1.2 * p);
    if (t) arms[1].elbow.rotation.z = -0.25 * Math.max(0, Math.sin(t * 2.4)) * p;
  }
  function shrug(p) {
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.position.y = 0.46 + 0.05 * p; shoulder.rotation.set(-0.1 * p, 0, sx * 0.35 * p); elbow.rotation.set(-0.7 * p, 0, sx * 1.25 * p); hand.rotation.set(0, sx * 1.4 * p, 0); });
    head.rotation.z = 0.12 * p;
  }
  function shock(p) { face(p >= 0.5 ? 'wow' : 'smile'); arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(-0.35 * p, 0, sx * 0.55 * p); elbow.rotation.set(-1.9 * p, 0, 0); }); }
  /** Scratching his head under the cap with the left hand. */
  function scratch(p, t = 0) {
    const a = arms[1];
    a.shoulder.rotation.set(-1.0 * p, 0, a.sx * 1.1 * p); a.elbow.rotation.set(-2.2 * p, 0, 0); a.hand.rotation.set(0.2 * Math.sin(t * 14) * p, 0, 0);
    head.rotation.z = -0.08 * p;
  }
  function rest() {
    body.position.set(0, HIP, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    legs.forEach((l) => l.rotation.set(0, 0, 0)); knees.forEach((k) => k.rotation.set(0, 0, 0));
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.position.y = 0.46; shoulder.rotation.set(0, 0, sx * 0.08); elbow.rotation.set(-0.15, 0, 0); hand.rotation.set(0, 0, 0); });
    face('smile'); look(0, 0);
  }
  rest();
  return Object.assign(man, { body, head, arms, legs, knees, HIP, face, blink, look, walk, carry, toss, lookUp, read, shrug, shock, scratch, rest });
}
