// Written by `clips.ts mystery-circles --script` from shots.json (one line per shot). Edit the lines there, not here.
export const SPEAKER = {"engine":"turbo","ref":"narrator.wav"};

export const LINES = [
 [
  "Divers kept finding these on the seabed. Perfect circles, two metres wide. And nobody knew who made them."
 ],
 [
  "The builder? This fish. Smaller than your hand."
 ],
 [
  "No hands. No tools. Just fins."
 ],
 [
  "He swims in dead-straight lines, ploughing the sand into ridges and valleys. Over and over, for about a week."
 ],
 [
  "Then he decorates. He even chews shells into shape and lines the ridges with them."
 ],
 [
  "Right in the middle, he spreads the softest, finest sand."
 ],
 [
  "Here's the wild part. A female swims in, and inspects his work. Plenty of circles are never chosen."
 ],
 [
  "If she likes it, she lays her eggs right in the centre. He guards them for days, fanning in fresh seawater."
 ],
 [
  "And once they hatch, he leaves. He never uses it again."
 ],
 [
  "The sea slowly wipes it away. And next time? He builds a brand-new one. With nothing but fins."
 ]
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
