const INDIA_BOUNDS = [[68, 6], [97, 37]];
const LAYER_COLORS = ["#645de2", "#db644f", "#198f87", "#bf7c20", "#aa4c88", "#3b7aa1"];
const LIVE_CATALOG_URL = "https://bharatlas.com/api/v1/layers";
const CATALOG_PAGE_SIZE = 500;

const availableElement = document.querySelector("#available-layers");
const searchElement = document.querySelector("#map-layer-search");
const selectedElement = document.querySelector("#selected-layers");
const availableCount = document.querySelector("#available-count");
const selectedCount = document.querySelector("#selected-count");
const mapStatus = document.querySelector("#explorer-status");
const mapElement = document.querySelector("#explorer-map");
const zoomInput = document.querySelector("#map-zoom");
const zoomOutput = document.querySelector("#map-zoom-value");
const refreshButton = document.querySelector("#refresh-catalog");
const addPlaceButton = document.querySelector("#add-place");
const savedPlacesElement = document.querySelector("#saved-places");
const savedPlaceCount = document.querySelector("#saved-place-count");
const placeForm = document.querySelector("#saved-place-form");
const placeFormHeading = document.querySelector("#place-form-heading");
const placeNameInput = document.querySelector("#place-name");
const placeNotesInput = document.querySelector("#place-notes");
const placeCoordinates = document.querySelector("#place-coordinates");
const savePlaceButton = document.querySelector("#save-place");
const PLACES_STORAGE_KEY = "atlas.saved-places.v1";

let catalogLayers = [];
let savedPlaces = [];
let map;
let protocol;
let mapReady = false;
let usingNeutralStyle = false;
let generation = 0;
let colorIndex = 0;
let catalogRefreshing = false;
let catalogIsLive = false;
let catalogRefreshError = "";
let placesStorageError = "";
let pinPlacementActive = false;
let pinPlacementClick = false;
let editingPlaceId = null;
let draftCoordinates = null;
let placePopup;
const selected = new Map();
const pending = new Set();
const placeMarkers = new Map();
const mapUtils = () => window.atlasMapUtils;

const pretty = (value) => String(value ?? "")
  .replaceAll("_", " ")
  .replaceAll("-", " ")
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

const layerName = (layer) => layer.name || layer.level_meta?.label || pretty(layer.id);

function setStatus(message, isError = false) {
  mapStatus.textContent = message;
  mapStatus.classList.toggle("error", isError);
}

function renderSavedPlaces() {
  savedPlaceCount.textContent = String(savedPlaces.length);
  savedPlacesElement.replaceChildren();

  if (placesStorageError) {
    const error = document.createElement("p");
    error.className = "inline-status error";
    error.textContent = placesStorageError;
    savedPlacesElement.append(error);
  }
  if (savedPlaces.length === 0) {
    const empty = document.createElement("p");
    empty.className = "inline-status";
    empty.textContent = "No saved places yet.";
    savedPlacesElement.append(empty);
    return;
  }

  for (const place of savedPlaces) {
    const item = document.createElement("article");
    item.className = "saved-place";
    const heading = document.createElement("strong");
    heading.textContent = place.name;
    const coordinates = document.createElement("span");
    coordinates.className = "saved-place-coordinates";
    coordinates.textContent = `${place.latitude.toFixed(5)}, ${place.longitude.toFixed(5)}`;
    item.append(heading, coordinates);
    if (place.notes) {
      const notes = document.createElement("p");
      notes.className = "saved-place-note";
      notes.textContent = place.notes;
      item.append(notes);
    }

    const actions = document.createElement("div");
    actions.className = "saved-place-actions";
    for (const [label, action] of [
      ["Show", () => focusSavedPlace(place)],
      ["Edit", () => editSavedPlace(place)],
      ["Delete", () => deleteSavedPlace(place.id)],
    ]) {
      const button = document.createElement("button");
      button.className = "secondary-button";
      button.type = "button";
      button.textContent = label;
      button.addEventListener("click", action);
      actions.append(button);
    }
    item.append(actions);
    savedPlacesElement.append(item);
  }
}

