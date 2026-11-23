/*
 * HEXAVO "Everyday tech, explained" #3: how everyone gets the same daily puzzle with nobody sending it, told with our
 * own game, Quiltdoku (iPhone, App Store id6817724600, live 6 Nov 2026). Everyday words; the game is the example, and
 * the only promotion is the line naming it and the end card.
 *
 * Each line is one breath of narration, split into the captions it is timed by (not shown: the scene shows keyword
 * labels). *Stars* mark key words. The last line is the question, said over the end card (QUESTION).
 *
 * Checked on 2026-11-07 against the game's own code (/Volumes/Personal/Quiltdoku):
 * - No server: the daily puzzle is generated on the phone (lib/logic/generator.dart: "the whole mechanism behind a
 *   shared daily puzzle with no server"); there is no network call for puzzles.
 * - Today's date, in the phone's own time zone (lib/util/dates.dart), becomes the text "quiltdoku-daily-2026-11-07",
 *   mixed into one 32-bit number (FNV-1a, lib/logic/rng.dart): for 7 Nov 2026 that number is 2,583,336,729.
 * - "Every puzzle has exactly one answer": while the solver finds a second answer, a clue is made to say more
 *   (generator.dart steps 3-4).
 * - The twist: "dart:math's Random(seed) is not promised to give the same sequence on every platform or SDK version
 *   — and on the web it does not", so the game uses its own generator (mulberry32) (rng.dart).
 * - Free on iPhone, with ads (AdMob); no in-app purchases; not on Google Play, so "on iPhone" only.
 * - "Each day" is true per calendar date where you are; no player numbers are claimed (the game is new).
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Everyone who plays our puzzle game', 'gets the *same puzzle* each day.', 'But *nobody* sends it to their phone.'],
  ['There\'s no server handing it out.', 'Your phone *makes the puzzle itself,*', 'right there, when you open the game.'],
  ['So how does every phone', 'make the *same one?*', 'It starts with *today\'s date.*'],
  ['The date gets turned into one long number,', 'called a *seed.*'],
  ['Think of it like a recipe.', 'Same recipe, same cake.', 'Same seed,', '*same puzzle,*', 'on every phone.'],
  ['Then it checks the puzzle has', 'exactly *one answer.*', 'If there\'s a second answer,', 'it changes the clues', 'until there\'s only one.'],
  ['Here\'s the twist.', 'A phone\'s built-in *random*', 'isn\'t always the same on every device.', 'So we wrote *our own,*', 'just so your puzzle matches everyone else\'s.'],
  ['It\'s called *Quiltdoku,*', 'and every puzzle you solve', 'gets sewn into your *quilt.*', '*Free* on iPhone.'],
  ['Did you know your phone could do that?', 'Yes or no,', 'tell us below.'],
];

/** The question, said over the end card and shown under the follow button. */
export const QUESTION = { line: LINES.length - 1, shown: 'Did you know? Yes or no 👇' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
