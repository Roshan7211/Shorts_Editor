/*
 * What is said in "The seeds in the attic": a true story told as a story, not news (Roshan, 11 Nov 2026: start in
 * the attic so the viewer wonders what happened; no names, no year, like the Story Island reference).
 *
 * Checked 2026-11-11 (Smithsonian Magazine, Nov 2026 issue; Mental Floss, 28 Oct 2026; Kottke, Oct 2026):
 * - A grain farmer near Parma, northern Italy, cleaning his attic in the early 1990s, found an old sack of seeds he
 *   couldn't identify; he believed his great-grandfather, who founded the farm in 1915, had left them.
 * - The seeds looked withered and dried out; he doubted they could sprout and tossed them onto a manure pile.
 * - They sprouted: the plant grew much taller than any wheat he knew, with seven ears on a stem instead of one.
 * - He couldn't find it in any book; reading the Bible at church he came to Pharaoh's dream in Genesis (41:5:
 *   seven ears of grain on one stalk).
 * - A University of Parma study identified it as Triticum turgidum, poulard wheat, which originated in today's
 *   Turkey, Egypt and nearby. It tolerates drought better than commercial wheat and reportedly needs no fertiliser
 *   or pesticides.
 * - He bakes bread with it (with an elderly local baker); the original grains are kept under glass in his kitchen.
 * Not said, because not sourced: how long it took to grow, its height in metres, his age at the time.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['A farmer was clearing out the junk in his attic,', 'when he found an old sack,', 'full of seeds he\'d never seen before.'],
  ['Tiny, shrivelled seeds.', 'Probably left by his great-grandfather, who started this farm in northern Italy,', 'but they looked completely dead.'],
  ['So he did what you do with rubbish on a farm.', 'He carried them outside,', 'and tossed them onto the manure pile.'],
  ['But then, something started growing out of that pile.', 'Green shoots, then stalks,', 'and they kept on climbing, taller than any wheat he had ever seen.'],
  ['Then the stalks grew ears.', 'Normal wheat grows one ear on each stalk.', 'This grew seven.'],
  ['He searched every farming book he could find,', 'and nobody knew what it was.'],
  ['Then one day, reading the Bible at church,', 'he turned to Pharaoh\'s dream in Genesis,', 'and there it was. Seven ears of grain, growing on one stalk.'],
  ['This really happened.', 'It was an ancient wheat, from Egypt and the lands around it.'],
  ['It survives drought far better than modern wheat,', 'and it needs no fertiliser at all.'],
  ['Today, he bakes bread with it.', 'And the very first seeds from that old sack sit under glass in his kitchen.'],
  ['Would you eat bread that started life on a pile of poo? Tell me in the comments.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
