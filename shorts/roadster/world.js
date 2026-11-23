/*
 * A rocket test site in the Texas grassland on a sunny day, and the car shown there: a low red two-seater whose
 * body is lofted from cross-sections (not boxes), with wheel arches cut into it, glass over the cabin, LED light
 * strips, an active rear wing and ten gold-lined thruster nozzles; and inside it, for the x-ray shots, what makes
 * it work: two fans under the floor with skirts that drop to the ground, carbon-wrapped air tanks (one behind the
 * seats, one where the passenger would sit), the pipes and valves to the nozzles, the battery and two rear motors,
 * and a dummy in a white spacesuit at the wheel. Round it: the curling ramp, a line of other cars and a lorry
 * (generic shapes, no badges), a timing board, hangars, test stands, a water tower, mesquite trees, a fence and
 * the public road outside the gate.
 *
 * Metres. The car's origin is the middle of its four tyre contacts, front +z, up +y, its left side +x.
 * The site: concrete pad round the origin; the ramp's loop at RAMP (its approach runs along +z into it), the jump
 * lane along +z at JUMP_X, the public road along x at ROAD_Z.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, pixels, plastic, roughMap, rubber, scatter, tex, turned } from './real.js';

export const RAMP = { x: -34, z: 0, R: 7, over: 7, width: 5.2 };
export const JUMP_X = 22;
export const ROAD_Z = 150;
export const BOARD = new THREE.Vector3(7, 0, 30);
export const WHEEL_R = 0.34;

/* ----------------------------------------------------------- helpers --- */

