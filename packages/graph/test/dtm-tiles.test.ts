import { describe, expect, it } from "vitest";
import { englandTile, os1km, osGridSquare, scotlandQuadrant } from "@causeway/graph/node";

describe("OS grid naming", () => {
  it("names Edinburgh's 100 km square", () => {
    expect(osGridSquare(325832, 673858)).toBe("NT");
  });
  it("names other squares correctly (skipping I)", () => {
    expect(osGridSquare(424000, 563000)).toBe("NZ"); // Newcastle
    expect(osGridSquare(530000, 180000)).toBe("TQ"); // London
    expect(osGridSquare(150000, 850000)).toBe("NG"); // Skye
  });
  it("gives the LiDAR quadrant tile for Waverley", () => {
    expect(scotlandQuadrant(325832, 673858)).toBe("NT27SE");
    expect(scotlandQuadrant(324800, 673858)).toBe("NT27SW");
  });
  it("gives a 1 km square reference", () => {
    expect(os1km(325832, 673858)).toBe("NT2573");
  });
});

describe("Environment Agency DTM tiles", () => {
  it("names the 5 km tile", () => {
    expect(englandTile(425500, 563500)).toBe("NZ2560"); // Newcastle Quayside, the NZ26SE quadrant
    expect(englandTile(530200, 180100)).toBe("TQ3080");
    expect(englandTile(536000, 186000)).toBe("TQ3585");
  });
});
