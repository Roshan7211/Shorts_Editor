/*
 * What every Short starts from: a renderer set up for 1080x1920, a soft
 * studio to reflect, a key light that casts shadows, a lens, and the hand-off
 * to the page (`finish`). A scene adds its world to `scene`, places `camera`,
 * and gives `finish` a render(t) that is a pure function of t.
 *
 * `finish` also takes the Short's sounds: a flat list of moments, each
 * {t, kind, gain, pan, pitch}, which kit/sound.py turns into the soundtrack.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { canvasTexture, col } from './common3d.js';

export const W = 1080, H = 1920, TAU = Math.PI * 2;

/** A bright room of soft panels for glossy things to reflect; `tint` is the colour of its walls. */
function room(renderer, tint) {
  const env = new THREE.Scene();
  env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 40, 40), new THREE.MeshBasicMaterial({ color: col(tint).multiplyScalar(0.7), side: THREE.BackSide })));
  const panel = (w, h, x, y, z, color, power) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  panel(12, 8, -7, 12, 9, '#ffffff', 5);
  panel(2, 14, 12, 2, 4, '#ffffff', 6);
  panel(10, 3, 0, -9, 8, tint, 2);
  panel(12, 12, 0, 4, -14, '#cfe6ff', 1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const map = pmrem.fromScene(env, 0.04).texture;
  pmrem.dispose();
  return map;
}

/*
 * One fragment that comes out as not-a-number (a normal of no length will do it) is spread by the bloom over
 * the whole frame, which is then blank. This mends any such pixel from its neighbours before it gets there,
 * and holds the brightest highlights to what the bloom can use.
 */
