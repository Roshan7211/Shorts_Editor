/*
 * The lock, cut in half down its length so its pins can be seen, and the keys.
 *
 * Everything is measured from the barrel's axis, which runs along x: a key goes
 * in from the left. The cut is the plane z = 0, and the half behind it is what
 * is drawn. The barrel's top, in that cut, is the line the pins must split on.
 *
 * It is a real pin tumbler: a key's cut holds its pin's foot at cut(code), and
 * each lower pin is exactly as long as it takes to reach the barrel's top from
 * there, so only the key with these codes brings all five splits level.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture } from './common3d.js';

export const PINS = [-1.6, -0.8, 0, 0.8, 1.6];
export const FRONT = -2.6, BACK = 2.3, COLLAR = 0.24;
/** The barrel's radius, and the bore it turns in: the gap between them is the line. */
export const BARREL = 1.15, BORE = 1.18, LINE = 1.165;
export const BODY = 1.6;
export const SLOT = { floor: -0.85, roof: 0.3, end: 2.15 };
export const BLADE = { floor: -0.8, top: 0.25, tip: 2.05, nose: -0.4, shoulder: -(2.6 + 0.24 + 0.02) };
/** Where a key's head ends, when it is home: with BACK, how wide lock and key are together. */
export const HEAD = -4.75;
export const PIN_R = 0.25, HOLE = 0.275, ROUND = 0.3;
export const DRIVER = 0.95, CHAMBER_TOP = 4.3, TOWER_TOP = 4.65, TOWER = 2.2;
/** Where a pin's foot rests with no key under it: below the deepest cut, so every upper pin hangs into the barrel. */
export const REST = -0.66;

/** The height a cut of this depth holds a pin's foot at. Real keys are cut in steps like these, about half a millimetre each. */
export const STEP = 0.14;
export const cut = (code) => 0.2 - STEP * code;
/** The lock's own code, and so its key's. */
export const CODE = [2, 5, 1, 4, 3];
export const WRONG = [4, 1, 3, 0, 5];
/** Half a millimetre at this lock's size: its pins are 2.9mm across. */
export const HALF_MM = (PIN_R * 2 * 0.5) / 2.9;

const FLAT = 0.09, SLOPE = 1.0, NOSE_SLOPE = 1.2;

/** The top edge of a key with these cut heights: y for an x along the blade, or nothing off its ends. */
export function edge(heights) {
  return (x) => {
    if (x < BLADE.shoulder || x > BLADE.tip) return -Infinity;
    let y = Math.min(BLADE.top, BLADE.nose + (BLADE.tip - x) * NOSE_SLOPE);
    heights.forEach((h, i) => { y = Math.min(y, h + SLOPE * Math.max(0, Math.abs(x - PINS[i]) - FLAT)); });
    return y;
  };
}

/** Where pin i's foot sits on a key pushed `out` short of home: the highest the edge holds its rounded foot, or its rest. */
export function foot(top, i, out) {
  let y = REST;
  for (let k = -8; k <= 8; k++) {
    const dx = (k / 8) * (PIN_R - 0.02);
    y = Math.max(y, top(PINS[i] + out + dx) - (ROUND - Math.sqrt(ROUND * ROUND - dx * dx)));
  }
  return y;
}

/**
 * How long each lower pin is: what it takes to reach the barrel's top from where its own key seats it. A rounded
 * foot sits on the walls of a cut, a little above its floor, so this is measured, not taken from the cut's height.
 */
export const LENGTH = CODE.map((_, i) => BARREL - foot(edge(CODE.map(cut)), i, 0));

/* ------------------------------------------------------------ materials --- */

/** The lines an engineer draws across metal that has been cut through. */
function hatched(base, line, slant) {
  const tex = canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = line;
    g.lineWidth = 5;
    for (let k = -w; k <= w * 2; k += 32) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + slant * w, h); g.stroke(); }
  });
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1.7, 1.7);
  tex.anisotropy = 8;
  return tex;
}

