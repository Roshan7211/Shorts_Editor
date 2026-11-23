/*
 * Larry: a brown-and-white tabby, on four legs, built from scratch to look like a real cat rather than a cartoon
 * (no licensed cat model was free to use). Brown mackerel stripes over the back and a tabby M on the brow; a white
 * chest, belly, muzzle and paws; green-gold eyes with slit pupils; soft fur made of shells (copies of each furry part
 * pushed out along its normals, with more and more of the strands cut away towards the tips).
 *
 * Built at cat size 1 (nose to rump about 1.1, ears about 1.0 up when standing) and scaled to the world by `size`.
 * He faces +z. The rig: torso, head (on the torso), four legs [front L, front R, back L, back R] each {hip, knee},
 * a tail of segments, eyelids, and a `mouth` to hang a mouse from.
 *   cat.pose(name, t)      'stand' | 'walk' | 'sit' | 'loaf' | 'sleep' (on his side) | 'sprawl' (on his back, legs up)
 *   cat.blend(a, b, p, t)  part way from pose a to pose b
 *   cat.look(yaw, pitch)   the head turns on top of the pose; cat.eyes(open) 0 shut .. 1 wide
 */
import * as THREE from 'three';
import { add, tex } from './real.js';

const BROWN = '#7a5a3c', DARK = '#2e2016', LIGHT = '#a88560', WHITE = '#f3efe6', PINK = '#e7a1a0', NOSE = '#c87a7a';

/* ------------------------------------------------------------------- fur --- */

let rnd = 7;
const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);

/**
 * Fur over `mesh`: `n` shells, the outermost `length` out along the normals. Each shell keeps only the strands that
 * reach it, so the coat thins to soft tips; inner shells are darker, as fur is in its own shadow.
 */
function fur(mesh, length, { n = 8, den = 140 } = {}) {
  for (let s = 1; s <= n; s++) {
    const layer = s / n;
    const m = mesh.material.clone();
    m.transparent = false; m.alphaTest = 0;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uOff = { value: length * layer }; sh.uniforms.uLayer = { value: layer * 0.9 }; sh.uniforms.uDen = { value: den };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uOff;\nvarying vec3 vFurP;')
        .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position) + normalize(objectNormal) * uOff;\nvFurP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLayer;\nuniform float uDen;\nvarying vec3 vFurP;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat strand = pow(fract(sin(dot(floor(vFurP * uDen), vec3(12.9898, 78.233, 37.719))) * 43758.5453), 0.6);\nif (strand < uLayer) discard;\ndiffuseColor.rgb *= mix(0.74, 1.05, uLayer);');
    };
    m.customProgramCacheKey = () => `fur${s}${n}${length}${den}`;
    const shell = new THREE.Mesh(mesh.geometry, m);
    shell.castShadow = false; shell.receiveShadow = true;
    mesh.add(shell);
  }
  return mesh;
}

/* --------------------------------------------------------------- the coat --- */

/** The body's coat, painted on a sphere turned so its poles are nose and tail: v runs along the spine, u round it
 * (u 0.75 the back, 0.25 the belly). Brown with dark mackerel bands over the back; white underneath and at the chest. */
