/** Shared shapes between server and web. Kept dependency-free on purpose. */

export type ClipProviderName = 'render3d' | 'kenburns' | 'puppet' | 'manual' | 'api' | 'flow';

/**
 * One member of the cast. Locked once in the Cast Studio; every job inherits
 * the whole cast.
 */
export interface CharacterConfig {
  id: string;
  name: string;
  /** Verbatim block used in every scene image prompt. Never paraphrase it. */
  description: string;
  /** Frozen so this character looks the same in every scene. */
  seed: number;
  /** Body plan for the procedural renderer: a human boy/girl, or an animal. */
  kind: 'boy' | 'girl' | 'creature';
  /** VRM filename in assets/avatars. Empty falls back to procedural geometry. */
  avatar: string;
  /** Piper voice id, e.g. en_US-ryan-high. Gives each character a distinct sound. */
  voice: string;
  /** Per-character delivery speed. >1 is slower; useful for a dopey or manic read. */
  voiceRate: number;
  /** One-line personality note, fed to the writer so dialogue stays in character. */
  persona: string;
  referenceImage: string | null;
}

/** The full cast plus the shared look. Replaces the old single-character config. */
export interface CastConfig {
  /** 1-4 characters. The first is the lead and carries most scenes. */
  members: CharacterConfig[];
  stylePresetId: string;
  lockedAt: string | null;
}

/** Set once alongside the character. Drives auto-topic selection. */
export interface ChannelConfig {
  niche: string;
  tone: string;
  audience: string;
  avoid: string;
  /** Auto-generated topic candidates awaiting use. */
  topicQueue: string[];
  /** Every topic ever used — injected into the prompt as an exclusion list. */
  topicsUsed: string[];
}

/** The channel's visual fingerprint. Deliberately constrained. */
export interface StylePreset {
  id: string;
  name: string;
  /**
   * The medium as a noun phrase ("a four-color risograph screen print").
   * Prompts read "<mediumNoun> of <subject>" — leading with the medium as the
   * grammatical head is what actually moves Flux off its default 3D-render
   * look, while keeping the subject intact.
   */
  mediumNoun: string;
  medium: string;
  linework: string;
  palette: string[];
  constraint: string;
  camera: string;
  /**
   * Number of colours to quantise each generated still down to, or null to
   * leave it alone.
   *
   * This is the enforcement half of the style. Pollinations' Flux has a strong
   * glossy-3D bias that no prompt reliably overcomes, so the flat limited-palette
   * look is imposed in post instead of merely requested. Applied to the still
   * once — never per video frame, which would make the palette flicker.
   */
  posterize: number | null;
  /**
   * True for photoreal/3D presets. Flips the prompt away from "flat, no
   * gradients" phrasing and skips the flattening pass, which exists purely to
   * fight Flux's render bias — pointless when you want the render.
   */
  rendered: boolean;
  /** ffmpeg post-grade applied uniformly to every finished video. */
  grade: {
    contrast: number;
    saturation: number;
    gamma: number;
    grain: number;
    vignette: boolean;
  };
}

export interface Scene {
  index: number;
  /** The spoken line for this beat. */
  narration: string;
  /** Character id who speaks it — selects the voice. 'narrator' for voice-over. */
  speakerId: string;
  /** Character ids visible in the frame. Drives who appears in the image prompt. */
  onScreen: string[];
  /** Delivery emotion — drives the 3D facial expression. */
  emotion: string;
  /** Camera framing named in the script. Falls back to the shot cycle. */
  camera?: string;
  /** Motion clip named in the script. Falls back to the emotion mapping. */
  animation?: string;
  /** Composition prompt for the still. */
  imagePrompt: string;
  /** The setting with no characters — composited behind them in puppet mode. */
  backgroundPrompt: string;
  /** Motion description — unused by Ken Burns, stored for the paid upgrade. */
  motionPrompt: string;
  /** Seconds. Recomputed from real audio duration after TTS. */
  duration: number;
}

