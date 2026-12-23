// Сжатие записи без потерь: каждая точка потом та же самая. Обратную сторону считает player.luau, порядок потоков один.
// Кадр — кубики 8×8. Кубик либо стоит, либо целиком взят со сдвигом из одного из четырёх прошлых кадров; потом поправляются точки.
// Цвет поправки угадан: по трём соседям (что тут ждали, слева, сверху) таблица знает восемь самых частых ответов, в файл идёт
// номер догадки. Вся запись известна заранее, поэтому таблица считается здесь один раз. Распаковку zstd Roblox делает сам.
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parentPort, Worker, workerData } from 'node:worker_threads';
import { constants, zstdCompressSync } from 'node:zlib';

const CLIP = 4; // секунд в куске: проигрыватель распаковывает по одному
const MASKS = 32, RANKS = 32, LITS = 16; // потоков: карта поправок, номера догадок, цвета мимо догадок
/** Дорожка: кадры подряд (1…255), head — по 4 байта на кадр. still — фон: без движения кубиков, чтобы поправки и были списком перемен. */
export interface Track { frames: SharedArrayBuffer; from: number; n: number; heads: Uint8Array; still: boolean }
type Clip = { track: number; from: number; n: number; first: boolean };
type Shared = { w: number; h: number; loopFrames: number; back: SharedArrayBuffer; tracks: Track[]; clips: Clip[]; at: number[] };
type Tables = { keys: Uint32Array; guess: Uint8Array; group: Uint8Array; mask: Uint8Array; lit: Uint8Array };

const squeeze = (b: Uint8Array): Buffer => zstdCompressSync(b, { params: { [constants.ZSTD_c_compressionLevel]: 19, [constants.ZSTD_c_windowLog]: 23 } });
const slot = (key: number): number => (key * 40503 + (key >>> 9)) & 0x1ffff; // место в таблице; то же в player.luau
const PAST = 4; // сколько прошлых кадров помнит проигрыватель
const PAIR = 0x1000000, ONE = 0x2000000;

