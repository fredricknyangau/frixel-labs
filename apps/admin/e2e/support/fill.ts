import { expect, type Locator } from "@playwright/test";

/**
 * Fill a field (a one-time code, a reason, a typed email) and PROVE the field kept it. A dialog or form that has not hydrated yet can swallow a `fill`: the
 * field looks empty a moment later, so a button that depends on it never enables. This retries the fill until the value is
 * really in the field (no fixed sleeps; Playwright's own retry and timeout decide how long it tries), then returns.
 */
export async function fillCode(field: Locator, value: string): Promise<void> {
  await expect(async () => {
    await field.fill(value);
    await expect(field).toHaveValue(value, { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}
