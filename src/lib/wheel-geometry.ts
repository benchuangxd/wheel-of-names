/** The pointer sits on the right; the wheel measures degrees clockwise from the top. */
export const POINTER_ANGLE = 90;

/** Share of a slice kept clear at each edge, so the winner is never in doubt. */
const EDGE_MARGIN = 0.02;

/** Rotation that puts the pointer `position` (0 to 1) of the way through a slice. */
export function getRestingRotation(index: number, count: number, position: number): number {
  return POINTER_ANGLE - (index + position) * (360 / count);
}

/** Clockwise rotation that ends at a random point inside the winning slice. */
export function getSpinRotation(
  currentRotation: number,
  index: number,
  count: number,
  revolutions: number,
  random: number = Math.random()
): number {
  const position = EDGE_MARGIN + random * (1 - 2 * EDGE_MARGIN);
  const offset = getRestingRotation(index, count, position) - currentRotation;
  return currentRotation + (((offset % 360) + 360) % 360) + revolutions * 360;
}

/** Repeats the palette, without giving the touching first and last slices the same color. */
export function getSliceColor(index: number, count: number, colors: readonly string[]): string {
  const wrapsToFirst = count > 1 && index === count - 1 && index % colors.length === 0;
  return colors[wrapsToFirst ? 1 : index % colors.length] ?? '';
}

/** Largest label size (on the library's 500px base canvas) that still fits a slice's height. */
export function getLabelSize(count: number): number {
  return Math.min(46, 700 / count);
}
