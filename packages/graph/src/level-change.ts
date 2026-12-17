/**
 * DATA-36, D-113. Find LiDAR slopes that are a change of level, not a slope, and mark them unknown.
 *
 * Where a deck, podium, quay wall or retaining wall meets lower ground, a bare-earth model
 * steps from one level to the other. Sampled along a footway, that step reads as a short,
 * very steep pitch on an otherwise level stretch: Canary Wharf's Upper Bank Street reads 26%
 * downhill. A hill reads differently: the steepness carries on past its steepest 10 m.
 *
 * A stretch is a change of level when all three hold:
 * - its steepest 10 m is steeper than 1 in 12 (8.3%), the steepest any step-free design
 *   standard allows (DfT, Inclusive Mobility, 2021, section 4.3; Approved Document M, Table 1.1);
 * - that 10 m climbs or drops at least 0.5 m, the most one ramp flight may rise before a
 *   landing (Approved Document M, Table 1.1; BS 8300-1:2018). Less than that is kerb and
 *   ramp scale, which the slope rule already handles;
 * - over 50 m of the same line the gradient is under a quarter of the steepest 10 m's: the
 *   height is gained in one short place on otherwise level ground, not across a hill. A stretch
 *   under 50 m is extended along the straightest ground either side, cut at 25 m each way. A
 *   longer stretch uses its own two ends in a snapshot, which doesn't keep where along it the
 *   steepest 10 m sits. At build, profileLevelChange also reads the 50 m around the step
 *   (DATA-55). Either test marks it: the end-to-end test catches a deck the model dips under
 *   (down and back up), the profile test a step whose stretch's two ends read as a hill.
 *
 * What this can't tell apart: a real isolated pitch under about 12.5 m with level ground either
 * side reads the same as a step between levels, so it is marked not known too. Not passable,
 * not a barrier: a careful person still pays the unknown-gradient risk. The 50 m and the quarter
 * are our calibration, not a standard (D-113): a clean step inside 10 m reads as a fifth over
 * 50 m; a short steep street like the foot of Pilgrim Street reads as about a third and stays a slope.
 *
 * A bridge or deck edge isn't sampled: it takes a gradient from the heights at its two ends
 * (terrain.ts). On ground with more than one level one end can read the ground below, so an
 * interpolated gradient steeper than 1 in 12 is marked not known too.
 *
 * We can't tell from the model whether the level change is a ramp, steps or nothing at all,
 * so the honest answer is "not known" until someone looks. Browser-safe: it reads only
 * the graph, so it runs on committed snapshots without the LiDAR (scripts/mark-level-changes.ts).
 */
import { unknownAttr } from "./attribute.js";
import type { Graph, GraphEdge } from "./schema.js";

/** Steeper than 1 in 12, which no step-free standard allows. */
export const LEVEL_CHANGE_MIN_PCT = 8.3;
/** One ramp flight's maximum rise before a landing, metres. */
export const LEVEL_CHANGE_MIN_RISE_M = 0.5;
/** The stretch the steepest 10 m is compared with, metres. */
export const LEVEL_CHANGE_SPAN_M = 50;
/** The stretch's gradient must be under this share of the steepest 10 m's. */
export const LEVEL_CHANGE_SHARE = 0.25;
/** The steepest-window length the terrain step uses (terrain.ts). */
const WINDOW_M = 10;
/** Under this, terrain.ts measures across a 5 m baseline centred on the stretch. */
const SHORT_EDGE_M = 5;

export const LEVEL_CHANGE_METHOD = "LiDAR reads a change of level here (deck, podium, quay or retaining wall), not a slope; needs survey (DATA-36)";

export interface ProfileLevelChange {
  /** Where the step's 10 m starts along the stretch, metres. */
  at: number;
  /** The steepest 10 m elsewhere on the stretch, percent; null when nothing else is 10 m long. */
  restMax: number | null;
}

/**
 * DATA-55. The same test as isLevelChange, read at build from a stretch's own 1 m profile (`d` metres
 * along, `z` heights), so a stretch of 50 m or more is judged over the 50 m around its steepest 10 m,
 * not end to end. Returns where the step sits and what the rest of the stretch reads, or null for a
 * slope. Shorter stretches return null: they need their neighbours (isLevelChange).
 */
