// Бельчонок Шустрик. Сидит столбиком на длинных задних лапах, передние у груди; хвост пушистой буквой S поднимается
// за спиной выше ушей и кончиком загибается вперёд. На четырёх лапах туловище ложится горизонтально, хвост тянется
// назад и вверх дугой. Ноги ставятся по kit/quad-gait (шаг 75/25, ws gait), длина костей постоянна (ik), хвост
// догоняет тело пружиной (kit/spring). Позы — в acorn_squirrel-poses.ts; здесь только анатомия и рисунок.
import { readCreatureCard, type CreatureCard } from '../../tools/creatures/bodies/card-data';
import { hash, hx, ik, mixc, TAU } from '../../tools/creatures/kit/f11-mobkit';
import { quadBob, quadFoot, quadRoll, type QuadLeg } from '../../tools/creatures/kit/quad-gait';
import { follow } from '../../tools/creatures/kit/spring';
import { finishSurfaces } from '../../tools/creatures/kit/surface-work';
import { F3, Rig, vadd, vlen, vlerp, vmul, vnorm, vsub, type Mat, type Tones, type V3 } from '../../tools/creatures/rig/f15-rig';
import { projectFigure, scaleFigure } from '../../tools/creatures/rig/figure';
import type { JointPose } from '../../tools/creatures/technique';
import type { Creature, Variant } from '../../tools/creatures/types';
import { clips, poseAt } from './acorn_squirrel-poses';

const card = readCreatureCard('acorn_squirrel');
export const SCALE = card.proportions.scale ?? 2.3;
/** Bone lengths (units): the gate checks they never change (acorn_squirrel.studio.json → bones). */
export const BONES = { thigh: 4.6, shin: 4.4, upperArm: 3.3, foreArm: 3.1 };
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const mat = (...hex: string[]): Mat => ({ T: hex.map((c) => hx(c)) as Tones });
const INK = '#21130e';
const view: V3 = [0, 0.8, 0.6];

function palette(c: CreatureCard, variant: Variant) {
  const sw = (name: string, idx: number[]): Mat => {
    const tones = c.materials.find((m) => m.name === name)!.tones;
    const ramp = idx.map((i) => hx(tones[i])) as Tones;
    return { T: variant === 'normal' ? ramp : (ramp.map((col, i) => mixc(col, hx(['#4c3928', '#95672c', '#e7bb56', '#ffeba1'][i]), 0.78)) as Tones) };
  };
  return {
    coat: sw('coat', [0, 1, 3, 4]),
    coatLit: sw('coat', [1, 2, 4, 5]),
    cream: sw('cream', [0, 1, 3, 4]),
    tail: sw('tail', [0, 1, 3, 4]),
    fringe: sw('tail', [1, 2, 4, 5]),
    dark: sw('dark', [0, 1, 2, 3]),
    nut: sw('acorn', [0, 1, 2, 3]),
    capM: sw('acorn', [4, 4, 5, 5]),
  };
}
type Palette = ReturnType<typeof palette>;
const eyeMat = mat('#07050a', '#120c10', '#2a1c1c', '#4a3430');
const pink = mat('#5a3430', '#80504a', '#a8726a', '#c99a8a');

