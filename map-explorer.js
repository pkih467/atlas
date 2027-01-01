const INDIA_BOUNDS = [[68.2, 6.6], [97.35, 36.8]];
const INDIA_MASK_SOURCE = "atlas-india-mask";
const INDIA_MASK_FILL = "atlas-india-mask-fill";
const INDIA_MASK_OUTLINE = "atlas-india-outline";
const SATELLITE_SOURCE = "atlas-satellite";
const LAYER_COLORS = ["#645de2", "#db644f", "#198f87", "#bf7c20", "#aa4c88", "#3b7aa1"];
const LIVE_CATALOG_URL = "https://bharatlas.com/api/v1/layers";
const SCHOOL_LOCALITY_URL = "https://bharatlas.com/api/v1/nearby";
const CATALOG_PAGE_SIZE = 500;
const LAYER_GROUPS = [
  { id: "state", label: "State / Union Territory" },
  { id: "district", label: "District" },
  { id: "subdistrict", label: "Subdistrict" },
  { id: "block", label: "Block" },
  { id: "panchayat", label: "Panchayat" },
  { id: "village", label: "Village / Habitation" },
  { id: "city", label: "City / Urban Local Body" },
  { id: "ward", label: "Ward" },
  { id: "admin-areas", label: "Other Administrative Areas" },
  { id: "health-edu", label: "Health & Education" },
  { id: "water", label: "Water" },
  { id: "transport", label: "Transport" },
  { id: "environment", label: "Environment" },
  { id: "national", label: "National" },
  { id: "agriculture", label: "Agriculture" },
  { id: "infrastructure", label: "Infrastructure" },
  { id: "economy", label: "Economy" },
  { id: "people", label: "People & Government" },
  { id: "other", label: "Other Layers" },
];
const PREFERRED_LAYER_ORDER = {
  state: [
    "lgd_parliament", "lgd_assembly", "bhuvan_states", "gb_adm1", "soi_states",
    "state_finance", "all_india_police_station", "all_india_police_stations",
    "overture_places_india", "bharatviz_pincodes", "datagov_pincodes",
  ],
  district: [
    "lgd_districts", "aspirational_districts", "bbbp_districts", "bhuvan_districts",
    "crop_apy_districts", "landslide_districts", "gb_adm2", "district_geology",
    "lwe_districts", "mgnrega_districts", "ncr_districts", "odop_districts",
    "soi_districts", "police_stations_district",
  ],
  subdistrict: ["lgd_subdistricts", "gb_adm3", "soi_subdistricts"],
  block: [
    "lgd_blocks", "minority_blocks", "pmgsy_blocks", "bhuvan_blocks", "gb_adm4",
    "corestack_lulc_blocks", "police_stations_block",
  ],
  panchayat: ["lgd_panchayats"],
  village: [
    "lgd_villages", "sagy_panchayats", "dajgua_villages", "pmgsy_habitations",
    "soi_village_points", "vibrant_village_blocks", "police_stations_village",
  ],
  city: ["minority_towns", "smart_cities", "sbm_ulbs", "police_stations_city"],
  ward: [
    "sbm_wards", "livingatlas_wards", "wards_ahmedabad", "wards_bengaluru_bbmp_2022",
    "wards_bhopal", "wards_bhubaneshwar", "wards_chandigarh", "wards_chennai",
    "wards_coimbatore", "wards_delhi", "wards_faridabad", "wards_bengaluru_gba",
    "wards_gurugram", "wards_guwahati", "wards_hyderabad", "wards_hyderabad_osm",
    "wards_indore", "wards_jaipur", "wards_kalyan_dombivli", "wards_kanpur",
    "wards_kochi", "wards_kolkata", "wards_lucknow", "wards_madurai", "wards_mumbai",
    "electoral_wards_mumbai_2017", "wards_mysuru", "wards_navi_mumbai", "wards_patna",
    "wards_pcmc", "wards_pune_2025", "wards_pune", "wards_surat", "wards_thane",
    "wb_amrut_wards", "wards_vadodara", "wards_vijayawada", "wards_vizag",
  ],
  "admin-areas": [
    "scheduled_areas_fifth", "scheduled_areas_sixth", "tribal_development_areas",
    "autonomous_councils", "asi_monuments", "subsidence_megacities",
  ],
  "health-edu": ["udise_schools", "nin_health_facilities", "nhp_hospitals", "nic_health"],
  water: [
    "jjm_facilities", "amrit_sarovar_ponds", "cgwb_aquifers", "cgwb_gw_extraction",
    "atal_bhujal_wells", "wris_groundwater_levels", "wris_lakes", "wris_waterbodies",
    "wris_dams", "wris_reservoirs", "wris_rivers",
  ],
  transport: [
    "gs_highways", "state_highways", "pmgsy_roads", "ir_stations", "ir_tracks",
    "intercity_bus_stands", "urban_rail_lines", "urban_rail_stations",
  ],
  environment: [
    "fsi_divisions", "fsi_ranges", "fsi_recorded_forest_area", "soi_forests",
    "wildlife_corridors", "ngt_zones",
  ],
};
const PREFERRED_LAYER_GROUP = new Map(
  Object.entries(PREFERRED_LAYER_ORDER).flatMap(([groupId, layerIds]) => layerIds.map((id) => [id, groupId])),
);
const STATE_LAYER_ID = "lgd_states";
const HIDDEN_LAYER_IDS = new Set(["india_boundary", STATE_LAYER_ID]);
const STATE_OPTIONS = [
  ["ANDAMAN & NICOBAR", "Andaman & Nicobar Islands"],
  ["ANDHRA PRADESH", "Andhra Pradesh"],
  ["ARUNACHAL PRADESH", "Arunachal Pradesh"],
  ["ASSAM", "Assam"],
  ["BIHAR", "Bihar"],
  ["CHANDIGARH", "Chandigarh"],
  ["CHHATTISGARH", "Chhattisgarh"],
  ["DADRA,NAGAR HAVELI,DAMAN & DIU", "Dadra and Nagar Haveli and Daman and Diu"],
  ["DELHI", "Delhi"],
  ["GOA", "Goa"],
  ["GUJARAT", "Gujarat"],
  ["HARYANA", "Haryana"],
  ["HIMACHAL PRADESH", "Himachal Pradesh"],
  ["JAMMU & KASHMIR", "Jammu and Kashmir"],
  ["JHARKHAND", "Jharkhand"],
  ["KARNATAKA", "Karnataka"],
  ["KERALA", "Kerala"],
  ["LADAKH", "Ladakh"],
  ["LAKSHADWEEP", "Lakshadweep"],
  ["MADHYA PRADESH", "Madhya Pradesh"],
  ["MAHARASHTRA", "Maharashtra"],
  ["MANIPUR", "Manipur"],
  ["MEGHALAYA", "Meghalaya"],
  ["MIZORAM", "Mizoram"],
  ["NAGALAND", "Nagaland"],
  ["ODISHA", "Odisha"],
  ["PUDUCHERRY", "Puducherry"],
  ["PUNJAB", "Punjab"],
  ["RAJASTHAN", "Rajasthan"],
  ["SIKKIM", "Sikkim"],
  ["TAMIL NADU", "Tamil Nadu"],
  ["TELANGANA", "Telangana"],
  ["TRIPURA", "Tripura"],
  ["UTTAR PRADESH", "Uttar Pradesh"],
  ["UTTARAKHAND", "Uttarakhand"],
  ["WEST BENGAL", "West Bengal"],
];

