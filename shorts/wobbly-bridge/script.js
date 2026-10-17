/*
 * What is said in the Wobbly Bridge Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in: one caption on screen at a time. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it
 * is spoken. `make.ts wobbly-bridge --voice` reads the lines aloud and writes
 * when each caption is spoken to voice.js, which the scene times itself by.
 *
 * Checked on 2026-10-17: opened 10 June 2000, shut 12 June; about 90,000
 * crossed on day one; it swayed up to about 70mm; 37 viscous and 52 tuned
 * mass dampers (89; Foster + Partners say 91, so "about ninety"), £5m,
 * reopened February 2002 (Wikipedia, Arup); before it did, about 2,000 people
 * were sent across to try to make it wobble (AISC 2002, Gazette). A 2021
 * study disputes that walkers fell into step, so line 6 says only that each
 * balancing step pushed it further, which both explanations agree on.
 *
 * Line 0 is the hook: the ending first, over the bridge at its worst.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.0, lang: 'en-gb' };

export const LINES = [
  ['This bridge', 'lasted', '*two days.*'],
  ['In the year *2000*,', 'London opened', 'a shiny *new bridge.*'],
  ['About ninety thousand people|About *90,000* people', 'came to walk across it,', 'and the bridge', 'started to *sway.*'],
  ['Not up and down.', '*Side to side,*', 'like a *dad*', 'at a *wedding.*'],
  ['Only about', 'seven centimetres.|*7 centimetres.*', 'Which is *plenty*', "when you're on it."],
  ['And the strange part?', 'The *people*', 'were making it *worse.*'],
  ['As the deck slid,', 'everyone shifted', 'their weight', 'to stay upright,', 'and every step', 'pushed it', '*a little further.*'],
  ['It works like', '*metronomes*', 'on a wobbly board.', 'Start them', '*out of time,*', 'and the board', 'pulls them', '*into step.*'],
  ['So London', '*closed the bridge.*', 'Two days', 'after opening it.'],
  ['It took', 'nearly *two years,*', 'five million pounds,|*£5 million,*', 'and about *ninety*', '*shock absorbers*', 'hidden underneath.'],
  ['Then engineers sent', 'two thousand people|*2,000 people*', 'across it,', 'and told them', 'to *make it wobble.*'],
  ["They *couldn't.*", "Today it's", '*perfectly still.*'],
  ['But Londoners', 'still call it', 'the *Wobbly Bridge.*', 'Because London', '*never forgets.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
