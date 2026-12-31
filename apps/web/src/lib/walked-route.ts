import { sameWay } from "@causeway/router";
import type { PlannedRoute } from "./plan-types";

/**
 * The route to follow when the journey is worked out again on the way (new weather, a lift out): the one you're walking,
 * with its news. Route ids are only places in a list ("r1"), so it's found by its line on the ground (STAB-40).
 * - `partial`: only the best route has come so far. Yours may be among the rest, so keep it until they're in.
 * - No longer offered: something on it changed, so the best route now.
 * - A route from somewhere else was worked out from where you are, so take it at once.
 */
export function walkedRoute(walking: PlannedRoute, now: readonly PlannedRoute[], partial: boolean): PlannedRoute | null {
  const same = now.find((r) => sameWay(r.nav, walking.nav));
  if (same) return same;
  const best = now[0];
  if (!best) return null;
  const [a, b] = [best.nav.coords[0], walking.nav.coords[0]];
  return partial && a && b && a[0] === b[0] && a[1] === b[1] ? walking : best;
}
