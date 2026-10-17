/*
 * The table world: a long wooden table at a beach shack after dinner, shot
 * like a tabletop commercial — photographed wood, candlelight with real
 * shadows, glass and ceramic, and a string of lights out of focus against the
 * dusk. For an app about shared money, every problem happens on the table and
 * is cleared from it, a place at a time:
 *
 *   bill      the bill arrives in its holder, and its total is ringed in red
 *   notes     the IOUs pile up around it: sticky notes, loose change
 *   phone     where the phone stands; the last notes are swept off the table
 *   payments  four friends' coasters and what they owe each other: five
 *             payments arc between them, then two
 *   names     place cards stand up, a name each: friends added by name
 *   spread    a quiet stretch of table, behind the feature tiles
 *   settled   the end of the table, and of the night
 *
 * A place is chosen by the kind of scene, so any storyboard gets a sensible
 * table; the camera tracks along it from one to the next, like a slider shot.
 * One unit is ten centimetres. Every frame is a pure function of t.
 */
import * as THREE from 'three';
import { V, canvasTexture, col, eBack, eOut, mixCol, prog, smooth, studio } from './common3d.js';

/** How far apart the places are, along the table. */
const SPACING = 8;
/** The table: its top is y = 0, and it runs from the camera's edge back to FAR. */
const NEAR = 5, FAR = -9;
/** Never, for a time that hasn't been set: later than any ad. */
const NEVER = 1e9;
/**
 * Who is at the table, what they ate and what it cost, by the country the ad
 * is for. Each cast is four friends — the third is the viewer — five debts
 * between them (TANGLE) that come to the same thing as two, and a bill that
 * adds up.
 */
const CASTS = {
  // The app's own demo: a trip to Goa, in rupees.
  in: {
    venue: ['SUNSET SHACK', 'Baga Beach, Goa'],
    bill: [['Prawn curry  x2', '1,180'], ['Fish thali  x2', '960'], ['Garlic naan', '380'], ['Paneer tikka', '520'], ['Kokum cooler  x4', '640'], ['Bebinca', '340'], ['Taxes & service', '780']],
    total: '₹4,800',
    friends: ['Zoya', 'Kabir', 'Aarav', 'Priya'],
    notes: [['Cab 780/-', 'who paid??'], ['Zoya owes', 'me 600?'], ['Drinks —', 'Kabir?'], ['50/50?', 'or by item'], ['pay you', 'back later']],
    swept: ['??', 'IOU', '₹?'],
    settled: ['₹1,200', '₹800'],
  },
  // A weekend in Brighton, in pounds.
  uk: {
    venue: ['SUNSET SHACK', 'Brighton Seafront'],
    bill: [['Fish & chips  x2', '30.00'], ['Halloumi burger', '14.00'], ['Mussels & fries', '16.00'], ['Sticky toffee  x2', '14.00'], ['Drinks  x4', '22.00'], ['Service 12.5%', '12.00']],
    total: '£108.00',
    friends: ['Chloe', 'Jack', 'Sam', 'Maya'],
    notes: [['Taxi £18', 'who paid??'], ['Chloe owes', 'me £12?'], ['Drinks —', 'Jack?'], ['50/50?', 'or by item'], ['pay you', 'back later']],
    swept: ['??', 'IOU', '£?'],
    settled: ['£24', '£16'],
  },
};
/** The four friends' colours, as the app draws their initials. */
const AVATARS = [{ back: '#3A2028', ink: '#F2A0B4' }, { back: '#2A2647', ink: '#B9A7FF' }, { back: '#3D2222', ink: '#FF9E86' }, { back: '#2F3520', ink: '#D6E58A' }];
/** What the four owe each other, as [from, to], and what that comes to. */
const TANGLE = [[0, 1], [1, 2], [2, 3], [0, 3], [1, 3]];
const SETTLED = [[0, 3], [1, 3]];
const PAPERS = ['#FFE36E', '#FF9EC0', '#9AD8FF', '#B5F0A0', '#FFC27A'];
const HAND = '"Marker Felt", "Noteworthy", "Bradley Hand", "Comic Sans MS", cursive';
const PRINT = '"Menlo", "Courier New", monospace';
const UI = '-apple-system, "SF Pro Text", "Helvetica Neue", Helvetica, sans-serif';

const lerp = (a, b, p) => a + (b - a) * p;

