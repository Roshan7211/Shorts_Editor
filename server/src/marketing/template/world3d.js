/*
 * The ad's 3D world: an environment the camera travels through for the whole
 * ad, so every scene is a place rather than a card, and every cut is a camera
 * move. The world is chosen from what the app is about (AD.theme.world) and
 * laid out from a per-ad seed, so no two ads look alike even in the same world.
 *
 * Two kinds of object live here:
 *   - the world itself, fixed in space: sky, clouds, a clothesline, shapes;
 *   - props that belong to one scene and sit in front of the camera, aligned
 *     with the page's text: feature icon tiles, the app icon on the end card.
 *
 * As everywhere in the template, all of it is a pure function of t.
 */
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/SVGLoader.js';
import { RoundedBoxGeometry } from 'three/addons/RoundedBoxGeometry.js';
import { roundedRect, studio } from './common3d.js';

const W = 1080, H = 1920, FOV = 35;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const prog = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (p) => p * p * p * (p * (p * 6 - 15) + 10);
const eOut = (p) => 1 - Math.pow(1 - p, 3);
const eBack = (p) => 1 + 2.5 * Math.pow(p - 1, 3) + 1.5 * Math.pow(p - 1, 2);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

const col = (hex) => new THREE.Color(hex);
const mixCol = (a, b, t) => col(a).lerp(col(b), t);

/* ----------------------------------------------------------------- moods --- */

/**
 * What each mood looks like, per world. A scene names a mood; the world blends
 * between them across cuts, so rain rolls in and clears rather than switching.
 */
const SKY_MOODS = {
  clear:    { top: '#2B74D6', horizon: '#BFE2FF', sun: 1, sunColor: '#FFF1D6', cloud: '#FFFFFF', light: 2.4, hemi: 1.1, rain: 0, wind: 0.5, stars: 0, sunY: 0.45 },
  overcast: { top: '#66778A', horizon: '#C7CFD8', sun: 0.1, sunColor: '#F0F0F0', cloud: '#D5DAE0', light: 1.1, hemi: 0.9, rain: 0, wind: 0.8, stars: 0, sunY: 0.4 },
  rain:     { top: '#3A4656', horizon: '#8593A2', sun: 0, sunColor: '#D8E0EA', cloud: '#A3ADB9', light: 1.0, hemi: 0.85, rain: 1, wind: 1.3, stars: 0, sunY: 0.4 },
  golden:   { top: '#4467B8', horizon: '#FFD2A6', sun: 1, sunColor: '#FFC47E', cloud: '#FFF1E2', light: 2.1, hemi: 1.0, rain: 0, wind: 0.4, stars: 0, sunY: 0.14 },
  night:    { top: '#070B1F', horizon: '#26325A', sun: 0, sunColor: '#9FB4FF', cloud: '#353F63', light: 0.35, hemi: 0.35, rain: 0, wind: 0.3, stars: 1, sunY: 0.3 },
};

function studioMoods(P) {
  const glow = mixCol(P.primary, P.dark, 0.35).getStyle();
  return {
    clear:    { top: P.dark, horizon: glow, sun: 0.6, sunColor: P.accent, cloud: '#ffffff', light: 2.0, hemi: 0.9, rain: 0, wind: 0.5, stars: 0, sunY: 0.4 },
    overcast: { top: mixCol(P.dark, '#000000', 0.3).getStyle(), horizon: mixCol(glow, '#444a55', 0.5).getStyle(), sun: 0.2, sunColor: '#dfe6f0', cloud: '#ffffff', light: 1.3, hemi: 0.7, rain: 0, wind: 0.5, stars: 0, sunY: 0.4 },
    rain:     { top: mixCol(P.dark, '#000814', 0.5).getStyle(), horizon: mixCol(glow, '#2a3342', 0.6).getStyle(), sun: 0, sunColor: '#9fb4ff', cloud: '#ffffff', light: 0.9, hemi: 0.6, rain: 0.6, wind: 0.6, stars: 0, sunY: 0.4 },
    golden:   { top: P.dark, horizon: mixCol(P.accent, P.primary, 0.3).getStyle(), sun: 1, sunColor: P.accent, cloud: '#ffffff', light: 2.2, hemi: 0.9, rain: 0, wind: 0.4, stars: 0, sunY: 0.25 },
    night:    { top: '#04050a', horizon: mixCol(P.dark, P.primary, 0.25).getStyle(), sun: 0, sunColor: '#9fb4ff', cloud: '#ffffff', light: 0.8, hemi: 0.4, rain: 0, wind: 0.3, stars: 1, sunY: 0.3 },
  };
}

/** Mood properties at time t: each scene's mood, crossfaded over its cuts. */
function moodBlender(scenes, moods) {
  const keys = Object.keys(moods.clear);
  return (t) => {
    let total = 0;
    const out = {};
    for (const k of keys) out[k] = typeof moods.clear[k] === 'number' ? 0 : new THREE.Color(0, 0, 0);
    scenes.forEach((s, i) => {
      const a = i === 0 ? -1 : prog(t, s.start - 0.5, s.start + 0.5);
      const b = i === scenes.length - 1 ? 1 : 1 - prog(t, s.end - 0.5, s.end + 0.5);
      const w = i === 0 ? b : i === scenes.length - 1 ? a : Math.min(a, b);
      if (w <= 0) return;
      total += w;
      const m = moods[s.mood] || moods.clear;
      for (const k of keys) {
        if (typeof m[k] === 'number') out[k] += m[k] * w;
        else out[k].add(col(m[k]).multiplyScalar(w));
      }
    });
    for (const k of keys) {
      if (typeof out[k] === 'number') out[k] /= total || 1;
      else out[k].multiplyScalar(1 / (total || 1));
    }
    return out;
  };
}

