import { describe, expect, it } from "vitest";
import type { Maneuver } from "@causeway/router";
import { bandAt, bandsAhead, placeBands, splitDistance, thenManeuver, turnGlyph, turnWords, wayAt } from "../src/lib/nav-way";
import type { StreetBand } from "../src/lib/street-bands";

const band = (name: string, m: number, state: StreetBand["state"] = "measured"): StreetBand => ({ name, m, state, steepestPct: null, condition: "Level", edgeIds: [] });
const bands = [band("Warrender Park Road", 100), band("Bruntsfield Terrace", 200, "unknown"), band("Bus 23 to Forrest Road", 600, "ride"), band("West Port", 100)];

describe("placeBands", () => {
  it("lays bands end to end, stretched to the plan's length", () => {
    const p = placeBands(bands, 1100);
    expect(p.map((x) => Math.round(x.from))).toEqual([0, 110, 330, 990]);
    expect(p[p.length - 1]!.to).toBe(1100);
  });
  it("leaves out a blocked band of 0 m, and keeps band indexes", () => {
    const p = placeBands([band("A", 100), band("Steps", 0, "blocked")], 100);
    expect(p).toHaveLength(1);
    expect(p[0]!.i).toBe(0);
  });
  it("is empty with no bands or no length", () => {
    expect(placeBands([], 100)).toEqual([]);
    expect(placeBands(bands, 0)).toEqual([]);
  });
});

describe("wayAt", () => {
  const p = placeBands(bands, 1000);
  it("finds the band you're on and what's left of it", () => {
    const w = wayAt(p, 150)!;
    expect(w.now.band.name).toBe("Bruntsfield Terrace");
    expect(Math.round(w.leftM)).toBe(150);
    expect(w.next?.band.state).toBe("ride");
  });
  it("holds the last band at and past the end", () => {
    expect(wayAt(p, 5000)!.now.band.name).toBe("West Port");
    expect(wayAt(p, 5000)!.next).toBeNull();
  });
  it("starts on the first band before the start", () => expect(wayAt(p, -3)!.now.i).toBe(0));
  it("is null with no bands", () => expect(wayAt([], 10)).toBeNull());
  it("bandAt gives the band a point falls in", () => expect(bandAt(p, 101)!.band.name).toBe("Bruntsfield Terrace"));
});

describe("thenManeuver", () => {
  const m = (type: Maneuver["type"], at: number, short = "Turn left"): Maneuver => ({ type, at, short, text: `${short}.` });
  const list = [m("start", 0, "Start"), m("turn", 100), m("turn", 150, "Turn right"), m("turn", 400), m("arrive", 420, "Arrive")];
  it("shows the turn after next when it follows within 80 m", () => expect(thenManeuver(list, list[1]!)?.short).toBe("Turn right"));
  it("not when it is further", () => expect(thenManeuver(list, list[2]!)).toBeNull());
  it("never an arrival, and nothing after one", () => {
    expect(thenManeuver(list, list[3]!)).toBeNull();
    expect(thenManeuver(list, list[4]!)).toBeNull();
    expect(thenManeuver(list, null)).toBeNull();
  });
});

describe("words and glyphs", () => {
  it("splits a distance for a large figure", () => {
    expect(splitDistance("120 m")).toEqual({ figure: "120", unit: "m" });
    expect(splitDistance("0.4 miles")).toEqual({ figure: "0.4", unit: "miles" });
  });
  it("picks a glyph", () => {
    expect(turnGlyph({ type: "turn", short: "Bear left" })).toBe("bear-left");
    expect(turnGlyph({ type: "turn", short: "Turn left" })).toBe("left");
    expect(turnGlyph({ type: "turn", short: "Turn around" })).toBe("uturn");
    expect(turnGlyph({ type: "board", short: "23 bus" })).toBe("ride");
    expect(turnGlyph({ type: "cross", short: "Cross" })).toBe("ahead");
    expect(turnGlyph(null)).toBe("arrive");
  });
});

describe("bandsAhead", () => {
  const p = placeBands(bands, 1000);
  const list: Maneuver[] = [
    { type: "start", at: 0, text: "Head off.", short: "Start" },
    { type: "turn", at: 105, text: "Turn left onto Bruntsfield Terrace.", short: "Turn left" },
    { type: "board", at: 300, text: "Take the 23 bus.", short: "23 bus" },
    { type: "arrive", at: 1000, text: "Arrive.", short: "Arrive" },
  ];
  it("lists the bands after yours, with the turn onto each", () => {
    const a = bandsAhead(p, list, 20);
    expect(a.map((x) => x.placed.band.name)).toEqual(["Bruntsfield Terrace", "Bus 23 to Forrest Road", "West Port"]);
    expect(a[0]!.join?.short).toBe("Turn left");
    expect(a[1]!.join?.short).toBe("23 bus");
    expect(a[2]!.join).toBeNull();
    expect(Math.round(a[0]!.inM)).toBe(85); // the turn at 105, not the band edge at 100
    expect(Math.round(a[2]!.inM)).toBe(880); // no turn: the band edge
  });
  it("a turn joins one band only, the nearest", () => {
    const short = placeBands([band("A", 100), band("B", 10), band("C", 100)], 210);
    const a = bandsAhead(short, [{ type: "turn", at: 108, short: "Turn left", text: "Turn left." }], 20);
    expect(a.map((x) => x.join?.at ?? null)).toEqual([null, 108]);
  });
  it("is empty on the last band", () => expect(bandsAhead(p, list, 990)).toEqual([]));
});

describe("turnWords", () => {
  const p = placeBands(bands, 1000);
  it("names the street a bare turn leads to, or the one you're still on", () => {
    expect(turnWords("Bear right.", { now: p[0]! }, p[1]!)).toBe("Bear right onto Bruntsfield Terrace.");
    expect(turnWords("Turn left.", { now: p[1]! }, p[1]!)).toBe("Turn left, still on Bruntsfield Terrace.");
  });
  it("leaves words that already name a street, and rides, as they are", () => {
    expect(turnWords("Bear right onto West Port.", { now: p[0]! }, p[3]!)).toBe("Bear right onto West Port.");
    expect(turnWords("Turn left.", { now: p[1]! }, p[2]!)).toBe("Turn left.");
    expect(turnWords("Turn left.", null, null)).toBe("Turn left.");
  });
});