function renderPlaceMarkers() {
  if (!mapReady) return;
  for (const marker of placeMarkers.values()) marker.remove();
  placeMarkers.clear();

  for (const place of savedPlaces) {
    const element = document.createElement("button");
    element.className = "saved-place-marker";
    element.type = "button";
    element.title = place.name;
    element.setAttribute("aria-label", `Show saved place: ${place.name}`);
    element.addEventListener("click", (event) => {
      event.stopPropagation();
      const current = savedPlaces.find((savedPlace) => savedPlace.id === place.id);
      if (current) openPlacePopup(current);
    });
    const marker = new window.maplibregl.Marker({ element, anchor: "center" })
      .setLngLat([place.longitude, place.latitude])
      .addTo(map);
    placeMarkers.set(place.id, marker);
  }
}

function openPlacePopup(place) {
  placePopup?.remove();
  const content = document.createElement("div");
  content.className = "map-popup";
  const title = document.createElement("strong");
  title.textContent = place.name;
  const notes = document.createElement("p");
  notes.textContent = place.notes || "No notes added.";
  content.append(title, notes);

  const actions = document.createElement("div");
  actions.className = "place-popup-actions";
  const edit = document.createElement("button");
  edit.className = "secondary-button";
  edit.type = "button";
  edit.textContent = "Edit";
  edit.addEventListener("click", () => editSavedPlace(place));
  const remove = document.createElement("button");
  remove.className = "secondary-button";
  remove.type = "button";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => deleteSavedPlace(place.id));
  actions.append(edit, remove);
  content.append(actions);

  placePopup = new window.maplibregl.Popup({ maxWidth: "320px" })
    .setLngLat([place.longitude, place.latitude])
    .setDOMContent(content)
    .addTo(map);
}

function loadSavedPlaces() {
  try {
    savedPlaces = mapUtils().parseSavedPlaces(window.localStorage.getItem(PLACES_STORAGE_KEY));
  } catch (error) {
    placesStorageError = `Could not load saved places from this browser: ${error.message}`;
  }
  renderSavedPlaces();
}

function storeSavedPlaces(nextPlaces) {
  let normalized;
  try {
    normalized = mapUtils().parseSavedPlaces(JSON.stringify(nextPlaces));
    window.localStorage.setItem(PLACES_STORAGE_KEY, JSON.stringify(normalized));
  } catch (error) {
    placesStorageError = `Could not save places in this browser: ${error.message}`;
    renderSavedPlaces();
    setStatus(placesStorageError, true);
    return { saved: false, error: placesStorageError };
  }

  savedPlaces = normalized;
  placesStorageError = "";
  renderSavedPlaces();
  let markerError = "";
  try {
    renderPlaceMarkers();
  } catch (error) {
    markerError = `Place saved, but its map marker could not be displayed: ${error.message}`;
  }
  return { saved: true, error: markerError };
}

function setPinPlacement(active) {
  pinPlacementActive = active;
  addPlaceButton.textContent = active ? "Cancel pin" : "Pin a place";
  addPlaceButton.classList.toggle("active", active);
  if (mapReady) map.getCanvas().style.cursor = active ? "crosshair" : "";
  if (active) {
    placePopup?.remove();
    setStatus("Click the map where you want to place a pin.");
  }
}

function showPlaceForm(coordinates, place = null) {
  setPinPlacement(false);
  editingPlaceId = place?.id ?? null;
  draftCoordinates = {
    longitude: coordinates.lng ?? coordinates.longitude,
    latitude: coordinates.lat ?? coordinates.latitude,
  };
  placeFormHeading.textContent = place ? "Edit saved place" : "New saved place";
  savePlaceButton.textContent = place ? "Save changes" : "Save place";
  placeNameInput.value = place?.name ?? "";
  placeNotesInput.value = place?.notes ?? "";
  placeCoordinates.textContent = `${draftCoordinates.latitude.toFixed(5)}, ${draftCoordinates.longitude.toFixed(5)}`;
  placeForm.hidden = false;
  placeNameInput.focus();
  setStatus(place ? "Update the place name or note, then save." : "Add a name and optional note, then save.");
}

