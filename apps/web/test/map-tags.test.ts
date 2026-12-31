import { describe, expect, it } from "vitest";
import { bandLines, halfway, lineBoxes, placeTags, standBeside, pointAt, stoneWalk, tagLines, tagPriority, type LineStep } from "../src/lib/map-tags";

const step = (id: number, geometry: [number, number][], forward = true): LineStep => ({ edge: { id, geometry }, forward });

describe("bandLines (design v3 map, FEAT-83)", () => {
  it("joins each band's edges end to end, the way they are walked", () => {
    const steps = [step(1, [[0, 0], [1, 0]]), step(2, [[2, 0], [1, 0]], false), step(3, [[2, 0], [2, 1]])];
    expect(bandLines(steps, [{ edgeIds: [1, 2] }, { edgeIds: [3] }])).toEqual([
      [[0, 0], [1, 0], [2, 0]],
      [[2, 0], [2, 1]],
    ]);
  });

  it("an edge walked twice lands in the band that walks it each time", () => {
    const steps = [step(1, [[0, 0], [1, 0]]), step(2, [[1, 0], [1, 1]]), step(1, [[0, 0], [1, 0]], false)];
    const out = bandLines(steps, [{ edgeIds: [1] }, { edgeIds: [2] }, { edgeIds: [1] }]);
    expect(out[2]).toEqual([[1, 0], [0, 0]]);
  });

  it("a blocked band has no line", () => {
    expect(bandLines([step(1, [[0, 0], [1, 0]])], [{ edgeIds: [1] }, { edgeIds: [] }])[1]).toEqual([]);
  });
});

describe("halfway", () => {
  it("finds the point halfway by length, not by vertex count", () => {
    const p = halfway([[0, 0], [0, 0.0001], [0, 0.0009]])!;
    expect(p[0]).toBe(0);
    expect(p[1]).toBeCloseTo(0.00045, 8);
  });
  it("is null for no line, the point for one point", () => {
    expect(halfway([])).toBeNull();
    expect(halfway([[3, 4]])).toEqual([3, 4]);
  });
});

describe("placeTags", () => {
  const view = { w: 400, h: 400 };
  it("puts a tag to the right of its point when there is room", () => {
    const out = placeTags([{ key: "a", x: 100, y: 100, w: 80, h: 30, priority: 1 }], [], view);
    expect(out.get("a")!.side).toBe("right");
    expect(out.get("a")!.box).toEqual({ x: 112, y: 85, w: 80, h: 30 });
  });

  it("moves a tag to another side rather than cover one placed first, and the more important goes first", () => {
    const out = placeTags(
      [
        { key: "low", x: 100, y: 110, w: 80, h: 30, priority: 1 },
        { key: "high", x: 100, y: 100, w: 80, h: 30, priority: 9 },
      ],
      [],
      view,
    );
    expect(out.get("high")!.side).toBe("right");
    expect(out.get("low")!.side).toBe("left");
  });

  it("never covers a box kept clear (the stone), and leaves a tag out when nothing fits", () => {
    const stone = { x: 0, y: 0, w: 400, h: 400 };
    expect(placeTags([{ key: "a", x: 100, y: 100, w: 80, h: 30, priority: 1 }], [stone], view).size).toBe(0);
  });

  it("stays out of the part of the map a panel covers", () => {
    const out = placeTags([{ key: "a", x: 380, y: 100, w: 80, h: 30, priority: 1 }], [], { ...view, clear: { left: 300 } });
    expect(out.size).toBe(0);
  });

  it("no two placed tags overlap, however many there are", () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ key: String(i), x: 150 + (i % 5) * 20, y: 150 + Math.floor(i / 5) * 15, w: 90, h: 34, priority: i }));
    const boxes = [...placeTags(items, [], view).values()].map((v) => v.box);
    for (const a of boxes) for (const b of boxes) if (a !== b) expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
  });
});

describe("tag words and order", () => {
  it("a measured band says its condition; unmeasured ground says so with its length", () => {
    expect(tagLines({ name: "Marchmont Road", state: "measured", condition: "About 5% down" }, "204 m")).toEqual({ name: "Marchmont Road", line: "About 5% down" });
    expect(tagLines({ name: "Bruntsfield Terrace", state: "unknown", condition: "Nobody has measured" }, "133 m")).toEqual({ name: "Bruntsfield Terrace", line: "Nobody has measured, 133 m" });
  });
  it("the stone's band, then the blocker, unmeasured ground, rides, then streets by length", () => {
    const order = [tagPriority({ state: "measured", m: 6 }, true), tagPriority({ state: "blocked", m: 0 }, false), tagPriority({ state: "unknown", m: 20 }, false), tagPriority({ state: "ride", m: 900 }, false), tagPriority({ state: "measured", m: 300 }, false), tagPriority({ state: "measured", m: 6 }, false)];
    expect([...order].sort((a, b) => b - a)).toEqual(order);
  });
});

describe("placeTags beside a box", () => {
  it("sits beside the box it is given (the stone), never over it", () => {
    const stone = { x: 100, y: 100, w: 60, h: 50 };
    const out = placeTags([{ key: "a", x: 130, y: 140, w: 80, h: 30, priority: 1, around: stone }], [stone], { w: 400, h: 400 });
    expect(out.get("a")).toEqual({ side: "right", box: { x: 172, y: 110, w: 80, h: 30 } });
  });
});

