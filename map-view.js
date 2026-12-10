const INDIA_VIEW = { center: [78.9629, 22.5937], zoom: 3.8 };
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";

function layerBounds(metadata) {
  const raw = metadata.antimeridian_adjusted_bounds ?? metadata.bounds;
  const values = Array.isArray(raw) ? raw.map(Number) : String(raw ?? "").split(",").map(Number);
  if (values.length !== 4 || !values.every(Number.isFinite)) return null;
  const [west, south, east, north] = values;
  if (west < -180 || east > 180 || south < -90 || north > 90 || west >= east || south >= north) return null;
  return [[west, south], [east, north]];
}

function createOverlayLayers(vectorLayers) {
  const layers = [];
  for (const [index, vectorLayer] of vectorLayers.entries()) {
    const shared = {
      source: "atlas-layer",
      "source-layer": vectorLayer.id,
    };
    const prefix = `atlas-feature-${index}`;
    layers.push(
      {
        ...shared,
        id: `${prefix}-fill`,
        type: "fill",
        filter: ["==", ["geometry-type"], "Polygon"],
        paint: {
          "fill-color": "#645de2",
          "fill-opacity": 0.3,
          "fill-outline-color": "#4640be",
        },
      },
      {
        ...shared,
        id: `${prefix}-line`,
        type: "line",
        filter: ["==", ["geometry-type"], "LineString"],
        paint: {
          "line-color": "#e05a47",
          "line-width": 2,
        },
      },
      {
        ...shared,
        id: `${prefix}-point`,
        type: "circle",
        filter: ["==", ["geometry-type"], "Point"],
        paint: {
          "circle-radius": 5,
          "circle-color": "#e05a47",
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.5,
        },
      },
    );
  }
  return layers;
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
    const overlayLayers = createOverlayLayers(vectorLayers);
    const interactiveLayers = overlayLayers.map((item) => item.id);

    const protocol = new window.pmtiles.Protocol();
    window.maplibregl.addProtocol("pmtiles", protocol.tile);
    protocol.add(archive);
    const map = new window.maplibregl.Map({
      container: mapElement,
      style: MAP_STYLE,
      center: INDIA_VIEW.center,
      zoom: INDIA_VIEW.zoom,
      maxZoom: 16,
      attributionControl: true,
    });
    map.addControl(new window.maplibregl.NavigationControl(), "top-right");

    map.on("error", (event) => {
      if (event.sourceId === "atlas-layer") {
        showMapMessage(`Unable to load vector tiles: ${event.error?.message || "request failed"}`, true);
      } else if (!map.isStyleLoaded()) {
        showMapMessage(`Unable to load the map background: ${event.error?.message || "request failed"}`, true);
      }
    });

    map.once("load", () => {
      try {
        map.addSource("atlas-layer", {
          type: "vector",
          url: `pmtiles://${tileUrl}`,
          attribution: "© BharatAtlas layer data",
        });
        for (const overlayLayer of overlayLayers) map.addLayer(overlayLayer);

        map.on("click", interactiveLayers, (event) => {
          const feature = event.features?.[0];
          if (!feature) return;
          new window.maplibregl.Popup({ maxWidth: "320px" })
            .setLngLat(event.lngLat)
            .setDOMContent(featurePopup(feature, layer))
            .addTo(map);
        });
        map.on("mouseenter", interactiveLayers, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", interactiveLayers, () => {
          map.getCanvas().style.cursor = "";
        });

        const bounds = layerBounds(metadata);
        if (bounds) map.fitBounds(bounds, { padding: 40, maxZoom: 12 });
        const source = layer.source || "source unknown";
        const licence = layer.licence || "licence unknown";
        document.querySelector("#map-credit").textContent = `Layer: ${source} · Licence: ${licence}`;
        showMapMessage("Map ready. Click a feature to inspect its attributes.");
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
