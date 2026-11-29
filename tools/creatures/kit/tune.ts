// Knobs: the numbers of a painting that the computer may tune (`ws tune`) instead of the author turning them by hand
// round after round [owner 29.11: «чтобы работал компьютер в основном… так и лимиты экономятся»].
// A painting writes `knob('kairos.bob', 0.75)` where it would write 0.75. Drawn normally it is 0.75; the tuner sets
// other values while it searches, then prints the best ones for the author to write back.
const overrides = new Map<string, number>();

export function knob(name: string, value: number): number {
  return overrides.get(name) ?? value;
}
export function setKnobs(values: Record<string, number>) {
  overrides.clear();
  for (const [k, v] of Object.entries(values)) overrides.set(k, v);
}
export const clearKnobs = () => overrides.clear();
