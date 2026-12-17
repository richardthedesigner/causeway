const R = 6_371_008.8;
const rad = (d: number) => (d * Math.PI) / 180;

/** Great-circle distance in metres between [lon, lat] points. */
export function haversine(a: [number, number], b: [number, number]): number {
  const dLat = rad(b[1] - a[1]);
  const dLon = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Metres from `a` to the nearest of `points` (Infinity when there are none), equal to the
 * smallest `haversine(a, p)`: the square root and arcsine only grow, so they run once, on the
 * smallest term. `cosLat[i]` is `Math.cos` of point i's latitude in radians (SPEED-25).
 */
export function nearestHaversine(a: [number, number], points: readonly [number, number][], cosLat: readonly number[]): number {
  if (!points.length) return Infinity;
  const ca = Math.cos(rad(a[1]));
  let best = Infinity;
  for (let i = 0; i < points.length; i++) {
    const b = points[i]!;
    const dLat = rad(b[1] - a[1]);
    const dLon = rad(b[0] - a[0]);
    const h = Math.sin(dLat / 2) ** 2 + ca * cosLat[i]! * Math.sin(dLon / 2) ** 2;
    if (h < best) best = h;
  }
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(best)));
}

export function lineLength(coords: [number, number][]): number {
  let d = 0;
  for (let i = 1; i < coords.length; i++) d += haversine(coords[i - 1]!, coords[i]!);
  return d;
}
