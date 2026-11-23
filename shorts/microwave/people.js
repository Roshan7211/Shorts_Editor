/*
 * The people: the channel's toy people (the Wobbly Bridge's dad, made by hand), dressed for each part. A pill of a
 * body, a round head with dot eyes behind round glasses or none, a grin that turns to an O when something goes
 * wrong, arms that bend at the elbow. Built at toy size (0.75 tall) and scaled by `size`.
 *
 *   const p = person({ shirt, tie, hair: 'band' | 'full' | 'bun', glasses, skirt, size });
 *   p.shock(0..1)  p.wave(t, 0..1)  p.lean(0..1)  p.walkPose(t, moving)  p.sit(0..1)  p.cheer(t, 0..1)
 */
import * as THREE from 'three';

export const SCALE = 2.2;

export function person({ shirt = '#9cc9f5', tie = '#d62828', skin = '#f1c7a0', hair = 'band', hairColour = '#8a6a4a', glasses = true, skirt = null, trousers = '#3b3f4a', coat = null, size = SCALE } = {}) {
  const who = new THREE.Group(), toy = new THREE.Group(), body = new THREE.Group();
  toy.scale.setScalar(size);
  who.add(toy);
  const m = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...extra });
  const shirtM = m(shirt), skinM = m(skin), legM = m(trousers, { roughness: 0.75 }), black = m('#151515', { roughness: 0.3 }), hairM = m(hairColour, { roughness: 0.8 });
  const mesh = (geo, mat, parent, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 12).translate(0, -(len / 2 + r) + r, 0);
  const legs = [-1, 1].map((sx) => {
    const hip = new THREE.Group(); hip.position.set(sx * 0.05, 0.27, 0);
    const knee = mesh(limb(0.038, 0.2), legM, hip, 0, 0, 0);
    mesh(new THREE.SphereGeometry(0.042, 12, 8).scale(1, 0.6, 1.5), black, hip, 0, -0.255, 0.015);
    toy.add(hip); return hip;
  });
  body.position.y = 0.27;
  toy.add(body);
  const belly = mesh(new THREE.CapsuleGeometry(0.1, 0.12, 8, 20), coat ? m(coat) : shirtM, body, 0, 0.13, 0);
  belly.scale.set(1.12, 1, 1.12);
  if (skirt) { const s = mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.16, 24, 1, true), m(skirt, { side: THREE.DoubleSide }), body, 0, -0.03, 0); s.castShadow = true; }
  if (coat) { mesh(new THREE.BoxGeometry(0.06, 0.12, 0.01), shirtM, body, 0, 0.2, 0.108); }
  if (tie) { mesh(new THREE.BoxGeometry(0.03, 0.15, 0.012), m(tie), body, 0, 0.17, 0.112).rotation.x = -0.12; mesh(new THREE.BoxGeometry(0.045, 0.03, 0.015), m(tie), body, 0, 0.255, 0.1); }
  const head = new THREE.Group();
  head.position.y = 0.34;
  body.add(head);
  mesh(new THREE.SphereGeometry(0.078, 24, 16), skinM, head, 0, 0, 0);
  if (hair === 'band') mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 24, Math.PI * 1.25).rotateX(Math.PI / 2).rotateY(Math.PI * 0.375 + Math.PI), hairM, head, 0, -0.01, -0.005);
  if (hair === 'full' || hair === 'bun') mesh(new THREE.SphereGeometry(0.083, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5).rotateX(-0.3), hairM, head, 0, 0.006, -0.006);
  if (hair === 'bun') mesh(new THREE.SphereGeometry(0.04, 16, 12), hairM, head, 0, 0.07, -0.05);
  if (hair === 'full') mesh(new THREE.BoxGeometry(0.05, 0.008, 0.01), hairM, head, 0, -0.012, 0.077);
  for (const sx of [-1, 1]) {
    if (glasses) mesh(new THREE.TorusGeometry(0.019, 0.004, 6, 16), black, head, sx * 0.028, 0.012, 0.074);
    mesh(new THREE.SphereGeometry(0.008, 8, 6), black, head, sx * 0.028, 0.012, 0.072);
  }
  if (glasses) mesh(new THREE.BoxGeometry(0.02, 0.004, 0.004), black, head, 0, 0.014, 0.077);
  // Brows, which go up when he is surprised and down when he is cross.
  const brows = [-1, 1].map((sx) => mesh(new THREE.BoxGeometry(0.03, 0.006, 0.006), hair === 'band' ? black : hairM, head, sx * 0.028, 0.042, 0.07));
  const grin = mesh(new THREE.TorusGeometry(0.022, 0.005, 6, 16, Math.PI), black, head, 0, -0.02, 0.07);
  grin.rotation.z = Math.PI;
  const oh = mesh(new THREE.TorusGeometry(0.014, 0.006, 8, 16), black, head, 0, -0.026, 0.072);
  oh.visible = false;
  const flat = mesh(new THREE.BoxGeometry(0.032, 0.005, 0.005), black, head, 0, -0.026, 0.074);
  flat.visible = false;
  const arms = [-1, 1].map((sx) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.12, 0.22, 0);
    mesh(limb(0.03, 0.11), coat ? m(coat) : shirtM, shoulder, 0, 0, 0);
    const elbow = new THREE.Group();
    elbow.position.y = -0.13;
    mesh(limb(0.026, 0.1), skinM, elbow, 0, 0, 0);
    shoulder.add(elbow);
    body.add(shoulder);
    return { shoulder, elbow, sx };
  });

  function rest() {
    body.position.set(0, 0.27, 0); body.rotation.set(0, 0, 0); head.rotation.set(0, 0, 0);
    legs.forEach((h) => h.rotation.set(0, 0, 0));
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.set(0, 0, sx * 0.12); elbow.rotation.set(0, 0, 0); });
    grin.visible = true; oh.visible = false; flat.visible = false;
    brows.forEach((b, k) => { b.position.y = 0.042; b.rotation.z = 0; });
  }
  /** Shocked: mouth an O, brows up, arms up. */
  function shock(p) {
    if (p <= 0) return;
    grin.visible = p < 0.5; oh.visible = p >= 0.5;
    brows.forEach((b) => { b.position.y = 0.042 + 0.014 * p; });
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.z = sx * 2.3 * p; shoulder.rotation.x = -0.4 * p; elbow.rotation.z = sx * 0.6 * p; });
  }
  /** Cross: a flat mouth, brows down and in. */
  function cross(p) {
    if (p <= 0) return;
    grin.visible = p < 0.5; flat.visible = p >= 0.5;
    brows.forEach((b, k) => { b.rotation.z = (k ? 1 : -1) * 0.5 * p; b.position.y = 0.038; });
  }
  /** Glum: a flat mouth, head down, shoulders in. */
  function glum(p) {
    if (p <= 0) return;
    grin.visible = p < 0.5; flat.visible = p >= 0.5;
    head.rotation.x = 0.35 * p;
    arms.forEach(({ shoulder, sx }) => { shoulder.rotation.z = sx * 0.04; shoulder.rotation.x = 0.15 * p; });
  }
  /** A wave with the right arm. */
  function wave(t, p) {
    if (p <= 0) return;
    const { shoulder, elbow } = arms[1];
    shoulder.rotation.z = 2.4 * p; elbow.rotation.z = (0.4 + 0.35 * Math.sin(t * 14)) * p;
  }
  /** Both arms up, bouncing: hooray. */
  function cheer(t, p) {
    if (p <= 0) return;
    grin.visible = true; oh.visible = false;
    body.position.y = 0.27 + Math.abs(Math.sin(t * 9)) * 0.03 * p;
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.z = sx * (2.5 + 0.15 * Math.sin(t * 9)) * p; elbow.rotation.z = sx * 0.2 * p; });
  }
  /** Leaning back with a shoulder on a wall behind: the body tips, the arms fold. */
  function lean(p) {
    if (p <= 0) return;
    body.rotation.x = -0.22 * p; body.rotation.z = 0.06 * p;
    head.rotation.x = 0.15 * p;
    // Hands behind him, flat on the wall.
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.x = 0.45 * p; shoulder.rotation.z = sx * 0.2 * p; elbow.rotation.x = 0.3 * p; });
  }
  /** Sitting: the legs out in front, the body down. */
  function sit(p) {
    if (p <= 0) return;
    legs.forEach((h) => { h.rotation.x = -1.5 * p; });
    body.rotation.x = 0.05 * p;
  }
  /** Walking: arms swing, legs step, a little bob. */
  function walkPose(t, moving = 1) {
    const sw = Math.sin(t * 9) * moving;
    legs.forEach((h, k) => { h.rotation.x = (k ? 1 : -1) * 0.45 * sw; });
    arms.forEach(({ shoulder, sx }) => { shoulder.rotation.x = sx * 0.5 * sw; shoulder.rotation.z = sx * 0.12; });
    body.position.y = 0.27 + Math.abs(Math.sin(t * 9)) * 0.012 * moving;
  }
  /** Both hands forward, holding something in front of the chest at `reach` 0..1. */
  function hold(p, reach = 1) {
    if (p <= 0) return;
    arms.forEach(({ shoulder, elbow, sx }) => { shoulder.rotation.x = -1.0 * p * reach; shoulder.rotation.z = sx * 0.25 * p; elbow.rotation.x = -0.6 * p; });
  }
  rest();
  return Object.assign(who, { toy, body, head, arms, legs, rest, shock, cross, glum, wave, cheer, lean, sit, walkPose, hold });
}
