// ws ship <id> [--publish] [-m "message"] [--skip step,…] [--force]
// The whole release of one painting in one command [owner 29.11: «чтобы работал компьютер в основном… так и лимиты
// экономятся»]: render (cached, `ws render`), gate (`ws gate`), atlas (viewer-atlas.py), catalog (gallery-catalog.ts),
// covers (viewer/make-posters.mjs) and, with --publish, the gallery site (viewer/publish-pages.mjs --push).
// Each step runs as its own process; its whole output goes to .studio/ship-<id>.log and only one line of it reaches the
// screen, so a release costs a few lines to read instead of hundreds. The first failing step stops the release and
// prints its last lines. A step whose inputs did not change is skipped (render and gate have their own caches; the atlas
// is kept when it is newer than the frames, the cover when the atlas did not change); --force runs all. Nothing is committed: the summary names the gallery files that changed, for the author.
import { execFileSync, spawn } from 'node:child_process';
import { createWriteStream, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { ownFile, paintingDir, REPO, TOOLS } from '../paths';

type Step = {
  name: string;
  cmd: string;
  args: string[];
  pick?: (lines: string[]) => string | undefined;
  /** Run only if this says so (asked just before the step); otherwise the reason it is skipped. */
  skip?: () => string | undefined;
};

const node = (...a: string[]) => ({ cmd: process.execPath, args: ['--import', 'tsx', ...a] });

/** The steps of a release, in order. Exported for tests. */
export function shipSteps(id: string, publish: boolean, message?: string, force = false): Step[] {
  const steps: Step[] = [
    { name: 'render', ...node('studio/ws.ts', 'render', id, ...(force ? ['--force'] : [])) },
    { name: 'gate', ...node('studio/ws.ts', 'gate', id, ...(force ? ['--force'] : [])), pick: gateLine(id) },
    { name: 'atlas', cmd: 'python3', args: ['viewer-atlas.py', id], skip: () => (force ? undefined : atlasIsCurrent(id)) },
    // Облики картины (gallery.json → variants): их кадры и атласы нужны каталогу так же, как свои.
    ...variantIds(id).flatMap((v): Step[] => [
      { name: `render:${v}`, ...node('studio/ws.ts', 'render', v, ...(force ? ['--force'] : [])) },
      { name: `atlas:${v}`, cmd: 'python3', args: ['viewer-atlas.py', v], skip: () => (force ? undefined : atlasIsCurrent(v)) },
    ]),
    { name: 'catalog', ...node('gallery-catalog.ts') },
    // The cover sheet is lossy WebP and packing it again re-encodes all 75 covers (measured 29.11: up to 0.9 levels of
    // 255 on a third of their pixels per run), and a live frame is never the same twice. So the cover is taken again only
    // when the painting's atlas changed or it has no cover yet.
    { name: 'covers', cmd: process.execPath, args: ['viewer/make-posters.mjs', id], skip: () => (force ? undefined : coverIsCurrent(id)) },
  ];
  if (publish)
    steps.push({ name: 'publish', cmd: process.execPath, args: ['viewer/publish-pages.mjs', '-m', message ?? `Галерея: ${id}`, '--push'] });
  return steps;
}

/** One line for the gate: how many checks pass, and the first that does not. */
export const gateLine = (id: string) => (lines: string[]) => {
  const cached = lines.find((x) => x.startsWith(`= ${id}:`));
  if (cached) return cached.slice(2);
  const own = lines.filter((x) => new RegExp(`^\\s*[✓✗·] ${id}\\b`).test(x));
  const bad = own.filter((x) => x.trimStart().startsWith('✗'));
  const warn = own.filter((x) => x.trimStart().startsWith('·'));
  return `${own.length - bad.length - warn.length} checks pass` + (warn.length ? `, ${warn.length} warnings` : '') +
    (bad.length ? `, ${bad.length} fail: ${bad[0].trim()}` : '');
};

const newest = (dir: string): number =>
  !existsSync(dir) ? 0 : readdirSync(dir, { withFileTypes: true }).reduce((m, e) => {
    const p = join(dir, e.name);
    return Math.max(m, e.isDirectory() ? newest(p) : statSync(p).mtimeMs);
  }, 0);

/** The atlas is packed from the rendered frames (assets/creatures/<id>/, git-ignored, rewritten only by a real render)
 * and the painting's behavior: when it is newer than all of them and than the packer, packing again gives the same. */
function atlasIsCurrent(id: string) {
  const atlas = join(TOOLS, 'viewer', 'atlases', id, 'atlas.json');
  if (!existsSync(atlas)) return undefined;
  const inputs = Math.max(newest(join(REPO, 'assets', 'creatures', id)), statSync(join(TOOLS, 'viewer-atlas.py')).mtimeMs,
    existsSync(ownFile(id, '.behavior.json')) ? statSync(ownFile(id, '.behavior.json')).mtimeMs : 0);
  return inputs && statSync(atlas).mtimeMs > inputs ? 'newer than its frames, kept' : undefined;
}

/** Why the cover need not be taken again, or undefined when it must. */
function coverIsCurrent(id: string) {
  const posters = join(TOOLS, 'viewer', 'atlases', 'posters', 'posters.json');
  if (!existsSync(posters) || !JSON.parse(readFileSync(posters, 'utf8')).rects[id]) return undefined;
  const atlas = relative(REPO, join(TOOLS, 'viewer', 'atlases', id));
  const changed = execFileSync('git', ['status', '--porcelain', '--', atlas], { cwd: REPO, encoding: 'utf8' }).trim();
  return changed ? undefined : 'atlas unchanged, cover kept';
}

/** Ids of the painting's looks (`<id>.gallery.json` → variants), none when it has no gallery file. */
function variantIds(id: string): string[] {
  const file = ownFile(id, '.gallery.json');
  if (!existsSync(file)) return [];
  const own = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(own.variants) ? own.variants.map((v: { id: string }) => v.id) : [];
}

/** Is the painting on the gallery list: a `<id>.gallery.json` of its own, or a line of the old list in the catalog. */
export function inGallery(id: string) {
  if (existsSync(ownFile(id, '.gallery.json'))) return true;
  return readFileSync(join(TOOLS, 'gallery-catalog.ts'), 'utf8').includes(`['${id}',`);
}

function run(step: Step, log: NodeJS.WritableStream): Promise<{ code: number; lines: string[] }> {
  return new Promise((done) => {
    log.write(`\n=== ${step.name}: ${step.cmd} ${step.args.join(' ')}\n`);
    const p = spawn(step.cmd, step.args, { cwd: TOOLS, stdio: ['ignore', 'pipe', 'pipe'] });
    let text = '';
    const take = (b: Buffer) => {
      text += b.toString();
      log.write(b);
    };
    p.stdout.on('data', take);
    p.stderr.on('data', take);
    p.on('close', (code) => done({ code: code ?? 1, lines: text.split('\n').map((l) => l.trimEnd()).filter(Boolean) }));
  });
}

export async function shipCommand(args: string[]) {
  const opt = (n: string) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : undefined);
  const id = args.find((a, i) => !a.startsWith('-') && !['-m', '--skip'].includes(args[i - 1]));
  if (!id) throw new Error('usage: ws ship <id> [--publish] [-m "message"] [--skip render,gate,…] [--force]');
  if (!existsSync(ownFile(id, '.ts'))) throw new Error(`no painting ${id} (${relative(REPO, paintingDir(id))})`);
  if (!inGallery(id)) {
    console.log(`✗ ${id} ship: not on the gallery list. Write ${relative(REPO, ownFile(id, '.gallery.json'))}:` +
      ` {"color": "#2c3352"} (a dark backing colour; "name" defaults to the card's)`);
    process.exitCode = 1;
    return;
  }
  const skip = new Set((opt('--skip') ?? '').split(',').filter(Boolean));
  const steps = shipSteps(id, args.includes('--publish'), opt('-m'), args.includes('--force')).filter((s) => !skip.has(s.name));
  mkdirSync(join(TOOLS, '.studio'), { recursive: true });
  const logFile = join(TOOLS, '.studio', `ship-${id}.log`);
  const log = createWriteStream(logFile);
  const t0 = Date.now();
  const rows: string[] = [];
  let failed: { step: Step; lines: string[] } | null = null;
  for (const step of steps) {
    const why = step.skip?.();
    if (why) {
      rows.push(`· ${step.name.padEnd(8)}  0 s  ${why}`);
      continue;
    }
    const t = Date.now();
    const { code, lines } = await run(step, log);
    const sec = `${((Date.now() - t) / 1000).toFixed(0)} s`.padStart(5);
    const line = (step.pick?.(lines) ?? lines.at(-1) ?? '').trim().slice(0, 110);
    rows.push(`${code ? '✗' : '✓'} ${step.name.padEnd(8)}${sec}  ${line}`);
    if (code) {
      failed = { step, lines };
      break;
    }
  }
  await new Promise((r) => log.end(r));
  if (!failed && steps.some((s) => s.name === 'catalog')) {
    const catalog = JSON.parse(readFileSync(join(TOOLS, 'viewer', 'catalog.json'), 'utf8'));
    const entry = catalog.find((e: { id: string }) => e.id === id);
    if (!entry) {
      rows.push(`✗ catalog: ${id} is missing from viewer/catalog.json`);
      failed = { step: steps.find((s) => s.name === 'catalog')!, lines: [] };
    } else rows.push(`  ${id} in the gallery: ${entry.clips.length} clips, ${catalog.length} paintings on the list`);
  }
  const min = Math.floor((Date.now() - t0) / 60000),
    s = Math.round(((Date.now() - t0) % 60000) / 1000);
  console.log(`${failed ? '✗' : '✓'} ${id} ship: ${rows.filter((r) => r.startsWith('✓')).length}/${rows.filter((r) => /^[✓✗]/.test(r)).length} steps in ${min ? `${min} min ` : ''}${s} s`);
  for (const r of rows) console.log(r);
  if (!args.includes('--publish') && !failed) console.log('· publish  not run (add --publish to put the gallery site online)');
  if (failed) {
    for (const l of failed.lines.slice(-12)) console.log('    ' + l);
    process.exitCode = 1;
  }
  const changed = execFileSync('git', ['status', '--porcelain', '--', 'tools/creatures/viewer', relative(REPO, paintingDir(id))], {
    cwd: REPO,
    encoding: 'utf8',
  }).split('\n').filter(Boolean);
  if (changed.length) console.log(`  to commit: ${changed.length} files changed in the gallery and the painting folder`);
  console.log(`  log: ${relative(REPO, logFile)}`);
}
