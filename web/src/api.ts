/** Thin fetch wrapper + the shapes the server returns. */

/** How heavily a source was already edited, sampled before downloading it. */
export interface Rawness {
  /** 0-1: fraction of sampled frames carrying bright text. */
  textFrames: number;
  verdict: 'raw' | 'light' | 'edited';
  width: number;
  height: number;
}

export interface StylePreset {
  id: string;
  name: string;
  medium: string;
  linework: string;
  palette: string[];
  constraint: string;
  camera: string;
}

export interface Character {
  id: string;
  name: string;
  description: string;
  seed: number;
  voice: string;
  voiceRate: number;
  persona: string;
  /** VRM filename in assets/avatars. */
  avatar: string;
  kind: 'boy' | 'girl' | 'creature';
  referenceImage: string | null;
}

export interface Cast {
  members: Character[];
  stylePresetId: string;
  lockedAt: string | null;
}

export interface Background {
  id: string;
  name: string;
  group: string;
  setting: string;
  url: string;
}

export interface Channel {
  niche: string;
  tone: string;
  audience: string;
  avoid: string;
  topicQueue: string[];
  topicsUsed: string[];
}

export interface Scene {
  index: number;
  narration: string;
  speakerId: string;
  onScreen: string[];
  imagePrompt: string;
  motionPrompt: string;
  duration: number;
}

export interface Script {
  topic: string;
  title: string;
  description: string;
  tags: string[];
  scenes: Scene[];
}

export interface SceneArtifacts {
  image?: string;
  audio?: string;
  clip?: string;
  audioDuration?: number;
}

export type JobStage =
  | 'queued' | 'topic' | 'script' | 'images' | 'voice' | 'clips'
  | 'assemble' | 'review' | 'uploading' | 'done' | 'failed';

export interface Job {
  id: string;
  createdAt: string;
  cast: Cast;
  stage: JobStage;
  error: string | null;
  clipProvider: string;
  script: Script | null;
  scenes: Record<string, SceneArtifacts>;
  finalVideo: string | null;
  youtube: { videoId: string; url: string } | null;
  log: { at: string; stage: string; message: string }[];
}

/* --------------------------------------------------------------- reels --- */

export type ReelStage = 'queued' | 'planning' | 'rendering' | 'assembling' | 'done' | 'failed';

/** How the renderer picks which move plays when. */
export type ArrangementMode = 'energy' | 'shuffle' | 'order';

export interface ReelSpec {
  avatar: string;
  /** Candidates. The renderer ranks these and assigns one per phrase. */
  dances: string[];
  backgroundId?: string;
  bpm: number;
  beatsPerBar: number;
  bars: number;
  /** 0 holds one camera for the whole reel. */
  barsPerShot: number;
  barsPerMove: number;
  blendSeconds: number;
  arrangement: ArrangementMode;
  /** Null asks the renderer to work it out from the clip's own length. */
  beatsPerLoop: number | null;
  phaseOffset: number;
  audioMode: 'silent' | 'embed';
  track?: string;
  trackStart: number;
}

export interface ReelGrid {
  secondsPerBeat: number;
  secondsPerBar: number;
  duration: number;
  frames: number;
  /** After snapping to whole phrases — may exceed what you asked for. */
  bars: number;
  shots: number;
  phrases: number;
}

/** What the renderer resolved for one clip, once it had it loaded. */
export interface ResolvedClip {
  clip: string;
  clipDuration: number;
  beatsPerLoop: number;
  timeScale: number;
  loopSeconds: number;
  /** Silhouette-weighted mean angular speed of the retargeted skeleton, rad/s. */
  energy: number;
}

export interface ResolvedChoreography {
  clips: ResolvedClip[];
  /** The clip playing on each phrase, in order. */
  arrangement: string[];
}

export interface ReelJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: ReelStage;
  error: string | null;
  spec: ReelSpec;
  grid: ReelGrid;
  sync: ResolvedChoreography | null;
  finalVideo: string | null;
  log: { at: string; stage: string; message: string }[];
}

