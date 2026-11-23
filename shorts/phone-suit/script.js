/*
 * What is said in "Arthur builds a phone-charging suit", the fifth Watch It Change video (@watchitchange),
 * and the first to star Arthur, a real man who explains it to camera. Told the way
 * @unnecessaryengineering's umbrella video is told: a "Why…?" about your own life, "Let's fix that.",
 * then loops of fix (a command), win, and new problem (But / Except / Unfortunately / Which is now),
 * the build growing past the phone into something absurd, and a last line that needs the first fix
 * again, so it loops. Arthur speaks direct to camera. Comment bait: he makes a deliberately wrong
 * claim about the build ("uses zero electricity"), daring viewers to correct him.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why does your phone always die', 'when you need it most?'],
  ['Let\'s fix that.'],
  ['First, strap a power bank', 'to your chest.'],
  ['Now your phone charges.', 'But the cable keeps falling out.'],
  ['So, add a cable holder,', 'and a phone mount.'],
  ['Hands free!', 'Except you can\'t see the screen.'],
  ['Put the phone on a stalk,', 'right in front of your face.'],
  ['Which blocks your vision.'],
  ['Add a periscope,', 'so you can see around it.'],
  ['Unfortunately,', 'you look ridiculous.'],
  ['Add a mirror,', 'so you can see yourself looking ridiculous.'],
  ['Finally, your phone is charged,', 'and you can see it,'],
  ['and everyone can see you.'],
  ['We\'ve invented the phone suit.'],
  ['It uses zero electricity.', 'Even when plugged in.'],   // <-- comment bait (deliberately wrong)
  ['Perfect.', 'Now go outside.'],
  ['The suit runs out of power.'],
  ['We\'ll need a power bank.'],                             // <-- loops back to line 3
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
