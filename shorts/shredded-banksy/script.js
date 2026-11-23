/*
 * What is said in "I was a £1 million painting. Then I shredded myself.": the Banksy painting that shredded itself at
 * a London auction (Oct 2018) and sold for 18x as much three years later (Oct 2021). FIRST PERSON, told by the painting
 * (an object speaking: nobody is impersonated). Roshan, 22 Nov 2026: build it with a realistic world and improved graphics.
 *
 * Checked 2026-11-22 (Wikipedia "Love Is in the Bin" live article; NPR, Al Jazeera, TechCrunch 6 Oct 2018; Sotheby's
 * article; The Art Newspaper, CBS, CNN, NPR, Euronews 14 Oct 2021):
 * - 5 Oct 2018, Sotheby's London: sold for £1,042,000 (hammer about £860,000 + fees). Within seconds of the gavel an
 *   audible siren sounded and the canvas slid out of the bottom of the frame through a hidden shredder; it stopped about
 *   halfway. Sotheby's said it had no foreknowledge, and called it the first artwork created live during an auction.
 * - Banksy said the shredder was meant to destroy it completely and the stop was unplanned ("in rehearsals it worked
 *   every time"). Attributed to the artist, never stated as fact (one sculptor doubts the footage).
 * - The buyer (a European collector) agreed on 11 Oct 2018 to go through with the sale at the full price. Whether she
 *   kept it is NOT said: it was resold in 2021 (seller unknown).
 * - Pest Control (Banksy's representatives) renamed it "Love Is in the Bin".
 * - 14 Oct 2021, Sotheby's London: guide price £4-6m, sold for £18,582,000 (hammer £16m), a record for the artist.
 *   18.58 / 1.042 = about 17.8, so "almost eighteen times".
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['I was a Banksy painting,', 'and I had just sold', 'for about a million pounds.'],
  ['Then the hammer fell,', 'and an alarm went off.'],
  ['Something hidden in my frame', 'began shredding me,', 'in front of everyone.'],
  ['The auction house said it had no idea,', 'and called me the first artwork', 'ever created live at an auction.'],
  ['The artist later said', 'I was meant to be destroyed completely.', 'But I stopped halfway.'],
  ['Days later,', 'the buyer agreed', 'to go through with the sale.'],
  ['I was renamed,', 'Love Is in the Bin.'],
  ['And that\'s when things got strange.'],
  ['Three years later,', 'I went back on sale,', 'at the same auction house.'],
  ['They said I might make', 'four to six million pounds.'],
  ['I sold for', 'over eighteen million.'],
  ['Almost eighteen times more,', 'and half of me was in strips.'],
  ['Would you have bought me?', 'Tell me in the comments.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Would you buy me? 🖼️💬' };

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