/** A smooth curve through [s, value] keys (Hermite, with the slopes of the neighbours). */
export function curve(keys) {
  const n = keys.length;
  const slope = (i) => {
    const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
    return (b[1] - a[1]) / Math.max(1e-6, b[0] - a[0]);
  };
  return (s) => {
    if (s <= keys[0][0]) return keys[0][1];
    if (s >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0;
    while (s > keys[i + 1][0]) i++;
    const [s0, v0] = keys[i], [s1, v1] = keys[i + 1], h = s1 - s0, p = (s - s0) / h;
    const m0 = slope(i) * h * (i === 0 ? 0.5 : 1), m1 = slope(i + 1) * h * (i + 1 === n - 1 ? 0.5 : 1);
    const p2 = p * p, p3 = p2 * p;
    return (2 * p3 - 3 * p2 + 1) * v0 + (p3 - 2 * p2 + p) * m0 + (-2 * p3 + 3 * p2) * v1 + (p3 - p2) * m1;
  };
}
const sstep = (a, b, x) => { const p = Math.min(1, Math.max(0, (x - a) / (b - a))); return p * p * (3 - 2 * p); };
const spow = (v, e) => Math.sign(v) * Math.abs(v) ** e;

/**
 * A body lofted along z from cross-sections: at each station s (0 at z0, 1 at z0 + length) a super-ellipse
 * `w` half-wide, from `bot` to `top`, rounder on top (nTop) than underneath (nBot), closed at both ends.
 * `carve(p)` may move a vertex (wheel arches) and return a colour for it; `colour(p, s)` otherwise.
 */
function loft({ length, z0, w, top, bot, nTop = 2.6, nBot = 6, stations = 150, ring = 96, capPow = 10, carve = null, colour = null }) {
  const pos = [], col = [], uv = [], idx = [];
  const c = new THREE.Color(), p = new THREE.Vector3();
  for (let i = 0; i <= stations; i++) {
    const s = i / stations, z = z0 + s * length;
    const f = Math.max(0.025, (1 - Math.abs(2 * s - 1) ** capPow) ** 0.5);
    const hw = w(s) * f, mid = (top(s) + bot(s)) / 2, hh = ((top(s) - bot(s)) / 2) * f ** 0.6;
    for (let j = 0; j < ring; j++) {
      const th = (j / ring) * TAU, cs = Math.cos(th), sn = Math.sin(th), n = sn >= 0 ? nTop : nBot;
      p.set(hw * spow(cs, 2 / n), mid + hh * spow(sn, 2 / n), z);
      c.set('#ffffff');
      const k = carve ? carve(p, s, c) : null;
      if (!k && colour) colour(p, s, c);
      pos.push(p.x, p.y, p.z); col.push(c.r, c.g, c.b); uv.push(s, j / ring);
    }
  }
  for (let i = 0; i < stations; i++) for (let j = 0; j < ring; j++) {
    const a = i * ring + j, b = i * ring + ((j + 1) % ring), cc = (i + 1) * ring + j, d = (i + 1) * ring + ((j + 1) % ring);
    idx.push(a, b, cc, b, d, cc);
  }
  // Ends closed with a fan to a middle point, so no hole shows at the tip.
  for (const [i, front] of [[0, false], [stations, true]]) {
    const s = i / stations, centre = pos.length / 3;
    pos.push(0, (top(s) + bot(s)) / 2, z0 + s * length); col.push(...col.slice(i * ring * 3, i * ring * 3 + 3)); uv.push(s, 0.5);
    for (let j = 0; j < ring; j++) {
      const a = i * ring + j, b = i * ring + ((j + 1) % ring);
      if (front) idx.push(centre, a, b); else idx.push(centre, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  // A normal of no length (where every face round a point has collapsed) shades as not-a-number: give it one.
  const nrm = g.attributes.normal;
  for (let i = 0; i < nrm.count; i++) {
    const x = nrm.getX(i), y = nrm.getY(i), z = nrm.getZ(i), l = Math.hypot(x, y, z);
    if (!(l > 1e-6)) nrm.setXYZ(i, 0, 1, 0);
  }
  return g;
}

/** Car paint: a deep metallic with clear coat and a fine flake in it; vertex colours pick paint, carbon or black. */
const carPaint = (base) => once(`carpaint|${base}`, () => new THREE.MeshPhysicalMaterial({
  color: base, vertexColors: true, metalness: 0.12, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.035,
  normalMap: once('flake', () => normalMap(512, (u, v) => noise(u * 9, v * 9, 2, 64), 0.6, [6, 6])), normalScale: new THREE.Vector2(0.05, 0.05),
  envMapIntensity: 0.75,
}));
const carbonTex = () => once('carbon', () => tex(256, 256, (g, w, h) => pixels(g, w, h, (u, v, x, y) => {
  // A 2x2 twill: tows running across and along, catching the light differently.
  const cell = 16, cx = Math.floor(x / cell), cy = Math.floor(y / cell), along = (cx + cy) % 2 === 0;
  const f = along ? (x % cell) / cell : (y % cell) / cell;
  const k = 26 + 22 * Math.sin(f * Math.PI) + (along ? 10 : 0);
  return [k, k, k + 3];
}), { repeat: [10, 10] }));
export const carbon = (repeat = 10) => once(`carbonmat|${repeat}`, () => {
  const map = carbonTex().clone(); map.repeat.set(repeat, repeat); map.needsUpdate = true;
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.32, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, anisotropy: 0.6 });
});
const gold = () => metal('#d8a948', 0.22);

/** The see-through look of the body in the x-ray shots: bright where the surface turns away, clear face-on. */
export function ghostMaterial(colour = '#9fe8ff') {
  return new THREE.ShaderMaterial({
    uniforms: { colour: { value: new THREE.Color(colour) }, strength: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 colour; uniform float strength; varying vec3 vN; varying vec3 vV; void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = (0.05 + 0.95 * pow(f, 2.2)) * strength; gl_FragColor = vec4(colour * (0.6 + 1.6 * pow(f, 3.0)), a); }',
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
}

/** A nozzle: a bell of dark steel lined with gold, its mouth at the origin facing +y; `throat` behind it. */
function nozzleGeo() {
  return once('nozzle', () => ({
    outer: turned([[0.035, -0.16], [0.045, -0.12], [0.052, -0.07], [0.068, -0.02], [0.078, 0]], 32),
    inner: turned([[0.028, -0.12], [0.034, -0.08], [0.05, -0.03], [0.07, 0]], 32),
    collar: new THREE.TorusGeometry(0.075, 0.008, 8, 32).rotateX(Math.PI / 2),
  }));
}

/* --------------------------------------------------------------- jets --- */

/**
 * The jet out of a cold-gas thruster: no flame, a hard white-blue core with shock diamonds in it, inside a cone
 * of mist; `set(power, t)` from 0 (off) to 1. It points along its parent's +y.
 */
function buildJet(length = 2.2) {
  const g = new THREE.Group();
  const shader = (colour, edge, falloff) => new THREE.ShaderMaterial({
    uniforms: { power: { value: 0 }, time: { value: 0 }, colour: { value: new THREE.Color(colour) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float power, time; uniform vec3 colour; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float along = 1.0 - vUv.y;
        float face = abs(dot(normalize(vN), normalize(vV)));
        float turb = 0.55 + 0.45 * n(vec2(vUv.x * 9.0, along * 6.0 - time * 14.0)) * n(vec2(vUv.x * 4.0 + 3.0, along * 3.0 - time * 9.0));
        float a = power * pow(1.0 - along, ${falloff.toFixed(1)}) * pow(face, ${edge.toFixed(1)}) * turb * smoothstep(0.0, 0.06, along);
        gl_FragColor = vec4(colour, a);
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  });
  // Cones along +y from the nozzle's mouth: the core narrow and bright, the mist wide and soft.
  const cone = (r0, r1, len) => new THREE.CylinderGeometry(r1, r0, len, 32, 12, true).translate(0, len / 2, 0);
  const core = new THREE.Mesh(cone(0.05, 0.12, length * 0.55), shader('#e8f6ff', 1.2, 1.6));
  const mist = new THREE.Mesh(cone(0.07, 0.55, length), shader('#d9e6f0', 1.6, 1.2));
  mist.material.blending = THREE.NormalBlending;
  // Shock diamonds: the bright knots in a supersonic jet.
  const diamonds = [0.18, 0.36, 0.54].map((y, k) => {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.05 - k * 0.01, 16, 12).scale(1, 2.2, 1), new THREE.MeshBasicMaterial({ color: '#f4fbff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    d.position.y = y * length * 0.55;
    g.add(d);
    return d;
  });
  g.add(core, mist);
  g.renderOrder = 5;
  return Object.assign(g, {
    set(power, t) {
      g.visible = power > 0.001;
      const flick = 0.9 + 0.1 * Math.sin(t * 90) * Math.sin(t * 37);
      for (const m of [core, mist]) { m.material.uniforms.power.value = power * flick; m.material.uniforms.time.value = t; }
      core.scale.set(1, 0.6 + 0.4 * power, 1);
      mist.scale.set(0.8 + 0.2 * power, 0.5 + 0.5 * power, 0.8 + 0.2 * power);
      diamonds.forEach((d, k) => { d.material.opacity = power * (0.9 - k * 0.25) * flick; });
    },
  });
}

/* -------------------------------------------------------------- wheels --- */

const tyreMat = () => once('tyre', () => new THREE.MeshPhysicalMaterial({
  color: '#ffffff', roughness: 0.82, sheen: 0.25, sheenColor: new THREE.Color('#666666'),
  map: tex(512, 64, (g, w, h) => pixels(g, w, h, (u, v) => {
    // Along the profile: shoulders, tread blocks and four grooves across the face.
    const groove = [0.38, 0.46, 0.54, 0.62].some((gv) => Math.abs(v - gv) < 0.012);
    const k = groove ? 8 : 22 + noise(u * 4, v, 3, 8) * 8;
    return [k, k, k + 1];
  })),
}));

/** One wheel: tyre, a ten-spoke turbine rim, drilled disc and calliper. Its outer face is +x; `spin` turns. */
function buildWheel({ r = WHEEL_R, width = 0.3, rim = '#2b2d31', calliper = '#c9a04a', spokes = 10 } = {}) {
  const g = new THREE.Group(), spin = new THREE.Group();
  g.add(spin);
  const k = r / 0.34, hw = width / 2;
  const tyre = turned([[0.235 * k, -hw], [0.29 * k, -hw - 0.006], [0.325 * k, -hw + 0.01], [0.338 * k, -hw * 0.75], [r, -hw * 0.3], [r, hw * 0.3], [0.338 * k, hw * 0.75], [0.325 * k, hw - 0.01], [0.29 * k, hw + 0.006], [0.235 * k, hw]], 64);
  tyre.rotateZ(Math.PI / 2);
  add(spin, tyre, tyreMat());
  const rimMat = metal(rim, 0.3), lip = metal('#9ea3a9', 0.18);
  add(spin, new THREE.CylinderGeometry(0.235 * k, 0.235 * k, width * 0.92, 48, 1, true).rotateZ(Math.PI / 2), rimMat);
  add(spin, new THREE.TorusGeometry(0.232 * k, 0.012, 8, 64).rotateY(Math.PI / 2), lip, [hw * 0.9, 0, 0], false);
  // Turbine spokes: each a slim blade from hub to lip, twisted a little, set back towards the hub.
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TAU;
    const geo = new THREE.BoxGeometry(0.03, 0.17 * k, 0.034).translate(0, 0.07 * k + 0.085 * k, 0);
    const m = add(spin, geo, rimMat, [hw * 0.72, 0, 0], false);
    m.rotation.set(a, 0, 0.12);
  }
  add(spin, new THREE.CylinderGeometry(0.06 * k, 0.07 * k, 0.06, 24).rotateZ(Math.PI / 2), rimMat, [hw * 0.72, 0, 0], false);
  add(spin, new THREE.CylinderGeometry(0.035 * k, 0.035 * k, 0.02, 24).rotateZ(Math.PI / 2), metal('#c9ccd0', 0.15), [hw * 0.78, 0, 0], false);
  // The brake disc, drilled, and its calliper (which does not turn).
  const discMap = once('disc', () => tex(256, 256, (gg, w, h) => pixels(gg, w, h, (u, v, x, y) => {
    const dx = x / w - 0.5, dy = y / h - 0.5, rr = Math.hypot(dx, dy), ang = Math.atan2(dy, dx);
    const hole = rr > 0.3 && rr < 0.45 && Math.abs(((ang / TAU) * 36 + (rr * 20)) % 1 - 0.5) < 0.12 && Math.abs((rr * 40) % 1 - 0.5) < 0.3;
    const k2 = hole ? 25 : 120 + noise(u, v, 4, 8) * 50;
    return [k2, k2, k2];
  })));
  const disc = add(spin, new THREE.CylinderGeometry(0.2 * k, 0.2 * k, 0.03, 48).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ map: discMap, metalness: 0.9, roughness: 0.38 }), [-0.02, 0, 0], false);
    add(g, new RoundedBoxGeometry(0.07, 0.12 * k, 0.2 * k, 2, 0.02), plastic(calliper, 0.35), [0.02, 0.12 * k, 0.07 * k], false).rotation.x = -0.5;
  return Object.assign(g, { spin });
}

/* ------------------------------------------------------------- the car --- */

const BODY = {
  length: 4.5, z0: -2.25,
  w: curve([[0, 0.86], [0.05, 0.94], [0.14, 0.995], [0.24, 1.0], [0.36, 0.965], [0.5, 0.95], [0.64, 0.955], [0.76, 0.975], [0.87, 0.96], [0.95, 0.93], [1, 0.86]]),
  top: curve([[0, 0.74], [0.05, 0.85], [0.14, 0.91], [0.24, 0.89], [0.34, 0.81], [0.5, 0.75], [0.64, 0.72], [0.72, 0.69], [0.82, 0.62], [0.9, 0.52], [0.96, 0.42], [1, 0.36]]),
  bot: curve([[0, 0.36], [0.05, 0.25], [0.12, 0.17], [0.2, 0.14], [0.8, 0.14], [0.92, 0.17], [1, 0.24]]),
};
const WHEELS = [[0.8, 1.45, 0.3], [-0.8, 1.45, 0.3], [0.8, -1.42, 0.34], [-0.8, -1.42, 0.34]];
const ARCH = 0.44;

/** Where the body's skin is at station s and angle th (0 = left side, 90° = top). */
export function skin(s, th) {
  const f = Math.max(0.025, (1 - Math.abs(2 * s - 1) ** 10) ** 0.5);
  const hw = BODY.w(s) * f, mid = (BODY.top(s) + BODY.bot(s)) / 2, hh = ((BODY.top(s) - BODY.bot(s)) / 2) * f ** 0.6;
  const cs = Math.cos(th), sn = Math.sin(th), n = sn >= 0 ? 2.6 : 6;
  return new THREE.Vector3(hw * spow(cs, 2 / n), mid + hh * spow(sn, 2 / n), BODY.z0 + s * BODY.length);
}

export function buildRoadster({ colour = '#b0101c' } = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const paintCol = new THREE.Color(colour), carbonCol = new THREE.Color('#0b0c0e'), well = new THREE.Color('#050506'), cabin = new THREE.Color('#1a1a1d');
  const geo = loft({
    ...BODY, stations: 280, ring: 144,
    carve: (p, s, c) => {
      // The cockpit: a tub sunk into the top under the glass, so the seats and the driver can be seen through it.
      const inS = sstep(0.36, 0.4, s) * (1 - sstep(0.62, 0.66, s)), inX = 1 - sstep(0.5, 0.6, Math.abs(p.x));
      const tub = inS * inX;
      if (tub > 0 && p.y > 0.45) {
        p.y = p.y + (0.42 - p.y) * tub;
        if (tub > 0.5) { c.copy(cabin); return true; }
      }
      for (const [, wz] of WHEELS) {
        const d = Math.hypot(p.z - wz, p.y - WHEEL_R);
        if (d < ARCH + 0.06 && Math.abs(p.x) > 0.5) {
          const k = sstep(ARCH - 0.05, ARCH + 0.05, d);
          p.x = Math.sign(p.x) * (0.56 + (Math.abs(p.x) - 0.56) * k);
          if (d < ARCH + 0.01) { c.copy(well); return true; }
        }
      }
      return false;
    },
    colour: (p, s, c) => {
      // Carbon along the sills, the splitter and the diffuser; paint above.
      const sill = BODY.bot(s) + 0.13 + (s < 0.08 ? 0.12 : 0) + (s > 0.93 ? 0.05 : 0);
      c.copy(p.y < sill ? carbonCol : paintCol);
    },
  });
  const paintMat = carPaint('#ffffff');
  const shell = add(body, geo, paintMat);
  const ghost = new THREE.Mesh(geo, ghostMaterial());
  ghost.visible = false;
  body.add(ghost);

  // The glass over the cabin, a teardrop sunk into the body.
  const canopyGeo = loft({
    length: 4.5 * 0.44, z0: -2.25 + 4.5 * 0.28, nTop: 2.2, nBot: 4, capPow: 6, stations: 80, ring: 72,
    w: curve([[0, 0.46], [0.14, 0.6], [0.36, 0.66], [0.64, 0.64], [0.86, 0.56], [1, 0.44]]),
    top: curve([[0, 0.8], [0.2, 0.93], [0.42, 1.02], [0.64, 1.02], [0.8, 0.94], [1, 0.72]]),
    bot: () => 0.62,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#05080b', roughness: 0.02, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0, transparent: true, opacity: 0.94, envMapIntensity: 1.6, depthWrite: false });
  const canopy = add(body, canopyGeo, glassMat, [0, 0, 0], false);
  canopy.renderOrder = 2;
  const canopyGhost = new THREE.Mesh(canopyGeo, ghostMaterial());
  canopyGhost.visible = false;
  body.add(canopyGhost);

  // Lights: a thin LED line along each headlamp and a red bar across the tail.
  const strip = (pts, r, mat) => add(body, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, r, 8), mat, [0, 0, 0], false);
  const headMat = lamp('#eaf6ff', 6), tailMat = lamp('#ff1a1a', 5);
  const onSkin = (s, th, out = 0.006) => { const q = skin(s, th); const c = new THREE.Vector3(0, (BODY.top(s) + BODY.bot(s)) / 2, q.z); return q.add(q.clone().sub(c).normalize().multiplyScalar(out)); };
  for (const sx of [-1, 1]) {
    const pts = [];
    for (let k = 0; k <= 14; k++) { const s = 0.885 + k * 0.0065; const th = THREE.MathUtils.degToRad(sx > 0 ? 20 + k * 0.8 : 160 - k * 0.8); pts.push(onSkin(s, th)); }
    strip(pts, 0.013, headMat);
  }
  { const pts = []; for (let k = 0; k <= 30; k++) { const th = THREE.MathUtils.degToRad(14 + k * (152 / 30)); pts.push(onSkin(0.035, th, 0.008)); } strip(pts, 0.014, tailMat); }
  // A dark band for the front splitter and two side intakes.
  for (const sx of [-1, 1]) {
    const intake = add(body, new THREE.SphereGeometry(0.2, 24, 12).scale(0.12, 0.45, 1), new THREE.MeshPhysicalMaterial({ color: '#08090a', roughness: 0.5 }), [sx * 0.94, 0.42, -0.72], false);
    intake.rotation.y = sx * 0.12;
  }
  // The active rear wing on two carbon stands.
  const wing = new THREE.Group();
  const foil = new THREE.Shape();
  foil.moveTo(0, 0); foil.bezierCurveTo(0.08, 0.05, 0.25, 0.045, 0.34, 0.0); foil.bezierCurveTo(0.25, 0.012, 0.08, 0.012, 0, 0);
  const foilGeo = new THREE.ExtrudeGeometry(foil, { depth: 1.62, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -0.81).rotateY(Math.PI / 2);
  add(wing, foilGeo, carbon(6), [0, 0, 0]).rotation.z = 0;
  for (const sx of [-1, 1]) add(wing, new RoundedBoxGeometry(0.03, 0.2, 0.12, 2, 0.01), carbon(2), [sx * 0.42, -0.1, 0.1]);
  wing.position.set(0, 0.98, -1.95);
  wing.rotation.x = -0.12;
  body.add(wing);
  // Door shut-lines and a mirror camera each side.
  for (const sx of [-1, 1]) {
    const pts = [];
    for (let k = 0; k <= 20; k++) { const s = 0.36 + (k / 20) * 0.29, th = THREE.MathUtils.degToRad(sx > 0 ? 28 - Math.sin((k / 20) * Math.PI) * 4 : 152 + Math.sin((k / 20) * Math.PI) * 4); pts.push(onSkin(s, th, 0.002)); }
    strip(pts, 0.004, new THREE.MeshPhysicalMaterial({ color: '#1a0204', roughness: 0.6 }));
    const cam = add(body, new RoundedBoxGeometry(0.05, 0.04, 0.12, 2, 0.015), carbon(1), [sx * 0.86, 0.86, 0.6], false);
    cam.rotation.y = sx * 0.2;
  }

  // Wheels.
  const wheels = WHEELS.map(([x, z, width]) => {
    const w = buildWheel({ width });
    w.position.set(x, WHEEL_R, z);
    if (x < 0) w.scale.x = -1;
    g.add(w);
    return w;
  });

  // The thruster nozzles: four across the tail, two in the nose, two down each side.
  const ng = nozzleGeo();
  const NOZZLES = [
    ...[-0.44, -0.16, 0.16, 0.44].map((x) => ({ at: [x, 0.3, -2.2], dir: [0, 0, -1], group: 'rear' })),
    ...[-0.52, 0.52].map((x) => ({ at: [x, 0.24, 2.1], dir: [0, -0.35, 1], group: 'front' })),
    ...[-1, 1].flatMap((sx) => [-0.25, 0.85].map((z) => ({ at: [sx * 0.96, 0.24, z], dir: [sx, -0.55, 0], group: sx > 0 ? 'left' : 'right' }))),
  ];
  const nozzles = NOZZLES.map(({ at, dir, group }) => {
    const n = new THREE.Group();
    add(n, ng.outer, metal('#3a3c40', 0.35), [0, 0, 0], false);
    add(n, ng.inner, gold(), [0, 0.001, 0], false).material.side = THREE.BackSide;
    add(n, ng.collar, gold(), [0, -0.005, 0], false);
    const jet = buildJet(group === 'rear' ? 2.6 : 2.0);
    n.add(jet);
    n.position.set(...at);
    if (group !== 'rear') n.scale.setScalar(0.7);
    n.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize());
    body.add(n);
    return { n, jet, group, dir: new THREE.Vector3(...dir).normalize(), at: new THREE.Vector3(...at) };
  });

  /* Inside: seats, dash, yoke, and the dummy at the wheel. */
  const inside = new THREE.Group();
  body.add(inside);
  const seatMat = new THREE.MeshPhysicalMaterial({ color: '#1c1c1f', roughness: 0.85, sheen: 0.6, sheenColor: new THREE.Color('#3a3a40') });
  add(inside, new RoundedBoxGeometry(1.5, 0.08, 1.9, 3, 0.03), carbon(4), [0, 0.2, -0.05]);
  const seat = (x) => {
    add(inside, new RoundedBoxGeometry(0.5, 0.14, 0.52, 3, 0.05), seatMat, [x, 0.33, -0.2]);
    const back = add(inside, new RoundedBoxGeometry(0.5, 0.7, 0.14, 3, 0.06), seatMat, [x, 0.66, -0.5]);
    back.rotation.x = -0.32;
    for (const sx of [-1, 1]) add(inside, new RoundedBoxGeometry(0.08, 0.5, 0.42, 2, 0.04), seatMat, [x + sx * 0.24, 0.5, -0.3]);
  };
  seat(0.36);
  add(inside, new RoundedBoxGeometry(1.1, 0.16, 0.3, 3, 0.05), carbon(3), [0, 0.62, 0.55]);
  const screen = add(inside, new RoundedBoxGeometry(0.32, 0.2, 0.02, 2, 0.01), lamp('#7ab8ff', 0.6), [0, 0.76, 0.48], false);
  screen.rotation.x = -0.4;
  const yoke = add(inside, new THREE.TorusGeometry(0.15, 0.022, 10, 32, Math.PI * 1.2).rotateZ(-Math.PI * 0.1), new THREE.MeshPhysicalMaterial({ color: '#1a1a1a', roughness: 0.55 }), [0.36, 0.76, 0.32]);
  yoke.rotation.x = -0.5;
  // The dummy in a white pressure suit: the suit, black rings at the joints, a helmet with a dark visor.
  const dummy = new THREE.Group();
  const suit = new THREE.MeshPhysicalMaterial({ color: '#f2f2ee', roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color('#ffffff') });
  const black = new THREE.MeshPhysicalMaterial({ color: '#141414', roughness: 0.4 });
  const torso = add(dummy, new THREE.CapsuleGeometry(0.17, 0.32, 8, 16), suit, [0, 0.66, -0.36]);
  torso.rotation.x = -0.32;
  add(dummy, new THREE.TorusGeometry(0.1, 0.025, 10, 24).rotateX(Math.PI / 2), black, [0, 0.9, -0.43]);
  const head = new THREE.Group();
  head.position.set(0, 1.0, -0.47);
  add(head, new THREE.SphereGeometry(0.15, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.25, clearcoat: 0.6 }));
  add(head, new THREE.SphereGeometry(0.153, 32, 24, Math.PI * 0.5 - Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.28, Math.PI * 0.34), new THREE.MeshPhysicalMaterial({ color: '#0a0a0c', roughness: 0.03, metalness: 0.6, clearcoat: 1 }));
  dummy.add(head);
  for (const sx of [-1, 1]) {
    const upper = add(dummy, new THREE.CapsuleGeometry(0.055, 0.24, 6, 12), suit, [sx * 0.2, 0.72, -0.22]);
    upper.rotation.x = 1.1;
    const fore = add(dummy, new THREE.CapsuleGeometry(0.05, 0.2, 6, 12), suit, [sx * 0.14, 0.75, 0.05]);
    fore.rotation.set(1.35, 0, -sx * 0.4);
    add(dummy, new THREE.SphereGeometry(0.055, 16, 12), black, [sx * 0.09, 0.78, 0.22]);
    const thigh = add(dummy, new THREE.CapsuleGeometry(0.075, 0.34, 6, 12), suit, [sx * 0.1, 0.42, 0.0]);
    thigh.rotation.x = 1.45;
  }
  dummy.position.set(0.36, -0.2, 0.05);
  dummy.scale.setScalar(0.92);
  inside.add(dummy);

  /* The x-ray parts: tanks, pipes, valves, fans, skirts, battery, motors. Hidden until `xray`. */
  const works = new THREE.Group();
  works.visible = false;
  body.add(works);
  const bossMat = metal('#c8ccd2', 0.2);
  // 1. A sphere behind the seats; 2. a long tank where the passenger would sit. Together about 600 litres.
  const sphere = add(works, new THREE.SphereGeometry(0.34, 48, 32), carbon(8), [0, 0.52, -1.0]);
  add(works, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 24), bossMat, [0, 0.88, -1.0]);
  const long = add(works, new THREE.CapsuleGeometry(0.28, 0.9, 16, 32).rotateX(Math.PI / 2), carbon(8), [-0.36, 0.5, -0.05]);
  add(works, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 24).rotateX(Math.PI / 2), bossMat, [-0.36, 0.5, -0.79]);
  const tanks = [sphere, long];
  // The air's way out: braided lines from the tanks to a gold valve block, and on to every nozzle.
  const VALVE = new THREE.Vector3(0, 0.3, -1.5);
  const valve = add(works, new RoundedBoxGeometry(0.34, 0.12, 0.16, 2, 0.02), gold(), VALVE.toArray());
  const lineMat = new THREE.MeshPhysicalMaterial({ color: '#a7adb5', metalness: 0.9, roughness: 0.35 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#bff0ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const lines = [];
  const pipe = (pts, r = 0.018) => {
    const path = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    add(works, new THREE.TubeGeometry(path, 40, r, 10), lineMat, [0, 0, 0], false);
    const glow = new THREE.Mesh(new THREE.TubeGeometry(path, 40, r * 1.9, 10), glowMat.clone());
    works.add(glow);
    lines.push(glow);
  };
  pipe([[0, 0.2, -1.0], [0, 0.22, -1.25], [0, 0.3, -1.42]], 0.024);
  pipe([[-0.36, 0.5, -0.82], [-0.3, 0.3, -1.1], [-0.08, 0.3, -1.42]], 0.024);
  for (const nz of nozzles) {
    const end = nz.at.clone().addScaledVector(nz.dir, -0.16);
    const via = new THREE.Vector3(end.x * 0.7, 0.24, (end.z + VALVE.z) / 2);
    pipe([VALVE.toArray(), via.toArray(), end.toArray()]);
  }
  // The fans: two impellers in the floor, in shrouds, blowing out through the diffuser.
  const fans = [-0.34, 0.34].map((x) => {
    const f = new THREE.Group();
    f.position.set(x, 0.24, -0.62);
    add(f, new THREE.TorusGeometry(0.22, 0.025, 10, 48).rotateX(Math.PI / 2), metal('#6d7278', 0.3));
    add(f, new THREE.CylinderGeometry(0.225, 0.225, 0.1, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: '#2a2c30', metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }));
    const rotor = new THREE.Group();
    add(rotor, new THREE.CylinderGeometry(0.06, 0.06, 0.08, 24), metal('#c9ccd0', 0.2));
    for (let k = 0; k < 11; k++) {
      const blade = add(rotor, new THREE.BoxGeometry(0.15, 0.006, 0.055).translate(0.11, 0, 0), metal('#d6dade', 0.25), [0, 0, 0], false);
      blade.rotation.set(0.5, (k / 11) * TAU, 0);
    }
    f.add(rotor);
    works.add(f);
    return Object.assign(f, { rotor });
  });
  for (const x of [-0.34, 0.34]) add(works, new THREE.BoxGeometry(0.36, 0.12, 1.4), new THREE.MeshPhysicalMaterial({ color: '#3a3e44', metalness: 0.5, roughness: 0.4, transparent: true, opacity: 0.85 }), [x, 0.3, -1.38], false);
  // The battery in the floor, and two motors at the rear axle.
  const cellMap = once('cells', () => tex(256, 256, (gg, w, h) => pixels(gg, w, h, (u, v) => { const edge = Math.min(u * 6 % 1, v * 8 % 1) < 0.06; const k = edge ? 30 : 70 + noise(u, v, 3, 8) * 20; return [k * 0.8, k * 0.95, k * 1.2]; })));
  add(works, new RoundedBoxGeometry(1.4, 0.1, 1.5, 2, 0.02), new THREE.MeshPhysicalMaterial({ map: cellMap, metalness: 0.5, roughness: 0.45 }), [0, 0.2, 0.45]);
  for (const sx of [-1, 1]) {
    add(works, new THREE.CylinderGeometry(0.13, 0.13, 0.28, 32).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#8a8f96', metalness: 0.8, roughness: 0.35 }), [sx * 0.3, WHEEL_R, -1.42]);
    add(works, new THREE.TorusGeometry(0.135, 0.02, 8, 32).rotateY(Math.PI / 2), lamp('#ff7a1a', 0.8), [sx * 0.3, WHEEL_R, -1.42], false);
  }
  // Skirts: a frame of plates round the floor between the wheels, dropped to the ground when the fans run.
  const skirtMat = new THREE.MeshPhysicalMaterial({ color: '#1b1c1f', roughness: 0.5, emissive: '#ff7a1a', emissiveIntensity: 0 });
  const skirts = new THREE.Group();
  add(skirts, new THREE.BoxGeometry(0.02, 0.12, 2.2), skirtMat, [0.84, 0.1, 0.0]);
  add(skirts, new THREE.BoxGeometry(0.02, 0.12, 2.2), skirtMat, [-0.84, 0.1, 0.0]);
  add(skirts, new THREE.BoxGeometry(1.68, 0.12, 0.02), skirtMat, [0, 0.1, 1.1]);
  add(skirts, new THREE.BoxGeometry(1.68, 0.12, 0.02), skirtMat, [0, 0.1, -1.1]);
  body.add(skirts);

  // Things the x-ray brightens: the tanks and valve glow while the air is shown moving.
  const tankGlow = new THREE.MeshBasicMaterial({ color: '#4fd2ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const tankHalo = [add(works, new THREE.SphereGeometry(0.36, 32, 24), tankGlow, [0, 0.52, -1.0], false), add(works, new THREE.CapsuleGeometry(0.3, 0.9, 12, 24).rotateX(Math.PI / 2), tankGlow, [-0.36, 0.5, -0.05], false)];

  return Object.assign(g, {
    body, wheels, nozzles, fans, skirts, dummy, head, tanks, canopy, valve,
    /** Turns the wheels by the distance rolled. */
    roll(dist) { wheels.forEach((w) => { w.spin.rotation.x = dist / WHEEL_R; }); },
    /** 0 = painted car; 1 = see-through, with the working parts shown. */
    xray(p) {
      shell.visible = p < 0.999;
      paintMat.transparent = p > 0.001;
      paintMat.opacity = 1 - p;
      paintMat.depthWrite = p < 0.5;
      ghost.visible = canopyGhost.visible = p > 0.001;
      ghost.material.uniforms.strength.value = p;
      canopyGhost.material.uniforms.strength.value = p * 0.7;
      canopy.visible = p < 0.999;
      glassMat.opacity = 0.94 * (1 - p);
      works.visible = p > 0.02;
      inside.visible = p < 0.6;
    },
    /** The skirts dropped (0 up, 1 on the ground), lit orange by `glow`. */
    skirt(p, glow = 0) { skirts.position.y = -0.085 * p; skirtMat.emissiveIntensity = glow; },
    /** The fans' angle (they spin with time) and how fast. */
    spinFans(angle) { fans.forEach((f, k) => { f.rotor.rotation.y = angle * (k ? -1 : 1); }); },
    /** Jets: power by group (rear, front, left, right, or 'all'). */
    jets(powers, t) { nozzles.forEach((nz) => nz.jet.set(powers[nz.group] ?? powers.all ?? 0, t)); },
    /** Air shown flowing from the tanks to the nozzles: 0..1 along the lines, and the tanks' glow. */
    air(flow, tankLevel = 0) { lines.forEach((l) => { l.material.opacity = flow * 0.55; }); tankGlow.opacity = tankLevel * 0.35; },
    /** Glass that shows the cabin (for the dummy). */
    clearGlass(p) { glassMat.opacity = 0.94 - 0.84 * p; },
  });
}

/* --------------------------------------------------------- other cars --- */

/** A plain modern car of a kind (sedan, suv, pickup, pod), lofted like the Roadster, with no badges. */
export function buildCar(kind, colour) {
  const g = new THREE.Group();
  const P = {
    sedan: { length: 4.7, hw: 0.93, top: 0.98, roof: 1.44, cab: [0.3, 0.74], wheels: [1.42, -1.42], r: 0.34 },
    suv: { length: 4.75, hw: 0.96, top: 1.05, roof: 1.62, cab: [0.24, 0.74], wheels: [1.45, -1.45], r: 0.37 },
    pickup: { length: 5.7, hw: 1.0, top: 1.18, roof: 1.92, cab: [0.42, 0.76], wheels: [1.85, -1.75], r: 0.42 },
    pod: { length: 3.7, hw: 0.9, top: 0.9, roof: 1.5, cab: [0.2, 0.86], wheels: [1.15, -1.15], r: 0.34 },
  }[kind];
  const L = P.length, z0 = -L / 2;
  const paintCol = new THREE.Color(colour), dark = new THREE.Color('#121316');
  const geo = loft({
    length: L, z0, nTop: 3.4, nBot: 7, stations: 110, ring: 72, capPow: 8,
    w: () => P.hw,
    top: curve([[0, P.top - 0.12], [0.08, P.top], [0.85, P.top - 0.04], [0.96, P.top - 0.22], [1, P.top - 0.32]]),
    bot: curve([[0, 0.34], [0.08, 0.24], [0.9, 0.24], [1, 0.32]]),
    carve: (p, s, c) => {
      for (const wz of P.wheels) {
        const d = Math.hypot(p.z - wz, p.y - P.r);
        if (d < P.r + 0.14 && Math.abs(p.x) > P.hw - 0.4) { p.x = Math.sign(p.x) * Math.min(Math.abs(p.x), P.hw - 0.36); c.copy(dark); return true; }
      }
      return false;
    },
    colour: (p, s, c) => { c.copy(p.y < 0.4 ? dark : paintCol); },
  });
  add(g, geo, carPaint('#ffffff'));
  const [c0, c1] = P.cab;
  add(g, loft({
    length: L * (c1 - c0), z0: z0 + L * c0, nTop: 3, nBot: 4, capPow: 5, stations: 60, ring: 64,
    w: curve([[0, P.hw * 0.86], [0.5, P.hw * 0.84], [1, P.hw * 0.8]]),
    top: curve([[0, P.top + 0.05], [0.15, P.roof - 0.05], [0.5, P.roof], [0.8, P.roof - 0.06], [1, P.top + 0.02]]),
    bot: () => P.top - 0.12,
  }), glass('#0e161c', 0.03), [0, 0, 0]);
  if (kind === 'pickup') add(g, new THREE.BoxGeometry(P.hw * 1.7, 0.4, 1.7), new THREE.MeshPhysicalMaterial({ color: '#1a1b1e', roughness: 0.7 }), [0, P.top - 0.12, z0 + 0.98]);
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.5, 0.05, 0.02), lamp('#eef6ff', 2), [sx * (P.hw - 0.3), P.top - 0.24, L / 2 - 0.08], false);
    add(g, new THREE.BoxGeometry(0.5, 0.06, 0.02), lamp('#ff2020', 1.5), [sx * (P.hw - 0.3), P.top - 0.14, -L / 2 + 0.06], false);
  }
  for (const wz of P.wheels) for (const sx of [-1, 1]) {
    const w = buildWheel({ r: P.r, width: 0.28, rim: '#8a8e94', calliper: '#2a2a2a', spokes: 5 });
    w.position.set(sx * (P.hw - 0.17), P.r, wz);
    if (sx < 0) w.scale.x = -1;
    g.add(w);
  }
  return g;
}

/** A lorry's tractor unit, electric (no stacks): a tall cab, the sleeper behind, three axles, a fifth wheel. */
export function buildLorry(colour = '#aeb2b4') {
  const g = new THREE.Group();
  const paintM = new THREE.MeshPhysicalMaterial({ color: colour, metalness: 0.1, roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const dark = new THREE.MeshPhysicalMaterial({ color: '#1b1c1f', roughness: 0.6 });
  add(g, new RoundedBoxGeometry(2.5, 2.7, 2.6, 6, 0.4), paintM, [0, 2.15, 2.0]);
  add(g, new RoundedBoxGeometry(2.4, 0.9, 1.2, 4, 0.3), paintM, [0, 3.7, 1.6]);
  const ws = add(g, new RoundedBoxGeometry(2.3, 1.1, 0.06, 3, 0.03), glass('#0d151b', 0.02), [0, 2.85, 3.28], false);
  ws.rotation.x = -0.22;
  for (const sx of [-1, 1]) {
    add(g, new THREE.BoxGeometry(0.03, 0.75, 1.1), glass('#0d151b', 0.02), [sx * 1.26, 2.9, 2.4], false);
    add(g, new THREE.BoxGeometry(0.6, 0.06, 0.03), lamp('#eef6ff', 2.5), [sx * 0.8, 1.35, 3.31], false);
    add(g, new THREE.BoxGeometry(0.08, 0.5, 0.25), dark, [sx * 1.32, 2.95, 3.1]);
  }
  add(g, new THREE.BoxGeometry(1.0, 0.25, 6.6), dark, [0, 0.95, -0.6]);
  add(g, new THREE.CylinderGeometry(0.75, 0.75, 0.12, 32), metal('#2a2c30', 0.4), [0, 1.15, -2.3]);
  add(g, new RoundedBoxGeometry(2.3, 0.7, 2.2, 3, 0.1), new THREE.MeshPhysicalMaterial({ color: '#2a2c30', roughness: 0.5, metalness: 0.4 }), [0, 0.95, -0.2]);
  for (const z of [2.6, -1.6, -3.05]) for (const sx of [-1, 1]) {
    const w = buildWheel({ r: 0.52, width: 0.32, rim: '#b8bcc2', calliper: '#2a2a2a', spokes: 8 });
    w.position.set(sx * 1.05, 0.52, z);
    if (sx < 0) w.scale.x = -1;
    g.add(w);
  }
  return g;
}

/* --------------------------------------------------------------- site --- */

const grassMat = () => once('grass', () => new THREE.MeshPhysicalMaterial({
  map: tex(1024, 1024, (c, w, h) => pixels(c, w, h, (u, v) => {
    const big = noise(u, v, 4, 4), fine = noise(u * 7, v * 7, 3, 16);
    const dry = Math.min(1, Math.max(0, big * 1.6 - 0.5));
    const k = 0.7 + fine * 0.35;
    return [(96 + dry * 64) * k, (124 + dry * 18) * k, (52 - dry * 8) * k];
  }), { repeat: [60, 60] }),
  roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 5, [240, 240]), normalScale: new THREE.Vector2(0.9, 0.9),
}));

/** Concrete slabs, 5 m square, with joints, stains and the odd tyre mark. */
const concreteMat = () => once('concrete', () => {
  const n = makeNoise(77);
  const map = tex(1024, 1024, (c, w, h) => {
    pixels(c, w, h, (u, v) => {
      const k = 150 + (n(u, v, 5, 8) - 0.5) * 34 + (noise(u * 3, v * 3, 3, 16) - 0.5) * 10;
      return [k, k * 0.975, k * 0.94];
    });
    c.strokeStyle = 'rgba(70,68,64,0.8)'; c.lineWidth = 3;
    for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * w / 4, 0); c.lineTo(i * w / 4, h); c.stroke(); c.beginPath(); c.moveTo(0, i * h / 4); c.lineTo(w, i * h / 4); c.stroke(); }
    const r = rng(9);
    for (let k = 0; k < 14; k++) {
      c.strokeStyle = `rgba(30,30,30,${0.08 + r() * 0.12})`; c.lineWidth = 6 + r() * 6;
      const x = r() * w, y = r() * h, a = r() * TAU, len = 200 + r() * 400;
      c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + Math.cos(a) * len * 0.3, y + Math.sin(a) * len * 0.3, x + Math.cos(a + 0.4) * len * 0.7, y + Math.sin(a + 0.4) * len * 0.7, x + Math.cos(a + 0.6) * len, y + Math.sin(a + 0.6) * len); c.stroke();
    }
  }, { repeat: [8, 12] });
  return new THREE.MeshPhysicalMaterial({ map, roughness: 0.82, roughnessMap: roughMap(256, 0.8, 0.3, 8, [8, 12]), normalMap: normalMap(256, (u, v) => noise(u * 3, v * 3, 4, 16), 1.5, [8, 12]), normalScale: new THREE.Vector2(0.4, 0.4) });
});

const asphalt = () => once('asphalt', () => new THREE.MeshPhysicalMaterial({
  map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 52 + (noise(u * 8, v * 8, 3, 32) - 0.5) * 30; return [k, k, k * 1.02]; }), { repeat: [40, 2] }),
  roughness: 0.9, normalMap: normalMap(256, (u, v) => noise(u * 8, v * 8, 2, 32), 3, [40, 2]), normalScale: new THREE.Vector2(0.6, 0.6),
}));

