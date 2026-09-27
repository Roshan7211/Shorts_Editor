/*
 * The sky: three.js's Preetham scattering model for the colour of the air at
 * any sun height, with a cloud layer of our own in place of its flat one —
 * domain-warped cumulus lit from the sun, darker where it is thick, bright at
 * the edges facing the sun, fading into haze with distance.
 *
 * The same cloud field is sampled from the ground along the sun's direction,
 * so the shadows sliding across the meadow belong to the clouds overhead.
 */
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';

/** Cloud base, in metres (a world unit is a metre). */
const CLOUD_HEIGHT = 900;

/** Shared by the sky and by every material that receives cloud shadows. */
const CLOUD_GLSL = /* glsl */ `
  uniform vec2 uCloudWind;
  uniform float uCloudCover;
  uniform float uCloudSoft;
  uniform float uCloudScale;
  uniform float uCloudHeight;

  float cHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float cNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x), mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float cFbm(vec2 p) {
    float v = 0.0, a = 0.5;
    mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
    for (int i = 0; i < 5; i++) { v += a * cNoise(p); p = r * p * 2.03; a *= 0.5; }
    return v;
  }
  /** 0..1: how much cloud is over this point of the cloud layer (xz in metres). */
  float cloudField(vec2 xz) {
    vec2 p = xz * uCloudScale + uCloudWind;
    vec2 q = vec2(cFbm(p), cFbm(p + vec2(5.2, 1.3)));
    float n = cFbm(p * 1.3 + q * 1.5);
    n -= 0.14 * cFbm(p * 5.0 + q * 2.0);
    return smoothstep(1.0 - uCloudCover, 1.0 - uCloudCover + uCloudSoft, n);
  }
`;

/**
 * Uniforms shared by the sky and the ground: updating them once moves the
 * clouds and their shadows together.
 */
export function cloudUniforms() {
  return {
    uCloudWind: { value: new THREE.Vector2() },
    uCloudCover: { value: 0.4 },
    uCloudSoft: { value: 0.34 },
    uCloudScale: { value: 1 / 900 },
    uCloudHeight: { value: CLOUD_HEIGHT },
    uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uCloudShadow: { value: 0.4 },
  };
}

