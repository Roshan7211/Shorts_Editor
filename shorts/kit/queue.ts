import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATHS } from '../../server/src/config.js';
import { publish, ukTime, type Platform, type Post, type Published } from './publish.js';

/**
 * Puts finished Shorts in the posting queue. Run from server/:
 *
 *   npx tsx ../shorts/kit/queue.ts dagen-h [more names]   gives each its next free slots, makes its folders, schedules YouTube
 *   npx tsx ../shorts/kit/queue.ts dagen-h --no-youtube   the same, but leaves the YouTube upload for later
 *   npx tsx ../shorts/kit/queue.ts --list                 everything queued, in posting order
 *
 * The slots, in UK time, two a day on every platform (from 23 Oct 2026): TikTok 12:30 and 19:30 on weekdays, 11:00 and
 * 19:30 at weekends; Instagram half an hour after each, YouTube an hour after, so a video is never on Instagram or
 * YouTube before it is on TikTok. Lunchtime UK is the US morning, the evening is the US afternoon: the windows the UK
 * timing studies and the accounts making this kind of video share (no single hour wins across them). A time already
 * in a post.json's `schedule` is kept; "posted" there means that platform was done by hand, "dropped" that it will not
 * be posted.
 *
 * Each post gets a folder in POST_FOLDER named for when it goes out, "2026-10-18 Sun 11.00 - TikTok - Dagen H", so the
 * folders sort into posting order. TikTok's and Instagram's hold the video, its cover and a text file with everything
 * to paste; YouTube uploads itself, so its folder holds only the text, for reference. A folder moved into Posted/ is
 * left alone.
 */

export const POST_FOLDER = '/Volumes/Personal/Silly True Stories - To Post';
const POSTED = path.join(POST_FOLDER, 'Posted');
const SHORTS = path.join(PATHS.root, 'shorts');
const PLATFORMS: Platform[] = ['tiktok', 'youtube', 'instagram'];
const NAMES: Record<Platform, string> = { tiktok: 'TikTok', youtube: 'YouTube (uploads itself)', instagram: 'Instagram' };
const TIMES: Record<Platform, { weekday: string[]; weekend: string[] }> = {
  tiktok: { weekday: ['12:30', '19:30'], weekend: ['11:00', '19:30'] },
  instagram: { weekday: ['13:00', '20:00'], weekend: ['11:30', '20:00'] },
  youtube: { weekday: ['13:30', '20:30'], weekend: ['12:00', '20:30'] },
};
/** No slot sooner than this, so there is time to get the post ready. */
const LEAD_MS = 30 * 60_000;

const DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' });
const LONG = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** The UK calendar date of an instant, "2026-10-18", and its weekday, "Sun". */
function ukDay(at: Date) {
  const p = Object.fromEntries(DAY.formatToParts(at).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, weekday: p.weekday! };
}

/** Every slot a platform has from today for `days` days, earliest first, as "2026-10-18 11:00". */
export function slots(platform: Platform, days = 60): string[] {
  const out: string[] = [];
  // Counted in calendar days from today's UK date, not in 24-hour steps, which skip a day when the clocks change.
  const [y, m, d] = ukDay(new Date()).date.split('-').map(Number) as [number, number, number];
  for (let i = 0; i < days; i++) {
    const { date, weekday } = ukDay(new Date(Date.UTC(y, m - 1, d + i, 12)));
    const times = weekday === 'Sat' || weekday === 'Sun' ? TIMES[platform].weekend : TIMES[platform].weekday;
    for (const t of times) out.push(`${date} ${t}`);
  }
  return out;
}

const readPost = (name: string) => JSON.parse(fs.readFileSync(path.join(SHORTS, name, 'post.json'), 'utf8')) as Post;
const queued = () => fs.readdirSync(SHORTS).filter((n) => fs.existsSync(path.join(SHORTS, n, 'post.json')));
const isTime = (v: string | undefined): v is string => !!v && v !== 'posted' && v !== 'dropped';