const availableElement = document.querySelector("#available-layers");
const searchElement = document.querySelector("#map-layer-search");
const catalogStatus = document.querySelector("#catalog-status");
const mapStatus = document.querySelector("#explorer-status");
const mapElement = document.querySelector("#explorer-map");
const satelliteToggleButton = document.querySelector("#toggle-satellite");
const mapBasemapCredit = document.querySelector("#map-basemap-credit");
const mapAttributionLabel = document.querySelector("#map-attribution-label");
const refreshButton = document.querySelector("#refresh-catalog");
const mapToolbar = document.querySelector(".map-toolbar");
const explorerMap = document.querySelector("#explorer-map");
if (mapToolbar && explorerMap) explorerMap.append(mapToolbar);
const mapLink = document.querySelector('a.active[href="index.html"]');
if (mapLink) mapToolbar.append(mapLink);
const addPlaceButton = document.querySelector("#add-place");
const savedPlacesElement = document.querySelector("#saved-places");
const savedPlaceCount = document.querySelector("#saved-place-count");
const placeForm = document.querySelector("#saved-place-form");
const availablePanel = document.querySelector(".available-panel");
const sidebarElement = document.querySelector(".map-sidebar");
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
let satelliteViewActive = false;
let pendingStyleCamera = null;
let generation = 0;
let colorIndex = 0;
let catalogRefreshing = false;
let catalogRefreshError = "";
let selectedStateName = "";
let placesStorageError = "";
let indiaLabelGeometry = null;
let indiaLabelGeometryPromise = null;
let pinPlacementActive = false;
let pinPlacementClick = false;
let editingPlaceId = null;
let draftCoordinates = null;
let placePopup;
const selected = new Map();
const pending = new Set();
const indiaBasemapLabelFilters = new Set();
const placeMarkers = new Map();
const schoolLocalityCache = new Map();
const mapUtils = () => window.atlasMapUtils;

const pretty = (value) => String(value ?? "")
  .replaceAll("_", " ")
  .replaceAll("-", " ")
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

const LAYER_NAME_OVERRIDES = new Map([
  ["gs_highways", "NHAI Highways"],
]);
const layerName = (layer) => LAYER_NAME_OVERRIDES.get(layer.id)
  || layer.name
  || layer.level_meta?.label
  || pretty(layer.id);
const hasMapData = (layer) => Boolean(layer.map_url || layer.downloads?.pmtiles?.url || layer.downloads?.geojson?.url);

function layerGroupFor(layer) {
  const preferredGroup = PREFERRED_LAYER_GROUP.get(layer.id);
  if (preferredGroup) return preferredGroup;

  const text = [
    layer.level,
    layer.level_meta?.label,
    layer.id,
    layerName(layer),
  ].filter(Boolean).join(" ").replaceAll(/[_-]+/g, " ").toLocaleLowerCase();
  const category = String(layer.category ?? "").toLocaleLowerCase();

  if (layer.level === "country" || /(?:^|\s)(?:country|national boundary|india boundary)(?:\s|$)/.test(text)) return "national";
  if (/\ball india\b.*\bpolice stations?\b/.test(text)) return "state";
  if (["lgd_parliament", "lgd_assembly", "overture_places_india", "bharatviz_pincodes", "datagov_pincodes"].includes(layer.id)) return "state";
  if (layer.id === "ngt_zones") return "environment";
  if (/\bstate\b|\bstates\b|\bunion territories?\b/.test(text)) return "state";
  if (/\bpanchayat\b/.test(text)) return "panchayat";
  if (/\bvillages?\b|\bhabitations?\b/.test(text)) return "village";
  if (/\bdistricts?\b/.test(text)) return "district";
  if (/\bwards?\b/.test(text)) return "ward";
  if (/\bsubdistricts?\b|\btehsils?\b|\btalukas?\b|\btaluks?\b|\bmandals?\b/.test(text)) return "subdistrict";
  if (/\bblocks?\b/.test(text)) return "block";
  if (category === "city-wards" || /\bcities\b|\bcity\b|\bulbs?\b|\btowns?\b|\bmunicipal(?:ities|ity| corporations?)\b|\bcorporations?\b/.test(text)) return "city";
  if (category === "boundaries") return "admin-areas";
  return LAYER_GROUPS.some((group) => group.id === category) ? category : "other";
}

const safeHttpsUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

function setStatus(message, isError = false) {
  mapStatus.textContent = message;
  mapStatus.classList.toggle("error", isError);
}

