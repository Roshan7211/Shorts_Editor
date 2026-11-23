import path from 'node:path';
import { ICON_WORDS, PILL_ICONS } from './prompts.js';
import type {
  AdBrief, AdImage, AdMoodName, AdPalette, AdPlan, AdProfile, AdScene, AdSceneKind, AdTheme, AdTypography,
} from '../types.js';

/**
 * Writes an ad's storyboard from the project itself — offline, free, with no
 * model and no API key.
 *
 * The copy comes from the project's own description (every clause is a
 * feature the developer already wrote down) and from the brief; pictures are
 * chosen from how the project organises them. The result is a solid draft,
 * not a finished script: every word and every picture choice is editable in
 * the tab, and that is where taste gets applied.
 */

/* -------------------------------------------------------------- colours --- */

const hexRe = /^#[0-9a-f]{6}$/i;

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}

function toHex([r, g, b]: number[]): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.round(Math.max(0, Math.min(1, v!)) * 255).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function luminance(hex: string): number {
  const lin = rgb(hex).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}

function saturation(hex: string): number {
  const c = rgb(hex);
  const max = Math.max(...c), min = Math.min(...c);
  return max === 0 ? 0 : (max - min) / max;
}

function hue(hex: string): number {
  const [r, g, b] = rgb(hex);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

export function mix(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return toHex(x.map((v, i) => v + (y[i]! - v) * t));
}

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (hi! + 0.05) / (lo! + 0.05);
};

/** A palette from the project's own colours. */
export function brandPalette(colors: string[]): AdPalette {
  const valid = colors.filter((c) => hexRe.test(c));
  const primary =
    valid.find((c) => saturation(c) > 0.3 && luminance(c) > 0.03 && luminance(c) < 0.5) ?? '#E8503A';
  const accent =
    valid.find(
      (c) =>
        c !== primary && saturation(c) > 0.25 && luminance(c) > 0.35 &&
        Math.abs(hue(c) - hue(primary)) > 18,
    ) ?? mix(primary, '#FFFFFF', 0.55);
  const dark = valid.find((c) => luminance(c) < 0.02 && saturation(c) > 0.1) ?? mix(primary, '#000000', 0.84);
  const light = valid.find((c) => luminance(c) > 0.85 && saturation(c) < 0.2) ?? mix(primary, '#FFFFFF', 0.94);
  return guardPalette({ primary, accent, dark, light });
}

/** Whatever was chosen, dark scenes stay dark and the accent stays readable on them. */
function guardPalette(p: Partial<AdPalette>, fallback?: AdPalette): AdPalette {
  const pick = (v: string | undefined, f: string) => (v && hexRe.test(v) ? v.toUpperCase() : f);
  const out = {
    primary: pick(p.primary, fallback?.primary ?? '#E8503A'),
    accent: pick(p.accent, fallback?.accent ?? '#F5C542'),
    dark: pick(p.dark, fallback?.dark ?? '#140806'),
    light: pick(p.light, fallback?.light ?? '#FAF6F2'),
  };
  for (let i = 0; i < 6 && luminance(out.dark) > 0.03; i++) out.dark = mix(out.dark, '#000000', 0.35);
  for (let i = 0; i < 6 && luminance(out.light) < 0.8; i++) out.light = mix(out.light, '#FFFFFF', 0.4);
  for (let i = 0; i < 6 && contrast(out.accent, out.dark) < 5; i++) out.accent = mix(out.accent, '#FFFFFF', 0.3);
  return out;
}

/* ----------------------------------------------------------------- text --- */

const KINDS: AdSceneKind[] = ['hero', 'statement', 'carousel', 'wall', 'device', 'features', 'icons', 'end'];
const MOODS: AdMoodName[] = ['clear', 'overcast', 'rain', 'golden', 'night'];
const WORLDS: AdTheme['world'][] = ['sky', 'studio', 'maths', 'table', 'office', 'gallery', 'street', 'bedroom', 'haveli'];
const PROPS = ['clothesline', 'uk'];

