/* Canvas textures, noise and the physical sky for the Hammersmith Bridge Short (metres as units). */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { rng } from './common3d.js';

export const TAU = Math.PI * 2;

export function makeNoise(seed) {
  const rand = rng(seed), perm = new Float32Array(4096);
  for (let i = 0; i < perm.length; i++) perm[i] = rand();
  const at = (x, y, p) => perm[(((x % p) + p) % p) * 61 + (((y % p) + p) % p) * 7 & 4095];
  const fade = (t) => t * t * (3 - 2 * t);
  const value = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = fade(x - xi), fy = fade(y - yi); const a = at(xi, yi, p), b = at(xi + 1, yi, p), c = at(xi, yi + 1, p), d = at(xi + 1, yi + 1, p); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  return (x, y, octaves = 5, period = 8) => { let sum = 0, amp = 0.5, f = 1; for (let o = 0; o < octaves; o++) { sum += value(x * period * f, y * period * f, period * f) * amp; amp *= 0.5; f *= 2; } return sum; };
}
export const noise = makeNoise(1887);

/** A canvas, drawn by `draw`, as a texture; `data` for maps that are not colour. */
export function tex(w, h, draw, { data = false, repeat = [1, 1], aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = aniso;
  return t;
}
export function pixels(g, w, h, f) {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, gg, b, a = 255] = f(x / w, y / h, x, y), k = (y * w + x) * 4; img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = a; }
  g.putImageData(img, 0, 0);
}
/** A normal map from a height function h(u, v) (tiling). */
export function normalMap(size, h, strength = 2, repeat = [1, 1]) {
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  return tex(size, size, (g, w) => pixels(g, w, w, (u, v, x, y) => {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength, l = Math.hypot(nx, ny, 1);
    return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  }), { data: true, repeat });
}
export function roughMap(size, base, amount, period = 6, repeat = [1, 1]) {
  return tex(size, size, (g, w) => pixels(g, w, w, (u, v) => { const r = Math.min(255, Math.max(0, (base + (noise(u, v, 5, period) - 0.5) * amount) * 255)); return [r, r, r]; }), { data: true, repeat });
}

/** The sky: Sky.js for the sun and the air, fractal clouds, captured into a cube; returns {background, environment, sun}. */
export function makeSky(renderer, { elevation = 30, azimuth = 200, turbidity = 1.4, rayleigh = 2.6, mie = 0.003, cover = 0.28, cloudTint = '#ffffff', seed = 7 } = {}) {
  const sc = new THREE.Scene(), sky = new Sky();
  sky.scale.setScalar(900);
  const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));
  sky.material.uniforms.turbidity.value = turbidity; sky.material.uniforms.rayleigh.value = rayleigh;
  sky.material.uniforms.mieCoefficient.value = mie; sky.material.uniforms.mieDirectionalG.value = 0.8; sky.material.uniforms.sunPosition.value.copy(sun);
  sc.add(sky);
  const n = makeNoise(seed), tint = new THREE.Color(cloudTint);
  const clouds = tex(1024, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    if (v > 0.5) return [0, 0, 0, 0];
    const alt = 1 - v * 2, d = n(u, v * 2, 6, 8) * 1.1 + n(u * 3, v * 6, 4, 8) * 0.25;
    const a = Math.max(0, Math.min(1, (d - (1 - cover) * 0.75) * 3)) * Math.min(1, alt * 6 + 0.2) * (1 - Math.max(0, alt - 0.85) * 4);
    const lit = 0.7 + 0.3 * Math.cos((u - azimuth / 360) * TAU), s = (0.8 + 0.2 * Math.min(1, (d - 0.3) * 1.4) * lit);
    return [tint.r * 255 * s, tint.g * 255 * s, tint.b * 255 * s, a * 255];
  }));
  clouds.mapping = THREE.UVMapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 32), new THREE.MeshBasicMaterial({ map: clouds, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.rotation.y = -Math.PI / 2; sc.add(dome);
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
  const cam = new THREE.CubeCamera(1, 2000, cube), tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping; cam.update(renderer, sc); renderer.toneMapping = tm;
  const pmrem = new THREE.PMREMGenerator(renderer), environment = pmrem.fromCubemap(cube.texture).texture; pmrem.dispose();
  return { background: cube.texture, environment, sun };
}