/** Fills in the platforms of a post that have no time yet with the first free slot each. */
function assign(name: string, post: Post): Post {
  const taken = new Set<string>();
  for (const other of queued().filter((n) => n !== name)) {
    for (const [platform, at] of Object.entries(readPost(other).schedule ?? {})) if (isTime(at)) taken.add(`${platform} ${at}`);
  }
  const schedule = { ...post.schedule };
  if (!schedule.youtube && post.publishAt) schedule.youtube = post.publishAt;
  const free = (platform: Platform, after: number) => slots(platform).find((s) => !taken.has(`${platform} ${s}`) && ukTime(s).getTime() >= after);
  const soonest = Date.now() + LEAD_MS;
  if (!schedule.tiktok) schedule.tiktok = free('tiktok', soonest);
  // TikTok goes first: the slower platforms get the video once it is out there.
  const afterTikTok = isTime(schedule.tiktok) ? Math.max(soonest, ukTime(schedule.tiktok).getTime()) : soonest;
  for (const platform of ['youtube', 'instagram'] as const) if (!schedule[platform]) schedule[platform] = free(platform, afterTikTok);
  for (const p of PLATFORMS) if (!schedule[p]) throw new Error(`No free ${NAMES[p]} slot in the next 60 days for ${name}`);
  const { publishAt: _, ...rest } = post;
  return { ...rest, schedule };
}

function folderName(at: string, platform: Platform, label: string) {
  const { date, weekday } = ukDay(ukTime(at));
  return `${date} ${weekday} ${at.slice(11).replace(':', '.')} - ${NAMES[platform]} - ${label}`;
}

/** "Sunday 18 October 2026, 11:00 UK time" */
const spoken = (at: string) => `${LONG.format(ukTime(at))}, ${at.slice(11)} UK time`;

const rule = '-'.repeat(60);

function text(platform: Platform, post: Post, at: string, done: Published): string {
  const pin = platform === 'youtube' ? post.youtube.pinnedComment ?? post.pinnedComment : post.pinnedComment ?? post.youtube.pinnedComment;
  const lines = [`SILLY TRUE STORIES - ${NAMES[platform].toUpperCase()} - ${post.label}`, `Goes out: ${spoken(at)}`, ''];
  if (platform === 'youtube') {
    const v = done.youtube;
    lines.push(
      v ? `Uploaded and scheduled: ${v.url}\nStudio: https://studio.youtube.com/video/${v.id}/edit` : 'Not uploaded yet: run queue.ts again without --no-youtube.',
      '', 'TITLE', rule, post.youtube.title, rule, '', 'DESCRIPTION', rule, post.youtube.description, rule, '',
      'TAGS', rule, (post.youtube.tags ?? []).join(', '), rule, '',
      ...(pin ? ['COMMENT TO PIN (after it goes live: post it from the channel, then Pin)', rule, pin, rule, ''] : []),
      'ALREADY SET BY THE UPLOAD: not made for kids, altered content Yes, the headline frame as thumbnail.',
    );
  } else {
    const caption = platform === 'tiktok' ? post.tiktok?.caption : post.instagram?.caption;
    if (!caption) throw new Error(`post.json has no ${platform}.caption for ${post.label}`);
    lines.push(
      `Video: ${post.label}.mp4 (in this folder)   Cover: cover.jpg`, '',
      'CAPTION (copy everything between the lines)', rule, caption, rule, '',
      // Videos that ask their question aloud at the end need no pinned comment.
      ...(pin ? ['COMMENT TO PIN (post it straight after, then pin it)', rule, pin, rule, ''] : []),
      'BEFORE YOU PRESS POST',
      ...(platform === 'tiktok'
        ? [
          '[ ] Upload at tiktok.com/tiktokstudio/upload (or schedule it there for the time above)',
          '[ ] Cover: Edit cover > Upload cover > cover.jpg (the headline frame)',
          '[ ] Show more / More options: turn ON "AI-generated content" (TikTok asks for it with an AI voice)',
          '[ ] Who can watch: Everyone; comments, duets and stitches on',
        ]
        : [
          '[ ] Post at instagram.com > Create > Post, choose the video; it is shared as a Reel',
          '[ ] Cover: pick the first frame, or upload cover.jpg if it offers "Select from computer"',
          '[ ] Advanced settings: turn ON "AI label" (Meta requires it for an AI voice). If the website',
          '    has no such switch, post this one from the Instagram phone app instead, where it is.',
          '[ ] Crop: Original (9:16), so nothing is cut',
        ]),
      '', 'AFTER POSTING', '[ ] Reply to comments for the first hour', '[ ] Move this folder into "Posted"',
    );
  }
  return lines.join('\n') + '\n';
}

