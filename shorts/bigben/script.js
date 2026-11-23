/*
 * What is said in "Big Ben is cracked, and kept on time with pennies", and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown in: one caption on screen at a time.
 * *Stars* mark the words a caption colours; `said|shown` is for a caption that reads differently from how it is
 * spoken. The last line is the question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-21 (UK Parliament "Big Ben" factsheet and key dates; Cambridge Engineering "Inside Big Ben";
 * The History Press "The recasting of Big Ben"; Londonist; Smithsonian "Big Ben is running fast"):
 * The first great bell for the Palace of Westminster's clock tower was cast in 1856 at Stockton-on-Tees; it cracked
 * while being tested in New Palace Yard in 1857. It was broken up and recast at Whitechapel in April 1858 (a little
 * over 13 tonnes) and hauled up the tower. Big Ben first rang in July 1859; that September it cracked again, struck
 * by a hammer more than twice the specified weight. It was silent for about three to four years; in 1863 it was
 * turned in its frame so the hammer struck a fresh spot, and a lighter hammer fitted. The crack was never repaired
 * and gives the bell its slightly off note. In 1949 a flock of starlings on the minute hand slowed the clock by
 * about four and a half minutes. The clock is regulated with old pre-decimal pennies on the pendulum: adding one
 * makes it gain about two-fifths of a second a day.
 *
 * Line 0 is the hook: the ending first, over the tower.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.0, lang: 'en-gb' };

export const LINES = [
  ['Big Ben is *cracked.*', "And it's kept on time", 'with *old pennies.*'],
  ['Britain cast a *giant bell*', 'for its new clock tower.'],
  ['They tested it in the yard,', 'and it *cracked.*'],
  ['So they melted it down,', 'made a new one,', 'over *thirteen tonnes,*|over *13 tonnes*,', 'and hauled it all the way', '*up the tower.*'],
  ['In July 1859,|In July *1859*,', 'Big Ben *bonged*', 'for the very first time.'],
  ['Two months later,', 'it *cracked again.*'],
  ['The hammer was', '*twice as heavy*', 'as it should have been.'],
  ['So for about *three years,*', 'the most famous clock in Britain', 'had *no bong.*'],
  ['Then someone had an idea.', "Don't fix the crack.", 'Just *turn the bell*', 'and hit it somewhere else,', 'with a *lighter hammer.*'],
  ["It's *still cracked*", 'today.', "That's why its bong", 'sounds *slightly off.*'],
  ['In 1949,|In *1949*,', 'a flock of *starlings*', 'sat on the minute hand', 'and slowed the clock down', 'by *four and a half minutes.*'],
  ['And how do they keep it', 'on time today?', 'With a little pile', 'of *old pennies*', 'on the pendulum.'],
  ['Add one penny,', 'and the clock speeds up', 'by *two-fifths of a second*', 'a day.'],
  ['The most famous clock', 'in the world', '*runs on loose change.*'],
  ['Would you trust a clock that runs on pennies?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of as captions. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you trust it? 🕰️💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
