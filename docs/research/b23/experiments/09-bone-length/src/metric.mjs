// Native pixels of this same member in its rest pose. The separate comparison
// avoids amplifying roundoff at exactly one pixel by subtracting nearly equal ratios.
export function deltaPixels(length, restModel, restWorld) {
  return (length - restModel) * (restWorld / restModel);
}
export function beyondOne(delta) {
  // Four ulps close to 1 are below the resolvable precision of the coordinate input.
  return Math.abs(delta) > 1 + 4 * Number.EPSILON;
}