function updateSidebarSize() {
  sidebarElement.classList.toggle("available-collapsed", !availablePanel.open);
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
  const label = active ? "Cancel pin placement" : "Pin a place";
  addPlaceButton.setAttribute("aria-label", label);
  addPlaceButton.title = label;
  addPlaceButton.setAttribute("aria-pressed", String(active));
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

function createStatePicker() {
  const picker = document.createElement("div");
  picker.className = "state-picker";

  const content = document.createElement("div");
  content.className = "state-picker-content";
  const label = document.createElement("label");
  label.className = "visually-hidden";
  label.htmlFor = "state-selector";
  label.textContent = "Choose a state or Union Territory";

  const select = document.createElement("select");
  select.id = "state-selector";
  select.setAttribute("aria-label", "Choose a state or Union Territory");
  select.disabled = !mapReady || catalogRefreshing;
  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Choose a state or Union Territory";
  select.append(placeholder);
  for (const [value, name] of STATE_OPTIONS) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = name;
    select.append(option);
  }
  select.value = selectedStateName;
  select.addEventListener("change", () => selectStateBoundary(select.value));

  content.append(label, select);
  picker.append(content);
  return picker;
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
  const visibleCatalogLayers = catalogLayers.filter((layer) => !HIDDEN_LAYER_IDS.has(layer.id));
  const layers = visibleCatalogLayers.filter((layer) => {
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
      layer.licence,
      layer.licence_notice,
      layer.geometry_type,
      layer.geometryType,
      layer.attribution?.primary?.name,
      layer.attribution?.publisher?.name,
      Object.keys(layer.downloads ?? {}),
      ...(layer.tags ?? []),
      ...attributeNames(layer),
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return terms.every((term) => aliasTerms(term).some((alias) => text.includes(alias)));
  });

  if (catalogRefreshError) {
    catalogStatus.textContent = `Catalog refresh failed: ${catalogRefreshError}`;
    catalogStatus.classList.add("error");
    catalogStatus.hidden = false;
  } else {
    catalogStatus.textContent = "";
    catalogStatus.classList.remove("error");
    catalogStatus.hidden = true;
  }
  const openLayerIds = new Set([...availableElement.querySelectorAll(".available-layer-details[open]")]
    .map((details) => details.dataset.layerId));
  availableElement.replaceChildren();
  availableElement.append(createStatePicker());

  const groupedLayers = new Map();
  for (const layer of layers) {
    const groupId = layerGroupFor(layer);
    if (!groupedLayers.has(groupId)) groupedLayers.set(groupId, []);
    groupedLayers.get(groupId).push(layer);
  }

  for (const group of LAYER_GROUPS.filter((entry) => groupedLayers.has(entry.id))) {
    const section = document.createElement("section");
    section.className = "available-layer-group";
    const heading = document.createElement("h3");
    heading.className = "available-layer-group-heading";
    heading.textContent = group.label;
    section.append(heading);

    const preferredOrder = PREFERRED_LAYER_ORDER[group.id] ?? [];
    for (const layer of groupedLayers.get(group.id).sort((a, b) => {
      const aIndex = preferredOrder.indexOf(a.id);
      const bIndex = preferredOrder.indexOf(b.id);
      if (aIndex !== -1 || bIndex !== -1) {
        if (aIndex === -1) return 1;
        if (bIndex === -1) return -1;
        if (aIndex !== bIndex) return aIndex - bIndex;
      }
      return layerName(a).localeCompare(layerName(b), undefined, { sensitivity: "base" });
    })) {
      const item = document.createElement("article");
      item.className = "available-layer";
      const details = createLayerDetails(layer, openLayerIds.has(layer.id));

      const button = document.createElement("button");
      button.className = "add-layer-button";
      button.type = "button";
      button.dataset.layerId = layer.id;
      const hasMap = hasMapData(layer);
      const isSelected = selected.has(layer.id);
      const isPending = pending.has(layer.id);
      button.disabled = !hasMap || !mapReady || catalogRefreshing || isPending;
      const label = !hasMap ? "No map available"
        : isSelected ? "Remove from map"
          : isPending ? "Loading layer"
            : catalogRefreshing ? "Catalog updating"
              : !mapReady ? "Map loading"
                : "Add to map";
      button.textContent = isSelected ? "−" : isPending ? "…" : "+";
      button.setAttribute("aria-label", `${label}: ${layerName(layer)}`);
      button.title = `${label}: ${layerName(layer)}`;
      button.addEventListener("click", () => isSelected ? removeLayer(layer.id) : addLayer(layer));

      item.append(details, button);
      section.append(item);
    }

    availableElement.append(section);
  }
}

