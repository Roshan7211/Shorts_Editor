/*
 * The City of London at golden hour, in metres, for "This skyscraper slopes backwards…": the Leadenhall Building (the
 * Cheesegrater) at the origin, its sloped glass face to the west (-x), towards St Paul's at x ≈ -330; Fleet Street /
 * Ludgate Hill runs west from the cathedral along z ≈ 30. Photographic: a physical sky (Sky.js + clouds, captured to a
 * cube for the background and reflections), reflective glass, steel, Portland stone.
 *
 *   the tower       glass from y = 28 to 225 over an open, braced base; the west face slopes back 38 m. Its steel
 *                   megaframe, braced in 28 m modules, wraps the south and west faces, with a bolted node plate at
 *                   every joint (`nodes`, `bolts`: instanced, per-node colour for the 3,000-bolt check). `lean.value`
 *                   (0 as built, 1 standing straight) bends every tower vertex in the shader, frame and bolts too.
 *   St Paul's       nave, west front with two towers, the drum with its ring of columns, the dome, lantern, gold ball.
 *   the City        streets, stone/brick/glass blocks, the Gherkin, the Walkie-Talkie, Lloyd's, two more towers, the
 *                   Thames to the south, red buses and black cabs that drive.
 *   props           the giant cheese grater, the hero bolts that snap, the safety net, the cleaning cradle, the
 *                   hoarding round the base, the view line from Fleet Street.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { rng } from './common3d.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const shade = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; return m; };
export const add = (parent, geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = shade(new THREE.Mesh(geo, mat), cast); m.position.set(x, y, z); parent.add(m); return m; };

/* ------------------------------------------------------------ the tower's shape --- */

export const BASE = 28, TOP = 225, EAST = 24, HALF = 24, WEST0 = -26, SLOPE = 38;
/** The west face's x at height y, as built. */
export const westX = (y) => WEST0 + SLOPE * Math.min(1, Math.max(0, (y - BASE) / (TOP - BASE)));
export const ST_PAULS = V(-330, 0, 30);
export const DOME = V(-318, 0, 30);           // the dome's centre on the ground
export const FLEET = V(-760, 1.7, 30);        // a viewer in Fleet Street
export const lean = { value: 0 };

/** Makes a material bend with `lean`: at 1 the tower's west face stands straight up at x = WEST0. */
function leanable(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uLean = lean;
    sh.vertexShader = 'uniform float uLean;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 wp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      wp = modelMatrix * wp;
      float hq = clamp((wp.y - ${BASE.toFixed(1)}) / ${(TOP - BASE).toFixed(1)}, 0.0, 1.0);
      float xw = ${WEST0.toFixed(1)} + ${SLOPE.toFixed(1)} * hq;
      float kq = clamp((${EAST.toFixed(1)} - wp.x) / (${EAST.toFixed(1)} - xw), 0.0, 1.2);
      wp.x -= uLean * ${SLOPE.toFixed(1)} * hq * kq;
      vec4 mvPosition = viewMatrix * wp;
      gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => 'lean';
  return mat;
}

/* ------------------------------------------------------------------ helpers --- */

function makeNoise(seed) {
  const rand = rng(seed), perm = new Float32Array(4096);
  for (let i = 0; i < perm.length; i++) perm[i] = rand();
  const at = (x, y, p) => perm[(((x % p) + p) % p) * 61 + (((y % p) + p) % p) * 7 & 4095];
  const fade = (t) => t * t * (3 - 2 * t);
  const value = (x, y, p) => { const xi = Math.floor(x), yi = Math.floor(y), fx = fade(x - xi), fy = fade(y - yi); const a = at(xi, yi, p), b = at(xi + 1, yi, p), c = at(xi, yi + 1, p), d = at(xi + 1, yi + 1, p); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
  return (x, y, octaves = 5, period = 8) => { let sum = 0, amp = 0.5, f = 1; for (let o = 0; o < octaves; o++) { sum += value(x * period * f, y * period * f, period * f) * amp; amp *= 0.5; f *= 2; } return sum; };
}
function tex(w, h, draw, { data = false, repeat = [1, 1] } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  return t;
}
function pixels(g, w, h, f) {
  const img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, gg, b, a = 255] = f(x / w, y / h, x, y), k = (y * w + x) * 4; img.data[k] = r; img.data[k + 1] = gg; img.data[k + 2] = b; img.data[k + 3] = a; }
  g.putImageData(img, 0, 0);
}