export const MAT = {
  steel: new THREE.MeshPhysicalMaterial({ color: '#3b4568', metalness: 0.8, roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
  steelCut: new THREE.MeshStandardMaterial({ map: hatched('#56628f', '#6d7aab', 1), metalness: 0.25, roughness: 0.62 }),
  hollow: new THREE.MeshStandardMaterial({ color: '#171b30', metalness: 0.2, roughness: 0.8, side: THREE.BackSide }),
  brass: new THREE.MeshPhysicalMaterial({ color: '#dba63c', metalness: 0.9, roughness: 0.3, clearcoat: 0.3 }),
  brassCut: new THREE.MeshStandardMaterial({ map: hatched('#efc468', '#d9a542', -1), metalness: 0.3, roughness: 0.5 }),
  brassHollow: new THREE.MeshStandardMaterial({ color: '#5a3d12', metalness: 0.3, roughness: 0.7, side: THREE.BackSide }),
  lower: new THREE.MeshPhysicalMaterial({ color: '#a487ff', metalness: 0.35, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
  upper: new THREE.MeshPhysicalMaterial({ color: '#27c8ff', metalness: 0.35, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 }),
  spring: new THREE.MeshPhysicalMaterial({ color: '#eef2f8', metalness: 1, roughness: 0.22 }),
  nickel: new THREE.MeshPhysicalMaterial({ color: '#e6eaf0', metalness: 1, roughness: 0.24, clearcoat: 0.3 }),
  groove: new THREE.MeshPhysicalMaterial({ color: '#9aa3b2', metalness: 1, roughness: 0.4 }),
};

/* --------------------------------------------------------------- shapes --- */

/** The half of a cylinder lying along x that is behind the cut, its ends closed. */
function halfRound(radius, from, to, open = false) {
  const g = new THREE.CylinderGeometry(radius, radius, to - from, 72, 1, open, Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2);
  return g.translate((from + to) / 2, 0, 0);
}

/** A hole drilled down through the cut, seen as the half of it that is left: x, and from y to y. */
function halfBore(x, from, to, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(HOLE, HOLE, to - from, 28, 1, true, Math.PI / 2, Math.PI), material);
  m.position.set(x, (from + to) / 2, 0);
  m.receiveShadow = true;
  return m;
}

function rect(x0, y0, x1, y1) {
  const s = new THREE.Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1);
  return s;
}

function face(shapes, material) {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shapes, 8), material);
  m.position.z = 0.002;
  m.receiveShadow = true;
  return m;
}

/** A pin standing on y = 0: a lower pin has a rounded foot to ride the key, an upper pin is square at both ends. */
function pin(length, rounded, material) {
  const pts = [];
  if (rounded) for (let k = 0; k <= 10; k++) { const r = (k / 10) * PIN_R; pts.push(new THREE.Vector2(r, ROUND - Math.sqrt(ROUND * ROUND - r * r))); }
  else pts.push(new THREE.Vector2(0, 0), new THREE.Vector2(PIN_R - 0.05, 0), new THREE.Vector2(PIN_R, 0.05));
  pts.push(new THREE.Vector2(PIN_R, length - 0.05), new THREE.Vector2(PIN_R - 0.05, length), new THREE.Vector2(0, length));
  const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 40), material);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/** A coil one unit tall, hanging down from y = 0: scaled in y to the room it has. */
function coil() {
  class Helix extends THREE.Curve {
    getPoint(u, target = new THREE.Vector3()) {
      const a = u * Math.PI * 2 * 8;
      return target.set(Math.cos(a) * 0.185, -u, Math.sin(a) * 0.185);
    }
  }
  const m = new THREE.Mesh(new THREE.TubeGeometry(new Helix(), 320, 0.042, 10), MAT.spring);
  m.castShadow = true;
  return m;
}

/* ----------------------------------------------------------------- lock --- */

/**
 * The lock. `barrel` is what a key turns, about x, and carries the lower pins;
 * `lowers`, `uppers` and `springs` are the five stacks, to be placed by `stand`.
 */
