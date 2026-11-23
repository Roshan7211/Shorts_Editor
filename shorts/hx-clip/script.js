/*
 * HEXAVO shortcut series #3: get back what you copied (clipboard history on Windows; Paste and Match Style on a Mac).
 * A teaching video, not trivia (Roshan, 15 Nov 2026). Script approved 15 Nov 2026.
 *
 * Checked on 2026-11-15, official pages:
 * - Microsoft, "Clipboard in Windows" (support.microsoft.com ... c436501e): "To turn your clipboard on for the first
 *   time, select Windows logo key + V, and then select Turn on." "Your clipboard history is limited to 25 copied
 *   entries." "Clipboard history gets cleared each time you restart your PC, except for the items you've pinned."
 *   "You can paste multiple items from your clipboard history." (The page doesn't say "click to paste", so the voice
 *   says "ready to paste".)
 * - Microsoft, "Keyboard shortcuts in Windows": Windows key + V "Open the clipboard history"; "isn't turned on by default".
 * - Apple, "Mac keyboard shortcuts" (en-gb/102650, published 15 Sep 2026): Option-Shift-Command-V "Paste and Match
 *   Style – apply the style of the surrounding content to the item pasted within that content."
 * - The Mac's own clipboard history (Spotlight) is NOT taught: Apple's page names it but gives no steps.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Windows can remember your last twenty-five copies.', 'Here\'s how to get them back.'],
  ['Press Windows and V,', 'and turn on clipboard history.'],
  ['Now Windows and V shows your recent copies,', 'ready to paste.'],
  ['Pin the ones you use a lot.', 'They stay, even after a restart.'],
  ['On a Mac,', 'press Option, Shift, Command and V.', 'It pastes in the same style as the text around it.'],
  ['Which one will you try first?', 'Tell us in the comments.'],
];

export const QUESTION = { line: LINES.length - 1, shown: 'Which will you try first? 👇' };

export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
export const shown = (caption) => caption.split('|').pop();