/** One pose → the squirrel's joints in rig units (feet on z = 0). */
function skeleton(p: JointPose, course: number, phase: number, walk: number, stride: number, t: number, anim: string) {
  const get = (k: string) => p[k] ?? 0;
  const up = 1 - clamp(p.down ?? 0), tall = get('tall'), curl = clamp(get('curl'));
  const floor = F3.yaw(course + get('turn'));
  const bob = walk ? walk * 0.35 * quadBob(phase) : 0, roll = walk ? walk * 0.05 * quadRoll(phase) : 0;
  const hipZ = 4.6 + 1.9 * tall - 1.7 * curl + get('jump') - 0.8 * (get('crouch') + get('slump')) - bob + 2.2 * (1 - up);
  const hip = floor.at(-1.2 + 0.4 * get('lean') + 1.6 * (1 - up), 0, hipZ).roll(roll);
  // Body pitch: nose up when sitting (−1.25), level on all fours (−0.1), rounded forward in the ball.
  const body = hip.pitch(mix(-0.1, -1.22, up) - 0.22 * tall + 1.05 * curl + 0.22 * get('dig') + get('pitch') - 0.18 * get('lean') * up).roll(get('roll'));
  const neck = body.p(11.8 - 2.2 * curl, 0, -0.2);
  const H = new F3(vadd(vadd(neck, vmul(floor.u, 2.6 * up + 3.4 * (1 - up) - 1.6 * curl)), vmul(floor.f, 0.8 * (1 - up))), floor.f, floor.s, floor.u)
    .turn(get('headTurn'))
    .pitch(get('nod') + 0.55 * curl - 0.12 * (1 - up))
    .roll(get('tilt'));
  // Feet. Walking: the four feet from the shared quadruped walk; standing: hind feet flat, fore feet at the chest.
  const legStride = stride * 0.75;
  const foot = (leg: QuadLeg) => (walk > 0.001 ? quadFoot(phase, leg, legStride, 0.75) : { forward: 0, lift: 0, planted: true, swing: 0 });
  const hindFeet = [-1, 1].map((s) => {
    const g = foot(s < 0 ? 'hindL' : 'hindR');
    const sit = floor.p(-1.0 + 0.3 * get('lean'), s * 3.5, 0.9);
    const allFours = floor.p(-2.6 + g.forward, s * 3.1, 0.9 + 2.6 * g.lift);
    let at = vlerp(allFours, sit, up);
    at = vadd(at, floor.v(get('hopFwd'), 0, Math.max(0, get('jump')) * 0.85));
    at = vlerp(at, floor.p(0.6, s * 3.4, 0.9), curl);
    return { at, g };
  });
  const shoulders = [-1, 1].map((s) => body.p(9.8 - 1.2 * curl, s * 2.6, -1.6));
  const foreFeet = [-1, 1].map((s) => {
    const name = s < 0 ? 'L' : 'R';
    const g = foot(s < 0 ? 'foreL' : 'foreR');
    const ground = floor.p(8.4 + g.forward + 0.3 * get('reach'), s * 2.5, 0.7 + 2.2 * g.lift + Math.max(0, get('jump')) * 0.85);
    // at the chest, paws together (holding the acorn in front of the cream bib)
    const chest = body.p(10.6, s * 1.25, -4.4);
    const mouth = H.p(4.1, s * 1.2, -1.6);
    // digging: the paws scrape the ground in turn in front of the hind feet
    const d = get('dig'), stroke = Math.sin((get('digPhase') + (s < 0 ? 0 : 0.5)) * TAU);
    const scrape = floor.p(9.6 + 1.8 * stroke, s * 2.0, 0.8 + 1.3 * Math.max(0, stroke));
    let at = vlerp(ground, chest, up);
    at = vlerp(at, mouth, clamp(get('pawUp')));
    at = vlerp(at, scrape, clamp(d));
    // one paw reaching out (a pat, a wave, a point)
    at = vadd(at, vmul(floor.f, get('reach' + name)));
    at = vadd(at, vmul(floor.u, get('lift' + name)));
    at = vlerp(at, body.p(9.2, s * 1.4, -4.2), curl);
    return { at, g };
  });
  // Tail: a chain of points in the floor frame behind the hip, from an upright S (sitting) to a raised streamer
  // (on all fours) or wrapped over the ball (asleep); `tailSway` and the spring lay a side swing along it.
  const tailBase = hip.p(-4.4, 0, 0.4);
  const S = [[0, 0, 0], [-4.2, 0, 4.0], [-5.2, 0, 9.4], [-4.2, 0, 14.6], [-2.2, 0, 18.4], [0.2, 0, 19.6]];
  const L = [[0, 0, 0], [-4.4, 0, 2.4], [-7.4, 0, 6.2], [-8.4, 0, 10.4], [-7.0, 0, 13.6], [-4.6, 0, 14.6]];
  const C = [[0, 0, 0], [-1.6, 2.2, 3.4], [1.4, 4.2, 6.8], [5.4, 4.0, 8.2], [8.8, 1.8, 7.6], [10.4, -1.0, 6.0]];
  const lowTail = clamp(get('tailLow'));
  const fluff = get('fluff');
  const tail = S.map((s0, i) => {
    const u = i / (S.length - 1);
    const a = vlerp(vlerp(L[i] as V3, s0 as V3, up), C[i] as V3, curl);
    const sway = (get('tailSway') + get('springSway')) * u * u * 6;
    const lag = get('springLag') * u * u * 4;
    return vadd(tailBase, floor.v(a[0] + lag - lowTail * u * 6, a[1] + sway, a[2] * (1 - 0.55 * lowTail) - lag * 0.4 + fluff * u * 0.8));
  });
  return { floor, hip, body, H, up, curl, tall, hindFeet, shoulders, foreFeet, tail, tailBase };
}
type Bones = ReturnType<typeof skeleton>;

