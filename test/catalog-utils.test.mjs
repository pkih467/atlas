import test from "node:test";
import assert from "node:assert/strict";
import { mergeCatalogLayers, parseSupplementalLayers } from "../catalog-utils.mjs";

test("supplemental layers merge after live layers without overriding current live data", () => {
  assert.deepEqual(
    mergeCatalogLayers(
      [{ id: "live" }, { id: "shared", source: "current" }, { id: "hidden" }],
      [{ id: "local" }, { id: "shared", source: "stale" }, { id: "also_hidden" }],
      new Set(["hidden", "also_hidden"]),
    ),
    [{ id: "live" }, { id: "shared", source: "current" }, { id: "local" }],
  );
});

test("supplemental layers reject invalid or duplicate IDs", () => {
  assert.throws(() => parseSupplementalLayers({ id: "not-a-list" }), /must be a list/);
  assert.throws(() => parseSupplementalLayers([{ id: "" }]), /valid ID/);
  assert.throws(() => parseSupplementalLayers([{ id: "same" }, { id: "same" }]), /duplicate ID/);
});
