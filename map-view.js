const INDIA_VIEW = { center: [78.9629, 22.5937], zoom: 3.8 };
const MAP_STYLE = "https://tiles.openfreemap.org/styles/liberty";
const SATELLITE_TILES = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const SCHOOL_LABEL_MIN_ZOOM = 9.5;
const CITY_LABEL_PRIORITY_ZOOM = 12;
const LOCAL_PLACE_LABEL_PRIORITY_ZOOM = 11.5;
const SCALE_DISTANCES = [100_000, 50_000, 20_000, 10_000, 5_000, 2_000, 1_000, 500, 200, 100, 50, 20, 10, 5, 2, 1];

function distanceMeters(first, second) {
  const radians = (degrees) => degrees * Math.PI / 180;
  const latitudeDelta = radians(second.lat - first.lat);
  const longitudeDelta = radians(second.lng - first.lng);
  const latitude1 = radians(first.lat);
  const latitude2 = radians(second.lat);
  const haversine = Math.sin(latitudeDelta / 2) ** 2
    + Math.cos(latitude1) * Math.cos(latitude2) * Math.sin(longitudeDelta / 2) ** 2;
  return 6_371_008.8 * 2 * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

function createScaleControl() {
  let map;
  let container;
  let label;
  let bar;

  const update = () => {
    if (!map || !container) return;
    const { clientWidth, clientHeight } = map.getContainer();
    const delta = Math.min(100, clientWidth / 4);
    const center = [clientWidth / 2, clientHeight / 2];
    const metersPerPixel = distanceMeters(
      map.unproject(center),
      map.unproject([center[0] + delta, center[1]]),
    ) / delta;
    const hundredMetersPixels = 100 / metersPerPixel;
    const distance = map.getZoom() <= 4.5
      ? 100_000
      : map.getZoom() >= 14 && hundredMetersPixels >= 18 && hundredMetersPixels <= 64
        ? 100
        : SCALE_DISTANCES.find((candidate) => candidate / metersPerPixel <= 64) ?? 1;
    const width = distance / metersPerPixel;
    label.textContent = distance >= 1_000 ? `${distance / 1_000} km` : `${distance} m`;
    container.setAttribute("aria-label", `Map scale: ${label.textContent}`);
    bar.style.width = `${width}px`;
  };

  return {
    onAdd(instance) {
      map = instance;
      container = document.createElement("div");
      container.className = "maplibregl-ctrl atlas-scale-control";
      container.setAttribute("role", "img");
      label = document.createElement("span");
      label.className = "atlas-scale-label";
      bar = document.createElement("span");
      bar.className = "atlas-scale-bar";
      container.append(label, bar);
      map.on("move", update);
      map.on("resize", update);
      update();
      return container;
    },
    onRemove() {
      map.off("move", update);
      map.off("resize", update);
      container.remove();
      map = null;
    },
  };
}

function satelliteMapStyle(baseStyle) {
  const labelLayers = baseStyle.layers
    .filter((layer) => layer.type === "symbol")
    .map((layer) => {
      const filter = indiaCountryLabelFilter(layer.filter);
      return majorPlaceLabelStyle(filter ? { ...layer, filter } : layer);
    });
  const labelSourceIds = new Set(labelLayers.map((layer) => layer.source));
  const labelSources = Object.fromEntries([...labelSourceIds].map((sourceId) => {
    const source = baseStyle.sources[sourceId];
    if (!source) throw new Error(`Satellite label source "${sourceId}" is missing.`);
    return [sourceId, source];
  }));

  return {
    version: 8,
    sources: {
      "atlas-satellite": {
        type: "raster",
        tiles: [SATELLITE_TILES],
        tileSize: 256,
        maxzoom: 23,
        attribution: "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community",
      },
      ...labelSources,
    },
    glyphs: baseStyle.glyphs,
    sprite: baseStyle.sprite,
    layers: [
      {
        id: "atlas-satellite",
        type: "raster",
        source: "atlas-satellite",
      },
      ...labelLayers,
    ],
  };
}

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

async function renderedFeaturesInView(map, sourceId, layerIds, isCurrent = () => true) {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (!isCurrent()) return null;
    await new Promise((resolve) => setTimeout(resolve, 100));
    if (!isCurrent()) return null;
    if (!map.isStyleLoaded() || !map.getSource(sourceId) || !map.isSourceLoaded(sourceId)) continue;
    return map.queryRenderedFeatures({ layers: layerIds }).length > 0;
  }
  return null;
}

