import { describe, expect, it } from "vitest";
import { noteProblem, type Stretch } from "@causeway/graph";
import { goodNotes, goodTargets, noteWhere, problemChoices } from "../src/lib/how-was-it";
import type { StreetBand } from "../src/lib/street-bands";

const st = (name: string, edgeIds: number[]): Stretch => ({ name, edgeIds, osmWayIds: edgeIds.map((e) => e * 10), points: [[-3.2, 55.94], [-3.19, 55.94]] });
const band = (name: string, state: StreetBand["state"], edgeIds: number[]): StreetBand => ({ name, m: 100, state, steepestPct: 0, condition: "", edgeIds });
const stretches = [st("Warrender Park Road", [1, 2]), st("Bruntsfield Terrace", [3]), st("Grassmarket", [4, 5])];
const bands = [band("Warrender Park Road", "measured", [1, 2]), band("Bruntsfield Terrace", "unknown", [3]), band("Grassmarket", "measured", [4, 5])];

describe("How was it? (FEAT-93)", () => {
  it("Good speaks for the unmeasured stretches and the way in", () => {
    expect(goodTargets(stretches, bands, "b").map((t) => t.target.name)).toEqual(["Bruntsfield Terrace", "Grassmarket"]);
  });

  it("Good on a route measured all the way speaks for the way in only", () => {
    expect(goodTargets(stretches, bands.map((b) => ({ ...b, state: "measured" as const })), "b").map((t) => t.target.name)).toEqual(["Grassmarket"]);
  });

  it("the way in is not counted twice when nobody has measured it", () => {
    const b = bands.map((x) => (x.name === "Grassmarket" ? { ...x, state: "unknown" as const } : x));
    expect(goodTargets(stretches, b, "b").map((t) => t.target.name)).toEqual(["Bruntsfield Terrace", "Grassmarket"]);
  });

  it("mixed or bad offers every stretch, unmeasured first", () => {
    expect(problemChoices(stretches, bands, "b").map((t) => t.target.name)).toEqual(["Bruntsfield Terrace", "Warrender Park Road", "Grassmarket"]);
  });

  it("one-tap notes are valid notes, good, with no mobility label", () => {
    let i = 0;
    const notes = goodNotes(goodTargets(stretches, bands, "built"), { author: "a", city: "edinburgh", at: "2026-12-14T10:00:00Z", id: () => `n${i++}` });
    expect(notes).toHaveLength(2);
    for (const n of notes) {
      expect(n.sentiment).toBe("good");
      expect(n.mobility).toBeNull();
      expect(noteProblem(n)).toBeNull();
      expect(n.target.kind === "way" && n.target.graphBuiltAt).toBe("built");
    }
  });

  it("says where in a few words", () => {
    expect(noteWhere(["Grassmarket"])).toBe("Grassmarket");
    expect(noteWhere(["A Street", "B Road", "A Street"])).toBe("A Street and B Road");
    expect(noteWhere(["A", "B", "C", "D"])).toBe("A and 3 more streets");
  });
});
