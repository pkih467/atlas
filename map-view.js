const INDIA_VIEW = { center: [78.9629, 22.5937], zoom: 3.8 };
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

function neutralMapStyle() {
  return {
    version: 8,
    sources: {},
    layers: [{
      id: "neutral-background",
      type: "background",
      paint: { "background-color": "#edf0f5" },
    }],
  };
}

function layerBounds(metadata) {
  const raw = metadata.antimeridian_adjusted_bounds ?? metadata.bounds;
  const values = Array.isArray(raw) ? raw.map(Number) : String(raw ?? "").split(",").map(Number);
  if (values.length !== 4 || !values.every(Number.isFinite)) return null;
  const [west, south, east, north] = values;
  if (west < -180 || east > 180 || south < -90 || north > 90 || west >= east || south >= north) return null;
  return [[west, south], [east, north]];
}

function parseSavedPlaces(serialized) {
  if (serialized === null) return [];
  const places = JSON.parse(serialized);
  if (!Array.isArray(places)) throw new Error("Saved places must be a list.");

  const ids = new Set();
  return places.map((place) => {
    if (!place || typeof place !== "object"
      || typeof place.id !== "string" || !place.id.trim()
      || typeof place.name !== "string" || !place.name.trim()
      || typeof place.notes !== "string"
      || !Number.isFinite(place.longitude) || place.longitude < -180 || place.longitude > 180
      || !Number.isFinite(place.latitude) || place.latitude < -90 || place.latitude > 90) {
      throw new Error("A saved place has invalid details or coordinates.");
    }
    if (ids.has(place.id)) throw new Error("Saved places contain a duplicate ID.");
    ids.add(place.id);
    return {
      id: place.id,
      name: place.name.trim(),
      notes: place.notes,
      longitude: place.longitude,
      latitude: place.latitude,
    };
  });
}

function createOverlayLayers(vectorLayers, {
  sourceId = "atlas-layer",
  prefix = "atlas-feature",
  color = "#645de2",
} = {}) {
  const layers = [];
  for (const [index, vectorLayer] of vectorLayers.entries()) {
    const shared = {
      source: sourceId,
      "source-layer": vectorLayer.id,
    };
    const layerPrefix = `${prefix}-${index}`;
    layers.push(
      {
        ...shared,
        id: `${layerPrefix}-fill`,
        type: "fill",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: {
          "fill-color": color,
          "fill-opacity": 0.3,
          "fill-outline-color": color,
        },
      },
      {
        ...shared,
        id: `${layerPrefix}-line`,
        type: "line",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: {
          "line-color": color,
          "line-width": 2,
        },
      },
      {
        ...shared,
        id: `${layerPrefix}-point`,
        type: "circle",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 5,
          "circle-color": color,
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.5,
        },
      },
    );
  }
  return layers;
}

function installVectorOverlay(map, protocol, {
  archive,
  tileUrl,
  metadata,
  sourceId,
  color,
}) {
  const styles = createOverlayLayers(metadata.vector_layers, {
    sourceId,
    prefix: sourceId,
    color,
  });
  protocol.add(archive);
  try {
    map.addSource(sourceId, {
      type: "vector",
      url: `pmtiles://${tileUrl}`,
      attribution: "© BharatAtlas layer data",
    });
    for (const style of styles) map.addLayer(style);
  } catch (error) {
    for (const style of [...styles].reverse()) {
      if (map.getLayer(style.id)) map.removeLayer(style.id);
    }
    if (map.getSource(sourceId)) map.removeSource(sourceId);
    protocol.remove?.(archive);
    throw error;
  }
  return styles;
}

function uninstallVectorOverlay(map, protocol, { archive, sourceId, styles }) {
  for (const style of [...styles].reverse()) {
    if (map.getLayer(style.id)) map.removeLayer(style.id);
  }
  if (map.getSource(sourceId)) map.removeSource(sourceId);
  protocol.remove?.(archive);
}

function setVectorOverlayVisible(map, styles, visible) {
  for (const style of styles) {
    map.setLayoutProperty(style.id, "visibility", visible ? "visible" : "none");
  }
}

function showMapMessage(message, isError = false) {
  const status = document.querySelector("#map-status");
  status.textContent = message;
  status.classList.toggle("error", isError);
}

