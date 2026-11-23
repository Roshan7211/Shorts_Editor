/*
 * What is said in "Teabags were meant to be cut open, not dunked", and how it is captioned. The third "things in your
 * house" story. Hook rule from the 23-24 Oct study of the first 3 seconds of the biggest videos in this kind: the
 * surprise itself in the first breath, shown while it is said, in one steady shot (no cuts, no camera swoop) until it
 * has been said. Then a turn every few seconds, about 3.5 words a second, how it works, a surprise in your own mug.
 *
 * Each line is one breath of narration, written as the captions it is shown in: one caption on screen at a time.
 * *Stars* mark the words a caption colours; `said|shown` is for a caption that reads differently from how it is
 * spoken. The last line is the question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 24 Oct 2026:
 * - UK Tea & Infusions Association "The history of the tea bag"; Smithsonian; History News Network (Telegraph): around
 *   1908 the New York tea merchant Thomas Sullivan sent samples in small silk bags, cheaper and lighter to post than
 *   tins, and some customers steeped the whole bag. Today I Found Out calls it a story that "supposedly" happened, so it
 *   is told as "the story goes". Guinness: early bags were cotton gauze; the campaign worked (Smithsonian).
 * - Google Patents US723287A, "Tea-leaf holder": Roberta C. Lawson and Mary McLaren of Milwaukee, filed 26 Aug 1901,
 *   granted 1903: seven years before 1908.
 * - Wikipedia "Tetley": first to sell teabags in the UK, 1953. National Geographic: in the early 1960s teabags were
 *   just 3% of the British market; today 96% (UK Tea & Infusions Association).
 * - UKTIA (2023, Tea Census 2022): Britain drinks over 100 million cups of tea a day.
 * - FAO Future Fibres; PROTA/Plantnet: teabag paper uses abacá (Manila hemp), a plant of the banana genus Musa, whose
 *   fibres keep their strength when wet.
 * - Tea leaves in bags are cut small, so more of the leaf is exposed and it infuses faster; a bag floats on the air
 *   caught in it until the water pushes that out.
 * - Soft Matter (2023) and Imperial College (1994): the film on tea is tea polyphenols bound with calcium and other ions
 *   from hard tap water (none with distilled water); acid such as lemon stops it.
 *
 * Line 0 is the hook.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.12, lang: 'en-gb' };

export const LINES = [
  ['Teabags were meant', 'to be *cut open,*', 'not *dunked.*'],
  ['The story goes,', 'a New York tea seller', 'called *Thomas Sullivan*', 'was tired of posting', '*heavy tins.*'],
  ['So he sent his customers', 'free samples', 'in tiny *silk bags.*'],
  ['They were meant to', '*snip them open.*', 'Instead,', 'they dropped the whole thing', 'straight in the *pot.*'],
  ['And they *loved it.*', 'So he started making them', 'out of cheap *gauze,*', 'on purpose.'],
  ["But here's the twist.", 'Two women in *Milwaukee*', 'had already patented', 'a *tea-leaf holder,*', '*seven years* earlier.'],
  ['Britain', 'was not impressed.', 'When teabags arrived', 'in the *fifties,*', 'people stuck with', 'their *teapots.*'],
  ['Even in the early sixties,', 'it was just *three cups*', 'in every hundred.', "Today it's", '*ninety-six,*', 'out of a hundred million cups', 'a day.'],
  ["Here's how", '*yours* works.', 'The paper is made from', 'a cousin of the *banana plant,*', 'so it stays strong', 'when it gets wet.'],
  ['The leaves inside', 'are chopped *tiny,*', 'so more of each leaf', 'touches the water,', "and it's ready", 'in a couple of *minutes.*'],
  ['It floats at first,', 'because of the *air*', 'trapped inside.', 'As that bubbles out,', 'it *sinks.*'],
  ['And that skin', 'on top of your tea?', "It's not the milk.", "It's your *hard water:*", 'calcium grabbing', 'bits of tea.', 'A squeeze of *lemon*', 'stops it.'],
  ['What in your house', 'should I explain next?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of as captions. */
export const QUESTION = { line: LINES.length - 1, shown: 'What in your house next? 🏠💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
