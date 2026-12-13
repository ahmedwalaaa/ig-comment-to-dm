// Meta can deliver the same event more than once. Remember recent ids so people get one reply.
// This lives in memory, so it covers repeats that reach the same running function.

const MAX = 1000;
const seen = new Set();

/** True the first time an id shows up, false for repeats. Events without an id always count as new. */
export function firstTime(id) {
  if (!id) return true;
  if (seen.has(id)) return false;
  seen.add(id);
  if (seen.size > MAX) seen.delete(seen.values().next().value); // forget the oldest
  return true;
}
