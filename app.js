const catalogElement = document.querySelector("#catalog");

if (catalogElement) {
  const searchInput = document.querySelector("#search");
  const filterContainer = document.querySelector("#filters");
  const resultsHeading = document.querySelector("#results-heading");
  const resultCount = document.querySelector("#result-count");
  const emptyState = document.querySelector("#empty-state");
  const status = document.querySelector("#catalog-status");

  const aliases = [
    ["bengaluru", "bangalore"],
    ["pin code", "pincode", "postal code", "postcode"],
    ["phc", "primary health centre", "primary health center"],
  ];

  const attributeNames = (layer) => [
    ...(Array.isArray(layer.attributes) ? layer.attributes : []),
    ...(Array.isArray(layer.fields) ? layer.fields : []),
    ...(Array.isArray(layer.columns) ? layer.columns : []),
    ...(layer.schema ? Object.keys(layer.schema) : []),
  ].flatMap((field) => typeof field === "string"
    ? [field]
    : [field.name, field.id, field.label, field.description]);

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

  const facets = [
    ["category", "Theme"],
    ["realm", "Geography"],
    ["level", "Administrative level"],
    ["source", "Source"],
    ["geometry_type", "Geometry"],
    ["download", "Download format"],
  ];

  const facetValue = (layer, facet) => {
    if (facet === "download") return Object.keys(layer.downloads ?? {});
    if (facet === "geometry_type") return layer.geometry_type ?? layer.geometryType ?? [];
    if (facet === "realm") return layer.coverage || layer.realm || [];
    return layer[facet] ?? [];
  };

  const asValues = (value) => Array.isArray(value) ? value : value == null ? [] : [value];

  const buildFilters = (layers) => {
    filterContainer.replaceChildren();
    const selects = new Map();

    for (const [facet, label] of facets) {
      const options = [...new Set(layers.flatMap((layer) => asValues(facetValue(layer, facet)))
        .filter((value) => typeof value === "string" && value.trim())
        .map((value) => value.trim()))].sort((a, b) => a.localeCompare(b));
      if (!options.length) continue;

      const wrapper = document.createElement("label");
      wrapper.className = "filter-control";
      wrapper.append(document.createTextNode(label));

      const select = document.createElement("select");
      select.dataset.facet = facet;
      select.setAttribute("aria-label", label);
      select.innerHTML = `<option value="">All</option>${options.map((option) =>
        `<option value="${escapeHtml(option)}">${escapeHtml(pretty(option))}</option>`).join("")}`;
      wrapper.append(select);
      filterContainer.append(wrapper);
      selects.set(facet, select);
    }

    return selects;
  };

  const searchMatches = (layer, query) => {
    if (!query) return true;
    const text = [
      layer.id,
      layer.name,
      layer.source,
      layer.category,
      layer.realm,
      layer.level,
      layer.coverage,
      layer.notes,
      layer.description,
      ...(layer.tags ?? []),
      ...attributeNames(layer),
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    const aliasGroup = aliases.find((group) => group.some((alias) => query.includes(alias)));
    const matchedAlias = !aliasGroup || aliasGroup.some((alias) => text.includes(alias));
    const remaining = aliasGroup
      ? aliases.find((group) => group === aliasGroup).reduce((value, alias) => value.replace(alias, " "), query).trim()
      : query;
    const terms = remaining.split(/\s+/).filter((term) => !["in", "the", "and", "of", "for"].includes(term));
    return matchedAlias && terms.every((term) => text.includes(term));
  };

  const render = (layers, selects) => {
    const query = searchInput.value.trim().toLocaleLowerCase();
    const filtered = layers.filter((layer) => {
      if (!searchMatches(layer, query)) return false;
      for (const [facet, select] of selects) {
        const selected = select.value;
        if (selected && !asValues(facetValue(layer, facet)).includes(selected)) return false;
      }
      return true;
    });

    catalogElement.innerHTML = filtered.map((layer) => {
      const name = layer.name || pretty(layer.id);
      const summary = layer.notes || layer.description || "Description not available.";
      const formats = Object.keys(layer.downloads ?? {});
      return `<a class="card" href="view.html?id=${encodeURIComponent(layer.id)}">
        <div class="card-top">
          <span class="category">${escapeHtml(pretty(layer.category))}</span>
          <span class="count">${Number.isFinite(layer.rows) ? `${layer.rows.toLocaleString()} rows` : "Count unknown"}</span>
        </div>
        <h3>${escapeHtml(name)}</h3>
        <p>${escapeHtml(summary)}</p>
        <div class="card-meta"><span>${escapeHtml(layer.source || "Source unknown")}</span><span>${formats.map(escapeHtml).join(" · ") || "No downloads listed"}</span></div>
      </a>`;
    }).join("");

    resultsHeading.textContent = "Layers";
    resultCount.textContent = `${filtered.length.toLocaleString()} of ${layers.length.toLocaleString()}`;
    emptyState.hidden = filtered.length !== 0;
  };

  fetch("data/catalog.json")
    .then((response) => {
      if (!response.ok) throw new Error(`Catalog request failed (${response.status})`);
      return response.json();
    })
    .then((catalog) => {
      if (!Array.isArray(catalog.layers)) throw new Error("Catalog file has no layers list.");
      const layers = catalog.layers;
      const selects = buildFilters(layers);
      searchInput.addEventListener("input", () => render(layers, selects));
      filterContainer.addEventListener("change", () => render(layers, selects));
      status.textContent = `${layers.length.toLocaleString()} metadata records · refreshed with npm run sync`;
      render(layers, selects);
    })
    .catch((error) => {
      status.textContent = `Unable to load the catalog: ${error.message}`;
      status.classList.add("error");
    });
}
