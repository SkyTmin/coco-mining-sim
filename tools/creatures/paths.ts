// Where the paintings live. The tool (tools/creatures) and the paintings (paintings/<id>/ at the repository root) are
// separate parts [owner 29.11: «Инструмент это отдельная часть. А картины это картины»]: the tool is the program,
// a painting is a document made with it. Every tool command finds a painting's files through this module only.
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const TOOLS = import.meta.dirname;
export const REPO = join(TOOLS, '..', '..');
export const PAINTINGS = join(REPO, 'paintings');

const ID = /^[a-z][a-z0-9_]*$/;
export function paintingDir(id: string) {
  if (!ID.test(id)) throw new Error('invalid painting id: ' + id);
  return join(PAINTINGS, id);
}
/** A file of the painting by its name, e.g. paintingFile('kairos', 'kairos-poses.ts'). */
export const paintingFile = (id: string, name: string) => join(paintingDir(id), name);
/** The painting's own file `<id><suffix>`, e.g. ('kairos', '.studio.json') or ('kairos', '-poses.ts'). */
export const ownFile = (id: string, suffix: string) => paintingFile(id, id + suffix);
/** Dynamic import of a painting module by absolute path. */
export const importPainting = (file: string) => import(pathToFileURL(file).href);

/** Every painting: a folder holding `<id>.ts`. */
export function paintingIds() {
  if (!existsSync(PAINTINGS)) return [];
  return readdirSync(PAINTINGS)
    .filter((d) => ID.test(d) && existsSync(join(PAINTINGS, d, d + '.ts')))
    .sort();
}
/** The files of one painting, names only. */
/** Files of a painting, sub-folders included (`frames/idle/000.png` — pre-drawn frames are inputs too); cache and dot
 *  folders are skipped. Paths are relative to the painting's folder. */
export function paintingFiles(id: string) {
  const dir = paintingDir(id);
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  const visit = (rel: string) => {
    for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
      if (e.name.startsWith('.') || e.name === '__pycache__') continue;
      const path = rel ? rel + '/' + e.name : e.name;
      if (e.isDirectory()) visit(path);
      else out.push(path);
    }
  };
  visit('');
  return out.sort();
}

/** A file of a painting whose body became a body type: in its folder, or frozen in the tool library (bodies/base/). */
export function sourceFile(id: string, suffix: string) {
  const own = ownFile(id, suffix);
  return existsSync(own) ? own : join(TOOLS, 'bodies', 'base', id + suffix);
}

/** The background of a painting: its own scene in its folder, or a shared one of the tool catalog (scenes/). */
export function sceneFile(id: string, theme: string) {
  if (!/^[a-z][a-z0-9_-]*$/.test(theme)) throw new Error('invalid theme: ' + theme);
  const own = paintingFile(id, theme + '.ts');
  return existsSync(own) ? own : join(TOOLS, 'scenes', theme + '.ts');
}
