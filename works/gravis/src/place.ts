// Карниз в старых координатах картины: по ним расставлены галька, лужа и край обрыва в книге поз.
export const HOME: [number, number] = [128, 172];
export const PUDDLE = { x: 84, y: 200, rx: 18, ry: 6 };
export const TUFT = { x: 206, y: 140 };
export const SLAB = { x: 120, y: 174, rx: 62, ry: 24 };
export const PEBBLES: [number, number, number][] = [[72, 160, 2.6], [66, 180, 2.1], [172, 200, 2.4], [184, 162, 1.9], [92, 146, 1.8], [198, 184, 2.2], [114, 205, 2], [150, 142, 1.7]];
export const backEdge = (x: number): number => 116 + 3 * Math.sin(0.045 * x + 0.8) + 2 * Math.sin(0.13 * x) + 0.8 * Math.sin(0.37 * x);
export const lipX = (y: number): number => 238 - (y - 112) * 0.12 + 1.5 * Math.sin(y * 0.21) + 0.7 * Math.sin(y * 0.6);