export interface Script {
  topic: string;
  title: string;
  description: string;
  tags: string[];
  scenes: Scene[];
}

export type JobStage =
  | 'queued'
  | 'topic'
  | 'script'
  | 'images'
  | 'voice'
  | 'clips'
  | 'assemble'
  | 'review'
  | 'uploading'
  | 'done'
  | 'failed';

/** Per-scene artifact paths, relative to the job directory. */
export interface SceneArtifacts {
  image?: string;
  /** Alpha-matted character, produced by the segmentation pass. */
  cutout?: string;
  /** Character-free plate for the puppet compositor. */
  background?: string;
  audio?: string;
  clip?: string;
  /** Word-level timings from Piper, used for caption sync. */
  timings?: { word: string; start: number; end: number }[];
  audioDuration?: number;
}

export interface Job {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: JobStage;
  error: string | null;
  /** Snapshot — a job stays reproducible even if the cast is re-locked later. */
  cast: CastConfig;
  stylePreset: StylePreset;
  clipProvider: ClipProviderName;
  /**
   * Where the script came from. 'text' is the pasted-in default; 'file' reads
   * from scripts/. The old 'auto'/'manual' topic modes are gone — scripts are
   * written by hand now, not generated.
   */
  topicMode: 'text' | 'file';
  /** When topicMode is 'file', the script filename in scripts/. */
  scriptFile?: string;
  /** When topicMode is 'text', the script as typed in the web app. */
  scriptText?: string;
  /** Background id from the library, e.g. 'classroom'. */
  backgroundId?: string;
  topic: string | null;
  script: Script | null;
  scenes: Record<number, SceneArtifacts>;
  finalVideo: string | null;
  youtube: { videoId: string; url: string; uploadedAt: string } | null;
  log: { at: string; stage: JobStage; message: string }[];
}

export interface ProgressEvent {
  jobId: string;
  stage: JobStage | ReelStage | FlowStage | PhotoStage | ClipStage | EditStage;
  message: string;
  pct?: number;
  done?: boolean;
  error?: string;
}

/* --------------------------------------------------------------- reels --- */

/**
 * Instagram dance reels.
 *
 * Deliberately not a `Job`. A reel has no script, no narration, no captions and
 * no topic, so reusing the pipeline's shape would mean a dozen permanently-null
 * fields and a stage machine that skips most of itself. What it *does* share is
 * the 3D renderer, which is the expensive part.
 */
export type ReelStage = 'queued' | 'planning' | 'rendering' | 'assembling' | 'done' | 'failed';

/**
 * Everything the renderer needs to lock a looping dance clip to a beat grid.
 * Passed through the render plan and read by `render3d/dance.js`.
 */
export interface DanceSync {
  bpm: number;
  beatsPerBar: number;
  /**
   * How many musical beats one loop of the dance represents.
   *
   * Null means "work it out from the clip's own length" — only the renderer can
   * do that, because only the renderer has loaded the FBX and knows how long it
   * is. The resolved value comes back in the setup report so it can be pinned
   * on the next run.
   */
  beatsPerLoop: number | null;
  /** Seconds to shift the dance against the video, for dialling sync in by hand. */
  phaseOffset: number;
  /** Candidate keys in `plan.motions`. The renderer picks and orders from these. */
  clips: string[];
  /** How many bars one move holds before the next takes over. */
  barsPerMove: number;
  /** How many moves the reel needs — ceil(bars / barsPerMove). */
  phrases: number;
  /** Crossfade at a move change, in seconds. */
  blendSeconds: number;
  arrangement: ArrangementMode;
}

/**
 * How the renderer chooses which move plays when.
 *
 * 'energy' is the default and is what "best moves" means: the highest-scoring
 * clips, played in ascending order so the reel builds to its biggest move.
 */
export type ArrangementMode = 'energy' | 'shuffle' | 'order';