/** Tidy text to at most `max` characters, cutting at a word boundary rather than mid-word. */
export const clip = (v: unknown, max: number) => {
  const text = (typeof v === 'string' ? v : '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max + 1);
  const space = cut.lastIndexOf(' ');
  return (space > max * 0.5 ? cut.slice(0, space) : text.slice(0, max)).replace(/[\s·,;:–—-]+$/, '');
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

/**
 * The description split into features: "Design henna patterns on a hand
 * canvas, learn with guided tracing lessons, and print true-size stencils"
 * becomes three.
 */
function clauses(text: string): string[] {
  return text
    .replace(/\(.*?\)/g, '')
    .split(/[.;!?]\s+|,\s*(?:and\s+)?|\s+and\s+(?=[a-z]+\s)/i)
    .map((c) => c.trim().replace(/[.!]+$/, ''))
    .filter((c) => words(c) >= 3 && words(c) <= 14)
    .map(cap);
}

/** "Tells you when…" reads as a fragment when spoken; "It tells you when…" doesn't. */
const THIRD_PERSON = /^(tells|helps|lets|shows|gives|makes|keeps|turns|finds|brings|saves|tracks|sends|reminds|works|creates|puts)\b/i;
const spoken = (clause: string) => (THIRD_PERSON.test(clause) ? `It ${clause.charAt(0).toLowerCase()}${clause.slice(1)}` : clause);

/** The first fitting icon not already taken in this scene: three features, three different icons. */
const iconFor = (text: string, taken: string[] = []) =>
  ICON_WORDS.find(([re, icon]) => re.test(text) && !taken.includes(icon))?.[1] ??
  (['sparkle', 'star', 'check', 'heart'] as const).find((i) => !taken.includes(i))!;

/**
 * Lines the user can write into the brief to set copy directly:
 *   hook: Find your perfect mehndi
 *   tagline: Design · Learn · Print
 *   feature: Print true-size stencils        (repeatable)
 */
function directives(brief: string) {
  const grab = (key: string) =>
    [...brief.matchAll(new RegExp(`^\\s*${key}\\s*:\\s*(.+)$`, 'gim'))].map((m) => m[1]!.trim());
  return {
    hook: grab('hook')[0] ?? '',
    tagline: grab('tagline')[0] ?? '',
    features: grab('feature'),
    /** The moment before the app: "Caught out by the rain?" Becomes its own scene. */
    problem: grab('problem')[0] ?? '',
    /** What the app does about it, over the phone. */
    solution: grab('solution')[0] ?? '',
  };
}

/* ---------------------------------------------------------------- theme --- */

/**
 * The world an ad is set in, from what the app says about itself. A weather or
 * outdoor app gets a real sky; a maths app a graph-paper night where a sum is
 * worked out in 3D; an app about shared money a table after dinner; a company
 * selling its services its own office wall; anything else a studio of glossy
 * shapes in its own colours. The seed is new with every draft, so a redraft is a new
 * layout, and two ads for similar apps never share one.
 */
export function pickTheme(profile: AdProfile, brief: AdBrief): AdTheme {
  const text = `${profile.name} ${profile.description} ${profile.notes.slice(0, 4000)} ${brief.text}`.toLowerCase();
  const sky = /\b(weather|forecast|rain|sunny|sunshine|laundry|washing|outdoors?|garden\w*|umbrella|climate|drying|wind|hiking|picnic|beach)\b/;
  const maths = /\b(maths?|mathematics|algebra|calculus|equations?|arithmetic|geometry|trigonometry)\b/;
  // A company that sells its services, not an app: its ad is set in its own office.
  const company = /\b(it (development|services) company|development company|software (company|house|studio)|web (design|development) (agency|company|studio)|digital agency|engineering studio)\b/;
  const money = /\b(split(ting)? (the )?(bills?|expenses?|costs?)|expense split\w*|shared (expenses?|money|bills?)|who owes|settle up|iou)\b/;
  return {
    world: sky.test(text) ? 'sky' : maths.test(text) ? 'maths' : money.test(text) ? 'table' : company.test(text) ? 'office' : 'studio',
    seed: 1 + Math.floor(Math.random() * 2_000_000_000),
    props: [
      ...(/\b(laundry|washing line|clothes ?line|drying (your )?(clothes|washing|laundry)|hang (your )?(washing|laundry))\b/.test(text) ? ['clothesline'] : []),
      // An ad made for Britain: the table world sets its bill in pounds and its friends' names to match.
      ...(/\b(uk|britain|british|england|gbp|pounds)\b|£/.test(brief.text.toLowerCase()) ? ['uk'] : []),
    ],
  };
}

/** The weather a line of copy calls for: "Caught out by the rain?" is rain. */
function moodOf(text: string, fallback: AdMoodName = 'clear'): AdMoodName {
  if (/\b(rain\w*|storm\w*|shower\w*|wet|soak\w*|drizzle|downpour)\b/i.test(text)) return 'rain';
  if (/\b(night|dark|sleep\w*|midnight|bedtime)\b/i.test(text)) return 'night';
  if (/\b(cloud\w*|grey|gray|overcast|gloom\w*|dull)\b/i.test(text)) return 'overcast';
  if (/\b(sunset|golden|evening|dusk)\b/i.test(text)) return 'golden';
  return fallback;
}

/** "Find your perfect mehndi" → headline "Find your", accent "perfect mehndi". */
function splitHook(hook: string): { headline: string; accent: string } {
  const w = hook.replace(/[.!]+$/, '').split(/\s+/);
  if (w.length <= 2) return { headline: w.join(' '), accent: '' };
  const cut = Math.ceil(w.length / 2);
  return { headline: w.slice(0, cut).join(' '), accent: w.slice(cut).join(' ') };
}

/** A website named in the availability: "on the App Store and at venviainvites.com" → "venviainvites.com". */
export const websiteIn = (availability: string) =>
  availability.match(/\b((?:[a-z0-9-]+\.)+(?:com|app|io|co|net|org|dev|ai|in|uk|me|so|site|shop|store|xyz|studio|design))\b/i)?.[1]?.toLowerCase() ?? null;

function storeEyebrow(availability: string): string {
  const web = Boolean(websiteIn(availability)) || /\bweb\b/i.test(availability);
  if (/app store/i.test(availability) && /google play/i.test(availability)) return web ? 'On iPhone, Android and the web' : 'Now on iPhone and Android';
  if (/app store/i.test(availability) && web) return 'On the App Store and the web';
  if (/app store/i.test(availability)) return 'Now on the App Store';
  if (/google play/i.test(availability)) return 'Now on Google Play';
  if (/web/i.test(availability)) return 'Now live';
  return 'Introducing';
}

/** What the pictures are called, for the counter: "designs", "photos", "recipes"… */
function collectionNoun(profile: AdProfile, folder: string): string {
  const text = `${profile.description} ${folder}`.toLowerCase();
  for (const noun of ['designs', 'recipes', 'wallpapers', 'templates', 'stencils', 'photos', 'styles', 'looks', 'patterns']) {
    if (text.includes(noun.slice(0, -1))) return noun;
  }
  return 'pictures';
}

/* ------------------------------------------------------------- pictures --- */

/** Folder names that say nothing about what's in them. */
const GENERIC_DIR = /^(full|large|hd|images?|img|imgs|original|originals|raw|assets|pictures|photos|media|\d+x|@\dx|res|resources|public|static)$/i;

/** "assets/stencils/full" → "Stencils". */
function folderTitle(dir: string): string {
  const name = dir.split(/[\\/]/).reverse().find((part) => part && !GENERIC_DIR.test(part)) ?? path.basename(dir);
  return cap(name.replace(/[-_]+/g, ' '));
}

/**
 * Store screenshots are usually composites — a phone frame, a caption — so a
 * phone drawn around one shows a phone inside a phone. Raw captures go first.
 */
const COMPOSITE = /appstore|app-store|playstore|play-store|store[\\/]|marketing|promo/i;
const RAW_CAPTURE = /capture|raw|screens?[\\/]|simulator/i;
const rawFirst = (a: AdImage, b: AdImage) =>
  Number(COMPOSITE.test(a.label) && !RAW_CAPTURE.test(a.label)) - Number(COMPOSITE.test(b.label) && !RAW_CAPTURE.test(b.label));

/** Folders of UI chrome, thumbnails and code-drawn previews make weak ad pictures. */
const WEAK_FOLDER = /thumb|template|icon|sprite|button|ui\b|small|preview|mock/i;

interface Folder {
  dir: string;
  images: AdImage[];
  weak: boolean;
}

function folders(pool: AdImage[]): Folder[] {
  const map = new Map<string, AdImage[]>();
  for (const img of pool) {
    const dir = path.dirname(img.label);
    map.set(dir, [...(map.get(dir) ?? []), img]);
  }
  return [...map.entries()]
    .map(([dir, images]) => ({ dir, images, weak: WEAK_FOLDER.test(dir) }))
    .sort((a, b) => Number(a.weak) - Number(b.weak) || b.images.length - a.images.length);
}

/**
 * Bytes per pixel, as a stand-in for detail: a dense, textured photo
 * compresses worse than a flat one, and the dense ones are the showpieces.
 */
const detail = (i: AdImage) => i.bytes / (i.width * i.height);

/** `n` pictures spread evenly through a list, so a sorted folder gives variety. */
function spread<T>(list: T[], n: number): T[] {
  if (list.length <= n) return list;
  return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]!);
}

