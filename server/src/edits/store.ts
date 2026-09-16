import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../config.js';
import { bus } from '../events.js';
import type { EditProject, EditStage } from '../types.js';

/**
 * Edit projects are folders under output/ named `edit-*`, holding `edit.json`.
 *
 * Same scheme as every other job type here. The source clip lives inside the
 * folder rather than being referenced in place, so a project stays renderable
 * after whatever produced the clip has been deleted.
 */

const PREFIX = 'edit-';

export const editDir = (id: string) => path.join(PATHS.output, id);
export const editPath = (id: string, ...rest: string[]) => path.join(editDir(id), ...rest);
const editFile = (id: string) => editPath(id, 'edit.json');

export function newEditId(): string {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${PREFIX}${stamp}-${Math.random().toString(16).slice(2, 10)}`;
}

export function saveEdit(project: EditProject): EditProject {
  project.updatedAt = new Date().toISOString();
  fs.mkdirSync(editDir(project.id), { recursive: true });
  const tmp = editFile(project.id) + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(project, null, 2));
  fs.renameSync(tmp, editFile(project.id));
  return project;
}

/**
 * Defaults for fields added after a project was written.
 *
 * Projects are JSON on disk with no schema version, so every field added later
 * has to be filled in on read or an older project throws the moment something
 * touches it. Filling them here means one place to look rather than a guard at
 * every use site.
 */
/**
 * Styling that used to live on each caption and now lives on the project.
 *
 * A caption written before the change still carries these, and they win over
 * the shared style — so changing the font or size appeared to do nothing, with
 * no control left anywhere to explain why. They are stripped on read because
 * nothing can set them any more; `y` survives, since it still has a control.
 */
const LEGACY_CAPTION_FIELDS = [
  'size', 'colour', 'outline', 'outlineColour', 'font', 'animate',
  'italic', 'glow', 'align',
] as const;

function migrate(p: EditProject): EditProject {
  p.captions ??= [];
  p.captions = p.captions.map((c) => {
    const cleaned = { ...c } as Record<string, unknown>;
    for (const f of LEGACY_CAPTION_FIELDS) delete cleaned[f];
    return cleaned as unknown as typeof c;
  });
  p.effects ??= [];
  p.speeds ??= [];
  p.overlays ??= [];
  p.log ??= [];
  p.origin ??= null;
  p.muteEffects ??= false;
  p.muteOverlays ??= false;
  p.look ??= { id: 'none', strength: 1 };
  p.lut ??= null;
  p.focusBlur ??= { enabled: false, x: 0.5, y: 0.42, radius: 0.42, amount: 0.5 };
  p.captionStyle ??= {
    font: 'poppins', colour: 'white', size: 72,
    outline: 8, outlineColour: '0x101010', glow: 0,
    italic: false, align: 'centre', animate: true, y: 0.74,
  };
  return p;
}

export function loadEdit(id: string): EditProject | null {
  try {
    return migrate(JSON.parse(fs.readFileSync(editFile(id), 'utf8')) as EditProject);
  } catch {
    return null;
  }
}

export function listEdits(): EditProject[] {
  if (!fs.existsSync(PATHS.output)) return [];
  return fs
    .readdirSync(PATHS.output, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith(PREFIX))
    .map((e) => loadEdit(e.name))
    .filter((p): p is EditProject => p !== null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function deleteEdit(id: string) {
  if (!id.startsWith(PREFIX)) throw new Error(`Not an edit project: ${id}`);
  fs.rmSync(editDir(id), { recursive: true, force: true });
}

export function progress(
  project: EditProject,
  stage: EditStage,
  message: string,
  extra: { pct?: number; done?: boolean; error?: string } = {},
): EditProject {
  project.stage = stage;
  project.log.push({ at: new Date().toISOString(), stage, message });
  if (extra.error !== undefined) project.error = extra.error;
  // Reaching a good state clears the last failure. Without this a project that
  // failed once carries the error forever and the tab shows a stale banner over
  // a render that actually succeeded.
  else if (stage === 'ready' || stage === 'rendering') project.error = null;
  saveEdit(project);
  bus.publish({ jobId: project.id, stage, message, ...extra });
  return project;
}
