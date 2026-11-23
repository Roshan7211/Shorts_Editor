/*
 * The world of the Boaty McBoatface Short, built to look like the real thing
 * filmed with a long lens: a physical sky with clouds, an ocean of moving
 * Gerstner waves that reflects it, and objects made of painted steel, glass,
 * rubber, wood and ice with the scuffs, seams and grime real ones have.
 *
 * Units are metres. Each place stands apart (the scene shows only the one the
 * camera is in): the open sea at the origin, the shipyard at SHIPYARD, the deep
 * ocean at DEEP, under the ice at UNDER_ICE, and three small sets built at
 * five or ten times life size so a macro lens can get close to them: the phone
 * on a table (PHONE_SET), the radio studio (STUDIO) and the minister's desk (DESK).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { rng } from './common3d.js';

const TAU = Math.PI * 2;
export const SHIPYARD = new THREE.Vector3(3000, 0, 0);
export const DEEP = new THREE.Vector3(-3000, -400, 0);
export const UNDER_ICE = new THREE.Vector3(-6000, 0, 0);
export const PHONE_SET = new THREE.Vector3(0, 0, 6000);
export const STUDIO = new THREE.Vector3(0, 0, 9000);
export const DESK = new THREE.Vector3(0, 0, 12000);

/* ------------------------------------------------------------- textures --- */

/** Smooth value noise that tiles every `period` cells, and fractal sums of it. */
function makeNoise(seed) {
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
const noise = makeNoise(2016);

/** A canvas, drawn by `draw`, as a texture; `data` true for maps that are not colour (normal, roughness). */
function tex(w, h, draw, { data = false, repeat = [1, 1] } = {}) {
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
function pixels(g, w, h, f) {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, gg, b, a = 255] = f(x / w, y / h, x, y), k = (y * w + x) * 4;
    img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = a;
  }
  g.putImageData(img, 0, 0);
}

/** A normal map from a height function h(u, v) (tiling), with `strength`. */
function normalMap(size, h, strength = 2, repeat = [1, 1]) {
  const H = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) H[y * size + x] = h(x / size, y / size);
  const at = (x, y) => H[((y + size) % size) * size + ((x + size) % size)];
  return tex(size, size, (g, w) => pixels(g, w, w, (u, v, x, y) => {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y - 1) - at(x, y + 1)) * strength, l = Math.hypot(nx, ny, 1);
    return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  }), { data: true, repeat });
}

/** A roughness map: `base` plus fractal variation of `amount`, for smudges and wear. */
function roughMap(size, base, amount, period = 6, repeat = [1, 1]) {
  return tex(size, size, (g, w) => pixels(g, w, w, (u, v) => { const r = Math.min(255, Math.max(0, (base + (noise(u, v, 5, period) - 0.5) * amount) * 255)); return [r, r, r]; }), { data: true, repeat });
}

const cache = new Map();
const once = (key, make) => (cache.has(key) ? cache.get(key) : (cache.set(key, make()), cache.get(key)));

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
function scatter(parent, geometry, material, items, shadow = true) {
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

const turned = (pts, segments = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);
const tube = (points, r, seg = 24) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), seg, r, 8);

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

/* ---------------------------------------------------------------- ocean --- */

/**
 * The sea: a wide grid displaced on the GPU by Gerstner waves (the same on every frame for a given time, so
 * a still matches the video), small ripples in a scrolling normal map, foam on the steepest crests. The grid
 * follows the camera (`follow(x, z)`); the waves are fixed to the world, so moving it is seamless.
 * `set({time, height, choppy, foam})`.
 */
export function buildOcean() {
  const geo = new THREE.PlaneGeometry(1600, 1600, 512, 512).rotateX(-Math.PI / 2);
  // Finer near the middle, where the camera is: squeeze the grid's lines towards the centre.
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const f = (v) => Math.sign(v) * Math.pow(Math.abs(v) / 800, 2.2) * 800;
    p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i)));
  }
  const ripples = normalMap(256, (u, v) => noise(u, v, 5, 8) + noise(u * 2 + 0.3, v * 2, 4, 8) * 0.5, 6, [1, 1]);
  const uniforms = { uTime: { value: 0 }, uHeight: { value: 1 }, uChop: { value: 0.75 }, uFoam: { value: 0.25 } };
  const mat = new THREE.MeshPhysicalMaterial({ color: '#0b3346', roughness: 0.035, metalness: 0, ior: 1.333, specularIntensity: 1, normalMap: ripples, normalScale: new THREE.Vector2(0.45, 0.45), side: THREE.DoubleSide, envMapIntensity: 1.1 });
  ripples.repeat.set(160, 160);
  const WAVES = [[1.0, 0.25, 0.9, 38], [0.8, 0.6, 0.55, 21], [0.3, 1.0, 0.35, 13], [1.0, -0.35, 0.22, 8.5], [-0.4, 0.9, 0.14, 5.2], [0.95, 0.1, 0.09, 3.3], [0.2, -1.0, 0.06, 2.1]];
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    const waveCode = `
      uniform float uTime; uniform float uHeight; uniform float uChop;
      varying float vCrest;
      vec3 gerstner(vec2 p, inout vec3 nrm) {
        vec3 d = vec3(0.0); float crest = 0.0;
        ${WAVES.map(([dx, dz, a, L]) => {
          const l = Math.hypot(dx, dz), k = TAU / L;
          return `{ vec2 dir = vec2(${(dx / l).toFixed(4)}, ${(dz / l).toFixed(4)}); float k = ${k.toFixed(5)}; float A = ${a.toFixed(4)} * uHeight;
            float w = sqrt(9.81 * k); float ph = k * dot(dir, p) - w * uTime; float c = cos(ph), s = sin(ph); float Q = uChop / (k * A * ${WAVES.length}.0 + 1e-4);
            Q = min(Q, 1.0 / (k * A * ${WAVES.length}.0 + 1e-4));
            d.x += Q * A * dir.x * c; d.z += Q * A * dir.y * c; d.y += A * s;
            nrm.x -= dir.x * k * A * c; nrm.z -= dir.y * k * A * c; nrm.y -= Q * k * A * s; crest += Q * k * A * s; }`;
        }).join('\n')}
        vCrest = crest;
        return d;
      }`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${waveCode}`)
      .replace('#include <beginnormal_vertex>', `vec4 wp0 = modelMatrix * vec4(position, 1.0); vec3 gN = vec3(0.0, 1.0, 0.0); vec3 gD = gerstner(wp0.xz, gN); vec3 objectNormal = normalize(gN);\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif`)
      .replace('#include <begin_vertex>', 'vec3 transformed = position + gD;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFoam; varying float vCrest;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Light coming up through the face of a wave, and foam where it breaks.
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.32, 0.36), clamp(-vCrest * 0.6 + 0.15, 0.0, 0.35));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.96), smoothstep(uFoam, uFoam + 0.25, vCrest) * 0.85);`);
  };
  const sea = new THREE.Mesh(geo, mat);
  sea.receiveShadow = true;
  return Object.assign(sea, {
    uniforms,
    follow(x, z) { sea.position.set(Math.round(x / 16) * 16, 0, Math.round(z / 16) * 16); },
    set({ time, height = 1, chop = 0.75, foam = 0.6 }) {
      uniforms.uTime.value = time; uniforms.uHeight.value = height; uniforms.uChop.value = chop; uniforms.uFoam.value = foam;
      ripples.offset.set(time * 0.012, time * 0.007);
    },
    /** The sea's height (approximately, from the big waves) at x, z: for floating things. */
    heightAt(x, z, time, height = 1) {
      let y = 0;
      for (const [dx, dz, a, L] of WAVES.slice(0, 4)) { const l = Math.hypot(dx, dz), k = TAU / L; y += a * height * Math.sin(k * ((dx / l) * x + (dz / l) * z) - Math.sqrt(9.81 * k) * time); }
      return y;
    },
  });
}

/* ----------------------------------------------------------- underwater --- */

