// Запись для Roblox: roblox <минут> <к/с> <семя> <папка>. Живьём такой кадр там не посчитать, поэтому жизнь записывается
// кусками от исходной позы до исходной позы, а проигрыватель player.luau складывает их в случайном порядке.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { constants, zstdCompressSync } from 'node:zlib';
import { H, W } from '@art/engine/camera';
import { Px } from '@art/engine/draw';
import { compose as usual, type Painting } from '@art/engine/frame';
import { len, sub, type V3 } from '@art/engine/math';
import painting from '@art/src/painting';

const art: Painting = painting, compose = art.compose ?? usual, [min, fps, seed] = process.argv.slice(2, 5).map(Number), dir = process.argv[5], player = process.argv[6];
if (W % 4) throw new Error('ширина холста должна делиться на 4');
if (24 % fps) throw new Error('к/с: 24, 12 или 8');
const N = W * H, step = 24 / fps, CH = 2 * fps, s = art.create(seed), px = new Px();
interface Take { tap: boolean; name: string; f: Uint32Array[] }
const count = new Map<number, number>(), takes: Take[] = [];
const shot = (): Uint32Array => { compose(s, px); const f = new Uint32Array(N); for (let k = 0, o = 0; k < N; k++, o += 4) { const c = (px.data[o] << 16) | (px.data[o + 1] << 8) | px.data[o + 2]; f[k] = c; count.set(c, (count.get(c) ?? 0) + 1); } return f; };
let from: Record<string, V3> | null = null, apart = 0, where = '';
/** От исходной позы до исходной позы, не короче 3 секунд; null — не дождались. */
const record = (tap: boolean, cap: number): Take | null => {
  const t: Take = { tap, name: '', f: [] }; let i = 0;
  if (tap) s.poke?.([0, 0, 0]);
  while (i < cap * 24) { s.tick(); if (i++ % step === 0) t.f.push(shot()); if (s.now && !t.name.includes(s.now)) t.name += (t.name ? ', ' : '') + s.now; if (i > 72 && s.home) { meet(); return t; } }
  return null;
};
const meet = () => { const m = s.marks(); if (!from) { from = m; return; } for (const k in m) if (from[k]) { const d = len(sub(m[k], from[k])); if (d > apart) { apart = d; where = `${k}, ${s.now} @${s.T.toFixed(1)}`; } } };

const looped = s.home !== undefined, warn: string[] = [];
if (!looped) {
  while (s.T < 3) s.tick();
  const t: Take = { tap: false, name: 'подряд', f: [] }; for (let i = 0; i < min * 60 * 24; i++) { s.tick(); if (i % step === 0) t.f.push(shot()); } takes.push(t);
  warn.push('у картины нет home: в игре один и тот же кусок по кругу, а не живая жизнь');
} else {
  while (!s.home && s.T < 120) s.tick();
  if (!s.home) throw new Error('за 2 минуты герой ни разу не встал в исходную позу (home)');
  meet();
  for (let sec = 0; sec < min * 60; ) { const t = record(false, 90); if (!t) throw new Error(`герой не вернулся в исходную позу за 90 с: ${s.now} @${s.T.toFixed(1)}`); takes.push(t); sec += t.f.length / fps; }
  if (s.poke) for (let i = 0; i < 2; i++) { const t = record(true, 30); if (t) takes.push(t); else { warn.push('после касания герой не вернулся в исходную позу за 30 с: касания в записи нет'); break; } }
  if (apart > 6) warn.push(`исходная поза каждый раз разная, на стыке будет скачок: до ${apart.toFixed(0)} (${where})`);
}
// не больше 256 цветов: редкие уходят к ближайшему
const all = [...count].sort((a, b) => b[1] - a[1]), pal = all.slice(0, 256).map((e) => e[0]), at = new Map<number, number>(pal.map((c, i) => [c, i])); let far = 0, tot = 0;
for (const [c, n] of all) { tot += n; if (at.has(c)) continue; let b = 0, bd = 1e9; pal.forEach((t, i) => { const d = ((c >> 16) - (t >> 16)) ** 2 + (((c >> 8) & 255) - ((t >> 8) & 255)) ** 2 + ((c & 255) - (t & 255)) ** 2; if (d < bd) { bd = d; b = i; } }); at.set(c, b); if (bd > 300) far += n; }
if (far > tot * 0.002) warn.push(`цветов ${all.length}, влезает 256: заметно изменилось ${((100 * far) / tot).toFixed(1)}% точек`);
const palette = Buffer.alloc(1024); pal.forEach((c, i) => palette.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4));

