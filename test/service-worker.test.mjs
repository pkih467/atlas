import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source = await readFile(new URL("../service-worker.js", import.meta.url), "utf8");

test("NIC Roads range responses bypass the service-worker cache", async () => {
  const listeners = new Map();
  let cacheMatches = 0;
  let cacheWrites = 0;
  let fetchedRequest;
  const context = vm.createContext({
    URL,
    Request,
    Response,
    caches: {
      match: async () => {
        cacheMatches += 1;
        return null;
      },
      open: async () => ({
        put: async () => { cacheWrites += 1; },
      }),
    },
    fetch: async (request) => {
      fetchedRequest = request;
      return new Response("tile bytes", {
        status: 206,
        headers: { "Content-Range": "bytes 0-9/100", Vary: "Range" },
      });
    },
    self: {
      location: { origin: "https://atlas.example" },
      addEventListener: (type, listener) => listeners.set(type, listener),
    },
  });
  new vm.Script(source).runInContext(context);

  const request = new Request("https://atlas.example/api/nic-roads", {
    headers: { Range: "bytes=0-9" },
  });
  let responsePromise;
  listeners.get("fetch")({
    request,
    respondWith: (response) => { responsePromise = response; },
  });

  const response = await responsePromise;
  assert.equal(response.status, 206);
  assert.equal(fetchedRequest.headers.get("range"), "bytes=0-9");
  assert.equal(cacheMatches, 0);
  assert.equal(cacheWrites, 0);
});