/** Shafts of sunlight from the surface, drifting specks of marine snow, and the dancing light (caustics) on things. */
export function buildUnderwater({ count = 2600, spread = 30, shafts = true } = {}) {
  const g = new THREE.Group();
  const pts = new Float32Array(count * 3), rand = rng(77);
  for (let i = 0; i < count; i++) { pts[i * 3] = (rand() - 0.5) * spread; pts[i * 3 + 1] = (rand() - 0.5) * spread * 0.6; pts[i * 3 + 2] = (rand() - 0.5) * spread; }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const dot = tex(64, 64, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.4, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
  const snow = new THREE.Points(pg, new THREE.PointsMaterial({ map: dot, size: 0.06, transparent: true, opacity: 0.75, depthWrite: false, color: '#cfe6ee', sizeAttenuation: true }));
  g.add(snow);
  const rays = [];
  if (shafts) {
    const shaft = tex(64, 512, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, 'rgba(200,240,255,0.55)'); l.addColorStop(1, 'rgba(200,240,255,0)'); c.fillStyle = l; c.fillRect(0, 0, w, h); const s = c.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(0.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = s; c.fillRect(0, 0, w, h); });
    for (let k = 0; k < 14; k++) {
      const r = new THREE.Mesh(new THREE.PlaneGeometry(1.5 + rand() * 3, 40), new THREE.MeshBasicMaterial({ map: shaft, transparent: true, opacity: 0.25 + rand() * 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      r.position.set((rand() - 0.5) * 30, -18, (rand() - 0.5) * 30);
      r.rotation.set(0.25, rand() * TAU, 0.15);
      g.add(r);
      rays.push(r);
    }
  }
  return Object.assign(g, { snow, rays, drift(t) { snow.position.y = (t * 0.08) % 3; snow.rotation.y = t * 0.01; rays.forEach((r, k) => { r.material.opacity = 0.18 + 0.12 * Math.sin(t * 0.7 + k); }); } });
}

/** A caustics texture (bright wavy cells, as sunlight through ripples makes), to project with a spotlight. */
export function causticsTexture() {
  return tex(512, 512, (g, w, h) => pixels(g, w, h, (u, v) => {
    const a = Math.abs(noise(u, v, 3, 6) - noise(u + 0.37, v + 0.21, 3, 6));
    const k = Math.pow(Math.max(0, 1 - a * 9), 3);
    return [k * 255, k * 255, k * 255];
  }), { data: false });
}

/* -------------------------------------------------------------- the sub --- */

/**
 * Boaty McBoatface: an Autosub Long Range, about 3.6 m long, lying along +x (nose forward): a yellow pressure
 * hull, scuffed, with seams and bolted panels, a darker tail cone, four fins with control surfaces, a ducted
 * propeller, a mast with a GPS dome and a strobe, lifting eyes, sensor windows, two lamps, and its name.
 * `spin(t)` turns the propeller; `lights(on)`.
 */
export function buildSub() {
  const g = new THREE.Group();
  const yellow = new THREE.MeshPhysicalMaterial({
    color: '#f2c218', roughness: 1, roughnessMap: roughMap(256, 0.32, 0.5, 5, [2, 1]),
    normalMap: normalMap(256, (u, v) => noise(u, v, 4, 12) * 0.4 + (Math.abs(((u * 6) % 1) - 0.5) < 0.004 ? -1.2 : 0), 3, [2, 1]), normalScale: new THREE.Vector2(0.35, 0.35),
    clearcoat: 0.8, clearcoatRoughness: 0.25,
  });
  // Scuffs and grime: a colour map with darker smears and worn patches.
  yellow.map = tex(512, 128, (c, w, h) => pixels(c, w, h, (u, v) => {
    const smear = noise(u * 2, v, 5, 6), wear = noise(u * 4 + 0.5, v * 2, 5, 8);
    const k = 1 - Math.max(0, smear - 0.58) * 1.8 - Math.max(0, wear - 0.66) * 1.2;
    return [255 * k, 255 * k, 255 * Math.min(1, k * 1.02)];
  }), { repeat: [1, 1] });
  const grey = paint('#3c3f44', { rough: 0.55, coat: 0.2, repeat: 2 });
  // The hull, turned: a rounded nose, a long cylinder, a tapering tail (made along y, laid along x).
  const R = 0.36, L = 3.6;
  const body = [[0.0, -L / 2 + 0.05], [0.07, -L / 2 + 0.06], [0.16, -L / 2 + 0.3], [0.26, -L / 2 + 0.7], [0.33, -L / 2 + 1.0], [R, -L / 2 + 1.25], [R, L / 2 - 0.45]];
  for (let k = 1; k <= 14; k++) { const a = (k / 14) * (Math.PI / 2); body.push([Math.cos(a) * R, L / 2 - 0.45 + Math.sin(a) * 0.45]); }
  const hull = add(g, turned(body, 64), yellow);
  hull.rotation.z = -Math.PI / 2;
  // The tail cone in dark grey over the yellow, a black band, and the nose's sensor window.
  const tail = add(g, turned([[0.08, -L / 2 + 0.07], [0.17, -L / 2 + 0.31], [0.265, -L / 2 + 0.7], [0.333, -L / 2 + 1.0], [0.3615, -L / 2 + 1.24]], 64), grey);
  tail.rotation.z = -Math.PI / 2;
  const band = add(g, new THREE.CylinderGeometry(R + 0.003, R + 0.003, 0.08, 64, 1, true), paint('#1d1f22', { rough: 0.5 }), [0.55, 0, 0]);
  band.rotation.z = Math.PI / 2;
  add(g, new THREE.SphereGeometry(0.09, 24, 16), glass('#0b1218', 0.02), [L / 2 - 0.02, 0, 0]).scale.set(0.5, 1, 1);
  // Bolted panels: rings of bolt heads round the joints.
  const bolts = [];
  for (const x of [-0.65, 0.55, 1.35]) for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; bolts.push({ at: [x, Math.cos(a) * (R + 0.004), Math.sin(a) * (R + 0.004)], size: 1, turn: [a, 0, Math.PI / 2] }); }
  scatter(g, new THREE.CylinderGeometry(0.007, 0.007, 0.006, 8), metal('#5e6266', 0.5), bolts, false);
  // Four fins with their control surfaces, and the ducted propeller.
  const finShape = new THREE.Shape([[0, 0], [0.32, 0], [0.26, 0.3], [0.08, 0.3]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (let k = 0; k < 4; k++) {
    const fin = new THREE.Group();
    add(fin, new THREE.ExtrudeGeometry(finShape, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), paint('#f2c218', { rough: 0.35, coat: 0.6 }), [0, 0.25, -0.009]);
    add(fin, new THREE.BoxGeometry(0.1, 0.28, 0.022), grey, [0.03, 0.4, 0]);
    fin.position.x = -L / 2 + 0.45;
    fin.rotation.x = (k / 4) * TAU + Math.PI / 4;
    g.add(fin);
  }
  const prop = new THREE.Group();
  add(prop, new THREE.CylinderGeometry(0.045, 0.06, 0.12, 20).rotateZ(Math.PI / 2), metal('#8a8d91', 0.3));
  for (let k = 0; k < 3; k++) { const b = add(prop, new THREE.BoxGeometry(0.03, 0.17, 0.05), metal('#b08a3a', 0.25), [0, 0.1, 0]); b.geometry.translate(0, 0, 0); const holder = new THREE.Group(); holder.rotation.x = (k / 3) * TAU; holder.add(b); b.rotation.y = 0.5; prop.add(holder); }
  prop.position.x = -L / 2 - 0.02;
  g.add(prop);
  const duct = add(g, new THREE.TorusGeometry(0.22, 0.025, 12, 40), grey, [-L / 2 + 0.02, 0, 0]);
  duct.rotation.y = Math.PI / 2;
  // The mast: a faired fin with a GPS dome, a flashing strobe and an aerial; lifting eyes; sensor ports.
  const mast = new THREE.Group();
  add(mast, new RoundedBoxGeometry(0.28, 0.2, 0.06, 3, 0.025), grey, [0, 0.08, 0]);
  add(mast, new THREE.SphereGeometry(0.055, 20, 12, 0, TAU, 0, Math.PI / 2), plastic('#f4f4f2', 0.3), [0.05, 0.18, 0]);
  const strobe = add(mast, new THREE.CylinderGeometry(0.018, 0.018, 0.04, 12), new THREE.MeshPhysicalMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0, transmission: 0.3, roughness: 0.1 }), [-0.07, 0.2, 0]);
  add(mast, new THREE.CylinderGeometry(0.004, 0.004, 0.35, 6), rubber('#1a1a1a'), [-0.1, 0.35, 0]);
  mast.position.set(0.6, R - 0.02, 0);
  g.add(mast);
  for (const x of [-0.2, 1.0]) add(g, new THREE.TorusGeometry(0.035, 0.009, 8, 16), metal('#c9ccd0', 0.25), [x, R + 0.03, 0]).rotation.y = Math.PI / 2;
  for (const [x, a] of [[1.25, 0.9], [1.25, -0.9], [0.2, 2.6], [-0.4, -2.6]]) add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.01, 18), glass('#06090c', 0.05), [x, Math.cos(a) * (R + 0.004), Math.sin(a) * (R + 0.004)], false).rotation.x = a;
  const lamps = [-1, 1].map((sz) => add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.02, 18), new THREE.MeshPhysicalMaterial({ color: '#dfe8ee', emissive: '#e8f4ff', emissiveIntensity: 0, roughness: 0.1, clearcoat: 1 }), [L / 2 - 0.2, -0.12, sz * 0.27], false));
  lamps.forEach((l, k) => { l.position.set(L / 2 - 0.13, -0.1, (k ? 1 : -1) * 0.15); l.rotation.set(0, 0, Math.PI / 2); });
  // The name down both sides, and a serial number.
  for (const sz of [-1, 1]) {
    const name = decal('BOATY McBOATFACE', 1.15, 0.12, { colour: '#121212', font: '800 150px "Helvetica Neue", Arial, sans-serif' });
    name.position.set(0.0, 0.08, sz * (R + 0.006));
    if (sz < 0) name.rotation.y = Math.PI;
    g.add(name);
    const num = decal('ALR-4', 0.3, 0.08, { colour: '#121212', font: '700 90px "Helvetica Neue", Arial, sans-serif' });
    num.position.set(-0.75, -0.12, sz * (R + 0.006));
    if (sz < 0) num.rotation.y = Math.PI;
    g.add(num);
  }
  g.traverse((o) => { if (o.isMesh && !o.material.transparent) o.castShadow = true; });
  return Object.assign(g, {
    prop, strobe, lamps, length: L, radius: R,
    spin(t, speed = 1) { prop.rotation.x = t * 14 * speed; },
    lights(on, t = 0) { lamps.forEach((l) => { l.material.emissiveIntensity = on ? 6 : 0; }); strobe.material.emissiveIntensity = on && (t % 1.4) < 0.08 ? 20 : 0; },
  });
}

/* ------------------------------------------------------------- the ship --- */

/**
 * The RRS Sir David Attenborough: an ice-strengthened polar research ship, 129 m long, 24 m in the beam, along
 * +x (bow forward), the waterline at y = 0. A welded red hull with a black boot-top, her name and draft marks,
 * anchors in their pockets, rows of portholes, a white superstructure forward with the bridge, a mast of radars,
 * the funnel, orange lifeboats, a helideck, and the working deck aft with cranes, an A-frame and winches.
 * `built: false` gives the hull as it was in the shipyard: grey primer, part painted, nothing above the deck.
 */