const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
let ref = 0, raw = 0, bytes = 0, frames = 0; const items: string[] = [], spec: string[] = [], PART = 190000;
const mod = (name: string, src: string) => `<Item class="ModuleScript" referent="R${ref++}"><Properties><string name="Name">${name}</string><ProtectedString name="Source">${esc(src)}</ProtectedString></Properties></Item>`;
for (const t of takes) {
  const chunks: string[] = [];
  for (let i = 0; i < t.f.length; i += CH) {
    const part = t.f.slice(i, i + CH), b = Buffer.alloc(part.length * N); part.forEach((f, j) => { for (let k = 0; k < N; k++) b[j * N + k] = at.get(f[k])!; });
    const z = zstdCompressSync(b, { params: { [constants.ZSTD_c_compressionLevel]: 12, [constants.ZSTD_c_windowLog]: 22 } }), text = z.toString('base64'), names: string[] = [];
    for (let o = 0; o < text.length; o += PART) { const n = `D${items.length + 1}`; items.push(mod(n, `return "${text.slice(o, o + PART)}"`)); names.push(`"${n}"`); }
    raw += b.length; bytes += z.length; frames += part.length; chunks.push(`{ n = ${part.length}, d = { ${names.join(', ')} } }`);
  }
  spec.push(`\t{ tap = ${t.tap}, name = ${JSON.stringify(t.name)}, chunks = { ${chunks.join(', ')} } },`);
}
const info = `return {\n\ttitle = ${JSON.stringify(art.title)}, w = ${W}, h = ${H}, fps = ${fps},\n\tpalette = "${palette.toString('base64')}",\n\ttakes = {\n${spec.join('\n')}\n\t},\n}`;
const id = dir.replace(/\/out$/, '').split('/').at(-1)!, file = join(dir, `${id}.rbxmx`);
writeFileSync(file, `<roblox version="4"><Item class="Folder" referent="ROOT"><Properties><string name="Name">${id}</string></Properties>${mod('Player', readFileSync(player, 'utf8'))}${mod('Info', info)}<Item class="Folder" referent="DATA"><Properties><string name="Name">Data</string></Properties>${items.join('')}</Item></Item></roblox>`);
// для самопроверки: те же кадры несжатыми, чтобы сравнить с тем, что нарисует проигрыватель
if (process.env.STUDIO_DUMP) writeFileSync(process.env.STUDIO_DUMP, Buffer.concat(takes.flatMap((t) => t.f.map((f) => { const b = Buffer.alloc(N * 4); f.forEach((c, k) => { palette.copy(b, k * 4, at.get(c)! * 4, at.get(c)! * 4 + 4); }); return b; }))));
const mb = bytes / 1048576, sec = frames / fps;
console.log(`${file}\n${sec.toFixed(0)} с, ${takes.filter((t) => !t.tap).length} кусков${takes.some((t) => t.tap) ? ' и касание' : ''}, ${fps} к/с, цветов ${all.length}; весит ${mb.toFixed(1)} МБ, минута ${((mb / sec) * 60).toFixed(1)} МБ`);
if ((mb / sec) * 60 > 4) warn.push('тяжело: больше 4 МБ на минуту. Весит то, что шевелится: трава, волны и шум на весь экран дороже самого героя');
for (const w of warn) console.log('⚠ ' + w);
