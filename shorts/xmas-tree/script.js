/*
 * What is said in "Arthur brings the Christmas tree home", Watch It Change #6 (@watchitchange). Chosen from the wide
 * study of 7 Nov 2026 (21 videos, 5 accounts): the hits are things you carry or wear outdoors on a bright day, with
 * the build growing round the person and the object kept in sight to the end; the flops are small things at home.
 * Written in plain spoken words with the rival's beat after every fix: a win word ("Great!", "Easy.", "Perfect!",
 * "Sorted.", "Much better.") and a "Now…" or the next problem ("Until…", "Except…", "But…"). Ends on an everyday
 * thing named over a never-seen contraption ("We've built a sleigh."), and loops back to the tree.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why does a Christmas tree look so small in the shop,', 'and so heavy on the way home?'],
  ['Let\'s fix that.'],
  ['First, stand it on a skateboard.'],
  ['Great! Now it rolls.', 'Until you reach a hill.'],
  ['Easy. Add handlebars and some brakes.'],
  ['Now you can steer it,', 'but you\'re pushing it uphill.'],
  ['So strap on a leaf blower.'],
  ['Perfect! It pulls you along.', 'Except the needles all blow off.'],
  ['Fine. Cover it in cling film.'],
  ['Sorted. But now it\'s dark at four o\'clock,', 'and you can\'t see a thing.'],
  ['So switch on the fairy lights.'],
  ['Much better.', 'Except your hands are freezing.'],
  ['Then add a seat,', 'a roof,', 'and a hairdryer.'],
  ['Now the neighbours want to come too,', 'with their trees.'],
  ['Might as well add a trailer.', 'Or three.'],
  ['Finally, you\'re warm,', 'you\'re sitting down,', 'and you\'re bringing everyone\'s tree home.'],
  ['We\'ve built a sleigh.'],
  ['Perfect.', 'Now get it through the front door.'],
  ['It doesn\'t fit.'],
  ['We\'ll need a smaller tree.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
