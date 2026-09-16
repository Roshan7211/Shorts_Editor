import { useCallback, useEffect, useRef, useState } from 'react';
import {
  api,
  type EditEffectKind, type EditFont, type EditOptions, type EditProject,
} from '../api';
import { Banner, Button, Field, Input, Panel, Spinner } from '../ui';
import { MusicPicker } from './editor/MusicPicker';
import {
  drawFrame, outputDuration, rateAt, segments, toSource, toTimeline,
} from './editor/preview';

/**
 * Manual clip editor with a live preview.
 *
 * The preview composites on a canvas at playback speed rather than waiting on a
 * server render, because timing is the thing you cannot judge from a still: a
 * punch landing a beat late or a caption a word early only shows up in motion.
 * The canvas is an approximation of the ffmpeg graph; the render is the truth,
 * and the two are reconciled by rendering before anything ships.
 */

const clock = (s: number) => {
  const m = Math.floor(Math.max(0, s) / 60);
  const r = Math.max(0, s) % 60;
  return `${m}:${r.toFixed(1).padStart(4, '0')}`;
};

const uid = () => Math.random().toString(36).slice(2, 9);

const selectClass =
  'w-full rounded-lg border border-[var(--color-edge)] bg-[#131210] px-3 py-2 text-sm text-cream ' +
  'focus:border-[var(--color-clay)] focus:outline-none';

/** The renderer burns these faces in; the canvas loads the same files. */
const FONT_FILES: Record<EditFont, [string, string]> = {
  poppins: ['EditPoppins', 'Poppins-Bold.ttf'],
  montserrat: ['EditMontserrat', 'Montserrat-ExtraBold.ttf'],
  anton: ['EditAnton', 'Anton-Regular.ttf'],
  bebas: ['EditBebas', 'BebasNeue-Regular.ttf'],
  playfair: ['EditPlayfair', 'PlayfairDisplay-Bold.ttf'],
  devanagari: ['EditDevanagari', 'NotoSansDevanagari-Static-Bold.ttf'],
};

/** Real italic cuts, loaded separately: canvas would otherwise fake the slant. */
const ITALIC_FACES: [string, string][] = [
  ['EditPoppinsItalic', 'Poppins-BoldItalic.ttf'],
  ['EditMontserratItalic', 'Montserrat-ExtraBoldItalic.ttf'],
  ['EditPlayfairItalic', 'PlayfairDisplay-BoldItalic.ttf'],
];

