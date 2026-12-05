/*
 * CLOUD QUALITY TEST (5 Dec 2026): 9 s of the lottery shop, drawn with what a fast cloud Mac can afford:
 * 2x supersampling, true motion blur (5 sub-frames per frame), reflections taken from the real shop (a cube probe),
 * glossy floor, hand-held camera, slow-motion ticket throw, a burst of £ notes and paper, kinetic gold type.
 *   0-3   wide shop, push in to the till: CHECKING -> NOT A WINNER
 *   3-6   side of the bin, slow motion: the ticket is thrown in, paper puffs out
 *   6-9   whip-pan wide; notes burst, cash piles up, the counter runs to £12,000,000
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth, rng } from './common3d.js';
import { person } from './people.js';
import { SET, buildShop } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const DURATION = 9;
const O = SET.shop;

const { renderer, scene, camera, composer, light, bokeh } = createStage({
  fov: 50, tint: '#eef2f6', backdrop: ['#4f86d0', '#cfe0f0'], envIntensity: 0.9,
  hemi: ['#dfeaff', '#7a7466', 0.3], key: { color: '#fff1dc', intensity: 2.2, position: [10, 20, 14] }, shadow: 9,
  lens: { focus: 8, aperture: 0.00004, maxblur: 0.0016 }, bloom: null, ao: { radius: 0.5, thickness: 1.5, blend: 0.7 }, softShadows: true, shadowMap: 4096, ss: 2,
  film: { grain: 0.01, vignette: 0.22, aberration: 0.0008, warmth: 0.04, saturation: 1.08, contrast: 1.1 },
});
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.72;
camera.near = 0.05; camera.far = 200; camera.updateProjectionMatrix();
scene.add(light.target);
light.target.position.set(O + 0.5, 0.5, 0.5);
const hemi = scene.children.find((o) => o.isHemisphereLight);
for (const pass of composer.passes) if (pass._overrideVisibility) pass._overrideVisibility = function () {
  const cache = this._visibilityCache;
  this.scene.traverse((o) => { if (o.visible && (o.isPoints || o.isLine || o.isSprite || (o.isMesh && o.material.transparent && !o.material.depthWrite) || (o.isMesh && o.userData.noAO))) { o.visible = false; cache.push(o); } });
};

const world = new THREE.Group(); scene.add(world);
const shop = buildShop(world);
shop.lamps.forEach((l) => { l.intensity = 14; });

// A glossier floor: the checker tiles now mirror the shop.
shop.g.traverse((o) => { if (o.isMesh && o.material.map && o.geometry.parameters && o.geometry.parameters.width === 11 && o.geometry.parameters.height === 0.1) { o.material.roughness = 0.16; o.material.clearcoat = 1; o.material.clearcoatRoughness = 0.06; o.material.envMapIntensity = 1.2; } });

// Two coloured accent lights: teal from the left shelves, warm from the right, for depth and colour contrast.
const teal = new THREE.PointLight('#38d6c4', 9, 9, 2); teal.position.set(O - 3.6, 2.4, 0.5); scene.add(teal);
const warm = new THREE.PointLight('#ffb15c', 9, 9, 2); warm.position.set(O + 3.8, 2.2, 1.2); scene.add(warm);

const woman = person(11, { female: true, short: false, coat: '#6a8fa6', legs: '#2a2d36', hair: '#4d3422', height: 1.66 });
const shopkeeper = person(23, { female: false, short: true, coat: '#2f6f4e', legs: '#2a2d36', hair: '#2a1d14', height: 1.76 });
scene.add(woman, shopkeeper);

// Reflections from the real shop: a cube probe in the middle of the room, baked once into the environment.
let probed = false;
function probe() {
  if (probed) return; probed = true;
  const rt = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cc = new THREE.CubeCamera(0.05, 60, rt); cc.position.set(O + 0.3, 1.5, 1.8); scene.add(cc);
  woman.visible = shopkeeper.visible = false;
  cc.update(renderer, scene);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromCubemap(rt.texture).texture; pm.dispose(); scene.remove(cc);
  scene.environmentIntensity = 0.9;
}

/* ------------------------------------------------ paper scraps, notes, dust --- */

