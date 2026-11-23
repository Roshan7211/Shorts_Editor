/*
 * What is said in the Veronika Short ("the first cow proven to use a tool"), and how it is captioned.
 *
 * Each line is one breath of narration. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Captions are shown one word at a time (see scene.js).
 *
 * Checked on 2026-10-19 (Current Biology, 19 January 2026, Osuna-Mascaró & Auersperg, University of Veterinary
 * Medicine, Vienna; reported by Popular Science, Countryfile, Smithsonian, Scientific American, NPR, AV Club):
 * Veronika is a 13-year-old Swiss Brown cow kept as a pet (not for milk or meat) by an organic farmer and baker
 * in Nötsch im Gailtal, Carinthia, Austria. More than ten years ago he saw her pick up sticks in her mouth to
 * scratch herself, filmed it and sent it to the cognitive biologist Alice Auersperg, who said it was clearly not
 * accidental. The researchers laid a deck brush on the ground in random orientations over seven sessions of ten
 * trials (70) and found she chose the bristle end for the thick skin of her back and the smooth handle for soft,
 * sensitive areas of her underside: using two ends of one tool for different jobs, convincingly shown before
 * only in humans and chimpanzees. It is the first experimentally documented tool use in cattle. Gary Larson's
 * 1982 Far Side cartoon "Cow Tools" joked about cows making tools (named in the coverage, e.g. AV Club).
 *
 * Line 0 is the hook: the twist first. The last line is the question, shown under the follow button.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['Scientists thought', 'only *humans and chimps*', 'could do this.', 'Then they met *Veronika.*'],
  ['Veronika is a *cow.*', 'She lives on a little farm', 'in the mountains of *Austria,*', 'and she\'s *thirteen.*'],
  ['She doesn\'t make milk.', 'She\'s a *pet.*', 'And like every cow,', 'she gets *itchy.*'],
  ['Most cows just rub against a fence.', 'Veronika', 'picked up a *stick.*'],
  ['She held it in her mouth,', 'and *scratched her own back.*'],
  ['Her owner filmed it,', 'and sent the video', 'to *scientists* in Vienna.', 'They took one look', 'and said', 'this was *no accident.*'],
  ['So they came to the farm,', 'put a *broom* on the ground,', 'and watched.', '*Seventy* times.|*70* times.'],
  ['For her tough back,', 'she grabbed the *bristles.*', 'For her soft belly,', 'she flipped it round', 'and used the *smooth handle.*'],
  ['One tool.', '*Two ends.*', 'Each one picked', '*on purpose.*'],
  ['Until now,', 'only *humans and chimpanzees*', 'had been proven', 'to do that.'],
  ['She\'s the first cow ever', 'shown to *use a tool,*', 'and now she\'s in', 'a *science journal.*'],
  ['Back in nineteen eighty-two,|Back in *1982,*', 'a famous cartoon', 'joked about *cow tools.*', 'Forty-four years later,|*44 years* later,', 'a cow made it *real.*'],
  ['Veronika doesn\'t know she\'s famous.', 'She\'s just', '*very* good', 'at being *itchy.*'],
  ['What\'s the smartest thing your pet has ever done?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of word by word. */
export const QUESTION = { line: LINES.length - 1, shown: 'Smartest thing your pet\'s done? 💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