/* ------------------------------------------------------------- textures --- */

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const glowTexture = () =>
  canvasTexture(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.18, 'rgba(255,255,255,.75)');
    r.addColorStop(0.45, 'rgba(255,255,255,.18)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

/* ---------------------------------------------------------- 3D line icons --- */

/**
 * The tab's stroke icons, drawn as glossy tubes: the same 24x24 SVG paths the
 * feature pills use, so any feature the planner can name has a 3D icon.
 */
function tubeIcon(pathMarkup, material, size) {
  const group = new THREE.Group();
  const data = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${pathMarkup}</svg>`);
  const k = size / 24;
  const radius = 1.15 * k;
  const cap = new THREE.SphereGeometry(radius, 16, 12);
  for (const shapePath of data.paths) {
    for (const sub of shapePath.subPaths) {
      const pts = sub.getPoints(16).map((p) => V((p.x - 12) * k, (12 - p.y) * k, 0));
      const clean = pts.filter((p, i) => i === 0 || p.distanceTo(pts[i - 1]) > 1e-4);
      if (clean.length < 2) continue;
      const closed = clean[0].distanceTo(clean[clean.length - 1]) < 1e-3;
      const curve = new THREE.CurvePath();
      for (let i = 1; i < clean.length; i++) curve.add(new THREE.LineCurve3(clean[i - 1], clean[i]));
      group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, clean.length * 3), radius, 10, false), material));
      if (!closed) {
        for (const end of [clean[0], clean[clean.length - 1]]) {
          const s = new THREE.Mesh(cap, material);
          s.position.copy(end);
          group.add(s);
        }
      } else {
        // Round joins where the loop closes.
        const s = new THREE.Mesh(cap, material);
        s.position.copy(clean[0]);
        group.add(s);
      }
    }
  }
  return group;
}

/** The icon's strokes, blurred, for the shadow it casts on its tile. */
function iconShadowTexture(markup) {
  return canvasTexture(256, 256, (g) => {
    g.filter = 'blur(6px)';
    g.translate(28, 28);
    g.scale(200 / 24, 200 / 24);
    g.strokeStyle = '#000';
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`, 'image/svg+xml');
    for (const el of doc.documentElement.children) {
      const n = (a) => Number(el.getAttribute(a) || 0);
      if (el.tagName === 'path') g.stroke(new Path2D(el.getAttribute('d')));
      else if (el.tagName === 'circle') { g.beginPath(); g.arc(n('cx'), n('cy'), n('r'), 0, Math.PI * 2); g.stroke(); }
      else if (el.tagName === 'rect') { g.beginPath(); g.roundRect(n('x'), n('y'), n('width'), n('height'), n('rx')); g.stroke(); }
    }
  });
}

/** A soft rounded-square shadow, for a tile floating in front of the sky. */
const dropShadowTexture = () =>
  canvasTexture(256, 256, (g) => {
    g.filter = 'blur(22px)';
    g.fillStyle = '#000';
    g.beginPath();
    g.roundRect(56, 56, 144, 144, 34);
    g.fill();
  });

/* ------------------------------------------------------------ the camera --- */

/** Where a pixel of the 1080x1920 frame is, `depth` in front of the camera. */
function screenToCamera(x, y, depth) {
  const h = 2 * depth * Math.tan((FOV * Math.PI) / 360);
  const w = (h * W) / H;
  return V((x / W - 0.5) * w, (0.5 - y / H) * h, -depth);
}
const pxToUnits = (px, depth) => (px / H) * 2 * depth * Math.tan((FOV * Math.PI) / 360);

/**
 * One shot per scene — a start and an end framing — joined by quick eased
 * glides across the cuts, so the whole ad is one continuous camera move.
 */
function cameraPath(scenes, shotFor) {
  const keys = [];
  scenes.forEach((s, i) => {
    const shot = shotFor(s, i);
    const glide = i === scenes.length - 1 ? 0 : Math.min(0.55, (s.end - s.start) * 0.2);
    keys.push({ t: s.start, ...shot.from });
    keys.push({ t: s.end - glide, ...shot.to });
  });
  const pos = V(0, 0, 0), look = V(0, 0, 0);
  return (t) => {
    let i = 0;
    while (i < keys.length - 2 && t > keys[i + 1].t) i++;
    const a = keys[i], b = keys[i + 1] || a;
    const p = b.t > a.t ? smooth(clamp((t - a.t) / (b.t - a.t))) : 1;
    pos.lerpVectors(a.p, b.p, p);
    look.lerpVectors(a.l, b.l, p);
    return { pos, look };
  };
}

/* ------------------------------------------------------------- sky world --- */

/** Fine fabric: a weave of faint threads and a little unevenness, over whatever is drawn. */
function weave(g, w, h, rand, strength = 1) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  for (let y = 0; y < h; y += 3) {
    g.fillStyle = `rgba(0,0,0,${0.035 * strength})`;
    g.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 3) {
    g.fillStyle = `rgba(0,0,0,${0.025 * strength})`;
    g.fillRect(x, 0, 1, h);
  }
  for (let k = 0; k < 900; k++) {
    g.fillStyle = `rgba(0,0,0,${0.02 + rand() * 0.04 * strength})`;
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 2);
  }
  g.restore();
}

/**
 * A garment as a cut-out texture: shirt, towel, socks or dress, with the
 * details that make it read as cloth — ribbing, hems, stripes, a fringe, a
 * print. `logo` is the app's icon, printed on the chest of one shirt.
 */
