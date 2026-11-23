/*
 * The Marketing API, as the web app sees it. Types mirror server/src/types.ts.
 */

export type AdStage =
  | 'capturing' | 'scanned' | 'planned' | 'previewing' | 'voicing' | 'scoring' | 'rendering' | 'ready' | 'failed';
export type AdSceneKind = 'hero' | 'statement' | 'carousel' | 'wall' | 'device' | 'features' | 'icons' | 'end';
export type AdMoodName = 'clear' | 'overcast' | 'rain' | 'golden' | 'night';
export interface AdTheme {
  world: 'sky' | 'studio' | 'maths' | 'table' | 'office' | 'gallery' | 'street' | 'bedroom';
  seed: number;
  props: string[];
}
export type AdMood = 'auto' | 'luxe' | 'desi' | 'upbeat' | 'calm' | 'pulse' | 'cafe' | 'gallery' | 'lofi' | 'whimsy' | 'none';
export type AdTypography = 'elegant' | 'modern' | 'bold';

export interface AdImage {
  n: number;
  path: string;
  label: string;
  width: number;
  height: number;
  bytes: number;
  screenshot: boolean;
  captured?: boolean;
  clip?: string;
  seconds?: number;
}

export interface AdProfile {
  folder: string;
  extraFolders?: string[];
  name: string;
  tagline: string;
  description: string;
  notes: string;
  icon: string | null;
  colors: string[];
  font: { regular: string; italic: string | null } | null;
  images: AdImage[];
  facts: string[];
}

export interface AdBrief {
  text: string;
  availability: string;
  cta: string;
  seconds: number;
  voice: string;
  mood: AdMood;
  excluded: number[];
  motionBlur?: boolean;
}

export interface AdScene {
  kind: AdSceneKind;
  eyebrow: string;
  headline: string;
  accent: string;
  sub: string;
  voice: string;
  images: number[];
  labels: string[];
  stat: { value: number; suffix: string; label: string } | null;
  pills: { icon: string; text: string }[];
  mood?: AdMoodName;
}

export interface AdPlan {
  title: string;
  palette: { primary: string; accent: string; dark: string; light: string };
  typography: AdTypography;
  scenes: AdScene[];
  caption: string;
  author: string;
  theme?: AdTheme;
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
  previews: string[];
  video: string | null;
  voiceOnly: string | null;
  seconds: number | null;
  log: { at: string; stage: AdStage; message: string }[];
}

export interface AdOptions {
  voices: { id: string; label: string }[];
  moods: { id: AdMood; label: string }[];
  kokoro: boolean;
  music: boolean;
  chrome: boolean;
  ffmpeg: boolean;
  running: string | null;
  home: string;
}

/** What the Capture panel can do for one ad, right now. */
export interface CaptureInfo {
  /** Ways to open the project in a browser, best first. */
  sources: { id: string; label: string; note?: string }[];
  /** Running simulators and connected Android devices. */
  devices: { id: string; name: string; platform: 'ios' | 'android' }[];
  /** Why a platform can't be used, in words. */
  notes: string[];
  recording: { deviceId: string; name: string; startedAt: number } | null;
  busy: boolean;
}

export interface WebCaptureRequest {
  url?: string;
  source?: string;
  pages?: string[];
  limit?: number;
  record?: boolean;
}

export interface FolderListing {
  path: string;
  parent: string | null;
  dirs: { name: string; path: string; project: boolean }[];
  shortcuts: { label: string; path: string }[];
}


/** Both ways the API server being down reaches the browser say nothing useful. */
const UNREACHABLE =
  'Could not reach the API server on port 8788 — is `npm run dev` still running?';

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  // FormData must set its own Content-Type, because only the browser knows the
  // multipart boundary it generated. Forcing application/json here would make
  // the server parse an upload as JSON and reject it.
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
const patch = <T,>(url: string, body: unknown) =>
  request<T>(url, { method: 'PATCH', body: JSON.stringify(body) });

export const api = {
  adOptions: () => request<AdOptions>('/api/marketing/options'),
  /** Opens the Finder's folder dialog on this Mac. `null` when cancelled. */
  pickFolder: () => post<{ folder: string | null }>('/api/marketing/pick-folder').then((r) => r.folder),
  browseFolder: (path?: string) =>
    request<FolderListing>(`/api/marketing/browse${path ? `?path=${encodeURIComponent(path)}` : ''}`),
  listAds: () => request<{ running: string | null; ads: AdJob[] }>('/api/marketing'),
  getAd: (id: string) => request<AdJob>(`/api/marketing/${id}`),
  createAd: (folder: string, extraFolders: string[] = []) =>
    post<AdJob>('/api/marketing', { folder, extraFolders }),
  updateAd: (id: string, body: { profile?: Partial<AdProfile>; brief?: Partial<AdBrief>; plan?: AdPlan }) =>
    patch<AdJob>(`/api/marketing/${id}`, body),
  rescanAd: (id: string, extraFolders: string[] = []) =>
    post<AdJob>(`/api/marketing/${id}/rescan`, { extraFolders }),
  planAd: (id: string) => post<AdJob>(`/api/marketing/${id}/plan`),
  previewAd: (id: string) => post<AdJob>(`/api/marketing/${id}/preview`),
  renderAd: (id: string) => post<AdJob>(`/api/marketing/${id}/render`),
  revealAd: (id: string) => post<{ ok: boolean }>(`/api/marketing/${id}/reveal`),
  deleteAd: (id: string) => request<void>(`/api/marketing/${id}`, { method: 'DELETE' }),
  adCapture: (id: string) => request<CaptureInfo>(`/api/marketing/${id}/capture`),
  captureWeb: (id: string, body: WebCaptureRequest) => post<AdJob>(`/api/marketing/${id}/capture/web`, body),
  captureScreenshot: (id: string, deviceId: string) => post<AdJob>(`/api/marketing/${id}/capture/screenshot`, { deviceId }),
  startRecording: (id: string, deviceId: string) =>
    post<NonNullable<CaptureInfo['recording']>>(`/api/marketing/${id}/capture/record`, { deviceId }),
  stopRecording: (id: string) => post<AdJob>(`/api/marketing/${id}/capture/stop`),
  uploadAdFiles: (id: string, files: File[]) => {
    const body = new FormData();
    for (const f of files) body.append('files', f);
    return request<AdJob>(`/api/marketing/${id}/uploads`, { method: 'POST', body });
  },
  deleteAdImage: (id: string, n: number) => request<AdJob>(`/api/marketing/${id}/image/${n}`, { method: 'DELETE' }),
};

/**
 * An ad's files live under /media/<adId>/... — proxied to the server in dev.
 * Artifact paths are stored with the host separator, so normalize for URLs.
 */
export const mediaUrl = (jobId: string, relative: string) =>
  `/media/${jobId}/${relative.replace(/\\/g, '/')}`;