/** What the renderer resolved for one clip, once it had it loaded. */
export interface ResolvedClip {
  clip: string;
  clipDuration: number;
  beatsPerLoop: number;
  /** Playback rate applied to the clip. 1.0 means the clip was already on tempo. */
  timeScale: number;
  /** Wall-clock length of one loop after retiming. */
  loopSeconds: number;
  /** Silhouette-weighted mean angular speed of the retargeted skeleton, rad/s. */
  energy: number;
}

export interface ResolvedChoreography {
  clips: ResolvedClip[];
  /** The clip playing on each phrase, in order. */
  arrangement: string[];
}

export interface ReelSpec {
  /** VRM filename in assets/avatars. Reels don't need a cast — just a body. */
  avatar: string;
  /**
   * Candidate dance clip ids. The renderer ranks these and assigns one per
   * phrase; a single id is the degenerate case, not a special one.
   */
  dances: string[];
  /** Background id from the library, or undefined for the built-in set. */
  backgroundId?: string;
  bpm: number;
  beatsPerBar: number;
  /** Length of the reel, in bars. Snapped up to a whole number of phrases. */
  bars: number;
  /**
   * How many bars each camera setup holds before cutting. 0 holds one camera
   * for the whole reel — worth having now that the moves supply the variety
   * the cutting used to.
   */
  barsPerShot: number;
  /** How many bars each move holds. 4 is one phrase and is the usual answer. */
  barsPerMove: number;
  /** Crossfade at a move change, in seconds. */
  blendSeconds: number;
  arrangement: ArrangementMode;
  beatsPerLoop: number | null;
  /** Seconds. Positive runs the dance early, negative runs it late. */
  phaseOffset: number;
  /**
   * 'silent' renders no audio track — you add the official song inside the
   * Instagram app, which is the only way the licence actually covers you.
   * 'embed' muxes a file from assets/music, for cleared or self-owned audio.
   */
  audioMode: 'silent' | 'embed';
  /** Filename in assets/music, when audioMode is 'embed'. */
  track?: string;
  /** Seconds into the track where the reel starts. Set this to a downbeat. */
  trackStart: number;
}

/** The derived timing, stored so a finished reel explains itself. */
export interface ReelGrid {
  secondsPerBeat: number;
  secondsPerBar: number;
  /** Final length. Always a whole number of bars, and of frames. */
  duration: number;
  frames: number;
  /** Bars after snapping — may exceed the requested count. */
  bars: number;
  shots: number;
  /** How many moves the reel runs through. */
  phrases: number;
}

export interface ReelJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: ReelStage;
  error: string | null;
  spec: ReelSpec;
  grid: ReelGrid;
  /** Filled in after the renderer reports back. Null until the first render. */
  sync: ResolvedChoreography | null;
  finalVideo: string | null;
  log: { at: string; stage: ReelStage; message: string }[];
}

/* ---------------------------------------------------------------- flow --- */

/**
 * Google Flow ASMR shorts.
 *
 * Like reels, deliberately not a `Job` — there is no narration, no captions, no
 * cast and no image stage, so almost every field of `Job` would sit null.
 *
 * The stage machine has a shape the other two don't: it *stops in the middle*
 * and waits for you. Flow has no public API, so the clips can only be produced
 * by hand in the browser. `shooting` is that pause — the plan is written, the
 * prompts are ready to paste, and the job sits there accumulating dropped clips
 * until every shot is filled.
 */
export type FlowStage =
  | 'queued' | 'writing' | 'casting' | 'shooting' | 'assembling' | 'done' | 'failed';

/**
 * One person in the film.
 *
 * Characters are generated in Flow, not by the image stage, and not from the
 * Cast Studio. That is the whole point: a Pollinations still cannot be handed
 * to Flow as an identity, whereas a Flow-generated reference uploaded as an
 * Ingredient can. Consistency is therefore held inside one tool rather than
 * negotiated between two that share no notion of a character.
 */
