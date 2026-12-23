// Запись для Roblox: roblox <минут> <к/с> <семя> <папка> <player.luau>. Живьём такой кадр там не посчитать, поэтому жизнь
// записывается кусками от исходной позы до исходной позы, а проигрыватель складывает их в случайном порядке.
// Сначала жизнь проживается без рисования, потом кадры рисуют помощники: каждый живёт ту же жизнь и берёт свою долю.
// Фон, который ходит по кругу (loop), лежит отдельно и один раз; в кусках — только то, что от него отличается. Сжимает codec.ts.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { H, W } from '@art/engine/camera';
import { Px } from '@art/engine/draw';
import { compose as usual, type Painting } from '@art/engine/frame';
import { len, sub, type V3 } from '@art/engine/math';
import painting from '@art/src/painting';
import { codecWorker, pack as press, type Track } from './codec';

const art: Painting = painting, compose = art.compose ?? usual, [min, fps, seed] = process.argv.slice(2, 5).map(Number), dir = process.argv[5], player = process.argv[6];
if (W % 4) throw new Error('ширина холста должна делиться на 4');
if (24 % fps) throw new Error('к/с: 24, 12 или 8');
const N = W * H, step = 24 / fps, CH = 2 * fps, s = art.create(seed), px = new Px(), LT = art.loop ? art.loop.sec * 24 : step, LF = LT / step;
if (LT % (2 * 24) && art.loop) throw new Error('круг фона — чётное число секунд');

// ——— цвета: каждому новому номер, лишние потом уйдут к ближайшему ———
// Мягкие сияния дают десятки тысяч оттенков: после первых FINE почти одинаковые считаем одним, глазу разницы нет.
const FINE = 6000, ids = new Map<number, number>(), seen: number[] = [];
const pack = (): Uint16Array => {
  const f = new Uint16Array(N);
  for (let k = 0, o = 0; k < N; k++, o += 4) { const c = (px.data[o] << 16) | (px.data[o + 1] << 8) | px.data[o + 2]; let i = ids.get(c); if (i === undefined) { if (seen.length < FINE) { i = seen.length; seen.push(c); } else { const d = (c & 0xf8f8f8) | 0x040404; i = ids.get(d); if (i === undefined) { i = seen.length; ids.set(d, i); seen.push(d); } } ids.set(c, i); } f[k] = i; }
  return f;
};
type Job = { frames: number[]; pokes: number[] };
if (!isMainThread && workerData.codec) codecWorker();
else if (!isMainThread) {
  const { frames, pokes } = workerData as Job; let n = 0;
  for (const at of frames) { while (n < at) { if (pokes.includes(n)) s.poke?.([0, 0, 0]); s.tick(); n++; } compose(s, px); const f = pack(); parentPort!.postMessage({ at, f }, [f.buffer as ArrayBuffer]); }
  parentPort!.postMessage({ seen });
} else await main();

