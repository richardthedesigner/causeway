import { describe, expect, it } from "vitest";
import { edgeUsrns, worksStates, worksStreets, type WorksObservation } from "../src/works.js";

// A wide main road running east (USRN 1000001) with a pavement each side 12 m out,
// and a side street (USRN 2000002) whose pavement ends 6 m from the works.
const LAT = 51.5;
const m = (dx: number, dy: number): [number, number] => [-0.1 + dx / (111_320 * Math.cos((LAT * Math.PI) / 180)), LAT + dy / 111_320];
const edges = [
  { id: 1, kind: "sidewalk", geometry: [m(0, 12), m(40, 12)], osmWayId: 11, from: 1, to: 2 },
  { id: 2, kind: "sidewalk", geometry: [m(0, -12), m(40, -12)], osmWayId: 12, from: 3, to: 4 },
  { id: 3, kind: "sidewalk", geometry: [m(20, -4), m(20, -7)], osmWayId: 13, from: 5, to: 6 },
  { id: 4, kind: "sidewalk", geometry: [m(200, 12), m(240, 12)], osmWayId: 14, from: 7, to: 8 },
] as const;
const usrnByKey: Record<string, number> = { "11:1:2": 1000001, "12:3:4": 1000001, "13:5:6": 2000002, "14:7:8": 1000001 };
const NOW = new Date("2026-12-14T12:00:00Z");
const works = (usrn?: number): WorksObservation => ({
  id: "sm:1",
  source: "Street Manager",
  geometry: [m(0, 0), m(40, 0)],
  footway: "closed",
  description: "Pavement closed",
  street: "High Street",
  start: "2026-12-01T00:00:00Z",
  end: "2026-12-31T00:00:00Z",
  observedAt: "2026-12-01T00:00:00Z",
  ...(usrn ? { usrn } : {}),
});
const mut = edges.map((e) => ({ ...e, geometry: [...e.geometry] as [number, number][] }));

describe("works pinned by USRN (DATA-48)", () => {
  const streets = worksStreets([works(1000001)], mut, (i) => `${mut[i]!.osmWayId}:${mut[i]!.from}:${mut[i]!.to}`, usrnByKey);

  it("keeps only the USRNs of pavements near the works", () => {
    expect(streets).toEqual({ "11:1:2": 1000001, "12:3:4": 1000001, "13:5:6": 2000002 });
  });

  it("by distance alone, misses the wide road's pavements and catches the side street", () => {
    const s = worksStates([works(1000001)], mut, NOW);
    expect([...s.keys()].sort()).toEqual([3]);
  });

  it("by USRN, closes both pavements of the street and leaves the side street open", () => {
    const s = worksStates([works(1000001)], mut, NOW, 8, edgeUsrns(mut, streets));
    expect([...s.keys()].sort()).toEqual([1, 2]);
    expect(s.get(1)?.status).toBe("closed");
  });

  it("a works without a USRN keeps the distance rule", () => {
    const s = worksStates([works()], mut, NOW, 8, edgeUsrns(mut, streets));
    expect([...s.keys()].sort()).toEqual([3]);
  });

  it("no streets table: nothing to read", () => {
    expect(edgeUsrns(mut, undefined).size).toBe(0);
    expect(worksStreets([works()], mut, () => "x", usrnByKey)).toEqual({});
  });
});
