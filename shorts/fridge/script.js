/*
 * What is said in "How to build your own fridge", written the way the reference's scripts are (Roshan, 2 Nov 2026,
 * from transcripts of @unnecessaryengineering's umbrella, suitcase, raincoat and swimming videos): a "Why…?" about
 * your own life, "Let's fix that.", then short commands (put, fill, wrap, run, add), each answered by a quick win and
 * a new problem told as a joke (Except / Until / Unfortunately), escalating past the fridge into something absurd
 * (a supermarket), and a last line that loops back to the first problem. No spoken question: it goes in the caption.
 * The one fact, that a fridge pumps heat out of the back, is ordinary physics (the refrigerant soaks up heat inside
 * and the compressor drives it out through the coils behind).
 * The captions are shown, as the reference shows them: each item of a line is one caption, in sentence case.
 */
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['Why does your milk go sour', 'the moment you leave it out?'],
  ['Let\'s fix that.'],
  ['First, put it in a box.'],
  ['Now the sun can\'t get it…', 'but a box is just', 'a warm cupboard.'],
  ['So, fill the box with ice.'],
  ['Perfect! Ice-cold milk.', 'Until the ice melts…', 'and your cheese goes swimming.'],
  ['Easy.', 'Wrap the whole thing in thick wool,', 'so the heat can\'t get in.'],
  ['Great! The ice lasts all day.', 'Except you\'re buying a new bag of ice', 'every single morning.'],
  ['Might as well make your own cold.', 'Run a special liquid', 'through pipes inside the box.'],
  ['It soaks up the heat,', 'and a pump pushes it out the back.', 'That\'s why the back of your fridge is warm!'],
  ['Congratulations! [laugh]', 'You\'ve built a fridge.'],
  ['Except your ice cream melts', 'on the walk home from the shop.'],
  ['So, put the fridge on wheels,', 'add a battery,', 'and make it follow you.'],
  ['Unfortunately, it\'s too small', 'for the big weekly shop.', 'Make it taller…', 'wider…', 'until you can walk inside.'],
  ['Now strangers keep wandering in', 'for your yoghurt.', 'Might as well add a till.'],
  ['While you\'re at it,', 'throw in some shelves,', 'trolleys,', 'and a car park.'],
  ['Perfect!', 'Your fridge is now a supermarket.'],
  ['You grab your milk…', 'it\'s gone sour.'],
  ['Someone left the door open.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
