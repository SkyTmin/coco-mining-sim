// Холст квадратный, чёрный до краёв. Смотрим ровно в лоб: точка мира [x, 0, z] лежит на экране в 160 + x, 160 − z.
export const LOOK = {
  w: 320, h: 320,
  tilt: 0, dist: 640, zoom: 640,
  target: [0, 0, 0] as [number, number, number],
  cy: 160,
  light: [-0.5, 0.62, 0.6] as [number, number, number],
  steps: [-0.12, 0.3, 0.76],
  edge: 6,
};