export function buildLock() {
  const lock = new THREE.Group();

  // The body: a round case, with a tower on top for the springs.
  const shell = new THREE.Mesh(halfRound(BODY, FRONT, BACK), MAT.steel);
  const tower = new THREE.Mesh(new RoundedBoxGeometry(TOWER * 2, TOWER_TOP - 0.9, 0.64, 5, 0.12), MAT.steel);
  tower.position.set(0, (TOWER_TOP + 0.9) / 2, -0.32);
  const bore = new THREE.Mesh(halfRound(BORE, FRONT, BACK, true), MAT.hollow);
  for (const m of [shell, tower, bore]) { m.castShadow = m !== bore; m.receiveShadow = true; lock.add(m); }
  const comb = new THREE.Shape();
  comb.moveTo(FRONT, BORE);
  for (const x of PINS) { comb.lineTo(x - HOLE, BORE); comb.lineTo(x - HOLE, CHAMBER_TOP); comb.lineTo(x + HOLE, CHAMBER_TOP); comb.lineTo(x + HOLE, BORE); }
  comb.lineTo(BACK, BORE); comb.lineTo(BACK, BODY); comb.lineTo(TOWER, BODY); comb.lineTo(TOWER, TOWER_TOP - 0.12);
  comb.quadraticCurveTo(TOWER, TOWER_TOP, TOWER - 0.12, TOWER_TOP);
  comb.lineTo(-TOWER + 0.12, TOWER_TOP);
  comb.quadraticCurveTo(-TOWER, TOWER_TOP, -TOWER, TOWER_TOP - 0.12);
  comb.lineTo(-TOWER, BODY); comb.lineTo(FRONT, BODY);
  lock.add(face([comb, rect(FRONT, -BODY, BACK, -BORE)], MAT.steelCut));
  for (const x of PINS) lock.add(halfBore(x, BORE, CHAMBER_TOP, MAT.hollow));

  // The barrel: brass, with a slot for the key and a hole up from it for each pin.
  const barrel = new THREE.Group();
  const round = new THREE.Mesh(halfRound(BARREL, FRONT, BACK), MAT.brass);
  const collar = new THREE.Mesh(halfRound(BARREL + 0.27, FRONT - COLLAR, FRONT), MAT.brass);
  const tail = new THREE.Mesh(new RoundedBoxGeometry(0.22, 1.7, 0.34, 3, 0.05), MAT.nickel);
  tail.position.set(BACK + 0.11, 0, -0.2);
  for (const m of [round, collar, tail]) { m.castShadow = true; m.receiveShadow = true; barrel.add(m); }
  const c = new THREE.Shape();
  c.moveTo(FRONT, -BARREL); c.lineTo(BACK, -BARREL); c.lineTo(BACK, BARREL); c.lineTo(PINS[4] + HOLE, BARREL);
  c.lineTo(PINS[4] + HOLE, SLOT.roof); c.lineTo(SLOT.end, SLOT.roof); c.lineTo(SLOT.end, SLOT.floor); c.lineTo(FRONT, SLOT.floor);
  const lands = [c, rect(FRONT, SLOT.roof, PINS[0] - HOLE, BARREL)];
  for (let i = 0; i < 4; i++) lands.push(rect(PINS[i] + HOLE, SLOT.roof, PINS[i + 1] - HOLE, BARREL));
  lands.push(rect(FRONT - COLLAR, SLOT.roof, FRONT, BARREL + 0.27), rect(FRONT - COLLAR, -BARREL - 0.27, FRONT, SLOT.floor));
  barrel.add(face(lands, MAT.brassCut));
  const slot = new THREE.Mesh(new THREE.BoxGeometry(SLOT.end - FRONT + COLLAR, SLOT.roof - SLOT.floor, 0.09), MAT.brassHollow);
  slot.position.set((SLOT.end + FRONT - COLLAR) / 2, (SLOT.roof + SLOT.floor) / 2, -0.045);
  slot.receiveShadow = true;
  barrel.add(slot);
  for (const x of PINS) barrel.add(halfBore(x, SLOT.roof, BARREL, MAT.brassHollow));
  lock.add(barrel);

  const lowers = LENGTH.map((len, i) => { const p = pin(len, true, MAT.lower); p.position.x = PINS[i]; barrel.add(p); return p; });
  const uppers = PINS.map((x) => { const p = pin(DRIVER, false, MAT.upper); p.position.x = x; lock.add(p); return p; });
  const springs = PINS.map((x) => { const s = coil(); s.position.set(x, CHAMBER_TOP - 0.03, 0); lock.add(s); return s; });
  return { lock, barrel, lowers, uppers, springs };
}

