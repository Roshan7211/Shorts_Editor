/*
 * What is said in "Bubble wrap was meant to go on your walls", and how it is captioned. The first of the "things in
 * your house" series: told to *you*, something happening from the first frame, no year in the first ten seconds,
 * a turn every few seconds, about 3.5 words a second, how it works, and a running counter (bubbles popped) at the top.
 *
 * Each line is one breath of narration, written as the captions it is shown in: one caption on screen at a time.
 * *Stars* mark the words a caption colours; `said|shown` is for a caption that reads differently from how it is
 * spoken. The last line is the question, said over the follow button and shown under it (QUESTION).
 *
 * Checked on 2026-10-23:
 * - Wikipedia "Bubble wrap": invented in 1957 by Alfred Fielding and Marc Chavannes, "attempting to create a
 *   three-dimensional plastic wallpaper"; the idea failed; Sealed Air co-founded by Fielding in 1960; one of the
 *   first big uses was "the shipping of the new IBM 1401 computers to customers" (1960); "The last Monday of January
 *   was designated as Bubble Wrap Appreciation Day" after a Bloomington, Indiana radio station received microphones
 *   packed in it and broadcast the popping; in 2015 Sealed Air's iBubble Wrap, bubbles "connected in strips", which
 *   "cannot be 'popped'".
 * - Mental Floss, "The original purpose of bubble wrap": a New Jersey machine shop; two plastic shower curtains
 *   sealed together with a heated machine; plastic so the wallpaper would be easy to clean; the 2015 version drew
 *   a backlash and the company said it would keep making the classic.
 * - Fortune, 2 Jul 2015 ("Bubble Wrap is not poppable"): Sealed Air said the original "isn't going anywhere".
 * - Mental Floss: the patent application called it "laminated cushioning material". Fortune/Dezeen 2015: the new kind
 *   ships flat and is inflated on site.
 * - How it cushions: each sealed bubble is trapped air; squeezed, the air compresses and pushes back, spreading and
 *   soaking up the force of a knock before it reaches what is wrapped.
 * Left out as unconfirmed: the greenhouse-insulation attempt (one source only) and the clouds-from-a-plane story.
 * The IBM 1401's processor was a cabinet about 1.5 m tall; "the size of a wardrobe" is fair.
 *
 * Line 0 is the hook.
 */
export const SPEAKER = { voice: 'bf_emma', speed: 1.12, lang: 'en-gb' };

export const LINES = [
  ["You've popped", '*thousands* of these.', 'But bubble wrap', 'was meant to go', 'on your *walls.*'],
  ['Two engineers', 'in *New Jersey*', 'wanted wallpaper', 'with *texture.*', 'Plastic,', 'so you could', '*wipe it clean.*'],
  ['So they took', 'two *shower curtains*', 'and sealed them together', 'with *heat.*'],
  ['But air got *trapped.*', 'The sheet came out', 'covered in *bubbles.*'],
  ['They sold it', 'as wallpaper', '*anyway.*'],
  ['Nobody bought it.', 'Would *you* lean on a wall', 'that *pops?*'],
  ['For *three years,*', 'the rolls just', '*piled up.*'],
  ['Then they had', 'a *new idea.*', 'What if the bubbles', "aren't *decoration...*", "they're *cushions?*", 'Each bubble is', 'a tiny *pillow of air.*', 'Squash it,', 'and the air', '*pushes back,*', 'so the bump never reaches', "what's *inside.*"],
  ['Their patent', 'called it', '*laminated*', '*cushioning material.*', 'Catchy.'],
  ['IBM had built', 'a new *computer,*', 'the size of a *wardrobe.*', 'And it had to reach', 'customers *in one piece.*'],
  ['So they *wrapped it*', 'in bubbles.', 'It arrived *safe,*', 'and bubble wrap', 'finally *took off.*'],
  ['Years later,', 'a radio station', 'in *Indiana*', 'got some microphones', 'packed in it,', 'and *popped it*', '*live on air.*'],
  ['Now the last Monday', 'of January', 'is *Bubble Wrap*', '*Appreciation Day.*'],
  ['And when the company made', 'a version', "that *doesn't pop,*", 'shipped flat', 'and blown up', 'where it was used,', 'people were', 'so *upset,*', 'the company promised', 'to keep the *old one.*'],
  ['So next time', 'you pop one,', "you're popping", 'a *failed wallpaper.*'],
  ['What in your house', 'should I explain next?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of as captions. */
export const QUESTION = { line: LINES.length - 1, shown: 'What in your house next? 🏠💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
