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
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  V, canvasTexture, clamp, col, eBack, mixCol, prog, rng, roundedRect, smooth, studio,
} from './common3d.js';
import { SKY_MOODS, buildSky } from './sky-world.js';
import { buildStudio, studioMoods } from './studio-world.js';
import { tubeIcon } from './icons3d.js';

const W = 1080, H = 1920, FOV = 35;

/* ----------------------------------------------------------------- moods --- */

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

/* -------------------------------------------------------------- the lens --- */

/**
 * The last touch before tone mapping, in linear light: a little more colour
 * and contrast, warm highlights over cool shadows, and the faint colour
 * fringing a real lens has towards the corners.
 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.07 },
    uGain: { value: new THREE.Vector3(1.03, 1.0, 0.965) },
    uLift: { value: new THREE.Vector3(0.0, 0.002, 0.006) },
    uFringe: { value: 0.006 },
  },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uSaturation, uContrast, uFringe;
    uniform vec3 uGain, uLift;
    varying vec2 vUv;
    void main() {
      vec2 c = vUv - 0.5;
      float k = dot(c, c) * uFringe;
      vec3 col = vec3(texture2D(tDiffuse, vUv - c * k).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + c * k).b);
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSaturation);
      col = max((col - 0.18) * uContrast + 0.18, 0.0);
      col = col * uGain + uLift;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

/**
 * How shallow the focus is in each kind of shot. A close-up of the washing
 * blurs the meadow behind it; the phone shot throws the sky well out of focus;
 * wide shots keep most things sharp.
 */
const APERTURE = { hero: 0.0009, statement: 0.0028, device: 0.004, icons: 0.003, features: 0.003, end: 0.0014 };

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
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const P = AD.palette;
  const theme = AD.theme || { world: 'studio', seed: 1 };
  const scene = new THREE.Scene();
  const envMap = studio(renderer, P.accent);
  const camera = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 1000);
  scene.add(camera);
  /**
   * Props that belong to a scene rather than the world — feature tiles, the
   * app icon, the lens flare — are drawn after the lens effects, so the depth
   * of field never softens what the viewer is meant to read.
   */
  const hud = new THREE.Scene();
  const hudCamera = new THREE.PerspectiveCamera(FOV, W / H, 0.05, 100);
  const hudKey = new THREE.DirectionalLight('#ffffff', 1.4);
  hudKey.position.set(-3, 4, 5);
  hud.add(hudKey, new THREE.AmbientLight('#ffffff', 0.25));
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
  const ctx = { scene, P, rand: rng(theme.seed), theme, scenes, camera, logo, renderer, hud, icons };

  const moods = moodBlender(scenes, theme.world === 'sky' ? SKY_MOODS : studioMoods(P));
  ctx.moodAt = moods;
  ctx.textures = AD.textures;
  const world = theme.world === 'sky' ? await buildSky(ctx) : buildStudio(ctx);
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
    hud.add(m);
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
        hud.add(g);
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
      hud.add(g);
      props.push({ g, home: g.position.clone(), scene: s, index: i, delay: 0.2, kind: 'icon', size, shadow: dropShadow(size) });
    }
  }

  // The lens: occlusion where things meet, depth of field, a glow on the
  // brightest highlights, then the grade. Multisampled, so edges stay clean.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, W, H);
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.5, thickness: 1.5, scale: 1.0, samples: 12 });
  composer.addPass(gtao);
  const bokeh = new BokehPass(scene, camera, { focus: 8, aperture: 0.001, maxblur: 0.006 });
  composer.addPass(bokeh);
  // Only real highlights glow: white cotton in sunlight must stay white, not haloed.
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), 0.12, 0.4, 1.35));
  composer.addPass(new ShaderPass(GradeShader));
  composer.addPass(new OutputPass());

  const focusAt = V(0, 0, 0);
  function render(t) {
    const m = moods(t);
    world.update(t, m);
    const { pos, look } = path(t);
    // A camera operator's hands: a slow drift that never quite settles.
    camera.position.copy(pos).add(V(
      Math.sin(t * 0.83) * 0.011 + Math.sin(t * 2.1 + 1.3) * 0.004,
      Math.sin(t * 1.07 + 0.7) * 0.009 + Math.sin(t * 2.6) * 0.003,
      Math.sin(t * 0.61 + 2.1) * 0.008,
    ));
    focusAt.copy(look).add(V(Math.sin(t * 0.7) * 0.02, Math.sin(t * 0.9 + 1) * 0.015, 0));
    camera.lookAt(focusAt);

    // Focus on what the shot is looking at; aperture by the kind of shot.
    const current = scenes.find((sc) => t < sc.end) ?? scenes[scenes.length - 1];
    bokeh.uniforms.focus.value = camera.position.distanceTo(look);
    bokeh.uniforms.aperture.value = APERTURE[current.kind] ?? 0.0015;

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
    composer.render();
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(hud, hudCamera);
    renderer.autoClear = true;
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
