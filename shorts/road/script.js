/*
 * What is said in "What if you had to build a road?", and how it is captioned.
 *
 * Each line is one breath of narration. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Captions are shown one word at a time (see scene.js).
 *
 * Checked on 2026-10-19 (Wikipedia: "Macadam", "Tarmacadam", "Pothole", "Cat's eye (road)", "Belisha beacon"):
 * John Loudon McAdam, a Scottish engineer born in Ayr in 1756, introduced his method c. 1820: small, angular
 * broken stones that lock together under traffic, a lower layer of stones no larger than 3 in (7.5 cm) and a
 * thin top layer of about 2 cm, the road raised and cambered so rain runs into side ditches. Water weakens
 * the ground under a road; frost cracks it and traffic knocks the loosened pieces out: a pothole. Tarmac (tar
 * mixed with macadam stone) was patented by Edgar Purnell Hooley in 1902. Belisha beacons, amber globes on
 * black-and-white poles at crossings, are named after Leslie Hore-Belisha, Minister of Transport, who added
 * them in 1934; the crossings were later painted in black and white stripes. Cat's eyes were invented by
 * Percy Shaw of Halifax in 1934: retroreflectors in a rubber dome that, pushed down by a car, are wiped clean.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['If you drive across a field,', 'you have a road.', 'Until it *rains.*'],
  ['Your wheels sink,', 'and the mud *swallows* your car.'],
  ['So you dig out the soil,', 'and fill the hole with *stones.*'],
  ['But round stones *roll*', 'like marbles,', 'and the road falls apart.'],
  ['So you smash them into', '*sharp, broken bits*', 'that lock together.', 'Bigger ones below,', 'tiny ones on top.'],
  ['This is *macadam,*', 'invented by a Scot', 'around eighteen twenty.|around *1820.*'],
  ['But rain still soaks in.', 'In winter it *freezes*', 'and cracks the road open,', 'and every car knocks out', 'another piece.'],
  ['This is a *pothole.*'],
  ['So you build the middle *higher*', 'than the edges,', 'so rain runs off', 'into drains at the side.', 'This is a *camber.*'],
  ['But every car still kicks up', 'dust and *flying stones.*'],
  ['So you glue the stones together', 'with *sticky black tar.*', 'This is *tarmac,*', 'short for tar macadam,', 'patented in nineteen oh two.|patented in *1902.*'],
  ['But now the road is so busy', 'that nobody can *cross* it.'],
  ['So you paint black and white *stripes,*', 'and add *flashing orange globes.*', 'A *zebra crossing,*', 'and its *Belisha beacons,*', 'named after a transport minister.'],
  ['But at night,', 'you can\'t see', 'where the road even *goes.*'],
  ['So you set glass eyes into the middle', 'that shine your own *headlights* back at you.', 'These are *cat\'s eyes,*', 'invented in Halifax in nineteen thirty-four.|invented in *Halifax* in *1934.*', 'And every time a car drives over them,', 'they *wipe themselves clean.*'],
  ['Congratulations.', 'You built a *road.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