export interface FlowCharacter {
  /** Stable id used by shots to say who is present. */
  id: string;
  /** How they are described on screen — "the girl in the yellow raincoat". */
  name: string;
  /** Unchanging physical fact, repeated verbatim into every scene they appear in. */
  description: string;
  /** The prompt that generates this character's reference still in Flow. */
  referencePrompt: string;
  /** The reference you generated and dropped back. Relative to the job dir. */
  referenceImage: string | null;
}

/** One Veo generation: one scene of the film. */
export interface FlowShot {
  index: number;
  duration: number;
  /** What happens, in plain English. The UI shows it as the scene's label. */
  beat: string;
  /** Ids of the characters visible in this scene. */
  cast: string[];
  /**
   * How this scene joins the previous one.
   *
   * 'cut' is the default and generates fresh — a hard cut to a new camera
   * setup, which is what makes the film read as a film rather than one long
   * unbroken take. 'continue' resumes the previous scene's final frame and is
   * used sparingly, where a payoff would be spoiled by cutting away.
   */
  transition: 'cut' | 'continue';
  /** The freeze-frame this scene ends on. Only meaningful before a 'continue'. */
  endState: string;
  /** The one real sound this scene is built around. */
  trigger: string;
  camera: string;
  /** The finished paste-into-Flow prompt. */
  prompt: string;
}

export interface FlowPlan {
  topic: string;
  title: string;
  description: string;
  tags: string[];
  /** The story in one sentence. If this isn't a sentence with a change, it's a loop. */
  logline: string;
  /** The setting, repeated verbatim into every scene. */
  world: string;
  ambience: string;
  characters: FlowCharacter[];
  shots: FlowShot[];
}

/** Per-shot artifacts, relative to the flow job directory. */
export interface FlowShotArtifacts {
  /** The clip you dropped in, normalised to the canonical 1080x1920/30fps. */
  clip?: string;
  /**
   * Final frame of this clip, offered as the start frame for the next scene.
   * Only produced where the next scene is a 'continue' — on a cut it would be
   * actively harmful, since handing Flow a start frame forces a continuation.
   */
  lastFrame?: string;
  /** Whether the drop carried a usable audio track worth keeping. */
  hasAudio?: boolean;
  /** Length of the file you dropped, before it was fitted to the scene. */
  sourceDuration?: number;
}

export interface FlowJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: FlowStage;
  error: string | null;
  /** What you asked for. Empty means the writer picks the story itself. */
  topic: string;
  /**
   * The setting, written before the plan and repeated verbatim into every scene.
   * Editable, because it is the cheapest thing to correct and the most expensive
   * to get wrong — every scene inherits it.
   */
  subject: string;
  targetSeconds: number;
  /** Length of one Veo generation. 10s at the free tier. */
  shotSeconds: number;
  plan: FlowPlan | null;
  shots: Record<number, FlowShotArtifacts>;
  /**
   * Every cut ever built for this story, oldest first.
   *
   * Rebuilds append rather than overwrite, because the point of rebuilding is
   * usually that you replaced one scene and want to compare — and a cut you
   * can't compare against is a cut you have to trust from memory. Cheap to
   * keep: a finished 30s vertical clip is a couple of megabytes.
   */
  builds: { file: string; at: string; duration: number }[];
  /** The most recent build, for convenience. Null until the first one. */
  finalVideo: string | null;
  log: { at: string; stage: FlowStage; message: string }[];
}

/* --------------------------------------------------------------- photo --- */

export type PhotoStage = 'queued' | 'analysing' | 'ready' | 'rendering' | 'failed';

/** Instagram's accepted frames. `original` keeps whatever came in. */
export type CropFormat = 'portrait' | 'square' | 'story' | 'landscape' | 'original';

/**
 * What the analyser measured about the source, all normalised to 0-1.
 *
 * Read from a 128x128 downscale rather than the full image: every statistic
 * here is an average or a percentile, and a 128px reduction preserves those to
 * well inside the precision the corrections need, for about 1% of the work.
 */
