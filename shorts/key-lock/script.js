/*
 * What is said in the key-and-lock Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in: one caption on screen at a time. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it
 * is spoken. `make.ts key-lock --voice` reads the lines aloud and writes when
 * each caption is spoken to voice.js, which the scene times itself by.
 */
export const SPEAKER = { voice: 'af_heart', speed: 1.08 };

export const LINES = [
  ["Why can't", 'just *any* key', 'open *your door?*'],
  ['Inside the lock', 'is a row of', '*tiny pins,*', 'pushed down', 'by *springs.*'],
  ['Each one is', '*split in two,*', 'at a different', '*height.*'],
  ['With *no key,*', 'the top halves', '*jam* the barrel', 'like bolts.'],
  ['The *wrong* key', 'lifts them', 'to the wrong heights.', '*Still jammed.*'],
  ['But the *right* key', 'has hills', 'that lift', '*every pin*', 'exactly far enough,', 'until all five', 'splits *line up.*'],
  ['Now *nothing*', 'is in the way,', 'and the barrel', '*turns.*'],
  ['Get *one* hill', 'wrong by', 'half a millimeter,|*half a millimetre,*', "and you're", '*locked out.*'],
  ['So your key', 'is really', 'a *password,*', 'made of *metal.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
