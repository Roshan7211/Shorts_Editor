/*
 * What is said in "What if you had to build a lighthouse in the sea?", and how it is captioned.
 *
 * Each line is one breath of narration. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Captions are shown one word at a time (see scene.js).
 *
 * Checked on 2026-10-19 (Trinity House "Eddystone Lighthouse"; Wikipedia "Henry Winstanley", "Henry Hall
 * (lighthouse keeper)", "Eddystone Lighthouse"; Royal Society blog "Smeaton's beacons"; Grace's Guide):
 * The Eddystone Rocks lie about nine miles south-west of Rame Head, off Plymouth, and wrecked many ships.
 * Henry Winstanley, an engraver and showman (his "Waterworks" was a paying attraction), built the first
 * lighthouse on them, lit on 14 November 1698: a wooden octagonal tower, much decorated. He was recorded as
 * wishing to be inside it during "the greatest storm there ever was"; he was there making repairs when the
 * Great Storm of November 1703 destroyed it, and he and the others in it were lost. John Rudyerd's tower
 * (lit 1708/09) was a wooden cone weighted with courses of stone; on 2 December 1755 its lantern roof caught
 * fire. The keeper Henry Hall, 94, said molten lead from the roof fell into his mouth; Dr Spry did not believe
 * him, until after Hall died on the twelfth day a lump of lead of about 200 g was found in his stomach (reported
 * to the Royal Society). John Smeaton's tower, shaped after an oak tree (wide base, low centre of gravity), of
 * dovetailed granite blocks set with hydraulic lime that sets under water, was first lit on 16 October 1759 by
 * a chandelier of 24 candles. It stood for over 120 years, until the rock beneath it was found to be cracking;
 * its upper part was taken down and rebuilt on Plymouth Hoe as Smeaton's Tower, open to visitors.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['If ships keep smashing into a rock', 'nine miles out at sea,', 'you put a *light* on it.'],
  ['So in sixteen ninety-eight,|So in *1698,*', 'a showman called Henry Winstanley', 'builds a *wooden tower*', 'covered in fancy decorations.'],
  ['He was so proud of it,', 'he wished he could be inside it', 'during *the greatest storm there ever was.*'],
  ['In seventeen oh three,|In *1703,*', 'he got his *wish.*', 'The Great Storm took the lighthouse,', 'and Winstanley *with it.*'],
  ['So you build it *heavier.*', 'A wooden tower', 'packed with *stone* to weigh it down.', 'It stands for nearly fifty years.'],
  ['Until the candles', 'set the roof on *fire.*'],
  ['The keeper, aged *ninety-four,*', 'looked up,', 'and swallowed *molten lead.*', 'His doctor didn\'t believe him,', 'until he found it *in his stomach.*'],
  ['So you build it from *stone.*', 'John Smeaton copies the shape', 'of an *oak tree.*', 'Wide at the bottom,', 'narrow at the top.'],
  ['Every granite block is cut', 'to *lock* into the next,', 'like a *jigsaw,*', 'with a cement that sets *underwater.*'],
  ['In seventeen fifty-nine,|In *1759,*', 'he lights *twenty-four candles*|he lights *24 candles*', 'and the tower doesn\'t budge', 'for over *a hundred and twenty years.*|for over *120 years.*'],
  ['In the end,', 'the rock wore out', '*before the lighthouse did.*'],
  ['So they took it apart', 'and rebuilt it on *Plymouth Hoe,*', 'where you can still *climb it today.*'],
  ['Congratulations.', 'You built a *lighthouse.*'],
  // The sign-off question, spoken over the follow button and shown under it (not as a word caption): the
  // comment prompt that used to be pinned under the video.
  ['Would you live in a lighthouse?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of word by word. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you live in a lighthouse? 💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
