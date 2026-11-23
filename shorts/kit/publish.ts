import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PATHS } from '../../server/src/config.js';

/**
 * Uploads a finished Short to the channel's own YouTube through the Data API, scheduled or private. TikTok and
 * Instagram are posted by hand from the folders queue.ts makes. Run from server/:
 *
 *   npx tsx ../shorts/kit/publish.ts dagen-h --private     uploaded as a private video, to check it before anyone sees it
 *   npx tsx ../shorts/kit/publish.ts dagen-h               scheduled for post.json's `schedule.youtube` (UK time)
 *   npx tsx ../shorts/kit/publish.ts dagen-h --now         public straight away
 *   npx tsx ../shorts/kit/publish.ts dagen-h --thumbnail   sets the cover frame on the video already posted
 *   npx tsx ../shorts/kit/publish.ts --login               signs in to YouTube again, and nothing else
 *
 * What is posted is output/shorts/<name>/<name>.mp4, with the words in shorts/<name>/post.json. Nothing goes public
 * unless post.json names a time to publish (queue.ts fills it in) or `--now` is given. What was posted is written to
 * output/shorts/<name>/published.json, and a platform already listed there is not posted to again.
 *
 * The keys live in ~/.silly-true-stories/, outside the project and git: youtube-client.json is the Google Cloud
 * "Desktop app" client, and youtube-token.json the sign-in it gives, which this keeps fresh.
 */

const SECRETS = path.join(os.homedir(), '.silly-true-stories');
const CLIENT = path.join(SECRETS, 'youtube-client.json');
const TOKEN = path.join(SECRETS, 'youtube-token.json');
const SCOPE = 'https://www.googleapis.com/auth/youtube.upload';

export type Platform = 'tiktok' | 'youtube' | 'instagram';

export interface Post {
  /** The story's short name, used for the posting folders: "Dagen H". */
  label?: string;
  /**
   * UK time, "2026-10-18 18:00", when it goes out on each platform, filled in by queue.ts; "posted" for one that was
   * posted by hand before it was queued.
   */
  schedule?: Partial<Record<Platform, string>>;
  /** The older single time, for YouTube; `schedule.youtube` wins. */
  publishAt?: string;
  /** The comment to post and pin under the video on every platform. */
  pinnedComment?: string;
  youtube: {
    title: string;
    description: string;
    tags?: string[];
    /** 23 is Comedy, 24 Entertainment, 27 Education. */
    category?: string;
    /** YouTube's "altered or synthetic content" answer; the checklist says Yes for our AI voice. */
    syntheticMedia?: boolean;
    /** Not settable through the API: printed, to pin by hand. Falls back to the post's own. */
    pinnedComment?: string;
  };
  tiktok?: { caption: string };
  instagram?: { caption: string };
}

export interface YouTubePost { id: string; url: string; privacy: string; publishAt?: string; channel: string; at: string }
export interface Published {
  youtube?: YouTubePost;
  /** Copies posted before an `--again`, newest last, so none is forgotten. */
  youtubeEarlier?: YouTubePost[];
}

const writePrivate = (file: string, data: unknown) => {
  fs.mkdirSync(SECRETS, { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, JSON.stringify(data, null, 1), { mode: 0o600 });
};

/** "2026-10-18 18:00" on a UK clock, as an instant: London is GMT or BST depending on the date. */
export function ukTime(when: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})$/.exec(when.trim());
  if (!m) throw new Error(`The time "${when}" should look like "2026-10-18 18:00" (UK time)`);
  const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
  const asUtc = Date.UTC(y, mo - 1, d, h, mi);
  const real = new Date(asUtc);
  if (real.getUTCMonth() !== mo - 1 || real.getUTCDate() !== d || h > 23 || mi > 59) throw new Error(`The time "${when}" is not a real date and time`);
  // What a London clock reads at that UTC instant tells how far London is ahead of UTC then.
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(asUtc)).map((p) => [p.type, p.value]));
  const london = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!);
  return new Date(asUtc - (london - asUtc));
}

// ---- YouTube sign-in ----------------------------------------------------------------------------------------

interface Client { client_id: string; client_secret: string; auth_uri: string; token_uri: string }
interface Token { refresh_token: string; access_token?: string; expires_at?: number }