async function main(): Promise<void> {
const loops: Uint16Array[][] = [];
for (let k = 0; art.loop && k < art.loop.n; k++) loops.push(Array.from({ length: LF }, (_, i) => { px.z.fill(1e9); px.obj.fill(0); art.loop!.paint(px, (i * step) / 24, k); return pack(); }));

// ——— запись ———
interface Shot { at: number; f: Uint16Array; c: number[]; dx: number; dy: number; flash: number }
interface Take { tap: boolean; name: string; at: number; f: Shot[] } // at — такт исходной позы: кадры считаются от него
const takes: Take[] = [], warn: string[] = [], pokes: number[] = [], none = new Uint16Array(0);
let n = 0, from: Record<string, V3> | null = null, apart = 0, where = '';
const go = (t?: Take) => {
  s.tick(); n++;
  if (!t) return;
  if ((n - t.at) % step === 0) { const [dx, dy] = s.shift ?? [0, 0]; t.f.push({ at: n, f: none, c: [], dx, dy, flash: Math.round((s.flash ?? 0) * 255) }); }
  if (!t.name.split(', ').includes(s.now)) t.name += (t.name ? ', ' : '') + s.now;
};
const meet = () => {
  if (art.loop && n % LT) throw new Error(`исходная поза не на стыке круга фона: такт ${n}, круг ${LT}`);
  const m = s.marks(); if (!from) { from = m; return; }
  for (const k in m) if (from[k]) { const d = len(sub(m[k], from[k])); if (d > apart) { apart = d; where = `${k}, ${s.T.toFixed(1)} с`; } }
};
/** От исходной позы до следующей; null — не дождались. */
const record = (tap: boolean, cap: number): Take | null => {
  const t: Take = { tap, name: '', at: n, f: [] };
  if (tap) { pokes.push(n); s.poke?.([0, 0, 0]); }
  for (let i = 0; i < cap * 24; i++) { go(t); if (i >= 48 && s.home) { meet(); return t; } }
  return null;
};
if (s.home === undefined) {
  while (n < 72 || n % LT) go();
  const t: Take = { tap: false, name: '', at: n, f: [] }; for (let i = 0; i < min * 60 * 24 || n % LT; i++) go(t);
  takes.push(t); warn.push('у картины нет home: в игре один и тот же кусок по кругу, а не живая жизнь');
} else {
  while (!s.home && n < 24 * 120) go();
  if (!s.home) throw new Error('за 2 минуты герой ни разу не встал в исходную позу (home)');
  meet();
  for (let sec = 0; sec < min * 60; ) { const t = record(false, 150); if (!t) throw new Error(`герой не вернулся в исходную позу за 150 с: ${s.now} @${s.T.toFixed(1)}`); takes.push(t); sec += t.f.length / fps; }
  if (s.poke) for (let i = 0; i < 2; i++) { const t = record(true, 90); if (t) takes.push(t); else { warn.push('после касания герой не вернулся в исходную позу за 90 с: касания в записи нет'); break; } }
  if (apart > 6) warn.push(`исходная поза каждый раз разная, на стыке будет скачок: до ${apart.toFixed(0)} (${where})`);
}

// ——— рисуют помощники: доля — две секунды через одну ———
{
  const all = takes.flatMap((t) => t.f), by = new Map(all.map((q) => [q.at, q])), K = Math.max(1, Math.min(8, cpus().length));
  await Promise.all(Array.from({ length: K }, (_, k) => new Promise<void>((done, fail) => {
    const mine = all.filter((_, i) => Math.floor(i / CH) % K === k), w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { frames: mine.map((q) => q.at), pokes } satisfies Job });
    w.on('error', fail);
    w.on('message', (m: { at: number; f: Uint16Array } | { seen: number[] }) => {
      if ('at' in m) { by.get(m.at)!.f = m.f; return; }
      const c = m.seen.map((v) => { let i = ids.get(v); if (i === undefined) { i = seen.length; ids.set(v, i); seen.push(v); } return i; });
      for (const q of mine) q.c = c; done();
    });
  })));
}
const use = seen.map(() => 0); for (const l of loops) for (const f of l) for (let k = 0; k < N; k++) use[f[k]]++;
for (const t of takes) for (const q of t.f) for (let k = 0; k < N; k++) use[q.c[q.f[k]]]++;

