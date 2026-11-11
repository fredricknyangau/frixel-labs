/**
 * LIKE pattern for a case-insensitive PREFIX search. Callers compare it with `lower(column) LIKE pattern`,
 * which a `lower(column) text_pattern_ops` index can serve. `\`, `%` and `_` in the input are escaped so
 * user text is always literal. Returns null when there is nothing to search for. The pattern is always
 * passed as a bound parameter, never concatenated into SQL.
 */
export function likePrefix(search: string | undefined): string | null {
  const q = search?.trim().toLowerCase();
  if (!q) return null;
  return `${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}