/** Stands stack i with its lower pin's foot at `y`, and its upper pin lifted `apart` from it. Returns where the stack splits. */
export function stand({ lowers, uppers, springs }, i, y, apart = 0, free = false) {
  lowers[i].position.y = y;
  // With the barrel turned away the upper pin has nothing under it but the barrel's side.
  const split = free ? BORE : y + LENGTH[i];
  uppers[i].position.y = split + apart;
  springs[i].scale.y = Math.max(0.2, CHAMBER_TOP - 0.03 - (split + apart + DRIVER));
  return split;
}

/* ------------------------------------------------------------------ keys --- */

/** A key blade's outline: the shoulder that stops it, the cuts, the nose. */
function bladeShape(heights) {
  const top = edge(heights);
  const s = new THREE.Shape();
  s.moveTo(BLADE.tip, BLADE.nose);
  for (let x = BLADE.tip - 0.012; x > BLADE.shoulder; x -= 0.012) s.lineTo(x, top(x));
  s.lineTo(BLADE.shoulder, BLADE.top);
  s.lineTo(BLADE.shoulder, 0.66);
  s.lineTo(-3.4, 0.66);
  s.lineTo(-3.4, -1.2);
  s.lineTo(BLADE.shoulder, -1.2);
  s.lineTo(BLADE.shoulder, BLADE.floor);
  s.lineTo(BLADE.tip - (BLADE.nose - BLADE.floor) / NOSE_SLOPE, BLADE.floor);
  return s;
}

export function bladeGeometry(heights) {
  const g = new THREE.ExtrudeGeometry(bladeShape(heights), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelOffset: -0.02, bevelSegments: 3, curveSegments: 4 });
  // Where the bevel folds on itself at the foot of a cut it leaves slivers with no area, and so normals of no
  // length, which light as not-a-number. They are given the blade's own facing.
  const normal = g.attributes.normal;
  for (let i = 0; i < normal.count; i++) {
    const len = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i));
    if (!(len > 0.5)) normal.setXYZ(i, 0, 0, Math.sign(g.attributes.position.getZ(i) - 0.05) || 1);
  }
  return g.translate(0, 0, -0.05);
}

/** A key cut to these codes, lying where it sits when home, with a head of this colour. `blade` is its metal, for recutting. */
export function buildKey(codes, colour) {
  const key = new THREE.Group();
  const blade = new THREE.Mesh(bladeGeometry(codes.map(cut)), MAT.nickel);
  const groove = new THREE.Mesh(new THREE.BoxGeometry(BLADE.tip - 0.45 - BLADE.shoulder, 0.1, 0.105), MAT.groove);
  groove.position.set((BLADE.tip - 0.45 + BLADE.shoulder) / 2, -0.52, 0);
  const head = new THREE.Shape();
  const w = 1.7, h = 1.95, r = 0.6, cx = HEAD + 0.85, cy = -0.27;
  head.moveTo(cx - w / 2 + r, cy - h / 2);
  head.lineTo(cx + w / 2 - r, cy - h / 2);
  head.absarc(cx + w / 2 - r, cy - h / 2 + r, r, -Math.PI / 2, 0, false);
  head.lineTo(cx + w / 2, cy + h / 2 - r);
  head.absarc(cx + w / 2 - r, cy + h / 2 - r, r, 0, Math.PI / 2, false);
  head.lineTo(cx - w / 2 + r, cy + h / 2);
  head.absarc(cx - w / 2 + r, cy + h / 2 - r, r, Math.PI / 2, Math.PI, false);
  head.lineTo(cx - w / 2, cy - h / 2 + r);
  head.absarc(cx - w / 2 + r, cy - h / 2 + r, r, Math.PI, Math.PI * 1.5, false);
  const ring = new THREE.Path();
  ring.absarc(cx - 0.36, cy, 0.24, 0, Math.PI * 2, true);
  head.holes.push(ring);
  const grip = new THREE.Mesh(
    new THREE.ExtrudeGeometry(head, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelOffset: -0.08, bevelSegments: 6, curveSegments: 28 }).translate(0, 0, -0.1),
    new THREE.MeshPhysicalMaterial({ color: colour, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 }),
  );
  for (const m of [blade, groove, grip]) { m.castShadow = true; m.receiveShadow = true; key.add(m); }
  return Object.assign(key, { blade });
}