export interface PhotoStats {
  width: number;
  height: number;
  /** Mean channel levels. The spread between them is the colour cast. */
  mean: { r: number; g: number; b: number };
  /** 95th percentile per channel — the white-patch estimate of the illuminant. */
  bright: { r: number; g: number; b: number };
  /** Mean luma. Drives the exposure correction. */
  luma: number;
  /** 1st and 99th percentile luma: the real black and white points. */
  black: number;
  white: number;
  /** Mean saturation. Untouched phone shots land around 0.2-0.3. */
  saturation: number;
  /** Normalised variance of the Laplacian. Under ~0.002 reads as soft. */
  focus: number;
  /** Sensor noise estimated in the darkest quartile, where it shows. */
  noise: number;
  /** Fraction of pixels passing the skin-tone rule. Over ~0.05 is a portrait. */
  skin: number;
  /** Share of the frame the salient subject occupies. Null if segmentation is off. */
  subject: number | null;
  /** Subject centre in normalised coordinates, for the smart crop. */
  focal: { x: number; y: number } | null;
}

/** The measured corrections, derived from `PhotoStats` before any look is applied. */
export interface PhotoCorrection {
  /** Per-channel white-balance gains, already damped and clamped. */
  gain: { r: number; g: number; b: number };
  /** Gamma carrying mean luma to the target. 1 leaves exposure alone. */
  gamma: number;
  /** Input levels remapped to full range, 0-1. */
  blackPoint: number;
  whitePoint: number;
  /** What the analyser concluded, in words, for the UI to show. */
  notes: string[];
}

/** The editable part: what you chose, on top of what was measured. */
export interface PhotoRecipe {
  lookId: string;
  /** 0-100, lerping the whole look back toward the untouched image. */
  strength: number;
  /** Apply the measured white balance, levels and exposure. */
  autoCorrect: boolean;
  /** 0-100. -1 means "use whatever the look asks for". */
  skinSmooth: number;
  subjectPop: number;
  grain: number;
  vignette: number;
  sharpen: number;
  denoise: number;
  crop: CropFormat;
  /** 'auto' centres the crop on the subject; 'center' on the frame. */
  framing: 'auto' | 'center';
  /** A .cube filename in assets/luts, applied after the look. */
  lut: string | null;
}

/**
 * The analyser's measured fallbacks for the two dials that are corrections
 * rather than taste. Kept on the job so a render months later resolves `auto`
 * to what was measured then, not to a constant.
 */
export interface PhotoSuggestion {
  /** 0-100, from the noise floor in the shadows. */
  denoise: number;
  /**
   * Multiplies the look's sharpening, from the measured focus. Below 1 for a
   * soft photo, where the look's full amount would only draw halos.
   */
  sharpenScale: number;
}

export interface PhotoExport {
  format: CropFormat;
  file: string;
  width: number;
  height: number;
  bytes: number;
}

export interface PhotoJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: PhotoStage;
  error: string | null;
  /** The name it was uploaded under, reused for the download. */
  name: string;
  /** All paths are relative to the job folder, like every other job type. */
  source: string;
  /** RGBA cutout from u2netp, reused by the smart crop, pop and skin passes. */
  mask: string | null;
  stats: PhotoStats | null;
  correction: PhotoCorrection | null;
  suggested: PhotoSuggestion;
  /**
   * The filter that undoes this photo's EXIF orientation, resolved once at
   * analysis time. Every render needs it, and re-reading the tag per render
   * meant re-opening the file three times to recompute a constant.
   */
  orientation: string | null;
  recipe: PhotoRecipe;
  preview: string | null;
  /**
   * The same crop, at the same size, with nothing applied — the honest half of
   * the before/after. Comparing against the uncropped original would be
   * flattering and meaningless, since half of what changed would be the frame.
   */
  before: string | null;
  /** Crop and framing the `before` was rendered for, so it is only redrawn when they move. */
  beforeKey: string | null;
  exports: PhotoExport[];
  log: { at: string; stage: PhotoStage; message: string }[];
}