export interface ReelOptions {
  avatars: string[];
  dances: { id: string; name: string; source: 'dances' | 'motions' }[];
  tracks: string[];
  backgrounds: Background[];
  defaults: ReelSpec;
}

/* ---------------------------------------------------------------- flow --- */

export type FlowStage =
  | 'queued' | 'writing' | 'casting' | 'shooting' | 'assembling' | 'done' | 'failed';

export interface FlowCharacter {
  id: string;
  name: string;
  description: string;
  /** Prompt that generates this character's reference still in Flow. */
  referencePrompt: string;
  /** The reference you generated and dropped back. */
  referenceImage: string | null;
}

export interface FlowShot {
  index: number;
  duration: number;
  beat: string;
  /** Ids of the characters visible in this scene. */
  cast: string[];
  /** 'cut' generates fresh; 'continue' resumes the previous scene's last frame. */
  transition: 'cut' | 'continue';
  endState: string;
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
  /** The story in one sentence. */
  logline: string;
  /** The setting, copied verbatim into every scene. */
  world: string;
  ambience: string;
  characters: FlowCharacter[];
  shots: FlowShot[];
}

export interface FlowShotArtifacts {
  clip?: string;
  /** Only present where the next scene is a 'continue'. */
  lastFrame?: string;
  hasAudio?: boolean;
  sourceDuration?: number;
}

export interface FlowJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: FlowStage;
  error: string | null;
  topic: string;
  subject: string;
  targetSeconds: number;
  shotSeconds: number;
  plan: FlowPlan | null;
  shots: Record<string, FlowShotArtifacts>;
  /** Every cut ever built, oldest first. Rebuilds append. */
  builds: { file: string; at: string; duration: number }[];
  finalVideo: string | null;
  log: { at: string; stage: string; message: string }[];
  /** Server-computed, present on single fetches. */
  complete?: boolean;
  castReady?: boolean;
}

export interface FlowOptions {
  defaults: { targetSeconds: number; shotSeconds: number };
  llmConfigured: boolean;
  model: string;
}

/* --------------------------------------------------------------- photo --- */

export type PhotoStage = 'queued' | 'analysing' | 'ready' | 'rendering' | 'failed';
export type CropFormat = 'portrait' | 'square' | 'story' | 'landscape' | 'original';

/** A grade, as data. Every field has a value that changes nothing. */
export interface Look {
  id: string;
  name: string;
  blurb: string;
  curve: { lift: number; shadow: number; mid: number; highlight: number; roll: number };
  split: { rs: number; gs: number; bs: number; rh: number; gh: number; bh: number };
  temperature: number;
  saturation: number;
  contrast: number;
  glow: number;
  /** Defaults for the dials, 0-100, used until you move them. */
  grain: number;
  vignette: number;
  sharpen: number;
  skinSmooth: number;
  subjectPop: number;
  monochrome: boolean;
}

/** What the analyser measured about the source. All normalised to 0-1. */
export interface PhotoStats {
  width: number;
  height: number;
  mean: { r: number; g: number; b: number };
  bright: { r: number; g: number; b: number };
  luma: number;
  black: number;
  white: number;
  saturation: number;
  focus: number;
  noise: number;
  skin: number;
  /** Null when segmentation isn't installed. */
  subject: number | null;
  focal: { x: number; y: number } | null;
}

export interface PhotoCorrection {
  gain: { r: number; g: number; b: number };
  gamma: number;
  blackPoint: number;
  whitePoint: number;
  notes: string[];
}

export interface PhotoRecipe {
  lookId: string;
  strength: number;
  autoCorrect: boolean;
  /** -1 on any dial means "whatever the look asks for". */
  skinSmooth: number;
  subjectPop: number;
  grain: number;
  vignette: number;
  sharpen: number;
  denoise: number;
  crop: CropFormat;
  framing: 'auto' | 'center';
  lut: string | null;
}

