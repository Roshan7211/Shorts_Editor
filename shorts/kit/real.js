/*
 * The kit for real-looking Shorts: procedural textures (tiling noise, normal and roughness maps), physically
 * based materials with wear (painted metal, bare metal, plastic, rubber, glass, wood, lamps), helpers to build
 * with (add, scatter, turned shapes, tubes, decals that always fit their words), and a physical sky with
 * clouds captured to a cube for the background and reflections. First written for Boaty McBoatface
 * (shorts/boaty/world.js keeps its own copy, so that video renders as it was approved).
 */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { rng } from './common3d.js';

export const TAU = Math.PI * 2;

/* ------------------------------------------------------------- textures --- */

/** Smooth value noise that tiles every `period` cells, and fractal sums of it. */
export function makeNoise(seed) {
  const rand = rng(seed), perm = new Float32Array(4096);
  for (let i = 0; i < perm.length; i++) perm[i] = rand();
  const at = (x, y, p) => perm[(((x % p) + p) % p) * 61 + (((y % p) + p) % p) * 7 & 4095];
  const fade = (t) => t * t * (3 - 2 * t);
  const value = (x, y, p) => {
    const xi = Math.floor(x), yi = Math.floor(y), fx = fade(x - xi), fy = fade(y - yi);
    const a = at(xi, yi, p), b = at(xi + 1, yi, p), c = at(xi, yi + 1, p), d = at(xi + 1, yi + 1, p);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y, octaves = 5, period = 8) => {
    let sum = 0, amp = 0.5, f = 1;
    for (let o = 0; o < octaves; o++) { sum += value(x * period * f, y * period * f, period * f) * amp; amp *= 0.5; f *= 2; }
    return sum;
  };
}
export const noise = makeNoise(2016);

/** A canvas, drawn by `draw`, as a texture; `data` true for maps that are not colour (normal, roughness). */
export function tex(w, h, draw, { data = false, repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
}

/** Fills a canvas pixel by pixel from f(u, v) -> [r, g, b] (0..255). */
export function pixels(g, w, h, f) {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gg, b, a = 255] = f(x / w, y / h, x, y), k = (y * w + x) * 4;
    img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = a;
  }
  g.putImageData(img, 0, 0);
}

/** A normal map from a height function h(u, v) (tiling), with `strength`. */
export function normalMap(size, h, strength = 2, repeat = [1, 1]) {
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  return tex(size, size, (g, w) => pixels(g, w, w, (u, v, x, y) => {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength, l = Math.hypot(nx, ny, 1);
    return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  }), { data: true, repeat });
}

/** A roughness map: `base` plus fractal variation of `amount`, for smudges and wear. */
export function roughMap(size, base, amount, period = 6, repeat = [1, 1]) {
  return tex(size, size, (g, w) => pixels(g, w, w, (u, v) => { const r = Math.min(255, Math.max(0, (base + (noise(u, v, 5, period) - 0.5) * amount) * 255)); return [r, r, r]; }), { data: true, repeat });
}

const cache = new Map();
export const once = (key, make) => (cache.has(key) ? cache.get(key) : (cache.set(key, make()), cache.get(key)));

/* ------------------------------------------------------------ materials --- */

/** Painted steel: a colour, wear in the roughness, orange-peel in the surface; `coat` for a varnished gloss. */
export function paint(colour, { rough = 0.45, coat = 0.3, repeat = 4, grime = 0.25 } = {}) {
  return once(`paint|${colour}|${rough}|${coat}|${repeat}|${grime}`, () => new THREE.MeshPhysicalMaterial({
    color: colour, roughness: 1, roughnessMap: once(`rm|${rough}|${grime}|${repeat}`, () => roughMap(256, rough, grime, 6, [repeat, repeat])),
    normalMap: once(`peel|${repeat}`, () => normalMap(256, (u, v) => noise(u, v, 3, 16), 1.2, [repeat, repeat])), normalScale: new THREE.Vector2(0.25, 0.25),
    clearcoat: coat, clearcoatRoughness: 0.2, metalness: 0.1,
  }));
}
export const metal = (colour, rough = 0.3) => once(`metal|${colour}|${rough}`, () => new THREE.MeshPhysicalMaterial({ color: colour, metalness: 1, roughness: rough, roughnessMap: once(`mr|${rough}`, () => roughMap(256, rough, 0.2, 8, [3, 3])) }));
export const plastic = (colour, rough = 0.4) => once(`plastic|${colour}|${rough}`, () => new THREE.MeshPhysicalMaterial({ color: colour, roughness: rough, clearcoat: 0.2, clearcoatRoughness: 0.4 }));
export const rubber = (colour = '#141414') => once(`rubber|${colour}`, () => new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.85, sheen: 0.3, sheenColor: new THREE.Color('#555555') }));
export const glass = (tint = '#0d1a22', rough = 0.02) => once(`glass|${tint}|${rough}`, () => new THREE.MeshPhysicalMaterial({ color: tint, roughness: rough, metalness: 0, clearcoat: 1, clearcoatRoughness: 0, reflectivity: 0.9 }));
export const lamp = (colour, power = 3) => once(`lamp|${colour}|${power}`, () => new THREE.MeshStandardMaterial({ color: '#000000', emissive: colour, emissiveIntensity: power }));