function client(): Client {
  if (!fs.existsSync(CLIENT)) throw new Error(`No Google client at ${CLIENT}: download the Desktop app client's JSON there`);
  const json = JSON.parse(fs.readFileSync(CLIENT, 'utf8')) as { installed?: Client };
  if (!json.installed) throw new Error(`${CLIENT} is not a "Desktop app" client`);
  return json.installed;
}

async function tokenRequest(c: Client, form: Record<string, string>) {
  const res = await fetch(c.token_uri, { method: 'POST', body: new URLSearchParams({ client_id: c.client_id, client_secret: c.client_secret, ...form }) });
  const body = (await res.json()) as { access_token?: string; refresh_token?: string; expires_in?: number; error?: string; error_description?: string };
  if (!res.ok || !body.access_token) throw new Error(`Google sign-in failed: ${body.error ?? res.status} ${body.error_description ?? ''}`.trim());
  return body as { access_token: string; refresh_token?: string; expires_in: number };
}

/**
 * Google's loopback sign-in for desktop apps: a one-off page on 127.0.0.1 catches the code the browser is sent back
 * with, and PKCE ties that code to this run.
 */
async function signIn(): Promise<Token> {
  const c = client();
  const verifier = crypto.randomBytes(48).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const state = crypto.randomBytes(16).toString('hex');
  const server = http.createServer();
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const redirect = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  const url = `${c.auth_uri}?${new URLSearchParams({
    client_id: c.client_id, redirect_uri: redirect, response_type: 'code', scope: SCOPE,
    access_type: 'offline', prompt: 'consent', code_challenge: challenge, code_challenge_method: 'S256', state,
  })}`;
  console.log('Opening Google sign-in in your browser. If it does not open, visit:\n' + url + '\n');
  spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
  const code = await new Promise<string>((ok, fail) => {
    const timer = setTimeout(() => fail(new Error('Sign-in was not finished within 15 minutes')), 15 * 60_000);
    server.on('request', (req, res) => {
      const q = new URL(req.url ?? '/', redirect).searchParams;
      if (!q.has('code') && !q.has('error')) return void res.writeHead(404).end();
      const good = q.get('state') === state && q.has('code');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        .end(`<p style="font:20px system-ui;margin:40px">${good ? 'Signed in. You can close this tab.' : 'Sign-in did not work: ' + (q.get('error') ?? 'unexpected reply')}</p>`);
      clearTimeout(timer);
      good ? ok(q.get('code')!) : fail(new Error(`Google sign-in: ${q.get('error') ?? 'state did not match'}`));
    });
  }).finally(() => server.close());
  const t = await tokenRequest(c, { grant_type: 'authorization_code', code, redirect_uri: redirect, code_verifier: verifier });
  if (!t.refresh_token) throw new Error('Google gave no refresh token; remove the app at myaccount.google.com/connections and sign in again');
  const token = { refresh_token: t.refresh_token, access_token: t.access_token, expires_at: Date.now() + t.expires_in * 1000 };
  writePrivate(TOKEN, token);
  console.log(`Signed in; kept in ${TOKEN}`);
  return token;
}

/** A working access token: the saved one, refreshed when it has under a minute left, or a new sign-in. */
async function accessToken(): Promise<string> {
  if (!fs.existsSync(TOKEN)) return (await signIn()).access_token!;
  const token = JSON.parse(fs.readFileSync(TOKEN, 'utf8')) as Token;
  if (token.access_token && (token.expires_at ?? 0) > Date.now() + 60_000) return token.access_token;
  try {
    const t = await tokenRequest(client(), { grant_type: 'refresh_token', refresh_token: token.refresh_token });
    writePrivate(TOKEN, { ...token, access_token: t.access_token, expires_at: Date.now() + t.expires_in * 1000 });
    return t.access_token;
  } catch (e) {
    // invalid_grant: the sign-in was withdrawn or has lapsed, so ask for a fresh one rather than fail.
    if (!String(e).includes('invalid_grant')) throw e;
    console.log('The saved YouTube sign-in no longer works; signing in again.');
    return (await signIn()).access_token!;
  }
}

// ---- YouTube upload -----------------------------------------------------------------------------------------

