const API_ROOT = "https://bharatlas.com/api/v1";
const layerId = new URLSearchParams(location.search).get("id");
const status = document.querySelector("#layer-status");
const content = document.querySelector("#layer-content");
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
})[character]);
const pretty = (value) => String(value ?? "")
  .replaceAll("_", " ")
  .replaceAll("-", " ")
  .replace(/\b\w/g, (letter) => letter.toUpperCase());
const safeUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
};

async function getApi(path, parameters = {}) {
  const url = new URL(path, `${API_ROOT}/`);
  for (const [key, value] of Object.entries(parameters)) {
    if (value !== "") url.searchParams.set(key, value);
  }
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`The source API returned ${response.status}: ${body.slice(0, 500)}`);
  }
  return response.json();
}

function renderMetadata(layer) {
  const primary = layer.attribution?.primary;
  const publisher = layer.attribution?.publisher;
  const sourceRepository = layer.attribution?.source;
  const metadata = [
    ["Layer ID", layer.id],
    ["Category", pretty(layer.category)],
    ["Administrative level", layer.level || "Unknown"],
    ["Realm", layer.realm || "Unknown"],
    ["Source", layer.source || "Unknown"],
    ["Rows", Number.isFinite(layer.rows) ? layer.rows.toLocaleString() : "Unknown"],
    ["Licence", layer.licence || "Unknown"],
    ["Licence notice", layer.licence_notice || (layer.non_commercial ? "Non-commercial use only" : "None provided")],
    ["Primary attribution", primary?.name || "Unknown"],
    ["Publisher", publisher?.name || "Unknown"],
    ["Geometry", layer.geometry_type || layer.geometryType || "Not provided by source"],
    ["Coverage", layer.coverage || "Not provided by source"],
  ];
  if (sourceRepository) metadata.push(["Source repository", sourceRepository.name]);
  document.querySelector("#layer-meta").innerHTML = metadata.map(([label, value]) =>
    `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("");

  const links = [
    ["Primary source", safeUrl(primary?.url)],
    ["Publisher", safeUrl(publisher?.url)],
    ["Source repository", safeUrl(sourceRepository?.url)],
  ].filter(([, url]) => url);
  const attribution = document.createElement("p");
  attribution.className = "inline-status";
  attribution.innerHTML = links.map(([label, url]) =>
    `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(label)}</a>`).join(" · ");
  document.querySelector("#layer-meta").after(attribution);

  const downloads = Object.entries(layer.downloads ?? {})
    .map(([format, download]) => [format, safeUrl(download?.url)])
    .filter(([, url]) => url);
  document.querySelector("#layer-downloads").innerHTML = downloads.map(([format, download]) =>
    `<a href="${escapeHtml(download)}" target="_blank" rel="noopener noreferrer">${escapeHtml(format.toUpperCase())}</a>`).join("");
  document.querySelector("#download-empty").hidden = downloads.length > 0;
}

async function loadSchema(layer) {
  const schemaStatus = document.querySelector("#schema-status");
  const table = document.querySelector("#schema-table");
  schemaStatus.textContent = "Loading schema…";
  schemaStatus.classList.remove("error");
  table.replaceChildren();
  try {
    let columns;
    let rowCount;
    if (layer.query_supported === false) {
      let fields = layer.fields;
      if (!fields && layer.downloads?.pmtiles?.url) {
        if (!window.pmtiles) throw new Error("The PMTiles library could not be loaded.");
        const archive = new window.pmtiles.PMTiles(layer.map_url || layer.downloads.pmtiles.url);
        const metadata = await archive.getMetadata();
        fields = Object.assign({}, ...metadata.vector_layers.map((vectorLayer) => vectorLayer.fields ?? {}));
      }
      columns = Object.entries(fields ?? {}).map(([name, type]) => ({ name, type }));
      if (columns.length === 0) throw new Error("The supplemental layer does not include field metadata.");
      rowCount = layer.rows;
    } else {
      const response = await getApi(`layers/${encodeURIComponent(layer.id)}/schema`);
      columns = response.data?.columns;
      rowCount = response.data.row_count;
    }
    if (!Array.isArray(columns)) throw new Error("The API response did not contain a columns list.");
    table.innerHTML = `<table><thead><tr><th>Column</th><th>Type</th><th>Values</th></tr></thead><tbody>${columns.map((column) =>
      `<tr><td>${escapeHtml(column.name)}</td><td>${escapeHtml(column.type)}</td><td>${escapeHtml((column.distinct_values ?? []).join(", ") || (column.distinct_count ?? ""))}</td></tr>`).join("")}</tbody></table>`;
    schemaStatus.textContent = Number.isFinite(rowCount)
      ? `${columns.length} columns · ${rowCount.toLocaleString()} rows`
      : `${columns.length} columns`;
  } catch (error) {
    schemaStatus.textContent = error.message;
    schemaStatus.classList.add("error");
  }
}

async function runQuery(layer, form) {
  const queryStatus = document.querySelector("#query-status");
  const output = document.querySelector("#query-result");
  if (layer.query_supported === false) {
    queryStatus.textContent = "This source does not publish an Atlas query endpoint.";
    return;
  }
  queryStatus.textContent = "Running query…";
  queryStatus.classList.remove("error");
  output.hidden = true;
  const parameters = Object.fromEntries(new FormData(form));
  try {
    const response = await getApi(`layers/${encodeURIComponent(layer.id)}/query`, parameters);
    output.textContent = JSON.stringify(response, null, 2);
    output.hidden = false;
    queryStatus.textContent = "Query complete.";
  } catch (error) {
    queryStatus.textContent = error.message;
    queryStatus.classList.add("error");
  }
}

if (!layerId) {
  status.textContent = "No layer ID was provided.";
  status.classList.add("error");
} else {
  fetch("data/catalog.json")
    .then((response) => {
      if (!response.ok) throw new Error(`Catalog request failed (${response.status}).`);
      return response.json();
    })
    .then((catalog) => {
      const layer = catalog.layers.find((item) => item.id === layerId);
      if (!layer) throw new Error(`Layer "${layerId}" was not found in the local catalog snapshot.`);
      const name = layer.id === "gs_highways"
        ? "NHAI Highways"
        : layer.name || layer.level_meta?.label || pretty(layer.id);
      document.title = `${name} — Atlas`;
      document.querySelector("#layer-title").textContent = name;
      document.querySelector("#layer-category").textContent = pretty(layer.category);
      document.querySelector("#layer-description").textContent = layer.notes || layer.description || "Description not available.";
      document.querySelector("#open-map-explorer").href = `index.html?layer=${encodeURIComponent(layer.id)}`;
      renderMetadata(layer);
      window.initializeAtlasMap(layer);
      document.querySelector("#load-schema").addEventListener("click", () => loadSchema(layer));
      const queryForm = document.querySelector("#query-form");
      if (layer.query_supported === false) {
        queryForm.hidden = true;
        document.querySelector("#query-status").textContent = "This source does not publish an Atlas query endpoint.";
      } else {
        queryForm.addEventListener("submit", (event) => {
          event.preventDefault();
          runQuery(layer, event.currentTarget);
        });
      }
      content.hidden = false;
      status.textContent = "";
      status.hidden = true;
    })
    .catch((error) => {
      status.textContent = error.message;
      status.classList.add("error");
    });
}
