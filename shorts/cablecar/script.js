/*
 * What is said in "The £60 million cable car… four commuters" (Roshan approved the wording 16 Nov 2026 after four
 * rounds of UK-viewer review). Human, story-told, no years.
 *
 * Checked 16 Nov 2026: about £60m in total (construction about £45m) (London Loves Business; Vocal/Dangleway;
 * Wikipedia "London cable car"); it crosses the Thames from North Greenwich, by the O2, to the Royal Docks, and opened
 * just before the 2012 Olympics; in 2011 it was the most expensive cable car system ever built (Wikipedia); it was part
 * of TfL with a discount for frequent users; FOI figures (The Scoop, via London Loves Business): the frequent-user
 * discount was triggered by 16 people in a week in its first year and by 4 in the same week a year later; Londoners
 * call it "the Dangleway"; it still runs.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['London spent sixty million pounds on a cable car over the Thames,', 'then someone checked who was using it to get to work.'],
  ['It glides across the river from the O2,', 'and it opened just before the Olympics.', 'At the time, the most expensive cable car ever built.'],
  ['It was meant to be part of your commute.', 'There was even a discount if you rode it regularly.'],
  ['So someone put in a Freedom of Information request.', 'In one week, sixteen regular commuters.'],
  ['Not great.', 'Then the same week, a year later.'],
  ['Four.'],
  ['Londoners called it the Dangle Way.', 'And it\'s still swinging over the Thames today.'],
  ['Sixty million pounds.', 'Four commuters.'],
  ['Was it worth it? Tell me in the comments.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
