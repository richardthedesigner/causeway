import { describe, expect, it } from "vitest";
import type { Graph } from "@causeway/graph";
import { Router } from "@causeway/router";
import { addOpenBenches, type OpenBenchesFile } from "../src/lib/openbenches";

const graph = (): Graph =>
  ({
    meta: {} as Graph["meta"],
    nodes: [],
    edges: [],
    amenities: [
      { id: 1, lon: -3.19, lat: 55.94, kind: "bench", wheelchair: { value: null, state: "unknown", source: "none", observedAt: null }, details: {}, osmId: 1 },
      // OSM says this one is OpenBenches bench 12, though the photo's position is about 55 m away (DATA-49).
      { id: 2, lon: -3.2009, lat: 55.942, kind: "bench", wheelchair: { value: null, state: "unknown", source: "none", observedAt: null }, details: { "openbenches:id": { value: "12", state: "reported", source: "osm", observedAt: null } }, osmId: 2 },
    ],
  }) as unknown as Graph;

const file = (benches: OpenBenchesFile["benches"]): OpenBenchesFile => ({ area: "edinburgh-central", source: "OpenBenches", licence: "CC BY-SA 4.0", builtAt: "2026-12-13", benches });

describe("OpenBenches (DATA-37)", () => {
  it("adds benches OSM lacks and skips ones it has", () => {
    const g = graph();
    const n = addOpenBenches(
      g,
      file([
        { id: 10, x: -3.19005, y: 55.94002, added: "2020-01-01" }, // about 4 m from the OSM bench
        { id: 11, x: -3.195, y: 55.941, added: "2021-05-02" }, // a new bench
        { id: 12, x: -3.2, y: 55.942, added: null }, // OSM tags it openbenches:id=12
      ]),
    );
    expect(n).toBe(1);
    const added = g.amenities!.filter((a) => a.osmId === 0);
    expect(added).toHaveLength(1);
    expect(added[0]).toMatchObject({ kind: "bench", lon: -3.195, lat: 55.941 });
    expect(added[0]!.details.source?.method).toContain("CC BY-SA 4.0");
    expect(added[0]!.details.source?.observedAt).toBe("2021-05-02");
  });

  it("does nothing without a file", () => {
    const g = graph();
    expect(addOpenBenches(g, null)).toBe(0);
    expect(g.amenities).toHaveLength(2);
  });

  it("gives added benches ids that can't meet OSM's or the Toilet Map's", () => {
    const g = graph();
    addOpenBenches(g, file([{ id: 5, x: -3.2, y: 55.95, added: null }]));
    expect(g.amenities![2]!.id).toBe(-1_000_005);
  });

  it("is a bench the router counts", () => {
    const g = graph();
    addOpenBenches(g, file([{ id: 5, x: -3.2, y: 55.95, added: null }]));
    expect(() => new Router(g)).not.toThrow();
  });
});
