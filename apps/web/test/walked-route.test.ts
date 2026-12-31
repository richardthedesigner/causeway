import { describe, expect, it } from "vitest";
import type { PlannedRoute } from "../src/lib/plan-types";
import { walkedRoute } from "../src/lib/walked-route";

const route = (id: string, coords: [number, number][]) => ({ id, coords, nav: { coords, cum: coords.map((_, i) => i * 100), length: (coords.length - 1) * 100 } }) as unknown as PlannedRoute;
const best = route("r0", [[0, 0], [1, 0], [2, 0]]);
const second = route("r1", [[0, 0], [1, 1], [2, 0]]);

describe("the route you're walking, worked out again (STAB-40)", () => {
  it("is found by its line, whatever its place in the list", () => {
    const now = [route("r0", [[0, 0], [1, 1], [2, 0]]), route("r1", [[0, 0], [1, 0], [2, 0]])];
    expect(walkedRoute(second, now, false)).toBe(now[0]);
  });
  it("stays while only the best route has come", () => expect(walkedRoute(second, [best], true)).toBe(second));
  it("gives way to the best route once it's no longer offered", () => expect(walkedRoute(second, [best], false)).toBe(best));
  it("gives way at once to a route from where you are now", () => {
    const here = route("r0", [[1, 1], [2, 0]]);
    expect(walkedRoute(second, [here], true)).toBe(here);
  });
  it("is nothing when there's no way", () => expect(walkedRoute(second, [], false)).toBeNull());
});