interface Uploaded { id: string; snippet: { channelTitle: string }; status: { privacyStatus: string; uploadStatus: string } }

/**
 * Sends the video with YouTube's resumable upload: a session is opened with the metadata, then the bytes follow,
 * and if the connection drops YouTube is asked how much arrived and the rest is sent.
 */
export async function uploadYouTube(file: string, post: Post, privacy: 'private' | 'unlisted' | 'public', publishAt?: Date): Promise<Uploaded> {
  const y = post.youtube;
  for (const [field, text] of [['title', y.title], ['description', y.description]] as const) {
    if (/[<>]/.test(text)) throw new Error(`YouTube does not allow < or > in the ${field}`);
  }
  if ([...y.title].length > 100) throw new Error(`YouTube titles are at most 100 characters (this is ${[...y.title].length})`);
  const tagLength = (y.tags ?? []).reduce((n, t) => n + t.length + (t.includes(' ') ? 2 : 0), 0) + Math.max(0, (y.tags?.length ?? 0) - 1);
  if (tagLength > 500) throw new Error(`YouTube tags are at most 500 characters together (these are ${tagLength})`);
  if (Buffer.byteLength(y.description) > 5000) throw new Error(`YouTube descriptions are at most 5000 bytes (this is ${Buffer.byteLength(y.description)})`);
  const meta = {
    snippet: {
      title: y.title, description: y.description, tags: y.tags ?? [], categoryId: y.category ?? '23',
      defaultLanguage: 'en-GB', defaultAudioLanguage: 'en',
    },
    status: {
      privacyStatus: privacy, ...(publishAt ? { publishAt: publishAt.toISOString() } : {}),
      selfDeclaredMadeForKids: false, containsSyntheticMedia: y.syntheticMedia ?? true, embeddable: true, license: 'youtube',
    },
  };
  const size = fs.statSync(file).size;
  const open = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json; charset=UTF-8',
      'X-Upload-Content-Length': String(size), 'X-Upload-Content-Type': 'video/mp4',
    },
    body: JSON.stringify(meta),
  });
  const session = open.headers.get('location');
  if (!open.ok || !session) throw new Error(`YouTube would not start the upload: ${open.status} ${await open.text()}`);

  const bytes = fs.readFileSync(file);
  let from = 0;
  for (let attempt = 1; ; attempt++) {
    console.log(`  uploading ${(size / 1e6).toFixed(1)} MB${from ? ` from ${(from / 1e6).toFixed(1)} MB` : ''}…`);
    const res = await fetch(session, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'video/mp4', ...(from ? { 'Content-Range': `bytes ${from}-${size - 1}/${size}` } : {}) },
      body: bytes.subarray(from), redirect: 'manual',
    }).catch((e: Error) => ({ ok: false, status: 0, text: async () => e.message }) as unknown as Response);
    if (res.ok) return (await res.json()) as Uploaded;
    if ((res.status && res.status < 500 && res.status !== 308) || attempt === 5) throw new Error(`YouTube upload failed: ${res.status} ${await res.text()}`);
    await new Promise((r) => setTimeout(r, 2 ** attempt * 1000));
    const asked = await fetch(session, { method: 'PUT', headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Range': `bytes */${size}` }, redirect: 'manual' })
      .catch(() => undefined);
    if (asked?.ok) return (await asked.json()) as Uploaded;
    const range = asked?.headers.get('range');
    from = range ? Number(range.split('-')[1]) + 1 : 0;
  }
}

/**
 * Sets the cover frame (<name>-cover.jpg, the headline the Short opens on) as the video's thumbnail. YouTube allows
 * this only on channels it has opened custom thumbnails to, so a refusal is reported, not treated as a failure.
 */
