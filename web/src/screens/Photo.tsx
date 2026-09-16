import { useCallback, useEffect, useRef, useState } from 'react';
import {
  api, mediaUrl,
  type CropFormat, type Look, type PhotoJob, type PhotoOptions, type PhotoRecipe,
} from '../api';
import { Banner, Button, Panel, Spinner } from '../ui';

/**
 * The photo tab: drop a picture, get a post.
 *
 * Every control here maps to one number in the recipe the server holds, and
 * the server re-renders the preview on each change. That round trip is the
 * whole design — the grade is a single ffmpeg graph, and reproducing any part
 * of it in canvas for a "live" preview would mean two implementations that
 * quietly disagree about what the picture looks like.
 */

/* ------------------------------------------------------------ primitives --- */

function Chip({
  active, onClick, children, title,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`rounded-lg border px-3 py-1.5 text-xs transition-colors ${
        active
          ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/10 text-cream'
          : 'border-[var(--color-edge)] text-cream/50 hover:border-cream/30 hover:text-cream/80'
      }`}
    >
      {children}
    </button>
  );
}

/**
 * A dial with an explicit auto state.
 *
 * -1 means the look decides. That is a different thing from 0, and collapsing
 * the two would mean picking a look could never change its own grain — which
 * is most of what distinguishes one look from another.
 */
function Slider({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <input
      type="range"
      min={0}
      max={100}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      // The fill is painted from this, because a styled range loses the
      // browser's own. See `.dial` in index.css.
      style={{ '--fill': `${value}%` } as React.CSSProperties}
      className="dial"
    />
  );
}

function Dial({
  label, value, resolved, onChange, hint,
}: {
  label: string;
  value: number;
  /** What this dial resolves to right now — the server's number, not a guess. */
  resolved: number;
  onChange: (n: number) => void;
  hint?: string;
}) {
  const isAuto = value < 0;
  /**
   * On auto the server's resolved number is the truth. Off auto the local one
   * is, and it has to be — `resolved` only catches up when the render returns,
   * so reading it while dragging would drag the thumb back under your finger
   * once a second.
   */
  const shown = isAuto ? resolved : value;
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-cream/50">{label}</span>
        <button
          type="button"
          onClick={() => onChange(isAuto ? resolved : -1)}
          className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums transition-colors ${
            isAuto
              ? 'text-[var(--color-amber)] hover:text-[var(--color-amber)]/70'
              : 'text-cream/70 hover:text-cream'
          }`}
          title={isAuto ? 'Set for you — click to take it over' : 'Click to hand it back'}
        >
          {isAuto ? `auto ${shown}` : shown}
        </button>
      </div>
      <Slider value={shown} onChange={onChange} />
      {hint && <p className="mt-1 text-[11px] leading-tight text-cream/35">{hint}</p>}
    </div>
  );
}

/**
 * Before and after under one wipe.
 *
 * Both halves are the same crop at the same size, so the only difference on
 * screen is the grade. A comparison against the uncropped original would make
 * every look appear to work.
 */
function Compare({
  before, after, ratio, busy,
}: {
  before: string;
  after: string;
  ratio: number;
  /** A render is queued or running, so what is on screen is one edit behind. */
  busy: boolean;
}) {
  const [split, setSplit] = useState(55);
  const frame = useRef<HTMLDivElement | null>(null);

  const track = useCallback((clientX: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box) return;
    setSplit(Math.max(0, Math.min(100, ((clientX - box.left) / box.width) * 100)));
  }, []);

  return (
    <div
      ref={frame}
      // Sized from the viewport rather than the panel: a 9:16 crop at full
      // column width is taller than the screen, which puts every control below
      // it out of reach of the picture they change.
      style={{ aspectRatio: ratio, height: 'min(62vh, 720px)' }}
      className="relative mx-auto max-w-full select-none overflow-hidden rounded-lg bg-[#0d0c0b]"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        track(e.clientX);
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && track(e.clientX)}
    >
      <img src={after} alt="Graded" className="absolute inset-0 size-full object-contain" />
      <img
        src={before}
        alt="Original"
        className="absolute inset-0 size-full object-contain"
        style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}
      />
      <div
        className="pointer-events-none absolute inset-y-0 w-px bg-cream/70"
        style={{ left: `${split}%` }}
      />
      <div
        className="pointer-events-none absolute top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-cream/70 bg-ink/70 text-[10px] text-cream/80"
        style={{ left: `${split}%` }}
      >
        ⇔
      </div>
      {/*
        The render bar. Deliberately over the picture rather than beside the
        panel title: what it is telling you is that this image is stale, and a
        spinner somewhere else is a fact about the app rather than about what
        you are looking at.
      */}
      <div
        className={`pointer-events-none absolute inset-x-0 top-0 h-0.5 overflow-hidden bg-cream/10 transition-opacity duration-150 ${
          busy ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="render-sweep h-full w-1/4 bg-[var(--color-clay)]" />
      </div>
      <span className="pointer-events-none absolute bottom-2 left-2 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-cream/50">
        before
      </span>
      <span className="pointer-events-none absolute bottom-2 right-2 rounded bg-ink/70 px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-cream/50">
        after
      </span>
    </div>
  );
}

