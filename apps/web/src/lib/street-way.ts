/**
 * On the street (FEAT-96): what the route sheet needs beyond the bands themselves.
 */
import type { RouteUnknown } from "./plan-types";
import type { StreetBand } from "./street-bands";

/**
 * The unknown place a band stands for, so "Tell us" opens the report there. The route's own unknowns carry the
 * router's words; a band with none of its names among them falls back to the middle of its line.
 */
export function unknownFor(band: StreetBand, unknowns: readonly RouteUnknown[]): RouteUnknown | null {
  const names = new Set([band.name, ...(band.names ?? [])]);
  const hit = unknowns.find((u) => names.has(u.name));
  if (hit) return hit;
  const c = band.coords;
  if (!c?.length) return null;
  const [lon, lat] = c[Math.floor(c.length / 2)]!;
  return { name: band.names?.[0] ?? band.name, m: band.m, what: band.condition, lon, lat, attrs: [] };
}
