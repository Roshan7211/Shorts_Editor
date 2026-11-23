/*
 * What is said in the La Tomatina Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in. A [tag] on the spoken side is the narrator's reaction (a laugh, a sigh). *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Line 0 is the hook: it is
 * shown as a headline from the first frame, not as captions.
 *
 * Checked on 2026-10-17 (Wikipedia, "La Tomatina", and the festival's
 * official history): on the last Wednesday of August 1945, in Buñol near
 * Valencia, young people at the Giants and Big-Heads parade caused a scuffle;
 * one participant's big head fell off, he flew into a rage and hit everything
 * in his path, a vegetable stall was caught up in it and people pelted each
 * other with tomatoes until the police stopped it. The next year they brought
 * their own tomatoes from home. It was banned in the early 1950s, and people
 * who carried on were arrested; in 1957 the town held a tomato funeral, a
 * coffin with a large tomato inside and a band playing funeral marches, and
 * the festival was then allowed and made official. Since 2013 it is limited to
 * 20,000 ticket-holders; in 2015 almost 145,000 kg of tomatoes were thrown;
 * the fight lasts about an hour. The council's rules include squashing
 * tomatoes before throwing and stopping at the second starter-pistol shot;
 * the tomatoes' citric acid leaves some surfaces cleaner than before.
 *
 * Buñol has about 9,000 people. Before the fight, someone must climb the Palo
 * Jabón, a greased pole with a ham on top; once the ham falls, it begins.
 *
 * Who banned it is left out: no politics, only the tomatoes.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo); [chuckle] and the like are his reactions.
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['They held', 'a *funeral*', 'for a *tomato.*'],
  ['In 1945,|In *1945,*', 'in a little Spanish town', 'called Boo-nyol,|called *Buñol,*', 'a parade', 'went *very wrong.*'],
  ['One man', 'in a giant costume head', 'lost his head.', '[chuckle] Literally.|*Literally.*'],
  ['He got so angry,', 'he knocked over', '*everything,*', 'including a *vegetable stall.*'],
  ['And within seconds,', 'the whole square', 'was throwing *tomatoes.*'],
  ['The next year,', 'people came back', 'with their *own tomatoes.*'],
  ['Then it was', '*banned.*', '[sigh] People did it anyway,|People did it anyway,', 'and got *arrested.*'],
  ['So in 1957,|So in *1957,*', 'they held a *funeral.*', 'A coffin,', 'a band', 'playing sad marches,', 'and inside...', 'one giant tomato. [laugh]|one *giant tomato.*'],
  ['It worked.', 'The fight', 'was allowed back,', 'for *good.*'],
  ['Today,', 'twenty thousand people|*20,000* people', 'throw about', 'a hundred and forty-five tonnes|*145 tonnes*', 'of tomatoes', 'in *one hour.*', 'In a town of', 'just *nine thousand.*|just *9,000.*'],
  ['It starts', 'when someone climbs', 'a *greasy pole*', 'and grabs a *ham.*', 'The rules?', '*Squash* them first,', 'so they don\'t hurt,', 'and stop', 'at the *second* pistol shot.'],
  ['And afterwards,', 'thanks to all that juice,', '[chuckle] some streets end up|some streets end up', '*cleaner* than before.'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
