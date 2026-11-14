import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { pageInlineField } from "../../components/notebook/fields.ts";

/**
 * Regression: the custom length input on the notebook sheet rendered near-white text on cream paper, because the dark-theme
 * classes and the paper overrides sat in one class string and Tailwind's stylesheet order (not class order) decides the winner.
 */
describe("DurationControl on paper", () => {
  it("uses the page colour roles for ink, field and border", () => {
    for (const role of ["--page-text", "--page-field", "--page-field-border"]) assert.ok(pageInlineField.includes(role), role);
  });
  it("carries no dark-theme colour utility that could outrank them", () => {
    for (const bad of ["text-text-primary", "text-text-secondary", "bg-black", "border-border", "bg-transparent", "text-transparent", "bg-clip-text"]) {
      assert.ok(!pageInlineField.split(/\s+/).includes(bad), bad);
    }
  });
  it("never merges the dark field with paper overrides again", () => {
    const src = readFileSync("src/features/study/duration-control.tsx", "utf8");
    assert.ok(!/\$\{(dark)?[fF]ield\}/.test(src), "template-merged field classes");
    assert.ok(src.includes("paper ? pageInlineField : darkField"));
  });
  it("TargetControl shares the same paper field and does not copy the class string", () => {
    const src = readFileSync("src/features/study/target-control.tsx", "utf8");
    assert.ok(src.includes("paper ? pageInlineField : darkField"));
    assert.ok(!src.includes("text-[var(--ink)]"), "hand-copied paper classes");
  });
  it("DurationControl follows a changed value prop unless the field has focus", () => {
    const src = readFileSync("src/features/study/duration-control.tsx", "utf8");
    assert.ok(/value !== seen/.test(src) && /!focused/.test(src));
  });
});
