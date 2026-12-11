/**
 * Same-origin proxy for /api/* → AWS API Gateway, with edge caching.
 *
 * Why this exists
 * ---------------
 * In the previous setup the SPA called API Gateway directly
 * (cross-origin, CORS enabled). That bypassed Cloudflare's edge cache, so
 * every read — including ones the backend marks as `Cache-Control:
 * public, s-maxage=...` — round-tripped to the Lambda + Neon DB.
 *
 * Routing /api/* through this Pages Function makes the requests
 * same-origin AND lets us serve cacheable responses from Cloudflare's
 * edge for `s-maxage` seconds (population-wide, not per-browser).
 *
 * Caching rules
 * -------------
 * - Cache only GET / HEAD.
 * - Cache only requests WITHOUT an `Authorization` header. We never want
 *   a personalized response to leak across users; the backend already
 *   returns `private, no-store` for authed callers, but we double-gate
 *   here so an authed request can't accidentally serve an anon-cached
 *   response.
 * - Cache only when the origin response carries `public` AND `s-maxage`.
 *   The TTL is honored by Cloudflare's edge cache (Workers Cache API).
 */

const DEFAULT_UPSTREAM = "https://pe360p9tga.execute-api.ap-southeast-1.amazonaws.com/prod";

// Header the API keys its rate limits on. The API trusts this header, so this
// function must pass the real client IP and never let the caller choose one —
// otherwise a rotating X-Forwarded-For hands out a fresh bucket per request and
// defeats every limit (verified against production before this was fixed).
const CLIENT_IP_HEADER = "x-gc-client-ip";

function varyByCredentials(response: Response) {
  response.headers.append("Vary", "Authorization, Cookie");
  return response;
}

// Headers Cloudflare adds that we don't want to forward upstream.
const STRIPPED_REQUEST_HEADERS = [
  "host",
  "cf-connecting-ip",
  "cf-ray",
  "cf-visitor",
  "cf-ipcountry",
  "cf-ew-via",
  "x-forwarded-host",
  "x-forwarded-proto",
];

export const onRequest = async (context: {
  request: Request;
  env: { GC_EDGE_TOKEN?: string; GC_API_ORIGIN?: string };
  waitUntil: (p: Promise<unknown>) => void;
}): Promise<Response> => {
  const { request, waitUntil } = context;
  const url = new URL(request.url);

  // /api/foo?x=1  →  <UPSTREAM>/foo?x=1
  const upstreamBase = (context.env.GC_API_ORIGIN || DEFAULT_UPSTREAM).replace(/\/$/, "");
  const upstreamUrl = upstreamBase + url.pathname.replace(/^\/api/, "") + url.search;

  const isCacheableMethod =
    request.method === "GET" || request.method === "HEAD";
  // These requests depend on credentials, representation or client validators.
  // Forward them as received instead of sharing a URL-only cache key.
  const bypassHeaders = ["authorization", "cookie", "range", "origin", "if-none-match",
    "if-modified-since", "if-match", "if-unmodified-since", "if-range"];
  const useEdgeCache = isCacheableMethod && !bypassHeaders.some(h => request.headers.has(h));

  // @ts-expect-error — `caches` is a Cloudflare Workers global
  const cache: Cache = caches.default;

  // Stable cache key: same URL, no auth header, normalized to GET.
  const cacheKey = new Request(url.toString(), { method: "GET" });

  if (useEdgeCache) {
    const hit = await cache.match(cacheKey).catch(() => undefined);
    if (hit) {
      const resp = new Response(request.method === "HEAD" ? null : hit.body, hit);
      resp.headers.set("x-edge-cache", "HIT");
      return varyByCredentials(resp);
    }
  }

  // Build forwarded request. Preserve method, headers, body.
  const upstreamHeaders = new Headers(request.headers);
  for (const h of STRIPPED_REQUEST_HEADERS) upstreamHeaders.delete(h);

  // Rate-limit identity: drop anything the caller sent, then set our own value from
  // Cloudflare's cf-connecting-ip (which Cloudflare overwrites on inbound requests).
  upstreamHeaders.delete("x-forwarded-for");
  upstreamHeaders.delete(CLIENT_IP_HEADER);
  upstreamHeaders.delete("x-gc-edge-token");
  const clientIp = request.headers.get("cf-connecting-ip");
  if (clientIp && context.env.GC_EDGE_TOKEN) {
    upstreamHeaders.set(CLIENT_IP_HEADER, clientIp);
    upstreamHeaders.set("x-gc-edge-token", context.env.GC_EDGE_TOKEN);
  }

  const upstreamReq = new Request(upstreamUrl, {
    method: request.method,
    headers: upstreamHeaders,
    body:
      request.method === "GET" || request.method === "HEAD"
        ? undefined
        : request.body,
    redirect: "manual",
  });

  const upstream = await fetch(upstreamReq);
  const response = new Response(upstream.body, upstream);
  response.headers.set("x-edge-cache", useEdgeCache ? "MISS" : "BYPASS");
  if (request.headers.has("authorization") || request.headers.has("cookie") || upstream.headers.has("set-cookie")) {
    response.headers.set("cache-control", "private, no-store");
  }

  if (useEdgeCache && request.method === "GET" && upstream.status === 200 && !upstream.headers.has("set-cookie")) {
    const cc = (upstream.headers.get("cache-control") ?? "").toLowerCase().split(",").map(s => s.trim());
    const vary = (upstream.headers.get("vary") ?? "").toLowerCase().split(",").map(s => s.trim());
    if (cc.includes("public") && cc.some(s => /^s-maxage=[1-9]\d*$/.test(s)) &&
      !cc.some(s => /^(?:private|no-store|no-cache)(?:=|$)/.test(s)) &&
      vary.every(h => h === "" || h === "accept-encoding" || h === "origin")) {
      // Don't block the response; populate the edge cache asynchronously.
      waitUntil(cache.put(cacheKey, response.clone()).catch(() => {
        console.warn("Could not store public API response in the edge cache");
      }));
    }
  }

  return varyByCredentials(response);
};
