import { describe, expect, it } from "vitest";
import { attr, LAMPS_METHOD, litFromLamps, unknownAttr, type Graph, type GraphEdge } from "../src/index.js";

// Near Edinburgh: 1 m east is about 1/63,700 of a degree of longitude at 55.95° N; 1 m north 1/111,320.
const LAT = 55.95;
const MX = 1 / (111_320 * Math.cos((LAT * Math.PI) / 180));
const MY = 1 / 111_320;
const attrs = () => ({ incline: unknownAttr(), inclineMax: unknownAttr(), crossSlope: unknownAttr(), surface: unknownAttr(), smoothness: unknownAttr(), width: unknownAttr(), stepCount: unknownAttr(), handrail: unknownAttr(), lit: unknownAttr(), covered: unknownAttr(), wheelchair: unknownAttr() }) as GraphEdge["attrs"];
/** A 100 m east-west footway starting at x = 0. */
const street = (id = 1): GraphEdge => ({ id, from: 1, to: 2, kind: "footway", geometry: [[0, LAT], [100 * MX, LAT]], lengthM: 100, name: "Lamp Lane", level: 0, layer: 0, bridge: false, bidirectional: true, attrs: attrs() });
const graph = (...edges: GraphEdge[]): Graph => ({ meta: { name: "t", bbox: [0, 0, 1, 1], builtAt: "", sources: [] }, nodes: [], edges });
const lamp = (x: number, y = 5): [number, number] => [x * MX, LAT + y * MY];

describe("street lighting from lamp columns (DATA-33)", () => {
  it("lights a street with a lamp every 35 m, 5 m off the line", () => {
    const g = graph(street());
    const r = litFromLamps(g, [lamp(5), lamp(40), lamp(75), lamp(100)]);
    expect(r.lit).toBe(1);
    expect(g.edges[0]!.attrs.lit.value).toBe(true);
    expect(g.edges[0]!.attrs.lit.method).toBe(LAMPS_METHOD);
  });
  it("leaves a street with one lamp at one end unknown, never 'not lit'", () => {
    const g = graph(street());
    litFromLamps(g, [lamp(0)]);
    expect(g.edges[0]!.attrs.lit.state).toBe("unknown");
  });
  it("ignores lamps 40 m away", () => {
    const g = graph(street());
    litFromLamps(g, [lamp(0, 40), lamp(35, 40), lamp(70, 40), lamp(100, 40)]);
    expect(g.edges[0]!.attrs.lit.state).toBe("unknown");
  });
  it("never overrides a mapper's lit tag", () => {
    const e = street();
    e.attrs.lit = attr(false, "reported", "osm", null, "OSM lit tag");
    const g = graph(e);
    litFromLamps(g, [lamp(5), lamp(40), lamp(75), lamp(100)]);
    expect(g.edges[0]!.attrs.lit.value).toBe(false);
  });
});
