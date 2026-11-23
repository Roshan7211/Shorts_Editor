// Written by `clips.ts cloud-test-i2v --script` from shots.json (one line per shot). Edit the lines there, not here.
export const SPEAKER = {"voice":"bm_george","speed":1,"lang":"en-gb"};

export const LINES = [
 [
  "This bird collects only blue things. Nothing else will do."
 ],
 [
  "He places every single one by hand, and then he steps back to check his work."
 ]
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