/** Short strokes of fur on an ellipsoid, pointing back along the body. */
function fur(r: Rig, F: F3, center: V3, radii: V3, rows: number, lanes: number, tones: Tones, seed: number, dir: V3 = [-0.7, 0, 0]) {
  for (let row = 0; row < rows; row++) {
    const f = -0.8 + (row * 1.6) / Math.max(1, rows - 1);
    const ring = Math.sqrt(1 - f * f);
    for (let i = 0; i < lanes; i++) {
      const a = (TAU * (i + 0.5 * (row % 2) + hash(i, row, seed) * 0.3)) / lanes;
      const c = Math.cos(a), s = Math.sin(a);
      const at = F.p(center[0] + radii[0] * f, center[1] + radii[1] * ring * c, center[2] + radii[2] * ring * s);
      const end = vadd(at, F.v(dir[0] - hash(row, i, seed) * 0.5, dir[1] + 0.2 * c, dir[2] + 0.25 * s));
      r.line(at, end, mixc(tones[i % 3 ? 1 : 0], tones[2], 0.25 + 0.4 * hash(i, row, seed + 3) + 0.15 * s), 0, 0.32);
    }
  }
}

function catmull(points: V3[], u: number): V3 {
  const n = points.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), k = x - i;
  const P = (j: number) => points[Math.max(0, Math.min(n, j))];
  const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
  return [0, 1, 2].map((m) => 0.5 * (2 * b[m] + (-a[m] + c[m]) * k + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * k * k + (-a[m] + 3 * b[m] - 3 * c[m] + d[m]) * k * k * k)) as V3;
}

function drawTail(r: Rig, g: Bones, m: Palette, j: Record<string, V3>) {
  r.tag = 'tail';
  const N = 16;
  const pts = Array.from({ length: N + 1 }, (_, i) => catmull(g.tail, i / N));
  const radius = (u: number) => 1.6 + 3.6 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 0.7 + 0.6 * u;
  for (let i = 1; i <= N; i++) r.cap(pts[i - 1], pts[i], radius((i - 1) / N), radius(i / N), m.tail);
  // the fluffy fringe: long hairs combed outward from the spine of the tail, lighter at the tips (backlit)
  for (let i = 1; i <= N; i++) {
    const u = i / N, a = pts[i], d = vnorm(vsub(pts[i], pts[i - 1]));
    for (let k = 0; k < 7; k++) {
      const ang = (TAU * (k + 0.5 * (i % 2))) / 7;
      const side = vnorm(vadd(vmul(g.floor.s, Math.cos(ang)), vmul(vnorm(vsub(vmul(g.floor.u, 1), vmul(d, d[2]))), Math.sin(ang))));
      const rr = radius(u) * (0.85 + 0.2 * hash(i, k, 5));
      const root = vadd(a, vmul(side, rr * 0.7));
      const tip = vadd(vadd(a, vmul(side, rr * 1.08)), vmul(d, 0.7 + 0.5 * hash(k, i, 9)));
      r.line(root, tip, k % 4 === 0 ? m.fringe.T[3] : k % 2 ? m.fringe.T[2] : m.tail.T[2], 0, 0.3);
      // inner strands: the tail is a mass of hair, not a smooth tube
      if (k % 2 === 0) r.line(vadd(a, vmul(side, rr * 0.2)), vadd(vadd(a, vmul(side, rr * 0.75)), vmul(d, 1.1)), m.tail.T[k % 4 ? 1 : 3], 0, 0.32);
    }
  }
  // the body of the tail: locks of hair in three tones combed along it, so no patch of one colour stays flat
  for (let i = 1; i <= N; i++) {
    const u = i / N, a = pts[i], d = vnorm(vsub(pts[i], pts[i - 1]));
    // on the surface turned to the viewer (inside the tube a stroke is hidden)
    const cam = vnorm(vsub(view, vmul(d, d[0] * view[0] + d[1] * view[1] + d[2] * view[2])));
    const across = vnorm([d[1] * cam[2] - d[2] * cam[1], d[2] * cam[0] - d[0] * cam[2], d[0] * cam[1] - d[1] * cam[0]]);
    for (let k = 0; k < (u < 0.65 ? 22 : 13); k++) {
      const th = (hash(i, k, 41) - 0.5) * 3.0;
      const n = vnorm(vadd(vmul(cam, Math.cos(th)), vmul(across, Math.sin(th))));
      const root = vadd(a, vmul(n, radius(u) * 1.02));
      const tone = [m.tail.T[2], m.fringe.T[2], m.tail.T[1], m.fringe.T[1]][(i + k) % 4];
      r.line(root, vadd(root, vadd(vmul(d, 1.6 + hash(i, k, 47)), vmul(n, 0.3))), tone, 0, 0.34);
    }
  }
  j.tailTip = pts[N];
  j.tailMid = pts[Math.round(N / 2)];
  j.tailBase = pts[0];
}

