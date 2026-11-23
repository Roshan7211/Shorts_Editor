/*
 * What is said in "This London skyscraper started snapping its own bolts!": ONE story, told so a viewer understands
 * what happened, why, and how it was fixed (Roshan, 11 Nov 2026: "clear script and reason", any length).
 *
 * Checked 2026-11-10/11:
 * - The Leadenhall Building (the Cheesegrater), completed 2014; its steel megaframe is bolted together; around 3,000
 *   bolts, each about a metre long ("arm-sized"; Gizmodo, Londonist, IBTimes).
 * - First bolt broke 28 Oct 2014 and stayed lodged in the building; the following week a second broke and part of it
 *   fell to the ground inside the hoarding line; no one hurt; Laing O'Rourke and Arup inspected all ~3,000 bolts
 *   (Building, 6 Nov 2014; Construction Enquirer; City AM).
 * - A third bolt fractured in Jan 2015 and was caught by the netting/tethering put up after the first failures
 *   (Insurance Times; Londonist; Dezeen).
 * - Cause: hydrogen embrittlement, hydrogen atoms diffusing into the steel (Construction Index; Fastener & Fixing;
 *   Designing Buildings). Source of the hydrogen not stated, so not claimed. A number of bolts were replaced as a
 *   precaution; British Land said the structure was not affected (Construction Index; Building).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['This London skyscraper started snapping its own bolts!'],
  ['It\'s the Leadenhall Building,', 'better known as the Cheese Grater.'],
  ['Its steel frame is held together by around three thousand giant bolts,', 'each one as long as your arm.'],
  ['But in 2014,', 'one of them suddenly snapped!'],
  ['A week later, another one broke,', 'and part of it fell all the way to the ground!'],
  ['Luckily, nobody was hurt.', 'But engineers had to check every single bolt.'],
  ['And in January… a third one snapped!', 'This time, a safety net caught it.'],
  ['So why were the bolts breaking?'],
  ['Tiny hydrogen atoms had crept inside the steel,', 'and made it brittle, like glass.'],
  ['From the outside, the bolts looked perfect,', 'but inside, they were weak.'],
  ['So the weak bolts were swapped for new ones,', 'and the tower stayed safe.'],
  ['Would you work in this tower?'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
