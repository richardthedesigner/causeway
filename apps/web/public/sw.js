// Offline: routing runs on the device, so with the city's data cached, planning works with no signal.
//  - Hashed app code (/_next/static/, /maplibre/<version>/): cache first. A new build has new names.
//  - City data (graph, bus timetables, search index, base map, fonts): stale-while-revalidate. Show what
//    we have at once, and check for a fresh copy in the background for next time, so the weekly data refresh
//    reaches people instead of being pinned forever by the first download. The check (SPEED-19) asks with
//    the cached copy's ETag, so an unchanged file costs a 304, not the whole file again (15 MB in Edinburgh
//    on every visit before), and happens at most once every six hours per file.
//  - The base map is read in byte ranges (D-079). A range is cut from the cached whole file when we have
//    it (offline too), and otherwise goes to the network uncached: a partial response can't be stored.
//    The page then fetches the whole file in the background, which is what gets cached.
//  - Live data (/live/: pavement works): network first, cache only as a fallback.
//  - Pages: network first, cache as fallback. With a cached copy, the network gets three seconds (SPEED-19):
//    on a weak signal the cached page opens and the network's answer still updates the cache.
//    Opening the installed app with no signal at an address never seen (a shared link's ?c=london, say)
//    falls back to the app page cached under any query (WIN-07): the page reads its query itself.
//  - Type from Google Fonts (WIN-07): the font files are named for their version, so cache first; the
//    stylesheet that points at them is shown from the cache and refreshed behind. Both are fetched with
//    CORS (layout.tsx), so they are whole responses we can keep, not opaque ones.
const CACHE = "causewayside-v2";
// MapLibre's worker code sits in a folder named for its version, so it is never stale either.
const STATIC = ["/_next/static/", "/next/static/", "/maplibre/"];
const CITY_DATA = ["/graph/", "/places/", "/basemap/", "/fonts/"];
/** City data is checked for a new copy at most this often (SPEED-19). The data refresh is weekly (D-033). */
const RECHECK_MS = 6 * 60 * 60 * 1000;
/** How long a page waits for the network when the cache has a copy (SPEED-19). */
const PAGE_WAIT_MS = 3000;
/** When we last asked the server about a cached file. Our own header, kept on the cached copy. */
const CHECKED = "x-causeway-checked";
const FONT_CSS = "https://fonts.googleapis.com";
const FONT_FILES = "https://fonts.gstatic.com";

/** A copy to cache, stamped with when it was checked. Streams: a fetched response's headers can't be changed in place. */
function stamped(res) {
  const headers = new Headers(res.headers);
  headers.set(CHECKED, String(Date.now()));
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

/**
 * Check a cached city file against the server (once it is due). Asks with its ETag (or date):
 * unchanged is a 304 and only the stamp is renewed; changed is a 200 that replaces it, and is returned as it
 * streams in. Null when we didn't ask or couldn't reach the server. `keep` holds the worker open for the write.
 */
/** Whether a cached copy is due a check. Asked before cloning it: an unread clone of a 9 MB file holds its bytes. */
const due = (hit) => Date.now() - Number(hit.headers.get(CHECKED) || 0) >= RECHECK_MS;

async function recheck(cache, url, hit, keep) {
  const headers = {};
  const etag = hit?.headers.get("ETag");
  const modified = hit?.headers.get("Last-Modified");
  if (etag) headers["If-None-Match"] = etag;
  else if (modified) headers["If-Modified-Since"] = modified;
  try {
    // With conditional headers the browser passes a 304 through to us rather than answering from its own cache.
    const res = await fetch(url, { headers });
    if (res.status === 304 && hit) {
      keep(cache.put(url, stamped(hit)));
      return null;
    }
    if (res.ok) keep(cache.put(url, stamped(res.clone())).catch(() => undefined));
    return res;
  } catch {
    return null;
  }
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
      // Graphs (SPEED-06, D-102) and search indexes (SPEED-05, D-103) are downloaded packed: drop the unpacked copies an older build cached.
      const cache = await caches.open(CACHE);
      const stale = /\/graph\/[^/]*\.graph\.json\.gz$|\/places\/[^/.]*\.json\.gz$/;
      for (const req of await cache.keys()) if (stale.test(new URL(req.url).pathname)) await cache.delete(req);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (url.origin === FONT_CSS || url.origin === FONT_FILES) return e.respondWith(font(e));
  if (url.origin !== location.origin) return;
  const has = (list) => list.some((p) => url.pathname.includes(p));
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (has(STATIC)) {
        const hit = await cache.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res.ok) cache.put(e.request, res.clone());
        return res;
      }
      const range = e.request.headers.get("range");
      if (range && has(CITY_DATA)) {
        // By address only: a range request's own headers mustn't stop it matching the whole file.
        const hit = await cache.match(e.request.url, { ignoreVary: true });
        const cut = hit && (await rangeFrom(hit, range));
        if (cut) return cut;
        try {
          return await fetch(e.request);
        } catch {
          return Response.error();
        }
      }
      if (has(CITY_DATA)) {
        // By address: the cached copy is the whole file, whatever headers this request carries.
        const hit = await cache.match(e.request.url, { ignoreVary: true });
        const keep = (p) => e.waitUntil(p);
        if (hit) {
          if (due(hit)) keep(recheck(cache, e.request.url, hit.clone(), keep));
          return hit;
        }
        return (await recheck(cache, e.request.url, null, keep)) ?? Response.error();
      }
      const network = fetch(e.request)
        .then((res) => {
          if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
          return res;
        })
        .catch(() => null);
      const hit = (await cache.match(e.request)) ?? (e.request.mode === "navigate" ? await cache.match(e.request, { ignoreSearch: true }) : undefined);
      if (!hit) return (await network) ?? Response.error();
      e.waitUntil(network);
      const late = new Promise((r) => setTimeout(r, PAGE_WAIT_MS, hit));
      return Promise.race([network.then((res) => res ?? hit), late]);
    })(),
  );
});

/** Google Fonts (WIN-07): files cache first, the stylesheet from the cache with a fresh copy fetched behind. */
async function font(e) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(e.request);
  const files = new URL(e.request.url).origin === FONT_FILES;
  if (hit && files) return hit;
  const network = fetch(e.request)
    .then((res) => {
      if (res.ok && res.type !== "opaque") e.waitUntil(cache.put(e.request, res.clone()));
      return res;
    })
    .catch(() => null);
  if (hit) {
    e.waitUntil(network);
    return hit;
  }
  return (await network) ?? Response.error();
}
