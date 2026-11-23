import { useEffect, useState } from 'react';
import type { AdJob, AdMoodName, AdSceneKind, AdTheme } from '../../api';
import { Input } from '../../ui';

/** Constants and small controls shared by the Marketing tab's parts. */

export const BUSY: AdJob['stage'][] = ['previewing', 'voicing', 'scoring', 'rendering'];

export const KIND_INFO: Record<AdSceneKind, string> = {
  hero: 'Hook — the world, or one full-bleed picture, with big type',
  statement: 'Big kinetic type over the 3D world: a problem, a promise',
  carousel: '3D ring of 5-10 pictures, labels and a counter',
  wall: 'Tilted 3D wall of many pictures + glass panel',
  device: 'Real 3D phone: up to 5 screens or recordings',
  features: '3D printed-sheet stack + up to 3 feature pills',
  icons: 'A glossy 3D icon tile per feature, up to 3',
  end: 'Icon, name, call to action, where to get it',
};

/** Scenes that show the project's pictures; the others are pure motion graphics. */
export const USES_PICTURES: AdSceneKind[] = ['hero', 'carousel', 'wall', 'device', 'features'];

export const MOODS: { id: AdMoodName; label: string }[] = [
  { id: 'clear', label: 'Clear' },
  { id: 'overcast', label: 'Overcast' },
  { id: 'rain', label: 'Rain' },
  { id: 'golden', label: 'Golden hour' },
  { id: 'night', label: 'Night' },
];

export const WORLDS: { id: AdTheme['world']; label: string; hint: string }[] = [
  { id: 'sky', label: 'Sky', hint: 'Outdoors: sky, sun, clouds, weather' },
  { id: 'studio', label: 'Studio', hint: 'Glossy shapes in the brand colours' },
  { id: 'maths', label: 'Maths', hint: 'A sum worked out in 3D on a graph-paper night' },
  { id: 'table', label: 'Table', hint: 'After dinner: the bill, the IOUs, the settle-up' },
  { id: 'office', label: 'Office', hint: 'A studio wall: a split-flap board over a desk' },
  { id: 'gallery', label: 'Gallery', hint: 'Your best work hung as exhibits, lit one by one' },
  { id: 'street', label: 'High street', hint: 'A rainy high street after closing: a shop for each scene' },
  { id: 'bedroom', label: 'Bedroom', hint: 'Hand shadows on a wall that come alive (Shadow Duel)' },
];

export const newSeed = () => 1 + Math.floor(Math.random() * 2_000_000_000);

/** Below this many pictures the server leaves the scene out of the ad. Mirrors sanitisePlan. */
export const MIN_PICTURES: Partial<Record<AdSceneKind, number>> = { carousel: 3, wall: 4, device: 1 };

export const PILL_ICONS = [
  'sparkle', 'brush', 'trace', 'print', 'bolt', 'heart', 'star', 'shield', 'clock', 'chat', 'camera',
  'download', 'globe', 'lock', 'chart', 'check', 'sun', 'cloud', 'music', 'gift', 'bell', 'calendar',
  'map', 'search', 'users', 'play', 'book', 'palette', 'umbrella', 'shirt',
];

export const AVAILABILITY = ['on the App Store', 'on Google Play', 'on the App Store & Google Play', 'on the web'];
export const CTAS = ['Download free', 'Try it free', 'Get the app', 'Start now'];

/** A select's look. Its width is set where it is used. */
export const selectCls =
  'rounded-lg border border-[var(--color-edge)] bg-[#131210] px-3 py-2 text-sm text-cream focus:border-[var(--color-clay)] focus:outline-none';

export function Chip({ active, onClick, children }: { active?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg border px-2.5 py-1 text-xs transition-colors ${
        active
          ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/10 text-cream'
          : 'border-[var(--color-edge)] text-cream/50 hover:border-cream/30 hover:text-cream/80'
      }`}
    >
      {children}
    </button>
  );
}

export const imageUrl = (id: string, n: number) => `/api/marketing/${id}/image/${n}`;
/** A small cached JPEG of the picture, for grids and strips. */
export const thumbUrl = (id: string, n: number) => `${imageUrl(id, n)}?thumb=1`;

/**
 * Field's look without its <label>. A label wrapping buttons forwards any click
 * on its text to the first button inside, so a click on "Length" would pick 15s.
 */
export function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cream/50">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-cream/40">{hint}</span>}
    </div>
  );
}

export function NumberList({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  useEffect(() => setText(value.join(', ')), [value.join(',')]);
  return (
    <Input
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => onChange(text.split(/[\s,]+/).map(Number).filter((n) => Number.isFinite(n) && n > 0))}
      placeholder="picture numbers, e.g. 3, 12, 40"
    />
  );
}