function drawBody(r: Rig, g: Bones, m: Palette, p: JointPose, j: Record<string, V3>) {
  const b = g.body;
  r.tag = 'body';
  // haunches: big round thighs either side of the hips
  for (const s of [-1, 1]) {
    r.tag = 'leg' + (s < 0 ? 'L' : 'R');
    r.ell(g.hip, [0.6, s * 2.5, 0.2], [4.3, 2.7, 3.9], m.coat);
    fur(r, g.hip, [0.6, s * 2.5, 0.2], [4.3, 2.7, 3.9], 4, 8, m.coat.T, 20 + s);
  }
  r.tag = 'body';
  r.ell(b, [4.2, 0, -0.2], [6.2, 4.0, 4.4], m.coat);
  fur(r, b, [4.2, 0, 0.4], [6.2, 4.0, 4.2], 6, 12, m.coatLit.T, 31);
  r.ell(b, [9.2, 0, 0.1], [3.9, 3.5, 3.7], m.coat);
  // the cream bib and belly (front of the body)
  r.tag = 'belly';
  r.ell(b, [5.6, 0, -2.6], [6.0, 2.9, 2.2], m.cream);
  fur(r, b, [5.6, 0, -2.7], [5.4, 2.6, 2.0], 4, 8, m.cream.T, 47, [0.6, 0, -0.3]);
  // a rim of light along the back (the sun is upper right)
  r.tag = 'body';
  for (let i = 0; i < 9; i++) r.dot(b.p(1 + i * 1.2, 2.2, 3.6 - Math.abs(i - 4) * 0.25), m.coatLit.T[3], 0, 0.7, 0.75);
  j.body = b.p(4.2, 0, 0);
  j.belly = b.p(5.6, 0, -3.4);
  j.chest = b.p(10, 0, -3.2);
  j.hips = g.hip.o;
  void p;
}

