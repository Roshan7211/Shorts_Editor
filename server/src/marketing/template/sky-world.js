/*
 * The outdoor world: a sky with weather, a meadow, and — for laundry apps — a
 * clothesline. Built from the ad's seed; every frame a pure function of t.
 */
import * as THREE from 'three';
import { V, canvasTexture, clamp, col, glowTexture, mixCol } from './common3d.js';
import { addCloudShadows, applySkyMood, cloudUniforms, createSky, skyEnvironments } from './atmosphere.js';
import { Cloth } from './cloth.js';

/**
 * Photographed textures (assets/textures, CC0), when the render ships them.
 * Anything missing falls back to what is drawn here, so a world always builds.
 */
async function loadTextures(base) {
  if (!base) return {};
  const loader = new THREE.TextureLoader();
  const names = ['grass_detail', 'grass_nor', 'wood_diff', 'wood_nor', 'bark_diff', 'bark_nor', 'jersey_nor', 'waffle_nor'];
  const out = {};
  await Promise.all(names.map(async (name) => {
    try {
      const t = await loader.loadAsync(`${base}${name}.jpg`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (name.endsWith('_diff') || name.endsWith('_detail')) t.colorSpace = THREE.SRGBColorSpace;
      out[name] = t;
    } catch { /* missing: drawn instead */ }
  }));
  return out;
}

/** A texture tiled `n` times, without disturbing other users of the same image. */
const tiled = (t, x, y = x) => {
  if (!t) return null;
  const c = t.clone();
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
};

const FOV = 35, W = 1080, H = 1920;

/**
 * What each mood looks like. A scene names a mood; the world blends between
 * them across cuts, so rain rolls in and clears rather than switching.
 */
export const SKY_MOODS = {
  //        sun height (sin), air (Preetham),             clouds,                                        light
  clear:    { sunElev: 0.62, turbidity: 2.4, rayleigh: 1.1, mie: 0.004, mieG: 0.8, skyGain: 0.45, coverage: 0.56, darkness: 0.28, thickness: 0.8, cloudLit: 2.1, cloudShade: 0.95, cloudShadow: 0.38, sun: 1, sunColor: '#FFF3E2', light: 2.2, hemi: 0.28, env: 0.6, horizon: '#A9C3DE', rain: 0, wind: 0.5, stars: 0 },
  overcast: { sunElev: 0.55, turbidity: 9, rayleigh: 0.5, mie: 0.01, mieG: 0.7, skyGain: 0.5, coverage: 0.9, darkness: 0.45, thickness: 1.4, cloudLit: 0.95, cloudShade: 0.72, cloudShadow: 0.0, sun: 0.2, sunColor: '#E6EBF2', light: 1.0, hemi: 0.4, env: 0.6, horizon: '#BCC5CF', rain: 0, wind: 0.8, stars: 0 },
  rain:     { sunElev: 0.5, turbidity: 12, rayleigh: 0.35, mie: 0.012, mieG: 0.7, skyGain: 0.42, coverage: 1.0, darkness: 0.62, thickness: 1.8, cloudLit: 0.72, cloudShade: 0.6, cloudShadow: 0.0, sun: 0.05, sunColor: '#D5DDE8', light: 0.6, hemi: 0.3, env: 0.4, horizon: '#8995A2', rain: 1, wind: 1.3, stars: 0 },
  golden:   { sunElev: 0.09, turbidity: 5, rayleigh: 2.2, mie: 0.006, mieG: 0.86, skyGain: 0.55, coverage: 0.52, darkness: 0.25, thickness: 0.8, cloudLit: 1.9, cloudShade: 0.8, cloudShadow: 0.32, sun: 1, sunColor: '#FFB36B', light: 2.0, hemi: 0.25, env: 0.6, horizon: '#EFC7A6', rain: 0, wind: 0.4, stars: 0 },
  night:    { sunElev: -0.2, turbidity: 2, rayleigh: 1, mie: 0.004, mieG: 0.8, skyGain: 0.6, coverage: 0.3, darkness: 0.6, thickness: 1.0, cloudLit: 0.25, cloudShade: 0.5, cloudShadow: 0.0, sun: 0, sunColor: '#A9BCFF', light: 0.3, hemi: 0.2, env: 0.6, horizon: '#1B2340', rain: 0, wind: 0.3, stars: 1 },
};

/**
 * The sun comes from the front-left, at about 45°: light that gives the
 * washing shape without flattening it, and throws its shadows back across the
 * grass where they can be seen. Its height comes from the mood.
 */
const SUN_AZIMUTH = new THREE.Vector3(-0.72, 0, 0.62).normalize();
export function sunDirection(elev, out = new THREE.Vector3()) {
  const e = Math.max(elev, -0.3);
  return out.copy(SUN_AZIMUTH).multiplyScalar(Math.sqrt(1 - e * e)).setY(e).normalize();
}
/** At night the key is the moon, higher and from the other side. */
const MOON = new THREE.Vector3(0.45, 0.7, 0.55).normalize();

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

export async function buildSky(ctx) {
  const { scene, P, rand, theme, camera, logo } = ctx;
  const tex = await loadTextures(ctx.textures);

  const { renderer } = ctx;
  /** The mood of the scene on screen at t, for the sky light, which changes at the cut. */
  const dominant = (t) => (ctx.scenes.find((sc) => t < sc.end) ?? ctx.scenes[ctx.scenes.length - 1])?.mood || 'clear';
  const clouds = cloudUniforms();
  const sky = createSky(clouds);
  scene.add(sky);
  // Reflections and ambient light come from the sky of the scene's mood.
  const envs = skyEnvironments(renderer, clouds, SKY_MOODS, (m) => sunDirection(m.sunElev));

  const hemi = new THREE.HemisphereLight('#ffffff', '#6a8f55', 1);
  // The sun is the key light, so the light and the sky agree; its shadows fall
  // back across the grass, where the camera sees them.
  const sunLight = new THREE.DirectionalLight('#ffffff', 2);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  Object.assign(sunLight.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 60 });
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(hemi, sunLight, sunLight.target);

  const glow = glowTexture();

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
  // Matte: grass scatters light, it doesn't mirror the sky. A photographed
  // lawn gives the detail (levelled to grey, so the colour is the meadow's own
  // green); its normals carry the tufts.
  const groundMat = tex.grass_detail
    ? new THREE.MeshStandardMaterial({
        color: grass, map: tiled(tex.grass_detail, 260), normalMap: tiled(tex.grass_nor, 260),
        normalScale: new THREE.Vector2(1.2, 1.2), roughness: 1, envMapIntensity: 0.15,
      })
    : new THREE.MeshStandardMaterial({ color: grass, map: turf, roughness: 1, envMapIntensity: 0.15 });
  addCloudShadows(groundMat, clouds, 'ground');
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
  const bladeMat = new THREE.MeshStandardMaterial({ color: grass, vertexColors: true, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 0.15 });
  swayingGrass(bladeMat, sway, BLADE_H);
  addCloudShadows(bladeMat, clouds, 'grass');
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
  const leafMats = [0.75, 0.9, 1.05].map((k) => new THREE.MeshStandardMaterial({ color: grass.clone().multiplyScalar(k * 0.9), vertexColors: true, roughness: 1, envMapIntensity: 0.2 }));
  const barkMat = tex.bark_diff
    ? new THREE.MeshStandardMaterial({ map: tiled(tex.bark_diff, 1, 3), normalMap: tiled(tex.bark_nor, 1, 3), roughness: 1 })
    : new THREE.MeshStandardMaterial({ color: '#6B4F3A', roughness: 1 });
  // Leafy masses, not balls: each crown is a sphere pushed in and out by layered
  // waves, smooth-shaded, and darker underneath and in its hollows, where light
  // doesn't reach. (A sphere, not an icosahedron: its shared vertices keep the shading smooth.)
  const crowns = [0, 1, 2, 3].map(() => {
    const g = new THREE.SphereGeometry(1, 56, 40);
    const pos = g.attributes.position;
    const shade = new Float32Array(pos.count * 3);
    const [a, b, c] = [rand() * 6, rand() * 6, rand() * 6];
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const wave = 0.16 * Math.sin(x * 5 + a) * Math.sin(y * 4.5 + b) + 0.1 * Math.sin(z * 7 + c) * Math.cos(x * 6.5 - y * 3)
        + 0.05 * Math.sin(x * 13 + y * 11 + z * 9 + a);
      pos.setXYZ(i, x * (1 + wave), y * (1 + wave) * 0.9, z * (1 + wave));
      const k = (0.55 + 0.35 * (y * 0.5 + 0.5)) * (0.8 + 1.2 * Math.max(0, wave));
      shade.set([k, k, k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    g.computeVertexNormals();
    return g;
  });
  for (let i = 0; i < 26; i++) {
    const tree = new THREE.Group();
    const h = 1.6 + rand() * 1.6;
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h, 8), barkMat);
    trunk.position.y = h / 2;
    tree.add(trunk);
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(crowns[Math.floor(rand() * crowns.length)], leafMats[Math.floor(rand() * 3)]);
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
    b.scale.setScalar(0.9);
    scene.add(b);
    return { b, left, right, dx: -Math.abs(i - 2) * 0.9, dy: -Math.abs(i - 2) * 0.35 + (rand() - 0.5) * 0.2, dz: (i - 2) * 0.8, ph: rand() * 6 };
  });

  // Without a clothesline the shots still need a subject where the line would
  // be: an old tree, a little behind it, standing alone in the meadow.
  if (!theme.props?.includes('clothesline')) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 3.2, 20), barkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    tree.add(trunk);
    for (let k = 0; k < 6; k++) {
      const c = new THREE.Mesh(crowns[k % crowns.length], leafMats[k % 3]);
      c.scale.setScalar(1.1 + rand() * 0.6);
      c.position.set((rand() - 0.5) * 2.2, 3.4 + rand() * 1.4, (rand() - 0.5) * 1.6);
      c.castShadow = true;
      tree.add(c);
    }
    // Off to the right and set back: framed beside the text, never behind it.
    tree.position.set(3.4, 0, -9);
    tree.scale.setScalar(0.85);
    scene.add(tree);
  }

  // The clothesline: two T-posts, a sagging line, and the washing in the brand's colours.
  const cloths = [];
  const clothMats = [];
  /** How windy the mood is at time t, for the cloth, which is stepped on its own clock. */
  const windAt = (t) => ctx.moodAt(Math.max(0, t)).wind;
  if (theme.props?.includes('clothesline')) {
    const wood = tex.wood_diff
      ? new THREE.MeshStandardMaterial({ color: '#E8E2D8', map: tiled(tex.wood_diff, 0.5, 2), normalMap: tiled(tex.wood_nor, 0.5, 2), roughness: 0.85, envMapIntensity: 0.3 })
      : new THREE.MeshStandardMaterial({ color: '#ffffff', map: woodTexture(rand), roughness: 0.75, envMapIntensity: 0.3 });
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
      const SEG = 20;
      const geo = new THREE.PlaneGeometry(w, h, SEG, SEG);
      geo.translate(0, -h / 2, 0);
      const map = garmentTexture(item.k, item.fill, item.trim, rand, item.logo ? logo : null);
      map.anisotropy = 8;
      // Knit for shirts, socks and the dress; waffle weave for the towel. Cotton has a soft sheen.
      const weaveTex = item.k === 'towel' ? tex.waffle_nor : tex.jersey_nor;
      const mat = new THREE.MeshPhysicalMaterial({
        map, side: THREE.DoubleSide, alphaTest: 0.5, roughness: 0.9, envMapIntensity: 0.35,
        normalMap: tiled(weaveTex, item.k === 'towel' ? 3 : 5), normalScale: new THREE.Vector2(0.6, 0.6),
        sheen: 0.5, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff'),
      });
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
      // Held along the line between the pegs; the corners outside them hang free.
      const phase = rand() * 6.28;
      const cloth = new Cloth(geo, SEG, SEG, (u) => u >= 0.1 && u <= 0.9, (t, out) => {
        // Gusts from the front-left: never quite steady, a little different at each garment.
        const speed = 1.5 + 4 * windAt(t);
        const gust = 0.6 + 0.25 * Math.sin(t * 0.8 + phase) + 0.15 * Math.sin(t * 2.3 + phase * 2);
        out.x = 0.45 * speed * gust;
        out.y = 0.05 * speed * Math.sin(t * 1.3 + phase);
        out.z = -speed * gust;
        return out;
      });
      cloths.push(cloth);
    });
  }

  // Rain: streaks that fall through the space the camera uses.
  const DROPS = 2200;
  const rainGeo = new THREE.BufferGeometry();
  const rainPos = new Float32Array(DROPS * 6);
  const drops = Array.from({ length: DROPS }, () => ({ x: -9 + rand() * 20, z: -8 + rand() * 16, ph: rand() * 12, sp: 9 + rand() * 4, len: 0.22 + rand() * 0.2 }));
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#dfe8f3', transparent: true, opacity: 0, depthWrite: false });
  // Real rain on camera is fine and faint: most streaks barely register.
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
    ctx.hud.add(sp);
    return { sp, along, strength: [0.16, 0.22, 0.12, 0.08][i] };
  });
  const sunNdc = V(0, 0, 0);

  scene.fog = new THREE.Fog('#A9C3DE', 60, 420);

  const shots = {
    // Opens looking up into the blue, then comes down to the line.
    hero:      { from: { p: V(0, 8, 17), l: V(0, 12, 0) }, to: { p: V(0, 2.5, 8.2), l: V(0, 1.8, 0) } },
    statement: { from: { p: V(-2.4, 1.7, 4.8), l: V(0.3, 1.75, 0) }, to: { p: V(-1.3, 1.6, 4.0), l: V(0.5, 1.75, 0) } },
    device:    { from: { p: V(0.4, 1.3, 7.2), l: V(0, 4.8, -6) }, to: { p: V(-0.4, 1.4, 6.4), l: V(0.3, 5.2, -6) } },
    icons:     { from: { p: V(4, 2.2, 7), l: V(9, 11, -30) }, to: { p: V(3, 2.4, 6), l: V(6, 12, -30) } },
    features:  { from: { p: V(4, 2.2, 7), l: V(9, 11, -30) }, to: { p: V(3, 2.4, 6), l: V(6, 12, -30) } },
    carousel:  { from: { p: V(-5, 4.5, 9), l: V(-5, 5.5, -6) }, to: { p: V(-4.2, 4.8, 8), l: V(-4.6, 5.6, -6) } },
    wall:      { from: { p: V(-5, 4.5, 9), l: V(-5, 5.5, -6) }, to: { p: V(-4.2, 4.8, 8), l: V(-4.6, 5.6, -6) } },
    end:       { from: { p: V(0, 3.4, 14), l: V(0, 4.8, 0) }, to: { p: V(0, 3.0, 12), l: V(0, 4.4, 0) } },
  };

  const sunDir = V(0, 1, 0);
  const white = col('#ffffff');
  const sunFar = V(0, 0, 0);
  return {
    shots,
    update(t, m) {
      // Sky, clouds and their shadows.
      sunDirection(m.sunElev, sunDir);
      applySkyMood(sky, m, sunDir);
      clouds.uCloudWind.value.set(t * 0.0045 * (0.6 + m.wind), t * 0.0012);
      clouds.uCloudCover.value = m.coverage;
      clouds.uSunDir.value.copy(sunDir);
      clouds.uCloudShadow.value = m.cloudShadow;
      scene.environment = envs[dominant(t)];
      scene.environmentIntensity = m.env;

      // The key: the sun, or the moon once it has set.
      const key = m.sunElev > 0.03 ? sunDir : MOON;
      sunLight.position.copy(key).multiplyScalar(30);
      sunLight.color.copy(m.sunColor).lerp(white, 0.35);
      sunLight.intensity = m.light;
      // Overcast light is diffuse: the shadows soften away as the sun goes in.
      sunLight.shadow.intensity = 0.2 + 0.7 * m.sun;
      hemi.color.copy(m.horizon);
      hemi.intensity = m.hemi;
      scene.fog.color.copy(m.horizon);
      // Wet grass and wet washing go darker in the rain.
      const wet = 1 - 0.28 * m.rain;
      groundMat.color.copy(grass).multiplyScalar(0.85 * wet);
      bladeMat.color.copy(grass).multiplyScalar(0.9 * wet);
      hillMat.color.copy(groundMat.color).multiplyScalar(0.8);
      for (const mat of clothMats) mat.color.setScalar(wet);
      starMat.opacity = m.stars;
      sway.time.value = t;
      sway.wind.value = m.wind;

      // Birds only in fair weather.
      birdMat.opacity = clamp(1 - m.rain * 2 - m.stars * 2);
      for (const b of birds) {
        b.b.visible = birdMat.opacity > 0.01;
        b.b.position.set(-40 + ((t * 2.6) % 80) + b.dx, 18 + b.dy + Math.sin(t * 0.7) * 0.4, -55 + b.dz);
        const flap = Math.sin(t * 9 + b.ph) * 0.65;
        b.left.rotation.z = flap;
        b.right.rotation.z = -flap;
        b.b.rotation.y = -Math.PI / 2;
      }

      // Washing in the wind.
      for (const c of cloths) {
        c.advanceTo(t);
        c.write();
      }

      rainMat.opacity = 0.32 * m.rain;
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
      sunNdc.copy(sunFar.copy(sunDir).multiplyScalar(300).add(camera.position)).project(camera);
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
