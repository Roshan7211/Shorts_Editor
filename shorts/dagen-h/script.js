/*
 * What is said in the Dagen H Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Line 0 is the hook: it is
 * shown as a headline from the first frame, not as captions.
 *
 * Checked on 2026-10-17 (Wikipedia, "Dagen H"): on Sunday 3 September 1967
 * traffic stopped at 04:50, switched sides and set off at 05:00; in a 1955
 * referendum 83% voted to keep left, and parliament decided to switch anyway
 * in 1963; over 90% of Swedish cars were already left-hand drive; Norway and
 * Finland drove on the right; about 350,000 signs were changed and some 8,000
 * buses rebuilt; a song contest was won by "Keep to the right, Svensson"; the
 * logo went on milk cartons and underwear; crashes fell at first and were back
 * to the old level by 1969. "H" is for "högertrafik", right-hand traffic.
 */
export const SPEAKER = { voice: 'af_bella', speed: 1.06, lang: 'en-us' };

export const LINES = [
  ['Sweden once switched', 'sides of the road,', '*overnight.*'],
  ['Until 1967,', 'Swedes drove', 'on the *left,*', 'even though', 'nine in ten cars', 'had the steering wheel', 'on the *left* too.'],
  ['And next door,', 'Norway and Finland', 'drove on the *right.*'],
  ['So, they held a vote.', 'Eighty-three percent|*83%*', 'said', '*no thanks.*'],
  ['The government', '*did it anyway.*'],
  ['They called it', 'Dahgen Hoh,|*Dagen H,*', 'H for', '*right-hand traffic.*'],
  ['Sweden swapped about', 'three hundred and fifty thousand|*350,000*', 'road signs,', 'rebuilt eight thousand buses,|rebuilt *8,000* buses,', 'held a *song contest*', 'about keeping right,', 'and even printed the logo', 'on *underwear.*'],
  ['Then, at *ten to five*', 'one Sunday morning,', 'every car in Sweden', '*stopped,*', 'crossed over,', 'and waited.'],
  ["At *five o'clock,*", 'off they went,', '*on the right.*'],
  ['Everyone expected', '*chaos.*'],
  ['Instead,', 'crashes *went down,*', 'because everyone was', 'driving *so carefully.*'],
  ['It took about', '*two years*', 'for Swedes', 'to *relax* again.'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
