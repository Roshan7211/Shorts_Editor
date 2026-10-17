/*
 * The street world: a British high street after closing time, in the rain.
 * Shops face each other across a wet road with double yellow lines; heritage
 * shopfronts with gold-lettered fascias, brick above, lamp posts, puddles
 * holding the light.
 *
 * Every scene between the hook and the end card is a shop, alternating sides
 * of the street, and the camera crosses the road to each — turning through
 * the length of the street on the way. A scene's first label is its fascia.
 * In its window, behind rain on the glass, stands a portrait display: a page
 * many screens tall scrolls down as a phone would; other pictures are shown
 * in turn; a square picture is the product's icon, which the page shows
 * beside its name. A shop with no pictures is the viewer's own: a paper price
 * tag (the scene's second and third labels) swings in its window, and on the
 * end card its neon OPEN sign buzzes on, the card on its door turns from
 * CLOSED to OPEN and the bell rings.
 *
 * One unit is fifteen centimetres; every frame is a pure function of t.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { V, canvasTexture, clamp, col, mixCol, prog, rng, smooth, studio } from './common3d.js';

/** A shop's frontage, the road between the two rows, and how far apart shops are along the street. */
const SHOP_W = 32, PAVE = 17, ROAD = 46, STEP = SHOP_W;
/** The far side of the street: where its shopfronts stand. */
const FAR = PAVE * 2 + ROAD;
/** The window: from the stallriser to the transom, and across. */
const WIN = { x0: -14.5, x1: 7.5, y0: 3.3, y1: 19.3 };
/** The display inside it: as tall as this, its middle this high, this far behind the glass. */
const SCREEN_H = 7.6, SCREEN_Y = 10.2, SCREEN_Z = -2.6;
/** The middle of the door, across the shopfront. */
const DOOR_X = (WIN.x1 + SHOP_W / 2 - 1.8) / 2 + 0.45;
const FOV = 35;
const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Avenir Next", "Helvetica Neue", Helvetica, sans-serif';
/** Shopfronts are painted in heritage colours; the viewer's own in the brand's. */
const PAINTS = ['#17352E', '#3B1418', '#14213A', '#1A1A1C'];

export function streetMoods(P) {
  const m = (a, b, k) => mixCol(a, b, k).getStyle();
  return {
    //       sky and fog,               street lamps,      how hard it rains, how bright the shops are
    rain:     { sky: '#0B0F18', fog: '#141A26', lamp: '#FFC98A', lampOn: 1.0, rain: 1.0, shop: 1.0, hemi: 0.16, env: 0.4 },
    night:    { sky: '#090C14', fog: '#11161F', lamp: '#FFC98A', lampOn: 1.0, rain: 0.55, shop: 1.0, hemi: 0.14, env: 0.38 },
    overcast: { sky: '#121620', fog: '#1A202C', lamp: '#FFD7A6', lampOn: 0.9, rain: 0.7, shop: 0.95, hemi: 0.2, env: 0.42 },
    golden:   { sky: m('#1A1420', '#FF9A50', 0.12), fog: '#20181E', lamp: '#FFC07A', lampOn: 1.05, rain: 0.35, shop: 1.05, hemi: 0.2, env: 0.42 },
    clear:    { sky: '#0C1220', fog: '#151C2A', lamp: '#FFD7A6', lampOn: 1.0, rain: 0.15, shop: 1.0, hemi: 0.18, env: 0.4 },
  };
}

