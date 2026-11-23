/*
 * Ollie, Silly True Stories' guide (Roshan, 6 Nov 2026: "a human character like a normal person"): an ordinary
 * Londoner in his late twenties who can't believe these stories either, and explains them to you. The voice is his:
 * `talk(p)` opens his mouth with the voice's loudness. Deliberately unlike Arthur (Watch It Change): no glasses, no
 * shirt and braces, no deadpan.
 *
 * Signature: messy brown curls, light stubble, a navy rain jacket open over a grey hoodie, a mustard scarf, blue
 * jeans, white trainers, and a closed black umbrella he points with like a tour guide.
 *
 * Built on Arthur's adult rig (metres, feet at y 0, facing +z; a slightly large head so his face reads on a phone):
 * body, head, arms [{shoulder, elbow, hand, sx}], legs, knees, plus face(mood), talk(p), blink(p), look(x, y),
 * point(p, k) (the umbrella arm up and out), shrug(p), shock(p), laugh(t, p), rest(). `umbrella` is in his right hand.
 */
import * as THREE from 'three';
import { add, metal, plastic, tex } from './real.js';

const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16).translate(0, -len / 2, 0);
const cloth = (map, rough = 0.85) => new THREE.MeshPhysicalMaterial({ map, roughness: rough, sheen: 0.5, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff') });

/** A woven texture so fabric isn't flat plastic; `denim` adds the diagonal twill. */
function weave(colour, { denim = false, nylon = false } = {}) {
  const c = new THREE.Color(colour);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = `#${c.getHexString()}`; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { ctx.fillStyle = `rgba(255,255,255,${0.025 + (y % 4 ? 0 : 0.03)})`; ctx.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { ctx.fillStyle = 'rgba(0,0,0,0.04)'; ctx.fillRect(x, 0, 1, h); }
    if (denim) for (let k = -h; k < w; k += 4) { ctx.strokeStyle = 'rgba(255,255,255,0.07)'; ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + h, h); ctx.stroke(); }
    if (nylon) for (let y = 0; y < h; y += 16) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(0, y, w, 3); }
  }, { repeat: [3, 3] });
}

/** The rain jacket's shape turned round the body: hem, a slightly nipped waist, the chest, rounded shoulders, the
 * collar standing up round the neck. `from`/`length` are the angles it covers (0 is the front). */
function jacketShape(from, length) {
  const P = [[0.208, 0.0], [0.2, 0.08], [0.188, 0.2], [0.196, 0.33], [0.2, 0.42], [0.19, 0.5], [0.15, 0.555], [0.1, 0.585], [0.088, 0.64]];
  return new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, y)), 28, from, length);
}

export const OLLIE = { jacket: '#22324e', hoodie: '#8a8e96', scarf: '#d8a028', jeans: '#3e5478', hair: '#4a2e1c', skin: '#e8b896', eyes: '#3e6a3a' };