// ——— 255 цветов, ноль — «здесь виден фон» ———
const gap = (a: number, b: number) => ((a >> 16) - (b >> 16)) ** 2 + (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 + ((a & 255) - (b & 255)) ** 2;
const order = seen.map((_, i) => i).sort((a, b) => use[b] - use[a]), to = new Uint8Array(seen.length); let far = 0, tot = 0;
// Цветов больше, чем влезает: не самые частые, а те, без которых картинка портится сильнее. Иначе короткая сцена теряет свои краски,
// а места занимают соседние оттенки неба. Берём по одному тот цвет, который сильнее всех уменьшает общую ошибку.
const pick = () => {
  // выбираем из самых заметных: каждая горстка близких оттенков идёт на выбор одним, самым частым
  const near = new Map<number, [number, number]>(); if (seen.length > 3000) for (const i of order) { const k = seen[i] & 0xf0f0f0, v = near.get(k); if (v) v[1] += use[i]; else near.set(k, [i, use[i]]); } else for (const i of order) near.set(-i - 1, [i, use[i]]);
  const top = [...near.values()].sort((a, b) => b[1] - a[1]).slice(0, 3000), id = top.map((v) => v[0]), sum = top.map((v) => v[1]), M = id.length, off = new Float64Array(M).fill(1e6), D = new Float32Array(M * M), out: number[] = [];
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) D[i * M + j] = gap(seen[id[i]], seen[id[j]]);
  while (out.length < Math.min(255, M)) {
    let b = 0, best = -1;
    for (let c = 0; c < M; c++) { let win = 0; for (let i = 0, k = c * M; i < M; i++, k++) if (D[k] < off[i]) win += (off[i] - D[k]) * sum[i]; if (win > best) { best = win; b = c; } }
    out.push(id[b]); for (let i = 0; i < M; i++) off[i] = Math.min(off[i], D[b * M + i]);
  }
  return out;
};
const pal = seen.length > 255 ? pick() : order;
pal.forEach((c, i) => (to[c] = i + 1));
for (const c of order) { tot += use[c]; if (to[c]) continue; let b = 0, bd = 1e9; pal.forEach((t, i) => { const d = gap(seen[c], seen[t]); if (d < bd) { bd = d; b = i; } }); to[c] = b + 1; if (bd > 300) far += use[c]; }
if (far > tot * 0.002) warn.push(`цветов ${seen.length}, влезает 255: заметно изменилось ${((100 * far) / tot).toFixed(1)}% точек`);
const palette = Buffer.alloc(1024); palette[3] = 255; pal.forEach((c, i) => palette.set([seen[c] >> 16, (seen[c] >> 8) & 255, seen[c] & 255, 255], i * 4 + 4));

