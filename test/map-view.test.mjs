import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../map-view.js", import.meta.url), "utf8");
const context = vm.createContext({ window: {}, document: {}, setTimeout, clearTimeout });
new vm.Script(source).runInContext(context);

function dispatchPointer(target, type, properties) {
  const event = new Event(type);
  for (const [key, value] of Object.entries(properties)) {
    Object.defineProperty(event, key, { value });
  }
  target.dispatchEvent(event);
}

test("long press places a stationary touch pointer and releases click suppression", async () => {
  const target = new EventTarget();
  const placements = [];
  let releases = 0;
  const unbind = context.window.atlasMapUtils.bindLongPress(
    target,
    (point) => placements.push(point),
    () => { releases += 1; },
    { delay: 5 },
  );

  dispatchPointer(target, "pointerdown", {
    pointerId: 1, pointerType: "touch", isPrimary: true, button: 0, clientX: 40, clientY: 75,
  });
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.deepEqual(JSON.parse(JSON.stringify(placements)), [{ x: 40, y: 75 }]);
  dispatchPointer(target, "pointerup", { pointerId: 1 });
  assert.equal(releases, 1);
  unbind();
});

test("long press ignores mouse input and cancels when a touch moves", async () => {
  const target = new EventTarget();
  const placements = [];
  const unbind = context.window.atlasMapUtils.bindLongPress(
    target,
    (point) => placements.push(point),
    undefined,
    { delay: 10, movementThreshold: 8 },
  );

  dispatchPointer(target, "pointerdown", {
    pointerId: 1, pointerType: "mouse", isPrimary: true, button: 0, clientX: 40, clientY: 75,
  });
  dispatchPointer(target, "pointerdown", {
    pointerId: 2, pointerType: "touch", isPrimary: true, button: 0, clientX: 40, clientY: 75,
  });
  dispatchPointer(target, "pointermove", {
    pointerId: 2, pointerType: "touch", isPrimary: true, button: 0, clientX: 50, clientY: 75,
  });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(placements, []);
  unbind();
});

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

test("rendered layer features distinguish local coverage from an empty view", async () => {
  const queryRenderedFeatures = (features) => ({
    isStyleLoaded: () => true,
    getSource: () => ({}),
    isSourceLoaded: () => true,
    queryRenderedFeatures: (options) => {
      assert.deepEqual(JSON.parse(JSON.stringify(options)), { layers: ["layer-fill", "layer-point"] });
      return features;
    },
  });
  const hasFeatures = context.window.atlasMapUtils.renderedFeaturesInView;

  assert.equal(await hasFeatures(queryRenderedFeatures([{}]), "source", ["layer-fill", "layer-point"]), true);
  assert.equal(await hasFeatures(queryRenderedFeatures([]), "source", ["layer-fill", "layer-point"]), false);
  assert.equal(await hasFeatures({}, "source", ["layer-fill"], () => false), null);
});

test("feature bounds combine matching state polygons and ignore other features", () => {
  const featureBounds = context.window.atlasMapUtils.featureBounds;
  const bounds = featureBounds([
    {
      properties: { STNAME: "ASSAM" },
      geometry: { type: "Polygon", coordinates: [[[90, 24], [92, 24], [92, 27], [90, 27], [90, 24]]] },
    },
    {
      properties: { STNAME: "ASSAM" },
      geometry: { type: "MultiPolygon", coordinates: [[[[89, 25], [93, 25], [93, 28], [89, 28], [89, 25]]]] },
    },
    {
      properties: { STNAME: "BIHAR" },
      geometry: { type: "Polygon", coordinates: [[[80, 24], [84, 24], [84, 27], [80, 27], [80, 24]]] },
    },
  ], "STNAME", "ASSAM");

  assert.deepEqual(JSON.parse(JSON.stringify(bounds)), [[89, 24], [93, 28]]);
  assert.equal(featureBounds([], "STNAME", "ASSAM"), null);
});

