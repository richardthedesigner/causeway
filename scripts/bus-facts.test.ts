import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { keepFacts } from "./bus-facts.js";

describe("bus stop facts (STAB-38)", () => {
  it("keeps only the stops that had facts", () => {
    expect(keepFacts({ stops: { a: { facts: { shelter: true } }, b: {} } })).toEqual({ a: { shelter: true } });
  });

  // The refresh of 2026-12-31 wrote Edinburgh's timetable without them when BBBike was down.
  it.each(["edinburgh-central", "glasgow-central", "newcastle-gateshead"])("%s's committed file is whole", (area) => {
    const bus = JSON.parse(readFileSync(join(import.meta.dirname, `../data/transit/${area}/bus.json`), "utf8"));
    expect(bus.area).toBe(area);
    expect(bus.licence).toBeTruthy();
    expect(Object.keys(keepFacts(bus)).length).toBeGreaterThan(0);
  });
});