/** Makes (or remakes, if its time moved) each platform's folder for a post, unless it is already in Posted/. */
function writeFolders(name: string, post: Post) {
  const out = path.join(PATHS.output, 'shorts', name);
  const video = path.join(out, `${name}.mp4`);
  const cover = path.join(out, `${name}-cover.jpg`);
  const record = path.join(out, 'published.json');
  const done = (fs.existsSync(record) ? JSON.parse(fs.readFileSync(record, 'utf8')) : {}) as Published;
  fs.mkdirSync(POSTED, { recursive: true });
  const label = post.label ?? name;
  for (const platform of PLATFORMS) {
    const at = post.schedule?.[platform];
    if (!isTime(at)) continue;
    const ending = ` - ${NAMES[platform]} - ${label}`;
    if (fs.readdirSync(POSTED).some((f) => f.endsWith(ending))) continue;
    const dir = path.join(POST_FOLDER, folderName(at, platform, label));
    // A folder from an earlier time for the same post is the same post moved: take it away so only one is left.
    for (const old of fs.readdirSync(POST_FOLDER).filter((f) => f.endsWith(ending) && path.join(POST_FOLDER, f) !== dir)) {
      fs.rmSync(path.join(POST_FOLDER, old), { recursive: true });
    }
    fs.mkdirSync(dir, { recursive: true });
    if (platform !== 'youtube') {
      // A hard link: the same file twice without taking the space twice (both live on the Personal drive).
      const to = path.join(dir, `${label}.mp4`);
      fs.rmSync(to, { force: true });
      try { fs.linkSync(video, to); } catch { fs.copyFileSync(video, to); }
      if (fs.existsSync(cover)) fs.copyFileSync(cover, path.join(dir, 'cover.jpg'));
    }
    fs.writeFileSync(path.join(dir, `${NAMES[platform].split(' ')[0]} text.txt`), text(platform, { ...post, label }, at, done));
    console.log(`  ${path.basename(dir)}`);
  }
}

function list() {
  const rows: [number, string][] = [];
  for (const name of queued()) {
    const post = readPost(name);
    for (const platform of PLATFORMS) {
      const at = post.schedule?.[platform];
      if (!isTime(at)) continue;
      const posted = fs.existsSync(POSTED) && fs.readdirSync(POSTED).some((f) => f.endsWith(` - ${NAMES[platform]} - ${post.label ?? name}`));
      rows.push([ukTime(at).getTime(), `${folderName(at, platform, post.label ?? name)}${posted ? '   (posted)' : ''}`]);
    }
  }
  rows.sort((a, b) => a[0] - b[0]).forEach(([, r]) => console.log(r));
  if (!rows.length) console.log('Nothing queued.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  try {
    if (args.includes('--list')) list();
    else {
      const names = args.filter((a) => !a.startsWith('--'));
      if (!names.length) throw new Error('Usage: npx tsx ../shorts/kit/queue.ts <name> [more names] [--no-youtube]   or   --list');
      for (const name of names) {
        if (!fs.existsSync(path.join(SHORTS, name, 'post.json'))) throw new Error(`No shorts/${name}/post.json`);
        if (!fs.existsSync(path.join(PATHS.output, 'shorts', name, `${name}.mp4`))) throw new Error(`No output/shorts/${name}/${name}.mp4: render it first`);
        const post = assign(name, readPost(name));
        fs.writeFileSync(path.join(SHORTS, name, 'post.json'), JSON.stringify(post, null, 1) + '\n');
        console.log(`${post.label ?? name}: ${PLATFORMS.map((p) => `${NAMES[p].split(' ')[0]} ${post.schedule![p]}`).join(', ')}`);
        if (!args.includes('--no-youtube') && isTime(post.schedule?.youtube)) await publish(name, []);
        writeFolders(name, post);
      }
      console.log(`\nFolders: ${POST_FOLDER}`);
    }
  } catch (e) {
    console.error(String(e instanceof Error ? e.message : e));
    process.exit(1);
  }
}
