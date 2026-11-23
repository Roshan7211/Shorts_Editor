/*
 * What is said in "These trucks were never used": London's three water cannons (Roshan, 21 Nov 2026: build the story
 * as the next of the "built it, it failed" hits: the ending first, short phrases, a twist every few seconds, the
 * painful number last). Read by the lively narrator. About 45 s. No names, no years.
 *
 * Checked 2026-11-21 (london.gov.uk MOPAC decision 335 and the Mayor's press release, 19 Nov 2018; GOV.UK Home
 * Secretary's statement, 2015; Euronews, Yahoo/PA, Chad, 19-20 Nov 2018; London Assembly "Water cannon: why the
 * Met's case doesn't wash"):
 * - June 2014: three second-hand Wasserwerfer 9000 water cannon bought from the German federal police for about
 *   £85,000, before approval for their use in London had been given. They were about 25 years old.
 * - 2015: the Home Secretary refused to authorise them in England and Wales; the scientific advisory committee
 *   (SACMILL) had listed 67 outstanding issues. They were never used.
 * - Total spent on buying, fitting out and repairing them: £322,834.71 (some reports say £320,000).
 * - They could only be resold to a European police or civil-protection body. 19 Nov 2018: sold as scrap to
 *   Reclamations (Ollerton) Ltd, Nottinghamshire, for £11,025 (about 3.4% of the spend); money to the Young
 *   Londoners Fund (youth and community projects).
 * Said as "the mayor"/"the Home Secretary", never by name.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['These trucks', 'were never used.', 'Not once!'],
  ['London wanted water cannons,', 'just in case.'],
  ['So it bought three,', 'second-hand,', 'from the German police.'],
  ['Small problem.', 'Nobody had said', 'they were allowed yet.'],
  ['And the trucks', 'were twenty-five years old.'],
  ['Experts checked them,', 'and found', 'sixty-seven problems.'],
  ['Then the Home Secretary said,', 'no.', 'Not anywhere in England and Wales.'],
  ['So they parked them,', 'in a garage,', 'for years.'],
  ['Buying them', 'and fixing them up', 'cost over three hundred thousand pounds.'],
  ['They could only be sold', 'to another police force in Europe.'],
  ['So in the end,', 'a scrapyard bought all three,', 'for eleven thousand pounds!'],
  ['That is about three pence', 'back for every pound.'],
  ['The money went to youth projects,', 'so at least someone got something.'],
  ['What would you have done', 'with three water cannons?', 'Tell me in the comments.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'What would YOU do? 🚒💬' };

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