/** A lattice mast of steel members between two points. */
function member(parent, a, b, r, mat) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B);
  const m = add(parent, new THREE.CylinderGeometry(r, r, len, 8), mat, A.clone().add(B).multiplyScalar(0.5).toArray());
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return m;
}
function lattice(parent, x, z, h, base, top, mat, step = 6) {
  const corners = (y, s) => [[-s, y, -s], [s, y, -s], [s, y, s], [-s, y, s]].map(([a, yy, c]) => [x + a, yy, z + c]);
  const levels = Math.ceil(h / step);
  for (let i = 0; i < levels; i++) {
    const y0 = i * step, y1 = Math.min(h, y0 + step), s0 = base + (top - base) * (y0 / h), s1 = base + (top - base) * (y1 / h);
    const lo = corners(y0, s0), hi = corners(y1, s1);
    for (let k = 0; k < 4; k++) {
      member(parent, lo[k], hi[k], 0.22, mat);
      member(parent, hi[k], hi[(k + 1) % 4], 0.12, mat);
      member(parent, lo[k], hi[(k + 1) % 4], 0.08, mat);
    }
  }
}

/** The whole site, without the ramp: ground, pad, lines, buildings, masts, trees, fence, road, board. */
export function buildSite() {
  const g = new THREE.Group();
  const ground = add(g, new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), grassMat(), [0, -0.25, 0]);
  ground.castShadow = false;
  // The pad is a slab, its top at nought, standing a little proud of the grass.
  add(g, new THREE.BoxGeometry(160, 0.3, 240), concreteMat(), [-10, -0.15, 0]).castShadow = false;
  // Painted lines: the launch lane (white), the jump lane (yellow), a start line, chevrons to the ramp.
  const paintLine = (w, l, x, z, colour, rot = 0) => { const m = add(g, new THREE.PlaneGeometry(w, l).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), [x, 0.015, z], false); m.rotation.y = rot; m.castShadow = false; return m; };
  for (const x of [-3, 3]) paintLine(0.18, 200, x, 0, '#f2f2ee');
  for (const x of [JUMP_X - 3, JUMP_X + 3]) paintLine(0.2, 200, x, 0, '#f2c230');
  for (let k = 0; k < 12; k++) paintLine(0.5, 0.5, -2.75 + k * 0.5, -20, k % 2 ? '#111111' : '#f2f2ee');
  for (let k = 0; k < 12; k++) paintLine(0.5, 0.5, -2.75 + k * 0.5, -20.5, k % 2 ? '#f2f2ee' : '#111111');
  for (const x of [RAMP.x - 2.6, RAMP.x + 2.6]) paintLine(0.2, 80, x, -40, '#f2c230');

  // Hangars of ribbed steel, big doors part open, along the back of the pad.
  const ribs = once('ribs', () => normalMap(256, (u) => Math.sin(u * TAU * 16) * 0.5, 3, [6, 1]));
  const clad = (colour) => new THREE.MeshPhysicalMaterial({ color: colour, metalness: 0.6, roughness: 0.42, normalMap: ribs, normalScale: new THREE.Vector2(0.8, 0.8) });
  [[-70, -150, 70, 22, 40, '#d7dade'], [15, -160, 90, 28, 50, '#c9ced4'], [95, -140, 50, 18, 34, '#dfe2e5']].forEach(([x, z, w, h, d, c]) => {
    add(g, new THREE.BoxGeometry(w, h, d), clad(c), [x, h / 2, z]);
    add(g, new THREE.CylinderGeometry(d / 2, d / 2, w, 32, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.3, 1), clad(c), [x, h, z]);
    add(g, new THREE.BoxGeometry(w * 0.5, h * 0.8, 0.3), new THREE.MeshPhysicalMaterial({ color: '#15171a', roughness: 0.9 }), [x, h * 0.4, z + d / 2 + 0.1]);
    add(g, new THREE.BoxGeometry(w * 0.26, h * 0.82, 0.4), clad('#aeb4ba'), [x + w * 0.32, h * 0.41, z + d / 2 + 0.3]);
  });
  // Rocket test stands far off: lattice towers with a white top; a water tower.
  const steel = new THREE.MeshPhysicalMaterial({ color: '#8f9399', metalness: 0.7, roughness: 0.45 });
  lattice(g, -260, -420, 70, 9, 5, steel, 8);
  add(g, new THREE.BoxGeometry(12, 8, 12), new THREE.MeshPhysicalMaterial({ color: '#eeeeea', roughness: 0.5 }), [-260, 74, -420]);
  lattice(g, 240, -520, 85, 10, 6, steel, 9);
  add(g, new THREE.BoxGeometry(14, 10, 14), new THREE.MeshPhysicalMaterial({ color: '#eeeeea', roughness: 0.5 }), [240, 90, -520]);
  lattice(g, 150, -330, 32, 6, 6, steel, 8);
  const tankW = add(g, new THREE.SphereGeometry(9, 32, 20), new THREE.MeshPhysicalMaterial({ color: '#f0f0ec', roughness: 0.35, metalness: 0.2 }), [150, 41, -330]);
  tankW.scale.y = 0.8;
  // Floodlight masts round the pad.
  for (const [x, z] of [[-70, -100], [50, -100], [-70, 100], [50, 100], [-90, 0], [70, 0]]) {
    add(g, new THREE.CylinderGeometry(0.25, 0.4, 24, 12), steel, [x, 12, z]);
    add(g, new THREE.BoxGeometry(3, 1.2, 0.6), new THREE.MeshPhysicalMaterial({ color: '#30343a', roughness: 0.4 }), [x, 24.5, z]);
  }
  // A windsock.
  add(g, new THREE.CylinderGeometry(0.06, 0.08, 7, 8), steel, [62, 3.5, 40]);
  const sock = add(g, new THREE.CylinderGeometry(0.45, 0.2, 3, 16, 4, true).rotateZ(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#ff6a1a', roughness: 0.7, side: THREE.DoubleSide }), [63.5, 6.8, 40]);
  sock.rotation.y = 0.4;

  // Mesquite and scrub out in the grass; a line of trees on the horizon.
  const r = rng(31);
  const trunks = [], crowns = [], shrubs = [];
  for (let k = 0; k < 220; k++) {
    let x, z;
    do { x = (r() - 0.5) * 900; z = (r() - 0.5) * 900; } while ((Math.abs(x + 10) < 95 && Math.abs(z) < 135) || (Math.abs(x) < 70 && z > 100 && z < 200));
    const s = 0.7 + r() * 0.9;
    trunks.push({ at: [x, 1.4 * s, z], size: [s, s, s], turn: [0, r() * TAU, (r() - 0.5) * 0.3] });
    for (let c = 0; c < 4; c++) crowns.push({ at: [x + (r() - 0.5) * 3.6 * s, (2.8 + r() * 1.2) * s, z + (r() - 0.5) * 3.6 * s], size: [(2 + r()) * s, (1.1 + r() * 0.5) * s, (2 + r()) * s], colour: ['#4f6a2c', '#5b7631', '#46612a', '#61793a'][c] });
  }
  for (let k = 0; k < 500; k++) {
    let x, z;
    do { x = (r() - 0.5) * 700; z = (r() - 0.5) * 700; } while (Math.abs(x + 10) < 84 && Math.abs(z) < 124);
    shrubs.push({ at: [x, 0.3, z], size: [0.6 + r() * 1.2, 0.4 + r() * 0.5, 0.6 + r() * 1.2], colour: r() > 0.5 ? '#7b8a3e' : '#8e8a48' });
  }
  // Out on the grass, which lies a little below the pad.
  scatter(g, new THREE.CylinderGeometry(0.12, 0.2, 2.8, 6), new THREE.MeshPhysicalMaterial({ color: '#4a3a2c', roughness: 0.9 }), trunks).position.y = -0.25;
  scatter(g, new THREE.IcosahedronGeometry(1, 2), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85, flatShading: false }), crowns).position.y = -0.25;
  scatter(g, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.95 }), shrubs);
  const far = [];
  for (let k = 0; k < 700; k++) { const a = r() * TAU, d = 900 + r() * 700; far.push({ at: [Math.cos(a) * d, 4, Math.sin(a) * d], size: [8 + r() * 10, 5 + r() * 5, 8 + r() * 10], colour: ['#3f5a2a', '#4b6430', '#55703a'][k % 3] }); }
  scatter(g, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 1 }), far, false);

  // The fence and gate at the edge of the site, and the public road outside it.
  const fenceZ = ROAD_Z - 12;
  const posts = [];
  for (let x = -200; x <= 200; x += 3) if (Math.abs(x) > 6) posts.push({ at: [x, 1.1, fenceZ], size: [1, 1, 1] });
  scatter(g, new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6), steel, posts);
  const mesh = once('mesh', () => tex(128, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(190,195,200,0.9)'; c.lineWidth = 2; for (let i = -w; i < w * 2; i += 16) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); c.beginPath(); c.moveTo(i + h, 0); c.lineTo(i, h); c.stroke(); } }, { repeat: [100, 1] }));
  for (const sx of [-1, 1]) {
    const f = add(g, new THREE.PlaneGeometry(194, 2), new THREE.MeshPhysicalMaterial({ map: mesh, transparent: true, alphaTest: 0.3, metalness: 0.6, roughness: 0.5, side: THREE.DoubleSide }), [sx * 103, 1.1, fenceZ], false);
    f.material.map.repeat.set(97, 1);
  }
  add(g, new THREE.PlaneGeometry(400, 9).rotateX(-Math.PI / 2), asphalt(), [0, 0.02, ROAD_Z]).castShadow = false;
  add(g, new THREE.PlaneGeometry(10, 36).rotateX(-Math.PI / 2), asphalt(), [0, 0.015, fenceZ - 12]).castShadow = false;
  for (let x = -200; x < 200; x += 6) add(g, new THREE.PlaneGeometry(3, 0.14).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#f2c230', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), [x, 0.05, ROAD_Z], false).castShadow = false;
  for (const z of [ROAD_Z - 4.2, ROAD_Z + 4.2]) add(g, new THREE.PlaneGeometry(400, 0.14).rotateX(-Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#f2f2ee', roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), [0, 0.05, z], false).castShadow = false;
  // A speed-limit sign on the far verge, the kind on any public road.
  const sign = new THREE.Group();
  add(sign, new THREE.CylinderGeometry(0.05, 0.05, 2.6, 8), steel, [0, 1.3, 0]);
  add(sign, new THREE.BoxGeometry(0.9, 1.15, 0.03), new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.4 }), [0, 2.4, 0.02]);
  add(sign, new THREE.BoxGeometry(0.84, 1.09, 0.031), new THREE.MeshPhysicalMaterial({ color: '#111111', roughness: 0.4 }), [0, 2.4, 0.015]);
  add(sign, new THREE.BoxGeometry(0.8, 1.05, 0.032), new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.4 }), [0, 2.4, 0.02]);
  const top = decal('SPEED', 0.7, 0.16, { colour: '#111111', font: '800 140px "Helvetica Neue", Arial' });
  top.position.set(0, 2.78, 0.04); sign.add(top);
  const mid = decal('LIMIT', 0.7, 0.16, { colour: '#111111', font: '800 140px "Helvetica Neue", Arial' });
  mid.position.set(0, 2.6, 0.04); sign.add(mid);
  const num = decal('65', 0.7, 0.42, { colour: '#111111', font: '800 300px "Helvetica Neue", Arial' });
  num.position.set(0, 2.2, 0.04); sign.add(num);
  sign.position.set(-5, 0, ROAD_Z + 6);
  sign.rotation.y = Math.PI - 0.25;
  g.add(sign);
  // The gate: two posts and a red-and-white barrier arm.
  for (const sx of [-1, 1]) add(g, new THREE.CylinderGeometry(0.12, 0.12, 2.4, 10), steel, [sx * 6, 1.2, fenceZ]);
  const arm = new THREE.Group();
  for (let k = 0; k < 10; k++) add(arm, new THREE.BoxGeometry(1.1, 0.1, 0.1), new THREE.MeshPhysicalMaterial({ color: k % 2 ? '#f4f4f2' : '#d4202a', roughness: 0.5 }), [-5.2 + k * 1.1, 1.0, 0]);
  arm.position.set(0, 0, fenceZ);
  g.add(arm);

  return g;
}

