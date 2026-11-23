/*
 * What is said in "22,000 cars a day. Now zero.": Hammersmith Bridge, London. ONE story: what happened (cracks, then
 * closed), why it is still closed (the bill and nobody agreeing who pays), how it stands (may never reopen to cars).
 * Roshan, 21 Nov 2026: build the researched story with realistic, strong visuals. No names, no years.
 *
 * Checked 2026-11-21 (Richmond Council "Hammersmith Bridge to be fully closed from today"; H&F Council bridge pages;
 * The Londoner; ITV London 1 Jul 2026; Highways Magazine £300m report; New Civil Engineer Jan 2024; West London
 * Times; LBC):
 * - Closed to vehicles in April 2019 after cracks / micro-fractures were found in its Victorian cast-iron pedestals.
 * - 13 Aug 2020: closed to everyone, the council citing a risk of catastrophic collapse. Walkers and cyclists have
 *   since been let back on; cars and buses still cannot cross.
 * - It once carried more than 22,000 vehicles a day.
 * - Cost of the repair: first estimate on closure "in excess of £40m" (2019-20); £141m for stabilisation, strengthening
 *   and restoration (H&F cabinet report, 2021, citing TfL); about £250m (council site, Jan 2024); a 2026 council report
 *   puts full restoration at about £300m, "effectively building a new bridge".
 * - The 2021 funding deal split the cost three ways: Hammersmith & Fulham Council, Transport for London and the
 *   Department for Transport. The council says it cannot pay its third without a toll.
 * - Over £50m (some reports nearly £60m) already spent since the closure.
 * - 1 Jul 2026 (ITV): the bridge may never reopen to cars because of a lack of money for repairs.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Twenty-two thousand cars', 'used to cross Hammersmith Bridge', 'every day.'],
  ['Now,', 'it has none.'],
  ['It started with tiny cracks,', 'inside its old iron feet.'],
  ['So the council shut it to cars.'],
  ['Then they shut it to everyone,', 'in case it collapsed.'],
  ['At first,', 'fixing it was said to cost', 'over forty million pounds.'],
  ['Then it grew to a hundred and forty million,', 'then two hundred and fifty,', 'and now, three hundred.'],
  ['And nobody agrees', 'who should pay.'],
  ['The council, London\'s transport, and the government,', 'were meant to split it three ways.'],
  ['But the council says it can\'t afford its share,', 'without charging a toll.'],
  ['Over fifty million pounds is already spent,', 'and cars still can\'t cross.'],
  ['Now, it may never reopen', 'to traffic,', 'because there is no money.'],
  ['Only walkers and cyclists', 'can use it.'],
  ['Would you pay a toll', 'to save it?', 'Tell me in the comments.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Pay a toll? 💷💬' };

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
