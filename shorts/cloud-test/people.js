/*
 * People by a Las Vegas pool and on a London street, built to read as real at 3-20 m: real proportions (1.6-1.88 m),
 * jointed limbs (shoulder > elbow > hand, hip > knee > foot) made of smooth tapered segments, a modelled torso with
 * shoulders and chest, a head with jaw, nose, ears, eyes, brows and real-looking hair, skin with a warm sheen, and
 * fabric with a weave. `swim: true` gives bare skin or a swimsuit top, swim shorts and bare feet in sandals; otherwise
 * a polo or T-shirt and trousers (staff), or a jacket (`short: false`, London).
 * Facing +z, feet at y 0. Joints: arms[] (shoulders), elbows[], hands[], legs[] (hips), knees[].
 * Poses: stand(), walk(t), point(p), lookUp(p), cheer(t), clap(t), hold(p), shrug(p), selfie(p, t), photo(p, t),
 * lie(y, p) (on the back, head to -z), read(p) (a newspaper up while lying), headHold(p, t) (hands on the head, hopping).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng } from './common3d.js';

const TAU = Math.PI * 2;
const SWIM = ['#b8232f', '#1d4e89', '#e08a3c', '#2a8f84', '#c95a3e', '#264653', '#e89a8a', '#151515', '#e9ede6', '#5b3a8a'];
const TEES = ['#f4f4f1', '#e9ece6', '#9cc6cc', '#d9b45a', '#cdd6d0', '#24345a', '#c4ccd0'];
const COATS = ['#1f2a3a', '#5a4030', '#2b2b2e', '#4d1f26', '#3c4a34', '#6a6a6a', '#a8875a', '#2f3f5a', '#16181c'];
const TROUSERS = ['#1d2330', '#2a2a2d', '#3b3f47', '#24324a', '#4a4036', '#c9bda4'];
const SKIN = ['#eac2a2', '#ddb08e', '#c68e6a', '#a06c4c', '#7a4f36', '#f0d0b8'];
const HAIR = ['#2a1d14', '#4d3422', '#1b1b1b', '#6e5034', '#b5ada0', '#7a4428', '#b8935a'];

/** A fine fabric weave (shared), as a bump map. */
const WEAVE = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 4) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(i, 0, 2, 128); g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, i, 128, 2); }
  for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.08)`; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.NoColorSpace; return t;
})();
const cloth = (c, rough = 0.9) => new THREE.MeshPhysicalMaterial({ color: c, roughness: rough, bumpMap: WEAVE, bumpScale: 0.6, sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.3), envMapIntensity: 0.35 });
const skin = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.52, sheen: 0.45, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ff9f86'), clearcoat: 0.08, clearcoatRoughness: 0.6, envMapIntensity: 0.4 });
const hairMat = (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.55, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.4), bumpMap: WEAVE, bumpScale: 1.2, envMapIntensity: 0.5 });

/** A smooth tapered limb segment hanging down from y 0: radius r0 at the top to r1 at the bottom, rounded ends. */
function seg(r0, r1, len, bulge = 0.08) {
  const pts = [];
  for (let i = 0; i <= 6; i++) { const a = (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r1 * Math.sin(a), -len - r1 * Math.cos(a) + r1 * 0.0)); }
  for (let i = 1; i < 8; i++) { const u = i / 8, r = r1 + (r0 - r1) * u + Math.sin(u * Math.PI) * bulge * r0; pts.push(new THREE.Vector2(r, -len + u * len)); }
  for (let i = 0; i <= 6; i++) { const a = Math.PI / 2 - (i / 6) * Math.PI / 2; pts.push(new THREE.Vector2(r0 * Math.sin(a), r0 * Math.cos(a))); }
  return new THREE.LatheGeometry(pts, 20);
}
const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m; };

/** A hand: palm, four fingers together, a thumb; hanging down (-y), palm facing the body (inward along x). */
function handGeo(side) {
  const palm = new THREE.SphereGeometry(1, 14, 10).scale(0.022, 0.048, 0.042).translate(0, -0.045, 0);
  const fingers = new THREE.CapsuleGeometry(0.019, 0.05, 4, 10).scale(1, 1, 1.9).translate(0, -0.11, 0.004);
  const thumb = new THREE.CapsuleGeometry(0.011, 0.03, 4, 8).rotateZ(side * 0.5).translate(side * -0.012, -0.06, 0.03);
  return mergeGeometries([palm, fingers, thumb].map((g) => g.toNonIndexed()));
}
/** A foot pointing +z from the ankle. */
const footGeo = () => new THREE.CapsuleGeometry(0.045, 0.16, 6, 12).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(0, -0.035, 0.06);

export function person(k, opts = {}) {
  const r = rng(k * 13 + 7), pick = (a) => a[(r() * a.length) | 0];
  const h = opts.height ?? 1.62 + r() * 0.26, s = h / 1.75;
  const female = opts.female ?? (r() < 0.45);
  const swim = !!opts.swim, bare = swim && !female && (opts.bare ?? r() < 0.6), jacket = opts.short === false;
  const skinM = skin(opts.skin ?? pick(SKIN)), hairM = hairMat(opts.hair ?? pick(HAIR));
  const topCol = opts.coat ?? (swim ? pick(SWIM) : jacket ? pick(COATS) : pick(TEES));
  const topM = bare ? skinM : cloth(topCol, 0.88), legM = cloth(opts.legs ?? (swim ? pick(SWIM) : pick(TROUSERS)), 0.9);
  const shoeM = new THREE.MeshPhysicalMaterial({ color: swim ? pick(SWIM) : '#1a1714', roughness: swim ? 0.7 : 0.4, clearcoat: swim ? 0 : 0.4 });
  const p = new THREE.Group(), body = new THREE.Group(); p.add(body); body.scale.setScalar(s);
  const wide = 0.92 + r() * 0.16, sh = female ? 0.18 : 0.2;

  // The torso: hips to shoulders, flattened front-to-back; deltoids; neck.
  const prof = female
    ? [[0, 0.86], [0.165, 0.88], [0.18, 0.95], [0.15, 1.08], [0.135, 1.13], [0.16, 1.26], [0.17, 1.33], [0.175, 1.41], [0.11, 1.48], [0, 1.5]]
    : [[0, 0.86], [0.155, 0.88], [0.165, 0.95], [0.15, 1.06], [0.15, 1.12], [0.175, 1.26], [0.19, 1.34], [0.195, 1.41], [0.12, 1.48], [0, 1.5]];
  const torsoGeo = new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a * wide, b)), 28);
  const shirtM = swim ? skinM : topM;
  const torso = mesh(body, torsoGeo, shirtM); torso.scale.z = 0.6;
  for (const sd of [-1, 1]) mesh(body, new THREE.SphereGeometry(0.056, 16, 12).scale(1, 0.9, 0.85), shirtM, sd * (sh - 0.012), 1.4, 0);
  mesh(body, seg(0.052, 0.058, 0.1, 0), skinM, 0, 1.58, 0.005);
  // Swimwear / shorts band at the hips; a bikini or swimsuit top when not bare.
  const band = mesh(body, new THREE.CylinderGeometry(0.168 * wide, 0.162 * wide, 0.14, 28), legM, 0, 0.92, 0); band.scale.z = 0.62;
  if (swim && !bare) { const one = female && r() < 0.5, top = mesh(body, new THREE.CylinderGeometry(0.176 * wide, 0.17 * wide, one ? 0.5 : female ? 0.12 : 0.3, 28), one ? legM : cloth(pick(SWIM), 0.7), 0, one ? 1.13 : female ? 1.28 : 1.25, 0); top.scale.z = 0.63; }
  if (!swim && !jacket) { const collar = mesh(body, new THREE.TorusGeometry(0.06, 0.014, 8, 20).rotateX(Math.PI / 2), topM, 0, 1.49, 0.005); collar.scale.z = 0.9; }

  // Legs: hip > knee; thighs in shorts/trousers, shins bare (swim) or covered; feet in sandals or shoes.
  const knees = [], legs = [-1, 1].map((sd) => {
    const hip = new THREE.Group(); hip.position.set(sd * 0.09 * wide, 0.9, 0); body.add(hip);
    mesh(hip, seg(0.085, 0.058, 0.42, 0.12), swim ? skinM : legM);
    if (swim) mesh(hip, seg(0.09, 0.08, 0.2, 0.02), legM, 0, 0, 0);
    const knee = new THREE.Group(); knee.position.set(0, -0.43, 0); hip.add(knee); knees.push(knee);
    mesh(knee, seg(0.056, 0.036, 0.4, 0.18), swim ? skinM : legM);
    const ankle = new THREE.Group(); ankle.position.set(0, -0.42, 0); knee.add(ankle);
    mesh(ankle, footGeo(), swim ? skinM : shoeM);
    if (swim) mesh(ankle, new THREE.BoxGeometry(0.1, 0.012, 0.26).translate(0, -0.06, 0.06), shoeM);
    return hip;
  });

  // Arms: shoulder > elbow > hand; short sleeves for tees, long for jackets.
  const elbows = [], hands = [], arms = [-1, 1].map((sd) => {
    const shoulder = new THREE.Group(); shoulder.position.set(sd * sh, 1.4, 0); body.add(shoulder);
    mesh(shoulder, seg(0.05, 0.04, 0.27, 0.12), skinM);
    if (!swim) mesh(shoulder, seg(0.062, 0.056, jacket ? 0.27 : 0.12, 0.05), topM);
    const elbow = new THREE.Group(); elbow.position.set(0, -0.285, 0); shoulder.add(elbow); elbows.push(elbow);
    mesh(elbow, seg(0.04, 0.03, 0.24, 0.15), jacket ? topM : skinM);
    const hand = new THREE.Group(); hand.position.set(0, -0.25, 0); elbow.add(hand); hands.push(hand);
    mesh(hand, handGeo(sd), skinM);
    return shoulder;
  });

  // The head: skull and jaw, nose, ears, eyes, brows, mouth; hair (short crop, or longer for women).
  const head = new THREE.Group(); head.position.set(0, 1.64, 0); body.add(head);
  mesh(head, new THREE.SphereGeometry(1, 28, 20).scale(0.082, 0.1, 0.094).translate(0, 0.045, -0.005), skinM);
  mesh(head, new THREE.SphereGeometry(1, 24, 16).scale(0.066, 0.06, 0.07).translate(0, -0.01, 0.022), skinM);
  mesh(head, new THREE.ConeGeometry(0.014, 0.04, 10).rotateX(Math.PI / 2 + 0.35).translate(0, 0.025, 0.098), skinM);
  for (const sd of [-1, 1]) {
    mesh(head, new THREE.SphereGeometry(1, 10, 8).scale(0.01, 0.022, 0.016), skinM, sd * 0.083, 0.035, -0.005);
    mesh(head, new THREE.SphereGeometry(0.0085, 10, 8), new THREE.MeshPhysicalMaterial({ color: '#241a14', roughness: 0.15, clearcoat: 1 }), sd * 0.031, 0.052, 0.083);
    mesh(head, new THREE.BoxGeometry(0.03, 0.006, 0.01).rotateZ(sd * -0.1), hairM, sd * 0.032, 0.07, 0.086);
  }
  mesh(head, new THREE.CapsuleGeometry(0.004, 0.022, 2, 6).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#9a5048', roughness: 0.6 }), 0, -0.005, 0.088);
  const longHair = opts.longHair ?? female;
  mesh(head, new THREE.SphereGeometry(1, 28, 18, 0, TAU, 0, Math.PI * 0.58).scale(0.088, 0.106, 0.1).rotateX(-0.28).translate(0, 0.05, -0.012), hairM);
  if (longHair) mesh(head, seg(0.085, 0.07, 0.2, 0.05).scale(1, 1, 0.75), hairM, 0, 0.03, -0.035);

  // Work and travel extras: hi-vis vest, hard hat, face mask, clipboard (left hand), wheeled suitcase (right hand).
  if (opts.vest) {
    const vestM = new THREE.MeshPhysicalMaterial({ color: '#d4e81a', roughness: 0.7, sheen: 0.4, sheenColor: new THREE.Color('#ffff99') });
    const vest = mesh(body, new THREE.LatheGeometry(prof.slice(1, 8).map(([a, b]) => new THREE.Vector2(a * wide + 0.012, b)), 28), vestM); vest.scale.z = 0.64;
    const stripM = new THREE.MeshStandardMaterial({ color: '#d8dde0', metalness: 0.6, roughness: 0.25 });
    for (const y of [1.0, 1.08]) { const st = mesh(body, new THREE.CylinderGeometry(0.165 * wide, 0.165 * wide, 0.025, 28, 1, true), stripM, 0, y, 0); st.scale.z = 0.66; }
  }
  if (opts.hardhat) { const hm = new THREE.MeshPhysicalMaterial({ color: opts.hardhat === true ? '#f2f2ee' : opts.hardhat, roughness: 0.3, clearcoat: 0.6 }); mesh(head, new THREE.SphereGeometry(0.11, 24, 12, 0, TAU, 0, Math.PI * 0.5).scale(1, 0.9, 1.08), hm, 0, 0.07, -0.005); mesh(head, new THREE.CylinderGeometry(0.125, 0.125, 0.01, 24).scale(1, 1, 1.15), hm, 0, 0.075, 0.012); }
  if (opts.mask) mesh(head, new THREE.SphereGeometry(1, 16, 10, -Math.PI / 2 - 0.9, 1.8, Math.PI * 0.42, Math.PI * 0.3).scale(0.074, 0.11, 0.097), new THREE.MeshStandardMaterial({ color: opts.mask === true ? '#cfe3ee' : opts.mask, roughness: 0.9, side: THREE.DoubleSide }), 0, 0.03, 0.01);
  const clipboard = new THREE.Group(); hands[0].add(clipboard); clipboard.position.set(0.02, -0.1, 0.06); clipboard.rotation.set(-1.2, 0, 0); clipboard.visible = !!opts.clipboard;
  mesh(clipboard, new THREE.BoxGeometry(0.23, 0.31, 0.008), new THREE.MeshStandardMaterial({ color: '#7a5a3a', roughness: 0.6 })); mesh(clipboard, new THREE.PlaneGeometry(0.2, 0.26), new THREE.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.9 }), 0, -0.01, 0.005);
  const suitcase = new THREE.Group(); suitcase.visible = !!opts.suitcase; p.add(suitcase); suitcase.position.set(0.32 * s, 0, -0.15);
  if (opts.suitcase) { const sc = new THREE.MeshPhysicalMaterial({ color: opts.suitcase === true ? '#2c3440' : opts.suitcase, roughness: 0.35, clearcoat: 0.5 }); mesh(suitcase, new THREE.BoxGeometry(0.4, 0.58, 0.24).translate(0, 0.35, 0), sc); for (const x of [-0.07, 0.07]) mesh(suitcase, new THREE.CylinderGeometry(0.008, 0.008, 0.45, 6), new THREE.MeshStandardMaterial({ color: '#9aa0a6', metalness: 0.8, roughness: 0.3 }), x, 0.86, -0.08); mesh(suitcase, new THREE.BoxGeometry(0.17, 0.02, 0.02), new THREE.MeshStandardMaterial({ color: '#222' }), 0, 1.08, -0.08); for (const x of [-0.16, 0.16]) mesh(suitcase, new THREE.CylinderGeometry(0.025, 0.025, 0.02, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#111' }), x, 0.03, -0.1); }

  // A phone (selfies), hidden until used.
  const phone = new THREE.Group(); hands[1].add(phone); phone.position.set(0, -0.08, 0.03); phone.visible = false;
  mesh(phone, new THREE.BoxGeometry(0.072, 0.15, 0.009), new THREE.MeshStandardMaterial({ color: '#111', roughness: 0.3 }));
  const flash = new THREE.PointLight('#ffffff', 0, 3, 2); flash.position.set(0, 0.05, 0.05); phone.add(flash);
  // A newspaper (for reading on a sunbed), held in both hands, hidden until used.
  const paper = new THREE.Group(); body.add(paper); paper.visible = false;
  { const pm = new THREE.MeshStandardMaterial({ map: opts.paperMap ?? null, color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }); const sheet = mesh(paper, new THREE.PlaneGeometry(0.6, 0.42, 10, 1), pm); const pos = sheet.geometry.attributes.position; for (let i = 0; i < pos.count; i++) pos.setZ(i, -Math.abs(pos.getX(i)) * 0.22); pos.needsUpdate = true; sheet.geometry.computeVertexNormals(); }

  const relax = () => { arms.forEach((a, i) => a.rotation.set(0.04, 0, (i ? -1 : 1) * 0.08)); elbows.forEach((e) => e.rotation.set(-0.18, 0, 0)); hands.forEach((hd) => hd.rotation.set(0, 0, 0)); };
  const pose = () => { legs.forEach((l) => l.rotation.set(0, 0, 0)); knees.forEach((kk) => kk.rotation.set(0, 0, 0)); relax(); head.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.rotation.set(0, 0, 0); phone.visible = false; flash.intensity = 0; paper.visible = false; };
  pose();
  return Object.assign(p, {
    body, head, arms, elbows, hands, legs, knees, phone, paper, clipboard, suitcase, height: h,
    /** Holding a clipboard up to read it (left arm). */
    inspect(p = 1) { arms[0].rotation.set(-0.5 * p, 0.3 * p, 0.1); elbows[0].rotation.set(-1.3 * p, 0, 0); head.rotation.x = 0.35 * p; },
    /** On the back at height y (a sunbed top), feet at the group's origin, head towards -z; p 0..1 from standing to lying. */
    lie(y = 0.42, p = 1) { pose(); body.rotation.x = -Math.PI / 2 * p; body.position.set(0, (y + 0.1) * p, 0); head.rotation.x = 0.3 * p; knees[0].rotation.x = 0.25 * p; legs[0].rotation.x = -0.12 * p; arms.forEach((a, i) => a.rotation.set(0, 0, (i ? -1 : 1) * 0.1)); elbows.forEach((e) => e.rotation.set(-0.1, 0, 0)); },
    /** Reading a newspaper held up over the chest while lying: upper arms along the body, forearms up. */
    read(p = 1) { arms.forEach((a, i) => a.rotation.set(-0.55 * p, (i ? 0.2 : -0.2) * p, (i ? -1 : 1) * 0.12)); elbows.forEach((e) => e.rotation.set(-1.45 * p, 0, 0)); paper.visible = p > 0.3; paper.position.set(0, 1.42, 0.42); paper.rotation.set(-0.15, 0, 0); head.rotation.x = 0.15; },
    /** Hands clamped on the head (elbows out), hopping. */
    headHold(p = 1, t = 0) { arms.forEach((a, i) => a.rotation.set(-0.35 * p, 0, (i ? 1 : -1) * 2.35 * p)); elbows.forEach((e, i) => e.rotation.set(0, 0, (i ? 1 : -1) * 2.0 * p)); const hop = Math.max(0, Math.sin(t * 13)); body.position.y = hop * 0.08 * p; knees.forEach((kk, i) => { kk.rotation.x = (0.3 + 0.3 * Math.sin(t * 13 + i * 3)) * p; }); legs.forEach((l, i) => { l.rotation.x = -(0.15 + 0.2 * Math.sin(t * 13 + i * 3)) * p; }); },
    stand() { pose(); },
    walk(t, a = 0.45) { pose(); const w = Math.sin(t * 7.5) * a; legs[0].rotation.x = w; legs[1].rotation.x = -w; knees[0].rotation.x = Math.max(0, -Math.sin(t * 7.5 - 0.8)) * a * 1.4; knees[1].rotation.x = Math.max(0, Math.sin(t * 7.5 - 0.8)) * a * 1.4; arms[0].rotation.x = -w * 0.7; arms[1].rotation.x = w * 0.7; elbows.forEach((e) => { e.rotation.x = -0.35; }); body.position.y = Math.abs(Math.cos(t * 7.5)) * 0.018; },
    point(p = 1) { arms[1].rotation.set(-2.3 * p, 0, -0.15 * p); elbows[1].rotation.x = -0.1 * p; head.rotation.x = -0.3 * p; },
    lookUp(p = 1) { head.rotation.x = -0.5 * p; },
    selfie(p = 1, t = 0) { arms[1].rotation.set(-1.9 * p, 0, -0.4 * p); elbows[1].rotation.x = -0.4 * p; phone.visible = p > 0.05; head.rotation.set(-0.15 * p, -0.25 * p, 0); flash.intensity = p > 0.5 && (Math.floor(t * 1.3 + k) % 3 === 0) && ((t * 1.3 + k) % 1 < 0.12) ? 3 : 0; },
    photo(p = 1) { arms.forEach((a, i) => a.rotation.set(-1.2 * p, (i ? 0.4 : -0.4) * p, 0)); elbows.forEach((e) => e.rotation.set(-0.9 * p, 0, 0)); phone.visible = p > 0.05; head.rotation.x = -0.1; },
    cheer(t = 0) { arms.forEach((a, i) => a.rotation.set(-2.9 + Math.sin(t * 6 + i) * 0.15, 0, (i ? -1 : 1) * 0.35)); elbows.forEach((e) => { e.rotation.x = -0.3; }); body.position.y = Math.max(0, Math.sin(t * 6 + k)) * 0.05; },
    clap(t = 0) { const c = Math.abs(Math.sin(t * 9 + k)); arms.forEach((a, i) => a.rotation.set(-0.9, (i ? 1 : -1) * (0.3 + 0.3 * c), 0)); elbows.forEach((e) => { e.rotation.x = -1.0; }); },
    hold(p = 1) { arms.forEach((a) => a.rotation.set(-2.8 * p, 0, 0)); },
    shrug(p = 1) { arms.forEach((a, i) => a.rotation.set(-0.2 * p, 0, (i ? -1 : 1) * 0.35 * p)); elbows.forEach((e, i) => e.rotation.set(-1.3 * p, (i ? 1 : -1) * 0.5 * p, 0)); head.rotation.z = 0.15 * p; },
  });
}

/** A crowd: n people placed by `place(i, rand)` -> {x, z, ry}. Returns the people with their spot. */
export function crowd(scene, n, place, seed = 1) {
  const rand = rng(seed), list = [];
  for (let i = 0; i < n; i++) { const spot = place(i, rand); const m = person(seed * 100 + i, spot.opts ?? {}); m.position.set(spot.x, 0, spot.z); m.rotation.y = spot.ry ?? 0; scene.add(m); list.push(Object.assign(spot, { m, i, r: rand() })); }
  return list;
}