/** Wood: grain drawn along u, with a satin varnish. */
export function wood(base = '#7a4a2a', { repeat = [1, 1], coat = 0.6, seed = 3 } = {}) {
  return once(`wood|${base}|${repeat}|${coat}|${seed}`, () => {
    const c = new THREE.Color(base), n = makeNoise(seed);
    const map = tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
      const ring = Math.sin((v * 22 + n(u * 0.25, v, 4, 4) * 6) * Math.PI);
      const k = 0.78 + ring * 0.1 + (n(u, v * 4, 4, 8) - 0.5) * 0.25;
      return [c.r * 255 * k * 1.15, c.g * 255 * k * 1.1, c.b * 255 * k];
    }), { repeat });
    return new THREE.MeshPhysicalMaterial({ map, roughness: 0.42, clearcoat: coat, clearcoatRoughness: 0.18, normalMap: once('woodn', () => normalMap(256, (u, v) => Math.sin((v * 22 + noise(u * 0.25, v, 3, 4) * 6) * Math.PI) * 0.15, 1.5)), normalScale: new THREE.Vector2(0.2, 0.2) });
  });
}

/** Adds a mesh that casts and takes shadows. */
export function add(parent, geometry, material, [x, y, z] = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/** Many copies of a shape, each placed, turned, sized and coloured, as one draw. */
export function scatter(parent, geometry, material, items, shadow = true) {
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((it, i) => {
    p.set(...it.at);
    q.setFromEuler(e.set(...(it.turn ?? [0, 0, 0])));
    s.set(...(Array.isArray(it.size) ? it.size : [it.size ?? 1, it.size ?? 1, it.size ?? 1]));
    mesh.setMatrixAt(i, m.compose(p, q, s));
    if (it.colour) mesh.setColorAt(i, c.set(it.colour));
  });
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export const turned = (pts, segments = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);
export const tube = (points, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 8);

/** Words painted or printed as a decal: a transparent plane `w` wide carrying `text`. */
export function decal(text, w, h, { colour = '#ffffff', font = '700 120px "Helvetica Neue", Arial, sans-serif', px = 2048, align = 'center' } = {}) {
  const t = tex(px, Math.round((px * h) / w), (g, cw, ch) => {
    g.clearRect(0, 0, cw, ch);
    g.fillStyle = colour; g.font = font; g.textAlign = align; g.textBaseline = 'middle';
    // Shrunk to fit the label's width (and height), so the whole word is always on it.
    const size = parseFloat(font.match(/(\d+(?:\.\d+)?)px/)[1]);
    const fit = Math.min(size, size * (cw * 0.94) / g.measureText(text).width, ch * 0.8);
    g.font = font.replace(/\d+(?:\.\d+)?px/, `${fit.toFixed(1)}px`);
    g.fillText(text, align === 'center' ? cw / 2 : 8, ch / 2);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
}

/* ------------------------------------------------------------------ sky --- */

/**
 * A sky for one light: the physical sky (Sky.js) for the sun's colour and the air, a layer of fractal clouds over
 * it, rendered once into a cube for the background and pre-filtered for reflections. Returns {background,
 * environment, sun} where sun is the direction to the sun.
 */
export function makeSky(renderer, { elevation = 20, azimuth = 160, turbidity = 4, rayleigh = 1.5, mie = 0.005, cover = 0.4, cloudTint = '#ffffff', dark = 0, seed = 1 } = {}) {
  const sc = new THREE.Scene();
  const sky = new Sky();
  sky.scale.setScalar(900);
  const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));
  sky.material.uniforms.turbidity.value = turbidity;
  sky.material.uniforms.rayleigh.value = rayleigh;
  sky.material.uniforms.mieCoefficient.value = mie;
  sky.material.uniforms.mieDirectionalG.value = 0.8;
  sky.material.uniforms.sunPosition.value.copy(sun);
  sc.add(sky);
  // Clouds: an equirectangular sheet of fractal noise on a dome, lit from the sun's side, thinning to the horizon.
  const n = makeNoise(seed), tint = new THREE.Color(cloudTint);
  const clouds = tex(768, 384, (g, w, h) => pixels(g, w, h, (u, v) => {
    if (v > 0.5) return [0, 0, 0, 0];
    const alt = 1 - v * 2, d = n(u, v * 2, 6, 8) * 1.1 + n(u * 3, v * 6, 4, 8) * 0.25;
    const a = Math.max(0, Math.min(1, (d - (1 - cover) * 0.75) * 3)) * Math.min(1, alt * 6 + 0.2) * (1 - Math.max(0, alt - 0.85) * 4);
    const lit = 0.75 + 0.25 * Math.cos((u - azimuth / 360) * TAU);
    const shade = (0.62 + 0.38 * Math.min(1, (d - 0.3) * 1.4) * lit) * (1 - dark);
    return [tint.r * 255 * shade, tint.g * 255 * shade, tint.b * 255 * shade, a * 255];
  }));
  clouds.wrapS = THREE.RepeatWrapping;
  clouds.mapping = THREE.UVMapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 32), new THREE.MeshBasicMaterial({ map: clouds, transparent: true, side: THREE.BackSide, depthWrite: false, fog: false }));
  dome.rotation.y = -Math.PI / 2;
  sc.add(dome);
  if (dark) sc.add(new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), new THREE.MeshBasicMaterial({ color: '#3a4048', transparent: true, opacity: dark * 0.55, side: THREE.BackSide, depthWrite: false })));
  const cube = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType });
  const cam = new THREE.CubeCamera(1, 2000, cube);
  const tm = renderer.toneMapping;
  renderer.toneMapping = THREE.NoToneMapping;
  cam.update(renderer, sc);
  renderer.toneMapping = tm;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromCubemap(cube.texture).texture;
  pmrem.dispose();
  return { background: cube.texture, environment, sun };
}

