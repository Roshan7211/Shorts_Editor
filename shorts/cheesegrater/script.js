/*
 * What is said in "This skyscraper slopes backwards… just so it won't block a cathedral": the Leadenhall Building, the
 * Cheesegrater (Roshan, 10 Nov 2026: best visuals, one shot with no cuts, around 40 s). Lively narrator; the twist first.
 *
 * Checked 2026-11-10:
 * - The tower tapers/leans away so as not to intrude on the protected view of St Paul's from Fleet Street (Arup; RIBA
 *   Journal; London on the Ground; British Land quoted in Estates Gazette). Completed 2014.
 * - The City's chief planning officer coined "Cheesegrater" on seeing the model (Guardian Glass; Urban75). Not named.
 * - Two one-metre steel bolts broke: 28 Oct 2014 (19th floor, lodged in the building) and the following week (5th floor,
 *   part fell to the ground inside the hoarding line); no one hurt; all 3,000 bolts visually inspected (Building,
 *   6 Nov 2014; City AM; Construction Index).
 * - A third bolt fractured in Jan 2015 and was caught by the precautionary netting/tethering (Insurance Times; Dezeen).
 * - Cause: hydrogen embrittlement; a programme replaced a number of bolts (Construction Index; Building).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['This London skyscraper slopes backwards…', 'just so it won\'t block a cathedral!'],
  ['It\'s the Leadenhall Building, finished in 2014.', 'And just down the road…', 'St Paul\'s.'],
  ['London protects the view of the cathedral from Fleet Street.', 'So the tower leans away,', 'like it\'s shy.'],
  ['A city planner saw the model and called it…', 'the Cheese Grater!', 'The name stuck.'],
  ['Then, in 2014, a steel bolt snapped.', 'One metre long!'],
  ['A week later… another one.', 'And part of it fell to the ground!'],
  ['Nobody was hurt,', 'but engineers checked every bolt…', 'all three thousand!'],
  ['And in 2015… a third bolt broke.', 'This time, a safety net caught it.'],
  ['The steel had gone brittle inside,', 'so bolts were swapped out.'],
  ['Would you work under the Cheese Grater?'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