describe("stoneWalk", () => {
  // Three lines along the equator, 0.001 degrees (about 111 m) each, the second after a gap of the same.
  const a: [number, number][] = [[0, 0], [0.001, 0]];
  const b: [number, number][] = [[0.002, 0], [0.003, 0]];
  const c: [number, number][] = [[0.003, 0], [0.004, 0]];
  it("walks to halfway along the band the stone rests on, and reaches earlier tags on the way", () => {
    const w = stoneWalk([a, b, c], 1);
    expect(w.length).toBeCloseTo(111.32 * 2.5, 0);
    expect(w.reach[0]).toBeCloseTo(0.2, 2);
    expect(w.reach[1]).toBe(1);
    expect(w.reach[2]).toBe(1);
    expect(pointAt(w.path, w.length)![0]).toBeCloseTo(0.0025, 6);
  });
  it("walks the whole way to the end when the route fits; a band with no line is reached at the end", () => {
    const w = stoneWalk([a, [], c], "end");
    expect(w.length).toBeCloseTo(111.32 * 4, 0);
    expect(w.reach[1]).toBe(1);
    expect(w.reach[2]).toBeCloseTo(3.5 / 4, 2);
  });
});

describe("placeTags budget", () => {
  it("places at most `max` tags, the most important first", () => {
    const items = [1, 2, 3, 4].map((i) => ({ key: String(i), x: 50 + i * 80, y: 50 + i * 70, w: 40, h: 20, priority: i }));
    expect([...placeTags(items, [], { w: 600, h: 600 }, 2).keys()]).toEqual(["4", "3"]);
  });
});

describe("FEAT-89 and FEAT-90", () => {
  it("the blocker's tag counts what else is in the way", () => {
    expect(tagLines({ name: "Craig's Close", state: "blocked", condition: "34 steps" }, "0 m", 4).line).toBe("34 steps + 4 more");
    expect(tagLines({ name: "Craig's Close", state: "blocked", condition: "34 steps" }, "0 m", 0).line).toBe("34 steps");
  });
  it("a fixed chip sits over its own point or not at all", () => {
    const chip = { key: "wc", x: 100, y: 100, w: 20, h: 14, priority: 0, fixed: true };
    expect(placeTags([chip], [], { w: 400, h: 400 }).get("wc")).toEqual({ side: "on", box: { x: 90, y: 93, w: 20, h: 14 } });
    expect(placeTags([chip], [{ x: 95, y: 95, w: 10, h: 10 }], { w: 400, h: 400 }).size).toBe(0);
  });
});

describe("lineBoxes (FEAT-98)", () => {
  it("covers a line with a box every step, ends included", () => {
    const boxes = lineBoxes([{ x: 0, y: 0 }, { x: 30, y: 0 }], { w: 100, h: 100 }, 12, 10);
    expect(boxes.map((b) => b.x + b.w / 2)).toEqual([0, 10, 20, 30]);
    expect(boxes.every((b) => b.w === 12 && b.h === 12 && b.y === -6)).toBe(true);
  });
  it("leaves out what is off the view", () => {
    expect(lineBoxes([{ x: -100, y: 0 }, { x: -50, y: 0 }], { w: 100, h: 100 })).toEqual([]);
  });
  it("keeps a tag off the line when given to placeTags", () => {
    // A horizontal line through the anchor: a tag to the right of a point on it would sit on the line further along.
    const line = lineBoxes([{ x: 0, y: 50 }, { x: 200, y: 50 }], { w: 300, h: 100 });
    const placed = placeTags([{ key: "a", x: 60, y: 50, w: 40, h: 20, priority: 1 }], line, { w: 300, h: 100 });
    const at = placed.get("a")!;
    expect(at.box.y + at.box.h <= 44 || at.box.y >= 56).toBe(true);
  });
  it("lets a tag that matters cross the line rather than go missing", () => {
    const view = { w: 120, h: 60 };
    // A line all over a small view: nowhere off it.
    const line = [0, 10, 20, 30, 40, 50].flatMap((y) => lineBoxes([{ x: 0, y }, { x: 120, y }], view));
    const items = [
      { key: "end", x: 60, y: 30, w: 40, h: 14, priority: 2000 },
      { key: "street", x: 30, y: 30, w: 30, h: 14, priority: 100 },
    ];
    const placed = placeTags(items, [], view, Infinity, { boxes: line, yieldFrom: 800 });
    expect(placed.has("end")).toBe(true);
    expect(placed.has("street")).toBe(false);
  });
});

describe("the street that decides it (FEAT-118)", () => {
  const view = { w: 200, h: 200 };
  it("places the deciding tag even where nothing is free, inside the view, and still leaves the others out", () => {
    const full = [{ x: 0, y: 0, w: 200, h: 200 }];
    const item = { x: 100, y: 100, w: 120, h: 40, priority: 1000 };
    const placed = placeTags([{ ...item, key: "decides", must: true }, { ...item, key: "other" }], full, view);
    expect([...placed.keys()]).toEqual(["decides"]);
    const b = placed.get("decides")!.box;
    expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= 200 && b.y + b.h <= 200).toBe(true);
  });
  it("leaves it out once its street is off the map", () => {
    expect(placeTags([{ key: "a", x: 400, y: 100, w: 60, h: 20, priority: 1, must: true }], [{ x: 0, y: 0, w: 200, h: 200 }], view).size).toBe(0);
  });
  it("stands the stone off the route, clear of its point, and keeps its side", () => {
    const line = lineBoxes([{ x: 100, y: 0 }, { x: 100, y: 200 }], view);
    const s = standBeside({ x: 100, y: 100 }, { w: 60, h: 49 }, line, [], view);
    const hit = (b: { x: number; y: number; w: number; h: number }) => b.x < s.box.x + s.box.w && s.box.x < b.x + b.w && b.y < s.box.y + s.box.h && s.box.y < b.y + b.h;
    expect(line.some(hit)).toBe(false);
    expect(standBeside({ x: 100, y: 100 }, { w: 60, h: 49 }, line, [], view, 1).side).toBe(1);
  });
});
