// Сцена бродячего театра: камера чуть выше кота и близко, поэтому у стекла он огромный, а у занавеса — маленький.
export const LOOK = {
  w: 304, h: 360,
  tilt: 0.2, dist: 250, zoom: 470,
  target: [0, 0, 66] as [number, number, number],
  cy: 205,
  light: [-0.5, 0.72, 0.78] as [number, number, number],
  steps: [-0.3, 0.2, 0.68],
  edge: 6,
};