/**
 * The analyser's measured fallbacks for the dials that are corrections rather
 * than taste. Kept on the job so `auto` resolves to what was measured.
 */
export interface PhotoSuggestion {
  denoise: number;
  /** Multiplies the look's sharpening. Below 1 for a soft photo. */
  sharpenScale: number;
}

/** What every dial resolves to right now, including the ones left on auto. */
export interface PhotoDials {
  sharpen: number;
  denoise: number;
  skinSmooth: number;
  subjectPop: number;
  grain: number;
  vignette: number;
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
  name: string;
  source: string;
  mask: string | null;
  stats: PhotoStats | null;
  correction: PhotoCorrection | null;
  suggested: PhotoSuggestion;
  /** ffmpeg filter undoing the EXIF orientation, resolved once at analysis. */
  orientation: string | null;
  recipe: PhotoRecipe;
  preview: string | null;
  before: string | null;
  beforeKey: string | null;
  exports: PhotoExport[];
  log: { at: string; stage: string; message: string }[];
  /**
   * Server-computed. Present on every single-job response — a fetch, an
   * upload, a recipe change or an export — and absent only on the list.
   */
  geometry?: { crop: { w: number; h: number; x: number; y: number }; out: { w: number; h: number } } | null;
  /**
   * What each dial resolved to for the render that just ran. Read rather than
   * recomputed from the look, so the number beside a dial is the number the
   * picture was made with.
   */
  dials?: PhotoDials;
}

export interface PhotoOptions {
  looks: Look[];
  /** .cube files found in assets/luts. */
  luts: string[];
  stickers: string[];
  stickerPresets: { id: string; name: string }[];
  canGenerateStickers: boolean;
  defaults: PhotoRecipe;
  formats: { id: CropFormat; label: string }[];
  /** Without it there is no subject matte: no smart crop, no background blur. */
  segmentation: boolean;
  /** How many files the server accepts in one upload. The client batches to this. */
  perRequest: number;
}

export interface Status {
  ffmpeg: boolean;
  piper: boolean;
  voices: string[];
  clipProvider: string;
  youtube: boolean;
  castLocked: boolean;
  castSize: number;
  maxCast: number;
  durationTarget: { min: number; max: number };
}

/** Both ways the API server being down reaches the browser say nothing useful. */
const UNREACHABLE =
  'Could not reach the API server on port 8788 — is `npm run dev` still running?';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  // FormData must set its own Content-Type, because only the browser knows the
  // multipart boundary it generated. Forcing application/json here would make
  // the server parse a clip upload as JSON and reject it.
  const isForm = init?.body instanceof FormData;

  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: isForm
        ? (init?.headers ?? {})
        : { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch {
    // fetch only rejects when the request never completed: the API isn't
    // listening, or it dropped the connection. The browser's own wording for
    // that is "Failed to fetch", which tells you nothing about a two-process
    // dev setup where one half is simply not running.
    throw new Error(UNREACHABLE);
  }
  if (!res.ok) {
    // Every route on this server answers a failure with { error }. A 5xx whose
    // body is not that JSON did not come from the server at all — it is vite's
    // proxy reporting that nothing is listening on 8788, and its own wording
    // for that is a bare "Internal Server Error".
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    if (body?.error) throw new Error(body.error);
    throw new Error(res.status >= 500 ? UNREACHABLE : `Request failed (${res.status})`);
  }
  return res.status === 204 ? (undefined as T) : ((await res.json()) as T);
}

const post = <T,>(url: string, body?: unknown) =>
  request<T>(url, { method: 'POST', body: body ? JSON.stringify(body) : undefined });
const put = <T,>(url: string, body: unknown) =>
  request<T>(url, { method: 'PUT', body: JSON.stringify(body) });
const patch = <T,>(url: string, body: unknown) =>
  request<T>(url, { method: 'PATCH', body: JSON.stringify(body) });