function garmentTexture(kind, fill, trim, rand, logo) {
  return canvasTexture(512, 512, (g) => {
    g.scale(2, 2);
    g.lineJoin = 'round';
    const outline = new Path2D();
    if (kind === 'shirt') {
      outline.moveTo(80, 8); outline.lineTo(104, 8); outline.quadraticCurveTo(128, 34, 152, 8); outline.lineTo(176, 8);
      outline.lineTo(250, 50); outline.lineTo(228, 104); outline.lineTo(198, 90); outline.lineTo(198, 250); outline.lineTo(58, 250);
      outline.lineTo(58, 90); outline.lineTo(28, 104); outline.lineTo(6, 50); outline.closePath();
    } else if (kind === 'towel') {
      outline.rect(30, 6, 196, 238);
    } else if (kind === 'socks') {
      for (const x of [40, 150]) {
        outline.moveTo(x, 6); outline.lineTo(x + 60, 6); outline.lineTo(x + 60, 170); outline.quadraticCurveTo(x + 60, 240, x, 240);
        outline.lineTo(x - 20, 240); outline.quadraticCurveTo(x - 30, 200, x, 180); outline.closePath();
      }
    } else {
      outline.moveTo(96, 6); outline.lineTo(160, 6); outline.lineTo(168, 84); outline.lineTo(238, 250);
      outline.quadraticCurveTo(128, 262, 18, 250); outline.lineTo(88, 84); outline.closePath();
    }
    g.fillStyle = fill;
    g.fill(outline);
    g.save();
    g.clip(outline);
    // Soft vertical folds, so a flat texture already suggests drape.
    for (let x = 0; x < 256; x += 22) {
      const fold = g.createLinearGradient(x, 0, x + 22, 0);
      fold.addColorStop(0, 'rgba(0,0,0,0)');
      fold.addColorStop(0.5, `rgba(0,0,0,${0.03 + rand() * 0.05})`);
      fold.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fold;
      g.fillRect(x, 0, 22, 256);
    }
    g.fillStyle = trim;
    if (kind === 'shirt') {
      g.lineWidth = 7;
      g.strokeStyle = trim;
      g.beginPath(); g.moveTo(104, 9); g.quadraticCurveTo(128, 34, 152, 9); g.stroke();       // collar rib
      g.fillRect(0, 238, 256, 12);                                                             // hem
      g.save(); g.translate(28, 104); g.rotate(-0.55); g.fillRect(-4, -12, 40, 8); g.restore(); // sleeve hems
      g.save(); g.translate(228, 104); g.rotate(0.55); g.fillRect(-36, -12, 40, 8); g.restore();
      if (logo) {
        g.save();
        const r = new Path2D();
        r.roundRect(96, 70, 64, 64, 14);
        g.clip(r);
        g.drawImage(logo, 96, 70, 64, 64);
        g.restore();
      }
    } else if (kind === 'towel') {
      for (const y of [30, 44, 196, 210]) g.fillRect(30, y, 196, y === 30 || y === 196 ? 9 : 4);
    } else if (kind === 'socks') {
      for (const x of [40, 150]) {
        g.fillRect(x - 2, 20, 64, 8);
        g.fillRect(x - 2, 34, 64, 5);
        g.beginPath(); g.ellipse(x - 2, 224, 26, 18, 0, 0, Math.PI * 2); g.fill();          // toe
        g.beginPath(); g.ellipse(x + 50, 176, 16, 20, 0, 0, Math.PI * 2); g.fill();         // heel
      }
    } else {
      g.fillRect(80, 84, 96, 10);                                                               // waist
      g.fillStyle = 'rgba(255,255,255,.75)';
      for (let k = 0; k < 70; k++) { g.beginPath(); g.arc(rand() * 256, 100 + rand() * 156, 3.5, 0, Math.PI * 2); g.fill(); }
    }
    weave(g, 256, 256, rand);
    g.restore();
    // A seam just inside the edge.
    g.strokeStyle = 'rgba(0,0,0,.18)';
    g.lineWidth = 2;
    g.setLineDash([4, 3]);
    g.stroke(outline);
    if (kind === 'towel') {
      // Fringe along the bottom.
      g.setLineDash([]);
      g.strokeStyle = trim;
      g.lineWidth = 1.6;
      for (let x = 32; x < 226; x += 4) { g.beginPath(); g.moveTo(x, 244); g.lineTo(x + (rand() - 0.5) * 2, 252); g.stroke(); }
    }
  });
}

function woodTexture(rand) {
  return canvasTexture(128, 512, (g, w, h) => {
    g.fillStyle = '#D9CBB4';
    g.fillRect(0, 0, w, h);
    for (let k = 0; k < 60; k++) {
      g.strokeStyle = `rgba(90,60,30,${0.05 + rand() * 0.1})`;
      g.lineWidth = 1 + rand() * 2;
      const x = rand() * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (rand() - 0.5) * 10, h * 0.33, x + (rand() - 0.5) * 10, h * 0.66, x + (rand() - 0.5) * 6, h);
      g.stroke();
    }
  });
}

