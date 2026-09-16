import { useEffect, useMemo, useRef, useState } from 'react';
import {
  api, mediaUrl,
  type ArrangementMode, type ReelGrid, type ReelJob, type ReelOptions, type ReelSpec,
} from '../api';
import { Banner, Button, Field, Input, Panel, Spinner } from '../ui';

/** Live progress for the reel currently rendering. Same SSE contract as jobs. */
function useReelProgress(reelId: string | null) {
  const [line, setLine] = useState<{ message: string; pct?: number } | null>(null);
  const ref = useRef<EventSource | null>(null);

  useEffect(() => {
    ref.current?.close();
    setLine(null);
    if (!reelId) return;
    const source = new EventSource(`/api/reels/${reelId}/events`);
    ref.current = source;
    source.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setLine({ message: data.message, pct: data.pct });
      } catch {
        /* heartbeat frames aren't JSON */
      }
    };
    return () => source.close();
  }, [reelId]);

  return line;
}

const selectClass =
  'w-full rounded-lg border border-[var(--color-edge)] bg-[#131210] px-3 py-2 text-sm text-cream ' +
  'focus:border-[var(--color-clay)] focus:outline-none';

function Number_({
  label, hint, value, onChange, min, max, step = 1,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  return (
    <Field label={label} hint={hint}>
      <Input
        type="number"
        value={value}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(n);
        }}
      />
    </Field>
  );
}

/** Human-readable summary of what the beat grid worked out to. */
function GridReadout({
  grid, requestedBars, selected,
}: {
  grid: ReelGrid;
  requestedBars: number;
  selected: number;
}) {
  const snapped = grid.bars !== requestedBars;
  const cells: [string, string, boolean?][] = [
    ['Length', `${grid.duration.toFixed(2)}s · ${grid.frames} frames`],
    ['Bars', snapped ? `${grid.bars} (snapped from ${requestedBars})` : String(grid.bars), snapped],
    ['Moves', `${grid.phrases} from ${selected} picked`],
    ['Camera cuts', grid.shots > 1 ? String(grid.shots) : 'one locked camera'],
  ];
  return (
    <div className="grid gap-3 rounded-lg border border-[var(--color-edge)] bg-[#131210] p-3 text-[11px] sm:grid-cols-4">
      {cells.map(([label, value, warn]) => (
        <div key={label}>
          <div className="mb-1 font-medium uppercase tracking-wider text-cream/45">{label}</div>
          <div className={warn ? 'text-[var(--color-amber)]' : 'text-cream/70'}>{value}</div>
        </div>
      ))}
    </div>
  );
}

const ARRANGEMENTS: { id: ArrangementMode; label: string; hint: string }[] = [
  {
    id: 'energy',
    label: 'Best moves, building',
    hint: 'Takes the highest-energy clips you picked and climbs to the biggest one.',
  },
  { id: 'shuffle', label: 'Shuffle', hint: 'Seeded, so a re-render is identical.' },
  { id: 'order', label: 'As listed', hint: 'Cycles the picker order, top to bottom.' },
];

/**
 * Insta Reels — a looping, beat-locked dance clip.
 *
 * Silent is the default output and that is a licensing decision, not an
 * oversight: Meta's deals cover a track played through the Reels composer, not
 * one baked into a file you uploaded. Rendering silent and adding the song in
 * the app keeps the full catalogue available and keeps the "original audio"
 * credit, at the cost of matching the trim point by hand.
 */
