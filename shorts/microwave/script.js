/*
 * What is said in "The microwave was invented because a chocolate bar melted", and how it is captioned. The second
 * "things in your house" story: told to *you*, something happening from the first frame, no year in the first ten
 * seconds, a turn every few seconds, about 3.5 words a second, how it works, and a surprise you can try at home.
 *
 * Each line is one breath of narration, written as the captions it is shown in: one caption on screen at a time.
 * *Stars* mark the words a caption colours; `said|shown` is for a caption that reads differently from how it is
 * spoken. The last line is the question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-23:
 * - Wikipedia "Percy Spencer"; History.com "How the microwave was invented by accident"; Lemelson-MIT; IEEE Spectrum
 *   "A history of the microwave oven"; Guinness World Records "First microwave": Spencer, a Raytheon engineer, was
 *   building magnetrons for radar; the story goes that a candy bar in his pocket melted as he stood by an active radar
 *   set (sources give 1945 or 1946, so the script says "just after the war"); he then popped popcorn with it; a
 *   follow-up test with an egg in a kettle exploded in a co-worker's face (Wikipedia; History.com mentions only an egg
 *   test, so it is told as "the story goes"). Raytheon filed the patent on 8 October 1945.
 * - The magnetron that made the radar waves was invented by John Randall and Harry Boot at the University of
 *   Birmingham in 1940 (Wikipedia "Cavity magnetron"; Lemelson says Spencer did not invent it but mass-produced it).
 * - The first Radarange (1947): about 340 kg (750 lb), roughly 1.7-1.8 m tall (sources say 5.5-6 ft, so "as tall as
 *   a man"), water-cooled (APS News, Oct 2015), about $5,000 (IEEE Spectrum; Lemelson says $3,000, so "thousands").
 * - How it works: the oven's waves, at 2,450 MHz, turn water molecules back and forth billions of times a second and
 *   the jostling heats the food; metal walls reflect the waves into a standing pattern of hot and cold spots, which is
 *   why the plate turns. The door's metal mesh has holes of 1-2 mm, the waves are about 12 cm long, so they cannot
 *   get through while light can (The Straight Dope; Tasting Table).
 * - The speed-of-light experiment (Open University OpenLearn; Scouts UK; Duluth News Tribune "Astro Bob"): with the
 *   turntable stopped, chocolate melts in spots about 6 cm apart, half a wavelength; 12 cm x 2,450,000,000 per second
 *   = about 294,000 km per second, close to the speed of light (299,792 km/s). The frequency is on the label.
 *
 * Line 0 is the hook.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.12, lang: 'en-gb' };

export const LINES = [
  ['You use it every day.', 'But the microwave', 'was invented', 'because a *chocolate bar*', "melted in a man's *pocket.*"],
  ['Just after the war,', 'an engineer called', '*Percy Spencer*', 'was building *radar*', 'in America.'],
  ['The part that made', 'the radar waves', 'was invented', 'in *Birmingham.*'],
  ['One day he stood', 'next to a running radar,', 'and the chocolate', 'in his pocket', 'turned to *goo.*'],
  ['Most people would', '*wash their trousers.*', 'Percy got', 'some *popcorn.*'],
  ['It *popped.*', 'So his team', 'tried an *egg.*', 'The story goes,', 'it *exploded*', "in a colleague's *face.*"],
  ['So they built it', 'a box.', 'The first microwave', 'was *as tall as a man,*', 'weighed *340 kilos,*', 'and needed', 'a *water pipe*', 'to keep it cool.'],
  ['It cost', '*thousands of dollars.*', 'Nobody had one', '*at home.*'],
  ["Here's how", '*yours* works.', 'It fires', '*invisible waves*', 'that flip the water', 'in your food', '*billions* of times', 'a second.', 'All that jiggling', 'is *heat.*'],
  ['The metal walls', 'bounce the waves around,', 'so some spots', 'get *hot,*', 'and some', 'stay *cold.*', "That's why", 'the plate *spins.*'],
  ['And the dots', 'on the door?', 'A *metal mesh.*', 'Light fits through', 'the holes.', 'The waves', 'are *too big.*'],
  ['Now try this.', 'Take the plate *out,*', 'and warm', 'a bar of chocolate', 'for *twenty seconds.*'],
  ['It melts in spots', 'about *six centimetres*', 'apart.', 'Double it,', 'times the number', 'on the *back*', 'of your microwave,', "and you've just measured", 'the *speed of light.*'],
  ['What in your house', 'should I explain next?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of as captions. */
export const QUESTION = { line: LINES.length - 1, shown: 'What in your house next? 🏠💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
