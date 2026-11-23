/*
 * "The fox at the top of the Shard": while the Shard was still being built, a fox lived on its 72nd floor for nearly
 * two weeks, living off the builders' scraps; nicknamed Romeo; pest control took him to an animal rescue centre and
 * he was let go in Bermondsey; today there's a toy Romeo in the gift shop.
 * Planned as a UK viewer would want to see it (Roshan, 17 Nov 2026): frame 0 rising up the glass to a builder who
 * has seen something; the tower top and London below; the reveal of a fox eating a sandwich; a dizzy race up 72
 * floors of stairs; a fox looking out over Tower Bridge while the days tick by; a "ROMEO" sign; the lift doors and
 * pest control; a fox peeking out of a carrier; let go on a Bermondsey street with the Shard at its end; a shelf of
 * toy Romeos; back to him at the top. Golden afternoon, no bloom, colour-checked.
 */
import * as THREE from 'three';
import { createStage, finish } from './stage.js';
import { clamp, prog, smooth } from './common3d.js';
import { timeline } from './narration.js';
import { followButton, LENGTH as FOLLOW_LENGTH } from './follow.js';
import { makeSky } from './real.js';
import { LINES } from './script.js';
import { VOICE } from './voice.js';
import { buildFarmer } from './person.js';
import { BERM, CORE, FLOOR_H, SHOP, STAIRS_AT, TOP, TOWER_BRIDGE, VET, buildVet, buildCarrier, buildCrane, buildFox, buildLondon, buildProps, buildShard, buildShop, buildStairwell, buildStreet, corner, stairPoint, std } from './world.js';

const lerp = (a, b, p) => a + (b - a) * p;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pop = (t, a, d = 0.2) => { const p = clamp(prog(t, a, a + d)); return p <= 0 ? 0 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2; };
const ease = (t, a, b) => smooth(clamp(prog(t, a, b)));
const easeOut = (p) => 1 - (1 - clamp(p)) ** 3;

/* -------------------------------------------------------------- the timing --- */

const clock = timeline(VOICE, { lead: 0.0, gap: 0.2, pauses: { 2: 0.45, 3: 0.2, 5: 0.5, 6: 0.25, 8: 0.3 } });
const { starts, C, E } = clock;
const LAST = LINES.length - 1;
const END = E(LAST) + 0.5;
const DURATION = Math.ceil((END + FOLLOW_LENGTH + 0.4) * 30) / 30;
const BEATS = [];
LINES.forEach((line, i) => line.forEach((_, k) => BEATS.push({ i, k, a: i + k ? C(i, k) - 0.05 : 0 })));
BEATS.forEach((b, n) => { b.b = n + 1 < BEATS.length ? BEATS[n + 1].a : END; });
const beatIndex = (t) => { let n = 0; while (n + 1 < BEATS.length && BEATS[n + 1].a <= t) n++; return n; };
const at = (i, k = 0) => (i + k ? C(i, k) - 0.05 : 0);
const endOf = (i, k = 0) => { const n = BEATS.findIndex((b) => b.i === i && b.k === k); return BEATS[n].b; };

/* --------------------------------------------------------------- the stage --- */

const { renderer, scene, camera, composer, light } = createStage({
  fov: 46, tint: '#f3efe6', backdrop: ['#4f8fdf', '#8dbcef'], envIntensity: 0.6,
  hemi: ['#fff1dc', '#5a5a48', 0.22], key: { color: '#ffd9a6', intensity: 3.4, position: [-30, 30, 30] }, shadow: 60,
  lens: null, bloom: null, ao: null, softShadows: true, shadowMap: 4096,
  film: { grain: 0.01, vignette: 0.2, aberration: 0, warmth: 0.08, saturation: 1.3, contrast: 1.26 },
});
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.66;
scene.add(light.target);
// A low golden sun in the south-west: views north and north-east over the river are lit from behind and to the left.
const sky = makeSky(renderer, { elevation: 26, azimuth: 310, turbidity: 1.2, rayleigh: 2.4, mie: 0.001, cover: 0.12, cloudTint: '#ffffff', seed: 72 });
scene.background = sky.background; scene.environment = sky.environment; scene.environmentIntensity = 0.3;
scene.fog = new THREE.Fog('#8fb0d6', 2600, 9500);
const SUN = sky.sun.clone().normalize();
light.shadow.bias = -0.0003; light.shadow.normalBias = 0.04;
camera.far = 14000;

/* ---------------------------------------------------------------- the world --- */

const london = buildLondon(); scene.add(london);
const shard = buildShard(); scene.add(shard);
const crane = buildCrane(); crane.turn.rotation.y = -0.6; scene.add(crane);
scene.add(buildStairwell());
scene.add(buildStreet());
scene.add(buildVet());
const shop = buildShop(() => { const p = buildFox({ plush: true }); p.scale.setScalar(0.42); p.sit(1); p.look(0, 0.05); return p; }); scene.add(shop);
const props = buildProps(); props.position.set(1.5, TOP, -6.2); scene.add(props);
// The ROMEO sign, taped to a sunlit steel column with London behind.
const sign = props.sign; scene.add(sign); { const col = corner(5, TOP).multiplyScalar(0.86); sign.position.set(col.x, TOP + 1.6, col.z + 0.19); sign.rotation.y = 0; }

