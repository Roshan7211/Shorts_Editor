/*
 * Funny cartoon people of every shape, for "Kevin": a beanpole, a beach ball, a pear, a bulky giant, a tiny one.
 * Each is a jointed toy figure facing +z, feet on y = 0, in metres. Big eyes, big noses, rubbery proportions.
 *   const p = buildToon({ legLen, torsoH, torsoW, torsoD, headR, nose, skin, hair, hairStyle, top, bottom, ... });
 *   p.look(yaw, pitch)  p.lean(a)  p.arm('l'|'r', forward, outward, elbow)  p.talk(0..1)  p.mood(-1..1)  p.brows(-1..1)
 *   p.walk(phase, amount)  p.blink(0..1)  p.eyes(x, y)
 * Arms: forward is NEGATIVE shoulder x-rotation, `outward` swings the arm away from the body, `elbow` negative bends forward.
 */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const std = (c, r = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...extra });
const sph = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz);
const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 8, 16);
const sh = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };

export function buildToon(o = {}) {
  const {
    legLen = 0.8, torsoH = 0.6, torsoW = 0.22, torsoD = 0.16, headR = 0.14, nose = 1, armLen = 0.62, legR = 0.065, armR = 0.045,
    skin = '#f0c29a', hair = '#8a4a1c', hairStyle = 'tuft', top = '#3f8f6b', bottom = '#3a3f55', shoe = '#2a1a12', shoeScale = 1,
    moustache = null, glasses = false, hat = null, female = false, brow = '#4a2a12', robe = false, scale = 1, cheeks = true,
  } = o;
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const skinM = std(skin, 0.55), topM = std(top, 0.8), botM = std(bottom, 0.8), hairM = std(hair, 0.6), shoeM = std(shoe, 0.4);
  const put = (g, geo, m, x = 0, y = 0, z = 0, cast = true) => { const mesh = sh(new THREE.Mesh(geo, m), cast); mesh.position.set(x, y, z); g.add(mesh); return mesh; };

  // Legs (hips at y = legLen).
  const legs = {};
  const hipW = Math.max(torsoW * 0.45, 0.07);
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(s * hipW, legLen, 0); body.add(hip);
    const a = legLen * 0.5;
    put(hip, cap(legR, a - legR), botM, 0, -a / 2, 0);
    const knee = new THREE.Group(); knee.position.set(0, -a, 0); hip.add(knee);
    put(knee, cap(legR * 0.92, a - legR * 1.5), botM, 0, -a / 2 + 0.01, 0);
    const foot = put(knee, sph(legR * 1.5 * shoeScale, 1, 0.6, 1.9 * shoeScale), shoeM, 0, -a + legR * 0.7, legR * 1.2 * shoeScale);
    legs[s < 0 ? 'l' : 'r'] = { hip, knee, foot };
  }

  // Torso: pelvis + a big ellipsoid body (a robe hangs lower).
  const torso = new THREE.Group(); torso.position.set(0, legLen, 0); body.add(torso);
  put(torso, sph(1, torsoW * 1.04, torsoH * 0.28, torsoD * 1.04), botM, 0, 0.02, 0);
  put(torso, sph(1, torsoW, torsoH * 0.54, torsoD), topM, 0, torsoH * 0.5, 0);
  if (robe) put(torso, new THREE.CylinderGeometry(torsoW * 0.8, torsoW * 1.18, legLen * 0.55, 28, 1, true), std(top, 0.85, { side: THREE.DoubleSide }), 0, -legLen * 0.2, 0);
  put(torso, new THREE.CylinderGeometry(headR * 0.3, headR * 0.34, headR * 0.5, 14), skinM, 0, torsoH + headR * 0.08, 0, false);

  // Head.
  const head = new THREE.Group(); head.position.set(0, torsoH + headR * 0.85, 0); torso.add(head);
  put(head, sph(headR, 1, 1.07, 1), skinM, 0, 0, 0);
  const eyes = new THREE.Group(); head.add(eyes);
  const lids = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(s * headR * 0.36, headR * 0.16, headR * 0.82); head.add(eye);
    put(eye, sph(headR * 0.27, 1, 1.1, 0.7), std('#ffffff', 0.25), 0, 0, 0, false);
    put(eye, sph(headR * 0.15, 1, 1, 0.8), std('#15110f', 0.2), 0, 0, headR * 0.14, false);
    const lid = put(eye, sph(headR * 0.285, 1, 1.12, 0.74), std(skin, 0.55), 0, 0, 0.0, false); lid.scale.y = 0.001; lid.visible = false; lids.push(lid);
    const b = put(head, new THREE.BoxGeometry(headR * 0.42, headR * 0.07, headR * 0.06), std(brow, 0.6), s * headR * 0.36, headR * 0.56, headR * 0.86, false); b.userData.s = s; lids.push(b);
    if (cheeks) put(head, sph(headR * 0.13, 1, 0.7, 0.4), std('#ee8a8a', 0.6, { transparent: true, opacity: 0.55 }), s * headR * 0.62, -headR * 0.22, headR * 0.76, false);
    put(head, sph(headR * 0.22, 0.5, 1, 0.8), skinM, s * headR * 0.98, 0, 0, false);
  }
  const eyeBalls = []; head.children.forEach((c) => c.children?.length && c.userData.s === undefined && eyeBalls.push(c));
  put(head, sph(headR * 0.3 * nose, 0.72, 0.9, 1.15), std(new THREE.Color(skin).lerp(new THREE.Color('#e08070'), 0.28), 0.5), 0, -headR * 0.04, headR * 1.0, false);
  // Mouth: a dark opening that grows as they talk, and a curve that smiles or frowns.
  const mouth = new THREE.Group(); mouth.position.set(0, -headR * 0.5, headR * 0.9); head.add(mouth);
  const gape = put(mouth, sph(headR * 0.2, 1.1, 1, 0.3), std('#3a1215', 0.4), 0, 0, 0, false); gape.scale.y = 0.05;
  const curve = new THREE.Group(); mouth.add(curve);
  put(curve, new THREE.TorusGeometry(headR * 0.22, headR * 0.035, 8, 24, Math.PI), std('#6a2a2a', 0.5), 0, 0, headR * 0.02, false);
  if (moustache) for (const s of [-1, 1]) { const m = put(head, cap(headR * 0.11, headR * 0.32), std(moustache, 0.8), s * headR * 0.2, -headR * 0.3, headR * 0.95, false); m.rotation.z = Math.PI / 2 + s * 0.35; m.scale.set(1, 1, 0.8); }
  if (glasses) for (const s of [-1, 1]) put(head, new THREE.TorusGeometry(headR * 0.3, headR * 0.035, 8, 28), std('#222', 0.3, { metalness: 0.4 }), s * headR * 0.36, headR * 0.16, headR * 1.04, false);
  if (glasses) put(head, new THREE.BoxGeometry(headR * 0.2, headR * 0.035, headR * 0.035), std('#222', 0.3), 0, headR * 0.16, headR * 1.05, false);
  // Hair.
  const hairBits = {
    tuft: () => { put(head, sph(headR * 1.02, 1, 0.55, 1).rotateX(-0.5), hairM, 0, headR * 0.5, -headR * 0.15, false); for (let k = 0; k < 5; k++) { const sp = put(head, new THREE.ConeGeometry(headR * 0.16, headR * 0.55, 10), hairM, (k - 2) * headR * 0.28, headR * 1.12, -headR * 0.05, false); sp.rotation.z = (k - 2) * -0.28; } },
    mop: () => { put(head, sph(headR * 1.05, 1, 0.9, 1.04).translate(0, headR * 0.25, -headR * 0.12), hairM, 0, 0, 0, false); },
    bun: () => { put(head, sph(headR * 1.03, 1, 0.8, 1.02).translate(0, headR * 0.28, -headR * 0.12), hairM, 0, 0, 0, false); put(head, sph(headR * 0.4), hairM, 0, headR * 1.15, -headR * 0.2, false); },
    side: () => { put(head, sph(headR * 0.9, 0.45, 0.55, 0.8), hairM, -headR * 0.92, 0.0, -headR * 0.1, false); put(head, sph(headR * 0.9, 0.45, 0.55, 0.8), hairM, headR * 0.92, 0.0, -headR * 0.1, false); },
    long: () => { put(head, sph(headR * 1.06, 1, 0.9, 1.06).translate(0, headR * 0.2, -headR * 0.1), hairM, 0, 0, 0, false); put(head, cap(headR * 0.95, headR * 1.3), hairM, 0, -headR * 0.6, -headR * 0.5, false); },
    bald: () => { },
  };
  (hairBits[hairStyle] ?? hairBits.bald)();
  if (hairStyle === 'bald' && o.sideHair) hairBits.side();
  if (hat === 'cap') { put(head, sph(headR * 1.08, 1, 0.65, 1.08).translate(0, headR * 0.45, -headR * 0.05), std(o.hatColour ?? '#6a7a3a', 0.8), 0, 0, 0, false); put(head, new THREE.CylinderGeometry(headR * 0.9, headR * 0.9, headR * 0.06, 24, 1, false, 0, Math.PI).rotateY(-Math.PI / 2), std(o.hatColour ?? '#6a7a3a', 0.8), 0, headR * 0.5, headR * 0.85, false).scale.set(1, 1, 1.4); }
  if (hat === 'wide') { put(head, new THREE.CylinderGeometry(headR * 2.0, headR * 2.0, headR * 0.1, 40), std(o.hatColour ?? '#c9a45a', 0.8), 0, headR * 0.82, 0, false); put(head, sph(headR * 0.9, 1, 0.75, 1).translate(0, headR * 0.15, 0), std(o.hatColour ?? '#c9a45a', 0.8), 0, headR * 0.9, 0, false); put(head, new THREE.CylinderGeometry(headR * 0.93, headR * 0.93, headR * 0.12, 28), std('#b03030', 0.7), 0, headR * 1.0, 0, false); }
  if (hat === 'nightcap') { const c = put(head, new THREE.ConeGeometry(headR * 0.95, headR * 2.2, 24), std(o.hatColour ?? '#4a74c9', 0.85), 0, headR * 1.65, -headR * 0.35, false); c.rotation.x = -0.55; put(head, sph(headR * 0.22), std('#ffffff', 0.9), 0, headR * 2.4, -headR * 1.2, false); }
  if (hat === 'deer') { put(head, sph(headR * 1.08, 1, 0.65, 1.08).translate(0, headR * 0.45, -headR * 0.05), std('#8a6a3a', 0.85), 0, 0, 0, false); put(head, new THREE.BoxGeometry(headR * 0.5, headR * 0.05, headR * 0.6), std('#8a6a3a', 0.85), 0, headR * 0.55, headR * 0.95, false).rotation.x = 0.2; }

  // Arms.
  const arms = {};
  const sy = torsoH * 0.86, sxp = torsoW + armR * 0.6, ua = armLen * 0.5;
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group(); shoulder.position.set(s * sxp, sy, 0); torso.add(shoulder);
    put(shoulder, sph(armR * 1.25), topM, 0, 0, 0);
    put(shoulder, cap(armR, ua - armR), topM, 0, -ua / 2, 0);
    const elbow = new THREE.Group(); elbow.position.set(0, -ua, 0); shoulder.add(elbow);
    put(elbow, cap(armR * 0.9, ua - armR), topM, 0, -ua / 2, 0);
    const hand = put(elbow, sph(armR * 1.35), skinM, 0, -ua - armR * 0.3, 0);
    arms[s < 0 ? 'l' : 'r'] = { shoulder, elbow, hand, s };
  }

  root.scale.setScalar(scale);
  const api = {
    root, head, torso, arms, legs, skinM, topM,
    look(yaw = 0, pitch = 0) { head.rotation.set(pitch, yaw, 0); return api; },
    lean(a = 0, side = 0) { torso.rotation.set(a, 0, side); return api; },
    arm(side, fwd = 0, out = 0, elbow = 0) { const a = arms[side]; a.shoulder.rotation.set(-fwd, 0, (side === 'r' ? 1 : -1) * out); a.elbow.rotation.set(-elbow, 0, 0); return api; },
    talk(v = 0) { gape.scale.y = 0.05 + 1.1 * v; return api; },
    mood(m = 0) { curve.rotation.z = m >= 0 ? Math.PI : 0; curve.scale.set(1, Math.max(0.05, Math.abs(m)), 1); curve.position.y = m >= 0 ? headR * 0.04 : -headR * 0.06; return api; },
    brows(a = 0) { lids.forEach((l) => { if (l.userData.s) { l.position.y = headR * (0.56 + 0.1 * Math.max(0, a)); l.rotation.z = l.userData.s * -0.45 * Math.min(0, a) + l.userData.s * 0.35 * Math.max(0, a) * -0.3; } }); return api; },
    blink(v = 0) { lids.forEach((l) => { if (!l.userData.s) { l.scale.y = 0.001 + 1.0 * v; l.visible = v > 0.02; } }); return api; },
    walk(phase = 0, amt = 0) {
      const a = Math.sin(phase) * 0.7 * amt, b = Math.sin(phase + Math.PI) * 0.7 * amt;
      legs.l.hip.rotation.x = a; legs.r.hip.rotation.x = b;
      legs.l.knee.rotation.x = Math.max(0, -a) * 0.9; legs.r.knee.rotation.x = Math.max(0, -b) * 0.9;
      body.position.y = Math.abs(Math.sin(phase)) * 0.04 * amt;
      if (amt > 0) { arms.l.shoulder.rotation.x = -b * 0.5; arms.r.shoulder.rotation.x = -a * 0.5; }
      return api;
    },
    rest() { api.arm('l', 0, 0.12, 0.05).arm('r', 0, 0.12, 0.05).look(0, 0).lean(0).talk(0).mood(0.4).brows(0).walk(0, 0); return api; },
  };
  api.rest();
  return api;
}

/** The cast. Every one a different shape. */
export const CAST = {
  // Kevin: a beanpole. Very tall, very thin, a small head, an enormous nose and ginger hair.
  kevin: { legLen: 1.05, torsoH: 0.62, torsoW: 0.2, torsoD: 0.14, headR: 0.15, nose: 1.5, armLen: 0.8, legR: 0.055, armR: 0.04, skin: '#f2c8a6', hair: '#d8601c', hairStyle: 'tuft', top: '#4f9a5a', bottom: '#4a4f6a', shoe: '#6a2a1a', shoeScale: 1.4, glasses: true },
  // The neighbour: a beach ball on two tiny legs with a giant white moustache.
  bob: { legLen: 0.42, torsoH: 0.78, torsoW: 0.52, torsoD: 0.46, headR: 0.2, nose: 1.3, armLen: 0.45, legR: 0.075, armR: 0.06, skin: '#efb08e', hair: '#ffffff', hairStyle: 'bald', sideHair: true, moustache: '#f4f1ea', top: '#c13a3a', bottom: '#d6c27a', shoe: '#e8d9a8', robe: true, shoeScale: 1.1 },
};
