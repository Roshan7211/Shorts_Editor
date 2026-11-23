/*
 * What Ollie says in "Tower Bridge got stuck open" (Roshan, 6 Nov 2026: London landmarks, true stories from 2000 on,
 * the landmark itself doing something; TikTok first; Ollie the guide explaining to the viewer, in the lively voice,
 * not narrating). About 40 s.
 *
 * Checked 2026-11-06:
 * - Tower Bridge's own site: the bridge lifts about 850 times a year, free with 24 hours' notice, day or night, for
 *   any vessel with a mast or superstructure of 9 m or more.
 * - 9 Aug 2021 (Southwark News, AP via Arab News/UPI, LBC): it lifted for the tall ship SV Tenacious and stuck open
 *   for almost twelve hours, into the night, with traffic stuck on both sides.
 * - 22 Aug 2020 (HuffPost UK, Deccan Herald): it also stuck open, for about an hour: two summers in a row.
 * Few "…" (each one made a long pause); no years said.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Look at this!', 'Tower Bridge is stuck wide open!'],
  ['See these two giant arms?', 'Any boat taller than nine metres can ask them to lift.', 'For free!'],
  ['Day or night.', 'About eight hundred and fifty times a year.'],
  ['So one summer, a tall ship sails up.', 'The arms go up, up, and then,', 'they won\'t come down!'],
  ['Engineers climb inside.', 'One hour.', 'Five hours.', 'Night falls.'],
  ['Traffic stuck on both sides, the whole evening.'],
  ['Almost twelve hours later,', 'the arms finally come down.'],
  ['And the best part?', 'The summer before, it got stuck too.', 'Two summers in a row!'],
  ['London\'s most famous bridge, just waving at everyone.', 'Would you wait, or swim?'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
