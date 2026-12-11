// Рендер картины в node — тем же кодом, что в браузере. Кадры уходят в ffmpeg.
//
//   node dist/render.mjs life  <секунд> <семя> <out.mp4> [масштаб=3] [с какой секунды=0]
//   node dist/render.mjs still <секунда> <семя> <out.png> [масштаб=3]
//   node dist/render.mjs sheet <сценарий> <out.png> [масштаб=3] [каждый N-й кадр=1]
//   node dist/render.mjs clip  <сценарий> <out.mp4> [масштаб=3]
//   node dist/render.mjs list  — сценарии
//
// Лист: ряд на действие, кадры 24 к/с слева направо, окно вокруг героя. Красная рамка — кадр
// контакта (hit, collapse, crack, doorBurst), жёлтая — другое событие мозга в этом кадре.
// Подписи рядов печатаются в консоль (номер ряда → действие, кадров, кадры событий).

import { spawnSync } from 'node:child_process';
import { closeSync, openSync, unlinkSync, writeSync } from 'node:fs';
import { Brain } from '../src/engine/brain';
import { Px } from '../src/engine/px';
import { compose } from '../src/engine/stage';
import { H, W, toScreen } from '../src/engine/state';
import { FPS } from '../src/engine/track';
import { SCENARIOS } from './scenarios';

const [cmd, ...a] = process.argv.slice(2);

function scaleUp(p: Px, k: number): Buffer {
  const out = Buffer.alloc(p.w * k * p.h * k * 4);
  for (let y = 0; y < p.h * k; y++)
    for (let x = 0; x < p.w * k; x++) {
      const s = ((Math.floor(y / k) * p.w + Math.floor(x / k)) * 4) | 0;
      const d = (y * p.w * k + x) * 4;
      out[d] = p.data[s];
      out[d + 1] = p.data[s + 1];
      out[d + 2] = p.data[s + 2];
      out[d + 3] = 255;
    }
  return out;
}

function png(p: Px, k: number, out: string): void {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${p.w * k}x${p.h * k}`, '-i', '-', out], {
    input: scaleUp(p, k),
    maxBuffer: 1 << 30,
  });
  if (r.status) throw new Error(String(r.stderr));
}

function mp4(frames: () => Px | null, w: number, h: number, k: number, out: string): number {
  // кадры пишем потоком в сырой файл рядом с out, потом ffmpeg читает его (память не растёт)
  const raw = out + '.rgba';
  const fd = openSync(raw, 'w');
  let n = 0;
  for (;;) {
    const f = frames();
    if (!f) break;
    writeSync(fd, scaleUp(f, k));
    n++;
  }
  closeSync(fd);
  const r = spawnSync(
    'ffmpeg',
    ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w * k}x${h * k}`, '-r', String(FPS), '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', out],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  unlinkSync(raw);
  if (r.status) throw new Error(String(r.stderr));
  return n;
}

const HIT = new Set(['hit', 'collapse', 'crack', 'doorBurst']);

function runScenario(name: string) {
  const sc = SCENARIOS[name];
  if (!sc) throw new Error('нет сценария ' + name + '; есть: ' + Object.keys(SCENARIOS).join(', '));
  const b = sc.make();
  const rows: { act: string; frames: Px[]; marks: number[]; red: number[] }[] = [];
  let cur: (typeof rows)[number] | null = null;
  const canvas = new Px(W, H);
  const [hx, hy] = toScreen(b.S.hero.x, b.S.hero.y);
  const cw = sc.crop?.[2] ?? 176;
  const ch = sc.crop?.[3] ?? 120;
  const cx = Math.max(0, Math.min(W - cw, Math.round(sc.crop?.[0] ?? hx - cw / 2)));
  const cy = Math.max(0, Math.min(H - ch, Math.round(sc.crop?.[1] ?? hy - ch * 0.62)));
  const total = Math.round(sc.secs * FPS);
  let lastN = -1;
  for (let i = 0; i < total; i++) {
    const before = b.S.events.length ? b.S.events[b.S.events.length - 1] : null;
    b.tick(1 / FPS);
    if (b.S.act.n !== lastN) {
      lastN = b.S.act.n;
      cur = { act: b.S.act.name, frames: [], marks: [], red: [] };
      rows.push(cur);
    }
    compose(b.S, canvas);
    const crop = new Px(cw, ch);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) crop.set(x, y, canvas.get(cx + x, cy + y));
    const fresh = b.S.events.filter((e) => e.T > (before?.T ?? -1) && e.T >= b.S.T - 1 / FPS - 1e-9);
    if (fresh.length) (fresh.some((e) => HIT.has(e.type)) ? cur!.red : cur!.marks).push(cur!.frames.length);
    cur!.frames.push(crop);
  }
  return { rows, cw, ch, sc };
}

