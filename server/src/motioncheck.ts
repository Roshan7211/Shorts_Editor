import { discoverMotions } from './render3d/plan.js';
const m = discoverMotions();
const slots = ['idle', 'talking', 'listening', 'happy', 'excited', 'annoyed', 'surprised', 'confused', 'smug', 'sad'];
console.log('\n  emotion slot -> clip\n');
for (const s of slots) {
  const v = m[s];
  console.log(`  ${s.padEnd(11)} ${v ? decodeURIComponent(v.split('/').pop()!) : '(none — falls back)'}`);
}
console.log(`\n  ${Object.keys(m).length} entries total\n`);
