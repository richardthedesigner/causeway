/**
 * TfL Crowding (DATA-40, survey §4.3): how busy each Tube station on our London
 * network usually is, in 15-minute bands for each day of the week, as a share of
 * that station's own busiest normal time. The app uses it on Tube legs: "usually
 * busy at 08:45; quieter if you leave at 09:30" (apps/web/src/lib/crowding.ts).
 * TfL only publishes it for the Tube, not the DLR.
 *   pnpm build:crowding
 * Writes data/transit/london/crowding.json. Shares are stored as whole per cent.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const net = JSON.parse(readFileSync(join(ROOT, "data/transit/london/network.json"), "utf8")) as { stations: Record<string, { id: string; name: string; mode: string }> };
const DAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;

interface Profile {
  daysOfWeek?: { dayOfWeek: string; timeBands: { timeBand: string; percentageOfBaseLine: number }[] }[];
}

const stations: Record<string, { name: string; days: Record<string, number[]> }> = {};
for (const s of Object.values(net.stations).filter((x) => x.mode === "tube")) {
  const res = await fetch(`https://api.tfl.gov.uk/crowding/${s.id}`);
  if (!res.ok) {
    console.warn(`${s.name}: HTTP ${res.status}, skipped`);
    continue;
  }
  const p = (await res.json()) as Profile;
  const days: Record<string, number[]> = {};
  for (const d of p.daysOfWeek ?? []) {
    if (!DAYS.includes(d.dayOfWeek as (typeof DAYS)[number]) || d.timeBands.length !== 96) continue;
    days[d.dayOfWeek] = d.timeBands.map((b) => Math.round(b.percentageOfBaseLine * 100));
  }
  if (Object.keys(days).length !== 7) {
    console.warn(`${s.name}: no full week of crowding data, skipped`);
    continue;
  }
  stations[s.id] = { name: s.name, days };
}
writeFileSync(
  join(ROOT, "data/transit/london/crowding.json"),
  JSON.stringify({ source: "TfL Unified API (Crowding)", licence: "Powered by TfL Open Data", builtAt: new Date().toISOString().slice(0, 10), bands: "96 bands of 15 minutes from 00:00, London time; % of the station's usual busiest", stations }),
);
console.log(`crowding: ${Object.keys(stations).length} Tube stations`);