test("state filters recognize state-name fields and hide layers without one", () => {
  const filterFor = context.window.atlasMapUtils.stateFilterForVectorLayer;
  const geometry = {
    type: "MultiPolygon",
    coordinates: [[[[94, 25], [95, 25], [95, 27], [94, 27], [94, 25]]]],
  };
  assert.deepEqual(
    JSON.parse(JSON.stringify(filterFor({ fields: { state_name: "String" } }, "JHARKHAND"))),
    ["==", ["upcase", ["to-string", ["get", "state_name"]]], "JHARKHAND"],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(filterFor({ fields: { STNAME: "String" } }, "JHARKHAND"))),
    ["==", ["upcase", ["to-string", ["get", "STNAME"]]], "JHARKHAND"],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(filterFor({ fields: { st_name: "String" } }, "NAGALAND"))),
    ["==", ["upcase", ["to-string", ["get", "st_name"]]], "NAGALAND"],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(filterFor({ fields: { district: "String" } }, "JHARKHAND", geometry))),
    ["within", geometry],
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(filterFor({ fields: { district: "String" } }, "JHARKHAND"))),
    ["==", 0, 1],
  );
  assert.equal(filterFor({ fields: { state_name: "String" } }, ""), null);
});

test("selected-state geometry combines matching polygon features only", () => {
  const geometryFor = context.window.atlasMapUtils.stateGeometryForFeatures;
  const geometry = geometryFor([
    {
      properties: { STNAME: "NAGALAND" },
      geometry: { type: "Polygon", coordinates: [[[94, 25], [95, 25], [95, 27], [94, 25]]] },
    },
    {
      properties: { STNAME: "NAGALAND" },
      geometry: { type: "MultiPolygon", coordinates: [[[[94, 26], [95, 26], [95, 27], [94, 26]]]] },
    },
    {
      properties: { STNAME: "ASSAM" },
      geometry: { type: "Polygon", coordinates: [[[90, 24], [91, 24], [91, 25], [90, 24]]] },
    },
  ], "STNAME", "NAGALAND");

  assert.deepEqual(JSON.parse(JSON.stringify(geometry)), {
    type: "MultiPolygon",
    coordinates: [
      [[[94, 25], [95, 25], [95, 27], [94, 25]]],
      [[[94, 26], [95, 26], [95, 27], [94, 26]]],
    ],
  });
  assert.equal(geometryFor([], "STNAME", "NAGALAND"), null);
});

