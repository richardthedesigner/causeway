import { describe, expect, it } from "vitest";
import { coolFacts, coolSpacesNear, mergeCoolSpaces, type CoolSpacesFile } from "../src/lib/cool-spaces";
import { buildIndex } from "../src/lib/search";

const space = (id: string, x: number, wheelchair: boolean | null): CoolSpacesFile["spaces"][number] => ({ id, name: `Library ${id}`, org: null, address: "1 High Street", x, y: 51.5, tier: 1, wheelchair, toilets: "yes", water: true, seating: true, free: true, hours: "Mon-Sun 10-5pm", cooling: "Air conditioning" });
const file: CoolSpacesFile = { area: "london-jubilee", source: "t", licence: "t", updated: "2025-12-11", builtAt: "2026-12-14", spaces: [space("a", -0.1, true), space("b", -0.1, false), space("c", -0.09, true)] };

describe("Cool Spaces (DATA-45)", () => {
  it("says what the venue says, access first", () => {
    expect(coolFacts(space("a", 0, true))).toEqual(["Wheelchair accessible, the venue says", "Toilets", "Free drinking water", "Seats to rest", "Open: Mon-Sun 10-5pm", "1 High Street"]);
  });
  it("joins search and is found near a route, skipping inaccessible ones for wheels", () => {
    const index = buildIndex(null, []);
    expect(mergeCoolSpaces(index, file)).toBe(3);
    const route: [number, number][] = [
      [-0.101, 51.5005],
      [-0.099, 51.5005],
    ];
    expect(coolSpacesNear(index, route).map((c) => c.name)).toEqual(["Library a", "Library b"]);
    expect(coolSpacesNear(index, route, 250, true).map((c) => c.name)).toEqual(["Library a"]);
    expect(coolSpacesNear(index, route)[0]!.m).toBeLessThan(60);
  });
});