function drawLegs(r: Rig, g: Bones, m: Palette, j: Record<string, V3>) {
  for (const [i, s] of [-1, 1].entries()) {
    const name = s < 0 ? 'L' : 'R';
    // hind leg: hip joint → knee (IK) → ankle, then the long flat foot
    const hipJ = g.hip.p(0.8, s * 3.0, -0.4);
    const ankle = g.hindFeet[i].at;
    const pole = vadd(vmul(g.floor.f, 1), vmul(g.floor.u, 0.5));
    const knee = ik(hipJ, ankle, BONES.thigh, BONES.shin, vadd(pole, vmul(g.floor.s, s * 0.3)));
    const dir = vnorm(vsub(ankle, knee)), heel = vadd(knee, vmul(dir, BONES.shin));
    j['hip' + name] = hipJ;
    j['knee' + name] = knee;
    j['ankle' + name] = heel;
    r.tag = 'leg' + name;
    r.cap(hipJ, knee, 2.4, 1.7, m.coat);
    r.cap(knee, heel, 1.5, 0.95, m.coat);
    const lift = g.hindFeet[i].g.lift;
    // the foot: flat on the ground, toes forward; in the air it hangs toes down
    const toeDir = vnorm(vadd(g.floor.f, vmul(g.floor.u, -0.9 * lift - 0.5 * g.curl)));
    const toe = vadd(heel, vmul(toeDir, 4.2));
    r.cap(heel, toe, 0.95, 0.75, m.coat);
    for (let k = -1; k <= 1; k++) r.dot(vadd(toe, vadd(vmul(g.floor.s, k * 0.55), vmul(toeDir, 0.5))), m.dark.T[1], 0, 0.6);
    j['hind' + name] = vlerp(heel, toe, 0.5);
    // fore leg: shoulder → elbow (IK) → wrist → small paw with fingers
    const shoulder = g.shoulders[i], goal = g.foreFeet[i].at;
    const ePole = vlerp(vadd(vmul(g.floor.f, -1), vmul(g.floor.u, -0.4)), vadd(vadd(vmul(g.floor.s, s * 1.2), vmul(g.floor.f, 0.5)), vmul(g.floor.u, -0.5)), g.up);
    // the paw (0.7 past the wrist) is what stands on the goal, so a planted paw stays put as the arm swings over it
    const elbow = ik(shoulder, goal, BONES.upperArm, BONES.foreArm + 0.7, vadd(ePole, vmul(g.floor.s, s * 0.5)));
    const fdir = vnorm(vsub(goal, elbow)), wrist = vadd(elbow, vmul(fdir, BONES.foreArm));
    j['shoulder' + name] = shoulder;
    j['elbow' + name] = elbow;
    j['wrist' + name] = wrist;
    r.tag = 'arm' + name;
    r.cap(shoulder, elbow, 1.55, 1.15, m.coat);
    r.cap(elbow, wrist, 1.1, 0.8, m.coatLit);
    const paw = vadd(wrist, vmul(fdir, 0.7));
    r.ball(paw, 0.9, m.coat);
    for (let k = -1; k <= 1; k++) r.dot(vadd(paw, vadd(vmul(fdir, 0.7), vmul(g.floor.s, k * 0.45))), m.dark.T[2], 0, 0.55);
    j['paw' + name] = paw;
    j['fore' + name] = paw;
  }
}