export function profileLevelChange(d: number[], z: number[]): ProfileLevelChange | null {
  const total = d[d.length - 1]!;
  if (total < LEVEL_CHANGE_SPAN_M) return null;
  const win = (i0: number, skip: (a: number, b: number) => boolean) => {
    let best: { g: number; i: number; j: number } | null = null;
    for (let i = 0, j = 0; i < z.length; i++) {
      while (j < z.length - 1 && d[j]! - d[i]! < WINDOW_M) j++;
      if (d[j]! - d[i]! < WINDOW_M * 0.95) break;
      if (i < i0 || skip(d[i]!, d[j]!)) continue;
      const g = ((z[j]! - z[i]!) / (d[j]! - d[i]!)) * 100;
      if (!best || Math.abs(g) > Math.abs(best.g)) best = { g, i, j };
    }
    return best;
  };
  const top = win(0, () => false);
  if (!top) return null;
  const steepest = Math.abs(top.g);
  if (steepest <= LEVEL_CHANGE_MIN_PCT) return null;
  if (Math.abs(z[top.j]! - z[top.i]!) < LEVEL_CHANGE_MIN_RISE_M) return null;
  // The 50 m of this stretch centred on the step, slid inside the stretch at its ends.
  const mid = (d[top.i]! + d[top.j]!) / 2;
  const a = Math.min(Math.max(0, mid - LEVEL_CHANGE_SPAN_M / 2), total - LEVEL_CHANGE_SPAN_M);
  const b = a + LEVEL_CHANGE_SPAN_M;
  const stretch = (Math.abs(heightAt(d, z, b) - heightAt(d, z, a)) / LEVEL_CHANGE_SPAN_M) * 100;
  if (stretch >= steepest * LEVEL_CHANGE_SHARE) return null;
  // The rest: windows clear of the step by 5 m either side.
  const s0 = d[top.i]! - WINDOW_M / 2;
  const s1 = d[top.j]! + WINDOW_M / 2;
  const rest = win(0, (x, y) => y > s0 && x < s1);
  // Half as steep again elsewhere on the same stretch: that is a hill with a steep part, not one isolated step.
  if (rest && Math.abs(rest.g) > steepest / 2) return null;
  return { at: Math.round(d[top.i]!), restMax: rest ? Math.round(rest.g * 10) / 10 : null };
}

function heightAt(d: number[], z: number[], x: number): number {
  let i = 0;
  while (i < d.length - 2 && d[i + 1]! < x) i++;
  const span = d[i + 1]! - d[i]!;
  return span > 0 ? z[i]! + ((z[i + 1]! - z[i]!) * (x - d[i]!)) / span : z[i]!;
}

const offGround = (e: GraphEdge) =>
  e.bridge || e.layer !== 0 || e.level !== 0 || e.kind === "elevator" || e.kind === "escalator" || e.kind === "corridor" || e.kind === "steps";

const RAD = Math.PI / 180;
/** Bearing of a→b on a local flat projection, radians. */
function bearing(a: [number, number], b: [number, number]): number {
  const x = (b[0] - a[0]) * Math.cos(((a[1] + b[1]) / 2) * RAD);
  const y = b[1] - a[1];
  return Math.atan2(y, x);
}
const turn = (a: number, b: number) => {
  const d = Math.abs(a - b) % (2 * Math.PI);
  return d > Math.PI ? 2 * Math.PI - d : d;
};

export interface LevelChangeResult {
  marked: number;
  /** Edge ids marked, for reports and tests. */
  edges: number[];
}

