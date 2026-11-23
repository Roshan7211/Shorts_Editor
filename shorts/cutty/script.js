/*
 * What is said in "The Cutty Sark caught fire… and now it floats" (Roshan, 8 Nov 2026: London landmarks, true stories
 * from 2000 on, the landmark itself the main visual, Ollie only a cameo; TikTok first; the explaining lively voice).
 * About 42 s.
 *
 * Checked 2026-11-08 (Royal Museums Greenwich "The Cutty Sark fire"; Wikipedia "Cutty Sark"; CNN and CBS, Apr 2012;
 * Building; police findings reported by NBC News, Londonist, Building, Sept 2008):
 * - The tea clipper was one of the fastest sailing ships of its day; it has been in dry dock at Greenwich since 1954.
 * - During conservation, much of the historic timber (cabins, deck features, hull boarding, masts and rigging) had
 *   already been taken off and stored; nearly 90% of the fabric seen today is original.
 * - 21 May 2007 a fire tore through it; police (2008) found the most likely cause was an industrial vacuum cleaner
 *   left switched on for 48 hours; no arson.
 * - Reopened April 2012, raised about 3.3 m into the air inside a glass canopy ("a sea of glass"); visitors walk
 *   underneath its hull.
 * No years said; few "…".
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['This ship is floating in mid-air,', 'right in the middle of London!'],
  ['It\'s the Cutty Sark,', 'one of the fastest sailing ships ever built.', 'It raced tea across the world.'],
  ['When it got old, London put it in a dock in Greenwich,', 'and started taking it apart to fix it.'],
  ['Masts, planks, cabins,', 'all carefully lifted off and stored away.'],
  ['Then one night,', 'the ship caught fire!'],
  ['Flames ripped through the hull,', 'and firefighters fought it until morning.'],
  ['And what started it?', 'A vacuum cleaner,', 'left switched on for two whole days!'],
  ['But here\'s the lucky part.', 'Much of the old ship was already off it,', 'safe in storage.'],
  ['So they put it all back,', 'then lifted the whole ship three metres into the air,', 'inside a sea of glass.'],
  ['Now you can walk right underneath it.', 'Would you dare?'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
