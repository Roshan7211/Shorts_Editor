/*
 * The gallery world: one long wall of a gallery at night, and the company's
 * best work hung on it. Every scene between the hook and the end card is an
 * exhibit: a tall lightbox on a plinth, under its own spot, with a museum label
 * beside it. A website exhibit scrolls through the live page as a phone shows
 * it; an app exhibit turns through its App Store screenshots; a square picture
 * among a scene's pictures is the product's icon, which the page shows beside
 * its name rather than the lightbox. A scene with no pictures is an empty
 * exhibit — lit, waiting for whoever is watching.
 *
 * The hook opens on the gallery dark and switches the exhibits' lights on one
 * by one down the wall; an empty exhibit stays dark until its own scene. The
 * camera walks from exhibit to exhibit and pulls back from the last for the
 * end card. One unit is ten centimetres; every frame is a pure function of t.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { V, canvasTexture, clamp, col, mixCol, prog, rng, smooth } from './common3d.js';

/** Exhibits along the wall, how far apart. */
const SPACING = 17;
/** A lightbox: its picture is this tall, its middle this high, its face this far off the wall. */
const PRINT_H = 10, MID_Y = 7.4, FACE_Z = 1.05;
/** The black frame round the picture. */
const BORDER = 0.24;
/** A website is shown as a phone shows it, through a window this shape. */
const PAGE_ASPECT = 0.56;
/** A camera's vertical field of view, as world3d sets it. */
const FOV = 35;

export function galleryMoods(P) {
  const m = (a, b, k) => mixCol(a, b, k).getStyle();
  return {
    //        the walls,                  the spots' colour, how bright, the room, the cove light along the floor
    night:    { wall: '#2A2826', spotColor: '#FFE9CC', spot: 1.0, hemi: 0.1, cove: m(P.primary, '#000000', 0.15), coveOn: 1.0, env: 0.35 },
    clear:    { wall: '#302E2B', spotColor: '#FFF2E0', spot: 1.05, hemi: 0.14, cove: P.primary, coveOn: 0.8, env: 0.4 },
    golden:   { wall: '#302A25', spotColor: '#FFD9A8', spot: 1.05, hemi: 0.13, cove: m(P.primary, '#FF9A50', 0.35), coveOn: 0.8, env: 0.4 },
    overcast: { wall: '#282828', spotColor: '#E8EDF5', spot: 0.85, hemi: 0.12, cove: m(P.primary, '#7C8AA6', 0.5), coveOn: 0.6, env: 0.32 },
    rain:     { wall: '#222326', spotColor: '#DCE4F0', spot: 0.75, hemi: 0.1, cove: m(P.primary, '#5C6A86', 0.5), coveOn: 0.5, env: 0.3 },
  };
}

/**
 * The floor: polished concrete that gives back a soft, dim reflection of the
 * lightboxes, strongest at a glancing angle. It is drawn over the lit concrete
 * beneath it, so the spots' pools still land on the floor.
 */
const SheenShader = {
  name: 'GallerySheen',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uStrength: { value: 0.5 } },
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
    uniform float uStrength;
    varying vec4 vUv;
    varying vec3 vWorld;
    void main() {
      vec3 toCamera = normalize(cameraPosition - vWorld);
      float fresnel = 0.12 + 0.7 * pow(1.0 - clamp(toCamera.y, 0.0, 1.0), 3.0);
      vec2 uv = vUv.xy / vUv.w;
      // Concrete is not glass: the reflection is blurred, more so up and down than across.
      vec3 c = vec3(0.0);
      for (int i = -3; i <= 3; i++) {
        float k = float(i);
        c += texture2D(tDiffuse, uv + vec2(k * 0.0012, k * 0.0045)).rgb * (1.0 - abs(k) / 4.0);
      }
      c /= 4.0;
      gl_FragColor = vec4(c, clamp(fresnel * uStrength, 0.0, 1.0));
    }`,
};

/** Concrete: blotches, a few darker flecks, the seams between pours. */
function concreteTexture(seed) {
  const r = rng(seed);
  const tex = canvasTexture(1024, 1024, (g, w, h) => {
    g.fillStyle = '#6E6A66';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = r() * w, y = r() * h, rad = 30 + r() * 160;
      const grad = g.createRadialGradient(x, y, 0, x, y, rad);
      const v = r() < 0.5 ? '0,0,0' : '255,255,255';
      grad.addColorStop(0, `rgba(${v},${0.03 + r() * 0.05})`);
      grad.addColorStop(1, `rgba(${v},0)`);
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 2600; i++) {
      g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.18})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    g.strokeStyle = 'rgba(0,0,0,.35)';
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 3);
  tex.anisotropy = 8;
  return tex;
}

/** Plaster: almost flat, with the faint unevenness of a painted wall. */
function plasterTexture(seed) {
  const r = rng(seed);
  const tex = canvasTexture(512, 512, (g, w, h) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = r() * w, y = r() * h, rad = 4 + r() * 40;
      g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.015 + r() * 0.03})`;
      g.beginPath();
      g.arc(x, y, rad, 0, Math.PI * 2);
      g.fill();
    }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 5);
  tex.colorSpace = THREE.NoColorSpace;
  return tex;
}

