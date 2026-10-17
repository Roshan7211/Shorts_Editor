/*
 * The course the dice fall down, and one die's fall down it (cannon-es).
 * No picture here: scene.js draws it, and tune.mjs runs it in Node to choose
 * the throw.
 */
import * as CANNON from 'cannon-es';

const TAU = Math.PI * 2;
export const BEAT = 0.6;
export const SIZE = 0.72;
const GRAVITY = 22;

export const FLIGHTS = 4, PER_FLIGHT = 5, RUN = 1.08, DROP = 0.42, TILT = 0.25;
// BETWEEN leaves a die room to turn over under the end of the flight above: less, and it wedges there.
const WALL_X = 3.3, TOP = 6.4, BETWEEN = 1.75;
export const steps = [], bumpers = [];
for (let f = 0; f < FLIGHTS; f++) {
  const dir = f % 2 ? -1 : 1;
  const top = TOP - f * ((PER_FLIGHT - 1) * DROP + BETWEEN);
  for (let i = 0; i < PER_FLIGHT; i++) {
    steps.push({ n: steps.length, x: -dir * WALL_X + dir * (i + 0.5) * RUN, y: top - i * DROP, w: RUN * 1.03, h: 0.26, tilt: -dir * TILT, dir });
  }
  // Where a flight ends, a pad turns the die back over the next one.
  bumpers.push({ x: dir * (WALL_X + 0.15), y: top - (PER_FLIGHT - 1) * DROP + 0.2, w: 0.3, h: 2.9 });
}
const SPAWN = { x: -WALL_X + 0.55, y: 9.6 }, EXIT_Y = -9.8;

/** A throw: how a die leaves the top. `rand` is a 0..1 generator. */
export const throwOf = (rand) => ({ vx: 0.2 + rand() * 0.9, spin: [(rand() - 0.5) * 7, (rand() - 0.5) * 7, -(1.5 + rand() * 5)], turn: [rand() * TAU, rand() * TAU, rand() * TAU] });

/** One die down the course from a throw. Returns its path at 120 frames a second and what it struck; `stalled`, with where, if it never reached the bottom. */
export function fall(thrown) {
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -GRAVITY, 0) });
  world.defaultContactMaterial.friction = 0.16;
  world.defaultContactMaterial.restitution = 0.42;
  const fixed = (o, tag) => {
    const b = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Box(new CANNON.Vec3(o.w / 2, o.h / 2, 1)) });
    b.position.set(o.x, o.y, 0);
    b.quaternion.setFromAxisAngle(new CANNON.Vec3(0, 0, 1), o.tilt || 0);
    b.tag = tag;
    world.addBody(b);
  };
  steps.forEach((s) => fixed(s, s.n));
  bumpers.forEach((b) => fixed(b, -1));
  const die = new CANNON.Body({ mass: 1, shape: new CANNON.Box(new CANNON.Vec3(SIZE / 2, SIZE / 2, SIZE / 2)), linearDamping: 0.02, angularDamping: 0.04 });
  // The die stays in the plane of the stairs, and is free to turn any way it likes.
  die.linearFactor.set(1, 1, 0);
  die.position.set(SPAWN.x, SPAWN.y, 0);
  die.velocity.set(thrown.vx, -1.5, 0);
  die.angularVelocity.set(...thrown.spin);
  die.quaternion.setFromEuler(...thrown.turn);
  world.addBody(die);
  let time = 0;
  const hits = [];
  die.addEventListener('collide', (e) => hits.push({ tau: time, step: e.body.tag, v: Math.abs(e.contact.getImpactVelocityAlongNormal()), x: die.position.x }));
  const path = [];
  for (let i = 0; i < 240 * 12; i++) {
    if (i % 2 === 0) path.push(die.position.x, die.position.y, die.quaternion.x, die.quaternion.y, die.quaternion.z, die.quaternion.w);
    world.step(1 / 240);
    time += 1 / 240;
    if (die.position.y < EXIT_Y) return { path, hits, length: time };
  }
  return { stalled: true, x: die.position.x, y: die.position.y, hits };
}

/** The nearest a die on this path comes to the one a beat ahead of it. */
export function clearance(path) {
  const shift = Math.round(BEAT * 120), n = path.length / 6;
  let least = Infinity;
  for (let i = 0; i + shift < n; i++) least = Math.min(least, Math.hypot(path[i * 6] - path[(i + shift) * 6], path[i * 6 + 1] - path[(i + shift) * 6 + 1]));
  return least;
}

/** How many of the steps a fall strikes: one that skips some leaves holes in the tune. */
export const played = (hits) => new Set(hits.filter((h) => h.step >= 0 && h.v > 0.5).map((h) => h.step)).size;
