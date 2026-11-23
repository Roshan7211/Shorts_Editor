/*
 * What is said in "This hill lasted 2 days", the Marble Arch Mound (Roshan, 9 Nov 2026: a story like our first hit,
 * the Wobbly Bridge, with visuals like it). Written in the Wobbly Bridge's rhythm: the ending first as the hook, short
 * spoken phrases, a comic simile, a sign-off line; read by the lively narrator. About 40 s.
 *
 * Checked 2026-11-06/09 (Wikipedia "Marble Arch Mound"; Time Out, 28 Jul and 13 Aug 2021; Yahoo News, Jan 2022):
 * - Opened 26 July 2021 beside Marble Arch as a viewing hill; within two days it was shut and ticket holders offered
 *   refunds (the council said parts were not ready). Visitors and reviewers complained of patchy planting, visible
 *   scaffolding, and a view mostly of trees.
 * - Forecast cost £3.3 million; by August 2021 the total (build, running, removal) was £6 million.
 * - It reopened free of charge and stayed open until 9 January 2022, then was dismantled.
 * - The press called it London's worst attraction. No council member is named.
 * No years said.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['This hill', 'lasted', 'two days!'],
  ['London built a brand new hill,', 'right next to Marble Arch.'],
  ['The idea?', 'Climb to the top,', 'and see amazing views of the city.'],
  ['It opened,', 'people climbed all the way up,', 'and saw', 'the tops of some trees.'],
  ['The grass was patchy,', 'and you could see the scaffolding', 'holding it all up.'],
  ['So after two days,', 'London closed the hill,', 'and gave everyone their money back.'],
  ['It was meant to cost', 'about three million pounds.', 'It ended up at six!'],
  ['They opened it again,', 'for free,', 'and the papers still called it', 'London\'s worst attraction.'],
  ['Six months later,', 'they took the whole hill apart.'],
  ['And somewhere,', 'the Wobbly Bridge', 'is laughing.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
