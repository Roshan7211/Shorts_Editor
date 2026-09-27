import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type AdJob, type CaptureInfo } from '../../api';
import { Banner, Button, Input, Panel, Spinner } from '../../ui';
import { Group, selectCls } from './shared';

/* ------------------------------------------------------------- capture --- */

/**
 * Pictures for projects that have none: the tab opens the app itself — a URL,
 * the project's web build, a simulator — or takes files dropped on it.
 * Everything lands in the ad's own folder; the project is never changed.
 */
export function CapturePanel({
  id, disabled, pictures, beforeCapture, onJob,
}: {
  id: string;
  disabled: boolean;
  /** How many pictures the ad has now, to say how many a capture added. */
  pictures: number;
  beforeCapture: () => Promise<void>;
  onJob: (job: AdJob) => void;
}) {
  const [info, setInfo] = useState<CaptureInfo | null>(null);
  const [url, setUrl] = useState('');
  const [pages, setPages] = useState('');
  const [record, setRecord] = useState(true);
  const [device, setDevice] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [now, setNow] = useState(Date.now());
  const fileInput = useRef<HTMLInputElement>(null);

  const load = useCallback(() => {
    api
      .adCapture(id)
      .then((i) => {
        setInfo(i);
        setDevice((d) => (i.devices.some((x) => x.id === d) ? d : (i.devices[0]?.id ?? '')));
      })
      .catch((e: Error) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  // The server narrates a capture on the ad's event stream: "Opening /pricing…".
  useEffect(() => {
    if (!busy) return;
    const source = new EventSource(`/api/marketing/${id}/events`);
    source.onmessage = (e) => {
      const event = JSON.parse(e.data) as { stage: string; message: string };
      if (event.stage === 'capturing') setLine(event.message);
    };
    return () => source.close();
  }, [busy, id]);

  const recording = info?.recording ?? null;
  useEffect(() => {
    if (!recording) return;
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, [recording]);

  const act = async (label: string, work: () => Promise<AdJob>) => {
    setBusy(label);
    setError(null);
    setDone(null);
    setLine(null);
    try {
      await beforeCapture();
      const job = await work();
      onJob(job);
      const added = job.profile.images.length - pictures;
      setDone(added > 0 ? `Added ${added} picture${added === 1 ? '' : 's'} — they’re at the start of the grid above.` : 'Nothing new: those screens were already there.');
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
      load();
    }
  };

  const web = (body: { url?: string; source?: string }) =>
    act('web', () =>
      api.captureWeb(id, {
        ...body,
        record,
        pages: pages.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean),
      }),
    );

  const upload = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length) void act('upload', () => api.uploadAdFiles(id, files));
  };

  const off = disabled || !!busy;
  return (
    <Panel
      title="Capture from the app"
      subtitle="No screenshots in the project? Take them here. Everything is saved in this ad’s folder; the project itself is never changed."
    >
      <div className="space-y-5">
        <Group
          label="Website or web app"
          hint="Opens it as an iPhone would, saves every screen it can reach — links, or the app’s tabs — and records a scroll. Apps that ask for a location are told they are in London."
        >
          <div className="flex gap-2">
            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://yourapp.com or http://localhost:3000" />
            <Button variant="primary" disabled={off || !url.trim()} onClick={() => void web({ url: url.trim() })}>
              Capture
            </Button>
          </div>
          {info && info.sources.length > 0 && (
            <div className="mt-3 space-y-2">
              <span className="block text-xs text-cream/50">Or open the project itself:</span>
              {info.sources.map((src) => (
                <div key={src.id} className="flex flex-wrap items-center gap-3">
                  <Button disabled={off} onClick={() => void web({ source: src.id })}>{src.label}</Button>
                  {src.note && <span className="text-xs text-cream/40">{src.note}</span>}
                </div>
              ))}
            </div>
          )}
          <div className="mt-3 grid gap-3 md:grid-cols-[auto_1fr] md:items-start">
            <label className="flex items-center gap-2 text-sm text-cream/70">
              <input type="checkbox" checked={record} onChange={(e) => setRecord(e.target.checked)} />
              Record a scroll
            </label>
            <Input
              value={pages}
              onChange={(e) => setPages(e.target.value)}
              placeholder="Pages to include (optional): /pricing, /features — empty follows the app’s own links or tabs"
            />
          </div>
        </Group>

        <Group label="Phone or simulator" hint="Open the app in the iOS Simulator or on an Android phone, get to the screen you want, then take it here.">
          {info?.devices.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <select className={`${selectCls} max-w-full`} value={device} disabled={!!recording} onChange={(e) => setDevice(e.target.value)}>
                {info.devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <Button disabled={off || !device || !!recording} onClick={() => void act('shot', () => api.captureScreenshot(id, device))}>
                Screenshot
              </Button>
              {recording ? (
                <Button variant="primary" disabled={!!busy} onClick={() => void act('stop', () => api.stopRecording(id))}>
                  ■ Stop recording ({Math.max(0, Math.round((now - recording.startedAt) / 1000))}s)
                </Button>
              ) : (
                <Button
                  disabled={off || !device}
                  onClick={() => {
                    setError(null);
                    api.startRecording(id, device).then((r) => { setNow(Date.now()); setInfo((i) => i && { ...i, recording: r }); }, (e: Error) => setError(e.message));
                  }}
                >
                  ● Record
                </Button>
              )}
            </div>
          ) : null}
          {info?.notes.map((n) => <p key={n} className="mt-1 text-xs text-cream/40">{n}</p>)}
          <button type="button" onClick={load} className="mt-1 text-xs text-cream/50 hover:text-cream">Refresh devices</button>
        </Group>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); if (!off) upload(e.dataTransfer.files); }}
          className={`rounded-lg border border-dashed px-4 py-6 text-center text-sm transition-colors ${
            dragging ? 'border-[var(--color-clay)] bg-[var(--color-clay)]/10 text-cream' : 'border-[var(--color-edge)] text-cream/50'
          }`}
        >
          Drop screenshots or screen recordings here, or{' '}
          <button type="button" disabled={off} className="text-[var(--color-amber)] hover:underline disabled:opacity-40" onClick={() => fileInput.current?.click()}>
            choose files
          </button>
          .
          <input
            ref={fileInput}
            type="file"
            multiple
            accept="image/png,image/jpeg,image/webp,video/mp4,video/quicktime,video/webm"
            className="hidden"
            onChange={(e) => { upload(e.target.files); e.target.value = ''; }}
          />
        </div>

        {busy && (
          <p className="flex items-center gap-2 text-sm text-cream/60">
            <Spinner /> {line ?? (busy === 'upload' ? 'Adding the files…' : 'Starting…')}
          </p>
        )}
        {done && <Banner kind="info">{done}</Banner>}
        {error && <Banner kind="error">{error}</Banner>}
      </div>
    </Panel>
  );
}
