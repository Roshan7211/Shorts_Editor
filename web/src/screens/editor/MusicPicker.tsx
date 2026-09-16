import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type MusicHit, type MusicPeaks } from '../../api';
import { Button, Input, Spinner } from '../../ui';

/**
 * Instagram-style music picker.
 *
 * You do not type an offset; you look at the song and drag to the part you
 * want. The selection is exactly as long as the clip, so what you highlight is
 * literally what will play — which is the whole point of the interaction, and
 * why a number field is the wrong control for it.
 */
export function MusicPicker({
  file, offset, clipLength, onPick, onOffset,
}: {
  file: string | null;
  offset: number;
  clipLength: number;
  onPick: (file: string | null) => void;
  onOffset: (seconds: number) => void;
}) {
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<MusicHit[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [library, setLibrary] = useState<string[]>([]);
  const [peaks, setPeaks] = useState<MusicPeaks | null>(null);
  const [playing, setPlaying] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const dragging = useRef(false);

  const loadLibrary = useCallback(() => {
    void api.editOptions().then((o) => setLibrary(o.music)).catch(() => setLibrary([]));
  }, []);
  useEffect(loadLibrary, [loadLibrary]);

  useEffect(() => {
    setPeaks(null);
    if (!file) return;
    void api.musicPeaks(file).then(setPeaks).catch(() => setPeaks(null));
  }, [file]);

  /* ---- waveform ------------------------------------------------------- */
  useEffect(() => {
    const c = canvas.current;
    if (!c || !peaks) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);

    const selFrom = (offset / peaks.duration) * w;
    const selTo = ((offset + clipLength) / peaks.duration) * w;

    peaks.peaks.forEach((p, i) => {
      const x = (i / peaks.peaks.length) * w;
      const bar = Math.max(2, p * h * 0.92);
      const inside = x >= selFrom && x <= selTo;
      ctx.fillStyle = inside ? '#e8503a' : 'rgba(240,234,216,0.22)';
      ctx.fillRect(x, (h - bar) / 2, Math.max(1, w / peaks.peaks.length - 0.5), bar);
    });

    // The selection edges, so the window reads as a handle you can grab.
    ctx.strokeStyle = '#f0ead8';
    ctx.lineWidth = 2;
    ctx.strokeRect(selFrom, 1, Math.max(3, selTo - selFrom), h - 2);
  }, [peaks, offset, clipLength]);

  const seekFromEvent = (e: React.MouseEvent | React.TouchEvent) => {
    const c = canvas.current;
    if (!c || !peaks) return;
    const rect = c.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0]!.clientX : (e as React.MouseEvent).clientX;
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    // Grab point is the middle of the window, which is how it feels natural.
    const next = Math.max(0, Math.min(
      Math.max(0, peaks.duration - clipLength),
      frac * peaks.duration - clipLength / 2,
    ));
    onOffset(Number(next.toFixed(2)));
    if (audio.current) audio.current.currentTime = next;
  };

  const togglePlay = () => {
    const a = audio.current;
    if (!a || !file) return;
    if (playing) { a.pause(); setPlaying(false); return; }
    a.currentTime = offset;
    void a.play();
    setPlaying(true);
  };

  // Stops at the end of the selection, so pressing play auditions exactly the
  // stretch that will end up under the clip.
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const onTime = () => {
      if (a.currentTime >= offset + clipLength) { a.pause(); setPlaying(false); }
    };
    a.addEventListener('timeupdate', onTime);
    return () => a.removeEventListener('timeupdate', onTime);
  }, [offset, clipLength]);

  const search = async () => {
    if (!query.trim()) return;
    setBusy('Searching…');
    setError(null);
    try {
      setHits(await api.searchMusic(query.trim()));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const grab = async (hit: MusicHit) => {
    setBusy(`Fetching “${hit.title.slice(0, 40)}”…`);
    setError(null);
    try {
      const { file: saved } = await api.fetchMusic(hit.id, hit.title);
      loadLibrary();
      onPick(saved);
      setHits(null);
      setQuery('');
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Input
          value={query}
          placeholder="Search for a song…"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') void search(); }}
        />
        <Button onClick={search} disabled={!!busy || !query.trim()}>Search</Button>
      </div>

      {busy && <p className="flex items-center gap-2 text-xs text-cream/60"><Spinner />{busy}</p>}
      {error && <p className="text-xs text-red-300/80">{error}</p>}

      {hits && (
        <div className="max-h-52 divide-y divide-[var(--color-edge)] overflow-y-auto rounded-lg border border-[var(--color-edge)]">
          {hits.length === 0 && <p className="p-3 text-xs text-cream/40">Nothing found.</p>}
          {hits.map((h) => (
            <button
              key={h.id}
              onClick={() => void grab(h)}
              className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-white/[0.04]"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-cream/85">{h.title}</span>
                <span className="block truncate text-xs text-cream/40">{h.channel}</span>
              </span>
              <span className="shrink-0 text-xs text-cream/35">
                {Math.floor(h.duration / 60)}:{String(Math.round(h.duration % 60)).padStart(2, '0')}
              </span>
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          className="min-w-40 flex-1 rounded-lg border border-[var(--color-edge)] bg-[#131210] px-3 py-2 text-sm text-cream focus:border-[var(--color-clay)] focus:outline-none"
          value={file ?? ''}
          onChange={(e) => onPick(e.target.value || null)}
        >
          <option value="">No music</option>
          {library.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        {file && <Button onClick={togglePlay}>{playing ? 'Pause' : 'Play selection'}</Button>}
      </div>

      {file && (
        <div>
          <canvas
            ref={canvas}
            width={900}
            height={96}
            className="w-full cursor-pointer rounded-lg border border-[var(--color-edge)] bg-[#0f0e0c]"
            onMouseDown={(e) => { dragging.current = true; seekFromEvent(e); }}
            onMouseMove={(e) => { if (dragging.current) seekFromEvent(e); }}
            onMouseUp={() => { dragging.current = false; }}
            onMouseLeave={() => { dragging.current = false; }}
            onTouchStart={(e) => seekFromEvent(e)}
            onTouchMove={(e) => seekFromEvent(e)}
          />
          <p className="mt-1.5 text-xs text-cream/40">
            {peaks
              ? `Drag to choose the part that plays — ${clipLength.toFixed(1)}s selected, starting at ${offset.toFixed(1)}s of ${peaks.duration.toFixed(0)}s.`
              : 'Reading the waveform…'}
          </p>
          <audio ref={audio} src={`/media/_music/${encodeURIComponent(file)}`} preload="auto" />
        </div>
      )}
    </div>
  );
}