/** The timing board by the launch lane: an LED panel on two legs; `show(text1, text2, on)`. */
export function buildBoard() {
  const g = new THREE.Group();
  const frame = new THREE.MeshPhysicalMaterial({ color: '#1d2024', metalness: 0.6, roughness: 0.4 });
  for (const sx of [-1, 1]) add(g, new THREE.BoxGeometry(0.2, 4.2, 0.2), frame, [sx * 2.0, 2.1, 0]);
  add(g, new RoundedBoxGeometry(4.6, 2.3, 0.3, 3, 0.06), frame, [0, 4.4, 0]);
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  const face = add(g, new THREE.PlaneGeometry(4.3, 2.1), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 1.6 }), [0, 4.4, 0.16], false);
  let last = '';
  return Object.assign(g, {
    face,
    show(a, b) {
      const key = `${a}|${b}`;
      if (key === last) return;
      last = key;
      const c = canvas.getContext('2d');
      c.fillStyle = '#050505'; c.fillRect(0, 0, 1024, 512);
      // Amber LED dots: draw the words, then sample them onto a grid of round lamps.
      const tmp = document.createElement('canvas'); tmp.width = 1024; tmp.height = 512;
      const tc = tmp.getContext('2d');
      tc.fillStyle = '#fff'; tc.textAlign = 'center'; tc.textBaseline = 'middle';
      tc.font = '800 120px "Helvetica Neue", Arial'; tc.fillText(a, 512, 150);
      tc.font = '800 210px "Helvetica Neue", Arial'; tc.fillText(b, 512, 360);
      const d = tc.getImageData(0, 0, 1024, 512).data;
      const step = 10;
      for (let y = step / 2; y < 512; y += step) for (let x = step / 2; x < 1024; x += step) {
        const on = d[(Math.floor(y) * 1024 + Math.floor(x)) * 4] > 100;
        c.fillStyle = on ? '#ffb020' : '#1c1408';
        c.beginPath(); c.arc(x, y, step * 0.38, 0, TAU); c.fill();
      }
      t.needsUpdate = true;
    },
  });
}