const mkParticles = (n, geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.castShadow = false; m.userData.noAO = true; scene.add(m); return m; };
const noteTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#4ca95c'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#e8ffe0'; g.lineWidth = 6; g.strokeRect(8, 8, 240, 112); g.fillStyle = '#e8ffe0'; g.font = `900 72px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('£50', 128, 66); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const NN = 90;
const notes = mkParticles(NN, new THREE.PlaneGeometry(0.2, 0.1), new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.55, side: THREE.DoubleSide }));
const NP = 70;
const paper = mkParticles(NP, new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshStandardMaterial({ color: '#f4efe0', roughness: 0.9, side: THREE.DoubleSide }));
const ND = 120;
const dust = mkParticles(ND, new THREE.SphereGeometry(0.008, 6, 6), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0.55, depthWrite: false }));
const r = rng(9);
const nd = Array.from({ length: NN }, () => ({ vx: (r() - 0.3) * 3.2, vy: 3.4 + r() * 3.4, vz: (r() - 0.5) * 3.2, sx: r() * 9, sy: r() * 9, w: 3 + r() * 9, d: r() * 0.35 }));
const pd = Array.from({ length: NP }, () => ({ vx: (r() - 0.5) * 2.6, vy: 1.6 + r() * 2.6, vz: (r() - 0.5) * 2.6, s: r() * 9, w: 3 + r() * 8 }));
const dd = Array.from({ length: ND }, () => ({ x: O - 4 + r() * 8, y: 0.4 + r() * 2.8, z: -2 + r() * 8, p: r() * 6, s: 0.05 + r() * 0.12 }));
const dm = new THREE.Object3D();
const BIN = V(O + 1.85, 0.8, -1.7);

/* ------------------------------------------------------- motion graphics --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
// Headline: letters drop in one by one.
const HEAD = 'A £12M ticket in the bin 🗑️';
const head = el({ left: '60px', right: '60px', top: '240px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', fontSize: '96px', lineHeight: '1.04', textTransform: 'uppercase', color: '#fff', webkitTextStroke: '0', whiteSpace: 'normal' });
const letters = [];
HEAD.split(' ').forEach((w, wi, arr) => {
  const word = document.createElement('span'); word.style.cssText = 'display:inline-block;white-space:nowrap;margin:0 .14em'; head.appendChild(word);
  [...w].forEach((ch) => { const s = document.createElement('span'); s.textContent = ch; s.style.cssText = 'display:inline-block;text-shadow:0 6px 0 #080b22,0 10px 24px rgba(0,0,0,.55);-webkit-text-stroke:10px #080b22;paint-order:stroke fill'; word.appendChild(s); letters.push(s); });
});
// The counter: gold type that flies in, ticks up to £12,000,000 and gets a moving shine.
const gold = el({ left: '0', right: '0', top: '1040px', textAlign: 'center', opacity: '0', fontFamily: FONT, fontWeight: '900', fontSize: '150px', letterSpacing: '-.01em', whiteSpace: 'nowrap' });
const goldTxt = el({ position: 'relative', display: 'inline-block', backgroundImage: 'linear-gradient(100deg,#8a5a00 0%,#ffd84a 22%,#fff6c2 34%,#ffd23f 46%,#b87800 70%,#ffd84a 100%)', backgroundSize: '240% 100%', webkitBackgroundClip: 'text', color: 'transparent', filter: 'drop-shadow(0 8px 0 #4a2f00) drop-shadow(0 18px 24px rgba(0,0,0,.55))' }, gold, '£0');
const sub = el({ left: '0', right: '0', top: '1230px', textAlign: 'center', opacity: '0', fontFamily: FONT, fontWeight: '800', fontSize: '54px', color: '#fff', textShadow: '0 0 2px #000,0 5px 0 #000,5px 0 0 #000,-5px 0 0 #000,0 -5px 0 #000', letterSpacing: '.12em' }, over, 'UNCLAIMED PRIZE');
// A ring that draws itself round the bin (SVG stroke).
const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('width', '1080'); svg.setAttribute('height', '1920'); svg.style.cssText = 'position:absolute;left:0;top:0;opacity:0';
const ring = document.createElementNS('http://www.w3.org/2000/svg', 'ellipse'); ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', '#ffd23f'); ring.setAttribute('stroke-width', '12'); ring.setAttribute('stroke-linecap', 'round'); ring.style.filter = 'drop-shadow(0 4px 0 rgba(0,0,0,.6))';
svg.appendChild(ring); over.appendChild(svg);
const toScreen = (v) => { const p = v.clone().project(camera); return [(p.x * 0.5 + 0.5) * 1080, (-p.y * 0.5 + 0.5) * 1920]; };
const back = (q) => (q <= 0 ? 0 : 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2);

/* -------------------------------------------------------------- camera --- */

