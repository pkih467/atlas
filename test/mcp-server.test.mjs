import test from "node:test";
import assert from "node:assert/strict";
import {
  createApiClient,
  extractColumnNames,
  resolveColumnName,
  resolveQueryFields,
  registerTools,
} from "../mcp/server.mjs";

test("schema-aware field names resolve aliases and report matched fields", () => {
  const schema = {
    data: {
      columns: [
        { name: "stname", type: "text" },
        { name: "dtname", type: "text" },
        { name: "dist_lgd", type: "integer" },
      ],
    },
  };
  assert.deepEqual(extractColumnNames(schema), ["stname", "dtname", "dist_lgd"]);
  assert.equal(resolveColumnName("state", schema), "stname");
  assert.equal(resolveColumnName("district", schema), "dtname");

  const resolved = resolveQueryFields(schema, {
    where: "state=Karnataka",
    group_by: "district",
    limit: 100,
  });
  assert.deepEqual(resolved, {
    resolved: {
      where: "stname=Karnataka",
      group_by: "dtname",
      limit: 100,
    },
    matchedFields: {
      state: "stname",
      district: "dtname",
    },
  });
});

test("real catalog questions use the documented state and district fields", async () => {
  const tools = new Map();
  const server = {
    registerTool: (name, definition, handler) => tools.set(name, { definition, handler }),
  };
  const get = async (path, parameters) => {
    if (path.endsWith("/schema")) {
      return {
        data: {
          columns: [
            { name: "stname" },
            { name: "dtname" },
            { name: "facility_type" },
          ],
        },
      };
    }
    if (path.endsWith("/query")) return { data: [{ dtname: "Bengaluru Urban" }] };
    return { data: [] };
  };
  registerTools(server, get);

  const districts = await tools.get("query_layer").handler({
    layer_id: "lgd_districts",
    filter_field: "state",
    filter_value: "Karnataka",
    group_by: "district",
  });
  assert.deepEqual(JSON.parse(districts.content[0].text).field_matches, {
    state: "stname",
    stname: "stname",
    district: "dtname",
  });

  const locate = await tools.get("locate").handler({ lat: 12.9716, lng: 77.5946 });
  assert.equal(JSON.parse(locate.content[0].text).data.length, 0);
});

test("API client builds a safe query URL and returns JSON", async () => {
  let requestedUrl;
  const get = createApiClient({
    baseUrl: "https://example.test/api/v1",
    fetchImpl: async (url) => {
      requestedUrl = new URL(url);
      return Response.json({ data: [] });
    },
  });

  const result = await get("layers/lgd_districts/query", {
    where: "stname=Karnataka",
    limit: 10,
    ignored: undefined,
  });
  assert.deepEqual(result, { data: [] });
  assert.equal(requestedUrl.pathname, "/api/v1/layers/lgd_districts/query");
  assert.equal(requestedUrl.searchParams.get("where"), "stname=Karnataka");
  assert.equal(requestedUrl.searchParams.get("limit"), "10");
});

test("API client reports upstream rate limits and response bodies", async () => {
  const get = createApiClient({
    baseUrl: "https://example.test/api/v1",
    fetchImpl: async () => new Response("rate limit exceeded", {
      status: 429,
      headers: { "retry-after": "30" },
    }),
  });
  await assert.rejects(get("layers"), /429: rate limit exceeded\. Retry after 30 seconds/);
});

test("read-only tools support schema-first health and district queries", async () => {
  const tools = new Map();
  const calls = [];
  const server = {
    registerTool: (name, definition, handler) => tools.set(name, { definition, handler }),
  };
  const get = async (path, parameters) => {
    calls.push({ path, parameters });
    if (path === "layers/nic_health/schema") {
      return { data: { columns: [{ name: "state" }, { name: "district" }, { name: "type" }] } };
    }
    if (path === "layers/nic_health/query") {
      return { data: [{ name: "Primary Health Centre", state: "Bihar" }] };
    }
    if (path === "layers/lgd_districts/query") {
      return { data: [{ dtname: "Bengaluru Urban", dist_lgd: 525 }] };
    }
    if (path === "layers/not-found") throw new Error("Layer was not found");
    return { data: [{ id: "lgd_districts" }] };
  };
  registerTools(server, get);

  const list = await tools.get("list_layers").handler({ category: "health-edu", limit: 5 });
  assert.deepEqual(JSON.parse(list.content[0].text), { data: [{ id: "lgd_districts" }] });

  const schema = await tools.get("get_layer_schema").handler({ layer_id: "nic_health" });
  assert.deepEqual(JSON.parse(schema.content[0].text).data.columns.map((column) => column.name), [
    "state",
    "district",
    "type",
  ]);
  const facilities = await tools.get("query_layer").handler({
    layer_id: "nic_health",
    where: "state=Bihar",
    limit: 100,
  });
  assert.equal(JSON.parse(facilities.content[0].text).data[0].state, "Bihar");

  const districts = await tools.get("query_layer").handler({
    layer_id: "lgd_districts",
    where: "stname=Karnataka",
    select: "dtname,dist_lgd",
    limit: 100,
  });
  assert.equal(JSON.parse(districts.content[0].text).data[0].dtname, "Bengaluru Urban");
  assert.deepEqual(calls.at(-1), {
    path: "layers/lgd_districts/query",
    parameters: { where: "stname=Karnataka", select: "dtname,dist_lgd", limit: 100 },
  });

  const missingLayer = await tools.get("get_layer_detail").handler({ layer_id: "not-found" });
  assert.equal(missingLayer.isError, true);
  assert.match(missingLayer.content[0].text, /Layer was not found/);
  assert.equal(tools.has("submit_layer"), false);
  assert.equal(tools.has("upload_layer"), false);
});