/* --------------------------------------------------------------- ramp --- */

/**
 * The ramp, in its own frame (approach along +z on the ground, from z = -APPROACH to 0, then a loop of radius R
 * up and over to upside down at the top, then a straight overhang back towards -z). `at(u)` gives the position on
 * the running surface, the forward and the up (into the car) directions at a distance u along it.
 */
export const APPROACH = 60;
export function rampPath(u) {
  const { R, over } = RAMP, arc = Math.PI * R;
  if (u <= APPROACH) return { p: new THREE.Vector3(0, 0, -APPROACH + u), fwd: new THREE.Vector3(0, 0, 1), up: new THREE.Vector3(0, 1, 0) };
  if (u <= APPROACH + arc) {
    const phi = (u - APPROACH) / R;
    return { p: new THREE.Vector3(0, R - R * Math.cos(phi), R * Math.sin(phi)), fwd: new THREE.Vector3(0, Math.sin(phi), Math.cos(phi)), up: new THREE.Vector3(0, Math.cos(phi), -Math.sin(phi)) };
  }
  const d = Math.min(over, u - APPROACH - arc);
  return { p: new THREE.Vector3(0, 2 * R, -d), fwd: new THREE.Vector3(0, 0, -1), up: new THREE.Vector3(0, -1, 0) };
}
export const RAMP_END = APPROACH + Math.PI * RAMP.R + RAMP.over;