/** The sky dome. Returns the mesh; `uniforms` are live. */
export function createSky(shared) {
  const base = Sky.SkyShader;
  let fragment = base.fragmentShader;
  const start = fragment.indexOf('// Clouds');
  const end = fragment.indexOf('gl_FragColor = vec4( texColor, 1.0 );');
  if (start < 0 || end < 0) throw new Error('three.js Sky shader changed: cloud block not found');
  fragment = fragment.slice(0, start) + /* glsl */ `
      texColor *= uSkyGain;
      if (direction.y > 0.0 && uCloudCover > 0.01) {
        float t = (uCloudHeight - cameraPosition.y) / direction.y;
        vec2 xz = cameraPosition.xz + direction.xz * t;
        float d = cloudField(xz);
        if (d > 0.002) {
          // Light reaching this part of the cloud: how much cloud lies between it and the sun.
          vec2 toSun = normalize(vSunDirection.xz + vec2(1e-4));
          float l1 = cloudField(xz + toSun * 110.0);
          float l2 = cloudField(xz + toSun * 300.0);
          float lit = exp(-(l1 * 1.7 + l2 * 0.9) * uThickness);
          float sunUp = clamp(vSunDirection.y * 4.0, 0.0, 1.0);
          vec3 c = mix(uCloudShade, uCloudLit, mix(0.45, lit, sunUp));
          // Thick cores go grey; thin edges facing the sun catch the light.
          c *= mix(1.0, 1.0 - uDarkness, smoothstep(0.3, 1.0, d));
          float toward = max(dot(direction, vSunDirection), 0.0);
          c += uCloudLit * pow(toward, 5.0) * (1.0 - d) * 0.7 * sunUp;
          // Far clouds sink into the haze at the horizon.
          float haze = 1.0 - exp(-t / 7000.0);
          c = mix(c, texColor, haze * 0.9);
          // Cloud bodies are opaque; only their edges thin out.
          texColor = mix(texColor, c, smoothstep(0.0, 0.55, d) * smoothstep(0.0, 0.06, direction.y));
        }
      }
      ` + fragment.slice(end);
  fragment = fragment.replace(
    'uniform float cloudScale;',
    `uniform float uSkyGain;
    uniform vec3 uCloudLit;
    uniform vec3 uCloudShade;
    uniform float uDarkness;
    uniform float uThickness;
    ${CLOUD_GLSL}
    uniform float cloudScale;`,
  );

  const uniforms = THREE.UniformsUtils.merge([
    base.uniforms,
    {
      uSkyGain: { value: 1 },
      uCloudLit: { value: new THREE.Color(1, 1, 1) },
      uCloudShade: { value: new THREE.Color(0.6, 0.65, 0.72) },
      uDarkness: { value: 0.3 },
      uThickness: { value: 1 },
    },
  ]);
  // The cloud layer's uniforms are the shared objects, not copies.
  for (const k of ['uCloudWind', 'uCloudCover', 'uCloudSoft', 'uCloudScale', 'uCloudHeight']) uniforms[k] = shared[k];
  uniforms.cloudCoverage.value = 0;

  const material = new THREE.ShaderMaterial({
    name: 'AdSky',
    uniforms,
    vertexShader: base.vertexShader,
    fragmentShader: fragment,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  mesh.scale.setScalar(700);
  mesh.frustumCulled = false;
  return mesh;
}

/** Sets a sky mesh's look from a mood's numbers (see SKY_MOODS). */
export function applySkyMood(sky, m, sunDir) {
  const u = sky.material.uniforms;
  u.sunPosition.value.copy(sunDir);
  u.turbidity.value = m.turbidity;
  u.rayleigh.value = m.rayleigh;
  u.mieCoefficient.value = m.mie;
  u.mieDirectionalG.value = m.mieG;
  u.uSkyGain.value = m.skyGain;
  u.uDarkness.value = m.darkness;
  u.uThickness.value = m.thickness;
  // Colours arrive as strings from the mood table, or as Colors once blended.
  u.uCloudLit.value.set(m.sunColor).multiplyScalar(m.cloudLit);
  u.uCloudShade.value.set(m.horizon).multiplyScalar(m.cloudShade);
}

/**
 * Cloud shadows on a lit material: the cloud field is read where the sun's ray
 * through this point meets the cloud layer. Direct light is what a cloud takes
 * away, so the darkening scales with how clear the sky otherwise is.
 */
export function addCloudShadows(material, shared, key) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previous?.call(material, shader, renderer);
    for (const k of Object.keys(shared)) shader.uniforms[k] = shared[k];
    shader.vertexShader = 'varying vec3 vCloudWorld;\n' + shader.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 cloudLocal = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cloudLocal = instanceMatrix * cloudLocal;
      #endif
      vCloudWorld = (modelMatrix * cloudLocal).xyz;`,
    );
    shader.fragmentShader = `uniform vec3 uSunDir;\nuniform float uCloudShadow;\nvarying vec3 vCloudWorld;\n${CLOUD_GLSL}\n` + shader.fragmentShader.replace(
      '#include <dithering_fragment>',
      `{
        vec3 sd = normalize(uSunDir);
        vec2 cxz = vCloudWorld.xz + sd.xz * ((uCloudHeight - vCloudWorld.y) / max(sd.y, 0.08));
        gl_FragColor.rgb *= 1.0 - uCloudShadow * cloudField(cxz);
      }
      #include <dithering_fragment>`,
    );
  };
  // Patched materials must not share a compiled program with unpatched ones.
  material.customProgramCacheKey = () => `cloud-shadows:${key}`;
}

/**
 * Light for shiny things from the sky itself: each mood's sky, prefiltered
 * into an environment map once, so reflections and ambient light match what
 * is overhead.
 */
export function skyEnvironments(renderer, shared, moods, sunDirFor) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const sky = createSky(shared);
  sky.scale.setScalar(50);
  // No sun disc: the directional light is the sun. Blurred into the
  // environment, its disc became a second, shadowless sun that washed
  // everything out.
  sky.material.uniforms.showSunDisc.value = 0;
  envScene.add(sky);
  const out = {};
  for (const [name, m] of Object.entries(moods)) {
    applySkyMood(sky, m, sunDirFor(m));
    out[name] = pmrem.fromScene(envScene, 0.02, 0.1, 100).texture;
  }
  pmrem.dispose();
  return out;
}