function createLayerDetails(layer, isOpen = false) {
  const details = document.createElement("details");
  details.className = "available-layer-details";
  details.dataset.layerId = layer.id;
  details.open = isOpen;

  const summary = document.createElement("summary");
  summary.className = "available-layer-name";
  summary.textContent = layerName(layer);
  summary.title = "Show layer details";
  details.append(summary);

  const content = document.createElement("div");
  content.className = "available-layer-details-content";
  for (const [label, value] of [["Notes", layer.notes], ["Description", layer.description]]) {
    if (!value) continue;
    const text = document.createElement("p");
    text.className = "available-layer-description";
    const heading = document.createElement("strong");
    heading.textContent = `${label}: `;
    text.append(heading, document.createTextNode(value));
    content.append(text);
  }

  const primary = layer.attribution?.primary;
  const publisher = layer.attribution?.publisher;
  const sourceRepository = layer.attribution?.source;
  const metadata = [
    ["Layer ID", layer.id],
    ["Theme", pretty(layer.category) || "Unknown"],
    ["Geography", layer.coverage || layer.realm || "Unknown"],
    ["Administrative level", layer.level_meta?.label || layer.level || "Unknown"],
    ["Source", layer.source || "Unknown"],
    ["Features", Number.isFinite(layer.rows) ? layer.rows.toLocaleString() : "Unknown"],
    ["Geometry", layer.geometry_type || layer.geometryType || "Not provided"],
    ["Licence", layer.licence || "Unknown"],
    ["Licence notice", layer.licence_notice || (layer.non_commercial ? "Non-commercial use only" : "None provided")],
    ["Primary attribution", primary?.name || "Unknown"],
    ["Publisher", publisher?.name || "Unknown"],
    ["Provenance", layer.provenance || "Not provided"],
    ["Tags", Array.isArray(layer.tags) && layer.tags.length ? layer.tags.join(", ") : "None listed"],
  ];
  if (sourceRepository) metadata.push(["Source repository", sourceRepository.name]);
  const list = document.createElement("dl");
  list.className = "available-layer-meta";
  for (const [label, value] of metadata) {
    const term = document.createElement("dt");
    term.textContent = label;
    const descriptionElement = document.createElement("dd");
    descriptionElement.textContent = String(value ?? "Unknown");
    list.append(term, descriptionElement);
  }
  content.append(list);

  const attributionLinks = [
    ["Primary source", primary?.url],
    ["Publisher", publisher?.url],
    ["Source repository", sourceRepository?.url],
  ].map(([label, url]) => [label, safeHttpsUrl(url)]).filter(([, url]) => url);
  if (attributionLinks.length) {
    const links = document.createElement("p");
    links.className = "available-layer-links";
    for (const [index, [label, url]] of attributionLinks.entries()) {
      if (index) links.append(document.createTextNode(" · "));
      const link = document.createElement("a");
      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = label;
      links.append(link);
    }
    content.append(links);
  }

  const downloads = Object.entries(layer.downloads ?? {})
    .map(([format, download]) => [format, safeHttpsUrl(download?.url), download?.bytes])
    .filter(([, url]) => url);
  const downloadsBlock = document.createElement("div");
  downloadsBlock.className = "available-downloads";
  const downloadsHeading = document.createElement("strong");
  downloadsHeading.textContent = downloads.length ? "Downloads" : "No downloads listed";
  downloadsBlock.append(downloadsHeading);
  for (const [format, url, bytes] of downloads) {
    const link = document.createElement("a");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    const size = Number.isFinite(bytes) ? ` · ${(bytes / 1_000_000).toFixed(1)} MB` : "";
    link.textContent = `${format.toUpperCase()}${size}`;
    downloadsBlock.append(link);
  }
  content.append(downloadsBlock);

  const entry = selected.get(layer.id);
  if (entry) {
    const controls = document.createElement("section");
    controls.className = "available-layer-map-controls";
    const heading = document.createElement("strong");
    heading.textContent = "Map controls";
    controls.append(heading, makeLayerCheckbox("Show layer", entry.visible, (visible) => {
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
    controls.append(sublayers);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "secondary-button available-layer-remove";
    remove.textContent = "Remove from map";
    remove.addEventListener("click", () => removeLayer(layer.id));
    controls.append(remove);
    content.append(controls);
  }

  const fullDetails = document.createElement("a");
  fullDetails.className = "available-layer-full-details";
  fullDetails.href = `view.html?id=${encodeURIComponent(layer.id)}`;
  fullDetails.textContent = "Schema, queries and layer map";
  content.append(fullDetails);
  details.append(content);
  return details;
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
    const styles = entry.sourceType === "geojson"
      ? entry.styles
      : entry.styles.filter((style) => style["source-layer"] === sublayer.id);
    utils.setVectorOverlayVisible(map, styles, enabled);
  }
}

function fitToIndia() {
  if (!mapReady) return;
  const padding = window.innerWidth > 900
    ? { top: 56, right: 12, bottom: 12, left: 308 }
    : 16;
  const camera = map.cameraForBounds(INDIA_BOUNDS, { padding, maxZoom: 22 });
  camera.zoom += 0.10;
  map.easeTo({
    ...camera,
    duration: 500,
  });
}

function loadIndiaLabelGeometry() {
  if (!indiaLabelGeometryPromise) {
    indiaLabelGeometryPromise = fetch("./data/india-map-mask.geojson")
      .then((response) => {
        if (!response.ok) throw new Error(`India label boundary request failed (${response.status}).`);
        return response.json();
      })
      .then((geojson) => {
        const geometry = geojson.features?.find((feature) => feature.properties?.role === "india-outline")?.geometry;
        if (!geometry || !["Polygon", "MultiPolygon"].includes(geometry.type)) {
          throw new Error("India outline geometry is missing from the map mask.");
        }
        return geometry;
      });
  }
  return indiaLabelGeometryPromise;
}

function orderIndiaMaskLayers() {
  if (map.getLayer(INDIA_MASK_FILL)) map.moveLayer(INDIA_MASK_FILL);
  if (map.getLayer(INDIA_MASK_OUTLINE)) map.moveLayer(INDIA_MASK_OUTLINE);
  if (!indiaLabelGeometry) return;

  const indiaLabels = map.getStyle().layers.filter((layer) => (
    layer.type === "symbol"
    && ["place", "poi"].includes(layer["source-layer"])
    && !(layer["source-layer"] === "place" && layer.id.startsWith("label_country_"))
  ));
  for (const layer of indiaLabels) {
    if (!indiaBasemapLabelFilters.has(layer.id)) {
      map.setFilter(layer.id, [
        "all",
        ...(layer.filter ? [layer.filter] : []),
        ["within", indiaLabelGeometry],
      ]);
      indiaBasemapLabelFilters.add(layer.id);
    }
    map.moveLayer(layer.id);
  }
}

function installIndiaMask() {
  if (!map.getSource(INDIA_MASK_SOURCE)) {
    map.addSource(INDIA_MASK_SOURCE, {
      type: "geojson",
      data: "data/india-map-mask.geojson",
    });
  }
  if (!map.getLayer(INDIA_MASK_FILL)) {
    map.addLayer({
      id: INDIA_MASK_FILL,
      type: "fill",
      source: INDIA_MASK_SOURCE,
      filter: ["==", ["get", "role"], "outside-india"],
      paint: { "fill-color": "#f6f7f9" },
    });
  }
  if (!map.getLayer(INDIA_MASK_OUTLINE)) {
    map.addLayer({
      id: INDIA_MASK_OUTLINE,
      type: "line",
      source: INDIA_MASK_SOURCE,
      filter: ["==", ["get", "role"], "india-outline"],
      paint: {
        "line-color": "#69707a",
        "line-width": 1.25,
      },
    });
  }
  orderIndiaMaskLayers();
}

function fitToLayer(entry) {
  if (!mapReady || !entry.bounds) return false;
  const padding = window.innerWidth > 900
    ? { top: 12, right: 12, bottom: 12, left: 308 }
    : 12;
  map.fitBounds(entry.bounds, { padding, maxZoom: 12 });
  return true;
}

function applyStateFilter(entry, stateName = selectedStateName) {
  for (const style of entry.styles) {
    const vectorLayer = entry.sourceType === "geojson"
      ? entry.metadata.vector_layers[0]
      : entry.metadata.vector_layers.find((candidate) => candidate.id === style["source-layer"]);
    const selectedState = entry.layer.state_aliases?.[stateName] || stateName;
    const stateFilter = mapUtils().stateFilterForVectorLayer(vectorLayer, selectedState);
    map.setFilter(style.id, stateFilter
      ? ["all", ...(style.filter ? [style.filter] : []), stateFilter]
      : style.filter ?? null);
    if (entry.layer.id === STATE_LAYER_ID && stateName && style.type === "fill") {
      map.setPaintProperty(style.id, "fill-opacity", 0);
    }
  }
}

async function focusStateBoundary(entry, stateName) {
  const label = STATE_OPTIONS.find(([value]) => value === stateName)?.[1] || stateName;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    if (selected.get(STATE_LAYER_ID) !== entry || entry.selectedStateName !== stateName) return;
    if (map.isStyleLoaded() && map.getSource(entry.sourceId)) {
      try {
        const features = map.querySourceFeatures(entry.sourceId, { sourceLayer: "LGD_States" });
        const bounds = mapUtils().featureBounds(features, "STNAME", stateName);
        if (bounds) {
          const padding = window.innerWidth > 900
            ? { top: 48, right: 24, bottom: 48, left: 300 }
            : 48;
          map.fitBounds(bounds, { padding, maxZoom: 10 });
          setStatus(`Showing ${label}.`);
          return;
        }
      } catch (error) {
        setStatus(`Could not load the ${label} boundary: ${error.message}`, true);
        return;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (selected.get(STATE_LAYER_ID) === entry && entry.selectedStateName === stateName) {
    setStatus(`Could not locate the ${label} boundary. Check your connection and choose it again.`, true);
  }
}

async function selectStateBoundary(stateName) {
  if (stateName && !STATE_OPTIONS.some(([value]) => value === stateName)) {
    setStatus("Choose a state or Union Territory from the list.", true);
    return;
  }

  selectedStateName = stateName;
  renderAvailable();
  try {
    for (const selectedEntry of selected.values()) {
      applyStateFilter(selectedEntry, stateName);
    }
  } catch (error) {
    setStatus(`Could not filter layers to ${stateName || "all states"}: ${error.message}`, true);
    return;
  }
  if (!stateName) {
    if (selected.has(STATE_LAYER_ID)) removeLayer(STATE_LAYER_ID);
    if (mapReady) fitToIndia();
    setStatus("State selection cleared.");
    return;
  }

  const layer = catalogLayers.find((entry) => entry.id === STATE_LAYER_ID);
  if (!layer?.downloads?.pmtiles?.url) {
    selectedStateName = "";
    renderAvailable();
    setStatus("State boundaries are unavailable in the current catalog.", true);
    return;
  }

  const entry = selected.get(STATE_LAYER_ID);
  if (entry) {
    entry.selectedStateName = stateName;
    renderAvailable();
    await focusStateBoundary(entry, stateName);
    return;
  }

  await addLayer(layer);
}

function isSchoolFeature(feature) {
  const properties = feature?.properties ?? {};
  return feature?.geometry?.type === "Point"
    && (properties.school_nam != null || properties.school_name != null);
}

function schoolFeatureCoordinates(feature) {
  const coordinates = feature.geometry?.coordinates;
  if (!Array.isArray(coordinates) || coordinates.length < 2) return null;
  const [longitude, latitude] = coordinates.map(Number);
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return null;
  return { longitude, latitude };
}

async function loadSchoolLocality(feature) {
  const coordinates = schoolFeatureCoordinates(feature);
  if (!coordinates) return null;

  const cacheKey = `${coordinates.latitude.toFixed(5)},${coordinates.longitude.toFixed(5)}`;
  let request = schoolLocalityCache.get(cacheKey);
  if (!request) {
    const url = new URL(SCHOOL_LOCALITY_URL);
    url.searchParams.set("layer", "lgd_villages");
    url.searchParams.set("lat", String(coordinates.latitude));
    url.searchParams.set("lng", String(coordinates.longitude));
    url.searchParams.set("radius_km", "10");
    url.searchParams.set("limit", "10");
    request = fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    }).then(async (response) => {
      if (!response.ok) throw new Error(`The village lookup failed (${response.status}).`);
      const result = await response.json();
      if (!Array.isArray(result.features)) throw new Error("The village lookup returned an invalid response.");
      return result.features.find((candidate) =>
        candidate?._distance_km != null
        && Number.isFinite(Number(candidate._distance_km))
        && Number(candidate._distance_km) <= 0.05) ?? null;
    });
    schoolLocalityCache.set(cacheKey, request);
  }

  try {
    return await request;
  } catch (error) {
    if (schoolLocalityCache.get(cacheKey) === request) schoolLocalityCache.delete(cacheKey);
    throw error;
  }
}

function showFeaturePopup(event, popupLayer, {
  hover = false,
  isCurrent = () => true,
} = {}) {
  const feature = event.features?.find(isSchoolFeature) ?? event.features?.[0];
  if (!feature) return null;

  const isSchool = isSchoolFeature(feature);
  const popup = new window.maplibregl.Popup({
    maxWidth: "320px",
    closeButton: !hover,
    closeOnClick: !hover,
    offset: hover ? 12 : undefined,
  })
    .setLngLat(event.lngLat)
    .setDOMContent(mapUtils().featurePopup(
      feature,
      popupLayer,
      null,
      isSchool ? "loading" : "",
    ))
    .addTo(map);

  if (isSchool) {
    loadSchoolLocality(feature).then((locality) => {
      if (!popup.isOpen() || !isCurrent()) return;
      const details = mapUtils().schoolFeatureDetails(feature, locality);
      const localityStatus = locality || details.village || details.block ? "" : "not-found";
      popup.setDOMContent(mapUtils().featurePopup(feature, popupLayer, locality, localityStatus));
    }).catch((error) => {
      if (!popup.isOpen() || !isCurrent()) return;
      const message = error instanceof Error ? error.message : String(error);
      popup.setDOMContent(mapUtils().featurePopup(feature, popupLayer, null, message));
    });
  }
  return popup;
}

function attachFeatureInteractions(entry) {
  const styleIds = entry.styles.map((style) => style.id);
  const schoolLabelIds = entry.styles.some((style) => style.id.endsWith("-school-name"))
    ? entry.styles
      .filter((style) => style.id.endsWith("-point") || style.id.endsWith("-school-name"))
      .map((style) => style.id)
    : [];
  let hoverPopup = null;
  let hoverFeatureKey = "";
  let hoverGeneration = 0;
  let hoverCloseTimer;

  const dismissHoverPopup = () => {
    clearTimeout(hoverCloseTimer);
    hoverGeneration += 1;
    hoverFeatureKey = "";
    hoverPopup?.remove();
    hoverPopup = null;
  };
  const scheduleHoverDismiss = () => {
    clearTimeout(hoverCloseTimer);
    hoverCloseTimer = setTimeout(() => {
      if (hoverPopup?.getElement().matches(":hover")) return;
      dismissHoverPopup();
    }, 140);
  };
  const click = (event) => {
    if (pinPlacementActive || pinPlacementClick) return;
    const feature = event.features?.find(isSchoolFeature) ?? event.features?.[0];
    if (!feature) return;
    dismissHoverPopup();
    const sublayer = feature.layer?.["source-layer"] || entry.layer.id;
    const popupLayer = { ...entry.layer, name: `${layerName(entry.layer)} · ${sublayer}` };
    showFeaturePopup({ ...event, features: [feature] }, popupLayer);
  };
  const enter = () => { map.getCanvas().style.cursor = pinPlacementActive ? "crosshair" : "pointer"; };
  const leave = () => { map.getCanvas().style.cursor = pinPlacementActive ? "crosshair" : ""; };
  const showSchoolHover = (event) => {
    if (pinPlacementActive || pinPlacementClick || schoolLabelIds.length === 0) return;
    const feature = event.features?.find(isSchoolFeature);
    if (!feature) return;
    clearTimeout(hoverCloseTimer);
    const coordinates = schoolFeatureCoordinates(feature);
    const key = String(feature.properties?.udise_sch_ ?? (
      coordinates ? `${coordinates.latitude.toFixed(5)},${coordinates.longitude.toFixed(5)}` : feature.properties?.school_nam
    ));
    if (key === hoverFeatureKey) return;

    dismissHoverPopup();
    hoverFeatureKey = key;
    const currentGeneration = ++hoverGeneration;
    const sublayer = feature.layer?.["source-layer"] || entry.layer.id;
    const popupLayer = { ...entry.layer, name: `${layerName(entry.layer)} · ${sublayer}` };
    hoverPopup = showFeaturePopup({ ...event, features: [feature] }, popupLayer, {
      hover: true,
      isCurrent: () => hoverGeneration === currentGeneration && hoverFeatureKey === key,
    });
    const popupElement = hoverPopup?.getElement();
    popupElement?.addEventListener("mouseenter", () => clearTimeout(hoverCloseTimer));
    popupElement?.addEventListener("mouseleave", scheduleHoverDismiss);
  };
  const hoverLeave = () => {
    if (schoolLabelIds.length > 0) scheduleHoverDismiss();
  };

  map.on("click", styleIds, click);
  map.on("mouseenter", styleIds, enter);
  map.on("mouseleave", styleIds, leave);
  if (schoolLabelIds.length > 0) {
    map.on("mouseenter", schoolLabelIds, showSchoolHover);
    map.on("mousemove", schoolLabelIds, showSchoolHover);
    map.on("mouseleave", schoolLabelIds, hoverLeave);
  }
  entry.handlers = {
    styleIds,
    schoolLabelIds,
    click,
    enter,
    leave,
    showSchoolHover,
    hoverLeave,
    dismissHoverPopup,
  };
}

function detachFeatureInteractions(entry) {
  if (!entry.handlers) return;
  map.off("click", entry.handlers.styleIds, entry.handlers.click);
  map.off("mouseenter", entry.handlers.styleIds, entry.handlers.enter);
  map.off("mouseleave", entry.handlers.styleIds, entry.handlers.leave);
  if (entry.handlers.schoolLabelIds.length > 0) {
    map.off("mouseenter", entry.handlers.schoolLabelIds, entry.handlers.showSchoolHover);
    map.off("mousemove", entry.handlers.schoolLabelIds, entry.handlers.showSchoolHover);
    map.off("mouseleave", entry.handlers.schoolLabelIds, entry.handlers.hoverLeave);
  }
  entry.handlers.dismissHoverPopup();
  entry.handlers = null;
}

function restoreSelectedLayers() {
  for (const entry of selected.values()) {
    try {
      entry.styles = entry.sourceType === "geojson"
        ? mapUtils().installGeoJsonOverlay(map, {
          dataUrl: entry.geojsonUrl,
          metadata: entry.metadata,
          sourceId: entry.sourceId,
          color: entry.color,
          featureFilter: entry.layer.feature_filter,
          pointRadius: entry.layer.point_radius,
          attribution: entry.layer.attribution?.primary?.name,
        })
        : mapUtils().installVectorOverlay(map, protocol, {
          archive: entry.archive,
          tileUrl: entry.tileUrl,
          metadata: entry.metadata,
          sourceId: entry.sourceId,
          color: entry.color,
          featureFilter: entry.layer.feature_filter,
          pointRadius: entry.layer.point_radius,
        });
      applyStateFilter(entry, selectedStateName);
      attachFeatureInteractions(entry);
    } catch (error) {
      setStatus(`Could not restore ${layerName(entry.layer)}: ${error.message}`, true);
    }
  }
  orderIndiaMaskLayers();
}

function updateSatelliteToggle() {
  satelliteToggleButton.setAttribute("aria-pressed", String(satelliteViewActive));
  satelliteToggleButton.title = `Satellite view ${satelliteViewActive ? "on" : "off"}`;
}

function toggleSatelliteView() {
  if (!mapReady) return;
  const enabled = !satelliteViewActive;
  pendingStyleCamera = {
    center: map.getCenter(),
    zoom: map.getZoom(),
    bearing: map.getBearing(),
    pitch: map.getPitch(),
  };
  for (const entry of selected.values()) detachFeatureInteractions(entry);

  try {
    map.setStyle(enabled ? mapUtils().satelliteMapStyle(map.getStyle()) : mapUtils().mapStyle, { diff: false });
    satelliteViewActive = enabled;
    updateSatelliteToggle();
    mapBasemapCredit.textContent = enabled
      ? "MapLibre · Satellite imagery: Esri, Vantor, Earthstar Geographics, and the GIS User Community · Labels: OpenFreeMap / OpenMapTiles · © OpenStreetMap contributors · India boundary: LGD via BharatAtlas (CC0 / CC BY 4.0) · © Layer data providers"
      : "MapLibre · OpenFreeMap © OpenMapTiles · © OpenStreetMap contributors · India boundary: LGD via BharatAtlas (CC0 / CC BY 4.0) · © Layer data providers";
    mapAttributionLabel.textContent = enabled ? "© Esri" : "© OpenStreetMap";
    setStatus(`Satellite view ${enabled ? "on" : "off"}.`);
  } catch (error) {
    pendingStyleCamera = null;
    for (const entry of selected.values()) attachFeatureInteractions(entry);
    setStatus(`Could not change map style: ${error.message}`, true);
  }
}

function removeLayer(layerId) {
  const entry = selected.get(layerId);
  if (!entry) return;
  detachFeatureInteractions(entry);
  if (entry.sourceType === "geojson") {
    mapUtils().uninstallGeoJsonOverlay(map, entry);
  } else {
    mapUtils().uninstallVectorOverlay(map, protocol, entry);
  }
  selected.delete(layerId);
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
  const tileUrl = layer.map_url || layer.downloads?.pmtiles?.url;
  const geojsonUrl = layer.downloads?.geojson?.url;
  const sourceType = tileUrl ? "vector" : geojsonUrl ? "geojson" : "";
  if (!sourceType) return;

  const currentGeneration = generation;
  pending.add(layer.id);
  renderAvailable();
  setStatus(`Loading ${layerName(layer)} map data…`);
  let archive;
  let metadata;
  let sourceId;
  let styles;
  try {
    if (sourceType === "vector") {
      archive = new window.pmtiles.PMTiles(tileUrl);
      metadata = await archive.getMetadata();
    } else {
      metadata = {
        bounds: layer.bounds,
        vector_layers: [{ id: layer.id, fields: layer.fields ?? {} }],
      };
    }
    if (currentGeneration !== generation) return;
    if (!Array.isArray(metadata.vector_layers) || metadata.vector_layers.length === 0) {
      throw new Error("This map source has no feature layers.");
    }

    const slug = layer.id.replace(/[^a-zA-Z0-9_-]/g, "-");
    sourceId = `atlas-${slug}-${currentGeneration}-${colorIndex}`;
    const color = LAYER_COLORS[colorIndex % LAYER_COLORS.length];
    const overlayOptions = {
      metadata,
      sourceId,
      color,
      fillOpacity: layer.category === "boundaries" ? 0.02 : undefined,
      outlinePolygons: layer.category === "boundaries",
      featureFilter: layer.feature_filter,
      pointRadius: layer.point_radius,
    };
    styles = sourceType === "geojson"
      ? mapUtils().installGeoJsonOverlay(map, {
        ...overlayOptions,
        dataUrl: geojsonUrl,
        attribution: layer.attribution?.primary?.name,
      })
      : mapUtils().installVectorOverlay(map, protocol, {
        ...overlayOptions,
        archive,
        tileUrl,
      });
    orderIndiaMaskLayers();
    const entry = {
      layer,
      sourceType,
      archive,
      tileUrl,
      geojsonUrl,
      metadata,
      sourceId,
      styles,
      color,
      bounds: mapUtils().layerBounds(metadata),
      selectedStateName: layer.id === STATE_LAYER_ID ? selectedStateName : "",
      visible: true,
      enabledSublayers: new Set(metadata.vector_layers.map((sublayer) => sublayer.id)),
    };
    selected.set(layer.id, entry);
    applyStateFilter(entry);
    colorIndex += 1;
    attachFeatureInteractions(entry);
    if (entry.selectedStateName) {
      await focusStateBoundary(entry, entry.selectedStateName);
    } else {
      const hasFeaturesHere = await mapUtils().renderedFeaturesInView(
        map,
        entry.sourceId,
        entry.styles.map((style) => style.id),
        () => selected.get(layer.id) === entry,
      );
      if (selected.get(layer.id) !== entry) return;
      const sublayers = `${metadata.vector_layers.length} sublayer${metadata.vector_layers.length === 1 ? "" : "s"} enabled.`;
      if (hasFeaturesHere === false) {
        if (selectedStateName && selected.has(STATE_LAYER_ID)) {
          await focusStateBoundary(selected.get(STATE_LAYER_ID), selectedStateName);
        } else if (fitToLayer(entry)) {
          setStatus(`No ${layerName(layer)} features in this view; showing its extent. ${sublayers}`);
        } else {
          setStatus(`No ${layerName(layer)} features in this view, and its extent is unavailable; keeping the current view. ${sublayers}`);
        }
      } else {
        setStatus(`${layerName(layer)} added. ${sublayers}`);
      }
    }
  } catch (error) {
    if (sourceId && styles) {
      if (sourceType === "geojson") {
        mapUtils().uninstallGeoJsonOverlay(map, { sourceId, styles });
      } else {
        mapUtils().uninstallVectorOverlay(map, protocol, { archive, sourceId, styles });
      }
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
  const exclusionsResponse = await fetch("./data/excluded-layer-ids.json", {
    cache: "no-cache",
    signal: AbortSignal.timeout(10_000),
  });
  if (!exclusionsResponse.ok) {
    throw new Error(`The excluded-layer list request failed (${exclusionsResponse.status}).`);
  }
  const excludedIds = await exclusionsResponse.json();
  if (!Array.isArray(excludedIds)
    || excludedIds.some((id) => typeof id !== "string" || !id.trim())
    || new Set(excludedIds).size !== excludedIds.length) {
    throw new Error("The excluded-layer list is invalid.");
  }
  const excluded = new Set(excludedIds);
  const supplementalResponse = await fetch("./data/supplemental-layers.json", {
    cache: "no-cache",
    signal: AbortSignal.timeout(10_000),
  });
  if (!supplementalResponse.ok) {
    throw new Error(`The supplemental-layer list request failed (${supplementalResponse.status}).`);
  }
  const supplementalLayers = await supplementalResponse.json();
  const { mergeCatalogLayers } = await import("./catalog-utils.mjs");
  return mergeCatalogLayers(layers, supplementalLayers, excluded);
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
    const previousView = selectedIds.length > 0 && mapReady
      ? { center: map.getCenter(), zoom: map.getZoom() }
      : null;

    if (reloadSelected) clearSelectedLayers();
    catalogLayers = latestLayers;
    renderAvailable();

    let restored = 0;
    let unavailable = 0;
    const toRestore = selectedIds.map((id) => catalogLayers.find((layer) => layer.id === id));
    unavailable = toRestore.filter((layer) => !layer || !hasMapData(layer)).length;
    await Promise.all(toRestore
      .filter((layer) => layer && hasMapData(layer))
      .map((layer) => addLayer(layer)));
    restored = selectedIds.filter((id) => selected.has(id)).length;
    if (previousView) map.jumpTo(previousView);

    const updatedAt = new Date().toLocaleTimeString();
    if (showStatus) {
      const failures = selectedIds.length - restored;
      setStatus(`Updated ${catalogLayers.length} layers at ${updatedAt}.${failures ? ` ${failures} selected layer(s) could not be restored.` : ""}${unavailable ? ` ${unavailable} no longer have map data.` : ""}`, failures > 0);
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
  selectedStateName = "";
  clearSelectedLayers();
  searchElement.value = "";
  renderAvailable();
  fitToIndia();
  setStatus("Map reset. Pins and notes were kept.");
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
      attributionControl: false,
    });
    map.on("click", (event) => {
      if (!pinPlacementActive) return;
      pinPlacementClick = true;
      showPlaceForm(event.lngLat);
      queueMicrotask(() => { pinPlacementClick = false; });
    });
    map.addControl(new window.maplibregl.NavigationControl(), "top-right");
    map.addControl(mapUtils().createScaleControl(), "bottom-right");

    map.on("style.load", () => {
      mapUtils().hideIndiaCountryLabels(map);
      mapUtils().prioritizeMajorPlaceLabels(map);
      mapUtils().prioritizeLocalPlaceLabels(map);
      indiaBasemapLabelFilters.clear();
      installIndiaMask();
      loadIndiaLabelGeometry()
        .then((geometry) => {
          indiaLabelGeometry = geometry;
          orderIndiaMaskLayers();
        })
        .catch((error) => setStatus(`Could not load India place-label boundary: ${error.message}`, true));
      if (mapReady) {
        restoreSelectedLayers();
        if (pendingStyleCamera) {
          map.jumpTo(pendingStyleCamera);
          pendingStyleCamera = null;
        }
        return;
      }
      mapReady = true;
      refreshButton.disabled = catalogRefreshing;
      addPlaceButton.disabled = false;
      satelliteToggleButton.disabled = false;
      fitToIndia();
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
      if (event.sourceId === SATELLITE_SOURCE) {
        setStatus("Satellite imagery could not be loaded. Turn satellite view off to return to the street map.", true);
      } else if (event.sourceId === INDIA_MASK_SOURCE) {
        setStatus("The India-only boundary mask could not be loaded.", true);
      } else if (event.sourceId && [...selected.values()].some((entry) => entry.sourceId === event.sourceId)) {
        setStatus(`Map layer data could not be loaded: ${event.error?.message || "request failed"}`, true);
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
  } catch (error) {
    mapElement.hidden = true;
    setStatus(`Could not initialize the map: ${error.message}`, true);
  }
}

searchElement.addEventListener("input", renderAvailable);
updateSidebarSize();
availablePanel.addEventListener("toggle", updateSidebarSize);
document.querySelector("#reset-map").addEventListener("click", resetMap);
satelliteToggleButton.addEventListener("click", toggleSatelliteView);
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

loadSavedPlaces();

fetch("data/catalog.json")
  .then((response) => {
    if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
    return response.json();
  })
  .then((catalog) => {
    if (!Array.isArray(catalog.layers)) throw new Error("Catalog file has no layers list.");
    catalogLayers = catalog.layers;
    renderAvailable();
    initializeMap();
    refreshCatalog({ reloadSelected: true, showStatus: false });
  })
  .catch((error) => {
    catalogStatus.textContent = `Could not load catalog: ${error.message}`;
    catalogStatus.classList.add("error");
    catalogStatus.hidden = false;
    initializeMap();
  });