/* --------------------------------------------------------------- clips --- */

/**
 * Edit treatments, derived from three reference Shorts and measured rather than
 * guessed — see `pickStyle` for what each one is chosen for.
 */
export type ClipStyle = 'headline' | 'closeup' | 'cinematic';

/**
 * How heavily a source was already edited, sampled before downloading it.
 *
 * Lives here rather than beside the measuring code so the web side can name
 * the shape without importing anything that spawns a process.
 */
export interface Rawness {
  /** 0-1: fraction of sampled frames carrying bright text. */
  textFrames: number;
  verdict: 'raw' | 'light' | 'edited';
  width: number;
  height: number;
}

export type ClipStage =
  | 'queued'
  | 'fetching'
  | 'selecting'
  | 'titling'
  | 'cutting'
  | 'ready'
  | 'failed';

/**
 * One candidate moment inside the source, before or after it has been cut.
 *
 * Boundaries are absolute seconds into the source, not into the clip, because
 * every one of them is re-derivable from the transcript alone — which is what
 * makes a re-cut cheap after the source has already been downloaded.
 */
export interface ClipCandidate {
  index: number;
  /** Absolute seconds into the source. */
  start: number;
  end: number;
  /**
   * Reaction density that won this window its place. Kept so the picker can
   * explain itself, and so a re-run with different weights is comparable.
   */
  score: number;
  laughs: number;
  /** Spoken words inside the window — the guard against scoring pure applause. */
  words: number;
  /** Transcript of the window, for the title pass and for the review list. */
  transcript: string;
  title: string | null;
  /** Rendered file, relative to the job directory. */
  file: string | null;
  /** Treatment this clip was cut with. */
  style: ClipStyle;
  /** How many camera cuts the source makes inside the window — what `pickStyle` reads. */
  sourceCuts: number;
}

/**
 * A clipping job: one source video in, N vertical Shorts out.
 *
 * Deliberately not a `Job`. Nothing here is generated — there is no script, no
 * cast, no narration and no image model. The only thing the two pipelines share
 * is ffmpeg, so they share ffmpeg and nothing else.
 */
export interface ClipJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: ClipStage;
  error: string | null;

  url: string;
  videoId: string;
  /** Populated from yt-dlp's metadata pass, before anything is downloaded. */
  sourceTitle: string;
  channel: string;
  duration: number;
  /** Caption track actually used, e.g. "hi-orig". Empty when none was found. */
  captionLang: string;

  /** How many Shorts to cut. */
  count: number;
  /**
   * 'auto' lets each clip pick its own treatment from what the footage is
   * doing; a named style forces all of them.
   */
  styleMode: ClipStyle | 'auto';
  /**
   * Cut the moments and stop: no reframe, no captions, no grade, source
   * resolution kept. What you want when the clip is going into the editor
   * rather than straight to a channel, since every treatment applied here is
   * one the editor would then have to work around.
   */
  raw: boolean;
  /**
   * Burn the treatment's text into a styled cut.
   *
   * Separate from `raw` because the two answer different questions: `raw`
   * decides whether there is a treatment at all, this decides whether that
   * treatment writes words on the picture. Ignored for a raw cut, which never
   * draws anything.
   */
  captions: boolean;
  /**
   * How heavily the source was already edited, measured before downloading it.
   *
   * Only filled in for raw cuts, because that is the mode the answer changes:
   * a raw cut promises footage the editor can work on, and a source carrying
   * burned-in captions cannot deliver that however the cut is made. Null when
   * the check was skipped or could not run.
   */
  rawness: Rawness | null;
  /**
   * Cut even though the source measured as already edited.
   *
   * The check has a known blind spot — it counts text on screen, not
   * authorship, so a screen-share or a scoreboard reads as edited when nothing
   * was added in post. Being able to overrule it is what keeps a false
   * positive from being a dead end.
   */
  force: boolean;
  /**
   * Romanised forms of the caption vocabulary, keyed by the original token.
   * Every reference Short romanises Hindi rather than setting Devanagari, and
   * that is what this audience reads. Cached on the job because it costs a
   * model call and never changes for a given source.
   */
  roman: Record<string, string>;
  candidates: ClipCandidate[];
  log: { at: string; stage: ClipStage; message: string }[];
}

