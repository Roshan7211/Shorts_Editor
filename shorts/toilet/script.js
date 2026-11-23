/*
 * What is said in "What if you had to build a toilet?", and how it is captioned.
 *
 * Each line is one breath of narration. *Stars* mark the words a caption colours; `said|shown` is for a caption
 * that reads differently from how it is spoken. Captions are shown one word at a time (see scene.js).
 *
 * Checked on 2026-10-19 (Britannica "Sir John Harington"; Science Museum "A flushing story"; Wikipedia
 * "Alexander Cumming"; London Museum "The Great Stink of 1858"; Historic UK "London's Great Stink"):
 * Sir John Harington, Elizabeth I's godson, devised a flushing lavatory with a cistern and valve in the 1590s
 * (described in The Metamorphosis of Ajax, 1596) and is said to have installed one for the Queen at Richmond.
 * Alexander Cumming, a Scottish watchmaker on Bond Street, London, patented a flush toilet with an S-shaped
 * trap in 1775; the water held in the bend stops sewer smells coming back. A floating ball on an arm (the
 * ballcock) closes the inlet valve as the cistern fills. In the hot summer of 1858 the Thames, full of sewage,
 * smelled so bad that the curtains of the Houses of Parliament were soaked in chloride of lime: "the Great
 * Stink". Joseph Bazalgette's system that followed has about 1,100 miles of street sewers feeding 82 miles of
 * brick intercepting sewers, and still forms the basis of London's sewers today.
 */
// The channel's narrator (kit/narrator.wav, read by Chatterbox Turbo).
export const SPEAKER = { engine: 'turbo' };

export const LINES = [
  ['If you need the loo,', 'you dig a hole in the garden.', 'Until it *fills up.*'],
  ['So you dig a deeper pit,', 'put a little shed on top,', 'and now the whole street *stinks.*'],
  ['So you move it indoors,', 'and wash it all down a pipe', 'with a *bucket of water.*'],
  ['But carrying buckets every time', 'gets *old* fast.'],
  ['So you put a *tank of water* above it,', 'and pull a handle to *flush.*', 'Queen Elizabeth the First\'s godson', 'built one in the fifteen nineties.|built one in the *1590s.*'],
  ['But the smell', 'still creeps back *up the pipe.*'],
  ['So you bend the pipe into an *S.*', 'Water gets trapped in the bend', 'and *blocks the smell.*', 'This is the *S-bend,*', 'patented by a watchmaker', 'in seventeen seventy-five.|in *1775.*'],
  ['But who fills the tank back up?'],
  ['So you add a *floating ball.*', 'As the water rises,', 'it lifts the ball,', 'and the ball shuts the tap *by itself.*'],
  ['But where does it all go?', 'Straight into the *river.*'],
  ['In the hot summer of eighteen fifty-eight,|In the hot summer of *1858,*', 'the Thames smelled so bad', 'that *Parliament* soaked its curtains in chemicals', 'just to keep working.', 'They called it *the Great Stink.*'],
  ['So you dig *giant brick tunnels*', 'under the city', 'to carry it all far away.', 'Joseph Bazalgette built', 'over a *thousand miles* of them,', 'and London still uses them *today.*'],
  ['Congratulations.', 'You built a *toilet.*'],
];

/** A caption as it is spoken: no stars, and the spoken side of a `said|shown`. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
export const shown = (caption) => caption.split('|').pop();
