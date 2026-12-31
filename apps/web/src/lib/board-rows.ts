/**
 * The board's rows (design v3). Runs of short, easy streets share one row
 * (FEAT-117), so the street that decides the way isn't pushed below the fold
 * by three crossings of 15 m. The bar and the map keep every street. Pure.
 */
import type { NextBuses } from "@/components/BusDepartures";
import type { PlannedRoute } from "./plan-types";
import { capitalise, countWord, slopeWords, type StreetBand } from "./street-bands";

/** Shorter than this, a measured, easy street can share a row. */
const SHORT_M = 100;
/** 1 in 20: up to here Inclusive Mobility (2021) treats a path as level enough not to be a ramp. */
const EASY_PCT = 5;

/** Nothing to decide here: short, measured, gentle (in the whole per cent the row shows), and no surface worth a word (setts put one in `condition`). */
const easy = (b: StreetBand, pct: number) => b.state === "measured" && b.m < SHORT_M && b.steepestPct !== null && Math.round(Math.abs(b.steepestPct)) <= pct && b.condition === capitalise(slopeWords(b.steepestPct));

/** The bands by row, as their places in the list: two or more easy streets in a run make one row. The stone's street always has its own. `comfortPct`: a slope this person finds easy, never taken as over 1 in 20. */
export function boardRows(bands: readonly StreetBand[], stoneAt: number | null, comfortPct = EASY_PCT): number[][] {
  const rows: number[][] = [];
  let run: number[] = [];
  bands.forEach((b, i) => {
    if (easy(b, Math.min(EASY_PCT, comfortPct)) && i !== stoneAt) {
      if (!run.length) rows.push(run);
      run.push(i);
    } else {
      run = [];
      rows.push([i]);
    }
  });
  return rows;
}

/** What a folded row says: "Three short streets", the steepest of them, their names, and their metres together. */
export function foldedRow(run: readonly StreetBand[]): { name: string; slope: string; streets: string; m: number } {
  const names = [...new Set(run.map((b) => b.name))];
  const worst = run.reduce((w, b) => (Math.abs(b.steepestPct ?? 0) > Math.abs(w) ? b.steepestPct! : w), 0);
  const slope = slopeWords(worst);
  return { slope: slope === "level" ? "All level" : `Steepest ${slope}`, name: names.length === 1 ? names[0]! : `${capitalise(countWord(names.length))} short streets`, streets: names.join(", "), m: run.reduce((t, b) => t + b.m, 0) };
}

/**
 * When the bus goes (FEAT-116). Live, the ones you can reach in time: "Next in 9 min, then 21 min (live)". Otherwise how
 * often it runs at the hour you go, "About every 10 min", which never pretends to be a time. Null when we don't know the bus.
 */
export function rideTimes(b: Pick<StreetBand, "state" | "name">, buses: PlannedRoute["busLegs"], next: NextBuses): string | null {
  const leg = b.state === "ride" ? buses.find((l) => b.name.startsWith(`Bus ${l.route} to `)) : undefined;
  if (!leg) return null;
  const live = next[`${leg.stopId}:${leg.route}`];
  const reach = Array.isArray(live) ? live.filter((m) => m >= leg.minutesIn).slice(0, 2) : [];
  if (reach.length) return `Next you can catch ${reach[0]! <= 0 ? "is due" : `in ${reach[0]} min`}${reach[1] !== undefined ? `, then ${reach[1]} min` : ""} (live)`;
  return leg.perHour > 0 ? `About every ${Math.max(1, Math.round(60 / leg.perHour))} min` : null;
}
