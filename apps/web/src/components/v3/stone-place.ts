/** Where the stone goes, and how it gets there (design v3). Pure, so it can be tested without a browser. */
import type { StreetBand } from "@/lib/street-bands";

/**
 * A journey: where it starts and where it ends. "Your location" is one start,
 * however often the phone moves it (`me`, `me:1700000000000`).
 */
export const journeyKey = (fromId: string, toId: string): string => `${/^me(:|$)/.test(fromId) ? "me" : fromId}>${toId}`;

/**
 * The band the stone sits on, by its place in the list.
 * - Unsure: the first band nobody has measured, the stretch it can't vouch for.
 * - Doesn't fit: the blocked band, where the blocker is.
 * - Fits: the last band, at the destination.
 * An Unsure route with no unmeasured band (the doubt is a station, which has no
 * length) and a "none" result with no blocked band fall back to the last band.
 */
export function stoneTarget(bands: readonly Pick<StreetBand, "state">[], verdict: "fits" | "unsure" | "nope"): number | null {
  if (!bands.length) return null;
  const want = verdict === "unsure" ? "unknown" : verdict === "nope" ? "blocked" : null;
  const i = want ? bands.findIndex((b) => b.state === want) : -1;
  return i >= 0 ? i : bands.length - 1;
}

/**
 * A CSS `cubic-bezier()` as a function of progress, 0 to 1, for motion done in
 * script (the stone's walk on the map).
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  const at = (a: number, b: number, t: number) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 30; i++) {
      const got = at(x1, x2, t);
      if (Math.abs(got - x) < 1e-5) break;
      if (got < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return at(y1, y2, t);
  };
}

/** `--ease-out`. */
export const easeOut = cubicBezier(0.2, 0.8, 0.2, 1);
