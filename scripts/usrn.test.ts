import { describe, expect, it } from "vitest";
import { UsrnIndex, type XY } from "./usrn-lib";

// Two streets: an east-west road along y = 0, and a north-south one along x = 200.
const idx = new UsrnIndex([
  { usrn: 111, type: "Designated Street Name", pts: [[0, 0], [190, 0]] },
  { usrn: 222, type: "Designated Street Name", pts: [[200, 10], [200, 300]] },
]);

describe("USRN matching (DATA-46)", () => {
  it("gives a pavement beside a road that road's USRN", () => {
    const north: XY[] = [[20, 7], [120, 7]];
    expect(idx.match(north)).toBe(111);
    expect(idx.match([[160, -6], [10, -6]])).toBe(111); // the south side, drawn the other way
    expect(idx.match([[208, 40], [208, 140]])).toBe(222);
  });
  it("leaves edges that cross a street or are far from one", () => {
    // A crossing over the east-west road: runs across it, not along it.
    expect(idx.match([[60, -8], [60, 8]])).toBeNull();
    // A path through a park, 60 m from any road.
    expect(idx.match([[20, 60], [120, 60]])).toBeNull();
  });
});
