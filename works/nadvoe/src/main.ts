// Картина в браузере. ?seed=7 — другая жизнь; касание — сверху падает арбуз.
// Жизнь детерминирована, поэтому помощники живут ею параллельно и рисуют каждый свои полосы героя.
import { BAND, groundAt, H, Px, W, type V3 } from './sdf';
import { Sim } from './sim';
import { compose } from './stage';

type Job = { init?: { seed: number; n: number; k: number }; ticks: number; pokes: V3[]; buf?: ArrayBuffer[] };
const scope = self as unknown as { onmessage: ((e: MessageEvent<Job>) => void) | null; postMessage(m: unknown, t?: Transferable[]): void };

if (typeof document === 'undefined') {
  let S: Sim;
  scope.onmessage = (e) => {
    const j = e.data;
    if (j.init) { S = new Sim(j.init.seed); BAND.n = j.init.n; BAND.k = j.init.k; scope.postMessage({ ready: true }); return; }
    for (const p of j.pokes) S.poke(p);
    for (let i = 0; i < j.ticks; i++) S.tick();
    const px = new Px();
    if (j.buf) { px.data = new Uint8ClampedArray(j.buf[0]); px.z = new Float32Array(j.buf[1]); px.obj = new Uint8Array(j.buf[2]); px.ol = new Uint8Array(j.buf[3]); }
    compose(S, px, 'draw');
    const b = [px.data.buffer, px.z.buffer, px.obj.buffer, px.ol.buffer] as ArrayBuffer[];
    scope.postMessage({ b }, b);
  };
} else {
  const code = document.currentScript?.textContent ?? '';
  const seed = Number(new URLSearchParams(location.search).get('seed') ?? Math.floor(Math.random() * 1e6));
  const S = new Sim(seed), cv = document.getElementById('art') as HTMLCanvasElement;
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!, px = new Px(), img = g.createImageData(W, H);
  const show = () => { img.data.set(px.data); g.putImageData(img, 0, 0); };
  let acc = 0, last = performance.now(), pokes: V3[] = [], busy = false, sent = 0;
  let team: Worker[] = [], ready = 0, parts: Px[] = [], got = 0, bufs: (ArrayBuffer[] | undefined)[] = [];
  const solo = () => { team.forEach((w) => w.terminate()); team = []; busy = false; };
  const n = Math.min(3, (navigator.hardwareConcurrency || 2) - 1);
  if (n > 1 && code) try {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    for (let k = 0; k < n; k++) {
      const w = new Worker(url);
      w.onerror = solo;
      w.onmessage = (e: MessageEvent<{ ready?: boolean; b?: ArrayBuffer[] }>) => {
        if (e.data.ready) { ready++; return; }
        const b = e.data.b!, p = parts[k];
        p.data = new Uint8ClampedArray(b[0]); p.z = new Float32Array(b[1]); p.obj = new Uint8Array(b[2]); p.ol = new Uint8Array(b[3]); bufs[k] = b;
        if (++got === team.length) { compose(S, px, 'merge', parts); show(); busy = false; }
      };
      w.postMessage({ init: { seed, n, k }, ticks: 0, pokes: [] } satisfies Job);
      team.push(w); parts.push(new Px()); bufs.push(undefined);
    }
  } catch { solo(); }
  const t0 = performance.now();
  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (team.length && ready < team.length) { if (now - t0 > 4000) solo(); last = now; return; }
    acc += Math.min(0.2, (now - last) / 1000); last = now;
    if (busy) { if (now - sent > 3000) solo(); return; }
    let ticks = 0;
    while (acc >= 1 / 24) { acc -= 1 / 24; ticks++; }
    if (!ticks) return;
    const ps = pokes; pokes = [];
    for (const p of ps) S.poke(p);
    for (let i = 0; i < ticks; i++) S.tick();
    if (!team.length) { compose(S, px); show(); return; }
    busy = true; got = 0; sent = now;
    team.forEach((w, k) => { const b = bufs[k]; bufs[k] = undefined; w.postMessage({ ticks, pokes: ps, buf: b } satisfies Job, b ?? []); });
  };
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect(), p = groundAt(((e.clientX - r.left) / r.width) * W, Math.max(112, ((e.clientY - r.top) / r.height) * H));
    if (p) pokes.push(p);
  });
  requestAnimationFrame(frame);
}
