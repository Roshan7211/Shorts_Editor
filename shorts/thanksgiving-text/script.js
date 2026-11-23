/*
 * "Wrong number, nine Thanksgivings": Wanda Dench's 2016 text to the wrong number (Jamal Hinton, 17) and the dinners since.
 * THIRD PERSON by the narrator (no one is made to say "I"). Roshan asked for a nice real-world video (22 Nov 2026).
 *
 * Checked 2026-11-22. READ IN FULL: CBS News, J. Earl, 18 Nov 2016. FROM SEARCH SUMMARIES (second source): ABC7, Fox 9, WTOP,
 * AOL, GMA (9th year, 2024; cancer diagnosis Oct 2024), Netflix newsroom (film announced Dec 2021), Wikipedia.
 * - Mon 14 Nov 2016: Wanda (Phoenix area) meant to text her grandson: "Thanksgiving is at my house on Nov. 24 at 3:00 p.m.
 *   Let me know if you're coming..." It reached Jamal Hinton, 17, a high school senior, in class.
 * - Jamal: "Who is this?"  Wanda: "Your grandma" + emoji.  He asked for a photo; she sent one; he laughed: not his grandma.
 *   He sent a selfie: "You not my grandma" and "Can I still get a plate tho?"
 *   Wanda: "Of course you can. That's what grandma's do...feed everyone."
 * - They met in person on the Wednesday, two days after the text. The screenshot was shared 190,000+ times in days.
 * - Thanksgiving together every year since; 2024 was the 9th. Cancer diagnosis Oct 2024 (the 2024 plans changed; sources differ
 *   on how: NOT said). 2025/2026 not checked: say "at least nine years".
 * - Netflix announced a film, "The Thanksgiving Text" (Dec 2021).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Wanda, a grandma in Arizona,', 'texted her grandson:', 'Thanksgiving is at my house, three o\'clock.'],
  ['Except…', 'it wasn\'t her grandson.'],
  ['It was a seventeen-year-old stranger,', 'sitting in class.'],
  ['His name was Jamal.', 'He wrote back:', 'Who is this?'],
  ['She replied:', 'Your grandma.'],
  ['So he asked for a photo.', 'She sent one.', 'And he laughed. That was not his grandma.'],
  ['So he sent a selfie:', 'You not my grandma.', 'Can I still get a plate?'],
  ['You\'d expect her to say,', 'sorry, wrong number.', 'She didn\'t.'],
  ['She wrote:', 'Of course you can.', 'That\'s what grandmas do. Feed everyone.'],
  ['Two days later,', 'they met in person.', 'And on Thanksgiving,', 'he got his plate.'],
  ['The screenshot was shared', 'over a hundred and ninety thousand times', 'in days.'],
  ['But here\'s the twist.', 'They kept going.'],
  ['Every Thanksgiving since.', 'At least nine years in a row.'],
  ['Even when she was diagnosed with cancer,', 'the tradition carried on.'],
  ['Netflix announced a film about it.', 'All from one wrong number.'],
  ['Have you ever texted the wrong person?', 'Tell me in the comments.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Wrong number story? 📱💬' };

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
