/*
 * What is said in "Galloping Gertie": the bridge that danced in the wind, as a suspense story (Roshan, 13 Nov 2026:
 * no years, it is too old; approved script).
 *
 * Checked 2026-11-13 (WSDOT Tacoma Narrows Bridge history: Collapse, Weird facts, Lessons from failure; HistoryLink
 * 5048; Live Science): one of the world's longest suspension bridges when it opened (Tacoma Narrows, Washington,
 * USA); from opening day the deck rose and fell in waves in the wind; workers likely gave the nickname "Galloping
 * Gertie"; people waited for the wind to be "right" and queued to "ride the bridge"; four months after opening, in a
 * steady wind of about 40 mph, the motion became a twist and the centre span tore apart and fell into the water; no
 * person died (the last driver left his car and got off); the collapse was filmed.
 * Not said: the year, cost, names; the dog that died in the car.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Every time the wind blew,', 'this bridge started to move.'],
  ['America had just built one of the longest bridges in the world.', 'But from the very first day, something was wrong.'],
  ['When the wind picked up, the road began to rise,', 'and fall.', 'In waves.', 'Like the sea.'],
  ['The workers gave it a nickname.', 'Galloping Gertie.'],
  ['And instead of staying away, people came to ride it.', 'On windy days, drivers queued up, just to drive across,', 'and feel the road roll under their wheels.'],
  ['Then one morning, the wind blew harder.', 'Not a storm.', 'Just a strong, steady wind.'],
  ['And this time, the bridge didn\'t just bounce.', 'It started to twist.', 'One side went up, the other side went down.', 'Over and over.', 'Further and further.'],
  ['Everyone on it got off safely.', 'And then, the middle of the bridge tore apart,', 'and fell into the water.'],
  ['It had lasted just four months.'],
  ['This really happened.', 'And a camera filmed the whole thing.'],
  ['Would you have driven across it? Tell me in the comments.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
