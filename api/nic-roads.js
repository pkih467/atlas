export const NIC_ROADS_URL = "https://github.com/yashveeeeeeer/india-geodata/releases/download/infra/nic-roads/NIC_Roads.pmtiles";
export const NIC_ROADS_BYTES = 1_448_365_321;
export const MAX_RANGE_BYTES = 8 * 1024 * 1024;

export function parseSingleRange(value) {
  const match = /^bytes=(\d+)-(\d+)$/i.exec(value ?? "");
  if (!match) return null;

  const start = Number(match[1]);
  const end = Number(match[2]);
  const length = end - start + 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)
    || start < 0 || end < start || end >= NIC_ROADS_BYTES
    || length > MAX_RANGE_BYTES) {
    return null;
  }
  return { start, end, length };
}

export async function handleNicRoadsRequest(request, fetchImpl = fetch) {
  if (request.method !== "GET") {
    return new Response("Method not allowed.", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "no-store" },
    });
  }

  const range = parseSingleRange(request.headers.get("range"));
  if (!range) {
    return new Response("A valid, bounded byte range is required.", {
      status: 416,
      headers: {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes */${NIC_ROADS_BYTES}`,
        "Cache-Control": "no-store",
      },
    });
  }

  try {
    const upstream = await fetchImpl(NIC_ROADS_URL, {
      headers: { Range: `bytes=${range.start}-${range.end}` },
      signal: request.signal,
    });
    const contentRange = upstream.headers.get("content-range");
    const match = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(contentRange ?? "");
    if (upstream.status !== 206
      || !match
      || Number(match[1]) !== range.start
      || Number(match[2]) !== range.end
      || Number(match[3]) !== NIC_ROADS_BYTES
      || !upstream.body) {
      await upstream.body?.cancel();
      return new Response("The upstream tile host did not return the requested byte range.", {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      });
    }

    const headers = new Headers({
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=3600",
      "Content-Length": upstream.headers.get("content-length") || String(range.length),
      "Content-Range": contentRange,
      "Content-Type": upstream.headers.get("content-type") || "application/octet-stream",
      Vary: "Range",
    });
    for (const name of ["etag", "last-modified"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: 206, headers });
  } catch (error) {
    console.error("NIC Roads range request failed:", error);
    return new Response("The upstream tile range request failed.", {
      status: 502,
      headers: { "Cache-Control": "no-store" },
    });
  }
}

export default { fetch: handleNicRoadsRequest };