if (cmd === 'list') {
  for (const [k, v] of Object.entries(SCENARIOS)) console.log(k.padEnd(10), v.ru);
} else if (cmd === 'life' || cmd === 'still') {
  const secs = Number(a[0]);
  const seed = Number(a[1] ?? 1);
  const out = a[2];
  const k = Number(a[3] ?? 3);
  const b = new Brain(seed);
  const p = new Px(W, H);
  if (cmd === 'still') {
    for (let i = 0; i < Math.round(secs * FPS); i++) b.tick(1 / FPS);
    compose(b.S, p);
    png(p, k, out);
    console.log(out, b.S.act.name);
  } else {
    const from = Number(a[4] ?? 0);
    for (let i = 0; i < Math.round(from * FPS); i++) b.tick(1 / FPS);
    let i = 0;
    const log: string[] = [];
    let lastN = -1;
    const n = mp4(
      () => {
        if (i++ >= secs * FPS) return null;
        b.tick(1 / FPS);
        if (b.S.act.n !== lastN) {
          lastN = b.S.act.n;
          log.push(`${b.S.T.toFixed(1)} ${b.S.act.name}`);
        }
        compose(b.S, p);
        return p;
      },
      W,
      H,
      k,
      out,
    );
    console.log(out, n, 'кадров');
    console.log(log.join(' | '));
  }
} else if (cmd === 'sheet' || cmd === 'clip') {
  const { rows, cw, ch, sc } = runScenario(a[0]);
  const k = Number(a[2] ?? 3);
  if (cmd === 'clip') {
    const all = rows.flatMap((r) => r.frames);
    let i = 0;
    mp4(() => all[i++] ?? null, cw, ch, k, a[1]);
    console.log(a[1], all.length, 'кадров');
  } else {
    const every = Number(a[3] ?? 1);
    const cols = sc.cols ?? 16;
    const gap = 2;
    const lines: { r: (typeof rows)[number]; idx: number[] }[] = [];
    for (const r of rows) {
      const idx = r.frames.map((_, i) => i).filter((i) => i % every === 0 || r.red.includes(i) || r.marks.includes(i));
      for (let s = 0; s < idx.length; s += cols) lines.push({ r, idx: idx.slice(s, s + cols) });
    }
    const sheet = new Px(cols * (cw + gap) + gap, lines.length * (ch + gap) + gap);
    sheet.fill([18, 16, 24, 255]);
    lines.forEach((ln, li) => {
      ln.idx.forEach((fi, ci) => {
        const x0 = gap + ci * (cw + gap);
        const y0 = gap + li * (ch + gap);
        sheet.blit(ln.r.frames[fi], x0, y0);
        const col: [number, number, number, number] | null = ln.r.red.includes(fi) ? [255, 40, 40, 255] : ln.r.marks.includes(fi) ? [255, 210, 40, 255] : null;
        if (col) {
          for (let x = x0 - 1; x <= x0 + cw; x++) {
            sheet.set(x, y0 - 1, col);
            sheet.set(x, y0 + ch, col);
          }
          for (let y = y0 - 1; y <= y0 + ch; y++) {
            sheet.set(x0 - 1, y, col);
            sheet.set(x0 + cw, y, col);
          }
        }
      });
    });
    png(sheet, k, a[1]);
    rows.forEach((r, i) => console.log(`${String(i).padStart(2)} ${r.act.padEnd(9)} ${r.frames.length} кадров` + (r.red.length ? `; контакт: ${r.red.join(',')}` : '') + (r.marks.length ? `; события: ${r.marks.join(',')}` : '')));
    console.log(a[1], `${lines.length} строк`);
  }
} else {
  console.log('команды: life, still, sheet, clip, list (см. шапку файла)');
}
