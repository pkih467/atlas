import test from "node:test";
import assert from "node:assert/strict";
import {
  handleNicRoadsRequest,
  MAX_RANGE_BYTES,
  NIC_ROADS_BYTES,
  NIC_ROADS_URL,
  parseSingleRange,
} from "../api/nic-roads.js";

test("byte range parser accepts only bounded single ranges", () => {
  assert.deepEqual(parseSingleRange("bytes=0-127"), { start: 0, end: 127, length: 128 });
  assert.equal(parseSingleRange(null), null);
  assert.equal(parseSingleRange("bytes=-128"), null);
  assert.equal(parseSingleRange("bytes=0-10,20-30"), null);
  assert.equal(parseSingleRange(`bytes=0-${NIC_ROADS_BYTES}`), null);
  assert.equal(parseSingleRange(`bytes=0-${MAX_RANGE_BYTES}`), null);
});

test("range proxy streams a matching upstream response and preserves range metadata", async () => {
  let upstreamUrl;
  let upstreamRange;
  const response = await handleNicRoadsRequest(
    new Request("https://atlas.example/api/nic-roads", {
      headers: { Range: "bytes=8-12" },
    }),
    async (url, options) => {
      upstreamUrl = url;
      upstreamRange = options.headers.Range;
      return new Response("roads", {
        status: 206,
        headers: {
          "Content-Range": `bytes 8-12/${NIC_ROADS_BYTES}`,
          "Content-Length": "5",
          "Content-Type": "application/octet-stream",
          ETag: '"nic-roads"',
        },
      });
    },
  );

  assert.equal(upstreamUrl, NIC_ROADS_URL);
  assert.equal(upstreamRange, "bytes=8-12");
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("content-range"), `bytes 8-12/${NIC_ROADS_BYTES}`);
  assert.equal(response.headers.get("accept-ranges"), "bytes");
  assert.equal(response.headers.get("etag"), '"nic-roads"');
  assert.equal(response.headers.get("cache-control"), "private, max-age=3600");
  assert.equal(await response.text(), "roads");
});

test("range proxy rejects unbounded requests and non-GET methods without contacting upstream", async () => {
  let requests = 0;
  const fetchImpl = async () => {
    requests += 1;
    throw new Error("upstream must not be called");
  };
  const missingRange = await handleNicRoadsRequest(
    new Request("https://atlas.example/api/nic-roads"),
    fetchImpl,
  );
  const tooLarge = await handleNicRoadsRequest(
    new Request("https://atlas.example/api/nic-roads", {
      headers: { Range: `bytes=0-${MAX_RANGE_BYTES}` },
    }),
    fetchImpl,
  );
  const wrongMethod = await handleNicRoadsRequest(
    new Request("https://atlas.example/api/nic-roads", { method: "POST" }),
    fetchImpl,
  );

  assert.equal(missingRange.status, 416);
  assert.equal(missingRange.headers.get("content-range"), `bytes */${NIC_ROADS_BYTES}`);
  assert.equal(tooLarge.status, 416);
  assert.equal(wrongMethod.status, 405);
  assert.equal(requests, 0);
});

test("range proxy rejects upstream responses that do not match the requested range", async () => {
  const response = await handleNicRoadsRequest(
    new Request("https://atlas.example/api/nic-roads", {
      headers: { Range: "bytes=0-3" },
    }),
    async () => new Response("unexpected full file", { status: 200 }),
  );

  assert.equal(response.status, 502);
  assert.match(await response.text(), /did not return the requested byte range/);
});