export function buildRamp() {
  const g = new THREE.Group();
  const { R, over, width } = RAMP;
  const deck = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', roughness: 0.75,
    map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const seam = (v * 12) % 1 < 0.03; const k = seam ? 34 : 62 + (noise(u * 4, v * 8, 3, 16) - 0.5) * 18; return [k, k, k * 1.04]; }), { repeat: [1, 6] }),
  });
  const steel = new THREE.MeshPhysicalMaterial({ color: '#8d949b', metalness: 0.6, roughness: 0.42 });
  const yellow = new THREE.MeshPhysicalMaterial({ color: '#f2b320', roughness: 0.5 });
  // The running surface: a ribbon swept along the loop and the overhang, 0.35 m thick, curbs at its edges.
  const u0 = APPROACH - 3, steps = 160;
  const pos = [], idx = [], uv = [];
  for (let i = 0; i <= steps; i++) {
    const u = u0 + ((RAMP_END - u0) * i) / steps, { p, up } = rampPath(u);
    for (const [x, d] of [[-width / 2, 0], [width / 2, 0], [width / 2, -0.35], [-width / 2, -0.35]]) {
      const q = p.clone().addScaledVector(up, d); q.x = x; pos.push(q.x, q.y, q.z); uv.push(x > 0 ? 1 : 0, i / steps * 6);
    }
  }
  for (let i = 0; i < steps; i++) for (let k = 0; k < 4; k++) {
    const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = (i + 1) * 4 + k, d = (i + 1) * 4 + ((k + 1) % 4);
    idx.push(a, c, b, b, c, d);
  }
  const surf = new THREE.BufferGeometry();
  surf.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  surf.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  surf.setIndex(idx);
  surf.computeVertexNormals();
  const deckMesh = add(g, surf, deck);
  deckMesh.material.side = THREE.DoubleSide;
  // Curbs: yellow and black blocks along both edges.
  const curb = [];
  for (let u = u0; u < RAMP_END; u += 0.8) {
    const { p, fwd, up } = rampPath(u);
    for (const sx of [-1, 1]) {
      const q = p.clone().addScaledVector(up, 0.12); q.x = sx * (width / 2 + 0.12);
      const m = new THREE.Matrix4().lookAt(new THREE.Vector3(), fwd, up);
      const e = new THREE.Euler().setFromRotationMatrix(m);
      curb.push({ at: q.toArray(), turn: [e.x, e.y, e.z], size: [1, 1, 1], colour: Math.round(u / 0.8) % 2 ? '#f2b320' : '#18191b' });
    }
  }
  scatter(g, new THREE.BoxGeometry(0.24, 0.28, 0.78), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.5 }), curb);
  // The steel frame: towers either side of the loop, ribs under the curve, a gantry over the top.
  for (const sx of [-1, 1]) {
    const x = sx * (width / 2 + 0.9);
    for (const [z, h] of [[0.5, 2 * R + 1.4], [R + 1.2, R + 1.5], [-over + 0.6, 2 * R + 1.4]]) {
      add(g, new THREE.BoxGeometry(0.36, h, 0.36), steel, [x, h / 2, z]);
    }
    member(g, [x, R + 1.5, R + 1.2], [x, 2 * R + 1.4, 0.5], 0.1, steel);
    for (let k = 0; k <= 10; k++) {
      const phi = (k / 10) * Math.PI, y = R - (R + 0.5) * Math.cos(phi), z = (R + 0.5) * Math.sin(phi);
      member(g, [x, y, z], [sx * width / 2, R - (R + 0.36) * Math.cos(phi), (R + 0.36) * Math.sin(phi)], 0.1, steel);
    }
  }
  for (let z = -over + 0.6; z <= R + 1.2; z += 2.2) add(g, new THREE.BoxGeometry(width + 2.6, 0.4, 0.4), steel, [0, 2 * R + 1.6, Math.min(z, 0.5)]);
  add(g, new THREE.BoxGeometry(width + 2.6, 0.5, over + 1.4), steel, [0, 2 * R + 1.9, -over / 2]);
  // Yellow hoarding along the top, and safety netting under the overhang.
  add(g, new THREE.BoxGeometry(width + 2.8, 0.9, 0.12), yellow, [0, 2 * R + 2.6, 0.7]);
  g.position.set(RAMP.x, 0, RAMP.z);
  return g;
}

