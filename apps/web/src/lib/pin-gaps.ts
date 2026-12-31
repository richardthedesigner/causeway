/**
 * Where the mapped way stops short of a pin (FEAT-84). A route starts and ends on the nearest path we know, which can be
 * a street away from the pin. Nobody has checked that part, so the map, the bar and the words all have to say so. Pure.
 */
import { haversine } from "@causeway/graph";

/** Nearer than this, it's the pavement outside. */
const GAP_M = 20;

type At = { lon: number; lat: number };

export interface PinGap {
  /** Straight-line metres, so say "about". */
  m: number;
  line: [number, number][];
}

/** The gaps at each end, null where the way reaches the pin. `reached`: the way ends at a door or a gate, which is there. */
export function pinGaps(coords: readonly [number, number][] | undefined, from: At | null | undefined, to: At | null | undefined, reached = false): { start: PinGap | null; end: PinGap | null } {
  const gap = (pin: At | null | undefined, end: [number, number] | undefined): PinGap | null => {
    if (!pin || !end) return null;
    const m = haversine(end, [pin.lon, pin.lat]);
    return m >= GAP_M ? { m, line: [end, [pin.lon, pin.lat]] } : null;
  };
  return { start: gap(from, coords?.[0]), end: reached ? null : gap(to, coords?.at(-1)) };
}