export function tableMoods(P) {
  const m = (a, b, k) => mixCol(a, b, k).getStyle();
  return {
    //         sky overhead,     afterglow on the horizon, the hanging bulb,     moonlight on the edges
    clear:    { sky: '#0B1830', horizon: '#C46A4A', keyColor: '#FFE2BD', rimColor: m('#9CC8FF', P.accent, 0.3), light: 2.1, rim: 0.9, hemi: 0.3, env: 0.55, candle: 1.0, bulbs: 1.0 },
    golden:   { sky: '#101A33', horizon: '#E0834F', keyColor: '#FFD49A', rimColor: m('#FFC98A', P.primary, 0.3), light: 2.5, rim: 1.0, hemi: 0.34, env: 0.65, candle: 1.5, bulbs: 1.25 },
    // The problems: the bulb has gone cold and the candles are low.
    overcast: { sky: '#0A1220', horizon: '#5B6A86', keyColor: '#C9D6EE', rimColor: '#8FA6CC', light: 1.45, rim: 0.7, hemi: 0.3, env: 0.4, candle: 0.5, bulbs: 0.5 },
    rain:     { sky: '#070C16', horizon: '#3B475E', keyColor: '#B4C4E2', rimColor: '#7E94BC', light: 1.1, rim: 0.7, hemi: 0.26, env: 0.32, candle: 0.4, bulbs: 0.35 },
    night:    { sky: '#060A14', horizon: '#3A2A3C', keyColor: '#FFD9B0', rimColor: m('#9CC8FF', P.accent, 0.4), light: 1.2, rim: 1.2, hemi: 0.2, env: 0.45, candle: 1.9, bulbs: 1.4 },
  };
}

