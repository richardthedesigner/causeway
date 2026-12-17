/**
 * DATA-33. Street lighting from mapped lamp columns (OSM highway=street_lamp).
 *
 * Where nobody tagged a way `lit`, the lamps beside it still say whether it is lit. Edinburgh's
 * council lamp columns were imported into OSM under the OGL, so its centre has most of them;
 * elsewhere lamps are mapped by hand and patchily.
 *
 * A stretch counts as lit when a lamp stands within 25 m of every point along it, checked every
 * 10 m, allowing one gap in five. The 25 m is half the widest column spacing UK practice uses
 * on residential roads (about 6 times a 5 to 6 m mounting height, BS 5489-1:2020 and its
 * lighting classes), so a point between two columns is still in the light of one. Our calibration,
 * not a standard: testers can check it on dark walks (FEAT-43).
 *
 * Never "not lit": a lamp nobody mapped is far likelier than a dark street, so no lamps leaves
 * the stretch unknown. Only fills `lit` where OSM has no lit tag; a mapper's tag always wins.
 */
import { attr } from "./attribute.js";
import type { Graph, GraphEdge } from "./schema.js";

export const LAMP_REACH_M = 25;
const STEP_M = 10;
/** Share of points along the stretch that must be within reach of a lamp. */
const COVER = 0.8;
export const LAMPS_METHOD = `street lamps mapped within ${LAMP_REACH_M} m along it (OSM highway=street_lamp), DATA-33`;

const INDOORS = new Set<GraphEdge["kind"]>(["elevator", "escalator", "corridor"]);

export interface LampsResult {
  lamps: number;
  /** Edges with no lit tag before. */
  untagged: number;
  /** Of those, edges now lit from the lamps. */
  lit: number;
}

/** Fill `lit` from lamp positions ([lon, lat]) on edges that have no lit tag. */
export function litFromLamps(g: Graph, lamps: [number, number][], observedAt: string | null = null): LampsResult {
  if (!lamps.length) return { lamps: 0, untagged: 0, lit: 0 };
  // A grid of about 25 m cells in degrees at this latitude, so each point checks only nearby lamps.
  const lat0 = lamps[0]![1];
  const ky = 111_320;
  const kx = ky * Math.cos((lat0 * Math.PI) / 180);
  const cell = LAMP_REACH_M;
  const grid = new Map<string, [number, number][]>();
  const key = (x: number, y: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  for (const [lon, lat] of lamps) {
    const p: [number, number] = [lon * kx, lat * ky];
    const k = key(p[0], p[1]);
    const l = grid.get(k);
    if (l) l.push(p);
    else grid.set(k, [p]);
  }
  const near = (x: number, y: number) => {
    const cx = Math.floor(x / cell);
    const cy = Math.floor(y / cell);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const [lx, ly] of grid.get(`${cx + i},${cy + j}`) ?? []) if ((lx - x) ** 2 + (ly - y) ** 2 <= LAMP_REACH_M ** 2) return true;
    return false;
  };
  let untagged = 0;
  let lit = 0;
  for (const e of g.edges) {
    if (e.attrs.lit.state !== "unknown" || INDOORS.has(e.kind) || e.attrs.covered.value === true || e.geometry.length < 2) continue;
    untagged++;
    let points = 0;
    let covered = 0;
    for (let s = 0; s < e.geometry.length - 1; s++) {
      const [ax, ay] = [e.geometry[s]![0] * kx, e.geometry[s]![1] * ky];
      const [bx, by] = [e.geometry[s + 1]![0] * kx, e.geometry[s + 1]![1] * ky];
      const len = Math.hypot(bx - ax, by - ay);
      const n = Math.max(1, Math.ceil(len / STEP_M));
      // Each segment's start, and the stretch's last point once at the end.
      for (let i = 0; i < n; i++) {
        points++;
        if (near(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) covered++;
      }
    }
    const [lx, ly] = [e.geometry.at(-1)![0] * kx, e.geometry.at(-1)![1] * ky];
    points++;
    if (near(lx, ly)) covered++;
    if (covered >= points * COVER) {
      e.attrs.lit = attr(true, "inferred", "osm", observedAt, LAMPS_METHOD);
      lit++;
    }
  }
  return { lamps: lamps.length, untagged, lit };
}