/** The sky: Sky.js for the sun and the air, fractal clouds, captured into a cube; returns {background, environment, sun}. */
export function makeSky(renderer, { elevation = 14, azimuth = 300, turbidity = 3, rayleigh = 1.4, mie = 0.004, cover = 0.3, cloudTint = '#fff3e6', seed = 3 } = {}) {
  const sc = new THREE.Scene(), sky = new Sky();
  sky.scale.setScalar(900);
  const sun = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth));
  Object.assign(sky.material.uniforms.turbidity, { value: turbidity }); sky.material.uniforms.rayleigh.value = rayleigh;
  sky.material.uniforms.mieCoefficient.value = mie; sky.material.uniforms.mieDirectionalG.value = 0.8; sky.material.uniforms.sunPosition.value.copy(sun);
  sc.add(sky);
  const n = makeNoise(seed), tint = new THREE.Color(cloudTint);
  const clouds = tex(768, 384, (g, w, h) => pixels(g, w, h, (u, v) => {
    if (v > 0.5) return [0, 0, 0, 0];
    const alt = 1 - v * 2, d = n(u, v * 2, 6, 8) * 1.1 + n(u * 3, v * 6, 4, 8) * 0.25;
    const a = Math.max(0, Math.min(1, (d - (1 - cover) * 0.75) * 3)) * Math.min(1, alt * 6 + 0.2) * (1 - Math.max(0, alt - 0.85) * 4);
    const lit = 0.7 + 0.3 * Math.cos((u - azimuth / 360) * TAU), s = (0.82 + 0.18 * Math.min(1, (d - 0.3) * 1.4) * lit);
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

/** A box whose faces are UV-mapped in metres / `unit`, so a window texture keeps its size on any block. */
function boxM(w, h, d, unit = 18) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, n = g.attributes.normal;
  for (let i = 0; i < uv.count; i++) {
    const nx = Math.abs(n.getX(i)), ny = Math.abs(n.getY(i));
    const sw = ny > 0.5 ? w : nx > 0.5 ? d : w, sh = ny > 0.5 ? d : h;
    uv.setXY(i, (uv.getX(i) * sw) / unit, (uv.getY(i) * sh) / unit);
  }
  return g;
}
/** A flat quad from four corners (counter-clockwise seen from outside), UVs in metres / unit. */
function quad(a, b, c, d, unit = 18) {
  const g = new THREE.BufferGeometry(), w = a.distanceTo(b), h = a.distanceTo(d);
  g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c, a, c, d].flatMap((p) => [p.x, p.y, p.z]), 3));
  const wt = d.distanceTo(c);
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, w / unit, 0, wt / unit, h / unit, 0, 0, wt / unit, h / unit, 0, h / unit], 2));
  g.computeVertexNormals();
  return g;
}

/* ------------------------------------------------------------------ materials --- */

/** Curtain-wall glass: panels 1.5 m wide, floors 4.5 m, a dark spandrel at each floor, a few lit rooms. */
function curtain(seed, glass = [96, 122, 140], panel = 1.5, floor = 4.5, lit = 0.06) {
  const rand = rng(seed), unit = 18, cols = Math.round(unit / panel), rows = Math.round(unit / floor);
  const map = tex(512, 512, (g, w, h) => {
    const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const v = (rand() - 0.5) * 18;
      g.fillStyle = `rgb(${glass[0] + v},${glass[1] + v},${glass[2] + v * 1.2})`; g.fillRect(c * cw, r * rh, cw, rh);
      // A hint of the floor inside: a darker lower part, a ceiling line.
      g.fillStyle = 'rgba(20,26,34,.25)'; g.fillRect(c * cw, r * rh + rh * 0.62, cw, rh * 0.38);
    }
    g.fillStyle = '#3a4048'; for (let r = 0; r <= rows; r++) g.fillRect(0, r * rh - 5, w, 10);
    g.fillStyle = '#c9ced3'; for (let c = 0; c <= cols; c++) g.fillRect(c * cw - 1.5, 0, 3, h);
  });
  const emissive = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (rand() < lit) { g.fillStyle = '#ffd59a'; g.fillRect(c * cw + 2, r * rh + 6, cw - 4, rh * 0.55); }
  });
  return new THREE.MeshPhysicalMaterial({ map, emissiveMap: emissive, emissive: '#ffcf8a', emissiveIntensity: 0.35, metalness: 0.75, roughness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.1 });
}

