/**
 * Road noise (DATA-42): a preference only, priced for those who ask, and a
 * "Quieter streets" option when a route spends a while beside loud traffic.
 */
import { join } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { loadSnapshot } from "@causeway/graph/node";
import { PRESETS } from "@causeway/profile";
import { DRY, loudCost, loudM, Router, tradeoffs } from "@causeway/router";

const edge = (noiseDb?: number, kind = "footway") => ({ kind, lengthM: 100, noiseDb, attrs: {} }) as never;
const QUIET = { ...PRESETS.walking, loudPer100mS: 60 };

describe("noise cost", () => {
  it("prices loud stretches for those who asked, more as it gets louder", () => {
    expect(loudCost(edge(72), PRESETS.walking)).toBeNull();
    expect(loudCost(edge(60), QUIET)).toBeNull();
    expect(loudCost(edge(65), QUIET)!.seconds).toBe(30);
    expect(loudCost(edge(70), QUIET)!.seconds).toBe(60);
    expect(loudCost(edge(80), QUIET)!.seconds).toBe(90);
    expect(loudCost(edge(), QUIET)).toBeNull();
    expect(loudCost(edge(75, "corridor"), QUIET)).toBeNull();
  });
});

describe("Quieter streets, Canary Wharf", () => {
  let router: Router;
  beforeAll(() => {
    router = new Router(loadSnapshot(join(import.meta.dirname, "../../../data/snapshots/london-jubilee.graph.json.gz")));
  });
  it("offers a way with less of it beside loud traffic", () => {
    const p = PRESETS.walking;
    const from = router.snap(-0.0195, 51.5049, p),
      to = router.snap(-0.0235, 51.5075, p);
    const best = router.route(from, to, p, DRY)!;
    // Make the middle of the chosen way loud, as if it ran beside a main road. The ends are shared by any way there.
    let d = 0;
    for (const s of best.steps) {
      if (d > 100 && d < best.lengthM - 100) s.edge.noiseDb = 72;
      d += s.edge.lengthM;
    }
    const loud = loudM(best);
    expect(loud).toBeGreaterThan(150);
    const t = tradeoffs(router, best, from, to, p, DRY).find((x) => x.id === "quieter");
    expect(t?.route).toBeTruthy();
    expect(loudM(t!.route!)).toBeLessThanOrEqual(loud * 0.7);
    expect(t!.message).toMatch(/beside loud traffic instead of/);
    for (const e of router.graph.edges) delete e.noiseDb;
  });
});