function Slider({
  label, value, min, max, step = 0.01, onChange, format,
}: {
  label: string; value: number; min: number; max: number; step?: number;
  onChange: (n: number) => void; format?: (n: number) => string;
}) {
  return (
    <label className="block">
      <span className="mb-1 flex items-center justify-between text-xs text-cream/50">
        <span className="uppercase tracking-wider">{label}</span>
        <span className="tabular-nums text-cream/70">{format ? format(value) : value.toFixed(2)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[var(--color-clay)]" />
    </label>
  );
}

function Section({ title, children, actions }: {
  title: string; children: React.ReactNode; actions?: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-[var(--color-edge)] bg-[#131210] p-3.5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-cream/60">{title}</h3>
        {actions}
      </div>
      {children}
    </div>
  );
}

export function Editor() {
  const [options, setOptions] = useState<EditOptions | null>(null);
  const [projects, setProjects] = useState<EditProject[]>([]);
  const [project, setProject] = useState<EditProject | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [now, setNow] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState<string | null>(null);
  const [stickerPrompt, setStickerPrompt] = useState('');

  const video = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const music = useRef<HTMLAudioElement | null>(null);
  const images = useRef(new Map<string, HTMLImageElement>());
  const overlayVideos = useRef(new Map<string, HTMLVideoElement>());
  const firedSfx = useRef(new Set<string>());
  const raf = useRef<number | null>(null);
  const live = useRef<{ project: EditProject | null; playing: boolean }>({ project: null, playing: false });
  live.current = { project, playing };

  const refresh = useCallback(async () => {
    setProjects(await api.listEdits().catch(() => []));
  }, []);

  useEffect(() => {
    void api.editOptions().then(setOptions).catch(() => setOptions(null));
    void refresh();
    // The canvas draws captions itself, so it needs the real font files rather
    // than whatever the browser would substitute.
    for (const [family, file] of [...Object.values(FONT_FILES), ...ITALIC_FACES]) {
      const face = new FontFace(family, `url(/media/_fonts/${file})`);
      void face.load().then((f) => document.fonts.add(f)).catch(() => {});
    }
  }, [refresh]);

  /* ---------------------------------------------------------- preview --- */

  useEffect(() => {
    const loop = () => {
      raf.current = requestAnimationFrame(loop);
      const p = live.current.project;
      const c = canvas.current;
      const v = video.current;
      if (!p || !c || !v) return;
      const ctx = c.getContext('2d');
      if (!ctx) return;

      const segs = segments(p);
      const total = outputDuration(segs);
      const t = toTimeline(Math.max(0, v.currentTime - p.trimStart), segs);

      if (live.current.playing) {
        setNow(t);
        // Speed ranges are applied to the element, so the picture and its own
        // audio slow together without a second clock to keep in sync.
        const want = rateAt(t, segs);
        if (Math.abs(v.playbackRate - want) > 0.01) v.playbackRate = want;
        if (v.currentTime >= p.trimEnd || t >= total) stop();
        fireSfx(p, t);
      }
      drawFrame({
        ctx, video: v, project: p, t,
        images: images.current, overlayVideos: overlayVideos.current,
      });
    };
    raf.current = requestAnimationFrame(loop);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, []);

  /** Effect and overlay sounds, each fired once per pass of the playhead. */
  const fireSfx = (p: EditProject, t: number) => {
    if (!p.muteEffects) {
      for (const e of p.effects) {
        const key = `e${e.id}`;
        if (t >= e.at && t < e.at + 0.25 && !firedSfx.current.has(key)) {
          firedSfx.current.add(key);
          const file = e.kind === 'punch' || e.kind === 'flash' ? 'impact.wav'
            : e.kind === 'shake' ? 'boom.wav'
            : e.kind === 'glitch' ? 'scratch.wav' : 'whoosh.wav';
          const a = new Audio(`/media/_sfx/${file}`);
          a.volume = 0.7;
          void a.play().catch(() => {});
        }
        if (t < e.at) firedSfx.current.delete(`e${e.id}`);
      }
    }
    if (!p.muteOverlays) {
      for (const o of p.overlays) {
        if (!o.sound || o.muted || o.kind !== 'video') continue;
        const el = overlayVideos.current.get(o.id);
        if (!el) continue;
        if (t >= o.at && t <= o.at + o.duration) {
          el.muted = false;
          if (el.paused) { el.currentTime = Math.max(0, t - o.at); void el.play().catch(() => {}); }
        } else if (!el.paused) el.pause();
      }
    }
  };

  const play = () => {
    const p = project;
    const v = video.current;
    if (!p || !v) return;
    firedSfx.current.clear();
    const segs = segments(p);
    v.currentTime = p.trimStart + toSource(now, segs);
    v.volume = Math.min(1, p.music.sourceVolume);
    void v.play();
    const m = music.current;
    if (m && p.music.file) {
      m.currentTime = p.music.offset + now;
      m.volume = Math.min(1, p.music.volume);
      void m.play().catch(() => {});
    }
    setPlaying(true);
  };

  const stop = () => {
    video.current?.pause();
    music.current?.pause();
    for (const el of overlayVideos.current.values()) el.pause();
    setPlaying(false);
  };

  const seek = (t: number) => {
    const p = project;
    if (!p || !video.current) return;
    stop();
    setNow(t);
    firedSfx.current.clear();
    video.current.currentTime = p.trimStart + toSource(t, segments(p));
  };

  /* ---- keep overlay media elements in step with the document ---------- */
  useEffect(() => {
    if (!project) return;
    for (const o of project.overlays) {
      if (o.kind === 'image') {
        if (!images.current.has(o.asset)) {
          const img = new Image();
          img.src = o.asset.startsWith('meme:')
            ? `/media/_memes/${o.asset.slice(5)}`
            : o.asset.startsWith('sticker:')
              ? `/media/_stickers/${o.asset.slice(8)}`
              : `/media/_emoji/${o.asset}`;
          images.current.set(o.asset, img);
        }
      } else if (!overlayVideos.current.has(o.id)) {
        const el = document.createElement('video');
        el.src = `/media/_memes/${o.asset.replace(/^meme:/, '')}`;
        el.muted = true;
        el.preload = 'auto';
        el.loop = false;
        overlayVideos.current.set(o.id, el);
      }
    }
  }, [project?.overlays]);

  const save = async (patch: Partial<EditProject>) => {
    if (!project) return;
    setProject({ ...project, ...patch } as EditProject);
    try {
      setProject(await api.updateEdit(project.id, patch));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const openFile = async (file: File) => {
    setBusy('Uploading…'); setError(null);
    try {
      setProject(await api.createEdit(file));
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally { setBusy(null); }
  };

  const render = async () => {
    if (!project) return;
    stop();
    setBusy('Rendering…'); setError(null);
    try {
      setProject(await api.renderEdit(project.id, false));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally { setBusy(null); }
  };

  const autoCaption = async () => {
    if (!project) return;
    setBusy('Reading word timings…'); setError(null);
    try {
      setProject(await api.autoCaption(project.id, 3));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally { setBusy(null); }
  };

  /* ------------------------------------------------------------ picker -- */

  if (!project) {
    return (
      <div className="space-y-6">
        <Panel title="Clip Editor"
          subtitle="Drop a clip in and edit it live — trim, captions, effects, slow motion, music, stickers.">
          {error && <div className="mb-4"><Banner kind="error">{error}</Banner></div>}
          <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-edge)] px-6 py-12 text-center transition-colors hover:border-cream/30">
            <span className="text-sm text-cream/70">{busy ?? 'Choose a video file'}</span>
            <span className="text-xs text-cream/35">or send one over from the Clipping tab</span>
            <input type="file" accept="video/*" className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void openFile(f); }} />
          </label>
        </Panel>

        {projects.length > 0 && (
          <Panel title="Projects">
            <div className="divide-y divide-[var(--color-edge)]">
              {projects.map((p) => (
                <div key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                  <button onClick={() => void api.getEdit(p.id).then(setProject)}
                    className="min-w-0 flex-1 truncate text-left text-cream/75 hover:text-cream">
                    {p.name}
                  </button>
                  <span className="shrink-0 text-xs text-cream/35">{clock(p.trimEnd - p.trimStart)}</span>
                  <Button variant="danger" onClick={async () => {
                    await api.deleteEdit(p.id).catch(() => {}); await refresh();
                  }}>Delete</Button>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    );
  }

  /* ------------------------------------------------------------ editor -- */

  const segs = segments(project);
  const total = outputDuration(segs);
  const span = project.trimEnd - project.trimStart;
  const patchItem = <T extends { id: string }>(list: T[], id: string, change: Partial<T>) =>
    list.map((i) => (i.id === id ? { ...i, ...change } : i));

  const addOverlay = (asset: string, kind: 'image' | 'video') =>
    void save({
      overlays: [...project.overlays, {
        id: uid(), asset, kind, at: now, duration: kind === 'video' ? 2.5 : 1.4,
        x: 0.5, y: 0.35, scale: 0.28, sound: kind === 'video', muted: false, animate: true,
      }],
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" onClick={() => { stop(); setProject(null); }}>← Projects</Button>
        <h2 className="text-lg font-semibold">{project.name}</h2>
        <span className="text-xs text-cream/40">
          {project.sourceWidth}×{project.sourceHeight} · {clock(total)} out
        </span>
        <span className="ml-auto flex items-center gap-2">
          {busy && <span className="flex items-center gap-2 text-sm text-cream/60"><Spinner />{busy}</span>}
          <Button variant="primary" onClick={render} disabled={!!busy}>Render</Button>
        </span>
      </div>

      {error && <Banner kind="error">{error}</Banner>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <div className="space-y-3">
          {/* The source drives the canvas and supplies its own audio; it is
              never shown directly, because the canvas is the composite. */}
          <video ref={video} src={project.sourceUrl} className="hidden" preload="auto"
            crossOrigin="anonymous" />
          <audio ref={music} preload="auto"
            src={project.music.file ? `/media/_music/${encodeURIComponent(project.music.file)}` : undefined} />

          {/* Captions and stickers are dragged on the picture itself. Sliders
              are exact but you cannot see where a caption sits relative to a
              face while looking at a number. */}
          <canvas ref={canvas}
            width={project.output.width / 2}
            height={project.output.height / 2}
            className="w-full cursor-move rounded-lg bg-black"
            style={{ aspectRatio: `${project.output.width} / ${project.output.height}` }}
            onMouseDown={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const at = (cx: number, cy: number) => ({
                x: Math.max(0, Math.min(1, (cx - box.left) / box.width)),
                y: Math.max(0, Math.min(1, (cy - box.top) / box.height)),
              });
              const p0 = at(e.clientX, e.clientY);

              // Only things actually on screen at the playhead can be grabbed,
              // so a caption three seconds away never steals the drag.
              const liveOverlays = project.overlays.filter(
                (o) => now >= o.at && now <= o.at + Math.max(0.2, o.duration));
              const liveCaptions = project.captions.filter(
                (c) => now >= c.start && now <= c.end);

              type Hit = { kind: 'overlay' | 'caption'; id: string; d: number };
              const hits: Hit[] = [
                // Stickers are drawn above captions, so they win a tie.
                ...liveOverlays.map((o) => ({
                  kind: 'overlay' as const, id: o.id,
                  d: Math.hypot(o.x - p0.x, o.y - p0.y) - 0.02,
                })),
                ...liveCaptions.map((c) => ({
                  kind: 'caption' as const, id: c.id,
                  d: Math.hypot(c.x - p0.x, (c.y ?? project.captionStyle.y) - p0.y),
                })),
              ].filter((h) => h.d < 0.28).sort((a, b) => a.d - b.d);

              const hit = hits[0];
              if (!hit) return;
              setDragging(hit.id);
              stop();

              let latest = p0;
              const move = (ev: MouseEvent) => {
                latest = at(ev.clientX, ev.clientY);
                // Local state only while the pointer is down: a PATCH per
                // mousemove would be dozens of writes for one gesture.
                setProject((prev) => {
                  if (!prev) return prev;
                  return hit.kind === 'overlay'
                    ? { ...prev, overlays: prev.overlays.map((o) =>
                        o.id === hit.id ? { ...o, x: latest.x, y: latest.y } : o) }
                    : { ...prev, captions: prev.captions.map((c) =>
                        c.id === hit.id ? { ...c, x: latest.x, y: latest.y } : c) };
                });
              };
              const up = () => {
                window.removeEventListener('mousemove', move);
                window.removeEventListener('mouseup', up);
                setDragging(null);
                void save(hit.kind === 'overlay'
                  ? { overlays: project.overlays.map((o) =>
                      o.id === hit.id ? { ...o, x: latest.x, y: latest.y } : o) }
                  : { captions: project.captions.map((c) =>
                      c.id === hit.id ? { ...c, x: latest.x, y: latest.y } : c) });
              };
              window.addEventListener('mousemove', move);
              window.addEventListener('mouseup', up);
            }} />
          <p className="text-xs text-cream/35">
            {dragging
              ? 'Dragging — release to place it.'
              : 'Drag a caption or sticker on the picture to move it. Only what is on screen right now can be grabbed.'}
          </p>

          <div className="flex items-center gap-2">
            <Button variant="primary" onClick={playing ? stop : play}>
              {playing ? 'Pause' : 'Play'}
            </Button>
            <span className="tabular-nums text-xs text-cream/50">{clock(now)} / {clock(total)}</span>
            <label className="ml-auto flex items-center gap-1.5 text-xs text-cream/55">
              <input type="checkbox" checked={project.muteEffects}
                onChange={(e) => void save({ muteEffects: e.target.checked })}
                className="accent-[var(--color-clay)]" />
              mute effects
            </label>
            <label className="flex items-center gap-1.5 text-xs text-cream/55">
              <input type="checkbox" checked={project.muteOverlays}
                onChange={(e) => void save({ muteOverlays: e.target.checked })}
                className="accent-[var(--color-clay)]" />
              mute memes
            </label>
          </div>

          <input type="range" min={0} max={Math.max(0.1, total)} step={0.02}
            value={Math.min(now, total)} onChange={(e) => seek(Number(e.target.value))}
            className="w-full accent-[var(--color-clay)]" />

          <div className="relative h-7 rounded bg-[#0f0e0c]">
            {project.speeds.map((s) => (
              <span key={s.id} title={`${s.rate}×`} className="absolute top-1 h-2 rounded bg-sky-400/70"
                style={{ left: `${(toTimeline(s.start, segs) / Math.max(0.1, total)) * 100}%`,
                         width: `${Math.max(0.8, ((s.end - s.start) / s.rate / Math.max(0.1, total)) * 100)}%` }} />
            ))}
            {project.captions.map((c) => (
              <span key={c.id} title={c.text} className="absolute top-4 h-2 rounded bg-emerald-400/70"
                style={{ left: `${(c.start / Math.max(0.1, total)) * 100}%`,
                         width: `${Math.max(0.6, ((c.end - c.start) / Math.max(0.1, total)) * 100)}%` }} />
            ))}
            {project.effects.map((e) => (
              <span key={e.id} title={e.kind} className="absolute top-0.5 h-3 w-0.5 bg-[var(--color-clay)]"
                style={{ left: `${(e.at / Math.max(0.1, total)) * 100}%` }} />
            ))}
            {project.overlays.map((o) => (
              <span key={o.id} title={o.asset} className="absolute bottom-0.5 h-2 rounded bg-amber-400/70"
                style={{ left: `${(o.at / Math.max(0.1, total)) * 100}%`,
                         width: `${Math.max(0.6, (o.duration / Math.max(0.1, total)) * 100)}%` }} />
            ))}
            <span className="absolute inset-y-0 w-px bg-cream"
              style={{ left: `${(now / Math.max(0.1, total)) * 100}%` }} />
          </div>

          {project.renderedUrl && (
            <div className="flex gap-2">
              <a href={project.renderedUrl} target="_blank" rel="noreferrer"
                className="flex-1 rounded-lg border border-[var(--color-edge)] px-3 py-2 text-center text-sm text-cream/70 hover:text-cream">
                Open render
              </a>
              <a href={project.renderedUrl}
                download={`${project.name.replace(/[^\w-]+/g, '-')}.mp4`}
                className="flex-1 rounded-lg bg-[var(--color-clay)] px-3 py-2 text-center text-sm font-semibold text-white hover:bg-[#f05f49]">
                Download
              </a>
            </div>
          )}
        </div>

        <div className="space-y-3">
          <Section title="Trim">
            {/* Handles over a filmstrip: you can see where a shot changes and
                drop the edit there, instead of scrubbing to find it. */}
            <div
              className="relative h-16 w-full cursor-ew-resize overflow-hidden rounded-lg border border-[var(--color-edge)] bg-[#0f0e0c] select-none"
              onMouseDown={(e) => {
                const box = e.currentTarget.getBoundingClientRect();
                const at = (clientX: number) =>
                  Math.max(0, Math.min(1, (clientX - box.left) / box.width)) * project.sourceDuration;
                const t0 = at(e.clientX);
                // Grab whichever handle is nearer, so there is nothing to aim at.
                const grabStart =
                  Math.abs(t0 - project.trimStart) <= Math.abs(t0 - project.trimEnd);
                const apply = (clientX: number) => {
                  const t = at(clientX);
                  if (grabStart) void save({ trimStart: Math.min(t, project.trimEnd - 0.2) });
                  else void save({ trimEnd: Math.max(t, project.trimStart + 0.2) });
                };
                apply(e.clientX);
                const move = (ev: MouseEvent) => apply(ev.clientX);
                const up = () => {
                  window.removeEventListener('mousemove', move);
                  window.removeEventListener('mouseup', up);
                };
                window.addEventListener('mousemove', move);
                window.addEventListener('mouseup', up);
              }}
            >
              <img src={`/api/edits/${project.id}/filmstrip`} alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-70" />
              <div className="pointer-events-none absolute inset-y-0 left-0 bg-black/70"
                style={{ width: `${(project.trimStart / project.sourceDuration) * 100}%` }} />
              <div className="pointer-events-none absolute inset-y-0 right-0 bg-black/70"
                style={{ width: `${(1 - project.trimEnd / project.sourceDuration) * 100}%` }} />
              <div className="pointer-events-none absolute inset-y-0 w-1 bg-[var(--color-clay)]"
                style={{ left: `calc(${(project.trimStart / project.sourceDuration) * 100}% - 2px)` }} />
              <div className="pointer-events-none absolute inset-y-0 w-1 bg-[var(--color-clay)]"
                style={{ left: `calc(${(project.trimEnd / project.sourceDuration) * 100}% - 2px)` }} />
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-cream/45">
              <span>in {clock(project.trimStart)}</span>
              <span className="text-cream/70">{clock(span)} kept</span>
              <span>out {clock(project.trimEnd)}</span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Slider label="Start" value={project.trimStart} min={0}
                max={Math.max(0.2, project.sourceDuration - 0.2)} step={0.05}
                format={clock} onChange={(v) => void save({ trimStart: v })} />
              <Slider label="End" value={project.trimEnd} min={0.2} max={project.sourceDuration}
                step={0.05} format={clock} onChange={(v) => void save({ trimEnd: v })} />
            </div>
          </Section>

          <Section title="Frame">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Fit">
                <select className={selectClass} value={project.fit}
                  onChange={(e) => void save({ fit: e.target.value as EditProject['fit'] })}>
                  <option value="crop">Crop to fill</option>
                  <option value="blur">Fit on blurred background</option>
                  <option value="pad">Fit on black</option>
                </select>
              </Field>
              <Field label="Output">
                <select className={selectClass} value={`${project.output.width}x${project.output.height}`}
                  onChange={(e) => {
                    const [w, h] = e.target.value.split('x').map(Number);
                    void save({ output: { ...project.output, width: w!, height: h! } });
                  }}>
                  <option value="1080x1920">1080×1920 — vertical</option>
                  <option value="1080x1350">1080×1350 — 4:5</option>
                  <option value="1080x1080">1080×1080 — square</option>
                </select>
              </Field>
            </div>
            {project.fit === 'crop' && (
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Slider label="Crop X" value={project.cropX} min={0} max={1}
                  onChange={(v) => void save({ cropX: v })} />
                <Slider label="Crop Y" value={project.cropY} min={0} max={1}
                  onChange={(v) => void save({ cropY: v })} />
              </div>
            )}
            <div className="mt-3">
              <Slider label="Zoom" value={project.zoom} min={1} max={2}
                format={(n) => `${n.toFixed(2)}×`} onChange={(v) => void save({ zoom: v })} />
            </div>
          </Section>

          <Section title="Music">
            <MusicPicker
              file={project.music.file}
              offset={project.music.offset}
              clipLength={total}
              onPick={(f) => void save({ music: { ...project.music, file: f } })}
              onOffset={(s) => void save({ music: { ...project.music, offset: s } })}
            />
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Slider label="Music level" value={project.music.volume} min={0} max={1.5}
                onChange={(v) => void save({ music: { ...project.music, volume: v } })} />
              <Slider label="Clip audio" value={project.music.sourceVolume} min={0} max={1.5}
                onChange={(v) => void save({ music: { ...project.music, sourceVolume: v } })} />
            </div>
          </Section>

          <Section title="Caption style — applies to every caption">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Font">
                <select className={selectClass} value={project.captionStyle.font}
                  onChange={(e) => void save({ captionStyle: { ...project.captionStyle, font: e.target.value as EditFont } })}>
                  {(options?.fonts ?? []).map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </Field>
              <Field label="Colour" hint="name or 0xRRGGBB">
                <Input value={project.captionStyle.colour}
                  onChange={(e) => void save({ captionStyle: { ...project.captionStyle, colour: e.target.value } })} />
              </Field>
              <Field label="Align">
                <select className={selectClass} value={project.captionStyle.align}
                  onChange={(e) => void save({ captionStyle: { ...project.captionStyle, align: e.target.value as 'left' | 'centre' } })}>
                  <option value="centre">Centred</option>
                  <option value="left">Left</option>
                </select>
              </Field>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Slider label="Size" value={project.captionStyle.size} min={16} max={320} step={2}
                format={(n) => `${n}px`}
                onChange={(v) => void save({ captionStyle: { ...project.captionStyle, size: v } })} />
              <Slider label="Outline" value={project.captionStyle.outline} min={0} max={20} step={1}
                format={(n) => `${n}px`}
                onChange={(v) => void save({ captionStyle: { ...project.captionStyle, outline: v } })} />
              <Slider label="Glow" value={project.captionStyle.glow} min={0} max={24} step={1}
                format={(n) => `${n}px`}
                onChange={(v) => void save({ captionStyle: { ...project.captionStyle, glow: v } })} />
              <Slider label="Height" value={project.captionStyle.y} min={0} max={1}
                onChange={(v) => void save({ captionStyle: { ...project.captionStyle, y: v } })} />
            </div>
            <div className="mt-3 flex flex-wrap gap-4">
              <label className="flex items-center gap-1.5 text-xs text-cream/60">
                <input type="checkbox" checked={project.captionStyle.italic}
                  onChange={(e) => void save({ captionStyle: { ...project.captionStyle, italic: e.target.checked } })}
                  className="accent-[var(--color-clay)]" />
                italic
              </label>
              {project.captionStyle.italic
                && options?.fonts.find((f) => f.id === project.captionStyle.font)?.italic === false && (
                <span className="text-xs text-amber-200/70">
                  {options.fonts.find((f) => f.id === project.captionStyle.font)?.name} has no
                  italic cut, so it renders upright. Poppins, Montserrat and Playfair do.
                </span>
              )}
              <label className="flex items-center gap-1.5 text-xs text-cream/60">
                <input type="checkbox" checked={project.captionStyle.animate}
                  onChange={(e) => void save({ captionStyle: { ...project.captionStyle, animate: e.target.checked } })}
                  className="accent-[var(--color-clay)]" />
                rise in
              </label>
              <span className="text-xs text-cream/35">
                Individual captions below only carry text, timing and position — they all take this style.
              </span>
            </div>
          </Section>

          <Section title="Captions" actions={
            <div className="flex gap-1.5">
              <Button onClick={autoCaption} disabled={!project.origin}>
                {project.origin ? 'Auto-generate' : 'Auto (needs a clipped source)'}
              </Button>
              <Button onClick={() => void save({
                captions: [...project.captions, {
                  id: uid(), text: 'New caption', start: now, end: Math.min(total, now + 2),
                  x: 0.5, y: project.captionStyle.y,
                }],
              })}>Add</Button>
            </div>
          }>
            {project.captions.length === 0 && <p className="text-xs text-cream/35">None yet.</p>}
            <div className="max-h-80 space-y-2 overflow-y-auto">
              {project.captions.map((c) => (
                <div key={c.id} className="rounded-lg border border-[var(--color-edge)] p-2.5">
                  <div className="flex gap-2">
                    <Input value={c.text} onChange={(e) => void save({
                      captions: patchItem(project.captions, c.id, { text: e.target.value }) })} />
                    <Button onClick={() => seek(c.start)}>↦</Button>
                    <Button variant="danger" onClick={() => void save({
                      captions: project.captions.filter((x) => x.id !== c.id) })}>×</Button>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <Slider label="In" value={c.start} min={0} max={total} step={0.05} format={clock}
                      onChange={(v) => void save({ captions: patchItem(project.captions, c.id, { start: v }) })} />
                    <Slider label="Out" value={c.end} min={0} max={total} step={0.05} format={clock}
                      onChange={(v) => void save({ captions: patchItem(project.captions, c.id, { end: v }) })} />
                    <Slider label="X" value={c.x} min={0} max={1}
                      onChange={(v) => void save({ captions: patchItem(project.captions, c.id, { x: v }) })} />
                    <div>
                      <Slider label={c.y === undefined ? 'Y (inherited)' : 'Y (override)'}
                        value={c.y ?? project.captionStyle.y} min={0} max={1}
                        onChange={(v) => void save({ captions: patchItem(project.captions, c.id, { y: v }) })} />
                      {c.y !== undefined && (
                        <button
                          onClick={() => void save({
                            captions: project.captions.map((x) =>
                              x.id === c.id ? { ...x, y: undefined } : x),
                          })}
                          className="mt-0.5 text-[10px] text-cream/40 underline-offset-2 hover:text-cream/70 hover:underline"
                        >
                          use shared height
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Effects" actions={
            <div className="flex flex-wrap gap-1.5">
              {(options?.effects ?? []).map((e) => (
                <Button key={e.kind} onClick={() => void save({
                  effects: [...project.effects, {
                    id: uid(), kind: e.kind as EditEffectKind, at: now,
                    duration: e.hasDuration ? (e.defaultDuration ?? 1.5) : 0,
                    intensity: e.kind === 'finisher' ? 0.8 : 0.6,
                  }],
                })}>{e.label}</Button>
              ))}
            </div>
          }>
            {project.effects.length === 0 && (
              <p className="text-xs text-cream/35">None — effects land at the playhead.</p>
            )}
            <div className="space-y-2">
              {[...project.effects].sort((a, b) => a.at - b.at).map((e) => (
                <div key={e.id} className="flex flex-wrap items-end gap-2 rounded-lg border border-[var(--color-edge)] p-2.5">
                  <span className="w-16 text-xs uppercase tracking-wider text-cream/60">{e.kind}</span>
                  <div className="min-w-24 flex-1">
                    <Slider label="At" value={e.at} min={0} max={total} step={0.05} format={clock}
                      onChange={(v) => void save({ effects: patchItem(project.effects, e.id, { at: v }) })} />
                  </div>
                  <div className="min-w-24 flex-1">
                    <Slider label="Strength" value={e.intensity} min={0.05} max={1}
                      onChange={(v) => void save({ effects: patchItem(project.effects, e.id, { intensity: v }) })} />
                  </div>
                  {(e.kind === 'zoom' || e.kind === 'whip' || e.kind === 'rumble'
                    || e.kind === 'finisher') && (
                    <div className="min-w-24 flex-1">
                      <Slider label="Length" value={e.duration} min={0.2} max={8} step={0.1}
                        format={(n) => `${n.toFixed(1)}s`}
                        onChange={(v) => void save({ effects: patchItem(project.effects, e.id, { duration: v }) })} />
                    </div>
                  )}
                  <Button onClick={() => seek(e.at)}>↦</Button>
                  <Button variant="danger" onClick={() => void save({
                    effects: project.effects.filter((x) => x.id !== e.id) })}>×</Button>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Stickers & memes">
            {options?.canGenerateStickers && (
              <div className="mb-3 rounded-lg border border-[var(--color-edge)] p-2.5">
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {(options.stickerPresets ?? []).map((sp) => (
                    <Button key={sp.id} onClick={async () => {
                      setBusy(`Making “${sp.name}”…`); setError(null);
                      try {
                        await api.makeSticker({ preset: sp.id });
                        setOptions(await api.editOptions());
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      } finally { setBusy(null); }
                    }} disabled={!!busy}>{sp.name}</Button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input value={stickerPrompt} placeholder="…or describe your own sticker"
                    onChange={(e) => setStickerPrompt(e.target.value)} />
                  <Button disabled={!!busy || !stickerPrompt.trim()} onClick={async () => {
                    setBusy('Making sticker…'); setError(null);
                    try {
                      await api.makeSticker({ prompt: stickerPrompt.trim(), name: stickerPrompt.trim() });
                      setOptions(await api.editOptions());
                      setStickerPrompt('');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : String(err));
                    } finally { setBusy(null); }
                  }}>Make</Button>
                </div>
                <p className="mt-1.5 text-xs text-cream/35">
                  Generated, then cut out with the matte model — a real transparent sticker,
                  not an emoji. Takes a few seconds.
                </p>
              </div>
            )}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(options?.stickers ?? []).map((f) => (
                <button key={f} onClick={() => addOverlay(`sticker:${f}`, 'image')}
                  title={f}
                  className="rounded-lg border border-[var(--color-edge)] p-1 hover:border-cream/40">
                  <img src={`/media/_stickers/${f}`} alt={f} className="size-12 object-contain" />
                </button>
              ))}
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {(options?.emoji ?? []).map((f) => (
                <button key={f} onClick={() => addOverlay(f, 'image')}
                  className="rounded-lg border border-[var(--color-edge)] p-1 hover:border-cream/40">
                  <img src={`/media/_emoji/${f}`} alt={f} className="size-8" />
                </button>
              ))}
              {(options?.memes ?? []).map((m) => (
                <Button key={m.file} onClick={() => addOverlay(`meme:${m.file}`, m.kind)}>
                  {m.file.replace(/\.[^.]+$/, '').slice(0, 18)}
                </Button>
              ))}
            </div>
            {(options?.memes ?? []).length === 0 && (
              <p className="mb-3 text-xs text-cream/35">
                Drop meme clips or images into <code>assets/memes/</code> and they appear here.
                Videos bring their own sound.
              </p>
            )}
            <div className="space-y-2">
              {project.overlays.map((o) => (
                <div key={o.id} className="flex flex-wrap items-end gap-2 rounded-lg border border-[var(--color-edge)] p-2.5">
                  <span className="w-24 truncate text-xs text-cream/60">{o.asset.replace(/^meme:/, '')}</span>
                  <div className="min-w-20 flex-1">
                    <Slider label="At" value={o.at} min={0} max={total} step={0.05} format={clock}
                      onChange={(v) => void save({ overlays: patchItem(project.overlays, o.id, { at: v }) })} />
                  </div>
                  <div className="min-w-20 flex-1">
                    <Slider label="Hold" value={o.duration} min={0.2} max={8} step={0.1}
                      format={(n) => `${n.toFixed(1)}s`}
                      onChange={(v) => void save({ overlays: patchItem(project.overlays, o.id, { duration: v }) })} />
                  </div>
                  <div className="min-w-20 flex-1">
                    <Slider label="Size" value={o.scale} min={0.05} max={1}
                      onChange={(v) => void save({ overlays: patchItem(project.overlays, o.id, { scale: v }) })} />
                  </div>
                  <div className="min-w-20 flex-1">
                    <Slider label="X" value={o.x} min={0} max={1}
                      onChange={(v) => void save({ overlays: patchItem(project.overlays, o.id, { x: v }) })} />
                  </div>
                  <div className="min-w-20 flex-1">
                    <Slider label="Y" value={o.y} min={0} max={1}
                      onChange={(v) => void save({ overlays: patchItem(project.overlays, o.id, { y: v }) })} />
                  </div>
                  {o.kind === 'video' && (
                    <label className="flex items-center gap-1.5 text-xs text-cream/55">
                      <input type="checkbox" checked={!o.muted}
                        onChange={(e) => void save({
                          overlays: patchItem(project.overlays, o.id, { muted: !e.target.checked }) })}
                        className="accent-[var(--color-clay)]" />
                      sound
                    </label>
                  )}
                  <Button variant="danger" onClick={() => void save({
                    overlays: project.overlays.filter((x) => x.id !== o.id) })}>×</Button>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Speed" actions={<Button onClick={() => void save({
            speeds: [...project.speeds, { id: uid(), start: now, end: Math.min(span, now + 1.5), rate: 0.5 }],
          })}>Add slow motion</Button>}>
            {project.speeds.length === 0 && <p className="text-xs text-cream/35">Whole clip at 1×.</p>}
            <div className="space-y-2">
              {project.speeds.map((s) => (
                <div key={s.id} className="flex flex-wrap items-end gap-2 rounded-lg border border-[var(--color-edge)] p-2.5">
                  <div className="min-w-24 flex-1">
                    <Slider label="From" value={s.start} min={0} max={span} step={0.05} format={clock}
                      onChange={(v) => void save({ speeds: patchItem(project.speeds, s.id, { start: v }) })} />
                  </div>
                  <div className="min-w-24 flex-1">
                    <Slider label="To" value={s.end} min={0} max={span} step={0.05} format={clock}
                      onChange={(v) => void save({ speeds: patchItem(project.speeds, s.id, { end: v }) })} />
                  </div>
                  <div className="min-w-24 flex-1">
                    <Slider label="Rate" value={s.rate} min={0.25} max={2} step={0.05}
                      format={(n) => `${n.toFixed(2)}×`}
                      onChange={(v) => void save({ speeds: patchItem(project.speeds, s.id, { rate: v }) })} />
                  </div>
                  <Button variant="danger" onClick={() => void save({
                    speeds: project.speeds.filter((x) => x.id !== s.id) })}>×</Button>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Filter">
            <div className="grid gap-2 sm:grid-cols-3">
              {(options?.looks ?? []).map((l) => (
                <button key={l.id} onClick={() => void save({ look: { ...project.look, id: l.id } })}
                  className={`rounded-lg border p-2.5 text-left transition-colors ${
                    project.look.id === l.id
                      ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/10'
                      : 'border-[var(--color-edge)] hover:border-cream/25'}`}>
                  <span className="block text-sm text-cream">{l.name}</span>
                  <span className="mt-0.5 block text-xs leading-snug text-cream/40">{l.blurb}</span>
                </button>
              ))}
            </div>
            {project.look.id !== 'none' && (
              <div className="mt-3">
                <Slider label="Strength" value={project.look.strength} min={0} max={1}
                  format={(n) => `${Math.round(n * 100)}%`}
                  onChange={(v) => void save({ look: { ...project.look, strength: v } })} />
              </div>
            )}
            {(options?.luts ?? []).length > 0 && (
              <div className="mt-3">
                <Field label="LUT" hint="Applied over the look. Drop .cube files in assets/luts">
                  <select className={selectClass} value={project.lut ?? ''}
                    onChange={(e) => void save({ lut: e.target.value || null })}>
                    <option value="">None</option>
                    {options!.luts.map((l) => <option key={l} value={l}>{l.replace(/\.cube$/i, '')}</option>)}
                  </select>
                </Field>
              </div>
            )}
          </Section>

          <Section title="Background blur" actions={
            <label className="flex items-center gap-1.5 text-xs text-cream/55">
              <input type="checkbox" checked={project.focusBlur.enabled}
                onChange={(e) => void save({ focusBlur: { ...project.focusBlur, enabled: e.target.checked } })}
                className="accent-[var(--color-clay)]" />
              on
            </label>
          }>
            <p className="mb-3 text-xs leading-snug text-cream/40">
              Softens everything outside the oval. Not a subject cut-out — segmenting
              every frame would take about twenty minutes for a forty-second clip — but
              it never flickers, and you place it where the subject is.
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Slider label="X" value={project.focusBlur.x} min={0} max={1}
                onChange={(v) => void save({ focusBlur: { ...project.focusBlur, x: v } })} />
              <Slider label="Y" value={project.focusBlur.y} min={0} max={1}
                onChange={(v) => void save({ focusBlur: { ...project.focusBlur, y: v } })} />
              <Slider label="Size" value={project.focusBlur.radius} min={0.1} max={0.9}
                onChange={(v) => void save({ focusBlur: { ...project.focusBlur, radius: v } })} />
              <Slider label="Blur" value={project.focusBlur.amount} min={0} max={1}
                onChange={(v) => void save({ focusBlur: { ...project.focusBlur, amount: v } })} />
            </div>
          </Section>

          <Section title="Grade">
            <div className="grid gap-3 sm:grid-cols-3">
              <Slider label="Contrast" value={project.grade.contrast} min={0.5} max={2}
                onChange={(v) => void save({ grade: { ...project.grade, contrast: v } })} />
              <Slider label="Saturation" value={project.grade.saturation} min={0} max={3}
                onChange={(v) => void save({ grade: { ...project.grade, saturation: v } })} />
              <Slider label="Brightness" value={project.grade.brightness} min={-0.3} max={0.3}
                onChange={(v) => void save({ grade: { ...project.grade, brightness: v } })} />
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
