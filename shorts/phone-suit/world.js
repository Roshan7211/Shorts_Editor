/*
 * The place and the build of "Arthur builds a phone-charging suit" (Watch It Change #5).
 * A plain workshop: concrete floor, pegboard wall, a workbench. The build gains parts as
 * the script asks: a power bank strapped to Arthur's chest, then a cable holder, a phone mount,
 * a stalk, a periscope, and a mirror. Every setter takes p, 0 (not there) to 1 (fitted).
 * No brands anywhere.
 *
 * Units: Arthur is about 0.62 tall. The floor is y 0; the workbench is at x 0.6, running along z;
 * the back wall (pegboard) at z -1.5. The camera looks in from +x +z.
 */
import * as THREE from 'three';
import { add, metal, plastic, tex, wood } from './real.js';
import { clamp, rng } from './common3d.js';

export const BACK = -1.5, CEIL = 2.3, BENCH = 0.6;
const matte = (color, rough = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });
const group = (parent, [x, y, z] = [0, 0, 0]) => { const g = new THREE.Group(); g.position.set(x, y, z); if (parent) parent.add(g); return g; };
const shadowAll = (g) => g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
const show = (o, p, base = 1) => { o.visible = p > 0.001; o.scale.setScalar(base * (p <= 0 ? 0.0001 : p >= 1 ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2)); };

export function buildWorld(scene) {
  /* floor */
  const floor = add(scene, new THREE.PlaneGeometry(6, 6), matte('#c9c9c9', 0.9), [0, 0, 0], true);
  floor.rotation.x = -Math.PI / 2;

  /* back wall: pegboard */
  const wall = add(scene, new THREE.PlaneGeometry(5, 3), matte('#d8d4c8', 0.85), [0, 1.5, -1.5], true);

  /* workbench */
  const bench = add(scene, new THREE.BoxGeometry(1.2, 0.04, 0.6), wood('#8d6e4a'), [BENCH, 0.22, 0], true);
  const benchLeg = add(scene, new THREE.BoxGeometry(0.05, 0.2, 0.05), wood('#5d402a'), [BENCH + 0.5, 0.1, 0], true);

  const powerBank = add(scene, new THREE.BoxGeometry(0.1, 0.06, 0.03), metal('#4a4a4a'), [0, 0, 0], false);
  const cableHolder = add(scene, new THREE.BoxGeometry(0.04, 0.04, 0.02), plastic('#e0e0e0'), [0, 0, 0], false);
  const phoneMount = add(scene, new THREE.BoxGeometry(0.07, 0.09, 0.01), plastic('#e0e0e0'), [0, 0, 0], false);
  const stalk = add(scene, new THREE.CylinderGeometry(0.008, 0.008, 0.4, 8), metal('#7a7a7a'), [0, 0, 0], false);
  const periscope = add(scene, new THREE.BoxGeometry(0.06, 0.06, 0.12), metal('#4a4a4a'), [0, 0, 0], false);
  const mirror = add(scene, new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ color: '#e8ece4' }), [0, 0, 0], false);

  return Object.assign(group(scene), {
    powerBank(p) { show(powerBank, p); },
    cableHolder(p) { show(cableHolder, p); },
    phoneMount(p) { show(phoneMount, p); },
    stalk(p) { show(stalk, p); },
    periscope(p) { show(periscope, p); },
    mirror(p) { show(mirror, p); },
    reset() { ['powerBank', 'cableHolder', 'phoneMount', 'stalk', 'periscope', 'mirror'].forEach((k) => this[k](0)); },
  });
}
