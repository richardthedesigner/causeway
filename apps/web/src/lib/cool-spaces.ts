/**
 * The GLA's Cool Spaces (DATA-45, D-098): venues open to everyone to rest out of
 * the heat. Each joins search as a place with what the venue told the GLA: wheelchair
 * access, toilets, drinking water, seating and hours. During a heat health alert the
 * route names the ones close to it. Tier 1 venues meet the GLA's access and hours
 * criteria; tier 2 may not.
 */
import type { Index } from "./search";
import { makeEntry } from "./search";

export interface CoolSpacesFile {
  area: string;
  source: string;
  licence: string;
  updated: string;
  builtAt: string;
  spaces: {
    id: string;
    name: string;
    org: string | null;
    address: string;
    x: number;
    y: number;
    tier: 1 | 2 | null;
    wheelchair: boolean | null;
    toilets: "yes" | "nearby" | "no" | null;
    water: boolean | null;
    seating: boolean | null;
    free: boolean | null;
    hours: string | null;
    cooling: string | null;
  }[];
}

/** What the venue says, in the app's words. Wheelchair access first: it decides whether the place is any use. */
export function coolFacts(s: CoolSpacesFile["spaces"][number]): string[] {
  const out: string[] = [];
  if (s.wheelchair === true) out.push("Wheelchair accessible, the venue says");
  else if (s.wheelchair === false) out.push("Not wheelchair accessible, the venue says");
  if (s.toilets === "yes") out.push("Toilets");
  else if (s.toilets === "nearby") out.push("Toilets a short walk away, signposted");
  else if (s.toilets === "no") out.push("No toilets");
  if (s.water) out.push("Free drinking water");
  if (s.seating) out.push("Seats to rest");
  if (s.free === false) out.push("May charge");
  if (s.hours) out.push(`Open: ${s.hours}`);
  if (s.address) out.push(s.address);
  return out;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const monthYear = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1] ?? ""} ${d.slice(0, 4)}`.trim();

/** Search rank: after OSM's own places of the same name, before streets far away. */
const RANK = 2.4;

/** Add each Cool Space to search. Returns how many were added. */
export function mergeCoolSpaces(index: Index, file: CoolSpacesFile | null): number {
  if (!file?.spaces?.length) return 0;
  for (const s of file.spaces) {
    const facts = coolFacts(s);
    index.entries.push(
      makeEntry(
        { id: `cool:${s.id}`, name: s.name, kind: `Cool Space${s.tier ? `, tier ${s.tier}` : ""}`, lon: s.x, lat: s.y, venue: true, facts: facts.length ? facts : undefined, factsSource: `Greater London Authority Cool Spaces, updated ${monthYear(file.updated)}` },
        RANK,
        "cool space spaces heat refuge shade",
        "cool_space",
        s.wheelchair === null ? {} : { wheelchair: s.wheelchair ? "yes" : "no" },
      ),
    );
  }
  return file.spaces.length;
}

/** Cool Spaces within `withinM` of the route, nearest to the line first; wheelchair-accessible ones only for `wheeled`. */
export function coolSpacesNear(index: Index | null, coords: [number, number][], withinM = 250, wheeled = false): { name: string; m: number; facts: string[] }[] {
  if (!index || coords.length < 2) return [];
  const k = Math.cos((coords[0]![1] * Math.PI) / 180);
  const out: { name: string; m: number; facts: string[] }[] = [];
  for (const e of index.entries) {
    if (e.cat !== "cool_space") continue;
    if (wheeled && e.access?.wheelchair === "no") continue;
    const { lon, lat } = e.place;
    let best = Infinity;
    for (let i = 0; i < coords.length - 1; i++) {
      const a = coords[i]!,
        b = coords[i + 1]!;
      const ax = (a[0] - lon) * k,
        ay = a[1] - lat,
        dx = (b[0] - a[0]) * k,
        dy = b[1] - a[1];
      const len2 = dx * dx + dy * dy;
      const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
      best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy) * 111_320);
    }
    if (best <= withinM) out.push({ name: e.place.name, m: Math.round(best), facts: e.place.facts ?? [] });
  }
  return out.sort((a, b) => a.m - b.m).slice(0, 3);
}
