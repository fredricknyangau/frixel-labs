/**
 * `?next=` redirect targets must stay on THIS site (open-redirect defence):
 * a single leading slash, no "//", no backslash, no scheme.
 */
export function safeNext(value: string | string[] | undefined, fallback = "/learn"): string {
  const v = Array.isArray(value) ? value[0] : value;
  if (!v || !/^\/(?!\/)[^\\\s]*$/.test(v)) return fallback;
  return v;
}