function closePlaceForm() {
  placeForm.hidden = true;
  placeForm.reset();
  editingPlaceId = null;
  draftCoordinates = null;
}

function focusSavedPlace(place) {
  if (!mapReady) return;
  map.flyTo({
    center: [place.longitude, place.latitude],
    zoom: Math.max(map.getZoom(), 12),
  });
  openPlacePopup(place);
}

function editSavedPlace(place) {
  placePopup?.remove();
  showPlaceForm(place, place);
}

function deleteSavedPlace(placeId) {
  const place = savedPlaces.find((savedPlace) => savedPlace.id === placeId);
  if (!place || !window.confirm(`Delete "${place.name}" and its note?`)) return;
  const result = storeSavedPlaces(savedPlaces.filter((savedPlace) => savedPlace.id !== placeId));
  if (!result.saved) return;
  placePopup?.remove();
  setStatus(result.error || `${place.name} deleted.`, Boolean(result.error));
}

function savePlace(event) {
  event.preventDefault();
  if (!draftCoordinates) return;
  const name = placeNameInput.value.trim();
  if (!name) {
    placeNameInput.focus();
    return;
  }

  const place = {
    id: editingPlaceId ?? window.crypto.randomUUID(),
    name,
    notes: placeNotesInput.value.trim(),
    longitude: draftCoordinates.longitude,
    latitude: draftCoordinates.latitude,
  };
  const nextPlaces = editingPlaceId
    ? savedPlaces.map((savedPlace) => savedPlace.id === editingPlaceId ? place : savedPlace)
    : [...savedPlaces, place];
  const result = storeSavedPlaces(nextPlaces);
  if (!result.saved) return;
  closePlaceForm();
  setStatus(result.error || `${name} saved in this browser.`, Boolean(result.error));
}