/* --------------------------------------------------------------- clips --- */

export type ClipStyle = 'headline' | 'closeup' | 'cinematic';

export type ClipStage =
  | 'queued' | 'fetching' | 'selecting' | 'titling' | 'cutting' | 'ready' | 'failed';

export interface ClipCandidate {
  index: number;
  start: number;
  end: number;
  score: number;
  laughs: number;
  words: number;
  transcript: string;
  title: string | null;
  file: string | null;
  style: ClipStyle;
  /** Camera cuts the source makes inside the window — what auto-pick reads. */
  sourceCuts: number;
  /** Server-added: playable URL under /media, or null before it is cut. */
  url: string | null;
}

export interface ClipJob {
  id: string;
  createdAt: string;
  updatedAt: string;
  stage: ClipStage;
  error: string | null;
  url: string;
  videoId: string;
  sourceTitle: string;
  channel: string;
  duration: number;
  captionLang: string;
  count: number;
  styleMode: ClipStyle | 'auto';
  raw: boolean;
  roman: Record<string, string>;
  candidates: ClipCandidate[];
  log: { at: string; stage: ClipStage; message: string }[];
}

export interface ClipStyleOption {
  id: ClipStyle | 'auto';
  label: string;
  blurb: string;
}

export interface DiscoverSource {
  id: string; title: string; channel: string;
  duration: number; views: number; thumbnail: string | null; url: string;
  language: 'hindi' | 'english';
}

export interface DiscoverPreset {
  id: string; name: string; language: 'hindi' | 'english';
  /** 'clips' is a channel of finished cuts; 'show' is full episodes to cut. */
  kind: 'clips' | 'show' | 'twitch';
}

export interface ClipOptions {
  ytdlp: boolean;
  llm: boolean;
  model: string | null;
  defaultCount: number;
  styles: ClipStyleOption[];
}

/* ---------------------------------------------------------------- edits --- */

export type EditStage = 'idle' | 'rendering' | 'ready' | 'failed';
export type EditFont =
  | 'poppins' | 'montserrat' | 'anton' | 'bebas' | 'playfair' | 'devanagari';
export type EditEffectKind =
  | 'punch' | 'shake' | 'flash' | 'glitch' | 'zoom' | 'whip' | 'rumble' | 'finisher';

export interface EditCaptionStyle {
  font: EditFont; colour: string; size: number;
  outline: number; outlineColour: string; glow: number;
  italic: boolean; align: 'left' | 'centre'; animate: boolean; y: number;
}

export interface EditCaption {
  id: string; text: string; start: number; end: number;
  x: number;
  /** All optional: unset fields inherit the project's captionStyle. */
  y?: number;
  size?: number; colour?: string; outline?: number; outlineColour?: string;
  font?: EditFont; animate?: boolean;
  italic?: boolean; glow?: number; align?: 'left' | 'centre'; group?: string;
}
export interface EditEffect {
  id: string; kind: EditEffectKind; at: number; duration: number; intensity: number;
}
export interface EditSpeed { id: string; start: number; end: number; rate: number }

export interface EditOverlay {
  id: string; asset: string; kind: 'image' | 'video';
  at: number; duration: number; x: number; y: number; scale: number;
  sound: boolean; muted: boolean; animate: boolean;
}

export interface MusicHit { id: string; title: string; channel: string; duration: number }
export interface MusicPeaks { file: string; duration: number; peaks: number[] }

