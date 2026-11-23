/*
 * What is said in "Larry, the Downing Street cat" (Roshan, 3 Nov 2026: London landmarks only, true stories from 2000
 * on). Written the way the top storytellers write (storyteller study, 3 Nov 2026): it starts mid-action, every
 * sentence is joined to the last by so / and / then / but, the jokes sit inside the sentences, there is no pause
 * longer than half a second except before the last punch, and it ends on the payoff. No length rule until the
 * account passes 10k followers: about 50 s.
 *
 * Checked on 2026-11-03 (Wikipedia "Larry (cat)"; Channel 4 News, 15 Feb 2011; NPR, 14 Nov 2011 and Time on the fork;
 * Global News, WLRN and NPR on the limousine, 4 Jun 2019; CP24 and AP, 23 Jul 2026, and LBC on the seventh prime
 * minister and his dog; TVP World, Oct 2026, on his operation):
 * - Jan 2011: a rat was filmed running past the door of No 10 during live TV news reports, twice. Larry, a rescue
 *   cat from Battersea Dogs & Cats Home, arrived on 15 Feb 2011 as Chief Mouser to the Cabinet Office.
 * - Downing Street's own profile says he greets guests, inspects security defences and tests antique furniture for
 *   napping quality, and that a solution to the mouse occupancy is "still in tactical planning stage".
 * - Nov 2011 (reported by the Daily Mail, NPR and Time): a mouse ran past a dinner at No 10 and the Prime Minister
 *   threw a fork (silver cutlery) at it.
 * - 4 Jun 2019, the US President's state visit: Larry sheltered under the presidential limousine and would not move.
 * - He has stayed through Cameron, May, Johnson, Truss, Sunak and Starmer: the cat belongs to the civil service,
 *   not to a prime minister. July 2026: the seventh, Andy Burnham, said he kept his own dog away from No 10 because
 *   of Larry, and on the day of his first Cabinet meeting Larry was photographed with a mouse he had caught.
 * No politician is named or shown: the people are toys seen from behind or far off. Nothing for or against any party.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['A rat ran past the door of Number Ten Downing Street,', 'live on the news,', 'so Britain hired a cat.'],
  ['His name was Larry,', 'and his official job was to greet guests,', 'check security,', 'and test the antique furniture…', 'for napping quality.'],
  ['Catching mice?', 'Officially, that\'s still "in tactical planning stage."'],
  ['So when a mouse ran past a fancy dinner,', 'the Prime Minister had to throw a fork at it himself.'],
  ['And when the American President came,', 'Larry lay under his armoured car', 'and just refused to move.'],
  ['Then, one by one,', 'six prime ministers moved out,', 'but Larry stayed,', 'because the cat belongs to the house,', 'not the Prime Minister.'],
  ['So when the seventh moved in,', 'he left his own dog at home,', 'just to keep the peace.'],
  ['And at his very first Cabinet meeting,', 'Larry finally walked out with a mouse,', 'right in front of the cameras.'],
  ['Fifteen years of planning…', 'and he picks today.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
