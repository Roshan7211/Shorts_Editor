/*
 * What is said in "What if the shopping trolley was never invented?" (Roshan, 1 Nov 2026): a what-if, told the
 * reference's way: each fix brings a new problem ("Except…"), and the chain ends by inventing the trolley again.
 * It is plainly a "what if" from its first words, so nothing in it passes for history; no names, no years. The one
 * claim of fact is the twist, line 14: when the first trolleys appeared, shoppers would not push them (checked
 * 2026-11-01: Smithsonian Magazine, Wikipedia "Shopping cart" and "Sylvan Goldman", The Takeout: customers refused
 * the new carts until the store hired people to push them about as if shopping).
 * Captions are not shown: they time the narration only. *Stars* mark the words a caption would colour. The last line
 * is the question (QUESTION). [laugh] is said as a laugh by the narrator.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['What if the *shopping trolley*', 'was never *invented?*'],
  ['You\'d carry everything in your *arms!*', 'Milk, potatoes, a giant bag of *rice…*', 'and you can\'t even see your *feet.*'],
  ['Easy.', 'Grab *two baskets!*'],
  ['Except now your hands are *full,*', 'and you can\'t open a single *door.*'],
  ['Fine!', 'Wear a basket on your *back!*'],
  ['Except every time you bend down…', 'ugh! The *eggs!*'],
  ['Okay.', 'The shop hires *porters*', 'to carry it all for you!'],
  ['Except there are only *three* of them…', 'and the queue goes all the way out the *door.*'],
  ['So, a *conveyor belt* down every aisle,', 'taking your shopping straight to the till!', '*Perfect!*'],
  ['Except everyone\'s shopping gets *mixed together.*', 'You came for *bread…*', 'and went home with *cat food.*'],
  ['Right.', 'Give every shopper their own little *box,*', 'so nothing gets mixed up.'],
  ['But a box full of shopping is *heavy.*', 'So… stick some *wheels* on it.', 'And a *handle,* to push it.'],
  ['*Congratulations!* [laugh]', 'You just invented the *shopping trolley.*'],
  ['And the funny part?', 'When the real one first appeared…', 'nobody wanted to *push it!*'],
  ['Trolley or basket: which one are you?', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Trolley or basket? 🛒🧺' };

/** A caption as it is spoken: no stars. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
