import { describe, expect, it } from "vitest";
import { crowdAdvice, crowdLevel, usualAt, type CrowdingFile } from "../src/lib/crowding";

// Westminster on a Monday: quiet until 08:00, very busy 08:00 to 09:00, busy 09:00 to 09:30, then quiet.
const day = Array.from({ length: 96 }, (_, i) => (i >= 32 && i < 36 ? 85 : i >= 36 && i < 38 ? 55 : 20));
const file: CrowdingFile = {
  source: "test",
  licence: "test",
  builtAt: "2026-12-14",
  stations: { "940GZZLUWSM": { name: "Westminster", days: Object.fromEntries(["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => [d, day])) } },
};
// 2026-12-14 is a Monday; London is on GMT in December.
const at = (hhmm: string) => new Date(`2026-12-14T${hhmm}:00Z`);

describe("TfL crowding (DATA-40)", () => {
  it("uses TfL's bands", () => {
    expect(crowdLevel(39)).toBe("quiet");
    expect(crowdLevel(40)).toBe("busy");
    expect(crowdLevel(70)).toBe("very busy");
  });
  it("reads the band you arrive in", () => {
    expect(usualAt(file, "940GZZLUWSM", at("08:10"))?.level).toBe("very busy");
    expect(usualAt(file, "940GZZLUWSM", at("09:20"))?.level).toBe("busy");
    expect(usualAt(file, "940GZZLUOXC", at("09:20"))).toBeNull();
  });
  it("counts the walk to the station", () => {
    expect(crowdAdvice(file, "940GZZLUWSM", at("07:50"), 12)?.level).toBe("very busy");
  });
  it("finds the first quieter leave time within the hour", () => {
    const a = crowdAdvice(file, "940GZZLUWSM", at("08:20"), 10)!;
    expect(a.level).toBe("very busy");
    // Arrive 09:00 (busy, a level quieter): leave 08:50.
    expect(a.leaveFor?.level).toBe("busy");
    expect(a.leaveFor?.leave.toISOString()).toBe("2026-12-14T08:50:00.000Z");
  });
  it("rounds leave times up to five minutes", () => {
    const a = crowdAdvice(file, "940GZZLUWSM", at("09:05"), 7)!;
    expect(a.level).toBe("busy");
    // Arrive 09:30 (quiet): leave 09:23, rounded to 09:25.
    expect(a.leaveFor).toMatchObject({ level: "quiet" });
    expect(a.leaveFor?.leave.toISOString()).toBe("2026-12-14T09:25:00.000Z");
  });
  it("says nothing more when it's already quiet, or nothing is quieter within the hour", () => {
    expect(crowdAdvice(file, "940GZZLUWSM", at("10:00"), 5)?.leaveFor).toBeNull();
    const flat: CrowdingFile = { ...file, stations: { X: { name: "X", days: Object.fromEntries(["MON"].map((d) => [d, Array(96).fill(80)])) } } };
    expect(crowdAdvice(flat, "X", at("10:00"), 5)).toMatchObject({ level: "very busy", leaveFor: null });
  });
});
