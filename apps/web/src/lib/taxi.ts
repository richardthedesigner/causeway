/**
 * TfL taxi ranks and Cabwise (DATA-43, D-098): the "never a dead end" fallback in
 * London. When no route fits, the nearest working rank that's open is one more
 * thing you can do: every licensed London black cab has a ramp and takes a
 * wheelchair. Cabwise lists the minicab firms that say they have wheelchair
 * accessible cars, with a number to call.
 */
import { haversine } from "@causeway/graph";

export interface TaxiRanksFile {
  area: string;
  source: string;
  licence: string;
  builtAt: string;
  ranks: { id: string; name: string; x: number; y: number; station: string | null; hours: { days: string; times: string; spaces: number | null }[] }[];
}
export type TaxiRank = TaxiRanksFile["ranks"][number];

const DAY = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const LONDON = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function clock(d: Date): { day: number; minute: number } {
  const p = Object.fromEntries(LONDON.formatToParts(d).map((x) => [x.type, x.value]));
  return { day: DAY.indexOf(p.weekday!.toLowerCase().slice(0, 3)), minute: (Number(p.hour) % 24) * 60 + Number(p.minute) };
}

/** "Mon - Sun", "Fri - Sat", "Sundays" as a set of day numbers; null for anything else ("Only in operation during events"). */
function daysOf(s: string): Set<number> | null {
  const one = /^(\w{3})\w*$/.exec(s.trim());
  if (one) {
    const d = DAY.indexOf(one[1]!.toLowerCase());
    return d < 0 ? null : new Set([d]);
  }
  const m = /^(\w{3})\w*\s*-\s*(\w{3})\w*$/.exec(s.trim());
  if (!m) return null;
  const a = DAY.indexOf(m[1]!.toLowerCase()),
    b = DAY.indexOf(m[2]!.toLowerCase());
  if (a < 0 || b < 0) return null;
  const out = new Set<number>();
  for (let d = a; ; d = (d + 1) % 7) {
    out.add(d);
    if (d === b) break;
  }
  return out;
}

/** Open at this moment: true, false, or null when TfL's wording isn't one we can read. */
export function rankOpen(r: TaxiRank, at: Date): boolean | null {
  const { day, minute } = clock(at);
  let unknown = false;
  for (const h of r.hours) {
    const days = daysOf(h.days);
    if (!days) {
      unknown = true;
      continue;
    }
    if (/^24 hours$/i.test(h.times.trim())) {
      if (days.has(day)) return true;
      continue;
    }
    const t = /^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/.exec(h.times.trim());
    if (!t) {
      unknown = true;
      continue;
    }
    const from = Number(t[1]) * 60 + Number(t[2]),
      to = Number(t[3]) * 60 + Number(t[4]);
    if (from < to ? days.has(day) && minute >= from && minute < to : (days.has(day) && minute >= from) || (days.has((day + 6) % 7) && minute < to)) return true;
  }
  return unknown || !r.hours.length ? null : false;
}

/** The nearest ranks open at `at` (or with hours we can't read), nearest first. */
export function nearestRanks(file: TaxiRanksFile | null, at: [number, number], when: Date, n = 2, withinM = 1500): (TaxiRank & { m: number; open: boolean | null })[] {
  if (!file?.ranks?.length) return [];
  return file.ranks
    .map((r) => ({ ...r, m: haversine(at, [r.x, r.y]), open: rankOpen(r, when) }))
    .filter((r) => r.open !== false && r.m <= withinM)
    .sort((a, b) => a.m - b.m)
    .slice(0, n);
}

export interface CabwiseFirm {
  name: string;
  phone: string;
  wheelchairCars: number;
  km: number;
}

/** Minicab firms near a point that say they have wheelchair accessible cars (TfL Cabwise, `wc=true`). */
export async function fetchCabwise(at: [number, number], fetchImpl: typeof fetch = fetch, n = 2): Promise<CabwiseFirm[]> {
  const r = await fetchImpl(`https://api.tfl.gov.uk/Cabwise/search?lat=${at[1]}&lon=${at[0]}&wc=true&maxResults=10`);
  if (!r.ok) throw new Error(`TfL Cabwise: HTTP ${r.status}`);
  const j = (await r.json()) as { Operators?: { OperatorList?: { TradingName?: string; OrganisationName?: string; BookingsPhoneNumber?: string; NumberOfVehiclesWheelchair?: number; Distance?: number }[] } };
  return (j.Operators?.OperatorList ?? [])
    .filter((o) => (o.NumberOfVehiclesWheelchair ?? 0) > 0 && o.BookingsPhoneNumber?.trim())
    .map((o) => ({ name: (o.TradingName || o.OrganisationName || "").trim(), phone: o.BookingsPhoneNumber!.trim(), wheelchairCars: o.NumberOfVehiclesWheelchair!, km: o.Distance ?? 0 }))
    .filter((o) => o.name)
    .slice(0, n);
}
