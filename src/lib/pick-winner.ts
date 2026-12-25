interface Pick {
  /** Names to show during the spin, always including the winner. */
  readonly visible: readonly string[];
  /** The winner's position in `visible`. */
  readonly index: number;
}

/**
 * Picks from every entry with equal odds, not just the ones on the wheel. A winner that
 * isn't on the wheel takes over a random slice.
 */
export function pickWinner(
  entries: readonly string[],
  visible: readonly string[],
  random: () => number = Math.random
): Pick {
  const winner = entries[Math.floor(random() * entries.length)] ?? '';
  const slices = visible.flatMap((name, index) => (name === winner ? [index] : []));
  const randomSlice = Math.floor(random() * (slices.length || visible.length));

  const shownAt = slices[randomSlice];
  if (shownAt !== undefined) return { visible, index: shownAt };
  return {
    visible: visible.map((name, index) => (index === randomSlice ? winner : name)),
    index: randomSlice,
  };
}
