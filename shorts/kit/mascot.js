/*
 * The channel's mascot: the laughing cartoon Earth from the profile picture,
 * for the short "post-credit" beat every video ends on. One unit across.
 *
 * `pose(t, {look, bounce})` animates it: `look` turns its eyes (and a little
 * of its body) from -1, left, to 1, right; `bounce` 0..1 is a happy hop.
 */
import * as THREE from 'three';
import { canvasTexture, rng } from './common3d.js';

export function buildMascot() {
  const earth = new THREE.Group(), body = new THREE.Group();
  earth.add(body);
  const skin = canvasTexture(1024, 512, (g, w, h) => {
    const rand = rng(4);
    g.fillStyle = '#2f8cff';
    g.fillRect(0, 0, w, h);
    const blob = (cx, cy, r, colour) => {
      g.fillStyle = colour;
      g.beginPath();
      for (let k = 0; k <= 24; k++) { const a = (k / 24) * Math.PI * 2, rr = r * (0.75 + rand() * 0.45); g.lineTo(cx + Math.cos(a) * rr * 1.3, cy + Math.sin(a) * rr); }
      g.fill();
    };
    for (const [x, y, r] of [[230, 150, 70], [300, 330, 55], [520, 140, 60], [560, 270, 75], [700, 150, 90], [820, 340, 45], [140, 120, 40]]) {
      blob(x, y, r, '#47c46a');
      blob(x + 10, y + 8, r * 0.6, '#6fd67f');
      blob(x - 14, y - 6, r * 0.25, '#e9c46a');
    }
    g.globalAlpha = 0.85;
    for (let k = 0; k < 14; k++) blob(rand() * w, 40 + rand() * (h - 80), 14 + rand() * 18, '#ffffff');
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 64, 48), new THREE.MeshPhysicalMaterial({ map: skin, roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3 }));
  ball.rotation.y = -1.9;
  ball.castShadow = true;
  body.add(ball);
  const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.25 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#111111', roughness: 0.1, clearcoat: 1 });
  const pupils = [];
  for (const sx of [-1, 1]) {
    const eye = new THREE.Group();
    const white2 = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), white);
    white2.scale.set(1, 1.18, 0.6);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), black);
    pupil.scale.set(1, 1.15, 0.6);
    pupil.position.set(0, 0.02, 0.05);
    eye.add(white2, pupil);
    eye.position.set(sx * 0.135, 0.11, 0.45);
    eye.lookAt(sx * 0.4, 0.33, 1.5);
    body.add(eye);
    pupils.push(pupil);
  }
  const laugh = new THREE.Shape();
  laugh.moveTo(-0.19, 0);
  laugh.quadraticCurveTo(0, 0.025, 0.19, 0);
  laugh.quadraticCurveTo(0.165, -0.21, 0, -0.22);
  laugh.quadraticCurveTo(-0.165, -0.21, -0.19, 0);
  const mouth = new THREE.Mesh(new THREE.ExtrudeGeometry(laugh, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 3, curveSegments: 20 }), new THREE.MeshPhysicalMaterial({ color: '#5a0d16', roughness: 0.4, clearcoat: 0.6 }));
  mouth.position.set(0, -0.06, 0.465);
  mouth.rotation.x = -0.18;
  const tongue = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32), new THREE.MeshStandardMaterial({ color: '#ff5d73', roughness: 0.4 }));
  tongue.scale.set(1, 0.55, 1);
  tongue.position.set(0, -0.21, 0.553);
  tongue.rotation.x = -0.18;
  body.add(mouth, tongue);
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), new THREE.MeshBasicMaterial({ color: '#ff4f7b', transparent: true, opacity: 0.6 }));
    cheek.position.set(sx * 0.26, -0.04, 0.43);
    cheek.lookAt(sx * 0.8, -0.12, 1.5);
    body.add(cheek);
  }
  function pose(t, { look = 0, bounce = 0 } = {}) {
    pupils.forEach((p) => p.position.set(look * 0.035, 0.02, 0.05));
    body.rotation.y = look * 0.25;
    body.rotation.z = Math.sin(t * 5) * 0.05;
    body.position.y = Math.abs(Math.sin(t * 7)) * 0.12 * bounce;
  }
  pose(0);
  return Object.assign(earth, { pose });
}
