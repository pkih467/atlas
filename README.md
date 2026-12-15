# Atlas

A private, India open-geodata catalog for personal use. Search metadata and the read-only MCP bridge for open geospatial layers, with a local catalog snapshot and automatically refreshed upstream metadata.

A searchable metadata catalog for open geospatial layers, with layer details, downloads, a read-only MCP bridge and an automatically refreshed local catalog snapshot. This repository stores metadata only; large GIS datasets stay on upstream storage.

## Run locally

Requirements: Node.js 20 or later.

```bash
npm install
npm run sync
python3 -m http.server 4173
```

Open `http://localhost:4173`. To run the tests:

```bash
npm test
```

## Private browser preview

Create a Codespace on the `main` branch. Its development container installs the dependencies, starts the website, and forwards port 4173 with private visibility. Open the forwarded port link to use Atlas in a browser. The preview is available only while the Codespace is running; start the Codespace again if it has stopped. On iPhone or iPad, open the preview in Safari, tap **Share**, then **Add to Home Screen**.

On iPhone or iPad, open the HTTPS Map Explorer in Safari, tap **Share**, then **Add to Home Screen**. The Atlas icon launches the map in an app-style window. The application shell is cached for offline launch, but basemaps and map tiles still need an internet connection.

The site includes a searchable catalog with facets for published metadata, layer detail and schema pages, and API query examples. Layer detail pages render available PMTiles vector archives on an interactive map. The Map Explorer loads the saved catalog, refreshes the latest catalog on opening, and has a **Refresh catalog** control to update on demand. Refreshing reloads currently selected layers when their tile links change. Add any number of layers, toggle each layer and vector sublayer, inspect feature attributes, zoom from macro to local detail, and reset the map. Use **Pin a place** and click the map to save a named place and notes; saved places are stored in the current browser and remain when the map is reset. MapLibre and PMTiles browser libraries are installed locally; the basemap and vector tiles use HTTPS. If the basemap is unreachable, the selected vector layers still display on a neutral background. Layers without vector archives cannot be added to the map. If the catalog does not provide a field such as geometry type or geographic coverage, Atlas leaves it unknown and does not offer a filter for it.

Search matches layer names, descriptions, categories, sources, geographic coverage, administrative level, tags and published attribute/column names. It includes common aliases such as Bengaluru/Bangalore, PIN code/pincode/postal code/postcode and PHC/Primary Health Centre/Primary Health Center. Catalog facets filter by category, geography, administrative level, source, geometry type and download format.

## Catalog sync

`npm run sync` retrieves every page of the configured public layer catalog, validates the response, and atomically writes `data/catalog.json`. The site uses this metadata snapshot; API queries on layer detail pages go to the live API.

A daily GitHub Actions workflow runs the same sync on its default branch and commits the snapshot only when it changes; it can also be started manually.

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
