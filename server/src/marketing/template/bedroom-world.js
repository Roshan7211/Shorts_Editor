/*
 * The bedroom world, for Shadow Duel: a room at night, one lamp, a pair of
 * hands in its beam and their shadow on the wall. Each scene's first label
 * names a puppet from the game's library; the hands take its pose (the game's
 * own numbers, `shadow-hands.js`), the lamp throws the shadow, and the shadow
 * comes off the wall as the game's own 3D animal: black and flat at first,
 * filling out and taking its colours as it steps into the room. Animals stay
 * where they end up, so the room fills as the ad goes on; a scene whose first
 * label is "zoo" brings in the rest of its labels as a crowd.
 *
 * The room's furniture, textures, animals and their calls are the game's own
 * assets, staged by the ad into its `captures/bedroom/` folder.
 *
 * One unit is ten centimetres; every frame is a pure function of t.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { V, canvasTexture, clamp, col, eBack, mixCol, prog, rng, smooth } from './common3d.js';
import { solve, FINGERS, FINGER_RADIUS, TIP_TAPER } from './shadow-hands.js';
import { SpecularGlossiness } from './gltf-specgloss.js';

const BASE = '../captures/bedroom/';
/** The lamp, and the point the hands are held around. */
// The lamp is low and right under the camera, so the shadow lands above the hands rather than behind them.
const LAMP = V(0, 3, 24);
const HANDS_AT = V(0, 8.5, 9);
/** A palm, wrist to knuckles: nine centimetres. */
const PALM = 0.9;
/** Where a shadow lands: the lamp through a point, on to the wall (z = 0). */
const onWall = (p) => {
  const k = LAMP.z / (LAMP.z - p.z);
  return V(LAMP.x + (p.x - LAMP.x) * k, LAMP.y + (p.y - LAMP.y) * k, 0.02);
};

export function bedroomMoods() {
  return {
    //       moonlight through the window, the room's fill, the lamp
    night:    { moon: '#7F9BD6', moonOn: 1.0, fill: 0.06, lamp: '#FFD6A0', lampOn: 1.0, env: 0.25 },
    clear:    { moon: '#9FB4E0', moonOn: 0.9, fill: 0.1, lamp: '#FFDDB0', lampOn: 1.0, env: 0.3 },
    golden:   { moon: '#B59BC6', moonOn: 0.7, fill: 0.12, lamp: '#FFC98A', lampOn: 1.05, env: 0.32 },
    overcast: { moon: '#8C96A8', moonOn: 0.6, fill: 0.1, lamp: '#FFDDB0', lampOn: 0.95, env: 0.28 },
    rain:     { moon: '#7A8AA6', moonOn: 0.5, fill: 0.08, lamp: '#FFD6A0', lampOn: 0.95, env: 0.25 },
  };
}

/** Each animal's size in the room (its longest side, units) and how it moves once it is out. */
// `face`: the turn that has the model face +x (along the wall), found by looking at each from the side.
const BEASTS = {
  rabbit: { size: 4.2, move: 'hop', face: Math.PI },
  parrot: { size: 4.6, move: 'fly', face: 0 },
  alligator: { size: 11, move: 'crawl' },
  trex: { size: 16, move: 'stomp' },
  goldfish: { size: 3.2, move: 'swim' },
  lion: { size: 9, move: 'stand' },
  tiger: { size: 9.5, move: 'stand' },
  elephant: { size: 11, move: 'stand', face: Math.PI },
  penguin: { size: 4, move: 'stand' },
  giraffe: { size: 13, move: 'stand' },
  redpanda: { size: 5, move: 'stand', face: -Math.PI / 2 },
  flamingo: { size: 7, move: 'stand' },
  turtle: { size: 4.5, move: 'stand' },
  fox: { size: 6, move: 'stand' },
  dolphin: { size: 7, move: 'swim' },
  butterfly: { size: 2.4, move: 'fly' },
};

