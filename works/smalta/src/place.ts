import type { V3 } from './kit';
/** Стена с мозаикой, скамейка, бордюр. Плитка мозаики — CELL. */
export const WALL = -30, HALF = 42, CELL = 1.75, Z0 = 14, ROWS = 29, COLS = 44, BENCH = 11, KERB = 24, ROUND = 4;
/** Где на стене живёт птица (центр тела) и где она стоит, когда вышла. */
export const HOME: V3 = [8, WALL + 0.35, 34], PERCH: V3 = [17, -19, BENCH];
export const cellOf = (x: number, z: number): [number, number] => [Math.floor(x / CELL + COLS / 2), Math.floor((z - Z0) / CELL)];
export const cellAt = (i: number, j: number): [number, number] => [(i - COLS / 2 + 0.5) * CELL, Z0 + (j + 0.5) * CELL];
