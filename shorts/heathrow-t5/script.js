/*
 * What is said in "£4.3 billion. It broke on day one.": Heathrow Terminal 5, London. ONE story: what happened (the baggage
 * system failed on opening day), why (a rush: testing and staff training squeezed, owner and airline not talking), how it
 * ended (a Commons report called it a national embarrassment; it was fixed and now works). Roshan, 22 Nov 2026.
 *
 * Checked 2026-11-22 (Register 27 Mar 2008 + 3 Nov 2008; Business Traveller 28 Mar 2008; Commons Transport Committee 12th
 * report 2007-08 as quoted by Building, Travel Weekly, TravelMole, Business Traveller; the report page itself blocked
 * automated fetches, so its wording is taken from those quotes):
 * - Opened 27 March 2008; cost £4.3bn (committee: on time and on budget as a building).
 * - Baggage system failed on day one; check-in was suspended at one point; some flights left with hand baggage only.
 * - BA cancelled 34 flights on day one and 34 the next day.
 * - Willie Walsh (BA) told MPs the late build meant baggage testing and staff familiarisation were compromised.
 * - BAA said the system was tested for six months, 20 times fully loaded; "may have been that the baggage we were testing
 *   was too uniform". So never say "never tested".
 * - Committee: "national embarrassment", "serious failings on the part of both BAA and British Airways".
 * NOT used because sources differ: bag counts (several thousand to 28,000), 500 flights, £16m.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Heathrow Terminal Five', 'cost four point three billion pounds.'],
  ['On its very first day,', 'it broke.'],
  ['It was meant to be', 'the smoothest airport in Britain.'],
  ['But the building was finished late,', 'so there was less time to test it.'],
  ['Staff had barely learned', 'how the new baggage system worked.'],
  ['Then the doors opened,', 'and the bags started to jam.'],
  ['Suitcases piled up,', 'and check-in had to stop.'],
  ['Some planes took off', 'with only hand luggage on board.'],
  ['British Airways cancelled thirty-four flights,', 'then thirty-four more, the next day.'],
  ['Later, MPs called it', 'a national embarrassment.'],
  ['They blamed the airport owner,', 'and the airline, both.'],
  ['It was fixed in the end,', 'and today, it works fine.'],
  ['The lesson?', 'Test it with real people, first.'],
  ['Have you ever lost a bag', 'on holiday?', 'Tell me in the comments.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Lost a bag? 🧳💬' };

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
