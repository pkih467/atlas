import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { pathToFileURL } from "node:url";
import { z } from "zod";

export const DEFAULT_API = "https://bharatlas.com/api/v1";

export function createApiClient({
  baseUrl = process.env.BHARATLAS_API || DEFAULT_API,
  fetchImpl = fetch,
} = {}) {
  const base = new URL(`${baseUrl.replace(/\/+$/, "")}/`);

  return async function get(path, parameters = {}) {
    const url = new URL(path.replace(/^\/+/, ""), base);
    for (const [key, value] of Object.entries(parameters)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }

    let response;
    try {
      response = await fetchImpl(url, {
        headers: {
          accept: "application/json",
          "user-agent": "atlas-mcp-bridge/1.0",
        },
        signal: AbortSignal.timeout(30_000),
      });
    } catch (error) {
      throw new Error(`BharatAtlas API request failed: ${error.message}`, { cause: error });
    }

    if (!response.ok) {
      const body = await response.text();
      const retryAfter = response.headers.get("retry-after");
      const retryMessage = retryAfter ? ` Retry after ${retryAfter} seconds.` : "";
      throw new Error(`BharatAtlas API returned ${response.status}: ${body.slice(0, 1000)}.${retryMessage}`);
    }

    try {
      return await response.json();
    } catch (error) {
      throw new Error("BharatAtlas API returned invalid JSON.", { cause: error });
    }
  };
}

function result(data) {
  return { content: [{ type: "text", text: JSON.stringify(data) }] };
}

function tool(handler) {
  return async (input) => {
    try {
      return result(await handler(input));
    } catch (error) {
      return {
        isError: true,
        content: [{ type: "text", text: error.message }],
      };
    }
  };
}

export function registerTools(server, get) {
  server.registerTool("list_layers", {
    description: "Search and filter the BharatAtlas layer catalog. Use this to discover layer IDs; descriptions and results never invent unavailable schema or coverage.",
    inputSchema: {
      q: z.string().optional(),
      category: z.string().optional(),
      level: z.string().optional(),
      source: z.string().optional(),
      realm: z.enum(["below", "ground", "air"]).optional(),
      limit: z.number().int().min(1).max(500).optional(),
      offset: z.number().int().min(0).optional(),
    },
  }, tool((input) => get("layers", input)));

  server.registerTool("get_layer_detail", {
    description: "Get a layer's description, source attribution, licence, row count and available download links.",
    inputSchema: { layer_id: z.string().min(1) },
  }, tool(({ layer_id }) => get(`layers/${encodeURIComponent(layer_id)}`)));

  server.registerTool("get_layer_schema", {
    description: "Inspect column names, data types and available values before filtering or grouping a layer.",
    inputSchema: { layer_id: z.string().min(1) },
  }, tool(({ layer_id }) => get(`layers/${encodeURIComponent(layer_id)}/schema`)));

  server.registerTool("query_layer", {
    description: "Read rows from a layer using exact filters. Inspect get_layer_schema first to use the source's actual column names.",
    inputSchema: {
      layer_id: z.string().min(1),
      where: z.string().optional(),
      select: z.string().optional(),
      group_by: z.string().optional(),
      sum: z.string().optional(),
      limit: z.number().int().min(1).max(1000).optional(),
      include_centroid: z.boolean().optional(),
    },
  }, tool(({ layer_id, ...parameters }) => get(
    `layers/${encodeURIComponent(layer_id)}/query`,
    parameters,
  )));

  server.registerTool("locate", {
    description: "Find the administrative boundaries and geographic layers containing a WGS84 point. Latitude is -90 to 90; longitude is -180 to 180.",
    inputSchema: {
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      layers: z.string().optional(),
    },
  }, tool(({ lat, lng, layers }) => get("locate", { lat, lng, layers })));

  server.registerTool("nearby", {
    description: "Find nearby layer features around a WGS84 point. Results for lines or polygons can be approximate; read the API response's approximation fields.",
    inputSchema: {
      layer: z.string().min(1),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      radius_km: z.number().min(1).max(200).optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
  }, tool(({ layer, ...parameters }) => get("nearby", { layer, ...parameters })));
}

export async function main() {
  const server = new McpServer({
    name: "atlas-readonly",
    version: "1.0.0",
  }, {
    instructions: "Read-only access to BharatAtlas open geospatial metadata and API queries. Inspect a layer's schema before filtering or grouping; field names vary by source. Check each layer's licence and attribution before sharing or reusing its data. Latitude and longitude are WGS84 decimal degrees. Nearby results for lines and polygons may be approximate. No upload, submission or write tools are available.",
  });
  registerTools(server, createApiClient());
  await server.connect(new StdioServerTransport());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`Atlas MCP server failed: ${error.message}`);
    process.exitCode = 1;
  });
}
