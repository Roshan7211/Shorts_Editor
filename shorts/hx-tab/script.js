/*
 * HEXAVO shortcut series #1: reopen a closed tab (TikTok @hexavo.co.uk, 12 Nov 2026). Voice + big 3D keys; hook from 0.0 s.
 *
 * Each line is one breath of narration, split into the captions it is timed by (not shown: the scene shows the keys).
 * The last line is the end card's line (QUESTION).
 *
 * Checked on 2026-11-12:
 * - Chrome: Ctrl+Shift+T (Windows) / Cmd+Shift+T (Mac) reopens closed tabs, again and again in the order they closed
 *   (How-To Geek; CNET via Yahoo; if the last thing closed was a window, the window comes back instead: left out).
 * - Safari: "Reopen the last tab you closed: Shift-Command-T" (Apple support, Safari keyboard shortcuts); repeatable
 *   (iGeeksBlog).
 * - Edge: "Reopen the last closed tab: Ctrl+Shift+T"; "pressing it again will open other closed tabs in reverse order"
 *   (Microsoft support + Edge Learning Center); Command+Shift+T on Mac.
 * - Firefox: Ctrl+Shift+T / Cmd+Shift+T, "Undo Close Tab" (Mozilla bugzilla 344736, support forum).
 * - Browser names are said, never shown as logos; the browser on screen is made up.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Closed a tab by mistake?'],
  ['Press Command,', 'Shift,', 'T.'],
  ['It\'s back!'],
  ['Press it again,', 'and the one before', 'comes back too.'],
  ['On Windows,', 'it\'s Control,', 'Shift,', 'T.'],
  ['Works in Chrome, Safari, Edge and Firefox.'],
  ['Save this,', 'so you never lose a tab again.'],
];

/** The end line, said over the end card and shown under the follow button. */
export const QUESTION = { line: LINES.length - 1, shown: 'Save this for later 🔖' };

export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
export const shown = (caption) => caption.split('|').pop();
