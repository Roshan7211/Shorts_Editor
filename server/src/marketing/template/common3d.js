/*
 * Shapes and light shared by the ad's 3D modules: the phone and the world.
 */
import * as THREE from 'three';

export function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** A flat rounded rectangle whose UVs span 0..1, so a texture fills it edge to edge. */
export function roundedPlane(w, h, r) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), 24);
  const pos = g.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getX(i) / w + 0.5;
    uv[i * 2 + 1] = pos.getY(i) / h + 0.5;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** A rounded slab with softened edges: the body, and the camera plateau. */
export function slab(w, h, r, depth, bevel) {
  const g = new THREE.ExtrudeGeometry(roundedRect(w - bevel * 2, h - bevel * 2, Math.max(0.001, r - bevel)), {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 10,
    curveSegments: 36,
  });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  return g;
}

/** A photo studio in a box: key light, strip lights for the edges, a warm kicker in the brand accent. */
export function studio(renderer, accent) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(30, 30, 30), new THREE.MeshBasicMaterial({ color: 0x0c0d10, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(9, 6, -6, 7, 8, '#ffffff', 7);     // big key, high front-left
  panel(1.4, 14, 10, 0, 3, '#ffffff', 10);  // tall strip, right: the long highlight down the frame
  panel(1.4, 14, -10, -1, -2, '#ffffff', 3.5); // rim from behind-left
  panel(8, 2, 0, -8, 6, accent, 3);         // low kicker in the brand colour
  panel(10, 10, 0, 2, -12, '#9fb4ff', 0.6); // faint cool fill from behind
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  return map;
}


/* ------------------------------------------------------------- helpers --- */

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (p) => p * p * p * (p * (p * 6 - 15) + 10);
export const eOut = (p) => 1 - Math.pow(1 - p, 3);
export const eBack = (p) => 1 + 2.5 * Math.pow(p - 1, 3) + 1.5 * Math.pow(p - 1, 2);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export const col = (hex) => new THREE.Color(hex);
export const mixCol = (a, b, t) => col(a).lerp(col(b), t);

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const glowTexture = () =>
  canvasTexture(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,.75)');
    r.addColorStop(0.45, 'rgba(255,255,255,.18)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

/**
 * An app icon as a solid slab: the artwork on its face, and its sides in the
 * artwork's own edge colour, so nothing white shows around it. Without
 * artwork, the name's first letter on the brand colour.
 */
export function appIconSlab(logo, size, primary, name, envMap = null) {
  const faceTex = logo ? new THREE.CanvasTexture(logo) : canvasTexture(512, 512, (g, w) => {
    g.fillStyle = primary; g.fillRect(0, 0, w, w);
    g.fillStyle = '#fff'; g.font = `700 300px ${getComputedStyle(document.body).fontFamily}`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name.slice(0, 1), w / 2, w / 2 + 20);
  });
  faceTex.colorSpace = THREE.SRGBColorSpace;
  faceTex.anisotropy = 8;
  const edge = logo ? edgeColour(logo) : col(primary);
  const face = new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, envMap, envMapIntensity: 0.7 });
  const side = new THREE.MeshPhysicalMaterial({ color: edge.clone().multiplyScalar(0.82), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMap, envMapIntensity: 1 });
  // iOS icons round their corners at about 22.5% of the side.
  return new THREE.Mesh(iconSlab(size, size * 0.225, size * 0.16, size * 0.035), [face, side]);
}

/**
 * A rounded slab whose front face carries a texture edge to edge (0..1 UVs
 * across the face) and whose bevelled sides take the second material.
 */
function iconSlab(size, radius, depth, bevel) {
  const inner = size - bevel * 2;
  const g = new THREE.ExtrudeGeometry(roundedRect(inner, inner, Math.max(0.001, radius - bevel)), { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 40 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  // Group 0 is the two caps: map their UVs across the face.
  const pos = g.attributes.position, uv = g.attributes.uv;
  const cap = g.groups[0];
  for (let i = cap.start; i < cap.start + cap.count; i++) {
    const v = g.index ? g.index.getX(i) : i;
    uv.setXY(v, pos.getX(v) / inner + 0.5, pos.getY(v) / inner + 0.5);
  }
  uv.needsUpdate = true;
  return g;
}

/** The average colour around an image's border: what an icon's sides should be. */
function edgeColour(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (x > 2 && x < 29 && y > 2 && y < 29) continue;
      const k = (y * 32 + x) * 4;
      if (d[k + 3] < 128) continue;
      r += d[k]; gr += d[k + 1]; b += d[k + 2]; n++;
    }
  }
  return n ? new THREE.Color().setRGB(r / n / 255, gr / n / 255, b / n / 255, THREE.SRGBColorSpace) : new THREE.Color('#888888');
}
