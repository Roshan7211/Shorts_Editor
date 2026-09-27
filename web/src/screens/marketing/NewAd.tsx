import { useCallback, useEffect, useState } from 'react';
import { api, type AdJob, type FolderListing } from '../../api';
import { Banner, Button, Input, Panel, Spinner } from '../../ui';
import { Chip, Group } from './shared';

/* ------------------------------------------------------- folder browser --- */

function FolderBrowser({ onPick, onClose }: { onPick: (path: string) => void; onClose: () => void }) {
  const [listing, setListing] = useState<FolderListing | null>(null);
  const [error, setError] = useState<string | null>(null);
  const open = useCallback((path?: string) => {
    setError(null);
    api.browseFolder(path).then(setListing).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(() => open(), [open]);

  return (
    <div className="mt-3 rounded-lg border border-[var(--color-edge)] bg-[#131210] p-3">
      <div className="mb-2 flex flex-wrap gap-1.5">
        {listing?.shortcuts.map((s) => (
          <Chip key={s.path} onClick={() => open(s.path)} active={listing.path === s.path}>
            {s.label}
          </Chip>
        ))}
      </div>
      {error && <Banner kind="error">{error}</Banner>}
      {listing && (
        <>
          <div className="mb-2 flex items-center justify-between gap-3">
            <code className="truncate text-xs text-cream/60">{listing.path}</code>
            <div className="flex shrink-0 gap-2">
              {listing.parent && (
                <Button variant="ghost" onClick={() => open(listing.parent!)}>
                  ↑ Up
                </Button>
              )}
              <Button variant="primary" onClick={() => onPick(listing.path)}>
                Use this folder
              </Button>
              <Button variant="ghost" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
          <div className="grid max-h-72 grid-cols-2 gap-1 overflow-y-auto sm:grid-cols-3">
            {listing.dirs.map((d) => (
              <button
                key={d.path}
                type="button"
                onClick={() => open(d.path)}
                className="flex items-center gap-2 truncate rounded-md px-2 py-1.5 text-left text-sm text-cream/75 hover:bg-[var(--color-edge)]"
              >
                <span className={d.project ? 'text-[var(--color-amber)]' : 'text-cream/35'}>{d.project ? '◆' : '▸'}</span>
                <span className="truncate">{d.name}</span>
              </button>
            ))}
            {!listing.dirs.length && <p className="text-xs text-cream/40">No folders here.</p>}
          </div>
          <p className="mt-2 text-xs text-cream/35">◆ looks like a project (package.json, app.json, pubspec.yaml, .git…)</p>
        </>
      )}
    </div>
  );
}

/* --------------------------------------------------------------- new ad --- */

export function NewAd({ onCreated }: { onCreated: (job: AdJob) => void }) {
  const [folder, setFolder] = useState('');
  const [extra, setExtra] = useState('');
  const [browsing, setBrowsing] = useState<'folder' | 'extra' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (which: 'folder' | 'extra') => {
    setError(null);
    try {
      const chosen = await api.pickFolder();
      if (chosen) (which === 'folder' ? setFolder : setExtra)(chosen);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const scan = async () => {
    setBusy(true);
    setError(null);
    try {
      onCreated(await api.createAd(folder.trim(), extra.trim() ? [extra.trim()] : []));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel
      title="Make an ad for a project"
      subtitle="Choose any project folder on this Mac. It is only read, never changed: its name, description, icon, colours, fonts and pictures become the ad."
    >
      <div className="space-y-4">
        <Group label="Project folder">
          <div className="flex gap-2">
            <Input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="/Volumes/Personal/My App" />
            <Button onClick={() => void pick('folder')}>Choose…</Button>
            <Button variant="ghost" onClick={() => setBrowsing(browsing === 'folder' ? null : 'folder')}>
              Browse
            </Button>
          </div>
          {browsing === 'folder' && (
            <FolderBrowser onPick={(p) => { setFolder(p); setBrowsing(null); }} onClose={() => setBrowsing(null)} />
          )}
        </Group>
        <Group label="Extra pictures (optional)" hint="A folder outside the project — store screenshots in Downloads, photos, mockups.">
          <div className="flex gap-2">
            <Input value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="~/Downloads/App Store Screenshots" />
            <Button onClick={() => void pick('extra')}>Choose…</Button>
            <Button variant="ghost" onClick={() => setBrowsing(browsing === 'extra' ? null : 'extra')}>
              Browse
            </Button>
          </div>
          {browsing === 'extra' && (
            <FolderBrowser onPick={(p) => { setExtra(p); setBrowsing(null); }} onClose={() => setBrowsing(null)} />
          )}
        </Group>
        {error && <Banner kind="error">{error}</Banner>}
        <Button variant="primary" disabled={!folder.trim() || busy} onClick={() => void scan()}>
          {busy ? <span className="flex items-center gap-2"><Spinner /> Scanning…</span> : 'Scan project'}
        </Button>
      </div>
    </Panel>
  );
}
