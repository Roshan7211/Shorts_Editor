/*
 * HEXAVO "Phone trick #1": two settings that protect a stolen phone. An informative 2D explainer, no story
 * (Roshan, 12 Nov 2026). Script approved 12 Nov 2026.
 *
 * Checked on 2026-11-12, official pages:
 * - Google, "Protect your personal data against theft" (support.google.com/android/answer/15146908): path "Google >
 *   All services > Theft protection"; "Theft Detection Lock uses AI, your device's motion sensors, Wi-Fi and Bluetooth"
 *   and "automatically locks the device's screen"; Remote Lock: "Go to android.com/lock. Enter your phone number.
 *   Complete the reCAPTCHA... Ask for the device to be locked" (needs Remote Lock on, a verified number; a security
 *   answer if one was set). Support varies by device; not on Android Go, tablets or wearables.
 * - Apple, "About Stolen Device Protection for iPhone" (support.apple.com/120340, published 31 Mar 2026): Settings >
 *   Face ID & Passcode > Stolen Device Protection; away from familiar locations ("home, work and certain other
 *   locations"), "Use passwords or passkeys saved in Keychain" and "Erase all content and settings" need Face ID or
 *   Touch ID with no passcode fallback; "Change your passcode" is behind a one-hour security delay; it "may be turned
 *   on by default" and "must be turned on before the device is lost or stolen".
 * - Mayor of London / Met Police (17 Feb 2026): "fallen from 81,365 in 2024 to around 71,391 in 2025".
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Two settings that make a stolen phone', 'much harder to use,', 'and you might not have them on.'],
  ['On Android, open Settings,', 'then Google,', 'All services,', 'Theft protection.'],
  ['Turn on Theft Detection Lock.', 'It uses your phone\'s motion sensors to spot a snatch,', 'and locks the screen by itself.'],
  ['Turn on Remote Lock too.', 'Then, from any phone,', 'go to android dot com slash lock,', 'enter your number,', 'and lock it.'],
  ['On iPhone, open Settings,', 'Face ID and Passcode,', 'and turn on Stolen Device Protection.'],
  ['Away from home or work,', 'your saved passwords,', 'and erasing your phone,', 'then need your face or fingerprint.', 'The passcode alone isn\'t enough.'],
  ['And changing your passcode', 'means a one-hour wait.'],
  ['Over seventy thousand phones were stolen in London last year.', 'Check yours today.'],
  ['Save this,', 'and send it to someone who needs it.'],
];

export const QUESTION = { line: LINES.length - 1, shown: 'Save & share 🔖' };

export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
export const shown = (caption) => caption.split('|').pop();
