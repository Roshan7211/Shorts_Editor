/** What the server streams over SSE while an ad is captured, previewed or rendered. */
export interface ProgressEvent {
  jobId: string;
  stage: AdStage;
  message: string;
  pct?: number;
  done?: boolean;
  error?: string;
}

/**
 * Advertising videos for your own apps and sites.
 *
 * One job is one ad for one project folder. The folder is only ever read:
 * everything the ad uses is copied into the job, so the job re-renders the same
 * way after the project has moved on.
 */
export type AdStage =
  /** Progress events only, while pictures are captured; never saved on a job. */
  | 'capturing'
  | 'scanned'
  | 'planned'
  | 'previewing'
  | 'voicing'
  | 'scoring'
  | 'rendering'
  | 'ready'
  | 'failed';

/** The 3D scene templates the renderer knows. */
export type AdSceneKind = 'hero' | 'statement' | 'carousel' | 'wall' | 'device' | 'features' | 'icons' | 'end';

/** How the ad's 3D world looks during a scene. It blends between scenes rather than cutting. */
export type AdMoodName = 'clear' | 'overcast' | 'rain' | 'golden' | 'night';

/**
 * The world an ad is set in. Chosen from what the app is about; the seed lays
 * it out, so two ads in the same world still look different.
 */
export interface AdTheme {
  world: 'sky' | 'studio' | 'maths' | 'table' | 'office' | 'gallery' | 'street' | 'bedroom' | 'haveli';
  seed: number;
  /** Set pieces the world includes, e.g. 'clothesline', or the country its story is set in: 'uk'. */
  props: string[];
}

/** The soundtrack's family. 'auto' leaves the choice to the ad: its world and its type. */
export type AdMood = 'auto' | 'luxe' | 'desi' | 'upbeat' | 'calm' | 'pulse' | 'cafe' | 'gallery' | 'lofi' | 'whimsy' | 'none';

export type AdTypography = 'elegant' | 'modern' | 'bold';

/** An image found in the project. `n` is its number on the contact sheet. */
export interface AdImage {
  n: number;
  /** Absolute path in the scanned project. */
  path: string;
  /** Relative to the project, for display. */
  label: string;
  width: number;
  height: number;
  bytes: number;
  /** Tall app-screen proportions — suited to the device scene. */
  screenshot: boolean;
  /**
   * Captured or uploaded in the Marketing tab rather than found in the project.
   * These live in the ad's own folder and survive a rescan.
   */
  captured?: boolean;
  /** A screen recording: `path` is its poster frame, this the normalised MP4. */
  clip?: string;
  /** Length of `clip` in seconds. */
  seconds?: number;
}

/** What the scan found. Every field is editable before planning. */
export interface AdProfile {
  folder: string;
  /** Picture folders outside the project, kept so a rescan finds the same pictures. Absent on older ads. */
  extraFolders?: string[];
  name: string;
  tagline: string;
  description: string;
  /** README and store-listing text, trimmed, for the planner only. */
  notes: string;
  /** Absolute path of the app icon or logo, if one was found. */
  icon: string | null;
  /** Hex colours seen in theme files, most frequent first. */
  colors: string[];
  /** Display font in the project, if any (absolute paths). */
  font: { regular: string; italic: string | null } | null;
  images: AdImage[];
  /** Counts of images per folder — lets the planner state real numbers. */
  facts: string[];
}

export interface AdBrief {
  /** In the user's words: audience, tone, what to show. */
  text: string;
  /** Where it can be downloaded or used. Only these may be named in the ad. */
  availability: string;
  cta: string;
  seconds: number;
  voice: string;
  mood: AdMood;
  /** Contact-sheet numbers the user switched off. */
  excluded: number[];
  /** Blend in-between frames for smoother fast moves. Roughly doubles the render time. */
  motionBlur?: boolean;
}

export interface AdPill {
  icon: string;
  text: string;
}

export interface AdScene {
  kind: AdSceneKind;
  eyebrow: string;
  headline: string;
  /** Shown in the accent colour and italic, after the headline. */
  accent: string;
  sub: string;
  /** Spoken over the scene. Empty for none. */
  voice: string;
  /** Contact-sheet numbers, in the order shown. */
  images: number[];
  /** Carousel only: a label per image. */
  labels: string[];
  /** Carousel only: an animated counter, e.g. 350 + "mehndi designs". */
  stat: { value: number; suffix: string; label: string } | null;
  /** Features and icons scenes. */
  pills: AdPill[];
  /** The world's mood while this scene is on. */
  mood?: AdMoodName;
  /** Filled in by the render: seconds from the start of the video. */
  start?: number;
  end?: number;
}

export interface AdPalette {
  /** Brand colour — buttons, glows. */
  primary: string;
  /** Highlight for accent words and the CTA. */
  accent: string;
  /** Background of the dark scenes. */
  dark: string;
  /** Background of the light scenes. */
  light: string;
}

export interface AdPlan {
  title: string;
  palette: AdPalette;
  typography: AdTypography;
  scenes: AdScene[];
  /** Post caption with hashtags, ready to paste. */
  caption: string;
  /** The 3D world behind the scenes. Absent on ads drafted before worlds existed. */
  theme?: AdTheme;
  /** Which model wrote it, or 'template' when no model was available. */
  author: string;
}

export interface AdJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: AdStage;
  error: string | null;
  profile: AdProfile;
  brief: AdBrief;
  plan: AdPlan | null;
  /** One still per scene, relative to the job folder. */
  previews: string[];
  /** Relative to the job folder. */
  video: string | null;
  /** Same video with the voice only, for posting over a trending sound. */
  voiceOnly: string | null;
  seconds: number | null;
  log: { at: string; stage: AdStage; message: string }[];
}
