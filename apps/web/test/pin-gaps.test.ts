import { describe, expect, it } from "vitest";
import { pinGaps } from "../src/lib/pin-gaps";

// 0.001 degrees of latitude is about 111 m.
const way: [number, number][] = [[-3.19, 55.94], [-3.19, 55.941]];

describe("pinGaps", () => {
  it("measures what's missing at each end", () => {
    const g = pinGaps(way, { lon: -3.19, lat: 55.939 }, { lon: -3.19, lat: 55.943 });
    expect(Math.round(g.start!.m / 10)).toBe(11);
    expect(Math.round(g.end!.m / 10)).toBe(22);
    expect(g.end!.line).toEqual([[-3.19, 55.941], [-3.19, 55.943]]);
  });
  it("says nothing about the pavement outside, a door or gate, or no way at all", () => {
    expect(pinGaps(way, { lon: -3.19, lat: 55.94005 }, { lon: -3.19, lat: 55.94105 })).toEqual({ start: null, end: null });
    expect(pinGaps(way, null, { lon: -3.19, lat: 55.943 }, true).end).toBeNull();
    expect(pinGaps(undefined, { lon: 0, lat: 0 }, { lon: 0, lat: 0 })).toEqual({ start: null, end: null });
  });
});
