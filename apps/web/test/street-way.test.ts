import { describe, expect, it } from "vitest";
import { unknownFor } from "../src/lib/street-way";
import type { StreetBand } from "../src/lib/street-bands";

const band = (over: Partial<StreetBand> = {}): StreetBand => ({ name: "Lauriston Place", m: 120, state: "unknown", steepestPct: null, condition: "Nobody has measured", edgeIds: [1, 2], coords: [[-3.2, 55.94], [-3.19, 55.945], [-3.18, 55.95]], ...over });
const u = { name: "Lauriston Place", m: 118, what: "Kerbs not mapped", lon: 1, lat: 2, attrs: [] };

describe("unknownFor (FEAT-96)", () => {
  it("uses the route's own unknown when the names match", () => {
    expect(unknownFor(band(), [u])).toBe(u);
  });
  it("matches a merged band by any of its names", () => {
    expect(unknownFor(band({ name: "Two streets", names: ["Chalmers Street", "Lauriston Place"] }), [u])).toBe(u);
  });
  it("falls back to the middle of the band's line", () => {
    expect(unknownFor(band({ name: "Meadow Walk" }), [u])).toMatchObject({ name: "Meadow Walk", lon: -3.19, lat: 55.945, what: "Nobody has measured" });
  });
  it("has nothing to offer without a line", () => {
    expect(unknownFor(band({ name: "Meadow Walk", coords: undefined }), [u])).toBeNull();
  });
});
