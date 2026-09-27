/**
 * Shared vocabulary for the Marketing tab's storyboards.
 *
 * Storyboards are written offline by `plan.ts` — no model, no API key, no
 * cost. These are the pieces the planner, the sanitiser and the renderer
 * agree on.
 */

export const PILL_ICONS = [
  'sparkle', 'brush', 'trace', 'print', 'bolt', 'heart', 'star', 'shield', 'clock', 'chat',
  'camera', 'download', 'globe', 'lock', 'chart', 'check', 'sun', 'cloud', 'music', 'gift',
  'bell', 'calendar', 'map', 'search', 'users', 'play', 'book', 'palette', 'umbrella', 'shirt',
] as const;

/** Spoken words per second for Kokoro at speed 1.0, measured on ad copy. */
export const WORDS_PER_SECOND = 2.3;

/** Which pill icon suits a feature, by the words in it. First match wins. */
export const ICON_WORDS: [RegExp, (typeof PILL_ICONS)[number]][] = [
  [/\b(trac\w*|lesson|learn\w*|practi[cs]e|course|tutorial|guide\w*|step)/i, 'trace'],
  [/\b(print\w*|stencil|pdf|export)/i, 'print'],
  [/\b(design\w*|draw\w*|paint\w*|creat\w*|edit\w*|brush|canvas|sketch)/i, 'brush'],
  [/\b(colou?r|palette|theme|style)/i, 'palette'],
  [/\b(rain\w*|storm\w*|shower\w*|umbrella|wet)/i, 'umbrella'],
  [/\b(laundry|washing|clothes|shirt|wardrobe|outfit|fashion)/i, 'shirt'],
  [/\b(weather|sun\w*|forecast|outside|dry\w*)/i, 'sun'],
  [/\b(cloud|sync|backup)/i, 'cloud'],
  [/\b(remind\w*|alert|notif\w*)/i, 'bell'],
  [/\b(time|timer|schedul\w*|hour|minute|fast|quick|instant)/i, 'clock'],
  [/\b(calendar|date|plan\w*|event)/i, 'calendar'],
  [/\b(secur\w*|privacy|private|safe)/i, 'shield'],
  [/\b(lock|password)/i, 'lock'],
  [/\b(chat|messag\w*|talk|ask)/i, 'chat'],
  [/\b(photo\w*|camera|scan\w*|picture)/i, 'camera'],
  [/\b(music|song|audio|sound)/i, 'music'],
  [/\b(map|location|near\w*|local|place)/i, 'map'],
  [/\b(search|find|discover|browse)/i, 'search'],
  [/\b(friend|share|social|together|famil\w*|team)/i, 'users'],
  [/\b(video|watch|play)/i, 'play'],
  [/\b(read\w*|book|stor(y|ies)|recipe)/i, 'book'],
  [/\b(track\w*|progress|stat\w*|chart|insight)/i, 'chart'],
  [/\b(free|gift|reward)/i, 'gift'],
  [/\b(love|favou?rite|save\w*|health)/i, 'heart'],
  [/\b(ai|smart|magic|auto\w*)/i, 'sparkle'],
  [/\b(download|offline)/i, 'download'],
  [/\b(web|online|global|world)/i, 'globe'],
];
