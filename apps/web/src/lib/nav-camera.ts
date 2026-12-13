/**
 * Where the map looks while you navigate in design v3 (FEAT-94): heading up along the route, you low in the
 * window the panels leave, and enough of the way ahead to see the next turn and the street after it.
 *
 * The bearing comes from the route, not the compass: a phone's heading jumps about at walking pace, and the
 * route is where you are going.
 */

type Pt = [number, number];

/** The point `at` metres along a line whose cumulative lengths are `cum`. */
export function pointAt(coords: readonly Pt[], cum: readonly number[], at: number): Pt {
  if (!coords.length) return [0, 0];
  const last = cum.length - 1;
  if (at <= 0) return coords[0]!;
  if (at >= cum[last]!) return coords[last]!;
  let i = 0;
  while (i < last - 1 && cum[i + 1]! < at) i++;
  const span = cum[i + 1]! - cum[i]!;
  const t = span > 0 ? (at - cum[i]!) / span : 0;
  const a = coords[i]!, b = coords[i + 1]!;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** Compass bearing from a to b, degrees clockwise from north. */
export function bearingBetween(a: Pt, b: Pt): number {
  const r = Math.PI / 180;
  const y = Math.sin((b[0] - a[0]) * r) * Math.cos(b[1] * r);
  const x = Math.cos(a[1] * r) * Math.sin(b[1] * r) - Math.sin(a[1] * r) * Math.cos(b[1] * r) * Math.cos((b[0] - a[0]) * r);
  return ((Math.atan2(y, x) / r) % 360 + 360) % 360;
}

/** How far past the turn to show, so the street you turn into is on screen. */
const PAST_TURN_M = 40;
const MIN_LOOK_M = 80;
const MAX_LOOK_M = 400;

export interface Follow {
  /** Which way is up: the way the route goes from here. */
  bearing: number;
  /** Metres ahead to fit above you. */
  lookM: number;
}

/**
 * The route's direction from just behind you to 25 m ahead (so a kink in the line doesn't spin the map), and how
 * much road to show: to the next turn and a little past it.
 */
export function navFollow(plan: { coords: readonly Pt[]; cum: readonly number[]; length: number }, along: number, toNext: number): Follow {
  const from = pointAt(plan.coords, plan.cum, Math.max(0, along - 5));
  const to = pointAt(plan.coords, plan.cum, Math.min(plan.length, along + 25));
  const lookM = Math.min(MAX_LOOK_M, Math.max(MIN_LOOK_M, toNext + PAST_TURN_M));
  return { bearing: bearingBetween(from, to), lookM: Math.round(lookM) };
}

/** Rotate only when the way ahead has really turned, so the map doesn't shiver at every fix. */
export function settleBearing(current: number, next: number, threshold = 12): number {
  const d = Math.abs(((next - current + 540) % 360) - 180);
  return d < threshold ? current : next;
}

/**
 * The zoom that fits `lookM` metres into `px` screen pixels at this latitude (MapLibre's 512 px tiles), held
 * between a street-level 18.5 and a neighbourhood 15.
 */
export function zoomFor(lookM: number, px: number, lat: number): number {
  const z = Math.log2((40075016.686 * Math.cos((lat * Math.PI) / 180) * Math.max(1, px)) / (512 * Math.max(1, lookM)));
  return Math.min(18.5, Math.max(15, z));
}

/**
 * The window the navigation panels leave over the map, from the elements marked `data-map-cover`. You sit three
 * quarters of the way down it, with the way ahead above. Null when the window is too small to be worth framing.
 */
export function followFrame(viewH: number, topCover: number, bottomCover: number): { padding: { top: number; bottom: number; left: number; right: number }; aheadPx: number } | null {
  const vis = viewH - topCover - bottomCover;
  if (vis < 72) return null;
  return { padding: { top: Math.round(topCover + vis / 2), bottom: Math.round(bottomCover), left: 0, right: 0 }, aheadPx: Math.round(vis * 0.65) };
}
