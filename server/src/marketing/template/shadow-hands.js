/*
 * Hand-shadow puppets, as Shadow Duel makes them: a pose (finger curls and
 * spreads, how the hand is held) becomes MediaPipe's 21 hand landmarks with
 * average adult proportions. A port of the game's HandRig and HandSilhouette
 * (Unity, C#), number for number, so a shadow here is the one the game asks
 * for. Poses are the game's own puppet library, converted to JSON.
 *
 * Pose space: x right, y up, the palm facing -z (towards the wall); one unit
 * is a palm length (wrist to the base of the middle finger).
 */

const D2R = Math.PI / 180;
const THUMB_BASE = [-0.24, 0.28, 0];
const FINGER_BASES = [[-0.25, 0.93, 0], [0, 1, 0], [0.22, 0.95, 0], [0.41, 0.84, 0]];
const FINGER_LENGTHS = [[0.42, 0.25, 0.21], [0.47, 0.29, 0.22], [0.44, 0.27, 0.22], [0.34, 0.21, 0.19]];
const FINGER_FAN = [-8, 0, 7, 15];
const THUMB_LENGTHS = [0.36, 0.28, 0.24];
const THUMB_REST = -42;

/** Three joints after a base point: an in-plane heading, then curls that add up towards the palm side. */
function chain(points, baseIndex, start, headingDeg, lengths, finger) {
  const h = headingDeg * D2R;
  const inPlane = [Math.sin(h), Math.cos(h), 0];
  let p = start.slice();
  let bend = 0;
  for (let s = 0; s < 3; s++) {
    bend += (finger.c[s] || 0) * D2R;
    const d = [inPlane[0] * Math.cos(bend), inPlane[1] * Math.cos(bend), -Math.sin(bend)];
    p = [p[0] + d[0] * lengths[s], p[1] + d[1] * lengths[s], p[2] + d[2] * lengths[s]];
    points[baseIndex + 1 + s] = p;
  }
}

/** Rotation about an axis, as a 3x3 matrix (the same numbers as Unity's Quaternion.AngleAxis). */
function axisAngle(axis, deg) {
  const a = deg * D2R, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const [x, y, z] = axis;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}
const mul = (A, B) => A.map((row) => [0, 1, 2].map((j) => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j]));
const apply = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);

/** One hand pose to its 21 landmarks in 3D pose space; the game's shadow is their x and y. */
export function solve(pose) {
  const pts = new Array(21);
  pts[0] = [0, 0, 0];
  pts[1] = THUMB_BASE.slice();
  const thumb = pose.Thumb || { c: [0, 0, 0], s: 0 };
  chain(pts, 1, THUMB_BASE, THUMB_REST + (thumb.s || 0) + (pose.ThumbAcross || 0), THUMB_LENGTHS, thumb);
  ['Index', 'Middle', 'Ring', 'Pinky'].forEach((name, f) => {
    const finger = pose[name] || { c: [0, 0, 0], s: 0 };
    const b = 5 + f * 4;
    pts[b] = FINGER_BASES[f].slice();
    chain(pts, b, FINGER_BASES[f], FINGER_FAN[f] + (finger.s || 0), FINGER_LENGTHS[f], finger);
  });
  const R = mul(mul(axisAngle([0, 0, 1], pose.Roll || 0), axisAngle([0, 1, 0], pose.Yaw || 0)), axisAngle([1, 0, 0], pose.Pitch || 0));
  const scale = pose.Scale ?? 1;
  const off = pose.Offset || [0, 0];
  return pts.map((p) => {
    const q = apply(R, p).map((v) => v * scale);
    if (pose.Mirror) q[0] = -q[0];
    return [q[0] + off[0], q[1] + off[1], q[2]];
  });
}

/** Every hand of a puppet, solved. */
export const solvePuppet = (puppet) => puppet.Hands.map(solve);

/* --------------------------------------------------- the 2D silhouette --- */

export const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
export const FINGER_RADIUS = [0.155, 0.12, 0.125, 0.12, 0.1];
export const TIP_TAPER = 0.8;
const PALM_OUTLINE = [0, 1, 2, 5, 9, 13, 17];

/** A tapered capsule from a (radius ra) to b (radius rb), filled. */
function capsule(g, a, b, ra, rb, alpha = 1, alphaB = 1) {
  const steps = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / Math.max(0.5, Math.min(ra, rb) * 0.25)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    g.globalAlpha = alpha + (alphaB - alpha) * t;
    g.beginPath();
    g.arc(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.max(0.01, ra + (rb - ra) * t), 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
}

/** Draws hands (in canvas pixels, y down) as the game draws its shadow: palm, fingers, a forearm that fades. */
export function drawHand(g, pts, forearm = true) {
  const palm = Math.hypot(pts[0][0] - pts[9][0], pts[0][1] - pts[9][1]);
  if (palm < 2) return;
  g.beginPath();
  PALM_OUTLINE.forEach((i, n) => (n ? g.lineTo(pts[i][0], pts[i][1]) : g.moveTo(pts[i][0], pts[i][1])));
  g.closePath();
  g.fill();
  const knuckles = [(pts[5][0] + pts[17][0]) / 2, (pts[5][1] + pts[17][1]) / 2];
  capsule(g, pts[0], knuckles, palm * 0.2, palm * 0.17);
  PALM_OUTLINE.forEach((i, n) => capsule(g, pts[i], pts[PALM_OUTLINE[(n + 1) % PALM_OUTLINE.length]], palm * 0.1, palm * 0.1));
  FINGERS.forEach((chainIdx, f) => {
    const r = FINGER_RADIUS[f] * palm;
    for (let s = 0; s < 3; s++) {
      capsule(g, pts[chainIdx[s]], pts[chainIdx[s + 1]], r + (r * TIP_TAPER - r) * (s / 3), r + (r * TIP_TAPER - r) * ((s + 1) / 3));
    }
  });
  if (forearm) {
    const along = [pts[0][0] - pts[9][0], pts[0][1] - pts[9][1]].map((v) => v / palm);
    const elbow = [pts[0][0] + along[0] * palm * 1.6, pts[0][1] + along[1] * palm * 1.6];
    capsule(g, pts[0], elbow, palm * 0.34, palm * 0.42, 1, 0);
  }
}

/** A puppet's shadow fitted into a w x h canvas: returns the canvas. */
export function silhouetteCanvas(puppet, w, h, colour = '#000', fill = 0.8) {
  const hands = solvePuppet(puppet);
  const all = hands.flat();
  const xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
  const palm = Math.hypot(hands[0][0][0] - hands[0][9][0], hands[0][0][1] - hands[0][9][1]);
  const extent = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) + 0.3 * palm;
  const scale = (Math.min(w, h) * fill) / extent;
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = colour;
  for (const hand of hands) drawHand(g, hand.map((p) => [(p[0] - cx) * scale + w / 2, h / 2 - (p[1] - cy) * scale]));
  return c;
}
