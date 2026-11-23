/*
 * What is said in "A London bus once jumped Tower Bridge", told the rival-style way (Roshan, 1 Nov 2026): each fix
 * brings a new problem ("Except…"), and the end turns back on the start (the walkways nobody climbed, now paid for).
 * Captions are not shown: they time the narration only. *Stars* mark the words a caption would colour; `said|shown`
 * is for a caption that reads differently from how it is spoken. The last line is the question (QUESTION).
 *
 * Checked on 2026-10-31 (towerbridge.org.uk "The day a bus jumped Tower Bridge" and its history pages; Wikipedia
 * "Albert Gunter" and "Tower Bridge"; Hagerty; Lead Stories fact check of the fake photo, Nov 2025; Londonist on the
 * glass walkways; the Tower Bridge KS2 visits pack; IMechE):
 * - London needed a crossing east of London Bridge, but a fixed one would block tall ships from the Pool of London,
 *   so it was built to open: two bascules, lifted by steam-pumped hydraulics (until 1976).
 * - The high walkways let people cross while it was open, but were reached only by about 200 steps; people waited on
 *   the road instead, and they were closed in 1910 for lack of use. They reopened in 1982 (72 years) and got glass
 *   floors in 2014; visitors pay to go up, and watch the bridge lift beneath them.
 * - Ships with notice have priority; in 1997 an opening for a sailing barge split President Clinton's motorcade.
 * - 30 Dec 1952: the watchman did not ring the bell or close the gates; the bridge began to open under the No. 78
 *   bus; the driver accelerated and jumped the gap; he got £10 and a day off. The gap's size is not claimed (a viral
 *   fake photo exaggerates it). No real person is shown.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['A London bus once *jumped*', '*Tower Bridge.*', 'Here\'s how.'],
  ['Victorian London needed a new bridge.', '*Except*', 'the tall ships still had to get through.'],
  ['So, build a bridge that *opens!*', 'Two giant halves,', 'lifted by *steam.*'],
  ['*Perfect!*', 'Except every time a ship comes,', 'everyone has to *wait.*'],
  ['*Easy.*', 'Add *walkways* at the top,', 'so people can cross while it\'s open.'],
  ['Except it\'s about *two hundred steps* up.|Except it\'s about *200 steps* up.', 'So nobody bothered.', 'They just…', '*waited.*'],
  ['The walkways were so empty,', 'they were *closed*', 'for *seventy-two years.*|for *72 years.*'],
  ['And ships always come first.', 'It once split the *US President\'s motorcade*', 'in two.'],
  ['Then in nineteen fifty-two,|Then in *1952*,', 'the watchman forgot the *warning bell…*', 'and the bridge opened', 'with a *bus* on it.'],
  ['The driver *floored it*', 'and *jumped the gap.*', 'His reward?', '*Ten pounds,*|*£10,*', 'and a *day off.*'],
  ['And those walkways nobody wanted?', 'Now they have a *glass floor,*', 'and people *pay* to go up…', 'and watch the bridge *open.*'],
  ['Would you dare to walk on a glass floor?', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Glass floor: yes or no? 🌉' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
