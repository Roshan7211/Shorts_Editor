/*
 * What is said in "Arthur builds a phone box", Watch It Change #5 (@watchitchange) and the first with Arthur, an
 * ordinary deadpan man, in place of the phone-suit draft of 5 Nov. Rewritten and checked beat by beat against
 * @unnecessaryengineering's umbrella video (6 Nov 2026): a "Why … when you …?" contradiction; "Let's fix that."; first
 * the ORIGINAL object upgraded (a car battery on the phone); fixes that each answer the problem before them and cause
 * the next; the reference's picture-jokes ("you're finally dry, and it's pitch black in there" for "…and you've
 * become a sail"); "Finally…"; "We've invented the phone box." over a never-seen contraption of front doors, a trolley,
 * a car battery, a bedside lamp and a piggy bank; and a loop through ordinary use back to the original object.
 * Worded round what the narrator misreads ("Except it" ran together; "drives" read as "dries").
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Why does your phone always die,', 'when you charged it all night?'],
  ['Let\'s fix that.'],
  ['First, tape a car battery to the back.'],
  ['Now it lasts all week,', 'but you can\'t lift it.'],
  ['So stick it on a pole,', 'on a trolley.'],
  ['Your hands are free,', 'but the rain\'s all over the screen.'],
  ['Put a roof on top.'],
  ['But the wind blows the rain in sideways.'],
  ['So add walls,', 'made of old front doors.'],
  ['You\'re finally dry,', 'and it\'s pitch black in there.'],
  ['Add a lamp on the roof.'],
  ['Which now has the whole street', 'queuing up to use it.'],
  ['So bolt on a piggy bank,', 'and charge them for it.'],
  ['Might as well paint it red.'],
  ['Finally, your phone never dies,', 'you\'re dry,', 'and you\'re making money.'],
  ['We\'ve invented the phone box.'],
  ['Perfect.', 'Now pop to the shops.'],
  ['You can\'t take it with you.'],
  ['We\'ll need a mobile phone.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