/** The road and pavements, wet: a dim, smeared reflection of the lights, strongest at a glancing angle. */
const WetShader = {
  name: 'WetStreet',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uStrength: { value: 0.8 }, uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 world = modelMatrix * vec4(position, 1.0);
      vWorld = world.xyz;
      gl_Position = projectionMatrix * viewMatrix * world;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uStrength, uTime;
    varying vec4 vUv;
    varying vec3 vWorld;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
    }
    void main() {
      vec3 toCamera = normalize(cameraPosition - vWorld);
      float fresnel = 0.25 + 0.75 * pow(1.0 - clamp(toCamera.y, 0.0, 1.0), 2.0);
      // Puddles: where the ground is lower the water lies still and the reflection is sharp.
      float puddle = smoothstep(0.55, 0.7, noise(vWorld.xz * 0.06) * 0.7 + noise(vWorld.xz * 0.21) * 0.3);
      vec2 uv = vUv.xy / vUv.w;
      // Rain lands on the water: rings that move the reflection about.
      vec2 cell = floor(vWorld.xz * 0.5);
      float phase = fract(uTime * 1.3 + hash(cell));
      float ring = sin(length(fract(vWorld.xz * 0.5) - 0.5) * 40.0 - phase * 20.0) * (1.0 - phase) * 0.0016;
      float smear = mix(0.0075, 0.0012, puddle);
      vec3 c = vec3(0.0);
      for (int i = -3; i <= 3; i++) {
        float k = float(i);
        c += texture2D(tDiffuse, uv + vec2(ring + k * smear * 0.25, ring + k * smear)).rgb * (1.0 - abs(k) / 4.0);
      }
      c /= 4.0;
      gl_FragColor = vec4(c, clamp(fresnel * uStrength * mix(0.55, 1.0, puddle), 0.0, 1.0));
    }`,
};

/** Asphalt: dark, with grit and the patches where it has been dug up and filled. */
function asphaltTexture(seed) {
  const r = rng(seed);
  const tex = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#26272A';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '70,70,74'},${0.08 + r() * 0.1})`;
      g.fillRect(r() * w, r() * h, 60 + r() * 220, 40 + r() * 160);
    }
    for (let i = 0; i < 9000; i++) {
      const v = r() < 0.5 ? 0 : 120;
      g.fillStyle = `rgba(${v},${v},${v + 4},${0.1 + r() * 0.25})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** York stone paving: slabs in courses, each a slightly different grey. */
function pavingTexture(seed) {
  const r = rng(seed);
  const tex = canvasTexture(1024, 512, (g, w, h) => {
    g.fillStyle = '#1C1C1E';
    g.fillRect(0, 0, w, h);
    const rows = 4;
    for (let row = 0; row < rows; row++) {
      let x = -r() * 120;
      while (x < w) {
        const sw = 160 + r() * 140, v = 78 + r() * 26;
        g.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
        g.fillRect(x + 3, row * (h / rows) + 3, sw - 6, h / rows - 6);
        for (let k = 0; k < 180; k++) {
          g.fillStyle = `rgba(0,0,0,${r() * 0.15})`;
          g.fillRect(x + r() * sw, row * (h / rows) + r() * (h / rows), 2, 2);
        }
        x += sw;
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** London stock brick in Flemish bond, with soot. */
function brickTexture(seed) {
  const r = rng(seed);
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#4A4038';
    g.fillRect(0, 0, w, h);
    const bh = 32, bw = 64;
    for (let row = 0; row < h / bh; row++) {
      for (let x = -(row % 2) * bw / 2; x < w; x += bw) {
        const v = r();
        g.fillStyle = `rgb(${110 + v * 50},${80 + v * 34},${58 + v * 22})`;
        g.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
        g.fillStyle = `rgba(20,14,10,${r() * 0.35})`;
        g.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
      }
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Rain on a window: beads, a few drops that have run, all lit from the room behind. */
function dropletTexture(seed) {
  const r = rng(seed);
  return canvasTexture(1024, 1024, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, rad = 1.5 + r() * r() * 7;
      const grad = g.createRadialGradient(x - rad * 0.3, y - rad * 0.3, 0, x, y, rad);
      grad.addColorStop(0, 'rgba(255,255,255,.55)');
      grad.addColorStop(0.6, 'rgba(200,210,230,.12)');
      grad.addColorStop(1, 'rgba(0,0,0,.18)');
      g.fillStyle = grad;
      g.beginPath();
      g.ellipse(x, y, rad, rad * 1.15, 0, 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 26; i++) {
      const x = r() * w, y0 = r() * h * 0.6, len = 80 + r() * 300;
      g.strokeStyle = 'rgba(220,228,240,.16)';
      g.lineWidth = 1.5 + r() * 2;
      g.beginPath();
      g.moveTo(x, y0);
      for (let y = y0; y < y0 + len; y += 12) g.lineTo(x + Math.sin(y * 0.05 + i) * 3, y);
      g.stroke();
    }
  });
}

/** A fascia: the shop's name in gold leaf, shaded, on its paint. */
function fasciaTexture(text, paint) {
  return canvasTexture(2048, 256, (g, w, h) => {
    g.fillStyle = paint;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(217,180,90,.7)';
    g.lineWidth = 6;
    g.strokeRect(22, 22, w - 44, h - 44);
    let size = 150;
    g.font = `700 ${size}px ${SERIF}`;
    while (g.measureText(text).width > w - 260 && size > 60) { size -= 6; g.font = `700 ${size}px ${SERIF}`; }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillText(text, w / 2 + 5, h / 2 + 9);
    const gold = g.createLinearGradient(0, h * 0.25, 0, h * 0.75);
    gold.addColorStop(0, '#F6DE9A');
    gold.addColorStop(0.5, '#C99A3E');
    gold.addColorStop(1, '#8E6A24');
    g.fillStyle = gold;
    g.fillText(text, w / 2, h / 2 + 4);
  });
}

/** The card that hangs in a shop door: CLOSED on one side, OPEN on the other. */
function doorCardTexture(word, paint) {
  return canvasTexture(512, 256, (g, w, h) => {
    g.fillStyle = '#F3EEE2';
    g.beginPath();
    g.roundRect(8, 8, w - 16, h - 16, 26);
    g.fill();
    g.strokeStyle = paint;
    g.lineWidth = 10;
    g.stroke();
    g.fillStyle = paint;
    g.font = `700 112px ${SERIF}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(word, w / 2, h / 2 + 6);
  });
}

/** The price tag in the window: card, string hole, and the offer written on it in marker. */
function tagTexture(lines, accent) {
  return canvasTexture(900, 1200, (g, w, h) => {
    g.fillStyle = '#F5EFE0';
    g.fillRect(0, 0, w, h);
    // Card has grain.
    const r = rng(7);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(120,100,60,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.textAlign = 'center';
    g.fillStyle = '#1D1B18';
    g.font = `600 92px ${SANS}`;
    if ('letterSpacing' in g) g.letterSpacing = '8px';
    g.fillText((lines[0] || '').toUpperCase(), w / 2, 430);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.fillStyle = accent;
    let size = 360;
    g.font = `800 ${size}px ${SANS}`;
    while (g.measureText(lines[1] || '').width > w - 90 && size > 120) { size -= 10; g.font = `800 ${size}px ${SANS}`; }
    g.fillText(lines[1] || '', w / 2, 800);
    g.fillStyle = '#3A3630';
    g.font = `500 54px ${SANS}`;
    g.fillText(lines[2] || '', w / 2, 1010);
  });
}

/** A neon sign: the word in a tube, drawn bright so the lens's glow takes it. */
function neonTexture(word, colour) {
  return canvasTexture(1024, 384, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `400 230px "Snell Roundhand", "Brush Script MT", ${SERIF}`;
    g.shadowColor = colour;
    g.shadowBlur = 40;
    g.strokeStyle = colour;
    g.lineWidth = 16;
    g.strokeText(word, w / 2, h / 2);
    g.shadowBlur = 0;
    g.strokeStyle = '#FFFFFF';
    g.lineWidth = 5;
    g.strokeText(word, w / 2, h / 2);
  });
}