const MEND = {
  uniforms: { tDiffuse: { value: null }, texel: { value: new THREE.Vector2(1 / W, 1 / H) } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 texel; varying vec2 vUv;
    bool bad(vec3 c) { return any(isnan(c)) || any(isinf(c)); }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      if (bad(c)) {
        vec4 sum = vec4(0.0);
        for (int k = 0; k < 4; k++) {
          vec3 n = texture2D(tDiffuse, vUv + texel * vec2(k == 0 ? 1.0 : k == 1 ? -1.0 : 0.0, k == 2 ? 1.0 : k == 3 ? -1.0 : 0.0)).rgb;
          if (!bad(n)) sum += vec4(n, 1.0);
        }
        c = sum.a > 0.0 ? sum.rgb / sum.a : vec3(0.0);
      }
      gl_FragColor = vec4(min(c, vec3(48.0)), 1.0);
    }`,
};

/*
 * What a real camera adds, after everything else: grain that changes every frame, a soft fall-off to the
 * corners, a little colour fringing towards the edges, and a grade that warms the lights and cools the shadows.
 */
const FILM = {
  uniforms: { tDiffuse: { value: null }, seed: { value: 0 }, grain: { value: 0.035 }, vignette: { value: 0.28 }, aberration: { value: 0.0012 }, warmth: { value: 0.06 }, saturation: { value: 1 }, contrast: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float seed, grain, vignette, aberration, warmth, saturation, contrast; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed * 7.13) * 43758.5453); }
    void main() {
      vec2 d = vUv - 0.5;
      float r2 = dot(d * vec2(0.5625, 1.0), d * vec2(0.5625, 1.0)) * 4.0;
      vec2 shift = d * aberration * r2;
      vec3 c = vec3(texture2D(tDiffuse, vUv + shift).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - shift).b);
      float lum = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(lum), c, saturation);
      c = (c - 0.5) * contrast + 0.5;
      c += warmth * vec3(0.6, 0.25, -0.45) * smoothstep(0.35, 1.0, lum) + warmth * vec3(-0.25, -0.05, 0.35) * (1.0 - smoothstep(0.0, 0.45, lum));
      c *= 1.0 - vignette * smoothstep(0.25, 1.35, r2);
      c += (hash(vUv * 1920.0) - 0.5) * grain * (0.6 + 0.4 * (1.0 - lum));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};
/** The time of the frame being drawn, which the grain is seeded from (set by `finish`). */
let frameTime = 0;

/**
 * backdrop: colours of a vertical gradient behind everything, top to bottom.
 * lens: { focus, aperture, maxblur } for depth of field, or nothing for none.
 * shadow: half-size of the square the key light's shadows cover, around the origin.
 * ao: { radius, thickness, blend } for contact shading in corners and under things (GTAO), or nothing.
 * film: { grain, vignette, aberration, warmth, saturation, contrast } for a camera's look over the finished frame, or nothing.
 * softShadows: shadows with soft, photographic edges; shadowMap: their resolution.
 */
export function createStage({ fov = 30, tint = '#ffe8f1', backdrop = ['#cfd9ff', '#ffe3ee'], envIntensity = 0.55, hemi = ['#ffffff', '#ffc9dd', 0.7], key = { color: '#fff6ee', intensity: 2.1, position: [-6, 14, 9] }, shadow = 10, lens = null, bloom = null, ao = null, film = null, softShadows = false, shadowMap = 2048, ss = 1 } = {}) {
  const canvas = document.getElementById('world');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  // ss: supersampling (2 draws at 2160x3840; the page's screenshot, or finish()'s blur canvas, scales it down to 1080x1920).
  renderer.setPixelRatio(ss);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Neutral keeps candy colours as they are; filmic curves grey them.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = softShadows ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = room(renderer, tint);
  scene.environmentIntensity = envIntensity;
  scene.background = canvasTexture(8, 512, (g, w, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    backdrop.forEach((c, i) => v.addColorStop(i / (backdrop.length - 1), c));
    g.fillStyle = v;
    g.fillRect(0, 0, w, h);
  });
  const camera = new THREE.PerspectiveCamera(fov, W / H, 0.5, 400);

  scene.add(new THREE.HemisphereLight(hemi[0], hemi[1], hemi[2]));
  const light = new THREE.DirectionalLight(key.color, key.intensity);
  light.position.set(...key.position);
  light.castShadow = true;
  light.shadow.mapSize.set(shadowMap, shadowMap);
  Object.assign(light.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: 1, far: 80 });
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.03;
  light.shadow.radius = 5;
  scene.add(light);

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W * ss, H * ss, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new ShaderPass(MEND));
  if (ao) {
    const gtao = new GTAOPass(scene, camera, W * ss, H * ss);
    gtao.output = GTAOPass.OUTPUT.Default;
    gtao.blendIntensity = ao.blend ?? 1;
    gtao.updateGtaoMaterial({ radius: ao.radius ?? 0.25, distanceExponent: 1, thickness: ao.thickness ?? 1, scale: 1, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
    composer.addPass(gtao);
  }
  const bokeh = lens ? new BokehPass(scene, camera, lens) : null;
  if (bokeh) composer.addPass(bokeh);
  // A bloom of strength 0 (or none) isn't added at all, so nothing can glow (Roshan, 13 Nov 2026: "always too much").
  if (bloom && bloom[0] > 0) composer.addPass(new UnrealBloomPass(new THREE.Vector2(W / 2, H / 2), ...bloom));
  composer.addPass(new OutputPass());
  if (film) {
    const pass = new ShaderPass(FILM);
    for (const [k, v] of Object.entries(film)) pass.uniforms[k].value = v;
    composer.addPass(pass);
    const draw = composer.render.bind(composer);
    composer.render = (dt) => { pass.uniforms.seed.value = (frameTime * 30) % 997; draw(dt); };
  }
  // `bokeh` is the lens, if one was asked for: a scene that moves its camera sets bokeh.uniforms.focus.value as it goes.
  return { renderer, scene, camera, composer, light, bokeh };
}

/** A line of words over the picture: y in page pixels, size in px. Returns the element, to change as the Short plays. */
export function words(text, y, size, style = {}) {
  const el = document.createElement('div');
  el.className = 'line';
  el.textContent = text;
  Object.assign(el.style, { top: `${y}px`, fontSize: `${size}px`, ...style });
  document.getElementById('over').appendChild(el);
  return el;
}

/**
 * Hands the Short to the page: what make.ts draws, the sounds it is scored from, and anything worth printing.
 * A narrated Short also gives `voice`, [{t, line}]: when each line of its script.js starts; and may give `music`,
 * {mood, seed, scenes: [{start, end, kind}], drops}, for ad-music.py to write under the voice.
 */
export function finish({ duration, render, sounds = [], info = {}, loop = true, voice = [], music = null, mix = null, blur = null }) {
  window.render = (t) => { frameTime = t; return render(t); };
  // blur: {samples, shutter}: cinematic motion blur. Each frame is drawn `samples` times across `shutter` of a frame
  // (0.5 = a 180-degree shutter), ending on t itself, and averaged on a 2D canvas laid over the 3D one.
  if (blur) {
    const world = document.getElementById('world');
    const acc = document.createElement('canvas');
    acc.width = W; acc.height = H;
    acc.style.cssText = 'position:absolute;left:0;top:0;width:1080px;height:1920px';
    world.after(acc);
    const g = acc.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    window.render = (t) => {
      let out;
      for (let k = 0; k < blur.samples; k++) {
        const tt = Math.max(0, t - (blur.shutter / 30) * (1 - k / Math.max(1, blur.samples - 1)));
        frameTime = tt;
        out = render(tt);
        g.globalAlpha = 1 / (k + 1);
        g.drawImage(world, 0, 0, W, H);
      }
      g.globalAlpha = 1;
      return out;
    };
  }
  // `loop` tells the sound to fold what rings past the end back onto the start; a race, which ends, says no.
  // `mix` is how sound.py balances a narrated Short: {voice: 'clear', sounds: 0.35} for the voice-first mix.
  window.AD_EVENTS = { duration, events: sounds, loop, voice, ...(music ? { music } : {}), ...(mix ? { mix } : {}) };
  window.AD_INFO = info;
  window.AD_READY = Promise.resolve(true);
  const query = new URLSearchParams(location.search);
  if (query.has('play')) {
    const t0 = performance.now();
    const tick = () => { render(((performance.now() - t0) / 1000) % duration); requestAnimationFrame(tick); };
    tick();
  } else {
    render(Number(query.get('t')) || 0);
  }
}