/** Проходит кусок; на первом проходе ищет сдвиги, на втором берёт готовые. sink получает всё, что пойдёт в файл. */
interface Sink { frame(blocks: number, f: number): void; block(gap: number, mv: number, same: boolean, fix: boolean): void; row(up: number, m: number): void; dot(p: number, l: number, u: number, c: number): void }
function walk(S: Shared, clip: Clip, mvs: Int32Array[], sink: Sink): void {
  const { w: W, h: H } = S, N = W * H, BW = Math.ceil(W / 8), BH = Math.ceil(H / 8), t = S.tracks[clip.track], X = new Uint8Array(t.frames), back = new Uint8Array(S.back), zero = new Uint8Array(N);
  const past = Array.from({ length: PAST + 1 }, () => new Uint8Array(N)); const C = new Uint8Array(N), M = new Uint8Array(BW * H), had = new Uint8Array(BW * BH); let mvp: Int32Array = new Int32Array(BW * BH);
  const search = !mvs.length, frame = (f: number) => X.subarray((t.from + f) * N, (t.from + f + 1) * N), under = (f: number) => { if (t.still) return zero; const o = (t.heads[f * 4] * S.loopFrames + ((f + 1) % S.loopFrames)) * N; return back.subarray(o, o + N); };
  // точка равна фону — пишем ноль. Но цвет героя тоже бывает равен фону: одинокая такая точка внутри героя остаётся его цветом, иначе в нём дырка
  const raw = (f: number, to: Uint8Array) => {
    const C = frame(f), B = under(f); for (let i = 0; i < N; i++) to[i] = C[i] === B[i] ? 0 : C[i];
    if (!t.still) for (let y = 1; y < H - 1; y++) for (let i = y * W + 1; i < y * W + W - 1; i++) if (!to[i] && (C[i - 1] !== B[i - 1] ? 1 : 0) + (C[i + 1] !== B[i + 1] ? 1 : 0) + (C[i - W] !== B[i - W] ? 1 : 0) + (C[i + W] !== B[i + W] ? 1 : 0) > 2) to[i] = C[i];
  };
  // кусок начинается с тех кадров, которыми кончился прошлый: файл их уже показал
  if (!clip.first) for (let r = 1; r <= PAST; r++) raw(clip.from - r, past[r - 1]);
  for (let f = clip.from; f < clip.from + clip.n; f++) {
    const mv = search ? new Int32Array(BW * BH) : mvs[f - clip.from], F = past[0], G = past[PAST], deep = Math.min(PAST, f); let l = 0; raw(f, C);
    if (search) {
      mvs.push(mv);
      if (!t.still) for (let by = 0, b = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++, b++) {
        const x0 = bx * 8, y0 = by * 8, x1 = Math.min(W, x0 + 8), y1 = Math.min(H, y0 + 8);
        const cost = (P: Uint8Array, dx: number, dy: number, cap: number) => {
          if (Math.abs(dx) > 127 || Math.abs(dy) > 127 || x0 + dx < 0 || x1 + dx > W || y0 + dy < 0 || y1 + dy > H) return 99;
          let e = 0;
          for (let y = y0; y < y1; y++) { let i = y * W + x0; for (let o = i + dy * W + dx, x = x0; x < x1; x++, i++, o++) if (P[o] !== C[i]) e++; if (e >= cap) return e; }
          return e;
        };
        let best = cost(F, 0, 0, 99), mx = 0, my = 0, ref = 0; if (best < 4) continue;
        const seen = new Set([0]), look = (dx: number, dy: number, p: number) => { const e = cost(F, dx, dy, best - p); if (e < best - p) { best = e; mx = dx; my = dy; } };
        const like = (v: number, p: number) => { const m = (v << 16) >> 16; if (!seen.has(m)) { seen.add(m); look((m << 24) >> 24, m >> 8, p); } };
        like(l & 0xffff, 0); if (by) { like(mv[b - BW], 1); if (bx < BW - 1) like(mv[b - BW + 1], 1); } like(mvp[b], 1);
        for (let r = 1; r <= 7 && best > 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx += Math.abs(dy) === r ? 1 : 2 * r) look(dx, dy, 2);
        // быстрый мах уходит дальше семи точек: ищем вокруг удвоенного сдвига
        if (best > 16) { const ax = mx * 2, ay = my * 2; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (Math.max(Math.abs(ax + dx), Math.abs(ay + dy)) > 7) look(ax + dx, ay + dy, 3); }
        for (let r = 1; r < deep && best > 5; r++) {
          const P = past[r], try1 = (dx: number, dy: number) => { const e = cost(P, dx, dy, best - 2); if (e < best - 2) { best = e; mx = dx; my = dy; ref = r; } }, ax = ref ? mx : mx * (r + 1), ay = ref ? my : my * (r + 1);
          for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { try1(ax + dx, ay + dy); if ((ax || ay) && Math.abs(dx) < 2 && Math.abs(dy) < 2) try1(dx, dy); }
        }
        mv[b] = (mx & 255) | ((my & 255) << 8) | (ref << 16); if (mv[b]) l = mv[b];
      }
    }
    G.set(F); M.fill(0); let blocks = 0;
    for (let by = 0, b = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++, b++) {
      const m = mv[b], x0 = bx * 8, x1 = Math.min(W, x0 + 8), y1 = Math.min(H, by * 8 + 8), dx = (m << 24) >> 24, dy = (m << 16) >> 24, P = past[m >> 16]; let fix = 0;
      for (let y = by * 8; y < y1; y++) { let bits = 0; for (let x = x0, i = y * W + x0; x < x1; x++, i++) { const v = m ? P[i + dy * W + dx] : F[i]; G[i] = v; if (v !== C[i]) bits |= 1 << (x - x0); } M[y * BW + bx] = bits; fix |= bits; }
      had[b] = (m ? 1 : 0) | (fix ? 2 : 0); if (had[b]) blocks++;
    }
    sink.frame(blocks, f); let last = 0; l = 0;
    for (let by = 0, b = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++, b++) {
      if (!had[b]) continue;
      const m = mv[b]; sink.block(b - last, m, m !== 0 && m === l, had[b] > 1); last = b + 1; if (m) l = m;
      if (had[b] < 2) continue;
      for (let y = by * 8, y1 = Math.min(H, y + 8); y < y1; y++) {
        const bits = M[y * BW + bx]; sink.row(y ? M[(y - 1) * BW + bx] : 0, bits);
        for (let q = bits; q; q &= q - 1) { const x = bx * 8 + 31 - Math.clz32(q & -q), i = y * W + x, c = C[i]; sink.dot(G[i], x ? G[i - 1] : 0, y ? G[i - W] : 0, c); G[i] = c; }
      }
    }
    past.unshift(past.pop()!); mvp = mv;
  }
}

