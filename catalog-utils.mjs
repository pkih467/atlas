export function parseSupplementalLayers(value) {
  if (!Array.isArray(value)) {
    throw new Error("Supplemental layers must be a list.");
  }

  const ids = new Set();
  for (const layer of value) {
    if (!layer || typeof layer.id !== "string" || !layer.id.trim()) {
      throw new Error("Supplemental layers must each have a valid ID.");
    }
    if (ids.has(layer.id)) {
      throw new Error(`Supplemental layers contain a duplicate ID: ${layer.id}.`);
    }
    ids.add(layer.id);
  }
  return value;
}

export function mergeCatalogLayers(liveLayers, supplementalLayers, excludedIds) {
  if (!Array.isArray(liveLayers)) throw new Error("Live layers must be a list.");
  const supplemental = parseSupplementalLayers(supplementalLayers);
  const excluded = excludedIds instanceof Set ? excludedIds : new Set(excludedIds);
  const merged = [];
  const liveIds = new Set();

  for (const layer of liveLayers) {
    if (!layer || typeof layer.id !== "string" || !layer.id.trim()) {
      throw new Error("Live layers must each have a valid ID.");
    }
    if (liveIds.has(layer.id)) throw new Error(`Live layers contain a duplicate ID: ${layer.id}.`);
    liveIds.add(layer.id);
    if (!excluded.has(layer.id)) merged.push(layer);
  }

  const mergedIds = new Set(merged.map((layer) => layer.id));
  for (const layer of supplemental) {
    if (!excluded.has(layer.id) && !liveIds.has(layer.id) && !mergedIds.has(layer.id)) {
      merged.push(layer);
      mergedIds.add(layer.id);
    }
  }
  return merged;
}
