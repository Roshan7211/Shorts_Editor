import { useCallback, useEffect, useState } from 'react';
import { api, type AdJob, type AdOptions } from '../api';
import { Banner, Button } from '../ui';
import { AdEditor } from './marketing/AdEditor';
import { NewAd } from './marketing/NewAd';

/**
 * Marketing: point it at any project on this Mac, say what the ad should do,
 * get a vertical 3D video ad.
 *
 * The flow is deliberately stepwise — scan, capture, brief, storyboard,
 * preview, render — because the storyboard is where taste gets applied.
 * Everything the drafter writes is editable, and the preview stills cost
 * seconds where a full render costs minutes.
 */

/** What rendering needs, at a glance. */
function Requirements({ options }: { options: AdOptions | null }) {
  if (!options) return null;
  const items = [
    { label: 'ffmpeg', ok: options.ffmpeg },
    { label: 'chrome', ok: options.chrome },
    { label: 'voice', ok: options.kokoro },
    { label: 'music', ok: options.music },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className={`size-1.5 rounded-full ${i.ok ? 'bg-emerald-400' : 'bg-red-400'}`} />
          <span className={i.ok ? 'text-cream/55' : 'text-cream/40'}>{i.label}</span>
        </span>
      ))}
    </div>
  );
}

export function Marketing() {
  const [options, setOptions] = useState<AdOptions | null>(null);
  const [ads, setAds] = useState<AdJob[]>([]);
  const [selected, setSelected] = useState<string | null>(null);

  const refresh = useCallback(() => {
    void api.listAds().then((r) => setAds(r.ads)).catch(() => undefined);
  }, []);
  useEffect(() => {
    void api.adOptions().then(setOptions).catch(() => undefined);
    refresh();
  }, [refresh]);

  const onChanged = useCallback((job: AdJob) => {
    setAds((list) => list.map((a) => (a.id === job.id ? job : a)));
  }, []);

  return (
    <>
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-edge)] pb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Marketing</h1>
          <p className="mt-1 text-sm text-cream/45">Turn any app or site on this Mac into a 3D video ad for Reels, Shorts and TikTok.</p>
        </div>
        <Requirements options={options} />
      </header>
      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <aside className="space-y-2">
          <Button variant={selected ? 'default' : 'primary'} onClick={() => setSelected(null)}>
            + New ad
          </Button>
          <div className="space-y-1.5 pt-2">
            {ads.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelected(a.id)}
                className={`flex w-full items-center gap-3 rounded-lg border px-2.5 py-2 text-left transition-colors ${
                  selected === a.id ? 'border-[var(--color-clay)] bg-[var(--color-panel)]' : 'border-transparent hover:bg-[var(--color-panel)]'
                }`}
              >
                {a.profile.icon ? (
                  <img src={`/api/marketing/${a.id}/icon`} className="size-9 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-[var(--color-edge)]">{a.profile.name.slice(0, 1)}</div>
                )}
                <div className="min-w-0">
                  <div className="truncate text-sm">{a.profile.name}</div>
                  <div className="truncate text-xs text-cream/40">
                    {a.stage === 'ready' ? `ready · ${a.seconds?.toFixed(0)}s` : a.stage} · {a.createdAt.slice(5, 10)}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </aside>

        <main className="min-w-0 space-y-4">
          {options && (!options.kokoro || !options.music) && (
            <Banner kind="warn">
              Voice and music need a one-time setup (about 450MB): run <code>npm run setup:marketing</code> and restart.
              {options.kokoro ? '' : ' Until then ads can only be made with “No voiceover”.'}
            </Banner>
          )}
          {options && !options.chrome && <Banner kind="error">Google Chrome is needed to render ads.</Banner>}
          {selected ? (
            <AdEditor
              key={selected}
              id={selected}
              options={options}
              onChanged={onChanged}
              onDeleted={() => { setSelected(null); refresh(); }}
            />
          ) : (
            <NewAd onCreated={(job) => { setAds((list) => [job, ...list]); setSelected(job.id); }} />
          )}
        </main>
      </div>
    </>
  );
}
