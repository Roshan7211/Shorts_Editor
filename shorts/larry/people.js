/*
 * The people of "The Millennium Dome diamond raid": toys, not people. The hand-made dad from Tower Bridge (a pill of a body, a
 * round head, round glasses, legs and arms that swing), with what each part of the story needs him to wear: a porter's
 * cap, an old-fashioned hat; and his hair and skin in any colour. No real person is shown.
 */
import * as THREE from 'three';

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

const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.55, ...extra });
const put = (parent, geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };

/**
 * A toy person: the dad with his shirt and tie, hair, skin and trousers in the colours asked for, and angry brows
 * that `angry(p)` lowers in. `hair: null` leaves him bald on top as he is; the band round the back takes the colour.
 */
export function person({ shirt = '#9cc9f5', tie = '#d62828', hair = '#8a6a4a', skin = '#f1c7a0', trousers = '#3b3f4a' } = {}) {
  const d = buildDad();
  d.dress(shirt, tie);
  d.traverse((o) => {
    if (!o.isMesh) return;
    const h = o.material.color.getHexString();
    if (h === '8a6a4a') { o.material = o.material.clone(); o.material.color.set(hair); o.userData.hair = true; }
    else if (h === 'f1c7a0') { o.material = o.material.clone(); o.material.color.set(skin); }
    else if (h === '3b3f4a') { o.material = o.material.clone(); o.material.color.set(trousers); }
  });
  d.hairColour = hair;
  const brows = new THREE.Group();
  brows.position.set(0, 0.04, 0.072);
  d.head.add(brows);
  for (const sx of [-1, 1]) { const b = put(brows, new THREE.BoxGeometry(0.03, 0.007, 0.006), toy('#1a1a1a'), sx * 0.028, 0, 0); b.rotation.z = sx * 0.45; }
  brows.visible = false;
  d.angry = (p) => { brows.visible = p > 0.3; brows.position.y = 0.045 - 0.01 * p; };
  d.legs = d.children.filter((o) => o.isGroup && o !== d.body).slice(0, 2);
  return d;
}

/** Hair on top, for a person who is not bald: a cap of it, or a bob that comes down past the ears. */
export function hairdo(d, colour, bob = false) {
  // The bald man's band of hair round the back goes: from the side it looked like a moustache.
  d.traverse((o) => { if (o.userData.hair) o.visible = false; });
  const m = toy(colour, { roughness: 0.7 });
  const cap = put(d.head, new THREE.SphereGeometry(0.083, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.36), m, 0, 0.004, -0.004);
  cap.scale.set(1, 1.05, 1.02);
  if (bob) put(d.head, new THREE.SphereGeometry(0.088, 24, 14, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5, 0.2, Math.PI * 0.5), m, 0, -0.004, -0.004);
  return d;
}

/** A long coat over the shirt, open at the front: a lab coat, a robe. `length` is how far down the legs it goes. */
function skirt(d, colour, length, flare = 0.15) {
  const m = toy(colour, { roughness: 0.8, side: THREE.DoubleSide });
  const s = put(d.body, new THREE.CylinderGeometry(0.117, flare, length, 24, 1, true, 0.35, Math.PI * 2 - 0.7), m, 0, 0.06 - length / 2, 0);
  s.rotation.y = Math.PI;
  return s;
}

/** The chemist's white lab coat, buttoned over shirt and tie. */
export function labCoat(d) {
  d.dress('#f3f2ee', '#2a4a7a');
  skirt(d, '#f3f2ee', 0.2);
  return d;
}

/** A judge of the Court of Appeal: a black robe to the floor, white bands at the neck; no wig in a civil court since 2008. */
export function judgeRobe(d) {
  d.dress('#1b1b22', '#f4f4f4');
  skirt(d, '#1b1b22', 0.3, 0.16);
  return d;
}

/** A barrister: a black gown and the grey-white horsehair wig, rolled at the sides, with a little tail behind. */
export function barrister(d) {
  d.dress('#1b1b22', '#f4f4f4');
  skirt(d, '#1b1b22', 0.2);
  const m = toy('#e9e4da', { roughness: 0.9 });
  const wig = new THREE.Group(); wig.position.y = 0.012; d.head.add(wig);
  const top = put(wig, new THREE.SphereGeometry(0.086, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), m, 0, 0, -0.005);
  top.scale.set(1.04, 1.1, 1.06);
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) { const r = put(wig, new THREE.TorusGeometry(0.014, 0.007, 8, 14), m, sx * 0.083, -0.012 - k * 0.019, -0.012); r.rotation.y = Math.PI / 2; }
  put(wig, new THREE.CylinderGeometry(0.012, 0.016, 0.06, 10), m, 0, -0.05, -0.08).rotation.x = 0.3;
  d.wig = wig;
  return d;
}

/** A crisp maker: an apron and a paper cap. */
export function crispMaker(d, shirt) {
  d.dress(shirt, '#f1f1f1');
  const apron = put(d.body, new THREE.BoxGeometry(0.18, 0.26, 0.012), toy('#f4f2ea', { roughness: 0.9 }), 0, 0.05, 0.118);
  apron.rotation.x = 0.06;
  const cap = put(d.head, new THREE.CylinderGeometry(0.075, 0.08, 0.05, 20), toy('#ffffff', { roughness: 0.9 }), 0, 0.075, 0);
  cap.rotation.x = -0.1;
  return d;
}

/** A cardigan over the shirt, for Fred at home. */
export function cardigan(d) {
  d.dress('#8a5a3a', '#e8dcc4');
  return d;
}