export function Reels() {
  const [options, setOptions] = useState<ReelOptions | null>(null);
  const [spec, setSpec] = useState<ReelSpec | null>(null);
  const [grid, setGrid] = useState<ReelGrid | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [reels, setReels] = useState<ReelJob[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const progress = useReelProgress(running);
  const set = (patch: Partial<ReelSpec>) => setSpec((s) => (s ? { ...s, ...patch } : s));

  async function refresh() {
    try {
      const { running: r, reels: list } = await api.listReels();
      setRunning(r);
      setReels(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    void (async () => {
      const o = await api.reelOptions();
      setOptions(o);
      setSpec({
        ...o.defaults,
        avatar: o.avatars[0] ?? '',
        // Start with a handful rather than the whole library: every candidate
        // is retargeted at setup, so the selection is what a render costs.
        dances: o.dances.slice(0, 6).map((d) => d.id),
        backgroundId: o.backgrounds[0]?.id,
      });
    })().catch((e) => setError(String(e.message ?? e)));

    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, []);

  // The bar count and duration are derived, not typed — bars snap up to a whole
  // number of dance loops — so the real numbers are fetched as you edit rather
  // than guessed at in the browser.
  useEffect(() => {
    if (!spec) return;
    const timer = setTimeout(() => {
      void api
        .previewReel(spec)
        .then((r) => {
          setGrid(r.grid);
          setProblems(r.problems);
        })
        .catch(() => undefined);
    }, 250);
    return () => clearTimeout(timer);
  }, [spec]);

  async function generate() {
    if (!spec) return;
    setStarting(true);
    setError(null);
    try {
      const reel = await api.createReel(spec);
      setRunning(reel.id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  }

  async function remove(id: string) {
    try {
      await api.deleteReel(id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  /**
   * Motion-energy scores from whatever has been rendered before.
   *
   * Nothing knows a clip's energy until it has been loaded and retargeted, so
   * the ranking can't be shown up front — but once a clip has appeared in any
   * reel its score is worth carrying forward, because it doesn't change.
   * Newest reel wins, since reels are listed most-recent first.
   */
  const energyByClip = useMemo(() => {
    const map = new Map<string, number>();
    for (const reel of [...reels].reverse()) {
      for (const c of reel.sync?.clips ?? []) map.set(c.clip, c.energy * c.timeScale);
    }
    return map;
  }, [reels]);

  const toggleDance = (id: string) =>
    setSpec((s) =>
      s
        ? {
            ...s,
            dances: s.dances.includes(id)
              ? s.dances.filter((d) => d !== id)
              : [...s.dances, id],
          }
        : s,
    );

  if (!options || !spec) {
    return <Banner kind="info">{error ?? 'Loading…'}</Banner>;
  }

  const noDances = options.dances.length === 0;
  const grouped = options.backgrounds.reduce<Record<string, typeof options.backgrounds>>(
    (acc, b) => {
      (acc[b.group] ??= []).push(b);
      return acc;
    },
    {},
  );

  return (
    <div className="space-y-5">
      <Panel
        title="Dancer"
        subtitle="The avatar must be a humanoid-rigged VRM — a quadruped has nowhere to retarget to."
      >
        <Field label="Avatar" hint="VRM files in assets/avatars">
          <select
            className={selectClass}
            value={spec.avatar}
            onChange={(e) => set({ avatar: e.target.value })}
          >
            {options.avatars.length === 0 && <option value="">No .vrm files found</option>}
            {options.avatars.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </Field>
      </Panel>

      <Panel
        title="Moves"
        subtitle={
          `${spec.dances.length} of ${options.dances.length} picked · ` +
          `${grid?.phrases ?? 0} needed · every one you pick is retargeted before the first frame`
        }
        actions={
          <>
            <Button variant="ghost" onClick={() => set({ dances: options.dances.map((d) => d.id) })}>
              All
            </Button>
            <Button
              variant="ghost"
              onClick={() =>
                set({
                  // Ranks by measured energy where known, so "best" means the
                  // same thing here as it does in the arrangement.
                  dances: [...options.dances]
                    .sort(
                      (a, b) => (energyByClip.get(b.id) ?? -1) - (energyByClip.get(a.id) ?? -1),
                    )
                    .slice(0, 8)
                    .map((d) => d.id),
                })
              }
            >
              Top 8
            </Button>
            <Button variant="ghost" onClick={() => set({ dances: [] })}>
              None
            </Button>
          </>
        }
      >
        {noDances ? (
          <Banner kind="warn">
            Nothing to dance. Download a clip from mixamo.com — FBX Binary, <b>Without Skin</b>,
            <b> In Place</b>, 30fps — and drop it in <code>assets/dances/</code>.
          </Banner>
        ) : (
          <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {options.dances.map((d) => {
              const picked = spec.dances.includes(d.id);
              const energy = energyByClip.get(d.id);
              return (
                <button
                  key={d.id}
                  onClick={() => toggleDance(d.id)}
                  title={d.source === 'motions' ? 'from assets/motions' : d.id}
                  className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    picked
                      ? 'border-[var(--color-clay)] text-cream'
                      : 'border-[var(--color-edge)] text-cream/45 hover:text-cream/75'
                  }`}
                >
                  <span
                    className={`size-1.5 shrink-0 rounded-full ${
                      picked ? 'bg-[var(--color-clay)]' : 'bg-cream/20'
                    }`}
                  />
                  <span className="min-w-0 flex-1 truncate">{d.name}</span>
                  {/* Energy only exists once a clip has been through a render. */}
                  {energy !== undefined && (
                    <span className="shrink-0 tabular-nums text-[var(--color-amber)]">
                      {energy.toFixed(2)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      <Panel title="Backdrop" subtitle={`${options.backgrounds.length} in the library`}>
        {options.backgrounds.length === 0 ? (
          <Banner kind="info">
            Empty library — the reel will render against the built-in set. Run{' '}
            <code>npm run backgrounds</code> to build it.
          </Banner>
        ) : (
          <div className="space-y-4">
            {Object.entries(grouped).map(([group, items]) => (
              <div key={group}>
                <div className="mb-2 text-xs font-medium uppercase tracking-wider text-cream/45">
                  {group}
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                  {items.map((b) => (
                    <button
                      key={b.id}
                      onClick={() => set({ backgroundId: b.id })}
                      title={b.setting}
                      className={`overflow-hidden rounded-lg border text-left transition-colors ${
                        spec.backgroundId === b.id
                          ? 'border-[var(--color-clay)]'
                          : 'border-[var(--color-edge)] hover:border-cream/30'
                      }`}
                    >
                      <img src={b.url} alt={b.name} className="aspect-[9/16] w-full object-cover" />
                      <div className="px-2 py-1.5 text-[11px] leading-tight">{b.name}</div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="Beat grid"
        subtitle="Tempo by hand for now. Everything downstream is driven by these numbers."
      >
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-4">
            <Number_
              label="BPM"
              value={spec.bpm}
              min={40}
              max={220}
              step={0.1}
              onChange={(n) => set({ bpm: n })}
              hint="From the track"
            />
            <Number_
              label="Beats / bar"
              value={spec.beatsPerBar}
              min={2}
              max={8}
              onChange={(n) => set({ beatsPerBar: n })}
              hint="4 unless it's odd-metre"
            />
            <Number_
              label="Bars"
              value={spec.bars}
              min={1}
              max={64}
              onChange={(n) => set({ bars: n })}
              hint="Reel length"
            />
            <Number_
              label="Bars / move"
              value={spec.barsPerMove}
              min={1}
              max={16}
              onChange={(n) => set({ barsPerMove: n })}
              hint="Move changes on the downbeat"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              label="Camera cuts"
              hint="The moves already supply the variety, so the camera doesn't have to."
            >
              <select
                className={selectClass}
                value={spec.barsPerShot}
                onChange={(e) => set({ barsPerShot: Number(e.target.value) })}
              >
                <option value={0}>Never — one locked camera</option>
                {[1, 2, 4, 8, 16].map((n) => (
                  <option key={n} value={n}>
                    Every {n} bar{n === 1 ? '' : 's'}
                  </option>
                ))}
              </select>
            </Field>

            <Field
              label="Arrangement"
              hint={ARRANGEMENTS.find((a) => a.id === spec.arrangement)?.hint}
            >
              <select
                className={selectClass}
                value={spec.arrangement}
                onChange={(e) => set({ arrangement: e.target.value as ArrangementMode })}
              >
                {ARRANGEMENTS.map((a) => (
                  <option key={a.id} value={a.id}>{a.label}</option>
                ))}
              </select>
            </Field>

            <Number_
              label="Blend (seconds)"
              value={spec.blendSeconds}
              min={0}
              max={1}
              step={0.01}
              onChange={(n) => set({ blendSeconds: n })}
              hint="Crossfade at a move change. 0 cuts hard."
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Beats per loop"
              hint="How many beats one loop of the dance is. Auto guesses from the clip's length; pin it once you know."
            >
              <select
                className={selectClass}
                value={spec.beatsPerLoop ?? ''}
                onChange={(e) =>
                  set({ beatsPerLoop: e.target.value ? Number(e.target.value) : null })
                }
              >
                <option value="">Auto</option>
                {[2, 4, 6, 8, 12, 16, 24, 32].map((n) => (
                  <option key={n} value={n}>{n} beats</option>
                ))}
              </select>
            </Field>

            <Number_
              label="Phase nudge (seconds)"
              value={spec.phaseOffset}
              min={-2}
              max={2}
              step={0.01}
              onChange={(n) => set({ phaseOffset: n })}
              hint="Positive runs the dance early. Only needed if the downbeat is slightly off."
            />
          </div>

          {grid && (
            <GridReadout grid={grid} requestedBars={spec.bars} selected={spec.dances.length} />
          )}
        </div>
      </Panel>

      <Panel title="Audio" subtitle="Silent is the safe default — and the one Instagram's licence actually covers.">
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['silent', 'embed'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => set({ audioMode: mode })}
                className={`rounded-lg border px-4 py-2 text-sm transition-colors ${
                  spec.audioMode === mode
                    ? 'border-[var(--color-clay)] text-cream'
                    : 'border-[var(--color-edge)] text-cream/50 hover:text-cream/80'
                }`}
              >
                {mode === 'silent' ? 'Silent — add the song in Instagram' : 'Embed a cleared track'}
              </button>
            ))}
          </div>

          {spec.audioMode === 'silent' ? (
            <Banner kind="info">
              Renders with no audio track. In the Reels composer, add the song and set its start to{' '}
              <b>{spec.trackStart.toFixed(1)}s</b> — the same downbeat you took the BPM from — and the
              dance lands on the beat. This keeps the full music catalogue and the "original audio"
              credit, neither of which survives uploading a file with the song baked in.
            </Banner>
          ) : (
            <>
              <Banner kind="warn">
                Only use audio you are cleared for — the Meta Sound Collection, YouTube Audio
                Library, or something you own. A commercial track muxed into the file is not covered
                by Instagram's in-app licence.
              </Banner>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Track" hint="Files in assets/music">
                  <select
                    className={selectClass}
                    value={spec.track ?? ''}
                    onChange={(e) => set({ track: e.target.value })}
                  >
                    <option value="">Pick a file…</option>
                    {options.tracks.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </Field>
                <Number_
                  label="Start (seconds)"
                  value={spec.trackStart}
                  min={0}
                  max={3600}
                  step={0.01}
                  onChange={(n) => set({ trackStart: n })}
                  hint="Seconds into the track. Put this on a downbeat."
                />
              </div>
            </>
          )}
        </div>
      </Panel>

      {problems.length > 0 && (
        <Banner kind="warn">
          <ul className="space-y-1">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Banner>
      )}
      {error && <Banner kind="error">{error}</Banner>}

      <Button
        variant="primary"
        onClick={generate}
        disabled={starting || Boolean(running) || problems.length > 0}
      >
        {starting ? <Spinner /> : null} Generate reel
      </Button>

      {running && (
        <Panel title="Rendering">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm">
              <Spinner />
              <span>{progress?.message ?? 'Starting…'}</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-[var(--color-edge)]">
              <div
                className="h-full rounded-full bg-[var(--color-clay)] transition-[width] duration-500"
                style={{ width: `${progress?.pct ?? 3}%` }}
              />
            </div>
            <p className="text-xs text-cream/40">
              {grid ? `${grid.frames} frames at 2x resolution. ` : ''}
              Roughly a minute of rendering per two seconds of reel on this machine.
            </p>
          </div>
        </Panel>
      )}

      <Panel title="Reels" subtitle={`${reels.length} total`}>
        {reels.length === 0 ? (
          <Banner kind="info">Nothing generated yet.</Banner>
        ) : (
          <ul className="space-y-3">
            {reels.map((reel) => (
              <li
                key={reel.id}
                className="flex flex-wrap items-start gap-4 rounded-lg border border-[var(--color-edge)] p-4"
              >
                {reel.finalVideo ? (
                  <video
                    src={mediaUrl(reel.id, reel.finalVideo)}
                    controls
                    loop
                    muted
                    playsInline
                    className="w-28 shrink-0 rounded-lg bg-black"
                  />
                ) : (
                  <div className="flex aspect-[9/16] w-28 shrink-0 items-center justify-center rounded-lg border border-[var(--color-edge)] text-xs text-cream/30">
                    no video
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-medium">
                    {reel.spec.bpm} BPM · {reel.grid.bars} bars ·{' '}
                    {reel.sync?.arrangement.length ?? reel.grid.phrases ?? 1} moves
                  </div>
                  <div className="text-xs text-cream/45">
                    {reel.spec.avatar} · {reel.grid.duration.toFixed(2)}s ·{' '}
                    {reel.spec.audioMode === 'silent' ? 'silent' : reel.spec.track}
                  </div>
                  {reel.sync && (
                    <div className="text-xs leading-relaxed text-cream/45">
                      {reel.sync.arrangement.join(' → ')}
                    </div>
                  )}
                  {reel.error && <div className="text-xs text-red-300">{reel.error}</div>}
                  <div className="text-xs text-cream/30">
                    {new Date(reel.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs ${
                      reel.stage === 'failed'
                        ? 'bg-red-950/60 text-red-300'
                        : reel.stage === 'done'
                          ? 'bg-emerald-950/50 text-emerald-300'
                          : 'bg-[var(--color-edge)] text-cream/60'
                    }`}
                  >
                    {reel.stage}
                  </span>
                  <Button variant="danger" onClick={() => void remove(reel.id)}>
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
