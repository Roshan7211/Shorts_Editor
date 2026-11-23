/*
 * What is said in the Pig War Short, and how it is captioned.
 *
 * Each line is one breath of narration, written as the captions it is shown
 * in. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Line 0 is the hook: it is
 * shown as a headline from the first frame, not as captions.
 *
 * Checked on 2026-10-17 (Wikipedia, "Pig War (1859)", and the US National
 * Park Service's San Juan Island National Historical Park): the 1846 Oregon
 * Treaty put the border down "the middle of the channel" between the mainland
 * and Vancouver Island, and two straits (Haro and Rosario) could be meant; on 15 June 1859,
 * on San Juan Island, claimed by both the US and Britain, an American farmer
 * shot a pig that kept eating his potatoes; it belonged to the Hudson's Bay
 * Company's Irish farmhand. He offered $10, the owner wanted $100. When the
 * British threatened to arrest him, the US Army sent 66 soldiers, which grew
 * to 461 men and 14 cannons, against five Royal Navy warships with 70 guns and
 * 2,140 men. Rear Admiral Baynes refused to start a war between two great
 * nations "over a squabble about a pig". The two sides then shared the island
 * for 12 years, visiting each other's camps for national holidays and holding
 * athletic competitions; in 1872 a commission under the German Emperor,
 * Wilhelm I, gave it to the US. US park rangers still raise the Union Jack at
 * the old British camp every day. No one was hurt; only the pig died.
 *
 * The farmer and the farmhand are left unnamed (private people), and the
 * shooting is never shown: the pig goes off to a cartoon heaven.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo); [chuckle] and the like are his reactions.
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['This pig', 'nearly started', 'a *war.*'],
  ['In 1859,|In *1859,*', 'a little island', 'off the Pacific coast', 'was claimed by *both.*', 'The treaty said', 'the border ran down', '"the channel".', 'There were *two.*'],
  ['One morning,', 'an American farmer', 'found a pig', 'eating his *potatoes.*'],
  ['He lost his temper,', '[sigh] and the pig|and the pig', '*lost its life.*'],
  ['Its owner worked', 'for a *British* company.', 'The farmer offered', '*ten dollars.*|*$10.*', 'The owner wanted', '*a hundred.*|*$100.*'],
  ['The British', 'threatened to *arrest him.*', 'So the Americans', 'sent *soldiers.*'],
  ['Sixty-six soldiers|*66* soldiers', 'became *four hundred and sixty-one,*|became *461,*', 'with *fourteen cannons.*|with *14 cannons.*'],
  ['Britain answered', 'with *five warships,*', 'seventy guns,|*70 guns,*', 'and over *two thousand men.*|and over *2,000 men.*'],
  ['Then the British admiral', 'refused to start a war', '[chuckle] "over a squabble|"over a *squabble*', 'about a *pig."*'],
  ['So both sides', 'just *shared* the island.', 'For *twelve years.*|For *12 years.*', 'They held', '*sports days* together,', 'and celebrated', "each other's *holidays.*"],
  ['In the end,', 'the *German Emperor*', 'was asked to decide,', 'and gave it', 'to *America.*'],
  ['But to this day,', 'American park rangers', 'raise the *British flag* there,', '*every morning.*'],
  ['Total casualties?', 'One pig. [laugh]|*One pig.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
