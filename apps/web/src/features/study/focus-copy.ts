/** "No focus blocks yet", "1 focus block", "N focus blocks": never "block(s)". */
export function focusBlocksLabel(n: number): string {
  return n <= 0 ? "No focus blocks yet" : n === 1 ? "1 focus block" : `${n} focus blocks`;
}
