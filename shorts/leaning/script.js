/*
 * What is said in "Big Ben is leaning" (Roshan, 6 Nov 2026: London landmarks only, the landmark itself doing something
 * physical, true stories from 2000 on). Written the storytellers' way (storyteller study, 3 Nov 2026): starts on the
 * surprise, every sentence joined to the last (so / then / and / because), jokes inside the sentences, short pauses,
 * ends on the payoff. About 50 s; no length rule until 10k followers.
 *
 * Checked on 2026-11-06 (Channel 4 News and Londonist, Oct 2011; The National; Ingenia, "Innovative engineering to
 * control Big Ben's tilt"; Cambridge University Engineering, Jubilee Line Extension pages; Scientific American):
 * - A survey made in 2009 and published in 2011 found the Elizabeth Tower (Big Ben, 96 m) leaning about 0.26 degrees
 *   to the north-west, with "an increased rate of movement"; engineers said the tilt is just visible to the naked
 *   eye. 96 m x tan 0.26 deg = 0.44 m at the top: "almost half a metre".
 * - Causes given: the deep underground car park dug beside it (New Palace Yard, 16 m away) and the Jubilee line
 *   extension's tunnels and Westminster station beneath.
 * - While the tunnels were dug, engineers injected grout (liquid cement) into the ground under the tower
 *   ("compensation grouting") to hold it; without it the movement would have gone well over 100 mm.
 * No years are said (they cost viewers); no claim about Pisa beyond the joke.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Big Ben is leaning…', 'and you can see it with your own eyes.'],
  ['Stand in the right spot, and the whole tower tips to one side,', 'the top almost half a metre off.'],
  ['So how do you tip over a ninety-six metre clock tower?'],
  ['Easy.', 'First, dig a giant underground car park right next to it.'],
  ['Then, while you\'re at it, dig a brand new Tube line underneath.'],
  ['The ground starts sinking…', 'and Big Ben starts to tip.'],
  ['So engineers did something wild.', 'They drilled under the tower and pumped in liquid concrete to hold it up.'],
  ['Every time the tunnel diggers moved, they pumped in more,', 'like a beer mat under a wobbly table…', 'for a ninety-six metre tower.'],
  ['And it worked.', 'Mostly.'],
  ['Because Big Ben is still leaning,', 'and the last big survey found it was moving faster than before.'],
  ['So next time you\'re in London, forget Pisa.', 'Hold up Big Ben.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
