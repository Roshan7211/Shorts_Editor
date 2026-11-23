/*
 * What is said in "The fox at the top of the Shard" (story picked and script fixed after a UK-viewer read, 17 Nov 2026).
 * Human, story-told, no years (sources differ on dates), no real people's names.
 *
 * Checked 16 Nov 2026 (Londonist "Fox found at top of Shard"; Construction Enquirer "Fox found on top of Shard eating
 * builders' sandwiches"; Global News; London Pass "facts about the Shard"): while the Shard was still being built, a
 * fox lived on the 72nd floor for nearly two weeks, surviving on scraps of food left by the builders; it is thought
 * to have got in through the central stairwell; it was nicknamed Romeo; a local-authority pest control team caught
 * it and took it to an animal rescue centre; it was released back onto the streets of Bermondsey; Romeo is now a
 * Shard mascot and plush toy Romeos are sold in the gift shop.
 */
export const SPEAKER = { engine: 'turbo', ref: 'narrator-lively.wav' };

export const LINES = [
  ['Builders at the top of the Shard found someone already living up there.'],
  ['The tower was still being built.', 'Seventy-two floors above London.'],
  ['And there, living off their leftover lunches…', 'was a fox.'],
  ['Nobody knows exactly how he got up there.', 'The best guess? The stairs.', 'All seventy-two floors.'],
  ['For nearly two weeks, he had the best view in London.'],
  ['He even got a nickname.', 'Romeo.'],
  ['Then pest control came for him.', "Don't worry.", 'They took him to an animal rescue centre.'],
  ['He was checked over and let go,', 'back on the streets of Bermondsey, just down the road from the tower.'],
  ["And today, you can buy a toy Romeo in the Shard's gift shop."],
  ['Would you have let him stay? Tell me in the comments.'],
];

/** A caption as it is spoken: no stars, no [tags]. */
export const said = (caption) => caption.split('|')[0].replace(/\*/g, '');
/** A caption as it is shown. */
