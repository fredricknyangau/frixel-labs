/** Form field classes for content on a NotebookPage: the page colour roles only (see `.notebook-page` in globals.css). */
export const pageField =
  "mt-2 block min-h-11 w-full rounded-lg border border-[var(--page-field-border)] bg-[var(--page-field)] px-3 text-base text-[var(--page-text)] placeholder:text-[var(--page-text-2)]";
export const pageLabel = "block text-sm font-medium text-[var(--page-text)]";
export const pageError = "mt-4 rounded-lg border border-[var(--page-error)] px-3 py-2 text-sm text-[var(--page-error)]";
export const pageHint = "text-sm text-[var(--page-text-2)]";
/**
 * Compact inline number field on a NotebookPage (the custom length of `DurationControl`). One complete class set, never merged with
 * the dark-theme `field` classes: Tailwind orders same-property utilities by its own stylesheet order, not by their order in
 * `class`, so `text-text-primary` + `text-[var(--ink)]` on one element renders near-white ink on cream paper.
 */
export const pageInlineField =
  "min-h-11 w-24 rounded-lg border border-[var(--page-field-border,var(--ink-soft))] bg-[var(--page-field,var(--card))] px-3 text-base text-[var(--page-text,var(--ink))]";