test("country label filters hide India by ISO code without removing state labels", () => {
  const countryFilter = ["all", ["==", ["get", "class"], "country"], [">=", ["get", "rank"], 3]];
  const filterFor = context.window.atlasMapUtils.indiaCountryLabelFilter;

  assert.deepEqual(
    JSON.parse(JSON.stringify(filterFor(countryFilter))),
    ["all", countryFilter, ["!=", ["get", "iso_a2"], "IN"]],
  );
  assert.equal(filterFor(["==", ["get", "class"], "state"]), null);
  assert.equal(filterFor(["all", countryFilter, ["!=", ["get", "iso_a2"], "IN"]])[2][2], "IN");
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

test("satellite basemap keeps vector place labels above imagery", () => {
  const labelStyle = {
    glyphs: "https://tiles.example/fonts/{fontstack}/{range}.pbf",
    sprite: "https://tiles.example/sprites/map",
    sources: { places: { type: "vector", url: "https://tiles.example/planet" } },
    layers: [
      { id: "land", type: "fill", source: "places" },
      { id: "place-label", type: "symbol", source: "places", "source-layer": "place" },
    ],
  };
  const style = context.window.atlasMapUtils.satelliteMapStyle(labelStyle);

  assert.equal(style.glyphs, labelStyle.glyphs);
  assert.equal(style.sprite, labelStyle.sprite);
  assert.deepEqual(JSON.parse(JSON.stringify(style.layers.map((layer) => layer.id))), [
    "atlas-satellite",
    "place-label",
  ]);
  assert.deepEqual(JSON.parse(JSON.stringify(style.sources.places)), labelStyle.sources.places);
  assert.throws(() => context.window.atlasMapUtils.satelliteMapStyle({
    ...labelStyle,
    sources: {},
  }), /Satellite label source "places" is missing/);
});

test("satellite labels exclude the India country label but preserve state labels", () => {
  const country = {
    id: "label_country_1",
    type: "symbol",
    source: "places",
    "source-layer": "place",
    filter: ["all", ["==", ["get", "class"], "country"]],
  };
  const state = {
    id: "label_state",
    type: "symbol",
    source: "places",
    "source-layer": "place",
    filter: ["all", ["==", ["get", "class"], "state"]],
  };
  const style = context.window.atlasMapUtils.satelliteMapStyle({
    glyphs: "https://tiles.example/fonts/{fontstack}/{range}.pbf",
    sources: { places: { type: "vector", url: "https://tiles.example/planet" } },
    layers: [country, state],
  });

  assert.deepEqual(
    JSON.parse(JSON.stringify(style.layers[1].filter)),
    ["all", country.filter, ["!=", ["get", "iso_a2"], "IN"]],
  );
  assert.deepEqual(JSON.parse(JSON.stringify(style.layers[2].filter)), state.filter);
});

test("major city labels are allowed through collisions only at close zoom", () => {
  const layer = {
    id: "label_city",
    type: "symbol",
    layout: { "text-field": ["get", "name"] },
  };
  const adjusted = context.window.atlasMapUtils.majorPlaceLabelStyle(layer);
  const closeZoom = ["step", ["zoom"], false, 12, true];

  assert.deepEqual(JSON.parse(JSON.stringify(adjusted.layout["text-allow-overlap"])), closeZoom);
  assert.deepEqual(JSON.parse(JSON.stringify(adjusted.layout["text-ignore-placement"])), closeZoom);
  assert.equal(context.window.atlasMapUtils.majorPlaceLabelStyle({ id: "label_road", layout: {} }).id, "label_road");
});

test("neighborhood, village and town labels get priority at local zoom", () => {
  const closeZoom = ["step", ["zoom"], false, 11.5, true];
  for (const id of ["label_other", "label_village", "label_town"]) {
    const adjusted = context.window.atlasMapUtils.localPlaceLabelStyle({
      id,
      type: "symbol",
      layout: { "text-field": ["get", "name"] },
    });
    assert.deepEqual(JSON.parse(JSON.stringify(adjusted.layout["text-allow-overlap"])), closeZoom);
    assert.deepEqual(JSON.parse(JSON.stringify(adjusted.layout["text-ignore-placement"])), closeZoom);
  }
  assert.equal(context.window.atlasMapUtils.localPlaceLabelStyle({ id: "label_state", layout: {} }).id, "label_state");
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

test("outline-only overlays keep polygon interiors transparent and outline polygons", () => {
  const [fill, line] = context.createOverlayLayers([{ id: "districts" }], {
    fillOpacity: 0,
    outlinePolygons: true,
    lineWidth: 1,
  });
  assert.equal(fill.paint["fill-opacity"], 0);
  assert.equal(fill.paint["fill-outline-color"], "#645de2");
  assert.deepEqual(
    JSON.parse(JSON.stringify(line.filter)),
    ["any", ["==", ["geometry-type"], "LineString"], ["==", ["geometry-type"], "Polygon"]],
  );
  assert.equal(line.paint["line-width"], 1);
});

test("school overlays show school names as zoom-dependent point labels", () => {
  const [fill, line, point, label] = context.createOverlayLayers([{
    id: "schools",
    fields: { school_nam: "String" },
  }]);

  assert.deepEqual(
    JSON.parse(JSON.stringify([fill.type, line.type, point.type, label.type])),
    ["fill", "line", "circle", "symbol"],
  );
  assert.equal(label.minzoom, 9.5);
  assert.deepEqual(JSON.parse(JSON.stringify(label.layout["text-field"])), ["get", "school_nam"]);
});

test("feature filters compose with geometry filters on vector overlays", () => {
  const featureFilter = ["==", ["get", "Class"], "State Highway"];
  const [, line] = context.createOverlayLayers([{ id: "roads" }], {
    featureFilter,
  });

  assert.deepEqual(JSON.parse(JSON.stringify(line.filter)), [
    "all",
    featureFilter,
    ["==", ["geometry-type"], "LineString"],
  ]);
});

test("GeoJSON overlays use GeoJSON sources without vector source-layer fields", () => {
  const sources = new Map();
  const layers = new Map();
  const map = {
    addSource: (id, source) => sources.set(id, source),
    getSource: (id) => sources.get(id),
    removeSource: (id) => sources.delete(id),
    getStyle: () => ({ layers: [{ id: "road-label", type: "symbol" }] }),
    addLayer: (layer) => layers.set(layer.id, layer),
    getLayer: (id) => layers.get(id),
    removeLayer: (id) => layers.delete(id),
  };
  const styles = context.window.atlasMapUtils.installGeoJsonOverlay(map, {
    dataUrl: "https://data.example/police-stations.geojson",
    metadata: { vector_layers: [{ id: "stations", fields: { state: "String" } }] },
    sourceId: "stations",
    color: "#645de2",
    pointRadius: 3,
    attribution: "BPR&D",
  });

  assert.deepEqual(JSON.parse(JSON.stringify(sources.get("stations"))), {
    type: "geojson",
    data: "https://data.example/police-stations.geojson",
    attribution: "BPR&D",
  });
  assert.equal(styles.length, 3);
  assert.ok(styles.every((style) => !("source-layer" in style)));
  assert.equal(styles.find((style) => style.type === "circle").paint["circle-radius"], 3);

  context.window.atlasMapUtils.uninstallGeoJsonOverlay(map, {
    sourceId: "stations",
    styles,
  });
  assert.equal(sources.size, 0);
  assert.equal(layers.size, 0);
});

test("school geometry stays below basemap labels while school names remain above", () => {
  const additions = [];
  const map = {
    addSource() {},
    getStyle: () => ({ layers: [{ id: "road-label", type: "symbol" }] }),
    addLayer: (layer, beforeId) => additions.push({ layer, beforeId }),
    getSource: () => null,
    getLayer: () => null,
    removeSource() {},
    removeLayer() {},
  };
  const protocol = { add() {} };
  context.installVectorOverlay(map, protocol, {
    archive: {},
    tileUrl: "https://data.example/schools.pmtiles",
    metadata: { vector_layers: [{ id: "schools", fields: { school_nam: "String" } }] },
    sourceId: "schools",
    color: "#645de2",
  });

  assert.ok(additions.filter(({ layer }) => layer.type !== "symbol")
    .every(({ beforeId }) => beforeId === "road-label"));
  assert.ok(additions.filter(({ layer }) => layer.type === "symbol")
    .every(({ beforeId }) => beforeId === undefined));
});

test("school details combine UDISE attributes with nearby LGD village data", () => {
  const details = context.window.atlasMapUtils.schoolFeatureDetails({
    properties: {
      school_nam: "UPG PS KUDRA",
      selectedvillage: null,
      selectedtaluka: null,
      district_n: "LATEHAR",
      state_name: "JHARKHAND",
      udise_sch_: "20220207001",
    },
  }, {
    properties: {
      lgd_name: "Kudra",
      block_name: "CHANDWA",
      dtname_now: "Latehar",
      stname: "JHARKHAND",
    },
  });

  assert.deepEqual(JSON.parse(JSON.stringify(details)), {
    name: "UPG PS KUDRA",
    village: "Kudra",
    block: "Chandwa",
    district: "Latehar",
    state: "Jharkhand",
    udise: "20220207001",
  });
});

test("multiple vector overlays can be independently toggled and removed", () => {
  const sources = new Map();
  const layers = new Map();
  const visibility = new Map();
  const layerInsertions = [];
  const map = {
    addSource: (id, source) => sources.set(id, source),
    getSource: (id) => sources.get(id),
    removeSource: (id) => sources.delete(id),
    getStyle: () => ({ layers: [{ id: "basemap-place-label", type: "symbol" }] }),
    addLayer: (layer, beforeId) => {
      layers.set(layer.id, layer);
      layerInsertions.push({ id: layer.id, beforeId });
    },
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
  assert.ok(layerInsertions.every((layer) => layer.beforeId === "basemap-place-label"));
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