function drawHead(r: Rig, g: Bones, m: Palette, p: JointPose, j: Record<string, V3>) {
  const h = g.H, lids = clamp(p.lids ?? 0), wonder = p.wonder ?? 0, ears = p.ears ?? 0, chew = p.chew ?? 0;
  r.tag = 'head';
  r.ell(h, [0, 0, 0], [4.5, 3.9, 3.9], m.coat);
  fur(r, h, [0, 0, 0.3], [4.3, 3.8, 3.7], 4, 12, m.coatLit.T, 53);
  // cheeks and the cream of the muzzle and throat
  const puff = 1 + 0.35 * (p.cheeks ?? 0);
  for (const s of [-1, 1]) r.ell(h, [2.1, s * 2.3, -1.5], [2.2, 1.6 * puff, 1.6 * puff], m.cream);
  r.ell(h, [3.4, 0, -1.0], [2.4, 2.2, 1.9], m.coatLit);
  r.tag = 'nose';
  r.ell(h, [5.3, 0, -0.7], [0.7, 0.9, 0.6], m.dark);
  r.dot(h.p(5.8, -0.3, -0.4), hx('#b08070'), 0, 0.5);
  r.dot(h.p(5.0, 0, -1.9 - 0.3 * chew), m.dark.T[2], 0, 0.5);
  r.tag = 'whiskers';
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      if (i < 1) r.line(h.p(4.8, s * 1.3, -1.0), h.p(5.6, s * 2.9, -0.8 + 0.3 * (p.whisk ?? 0)), m.dark.T[2], 0, 0.4);
  for (const s of [-1, 1]) {
    const name = s < 0 ? 'L' : 'R';
    // the eye: big, black and glossy with a pale ring of fur round it
    const eye = h.at(2.0, s * 2.55, 0.9).turn(s * 0.95);
    r.tag = 'head';
    r.ell(eye, [0.05, 0, 0], [0.6, 1.55, 1.7], m.coatLit);
    r.tag = 'eye' + name;
    const start = r.prims.length;
    if (lids < 0.85) {
      r.ell(eye, [0.55, 0, 0.05 - 0.4 * lids], [1.0, 1.35 + 0.3 * wonder, (1.5 + 0.35 * wonder) * (1 - 0.75 * lids)], eyeMat);
      if (vlen(vsub(eye.f, view)) < 1.6 && lids < 0.6) {
        r.dot(eye.p(1.5, -0.4, 0.6), hx('#fffbe8'), 0, 0.45, 0.9);
        r.dot(eye.p(1.5, 0.35, -0.5), hx('#5a4038'), 0, 0.4, 0.8);
      }
      if (s > 0) r.eye = eye.p(1.7, 0, 0.3);
    } else {
      r.ell(eye, [0.6, 0, 0.2], [0.9, 1.5, 1.4], m.coat);
      r.line(eye.p(1.45, -1.2, 0), eye.p(1.45, 1.2, 0.1), m.dark.T[0]);
    }
    r.markEye(start, s, lids < 0.85);
    // the ear with its tassel (the red squirrel's autumn tufts); `ears` lays them back
    r.tag = 'ears';
    const base = h.p(-0.6, s * 2.0, 3.1);
    const up = vnorm(vadd(vadd(vmul(h.u, 1), vmul(h.f, -0.25 - 0.7 * ears)), vmul(h.s, s * 0.25)));
    r.spike(base, up, 3.6, 1.55, m.coat, 6);
    r.spike(vadd(base, vadd(vmul(up, 0.5), vmul(h.f, 0.45))), up, 2.4, 0.8, pink, 4);
    const tipAt = vadd(base, vmul(up, 3.4));
    const tuftDir = vnorm(vadd(up, vmul(h.f, -0.5)));
    for (let k = 0; k < 2; k++) r.line(tipAt, vadd(tipAt, vadd(vmul(tuftDir, 1.2 + 0.3 * k), vmul(h.s, s * 0.3 * (k - 0.5)))), m.dark.T[2 + k], 0, 0.35);
    j['ear' + name] = tipAt;
  }
  j.head = h.o;
  j.nose = h.p(5.8, 0, -0.6);
  j.mouth = h.p(4.6, 0, -2.2);
}

function drawAcorn(r: Rig, at: V3, F: F3, m: Palette, spin = 0) {
  r.tag = 'acorn';
  const A = new F3(at, F.f, F.s, F.u).roll(spin);
  r.ell(A, [0, 0, -0.3], [1.15, 1.15, 1.5], m.nut);
  r.dot(A.p(0.6, -0.4, -0.1), m.nut.T[3], 0, 0.6, 0.9);
  r.ell(A, [0, 0, 0.75], [1.35, 1.35, 0.75], m.capM);
  r.line(A.p(0, 0, 1.4), A.p(0, 0, 2.0), m.dark.T[1]);
}

const loops: Record<string, number> = { idle: 3, walk: 1, sleep: 3, turn: 4 };

