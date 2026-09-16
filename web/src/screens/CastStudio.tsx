import { useEffect, useState } from 'react';
import { api, type Cast, type Character, type StylePreset } from '../api';
import { Banner, Button, Field, Input, Panel, Spinner, TextArea } from '../ui';

/**
 * One-time setup for the whole cast. Each member gets their own look, seed and
 * voice; the art style is shared so the cast reads as one show.
 */
export function CastStudio({ onLocked }: { onLocked: () => void }) {
  const [cast, setCast] = useState<Cast | null>(null);
  const [presets, setPresets] = useState<StylePreset[]>([]);
  const [voices, setVoices] = useState<string[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [maxCast, setMaxCast] = useState(4);

  useEffect(() => {
    void (async () => {
      const [c, p, v, s] = await Promise.all([
        api.getCast(),
        api.stylePresets(),
        api.listVoices(),
        api.status(),
      ]);
      setCast(c);
      setPresets(p);
      setVoices(v.voices);
      setMaxCast(s.maxCast);
    })().catch((e) => setError(String(e.message ?? e)));
  }, []);

  const run = async (id: string, fn: () => Promise<void>) => {
    setBusyId(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusyId(null);
    }
  };

  if (!cast) return <Panel>Loading…</Panel>;

  const full = cast.members.length >= maxCast;

  return (
    <div className="space-y-5">
      <Panel
        title="Cast Studio"
        subtitle="Set this up once. Every Short inherits the whole cast."
        actions={
          <>
            <Button
              onClick={() => void run('add', async () => setCast(await api.addMember()))}
              disabled={full || busyId !== null}
            >
              Add character
            </Button>
            <Button
              variant="primary"
              onClick={() =>
                void run('lock', async () => {
                  setCast(await api.lockCast());
                  onLocked();
                })
              }
              disabled={busyId !== null || cast.members.length === 0}
            >
              Lock cast
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Art style" hint="Shared by everyone — this is the channel's look.">
            <div className="grid gap-2 sm:grid-cols-4">
              {presets.map((p) => (
                <button
                  key={p.id}
                  onClick={() =>
                    void run('style', async () => setCast(await api.setCastStyle(p.id)))
                  }
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    cast.stylePresetId === p.id
                      ? 'border-[var(--color-clay)] bg-[#221f1c]'
                      : 'border-[var(--color-edge)] hover:border-cream/25'
                  }`}
                >
                  <div className="text-sm font-medium">{p.name}</div>
                  <div className="mt-2 flex gap-1">
                    {p.palette.map((c) => (
                      <span
                        key={c}
                        className="size-4 rounded-sm ring-1 ring-black/40"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </button>
              ))}
            </div>
          </Field>

          {error && <Banner kind="error">{error}</Banner>}

          {cast.lockedAt ? (
            <Banner kind="info">
              Cast locked · {cast.members.length} character
              {cast.members.length === 1 ? '' : 's'}. Changing anything below unlocks it.
            </Banner>
          ) : (
            <Banner kind="warn">
              Give every character a name, a description, and a generated reference sheet, then
              press Lock cast. Two characters produce dialogue; one produces monologue.
            </Banner>
          )}
        </div>
      </Panel>

      {cast.members.map((m, i) => (
        <MemberCard
          key={m.id}
          member={m}
          index={i}
          voices={voices}
          busy={busyId === m.id}
          disabled={busyId !== null}
          onChange={(next) => setCast(next)}
          onError={setError}
        />
      ))}

      {cast.members.length === 0 && (
        <Panel>
          <p className="text-sm text-cream/50">
            No characters yet. Add one to get started — two works best for comedy.
          </p>
        </Panel>
      )}
    </div>
  );
}

function MemberCard({
  member,
  index,
  voices,
  busy,
  disabled,
  onChange,
  onError,
}: {
  member: Character;
  index: number;
  voices: string[];
  busy: boolean;
  disabled: boolean;
  onChange: (cast: Cast) => void;
  onError: (msg: string | null) => void;
}) {
  const [draft, setDraft] = useState(member);
  const [preview, setPreview] = useState<string | null>(
    member.referenceImage ? `/media/_config/${member.referenceImage}` : null,
  );
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);

  const guard = async (fn: () => Promise<void>) => {
    onError(null);
    try {
      await fn();
    } catch (e) {
      onError(e instanceof Error ? e.message : String(e));
    }
  };

  const save = (patch: Partial<Character>) =>
    guard(async () => {
      const next = { ...draft, ...patch };
      setDraft(next);
      onChange(await api.updateMember(member.id, patch));
    });

  return (
    <Panel
      title={`${index === 0 ? 'Lead' : `Character ${index + 1}`}${draft.name ? ` — ${draft.name}` : ''}`}
      actions={
        <Button
          variant="danger"
          onClick={() => void guard(async () => onChange(await api.deleteMember(member.id)))}
          disabled={disabled}
        >
          Remove
        </Button>
      }
    >
      <div className="grid gap-5 lg:grid-cols-[1fr_220px]">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" hint="The writer uses this to assign lines.">
              <Input
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                onBlur={(e) => void save({ name: e.target.value })}
                placeholder="Bruno"
              />
            </Field>
            <Field label="Personality" hint="Drives how they talk, not how they look.">
              <Input
                value={draft.persona}
                onChange={(e) => setDraft({ ...draft, persona: e.target.value })}
                onBlur={(e) => void save({ persona: e.target.value })}
                placeholder="confidently wrong about everything"
              />
            </Field>
          </div>

          <Field
            label="Appearance"
            hint="Strong silhouette beats fine detail. Keep it under about 25 words."
          >
            <TextArea
              rows={3}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              onBlur={(e) => void save({ description: e.target.value })}
              placeholder="a stout brown bear in a too-small hi-vis vest and tiny round sunglasses"
            />
          </Field>

          <div className="grid gap-4 sm:grid-cols-[1fr_140px_auto]">
            <Field label="Voice">
              <select
                value={draft.voice}
                onChange={(e) => void save({ voice: e.target.value })}
                className="w-full rounded-lg border border-[var(--color-edge)] bg-[#131210] px-3 py-2 text-sm"
              >
                {voices.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Pace" hint=">1 slower">
              <Input
                type="number"
                step="0.05"
                min="0.7"
                max="1.4"
                value={draft.voiceRate}
                onChange={(e) => setDraft({ ...draft, voiceRate: Number(e.target.value) })}
                onBlur={(e) => void save({ voiceRate: Number(e.target.value) || 1 })}
              />
            </Field>
            <div className="flex items-end">
              <Button
                onClick={() =>
                  void guard(async () => {
                    const { url } = await api.previewVoice(member.id, {
                      voice: draft.voice,
                      voiceRate: draft.voiceRate,
                    });
                    setVoiceUrl(url);
                  })
                }
                disabled={disabled}
              >
                Hear voice
              </Button>
            </div>
          </div>

          {voiceUrl && <audio key={voiceUrl} src={voiceUrl} controls autoPlay className="w-full" />}

          <Button
            onClick={() =>
              void guard(async () => {
                const r = await api.previewMember(member.id, { description: draft.description });
                onChange(r.cast);
                setDraft(r.member);
                setPreview(`${r.previewUrl}?v=${Date.now()}`);
              })
            }
            disabled={disabled || !draft.description.trim()}
          >
            {busy ? <Spinner /> : null} {member.referenceImage ? 'Reroll look' : 'Generate look'}
          </Button>
        </div>

        <div>
          {preview ? (
            <img
              src={preview}
              alt={`${draft.name} reference`}
              className="w-full rounded-lg border border-[var(--color-edge)]"
            />
          ) : (
            <div className="flex aspect-[9/16] items-center justify-center rounded-lg border border-dashed border-[var(--color-edge)] text-xs text-cream/35">
              No look yet
            </div>
          )}
          {member.seed > 0 && (
            <p className="mt-1.5 text-center text-[10px] text-cream/35">seed {member.seed}</p>
          )}
        </div>
      </div>
    </Panel>
  );
}
