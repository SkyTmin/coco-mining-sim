// Самопроверка: пустая картина проходит, а каждая нарочная поломка ловится. node test.mjs
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const here = import.meta.dirname, works = mkdtempSync(join(tmpdir(), 'studio-')), env = { ...process.env, STUDIO_WORKS: works };
const cli = (...a) => new Promise((done) => { const p = spawn(process.execPath, [join(here, 'studio.mjs'), ...a], { env }); let t = ''; p.stdout.on('data', (d) => (t += d)); p.stderr.on('data', (d) => (t += d)); p.on('close', (code) => done({ code, t })); });
const BALL = "part('шар', [ell([0, 0, 24], basis(0), [24, 24, 24], GREY)])", MARK = '{ шар: [0, 0, 24] }';
const second = (at) => [[BALL, `[...${BALL}, ...part('палка', [ell(${at}, basis(0), [10, 10, 10], GREY)])]`]];
const cases = {
  empty: [[], null],
  apart: [second('[60, 0, 10]'), null],
  joined: [[...second('[20, 0, 24]'), ['joined: []', "joined: [['шар', 'палка']]"]], null],
  leap: [[[MARK, '{ шар: [this.T % 2 < 1 ? 0 : 60, 0, 24] }'], ["now = 'пусто';", "now = 'пусто'; leap = true;"]], null],
  clip: [second('[20, 0, 24]'), 'проходит насквозь'],
  fat: [second('[31, 0, 24]').map(([a, b]) => [a, b.replace('[10, 10, 10]', '[16, 16, 16]')]), 'проходит насквозь'],
  touch: [second('[36, 0, 14]').map(([a, b]) => [a, b.replace('[10, 10, 10]', '[14, 14, 14]')]), null],
  line: [[['  back(', "  lines(): Record<string, V3[]> { return { леска: [[-40, 0, 24], [0, 0, 24], [40, 0, 24]] }; }\n  back("]], 'проходит насквозь'],
  ground: [[['[0, 0, 24], basis', '[0, 0, 10], basis']], 'земля'],
  noname: [[["part('шар', [ell([0, 0, 24], basis(0), [24, 24, 24], GREY)])", '[ell([0, 0, 24], basis(0), [24, 24, 24], GREY)]']], 'без имени'],
  random: [[['[24, 24, 24], GREY', '[24, 24, 20 + Math.random() * 4], GREY']], 'не совпал'],
  shiver: [[[MARK, '{ шар: [Math.round(this.T * 24) % 2 * 3, 0, 24] }']], 'дрожь'],
  jump: [[[MARK, '{ шар: [this.T % 2 < 1 ? 0 : 60, 0, 24] }']], 'рывок'],
  lost: [[[MARK, '{ шар: [this.T > 5 ? NaN : 0, 0, 24] }']], 'улетела'],
  away: [[[MARK, '{ шар: [900, 0, 24] }']], 'не видно'],
  slide: [[['  back(', '  feet(): V3[] { return [[(this.T % 10) * 40, 0, 0]]; }\n  back(']], 'ступни едут'],
  types: [[["now = 'пусто'", 'now = 5']], 'код:'],
};
let bad = 0; const say = (ok, name, t = '') => { console.log(ok ? '✓' : '✗', name, ok ? '' : '\n' + t); if (!ok) bad++; };
try {
  const run = async ([id, [edits, want]]) => {
    await cli('new', id); const f = join(works, id, 'src/painting.ts'); let s = readFileSync(f, 'utf8');
    for (const [a, b] of edits) { if (!s.includes(a)) throw new Error(`${id}: в пустой картине нет «${a}»`); s = s.replace(a, () => b); }
    writeFileSync(f, s);
    const r = await cli('check', id, '12');
    say(want ? r.code === 1 && r.t.includes(want) : r.code === 0, want ? `${id}: поймано «${want}»` : `${id}: проходит`, r.t);
  };
  const q = Object.entries(cases); await Promise.all([0, 1].map(async () => { while (q.length) await run(q.shift()); }));
  say((await cli('new', 'empty')).code === 1, 'new не затирает готовую картину');
  const page = readFileSync(join(works, 'empty/dist/index.html'), 'utf8'); say(page.includes('<script>') && !page.includes('<!--APP-->'), 'страница собирается одним файлом');
  // запись для Roblox и проигрыватель в настоящем Luau
  await cli('new', 'rbx'); const rf = join(works, 'rbx/src/painting.ts'), raw = join(works, 'rbx.raw'); let rs = readFileSync(rf, 'utf8');
  const swap = (a, b) => { if (!rs.includes(a)) throw new Error(`rbx: нет «${a}»`); rs = rs.replace(a, () => b); };
  // герой на полосатом фоне, который ползёт по кругу; тряска и вспышка в каждом куске, после касания мечется всё быстрее
  swap('  tick(): void { this.T += 1 / 24; }', `  t = 0; n = 0; q = 0; up = false; home = true; shift: [number, number] = [0, 0]; flash = 0;
  tick(): void {
    this.T += 1 / 24; this.q++; this.t += 1 / 24; this.home = false; const len = 4 + 2 * (this.n % 3), k = Math.round(this.t * 24);
    this.shift = k > 30 && k < 40 ? [k % 5 - 2, 3 - k % 7] : [0, 0]; this.flash = k > 50 && k < 58 ? (58 - k) / 9 : 0;
    if (k >= len * 24) { this.t = 0; this.n++; this.home = true; this.up = false; }
  }
  poke(): void { this.up = true; }
  static bg(px: Px, t: number): void { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) px.set(x, y, (x + y + Math.round(t * 24)) % 48 < 24 ? [200, 180, 160] : [90, 120, 150]); }`);
  swap('ell([0, 0, 24]', 'ell([this.up ? 170 * Math.sin(this.t * this.t * 6) * Math.sin((this.t / (4 + 2 * (this.n % 3))) * 3.1416) : Math.sin((this.t / (4 + 2 * (this.n % 3))) * 6.2832) * (40 + this.n * 7), 0, this.up ? 24 + Math.sin((this.t / (4 + 2 * (this.n % 3))) * 3.1416) * 50 : 24]');
  rs = rs.replace(/  back\(px: Px\): void \{\n.*\n  \}/, '  back(px: Px): void { Empty.bg(px, (this.q % 48) / 24); }');
  swap('joined: []', 'joined: [], loop: { sec: 2, n: 1, paint: (px: Px, t: number) => Empty.bg(px, t) }');
  writeFileSync(rf, rs); env.STUDIO_DUMP = raw; const rec = await cli('roblox', 'rbx', '0.4', '12'); say(rec.code === 0 && rec.t.includes('касание') && !rec.t.includes('⚠') && +/закрыто (\d+)%/.exec(rec.t)?.[1] > 85, 'запись для Roblox: ' + (rec.t.split('\n')[1] ?? ''), rec.t);
  const lune = spawnSync(process.env.LUNE ?? 'lune', ['run', join(here, 'player.test.luau'), join(works, 'rbx/out/rbx.rbxmx'), raw, '300'], { encoding: 'utf8' });
  if (lune.error) say(false, 'проигрыватель Luau НЕ проверен: нет lune (версия в rokit.toml), путь можно дать через LUNE=…'); else say(lune.status === 0, 'проигрыватель Luau: ' + lune.stdout.trim(), lune.stderr);
  const rules = readFileSync(join(here, 'README.md'), 'utf8'); say(rules.length < 6000, `правила — одна страница (${rules.length} из 6000 знаков)`);
  const { build } = await import('esbuild'), mv = join(works, 'move.mjs');
  await build({ entryPoints: [join(here, 'move.test.ts')], bundle: true, platform: 'node', format: 'esm', outfile: mv, logLevel: 'error', alias: { '@art': join(here, 'blank') } });
  const m = spawnSync(process.execPath, [mv], { encoding: 'utf8' }); say(m.status === 0, 'физика: ступни, верёвка, пружины', m.stdout + m.stderr);
  execFileSync(process.execPath, [join(here, 'node_modules/typescript/bin/tsc'), '-p', here], { stdio: 'inherit' }); say(true, 'код инструмента без ошибок');
} finally { rmSync(works, { recursive: true, force: true }); }
console.log(bad ? `Не прошло: ${bad}` : 'Всё ловится.'); process.exitCode = bad ? 1 : 0;
