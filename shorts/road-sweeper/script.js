/*
 * What is said in "Bodge builds a road sweeper", the third Watch It Change video (@watchitchange), mirrored beat by
 * beat on @unnecessaryengineering's umbrella video (transcribed again on 2 Nov 2026): a "Why … when you've …?" hook;
 * "Let's fix that."; first, the ORIGINAL object made bigger ("make the broom wider", as "make the umbrella wider");
 * then fixes that each answer the problem before them and each cause the next (But / Except / Unfortunately), with
 * the reference's picture-jokes ("you've made a dust storm" for "you've become a sail", "a full skip" for "a small
 * building", "swept up a garden gnome" for "driven into a hedge"); "Finally…"; "We've invented the road sweeper." over
 * a home-made broom-bin-greenhouse contraption nobody has seen; and a loop through ordinary use (empty the bin, as
 * "open the door") back to the original object: "We'll need a broom."
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why are there still leaves everywhere', 'when you\'ve been sweeping all afternoon?'],
  ['Let\'s fix that.'],
  ['First, make the broom wider.'],
  ['Now you sweep the whole path at once,', 'but the pile\'s too heavy to push.'],
  ['So suck them up instead,', 'with a vacuum and a bin.'],
  ['Except the broom pushes every leaf', 'away from the nozzle.'],
  ['Make the broom spin,', 'to flick them in.'],
  ['Your path is spotless,', 'and you\'ve made a dust storm.'],
  ['We\'ll need a water spray', 'to keep the dust down.'],
  ['Unfortunately,', 'you\'re now pushing a full skip.'],
  ['Put it on wheels.'],
  ['But it rolls straight back down the drive.'],
  ['Add an engine.'],
  ['Now it goes on its own,', 'but you\'re running to keep up.'],
  ['Put a seat on top.'],
  ['But you\'re sitting right in the spray.'],
  ['Drop a greenhouse over the top,', 'and steer with a bin lid,'],
  ['because you\'ve just swept up a garden gnome.'],
  ['Finally, the path is clean,', 'the dust is gone,', 'and you\'re sitting down.'],
  ['We\'ve invented the road sweeper.'],
  ['Perfect.', 'Now empty the bin.'],
  ['The path\'s covered again.'],
  ['We\'ll need a broom.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
