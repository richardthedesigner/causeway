/**
 * Defra's road noise maps (DATA-42, D-099): LAeq,16h beside each outdoor edge,
 * keyed "<osm way>:<from node>:<to node>". Set on the graph when the city loads,
 * so the router can offer "Quieter streets". Never written into the OSM-derived graph (D-008).
 */
import type { Graph } from "@causeway/graph";

export interface NoiseFile {
  area: string;
  source: string;
  licence: string;
  metric: string;
  builtAt: string;
  edges: Record<string, number>;
}

/** Set noiseDb on the edges the file covers. Returns how many. */
export function applyNoise(graph: Graph, file: NoiseFile | null): number {
  if (!file?.edges) return 0;
  let n = 0;
  for (const e of graph.edges) {
    if (!e.osmWayId) continue;
    const db = file.edges[`${e.osmWayId}:${e.from}:${e.to}`];
    if (db != null) (e.noiseDb = db), n++;
  }
  return n;
}
