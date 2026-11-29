import type { Rig, V3 } from './rig/f15-rig';
import type { Px } from './rig/px';
import type { Direction } from './motion';
import type { Pen } from './fx/pen';
import type { FxPalette } from './fx/palette';
import type { JointPose, TechniqueBook } from './technique';
import type { TechniqueTrace } from './technique-fx';
export type XY = [number, number];
export type Variant = 'normal' | 'gold';
export type Rarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'secret';
export interface ImpactContact {
  frame: number;
  freeze?: number; // extra frames held on the contact (0–5)
  shake?: number; // duration in displayed frames after the hold
  amp?: number; // peak camera excursion in field pixels
}
export interface Animation {
  /** Experimental 12 Hz primary pose on the 24 Hz picture clock. */
  poseStep?: 2;
  contacts?: readonly ImpactContact[];
  /** Internal clocks retained when the workshop inserts contact holds. */
  authoredSeconds?: number;
  authoredHits?: number[];
  /** A separately selectable performance by a second character in this painting. */
  companion?: boolean;
  bearings?: number[]; // world bearing in radians of each authored turntable frame
  interrupt?: number[]; // interruptible 24 Hz local frame indices
  /** Physical ground displacement in field pixels, sampled independently of flight or camera shake. */
  groundOffset?: (t: number, side: number) => XY;
  seconds: number;
  hits?: number[]; // contact times in seconds, chronological
  shake?: number; // strength (0..1)
  stop?: number; // seconds to hold the contact pose
  loop?: boolean;
  /** Cuts inside the clip, in story frames (kit/cut.ts): `seconds` is the length shown, the story is longer. */
  cuts?: { at: number; to: number }[];
}
/** Field x/y, contact or reflection style from viewer/water.mjs, age in ticks, radius. */
export type WaterContact = [number, number, number, number, number];
export interface BodyFrame {
  px: Px;
  lit?: Px | null;
  anchor: XY; // ground point in the local sprite
  eye: XY | null;
  points: Record<string, XY>; // named projected sockets, local sprite pixels
  primitives: number;
  /** Projected figure's actual rig and world-space anatomical sockets for studio diagnostics. */
  rig?: Rig;
  joints?: Record<string, V3>;
  waterContacts?: { socket: string; kind: number; phase: number; size: number }[];
  groundShadow?: { radius: number; opacity: number; offsetY?: number; reflectionOpacity?: number };
  planted?: string[]; // sockets on the floor throughout the current stance
  // Post-raster effects, anchored about the feet. Translation is in picture pixels.
  dx?: number;
  dy?: number;
  sx?: number;
  sy?: number;
  rot?: number;
  ghost?: { dx: number; dy: number; alpha: number; front?: boolean };
  flash?: number; // 0..1
  over?: Px; // isolated foreground limb in local sprite coordinates
}
/** Endpoints in field pixels. The first follows the performer and the second stays on the scenery. */
export type SceneryRay = [number, number, number, number, string, number];
export interface FxInput {
  /** Effects anchored to the field rather than to the performer. */
  readonly backdrop: Pen;
  /** Right at the camera: over the scene's foreground, inside the frame (kit/cut.ts, a leaf into the lens). */
  readonly lens: Pen;
  sceneryRay(from: XY, to: XY, color: string, alpha: number): void;
  /** Linear additive RGB energy, composited over the ordinary effect ink. */
  readonly light: Pen;
  readonly palette: FxPalette;
  /** Surface height in field pixels at the particle position. */
  readonly ground: (x: number) => number;
  readonly seed: number;
  readonly options: Readonly<Record<string, number | string | boolean>>;
  under: Pen;
  above: Pen;
  anim: string;
  t: number;
  duration: number;
  hits: number[];
  w: number;
  h: number;
  feet: XY;
  points: Record<string, XY>;
  // Historical transformed socket in field coordinates for arcs and released missiles.
  pointAt: (time: number, name: string) => XY;
  variant: Variant;
  techniqueTrace?: TechniqueTrace;
  /** Studio only (ws events): an effect draws a carried object off the body here, e.g. the hat on the floor. Absent
   * outside the studio journal; calling it changes no pixel. */
  propAt?: (prop: string, at: XY) => void;
}
export interface Creature {
  id: string;
  rarity: Rarity;
  theme: string;
  fxRamp?: FxPalette;
  fxOptions?: Readonly<Record<string, number | string | boolean>>;
  /** Gallery titles for clips whose generic label says too little (named tricks). */
  titles?: Record<string, string>;
  /** Clips besides show and peek whose `over` layer is drawn over the painting frame (a secret trick round the frame). */
  overClips?: string[];
  /** Its own painting size instead of the rarity's (field w, h, body frame, border). */
  size?: PaintingSize;
  /** Standing position in field pixels for standalone clips and showreel chapters. */
  portraitOrigin?: XY;
  /** Chapters inside a group cut directly to the next pose, for authored continuous showreels. */
  reelGroups?: string[][];
  /** Order of the eight walking headings in this scene's continuous showreel. */
  reelWalkRoute?: readonly Direction[];
  animations: Record<string, Animation>;
  frame: (
    anim: string,
    t: number,
    side: number,
    variant: Variant,
    motion?: { headSide: number; gaitPhase: number; techniquePose?: JointPose; pointsOnly?: boolean; secondaryTime?: number },
  ) => BodyFrame; // side 0..15; default 0 = artist's 3/4
  props?: (input: FxInput) => void; // physical targets shown during both held keys and playback
  effects?: (input: FxInput) => void;
  motion?: MotionPlan;
  behavior?: import('./viewer/behavior.mjs').BehaviorConfig;
  techniques?: TechniqueBook;
}
export interface MotionBeat {
  seconds: number;
  at: XY;
  anim: string;
  side?: number;
  lift?: number;
}
export interface MotionPlan {
  stride: number;
  yaw: number;
  fly?: boolean;
  /** A story painting (Ф5 step 2a): the life runs as long as the story needs (at least 12 s) instead of 12–20 s. */
  story?: boolean;
  beats: MotionBeat[];
}
export interface ForegroundProp {
  id: string;
  depth: number;
  paint: (p: Px) => void;
}
export type Scene = ((p: Px, t: number) => void) & { front?: ForegroundProp[]; waterRows?: number[][]; ground?: (x: number) => number }; // opaque field bitmap; 3 s loop
export interface Border {
  wood: [string, string, string, string]; // profile, dark to light; hex strings
  accent: string;
  // decorate on top of common profile; opening starts at (b,b), transparent within
  decorate?: (p: Px, b: number, t: number) => void;
}
/** Field width, height, body frame, border thickness, in painting pixels. */
export type PaintingSize = [number, number, number, number];
export const sizes: Record<Rarity, PaintingSize> = {
  common: [160, 128, 96, 8],
  uncommon: [160, 128, 96, 10],
  rare: [208, 160, 128, 12],
  epic: [208, 160, 128, 14],
  legendary: [256, 208, 160, 16],
  mythic: [256, 208, 160, 18],
  secret: [256, 208, 160, 18],
};
/** A creature's painting size: its own `size` when it has one (a secret may take a larger field), else its rarity's. */
export const sizeOf = (c: { rarity: Rarity; size?: PaintingSize }): PaintingSize => c.size ?? sizes[c.rarity];