/** Grass that moves: each blade bends from its root, more at the tip, more in wind. */
function swayingGrass(material, uniforms, height) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.time;
    shader.uniforms.uWind = uniforms.wind;
    shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float hgt = clamp(position.y / ${height.toFixed(3)}, 0.0, 1.0);
      vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      float sway = sin(uTime * 2.1 + ip.x * 1.3 + ip.z * 0.9) * 0.6 + sin(uTime * 3.7 + ip.x * 2.9 - ip.z) * 0.3;
      transformed.x += sway * hgt * hgt * (0.025 + 0.06 * uWind);
      transformed.z += cos(uTime * 1.7 + ip.z * 1.9) * hgt * hgt * 0.02 * (0.5 + uWind);`,
    );
  };
}

function buildSky(ctx) {
  const { scene, P, rand, theme, camera, logo } = ctx;

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { top: { value: col('#2B74D6') }, horizon: { value: col('#BFE2FF') }, sunDir: { value: V(0, 0.4, -1).normalize() }, sunColor: { value: col('#fff') }, sun: { value: 1 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform float sun; varying vec3 vDir;
        void main(){ float h = clamp(vDir.y, -0.2, 1.0); vec3 c = mix(horizon, top, pow(max(h, 0.0), 0.55));
        float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0); c += sunColor * sun * (pow(d, 24.0) * 0.9 + pow(d, 4.0) * 0.18);
        gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  scene.add(dome);

  const hemi = new THREE.HemisphereLight('#ffffff', '#6a8f55', 1);
  // Lit like a film set: the sun stays in the sky for the glow, but the light
  // comes from high front-left, so the washing and the clouds face it — and
  // their shadows fall back across the grass, where the camera sees them.
  const sunLight = new THREE.DirectionalLight('#ffffff', 2);
  sunLight.position.set(-6, 10, 12);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 45 });
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(hemi, sunLight, sunLight.target);

  const glow = glowTexture();
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }));
  sunSprite.scale.setScalar(70);
  scene.add(sunSprite);

  // Ground: a meadow in a tint of the brand, with soft hills to the horizon.
  const grass = mixCol('#5FA84A', P.primary, 0.3);
  const turf = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, w);
    for (let k = 0; k < 3000; k++) {
      g.fillStyle = `rgba(0,${50 + rand() * 60},0,${0.025 + rand() * 0.05})`;
      g.fillRect(rand() * w, rand() * w, 1 + rand() * 2, 3 + rand() * 6);
    }
  });
  turf.wrapS = turf.wrapT = THREE.RepeatWrapping;
  turf.repeat.set(320, 320);
  turf.anisotropy = 8;
  const groundMat = new THREE.MeshStandardMaterial({ color: grass, map: turf, roughness: 1, envMapIntensity: 0.2 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const hillMat = new THREE.MeshStandardMaterial({ color: grass.clone().multiplyScalar(0.8), roughness: 1, envMapIntensity: 0.2 });
  for (let i = 0; i < 7; i++) {
    const r = 30 + rand() * 40;
    const hill = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), hillMat);
    hill.position.set(-150 + i * 50 + rand() * 30, -r * 0.82, -110 - rand() * 80);
    hill.scale.y = 0.6;
    scene.add(hill);
  }

  // Grass blades and wildflowers where the camera goes close: around the line.
  const BLADE_H = 0.2;
  const sway = { time: { value: 0 }, wind: { value: 0.5 } };
  const bladeGeo = new THREE.PlaneGeometry(0.026, BLADE_H, 1, 4);
  bladeGeo.translate(0, BLADE_H / 2, 0);
  {
    const bp = bladeGeo.attributes.position;
    const shade = new Float32Array(bp.count * 3);
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i) / BLADE_H;
      bp.setX(i, bp.getX(i) * (1 - y * 0.92));
      // Dark at the root, sunlit and a touch yellow at the tip.
      const k = 0.5 + 0.75 * y;
      shade.set([k * (1 + 0.12 * y), k, k * 0.85], i * 3);
    }
    bladeGeo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  }
  const bladeMat = new THREE.MeshStandardMaterial({ color: grass, vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, envMapIntensity: 0.2 });
  swayingGrass(bladeMat, sway, BLADE_H);
  const BLADES = 12000;
  const blades = new THREE.InstancedMesh(bladeGeo, bladeMat, BLADES);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < BLADES; i++) {
    // Denser near the line, thinning out towards the edges of the shots, and
    // never right under the lens, where a blade would fill half the frame.
    const x = (rand() - 0.5) * 22 * (0.4 + 0.6 * rand());
    const z = -7 + rand() * 11.5;
    dummy.position.set(x, 0, z);
    dummy.rotation.set((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35);
    dummy.scale.set(1, 0.55 + rand() * 0.9, 1);
    dummy.updateMatrix();
    blades.setMatrixAt(i, dummy.matrix);
    blades.setColorAt(i, tint.setRGB(0.85 + rand() * 0.3, 0.9 + rand() * 0.2, 0.75 + rand() * 0.3));
  }
  blades.receiveShadow = true;
  scene.add(blades);

  // Wildflowers: five petals facing the sky, with a yellow eye.
  const FLOWERS = 300;
  const bloom = new THREE.Shape();
  for (let a = 0; a <= 64; a++) {
    const th = (a / 64) * Math.PI * 2;
    const r = 0.034 * (0.45 + 0.55 * Math.abs(Math.cos(2.5 * th)));
    if (a === 0) bloom.moveTo(r * Math.cos(th), r * Math.sin(th));
    else bloom.lineTo(r * Math.cos(th), r * Math.sin(th));
  }
  const petalGeo = new THREE.ShapeGeometry(bloom);
  petalGeo.rotateX(-Math.PI / 2);
  const eyeGeo = new THREE.CircleGeometry(0.011, 12);
  eyeGeo.rotateX(-Math.PI / 2);
  eyeGeo.translate(0, 0.002, 0);
  const petalMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.1 });
  const flowers = new THREE.InstancedMesh(petalGeo, petalMat, FLOWERS);
  const eyes = new THREE.InstancedMesh(eyeGeo, new THREE.MeshStandardMaterial({ color: '#F4C430', roughness: 0.6 }), FLOWERS);
  const petals = ['#FFFFFF', '#FFFFFF', '#FFF3B0', '#FFD1E0', '#E3D6FF'];
  for (let i = 0; i < FLOWERS; i++) {
    dummy.position.set((rand() - 0.5) * 20, 0.1 + rand() * 0.12, -7 + rand() * 11.5);
    dummy.rotation.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5);
    dummy.scale.setScalar(0.8 + rand() * 0.6);
    dummy.updateMatrix();
    flowers.setMatrixAt(i, dummy.matrix);
    eyes.setMatrixAt(i, dummy.matrix);
    flowers.setColorAt(i, tint.set(petals[Math.floor(rand() * petals.length)]));
  }
  flowers.receiveShadow = eyes.receiveShadow = true;
  scene.add(flowers, eyes);

  // Trees along the far side of the meadow.
  const leafMats = [0.75, 0.9, 1.05].map((k) => new THREE.MeshStandardMaterial({ color: grass.clone().multiplyScalar(k * 0.8), roughness: 1, envMapIntensity: 0.2 }));
  const barkMat = new THREE.MeshStandardMaterial({ color: '#6B4F3A', roughness: 1 });
  const crown = new THREE.IcosahedronGeometry(1, 2);
  for (let i = 0; i < 26; i++) {
    const tree = new THREE.Group();
    const h = 1.6 + rand() * 1.6;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 8), barkMat);
    trunk.position.y = h / 2;
    tree.add(trunk);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(crown, leafMats[Math.floor(rand() * 3)]);
      c.scale.setScalar(0.9 + rand() * 0.7);
      c.position.set((rand() - 0.5) * 0.9, h + 0.4 + k * 0.45, (rand() - 0.5) * 0.9);
      tree.add(c);
    }
    const side = rand() < 0.5 ? -1 : 1;
    tree.position.set(side * (9 + rand() * 40), 0, -18 - rand() * 55);
    tree.scale.setScalar(1 + rand() * 0.8);
    scene.add(tree);
    // A soft pool of shade under each tree: they sit outside the shadow map.
    const pool = new THREE.Mesh(
      new THREE.CircleGeometry(1.6 * tree.scale.x, 32),
      new THREE.MeshBasicMaterial({ map: glow, color: '#000000', transparent: true, opacity: 0.35, depthWrite: false }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(tree.position.x + 0.5, 0.01, tree.position.z - 0.4);
    scene.add(pool);
  }

  // Clouds: cumulus — a flat, shaded base with smaller puffs heaped on top.
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 1, envMapIntensity: 0.3 });
  const puff = new THREE.IcosahedronGeometry(1, 4);
  const clouds = [];
  const cloudAt = (x, y, z, s) => {
    const g = new THREE.Group();
    const base = 5 + Math.floor(rand() * 4);
    for (let k = 0; k < base; k++) {
      const m = new THREE.Mesh(puff, cloudMat);
      const r = (0.6 + rand() * 0.45) * s;
      m.scale.set(r * 1.25, r * 0.62, r);
      m.position.set((k / (base - 1) - 0.5) * 3.4 * s + (rand() - 0.5) * 0.4 * s, 0, (rand() - 0.5) * 0.8 * s);
      g.add(m);
    }
    const top = 3 + Math.floor(rand() * 4);
    for (let k = 0; k < top; k++) {
      const m = new THREE.Mesh(puff, cloudMat);
      const r = (0.45 + rand() * 0.5) * s;
      m.scale.setScalar(r);
      m.position.set((rand() - 0.5) * 2 * s, r * 0.55 + rand() * 0.35 * s, (rand() - 0.5) * 0.6 * s);
      g.add(m);
    }
    g.position.set(x, y, z);
    scene.add(g);
    clouds.push({ g, x, speed: 0.12 + rand() * 0.2 });
  };
  for (let i = 0; i < 22; i++) cloudAt(-50 + rand() * 100, 9 + rand() * 14, -80 + rand() * 50, 1.8 + rand() * 2.4);

  // Birds, crossing the clear sky in a loose V.
  const birdMat = new THREE.MeshBasicMaterial({ color: '#2A3038', side: THREE.DoubleSide, transparent: true });
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 0.32, 0.02, -0.06, 0.05, 0, -0.14]), 3));
  wingGeo.computeVertexNormals();
  const birds = Array.from({ length: 5 }, (_, i) => {
    const b = new THREE.Group();
    const left = new THREE.Mesh(wingGeo, birdMat);
    const right = new THREE.Mesh(wingGeo, birdMat);
    right.scale.x = -1;
    b.add(left, right);
    b.scale.setScalar(1.6);
    scene.add(b);
    return { b, left, right, dx: -Math.abs(i - 2) * 0.9, dy: -Math.abs(i - 2) * 0.35 + (rand() - 0.5) * 0.2, dz: (i - 2) * 0.8, ph: rand() * 6 };
  });

  // The clothesline: two T-posts, a sagging line, and the washing in the brand's colours.
  const cloths = [];
  const clothMats = [];
  if (theme.props?.includes('clothesline')) {
    const wood = new THREE.MeshStandardMaterial({ color: '#ffffff', map: woodTexture(rand), roughness: 0.75, envMapIntensity: 0.3 });
    const footing = new THREE.MeshStandardMaterial({ color: '#B9B6AF', roughness: 0.95 });
    const X = 3.4, TOP = 2.5, SAG = 0.32;
    const ropeY = (x) => TOP - SAG * (1 - (x / X) ** 2);
    for (const x of [-X, X]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, TOP + 0.25, 20), wood);
      post.position.set(x, (TOP + 0.25) / 2, 0);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.8), wood);
      bar.position.set(x, TOP + 0.06, 0);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.06, 24), footing);
      foot.position.set(x, 0.03, 0);
      for (const m of [post, bar, foot]) {
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      }
    }
    const rope = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => V(-X + (i / 20) * 2 * X, ropeY(-X + (i / 20) * 2 * X), 0)));
    const line = new THREE.Mesh(new THREE.TubeGeometry(rope, 120, 0.011, 8), new THREE.MeshStandardMaterial({ color: '#f4f4f4', roughness: 0.6 }));
    line.castShadow = true;
    scene.add(line);

    // One of each, each in its own colour; the white shirt carries the app's logo.
    const light = (c, k) => mixCol(c, '#FFFFFF', k).getStyle();
    const wardrobe = [
      { k: 'shirt', fill: '#FFFFFF', trim: light(P.primary, 0.1), logo: true },
      { k: 'towel', fill: light(P.accent, 0.6), trim: P.accent },
      { k: 'socks', fill: P.accent, trim: mixCol(P.accent, '#000000', 0.35).getStyle() },
      { k: 'dress', fill: light(P.primary, 0.35), trim: mixCol(P.primary, '#000000', 0.2).getStyle() },
      { k: 'shirt', fill: P.primary, trim: light(P.primary, 0.55) },
    ].map((w) => ({ ...w, r: rand() })).sort((a, b) => a.r - b.r);
    const peg = new THREE.BoxGeometry(0.028, 0.1, 0.034);
    const pegMat = new THREE.MeshStandardMaterial({ color: P.accent, roughness: 0.45 });
    wardrobe.forEach((item, n) => {
      const x = -2.7 + n * 1.35 + (rand() - 0.5) * 0.2;
      const w = item.k === 'socks' ? 0.7 : item.k === 'towel' ? 0.85 : 0.95, h = item.k === 'socks' ? 0.62 : item.k === 'towel' ? 1.15 : 1.05;
      const geo = new THREE.PlaneGeometry(w, h, 24, 24);
      geo.translate(0, -h / 2, 0);
      const map = garmentTexture(item.k, item.fill, item.trim, rand, item.logo ? logo : null);
      map.anisotropy = 8;
      const mat = new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.92, envMapIntensity: 0.3 });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, ropeY(x) + 0.02, 0);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // The shadow takes the garment's shape, not its rectangle.
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
      scene.add(mesh);
      clothMats.push(mat);
      for (const dx of [-w * 0.38, w * 0.38]) {
        const pg = new THREE.Mesh(peg, pegMat);
        pg.position.set(x + dx, ropeY(x + dx) + 0.015, 0.02);
        pg.rotation.z = (rand() - 0.5) * 0.2;
        pg.castShadow = true;
        scene.add(pg);
      }
      cloths.push({ mesh, rest: Float32Array.from(geo.attributes.position.array), h, phase: rand() * 6.28 });
    });
  }

  // Rain: streaks that fall through the space the camera uses.
  const DROPS = 2200;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(DROPS * 6);
  const drops = Array.from({ length: DROPS }, () => ({ x: -9 + rand() * 20, z: -8 + rand() * 16, ph: rand() * 12, sp: 9 + rand() * 4, len: 0.22 + rand() * 0.2 }));
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#dfe8f3', transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);

  // Stars, for night.
  const starGeo = new THREE.BufferGeometry();
  const stars = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const th = rand() * Math.PI * 2, ph = Math.acos(0.15 + rand() * 0.85);
    stars.set([Math.sin(ph) * Math.cos(th) * 350, Math.cos(ph) * 350, Math.sin(ph) * Math.sin(th) * 350], i * 3);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  const starMat = new THREE.PointsMaterial({ color: '#ffffff', size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
  scene.add(new THREE.Points(starGeo, starMat));

  // Lens flare: a few soft discs along the line from the sun through the frame's centre.
  const flares = [0.35, 0.62, 0.95, 1.35].map((along, i) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, transparent: true }));
    sp.scale.setScalar([0.28, 0.12, 0.2, 0.42][i]);
    camera.add(sp);
    return { sp, along, strength: [0.16, 0.22, 0.12, 0.08][i] };
  });
  const sunNdc = V(0, 0, 0);

  scene.fog = new THREE.Fog('#BFE2FF', 30, 220);

  const shots = {
    hero:      { from: { p: V(0, 8, 17), l: V(0, 6.5, 0) }, to: { p: V(0, 2.5, 8.2), l: V(0, 1.8, 0) } },
    statement: { from: { p: V(-2.4, 1.7, 4.8), l: V(0.3, 1.75, 0) }, to: { p: V(-1.3, 1.6, 4.0), l: V(0.5, 1.75, 0) } },
    device:    { from: { p: V(0.4, 1.3, 7.2), l: V(0, 4.8, -6) }, to: { p: V(-0.4, 1.4, 6.4), l: V(0.3, 5.2, -6) } },
    icons:     { from: { p: V(4, 2.2, 7), l: V(9, 11, -30) }, to: { p: V(3, 2.4, 6), l: V(6, 12, -30) } },
    features:  { from: { p: V(4, 2.2, 7), l: V(9, 11, -30) }, to: { p: V(3, 2.4, 6), l: V(6, 12, -30) } },
    carousel:  { from: { p: V(-5, 4.5, 9), l: V(-5, 5.5, -6) }, to: { p: V(-4.2, 4.8, 8), l: V(-4.6, 5.6, -6) } },
    wall:      { from: { p: V(-5, 4.5, 9), l: V(-5, 5.5, -6) }, to: { p: V(-4.2, 4.8, 8), l: V(-4.6, 5.6, -6) } },
    end:       { from: { p: V(0, 3.4, 14), l: V(0, 4.8, 0) }, to: { p: V(0, 3.0, 12), l: V(0, 4.4, 0) } },
  };

  const sunDir = V(0, 0.4, -1);
  const white = col('#ffffff');
  return {
    shots,
    update(t, m) {
      dome.material.uniforms.top.value.copy(m.top);
      dome.material.uniforms.horizon.value.copy(m.horizon);
      dome.material.uniforms.sunColor.value.copy(m.sunColor);
      dome.material.uniforms.sun.value = m.sun;
      sunDir.set(-0.35, m.sunY, -1).normalize();
      dome.material.uniforms.sunDir.value.copy(sunDir);
      sunSprite.position.copy(sunDir).multiplyScalar(300);
      sunSprite.material.color.copy(m.sunColor);
      sunSprite.material.opacity = m.sun;
      sunLight.color.copy(m.sunColor).lerp(white, 0.5);
      sunLight.intensity = m.light * (0.55 + 0.45 * m.sun);
      // Overcast light is diffuse: the shadows soften away as the sun goes in.
      sunLight.shadow.intensity = 0.25 + 0.6 * m.sun;
      hemi.color.copy(m.horizon);
      hemi.intensity = m.hemi;
      scene.fog.color.copy(m.horizon);
      cloudMat.color.copy(m.cloud);
      cloudMat.emissive.copy(m.cloud).multiplyScalar(0.42);
      // Wet grass and wet washing go darker in the rain.
      const wet = 1 - 0.28 * m.rain;
      groundMat.color.copy(grass).multiplyScalar((0.55 + 0.45 * Math.min(1, m.light / 2)) * wet);
      bladeMat.color.copy(grass).multiplyScalar((0.6 + 0.4 * Math.min(1, m.light / 2)) * wet);
      hillMat.color.copy(groundMat.color).multiplyScalar(0.8);
      for (const mat of clothMats) mat.color.setScalar(wet);
      starMat.opacity = m.stars;
      sway.time.value = t;
      sway.wind.value = m.wind;
      for (const c of clouds) c.g.position.x = c.x + t * c.speed * (0.6 + m.wind);

      // Birds only in fair weather.
      birdMat.opacity = clamp(1 - m.rain * 2 - m.stars * 2);
      for (const b of birds) {
        b.b.visible = birdMat.opacity > 0.01;
        b.b.position.set(-28 + ((t * 2.2) % 60) + b.dx, 13 + b.dy + Math.sin(t * 0.7) * 0.4, -26 + b.dz);
        const flap = Math.sin(t * 9 + b.ph) * 0.65;
        b.left.rotation.z = flap;
        b.right.rotation.z = -flap;
        b.b.rotation.y = -Math.PI / 2;
      }

      // Washing in the wind: pinned along the top, freer towards the hem.
      for (const c of cloths) {
        const pos = c.mesh.geometry.attributes.position;
        const amp = 0.05 + 0.13 * m.wind;
        for (let v = 0; v < pos.count; v++) {
          const x = c.rest[v * 3], y = c.rest[v * 3 + 1];
          const hang = Math.pow(-y / c.h, 1.25);
          const wave = Math.sin(x * 3.1 + t * (2.4 + m.wind * 2) + c.phase) + 0.5 * Math.sin(y * 4 + t * 3.3 + c.phase);
          pos.setZ(v, hang * amp * (wave + 1.2 * m.wind));
          pos.setX(v, x + hang * amp * 0.25 * Math.sin(t * 1.7 + c.phase));
        }
        pos.needsUpdate = true;
        c.mesh.geometry.computeVertexNormals();
      }

      rainMat.opacity = 0.5 * m.rain;
      rain.visible = m.rain > 0.01;
      if (rain.visible) {
        for (let i = 0; i < DROPS; i++) {
          const d = drops[i];
          const y = 11 - ((t * d.sp + d.ph * 11) % 11);
          const slant = 0.12 * m.wind;
          rainPos.set([d.x, y, d.z, d.x + slant, y + d.len, d.z], i * 6);
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Flare, when the sun is in shot.
      camera.updateMatrixWorld();
      sunNdc.copy(sunSprite.position).project(camera);
      const inFrame = sunNdc.z < 1 ? clamp(1 - (Math.max(Math.abs(sunNdc.x), Math.abs(sunNdc.y)) - 0.85) / 0.35) : 0;
      for (const f of flares) {
        const k = 1 - f.along * 2;
        const depth = 3;
        const half = depth * Math.tan((FOV * Math.PI) / 360);
        f.sp.position.set(sunNdc.x * k * half * (W / H), sunNdc.y * k * half, -depth);
        f.sp.material.opacity = f.strength * m.sun * inFrame;
        f.sp.material.color.copy(m.sunColor);
        f.sp.visible = f.sp.material.opacity > 0.005;
      }
    },
  };
}

/* ---------------------------------------------------------- studio world --- */

function buildStudio(ctx) {
  const { scene, P, rand } = ctx;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(400, 48, 24),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: col(P.dark) }, horizon: { value: col(P.primary) }, glow: { value: col(P.accent) }, sun: { value: 0.5 } },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 glow; uniform float sun; varying vec3 vDir;
        void main(){ float h = vDir.y * 0.5 + 0.5; vec3 c = mix(horizon, top, smoothstep(0.25, 0.85, h));
        float g = pow(max(dot(normalize(vDir), normalize(vec3(0.3, 0.25, -1.0))), 0.0), 6.0); c += glow * g * 0.35 * sun;
        gl_FragColor = vec4(c, 1.0); }`,
    }),
  );
  scene.add(dome);
  const key = new THREE.DirectionalLight('#ffffff', 2);
  key.position.set(-5, 8, 6);
  const hemi = new THREE.HemisphereLight('#ffffff', P.dark, 0.8);
  scene.add(key, hemi);

  // Glossy shapes in the brand colours, strung along the camera's route.
  const palette = [P.primary, P.accent, '#ffffff', mixCol(P.primary, '#ffffff', 0.45).getStyle(), mixCol(P.accent, P.primary, 0.5).getStyle()];
  const geos = [
    new THREE.SphereGeometry(0.6, 48, 32),
    new THREE.TorusGeometry(0.55, 0.2, 32, 80),
    new RoundedBoxGeometry(1, 1, 1, 6, 0.22),
    new THREE.CapsuleGeometry(0.3, 0.8, 12, 32),
    new THREE.TorusKnotGeometry(0.42, 0.14, 160, 24),
    new THREE.ConeGeometry(0.55, 1.1, 48),
  ];
  const shapes = [];
  const anchors = ctx.scenes.map((_, i) => V(i * 8, Math.sin(i * 1.7) * 1.2, -i * 2));
  anchors.forEach((a) => {
    for (let k = 0; k < 7; k++) {
      const ang = rand() * Math.PI * 2;
      const r = 2.6 + rand() * 3;
      const m = new THREE.Mesh(
        geos[Math.floor(rand() * geos.length)],
        new THREE.MeshPhysicalMaterial({ color: palette[Math.floor(rand() * palette.length)], roughness: 0.18 + rand() * 0.3, metalness: rand() < 0.25 ? 0.8 : 0, clearcoat: 1, clearcoatRoughness: 0.1 }),
      );
      const s = 0.5 + rand() * 0.9;
      m.scale.setScalar(s);
      // Behind the anchor and clear of the lens: the camera passes within a few units of every anchor.
      m.position.set(a.x + Math.cos(ang) * r * 1.2, a.y + Math.sin(ang) * r * 1.4, a.z - 3.5 - rand() * 6);
      scene.add(m);
      shapes.push({ m, base: m.position.clone(), ph: rand() * 6.28, spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.8) });
    }
  });
  scene.fog = new THREE.Fog(P.dark, 18, 60);

  const shotFor = (s, i) => {
    const a = anchors[i];
    return { from: { p: V(a.x - 1.4, a.y + 0.7, a.z + 9.5), l: a.clone() }, to: { p: V(a.x + 0.9, a.y + 0.2, a.z + 7.8), l: V(a.x + 0.3, a.y, a.z) } };
  };

  return {
    shotFor,
    update(t, m) {
      dome.material.uniforms.top.value.copy(m.top);
      dome.material.uniforms.horizon.value.copy(m.horizon);
      dome.material.uniforms.glow.value.copy(m.sunColor);
      dome.material.uniforms.sun.value = m.sun;
      scene.fog.color.copy(m.top);
      key.intensity = m.light;
      hemi.intensity = m.hemi;
      for (const s of shapes) {
        s.m.position.y = s.base.y + Math.sin(t * 0.9 + s.ph) * 0.25;
        s.m.rotation.set(t * s.spin.x + s.ph, t * s.spin.y, t * s.spin.z);
      }
    },
  };
}

