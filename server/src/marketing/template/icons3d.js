/*
 * The tab's stroke icons, drawn as glossy tubes: the same 24x24 SVG paths the
 * feature pills use, so any feature the drafter can name has a 3D icon — on a
 * tile, or standing on a plinth in the studio.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { V } from './common3d.js';

export function tubeIcon(pathMarkup, material, size) {
  const group = new THREE.Group();
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${pathMarkup}</svg>`);
  const k = size / 24;
  const radius = 1.15 * k;
  const cap = new THREE.SphereGeometry(radius, 16, 12);
  for (const shapePath of data.paths) {
    for (const sub of shapePath.subPaths) {
      const pts = sub.getPoints(16).map((p) => V((p.x - 12) * k, (12 - p.y) * k, 0));
      const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 1e-4);
      if (clean.length < 2) continue;
      const closed = clean[0].distanceTo(clean[clean.length - 1]) < 1e-3;
      const curve = new THREE.CurvePath();
      for (let i = 1; i < clean.length; i++) curve.add(new THREE.LineCurve3(clean[i - 1], clean[i]));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, clean.length * 3), radius, 10, false), material));
      if (!closed) {
        for (const end of [clean[0], clean[clean.length - 1]]) {
          const s = new THREE.Mesh(cap, material);
          s.position.copy(end);
          group.add(s);
        }
      } else {
        // Round joins where the loop closes.
        const s = new THREE.Mesh(cap, material);
        s.position.copy(clean[0]);
        group.add(s);
      }
    }
  }
  return group;
}