/* ------------------------------------------------------------ the characters --- */

const fox = buildFox(); scene.add(fox);
const foxC = buildFox(); foxC.scale.setScalar(0.66);
const carrier = buildCarrier(); carrier.scale.setScalar(1.35); carrier.slot.add(foxC); scene.add(carrier);

function builder(vest, skin, hair) {
  const m = buildFarmer({ cap: false, moustache: false, shirt: vest, check: vest, trousers: '#2f343c', boots: '#3a2a1c', hair, skin });
  const hat = new THREE.Group(); hat.position.set(0, 0.215, 0.012); m.head.add(hat);
  const hatM = new THREE.MeshPhysicalMaterial({ color: '#f6f6f2', roughness: 0.35, clearcoat: 0.4 });
  hat.add(new THREE.Mesh(new THREE.SphereGeometry(0.138, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), hatM)); hat.children[0].scale.set(1, 0.85, 1.1);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.165, 0.016, 28), hatM); brim.scale.set(1, 1, 1.15); brim.position.z = 0.015; hat.add(brim);
  const band = new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.3, metalness: 0.6 });
  for (const y of [0.17, 0.3]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.032, 0.285), band); b.position.set(0, y, 0.0); m.body.add(b); }
  m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return m;
}
const b1 = builder('#f4e01c', '#e8b48f', '#3a2a1c'); scene.add(b1);
const b2 = builder('#ff8a1e', '#9b6845', '#1b1b1b'); scene.add(b2);
// The vet in blue scrubs, a stethoscope round the neck.
const vet = buildFarmer({ cap: false, moustache: false, shirt: '#3a7bd5', check: '#3a7bd5', trousers: '#3a7bd5', boots: '#f2f2f2', hair: '#c8a050', skin: '#f1c7a0' }); scene.add(vet);
{
  const tubeM = new THREE.MeshStandardMaterial({ color: '#2b2f35', roughness: 0.4 });
  const curve = new THREE.CatmullRomCurve3([V(-0.06, 0.26, 0.15), V(-0.1, 0.44, 0.11), V(-0.07, 0.56, 0.0), V(0, 0.585, -0.06), V(0.07, 0.56, 0.0), V(0.1, 0.44, 0.11), V(0.06, 0.26, 0.15)]);
  vet.body.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.011, 6), tubeM));
  vet.body.traverse((o) => { if (o.isMesh && o.geometry.type === 'TorusGeometry' && o.geometry.parameters.radius === 0.19) o.visible = false; });   // no belt over scrubs
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.012, 16), new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: 0.9, roughness: 0.25 })); disc.position.set(0, -0.08, 0.03); vet.arms[0].hand.add(disc);
}
const officer = buildFarmer({ cap: false, moustache: false, shirt: '#3c6e47', check: '#3c6e47', trousers: '#3c6e47', boots: '#1f1f1f', hair: '#5a3a22', skin: '#f1c7a0' }); scene.add(officer);

// Where things happen on the top floor.
const nEdge = (k) => { const a = corner(k, TOP), b = corner(k + 1, TOP), mid = a.clone().lerp(b, 0.5).multiplyScalar(0.985), d = b.clone().sub(a), n = V(d.z, 0, -d.x).normalize(); return { mid, n }; };
const NE = nEdge(6);
const FOX_EDGE = NE.mid.clone().addScaledVector(NE.n, -0.45).setY(TOP);
// He sits looking out towards Tower Bridge; the camera sits right behind him.
const VIEW = TOWER_BRIDGE.clone().sub(FOX_EDGE).setY(0).normalize(), EDGE_YAW = Math.atan2(VIEW.x, VIEW.z);
const B2_BG = V(5.3, TOP, -2.2);
// The builder's mug of tea: in his hand, then dropped when he sees the fox.
const mug = new THREE.Group(); scene.add(mug);
{
  const white = new THREE.MeshStandardMaterial({ color: '#f4f2ec', roughness: 0.35 });
  const m1 = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.1, 18), white); m1.castShadow = true; mug.add(m1);
  const h1 = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12), white); h1.position.x = 0.045; mug.add(h1);
  const tea = new THREE.Mesh(new THREE.CircleGeometry(0.037, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.2 })); tea.position.y = 0.04; mug.add(tea);
}
const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7a4e2c', roughness: 0.15, transparent: true, opacity: 0.85 })); scene.add(puddle);
const HIDE = V(-0.45, TOP, -6.3), ROUND = [V(-0.45, TOP, -7.5), V(1.45, TOP, -7.5)];
const FOX_LUNCH = V(1.78, TOP, -6.62), FOX_TRAY = V(2.05, TOP, -6.12);
const B1_AT = V(-1.5, TOP, -7.2), B2_AT = V(-2.0, TOP, -6.35), DOOR = V(CORE.doorX, TOP, -CORE.d / 2), DOWN = V(3.2, TOP, -7.3);
// Where the mug falls from: his left hand, in the rest pose he's in when he drops it.
b1.position.copy(B1_AT); b1.rotation.y = 1.8; b1.rest(); b1.updateMatrixWorld(true);
const MUG0 = b1.arms[1].hand.getWorldPosition(V(0, 0, 0)).add(V(0, -0.06, 0));
// The release: the carrier on the east pavement, the fox trotting north towards the tower.
const REL = BERM.clone().add(V(5.7, 0.25, 40));

