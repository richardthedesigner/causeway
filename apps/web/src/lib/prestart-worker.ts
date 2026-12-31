/**
 * Start the router worker as soon as the page's code runs, before React hydrates (SPEED-27).
 *
 * The planner used to create the worker in an effect, after hydration: about 0.45 s into a
 * repeat visit on a laptop, so the worker's code, then the city's cached graph, waited until then.
 * This module creates it when the page's script is evaluated, for the city the page will open
 * (a shared link's, else the saved one, else the first, as `page.tsx` decides), and sends the same
 * `init` the planner would. The planner adopts it on its first boot for that city. Messages that
 * arrive before then are kept and replayed in order. If the page settles on another city, or the
 * worker fails before it is adopted, the planner boots its own worker as before.
 */
import { CITIES, cityById, type City } from "./cities";
import { cityPreview } from "./city-preview";
import { takeEarly, workerFiles } from "./early-fetch";
import type { WorkerRequest, WorkerResponse } from "./plan-types";
import { parseShare } from "./share-link";

const CITY_KEY = "causewayside.city.v1";
/** A worker nobody adopts in this time (the page chose another city) is stopped, so it doesn't hold the phone's memory. */
const UNCLAIMED_MS = 15_000;

/** A new router worker. The only place one is created, so webpack builds one chunk for it. */
export const spawnRouter = () => new Worker(new URL("./router.worker.ts", import.meta.url), { type: "module" });

/** Tell a new worker to load a city, handing over any files the page started downloading early (SPEED-13). */
export function initRouter(w: Worker, city: City) {
  const url = (f: string) => new URL(process.env.NEXT_PUBLIC_GRAPH_B64 && f.endsWith(".gz") ? f.replace(".json.gz", ".b64.txt") : f, document.baseURI).toString();
  const handed = process.env.NEXT_PUBLIC_GRAPH_B64 ? [] : takeEarly(workerFiles(city).map(url), (u, body) => w.postMessage({ type: "file", url: u, body } satisfies WorkerRequest, body instanceof ArrayBuffer ? [body] : []));
  w.postMessage({ type: "init", handed, graphUrl: url(city.graph), networkUrl: city.network ? url(city.network) : undefined, worksUrl: city.works ? url(city.works) : undefined, busUrl: city.bus ? url(city.bus) : undefined, footwaysUrl: city.footways ? url(city.footways) : undefined, floodsUrl: city.floods ? url(city.floods) : undefined, greenspaceUrl: city.greenspace ? url(city.greenspace) : undefined, osmNotesUrl: city.osmNotes ? url(city.osmNotes) : undefined, benchesUrl: city.benches ? url(city.benches) : undefined, noiseUrl: city.noise ? url(city.noise) : undefined, places: city.places } satisfies WorkerRequest);
}

/** The city the page will open, decided as `page.tsx` does: a shared link's city, else the saved one, else the first. */
export function openingCity(): City {
  const preview = cityPreview();
  const s = parseShare(location.search);
  if (s && (preview || !s.city.preview)) return s.city;
  try {
    const saved = localStorage.getItem(CITY_KEY);
    if (saved) {
      const c = cityById(saved);
      if (!c.preview || preview) return c;
    }
  } catch {
    /* no storage: the first city */
  }
  return CITIES[0]!;
}

interface Prestarted {
  cityId: string;
  worker: Worker;
  messages: MessageEvent<WorkerResponse>[];
  failed: boolean;
  timer: ReturnType<typeof setTimeout>;
}
let pre: Prestarted | null = null;

/** Start the worker now. Browser only; does nothing without workers, or if it throws. */
export function prestartRouter() {
  if (pre || typeof window === "undefined" || typeof Worker === "undefined") return;
  try {
    const city = openingCity();
    const worker = spawnRouter();
    const p: Prestarted = { cityId: city.id, worker, messages: [], failed: false, timer: setTimeout(() => drop(), UNCLAIMED_MS) };
    worker.onmessage = (ev: MessageEvent<WorkerResponse>) => void p.messages.push(ev);
    worker.onerror = (e) => {
      e.preventDefault();
      p.failed = true;
    };
    worker.onmessageerror = () => void (p.failed = true);
    initRouter(worker, city);
    pre = p;
  } catch {
    pre = null;
  }
}

function drop() {
  if (!pre) return;
  clearTimeout(pre.timer);
  pre.worker.terminate();
  pre = null;
}

/**
 * The prestarted worker for this city, with the messages it has sent so far, or null (none, another
 * city, or it failed). Taken once: a later boot (a restart, another city) makes its own.
 */
export function adoptRouter(cityId: string): { worker: Worker; messages: MessageEvent<WorkerResponse>[] } | null {
  if (!pre || pre.cityId !== cityId) return null;
  const p = pre;
  pre = null;
  clearTimeout(p.timer);
  if (p.failed) {
    p.worker.terminate();
    return null;
  }
  p.worker.onmessage = p.worker.onerror = p.worker.onmessageerror = null;
  return { worker: p.worker, messages: p.messages };
}