const lg = (v: number) => (v > 0 ? v * Math.log2(v) : 0);
const cost = (h: ArrayLike<number>, a = 0, n = h.length) => { let t = 0, s = 0; for (let i = a; i < a + n; i++) { t += h[i]; s -= lg(h[i]); } return s + lg(t); };
/** Похожие распределения — в один поток: сливаем по два самых похожих, пока не останется k. */
function group(hist: Float64Array[], k: number): Uint8Array {
  const live = hist.map((h, i) => ({ h, ids: [i], c: cost(h), n: h.reduce((a, b) => a + b, 0) })).filter((g) => g.n).sort((a, b) => b.n - a.n), to = new Uint8Array(hist.length);
  while (live.length > k) {
    const s = live.pop()!; let best = 0, gain = Infinity;
    live.forEach((g, i) => { let t = 0, e = 0; for (let j = 0; j < g.h.length; j++) { const v = g.h[j] + s.h[j]; t += v; e -= lg(v); } const d = e + lg(t) - g.c - s.c; if (d < gain) { gain = d; best = i; } });
    const g = live[best]; g.h = g.h.map((v, j) => v + s.h[j]); g.ids.push(...s.ids); g.n += s.n; g.c = cost(g.h); live.sort((a, b) => b.n - a.n);
  }
  live.forEach((g, i) => g.ids.forEach((j) => (to[j] = i))); return to;
}

/** Сколько раз после каких соседей какой цвет: ключ (сосед, слева, сверху), цвет, счёт. */
type Count = { key: Float64Array; n: Uint32Array; rows: Float64Array };
function learn(parts: Count[]): Tables {
  const rows = Array.from({ length: 256 }, () => new Float64Array(256)); for (const p of parts) p.rows.forEach((v, i) => (rows[i >> 8][i & 255] += v));
  let all = 0; for (const p of parts) all += p.key.length;
  const ks = new Float64Array(all), at = new Map<number, number>(); let o = 0; for (const p of parts) for (let i = 0; i < p.key.length; i++) { const k = p.key[i], j = at.get(k); if (j === undefined) { at.set(k, o); ks[o] = p.n[i]; o++; } else ks[j] += p.n[i]; }
  const list = [...at.keys()].sort((a, b) => a - b), pairs = new Map<number, Map<number, number>>(), ones = Array.from({ length: 256 }, () => new Map<number, number>()), bump = (m: Map<number, number>, c: number, v: number) => m.set(c, (m.get(c) ?? 0) + v);
  const each = (f: (key: number, h: Map<number, number>) => void) => { for (let i = 0; i < list.length;) { const key = Math.floor(list[i] / 256), h = new Map<number, number>(); for (; i < list.length && Math.floor(list[i] / 256) === key; i++) h.set(list[i] % 256, ks[at.get(list[i])!]); f(key, h); } };
  const pairOf = (key: number) => PAIR + (key >>> 8);
  each((key, h) => { let p = pairs.get(pairOf(key)); if (!p) pairs.set(pairOf(key), (p = new Map())); for (const [c, v] of h) bump(p, c, v); });
  type Row = { key: number; top: number[]; h: Float64Array }; // h: сколько раз угадано с первой…восьмой попытки и мимо
  const row = (key: number, by: Map<number, number>, h: Map<number, number>): Row => { const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 8).map((v) => v[0]), r = new Float64Array(9); for (const [c, v] of h) { const i = top.indexOf(c); r[i < 0 ? 8 : i] += v; } return { key, top, h: r }; };
  const MISS = 6, KEEP = 60, price = (r: Row, as: Float64Array) => { let t = 0, b = 0; for (let i = 0; i < 9; i++) t += as[i] + 0.1; for (let i = 0; i < 9; i++) if (r.h[i]) b -= r.h[i] * Math.log2((as[i] + 0.1) / t); return b + r.h[8] * MISS; };
  // тройка соседей получает свою строку, только если строка окупает своё место
  const out: Row[] = [], rest = new Map<number, Map<number, number>>();
  each((key, h) => {
    let n = 0; for (const v of h.values()) n += v; const p = pairs.get(pairOf(key))!, own = row(key, h, h), old = row(key, p, h);
    if (n > 5 && price(own, own.h) + KEEP < price(old, row(key, p, p).h)) out.push(own); else { let q = rest.get(pairOf(key)); if (!q) rest.set(pairOf(key), (q = new Map())); for (const [c, v] of h) bump(q, c, v); for (const [c, v] of h) bump(ones[key & 255], c, v); }
  });
  for (const [key, h] of rest) { let n = 0; for (const v of h.values()) n += v; if (n > 12) out.push(row(key, h, h)); }
  ones.forEach((h, p) => { if (h.size) out.push(row(ONE + p, h, h)); });
  const cell = (r: Row) => { let t = 0; for (const v of r.h) t += v; return Math.floor((15.99 * r.h[0]) / t) * 4 + (t > r.h[0] ? Math.floor((3.99 * r.h[1]) / (t - r.h[0])) : 0); };
  // частые встают первыми и находятся с одного взгляда; самые редкие, если не влезли, обойдутся без строки
  out.sort((a, b) => b.h.reduce((x, y) => x + y) - a.h.reduce((x, y) => x + y)); out.length = Math.min(out.length, 90000);
  const cells = Array.from({ length: 64 }, () => new Float64Array(9)); for (const r of out) r.h.forEach((v, j) => (cells[cell(r)][j] += v));
  const by = group(cells, RANKS), keys = new Uint32Array(131072), guess = new Uint8Array(131072 * 8), grp = new Uint8Array(131072);
  out.forEach((r) => { let s = slot(r.key + 1); while (keys[s]) s = (s + 1) & 0x1ffff; keys[s] = r.key + 1; guess.set(r.top, s * 8); grp[s] = by[cell(r)]; });
  const T: Tables = { keys, guess, group: grp, mask: group(rows, MASKS), lit: new Uint8Array(256) }, lits = Array.from({ length: 256 }, () => new Float64Array(256));
  for (const [k, v] of at) { const key = Math.floor(k / 256), c = k % 256, s = seek(T, key); if (s < 0 || !guess.subarray(s * 8, s * 8 + 8).includes(c)) lits[key & 255][c] += ks[v]; }
  T.lit = group(lits, LITS); return T;
}

