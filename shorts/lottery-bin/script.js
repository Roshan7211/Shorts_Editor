/*
 * "A £12 million lottery ticket was thrown in the bin… and she still won" (south Wales, news of 5 Dec 2026).
 * Story picked from the day's headlines (BBC UK feed, 5 Dec 2026). Every line has something that visibly changes:
 *   0 the shop's check says NOT A WINNER      1 the ticket drops in the bin; the £12,000,000 counter runs up
 *   2 20 calendar pages; six balls light up   3 the empty bin, nothing to show   4 a poster: £12M UNCLAIMED, near her
 *   5 she points: that's mine!                6 the evidence cards drop in, each gets a tick
 *   7/8 DAY 0 -> 180, seasons change         9 the phone rings, confetti, WINNER   10/11 tree through the roof, reindeer light up
 *
 * Facts (BBC News 5 Dec 2026, "Woman claims £12m lottery prize six months after ticket thrown in bin"; earlier reports:
 * lottery.co.uk, casino.org, Britbrief on the claim and the investigation):
 * - Woman from Abercynon, south Wales, bought a ticket for the 6 June Lotto draw; a shop check wrongly showed no win
 *   and the ticket was thrown away (BBC; lottery.co.uk; casino.org).
 * - Her numbers 08 10 26 30 35 42, played for 20 years, all matched (BBC; lottery.co.uk; casino.org).
 * - She learned of an unclaimed £12m prize in her area from a National Lottery publicity campaign (BBC).
 * - Operator Allwyn checked her FastPay card, playing habits, where she bought it and her ticket-buying history (BBC).
 * - A 180-day claim period had to pass in case anyone else came forward; confirmed the winner on Friday evening 4 Dec
 *   (BBC; German report on the 180 days).
 * - First plans: a 10 ft Christmas tree that won't fit her house, a herd of light-up reindeer for her mum (BBC).
 * Not used (sources differ): who bought the ticket, the shop's name, the doorbell footage. No names, no years spoken.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['A shop checked her lottery ticket', 'and said “not a winner”.'],
  ['So the ticket was thrown away.', 'It was worth twelve million pounds.'],
  ['She’d played the same six numbers', 'for twenty years. And they all came up.'],
  ['But the ticket was gone,', 'and she had nothing to show.'],
  ['Then she heard the lottery was hunting', 'for an unclaimed twelve million prize.'],
  ['That prize was hers.', 'But how could she prove it?'],
  ['They checked her card, her habits,', 'where she bought it, and years of old tickets.'],
  ['Then one last rule.', 'Wait a hundred and eighty days.'],
  ['In case anyone else', 'turned up with that ticket.'],
  ['Nobody did.', 'Last Friday night, they told her: you won.'],
  ['Her first buys? A ten-foot tree', 'that won’t fit in her house…'],
  ['and a whole herd of', 'light-up reindeer for her mum.'],
  ['Would you have waited', 'a hundred and eighty days? Tell me below.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Would you wait 180 days? ⏳💬' };

export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