export function squirrelFrame(c: CreatureCard = card): Creature['frame'] {
  const palettes = { normal: palette(c, 'normal'), gold: palette(c, 'gold') };
  const stride = c.life.stride / SCALE;
  return (anim, t, side, variant, steer) => {
    const p: JointPose = { ...poseAt(anim, t), ...steer?.techniquePose };
    const get = (k: string) => p[k] ?? 0;
    // turning on the spot: on all fours, stepping in place while the bearing comes round
    const walk = anim === 'walk' || anim === 'turn' ? 1 : clamp(get('walk'));
    const phase = anim === 'walk' ? (steer?.gaitPhase ?? t) : anim === 'turn' ? t * 2 : get('walkPhase');
    if (anim === 'turn') p.down = 1;
    const period = loops[anim] ?? 0;
    const breath = period ? Math.sin((t * TAU) / period) : 0;
    if (anim === 'walk') { p.down = 1; p.nod = (p.nod ?? 0) - 0.1; }
    if (anim === 'idle') {
      p.nod = get('nod') + 0.04 * breath;
      p.whisk = 0.5 * Math.sin(t * TAU * 2);
      if (t > 2.2 && t < 2.38) p.lids = Math.sin(((t - 2.2) * Math.PI) / 0.18);
    }
    if (get('chewing') > 0) {
      p.chew = Math.max(get('chew'), 0.5 - 0.5 * Math.cos(get('chewing') * TAU));
      p.nod = get('nod') + 0.05 * Math.sin(get('chewing') * TAU); // the head bobs with each bite
    }
    // the tail follows the body's sway and lean with a spring: it lags, overshoots and settles
    const D = clips[anim]?.seconds ?? 1;
    const lean = (time: number) => {
      const q = poseAt(anim, time);
      return [(q.lean ?? 0) + 3 * (q.jump ?? 0) * 0.15 + (q.hopFwd ?? 0) * 0.4, (q.headTurn ?? 0) + (q.tailSway ?? 0)];
    };
    if (anim !== 'walk' && anim !== 'sleep') {
      const [lag, sway] = follow(`acorn_squirrel:tail:${anim}`, D, !!clips[anim]?.loop, { f: 1.6, z: 0.45, r: -0.2 }, lean, t);
      p.springLag = (lean(t)[0] - lag) * 0.6;
      p.springSway = (sway - lean(t)[1]) * 0.25;
    } else if (anim === 'walk') {
      p.springSway = 0.16 * Math.sin((phase - 0.2) * TAU);
      p.springLag = 0.25 + 0.15 * Math.sin((phase - 0.1) * TAU * 2);
    }
    const course = c.life.yaw + ((side + (anim === 'turn' ? (t * 4) % 1 : 0)) * Math.PI) / 8;
    const g = skeleton(p, course, phase, walk, anim === 'turn' ? stride * 0.2 : stride, t, anim);
    const m = palettes[variant];
    const r = new Rig(), j: Record<string, V3> = {};
    r.innerInk = hx(INK);
    if (!steer?.pointsOnly) {
      drawTail(r, g, m, j);
      drawBody(r, g, m, p, j);
      drawLegs(r, g, m, j);
      drawHead(r, g, m, p, j);
      const hold = get('hold');
      if (hold > 0.5) {
        const at = vadd(vlerp(g.foreFeet[0].at, g.foreFeet[1].at, 0.5), vmul(g.H.f, 0.9));
        drawAcorn(r, at, g.floor, m, get('acornSpin'));
        j.acorn = at;
      }
    } else {
      // points only (the engine asks for sockets): the same joints without drawing
      drawTail(new Rig(), g, m, j);
      drawBody(new Rig(), g, m, p, j);
      drawLegs(new Rig(), g, m, j);
      drawHead(new Rig(), g, m, p, j);
      j.acorn = vadd(vlerp(g.foreFeet[0].at, g.foreFeet[1].at, 0.5), vmul(g.H.f, 0.9));
    }
    j.acorn ??= vadd(vlerp(g.foreFeet[0].at, g.foreFeet[1].at, 0.5), vmul(g.H.f, 0.9));
    for (const [k, v] of Object.entries(j)) j[k + 'Ground'] = [v[0], v[1], 0];
    finishSurfaces(r, g.floor, [
      [m.coat, 'fur'], [m.coatLit, 'fur'], [m.cream, 'fur'], [m.tail, 'fur'], [m.fringe, 'fur'],
      [m.dark, 'skin'], [m.nut, 'metal'], [m.capM, 'skin'], [pink, 'skin'],
    ], 'skin');
    scaleFigure(r, j, SCALE);
    const frame = projectFigure(r, 96, [48, 86], j, INK, 3.4, true);
    frame.dx = Math.round(get('x'));
    frame.dy = Math.round(get('y'));
    frame.sx = frame.sy = 1 + get('zoom');
    const air = Math.max(0, get('jump'));
    frame.groundShadow = { radius: 13 + 3 * (1 - g.up), offsetY: frame.dy, opacity: Math.max(0, 0.7 - air * 0.05) };
    frame.planted = [];
    void breath;
    return frame;
  };
}
