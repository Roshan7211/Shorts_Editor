import { romanise } from './providers/llm/index.js';

/**
 * Romanise a word list, for callers outside the server process.
 *
 * The editing scripts need Latin-script captions -- every reference Short sets
 * Hinglish in Latin, and the display faces carry no Indic glyphs at all -- but
 * they are Python and the model providers are here. Rather than teach them a
 * second path to an API key, they pipe words in and read a map back.
 *
 *   printf 'शो\nमें\n' | tsx src/romanise-cli.ts
 *   -> {"शो":"show","में":"mein"}
 */

async function main() {
  const stdin = await new Promise<string>((resolve) => {
    let buf = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (d) => (buf += d));
    process.stdin.on('end', () => resolve(buf));
  });

  const words = [...new Set(stdin.split('\n').map((w) => w.trim()).filter(Boolean))];
  if (!words.length) {
    process.stdout.write('{}');
    return;
  }

  const map: Record<string, string> = {};
  // Batched: the list runs to a few hundred entries on a long window, and one
  // oversized request is far more likely to come back truncated than four.
  for (let i = 0; i < words.length; i += 180) {
    const { words: pairs } = await romanise(words.slice(i, i + 180));
    for (const p of pairs ?? []) {
      if (p?.from && p?.to) map[p.from] = p.to;
    }
  }
  process.stdout.write(JSON.stringify(map));
}

main().catch((err) => {
  process.stderr.write(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