export async function buildBedroom(ctx) {
  const { scene, P, scenes, theme, renderer } = ctx;
  const events = { clicks: [], magic: [], thuds: [], samples: [] };
  const rand = rng(theme.seed);
  const gltf = new GLTFLoader();
  gltf.register((parser) => new SpecularGlossiness(parser));
  const load = (url) => new Promise((resolve, reject) => gltf.load(url, resolve, undefined, reject));
  const texLoader = new THREE.TextureLoader();
  const tex = (url, srgb = true, repeat = [1, 1]) => {
    const t = texLoader.load(url);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = 8;
    return t;
  };
  const puppets = await (await fetch(BASE + 'puppets.json')).json();
  const puppet = (id) => puppets.find((p) => p.Id === id);

  /* ------------------------------------------------------------- the room --- */

  scene.background = col('#05060A');
  const wallMat = new THREE.MeshStandardMaterial({
    map: tex(BASE + 'textures/Wall_Color.jpg', true, [6, 3]), normalMap: tex(BASE + 'textures/Wall_Normal.jpg', false, [6, 3]),
    color: '#E8DCC8', roughness: 0.92,
  });
  // Tall enough that no shot, even the end card's looking up, sees over its top.
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), wallMat);
  wall.position.set(0, 30, 0);
  wall.receiveShadow = true;
  scene.add(wall);
  const side = new THREE.Mesh(new THREE.PlaneGeometry(70, 60), wallMat);
  side.rotation.y = Math.PI / 2;
  side.position.set(-26, 30, 35);
  side.receiveShadow = true;
  scene.add(side);
  const floorMat = new THREE.MeshStandardMaterial({
    map: tex(BASE + 'textures/Floor_Color.jpg', true, [5, 5]), normalMap: tex(BASE + 'textures/Floor_Normal.jpg', false, [5, 5]),
    roughness: 0.45, envMapIntensity: 0.6,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 38);
  floor.receiveShadow = true;
  scene.add(floor);
  const skirting = new THREE.Mesh(new THREE.BoxGeometry(90, 1.1, 0.3), new THREE.MeshStandardMaterial({ color: '#EDE6DA', roughness: 0.5 }));
  skirting.position.set(0, 0.55, 0.15);
  scene.add(skirting);
  // A rug where the animals land.
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(22, 15), new THREE.MeshStandardMaterial({
    roughness: 0.95,
    map: canvasTexture(1024, 700, (g, w, h) => {
      g.fillStyle = '#7A2E2A';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#D9B26A';
      g.lineWidth = 14;
      g.strokeRect(40, 40, w - 80, h - 80);
      g.strokeStyle = '#2E3B5C';
      g.lineWidth = 30;
      g.strokeRect(80, 80, w - 160, h - 160);
      g.fillStyle = '#D9B26A';
      for (let i = 0; i < 6; i++) {
        g.beginPath();
        g.ellipse(w / 2, h / 2, 60 + i * 45, 34 + i * 26, 0, 0, Math.PI * 2);
        g.lineWidth = 6;
        g.strokeStyle = i % 2 ? '#D9B26A' : '#C9784A';
        g.stroke();
      }
      const r = rng(5);
      for (let i = 0; i < 12000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.08})`; g.fillRect(r() * w, r() * h, 2, 2); }
    }),
  }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-1, 0.03, 10);
  rug.receiveShadow = true;
  scene.add(rug);

  // A window in the back wall, left: night sky and a moon, curtains either side.
  const windowGroup = new THREE.Group();
  windowGroup.position.set(-17, 15.5, 0.05);
  scene.add(windowGroup);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(8, 11), new THREE.MeshBasicMaterial({
    toneMapped: false,
    map: canvasTexture(256, 352, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#0B1430');
      grad.addColorStop(1, '#1C2B55');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      const r = rng(9);
      for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.8, 1.5, 1.5); }
      g.fillStyle = '#F4EEDC';
      g.beginPath();
      g.arc(w * 0.68, h * 0.24, 24, 0, Math.PI * 2);
      g.fill();
    }),
  }));
  windowGroup.add(sky);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#F1ECE2', roughness: 0.4 });
  for (const [w, h, x, y] of [[8.8, 0.5, 0, 5.75], [8.8, 0.5, 0, -5.75], [0.5, 12, -4.15, 0], [0.5, 12, 4.15, 0], [8, 0.3, 0, 0.6], [0.3, 11, 0, 0]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), frameMat);
    b.position.set(x, y, 0.2);
    windowGroup.add(b);
  }
  const curtainMat = new THREE.MeshStandardMaterial({ color: '#3B4C7A', roughness: 0.9, side: THREE.DoubleSide });
  for (const cx of [-6.2, 6.2]) {
    const geo = new THREE.PlaneGeometry(4.2, 15, 24, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin(pos.getX(i) * 5.2) * 0.35 + 0.4);
    geo.computeVertexNormals();
    const c = new THREE.Mesh(geo, curtainMat);
    c.position.set(cx, -1, 0.6);
    c.castShadow = true;
    c.receiveShadow = true;
    windowGroup.add(c);
  }

  // The game's own furniture (Poly Haven, CC0): nightstand with a plant, a picture over it, an armchair.
  const prop = async (name, scale, position, rotY = 0) => {
    const g = await load(`${BASE}props/${name}/${name}_1k.gltf`);
    const o = g.scene;
    o.scale.setScalar(scale);
    o.position.copy(position);
    o.rotation.y = rotY;
    o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    scene.add(o);
    return o;
  };
  const [nightstand, plant, picture, chair] = await Promise.all([
    prop('ClassicNightstand_01', 10, V(12.5, 0, 2.6)),
    prop('potted_plant_04', 10, V(-11.5, 0, 3)),
    prop('fancy_picture_frame_01', 12, V(12.5, 16.5, 0.1)),
    prop('ArmChair_01', 10, V(-17, 0, 24), Math.PI * 0.35),
  ]);
  void nightstand; void plant; void chair;
  const pictureRest = picture.rotation.clone();

  // Light: the lamp, the moon through the window, and a little from everywhere.
  const lamp = new THREE.SpotLight('#FFD6A0', 0, 90, 0.82, 0.6, 2);
  lamp.position.copy(LAMP);
  lamp.target.position.set(0, 9, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.bias = -0.0003;
  lamp.shadow.radius = 4;
  lamp.shadow.camera.near = 2;
  lamp.shadow.camera.far = 60;
  scene.add(lamp, lamp.target);
  const moon = new THREE.DirectionalLight('#7F9BD6', 0);
  moon.position.set(-30, 30, -10);
  moon.target.position.set(0, 0, 15);
  scene.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight('#9AA6C8', '#3A2A1E', 0.06);
  scene.add(hemi);
  const bounce = new THREE.PointLight('#FFB070', 0, 40, 2);
  // A soft fill over the rug and the floor in front of it, where the animals land.
  bounce.position.set(0, 11, 17);
  scene.add(bounce);
  // A bedside lamp glowing on the nightstand, and the big light overhead that comes on for the zoo.
  const shadeMat = new THREE.MeshStandardMaterial({ color: '#F4E3C2', emissive: '#FFC27A', emissiveIntensity: 0.9, roughness: 0.7, side: THREE.DoubleSide });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 1.9, 32, 1, true), shadeMat);
  shade.position.set(14.2, 9.6, 2.4);
  scene.add(shade);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.5, 2.4, 16), new THREE.MeshStandardMaterial({ color: '#B08A4A', metalness: 0.8, roughness: 0.3 }));
  stem.position.set(14.2, 8.2, 2.4);
  scene.add(stem);
  const bedside = new THREE.PointLight('#FFB868', 0, 30, 2);
  bedside.position.set(14.2, 9.4, 3);
  bedside.castShadow = false;
  scene.add(bedside);
  const ceiling = new THREE.PointLight('#FFE8CC', 0, 90, 1.6);
  ceiling.position.set(-2, 27, 18);
  scene.add(ceiling);

  /* ------------------------------------------------------------ the hands --- */

  const skin = new THREE.MeshPhysicalMaterial({ color: '#C98E6B', roughness: 0.55, sheen: 0.4, sheenColor: new THREE.Color('#FF9C80'), sheenRoughness: 0.6 });
  const sleeve = new THREE.MeshStandardMaterial({ color: '#2D3446', roughness: 0.85 });
  /** A hand: a tapered segment per finger bone, a ball per joint, a palm that is rebuilt each frame, a forearm in a sleeve. */
  function makeHand() {
    const g = new THREE.Group();
    scene.add(g);
    const segs = [], balls = [];
    FINGERS.forEach((chainIdx, f) => {
      const r = FINGER_RADIUS[f];
      for (let s = 0; s < 3; s++) {
        const r0 = r + (r * TIP_TAPER - r) * (s / 3), r1 = r + (r * TIP_TAPER - r) * ((s + 1) / 3);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, 1, 18, 1, true), skin);
        m.castShadow = true;
        g.add(m);
        segs.push({ m, a: chainIdx[s], b: chainIdx[s + 1] });
        const ball = new THREE.Mesh(new THREE.SphereGeometry(s === 0 ? r0 : r1, 16, 12), skin);
        ball.castShadow = true;
        g.add(ball);
        balls.push({ m: ball, at: s === 0 ? chainIdx[0] : chainIdx[s + 1] });
      }
      const tip = new THREE.Mesh(new THREE.SphereGeometry(r * TIP_TAPER, 16, 12), skin);
      tip.castShadow = true;
      g.add(tip);
      balls.push({ m: tip, at: chainIdx[3] });
    });
    const palm = new THREE.Mesh(new THREE.BufferGeometry(), skin);
    palm.castShadow = true;
    g.add(palm);
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1, 24, 1, true), skin);
    arm.castShadow = true;
    g.add(arm);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 1, 24, 1, true), sleeve);
    cuff.castShadow = true;
    g.add(cuff);
    return { g, segs, balls, palm, arm, cuff };
  }
  const hands = [makeHand(), makeHand()];
  const up = V(0, 1, 0);
  const place = (m, a, b) => {
    const d = b.clone().sub(a);
    const len = Math.max(0.001, d.length());
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(up, d.divideScalar(len));
    m.scale.set(1, len, 1);
  };
  /** Puts a hand's meshes on its landmarks (already in the room, units). */
  function poseHand(h, pts, normal, visible) {
    h.g.visible = visible;
    if (!visible) return;
    for (const s of h.segs) place(s.m, pts[s.a], pts[s.b]);
    for (const b of h.balls) b.m.position.copy(pts[b.at]);
    const k = PALM;
    // Palm: its outline, thickened both ways along the palm's normal, as one convex lump.
    const outline = [0, 1, 2, 5, 9, 13, 17].map((i) => pts[i]);
    const thick = normal.clone().multiplyScalar(0.15 * k);
    const hull = outline.flatMap((p) => [p.clone().add(thick), p.clone().sub(thick)]);
    h.palm.geometry.dispose();
    h.palm.geometry = new ConvexGeometry(hull);
    // The forearm leaves the wrist away from the fingers, and back towards the lamp.
    const along = pts[0].clone().sub(pts[9]).normalize();
    const elbow = pts[0].clone().add(along.multiplyScalar(2.6 * k)).add(V(0, -1.2, 3.2));
    place(h.arm, pts[0], elbow);
    h.arm.scale.x = h.arm.scale.z = k;
    const cuffAt = pts[0].clone().lerp(elbow, 0.45);
    place(h.cuff, cuffAt, elbow.clone().add(elbow.clone().sub(cuffAt).multiplyScalar(2)));
    h.cuff.scale.x = h.cuff.scale.z = k;
  }

  /** A pose's numbers, blended: curls, spreads, the hand's turn and place. */
  const FIELDS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
  const restPose = (mirror) => ({
    Thumb: { c: [10, 10, 0], s: 0 }, Index: { c: [20, 25, 10], s: 0 }, Middle: { c: [22, 25, 10], s: 0 }, Ring: { c: [25, 28, 12], s: 0 }, Pinky: { c: [28, 30, 12], s: 0 },
    ThumbAcross: 10, Yaw: 0, Pitch: 0, Roll: 0, Mirror: mirror, Offset: [mirror ? 0.9 : -0.9, -1.5], Scale: 1,
  });
  function blend(a, b, k) {
    const out = { Mirror: b.Mirror };
    for (const f of FIELDS) {
      const fa = a[f] || { c: [0, 0, 0], s: 0 }, fb = b[f] || { c: [0, 0, 0], s: 0 };
      out[f] = { c: [0, 1, 2].map((i) => (fa.c[i] || 0) + ((fb.c[i] || 0) - (fa.c[i] || 0)) * k), s: (fa.s || 0) + ((fb.s || 0) - (fa.s || 0)) * k };
    }
    for (const n of ['ThumbAcross', 'Yaw', 'Pitch', 'Roll']) out[n] = (a[n] || 0) + ((b[n] || 0) - (a[n] || 0)) * k;
    out.Scale = (a.Scale ?? 1) + ((b.Scale ?? 1) - (a.Scale ?? 1)) * k;
    const oa = a.Offset || [0, 0], ob = b.Offset || [0, 0];
    out.Offset = [oa[0] + (ob[0] - oa[0]) * k, oa[1] + (ob[1] - oa[1]) * k];
    return out;
  }
  /** The middle of a puppet's landmarks, so every puppet is held in the same place. */
  const centreOf = (p) => {
    const all = p.Hands.flatMap(solve);
    const xs = all.map((q) => q[0]), ys = all.map((q) => q[1]);
    return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  };

  /* -------------------------------------------------------- the animals --- */

  const beatScenes = scenes.filter((s) => s.kind !== 'end' && s.labels?.[0] && s.labels[0] !== 'zoo');
  const zooScene = scenes.find((s) => s.labels?.[0] === 'zoo');
  const zooIds = zooScene ? zooScene.labels.slice(1).filter((id) => id.trim()) : [];
  const ids = [...new Set([...beatScenes.map((s) => puppet(s.labels[0].trim())?.CreatureId).filter(Boolean), ...zooIds])];
  const models = {};
  await Promise.all(ids.map(async (id) => { models[id] = await load(`${BASE}creatures/${id}.gltf`).catch(() => null); }));

  /** A copy of an animal, scaled to its size, standing on y = 0 and facing +x, with its clips. */
  function creature(id) {
    const src = models[id];
    if (!src) return null;
    const o = cloneSkinned(src.scene);
    o.updateMatrixWorld(true);
    // Precise: a skinned model's size as its bones hold it, not its raw vertices.
    const box = new THREE.Box3().setFromObject(o, true);
    const size = box.getSize(V(0, 0, 0));
    const longest = Math.max(size.x, size.y, size.z);
    const k = (BEASTS[id]?.size ?? 6) / longest;
    const inner = new THREE.Group();
    o.scale.setScalar(k);
    o.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
    inner.add(o);
    // Turned to face +x, along the wall, as a shadow puppet faces.
    inner.rotation.y = BEASTS[id]?.face ?? Math.PI / 2;
    const outer = new THREE.Group();
    outer.add(inner);
    scene.add(outer);
    const mats = [];
    o.traverse((m) => {
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.material = Array.isArray(m.material) ? m.material.map((x) => x.clone()) : m.material.clone();
      for (const mat of [].concat(m.material)) mats.push({ mat, color: mat.color?.clone(), emissive: mat.emissive?.clone(), rough: mat.roughness, metal: mat.metalness });
    });
    const mixer = new THREE.AnimationMixer(o);
    const clips = src.animations || [];
    const clip = clips.find((c) => /idle|stand|breath|swim|walk|fly|land|animation|take|scene|bigmouth|200|motion/i.test(c.name)) || clips[0];
    const roar = clips.find((c) => /roar|call|attack|bigmouth/i.test(c.name));
    const action = clip ? mixer.clipAction(clip) : null;
    action?.play();
    return { id, outer, inner, mats, mixer, action, roar: roar ? mixer.clipAction(roar) : null, height: size.y * k, length: Math.max(size.x, size.z) * k };
  }
  /** 0 a black, flat shadow; 1 the animal in its own colours. */
  function ink(c, k) {
    for (const m of c.mats) {
      if (m.color) m.mat.color.copy(m.color).multiplyScalar(k);
      if (m.emissive) m.mat.emissive.copy(m.emissive).multiplyScalar(k);
      if (m.rough !== undefined) m.mat.roughness = 1 + (m.rough - 1) * k;
      if (m.metal !== undefined) m.mat.metalness = m.metal * k;
      m.mat.envMapIntensity = k;
    }
  }

  /* ------------------------------------------------------------- the story --- */

  // Each beat: the hands make the puppet, hold it, and its shadow comes out of the wall.
  const beats = beatScenes.map((s) => {
    const p = puppet(s.labels[0].trim());
    const id = p?.CreatureId;
    const D = s.end - s.start;
    // The shadow is formed by about two thirds of a second in and held a moment; the hook holds it longer.
    // Under the phone (a device scene) there are no hands: the game is doing the puppet; its animal just appears.
    const device = s.kind === 'device';
    const b = { s, p, id, device, form: s.start + 0.15, alive: s.start + (device ? 0.5 : s.kind === 'hero' ? Math.min(1.7, D * 0.32) : Math.max(0.95, Math.min(1.3, D * 0.24))), c: id ? creature(id) : null, centre: p ? centreOf(p) : [0, 0] };
    if (b.c) {
      events.magic.push(b.alive);
      events.samples.push([b.alive + 0.55, id, 1]);
    }
    return b;
  });
  // The lamp clicks on in the very first frame: the ad has to be moving from its first frame.
  const lampOn = 0;
  events.clicks.push(lampOn);
  // Where each animal goes once it is out, and how it gets there.
  const SPOTS = [V(-5, 0, 9), V(10.5, 6.4, 4.5), V(4, 0, 11), V(-10, 0, 7), V(4, 0, 6), V(-3, 0, 14)];
  beats.forEach((b, n) => {
    if (!b.c) return;
    const move = BEASTS[b.id]?.move || 'stand';
    b.move = move;
    // The parrot perches on the nightstand, beside the bedside lamp.
    b.to = move === 'fly' ? V(11, 7, 3.6) : move === 'swim' ? V(6, 5.5, 7) : SPOTS[n % SPOTS.length].clone();
    // The T. rex goes to the back of the room, by the wall, where it won't stand in front of the others.
    if (move === 'stomp') b.to = V(-3.5, 0, 1.6);
    if (move === 'stomp' || move === 'crawl') events.thuds.push(b.alive + 0.9);
  });
  // The zoo: the rest of the animals arrive together, one after another.
  // Placed by hand round the animals already in the room: big ones at the back, small ones in front, none
  // hiding another from the camera. Each faces into the middle of the room.
  const ZOO_SPOTS = {
    lion: [-0.5, 6.5, 1], elephant: [6.5, 3, -1], tiger: [7.5, 9, -1], penguin: [-3, 16, 1],
    redpanda: [-7.5, 14, 1], fox: [7.5, 15, -1], flamingo: [2.5, 15, -1], turtle: [0, 19, 1],
  };
  const zoo = zooIds.map((id, n) => {
    const c = creature(id);
    const spot = ZOO_SPOTS[id] || [-8 + n * 2.5, 12, 1];
    return c && { c, at: (zooScene?.start ?? 0) + 0.3 + n * 0.2, to: V(spot[0], 0, spot[1]), face: spot[2] };
  }).filter(Boolean);
  if (zooScene) { events.clicks.push(zooScene.start + 0.1); zoo.forEach((z) => events.magic.push(z.at)); }

  /** An animal as it is `lt` seconds after its shadow comes alive: its clip, colour, place and turn. */
  function stateAt(b, lt) {
    const c = b.c;
    c.mixer.setTime(lt);
    const rise = smooth(prog(lt, 0, 0.7));
    ink(c, smooth(prog(lt, 0.25, 1.1)));
    // Out of the wall where the shadow fell: the puppet's middle, through the lamp, onto the wall.
    const start = b.device ? b.to.clone() : onWall(V(HANDS_AT.x, HANDS_AT.y, HANDS_AT.z));
    if (!b.device) start.y -= c.height * 0.5;
    const go = smooth(prog(lt, 0.45, 1.35));
    const pos = start.clone().lerp(b.to, go);
    if (b.move === 'hop') pos.y += Math.abs(Math.sin(prog(lt, 0.45, 1.35) * Math.PI * 2)) * 2.2 * (1 - go * 0.3);
    if (b.move === 'fly') { pos.y += Math.sin(go * Math.PI) * 0.8; pos.x += Math.sin(go * Math.PI * 2) * 1.5; }
    // A small circuit at the height of the nightstand, well below where the headlines are.
    if (b.move === 'swim') { pos.x += Math.sin(lt * 0.9) * 2.4 * go; pos.y += Math.sin(lt * 1.7) * 0.5 * go; pos.z += Math.cos(lt * 0.9) * 1.6 * go; }
    c.outer.position.copy(pos);
    // Flat against the wall at first, filling out as it leaves it.
    c.outer.scale.set(1, 1, 0.06 + 0.94 * rise);
    const facing = b.move === 'swim' ? Math.cos(lt * 0.9) : 1;
    // Once down, it turns part way towards the camera.
    c.outer.rotation.y = (facing < 0 ? Math.PI : 0) + (b.move === 'swim' ? 0 : -0.55 * go);
    if (b.move === 'stomp' && c.roar && lt > 1.6) { c.roar.play(); c.roar.time = lt - 1.6; }
  }
  /** Where an animal really is, and how big, at a moment: its clip may carry it off its origin. */
  function measure(b, lt) {
    stateAt(b, lt);
    b.c.outer.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(b.c.outer, true);
    return { centre: box.getCenter(V(0, 0, 0)), size: box.getSize(V(0, 0, 0)) };
  }

  /* --------------------------------------------------------------- camera --- */

  // Looking at the wall over the hands: the shadow in the middle of the frame, the hands low in it.
  const wallShot = (k, push = 0) => ({
    from: { p: V(0.5 * k, 13, 32 - push), l: V(0, 10.6, 0) },
    to: { p: V(-0.3 * k, 12.8, 30 - push), l: V(0, 10.5, 0) },
  });
  const SHOTS = {
    hop: (k) => ({ from: wallShot(k).from, to: { p: V(-1.5, 8.5, 30), l: V(-3, 5.5, 4) } }),
    fly: (k) => ({ from: wallShot(k).from, to: { p: V(4.5, 11, 29), l: V(6, 8.5, 2) } }),
    crawl: (k) => ({ from: wallShot(k).from, to: { p: V(1.5, 7.5, 33), l: V(1, 4.5, 6) } }),
    stomp: (k) => ({ from: { p: V(1, 13, 37), l: V(-2, 10, 0) }, to: { p: V(-0.5, 11.5, 41), l: V(-3, 8.5, 2) } }),
    swim: (k) => wallShot(k, 2),
    // The phone fills the middle of the frame; round it, the nightstand corner with the parrot, the goldfish swimming.
    device: () => ({ from: { p: V(4.5, 12.5, 31), l: V(6.5, 9.5, 3) }, to: { p: V(3.8, 12, 29), l: V(6.5, 9.2, 3) } }),
    zoo: () => ({ from: { p: V(0, 22, 62), l: V(0, 4.5, 8) }, to: { p: V(-0.6, 21, 59), l: V(0, 4.5, 8) } }),
    // Up to the wall over the animals: the end card's words on the plain wall, the animals at the foot of the frame.
    end: () => ({ from: { p: V(0, 17, 58), l: V(0, 13, 0) }, to: { p: V(0, 17.5, 60), l: V(0, 14.5, 0) } }),
  };
  /** The end of a beat's shot: on the animal where it settles, as far back as its size needs, a little above it. */
  const settle = (b, k, lt) => {
    const { centre, size } = measure(b, lt);
    // Far enough back that all of it is in frame, with room round it. The frame is narrow: at a distance
    // d it is 0.355 d across and 0.63 d high, and the animal should take no more than three quarters of either.
    const d = Math.max(size.x / (0.355 * 0.72), size.y / (0.63 * 0.62), 10) + size.z * 0.5;
    // Looking a little above it, so it sits in the middle of the frame below the headline.
    // ...and a touch to its right, so it sits just left of centre, clear of the apps' buttons on the right.
    const l = centre.clone().add(V(d * 0.022, d * 0.07, 0));
    return { p: l.clone().add(V(1.2 * k, d * 0.3, d)), l };
  };
  const shotFor = (s, i) => {
    const k = i % 2 ? -1 : 1;
    if (s.kind === 'end') return { ...SHOTS.end(), glide: 0.9 };
    if (s.labels?.[0] === 'zoo') return { ...SHOTS.zoo(), glide: 0.9 };
    const b = beats.find((x) => x.s === s);
    if (b?.device) return { ...SHOTS.device(), glide: 0.8 };
    if (!b?.c || b.move === 'swim') return { ...wallShot(k, b?.move === 'swim' ? 2 : 0), glide: 0.8 };
    // On the shadow until the animal is out of the wall, then after it, arriving as it settles.
    const glide = 0.6;
    const to = settle(b, k, Math.max(1.4, s.end - glide - b.alive));
    return { from: wallShot(k).from, to, glide, hold: b.alive - s.start + 0.35, arrive: 1.1 };
  };

  /* --------------------------------------------------------------- update --- */

  const tmp = V(0, 0, 0);
  // For checking a render: where each animal is, and how big, as drawn.
  window.__where = () => beats.filter((b) => b.c).map((b) => {
    const box = new THREE.Box3().setFromObject(b.c.outer, true);
    const c = box.getCenter(V(0, 0, 0)), z = box.getSize(V(0, 0, 0));
    return `${b.id} vis ${b.c.outer.visible} centre ${c.x.toFixed(1)},${c.y.toFixed(1)},${c.z.toFixed(1)} size ${z.x.toFixed(1)},${z.y.toFixed(1)},${z.z.toFixed(1)} to ${b.to.x},${b.to.y},${b.to.z}`;
  }).join(' | ');
  return {
    shotFor,
    events,
    lens: {
      bloom: { strength: 0.1, radius: 0.35, threshold: 2.2 },
      aperture: { hero: 0.0006, statement: 0.0006, device: 0.0018, end: 0.0008 },
    },
    update(t, m) {
      scene.environmentIntensity = m.env;
      const lit = t < lampOn + 0.04 ? 0.55 : 1;
      lamp.color.copy(m.lamp);
      lamp.intensity = 720 * m.lampOn * lit;
      bounce.intensity = 55 * lit;
      bedside.intensity = 34;
      // The big light: on for the zoo, with the catch a switch has.
      const big = zooScene ? (t < zooScene.start + 0.1 ? 0 : t < zooScene.start + 0.16 ? 0.5 : 1) : 0;
      ceiling.intensity = 900 * big;
      moon.color.copy(m.moon);
      moon.intensity = 0.55 * m.moonOn;
      hemi.intensity = m.fill + 0.1 + 0.25 * (zooScene && t > zooScene.start + 0.1 ? 1 : 0);

      // The hands: which puppet they are making now, and how far into it.
      const cur = [...beats].reverse().find((b) => t >= b.s.start - 0.3) || beats[0];
      const prev = cur ? beats[beats.indexOf(cur) - 1] : null;
      for (let slot = 0; slot < 2; slot++) {
        const h = hands[slot];
        if (!cur?.p || cur.device || (zooScene && t >= zooScene.start)) { h.g.visible = false; continue; }
        const target = cur.p.Hands[slot] || null;
        const from = prev?.p?.Hands[slot] || restPose(slot === 1);
        const k = smooth(prog(t, cur.s.start - 0.3, cur.form + 0.5));
        const pose = blend(from, target || restPose(slot === 1), k);
        // A hand the puppet doesn't use drops out of the beam; after the shadow comes alive, both do.
        const unused = !target ? k : 0;
        const away = smooth(prog(t, cur.alive + 0.15, cur.alive + 0.75));
        const back = prev ? 1 - smooth(prog(t, cur.s.start - 0.3, cur.s.start + 0.25)) : 0.45 * (1 - smooth(prog(t, 0, 0.45)));
        const drop = Math.max(unused, away, back);
        const centre = [cur.centre[0] * k + (prev?.centre?.[0] ?? 0) * (1 - k), cur.centre[1] * k + (prev?.centre?.[1] ?? 0) * (1 - k)];
        const pts = solve(pose).map((q) => V(
          HANDS_AT.x + (q[0] - centre[0]) * PALM,
          HANDS_AT.y + (q[1] - centre[1]) * PALM - drop * 9 + Math.sin(t * 1.3 + slot) * 0.04,
          // Pose space's -z is towards the wall, as the room's is.
          HANDS_AT.z + q[2] * PALM + drop * 4,
        ));
        // The palm's normal: across the knuckles from the wrist.
        const normal = pts[5].clone().sub(pts[0]).cross(pts[17].clone().sub(pts[0])).normalize();
        poseHand(h, pts, normal, drop < 0.98);
      }

      // The animals: flat and black on the wall where the shadow is, then out into the room.
      for (const b of beats) {
        const c = b.c;
        if (!c) continue;
        const lt = t - b.alive;
        c.outer.visible = lt > 0;
        if (lt > 0) stateAt(b, lt);
      }
      // The T. rex shakes the room: the picture on the wall swings.
      const stomp = beats.find((b) => b.move === 'stomp');
      if (stomp) {
        const st = t - (stomp.alive + 0.9);
        picture.rotation.z = pictureRest.z + (st > 0 ? 0.16 * Math.exp(-st * 1.6) * Math.sin(st * 9) + 0.07 * smooth(prog(st, 0, 0.4)) : 0);
      }
      for (const z of zoo) {
        const lt = t - z.at;
        z.c.outer.visible = lt > 0;
        if (lt <= 0) continue;
        z.c.mixer.setTime(lt);
        // Pops up where it stands, out of a moment of shadow.
        const k = smooth(prog(lt, 0, 0.35));
        ink(z.c, k);
        z.c.outer.position.copy(z.to);
        z.c.outer.scale.setScalar(Math.max(0.01, eBack(prog(lt, 0, 0.45))));
        // Facing along the room, turned part way towards the camera.
        z.c.outer.rotation.y = z.face > 0 ? -0.7 : Math.PI + 0.7;
      }
    },
  };
}
