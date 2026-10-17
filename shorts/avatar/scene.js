/*
 * The channel's profile picture: a laughing cartoon Earth on sunny yellow,
 * for Silly True Stories ("funny true stories from around the world").
 *
 * Drawn on the Short page like everything else, in the middle square of the
 * frame; `make.ts avatar --stills 1` draws it, and the square is cut out of
 * the still. It must read as a 40px circle in a feed, so it is one big shape,
 * one face, and strong colours: no words.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { canvasTexture, rng } from './common3d.js';

const { scene, camera, composer } = createStage({
  fov: 24,
  tint: '#fff2c4',
  backdrop: ['#ffd84a', '#ffc21f', '#ffad14'],
  envIntensity: 0.35,
  hemi: ['#ffffff', '#ffb347', 0.45],
  key: { color: '#ffffff', intensity: 2.6, position: [-5, 8, 10] },
  shadow: 4,
  bloom: [0.04, 0.3, 1.4],
});

/** The Earth's skin: blue sea, green and sandy land, a few white clouds, all as a toy would have them. */
const skin = canvasTexture(1024, 512, (g, w, h) => {
  const rand = rng(4);
  g.fillStyle = '#2f8cff';
  g.fillRect(0, 0, w, h);
  const blob = (cx, cy, r, colour) => {
    g.fillStyle = colour;
    g.beginPath();
    for (let k = 0; k <= 24; k++) {
      const a = (k / 24) * Math.PI * 2, rr = r * (0.75 + rand() * 0.45);
      g.lineTo(cx + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr);
    }
    g.fill();
  };
  // Continents, roughly where they are, as fat blobs.
  for (const [x, y, r] of [[230, 150, 70], [300, 330, 55], [520, 140, 60], [560, 270, 75], [700, 150, 90], [820, 340, 45], [140, 120, 40]]) {
    blob(x, y, r, '#47c46a');
    blob(x + 10, y + 8, r * 0.6, '#6fd67f');
    blob(x - 14, y - 6, r * 0.25, '#e9c46a');
  }
  g.fillStyle = '#ffffff';
  for (let k = 0; k < 14; k++) { g.globalAlpha = 0.85; blob(rand() * w, 40 + rand() * (h - 80), 14 + rand() * 18, '#ffffff'); }
  g.globalAlpha = 1;
});
skin.wrapS = THREE.RepeatWrapping;
const earth = new THREE.Group();
const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshPhysicalMaterial({ map: skin, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
ball.rotation.y = -1.9;
ball.castShadow = true;
earth.add(ball);

// The face: two big eyes looking up and to the side, and a laughing mouth.
const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.25 });
const black = new THREE.MeshPhysicalMaterial({ color: '#111111', roughness: 0.1, clearcoat: 1 });
for (const sx of [-1, 1]) {
  const eye = new THREE.Group();
  const ball2 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 24), white);
  ball2.scale.set(1, 1.18, 0.6);
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), black);
  pupil.position.set(0.035, 0.05, 0.1);
  pupil.scale.set(1, 1.15, 0.6);
  const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 8), white);
  glint.position.set(0.07, 0.1, 0.16);
  eye.add(ball2, pupil, glint);
  eye.position.set(sx * 0.27, 0.22, 0.9);
  eye.lookAt(sx * 0.27 * 3, 0.22 * 3, 3);
  earth.add(eye);
}
// A wide open laugh: a dark half-moon with a tongue in it, set into the sphere's front.
const laugh = new THREE.Shape();
laugh.moveTo(-0.38, 0);
laugh.quadraticCurveTo(0, 0.05, 0.38, 0);
laugh.quadraticCurveTo(0.33, -0.42, 0, -0.44);
laugh.quadraticCurveTo(-0.33, -0.42, -0.38, 0);
const mouth = new THREE.Mesh(new THREE.ExtrudeGeometry(laugh, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 4, curveSegments: 24 }), new THREE.MeshPhysicalMaterial({ color: '#5a0d16', roughness: 0.4, clearcoat: 0.6 }));
mouth.position.set(0, -0.12, 0.93);
mouth.rotation.x = -0.18;
// The tongue, at the bottom of the mouth, on its front face.
const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshStandardMaterial({ color: '#ff5d73', roughness: 0.4 }));
tongue.scale.set(1, 0.55, 1);
// The mouth leans forward at the bottom, so the tongue sits further out than the sphere.
tongue.position.set(0, -0.42, 1.105);
tongue.rotation.x = -0.18;
earth.add(mouth, tongue);
// Rosy cheeks.
for (const sx of [-1, 1]) {
  const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.1, 24), new THREE.MeshBasicMaterial({ color: '#ff4f7b', transparent: true, opacity: 0.6 }));
  cheek.position.set(sx * 0.52, -0.08, 0.86);
  cheek.lookAt(sx * 1.6, -0.25, 3);
  earth.add(cheek);
}
earth.rotation.set(0.06, -0.12, 0.1);
scene.add(earth);
// A soft shadow under it, so it sits on the yellow rather than floats.
const shade = new THREE.Mesh(new THREE.CircleGeometry(0.9, 48), new THREE.MeshBasicMaterial({ color: '#c97a00', transparent: true, opacity: 0.25 }));
shade.position.set(0.08, -1.12, -0.3);
shade.rotation.x = -Math.PI / 2;
shade.scale.set(1, 0.5, 1);
scene.add(shade);

// Far enough back that the whole Earth sits inside the circle a profile picture is cut to.
camera.position.set(0, 0.05, 11.6);
camera.lookAt(0, -0.03, 0);

finish({ duration: 1, render: () => composer.render(), loop: false });
