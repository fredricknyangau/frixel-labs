/**
 * Which lesson page each top-level child of the article belongs to. Page 0 is "What you will learn" plus any text before the
 * first `##`; every `<h2>` starts the next page. The same numbers drive which children are hidden, the circle on each section
 * heading (page + 1) and where a #hash link lands, so they can never disagree.
 */
export function pageMap(tagNames: readonly string[]): number[] {
  let n = 0;
  return tagNames.map((t) => { if (t === "H2") n += 1; return n; });
}
