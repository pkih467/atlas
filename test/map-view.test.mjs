import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../map-view.js", import.meta.url), "utf8");
const context = vm.createContext({ window: {}, document: {} });
new vm.Script(source).runInContext(context);

test("map bounds parse PMTiles metadata and reject invalid extents", () => {
  assert.deepEqual(
    JSON.parse(JSON.stringify(context.layerBounds({
      antimeridian_adjusted_bounds: "68.1,6.7,97.4,37.1",
    }))),
    [[68.1, 6.7], [97.4, 37.1]],
  );
  assert.equal(context.layerBounds({ bounds: "west,south,east,north" }), null);
  assert.equal(context.layerBounds({ bounds: "10,20,5,30" }), null);
});

test("saved places load from browser storage only when their data is valid", () => {
  const parseSavedPlaces = context.window.atlasMapUtils.parseSavedPlaces;
  assert.deepEqual(JSON.parse(JSON.stringify(parseSavedPlaces(null))), []);
  assert.deepEqual(
    JSON.parse(JSON.stringify(parseSavedPlaces(JSON.stringify([{
      id: "place-1",
      name: "Library",
      notes: "Meet here",
      longitude: 77.2,
      latitude: 28.6,
    }])))),
    [{
      id: "place-1",
      name: "Library",
      notes: "Meet here",
      longitude: 77.2,
      latitude: 28.6,
    }],
  );
  assert.throws(() => parseSavedPlaces("{"));
  assert.throws(() => parseSavedPlaces(JSON.stringify([{ id: "bad", name: "Bad", notes: "", longitude: 181, latitude: 0 }])));
  assert.throws(() => parseSavedPlaces(JSON.stringify([
    { id: "duplicate", name: "One", notes: "", longitude: 0, latitude: 0 },
    { id: "duplicate", name: "Two", notes: "", longitude: 1, latitude: 1 },
  ])));
});

test("neutral basemap fallback has no external tile dependencies", () => {
  const style = context.window.atlasMapUtils.neutralMapStyle();
  assert.deepEqual(JSON.parse(JSON.stringify(Object.keys(style.sources))), []);
  assert.deepEqual(JSON.parse(JSON.stringify(style.layers.map((layer) => layer.type))), ["background"]);
});

test("map overlay styles cover polygon, line and point vector layers", () => {
  const styles = context.createOverlayLayers([{ id: "districts" }, { id: "facilities" }]);
  assert.equal(styles.length, 6);
  assert.deepEqual(
    JSON.parse(JSON.stringify(styles.slice(0, 3).map((layer) => layer.type))),
    ["fill", "line", "circle"],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(styles.map((layer) => layer["source-layer"]))),
    ["districts", "districts", "districts", "facilities", "facilities", "facilities"],
  );
});

test("multiple vector overlays can be independently toggled and removed", () => {
  const sources = new Map();
  const layers = new Map();
  const visibility = new Map();
  const map = {
    addSource: (id, source) => sources.set(id, source),
    getSource: (id) => sources.get(id),
    removeSource: (id) => sources.delete(id),
    addLayer: (layer) => layers.set(layer.id, layer),
    getLayer: (id) => layers.get(id),
    removeLayer: (id) => layers.delete(id),
    setLayoutProperty: (id, property, value) => visibility.set(id, [property, value]),
  };
  const registered = new Set();
  const protocol = {
    add: (archive) => registered.add(archive),
    remove: (archive) => registered.delete(archive),
  };
  const metadata = { vector_layers: [{ id: "areas" }] };
  const archiveA = {};
  const archiveB = {};
  const stylesA = context.installVectorOverlay(map, protocol, {
    archive: archiveA,
    tileUrl: "https://data.example/a.pmtiles",
    metadata,
    sourceId: "source-a",
    color: "#645de2",
  });
  const stylesB = context.installVectorOverlay(map, protocol, {
    archive: archiveB,
    tileUrl: "https://data.example/b.pmtiles",
    metadata,
    sourceId: "source-b",
    color: "#db644f",
  });

  assert.equal(sources.size, 2);
  assert.equal(layers.size, 6);
  assert.notEqual(stylesA[0].id, stylesB[0].id);
  context.setVectorOverlayVisible(map, stylesA, false);
  assert.deepEqual(JSON.parse(JSON.stringify(visibility.get(stylesA[0].id))), ["visibility", "none"]);
  context.uninstallVectorOverlay(map, protocol, {
    archive: archiveA,
    sourceId: "source-a",
    styles: stylesA,
  });
  assert.equal(sources.has("source-a"), false);
  assert.equal(sources.has("source-b"), true);
  assert.equal(layers.size, 3);
  assert.equal(registered.has(archiveA), false);
  assert.equal(registered.has(archiveB), true);
  assert.equal(stylesB.length, 3);
});
