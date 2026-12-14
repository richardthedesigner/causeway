import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { isPackedGraph, isPackedPlaces, orderAddresses, packGraph, packPlaces, unpackGraph, unpackPlaces, type Graph } from "../src/index.js";

const ROOT = join(import.meta.dirname, "../../..");
const load = (area: string) => JSON.parse(gunzipSync(readFileSync(join(ROOT, "data/snapshots", `${area}.graph.json.gz`))).toString("utf8")) as Graph;
/** What the app does: pack, write as JSON, parse, unpack. */
const roundTrip = (g: Graph) => {
  const parsed: unknown = JSON.parse(JSON.stringify(packGraph(g)));
  expect(isPackedGraph(parsed)).toBe(true);
  return unpackGraph(parsed as Parameters<typeof unpackGraph>[0]);
};

describe("the packed graph download (SPEED-06, D-102)", () => {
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

describe("the packed search index download (SPEED-05, D-103)", () => {
  const index = (area: string) => JSON.parse(gunzipSync(readFileSync(join(ROOT, "data/places", `${area}.json.gz`))).toString("utf8")) as Record<string, unknown>;
  const trip = (i: Record<string, unknown>) => {
    const parsed: unknown = JSON.parse(JSON.stringify(packPlaces(i)));
    expect(isPackedPlaces(parsed)).toBe(true);
    expect(isPackedGraph(parsed)).toBe(false);
    return unpackPlaces(parsed as Parameters<typeof unpackPlaces>[0]);
  };

  it.each(["edinburgh-central", "newcastle-gateshead", "london-jubilee"])("gives back the same index, coordinates exact, for %s", (area) => {
    expect(trip(index(area))).toStrictEqual(index(area));
  });

  it("keeps the order of rows, which search uses to break ties", () => {
    const rows = Array.from({ length: 10 }, (_, i) => ({ n: `${10 - i} High Street`, pc: null, x: Number((-3.1 - i / 1000).toFixed(6)), y: Number((55.9 + ((i * 7) % 10) / 1e6).toFixed(6)) }));
    expect(trip({ area: "t", zones: [], places: [], addresses: rows, postcodes: [] })).toStrictEqual({ area: "t", zones: [], places: [], addresses: rows, postcodes: [] });
  });

  it("refuses a coordinate past six decimal places rather than round it", () => {
    expect(() => packPlaces({ addresses: [{ n: "1 A Street", x: -3.1234567, y: 55.9 }] })).toThrow(/six decimal/);
  });

  it("is not mistaken for an unpacked index", () => {
    expect(isPackedPlaces(index("london-jubilee"))).toBe(false);
  });
});

describe("addresses by street (SPEED-22, D-104)", () => {
  it("groups each street, ignoring house numbers however they are written, then goes south to north", () => {
    const a = (n: string, y: number) => ({ n, pc: null, x: -3.19, y });
    const list = [a("41 - 43 Grove Street", 55.94), a("2 Abbey Lane", 55.96), a("13A; 14 Grange Court", 55.93), a("1 Abbey Lane", 55.95), a("7 Grove Street", 55.92)];
    expect(orderAddresses(list).map((r) => r.n)).toEqual(["1 Abbey Lane", "2 Abbey Lane", "13A; 14 Grange Court", "7 Grove Street", "41 - 43 Grove Street"]);
    expect(list[0]!.n).toBe("41 - 43 Grove Street");
  });
});