/* ---------------------------------------------------------------- edits --- */

/**
 * The manual editor.
 *
 * Everything else here decides for you; this decides nothing. An edit is a
 * document of operations over one source clip, and the renderer compiles that
 * document to a single ffmpeg graph. Nothing is baked until you press render,
 * so any parameter stays changeable for the life of the project.
 */

export type EditStage = 'idle' | 'rendering' | 'ready' | 'failed';

/** Faces bundled here. Only some have an italic cut — see `ITALIC_CUTS`. */
export type EditFontName =
  | 'poppins' | 'montserrat' | 'anton' | 'bebas' | 'playfair' | 'devanagari';

/**
 * How captions look, for the whole project.
 *
 * Styling lives here rather than on each caption so a change of mind costs one
 * edit instead of forty. A caption may still override any of it — see
 * `EditCaption` — but nothing has to.
 */
export interface EditCaptionStyle {
  font: EditFontName;
  colour: string;
  size: number;
  outline: number;
  outlineColour: string;
  glow: number;
  italic: boolean;
  align: 'left' | 'centre';
  animate: boolean;
  /** Default vertical position for new captions, 0-1. */
  y: number;
}

/**
 * One caption.
 *
 * Only text, timing and position are required. Every styling field is optional
 * and falls back to the project's `captionStyle`, so the common case — forty
 * captions that all look the same — carries no repetition.
 */
export interface EditCaption {
  id: string;
  text: string;
  /** Seconds on the *edited* timeline. */
  start: number;
  end: number;
  /** 0-1 of frame width, so a caption survives an output-size change. */
  x: number;
  /** Vertical position. Unset inherits the project's caption height. */
  y?: number;
  size?: number;
  colour?: string;
  /** Outline weight in pixels; 0 for none. */
  outline?: number;
  outlineColour?: string;
  font?: EditFontName;
  /** Rises into place instead of appearing. */
  animate?: boolean;
  /** Slanted face. Only Poppins has an italic cut here. */
  italic?: boolean;
  /** Soft coloured halo in the text's own colour, 0 for none. */
  glow?: number;
  /** Anchor. 'left' pins the left edge at x; 'centre' centres on it. */
  align?: 'left' | 'centre';
  /**
   * Words appended to a running line rather than replacing the last card.
   *
   * Cards sharing a `group` build one sentence: each shows every word from the
   * group's first card up to its own. Reading a line assemble itself is a very
   * different beat from cards flicking past, and it is the signature of the
   * style this was taken from.
   */
  group?: string;
}

export type EditEffectKind =
  | 'punch'
  | 'shake'
  | 'flash'
  | 'glitch'
  | 'zoom'
  /**
   * Whip transition: a hard scale-up smeared along one axis with the exposure
   * blown out, landing on whatever follows. Lasts a few frames and is meant to
   * sit exactly on a cut.
   */
  | 'whip'
  /**
   * Shake that holds for its duration instead of decaying. A one-shot hit
   * marks a moment; this one carries an outro under a beat.
   */
  | 'rumble'
  /**
   * The finisher, as one drop-in effect.
   *
   * A whip smear into a held camera shake with the colour pulled out, running
   * for its duration and then releasing. Assembled from the three things the
   * reference does at its payoff, so it can be dropped on a single moment
   * rather than restyling a whole clip.
   */
  | 'finisher';

