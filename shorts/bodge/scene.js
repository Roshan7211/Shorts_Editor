/*
 * Bodge's character sheet: one pose a second, for stills (make.ts bodge --stills 0,1,2,…) before he goes into a video.
 * 0 front, waving; 1 three-quarter, pleased; 2 side, walking; 3 from behind (tail, belt, hat); 4 goggles down, ready to
 * build; 5 shocked; 6 the flat stare; 7 the tongue stretch; 8 smug.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { add, makeSky, noise, pixels, tex } from './real.js';
import { buildBodge } from './bodge.js';

const { scene, camera, composer, light, bokeh, renderer } = createStage({
  fov: 30, tint: '#fff6ea', backdrop: ['#bcdcf4', '#eef6fa'], envIntensity: 0.6, hemi: ['#fffaf0', '#8a8070', 0.6],
  key: { color: '#fff4e2', intensity: 2.4, position: [1.5, 3.2, 2.2] }, shadow: 1.5,
  lens: { focus: 2, aperture: 0.0002, maxblur: 0.002 }, bloom: [0.08, 0.3, 2.4], ao: { radius: 0.08, thickness: 1, blend: 0.8 },
  film: { grain: 0.02, vignette: 0.18, aberration: 0.0006, warmth: 0.03, saturation: 1.12, contrast: 1.05 }, softShadows: true,
});
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 40, azimuth: 150, turbidity: 2.2, rayleigh: 1.1, mie: 0.003, cover: 0.25, seed: 4 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.35; scene.backgroundIntensity = 0.5;

// Paving slabs to stand on, and a hedge behind, so he reads against a real place.
const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 4) % 1 < 0.03 || (v * 4) % 1 < 0.03; const s = e ? 0.78 : 0.94 + noise(u, v, 3, 8) * 0.08; return [214 * s, 210 * s, 200 * s]; }), { repeat: [6, 6] });
add(scene, new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.85 }), [0, 0, 0], false).receiveShadow = true;
for (let k = 0; k < 14; k++) add(scene, new THREE.IcosahedronGeometry(0.28, 1), new THREE.MeshStandardMaterial({ color: ['#5aa04a', '#6ab45a', '#4a903a'][k % 3], roughness: 0.85 }), [-2.2 + k * 0.34, 0.25, -1.1 - (k % 2) * 0.08]);

const bodge = buildBodge();
scene.add(bodge);

const look = new THREE.Vector3();
function shot(px, py, pz, lx, ly, lz, fov = 30) {
  camera.position.set(px, py, pz); look.set(lx, ly, lz); camera.lookAt(look);
  camera.fov = fov; camera.updateProjectionMatrix(); camera.near = 0.05; camera.updateProjectionMatrix();
  bokeh.uniforms.focus.value = camera.position.distanceTo(look);
}
const arm = (k, fwd, out = 0, bend = 0) => { const { shoulder, elbow, sx } = bodge.arms[k]; shoulder.rotation.set(-fwd, 0, sx * out); elbow.rotation.set(-bend, 0, 0); };

function render(t) {
  const pose = Math.floor(t + 1e-4);
  bodge.rest();
  bodge.rotation.y = 0;
  const T = t * 3;
  bodge.wag(T, 0.5);
  if (pose === 0) { arm(1, 0.2, 2.5, 0.4 + 0.3 * Math.sin(T * 4)); bodge.face('grin'); shot(0, 0.42, 2.0, 0, 0.33, 0); }
  else if (pose === 1) { bodge.rotation.y = 0.65; arm(0, 1.3, 0.2, 1.2); bodge.face('smug'); bodge.look(-0.6, 0.1); shot(0.2, 0.42, 1.9, 0, 0.33, 0); }
  else if (pose === 2) { bodge.rotation.y = Math.PI / 2; bodge.legs[0].rotation.x = 0.45; bodge.legs[1].rotation.x = -0.45; arm(0, -0.4); arm(1, 0.4); bodge.face('smile'); shot(0, 0.4, 1.9, 0, 0.32, 0); }
  else if (pose === 3) { bodge.rotation.y = Math.PI + 0.6; bodge.wag(T, 1); shot(0, 0.5, 1.9, 0, 0.32, 0); }
  else if (pose === 4) { bodge.goggles(1); bodge.face('grin'); arm(0, 1.0, 0.3, 1.5); arm(1, 1.0, 0.3, 1.5); shot(0.15, 0.58, 0.85, 0, 0.5, 0); }
  else if (pose === 5) { bodge.shock(1); bodge.wag(T, 0); shot(-0.1, 0.55, 1.0, 0, 0.47, 0); }
  else if (pose === 6) { bodge.face('flat'); bodge.wag(T, -1); shot(0, 0.55, 0.8, 0, 0.5, 0); }
  else if (pose === 7) { bodge.head.rotation.set(-0.35, 0.9, 0); bodge.look(0.9, 0.6); bodge.tongue(1, 3.2); bodge.tongueBone.rotation.set(0.25, 0, 0); shot(0.5, 0.6, 0.95, 0, 0.48, 0); }
  else { bodge.face('smug'); arm(0, 0.5, 0.6, 2.2); arm(1, 0.5, 0.6, 2.2); bodge.rotation.y = -0.4; shot(-0.2, 0.55, 1.0, 0, 0.45, 0); }
  light.target.position.set(0, 0.3, 0); light.position.set(1.5, 3.2, 2.2);
  composer.render();
}

finish({ duration: 9, render, sounds: [], loop: false });