/* --------------------------------------------------------------- the events --- */

const T = {
  rise1: at(0) + 2.4, drop: at(0) + 2.3, reveal: at(2, 1) + 0.05, stairs: at(3, 2), days0: at(4) + 0.3, days1: endOf(4) - 0.2,
  sign: at(5) + 0.4, name: at(5, 1) + 0.05, doors: at(6) + 0.25, walkOut: at(6) + 0.7, open: at(7, 1) + 0.15, out: at(7, 1) + 0.55,
};

/* -------------------------------------------------------------- the camera --- */

const P = (px, py, pz, lx, ly, lz, fov = 46) => [V(px, py, pz), V(lx, ly, lz), fov];
function pose(t, n) {
  const { i, k, a, b } = BEATS[n], u = clamp(prog(t, a, b));
  switch (`${i},${k}`) {
    case '0,0': {
      // Frame 0: the whole glass tower from over the Thames in golden light; then a rush up to a builder frozen at the top.
      const x = clamp(prog(t, 0, T.rise1 + 0.3)), e = 0.08 * x + 0.92 * (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2), w = ease(t, T.rise1 - 0.5, T.rise1 + 0.3);
      const p = V(-260, 25, -450).lerp(V(-0.15, TOP + 1.5, -9.25), e), l = V(0, 159, 0).lerp(V(0, TOP + 8, -2), ease(t, 0.5, 1.6)).lerp(V(-1.45, TOP + 1.6, -7.25), w);
      p.y = lerp(25, TOP + 1.5, 1 - (1 - x) ** 2.4) + 9 * Math.sin(Math.PI * clamp((x - 0.55) / 0.45)) ** 2;   // climb first, then come in over the netting
      return P(p.x, p.y, p.z, l.x, l.y, l.z, lerp(50, 40, w));
    }
    // The tower top: the open floors, the core and the crane; then right out to London.
    case '1,0': { const th = -2.05 + 0.3 * u; return P(Math.cos(th) * 46, TOP - 16 + 3 * u, Math.sin(th) * 46, 0, TOP + 20, 0, 52); }   // looking up at the open floors, the core and the crane
    case '1,1': return P(-430 + 40 * u, 340 - 20 * u, 560 - 30 * u, 260, 70, -420, 46);
    // The lunchbox and crumbs... and then the fox.
    case '2,0': return P(3.3 - 0.4 * u, TOP + 0.82, -4.6 - 0.2 * u, 1.3, TOP + 0.4, -6.6, 40);
    case '2,1': return P(2.9 + 0.3 * u, TOP + 0.6, -5.05, FOX_LUNCH.x, TOP + 0.38, FOX_LUNCH.z + 0.05, 36);
    // The builder, baffled, the fox chewing in front of him.
    case '3,0': return P(3.6 - 0.4 * u, TOP + 1.1, -5.4, -0.6, TOP + 1.1, -7.1, 42);
    // The stairs: from the bottom of the well looking up; then from the top, him racing up the last floors.
    case '3,1': return P(STAIRS_AT.x - 2.8, STAIRS_AT.y + 0.45 + 0.1 * u, STAIRS_AT.z + 1.7, STAIRS_AT.x + 0.6, STAIRS_AT.y + 0.85 + 0.4 * u, STAIRS_AT.z + 1.55, 60);
    case '3,2': { const top = STAIRS_AT.y + 72 * FLOOR_H; return P(STAIRS_AT.x + 0.25, top + 6 - 0.6 * u, STAIRS_AT.z + 0.15, STAIRS_AT.x - 0.05, top - 40, STAIRS_AT.z, 75); }
    // The best view in London: behind him at the edge, Tower Bridge and the river ahead.
    case '4,0': { const c = FOX_EDGE, d = 2.4 - 0.6 * u; return P(c.x - VIEW.x * d, TOP + 1.75, c.z - VIEW.z * d, TOWER_BRIDGE.x, -150, TOWER_BRIDGE.z, 40); }
    // The ROMEO sign going up; his face.
    case '5,0': return P(-1.2 + 0.1 * u, TOP + 1.7, -4.25 - 0.25 * u, -2.6, TOP + 1.35, -7.0, 60);   // the sign on its column, London behind
    case '5,1': return P(FOX_TRAY.x + 0.6, TOP + 0.5, FOX_TRAY.z + 1.55 - 0.15 * u, FOX_TRAY.x + 0.02, TOP + 0.47, FOX_TRAY.z + 0.33, 34);
    // The lift doors, from just behind him; the carrier; carried off.
    case '6,0': { const d = DOOR.clone().sub(FOX_TRAY).setY(0).normalize(), sd = V(-d.z, 0, d.x); const c = FOX_TRAY.clone().addScaledVector(d, -1.25 + 0.3 * u).addScaledVector(sd, -0.4); return P(c.x, TOP + 0.85, c.z, DOOR.x, TOP + 1.05, DOOR.z, 46); }   // over his shoulder, the lift doors opening
    case '6,1': return P(DOWN.x + 0.3, TOP + 0.8, DOWN.z + 1.95 - 0.2 * u, DOWN.x, TOP + 0.4, DOWN.z, 36);   // from the core side, London behind
    case '6,2': { const o = officer.position; return P(o.x - 1.9, TOP + 1.5, Math.min(o.z + 2.7, -4.35), o.x + 0.1, TOP + 0.85, o.z - 1.0, 50); }   // side-on, London behind him
    // The vet; then Bermondsey: the carrier opening on the pavement, him trotting off towards the tower.
    case '7,0': return P(VET.x - 0.3 + 0.15 * u, VET.y + 1.45, VET.z + 2.35 - 0.3 * u, VET.x - 0.2, VET.y + 1.22, VET.z - 0.3, 42);   // the vet checking him over
    case '7,1': {
      // Side on as he steps out of the carrier; then round behind him as he trots off towards the tower.
      const w = ease(t, T.out + 0.3, T.out + 1.2), ahead = ease(t, T.out + 1.0, T.out + 2.0) ** 2, f = fox.position, onFox = ease(t, T.out - 0.1, T.out + 0.5);
      const p = REL.clone().add(V(-2.1, 0.55, -0.7)).lerp(f.clone().add(V(-0.7 + 0.45 * ahead, 1.0, 3.4)), w);   // on the road side of the carrier, then in behind him
      const l = REL.clone().add(V(0, 0.3, -0.75)).lerp(f.clone().add(V(0, 0.3, 0)), onFox).add(V(0, 0.9, -30).multiplyScalar(ahead));   // on him while the camera swings round behind; then ahead to the tower
      return P(p.x, p.y, p.z, l.x, l.y, l.z, 50);
    }
    case '8,0': {
      // Along the shelves of toy Romeos, then in to the one with his name on the tag.
      const w = ease(t, a + 1.2, b - 0.2), p = V(1.6 - 1.2 * u, 1.75, 2.5).lerp(V(0.3, 1.24, 1.6), w), l = V(0.3 - 0.8 * u, 1.45, -1.75).lerp(V(0.05, 1.13, 0.4), w);
      return P(SHOP.x + p.x, SHOP.y + p.y, SHOP.z + p.z, SHOP.x + l.x, SHOP.y + l.y, SHOP.z + l.z, lerp(46, 38, w));
    }
    default: {
      // The callback: him at the edge watching Tower Bridge, the camera easing back and up as the question comes.
      const e = ease(t, a, a + 4.8), c = FOX_EDGE, d = 1.5 + 1.3 * e;
      return P(c.x - VIEW.x * d, TOP + 1.45 + 0.9 * e, c.z - VIEW.z * d, TOWER_BRIDGE.x, -170 + 23 * e, TOWER_BRIDGE.z, 46 + 2 * e);
    }
  }
}
const W_OF = { '1,0': 1.2, '1,1': 1.6, '2,1': 0.9, '6,2': 1.0, '8,0': 0.9 };
const AROUND = {};
/** Cuts: about every two or three seconds through the middle; a continuous rise at the start and pull-away at the end. */
const CUTS = [[1, 0], [1, 1], [2, 0], [3, 0], [3, 1], [3, 2], [4, 0], [5, 0], [5, 1], [6, 0], [6, 1], [6, 2], [7, 0], [7, 1], [8, 0], [9, 0]].map(([i, k]) => at(i, k));
const cutAt = (tt) => CUTS.reduce((n, c) => n + (tt >= c - 1e-6 ? 1 : 0), 0);
function rawCamera(t) {
  t = clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), keyOf = (m) => `${BEATS[m].i},${BEATS[m].k}`;
  const W = (m) => W_OF[keyOf(m)] ?? 0.9;
  const next = Math.min(n + 1, BEATS.length - 1), prev = Math.max(n - 1, 0);
  const same = (m1, m2) => cutAt(BEATS[m1].a) === cutAt(BEATS[m2].a);
  const w = next > n && same(n, next) ? smooth(clamp(prog(t, BEATS[next].a - 0.55 * W(next), BEATS[next].a + 0.45 * W(next)))) : 0;
  const w0 = n > 0 && same(prev, n) ? smooth(clamp(prog(t, BEATS[n].a - 0.55 * W(n), BEATS[n].a + 0.45 * W(n)))) : 1;
  let [p, l, f] = pose(t, n);
  if (w0 < 1) { const [pp, lp, fp] = pose(t, prev); p = pp.lerp(p, w0); l = lp.lerp(l, w0); f = lerp(fp, f, w0); }
  if (w > 0) { const [pn, ln, fn] = pose(t, next); p = p.clone().lerp(pn, w); l = l.clone().lerp(ln, w); f = lerp(f, fn, w); }
  if (w > 0 && AROUND[keyOf(next)]) p = p.clone().addScaledVector(AROUND[keyOf(next)], Math.sin(Math.PI * w));
  return [p, l, f];
}
const SMOOTH = [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3].map((d) => [d, Math.exp(-(d * d) / (2 * 0.14 * 0.14))]);
function smoothCamera(t) {
  const p = V(0, 0, 0), l = V(0, 0, 0); let f = 0, sum = 0;
  for (const [d, w] of SMOOTH) { const tt = clamp(t + d, 0, DURATION - 1e-4); if (cutAt(tt) !== cutAt(t)) continue; const [pp, ll, ff] = rawCamera(tt); p.addScaledVector(pp, w); l.addScaledVector(ll, w); f += ff * w; sum += w; }
  return [p.multiplyScalar(1 / sum), l.multiplyScalar(1 / sum), f / sum];
}

