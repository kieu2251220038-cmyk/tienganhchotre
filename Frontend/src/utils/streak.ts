/** Returns the milliseconds until the next local calendar midnight. */
export const getMillisecondsUntilNextMidnight = (): number => {
  const now = new Date();
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
};
