/*
 * Arthur, Watch It Change's main character from video #5 (6 Nov 2026): an ordinary man in his early thirties,
 * deadpan and sincere, the "you" the narration talks to. Built from shorts/ARTHUR_DESIGN.md but as an ADULT, in proportion
 * (about 1.8 tall, a slightly large head so his face reads on a phone), not on Bodge's toy proportions: the channel's
 * audience is 16+, and a cute figure reads as children's content.
 *
 * Signature: messy dark hair with one cowlick, thick black round glasses that slide down his nose, a short-sleeved
 * pale blue shirt worn untucked, navy braces, charcoal trousers, brown shoes, a chunky digital watch on his left wrist,
 * a crooked laminated "ARTHUR" badge, one comically big spanner on his hip.
 *
 * Units are metres; feet at y 0, facing +z. The rig matches Bodge's so scenes pose them the same way: body, head,
 * arms [{shoulder, elbow, hand, sx}], legs (hip groups; knees[k] bends them), plus face(mood), blink(p), look(x, y),
 * glasses(p) (0 on his eyes, 1 slid down his nose), shrug(p), shock(p), rest(). buildArthur(look) also makes
 * strangers: other shirts, hair and skin, no glasses, badge or spanner.
 */
import * as THREE from 'three';
import { add, decal, metal, plastic, tex } from './real.js';

const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
/** A capsule hanging down from its top end. */
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16).translate(0, -len / 2, 0);
const cloth = (map, color) => new THREE.MeshPhysicalMaterial({ map, color, roughness: 0.85, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff') });

/** A fine woven texture, so shirts and trousers aren't flat plastic. */
function weave(colour, check = 0) {
  const c = new THREE.Color(colour);
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = `#${c.getHexString()}`; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) { ctx.fillStyle = `rgba(255,255,255,${0.03 + (y % 4 ? 0 : 0.03)})`; ctx.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 2) { ctx.fillStyle = 'rgba(0,0,0,0.035)'; ctx.fillRect(x, 0, 1, h); }
    if (check) for (let k = 0; k < w; k += 16) { ctx.fillStyle = `rgba(255,255,255,${check})`; ctx.fillRect(k, 0, 5, h); ctx.fillRect(0, k, w, 5); }
  }, { repeat: [3, 3] });
}

export const ARTHUR = { shirt: '#9cc4e4', check: 0.12, trousers: '#3a3c42', hair: '#2a2420', skin: '#e9b896', shoes: '#5a3a26', glasses: true, braces: true, badge: true, spanner: true, watch: true };

