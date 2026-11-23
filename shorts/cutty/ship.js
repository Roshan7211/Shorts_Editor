/*
 * The Cutty Sark, the landmark of this Short, built to be the hero in close-ups as well as wide: a clipper's fine
 * hull lofted from stations (a sharp raked bow, a rounder stern, a wineglass section), black topsides with a thin
 * gold line, the gold Muntz-metal bottom, gold scrollwork at the bow and stern, the white figurehead (Nannie) under
 * the bowsprit, "CUTTY SARK" on the stern, a planked deck, white deckhouses with teak, rails, three masts with yards
 * (sails set or furled), shrouds, stays and ratlines.
 *
 * Metres. Bow towards +x; keel bottom at y = 0; deck at about y = 6.5 amidships. Parts the story moves:
 *   ship.rig       masts, yards, sails and rigging     ship.sails(p)  sails set (1) or furled (0)
 *   ship.top       deckhouses, rails, wheel, boats     ship.burn(p)   charred, 0 .. 1
 *   ship.scaffold  scaffolding and tarps of the restoration (hidden unless shown)
 */
import * as THREE from 'three';
import { add, decal, metal, paint, tex, wood } from './real.js';

export const L = 64, B = 11, D = 6.5;
const grp = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/** Deck height above the keel at xn (-1 stern .. 1 bow): a sheer that rises to both ends, most at the bow. */
export const deckAt = (xn) => D + 0.9 * xn * xn + (xn > 0 ? 0.9 * xn ** 4 : 0.3 * xn ** 4);
/** Half-breadth of the deck at xn: a sharp bow, a fuller stern. */
const half = (xn) => (B / 2) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(xn), xn > 0 ? 1.9 : 3.2)), 0.55);
/** Keel height at xn: flat, then the stem curving up at the bow and a little lift at the stern. */
const keelAt = (xn) => (xn > 0.8 ? Math.pow((xn - 0.8) / 0.2, 2.2) * (deckAt(1) - 0.6) : xn < -0.92 ? Math.pow((-xn - 0.92) / 0.08, 2) * 1.6 : 0);

/** The hull surface: rows of stations, each a section from the starboard deck edge round the keel to port. Vertex
 * colours paint it: gold below the waterline, black above, a gold line under the deck edge. */
function hullGeometry(n = 140, m = 90) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const xn = -1 + (2 * i) / n, x = (xn * L) / 2;
    const top = deckAt(xn), kb = Math.min(keelAt(xn), top - 0.05), hb = half(xn);
    for (let j = 0; j <= m; j++) {
      const s = -1 + (2 * j) / m;                       // -1 starboard deck edge .. 0 keel .. 1 port deck edge
      const v = 1 - Math.abs(s);                        // 0 at the deck edge, 1 at the keel
      const y = top - (top - kb) * Math.pow(v, 0.85);
      const w = hb * Math.pow(Math.max(0, 1 - Math.pow(v, 2.6)), 0.5) * (1 - 0.06 * v);   // a wineglass section
      pos.push(x, y, Math.sign(s || 1) * w);
      // u: height above the keel (the waterline at 2.6 m), v: distance below the deck edge (for the gold line).
      uv.push(y / 10, (top - y) / 10);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The deck: planked, following the sheer, inside the hull's edge. */
function deckGeometry(n = 60) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const xn = -0.985 + (1.97 * i) / n, x = (xn * L) / 2, y = deckAt(xn) - 0.25, w = half(xn) * 0.97;
    pos.push(x, y, -w, x, y, w); uv.push(i / n, 0, i / n, 1);
  }
  for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

