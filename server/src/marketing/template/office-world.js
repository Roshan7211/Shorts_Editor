/*
 * The office world: one wall of a studio at night. A split-flap board — the
 * kind railway stations had — hangs over a wooden desk, lit by a spot from
 * above; on the desk a monitor shows the company's real work, a lamp burns
 * warm, and the wall behind glows in the brand's colour.
 *
 * The board is the voice of the place. Each scene's `labels` are its rows, a
 * row starting with "!" is set in the accent, and a lone "/" starts a second
 * message that the board flips to halfway through the scene. Every flap goes
 * through the alphabet to its letter, as the real ones do.
 *
 * It is all one set; scenes are framings of it — the board for a hook or a
 * statement, the desk behind the phone and the end card — and the camera
 * cranes between them. The pictures on the monitor are whatever the
 * statement and icons scenes carry. A picture on the end scene is the
 * company's own website: the monitor shows it for the end card, which is then
 * framed with the screen above the name and button instead of behind them. One unit is ten centimetres; every
 * frame is a pure function of t.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V, canvasTexture, col, mixCol, prog, smooth, studio } from './common3d.js';

/** The board: columns and rows of flaps, and the size of one. */
const COLS = 10, ROWS = 6, CELL_W = 0.62, CELL_H = 0.86, GAP = 0.06;
/** What a flap can show, in the order it turns through them. */
const FLAPS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789£*&.?!-:/+';
/** Seconds a flap takes to fall, and the longest a cell may take to reach its letter. */
const STEP = 0.045, LONGEST = 0.95;
/**
 * The middle of the board: high enough above the desk that a shot of one never has a slice of the other
 * in it. Half an object at the edge of the frame reads as a mistake.
 */
const BOARD_Y = 13.4;
const TYPE = '"DIN Condensed", "Arial Narrow", "Helvetica Neue", Helvetica, sans-serif';

export function officeMoods(P) {
  const m = (a, b, k) => mixCol(a, b, k).getStyle();
  return {
    //         the wall,                 the spot on the board, the glow behind the desk
    clear:    { wall: m('#12151F', P.primary, 0.1), keyColor: '#FFF1DC', washColor: P.primary, light: 1.0, wash: 1.0, lamp: 1.0, hemi: 0.3, env: 0.6 },
    golden:   { wall: m('#17141A', P.primary, 0.08), keyColor: '#FFD9A6', washColor: m(P.primary, '#FF9A50', 0.35), light: 1.15, wash: 1.1, lamp: 1.5, hemi: 0.32, env: 0.65 },
    overcast: { wall: '#12141A', keyColor: '#D5DEEF', washColor: m(P.primary, '#7C8AA6', 0.6), light: 0.75, wash: 0.5, lamp: 0.5, hemi: 0.3, env: 0.45 },
    rain:     { wall: '#0D0F14', keyColor: '#C2CEE4', washColor: m(P.primary, '#5C6A86', 0.6), light: 0.6, wash: 0.4, lamp: 0.4, hemi: 0.26, env: 0.38 },
    night:    { wall: m('#0A0C12', P.primary, 0.06), keyColor: '#FFE6C4', washColor: P.accent, light: 0.85, wash: 1.5, lamp: 1.2, hemi: 0.2, env: 0.5 },
  };
}

/** Every flap face in one picture: a letter on a dark card, split across its middle. */
function flapAtlas(ink) {
  const W = 96, H = 132, ACROSS = 8;
  const down = Math.ceil(FLAPS.length / ACROSS);
  const tex = canvasTexture(W * ACROSS, H * down, (g) => {
    [...FLAPS].forEach((ch, n) => {
      const x = (n % ACROSS) * W, y = Math.floor(n / ACROSS) * H;
      const card = g.createLinearGradient(0, y, 0, y + H);
      card.addColorStop(0, '#23262E');
      card.addColorStop(0.5, '#1A1C22');
      card.addColorStop(0.505, '#15171C');
      card.addColorStop(1, '#1E2027');
      g.fillStyle = card;
      g.fillRect(x, y, W, H);
      g.fillStyle = ink;
      g.font = `700 ${ch === '£' || ch === '&' ? 104 : 118}px ${TYPE}`;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.fillText(ch, x + W / 2, y + H * 0.83);
      // The hinge.
      g.fillStyle = 'rgba(0,0,0,.75)';
      g.fillRect(x, y + H / 2 - 1.5, W, 3);
    });
  });
  tex.anisotropy = 8;
  /** Sets a quad's UVs to the top or bottom half of a letter. */
  const show = (geo, index, half) => {
    const u0 = (index % ACROSS) / ACROSS, u1 = u0 + 1 / ACROSS;
    const top = 1 - Math.floor(index / ACROSS) / down, mid = top - 0.5 / down, bottom = top - 1 / down;
    const [v1, v0] = half === 'top' ? [top, mid] : [mid, bottom];
    const uv = geo.attributes.uv;
    uv.setXY(0, u0, v1); uv.setXY(1, u1, v1); uv.setXY(2, u0, v0); uv.setXY(3, u1, v0);
    uv.needsUpdate = true;
  };
  return { tex, show };
}

