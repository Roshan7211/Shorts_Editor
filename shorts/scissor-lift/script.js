/*
 * What is said in "Bodge builds a scissor lift", the second Watch It Change video (@watchitchange), told the way
 * @unnecessaryengineering's umbrella video is told: a "Why…?" about your own life, "Let's fix that.", then loops of
 * fix (a command), win, and new problem (But / Except / Unfortunately / Which is now), the build growing from a ladder
 * into something that already exists (a scissor lift), and a last line that needs the first fix again, so it loops.
 * Every fix is a real part of a real scissor lift: platform, scissor arms, hydraulic ram and pump, motor and battery,
 * wheels, outriggers, guard rails, beacon and the beeper. Captions as the reference shows them, one phrase at a time.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why are the biscuits always', 'on the top shelf?'],
  ['Let\'s fix that.'],
  ['First, build a ladder.'],
  ['Now you can reach.', 'But it wobbles like jelly.'],
  ['So, build a platform', 'with four solid legs.'],
  ['Solid as a rock.', 'Except now it\'s too short.'],
  ['Swap the legs for scissor arms,', 'and crank it up by hand.'],
  ['Which takes forever.'],
  ['Fit a hydraulic piston,', 'and a foot pump.'],
  ['It works!', 'But it takes two hundred pumps.'],
  ['Add an electric motor,', 'and a battery.'],
  ['Now it goes up', 'at the press of a button.'],
  ['Unfortunately,', 'you built it in the wrong place.'],
  ['Put it on wheels.'],
  ['Which now rolls away', 'every time you lean out.'],
  ['Add legs that fold out,', 'and lock it to the floor.'],
  ['Except you\'re now', 'really high up.'],
  ['Add safety rails,', 'a flashing light,', 'and a beeper.'],
  ['Finally, it goes up by itself,', 'and it\'s perfectly safe.'],
  ['We\'ve invented the scissor lift.'],
  ['Perfect.', 'Now grab the biscuits.'],
  ['The tin\'s empty.'],
  ['And the new packet\'s', 'on top of the cupboard.'],
  ['We\'ll need a ladder.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