/* ----------------------------------------------------------------- tab --- */

export function Photo() {
  const [options, setOptions] = useState<PhotoOptions | null>(null);
  const [photos, setPhotos] = useState<PhotoJob[]>([]);
  const [job, setJob] = useState<PhotoJob | null>(null);
  const [recipe, setRecipe] = useState<PhotoRecipe | null>(null);
  const [uploading, setUploading] = useState<{ done: number; total: number } | null>(null);
  const [rendering, setRendering] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const timer = useRef<number | null>(null);
  const inflight = useRef(0);
  const picker = useRef<HTMLInputElement | null>(null);
  /**
   * The recipe as of the last edit, not as of the last render.
   *
   * Two edits dispatched in the same tick both read `recipe` from the same
   * render, so the second would overwrite the first. The ref is written
   * synchronously, so it is always the newest.
   */
  const latest = useRef<PhotoRecipe | null>(null);
  /** Which photo is on screen right now, readable from inside an old closure. */
  const showing = useRef<string | null>(null);
  /**
   * Which photo the editor holds a *full* record for.
   *
   * `geometry` and `dials` are computed per request and exist only on the
   * single-job endpoint, so a job taken from the listing is not enough to edit
   * with. This tracks the difference, and `asking` stops the poll requesting
   * the same one twice.
   */
  const hydrated = useRef<string | null>(null);
  const asking = useRef<string | null>(null);
  /** The edit waiting out the debounce, and the photo it belongs to. */
  const queued = useRef<{ id: string; recipe: PhotoRecipe } | null>(null);

  const settle = useCallback(() => {
    if (inflight.current === 0 && timer.current === null) setRendering(false);
  }, []);

  const send = useCallback(
    (id: string, next: PhotoRecipe) => {
      inflight.current += 1;
      return api
        .updatePhotoRecipe(id, next)
        .then((updated) => {
          setPhotos((all) => all.map((p) => (p.id === updated.id ? updated : p)));
          // A response for a photo that is no longer open still belongs in the
          // roll above, but must not replace the editor you have moved on to.
          if (showing.current === updated.id) setJob(updated);
        })
        .catch((e: Error) => setError(e.message))
        .finally(() => {
          inflight.current -= 1;
          settle();
        });
    },
    [settle],
  );

  /**
   * Send the queued edit now instead of waiting out the debounce.
   *
   * Called on the way out of a photo. Dropping the edit instead would be the
   * easier fix for the response arriving late, and it would silently throw
   * away a dial you just moved — so the request goes, and it is the *response*
   * that is filtered by which photo is open.
   */
  const flushPending = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const pending = queued.current;
    queued.current = null;
    if (pending) void send(pending.id, pending.recipe);
  }, [send]);

  /** Abandon the queued edit. Only for a photo that is about to be deleted. */
  const dropPending = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    queued.current = null;
  }, []);

  const open = useCallback(
    async (id: string) => {
      flushPending();
      setError(null);
      showing.current = id;
      hydrated.current = null;
      asking.current = null;
      const full = await api.getPhoto(id);
      // Another photo may have been picked while this was in flight.
      if (showing.current !== id) return;
      setJob(full);
      setRecipe(full.recipe);
      latest.current = full.recipe;
      // A photo still in the queue has no measurements yet, so the poll has to
      // come back for it once it does.
      if (full.stage === 'ready') hydrated.current = id;
      settle();
    },
    [flushPending, settle],
  );

  useEffect(() => {
    void api.photoOptions().then(setOptions).catch((e: Error) => setError(e.message));
    void api
      .listPhotos()
      .then(({ photos: list }) => {
        setPhotos(list);
        if (list[0]) void open(list[0].id);
      })
      .catch((e: Error) => setError(e.message));
  }, [open]);

  /**
   * Watch the analysis queue.
   *
   * The upload returns before any photo has been measured, so the roll fills
   * with placeholders that have to be replaced as each one finishes. Polling
   * rather than the SSE stream: there is one shared queue and no per-photo
   * progress inside a render, so one list request answers for all of them,
   * where a stream would mean one connection per photo to carry two events.
   */
  const waiting = photos.some((p) => p.stage === 'queued' || p.stage === 'analysing');

  useEffect(() => {
    if (!waiting) return;
    const poll = window.setInterval(() => {
      void api
        .listPhotos()
        .then(({ photos: list }) => {
          setPhotos(list);

          // Fill in the editor once the photo it is showing has been measured.
          // Re-fetched rather than taken from this listing: the list is the
          // stored record, and `geometry` and `dials` are computed per request
          // on the single-job endpoint only. Adopting a list entry here would
          // leave the crop ratio and every dial reading zero.
          const shown = list.find((p) => p.id === showing.current);
          if (shown?.stage === 'ready' && hydrated.current !== shown.id && asking.current !== shown.id) {
            asking.current = shown.id;
            void api
              .getPhoto(shown.id)
              .then((full) => {
                if (showing.current !== full.id) return;
                setJob(full);
                setRecipe(full.recipe);
                latest.current = full.recipe;
                hydrated.current = full.id;
              })
              .catch(() => undefined)
              .finally(() => {
                asking.current = null;
              });
          }
        })
        .catch(() => undefined);
    }, 1200);
    return () => window.clearInterval(poll);
  }, [waiting]);

  /**
   * Send the files, in batches.
   *
   * One request per batch rather than one for everything: a limit tripping
   * inside multer aborts the request stream, and a browser that sees the
   * connection drop before the response reports it as an unexplained failure
   * rather than as the error the server actually sent. Small batches keep
   * every request well inside the limits, and they mean a selection of forty
   * starts appearing after the first few rather than after all forty.
   */
  const upload = async (files: FileList | File[]) => {
    const list = Array.from(files).filter(
      (f) => /^image\//.test(f.type) || /\.(hei[cf]|jpe?g|png|webp|avif|dng|tiff?)$/i.test(f.name),
    );
    if (list.length === 0) {
      setError('None of those look like images.');
      return;
    }

    setError(null);
    setUploading({ done: 0, total: list.length });

    const size = options?.perRequest ?? 12;
    const problems: string[] = [];
    let opened = false;

    try {
      for (let at = 0; at < list.length; at += size) {
        const batch = list.slice(at, at + size);
        const result = await api.uploadPhotos(batch);

        setPhotos((current) => [...result.photos, ...current]);
        problems.push(...result.failed.map((f) => `${f.name}: ${f.error}`));

        // Open the first photo of the first batch, so there is something to
        // look at while the rest are still being measured.
        const first = result.photos[0];
        if (!opened && first) {
          opened = true;
          flushPending();
          showing.current = first.id;
          // Not hydrated: it has only just been queued and has no measurements.
          hydrated.current = null;
          asking.current = null;
          setJob(first);
          setRecipe(first.recipe);
          latest.current = first.recipe;
        }
        setUploading({ done: Math.min(at + size, list.length), total: list.length });
      }
    } catch (e) {
      problems.push((e as Error).message);
    } finally {
      setUploading(null);
      if (problems.length > 0) setError(problems.join(' · '));
    }
  };

  /**
   * Push a recipe change.
   *
   * The dials move locally and the render is debounced behind them, so dragging
   * a slider queues one render rather than forty. The response deliberately
   * does not overwrite `recipe`: by the time it lands you may have moved on,
   * and adopting the server's copy would drag the control backwards under
   * your finger.
   */
  const change = (patch: Partial<PhotoRecipe>) => {
    const id = job?.id;
    const base = latest.current ?? recipe;
    if (!id || !base) return;

    const next = { ...base, ...patch };
    latest.current = next;
    setRecipe(next);
    queued.current = { id, recipe: next };

    // Set immediately, not when the request goes out: from the moment you move
    // a dial the picture on screen is out of date, and 320ms of silence before
    // any acknowledgement is exactly the window that reads as a dead control.
    setRendering(true);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flushPending, 320);
  };

  const runExport = async (formats: CropFormat[]) => {
    if (!job) return;
    setExporting(true);
    setError(null);
    try {
      const updated = await api.exportPhoto(job.id, formats);
      if (showing.current === updated.id) setJob(updated);
      setPhotos((all) => all.map((p) => (p.id === updated.id ? updated : p)));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setExporting(false);
    }
  };

  const retry = async (id: string) => {
    setError(null);
    try {
      const job = await api.reanalysePhoto(id);
      setPhotos((all) => all.map((p) => (p.id === job.id ? job : p)));
      if (showing.current === job.id) setJob(job);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const remove = async (id: string) => {
    // Before the delete, so a queued render cannot fire against a job that is
    // about to stop existing and surface a 404 as an error banner.
    if (job?.id === id) dropPending();
    await api.deletePhoto(id);
    const left = photos.filter((p) => p.id !== id);
    setPhotos(left);
    if (job?.id === id) {
      setJob(null);
      setRecipe(null);
      latest.current = null;
      showing.current = null;
      hydrated.current = null;
      asking.current = null;
      setRendering(false);
      if (left[0]) void open(left[0].id);
    }
  };

  const look: Look | undefined = options?.looks.find((l) => l.id === recipe?.lookId);
  const stamp = job?.updatedAt ?? '';

  return (
    <div className="space-y-6">
      {error && <Banner kind="error">{error}</Banner>}

      {waiting && (
        <Banner kind="info">
          <span className="flex items-center gap-2">
            <Spinner />
            Measuring {photos.filter((p) => p.stage === 'queued' || p.stage === 'analysing').length}{' '}
            photo(s). They appear as each one finishes — you can start editing the ones that have.
          </span>
        </Banner>
      )}

      {options && !options.segmentation && (
        <Banner kind="warn">
          Segmentation isn't installed, so there's no subject matte: crops centre on the frame and
          background blur is off. Everything else works. Run <code>npm run doctor</code> for setup.
        </Banner>
      )}

      {/* ------------------------------------------------------------ drop --- */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload(e.dataTransfer.files);
        }}
        onClick={() => picker.current?.click()}
        className={`cursor-pointer rounded-xl border-2 border-dashed px-6 text-center transition-colors ${
          photos.length === 0 ? 'py-16' : 'py-6'
        } ${
          dragging
            ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/5'
            : 'border-[var(--color-edge)] hover:border-cream/25'
        }`}
      >
        <input
          ref={picker}
          type="file"
          multiple
          accept="image/*,.heic,.heif"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files);
            e.target.value = '';
          }}
        />
        {uploading ? (
          <p className="flex items-center justify-center gap-2 text-sm text-cream/60">
            <Spinner /> Sending {uploading.done} of {uploading.total}…
          </p>
        ) : (
          <>
            <p className="text-sm text-cream/70">Drop photos here, or click to choose</p>
            <p className="mt-1 text-xs text-cream/35">
              JPEG, PNG, WebP or HEIC. Nothing leaves this machine.
            </p>
          </>
        )}
      </div>

      {photos.length === 0 ? null : (
        <div className="grid gap-6 lg:grid-cols-[200px_1fr]">
          {/* --------------------------------------------------------- roll --- */}
          <div className="space-y-2 lg:max-h-[80vh] lg:overflow-y-auto lg:pr-1">
            {photos.map((p) => (
              <div key={p.id} className="group relative">
                <button
                  onClick={() => void open(p.id)}
                  className={`block w-full overflow-hidden rounded-lg border text-left transition-colors ${
                    job?.id === p.id
                      ? 'border-[var(--color-clay)]'
                      : 'border-[var(--color-edge)] hover:border-cream/30'
                  }`}
                >
                  {p.preview ? (
                    <img
                      src={`${mediaUrl(p.id, p.preview)}?v=${p.updatedAt}`}
                      alt={p.name}
                      className="aspect-[4/5] w-full object-cover"
                    />
                  ) : (
                    <div className="grid aspect-[4/5] w-full place-items-center gap-2 text-[11px] text-cream/30">
                      {p.stage === 'failed' ? (
                        <span className="text-red-300/70">failed</span>
                      ) : (
                        <>
                          <Spinner />
                          <span>{p.stage === 'queued' ? 'queued' : 'analysing'}</span>
                        </>
                      )}
                    </div>
                  )}
                  <div className="truncate px-2 py-1.5 text-[11px] leading-tight text-cream/60">
                    {p.name}
                  </div>
                </button>
                <button
                  onClick={() => void remove(p.id)}
                  title="Delete"
                  className="absolute right-1.5 top-1.5 hidden size-6 place-items-center rounded bg-ink/80 text-xs text-red-300/80 hover:bg-red-900/60 group-hover:grid"
                >
                  ×
                </button>
              </div>
            ))}
          </div>

          {/* ------------------------------------------------------ editor --- */}
          {!job || !recipe || !options ? (
            <Panel>
              <p className="text-sm text-cream/50">Pick a photo.</p>
            </Panel>
          ) : job.stage === 'failed' ? (
            <Panel title={job.name} subtitle="This one could not be read.">
              <Banner kind="error">{job.error}</Banner>
              <div className="mt-4 flex gap-2">
                <Button onClick={() => void retry(job.id)}>Try again</Button>
                <Button variant="danger" onClick={() => void remove(job.id)}>
                  Remove
                </Button>
              </div>
            </Panel>
          ) : job.stage === 'queued' || job.stage === 'analysing' || !job.stats ? (
            <Panel title={job.name} subtitle="Measuring exposure, colour and the subject.">
              <div className="flex h-48 flex-col items-center justify-center gap-3 text-sm text-cream/45">
                <Spinner />
                <span>
                  {job.stage === 'queued' ? 'Queued behind the others' : 'Analysing this one'}
                </span>
              </div>
            </Panel>
          ) : (
            <div className="space-y-5">
              <Panel
                title={job.name}
                subtitle={
                  job.stats
                    ? [
                        `${job.stats.width}×${job.stats.height} in`,
                        // Absent on the response to an upload, which returns the
                        // job before anyone has asked for a crop.
                        job.geometry && `${job.geometry.out.w}×${job.geometry.out.h} out`,
                      ]
                        .filter(Boolean)
                        .join(' · ')
                    : undefined
                }
                actions={rendering ? <Spinner /> : undefined}
              >
                {job.preview && job.before ? (
                  <Compare
                    before={`${mediaUrl(job.id, job.before)}?v=${job.beforeKey}`}
                    after={`${mediaUrl(job.id, job.preview)}?v=${stamp}`}
                    ratio={job.geometry ? job.geometry.out.w / job.geometry.out.h : 0.8}
                    busy={rendering}
                  />
                ) : (
                  <div className="grid h-64 place-items-center text-sm text-cream/40">
                    <Spinner />
                  </div>
                )}

                {job.correction && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {job.correction.notes.map((note) => (
                      <span
                        key={note}
                        className="rounded border border-[var(--color-edge)] px-2 py-1 text-[11px] text-cream/50"
                      >
                        {note}
                      </span>
                    ))}
                  </div>
                )}
              </Panel>

              <Panel title="Look" subtitle={look?.blurb}>
                <div className="flex flex-wrap gap-2">
                  {options.looks.map((l) => (
                    <Chip
                      key={l.id}
                      active={recipe.lookId === l.id}
                      onClick={() => change({ lookId: l.id })}
                      title={l.blurb}
                    >
                      {l.name}
                    </Chip>
                  ))}
                </div>

                <div className="mt-5 grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="mb-1.5 flex items-baseline justify-between">
                      <span className="text-xs font-medium uppercase tracking-wider text-cream/50">
                        Strength
                      </span>
                      <span className="text-[11px] tabular-nums text-cream/70">
                        {recipe.strength}
                      </span>
                    </div>
                    <Slider value={recipe.strength} onChange={(n) => change({ strength: n })} />
                    <p className="mt-1 text-[11px] leading-tight text-cream/35">
                      Colour only. 60-70 is where a grade stops being noticeable as one.
                    </p>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cream/50">
                      Corrections
                    </span>
                    <Chip
                      active={recipe.autoCorrect}
                      onClick={() => change({ autoCorrect: !recipe.autoCorrect })}
                    >
                      {recipe.autoCorrect ? 'Auto levels on' : 'Auto levels off'}
                    </Chip>
                    <p className="mt-1.5 text-[11px] leading-tight text-cream/35">
                      Measured white balance, black point and exposure — applied before the look.
                    </p>
                  </div>
                </div>

                {options.luts.length > 0 && (
                  <div className="mt-5">
                    <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-cream/50">
                      LUT
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <Chip active={!recipe.lut} onClick={() => change({ lut: null })}>
                        None
                      </Chip>
                      {options.luts.map((name) => (
                        <Chip
                          key={name}
                          active={recipe.lut === name}
                          onClick={() => change({ lut: name })}
                        >
                          {name.replace(/\.cube$/i, '')}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
              </Panel>

              <Panel
                title="Frame"
                subtitle={
                  job.stats?.focal && recipe.framing === 'auto'
                    ? 'Cropped around the subject the matte found'
                    : 'Cropped from the centre'
                }
              >
                <div className="flex flex-wrap gap-2">
                  {options.formats.map((f) => (
                    <Chip
                      key={f.id}
                      active={recipe.crop === f.id}
                      onClick={() => change({ crop: f.id })}
                    >
                      {f.label}
                    </Chip>
                  ))}
                  <span className="mx-1 w-px bg-[var(--color-edge)]" />
                  <Chip
                    active={recipe.framing === 'auto'}
                    onClick={() => change({ framing: 'auto' })}
                    title="Centre the crop on the subject"
                  >
                    Smart
                  </Chip>
                  <Chip
                    active={recipe.framing === 'center'}
                    onClick={() => change({ framing: 'center' })}
                    title="Centre the crop on the frame"
                  >
                    Centred
                  </Chip>
                </div>
              </Panel>

              <Panel title="Finish" subtitle="Dials on auto follow the look. Move one to take it over.">
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <Dial
                    label="Sharpen"
                    value={recipe.sharpen}
                    resolved={job.dials?.sharpen ?? 0}
                    onChange={(n) => change({ sharpen: n })}
                    hint="Luma only, at output size. Auto is held back on a soft photo."
                  />
                  <Dial
                    label="Denoise"
                    value={recipe.denoise}
                    resolved={job.dials?.denoise ?? 0}
                    onChange={(n) => change({ denoise: n })}
                    hint="Auto tracks the noise measured in the shadows"
                  />
                  <Dial
                    label="Skin"
                    value={recipe.skinSmooth}
                    resolved={job.dials?.skinSmooth ?? 0}
                    onChange={(n) => change({ skinSmooth: n })}
                    hint={
                      job.stats && job.stats.skin > 0.02
                        ? 'Edge-preserving, masked to skin tones'
                        : 'No skin tones found — no effect'
                    }
                  />
                  <Dial
                    label="Subject pop"
                    value={recipe.subjectPop}
                    resolved={job.dials?.subjectPop ?? 0}
                    onChange={(n) => change({ subjectPop: n })}
                    hint={
                      job.stats?.subject
                        ? `Blurs behind the ${Math.round(job.stats.subject * 100)}% the matte found`
                        : 'Needs a subject matte — none here'
                    }
                  />
                  <Dial
                    label="Vignette"
                    value={recipe.vignette}
                    resolved={job.dials?.vignette ?? 0}
                    onChange={(n) => change({ vignette: n })}
                  />
                  <Dial
                    label="Grain"
                    value={recipe.grain}
                    resolved={job.dials?.grain ?? 0}
                    onChange={(n) => change({ grain: n })}
                    hint="Hides Instagram's recompression"
                  />
                </div>
              </Panel>

              <Panel
                title="Export"
                subtitle="1080 wide, sRGB, metadata stripped — including where it was taken."
                actions={
                  <>
                    <Button
                      variant="primary"
                      disabled={exporting}
                      onClick={() => void runExport([recipe.crop])}
                    >
                      {exporting ? 'Rendering…' : `Export ${recipe.crop}`}
                    </Button>
                    <Button
                      disabled={exporting}
                      onClick={() => void runExport(['portrait', 'square', 'story'])}
                    >
                      All three
                    </Button>
                  </>
                }
              >
                {job.exports.length === 0 ? (
                  <p className="text-sm text-cream/40">Nothing exported yet.</p>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-3">
                    {job.exports.map((e) => (
                      <a
                        key={e.file}
                        href={`${mediaUrl(job.id, e.file)}?v=${stamp}`}
                        download={`${job.name.replace(/\.[^.]+$/, '')}-${e.format}.jpg`}
                        className="overflow-hidden rounded-lg border border-[var(--color-edge)] transition-colors hover:border-cream/30"
                      >
                        <img
                          src={`${mediaUrl(job.id, e.file)}?v=${stamp}`}
                          alt={e.format}
                          className="aspect-square w-full object-cover"
                        />
                        <div className="px-2 py-1.5 text-[11px] leading-tight text-cream/55">
                          {e.width}×{e.height} · {(e.bytes / 1024).toFixed(0)}KB
                          <span className="block text-cream/35">click to save</span>
                        </div>
                      </a>
                    ))}
                  </div>
                )}
              </Panel>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
