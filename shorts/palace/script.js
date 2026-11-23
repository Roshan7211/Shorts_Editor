/*
 * What is said in "Buckingham Palace has a secret door", and how it is captioned (the captions are not shown: they
 * time the narration only; Roshan, 28 Oct 2026).
 *
 * Each line is one breath of narration, written as the captions it is shown in. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it is spoken. The last line is the
 * question, said over the follow button and shown under it (QUESTION).
 *
 * Chosen for demand (Roshan, 31 Oct 2026): "See a hidden door in Buckingham Palace" has 714K views; "20 Secrets
 * Buckingham Palace Is Hiding" 5.3M. Checked on 2026-10-31 (Woman & Home and Hello! on the palace's secret rooms;
 * Things to Do in London, Tootbus, Golden Tours, Londonist; Wikipedia "Buckingham Palace" and "Buckingham Palace
 * Garden"; Royal Collection Trust; royal.uk "The Royal Family and bees"; Country Life): the White Drawing Room has a
 * door disguised as a mirror and a cabinet, through which the royal family enter discreetly before formal
 * occasions; the palace has 775 rooms including 78 bathrooms; it has a post office, a chapel, a cinema and a
 * swimming pool (1938); over 350 clocks are kept by full-time clockmakers; beehives on the island in the lake make
 * honey for the royal kitchens; the east front was refaced in Portland stone in 1913, while the King was away for
 * the summer. No real person is shown.
 */
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['Buckingham Palace has a *secret door…*', 'hiding in plain sight.'],
  ['In the White Drawing Room,', 'there\'s a giant *mirror,*', 'with a gold cabinet underneath.'],
  ['But push it…', 'and the whole thing *swings open.*'],
  ['Behind it is a *hidden passage*', 'from the royal family\'s private rooms.'],
  ['So at big receptions,', 'the royals don\'t come in through the door', 'like everyone else.', 'They step out of *the mirror.*'],
  ['And that\'s not its only secret.', 'It has seven hundred and seventy-five rooms…|It has *775 rooms…*', 'seventy-eight of them, *bathrooms.*|*78* of them, *bathrooms.*'],
  ['There\'s a *post office,*', 'a chapel,', 'a *cinema,*', 'and a *swimming pool.*'],
  ['Over three hundred and fifty clocks…|Over *350 clocks…*', 'and keeping them all on time', 'is someone\'s *full-time job.*'],
  ['There are *bees* living on an island in the lake,', 'making honey for the *royal kitchen.*'],
  ['And the famous front you know?', 'It was put on in a *single summer…*', 'while the King was *away.*'],
  ['What would you do if you found a secret door?', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Found a secret door? 🚪💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
