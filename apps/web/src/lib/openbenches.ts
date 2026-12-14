/**
 * OpenBenches (DATA-37, D-095): benches people have photographed, many of them not in
 * OpenStreetMap. Before the router indexes the graph, each one OSM lacks joins the graph's
 * benches, so "More benches" and "a bench at least every…" can count it.
 */
import { haversine, type Amenity, type Graph } from "@causeway/graph";

export interface OpenBenchesFile {
  area: string;
  source: string;
  licence: string;
  builtAt: string;
  benches: { id: number; x: number; y: number; added: string | null }[];
}

/** An OSM bench this close is the same bench. Photos are taken a step or two away. */
const SAME_M = 10;

/**
 * Add the benches OSM doesn't have. Returns how many were added. A bench is already in OSM
 * when an OSM bench carries its id in `openbenches:id` (DATA-49; the OpenBenches API never
 * says), or when an OSM bench stands within SAME_M of it.
 */
export function addOpenBenches(graph: Graph, file: OpenBenchesFile | null): number {
  if (!file?.benches?.length) return 0;
  const osm = (graph.amenities ?? []).filter((a) => a.kind === "bench");
  const linked = new Set(osm.flatMap((a) => (a.details["openbenches:id"]?.value ?? "").split(";").map((v) => Number(v.trim())).filter((n) => n > 0)));
  const CELL = 0.001;
  const key = (x: number, y: number) => `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`;
  const grid = new Map<string, Amenity[]>();
  for (const b of osm) (grid.get(key(b.lon, b.lat)) ?? grid.set(key(b.lon, b.lat), []).get(key(b.lon, b.lat))!).push(b);
  const near = (x: number, y: number) => {
    const gx = Math.floor(x / CELL),
      gy = Math.floor(y / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of grid.get(`${gx + i}:${gy + j}`) ?? []) if (haversine([b.lon, b.lat], [x, y]) <= SAME_M) return true;
    return false;
  };
  let added = 0;
  for (const b of file.benches) {
    if (linked.has(b.id) || near(b.x, b.y)) continue;
    (graph.amenities ??= []).push({
      id: -1_000_000 - b.id,
      lon: b.x,
      lat: b.y,
      kind: "bench",
      wheelchair: { value: null, state: "unknown", source: "none", observedAt: null },
      details: { source: { value: "OpenBenches", state: "reported", source: "crowd", observedAt: b.added, method: `OpenBenches bench ${b.id} (CC BY-SA 4.0)` } },
      osmId: 0,
    });
    added++;
  }
  return added;
}
