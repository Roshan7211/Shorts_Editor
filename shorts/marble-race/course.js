/*
 * The marble race: its course, and the race itself.
 *
 * The course hangs on a wall and is read from the side, so it is solved in
 * two dimensions: marbles are circles, everything they touch is a rod (a
 * ramp, a rail, an arm of the spinner) or a round peg. No picture here:
 * scene.js draws what `race` returns, and tune.mjs runs many races in Node to
 * choose the one worth filming.
 */

export const MARBLES = [
  { name: 'RED', colour: '#ff3f56' },
  { name: 'ORANGE', colour: '#ff8f1f' },
  { name: 'YELLOW', colour: '#ffd21f' },
  { name: 'GREEN', colour: '#2fc765' },
  { name: 'BLUE', colour: '#2f8fff' },
  { name: 'PURPLE', colour: '#a05cff' },
];
export const RADIUS = 0.3;
export const HZ = 60, SECONDS = 26;
export const GATE_OPENS = 0.8, FINISH_Y = -26.4;
const SUB = 8, GRAVITY = 12;

const WALL = 3.42;
/** A revolving door: four arms turning in a round chamber. Marbles drop in at the top and are carried round to the way out at the bottom. */
export const SPINNER = { x: 0, y: -19.2, arm: 1.6, speed: -2.3, rad: 0.11, chamber: 2.05 };
/** Everything fixed that a marble can touch: rods from a to b, `rad` thick, and pegs (a rod of no length). */
export const pieces = [];
const rod = (kind, ax, ay, bx, by, rad, bounce) => pieces.push({ kind, ax, ay, bx, by, rad, bounce });
rod('rail', -WALL, 2.2, -WALL, -27.4, 0.1, 0.4);
rod('rail', WALL, 2.2, WALL, -27.4, 0.1, 0.4);
// A field of pegs straight under the start: all six fall into it together, and it shuffles them.
for (let row = 0; row < 7; row++) {
  // No peg stands nearer a rail than a marble and a half: nearer, and a marble wedges between the two.
  const xs = row % 2 ? [-1.65, -0.55, 0.55, 1.65] : [-2.2, -1.1, 0, 1.1, 2.2];
  for (const x of xs) rod('peg', x, -1.5 - row * 1.1, x, -1.5 - row * 1.1, 0.16, 0.55);
}
// Three ramps that send them back and forth.
rod('ramp', -WALL, -9.2, 1.5, -10.6, 0.12, 0.3);
rod('ramp', WALL, -12.1, -2.2, -13.1, 0.12, 0.3);
rod('ramp', -WALL, -14.6, 2.0, -15.5, 0.12, 0.3);
// A funnel into the revolving door, and the door's chamber: a ring of short rods, open at the top and the bottom.
rod('ramp', -WALL, -16.6, -1.15, -17.5, 0.12, 0.3);
rod('ramp', WALL, -16.6, 1.15, -17.5, 0.12, 0.3);
for (const [from, to] of [[125, 245], [295, 415]]) {
  for (let a = from; a < to; a += 10) {
    const p = (deg) => [SPINNER.x + Math.cos((deg * Math.PI) / 180) * SPINNER.chamber, SPINNER.y + Math.sin((deg * Math.PI) / 180) * SPINNER.chamber];
    rod('chamber', ...p(a), ...p(a + 10), 0.1, 0.3);
  }
}
// Two last ramps, the line, and a tray that catches them in the order they came.
rod('ramp', -WALL, -22.2, 2.2, -23.2, 0.12, 0.3);
rod('ramp', WALL, -24.5, -1.0, -25.3, 0.12, 0.3);
rod('tray', -WALL, -27.4, 0, -28.7, 0.12, 0.2);
rod('tray', WALL, -27.4, 0, -28.7, 0.12, 0.2);
/** The trapdoor they stand on until GATE_OPENS. */
export const GATE = { kind: 'gate', ax: -WALL, ay: 0, bx: WALL, by: 0, rad: 0.09, bounce: 0.2 };

