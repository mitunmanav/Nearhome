const minute = 60_000;
const longestWait = 12 * 60 * minute;

/**
 * Guards a paid call. Two people asking at the same moment share one call. After a failure it
 * rests for 1 minute, then 2, 4, 8 and so on, so an answer that keeps failing can't be bought
 * again and again.
 */
export function careful<T>(make: (key: string, text: string) => Promise<T>, now: () => number = Date.now) {
  const running = new Map<string, Promise<T>>();
  const failed = new Map<string, { times: number; until: number }>();

  async function run(key: string, text: string) {
    try {
      const made = await make(key, text);
      failed.delete(key);
      return made;
    } catch (error) {
      const times = (failed.get(key)?.times ?? 0) + 1;
      failed.set(key, { times, until: now() + Math.min(minute * 2 ** (times - 1), longestWait) });
      throw error;
    } finally {
      running.delete(key);
    }
  }

  return async (key: string, text: string): Promise<T> => {
    const other = running.get(key);
    if (other) return other;
    if (now() < (failed.get(key)?.until ?? 0)) throw new Error("resting after a failure");
    const mine = run(key, text);
    running.set(key, mine);
    return mine;
  };
}
