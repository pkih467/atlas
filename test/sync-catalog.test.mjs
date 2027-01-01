import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fetchCatalog, syncCatalog } from "../scripts/sync-catalog.mjs";

test("fetchCatalog reads all pages and preserves upstream metadata", async () => {
  const requests = [];
  const fetchImpl = async (url) => {
    requests.push(new URL(url));
    const offset = Number(new URL(url).searchParams.get("offset"));
    const data = offset === 0
      ? Array.from({ length: 500 }, (_, index) => ({ id: `layer_${index}`, source: "source" }))
      : [{ id: "layer_500", geometry_type: null }];
    return Response.json({ data, total: 501, limit: 500, offset });
  };

  const result = await fetchCatalog({ url: "https://example.test/layers", fetchImpl });
  assert.equal(result.layers.length, 501);
  assert.deepEqual(result.layers[500], { id: "layer_500", geometry_type: null });
  assert.deepEqual(requests.map((request) => request.searchParams.get("offset")), ["0", "500"]);
});

test("fetchCatalog rejects a changing total and duplicate layer ids", async () => {
  let page = 0;
  await assert.rejects(fetchCatalog({
    url: "https://example.test/layers",
    fetchImpl: async () => Response.json({
      data: [{ id: `layer_${page}` }],
      total: page++ === 0 ? 501 : 502,
    }),
  }), /Catalog total changed/);

  await assert.rejects(fetchCatalog({
    url: "https://example.test/layers",
    fetchImpl: async () => Response.json({ data: [{ id: "same" }, { id: "same" }], total: 2 }),
  }), /duplicate layer ids/);
});

test("fetchCatalog surfaces HTTP and invalid response errors", async () => {
  await assert.rejects(fetchCatalog({
    url: "https://example.test/layers",
    fetchImpl: async () => new Response("unavailable", { status: 503 }),
  }), /503/);

  await assert.rejects(fetchCatalog({
    url: "https://example.test/layers",
    fetchImpl: async () => Response.json({ data: [], total: "unknown" }),
  }), /must include a data array/);
});

test("syncCatalog excludes hidden layers and preserves supplemental layers", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "atlas-catalog-sync-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const outputPath = join(directory, "catalog.json");
  const excludedLayerIdsPath = join(directory, "excluded-layer-ids.json");
  const supplementalLayersPath = join(directory, "supplemental-layers.json");
  await writeFile(excludedLayerIdsPath, JSON.stringify(["remove_me"]));
  await writeFile(supplementalLayersPath, JSON.stringify([
    { id: "local_only" },
    { id: "remove_me" },
    { id: "keep_me", source: "local copy" },
  ]));

  const count = await syncCatalog({
    url: "https://example.test/layers",
    outputPath,
    excludedLayerIdsPath,
    supplementalLayersPath,
    fetchImpl: async () => Response.json({
      data: [{ id: "keep_me" }, { id: "remove_me" }],
      total: 2,
    }),
  });

  const saved = JSON.parse(await readFile(outputPath, "utf8"));
  assert.equal(count, 2);
  assert.deepEqual(saved.layers, [
    { id: "keep_me" },
    { id: "local_only" },
  ]);
});