export interface EditProject {
  id: string; createdAt: string; updatedAt: string;
  stage: EditStage; error: string | null;
  name: string; source: string;
  sourceWidth: number; sourceHeight: number; sourceDuration: number;
  trimStart: number; trimEnd: number;
  fit: 'crop' | 'blur' | 'pad';
  cropX: number; cropY: number; zoom: number;
  captions: EditCaption[]; effects: EditEffect[]; speeds: EditSpeed[];
  overlays: EditOverlay[];
  origin: { clipJob: string; sourceStart: number } | null;
  muteEffects: boolean; muteOverlays: boolean;
  music: { file: string | null; volume: number; offset: number; sourceVolume: number };
  grade: { contrast: number; saturation: number; brightness: number };
  captionStyle: EditCaptionStyle;
  look: { id: string; strength: number };
  lut: string | null;
  focusBlur: { enabled: boolean; x: number; y: number; radius: number; amount: number };
  output: { width: number; height: number; fps: number };
  rendered: string | null;
  log: { at: string; stage: EditStage; message: string }[];
  /** Server-added. */
  sourceUrl: string;
  renderedUrl: string | null;
}

export interface EditOptions {
  music: string[];
  emoji: string[];
  memes: { file: string; kind: 'image' | 'video' }[];
  sfx: string[];
  luts: string[];
  stickers: string[];
  stickerPresets: { id: string; name: string }[];
  canGenerateStickers: boolean;
  looks: { id: string; name: string; blurb: string }[];
  fonts: { id: EditFont; name: string; italic: boolean }[];
  effects: {
    kind: EditEffectKind; label: string; hasDuration: boolean; defaultDuration?: number;
  }[];
}

