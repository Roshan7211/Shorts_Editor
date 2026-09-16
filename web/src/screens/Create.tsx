import { useEffect, useRef, useState } from 'react';
import { api, type Background, type Cast, type Job, type Status } from '../api';
import { Banner, Button, Field, Panel, Spinner, TextArea } from '../ui';

/**
 * Built from the real cast rather than hardcoded, so the example always names
 * speakers the parser will actually recognise.
 */
function exampleScript(names: string[]): string {
  const [a = 'Speaker', b = a] = names;
  return [
    'TITLE: The Great Crisp Conspiracy',
    '',
    `${a} [excited] [wide] [waving]: The vending machine gives free crisps at three!`,
    `${b} [annoyed] [closeup]: That is a fake rumour and you know it.`,
    `${a} [smug] [ots] [telling a secret]: My brother watched the janitor reset it.`,
    `${b} [confused] [medium]: Why would anyone give away free food?`,
    `${a} [surprised] [closeup]: Then why is the coin slot taped shut?`,
    `${b} [happy] [walk]: Because Daniel jammed a foreign coin in it.`,
  ].join('\n');
}

/** Live progress for the job currently rendering. */
function useProgress(jobId: string | null) {
  const [line, setLine] = useState<{ message: string; pct?: number } | null>(null);
  const ref = useRef<EventSource | null>(null);

  useEffect(() => {
    ref.current?.close();
    setLine(null);
    if (!jobId) return;
    const source = new EventSource(`/api/jobs/${jobId}/events`);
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
  }, [jobId]);

  return line;
}

/**
 * The whole authoring flow on one screen: pick who's in it, pick where it
 * happens, paste the script, generate. Nothing is auto-written.
 */
