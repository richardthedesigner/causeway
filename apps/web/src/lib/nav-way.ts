/**
 * The way ahead, for the v3 navigation screen (FEAT-87). Pure: no clock, no
 * DOM, no state.
 *
 * Street bands (FEAT-66) carry metres but not where along the route they sit.
 * The nav plan measures along its own line (`NavPlan.length`, from the
 * geometry), while bands add up edge lengths, so the two differ by a few
 * metres. We lay the bands end to end and stretch them to the plan's length.
 * That places each band to within the rounding of its metres, which is all
 * the screen needs: which street you are on, and roughly how much of it is
 * left. Every distance shown is rounded (to 10 m, or the device's unit), so
 * no figure claims more than the router gave.
 */
import type { Maneuver } from "@causeway/router";
import type { StreetBand } from "./street-bands";

export interface PlacedBand {
  band: StreetBand;
  /** Index in the route's bands. */
  i: number;
  /** Metres along the nav plan where the band starts and ends. */
  from: number;
  to: number;
}

/** Lay the bands along the nav plan, end to end, stretched to its length. A blocked band (0 m) is left out: navigation never reaches one. */
export function placeBands(bands: readonly StreetBand[], length: number): PlacedBand[] {
  const total = bands.reduce((t, b) => t + b.m, 0);
  if (!total || !(length > 0)) return [];
  const k = length / total;
  const out: PlacedBand[] = [];
  let at = 0;
  bands.forEach((band, i) => {
    if (band.m <= 0) return;
    const to = at + band.m * k;
    out.push({ band, i, from: at, to });
    at = to;
  });
  // Close the last gap left by floating point.
  if (out.length) out[out.length - 1]!.to = length;
  return out;
}

export interface WayNow {
  /** The band you are on. */
  now: PlacedBand;
  /** Metres left on it, which is also how far the next band is. */
  leftM: number;
  /** The band after it, if any. */
  next: PlacedBand | null;
}

/** The band you're on, and the one after it. Null when there are no bands. */
export function wayAt(placed: readonly PlacedBand[], along: number): WayNow | null {
  if (!placed.length) return null;
  const a = Math.max(0, along);
  let k = placed.findIndex((p) => a < p.to);
  if (k < 0) k = placed.length - 1;
  const now = placed[k]!;
  return { now, leftM: Math.max(0, now.to - a), next: placed[k + 1] ?? null };
}

/** The band a point along the route falls in: for the turn tile, the band you turn into. */
export function bandAt(placed: readonly PlacedBand[], at: number): PlacedBand | null {
  return placed.find((p) => at >= p.from && at < p.to) ?? placed[placed.length - 1] ?? null;
}

/** How close the turn after next must follow it for "Then" to show: close enough that you'd want to know before the first. */
const THEN_M = 80;

/**
 * The manoeuvre after `next`, when it follows within `THEN_M` metres: Apple
 * Maps' and Google Maps' "Then" line. Never an arrival (the destination has
 * its own moment), and never when `next` is itself the arrival.
 */
export function thenManeuver(maneuvers: readonly Maneuver[], next: Maneuver | null): Maneuver | null {
  if (!next || next.type === "arrive") return null;
  const k = maneuvers.indexOf(next);
  const after = k >= 0 ? maneuvers[k + 1] : undefined;
  if (!after || after.type === "arrive" || after.type === "start") return null;
  return after.at - next.at <= THEN_M ? after : null;
}

/** The figure and unit of a distance, split so the figure can be large: "120 m" → { figure: "120", unit: "m" }. */
export function splitDistance(text: string): { figure: string; unit: string } {
  const cut = text.indexOf(" ");
  return cut < 0 ? { figure: text, unit: "" } : { figure: text.slice(0, cut), unit: text.slice(cut + 1) };
}

/** Which way the turn goes, for its glyph. */
export function turnGlyph(m: Pick<Maneuver, "type" | "short"> | null): "arrive" | "ride" | "left" | "right" | "bear-left" | "bear-right" | "uturn" | "ahead" {
  if (!m || m.type === "arrive") return "arrive";
  if (m.type === "board" || m.type === "alight" || m.type === "change") return "ride";
  if (/around/i.test(m.short)) return "uturn";
  // "Bear" is a slight bend: a square corner would send you down the wrong street.
  const bear = /^bear/i.test(m.short) ? "bear-" : "";
  if (/left/i.test(m.short)) return `${bear}left`;
  if (/right/i.test(m.short)) return `${bear}right`;
  return "ahead";
}

/** How far from a band's start a manoeuvre can be and still be the turn onto it. Bands are placed to within their rounding. */
const JOIN_M = 30;

export interface Ahead {
  placed: PlacedBand;
  /** Metres from you to where it starts: to the turn onto it when there is one, so it matches the turn card. */
  inM: number;
  /** The manoeuvre that takes you onto it, when there is one: drawn as the join between bands. */
  join: Maneuver | null;
}

/**
 * The ribbon (FEAT-87): the bands still ahead after the one you're on, up to
 * `count`, each with the turn that joins it to the one before.
 */
export function bandsAhead(placed: readonly PlacedBand[], maneuvers: readonly Maneuver[], along: number, count = 6): Ahead[] {
  const w = wayAt(placed, along);
  if (!w) return [];
  const k = placed.indexOf(w.now);
  const next = placed.slice(k + 1, k + 1 + count);
  // Each turn joins one band, the one that starts nearest to it: two short bands in a row never share a turn.
  const joins = new Map<PlacedBand, Maneuver>();
  for (const m of maneuvers) {
    if (m.type === "start" || m.type === "arrive" || m.at <= along) continue;
    const near = next.reduce<PlacedBand | null>((b, pl) => (!b || Math.abs(m.at - pl.from) < Math.abs(m.at - b.from) ? pl : b), null);
    if (near && Math.abs(m.at - near.from) <= JOIN_M && !joins.has(near)) joins.set(near, m);
  }
  return next.map((pl) => {
    const join = joins.get(pl) ?? null;
    // With a turn, its distance is the router's: the same figure as the turn card above, never one a few metres off it.
    return { placed: pl, inM: Math.max(0, (join ? join.at : pl.from) - along), join };
  });
}

/**
 * What to do at the next turn, with the street named. Paths often have no name of their own, so the router's words can
 * be a bare "Bear right.": then the street band you turn into, or are still on, says where.
 */
export function turnWords(text: string, now: { now: PlacedBand } | null, into: PlacedBand | null): string {
  if (!into || into.band.state === "ride" || into.band.names?.length || !/^(Bear|Turn|Keep|Go|Sharp)[^.]*(left|right)\.$/.test(text) || /\b(onto|on|into)\b/.test(text)) return text;
  return `${text.slice(0, -1)}${now?.now === into ? ", still on" : " onto"} ${into.band.name}.`;
}
