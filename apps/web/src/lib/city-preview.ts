/**
 * Cities in preview (WIN-09, D-116): built and routable, but left out of the city picker until
 * testers show the depth holds and Richard says yes. Glasgow is the first.
 *
 * On when the address has `?preview` (or `?preview=1`), which is then remembered on this phone under
 * `cw-city-preview`, or when it was remembered on an earlier visit. `?preview=0` forgets it.
 * Read after the page mounts: the export never renders in a browser.
 */
import type { City } from "./cities";
import { defaultStore, type Store } from "./stored";

export const CITY_PREVIEW_KEY = "cw-city-preview";

/** Work the flag out from the address and this phone's memory, and remember or forget what the address asks for. Never throws. */
export function readCityPreview(search: string, store?: Store): boolean {
  let asked: string | null = null;
  try {
    asked = new URLSearchParams(search).get("preview");
  } catch {
    asked = null;
  }
  if (asked !== null) {
    const on = asked !== "0";
    try {
      store?.setItem(CITY_PREVIEW_KEY, on ? "1" : "0");
    } catch {
      /* not remembered; it still applies to this visit */
    }
    return on;
  }
  try {
    return store?.getItem(CITY_PREVIEW_KEY) === "1";
  } catch {
    return false;
  }
}

/** Is the city preview on? For the browser, after mount. */
export function cityPreview(): boolean {
  if (typeof window === "undefined") return false;
  let search = "";
  try {
    search = window.location.search;
  } catch {
    search = "";
  }
  return readCityPreview(search, defaultStore());
}

/** The cities someone may pick or land in: preview cities only with the flag on. */
export function openCities(cities: readonly City[], preview: boolean): City[] {
  return cities.filter((c) => preview || !c.preview);
}
