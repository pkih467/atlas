# Atlas

A searchable metadata catalog for BharatAtlas layers, with layer details, downloads, a read-only MCP bridge and an automatically refreshed local catalog snapshot. This repository stores metadata only; large GIS datasets stay on BharatAtlas storage.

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

On iPhone or iPad, open the HTTPS Map Explorer in Safari, tap **Share**, then **Add to Home Screen**. The Atlas icon launches the map in an app-style window. The application shell is cached for offline launch, but basemaps and BharatAtlas map tiles still need an internet connection.

The site includes a searchable catalog with facets for metadata published by the upstream catalog, layer detail and schema pages, and API query examples. Layer detail pages render available PMTiles vector archives on an interactive map. The Map Explorer loads the saved catalog, refreshes the latest catalog from BharatAtlas on opening, and has a **Refresh BharatAtlas data** control to update on demand. Refreshing reloads currently selected layers when their upstream tile links change. Add any number of layers, toggle each layer and vector sublayer, inspect feature attributes, zoom from macro to local detail, and reset the map. Use **Pin a place** and click the map to save a named place and notes; saved places are stored in the current browser and remain when the map is reset. MapLibre and PMTiles browser libraries are installed locally; the OpenFreeMap basemap and BharatAtlas vector tiles use HTTPS. If the basemap is unreachable, the selected vector layers still display on a neutral background. Layers without vector archives cannot be added to the map. If the upstream catalog does not provide a field such as geometry type or geographic coverage, Atlas leaves it unknown and does not offer a filter for it.

## Catalog sync

`npm run sync` retrieves every page of the public BharatAtlas layer catalog, validates the response, and atomically writes `data/catalog.json`. The site uses this metadata snapshot; API queries on layer detail pages go to the live API.

Set `BHARATLAS_CATALOG_URL` to override the source endpoint. A daily GitHub Actions workflow runs the same sync on its default branch and commits the snapshot only when it changes; it can also be started manually.

## Read-only MCP bridge

Install dependencies, then run `npm run start:mcp`. Add the server to an MCP client using the absolute path to `mcp/server.mjs`:

```json
{
  "mcpServers": {
    "atlas": {
      "command": "node",
      "args": ["/absolute/path/to/atlas/mcp/server.mjs"],
      "env": {
        "BHARATLAS_API": "https://bharatlas.com/api/v1"
      }
    }
  }
}
```

The server provides `list_layers`, `get_layer_detail`, `get_layer_schema`, `query_layer`, `locate` and `nearby`. It exposes no upload, submission or feedback tools. Check the source layer's licence and attribution before reusing data. Inspect schema before filtering or grouping because column names vary by data source. `lat` and `lng` are WGS84 decimal degrees. Nearby results may be approximate for lines and polygons; use the API response metadata to assess them.

Example questions to ask an MCP client:

- “Find health facilities in Bihar”
- “Show districts in Karnataka”

## Source and data terms

The upstream catalog and read-only API are at [bharatlas.com](https://bharatlas.com). The API documentation and OpenAPI specification are linked from [docs.html](docs.html). Each layer retains its source licence and attribution; follow those terms when using or redistributing data. No user accounts, submissions or persistent user data are implemented.