/* ------------------------------------------------------------ the draft --- */

function scene(kind: AdSceneKind, fields: Partial<AdScene>): AdScene {
  return {
    kind, eyebrow: '', headline: '', accent: '', sub: '', voice: '', images: [], labels: [], stat: null, pills: [],
    ...fields,
  };
}

export function endScene(profile: AdProfile, brief: AdBrief): AdScene {
  return scene('end', {
    headline: profile.name,
    sub: profile.tagline || '',
    voice: `${profile.name}. ${brief.cta}${brief.availability ? `, ${brief.availability}` : ''}.`,
  });
}

function pickTypography(text: string): AdTypography {
  if (/luxur|premium|elegan|beaut|fashion|wedding|bridal|mehndi|henna|jewel|food|recipe|wine|spa|salon|art\b|craft/i.test(text)) return 'elegant';
  if (/game|sport|fitness|gym|kids|party|music|energ|workout|race/i.test(text)) return 'bold';
  return 'modern';
}

export function draftPlan(profile: AdProfile, brief: AdBrief): AdPlan {
  const pool = profile.images.filter((i) => !brief.excluded.includes(i.n));
  const photoFolders = folders(pool.filter((i) => !i.screenshot));
  const shots = pool.filter((i) => i.screenshot);
  const said = directives(brief.text);
  const features = [
    ...said.features.map(cap),
    // Only the project's own description otherwise: the brief's prose says who the
    // ad is for and how it should feel, which isn't a feature to put on screen.
    ...clauses(profile.description),
  ].filter((c, i, all) => all.findIndex((x) => x.toLowerCase() === c.toLowerCase()) === i);

  const scenes: AdScene[] = [];
  /** Whether a feature is already spoken somewhere, allowing for "It tells…" rewording. */
  const alreadySaid = (f: string) => scenes.some((s) => s.voice.toLowerCase().includes(f.toLowerCase().slice(3)));
  const used = new Set<number>();
  const take = (list: AdImage[]) => list.filter((i) => !used.has(i.n)).map((i) => (used.add(i.n), i.n));

  const theme = pickTheme(profile, brief);

  // Hook. A photo collection opens on its best picture; anything else opens
  // on its world — the sky, the studio — with the hook as big type over it.
  const main = photoFolders[0];
  const tall = main?.images.filter((i) => i.height / i.width > 1.15) ?? [];
  const heroImage = [...(tall.length ? tall : main?.images ?? [])].sort((a, b) => detail(b) - detail(a))[0];
  const hook = said.hook ? splitHook(said.hook) : { headline: 'Meet', accent: profile.name };
  scenes.push(
    scene('hero', {
      eyebrow: storeEyebrow(brief.availability),
      ...hook,
      images: heroImage ? take([heroImage]) : [],
      voice: said.hook
        ? `${said.hook.replace(/[.!]+$/, '')}. With ${profile.name}.`
        : `Meet ${profile.name}.${features[0] ? ` ${spoken(features[0])}.` : ''}`,
      mood: moodOf(said.hook),
    }),
  );

  // The problem, when the brief names one: its own beat, in its own weather.
  if (said.problem) {
    scenes.push(
      scene('statement', {
        ...splitHook(said.problem),
        voice: said.problem.replace(/[.!]*$/, said.problem.endsWith('?') ? '' : '.'),
        mood: moodOf(said.problem, 'overcast'),
      }),
    );
  }

  // Range: a ring of the main folder, with a true count when it's a real collection.
  if (main && main.images.length >= 5) {
    const ring = [heroImage, ...spread(main.images.filter((i) => i !== heroImage), 7)].filter(
      (i): i is AdImage => Boolean(i),
    );
    const fact = profile.facts.map((f) => f.match(/^(\d+) images in (.+)$/)).find((m) => m?.[2] === main.dir);
    const count = fact ? Number(fact[1]) : main.images.length;
    const noun = collectionNoun(profile, main.dir);
    const value = count >= 20 ? Math.floor(count / 10) * 10 : count;
    ring.forEach((i) => used.add(i.n));
    scenes.push(
      scene('carousel', {
        eyebrow: 'Swipe through the collection',
        headline: 'So many',
        accent: 'to choose from',
        images: ring.map((i) => i.n),
        stat: count >= 12 ? { value, suffix: value < count ? '+' : '', label: noun } : null,
        voice: count >= 12 ? `Over ${value} ${noun}, all in one place.` : 'Find the one you love.',
      }),
    );
  }

  // Depth: a second collection on a 3D wall.
  const second = photoFolders.find((f) => f !== main && !f.weak && f.images.length >= 6);
  if (second) {
    const learn = features.find((f) => /learn|lesson|trac|guide|practi|step/i.test(f));
    scenes.push(
      scene('wall', {
        eyebrow: folderTitle(second.dir),
        headline: learn ? 'Learn it,' : 'Explore',
        accent: learn ? 'step by step' : 'every style',
        sub: clip(learn ?? '', 60),
        images: take(spread(second.images, 24)),
        voice: learn ? `${spoken(learn)}.` : 'Explore every style.',
      }),
    );
  }

  // The app itself, once, on a phone in the world: a recording if there is
  // one, then the cleanest capture. Two screens at most — the ad is about the
  // idea, and the phone is the proof, not the whole show. Store composites
  // come last: a phone drawn around one shows a phone in a phone.
  const [recording] = shots.filter((i) => i.clip);
  // The tab's own captures before the project's: they get an iPhone status bar
  // drawn in, where an Android capture would put Android chrome inside an iPhone.
  const byOrigin = (a: AdImage, b: AdImage) => Number(Boolean(b.captured)) - Number(Boolean(a.captured)) || rawFirst(a, b);
  const deviceShots = [...(recording ? [recording] : []), ...shots.filter((i) => !i.clip).sort(byOrigin)].slice(0, 2);
  if (deviceShots.length) {
    const lead = features.find((f) => !alreadySaid(f)) ?? '';
    scenes.push(
      scene('device', {
        ...(said.solution ? splitHook(said.solution) : { headline: 'See it', accent: 'in action' }),
        sub: said.solution ? '' : clip(lead, 60),
        images: take(deviceShots),
        voice: said.solution ? `${said.solution.replace(/[.!]+$/, '')}.` : lead ? `${spoken(lead)}.` : 'Simple, fast, and made for you.',
        mood: 'clear',
      }),
    );
  }

  // Features: up to three, each a 3D icon tile. Only short ones — a feature cut
  // off mid-sentence reads worse than no feature at all.
  const pills = features.filter((f) => words(f) <= 7 && f.length <= 42).slice(0, 3);
  if (pills.length >= 2) {
    const unsaid = pills.filter((p) => !alreadySaid(p));
    const isApp = /app store|google play|android|iphone/i.test(brief.availability) || !/web/i.test(brief.availability);
    scenes.push(
      scene('icons', {
        headline: 'All you need,',
        accent: isApp ? 'in one app' : 'in one place',
        pills: pills.reduce<{ icon: string; text: string }[]>(
          (list, text) => [...list, { icon: iconFor(text, list.map((p) => p.icon)), text: clip(text, 42) }],
          [],
        ),
        voice: unsaid.length
          ? `${unsaid.slice(0, 2).map((p, i) => (i ? p.charAt(0).toLowerCase() + p.slice(1) : spoken(p))).join(', and ')}.`
          : `Everything you need, ${isApp ? 'in one app' : 'in one place'}.`,
        mood: 'clear',
      }),
    );
  }

  // Short ads keep the hook, the strongest middle and the end card.
  const body = brief.seconds <= 16 ? [scenes[0]!, ...(scenes[1] ? [scenes[1]] : [])] : scenes;
  const end = endScene(profile, brief);
  if (said.tagline) end.sub = clip(said.tagline, 60);
  // The world winds down into a warm light for the sign-off.
  end.mood = 'golden';

  const text = `${profile.name} ${profile.description} ${brief.text}`;
  return {
    title: `${profile.name} — ${brief.seconds}s`,
    palette: brandPalette(profile.colors),
    typography: pickTypography(text),
    scenes: [...body, end],
    theme,
    caption: [
      `${profile.name}${profile.tagline ? ` — ${profile.tagline}` : ''}.`,
      features[0] ? `${features[0]}.` : '',
      `${brief.cta}${brief.availability ? ` ${brief.availability}` : ''}.`,
      '',
      hashtags(profile, brief),
    ].filter((l, i) => l || i === 3).join('\n'),
    author: 'built-in',
  };
}

