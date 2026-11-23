/*
 * Realistic-proportioned people (1.75 m): head on a neck, shoulders, jointed arms with hands, hips and knees, shoes.
 * Same small API as the toy people the other Shorts use: head, legs, arms, body, walk(t, a), still(), wave(t).
 */
import * as THREE from 'three';
const mat = (c, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
const SKIN = ['#f1c9a5', '#e0ac84', '#c68e63', '#a06b46', '#7a4e32', '#f6d6b8'];
const HAIR = ['#1d140d', '#4b2f1b', '#b58a46', '#0f0f10', '#7a4524', '#cfc9bf', '#8e2f17'];
const TROUSERS = ['#2b3442', '#3a3a3f', '#4a4036', '#1f2a3a', '#58606b', '#2f3b2e'];
const SHOES = ['#141414', '#2b1d14', '#e8e6e0', '#3a3f4a'];
const put = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };

export function realPerson(k, shirt, worker = false) {
  const p = new THREE.Group(), body = new THREE.Group(); p.add(body);
  const skin = mat(SKIN[(k * 7) % SKIN.length], 0.55), hair = mat(HAIR[(k * 3) % HAIR.length], 0.8);
  const top = mat(worker ? '#ff7a1a' : shirt, 0.75), trou = mat(worker ? '#2b3442' : TROUSERS[(k * 5) % TROUSERS.length], 0.8), shoe = mat(SHOES[(k * 11) % SHOES.length], 0.5);
  const female = k % 2 === 1;
  // Torso, a little wider at the shoulders, with a neck and head.
  put(body, new THREE.CapsuleGeometry(0.15, 0.36, 8, 16).scale(female ? 1.05 : 1.2, 1, 0.78), top, 0, 1.2, 0);
  put(body, new THREE.CapsuleGeometry(0.155, 0.1, 6, 14).scale(female ? 1.1 : 1.15, 1, 0.82), trou, 0, 0.93, 0);
  put(body, new THREE.CylinderGeometry(0.05, 0.058, 0.12, 12), skin, 0, 1.52, 0);
  const head = put(body, new THREE.SphereGeometry(0.105, 24, 18).scale(0.92, 1.08, 1), skin, 0, 1.66, 0.005);
  if (worker) {
    put(body, new THREE.SphereGeometry(0.118, 22, 12, 0, 6.283, 0, 1.5), mat(k % 2 ? '#ffd21e' : '#f4f4f4', 0.35), 0, 1.7, 0);
    put(body, new THREE.CylinderGeometry(0.13, 0.13, 0.012, 22), mat(k % 2 ? '#ffd21e' : '#f4f4f4', 0.35), 0, 1.695, 0.03);
    for (const y of [1.18, 1.32]) put(body, new THREE.TorusGeometry(0.19, 0.012, 6, 26).scale(1.15, 1, 0.8).rotateX(Math.PI / 2), mat('#e8e8e0', 0.3), 0, y, 0);
  } else {
    put(body, new THREE.SphereGeometry(0.112, 22, 14, 0, 6.283, 0, 1.45).scale(0.95, 1.05, 1.05), hair, 0, 1.675, -0.012);
    if (female) put(body, new THREE.CapsuleGeometry(0.075, 0.12, 6, 12), hair, 0, 1.58, -0.075);
  }
  for (const s of [-1, 1]) put(body, new THREE.SphereGeometry(0.0095, 8, 6), mat('#111', 0.3), s * 0.036, 1.675, 0.098);
  put(body, new THREE.ConeGeometry(0.014, 0.03, 8).rotateX(Math.PI / 2), skin, 0, 1.655, 0.11);
  // Legs: hip, thigh, knee, shin, shoe.
  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group(); hip.position.set(s * 0.085, 0.92, 0); body.add(hip);
    put(hip, new THREE.CapsuleGeometry(0.068, 0.34, 6, 12).translate(0, -0.25, 0), trou);
    const knee = new THREE.Group(); knee.position.y = -0.47; hip.add(knee);
    put(knee, new THREE.CapsuleGeometry(0.056, 0.34, 6, 12).translate(0, -0.22, 0), trou);
    put(knee, new THREE.BoxGeometry(0.095, 0.07, 0.25).translate(0, -0.46, 0.05), shoe);
    hip.knee = knee; return hip;
  });
  // Arms: shoulder, upper arm, elbow, forearm, hand.
  const arms = [-1, 1].map((s) => {
    const sh = new THREE.Group(); sh.position.set(s * (female ? 0.2 : 0.235), 1.4, 0); body.add(sh);
    put(sh, new THREE.CapsuleGeometry(0.048, 0.24, 6, 10).translate(0, -0.17, 0), top);
    const el = new THREE.Group(); el.position.y = -0.33; sh.add(el);
    put(el, new THREE.CapsuleGeometry(0.04, 0.22, 6, 10).translate(0, -0.15, 0), worker || k % 3 === 0 ? top : skin);
    put(el, new THREE.SphereGeometry(0.042, 12, 10), skin, 0, -0.32, 0);
    sh.elbow = el; return sh;
  });
  const set = (a, b, c, d) => { legs[0].rotation.x = a; legs[1].rotation.x = b; legs[0].knee.rotation.x = c; legs[1].knee.rotation.x = d; };
  return Object.assign(p, {
    head, legs, arms, body,
    walk(t, a = 0.5) {
      const s = Math.sin(t * 9), c = Math.cos(t * 9), sw = a * 0.7;
      set(s * sw, -s * sw, Math.max(0, -c) * 0.55 * (s > 0 ? 0 : 1) + Math.max(0, c * -s) * 0.3, Math.max(0, -c) * 0.55 * (s < 0 ? 0 : 1) + Math.max(0, c * s) * 0.3);
      arms[0].rotation.set(-s * sw * 0.8, 0, 0.05); arms[1].rotation.set(s * sw * 0.8, 0, -0.05); arms[0].elbow.rotation.x = -0.25; arms[1].elbow.rotation.x = -0.25;
      body.position.y = Math.abs(Math.sin(t * 9)) * 0.02;
    },
    still() { set(0, 0, 0, 0); arms.forEach((a) => { a.rotation.set(0, 0, 0); a.elbow.rotation.set(-0.15, 0, 0); }); body.position.y = 0; body.rotation.set(0, 0, 0); },
    push() { arms.forEach((a) => a.rotation.set(-0.9, 0, 0)); body.rotation.x = 0.1; },
    wave(t) { arms[1].rotation.set(0, 0, 2.7 + 0.35 * Math.sin(t * 10)); arms[1].elbow.rotation.x = -0.3; },
  });
}
