import { describe, expect, it } from "vitest";
import { attr, isLevelChange, LEVEL_CHANGE_METHOD, markLevelChanges, profileLevelChange, unknownAttr, type Graph, type GraphEdge, type GraphNode } from "../src/index.js";

// A straight east-west line of 20 m edges. Heights per node; the middle edge carries the LiDAR reading under test.
const M = 1 / 111_320;
const node = (id: number, x: number, z: number): GraphNode => ({ id, lon: x * M, lat: 0, ele: attr(z, "inferred", "lidar-england", null), level: 0, kind: "junction" });
const attrs = () => ({ incline: unknownAttr(), inclineMax: unknownAttr(), crossSlope: unknownAttr(), surface: unknownAttr(), smoothness: unknownAttr(), width: unknownAttr(), stepCount: unknownAttr(), handrail: unknownAttr(), lit: unknownAttr(), covered: unknownAttr(), wheelchair: unknownAttr() }) as GraphEdge["attrs"];
const edge = (id: number, from: GraphNode, to: GraphNode, mean: number, max: number, source: "lidar-england" | "osm" = "lidar-england"): GraphEdge => {
  const a = attrs();
  a.incline = attr(mean, "inferred", source, null);
  a.inclineMax = attr(max, "inferred", source, null);
  a.crossSlope = attr(1, "inferred", source, null);
  const lengthM = Math.abs(to.lon - from.lon) / M;
  return { id, from: from.id, to: to.id, kind: "footway", geometry: [[from.lon, from.lat], [to.lon, to.lat]], lengthM, name: "Test Walk", level: 0, layer: 0, bridge: false, bidirectional: true, attrs: a };
};

/** Five 20 m edges; heights at x = 0, 20, ..., 100; the middle edge (40 to 60 m) reads `max` at its steepest. */
function line(z: number[], max: number, source: "lidar-england" | "osm" = "lidar-england"): Graph {
  const nodes = z.map((h, i) => node(i + 1, i * 20, h));
  const edges = nodes.slice(1).map((n, i) => {
    const from = nodes[i]!;
    const mean = ((n.ele.value! - from.ele.value!) / 20) * 100;
    return edge(i + 1, from, n, mean, i === 2 ? max : mean, source);
  });
  return { meta: { name: "t", bbox: [0, 0, 1, 1], builtAt: "", sources: [] }, nodes, edges };
}

describe("changes of level in LiDAR (DATA-36)", () => {
  it("marks a deck edge: flat either side, a 2 m step inside 10 m", () => {
    // Podium at 6 m, dock at 4 m: the step sits inside the middle edge.
    const g = line([6, 6, 6, 4, 4, 4], -20);
    expect(isLevelChange(g, g.edges[2]!)).toBe(true);
    const r = markLevelChanges(g);
    expect(r.edges).toEqual([3]);
    const e = g.edges[2]!;
    expect(e.attrs.incline.state).toBe("unknown");
    expect(e.attrs.inclineMax.method).toBe(LEVEL_CHANGE_METHOD);
    expect(e.attrs.crossSlope.state).toBe("unknown");
    // Idempotent.
    expect(markLevelChanges(g).marked).toBe(0);
  });

  it("leaves a hill alone: the steepness carries on past the steepest 10 m", () => {
    const g = line([0, 2, 4, 6.4, 8.4, 10.4], 13);
    expect(isLevelChange(g, g.edges[2]!)).toBe(false);
  });

  it("leaves slopes no steeper than 1 in 12, and small rises, to the slope rule", () => {
    const gentle = line([5, 5, 5, 4.2, 4.2, 4.2], -8);
    expect(isLevelChange(gentle, gentle.edges[2]!)).toBe(false);
    // 9% over 4.5 m is 0.4 m: kerb and ramp scale.
    const small = line([5, 5, 5, 4.6, 4.6, 4.6], -9);
    small.edges[2]!.lengthM = 4.5;
    expect(isLevelChange(small, small.edges[2]!)).toBe(false);
  });

  it("marks a bridge whose interpolated gradient is steeper than 1 in 12, and only that", () => {
    const g = line([6, 6, 6, 3, 3, 3], -15);
    const b = g.edges[2]!;
    Object.assign(b, { bridge: true, layer: 1 });
    b.attrs.inclineMax = attr(-15, "inferred", "derived", null, "interpolated; true maximum unknown");
    expect(isLevelChange(g, b)).toBe(true);
    b.attrs.inclineMax = attr(-5, "inferred", "derived", null, "interpolated; true maximum unknown");
    expect(isLevelChange(g, b)).toBe(false);
  });

  it("cuts a long neighbour at 25 m, so it can't dilute a hill", () => {
    // A 12% pitch on the middle edge, then 300 m at 2% the same way: over a centred 50 m that is a hill.
    const g = line([0, 0.4, 0.8, 3.2, 9.2, 9.2], 13);
    const far = g.nodes[4]!;
    far.lon = (60 + 300) * M;
    g.edges[3] = edge(4, g.nodes[3]!, far, 2, 2);
    expect(isLevelChange(g, g.edges[2]!)).toBe(false);
  });

  it("marks a short stretch whose 5 m baseline reached another level, though its own ends are level", () => {
    // Upper Bank Street: a 3 m stretch reads 26% down, its ends 2 cm apart, a bridge beyond.
    const g = line([10, 10, 10.38, 10.36, 10, 10], -26.4);
    g.edges[2]!.lengthM = 3;
    g.edges.splice(3);
    expect(isLevelChange(g, g.edges[2]!)).toBe(true);
  });

  it("never overrides a gradient people mapped", () => {
    const g = line([6, 6, 6, 4, 4, 4], -20, "osm");
    expect(isLevelChange(g, g.edges[2]!)).toBe(false);
  });

  it("doesn't judge with too little line either side", () => {
    const g = line([6, 6, 6, 4, 4, 4], -20);
    g.edges = [g.edges[2]!];
    expect(isLevelChange(g, g.edges[0]!)).toBe(false);
  });
});

