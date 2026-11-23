/*
 * What is said in "Bodge builds an ice cream van", the first video of Watch It Change (@watchitchange), told the
 * way @unnecessaryengineering's umbrella video (5.0M views) is told (studied word by word on 2 Nov 2026): a "Why…?"
 * about your own life, "Let's fix that.", then quick loops of fix (a command), win, and new problem (But / Except /
 * Unfortunately / Which is now), the build growing past the cone into something that already exists (an ice cream
 * van), and a last line that needs the first fix again, so the video loops. No spoken question: it goes in the caption.
 * Captions are shown as the reference shows them: each item of a line is one caption, two to six words, sentence case.
 * The voice is the lively narrator, which moved here from Silly True Stories with this format.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why does your ice cream melt', 'before you\'ve even finished it?'],
  ['Let\'s fix that.'],
  ['First, build a little freezer', 'around the cone.'],
  ['Now it\'s ice cold.', 'But it\'s too heavy to hold.'],
  ['So, turn it into a backpack.', 'Hands free!'],
  ['Unfortunately,', 'you can\'t reach your ice cream.'],
  ['Put it on wheels,', 'and pull it behind you.', 'Much better.'],
  ['Except now every kid in the street', 'is following you.'],
  ['Add an electric motor,', 'so you can outrun them.'],
  ['But now you\'re running', 'to keep up with it.'],
  ['Put a seat on top.'],
  ['Which is now in direct sunlight.'],
  ['Add a roof.', 'And some walls.', 'You\'re finally in the shade.'],
  ['And the kids have caught up again.'],
  ['Cut a window in the side,', 'so you can shout at them.'],
  ['Unfortunately,', 'they\'re handing you money.'],
  ['Might as well add a speaker,', 'so they know you\'re coming.'],
  ['Finally, your ice cream is frozen,', 'you\'re in the shade,', 'and you\'re getting paid.'],
  ['We\'ve invented the ice cream van.'],
  ['Perfect.', 'Now step outside and enjoy one.'],
  ['It\'s melting again.'],
  ['We\'ll need a freezer.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
