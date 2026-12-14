/**
 * Keep a city on this phone (WIN-07, FEAT-08, D-113).
 *
 * Routing runs on the phone (D-017) and the service worker keeps every city file it has served (D-023).
 * But it keeps only what the page has asked for so far: the base map arrives in byte ranges until the
 * page fetches the whole file in the background, and a layer the page reads only on a route screen (the
 * toilet map, Cool Spaces, the stones) is missing until someone opens one. "Keep this city offline"
 * fetches every file the city needs, through the service worker, so all of it is cached before the
 * signal goes. It also asks the browser to keep the storage (navigator.storage.persist), so a full
 * phone doesn't clear it.
 *
 * The files are the same ones the app reads, so the worker's weekly freshness check (SPEED-19) keeps
 * them up to date. Nothing new is stored and nothing here changes how routes are found.
 */
import type { City } from "./cities";

/** Labels for the map, shared by every city. */
export const GLYPHS = "fonts/glyphs.json";
/** The verdict stones (design v3), both densities: about 120 KB. */
export const STONES = ["fits", "unsure", "nope", "fog"].flatMap((s) => [`stone/stone-${s}@2x.webp`, `stone/stone-${s}@3x.webp`]);
/** London's Tube crowding (DATA-40). */
const CROWDING = "graph/london-crowding.json";

/** Every file a city needs with no signal, in the order worth having first: routing, then search, then the map. */
export function packFiles(c: City): string[] {
  const own = [c.graph, c.bus, c.footways, c.network, c.greenspace, c.osmNotes, c.benches, c.noise, c.index, c.toiletMap, c.taxiRanks, c.coolSpaces, c.liveLifts ? CROWDING : undefined, c.basemap];
  return [...own.filter((f): f is string => !!f), GLYPHS, ...STONES];
}

/** Files that are live news, not the city: the last copy is kept as a fallback, but they are not part of the size. */
export function liveFiles(c: City): string[] {
  return [c.works, c.floods].filter((f): f is string => !!f);
}

/** Files only this city uses: what "Remove" deletes. The glyphs and stones are shared with the other cities. */
export function ownFiles(c: City): string[] {
  const shared = new Set([GLYPHS, ...STONES]);
  return packFiles(c).filter((f) => !shared.has(f));
}

/** Bytes to download for these files, from the build's size list. Null when a file isn't in it (an older build). */
export function packBytes(files: string[], sizes: Record<string, number>): number | null {
  let n = 0;
  for (const f of files) {
    const s = sizes[f];
    if (s == null) return null;
    n += s;
  }
  return n;
}

/** "15 MB", "850 KB": rounded, never "0 MB". */
export function formatBytes(n: number): string {
  if (n >= 1e6) return `${n >= 1e7 ? Math.round(n / 1e6) : Math.round(n / 1e5) / 10} MB`;
  return `${Math.max(1, Math.round(n / 1e3))} KB`;
}

const abs = (f: string) => new URL(f, document.baseURI).href;

/** Whether this browser can keep a city: it needs a service worker in control and the Cache API. */
export function canKeep(): boolean {
  return typeof window !== "undefined" && "caches" in window && !!navigator.serviceWorker?.controller;
}

/** The byte sizes the build wrote (scripts/copy-graphs.mjs). */
export async function loadSizes(): Promise<Record<string, number>> {
  try {
    const r = await fetch(abs("data-sizes.json"));
    return r.ok ? ((await r.json()) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

/** Which of these files are cached already, by address, in any of our caches. */
export async function cached(files: string[]): Promise<boolean[]> {
  return Promise.all(files.map(async (f) => !!(await caches.match(abs(f), { ignoreVary: true }))));
}

/**
 * Download every file the city needs, missing ones only. Fetches go through the service worker, which
 * caches each one as it streams (sw.js). Reads each body to the end so the worker's copy is whole, and
 * reports bytes as they arrive. Resolves with the number of files that failed.
 */
export async function keepCity(
  c: City,
  sizes: Record<string, number>,
  onProgress: (done: number, total: number) => void,
  signal?: AbortSignal,
): Promise<number> {
  const files = packFiles(c);
  const have = await cached(files);
  const need = files.filter((_, i) => !have[i]);
  const total = packBytes(need, sizes) ?? 0;
  let done = 0;
  let failed = 0;
  onProgress(0, total);
  // Ask to keep the storage. Chrome grants it to installed apps and sites people use often; Safari decides by its own rules.
  navigator.storage?.persist?.().catch(() => false);
  for (const f of need) {
    if (signal?.aborted) break;
    try {
      const res = await fetch(abs(f), { signal });
      if (!res.ok || !res.body) throw new Error(String(res.status));
      const reader = res.body.getReader();
      for (;;) {
        const { done: end, value } = await reader.read();
        if (end) break;
        // The body may arrive compressed or not: count against the file's size, never past it.
        done += value.byteLength;
        onProgress(Math.min(done, total), total);
      }
    } catch {
      if (signal?.aborted) break;
      failed++;
    }
  }
  // The last copy of the live news, so the "no signal" screen can still show what was known.
  for (const f of liveFiles(c)) fetch(abs(f)).catch(() => undefined);
  onProgress(total, total);
  return failed;
}

/** Delete this city's own files from the cache. The app fetches them again next time it opens the city. */
export async function dropCity(c: City): Promise<void> {
  const urls = ownFiles(c).map(abs);
  for (const k of await caches.keys()) {
    const cache = await caches.open(k);
    for (const u of urls) await cache.delete(u, { ignoreVary: true });
  }
}

/** Whether this city is kept: every file in the cache. */
export async function isKept(c: City): Promise<boolean> {
  return (await cached(packFiles(c))).every(Boolean);
}
