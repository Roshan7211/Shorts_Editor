/*
 * What is said in "How does this car drive upside down?", and how it is captioned.
 *
 * Each line is one breath of narration. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Captions are shown one word at a time (see scene.js).
 *
 * Checked on 2026-10-19 (TechCrunch, CNBC, Fox Business, Fortune 15-17 Oct 2026; EVXL 16 Oct; Wikipedia "Tesla
 * Roadster (second generation)"): Tesla showed the new Roadster on 15 October 2026 at a SpaceX test site near
 * Waco (McGregor), Texas. Nobody drove it: it ran itself, with a mannequin in a SpaceX spacesuit in the seat. A
 * fan-based suction system held it to a big curved ramp until it was fully upside down; cold-gas thrusters then
 * launched it off, it rolled 180 degrees in the air and landed on its wheels. In a second run its thrusters took
 * it over a line of Teslas (Cybercab, Cybertruck, Semi, Model Y, Model 3). Tesla's post: "Every car on the road
 * today is limited by one thing: tire grip", and the thrusters give "4-5x the force the tires can". Lars Moravy
 * (VP of vehicle engineering): the thrusters run on about 600 litres of compressed air, rechargeable; the tanks are
 * carbon-fibre-overwrapped pressure vessels. Thrust trim: 4 rear thrusters; Rocket: 10, invitation only, "not
 * approved for public road use". The screen showed 0-60 mph in 0.81 s (Tesla's figure, not independently timed).
 * Reservations $50,000 (Performance) and $250,000 (Thrust); production 2028; no price. Fortune: brief aerial
 * manoeuvres, not sustained flight. Air at sea level presses about 101 kPa, about 10.3 tonnes on a square metre.
 * Left out as disputed: the tank pressure (5,500 vs 10,000 psi) and air vs nitrogen.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['This car just drove *upside down,*', 'flipped in mid-air,', 'and landed on its *wheels.*'],
  ['It\'s Tesla\'s new *Roadster.*', 'Here\'s how it works.'],
  ['Every car has one limit:', '*tyre grip.*', 'Push harder than that,', 'and the tyres just *spin.*'],
  ['So Tesla added *two tricks.*', 'Trick one:', '*fans.*'],
  ['Fans under the floor', 'suck the air out from *beneath* the car,', 'and skirts drop down', 'to *seal the gaps.*'],
  ['The air above', 'presses on every square metre', 'with about *ten tonnes.*|with about *10 tonnes.*', 'Take some away underneath,', 'and the car is *pinned* down.'],
  ['Hard enough to stay on a ramp,', 'even *upside down.*'],
  ['Trick two:', 'the thrusters.|*thrusters.*', 'Carbon-wrapped tanks', 'hold *six hundred litres*|hold *600 litres*', 'of squeezed air.'],
  ['Open a valve,', 'and it *blasts* out of a nozzle.', 'No fire, no fuel.', 'Just a *very angry balloon.*'],
  ['Tesla says that push', 'is *four to five times*|is *4 to 5 times*', 'stronger than the tyres.'],
  ['So, the demo.', 'Fans on, up the ramp,', '*upside down.*', 'Thrusters fire,', 'it *rolls,*', 'and lands on its wheels.'],
  ['Then it *jumped* five Teslas,', 'a *lorry* included.'],
  ['The driver?', 'A *dummy* in a spacesuit.'],
  ['Nought to sixty?', 'Tesla\'s screen said', '*point eight one seconds.*|*0.81 seconds.*'],
  ['The catch?', 'The air lasts *seconds,*', 'and the flying version', 'isn\'t allowed on *public roads.*'],
  ['So it doesn\'t really fly.', 'It *jumps.*', 'Very, very *expensively.*'],
  // The sign-off question, spoken over the follow button and shown under it (not as a word caption).
  ['Would you ride in it?', 'Tell me in the comments.'],
];

/** The last line is the question at the end, shown under the follow button instead of word by word. */
export const QUESTION = { line: LINES.length - 1, shown: 'Would you ride in it? 💬' };

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
