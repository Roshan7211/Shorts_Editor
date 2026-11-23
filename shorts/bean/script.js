/*
 * What is said in "The man inside the Bean": a suspense story (Roshan, 12 Nov 2026: "a suspence script and a nice
 * story build"), told as a story, no names, approved 12 Nov.
 *
 * Checked 2026-11-12 (CBS Chicago; PEOPLE via Yahoo; ARTnews; UPI, 8-9 Nov 2026):
 * - An internet joke/folklore says a man is trapped inside Cloud Gate ("the Bean", Millennium Park, Chicago);
 *   organisers claimed pushing it seven inches to the left would free him. Origin of the rumour unclear.
 * - It began as a viral social-media event, then flyers appeared downtown; an anonymous flyer named a "first push"
 *   at 12:47 p.m. on Sunday 8 Nov 2026.
 * - Hundreds came (one outlet: about 250) and tried to push it; it did not move. It weighs about 110 tons, is
 *   stainless steel, and is anchored to the ground.
 * - No latch door was found. The gathering was monitored by security; the sculpture "received its usual cleaning
 *   afterward" (Millennium Park Foundation).
 * Story lines ("Nobody knows how he got in") voice the rumour; the ending says plainly it was a joke.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Somewhere inside this giant silver bean,', 'people say a man is trapped.'],
  ['Nobody knows how he got in.', 'Nobody knows how long he\'s been in there.', 'But online, everyone agreed on one thing.', 'Push the Bean seven inches to the left,', 'and he gets out.'],
  ['Then flyers started appearing, all over the city.', 'A date.', 'And a time.', 'Sunday, twelve forty-seven.'],
  ['And that Sunday, people came.', 'Not ten.', 'Not fifty.', 'Hundreds.'],
  ['They lined up all the way around it.', 'They pressed their hands against the cold steel.', 'And at twelve forty-seven, they pushed.'],
  ['But the Bean weighs a hundred and ten tons,', 'and it\'s fixed to the ground.', 'It didn\'t move.', 'Not one inch.'],
  ['Because there was no secret door.', 'No hatch.', 'And no man inside.', 'It was an internet joke, all along.'],
  ['This really happened, right in the middle of Chicago.'],
  ['And the Bean?', 'Afterwards, it just got its usual clean.'],
  ['Would you have gone to help push? Tell me in the comments.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
