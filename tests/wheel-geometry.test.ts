import { expect, test } from 'bun:test';
import { MAX_PARTICIPANTS, WHEEL_COLORS } from '@/config/constants';
import { getSliceColor, getSpinRotation, POINTER_ANGLE } from '@/lib/wheel-geometry';

/** How many slices the pointer is past the start of the wheel, e.g. 2.5 is the middle of slice 2. */
function pointerPosition(rotation: number, count: number): number {
  const angle = (((POINTER_ANGLE - rotation) % 360) + 360) % 360;
  return angle / (360 / count);
}

test('stops across the whole winning slice, never on its edges', () => {
  for (const count of [1, 2, 3, 8, 200, MAX_PARTICIPANTS]) {
    for (const index of [0, Math.floor(count / 2), count - 1]) {
      const stops = [0, 0.5, 1].map(
        (random) =>
          pointerPosition(getSpinRotation(1234.5, index, count, 10, random), count) - index
      );
      expect(stops[0]).toBeCloseTo(0.02, 5);
      expect(stops[1]).toBeCloseTo(0.5, 5);
      expect(stops[2]).toBeCloseTo(0.98, 5);
    }
  }
});

test('always spins forward by the requested turns', () => {
  const travelled = getSpinRotation(500, 3, 8, 10, 0.2) - 500;
  expect(travelled).toBeGreaterThanOrEqual(3600);
  expect(travelled).toBeLessThan(3960);
});

test('never gives touching slices the same color', () => {
  for (let count = 2; count <= 50; count++) {
    const colors = Array.from({ length: count }, (_, i) =>
      getSliceColor(i, count, WHEEL_COLORS.dark)
    );
    colors.forEach((color, i) => expect(color).not.toBe(colors[(i + 1) % count] ?? ''));
  }
});