const K = [
  // t, position, look-at, fov
  [0.0, V(O + 0.4, 1.5, 8.8), V(O - 0.2, 2.2, -1.0), 62],
  [1.6, V(O - 0.15, 1.75, 2.1), V(O - 0.55, 1.42, -0.7), 42],
  [3.0, V(O + 0.3, 1.8, 2.4), V(O - 0.2, 1.4, -0.9), 44],
  // whip to the bin side (a fast, blurred pan between 2.9 and 3.15)
  [3.15, V(O + 3.6, 1.9, 1.6), V(O + 1.0, 1.2, -1.2), 46],
  [4.6, V(O + 4.1, 1.5, 0.9), V(O + 1.8, 1.0, -1.7), 44],
  [6.0, V(O + 3.9, 1.3, 0.2), V(O + 1.85, 0.9, -1.7), 42],
  [6.2, V(O + 3.0, 3.0, 6.6), V(O + 1.7, 0.6, -1.4), 58],
  [9.0, V(O + 2.4, 3.3, 7.4), V(O + 1.7, 0.6, -1.4), 60],
];
function cam(t) {
  let n = 0; while (n + 1 < K.length - 1 && K[n + 1][0] <= t) n++;
  const a = K[n], b = K[Math.min(n + 1, K.length - 1)];
  const u = b[0] > a[0] ? clamp(prog(t, a[0], b[0])) : 1;
  // Quick moves ease hard (whips); slow moves drift with a gentle ease.
  const quick = b[0] - a[0] < 0.4, e = quick ? u * u * (3 - 2 * u) : 0.55 * u + 0.45 * smooth(u);
  return [a[1].clone().lerp(b[1], e), a[2].clone().lerp(b[2], e), lerp(a[3], b[3], e)];
}
const look = V(0, 0, 0);

/* -------------------------------------------------------------- render --- */

