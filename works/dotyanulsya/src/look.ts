// Высокий холст: сверху живут, снизу лежат те, кто жил раньше. Камера низко, поэтому рекс огромный.
export const LOOK = {
  w: 288, h: 384,
  tilt: -0.03, dist: 640, zoom: 640,
  target: [0, 0, 80] as [number, number, number],
  cy: 178,
  light: [0.62, 0.42, 0.66] as [number, number, number],
  steps: [-0.14, 0.3, 0.78],
  edge: 5,
  cut: 269, // ниже этой строки — срез земли, теней там нет
};
export const HOR = 197, CUT = LOOK.cut; // строка горизонта и строка, где земля срезана
export const FRONT = 95; // на этой глубине проходит срез
