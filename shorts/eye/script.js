/*
 * What is said in "The London Eye was built lying down in the river", and how it is captioned (the captions are not
 * shown: Roshan, 28 Oct 2026; they still time the narration).
 *
 * Each line is one breath of narration, written as the captions it is shown in. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it is spoken. The last line is the
 * question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-29 (Wikipedia "London Eye"; Cranes Today; h2g2; Macau Daily Times "1999 Millennium Wheel edges
 * upwards"): the wheel was built in sections floated up the Thames on barges and assembled lying flat on piled
 * platforms in the river; the first lift was called off in September 1999 when cable anchorages came loose during
 * load tests; about a month later it was raised by strand jacks at 2 degrees an hour, to 65 degrees, then upright,
 * finishing at 2.27am on Monday 11 October 1999. It was opened on 31 December 1999 with a laser beam fired across the
 * Thames and a Concorde flypast, but did not carry paying passengers until 9 March 2000 because of a capsule clutch
 * problem. It had planning permission for five years only (made permanent 2002). Its 32 capsules are numbered 1 to
 * 33, skipping 13. It does not normally stop for boarding. The Prime Minister who opened it is not named or shown.
 *
 * Voice-first, as the Tower Ravens: silent beats (…) where a joke lands; no captions on screen.
 */
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['The London Eye', 'was built…', '*lying down in the river.*'],
  ['It was far too big', 'to build standing up.', 'So they floated it up the Thames *in pieces,*', 'and laid it flat on platforms in the water.'],
  ['Then they had to *stand it up.*'],
  ['On the first try,', 'the cables holding it *came loose…*', 'and they had to *call it off.*'],
  ['A month later, they tried again.', '*Slowly.*', 'Two degrees an hour.|*2 degrees* an hour.'],
  ['It took all weekend.', 'It finally stood up', 'at half past two *in the morning.*'],
  ['It opened on New Year\'s Eve,', 'for the *millennium.*', 'Lasers across the Thames.', '*Concorde* flying over.'],
  ['And nobody could *ride it.*'],
  ['A problem with the capsules.', 'The public had to wait', 'until *March.*'],
  ['And it was only supposed to stay', 'for *five years.*'],
  ['It has thirty-two capsules…|It has *32 capsules…*', 'numbered up to thirty-three.|numbered up to *33.*', 'Because there\'s *no number thirteen.*|Because there\'s *no number 13.*'],
  ['And it *never stops.*', 'You just step on', 'while it\'s *moving.*'],
  ['Would you step on?', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you step on? 🎡💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