/* --------------------------------------------------------------- the sound --- */

const sounds = [];
{
  const say = (tt, kind, gain, more = {}) => sounds.push({ t: tt, kind, gain, ...more });
  say(0.02, 'whoosh', 0.06, { pitch: 0.7 }); say(T.drop + 0.45, 'clack', 0.06, { pitch: 1.4 }); say(T.drop + 0.5, 'splash', 0.025, { pitch: 1.6 });
  say(at(1) + 0.2, 'creak', 0.04, { pitch: 0.8 }); say(at(1, 1) + 0.1, 'whoosh', 0.05, { pitch: 0.6 });
  say(at(2) + 0.3, 'rustle', 0.05); say(T.reveal, 'pop', 0.06, { pitch: 1.3 });
  for (let k = 0; k < 4; k++) say(T.reveal + 0.3 + k * 0.24, 'click', 0.025, { pitch: 1.8 });   // chewing
  say(at(3) + 0.4, 'boing', 0.03, { pitch: 0.6 });
  say(at(3, 1) + 0.1, 'whoosh', 0.04, { pitch: 1.2 });
  for (let k = 0; k < 14; k++) say(T.stairs + k * 0.14, 'tick', 0.03, { pitch: 0.9 + k * 0.03 });   // paws pattering up
  say(endOf(3, 2) - 0.2, 'chime', 0.05, { pitch: 1568 });
  for (let k = 0; k < 13; k++) say(T.days0 + (k / 12) * (T.days1 - T.days0), 'tick', 0.025, { pitch: 1.2 });
  say(T.sign, 'rustle', 0.05, { pitch: 1.2 }); say(T.sign + 0.4, 'slap', 0.04);
  say(T.name, 'chime', 0.045, { pitch: 1319 });
  say(T.doors, 'clack', 0.06, { pitch: 0.7 }); say(T.doors + 0.1, 'scrape', 0.03, { pitch: 0.8 });
  say(at(6, 1) + 0.1, 'boing', 0.035, { pitch: 1.3 });
  say(at(6, 2) + 0.2, 'whoosh', 0.04);
  say(T.open, 'click', 0.05, { pitch: 1.1 }); say(T.open + 0.05, 'creak', 0.04, { pitch: 1.4 });
  say(at(7, 1) + 1.2, 'honk', 0.02, { pitch: 1.1 });
  say(at(8) + 0.2, 'chime', 0.04, { pitch: 1047 });
  say(at(9) + 0.1, 'whoosh', 0.04, { pitch: 0.7 });
}

