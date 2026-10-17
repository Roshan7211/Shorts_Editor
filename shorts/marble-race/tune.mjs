/*
 * Chooses the race for scene.js: `node shorts/marble-race/tune.mjs [races]`.
 * Runs many races from different seeds and prints the best, to set as SEED in
 * scene.js. Best means nobody jams, all six finish, the lead changes hands
 * often, and the first two cross the line close together.
 */
import { MARBLES, race } from './course.js';

const races = Number(process.argv[2] || 300);
const started = Date.now();
const kept = [];
let jammed = 0, unfinished = 0;
const where = {};
for (let seed = 1; seed <= races; seed++) {
  const r = race(seed);
  if (r.stuck) { jammed++; where[`${r.stuck.x.toFixed(0)},${r.stuck.y.toFixed(0)}`] = (where[`${r.stuck.x.toFixed(0)},${r.stuck.y.toFixed(0)}`] || 0) + 1; continue; }
  if (r.placed.length < MARBLES.length) { unfinished++; continue; }
  const [first, second] = r.placed, last = r.placed[r.placed.length - 1];
  const gap = r.finish[second] - r.finish[first];
  kept.push({ seed, win: r.finish[first], gap, all: r.finish[last], changes: r.leadChanges, winner: MARBLES[first].name, score: Math.min(r.leadChanges, 12) * 0.5 - gap * 14 - Math.abs(r.finish[first] - 15.5) * 0.5 - (r.finish[last] - r.finish[first]) * 0.8 });
}
kept.sort((a, b) => b.score - a.score);
console.log(`${races} races in ${Math.round((Date.now() - started) / 1000)}s: ${jammed} jammed, ${unfinished} unfinished, ${kept.length} good.`);
if (jammed) console.log('jammed at:', JSON.stringify(where));
const wins = {};
for (const k of kept) wins[k.winner] = (wins[k.winner] || 0) + 1;
console.log('winners:', JSON.stringify(wins));
if (kept.length) console.log(`winning time: ${Math.min(...kept.map((k) => k.win)).toFixed(1)}-${Math.max(...kept.map((k) => k.win)).toFixed(1)}s`);
for (const k of kept.slice(0, 6)) console.log(`seed ${k.seed}: ${k.winner} wins at ${k.win.toFixed(2)}s by ${k.gap.toFixed(2)}s, last home ${k.all.toFixed(2)}s, lead changed ${k.changes} times`);