/* ---------------------------------------------------------- particles --- */

/**
 * Soft round particles: mist from the jets, dust, tyre smoke, the air drawn under the car. `set(list)` takes
 * [{p: Vector3, size, alpha, colour}] for this frame (up to `count`).
 */
export function buildParticles(count = 3000, additive = false) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3), size = new Float32Array(count), alpha = new Float32Array(count), col = new Float32Array(count * 3);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  geo.setAttribute('colour', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 1920 / (2 * Math.tan(THREE.MathUtils.degToRad(17))) } },
    vertexShader: 'attribute float size; attribute float alpha; attribute vec3 colour; uniform float scale; varying float vA; varying vec3 vC; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * scale / max(0.1, -mv.z); vA = alpha; vC = colour; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying float vA; varying vec3 vC; void main() { vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.0; if (r > 1.0) discard; gl_FragColor = vec4(vC, vA * pow(1.0 - r, 1.6)); }',
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  return Object.assign(pts, {
    set(list, fov) {
      mat.uniforms.scale.value = 1920 / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)));
      const n = Math.min(count, list.length);
      for (let i = 0; i < count; i++) {
        const it = i < n ? list[i] : null;
        if (!it) { alpha[i] = 0; size[i] = 0; continue; }
        pos[i * 3] = it.p.x; pos[i * 3 + 1] = it.p.y; pos[i * 3 + 2] = it.p.z;
        size[i] = it.size; alpha[i] = it.alpha;
        const c = it.colour; col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      for (const k of ['position', 'size', 'alpha', 'colour']) geo.attributes[k].needsUpdate = true;
    },
  });
}

/** An arrow (shaft and head) pointing along -y with its tip at the origin, `len` long. */
export function arrowGeo(len = 1, r = 0.05) {
  const head = new THREE.ConeGeometry(r * 2.6, r * 6, 20).rotateX(Math.PI).translate(0, r * 3, 0);
  const shaft = new THREE.CylinderGeometry(r, r, Math.max(0.01, len - r * 6), 12).translate(0, r * 6 + (len - r * 6) / 2, 0);
  return mergeGeometries([head.toNonIndexed(), shaft.toNonIndexed()]);
}

/** A party balloon, red, with its knot: for the "very angry balloon". */
export function buildBalloon() {
  const g = new THREE.Group();
  const skin2 = new THREE.MeshPhysicalMaterial({ color: '#e0141e', roughness: 0.25, clearcoat: 0.8, clearcoatRoughness: 0.1, side: THREE.DoubleSide });
  add(g, turned([[0.0, -0.2], [0.06, -0.18], [0.14, -0.1], [0.18, 0.02], [0.17, 0.14], [0.12, 0.24], [0.0, 0.28]], 48), skin2);
  add(g, new THREE.SphereGeometry(0.025, 12, 8).scale(1, 1.4, 1), skin2, [0, -0.215, 0]);
  return g;
}