function renderAvailable() {
  const query = searchElement.value.trim().toLocaleLowerCase();
  const aliasGroups = [
    ["bengaluru", "bangalore"],
    ["pin code", "pincode", "postal code", "postcode"],
    ["phc", "primary health centre", "primary health center"],
  ];
  const attributeNames = (layer) => [
    ...(Array.isArray(layer.attributes) ? layer.attributes : []),
    ...(Array.isArray(layer.fields) ? layer.fields : []),
    ...(Array.isArray(layer.columns) ? layer.columns : []),
  ].flatMap((field) => typeof field === "string"
    ? [field]
    : [field.name, field.id, field.label, field.description]);
  const aliasTerms = (term) => aliasGroups.find((group) => group.includes(term)) ?? [term];
  const terms = query.split(/\s+/).filter(Boolean);
  const layers = catalogLayers.filter((layer) => {
    const text = [
      layer.id,
      layerName(layer),
      layer.category,
      layer.source,
      layer.level,
      layer.realm,
      layer.coverage,
      layer.notes,
      layer.description,
      ...(layer.tags ?? []),
      ...attributeNames(layer),
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return terms.every((term) => aliasTerms(term).some((alias) => text.includes(alias)));
  });

  const catalogSource = catalogIsLive
    ? "live catalog data"
    : catalogRefreshError ? "saved catalog · refresh failed" : "saved catalog";
  availableCount.textContent = `${layers.length.toLocaleString()} of ${catalogLayers.length.toLocaleString()} layers · ${catalogSource}`;
  availableCount.title = catalogRefreshError;
  availableElement.replaceChildren();

  for (const layer of layers) {
    const item = document.createElement("article");
    item.className = "available-layer";

    const title = document.createElement("strong");
    title.textContent = layerName(layer);
    const detail = document.createElement("span");
    detail.textContent = `${pretty(layer.category)} · ${layer.source || "Source unknown"}`;
    const count = document.createElement("span");
    count.textContent = Number.isFinite(layer.rows) ? `${layer.rows.toLocaleString()} features` : "Feature count unknown";

    const button = document.createElement("button");
    button.className = "add-layer-button";
    button.type = "button";
    button.dataset.layerId = layer.id;
    const hasMap = Boolean(layer.downloads?.pmtiles?.url);
    const isSelected = selected.has(layer.id);
    const isPending = pending.has(layer.id);
    button.disabled = !hasMap || !mapReady || catalogRefreshing || isSelected || isPending;
    button.textContent = !hasMap ? "No map" : isSelected ? "Added" : isPending ? "Loading…" : mapReady ? "Add to map" : "Map loading";
    button.setAttribute("aria-label", `${button.textContent}: ${layerName(layer)}`);
    button.addEventListener("click", () => addLayer(layer));

    item.append(title, detail, count, button);
    availableElement.append(item);
  }
}

function makeLayerCheckbox(labelText, checked, onChange, className = "") {
  const label = document.createElement("label");
  label.className = `layer-toggle ${className}`.trim();
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  input.addEventListener("change", () => onChange(input.checked));
  const text = document.createElement("span");
  text.textContent = labelText;
  label.append(input, text);
  return label;
}

function applyVisibility(entry) {
  const utils = mapUtils();
  for (const sublayer of entry.metadata.vector_layers) {
    const enabled = entry.visible && entry.enabledSublayers.has(sublayer.id);
    const styles = entry.styles.filter((style) => style["source-layer"] === sublayer.id);
    utils.setVectorOverlayVisible(map, styles, enabled);
  }
}

function renderSelected() {
  selectedElement.replaceChildren();
  selectedCount.textContent = String(selected.size);

  if (selected.size === 0) {
    const empty = document.createElement("p");
    empty.className = "inline-status";
    empty.textContent = "Choose a layer above to add it to the map.";
    selectedElement.append(empty);
    return;
  }

  for (const [layerId, entry] of selected) {
    const section = document.createElement("section");
    section.className = "selected-layer";

    const heading = document.createElement("div");
    heading.className = "selected-layer-heading";
    const colorMark = document.createElement("span");
    colorMark.className = "layer-color-mark";
    colorMark.style.backgroundColor = entry.color;
    const title = document.createElement("strong");
    title.textContent = layerName(entry.layer);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-layer-button";
    remove.textContent = "Remove";
    remove.setAttribute("aria-label", `Remove ${layerName(entry.layer)} from map`);
    remove.addEventListener("click", () => removeLayer(layerId));
    heading.append(colorMark, title, remove);
    section.append(heading);

    section.append(makeLayerCheckbox("Show layer", entry.visible, (visible) => {
      entry.visible = visible;
      applyVisibility(entry);
    }, "parent-toggle"));

    const sublayers = document.createElement("div");
    sublayers.className = "sublayer-list";
    for (const sublayer of entry.metadata.vector_layers) {
      const zoom = Number.isFinite(sublayer.maxzoom)
        ? ` · zoom ${sublayer.minzoom ?? 0}–${sublayer.maxzoom}`
        : "";
      sublayers.append(makeLayerCheckbox(`${sublayer.id}${zoom}`, entry.enabledSublayers.has(sublayer.id), (enabled) => {
        if (enabled) entry.enabledSublayers.add(sublayer.id);
        else entry.enabledSublayers.delete(sublayer.id);
        applyVisibility(entry);
      }));
    }

    section.append(sublayers);
    selectedElement.append(section);
  }
}

function fitToIndia() {
  if (!mapReady) return;
  map.fitBounds(INDIA_BOUNDS, { padding: 48, maxZoom: 4.5 });
}

function fitToSelected() {
  if (!mapReady) return;
  const bounds = [...selected.values()]
    .map((entry) => entry.bounds)
    .filter(Boolean);
  if (bounds.length === 0) {
    fitToIndia();
    setStatus(selected.size ? "Bounds are unavailable for the selected layers; showing India." : "Showing India.");
    return;
  }

  const west = Math.min(...bounds.map((bound) => bound[0][0]));
  const south = Math.min(...bounds.map((bound) => bound[0][1]));
  const east = Math.max(...bounds.map((bound) => bound[1][0]));
  const north = Math.max(...bounds.map((bound) => bound[1][1]));
  map.fitBounds([[west, south], [east, north]], { padding: 48, maxZoom: 12 });
}

function attachFeatureInteractions(entry) {
  const styleIds = entry.styles.map((style) => style.id);
  const click = (event) => {
    if (pinPlacementActive || pinPlacementClick) return;
    const feature = event.features?.[0];
    if (!feature) return;
    const sublayer = feature.layer?.["source-layer"] || entry.layer.id;
    const popupLayer = { ...entry.layer, name: `${layerName(entry.layer)} · ${sublayer}` };
    new window.maplibregl.Popup({ maxWidth: "320px" })
      .setLngLat(event.lngLat)
      .setDOMContent(mapUtils().featurePopup(feature, popupLayer))
      .addTo(map);
  };
  const enter = () => { map.getCanvas().style.cursor = pinPlacementActive ? "crosshair" : "pointer"; };
  const leave = () => { map.getCanvas().style.cursor = pinPlacementActive ? "crosshair" : ""; };
  map.on("click", styleIds, click);
  map.on("mouseenter", styleIds, enter);
  map.on("mouseleave", styleIds, leave);
  entry.handlers = { styleIds, click, enter, leave };
}

function removeLayer(layerId) {
  const entry = selected.get(layerId);
  if (!entry) return;
  if (entry.handlers) {
    map.off("click", entry.handlers.styleIds, entry.handlers.click);
    map.off("mouseenter", entry.handlers.styleIds, entry.handlers.enter);
    map.off("mouseleave", entry.handlers.styleIds, entry.handlers.leave);
  }
  mapUtils().uninstallVectorOverlay(map, protocol, entry);
  selected.delete(layerId);
  renderSelected();
  renderAvailable();
  setStatus(`${layerName(entry.layer)} removed from the map.`);
}

function resetProtocol() {
  if (!mapReady || !protocol || !window.maplibregl.removeProtocol) return;
  window.maplibregl.removeProtocol("pmtiles");
  protocol = new window.pmtiles.Protocol();
  window.maplibregl.addProtocol("pmtiles", protocol.tile);
}

function clearSelectedLayers() {
  generation += 1;
  pending.clear();
  for (const layerId of [...selected.keys()]) removeLayer(layerId);
  resetProtocol();
  colorIndex = 0;
}

async function addLayer(layer) {
  if (!mapReady || selected.has(layer.id) || pending.has(layer.id)) return;
  const tileUrl = layer.downloads?.pmtiles?.url;
  if (!tileUrl) return;

  const currentGeneration = generation;
  pending.add(layer.id);
  renderAvailable();
  setStatus(`Loading ${layerName(layer)} vector map…`);
  let archive;
  let sourceId;
  let styles;
  try {
    archive = new window.pmtiles.PMTiles(tileUrl);
    const metadata = await archive.getMetadata();
    if (currentGeneration !== generation) return;
    if (!Array.isArray(metadata.vector_layers) || metadata.vector_layers.length === 0) {
      throw new Error("This PMTiles archive has no vector sublayers.");
    }

    const slug = layer.id.replace(/[^a-zA-Z0-9_-]/g, "-");
    sourceId = `atlas-${slug}-${currentGeneration}-${colorIndex}`;
    const color = LAYER_COLORS[colorIndex % LAYER_COLORS.length];
    styles = mapUtils().installVectorOverlay(map, protocol, {
      archive,
      tileUrl,
      metadata,
      sourceId,
      color,
    });
    const entry = {
      layer,
      archive,
      metadata,
      sourceId,
      styles,
      color,
      bounds: mapUtils().layerBounds(metadata),
      visible: true,
      enabledSublayers: new Set(metadata.vector_layers.map((sublayer) => sublayer.id)),
    };
    selected.set(layer.id, entry);
    colorIndex += 1;
    attachFeatureInteractions(entry);
    renderSelected();
    fitToSelected();
    setStatus(`${layerName(layer)} added. ${metadata.vector_layers.length} sublayer${metadata.vector_layers.length === 1 ? "" : "s"} enabled.`);
  } catch (error) {
    if (sourceId && styles) {
      mapUtils().uninstallVectorOverlay(map, protocol, { archive, sourceId, styles });
    }
    if (currentGeneration === generation) setStatus(`Could not add ${layerName(layer)}: ${error.message}`, true);
  } finally {
    if (currentGeneration === generation) {
      pending.delete(layer.id);
      renderAvailable();
    }
  }
}

async function fetchLiveCatalog() {
  const layers = [];
  let total;
  for (let offset = 0; total === undefined || offset < total; offset += CATALOG_PAGE_SIZE) {
    const url = new URL(LIVE_CATALOG_URL);
    url.searchParams.set("limit", String(CATALOG_PAGE_SIZE));
    url.searchParams.set("offset", String(offset));
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error(`The catalog request failed (${response.status}).`);
    const page = await response.json();
    if (!Array.isArray(page.data) || !Number.isInteger(page.total) || page.total < 0) {
      throw new Error("The catalog service returned an invalid response.");
    }
    if (total === undefined) total = page.total;
    if (page.total !== total) throw new Error("The catalog changed during refresh. Try again.");
    if (page.data.length === 0 && offset < total) throw new Error(`The catalog service returned an empty page at offset ${offset}.`);
    if (page.data.some((layer) => !layer || typeof layer.id !== "string" || !layer.id.trim())) {
      throw new Error("The catalog service returned a layer without a valid ID.");
    }
    layers.push(...page.data);
  }
  if (layers.length !== total || new Set(layers.map((layer) => layer.id)).size !== layers.length) {
    throw new Error("The catalog service returned an incomplete or duplicate catalog.");
  }
  return layers;
}

async function refreshCatalog({ reloadSelected = true, showStatus = true } = {}) {
  if (catalogRefreshing) return false;
  catalogRefreshing = true;
  refreshButton.disabled = true;
  renderAvailable();
  if (showStatus) setStatus("Pulling the latest layer catalog…");

  try {
    const latestLayers = await fetchLiveCatalog();
    catalogRefreshError = "";
    const selectedIds = reloadSelected ? [...selected.keys()] : [];
    const previousView = reloadSelected && mapReady
      ? { center: map.getCenter(), zoom: map.getZoom() }
      : null;

    if (reloadSelected) clearSelectedLayers();
    catalogLayers = latestLayers;
    catalogIsLive = true;
    renderAvailable();

    let restored = 0;
    let unavailable = 0;
    const toRestore = selectedIds.map((id) => catalogLayers.find((layer) => layer.id === id));
    unavailable = toRestore.filter((layer) => !layer?.downloads?.pmtiles?.url).length;
    await Promise.all(toRestore
      .filter((layer) => layer?.downloads?.pmtiles?.url)
      .map((layer) => addLayer(layer)));
    restored = selectedIds.filter((id) => selected.has(id)).length;
    if (previousView) map.jumpTo(previousView);

    const updatedAt = new Date().toLocaleTimeString();
    availableCount.textContent = `${catalogLayers.length.toLocaleString()} layers · updated ${updatedAt}`;
    if (showStatus) {
      const failures = selectedIds.length - restored;
      setStatus(`Updated ${catalogLayers.length} layers at ${updatedAt}.${failures ? ` ${failures} selected layer(s) could not be restored.` : ""}${unavailable ? ` ${unavailable} no longer have vector maps.` : ""}`, failures > 0);
    }
    return true;
  } catch (error) {
    const message = `Could not refresh the latest catalog; keeping the current catalog. ${error.message}`;
    catalogRefreshError = error.message;
    setStatus(message, true);
    return false;
  } finally {
    catalogRefreshing = false;
    refreshButton.disabled = !mapReady || catalogRefreshing;
    renderAvailable();
  }
}

function resetMap() {
  clearSelectedLayers();
  searchElement.value = "";
  renderAvailable();
  renderSelected();
  fitToIndia();
  setStatus("Map reset. Saved places and notes were kept.");
}

function initializeMap() {
  if (!window.maplibregl || !window.pmtiles || !mapUtils()) {
    mapElement.hidden = true;
    setStatus("Map libraries failed to load. Check your connection and reload.", true);
    return;
  }

  try {
    protocol = new window.pmtiles.Protocol();
    window.maplibregl.addProtocol("pmtiles", protocol.tile);
    map = new window.maplibregl.Map({
      container: mapElement,
      style: mapUtils().mapStyle,
      center: mapUtils().indiaView.center,
      zoom: mapUtils().indiaView.zoom,
      minZoom: 2,
      maxZoom: 18,
      attributionControl: true,
    });
    map.on("click", (event) => {
      if (!pinPlacementActive) return;
      pinPlacementClick = true;
      showPlaceForm(event.lngLat);
      queueMicrotask(() => { pinPlacementClick = false; });
    });
    map.addControl(new window.maplibregl.NavigationControl(), "top-right");
    map.addControl(new window.maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("style.load", () => {
      if (mapReady) return;
      mapReady = true;
      refreshButton.disabled = catalogRefreshing;
      addPlaceButton.disabled = false;
      setStatus(usingNeutralStyle
        ? "Basemap unavailable; map ready on a neutral background. Add layers and click features for details."
        : "Map ready. Add one or more layers, then zoom or click features for details.");
      if (catalogRefreshError) {
        setStatus(`Map ready using the saved catalog. Refresh failed: ${catalogRefreshError}`, true);
      }
      if (placesStorageError) {
        setStatus(`Map ready. ${placesStorageError}`, true);
      }
      renderPlaceMarkers();
      renderAvailable();
      const layerId = new URLSearchParams(location.search).get("layer");
      const initialLayer = catalogLayers.find((layer) => layer.id === layerId);
      if (initialLayer) addLayer(initialLayer);
    });
    map.on("error", (event) => {
      if (event.sourceId && [...selected.values()].some((entry) => entry.sourceId === event.sourceId)) {
        setStatus(`A vector tile could not be loaded: ${event.error?.message || "request failed"}`, true);
      } else if (!mapReady && !usingNeutralStyle) {
        usingNeutralStyle = true;
        setStatus("Basemap unavailable. Continuing with a neutral background; vector layers remain available.");
        try {
          map.setStyle(mapUtils().neutralMapStyle());
        } catch (error) {
          setStatus(`Could not load a map background: ${error.message}`, true);
        }
      }
    });
    map.on("zoom", () => {
      zoomInput.value = String(map.getZoom());
      zoomOutput.value = map.getZoom().toFixed(1);
      zoomOutput.textContent = map.getZoom().toFixed(1);
    });
  } catch (error) {
    mapElement.hidden = true;
    setStatus(`Could not initialize the map: ${error.message}`, true);
  }
}

searchElement.addEventListener("input", renderAvailable);
document.querySelector("#reset-map").addEventListener("click", resetMap);
addPlaceButton.addEventListener("click", () => {
  if (pinPlacementActive) {
    setPinPlacement(false);
    setStatus("Pin placement canceled.");
    return;
  }
  closePlaceForm();
  setPinPlacement(true);
});
placeForm.addEventListener("submit", savePlace);
document.querySelector("#cancel-place").addEventListener("click", () => {
  closePlaceForm();
  setStatus("Place editing canceled.");
});
refreshButton.addEventListener("click", () => refreshCatalog());
document.querySelector("#fit-india").addEventListener("click", fitToIndia);
document.querySelector("#fit-selected").addEventListener("click", fitToSelected);
zoomInput.addEventListener("input", () => {
  if (mapReady) map.setZoom(Number(zoomInput.value));
});

loadSavedPlaces();

fetch("data/catalog.json")
  .then((response) => {
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
    return response.json();
  })
  .then((catalog) => {
    if (!Array.isArray(catalog.layers)) throw new Error("Catalog file has no layers list.");
    catalogLayers = catalog.layers;
    catalogIsLive = false;
    renderAvailable();
    initializeMap();
    refreshCatalog({ reloadSelected: true, showStatus: false });
  })
  .catch((error) => {
    availableCount.textContent = error.message;
    availableCount.classList.add("error");
    initializeMap();
  });