/* ------------------------------------------------------------ the world --- */

/**
 * Builds the world into `canvas`. `layout` tells it where the page puts its
 * text, so the 3D props line up with it: the icon rows of an icons scene, and
 * the app icon on the end card.
 */
export async function createWorld(canvas, AD, { icons, layout }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const P = AD.palette;
  const theme = AD.theme || { world: 'studio', seed: 1 };
  const scene = new THREE.Scene();
  const envMap = studio(renderer, P.accent);
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 1000);
  scene.add(camera);
  const scenes = AD.scenes;
  // The app's icon, for the print on a shirt. Loaded up front: the world is built in one go.
  const logo = AD.icon
    ? await new Promise((resolve) => {
        const im = new Image();
        im.onload = () => resolve(im);
        im.onerror = () => resolve(null);
        im.src = AD.icon;
      })
    : null;
  const ctx = { scene, P, rand: rng(theme.seed), theme, scenes, camera, logo };

  const world = theme.world === 'sky' ? buildSky(ctx) : buildStudio(ctx);
  const moods = moodBlender(scenes, theme.world === 'sky' ? SKY_MOODS : studioMoods(P));
  const path = cameraPath(scenes, world.shotFor || ((s) => world.shots[s.kind] || world.shots.hero));

  // Props: glossy material shared by the tiles; the line icons are white.
  const iconMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, envMap, envMapIntensity: 1.2 });
  const tileColors = [P.primary, P.accent, mixCol(P.primary, P.accent, 0.5).getStyle()];
  const props = [];
  const DEPTH = 6;
  const shadowTex = dropShadowTexture();
  /** Behind a prop and a little down-right, and unrotated: the shadow it would throw on a backdrop. */
  const dropShadow = (size) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 1.9, size * 1.9),
      new THREE.MeshBasicMaterial({ map: shadowTex, color: '#000000', transparent: true, opacity: 0, depthWrite: false }),
    );
    m.renderOrder = -1;
    camera.add(m);
    return m;
  };

  for (const [i, s] of scenes.entries()) {
    if (s.kind === 'icons') {
      s.pills.slice(0, 3).forEach((pill, n) => {
        const spot = layout.iconRow(n, s.pills.length);
        const size = pxToUnits(spot.size, DEPTH);
        const g = new THREE.Group();
        const tile = new THREE.Mesh(
          new RoundedBoxGeometry(size, size, size * 0.3, 6, size * 0.22),
          new THREE.MeshPhysicalMaterial({ color: tileColors[n % tileColors.length], roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMap, envMapIntensity: 1 }),
        );
        g.add(tile);
        const markup = icons[pill.icon] || icons.sparkle;
        const glyph = tubeIcon(markup, iconMat, size * 0.62);
        glyph.position.z = size * 0.17;
        g.add(glyph);
        // The raised icon shades the face beneath it, down and to the right of the key light.
        const cast = new THREE.Mesh(
          new THREE.PlaneGeometry(size * 0.62 * 1.28, size * 0.62 * 1.28),
          new THREE.MeshBasicMaterial({ map: iconShadowTexture(markup), color: '#000000', transparent: true, opacity: 0.32, depthWrite: false }),
        );
        cast.position.set(size * 0.03, -size * 0.045, size * 0.152);
        g.add(cast);
        g.position.copy(screenToCamera(spot.x, spot.y, DEPTH));
        camera.add(g);
        props.push({ g, home: g.position.clone(), scene: s, index: i, delay: 1.1 + n * 0.28, kind: 'tile', n, size, shadow: dropShadow(size) });
      });
    }
    if (s.kind === 'end') {
      const spot = layout.endIcon;
      const size = pxToUnits(spot.size, DEPTH);
      const g = new THREE.Group();
      // An app icon as a solid slab: the artwork on its face, and its sides
      // in the artwork's own edge colour, so nothing white shows around it.
      const faceTex = logo ? new THREE.CanvasTexture(logo) : canvasTexture(512, 512, (g2, w) => {
        g2.fillStyle = P.primary; g2.fillRect(0, 0, w, w);
        g2.fillStyle = '#fff'; g2.font = `700 300px ${getComputedStyle(document.body).fontFamily}`;
        g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(AD.name.slice(0, 1), w / 2, w / 2 + 20);
      });
      faceTex.colorSpace = THREE.SRGBColorSpace;
      faceTex.anisotropy = 8;
      const edge = logo ? edgeColour(logo) : col(P.primary);
      const face = new THREE.MeshPhysicalMaterial({ map: faceTex, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, envMap, envMapIntensity: 0.7 });
      const side = new THREE.MeshPhysicalMaterial({ color: edge.clone().multiplyScalar(0.82), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMap, envMapIntensity: 1 });
      // iOS icons round their corners at about 22.5% of the side.
      g.add(new THREE.Mesh(iconSlab(size, size * 0.225, size * 0.16, size * 0.035), [face, side]));
      g.position.copy(screenToCamera(spot.x, spot.y, DEPTH));
      camera.add(g);
      props.push({ g, home: g.position.clone(), scene: s, index: i, delay: 0.2, kind: 'icon', size, shadow: dropShadow(size) });
    }
  }

  function render(t) {
    const m = moods(t);
    world.update(t, m);
    const { pos, look } = path(t);
    camera.position.copy(pos);
    camera.lookAt(look);

    for (const p of props) {
      const s = p.scene;
      const lt = t - s.start;
      const on = t > s.start - 0.3 && t < s.end + 0.3;
      p.g.visible = on;
      p.shadow.visible = on;
      if (!on) continue;
      const inP = eBack(prog(lt, p.delay, p.delay + 0.8));
      // Leaving, a prop spins and shrinks where it stands, one after another,
      // rather than flying at the lens and off the edge of the frame.
      const stagger = (p.n || 0) * 0.07;
      const out = p.index === scenes.length - 1 ? 0 : smooth(prog(t, s.end - 0.5 + stagger, s.end - 0.12 + stagger));
      p.g.position.copy(p.home);
      p.g.position.z -= (1 - clamp(inP)) * 6;
      const idle = lt * (p.kind === 'icon' ? 1.3 : 1.1) + (p.n || 0);
      p.g.rotation.set(
        (1 - inP) * 1.1 + Math.sin(idle) * 0.12,
        (1 - inP) * (p.kind === 'icon' ? -2.4 : -1.6) + Math.sin(idle * 0.8) * 0.28 + out * 2.2,
        (1 - inP) * -0.3,
      );
      const scale = Math.max(0.001, (0.4 + 0.6 * clamp(inP)) * (1 - out));
      p.g.scale.setScalar(scale);
      p.shadow.position.copy(p.g.position).add(V(p.size * 0.1 * scale, -p.size * 0.14 * scale, -p.size * 0.45));
      p.shadow.scale.setScalar(scale);
      p.shadow.material.opacity = 0.3 * clamp(inP) * (1 - out);
    }
    renderer.render(scene, camera);
  }

  return { render };
}

