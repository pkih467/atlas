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
      throw new Error(`Source API request failed: ${error.message}`, { cause: error });
    }

    if (!response.ok) {
      const body = await response.text();
      const retryAfter = response.headers.get("retry-after");
      const retryMessage = retryAfter ? ` Retry after ${retryAfter} seconds.` : "";
      throw new Error(`Source API returned ${response.status}: ${body.slice(0, 1000)}.${retryMessage}`);
    }

    try {
      return await response.json();
    } catch (error) {
      throw new Error("Source API returned invalid JSON.", { cause: error });
    }
  };
}

export function extractColumnNames(schema) {
  const raw = schema?.data?.columns ?? schema?.columns ?? [];
  return raw
    .map((column) => typeof column === "string" ? column : column?.name ?? column?.id)
    .filter((name) => typeof name === "string" && name.trim());
}

const normalizeFieldName = (value) => String(value ?? "")
  .toLocaleLowerCase()
  .replace(/[^a-z0-9]/g, "");

export function resolveColumnName(requestedName, schema) {
  const columns = extractColumnNames(schema);
  const normalized = normalizeFieldName(requestedName);
  if (!normalized) return null;

  const exact = columns.find((column) => normalizeFieldName(column) === normalized);
  if (exact) return exact;

  const aliasMap = {
    state: ["stname", "state_name", "state", "statename"],
    statename: ["stname", "state_name", "state", "statename"],
    district: ["dtname", "district_name", "district", "distname"],
    districtname: ["dtname", "district_name", "district", "distname"],
    name: ["name", "title", "facility_name", "district_name", "place_name"],
  };
  const aliases = aliasMap[normalized] ?? [requestedName];
  return columns.find((column) => aliases.some((alias) =>
    normalizeFieldName(column) === normalizeFieldName(alias))) ?? null;
}

export function resolveQueryFields(schema, parameters) {
  const matchedFields = {};
  const resolved = { ...parameters };
  for (const key of ["select", "group_by", "sum", "where"]) {
    if (typeof resolved[key] !== "string" || !resolved[key]) continue;
    if (key === "where") {
      resolved[key] = resolved[key].replace(
        /([A-Za-z][A-Za-z0-9 _.-]*)\s*(=|!=|>=|<=|>|<)/g,
        (expression, field, operator) => {
          const actual = resolveColumnName(field.trim(), schema);
          if (actual) matchedFields[field.trim()] = actual;
          return actual ? `${actual}${operator}` : expression;
        },
      );
    } else {
      resolved[key] = resolved[key].split(",").map((field) => field.trim()).filter(Boolean).map((field) => {
        const actual = resolveColumnName(field, schema);
        if (actual) matchedFields[field] = actual;
        return actual ?? field;
      }).join(",");
    }
  }
  return { resolved, matchedFields };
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
    description: "Search and filter the layer catalog. Use this to discover layer IDs; descriptions and results never invent unavailable schema or coverage.",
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
      filter_field: z.string().optional(),
      filter_value: z.string().optional(),
      fields: z.record(z.string(), z.string()).optional(),
    },
  }, tool(async ({ layer_id, filter_field, filter_value, fields, ...parameters }) => {
    const schema = await get(`layers/${encodeURIComponent(layer_id)}/schema`);
    const directMatchedFields = {};
    if (filter_field && filter_value !== undefined) {
      const actualField = resolveColumnName(filter_field, schema);
      if (!actualField) throw new Error(`Field "${filter_field}" was not found in the layer schema.`);
      directMatchedFields[filter_field] = actualField;
      parameters.where = parameters.where
        ? `${parameters.where} AND ${actualField}=${filter_value}`
        : `${actualField}=${filter_value}`;
    }
    if (fields) {
      const clauses = [];
      for (const [field, value] of Object.entries(fields)) {
        const actualField = resolveColumnName(field, schema);
        if (!actualField) throw new Error(`Field "${field}" was not found in the layer schema.`);
        directMatchedFields[field] = actualField;
        clauses.push(`${actualField}=${value}`);
      }
      parameters.where = parameters.where
        ? `${parameters.where} AND ${clauses.join(" AND ")}`
        : clauses.join(" AND ");
    }
    const { resolved, matchedFields } = resolveQueryFields(schema, parameters);
    const fieldMatches = { ...directMatchedFields, ...matchedFields };
    const upstream = await get(`layers/${encodeURIComponent(layer_id)}/query`, resolved);
    if (upstream && typeof upstream === "object" && !Array.isArray(upstream)) {
      return { ...upstream, field_matches: fieldMatches };
    }
    return { data: upstream, field_matches: fieldMatches };
  }));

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
    instructions: "Read-only access to the open geospatial catalog and API queries. Inspect a layer's schema before filtering or grouping; field names vary by source. Check each layer's licence and attribution before sharing or reusing its data. Latitude and longitude are WGS84 decimal degrees. Nearby results for lines and polygons may be approximate. No upload, submission or write tools are available.",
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
