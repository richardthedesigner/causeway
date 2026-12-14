/**
 * OpenBenches (CC BY-SA 4.0; DATA-37, survey §4.4), cut to each area: benches people
 * have photographed, many of them not in OpenStreetMap. The app adds the ones OSM lacks
 * as rest stops (apps/web/src/lib/openbenches.ts, D-095).
 *   pnpm build:benches
 * Writes data/places/<area>.openbenches.json. Only position, id and date: inscriptions
 * name private people and add nothing to a route, so they stay out.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { AREAS } from "./areas.js";
import { haversine } from "@causeway/graph";

const ROOT = join(import.meta.dirname, "..");
const API = "https://openbenches.org/api/nearest/";

interface Feature {
  id: number | string;
  geometry: { coordinates: [number, number] };
  properties?: { created_at?: string; osmID?: number | string | null };
}

for (const a of Object.values(AREAS)) {
  const [x0, y0, x1, y1] = a.bbox;
  const lat = (y0 + y1) / 2,
    lon = (x0 + x1) / 2;
  // A circle round the box, in km, then cut back to the box. Without a limit the API returns only the nearest 20.
  const km = Math.ceil(haversine([x0, y0], [x1, y1]) / 2 / 1000 + 1);
  const res = await fetch(`${API}?latitude=${lat}&longitude=${lon}&distance=${km}&created=true&limit=5000`);
  if (!res.ok) throw new Error(`OpenBenches: HTTP ${res.status} for ${a.name}`);
  const fc = (await res.json()) as { features: Feature[] };
  const benches = fc.features
    .filter((f) => {
      const [x, y] = f.geometry.coordinates;
      return x >= x0 && x <= x1 && y >= y0 && y <= y1;
    })
    .map((f) => ({
      id: Number(f.id),
      x: Math.round(f.geometry.coordinates[0] * 1e6) / 1e6,
      y: Math.round(f.geometry.coordinates[1] * 1e6) / 1e6,
      added: f.properties?.created_at?.slice(0, 10) ?? null,
      // Already in OSM: the graph has it, so the app skips it.
      osm: f.properties?.osmID ? true : undefined,
    }));
  writeFileSync(join(ROOT, "data/places", `${a.name}.openbenches.json`), JSON.stringify({ area: a.name, source: "OpenBenches", licence: "CC BY-SA 4.0. OpenBenches contributors", builtAt: new Date().toISOString().slice(0, 10), benches }));
  console.log(`${a.name}: ${benches.length} benches (${benches.filter((b) => b.osm).length} already in OSM)`);
}
