import { useCallback, useEffect, useRef, useState } from 'react';
import {
  api,
  type ClipCandidate, type ClipJob, type ClipOptions, type ClipStyle,
  type DiscoverPreset, type DiscoverSource, type Rawness,
} from '../api';
import { Banner, Button, Field, Input, Panel, Spinner } from '../ui';

/** Selectable card in the Output list. */
const card = (on: boolean) =>
  `max-w-56 rounded-lg border px-3 py-2 text-left transition-colors ${
    on
      ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/10'
      : 'border-[var(--color-edge)] hover:border-cream/25'
  }`;

/** Live progress for the job currently running. Same SSE contract as jobs. */
function useClipProgress(id: string | null, onDone: () => void) {
  const [line, setLine] = useState<{ message: string; pct?: number } | null>(null);
  const ref = useRef<EventSource | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    ref.current?.close();
    setLine(null);
    if (!id) return;
    const source = new EventSource(`/api/clips/${id}/events`);
    ref.current = source;
    source.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setLine({ message: data.message, pct: data.pct });
        if (data.done) done.current();
      } catch {
        /* heartbeat frames aren't JSON */
      }
    };
    return () => source.close();
  }, [id]);

  return line;
}

const clock = (s: number) =>
  `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const BUSY: ClipJob['stage'][] = ['queued', 'fetching', 'selecting', 'titling', 'cutting'];

const STYLE_LABEL: Record<ClipStyle, string> = {
  headline: 'Headline',
  closeup: 'Close-up',
  cinematic: 'Cinematic',
};

/**
 * One finished Short: the video, its title, and where it was cut from.
 *
 * The title is editable because the model is naming a moment it only read a
 * transcript of — it gets the subject right far more often than it gets the
 * phrasing right, and rewriting is faster than regenerating.
 */
function ClipCard({
  jobId,
  clip,
  sourceUrl,
  onChanged,
  onEdit,
}: {
  jobId: string;
  clip: ClipCandidate;
  sourceUrl: string;
  onChanged: (job: ClipJob) => void;
  onEdit: (clip: ClipCandidate) => void | Promise<void>;
}) {
  const [title, setTitle] = useState(clip.title ?? '');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => setTitle(clip.title ?? ''), [clip.title]);

  const saveTitle = async () => {
    if (title.trim() === (clip.title ?? '')) return;
    onChanged(await api.updateCandidate(jobId, clip.index, { title }));
  };

  const restyle = async (style: ClipStyle) => {
    if (style === clip.style) return;
    setBusy(true);
    try {
      onChanged(await api.updateCandidate(jobId, clip.index, { style }));
      onChanged(await api.recutClip(jobId, clip.index));
    } finally {
      setBusy(false);
    }
  };

  const nudge = async (field: 'start' | 'end', by: number) => {
    setBusy(true);
    try {
      const moved = await api.updateCandidate(jobId, clip.index, {
        [field]: Math.max(0, clip[field] + by),
      });
      onChanged(moved);
      onChanged(await api.recutClip(jobId, clip.index));
    } finally {
      setBusy(false);
    }
  };

  const copy = () => {
    void navigator.clipboard.writeText(title);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="rounded-xl border border-[var(--color-edge)] bg-[#131210] p-4">
      <div className="flex gap-4">
        {clip.url ? (
          // Vertical preview at the aspect it will publish at, so a caption
          // sitting under the Shorts UI is visible here rather than after upload.
          <video
            src={clip.url}
            controls
            preload="metadata"
            className="w-40 shrink-0 rounded-lg bg-black"
            style={{ aspectRatio: '9 / 16' }}
          />
        ) : (
          <div
            className="flex w-40 shrink-0 items-center justify-center rounded-lg bg-black/50 text-xs text-cream/30"
            style={{ aspectRatio: '9 / 16' }}
          >
            not cut yet
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-3">
          <Field label={`Clip ${clip.index} — title`}>
            <Input
              value={title}
              placeholder="Untitled"
              onChange={(e) => setTitle(e.target.value)}
              onBlur={saveTitle}
            />
          </Field>

          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(STYLE_LABEL) as ClipStyle[]).map((s) => (
              <button
                key={s}
                onClick={() => restyle(s)}
                disabled={busy}
                className={`rounded-full border px-2.5 py-1 text-xs transition-colors disabled:opacity-40 ${
                  clip.style === s
                    ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/15 text-cream'
                    : 'border-[var(--color-edge)] text-cream/45 hover:text-cream/75'
                }`}
              >
                {STYLE_LABEL[s]}
              </button>
            ))}
            {/* What auto-pick read off the footage. */}
            <span className="ml-1 text-xs text-cream/30">{clip.sourceCuts} camera cuts</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-cream/45">
            <span>
              {clock(clip.start)}–{clock(clip.end)}
            </span>
            <span className="text-cream/25">·</span>
            <span>{Math.round(clip.end - clip.start)}s</span>
            <span className="text-cream/25">·</span>
            {/* The reaction density that won this window its slot. */}
            <span>{clip.laughs} laughs</span>
            <a
              href={`${sourceUrl}&t=${Math.floor(clip.start)}s`}
              target="_blank"
              rel="noreferrer"
              className="ml-auto text-cream/40 underline-offset-2 hover:text-cream/70 hover:underline"
            >
              source at {clock(clip.start)}
            </a>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs text-cream/35">trim</span>
            <Button onClick={() => nudge('start', -2)} disabled={busy}>
              ←2s in
            </Button>
            <Button onClick={() => nudge('start', 2)} disabled={busy}>
              2s in →
            </Button>
            <Button onClick={() => nudge('end', -2)} disabled={busy}>
              ←2s out
            </Button>
            <Button onClick={() => nudge('end', 2)} disabled={busy}>
              2s out →
            </Button>
            <span className="ml-auto flex items-center gap-1.5">
              {busy && <Spinner />}
              <Button variant="ghost" onClick={copy} disabled={!title}>
                {copied ? 'copied' : 'copy title'}
              </Button>
              {clip.file && (
                <Button onClick={() => void onEdit(clip)}>edit</Button>
              )}
              {clip.url && (
                <a
                  href={clip.url}
                  download={`clip-${clip.index}.mp4`}
                  className="rounded-lg bg-[var(--color-edge)] px-3.5 py-2 text-sm text-cream transition-colors hover:bg-[#3c3934]"
                >
                  download
                </a>
              )}
            </span>
          </div>

          {clip.transcript && (
            <p className="line-clamp-2 text-xs leading-relaxed text-cream/35">{clip.transcript}</p>
          )}
        </div>
      </div>
    </div>
  );
}

export function Clipping() {
  const [options, setOptions] = useState<ClipOptions | null>(null);
  const [jobs, setJobs] = useState<ClipJob[]>([]);
  const [active, setActive] = useState<ClipJob | null>(null);
  const [url, setUrl] = useState('');
  const [count, setCount] = useState(3);
  const [style, setStyle] = useState<ClipStyle | 'auto'>('auto');
  const [raw, setRaw] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [sentToEditor, setSentToEditor] = useState<number | null>(null);
  const [presets, setPresets] = useState<DiscoverPreset[]>([]);
  const [found, setFound] = useState<DiscoverSource[] | null>(null);
  const [finding, setFinding] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [rawness, setRawness] = useState<Record<string, string>>({});
  // The pasted link's own rawness check, kept against the url it describes so
  // a stale answer can never be shown for a link that has since changed.
  const [check, setCheck] = useState<
    { url: string; state: 'checking' | 'done' | 'failed'; result?: Rawness; error?: string } | null
  >(null);

  const refresh = useCallback(async () => {
    const list = await api.listClips().catch(() => []);
    setJobs(list);
    setActive((cur) => (cur ? (list.find((j) => j.id === cur.id) ?? cur) : cur));
  }, []);

  useEffect(() => {
    void api.clipOptions().then(setOptions).catch(() => setOptions(null));
    void api.discoverPresets().then(setPresets).catch(() => setPresets([]));
    void refresh();
  }, [refresh]);

  const runDiscover = async (params: { channel?: string; q?: string; trending?: boolean }) => {
    setFinding(true);
    setError(null);
    try {
      setFound(params.trending ? await api.discoverTrending() : await api.discover(params));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setFinding(false);
    }
  };

  const busy = active !== null && BUSY.includes(active.stage);
  const progress = useClipProgress(busy ? active.id : null, refresh);

  // While a job runs the record on disk is what carries stage and candidates;
  // the SSE line only carries the message, so the job itself is re-read too.
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => void refresh(), 4000);
    return () => clearInterval(timer);
  }, [busy, refresh]);

  /**
   * Measures the pasted source while the user is still deciding.
   *
   * Only for raw cuts: burned-in captions are only a problem for the mode that
   * promises clean footage. Debounced because the check downloads a six-second
   * sample, which is far too expensive to fire on every keystroke.
   */
  useEffect(() => {
    const u = url.trim();
    if (!raw || !/^https?:\/\/(www\.)?(youtube\.com|youtu\.be|m\.youtube\.com)\//.test(u)) {
      setCheck(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      setCheck({ url: u, state: 'checking' });
      try {
        const result = await api.rawness(u);
        if (!cancelled) setCheck({ url: u, state: 'done', result });
      } catch (err) {
        // Advisory only, so a failed check never blocks the cut.
        if (!cancelled) {
          setCheck({ url: u, state: 'failed', error: err instanceof Error ? err.message : String(err) });
        }
      }
    }, 900);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url, raw]);

  const edited =
    check?.state === 'done' && check.url === url.trim() && check.result?.verdict === 'edited';

  const start = async (force = false) => {
    setError(null);
    setStarting(true);
    try {
      const job = await api.createClip({ url: url.trim(), count, style, raw, force, captions });
      setActive(job);
      setUrl('');
      setCheck(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setStarting(false);
    }
  };

  const remove = async (id: string) => {
    await api.deleteClip(id).catch(() => {});
    if (active?.id === id) setActive(null);
    await refresh();
  };

  return (
    <div className="space-y-6">
      <Panel title="Find a clip"
        subtitle="Ready-made clips from clip channels, or full episodes to cut yourself. Hindi and English.">
        <div className="mb-3">
          <Button variant="primary" onClick={() => void runDiscover({ trending: true })}
            disabled={finding}>
            Find trending clips
          </Button>
          <span className="ml-2 text-xs text-cream/35">
            pooled across every clip channel, newest uploads ranked by views
          </span>
        </div>

        <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cream/50">
          Clip channels — ready to edit
        </span>
        <div className="flex flex-wrap gap-1.5">
          {presets.filter((p) => p.kind === 'clips').map((p) => (
            <Button key={p.id} onClick={() => void runDiscover({ channel: p.id })} disabled={finding}>
              {p.name}
              <span className="ml-1.5 text-[10px] uppercase text-cream/35">{p.language}</span>
            </Button>
          ))}
        </div>

        <span className="mb-1.5 mt-4 block text-xs font-medium uppercase tracking-wider text-cream/50">
          Twitch — raw stream cuts
        </span>
        <div className="flex flex-wrap gap-1.5">
          {presets.filter((p) => p.kind === 'twitch').map((p) => (
            <Button key={p.id} onClick={() => void runDiscover({ channel: p.id })} disabled={finding}>
              {p.name}
            </Button>
          ))}
        </div>

        <span className="mb-1.5 mt-4 block text-xs font-medium uppercase tracking-wider text-cream/50">
          Shows &amp; films — cut your own from a full episode
        </span>
        <div className="flex flex-wrap gap-1.5">
          {presets.filter((p) => p.kind === 'show').map((p) => (
            <Button key={p.id} onClick={() => void runDiscover({ channel: p.id })} disabled={finding}>
              {p.name}
              <span className="ml-1.5 text-[10px] uppercase text-cream/35">{p.language}</span>
            </Button>
          ))}
        </div>

        <div className="mt-3 flex gap-2">
          <Input value={findQuery} placeholder="…or a @channel handle, or a search"
            onChange={(e) => setFindQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && findQuery.trim()) void runDiscover({ q: findQuery.trim() }); }} />
          <Button onClick={() => void runDiscover({ q: findQuery.trim() })}
            disabled={finding || !findQuery.trim()}>Search</Button>
        </div>

        {finding && (
          <p className="mt-3 flex items-center gap-2 text-sm text-cream/60">
            <Spinner />Searching — this reads each clip's length, so it takes a moment.
          </p>
        )}

        {found && !finding && (
          <div className="mt-3 max-h-96 space-y-1.5 overflow-y-auto">
            {found.length === 0 && <p className="text-xs text-cream/40">Nothing found.</p>}
            {found.map((r) => (
              <button key={r.id} onClick={() => { setUrl(r.url); setFound(null); }}
                className="flex w-full items-center gap-3 rounded-lg border border-[var(--color-edge)] p-2 text-left hover:border-cream/30">
                {r.thumbnail && (
                  <img src={r.thumbnail} alt="" className="h-12 w-20 shrink-0 rounded object-cover" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-cream/85">{r.title}</span>
                  <span className="block truncate text-xs text-cream/40">
                    {r.channel} · {r.views.toLocaleString()} views
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-xs text-cream/55">
                    {r.duration >= 60 ? `${Math.round(r.duration / 60)}m` : `${r.duration}s`}
                  </span>
                  {/* Checked one at a time: it fetches a six-second sample. */}
                  <span
                    role="button"
                    tabIndex={0}
                    onClick={async (e) => {
                      e.stopPropagation();
                      if (rawness[r.id]) return;
                      setRawness((m) => ({ ...m, [r.id]: '…' }));
                      try {
                        const v = await api.rawness(r.url);
                        setRawness((m) => ({ ...m, [r.id]: `${v.verdict} ${Math.round(v.textFrames * 100)}%` }));
                      } catch {
                        setRawness((m) => ({ ...m, [r.id]: 'unknown' }));
                      }
                    }}
                    className={`mt-0.5 block text-[10px] uppercase tracking-wider ${
                      rawness[r.id]?.startsWith('raw')
                        ? 'text-emerald-300/80'
                        : rawness[r.id]?.startsWith('edited')
                          ? 'text-amber-200/70'
                          : 'text-cream/35 underline-offset-2 hover:underline'
                    }`}
                  >
                    {rawness[r.id] ?? 'check'}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Panel>

      <Panel
        title="Clipping"
        subtitle="Paste a YouTube link. The moments the audience reacted to become vertical Shorts, with titles."
      >
        {options && !options.ytdlp && (
          <div className="mb-4">
            <Banner kind="error">
              yt-dlp is not installed, so nothing can be fetched. Create it with:{' '}
              <code className="text-cream/80">
                python3 -m venv vendor/clip-venv &amp;&amp; vendor/clip-venv/bin/pip install yt-dlp
                certifi
              </code>
            </Banner>
          </div>
        )}
        {options && options.ytdlp && !options.llm && (
          <div className="mb-4">
            <Banner kind="warn">
              No model key is set, so clips will be cut but left untitled. Add{' '}
              <code>ANTHROPIC_API_KEY</code> or <code>GEMINI_API_KEY</code> to .env and restart.
            </Banner>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <Field label="YouTube link" hint="Watch, youtu.be, or /shorts. Captions are used when present, audio when not.">
              <Input
                value={url}
                placeholder="https://www.youtube.com/watch?v=…"
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && url.trim() && !busy && !edited) void start();
                }}
              />
            </Field>
          </div>
          <div className="w-28">
            <Field label="Shorts">
              <Input
                type="number"
                min={1}
                max={10}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
              />
            </Field>
          </div>
          <Button
            variant="primary"
            onClick={() => void start()}
            disabled={!url.trim() || starting || busy || edited}
          >
            {starting ? 'Starting…' : 'Generate'}
          </Button>
        </div>

        {/*
          * One visible choice rather than a tick box that hides a second list.
          * "Nothing added" is a real answer here, not the absence of one, so it
          * sits alongside the treatments instead of governing whether they show.
          */}
        <div className="mt-4">
          <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cream/50">
            Output
          </span>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => setRaw(true)} className={card(raw)}>
              <span className="block text-sm text-cream">Raw — as it is</span>
              <span className="mt-0.5 block text-xs leading-snug text-cream/40">
                Trimmed and nothing else. Source resolution, no reframe, no text, no grade.
              </span>
            </button>
            {options?.styles.map((o) => (
              <button
                key={o.id}
                onClick={() => {
                  setRaw(false);
                  setStyle(o.id);
                }}
                className={card(!raw && style === o.id)}
              >
                <span className="block text-sm text-cream">{o.label}</span>
                <span className="mt-0.5 block text-xs leading-snug text-cream/40">{o.blurb}</span>
              </button>
            ))}
          </div>
        </div>

        {!raw && (
          <label className="mt-3 flex cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              checked={captions}
              onChange={(e) => setCaptions(e.target.checked)}
              className="mt-0.5 accent-[var(--color-clay)]"
            />
            <span className="text-sm">
              <span className="text-cream/85">Burn captions</span>
              <span className="mt-0.5 block text-xs leading-snug text-cream/40">
                Off keeps the framing, bands and grade but writes nothing on the picture —
                what you want when the source already carries captions of its own.
              </span>
            </span>
          </label>
        )}

        {/* The check the raw cut depends on, shown while the link is still editable. */}
        {check && check.url === url.trim() && (
          <div className="mt-3 rounded-lg border border-[var(--color-edge)] bg-black/15 px-3 py-2.5 text-xs">
            {check.state === 'checking' && (
              <span className="flex items-center gap-2 text-cream/55">
                <Spinner /> Checking how heavily this source was already edited…
              </span>
            )}
            {check.state === 'failed' && (
              <span className="text-cream/45">
                Could not check this source ({check.error}) — you can still cut it.
              </span>
            )}
            {check.state === 'done' && check.result && (
              <div>
                <span
                  className={
                    check.result.verdict === 'raw'
                      ? 'text-emerald-300/85'
                      : check.result.verdict === 'light'
                        ? 'text-cream/60'
                        : 'text-amber-200/85'
                  }
                >
                  {check.result.verdict === 'raw' && 'Clean source — nothing burned into the picture.'}
                  {check.result.verdict === 'light' &&
                    `Mostly clean — text on ${Math.round(check.result.textFrames * 100)}% of frames.`}
                  {check.result.verdict === 'edited' &&
                    `Already edited — ${Math.round(check.result.textFrames * 100)}% of frames carry burned-in text.`}
                </span>
                {check.result.verdict === 'edited' && (
                  <>
                    <p className="mt-1.5 leading-snug text-cream/45">
                      Those pixels are part of the picture, so a raw cut cannot remove them and your
                      own captions would land on top of them. Pick a cleaner source — or cut it
                      anyway if that text is a scoreboard or a screen-share rather than captions.
                    </p>
                    <button
                      onClick={() => void start(true)}
                      disabled={starting || busy}
                      className="mt-2 rounded-md border border-[var(--color-edge)] px-2.5 py-1
                        text-cream/70 transition-colors hover:border-cream/30 hover:text-cream
                        disabled:opacity-50"
                    >
                      {starting ? 'Starting…' : 'Cut it anyway'}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}


        {error && (
          <div className="mt-4">
            <Banner kind="error">{error}</Banner>
          </div>
        )}
      </Panel>

      {active && (
        <Panel
          title={active.sourceTitle || 'Fetching…'}
          subtitle={
            active.channel
              ? `${active.channel} · ${clock(active.duration)}${
                  active.captionLang ? ` · captions: ${active.captionLang}` : ''
                }`
              : active.url
          }
          actions={<Button variant="danger" onClick={() => remove(active.id)}>Delete</Button>}
        >
          {sentToEditor !== null && (
            <div className="mb-3">
              <Banner kind="info">
                Clip {sentToEditor} sent to the Editor tab as a new project.
              </Banner>
            </div>
          )}
          {active.stage === 'failed' ? (
            <Banner kind="error">{active.error ?? 'Something went wrong.'}</Banner>
          ) : busy ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2.5 text-sm text-cream/70">
                <Spinner />
                <span>{progress?.message ?? 'Working…'}</span>
              </div>
              {progress?.pct !== undefined && (
                <div className="h-1 overflow-hidden rounded-full bg-[var(--color-edge)]">
                  <div
                    className="h-full bg-[var(--color-clay)] transition-[width] duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, progress.pct))}%` }}
                  />
                </div>
              )}
              <p className="text-xs text-cream/35">
                Downloading the source is the slow part — a long episode takes a few minutes. The
                cut itself is about 90 seconds per Short.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {active.candidates.map((c) => (
                <ClipCard
                  key={c.index}
                  jobId={active.id}
                  clip={c}
                  sourceUrl={active.url}
                  onEdit={async (clip) => {
                    // Hands the cut file to the editor as a new project. The
                    // editor copies it in, so deleting the clip job later
                    // cannot strand a project half-way through an edit.
                    if (!clip.file) return;
                    setError(null);
                    try {
                      await api.createEditFromMedia(`${active.id}/${clip.file}`);
                      setSentToEditor(clip.index);
                      setTimeout(() => setSentToEditor(null), 4000);
                    } catch (err) {
                      setError(err instanceof Error ? err.message : String(err));
                    }
                  }}
                  onChanged={(job) => {
                    setActive(job);
                    void refresh();
                  }}
                />
              ))}
            </div>
          )}
        </Panel>
      )}

      {jobs.length > 0 && (
        <Panel title="Earlier" subtitle="The source stays on disk, so re-cutting one costs no download.">
          <div className="divide-y divide-[var(--color-edge)]">
            {jobs.map((j) => (
              <button
                key={j.id}
                onClick={() => setActive(j)}
                className={`flex w-full items-center gap-3 px-1 py-2.5 text-left text-sm transition-colors hover:bg-white/[0.03] ${
                  active?.id === j.id ? 'text-cream' : 'text-cream/60'
                }`}
              >
                <span className="min-w-0 flex-1 truncate">{j.sourceTitle || j.url}</span>
                <span className="shrink-0 text-xs text-cream/35">
                  {j.candidates.filter((c) => c.file).length}/{j.count}
                </span>
                <span
                  className={`shrink-0 text-xs ${
                    j.stage === 'failed'
                      ? 'text-red-300/70'
                      : j.stage === 'ready'
                        ? 'text-emerald-300/60'
                        : 'text-cream/40'
                  }`}
                >
                  {j.stage}
                </span>
              </button>
            ))}
          </div>
        </Panel>
      )}
    </div>
  );
}