/** A museum label: the work's name, what it is, and where it lives. */
function labelTexture(lines, accent) {
  return canvasTexture(640, 400, (g, w, h) => {
    g.fillStyle = '#F4F1EA';
    g.fillRect(0, 0, w, h);
    g.fillStyle = accent;
    g.fillRect(48, 52, 46, 6);
    g.fillStyle = '#16161A';
    g.font = '700 52px "Avenir Next", "Helvetica Neue", Helvetica, sans-serif';
    g.fillText(lines[0] || '', 48, 140, w - 96);
    g.fillStyle = '#4A4A50';
    g.font = '500 32px "Avenir Next", "Helvetica Neue", Helvetica, sans-serif';
    (lines.slice(1) || []).forEach((l, n) => g.fillText(l, 48, 210 + n * 52, w - 96));
  });
}

export function buildGallery(ctx) {
  const { scene, P, renderer, scenes, theme } = ctx;
  const events = { steps: [], clunks: [] };
  const loader = new THREE.TextureLoader();
  const load = (src) => {
    const tex = loader.load(src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  };

  /* --------------------------------------------------------- the exhibits --- */

  const exhibitScenes = scenes.filter((s) => s.kind !== 'hero' && s.kind !== 'end');
  const ending = scenes.find((s) => s.kind === 'end');
  const opener = scenes[0].kind === 'hero' ? scenes[0] : null;
  const exhibits = exhibitScenes.map((s, e) => {
    const icon = s.images.find((im) => im.w && im.w === im.h);
    const pictures = s.images.filter((im) => im !== icon);
    const page = pictures.find((im) => im.h > im.w * 3);
    const prints = page ? [] : pictures;
    const aspect = page ? PAGE_ASPECT : prints.length ? prints[0].w / prints[0].h : 0.6;
    const name = [s.headline, s.accent].filter(Boolean).join(' ');
    const what = (s.eyebrow.split('·').pop() || '').trim();
    return { s, e, x: e * SPACING, icon, page, prints, empty: !pictures.length, aspect, w: PRINT_H * aspect, name, what };
  });
  // The lights come on down the wall in the hook; an empty exhibit's only in its own scene.
  let next = 0.3;
  for (const ex of exhibits) {
    ex.on = ex.empty || !opener ? Math.max(0, ex.s.start + (ex.empty ? 0.75 : 0)) : next;
    if (!ex.empty && opener) next += 0.42;
    if (ex.on > 0) events.clunks.push(ex.on);
  }
  /** 0 off, 1 on: a gallery light comes on with a catch, not a fade. */
  const lit = (t, at) => (t < at ? 0 : t < at + 0.05 ? 0.55 : t < at + 0.09 ? 0.3 : t < at + 0.16 ? 0.85 : 1);

  /* ------------------------------------------------------------- the room --- */

  scene.background = col('#060607');
  const wallMat = new THREE.MeshStandardMaterial({ color: '#2A2826', roughness: 0.93, bumpMap: plasterTexture(theme.seed), bumpScale: 0.6 });
  const span = Math.max(1, exhibits.length) * SPACING;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(span + 140, 34), wallMat);
  wall.position.set(span / 2 - SPACING / 2, 17, 0);
  wall.receiveShadow = true;
  scene.add(wall);

  const concrete = new THREE.Mesh(new THREE.PlaneGeometry(span + 140, 140), new THREE.MeshStandardMaterial({ map: concreteTexture(theme.seed + 1), roughness: 0.55, envMapIntensity: 0.4 }));
  concrete.rotation.x = -Math.PI / 2;
  concrete.position.set(span / 2 - SPACING / 2, 0, 70);
  concrete.receiveShadow = true;
  scene.add(concrete);
  const sheen = new Reflector(new THREE.PlaneGeometry(span + 140, 140), { textureWidth: 540, textureHeight: 960, shader: SheenShader, multisample: 0 });
  sheen.material.transparent = true;
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.set(span / 2 - SPACING / 2, 0.01, 70);
  // The lens draws the scene again for depth and occlusion; those passes needn't redraw the reflection.
  const reflect = sheen.onBeforeRender;
  sheen.onBeforeRender = function (r, s, c) { if (!s.overrideMaterial) reflect.call(this, r, s, c); };
  scene.add(sheen);

  // A dark ceiling with a lighting track, and a cove of the brand's colour along the foot of the wall.
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(span + 140, 140), new THREE.MeshStandardMaterial({ color: '#0C0C0E', roughness: 0.9 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(span / 2 - SPACING / 2, 32, 70);
  scene.add(ceiling);
  const trackMat = new THREE.MeshStandardMaterial({ color: '#111114', metalness: 0.7, roughness: 0.4 });
  const track = new THREE.Mesh(new THREE.BoxGeometry(span + 140, 0.25, 0.4), trackMat);
  track.position.set(span / 2 - SPACING / 2, 31.4, 15);
  scene.add(track);
  const cove = new THREE.Mesh(new THREE.BoxGeometry(span + 140, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: P.primary }));
  cove.position.set(span / 2 - SPACING / 2, 0.06, 0.12);
  scene.add(cove);
  const coveGlow = [];
  for (let x = -SPACING; x <= span; x += SPACING / 2) {
    const l = new THREE.PointLight(P.primary, 0, 9, 1.8);
    l.position.set(x, 0.5, 0.8);
    scene.add(l);
    coveGlow.push(l);
  }
  const hemi = new THREE.HemisphereLight('#B9B4AA', '#1A1816', 0.1);
  scene.add(hemi);

  // A bench between the first two exhibits, for the wide shot.
  const oak = new THREE.MeshStandardMaterial({ color: '#7A5A3E', roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: '#141416', metalness: 0.8, roughness: 0.35 });
  const bench = new THREE.Group();
  const seat = new THREE.Mesh(new RoundedBoxGeometry(7, 0.35, 2.2, 3, 0.06), oak);
  seat.position.y = 2.2;
  bench.add(seat);
  for (const sx of [-3, 3]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.05, 1.9), steel);
    leg.position.set(sx, 1.02, 0);
    bench.add(leg);
  }
  bench.traverse((m) => { m.castShadow = true; m.receiveShadow = true; });
  bench.position.set(SPACING / 2, 0, 13);
  scene.add(bench);

  /* ---------------------------------------------------------- each exhibit --- */

  const housingMat = new THREE.MeshStandardMaterial({ color: '#0E0E10', metalness: 0.5, roughness: 0.38 });
  // Dark plinths: a pale one under a lightbox and a spot is the brightest thing in the shot.
  const plinthMat = new THREE.MeshStandardMaterial({ color: '#232220', roughness: 0.7 });
  for (const ex of exhibits) {
    const group = new THREE.Group();
    group.position.x = ex.x;
    scene.add(group);
    const bottom = MID_Y - PRINT_H / 2 - BORDER;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(ex.w + 1.6, bottom, 2.4), plinthMat);
    plinth.position.set(0, bottom / 2, 1.2);
    plinth.castShadow = plinth.receiveShadow = true;
    group.add(plinth);
    const housing = new THREE.Mesh(new RoundedBoxGeometry(ex.w + BORDER * 2, PRINT_H + BORDER * 2, 0.7, 3, 0.05), housingMat);
    housing.position.set(0, MID_Y, FACE_Z - 0.36);
    housing.castShadow = housing.receiveShadow = true;
    group.add(housing);

    // The picture: unlit, as a lightbox's face is, and kept out of the tone curve so its colours are its own.
    const face = (map) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ex.w, PRINT_H), new THREE.MeshBasicMaterial({ map, toneMapped: false, transparent: true }));
      m.position.set(0, MID_Y, FACE_Z);
      group.add(m);
      return m;
    };
    ex.faces = [];
    if (ex.page) {
      const tex = load(ex.page.src);
      // A window onto the top of the page, as tall as the lightbox is: it scrolls down from there.
      const view = Math.min(1, (ex.page.w / PAGE_ASPECT) / ex.page.h);
      tex.repeat.set(1, view);
      tex.offset.set(0, 1 - view);
      ex.scroll = { tex, view };
      ex.faces.push(face(tex));
    } else if (ex.prints.length) {
      ex.prints.forEach((im, n) => { const m = face(load(im.src)); m.position.z += n * 0.002; ex.faces.push(m); });
    } else {
      // The empty exhibit: a blank panel with a space marked out on it, kept for someone.
      ex.faces.push(face(canvasTexture(600, 1000, (g, w, h) => {
        const grad = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h / 2, h * 0.7);
        grad.addColorStop(0, '#DCD7CF');
        grad.addColorStop(1, '#A6A199');
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(40,38,36,.38)';
        g.lineWidth = 5;
        g.setLineDash([26, 18]);
        g.beginPath();
        g.roundRect(56, 56, w - 112, h - 112, 18);
        g.stroke();
        g.setLineDash([]);
        g.lineWidth = 6;
        g.beginPath();
        g.arc(w / 2, h / 2, 46, 0, Math.PI * 2);
        g.moveTo(w / 2 - 22, h / 2); g.lineTo(w / 2 + 22, h / 2);
        g.moveTo(w / 2, h / 2 - 22); g.lineTo(w / 2, h / 2 + 22);
        g.stroke();
      })));
    }

    // The label, well clear of the lightbox: out of the exhibit's own shot, seen as the camera walks.
    const label = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.19), new THREE.MeshStandardMaterial({
      roughness: 0.7,
      map: labelTexture(ex.empty ? ['Your business', 'Coming soon'] : [ex.name, ex.what, ex.s.sub], P.primary),
    }));
    label.position.set(ex.w / 2 + 6.4, 6.6, 0.03);
    label.receiveShadow = true;
    group.add(label);

    // Its spot, on the track overhead.
    const spot = new THREE.SpotLight('#FFE9CC', 0, 70, 0.3, 0.55, 1.6);
    spot.position.set(0, 31, 15);
    spot.target.position.set(0, MID_Y + 0.5, 0);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.bias = -0.0005;
    spot.shadow.radius = 5;
    group.add(spot, spot.target);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 1.5, 24), steel);
    head.position.set(0, 30.4, 15);
    head.rotation.x = -0.6;
    group.add(head);
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshBasicMaterial({ color: '#FFE9CC' }));
    bulb.position.set(0, 29.8, 14.55);
    bulb.rotation.x = -0.6 - Math.PI / 2;
    group.add(bulb);
    // The lightbox's own glow on the plinth and the wall around it.
    const glow = new THREE.PointLight('#F2EEE8', 0, 14, 2);
    glow.position.set(0, MID_Y, FACE_Z + 2.4);
    group.add(glow);
    Object.assign(ex, { spot, bulb, glow });
  }

  /* --------------------------------------------------------------- camera --- */

  const tanHalf = Math.tan((FOV * Math.PI) / 360);
  /** Pixels a unit takes, a distance from the camera. */
  const pxPerUnit = (d) => 1920 / (2 * d * tanHalf);
  /**
   * Looking straight at an exhibit from `d` away, with the middle of its
   * picture `y` pixels down the frame and `x` across: a level camera, as
   * someone standing in front of it.
   */
  const facing = (ex, d, x, y) => {
    const k = pxPerUnit(d);
    const cx = ex.x + (540 - x) / k, cy = MID_Y + (y - 960) / k;
    return { p: V(cx, cy, FACE_Z + d), l: V(cx, cy, FACE_Z) };
  };
  // The picture fills the frame from under the name to above the apps' caption; an empty
  // exhibit sits a little lower and smaller, under a headline of two lines.
  const exhibitShot = (ex, k) => {
    const tall = ex.empty ? 820 : 900;
    const y = ex.empty ? 1110 : 1036;
    const d1 = (1920 * PRINT_H) / (tall * 2 * tanHalf);
    const from = facing(ex, d1 * 1.06, 525 + 22 * k, y);
    const to = facing(ex, d1, 525, y);
    return { from, to, glide: 1.1 };
  };
  const last = exhibits[exhibits.length - 1];
  const SHOTS = {
    // Down the length of the wall from well back along it, so every exhibit is in the frame, under the
    // headline and clear of the apps' buttons: the lights coming on one by one.
    hero: () => ({
      from: { p: V(-47, 10, 14.5), l: V(SPACING * 2, 5.6, 0) },
      to: { p: V(-44, 10, 13.8), l: V(SPACING * 2, 5.6, 0) },
      glide: 1.2,
    }),
    // Back from the last exhibit, its picture high in the frame and the floor below for the end card.
    end: () => {
      const ex = last || { x: 0 };
      return {
        from: { p: V(ex.x - 0.5, 6.2, FACE_Z + 70), l: V(ex.x - 0.5, -3.0, FACE_Z) },
        to: { p: V(ex.x, 6, FACE_Z + 80), l: V(ex.x, -3.5, FACE_Z) },
      };
    },
  };
  const shotFor = (s, i) => {
    if (s.kind === 'hero') return SHOTS.hero();
    if (s.kind === 'end') return SHOTS.end();
    return exhibitShot(exhibits.find((ex) => ex.s === s), i % 2 ? -1 : 1);
  };

  // Footsteps while the camera walks from one place to the next: the glide before each cut.
  scenes.forEach((s, i) => {
    if (i === scenes.length - 1) return;
    const glide = Math.min(shotFor(s, i).glide ?? 0.55, (s.end - s.start) * 0.3);
    const n = s.kind === 'hero' ? 4 : 3;
    for (let k = 0; k < n; k++) events.steps.push(s.end - glide + 0.08 + k * (glide / n));
  });

  /* --------------------------------------------------------------- update --- */

  return {
    shotFor,
    events,
    // The end card stands under an empty exhibit; the app icon would sit on top of it.
    noEndIcon: true,
    lens: {
      bloom: { strength: 0.22, radius: 0.5, threshold: 1.25 },
      aperture: { hero: 0.0012, statement: 0.0007, end: 0.0006 },
    },
    update(t, m) {
      wallMat.color.copy(m.wall);
      scene.environmentIntensity = m.env;
      hemi.intensity = m.hemi;
      cove.material.color.copy(m.cove).multiplyScalar(0.4 + 0.9 * m.coveOn);
      for (const l of coveGlow) { l.color.copy(m.cove); l.intensity = 9 * m.coveOn; }

      for (const ex of exhibits) {
        const on = lit(t, ex.on);
        ex.spot.color.copy(m.spotColor);
        ex.spot.intensity = 5200 * m.spot * on;
        ex.bulb.material.color.copy(m.spotColor).multiplyScalar(0.15 + 2.4 * on);
        ex.glow.intensity = 7 * on;
        // A lightbox off is a dark panel; on, its picture at full strength.
        const shine = 0.07 + 0.93 * on;
        const local = t - ex.s.start, D = ex.s.end - ex.s.start;
        if (ex.scroll) {
          // Down the page in three moves with a pause to read between them, as a thumb scrolls.
          const travel = 1 - ex.scroll.view;
          const moves = 3, from = 0.9, to = D - 0.7;
          const per = (to - from) / moves;
          const at = clamp((local - from) / per, 0, moves);
          const n = Math.min(moves - 1, Math.floor(at));
          const step = (n + smooth(prog(at - n, 0.15, 0.75))) / moves;
          ex.scroll.tex.offset.y = 1 - ex.scroll.view - travel * (local < 0 ? 0 : step);
        }
        if (ex.prints.length > 1) {
          // Through the screenshots, one at a time, each crossing into the next.
          const hold = Math.max(1.6, (D - 0.4) / ex.prints.length);
          const at = Math.max(0, local - 0.2) / hold;
          const cur = Math.min(ex.prints.length - 1, Math.floor(at));
          const p = cur < ex.prints.length - 1 ? smooth(prog(at - cur, 0.84, 1)) : 0;
          ex.faces.forEach((f, k) => {
            f.material.opacity = k === cur ? 1 : k === cur + 1 ? p : 0;
            f.visible = f.material.opacity > 0;
            f.renderOrder = k === cur + 1 ? 2 : 1;
          });
        }
        for (const f of ex.faces) f.material.color.setScalar(shine);
      }
    },
  };
}
