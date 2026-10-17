import { useCallback, useEffect, useRef, useState } from 'react';
import {
  api, mediaUrl, type AdBrief, type AdJob, type AdOptions, type AdPlan, type AdProfile, type AdScene,
  type AdSceneKind, type AdTheme,
} from '../../api';
import { Banner, Button, Field, Input, Panel, Spinner, TextArea } from '../../ui';
import { AVAILABILITY, BUSY, CTAS, Chip, Group, WORLDS, newSeed, selectCls, thumbUrl } from './shared';
import { CapturePanel } from './CapturePanel';
import { SceneCard } from './SceneCard';

/* ------------------------------------------------------------ ad editor --- */

export function AdEditor({
  id, options, onChanged, onDeleted,
}: {
  id: string;
  options: AdOptions | null;
  onChanged: (job: AdJob) => void;
  onDeleted: () => void;
}) {
  const [job, setJob] = useState<AdJob | null>(null);
  const [plan, setPlan] = useState<AdPlan | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ message: string; pct?: number } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const saveTimer = useRef<number | null>(null);

  const accept = useCallback((next: AdJob) => {
    setJob(next);
    onChanged(next);
  }, [onChanged]);

  useEffect(() => {
    setJob(null);
    setPlan(null);
    setDirty(false);
    setError(null);
    // An ad that last failed says why when it is opened: "Interrupted by a server restart", a render error.
    api.getAd(id).then((j) => { setJob(j); setPlan(j.plan); setError(j.error); }).catch((e: Error) => setError(e.message));
  }, [id]);

  // Live progress while rendering. The stream closes itself when the job is done.
  useEffect(() => {
    if (!job || !BUSY.includes(job.stage) || job.stage === 'previewing') return;
    const source = new EventSource(`/api/marketing/${id}/events`);
    source.onmessage = (e) => {
      const event = JSON.parse(e.data) as { stage: string; message: string; pct?: number; done?: boolean; error?: string };
      if (event.message !== 'connected') setProgress({ message: event.message, pct: event.pct });
      // "connected" carries the saved stage: if the render finished before the stream opened, nothing else will arrive.
      const settled = event.message === 'connected' && !BUSY.includes(event.stage as AdJob['stage']);
      if (event.done || event.error || settled) {
        source.close();
        setProgress(null);
        // A failed render lands back on "planned"; without this the reason would never be seen.
        void api.getAd(id).then((next) => { accept(next); setError(next.error); });
      }
    };
    return () => source.close();
  }, [id, job?.stage, accept]);

  /**
   * Profile and brief save themselves shortly after typing stops. Edits made
   * in quick succession are merged, not replaced — otherwise picking a store
   * and then a length within half a second would only save the length.
   */
  const pending = useRef<{ profile: Partial<AdProfile>; brief: Partial<AdBrief> }>({ profile: {}, brief: {} });
  const flush = useCallback(async () => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const body = pending.current;
    if (!Object.keys(body.profile).length && !Object.keys(body.brief).length) return;
    pending.current = { profile: {}, brief: {} };
    try {
      accept(await api.updateAd(id, body));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id, accept]);
  const patchSoon = (body: { profile?: Partial<AdProfile>; brief?: Partial<AdBrief> }) => {
    pending.current = {
      profile: { ...pending.current.profile, ...body.profile },
      brief: { ...pending.current.brief, ...body.brief },
    };
    setJob((current) =>
      current && {
        ...current,
        profile: { ...current.profile, ...body.profile },
        brief: { ...current.brief, ...body.brief },
      },
    );
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => void flush(), 500);
  };
  // Leaving the ad (or the tab) must not lose the last half-second of typing.
  useEffect(() => () => void flush(), [flush]);

  const run = async (label: string, work: () => Promise<AdJob>) => {
    setBusy(label);
    setError(null);
    try {
      await flush();
      if (dirty && plan && label !== 'plan') {
        // Show what was actually saved: the server drops scenes it can't render.
        setPlan((await api.updateAd(id, { plan })).plan);
        setDirty(false);
      }
      const next = await work();
      accept(next);
      // These change the storyboard on the server too: dropped pictures, a new draft.
      if (['plan', 'save', 'delete', 'rescan'].includes(label)) {
        setPlan(next.plan);
        setDirty(false);
      }
      // Only a preview reports its failure on the job; other actions throw, and an
      // older error still saved on the ad isn't news.
      if (label === 'preview' && next.error) setError(next.error);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  if (!job) return error ? <Banner kind="error">{error}</Banner> : <Spinner />;

  const p = job.profile;
  const b = job.brief;
  const inUse = p.images.length - b.excluded.length;
  // New captures first, so they're visible without "Show all".
  const ordered = [...p.images.filter((i) => i.captured).reverse(), ...p.images.filter((i) => !i.captured)];
  const shown = showAll ? ordered : ordered.slice(0, 60);
  const rendering = ['voicing', 'scoring', 'rendering'].includes(job.stage);
  const cacheBust = `?v=${encodeURIComponent(job.updatedAt)}`;

  const editScene = (i: number, s: AdScene) => {
    if (!plan) return;
    setPlan({ ...plan, scenes: plan.scenes.map((x, j) => (j === i ? s : x)) });
    setDirty(true);
  };
  const moveScene = (i: number, dir: -1 | 1) => {
    if (!plan) return;
    const scenes = [...plan.scenes];
    [scenes[i], scenes[i + dir]] = [scenes[i + dir]!, scenes[i]!];
    setPlan({ ...plan, scenes });
    setDirty(true);
  };

  return (
    <div className="space-y-5">
      {/* project */}
      <Panel
        title={p.name}
        subtitle={p.folder}
        actions={
          <>
            <Button variant="ghost" disabled={!!busy || rendering} onClick={() => void run('rescan', () => api.rescanAd(id))}>
              Rescan
            </Button>
            <Button
              variant="danger"
              disabled={rendering}
              onClick={() => {
                if (confirm('Delete this ad and its video?')) api.deleteAd(id).then(onDeleted, (e: Error) => setError(e.message));
              }}
            >
              Delete
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-5 md:flex-row">
          <div className="shrink-0">
            {p.icon ? (
              <img src={`/api/marketing/${id}/icon${cacheBust}`} className="size-24 rounded-2xl object-cover" />
            ) : (
              <div className="grid size-24 place-items-center rounded-2xl bg-[var(--color-edge)] text-3xl">{p.name.slice(0, 1)}</div>
            )}
          </div>
          <div className="grid flex-1 gap-3 md:grid-cols-2">
            <Field label="Name">
              <Input value={p.name} onChange={(e) => patchSoon({ profile: { name: e.target.value } })} />
            </Field>
            <Field label="Tagline" hint="Shown on the end card.">
              <Input value={p.tagline} placeholder="Design · Learn · Print" onChange={(e) => patchSoon({ profile: { tagline: e.target.value } })} />
            </Field>
            <div className="md:col-span-2">
              <Field label="What it is">
                <TextArea value={p.description} onChange={(e) => patchSoon({ profile: { description: e.target.value } })} />
              </Field>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-cream/50 md:col-span-2">
              <span>Brand colours</span>
              {p.colors.slice(0, 10).map((c) => (
                <span key={c} title={c} className="size-5 rounded border border-white/10" style={{ background: c }} />
              ))}
              {!p.colors.length && <span className="text-cream/35">none found — the model will pick</span>}
              <span className="ml-3">Font: {p.font ? p.font.regular.split('/').pop() : 'bundled'}</span>
            </div>
            {p.facts.length > 0 && <p className="text-xs text-cream/40 md:col-span-2">Found: {p.facts.join(' · ')}</p>}
          </div>
        </div>
      </Panel>

      {/* pictures */}
      <Panel
        title="Pictures"
        subtitle={`${inUse} of ${p.images.length} in use. Click a picture to leave it out. Numbers are how the storyboard refers to them.`}
      >
        {p.images.length === 0 ? (
          <Banner kind="warn">
            No pictures found. Capture the app in the panel below, or drop screenshots and recordings into it — otherwise the ad
            is built from your icon and text alone.
          </Banner>
        ) : (
          <>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-8 lg:grid-cols-10">
              {shown.map((img) => {
                const off = b.excluded.includes(img.n);
                return (
                  <div key={img.n} className="relative">
                    <button
                      type="button"
                      title={img.label}
                      onClick={() =>
                        patchSoon({ brief: { excluded: off ? b.excluded.filter((n) => n !== img.n) : [...b.excluded, img.n] } })
                      }
                      className={`relative block w-full overflow-hidden rounded-md border ${off ? 'border-transparent opacity-25' : 'border-[var(--color-edge)]'}`}
                    >
                      <img src={thumbUrl(id, img.n)} loading="lazy" className="aspect-[9/16] w-full object-cover" />
                      <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] text-white">{img.n}</span>
                      {img.clip ? (
                        <span className="absolute right-1 top-1 rounded bg-[var(--color-clay)] px-1 text-[10px] text-white">▶ {img.seconds?.toFixed(0)}s</span>
                      ) : img.screenshot ? (
                        <span className="absolute right-1 top-1 rounded bg-black/70 px-1 text-[10px] text-white">S</span>
                      ) : null}
                    </button>
                    {img.captured && (
                      <button
                        type="button"
                        title="Delete this capture"
                        aria-label={`Delete capture ${img.n}`}
                        disabled={!!busy || rendering}
                        onClick={() => void run('delete', () => api.deleteAdImage(id, img.n))}
                        className="absolute bottom-1 right-1 grid size-5 place-items-center rounded bg-black/70 text-[11px] text-white hover:bg-red-700 disabled:opacity-40"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {p.images.length > 60 && (
              <button type="button" onClick={() => setShowAll(!showAll)} className="mt-3 text-xs text-cream/50 hover:text-cream">
                {showAll ? 'Show fewer' : `Show all ${p.images.length}`}
              </button>
            )}
          </>
        )}
      </Panel>

      <CapturePanel
        id={id}
        disabled={rendering}
        pictures={p.images.length}
        beforeCapture={flush}
        onJob={(next) => {
          accept(next);
          if (!dirty) setPlan(next.plan);
        }}
      />

      {/* brief */}
      <Panel
        title="Brief"
        subtitle="Describe the video. To set the copy yourself, add lines like  hook: Never miss a drying day  ·  problem: Caught out by the rain again?  ·  solution: Know exactly when to hang it out  ·  feature: Rain warnings before it lands  ·  tagline: Hang it out at the right time"
      >
        <div className="space-y-4">
          <TextArea
            value={b.text}
            onChange={(e) => patchSoon({ brief: { text: e.target.value } })}
            placeholder="Who it's for, the feeling, what to open on, which features matter most. e.g. For busy parents in the UK. Calm and reassuring. Open on the forecast screen, show the reminder, end on the App Store."
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Group label="Where to get it" hint="The ad names only this — never another store.">
              <Input value={b.availability} onChange={(e) => patchSoon({ brief: { availability: e.target.value } })} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {AVAILABILITY.map((a) => (
                  <Chip key={a} active={b.availability === a} onClick={() => patchSoon({ brief: { availability: a } })}>{a}</Chip>
                ))}
              </div>
            </Group>
            <Group label="Call to action">
              <Input value={b.cta} onChange={(e) => patchSoon({ brief: { cta: e.target.value } })} />
              <div className="mt-2 flex flex-wrap gap-1.5">
                {CTAS.map((c) => (
                  <Chip key={c} active={b.cta === c} onClick={() => patchSoon({ brief: { cta: c } })}>{c}</Chip>
                ))}
              </div>
            </Group>
            <Group label="Length">
              <div className="flex flex-wrap gap-1.5">
                {[15, 20, 25, 30, 40].map((s) => (
                  <Chip key={s} active={b.seconds === s} onClick={() => patchSoon({ brief: { seconds: s } })}>{s}s</Chip>
                ))}
              </div>
            </Group>
            <Field label="Voice">
              <select className={`${selectCls} w-full`} value={b.voice} onChange={(e) => patchSoon({ brief: { voice: e.target.value } })}>
                {options?.voices.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
              </select>
            </Field>
            <Field label="Music">
              <select className={`${selectCls} w-full`} value={b.mood} onChange={(e) => patchSoon({ brief: { mood: e.target.value as AdBrief['mood'] } })}>
                {options?.moods.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </Field>
            <Group label="Finish" hint="Blends in-between frames, as a film camera’s shutter does. Smoother fast moves; the render takes about twice as long.">
              <Chip active={!!b.motionBlur} onClick={() => patchSoon({ brief: { motionBlur: !b.motionBlur } })}>
                {b.motionBlur ? '✓ Motion blur' : 'Motion blur'}
              </Chip>
            </Group>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="primary"
              disabled={!!busy || rendering}
              onClick={() => {
                if (dirty && !confirm('Redrafting replaces the storyboard, including your unsaved edits. Redraft anyway?')) return;
                void run('plan', () => api.planAd(id));
              }}
            >
              {plan ? 'Redraft storyboard' : 'Draft storyboard'}
            </Button>
            <span className="text-xs text-cream/40">
              Free and offline — drafted from your project and brief. Every word and picture is editable below.
            </span>
          </div>
        </div>
      </Panel>

      {error && <Banner kind="error">{error}</Banner>}

      {/* storyboard */}
      {plan && (
        <Panel
          title="Storyboard"
          subtitle={`${plan.title}${dirty ? ' · unsaved changes' : ''}`}
          actions={
            <Button disabled={!dirty || !!busy} onClick={() => void run('save', () => api.updateAd(id, { plan }))}>
              Save
            </Button>
          }
        >
          <div className="mb-4 flex flex-wrap items-end gap-3 rounded-lg border border-[var(--color-edge)] bg-[#131210] p-3">
            {plan.theme ? (
              <>
                <Field label="3D world">
                  <select
                    className={`${selectCls} w-44`}
                    value={plan.theme.world}
                    onChange={(e) => {
                      const world = e.target.value as AdTheme['world'];
                      // A set piece belongs to its world: the clothesline to the sky, the country to the table.
                      setPlan({ ...plan, theme: { ...plan.theme!, world, props: plan.theme!.props.filter((p) => (world === 'sky' && p === 'clothesline') || (world === 'table' && p === 'uk')) } });
                      setDirty(true);
                    }}
                  >
                    {WORLDS.map((w) => <option key={w.id} value={w.id}>{w.label} — {w.hint}</option>)}
                  </select>
                </Field>
                {plan.theme.world === 'sky' && (
                  <Chip
                    active={plan.theme.props.includes('clothesline')}
                    onClick={() => {
                      const on = plan.theme!.props.includes('clothesline');
                      setPlan({ ...plan, theme: { ...plan.theme!, props: on ? [] : ['clothesline'] } });
                      setDirty(true);
                    }}
                  >
                    Clothesline
                  </Chip>
                )}
                {plan.theme.world === 'table' && (
                  <Chip
                    active={plan.theme.props.includes('uk')}
                    onClick={() => {
                      const on = plan.theme!.props.includes('uk');
                      setPlan({ ...plan, theme: { ...plan.theme!, props: on ? [] : ['uk'] } });
                      setDirty(true);
                    }}
                  >
                    UK: pounds and British names
                  </Chip>
                )}
                <Button
                  variant="ghost"
                  onClick={() => { setPlan({ ...plan, theme: { ...plan.theme!, seed: newSeed() } }); setDirty(true); }}
                >
                  ↻ New layout
                </Button>
                <span className="text-xs text-cream/40">Clouds, trees, shapes and colours are laid out from this ad’s own seed.</span>
              </>
            ) : (
              <Button onClick={() => { setPlan({ ...plan, theme: { world: 'studio', seed: newSeed(), props: [] } }); setDirty(true); }}>
                Add a 3D world
              </Button>
            )}
          </div>
          <div className="mb-4 flex flex-wrap items-end gap-4">
            {(['primary', 'accent', 'dark', 'light'] as const).map((k) => (
              <label key={k} className="flex flex-col gap-1 text-xs text-cream/50">
                {k}
                <input
                  type="color"
                  value={plan.palette[k]}
                  onChange={(e) => { setPlan({ ...plan, palette: { ...plan.palette, [k]: e.target.value.toUpperCase() } }); setDirty(true); }}
                  className="h-9 w-14 cursor-pointer rounded border border-[var(--color-edge)] bg-transparent"
                />
              </label>
            ))}
            <Field label="Type">
              <select
                className={`${selectCls} w-40`}
                value={plan.typography}
                onChange={(e) => { setPlan({ ...plan, typography: e.target.value as AdPlan['typography'] }); setDirty(true); }}
              >
                <option value="elegant">Elegant (serif)</option>
                <option value="modern">Modern (sans)</option>
                <option value="bold">Bold (condensed)</option>
              </select>
            </Field>
          </div>
          <div className="space-y-3">
            {plan.scenes.map((s, i) => (
              <SceneCard
                key={i}
                jobId={id}
                scene={s}
                index={i}
                count={plan.scenes.length}
                nextIsEnd={plan.scenes[i + 1]?.kind === 'end'}
                hasWorld={!!plan.theme}
                onChange={(next) => editScene(i, next)}
                onMove={(dir) => moveScene(i, dir)}
                onRemove={() => { setPlan({ ...plan, scenes: plan.scenes.filter((_, j) => j !== i) }); setDirty(true); }}
              />
            ))}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-cream/40">Add scene:</span>
              {(['hero', 'statement', 'carousel', 'wall', 'device', 'icons', 'features'] as AdSceneKind[]).map((k) => (
                <Chip
                  key={k}
                  onClick={() => {
                    const blank: AdScene = { kind: k, eyebrow: '', headline: '', accent: '', sub: '', voice: '', images: [], labels: [], stat: null, pills: [] };
                    const at = plan.scenes.findIndex((x) => x.kind === 'end');
                    const end = at < 0 ? plan.scenes.length : at;
                    setPlan({ ...plan, scenes: [...plan.scenes.slice(0, end), blank, ...plan.scenes.slice(end)] });
                    setDirty(true);
                  }}
                >
                  + {k}
                </Chip>
              ))}
            </div>
          </div>
          <div className="mt-5">
            <Field label="Post caption">
              <TextArea value={plan.caption} onChange={(e) => { setPlan({ ...plan, caption: e.target.value }); setDirty(true); }} />
            </Field>
            <button type="button" className="mt-1 text-xs text-cream/50 hover:text-cream" onClick={() => void navigator.clipboard.writeText(plan.caption)}>
              Copy caption
            </button>
          </div>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button disabled={!!busy || rendering || !options?.chrome} onClick={() => void run('preview', () => api.previewAd(id))}>
              {busy === 'preview' ? <span className="flex items-center gap-2"><Spinner /> Drawing stills…</span> : 'Preview stills'}
            </Button>
            <Button variant="primary" disabled={!!busy || rendering || !options?.chrome} onClick={() => void run('render', () => api.renderAd(id))}>
              {rendering ? 'Rendering…' : job.video ? 'Render again' : 'Render video'}
            </Button>
          </div>
          {job.previews.length > 0 && (
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {job.previews.map((f) => (
                <img key={f} src={mediaUrl(id, f) + cacheBust} className="w-full rounded-md border border-[var(--color-edge)]" />
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* progress + result */}
      {rendering && (
        <Panel title="Rendering">
          <div className="h-2 overflow-hidden rounded-full bg-[var(--color-edge)]">
            <div className="h-full bg-[var(--color-clay)] transition-all" style={{ width: `${progress?.pct ?? 3}%` }} />
          </div>
          <p className="mt-2 text-sm text-cream/60">{progress?.message ?? job.log[job.log.length - 1]?.message}</p>
          <p className="mt-1 text-xs text-cream/35">
            About 3-5 minutes for a 25-second ad{b.motionBlur ? ', twice that with motion blur' : ''}. You can leave this tab.
          </p>
        </Panel>
      )}

      {job.video && !rendering && (
        <Panel
          title="Your ad"
          subtitle={`${job.seconds?.toFixed(1)}s · 1080×1920 · ready for Reels, Shorts and TikTok`}
          actions={<Button variant="ghost" onClick={() => void api.revealAd(id)}>Show in Finder</Button>}
        >
          <div className="flex flex-col gap-5 md:flex-row">
            <video src={mediaUrl(id, job.video) + cacheBust} controls playsInline className="w-full max-w-xs rounded-xl bg-black" />
            <div className="space-y-3 text-sm">
              <a className="block text-[var(--color-amber)] hover:underline" href={mediaUrl(id, job.video) + cacheBust} download={`${p.name} ad.mp4`}>
                Download the ad
              </a>
              {job.voiceOnly && (
                <a className="block text-[var(--color-amber)] hover:underline" href={mediaUrl(id, job.voiceOnly) + cacheBust} download={`${p.name} ad (voice only).mp4`}>
                  Download without music
                </a>
              )}
              <p className="text-xs text-cream/45">
                The music is composed for this ad, so it is yours to use. For reach, you can post the voice-only version and add a
                trending sound in the app instead.
              </p>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
