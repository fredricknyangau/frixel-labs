import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { groupModules, moduleNumber } from "./modules.ts";

const l = (moduleSlug: string, state: string, n: number) => ({ id: `${moduleSlug}${n}`, slug: `${moduleSlug}-${n}`, title: `L${n}`, moduleTitle: `T ${moduleSlug}`, moduleSlug, state } as never);

describe("moduleNumber", () => {
  it("reads a numeric slug prefix", () => { assert.equal(moduleNumber("02-instructions"), "02"); assert.equal(moduleNumber("7-x"), "07"); });
  it("is null without one", () => { assert.equal(moduleNumber("tables"), null); assert.equal(moduleNumber(""), null); });
});

describe("groupModules", () => {
  it("derives done / current / next / locked from lesson states", () => {
    const rows = groupModules([
      l("00-a", "completed", 1), l("00-a", "completed", 2),
      l("01-b", "completed", 1), l("01-b", "not_started", 2),
      l("02-c", "not_started", 1), l("02-c", "locked", 2),
      l("03-d", "locked", 1),
    ]);
    assert.deepEqual(rows.map((r) => [r.number, r.status, r.label]), [["00", "done", "DONE"], ["01", "current", "1 / 2"], ["02", "next", "NEXT"], ["03", "locked", "LOCKED"]]);
  });
  it("treats an in-progress lesson as current even with nothing completed", () => {
    assert.equal(groupModules([l("01-b", "in_progress", 1), l("01-b", "locked", 2)])[0]!.status, "current");
  });
});