/** Words that make useless hashtags: verbs, fillers, adjectives of place. */
const HASHTAG_STOP =
  /^(about|their|there|which|where|while|these|those|every|based|using|other|after|before|your|with|tells|helps|makes|keeps|shows|gives|finds|outside|inside|local|best|great|simple|really|always|never|people|thing|things|official|premium|fully|hook|tagline|feature|friendly|fresh|start|right)$/;

function hashtags(profile: AdProfile, brief: AdBrief): string {
  const tag = (s: string) => '#' + s.replace(/[^a-z0-9]/gi, '').toLowerCase();
  const tags = new Set([tag(profile.name)]);
  const text = `${profile.description} ${brief.text}`.toLowerCase();
  for (const w of text.match(/\b[a-z]{5,}\b/g) ?? []) {
    if (tags.size >= 6) break;
    if (!HASHTAG_STOP.test(w) && !/(ly|ing|ed)$/.test(w)) tags.add(tag(w));
  }
  if (/app store|google play/i.test(brief.availability)) tags.add('#app');
  return [...tags].join(' ');
}

/* ---------------------------------------------------------- edited plans --- */

/**
 * A storyboard edited in the tab. Kept as the user wrote it — no reordering,
 * no downgrades — but cleaned so it can't break the renderer: known kinds,
 * pictures that exist, bounded text, readable colours, an end card last.
 */
