/*
 * The device scene's phone, as real 3D: a titanium frame, a glass back with a
 * camera bump, a display that shows whatever the scene draws into it, and a
 * cover glass that catches the studio lights as the phone turns.
 *
 * Like the rest of the template, nothing here reads the clock. The scene sets
 * a pose and calls draw(); the same pose always gives the same frame.
 *
 * Only core three.js is used. The studio light is built rather than loaded:
 * see common3d.js.
 */
import * as THREE from 'three';
import { roundedPlane, slab, studio } from './common3d.js';

/** An iPhone 15 Pro's proportions, in decimetres: 71.6 x 147.6 x 8.3 mm. */
const W = 0.716, H = 1.476, D = 0.083, R = 0.118;
const BEZEL = 0.026;
/** The display texture: 720x1560 is the 9:19.5 of a modern phone, sharp at the size it appears. */
export const SCREEN_W = 720, SCREEN_H = 1560;

/**
 * Builds the phone into `canvas`. Returns the 2D canvas that is its display —
 * draw into it, then call draw(pose) — or null when WebGL is unavailable, in
 * which case the scene keeps its CSS phone.
 */
export function createPhone(
  canvas,
  {
    accent = '#D3A426',
    frame = '#8E9094',
    /** Display inset, in the units above. The default suits the ads; a current iPhone's is about 0.012. */
    bezel = BEZEL,
    /** Higher reads as brushed titanium rather than a mirror: the frame shows its colour, not the room. */
    metalRoughness = 0.26,
    /** How strongly the frame reflects the studio. */
    metalShine = 1,
  } = {},
) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(canvas.width, canvas.height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.environment = studio(renderer, accent);

  // Framed like the CSS phone it replaces: ~1010px tall, centred a little below the middle.
  const camera = new THREE.PerspectiveCamera(22, canvas.width / canvas.height, 0.1, 100);
  camera.position.set(0, 0, 7.22);

  const phone = new THREE.Group();
  scene.add(phone);

  const titanium = new THREE.MeshPhysicalMaterial({
    color: frame, metalness: 1, roughness: metalRoughness, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: metalShine,
  });
  const backGlass = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(frame).multiplyScalar(0.55), metalness: 0.1, roughness: 0.55, clearcoat: 1, clearcoatRoughness: 0.12 });
  phone.add(new THREE.Mesh(slab(W, H, R, D, 0.018), [backGlass, titanium]));

  // Front: black glass edge to edge, the display inset by the bezel, and a
  // reflective cover added on top — additive, so it brightens but never dims the screen.
  const front = D / 2;
  const blackGlass = new THREE.MeshPhysicalMaterial({ color: 0x030304, metalness: 0, roughness: 0.1, clearcoat: 1 });
  const face = new THREE.Mesh(roundedPlane(W - 0.012, H - 0.012, R - 0.006), blackGlass);
  face.position.z = front + 0.0006;
  phone.add(face);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = SCREEN_W;
  screenCanvas.height = SCREEN_H;
  const texture = new THREE.CanvasTexture(screenCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const display = new THREE.Mesh(
    roundedPlane(W - bezel * 2, H - bezel * 2, R - bezel * 0.8),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  display.position.z = front + 0.0012;
  phone.add(display);

  const cover = new THREE.Mesh(
    roundedPlane(W - 0.012, H - 0.012, R - 0.006),
    new THREE.MeshPhysicalMaterial({
      color: 0x000000, metalness: 0, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.6,
    }),
  );
  cover.position.z = front + 0.002;
  phone.add(cover);

  // Buttons: action and volume on the left, power on the right.
  const button = (x, y, len) => {
    const b = new THREE.Mesh(slab(0.012, len, 0.006, 0.03, 0.004), titanium);
    b.rotation.y = Math.PI / 2;
    b.position.set(x, y, 0);
    phone.add(b);
  };
  button(-W / 2 - 0.003, 0.43, 0.07);
  button(-W / 2 - 0.003, 0.28, 0.13);
  button(-W / 2 - 0.003, 0.12, 0.13);
  button(W / 2 + 0.003, 0.2, 0.2);

  // Camera plateau with three lenses, on the back.
  const plateau = new THREE.Mesh(slab(0.33, 0.33, 0.08, 0.03, 0.008), backGlass.clone());
  plateau.material.roughness = 0.2;
  plateau.position.set(-W / 2 + 0.2, H / 2 - 0.2, -D / 2 - 0.006);
  phone.add(plateau);
  const lensGlass = new THREE.MeshPhysicalMaterial({ color: 0x05070c, metalness: 0.2, roughness: 0.05, clearcoat: 1, iridescence: 0.6 });
  for (const [x, y] of [[-0.07, 0.07], [-0.07, -0.07], [0.075, 0]]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.03, 40), titanium);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(plateau.position.x + x, plateau.position.y + y, -D / 2 - 0.03);
    phone.add(ring);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.044, 40), lensGlass);
    lens.rotation.y = Math.PI;
    lens.position.set(ring.position.x, ring.position.y, -D / 2 - 0.0455);
    phone.add(lens);
  }

  const toRad = Math.PI / 180;
  return {
    screen: screenCanvas,
    /** For adding to the shot: things parented to `group` move with the phone. */
    scene,
    group: phone,
    camera,
    /** The display's size and its surface, in the phone's own units. */
    display: { width: W - bezel * 2, height: H - bezel * 2, z: front + 0.0012 },
    /**
     * rx/ry/rz in degrees, as the CSS phone used them; y in pixels of the
     * 1920-tall frame (positive is down); scale 1 is the resting size.
     */
    draw({ rx = 0, ry = 0, rz = 0, y = 0, scale = 1, screenChanged = true }) {
      if (screenChanged) texture.needsUpdate = true;
      phone.rotation.set(rx * toRad, -ry * toRad, -rz * toRad, 'YXZ');
      phone.position.y = -0.022 - (y / canvas.height) * 2.806;
      phone.scale.setScalar(scale);
      renderer.render(scene, camera);
    },
  };
}
