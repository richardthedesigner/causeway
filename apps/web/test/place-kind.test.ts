import { describe, expect, it } from "vitest";
import { placeKind } from "../src/lib/place-kind";

describe("placeKind (design v3's search rows)", () => {
  it("joins with commas and leaves the postcode out", () => {
    expect(placeKind("Café / 12 Causewayside, EH9 1QF")).toBe("Café, 12 Causewayside");
    expect(placeKind("Café / 12 Causewayside EH9 1QF")).toBe("Café, 12 Causewayside");
    expect(placeKind("Café / EH8")).toBe("Café");
    expect(placeKind("Street")).toBe("Street");
  });
  it("doesn't repeat the kind when every row has it, unless it's all there is", () => {
    expect(placeKind("Café / 12 Causewayside, EH9 1QF", true)).toBe("12 Causewayside");
    expect(placeKind("Café / EH8 9LN", true)).toBe("Café");
  });
  it("an address keeps its postcode, and road numbers stay", () => {
    expect(placeKind("Address / EH9 1QF")).toBe("EH9 1QF");
    expect(placeKind("Bus stop / Princes Street")).toBe("Bus stop, Princes Street");
  });
});