/* --------------------------------------------------------------- the words --- */

const over = document.getElementById('over');
const el = (style, parent = over, html = '') => { const d = document.createElement('div'); Object.assign(d.style, { position: 'absolute', ...style }); d.innerHTML = html; parent.appendChild(d); return d; };
const FONT = "'Montserrat', 'Arial Rounded MT Bold', 'Noto Color Emoji', sans-serif";
const headline = el({ left: '117px', right: '117px', top: '250px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '76px', lineHeight: '1.04', textTransform: 'uppercase', letterSpacing: '-.01em' });
const HEADLINE = `Who was living at the top of <span style="color:#ffd23a">the Shard?</span> 🦊`;
el({ position: 'relative', color: '#16131f', webkitTextStroke: '26px #16131f', textShadow: '0 14px 34px rgba(0,0,0,.5)' }, headline, HEADLINE);
el({ left: '0', right: '0', top: '0', color: '#fff' }, headline, HEADLINE);
const chip = el({ left: '117px', right: '117px', top: '290px', textAlign: 'center', transformOrigin: '50% 50%' });
const chipIn = el({ position: 'relative', display: 'inline-block', padding: '18px 40px', borderRadius: '34px', background: 'rgba(22,26,36,.86)', color: '#fff', fontFamily: FONT, fontWeight: '800', fontSize: '70px', lineHeight: '1.12', boxShadow: '0 10px 30px rgba(0,0,0,.3)', maxWidth: '846px', boxSizing: 'border-box' }, chip);
function chipShow(text, q) { chip.style.opacity = q > 0.01 ? '1' : '0'; chip.style.transform = `scale(${Math.max(0.01, q)})`; if (chipIn.innerHTML !== text) chipIn.innerHTML = text; }
// The floor counter racing up the stairwell.
const counter = el({ left: '0', right: '0', top: '300px', textAlign: 'center', fontFamily: FONT, fontWeight: '900', color: '#fff', opacity: '0' });
const counterIn = el({ position: 'relative', display: 'inline-block', padding: '10px 44px 18px', borderRadius: '30px', background: 'rgba(22,26,36,.86)' }, counter);
el({ position: 'relative', fontSize: '44px', letterSpacing: '.12em', color: '#ffd23a' }, counterIn, 'FLOOR');
const counterN = el({ position: 'relative', fontSize: '170px', lineHeight: '170px' }, counterIn, '1');
const ask = el({ left: '0', right: '0', top: '290px', textAlign: 'center', fontFamily: FONT, fontWeight: '800', fontSize: '60px', color: '#fff' }, over, '<span style="display:inline-block;padding:16px 34px;border-radius:30px;background:rgba(22,26,36,.86)">Would you have let him stay? 👇</span>');
const follow = followButton(over, { top: 420, font: FONT });

/* ---------------------------------------------------------------- render --- */

const COVER = at(4) + 1.2;
function render(t) {
  const coverStill = t >= DURATION + 1;
  t = coverStill ? COVER : clamp(t, 0, DURATION - 1e-4);
  const n = beatIndex(Math.min(t, END - 0.01)), { i, k, a } = BEATS[n];

  // The fox: hidden behind the lunch spot, then eating; on the stairs; at the edge; at the tray; in the street.
  fox.rest(); fox.visible = true; fox.scale.setScalar(1);
  carrier.visible = false; foxC.visible = false;
  const blink = (t % 2.7) < 0.1 && !(t > at(5, 1) - 0.2 && t < at(5, 1) + 1.5);
  if (t < at(3, 1)) {
    // Hidden behind the plasterboard, then round it to the sandwich just as he's named.
    const q = clamp(prog(t, T.reveal - 0.95, T.reveal + 0.15)), path = [HIDE, ...ROUND, FOX_LUNCH], seg = Math.min(2, Math.floor(q * 3)), sq = q * 3 - seg;
    fox.visible = t > at(2) - 0.05;
    const pa = path[seg], pb = path[seg + 1], d = pb.clone().sub(pa);
    fox.position.copy(pa).lerp(pb, q >= 1 ? 1 : sq); fox.rotation.y = q >= 1 ? 0 : q <= 0 ? -Math.PI / 2 : Math.atan2(d.x, d.z);
    if (q > 0 && q < 1) fox.trot(t, 0.45);
    else if (t > T.reveal + 0.15) { fox.look(-0.45 * ease(t, T.reveal + 0.1, T.reveal + 0.4), -0.05); if (t > T.reveal + 1.1) fox.chew(t); }
    else { fox.look(0, 0.4); fox.chew(t); }
    fox.swish(t, 1.6); fox.prick(t > T.reveal - 0.1 && t < T.reveal + 1.0 ? 1 : 0.3);
  } else if (t < at(4)) {
    // Up the stairs: just setting off at the bottom, then the last floors to the top.
    const s = t < at(3, 2) ? 0.02 + 0.05 * ease(t, at(3, 1) + 0.6, at(3, 2)) : 70 + 2.9 * ease(t, at(3, 2), endOf(3, 2) - 0.1);
    const { p, yaw } = stairPoint(s); fox.position.copy(p); fox.rotation.y = yaw;
    if (t < at(3, 2) && t < at(3, 1) + 0.6) { fox.look(0, -0.5); fox.sit(0.3); } else fox.trot(t * 1.3, 0.6);
    fox.swish(t, 0.6);
  } else if (t < at(5)) {
    fox.position.copy(FOX_EDGE); fox.rotation.y = EDGE_YAW; fox.sit(1); fox.look(0.25 * Math.sin(t * 0.7), 0.05); fox.swish(t, 0.5);
  } else if (t < at(6, 1)) {
    fox.position.copy(FOX_TRAY); fox.rotation.y = 0.05;
    if (t < T.name) { fox.chew(t); fox.look(0, 0.3); }
    else if (t < T.doors) { fox.look(0.12, -0.18); fox.prick(ease(t, T.name, T.name + 0.2)); fox.head.rotation.z = 0.3 * ease(t, T.name + 0.1, T.name + 0.4); }
    else { const d = DOOR.clone().sub(FOX_TRAY); fox.rotation.y = lerp(0.05, Math.atan2(d.x, d.z), ease(t, at(6), at(6) + 0.25)); fox.look(0, -0.1); fox.prick(1); }
    fox.swish(t, t > T.doors ? 0.2 : 0.8);
  } else if (t < at(7)) {
    fox.visible = false;
  } else if (t < at(7, 1)) {
    // On the vet's table, tail going, looking up at her.
    fox.position.copy(VET).add(V(0.05, 0.95, 0.05)); fox.rotation.y = 0.5; fox.look(-0.55, -0.2); fox.prick(0.7);
    fox.swish(t * 3.2, 1.6);
  } else if (t < at(8)) {
    // Bermondsey: steps out of the carrier and trots north up the pavement.
    const q = ease(t, T.out, T.out + 0.6), run = Math.max(0, t - (T.out + 0.6));
    fox.position.copy(REL).add(V(0, 0, -0.2 - 0.8 * q - 3.0 * run)); fox.rotation.y = Math.PI;
    fox.visible = t > T.out;
    if (t > T.out) fox.trot(t, 0.5); fox.look(t < T.out + 1.2 ? 0.5 : 0, 0); fox.swish(t, 0.7);
  } else if (t < at(9)) {
    fox.visible = false;
  } else {
    fox.position.copy(FOX_EDGE); fox.rotation.y = EDGE_YAW; fox.sit(1); fox.look(0.45 * ease(t, at(9) + 1.5, at(9) + 2.2) + 0.08 * Math.sin(t * 0.8), 0.05); fox.swish(t, 0.5);
  }
  if (blink) fox.eyes.forEach((e) => { e.scale.y = 0.15; }); else fox.eyes.forEach((e) => { e.scale.y = 1; });

  // The vet: listening to his chest.
  vet.visible = t >= at(7) && t < at(7, 1); vet.rest();
  vet.position.copy(VET).add(V(-0.55, 0, -0.65)); vet.rotation.y = 0.75;
  { const arm = vet.arms[0]; arm.shoulder.rotation.set(-1.05, 0, 0.25); arm.elbow.rotation.set(-0.55, 0, 0); vet.body.rotation.x = 0.12; vet.face('smile'); vet.look(0.3, -0.6); }

  // The carrier: arriving with the officer, set down with him inside, carried away; then on the Bermondsey pavement.
  officer.visible = t > T.walkOut - 0.05 && t < at(7);
  shard.doorL.position.x = CORE.doorX - 0.4 - 0.8 * ease(t, T.doors, T.doors + 0.5) * (t < at(7) ? 1 : 0);
  shard.doorR.position.x = CORE.doorX + 0.4 + 0.8 * ease(t, T.doors, T.doors + 0.5) * (t < at(7) ? 1 : 0);
  officer.rest();
  if (t > T.walkOut - 0.05 && t < at(7)) {
    if (t < at(6, 1)) {
      const q = ease(t, T.walkOut, T.walkOut + 1.6), from = DOOR.clone().add(V(0, 0, 1.1)), to = DOOR.clone().add(V(0.6, 0, -1.4));
      officer.position.copy(from.lerp(to, q)); officer.rotation.y = Math.PI - 0.4;
      if (q > 0 && q < 1) officer.walk(t, 0.4);
      officer.carry(0.7); officer.face('smile');
      carrier.visible = true; officer.add(carrier); carrier.position.set(0, 0.62, 0.42); carrier.rotation.set(0, Math.PI / 2, 0);
    } else if (t < at(6, 2)) {
      // Set down, him peeking out.
      officer.position.copy(DOWN.clone().add(V(0.9, 0, -0.6))); officer.rotation.y = -0.5; officer.face('smile');
      scene.add(carrier); carrier.visible = true; carrier.position.copy(DOWN); carrier.rotation.set(0, 0, 0);
      foxC.visible = true; foxC.position.set(0, 0, 0.12); foxC.rotation.y = 0; foxC.rest(); foxC.sit(0.35); foxC.look(0.25 * Math.sin(t * 2.2), 0.05); foxC.prick(0.8);
    } else {
      // Carried back into the lift.
      const q = ease(t, at(6, 2), endOf(6, 2) + 2.2), path = [DOWN.clone().add(V(0, 0, -0.7)), V(-0.7, TOP, -7.6), DOOR.clone().add(V(0.2, 0, -1.0))];
      const seg = q < 0.55 ? 0 : 1, sq = seg ? (q - 0.55) / 0.45 : q / 0.55, from = path[seg], to = path[seg + 1];
      officer.position.copy(from.clone().lerp(to, sq)); officer.rotation.y = Math.atan2(to.x - from.x, to.z - from.z);
      officer.walk(t, 0.4); officer.carry(0.7); officer.face('smile');
      officer.add(carrier); carrier.visible = true; carrier.position.set(0, 0.62, 0.42); carrier.rotation.set(0, Math.PI / 2, 0);   // the grille towards the camera
      foxC.visible = true; foxC.rest(); foxC.sit(0.35); foxC.look(0.2, 0); foxC.position.set(0, 0, 0.12);
    }
  } else if (t >= at(7, 1) && t < at(8)) {
    scene.add(carrier); carrier.visible = true; carrier.position.copy(REL); carrier.rotation.set(0, Math.PI, 0);
    carrier.door.rotation.y = 1.9 * ease(t, T.open, T.open + 0.35);
    foxC.visible = t < T.out; foxC.position.set(0, 0, 0.12); foxC.rest(); foxC.sit(0.35); foxC.look(0.15 * Math.sin(t * 3), 0); foxC.prick(1);
  }
  if (!(t >= at(7, 1) && t < at(8))) carrier.door.rotation.y = 0;

  // The builders.
  b1.rest(); b2.rest();
  b1.visible = t < at(3, 1) || (t >= at(4) && t < at(5));
  b1.position.copy(B1_AT); b1.rotation.y = t < at(1) ? 1.8 : 1.85;
  if (t < at(1)) { b1.face(t > T.drop - 0.05 ? 'wow' : 'flat'); b1.shock(ease(t, T.drop, T.drop + 0.35) * 0.8); b1.look(0.6, -0.4); }
  else if (t < at(3, 1)) { b1.face('puzzled'); b1.scratch(ease(t, at(3), at(3) + 0.4), t); b1.look(0.4, -0.5); }
  else b1.face('smile');
  b2.visible = t < at(3, 1) || (t >= at(5) && t < at(6));
  if (t < at(3, 1)) {
    // Working in the background: hammering at the cable drum.
    b2.position.copy(B2_BG); b2.rotation.y = 0.6; b2.face('flat');
    const arm = b2.arms[1]; arm.shoulder.rotation.set(-1.3 - 0.5 * Math.max(0, Math.sin(t * 6)), 0, 0); arm.elbow.rotation.set(-0.6, 0, 0); b2.body.rotation.x = 0.25;
  } else {
  b2.position.copy(B2_AT); b2.rotation.y = 0.45; const up = ease(t, T.sign - 0.4, T.sign) * (1 - ease(t, T.sign + 0.9, T.sign + 1.3)); const arm = b2.arms[0]; arm.shoulder.rotation.set(-1.2 * up, 0, -1.0 * up); arm.elbow.rotation.set(-0.3 * up, 0, 0); b2.face('grin'); }
  sign.visible = t > T.sign - 0.05 || t > at(9);
  sign.scale.setScalar(t > at(9) ? 1 : Math.max(0.001, Math.min(1, pop(t, T.sign - 0.05, 0.25))));
  props.sandwich.visible = t < at(5);
  props.tray.visible = t >= at(5);
  props.pile.visible = t < at(4);   // cleared away by the time pest control come

  // The mug: in his hand, then falling, landing on its side in a puddle of tea.
  {
    const fall = Math.max(0, t - T.drop), land = Math.sqrt(2 * (MUG0.y - TOP - 0.04) / 9.8);
    mug.visible = t < at(3, 1); puddle.visible = t > T.drop + land && t < at(3, 1);
    if (t < T.drop) { mug.position.copy(MUG0); mug.rotation.set(0, 0, 0); }
    else { mug.position.set(MUG0.x + 0.15 * Math.min(fall, land), Math.max(TOP + 0.04, MUG0.y - 4.9 * fall * fall), MUG0.z - 0.1 * Math.min(fall, land)); mug.rotation.set(0, 0.4, fall < land ? 3 * fall : Math.PI / 2); }
    puddle.position.set(MUG0.x + 0.2, TOP + 0.006, MUG0.z - 0.12); puddle.scale.setScalar(Math.max(0.01, ease(t, T.drop + land, T.drop + land + 0.5)));
  }
  // The world keeps moving.
  crane.turn.rotation.y = -0.6 + 0.04 * Math.sin(t * 0.2);
  crane.hook.rotation.z = 0.035 * Math.sin(t * 0.9); crane.hook.rotation.x = 0.025 * Math.sin(t * 0.7);
  london.water.normalMap.offset.set(t * 0.004, t * 0.002);

  // The camera.
  const [p, l, f] = smoothCamera(t);
  camera.position.copy(p); camera.lookAt(l);
  camera.fov = f; const dist = p.distanceTo(l);
  camera.near = clamp(dist * 0.004, 0.02, 1.5); camera.far = 14000; camera.updateProjectionMatrix();
  const half = clamp(dist * 0.8, 3, 600);
  light.target.position.copy(l); light.position.copy(l).addScaledVector(SUN, Math.max(200, half * 2.5));
  const sc = light.shadow.camera;
  if (Math.abs(sc.right - half) > 0.05) { Object.assign(sc, { left: -half, right: half, top: half, bottom: -half, near: 0.5, far: half * 6 + 600 }); sc.updateProjectionMatrix(); }

  // Words.
  headline.style.opacity = String(coverStill ? 1 : 1 - ease(t, at(1) - 0.3, at(1)));
  let ch = ['', 0];
  if (!coverStill) {
    if (i === 1 && k === 1) ch = ['🏗️ 72 floors up', pop(t, a + 0.3)];
    else if (i === 4) ch = [`📅 Day ${1 + Math.floor(12 * ease(t, T.days0, T.days1))}`, pop(t, a + 0.2)];
    else if (i === 5 && k === 1) ch = ['💛 "Romeo"', pop(t, a + 0.05)];
    else if (i === 6 && k === 2) ch = ['🏥 animal rescue centre', pop(t, a + 0.3)];
    else if (i === 7 && k === 0) ch = ['✅ checked over', pop(t, a + 0.3)];
    else if (i === 7 && k === 1) ch = ['📍 Bermondsey', pop(t, a + 0.3)];
    else if (i === 8) ch = ['🧸 a toy Romeo', pop(t, a + 0.5)];
  }
  chipShow(...ch);
  const cq = coverStill ? 0 : (t >= at(3, 2) && t < at(4) ? pop(t, at(3, 2), 0.2) : 0);
  counter.style.opacity = cq > 0.01 ? '1' : '0'; counter.style.transform = `scale(${Math.max(0.01, cq)})`;
  counterN.innerHTML = String(Math.max(1, Math.min(72, Math.round(1 + 71 * ease(t, at(3, 2) + 0.1, endOf(3, 2) - 0.25)))));
  const endQ = coverStill ? 0 : ease(t, END - 0.2, END + 0.3);
  ask.style.opacity = String(endQ);
  follow.update(t, t > END && !coverStill ? END + 0.05 : Infinity);
  composer.render();
}

finish({
  duration: DURATION,
  render,
  sounds,
  loop: false,
  voice: starts.map((tt, line) => ({ t: tt, line })),
  music: { mood: 'cafe', seed: 72, level: 0.26, warm: true, scenes: [{ start: 0, end: at(2), kind: 'hero' }, { start: at(2), end: at(4), kind: 'device' }, { start: at(4), end: at(6), kind: 'reveal' }, { start: at(6), end: END, kind: 'statement' }, { start: END, end: DURATION, kind: 'end' }] },
  mix: { voice: 'lively', sounds: 0.42 },
  info: { duration: DURATION, end: +END.toFixed(2), beats: BEATS.map((b) => `${b.i},${b.k}@${b.a.toFixed(2)}`).join(' '), cover: COVER },
});

void std; void TOP;