const find = (T: Tables, key: number): number => { let s = slot(key + 1); for (;;) { const k = T.keys[s]; if (k === key + 1) return s; if (!k) return -1; s = (s + 1) & 0x1ffff; } };
/** Строка таблицы: по трём соседям, нет такой — по двум, иначе по одному. */
const seek = (T: Tables, key: number): number => { let s = find(T, key); if (s < 0) s = find(T, PAIR + (key >>> 8)); return s < 0 ? find(T, ONE + (key & 255)) : s; };
class Out { b = new Uint8Array(1024); n = 0; put(v: number): void { if (this.n === this.b.length) { const b = new Uint8Array(this.n * 2); b.set(this.b); this.b = b; } this.b[this.n++] = v; } done(): Uint8Array { return this.b.subarray(0, this.n); } }

function write(S: Shared, clip: Clip, mvs: Int32Array[], T: Tables): Uint8Array {
  const heads = new Out(), gap = new Out(), kind = new Out(), mx = new Out(), my = new Out(), old = new Out(), pool = (n: number) => Array.from({ length: n }, () => new Out()), mask = pool(MASKS), rank = pool(RANKS), lit = pool(LITS), run = new Uint8Array(RANKS), t = S.tracks[clip.track];
  walk(S, clip, mvs, {
    frame(blocks, f) { for (let i = 0; i < 4; i++) heads.put(t.heads[f * 4 + i]); heads.put(blocks & 255); heads.put(blocks >> 8); },
    block(g, m, same, fix) { while (g > 254) { gap.put(255); g -= 255; } gap.put(g); kind.put((m ? (same ? 2 : 1) : 0) + (fix ? 4 : 0)); if (m && !same) { mx.put(m & 255); my.put((m >> 8) & 255); old.put(m >> 16); } },
    row(up, m) { mask[T.mask[up]].put(m); },
    dot(p, l, u, c) {
      const s = seek(T, p + l * 256 + u * 65536);
      if (s >= 0) {
        const g = T.group[s]; let i = 0; while (i < 8 && T.guess[s * 8 + i] !== c) i++;
        // «с первого раза» почти всегда, поэтому пишем, сколько раз подряд так вышло, и чем кончилось
        if (i === 0) { if (++run[g] === 31) { rank[g].put(248); run[g] = 0; } return; }
        rank[g].put(run[g] * 8 + i - 1); run[g] = 0; if (i < 8) return;
      }
      lit[T.lit[p]].put(c);
    },
  });
  run.forEach((r, g) => { if (r) rank[g].put(248); }); // лишние «угадано» никто не прочтёт
  const parts = [heads, gap, kind, mx, my, old, ...mask, ...rank, ...lit].map((o) => (o.n ? squeeze(o.done()) : Buffer.alloc(0))), size = Buffer.alloc(parts.length * 4); parts.forEach((p, i) => size.writeUInt32LE(p.length, i * 4));
  return Buffer.concat([size, ...parts]);
}

