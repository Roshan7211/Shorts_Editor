/*
 * What is said in "These chimneys aren't the real ones": Battersea Power Station's four chimneys, taken down and rebuilt
 * 2014-2017 (Roshan, 10 Nov 2026: a landmark fact no one knows; "keep it around 40 sec"). The Wobbly Bridge's rhythm:
 * the twist first as the hook, short phrases, the spoken comment question at the end. Lively narrator.
 *
 * Checked 2026-11-10:
 * - Stopped generating in 1983 and lay derelict for nearly 30 years; the roof came off in 1989 under a theme-park plan
 *   that ran out of money (inkl / Yahoo / Sika timeline; opened to the public 14 Oct 2022).
 * - The chimneys were unsafe: inner and outer walls separating, the steel inside corroding; "deemed unsafe because they
 *   were badly crumbling" (Construction Enquirer, 5 Jun 2017; Promain/KEIM, Aug 2017; A London Inheritance).
 * - The south-west chimney was taken down and rebuilt first; by 2016 the other three were down; final concrete 5 June
 *   2017. Built the 1930s way: concrete hoisted up, then wheelbarrowed and hand-poured, "nearly 25,000 wheelbarrow
 *   loads" over all four (Construction Enquirer). Rebuilt to the identical design (Blooloop; WilkinsonEyre).
 * - The colour was matched from original paint flakes with a spectrometer: RAL 1015 Light Ivory (Promain/KEIM).
 * - The Shard was finished in 2012, the new chimneys in 2017.
 * - Lift 109, a glass lift inside the north-west chimney, rises 109 m to a viewing platform at the top (opened Nov 2022).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['These famous chimneys in London…', 'aren\'t the real ones!'],
  ['This is Battersea Power Station.', 'It sat empty for almost thirty years,', 'with no roof!'],
  ['When builders finally moved in,', 'the chimneys were crumbling from the inside.'],
  ['So they took one down.', 'Piece by piece.', 'Gone!'],
  ['Then rebuilt it the old way:', 'concrete tipped in by hand,', 'from wheelbarrows!'],
  ['Then the other three came down…', 'and went back up,', 'exactly the same.', 'Nearly twenty-five thousand wheelbarrow loads!'],
  ['They even matched the paint', 'from old flakes.'],
  ['So those old chimneys', 'are younger than the Shard!'],
  ['And inside one,', 'a glass lift takes you', 'a hundred and nine metres up!'],
  ['Did you know they\'re not the originals?'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
