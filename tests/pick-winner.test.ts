import { expect, test } from 'bun:test';
import { pickWinner } from '@/lib/pick-winner';

/** Winner for each entry in turn, as if the random pick had landed on it. */
function winnersForEveryEntry(entries: readonly string[], visible: readonly string[]): string[] {
  return entries.map((_, i) => {
    const rolls = [(i + 0.5) / entries.length, 0.99];
    const pick = pickWinner(entries, visible, () => rolls.shift() ?? 0);
    expect(pick.visible).toHaveLength(visible.length);
    return pick.visible[pick.index] ?? '';
  });
}

test('every entry wins equally often, on the wheel or not', () => {
  const entries = ['a', 'b', 'b', 'c', 'd'];
  expect(winnersForEveryEntry(entries, ['b', 'd'])).toEqual(entries);
  expect(winnersForEveryEntry(entries, entries)).toEqual(entries);
});

test('leaves the wheel alone when the winner is already on it', () => {
  const visible = ['a', 'b'];
  expect(pickWinner(['a'], visible).visible).toBe(visible);
});