/** Помощник: сначала ищет сдвиги и считает соседей, потом с готовой таблицей пишет свои куски. */
export function codecWorker(): void {
  const S = workerData.codec as Shared, moves = new Map<number, Int32Array[]>(), count = new Map<number, number>(), rows = new Float64Array(65536);
  for (const i of S.at) { const mvs: Int32Array[] = []; walk(S, S.clips[i], mvs, { frame() {}, block() {}, row(up, m) { rows[up * 256 + m]++; }, dot(p, l, u, c) { const k = (p + l * 256 + u * 65536) * 256 + c; count.set(k, (count.get(k) ?? 0) + 1); } }); moves.set(i, mvs); }
  parentPort!.postMessage({ count: { key: Float64Array.from(count.keys()), n: Uint32Array.from(count.values()), rows } satisfies Count });
  parentPort!.once('message', (T: Tables) => { for (const i of S.at) parentPort!.postMessage({ i, b: write(S, S.clips[i], moves.get(i)!, T) }); parentPort!.close(); });
}

export interface Packed { tables: Uint8Array; tracks: { n: number; b: Uint8Array }[][] }
/** back — фоны подряд (номер·loopFrames + кадр), по ним точка «здесь виден фон» не пишется. */
export async function pack(w: number, h: number, fps: number, loopFrames: number, back: SharedArrayBuffer, tracks: Track[], self: string): Promise<Packed> {
  const clips: Clip[] = tracks.flatMap((t, track) => { const out: Clip[] = [], step = CLIP * fps; for (let from = 0; from < t.n; from += step) out.push({ track, from, n: Math.min(step, t.n - from), first: !from }); return out; });
  const K = Math.max(1, Math.min(8, cpus().length)), done: Uint8Array[] = [];
  const team = Array.from({ length: K }, (_, k) => new Worker(self.startsWith('file:') ? fileURLToPath(self) : self, { argv: process.argv.slice(2), workerData: { codec: { w, h, loopFrames, back, tracks, clips, at: clips.map((_, i) => i).filter((i) => i % K === k) } satisfies Shared } }));
  const once = (wk: Worker) => new Promise<Count>((ok, no) => { wk.once('error', no); wk.once('message', (m) => ok(m.count)); });
  const T = learn(await Promise.all(team.map(once)));
  await Promise.all(team.map((wk) => new Promise<void>((ok, no) => { wk.on('error', no); wk.on('exit', () => ok()); wk.on('message', (m: { i: number; b: Uint8Array }) => (done[m.i] = m.b)); wk.postMessage(T); })));
  // в памяти проигрывателя таблица лежит так же: ключи, восемь столбцов догадок, поток, чей поток у карты поправок и у цвета мимо
  const plan = Buffer.alloc(131072 * 13 + 512); plan.set(new Uint8Array(T.keys.buffer)); for (let i = 0; i < 131072; i++) { for (let j = 0; j < 8; j++) plan[(4 + j) * 131072 + i] = T.guess[i * 8 + j]; plan[12 * 131072 + i] = T.group[i]; }
  plan.set(T.mask, 13 * 131072); plan.set(T.lit, 13 * 131072 + 256);
  return { tables: squeeze(plan), tracks: tracks.map((_, t) => clips.flatMap((c, i) => (c.track === t ? [{ n: c.n, b: done[i] }] : []))) };
}