function bodyCoat() {
  return tex(1024, 512, (g, w, h) => {
    g.fillStyle = BROWN; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 2600; k++) { g.fillStyle = rand() > 0.5 ? 'rgba(168,133,96,0.18)' : 'rgba(46,32,22,0.14)'; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 4 + rand() * 10); }
    // The dark line down the spine, and the bands off it, round the back towards the sides.
    g.fillStyle = 'rgba(40,28,18,0.75)'; g.fillRect(0.75 * w - 10, 0.08 * h, 20, 0.86 * h);
    for (let k = 0; k < 13; k++) {
      const y = (0.12 + k * 0.064) * h;
      for (const side of [-1, 1]) {
        g.save(); g.translate(0.75 * w, y); g.beginPath();
        for (let x = 0; x <= 0.23 * w; x += 6) { const yy = Math.sin(x * 0.02 + k) * 6 + x * 0.05; g.lineTo(side * x, yy); }
        g.lineWidth = 16 - k * 0.3; g.strokeStyle = 'rgba(40,28,18,0.7)'; g.stroke(); g.restore();
      }
    }
    // The white underneath, with a soft ragged edge; the white bib at the chest (the front, v near 0).
    const under = g.createLinearGradient(0, 0, w * 0.5, 0);
    for (const [x, a] of [[0, 1], [0.13, 1], [0.21, 0.0]]) under.addColorStop(x, `rgba(243,239,230,${a})`);
    g.fillStyle = under; g.fillRect(0, 0, w * 0.5, h);
    g.save(); g.translate(w * 0.5, 0); g.scale(-1, 1); g.fillStyle = under; g.fillRect(0, 0, w * 0.5, h); g.restore();
    const bib = g.createRadialGradient(0.25 * w, 0, 0, 0.25 * w, 0, 0.42 * h);
    bib.addColorStop(0, 'rgba(243,239,230,1)'); bib.addColorStop(0.75, 'rgba(243,239,230,0.95)'); bib.addColorStop(1, 'rgba(243,239,230,0)');
    g.fillStyle = bib; g.fillRect(0, 0, w * 0.6, 0.42 * h);
  });
}

/** The head's coat, on a sphere whose front pole is the face: brown with the tabby M on the brow and stripes on
 * the cheeks; white over the muzzle, chin and throat (u 0.25 is under the chin). */
function headCoat() {
  return tex(1024, 512, (g, w, h) => {
    g.fillStyle = BROWN; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 1500; k++) { g.fillStyle = rand() > 0.5 ? 'rgba(168,133,96,0.2)' : 'rgba(46,32,22,0.14)'; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 3 + rand() * 6); }
    const stroke = (pts, wd) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x * w, y * h) : g.moveTo(x * w, y * h))); g.lineWidth = wd; g.lineCap = 'round'; g.strokeStyle = 'rgba(38,26,16,0.85)'; g.stroke(); };
    // The M on the brow (up from the eyes towards the crown), then lines back over the head.
    stroke([[0.70, 0.36], [0.72, 0.22], [0.75, 0.30], [0.78, 0.22], [0.80, 0.36]], 9);
    for (const x of [0.71, 0.75, 0.79]) stroke([[x, 0.42], [x + (x - 0.75) * 0.3, 0.75]], 10);
    // Cheek stripes, out from the corners of the eyes.
    for (const side of [0.5, 1.0]) for (const k of [0, 1]) stroke([[side - 0.04 - k * 0.02, 0.24 + k * 0.08], [side - 0.08 - k * 0.02, 0.44 + k * 0.06]], 7);
    for (const side of [0.0, 0.5]) for (const k of [0, 1]) stroke([[side + 0.04 + k * 0.02, 0.24 + k * 0.08], [side + 0.08 + k * 0.02, 0.44 + k * 0.06]], 7);
    // White: the muzzle and chin (front and underneath), fading up into the cheeks.
    const wht = g.createRadialGradient(0.25 * w, 0.08 * h, 0, 0.25 * w, 0.08 * h, 0.2 * w);
    wht.addColorStop(0, 'rgba(243,239,230,1)'); wht.addColorStop(0.6, 'rgba(243,239,230,1)'); wht.addColorStop(1, 'rgba(243,239,230,0)');
    g.fillStyle = wht; g.fillRect(0, 0, w, h);
    // A white blaze up the nose between the eyes.
    const blaze = g.createLinearGradient(0, 0, 0, 0.2 * h); blaze.addColorStop(0, 'rgba(243,239,230,1)'); blaze.addColorStop(1, 'rgba(243,239,230,0)');
    g.fillStyle = blaze; g.fillRect(0.69 * w, 0, 0.12 * w, 0.2 * h);
  });
}