export function buildCuttySark() {
  const ship = new THREE.Group();
  // Paint by height: gold Muntz metal below the waterline (u < 0.26), black above, a thin gold line 0.2-0.35 m below the deck edge (v).
  const paintMap = tex(1024, 512, (c, w, h) => { c.fillStyle = '#0d0e10'; c.fillRect(0, 0, w, h); c.fillStyle = '#a8782a'; c.fillRect(0, 0, w * 0.26, h); for (let k = 0; k < 400; k++) { c.fillStyle = `rgba(${Math.random() > 0.5 ? '255,220,140' : '120,80,20'},0.08)`; c.fillRect(Math.random() * w * 0.26, Math.random() * h, 3, 3); } c.fillStyle = '#e2b450'; c.fillRect(w * 0.26, h * 0.02, w * 0.74, h * 0.013); });
  paintMap.wrapS = paintMap.wrapT = THREE.ClampToEdgeWrapping;
  // u runs along the canvas's x (height), v along its y (below the deck edge): the gold line is a band in v.
  paintMap.flipY = false;
  const hullMat = new THREE.MeshPhysicalMaterial({ map: paintMap, roughness: 0.3, metalness: 0.55, clearcoat: 0.7, clearcoatRoughness: 0.25, side: THREE.DoubleSide });
  const hull = add(ship, hullGeometry(), hullMat);
  const planks = tex(256, 1024, (c, w, h) => { c.fillStyle = '#8e6a42'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { c.fillStyle = `rgba(${90 + Math.random() * 40},${60 + Math.random() * 25},30,0.35)`; c.fillRect(0, y, w, 14); c.fillStyle = 'rgba(40,26,12,0.6)'; c.fillRect(0, y + 14, w, 2); } for (let k = 0; k < 120; k++) { c.fillStyle = 'rgba(40,26,12,0.5)'; c.fillRect(Math.random() * w, Math.floor(Math.random() * 64) * 16, 2, 14); } }, { repeat: [1, 1] });
  planks.rotation = Math.PI / 2;
  const deckMat = new THREE.MeshStandardMaterial({ map: planks, roughness: 0.75 });
  add(ship, deckGeometry(), deckMat);
  const white = paint('#f2efe6', { rough: 0.4, coat: 0.3, grime: 0.15 });
  const teak = wood('#7a4a26', { coat: 0.8 });
  const gold = metal('#e0b04a', 0.25);
  const black = paint('#121214', { rough: 0.3, coat: 0.6 });

  /* the top: rails, deckhouses, the wheel, ship's boats */
  const top = grp(ship);
  // Rails along both sides, following the sheer.
  for (const side of [-1, 1]) {
    const pts = []; for (let k = 0; k <= 40; k++) { const xn = -0.97 + (1.92 * k) / 40; pts.push(new THREE.Vector3((xn * L) / 2, deckAt(xn) + 0.95, side * half(xn) * 0.985)); }
    add(top, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.09, 6), teak);
    for (let k = 0; k <= 40; k += 1) { const p = pts[k]; add(top, new THREE.CylinderGeometry(0.05, 0.05, 0.95, 6), white, [p.x, p.y - 0.47, p.z]); }
  }
  // Deckhouses: white sides, teak tops, little windows.
  const win = new THREE.MeshPhysicalMaterial({ color: '#1a2228', roughness: 0.05, clearcoat: 1 });
  for (const [x, l, w] of [[9, 6, 3.6], [-5, 5, 3.4], [-21, 7, 4.4]]) {
    const xn = (2 * x) / L, y = deckAt(xn) - 0.25;
    add(top, new THREE.BoxGeometry(l, 1.9, w), white, [x, y + 0.95, 0]);
    add(top, new THREE.BoxGeometry(l + 0.3, 0.18, w + 0.3), teak, [x, y + 1.95, 0]);
    for (const s of [-1, 1]) for (let k = 0; k < Math.floor(l / 1.4); k++) add(top, new THREE.BoxGeometry(0.5, 0.5, 0.04), win, [x - l / 2 + 0.9 + k * 1.4, y + 1.2, s * (w / 2 + 0.01)]);
  }
  // The wheel at the stern, and two ship's boats on the deckhouse.
  { const wx = -28.5, y = deckAt(-0.89) - 0.25; add(top, new THREE.CylinderGeometry(0.12, 0.12, 1.1, 8), teak, [wx, y + 0.55, 0]); const wheel = add(top, new THREE.TorusGeometry(0.75, 0.06, 6, 24), teak, [wx + 0.2, y + 1.4, 0]); wheel.rotation.y = Math.PI / 2; for (let k = 0; k < 8; k++) { const sp = add(top, new THREE.CylinderGeometry(0.03, 0.03, 1.8, 4), teak, [wx + 0.2, y + 1.4, 0]); sp.rotation.x = (k / 8) * Math.PI; } }
  for (const s of [-1, 1]) { const b = add(top, new THREE.CapsuleGeometry(0.6, 3.6, 4, 10).rotateZ(Math.PI / 2), white, [-21, deckAt(-0.66) + 2.4, s * 1.3]); b.scale.set(1, 0.6, 1); }

  /* the bow and stern: gold scrollwork, the figurehead, the name */
  const xs = L / 2 - 0.4;
  for (const s of [-1, 1]) {
    const curl = add(ship, new THREE.TorusGeometry(0.9, 0.12, 8, 24, Math.PI * 1.4), gold, [xs - 1.2, deckAt(0.96) - 1.0, s * 0.9]);
    curl.rotation.set(0, s * 0.2, 0.6);
  }
  const nannie = grp(ship, xs + 0.6, deckAt(1) - 1.4, 0); nannie.rotation.z = -0.55;
  { const fw = paint('#f6f4ee', { rough: 0.35, coat: 0.5 }); add(nannie, new THREE.CapsuleGeometry(0.35, 1.4, 6, 12), fw, [0, 0.2, 0]); add(nannie, new THREE.SphereGeometry(0.33, 16, 12), fw, [0, 1.35, 0]); const arm = add(nannie, new THREE.CapsuleGeometry(0.1, 1.2, 4, 8), fw, [0.35, 1.0, 0]); arm.rotation.z = -1.2; add(nannie, new THREE.ConeGeometry(0.18, 0.9, 8), metal('#d8c8a0', 0.4), [1.05, 1.55, 0]).rotation.z = -1.0; }
  // The stern: a gold band and the name across it.
  const sx = -L / 2 + 0.2, sy = deckAt(-1) - 1.2;
  // The name in gold on both quarters near the stern.
  for (const s2 of [-1, 1]) {
    // Laid along the hull's side as it narrows towards the stern (a flat card sank into the wider part).
    const nx = -24, xa = -27, xb = -21, za = half((2 * xa) / L), zb = half((2 * xb) / L);
    const name = decal('CUTTY SARK', 6, 0.75, { colour: '#e8c060', font: '700 200px Georgia, "Times New Roman", serif' });
    name.position.set(nx, deckAt((2 * nx) / L) - 1.0, s2 * ((za + zb) / 2 * 0.99 + 0.4)); name.rotation.y = (s2 > 0 ? 0 : Math.PI) - s2 * Math.atan2(zb - za, xb - xa); ship.add(name);
  }
  void sx; void sy;

  /* the rig: three masts with yards (sails set or furled), bowsprit, shrouds, stays */
  const rig = grp(ship);
  const spar = paint('#2a2018', { rough: 0.5, coat: 0.3 }), mastWhite = paint('#e8e2d4', { rough: 0.45, coat: 0.2 });
  const sailMat = new THREE.MeshStandardMaterial({ color: '#f4eedc', roughness: 0.9, side: THREE.DoubleSide });
  const furlMat = new THREE.MeshStandardMaterial({ color: '#e8e0c8', roughness: 0.95 });
  const sailGeo = (w, h, belly) => { const geo = new THREE.PlaneGeometry(w, h, 10, 6); const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (w / 2), y = p.getY(i) / (h / 2); p.setZ(i, belly * (1 - x * x) * (1 - 0.35 * y * y)); } geo.computeVertexNormals(); return geo.rotateY(Math.PI / 2); };
  const MASTS = [[15, 40], [1, 44], [-14, 33]];
  const sails = [], furls = [];
  const lines = [];
  for (const [mx, h] of MASTS) {
    const base = deckAt((2 * mx) / L) - 0.25;
    add(rig, new THREE.CylinderGeometry(0.28, 0.42, h * 0.55, 12), mastWhite, [mx, base + h * 0.275, 0]);
    add(rig, new THREE.CylinderGeometry(0.18, 0.26, h * 0.3, 10), spar, [mx, base + h * 0.69, 0]);
    add(rig, new THREE.CylinderGeometry(0.08, 0.16, h * 0.18, 8), spar, [mx, base + h * 0.9, 0]);
    add(rig, new THREE.BoxGeometry(2.6, 0.2, 3.4), spar, [mx, base + h * 0.55, 0]);   // the top
    // Yards: five, from the course (widest) up to the royal; a sail hanging from each.
    const n = 5;
    for (let k = 0; k < n; k++) {
      const y = base + h * (0.24 + k * 0.155), w = (B * 1.5) * (1 - k * 0.15);
      const yard = add(rig, new THREE.CylinderGeometry(0.12, 0.12, w, 8).rotateX(Math.PI / 2), spar, [mx, y, 0]);
      void yard;
      const sh = h * 0.15 * (k ? 0.92 : 1.05);
      const s = add(rig, sailGeo(w * 0.94, sh, 1.6), sailMat, [mx + 0.3, y - sh / 2 - 0.1, 0]); s.userData.k = k; sails.push(s);
      const f = add(rig, new THREE.CylinderGeometry(0.32, 0.32, w * 0.86, 8).rotateX(Math.PI / 2), furlMat, [mx + 0.2, y + 0.05, 0]); furls.push(f);
      // Footropes and the yard's ends, a few lines down to the deck (braces).
      for (const s2 of [-1, 1]) lines.push([mx, y, s2 * w / 2], [mx - 6, base + 1.5, s2 * half((2 * (mx - 6)) / L) * 0.9]);
    }
    // Shrouds: from the top down to the sides, with ratlines across them.
    for (const s2 of [-1, 1]) for (let k = 0; k < 5; k++) {
      const bx = mx - 1.2 + k * 0.6, bz = s2 * half((2 * bx) / L) * 0.99, by = deckAt((2 * bx) / L) + 0.9;
      const tx = mx, ty = base + h * 0.55, tz = s2 * 1.2;
      lines.push([bx, by, bz], [tx, ty, tz]);
      if (k === 0) for (let r = 1; r < 16; r++) { const q = r / 16, q2 = q; lines.push([bx + (tx - bx) * q, by + (ty - by) * q, bz + (tz - bz) * q], [bx + 2.4 + (tx - bx - 2.4) * q2, by + (ty - by) * q2, bz + (tz - bz) * q2]); }
    }
  }
  // Bowsprit and jib-boom; stays from each masthead forward; jibs.
  const bx0 = L / 2 - 2, by0 = deckAt(0.95) + 0.3;
  const bow = add(rig, new THREE.CylinderGeometry(0.14, 0.26, 13, 10), spar, [bx0 + 5.6, by0 + 1.2, 0]); bow.rotation.z = -Math.PI / 2 + 0.16;
  const tip = new THREE.Vector3(bx0 + 12, by0 + 2.2, 0);
  const heads = MASTS.map(([mx, h]) => new THREE.Vector3(mx, deckAt((2 * mx) / L) - 0.25 + h * 0.97, 0));
  lines.push(heads[0].toArray(), tip.toArray(), heads[1].toArray(), heads[0].toArray(), heads[2].toArray(), heads[1].toArray());
  for (let k = 0; k < 3; k++) { const a = new THREE.Vector3(bx0 + 3 + k * 3, by0 + 0.8 + k * 0.6, 0); lines.push(a.toArray(), [15, deckAt(0.47) + 14 + k * 6, 0]); }
  const jibs = [];
  for (let k = 0; k < 3; k++) {
    const a = new THREE.Vector3(bx0 + 3 + k * 3, by0 + 0.8 + k * 0.6, 0), t2 = new THREE.Vector3(16, deckAt(0.47) + 14 + k * 6, 0), c = new THREE.Vector3(17 + k, deckAt(0.47) + 3 + k * 1.5, 0);
    const geo = new THREE.BufferGeometry().setFromPoints([a, t2, c]); geo.setIndex([0, 1, 2]); geo.computeVertexNormals();
    jibs.push(add(rig, geo, sailMat));
  }
  // Backstays from each masthead down to the sides aft.
  for (const [mx, h] of MASTS) for (const s2 of [-1, 1]) { const bx = mx - 7; lines.push([mx, deckAt((2 * mx) / L) - 0.25 + h * 0.9, 0], [bx, deckAt((2 * bx) / L) + 0.9, s2 * half((2 * bx) / L) * 0.99]); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines.flat(), 3));
  const rigging = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#2a2218', transparent: true, opacity: 0.85 }));
  rig.add(rigging);

  /* the restoration's scaffolding and tarps (shown while the ship is being taken apart) */
  const scaffold = grp(ship);
  { const pipe = metal('#9aa0a6', 0.4); const tarp = new THREE.MeshStandardMaterial({ color: '#d8dce0', roughness: 0.9, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    for (const s2 of [-1, 1]) for (let x = -28; x <= 28; x += 4) { const xn = (2 * x) / L, z = s2 * (half(xn) + 1.2), hgt = deckAt(xn) + 3; add(scaffold, new THREE.CylinderGeometry(0.07, 0.07, hgt, 6), pipe, [x, hgt / 2, z]); for (let y = 2; y < hgt; y += 2) add(scaffold, new THREE.CylinderGeometry(0.06, 0.06, 4, 6).rotateZ(Math.PI / 2), pipe, [x + 2, y, z]); }
    void tarp; }
  scaffold.visible = false;

  /* burning: the materials char */
  const base = { hull: hullMat.color.clone(), deck: deckMat.color.clone(), white: white.color.clone(), teak: teak.color.clone() };
  const CHAR = new THREE.Color('#1a120c');
  ship.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  return Object.assign(ship, {
    hull, rig, top, scaffold, sailList: sails, nannie,
    sails(p) { sails.forEach((s) => { s.visible = p > 0.02; s.scale.set(1, Math.max(0.02, p), 1); s.position.y += 0; }); jibs.forEach((j) => { j.visible = p > 0.5; }); furls.forEach((f) => { f.visible = p < 0.98; }); },
    burn(p) {
      hullMat.color.setScalar(1 - 0.55 * p);
      deckMat.color.copy(base.deck).lerp(CHAR, p * 0.9);
      white.color.copy(base.white).lerp(CHAR, p * 0.8); teak.color.copy(base.teak).lerp(CHAR, p * 0.8);
    },
  });
}