function featureBounds(features, propertyName, propertyValue) {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;

  const includeCoordinates = (coordinates) => {
    if (!Array.isArray(coordinates)) return;
    if (Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])) {
      west = Math.min(west, coordinates[0]);
      south = Math.min(south, coordinates[1]);
      east = Math.max(east, coordinates[0]);
      north = Math.max(north, coordinates[1]);
      return;
    }
    for (const coordinate of coordinates) includeCoordinates(coordinate);
  };

  for (const feature of features) {
    if (feature.properties?.[propertyName] === propertyValue) {
      includeCoordinates(feature.geometry?.coordinates);
    }
  }

  if (!Number.isFinite(west) || !Number.isFinite(south) || !Number.isFinite(east) || !Number.isFinite(north)
    || west >= east || south >= north) return null;
  return [[west, south], [east, north]];
}

function stateFilterForVectorLayer(vectorLayer, stateName, stateGeometry) {
  if (!stateName) return null;
  const fields = vectorLayer?.fields ?? {};
  const stateField = Object.keys(fields).find((name) => {
    const normalized = name.toLowerCase().replace(/[\s_-]/g, "");
    return ["state", "statename", "stname", "stnm"].includes(normalized);
  });
  if (!stateField) return stateGeometry ? ["within", stateGeometry] : ["==", 0, 1];
  return ["==", ["upcase", ["to-string", ["get", stateField]]], String(stateName).toUpperCase()];
}

function stateGeometryForFeatures(features, propertyName, propertyValue) {
  const polygons = [];
  for (const feature of features) {
    if (feature.properties?.[propertyName] !== propertyValue) continue;
    if (feature.geometry?.type === "Polygon") polygons.push(feature.geometry.coordinates);
    if (feature.geometry?.type === "MultiPolygon") polygons.push(...feature.geometry.coordinates);
  }
  return polygons.length ? { type: "MultiPolygon", coordinates: polygons } : null;
}

function hasCountryClassFilter(expression) {
  if (!Array.isArray(expression)) return false;
  if (expression[0] === "==" && expression[1]?.[0] === "get"
    && expression[1][1] === "class" && expression[2] === "country") return true;
  return expression.some(hasCountryClassFilter);
}

function filterUsesProperty(expression, property) {
  if (!Array.isArray(expression)) return false;
  if (expression[0] === "get" && expression[1] === property) return true;
  return expression.some((item) => filterUsesProperty(item, property));
}

function indiaCountryLabelFilter(filter) {
  if (!hasCountryClassFilter(filter)) return null;
  if (filterUsesProperty(filter, "iso_a2")) return filter;
  return ["all", filter, ["!=", ["get", "iso_a2"], "IN"]];
}

function hideIndiaCountryLabels(map) {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol") continue;
    const filter = indiaCountryLabelFilter(layer.filter);
    if (filter) map.setFilter(layer.id, filter);
  }
}

function majorPlaceLabelStyle(layer) {
  if (!["label_city", "label_city_capital"].includes(layer.id)) return layer;
  const priorityAtCloseZoom = ["step", ["zoom"], false, CITY_LABEL_PRIORITY_ZOOM, true];
  return {
    ...layer,
    layout: {
      ...layer.layout,
      "text-allow-overlap": priorityAtCloseZoom,
      "text-ignore-placement": priorityAtCloseZoom,
    },
  };
}

function prioritizeMajorPlaceLabels(map) {
  for (const layer of map.getStyle().layers) {
    const prioritized = majorPlaceLabelStyle(layer);
    if (prioritized === layer) continue;
    map.setLayoutProperty(layer.id, "text-allow-overlap", prioritized.layout["text-allow-overlap"]);
    map.setLayoutProperty(layer.id, "text-ignore-placement", prioritized.layout["text-ignore-placement"]);
  }
}

function localPlaceLabelStyle(layer) {
  if (!["label_other", "label_village", "label_town"].includes(layer.id)) return layer;
  const priorityAtCloseZoom = ["step", ["zoom"], false, LOCAL_PLACE_LABEL_PRIORITY_ZOOM, true];
  return {
    ...layer,
    layout: {
      ...layer.layout,
      "text-allow-overlap": priorityAtCloseZoom,
      "text-ignore-placement": priorityAtCloseZoom,
    },
  };
}

