/**
 * The USRNs of the pavements near an area's works (DATA-48), for its works file.
 * Reads the area's graph snapshot and its OS Open USRN table (data/places/<area>.usrn.json,
 * from pnpm build:usrn). Either missing: no streets, and the app keeps the distance rule.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadSnapshot } from "@causeway/graph/node";
import { worksStreets, type WorksObservation } from "@causeway/live";

const ROOT = join(import.meta.dirname, "..");

export function streetsFor(area: string, obs: WorksObservation[]): { streets: Record<string, number>; usrnSource: string } | null {
  const usrnPath = join(ROOT, "data/places", `${area}.usrn.json`);
  const snapPath = join(ROOT, "data/snapshots", `${area}.graph.json.gz`);
  if (!existsSync(usrnPath) || !existsSync(snapPath) || !obs.some((o) => o.usrn)) return null;
  const table = JSON.parse(readFileSync(usrnPath, "utf8")) as { source: string; edges: Record<string, number> };
  const g = loadSnapshot(snapPath);
  const streets = worksStreets(obs, g.edges, (i) => {
    const e = g.edges[i]!;
    return e.osmWayId ? `${e.osmWayId}:${e.from}:${e.to}` : null;
  }, table.edges);
  return { streets, usrnSource: table.source };
}
