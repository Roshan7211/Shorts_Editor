import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AdImage, AdProfile } from '../types.js';

/**
 * Reads a project folder and works out what an ad could be made of.
 *
 * Nothing here executes project code or trusts it: everything is read from
 * files — app.json, package.json, pubspec.yaml, README, theme files — so it
 * works the same on an Expo app, a Flutter app, a Next.js site or a folder of
 * pictures. The folder is never written to.
 */

/** Build output, dependencies and tool state. Images in here are never the product. */
const SKIP_DIRS = new Set([
  'node_modules', 'build', 'dist', 'Pods', 'DerivedData', 'vendor', 'venv', '__pycache__',
  'coverage', 'intermediates', 'Library', 'Temp', 'Logs', 'obj', 'tmp', 'output', 'out',
  'bower_components', 'jspm_packages', 'target', 'site-packages', 'generated',
  // Test artefacts: golden files and failure diffs are screenshots, but not ones to advertise with.
  'test', 'tests', '__tests__', 'goldens', 'failures', 'fixtures', '__snapshots__', 'e2e',
]);

/** Build output the Finder duplicated: "out 2", "build copy". */
const DUPLICATED_BUILD = /^(out|build|dist)( \d+| copy.*)$/i;
const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);
const FONT_EXT = new Set(['.ttf', '.otf']);
/** Launcher art, sprites and UI chrome — real pictures of the product never look like this. */
const NOT_A_PICTURE =
  /(^|[-_./])(ic|icon|icons|favicon|logo|splash|sprite|adaptive|mipmap|notification|badge|launch|launcher|placeholder|avatar-default|loading|spinner|emoji|flag)s?([-_.@\d]|$)/i;
const THEME_FILE =
  /(^|[-_.])(theme|themes|colors?|colours?|palette|tokens|tailwind\.config|globals?|variables|brand)\.(ts|tsx|js|jsx|mjs|cjs|json|css|scss|dart)$/i;
const ICON_FONT = /(ionicons|materialicons|material ?community|fontawesome|feather|entypo|octicons|foundation|antdesign|simplelineicons|zocial|evilicons|fontisto)/i;

const MAX_ENTRIES = 60_000;
const MAX_DEPTH = 9;
/** Enough to choose from; more only makes the picker and the contact sheet slower. */
const MAX_IMAGES = 160;

interface Walked {
  images: string[];
  fonts: string[];
  themeFiles: string[];
  iosIcons: string[];
  androidIcons: string[];
  plists: string[];
  strings: string[];
  listings: string[];
}

function walk(root: string): Walked {
  const out: Walked = {
    images: [], fonts: [], themeFiles: [], iosIcons: [], androidIcons: [], plists: [], strings: [], listings: [],
  };
  let seen = 0;
  const stack: { dir: string; depth: number }[] = [{ dir: root, depth: 0 }];
  while (stack.length && seen < MAX_ENTRIES) {
    const { dir, depth } = stack.pop()!;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      seen += 1;
      const full = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (e.name.startsWith('.') || SKIP_DIRS.has(e.name) || DUPLICATED_BUILD.test(e.name) || e.name.endsWith('-venv')) continue;
        if (depth < MAX_DEPTH) stack.push({ dir: full, depth: depth + 1 });
        continue;
      }
      if (!e.isFile()) continue;
      const ext = path.extname(e.name).toLowerCase();
      const rel = path.relative(root, full);
      if (IMAGE_EXT.has(ext)) {
        if (rel.includes('AppIcon.appiconset')) out.iosIcons.push(full);
        else if (/mipmap-(xx)?xhdpi|mipmap-xxxhdpi/.test(rel) && /ic_launcher/.test(e.name)) out.androidIcons.push(full);
        else out.images.push(full);
      } else if (FONT_EXT.has(ext)) {
        if (!ICON_FONT.test(e.name)) out.fonts.push(full);
      } else if (THEME_FILE.test(e.name)) {
        out.themeFiles.push(full);
      } else if (e.name === 'Info.plist' && rel.startsWith('ios')) {
        out.plists.push(full);
      } else if (e.name === 'strings.xml' && rel.includes(path.join('res', 'values'))) {
        out.strings.push(full);
      } else if (
        /^(description|full_description|short_description|promotional_text|subtitle)\.txt$/i.test(e.name) ||
        /(store|listing|marketing|about|features?)[-_a-z]*\.md$/i.test(e.name)
      ) {
        out.listings.push(full);
      }
    }
  }
  return out;
}

