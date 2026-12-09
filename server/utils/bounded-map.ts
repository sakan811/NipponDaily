/**
 * Drops the first keys of `map`, the oldest set, until at most `max` are left.
 * The in-memory maps that grow with requests (the rate limiter's windows, the
 * share images) are bounded with it.
 */
export function dropOldest<K>(map: Map<K, unknown>, max: number): void {
  for (const key of map.keys()) {
    if (map.size <= max) return;
    map.delete(key);
  }
}
