/**
 * Phase 1: every Edinburgh journey on the central Edinburgh graph, including
 * the Causewayside demo address. Same invariants as the Old Town spike.
 */
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { applyCouncilFootways, loadSnapshot, type CouncilFootways } from "@causeway/graph/node";
import { PRESETS } from "@causeway/profile";
import { DRY, evaluateEdge, Router, slopeMargin, summarise } from "@causeway/router";
import { EDINBURGH_CENTRAL_JOURNEYS } from "../../../scripts/journeys.js";

const SNAPSHOT = join(import.meta.dirname, "../../../data/snapshots/edinburgh-central.graph.json.gz");
let router: Router;
beforeAll(() => {
  // As the app does: the council's footway surfaces and widths fill what OSM doesn't know (DATA-06).
  const g = loadSnapshot(SNAPSHOT);
  applyCouncilFootways(g, JSON.parse(readFileSync(join(import.meta.dirname, "../../../data/council/edinburgh-central.footways.json"), "utf8")) as CouncilFootways);
  router = new Router(g);
}, 60_000);

describe("central Edinburgh journeys, manual wheelchair", () => {
  for (const j of EDINBURGH_CENTRAL_JOURNEYS) {
    it(j.title, () => {
      const p = PRESETS["manual-wheelchair"];
      const r = router.route(router.snap(j.from.lon, j.from.lat, p), router.snap(j.to.lon, j.to.lat, p), p);
      expect(r).not.toBeNull();
      const s = summarise(r!);
      expect(s.steps).toBe(0);
      // Over the limit only inside LiDAR's measuring margin, and then marked not sure (RES-13, D-113).
      for (const x of r!.steps) {
        const ev = evaluateEdge(x.edge, x.forward, p, DRY);
        const over = ev.reasons.find((q) => q.attr === "incline" && q.kind === "unknown" && /limit/.test(q.detail));
        const v = Math.abs(x.edge.attrs.inclineMax.value ?? 0);
        if (v > p.maxInclineUpPct + slopeMargin(x.edge.lengthM)) throw new Error(`${x.edge.name}: ${v}%`);
        if (v > Math.max(p.maxInclineUpPct, p.maxInclineDownPct) && !over) throw new Error(`${x.edge.name}: ${v}% not marked not sure`);
      }
      if (s.unknownM > 0) expect(s.verdict).toBe("passable-with-unknowns");
      expect(r!.steps.some((x) => x.edge.name === "Cockburn Street")).toBe(false);
    });
  }
});

describe("rest stops", () => {
  it("offers a route with shorter stretches between benches for someone who needs to rest", async () => {
    const { restStats, tradeoffs } = await import("@causeway/router");
    const p = PRESETS.rollator;
    const a = router.snap(-3.1812, 55.9385, p);
    const b = router.snap(-3.1925, 55.9405, p);
    const r = router.route(a, b, p)!;
    const gap = restStats(router.graph, r).longestWithoutBenchM;
    const more = tradeoffs(router, r, a, b, p).find((t) => t.id === "more-benches");
    expect(more).toBeDefined();
    expect(more!.route).not.toBeNull();
    expect(restStats(router.graph, more!.route!).longestWithoutBenchM).toBeLessThan(gap);
    expect(more!.message).toMatch(/bench/);
  });

  it("still finds more benches with Inclusive Mobility's 50 m for a walking stick, which mapped benches rarely meet (DATA-10)", async () => {
    const { restStats, tradeoffs } = await import("@causeway/router");
    const p = PRESETS["walking-stick"];
    expect(p.maxRestIntervalM).toBe(50);
    const a = router.snap(-3.1812, 55.9385, p);
    const b = router.snap(-3.1925, 55.9405, p);
    const r = router.route(a, b, p)!;
    const gap = restStats(router.graph, r).longestWithoutBenchM;
    const more = tradeoffs(router, r, a, b, p).find((t) => t.id === "more-benches");
    expect(more?.route).toBeTruthy();
    expect(restStats(router.graph, more!.route!).longestWithoutBenchM).toBeLessThan(gap);
    expect(more!.message).toMatch(/Longest stretch without a bench \d+ m instead of \d+ m/);
  });
});

describe("alternatives carried on from the best route (SPEED-23)", () => {
  it("finds the same routes as one call with k = 3", () => {
    const p = PRESETS["manual-wheelchair"];
    const key = (rs: { cost: number; steps: { edge: { id: number } }[] }[]) => JSON.stringify(rs.map((r) => [r.cost, r.steps.map((s) => s.edge.id)]));
    for (const j of EDINBURGH_CENTRAL_JOURNEYS.slice(0, 4)) {
      const a = router.snap(j.from.lon, j.from.lat, p);
      const b = router.snap(j.to.lon, j.to.lat, p);
      const memo = { edges: new Map(), nodes: new Map() };
      const first = router.alternatives(a, b, p, DRY, 1, memo);
      expect(first).toHaveLength(1);
      expect(key(router.alternatives(a, b, p, DRY, 3, memo, first[0]))).toBe(key(router.alternatives(a, b, p, DRY, 3)));
    }
  });
});
