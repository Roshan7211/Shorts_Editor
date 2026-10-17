/*
 * Chooses the throw for scene.js: `node shorts/dice-stairs/tune.mjs [tries]`.
 * Runs the fall many times from different throws and prints the best, to paste
 * into scene.js as THROW. Best means every step struck, the dice a beat apart
 * never touching, and the whole fall taking about eight seconds.
 */
import { clearance, fall, played, steps, throwOf, SIZE } from './course.js';

let seed = 20261013;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const tries = Number(process.argv[2] || 3000);
const started = Date.now();
const kept = [], stuck = [];
let finished = 0;
for (let i = 0; i < tries; i++) {
  const thrown = throwOf(rand);
  const f = fall(thrown);
  if (f.stalled) { stuck.push(`${f.x.toFixed(1)},${f.y.toFixed(1)}`); continue; }
  finished++;
  const clear = clearance(f.path), struck = played(f.hits);
  kept.push({ thrown, length: f.length, clear, struck, score: struck * 2 + Math.min(clear, SIZE * 2.2) * 8 - Math.abs(f.length - 8.5) * 0.6 });
}
kept.sort((a, b) => b.score - a.score);
console.log(`${finished} of ${tries} throws reached the bottom, in ${Math.round((Date.now() - started) / 1000)}s. ${steps.length} steps.`);
const where = {};
for (const s of stuck) where[s] = (where[s] || 0) + 1;
console.log('stalled at:', Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `${k} x${n}`).join('  '));
for (const k of kept.slice(0, 5)) console.log(`struck ${k.struck}  clear ${k.clear.toFixed(2)}  ${k.length.toFixed(2)}s  ${JSON.stringify(k.thrown)}`);