/** A peaked cap, for the shop's porters. */
export function cap(d, colour) {
  const g = new THREE.Group(); g.position.y = 0.05; d.head.add(g);
  put(g, new THREE.CylinderGeometry(0.08, 0.082, 0.045, 20), toy(colour), 0, 0, 0);
  put(g, new THREE.BoxGeometry(0.13, 0.01, 0.07), toy('#111111'), 0, -0.02, 0.07);
  return d;
}

/** An old-fashioned hat: a trilby for a man, a little round hat with a band for a woman. */
export function oldHat(d, colour, round = false) {
  const g = new THREE.Group(); g.position.y = 0.055; d.head.add(g);
  if (round) {
    put(g, new THREE.SphereGeometry(0.075, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), toy(colour), 0, 0, 0);
    put(g, new THREE.TorusGeometry(0.075, 0.008, 6, 24).rotateX(Math.PI / 2), toy('#f2e6c8'), 0, 0.005, 0);
  } else {
    put(g, new THREE.CylinderGeometry(0.06, 0.068, 0.07, 18), toy(colour), 0, 0.03, 0);
    put(g, new THREE.CylinderGeometry(0.11, 0.11, 0.01, 22), toy(colour), 0, 0, 0);
    put(g, new THREE.CylinderGeometry(0.069, 0.069, 0.015, 18), toy('#1a1a1a'), 0, 0.008, 0);
  }
  return d;
}

/** A raider: dark clothes, a black balaclava with a hole for the face, black gloves. Toys, not the real men. */
export function raider(d) {
  d.dress('#22252b', '#22252b');
  d.traverse((o) => { if (o.userData.hair) o.visible = false; });
  const m = toy('#14161a', { roughness: 0.9 });
  const hood = put(d.head, new THREE.SphereGeometry(0.084, 24, 16, Math.PI / 2 + 0.55, Math.PI * 2 - 1.1, 0, Math.PI * 0.8), m, 0, 0.002, -0.002);
  hood.rotation.y = 0;
  put(d.head, new THREE.SphereGeometry(0.084, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.3), m, 0, 0.004, 0);
  d.arms.forEach(({ elbow }) => put(elbow, new THREE.SphereGeometry(0.03, 12, 10), m, 0, -0.13, 0));
  return d;
}

/** A cleaner: a pale blue tabard over the shirt and a matching cap. Underneath, a police officer. */
export function cleaner(d) {
  d.dress('#8fc3e8', '#8fc3e8');
  const tabard = put(d.body, new THREE.BoxGeometry(0.2, 0.24, 0.012), toy('#5aa0d8', { roughness: 0.8 }), 0, 0.12, 0.112);
  tabard.rotation.x = 0.05;
  put(d.body, new THREE.BoxGeometry(0.2, 0.24, 0.012), toy('#5aa0d8', { roughness: 0.8 }), 0, 0.12, -0.112);
  return cap(d, '#5aa0d8');
}

/** An armed officer revealed: a black vest over the shirt, POLICE on it, a black cap. */
export function police(d) {
  const vest = new THREE.Group(); d.body.add(vest);
  put(vest, new THREE.CylinderGeometry(0.122, 0.118, 0.2, 20, 1, true), toy('#16181c', { roughness: 0.7, side: THREE.DoubleSide }), 0, 0.15, 0);
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.font = '900 52px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POLICE', 128, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const word = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.038), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
  word.position.set(0, 0.17, 0.124); vest.add(word);
  const back = word.clone(); back.position.z = -0.124; back.rotation.y = Math.PI; vest.add(back);
  vest.visible = false;
  d.vest = vest;
  return d;
}

/** A Downing Street officer: a black jacket, a white shirt and black tie, a peaked cap with the black-and-white check. */
export function constable(d) {
  d.dress('#14161c', '#14161c');
  put(d.body, new THREE.BoxGeometry(0.06, 0.08, 0.01), toy('#f4f4f4'), 0, 0.235, 0.105);
  const c = new THREE.Group(); c.position.set(0, 0.05, 0); d.head.add(c);
  put(c, new THREE.CylinderGeometry(0.085, 0.08, 0.05, 24), toy('#111216', { roughness: 0.6 }), 0, 0.02, 0);
  const band = document.createElement('canvas'); band.width = 256; band.height = 16;
  const g = band.getContext('2d'); for (let x = 0; x < 32; x++) for (let y = 0; y < 2; y++) { g.fillStyle = (x + y) % 2 ? '#111111' : '#f4f4f4'; g.fillRect(x * 8, y * 8, 8, 8); }
  const t = new THREE.CanvasTexture(band); t.colorSpace = THREE.SRGBColorSpace;
  put(c, new THREE.CylinderGeometry(0.081, 0.081, 0.02, 32, 1, true), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 0.0, 0);
  const peak = put(c, new THREE.CylinderGeometry(0.06, 0.06, 0.006, 20, 1, false, -Math.PI / 2, Math.PI), toy('#08080a', { roughness: 0.25 }), 0, -0.006, 0.05);
  peak.rotation.x = 0.15;
  put(c, new THREE.BoxGeometry(0.02, 0.022, 0.004), new THREE.MeshStandardMaterial({ color: '#c8c8c8', metalness: 1, roughness: 0.3 }), 0, 0.025, 0.084);
  return d;
}

/** A dark suit: jacket and trousers in `colour` over a white shirt; the tie stays. */
export function suit(d, colour = '#22262e', tie = '#6a1e2a') {
  d.dress(colour, tie);
  put(d.body, new THREE.BoxGeometry(0.05, 0.1, 0.01), toy('#f4f4f4'), 0, 0.22, 0.106);
  return d;
}

/** A removal man: navy overalls and a cap. */
export function mover(d) {
  d.dress('#2a3a6a', '#2a3a6a');
  return cap(d, '#2a3a6a');
}
