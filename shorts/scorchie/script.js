/*
 * What is said in "This skyscraper melted a car" (the Walkie-Scorchie), and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown in: one caption on screen at a time.
 * *Stars* mark the words a caption colours; `said|shown` is for a caption that reads differently from how it is
 * spoken. The last line is the question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-20 (Wikipedia "20 Fenchurch Street"; NBC News 4 Sep 2013; National Geographic 4 Sep 2013;
 * Today I Found Out; GTspirit on the Carbuncle Cup): 20 Fenchurch Street in the City of London, 160 m, wider at
 * the top, nicknamed the Walkie-Talkie, designed by Rafael Viñoly. In summer 2013, while it was being built, its
 * concave south face focused sunlight onto the streets below for up to two hours a day; spot readings of 91 °C
 * and 117 °C. Martin Lindsay's Jaguar XJ, parked on Eastcheap for about an hour, had its wing mirror, badge and
 * panels melted; the owner was paid £946 for repairs. A barbershop said its carpet was set alight. City A.M.'s
 * Jim Waterson fried an egg on the pavement in the beam and ate it. The press called it the "Walkie-Scorchie".
 * In 2010 guests at Viñoly's Vdara hotel in Las Vegas had complained of its curved facade melting plastic and
 * singeing hair (staff called it the "death ray"). A temporary screen went up in 2013 and a permanent sunshade
 * in 2014. In 2015 it won the Carbuncle Cup for the worst new building in the UK. The Sky Garden at the top
 * (floors 35-37, opened January 2015) is free to visit, booked ahead.
 *
 * Line 0 is the hook: the ending first, over the car in the beam.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.0, lang: 'en-gb' };

export const LINES = [
  ['This skyscraper', '*melted a car.*'],
  ['In 2013,|In *2013*,', 'London was building', 'a shiny new tower,', 'fatter at the top', 'than at the bottom.'],
  ['So Londoners called it', 'the *Walkie-Talkie.*'],
  ['But its front was *curved,*', 'and covered in *glass.*', 'And a curved mirror', 'does one thing', '*really* well.'],
  ['It *focuses sunlight.*'],
  ['One man parked his Jaguar', 'across the road', 'for about *an hour.*'],
  ['When he came back,', 'his wing mirror', 'had *melted.*', 'So had the *badge.*'],
  ['Down the street,', 'a barbershop', 'found its carpet', '*on fire.*'],
  ['So a reporter', 'took a frying pan outside,', 'and *fried an egg*', 'on the pavement.', 'Then he *ate it.*'],
  ['The beam hit', 'over ninety degrees.|over *90°C.*', 'The papers called it', 'the *Walkie-Scorchie.*'],
  ['And the architect?', 'His hotel in *Las Vegas*', 'had done the *same thing*', 'three years earlier.'],
  ['So they paid for the Jaguar,', 'and bolted on', 'a *giant sunshade.*'],
  ['Two years later,', 'it won an award', 'for the *worst new building*', 'in Britain.'],
  ['But on top', "there's a *free garden*", 'with one of the best views', 'in London.'],
  ["Just don't", '*park underneath it.*'],
  ['Would you have parked there?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of as captions. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you have parked there? 🚗💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