export function buildOllie(opts = {}) {
  const L = { ...OLLIE, ...opts };
  const man = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({ color: L.skin, roughness: 0.55, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd8c8'), clearcoat: 0.05 });
  const jacketM = cloth(weave(L.jacket), 0.5);
  const hoodM = cloth(weave(L.hoodie));
  const jeansM = cloth(weave(L.jeans, { denim: true }));
  const scarfM = cloth(weave(L.scarf));
  const hairM = new THREE.MeshStandardMaterial({ color: L.hair, roughness: 0.8 });
  const white = new THREE.MeshPhysicalMaterial({ color: '#f4f4f0', roughness: 0.45, clearcoat: 0.3 });
  const ink = new THREE.MeshStandardMaterial({ color: '#1a0e0c', roughness: 0.4 });
  const lip = new THREE.MeshStandardMaterial({ color: '#b46a5c', roughness: 0.5 });

  /* legs: jeans, white trainers with a grey sole */
  const HIP = 0.95;
  const knees = [];
  const legs = [-1, 1].map((sx) => {
    const hip = group(man, sx * 0.1, HIP, 0);
    add(hip, limb(0.075, 0.38), jeansM, [0, -0.02, 0]);
    const knee = group(hip, 0, -0.44, 0);
    add(knee, limb(0.062, 0.36), jeansM);
    const shoe = add(knee, new THREE.CapsuleGeometry(0.055, 0.17, 6, 14).rotateX(Math.PI / 2), white, [0, -0.445, 0.05]);
    shoe.scale.set(1.05, 0.75, 1);
    add(knee, new THREE.BoxGeometry(0.11, 0.018, 0.28), new THREE.MeshStandardMaterial({ color: '#c8c8c4', roughness: 0.7 }), [0, -0.478, 0.05]);
    knees.push(knee);
    return hip;
  });

  /* body: grey hoodie, the navy rain jacket open over it, its hood behind, the mustard scarf */
  const body = group(man, 0, HIP, 0);
  add(body, new THREE.CapsuleGeometry(0.13, 0.06, 8, 20).rotateZ(Math.PI / 2).scale(1, 0.8, 0.7), jeansM, [0, 0.03, 0]);
  const torso = add(body, new THREE.CapsuleGeometry(0.165, 0.28, 10, 28), hoodM, [0, 0.27, 0]); torso.scale.set(1.2, 1, 0.74);
  // The jacket: two front panels and the back, a little bigger than the hoodie, hanging open at the front.
  for (const sx of [-1, 1]) {
    const panel = add(body, jacketShape(sx > 0 ? 0.25 : Math.PI + 0.25, Math.PI - 0.5), jacketM, [0, -0.03, 0]);
    panel.scale.set(1, 1, 0.78); panel.material = jacketM.clone(); panel.material.side = THREE.DoubleSide;
  }
  const backPanel = add(body, jacketShape(Math.PI - 0.6, 1.2), jacketM, [0, -0.03, 0]); backPanel.scale.set(1, 1, 0.78);
  // The zip edges, light grey, down each open front.
  for (const sx of [-1, 1]) add(body, new THREE.BoxGeometry(0.012, 0.54, 0.01), metal('#b8bcc2', 0.4), [sx * 0.095, 0.25, 0.155]);
  add(body, new THREE.CapsuleGeometry(0.13, 0.08, 6, 20).rotateZ(Math.PI / 2).scale(1, 0.75, 0.8), jacketM, [0, 0.47, 0]);
  const hood = add(body, new THREE.SphereGeometry(0.11, 20, 14), jacketM, [0, 0.52, -0.1]); hood.scale.set(1.1, 0.55, 0.75);
  // The scarf: a soft loop round the neck and one end hanging down the front.
  const scarf = add(body, new THREE.TorusGeometry(0.07, 0.022, 10, 24).rotateX(Math.PI / 2), scarfM, [0, 0.545, 0.005]); scarf.scale.set(1.1, 1, 1.0);
  const tail = add(body, new THREE.BoxGeometry(0.06, 0.22, 0.018), scarfM, [0.04, 0.43, 0.125]); tail.rotation.set(-0.08, 0, -0.06);
  add(body, new THREE.BoxGeometry(0.06, 0.015, 0.02), new THREE.MeshStandardMaterial({ color: '#b8801a', roughness: 0.9 }), [0.045, 0.32, 0.122]);

  /* arms: jacket sleeves to the wrist, then hands */
  const arms = [-1, 1].map((sx) => {
    const shoulder = group(body, sx * 0.215, 0.47, 0);
    add(shoulder, new THREE.SphereGeometry(0.058, 16, 12), jacketM, [0, -0.01, 0]);
    add(shoulder, limb(0.05, 0.26), jacketM, [0, -0.01, 0]);
    const elbow = group(shoulder, 0, -0.3, 0);
    add(elbow, limb(0.044, 0.2), jacketM);
    add(elbow, new THREE.TorusGeometry(0.045, 0.012, 6, 16).rotateX(Math.PI / 2), jacketM, [0, -0.215, 0]);
    const hand = group(elbow, 0, -0.26, 0);
    add(hand, new THREE.CapsuleGeometry(0.034, 0.05, 6, 12).scale(1, 1, 0.55), skin, [0, -0.04, 0]);
    const thumb = add(hand, new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), skin, [0, -0.02, 0.03]); thumb.rotation.set(0.5, 0, sx * 0.4);
    return { shoulder, elbow, hand, sx };
  });

  /* the umbrella: closed, black canopy furled round the shaft, a curved wooden handle; in his right hand (sx -1) */
  const umbrella = group(arms[0].hand, 0, -0.05, 0.0);
  {
    const canopy = new THREE.MeshPhysicalMaterial({ color: '#141418', roughness: 0.45, clearcoat: 0.4 });
    add(umbrella, new THREE.CylinderGeometry(0.008, 0.008, 0.9, 10), metal('#2a2a2e', 0.4), [0, -0.42, 0]);
    add(umbrella, new THREE.CylinderGeometry(0.034, 0.008, 0.62, 12), canopy, [0, -0.5, 0]);
    add(umbrella, new THREE.ConeGeometry(0.012, 0.06, 8).rotateX(Math.PI), metal('#c8c8cc', 0.3), [0, -0.9, 0]);
    add(umbrella, new THREE.BoxGeometry(0.012, 0.03, 0.012), new THREE.MeshStandardMaterial({ color: '#d8a028', roughness: 0.6 }), [0.03, -0.32, 0]);
    const handle = add(umbrella, new THREE.TorusGeometry(0.04, 0.012, 8, 16, Math.PI), new THREE.MeshPhysicalMaterial({ color: '#6a3a1c', roughness: 0.4, clearcoat: 0.6 }), [0.04, 0.0, 0]);
    handle.rotation.z = Math.PI;
  }

  /* head: face, ears, nose, eyes with lids and brows, mouths, curls, stubble */
  const head = group(body, 0, 0.6, 0);
  add(head, new THREE.CylinderGeometry(0.048, 0.055, 0.1, 16), skin, [0, -0.02, -0.005]);
  const skullGeo = new THREE.SphereGeometry(0.115, 48, 36);
  { const pos = skullGeo.attributes.position; for (let k = 0; k < pos.count; k++) { const y = pos.getY(k), z = pos.getZ(k); if (y < 0) { const q = -y / 0.115; pos.setX(k, pos.getX(k) * (1 - 0.2 * q)); pos.setZ(k, z * (1 - 0.1 * q) + 0.02 * q * (z > 0 ? 1 : 0)); pos.setY(k, y * 1.12); } } skullGeo.computeVertexNormals(); }
  const skull = add(head, skullGeo, skin, [0, 0.125, 0]); skull.scale.set(0.9, 1.05, 0.98);
  // Light stubble: the jaw and chin a shade darker and rougher, painted on a thin shell.
  const stubble = tex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); for (let k = 0; k < 2600; k++) { const x = Math.random() * w, y = h * 0.45 + Math.random() * h * 0.55; const a = Math.min(1, (y / h - 0.45) * 3); c.fillStyle = `rgba(70,46,30,${0.35 * a})`; c.fillRect(x, y, 1.2, 1.2); } });
  const stub = add(head, skullGeo, new THREE.MeshStandardMaterial({ map: stubble, transparent: true, roughness: 0.9, depthWrite: false }), [0, 0.125, 0.0015], false);
  stub.scale.set(0.905, 1.052, 0.985); stub.rotation.y = -Math.PI / 2;
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.026, 14, 10), skin, [sx * 0.103, 0.115, -0.005]).scale.set(0.45, 1, 0.8);
  add(head, new THREE.SphereGeometry(0.0145, 16, 12), skin, [0, 0.11, 0.112]).scale.set(1.05, 0.9, 0.85);
  add(head, new THREE.CapsuleGeometry(0.0065, 0.016, 4, 8), skin, [0, 0.124, 0.107]);
  const eyes = [], lids = [], brows = [];
  for (const sx of [-1, 1]) {
    const eye = group(head, sx * 0.04, 0.142, 0.092);
    add(eye, new THREE.SphereGeometry(0.017, 18, 14), new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.15, clearcoat: 1 }));
    const iris = group(eye);
    add(iris, new THREE.CircleGeometry(0.0098, 20), new THREE.MeshStandardMaterial({ color: L.eyes, roughness: 0.3 }), [0, 0, 0.0167], false);
    add(iris, new THREE.CircleGeometry(0.0052, 16), ink, [0, 0, 0.0169], false);
    add(iris, new THREE.CircleGeometry(0.0022, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.003, 0.003, 0.0171], false);
    eyes.push(iris);
    const lid = group(eye);
    add(lid, new THREE.SphereGeometry(0.0183, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), (() => { const m = skin.clone(); m.side = THREE.DoubleSide; return m; })());
    lids.push(lid);
    const brow = add(head, new THREE.CapsuleGeometry(0.0055, 0.03, 4, 8).rotateZ(Math.PI / 2), hairM, [sx * 0.041, 0.166, 0.104]);
    brow.userData.sx = sx; brows.push(brow);
  }
  const mouthAt = group(head, 0, 0.066, 0.1075);
  const MOUTHS = {
    flat: add(mouthAt, new THREE.BoxGeometry(0.034, 0.005, 0.004), new THREE.MeshStandardMaterial({ color: '#8a4a42', roughness: 0.5 })),
    smile: add(mouthAt, new THREE.TorusGeometry(0.021, 0.0045, 6, 16, Math.PI * 0.85).rotateZ(Math.PI * 1.075), lip, [0, 0.012, 0]),
    grin: (() => { const g = group(mouthAt); add(g, new THREE.CircleGeometry(0.024, 20, Math.PI, Math.PI), ink); add(g, new THREE.BoxGeometry(0.036, 0.006, 0.002), new THREE.MeshStandardMaterial({ color: '#f6f4ee' }), [0, -0.004, 0.001]); return g; })(),
    oh: add(mouthAt, new THREE.CircleGeometry(0.012, 16), ink),
  };
  MOUTHS.oh.scale.set(1, 1.3, 1);
  // The talking mouth: a dark opening with a strip of top teeth, opened by talk(p).
  const talking = group(mouthAt);
  const hole = add(talking, new THREE.CircleGeometry(0.017, 20), ink);
  const teeth = add(talking, new THREE.BoxGeometry(0.026, 0.005, 0.002), new THREE.MeshStandardMaterial({ color: '#f4f2ea' }), [0, 0.006, 0.001]);
  const tongue = add(talking, new THREE.CircleGeometry(0.009, 14), new THREE.MeshStandardMaterial({ color: '#b04a4a', roughness: 0.6 }), [0, -0.006, 0.0005]);
  // Curls: many small lumps over a cap, a few falling on the brow; the back and sides behind the skull.
  const hair = group(head, 0, 0.12, 0);
  const capM = add(hair, new THREE.SphereGeometry(0.12, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.4), hairM); capM.scale.set(0.95, 1.06, 1.02); capM.rotation.x = -0.32;
  add(hair, new THREE.SphereGeometry(0.113, 28, 18), hairM, [0, 0.0, -0.032]).scale.set(0.98, 1.0, 0.95);
  let seed = 11; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 60; k++) {
    const a = r() * Math.PI * 2, el = 0.1 + r() * 0.95;
    const x = Math.sin(el) * Math.cos(a) * 0.12, y = Math.cos(el) * 0.122, z = Math.sin(el) * Math.sin(a) * 0.12 - 0.012;
    if (z > 0.04 && y < 0.1) continue;   // keep curls off the forehead and face
    add(hair, new THREE.SphereGeometry(0.018 + r() * 0.008, 10, 8), hairM, [x, y, z]);
  }
  // A couple of loose curls at the front hairline.
  for (const [x, y, z] of [[-0.035, 0.1, 0.075], [0.03, 0.106, 0.07]]) add(hair, new THREE.SphereGeometry(0.016, 10, 8), hairM, [x, y, z]);

  man.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  head.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });

  /* expressions */
  const MOODS = {
    smile: { mouth: 'smile', brow: [0.162, -0.08], lid: 0.04 },
    grin: { mouth: 'grin', brow: [0.166, -0.14], lid: 0.08 },
    oh: { mouth: 'oh', brow: [0.172, -0.22], lid: 0 },
    flat: { mouth: 'flat', brow: [0.158, 0], lid: 0.2 },
    excited: { mouth: 'grin', brow: [0.172, -0.2], lid: 0 },
    wow: { mouth: 'oh', brow: [0.175, -0.26], lid: 0 },
  };
  let mood = MOODS.smile, open = 0;
  function show() {
    const talkingNow = open > 0.06;
    for (const [k, o] of Object.entries(MOUTHS)) o.visible = !talkingNow && k === mood.mouth;
    talking.visible = talkingNow;
    hole.scale.set(1.15 - open * 0.3, 0.25 + open * 1.0, 1); teeth.position.y = 0.004 + open * 0.008; tongue.position.y = -0.004 - open * 0.006;
  }
  function face(m = 'smile') { mood = MOODS[m] ?? MOODS.smile; brows.forEach((b) => { b.position.y = mood.brow[0] + 0.013; b.rotation.z = b.userData.sx * -mood.brow[1]; }); blink(mood.lid); show(); }
  function talk(p) { open = Math.max(0, Math.min(1, p)); show(); }
  function blink(p) { lids.forEach((l) => { l.rotation.x = -1.65 + 1.5 * p; }); }
  function look(x = 0, y = 0) { eyes.forEach((e) => { e.position.set(x * 0.006, y * 0.005, 0); }); }
  /** The umbrella arm raised and pointed (k: 0 his right): p 0 down .. 1 straight out, `up` tilts it up. */
  function point(p, up = 0.2) {
    const a = arms[0];
    a.shoulder.rotation.set(-(1.4 + up) * p, 0, a.sx * 0.12 * p); a.elbow.rotation.set(-0.1 * p, 0, 0); a.hand.rotation.set(0, 0, 0);
  }
  /** The other hand open, palm up, explaining. */
  function explain(p, t = 0) {
    const a = arms[1];
    a.shoulder.rotation.set(-0.5 * p, 0, a.sx * 0.25 * p); a.elbow.rotation.set(-1.2 * p - 0.15 * Math.sin(t * 5) * p, 0, 0); a.hand.rotation.set(0, a.sx * 1.2 * p, 0);
  }
  function shrug(p) {
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.position.y = 0.47 + 0.05 * p; shoulder.rotation.set(-0.1 * p, 0, sx * 0.35 * p); elbow.rotation.set(-0.7 * p, 0, sx * 1.25 * p); hand.rotation.set(0, sx * 1.4 * p, 0); });
    head.rotation.z = 0.12 * p;
  }
  function shock(p) { face(p >= 0.5 ? 'wow' : 'smile'); arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(-0.35 * p, 0, sx * 0.55 * p); elbow.rotation.set(-1.9 * p, 0, 0); }); }
  /** A laugh: head back, shoulders bouncing, eyes squeezed. */
  function laugh(t, p) { face('grin'); blink(0.75 * p); head.rotation.x = -0.18 * p; body.position.y = HIP + Math.abs(Math.sin(t * 16)) * 0.012 * p; }
  function rest() {
    body.position.set(0, HIP, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    legs.forEach((l) => l.rotation.set(0, 0, 0)); knees.forEach((k) => k.rotation.set(0, 0, 0));
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.position.y = 0.47; shoulder.rotation.set(0, 0, sx * 0.08); elbow.rotation.set(-0.15, 0, 0); hand.rotation.set(0, 0, 0); });
    open = 0; face('smile'); look(0, 0);
  }
  rest();
  return Object.assign(man, { body, head, arms, legs, knees, HIP, umbrella, face, talk, blink, look, point, explain, shrug, shock, laugh, rest });
}
