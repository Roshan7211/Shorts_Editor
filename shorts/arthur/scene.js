/*
 * Arthur's character sheet: one pose a second, for stills (make.ts arthur --stills 0,1,2,…) before he goes into a
 * video. 0 full, front; 1 face, deadpan; 2 face, grin; 3 three-quarter, walking; 4 the shrug; 5 glasses down, the flat
 * stare; 6 shocked; 7 strangers made from the same rig.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { add, makeSky, noise, pixels, tex } from './real.js';
import { buildArthur } from './arthur.js';

const { scene, camera, composer, light, renderer } = createStage({
  fov: 30, tint: '#f2efe8', backdrop: ['#a8b8c4', '#dde2e4'], envIntensity: 0.6, hemi: ['#f4f2ec', '#6a6660', 0.7],
  key: { color: '#fff2e2', intensity: 2.4, position: [1.5, 3.2, 2.6] }, shadow: 3, bloom: [0.06, 0.3, 2.4],
  film: { grain: 0.02, vignette: 0.2, aberration: 0.0005, warmth: 0.02, saturation: 1.1, contrast: 1.08 }, softShadows: true,
});
scene.add(light.target);
const sky = makeSky(renderer, { elevation: 25, azimuth: 150, turbidity: 3, rayleigh: 1.2, mie: 0.004, cover: 0.5, seed: 4 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.45; scene.backgroundIntensity = 0.5;
const slabs = tex(256, 256, (ctx, w, h) => pixels(ctx, w, h, (u, v) => { const e = (u * 4) % 1 < 0.03 || (v * 4) % 1 < 0.03; const s = e ? 0.72 : 0.9 + noise(u, v, 3, 8) * 0.1; return [150 * s, 148 * s, 142 * s]; }), { repeat: [6, 6] });
add(scene, new THREE.PlaneGeometry(10, 10).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.8 }), [0, 0, 0], false).receiveShadow = true;

const arthur = buildArthur(); scene.add(arthur);
const strangers = [{ shirt: '#c85a4a', check: 0, hair: '#8a5a2a', skin: '#c88c62', trousers: '#2a3a5a' }, { shirt: '#3a8a5a', check: 0, hair: '#d8c08a', skin: '#f2c8a8', trousers: '#5a4a3a' }, { shirt: '#f2c84a', check: 0, hair: '#141210', skin: '#7a4e30', trousers: '#3a3a3a' }]
  .map((o, k) => { const s = buildArthur({ ...o, glasses: false, braces: false, badge: false, spanner: false, watch: false }); s.position.set(-0.6 + k * 0.6, 0, -0.8); scene.add(s); return s; });

const look = new THREE.Vector3();
function shot(px, py, pz, lx, ly, lz, fov = 30) { camera.position.set(px, py, pz); look.set(lx, ly, lz); camera.lookAt(look); camera.fov = fov; camera.near = 0.05; camera.updateProjectionMatrix(); }

function render(t) {
  const pose = Math.floor(t + 1e-4);
  arthur.rest(); arthur.rotation.set(0, 0, 0); arthur.position.set(0, 0, 0); arthur.visible = true;
  strangers.forEach((s) => { s.visible = pose === 7; s.rest(); s.face(['smile', 'oh', 'grin'][strangers.indexOf(s)]); });
  if (pose === 0) { arthur.face('flat'); shot(0, 1.0, 4.4, 0, 0.92, 0); }
  else if (pose === 1) { arthur.face('flat'); shot(0.05, 1.72, 0.75, 0, 1.68, 0, 28); }
  else if (pose === 2) { arthur.face('grin'); arthur.rotation.y = 0.35; shot(0.15, 1.72, 0.78, 0, 1.68, 0, 28); }
  else if (pose === 3) { arthur.rotation.y = 0.7; const a = 0.4; arthur.legs[0].rotation.x = a; arthur.legs[1].rotation.x = -a; arthur.knees[1].rotation.x = 0.4; arthur.arms[0].shoulder.rotation.x = -a * 0.8; arthur.arms[1].shoulder.rotation.x = a * 0.8; arthur.face('smile'); shot(0.3, 1.1, 4.2, 0, 0.92, 0); }
  else if (pose === 4) { arthur.shrug(1); shot(0, 1.35, 2.4, 0, 1.25, 0); }
  else if (pose === 5) { arthur.face('flat'); arthur.glasses(1); arthur.head.rotation.x = 0.12; arthur.look(0, 0.6); shot(0.0, 1.7, 0.7, 0, 1.68, 0, 28); }
  else if (pose === 6) { arthur.shock(1); shot(-0.2, 1.4, 2.2, 0, 1.3, 0); }
  else { arthur.visible = false; shot(0, 1.0, 4.6, 0, 0.92, -0.8); }
  light.target.position.set(0, 1, 0); light.position.set(1.5, 3.2, 2.6);
  composer.render();
}
finish({ duration: 8, render, sounds: [], loop: false });