function featurePopup(feature, layer) {
  const properties = feature.properties ?? {};
  const preferred = ["name", "Name", "NAME", "dtname", "stname", "district", "place"];
  const titleKey = preferred.find((key) => properties[key] != null);
  const root = document.createElement("div");
  root.className = "map-popup";

  const title = document.createElement("strong");
  title.textContent = String(titleKey ? properties[titleKey] : layer.name || layer.id);
  root.append(title);

  const list = document.createElement("ul");
  Object.entries(properties).slice(0, 8).forEach(([key, value]) => {
    if (key === titleKey || value == null) return;
    const item = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = key.replaceAll("_", " ");
    const content = document.createElement("span");
    content.textContent = String(value);
    item.append(label, content);
    list.append(item);
  });
  root.append(list);
  return root;
}

async function initializeAtlasMap(layer) {
  const mapElement = document.querySelector("#map");
  const tileUrl = layer.downloads?.pmtiles?.url;
  if (!tileUrl) {
    mapElement.hidden = true;
    showMapMessage("No vector map is published for this layer. Use one of the available downloads below.");
    return;
  }

  try {
    if (!window.maplibregl || !window.pmtiles) {
      throw new Error("The interactive map libraries could not be loaded. Check your connection and reload.");
    }

    showMapMessage("Reading vector map metadata…");
    const archive = new window.pmtiles.PMTiles(tileUrl);
    const metadata = await archive.getMetadata();
    const vectorLayers = metadata.vector_layers;
    if (!Array.isArray(vectorLayers) || vectorLayers.length === 0) {
      throw new Error("This PMTiles file does not contain vector layers supported by the map viewer.");
    }
    const protocol = new window.pmtiles.Protocol();
    window.maplibregl.addProtocol("pmtiles", protocol.tile);
    const map = new window.maplibregl.Map({
      container: mapElement,
      style: MAP_STYLE,
      center: INDIA_VIEW.center,
      zoom: INDIA_VIEW.zoom,
      maxZoom: 16,
      attributionControl: true,
    });
    map.addControl(new window.maplibregl.NavigationControl(), "top-right");

    let usingNeutralStyle = false;
    map.on("error", (event) => {
      if (event.sourceId === "atlas-layer") {
        showMapMessage(`Unable to load vector tiles: ${event.error?.message || "request failed"}`, true);
      } else if (!map.isStyleLoaded() && !usingNeutralStyle) {
        usingNeutralStyle = true;
        showMapMessage("Basemap unavailable. Showing layer data on a neutral map background.");
        map.setStyle(neutralMapStyle());
      }
    });

    map.once("style.load", () => {
      try {
        const styles = installVectorOverlay(map, protocol, {
          archive,
          tileUrl,
          metadata,
          sourceId: "atlas-layer",
          color: "#645de2",
        });

        map.on("click", styles.map((style) => style.id), (event) => {
          const feature = event.features?.[0];
          if (!feature) return;
          new window.maplibregl.Popup({ maxWidth: "320px" })
            .setLngLat(event.lngLat)
            .setDOMContent(featurePopup(feature, layer))
            .addTo(map);
        });
        map.on("mouseenter", styles.map((style) => style.id), () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", styles.map((style) => style.id), () => {
          map.getCanvas().style.cursor = "";
        });

        const bounds = layerBounds(metadata);
        if (bounds) map.fitBounds(bounds, { padding: 40, maxZoom: 12 });
        const source = layer.source || "source unknown";
        const licence = layer.licence || "licence unknown";
        document.querySelector("#map-credit").textContent = `Layer: ${source} · Licence: ${licence}`;
        showMapMessage(usingNeutralStyle
          ? "Map ready on a neutral background. Click a feature to inspect its attributes."
          : "Map ready. Click a feature to inspect its attributes.");
      } catch (error) {
        showMapMessage(`Unable to display this layer: ${error.message}`, true);
      }
    });
  } catch (error) {
    mapElement.hidden = true;
    showMapMessage(error.message, true);
  }
}

window.initializeAtlasMap = initializeAtlasMap;
window.atlasMapUtils = {
  layerBounds,
  parseSavedPlaces,
  createOverlayLayers,
  installVectorOverlay,
  uninstallVectorOverlay,
  setVectorOverlayVisible,
  featurePopup,
  mapStyle: MAP_STYLE,
  neutralMapStyle,
  indiaView: INDIA_VIEW,
};
