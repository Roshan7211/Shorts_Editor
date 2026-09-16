import { useCallback, useEffect, useState } from 'react';
import { api, type Status } from './api';
import { CastStudio } from './screens/CastStudio';
import { Clipping } from './screens/Clipping';
import { Editor } from './screens/Editor';
import { Create } from './screens/Create';
import { Flow } from './screens/Flow';
import { Photo } from './screens/Photo';
import { Reels } from './screens/Reels';
import { Review } from './screens/Review';

type Tab = 'create' | 'cast' | 'reels' | 'flow' | 'photo' | 'clipping' | 'editor';

/** Dependency indicator — the pipeline fails loudly without these, so surface them up front. */
function StatusBar({ status }: { status: Status | null }) {
  if (!status) return null;
  const items = [
    { label: 'ffmpeg', ok: status.ffmpeg },
    { label: 'piper', ok: status.piper },
    { label: `cast (${status.castSize})`, ok: status.castLocked },
    { label: 'youtube', ok: status.youtube, optional: true },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span
            className={`size-1.5 rounded-full ${
              i.ok ? 'bg-emerald-400' : i.optional ? 'bg-cream/25' : 'bg-red-400'
            }`}
          />
          <span className={i.ok ? 'text-cream/55' : 'text-cream/40'}>{i.label}</span>
        </span>
      ))}
    </div>
  );
}

export default function App() {
  const [tab, setTab] = useState<Tab>('create');
  const [openJob, setOpenJob] = useState<string | null>(null);
  const [status, setStatus] = useState<Status | null>(null);

  const refreshStatus = useCallback(() => {
    void api.status().then(setStatus).catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    refreshStatus();
    const timer = setInterval(refreshStatus, 20_000);
    return () => clearInterval(timer);
  }, [refreshStatus]);

  // Send first-time users to the Character Studio — nothing works without it.
  // Only from Create: reels need an avatar file, not a cast, so redirecting out
  // of that tab would block the one thing that still works without a cast.
  useEffect(() => {
    if (status && !status.castLocked && tab === 'create') setTab('cast');
  }, [status?.castLocked]);

  const tabs: { id: Tab; label: string }[] = [
    { id: 'create', label: 'Create' },
    { id: 'cast', label: 'Cast' },
    { id: 'reels', label: 'Insta Reels' },
    { id: 'flow', label: 'Google Flow' },
    { id: 'photo', label: 'Photo Studio' },
    { id: 'clipping', label: 'Clipping' },
    { id: 'editor', label: 'Editor' },
  ];

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Cartoon Shorts Generator</h1>
          <p className="mt-1 text-sm text-cream/45">
Pick your cast and a background, paste a script, generate.
          </p>
        </div>
        <StatusBar status={status} />
      </header>

      <nav className="mb-6 flex gap-1 border-b border-[var(--color-edge)]">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              setTab(t.id);
              setOpenJob(null);
            }}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm transition-colors ${
              tab === t.id && !openJob
                ? 'border-[var(--color-clay)] text-cream'
                : 'border-transparent text-cream/45 hover:text-cream/75'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {openJob ? (
        <Review jobId={openJob} onBack={() => setOpenJob(null)} />
      ) : tab === 'cast' ? (
        <CastStudio
          onLocked={() => {
            refreshStatus();
            setTab('create');
          }}
        />
      ) : tab === 'reels' ? (
        <Reels />
      ) : tab === 'flow' ? (
        <Flow />
      ) : tab === 'photo' ? (
        <Photo />
      ) : tab === 'clipping' ? (
        <Clipping />
      ) : tab === 'editor' ? (
        <Editor />
      ) : (
        <Create status={status} onOpenJob={setOpenJob} />
      )}
    </div>
  );
}