function eyeMap() {
  return tex(512, 256, (g, w, h) => {
    g.fillStyle = '#f2ead0'; g.fillRect(0, 0, w, h);
    const cx = 0.25 * w, cy = 0.5 * h;
    g.save(); g.translate(cx, cy); g.scale(1, 2);
    const iris = g.createRadialGradient(0, 0, 0, 0, 0, 0.13 * w);
    iris.addColorStop(0, '#d8c24a'); iris.addColorStop(0.55, '#a8b040'); iris.addColorStop(0.92, '#6a7a28'); iris.addColorStop(1, '#2a2a14');
    g.fillStyle = iris; g.beginPath(); g.arc(0, 0, 0.13 * w, 0, 7); g.fill();
    for (let k = 0; k < 60; k++) { const a = rand() * 7; g.strokeStyle = `rgba(${rand() > 0.5 ? '255,230,120' : '60,70,20'},0.25)`; g.beginPath(); g.moveTo(Math.cos(a) * 0.03 * w, Math.sin(a) * 0.03 * w); g.lineTo(Math.cos(a) * 0.12 * w, Math.sin(a) * 0.12 * w); g.stroke(); }
    g.restore();
    // The slit pupil, tall.
    g.fillStyle = '#060504'; g.beginPath(); g.ellipse(cx, cy, 0.022 * w, 0.2 * h, 0, 0, 7); g.fill();
  });
}

/* ---------------------------------------------------------------- the cat --- */

const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };
const limb = (r, len, seg = 14) => new THREE.CapsuleGeometry(r, len, 6, seg).translate(0, -len / 2, 0);

