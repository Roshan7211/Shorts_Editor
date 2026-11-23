/*
 * "Kevin": an invented story (NOT a true story, so it is labelled as one). Nobody in it is real. Third person, told by
 * a narrator. A man plans the perfect revenge on his neighbour; every revenge accidentally makes the neighbour happier;
 * the turn is that the neighbour knew from week one and kept the "bird" going because it was the only thing anyone had
 * sent him in years. Last line: "Thanks for the bird."
 *
 * Story card: who wants what = Kevin wants revenge for a ruined birthday. In the way = every revenge backfires kindly.
 * Escalations = the speaker is mistaken for a rare bird -> bird-watchers arrive -> a trophy. Turn = he knew from week one.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['A man spent *three years*', 'planning the perfect *revenge*', 'on his neighbour,'],
  ['and the day it *finally worked,*', 'the neighbour knocked on his door', 'holding a *cake.*'],
  ['It started when the neighbour\'s *fireworks*', 'blew his birthday cake', 'into a hedge,'],
  ['so he hid a *speaker* in that hedge', 'that chirped at *three*', 'every morning.'],
  ['But the neighbour thought', 'it was a *rare bird,*', 'so he named it *Kevin,*'],
  ['and bird-watchers came', 'from *miles* away.'],
  ['So the man made it *louder,*', 'and the street gave the neighbour', 'a *trophy.*'],
  ['So the man switched it *off,*', 'the neighbour looked *heartbroken,*', 'and revenge finally *worked.*'],
  ['Then came the *knock.*'],
  ['The neighbour said,', '"I found your speaker', 'in *week one.*'],
  ['I named him after you, *Kevin,*', 'because it was the only thing', 'anyone had *sent me* in years."'],
  ['Then he held out the cake.', 'The icing said:', '*Thanks for the bird.*'],
  ['Would you have forgiven him?', 'Tell me in the comments.'],
];
export const QUESTION = { line: LINES.length - 1, shown: 'Would you forgive him? 🐦💬' };

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '').replace(/\*/g, '');
/** A caption as it is shown, keeping the *stars* so the captions can colour those words. */
export const styled = (caption) => caption.split('|').pop().replace(/\s*\[[a-z ]+\]\s*/gi, '');
