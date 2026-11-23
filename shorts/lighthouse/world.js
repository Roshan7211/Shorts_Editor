/*
 * The places of "What if you had to build a lighthouse in the sea?":
 *
 *   SEA (origin)       the Eddystone rock in open water (a Gerstner-wave ocean that follows the camera), surf
 *                      round the rock, and in turn on it: Winstanley's decorated wooden tower (1698), Rudyerd's
 *                      timber cone over courses of stone (1709), Smeaton's granite tower shaped like an oak (1759).
 *                      A sailing ship to wreck, gulls.
 *   JIGSAW (x = 600)   one course of Smeaton's granite, its blocks dovetailed, lowered in one by one.
 *   DESK (z = 5000)    Dr Spry's desk by candlelight, with the lump of lead on his scales.
 *   HOE (x = -600)     Plymouth Hoe today: the grass, the paths, the railings, Smeaton's Tower in its red and white.
 *
 * Metres; y is up; the sea's level is y = 0. Built on the kit's real.js.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { rng } from './common3d.js';
import { TAU, add, decal, glass, lamp, makeNoise, metal, noise, normalMap, once, paint, pixels, roughMap, scatter, tex, turned, wood } from './real.js';

export const JIGSAW = new THREE.Vector3(600, 0, 0), DESK = new THREE.Vector3(0, 400, 5000), HOE = new THREE.Vector3(-600, 0, 0);
/** Where each tower stands: the flat top of the rock. */
export const BASE_Y = 2.6;

/* --------------------------------------------------------------- ocean --- */