/**
 * A one-shot effect at a moment, or a sustained one over a range.
 *
 * `punch`, `shake`, `flash` and `glitch` fire at `at` and decay. `zoom` is the
 * odd one out: it runs for a duration, because a push-in is a move rather than
 * a hit.
 */
export interface EditEffect {
  id: string;
  kind: EditEffectKind;
  at: number;
  /** Only meaningful for `zoom`. */
  duration: number;
  /** 0-1, scaled to something sensible per kind by the renderer. */
  intensity: number;
}

/** A stretch played at something other than 1x. */
export interface EditSpeed {
  id: string;
  start: number;
  end: number;
  /** 0.25 = quarter speed, 2 = double. Audio follows unless muted. */
  rate: number;
}

/**
 * A sticker, meme or reaction laid over the picture.
 *
 * Images and videos both live here; the difference is only whether the source
 * has its own frames and sound. `muted` is per-overlay so one loud meme can be
 * silenced without silencing the rest.
 */
export interface EditOverlay {
  id: string;
  /** Filename in assets/memes or assets/emoji. */
  asset: string;
  kind: 'image' | 'video';
  at: number;
  duration: number;
  /** 0-1 of frame, centre of the overlay. */
  x: number;
  y: number;
  /** Fraction of frame width. */
  scale: number;
  /** Play the asset's own audio, when it has any. */
  sound: boolean;
  muted: boolean;
  /** Drops in and settles rather than appearing. */
  animate: boolean;
}

export interface EditProject {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: EditStage;
  error: string | null;

  name: string;
  /** Source clip, relative to the project folder. */
  source: string;
  sourceWidth: number;
  sourceHeight: number;
  sourceDuration: number;

  /** In/out on the source, before anything else is applied. */
  trimStart: number;
  trimEnd: number;

  /** How the source fills a vertical frame. */
  fit: 'crop' | 'blur' | 'pad';
  /** Horizontal/vertical crop centre, 0-1, when `fit` is 'crop'. */
  cropX: number;
  cropY: number;
  /** Constant zoom applied on top of the fit, 1 = none. */
  zoom: number;

  captions: EditCaption[];
  effects: EditEffect[];
  speeds: EditSpeed[];
  overlays: EditOverlay[];

  /**
   * Where this clip came from, when it came from the Clipping tab.
   *
   * Kept so captions can be generated from word timings that already exist
   * rather than transcribing audio a second time — the clip pipeline fetched
   * them from the source's caption track, with romanised spellings alongside.
   */
  origin: { clipJob: string; sourceStart: number } | null;

  /** Global mutes, for auditioning a mix without deleting anything. */
  muteEffects: boolean;
  muteOverlays: boolean;

  music: {
    /** Filename in assets/music, or null. */
    file: string | null;
    volume: number;
    /** Seconds into the track to start from. */
    offset: number;
    /** Source audio level, 0 to mute the room entirely. */
    sourceVolume: number;
  };

  grade: { contrast: number; saturation: number; brightness: number };

  /** Styling every caption inherits unless it overrides a field. */
  captionStyle: EditCaptionStyle;

  /** Named look, plus how far toward it to interpolate. */
  look: { id: string; strength: number };
  /** A .cube file in assets/luts, applied after the look. */
  lut: string | null;

  /**
   * Softens everything outside an oval, so the eye goes where you put it.
   *
   * Not portrait-mode blur: that needs a subject matte per frame, and the
   * segmentation model here takes about a second a frame — twenty minutes for a
   * forty-second clip before any encoding. This is the same intent at a cost
   * that can run per frame, and unlike a matte it never flickers when the
   * subject turns away from camera.
   */
  focusBlur: {
    enabled: boolean;
    /** Centre and size of the sharp region, 0-1 of frame. */
    x: number;
    y: number;
    radius: number;
    /** Blur applied outside it. */
    amount: number;
  };

  output: { width: number; height: number; fps: number };

  /** Last rendered file, relative to the project folder. */
  rendered: string | null;
  log: { at: string; stage: EditStage; message: string }[];
}