export function buildShip({ built = true } = {}) {
  const g = new THREE.Group(), rand = rng(129);
  const L = 129, B = 12, KEEL = -7.5, DECK = 6.5, RAKE = 9;
  // The hull plating: a colour map with the boot-top band at the waterline, streaks of grime and rust; a normal
  // map of welded plates (strakes along, frames across).
  const plateN = normalMap(512, (u, v) => {
    const seamU = Math.abs(((u * 16) % 1) - 0.5) > 0.494 ? -1 : 0, seamV = Math.abs(((v * 6) % 1) - 0.5) > 0.49 ? -1 : 0;
    return (seamU + seamV) * 0.6 + noise(u, v, 4, 16) * 0.35 + (Math.sin(u * 16 * TAU) * 0.08);
  }, 2.2, [6, 1]);
  const hullMap = tex(1024, 256, (c, w, h) => pixels(c, w, h, (u, v) => {
    // v: 0 at the deck edge, 1 at the keel; the waterline is at (DECK - 0) / (DECK - KEEL).
    const wl = DECK / (DECK - KEEL), y = v;
    let col = built || noise(u * 3, v * 2, 4, 8) < 0.62 ? [196, 30, 26] : [128, 132, 136];
    if (y > wl - 0.04 && y < wl + 0.05) col = [22, 22, 24];
    if (y >= wl + 0.05) col = built ? [70, 26, 24] : [110, 112, 114];
    const streak = Math.max(0, noise(u * 40, 0.1, 2, 8) - 0.62) * 2.2 * Math.min(1, y * 3);
    const grime = (noise(u * 2, v * 2, 5, 8) - 0.5) * 0.22 - streak * 0.35;
    const rust = Math.max(0, noise(u * 30, v * 3, 3, 8) - 0.7) * 1.5 * (y > wl - 0.1 && y < wl + 0.02 ? 1 : 0.2);
    return [Math.min(255, col[0] * (1 + grime) + rust * 60), Math.min(255, col[1] * (1 + grime) + rust * 25), Math.min(255, col[2] * (1 + grime))];
  }));
  const hullMat = new THREE.MeshPhysicalMaterial({ map: hullMap, normalMap: plateN, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 1, roughnessMap: roughMap(256, 0.42, 0.35, 8, [6, 1]), clearcoat: 0.25, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
  // The hull surface: stations along the length, points round each section from keel to deck edge.
  const NU = 140, NV = 34;
  const halfWidth = (u, y) => {
    const t = (y - KEEL) / (DECK - KEEL);
    const bilge = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 1 - t / 0.22), 2)));
    let plan = 1;
    if (u > 0.68) plan = Math.max(0, 1 - Math.pow((u - 0.68) / 0.32, 1.7));
    if (u < 0.06) plan = 0.86 + (u / 0.06) * 0.14;
    const flare = u > 0.6 ? 1 + 0.18 * t * Math.min(1, (u - 0.6) / 0.3) : 1;
    return B * plan * bilge * flare;
  };
  const xAt = (u, y) => -L / 2 + u * (L + RAKE * Math.max(0, (y - KEEL) / (DECK - KEEL)) * 1.0);
  const pos = [], uv = [], idx = [];
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) {
      const u = i / NU, y = DECK - (j / NV) * (DECK - KEEL);
      pos.push(xAt(u, y), y, side * halfWidth(u, y));
      uv.push(side > 0 ? u : 1 - u, j / NV);
    }
    for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
      const a = base + i * (NV + 1) + j, b = a + NV + 1;
      if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const hg = new THREE.BufferGeometry();
  hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hg.setIndex(idx);
  hg.computeVertexNormals();
  add(g, hg, hullMat);
  // The transom (the flat stern) and the deck.
  const transom = new THREE.Shape();
  for (let j = 0; j <= NV; j++) { const y = DECK - (j / NV) * (DECK - KEEL); const w = halfWidth(0, y); j ? transom.lineTo(w, y) : transom.moveTo(w, y); }
  for (let j = NV; j >= 0; j--) { const y = DECK - (j / NV) * (DECK - KEEL); transom.lineTo(-halfWidth(0, y), y); }
  const tr = add(g, new THREE.ShapeGeometry(transom), paint(built ? '#a51e1c' : '#8a3a30', { rough: 0.45, repeat: 2 }), [-L / 2, 0, 0]);
  tr.material.side = THREE.DoubleSide;
  tr.rotation.y = -Math.PI / 2;
  const deckShape = new THREE.Shape();
  for (let i = 0; i <= NU; i++) { const u = i / NU; const p = [xAt(u, DECK), halfWidth(u, DECK)]; i ? deckShape.lineTo(p[0], p[1]) : deckShape.moveTo(p[0], p[1]); }
  for (let i = NU; i >= 0; i--) { const u = i / NU; deckShape.lineTo(xAt(u, DECK), -halfWidth(u, DECK)); }
  const deckTex = tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.85 + (noise(u, v, 5, 16) - 0.5) * 0.3; return [86 * k, 98 * k, 92 * k]; }), { repeat: [12, 3] });
  const deck = add(g, new THREE.ShapeGeometry(deckShape), new THREE.MeshPhysicalMaterial({ map: deckTex, roughness: 0.8, normalMap: normalMap(256, (u, v) => (Math.random() > 0.5 ? 0.05 : 0) + noise(u, v, 3, 32) * 0.4, 2, [40, 10]), normalScale: new THREE.Vector2(0.4, 0.4) }), [0, DECK, 0]);
  deck.rotation.x = -Math.PI / 2;
  // Bulwark cap along the deck edge, and railings on top.
  const posts = [], rails = [];
  for (let i = 2; i < NU - 3; i += 1) {
    const u = i / NU, x = xAt(u, DECK), w = halfWidth(u, DECK);
    for (const s of [1, -1]) posts.push({ at: [x, DECK + 0.55, s * (w - 0.05)], size: 1 });
  }
  scatter(g, new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), paint('#e9ebe8', { rough: 0.4 }), posts);
  for (const s of [1, -1]) for (const hgt of [0.5, 1.05]) {
    const pts = [];
    for (let i = 2; i < NU - 3; i += 4) { const u = i / NU; pts.push([xAt(u, DECK), DECK + hgt, s * (halfWidth(u, DECK) - 0.05)]); }
    add(g, tube(pts, 0.03, 160), paint('#e9ebe8', { rough: 0.4 }));
  }
  // Her name near the bow, both sides, in white capitals on the red; draft marks at bow and stern.
  if (built) {
    for (const s of [1, -1]) {
      const u0 = 0.63, x = xAt(u0, 3), w = halfWidth(u0, 3);
      const name = decal('SIR DAVID ATTENBOROUGH', 24, 1.9, { colour: '#f6f4ef', font: '700 150px "Helvetica Neue", Arial, sans-serif' });
      name.position.set(x - 8, 4.4, s * (halfWidth(u0, 4.4) + 0.06));
      if (s < 0) name.rotation.y = Math.PI;
      g.add(name);
      for (const [u, xo] of [[0.93, 0], [0.02, 0]]) for (let m = 0; m < 5; m++) {
        const mark = decal(`${4 + m * 2}M`, 1.1, 0.5, { colour: '#f2f2f0', font: '700 160px "Helvetica Neue", Arial, sans-serif' });
        const y = -4 + m * 1.6, ww = halfWidth(u, y);
        mark.position.set(xAt(u, y) + xo, y, s * (ww + 0.05));
        if (s < 0) mark.rotation.y = Math.PI;
        g.add(mark);
      }
    }
  }
  // Anchors in their pockets at the bow, and a row of portholes.
  for (const s of [1, -1]) {
    const u = 0.86, y = 3.5, x = xAt(u, y), w = halfWidth(u, y);
    const pocket = add(g, new THREE.CircleGeometry(1.0, 24), paint('#1a1a1a', { rough: 0.6 }), [x, y, s * (w + 0.02)], false);
    pocket.rotation.y = s > 0 ? 0.3 : Math.PI - 0.3;
    const anchor = new THREE.Group();
    add(anchor, new RoundedBoxGeometry(0.5, 2.0, 0.35, 2, 0.08), metal('#2c2c2e', 0.55), [0, -0.7, 0]);
    for (const fx of [-1, 1]) add(anchor, new RoundedBoxGeometry(0.7, 1.0, 0.3, 2, 0.08), metal('#2c2c2e', 0.55), [fx * 0.45, -1.4, 0]).rotation.z = fx * 0.5;
    anchor.position.set(x, y + 0.2, s * (w + 0.2));
    anchor.rotation.y = s > 0 ? 0.3 : -0.3;
    g.add(anchor);
    const ports = [];
    for (let k = 0; k < 14; k++) { const uu = 0.45 + k * 0.016, yy = 4.6, xx = xAt(uu, yy), ww = halfWidth(uu, yy); ports.push({ at: [xx, yy, s * (ww + 0.03)], turn: [Math.PI / 2, 0, 0], size: 1 }); }
    if (built) scatter(g, new THREE.CylinderGeometry(0.28, 0.28, 0.06, 20), glass('#0a1016', 0.05), ports, false);
  }

  /* Above the deck. */
  const white = paint('#eef0ee', { rough: 0.38, coat: 0.35, grime: 0.18, repeat: 6 });
  const windowsTex = (cols, rows, tall = 0.5) => tex(1024, 256, (c, w, h) => {
    c.fillStyle = '#eef0ee'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const x = (k + 0.2) * (w / cols), y = (r + (1 - tall) / 2) * (h / rows);
      c.fillStyle = '#16232c'; c.fillRect(x, y, (w / cols) * 0.6, (h / rows) * tall);
      c.fillStyle = 'rgba(160,200,230,0.25)'; c.fillRect(x, y, (w / cols) * 0.6, (h / rows) * tall * 0.35);
    }
    for (let k = 0; k < 600; k++) { c.fillStyle = `rgba(90,80,60,${Math.random() * 0.04})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 12); }
  });
  const block = (x0, x1, y0, h, w, cols, rows) => {
    const m = new THREE.MeshPhysicalMaterial({ map: windowsTex(cols, rows), roughness: 0.35, clearcoat: 0.4, normalMap: white.normalMap, normalScale: new THREE.Vector2(0.15, 0.15) });
    const b = add(g, new THREE.BoxGeometry(x1 - x0, h, w), [m, m, white, white, m, m], [(x0 + x1) / 2, y0 + h / 2, 0]);
    return b;
  };
  block(4, 42, DECK, 5.5, 21, 22, 2);
  block(10, 40, DECK + 5.5, 3.2, 19, 18, 1);
  block(16, 38, DECK + 8.7, 3.2, 17, 14, 1);
  // The bridge: a deck of windows raked forward, with wings out over the sides.
  const bridge = new THREE.Group();
  add(bridge, new RoundedBoxGeometry(12, 3.3, 22, 2, 0.3), white, [0, 1.65, 0]);
  const bw = add(bridge, new THREE.BoxGeometry(0.2, 1.6, 21.6), glass('#0c161d', 0.03), [6.05, 2.0, 0], false);
  bw.rotation.z = -0.2;
  for (let k = -10; k <= 10; k += 1.35) add(bridge, new THREE.BoxGeometry(0.12, 1.7, 0.12), white, [6.15, 2.0, k], false).rotation.z = -0.2;
  for (const s of [1, -1]) add(bridge, new THREE.BoxGeometry(2.5, 0.35, 2.5), white, [3.5, 1.0, s * 12.4]);
  add(bridge, new THREE.BoxGeometry(12.6, 0.3, 22.6), paint('#2b2d30', { rough: 0.5 }), [0, 3.45, 0]);
  bridge.position.set(30, DECK + 11.9, 0);
  g.add(bridge);
  if (!built) { g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; }); return Object.assign(g, { length: L, deck: DECK, halfWidth, xAt, scanners: [], spin() {} }); }
  // The mast: a tapered tower with platforms, two radar scanners, satellite domes, aerials and lights.
  const mast = new THREE.Group();
  add(mast, new THREE.CylinderGeometry(0.55, 0.9, 9, 12), white, [0, 4.5, 0]);
  for (const y of [4, 7]) add(mast, new THREE.BoxGeometry(3.6, 0.15, 3.6), white, [0, y, 0]);
  const scanners = [3.2, 7.4].map((y) => { const s = new THREE.Group(); add(s, new THREE.BoxGeometry(0.25, 0.25, 4.2), paint('#f4f4f2', { rough: 0.3 }), [0, 0.4, 0]); add(s, new THREE.CylinderGeometry(0.35, 0.35, 0.5, 12), paint('#4a4d52', { rough: 0.5 }), [0, 0, 0]); s.position.set(1.0, y + 0.15, 0); mast.add(s); return s; });
  for (const [x, z, r] of [[-1.2, 1.2, 0.7], [-1.2, -1.2, 0.7], [0, 0, 0.9]]) add(mast, new THREE.SphereGeometry(r, 24, 16), plastic('#f6f6f4', 0.3), [x, r === 0.9 ? 9.6 : 7.8, z]);
  for (const [x, z, h] of [[0.6, 0.6, 3], [-0.6, -0.4, 2.2], [0.2, -0.9, 2.6]]) add(mast, new THREE.CylinderGeometry(0.03, 0.05, h, 6), metal('#d0d2d4', 0.3), [x, 9.5 + h / 2, z]);
  mast.position.set(28, DECK + 15.3, 0);
  g.add(mast);
  // The funnel, white with a black top and its exhausts; lifeboats in their davits either side.
  const funnel = new THREE.Group();
  add(funnel, new RoundedBoxGeometry(5, 8, 6.5, 3, 1.2), white, [0, 4, 0]);
  add(funnel, new RoundedBoxGeometry(5.05, 1.4, 6.55, 3, 1.2), paint('#1c1d20', { rough: 0.6 }), [0, 7.4, 0]);
  for (const z of [-1.2, 0, 1.2]) add(funnel, new THREE.CylinderGeometry(0.35, 0.35, 1.4, 14), metal('#3a3a3c', 0.6), [0.5, 8.6, z]);
  funnel.position.set(12, DECK + 8.7, 0);
  g.add(funnel);
  for (const s of [1, -1]) {
    const boat = new THREE.Group();
    add(boat, new THREE.CapsuleGeometry(1.4, 6.5, 6, 16).rotateZ(Math.PI / 2), paint('#f06a1c', { rough: 0.3, coat: 0.7 }), [0, 0, 0]).scale.set(1, 0.85, 1);
    add(boat, new THREE.BoxGeometry(5, 0.6, 2.4), paint('#f4f4f2', { rough: 0.35 }), [0, -0.9, 0]);
    for (let k = -2; k <= 2; k++) add(boat, new THREE.CylinderGeometry(0.22, 0.22, 0.1, 14), glass('#0c161d'), [k * 1.1, 0.5, s * 1.25], false).rotation.x = Math.PI / 2;
    for (const dx of [-3, 3]) add(boat, new THREE.BoxGeometry(0.4, 3.5, 0.4), paint('#e9ebe8', { rough: 0.4 }), [dx, 0.8, -s * 0.8]);
    boat.position.set(20, DECK + 4, s * 11.6);
    g.add(boat);
  }
  // The hangar with the helideck on top: green, with the white circle and H, and a safety net round it.
  add(g, new RoundedBoxGeometry(14, 6, 18, 2, 0.3), white, [-4, DECK + 3, 0]);
  const pad = tex(512, 512, (c, w) => {
    c.fillStyle = '#2f5a3e'; c.fillRect(0, 0, w, w);
    c.strokeStyle = '#f2f2f0'; c.lineWidth = 14; c.beginPath(); c.arc(w / 2, w / 2, w * 0.36, 0, TAU); c.stroke();
    c.strokeStyle = '#f4d23a'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, w - 20);
    c.fillStyle = '#f2f2f0'; c.font = '700 260px "Helvetica Neue", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('H', w / 2, w / 2 + 10);
  });
  const helideck = add(g, new THREE.PlaneGeometry(16, 18), new THREE.MeshPhysicalMaterial({ map: pad, roughness: 0.75 }), [-4, DECK + 6.02, 0], false);
  helideck.rotation.x = -Math.PI / 2;
  // The working deck aft: two yellow cranes, the A-frame over the stern, winch drums, containers, bollards.
  const yellowSteel = paint('#e8b81c', { rough: 0.4, coat: 0.4 });
  for (const s of [1, -1]) {
    const crane = new THREE.Group();
    add(crane, new THREE.CylinderGeometry(0.9, 1.1, 4, 16), yellowSteel, [0, 2, 0]);
    add(crane, new RoundedBoxGeometry(2.2, 2, 2.4, 2, 0.2), yellowSteel, [0, 4.6, 0]);
    add(crane, new THREE.BoxGeometry(1.4, 1.2, 1.2), glass('#0c161d'), [0.9, 4.8, 0.6], false);
    const jib = add(crane, new THREE.BoxGeometry(14, 0.8, 0.8), yellowSteel, [6, 7.2, 0]);
    jib.rotation.z = 0.32;
    add(crane, new THREE.CylinderGeometry(0.03, 0.03, 9, 4), metal('#222', 0.5), [12.2, 4.6, 0]);
    add(crane, new THREE.TorusGeometry(0.25, 0.08, 8, 16), metal('#c9a020', 0.35), [12.2, 0.1, 0]);
    crane.position.set(-26, DECK, s * 8);
    crane.rotation.y = s * 1.4;
    g.add(crane);
  }
  const aframe = new THREE.Group();
  for (const s of [1, -1]) add(aframe, new RoundedBoxGeometry(0.9, 11, 0.9, 2, 0.15), yellowSteel, [0, 5.5, s * 6]);
  add(aframe, new RoundedBoxGeometry(0.9, 0.9, 13, 2, 0.15), yellowSteel, [0, 11, 0]);
  add(aframe, new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16).rotateX(Math.PI / 2), metal('#555', 0.4), [0, 10.3, 0]);
  aframe.position.set(-61, DECK, 0);
  aframe.rotation.z = -0.25;
  g.add(aframe);
  for (const [x, z] of [[-53, -7.5], [-53, 7.5]]) { add(g, new THREE.CylinderGeometry(1.2, 1.2, 2.6, 24).rotateX(Math.PI / 2), metal('#3a4a5a', 0.45), [x, DECK + 1.3, z]); add(g, new THREE.CylinderGeometry(1.25, 1.25, 0.2, 24).rotateX(Math.PI / 2), yellowSteel, [x, DECK + 1.3, z + 1.3]); }
  const box = (x, z, colour) => { const c = new THREE.Group(); add(c, new THREE.BoxGeometry(6, 2.6, 2.45), paint(colour, { rough: 0.55, repeat: 3 }), [0, 1.3, 0]); for (let k = -2.8; k <= 2.8; k += 0.35) add(c, new THREE.BoxGeometry(0.06, 2.4, 2.5), paint(colour, { rough: 0.55 }), [k, 1.3, 0], false); c.position.set(x, DECK, z); g.add(c); };
  box(-36, -6, '#2f5f8f'); box(-36, -3.3, '#d9dcd8'); box(-40, 6, '#3f6f4f');
  for (const [x, z] of [[-55, 9], [-55, -9], [55, 6], [55, -6], [-10, 10], [-10, -10]]) { add(g, new THREE.CylinderGeometry(0.3, 0.35, 0.8, 14), paint('#1d1f22', { rough: 0.5 }), [x, DECK + 0.4, z - 0.4]); add(g, new THREE.CylinderGeometry(0.3, 0.35, 0.8, 14), paint('#1d1f22', { rough: 0.5 }), [x, DECK + 0.4, z + 0.4]); }
  // Navigation lights: red to port, green to starboard, white at the masthead.
  add(g, new THREE.SphereGeometry(0.25, 12, 8), lamp('#ff2a1a', 4), [36, DECK + 12.5, -12.6], false);
  add(g, new THREE.SphereGeometry(0.25, 12, 8), lamp('#1aff5a', 4), [36, DECK + 12.5, 12.6], false);
  add(g, new THREE.SphereGeometry(0.2, 12, 8), lamp('#ffffff', 5), [28, DECK + 25.3, 0], false);
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return Object.assign(g, { length: L, deck: DECK, halfWidth, xAt, scanners, spin(t) { scanners.forEach((s, k) => { s.rotation.y = t * (k ? 2.1 : 1.6); }); } });
}

/* -------------------------------------------------------------- shipyard --- */

/** A dry dock on the Mersey: stepped concrete walls, a wet floor, keel blocks, a gantry crane, scaffolds, floodlights. */
export function buildShipyard() {
  const g = new THREE.Group(), rand = rng(1857);
  const concreteMap = tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.62 + (noise(u, v, 6, 8) - 0.5) * 0.35 - Math.max(0, noise(u * 3, v, 3, 8) - 0.6) * 0.5; return [150 * k, 148 * k, 142 * k]; }), { repeat: [8, 2] });
  const concrete = new THREE.MeshPhysicalMaterial({ map: concreteMap, roughness: 1, roughnessMap: roughMap(512, 0.75, 0.6, 6, [8, 2]), normalMap: normalMap(256, (u, v) => noise(u, v, 5, 16), 3, [8, 2]), normalScale: new THREE.Vector2(0.5, 0.5) });
  const wet = new THREE.MeshPhysicalMaterial({ map: concreteMap, roughness: 1, roughnessMap: roughMap(512, 0.25, 0.7, 4, [10, 4]), color: '#9a9a96', clearcoat: 0.6, clearcoatRoughness: 0.1 });
  add(g, new THREE.BoxGeometry(200, 1, 50), wet, [0, -9, 0]);
  for (const s of [1, -1]) for (let k = 0; k < 5; k++) add(g, new THREE.BoxGeometry(200, 3.6, 3), concrete, [0, -7.2 + k * 3.4, s * (20 + k * 2.4)]);
  for (const s of [1, -1]) add(g, new THREE.BoxGeometry(320, 1, 80), concrete, [0, 6.3, s * 71]);
  for (let k = -55; k <= 55; k += 5) add(g, new THREE.BoxGeometry(1.4, 1.2, 3), wood('#5a3a22', { coat: 0 }), [k, -7.9, 0]);
  // Puddles on the floor.
  for (let k = 0; k < 14; k++) { const p = add(g, new THREE.CircleGeometry(1.5 + rand() * 3, 24), new THREE.MeshPhysicalMaterial({ color: '#2a2c2e', roughness: 0.02, metalness: 0.2 }), [(rand() - 0.5) * 140, -8.48, (rand() - 0.5) * 30], false); p.rotation.x = -Math.PI / 2; p.scale.set(1.6, 1, 1); }
  // Scaffolding along both sides of the hull: poles, ledgers and planks.
  const poles = [], planks = [];
  for (const s of [1, -1]) for (let x = -55; x <= 50; x += 3) {
    for (const d of [13.2, 14.6]) poles.push({ at: [x, 0, s * d], size: [1, 1, 1] });
    for (let y = -6; y <= 7; y += 2.5) planks.push({ at: [x + 1.5, y, s * 13.9], size: [3, 0.08, 1.3], colour: ['#9a7a4a', '#8a6a3a', '#a68452'][Math.floor(rand() * 3)] });
  }
  scatter(g, new THREE.CylinderGeometry(0.06, 0.06, 16, 6), metal('#9ea2a6', 0.45), poles);
  scatter(g, new THREE.BoxGeometry(1, 1, 1), wood('#ffffff', { coat: 0 }), planks);
  // The gantry crane straddling the dock.
  const gantry = new THREE.Group();
  const ys = paint('#e2b21c', { rough: 0.5, coat: 0.2 });
  for (const s of [1, -1]) { add(gantry, new THREE.BoxGeometry(2.2, 50, 2.2), ys, [0, 25, s * 30]); add(gantry, new THREE.BoxGeometry(14, 1.6, 2.2), ys, [0, 0.8, s * 30]); }
  add(gantry, new THREE.BoxGeometry(3.2, 4, 64), ys, [0, 50, 0]);
  add(gantry, new THREE.BoxGeometry(4, 3, 5), paint('#3b4048', { rough: 0.5 }), [0, 47, 6]);
  add(gantry, new THREE.CylinderGeometry(0.06, 0.06, 26, 4), metal('#222', 0.5), [0, 33, 6]);
  add(gantry, new RoundedBoxGeometry(3, 1.2, 1.4, 2, 0.2), ys, [0, 20, 6]);
  gantry.position.set(-20, 0, 0);
  g.add(gantry);
  // Floodlight masts, lit.
  for (const [x, z] of [[-70, 34], [10, 34], [70, -34], [-30, -34]]) {
    add(g, new THREE.CylinderGeometry(0.3, 0.4, 30, 8), metal('#7a7e82', 0.5), [x, 15, z]);
    add(g, new THREE.BoxGeometry(3, 1.2, 1), lamp('#fff3d8', 8), [x, 30, z - Math.sign(z)], false);
  }
  // Sheds and a tower crane in the distance.
  for (let k = 0; k < 6; k++) add(g, new THREE.BoxGeometry(40, 18 + rand() * 10, 26), paint(['#7f8a8f', '#6f7a80', '#8a8f86'][k % 3], { rough: 0.7, repeat: 8 }), [-130 + k * 50, 10, -90 - rand() * 20]);
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return g;
}

/** Welding sparks: bright points thrown out and falling, as `sparks(t)` sets them. */
export function buildSparks(count = 160) {
  const pg = new THREE.BufferGeometry(), pos = new Float32Array(count * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = tex(32, 32, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,230,1)'); r.addColorStop(0.3, 'rgba(255,190,80,0.9)'); r.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: dot, size: 0.35, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  const glow = new THREE.PointLight('#ffb35a', 0, 14);
  const g = new THREE.Group();
  g.add(pts, glow);
  const rand = rng(5);
  const seeds = Array.from({ length: count }, () => [rand(), rand() * TAU, 1 + rand() * 4, rand()]);
  return Object.assign(g, {
    sparks(t) {
      seeds.forEach(([phase, a, v, up], i) => {
        const age = ((t * 1.3 + phase) % 1) * 1.2;
        pos[i * 3] = Math.cos(a) * v * age; pos[i * 3 + 2] = Math.sin(a) * v * age * 0.6 + 0.3; pos[i * 3 + 1] = up * 2 * age - 4.9 * age * age;
      });
      pg.attributes.position.needsUpdate = true;
      glow.intensity = 40 + 30 * Math.sin(t * 37) * Math.sin(t * 13);
    },
  });
}

/* ---------------------------------------------------- the phone on a table --- */

/**
 * A phone lying on a wooden café table, ten times life size: aluminium frame, glass back with a camera bump,
 * the screen a canvas (`screen.canvas`, redraw then `screen.texture.needsUpdate = true`). Round it, a mug of
 * coffee, a notebook and pen, fairy lights far behind.
 */
export function buildPhoneSet() {
  const g = new THREE.Group(), rand = rng(31);
  const top = add(g, new THREE.BoxGeometry(14, 0.6, 9), wood('#6e4428', { repeat: [2, 1], seed: 9 }), [0, -0.3, 0]);
  top.receiveShadow = true;
  const phone = new THREE.Group();
  const W = 0.72, H = 1.5, D = 0.08;
  add(phone, new RoundedBoxGeometry(W, D, H, 6, 0.1), metal('#c9ccd0', 0.22), [0, D / 2, 0]);
  const c = document.createElement('canvas');
  c.width = 720; c.height = 1500;
  const screenTex = new THREE.CanvasTexture(c);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  screenTex.anisotropy = 8;
  const screen = add(phone, new THREE.PlaneGeometry(W - 0.05, H - 0.05), new THREE.MeshPhysicalMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: screenTex, emissiveIntensity: 1.0, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0 }), [0, D + 0.002, 0], false);
  screen.rotation.x = -Math.PI / 2;
  add(phone, new RoundedBoxGeometry(W - 0.01, 0.004, H - 0.01, 4, 0.09), glass('#05070a', 0.02), [0, D - 0.0015, 0], false);
  add(phone, new RoundedBoxGeometry(0.16, 0.012, 0.045, 3, 0.02), new THREE.MeshBasicMaterial({ color: '#000000' }), [0, D + 0.006, -H / 2 + 0.09], false);
  for (const [z, l] of [[-0.35, 0.18], [-0.12, 0.12], [0.02, 0.12]]) add(phone, new RoundedBoxGeometry(0.02, 0.03, l, 2, 0.008), metal('#b9bcc0', 0.25), [-W / 2 - 0.005, D / 2, z]);
  add(phone, new RoundedBoxGeometry(0.02, 0.03, 0.22, 2, 0.008), metal('#b9bcc0', 0.25), [W / 2 + 0.005, D / 2, -0.25]);
  phone.rotation.y = 0.12;
  g.add(phone);
  // A mug of coffee, a notebook with a pencil, a small plant; strings of warm lights out of focus far behind.
  const mug = new THREE.Group();
  add(mug, turned([[0, 0], [0.55, 0], [0.6, 0.05], [0.62, 1.1], [0.57, 1.1], [0.55, 0.12], [0, 0.12]], 48), new THREE.MeshPhysicalMaterial({ color: '#2f5d7a', roughness: 0.18, clearcoat: 1 }));
  add(mug, new THREE.CylinderGeometry(0.56, 0.56, 0.02, 40), new THREE.MeshPhysicalMaterial({ color: '#3a2214', roughness: 0.05, clearcoat: 1 }), [0, 0.95, 0], false);
  add(mug, new THREE.TorusGeometry(0.28, 0.07, 12, 24, Math.PI), new THREE.MeshPhysicalMaterial({ color: '#2f5d7a', roughness: 0.18, clearcoat: 1 }), [0.62, 0.55, 0]).rotation.z = -Math.PI / 2;
  mug.position.set(-2.4, 0, -1.6);
  g.add(mug);
  const book = new THREE.Group();
  add(book, new RoundedBoxGeometry(2.2, 0.2, 3, 2, 0.03), plastic('#7a2a2a', 0.6), [0, 0.1, 0]);
  add(book, new THREE.BoxGeometry(2.1, 0.16, 2.9), plastic('#f4efe4', 0.9), [0.04, 0.1, 0]);
  const pencil = add(book, new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6).rotateZ(Math.PI / 2), paint('#f2c218', { rough: 0.4 }), [0, 0.25, 0.6]);
  pencil.rotation.y = 0.4;
  book.position.set(2.6, 0, 1.2);
  book.rotation.y = -0.3;
  g.add(book);
  for (let k = 0; k < 40; k++) add(g, new THREE.SphereGeometry(0.12, 10, 8), lamp('#ffcf8a', 4), [-14 + k * 0.7, 3 + Math.sin(k * 0.8) * 0.6, -14 - rand() * 3], false);
  // Reading glasses folded on the table; a set of keys.
  const specs = new THREE.Group();
  for (const s of [1, -1]) { add(specs, new THREE.TorusGeometry(0.26, 0.025, 8, 32), plastic('#2a1a14', 0.3), [s * 0.32, 0.03, 0]).rotation.x = Math.PI / 2; add(specs, new THREE.CircleGeometry(0.25, 32), new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 0, transparent: true, opacity: 0.15, roughness: 0, clearcoat: 1 }), [s * 0.32, 0.035, 0], false).rotation.x = -Math.PI / 2; }
  add(specs, new THREE.TorusGeometry(0.07, 0.02, 6, 12, Math.PI), plastic('#2a1a14', 0.3), [0, 0.04, 0]).rotation.x = Math.PI / 2;
  specs.position.set(1.4, 0, -1.9); specs.rotation.y = 0.5;
  g.add(specs);
  const keys = new THREE.Group();
  add(keys, new THREE.TorusGeometry(0.18, 0.02, 8, 24), metal('#c9ccd0', 0.25), [0, 0.02, 0]).rotation.x = Math.PI / 2;
  for (let k = 0; k < 3; k++) { const key = add(keys, new RoundedBoxGeometry(0.1, 0.02, 0.55, 2, 0.01), metal(['#d6aa45', '#c9ccd0', '#b9bcc0'][k], 0.25), [Math.cos(k * 1.2) * 0.3, 0.02, Math.sin(k * 1.2) * 0.3 + 0.2]); key.rotation.y = k * 1.2; }
  keys.position.set(-1.6, 0, 1.9);
  g.add(keys);
  add(g, new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({ color: '#2a201a', roughness: 1 }), [0, 6, -18], false);
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return Object.assign(g, { phone, screen: { canvas: c, texture: screenTex, mesh: screen } });
}

/* ---------------------------------------------------------- radio studio --- */

/**
 * A local radio studio, five times life size: a broadcast microphone on a sprung arm with a shock mount and pop
 * shield, a mixing desk of faders and lit buttons, headphones, acoustic foam on the wall, and the ON AIR light.
 */
export function buildStudio() {
  const g = new THREE.Group(), rand = rng(88);
  add(g, new RoundedBoxGeometry(12, 0.4, 6, 2, 0.1), new THREE.MeshPhysicalMaterial({ color: '#2a2a2e', roughness: 0.55, clearcoat: 0.3 }), [0, -0.2, 0]);
  // The desk: faders in channels, knobs, lit buttons, level meters.
  const desk = new THREE.Group();
  add(desk, new RoundedBoxGeometry(6, 0.3, 2.6, 2, 0.06), plastic('#1c1d20', 0.5), [0, 0.15, 0]);
  const faders = [], caps = [], buttons = [], knobs = [];
  for (let k = 0; k < 12; k++) {
    const x = -2.6 + k * 0.47;
    faders.push({ at: [x, 0.31, 0.5], size: [0.04, 0.02, 1.3], colour: '#0a0a0b' });
    caps.push({ at: [x, 0.38, 0.5 + Math.sin(k * 1.7) * 0.4], size: 1, colour: k % 4 === 0 ? '#d63a2c' : '#d8d8d4' });
    for (let j = 0; j < 3; j++) knobs.push({ at: [x, 0.36, -0.4 - j * 0.32], size: 1, colour: ['#3a6fd8', '#d8a63a', '#5a5a5e'][j] });
    buttons.push({ at: [x, 0.33, -0.05], size: 1, colour: k % 3 ? '#3ad86a' : '#ffb13a' });
  }
  scatter(desk, new THREE.BoxGeometry(1, 1, 1), plastic('#ffffff', 0.4), faders, false);
  scatter(desk, new RoundedBoxGeometry(0.2, 0.14, 0.12, 2, 0.03), plastic('#ffffff', 0.35), caps, false);
  scatter(desk, new THREE.CylinderGeometry(0.08, 0.09, 0.12, 16), plastic('#ffffff', 0.3), knobs, false);
  scatter(desk, new RoundedBoxGeometry(0.16, 0.05, 0.12, 2, 0.02), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1.2 }), buttons, false);
  desk.position.set(0, 0, 1.2);
  g.add(desk);
  // Headphones on the desk.
  const phones = new THREE.Group();
  add(phones, new THREE.TorusGeometry(0.55, 0.06, 12, 32, Math.PI), plastic('#1b1b1d', 0.4), [0, 0, 0]);
  for (const s of [1, -1]) add(phones, new THREE.CylinderGeometry(0.28, 0.28, 0.2, 24).rotateZ(Math.PI / 2), rubber('#1b1b1d'), [s * 0.55, -0.05, 0]);
  phones.rotation.set(-Math.PI / 2 + 0.2, 0, 0.3);
  phones.position.set(3.6, 0.3, 1.0);
  g.add(phones);
  // The microphone: a turned body, a domed grille of fine mesh, a shock mount on elastic, a pop shield, the arm.
  const mic = new THREE.Group();
  add(mic, turned([[0, -1.1], [0.2, -1.1], [0.22, -1.0], [0.22, 0.2], [0.2, 0.25], [0, 0.25]], 48), metal('#1d1e20', 0.35));
  const mesh = tex(512, 256, (c, w, h) => { c.fillStyle = '#d8dadc'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1b1d'; for (let y = 4; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) { c.beginPath(); c.arc(x, y, 2.8, 0, TAU); c.fill(); } }, { repeat: [1, 1] });
  add(mic, turned([[0.0, 0.2], [0.23, 0.22], [0.25, 0.4], [0.24, 0.62], [0.17, 0.78], [0.0, 0.84]], 48), new THREE.MeshPhysicalMaterial({ color: '#9a9da2', metalness: 1, roughness: 0.4, map: mesh, normalMap: normalMap(256, (u, v) => { const x = (u * 64) % 1, y = (v * 32) % 1; return Math.hypot(x - 0.5, y - 0.5) < 0.3 ? -1 : 0; }, 2, [1, 1]), normalScale: new THREE.Vector2(0.6, 0.6) }));
  add(mic, new THREE.SphereGeometry(0.2, 24, 16), rubber('#1a1a1c'), [0, 0.5, 0]);
  add(mic, new THREE.TorusGeometry(0.235, 0.012, 8, 40), metal('#c9ccd0', 0.25), [0, 0.22, 0]).rotation.x = Math.PI / 2;
  const mount = new THREE.Group();
  for (const y of [-0.9, -0.25]) add(mount, new THREE.TorusGeometry(0.33, 0.022, 10, 40), metal('#2a2b2e', 0.35), [0, y, 0]).rotation.x = Math.PI / 2;
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; add(mount, tube([[Math.cos(a) * 0.33, -0.9, Math.sin(a) * 0.33], [Math.cos(a) * 0.22, -0.58, Math.sin(a) * 0.22], [Math.cos(a + 0.5) * 0.33, -0.25, Math.sin(a + 0.5) * 0.33]], 0.008, 12), rubber('#0e0e0f')); }
  mic.add(mount);
  const shield = new THREE.Group();
  add(shield, new THREE.TorusGeometry(0.5, 0.03, 10, 48), plastic('#121214', 0.4));
  add(shield, new THREE.CircleGeometry(0.5, 48), new THREE.MeshPhysicalMaterial({ color: '#0a0a0a', transparent: true, opacity: 0.35, roughness: 0.9, side: THREE.DoubleSide, depthWrite: false }), [0, 0, 0], false);
  add(shield, tube([[0, -0.5, 0], [0.1, -0.9, -0.3], [0.3, -1.2, -0.9]], 0.02, 16), metal('#2a2b2e', 0.35));
  shield.position.set(0, 0.5, 0.9);
  mic.add(shield);
  const arm = new THREE.Group();
  add(arm, new THREE.BoxGeometry(0.12, 0.12, 4), metal('#1d1e20', 0.35), [0, 0, 2]);
  add(arm, new THREE.BoxGeometry(0.12, 0.12, 4), metal('#1d1e20', 0.35), [0, -0.35, 2]);
  for (let k = 0; k < 18; k++) add(arm, new THREE.TorusGeometry(0.07, 0.015, 6, 12), metal('#9a9da1', 0.3), [0.12, -0.15, 1.2 + k * 0.05], false).rotation.y = Math.PI / 2;
  arm.position.set(0, -1.0, -4);
  arm.rotation.x = -0.25;
  mic.add(arm);
  mic.rotation.set(0.35, 0.3, 0);
  mic.position.set(-0.4, 2.6, 0.2);
  g.add(mic);
  // The wall: wedges of acoustic foam, and the ON AIR light glowing red.
  const wedges = [];
  for (let x = -16; x < 16; x += 1) for (let y = 0; y < 14; y += 1) wedges.push({ at: [x + 0.5, y + 0.5, -6], turn: [(x + y) % 2 ? 0 : 0, 0, (x + y) % 2 ? Math.PI / 2 : 0], size: 1 });
  scatter(g, new THREE.ConeGeometry(0.35, 0.6, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), new THREE.MeshPhysicalMaterial({ color: '#2b3442', roughness: 1, sheen: 0.6, sheenColor: new THREE.Color('#5a6a80') }), wedges);
  const sign = new THREE.Group();
  add(sign, new RoundedBoxGeometry(3.4, 1.2, 0.4, 3, 0.1), metal('#1b1b1d', 0.4));
  const onair = tex(512, 180, (c, w, h) => { c.fillStyle = '#2a0404'; c.fillRect(0, 0, w, h); c.fillStyle = '#ff3b2a'; c.font = '800 120px "Helvetica Neue", Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ON AIR', w / 2, h / 2 + 6); });
  add(sign, new THREE.PlaneGeometry(3.1, 1.0), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: onair, emissiveIntensity: 2.4 }), [0, 0, 0.21], false);
  const glow = new THREE.PointLight('#ff3020', 25, 9);
  glow.position.set(0, 0, 1);
  sign.add(glow);
  sign.position.set(-1.4, 4.6, -4.8);
  sign.scale.setScalar(0.5);
  const wave = tex(640, 360, (c, w, h) => { c.fillStyle = '#0b1218'; c.fillRect(0, 0, w, h); c.strokeStyle = '#3ad86a'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x < w; x++) { const y = h / 2 + Math.sin(x * 0.07) * Math.sin(x * 0.013) * 90 * (0.4 + noise(x / w, 0.3, 3, 8)); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.fillStyle = '#d8dde2'; c.font = '600 28px "Helvetica Neue", Arial'; c.fillText('MIC 1  ● LIVE', 20, 40); });
  const mon = new THREE.Group();
  add(mon, new RoundedBoxGeometry(3.2, 1.9, 0.12, 2, 0.04), plastic('#121315', 0.4));
  add(mon, new THREE.PlaneGeometry(3.0, 1.7), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: wave, emissiveIntensity: 1.2 }), [0, 0, 0.065], false);
  add(mon, new THREE.CylinderGeometry(0.06, 0.06, 1.0, 10), metal('#2a2b2e', 0.4), [0, -1.4, -0.1]);
  mon.position.set(3.2, 1.9, -1.6);
  mon.rotation.y = -0.35;
  g.add(mon);
  g.add(sign);
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return Object.assign(g, { mic, sign });
}

/* --------------------------------------------------- the minister's desk --- */

/**
 * A desk in a government office, five times life size: green leather inlay on mahogany, the paper with the
 * winning name on it (`paper.canvas`), a rubber stamp and its ink pad, a fountain pen, a brass lamp out of focus.
 * `stamp.press(p)` brings the stamp down (0 up, 1 on the paper).
 */
export function buildDesk() {
  const g = new THREE.Group();
  add(g, new RoundedBoxGeometry(16, 0.6, 9, 2, 0.1), wood('#5a2a1a', { repeat: [2, 1], seed: 4 }), [0, -0.3, 0]);
  const leather = tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.8 + (noise(u, v, 6, 16) - 0.5) * 0.3; return [40 * k, 82 * k, 58 * k]; }), { repeat: [2, 1] });
  add(g, new THREE.BoxGeometry(11, 0.03, 6.5), new THREE.MeshPhysicalMaterial({ map: leather, roughness: 0.55, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 4, [3, 2]), normalScale: new THREE.Vector2(0.5, 0.5) }), [0, 0.015, 0]);
  // The paper: a printout of the poll's winner, to be stamped.
  const c = document.createElement('canvas');
  c.width = 850; c.height = 1100;
  const paperTex = new THREE.CanvasTexture(c);
  paperTex.colorSpace = THREE.SRGBColorSpace;
  paperTex.anisotropy = 8;
  const paper = add(g, new THREE.PlaneGeometry(2.1, 2.72), new THREE.MeshPhysicalMaterial({ map: paperTex, roughness: 0.9 }), [0, 0.04, 0], false);
  paper.rotation.set(-Math.PI / 2, 0, 0.06);
  for (let k = 1; k < 4; k++) { const sheet = add(g, new THREE.PlaneGeometry(2.1, 2.72), new THREE.MeshPhysicalMaterial({ color: '#f2efe8', roughness: 0.9 }), [k * 0.03, 0.04 - k * 0.006, k * 0.02], false); sheet.rotation.set(-Math.PI / 2, 0, 0.06 + k * 0.05); }
  // The rubber stamp: a turned wooden handle, a block, the red rubber face.
  const stamp = new THREE.Group();
  const lift = new THREE.Group();
  add(lift, turned([[0, 0.5], [0.3, 0.5], [0.34, 0.6], [0.16, 0.9], [0.14, 1.4], [0.3, 1.7], [0.28, 1.9], [0, 1.95]], 32), wood('#8a5a32', { seed: 7 }));
  add(lift, new RoundedBoxGeometry(1.2, 0.35, 0.7, 2, 0.04), wood('#6a3e22', { seed: 8 }), [0, 0.32, 0]);
  add(lift, new THREE.BoxGeometry(1.1, 0.1, 0.6), rubber('#8a1a14'), [0, 0.1, 0]);
  stamp.add(lift);
  stamp.position.set(0.1, 0.05, 0.1);
  g.add(stamp);
  const pad = new THREE.Group();
  add(pad, new RoundedBoxGeometry(1.6, 0.2, 1.1, 2, 0.05), metal('#2a2c30', 0.4), [0, 0.1, 0]);
  add(pad, new THREE.BoxGeometry(1.4, 0.03, 0.9), new THREE.MeshPhysicalMaterial({ color: '#7a0d0a', roughness: 0.4, clearcoat: 0.5 }), [0, 0.2, 0], false);
  pad.position.set(2.6, 0, -1.4);
  g.add(pad);
  // A fountain pen, black with gold bands and nib; an inkwell; the brass lamp behind.
  const pen = new THREE.Group();
  add(pen, turned([[0, -1.2], [0.07, -1.1], [0.09, 0.5], [0.08, 0.9], [0, 1.0]], 24), new THREE.MeshPhysicalMaterial({ color: '#0c0c0e', roughness: 0.12, clearcoat: 1 }));
  for (const y of [0.45, -0.3]) add(pen, new THREE.CylinderGeometry(0.093, 0.093, 0.05, 24), metal('#d6aa45', 0.2), [0, y, 0]);
  add(pen, new THREE.ConeGeometry(0.06, 0.3, 4), metal('#d6aa45', 0.2), [0, -1.32, 0]).rotation.y = Math.PI / 4;
  add(pen, new THREE.BoxGeometry(0.03, 0.8, 0.04), metal('#d6aa45', 0.2), [0.1, 0.5, 0]);
  pen.rotation.set(Math.PI / 2, 0, 0.9);
  pen.position.set(-2.4, 0.1, 0.8);
  g.add(pen);
  add(g, new THREE.CylinderGeometry(0.4, 0.45, 0.6, 24), glass('#20303a', 0.05), [-3.4, 0.3, -2]);
  const lampG = new THREE.Group();
  add(lampG, new THREE.CylinderGeometry(0.8, 0.9, 0.2, 24), metal('#d6aa45', 0.25), [0, 0.1, 0]);
  add(lampG, new THREE.CylinderGeometry(0.06, 0.06, 4, 10), metal('#d6aa45', 0.25), [0, 2, 0]);
  add(lampG, new THREE.CylinderGeometry(0.6, 1.4, 1.2, 24, 1, true), new THREE.MeshPhysicalMaterial({ color: '#1f6a3a', emissive: '#3aa060', emissiveIntensity: 0.5, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide }), [0, 4.2, 0]);
  const bulb = new THREE.PointLight('#ffd9a0', 30, 14);
  bulb.position.set(0, 3.8, 0);
  lampG.add(bulb);
  lampG.position.set(4.5, 0, -3.2);
  g.add(lampG);
  add(g, new THREE.PlaneGeometry(60, 30), new THREE.MeshStandardMaterial({ color: '#3a2a20', roughness: 1 }), [0, 8, -14], false);
  // A cup of tea on its saucer, a stack of folders, a phone face down, a brass nameplate.
  const china = new THREE.MeshPhysicalMaterial({ color: '#f6f3ec', roughness: 0.12, clearcoat: 1 });
  add(g, new THREE.CylinderGeometry(0.75, 0.65, 0.08, 32), china, [-4.2, 0.04, 1.6]);
  add(g, turned([[0, 0.06], [0.42, 0.06], [0.55, 0.3], [0.6, 0.75], [0.55, 0.75], [0.5, 0.32], [0, 0.28]], 32), china, [-4.2, 0, 1.6]);
  add(g, new THREE.CylinderGeometry(0.52, 0.52, 0.02, 28), new THREE.MeshPhysicalMaterial({ color: '#8a5a2a', roughness: 0.05, clearcoat: 1 }), [-4.2, 0.62, 1.6], false);
  for (let k = 0; k < 4; k++) add(g, new THREE.BoxGeometry(2.4, 0.08, 3.1), plastic(['#2f4f7a', '#a83a2a', '#d8c79a', '#3f6a4a'][k], 0.7), [4.6 + k * 0.03, 0.04 + k * 0.08, 1.4 + k * 0.02], true).rotation.y = 0.1 + k * 0.04;
  add(g, new RoundedBoxGeometry(0.8, 0.08, 1.6, 3, 0.08), glass('#0a0c10', 0.08), [-3.0, 0.04, -0.6]).rotation.y = -0.3;
  const plate = add(g, new RoundedBoxGeometry(2.2, 0.5, 0.15, 2, 0.04), metal('#d6aa45', 0.25), [0, 0.25, -3.0]);
  plate.rotation.x = -0.3;
  g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
  return Object.assign(g, { paper: { canvas: c, texture: paperTex }, stamp: Object.assign(stamp, { press(p) { lift.position.y = (1 - p) * 8; } }), pad });
}

/* --------------------------------------------------- Antarctica and ice --- */

/** Floes of sea ice: snow-topped slabs with blue-green edges, scattered over `radius` round the centre. */
export function buildFloes(count = 26, radius = 60, seed = 9) {
  const g = new THREE.Group(), rand = rng(seed);
  const snow = new THREE.MeshPhysicalMaterial({ color: '#f4f8fb', roughness: 0.7, normalMap: normalMap(256, (u, v) => noise(u, v, 6, 16), 3, [4, 4]), normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.4, sheenColor: new THREE.Color('#ffffff') });
  const ice = new THREE.MeshPhysicalMaterial({ color: '#7fd0d8', roughness: 0.15, transmission: 0.0, clearcoat: 1, emissive: '#0a3a44', emissiveIntensity: 0.3 });
  const floes = [];
  for (let k = 0; k < count; k++) {
    const shape = new THREE.Shape(), n = 9 + Math.floor(rand() * 5), r0 = 2 + rand() * 6;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = r0 * (0.7 + rand() * 0.5); i ? shape.lineTo(Math.cos(a) * r, Math.sin(a) * r) : shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    const f = new THREE.Group();
    const slab = add(f, new THREE.ExtrudeGeometry(shape, { depth: 0.7, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.2, bevelSegments: 3 }), ice, [0, 0, 0]);
    slab.rotation.x = -Math.PI / 2; slab.position.y = -0.55;
    const cap = add(f, new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.2, bevelThickness: 0.12, bevelSegments: 3 }), snow, [0, 0.12, 0]);
    cap.rotation.x = -Math.PI / 2; cap.scale.set(0.96, 0.96, 1);
    const a = rand() * TAU, d = 8 + rand() * radius;
    f.position.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    f.rotation.y = rand() * TAU;
    g.add(f);
    floes.push(f);
  }
  return Object.assign(g, { floes, snow, ice });
}

/** An iceberg: a craggy white mass, blue in its cracks and below the water. */
export function buildIceberg(size = 30, seed = 4) {
  const n = makeNoise(seed);
  const geo = new THREE.IcosahedronGeometry(1, 6);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const d = 1 + (n(v.x * 0.5 + 0.5, v.z * 0.5 + 0.5, 5, 4) - 0.5) * 0.7 + (n(v.y + 0.5, v.x + 0.5, 3, 8) - 0.5) * 0.25;
    v.multiplyScalar(d);
    v.y = v.y > 0 ? Math.min(v.y * 0.7, 0.55 + (v.y - 0.55) * 0.2) : v.y;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: '#eef6fa', roughness: 0.55, normalMap: normalMap(256, (u, w) => noise(u, w, 6, 8), 4, [3, 3]), normalScale: new THREE.Vector2(0.8, 0.8), emissive: '#3a8aa8', emissiveIntensity: 0.06, sheen: 0.5 }));
  m.scale.set(size, size * 0.75, size * 0.8);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * An Adélie penguin, about 0.7 m tall: black back and head, white front, the white ring round each eye, a short
 * black bill, pink feet, flippers; feathers in the surface. `pose(t, k)` sways, turns the head and flaps a little.
 */
export function buildPenguin(seed = 1) {
  const g = new THREE.Group(), rand = rng(seed);
  const feathers = once('feathers', () => normalMap(256, (u, v) => noise(u, v, 5, 32) * 0.5, 3, [3, 3]));
  const black = new THREE.MeshPhysicalMaterial({ color: '#0e0f12', roughness: 0.42, normalMap: feathers, normalScale: new THREE.Vector2(0.4, 0.4), sheen: 0.5, sheenColor: new THREE.Color('#3a4a5a'), sheenRoughness: 0.35, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const white = new THREE.MeshPhysicalMaterial({ color: '#f2f2ee', roughness: 0.6, normalMap: feathers, normalScale: new THREE.Vector2(0.35, 0.35), sheen: 0.5, sheenColor: new THREE.Color('#ffffff') });
  const body = new THREE.Group();
  add(body, turned([[0, 0.05], [0.14, 0.08], [0.2, 0.2], [0.21, 0.34], [0.18, 0.46], [0.13, 0.54], [0.0, 0.56]], 40), black);
  add(body, new THREE.SphereGeometry(0.17, 32, 24), white, [0, 0.27, 0.1]).scale.set(0.95, 1.5, 0.8);
  const head = new THREE.Group();
  add(head, new THREE.SphereGeometry(0.09, 32, 24), black).scale.set(1, 0.95, 1.1);
  for (const s of [1, -1]) {
    add(head, new THREE.TorusGeometry(0.015, 0.0045, 8, 20), white, [s * 0.052, 0.018, 0.065], false).rotation.y = s * 0.75;
    add(head, new THREE.SphereGeometry(0.011, 14, 10), new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: 0.15, clearcoat: 1 }), [s * 0.053, 0.018, 0.066], false);
  }
  const bill = add(head, new THREE.ConeGeometry(0.02, 0.075, 12).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#2a1c1a', roughness: 0.65 }), [0, -0.012, 0.125], false);
  bill.scale.set(1, 0.65, 1);
  head.position.set(0, 0.6, 0.02);
  add(body, new THREE.CylinderGeometry(0.08, 0.13, 0.12, 24), black, [0, 0.53, 0.01]);
  body.add(head);
  const flippers = [1, -1].map((s) => { const f = new THREE.Group(); add(f, new THREE.SphereGeometry(0.1, 16, 12), black, [0, -0.12, 0]).scale.set(0.25, 1.4, 0.55); f.position.set(s * 0.19, 0.42, 0); f.rotation.z = s * 0.25; body.add(f); return f; });
  for (const s of [1, -1]) add(body, new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#d98a8a', roughness: 0.6 }), [s * 0.07, 0.02, 0.05], false).scale.set(1, 0.35, 1.5);
  g.add(body);
  const phase = rand() * TAU;
  return Object.assign(g, {
    head,
    pose(t, look = 0) {
      body.rotation.z = Math.sin(t * 3 + phase) * 0.05;
      head.rotation.y = look + Math.sin(t * 0.9 + phase) * 0.5;
      head.rotation.x = Math.sin(t * 0.7 + phase) * 0.1;
      flippers.forEach((f, k) => { f.rotation.z = (k ? -1 : 1) * (0.25 + Math.max(0, Math.sin(t * 5 + phase)) * 0.15); });
    },
  });
}

/**
 * The underside of an ice shelf, seen from the water: a ceiling of ice with ridges and hollows, glowing faintly
 * where light comes through, with cracks that are brighter still.
 */
export function buildIceCeiling() {
  const geo = new THREE.PlaneGeometry(400, 400, 220, 220).rotateX(Math.PI / 2);
  const p = geo.attributes.position, n = makeNoise(51);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, -(n(x / 400 + 0.5, z / 400 + 0.5, 6, 6) - 0.5) * 14 - Math.max(0, n(x / 200, z / 200, 3, 4) - 0.6) * 20); }
  geo.computeVertexNormals();
  const glowMap = tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => {
    const crack = Math.pow(Math.max(0, 1 - Math.abs(n(u, v, 3, 6) - 0.5) * 30), 3);
    const thin = Math.max(0, n(u * 2, v * 2, 5, 6) - 0.45) * 1.6;
    const k = Math.min(1, thin * 0.6 + crack);
    return [80 * k + 10, 200 * k + 30, 220 * k + 40];
  }));
  const mat = new THREE.MeshPhysicalMaterial({ color: '#8fc4d4', roughness: 0.22, clearcoat: 0.6, emissive: '#ffffff', emissiveMap: glowMap, emissiveIntensity: 2.2, normalMap: normalMap(256, (u, v) => n(u, v, 6, 12) + Math.abs(n(u * 3, v * 3, 3, 8) - 0.5) * 0.8, 6, [10, 10]), normalScale: new THREE.Vector2(1.2, 1.2), side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  return m;
}

/** The deep sea floor: soft grey sediment in ripples, a few stones. */
export function buildSeafloor() {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(300, 300, 160, 160).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Math.sin(x * 0.8 + Math.sin(z * 0.2) * 2) * 0.12 + (noise(x / 300 + 0.5, z / 300 + 0.5, 5, 6) - 0.5) * 6); }
  geo.computeVertexNormals();
  add(g, geo, new THREE.MeshPhysicalMaterial({ color: '#5d5a52', roughness: 1, normalMap: normalMap(256, (u, v) => noise(u, v, 6, 32), 3, [30, 30]), normalScale: new THREE.Vector2(0.6, 0.6) }));
  const rand = rng(3), stones = [];
  for (let k = 0; k < 200; k++) stones.push({ at: [(rand() - 0.5) * 120, 0, (rand() - 0.5) * 120], size: [0.2 + rand() * 0.8, 0.15 + rand() * 0.4, 0.2 + rand() * 0.8], turn: [0, rand() * TAU, 0], colour: ['#4a4842', '#55524a', '#3e3c38'][k % 3] });
  scatter(g, new THREE.DodecahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.9 }), stones);
  return g;
}

/**
 * Warm and cold water mixing, made visible: two streams of glowing particles (orange-warm, blue-cold) swirling
 * round each other in eddies, as `flow(t)` moves them.
 */
export function buildMixing(count = 2400) {
  const g = new THREE.Group(), rand = rng(2017);
  const dot = tex(64, 64, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); });
  const streams = ['#ff9a3c', '#4cc8ff'].map((colour, s) => {
    const pos = new Float32Array(count * 3), seeds = [];
    for (let i = 0; i < count; i++) seeds.push([rand() * 40 - 20, rand() * TAU, 1 + rand() * 5, rand()]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: dot, color: colour, size: 0.22, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    g.add(pts);
    return { pos, seeds, geo, s };
  });
  return Object.assign(g, {
    flow(t, mix = 1) {
      streams.forEach(({ pos, seeds, geo, s }) => {
        seeds.forEach(([x0, a0, r, ph], i) => {
          const x = ((x0 + t * 2.5 + 20) % 40) - 20;
          const a = a0 + t * (0.6 + r * 0.05) + x * 0.25 * (s ? 1 : -1);
          const sep = (1 - mix) * 4 * (s ? 1 : -1);
          pos[i * 3] = x; pos[i * 3 + 1] = Math.sin(a) * r * 0.6 + sep; pos[i * 3 + 2] = Math.cos(a) * r;
        });
        geo.attributes.position.needsUpdate = true;
      });
    },
  });
}

/** Falling rain, as streaks, and spray, round the camera: `fall(t, centre)`. */
export function buildRain(count = 1800) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 6), rand = rng(12);
  const seeds = Array.from({ length: count }, () => [rand() * 60 - 30, rand() * 40, rand() * 60 - 30]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#b8c4cc', transparent: true, opacity: 0.35, depthWrite: false }));
  return Object.assign(lines, {
    fall(t, cx, cz) {
      seeds.forEach(([x, y0, z], i) => {
        const y = 40 - ((y0 + t * 28) % 40);
        const X = cx + x + y * 0.3, Z = cz + z;
        pos.set([X, y, Z, X + 0.25, y + 0.9, Z], i * 6);
      });
      geo.attributes.position.needsUpdate = true;
    },
  });
}

/* --------------------------------------------------------------- details --- */

/** Gulls (or, white, petrels): bodies, flapping wings; `fly(t, centre, radius, height)` circles them about. */
export function buildGulls(count = 7, { white = false } = {}) {
  const g = new THREE.Group(), rand = rng(44), birds = [];
  const body = new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.6, sheen: 0.4 });
  const wingMat = new THREE.MeshPhysicalMaterial({ color: white ? '#f4f4f0' : '#b9bec4', roughness: 0.6, side: THREE.DoubleSide });
  const tips = new THREE.MeshPhysicalMaterial({ color: white ? '#e8e8e4' : '#2a2c30', roughness: 0.6, side: THREE.DoubleSide });
  for (let k = 0; k < count; k++) {
    const b = new THREE.Group();
    add(b, new THREE.SphereGeometry(0.12, 12, 8), body, [0, 0, 0]).scale.set(2.6, 0.9, 0.9);
    add(b, new THREE.SphereGeometry(0.08, 10, 8), body, [0.3, 0.05, 0]);
    add(b, new THREE.ConeGeometry(0.025, 0.1, 6).rotateZ(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#e8b81c' }), [0.42, 0.04, 0]);
    const wings = [1, -1].map((s) => { const w = new THREE.Group(); add(w, new THREE.BoxGeometry(0.28, 0.012, 0.55), wingMat, [0, 0, s * 0.3]); add(w, new THREE.BoxGeometry(0.2, 0.012, 0.25), tips, [-0.03, 0, s * 0.68]); b.add(w); return w; });
    g.add(b);
    birds.push({ b, wings, r: 0.6 + rand() * 0.6, ph: rand() * TAU, h: rand(), sp: 0.25 + rand() * 0.2 });
  }
  return Object.assign(g, {
    fly(t, [cx, cy, cz], radius = 30, height = 14) {
      birds.forEach(({ b, wings, r, ph, h, sp }) => {
        const a = ph + t * sp, R = radius * r;
        b.position.set(cx + Math.cos(a) * R, cy + height * (0.7 + h * 0.6) + Math.sin(t * 0.7 + ph) * 1.5, cz + Math.sin(a) * R);
        b.rotation.set(0, -a - Math.PI / 2 * 0, Math.sin(t + ph) * 0.2);
        b.lookAt(cx + Math.cos(a + 0.1) * R, b.position.y, cz + Math.sin(a + 0.1) * R);
        b.rotateY(-Math.PI / 2);
        b.scale.setScalar(2.2);
        const f = Math.sin(t * 7 + ph * 3) * 0.55;
        wings[0].rotation.x = f; wings[1].rotation.x = -f;
      });
    },
  });
}

/** The Red Ensign on a staff: red with the Union Flag in its corner, rippling in the wind (`wave(t)`). */
export function buildEnsign() {
  const g = new THREE.Group();
  const flagTex = tex(600, 300, (c, w, h) => {
    c.fillStyle = '#c8102e'; c.fillRect(0, 0, w, h);
    const cw = w / 2, ch = h / 2;
    c.save(); c.beginPath(); c.rect(0, 0, cw, ch); c.clip();
    c.fillStyle = '#012169'; c.fillRect(0, 0, cw, ch);
    c.strokeStyle = '#ffffff'; c.lineWidth = ch * 0.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(cw, ch); c.moveTo(cw, 0); c.lineTo(0, ch); c.stroke();
    c.strokeStyle = '#c8102e'; c.lineWidth = ch * 0.07; c.beginPath(); c.moveTo(0, 0); c.lineTo(cw, ch); c.moveTo(cw, 0); c.lineTo(0, ch); c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(cw / 2 - ch * 0.17, 0, ch * 0.34, ch); c.fillRect(0, ch / 2 - ch * 0.17, cw, ch * 0.34);
    c.fillStyle = '#c8102e'; c.fillRect(cw / 2 - ch * 0.1, 0, ch * 0.2, ch); c.fillRect(0, ch / 2 - ch * 0.1, cw, ch * 0.2);
    c.restore();
  });
  const geo = new THREE.PlaneGeometry(3.6, 1.8, 24, 8);
  const base = geo.attributes.position.array.slice();
  const flag = add(g, geo, new THREE.MeshPhysicalMaterial({ map: flagTex, roughness: 0.75, side: THREE.DoubleSide, sheen: 0.3 }), [1.85, 4.2, 0]);
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 5.4, 10), paint('#e9ebe8', { rough: 0.4 }), [0, 2.7, 0]);
  add(g, new THREE.SphereGeometry(0.12, 12, 8), metal('#d6aa45', 0.25), [0, 5.45, 0]);
  return Object.assign(g, {
    wave(t) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3] + 1.8; p.setZ(i, Math.sin(x * 2.2 - t * 6) * 0.14 * x + Math.sin(x * 4 - t * 9) * 0.03 * x); }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    },
  });
}

/** White water along a ship's waterline: foam patches hugging the hull, a little more at the bow. */
export function buildHullFoam(ship) {
  const items = [], rand = rng(8);
  for (let i = 4; i < 136; i++) {
    const u = i / 140, x = ship.xAt(u, 0), w = ship.halfWidth(u, 0);
    for (const s of [1, -1]) items.push({ at: [x + (rand() - 0.5) * 0.6, 0.02, s * (w + 0.25 + rand() * (u > 0.85 ? 1.6 : 0.6))], size: [0.6 + rand() * 0.9, 0.05, 0.35 + rand() * 0.6], turn: [0, rand() * TAU, 0] });
  }
  return scatter(ship, new THREE.SphereGeometry(1, 10, 6), new THREE.MeshPhysicalMaterial({ color: '#f4f8fa', roughness: 0.5, transparent: true, opacity: 0.75 }), items, false);
}

/** A Weddell seal hauled out on the ice: a long grey body with pale spots, flippers, a small round head. */
export function buildSeal() {
  const g = new THREE.Group();
  const coat = new THREE.MeshPhysicalMaterial({ color: '#5a6068', roughness: 0.35, clearcoat: 0.5, sheen: 0.6, sheenColor: new THREE.Color('#9aa4b0'), map: tex(256, 128, (c, w, h) => pixels(c, w, h, (u, v) => { const s = noise(u * 2, v, 4, 8) > 0.62 ? 1.35 : 1; return [90 * s, 96 * s, 104 * s]; }), { repeat: [1, 1] }) });
  add(g, new THREE.CapsuleGeometry(0.32, 1.2, 8, 20).rotateZ(Math.PI / 2), coat, [0, 0.3, 0]).scale.set(1, 0.85, 1);
  add(g, new THREE.SphereGeometry(0.2, 20, 14), coat, [0.95, 0.38, 0]);
  for (const s of [1, -1]) add(g, new THREE.SphereGeometry(0.035, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: 0.1, clearcoat: 1 }), [1.1, 0.45, s * 0.08], false);
  add(g, new THREE.SphereGeometry(0.06, 10, 8), coat, [1.14, 0.36, 0]);
  for (const s of [1, -1]) add(g, new THREE.SphereGeometry(0.15, 12, 8), coat, [-0.95, 0.12, s * 0.12]).scale.set(1.5, 0.3, 0.8);
  return g;
}

/** Glowing deep-sea jellyfish: a translucent bell and trailing tentacles; `drift(t)` pulses and lifts them. */
export function buildJellies(count = 6) {
  const g = new THREE.Group(), rand = rng(66), jellies = [];
  for (let k = 0; k < count; k++) {
    const j = new THREE.Group();
    const bell = add(j, new THREE.SphereGeometry(0.25, 20, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#9ff0ff', emissive: '#4fd8ff', emissiveIntensity: 1.5, transparent: true, opacity: 0.55, roughness: 0.1, side: THREE.DoubleSide, depthWrite: false }), [0, 0, 0], false);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; add(j, tube([[Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18], [Math.cos(a) * 0.15 + 0.05, -0.5, Math.sin(a) * 0.15], [Math.cos(a) * 0.12 - 0.04, -1.1, Math.sin(a) * 0.12]], 0.008, 10), new THREE.MeshBasicMaterial({ color: '#6fe6ff', transparent: true, opacity: 0.6 }), [0, 0, 0], false); }
    j.position.set((rand() - 0.5) * 16, (rand() - 0.5) * 6, (rand() - 0.5) * 10 - 3);
    g.add(j);
    jellies.push({ j, bell, ph: rand() * TAU, base: j.position.clone() });
  }
  return Object.assign(g, { drift(t) { jellies.forEach(({ j, bell, ph, base }) => { const p = Math.sin(t * 2 + ph); bell.scale.set(1 + p * 0.12, 1 - p * 0.15, 1 + p * 0.12); j.position.set(base.x, base.y + Math.sin(t * 0.5 + ph) * 0.4, base.z); }); } });
}

/** A shoal of small silver fish wheeling round a point: `swim(t)`. */
export function buildShoal(count = 70) {
  const g = new THREE.Group(), rand = rng(70), fish = [];
  const mat = new THREE.MeshPhysicalMaterial({ color: '#c8d6dc', metalness: 0.8, roughness: 0.25 });
  const geo = new THREE.ConeGeometry(0.04, 0.22, 6).rotateZ(-Math.PI / 2);
  for (let k = 0; k < count; k++) { const m = add(g, geo, mat, [0, 0, 0], false); fish.push({ m, r: 1.5 + rand() * 2.5, y: (rand() - 0.5) * 2, ph: rand() * TAU, sp: 0.6 + rand() * 0.3 }); }
  return Object.assign(g, { swim(t) { fish.forEach(({ m, r, y, ph, sp }) => { const a = ph + t * sp; m.position.set(Math.cos(a) * r, y + Math.sin(a * 2) * 0.3, Math.sin(a) * r); m.rotation.y = -a; }); } });
}

/** Distant Antarctic mountains: a range of white peaks with dark rock showing on their steepest faces. */
export function buildRange() {
  const g = new THREE.Group(), rand = rng(90);
  for (let k = 0; k < 9; k++) {
    const m = buildIceberg(60 + rand() * 60, 20 + k);
    m.scale.y *= 1.6;
    m.material = m.material.clone();
    m.material.color.set(k % 3 ? '#f2f6f9' : '#e6edf2');
    m.position.set(-500 + k * 125 + (rand() - 0.5) * 40, -10, -700 - rand() * 150);
    g.add(m);
  }
  return g;
}
