/*
 * What is said in "The Millennium Dome diamond raid" (Roshan, 2 Nov 2026: London landmarks only, true stories from
 * 2000 on). Told the reference's way: the plan, "Perfect! Except…", the trap, and a twist about where the real
 * diamond was. Captions are shown, as the reference shows them: each item of a line is one caption.
 *
 * Checked on 2026-11-02 (Wikipedia "Millennium Dome raid" and "Millennium Star"; CBS News and WLRN/KUNC reports,
 * 7 Nov 2000; IDEX on the 2025 Netflix documentary "The Diamond Heist"; Sinister South and True Crime Edition
 * accounts of Operation Magician):
 * - 7 Nov 2000: a gang drove a JCB digger through the wall of the Millennium Dome, Greenwich, to steal the De Beers
 *   Millennium Jewels, among them the Millennium Star, a 203.04-carat flawless D-colour diamond. They carried
 *   sledgehammers, a nail gun and smoke grenades, and planned to escape across the Thames by speedboat.
 * - The Flying Squad had a tip-off months before; the jewels were swapped for fakes (the replica is now in the Met's
 *   Crime Museum) and the real ones moved away. Officers hid at the Dome, some behind a false wall and some dressed
 *   as cleaners and Dome staff, and arrested the gang inside before they could escape.
 * - The haul is usually reported as worth some £350 million ("hundreds of millions" is said here); reports called it
 *   what would have been the biggest robbery in history. Reports put the officers at 100 to 200.
 * - The replica Millennium Star is kept in the Metropolitan Police's Crime Museum.
 * No robber or officer is named or shown as themselves: the people are toys.
 */
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['A gang once drove a digger', 'into London\'s Millennium Dome…', 'to steal a diamond worth millions.'],
  ['Inside was the Millennium Star.', 'Two hundred and three carats.', 'Totally flawless.', 'Worth hundreds of millions.'],
  ['The plan?', 'Smash through the wall with a digger.'],
  ['Break the glass', 'with sledgehammers and a nail gun.'],
  ['Throw smoke bombs,', 'grab the diamonds,', 'and race across the Thames in a speedboat.', 'It would be the biggest robbery in history.'],
  ['Perfect!', 'Except…', 'the police already knew.'],
  ['Months before, they got a tip-off.', 'So they quietly swapped the real diamonds…', 'for fakes.'],
  ['Then they hid.', 'Behind a fake wall.', 'Some even dressed as cleaners.'],
  ['On the day, the digger burst in,', 'right on time.'],
  ['The gang smashed and hammered at the glass…', 'to steal a fake.'],
  ['Then the cleaners dropped their mops.', 'Armed police, everywhere.', 'Over a hundred officers.'],
  ['The speedboat never left.', 'The whole gang was caught', 'inside the Dome.'],
  ['And the real diamond?', 'It was safe in an office across London…', 'the whole time.', 'And the fake?', 'It\'s now in a police museum.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
