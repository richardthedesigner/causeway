/**
 * TfL taxi ranks (DATA-43, survey §4.3), cut to the London area. Every licensed
 * London black cab carries a ramp and takes a wheelchair, so a rank is the "never
 * a dead end" fallback when no route fits (apps/web/src/lib/taxi.ts, D-098).
 *   pnpm build:taxis
 * Writes data/places/london-jubilee.taxi-ranks.json. Working ranks only: rest and
 * refreshment ranks are for drivers on a break.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { AREAS } from "./areas.js";

const ROOT = join(import.meta.dirname, "..");
const area = AREAS["london-jubilee"]!;
/** A little past the area's edge: a rank just outside is still the nearest for some starts. */
const PAD = 0.005;

interface TflPlace {
  id: string;
  commonName: string;
  lat: number;
  lon: number;
  additionalProperties: { key: string; value: string }[];
}

const res = await fetch("https://api.tfl.gov.uk/Place/Type/TaxiRank");
if (!res.ok) throw new Error(`TfL taxi ranks: HTTP ${res.status}`);
const all = (await res.json()) as TflPlace[];
const [x0, y0, x1, y1] = area.bbox;
const ranks = all
  .filter((p) => p.lon >= x0 - PAD && p.lon <= x1 + PAD && p.lat >= y0 - PAD && p.lat <= y1 + PAD)
  .map((p) => {
    const prop = (k: string) => p.additionalProperties.find((a) => a.key === k)?.value ?? null;
    // Some ranks have several sets of hours (NumberOfSpaces_1, _2…): keep each.
    const hours: { days: string; times: string; spaces: number | null }[] = [];
    for (const s of ["", "_1", "_2", "_3"]) {
      const days = prop(`OperationDays${s}`),
        times = prop(`OperationTimes${s}`);
      if (days && times) hours.push({ days, times, spaces: Number(prop(`NumberOfSpaces${s}`)) || null });
    }
    return { id: p.id, name: p.commonName, x: Math.round(p.lon * 1e6) / 1e6, y: Math.round(p.lat * 1e6) / 1e6, type: prop("RankType"), station: prop("StationAtcoCode"), hours };
  })
  .filter((r) => r.type?.toLowerCase() === "working")
  .map(({ type: _t, ...r }) => r);
writeFileSync(join(ROOT, "data/places/london-jubilee.taxi-ranks.json"), JSON.stringify({ area: area.name, source: "TfL Unified API (Place/Type/TaxiRank)", licence: "Powered by TfL Open Data", builtAt: new Date().toISOString().slice(0, 10), ranks }));
console.log(`london-jubilee: ${ranks.length} working taxi ranks`);
