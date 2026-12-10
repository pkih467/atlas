# atlas

A private, static implementation of an India open-geodata catalog and MCP setup page inspired by [bharatlas.com](https://bharatlas.com).

## Run

Open `index.html` directly, or serve it locally:

```bash
python3 -m http.server 4173
```

Then visit `http://localhost:4173`.

## Pages

- `/index.html` — searchable layer catalog
- `/view.html?id=<layer-id>` — layer detail and map placeholder
- `/preview.html` — in-browser GeoJSON/KML/GPX upload preview
- `/docs.html` — REST API and MCP documentation
- `/mcp.html` — MCP installation guide
- `/submit.html` — community submission form
- `/about.html` `/privacy.html` `/terms.html`

## Stack

Vanilla HTML, CSS and JavaScript. No build step or API key is required.
