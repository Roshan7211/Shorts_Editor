/*
 * The studio world: a product-photography set for apps that don't live
 * outdoors. A seamless cove — floor curving up into the back wall — in a tint
 * of the brand, lit by a soft key that casts real shadows and a coloured rim,
 * with a still life of glossy objects to either side of each shot and one of
 * the app's own feature icons standing on a plinth as its hero piece.
 *
 * Scenes sit side by side along the set; the camera tracks from one to the
 * next. Built from the ad's seed; every frame a pure function of t.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, appIconSlab, col, glowTexture, mixCol, studio } from './common3d.js';
import { tubeIcon } from './icons3d.js';

/** How far apart the scenes' sets are, along x. */
const SPACING = 10;
/** The back wall, and the radius of the curve where the floor meets it. */
const WALL_Z = -9, COVE_R = 5, WALL_H = 40;

export function studioMoods(P) {
  const tint = (c, k) => mixCol(P.primary, c, k).getStyle();
  return {
    //         the set's colour,                               key light,          rim light (edges)
    clear:    { cove: tint('#ffffff', 0.2), keyColor: '#FFF6EA', rimColor: P.accent, light: 2.6, rim: 1.4, hemi: 0.35, env: 0.8, dust: 0.25 },
    overcast: { cove: tint('#8A929C', 0.55), keyColor: '#E9EEF5', rimColor: '#CFD8E3', light: 1.7, rim: 0.6, hemi: 0.4, env: 0.6, dust: 0.15 },
    rain:     { cove: tint('#2C3440', 0.62), keyColor: '#C8D4E6', rimColor: '#8FB0FF', light: 1.15, rim: 1.0, hemi: 0.3, env: 0.45, dust: 0.1 },
    golden:   { cove: mixCol(P.accent, P.primary, 0.45).getStyle(), keyColor: '#FFC98A', rimColor: '#FF9A50', light: 2.4, rim: 1.8, hemi: 0.3, env: 0.7, dust: 0.4 },
    night:    { cove: mixCol(P.dark, P.primary, 0.3).getStyle(), keyColor: '#9FB4FF', rimColor: P.accent, light: 0.9, rim: 2.4, hemi: 0.15, env: 0.4, dust: 0.5 },
  };
}

