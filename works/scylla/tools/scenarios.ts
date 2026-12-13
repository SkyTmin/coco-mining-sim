// Сценарии листов: заданный мир и шаги подряд, без гостей и рыб. Каждое действие картины есть
// хотя бы в одном сценарии. Свои сценарии роли кладут в tools/sc-body.ts, sc-fx.ts, sc-world.ts
// (имена с приставкой роли: body-…, fx-…, world-…) — этот файл правит только сводящий.

import { BODY } from '../src/engine/acts';
import { DOOR, MIDDEN } from '../src/engine/state';
import { inDoor, out, prey, scripted, st, type Scenario } from './sc-kit';
import { BODY_SC } from './sc-body';
import { FX_SC } from './sc-fx';
import { WORLD_SC } from './sc-world';

export type { Scenario };

const BASE: Record<string, Scenario> = {
  idle: {
    ru: 'покой, взгляд, чистка глаз',
    secs: 11,
    make: () => scripted(1, (b) => out(b, 130, 186, 0.3), [st('idle'), st('look', { tx: 40, ty: 230 }), st('groom')]),
  },
  walk: {
    ru: 'ход, разворот, крадучись',
    secs: 14,
    make: () =>
      scripted(2, (b) => out(b, 70, 190, 0), [
        st('walk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: 200, y1: 196, yaw0: Math.atan2(6, 130), speed: 24 }), 130 / 24),
        st('turn', (b) => ({ yaw0: b.S.hero.yaw, yaw1: b.S.hero.yaw + 2.6 }), 2.6 / 1.4),
        st('stalk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: b.S.hero.x + Math.cos(b.S.hero.yaw) * 40, y1: b.S.hero.y + Math.sin(b.S.hero.yaw) * 40, yaw0: b.S.hero.yaw, speed: 11, crouch: 1 }), 40 / 11),
      ]),
    crop: [40, 70, 220, 140],
  },
  hunt: {
    ru: 'улитка: удар, добивающий, взял, ест, бросок в кучу',
    secs: 14,
    make: () => {
      let id = 0;
      const x = 112;
      const y = 186;
      return scripted(3, (b) => {
        out(b, x, y, 0);
        id = prey(b, 'snail', x + BODY.reach, y).id;
      }, [
        st('strike', () => ({ id, tx: x + BODY.reach, ty: y })),
        st('strike2', () => ({ id, tx: x + BODY.reach, ty: y })),
        st('grab', () => ({ id, tx: x + BODY.reach, ty: y })),
        st('eat'),
        st('turn', (b) => ({ yaw0: 0, yaw1: Math.atan2(MIDDEN.y - b.S.hero.y, MIDDEN.x - b.S.hero.x) }), 0.8),
        st('toss'),
      ]);
    },
    crop: [40, 96, 210, 110],
  },
  crab: {
    ru: 'рак-отшельник: угрожающая стойка и щелчок',
    secs: 7,
    make: () => {
      let id = 0;
      return scripted(4, (b) => {
        out(b, 110, 188, 0);
        id = prey(b, 'crab', 110 + BODY.reach, 188).id;
      }, [st('spread', () => ({ id, tx: 150, ty: 188 })), st('tap', () => ({ id, tx: 150, ty: 188 }))]);
    },
  },
  slowmo: {
    ru: 'секрет: рапид по моллюску',
    secs: 6.6,
    make: () => {
      let id = 0;
      return scripted(5, (b) => {
        out(b, 110, 190, 0);
        id = prey(b, 'clam', 110 + BODY.reach, 190, 'filter').id;
      }, [st('slowmo', () => ({ id, tx: 110 + BODY.reach, ty: 190 }))]);
    },
    cols: 20,
  },
  stones: {
    ru: 'камень: поднял, отнёс, положил на вал',
    secs: 9,
    make: () => {
      let id = 0;
      return scripted(6, (b) => {
        out(b, 100, 176, 0);
        const o = b.S.world.stones[0];
        o.x = 100 + BODY.mouth;
        o.y = 176;
        id = o.id;
      }, [
        st('pick', () => ({ id, tx: 100 + BODY.mouth, ty: 176 })),
        st('walk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: DOOR.x - 30, y1: DOOR.y + 6, yaw0: Math.atan2(DOOR.y + 6 - b.S.hero.y, DOOR.x - 30 - b.S.hero.x), speed: 24 }), 1.8),
        st('place', () => ({ tx: DOOR.x - 10, ty: DOOR.y + 6 })),
      ]);
    },
    crop: [40, 60, 200, 140],
  },
  door: {
    ru: 'нора: выглянул, глаза, копает, вылез',
    secs: 17,
    make: () => scripted(7, (b) => inDoor(b, 0.6, 'hid'), [st('peek'), st('doorLook'), st('dig'), st('emerge')]),
    crop: [70, 80, 176, 120],
  },
  home: {
    ru: 'вечер и утро: задом в нору, затворка, ночь, вышиб дверь',
    secs: 17,
    make: () =>
      scripted(8, (b) => {
        const yaw = 0.7;
        out(b, DOOR.x + Math.cos(yaw) * BODY.doorFront, DOOR.y + Math.sin(yaw) * BODY.doorFront, yaw);
        // на вал — три камня для затворки
      }, [st('enter'), st('seal'), st('sleep', {}, 2), st('bust'), st('doorIdle')]),
    crop: [70, 80, 176, 120],
  },
  hide: {
    ru: 'тень рыбы: рывок в нору; замер на песке',
    secs: 10,
    make: () =>
      scripted(9, (b) => {
        const yaw = 0.7;
        out(b, DOOR.x + Math.cos(yaw) * BODY.doorFront, DOOR.y + Math.sin(yaw) * BODY.doorFront, yaw);
      }, [st('freeze'), st('hide'), st('peek')]),
    crop: [70, 80, 176, 120],
  },
  vision: {
    ru: 'облик 2: его глазами',
    secs: 11.2,
    make: () => scripted(10, (b) => out(b, 120, 200, Math.PI / 2 - 0.65), [st('vision')]),
    crop: [0, 0, 288, 216],
    cols: 12,
  },
};

export const SCENARIOS: Record<string, Scenario> = { ...BASE, ...BODY_SC, ...FX_SC, ...WORLD_SC };
