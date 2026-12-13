import { describe, expect, it } from "vitest";
import { bearingBetween, followFrame, navFollow, pointAt, settleBearing, zoomFor } from "../src/lib/nav-camera";

const M = 1 / 111_320; // degrees of latitude per metre, near enough
// 200 m north, then 200 m east.
const lonM = M / Math.cos((55.95 * Math.PI) / 180);
const plan = {
  coords: [[-3.2, 55.95], [-3.2, 55.95 + 200 * M], [-3.2 + 200 * lonM, 55.95 + 200 * M]] as [number, number][],
  cum: [0, 200, 400],
  length: 400,
};

describe("nav camera (FEAT-94)", () => {
  it("finds the point along the line", () => {
    const p = pointAt(plan.coords, plan.cum, 100);
    expect(p[1]).toBeCloseTo(55.95 + 100 * M, 6);
    expect(pointAt(plan.coords, plan.cum, -5)).toEqual(plan.coords[0]);
    expect(pointAt(plan.coords, plan.cum, 999)).toEqual(plan.coords[2]);
  });

  it("faces the way the route goes, and turns at the corner", () => {
    expect(navFollow(plan, 50, 150).bearing).toBeCloseTo(0, 0);
    expect(navFollow(plan, 300, 100).bearing).toBeCloseTo(90, 0);
    expect(bearingBetween([0, 0], [0, -1])).toBeCloseTo(180, 5);
  });

  it("shows the way to the turn and a little past it, within limits", () => {
    expect(navFollow(plan, 50, 150).lookM).toBe(190);
    expect(navFollow(plan, 190, 10).lookM).toBe(80);
    expect(navFollow(plan, 0, 2000).lookM).toBe(400);
  });

  it("ignores small wobbles in the bearing, across north too", () => {
    expect(settleBearing(10, 15)).toBe(10);
    expect(settleBearing(355, 3)).toBe(355);
    expect(settleBearing(10, 90)).toBe(90);
  });

  it("zooms out to fit more road, held to street and neighbourhood scale", () => {
    expect(zoomFor(80, 200, 55.95)).toBeGreaterThan(zoomFor(400, 200, 55.95));
    expect(zoomFor(1, 1000, 55.95)).toBe(18.5);
    expect(zoomFor(100_000, 50, 55.95)).toBe(15);
  });

  it("puts you three quarters down the window the panels leave, or gives up when it's too small", () => {
    const f = followFrame(800, 200, 400)!;
    expect(f.padding.top).toBe(300);
    expect(f.padding.bottom).toBe(400);
    // The padded centre is where you sit: (top + (height - bottom)) / 2 = 350, which is 150 of 200 down the window.
    expect((f.padding.top + 800 - f.padding.bottom) / 2).toBe(350);
    expect(f.aheadPx).toBe(130);
    expect(followFrame(800, 380, 380)).toBeNull();
  });
});
