import { loadScriptFile } from './providers/llm/fromFile.js';
import { getCast } from './settings.js';
const file = process.argv[2] ?? 'tagtest.txt';
const { script } = loadScriptFile(file, getCast());
const cast = getCast();
const name = (id: string) => cast.members.find((m) => m.id === id)?.name ?? 'Narrator';
console.log('\nTITLE:', script.title, `(${script.scenes.length} lines)\n`);
console.log('  emotion    camera       animation              line');
for (const s of script.scenes) {
  console.log(
    `  ${s.emotion.padEnd(10)} ${(s.camera ?? '—').padEnd(12)} ${(s.animation ?? '—').padEnd(22)} ${name(s.speakerId)}: ${s.narration.slice(0, 40)}`,
  );
}
