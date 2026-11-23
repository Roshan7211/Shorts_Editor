/*
 * The crowd that comes to push the Bean: the channel's toy people (a pill of a body in a bright shirt, round head,
 * hair, dot eyes, swinging limbs) at real size, ~1.72 m, drawn as instances so there can be hundreds. The scene
 * poses each one every frame with pose(i, {...}) and then commit().
 */
import * as THREE from 'three';

// The toy proportions of shorts/cheesegrater-bolts/people.js; `size` scales them (1 = the London toy world's people).
const SHIRTS = ['#e63946', '#f4a261', '#2a9d8f', '#457b9d', '#e9c46a', '#8d5bd6', '#ff7aa2', '#3fbf6f', '#1d3557', '#ff9f1c', '#f1faee', '#6c757d', '#c0392b', '#16a085'];
const SKIN = ['#f6d3b3', '#e8b48f', '#c98b62', '#9b6845', '#6e4630', '#f1c7a0'];
const HAIR = ['#2b1d14', '#5a3a22', '#c8a050', '#1b1b1b', '#8a4b2a', '#d9d4cc', '#b33a1e'];
const LEGS = ['#2f3a4a', '#3a3a3a', '#4a5a7a', '#5a4a3a', '#1f2833'];

export function buildCrowd(count = 250, S = 1) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 });
  const dark = new THREE.MeshBasicMaterial({ color: '#141414' });
  const geos = {
    body: new THREE.CapsuleGeometry(0.082 * S, 0.13 * S, 6, 16),
    head: new THREE.SphereGeometry(0.072 * S, 20, 14),
    hair: new THREE.SphereGeometry(0.077 * S, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.42).rotateX(-0.35),
    eye: new THREE.SphereGeometry(0.0115 * S, 8, 6),
    leg: new THREE.CapsuleGeometry(0.033 * S, 0.18 * S, 4, 10).translate(0, -0.12 * S, 0),
    arm: new THREE.CapsuleGeometry(0.025 * S, 0.15 * S, 4, 8).translate(0, -0.1 * S, 0),
  };
  const mk = (geo, m, n) => { const im = new THREE.InstancedMesh(geo, m, n); im.castShadow = m !== dark; im.receiveShadow = true; im.frustumCulled = false; g.add(im); return im; };
  const M = { body: mk(geos.body, mat, count), head: mk(geos.head, mat, count), hair: mk(geos.hair, mat, count), eye: mk(geos.eye, dark, count * 2), leg: mk(geos.leg, mat, count * 2), arm: mk(geos.arm, mat, count * 2) };
  const c = new THREE.Color();
  let s = 99; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < count; i++) {
    const shirt = SHIRTS[Math.floor(r() * SHIRTS.length)], skin = SKIN[Math.floor(r() * SKIN.length)], hair = HAIR[Math.floor(r() * HAIR.length)], legs = LEGS[Math.floor(r() * LEGS.length)];
    M.body.setColorAt(i, c.set(shirt)); M.head.setColorAt(i, c.set(skin)); M.hair.setColorAt(i, c.set(hair));
    for (const k of [0, 1]) { M.leg.setColorAt(i * 2 + k, c.set(legs)); M.arm.setColorAt(i * 2 + k, c.set(shirt)); }
  }
  // A rig of empty objects, posed per person and read back as matrices.
  const root = new THREE.Object3D(), body = new THREE.Object3D(); root.add(body);
  const part = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x * S, y * S, z * S); body.add(o); return o; };
  const P = { body: part(0, 0.36, 0), head: part(0, 0.565, 0), hair: part(0, 0.565, 0), eyes: [part(-0.026, 0.575, 0.066), part(0.026, 0.575, 0.066)], legs: [part(-0.04, 0.25, 0), part(0.04, 0.25, 0)], arms: [part(-0.1, 0.46, 0), part(0.1, 0.46, 0)] };
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  /**
   * Poses person i: `at` (feet), `yaw` (facing, radians round y; 0 faces +z), `walk` stride phase (radians) and
   * `stride` (0 standing), `lean` forward (radians), `reach` 0 arms down .. 1 arms straight out in front, `hide`.
   */
  function pose(i, { at, yaw = 0, walk = 0, stride = 0, lean = 0, reach = 0, hide = false }) {
    if (hide) { for (const [k, n] of [['body', 1], ['head', 1], ['hair', 1], ['eye', 2], ['leg', 2], ['arm', 2]]) for (let j = 0; j < n; j++) M[k].setMatrixAt(i * n + j, hidden); return; }
    root.position.copy(at); root.rotation.set(0, yaw, 0);
    body.rotation.set(lean, 0, 0); body.position.y = Math.abs(Math.sin(walk)) * 0.04 * stride;
    const sw = Math.sin(walk) * 0.55 * stride;
    P.legs[0].rotation.set(sw - lean * 0.6, 0, 0); P.legs[1].rotation.set(-sw - lean * 0.6, 0, 0);
    P.arms.forEach((a, k) => a.rotation.set(-reach * 1.55 + (k ? sw : -sw) * 0.8 * (1 - reach), 0, (k ? 1 : -1) * 0.08 * (1 - reach)));
    root.updateMatrixWorld(true);
    M.body.setMatrixAt(i, P.body.matrixWorld); M.head.setMatrixAt(i, P.head.matrixWorld); M.hair.setMatrixAt(i, P.hair.matrixWorld);
    P.eyes.forEach((e, k) => M.eye.setMatrixAt(i * 2 + k, e.matrixWorld));
    P.legs.forEach((l, k) => M.leg.setMatrixAt(i * 2 + k, l.matrixWorld));
    P.arms.forEach((a, k) => M.arm.setMatrixAt(i * 2 + k, a.matrixWorld));
  }
  function commit() { for (const im of Object.values(M)) { im.instanceMatrix.needsUpdate = true; } }
  return Object.assign(g, { pose, commit, count });
}
