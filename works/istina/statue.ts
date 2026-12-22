// Статуя без фона: каждая сценка — свой файл a/s-<имя>.bin (gzip). node statue.mjs <сценка> <папка>
// Внутри: число цветов, цвета по 3 байта, число кадров (2 байта), поза гостя на каждый кадр, потом кадры.
// Кадр — разница с прошлым: [пропустить][записать][байты]…, числа по 7 бит, конец кадра — 0,0. Цвет 0 пусто, 1 тень на полу.
import { gzipSync } from 'node:zlib'; import { readFileSync, rmSync, writeFileSync } from 'node:fs'; import { execFile } from 'node:child_process';
import { H, W } from '@art/engine/camera'; import { Px } from '@art/engine/draw'; import { compose } from '@art/engine/frame'; import { LEN } from '@art/src/acts'; import { Sphinx } from '@art/src/sim';
// Рисуют четыре процесса, каждый свою четверть кадров; первый собирает.
const NAME: Record<string, string> = { stone: 'камень', story: 'нос', tongue: 'язык' }, PARTS = 4;
const [act, dir, part] = process.argv.slice(2), a = NAME[act], N = W * H, n = Math.round((act === 'stone' ? 3 : LEN[a]) * 24), raw = (k: number) => `out/s-${act}-${k}.raw`;
const s = new Sphinx(1); s.hall = true; if (act !== 'stone') s.start(a);
if (part) { // свои кадры: цвет каждой точки числом, −2 пусто, −1 тень
  const px = new Px(), sh = s.shade.map((k) => 200 * k), k = +part, buf = new Int32Array(Math.ceil((n - k) / PARTS) * N);
  for (let f = 0; f < n; f++, s.tick()) {
    if (f % PARTS !== k) continue; compose(s, px); const o = ((f - k) / PARTS) * N;
    for (let i = 0; i < N; i++) { const r = px.data[i * 4], g = px.data[i * 4 + 1], b = px.data[i * 4 + 2]; buf[o + i] = px.obj[i] ? (r << 16) | (g << 8) | b : r === 200 && g === 200 && b === 200 ? -2 : Math.abs(r - sh[0]) < 2 && Math.abs(g - sh[1]) < 2 && Math.abs(b - sh[2]) < 2 ? -1 : (r << 16) | (g << 8) | b; }
  }
  writeFileSync(raw(k), Buffer.from(buf.buffer)); process.exit(0);
}
const got = await Promise.all(Array.from({ length: PARTS }, (_, k) => new Promise<Int32Array>((ok, no) => execFile(process.execPath, [process.argv[1], act, dir, String(k)], (e) => { if (e) return no(e); const b = readFileSync(raw(k)); rmSync(raw(k)); ok(new Int32Array(b.buffer, b.byteOffset, b.length / 4)); }))));
const pal = new Map<number, number>([[-2, 0], [-1, 1]]), rgb: number[] = [0, 0, 0, 0, 0, 0], who: number[] = [], out: number[] = []; let old = new Uint16Array(N);
const num = (v: number) => { while (v > 127) { out.push((v & 127) | 128); v >>= 7; } out.push(v); };
for (let f = 0; f < n; f++, s.tick()) {
  who.push(s.scene.who); const o = ((f - (f % PARTS)) / PARTS) * N, src = got[f % PARTS], now = new Uint16Array(N);
  for (let i = 0; i < N; i++) { const k = src[o + i]; let c = pal.get(k); if (c === undefined) { pal.set(k, (c = pal.size)); rgb.push(k >> 16, (k >> 8) & 255, k & 255); } now[i] = c; }
  let at = 0; for (let i = 0; i < N; ) { if (now[i] === old[i]) { i++; continue; } let e = i + 1, same = 0; while (e < N && same < 4) { same = now[e] === old[e] ? same + 1 : 0; e++; } e -= same; num(i - at); num(e - i); for (let k = i; k < e; k++) out.push(now[k]); at = i = e; }
  num(0); num(0); old = now;
}
if (rgb.length / 3 > 255) throw new Error('цветов больше 255: ' + rgb.length / 3);
const all = gzipSync(Buffer.concat([Buffer.from([rgb.length / 3, ...rgb, n & 255, n >> 8, ...who]), Buffer.from(Uint8Array.from(out))]), { level: 9 });
writeFileSync(`${dir}/s-${act}.bin`, all); console.log(act, n, 'кадров', rgb.length / 3, 'цветов', (all.length / 1e6).toFixed(2), 'МБ');
