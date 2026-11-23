/*
 * What is said in "Bodge builds a bin lorry", the fourth Watch It Change video (@watchitchange), mirrored beat by beat
 * on @unnecessaryengineering's umbrella video, on a topic chosen from the rival's own numbers (3 Nov 2026): getting
 * soaked plus carrying something heavy, its two strongest kinds of video (~3M and ~2M views against ~100K for home
 * gadgets). The original object, the wheelie bin, stays at the heart of the build to the end; every other part is a
 * home-made everyday thing; only the words name the real machine. Worded round what the narrator misreads ("Except
 * it" ran together as "Accepted", "drives" read as "dries").
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why are you soaked every bin day,', 'when it\'s only ten steps to the kerb?'],
  ['Let\'s fix that.'],
  ['First, open the lid,', 'and hold it over your head.'],
  ['Now your head\'s dry,', 'but the rain\'s filling up the bin.'],
  ['So tape a patio umbrella', 'over the both of you.'],
  ['You\'re both dry,', 'and the bin now weighs a tonne.'],
  ['Bolt a washing machine motor', 'to the wheels.'],
  ['It rolls itself to the kerb,', 'but you\'ve just missed the bin lorry.'],
  ['So take it to the dump yourself.'],
  ['Unfortunately,', 'the dump is miles away.'],
  ['Add a seat,', 'and a much bigger engine.'],
  ['Which now sprays every puddle', 'straight up at you.'],
  ['Put a garden shed on the front,', 'and steer from inside.'],
  ['Might as well add an arm', 'to empty the neighbours\' bins too.'],
  ['Which fills your little bin', 'in about four seconds.'],
  ['Hook a skip on the back.'],
  ['Finally, you\'re dry,', 'and the whole street\'s bins are empty.'],
  ['We\'ve invented the bin lorry.'],
  ['Perfect.', 'Now hop out and close the gate.'],
  ['You\'re soaked again.'],
  ['We\'ll need a bin lid.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
