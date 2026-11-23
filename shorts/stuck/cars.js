/* Ordinary London traffic for the Tower Bridge clip: a small hatchback in any colour, nose to +z, headlights and tail
 * lights that brighten at night (their materials are emissive, so the scene's lamp list picks them up). */
import * as THREE from 'three';
import { add, glass, paint, rubber } from './real.js';

export function buildHatch(colour) {
  const g = new THREE.Group();
  add(g, new THREE.BoxGeometry(0.62, 0.3, 1.45), paint(colour, { rough: 0.25, coat: 0.9 }), [0, 0.3, 0]);
  add(g, new THREE.BoxGeometry(0.56, 0.24, 0.8), glass('#1a2630', 0.05), [0, 0.56, -0.1]);
  for (const z of [-0.46, 0.46]) for (const s of [-1, 1]) add(g, new THREE.CylinderGeometry(0.13, 0.13, 0.09, 16).rotateZ(Math.PI / 2), rubber(), [s * 0.29, 0.14, z]);
  const head = new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#fff2c8', emissiveIntensity: 0.4 });
  const tail = new THREE.MeshStandardMaterial({ color: '#c81810', emissive: '#ff2010', emissiveIntensity: 0.4 });
  for (const s of [-1, 1]) { add(g, new THREE.BoxGeometry(0.12, 0.06, 0.02), head, [s * 0.22, 0.34, 0.73], false); add(g, new THREE.BoxGeometry(0.1, 0.06, 0.02), tail, [s * 0.23, 0.36, -0.73], false); }
  return g;
}