/**
 * A rounded slab whose front face carries a texture edge to edge (0..1 UVs
 * across the face) and whose bevelled sides take the second material.
 */
function iconSlab(size, radius, depth, bevel) {
  const inner = size - bevel * 2;
  const g = new THREE.ExtrudeGeometry(roundedRect(inner, inner, Math.max(0.001, radius - bevel)), { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 40 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  // Group 0 is the two caps: map their UVs across the face.
  const pos = g.attributes.position, uv = g.attributes.uv;
  const cap = g.groups[0];
  for (let i = cap.start; i < cap.start + cap.count; i++) {
    const v = g.index ? g.index.getX(i) : i;
    uv.setXY(v, pos.getX(v) / inner + 0.5, pos.getY(v) / inner + 0.5);
  }
  uv.needsUpdate = true;
  return g;
}

/** The average colour around an image's border: what an icon's sides should be. */
function edgeColour(img) {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, 32, 32);
  const d = g.getImageData(0, 0, 32, 32).data;
  let r = 0, gr = 0, b = 0, n = 0;
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      if (x > 2 && x < 29 && y > 2 && y < 29) continue;
      const k = (y * 32 + x) * 4;
      if (d[k + 3] < 128) continue;
      r += d[k]; gr += d[k + 1]; b += d[k + 2]; n++;
    }
  }
  return n ? new THREE.Color().setRGB(r / n / 255, gr / n / 255, b / n / 255, THREE.SRGBColorSpace) : new THREE.Color('#888888');
}
