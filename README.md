# Atlas

Personal BharatAtlas catalog and search companion with a read-only MCP bridge. The bridge exposes no contribution or upload tools. This static repository contains a metadata snapshot, not bulk GIS datasets.

## Local use

Serve the static site with `python3 -m http.server 4173`, then open `http://localhost:4173`. Install Node.js 20+ and run `npm install`, `npm test`. Run `npm run sync` to fetch the latest upstream catalog and regenerate the searchable index.

## Upstream sync

The scheduled workflow in `.github/workflows/sync-catalog.yml` polls the public upstream catalog daily, validates it, and commits changed catalog metadata to its current branch. It can also be started manually in GitHub Actions. Large GIS files remain on upstream storage. Some upstream catalog versions omit field schema, state coverage, or geometry type; these values remain unknown rather than being invented. Set `BHARATLAS_CATALOG_URL` to override the source.

## Search and MCP

Search metadata includes layer ID/name/description/category/source/administrative level, upstream field names where available, tags, geometry type, coverage, and download formats. Aliases cover Bengaluru/Bangalore, PIN/postal code, and PHC/primary health centre. The catalog UI supports category, geography, administrative level, source, geometry type, and download availability filters.

MCP client config (use the absolute path to the checked-out file):

```json
{"mcpServers":{"atlas":{"command":"node","args":["/absolute/path/to/atlas/mcp/server.mjs"],"env":{"BHARATLAS_API":"https://bharatlas.com/api/v1"}}}}
```

The bridge forwards read requests to BharatAtlas. Inspect schema before filtering or grouping; field names vary by data source. `lat` is WGS84 latitude in decimal degrees, and `lng` is WGS84 longitude. `nearby` is a point-centred upstream radius request and may rely on sampling, so it is not guaranteed exact distance to point, line, or polygon boundaries. Example searches covered in tests: “Find health facilities in Bihar” and “Show districts in Karnataka.”

## Privacy and data terms

No user accounts, submissions, or persistent user data are implemented. Repository visibility is managed in GitHub settings. Upstream layers have their own licenses and attribution terms; follow those terms when using or redistributing data.