/** Floor and back wall as one seamless surface: flat, a quarter-circle cove, then straight up. */
function coveGeometry(x0, x1) {
  const profile = [[30, 0], [WALL_Z + COVE_R, 0]];
  for (let k = 1; k <= 24; k++) {
    const a = -Math.PI / 2 - (k / 24) * (Math.PI / 2);
    profile.push([WALL_Z + COVE_R + COVE_R * Math.cos(a), COVE_R + COVE_R * Math.sin(a)]);
  }
  profile.push([WALL_Z, WALL_H]);
  const pos = [];
  const index = [];
  profile.forEach(([z, y], i) => {
    pos.push(x0, y, z, x1, y, z);
    if (i > 0) {
      const a = (i - 1) * 2, b = i * 2;
      index.push(a, a + 1, b, a + 1, b + 1, b);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

export function buildStudio(ctx) {
  const { scene, P, rand, renderer, scenes, icons, logo, name } = ctx;
  const anchors = scenes.map((_, i) => V(i * SPACING, 0, 0));
  const span = [-SPACING * 2, (scenes.length + 1) * SPACING];

  // The set.
  const coveMat = new THREE.MeshStandardMaterial({ color: P.primary, roughness: 0.5, metalness: 0, envMapIntensity: 0.4 });
  const cove = new THREE.Mesh(coveGeometry(span[0], span[1]), coveMat);
  cove.receiveShadow = true;
  scene.add(cove);
  scene.background = col(P.dark);
  scene.fog = new THREE.Fog(P.dark, 25, 70);
  scene.environment = studio(renderer, P.accent);

  // Light: a soft key from high front-left that casts the shadows, a coloured
  // rim from behind for the edges, and a little fill.
  const key = new THREE.DirectionalLight('#ffffff', 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 50 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 6;
  const rim = new THREE.DirectionalLight(P.accent, 1.4);
  const hemi = new THREE.HemisphereLight('#ffffff', P.dark, 0.35);
  scene.add(key, key.target, rim, rim.target, hemi);

  // Materials: gloss, satin and chrome in the brand's colours.
  const palette = [P.primary, P.accent, '#ffffff', mixCol(P.primary, '#ffffff', 0.45).getStyle(), mixCol(P.accent, P.primary, 0.5).getStyle()];
  const material = (colour) => {
    const kind = rand();
    return kind < 0.2
      ? new THREE.MeshPhysicalMaterial({ color: mixCol(colour, '#ffffff', 0.35), metalness: 1, roughness: 0.16 })
      : kind < 0.55
        ? new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4 })
        : new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06 });
  };
  const pick = () => palette[Math.floor(rand() * palette.length)];
  const place = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  // The app's own icons, for the hero pieces: its features, or a few good defaults.
  const featureIcons = scenes.flatMap((s) => s.pills.map((p) => p.icon)).filter((k, i, all) => icons[k] && all.indexOf(k) === i);
  const heroIcons = featureIcons.length ? featureIcons : ['sparkle', 'star', 'heart'];

  const floaters = [];
  anchors.forEach((a, i) => {
    const s = scenes[i];
    const end = i === anchors.length - 1;
    // The middle of the frame belongs to the text, the phone and the store
    // badge; a 9:16 frame is only ~20° across, so the still life sits just
    // inside its edges, set back where the frame is wider.
    // Text-heavy scenes get a cleaner set: the feature rows fill the icons
    // scene, so it keeps only the pieces floating high in the corners; on the
    // end card the plinths stand at the very edges, clear of the button.
    const sides = s.kind === 'icons' ? [] : [-1, 1];
    // An opening with no picture of its own has the app itself as its
    // subject: the icon, standing in the middle of the set.
    const centrepiece = s.kind === 'hero' && !s.images.length;
    if (centrepiece) {
      const stand = place(new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.0, 0.32, 96),
        new THREE.MeshPhysicalMaterial({ color: mixCol(P.primary, '#ffffff', 0.7), roughness: 0.4, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
      ));
      stand.position.set(a.x, 0.16, -1.8);
      const icon = appIconSlab(logo, 1.3, P.primary, name);
      icon.castShadow = true;
      const holder = new THREE.Group();
      holder.add(icon);
      holder.position.set(a.x, 0.32 + 0.65 + 0.3, -1.8);
      scene.add(holder);
      floaters.push({ m: holder, base: holder.position.clone(), ph: rand() * 6.28, sway: true, bob: 0.07 });
    }
    for (const side of sides) {
      const z = -2.5 - rand() * 1.5;
      const x = a.x + side * (end || centrepiece ? 2.05 : 1.35 + rand() * 0.25);
      // A plinth, and on it either the hero icon or an object.
      const ph = 0.5 + rand() * 0.9;
      const round = rand() < 0.5;
      const plinth = place(new THREE.Mesh(
        round ? new THREE.CylinderGeometry(0.55, 0.55, ph, 64) : new RoundedBoxGeometry(1.1, ph, 1.1, 5, 0.06),
        new THREE.MeshPhysicalMaterial({ color: mixCol(pick(), '#ffffff', 0.55), roughness: 0.55 }),
      ));
      plinth.position.set(x, ph / 2, z);
      const heroHere = side === (i % 2 ? 1 : -1) && s.kind !== 'icons';
      if (heroHere) {
        const markup = icons[heroIcons[i % heroIcons.length]];
        const glyph = tubeIcon(markup, new THREE.MeshPhysicalMaterial({ color: P.accent, metalness: 0.6, roughness: 0.2, clearcoat: 1 }), 1.3);
        glyph.traverse((o) => { o.castShadow = true; });
        const holder = new THREE.Group();
        holder.add(glyph);
        holder.position.set(x, ph + 0.8, z);
        scene.add(holder);
        floaters.push({ m: holder, base: holder.position.clone(), ph: rand() * 6.28, spin: V(0, 0.35, 0), bob: 0.06 });
      } else {
        const geos = [
          () => new THREE.SphereGeometry(0.45, 64, 48),
          () => new THREE.TorusGeometry(0.4, 0.15, 48, 96),
          () => new RoundedBoxGeometry(0.75, 0.75, 0.75, 6, 0.14),
          () => new THREE.TorusKnotGeometry(0.32, 0.11, 200, 32),
        ];
        const m = place(new THREE.Mesh(geos[Math.floor(rand() * geos.length)](), material(pick())));
        m.position.set(x, ph + 0.5, z);
        floaters.push({ m, base: m.position.clone(), ph: rand() * 6.28, spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(0.5), bob: 0.05 });
      }
      // Something resting on the floor beside it (not on the end card, where
      // the button is, nor beside the icon, which has the middle to itself).
      if (end || centrepiece) continue;
      const r = 0.22 + rand() * 0.3;
      const ball = place(new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), material(pick())));
      ball.position.set(x - side * (0.55 + rand() * 0.3), r, z + 1.1 + rand() * 0.6);
    }
    // A few small pieces floating higher up, at the edges of the frame. The
    // icons scene has none: its rows fill the frame, and the set alone is enough.
    for (let k = 0; k < (s.kind === 'icons' ? 0 : 3); k++) {
      const side = k % 2 ? 1 : -1;
      const m = place(new THREE.Mesh(
        rand() < 0.5 ? new THREE.CapsuleGeometry(0.12, 0.3, 12, 24) : new THREE.IcosahedronGeometry(0.18, 3),
        material(pick()),
      ));
      m.position.set(a.x + side * (1.0 + rand() * 0.8), 2.3 + rand() * 1.4, -2.5 - rand() * 2.5);
      floaters.push({ m, base: m.position.clone(), ph: rand() * 6.28, spin: V(rand() - 0.5, rand() - 0.5, rand() - 0.5), bob: 0.18 });
    }
  });

  // Dust in the light: fine motes the depth of field turns into soft specks.
  const DUST = 500;
  const dustPos = new Float32Array(DUST * 3);
  const dust = Array.from({ length: DUST }, () => ({
    x: span[0] + rand() * (span[1] - span[0]), y: 0.3 + rand() * 4, z: -6 + rand() * 12, ph: rand() * 6.28,
  }));
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: glowTexture(), size: 0.035, color: '#ffffff', transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(dustGeo, dustMat);
  motes.frustumCulled = false;
  scene.add(motes);

  const shotFor = (_s, i) => {
    const a = anchors[i];
    return {
      from: { p: V(a.x - 0.9, 1.75, a.z + 7.2), l: V(a.x, 1.15, a.z - 1.5) },
      to: { p: V(a.x + 0.7, 1.45, a.z + 6.2), l: V(a.x + 0.2, 1.05, a.z - 1.5) },
    };
  };

  const focus = V(0, 0, 0);
  const keyDir = V(-0.6, 1.0, 0.75).normalize();
  const rimDir = V(0.7, 0.8, -1).normalize();
  return {
    shotFor,
    update(t, m) {
      coveMat.color.copy(m.cove);
      scene.background.copy(m.cove).multiplyScalar(0.55);
      scene.fog.color.copy(scene.background);
      scene.environmentIntensity = m.env;

      // The shadows follow the set the camera is at.
      focus.set(ctx.camera.position.x, 0, 0);
      key.target.position.copy(focus);
      key.position.copy(focus).addScaledVector(keyDir, 22);
      key.color.copy(m.keyColor);
      key.intensity = m.light;
      rim.target.position.copy(focus);
      rim.position.copy(focus).addScaledVector(rimDir, 22);
      rim.color.copy(m.rimColor);
      rim.intensity = m.rim;
      hemi.intensity = m.hemi;

      for (const f of floaters) {
        f.m.position.y = f.base.y + Math.sin(t * 0.9 + f.ph) * f.bob;
        // The icon only turns a little either way: its face is the point.
        if (f.sway) f.m.rotation.set(-0.06, Math.sin(t * 0.55 + f.ph) * 0.32, Math.sin(t * 0.4 + f.ph) * 0.03);
        else f.m.rotation.set(t * f.spin.x + f.ph * (f.spin.x ? 1 : 0), t * f.spin.y + f.ph, t * f.spin.z);
      }
      dustMat.opacity = m.dust;
      for (let i = 0; i < DUST; i++) {
        const d = dust[i];
        dustPos[i * 3] = d.x + Math.sin(t * 0.21 + d.ph) * 0.4;
        dustPos[i * 3 + 1] = d.y + Math.sin(t * 0.17 + d.ph * 2) * 0.3;
        dustPos[i * 3 + 2] = d.z + Math.cos(t * 0.19 + d.ph) * 0.4;
      }
      dustGeo.attributes.position.needsUpdate = true;
    },
  };
}
