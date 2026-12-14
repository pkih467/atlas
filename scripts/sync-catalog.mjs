import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const DEFAULT_CATALOG_URL = "https://bharatlas.com/api/v1/layers";
export const OUTPUT_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../data/catalog.json");
const PAGE_SIZE = 500;

function assertCatalogPage(page, url) {
  if (!page || !Array.isArray(page.data) || !Number.isInteger(page.total) || page.total < 0) {
    throw new Error(`Catalog response from ${url} must include a data array and non-negative total.`);
  }
  for (const layer of page.data) {
    if (!layer || typeof layer.id !== "string" || !layer.id.trim()) {
      throw new Error(`Catalog response from ${url} contains a layer without a valid id.`);
    }
  }
}

export async function fetchCatalog({
  url = DEFAULT_CATALOG_URL,
  fetchImpl = fetch,
} = {}) {
  const layers = [];
  let expectedTotal;

  for (let offset = 0; expectedTotal === undefined || offset < expectedTotal; offset += PAGE_SIZE) {
    const requestUrl = new URL(url);
    requestUrl.searchParams.set("limit", String(PAGE_SIZE));
    requestUrl.searchParams.set("offset", String(offset));
    const response = await fetchImpl(requestUrl, {
      headers: {
        accept: "application/json",
        "user-agent": "atlas-catalog-sync/1.0",
      },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`Catalog request failed (${response.status} ${response.statusText}) at ${requestUrl}.`);
    }

    const page = await response.json();
    assertCatalogPage(page, requestUrl);
    if (expectedTotal === undefined) expectedTotal = page.total;
    if (page.total !== expectedTotal) {
      throw new Error(`Catalog total changed during sync (${expectedTotal} to ${page.total}). Retry the sync.`);
    }
    if (page.data.length === 0 && offset < expectedTotal) {
      throw new Error(`Catalog returned an empty page at offset ${offset} of ${expectedTotal}.`);
    }
    layers.push(...page.data);
  }

  if (layers.length !== expectedTotal) {
    throw new Error(`Catalog returned ${layers.length} of ${expectedTotal} expected layers.`);
  }
  const ids = new Set(layers.map((layer) => layer.id));
  if (ids.size !== layers.length) throw new Error("Catalog contains duplicate layer ids.");
  return { layers };
}

export async function syncCatalog({
  url = process.env.BHARATLAS_CATALOG_URL || DEFAULT_CATALOG_URL,
  outputPath = OUTPUT_PATH,
  fetchImpl = fetch,
} = {}) {
  const catalog = await fetchCatalog({ url, fetchImpl });
  const output = `${JSON.stringify(catalog, null, 2)}\n`;
  const temporaryPath = `${outputPath}.${process.pid}.tmp`;
  await mkdir(dirname(outputPath), { recursive: true });

  try {
    await writeFile(temporaryPath, output, "utf8");
    await rename(temporaryPath, outputPath);
  } finally {
    await rm(temporaryPath, { force: true });
  }
  return catalog.layers.length;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  syncCatalog()
    .then((count) => console.log(`Synced ${count} layer records to ${OUTPUT_PATH}.`))
    .catch((error) => {
      console.error(`Catalog sync failed: ${error.message}`);
      process.exitCode = 1;
    });
}
