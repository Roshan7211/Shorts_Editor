/*
 * A cartoon hand that taps and drags on the 3D phone, for the social cut of
 * an app preview (never the App Store one: Apple asks previews not to show
 * "fingers tapping the screen").
 *
 * Stylised on purpose — soft, chunky and warm, like the hands in game ads —
 * because a realistic hand without a scanned model looks uncanny. It is built
 * with the fingertip at the origin, the index finger running down from it and
 * the palm below; place() then lays the tip on a point of the screen and tips
 * the hand back toward the camera, coming in from the lower right.
 *
 * Like the rest of the template, it holds no clock: the same pose always
 * gives the same frame.
 */
import * as THREE from 'three';

function blobTexture(inner = 'rgba(30,10,0,0.55)') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, 'rgba(30,10,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ribTexture(color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 32;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 32);
  for (let x = 0; x < 256; x += 16) {
    const grad = g.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.22)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    grad.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = grad;
    g.fillRect(x, 0, 16, 32);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/**
 * Builds the hand into the phone's group, so it moves with the phone, and its
 * light into the scene, so the phone's own highlights still turn with it.
 * `display` is the phone's screen (width, height, surface z) in the phone's
 * units, as phone3d.js reports it.
 */
export function createHand(scene, group, display, { skin = '#E2A07A', cuff = '#7E9C7E', sleeve = '#C4552B', size = 0.8 } = {}) {
  const hand = new THREE.Group();
  const skinMat = new THREE.MeshPhysicalMaterial({
    color: skin, roughness: 0.52, sheen: 0.7, sheenColor: new THREE.Color('#FFE2CC'), sheenRoughness: 0.45,
    clearcoat: 0.08, emissive: new THREE.Color('#5A2410'), emissiveIntensity: 0.08,
  });
  const nailMat = new THREE.MeshPhysicalMaterial({ color: '#EDB3A0', roughness: 0.3, clearcoat: 0.6 });
  const knitMat = new THREE.MeshPhysicalMaterial({ map: ribTexture(cuff), roughness: 0.85, sheen: 0.5, sheenColor: new THREE.Color('#ffffff') });
  const sleeveMat = new THREE.MeshPhysicalMaterial({ map: ribTexture(sleeve), roughness: 0.9, sheen: 0.4, sheenColor: new THREE.Color('#ffd0b0') });
  const add = (geo, mat, [x, y, z], rot = [0, 0, 0], scale = null) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rot[0], rot[1], rot[2]);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    hand.add(m);
    return m;
  };

  // Index finger: two chunky segments with a slight bend, tip at the origin.
  const R = 0.07;
  add(new THREE.CapsuleGeometry(R, 0.15, 8, 20), skinMat, [0, -(R + 0.075), 0]);
  add(new THREE.CapsuleGeometry(R * 1.06, 0.17, 8, 20), skinMat, [0.012, -0.34, 0.02], [0.18, 0, -0.05]);
  // Its nail, on the back of the finger, which faces the camera.
  add(new THREE.SphereGeometry(1, 24, 16), nailMat, [0, -0.07, R * 0.74], [0.15, 0, 0], [0.04, 0.05, 0.012]);
  // Palm: a soft, rounded mitt.
  add(new THREE.SphereGeometry(1, 40, 28), skinMat, [0.06, -0.62, 0.03], [0, 0, -0.08], [0.26, 0.25, 0.14]);
  // The other three fingers, curled under toward the screen.
  for (const [i, [x, y]] of [[0.15, -0.44], [0.24, -0.49], [0.31, -0.57]].entries()) {
    const r = R * (1 - i * 0.07);
    add(new THREE.CapsuleGeometry(r, 0.09, 8, 16), skinMat, [x, y, -0.07], [1.25, 0, -0.25 - i * 0.12]);
    // Knuckles, the part seen from behind.
    add(new THREE.SphereGeometry(r * 1.02, 20, 14), skinMat, [x, y + 0.02, 0.03]);
  }
  // Thumb, along the left side.
  add(new THREE.CapsuleGeometry(R * 1.05, 0.17, 8, 18), skinMat, [-0.19, -0.56, 0.0], [0.35, 0.2, -0.95]);
  // Wrist, a knit cuff, and the sleeve running out of the shot.
  add(new THREE.CapsuleGeometry(0.15, 0.12, 8, 20), skinMat, [0.07, -0.86, 0.03]);
  add(new THREE.CylinderGeometry(0.2, 0.215, 0.22, 40, 1, false), knitMat, [0.08, -1.03, 0.03]);
  add(new THREE.CylinderGeometry(0.232, 0.27, 1.8, 40, 1, false), sleeveMat, [0.09, -2.03, 0.03]);

  // Soft shadows on the glass: a small dark spot under the fingertip, and
  // the hand's broad shadow falling down and right.
  const tipShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, toneMapped: false }),
  );
  const handShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: blobTexture('rgba(30,10,0,0.42)'), transparent: true, depthWrite: false, toneMapped: false }),
  );
  for (const m of [tipShadow, handShadow]) {
    m.renderOrder = 2;
    group.add(m);
  }
  group.add(hand);

  // Light for skin and knit: the studio map alone suits metal and glass.
  const key = new THREE.DirectionalLight('#fff1e2', 0.95);
  key.position.set(-2, 3, 4);
  const fill = new THREE.HemisphereLight('#fff1e4', '#3a1a0c', 0.45);
  scene.add(key, key.target, fill);

  const sw = display.width;
  const sh = display.height;
  return {
    /**
     * u, v: where on the screen (0..1 from the top left); press 0 hovering to 1
     * touching; away 0 in place to 1 gone out of the shot to the lower right.
     */
    place({ u, v, press, away = 0, wobble = 0 }) {
      const visible = away < 0.999;
      hand.visible = tipShadow.visible = handShadow.visible = visible;
      if (!visible) return;
      const x = (u - 0.5) * sw;
      const y = (0.5 - v) * sh;
      const lift = 0.012 + (1 - press) * 0.1;
      const out = away * away;
      hand.position.set(x + out * 0.9, y - out * 1.6, display.z + lift + out * 0.5);
      hand.scale.setScalar(size);
      // Tipped back toward the camera and in from the lower right; a touch
      // flatter while pressing, as a finger leans into a tap.
      hand.rotation.set(-0.72 + press * 0.08 + wobble * 0.04, 0.12, 0.42 + wobble * 0.05, 'ZXY');
      const tipA = (0.55 + 0.45 * press) * (1 - away);
      tipShadow.position.set(x + 0.02 + (1 - press) * 0.03, y - 0.025 - (1 - press) * 0.05, display.z + 0.0025);
      tipShadow.scale.setScalar(0.16 + (1 - press) * 0.1);
      tipShadow.material.opacity = tipA;
      handShadow.position.set(x + 0.2 * size + out, y - 0.55 * size - out, display.z + 0.0024);
      handShadow.scale.set(0.75 * size, 0.9 * size, 1);
      handShadow.material.opacity = 0.75 * (1 - away);
    },
  };
}
