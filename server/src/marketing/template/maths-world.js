/*
 * The maths world: a graph-paper night. A mirror-gloss floor ruled like
 * squared paper runs to a glowing horizon, and one sum is worked out on it in
 * extruded type, a place at a time:
 *
 *   problem  x² = 25 drops onto the grid; the tempting x = 5 is struck out
 *   solve    a viewfinder frames it, a flash, and both answers light up
 *   orbit    rings and solids circling where the phone stands
 *   steps    a staircase out of the grid, a line of working on each riser,
 *            and a ball of light that climbs it to the answer
 *   field    waves of light, behind the feature tiles
 *   graph    the parabola that crosses its axis twice: why there are two answers
 *
 * A place is chosen by the kind of scene, so any storyboard gets a sensible
 * world; the camera flies up and over from one to the next. Every frame is a
 * pure function of t.
 */
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { V, col, eBack, eOut, mixCol, prog, smooth, studio } from './common3d.js';

/** How far apart the places are, along the way the camera flies. */
const SPACING = 30;
/** The sum the world works out. Its trap is the point: the square root has two signs. */
const SUM = { problem: 'x² = 25', wrong: 'x = 5', working: 'x = ±√25', answer: 'x = ±5' };
/** The signs that drift between the places. */
const SIGNS = '+−×÷=π√%∞∑';
/** How far behind its place the end card's graph stands. */
const GRAPH_BACK = 5;
/** Never, for a time that hasn't been set: later than any ad. */
const NEVER = 1e9;

const lerp = (a, b, p) => a + (b - a) * p;
const bell = (t, c, w) => Math.exp(-(((t - c) / w) ** 2));

export function mathsMoods(P) {
  const m = (a, b, k) => mixCol(a, b, k).getStyle();
  return {
    // It is always night here: a mood is how much of the paper glows, and in what colour.
    //         zenith,                          horizon glow,                        the ruling,                           the floor between the lines
    clear:    { sky: m(P.dark, P.primary, 0.05), horizon: m(P.dark, P.primary, 0.26), line: m(P.accent, '#ffffff', 0.2), floor: m(P.dark, P.primary, 0.04), keyColor: '#ffffff', rimColor: P.accent, light: 2.3, rim: 2.2, hemi: 0.4, env: 0.95, glow: 1.0 },
    night:    { sky: m(P.dark, '#000000', 0.35), horizon: m(P.dark, P.primary, 0.15), line: m(P.primary, '#ffffff', 0.3), floor: m(P.dark, '#000000', 0.3), keyColor: '#C4CFFF', rimColor: P.accent, light: 1.8, rim: 2.6, hemi: 0.28, env: 0.75, glow: 0.8 },
    overcast: { sky: m(P.dark, '#20242F', 0.4), horizon: m(P.dark, '#56628E', 0.22), line: '#8E9AC4', floor: m(P.dark, '#20242F', 0.3), keyColor: '#DCE3F5', rimColor: '#9AA8D8', light: 1.5, rim: 1.0, hemi: 0.35, env: 0.6, glow: 0.55 },
    rain:     { sky: m(P.dark, '#12151D', 0.5), horizon: m(P.dark, '#3C476C', 0.2), line: '#6F7CAB', floor: m(P.dark, '#12151D', 0.4), keyColor: '#C8D4E6', rimColor: '#8FB0FF', light: 1.2, rim: 1.2, hemi: 0.3, env: 0.5, glow: 0.45 },
    golden:   { sky: m(P.dark, '#1A0E2A', 0.5), horizon: m(m(P.dark, P.primary, 0.16), '#FF8A5C', 0.12), line: '#FFC98A', floor: m(P.dark, '#1A0E2A', 0.4), keyColor: '#FFE0BA', rimColor: '#FF9A50', light: 2.1, rim: 2.2, hemi: 0.32, env: 0.85, glow: 0.9 },
  };
}

/* ------------------------------------------------------------- the floor --- */

/**
 * Squared paper as a dark mirror. The reflection is the scene drawn again
 * from below the floor (three's Reflector); this shader lays the ruling over
 * it — a line a unit, a heavier one every five, drawn a pixel wide at any
 * distance — softens the reflection, and sends a ring of light across the
 * paper when something lands on it.
 */