export function Create({
  status,
  onOpenJob,
}: {
  status: Status | null;
  onOpenJob: (id: string) => void;
}) {
  const [cast, setCast] = useState<Cast | null>(null);
  const [backgrounds, setBackgrounds] = useState<Background[]>([]);
  const [backgroundId, setBackgroundId] = useState<string>('');
  const [script, setScript] = useState('');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [running, setRunning] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [vocab, setVocab] = useState<{
    emotions: string[]; cameras: string[]; animations: string[];
  } | null>(null);

  const progress = useProgress(running);

  async function refresh() {
    try {
      const { running: r, jobs: j } = await api.listJobs();
      setRunning(r);
      setJobs(j);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  useEffect(() => {
    void (async () => {
      const [c, b, v] = await Promise.all([
        api.getCast(), api.listBackgrounds(), api.vocabulary(),
      ]);
      setCast(c);
      setBackgrounds(b);
      setVocab(v);
      if (b.length) setBackgroundId(b[0]!.id);
    })().catch((e) => setError(String(e.message ?? e)));

    void refresh();
    const timer = setInterval(() => void refresh(), 5000);
    return () => clearInterval(timer);
  }, []);

  async function generate() {
    setStarting(true);
    setError(null);
    try {
      const job = await api.createJob({ scriptText: script, backgroundId });
      setRunning(job.id);
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  }

  const members = cast?.members ?? [];
  const example = exampleScript(members.map((m) => m.name).filter(Boolean));
  const blockers: string[] = [];
  if (status && !status.ffmpeg) blockers.push('ffmpeg is missing — run npm run doctor');
  if (status && !status.piper) blockers.push('Piper TTS is missing — run npm run doctor');
  if (cast && !members.length) blockers.push('Add at least one character in the Cast tab');
  if (cast && members.some((m) => !m.avatar)) blockers.push('Every character needs an avatar');
  if (!backgrounds.length) blockers.push('No backgrounds yet — run: npm run backgrounds');

  const grouped = backgrounds.reduce<Record<string, Background[]>>((acc, b) => {
    (acc[b.group] ??= []).push(b);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <Panel
        title="Cast in this video"
        subtitle="Set up in the Cast tab. Speaker names in the script must match these."
      >
        {members.length === 0 ? (
          <Banner kind="warn">No characters yet. Add them in the Cast tab.</Banner>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {members.map((m) => (
              <li
                key={m.id}
                className="flex items-center gap-3 rounded-lg border border-[var(--color-edge)] px-3 py-2"
              >
                <span className="text-sm font-medium">{m.name || 'Unnamed'}</span>
                <span className="text-xs text-cream/40">{m.avatar || 'no avatar'}</span>
                <span className="text-xs text-[var(--color-amber)]">{m.voice}</span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title="Background" subtitle={`${backgrounds.length} in the library`}>
        {backgrounds.length === 0 ? (
          <Banner kind="warn">
            The library is empty. Run <code>npm run backgrounds</code> to build it.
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
                      onClick={() => setBackgroundId(b.id)}
                      title={b.setting}
                      className={`overflow-hidden rounded-lg border text-left transition-colors ${
                        backgroundId === b.id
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
        title="Script"
        subtitle="One line per shot. Emotion in brackets drives face, body and voice."
        actions={
          <Button variant="ghost" onClick={() => setScript(example)}>
            Insert example
          </Button>
        }
      >
        <div className="space-y-3">
          <Field
            label="Dialogue"
            hint="Format:  Name [emotion] [camera] [animation]: line   ·   tags are optional and can go in any order"
          >
            <TextArea
              rows={14}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder={example}
              className="font-mono"
            />
          </Field>

          {vocab && (
            <div className="grid gap-2 rounded-lg border border-[var(--color-edge)] bg-[#131210] p-3 text-[11px] sm:grid-cols-3">
              <div>
                <div className="mb-1 font-medium uppercase tracking-wider text-cream/45">Emotions</div>
                <div className="text-cream/60">{vocab.emotions.join(' · ')}</div>
              </div>
              <div>
                <div className="mb-1 font-medium uppercase tracking-wider text-cream/45">Cameras</div>
                <div className="text-cream/60">{vocab.cameras.join(' · ')}</div>
              </div>
              <div>
                <div className="mb-1 font-medium uppercase tracking-wider text-cream/45">
                  Animations ({vocab.animations.length})
                </div>
                <div className="max-h-20 overflow-y-auto text-cream/60">
                  {vocab.animations.join(' · ')}
                </div>
              </div>
            </div>
          )}

          {blockers.length > 0 && (
            <Banner kind="warn">
              <ul className="space-y-1">
                {blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </Banner>
          )}
          {error && <Banner kind="error">{error}</Banner>}

          <Button
            variant="primary"
            onClick={generate}
            disabled={
              starting || Boolean(running) || blockers.length > 0 || !script.trim()
            }
          >
            {starting ? <Spinner /> : null} Generate video
          </Button>
        </div>
      </Panel>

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
              Rendering at 2x resolution for quality — this takes a while. You can leave it.
            </p>
          </div>
        </Panel>
      )}

      <Panel title="Videos" subtitle={`${jobs.length} total`}>
        {jobs.length === 0 ? (
          <Banner kind="info">Nothing generated yet.</Banner>
        ) : (
          <ul className="space-y-2">
            {jobs.map((job) => (
              <li
                key={job.id}
                className="flex items-center gap-3 rounded-lg border border-[var(--color-edge)] px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">
                    {job.script?.title ?? 'Untitled'}
                  </div>
                  <div className="mt-0.5 text-xs text-cream/40">
                    {new Date(job.createdAt).toLocaleString()}
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs ${
                    job.stage === 'failed'
                      ? 'bg-red-950/60 text-red-300'
                      : job.stage === 'review' || job.stage === 'done'
                        ? 'bg-emerald-950/50 text-emerald-300'
                        : 'bg-[var(--color-edge)] text-cream/60'
                  }`}
                >
                  {job.stage}
                </span>
                <Button onClick={() => onOpenJob(job.id)}>Open</Button>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
