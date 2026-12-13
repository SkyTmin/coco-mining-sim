// Сценарии роли «Мир» — правит только эта роль. Имена: world-…

import { DOOR, MIDDEN } from '../src/engine/state';
import type { Brain } from '../src/engine/brain';
import { inDoor, out, prey, scripted, st, type Scenario } from './sc-kit';

/** Герой спрятан в норе (не мешает смотреть на мир). */
const away = (b: Brain) => inDoor(b, 0.6, 'hid');

/** Время жизни на начало сценария (сутки: день 0–170, сумерки 170–182, ночь 182–216, рассвет 216–228). */
const at = (b: Brain, T: number) => {
  b.S.T = T - 4 < 0 ? 0 : T - 4;
  b.S.wt = b.S.T;
};

export const WORLD_SC: Record<string, Scenario> = {
  'world-items': {
    ru: 'предметы: пять пород камня, раковины, створки; гости: улитка ползёт, рак идёт, моллюск дышит',
    secs: 3,
    make: () =>
      scripted(21, (b) => {
        away(b);
        const W = b.S.world;
        W.stones.forEach((o, i) => {
          o.x = 40 + i * 20;
          o.y = 176;
          o.look = i;
          o.rot = i * 0.7;
          o.size = 1;
        });
        W.midden.forEach((o, i) => {
          o.x = 40 + i * 22;
          o.y = 206;
          o.kind = i < 3 ? 'shell' : 'clamShell';
          o.look = i * 9 + (i > 3 ? 8 : 0);
          o.rot = i * 1.1;
        });
        const s = prey(b, 'snail', 180, 182);
        s.mode = 'crawl';
        s.yaw = 0.2;
        s.tx = 400;
        s.ty = 260;
        s.speed = 4;
        const c = prey(b, 'crab', 200, 210);
        c.mode = 'crawl';
        c.yaw = 0;
        c.tx = 600;
        c.ty = 210;
        c.speed = 9;
        prey(b, 'clam', 150, 216, 'filter').yaw = 0.3;
      }, [st('sleep', {}, 3)]),
    crop: [20, 150, 248, 66],
    cols: 4,
  },
  'world-fish': {
    ru: 'тень большой рыбы над песком; моллюск смыкается в тени',
    secs: 8,
    make: () =>
      scripted(22, (b) => {
        away(b);
        b.S.world.fish = { T0: 0, dur: 8, dir: 1, y: 196, size: 1.2 };
        prey(b, 'clam', 160, 200, 'filter').yaw = 0.3;
      }, [st('sleep', {}, 8)]),
    crop: [0, 96, 288, 120],
    cols: 4,
  },
  'world-fill': {
    ru: 'нору занесло: копает — воронка осыпи уходит, горло раскрывается',
    secs: 5,
    make: () =>
      scripted(23, (b) => {
        inDoor(b, 0.6, 'door');
        b.S.world.fill = 1;
      }, [st('dig')]),
    crop: [DOOR.x - 62, 118, 124, 76],
  },
  'world-night': {
    ru: 'ночь (затворка закрыта) → рассвет: два удара изнутри, третьим вышиб; планктон вспыхивает от толчков',
    secs: 7,
    make: () =>
      scripted(24, (b) => {
        at(b, 212.5);
        away(b);
        const W = b.S.world;
        while (W.rim.length) {
          const o = W.rim.shift()!;
          o.x = DOOR.x + (W.seal.length - 1) * 6;
          o.y = DOOR.y + (W.seal.length % 2) * 3 - 1;
          W.seal.push(o);
        }
      }, [st('sleep', {}, 1.5), st('bust'), st('doorIdle')]),
    crop: [0, 0, 288, 216],
    cols: 6,
  },
  'world-midden': {
    ru: 'куча растёт: раковина летит щелчком и ложится в кучу',
    secs: 2.4,
    make: () =>
      scripted(25, (b) => {
        const x = MIDDEN.x - 66;
        const y = MIDDEN.y + 24;
        out(b, x, y, Math.atan2(MIDDEN.y - y, MIDDEN.x - x));
        b.S.hero.held = { kind: 'shell', look: 77, crack: 1 };
      }, [st('toss')]),
    crop: [128, 108, 160, 100],
  },
};