export function sanitisePlan(input: AdPlan, profile: AdProfile, brief: AdBrief, previous: AdPlan | null): AdPlan {
  const known = new Set(profile.images.map((i) => i.n));
  const scenes = (Array.isArray(input.scenes) ? input.scenes : [])
    .filter((s) => KINDS.includes(s?.kind))
    .map((s): AdScene => ({
      kind: s.kind,
      eyebrow: clip(s.eyebrow, 48),
      headline: clip(s.headline, 34),
      accent: clip(s.accent, 28),
      sub: clip(s.sub, 70),
      voice: clip(s.voice, 200),
      images: (Array.isArray(s.images) ? s.images : []).map(Number).filter((n) => known.has(n)).slice(0, 30),
      labels: (Array.isArray(s.labels) ? s.labels : []).map((l) => clip(l, 16)),
      stat: s.stat && Number(s.stat.value) > 0
        ? { value: Math.round(Number(s.stat.value)), suffix: clip(s.stat.suffix, 3), label: clip(s.stat.label, 26) }
        : null,
      pills: (Array.isArray(s.pills) ? s.pills : [])
        .map((p) => ({ icon: PILL_ICONS.includes(p?.icon as never) ? p.icon : 'sparkle', text: clip(p?.text, 42) }))
        .filter((p) => p.text)
        .slice(0, 3),
      ...(MOODS.includes(s.mood as AdMoodName) ? { mood: s.mood } : {}),
    }))
    .filter((s) => {
      if (s.kind === 'carousel') return s.images.length >= 3;
      if (s.kind === 'wall') return s.images.length >= 4;
      if (s.kind === 'device') return s.images.length >= 1;
      if (s.kind === 'icons') return s.pills.length >= 1;
      return true;
    });
  const end = scenes.find((s) => s.kind === 'end') ?? endScene(profile, brief);
  const body = scenes.filter((s) => s.kind !== 'end').slice(0, 7);
  const typography: AdTypography = ['elegant', 'modern', 'bold'].includes(input.typography)
    ? input.typography
    : (previous?.typography ?? 'modern');
  return {
    title: clip(input.title, 60) || previous?.title || `${profile.name} ad`,
    palette: guardPalette(input.palette ?? previous?.palette ?? {}, brandPalette(profile.colors)),
    typography,
    scenes: [...body, end],
    // Instagram's limit (TikTok allows more): room for a full credits line under CC BY.
    caption: typeof input.caption === 'string' ? input.caption.slice(0, 2200) : (previous?.caption ?? ''),
    author: previous?.author ?? 'edited',
    ...(sanitiseTheme(input.theme) ?? (previous?.theme ? { theme: previous.theme } : {})),
  };
}

function sanitiseTheme(t: AdTheme | undefined): { theme: AdTheme } | null {
  if (!t || !WORLDS.includes(t.world)) return null;
  const seed = Math.floor(Number(t.seed));
  return {
    theme: {
      world: t.world,
      seed: Number.isFinite(seed) && seed > 0 ? seed % 2_147_483_647 : 1,
      props: (Array.isArray(t.props) ? t.props : []).filter((x) => PROPS.includes(x)),
    },
  };
}
