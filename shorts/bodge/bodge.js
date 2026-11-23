/*
 * Bodge, the engineer of Watch It Change (@watchitchange): a chubby ginger tabby who walks upright, too lazy to make a
 * two-second effort and happy to build a forty-part machine instead. Ours from scratch (Roshan asked on 2 Nov 2026 for
 * "1 good and funny character"): big head and eyes so his face reads on a phone, oversized welding goggles that clank
 * down before every build, a little yellow hard hat perched between his ears, a pencil behind one ear, a tool belt with
 * a spanner and a screwdriver, and a long striped tail that tells you how he feels.
 *
 * The rig matches the toy people (people.js), so a scene moves him the same way: body, head, arms[{shoulder, elbow, sx}]
 * and legs, limbs hanging along -y. On top of that: face(mood), blink(p), look(x, y), goggles(p), tongue(p), wag(t, a).
 * Units: about 0.62 tall to the top of his hat, a toy person being 0.7.
 */
import * as THREE from 'three';
import { add, glass, metal, plastic, tex } from './real.js';

const ORANGE = '#ee8a3c', DARK = '#c2611f', CREAM = '#fff1dc', PINK = '#f49ab0', INK = '#1d1410';

/** Ginger fur: the base colour with darker tabby stripes; `forehead` adds the tabby's M over the brow. */
function fur(forehead) {
  const map = tex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = ORANGE; ctx.fillRect(0, 0, w, h);
    // A soft mottle, so the fur isn't flat plastic.
    for (let k = 0; k < 900; k++) { ctx.fillStyle = `rgba(${Math.random() > 0.5 ? '255,190,120' : '190,95,30'},0.06)`; ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 6, 0, 7); ctx.fill(); }
    ctx.fillStyle = DARK;
    const stripe = (x, y, len, wid, tilt = 0) => { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.beginPath(); ctx.ellipse(0, 0, wid, len, 0, 0, 7); ctx.fill(); ctx.restore(); };
    if (forehead) {
      // The M on the brow: the front of a sphere is u 0.25 (x 128), the top is the top of the canvas.
      stripe(128, 40, 26, 7); stripe(108, 46, 22, 6, -0.35); stripe(148, 46, 22, 6, 0.35);
      // Stripes over the crown and down the back of the head.
      for (const x of [300, 350, 400, 450]) stripe(x, 60, 40, 10);
      for (const x of [40, 210]) stripe(x, 110, 22, 6, x < 128 ? 0.6 : -0.6);
    } else {
      // Bands round the back (u 0.75), fading towards the front where his belly patch is.
      for (let k = 0; k < 6; k++) { const y = 30 + k * 36; for (const x of [300, 384, 468]) stripe(x, y, 13, 26 - Math.abs(x - 384) * 0.08, Math.PI / 2); }
      // The cream belly, painted into the fur at the front with a soft edge (a separate shape showed a jagged seam).
      ctx.save(); ctx.translate(128, 150); ctx.scale(1, 1.5);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 52);
      g.addColorStop(0, CREAM); g.addColorStop(0.8, CREAM); g.addColorStop(1, 'rgba(255,241,220,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 52, 0, 7); ctx.fill(); ctx.restore();
    }
  });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.8, sheen: 0.7, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd2a0') });
}

const soft = (color, rough = 0.75) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, sheen: 0.5, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff') });
const group = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14).translate(0, -(len / 2 + r) + r, 0);

