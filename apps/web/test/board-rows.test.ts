import { describe, expect, it } from "vitest";
import { boardRows, foldedRow, rideTimes } from "../src/lib/board-rows";
import type { StreetBand } from "../src/lib/street-bands";

const band = (name: string, m: number, o: Partial<StreetBand> = {}): StreetBand => ({ name, m, state: "measured", steepestPct: 1, condition: "Level", edgeIds: [1], ...o });

describe("board rows", () => {
  it("folds a run of short, level streets and leaves the rest alone", () => {
    const bands = [band("A", 12), band("B", 18), band("C", 200), band("D", 9), band("E", 278, { state: "unknown", condition: "Nobody has measured" })];
    expect(boardRows(bands, 4)).toEqual([[0, 1], [2], [3], [4]]);
    expect(foldedRow(bands.slice(0, 2))).toEqual({ name: "Two short streets", slope: "All level", streets: "A, B", m: 30 });
  });

  it("folds gentle slopes too, says the steepest, and stops at what this person finds easy", () => {
    const bands = [band("A", 12), band("B", 83, { steepestPct: -4.3, condition: "About 4% down" })];
    expect(boardRows(bands, null)).toEqual([[0, 1]]);
    expect(foldedRow(bands).slope).toBe("Steepest about 4% down");
    expect(boardRows(bands, null, 3)).toEqual([[0], [1]]);
  });

  it("never folds the stone's street, a slope, setts, a ride or ground nobody measured", () => {
    const bands = [band("A", 12), band("Stone", 18), band("B", 12), band("Hill", 12, { steepestPct: 6, condition: "About 6% up" }), band("Setts", 12, { condition: "Setts, level" }), band("Q", 9, { steepestPct: null, condition: "Slope not measured" }), band("Bus 5 to X", 40, { state: "ride" })];
    expect(boardRows(bands, 1).every((r) => r.length === 1)).toBe(true);
  });
});

describe("ride times", () => {
  const leg = { stopId: "s1", stopName: "Stop", route: "8", headsign: null, perHour: 6, minutesIn: 5 };
  const ride = band("Bus 8 to Bow", 900, { state: "ride" });
  it("gives live times you can reach, and says they're live", () => {
    expect(rideTimes(ride, [leg], { "s1:8": [2, 9, 21, 30] })).toBe("Next you can catch in 9 min, then 21 min (live)");
  });
  it("falls back to how often it runs, never a made-up time", () => {
    for (const next of [{}, { "s1:8": "failed" as const }, { "s1:8": [1, 3] }]) expect(rideTimes(ride, [leg], next)).toBe("About every 10 min");
    expect(rideTimes(band("Tram to X", 9, { state: "ride" }), [leg], {})).toBeNull();
  });
});
