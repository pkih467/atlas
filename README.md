# Atlas

A private, India open-geodata catalog for personal use. Search metadata and the read-only MCP bridge for open geospatial layers, with a local catalog snapshot and automatically refreshed upstream metadata.

A searchable metadata catalog for open geospatial layers, with layer details, downloads, a read-only MCP bridge and automatically refreshed metadata snapshots. The Civic Audits page also summarizes public AI Watchdogs India projects, findings and official releases. This repository stores metadata only; large GIS datasets stay on upstream storage.

## Run locally

Requirements: Node.js 20 or later.

```bash
npm install
npm run sync
python3 -m http.server 4173
```

Open `http://localhost:4173` for the map and its searchable layer catalog. Expand a layer name to inspect its metadata, downloads, schema and query tools. To run the tests:

```bash
npm test
```

## Private browser preview

Create a Codespace on the `main` branch. Its development container installs the dependencies, starts the website, and forwards port 4173 with private visibility. Open the forwarded port link to use Atlas in a browser. The preview is available only while the Codespace is running; start the Codespace again if it has stopped. On iPhone or iPad, open the preview in Safari, tap **Share**, then **Add to Home Screen**.

On iPhone or iPad, open the HTTPS Map Explorer in Safari, tap **Share**, then **Add to Home Screen**. The Atlas icon launches the map in an app-style window. The application shell is cached for offline launch, but basemaps and map tiles still need an internet connection.

The map includes an expandable layer catalog organized into the requested administrative and thematic categories. The Layers panel starts collapsed and floats over the map when opened. Expand a category to see its layers; expand a layer name for descriptions, source, licence, attribution, downloads, schema and query details. The **State / Union Territory** category contains the state picker; layers with a published state-name field are filtered to the selected state. Adding a layer preserves the current map view when that layer has visible features; otherwise Atlas shows the selected state's extent or the layer's extent when available. Polygon overlays use transparent fills and boundary strokes so they do not obscure the basemap; line and point layers retain their symbols. School names appear at about the 5 km view and closer; hover over a school point for its village, block, district, state and UDISE code. Atlas opens on a fitted Pan-India view; zoom in to reveal mapped neighbourhood names, villages, towns, POIs and landmarks. Indian place and POI labels are drawn above the India mask so coastal names remain whole, while neighboring countries remain masked. Neighbourhood, village and town labels are prioritized at local zoom; all ground-level identifiers come from OpenFreeMap/OpenMapTiles and OpenStreetMap. Use the plus/minus control to add or remove PMTiles or GeoJSON layers, and the satellite toggle to switch basemaps. The catalog refreshes on opening and can be refreshed on demand. Choose **Pin a place**, then tap or press and hold the map to set a pin; add a name and optional note. Saved places remain in this browser when the map is reset. MapLibre and PMTiles browser libraries are installed locally; basemaps and map tiles need an internet connection.

## Catalog sync

`npm run sync` retrieves every page of the configured public layer catalog, validates the response, removes the layer IDs listed in `data/excluded-layer-ids.json`, adds valid entries from `data/supplemental-layers.json`, and atomically writes `data/catalog.json`. The map applies the same exclusions and supplemental entries after refreshing from the live catalog. `npm run sync:aiwatchdogs` fetches the AI Watchdogs public Markdown summary, projects, findings and releases, validates their published structure, and atomically writes `data/aiwatchdogs.json`. The Civic Audits page reads this local snapshot and links back to the source records.

The State Highways layer reads the NIC Roads PMTiles archive in bounded byte ranges through `/api/nic-roads`; keep Vercel Authentication enabled on this project and do not raise the proxy's 8 MiB range limit without reviewing usage. The All India Police Station layer reads its 2019 GeoJSON directly from the upstream repository; its dataset metadata lists the licence as unspecified, so do not assume permission to redistribute it.

GitHub Actions refreshes the BharatAtlas catalog daily. A separate workflow refreshes AI Watchdogs at 18:00 IST and opens or updates a pull request only when its snapshot changes; it can also be started manually. These syncs do not import underlying reports or create map geometry.

## Read-only MCP bridge

Install dependencies, then run `npm run start:mcp`. Add the server to an MCP client using the absolute path to `mcp/server.mjs`:

```json
{
  "mcpServers": {
    "atlas": {
      "command": "node",
      "args": ["/absolute/path/to/atlas/mcp/server.mjs"]
    }
  }
}
```

The server provides `list_layers`, `get_layer_detail`, `get_layer_schema`, `query_layer`, `locate` and `nearby`. It exposes no upload, submission or feedback tools. Check the source layer's licence and attribution before reusing data. Inspect schema before filtering or grouping because column names vary by data source. `lat` and `lng` are WGS84 decimal degrees. Nearby results may be approximate for lines and polygons; use the API response metadata to assess them.

Example questions to ask an MCP client:

- “Find health facilities in Bihar”
- “Show districts in Karnataka”

## Source and data terms

The catalog and read-only API are configured for this installation. API endpoint details are in [docs.html](docs.html). Each layer retains its source licence and attribution; follow those terms when using or redistributing data. Saved places and notes stay in browser storage and are not uploaded or synced.
