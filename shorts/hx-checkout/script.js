/*
 * HEXAVO "Everyday tech, explained" #2: "Unexpected item in the bagging area" (TikTok @hexavo.co.uk, script approved
 * 7 Nov 2026). Everyday words on purpose: "moans", "told off", "doesn't add up", VAR.
 *
 * Each line is one breath of narration, split into the captions it is timed by (not shown: the scene shows keyword
 * labels). *Stars* mark key words; `said|shown` is for text that reads differently from how it is spoken. The last
 * line is the question, said over the end card (QUESTION).
 *
 * Checked on 2026-11-07 (rules: shorts/HEXAVO_FORMAT.md):
 * - Scales under the bagging area check each increase in weight against an expected range for the item just
 *   scanned, looked up from a table or database; outside it, staff are called (patent applications US 2008/0121702,
 *   EP1736945; US 7,841,522 exists only to handle items too light for the scale).
 * - Leaning on it, putting a handbag down or lifting a bag early changes the weight: follows from the above, and
 *   matches shoppers' and explainers' accounts (bigtechquestion.com, 2017).
 * - A bag of sugar is 1 kg in the UK (the tin of beans was dropped: the scale feels the tin too).
 * - Sainsbury's and Tesco cameras above self-checkouts "show shoppers a replay if items are not scanned correctly";
 *   the press called them "VAR-style" (AOL/Independent). No supermarket is named in the video.
 * - Left out: the 2014 "83% find it annoying" survey (old) and "machines learn new weights" (forum only).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Unexpected item in the bagging area.', 'We\'ve all heard it.', 'But how does the machine actually *know?*'],
  ['There\'s a set of *scales*', 'hidden under the bagging area.', 'Every time you scan something,', 'the machine looks up', 'how much it *should* weigh.'],
  ['Scan a bag of sugar,', 'and it expects about a *kilo*', 'to land in your bag.'],
  ['Right weight?', '*Beep,* carry on.', 'Wrong weight?', 'Everything *stops.*'],
  ['That\'s why it moans', 'when you lean on it,', 'put your handbag down,', 'or lift a bag off too early.', 'The numbers just don\'t *add up.*'],
  ['And some things are too *light* to notice,', 'like a birthday card.', 'So it asks you to put it in the bagging area,', 'when it\'s *already there.*'],
  ['So it\'s not calling you a thief.', 'It\'s just checking the *maths.*'],
  ['Here\'s the twist.', 'Some supermarkets are now adding *cameras*', 'above the tills.', 'Miss a scan,', 'and the screen shows you a *replay.*', 'Like V-A-R,|Like VAR,', 'for your shopping.'],
  ['Has a self-checkout ever told you off?', 'Yes or no,', 'tell us below.'],
];

/** The question, said over the end card and shown under the follow button. */
export const QUESTION = { line: LINES.length - 1, shown: 'Ever been told off by one? 👇' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
