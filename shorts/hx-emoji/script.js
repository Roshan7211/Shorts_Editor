/*
 * HEXAVO shortcut series #2: the emoji keyboard (12 Nov 2026). Windows-led this time; a sunny café, a laptop.
 *
 * Checked on 2026-11-12:
 * - Windows: "During text entry, press Windows key + . (period). The emoji keyboard appears." "Select an emoji with the
 *   mouse or keep typing to search" (Microsoft support, "Windows keyboard tips and tricks"). The panel also has GIFs
 *   and Kaomoji (not claimed). "Win + ;" is NOT on Microsoft's page, so it is left out.
 * - Mac: "press Control-Command-Space bar" to open the Character Viewer (Apple Mac User Guide, "Use emoji and symbols
 *   on Mac", mchlp1560). The Globe/Fn-key way depends on settings and the keyboard, so it is left out.
 * - Spoken "full stop" (UK) for the period key; the key shows ".".
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Still copying emojis from your phone?'],
  ['On Windows,', 'press the Windows key,', 'and full stop.'],
  ['Boom.', 'Every emoji, right there.'],
  ['Just start typing to find one.'],
  ['On a Mac,', 'it\'s Control,', 'Command,', 'Space.'],
  ['Works in any app you\'re typing in.'],
  ['Save this,', 'and send this to a friend who needs it.'],
];

export const QUESTION = { line: LINES.length - 1, shown: 'Send this to a friend 💬' };

export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
export const shown = (caption) => caption.split('|').pop();