/** The open sea: Gerstner waves on a grid that is fine near the camera, ripples on top, foam on the crests. */
export function buildOcean() {
  const geo = new THREE.PlaneGeometry(1600, 1600, 512, 512).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = (v) => Math.sign(v) * Math.pow(Math.abs(v) / 800, 2.2) * 800; p.setX(i, f(p.getX(i))); p.setZ(i, f(p.getZ(i))); }
  const ripples = normalMap(256, (u, v) => noise(u, v, 5, 8) + noise(u * 2 + 0.3, v * 2, 4, 8) * 0.5, 6, [1, 1]);
  ripples.repeat.set(160, 160);
  const uniforms = { uTime: { value: 0 }, uHeight: { value: 1 }, uChop: { value: 0.75 }, uFoam: { value: 0.25 } };
  const mat = new THREE.MeshPhysicalMaterial({ color: '#0b3346', roughness: 0.04, ior: 1.333, normalMap: ripples, normalScale: new THREE.Vector2(0.45, 0.45), side: THREE.DoubleSide, envMapIntensity: 1.1 });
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
            float w = sqrt(9.81 * k); float ph = k * dot(dir, p) - w * uTime; float c = cos(ph), s = sin(ph);
            float Q = min(uChop / (k * A * ${WAVES.length}.0 + 1e-4), 1.0 / (k * A * ${WAVES.length}.0 + 1e-4));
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
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.32, 0.36), clamp(-vCrest * 0.6 + 0.15, 0.0, 0.35));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.95, 0.96), smoothstep(uFoam, uFoam + 0.25, vCrest) * 0.85);`);
  };
  const sea = new THREE.Mesh(geo, mat);
  sea.receiveShadow = true;
  return Object.assign(sea, {
    uniforms, mat,
    follow(x, z) { sea.position.set(Math.round(x / 16) * 16, 0, Math.round(z / 16) * 16); },
    set({ time, height = 1, chop = 0.75, foam = 0.6, colour = '#0b3346' }) {
      uniforms.uTime.value = time; uniforms.uHeight.value = height; uniforms.uChop.value = chop; uniforms.uFoam.value = foam;
      ripples.offset.set(time * 0.012, time * 0.007);
      mat.color.set(colour);
    },
    heightAt(x, z, time, height = 1) {
      let y = 0;
      for (const [dx, dz, a, L] of WAVES.slice(0, 4)) { const l = Math.hypot(dx, dz), k = TAU / L; y += a * height * Math.sin(k * ((dx / l) * x + (dz / l) * z) - Math.sqrt(9.81 * k) * time); }
      return y;
    },
  });
}

/* ---------------------------------------------------------------- rock --- */

/**
 * The Eddystone: a ledge of dark, wet gneiss sloping into the sea, weed at the waterline, a flat top cut for the
 * towers; surf round it (`surf(t, rough)`), and cracks that open in it (`crack(p)`).
 */
export function buildRock() {
  const g = new THREE.Group();
  const n = makeNoise(1698);
  const geo = new THREE.IcosahedronGeometry(1, 6);
  const p = geo.attributes.position, col = [];
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const u = Math.atan2(z, x) / TAU + 0.5, v = Math.acos(Math.max(-1, Math.min(1, y))) / Math.PI;
    const bump = 1 + (n(u * 2, v * 2, 5, 6) - 0.5) * 0.5 + (n(u * 8, v * 8, 3, 8) - 0.5) * 0.12;
    let X = x * 11 * bump, Y = y * 5 * bump - 2.6, Z = z * 8.5 * bump;
    // Layered: the gneiss in sloping beds; a flat cut top where the towers stand.
    Y += Math.sin(X * 0.5 + Z * 0.2) * 0.25;
    const r = Math.hypot(X, Z);
    if (Y > BASE_Y - 0.2 && r < 5.2) Y = BASE_Y - 0.02 + (n(u * 20, v * 20, 2, 8) - 0.5) * 0.05;
    else if (Y > BASE_Y) Y = BASE_Y - 0.25 + (Y - BASE_Y) * 0.15;
    p.setXYZ(i, X, Y, Z);
    const wet = Y < 0.9 ? 1 : Y < 1.6 ? 1 - (Y - 0.9) / 0.7 : 0, weed = Y < 0.6 && Y > -0.8 ? 1 : 0;
    c.set('#4d4b48').lerp(new THREE.Color('#2e2c2a'), wet * 0.6).lerp(new THREE.Color('#3f4a22'), weed * 0.6);
    const k = 0.85 + n(u * 6, v * 6, 3, 8) * 0.3;
    col.push(c.r * k, c.g * k, c.b * k);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.8, clearcoat: 0.2, clearcoatRoughness: 0.45, normalMap: normalMap(512, (u, v) => noise(u, v, 6, 32) + Math.sin(v * 80 + noise(u, v, 3, 8) * 10) * 0.08, 6, [3, 3]), normalScale: new THREE.Vector2(1.4, 1.4) });
  const rockMesh = add(g, geo, mat);
  // Barnacled boulders round its foot.
  const rand = rng(3);
  const boulders = [];
  for (let k = 0; k < 26; k++) { const a = rand() * TAU, r = 8 + rand() * 6; boulders.push({ at: [Math.cos(a) * r * 1.1, -0.4 + rand() * 0.6, Math.sin(a) * r * 0.8], size: [0.8 + rand() * 1.6, 0.6 + rand() * 1.0, 0.8 + rand() * 1.4], turn: [rand(), rand() * 6, rand()], colour: ['#3a3836', '#47443f', '#2f2d2b'][k % 3] }); }
  scatter(g, new THREE.DodecahedronGeometry(1, 0), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.85, clearcoat: 0.25, clearcoatRoughness: 0.5, flatShading: true, normalMap: mat.normalMap, normalScale: new THREE.Vector2(1.5, 1.5) }), boulders);
  // Surf: white water round the rock, a ring of soft foam sprites that churn.
  const foamMap = once('foam', () => tex(128, 128, (cx, w) => pixels(cx, w, w, (u, v) => { const d = Math.hypot(u - 0.5, v - 0.5) * 2; const a = Math.max(0, 1 - d) ** 1.5 * (0.5 + noise(u * 2, v * 2, 4, 8) * 0.9); return [255, 255, 255, Math.min(255, a * 255)]; })));
  const foam = [], frand = rng(9);
  for (let k = 0; k < 120; k++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: foamMap, transparent: true, depthWrite: false, opacity: 0.6, color: '#f4f8fa' }));
    const a = frand() * TAU;
    s.userData = { a, r: 0.9 + frand() * 0.35, ph: frand() * TAU, size: 1.2 + frand() * 2.4 };
    g.add(s); foam.push(s);
  }
  // Cracks, drawn on decals laid on the flat top, opened in turn.
  const crackTex = tex(1024, 1024, (cx, w) => {
    cx.clearRect(0, 0, w, w);
    const r2 = rng(17);
    cx.strokeStyle = 'rgba(8,8,8,0.95)'; cx.lineCap = 'round';
    const branch = (x, y, a, len, width, depth) => {
      cx.lineWidth = width; cx.beginPath(); cx.moveTo(x, y);
      let X = x, Y = y;
      for (let k = 0; k < 8; k++) { a += (r2() - 0.5) * 0.8; X += Math.cos(a) * len / 8; Y += Math.sin(a) * len / 8; cx.lineTo(X, Y); }
      cx.stroke();
      if (depth > 0) { branch(X, Y, a + 0.6, len * 0.6, width * 0.6, depth - 1); branch(X, Y, a - 0.7, len * 0.55, width * 0.6, depth - 1); }
    };
    for (let k = 0; k < 6; k++) branch(w / 2, w / 2, (k / 6) * TAU + r2(), w * 0.26, 10, 3);
  });
  crackTex.wrapS = crackTex.wrapT = THREE.ClampToEdgeWrapping;
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  // Laid on the rock round the tower's foot, on the side the camera sees, following its surface.
  rockMesh.updateMatrixWorld(true);
  const ray = new THREE.Raycaster(), cracks = new THREE.Group();
  g.add(cracks);
  for (const [x, z, s] of [[1.2, 5.6, 4.5], [4.6, 4.2, 4], [-2.6, 5.4, 3.6], [3.0, 7.4, 3.4], [-0.4, 7.8, 3.2]]) {
    ray.set(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0));
    const hit = ray.intersectObject(rockMesh)[0];
    if (!hit) continue;
    const nrm = hit.face.normal.clone().transformDirection(rockMesh.matrixWorld);
    const o = new THREE.Object3D(); o.position.copy(hit.point); o.lookAt(hit.point.clone().add(nrm));
    cracks.add(new THREE.Mesh(new DecalGeometry(rockMesh, hit.point, o.rotation, new THREE.Vector3(s, s, 3)), crackMat));
  }
  return Object.assign(g, {
    surf(t, rough = 1) {
      foam.forEach((s) => {
        const { a, r, ph, size } = s.userData;
        const life = (t * 0.35 + ph) % 1;
        s.position.set(Math.cos(a) * 11.5 * r, 0.2 + Math.sin(life * Math.PI) * 0.6 * rough, Math.sin(a) * 9 * r);
        s.scale.setScalar(size * (0.6 + life) * (0.7 + rough * 0.5));
        s.material.opacity = Math.sin(life * Math.PI) * 0.75;
      });
    },
    crack(p) { crackMat.opacity = Math.min(1, p * 1.5); },
  });
}

/* --------------------------------------------------------------- towers --- */

/** Pieces that appear bottom first, each dropping into place: `build(p)` for p in 0..1. */
function builder(g) {
  const pieces = [];
  g.traverse((o) => { if (o.isMesh || o.isSprite || o.isPointLight) pieces.push(o); });
  pieces.forEach((o) => { o.userData.home = o.position.clone(); o.userData.y = o.getWorldPosition(new THREE.Vector3()).y; });
  pieces.sort((a, b) => a.userData.y - b.userData.y);
  const rand = rng(pieces.length);
  pieces.forEach((o) => { o.userData.fly = new THREE.Vector3(rand() - 0.5, rand() * 0.6 + 0.2, rand() - 0.5).multiplyScalar(14); o.userData.spin = new THREE.Vector3(rand() * 6, rand() * 6, rand() * 6); });
  return {
    build(p) {
      const n = pieces.length;
      pieces.forEach((o, k) => {
        const at = (k / n) * 0.9, q = Math.min(1, Math.max(0, (p - at) / 0.1));
        o.visible = q > 0;
        o.position.copy(o.userData.home);
        o.position.y += (1 - q) * (1 - q) * 3;
      });
    },
    /** Torn apart by the sea: every piece flung out and down, turning, gone under the water. */
    wreck(p) {
      pieces.forEach((o, k) => {
        const delay = (1 - o.userData.y / 30) * 0.3, q = Math.max(0, p - delay) / (1 - delay);
        o.position.copy(o.userData.home).addScaledVector(o.userData.fly, q);
        o.position.y -= 18 * q * q;
        o.rotation.set(o.userData.spin.x * q, o.userData.spin.y * q, o.userData.spin.z * q);
        o.visible = q < 0.98;
      });
    },
    reset() { pieces.forEach((o) => { o.position.copy(o.userData.home); o.rotation.set(o.rotation.x, o.rotation.y, o.rotation.z); }); },
  };
}

/** A lantern: an octagon of glazing bars round candles, a domed roof, a ball and vane on top. */
function lantern(g, y, r, h, { roof = '#3a3c3e', gold = '#c9a04a', candles = 12, ring = 0 } = {}) {
  const bars = metal('#2a2b2c', 0.4);
  const panes = new THREE.MeshPhysicalMaterial({ color: '#cfe0e8', roughness: 0.04, transmission: 0, transparent: true, opacity: 0.22, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const lan = new THREE.Group();
  add(lan, new THREE.CylinderGeometry(r, r, h, 8, 1, true), panes, [0, h / 2, 0], false).rotation.y = Math.PI / 8;
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; add(lan, new THREE.BoxGeometry(0.07, h, 0.07), bars, [Math.cos(a) * r, h / 2, Math.sin(a) * r]); }
  for (const yy of [0.02, h * 0.5, h - 0.02]) add(lan, new THREE.TorusGeometry(r, 0.035, 6, 8).rotateX(Math.PI / 2), bars, [0, yy, 0], false).rotation.y = Math.PI / 8;
  const dome = add(lan, turned([[r + 0.15, 0], [r * 0.95, 0.25], [r * 0.7, 0.7], [r * 0.35, 1.05], [0.1, 1.25], [0, 1.28]], 32), paint(roof, { rough: 0.5 }), [0, h, 0]);
  add(lan, new THREE.SphereGeometry(0.18, 16, 12), metal(gold, 0.2), [0, h + 1.45, 0]);
  add(lan, new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), metal(gold, 0.3), [0, h + 2.0, 0]);
  const vane = add(lan, new THREE.BoxGeometry(0.6, 0.25, 0.02), metal(gold, 0.3), [0.2, h + 2.3, 0]);
  // The candles: a chandelier ring of them, which `light(p)` lights.
  const flames = [], flameMat = new THREE.SpriteMaterial({ map: once('flame', () => tex(64, 128, (c, w, hh) => { const r2 = c.createRadialGradient(w / 2, hh * 0.65, 1, w / 2, hh * 0.6, w * 0.45); r2.addColorStop(0, 'rgba(255,255,230,1)'); r2.addColorStop(0.35, 'rgba(255,200,90,0.95)'); r2.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = r2; c.beginPath(); c.ellipse(w / 2, hh * 0.6, w * 0.45, hh * 0.4, 0, 0, TAU); c.fill(); })), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#ffffff' });
  const wax = new THREE.MeshPhysicalMaterial({ color: '#f2ead6', roughness: 0.5, sheen: 0.3 });
  const rr = r * 0.55;
  add(lan, new THREE.TorusGeometry(rr, 0.03, 6, 32).rotateX(Math.PI / 2), metal(gold, 0.3), [0, h * 0.42, 0], false);
  for (let k = 0; k < candles; k++) {
    const a = (k / candles) * TAU, tier = ring && k % 2 ? 0.28 : 0;
    add(lan, new THREE.CylinderGeometry(0.035, 0.035, 0.28, 8), wax, [Math.cos(a) * rr * (tier ? 0.6 : 1), h * 0.42 + 0.14 + tier, Math.sin(a) * rr * (tier ? 0.6 : 1)], false);
    const f = new THREE.Sprite(flameMat.clone());
    f.position.set(Math.cos(a) * rr * (tier ? 0.6 : 1), h * 0.42 + 0.36 + tier, Math.sin(a) * rr * (tier ? 0.6 : 1));
    f.scale.set(0.1, 0.2, 1);
    lan.add(f);
    flames.push(f);
  }
  const glow = new THREE.PointLight('#ffb860', 0, 40, 1.6);
  glow.position.set(0, h * 0.55, 0);
  lan.add(glow);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: once('halo', () => tex(128, 128, (c, w) => { const r2 = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r2.addColorStop(0, 'rgba(255,230,180,0.9)'); r2.addColorStop(0.25, 'rgba(255,190,110,0.35)'); r2.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = r2; c.fillRect(0, 0, w, w); })), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  halo.position.set(0, h * 0.55, 0);
  halo.scale.setScalar(r * 4.5);
  lan.add(halo);
  lan.position.y = y;
  g.add(lan);
  return Object.assign(lan, {
    dome, vane, flames, glow, halo,
    light(p, t = 0) {
      flames.forEach((f, k) => { f.visible = p > k / flames.length * 0.6; const fl = 1 + Math.sin(t * 13 + k * 2.1) * 0.12; f.scale.set(0.1 * fl, 0.2 * fl, 1); });
      glow.intensity = p * 22; halo.material.opacity = p * 0.6;
    },
  });
}

/** Winstanley's lighthouse of 1698-99 as the engravings show it: a decorated wooden tower of galleries. */
export function buildWinstanley() {
  const g = new THREE.Group(), rand = rng(1698);
  const white = paint('#eee6d4', { rough: 0.55, coat: 0.2, repeat: 3 }), red = paint('#a4302a', { rough: 0.5, coat: 0.3, repeat: 3 });
  const dark = wood('#4a2e1a', { coat: 0.3 }), gold = metal('#d0a548', 0.25);
  const oct = (r0, r1, h, mat) => new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 8), mat);
  const ring = (y, r0, r1, h, mat) => { const m = oct(r0, r1, h, mat); m.position.y = y + h / 2; m.rotation.y = Math.PI / 8; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  // The stone base, the tall body, the room with its gallery, the upper room and its gallery.
  ring(0, 3.2, 3.0, 4.5, paint('#9a948a', { rough: 0.85, coat: 0, repeat: 4 }));
  ring(4.5, 2.6, 2.4, 7.5, white);
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + Math.PI / 8; add(g, new THREE.BoxGeometry(0.12, 7.5, 0.16), red, [Math.cos(a) * 2.55, 8.25, Math.sin(a) * 2.55]); }
  // Windows: tall arched, two tiers, on alternate faces.
  for (let k = 0; k < 8; k++) for (const y of [6.4, 9.8]) {
    if ((k + (y > 8 ? 1 : 0)) % 2) continue;
    const a = (k / 8) * TAU, w = add(g, new THREE.BoxGeometry(0.7, 1.4, 0.06), glass('#1a2630', 0.05), [Math.cos(a) * 2.48, y, Math.sin(a) * 2.48], false);
    w.rotation.y = -a + Math.PI / 2;
    const f = add(g, new THREE.BoxGeometry(0.9, 1.6, 0.05), red, [Math.cos(a) * 2.46, y, Math.sin(a) * 2.46], false);
    f.rotation.y = -a + Math.PI / 2;
  }
  // The first gallery, on gilded brackets, with a balustrade.
  ring(12, 3.4, 3.4, 0.3, dark);
  for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, b = add(g, new THREE.TorusGeometry(0.45, 0.06, 6, 12, Math.PI / 2), gold, [Math.cos(a) * 2.6, 11.6, Math.sin(a) * 2.6]); b.rotation.set(0, -a, 0); }
  for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU; add(g, turned([[0.05, 0], [0.08, 0.15], [0.04, 0.45], [0.06, 0.8], [0.05, 0.85]], 8), white, [Math.cos(a) * 3.25, 12.3, Math.sin(a) * 3.25], false); }
  add(g, new THREE.TorusGeometry(3.25, 0.07, 6, 64).rotateX(Math.PI / 2), dark, [0, 13.2, 0]);
  // The upper room, painted, with the motto boards.
  ring(12.3, 2.1, 1.9, 4.2, white);
  const mottos = ['POST TENEBRAS LUX', 'PAX IN BELLO', 'GLORY BE TO GOD'];
  mottos.forEach((m, k) => { const a = (k / 3) * TAU + 0.4, d = decal(m, 2.2, 0.32, { colour: '#7a1e18', font: '700 120px Georgia, serif' }); d.position.set(Math.cos(a) * 2.03, 15.6, Math.sin(a) * 2.03); d.rotation.y = -a + Math.PI / 2; g.add(d); });
  for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU + Math.PI / 8; add(g, new THREE.BoxGeometry(0.1, 4.2, 0.12), red, [Math.cos(a) * 2.02, 14.4, Math.sin(a) * 2.02]); }
  // The second gallery, open, with its great candlesticks at the corners and a crane for hauling stores.
  ring(16.5, 2.9, 2.9, 0.25, dark);
  for (let k = 0; k < 32; k++) { const a = (k / 32) * TAU; add(g, new THREE.CylinderGeometry(0.035, 0.035, 0.8, 6), dark, [Math.cos(a) * 2.8, 17.15, Math.sin(a) * 2.8], false); }
  add(g, new THREE.TorusGeometry(2.8, 0.05, 6, 48).rotateX(Math.PI / 2), dark, [0, 17.55, 0]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU + Math.PI / 8, x = Math.cos(a) * 2.75, z = Math.sin(a) * 2.75;
    add(g, turned([[0.12, 0], [0.06, 0.2], [0.05, 1.3], [0.14, 1.4], [0.04, 1.5], [0, 1.55]], 12), gold, [x, 16.75, z]);
  }
  const crane = new THREE.Group();
  add(crane, new THREE.BoxGeometry(3.6, 0.18, 0.18), dark, [1.6, 0, 0]);
  add(crane, new THREE.BoxGeometry(0.18, 1.6, 0.18), dark, [0, -0.7, 0]);
  const strut = add(crane, new THREE.BoxGeometry(2.1, 0.12, 0.12), dark, [0.8, -0.6, 0]); strut.rotation.z = 0.6;
  add(crane, new THREE.CylinderGeometry(0.008, 0.008, 2.5, 4), new THREE.MeshBasicMaterial({ color: '#2a2018' }), [3.3, -1.25, 0], false);
  crane.position.set(2.0, 14.0, 0.6);
  crane.rotation.y = -0.5;
  g.add(crane);
  // The lantern, its ogee roof, and the gilded vane on top.
  ring(16.75, 1.5, 1.5, 0.6, red);
  const lan = lantern(g, 17.35, 1.25, 2.6, { roof: '#a4302a', candles: 16 });
  g.position.y = BASE_Y;
  const b = builder(g);
  return Object.assign(g, b, { lan });
}

/** Rudyerd's tower: a tall cone of timber over courses of stone, a plain lantern with a lead-covered roof. */
export function buildRudyerd(clipping) {
  const g = new THREE.Group();
  const H = 20, R0 = 3.4, R1 = 2.0;
  // Inside: courses of granite between layers of oak, weighting it down (shown when the cladding is cut away).
  const core = new THREE.Group();
  for (let k = 0; k < 12; k++) {
    const y0 = k * 1.0, r = R0 - (R0 - R1) * (y0 / H) - 0.12;
    const stone = k % 3 !== 2;
    add(core, new THREE.CylinderGeometry(r - 0.02, r, 0.95, 32), stone ? paint('#8a8680', { rough: 0.9, coat: 0, repeat: 2 }) : wood('#7a5432', { coat: 0.1 }), [0, y0 + 0.475, 0]);
  }
  g.add(core);
  // The cladding: upright timbers, tarred, in a cone.
  const planks = tex(1024, 256, (c, w, h) => {
    for (let k = 0; k < 64; k++) { const s = 0.75 + Math.random() * 0.3; c.fillStyle = `rgb(${70 * s},${52 * s},${36 * s})`; c.fillRect((k * w) / 64, 0, w / 64, h); c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect((k * w) / 64, 0, 2, h); }
    for (let y = 0; y < h; y += 40) { c.fillStyle = 'rgba(20,14,8,0.5)'; c.fillRect(0, y, w, 3); }
  }, { repeat: [1, 3] });
  const clad = new THREE.MeshPhysicalMaterial({ map: planks, roughness: 0.7, clearcoat: 0.3, normalMap: normalMap(256, (u) => ((u * 64) % 1 < 0.06 ? -1 : 0), 3, [1, 3]), normalScale: new THREE.Vector2(0.8, 0.8), clippingPlanes: clipping, side: THREE.DoubleSide });
  const shell = add(g, new THREE.CylinderGeometry(R1, R0, H, 64, 1, true), clad, [0, H / 2, 0]);
  // Iron bands round it, a door, small windows, the gallery and lantern.
  for (let y = 2; y < H; y += 3) { const r = R0 - (R0 - R1) * (y / H); add(g, new THREE.TorusGeometry(r + 0.02, 0.05, 6, 64).rotateX(Math.PI / 2), metal('#2a2a2a', 0.5), [0, y, 0], false); }
  for (const [y, a] of [[6, 0.4], [10, 2.6], [14, 4.7], [17, 1.2]]) { const r = R0 - (R0 - R1) * (y / H); const w = add(g, new THREE.BoxGeometry(0.45, 0.7, 0.1), glass('#1a2630', 0.05), [Math.cos(a) * r, y, Math.sin(a) * r], false); w.rotation.y = -a + Math.PI / 2; }
  add(g, new THREE.CylinderGeometry(R1 + 0.6, R1 + 0.6, 0.25, 32), wood('#3a2616', { coat: 0.2 }), [0, H + 0.12, 0]);
  for (let k = 0; k < 28; k++) { const a = (k / 28) * TAU; add(g, new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), metal('#2a2a2a', 0.5), [Math.cos(a) * (R1 + 0.5), H + 0.6, Math.sin(a) * (R1 + 0.5)], false); }
  add(g, new THREE.TorusGeometry(R1 + 0.5, 0.04, 6, 48).rotateX(Math.PI / 2), metal('#2a2a2a', 0.5), [0, H + 1.0, 0], false);
  const lan = lantern(g, H + 0.25, 1.15, 2.2, { roof: '#6a6e72', candles: 12 });
  g.position.y = BASE_Y;
  const b = builder(g);
  return Object.assign(g, b, { lan, core, shell, H });
}

/** The shape of Smeaton's tower: its radius at a height, after the trunk of an oak (wide foot, narrowing waist). */
export const SMEATON_H = 18;
export const smeatonR = (y) => 2.4 + 1.7 * Math.pow(Math.max(0, 1 - y / SMEATON_H), 2.4);

/** Smeaton's tower: courses of granite (in red and white paint, `striped`, as it stands on the Hoe today). */
export function buildSmeaton({ striped = false } = {}) {
  const g = new THREE.Group();
  const granite = once('granite', () => new THREE.MeshPhysicalMaterial({
    map: tex(1024, 512, (c, w, h) => {
      pixels(c, w, h, (u, v) => { const k = 0.82 + noise(u * 8, v * 4, 4, 8) * 0.25 + (Math.random() - 0.5) * 0.12; return [196 * k, 190 * k, 180 * k]; });
      c.strokeStyle = 'rgba(70,64,58,0.8)'; c.lineWidth = 3;
      for (let k = 0; k < 16; k++) { const x = (k / 16) * w; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    }, { repeat: [1, 1] }),
    roughness: 0.85, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32) + ((u * 16) % 1 < 0.03 ? -0.8 : 0), 5, [1, 1]), normalScale: new THREE.Vector2(1, 1),
  }));
  const redP = paint('#b8262a', { rough: 0.4, coat: 0.5, repeat: 3 }), whiteP = paint('#f2efe8', { rough: 0.4, coat: 0.5, repeat: 3 });
  const courses = [];
  const N = 24;
  for (let k = 0; k < N; k++) {
    const y0 = (k / N) * SMEATON_H, y1 = ((k + 1) / N) * SMEATON_H - 0.03;
    const geo = new THREE.CylinderGeometry(smeatonR(y1), smeatonR(y0), y1 - y0, 48);
    const mat = striped ? (Math.floor(k / 3) % 2 ? whiteP : redP) : granite;
    courses.push(add(g, geo, mat, [0, (y0 + y1) / 2, 0]));
  }
  // A door at the foot of the upright part, windows up the shaft.
  for (const [y, a] of [[7.5, 0.3], [10.5, 2.2], [13.5, 4.1], [16, 0.9]]) { const r = smeatonR(y); const w = add(g, new THREE.BoxGeometry(0.42, 0.8, 0.12), glass('#1a2630', 0.05), [Math.cos(a) * r, y, Math.sin(a) * r], false); w.rotation.y = -a + Math.PI / 2; }
  // The cornice, the gallery's iron railing, the lantern with its 24 candles.
  add(g, new THREE.CylinderGeometry(3.0, 2.5, 0.5, 48), striped ? whiteP : granite, [0, SMEATON_H + 0.25, 0]);
  for (let k = 0; k < 36; k++) { const a = (k / 36) * TAU; add(g, new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), metal('#1e2022', 0.4), [Math.cos(a) * 2.85, SMEATON_H + 0.95, Math.sin(a) * 2.85], false); }
  add(g, new THREE.TorusGeometry(2.85, 0.04, 6, 48).rotateX(Math.PI / 2), metal('#1e2022', 0.4), [0, SMEATON_H + 1.4, 0], false);
  const lan = lantern(g, SMEATON_H + 0.5, 1.3, 2.6, { roof: striped ? '#b8262a' : '#2a2c2e', candles: 24, ring: 1 });
  g.position.y = striped ? 0 : BASE_Y;
  const b = builder(g);
  return Object.assign(g, b, { lan, courses });
}

/** A ghostly oak beside the tower, to show where its shape comes from: trunk flaring to the ground, a crown. */
export function buildOak() {
  const g = new THREE.Group();
  const ghost = new THREE.MeshPhysicalMaterial({ color: '#d8ffd0', roughness: 0.6, transparent: true, opacity: 0.0, depthWrite: false, emissive: '#7a9a6a', emissiveIntensity: 0.4 });
  const pts = [];
  for (let k = 0; k <= 24; k++) { const y = (k / 24) * SMEATON_H; pts.push([smeatonR(y) * 0.95, y]); }
  add(g, turned(pts, 48), ghost, [0, 0, 0], false);
  const crown = new THREE.MeshPhysicalMaterial({ color: '#9adf7a', roughness: 0.6, transparent: true, opacity: 0, depthWrite: false, emissive: '#4a8a3a', emissiveIntensity: 0.4 });
  const rand = rng(5);
  for (let k = 0; k < 14; k++) { const a = rand() * TAU, r = 2 + rand() * 4; add(g, new THREE.IcosahedronGeometry(2.4 + rand() * 1.5, 2), crown, [Math.cos(a) * r, SMEATON_H + 2 + rand() * 4, Math.sin(a) * r], false); }
  g.position.y = BASE_Y;
  return Object.assign(g, { fade(p) { ghost.opacity = p * 0.55; crown.opacity = p * 0.22; g.visible = p > 0.01; } });
}

/* ----------------------------------------------------------------- ship --- */

/** A three-masted merchantman of 1700 under sail: a dark hull, a gilded stern, square sails. */
export function buildShip() {
  const g = new THREE.Group();
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-9, 2.2); hullShape.quadraticCurveTo(-8.2, -0.6, -4, -1.6); hullShape.lineTo(5, -1.6); hullShape.quadraticCurveTo(9.5, -0.8, 11, 2.0); hullShape.lineTo(-9, 2.2);
  const hull = new THREE.ExtrudeGeometry(hullShape, { depth: 4.4, bevelEnabled: true, bevelSize: 0.6, bevelThickness: 0.9, bevelSegments: 4 });
  hull.translate(0, 0, -2.2);
  add(g, hull, wood('#3a2416', { coat: 0.5, repeat: [4, 1] }));
  add(g, new THREE.BoxGeometry(19, 0.35, 0.12), paint('#c9a04a', { rough: 0.3 }), [1, 1.6, 2.75], false);
  add(g, new THREE.BoxGeometry(19, 0.35, 0.12), paint('#c9a04a', { rough: 0.3 }), [1, 1.6, -2.75], false);
  add(g, new THREE.BoxGeometry(3.4, 2.6, 5.6), wood('#4a2e1a', { coat: 0.5 }), [-7.6, 3.4, 0]);
  add(g, new THREE.BoxGeometry(0.2, 2.0, 4.8), paint('#c9a04a', { rough: 0.3 }), [-9.35, 3.6, 0]);
  const sailMat = new THREE.MeshPhysicalMaterial({ color: '#a89c84', roughness: 0.95, side: THREE.DoubleSide });
  const sail = (w, h) => { const geo = new THREE.PlaneGeometry(w, h, 8, 8); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + 0.5) * Math.PI) * w * 0.12); geo.computeVertexNormals(); return geo; };
  const masts = [[-4.5, 15], [1.5, 18], [7, 14]];
  masts.forEach(([x, h]) => {
    add(g, new THREE.CylinderGeometry(0.16, 0.24, h, 10), wood('#5a3a22', { coat: 0.2 }), [x, 2 + h / 2, 0]);
    for (const [y, w, hh] of [[0.36, 7, 4.2], [0.64, 5.6, 3.4], [0.86, 4, 2.4]]) {
      add(g, new THREE.CylinderGeometry(0.07, 0.07, w + 0.6, 6).rotateX(Math.PI / 2), wood('#5a3a22', { coat: 0.2 }), [x, 2 + h * y + hh / 2, 0], false);
      const s = add(g, sail(w, hh), sailMat, [x + 0.25, 2 + h * y, 0]);
      s.rotation.y = Math.PI / 2;
    }
  });
  // Stays and shrouds.
  const rope = new THREE.LineBasicMaterial({ color: '#2a2018' });
  const lines = [];
  masts.forEach(([x, h]) => { for (const s of [-1, 1]) lines.push(x, 2 + h, 0, x - 1.2, 2, s * 2.6); });
  lines.push(7, 16, 0, 12.5, 3.6, 0, 1.5, 20, 0, 7, 16, 0, -4.5, 17, 0, 1.5, 20, 0);
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  g.add(new THREE.LineSegments(lg, rope));
  add(g, new THREE.CylinderGeometry(0.1, 0.18, 6, 8), wood('#5a3a22', { coat: 0.2 }), [12.6, 3.6, 0]).rotation.z = -1.1;
  g.scale.setScalar(0.85);
  return g;
}

/* ------------------------------------------------------------- jigsaw --- */

/**
 * One course of Smeaton's granite, seen from above: a round central stone and a ring of blocks, each with a
 * dovetail on one side and the slot for the next one's dovetail on the other, so none can slide out sideways;
 * `place(p)` lowers them in, one after another; `marble` iron... no: oak trenails and marble cramps were used too.
 */
export function buildJigsaw() {
  const g = new THREE.Group();
  g.position.copy(JIGSAW);
  const granite = once('granite2', () => new THREE.MeshPhysicalMaterial({ color: '#8f8a82', roughness: 0.8, map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.85 + noise(u * 4, v * 4, 4, 16) * 0.2 + (Math.random() - 0.5) * 0.18; const speck = Math.random() < 0.05 ? 0.6 : 1; return [210 * k * speck, 205 * k * speck, 196 * k * speck]; }), { repeat: [0.4, 0.4] }), normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 4, [0.4, 0.4]), normalScale: new THREE.Vector2(0.8, 0.8) }));
  const N = 8, rIn = 1.1, rOut = 3.4, d = 0.12, depth = 0.7;
  const P = (r, a) => new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
  const blocks = [];
  // Mortar bed underneath, and the course below.
  add(g, new THREE.CylinderGeometry(rOut + 0.05, rOut + 0.05, 0.06, 64), new THREE.MeshPhysicalMaterial({ color: '#2e2c2a', roughness: 0.95 }), [0, -0.03, 0]);
  add(g, new THREE.CylinderGeometry(rOut + 0.12, rOut + 0.2, 0.8, 64), granite, [0, -0.46, 0]);
  const centre = add(g, new THREE.ExtrudeGeometry(new THREE.Shape(new THREE.EllipseCurve(0, 0, rIn, rIn).getPoints(48)), { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }).rotateX(-Math.PI / 2), granite, [0, 0, 0]);
  blocks.push(centre);
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * TAU, a1 = ((k + 1) / N) * TAU;
    const s = new THREE.Shape();
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push(P(rIn + 0.02, a0 + (i / 8) * (a1 - a0)));
    pts.push(P(1.8, a1), P(1.6, a1 + d), P(2.5, a1 + d * 0.7), P(2.3, a1), P(rOut, a1));
    for (let i = 8; i >= 0; i--) pts.push(P(rOut, a0 + (i / 8) * (a1 - a0)));
    pts.push(P(2.3, a0), P(2.5, a0 + d * 0.7), P(1.6, a0 + d), P(1.8, a0));
    s.setFromPoints(pts);
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }).rotateX(-Math.PI / 2);
    // A hair smaller than its place, so the joints between the blocks show dark.
    geo.computeBoundingBox(); const mid = geo.boundingBox.getCenter(new THREE.Vector3()); geo.translate(-mid.x, 0, -mid.z); geo.scale(0.975, 1, 0.975); geo.translate(mid.x, 0, mid.z);
    const m = add(g, geo, granite, [0, 0, 0]);
    blocks.push(m);
  }
  // The joints, filled with grey lime.
  return Object.assign(g, {
    blocks,
    place(p) {
      blocks.forEach((b, k) => { const at = (k / blocks.length) * 0.85, q = Math.min(1, Math.max(0, (p - at) / 0.12)); b.visible = q > 0; b.position.y = (1 - q) * (1 - q) * 4; b.rotation.y = (1 - q) * 0.15; });
    },
  });
}

/* ---------------------------------------------------------------- desk --- */

/** Dr Spry's desk at night: candle, quill and ink, an open casebook, his brass scales with the lump of lead. */
export function buildDesk() {
  const g = new THREE.Group();
  g.position.copy(DESK);
  const top = wood('#5a3420', { coat: 0.8, repeat: [2, 1] });
  add(g, new THREE.BoxGeometry(2.4, 0.08, 1.2), top, [0, 0.76, 0]);
  for (const [x, z] of [[-1.1, -0.5], [1.1, -0.5], [-1.1, 0.5], [1.1, 0.5]]) add(g, turned([[0.05, 0], [0.04, 0.3], [0.06, 0.5], [0.04, 0.72], [0.05, 0.74]], 12), top, [x, 0, z]);
  // The panelled room behind, dark.
  add(g, new THREE.BoxGeometry(8, 5, 0.2), wood('#3a2416', { coat: 0.3, repeat: [4, 2] }), [0, 2, -1.6]);
  add(g, new THREE.BoxGeometry(8, 0.1, 6), wood('#2a1a10', { coat: 0.3, repeat: [4, 3] }), [0, 0, 0.5]);
  // Bookshelves.
  const rand = rng(1755);
  for (let s = 0; s < 3; s++) {
    add(g, new THREE.BoxGeometry(3, 0.05, 0.4), top, [-2.2, 1.4 + s * 0.6, -1.3]);
    let x = -3.6;
    while (x < -0.8) { const w = 0.06 + rand() * 0.06, h = 0.35 + rand() * 0.18; add(g, new THREE.BoxGeometry(w, h, 0.28), paint(['#6a2a1e', '#2a3a2a', '#4a3a22', '#2a2a3a', '#7a5a2a'][Math.floor(rand() * 5)], { rough: 0.6, coat: 0.1 }), [x + w / 2, 1.43 + s * 0.6 + h / 2, -1.3]); x += w + 0.01; }
  }
  // Candle in a brass stick, with its light.
  const stick = turned([[0.09, 0], [0.09, 0.02], [0.03, 0.05], [0.025, 0.2], [0.05, 0.22], [0.02, 0.24], [0, 0.24]], 24);
  add(g, stick, metal('#c9a04a', 0.2), [0.75, 0.8, -0.2]);
  add(g, new THREE.CylinderGeometry(0.025, 0.027, 0.22, 12), new THREE.MeshPhysicalMaterial({ color: '#f2ead6', roughness: 0.5, sheen: 0.4 }), [0.75, 1.15, -0.2]);
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#ffd890', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flame.material.map = tex(64, 128, (c, w, hh) => { const r2 = c.createRadialGradient(w / 2, hh * 0.65, 1, w / 2, hh * 0.6, w * 0.45); r2.addColorStop(0, 'rgba(255,255,230,1)'); r2.addColorStop(0.35, 'rgba(255,200,90,0.95)'); r2.addColorStop(1, 'rgba(255,120,20,0)'); c.fillStyle = r2; c.beginPath(); c.ellipse(w / 2, hh * 0.6, w * 0.45, hh * 0.4, 0, 0, TAU); c.fill(); });
  flame.position.set(0.75, 1.3, -0.2); flame.scale.set(0.05, 0.1, 1);
  g.add(flame);
  const candle = new THREE.PointLight('#ffb060', 6, 6, 1.6);
  const fill = new THREE.PointLight('#dfe6f2', 0.9, 3, 1.5);
  fill.position.set(0.0, 1.35, 0.45);
  g.add(fill);
  candle.position.set(0.75, 1.32, -0.2);
  candle.castShadow = false;
  candle.shadow.bias = -0.004; candle.shadow.normalBias = 0.02;
  g.add(candle);
  // The casebook, open, in a copperplate hand.
  const page = tex(512, 360, (c, w, h) => {
    c.fillStyle = '#cdbb94'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#3a2a1a'; c.font = 'italic 22px Georgia, serif';
    const lines = ['Henry Hall, keeper of the', 'Eddystone light, aged 94,', 'says the lead of the roof', 'ran down into his throat.', 'He died the twelfth day.', '', 'On opening the stomach', 'I found a flat oval piece', 'of lead, weighing', '7 oz 5 dr 18 gr.'];
    lines.forEach((l, k) => c.fillText(l, 24, 40 + k * 31));
  });
  const book = add(g, new THREE.BoxGeometry(0.8, 0.04, 0.55), new THREE.MeshPhysicalMaterial({ map: page, roughness: 0.8 }), [-0.25, 0.82, 0.05]);
  book.rotation.y = 0.12;
  add(g, new THREE.BoxGeometry(0.84, 0.025, 0.58), paint('#5a1e14', { rough: 0.6 }), [-0.25, 0.8, 0.05]).rotation.y = 0.12;
  add(g, new THREE.CylinderGeometry(0.05, 0.06, 0.08, 16), glass('#14181c', 0.05), [-0.85, 0.84, -0.3]);
  const quill = add(g, new THREE.ConeGeometry(0.03, 0.5, 8), new THREE.MeshPhysicalMaterial({ color: '#f4f0e6', roughness: 0.6, sheen: 1 }), [-0.82, 1.02, -0.3]);
  quill.rotation.z = 0.5;
  // The scales: a brass beam on a pillar, two pans; the lead on one, weights on the other.
  const scales = new THREE.Group();
  add(scales, new THREE.CylinderGeometry(0.12, 0.14, 0.04, 24), top, [0, 0, 0]);
  add(scales, new THREE.CylinderGeometry(0.015, 0.02, 0.45, 12), metal('#c9a04a', 0.2), [0, 0.24, 0]);
  add(scales, new THREE.BoxGeometry(0.6, 0.015, 0.02), metal('#c9a04a', 0.2), [0, 0.46, 0]);
  for (const sx of [-1, 1]) {
    add(scales, new THREE.CylinderGeometry(0.003, 0.003, 0.3, 4), metal('#c9a04a', 0.3), [sx * 0.29, 0.31, 0], false);
    add(scales, turned([[0, 0], [0.1, 0.01], [0.12, 0.035], [0.115, 0.04], [0.095, 0.02], [0, 0.012]], 24), metal('#c9a04a', 0.2), [sx * 0.29, 0.15, 0]);
  }
  // The lead: a dull, bumpy, flattened lump.
  const lumpGeo = new THREE.SphereGeometry(0.06, 32, 20);
  const lp = lumpGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) { const k = 1 + (noise(lp.getX(i) * 20 + 3, lp.getY(i) * 20 + lp.getZ(i) * 10, 3, 8) - 0.5) * 0.6; lp.setXYZ(i, lp.getX(i) * k * 1.4, lp.getY(i) * k * 0.5, lp.getZ(i) * k); }
  lumpGeo.computeVertexNormals();
  const lump = add(scales, lumpGeo, new THREE.MeshPhysicalMaterial({ color: '#8a8e96', metalness: 0.55, roughness: 0.42, clearcoat: 0.3 }), [-0.29, 0.19, 0]);
  for (let k = 0; k < 3; k++) add(scales, new THREE.CylinderGeometry(0.03 - k * 0.006, 0.03 - k * 0.006, 0.03, 16), metal('#c9a04a', 0.2), [0.29 + (k - 1) * 0.04, 0.175 + 0.015, (k % 2) * 0.03], false);
  scales.position.set(0.2, 0.8, -0.15);
  g.add(scales);
  return Object.assign(g, { lump, flame, candle, flicker(t) { const f = 1 + Math.sin(t * 17) * 0.08 + Math.sin(t * 7.3) * 0.06; flame.scale.set(0.05 * f, 0.1 * f, 1); candle.intensity = 6 * f; } });
}

/* ----------------------------------------------------------------- hoe --- */

/** Plymouth Hoe today: the grassy slope above the sea, paths, railings, benches, flagpole, Smeaton's Tower. */
export function buildHoe() {
  const g = new THREE.Group(), rand = rng(1882);
  g.position.copy(HOE);
  const grass = new THREE.MeshPhysicalMaterial({
    map: tex(512, 512, (c, w, h) => pixels(c, w, h, (u, v) => { const k = 0.85 + (noise(u, v, 6, 16) - 0.5) * 0.35 + (noise(u * 3, v * 3, 3, 32) - 0.5) * 0.15; return [86 * k, 150 * k, 58 * k]; }), { repeat: [40, 40] }),
    roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 48), 5, [40, 40]), normalScale: new THREE.Vector2(0.9, 0.9), sheen: 0.4, sheenColor: new THREE.Color('#c8f0a0'),
  });
  // The Hoe: a broad lawn on the cliff top, falling to limestone cliffs and the sea in front.
  const land = new THREE.PlaneGeometry(300, 200, 120, 80).rotateX(-Math.PI / 2);
  const lp = land.attributes.position;
  for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), z = lp.getZ(i); const edge = z > 30 ? -Math.min(30, (z - 30) * 1.4) : 0; lp.setY(i, 22 + z * -0.03 + edge + noise(x / 300 + 0.5, z / 200 + 0.5, 3, 6) * 1.2); }
  land.computeVertexNormals();
  add(g, land, grass, [0, 0, -40]);
  // Limestone cliffs where the lawn drops to the water.
  const cliff = new THREE.MeshPhysicalMaterial({ color: '#b8b2a4', roughness: 0.85, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 16) + Math.sin(v * 30) * 0.1, 6, [10, 2]), normalScale: new THREE.Vector2(1.4, 1.4) });
  add(g, new THREE.BoxGeometry(300, 24, 6), cliff, [0, 10, 33]).rotation.x = -0.25;
  // A wide gravel promenade and paths, with railings along the seaward edge.
  const gravel = new THREE.MeshPhysicalMaterial({ color: '#cfc6b2', roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 4, 64), 4, [30, 4]), normalScale: new THREE.Vector2(0.8, 0.8) });
  add(g, new THREE.BoxGeometry(300, 0.2, 6), gravel, [0, 22.15, -12]);
  add(g, new THREE.BoxGeometry(5, 0.2, 40), gravel, [-14, 22.25, -26]);
  for (let x = -60; x < 60; x += 1.6) add(g, new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), metal('#1e2a26', 0.4), [x, 22.6, -9], false);
  add(g, new THREE.BoxGeometry(120, 0.06, 0.06), metal('#1e2a26', 0.4), [0, 23.1, -9], false);
  for (const x of [-20, -8, 10, 24]) {
    const b = new THREE.Group();
    for (let k = 0; k < 3; k++) add(b, new THREE.BoxGeometry(1.6, 0.04, 0.1), wood('#7a5a3a', { coat: 0.3 }), [0, 0.45, -0.15 + k * 0.12]);
    for (let k = 0; k < 2; k++) add(b, new THREE.BoxGeometry(1.6, 0.1, 0.04), wood('#7a5a3a', { coat: 0.3 }), [0, 0.62 + k * 0.14, -0.22]);
    for (const sx of [-1, 1]) add(b, new THREE.BoxGeometry(0.06, 0.45, 0.45), metal('#1e2a26', 0.5), [sx * 0.7, 0.22, -0.05]);
    b.position.set(x, 22.25, -13.5);
    b.rotation.y = Math.PI;
    g.add(b);
  }
  // The tower itself, on its granite plinth, set back on the lawn.
  add(g, new THREE.CylinderGeometry(4.6, 5.0, 1.0, 48), paint('#a8a296', { rough: 0.85, coat: 0 }), [0, 22.5, -22]);
  const tower = buildSmeaton({ striped: true });
  tower.position.set(0, 23.0, -22);
  g.add(tower);
  // A flagpole with the Union Flag, trees at the back, Drake's Island out in the Sound.
  add(g, new THREE.CylinderGeometry(0.06, 0.09, 12, 10), paint('#f2f2ee', { rough: 0.4 }), [18, 28, -20]);
  const flagTex = tex(600, 300, (c, w, h) => {
    c.fillStyle = '#012169'; c.fillRect(0, 0, w, h);
    c.lineWidth = 60; c.strokeStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
    c.lineWidth = 20; c.strokeStyle = '#c8102e'; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(w / 2 - 50, 0, 100, h); c.fillRect(0, h / 2 - 50, w, 100);
    c.fillStyle = '#c8102e'; c.fillRect(w / 2 - 30, 0, 60, h); c.fillRect(0, h / 2 - 30, w, 60);
  });
  const flagGeo = new THREE.PlaneGeometry(3, 1.5, 16, 6);
  const flag = add(g, flagGeo, new THREE.MeshPhysicalMaterial({ map: flagTex, roughness: 0.8, side: THREE.DoubleSide, sheen: 0.4 }), [19.5, 33.2, -20], false);
  const leafMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.7, sheen: 0.6, sheenColor: new THREE.Color('#e0ffb8'), normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 9, [2, 2]), normalScale: new THREE.Vector2(1.4, 1.4) });
  const bark = new THREE.MeshPhysicalMaterial({ color: '#5a4636', roughness: 0.95 });
  const leaves = [];
  for (const [x, z, s] of [[-40, -70, 2], [-25, -78, 2.4], [30, -72, 2.2], [48, -66, 1.8], [-58, -60, 2]]) {
    add(g, new THREE.CylinderGeometry(0.3 * s, 0.45 * s, 4 * s, 10), bark, [x, 22 + 2 * s, z]);
    for (let k = 0; k < 40; k++) { const a = rand() * TAU, e = rand() * 1.3 - 0.3, r = (1.4 + rand() * 1.2) * s; leaves.push({ at: [x + Math.cos(a) * Math.cos(e) * r, 22 + 4.6 * s + Math.sin(e) * r * 0.8, z + Math.sin(a) * Math.cos(e) * r], size: (0.5 + rand() * 0.5) * s, colour: ['#3f7a33', '#4f8f3f', '#5a9a44', '#2f6a2b'][k % 4] }); }
  }
  scatter(g, new THREE.IcosahedronGeometry(1, 1), leafMat, leaves);
  const island = new THREE.SphereGeometry(1, 48, 16, 0, TAU, 0, Math.PI / 2);
  add(g, island, new THREE.MeshPhysicalMaterial({ color: '#3e5a32', roughness: 0.95, normalMap: normalMap(256, (u, v) => noise(u, v, 5, 32), 8, [6, 3]), normalScale: new THREE.Vector2(1.5, 1.5) }), [-60, -2, 260]).scale.set(70, 14, 40);
  return Object.assign(g, { tower, wave(t) { const p = flagGeo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 1.5; p.setZ(i, Math.sin(t * 6 - x * 3) * 0.12 * x / 3); } p.needsUpdate = true; } });
}

/* ------------------------------------------------------------- weather --- */

export function buildRain(count = 2000) {
  const geo = new THREE.BufferGeometry(), pos = new Float32Array(count * 6), rand = rng(12);
  const seeds = Array.from({ length: count }, () => [rand() * 60 - 30, rand() * 40, rand() * 60 - 30]);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#b8c4cc', transparent: true, opacity: 0.4, depthWrite: false }));
  return Object.assign(lines, {
    fall(t, cx, cz) {
      seeds.forEach(([x, y0, z], i) => { const y = 40 - ((y0 + t * 30) % 40); const X = cx + x + y * 0.4, Z = cz + z; pos.set([X, y, Z, X + 0.35, y + 1.0, Z], i * 6); });
      geo.attributes.position.needsUpdate = true;
    },
  });
}

/** Spray thrown up where waves hit: soft white sprites bursting from points. */
export function buildSpray(count = 160) {
  const g = new THREE.Group(), rand = rng(31);
  const map = once('spray', () => tex(64, 64, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,0.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); }));
  const items = Array.from({ length: count }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, color: '#f4f8fa' })); g.add(s); return { s, a: rand() * TAU, up: 0.6 + rand() * 0.8, out: 0.3 + rand() * 0.7, ph: rand() }; });
  return Object.assign(g, {
    /** Bursts at `at` (a Vector3) every `period` seconds, reaching `height`. */
    burst(t, at, { height = 14, spread = 8, period = 2.6, amount = 1 } = {}) {
      items.forEach(({ s, a, up, out, ph }) => {
        const life = ((t / period) + ph * 0.3) % 1;
        const tt = life * 1.6;
        s.position.set(at.x + Math.cos(a) * out * spread * tt, at.y + up * height * tt - 9 * tt * tt * (height / 14), at.z + Math.sin(a) * out * spread * tt * 0.6);
        s.material.opacity = Math.max(0, (1 - life) * 0.38 * amount) * (s.position.y > -0.5 ? 1 : 0);
        s.scale.setScalar(0.35 + life * 1.5);
      });
    },
  });
}

/** Fire on a roof: licking flame sprites, embers rising, and drops of molten lead falling (`drip`). */
export function buildFire() {
  const g = new THREE.Group(), rand = rng(1755);
  const map = once('fire', () => tex(64, 128, (c, w, h) => { const r = c.createRadialGradient(w / 2, h * 0.7, 2, w / 2, h * 0.6, w * 0.5); r.addColorStop(0, 'rgba(255,250,210,1)'); r.addColorStop(0.3, 'rgba(255,170,50,0.9)'); r.addColorStop(0.7, 'rgba(230,70,10,0.5)'); r.addColorStop(1, 'rgba(120,20,0,0)'); c.fillStyle = r; c.beginPath(); c.ellipse(w / 2, h * 0.6, w * 0.5, h * 0.45, 0, 0, TAU); c.fill(); }));
  const flames = Array.from({ length: 60 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(s); return { s, a: rand() * TAU, r: rand(), ph: rand(), sp: 0.8 + rand() * 0.8 }; });
  const embers = scatter(g, new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({ color: '#ffb050' }), Array.from({ length: 50 }, () => ({ at: [0, -99, 0] })), false);
  const drops = scatter(g, new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd070' }), Array.from({ length: 16 }, () => ({ at: [0, -99, 0] })), false);
  const light = new THREE.PointLight('#ff8a30', 0, 50, 1.4);
  g.add(light);
  const m4 = new THREE.Matrix4();
  return Object.assign(g, {
    burn(t, at, radius, amount) {
      g.visible = amount > 0;
      light.position.set(at.x, at.y + 1, at.z); light.intensity = amount * (60 + Math.sin(t * 20) * 12);
      flames.forEach(({ s, a, r, ph, sp }) => {
        const life = (t * sp + ph) % 1;
        s.position.set(at.x + Math.cos(a + t) * radius * r, at.y + life * 3 * amount, at.z + Math.sin(a + t) * radius * r);
        s.scale.set(1.2 * (1 - life * 0.6) * amount, 2.2 * (1 - life * 0.4) * amount, 1);
        s.material.opacity = (1 - life) * amount;
      });
      for (let k = 0; k < 50; k++) {
        const life = (t * 0.5 + k / 50) % 1, a = k * 2.4;
        m4.makeTranslation(at.x + Math.cos(a) * (radius + life * 3), at.y + life * 9, at.z + Math.sin(a) * (radius + life * 3));
        embers.setMatrixAt(k, amount > 0 ? m4 : m4.makeTranslation(0, -99, 0));
      }
      embers.instanceMatrix.needsUpdate = true;
    },
    /** Molten lead running off the roof's edge in drops, falling `fall` metres. */
    drip(t, at, radius, amount, fall = 3) {
      for (let k = 0; k < 16; k++) {
        const life = (t * 0.9 + k / 16) % 1, a = (k / 16) * TAU;
        m4.makeTranslation(at.x + Math.cos(a) * radius, at.y - life * fall, at.z + Math.sin(a) * radius);
        drops.setMatrixAt(k, amount > 0 ? m4 : m4.makeTranslation(0, -99, 0));
      }
      drops.instanceMatrix.needsUpdate = true;
    },
  });
}
