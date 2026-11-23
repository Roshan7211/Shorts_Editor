/*
 * What is said in "Planet Sewer: the fatberg" (17 Nov 2026). A true story told as a wildlife documentary: a hushed,
 * serious narrator (a new voice, kit/narrator-doc.wav) treats the fatberg as a rare and terrible creature.
 * Reviewed as a UK viewer before building; Roshan asked for everything to differ from earlier videos.
 *
 * Checked 17 Nov 2026: the Whitechapel fatberg, in a Victorian sewer under Whitechapel Road, East London, was about
 * 250 m long (Tower Bridge is about 244 m) and weighed about 130 tonnes, which Thames Water put at the weight of
 * 11 double-decker buses (ITV, Sharecast, HuffPost UK, NPR); a mass of fat, oil and wet wipes "as hard as concrete";
 * eight workers broke it up with high-powered jet hoses in a sewer about 1.2 m high, over about three weeks, and it
 * was sucked into tankers (most became biodiesel); slices went on display at the Museum of London ("Fatberg!"),
 * where, the museum said, it "hatched flies, sweated and changed colour"; the museum ran a 24-hour livestream of it.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-doc.wav' };

export const LINES = [
  ['Here, beneath London…', 'lives a monster.'],
  ['This is a wet wipe.', 'And today, it begins an incredible journey.'],
  ['Like the salmon, it makes an epic journey.', 'Only downstream.'],
  ['Down the loo.', 'Into the sewers of London.'],
  ['Deep beneath Whitechapel, thousands gather…', 'to become something truly terrifying.'],
  ['The fatberg.'],
  ['Longer than Tower Bridge.', 'As heavy as eleven double-decker buses.', 'Fat and wet wipes, set like concrete.'],
  ['Its one natural predator?', 'Eight workers, in a tunnel barely a metre high, with jet hoses.'],
  ['The hunt lasted weeks.'],
  ['But one piece survived.', 'It was taken… into captivity.'],
  ['And there…', 'it hatched flies.'],
  ['It even had its own live webcam.', 'Like a rare panda.'],
  ['So… be honest.', 'Do you flush them? Confess below.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