describe("changes of level from the full profile (DATA-55)", () => {
  const profile = (len: number, h: (x: number) => number) => {
    const d: number[] = [];
    const z: number[] = [];
    for (let x = 0; x <= len; x++) {
      d.push(x);
      z.push(h(x));
    }
    return { d, z };
  };
  it("finds a 2 m step in the middle of a long stretch and keeps what the rest reads", () => {
    // 120 m: a gentle 2% climb, then a 2 m drop over 4 m at 60 m (a podium edge), then 2% again.
    const { d, z } = profile(120, (x) => x * 0.02 + (x < 60 ? 2 : x < 64 ? 2 - (x - 60) / 2 : 0));
    const r = profileLevelChange(d, z);
    expect(r).not.toBeNull();
    expect(r!.at).toBeGreaterThanOrEqual(50);
    expect(r!.at).toBeLessThanOrEqual(64);
    expect(r!.restMax).toBeCloseTo(2, 0);
  });
  it("finds a step near one end, where its two ends would have looked like a hill", () => {
    // 200 m climbing 4% (8 m) overall, with a 2 m wall step at 10 m: end to end it reads as a hill.
    const { d, z } = profile(200, (x) => (x < 10 ? 0 : x < 14 ? (x - 10) / 2 : 2) + (x > 100 ? (x - 100) * 0.06 : 0));
    const r = profileLevelChange(d, z);
    expect(r).not.toBeNull();
    expect(r!.at).toBeLessThan(20);
    // The rest's steepest 10 m is the 6% climb after 100 m.
    expect(r!.restMax).toBeCloseTo(6, 0);
  });
  it("leaves a real hill alone", () => {
    const { d, z } = profile(120, (x) => x * 0.1);
    expect(profileLevelChange(d, z)).toBeNull();
  });
  it("leaves stretches under 50 m to the graph test", () => {
    const { d, z } = profile(40, (x) => (x < 20 ? 2 : 0));
    expect(profileLevelChange(d, z)).toBeNull();
  });
});

describe("a hill with one steeper part (DATA-55)", () => {
  it("is not a change of level", () => {
    const d: number[] = [];
    const z: number[] = [];
    // 180 m: flat for 10 m, then a steady 8.5% descent with one 10 m at 12%.
    for (let x = 0; x <= 180; x++) {
      d.push(x);
      z.push(x < 10 ? 0 : x < 60 ? -(x - 10) * 0.085 : x < 70 ? -4.25 - (x - 60) * 0.12 : -5.45 - (x - 70) * 0.085);
    }
    expect(profileLevelChange(d, z)).toBeNull();
  });
});
