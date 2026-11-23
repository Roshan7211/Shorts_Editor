/*
 * The review clip (Roshan, 6 Nov 2026): Ollie, the channel's new guide, explaining (not narrating) a true London story
 * to the viewer, in the new energetic voice. About 20 s; not for posting.
 *
 * Checked 2026-11-06 (Southwark News, AP via Arab News/UPI, LBC, Aug 2021): Tower Bridge was raised for the tall ship
 * SV Tenacious on 9 Aug 2021 and its arms would not come down; it stayed open for almost twelve hours, into the
 * night, with traffic stuck on both sides.
 */
// The lively narrator: of four energetic references read on the same line (6 Nov), it had the widest pitch swing
// (13 semitones) and loudness swing, every word heard right. Its energy is kept: no slowing, few pauses.
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Look at this!', 'Tower Bridge is stuck wide open!'],
  ['See these two giant arms?', 'Every time a tall ship comes,', 'they lift the whole road in half.'],
  ['So one summer, this ship sails through.', 'The arms go up, up,', 'and then [gasp] they won\'t come down!'],
  ['Almost twelve hours!', 'Traffic stuck on both sides, right into the night!'],
  ['The most famous bridge in London,', 'just waving at everyone! [laugh]'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
