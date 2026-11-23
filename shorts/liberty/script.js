/*
 * What is said in "What's inside the Statue of Liberty?", and how it is captioned (the captions are not shown: they
 * time the narration only; Roshan, 28 Oct 2026).
 *
 * Each line is one breath of narration, written as the captions it is shown in. *Stars* mark the words a caption
 * colours; `said|shown` is for a caption that reads differently from how it is spoken. The last line is the
 * question, said over the follow button and shown under it (QUESTION).
 *
 * Chosen for demand (Roshan, 30 Oct 2026): "What's inside the Statue of Liberty" has a 14.8M-view video and a
 * 14M-view Short. Checked on 2026-10-30 (NPS "Statue of Liberty Facts"; NPR "7 obscure facts"; PBS Nova; CNN fast
 * facts): the copper skin is 3/32 inch (about 2.4 mm) thick; Eiffel and Company engineered the iron framework, a
 * central pylon with the skin hung from flexible iron armature bars; the statue sways about 3 inches (7.6 cm) in the
 * wind and the torch about 5 inches; 377 steps to the crown, up a double-helix spiral staircase (up and down never
 * meet); the crown has 25 windows; a ladder inside the arm leads to the torch, closed to the public since 1916; the
 * copper was reddish-brown and turned green within about twenty years.
 */
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['What\'s inside the Statue of Liberty?', 'Let\'s *open her up.*'],
  ['Her skin is copper…', 'less than two and a half millimetres thick.|less than *2.5 mm* thick.', 'Thinner than *two coins.*'],
  ['So what holds her up?', 'A giant *iron skeleton…*', 'built by the same engineer as the *Eiffel Tower.*'],
  ['The skin isn\'t stuck on.', 'It *hangs* from flexible iron bars,', 'so she can *move.*'],
  ['And she does.', 'In a strong wind,', 'she *sways* about seven centimetres.|she *sways* about 7 cm.', 'Her torch sways *even more.*'],
  ['To reach the crown,', 'you climb', 'three hundred and seventy-seven steps.|*377 steps.*'],
  ['Up a spiral so tight,', 'the way up and the way down', 'twist around each other…', 'and *never meet.*'],
  ['At the top:', 'twenty-five windows,|*25 windows,*', 'looking out over *New York.*'],
  ['And up her arm?', 'A ladder to the *torch.*', 'Closed to visitors', 'for over *a hundred years.*'],
  ['And all that copper', 'started out *shiny brown.*', 'It took about twenty years', 'to turn *green.*'],
  ['Would you climb all three hundred and seventy-seven steps?|Would you climb all *377 steps?*', 'Tell me in the comments.'],
];

/** The question, said under the follow button at the end and shown beneath it. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you climb all 377? 🗽💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
