/*
 * What is said in the Boaty McBoatface Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Line 0 is the hook: it pops in
 * as a headline with the voice, not as captions.
 *
 * Checked on 2026-10-18 (Wikipedia, "Boaty McBoatface", and its sources; UPI
 * and WTKR, 6 May 2016; Fox News): in March 2016 the Natural Environment
 * Research Council ran an online poll (#NameOurShip) to name the £200 million
 * polar research ship being built at Cammell Laird, Birkenhead. "Boaty
 * McBoatface", suggested by a BBC local radio presenter, won with 124,109
 * votes (33%, against 11% for second place); "Sir David Attenborough" came
 * fifth with about 11,000. On 6 May 2016 the science minister named the ship
 * RRS Sir David Attenborough, and the name Boaty McBoatface went to one of its
 * robot submarines (an Autosub Long Range). On its first mission, from 3 April
 * 2017 south of Chile, Boaty travelled 180 km at depths of up to 4,000 m; with
 * the ship's measurements, its data showed that strengthening winds over the
 * Southern Ocean increase turbulence in the deep ocean, mixing warm and cold
 * water (published in PNAS, 2019). In January–February 2018 it spent 51 hours
 * under Antarctic ice.
 *
 * No real person is shown or named on screen except in the ship's name; the
 * presenter and the minister are "a radio presenter" and "the government".
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo); [chuckle] and the like are his reactions.
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['Britain let the internet', 'name a two hundred million pound ship.|name a *£200 million* ship.', '*Big mistake.*'],
  ['In 2016,|In *2016,*', 'British scientists were building', 'a giant *polar research ship.*'],
  ['So they asked the public', 'to *name it* online.', 'They expected something grand,', 'like a great *explorer.*'],
  ['Then a radio presenter', 'suggested, as a joke,', '[chuckle] Boaty McBoatface.|*Boaty McBoatface.*'],
  ['It won.', 'By a mile.', 'Over a hundred and twenty-four thousand votes.|Over *124,000* votes.'],
  ['More than *ten times*', 'the name that came *fifth:*', '*Sir David Attenborough.*'],
  ['So the government', 'said *no…*'],
  ['and named the ship', '*Sir David Attenborough.*'],
  ['People were *not happy.*', 'So they made a deal:', 'the name would go', 'to the ship\'s little', '*yellow robot submarine.*'],
  ['And then', 'Boaty went to *work.*'],
  ['In 2017,|In *2017,*', 'it dived four thousand metres down|it dived *4,000 metres* down', 'near Antarctica,', 'and travelled a hundred and eighty kilometres.|and travelled *180 km.*'],
  ['Its data showed', 'that stronger Antarctic winds', 'are *churning the deep ocean,*', 'mixing warm water and cold.'],
  ['A *real* scientific discovery.', 'Then it spent', 'fifty-one hours under the ice.|*51 hours* under the ice.'],
  ['So the joke name', 'they *refused…*', 'made a *real discovery.*', 'Boaty McBoatface:', '*scientist.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
