// The tool and the paintings are separate parts [owner 29.11: «Инструмент это отдельная часть. А картины это картины»].
// The tool's code never reaches into a painting's files: it finds a painting through paths.ts at run time, so a
// painting can be added, changed or removed without touching the program. Tests in test/ may use accepted paintings as
// fixtures; a painting's own tests live in its folder.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { TOOLS } from '../paths';

const skip = new Set(['node_modules', 'katorga', 'test', '.studio', 'vendor']);
function sources(dir: string, out: string[] = []) {
  for (const name of readdirSync(dir)) {
    const f = join(dir, name);
    if (statSync(f).isDirectory()) {
      if (!skip.has(name)) sources(f, out);
    } else if (/\.(ts|mjs|js)$/.test(name) && !name.endsWith('.min.js')) out.push(f);
  }
  return out;
}

test('no tool file imports a painting file', () => {
  const bad: string[] = [];
  for (const f of sources(TOOLS)) {
    const text = readFileSync(f, 'utf8');
    for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g))
      if (/(^|\/)paintings\//.test(m[1])) bad.push(relative(TOOLS, f) + ' → ' + m[1]);
  }
  assert.deepEqual(bad, []);
});

test('no painting reaches npm packages directly (paintings/ has no node_modules; use the tool parts)', () => {
  const root = join(TOOLS, '..', '..', 'paintings');
  const bad: string[] = [];
  for (const id of readdirSync(root))
    if (statSync(join(root, id)).isDirectory())
      for (const name of readdirSync(join(root, id)).filter((n) => n.endsWith('.ts'))) {
        const text = readFileSync(join(root, id, name), 'utf8');
        for (const m of text.matchAll(/^import (?!type)[^'"]*['"]([^'".][^'"]*)['"]/gm))
          if (!m[1].startsWith('node:')) bad.push(`${id}/${name} → ${m[1]}`);
      }
  assert.deepEqual(bad, []);
});
