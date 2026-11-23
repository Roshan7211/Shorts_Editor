import * as THREE from 'three';
const TAU = Math.PI * 2;
const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
const put = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = shade(new THREE.Mesh(geo, mat)); m.position.set(x, y, z); parent.add(m); return m; };
const toy = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...extra });
const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc', '#b33a1e'];
/** The Wobbly Bridge's toy people: a pill in a bright shirt, a round head, dot eyes, swinging limbs. `worker` adds a
 * hard hat and a hi-vis vest. */
export function toyPerson(k, shirt, worker = false) {
  const p = new THREE.Group(), body = new THREE.Group(); p.add(body);
  const shirtM = toy(worker ? '#ff7a1a' : shirt ?? SHIRTS[k % SHIRTS.length]), skin = toy(SKIN[(k * 7) % SKIN.length]), hair = toy(HAIR[(k * 3) % HAIR.length], { roughness: 0.7 }), legM = toy(worker ? '#2d3540' : '#2f3a4a', { roughness: 0.7 });
  put(body, new THREE.CapsuleGeometry(0.082, 0.13, 6, 16), shirtM, 0, 0.36, 0);
  const head = put(body, new THREE.SphereGeometry(0.072, 20, 14), skin, 0, 0.565, 0);
  if (worker) {
    put(body, new THREE.SphereGeometry(0.084, 20, 10, 0, TAU, 0, Math.PI / 2), toy(k % 2 ? '#ffd21e' : '#f4f4f4', { roughness: 0.35 }), 0, 0.585, 0);
    put(body, new THREE.CylinderGeometry(0.1, 0.1, 0.012, 20), toy(k % 2 ? '#ffd21e' : '#f4f4f4', { roughness: 0.35 }), 0, 0.59, 0.01);
    for (const y of [0.33, 0.41]) put(body, new THREE.TorusGeometry(0.086, 0.008, 4, 24).rotateX(Math.PI / 2), toy('#e8e8e0', { emissive: '#555', roughness: 0.3 }), 0, y, 0);
  } else put(body, new THREE.SphereGeometry(0.077, 20, 10, 0, TAU, 0, Math.PI * 0.42).rotateX(-0.35), hair, 0, 0.565, 0);
  for (const s of [-1, 1]) put(body, new THREE.SphereGeometry(0.0115, 8, 6), new THREE.MeshBasicMaterial({ color: '#141414' }), s * 0.026, 0.575, 0.066);
  const legs = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.04, 0.25, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.033, 0.18, 4, 10).translate(0, -0.12, 0), legM); return h; });
  const arms = [-1, 1].map((s) => { const h = new THREE.Group(); h.position.set(s * 0.1, 0.46, 0); body.add(h); put(h, new THREE.CapsuleGeometry(0.025, 0.15, 4, 8).translate(0, -0.1, 0), shirtM); return h; });
  return Object.assign(p, {
    head, legs, arms, body,
    walk(t, a = 0.5) { const s = Math.sin(t * 9) * a; legs[0].rotation.x = s; legs[1].rotation.x = -s; arms[0].rotation.set(-s * 0.8, 0, 0); arms[1].rotation.set(s * 0.8, 0, 0); body.position.y = Math.abs(Math.sin(t * 9)) * 0.015; },
    still() { legs.forEach((l) => l.rotation.set(0, 0, 0)); arms.forEach((l) => l.rotation.set(0, 0, 0)); body.position.y = 0; body.rotation.set(0, 0, 0); },
    push() { arms.forEach((a) => a.rotation.set(-0.9, 0, 0)); body.rotation.x = 0.2; },
    wave(t) { arms[1].rotation.set(0, 0, 2.6 + 0.4 * Math.sin(t * 10)); },
  });
}
