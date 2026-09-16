/**
 * Prompt text for the Google Flow story planner.
 *
 * Kept SDK-free for the same reason as the script prompts: Claude and Gemini
 * generate from byte-identical instructions, so a provider swap can't quietly
 * change the writing too.
 *
 * This is a different job from `providers/llm/prompts.ts` and shares nothing
 * with it. That writer produces spoken lines for a cartoon; this one produces
 * *shot specifications* for a photoreal silent film. No dialogue, no emotions,
 * no Piper voices — the fields don't overlap, so a shared schema would be all
 * holes.
 */

/** What the model must return. Mirrored into each SDK's schema type. */
export interface RawFlowPlan {
  title: string;
  description: string;
  tags: string[];
  logline: string;
  world: string;
  ambience: string;
  characters: {
    name: string;
    description: string;
  }[];
  shots: {
    beat: string;
    cast: string[];
    transition: string;
    endState: string;
    trigger: string;
    camera: string;
    lighting: string;
  }[];
}

export const FLOW_FIELD_DOCS = {
  title: 'YouTube Shorts title, under 60 characters. Makes someone want to know what happens.',
  description: 'YouTube description, 1-2 sentences. Plain, no hype.',
  tags: '6-10 lowercase tags, no hashes.',
  logline:
    'The whole story in one sentence, under 20 words, as a viewer would retell it afterwards. ' +
    'Something must HAPPEN and it must resolve. If you cannot write this sentence, you have a ' +
    'loop rather than a story and must start again.',
  world:
    'The place the story happens, in 25-45 words: the room, the surface, the key objects, the ' +
    'time of day. Unchanging physical fact only — no action, no camera, no characters. This is ' +
    'repeated verbatim into every scene, so it must be specific enough that two separate ' +
    'generations could not disagree about it.',
  ambience:
    'What the place sounds like underneath everything — 4-10 words, quiet and continuous, ' +
    'e.g. "faint room tone, distant rain on a window". Never music.',
  characterName:
    'A short handle for this character, 2-4 words, describing them by their most visible ' +
    'feature — "the girl in the yellow raincoat", "the older man", "the kid with the red cap". ' +
    'Not a personal name: names are invisible on screen and the audience never learns them.',
  characterDescription:
    'This character as an unchanging physical fact, in 30-50 words: approximate age, build, ' +
    'hair, skin tone, and above all EXACT clothing — every garment, its colour, its material, ' +
    'its condition. No action, no expression, no mood, no camera. ' +
    'Clothing and silhouette are what actually survive between separate generations, so a ' +
    'character defined by a distinctive outfit stays recognisable where one defined by facial ' +
    'detail will not. Give them one unmistakable visual signature.',
  beat:
    'What happens in this scene, in 15-30 words, AT NORMAL REAL-TIME SPEED. One clear event a ' +
    'viewer reads instantly — never slow motion, never a single gesture stretched to fill the ' +
    'clip. Physically possible, obeying gravity and material behaviour. This scene must move ' +
    'the story forward: something is different at the end of it than at the start.',
  cast:
    'The names of the characters visible in this scene, spelled exactly as in the characters ' +
    'list. Usually one or two. Empty only for a shot of an object or the empty room.',
  transition:
    'Exactly "cut" or "continue". "cut" means a NEW scene — different angle, different moment, ' +
    'or a different part of the space, joined by a hard cut. "continue" resumes the previous ' +
    'scene at the exact instant it ended, unbroken. Default to "cut": cuts are what make it ' +
    'feel like a film. Use "continue" at most once in the whole plan.',
  endState:
    'Only used when the NEXT scene is a "continue". The exact physical state at this scene\'s ' +
    'final frame, in 15-25 words: where the hands are, what is in motion, how far through the ' +
    'action it is. Fill it in briefly either way; it is ignored on a cut.',
  trigger:
    'The one real sound this scene is built around — 3-8 words the picture explains, e.g. ' +
    '"paper unfolding", "a chair scraping back", "rain hitting a window". Never music, never a ' +
    'voice, never a sound the objects could not physically make.',
  camera:
    'The framing plus any camera move, 5-14 words. VARY IT ACROSS THE PLAN — a video that stays ' +
    'at one distance reads as a screensaver. Mix wide establishing, mid shots, over-the-shoulder ' +
    'and close detail, and name which this is: "wide shot of the whole kitchen", "close on her ' +
    'hands", "low mid-shot past the doorway".',
  lighting:
    'The light and what it reveals, 8-16 words. The SAME lighting setup in every scene — it is ' +
    'one room at one time of day, and changing the light between cuts breaks the illusion.',
};

/**
 * The prompt that generates a character's reference image in Flow.
 *
 * Deliberately a still, not a scene: this image exists to be uploaded into
 * Flow as an Ingredient and reused in every shot, and an ingredient works best
 * when it is a clean, evenly lit, unambiguous look at the character with
 * nothing else competing in the frame.
 */