/* ---------------------------------------------------------- image sizes --- */

/** Width and height from the file header, without decoding. */
export function imageSize(file: string): { width: number; height: number } | null {
  let fd: number | null = null;
  try {
    fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(262_144);
    const n = fs.readSync(fd, buf, 0, buf.length, 0);
    const b = buf.subarray(0, n);
    // PNG: IHDR is always first.
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) {
      return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
    }
    // WebP: RIFF....WEBP then VP8 / VP8L / VP8X.
    if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
      const chunk = b.toString('ascii', 12, 16);
      if (chunk === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
      if (chunk === 'VP8L') {
        const bits = b.readUInt32LE(21);
        return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      }
      if (chunk === 'VP8X') return { width: b.readUIntLE(24, 3) + 1, height: b.readUIntLE(27, 3) + 1 };
    }
    // JPEG: walk the markers to the first start-of-frame.
    if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
      let i = 2;
      while (i + 9 < b.length) {
        if (b[i] !== 0xff) return null;
        const marker = b[i + 1]!;
        const len = b.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5) };
        }
        i += 2 + len;
      }
    }
    return null;
  } catch {
    return null;
  } finally {
    if (fd !== null) fs.closeSync(fd);
  }
}

/* -------------------------------------------------------------- helpers --- */

function readText(file: string, max = 200_000): string {
  try {
    const st = fs.statSync(file);
    if (!st.isFile() || st.size > max * 4) return '';
    return fs.readFileSync(file, 'utf8').slice(0, max);
  } catch {
    return '';
  }
}

