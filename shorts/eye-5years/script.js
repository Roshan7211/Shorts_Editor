/*
 * What is said in "The London Eye was only allowed five years": a suspense story (Roshan, 15 Nov 2026: "build me
 * video on london eye", after the hit pattern famous-thing-that-was-meant-to-go). No dates said.
 *
 * Checked: built for the millennium as the Millennium Wheel on the South Bank of the Thames (Wikipedia "London Eye";
 * londoneye.com Design & History); temporary planning permission for five years (BBC; londoneye.com; Lambeth); its
 * stay was later extended (retention permission with a condition to decide beyond 2028), and Lambeth Council then
 * granted it permanent status (Time Out, South Bank BID, Estates Gazette, 2024). About 3.5-3.75 million visitors a
 * year, so thousands a day (Wikipedia).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['This giant wheel was only allowed to stay for five years.'],
  ['It was built for the millennium,', 'a huge birthday present for London,', 'right on the River Thames.'],
  ['But there was a catch.', 'It only had permission to stand for five years.', 'After that, it had to come down.'],
  ['So the clock started ticking.'],
  ['And then, something nobody expected.', 'People started queuing.', 'Thousands of them.', 'Every single day.'],
  ['Families, tourists, and Londoners,', 'all seeing their city from the sky.'],
  ['Suddenly, taking it down made no sense at all.'],
  ['So it got more time.', 'And then, even more.'],
  ['Until finally, the council said it could stay.', 'For good.'],
  ['This really happened.', 'And it\'s still turning today.'],
  ['Would you have kept it? Tell me in the comments.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
