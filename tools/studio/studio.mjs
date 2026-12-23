// Живые картины: new | look | sheet | life | log | check | build. Правила — в README.md, одна страница.
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';

const here = import.meta.dirname, works = process.env.STUDIO_WORKS ?? resolve(here, '../../works');
const [cmd, id, ...a] = process.argv.slice(2);
const fail = (m) => { console.error(m); process.exit(1); };
const HELP = `node tools/studio/studio.mjs …
  new <имя>                          пустая картина в works/<имя>
  look <имя> [сек] [семя]            один кадр
  sheet <имя> <сек|занятие> [семя] [шаг] [сколько]   лист кадров подряд
  life <имя> [сек] [семя] [с какой]  видео
  log <имя> [сек] [семя]             что герой делал
  check <имя> [сек]                  все проверки, около минуты
  build <имя>                        works/<имя>/dist/index.html, посмотреть в браузере
  roblox <имя> [минут] [к/с] [семя]  works/<имя>/out/<имя>.rbxmx, запись для игры`;
if (!cmd || !id) fail(HELP);
if (!/^[a-z0-9_-]+$/.test(id)) fail('Имя папки — латиница, цифры, дефис.');
const dir = join(works, id);

if (cmd === 'new') {
  if (existsSync(dir)) fail(`works/${id} уже есть.`);
  cpSync(join(here, 'blank'), dir, { recursive: true, filter: (f) => !/[\\/](dist|out)$/.test(f) });
  console.log(`Готово: works/${id}. Движок скопирован внутрь: дальше эта картина ни от чего не зависит.\nНачни с src/painting.ts и src/look.ts, первый показ — один кадр: look ${id}`);
  process.exit();
}
if (!existsSync(join(dir, 'engine/frame.ts'))) fail(existsSync(dir) ? `works/${id} сделана до этого инструмента: у неё свои команды в works/${id}/tools.` : `Нет works/${id}. Создать: new ${id}`);
if (!existsSync(join(here, 'node_modules'))) fail('Сначала: cd tools/studio && npm ci');
const { build } = await import('esbuild');
mkdirSync(join(dir, 'dist'), { recursive: true }); mkdirSync(join(dir, 'out'), { recursive: true });

const tool = async (name) => {
  const outfile = join(dir, 'dist', name + '.mjs');
  await build({ entryPoints: [join(here, name + '.ts')], bundle: true, platform: 'node', format: 'esm', target: 'node22', outfile, logLevel: 'error', alias: { '@art': dir } });
  return outfile;
};
const run = (file, args, quiet) => new Promise((done) => {
  const p = spawn(process.execPath, [file, ...args.map(String)], { stdio: quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
  let text = ''; if (quiet) { p.stdout.on('data', (d) => (text += d)); p.stderr.on('data', (d) => (text += d)); }
  p.on('close', (code) => done({ code: code ?? 1, text: text.trim() }));
});
const page = async () => {
  const app = await build({ entryPoints: [join(dir, 'engine/page.ts')], bundle: true, format: 'iife', write: false, minify: true, target: 'es2020', logLevel: 'error' });
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  if (!html.includes('<!--APP-->')) fail('В index.html пропала строка <!--APP-->.');
  const text = html.replace('<!--APP-->', () => `<script>${app.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`);
  writeFileSync(join(dir, 'dist/index.html'), text);
  return `works/${id}/dist/index.html, ${(text.length / 1024).toFixed(0)} КБ`;
};
const out = (n) => join(dir, 'out', n);

if (cmd === 'build') console.log(await page());
else if (cmd === 'look') process.exitCode = (await run(await tool('render'), ['still', a[0] ?? 0, a[1] ?? 1, out('look.png')])).code;
else if (cmd === 'sheet') process.exitCode = (await run(await tool('render'), ['sheet', a[0] ?? 0, a[1] ?? 1, out('sheet.png'), a[2] ?? 4, a[3] ?? 20])).code;
else if (cmd === 'life') process.exitCode = (await run(await tool('render'), ['life', a[0] ?? 40, a[1] ?? 1, out('life.mp4'), a[2] ?? 0])).code;
else if (cmd === 'log') process.exitCode = (await run(await tool('render'), ['log', a[0] ?? 300, a[1] ?? 1])).code;
else if (cmd === 'roblox') process.exitCode = (await run(await tool('roblox'), [a[0] ?? 2, a[1] ?? 12, a[2] ?? 1, join(dir, 'out'), join(here, 'player.luau')])).code;
else if (cmd === 'check') {
  const t0 = Date.now(), file = await tool('check'), tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
  const all = await Promise.all([run(tsc, ['-p', dir], true), ...[1, 2, 3, 4].map((seed) => run(file, [seed, a[0] ?? 300, 50], true))]);
  const [types, ...lives] = all;
  console.log(types.code ? '✗ код:\n' + types.text : '✓ код без ошибок');
  for (const l of lives) console.log(l.text);
  console.log('✓ ' + (await page()));
  const red = all.filter((r) => r.code).length;
  console.log(red ? `Есть поломки (${red} из ${all.length}), ${((Date.now() - t0) / 1000).toFixed(0)} с.` : `Поломок не найдено, ${((Date.now() - t0) / 1000).toFixed(0)} с. Это не значит, что красиво: смотри глазами.`);
  process.exitCode = red ? 1 : 0;
} else fail(HELP);