async function setThumbnail(id: string, cover: string) {
  if (!fs.existsSync(cover)) return console.log(`  no thumbnail: ${cover} does not exist`);
  const res = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${id}&uploadType=media`, {
    method: 'POST', headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'image/jpeg' }, body: fs.readFileSync(cover),
  });
  if (res.ok) return console.log(`  thumbnail set from ${path.basename(cover)}`);
  const why = (((await res.json().catch(() => ({}))) as { error?: { message?: string } }).error?.message ?? '').replace(/<[^>]+>/g, '');
  console.log(`  thumbnail not set (${res.status}${why ? `: ${why}` : ''}); pick the opening frame in Studio instead`);
}

/** Moves an uploaded, still-private video's scheduled publish time (status is replaced whole, so it is resent). */
export async function reschedule(id: string, when: Date, syntheticMedia = true) {
  const res = await fetch('https://www.googleapis.com/youtube/v3/videos?part=status', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ id, status: { privacyStatus: 'private', publishAt: when.toISOString(), selfDeclaredMadeForKids: false, containsSyntheticMedia: syntheticMedia, embeddable: true, license: 'youtube' } }),
  });
  if (!res.ok) throw new Error(`YouTube would not change the time: ${res.status} ${await res.text()}`);
  return (await res.json()) as { status: { publishAt?: string; privacyStatus: string } };
}

// ---- the post -----------------------------------------------------------------------------------------------

export async function publish(name: string, flags: string[]) {
  const source = path.join(PATHS.root, 'shorts', name, 'post.json');
  const out = path.join(PATHS.output, 'shorts', name);
  const file = path.join(out, `${name}.mp4`);
  const record = path.join(out, 'published.json');
  const cover = path.join(out, `${name}-cover.jpg`);
  if (!fs.existsSync(source)) throw new Error(`No ${source}: write the post's title and captions there first`);
  if (!fs.existsSync(file)) throw new Error(`No video at ${file}: render it with make.ts first`);
  const post = JSON.parse(fs.readFileSync(source, 'utf8')) as Post;
  const publishAt = post.schedule?.youtube ?? post.publishAt;
  const done = (fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, 'utf8')) : {}) as Published;

  // Nothing goes public by accident: private on request, otherwise a time in post.json or an explicit --now.
  let privacy: 'private' | 'public' = 'private';
  let at: Date | undefined;
  if (!flags.includes('--private')) {
    if (flags.includes('--now')) privacy = 'public';
    else if (publishAt && publishAt !== 'posted') {
      at = ukTime(publishAt);
      if (at.getTime() < Date.now() + 15 * 60_000) throw new Error(`YouTube time ${publishAt} is not at least 15 minutes ahead; change it, or use --now`);
    } else throw new Error('post.json has no YouTube time: run queue.ts to give it one, or pass --private to check it first, or --now to post it publicly at once');
  }
  const when = at ? `scheduled for ${publishAt} UK time` : privacy === 'public' ? 'PUBLIC now' : 'private';

  if (done.youtube && !flags.includes('--again')) {
    console.log(`YouTube: already posted (${done.youtube.url}); --again posts another copy`);
    if (flags.includes('--thumbnail')) await setThumbnail(done.youtube.id, cover);
  } else {
    console.log(`YouTube: "${post.youtube.title}", ${when}`);
    const v = await uploadYouTube(file, post, privacy, at);
    if (done.youtube) done.youtubeEarlier = [...(done.youtubeEarlier ?? []), done.youtube];
    done.youtube = {
      id: v.id, url: `https://youtube.com/shorts/${v.id}`, privacy: at ? 'scheduled' : v.status.privacyStatus, channel: v.snippet.channelTitle, at: new Date().toISOString(),
      ...(at ? { publishAt: at.toISOString() } : {}),
    };
    fs.writeFileSync(record, JSON.stringify(done, null, 1));
    console.log(`  done: ${done.youtube.url} on "${v.snippet.channelTitle}" (${v.status.privacyStatus}, ${v.status.uploadStatus})`);
    await setThumbnail(v.id, cover);
    console.log('  Studio: https://studio.youtube.com/video/' + v.id + '/edit');
    const pin = post.youtube.pinnedComment ?? post.pinnedComment;
    if (pin) console.log(`  Pin this comment by hand once it is live (the API cannot pin):\n    ${pin}`);
  }
}

// Run directly, or imported by make.ts for `--publish`.
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    if (args.includes('--login')) await signIn();
    else {
      const name = args.find((a) => !a.startsWith('--'));
      if (!name) throw new Error('Usage: npx tsx ../shorts/kit/publish.ts <name> [--private | --now] [--again] [--thumbnail]   or   --login');
      await publish(name, args);
    }
  } catch (e) {
    console.error(String(e instanceof Error ? e.message : e));
    process.exit(1);
  }
}