export const api = {
  status: () => request<Status>('/api/status'),
  stylePresets: () => request<StylePreset[]>('/api/style-presets'),

  getCast: () => request<Cast>('/api/cast'),
  setCastStyle: (stylePresetId: string) => put<Cast>('/api/cast/style', { stylePresetId }),
  addMember: () => post<Cast>('/api/cast/members'),
  updateMember: (id: string, body: Partial<Character>) =>
    patch<Cast>(`/api/cast/members/${id}`, body),
  deleteMember: (id: string) => request<Cast>(`/api/cast/members/${id}`, { method: 'DELETE' }),
  previewMember: (id: string, body: { description: string }) =>
    post<{ cast: Cast; member: Character; previewUrl: string }>(
      `/api/cast/members/${id}/preview`,
      body,
    ),
  previewVoice: (id: string, body: { voice: string; voiceRate: number }) =>
    post<{ url: string }>(`/api/cast/members/${id}/voice-preview`, body),
  lockCast: () => post<Cast>('/api/cast/lock'),
  unlockCast: () => post<Cast>('/api/cast/unlock'),
  listVoices: () => request<{ voices: string[]; pool: string[] }>('/api/voices'),

  getChannel: () => request<Channel>('/api/channel'),
  saveChannel: (body: Partial<Channel>) => put<Channel>('/api/channel', body),
  refillTopics: () => post<Channel>('/api/channel/topics/refill'),

  listJobs: () => request<{ running: string | null; jobs: Job[] }>('/api/jobs'),
  getJob: (id: string) => request<Job>(`/api/jobs/${id}`),
  createJob: (body: { scriptText: string; backgroundId?: string; clipProvider?: string }) =>
    post<Job>('/api/jobs', body),
  listBackgrounds: () =>
    request<{ backgrounds: Background[] }>('/api/jobs/backgrounds/library').then((r) => r.backgrounds),
  listAvatars: () => request<{ avatars: string[] }>('/api/avatars').then((r) => r.avatars),
  vocabulary: () =>
    request<{ emotions: string[]; cameras: string[]; animations: string[] }>(
      '/api/jobs/script/vocabulary',
    ),
  deleteJob: (id: string) => request<void>(`/api/jobs/${id}`, { method: 'DELETE' }),
  updateScene: (id: string, index: number, body: Partial<Scene>) =>
    patch<Scene>(`/api/jobs/${id}/scenes/${index}`, body),
  updateMeta: (id: string, body: Partial<Script>) => patch<Script>(`/api/jobs/${id}/meta`, body),
  rebuild: (
    id: string,
    body: { sceneIndexes?: number[]; regenerateImages?: boolean; regenerateVoice?: boolean },
  ) => post<{ started: boolean }>(`/api/jobs/${id}/rebuild`, body),

  editOptions: () => request<EditOptions>('/api/edits/options'),
  listEdits: () => request<{ projects: EditProject[] }>('/api/edits').then((r) => r.projects),
  getEdit: (id: string) => request<EditProject>(`/api/edits/${id}`),
  createEdit: (file: File) => {
    const form = new FormData();
    form.append('clip', file);
    return request<EditProject>('/api/edits', { method: 'POST', body: form });
  },
  createEditFromMedia: (path: string) =>
    post<EditProject>('/api/edits/from-media', { path }),
  updateEdit: (id: string, body: Partial<EditProject>) =>
    patch<EditProject>(`/api/edits/${id}`, body),
  renderEdit: (id: string, preview: boolean) =>
    post<EditProject>(`/api/edits/${id}/render${preview ? '?preview=1' : ''}`),
  deleteEdit: (id: string) => request<void>(`/api/edits/${id}`, { method: 'DELETE' }),
  makeSticker: (body: { preset?: string; prompt?: string; name?: string; seed?: number }) =>
    post<{ file: string }>('/api/edits/stickers', body),
  autoCaption: (id: string, wordsPerCard: number) =>
    post<EditProject>(`/api/edits/${id}/autocaption`, { wordsPerCard }),
  searchMusic: (q: string) =>
    request<{ results: MusicHit[] }>(`/api/edits/music/search?q=${encodeURIComponent(q)}`)
      .then((r) => r.results),
  fetchMusic: (id: string, title: string) =>
    post<{ file: string }>('/api/edits/music/fetch', { id, title }),
  musicPeaks: (file: string) =>
    request<MusicPeaks>(`/api/edits/music/peaks?file=${encodeURIComponent(file)}&buckets=700`),

  clipOptions: () => request<ClipOptions>('/api/clips/options'),
  discoverPresets: () =>
    request<{ channels: DiscoverPreset[] }>('/api/clips/discover/channels')
      .then((r) => r.channels),
  discover: (params: { channel?: string; q?: string }) => {
    const qs = new URLSearchParams();
    if (params.channel) qs.set('channel', params.channel);
    if (params.q) qs.set('q', params.q);
    return request<{ results: DiscoverSource[] }>(`/api/clips/discover?${qs}`)
      .then((r) => r.results);
  },
  rawness: (url: string) =>
    request<Rawness>(`/api/clips/rawness?url=${encodeURIComponent(url)}`),
  discoverTrending: () =>
    request<{ results: DiscoverSource[] }>('/api/clips/discover/trending?limit=18')
      .then((r) => r.results),
  listClips: () => request<{ clips: ClipJob[] }>('/api/clips').then((r) => r.clips),
  getClip: (id: string) => request<ClipJob>(`/api/clips/${id}`),
  createClip: (
    body: {
      url: string; count: number; style: ClipStyle | 'auto';
      raw: boolean; force?: boolean; captions?: boolean;
    },
  ) =>
    post<ClipJob>('/api/clips', body),
  updateCandidate: (
    id: string,
    index: number,
    body: { title?: string; start?: number; end?: number; style?: ClipStyle },
  ) =>
    patch<ClipJob>(`/api/clips/${id}/candidate/${index}`, body),
  recutClip: (id: string, index: number) => post<ClipJob>(`/api/clips/${id}/recut/${index}`),
  deleteClip: (id: string) => request<void>(`/api/clips/${id}`, { method: 'DELETE' }),

  reelOptions: () => request<ReelOptions>('/api/reels/options'),
  /** Derived timing for a spec, without committing to a render. */
  previewReel: (spec: ReelSpec) =>
    post<{ spec: ReelSpec; grid: ReelGrid; problems: string[] }>('/api/reels/preview', spec),
  listReels: () => request<{ running: string | null; reels: ReelJob[] }>('/api/reels'),
  createReel: (spec: ReelSpec) => post<ReelJob>('/api/reels', spec),
  deleteReel: (id: string) => request<void>(`/api/reels/${id}`, { method: 'DELETE' }),

  flowOptions: () => request<FlowOptions>('/api/flow/options'),
  /** Writes a subject from a topic, without committing to a video. */
  suggestFlowSubject: (topic: string) =>
    post<{ subject: string }>('/api/flow/subject', { topic }).then((r) => r.subject),
  listFlows: () => request<{ flows: FlowJob[] }>('/api/flow').then((r) => r.flows),
  getFlow: (id: string) => request<FlowJob>(`/api/flow/${id}`),
  createFlow: (body: { topic: string; subject: string; targetSeconds: number; shotSeconds: number }) =>
    post<FlowJob>('/api/flow', body),
  replanFlow: (id: string) => post<FlowJob>(`/api/flow/${id}/plan`),
  /**
   * Multipart, not JSON — clips are megabytes. Content-Type is deliberately
   * left unset so the browser writes its own multipart boundary.
   */
  uploadFlowClip: (id: string, index: number, file: File) => {
    const body = new FormData();
    body.append('clip', file);
    return request<FlowJob>(`/api/flow/${id}/shots/${index}`, { method: 'POST', body });
  },
  deleteFlowClip: (id: string, index: number) =>
    request<FlowJob>(`/api/flow/${id}/shots/${index}`, { method: 'DELETE' }),
  uploadFlowCharacter: (id: string, characterId: string, file: File) => {
    const body = new FormData();
    body.append('image', file);
    return request<FlowJob>(`/api/flow/${id}/characters/${characterId}`, { method: 'POST', body });
  },
  deleteFlowCharacter: (id: string, characterId: string) =>
    request<FlowJob>(`/api/flow/${id}/characters/${characterId}`, { method: 'DELETE' }),
  finaliseFlow: (id: string) => post<FlowJob>(`/api/flow/${id}/finalise`),
  deleteFlow: (id: string) => request<void>(`/api/flow/${id}`, { method: 'DELETE' }),

  photoOptions: () => request<PhotoOptions>('/api/photo/options'),
  listPhotos: () => request<{ photos: PhotoJob[]; analysing: number }>('/api/photo'),
  getPhoto: (id: string) => request<PhotoJob>(`/api/photo/${id}`),
  /**
   * Multipart, not JSON — a camera-roll photo is megabytes, and several are
   * dropped at once. Content-Type is left unset so the browser writes its own
   * multipart boundary.
   */
  uploadPhotos: (files: File[]) => {
    const body = new FormData();
    for (const file of files) body.append('photos', file);
    return request<{ photos: PhotoJob[]; failed: { name: string; error: string }[] }>(
      '/api/photo',
      { method: 'POST', body },
    );
  },
  reanalysePhoto: (id: string) => post<PhotoJob>(`/api/photo/${id}/reanalyse`),
  // Named `body` rather than `patch`: the helper on the line below is also
  // called patch, and shadowing it here makes the call recurse into itself.
  updatePhotoRecipe: (id: string, body: Partial<PhotoRecipe>) =>
    patch<PhotoJob>(`/api/photo/${id}/recipe`, body),
  exportPhoto: (id: string, formats: CropFormat[]) =>
    post<PhotoJob>(`/api/photo/${id}/export`, { formats }),
  deletePhoto: (id: string) => request<void>(`/api/photo/${id}`, { method: 'DELETE' }),

  youtubeStatus: () => request<{ configured: boolean; authorized: boolean }>('/api/youtube/status'),
  upload: (id: string, privacyStatus: 'private' | 'unlisted') =>
    post<{ videoId: string; url: string }>(`/api/youtube/upload/${id}`, { privacyStatus }),
};

/**
 * Media lives under /media/<jobId>/... — proxied to the server in dev.
 * Artifact paths are stored with the host separator, so normalize for URLs.
 */
export const mediaUrl = (jobId: string, relative: string) =>
  `/media/${jobId}/${relative.replace(/\\/g, '/')}`;
