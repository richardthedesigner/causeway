import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { isPackedGraph, packGraph, unpackGraph, type Graph } from "../src/index.js";

const ROOT = join(import.meta.dirname, "../../..");
const load = (area: string) => JSON.parse(gunzipSync(readFileSync(join(ROOT, "data/snapshots", `${area}.graph.json.gz`))).toString("utf8")) as Graph;
/** What the app does: pack, write as JSON, parse, unpack. */
const roundTrip = (g: Graph) => {
  const parsed: unknown = JSON.parse(JSON.stringify(packGraph(g)));
  expect(isPackedGraph(parsed)).toBe(true);
  return unpackGraph(parsed as Parameters<typeof unpackGraph>[0]);
};

describe("the packed graph download (SPEED-06, D-097)", () => {
  it("gives back the same graph, for a whole city", () => {
    const g = load("london-jubilee");
    expect(roundTrip(g)).toStrictEqual(load("london-jubilee"));
  });

  it("keeps absent apart from null, in lists by column", () => {
    const rows = Array.from({ length: 12 }, (_, i) => (i % 3 === 0 ? { id: i, name: null } : i % 3 === 1 ? { id: i } : { id: i, name: `n${i}`, extra: true }));
    const g = { meta: {}, nodes: rows, edges: [], entrances: [], amenities: [] } as unknown as Graph;
    expect(roundTrip(g)).toStrictEqual(g);
  });

  it("gives each attribute its own object, so changing one changes no other", () => {
    const attr = () => ({ value: 3, state: "inferred", source: "derived", observedAt: null, method: "m" });
    const g = { meta: {}, nodes: Array.from({ length: 10 }, (_, i) => ({ id: i, ele: attr() })), edges: [], entrances: [], amenities: [] } as unknown as Graph;
    const out = roundTrip(g) as unknown as { nodes: { ele: { value: number } }[] };
    out.nodes[0]!.ele.value = 99;
    expect(out.nodes[1]!.ele.value).toBe(3);
  });

  it("refuses a graph that already uses a marker key", () => {
    const g = { meta: { "~": 1 }, nodes: [], edges: [], entrances: [], amenities: [] } as unknown as Graph;
    expect(() => packGraph(g)).toThrow(/marker|already/);
  });

  it("leaves a plain graph unrecognised, so the app still loads one", () => {
    expect(isPackedGraph(load("london-jubilee"))).toBe(false);
  });
});
