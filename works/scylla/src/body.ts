// «ТЕЛО» — герой Сцилла на мини-3D риге. ЗАГОТОВКА сводящего: грубая фигура, чтобы мозг и
// сцена работали. Роль «Тело» переписывает этот файл целиком (договор — в docs/brief-body.md).

import { ACTS } from './engine/acts';
import { F3, Rig, type V3 } from './engine/rig';
import { doorKeep, rigToFrame, type HeroFrame } from './engine/stage';
import type { Points, Scene } from './engine/state';
import { toScreen } from './engine/state';
import { HERO } from './palette';
import { q24 } from './engine/track';
import { objPrims } from './world';

export function paintHero(S: Scene): HeroFrame {
  const h = S.hero;
  const t = q24(S.act.t);
  const rig = new Rig();
  const F = F3.yaw(h.yaw, [0, 0, -h.sink * 34]);
  const body = F.pitch(-0.35 * h.sink);
  rig.ell(body, [8, 0, 9], [20, 10, 7], { T: HERO.shell });
  rig.cap(body.p(-8, 0, 8), body.p(-46, 0, 5), 8, 5, { T: HERO.shell });
  rig.ell(body, [-52, 0, 4], [6, 9, 2], { T: HERO.uropod });
  const hit = ACTS[S.act.name].hits?.some((x) => Math.abs(t - x) < 0.05);
  const fwd = hit ? 34 : 24;
  for (const s of [-1, 1]) {
    rig.cap(body.p(22, s * 5, 6), body.p(fwd, s * 7, 4), 2.5, 3.5, { T: HERO.club });
    rig.cap(body.p(28, s * 3, 12), body.p(34, s * 4, 20), 1, 1, { T: HERO.eyeStalk });
    rig.ball(body.p(34, s * 4, 21), 2.6, { T: HERO.eyeBall });
    for (const k of [-1, 0, 1]) rig.cap(body.p(k * 6, s * 6, 3), body.p(k * 6 + 2, s * 12, -1), 1, 0.8, { T: HERO.leg });
  }
  if (h.held) objPrims(rig, h.held.kind, h.held.look, h.held.crack, body.at(24, 0, 6));
  const W = 200;
  const Hh = 150;
  const fr = rigToFrame(rig, S, W, Hh, 100, 100, { outline: HERO.outline, keep: doorKeep(S) });
  const P = (v: V3) => {
    const [x, y] = toScreen(h.x + v[0], h.y + v[1], v[2]);
    return { x, y, z: v[2] };
  };
  const pts: Partial<Points> = {
    center: P(body.p(0, 0, 8)),
    mouth: P(body.p(24, 0, 6)),
    clubL: P(body.p(fwd, -7, 4)),
    clubR: P(body.p(fwd, 7, 4)),
    eyeL: P(body.p(34, -4, 21)),
    eyeR: P(body.p(34, 4, 21)),
    tail: P(body.p(-52, 0, 4)),
    telson: P(body.p(-48, 0, 5)),
  };
  const [sx, sy] = toScreen(h.x, h.y);
  return { ...fr, pts, shadow: h.sink > 0.3 ? null : { x: sx, y: sy + 2, rx: 34, ry: 9, k: 0.6 } };
}
