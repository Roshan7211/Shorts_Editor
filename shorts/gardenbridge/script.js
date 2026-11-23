/*
 * What is said in "This bridge cost £53 million… and it doesn't exist", the Garden Bridge (Roshan, 10 Nov 2026: a story
 * like our first hit, the Wobbly Bridge, in its toy-London look). The Wobbly Bridge's rhythm: the ending first as the
 * hook, short phrases, a comic rule of three, a call-back sign-off. Lively narrator. About 50 s (Roshan, 10 Nov: at least 50 s).
 *
 * Checked 2026-11-10 (Public Finance; The Construction Index, 15 Aug 2017 and the full-cost report; Time Out; Wikipedia
 * and Designing Buildings "Garden Bridge"; Dezeen and ITV on the rules):
 * - A planned garden footbridge over the Thames between Temple and the South Bank, planted with about 270 trees.
 * - Cycling was to be banned on it; groups of eight or more would have had to ask in advance to cross (a draft rule
 *   the Trust later softened). The planning rules also banned kites, playing instruments, giving speeches; staff could
 *   confiscate and destroy banned items; visitors' phone signals were to be tracked; it was to open 18 hours a day
 *   (shut midnight to 6 am). (Building, Wired, Cycling Weekly, Designing Buildings, 2015-16.)
 * - The price: about £60m at first; the Trust's revised £185m; over £200m by the April 2017 review, which said cut
 *   the losses. It needed a guarantee for about £3m a year upkeep that the city refused to sign; two big donors pulled
 *   out (Dezeen; CIHT; Construction Index).
 * - Scrapped in August 2017 after years of planning; about £53 million spent in total (£43m of it public money); no
 *   concrete was poured and no metalwork made.
 * "London planned" stands for the project as a whole (backed by the city's transport body); no one is named.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['This bridge cost fifty-three million pounds,', 'and it doesn\'t exist!'],
  ['London planned a brand new bridge across the Thames,', 'covered in a garden.'],
  ['Two hundred and seventy trees!', 'Flowers, paths,', 'the lot.'],
  ['But then came the rules.', 'No cycling.', 'No kites.', 'No musical instruments.', 'No speeches.'],
  ['Fly a kite anyway,', 'and staff could take it', 'and destroy it!'],
  ['Groups of eight or more', 'would need permission.', 'Your phone would be tracked as you crossed.', 'And it shut every night at midnight!'],
  ['There were drawings.', 'Models.', 'Meetings.', 'Lots of meetings.'],
  ['And the price kept growing.', 'Sixty million…', 'a hundred and eighty-five million…', 'over two hundred million!'],
  ['Just looking after it would cost three million pounds a year,', 'and no one would promise to pay.'],
  ['Two big donors pulled out.', 'Then, after years of planning,', 'it was cancelled.'],
  ['Fifty-three million pounds spent.', 'Not one brick.', 'Not one bolt.'],
  ['And somewhere,', 'the Wobbly Bridge', 'feels a lot better about itself.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
