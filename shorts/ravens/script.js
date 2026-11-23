/*
 * What is said in "The Tower of London sacked a raven", and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown in. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it is spoken. The last line is the
 * question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-28 (Historic UK "Tower Ravens"; Smithsonian; Guide London; Royal Central): legend says that if
 * the ravens leave the Tower, the Tower and the kingdom will fall, and that Charles II ordered ravens always be kept;
 * at least six are kept, seven today (six and a spare); a Yeoman Warder, the Ravenmaster, looks after them and their
 * flight feathers are trimmed. Raven George, enlisted 1975, was posted to the Welsh Mountain Zoo on 13 September
 * 1986 for an unhealthy taste for TV aerials: "Conduct unsatisfactory, service therefore no longer required." Raven
 * Grog left after 21 years and was last seen outside an East End pub (1981). Raven Munin flew to Greenwich and was
 * brought back about a week later by a birdwatcher who caught her in a gym bag. No real person is shown or named.
 *
 * Written for the voice-first sound the two million-view rivals use (28 Oct 2026): silent beats (…) where a joke
 * lands, not sound effects; the last story line trails back into the legend so the video loops.
 */
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['The Tower of London', 'once *sacked a raven…*', 'for wrecking *TV aerials.*'],
  ['There\'s an old legend:', 'if the ravens ever leave the Tower…', 'the Tower will *fall.*', 'And the *kingdom* with it.'],
  ['So, the story goes,', 'the King ordered:', 'always keep *at least six.*'],
  ['Today there are seven.', 'Six…', '*and a spare.*'],
  ['They have their own keeper,', 'the *Ravenmaster.*', 'And their feathers are trimmed,', 'so they can\'t fly far.', '*Mostly.*'],
  ['They\'re even officially *enlisted.*', 'Which means they can also be…', '*sacked.*'],
  ['George kept tearing', 'the *TV aerials*', 'off the rooftops.'],
  ['So he got an official notice:', '"Conduct *unsatisfactory,*', 'service therefore', 'no longer required."'],
  ['And he was posted…', 'to a *zoo in Wales.*'],
  ['Grog did one better.', 'After twenty-one years,|After *21 years,*', 'he just *left.*'],
  ['He was last seen…', '*outside a pub.*'],
  ['And Munin flew all the way', 'to *Greenwich,*', 'until a birdwatcher caught her…', '[chuckle] in a gym bag.|*in a gym bag.*'],
  ['Then brought her *straight back.*', 'Because if the ravens ever leave…'],
  ['Would you have given George a second chance?', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Give George a second chance? 🐦💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
