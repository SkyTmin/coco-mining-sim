// Сценарии роли «Техники» — правит только эта роль. Имена: fx-…
// Окна — крупно у места отклика (цель удара, вход норы), чтобы на листе был виден каждый пиксель.

import { BODY } from '../src/engine/acts';
import { DOOR, MIDDEN } from '../src/engine/state';
import { inDoor, out, prey, scripted, st, type Scenario } from './sc-kit';

const TX = 110 + BODY.reach;

export const FX_SC: Record<string, Scenario> = {
  'fx-slowmo': {
    ru: 'рапид крупно у цели: шапка пара, пузырь-линза, схлопывание, волна, пузырьки',
    secs: 6.6,
    make: () => {
      let id = 0;
      return scripted(5, (b) => {
        out(b, 110, 190, 0);
        id = prey(b, 'clam', TX, 190, 'filter').id;
      }, [st('slowmo', () => ({ id, tx: TX, ty: 190 }))]);
    },
    crop: [TX - 60, 120, 120, 80],
    cols: 10,
  },
  'fx-slowmo-wide': {
    ru: 'рапид во весь кадр: волна до ~120 пикс',
    secs: 6.6,
    make: () => {
      let id = 0;
      return scripted(5, (b) => {
        out(b, 110, 190, 0);
        id = prey(b, 'clam', TX, 190, 'filter').id;
      }, [st('slowmo', () => ({ id, tx: TX, ty: 190 }))]);
    },
    crop: [0, 0, 288, 216],
    cols: 8,
  },
  'fx-hunt': {
    ru: 'улитка крупно: удар, добивающий (осколки), взял, ест (крошки), бросок, приземление',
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
        st('idle', {}, 2),
      ]);
    },
    crop: [96, 110, 130, 90],
    cols: 12,
  },
  'fx-door': {
    ru: 'нора крупно: копает (струя песка и муть, свежий песок), вылез',
    secs: 17,
    make: () => scripted(7, (b) => inDoor(b, 0.6, 'hid'), [st('peek'), st('doorLook'), st('dig'), st('emerge'), st('idle', {}, 2)]),
    crop: [DOOR.x - 60, 110, 130, 90],
    cols: 12,
  },
  'fx-home': {
    ru: 'вечер-утро крупно: в нору, затворка, удары изнутри, вышиб',
    secs: 19,
    make: () =>
      scripted(8, (b) => {
        const yaw = 0.7;
        out(b, DOOR.x + Math.cos(yaw) * BODY.doorFront, DOOR.y + Math.sin(yaw) * BODY.doorFront, yaw);
      }, [st('enter'), st('seal'), st('sleep', {}, 2), st('bust'), st('doorIdle'), st('doorIdle', {}, 2)]),
    crop: [DOOR.x - 65, 100, 130, 96],
    cols: 12,
  },
  'fx-night': {
    ru: 'то же ночью: планктон вспыхивает от толчков воды',
    secs: 19,
    make: () =>
      scripted(8, (b) => {
        b.S.T = 188;
        const yaw = 0.7;
        out(b, DOOR.x + Math.cos(yaw) * BODY.doorFront, DOOR.y + Math.sin(yaw) * BODY.doorFront, yaw);
      }, [st('enter'), st('seal'), st('sleep', {}, 2), st('bust'), st('doorIdle')]),
    crop: [DOOR.x - 65, 100, 130, 96],
    cols: 12,
  },
  'fx-walk': {
    ru: 'следы: ход, разворот, крадучись, камни — во весь кадр',
    secs: 22,
    make: () => {
      let id = 0;
      return scripted(2, (b) => {
        out(b, 60, 196, 0);
        const o = b.S.world.stones[0];
        o.x = 230;
        o.y = 200;
        id = o.id;
      }, [
        st('walk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: 200, y1: 200, yaw0: 0.03, speed: 24 }), 140 / 24),
        st('turn', (b) => ({ yaw0: b.S.hero.yaw, yaw1: b.S.hero.yaw + 2.6 }), 2.6 / 1.4),
        st('stalk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: b.S.hero.x + Math.cos(b.S.hero.yaw) * 40, y1: b.S.hero.y + Math.sin(b.S.hero.yaw) * 40, yaw0: b.S.hero.yaw, speed: 11, crouch: 1 }), 40 / 11),
        st('freeze'),
        st('idle', {}, 3),
        st('pick', () => ({ id, tx: 230, ty: 200 })),
      ]);
    },
    crop: [0, 60, 288, 156],
    cols: 6,
  },
  'fx-hide': {
    ru: 'рывок в нору крупно: завихрение, царапины; выглянул',
    secs: 9,
    make: () =>
      scripted(9, (b) => {
        const yaw = 0.7;
        out(b, DOOR.x + Math.cos(yaw) * BODY.doorFront, DOOR.y + Math.sin(yaw) * BODY.doorFront, yaw);
      }, [st('hide'), st('peek'), st('doorIdle', {}, 2)]),
    crop: [DOOR.x - 65, 100, 130, 96],
    cols: 12,
  },
  'fx-crab': {
    ru: 'стойка (кольцо возмущения) и щелчок по раку',
    secs: 6,
    make: () => {
      let id = 0;
      return scripted(4, (b) => {
        out(b, 110, 188, 0);
        id = prey(b, 'crab', 110 + BODY.reach, 188).id;
      }, [st('spread', () => ({ id, tx: 150, ty: 188 })), st('tap', () => ({ id, tx: 150, ty: 188 }))]);
    },
    crop: [60, 100, 140, 100],
    cols: 12,
  },
};
