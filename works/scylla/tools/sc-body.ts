// Сценарии роли «Тело» — правит только эта роль. Имена: body-…
// Крупные окна вокруг героя: покой и глаза, удар (сбоку и в три четверти), ход, нора, облик.

import { BODY } from '../src/engine/acts';
import { DOOR, MIDDEN } from '../src/engine/state';
import { inDoor, out, prey, scripted, st, type Scenario } from './sc-kit';

/** Окно вокруг мировой точки песка (x, y): ширина, высота. */
const C = (x: number, y: number, w = 136, h = 84): [number, number, number, number] => [Math.round(x - w / 2), Math.round(84 + y * 0.5 - h * 0.62), w, h];

export const BODY_SC: Record<string, Scenario> = {
  'body-idle': {
    ru: 'тело: покой, взгляд, чистка — сбоку',
    secs: 11,
    make: () => scripted(11, (b) => out(b, 140, 180, 0), [st('idle'), st('look', { tx: 60, ty: 230 }), st('groom')]),
    crop: C(140, 180),
    cols: 8,
  },
  'body-idle34': {
    ru: 'тело: покой и взгляд — в три четверти',
    secs: 7.3,
    make: () => scripted(12, (b) => out(b, 140, 180, 0.75), [st('idle'), st('look', { tx: 250, ty: 150 })]),
    crop: C(150, 180),
    cols: 8,
  },
  'body-strike': {
    ru: 'тело: удар, добивающий, взял, ест, бросок — сбоку',
    secs: 13.6,
    make: () => {
      let id = 0;
      const x = 112;
      const y = 186;
      return scripted(13, (b) => {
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
    crop: C(132, 186, 150, 84),
    cols: 8,
  },
  'body-strikeF': {
    ru: 'тело: удар и добивающий — крупно передок',
    secs: 3.1,
    make: () => {
      let id = 0;
      const x = 112;
      const y = 186;
      return scripted(13, (b) => {
        out(b, x, y, 0);
        id = prey(b, 'snail', x + BODY.reach, y).id;
      }, [st('strike', () => ({ id, tx: x + BODY.reach, ty: y })), st('strike2', () => ({ id, tx: x + BODY.reach, ty: y }))]);
    },
    crop: C(140, 186, 76, 50),
    cols: 8,
  },
  'body-strike34': {
    ru: 'тело: удар в три четверти (к зрителю)',
    secs: 3.2,
    make: () => {
      let id = 0;
      const x = 120;
      const y = 150;
      const a = 0.9;
      const tx = x + Math.cos(a) * BODY.reach;
      const ty = y + Math.sin(a) * BODY.reach;
      return scripted(14, (b) => {
        out(b, x, y, a);
        id = prey(b, 'snail', tx, ty).id;
      }, [st('strike', () => ({ id, tx, ty })), st('strike2', () => ({ id, tx, ty }))]);
    },
    crop: C(132, 165, 140, 96),
    cols: 8,
  },
  'body-walk': {
    ru: 'тело: ход, разворот, крадучись',
    secs: 9,
    make: () =>
      scripted(15, (b) => out(b, 60, 190, 0), [
        st('walk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: 150, y1: 190, yaw0: 0, speed: 24 }), 90 / 24),
        st('turn', (b) => ({ yaw0: b.S.hero.yaw, yaw1: b.S.hero.yaw + 2.4 }), 2.4 / 1.4),
        st('stalk', (b) => ({ x0: b.S.hero.x, y0: b.S.hero.y, x1: b.S.hero.x + Math.cos(b.S.hero.yaw) * 30, y1: b.S.hero.y + Math.sin(b.S.hero.yaw) * 30, yaw0: b.S.hero.yaw, speed: 11, crouch: 1 }), 30 / 11),
      ]),
    crop: [20, 100, 230, 110],
    cols: 8,
  },
  'body-crab': {
    ru: 'тело: стойка и щелчок',
    secs: 5.3,
    make: () => {
      let id = 0;
      return scripted(16, (b) => {
        out(b, 110, 188, 0.25);
        id = prey(b, 'crab', 110 + Math.cos(0.25) * BODY.reach, 188 + Math.sin(0.25) * BODY.reach).id;
      }, [
        st('spread', () => ({ id, tx: 110 + Math.cos(0.25) * BODY.reach, ty: 188 + Math.sin(0.25) * BODY.reach })),
        st('tap', () => ({ id, tx: 110 + Math.cos(0.25) * BODY.reach, ty: 188 + Math.sin(0.25) * BODY.reach })),
      ]);
    },
    crop: C(122, 196, 140, 96),
    cols: 8,
  },
  'body-crab34': {
    ru: 'тело: стойка вполоборота к зрителю',
    secs: 4.2,
    make: () => {
      let id = 0;
      const a = 1.05;
      const tx = 110 + Math.cos(a) * BODY.reach;
      const ty = 146 + Math.sin(a) * BODY.reach;
      return scripted(17, (b) => {
        out(b, 110, 146, a);
        id = prey(b, 'crab', tx, ty).id;
      }, [st('spread', () => ({ id, tx, ty }))]);
    },
    crop: C(122, 160, 110, 96),
    cols: 8,
  },
  'body-slow': {
    ru: 'тело: рапид сбоку',
    secs: 6.5,
    make: () => {
      let id = 0;
      return scripted(17, (b) => {
        out(b, 110, 190, 0);
        id = prey(b, 'clam', 110 + BODY.reach, 190, 'filter').id;
      }, [st('slowmo', () => ({ id, tx: 110 + BODY.reach, ty: 190 }))]);
    },
    crop: C(120, 190, 140, 84),
    cols: 8,
  },
  'body-stones': {
    ru: 'тело: поднял камень, положил',
    secs: 7.2,
    make: () => {
      let id = 0;
      return scripted(18, (b) => {
        out(b, 110, 186, 0);
        const o = b.S.world.stones[0];
        o.x = 110 + BODY.mouth;
        o.y = 186;
        id = o.id;
      }, [
        st('pick', () => ({ id, tx: 110 + BODY.mouth, ty: 186 })),
        st('idle', {}, 1.6),
        st('place', () => ({ tx: 110 + BODY.mouth, ty: 186 })),
      ]);
    },
    crop: C(118, 186, 130, 80),
    cols: 8,
  },
  'body-door': {
    ru: 'тело: выглянул, из норы, копает, вылез',
    secs: 17,
    make: () => scripted(19, (b) => inDoor(b, 0.0, 'hid'), [st('peek'), st('doorLook'), st('dig'), st('emerge')]),
    crop: C(DOOR.x + 8, DOOR.y, 130, 84),
    cols: 8,
  },
  'body-home': {
    ru: 'тело: задом в нору, затворка, сон, вышиб, опустился',
    secs: 19,
    make: () =>
      scripted(20, (b) => out(b, DOOR.x + BODY.doorFront, DOOR.y, 0), [st('enter'), st('seal'), st('sleep', {}, 1), st('bust'), st('doorIdle'), st('sink')]),
    crop: C(DOOR.x + 8, DOOR.y, 130, 84),
    cols: 8,
  },
  'body-hide': {
    ru: 'тело: замер, рывок в нору, выглянул',
    secs: 8.6,
    make: () => scripted(21, (b) => out(b, DOOR.x + BODY.doorFront, DOOR.y, 0), [st('freeze'), st('hide'), st('peek')]),
    crop: C(DOOR.x + 14, DOOR.y, 130, 84),
    cols: 8,
  },
  'body-vision': {
    ru: 'тело: его глазами — крупно',
    secs: 11,
    make: () => scripted(22, (b) => out(b, 120, 196, Math.PI / 2 - 0.65), [st('vision')]),
    crop: C(144, 160, 100, 100),
    cols: 8,
  },
};
void inDoor;