export function buildCat(size = 0.2) {
  const cat = new THREE.Group();
  const root = grp(cat); root.scale.setScalar(size);
  const furMat = (map) => new THREE.MeshPhysicalMaterial({ map, roughness: 0.85, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#c8a888') });
  const coat = furMat(bodyCoat()), face = furMat(headCoat());
  const brown = new THREE.MeshPhysicalMaterial({ color: BROWN, roughness: 0.85, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#c8a888') });
  const white = new THREE.MeshPhysicalMaterial({ color: WHITE, roughness: 0.85, sheen: 0.8, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') });
  const pink = new THREE.MeshPhysicalMaterial({ color: PINK, roughness: 0.6, sheen: 0.4 });
  // Fur needs a map for its strands' uv: the plain colours get a flat one.
  const flat = (c) => tex(8, 8, (g) => { g.fillStyle = c; g.fillRect(0, 0, 8, 8); });
  brown.map = flat(BROWN); brown.color.set('#ffffff'); white.map = flat(WHITE); white.color.set('#ffffff');

  /* torso: an egg along z, poles at chest and rump */
  const torso = grp(root, 0, 0.56, 0);
  const trunk = add(torso, new THREE.SphereGeometry(0.25, 48, 32).rotateX(Math.PI / 2), coat);
  trunk.scale.set(0.95, 0.92, 1.6);
  fur(trunk, 0.03);
  // The chest, a little fuller at the front, and the haunches at the back.
  const chest = add(torso, new THREE.SphereGeometry(0.19, 32, 24).rotateX(Math.PI / 2), coat, [0, -0.02, 0.22]); chest.scale.set(1, 1.05, 1.1); fur(chest, 0.028);
  for (const sx of [-1, 1]) { const hm = add(torso, new THREE.SphereGeometry(0.15, 32, 24).rotateX(Math.PI / 2), coat, [sx * 0.11, -0.04, -0.3]); hm.scale.set(0.9, 1.15, 1.25); fur(hm, 0.028); }

  /* head on a short neck */
  const neck = grp(torso, 0, 0.1, 0.34);
  const head = grp(neck, 0, 0.15, 0.1);
  const skull = add(head, new THREE.SphereGeometry(0.21, 48, 32).rotateX(Math.PI / 2), face);
  skull.scale.set(1.12, 0.95, 0.95); fur(skull, 0.02, { den: 170 });
  // The neck fur joining head to chest.
  const ruff = add(neck, new THREE.SphereGeometry(0.15, 32, 24).rotateX(Math.PI / 2), coat, [0, 0.03, 0.02]); ruff.scale.set(1, 1, 1.2); fur(ruff, 0.028);
  // Muzzle: two white whisker pads and a chin, the pink nose above.
  for (const sx of [-1, 1]) { const pad = add(head, new THREE.SphereGeometry(0.064, 24, 16), white, [sx * 0.05, -0.075, 0.165]); pad.scale.set(1, 0.85, 0.9); fur(pad, 0.01, { n: 5, den: 220 }); }
  add(head, new THREE.SphereGeometry(0.045, 16, 12), white, [0, -0.13, 0.15]).scale.set(1.1, 0.7, 1);
  const nose = add(head, new THREE.SphereGeometry(0.03, 16, 12), new THREE.MeshPhysicalMaterial({ color: NOSE, roughness: 0.35, clearcoat: 0.6 }), [0, -0.03, 0.212]);
  nose.scale.set(1.25, 0.7, 0.8);
  // Ears: tall, a little turned out, pink inside.
  for (const sx of [-1, 1]) {
    const ear = grp(head, sx * 0.12, 0.15, -0.02); ear.rotation.set(-0.15, sx * -0.35, sx * -0.38); ear.scale.setScalar(1.15);
    const outer = add(ear, new THREE.ConeGeometry(0.075, 0.15, 3, 1).rotateY(Math.PI / 6), brown, [0, 0.05, 0]); outer.scale.set(1, 1, 0.45); fur(outer, 0.01, { n: 4 });
    const inner = add(ear, new THREE.ConeGeometry(0.055, 0.115, 3, 1).rotateY(Math.PI / 6), pink, [0, 0.04, 0.018]); inner.scale.set(1, 1, 0.3);
  }
  // Eyes, with lids that close from above and below.
  const eyeMat = new THREE.MeshPhysicalMaterial({ map: eyeMap(), roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0 });
  const lids = [];
  for (const sx of [-1, 1]) {
    const socket = grp(head, sx * 0.085, 0.025, 0.162); socket.rotation.y = sx * 0.32;
    add(socket, new THREE.SphereGeometry(0.054, 32, 24), eyeMat).scale.set(1, 0.9, 1);
    for (const up of [1, -1]) {
      const lid = add(socket, new THREE.SphereGeometry(0.058, 24, 12, 0, Math.PI * 2, up > 0 ? 0 : Math.PI / 2, Math.PI / 2), brown);
      lid.userData.up = up; lids.push(lid);
    }
  }
  // Whiskers, fanned from the pads.
  const whisk = new THREE.MeshBasicMaterial({ color: '#f6f2ea' });
  for (const sx of [-1, 1]) for (let k = 0; k < 5; k++) {
    const w = grp(head, sx * 0.095, -0.08 + k * 0.006, 0.19);
    w.rotation.set(0, sx * (1.25 - k * 0.06), (k - 2) * 0.12 * sx);
    add(w, new THREE.CylinderGeometry(0.0016, 0.003, 0.26, 4).rotateZ(Math.PI / 2).translate(sx * 0.13, 0, 0), whisk, [0, 0, 0], false);
  }
  // Where a mouse hangs when he carries one.
  const mouth = grp(head, 0, -0.16, 0.18);

  /* legs: hip and knee; the front pair straight, the back pair with a hock; white socks and paws */
  const legSpec = [[-0.11, 0.35, 'f'], [0.11, 0.35, 'f'], [-0.12, -0.33, 'b'], [0.12, -0.33, 'b']];
  const legs = legSpec.map(([x, z, kind]) => {
    const hip = grp(torso, x, -0.08, z);
    const upper = add(hip, limb(kind === 'b' ? 0.085 : 0.066, 0.14), kind === 'b' ? coat : brown); fur(upper, 0.022, { n: 6 });
    const knee = grp(hip, 0, -0.18, 0);
    const lower = add(knee, limb(0.05, 0.15), white); fur(lower, 0.015, { n: 5 });
    const paw = add(knee, new THREE.SphereGeometry(0.064, 20, 14), white, [0, -0.2, 0.03]); paw.scale.set(1, 0.55, 1.35); fur(paw, 0.01, { n: 4 });
    return { hip, knee, kind };
  });

  /* tail: segments from the rump, thick at the root */
  const tail = [];
  let at = grp(torso, 0, 0.08, -0.44);
  for (let k = 0; k < 11; k++) {
    const seg = grp(at, 0, 0, k ? 0.075 : 0);
    const r = 0.048 - k * 0.0018;
    const m = add(seg, new THREE.CapsuleGeometry(r, 0.06, 4, 10).rotateX(Math.PI / 2).translate(0, 0, 0.0375), k > 8 ? new THREE.MeshPhysicalMaterial({ color: DARK, roughness: 0.85, sheen: 0.6, map: flat(DARK) }) : brown);
    m.scale.z = -1; fur(m, 0.022, { n: 5 });
    tail.push(seg); at = seg;
  }
  tail.forEach((s) => { s.position.z = s === tail[0] ? 0 : -0.075; });

  /* ------------------------------------------------------------- poses --- */
  // A pose: torso height and tilt, each leg's hip and knee, head tilt, tail lift and curl, eyes.
  const P = {
    stand: { y: 0.49, pitch: 0, roll: 0, legs: [[0, 0], [0, 0], [0.15, -0.3], [0.15, -0.3]], head: [0.05, 0], tail: [-0.5, 0.18, 0], eyes: 1 },
    sit: { y: 0.34, pitch: -0.72, roll: 0, legs: [[0.72, 0], [0.72, 0], [-0.75, 2.4], [-0.75, 2.4]], head: [0.6, 0], tail: [0.75, 0.32, 0.25], eyes: 1 },
    loaf: { y: 0.2, pitch: 0, roll: 0, legs: [[-1.35, 2.65], [-1.35, 2.65], [-1.2, -1.9], [-1.2, -1.9]], head: [0.08, 0], tail: [0.15, 0.1, 0.32], eyes: 1 },
    sleep: { y: 0.18, pitch: 0, roll: 1.42, legs: [[-0.75, 0.5], [-0.55, 0.4], [-0.25, -0.5], [-0.05, -0.4]], head: [0.35, -0.25], tail: [0.1, 0.05, 0.3], eyes: 0 },
    sprawl: { y: 0.2, pitch: 0, roll: 3.0, legs: [[-0.9, 0.9], [-1.1, 0.9], [0.3, -0.9], [0.1, -1.0]], head: [0.1, 0.4], tail: [0.1, 0.05, 0.1], eyes: 0 },
  };
  P.walk = P.stand;
  let lookYaw = 0, lookPitch = 0, eyesOpen = 1;

  function apply(p, t, walking) {
    torso.position.y = p.y; torso.rotation.set(p.pitch, 0, p.roll);
    legs.forEach((L, k) => {
      let [h, kn] = p.legs[k];
      if (walking) {
        // A walk: the diagonal pairs swing together, each foot lifting as it comes forward.
        const ph = t * Math.PI * 2 * 1.6 + (k === 0 || k === 3 ? 0 : Math.PI);
        h += 0.4 * Math.sin(ph);
        kn += (L.kind === 'f' ? 0.7 : -0.6) * Math.max(0, Math.cos(ph));
      }
      // In a sit the front legs stay straight down whatever the torso's tilt.
      L.hip.rotation.x = h; L.knee.rotation.x = kn;
    });
    if (walking) { torso.position.y += 0.012 * Math.abs(Math.sin(t * Math.PI * 2 * 1.6)); torso.rotation.z += 0.03 * Math.sin(t * Math.PI * 2 * 1.6); }
    neck.rotation.set(p.head[0] + lookPitch, lookYaw * 0.4, p.head[1]);
    head.rotation.set(lookPitch * 0.4, lookYaw * 0.6, 0);
    // The tail: lifted at the root, then curling, with a slow sway along it.
    const [lift, curl, side] = p.tail;
    tail.forEach((s, k) => {
      s.rotation.x = k ? curl * 0.6 : -lift;
      s.rotation.y = (k ? side * 0.9 : 0) + 0.12 * Math.sin(t * 1.7 - k * 0.5);
    });
    const open = Math.min(p.eyes, eyesOpen);
    lids.forEach((l) => { l.rotation.x = l.userData.up * -1.15 * open; });
  }
  const mix = (a, b, p) => {
    const L = (x, y) => x + (y - x) * p;
    return { y: L(a.y, b.y), pitch: L(a.pitch, b.pitch), roll: L(a.roll, b.roll), legs: a.legs.map((l, k) => [L(l[0], b.legs[k][0]), L(l[1], b.legs[k][1])]), head: [L(a.head[0], b.head[0]), L(a.head[1], b.head[1])], tail: a.tail.map((x, k) => L(x, b.tail[k])), eyes: L(a.eyes, b.eyes) };
  };

  // The last pose asked for, applied again whenever the look or the eyes change after it.
  let last = () => {};
  cat.pose = (name, t = 0) => { last = () => apply(P[name], t, name === 'walk'); last(); return cat; };
  cat.blend = (a, b, p, t = 0) => { last = () => apply(mix(P[a], P[b], p), t, false); last(); return cat; };
  cat.look = (yaw = 0, pitch = 0) => { lookYaw = yaw; lookPitch = pitch; last(); return cat; };
  cat.eyes = (open = 1) => { eyesOpen = open; last(); return cat; };
  /** A slow blink now and then, as cats do when they are content. */
  cat.blink = (t, every = 3.1) => { const f = (t % every) / every; eyesOpen = f > 0.94 ? 0.1 : 1; last(); return cat; };
  Object.assign(cat, { root, torso, head, neck, legs, tail, mouth, size });
  cat.pose('stand');
  cat.traverse((o) => { if (o.isMesh && o.material.alphaTest === 0 && o.parent.isMesh) o.castShadow = false; });
  return cat;
}

/* ------------------------------------------------------------ the rodents --- */

/** A mouse (grey-brown, `big` false) or a rat (bigger, darker, a long scaly tail). Faces +z; `run(t)` scurries. */
export function buildRodent(big = false) {
  const r = new THREE.Group();
  const s = grp(r); s.scale.setScalar(big ? 0.075 : 0.04);
  const furC = big ? '#5a4c40' : '#8a7c70';
  const m = new THREE.MeshPhysicalMaterial({ color: furC, roughness: 0.85, sheen: 0.7, sheenColor: new THREE.Color('#d8c8b8'), map: tex(8, 8, (g) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, 8); }) });
  const body = add(s, new THREE.SphereGeometry(0.5, 32, 20).rotateX(Math.PI / 2), m, [0, 0.42, 0]); body.scale.set(0.82, 0.78, 1.25); fur(body, 0.06, { n: 5, den: 40 });
  const head = grp(s, 0, 0.5, 0.58);
  const snout = add(head, new THREE.ConeGeometry(0.3, 0.6, 20).rotateX(Math.PI / 2), m, [0, 0, 0.12]); fur(snout, 0.04, { n: 4, den: 40 });
  add(head, new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#d88a8a', roughness: 0.4 }), [0, 0, 0.43]);
  const eye = new THREE.MeshPhysicalMaterial({ color: '#050505', roughness: 0.05, clearcoat: 1 });
  for (const sx of [-1, 1]) {
    add(head, new THREE.SphereGeometry(0.07, 12, 10), eye, [sx * 0.17, 0.1, 0.06]);
    const ear = add(head, new THREE.SphereGeometry(big ? 0.15 : 0.2, 16, 12), new THREE.MeshPhysicalMaterial({ color: '#d8a0a0', roughness: 0.6, side: THREE.DoubleSide }), [sx * 0.22, 0.28, -0.08]);
    ear.scale.set(1, 1, 0.25); ear.rotation.y = sx * 0.4;
  }
  const feet = [[-0.25, 0.35], [0.25, 0.35], [-0.25, -0.35], [0.25, -0.35]].map(([x, z]) => add(s, new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#d8b0a8', roughness: 0.6 }), [x, 0.06, z]));
  const tailC = new THREE.CatmullRomCurve3([[0, 0.35, -0.6], [0, 0.2, -1.0], [0.15, 0.1, -1.5], [0.05, 0.05, -2.0]].map((p) => new THREE.Vector3(...p)));
  add(s, new THREE.TubeGeometry(tailC, 24, big ? 0.05 : 0.035, 6), new THREE.MeshPhysicalMaterial({ color: '#c89a92', roughness: 0.5 }));
  r.run = (t) => { s.position.y = Math.abs(Math.sin(t * 40)) * 0.006; feet.forEach((f, k) => { f.position.z = (k < 2 ? 0.35 : -0.35) + 0.15 * Math.sin(t * 40 + k * 1.6); }); };
  r.head = head;
  return r;
}