function readJson(file: string): Record<string, unknown> | null {
  const text = readText(file);
  if (!text) return null;
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

function humanise(slug: string): string {
  return slug
    .replace(/^@[^/]+\//, '')
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

/** README prose without badges, code, tables or HTML — what a person would read. */
function readmeProse(text: string, max: number): string {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/^\s*\|.*\|\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
}

function firstParagraph(text: string): string {
  const prose = readmeProse(text, 4000)
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^#+\s.*$/gm, '').trim())
    .find((p) => p.length > 40 && !p.startsWith('-') && !p.startsWith('*'));
  return stripMarkdown(prose ?? '').slice(0, 300);
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*|__|`/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEX = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g;
/** Flutter and Android write colours as 0xAARRGGBB. */
const ARGB = /0x[fF]{2}([0-9a-fA-F]{6})\b/g;

function normaliseHex(hex: string): string {
  const h = hex.slice(1);
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  return `#${full.toUpperCase()}`;
}

function rankColors(files: string[], pinned: string[]): string[] {
  const counts = new Map<string, number>();
  for (const file of files.slice(0, 40)) {
    const text = readText(file, 120_000);
    const found = [...(text.match(HEX) ?? []), ...[...text.matchAll(ARGB)].map((m) => `#${m[1]}`)];
    for (const m of found) {
      const hex = normaliseHex(m);
      counts.set(hex, (counts.get(hex) ?? 0) + 1);
    }
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  return [...new Set([...pinned.map(normaliseHex), ...ranked])].slice(0, 14);
}

/** The largest square-ish picture among the candidates. */
function bestIcon(candidates: string[]): string | null {
  let best: { file: string; area: number } | null = null;
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    if (file.endsWith('.svg')) {
      if (!best) best = { file, area: 1 };
      continue;
    }
    const size = imageSize(file);
    if (!size || size.width < 96) continue;
    const ratio = size.width / size.height;
    if (ratio < 0.8 || ratio > 1.25) continue;
    const area = size.width * size.height;
    if (!best || area > best.area) best = { file, area };
  }
  return best?.file ?? null;
}

function expoFont(root: string, pkg: Record<string, unknown> | null) {
  const deps = { ...(pkg?.dependencies as object), ...(pkg?.devDependencies as object) } as Record<string, string>;
  // Script faces are for a word or two, never a headline; body faces are too plain to lead with.
  const SCRIPT = /vibes|script|pacifico|satisfy|allura|parisienne|sacramento|cookie|lobster|caveat|kaushan|handlee|amatic|yellowtail|tangerine/;
  const families = Object.keys(deps).filter(
    (d) => d.startsWith('@expo-google-fonts/') && !d.endsWith('/dev') && !/inter$|roboto|noto/.test(d) && !SCRIPT.test(d),
  );
  for (const family of families) {
    const dir = path.join(root, 'node_modules', family);
    if (!fs.existsSync(dir)) continue;
    const files: string[] = [];
    for (const sub of fs.readdirSync(dir)) {
      const p = path.join(dir, sub);
      if (fs.statSync(p).isDirectory()) {
        for (const f of fs.readdirSync(p)) if (f.endsWith('.ttf')) files.push(path.join(p, f));
      }
    }
    const font = pickFont(files);
    if (font && /semibold|bold|600|700/i.test(font.regular)) return font;
  }
  return null;
}

/** A display weight and its italic, from whatever font files are around. */
function pickFont(files: string[]) {
  const score = (f: string) => {
    const n = path.basename(f).toLowerCase();
    if (/semibold|600/.test(n)) return 3;
    if (/bold|700|extrabold|800/.test(n)) return 2;
    if (/black|900|medium|500/.test(n)) return 1;
    return 0;
  };
  const uprights = files.filter((f) => !/italic/i.test(f)).sort((a, b) => score(b) - score(a));
  const regular = uprights[0];
  if (!regular) return null;
  const weight = path.basename(regular).replace(/\.(ttf|otf)$/i, '');
  const italic =
    files.find((f) => /italic/i.test(f) && path.basename(f).startsWith(weight.replace(/-?Regular$/, ''))) ??
    files.find((f) => /italic/i.test(f) && score(f) === score(regular)) ??
    files.find((f) => /italic/i.test(f)) ??
    null;
  return { regular, italic };
}

/**
 * Up to MAX_IMAGES pictures with every folder represented.
 *
 * Taking the first N by path let one big folder crowd out the rest — an app
 * with 168 photos never offered its stencils at all. Each folder is guaranteed
 * a share first, then the remaining room goes to the preferred folders. The
 * result stays grouped by folder so the picker reads naturally.
 */
function fairShare<T extends { file: string }>(items: T[], root: string, weight: (f: string) => number): T[] {
  const groups = new Map<string, T[]>();
  for (const item of items.sort((a, b) => a.file.localeCompare(b.file))) {
    const key = path.dirname(path.relative(root, item.file));
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  const ordered = [...groups.entries()].sort((a, b) => weight(b[0]) - weight(a[0]) || b[1].length - a[1].length);
  const floor = Math.max(8, Math.min(24, Math.floor(MAX_IMAGES / Math.max(1, ordered.length))));
  const take = new Map(ordered.map(([k, list]) => [k, Math.min(list.length, floor)]));
  let room = MAX_IMAGES - [...take.values()].reduce((a, b) => a + b, 0);
  // The rest goes one at a time to the most preferred folders that still have pictures.
  while (room > 0) {
    const open = ordered.filter(([k, list]) => take.get(k)! < list.length);
    if (!open.length) break;
    const best = weight(open[0]![0]);
    for (const [k] of open.filter(([k2]) => weight(k2) === best)) {
      if (room <= 0) break;
      take.set(k, take.get(k)! + 1);
      room -= 1;
    }
  }
  // Floors can overshoot when there are many small folders; trim from the least preferred.
  let over = [...take.values()].reduce((a, b) => a + b, 0) - MAX_IMAGES;
  for (const [k] of [...ordered].reverse()) {
    if (over <= 0) break;
    const cut = Math.min(over, take.get(k)!);
    take.set(k, take.get(k)! - cut);
    over -= cut;
  }
  // Evenly spaced through each folder: files are often named in category order,
  // so the first N would all be one kind.
  return ordered.flatMap(([k, list]) => {
    const n = take.get(k)!;
    if (n >= list.length) return list;
    return Array.from({ length: n }, (_, i) => list[Math.floor((i * list.length) / n)]!);
  });
}

/** Widths phones and their store screenshots actually come in, portrait. */
const PHONE_WIDTHS = new Set([640, 720, 750, 828, 1080, 1125, 1170, 1179, 1206, 1242, 1260, 1284, 1290, 1320, 1440]);

/**
 * Proportions alone can't tell a screenshot from a tall drawing — a hand
 * stencil is as tall as a phone screen. So it has to be named like one or be
 * exactly a phone's resolution.
 */
function isScreenshot(file: string, width: number, ratio: number): boolean {
  if (/screenshot|screen|capture|appstore|app-store|playstore|play-store/i.test(file)) return ratio > 1.4;
  return PHONE_WIDTHS.has(width) && ratio > 1.7 && ratio < 2.3;
}

/* ----------------------------------------------------------------- scan --- */

/** "~/Downloads" as typed in the tab; path.resolve alone would put it under the server's folder. */
const expandHome = (p: string) => path.resolve(p === '~' || p.startsWith('~/') ? os.homedir() + p.slice(1) : p);

const isDir = (p: string) => fs.existsSync(p) && fs.statSync(p).isDirectory();

export function scanProject(folder: string, extraFolders: string[] = []): AdProfile {
  const root = expandHome(folder);
  if (!isDir(root)) throw new Error(`Not a folder: ${folder}`);
  const extras = extraFolders.map((extra) => {
    const dir = expandHome(extra);
    if (!isDir(dir)) throw new Error(`Not a folder: ${extra}`);
    return dir;
  });

  const walked = walk(root);
  for (const dir of extras) walked.images.push(...walk(dir).images);

  const pkg = readJson(path.join(root, 'package.json'));
  const appJson = readJson(path.join(root, 'app.json')) ?? readJson(path.join(root, 'app.config.json'));
  const expo = ((appJson?.expo as Record<string, unknown>) ?? appJson ?? {}) as Record<string, unknown>;
  const pubspec = readText(path.join(root, 'pubspec.yaml'));
  const readmeFile = ['README.md', 'readme.md', 'Readme.md', 'README.MD', 'README.txt', 'README']
    .map((f) => path.join(root, f))
    .find((f) => fs.existsSync(f));
  const readme = readmeFile ? readText(readmeFile) : '';
  const html =
    readText(path.join(root, 'index.html')) ||
    readText(path.join(root, 'public', 'index.html')) ||
    readText(path.join(root, 'web', 'index.html'));
  const layout =
    readText(path.join(root, 'app', 'layout.tsx')) || readText(path.join(root, 'src', 'app', 'layout.tsx'));

  const plistName = walked.plists
    .map((f) => readText(f).match(/<key>CFBundleDisplayName<\/key>\s*<string>([^<$]+)<\/string>/)?.[1])
    .find(Boolean);
  const androidName = walked.strings
    .map((f) => readText(f).match(/<string name="app_name">([^<]+)<\/string>/)?.[1])
    .find(Boolean);
  const htmlTitle = html.match(/<title>([^<]{2,80})<\/title>/i)?.[1];
  const layoutTitle = layout.match(/title:\s*['"`]([^'"`]{2,80})['"`]/)?.[1];

  const name =
    str(expo.name) ||
    plistName ||
    androidName ||
    pubspec.match(/^name:\s*(.+)$/m)?.[1]?.trim().replace(/^(\w)/, (c) => c.toUpperCase()).replace(/_/g, ' ') ||
    (layoutTitle ?? htmlTitle ?? '').split(/[|–—-]/)[0]?.trim() ||
    (str(pkg?.name) ? humanise(str(pkg?.name)) : '') ||
    path.basename(root);

  const htmlDescription = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i)?.[1];
  const layoutDescription = layout.match(/description:\s*['"`]([^'"`]{10,300})['"`]/)?.[1];
  const description =
    str(expo.description) ||
    str(pkg?.description) ||
    pubspec.match(/^description:\s*["']?(.+?)["']?$/m)?.[1]?.trim() ||
    layoutDescription ||
    htmlDescription ||
    firstParagraph(readme);

  const listings = walked.listings
    .slice(0, 6)
    .map((f) => `--- ${path.relative(root, f)}\n${readText(f, 3000).trim()}`)
    .join('\n\n');
  const notes = [readmeProse(readme, 5000), listings].filter(Boolean).join('\n\n').slice(0, 9000);

  // Icon: what the app itself declares first, then the platform folders, then common names.
  const declared = str(expo.icon) ? [path.join(root, str(expo.icon))] : [];
  const named = walked.images.filter((f) =>
    /(^|\/)(icon|app-?icon|logo|logo-?mark|apple-touch-icon|android-chrome-512x512|favicon)[^/]*\.(png|jpe?g|webp)$/i.test(
      f,
    ),
  );
  const svgLogos = ['logo.svg', 'public/logo.svg', 'src/assets/logo.svg', 'assets/logo.svg']
    .map((f) => path.join(root, f));
  const icon =
    bestIcon(declared) ??
    bestIcon(walked.iosIcons) ??
    bestIcon(walked.androidIcons) ??
    bestIcon(named) ??
    bestIcon(svgLogos);

  const pinned = [str(expo.primaryColor), str(expo.backgroundColor)].filter((c) => /^#[0-9a-f]{3,6}$/i.test(c));
  const colors = rankColors(walked.themeFiles, pinned);

  const font = expoFont(root, pkg) ?? pickFont(walked.fonts.filter((f) => !f.includes('node_modules')));

  // Pictures: drop launcher art and tiny files, then keep one copy per name —
  // apps ship the same picture as full/thumb or @1x/@2x/@3x.
  const byName = new Map<string, { file: string; width: number; height: number; bytes: number }>();
  const perFolder = new Map<string, number>();
  // Identical copies anywhere in the project count once — Capacitor, for one,
  // copies the whole website into the Android and iOS projects. The shortest
  // path wins: public/x.png over android/app/src/main/assets/public/x.png.
  const copies = new Set<string>();
  for (const file of [...walked.images].sort((a, b) => a.length - b.length)) {
    const rel = path.relative(root, file);
    if (NOT_A_PICTURE.test(path.basename(file)) || /appiconset|mipmap|drawable-/.test(rel)) continue;
    const size = imageSize(file);
    if (!size || Math.min(size.width, size.height) < 360) continue;
    const bytes = fs.statSync(file).size;
    if (bytes < 12_000) continue;
    const copyKey = `${path.basename(file).toLowerCase()}:${bytes}`;
    if (copies.has(copyKey)) continue;
    copies.add(copyKey);
    const folderKey = path.dirname(rel.startsWith('..') ? file : rel);
    perFolder.set(folderKey, (perFolder.get(folderKey) ?? 0) + 1);
    const key = path.basename(file).replace(/(@\dx)?\.(png|jpe?g|webp)$/i, '').toLowerCase() + ':' + path.dirname(path.dirname(rel));
    const current = byName.get(key);
    if (!current || size.width * size.height > current.width * current.height) {
      byName.set(key, { file, ...size, bytes });
    }
  }

  const weight = (f: string) =>
    /screenshot|store|marketing|promo|showcase/i.test(f) ? 3 : /images|photos|gallery|designs|full/i.test(f) ? 2 : 1;
  const picked = fairShare([...byName.values()], root, weight);

  const images: AdImage[] = picked.map((p, i) => {
    const ratio = p.height / p.width;
    return {
      n: i + 1,
      path: p.file,
      label: path.relative(root, p.file).startsWith('..') ? p.file : path.relative(root, p.file),
      width: p.width,
      height: p.height,
      bytes: p.bytes,
      screenshot: isScreenshot(p.file, p.width, ratio),
    };
  });

  const facts = [...perFolder.entries()]
    .filter(([, count]) => count >= 5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([dir, count]) => `${count} images in ${dir}`);

  return {
    folder: root,
    extraFolders: extras,
    name: name.trim(),
    tagline: '',
    description: stripMarkdown(description),
    notes,
    icon,
    colors,
    font,
    images,
    facts,
  };
}