/** Is this edge's LiDAR slope a change of level? Exported for tests and reports. */
export function isLevelChange(g: Graph, e: GraphEdge, index: Index = indexGraph(g)): boolean {
  const a = e.attrs;
  if (a.inclineMax.state === "unknown" || a.inclineMax.value === null) return false;
  // A bridge or deck takes its gradient from the model's heights at each end. Steeper than
  // 1 in 12, one end has read the ground below the structure, not the structure.
  if (offGround(e)) return e.kind !== "steps" && a.inclineMax.source === "derived" && !!a.inclineMax.method?.startsWith("interpolated") && Math.abs(a.inclineMax.value) > LEVEL_CHANGE_MIN_PCT;
  // Only LiDAR readings: an interpolated or mapped gradient isn't the model's step.
  if (a.inclineMax.source === "osm" || a.inclineMax.source === "derived" || a.inclineMax.method?.startsWith("interpolated")) return false;
  const steepest = Math.abs(a.inclineMax.value);
  if (steepest <= LEVEL_CHANGE_MIN_PCT) return false;
  if ((steepest * Math.min(WINDOW_M, e.lengthM)) / 100 < LEVEL_CHANGE_MIN_RISE_M) return false;
  const z0 = index.ele.get(e.from);
  const z1 = index.ele.get(e.to);
  if (z0 == null || z1 == null) return false;
  // Under 5 m the terrain step reads across a 5 m baseline centred on the stretch (terrain.ts),
  // which can reach past its ends onto another level. If its own two ends are nearly level, it did.
  if (e.lengthM < SHORT_EDGE_M && Math.abs(z1 - z0) < ((steepest * e.lengthM) / 100) * LEVEL_CHANGE_SHARE) return true;
  let length = e.lengthM;
  let za = z0;
  let zb = z1;
  if (length < LEVEL_CHANGE_SPAN_M) {
    const geo = e.geometry;
    if (geo.length < 2) return false;
    const need = (LEVEL_CHANGE_SPAN_M - length) / 2;
    const back = extend(index, e.from, e, bearing(geo[1]!, geo[0]!), need);
    const ahead = extend(index, e.to, e, bearing(geo[geo.length - 2]!, geo[geo.length - 1]!), need);
    za = back.z;
    zb = ahead.z;
    length += back.m + ahead.m;
  }
  // Too little line either side to judge: leave the reading as it is.
  if (length < LEVEL_CHANGE_SPAN_M * 0.75) return false;
  const stretch = (Math.abs(zb - za) / length) * 100;
  return stretch < steepest * LEVEL_CHANGE_SHARE;
}

interface Index {
  ele: Map<number, number | null>;
  adj: Map<number, GraphEdge[]>;
}

function indexGraph(g: Graph): Index {
  const ele = new Map<number, number | null>();
  for (const n of g.nodes) ele.set(n.id, n.ele.value);
  const adj = new Map<number, GraphEdge[]>();
  for (const e of g.edges) {
    if (offGround(e)) continue;
    for (const v of [e.from, e.to]) {
      const l = adj.get(v);
      if (l) l.push(e);
      else adj.set(v, [e]);
    }
  }
  return { ele, adj };
}

/** Walk on along the straightest ground edge (under 45°) until `need` metres; the elevation reached and metres walked. */
function extend(index: Index, node: number, from: GraphEdge, dir: number, need: number): { z: number; m: number } {
  let cur = node;
  let prev = from;
  let m = 0;
  let heading = dir;
  while (m < need) {
    let best: { e: GraphEdge; geo: [number, number][] } | null = null;
    let bestTurn = Math.PI / 4;
    for (const f of index.adj.get(cur) ?? []) {
      if (f === prev) continue;
      const geo = f.from === cur ? f.geometry : [...f.geometry].reverse();
      if (geo.length < 2 || f.lengthM <= 0) continue;
      const t = turn(bearing(geo[0]!, geo[1]!), heading);
      if (t < bestTurn) {
        bestTurn = t;
        best = { e: f, geo };
      }
    }
    if (!best) break;
    const next = best.e.from === cur ? best.e.to : best.e.from;
    const zNext = index.ele.get(next);
    if (zNext == null) break;
    // Stop exactly at `need`: a long neighbour must not dilute the stretch.
    const left = need - m;
    if (best.e.lengthM > left) {
      const z = index.ele.get(cur)!;
      return { z: z + (zNext - z) * (left / best.e.lengthM), m: need };
    }
    m += best.e.lengthM;
    prev = best.e;
    cur = next;
    heading = bearing(best.geo[best.geo.length - 2]!, best.geo[best.geo.length - 1]!);
  }
  return { z: index.ele.get(cur)!, m };
}

/** Mark every change-of-level edge's gradient and cross-slope unknown. Idempotent. */
export function markLevelChanges(g: Graph): LevelChangeResult {
  const index = indexGraph(g);
  // Decide on the graph as read, then mark, so one marked edge can't change its neighbours' verdicts.
  const hits = g.edges.filter((e) => isLevelChange(g, e, index));
  for (const e of hits) {
    e.attrs.incline = { ...unknownAttr(), method: LEVEL_CHANGE_METHOD };
    e.attrs.inclineMax = { ...unknownAttr(), method: LEVEL_CHANGE_METHOD };
    e.attrs.crossSlope = { ...unknownAttr(), method: LEVEL_CHANGE_METHOD };
  }
  return { marked: hits.length, edges: hits.map((e) => e.id) };
}
