import { Router } from 'express';
import path from 'node:path';
import { PATHS, STYLE_PRESETS, ENV, VIDEO } from '../config.js';
import {
  MAX_CAST, VOICE_POOL,
  getCast, saveCast, newCharacter, upsertMember, removeMember,
  getChannel, saveChannel, availableAvatars,
} from '../settings.js';
import { isFfmpegAvailable } from '../ffmpeg/run.js';
import { isPiperAvailable, listVoices, synthesize } from '../providers/tts.js';
import type { CharacterConfig } from '../types.js';

/** Cast Studio + Channel Config — the one-time setup surfaces. */
export const setupRouter = Router();

setupRouter.get('/status', async (_req, res) => {
  const cast = getCast();
  res.json({
    ffmpeg: await isFfmpegAvailable(),
    piper: isPiperAvailable(),
    voices: listVoices(),
    clipProvider: ENV.clipProvider,
    youtube: Boolean(ENV.youtubeClientId && ENV.youtubeClientSecret),
    castLocked: Boolean(cast.lockedAt),
    castSize: cast.members.length,
    maxCast: MAX_CAST,
    durationTarget: { min: VIDEO.minSeconds, max: VIDEO.maxSeconds },
  });
});

setupRouter.get('/style-presets', (_req, res) => res.json(STYLE_PRESETS));
setupRouter.get('/voices', (_req, res) => res.json({ voices: listVoices(), pool: VOICE_POOL }));

/**
 * VRM files available to assign. There is no gender field in the VRM spec, so
 * which avatar suits which character has to be chosen explicitly — assigning
 * by list order is what previously put a boy's voice on a girl's model.
 */
setupRouter.get('/avatars', (_req, res) => res.json({ avatars: availableAvatars() }));

setupRouter.get('/cast', (_req, res) => res.json(getCast()));

/** Style belongs to the whole cast — everyone shares one look. */
setupRouter.put('/cast/style', (req, res) => {
  const id = String(req.body?.stylePresetId ?? '');
  if (!STYLE_PRESETS.some((p) => p.id === id)) {
    return res.status(400).json({ error: 'Unknown style preset.' });
  }
  res.json(saveCast({ stylePresetId: id }));
});

setupRouter.post('/cast/members', (_req, res) => {
  const cast = getCast();
  if (cast.members.length >= MAX_CAST) {
    return res
      .status(400)
      .json({ error: `A cast larger than ${MAX_CAST} loses visual consistency.` });
  }
  res.status(201).json(upsertMember(newCharacter(cast.members.length)));
});

setupRouter.patch('/cast/members/:id', (req, res) => {
  const existing = getCast().members.find((m) => m.id === req.params.id);
  if (!existing) return res.status(404).json({ error: 'Cast member not found.' });

  const { name, description, persona, voice, voiceRate, kind, avatar } = req.body ?? {};
  const updated: CharacterConfig = {
    ...existing,
    ...(name !== undefined && { name: String(name) }),
    ...(description !== undefined && { description: String(description) }),
    ...(persona !== undefined && { persona: String(persona) }),
    ...(voice !== undefined && { voice: String(voice) }),
    ...(voiceRate !== undefined && { voiceRate: Number(voiceRate) || 1 }),
    ...(kind !== undefined && ['boy', 'girl', 'creature'].includes(String(kind))
      && { kind: String(kind) as CharacterConfig['kind'] }),
    ...(avatar !== undefined && { avatar: String(avatar) }),
  };
  res.json(upsertMember(updated));
});

setupRouter.delete('/cast/members/:id', (req, res) => {
  res.json(removeMember(req.params.id));
});

/** Short sample so you can hear a voice before committing to it. */
setupRouter.post('/cast/members/:id/voice-preview', async (req, res) => {
  try {
    const member = getCast().members.find((m) => m.id === req.params.id);
    if (!member) return res.status(404).json({ error: 'Cast member not found.' });

    const file = `voice-${member.id}.wav`;
    await synthesize({
      text:
        String(req.body?.text ?? '') ||
        `Hi, I'm ${member.name || 'your character'}. This is what I sound like.`,
      destPath: path.join(PATHS.config, file),
      voice: String(req.body?.voice ?? member.voice),
      lengthScale: Number(req.body?.voiceRate ?? member.voiceRate) || 1,
    });
    res.json({ url: `/media/_config/${file}?v=${Date.now()}` });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

/**
 * Freezes the cast that every future job inherits. A character now only needs a
 * name and a VRM file — there is nothing to generate.
 */
setupRouter.post('/cast/lock', (_req, res) => {
  const cast = getCast();
  if (!cast.members.length) {
    return res.status(400).json({ error: 'Add at least one character before locking.' });
  }
  const incomplete = cast.members.filter((m) => !m.name.trim() || !m.avatar);
  if (incomplete.length) {
    return res.status(400).json({
      error: `${incomplete.length} character(s) still need a name and an avatar. ` +
        'Drop .vrm files into assets/avatars and pick one for each.',
    });
  }
  res.json(saveCast({ lockedAt: new Date().toISOString() }));
});

setupRouter.post('/cast/unlock', (_req, res) => res.json(saveCast({ lockedAt: null })));

setupRouter.get('/channel', (_req, res) => res.json(getChannel()));

setupRouter.put('/channel', (req, res) => {
  const { niche, tone, audience, avoid, topicQueue } = req.body ?? {};
  res.json(
    saveChannel({
      ...(niche !== undefined && { niche: String(niche) }),
      ...(tone !== undefined && { tone: String(tone) }),
      ...(audience !== undefined && { audience: String(audience) }),
      ...(avoid !== undefined && { avoid: String(avoid) }),
      ...(Array.isArray(topicQueue) && { topicQueue: topicQueue.map(String) }),
    }),
  );
});