// ——— файл для Studio ———
const esc = (t: string) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
let ref = 0; const items: string[] = [], PART = 190000;
const mod = (name: string, src: string) => `<Item class="ModuleScript" referent="R${ref++}"><Properties><string name="Name">${name}</string><ProtectedString name="Source">${esc(src)}</ProtectedString></Properties></Item>`;
const store = (z: Uint8Array): string => {
  const text = Buffer.from(z).toString('base64'), names: string[] = [];
  for (let o = 0; o < text.length; o += PART) { const d = `D${items.length + 1}`; items.push(mod(d, `return "${text.slice(o, o + PART)}"`)); names.push(`"${d}"`); }
  return `{ ${names.join(', ')} }`;
};
const put = (b: Uint8Array, at: number, f: Uint16Array, c?: number[]) => { for (let k = 0; k < N; k++) b[at + k] = to[c ? c[f[k]] : f[k]]; };
const room = (n: number): [SharedArrayBuffer, Uint8Array] => { const b = new SharedArrayBuffer(n * N); return [b, new Uint8Array(b)]; };
const shots = takes.flatMap((t) => t.f), frames = shots.length, [film, all] = room(frames); shots.forEach((q, i) => put(all, i * N, q.f, q.c));
// фон по кругу; нет его — неподвижный: на каждом месте тот цвет, который там бывает чаще всего
const [back, under] = room(loops.length * LF || 1); loops.forEach((l, k) => l.forEach((f, i) => put(under, (k * LF + i) * N, f)));
if (!loops.length) { const c = new Uint32Array(256); for (let i = 0; i < N; i++) { c.fill(0); let m = 0; for (let f = 0; f < frames; f += CH / 2) { const v = all[f * N + i]; if (++c[v] > c[m]) m = v; } under[i] = m; } }
const round = loops.length ? LF : 1, many = loops.length || 1, tracks: Track[] = []; let shown = 0;
for (const t of takes) {
  const from = tracks.reduce((a, b) => a + b.n, 0), heads = new Uint8Array(t.f.length * 4);
  t.f.forEach((q, i) => { let best = 0, same = -1; for (let k = 0; k < many; k++) { const o = (k * round + ((i + 1) % round)) * N, a = (from + i) * N; let c = 0; for (let x = 0; x < N; x++) if (under[o + x] === all[a + x]) c++; if (c > same) { same = c; best = k; } } shown += same; heads.set([best, q.dx + 128, q.dy + 128, q.flash], i * 4); });
  tracks.push({ frames: film, from, n: t.f.length, heads, still: false });
}
// круг фона пишется с первого кадра и на один длиннее: последний снова первый, проигрывателю остаётся список перемен
for (let k = 0; k < many; k++) { const n = round > 1 ? round + 1 : 1, [b, lap] = room(n); for (let i = 0; i < n; i++) lap.set(under.subarray((k * round + ((i + 1) % round)) * N).subarray(0, N), i * N); tracks.push({ frames: b, from: 0, n, heads: new Uint8Array(n * 4), still: true }); }
const packed = await press(W, H, fps, round, back, tracks, import.meta.url), weigh = (i: number) => packed.tracks[i].reduce((a, c) => a + c.b.length, 0), clips = (i: number) => `{ ${packed.tracks[i].map((c) => `{ n = ${c.n}, d = ${store(c.b)} }`).join(', ')} }`;
const tables = store(packed.tables), loopSpec = loops.length ? loops.map((_, k) => clips(takes.length + k)) : [clips(takes.length)]; let bytes = 0, base = packed.tables.length; for (let k = 0; k < many; k++) base += weigh(takes.length + k);
const spec = takes.map((t, i) => {
  const weight = weigh(i); bytes += weight;
  if (process.env.STUDIO_PARTS) console.log(`  ${(t.f.length / fps).toFixed(0).padStart(3)} с  ${(weight / 1048576).toFixed(2)} МБ  ${((weight / 1048576 / (t.f.length / fps)) * 60).toFixed(1)} МБ/мин  ${t.name}${t.tap ? ' (касание)' : ''}`);
  return `\t\t{ tap = ${t.tap}, name = ${JSON.stringify(t.name)}, chunks = ${clips(i)} },`;
});
const info = `return {\n\ttitle = ${JSON.stringify(art.title)}, w = ${W}, h = ${H}, fps = ${fps},\n\tpalette = "${palette.toString('base64')}",\n\ttables = ${tables},\n\tloopFrames = ${round}, loops = { ${loopSpec.join(', ')} },\n\ttakes = {\n${spec.join('\n')}\n\t},\n}`;
const id = dir.replace(/\/out$/, '').split('/').at(-1)!, file = join(dir, `${id}.rbxmx`);
writeFileSync(file, `<roblox version="4"><Item class="Folder" referent="ROOT"><Properties><string name="Name">${id}</string></Properties>${mod('Player', readFileSync(player, 'utf8'))}${mod('Info', info)}<Item class="Folder" referent="DATA"><Properties><string name="Name">Data</string></Properties>${items.join('')}</Item></Item></roblox>`);
// для самопроверки: отпечатки кадров, какими их обязан показать проигрыватель
if (process.env.STUDIO_DUMP) writeFileSync(process.env.STUDIO_DUMP, takes.flatMap((t) => t.f.map((q) => {
  const b = Buffer.alloc(N * 4), light = q.flash / 255;
  for (let y = 0, k = 0; y < H; y++) for (let x = 0; x < W; x++, k++) { const c = to[q.c[q.f[Math.min(H - 1, Math.max(0, y + q.dy)) * W + Math.min(W - 1, Math.max(0, x + q.dx))]]] * 4; for (let i = 0; i < 3; i++) { const v = palette[c + i]; b[k * 4 + i] = q.flash ? Math.floor(v + (255 - v) * light + 0.5) : v; } b[k * 4 + 3] = 255; }
  return createHash('sha256').update(b).digest('hex');
})).join('\n'));
const mb = (b: number) => b / 1048576, sec = frames / fps, rate = (mb(bytes) / sec) * 60;
console.log(`${file}\n${sec.toFixed(0)} с, ${takes.filter((t) => !t.tap).length} кусков${takes.some((t) => t.tap) ? ' и касание' : ''}, ${fps} к/с, цветов ${seen.length}; весит ${mb(bytes + base).toFixed(1)} МБ: фон и таблица ${mb(base).toFixed(1)} один раз, минута ${rate.toFixed(1)} МБ${loops.length ? `; фоном закрыто ${((100 * shown) / frames / N).toFixed(0)}% экрана` : ''}`);
if (rate > 4) warn.push('тяжело: больше 4 МБ на минуту. Весит то, что шевелится: качание на весь экран клади в loop, тряску и вспышку — в shift и flash');
for (const w of warn) console.log('⚠ ' + w);
}
