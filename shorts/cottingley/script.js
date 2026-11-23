/*
 * What is said in the Cottingley Fairies Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Line 0 is the hook: it pops in
 * as a headline with the voice, not as captions.
 *
 * Checked on 2026-10-18 (Wikipedia, "Cottingley Fairies", which cites the
 * cousins' 1983 confession in The Unexplained and the National Science and
 * Media Museum, Bradford): in 1917 at Cottingley, near Bradford, cousins Elsie
 * (16) and Frances (9) played by the beck at the bottom of the garden and came
 * back with wet feet, saying they went to see the fairies; Elsie borrowed her
 * father's camera and they returned with a photograph of fairies dancing on a
 * bush. He dismissed them as cardboard cutouts and, after a second photograph,
 * refused to lend the camera again. In 1920 Sir Arthur Conan Doyle, creator of
 * Sherlock Holmes, used the photographs in a Christmas article for The Strand
 * Magazine, which sold out within days. A photography expert called the
 * negatives "entirely genuine, unfaked photographs"; sceptics noted the
 * fairies' "very fashionable hairstyles". In 1983 the cousins admitted the
 * fairies were cardboard cutouts copied from a children's book (Princess
 * Mary's Gift Book) and held up with hatpins; Elsie later said "Two village
 * kids and a brilliant man like Conan Doyle – well, we could only keep
 * quiet." Frances maintained to the end that the fifth photograph was genuine.
 * Both died in the 1980s; the photographs are in the museum in Bradford.
 *
 * The cousins are called "two cousins", not by name. The magazine and the
 * camera makers are left unnamed: no brands.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['Two kids fooled', 'the man who invented Sherlock Holmes', 'with *paper fairies.*'],
  ['In 1917,|In *1917,*', 'in a Yorkshire village', 'called *Cottingley,*', 'two cousins kept coming home', 'with *wet feet.*'],
  ['Their excuse?', 'They had been', 'playing with the *fairies*', 'down by the stream.'],
  ['So they borrowed', 'the camera,', 'and came back', 'with *proof.*'],
  ['Four little fairies,', '*dancing.*'],
  ['Dad took one look', 'and said', '*"Cardboard."*'],
  ['But three years later,', 'the photos reached', '*Sir Arthur Conan Doyle,*', 'the writer of', 'the greatest detective', '*of all time.*'],
  ['And he', '*believed them.*'],
  ['He put the fairies', 'in a famous magazine,', 'and it *sold out*', 'in days.'],
  ['A photo expert', 'called them', '*"entirely genuine."*'],
  ['Others pointed out', 'the fairies had', '*very fashionable hairdos.*'],
  ['Sixty-six years later,|*66* years later,', 'the cousins finally confessed.', 'The fairies were *cardboard,*', 'copied from a *children\'s book,*', 'and held up with *hatpins.*'],
  ['Why keep quiet?', '"Two village kids,', 'and a brilliant man', 'like Conan Doyle,', 'well, we could only', '*keep quiet."*'],
  ['But one of them', 'swore to the end,', 'that the *last photo*', 'was *real.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
