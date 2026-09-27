import { type AdMoodName, type AdScene, type AdSceneKind } from '../../api';
import { Banner, Button, Field, Input, TextArea } from '../../ui';
import {
  Group, KIND_INFO, MIN_PICTURES, MOODS, NumberList, PILL_ICONS, USES_PICTURES, selectCls, thumbUrl,
} from './shared';

/* ---------------------------------------------------------- scene card --- */

export function SceneCard({
  jobId, scene, index, count, nextIsEnd, hasWorld, onChange, onMove, onRemove,
}: {
  jobId: string;
  scene: AdScene;
  index: number;
  count: number;
  /** Whether the ad has a 3D world, whose mood each scene sets. */
  hasWorld: boolean;
  /** The end card always closes the ad, so nothing moves below it. */
  nextIsEnd: boolean;
  onChange: (s: AdScene) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}) {
  const set = <K extends keyof AdScene>(key: K, value: AdScene[K]) => onChange({ ...scene, [key]: value });
  const isEnd = scene.kind === 'end';
  return (
    <div className="rounded-lg border border-[var(--color-edge)] bg-[#131210] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-semibold text-cream/40">{index + 1}</span>
          <select
            className={`${selectCls} w-36 shrink-0`}
            value={scene.kind}
            onChange={(e) => set('kind', e.target.value as AdSceneKind)}
          >
            {(Object.keys(KIND_INFO) as AdSceneKind[]).map((k) => (
              <option key={k} value={k}>{k}</option>
            ))}
          </select>
          {hasWorld && (
            <select
              className={`${selectCls} w-36 shrink-0`}
              title="How the world looks during this scene"
              value={scene.mood ?? 'clear'}
              onChange={(e) => set('mood', e.target.value as AdMoodName)}
            >
              {MOODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
          )}
          <span className="hidden text-xs text-cream/40 md:inline">{KIND_INFO[scene.kind]}</span>
        </div>
        <div className="flex gap-1">
          {!isEnd && (
            <>
              <Button variant="ghost" disabled={index === 0} onClick={() => onMove(-1)}>↑</Button>
              <Button variant="ghost" disabled={index >= count - 1 || nextIsEnd} onClick={() => onMove(1)}>↓</Button>
              <Button variant="danger" onClick={onRemove}>Remove</Button>
            </>
          )}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        {!isEnd && (
          <Field label="Eyebrow">
            <Input value={scene.eyebrow} onChange={(e) => set('eyebrow', e.target.value)} />
          </Field>
        )}
        <Field label={isEnd ? 'Name on the end card' : 'Headline'}>
          <Input value={scene.headline} onChange={(e) => set('headline', e.target.value)} />
        </Field>
        {!isEnd && (
          <Field label="Accent (second line, highlighted)">
            <Input value={scene.accent} onChange={(e) => set('accent', e.target.value)} />
          </Field>
        )}
        <Field label={isEnd ? 'Tagline' : 'Sub line'}>
          <Input value={scene.sub} onChange={(e) => set('sub', e.target.value)} />
        </Field>
        <div className="md:col-span-2">
          <Field label="Voiceover">
            <TextArea value={scene.voice} onChange={(e) => set('voice', e.target.value)} />
          </Field>
        </div>
        {USES_PICTURES.includes(scene.kind) && (
          <div className="md:col-span-2">
            <Group label="Pictures" hint="Numbers from the picture grid above, in the order shown.">
              <NumberList value={scene.images} onChange={(v) => set('images', v)} />
            </Group>
            {scene.images.length < (MIN_PICTURES[scene.kind] ?? 0) && (
              <div className="mt-2">
                <Banner kind="warn">
                  A {scene.kind} needs at least {MIN_PICTURES[scene.kind]} picture{MIN_PICTURES[scene.kind] === 1 ? '' : 's'}.
                  Without them this scene is left out when you save.
                </Banner>
              </div>
            )}
            {scene.images.length > 0 && (
              <div className="mt-2 flex gap-1.5 overflow-x-auto">
                {scene.images.map((n) => (
                  <img key={n} src={thumbUrl(jobId, n)} loading="lazy" className="h-20 w-auto rounded object-cover" title={`#${n}`} />
                ))}
              </div>
            )}
          </div>
        )}
        {scene.kind === 'carousel' && (
          <>
            <div className="md:col-span-2">
              <Field label="Labels (one per picture, comma-separated)">
                <Input
                  value={scene.labels.join(', ')}
                  // trimStart, not trim: a trailing space is the user mid-way through "Two words".
                  onChange={(e) => set('labels', e.target.value.split(',').map((l) => l.trimStart()))}
                />
              </Field>
            </div>
            <Group label="Counter" hint="Leave 0 for no counter. Only use a true number.">
              <div className="flex gap-2">
                <Input
                  type="number"
                  value={scene.stat?.value ?? 0}
                  onChange={(e) => {
                    const value = Number(e.target.value);
                    set('stat', value > 0 ? { value, suffix: scene.stat?.suffix ?? '+', label: scene.stat?.label ?? '' } : null);
                  }}
                />
                <Input
                  value={scene.stat?.suffix ?? ''}
                  placeholder="+"
                  onChange={(e) => scene.stat && set('stat', { ...scene.stat, suffix: e.target.value })}
                />
              </div>
            </Group>
            <Field label="Counter label">
              <Input
                value={scene.stat?.label ?? ''}
                onChange={(e) => scene.stat && set('stat', { ...scene.stat, label: e.target.value })}
              />
            </Field>
          </>
        )}
        {(scene.kind === 'features' || scene.kind === 'icons') && (
          <div className="space-y-2 md:col-span-2">
            <span className="block text-xs font-medium uppercase tracking-wider text-cream/50">Feature pills</span>
            {[0, 1, 2].map((i) => {
              const pill = scene.pills[i] ?? { icon: 'sparkle', text: '' };
              // Rows keep their place while being filled in out of order; the server drops empty ones on save.
              const update = (p: { icon: string; text: string }) => {
                const pills = [0, 1, 2].map((j) => (j === i ? p : (scene.pills[j] ?? { icon: 'sparkle', text: '' })));
                while (pills.length && !pills[pills.length - 1]!.text && pills.length - 1 !== i) pills.pop();
                set('pills', pills);
              };
              return (
                <div key={i} className="flex gap-2">
                  <select className={`${selectCls} w-36 shrink-0`} value={pill.icon} onChange={(e) => update({ ...pill, icon: e.target.value })}>
                    {PILL_ICONS.map((ic) => <option key={ic}>{ic}</option>)}
                  </select>
                  <Input value={pill.text} placeholder="Six words at most" onChange={(e) => update({ ...pill, text: e.target.value })} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