export function buildOffice(ctx) {
  const { scene, P, renderer, scenes } = ctx;
  const events = { flaps: [], dings: [] };

  /* ------------------------------------------------------------- the set --- */

  scene.background = col('#07080C');
  scene.environment = studio(renderer, P.accent);
  const wallMat = new THREE.MeshStandardMaterial({ color: '#12151F', roughness: 0.94 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), wallMat);
  wall.position.set(0, 12, 0);
  wall.receiveShadow = true;
  scene.add(wall);
  const desk = new THREE.Mesh(new THREE.BoxGeometry(60, 0.25, 6.6), new THREE.MeshStandardMaterial({ color: '#8A6548', roughness: 0.5, envMapIntensity: 0.6 }));
  desk.position.set(0, -0.125, 3.3);
  desk.receiveShadow = true;
  scene.add(desk);

  // A spot on the board from above; the brand's colour washed up the wall from behind the desk.
  const key = new THREE.SpotLight('#FFF1DC', 0, 60, 0.42, 0.7, 2);
  key.position.set(-3.5, BOARD_Y + 9, 12);
  key.target.position.set(0, BOARD_Y - 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.radius = 6;
  const wash = new THREE.PointLight(P.primary, 0, 16, 1.6);
  wash.position.set(0, 1.6, 0.5);
  const wash2 = new THREE.PointLight(P.accent, 0, 14, 1.6);
  wash2.position.set(-6, BOARD_Y - 1.5, 1.2);
  const lampGlow = new THREE.PointLight('#FFB36B', 0, 14, 1.7);
  lampGlow.position.set(3.6, 2.2, 3.2);
  const wash3 = new THREE.PointLight(P.primary, 0, 16, 1.6);
  wash3.position.set(13.5, 2.5, 1.5);
  const hemi = new THREE.HemisphereLight('#AEB9D8', '#2A1C14', 0.3);
  scene.add(key, key.target, wash, wash2, wash3, lampGlow, hemi);

  /* ----------------------------------------------------------- the board --- */

  const paper = flapAtlas('#F3F0E4');
  const accent = flapAtlas(mixCol(P.accent, '#ffffff', 0.25).getStyle());
  const cardMat = (atlas) => new THREE.MeshStandardMaterial({ map: atlas.tex, roughness: 0.62 });
  const mats = [cardMat(paper), cardMat(accent)];
  const boardW = COLS * (CELL_W + GAP) + 0.5, boardH = ROWS * (CELL_H + GAP) + 0.5;
  const housing = new THREE.Mesh(new RoundedBoxGeometry(boardW, boardH, 0.5, 4, 0.08), new THREE.MeshStandardMaterial({ color: '#0C0D11', metalness: 0.6, roughness: 0.45 }));
  housing.position.set(0, BOARD_Y, 0.25);
  housing.castShadow = true;
  scene.add(housing);

  /**
   * What the board says, when: each message is its start time and its rows.
   * A scene's labels are one message, or two either side of a "/".
   */
  const messages = [];
  scenes.forEach((s) => {
    const parts = [[]];
    for (const label of s.labels || []) (label.trim() === '/' ? parts.push([]) : parts[parts.length - 1].push(label));
    parts.filter((rows) => rows.length).forEach((rows, n, all) => {
      // A second message comes a little before halfway, so it has landed while there is still time to read it.
      // The ad's very first message is already turning in its first frame; a later one begins just after its cut.
      const t = n === 0 ? (s.start === 0 ? -0.35 : s.start + 0.05) : s.start + (s.end - s.start) * (n / all.length) * 0.84;
      messages.push({ t, rows: rows.slice(0, ROWS) });
      events.flaps.push(Math.max(0, t + 0.05));
      // A price is announced: the chime a station plays before it speaks.
      if (rows.some((r) => /[£$€₹]\s*\d/.test(r))) events.dings.push(t + 1.0);
    });
  });

  const indexOf = (ch) => Math.max(0, FLAPS.indexOf(ch));
  const half = () => new THREE.PlaneGeometry(CELL_W, CELL_H / 2);
  const cells = [];
  for (let row = 0; row < ROWS; row++) {
    for (let c = 0; c < COLS; c++) {
      const g = new THREE.Group();
      g.position.set((c - (COLS - 1) / 2) * (CELL_W + GAP), BOARD_Y + ((ROWS - 1) / 2 - row) * (CELL_H + GAP), 0.51);
      const top = new THREE.Mesh(half(), mats[0]);
      top.position.y = CELL_H / 4;
      const bottom = new THREE.Mesh(half(), mats[0]);
      bottom.position.y = -CELL_H / 4;
      // The falling flap: the top of the old letter on its face, the bottom of the new on its back.
      const pivot = new THREE.Group();
      const front = new THREE.Mesh(half(), mats[0]);
      front.position.set(0, CELL_H / 4, 0.004);
      const backGeo = half();
      backGeo.rotateX(Math.PI);
      const back = new THREE.Mesh(backGeo, mats[0]);
      back.position.set(0, CELL_H / 4, 0.002);
      pivot.add(front, back);
      g.add(top, bottom, pivot);
      scene.add(g);

      // This cell's turns: from what, to what, when, and how fast.
      const turns = [];
      let was = 0;
      for (const m of messages) {
        const raw = m.rows[row] ?? '';
        const bright = raw.startsWith('!');
        const text = (bright ? raw.slice(1) : raw).toUpperCase();
        // Rows are centred on the board.
        const pad = Math.max(0, Math.floor((COLS - text.length) / 2));
        const to = indexOf(text[c - pad] ?? ' ');
        const steps = (to - was + FLAPS.length) % FLAPS.length;
        turns.push({ t: m.t + c * 0.03 + row * 0.07, from: was, steps, step: Math.min(STEP, LONGEST / Math.max(1, steps)), ink: bright ? 1 : 0 });
        was = to;
      }
      cells.push({ top, bottom, pivot, front, back, turns, shown: '' });
    }
  }

  function setBoard(t) {
    for (const cell of cells) {
      let showing = 0, next = 0, fall = -1, ink = 0;
      for (const turn of cell.turns) {
        if (t < turn.t) break;
        ink = turn.ink;
        const done = (t - turn.t) / turn.step;
        if (done >= turn.steps) { showing = (turn.from + turn.steps) % FLAPS.length; fall = -1; continue; }
        showing = (turn.from + Math.floor(done)) % FLAPS.length;
        next = (showing + 1) % FLAPS.length;
        fall = done - Math.floor(done);
        break;
      }
      const moving = fall >= 0;
      const state = `${showing}|${moving ? next : '-'}|${ink}`;
      if (state !== cell.shown) {
        cell.shown = state;
        const atlas = ink ? accent : paper;
        for (const m of [cell.top, cell.bottom, cell.front, cell.back]) m.material = mats[ink];
        // Still: one letter. Turning: the new one's top is uncovered behind the falling flap, the old one's bottom not yet covered.
        atlas.show(cell.top.geometry, moving ? next : showing, 'top');
        atlas.show(cell.bottom.geometry, showing, 'bottom');
        atlas.show(cell.front.geometry, showing, 'top');
        atlas.show(cell.back.geometry, next, 'bottom');
      }
      cell.pivot.visible = moving;
      if (moving) cell.pivot.rotation.x = Math.PI * fall;
    }
  }

  /* ------------------------------------------------------------ the desk --- */

  const stand = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh); return mesh; };
  const aluminium = new THREE.MeshStandardMaterial({ color: '#B9BEC8', metalness: 1, roughness: 0.32 });
  const dark = new THREE.MeshStandardMaterial({ color: '#15171C', roughness: 0.5 });

  // The monitor, and the work on it: each picture slides off for the next.
  const SCREEN_W = 5.2, SCREEN_H = 2.6, MON_Y = 2.1, MON_Z = 1.6;
  stand(new THREE.Mesh(new RoundedBoxGeometry(SCREEN_W + 0.22, SCREEN_H + 0.22, 0.16, 4, 0.05), dark)).position.set(0, MON_Y, MON_Z);
  stand(new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.12), aluminium)).position.set(0, 0.5, MON_Z - 0.12);
  stand(new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.07, 1.3, 4, 0.03), aluminium)).position.set(0, 0.035, MON_Z);
  const pictures = scenes.filter((s) => s.kind !== 'hero' && s.kind !== 'device' && s.kind !== 'end').flatMap((s) => s.images).filter((im, n, all) => all.findIndex((x) => x.src === im.src) === n);
  const loader = new THREE.TextureLoader();
  const slides = pictures.map((im) => {
    const tex = loader.load(im.src);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({ map: tex }));
    scene.add(m);
    return m;
  });
  const idle = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN_W, SCREEN_H), new THREE.MeshBasicMaterial({
    map: canvasTexture(1024, 512, (g, w, h) => {
      const bg = g.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, mixCol(P.dark, P.primary, 0.55).getStyle());
      bg.addColorStop(1, mixCol(P.dark, P.accent, 0.35).getStyle());
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }),
  }));
  idle.position.set(0, MON_Y, MON_Z + 0.085);
  scene.add(idle);
  // A window onto the screen: a slide only shows while it is inside the bezel.
  const clip = [new THREE.Plane(V(1, 0, 0), SCREEN_W / 2), new THREE.Plane(V(-1, 0, 0), SCREEN_W / 2)];
  slides.forEach((m) => { m.material.clippingPlanes = clip; });
  renderer.localClippingEnabled = true;
  const HOLD = 2.4;
  // On the end card the monitor rests on the brand's colours: the work would sit behind the company's name.
  const ending = scenes.find((s) => s.kind === 'end');
  const rest = ending ? ending.start - 0.5 : 1e9;
  // ...unless the end card has the company's own website to show there.
  const site = ending?.images?.[0];
  if (site) {
    const page = loader.load(site.src);
    page.colorSpace = THREE.SRGBColorSpace;
    page.anisotropy = 8;
    idle.material.map = page;
    // A dark site on a screen in a dark room: lifted a little, as a monitor's backlight would.
    idle.material.color.setScalar(1.35);
  }

  // Keyboard, mouse, a mug, a notebook, and the lamp.
  stand(new THREE.Mesh(new RoundedBoxGeometry(3.0, 0.08, 1.05, 4, 0.03), aluminium)).position.set(-0.2, 0.04, 4.3);
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(2.86, 0.92), new THREE.MeshStandardMaterial({
    roughness: 0.6,
    map: canvasTexture(512, 164, (g, w, h) => {
      g.fillStyle = '#B9BEC8';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#F4F5F7';
      for (let r = 0; r < 5; r++) for (let k = 0; k < 15; k++) g.fillRect(6 + k * 33.6, 6 + r * 31.4, 28, 26);
    }),
  }));
  keys.rotation.x = -Math.PI / 2;
  keys.position.set(-0.2, 0.085, 4.3);
  scene.add(keys);
  stand(new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.2, 1.0, 5, 0.1), new THREE.MeshPhysicalMaterial({ color: '#F1F2F4', roughness: 0.3, clearcoat: 0.6 }))).position.set(1.72, 0.1, 4.4);
  const mug = stand(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 0.95, 48), new THREE.MeshPhysicalMaterial({ color: P.primary, roughness: 0.25, clearcoat: 1 })));
  // On the desk things are either wholly in a shot or wholly out of it: half an object at the frame's edge reads as a mistake.
  mug.position.set(-1.95, 0.475, 3.3);
  const handle = stand(new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.07, 12, 32), mug.material));
  handle.position.set(-1.5, 0.5, 3.3);
  stand(new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.14, 2.3, 4, 0.04), new THREE.MeshStandardMaterial({ color: '#1B1E27', roughness: 0.7 }))).position.set(-6.4, 0.07, 5.0);
  // An anglepoise: base, two arms, a shade, and the bulb inside it.
  const lampMat = new THREE.MeshPhysicalMaterial({ color: '#1A1C22', roughness: 0.35, clearcoat: 0.8 });
  stand(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.66, 0.12, 48), lampMat)).position.set(7.2, 0.06, 2.2);
  const arm = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a = stand(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 16), lampMat));
    a.position.set((x0 + x1) / 2, (y0 + y1) / 2, 2.2);
    a.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
  };
  arm(7.2, 0.1, 7.8, 2.0);
  arm(7.8, 2.0, 6.5, 3.3);
  const shade = stand(new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.8, 40, 1, true), new THREE.MeshPhysicalMaterial({ color: '#1A1C22', roughness: 0.35, clearcoat: 0.8, side: THREE.DoubleSide })));
  shade.position.set(6.35, 3.05, 2.2);
  shade.rotation.z = -0.5;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#FFD9A0').multiplyScalar(2.6) }));
  bulb.position.set(6.28, 2.85, 2.2);
  scene.add(bulb);

  /* -------------------------------------------------------------- camera --- */

  const BOARD_HIGH = BOARD_Y + 1.1, ASIDE = 12;
  const SHOTS = {
    // The whole board, low in the frame: the wall above it is where the headline goes. Far enough back
    // that its letters stay inside what a tall phone shows of the frame.
    board: (k) => ({ from: { p: V(-0.9 * k, BOARD_Y + 0.2, 26.4), l: V(0, BOARD_HIGH, 0) }, to: { p: V(0.6 * k, BOARD_Y + 0.5, 25.2), l: V(0, BOARD_HIGH, 0) } }),
    // Back from the desk: the whole monitor behind the phone, its edges inside the frame.
    desk: (k) => ({ from: { p: V(-1.0 * k, 2.9, 22.8), l: V(0, 2.5, MON_Z) }, to: { p: V(0.8 * k, 2.5, 21.8), l: V(0, 2.5, MON_Z) } }),
    // Everything: board, monitor and desk.
    wide: (k) => ({ from: { p: V(0.9 * k, 5.6, 23.5), l: V(0, 5.2, 0) }, to: { p: V(-0.6 * k, 5.2, 22.2), l: V(0, 5.2, 0) } }),
    // The website on the monitor, seen from the height of the desk's edge: the screen fills the upper part of
    // the frame, and beneath the desk is only the dark, where the end card's name and button go.
    site: (k) => ({ from: { p: V(-0.6 * k, -0.2, 23.0), l: V(0, -1.36, MON_Z) }, to: { p: V(0.45 * k, -0.2, 22.2), l: V(0, -1.36, MON_Z) } }),
    // The monitor on its own, in the middle of the frame under the headline: for a statement that is
    // about the pictures it carries rather than about the board.
    screen: (k) => ({ from: { p: V(-0.6 * k, 2.7, 22.4), l: V(0, 2.5, MON_Z) }, to: { p: V(0.45 * k, 2.5, 21.7), l: V(0, 2.5, MON_Z) } }),
    // The bare wall beside the board: somewhere quiet for the feature tiles.
    aside: (k) => ({ from: { p: V(ASIDE + 1.0 * k, 4.6, 17.5), l: V(ASIDE, 4.6, 0) }, to: { p: V(ASIDE - 0.6 * k, 4.8, 16.4), l: V(ASIDE, 4.6, 0) } }),
  };
  const shows = (s) => s.kind === 'statement' && s.images.length && !(s.labels || []).some((l) => l.trim());
  const framing = (s) => (shows(s) ? 'screen' : s.kind === 'hero' || s.kind === 'statement' ? 'board' : s.kind === 'icons' ? 'aside' : s.kind === 'end' && site ? 'site' : 'desk');
  const shotFor = (s, i) => ({ ...SHOTS[framing(s)](i % 2 ? -1 : 1), glide: 0.7 });

  return {
    shotFor,
    events,
    // With the website up, the logo is already on screen in its own header.
    noEndIcon: Boolean(site),
    lens: {
      bloom: { strength: 0.16, radius: 0.45, threshold: 1.6 },
      aperture: { hero: 0.0006, statement: 0.0006, device: 0.004, icons: 0.003, end: site ? 0.0006 : 0.004 },
    },
    update(t, m) {
      wallMat.color.copy(m.wall);
      scene.environmentIntensity = m.env;
      key.color.copy(m.keyColor);
      key.intensity = 700 * m.light;
      wash.color.copy(m.washColor);
      wash.intensity = 26 * m.wash;
      wash2.intensity = 10 * m.wash;
      wash3.color.copy(m.washColor);
      wash3.intensity = 22 * m.wash;
      lampGlow.intensity = 22 * m.lamp * (0.97 + 0.03 * Math.sin(t * 9.1));
      hemi.intensity = m.hemi;

      setBoard(t);

      // The work: one picture at a time, each sliding off to the left for the next.
      if (slides.length) {
        // A scene that carries pictures shows its own, in order, from when it starts; otherwise all of them in turn.
        const own = scenes.find((s) => s.images.length && s.kind !== 'hero' && s.kind !== 'device' && s.kind !== 'end' && t >= s.start - 0.4 && t < s.end);
        const order = own ? own.images.map((im) => pictures.findIndex((x) => x.src === im.src)).filter((k) => k >= 0) : slides.map((_, k) => k);
        const hold = own ? Math.max(1.6, (own.end - own.start) / order.length) : HOLD;
        const at = Math.max(0, own ? t - own.start : t) / hold, n = Math.floor(at), p = smooth(prog(at - n, 0.82, 1));
        slides.forEach((s, k) => {
          const current = k === order[n % order.length], coming = k === order[(n + 1) % order.length] && order.length > 1;
          s.visible = t < rest && (current || (coming && p > 0));
          s.position.set(current ? -p * SCREEN_W : (1 - p) * SCREEN_W, MON_Y, MON_Z + 0.09 + (coming ? 0.001 : 0));
        });
      }
    },
  };
}
