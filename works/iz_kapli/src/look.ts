// Холст квадратный и чёрный до краёв. Камера сбоку, почти вровень с землёй: жизнь идёт мимо, как в музейной витрине.
export const LOOK = {
  w: 320, h: 320,
  tilt: 0.1, dist: 520, zoom: 650,
  target: [0, 0, 70] as [number, number, number],
  cy: 172,
  light: [0.42, 0.62, 0.66] as [number, number, number],
  steps: [-0.12, 0.3, 0.76],
  edge: 6,
};
export const GROUND = 259; // строка экрана, где стоят ноги