function render(t) {
  probe();
  t = clamp(t, 0, DURATION - 1e-4);
  /* camera, with a little hand-held drift */
  const [p, l, f] = cam(t);
  const sh = 0.0045 * (0.6 + 0.8 * (t > 2.9 && t < 3.3 ? 2 : 0));
  p.x += sh * (Math.sin(t * 2.1) + 0.6 * Math.sin(t * 5.3)); p.y += sh * (Math.sin(t * 1.7 + 1) + 0.5 * Math.sin(t * 4.6));
  l.x += sh * 0.5 * Math.sin(t * 2.9 + 2); l.y += sh * 0.5 * Math.sin(t * 2.3);
  camera.position.copy(p); look.copy(l); camera.lookAt(look); camera.fov = f;
  const dist = p.distanceTo(l); camera.updateProjectionMatrix();
  if (bokeh) bokeh.uniforms.focus.value = dist;
  light.shadow.camera.updateProjectionMatrix();

  /* the check */
  const lose = t >= 2.2;
  shop.setScreen(lose ? 'lose' : 'check', clamp(prog(t, 0.55, 2.15)));
  const tk = shop.ticket; tk.visible = false; tk.scale.setScalar(1.7);
  const T0 = 3.25, TD = 2.0; // the throw, in slow motion: 3.25 .. 5.25 (a flight that takes 0.62 s at full speed)
  if (t < T0) {
    tk.visible = true; tk.rotation.set(-Math.PI / 2 + 0.25, 0, Math.PI / 2);
    const slide = ease(t, 0.0, 0.7);
    if (t < 1.6) tk.position.set(O + lerp(0.1, -0.5, slide), 1.17 + 0.05 * (1 - slide), -0.5 - 0.25 * slide + 0.28 * (1 - slide));
    else tk.position.set(O - 0.34, 1.18, -0.54);
    if (t >= 2.3) { const g = ease(t, 2.3, T0 - 0.05); tk.position.lerp(V(O + 0.35, 1.22, -1.25), g); tk.rotation.set(lerp(-Math.PI / 2 + 0.25, -0.3, g), 0, lerp(Math.PI / 2, 0, g)); }
  } else if (t < T0 + TD) {
    tk.visible = true; const u = clamp(prog(t, T0, T0 + TD)), from = V(O + 0.35, 1.22, -1.25), to = V(O + 1.85, 0.85, -1.7);
    tk.position.lerpVectors(from, to, u); tk.position.y += Math.sin(u * Math.PI) * 0.55 - 0.3 * u * u; tk.rotation.set(-0.3 + u * 5.5, u * 3, u * 4);
    if (u >= 1) tk.visible = false;
  }
  const lid = ease(t, T0 - 0.3, T0 + 0.6) * (1 - ease(t, T0 + TD - 0.2, T0 + TD + 0.5)); shop.lidPivot.rotation.x = -2.3 * lid;

  /* cash piling up beside the bin, then the counter */
  const TP = [6.4, 7.9];
  shop.bd.forEach((b, n) => {
    const a = TP[0] + b.t0 * (TP[1] - TP[0]), q = clamp(prog(t, a, a + 0.3));
    dm.position.set(b.x, b.y + 0.5 * (1 - q), b.z); dm.rotation.set(0, b.rot, 0); dm.scale.setScalar(Math.max(0.0001, back(q))); dm.updateMatrix(); shop.bundles.setMatrixAt(n, dm.matrix);
  });
  shop.bundles.instanceMatrix.needsUpdate = true;

  /* particles */
  paper.visible = t > T0 + TD - 0.05 && t < 8.6;
  if (paper.visible) { const s = t - (T0 + TD - 0.05); pd.forEach((d, n) => { const y = BIN.y + d.vy * s * 0.5 - 2.4 * s * s * 0.5; dm.position.set(BIN.x + d.vx * s * 0.5, Math.max(0.03, y), BIN.z + d.vz * s * 0.5); dm.rotation.set(d.s + d.w * s, d.s * 2 + d.w * s * 0.7, 0); dm.scale.setScalar(y < 0.03 ? 1 : 1); dm.updateMatrix(); paper.setMatrixAt(n, dm.matrix); }); paper.instanceMatrix.needsUpdate = true; }
  notes.visible = t > 6.0;
  if (notes.visible) { nd.forEach((d, n) => { const s = Math.max(0, t - 6.3 - d.d); const y = 0.95 + d.vy * s - 4.4 * s * s; dm.position.set(BIN.x + d.vx * s * 0.6, Math.max(0.045 + (n % 5) * 0.004, y), BIN.z + d.vz * s * 0.6); const fly = y > 0.05; dm.rotation.set(fly ? d.sx + d.w * s : -Math.PI / 2, fly ? d.sy + d.w * s * 0.6 : d.sx, 0); dm.scale.setScalar(s <= 0 ? 0.0001 : 1); dm.updateMatrix(); notes.setMatrixAt(n, dm.matrix); }); notes.instanceMatrix.needsUpdate = true; }
  dd.forEach((d, n) => { dm.position.set(d.x + Math.sin(t * d.s * 3 + d.p) * 0.3, d.y + Math.sin(t * d.s * 2 + d.p * 2) * 0.15, d.z + Math.cos(t * d.s * 2 + d.p) * 0.3); dm.scale.setScalar(1); dm.rotation.set(0, 0, 0); dm.updateMatrix(); dust.setMatrixAt(n, dm.matrix); }); dust.instanceMatrix.needsUpdate = true;

  /* people */
  woman.visible = shopkeeper.visible = true;
  woman.stand(); woman.position.set(O - 1.45, 0, 0.35); woman.rotation.y = Math.PI - 0.5;
  shopkeeper.stand(); shopkeeper.position.set(O + 0.4, 0, -1.7); shopkeeper.rotation.y = 0.15;
  if (t > 2.2) shopkeeper.shrug(0.7); if (t >= T0 - 0.3 && t < T0 + 1.2) shopkeeper.point(0.8);
  if (t > 2.6) woman.headHold(0.2, t);

  /* motion graphics: headline letters (0 - 2.9) */
  letters.forEach((s, n) => { const q = clamp(prog(t, 0.1 + n * 0.035, 0.1 + n * 0.035 + 0.35)), out = clamp(prog(t, 2.5 + n * 0.012, 2.9)); const sc = back(q) * (1 - out); s.style.transform = `translateY(${(1 - q) * -120 + out * -60}px) rotate(${(1 - q) * (n % 2 ? 14 : -14)}deg) scale(${Math.max(0.001, sc)})`; s.style.opacity = String(Math.min(1, q * 3) * (1 - out)); s.style.filter = `blur(${(1 - q) * 14}px)`; });
  /* the ring round the bin (3.4 - 5.6) */
  const rq = clamp(prog(t, 3.3, 4.0)) * (1 - clamp(prog(t, 5.3, 5.7)));
  svg.style.opacity = rq > 0 ? '1' : '0';
  if (rq > 0) { const [bx, by] = toScreen(V(BIN.x, 0.55, BIN.z)); const rx = 190 + 30 * Math.sin(t * 5), ry = 300; ring.setAttribute('cx', bx); ring.setAttribute('cy', by); ring.setAttribute('rx', rx); ring.setAttribute('ry', ry); const len = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry))); ring.setAttribute('stroke-dasharray', String(len)); ring.setAttribute('stroke-dashoffset', String(len * (1 - clamp(prog(t, 3.3, 4.0))))); ring.setAttribute('transform', `rotate(-6 ${bx} ${by})`); }
  /* the gold counter (6.4 - 9) */
  const gq = clamp(prog(t, 6.45, 6.95)), run = ease(t, 6.7, 8.2);
  gold.style.opacity = gq > 0 ? '1' : '0';
  const gs = back(gq), v = Math.round(12000000 * run);
  goldTxt.textContent = `£${v.toLocaleString('en-GB')}`;
  goldTxt.style.transform = `scale(${Math.max(0.01, gs)}) rotate(${(1 - gq) * -8}deg)`; goldTxt.style.filter = `blur(${(1 - gq) * 10}px) drop-shadow(0 8px 0 #4a2f00) drop-shadow(0 18px 24px rgba(0,0,0,.55))`;
  goldTxt.style.backgroundPosition = `${((t * 90) % 240)}% 0`;
  const sq = clamp(prog(t, 7.9, 8.3)); sub.style.opacity = String(sq); sub.style.transform = `translateY(${(1 - sq) * 40}px) scale(${0.9 + 0.1 * sq})`;
  composer.render();
}

finish({ duration: DURATION, render, sounds: [], info: { cover: 8.4 }, loop: false, blur: { samples: 5, shutter: 0.5 } });
