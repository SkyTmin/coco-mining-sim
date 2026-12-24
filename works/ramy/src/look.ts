// Рама снимается строго спереди и издалека: одна единица мира — одна точка картины.
// Высоким картинам нужен холст повыше.
// Каждой раме свой холст: ширина и высота, по умолчанию 480×520.
const SIZE: Record<string, [number, number]> = { stirka: [720, 836], smalta: [780, 650], ten: [720, 690], gravis: [660, 560], ponchik: [660, 600], zenit: [660, 660], dotyanulsya: [480, 580], murlen: [480, 580], raskat: [480, 580], marshal: [560, 660], kotel: [620, 580], klubok: [680, 690], klepa: [580, 680], pluh: [680, 610], prishchur: [700, 640], fyu: [840, 640], plush: [620, 630], skolzik: [600, 560], bulk: [640, 640], polus: [640, 640], strazh: [640, 640], baran: [660, 720] };
const [WW, HH] = SIZE[process.argv[2]] ?? [480, 520];
export const LOOK = { w: WW, h: HH, tilt: 0, dist: 6000, zoom: 6000, target: [0, 0, 0] as [number, number, number], cy: HH / 2, light: [-0.5, 0.72, 0.62] as [number, number, number], steps: [-0.1, 0.34, 0.74], edge: 3 };
