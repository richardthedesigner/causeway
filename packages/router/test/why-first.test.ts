import { describe, expect, it } from "vitest";
import { whyFirst, type Reason, type Route } from "@causeway/router";

const route = (...reasons: [string, Reason["kind"], number][]) =>
  ({ steps: [{ eval: { reasons: reasons.map(([attr, kind, seconds]) => ({ attr, kind, seconds, detail: "" })) }, nodeEval: { reasons: [] } }] }) as unknown as Route;

describe("why the first route leads (FEAT-115)", () => {
  it("names what cost the other way most more", () => {
    expect(whyFirst(route(["incline", "penalty", 20]), route(["incline", "penalty", 60], ["kerb", "unknown", 168]))).toBe("has more crossings where nobody has mapped the kerb");
  });
  it("says nothing when nothing it can name cost more", () => {
    expect(whyFirst(route(["kerb", "unknown", 84]), route(["kerb", "unknown", 88]))).toBeNull();
    expect(whyFirst(route(), route(["note", "penalty", 90]))).toBeNull();
  });
});