const rng = (seed) => { let s = (seed >>> 0) || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
/** A generator for a race, run in a little first: small seeds start an LCG off on nearly the same numbers. */
const rngFor = (seed) => { const r = rng(seed * 7919 + 104729); for (let i = 0; i < 8; i++) r(); return r; };

/**
 * One race. `seed` decides who stands where on the trapdoor, and by a hair's breadth how.
 * Returns the track of every marble at HZ frames a second (x, y, turn), what was struck
 * and how hard (for the sound), and the result: who crossed the line when.
 */
export function race(seed) {
  const rand = rngFor(seed);
  const n = MARBLES.length;
  const order = MARBLES.map((_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const x = new Float64Array(n), y = new Float64Array(n), vx = new Float64Array(n), vy = new Float64Array(n), turn = new Float64Array(n), spin = new Float64Array(n);
  order.forEach((m, slot) => {
    x[m] = -2.75 + slot * 1.1 + (rand() - 0.5) * 0.08;
    y[m] = GATE.rad + RADIUS + 0.01;
  });
  const frames = SECONDS * HZ;
  const track = new Float32Array(frames * n * 3);
  const hits = [], finish = new Array(n).fill(null), still = new Float64Array(n), rolling = new Float32Array(frames);
  let stuck = null, leader = -1, leadChanges = 0;
  const dt = 1 / (HZ * SUB);

  /** Marble i against a rod, which may be moving: (ux, uy) is the rod's velocity where they touch. */
  const touch = (i, p, ax, ay, bx, by, t, speedAt) => {
    const ex = bx - ax, ey = by - ay, len2 = ex * ex + ey * ey;
    const k = len2 ? Math.min(1, Math.max(0, ((x[i] - ax) * ex + (y[i] - ay) * ey) / len2)) : 0;
    const cx = ax + ex * k, cy = ay + ey * k;
    const dx = x[i] - cx, dy = y[i] - cy, reach = RADIUS + p.rad;
    const d2 = dx * dx + dy * dy;
    if (d2 >= reach * reach || d2 === 0) return false;
    const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
    x[i] += nx * (reach - d);
    y[i] += ny * (reach - d);
    const [ux, uy] = speedAt ? speedAt(cx, cy) : [0, 0];
    const rx = vx[i] - ux, ry = vy[i] - uy, vn = rx * nx + ry * ny;
    if (vn < 0) {
      vx[i] -= (1 + p.bounce) * vn * nx;
      vy[i] -= (1 + p.bounce) * vn * ny;
      if (vn < -1.1) hits.push({ t, kind: p.kind, v: -vn, x: x[i], y: y[i], m: i });
    }
    // Rolling: the marble turns with the surface it is on, and loses a little to it.
    const tx = -ny, ty = nx, along = (vx[i] - ux) * tx + (vy[i] - uy) * ty;
    vx[i] -= along * tx * 0.35 * dt;
    vy[i] -= along * ty * 0.35 * dt;
    spin[i] = -along / RADIUS;
    return true;
  };

  for (let f = 0; f < frames; f++) {
    let onRamp = 0;
    for (let i = 0; i < n; i++) track.set([x[i], y[i], turn[i]], (f * n + i) * 3);
    for (let s = 0; s < SUB; s++) {
      const t = f / HZ + s * dt;
      const a = SPINNER.speed * t, ca = Math.cos(a), sa = Math.sin(a);
      for (let i = 0; i < n; i++) {
        vy[i] -= GRAVITY * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        turn[i] += spin[i] * dt;
        let resting = false;
        for (const p of pieces) if (touch(i, p, p.ax, p.ay, p.bx, p.by, t) && p.kind === 'ramp') resting = true;
        if (t < GATE_OPENS) touch(i, GATE, GATE.ax, GATE.ay, GATE.bx, GATE.by, t);
        // The spinner: two arms crossed, turning; each point of an arm moves round the hub.
        const round = (cx, cy) => [-SPINNER.speed * (cy - SPINNER.y), SPINNER.speed * (cx - SPINNER.x)];
        for (const [px, py] of [[ca, sa], [-sa, ca]]) {
          touch(i, { kind: 'spinner', rad: SPINNER.rad, bounce: 0.45 }, SPINNER.x - px * SPINNER.arm, SPINNER.y - py * SPINNER.arm, SPINNER.x + px * SPINNER.arm, SPINNER.y + py * SPINNER.arm, t, round);
        }
        if (resting && s === 0 && Math.hypot(vx[i], vy[i]) > 0.8) onRamp++;
        if (finish[i] === null && y[i] < FINISH_Y) finish[i] = t;
      }
      // Marble against marble.
      for (let i = 0; i < n; i++) {
        for (let j = i + 1; j < n; j++) {
          const dx = x[j] - x[i], dy = y[j] - y[i], d2 = dx * dx + dy * dy;
          if (d2 >= 4 * RADIUS * RADIUS || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, push = (2 * RADIUS - d) / 2;
          x[i] -= nx * push; y[i] -= ny * push; x[j] += nx * push; y[j] += ny * push;
          const closing = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
          if (closing > 0) {
            const k = closing * 0.9;
            vx[i] -= k * nx; vy[i] -= k * ny; vx[j] += k * nx; vy[j] += k * ny;
            if (closing > 1.4) hits.push({ t, kind: 'marble', v: closing, x: x[i], y: y[i], m: i });
          }
        }
      }
    }
    rolling[f] = onRamp / n;
    const t = f / HZ;
    // A marble that stops before the line has jammed: this race is no good.
    for (let i = 0; i < n; i++) {
      still[i] = finish[i] === null && t > GATE_OPENS + 0.5 && Math.hypot(vx[i], vy[i]) < 0.12 ? still[i] + 1 / HZ : 0;
      if (still[i] > 1.2 && !stuck) stuck = { x: x[i], y: y[i], t };
    }
    if (t > GATE_OPENS && f % 6 === 0 && finish.every((v) => v === null)) {
      let low = 0;
      for (let i = 1; i < n; i++) if (y[i] < y[low]) low = i;
      if (low !== leader) { leader = low; leadChanges++; }
    }
  }
  const placed = MARBLES.map((_, i) => i).filter((i) => finish[i] !== null).sort((a, b) => finish[a] - finish[b]);
  return { track, hits, rolling, finish, placed, stuck, leadChanges, frames, order };
}