function prioritizeLocalPlaceLabels(map) {
  for (const layer of map.getStyle().layers) {
    const prioritized = localPlaceLabelStyle(layer);
    if (prioritized === layer) continue;
    map.setLayoutProperty(layer.id, "text-allow-overlap", prioritized.layout["text-allow-overlap"]);
    map.setLayoutProperty(layer.id, "text-ignore-placement", prioritized.layout["text-ignore-placement"]);
  }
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

function bindLongPress(target, onLongPress, onRelease = () => {}, {
  delay = 600,
  movementThreshold = 10,
} = {}) {
  let timer = null;
  let activePointer = null;
  let triggered = false;
  const eventRoot = target.ownerDocument?.defaultView ?? target;

  const reset = (notifyRelease = false) => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
    activePointer = null;
    const wasTriggered = triggered;
    triggered = false;
    if (notifyRelease && wasTriggered) onRelease();
  };
  const start = (event) => {
    if (!["touch", "pen"].includes(event.pointerType)
      || event.isPrimary === false
      || (event.button !== undefined && event.button !== 0)) return;
    reset(true);
    activePointer = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
    timer = setTimeout(() => {
      timer = null;
      if (!activePointer) return;
      triggered = true;
      onLongPress({ x: activePointer.x, y: activePointer.y });
    }, delay);
  };
  const move = (event) => {
    if (!activePointer || event.pointerId !== activePointer.id || triggered) return;
    if (Math.hypot(event.clientX - activePointer.x, event.clientY - activePointer.y) > movementThreshold) {
      reset();
    }
  };
  const finish = (event) => {
    if (!activePointer || event.pointerId !== activePointer.id) return;
    reset(true);
  };

  target.addEventListener("pointerdown", start);
  eventRoot.addEventListener("pointermove", move);
  eventRoot.addEventListener("pointerup", finish);
  eventRoot.addEventListener("pointercancel", finish);
  return () => {
    target.removeEventListener("pointerdown", start);
    eventRoot.removeEventListener("pointermove", move);
    eventRoot.removeEventListener("pointerup", finish);
    eventRoot.removeEventListener("pointercancel", finish);
    reset(true);
  };
}

function createOverlayLayers(vectorLayers, {
  sourceId = "atlas-layer",
  prefix = "atlas-feature",
  color = "#645de2",
  fillOpacity = 0.3,
  outlinePolygons = false,
  sourceType = "vector",
  featureFilter = null,
  pointRadius = 5,
  lineWidth = 2,
} = {}) {
  const layers = [];
  const withFeatureFilter = (geometryFilter) => (
    featureFilter ? ["all", featureFilter, geometryFilter] : geometryFilter
  );
  for (const [index, vectorLayer] of vectorLayers.entries()) {
    const shared = { source: sourceId };
    if (sourceType === "vector") shared["source-layer"] = vectorLayer.id;
    const layerPrefix = `${prefix}-${index}`;
    layers.push(
      {
        ...shared,
        id: `${layerPrefix}-fill`,
        type: "fill",
        filter: withFeatureFilter(["==", ["geometry-type"], "Polygon"]),
        paint: {
          "fill-color": color,
          "fill-opacity": fillOpacity,
          "fill-outline-color": color,
        },
      },
      {
        ...shared,
        id: `${layerPrefix}-line`,
        type: "line",
        filter: withFeatureFilter(outlinePolygons
          ? ["any", ["==", ["geometry-type"], "LineString"], ["==", ["geometry-type"], "Polygon"]]
          : ["==", ["geometry-type"], "LineString"]),
        paint: {
          "line-color": color,
          "line-width": lineWidth,
        },
      },
      {
        ...shared,
        id: `${layerPrefix}-point`,
        type: "circle",
        filter: withFeatureFilter(["==", ["geometry-type"], "Point"]),
        paint: {
          "circle-radius": pointRadius,
          "circle-color": color,
          "circle-stroke-color": "#fff",
          "circle-stroke-width": 1.5,
        },
      },
    );
    if (vectorLayer.fields?.school_nam) {
      layers.push({
        ...shared,
        id: `${layerPrefix}-school-name`,
        type: "symbol",
        minzoom: SCHOOL_LABEL_MIN_ZOOM,
        filter: ["all", ["==", ["geometry-type"], "Point"], ["has", "school_nam"]],
        layout: {
          "text-field": ["get", "school_nam"],
          "text-font": ["Noto Sans Regular"],
          "text-size": ["interpolate", ["linear"], ["zoom"], SCHOOL_LABEL_MIN_ZOOM, 10, 12, 12, 15, 12],
          "text-anchor": "top",
          "text-offset": [0, 0.8],
          "text-max-width": 10,
        },
        paint: {
          "text-color": "#2d2735",
          "text-halo-color": "#fff",
          "text-halo-width": 1.25,
        },
      });
    }
  }
  return layers;
}