/** Stone, brick or pale render with rows of windows, for the City's ordinary blocks. */
function blockSkin(seed, wall, win, lit = 0.05) {
  const rand = rng(seed);
  return tex(256, 256, (g, w, h) => {
    g.fillStyle = wall; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2500; k++) { g.fillStyle = `rgba(${rand() < 0.5 ? '255,255,255' : '40,30,20'},${rand() * 0.05})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 2); }
    // 18 m tile: 5 storeys of 3.6 m, 6 bays of 3 m.
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
      const x = c * (w / 6) + 6, y = r * (h / 5) + 8, ww = w / 6 - 12, hh = h / 5 - 18;
      if (rand() < lit) { g.fillStyle = '#f2d39a'; g.fillRect(x, y, ww, hh); continue; }
      const gr = g.createLinearGradient(x, y, x + ww, y + hh); gr.addColorStop(0, '#7e98ad'); gr.addColorStop(0.45, win); gr.addColorStop(1, '#1e2a34'); g.fillStyle = gr; g.fillRect(x, y, ww, hh);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x + ww * 0.48, y, 2, hh);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 2, y + hh, ww + 4, 4);
    }
  });
}
const SKINS = [['#e3d8bf', '#3b4652'], ['#d4b58c', '#33404c'], ['#b06a50', '#2e3a46'], ['#efeae2', '#45525e'], ['#8fabc4', '#2a3644'], ['#c48a68', '#33404c'], ['#b3c6ab', '#3b4652']];

const STEEL = leanable(new THREE.MeshStandardMaterial({ color: '#b9bec2', metalness: 0.6, roughness: 0.35 }));
const PORTLAND = (() => {
  const rand = rng(5);
  const map = tex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9c0ad'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(120,110,95,.25)'; g.fillRect(0, y, w, 1.5); for (let x = (y / 16) % 2 ? 0 : 24; x < w; x += 48) g.fillRect(x, y, 1.5, 16); }
    for (let k = 0; k < 4000; k++) { g.fillStyle = `rgba(${rand() < 0.6 ? '70,62,52' : '255,255,255'},${rand() * 0.06})`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 4, 1 + rand() * 6); }
  }, { repeat: [1, 1] });
  return new THREE.MeshStandardMaterial({ map, roughness: 0.85 });
})();
const LEAD = new THREE.MeshStandardMaterial({ color: '#7d8488', metalness: 0.35, roughness: 0.55 });
const GOLD = new THREE.MeshStandardMaterial({ color: '#d9a640', metalness: 1, roughness: 0.25 });

/* ------------------------------------------------------------------ the tower --- */

export function buildTower() {
  const g = new THREE.Group();
  const glass = leanable(curtain(11, [78, 128, 168])), glassSide = leanable(curtain(12, [84, 132, 166]));
  const P = (x, y, z) => V(x, y, z);
  // The glass volume: west (sloped), south, north, east faces, roof, and the soffit over the open base.
  const w0 = westX(BASE), w1 = westX(TOP);
  const faces = [
    [quad(P(w0, BASE, -HALF), P(w0, BASE, HALF), P(w1, TOP, HALF), P(w1, TOP, -HALF)), glass],
    [quad(P(w0, BASE, HALF), P(EAST, BASE, HALF), P(EAST, TOP, HALF), P(w1, TOP, HALF)), glassSide],
    [quad(P(EAST, BASE, -HALF), P(w0, BASE, -HALF), P(w1, TOP, -HALF), P(EAST, TOP, -HALF)), glassSide],
    [quad(P(EAST, BASE, HALF), P(EAST, BASE, -HALF), P(EAST, TOP, -HALF), P(EAST, TOP, HALF)), glassSide],
  ];
  for (const [geo, mat] of faces) add(g, geo, mat);
  add(g, quad(P(w1, TOP, HALF), P(EAST, TOP, HALF), P(EAST, TOP, -HALF), P(w1, TOP, -HALF)), leanable(new THREE.MeshStandardMaterial({ color: '#8d9399', roughness: 0.7 })));
  add(g, quad(P(w0, BASE, -HALF), P(EAST, BASE, -HALF), P(EAST, BASE, HALF), P(w0, BASE, HALF)), leanable(new THREE.MeshStandardMaterial({ color: '#c8c2b6', roughness: 0.8, side: THREE.DoubleSide })));
  // Roof plant and the crown.
  add(g, boxM(10, 6, 30), leanable(new THREE.MeshStandardMaterial({ color: '#9aa0a5', roughness: 0.6 })), EAST - 7, TOP + 3, 0);

  // The service tower on the east: yellow lift shafts, green and orange plant, a little taller than the glass.
  const core = new THREE.Group(); g.add(core);
  const yellow = leanable(new THREE.MeshStandardMaterial({ color: '#f2b600', metalness: 0.3, roughness: 0.45 }));
  const green = leanable(new THREE.MeshStandardMaterial({ color: '#2f8a4a', metalness: 0.3, roughness: 0.5 }));
  const orange = leanable(new THREE.MeshStandardMaterial({ color: '#e0662a', metalness: 0.3, roughness: 0.5 }));
  const darkGlass = leanable(curtain(13, [128, 140, 150], 1.5, 4.5, 0.02));
  add(core, boxM(8, TOP + 4, 30), darkGlass, EAST + 4.5, (TOP + 4) / 2, 0);
  const lifts = [];
  for (let k = 0; k < 4; k++) {
    const z = -10.5 + k * 7;
    for (const dz of [-2.2, 2.2]) add(core, new THREE.BoxGeometry(0.5, TOP + 4, 0.5), yellow, EAST + 9, (TOP + 4) / 2, z + dz);
    for (let y = 6; y < TOP + 4; y += 6) add(core, new THREE.BoxGeometry(0.4, 0.4, 4.4), yellow, EAST + 9, y, z);
    const car = add(core, new THREE.BoxGeometry(2.2, 3.2, 3.6), new THREE.MeshPhysicalMaterial({ color: '#fff3c4', emissive: '#ffd27a', emissiveIntensity: 0.5, roughness: 0.3 }), EAST + 9.5, 40, z);
    lifts.push(car);
  }
  for (let y = 40; y < TOP; y += 28) { add(core, boxM(4, 10, 30), y % 56 ? green : orange, EAST + 10.5, y, 0); }

  // The open base: giant raking legs at the corners, a glazed lobby set back, escalators up.
  for (const [x, z] of [[w0 + 3, HALF - 2], [w0 + 3, -HALF + 2], [EAST - 2, HALF - 2], [EAST - 2, -HALF + 2], [0, HALF - 2], [0, -HALF + 2]]) add(g, boxM(2.2, BASE, 2.2), STEEL, x, BASE / 2, z);
  for (const z of [HALF - 2, -HALF + 2]) for (const [a, b] of [[w0 + 3, 0], [0, EAST - 2]]) {
    const p = V(a, 0, z), q = V(b, BASE, z), len = p.distanceTo(q), m = add(g, new THREE.BoxGeometry(1.6, len, 1.6), STEEL, (a + b) / 2, BASE / 2, z);
    m.rotation.z = -Math.atan2(b - a, BASE);
  }
  add(g, boxM(36, 9, 30), leanable(new THREE.MeshPhysicalMaterial({ color: '#9fb3c0', metalness: 0.4, roughness: 0.08, transparent: true, opacity: 0.55 })), 2, 4.5, -2, false);

  // The megaframe on the south and west faces: horizontal edge beams every 28 m, an X in every bay, a node at
  // every joint. Members sit 1.2 m proud of the glass.
  const nodes = [];
  const levels = []; for (let y = BASE; y <= TOP + 0.1; y += (TOP - BASE) / 7) levels.push(y);
  const member = (a, b, s = 0.62) => { const len = a.distanceTo(b), geo = new THREE.BoxGeometry(s, len, s * 0.8); geo.translate(0, len / 2, 0); geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())); geo.translate(a.x, a.y, a.z); return geo; };
  const geos = [];
  const southPt = (u, y) => V(westX(y) + 1.2 + (EAST - westX(y) - 2.4) * u, y, HALF + 1.2);
  const nW = V(-1, SLOPE / (TOP - BASE), 0).normalize();
  const westPt = (u, y) => V(westX(y), y, -HALF + 1.2 + (2 * HALF - 2.4) * u).addScaledVector(nW, 1.2);
  for (const [pt, bays, face] of [[southPt, 2, 'south'], [westPt, 3, 'west']]) {
    for (let l = 0; l < levels.length; l++) {
      const y = levels[l];
      for (let b = 0; b < bays; b++) geos.push(member(pt(b / bays, y), pt((b + 1) / bays, y), 0.75));
      for (let b = 0; b <= bays; b++) nodes.push({ p: pt(b / bays, y), face });
      if (l + 1 < levels.length) {
        const y1 = levels[l + 1], ym = (y + y1) / 2;
        for (let b = 0; b < bays; b++) {
          const u0 = b / bays, u1 = (b + 1) / bays, um = (u0 + u1) / 2;
          geos.push(member(pt(u0, y), pt(u1, y1)), member(pt(u1, y), pt(u0, y1)));
          nodes.push({ p: pt(um, ym), face });
        }
        for (let b = 0; b <= bays; b++) geos.push(member(pt(b / bays, y), pt(b / bays, y1), 0.55));
      }
    }
  }
  add(g, mergeGeometries(geos), STEEL);

  // Node plates and their bolts (8 per plate), instanced; colours set per node for the bolt check.
  const plateGeo = new RoundedBoxGeometry(2.2, 2.2, 0.45, 2, 0.1), boltGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.16, 6).rotateX(Math.PI / 2);
  const plateMat = leanable(new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.5, roughness: 0.4 }));
  const boltMat = leanable(new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0.8, roughness: 0.3 }));
  const plates = new THREE.InstancedMesh(plateGeo, plateMat, nodes.length);
  const BOLT_AT = []; for (const a of [-0.65, 0, 0.65]) for (const b of [-0.65, 0, 0.65]) if (a || b) BOLT_AT.push([a, b]);
  const bolts = new THREE.InstancedMesh(boltGeo, boltMat, nodes.length * BOLT_AT.length);
  const o = new THREE.Object3D(), plain = new THREE.Color('#a9aeb2'), boltCol = new THREE.Color('#7d8388');
  nodes.forEach((n, i) => {
    const normal = n.face === 'south' ? V(0, 0, 1) : nW.clone();
    o.position.copy(n.p).addScaledVector(normal, 0.55); o.lookAt(o.position.clone().add(normal)); o.updateMatrix();
    n.matrix = o.matrix.clone(); n.normal = normal; n.quat = o.quaternion.clone();
    plates.setMatrixAt(i, o.matrix); plates.setColorAt(i, plain);
    n.bolts = BOLT_AT.map(([a, b], j) => {
      const q = V(a, b, 0.3).applyQuaternion(o.quaternion).add(o.position);
      const m = new THREE.Matrix4().compose(q, o.quaternion, V(1, 1, 1));
      bolts.setMatrixAt(i * BOLT_AT.length + j, m); bolts.setColorAt(i * BOLT_AT.length + j, boltCol);
      return { p: q, index: i * BOLT_AT.length + j };
    });
  });
  for (const im of [plates, bolts]) { im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im); }
  const checked = new THREE.Color('#2fd35a'), checkedBolt = new THREE.Color('#5cff86');
  return Object.assign(g, {
    nodes, plates, bolts, lifts,
    /** The bolt check: every node below `y` turned green (q 0..1 of the glow). */
    check(y, plateOn = checked, boltOn = checkedBolt) {
      nodes.forEach((n, i) => {
        const on = n.p.y < y; plates.setColorAt(i, on ? plateOn : plain);
        n.bolts.forEach((b) => bolts.setColorAt(b.index, on ? boltOn : boltCol));
      });
      plates.instanceColor.needsUpdate = true; bolts.instanceColor.needsUpdate = true;
    },
    /** Hides one instanced bolt (a hero bolt stands in for it). */
    hideBolt(b) { const m = new THREE.Matrix4(); bolts.getMatrixAt(b.index, m); const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); m.decompose(p, q, s); bolts.setMatrixAt(b.index, new THREE.Matrix4().compose(p, q, V(0, 0, 0))); bolts.instanceMatrix.needsUpdate = true; },
    moveLifts(t) { lifts.forEach((c, k) => { c.position.y = 40 + (TOP - 50) * (0.5 + 0.5 * Math.sin(t * 0.12 + k * 1.7)); }); },
  });
}

/** The node nearest a point, on a face. */
export function nearestNode(tower, face, target) {
  let best = null, d = Infinity;
  for (const n of tower.nodes) if (n.face === face) { const e = n.p.distanceTo(target); if (e < d) { d = e; best = n; } }
  return best;
}

/** A hero bolt: hex head and nut, a 1 m shank, threaded end. Its long axis is local z (head at +z). */
export function buildBolt(shiny = false) {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: shiny ? '#f0c24e' : '#8f959a', metalness: 0.9, roughness: shiny ? 0.18 : 0.35 });
  add(g, new THREE.CylinderGeometry(0.14, 0.14, 0.2, 6).rotateX(Math.PI / 2), steel, 0, 0, 0.0);
  add(g, new THREE.CylinderGeometry(0.06, 0.06, 0.04, 24).rotateX(Math.PI / 2), steel, 0, 0, -0.1);
  const shank = add(g, new THREE.CylinderGeometry(0.065, 0.065, 1.0, 16).rotateX(Math.PI / 2), steel, 0, 0, -0.6);
  for (let k = 0; k < 12; k++) add(g, new THREE.TorusGeometry(0.066, 0.008, 4, 16), steel, 0, 0, -0.98 + k * 0.022);
  // Cracks inside (shown when the bolt turns see-through).
  const crack = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.069, 0.9, 16, 1, true).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex(128, 512, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = '#ff2a10'; c.lineWidth = 11; const r = rng(4); for (let k = 0; k < 34; k++) { let x = r() * w, y = r() * h; c.beginPath(); c.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (r() - 0.5) * 30; y += (r() - 0.5) * 30; c.lineTo(x, y); } c.stroke(); } }), transparent: true, depthWrite: false, toneMapped: false }));
  crack.position.z = -0.55; crack.visible = false; g.add(crack);
  return Object.assign(g, { steel, shank, crack });
}

/* ------------------------------------------------------------------ St Paul's --- */

export function buildStPauls() {
  const g = new THREE.Group();
  // The nave and choir run along x (west front at -x); transepts across z; a parapet and cornice.
  add(g, boxM(150, 26, 34), PORTLAND, 0, 13, 0);
  add(g, boxM(40, 26, 76), PORTLAND, 12, 13, 0);
  for (const [w, d, x] of [[152, 36, 0], [42, 78, 12]]) add(g, boxM(w, 1.6, d), PORTLAND, x, 26.8, 0);
  add(g, new THREE.CylinderGeometry(17, 17, 26, 32, 1, false, 0, Math.PI).rotateY(Math.PI / 2), PORTLAND, 75, 13, 0);   // the east apse
  add(g, boxM(150, 4, 30), LEAD, 0, 28.5, 0);
  // The west front: a two-storey portico of paired columns, a pediment, two towers with their cupolas.
  const fx = -77;
  for (const [y, h] of [[0, 14], [14.5, 11]]) for (let k = 0; k < 12; k++) add(g, new THREE.CylinderGeometry(0.75, 0.85, h, 14), PORTLAND, fx - 3, y + h / 2, -13 + k * 2.36);
  add(g, boxM(6, 1.4, 30), PORTLAND, fx - 3, 14.6, 0); add(g, boxM(6, 1.6, 30), PORTLAND, fx - 3, 26.2, 0);
  const ped = new THREE.Shape([new THREE.Vector2(-15, 0), new THREE.Vector2(15, 0), new THREE.Vector2(0, 7)]);
  add(g, new THREE.ExtrudeGeometry(ped, { depth: 6, bevelEnabled: false }).rotateY(-Math.PI / 2), PORTLAND, fx, 27, 0);
  for (const z of [-21, 21]) {
    const t = new THREE.Group(); t.position.set(fx + 4, 0, z); g.add(t);
    add(t, boxM(12, 34, 12), PORTLAND, 0, 17, 0);
    add(t, new THREE.CylinderGeometry(4.6, 5.2, 14, 16), PORTLAND, 0, 41, 0);
    for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; add(t, new THREE.CylinderGeometry(0.5, 0.55, 12, 10), PORTLAND, Math.cos(a) * 5.4, 41, Math.sin(a) * 5.4); }
    add(t, new THREE.SphereGeometry(4.2, 20, 12, 0, TAU, 0, Math.PI / 2).scale(1, 1.5, 1), LEAD, 0, 48, 0);
    add(t, new THREE.SphereGeometry(0.9, 12, 8), GOLD, 0, 55.5, 0);
  }
  // The dome over the crossing: a drum with a ring of 32 columns, an upper drum, the dome, the lantern, ball and cross.
  const d = new THREE.Group(); d.position.set(12, 0, 0); g.add(d);
  add(d, new THREE.CylinderGeometry(24, 24, 8, 48), PORTLAND, 0, 32, 0);
  add(d, new THREE.CylinderGeometry(19.5, 19.5, 18, 48), PORTLAND, 0, 45, 0);
  for (let k = 0; k < 32; k++) { const a = (k / 32) * TAU; add(d, new THREE.CylinderGeometry(0.8, 0.9, 16, 10), PORTLAND, Math.cos(a) * 22.5, 44, Math.sin(a) * 22.5); }
  add(d, new THREE.CylinderGeometry(23.4, 23.4, 1.6, 48), PORTLAND, 0, 52.6, 0);
  add(d, new THREE.CylinderGeometry(23.2, 23.4, 2.0, 48), LEAD, 0, 54.2, 0);
  add(d, new THREE.CylinderGeometry(18.5, 18.5, 9, 48), PORTLAND, 0, 59, 0);
  for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; const w = add(d, new THREE.BoxGeometry(0.2, 4.5, 1.6), new THREE.MeshStandardMaterial({ color: '#2d3236', roughness: 0.4 }), Math.cos(a) * 18.55, 59, Math.sin(a) * 18.55); w.rotation.y = -a; }
  const prof = []; for (let k = 0; k <= 32; k++) { const a = (k / 32) * (Math.PI / 2); prof.push(new THREE.Vector2(Math.max(0.01, 18.4 * Math.cos(a)), 63.5 + 25 * Math.sin(a))); }
  add(d, new THREE.LatheGeometry(prof, 96), LEAD, 0, 0, 0);
  for (let k = 0; k < 32; k++) { const a = (k / 32) * TAU; const rib = []; for (let s = 0; s <= 16; s++) { const b = (s / 16) * (Math.PI / 2) * 0.92; rib.push(V(Math.cos(a) * (18.5 * Math.cos(b)), 63.5 + 25.1 * Math.sin(b), Math.sin(a) * (18.5 * Math.cos(b)))); } add(d, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rib), 24, 0.22, 5), LEAD, 0, 0, 0); }
  add(d, new THREE.CylinderGeometry(4.2, 4.6, 10, 16), PORTLAND, 0, 93, 0);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; add(d, new THREE.CylinderGeometry(0.45, 0.5, 9, 8), PORTLAND, Math.cos(a) * 5, 93, Math.sin(a) * 5); }
  add(d, new THREE.SphereGeometry(4.4, 20, 12, 0, TAU, 0, Math.PI / 2).scale(1, 1.2, 1), LEAD, 0, 98, 0);
  add(d, new THREE.CylinderGeometry(0.6, 1.2, 4, 10), GOLD, 0, 104.5, 0);
  add(d, new THREE.SphereGeometry(1.6, 20, 14), GOLD, 0, 108, 0);
  add(d, new THREE.BoxGeometry(0.5, 4.6, 0.5), GOLD, 0, 111.6, 0); add(d, new THREE.BoxGeometry(0.5, 0.5, 2.6), GOLD, 0, 112.4, 0);
  // The churchyard: grass and plane trees round it.
  add(g, new THREE.BoxGeometry(200, 0.3, 110), new THREE.MeshStandardMaterial({ color: '#679c45', roughness: 0.95 }), 4, 0.15, 0, false);
  const rand = rng(17), leaf = new THREE.MeshStandardMaterial({ color: '#4f8a36', roughness: 0.9 }), trunk = new THREE.MeshStandardMaterial({ color: '#5d4a38' });
  for (let k = 0; k < 26; k++) { const a = rand() * TAU, x = Math.cos(a) * (88 + rand() * 6), z = Math.sin(a) * (46 + rand() * 4); add(g, new THREE.CylinderGeometry(0.4, 0.6, 7, 8), trunk, x, 3.5, z); add(g, new THREE.IcosahedronGeometry(4 + rand() * 2, 1), leaf, x, 9 + rand() * 2, z); }
  g.position.copy(ST_PAULS);
  return g;
}

/* ------------------------------------------------------------------ the City --- */

/** The other towers people know, and the ordinary City round them. */
export function buildCity() {
  const g = new THREE.Group(), rand = rng(1666);
  const ground = new THREE.MeshStandardMaterial({ color: '#4a4c50', roughness: 0.92 });
  add(g, new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), ground, -200, 0, 0, false);
  // The Thames to the south.
  const ripple = tex(256, 256, (c, w, h) => { const n = makeNoise(9); pixels(c, w, h, (u, v) => { const e = 0.004, hgt = (x, y) => n(x, y * 2.5, 4, 8); const dx = hgt(u + e, v) - hgt(u - e, v), dy = hgt(u, v + e) - hgt(u, v - e), len = Math.hypot(dx * 30, dy * 30, 1); return [((dx * 30) / len * 0.5 + 0.5) * 255, ((dy * 30) / len * 0.5 + 0.5) * 255, (1 / len * 0.5 + 0.5) * 255]; }); }, { data: true, repeat: [60, 4] });
  const river = add(g, new THREE.PlaneGeometry(4000, 250).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#3f6f92', roughness: 0.08, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.3, normalMap: ripple, normalScale: new THREE.Vector2(0.6, 0.6) }), -200, 0.05, 512, false);
  // Blocks: a street grid with lanes kept clear (Fleet Street/Ludgate Hill west of St Paul's, Leadenhall Street, the
  // tower's plot, the churchyard).
  const groups = SKINS.map(() => []), roofs = [], greenRoofs = [], parks = [], crowns = [];
  for (let bx = -1300; bx < 700; bx += 64) for (let bz = -700; bz < 1500; bz += 58) {
    if (bz > 360 && bz < 650) continue;                                              // the Thames
    const cx = bx + 32, cz = bz + 29;
    if (Math.abs(cx) < 70 && Math.abs(cz) < 62) continue;                           // the tower's plot and street
    if (cx > -440 && cx < -200 && Math.abs(cz - 30) < 75) continue;                  // St Paul's churchyard
    if (cx < -380 && Math.abs(cz - 30) < 30) continue;                               // Fleet Street / Ludgate Hill
    for (let k = 0; k < 2; k++) {
      const w = 22 + rand() * 18, d = 18 + rand() * 18, near = Math.hypot(cx, cz) < 400;
      let h = 16 + rand() * (near ? 34 : 22); if (cx < -380 && Math.abs(cz - 30) < 80) h = 14 + rand() * 12; // Fleet Street stays low
      const x = cx + (k ? 13 : -13) + (rand() - 0.5) * 6, z = cz + (rand() - 0.5) * 8, s = Math.floor(rand() * SKINS.length);
      if (rand() < 0.07) { const pk = new THREE.BoxGeometry(w, 0.4, d); pk.translate(x, 0.2, z); parks.push(pk); for (let q = 0; q < 4; q++) { const tx = x + (rand() - 0.5) * w * 0.7, tz = z + (rand() - 0.5) * d * 0.7, r = 4 + rand() * 2.5; const tr = new THREE.IcosahedronGeometry(r, 1); tr.translate(tx, 6 + r, tz); crowns.push(tr); } continue; }
      const geo = boxM(w, h, d); geo.translate(x, h / 2, z); groups[s].push(geo);
      const roof = new THREE.BoxGeometry(w * 0.5, 2.4, d * 0.4); roof.translate(x + (rand() - 0.5) * w * 0.3, h + 1.2, z); (rand() < 0.18 ? greenRoofs : roofs).push(roof);
    }
  }
  SKINS.forEach(([wall, win], s) => { if (groups[s].length) add(g, mergeGeometries(groups[s]), new THREE.MeshStandardMaterial({ map: blockSkin(30 + s, wall, win), roughness: 0.85 })); });
  add(g, mergeGeometries(roofs), new THREE.MeshStandardMaterial({ color: '#8a8f94', roughness: 0.7 }));
  add(g, mergeGeometries(greenRoofs), new THREE.MeshStandardMaterial({ color: '#6f9a4a', roughness: 0.9 }));
  add(g, mergeGeometries(parks), new THREE.MeshStandardMaterial({ color: '#6d9c45', roughness: 0.95 }), 0, 0, 0, false);
  add(g, mergeGeometries(crowns), new THREE.MeshStandardMaterial({ color: '#4f8a36', roughness: 0.9 }));
  // Pavements along the clear streets.
  add(g, new THREE.BoxGeometry(900, 0.25, 4), new THREE.MeshStandardMaterial({ color: '#a39e96', roughness: 0.9 }), -830, 0.12, 30 - 13, false);
  add(g, new THREE.BoxGeometry(900, 0.25, 4), new THREE.MeshStandardMaterial({ color: '#a39e96', roughness: 0.9 }), -830, 0.12, 30 + 13, false);
  // Lane lines down Fleet Street.
  for (let x = -1250; x < -400; x += 12) add(g, new THREE.BoxGeometry(5, 0.02, 0.18), new THREE.MeshBasicMaterial({ color: '#e8e2d0' }), x, 0.03, 30, false);

  // The Gherkin, the Walkie-Talkie, Lloyd's, and two more glass towers.
  const gherkinMap = tex(256, 512, (c, w, h) => { c.fillStyle = '#5d7a8c'; c.fillRect(0, 0, w, h); for (let k = -h; k < w + h; k += 18) { c.strokeStyle = 'rgba(28,40,52,.9)'; c.lineWidth = 7; c.beginPath(); c.moveTo(k, 0); c.lineTo(k + h * 0.45, h); c.stroke(); c.strokeStyle = 'rgba(220,235,245,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(k + 7, 0); c.lineTo(k + 7 + h * 0.45, h); c.stroke(); } for (let k = 0; k < w + h; k += 18) { c.strokeStyle = 'rgba(28,40,52,.5)'; c.lineWidth = 3; c.beginPath(); c.moveTo(k, 0); c.lineTo(k - h * 0.45, h); c.stroke(); } }, { repeat: [3, 1] });
  const gprof = []; for (let k = 0; k <= 30; k++) { const u = k / 30; gprof.push(new THREE.Vector2(Math.max(0.3, 27 * Math.sin(Math.PI * (0.16 + 0.84 * u)) * (1 - 0.12 * u)), u * 180)); }
  add(g, new THREE.LatheGeometry(gprof, 64), new THREE.MeshPhysicalMaterial({ map: gherkinMap, metalness: 0.6, roughness: 0.15, clearcoat: 0.8 }), 95, 0, -125);
  const talkie = boxM(48, 160, 38, 18); const tp = talkie.attributes.position;
  for (let i = 0; i < tp.count; i++) { const u = tp.getY(i) / 160 + 0.5; tp.setZ(i, tp.getZ(i) * (0.8 + 0.45 * u * u)); }
  talkie.computeVertexNormals();
  add(g, talkie, curtain(21, [120, 140, 150], 1.5, 4.5, 0.04), 135, 80, 310);
  const lloyds = new THREE.Group(); lloyds.position.set(70, 0, 95); g.add(lloyds);
  const chrome = new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: 0.9, roughness: 0.25 });
  add(lloyds, boxM(40, 80, 34), curtain(31, [110, 120, 128], 1.5, 4.5, 0.05), 0, 40, 0);
  for (const [x, z] of [[-22, -18], [22, -18], [-22, 18], [22, 18], [0, -19], [0, 19]]) { add(lloyds, new THREE.CylinderGeometry(3.2, 3.2, 92, 20), chrome, x, 46, z); for (let y = 8; y < 90; y += 6) add(lloyds, new THREE.TorusGeometry(3.3, 0.2, 6, 20).rotateX(Math.PI / 2), chrome, x, y, z); }
  for (const [x, z, h, w] of [[115, 30, 165, 34], [60, -40, 120, 30], [40, -170, 110, 36], [170, -60, 200, 40], [-40, 420 + 300, 120, 34], [160, 760, 150, 30]]) add(g, boxM(w, h, w * 0.9), curtain(40 + x, [100 + (x % 20), 125, 140], 1.5, 4.5, 0.05), x, h / 2, z);

  // The streets round the tower: paving under it, the hoarding round the base.
  add(g, new THREE.BoxGeometry(80, 0.3, 76), new THREE.MeshStandardMaterial({ color: '#b5ada0', roughness: 0.85 }), 0, 0.15, 0, false);
  const hoard = new THREE.Group(); g.add(hoard);
  const panel = tex(512, 128, (c, w, h) => { c.fillStyle = '#1f3a5a'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(0, h * 0.72, w, 8); c.fillStyle = '#e8b400'; c.fillRect(0, h * 0.8, w, 6); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '700 34px Montserrat, Arial'; c.fillText('122 LEADENHALL', 24, 56); }, { repeat: [5, 1] });
  const hm = new THREE.MeshStandardMaterial({ map: panel, roughness: 0.7 });
  for (const [x, z, w, r] of [[0, 34, 72, 0], [0, -34, 72, 0], [-36, 0, 68, Math.PI / 2], [36, 0, 68, Math.PI / 2]]) { const m = add(hoard, new THREE.BoxGeometry(w, 2.6, 0.2), hm, x, 1.3, z); m.rotation.y = r; }
  return g;
}

/* ------------------------------------------------------------------ traffic --- */

export function buildBus() {
  const g = new THREE.Group(), red = new THREE.MeshPhysicalMaterial({ color: '#c8102e', roughness: 0.35, clearcoat: 0.6 });
  const win = new THREE.MeshPhysicalMaterial({ color: '#20262c', roughness: 0.1, metalness: 0.4 });
  add(g, new RoundedBoxGeometry(11, 4.2, 2.5, 3, 0.25), red, 0, 2.5, 0);
  for (const y of [2.2, 4.0]) add(g, new THREE.BoxGeometry(10.2, 1.0, 2.56), win, 0, y, 0);
  add(g, new THREE.BoxGeometry(11.05, 0.25, 2.56), new THREE.MeshStandardMaterial({ color: '#f2f2ee' }), 0, 3.1, 0);
  for (const x of [-3.6, 3.6]) for (const z of [-1.2, 1.2]) add(g, new THREE.CylinderGeometry(0.5, 0.5, 0.3, 16).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#151515' }), x, 0.5, z);
  return g;
}
export function buildCab() {
  const g = new THREE.Group(), black = new THREE.MeshPhysicalMaterial({ color: '#141518', roughness: 0.25, clearcoat: 1 });
  add(g, new RoundedBoxGeometry(4.5, 1.1, 1.9, 3, 0.3), black, 0, 0.85, 0);
  add(g, new RoundedBoxGeometry(2.6, 0.8, 1.75, 3, 0.25), new THREE.MeshPhysicalMaterial({ color: '#202830', roughness: 0.1, metalness: 0.5 }), -0.2, 1.7, 0);
  for (const x of [-1.4, 1.4]) for (const z of [-0.9, 0.9]) add(g, new THREE.CylinderGeometry(0.36, 0.36, 0.25, 14).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#111' }), x, 0.36, z);
  return g;
}

/* ------------------------------------------------------------------ props --- */

/** The giant box grater: four tapering stainless sides punched with grating holes, a black handle on top. */
export function buildGrater(h = 140) {
  const g = new THREE.Group();
  const holes = tex(512, 512, (c, w, hh) => {
    const gr = c.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#b9bec2'); gr.addColorStop(0.5, '#eef1f3'); gr.addColorStop(1, '#a9aeb3'); c.fillStyle = gr; c.fillRect(0, 0, w, hh);
    for (let k = 0; k < 400; k++) { c.fillStyle = 'rgba(255,255,255,.08)'; c.fillRect(0, Math.random() * hh, w, 1); }
    for (let r = 0; r < 8; r++) for (let q = 0; q < 6; q++) { const x = q * 85 + (r % 2) * 42 + 10, y = r * 64 + 12; c.fillStyle = '#121416'; c.beginPath(); c.ellipse(x + 30, y + 26, 26, 16, 0, Math.PI, 0); c.fill(); c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x + 4, y + 26, 52, 4); }
  }, { repeat: [1.5, 3] });
  const steel = new THREE.MeshStandardMaterial({ map: holes, metalness: 0.85, roughness: 0.28, side: THREE.DoubleSide, flatShading: true });
  const body = add(g, new THREE.CylinderGeometry(24, 36, h, 4, 1, true).rotateY(Math.PI / 4), steel, 0, h / 2, 0);
  add(g, new THREE.CylinderGeometry(24.2, 24.2, 1.2, 4).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ color: '#d7dbde', metalness: 0.9, roughness: 0.25 }), 0, h, 0);
  add(g, new THREE.TorusGeometry(18, 3.2, 14, 40, Math.PI), new THREE.MeshStandardMaterial({ color: '#16181a', roughness: 0.5 }), 0, h, 0);
  return Object.assign(g, { body });
}

/** The safety net under a node: a sagging square of netting hung from four cables. `sag(q)` deepens it. */
export function buildNet() {
  const g = new THREE.Group();
  const mesh = tex(256, 256, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(30,30,30,.95)'; c.lineWidth = 3; for (let k = 0; k <= w; k += 16) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k, h); c.stroke(); c.beginPath(); c.moveTo(0, k); c.lineTo(w, k); c.stroke(); } }, { repeat: [2, 2] });
  const geo = new THREE.PlaneGeometry(7, 6, 14, 12).rotateX(-Math.PI / 2), base = geo.attributes.position.array.slice();
  const net = add(g, geo, new THREE.MeshStandardMaterial({ map: mesh, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0, 0);
  const frame = new THREE.MeshStandardMaterial({ color: '#f2b600', metalness: 0.4, roughness: 0.5 });
  for (const [x, z, r] of [[0, -3, 0], [0, 3, 0], [-3.5, 0, Math.PI / 2], [3.5, 0, Math.PI / 2]]) { const m = add(g, new THREE.BoxGeometry(r ? 6 : 7, 0.15, 0.15), frame, x, 0, z); m.rotation.y = r; }
  return Object.assign(g, {
    sag(q, at = [0, 0]) {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2], e = (1 - (x / 3.5) ** 2) * (1 - (z / 3) ** 2), d = Math.exp(-((x - at[0]) ** 2 + (z - at[1]) ** 2) / 4); p.setY(i, -(0.35 + 1.1 * q * d) * e); }
      p.needsUpdate = true; geo.computeVertexNormals();
    },
  });
}

/** The cleaning cradle that hangs from the roof: a railed platform on two cables. */
export function buildCradle() {
  const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#eceeef', metalness: 0.5, roughness: 0.35 });
  add(g, new THREE.BoxGeometry(8, 0.3, 1.4), white, 0, 0, 0);
  for (const z of [-0.65, 0.65]) add(g, new THREE.BoxGeometry(8, 0.08, 0.08), white, 0, 1.1, z);
  for (let x = -4; x <= 4; x += 1) for (const z of [-0.65, 0.65]) add(g, new THREE.BoxGeometry(0.06, 1.1, 0.06), white, x, 0.55, z);
  const cables = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints([V(-3.6, 1.1, 0), V(-3.6, 300, 0), V(3.6, 1.1, 0), V(3.6, 300, 0)]), new THREE.LineBasicMaterial({ color: '#333' }));
  cables.frustumCulled = false; g.add(cables);
  return g;
}

/** The view line from Fleet Street: a soft golden beam from the eye to the dome and beyond. */
export function buildViewLine(len = 455, radius = 26) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: '#ffc94a', transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const geo = new THREE.ConeGeometry(radius, len, 48, 1, true); geo.translate(0, -len / 2, 0); geo.rotateX(-Math.PI / 2);
  const cone = new THREE.Mesh(geo, mat); g.add(cone);
  const edge = new THREE.Mesh(geo.clone(), new THREE.MeshBasicMaterial({ color: '#fff0b0', wireframe: true, transparent: true, opacity: 0, depthWrite: false, fog: false })); g.add(edge);
  return Object.assign(g, { mat, edge });
}

export { makeNoise, tex };
