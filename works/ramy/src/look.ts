// Рама снимается строго спереди и издалека: одна единица мира — одна точка картины.
// Высоким картинам нужен холст повыше.
const HH = ['dotyanulsya', 'murlen', 'raskat'].includes(process.argv[2]) ? 580 : 520;
export const LOOK = { w: 480, h: HH, tilt: 0, dist: 6000, zoom: 6000, target: [0, 0, 0] as [number, number, number], cy: HH / 2, light: [-0.5, 0.72, 0.62] as [number, number, number], steps: [-0.1, 0.34, 0.74], edge: 3 };