// (`opts`, not `look`: the look() function declared inside hoists over a parameter of that name, which silently
// dropped every stranger's colours.)
export function buildArthur(opts = {}) {
  const L = { ...ARTHUR, ...opts };
  const man = new THREE.Group();
  const skin = new THREE.MeshPhysicalMaterial({ color: L.skin, roughness: 0.55, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffd8c8'), clearcoat: 0.05 });
  const shirtM = cloth(weave(L.shirt, L.check), '#ffffff');
  const trouserM = cloth(weave(L.trousers), '#ffffff');
  const hairM = new THREE.MeshStandardMaterial({ color: L.hair, roughness: 0.75 });
  const shoeM = new THREE.MeshPhysicalMaterial({ color: L.shoes, roughness: 0.4, clearcoat: 0.6 });
  const ink = new THREE.MeshStandardMaterial({ color: '#16110e', roughness: 0.3 });
  const lip = new THREE.MeshStandardMaterial({ color: '#b86a5e', roughness: 0.5 });
  const navy = new THREE.MeshStandardMaterial({ color: '#1e2c4a', roughness: 0.6 });

  /* legs: thigh, knee, shin, shoe */
  const HIP = 0.95;
  const knees = [];
  const legs = [-1, 1].map((sx) => {
    const hip = group(man, sx * 0.1, HIP, 0);
    add(hip, limb(0.075, 0.38), trouserM, [0, -0.02, 0]);
    const knee = group(hip, 0, -0.44, 0);
    add(knee, limb(0.064, 0.36), trouserM, [0, 0, 0]);
    const shoe = add(knee, new THREE.CapsuleGeometry(0.052, 0.17, 6, 14).rotateX(Math.PI / 2), shoeM, [0, -0.445, 0.045]);
    shoe.scale.set(1.0, 0.72, 1);
    add(knee, new THREE.BoxGeometry(0.1, 0.012, 0.27), new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 0.8 }), [0, -0.475, 0.045]);
    knees.push(knee);
    return hip;
  });

  /* body: pelvis, untucked shirt over a soft torso, braces, collar, buttons, badge */
  const body = group(man, 0, HIP, 0);
  add(body, new THREE.CapsuleGeometry(0.13, 0.06, 8, 20).rotateZ(Math.PI / 2).scale(1, 0.8, 0.7), trouserM, [0, 0.03, 0]);
  const torso = add(body, new THREE.CapsuleGeometry(0.165, 0.28, 10, 28), shirtM, [0, 0.27, 0]);
  torso.scale.set(1.22, 1, 0.74);
  // The untucked hem, a little wider than the trousers.
  const hem = add(body, new THREE.CylinderGeometry(0.205, 0.218, 0.13, 28, 1, true), shirtM, [0, 0.0, 0]); hem.scale.set(1, 1, 0.76); hem.material = shirtM.clone(); hem.material.side = THREE.DoubleSide;
  add(body, new THREE.CapsuleGeometry(0.13, 0.08, 6, 20).rotateZ(Math.PI / 2).scale(1, 0.75, 0.8), shirtM, [0, 0.46, 0]);
  for (const sx of [-1, 1]) { const c = add(body, new THREE.BoxGeometry(0.075, 0.045, 0.012), shirtM, [sx * 0.04, 0.545, 0.085]); c.rotation.set(-0.35, 0, sx * 0.55); }
  for (let k = 0; k < 5; k++) add(body, new THREE.SphereGeometry(0.006, 8, 6), new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.3 }), [0, 0.48 - k * 0.1, 0.124 - Math.abs(k - 2) * 0.004]);
  if (L.braces) for (const sx of [-1, 1]) {
    const s = add(body, new THREE.BoxGeometry(0.03, 0.46, 0.008), navy, [sx * 0.095, 0.27, 0.124]); s.rotation.z = sx * 0.06;
    const b = add(body, new THREE.BoxGeometry(0.03, 0.46, 0.008), navy, [sx * 0.07, 0.27, -0.124]); b.rotation.z = -sx * 0.18;
    add(body, new THREE.BoxGeometry(0.036, 0.02, 0.012), metal('#c8ccd2', 0.3), [sx * 0.105, 0.06, 0.127]);
    const over = add(body, new THREE.TorusGeometry(0.06, 0.008, 6, 14, Math.PI).rotateY(Math.PI / 2), navy, [sx * 0.085, 0.5, 0]); over.scale.set(1, 0.7, 2.1);
  }
  if (L.badge) {
    const card = group(body, 0.075, 0.4, 0.128); card.rotation.set(-0.08, 0.12, -0.14);
    add(card, new THREE.BoxGeometry(0.075, 0.032, 0.003), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.2, clearcoat: 1 }));
    const name = decal('ARTHUR', 0.066, 0.02, { colour: '#14284a', font: '900 150px "Arial Rounded MT Bold", Arial, sans-serif' }); name.position.z = 0.002; card.add(name);
    // The peeled corner.
    const peel = add(card, new THREE.PlaneGeometry(0.012, 0.012), new THREE.MeshStandardMaterial({ color: '#e8e8e8', side: THREE.DoubleSide }), [0.032, 0.012, 0.004]); peel.rotation.set(0.6, -0.6, 0.4);
  }
  if (L.spanner) {
    const sp = group(body, 0.215, 0.03, 0.02); sp.rotation.set(0.1, 0.2, -0.12);
    add(sp, new THREE.BoxGeometry(0.03, 0.26, 0.012), metal('#c0c4ca', 0.28), [0, -0.12, 0]);
    add(sp, new THREE.TorusGeometry(0.035, 0.012, 8, 16, Math.PI * 1.45).rotateZ(Math.PI * 0.78), metal('#c0c4ca', 0.28), [0, -0.27, 0]);
    add(sp, new THREE.TorusGeometry(0.022, 0.009, 8, 16), metal('#c0c4ca', 0.28), [0, 0.02, 0]);
  }

  /* arms: short shirt sleeve, then skin; a hand with a thumb; the watch on his left wrist (+x, sx = 1) */
  const arms = [-1, 1].map((sx) => {
    const shoulder = group(body, sx * 0.215, 0.47, 0);
    add(shoulder, new THREE.SphereGeometry(0.06, 16, 12), shirtM, [0, -0.01, 0]);
    add(shoulder, limb(0.05, 0.12), shirtM, [0, -0.01, 0]);
    add(shoulder, limb(0.041, 0.2), skin, [0, -0.1, 0]);
    const elbow = group(shoulder, 0, -0.3, 0);
    add(elbow, limb(0.037, 0.21), skin);
    const hand = group(elbow, 0, -0.26, 0);
    add(hand, new THREE.CapsuleGeometry(0.034, 0.05, 6, 12).scale(1, 1, 0.55), skin, [0, -0.04, 0.0]);
    const thumb = add(hand, new THREE.CapsuleGeometry(0.012, 0.035, 4, 8), skin, [-sx * 0.0, -0.02, 0.03]);
    thumb.rotation.set(0.5, 0, sx * 0.4);
    if (L.watch && sx > 0) {
      add(elbow, new THREE.TorusGeometry(0.039, 0.009, 6, 18).rotateX(Math.PI / 2), plastic('#1e1e22', 0.5), [0, -0.21, 0]);
      add(elbow, new THREE.BoxGeometry(0.05, 0.022, 0.046), plastic('#2a2e34', 0.4), [0.034, -0.21, 0]);
      const face = add(elbow, new THREE.BoxGeometry(0.003, 0.016, 0.034), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#7ad8a0', emissiveIntensity: 0.6 }), [0.06, -0.21, 0], false);
      face.castShadow = false;
    }
    return { shoulder, elbow, hand, sx };
  });

  /* head: neck, face, ears, nose, eyes with lids and brows, mouths, hair with a cowlick, glasses */
  const head = group(body, 0, 0.6, 0.0);
  add(head, new THREE.CylinderGeometry(0.048, 0.055, 0.1, 16), skin, [0, -0.02, -0.005]);
  // One smooth shape for skull and jaw (a separate jaw sphere left a seam that read as a beard).
  const skullGeo = new THREE.SphereGeometry(0.115, 48, 36);
  { const pos = skullGeo.attributes.position; for (let k = 0; k < pos.count; k++) { const y = pos.getY(k), z = pos.getZ(k); if (y < 0) { const q = -y / 0.115; pos.setX(k, pos.getX(k) * (1 - 0.22 * q)); pos.setZ(k, z * (1 - 0.1 * q) + 0.02 * q * (z > 0 ? 1 : 0)); pos.setY(k, y * 1.12); } } skullGeo.computeVertexNormals(); }
  const skull = add(head, skullGeo, skin, [0, 0.125, 0]);
  skull.scale.set(0.9, 1.05, 0.98);
  for (const sx of [-1, 1]) add(head, new THREE.SphereGeometry(0.026, 14, 10), skin, [sx * 0.103, 0.115, -0.005]).scale.set(0.45, 1, 0.8);
  add(head, new THREE.SphereGeometry(0.014, 16, 12), skin, [0, 0.108, 0.113]).scale.set(0.9, 1.0, 1.0);
  add(head, new THREE.CapsuleGeometry(0.007, 0.026, 4, 8), skin, [0, 0.128, 0.109]);
  const eyes = [], lids = [], brows = [];
  for (const sx of [-1, 1]) {
    const eye = group(head, sx * 0.04, 0.142, 0.092);
    add(eye, new THREE.SphereGeometry(0.0165, 18, 14), new THREE.MeshPhysicalMaterial({ color: '#fbfaf6', roughness: 0.15, clearcoat: 1 }));
    const iris = group(eye, 0, 0, 0.0);
    add(iris, new THREE.CircleGeometry(0.0095, 20), new THREE.MeshStandardMaterial({ color: '#5a3820', roughness: 0.3 }), [0, 0, 0.0162], false);
    add(iris, new THREE.CircleGeometry(0.005, 16), ink, [0, 0, 0.0164], false);
    add(iris, new THREE.CircleGeometry(0.002, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.0028, 0.0028, 0.0166], false);
    eyes.push(iris);
    const lid = group(eye);
    add(lid, new THREE.SphereGeometry(0.0178, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), (() => { const m = skin.clone(); m.side = THREE.DoubleSide; return m; })());
    lids.push(lid);
    const brow = add(head, new THREE.CapsuleGeometry(0.0055, 0.03, 4, 8).rotateZ(Math.PI / 2), hairM, [sx * 0.041, 0.172, 0.103]);
    brow.userData.sx = sx; brows.push(brow);
  }
  const mouthAt = group(head, 0, 0.064, 0.1075);
  const MOUTHS = {
    flat: add(mouthAt, new THREE.BoxGeometry(0.034, 0.005, 0.004), new THREE.MeshStandardMaterial({ color: '#8a4a42', roughness: 0.5 })),
    smile: add(mouthAt, new THREE.TorusGeometry(0.02, 0.0045, 6, 16, Math.PI * 0.85).rotateZ(Math.PI * 1.075), lip, [0, 0.012, 0]),
    grin: (() => { const g = group(mouthAt); add(g, new THREE.CircleGeometry(0.022, 20, Math.PI, Math.PI), ink); add(g, new THREE.BoxGeometry(0.034, 0.006, 0.002), new THREE.MeshStandardMaterial({ color: '#f6f4ee' }), [0, -0.004, 0.001]); return g; })(),
    oh: add(mouthAt, new THREE.CircleGeometry(0.011, 16), ink),
    shout: add(mouthAt, new THREE.CircleGeometry(0.016, 18), ink),
  };
  MOUTHS.oh.scale.set(1, 1.3, 1); MOUTHS.shout.scale.set(1.2, 1.15, 1);
  const hair = group(head, 0, 0.12, 0);
  const cap = add(hair, new THREE.SphereGeometry(0.121, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.42), hairM);
  cap.scale.set(0.93, 1.1, 1.02); cap.rotation.x = -0.18;
  // The back and sides: a sphere set behind the skull, so it shows round the back and over the ears, never the face.
  const back = add(hair, new THREE.SphereGeometry(0.113, 30, 20), hairM, [0, 0.005, -0.03]);
  back.scale.set(0.97, 1.0, 0.95);
  // A few soft lumps on top, so it reads as messy hair, not a helmet.
  const tufts = [[0.035, 0.11, 0.055, 0.5], [-0.045, 0.105, 0.045, -0.4], [0.0, 0.118, 0.01, 0.1], [0.06, 0.088, 0.0, 0.9], [-0.065, 0.085, -0.01, -0.9]];
  for (const [x, y, z, r] of tufts) { const t = add(hair, new THREE.SphereGeometry(0.032, 14, 10), hairM, [x, y, z]); t.scale.set(1, 0.55, 1.3); t.rotation.set(0.3, r, 0); }
  // The fringe falling forward over the brow, and the cowlick that never lies flat.
  const fringe = add(hair, new THREE.CapsuleGeometry(0.016, 0.06, 4, 10).rotateZ(Math.PI / 2), hairM, [-0.015, 0.088, 0.088]); fringe.rotation.set(0.4, 0.1, 0.25);
  const lick = group(hair, -0.02, 0.13, -0.05); lick.rotation.set(-0.5, 0, 0.3);
  add(lick, new THREE.ConeGeometry(0.011, 0.04, 8), hairM, [0, 0.02, 0]);
  const glassesG = group(head, 0, 0.143, 0.112);
  if (L.glasses) {
    const frameM = new THREE.MeshPhysicalMaterial({ color: '#0e0e10', roughness: 0.25, clearcoat: 1 });
    for (const sx of [-1, 1]) {
      add(glassesG, new THREE.TorusGeometry(0.027, 0.0055, 10, 28), frameM, [sx * 0.04, 0, 0]);
      add(glassesG, new THREE.CircleGeometry(0.026, 24), new THREE.MeshPhysicalMaterial({ color: '#dfeef6', roughness: 0.02, transparent: true, opacity: 0.18, clearcoat: 1, depthWrite: false }), [sx * 0.04, 0, -0.001], false).renderOrder = 2;
      const arm = add(glassesG, new THREE.BoxGeometry(0.005, 0.005, 0.1), frameM, [sx * 0.068, 0.004, -0.05]); arm.rotation.y = -sx * 0.18;
    }
    add(glassesG, new THREE.TorusGeometry(0.01, 0.004, 6, 10, Math.PI), frameM, [0, 0.004, 0]);
  }
  man.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // The face parts don't take shadows from each other: the skull's shadow on the jaw read as a beard.
  head.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });

  /* expressions */
  const MOODS = {
    smile: { mouth: 'smile', brow: [0.172, -0.08], lid: 0.05 },
    grin: { mouth: 'grin', brow: [0.176, -0.12], lid: 0.1 },
    oh: { mouth: 'oh', brow: [0.184, -0.2], lid: 0 },
    shout: { mouth: 'shout', brow: [0.18, 0.25], lid: 0 },
    flat: { mouth: 'flat', brow: [0.168, 0], lid: 0.42 },
    smug: { mouth: 'smile', brow: [0.17, 0.18], lid: 0.38 },
    angry: { mouth: 'flat', brow: [0.162, 0.35], lid: 0.2 },
    sad: { mouth: 'flat', brow: [0.172, -0.3], lid: 0.25 },
  };
  function face(mood = 'flat') {
    const m = MOODS[mood] ?? MOODS.flat;
    for (const [k, o] of Object.entries(MOUTHS)) o.visible = k === m.mouth;
    brows.forEach((b) => { b.position.y = m.brow[0] + 0.013; b.rotation.z = b.userData.sx * -m.brow[1]; });
    blink(m.lid);
  }
  function blink(p) { lids.forEach((l) => { l.rotation.x = -1.65 + 1.5 * p; }); }
  function look(x = 0, y = 0) { eyes.forEach((e) => { e.position.set(x * 0.006, y * 0.005, 0); }); }
  function glasses(p) { glassesG.position.set(0, 0.143 - 0.02 * p, 0.112 + 0.006 * p); glassesG.rotation.x = 0.12 * p; }
  /** The shrug: shoulders up, elbows in, palms up and out, head tipped, brows up. */
  function shrug(p) {
    // Forearms out to the sides and a little forward, palms up: seen from the front (forearms straight at the lens it didn't read).
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.position.y = 0.47 + 0.05 * p; shoulder.rotation.set(-0.1 * p, 0, sx * 0.35 * p); elbow.rotation.set(-0.7 * p, 0, sx * 1.25 * p); hand.rotation.set(0, sx * 1.4 * p, 0); });
    head.rotation.z = 0.12 * p;
    if (p > 0.3) { face('flat'); brows.forEach((b) => { b.position.y = 0.196; }); }
  }
  function shock(p) {
    face(p >= 0.5 ? 'oh' : 'flat');
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(-0.3 * p, 0, sx * 0.5 * p); elbow.rotation.set(-1.9 * p, 0, 0); });
  }
  function rest() {
    body.position.set(0, HIP, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    legs.forEach((l) => l.rotation.set(0, 0, 0)); knees.forEach((k) => k.rotation.set(0, 0, 0));
    arms.forEach(({ shoulder, elbow, hand, sx }) => { shoulder.position.y = 0.47; shoulder.rotation.set(0, 0, sx * 0.06); elbow.rotation.set(-0.12, 0, 0); hand.rotation.set(0, 0, 0); });
    face('flat'); look(0, 0); glasses(0);
  }
  rest();
  return Object.assign(man, { body, head, arms, legs, knees, HIP, face, blink, look, glasses, shrug, shock, rest, wag() {}, goggles: glasses });
}

/** Where a hand is in the world (its palm), for putting things in it. */
export function palm(man, k) { man.updateMatrixWorld(true); return man.arms[k].hand.localToWorld(new THREE.Vector3(0, -0.045, 0.02)); }