const SkyShader = {
  uniforms: { uSky: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform vec3 uSky, uHorizon;
    varying vec3 vDir;
    void main() {
      float h = normalize(vDir).y;
      // Dusk: the afterglow in a band above the sea, night overhead, the dark beach below.
      vec3 c = mix(uHorizon, uSky, smoothstep(0.0, 0.3, h));
      c = mix(c, uHorizon * 0.2 + uSky * 0.3, smoothstep(0.0, -0.1, h));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/** A soft disc, a little brighter at its rim: what a small light is through a wide lens. */
const bulbTexture = () =>
  canvasTexture(128, 128, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, 'rgba(255,255,255,.75)');
    r.addColorStop(0.72, 'rgba(255,255,255,.8)');
    r.addColorStop(0.86, 'rgba(255,255,255,1)');
    r.addColorStop(0.93, 'rgba(255,255,255,.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, w, w);
  });

async function loadTextures(base) {
  if (!base) return {};
  const loader = new THREE.TextureLoader();
  const out = {};
  await Promise.all(['wood_diff', 'wood_nor', 'waffle_nor'].map(async (name) => {
    try {
      const t = await loader.loadAsync(`${base}${name}.jpg`);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (name.endsWith('_diff')) t.colorSpace = THREE.SRGBColorSpace;
      out[name] = t;
    } catch { /* missing: plain materials instead */ }
  }));
  return out;
}

export async function buildTable(ctx) {
  const { scene, P, rand, renderer, scenes, camera } = ctx;
  const cast = CASTS[ctx.theme.props?.includes('uk') ? 'uk' : 'in'];
  const FRIENDS = cast.friends.map((name, n) => ({ name, initials: name.slice(0, 2).toUpperCase(), me: n === 2, ...AVATARS[n] }));
  const NOTES = cast.notes.map((text, n) => ({ text, paper: PAPERS[n] }));
  const tex = await loadTextures(ctx.textures);
  const actors = [];
  /** What the soundtrack plays: the sounds of the things on the table. */
  const events = { rustles: [], slaps: [], clinks: [], scribbles: [], kachings: [], ticks: [], climbs: [], drops: [] };

  let statements = 0;
  const roles = scenes.map((s) =>
    s.kind === 'hero' ? 'bill'
      : s.kind === 'statement' ? ['notes', 'payments', 'names'][Math.min(statements++, 2)]
        : s.kind === 'icons' ? 'spread'
          : s.kind === 'end' ? 'settled' : 'phone');
  // The notes pile up around the bill; everything else has its own stretch of table.
  const anchors = [];
  roles.forEach((role, i) => {
    const shared = role === 'notes' && roles[i - 1] === 'bill';
    anchors.push(i === 0 ? 0 : anchors[i - 1] + (shared ? 0 : SPACING));
  });
  const x0 = -14, x1 = anchors[anchors.length - 1] + 14;

  /* ---------------------------------------------------------- the set --- */

  scene.background = col('#060A14');
  scene.environment = studio(renderer, '#FFB070');
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(300, 48, 24),
    new THREE.ShaderMaterial({ ...SkyShader, uniforms: THREE.UniformsUtils.clone(SkyShader.uniforms), side: THREE.BackSide, depthWrite: false }),
  );
  sky.frustumCulled = false;
  scene.add(sky);

  // Photographed wood, its grain along the table, in boards a quarter of a metre wide.
  const wood = (repeatX, repeatY, tint, roughness = 0.62) => {
    const set = (t) => {
      if (!t) return null;
      const c = t.clone();
      c.center.set(0.5, 0.5);
      c.rotation = Math.PI / 2;
      c.repeat.set(repeatY, repeatX);
      c.needsUpdate = true;
      return c;
    };
    return new THREE.MeshStandardMaterial({ color: tint, map: set(tex.wood_diff), normalMap: set(tex.wood_nor), normalScale: new THREE.Vector2(0.9, 0.9), roughness, envMapIntensity: 0.5 });
  };
  const top = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.6, NEAR - FAR), wood((x1 - x0) / 9, (NEAR - FAR) / 2.5, '#C99A6C'));
  top.position.set((x0 + x1) / 2, -0.3, (NEAR + FAR) / 2);
  top.receiveShadow = true;
  scene.add(top);
  // The gaps between the boards.
  for (let z = NEAR - 2.5; z > FAR; z -= 2.5) {
    const gap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.02, 0.035), new THREE.MeshBasicMaterial({ color: '#150D08' }));
    gap.position.set((x0 + x1) / 2, 0.001, z + (rand() - 0.5) * 0.1);
    scene.add(gap);
  }

  // Strings of bulbs behind the table, far out of focus.
  const bulbs = [];
  for (let line = 0; line < 4; line++) {
    const z = -16 - line * 7 - rand() * 3, high = 6 + line * 2.2 + rand() * 2, span = 16 + rand() * 6;
    for (let x = x0 - 30 + rand() * 3; x < x1 + 30; x += 1.5 + rand() * 0.5) {
      const sag = Math.cos(((x % span) / span) * Math.PI * 2);
      bulbs.push({ at: V(x, high + sag * 1.3, z), colour: rand() < 0.14 ? col(P.accent) : rand() < 0.5 ? col('#FFC98A') : col('#FFE7C2'), ph: rand() * 6.28 });
    }
  }
  const bulbGeo = new THREE.BufferGeometry();
  bulbGeo.setAttribute('position', new THREE.Float32BufferAttribute(bulbs.flatMap((b) => [b.at.x, b.at.y, b.at.z]), 3));
  const bulbTint = new Float32Array(bulbs.length * 3);
  bulbGeo.setAttribute('color', new THREE.BufferAttribute(bulbTint, 3));
  const bulbMat = new THREE.PointsMaterial({ map: bulbTexture(), size: 2.6, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const lights = new THREE.Points(bulbGeo, bulbMat);
  lights.frustumCulled = false;
  scene.add(lights);

  const key = new THREE.DirectionalLight('#FFE2BD', 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 7;
  const rim = new THREE.DirectionalLight('#9CC8FF', 0.9);
  const hemi = new THREE.HemisphereLight('#8FA8D8', '#3A2416', 0.3);
  scene.add(key, key.target, rim, rim.target, hemi);

  /* -------------------------------------------------------- the props --- */

  const stand = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };
  const ceramic = new THREE.MeshPhysicalMaterial({ color: '#F2EEE6', roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 });
  const steel = new THREE.MeshStandardMaterial({ color: '#C9CED6', metalness: 1, roughness: 0.22 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, roughness: 0.03, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false });
  const lathe = (profile, segments = 48) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), segments);
  const glassShape = lathe([[0.0, 0.02], [0.3, 0.02], [0.33, 0.06], [0.38, 1.3], [0.36, 1.3], [0.31, 0.1], [0, 0.1]]);
  const plateShape = lathe([[0, 0.03], [0.85, 0.03], [1.25, 0.14], [1.32, 0.16], [1.3, 0.11], [0.88, 0], [0, 0]], 64);
  const bottleShape = lathe([[0, 0], [0.36, 0], [0.38, 0.05], [0.38, 1.5], [0.3, 1.8], [0.14, 2.15], [0.13, 2.8], [0.15, 2.82], [0.15, 2.9], [0, 2.9]]);

  function glass(x, z, drink = '#D98A2B', full = 0.55) {
    const g = new THREE.Group();
    // Glass throws no shadow to speak of; what is in it does.
    g.add(new THREE.Mesh(glassShape, glassMat));
    if (drink) {
      const liquid = stand(new THREE.Mesh(new THREE.CylinderGeometry(0.3 + 0.045 * full, 0.3, 1.18 * full, 40), new THREE.MeshPhysicalMaterial({ color: drink, transparent: true, opacity: 0.86, roughness: 0.08, envMapIntensity: 1.4 })));
      liquid.position.y = 0.1 + 0.59 * full;
      g.add(liquid);
    }
    g.position.set(x, 0, z);
    scene.add(g);
    return g;
  }
  function bottle(x, z, colour = '#1E3B2A') {
    const b = stand(new THREE.Mesh(bottleShape, new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.93, envMapIntensity: 1.8 })));
    b.position.set(x, 0, z);
    scene.add(b);
  }
  function plate(x, z, turn = 0) {
    const g = new THREE.Group();
    g.add(stand(new THREE.Mesh(plateShape, ceramic)));
    // A knife and fork left across it.
    for (const [dx, len] of [[-0.22, 2.0], [0.2, 1.8]]) {
      const piece = stand(new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.025, len), steel));
      piece.position.set(dx, 0.17, 0.1);
      piece.rotation.y = 0.5 + dx * 0.4;
      g.add(piece);
    }
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    scene.add(g);
  }
  function napkin(x, z, turn, colour) {
    const n = stand(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 1.5), new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, normalMap: tex.waffle_nor ?? null })));
    n.position.set(x, 0.03, z);
    n.rotation.y = turn;
    scene.add(n);
  }
  /** A candle in a glass: its flame, and the light it throws, which never holds still. */
  const candles = [];
  function candle(x, z) {
    const g = new THREE.Group();
    const jar = new THREE.Mesh(lathe([[0, 0.02], [0.42, 0.02], [0.45, 0.08], [0.47, 0.85], [0.44, 0.85], [0.41, 0.12], [0, 0.12]]), glassMat);
    const wax = stand(new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.42, 40), new THREE.MeshStandardMaterial({ color: '#B9A27E', emissive: '#FF9A3C', emissiveIntensity: 0.35, roughness: 0.9 })));
    wax.position.y = 0.33;
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD08A').multiplyScalar(3.2) }));
    flame.position.y = 0.72;
    const glow = new THREE.PointLight('#FFAE5C', 0, 9, 1.8);
    // Above the jar: a light inside it would burn the wax and the glass to white.
    glow.position.y = 1.5;
    g.add(jar, wax, flame, glow);
    g.position.set(x, 0, z);
    scene.add(g);
    candles.push({ flame, glow, ph: rand() * 6.28 });
  }

  /** Text on paper, card or cork, drawn once. */
  const drawn = (w, h, draw) => {
    const t = canvasTexture(w, h, draw);
    t.anisotropy = 8;
    return t;
  };
  const paperMat = (map) => new THREE.MeshStandardMaterial({ map, roughness: 0.85, side: THREE.DoubleSide });

  /* ------------------------------------------------------- the places --- */

  /** The bill in its holder; the notes and change that gather round it. */
  function bill(c, hero, notes) {
    const t0 = (hero ?? notes).start;
    const block = stand(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.62), wood(0.4, 0.25, '#7A4E2E', 0.5)));
    block.position.set(c, 0.17, 0);
    scene.add(block);

    const W = 1.25, H = 2.25;
    const slip = new THREE.PlaneGeometry(W, H, 1, 24);
    // Thermal paper never lies flat: it curls back toward its top.
    const at = slip.attributes.position;
    for (let i = 0; i < at.count; i++) {
      const v = at.getY(i) / H + 0.5;
      at.setZ(i, -0.22 * v * v + 0.03 * Math.sin(v * 7));
    }
    slip.computeVertexNormals();
    const printed = drawn(512, 920, (g, w, h) => {
      g.fillStyle = '#F7F4EC';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1B1A18';
      g.textAlign = 'center';
      g.font = `700 44px ${PRINT}`;
      g.fillText(cast.venue[0], w / 2, 78);
      g.font = `400 24px ${PRINT}`;
      g.fillText(cast.venue[1], w / 2, 116);
      g.fillText('Table 12 · 4 guests', w / 2, 150);
      g.fillText('- - - - - - - - - - - - - - - -', w / 2, 192);
      g.font = `400 27px ${PRINT}`;
      cast.bill.forEach(([item, price], n) => {
        const y = 250 + n * 56;
        g.textAlign = 'left';
        g.fillText(item, 36, y);
        g.textAlign = 'right';
        g.fillText(price, w - 36, y);
      });
      g.textAlign = 'center';
      g.font = `400 24px ${PRINT}`;
      g.fillText('- - - - - - - - - - - - - - - -', w / 2, 660);
      g.font = `700 46px ${PRINT}`;
      g.textAlign = 'left';
      g.fillText('TOTAL', 36, 740);
      g.textAlign = 'right';
      g.fillText(cast.total, w - 36, 740);
      g.textAlign = 'center';
      g.font = `400 22px ${PRINT}`;
      g.fillText('Thank you. Come again!', w / 2, 840);
    });
    const receipt = new THREE.Group();
    const page = stand(new THREE.Mesh(slip, paperMat(printed)));
    page.position.y = H / 2;
    receipt.add(page);
    // The total, ringed in red marker: twice round, not quite closed.
    const loop = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, n) => {
      const a = (n / 39) * Math.PI * 4.2 + 2.6, wobble = 1 + 0.05 * Math.sin(n * 0.9) + n * 0.0016;
      return V(Math.cos(a) * 0.53 * wobble, 0.44 + Math.sin(a) * 0.2 * wobble, 0.045);
    }));
    const RING = 200;
    const ring = new THREE.Mesh(new THREE.TubeGeometry(loop, RING, 0.016, 6), new THREE.MeshStandardMaterial({ color: '#E0342C', roughness: 0.6 }));
    receipt.add(ring);
    receipt.position.set(c, 0.3, -0.02);
    scene.add(receipt);

    // Already falling in the ad's first frame.
    const lands = t0 + 0.25;
    const opening = hero ? hero.end - hero.start : 0;
    const ringed = hero ? t0 + opening * 0.5 : NEVER;
    events.rustles.push(lands - 0.1);
    if (hero) events.scribbles.push(ringed);

    // The notes: slapped down one after another in front of the bill.
    const spots = [[-0.42, 1.95, 0.2], [0.44, 2.2, -0.26], [-0.34, 2.82, -0.1], [0.42, 3.1, 0.3], [-0.08, 3.62, -0.2]];
    const stuck = notes ? NOTES.map((note, n) => {
      const sheet = new THREE.PlaneGeometry(0.84, 0.84, 1, 8);
      const p = sheet.attributes.position;
      // Stuck along its top edge, lifting at the bottom.
      for (let i = 0; i < p.count; i++) p.setZ(i, 0.09 * (0.5 - p.getY(i) / 0.84) ** 2);
      sheet.computeVertexNormals();
      const face = drawn(256, 256, (g, w) => {
        g.fillStyle = note.paper;
        g.fillRect(0, 0, w, w);
        g.fillStyle = 'rgba(0,0,0,.07)';
        g.fillRect(0, 0, w, 34);
        g.fillStyle = '#23201C';
        g.font = `400 46px ${HAND}`;
        g.textAlign = 'center';
        note.text.forEach((line, k) => g.fillText(line, w / 2, 118 + k * 58));
      });
      const m = stand(new THREE.Mesh(sheet, paperMat(face)));
      const [dx, dz, turn] = spots[n];
      const home = V(c + dx, 0.012 + n * 0.004, dz);
      scene.add(m);
      const when = notes.start + 0.25 + n * 0.42;
      events.slaps.push(when);
      return { m, home, turn, when };
    }) : [];

    // Loose change, pushed across the table at the end of it.
    // Not a mirror: a mirror on this table shows only the night.
    const coinMat = new THREE.MeshStandardMaterial({ color: '#E8C36A', metalness: 0.75, roughness: 0.38, envMapIntensity: 3 });
    // It comes to rest on the pile, as change does.
    const coins = notes ? [[0.06, 2.5], [0.24, 2.32], [-0.6, 3.3], [0.6, 3.72]].map(([dx, dz], n) => {
      const m = stand(new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.026, 32), coinMat));
      scene.add(m);
      const when = notes.start + 0.25 + NOTES.length * 0.42 + n * 0.09;
      if (n % 2 === 0) events.clinks.push(when + 0.3);
      return { m, home: V(c + dx, 0.06 + n * 0.002, dz), when };
    }) : [];

    actors.push((t) => {
      const fall = prog(t, lands - 0.42, lands);
      const after = t - lands;
      receipt.position.y = 0.3 + (1 - fall * fall) * 2.6;
      // It lands, sways, and is still.
      receipt.rotation.set(-0.1 + (after > 0 ? Math.sin(after * 9) * Math.exp(-after * 3.2) * 0.09 : (1 - fall) * 0.5), 0, (1 - fall) * -0.35 + (after > 0 ? Math.sin(after * 7) * Math.exp(-after * 3) * 0.035 : 0));
      const round = eOut(prog(t, ringed, ringed + 0.5));
      ring.visible = round > 0;
      ring.geometry.setDrawRange(0, Math.floor(round * RING) * 6 * 6);
      for (const n of stuck) {
        const p = prog(t, n.when - 0.26, n.when);
        n.m.visible = p > 0;
        n.m.position.set(n.home.x, n.home.y + (1 - p * p) * 2.2, n.home.z + (1 - p) * 0.6);
        n.m.rotation.set(-Math.PI / 2 + (1 - p) * 0.9, 0, n.turn + (1 - p) * 0.7);
      }
      for (const coin of coins) {
        const p = eOut(prog(t, coin.when, coin.when + 0.55));
        coin.m.visible = t > coin.when;
        coin.m.position.set(coin.home.x + (1 - p) * 2.4, coin.home.y, coin.home.z + (1 - p) * 0.5);
        coin.m.rotation.y = (1 - p) * 9;
      }
    });

    plate(c - 3.1, -1.6, 0.4);
    glass(c + 2.5, -1.9, '#D98A2B', 0.3);
    glass(c - 2.3, -2.9, '#8FD3C0', 0.5);
    candle(c + 1.9, -2.6);
    bottle(c - 1.7, -3.3);
  }

  /** Where the phone stands. Whatever notes were left here are swept off the table as it arrives. */
  function phone(c, s) {
    const swept = [[-0.9, 0.9], [0.7, 1.6], [-0.2, 2.5]].map(([dx, dz], n) => {
      const paper = PAPERS[n], word = cast.swept[n];
      const face = drawn(256, 256, (g, w) => {
        g.fillStyle = paper;
        g.fillRect(0, 0, w, w);
        g.fillStyle = '#23201C';
        g.font = `400 96px ${HAND}`;
        g.textAlign = 'center';
        g.fillText(word, w / 2, 160);
      });
      const m = stand(new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), paperMat(face)));
      scene.add(m);
      return { m, home: V(c + dx, 0.012 + n * 0.004, dz), side: dx < 0 ? -1 : 1, turn: (n - 1) * 0.3 };
    });
    events.rustles.push(s.start + 0.3);
    actors.push((t) => {
      for (const [n, note] of swept.entries()) {
        const p = smooth(prog(t, s.start + 0.1 + n * 0.08, s.start + 0.85 + n * 0.08));
        note.m.position.set(note.home.x + note.side * p * 5.5, note.home.y + Math.sin(p * Math.PI) * 0.9, note.home.z + p * 1.2);
        note.m.rotation.set(-Math.PI / 2 + p * 1.6, p * 2.2 * note.side, note.turn + p * 3);
        note.m.visible = p < 1;
      }
    });
    candle(c - 2.0, -1.9);
    glass(c + 2.05, -1.5, '#D98A2B', 0.6);
    glass(c + 2.6, -2.7, '#8FD3C0', 0.4);
    bottle(c - 2.7, -3.0, '#3A2A16');
    plate(c + 3.4, 1.2, -0.5);
    napkin(c - 3.2, 1.8, 0.4, '#E9E2D2');
  }

  /** Four coasters, and what their owners owe each other: five payments, then two. */
  function payments(c, s) {
    const D = s.end - s.start;
    const seats = [V(c - 0.86, 0, -0.95), V(c + 0.86, 0, -0.95), V(c - 0.86, 0, 1.15), V(c + 0.86, 0, 1.15)];
    const cork = new THREE.MeshStandardMaterial({ color: '#B58A5A', roughness: 0.9 });
    const coasters = FRIENDS.map((f, n) => {
      const face = drawn(256, 256, (g, w) => {
        g.fillStyle = '#B58A5A';
        g.fillRect(0, 0, w, w);
        g.fillStyle = f.back;
        g.beginPath();
        g.arc(w / 2, w / 2, 112, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = f.ink;
        g.lineWidth = 6;
        g.stroke();
        g.fillStyle = f.ink;
        g.font = `700 96px ${UI}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(f.initials, w / 2, w / 2 + 6);
      });
      const m = stand(new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.09, 48), [cork, new THREE.MeshStandardMaterial({ map: face, roughness: 0.6 }), cork]));
      m.position.copy(seats[n]).setY(0.045);
      // A cylinder's cap is mapped a quarter-turn round from the way the camera reads it.
      m.rotation.y = Math.PI / 2;
      scene.add(m);
      return m;
    });

    /** A payment: an arc of light from one coaster to another, with an arrowhead. */
    const arc = (from, to, colour, height, lit = 1.1) => {
      const a = seats[from].clone().setY(0.1), b = seats[to].clone().setY(0.1);
      const dir = b.clone().sub(a).normalize();
      a.addScaledVector(dir, 0.5);
      b.addScaledVector(dir, -0.62);
      const mid = a.clone().lerp(b, 0.5).setY(height);
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const mat = new THREE.MeshStandardMaterial({ color: colour, emissive: colour, emissiveIntensity: lit, roughness: 0.4 });
      const SEG = 60;
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, SEG, 0.034, 8), mat);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 16), mat);
      scene.add(tube, head);
      const up = V(0, 1, 0);
      return {
        at: (u) => curve.getPoint(u),
        /** Drawn from `a` to `b` of its length, each 0..1. */
        draw(from01, to01) {
          tube.visible = to01 > from01 + 0.01;
          tube.geometry.setDrawRange(Math.floor(from01 * SEG) * 48, Math.max(0, Math.floor((to01 - from01) * SEG)) * 48);
          head.visible = tube.visible && to01 > 0.12;
          const tip = Math.min(1, to01);
          head.position.copy(curve.getPoint(tip));
          head.quaternion.setFromUnitVectors(up, curve.getTangent(tip));
        },
      };
    };
    const owed = TANGLE.map(([from, to], n) => arc(from, to, '#FF6B57', 0.75 + (n % 3) * 0.28, 0.75));
    const fixed = SETTLED.map(([from, to], n) => {
      const amount = cast.settled[n];
      const line = arc(from, to, P.accent, 0.95 + n * 0.25);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.32), new THREE.MeshBasicMaterial({
        map: drawn(320, 128, (g, w, h) => {
          g.fillStyle = '#0C1119';
          g.beginPath();
          g.roundRect(4, 4, w - 8, h - 8, 56);
          g.fill();
          g.fillStyle = P.accent;
          g.font = `700 68px ${UI}`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(amount, w / 2, h / 2 + 4);
        }),
        transparent: true,
      }));
      // Low, in the clear band of table between the two rows of coasters, beside its own arc.
      tag.position.set(c + [-0.66, 0.36][n], 0.18, [0.1, -0.12][n]);
      scene.add(tag);
      return { line, tag };
    });

    // The tangle builds through the first half; then Kitty clears it.
    const shows = (n) => s.start + 0.25 + n * 0.3;
    const fix = s.start + Math.max(2.0, Math.min(D * 0.52, D - 2.0));
    TANGLE.forEach((_, n) => events.ticks.push(shows(n)));
    events.kachings.push(fix);
    events.drops.push(fix);
    actors.push((t) => {
      const cleared = smooth(prog(t, fix - 0.08, fix + 0.3));
      owed.forEach((a, n) => a.draw(cleared, eOut(prog(t, shows(n), shows(n) + 0.4))));
      fixed.forEach(({ line, tag }, n) => {
        const p = eOut(prog(t, fix + 0.2 + n * 0.22, fix + 0.7 + n * 0.22));
        line.draw(0, p);
        const pop = eBack(prog(t, fix + 0.55 + n * 0.22, fix + 0.9 + n * 0.22));
        tag.visible = pop > 0;
        tag.scale.setScalar(Math.max(0.001, pop));
        tag.quaternion.copy(camera.quaternion);
      });
      // The two who are owed nothing more and owe nothing: their coasters settle with a small hop.
      coasters.forEach((m, n) => { m.position.y = 0.045 + Math.sin(Math.PI * prog(t, fix + n * 0.05, fix + 0.3 + n * 0.05)) * 0.12; });
    });
    candle(c - 3.0, -2.6);
    glass(c + 3.0, -2.2, '#D98A2B', 0.35);
    glass(c - 3.1, 2.4, null);
    napkin(c + 3.2, 2.6, -0.3, '#2E5A52');
  }

  /** Place cards, a name each: on the table before anyone has installed anything. */
  function names(c, s) {
    const cards = FRIENDS.filter((f) => !f.me).map((f, n) => {
      const face = drawn(512, 300, (g, w, h) => {
        g.fillStyle = '#FBF8F1';
        g.fillRect(0, 0, w, h);
        g.fillStyle = f.back;
        g.beginPath();
        g.arc(86, h / 2, 50, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = f.ink;
        g.font = `700 40px ${UI}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(f.initials, 86, h / 2 + 3);
        g.fillStyle = '#16181D';
        g.font = `700 84px ${UI}`;
        g.textAlign = 'left';
        g.fillText(f.name, 160, h / 2 - 12);
        g.fillStyle = '#15795F';
        g.font = `600 36px ${UI}`;
        g.fillText('✓ added by name', 164, h / 2 + 62);
      });
      const W = 1.34, H = 0.78;
      const card = new THREE.Group();
      const front = stand(new THREE.Mesh(new THREE.PlaneGeometry(W, H), paperMat(face)));
      front.position.y = H / 2;
      front.rotation.x = -0.3;
      front.position.z = 0.15;
      const back = stand(new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: '#F1ECE0', roughness: 0.85, side: THREE.DoubleSide })));
      back.position.set(0, H / 2, -0.15);
      back.rotation.x = 0.3;
      card.add(front, back);
      card.position.set(c + [-0.5, 0.46, -0.16][n], 0, [-1.9, 0, 1.9][n]);
      card.rotation.y = [0.16, -0.14, 0.06][n];
      scene.add(card);
      const when = s.start + 0.5 + n * 0.5;
      events.climbs.push(when);
      return { card, when };
    });
    actors.push((t) => {
      for (const { card, when } of cards) {
        const up = eBack(prog(t, when - 0.3, when + 0.1));
        card.visible = up > 0;
        card.scale.set(1, Math.max(0.001, up), 1);
        card.position.y = Math.sin(Math.PI * prog(t, when - 0.3, when + 0.1)) * 0.15;
      }
    });
    candle(c + 2.3, -3.4);
    glass(c - 2.4, -3.0, '#D98A2B', 0.5);
    glass(c + 2.6, 1.4, '#8FD3C0', 0.3);
    bottle(c - 2.9, -4.6);
  }

  /** A stretch of table with nothing to say, behind the feature tiles. */
  function spread(c) {
    plate(c - 3.3, -0.6, 0.3);
    plate(c + 3.6, 0.9, -0.7);
    candle(c + 2.5, -2.8);
    glass(c - 2.6, -2.7, '#D98A2B', 0.4);
    napkin(c + 3.0, -1.2, 0.5, '#E9E2D2');
  }

  /** The end of the night: two glasses touch, and the candles are still burning. */
  function settled(c, s) {
    const left = glass(c + 1.55, 0.9, '#D98A2B', 0.45);
    const right = glass(c + 2.35, 1.1, '#8FD3C0', 0.45);
    const cheers = s.start + 0.9;
    events.clinks.push(cheers);
    actors.push((t) => {
      const lean = Math.sin(Math.PI * prog(t, cheers - 0.3, cheers + 0.35));
      left.rotation.z = -lean * 0.16;
      right.rotation.z = lean * 0.16;
      left.position.x = c + 1.55 + lean * 0.06;
      right.position.x = c + 2.35 - lean * 0.06;
    });
    candle(c - 2.0, 0.6);
    candle(c - 2.9, -2.4);
    bottle(c + 3.2, -2.6);
    napkin(c - 3.3, 2.4, 0.3, '#2E5A52');
  }

  const built = new Set();
  roles.forEach((role, i) => {
    const s = scenes[i], c = anchors[i];
    if (role === 'bill' || role === 'notes') {
      if (built.has(c)) return;
      built.add(c);
      const after = role === 'notes' ? s : roles[i + 1] === 'notes' && anchors[i + 1] === c ? scenes[i + 1] : null;
      bill(c, role === 'bill' ? s : null, after);
    } else if (role === 'phone') phone(c, s);
    else if (role === 'payments') payments(c, s);
    else if (role === 'names') names(c, s);
    else if (role === 'spread') spread(c);
    else settled(c, s);
  });
  // Between the places, near the front edge: what the camera slides past on its way.
  for (let i = 0; i < anchors.length - 1; i++) {
    if (anchors[i + 1] === anchors[i]) continue;
    const mid = (anchors[i] + anchors[i + 1]) / 2;
    if (i % 2) bottle(mid, 3.4 + rand() * 0.6, '#3A2A16');
    else glass(mid, 3.5 + rand() * 0.6, '#D98A2B', 0.3 + rand() * 0.4);
  }

  /* ------------------------------------------------------------ camera --- */

  const SHOTS = {
    // Low and close as the bill drops in, easing back to read it.
    bill: (c) => ({ from: { p: V(c - 1.3, 1.25, 5.6), l: V(c, 1.4, 0) }, to: { p: V(c + 0.45, 1.9, 7.0), l: V(c, 1.3, 0) } }),
    // Looking down on what has piled up; the bill is out of the top of the frame.
    notes: (c) => ({ from: { p: V(c - 0.3, 4.3, 5.9), l: V(c, 0.05, 2.35) }, to: { p: V(c + 0.1, 4.75, 5.1), l: V(c, 0, 2.5) } }),
    phone: (c) => ({ from: { p: V(c - 0.9, 2.5, 8.4), l: V(c, 1.55, 0) }, to: { p: V(c + 0.7, 2.05, 7.5), l: V(c, 1.55, 0) } }),
    payments: (c) => ({ from: { p: V(c - 0.45, 6.5, 6.5), l: V(c, 0.2, 0.25) }, to: { p: V(c + 0.35, 5.9, 6.9), l: V(c, 0.25, 0.25) } }),
    names: (c) => ({ from: { p: V(c - 0.7, 4.5, 8.1), l: V(c, 0.4, 0.2) }, to: { p: V(c + 0.5, 4.1, 7.7), l: V(c, 0.4, 0.2) } }),
    spread: (c) => ({ from: { p: V(c + 0.8, 3.0, 8.4), l: V(c, 1.2, 0) }, to: { p: V(c - 0.5, 2.6, 7.6), l: V(c, 1.2, 0) } }),
    settled: (c) => ({ from: { p: V(c - 0.6, 2.5, 8.6), l: V(c, 1.6, 0) }, to: { p: V(c + 0.4, 2.2, 8.0), l: V(c, 1.6, 0) } }),
  };
  const shotFor = (_s, i) => {
    const shot = SHOTS[roles[i]](anchors[i]);
    // Along the table to the next place: a slider's move, not a cut.
    return anchors[i + 1] !== undefined && anchors[i + 1] !== anchors[i] ? { ...shot, glide: 0.7 } : shot;
  };

  const focus = V(0, 0, 0);
  const keyDir = V(-0.45, 1.0, 0.55).normalize();
  const rimDir = V(0.5, 0.45, -1).normalize();
  return {
    shotFor,
    events,
    lens: {
      // A wide lens close to the table: little is in focus, and the bulbs behind bloom.
      bloom: { strength: 0.3, radius: 0.6, threshold: 1.25 },
      aperture: { hero: 0.0045, statement: 0.004, device: 0.006, icons: 0.006, end: 0.006 },
      maxblur: 0.011,
    },
    update(t, m) {
      scene.background.copy(m.sky);
      scene.environmentIntensity = m.env;
      sky.material.uniforms.uSky.value.copy(m.sky);
      sky.material.uniforms.uHorizon.value.copy(m.horizon);
      sky.position.copy(camera.position);

      focus.set(camera.position.x, 0, 0);
      key.target.position.copy(focus);
      key.position.copy(focus).addScaledVector(keyDir, 26);
      key.color.copy(m.keyColor);
      key.intensity = m.light;
      rim.target.position.copy(focus);
      rim.position.copy(focus).addScaledVector(rimDir, 26);
      rim.color.copy(m.rimColor);
      rim.intensity = m.rim;
      hemi.intensity = m.hemi;

      for (const c of candles) {
        // A flame is never steady: three slow wavers that don't line up.
        const flicker = 0.84 + 0.09 * Math.sin(t * 11 + c.ph) + 0.05 * Math.sin(t * 23.7 + c.ph * 2) + 0.04 * Math.sin(t * 5.3 + c.ph * 3);
        c.glow.intensity = 9 * m.candle * flicker;
        c.flame.scale.set(1, 1.7 + 0.5 * flicker, 1);
        c.flame.position.x = Math.sin(t * 7 + c.ph) * 0.012;
      }
      bulbs.forEach((b, n) => {
        const k = m.bulbs * 0.55 * (0.88 + 0.12 * Math.sin(t * 1.7 + b.ph));
        bulbTint[n * 3] = b.colour.r * k;
        bulbTint[n * 3 + 1] = b.colour.g * k;
        bulbTint[n * 3 + 2] = b.colour.b * k;
      });
      bulbGeo.attributes.color.needsUpdate = true;

      for (const act of actors) act(t);
    },
  };
}
