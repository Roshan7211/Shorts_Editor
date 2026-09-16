import { useCallback, useEffect, useRef, useState } from 'react';
import { api, mediaUrl, type Job } from '../api';
import { Banner, Button, Field, Input, Panel, Spinner, TextArea } from '../ui';

/**
 * The single review gate — and also the repair bench. Any scene can be edited
 * and regenerated on its own, then Rebuild re-stitches without re-running the
 * whole job.
 */
export function Review({ jobId, onBack }: { jobId: string; onBack: () => void }) {
  const [job, setJob] = useState<Job | null>(null);
  const [dirtyScenes, setDirtyScenes] = useState<Set<number>>(new Set());
  const [regenImages, setRegenImages] = useState(true);
  const [regenVoice, setRegenVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progressLine, setProgressLine] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState<string | null>(null);
  const sourceRef = useRef<EventSource | null>(null);

  const load = useCallback(async () => {
    try {
      const fresh = await api.getJob(jobId);
      setJob(fresh);
      if (fresh.youtube) setUploaded(fresh.youtube.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [jobId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Follow progress while a rebuild or upload is in flight.
  useEffect(() => {
    const source = new EventSource(`/api/jobs/${jobId}/events`);
    sourceRef.current = source;
    source.onmessage = (e) => {
      try {
        const data = JSON.parse(e.data);
        setProgressLine(data.message);
        if (data.done || data.error) {
          setBusy(false);
          void load();
        }
      } catch {
        /* heartbeat */
      }
    };
    return () => source.close();
  }, [jobId, load]);

  function markDirty(index: number) {
    setDirtyScenes((prev) => new Set(prev).add(index));
  }

  async function saveScene(index: number, patch: { narration?: string; imagePrompt?: string }) {
    await api.updateScene(jobId, index, patch);
    markDirty(index);
  }

  async function rebuild(sceneIndexes?: number[]) {
    setBusy(true);
    setError(null);
    try {
      await api.rebuild(jobId, {
        sceneIndexes,
        regenerateImages: regenImages,
        regenerateVoice: regenVoice,
      });
      setDirtyScenes(new Set());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  }

  async function upload(privacy: 'private' | 'unlisted') {
    setBusy(true);
    setError(null);
    try {
      const result = await api.upload(jobId, privacy);
      setUploaded(result.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      void load();
    }
  }

  if (!job) return <Panel>Loading…</Panel>;

  const scenes = job.script?.scenes ?? [];
  const dirty = [...dirtyScenes];
  const nameOf = (id: string) =>
    job.cast?.members.find((m) => m.id === id)?.name ?? 'Narrator';
  const runtime = scenes.reduce((sum, s) => sum + (s.duration || 0), 0);

  // Name the download after the video, not "final.mp4" — you'll have dozens.
  const downloadName = `${(job.script?.title ?? job.id)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60) || job.id}.mp4`;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="ghost" onClick={onBack}>
          ← All Shorts
        </Button>
        <span className="text-xs text-cream/35">{job.id}</span>
      </div>

      {job.error && <Banner kind="error">{job.error}</Banner>}
      {error && <Banner kind="error">{error}</Banner>}
      {busy && (
        <Banner kind="info">
          <span className="inline-flex items-center gap-2">
            <Spinner /> {progressLine ?? 'Working…'}
          </span>
        </Banner>
      )}

      <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
        <div className="space-y-5">
          <Panel
            title="Preview"
            actions={
              job.finalVideo ? (
                <a
                  href={mediaUrl(job.id, job.finalVideo)}
                  download={downloadName}
                  className="rounded-lg bg-[var(--color-edge)] px-3.5 py-2 text-sm text-cream transition-colors hover:bg-[#3c3934]"
                >
                  Download
                </a>
              ) : undefined
            }
          >
            {job.finalVideo ? (
              <video
                key={job.finalVideo}
                src={`${mediaUrl(job.id, job.finalVideo)}?v=${job.log.length}`}
                controls
                className="w-full rounded-lg border border-[var(--color-edge)] bg-black"
              />
            ) : (
              <div className="flex aspect-[9/16] items-center justify-center rounded-lg border border-dashed border-[var(--color-edge)] text-sm text-cream/35">
                No video yet
              </div>
            )}
          </Panel>

          {job.script && (
            <Panel title="Publish" subtitle="Uploads are never public.">
              <div className="space-y-3">
                <Field label="Title">
                  <Input
                    defaultValue={job.script.title}
                    onBlur={(e) => void api.updateMeta(jobId, { title: e.target.value })}
                  />
                </Field>
                <Field label="Description">
                  <TextArea
                    rows={3}
                    defaultValue={job.script.description}
                    onBlur={(e) => void api.updateMeta(jobId, { description: e.target.value })}
                  />
                </Field>
                <p className="text-xs text-cream/40">{job.script.tags.join(' · ')}</p>

                {uploaded ? (
                  <Banner kind="info">
                    Uploaded.{' '}
                    <a href={uploaded} target="_blank" rel="noreferrer" className="underline">
                      Open in YouTube Studio
                    </a>
                  </Banner>
                ) : (
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      onClick={() => void upload('private')}
                      disabled={busy || !job.finalVideo}
                    >
                      Upload private
                    </Button>
                    <Button
                      onClick={() => void upload('unlisted')}
                      disabled={busy || !job.finalVideo}
                    >
                      Unlisted
                    </Button>
                  </div>
                )}
              </div>
            </Panel>
          )}
        </div>

        <Panel
          title="Scenes"
          subtitle={`${scenes.length} lines · ${runtime.toFixed(0)}s total · edit anything, then rebuild only what you touched`}
          actions={
            <>
              <Button onClick={() => void rebuild(dirty.length ? dirty : undefined)} disabled={busy}>
                {dirty.length ? `Rebuild ${dirty.length} scene${dirty.length > 1 ? 's' : ''}` : 'Rebuild all'}
              </Button>
            </>
          }
        >
          <div className="mb-4 flex gap-4 text-xs text-cream/55">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={regenImages}
                onChange={(e) => setRegenImages(e.target.checked)}
              />
              regenerate images
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={regenVoice}
                onChange={(e) => setRegenVoice(e.target.checked)}
              />
              regenerate narration
            </label>
          </div>

          <ul className="space-y-3">
            {scenes.map((scene) => {
              const art = job.scenes[String(scene.index)];
              return (
                <li
                  key={scene.index}
                  className={`flex gap-3 rounded-lg border p-3 ${
                    dirtyScenes.has(scene.index)
                      ? 'border-[var(--color-amber)]/50'
                      : 'border-[var(--color-edge)]'
                  }`}
                >
                  <div className="w-24 shrink-0">
                    {art?.image ? (
                      <img
                        src={`${mediaUrl(job.id, art.image)}?v=${job.log.length}`}
                        alt={`Scene ${scene.index + 1}`}
                        className="w-full rounded border border-[var(--color-edge)]"
                      />
                    ) : (
                      <div className="aspect-[9/16] rounded border border-dashed border-[var(--color-edge)]" />
                    )}
                    <div className="mt-1 text-center text-[10px] text-cream/35">
                      {scene.index + 1} · {scene.duration.toFixed(1)}s
                    </div>
                    <div className="mt-0.5 truncate text-center text-[10px] font-medium text-[var(--color-amber)]">
                      {nameOf(scene.speakerId)}
                    </div>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <TextArea
                      rows={2}
                      defaultValue={scene.narration}
                      onBlur={(e) => void saveScene(scene.index, { narration: e.target.value })}
                    />
                    <TextArea
                      rows={2}
                      defaultValue={scene.imagePrompt}
                      onBlur={(e) => void saveScene(scene.index, { imagePrompt: e.target.value })}
                    />
                    <div className="flex justify-end">
                      <Button
                        variant="ghost"
                        onClick={() => void rebuild([scene.index])}
                        disabled={busy}
                      >
                        Regenerate this scene
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}
