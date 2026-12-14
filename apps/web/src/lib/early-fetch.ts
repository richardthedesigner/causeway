/**
 * Start the city's routing files downloading before the page hydrates (SPEED-13).
 *
 * The router worker used to ask for the graph only once React had hydrated and the planner had
 * booted the worker: about 1.5 s into a cold visit on a slowed phone, with the network idle until
 * then. A small script in the page's <head> now starts those downloads as the HTML is read, for the
 * city the page will open (a shared link's city, else the saved one, else the first). The planner
 * hands each finished file to the worker, which uses it in place of its own fetch. A file the page
 * didn't start, or whose early download failed, the worker fetches itself as before.
 *
 * Not on a repeat visit, when the service worker answers from its cache at once: there, handing the
 * files through a busy main thread was slower than the worker reading them itself (measured).
 *
 * The order of D-077 holds: only the worker's files start early; the search index and base map
 * still follow them.
 */
import { CITIES, type City } from "./cities";

/** The files the router worker reads while loading a city, in the order it wants them. Shared with `usePlanner`. */
export const workerFiles = (c: City): string[] =>
  [c.graph, c.bus, c.footways, c.greenspace, c.osmNotes, c.benches, c.noise, c.floods, c.network].filter((f): f is string => !!f);

const CITY_KEY = "causewayside.city.v1";

/** The inline script for <head>. Plain ES5, no imports: it runs before any bundle has loaded. */
export function earlyFetchScript(): string {
  const files = Object.fromEntries(CITIES.map((c) => [c.id, workerFiles(c)]));
  return `(function(){try{if(!window.fetch||navigator.serviceWorker&&navigator.serviceWorker.controller)return;var F=${JSON.stringify(files)},first=${JSON.stringify(CITIES[0]!.id)};var q=new URLSearchParams(location.search).get("c");var id=q&&F[q]?q:null;if(!id){try{var s=localStorage.getItem(${JSON.stringify(CITY_KEY)});if(s&&F[s])id=s}catch(e){}}id=id||first;var out={};F[id].forEach(function(f){var u=new URL(f,document.baseURI).href;out[u]=fetch(u)});window.__cwEarly={files:out}}catch(e){}})()`;
}

interface Early {
  files: Record<string, Promise<Response>>;
}

/**
 * Take the early downloads for these addresses. Returns the addresses that were started early (the
 * worker should wait to be handed them) and calls `hand` with each one's bytes, its HTTP status if
 * the server refused it (a 404 stands: asking again would only ask twice), or null if it couldn't
 * be reached (the worker tries itself). Each is handed over once; a later boot (a restarted worker) fetches for itself.
 * Downloads for another city are left alone: the page boots its first city before reading the saved
 * one, and the saved one's files are the ones started early.
 */
export function takeEarly(urls: string[], hand: (url: string, body: ArrayBuffer | number | null) => void): string[] {
  const early = typeof window === "undefined" ? undefined : (window as unknown as { __cwEarly?: Early }).__cwEarly;
  if (!early) return [];
  const taken = urls.filter((u) => u in early.files);
  for (const u of taken) {
    const p = early.files[u]!;
    delete early.files[u];
    p.then((r): Promise<ArrayBuffer | number | null> => (r.ok ? r.arrayBuffer() : Promise.resolve(r.status)))
      .catch((): null => null)
      .then((body) => hand(u, body));
  }
  return taken;
}