export function buildBodge() {
  const cat = new THREE.Group();
  const coat = fur(false), headFur = fur(true), plain = soft(ORANGE), cream = soft(CREAM), pink = soft(PINK, 0.6);
  const ink = new THREE.MeshStandardMaterial({ color: INK, roughness: 0.35 });
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, clearcoat: 1 });

  /* legs: short, with round cream feet */
  const legs = [-1, 1].map((sx) => {
    const hip = group(cat, sx * 0.065, 0.15, 0);
    add(hip, limb(0.042, 0.06), plain);
    const foot = add(hip, new THREE.SphereGeometry(0.05, 18, 12), cream, [0, -0.135, 0.025]);
    foot.scale.set(1, 0.55, 1.35);
    return hip;
  });

  /* body: a pear of a tummy, a cream belly patch, a tool belt */
  const body = group(cat, 0, 0.15, 0);
  const tum = add(body, new THREE.SphereGeometry(0.135, 32, 22), coat, [0, 0.11, 0]);
  tum.scale.set(1.08, 1.12, 1.0);
  const belt = new THREE.MeshStandardMaterial({ color: '#7a4a26', roughness: 0.6 });
  belt.side = THREE.DoubleSide;
  add(body, new THREE.CylinderGeometry(0.1335, 0.137, 0.032, 48, 1, true), belt, [0, 0.032, 0]).scale.set(1, 1, 0.9);
  add(body, new THREE.BoxGeometry(0.04, 0.036, 0.01), metal('#d8b04a', 0.25), [0, 0.032, 0.123]);
  // A spanner hanging off his left hip, a screwdriver in a loop on the right.
  const spanner = group(body, -0.118, 0.06, 0.06);
  spanner.rotation.set(0.15, 0.6, 0.35);
  add(spanner, new THREE.BoxGeometry(0.013, 0.062, 0.006), metal('#b8bcc4', 0.3), [0, -0.03, 0]);
  add(spanner, new THREE.TorusGeometry(0.014, 0.0055, 6, 14, Math.PI * 1.5).rotateZ(Math.PI * 0.75), metal('#b8bcc4', 0.3), [0, -0.068, 0]);
  const driver = group(body, 0.135, 0.075, -0.03);
  driver.rotation.set(0.1, -1.2, -0.35);
  add(driver, new THREE.CylinderGeometry(0.012, 0.012, 0.045, 10), plastic('#e83a3a', 0.35), [0, -0.025, 0]);
  add(driver, new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), metal('#c8ccd4', 0.25), [0, -0.07, 0]);

  /* tail: six links from the back of the tummy, curling up; a darker tip */
  const tail = [];
  let link = group(body, 0, 0.05, -0.12);
  link.rotation.x = -0.9;
  for (let k = 0; k < 7; k++) {
    const r = 0.025 - k * 0.0016;
    add(link, new THREE.CapsuleGeometry(r, 0.044, 6, 12).translate(0, 0.024, 0), k >= 6 ? soft(DARK) : plain);
    tail.push(link);
    link = group(link, 0, 0.046, 0);
  }

  /* arms: chubby, with cream paws */
  const arms = [-1, 1].map((sx) => {
    const shoulder = group(body, sx * 0.135, 0.19, 0.0);
    add(shoulder, limb(0.034, 0.055), plain);
    const elbow = group(shoulder, 0, -0.085, 0);
    add(elbow, limb(0.03, 0.045), plain);
    add(elbow, new THREE.SphereGeometry(0.036, 16, 12), cream, [0, -0.085, 0.004]);
    return { shoulder, elbow, sx };
  });

  /* head: big and round, a cream muzzle, huge eyes */
  const head = group(body, 0, 0.33, 0.01);
  const skull = add(head, new THREE.SphereGeometry(0.135, 40, 28), headFur);
  skull.scale.set(1.16, 0.96, 1.0);
  for (const sx of [-1, 1]) { const c = add(head, new THREE.SphereGeometry(0.05, 20, 14), cream, [sx * 0.04, -0.055, 0.1]); c.scale.set(1.15, 0.85, 0.8); }
  add(head, new THREE.SphereGeometry(0.03, 16, 12), cream, [0, -0.083, 0.095]).scale.set(1.3, 0.7, 0.9);
  const nose = add(head, new THREE.SphereGeometry(0.017, 14, 10), pink, [0, -0.03, 0.142]);
  nose.scale.set(1.35, 0.8, 0.9);
  // Ears: pointed, pink inside.
  for (const sx of [-1, 1]) {
    const ear = group(head, sx * 0.095, 0.095, -0.005);
    ear.rotation.set(-0.15, 0, -sx * 0.42);
    add(ear, new THREE.ConeGeometry(0.05, 0.095, 4).rotateY(Math.PI / 4), headFur, [0, 0.035, 0]).scale.set(1, 1, 0.55);
    add(ear, new THREE.ConeGeometry(0.03, 0.06, 4).rotateY(Math.PI / 4), pink, [0, 0.03, 0.012]).scale.set(1, 1, 0.35);
  }
  // Eyes: whites, green irises, black pupils, two highlights each; lids that come down to blink or look smug.
  const eyes = [], lids = [];
  for (const sx of [-1, 1]) {
    const eye = group(head, sx * 0.056, 0.018, 0.105);
    const w = add(eye, new THREE.SphereGeometry(0.043, 24, 18), white);
    w.scale.set(0.9, 1.08, 0.62);
    const iris = group(eye, 0, 0, 0.025);
    add(iris, new THREE.CircleGeometry(0.026, 24), new THREE.MeshStandardMaterial({ color: '#4a9a3a', roughness: 0.3 }), [0, 0, 0.004]);
    add(iris, new THREE.CircleGeometry(0.015, 20), ink, [0, 0, 0.005]);
    add(iris, new THREE.CircleGeometry(0.007, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [0.008, 0.009, 0.006]);
    add(iris, new THREE.CircleGeometry(0.0035, 10), new THREE.MeshBasicMaterial({ color: '#ffffff' }), [-0.007, -0.008, 0.006]);
    eyes.push(iris);
    const lid = group(eye, 0, 0, 0);
    add(lid, new THREE.SphereGeometry(0.046, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), headFur).scale.set(0.92, 1.1, 0.68);
    lid.rotation.x = -1.75;
    lids.push(lid);
  }
  // Brows: little dark tufts that tilt with his mood.
  const brows = [-1, 1].map((sx) => { const b = add(head, new THREE.CapsuleGeometry(0.007, 0.03, 4, 8).rotateZ(Math.PI / 2), soft(DARK), [sx * 0.056, 0.075, 0.118]); b.userData.sx = sx; return b; });
  // Whiskers.
  const whiskerMat = new THREE.MeshStandardMaterial({ color: '#fff8ee', roughness: 0.4 });
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
    const wk = add(head, new THREE.CylinderGeometry(0.0018, 0.0012, 0.11, 5).rotateZ(Math.PI / 2), whiskerMat, [sx * 0.115, -0.05 - k * 0.012, 0.09], false);
    wk.rotation.set(0, -sx * 0.35, sx * (0.12 - k * 0.12));
  }
  // Mouths: the cat's ω smile, a wide grin, an O of horror, a flat unimpressed line; and a tongue that can stretch.
  const mouth = group(head, 0, -0.068, 0.128);
  const smile = group(mouth);
  for (const sx of [-1, 1]) add(smile, new THREE.TorusGeometry(0.014, 0.0035, 6, 14, Math.PI), ink, [sx * 0.014, 0, 0]).rotation.z = Math.PI;
  const grin = group(mouth);
  const g1 = add(grin, new THREE.SphereGeometry(0.03, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5a1a1e', roughness: 0.5 }), [0, 0.006, 0]);
  g1.scale.set(1.25, 0.9, 0.5);
  add(grin, new THREE.SphereGeometry(0.016, 14, 10), pink, [0, -0.012, 0.004]).scale.set(1.2, 0.6, 0.6);
  const oh = group(mouth);
  add(oh, new THREE.SphereGeometry(0.02, 16, 12), new THREE.MeshStandardMaterial({ color: '#5a1a1e', roughness: 0.5 }), [0, -0.01, 0]).scale.set(0.9, 1.3, 0.5);
  const flat = group(mouth);
  add(flat, new THREE.CapsuleGeometry(0.003, 0.034, 4, 8).rotateZ(Math.PI / 2), ink, [0, -0.002, 0]);
  const tongue = group(mouth, 0, -0.01, 0.004);
  add(tongue, new THREE.CapsuleGeometry(0.012, 0.02, 6, 10).rotateX(Math.PI / 2).translate(0, 0, 0.012).scale(1.5, 0.55, 1), pink);
  tongue.visible = false;

  /* gear: hard hat, goggles, a pencil behind his ear */
  const hat = group(head, 0.0, 0.12, -0.01);
  hat.rotation.set(-0.12, 0, 0.12);
  const yellow = plastic('#ffc21a', 0.3);
  add(hat, new THREE.SphereGeometry(0.068, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), yellow).scale.set(1, 0.85, 1.05);
  add(hat, new THREE.CylinderGeometry(0.083, 0.083, 0.008, 28), yellow, [0, 0.002, 0.008]).scale.set(1, 1, 1.12);
  const goggles = group(head, 0, 0, 0);
  {
    const strap = new THREE.MeshStandardMaterial({ color: '#3a2a22', roughness: 0.7 });
    // Round the sides and back only: across the front it showed over the lenses.
    const band = add(goggles, new THREE.TorusGeometry(0.138, 0.011, 8, 40, Math.PI * 2 - 1.3).rotateZ(Math.PI / 2 + 0.65).rotateX(Math.PI / 2), strap, [0, 0, 0]);
    band.scale.set(1.17, 1, 1.03);
    for (const sx of [-1, 1]) {
      const cup = group(goggles, sx * 0.058, 0, 0.136);
      add(cup, new THREE.CylinderGeometry(0.04, 0.036, 0.032, 24).rotateX(Math.PI / 2), metal('#c08a3a', 0.25));
      add(cup, new THREE.TorusGeometry(0.038, 0.006, 8, 24), metal('#e0b060', 0.2), [0, 0, 0.017]);
      add(cup, new THREE.CircleGeometry(0.033, 24), glass('#3a8a7a', 0.05), [0, 0, 0.0175]).material.transparent = false;
      add(cup, new THREE.CircleGeometry(0.008, 10), new THREE.MeshBasicMaterial({ color: '#e8fff8' }), [0.012, 0.013, 0.019]);
    }
    add(goggles, new THREE.BoxGeometry(0.026, 0.01, 0.01), metal('#c08a3a', 0.25), [0, 0, 0.145]);
  }
  const pencil = group(head, 0.105, 0.075, 0.02);
  pencil.rotation.set(0.2, 0.3, 1.1);
  add(pencil, new THREE.CylinderGeometry(0.006, 0.006, 0.07, 6), plastic('#ffd23a', 0.4));
  add(pencil, new THREE.ConeGeometry(0.006, 0.014, 6), new THREE.MeshStandardMaterial({ color: '#e8c89a' }), [0, -0.042, 0]);
  add(pencil, new THREE.CylinderGeometry(0.0062, 0.0062, 0.01, 6), soft('#f08aa0'), [0, 0.04, 0]);

  /* --- the controls --- */

  const MOUTHS = { smile, grin, oh, flat };
  let current = 'smile';
  /**
   * His face: 'smile' (the cat's ω), 'grin' (pleased with himself), 'oh' (it's gone wrong), 'flat' (the unimpressed
   * stare at us), 'angry', 'shout' (angry, mouth wide open), 'smug' (half-lidded, grinning). Brows and lids follow.
   */
  function face(mood = 'smile') {
    current = mood;
    const m = mood === 'angry' ? 'flat' : mood === 'smug' ? 'grin' : mood === 'shout' ? 'oh' : mood;
    for (const [k, o] of Object.entries(MOUTHS)) o.visible = k === m;
    brows.forEach((b) => {
      const sx = b.userData.sx;
      const cross = mood === 'angry' || mood === 'shout';
      b.position.y = mood === 'oh' ? 0.088 : cross ? 0.066 : mood === 'flat' ? 0.07 : 0.078;
      b.rotation.z = cross ? sx * 0.5 : mood === 'oh' ? -sx * 0.25 : mood === 'flat' ? 0 : -sx * 0.12;
    });
    blink(mood === 'smug' ? 0.45 : mood === 'flat' ? 0.35 : 0);
    eyes.forEach((e) => e.scale.setScalar(mood === 'oh' ? 0.75 : 1));
  }
  /** Lids down by p (0 open, 1 shut). */
  function blink(p) { lids.forEach((l) => { l.rotation.x = -1.75 + 1.55 * p; }); }
  /** Where his eyes look: x, y in -1..1. */
  function look(x = 0, y = 0) { eyes.forEach((e) => { e.position.x = x * 0.011; e.position.y = y * 0.01; }); }
  /** Goggles up on his brow (0) or down over his eyes (1), on a hinge at the strap. */
  function gogglesDown(p) { goggles.rotation.x = -0.52 * (1 - p); goggles.position.set(0, 0.018 * p, 0.004 * (1 - p)); }
  /** His tongue out by p, stretched to `reach` (1 is a lick, 3 a desperate stretch). */
  function tongueOut(p, reach = 1) {
    tongue.visible = p > 0.01;
    // The tongue comes out of an open mouth.
    if (p > 0.01) for (const [k, o] of Object.entries(MOUTHS)) o.visible = k === 'oh';
    tongue.scale.set(1, 1, Math.max(0.01, p * reach)); tongue.rotation.x = 0.5;
  }
  /** The tail's sway: `a` 0 still, 1 happy wag, -1 a low droop. */
  function wag(t, a = 0.4) {
    tail.forEach((l, k) => {
      if (k === 0) { l.rotation.x = a < 0 ? -0.25 : -0.9; return; }
      l.rotation.x = a < 0 ? 0.05 : 0.22;
      l.rotation.z = Math.sin(t * 6 - k * 0.7) * 0.18 * Math.abs(a) * (a < 0 ? 0.3 : 1);
    });
  }
  /** Shocked: the O mouth, arms flung up. */
  function shock(p) {
    face(p >= 0.5 ? 'oh' : 'smile');
    if (p > 0) arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.z = sx * 2.3 * p; shoulder.rotation.x = -0.4 * p; elbow.rotation.z = sx * 0.6 * p; });
  }
  function angry(p) { if (p > 0.3) face('angry'); }
  /** Back to standing, smiling, goggles up. */
  function rest() {
    body.position.set(0, 0.15, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0); head.position.set(0, 0.33, 0.01);
    legs.forEach((l) => l.rotation.set(0, 0, 0));
    arms.forEach(({ shoulder, elbow }) => { shoulder.rotation.set(0, 0, 0); elbow.rotation.set(0, 0, 0); });
    face('smile'); look(0, 0); gogglesDown(0); tongueOut(0); wag(0, 0.4);
  }
  cat.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  rest();
  return Object.assign(cat, { body, head, arms, legs, tail, hat, face, blink, look, goggles: gogglesDown, tongue: tongueOut, tongueBone: tongue, wag, shock, angry, rest, dance() {} });
}
