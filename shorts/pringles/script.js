/*
 * What is said in "The man who invented the Pringles can is buried in one", told the rival way (Roshan, 1 Nov 2026):
 * an everyday thing anyone in the world has held; each fix brings a new problem; the end comes back to the hook.
 * It opens on "Did you know" at 0.0 s and runs straight on into the story, with no pause after the question.
 * Captions are not shown: they time the narration only. *Stars* mark the words a caption would colour; `said|shown`
 * is for a caption that reads differently from how it is spoken. The last line is the question (QUESTION).
 *
 * Checked on 2026-11-01 (Wikipedia "Fred Baur" and "Pringles"; Time quote of Larry Baur, 2008; AP/ABC7 and the
 * Toledo Blade, June 2008; Snopes "Pringles urn"; Chowhound and the GAO file on the FDA's 1975 rule; Marketing Week,
 * Taxation and Improbable Research on Procter & Gamble UK v HMRC [2009] EWCA Civ 407):
 * - In 1956 P&G set chemist Fredric J. Baur to make a crisp that did not break, go stale or come in a bag of air;
 *   he made one uniform saddle shape that stacks, and the tube to hold it. His crisp tasted of little, the project
 *   was shelved, and in the mid-1960s Alexander Liepa got the flavour right.
 * - The potato chip industry objected; in 1975 the FDA ruled the word "chip" could only be used as "potato chips made
 *   from dried potatoes", so they were sold as "crisps".
 * - In Britain P&G argued Pringles (about 42% potato) were not potato crisps, to avoid VAT (some £20m a year); the
 *   Court of Appeal ruled against it on 20 May 2009.
 * - Baur died on 4 May 2008, aged 89, having asked to be buried in a can. On the way to the funeral home his children
 *   stopped at a Walgreens and bought one; they "briefly debated what flavor" and his eldest son chose the original.
 *   Part of his ashes are in the can. No logo or mascot is shown: a plain red tube.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Did you know the man who invented the *Pringles can…*', 'is *buried* in one?'],
  ['Crisps had a problem.', 'They *break,*', 'go *stale,*', 'and half the bag is *air.*'],
  ['So a chemist named *Fred* had an idea.', 'Make every crisp *exactly the same.*'],
  ['Mashed potato,', 'pressed into one *saddle shape,*', 'so they *stack* without breaking…', 'in a *tube.*'],
  ['*Perfect!*', 'Except… they tasted of *nothing.*', 'It took *years,*', 'and another scientist, to fix the flavour.'],
  ['Then the real crisp makers got *angry.*', '"That\'s *not a crisp!*"'],
  ['In America,', 'they could only be called chips', '*made from dried potatoes.*'],
  ['Then in Britain, the makers did the *opposite.*', 'They went to *court*', 'to prove a Pringle is *not a crisp…*', 'to pay less *tax.*'],
  ['They *lost.*', 'The judges ruled:', 'a Pringle *is* a crisp.'],
  ['But Fred didn\'t care.', 'He was so *proud* of his can,', 'he asked to be *buried* in it.'],
  ['On the way to his funeral,', 'his kids stopped at a shop,', 'bought a can,', 'and *debated the flavour.*', 'They picked *Original.*'],
  ['What\'s your favourite flavour?', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Your favourite flavour? 👇' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
