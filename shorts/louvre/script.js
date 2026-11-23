/*
 * What is said in "Thieves robbed the Louvre with a furniture lift", and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown in. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it is spoken. The last line is the
 * question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-26 (Wikipedia "2025 Louvre heist"; PBS/AP; Al Jazeera; CBS; Global News): on Sunday
 * 19 October 2025 at about 9:30, half an hour after opening, thieves dressed as workers in hi-vis vests parked a
 * small truck with a furniture lift beside the Louvre on the Seine side and rode it up to a first-floor balcony of
 * the Galerie d'Apollon; they cut the window glass, broke two display cases and took nine pieces of 19th-century
 * royal jewellery, in under eight minutes (about four minutes of it inside). Fleeing, they dropped the Crown of Empress Eugénie
 * (damaged); the Regent diamond in the same gallery was not taken. They tried to set fire to the lift basket and
 * failed, and escaped on scooters. The gallery's camera faced the wrong way; the password for the video
 * surveillance system was reportedly "Louvre". The lift's German maker turned it into a jokey advert that went
 * viral. Two suspects were arrested six days later, one at Charles de Gaulle airport; more were charged later. The
 * jewels were still missing as of August 2026. No suspect is named or shown.
 *
 * Line 0 is the hook, over the lift already rising.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.0, lang: 'en-gb' };

export const LINES = [
  ['Thieves robbed the *Louvre*', 'in broad daylight,', 'with a *furniture lift.*'],
  ['One Sunday morning,', 'half an hour after opening,', 'a little truck parked beside', 'the most famous museum in the world.'],
  ['Two men in *hi-vis vests*', 'rode its lift up to a balcony,', 'like they were *delivering a sofa.*'],
  ['Nobody stopped them.', 'They just looked like *builders.*'],
  ['They cut through a window,', 'smashed two glass cases,', 'and grabbed *nine pieces*', 'of royal jewellery.'],
  ['The whole thing took', 'less than *eight minutes.*', 'Only *four minutes* inside.'],
  ['On the way out,', 'they *dropped a crown.*', 'An actual empress\'s crown,', 'covered in diamonds,', 'just left on the ground.'],
  ['And the most famous diamond in the room,', 'worth even more?', 'They didn\'t *take it at all.*'],
  ['Then they tried to set fire to the lift.', 'That *didn\'t work* either.'],
  ['So how did they get past the cameras?', 'One was pointing *the wrong way.*', 'And the password for the camera system', 'was reportedly…', '*Louvre.*'],
  ['The company that made the lift', 'even turned it into an *advert.*'],
  ['Within a week,', 'police had *arrested suspects.*', 'One was caught at the *airport.*'],
  ['But the jewels?', '*Still missing.*'],
  ['Would you have noticed two men on a furniture lift?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of as captions. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you have noticed? 🕵️💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
