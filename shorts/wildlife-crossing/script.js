/*
 * "A bridge for animals, over ten lanes of motorway" (Los Angeles, opened 2 Dec 2026; story from the 6 Dec 2026 feeds).
 * Facts, each in 2+ sources (BBC clip 3 Dec; Fox LA; LAist; PetaPixel; WDBO; KTLA):
 * - The Wallis Annenberg Wildlife Crossing opened over the 101 freeway at Agoura Hills, near Los Angeles; billed as the world's largest.
 * - It crosses ten lanes of traffic. Work began on Earth Day 2022, about four years; record rain delayed it.
 * - State commitment began at $54m; reported total about $114m (outlets differ, so "about"). ($1 = £0.77: £42m -> about £88m.)
 * - Before the opening, trail cameras caught coyotes exploring it (LAist, WDBO).
 * Not used (single source / disputed): span length, exact final cost, any named animal. No years spoken.
 * Every line changes something on screen: the deer is turned back; the bridge builds; day counter + rain; price counter; soil and planting; night camera.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Ten lanes of cars,', 'and one very nervous deer.'],
  ['This freeway in Los Angeles', 'had split their home in two.'],
  ['So they built a bridge.', 'For animals only.'],
  ['Work began four years ago.', 'Then the record rain came.'],
  ['The price started near forty-two million pounds.', 'It ended close to ninety.'],
  ['Real soil went on top,', 'then trees and wild plants.'],
  ['It stretches over ten lanes of traffic,', 'the biggest of its kind in the world.'],
  ['Before the ribbon was even cut,', 'the first visitors showed up.'],
  ['Coyotes, caught on a night camera,', 'sniffing their way across.'],
  ['Nobody had told them', 'it was open.'],
  ['Now the cars rush underneath,', 'and the animals walk over the top.'],
  ['Same road.', 'Two different worlds.'],
  ['Would you pay ninety million', 'for a bridge for animals? Tell me below.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Worth £90 million? 🦌💬' };

export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
