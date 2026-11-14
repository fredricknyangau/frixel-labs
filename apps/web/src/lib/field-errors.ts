/**
 * The API answers a failed validation with 400 and `details`. DTO errors are `[{ field, problems }]`; a few older service
 * errors are `{ field: [problems] }`. Both become `{ field: "first problem" }` here (ADR-0024 contract amendment 1).
 */
export type FieldErrors = Record<string, string>;
export function fieldErrors(details: unknown): FieldErrors {
  const out: FieldErrors = {};
  if (Array.isArray(details)) {
    for (const d of details as { field?: unknown; problems?: unknown }[]) {
      if (typeof d?.field === "string" && Array.isArray(d.problems) && typeof d.problems[0] === "string") out[d.field] = d.problems[0];
    }
  } else if (details && typeof details === "object") {
    for (const [k, v] of Object.entries(details as Record<string, unknown>)) if (Array.isArray(v) && typeof v[0] === "string") out[k] = v[0];
  }
  return out;
}