function installVectorOverlay(map, protocol, {
  archive,
  tileUrl,
  metadata,
  sourceId,
  color,
  fillOpacity,
  outlinePolygons,
  featureFilter,
  pointRadius,
}) {
  const styles = createOverlayLayers(metadata.vector_layers, {
    sourceId,
    prefix: sourceId,
    color,
    fillOpacity,
    outlinePolygons,
    featureFilter,
    pointRadius,
  });
  protocol.add(archive);
  try {
    map.addSource(sourceId, {
      type: "vector",
      url: `pmtiles://${tileUrl}`,
      attribution: "© Layer data providers",
    });
    const firstBasemapLabel = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
    for (const style of styles) {
      map.addLayer(style, style.type === "symbol" ? undefined : firstBasemapLabel);
    }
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

function installGeoJsonOverlay(map, {
  dataUrl,
  metadata,
  sourceId,
  color,
  fillOpacity,
  outlinePolygons,
  featureFilter,
  pointRadius,
  attribution,
}) {
  if (!Array.isArray(metadata.vector_layers) || metadata.vector_layers.length === 0) {
    throw new Error("This GeoJSON layer has no feature schema supported by the map viewer.");
  }
  const styles = createOverlayLayers(metadata.vector_layers, {
    sourceId,
    prefix: sourceId,
    color,
    fillOpacity,
    outlinePolygons,
    sourceType: "geojson",
    featureFilter,
    pointRadius,
  });
  try {
    map.addSource(sourceId, {
      type: "geojson",
      data: dataUrl,
      attribution: attribution || "© Layer data providers",
    });
    const firstBasemapLabel = map.getStyle().layers.find((layer) => layer.type === "symbol")?.id;
    for (const style of styles) {
      map.addLayer(style, style.type === "symbol" ? undefined : firstBasemapLabel);
    }
  } catch (error) {
    for (const style of [...styles].reverse()) {
      if (map.getLayer(style.id)) map.removeLayer(style.id);
    }
    if (map.getSource(sourceId)) map.removeSource(sourceId);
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

function uninstallGeoJsonOverlay(map, { sourceId, styles }) {
  for (const style of [...styles].reverse()) {
    if (map.getLayer(style.id)) map.removeLayer(style.id);
  }
  if (map.getSource(sourceId)) map.removeSource(sourceId);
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

function firstNonEmpty(...values) {
  return values.find((value) => value !== null && value !== undefined && String(value).trim() !== "");
}

function formatPlaceName(value) {
  const name = String(value ?? "").trim();
  if (name !== name.toLocaleUpperCase()) return name;
  return name.toLocaleLowerCase().replace(/\b[a-z]/g, (letter) => letter.toLocaleUpperCase());
}

function schoolFeatureDetails(feature, locality) {
  const properties = feature.properties ?? {};
  const location = locality?.properties ?? {};
  return {
    name: String(firstNonEmpty(properties.school_nam, properties.school_name, properties.name) ?? ""),
    village: formatPlaceName(firstNonEmpty(
      properties.selectedvillage,
      properties.village,
      location.lgd_name,
      location.vilname11,
    )),
    block: formatPlaceName(firstNonEmpty(
      properties.block_name,
      properties.selectedtaluka,
      location.block_name,
      location.sdtname,
    )),
    district: formatPlaceName(firstNonEmpty(
      properties.district_n,
      properties.district,
      location.dtname_now,
      location.dtname,
    )),
    state: formatPlaceName(firstNonEmpty(
      properties.state_name,
      properties.state,
      location.stname,
    )),
    udise: String(firstNonEmpty(properties.udise_sch_, properties.udise_code, properties.udise) ?? ""),
  };
}

function featurePopup(feature, layer, locality = null, localityStatus = "") {
  const properties = feature.properties ?? {};
  if (properties.school_nam != null || properties.school_name != null) {
    const details = schoolFeatureDetails(feature, locality);
    const root = document.createElement("div");
    root.className = "map-popup map-popup-school";

    const title = document.createElement("strong");
    title.textContent = details.name || layer.name || layer.id;
    root.append(title);

    const addLine = (text) => {
      const line = document.createElement("p");
      line.className = "map-popup-school-line";
      line.textContent = text;
      root.append(line);
    };
    if (details.village) addLine(`Village: ${details.village}`);

    const administrativeArea = [
      details.block && `${details.block} block`,
      details.district && `${details.district} district`,
      details.state,
    ].filter(Boolean).join(", ");
    if (administrativeArea) addLine(administrativeArea);
    if (details.udise) addLine(`UDISE: ${details.udise}`);

    if (localityStatus) {
      const status = document.createElement("p");
      status.className = "map-popup-school-status";
      status.textContent = localityStatus === "loading"
        ? "Finding village and block…"
        : localityStatus === "not-found"
          ? "Village and block could not be matched in LGD data."
          : `Village/block lookup failed: ${localityStatus}`;
      root.append(status);
    }
    return root;
  }

  const preferred = ["school_nam", "school_name", "ps", "name", "Name", "NAME", "dtname", "stname", "district", "place"];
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
  const tileUrl = layer.map_url || layer.downloads?.pmtiles?.url;
  const geojsonUrl = layer.downloads?.geojson?.url;
  if (!tileUrl && !geojsonUrl) {
    mapElement.hidden = true;
    showMapMessage("No interactive map is published for this layer. Use one of the available downloads below.");
    return;
  }

  try {
    if (!window.maplibregl || (tileUrl && !window.pmtiles)) {
      throw new Error("The interactive map libraries could not be loaded. Check your connection and reload.");
    }

    let archive;
    let metadata;
    if (tileUrl) {
      showMapMessage("Reading vector map metadata…");
      archive = new window.pmtiles.PMTiles(tileUrl);
      metadata = await archive.getMetadata();
    } else {
      showMapMessage("Loading GeoJSON map data…");
      metadata = {
        bounds: layer.bounds,
        vector_layers: [{ id: layer.id, fields: layer.fields ?? {} }],
      };
    }
    const vectorLayers = metadata.vector_layers;
    if (!Array.isArray(vectorLayers) || vectorLayers.length === 0) {
      throw new Error("This map source does not contain vector layers supported by the map viewer.");
    }
    let protocol;
    if (tileUrl) {
      protocol = new window.pmtiles.Protocol();
      window.maplibregl.addProtocol("pmtiles", protocol.tile);
    }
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
        showMapMessage(`Unable to load layer data: ${event.error?.message || "request failed"}`, true);
      } else if (!map.isStyleLoaded() && !usingNeutralStyle) {
        usingNeutralStyle = true;
        showMapMessage("Basemap unavailable. Showing layer data on a neutral map background.");
        map.setStyle(neutralMapStyle());
      }
    });

    map.once("style.load", () => {
      try {
        hideIndiaCountryLabels(map);
        prioritizeMajorPlaceLabels(map);
        prioritizeMajorPlaceLabels(map);
        const styles = tileUrl
          ? installVectorOverlay(map, protocol, {
            archive,
            tileUrl,
            metadata,
            sourceId: "atlas-layer",
            color: "#645de2",
            featureFilter: layer.feature_filter,
            pointRadius: layer.point_radius,
          })
          : installGeoJsonOverlay(map, {
            dataUrl: geojsonUrl,
            metadata,
            sourceId: "atlas-layer",
            color: "#645de2",
            featureFilter: layer.feature_filter,
            pointRadius: layer.point_radius,
            attribution: layer.attribution?.primary?.name,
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
  renderedFeaturesInView,
  featureBounds,
  stateFilterForVectorLayer,
  stateGeometryForFeatures,
  indiaCountryLabelFilter,
  hideIndiaCountryLabels,
  majorPlaceLabelStyle,
  prioritizeMajorPlaceLabels,
  localPlaceLabelStyle,
  prioritizeLocalPlaceLabels,
  parseSavedPlaces,
  bindLongPress,
  createOverlayLayers,
  installVectorOverlay,
  installGeoJsonOverlay,
  uninstallVectorOverlay,
  uninstallGeoJsonOverlay,
  setVectorOverlayVisible,
  featurePopup,
  schoolFeatureDetails,
  schoolLabelMinZoom: SCHOOL_LABEL_MIN_ZOOM,
  mapStyle: MAP_STYLE,
  satelliteMapStyle,
  createScaleControl,
  neutralMapStyle,
  indiaView: INDIA_VIEW,
};
