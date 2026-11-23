/*
 * HEXAVO "Everyday tech, explained" #1: How does one tap pay? (TikTok @hexavo.co.uk, script approved 7 Nov 2026.)
 *
 * Each line is one breath of narration, split into the captions it is timed by (captions are not shown on screen:
 * the scene shows keyword labels instead). *Stars* mark key words; `said|shown` is for text that reads differently
 * from how it is spoken. The last line is the question, said over the end card (QUESTION).
 *
 * Checked on 2026-11-07 (see shorts/HEXAVO_FORMAT.md for the rules every fact must pass):
 * - No battery; the reader's field powers the card through a coil antenna (NFC, 13.56 MHz, a few centimetres):
 *   NFC/ISO 14443 explainers and a USPTO patent on inductive coupling. The exact range is NOT claimed ("a few cm").
 * - "A one-time use security code is generated for every transaction to safeguard against fraud." (EMVCo,
 *   emvco.com/emv-technologies/contactless/), so a copied code is useless next time.
 * - Phone wallets send a Device Account Number plus a single-use cryptogram, not the card number (Apple Platform
 *   Security, "Payment authorisation with Apple Pay", Dec 2024; Google Pay uses a virtual account number the same way).
 * - Authorisation path: terminal -> acquirer (the shop's bank) -> card network -> issuer (your bank), which checks
 *   the code and the funds and approves; the funds are only reserved (shown as pending); clearing and settlement
 *   move the money later, in batches (Monavate, Checkout.com, Payneteasy explainers).
 * - Deliberately left out: contactless limits (the FCA let banks set their own from March 2026) and any bank,
 *   card scheme or wallet by name or logo.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator.wav' };

export const LINES = [
  ['Your bank card has *no battery.*', 'So how does one tap', 'pay for your *coffee?*'],
  ['The card reader sends out', 'a tiny *radio field.*', 'Bring your card within a few centimetres,', 'and a *coil of wire*', 'hidden in the plastic', 'catches that energy.', 'Just enough to *wake up the chip.*'],
  ['The chip sends your card details,', 'plus a *secret code*', 'made for this one payment only.', 'Copy it,', 'and it\'s *useless* next time.'],
  ['Paying with your *phone?*', 'It doesn\'t even send your real card number.', 'Just a *different number,*', 'made only for that phone.'],
  ['Then the request *races*', 'from the shop\'s bank,', 'across the *card network,*', 'to *your bank.*', 'Your bank checks the code,', 'checks you have enough,', 'and sends back one word:', '*approved.*'],
  ['But here\'s the *twist.*', 'No money has moved yet.', 'Your bank has only put it *on hold.*', 'That\'s why it says *pending*', 'in your banking app.', 'The real money moves *later.*'],
  ['Did you know that?', 'Yes or no,', 'tell us below.'],
];

/** The question, said over the end card and shown under the follow button. */
export const QUESTION = { line: LINES.length - 1, shown: 'Did you know? Yes or no 👇' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
