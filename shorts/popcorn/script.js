/*
 * What is said in the popcorn Short ("What if you were a popcorn kernel?"),
 * and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Line 0 is the hook: it pops in
 * as a headline with the voice, not as captions.
 *
 * Checked on 2026-10-18 (Wikipedia, "Popcorn"; Virot & Ponomarenko, "Popcorn:
 * critical temperature, jump and sound", J. R. Soc. Interface 2015, as reported
 * by NBC News, Scientific American and Physics Today): a kernel's starchy inside
 * holds about 14% water (best at 13.5–15%) inside a strong, moisture-resistant
 * hull. Heated, the water turns to steam; pressure builds until the hull breaks
 * at about 930 kPa (about nine times air pressure) and 180 °C; the starch has
 * gelatinised, and when the hull bursts the steam expands and puffs it into a
 * foam that sets crisp, 20 to 50 times the kernel's size. In the 2015 study,
 * filmed with high-speed cameras, at 170 °C only about a third of kernels popped
 * and at 180 °C almost all did; the "pop" sound comes from the release of the
 * water vapour, not the hull cracking; a "leg" of starch pushes against the pan
 * like a spring and the kernel jumps and somersaults. Kernels that do not pop
 * ("old maids") lack enough moisture.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['What if you were', 'a *popcorn kernel?*', 'You\'d *explode.*'],
  ['You look bone dry,', 'but fourteen percent of you is water,|but *14%* of you is *water,*', 'sealed inside a shell', 'that barely lets steam out.'],
  ['Then the pan heats up.', 'At a hundred degrees,|At *100 degrees,*', 'your water turns to *steam,*', 'with nowhere to go.'],
  ['You\'re now a *pressure cooker*', 'the size of a pea.'],
  ['The pressure inside you', 'hits *nine times*', 'the air outside,', 'and your starch melts into *goo.*'],
  ['At a hundred and seventy degrees,|At *170 degrees,*', 'only *a third* of kernels pop.', 'At a hundred and eighty?|At *180?*', '*Almost all of them.*'],
  ['Your shell finally *gives up.*', 'The steam bursts out,', 'the goo puffs into *foam,*', 'and you turn *inside out,*', 'up to *fifty times* bigger.'],
  ['Here\'s the weird part.', 'The *pop*', 'isn\'t your shell cracking.', 'It\'s the *steam* escaping.'],
  ['Scientists caught it', 'on high-speed cameras in 2015.|on *high-speed cameras* in 2015.'],
  ['And you don\'t just pop.', 'A little *leg* of starch', 'kicks the pan,', 'and you do a *backflip.*'],
  ['The ones left at the bottom?', 'The *old maids?*', 'They just didn\'t have', 'enough *water* inside.'],
  ['*Too dry to fly.*'],
  ['So next time you hear a *pop,*', 'that\'s a tiny', '*steam explosion*', 'doing a *backflip.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