const FloorShader = {
  name: 'GraphPaperFloor',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uBase: { value: new THREE.Color() },
    uLine: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() },
    uGlow: { value: 1 },
    /** Centre x, centre z, radius, strength. */
    uPulse: { value: new THREE.Vector4(0, 0, -1, 0) },
    uPulseColor: { value: new THREE.Color() },
  },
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
    uniform vec3 uBase, uLine, uFog, uPulseColor;
    uniform float uGlow;
    uniform vec4 uPulse;
    varying vec4 vUv;
    varying vec3 vWorld;
    // A ruled line, a constant width on screen, that fades out before the lines crowd together.
    float ruled(vec2 p, float width) {
      vec2 f = fwidth(p);
      vec2 g = abs(fract(p - 0.5) - 0.5) / f;
      float line = 1.0 - min(min(g.x, g.y) / width, 1.0);
      return line * (1.0 - smoothstep(0.18, 0.55, max(f.x, f.y)));
    }
    void main() {
      vec3 toCamera = cameraPosition - vWorld;
      float dist = length(toCamera);
      float facing = clamp(toCamera.y / dist, 0.0, 1.0);
      // Polished, not a mirror: strongest at a glancing angle, and a little soft.
      float fresnel = 0.16 + 0.62 * pow(1.0 - facing, 2.5);
      vec2 uv = vUv.xy / vUv.w;
      vec2 r = vec2(0.0022, 0.0040);
      vec3 mirror = texture2D(tDiffuse, uv).rgb * 0.36
        + (texture2D(tDiffuse, uv + vec2(r.x, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(r.x, 0.0)).rgb
         + texture2D(tDiffuse, uv + vec2(0.0, r.y)).rgb + texture2D(tDiffuse, uv - vec2(0.0, r.y)).rgb) * 0.16;
      float minor = ruled(vWorld.xz, 1.3);
      float major = ruled(vWorld.xz / 5.0, 1.9);
      float ring = uPulse.w * exp(-pow((length(vWorld.xz - uPulse.xy) - uPulse.z) / 0.45, 2.0));
      vec3 c = uBase + mirror * fresnel
        + uLine * uGlow * (minor * 0.3 + major * 0.95)
        + uPulseColor * ring * (0.35 + minor * 1.6 + major * 2.2);
      float fog = 1.0 - exp(-pow(dist * 0.03, 2.0));
      gl_FragColor = vec4(mix(c, uFog, fog), 1.0);
    }`,
};

const SkyShader = {
  uniforms: { uSky: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform vec3 uSky, uHorizon;
    varying vec3 vDir;
    void main() {
      float h = normalize(vDir).y;
      vec3 c = mix(uHorizon, uSky, smoothstep(0.0, 0.22, h));
      // The glow where the paper meets the sky; the floor's fog is this colour.
      c += uHorizon * 0.6 * exp(-abs(h) * 13.0);
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/* ------------------------------------------------------------- the world --- */

export async function buildMaths(ctx) {
  const { scene, P, rand, renderer, scenes, camera } = ctx;
  const font = new Font((await import('./world-font.js')).default);
  const actors = [];
  /** Rings of light sent across the floor: { t, x, z, colour }. */
  const pulses = [];
  /** What the soundtrack plays: where things land, the shutter, where the beat comes in, the climb. */
  const events = { hits: [], snaps: [], drops: [], climbs: [], chimes: [] };

  scene.background = col(P.dark);
  scene.fog = new THREE.Fog(P.dark, 20, 62);
  scene.environment = studio(renderer, P.accent);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({ ...SkyShader, uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), side: THREE.BackSide, depthWrite: false, fog: false }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  const starAt = new Float32Array(700 * 3);
  for (let i = 0; i < 700; i++) {
    const a = rand() * Math.PI * 2, h = 0.06 + rand() * 0.9, r = Math.sqrt(1 - h * h);
    starAt.set([Math.cos(a) * r * 260, h * 260, Math.sin(a) * r * 260], i * 3);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starAt, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0.55, fog: false, depthWrite: false }));
  stars.frustumCulled = false;
  scene.add(stars);

  const floor = new Reflector(new THREE.PlaneGeometry(700, 700), { textureWidth: 1080, textureHeight: 1920, shader: FloorShader, multisample: 4 });
  floor.rotation.x = -Math.PI / 2;
  // The lens draws the scene again with every material replaced, for depth and
  // for occlusion; those passes never look at the mirror, so it needn't be redrawn for them.
  const reflect = floor.onBeforeRender;
  floor.onBeforeRender = function (r, s, c) { if (!s.overrideMaterial) reflect.call(this, r, s, c); };
  scene.add(floor);
  const paper = floor.material.uniforms;

  const key = new THREE.DirectionalLight('#ffffff', 2.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 9, bottom: -3, near: 1, far: 50 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  const rim = new THREE.DirectionalLight(P.accent, 1.8);
  const hemi = new THREE.HemisphereLight('#ffffff', P.dark, 0.4);
  scene.add(key, key.target, rim, rim.target, hemi);

  /* ------------------------------------------------------------ type --- */

  const glossy = (colour) => new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });
  const lit = (colour, power) => new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: power, roughness: 0.3 });
  const WHITE = '#F3F5FF';
  const WRONG = '#F04438';

  /** One character, extruded, centred on its own middle so it can turn about it. */
  const shapes = new Map();
  const glyphShape = (ch) => {
    if (!shapes.has(ch)) {
      const g = new TextGeometry(ch, { font, size: 1, depth: 0.26, curveSegments: 8, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.022, bevelSegments: 4 });
      g.computeBoundingBox();
      const b = g.boundingBox;
      const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2;
      g.translate(-cx, -cy, -0.13);
      shapes.set(ch, { g, cx, cy });
    }
    return shapes.get(ch);
  };
  const advance = (ch) => (ch === ' ' ? 0.34 : (font.data.glyphs[ch]?.ha ?? 0) / font.data.resolution);

  /**
   * A line of type, one mesh a character, as large as `size` but no wider
   * than `fit`. Each glyph's `home` is where it stands, with the line centred
   * on x = 0 and its baseline at y = 0.
   */
  function setLine(text, size, fit, material, parent = scene) {
    const width = [...text].reduce((w, ch) => w + advance(ch), 0);
    const s = Math.min(size, fit / width);
    let pen = -width / 2;
    const glyphs = [];
    for (const ch of text) {
      if (ch !== ' ' && font.data.glyphs[ch]) {
        const { g, cx, cy } = glyphShape(ch);
        const mesh = new THREE.Mesh(g, material.clone());
        mesh.castShadow = true;
        mesh.scale.setScalar(s);
        parent.add(mesh);
        glyphs.push({ mesh, home: V((pen + cx) * s, cy * s, 0) });
      }
      pen += advance(ch);
    }
    return { glyphs, size: s, width: width * s };
  }
  const moveLine = (line, by) => { line.glyphs.forEach((g) => { g.home.add(by); g.mesh.position.copy(g.home); }); return line; };

  /* --------------------------------------------------------- the places --- */

  let statements = 0;
  const roles = scenes.map((s) =>
    s.kind === 'hero' ? 'problem'
      : s.kind === 'statement' ? (statements++ ? 'steps' : 'solve')
        : s.kind === 'icons' ? 'field'
          : s.kind === 'end' ? 'graph' : 'orbit');
  // A problem and its solution share a place; everything else has its own, further on.
  const anchors = [];
  roles.forEach((role, i) => {
    const shared = role === 'solve' && roles[i - 1] === 'problem';
    anchors.push(i === 0 ? 0 : anchors[i - 1] - (shared ? 0 : SPACING));
  });

  /** The sum: it lands, the wrong answer is struck out, and a snap brings the right one. */
  function problem(c, hero, solve) {
    const t0 = (hero ?? solve).start;
    const tSnap = solve ? solve.start + 0.5 : NEVER;
    const sum = moveLine(setLine(SUM.problem, 0.62, 2.7, glossy(WHITE)), V(0, 1.85, c));
    // Already falling in the ad's first frame: the opening has no empty beat.
    const land = (i) => t0 + 0.02 + i * 0.1;
    pulses.push({ t: land(2), x: 0, z: c, colour: mixCol(P.primary, '#ffffff', 0.4) });
    events.hits.push(land(sum.glyphs.length - 1));

    const grey = col('#AEB6D0'), red = col(WRONG);
    const wrong = hero ? moveLine(setLine(SUM.wrong, 0.5, 2.2, glossy('#AEB6D0')), V(0, 0.72, c + 0.2)) : null;
    // Offered a third of the way through the opening, struck out past the half.
    const opening = hero ? hero.end - hero.start : 0;
    const tWrong = t0 + opening * 0.36, tCross = t0 + opening * 0.58;
    const cross = new THREE.Group();
    if (wrong) {
      events.hits.push(tCross);
      const bar = new THREE.BoxGeometry(wrong.width * 1.15, 0.07, 0.07);
      for (const tilt of [0.36, -0.36]) {
        const m = new THREE.Mesh(bar, lit(WRONG, 1.0));
        m.rotation.z = tilt;
        cross.add(m);
      }
      cross.position.set(0, 0.72 + wrong.size * 0.36, c + 0.45);
      scene.add(cross);
    }

    const answer = solve ? moveLine(setLine(SUM.answer, 0.68, 2.6, lit(P.accent, 1.25)), V(0, 0.62, c + 0.2)) : null;
    if (solve) {
      pulses.push({ t: tSnap, x: 0, z: c, colour: col(P.accent) });
      events.snaps.push(tSnap);
      events.drops.push(tSnap);
    }

    // The viewfinder: four corners that close on the sum, then the shutter.
    const finder = new THREE.Group();
    const corners = [];
    if (solve) {
      const lightBar = lit('#ffffff', 1.6);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const corner = new THREE.Group();
        const across = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.045), lightBar);
        across.position.x = -sx * 0.23;
        const up = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.46, 0.045), lightBar);
        up.position.y = -sy * 0.23;
        corner.add(across, up);
        finder.add(corner);
        corners.push({ corner, at: V(sx * 1.48, sy * 1.2, 0) });
      }
      finder.position.set(0, 1.5, c + 0.7);
      scene.add(finder);
    }

    actors.push((t) => {
      const gone = smooth(prog(t, tSnap - 0.3, tSnap - 0.02));
      sum.glyphs.forEach((g, i) => {
        const fall = prog(t, land(i) - 0.42, land(i));
        const after = t - land(i);
        const settle = after > 0 ? Math.sin(after * 20) * Math.exp(-after * 8) * 0.07 : 0;
        const hop = Math.sin(Math.PI * prog(t, tSnap + i * 0.05, tSnap + i * 0.05 + 0.36)) * 0.2;
        g.mesh.visible = fall > 0;
        g.mesh.position.set(g.home.x, g.home.y + (1 - fall * fall) * 4 + settle + hop, g.home.z);
        g.mesh.rotation.set((1 - fall) * 1.1, 0, (1 - fall) * (i % 2 ? 0.5 : -0.5));
      });
      wrong?.glyphs.forEach((g, i) => {
        const pop = eBack(prog(t, tWrong + i * 0.05, tWrong + i * 0.05 + 0.35));
        const shake = t > tCross ? Math.sin((t - tCross) * 55) * Math.exp(-(t - tCross) * 6) * 0.07 : 0;
        g.mesh.position.set(g.home.x + shake, g.home.y - gone * 1.0, g.home.z);
        g.mesh.rotation.x = gone * 1.4;
        g.mesh.scale.setScalar(Math.max(0.001, wrong.size * pop * (1 - gone)));
        g.mesh.material.color.lerpColors(grey, red, prog(t, tCross, tCross + 0.2));
      });
      if (wrong) {
        const struck = prog(t, tCross, tCross + 0.2);
        cross.visible = struck > 0 && gone < 1;
        cross.scale.setScalar(lerp(2.4, 1, eOut(struck)) * (1 - gone));
      }
      answer?.glyphs.forEach((g, i) => {
        const p = eBack(prog(t, tSnap + 0.1 + i * 0.07, tSnap + 0.52 + i * 0.07));
        g.mesh.position.set(g.home.x, g.home.y + Math.sin(t * 1.4 + i) * 0.02, g.home.z);
        g.mesh.rotation.x = (1 - p) * -1.3;
        g.mesh.scale.setScalar(Math.max(0.001, answer.size * p));
      });
      if (solve) {
        const lt = t - solve.start;
        finder.visible = lt > 0.04 && t < tSnap + 0.1;
        const close = lerp(1.4, 1, eOut(prog(lt, 0.04, 0.42)));
        corners.forEach(({ corner, at }) => corner.position.copy(at).multiplyScalar(close));
      }
    });
    // The shutter: for a moment the whole frame is light.
    return solve ? (t) => bell(t, tSnap, 0.075) * 1.7 : null;
  }

  /** Rings and solids circling the middle of the frame, where the phone stands. */
  function orbit(c, s) {
    const g = new THREE.Group();
    g.position.set(0, 1.62, c - 1.5);
    scene.add(g);
    const inner = new THREE.Group();
    inner.add(new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.02, 12, 160), lit(P.accent, 2.0)));
    // The inner ring is a dial: a mark every fifteen degrees, a longer one every ninety.
    const mark = lit('#ffffff', 1.3);
    for (let n = 0; n < 24; n++) {
      const a = (n / 24) * Math.PI * 2, long = n % 6 === 0;
      const m = new THREE.Mesh(new THREE.BoxGeometry(long ? 0.2 : 0.09, 0.022, 0.022), mark);
      m.position.set(Math.cos(a) * (1.72 - (long ? 0.13 : 0.08)), Math.sin(a) * (1.72 - (long ? 0.13 : 0.08)), 0);
      m.rotation.z = a;
      inner.add(m);
    }
    const outer = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.014, 12, 160), lit('#ffffff', 1.3));
    g.add(inner, outer);

    const colours = [P.accent, WHITE, mixCol(P.primary, '#ffffff', 0.35).getStyle(), P.primary, mixCol(P.accent, P.primary, 0.5).getStyle()];
    const solids = [
      new THREE.IcosahedronGeometry(0.34, 0), new THREE.OctahedronGeometry(0.33, 0), new THREE.DodecahedronGeometry(0.3, 0),
      new THREE.TetrahedronGeometry(0.36, 0), new THREE.BoxGeometry(0.44, 0.44, 0.44), new THREE.ConeGeometry(0.28, 0.5, 5),
    ].map((geo, n) => {
      const m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: colours[n % colours.length], roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, flatShading: true }));
      m.castShadow = true;
      scene.add(m);
      return { m, y: 0.55 + n * 0.5, ph: (n / 6) * Math.PI * 2 + rand(), spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(1.6) };
    });

    actors.push((t) => {
      const lt = t - s.start;
      const inP = eBack(prog(lt, -0.3, 0.7));
      g.scale.setScalar(Math.max(0.001, inP));
      inner.rotation.set(0.12, Math.sin(lt * 0.5) * 0.5, lt * 0.22);
      outer.rotation.set(1.05 + Math.sin(lt * 0.4) * 0.25, lt * 0.5, 0);
      for (const o of solids) {
        // Each on its own level of a flattened orbit: across the frame's edges, behind the middle.
        const a = o.ph + lt * 0.42;
        o.m.position.set(Math.cos(a) * 1.55, o.y + Math.sin(lt * 0.8 + o.ph) * 0.1, c - 1.5 + Math.sin(a) * 2.3);
        o.m.rotation.set(lt * o.spin.x, lt * o.spin.y, lt * o.spin.z);
        o.m.scale.setScalar(Math.max(0.001, inP));
      }
    });
  }

  /** The working, a line a step, and a light that climbs it. */
  function steps(c, s) {
    const WIDTH = 2.5, RISE = 0.8, RUN = 0.95;
    const lines = [SUM.problem, SUM.working, SUM.answer];
    const top = (k) => RISE * (k + 1);
    const slabColour = mixCol(P.primary, P.dark, 0.2);
    const made = lines.map((text, k) => {
      const g = new THREE.Group();
      const last = k === lines.length - 1;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, top(k), RUN), new THREE.MeshPhysicalMaterial({ color: slabColour, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 }));
      slab.position.y = top(k) / 2;
      slab.castShadow = slab.receiveShadow = true;
      // A line of light along the nosing; it flares when the ball lands.
      const nosing = new THREE.Mesh(new THREE.BoxGeometry(WIDTH, 0.03, 0.03), lit(last ? P.accent : '#ffffff', 0.5));
      nosing.position.set(0, top(k), RUN / 2);
      g.add(slab, nosing);
      const type = moveLine(setLine(text, 0.44, WIDTH - 0.4, last ? lit(P.accent, 0.2) : glossy(WHITE), g), V(0, RISE * k + 0.2, RUN / 2 + 0.11));
      g.position.set(0, 0, c - RUN * k);
      scene.add(g);
      return { g, nosing, type, last };
    });
    // Each step rises in turn, and the ball lands on it just after.
    const rises = (k) => s.start + 0.2 + k * 0.6;
    const lands = (k) => rises(k) + 0.62;
    const R = 0.13;
    const spot = (k) => (k < 0 ? V(-1.75, R, c + 1.5) : V([-0.8, 0, 0.8][k] ?? 0, top(k) + R, c - RUN * k));
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 24), lit('#ffffff', 2.4));
    const glow = new THREE.PointLight(P.accent, 0, 5, 1.6);
    scene.add(ball, glow);
    pulses.push({ t: lands(lines.length - 1), x: 0, z: c - RUN, colour: col(P.accent) });
    lines.forEach((_, k) => events.climbs.push(lands(k)));

    actors.push((t) => {
      made.forEach(({ g, nosing, type, last }, k) => {
        const up = eBack(prog(t, rises(k), rises(k) + 0.5));
        g.position.y = -(1 - up) * (top(k) + 0.3);
        g.visible = t > rises(k);
        const since = t - lands(k);
        nosing.material.emissiveIntensity = since < 0 ? 0.5 : 1.3 + 3 * Math.exp(-since * 3);
        if (last) type.glyphs.forEach((gl) => { gl.mesh.material.emissiveIntensity = since < 0 ? 0.25 : 1.4 - 0.4 * Math.exp(-since * 4); });
      });
      // Which hop the ball is on, and how far through it.
      let k = 0;
      while (k < lines.length - 1 && t > lands(k)) k++;
      const p = prog(t, lands(k) - 0.42, lands(k));
      const from = spot(k - 1), to = spot(k);
      ball.position.lerpVectors(from, to, smooth(p));
      ball.position.y += Math.sin(Math.PI * p) * 0.7;
      const rest = t - lands(lines.length - 1);
      if (rest > 0) ball.position.y += Math.abs(Math.sin(rest * 3)) * 0.12 * Math.exp(-rest * 0.6);
      ball.visible = t > s.start - 0.2;
      glow.position.copy(ball.position);
      glow.intensity = ball.visible ? 5 : 0;
    });
  }

  /** Dotted waves rolling across the distance: something moving, nothing to read. */
  function field(c, s) {
    const ROWS = 3, DOTS = 90;
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 12, 8), new THREE.MeshBasicMaterial(), ROWS * DOTS);
    dots.frustumCulled = false;
    // Brighter than white, so they glow: alternate rows in the accent.
    for (let i = 0; i < ROWS * DOTS; i++) dots.setColorAt(i, col(Math.floor(i / DOTS) % 2 ? P.accent : '#ffffff').multiplyScalar(1.8));
    scene.add(dots);
    const m = new THREE.Matrix4();
    actors.push((t) => {
      const lt = t - s.start;
      // Bright enough to show from the place before: kept for its own scene.
      dots.visible = lt > -1 && t < s.end + 1;
      if (!dots.visible) return;
      for (let row = 0; row < ROWS; row++) {
        for (let n = 0; n < DOTS; n++) {
          const x = (n / (DOTS - 1) - 0.5) * 18;
          const y = 0.75 + row * 0.7 + Math.sin(x * (0.7 + row * 0.13) - lt * (1.3 + row * 0.25) + row * 1.7) * (0.4 + row * 0.06);
          m.makeTranslation(x, y, c - 7 - row * 2.4);
          dots.setMatrixAt(row * DOTS + n, m);
        }
      }
      dots.instanceMatrix.needsUpdate = true;
    });
  }

  /** The curve behind the sum: it crosses its axis twice, once for each answer. */
  function graph(c, s) {
    // Set behind the app icon, above every word of the end card: the curve
    // comes out from under the icon, crosses its axis either side of it, and
    // climbs out of the top of the frame.
    const Z = c - GRAPH_BACK, AXIS = 2.95, ROOT = 1.38, DIP = 0.83, TOP = 6.4;
    const k = DIP / (ROOT * ROOT);
    const g = new THREE.Group();
    g.position.set(0, 0, Z);
    scene.add(g);
    const axis = new THREE.Group();
    axis.add(new THREE.Mesh(new THREE.BoxGeometry(9, 0.028, 0.028), lit('#ffffff', 1.2)));
    for (let n = -7; n <= 7; n++) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.024, n % 2 ? 0.1 : 0.18, 0.024), lit('#ffffff', 1.2));
      tick.position.x = n * (ROOT / 2);
      axis.add(tick);
    }
    axis.position.y = AXIS;
    g.add(axis);

    const SEG = 220, RADIAL = 10;
    const xTop = Math.sqrt(ROOT * ROOT + (TOP - AXIS) / k);
    // Each arm is drawn from the bottom of the curve outwards and upwards.
    const arms = [-1, 1].map((side) => {
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 50 }, (_, n) => {
        const x = side * (n / 49) * xTop;
        return V(x, AXIS + k * (x * x - ROOT * ROOT), 0);
      }));
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, 0.04, RADIAL), lit(P.accent, 1.5));
      // Where along the arm it meets the axis.
      let u = 0;
      while (u < 1 && Math.abs(curve.getPointAt(u).x) < ROOT) u += 1 / 500;
      const root = new THREE.Mesh(new THREE.SphereGeometry(0.13, 32, 24), lit('#ffffff', 2.0));
      root.position.set(side * ROOT, AXIS, 0);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 12), new THREE.MeshBasicMaterial({ color: P.accent, transparent: true, opacity: 0.4, depthWrite: false }));
      g.add(tube, root, beam);
      return { tube, root, beam, u, side };
    });
    const from = s.start + 0.35, to = s.start + 1.9;
    const drawn = (t) => smooth(prog(t, from, to));
    for (const arm of arms) {
      arm.hit = from;
      while (arm.hit < to && drawn(arm.hit) < arm.u) arm.hit += 1 / 120;
    }
    pulses.push({ t: arms[0].hit, x: 0, z: Z, colour: col(P.accent) });
    for (const arm of arms) events.chimes.push(arm.hit);

    actors.push((t) => {
      const lt = t - s.start;
      g.visible = lt > -0.4;
      axis.scale.x = Math.max(0.001, eOut(prog(lt, -0.2, 0.6)));
      const p = drawn(t);
      for (const arm of arms) {
        arm.tube.geometry.setDrawRange(0, Math.floor(p * SEG) * RADIAL * 6);
        arm.root.scale.setScalar(Math.max(0.001, eBack(prog(t, arm.hit, arm.hit + 0.4))));
        const rise = eOut(prog(t, arm.hit, arm.hit + 0.9)) * 5;
        arm.beam.visible = rise > 0;
        arm.beam.scale.y = Math.max(0.001, rise);
        arm.beam.position.set(arm.side * ROOT, AXIS + rise / 2, 0);
      }
    });
  }

  let flash = null;
  const built = new Set();
  roles.forEach((role, i) => {
    const s = scenes[i], c = anchors[i];
    if (role === 'problem' || role === 'solve') {
      // One sum for the place, whichever of its two scenes the ad has.
      if (built.has(c)) return;
      built.add(c);
      const solve = role === 'solve' ? s : roles[i + 1] === 'solve' && anchors[i + 1] === c ? scenes[i + 1] : null;
      flash = problem(c, role === 'problem' ? s : null, solve) ?? flash;
    } else if (role === 'orbit') orbit(c, s);
    else if (role === 'steps') steps(c, s);
    else if (role === 'field') field(c, s);
    else graph(c, s);
  });

  /* --------------------------------------------------------------- signs --- */

  // Signs adrift between the places: the camera rushes through them on its
  // way. None hangs where a scene is framed — beside a headline, a sign reads
  // as part of it.
  const zEnd = anchors[anchors.length - 1] - 18;
  const framed = (x, z) => Math.abs(x) < 4.5 && anchors.some((c) => z > c - 13 && z < c + 12);
  const drift = [...SIGNS].filter((ch) => font.data.glyphs[ch]).map((ch) => {
    const COUNT = 14;
    const mesh = new THREE.InstancedMesh(glyphShape(ch).g, new THREE.MeshPhysicalMaterial({ color: mixCol(P.primary, P.dark, 0.25), roughness: 0.3, clearcoat: 0.6 }), COUNT);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const each = Array.from({ length: COUNT }, () => {
      let x, z;
      do { x = (rand() - 0.5) * 20; z = 14 + rand() * (zEnd - 14); } while (framed(x, z));
      return { at: V(x, 0.5 + rand() * 6.5, z), size: 0.22 + rand() * 0.4, ph: rand() * 6.28, spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5) };
    });
    return { mesh, each };
  });
  const turn = new THREE.Euler(), quat = new THREE.Quaternion(), place = new THREE.Matrix4(), at = V(0, 0, 0), size = V(1, 1, 1);

  /* -------------------------------------------------------------- camera --- */

  const SHOTS = {
    // Low and close under the sum as it lands, pulling back to take it all in.
    problem: (c) => ({ from: { p: V(-1.7, 1.0, c + 7.2), l: V(0, 1.7, c) }, to: { p: V(0.55, 1.75, c + 9.4), l: V(0, 1.5, c) } }),
    solve: (c) => ({ from: { p: V(0.55, 1.75, c + 9.4), l: V(0, 1.5, c) }, to: { p: V(-0.4, 1.55, c + 8.7), l: V(0, 1.45, c) } }),
    orbit: (c) => ({ from: { p: V(-0.9, 2.0, c + 9.6), l: V(0, 1.7, c - 1) }, to: { p: V(0.7, 1.6, c + 8.5), l: V(0, 1.7, c - 1) } }),
    steps: (c) => ({ from: { p: V(-1.2, 2.3, c + 9.8), l: V(0, 1.45, c - 0.9) }, to: { p: V(0.55, 1.8, c + 8.7), l: V(0, 1.45, c - 0.9) } }),
    field: (c) => ({ from: { p: V(0.8, 1.9, c + 9.2), l: V(0, 1.7, c) }, to: { p: V(-0.5, 1.65, c + 8.2), l: V(0, 1.7, c) } }),
    // Looking a little down, so the horizon's glow sits between the icon and the name, and at the graph, so it holds still behind the icon.
    graph: (c) => ({ from: { p: V(-0.6, 1.8, c + 9.4), l: V(0, 1.3, c - GRAPH_BACK) }, to: { p: V(0.4, 1.8, c + 8.8), l: V(0, 1.3, c - GRAPH_BACK) } }),
  };
  const shotFor = (_s, i) => {
    const shot = SHOTS[roles[i]](anchors[i]);
    // On to another place: up and over what stands here.
    return anchors[i + 1] !== undefined && anchors[i + 1] !== anchors[i] ? { ...shot, lift: 3.4, glide: 0.85 } : shot;
  };

  const focus = V(0, 0, 0);
  const keyDir = V(-0.55, 1.0, 0.8).normalize();
  const rimDir = V(0.65, 0.7, -1).normalize();
  const glowing = new THREE.Color();
  return {
    shotFor,
    events,
    lens: {
      // A world made of light: the lines, the answer and the curve should glow.
      bloom: { strength: 0.34, radius: 0.5, threshold: 1.15 },
      aperture: { hero: 0.0016, statement: 0.0018, device: 0.003, icons: 0.003, end: 0.0012 },
    },
    update(t, m) {
      glowing.copy(m.horizon).multiplyScalar(1.6);
      scene.background.copy(m.sky);
      scene.fog.color.copy(glowing);
      scene.environmentIntensity = m.env;
      sky.material.uniforms.uSky.value.copy(m.sky);
      sky.material.uniforms.uHorizon.value.copy(m.horizon);
      sky.position.copy(camera.position);
      stars.position.copy(camera.position);
      stars.material.opacity = 0.25 + 0.4 * m.glow;

      // The paper lies under the camera wherever it flies; its ruling is fixed to the world.
      floor.position.set(camera.position.x, 0, camera.position.z);
      paper.uBase.value.copy(m.floor);
      paper.uLine.value.copy(m.line);
      paper.uFog.value.copy(glowing);
      paper.uGlow.value = m.glow;
      const pulse = pulses.reduce((latest, p) => (p.t <= t && (!latest || p.t > latest.t) ? p : latest), null);
      const age = pulse ? t - pulse.t : NEVER;
      paper.uPulse.value.set(pulse?.x ?? 0, pulse?.z ?? 0, age * 8, age < 1.8 ? 1 - age / 1.8 : 0);
      if (pulse) paper.uPulseColor.value.copy(pulse.colour);

      focus.set(camera.position.x, 0, camera.position.z - 9);
      key.target.position.copy(focus);
      key.position.copy(focus).addScaledVector(keyDir, 24);
      key.color.copy(m.keyColor);
      key.intensity = m.light;
      rim.target.position.copy(focus);
      rim.position.copy(focus).addScaledVector(rimDir, 24);
      rim.color.copy(m.rimColor);
      rim.intensity = m.rim;
      hemi.intensity = m.hemi;
      renderer.toneMappingExposure = 1 + (flash ? flash(t) : 0);

      for (const act of actors) act(t);
      for (const { mesh, each } of drift) {
        each.forEach((d, n) => {
          at.set(d.at.x + Math.sin(t * 0.3 + d.ph) * 0.3, d.at.y + Math.sin(t * 0.4 + d.ph * 2) * 0.35, d.at.z);
          quat.setFromEuler(turn.set(t * d.spin.x + d.ph, t * d.spin.y, t * d.spin.z + d.ph));
          mesh.setMatrixAt(n, place.compose(at, quat, size.setScalar(d.size)));
        });
        mesh.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