export function composeCharacterPrompt(args: { name: string; description: string }): string {
  return [
    'Photorealistic full-body character reference photograph, shot on a full-frame camera.',
    `CHARACTER: ${args.description.replace(/[.,;\s]+$/, '')}.`,
    'Standing straight, facing the camera, arms relaxed at their sides, neutral expression.',
    'Plain mid-grey seamless studio backdrop. Flat, even, shadowless studio lighting.',
    'The entire body from head to feet is inside the frame, sharp and in focus.',
    'No props, no furniture, no text, no logos, no other people, no background detail.',
  ].join('\n');
}

/**
 * The prompt Flow receives for one scene.
 *
 * Composed here rather than asked for whole. The model supplies only what
 * changes between scenes; the world block, the character blocks, the realism
 * directive and the negatives are bolted on identically every time. Letting the
 * model write the finished prompt means it paraphrases the cast on scene two,
 * which is exactly the drift this section exists to prevent.
 */
export function composeShotPrompt(args: {
  world: string;
  cast: { name: string; description: string }[];
  beat: string;
  trigger: string;
  camera: string;
  lighting: string;
  ambience: string;
  seconds: number;
  /** The previous scene's end state when this one resumes it, else null. */
  continuesFrom: string | null;
  isFirst: boolean;
  isLast: boolean;
}): string {
  const {
    world, cast, beat, trigger, camera, lighting, ambience, seconds,
    continuesFrom, isFirst, isLast,
  } = args;

  // Models end these fields with a full stop about half the time, so trailing
  // punctuation is trimmed before the sentence is built around them.
  const clause = (s: string) => s.replace(/[.,;\s]+$/, '');

  return [
    `Photorealistic film, real materials, real physics, shot on a full-frame camera. ` +
      `A single continuous ${seconds}-second take at normal real-time speed. NOT slow motion.`,
    // The start frame carries the pixels; this carries the intent. Flow honours
    // a frame far more reliably when the prompt also says what the frame *is* —
    // given only an image it tends to re-stage the scene and start over.
    continuesFrom
      ? [
          'THIS IS A DIRECT CONTINUATION. The supplied start frame is the last frame of the',
          'previous take. Resume from it in the same instant — same place, same lighting, same',
          'camera position, same body positions. Do NOT restart, re-stage or reset the scene.',
          `AT THE FIRST FRAME: ${clause(continuesFrom)}. Carry straight on from exactly there.`,
        ].join('\n')
      : isFirst
        ? ''
        : 'This is a NEW SHOT joined to the previous one by a hard cut: same place, same objects, ' +
          'same light, a little later — but a fresh camera setup, framed as described below. ' +
          'Do not repeat the previous shot.',
    `WORLD: ${clause(world)}.`,
    ...cast.map(
      (c) =>
        `CHARACTER — ${clause(c.name)} (use the uploaded reference image for this person): ` +
        `${clause(c.description)}.`,
    ),
    `ACTION: ${clause(beat)}.`,
    isLast ? 'The story resolves within this take.' : '',
    `CAMERA: ${clause(camera)}.`,
    `LIGHT: ${clause(lighting)}.`,
    `AUDIO: ${clause(trigger)}, over ${clause(ambience)}.`,
    'Real-time speed throughout. No music, no speech, no dialogue, no narration, no on-screen ' +
      'text or captions, no logos, no slow motion, no time-lapse, no cuts inside this take.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** How many Veo generations a target length needs at the free tier's clip size. */
export function shotCount(targetSeconds: number, shotSeconds: number): number {
  return Math.max(1, Math.round(targetSeconds / shotSeconds));
}

export function flowSystem(args: { shots: number; shotSeconds: number }): string {
  const { shots, shotSeconds } = args;
  const total = shots * shotSeconds;

  return [
    'You plan silent short films for YouTube Shorts. No dialogue, no narration, no captions, no',
    'music — the only sound is the sound the world makes. The story is told entirely in pictures.',
    '',
    '## What you are producing',
    `A ${total}-second silent story told in ${shots} scenes of ${shotSeconds} seconds. Each scene`,
    'is generated separately by a video model, then cut together.',
    '',
    '## The four rules that matter most',
    '',
    '1. IT MUST BE A STORY, NOT A LOOP. Something happens, something changes, and it pays off.',
    '   A viewer must be able to say what happened afterwards — write that sentence in the',
    '   logline field FIRST, and if you cannot write it, you do not have a story yet.',
    `   Shape the ${shots} scenes as SETUP (what is going on) → TURN (something changes, goes`,
    '   wrong, or is revealed) → PAYOFF (the result, the bit worth having watched). The payoff',
    '   should recontextualise the opening or answer the question it raised.',
    '',
    '2. IT NEEDS PEOPLE. Every story has 1 to 3 characters — pick the number the story actually',
    '   needs, not the maximum. One character alone with a problem is a story. Two who want',
    '   different things is usually a better one. Three is rarely necessary in 30 seconds.',
    '   Because nobody speaks, everything must be readable from action and body language:',
    '   what someone reaches for, what they hide, what they notice, what they leave behind.',
    '',
    '3. IT MUST MOVE AT REAL SPEED. Never slow motion. Never one gesture stretched across a',
    '   whole scene. Each scene contains a real event at ordinary human pace — someone walking',
    '   in, a lid coming off, a note being unfolded, something tipping over. If your scene would',
    '   be over in two seconds, say what happens next; if it would take thirty, split it.',
    '',
    '4. IT MUST LOOK REAL. Photoreal, not stylised, not animated, not CGI-looking. Real people',
    '   and real materials behaving the way they actually behave. If it could not happen in a',
    '   real room, it is wrong.',
    '',
    '## Cuts are what make it feel like a film',
    '',
    'Set transition to "cut" for almost every scene. A cut means a NEW camera setup: a different',
    'angle, a different distance, or a different corner of the space. That is what stops it',
    'looking like a screensaver. Vary the framing deliberately — a wide shot that establishes',
    'where we are, a closer shot on the thing that matters, a shot that reveals the result.',
    '',
    'Use transition "continue" at most ONCE in the whole plan, and only when a payoff genuinely',
    'needs an unbroken action a cut would spoil. When you do, the previous scene must end',
    'mid-action, and its endState is the exact freeze-frame the next scene resumes from.',
    '',
    '## Continuity',
    'Cutting does not mean changing world. Every scene is the same place, the same objects, the',
    'same light, the same time of day, and the story moves forward in a straight line. Nothing',
    'appears that was not established, and nothing established silently disappears.',
    'Characters wear exactly the same clothes throughout — this is not a style choice, it is the',
    'only reliable way the generator keeps them recognisable between separate scenes.',
    '',
    '## What catches someone in the first two seconds',
    'Scene 1 opens with something ALREADY HAPPENING and slightly unexplained — someone already',
    'reaching, already hiding something, already halfway through the door. Never an empty room,',
    'never someone approaching from a distance, never a title card. The viewer should want to',
    'know what this is before they have decided to keep watching.',
    '',
    '## Sound',
    'Every scene is built around one real, close sound the picture explains: paper, a latch, a',
    'chair, footsteps, rain. Never music, never a voice, never a sound the objects could not make.',
    '',
    '## Safety and sense',
    'Nothing dangerous, nothing cruel, no real brands or logos, no children in peril, no real',
    'people. Keep the stakes small and domestic — a lost key, a broken cup, a note left behind,',
    'a lunch quietly swapped. Small stakes told clearly beat big stakes told vaguely.',
    'If the topic you are given is not a story, turn it into one rather than forcing it: a topic',
    'about coffee becomes someone finding the last cup already taken, not a lecture on coffee.',
  ].join('\n');
}

/**
 * Writing the world on its own, before any shots exist.
 *
 * The world is copied verbatim into every prompt, so a vague one makes every
 * scene vague and no amount of later editing recovers it. Generating it as a
 * separate, visible, editable step means you can fix it before spending a
 * single credit — which you cannot do if it is decided invisibly inside the
 * shot planner.
 */
export const SUBJECT_SYSTEM = [
  'You name the setting of a photorealistic silent short film.',
  '',
  'You return ONE place, described purely as unchanging physical fact: the room, the surface,',
  'the key objects on it, the time of day and the quality of light coming in. No action, no',
  'characters, no camera, no mood.',
  '',
  'It must be specific enough that two separate video generations could not disagree about it.',
  'Compare:',
  '  too loose — "a kitchen"',
  '  right     — "a small galley kitchen with pale green tiles, a scratched pine table under the',
  '              window, a chipped enamel kettle and two mugs, late afternoon"',
  '',
  'Ordinary and domestic. Somewhere a small human story could plausibly happen.',
  'Write 25-45 words as a single description. No preamble, no explanation.',
].join('\n');

export function subjectUserText(topic: string): string {
  return topic.trim()
    ? `TOPIC: ${topic.trim()}\n\nName the setting for this story.`
    : 'No topic given — choose a setting yourself: somewhere ordinary where a small, quiet ' +
        'story could happen.';
}

export function flowUserText(args: {
  topic: string;
  subject: string;
  shots: number;
  shotSeconds: number;
}): string {
  const { topic, subject, shots, shotSeconds } = args;

  return [
    topic
      ? `TOPIC: ${topic}`
      : 'TOPIC: your choice — a small, ordinary human moment with a turn in it.',
    subject
      ? [
          '',
          'SETTING — this is fixed. Build the world field around it, keeping every physical',
          'detail given here, and do not relocate the story:',
          subject,
        ].join('\n')
      : '',
    '',
    `Plan exactly ${shots} scenes of ${shotSeconds} seconds, telling one ${shots * shotSeconds}-`,
    'second silent story.',
    '',
    'Write the logline first. If it is not a sentence with a change in it, start again.',
    'Then write the world and the characters, and make both precise — they are copied verbatim',
    'into every scene, and they are the only things keeping the film looking continuous.',
  ]
    .filter(Boolean)
    .join('\n');
}