export function buildStreet(ctx) {
  const { scene, P, scenes, theme, renderer } = ctx;
  const events = { swishes: [], bells: [], buzzes: [], clunks: [] };
  const loader = new THREE.TextureLoader();
  const load = (src) => {
    const tex = loader.load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };
  const rand = rng(theme.seed);

  /* ------------------------------------------------------------ the shops --- */

  const shopScenes = scenes.filter((s) => s.kind !== 'hero' && s.kind !== 'end');
  const ending = scenes.find((s) => s.kind === 'end');
  const shops = shopScenes.map((s, k) => {
    const icon = s.images.find((im) => im.w && im.w === im.h);
    const pictures = s.images.filter((im) => im !== icon);
    const page = pictures.find((im) => im.h > im.w * 3);
    const prints = page ? [] : pictures;
    const aspect = page ? 0.5625 : prints.length ? prints[0].w / prints[0].h : 0.75;
    // Alternate sides of the street, so the camera crosses the road to each.
    const north = k % 2 === 0;
    return {
      s, k, north, page, prints, own: !pictures.length, aspect,
      x: k * STEP, sign: (s.labels[0] || s.eyebrow.split('·').pop() || s.headline).trim().toUpperCase(),
      paint: !pictures.length ? mixCol(P.primary, '#000000', 0.45).getStyle() : PAINTS[k % PAINTS.length],
    };
  });
  const span = shops.length * STEP + 60;

  /* ------------------------------------------------------------ the street --- */

  scene.background = col('#0B0F18');
  scene.environment = studio(renderer, P.accent);
  scene.fog = new THREE.FogExp2('#141A26', 0.0065);
  const hemi = new THREE.HemisphereLight('#7D8AA8', '#1A140F', 0.16);
  scene.add(hemi);
  // The sky over the rooftops: cloud lit orange from below by the town.
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(span * 4, 260), new THREE.MeshBasicMaterial({
    fog: false,
    map: canvasTexture(64, 512, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#070A12');
      grad.addColorStop(0.65, '#151827');
      grad.addColorStop(1, '#3A2A28');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
    }),
  }));
  sky.position.set(span / 2, 100, -160);
  scene.add(sky);
  const skyFar = sky.clone();
  skyFar.rotation.y = Math.PI;
  skyFar.position.set(span / 2, 100, FAR + 160);
  scene.add(skyFar);
  const skyEnd = sky.clone();
  skyEnd.rotation.y = -Math.PI / 2;
  skyEnd.position.set(span + 220, 100, FAR / 2);
  scene.add(skyEnd);

  const asphalt = asphaltTexture(theme.seed);
  asphalt.repeat.set(span / 60, 1);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(span + 400, ROAD), new THREE.MeshStandardMaterial({ map: asphalt, roughness: 0.6, envMapIntensity: 0.3 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(span / 2, 0, PAVE + ROAD / 2);
  road.receiveShadow = true;
  scene.add(road);
  const paving = pavingTexture(theme.seed + 3);
  paving.repeat.set(span / 30, 1);
  const kerbMat = new THREE.MeshStandardMaterial({ color: '#77746E', roughness: 0.6 });
  for (const z of [PAVE / 2, FAR - PAVE / 2]) {
    // Wet stone: dark and glossy. The mirror is the road's; the pavement shines by the lights alone.
    const pave = new THREE.Mesh(new THREE.BoxGeometry(span + 400, 1, PAVE), [kerbMat, kerbMat, new THREE.MeshStandardMaterial({ map: paving, color: '#9A9A9E', roughness: 0.22, metalness: 0.05, envMapIntensity: 0.6 }), kerbMat, kerbMat, kerbMat]);
    pave.position.set(span / 2, -0.5 + 1, z);
    pave.receiveShadow = true;
    scene.add(pave);
  }
  // Double yellow lines along both kerbs, and the white line down the middle.
  const lineMat = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
  for (const z of [PAVE + 1.2, PAVE + 2.0, FAR - PAVE - 1.2, FAR - PAVE - 2.0]) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(span + 400, 0.45), lineMat('#D9A520'));
    l.rotation.x = -Math.PI / 2;
    l.position.set(span / 2, 0.02, z);
    scene.add(l);
  }
  for (let x = -100; x < span + 200; x += 18) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.5), lineMat('#C9C6BE'));
    l.rotation.x = -Math.PI / 2;
    l.position.set(x, 0.02, PAVE + ROAD / 2);
    scene.add(l);
  }
  // The wet: a mirror over the road, laid on it.
  const roadWet = new Reflector(new THREE.PlaneGeometry(span + 400, ROAD), { textureWidth: 540, textureHeight: 960, shader: WetShader, multisample: 0 });
  roadWet.material.transparent = true;
  roadWet.rotation.x = -Math.PI / 2;
  roadWet.position.set(span / 2, 0.04, PAVE + ROAD / 2);
  // The lens draws the scene again for depth and occlusion; those passes needn't redraw the reflection.
  const reflect = roadWet.onBeforeRender;
  roadWet.onBeforeRender = function (r, s, c) { if (!s.overrideMaterial) reflect.call(this, r, s, c); };
  scene.add(roadWet);

  /* -------------------------------------------------------- the buildings --- */

  const brick = brickTexture(theme.seed + 5);
  const brickMat = new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 });
  brick.repeat.set(SHOP_W / 12, 27 / 12);
  const stone = new THREE.MeshStandardMaterial({ color: '#B8B0A2', roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#0E0F12', roughness: 0.5 });
  const sashMat = new THREE.MeshStandardMaterial({ color: '#E8E4DA', roughness: 0.6 });

  /** One building on the street: brick above, a shopfront below, facing the road. */
  function building(x, north, paint, sign, upperLit, lit = true) {
    const g = new THREE.Group();
    g.position.set(x, 1, north ? 0 : FAR);
    if (!north) g.rotation.y = Math.PI;
    scene.add(g);
    // Brick from the top of the shopfront up; below it, the shop itself, behind its glass.
    const block = new THREE.Mesh(new THREE.BoxGeometry(SHOP_W, 27, 14), brickMat);
    block.position.set(0, 25 + 13.5, -7.4);
    block.receiveShadow = true;
    g.add(block);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(SHOP_W + 0.6, 1.2, 1.2), stone);
    cornice.position.set(0, 52, -0.2);
    g.add(cornice);
    // Two sash windows upstairs, one of them lit, perhaps.
    [-7, 7].forEach((wx, n) => {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(6.4, 10.4, 0.5), sashMat);
      frame.position.set(wx, 35, -0.35);
      g.add(frame);
      const lit = upperLit[n];
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 9.6), new THREE.MeshStandardMaterial({
        color: lit ? '#FFC788' : '#0A0C12', emissive: lit ? '#FFB060' : '#000000', emissiveIntensity: lit ? 0.55 : 0, roughness: 0.15, metalness: 0.4,
      }));
      pane.position.set(wx, 35, -0.05);
      g.add(pane);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.35, 0.3), sashMat);
      bar.position.set(wx, 35, 0.05);
      g.add(bar);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.6, 1.2), stone);
      sill.position.set(wx, 29.6, 0.2);
      g.add(sill);
    });
    // The shopfront: pilasters, a fascia with its cornice, the stallriser and the door.
    const paintMat = new THREE.MeshStandardMaterial({ color: paint, roughness: 0.32, envMapIntensity: 0.8 });
    for (const px of [-SHOP_W / 2 + 0.9, SHOP_W / 2 - 0.9]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.8, 21, 1.0), paintMat);
      p.position.set(px, 10.5, 0.4);
      g.add(p);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 1.6), paintMat);
      cap.position.set(px, 22.4, 0.6);
      g.add(cap);
    }
    const fascia = new THREE.Mesh(new THREE.BoxGeometry(SHOP_W - 3.6, 3.6, 0.8), paintMat);
    fascia.position.set(0, 22.4, 0.5);
    g.add(fascia);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(SHOP_W - 4.2, 3.2), new THREE.MeshStandardMaterial({ map: fasciaTexture(sign, paint), roughness: 0.3, metalness: 0.15, envMapIntensity: 1 }));
    board.position.set(0, 22.4, 0.92);
    g.add(board);
    const top = new THREE.Mesh(new THREE.BoxGeometry(SHOP_W + 1, 0.8, 2.2), paintMat);
    top.position.set(0, 24.6, 0.9);
    g.add(top);
    const riser = new THREE.Mesh(new THREE.BoxGeometry(WIN.x1 - WIN.x0, WIN.y0, 0.8), paintMat);
    riser.position.set((WIN.x0 + WIN.x1) / 2, WIN.y0 / 2, 0.3);
    g.add(riser);
    const transom = new THREE.Mesh(new THREE.BoxGeometry(SHOP_W - 3.6, 0.9, 0.7), paintMat);
    transom.position.set(0, WIN.y1 + 0.45, 0.3);
    g.add(transom);
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.9, WIN.y1, 0.7), paintMat);
    mullion.position.set(WIN.x1 + 0.45, WIN.y1 / 2, 0.3);
    g.add(mullion);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(WIN.x1 - WIN.x0 + 0.6, 0.35, 1.2), paintMat);
    sill.position.set((WIN.x0 + WIN.x1) / 2, WIN.y0 + 0.17, 0.5);
    g.add(sill);
    // Fascia lights: a brass trough lamp over each end of the sign.
    for (const lx of [-9, 9]) {
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 8), new THREE.MeshStandardMaterial({ color: '#8A6A2E', metalness: 0.9, roughness: 0.3 }));
      arm.rotation.x = Math.PI / 2;
      arm.position.set(lx, 25.4, 1.6);
      g.add(arm);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.6, 0.9, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#8A6A2E', metalness: 0.9, roughness: 0.3, side: THREE.DoubleSide }));
      head.position.set(lx, 25.3, 2.6);
      g.add(head);
    }
    // Only the shops in the story have their signs lit: every light costs every pixel.
    let signLight = null;
    if (lit) {
      signLight = new THREE.SpotLight('#FFD9A0', 0, 14, 0.9, 0.7, 1.4);
      signLight.position.set(0, 26.5, 3.5);
      signLight.target.position.set(0, 22, 0);
      g.add(signLight, signLight.target);
    }
    return { g, signLight, paintMat };
  }

  for (const shop of shops) {
    const lit = [rand() < 0.5, rand() < 0.4];
    const b = building(shop.x, shop.north, shop.paint, shop.sign, lit);
    Object.assign(shop, b);
    const g = shop.g;
    const wx = (WIN.x0 + WIN.x1) / 2, ww = WIN.x1 - WIN.x0, wh = WIN.y1 - WIN.y0;
    // The room behind the window: walls in a warm wash, a wooden floor.
    const room = new THREE.Mesh(new THREE.BoxGeometry(SHOP_W - 2, 21, 12), new THREE.MeshStandardMaterial({ color: '#2E2620', roughness: 0.9, side: THREE.BackSide }));
    room.position.set(0, 10.5, -6.2);
    room.receiveShadow = true;
    g.add(room);
    // A shop, not a box: a pendant over the display, shelves on the back wall, a plant in the corner.
    const wood = new THREE.MeshStandardMaterial({ color: '#5A3F2A', roughness: 0.6 });
    const pendantY = 18.2;
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), dark);
    cord.position.set(wx, pendantY + 1.3, -4.5);
    g.add(cord);
    const lampShade = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.2, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#1E2A24', metalness: 0.5, roughness: 0.35, side: THREE.DoubleSide }));
    lampShade.position.set(wx, pendantY, -4.5);
    g.add(lampShade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD7A0').multiplyScalar(2.2) }));
    bulb.position.set(wx, pendantY - 0.55, -4.5);
    g.add(bulb);
    for (const [sx, sy] of [[wx - 8.5, 11], [wx - 8.5, 15], [wx + 7.5, 12.5]]) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.3, 1.6), wood);
      shelf.position.set(sx, sy, -11.3);
      g.add(shelf);
      for (let n = 0; n < 3; n++) {
        const h = 0.8 + rand() * 1.2;
        const item = new THREE.Mesh(new THREE.BoxGeometry(0.7 + rand() * 0.6, h, 0.9), new THREE.MeshStandardMaterial({ color: ['#B8A27E', '#6E7F73', '#8C4B3C', '#D8D2C4'][(n + shop.k) % 4], roughness: 0.7 }));
        item.position.set(sx - 1.5 + n * 1.5, sy + 0.15 + h / 2, -11.3);
        g.add(item);
      }
    }
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.7, 1.8, 20), new THREE.MeshStandardMaterial({ color: '#B5654A', roughness: 0.8 }));
    pot.position.set(wx + 8, 0.9, -7);
    g.add(pot);
    for (let n = 0; n < 7; n++) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: '#2F5A36', roughness: 0.7 }));
      leaf.scale.set(0.5, 1.5, 0.12);
      leaf.position.set(wx + 8 + Math.sin(n * 2.4) * 0.8, 3 + rand() * 1.6, -7 + Math.cos(n * 2.4) * 0.8);
      leaf.rotation.set(Math.sin(n) * 0.5, n * 0.9, Math.cos(n * 1.7) * 0.6);
      g.add(leaf);
    }
    shop.inside = new THREE.PointLight('#FFD3A0', 0, 26, 1.7);
    shop.inside.position.set(wx, pendantY - 1.2, -4.5);
    g.add(shop.inside);
    // Light from the window falls out across the wet pavement.
    shop.spill = new THREE.SpotLight('#FFD3A0', 0, 40, 0.8, 0.9, 1.3);
    shop.spill.position.set(wx, 14, -1.5);
    shop.spill.target.position.set(wx, 0, 12);
    g.add(shop.spill, shop.spill.target);

    // The display: a portrait screen on a floor stand, or, in the viewer's shop, the price tag.
    if (!shop.own) {
      const sw = SCREEN_H * shop.aspect;
      const bezel = new THREE.Mesh(new RoundedBoxGeometry(sw + 0.5, SCREEN_H + 0.5, 0.45, 3, 0.12), dark);
      bezel.position.set(wx, SCREEN_Y, SCREEN_Z - 0.25);
      g.add(bezel);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, SCREEN_Y - SCREEN_H / 2, 12), dark);
      pole.position.set(wx, (SCREEN_Y - SCREEN_H / 2) / 2, SCREEN_Z - 0.4);
      g.add(pole);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 0.25, 32), dark);
      foot.position.set(wx, 0.12, SCREEN_Z - 0.4);
      g.add(foot);
      shop.faces = [];
      const face = (map) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, SCREEN_H), new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: true, fog: false }));
        m.position.set(wx, SCREEN_Y, SCREEN_Z + 0.002 * shop.faces.length);
        g.add(m);
        shop.faces.push(m);
        return m;
      };
      if (shop.page) {
        const tex = load(shop.page.src);
        const view = Math.min(1, (shop.page.w / shop.aspect) / shop.page.h);
        tex.repeat.set(1, view);
        tex.offset.set(0, 1 - view);
        shop.scroll = { tex, view };
        face(tex);
      } else {
        shop.prints.forEach((im) => face(load(im.src)));
      }
      shop.glow = new THREE.PointLight('#E8EEFF', 0, 12, 2);
      shop.glow.position.set(wx, SCREEN_Y, SCREEN_Z + 2.5);
      g.add(shop.glow);
    } else {
      // A big card price tag on a string from the top of the window.
      const tagW = 5.1, tagH = 6.8, STRING = 5.2;
      const lines = [shop.s.labels[1] || 'Offers from', shop.s.labels[2] || '', shop.s.labels[3] || ''];
      shop.tag = new THREE.Group();
      shop.tag.position.set(wx, WIN.y1 - 1.2, -1.4);
      g.add(shop.tag);
      const card = new THREE.Mesh(new THREE.BoxGeometry(tagW, tagH, 0.08), [
        new THREE.MeshStandardMaterial({ color: '#E9E1CE' }), new THREE.MeshStandardMaterial({ color: '#E9E1CE' }),
        new THREE.MeshStandardMaterial({ color: '#E9E1CE' }), new THREE.MeshStandardMaterial({ color: '#E9E1CE' }),
        new THREE.MeshStandardMaterial({ map: tagTexture(lines, P.primary), color: '#BDB6A8', roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ color: '#E9E1CE', roughness: 0.8 }),
      ]);
      card.position.y = -STRING - tagH / 2;
      card.castShadow = true;
      shop.tag.add(card);
      const hole = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.42, 24), new THREE.MeshStandardMaterial({ color: '#B89A5A', metalness: 0.8, roughness: 0.3 }));
      hole.position.set(0, -STRING - 0.6, 0.05);
      shop.tag.add(hole);
      const string = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, STRING, 6), new THREE.MeshStandardMaterial({ color: '#8C7A5A' }));
      string.position.y = -STRING / 2;
      shop.tag.add(string);
      shop.tagLight = new THREE.SpotLight('#FFF0D8', 0, 30, 0.45, 0.6, 1.4);
      shop.tagLight.position.set(wx, WIN.y1 + 0.5, 3);
      shop.tagLight.target.position.set(wx, WIN.y1 - 10, -1.4);
      g.add(shop.tagLight, shop.tagLight.target);
      // Its neon OPEN, top corner of the window, and the card on the door.
      shop.neon = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.25), new THREE.MeshBasicMaterial({ map: neonTexture('Open', P.accent), transparent: true, toneMapped: false, depthWrite: false, fog: false, color: '#000000' }));
      shop.neon.position.set(WIN.x0 + 4.6, WIN.y1 - 2.1, -0.6);
      g.add(shop.neon);
      shop.neonLight = new THREE.PointLight(P.accent, 0, 14, 2);
      shop.neonLight.position.set(WIN.x0 + 4.6, WIN.y1 - 2.1, 1.2);
      g.add(shop.neonLight);
    }

    // The glass, with the rain on it.
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshPhysicalMaterial({ color: '#AFC3D6', roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.1, envMapIntensity: 1.4, depthWrite: false }));
    glass.position.set(wx, WIN.y0 + wh / 2, 0.05);
    g.add(glass);
    const drops = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), new THREE.MeshBasicMaterial({ map: dropletTexture(theme.seed + shop.k), transparent: true, opacity: 0.6, depthWrite: false }));
    drops.position.set(wx, WIN.y0 + wh / 2, 0.08);
    g.add(drops);

    // The door: glass in a painted frame, a brass handle, the card on its string.
    const door = new THREE.Group();
    door.position.set(DOOR_X, 0, -0.6);
    g.add(door);
    const dw = SHOP_W / 2 - 1.8 - WIN.x1 - 0.9;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(dw, 18.5, 0.5), shop.paintMat);
    doorFrame.position.y = 9.25;
    door.add(doorFrame);
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(dw - 1.6, 11), new THREE.MeshStandardMaterial({ color: '#2A2420', roughness: 0.1, metalness: 0.4, emissive: '#3A2A1A', emissiveIntensity: 0.4 }));
    doorGlass.position.set(0, 11.6, 0.27);
    door.add(doorGlass);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.4, 10), new THREE.MeshStandardMaterial({ color: '#C9A24A', metalness: 1, roughness: 0.25 }));
    handle.position.set(-dw / 2 + 0.8, 9.5, 0.55);
    door.add(handle);
    if (shop.own) {
      shop.doorCard = new THREE.Group();
      shop.doorCard.position.set(0, 13.5, 0.45);
      door.add(shop.doorCard);
      const face = (word, ry) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshStandardMaterial({ map: doorCardTexture(word, shop.paint), roughness: 0.7, side: THREE.FrontSide }));
        m.rotation.y = ry;
        m.position.z = ry ? -0.01 : 0.01;
        shop.doorCard.add(m);
      };
      face('CLOSED', 0);
      face('OPEN', Math.PI);
    }
  }

  // Buildings beyond the shops, both ends of the street and between, unlit downstairs.
  const fill = [];
  for (let x = -SHOP_W * 4; x < span + SHOP_W * 5; x += SHOP_W) {
    for (const north of [true, false]) {
      if (shops.some((s) => s.north === north && Math.abs(s.x - x) < SHOP_W * 0.5)) continue;
      const b = building(x, north, ['#22262B', '#2B2420', '#1E2826'][fill.length % 3], ['BAKERY', 'FLORIST', 'BARBERS', 'TO LET', 'BOOKS', 'NEWSAGENT', 'DELI', 'HARDWARE'][fill.length % 8], [rand() < 0.35, rand() < 0.3], false);
      const shutter = new THREE.Mesh(new THREE.PlaneGeometry(SHOP_W - 3.6, 19), new THREE.MeshStandardMaterial({ color: '#2C2E33', roughness: 0.55, metalness: 0.5 }));
      shutter.position.set(0, 9.5, 0.2);
      b.g.add(shutter);
      fill.push(b);
    }
  }

  // Lamp posts on the kerb edges, one between each pair of shops.
  const lamps = [];
  const iron = new THREE.MeshStandardMaterial({ color: '#141519', metalness: 0.6, roughness: 0.45 });
  for (let x = -SHOP_W; x < span + SHOP_W; x += SHOP_W * 2) {
    for (const north of [true, false]) {
      const lx = x + (north ? SHOP_W : 0) + SHOP_W / 2;
      const z = north ? PAVE - 1.6 : FAR - PAVE + 1.6;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.5, 34, 12), iron);
      post.position.set(lx, 18, z);
      scene.add(post);
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 0.7, 2.6, 6), new THREE.MeshStandardMaterial({ color: '#FFE2B0', emissive: '#FFC98A', emissiveIntensity: 2.2 }));
      lantern.position.set(lx, 35.6, z);
      scene.add(lantern);
      const capM = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.4, 6), iron);
      capM.position.set(lx, 37.6, z);
      scene.add(capM);
      const light = new THREE.PointLight('#FFC98A', 0, 70, 1.5);
      light.position.set(lx, 34, z);
      scene.add(light);
      lamps.push({ light, lantern });
    }
  }

  /* ----------------------------------------------------------------- rain --- */

  const DROPS = 26000;
  const box = { x0: -40, x1: span + 60, y1: 60, z0: -4, z1: FAR + 4 };
  const pos = new Float32Array(DROPS * 6);
  const seeds = [];
  for (let i = 0; i < DROPS; i++) seeds.push([box.x0 + rand() * (box.x1 - box.x0), rand() * box.y1, box.z0 + rand() * (box.z1 - box.z0), 0.85 + rand() * 0.3]);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#9FB0C8', transparent: true, opacity: 0.32, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);
  const FALL = 62, LEN = 1.1, WIND = 0.18;

  /* --------------------------------------------------------------- timing --- */

  const own = shops.find((s) => s.own);
  for (const shop of shops) shop.on = shop.own ? shop.s.start + 0.5 : 0;
  if (own) events.clunks.push(own.on);
  const neonOn = ending ? ending.start + 0.7 : 1e9;
  const flipAt = ending ? ending.start + 1.3 : 1e9;
  if (ending && own) { events.buzzes.push(neonOn); events.bells.push(flipAt); }
  /** A fluorescent tube's start: a stutter, then on. */
  const flicker = (t, at) => (t < at ? 0 : t < at + 0.06 ? 0.7 : t < at + 0.12 ? 0.1 : t < at + 0.2 ? 0.9 : t < at + 0.26 ? 0.3 : 1);

  /* --------------------------------------------------------------- camera --- */

  const tanHalf = Math.tan((FOV * Math.PI) / 360);
  /** The display's middle, in the world. */
  const displayAt = (shop) => {
    const wx = (WIN.x0 + WIN.x1) / 2;
    return shop.north ? V(shop.x + wx, 1 + SCREEN_Y, SCREEN_Z) : V(shop.x - wx, 1 + SCREEN_Y, FAR - SCREEN_Z);
  };
  /** Squarely in front of a shop's display, `d` away, with its middle `y` pixels down the frame and `x` across. */
  const facing = (shop, d, x, y) => {
    const c = displayAt(shop), k = 1920 / (2 * d * tanHalf);
    const side = shop.north ? 1 : -1;
    const dx = ((540 - x) / k) * side, dy = (y - 960) / k;
    return { p: V(c.x + dx, c.y + dy, c.z + side * d), l: V(c.x + dx, c.y + dy, c.z) };
  };
  const shopShot = (shop, k) => {
    // The display fills the frame from under the headline to above the apps' caption;
    // the viewer's own window is framed a little wider, for the tag and the neon.
    const d1 = shop.own ? 30 : (1920 * SCREEN_H) / (900 * 2 * tanHalf);
    const y = shop.own ? 1000 : 1040;
    const from = facing(shop, d1 * 1.18, 520 + 24 * k, y);
    const to = facing(shop, d1, 520, y);
    return { from, to, glide: 1.25, turn: true };
  };
  const first = shops[0] || { x: 0 };
  const SHOTS = {
    // Down the street from the kerb, close to the first row of shops: a tall, narrow frame sees a
    // street only along its length, its shopfronts stacked one behind another, sinking to eye height.
    hero: () => ({
      from: { p: V(first.x - 120, 22, PAVE + 7), l: V(first.x + 60, 10, PAVE - 3) },
      to: { p: V(first.x - 104, 9, PAVE + 7), l: V(first.x + 70, 9, PAVE - 3) },
      glide: 1.3,
      turn: true,
    }),
    // Back across the road and up from the viewer's own shop: its window high in the frame, the wet road below.
    // The viewer's shop door, its card high in the frame: CLOSED turns to OPEN over the end card,
    // and the dark of the door below carries the name and the button.
    end: () => {
      const shop = own || shops[shops.length - 1];
      const side = shop.north ? 1 : -1;
      const card = V(shop.x + side * DOOR_X, 1 + 13.5, shop.north ? 0.15 : FAR - 0.15);
      const at = (d, y) => {
        const k = 1920 / (2 * d * tanHalf), dy = (y - 960) / k;
        return { p: V(card.x, card.y + dy, card.z + side * d), l: V(card.x, card.y + dy, card.z) };
      };
      return { from: at(19, 470), to: at(23, 450) };
    },
  };
  const shotFor = (s, i) => {
    if (s.kind === 'hero') return SHOTS.hero();
    if (s.kind === 'end') return SHOTS.end();
    return shopShot(shops.find((sh) => sh.s === s), i % 2 ? -1 : 1);
  };
  // A car goes by on the wet road each time the camera crosses it.
  scenes.forEach((s, i) => { if (i < scenes.length - 1) events.swishes.push(s.end - 0.9); });

  /* --------------------------------------------------------------- update --- */

  return {
    shotFor,
    events,
    noEndIcon: true,
    lens: {
      bloom: { strength: 0.38, radius: 0.55, threshold: 1.0 },
      aperture: { hero: 0.0009, statement: 0.0011, end: 0.0007 },
      maxblur: 0.008,
    },
    update(t, m) {
      scene.background.copy(m.sky);
      scene.fog.color.copy(m.fog);
      scene.environmentIntensity = m.env;
      hemi.intensity = m.hemi;
      roadWet.material.uniforms.uTime.value = t;
      for (const l of lamps) { l.light.color.copy(m.lamp); l.light.intensity = 1500 * m.lampOn; }

      // Rain: every drop falls the height of the box and starts again, a little sideways in the wind.
      const a = rainGeo.attributes.position.array;
      const H = box.y1;
      for (let i = 0; i < DROPS; i++) {
        const [x, y0, z, sp] = seeds[i];
        const y = (((y0 - t * FALL * sp) % H) + H) % H;
        const k = i * 6;
        a[k] = x + y * WIND * 0.1; a[k + 1] = y; a[k + 2] = z;
        a[k + 3] = x + (y + LEN * sp) * WIND * 0.1 + WIND * LEN; a[k + 4] = y + LEN * sp; a[k + 5] = z;
      }
      rainGeo.attributes.position.needsUpdate = true;
      rainMat.opacity = 0.34 * m.rain;

      for (const shop of shops) {
        const on = shop.own ? flicker(t, shop.on) : 1;
        shop.inside.intensity = 150 * m.shop * (shop.own ? on * 0.45 : 1);
        shop.spill.intensity = 900 * m.shop * (shop.own ? on : 1);
        if (shop.signLight) shop.signLight.intensity = 260 * m.shop;
        const local = t - shop.s.start, D = shop.s.end - shop.s.start;
        if (shop.glow) shop.glow.intensity = 30 * m.shop;
        if (shop.scroll) {
          // Down the page in three moves, pausing to read between them.
          const travel = 1 - shop.scroll.view;
          const moves = 3, from = 1.0, to = D - 1.5, per = (to - from) / moves;
          const at = clamp((local - from) / per, 0, moves);
          const n = Math.min(moves - 1, Math.floor(at));
          const step = (n + smooth(prog(at - n, 0.2, 0.7))) / moves;
          shop.scroll.tex.offset.y = 1 - shop.scroll.view - travel * (local < 0 ? 0 : step);
        }
        if (shop.prints && shop.prints.length > 1) {
          // Every picture gets its turn before the camera sets off across the road.
          const hold = Math.max(1.3, (D - 1.6) / shop.prints.length);
          const at = Math.max(0, local - 0.3) / hold;
          const cur = Math.min(shop.prints.length - 1, Math.floor(at));
          const p = cur < shop.prints.length - 1 ? smooth(prog(at - cur, 0.84, 1)) : 0;
          shop.faces.forEach((f, k) => {
            f.material.opacity = k === cur ? 1 : k === cur + 1 ? p : 0;
            f.visible = f.material.opacity > 0;
            f.renderOrder = k === cur + 1 ? 2 : 1;
          });
        }
        if (shop.tag) {
          // The tag drops in on its string as the lights come on, and swings to rest.
          const lt = t - shop.on;
          const drop = lt < 0 ? 1 : Math.max(0, 1 - smooth(prog(lt, 0, 0.45)));
          shop.tag.position.y = WIN.y1 - 1.2 + drop * 14;
          const swing = lt < 0.45 ? 0 : 0.2 * Math.exp(-(lt - 0.45) * 0.7) * Math.sin((lt - 0.45) * 3.1) + 0.015 * Math.sin(t * 1.3);
          shop.tag.rotation.z = swing;
          shop.tag.rotation.y = 0.06 * Math.sin(t * 0.9);
          shop.tagLight.intensity = 45 * on;
          const n = flicker(t, neonOn);
          shop.neon.material.color.setScalar(0.06 + 2.4 * n);
          shop.neonLight.intensity = 60 * n;
          // CLOSED to OPEN: the card turns over on its string and wobbles.
          const ft = t - flipAt;
          shop.doorCard.rotation.y = ft < 0 ? 0 : Math.PI * smooth(prog(ft, 0, 0.35)) + (ft > 0.35 ? 0.25 * Math.exp(-(ft - 0.35) * 3) * Math.sin((ft - 0.35) * 14) : 0);
        }
      }
    },
  };
}
