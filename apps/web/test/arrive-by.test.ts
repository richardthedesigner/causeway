import { describe, expect, it } from "vitest";
import { leaveFor, rideSpareSeconds, timingWords } from "../src/lib/arrive-by";

const T = (hhmm: string) => new Date(`2026-12-14T${hhmm}:00Z`);
const hm = (d: Date) => d.toISOString().slice(11, 16);

describe("leaveFor (WIN-05)", () => {
  it("a walk that takes the same time whenever: leave that long before", () => {
    const r = leaveFor(T("19:00"), T("17:00"), () => 22 * 60)!;
    expect(hm(r.leaveAt)).toBe("18:38");
    expect(hm(r.arriveAt)).toBe("19:00");
    expect(r.late).toBe(false);
  });

  it("a ride whose wait grows later in the evening: still on time", () => {
    // 20 minutes before 18:30, 35 minutes after (buses thin out).
    const secs = (d: Date) => (d.getTime() < T("18:30").getTime() ? 20 : 35) * 60;
    const r = leaveFor(T("19:00"), T("17:00"), secs)!;
    expect(r.arriveAt.getTime()).toBeLessThanOrEqual(T("19:00").getTime());
    expect(r.late).toBe(false);
    expect(hm(r.leaveAt) <= "18:29" || hm(r.leaveAt) === "18:25").toBe(true);
  });

  it("never arrives after the time asked for unless it's too late already", () => {
    for (const mins of [3, 17, 44, 61, 95]) {
      const secs = (d: Date) => (mins + (d.getUTCMinutes() % 7)) * 60;
      const r = leaveFor(T("20:00"), T("15:00"), secs)!;
      expect(r.arriveAt.getTime()).toBeLessThanOrEqual(T("20:00").getTime());
    }
  });

  it("too late even leaving now: leave now, and say so", () => {
    const r = leaveFor(T("18:10"), T("18:00"), () => 25 * 60)!;
    expect(hm(r.leaveAt)).toBe("18:00");
    expect(hm(r.arriveAt)).toBe("18:25");
    expect(r.late).toBe(true);
  });

  it("no way at the time guessed: tries earlier", () => {
    const secs = (d: Date) => (d.getTime() >= T("18:15").getTime() ? null : 30 * 60);
    const r = leaveFor(T("19:00"), T("17:00"), secs)!;
    expect(r.leaveAt.getTime()).toBeLessThan(T("18:15").getTime());
    expect(r.arriveAt.getTime()).toBeLessThanOrEqual(T("19:00").getTime());
  });

  it("no way at all: null", () => {
    expect(leaveFor(T("19:00"), T("17:00"), () => null)).toBeNull();
  });

  it("leaves on the minute", () => {
    const r = leaveFor(T("19:00"), new Date("2026-12-14T17:00:31Z"), () => 600.5)!;
    expect(r.leaveAt.getUTCSeconds()).toBe(0);
  });
});

describe("rideSpareSeconds", () => {
  it("allows the other half of the gap for each ride", () => {
    expect(rideSpareSeconds([{ seconds: 300, perHour: 6 }])).toBe(300);
    expect(rideSpareSeconds([{ seconds: 900, perHour: 2 }, { seconds: 120, perHour: 15 }])).toBe(900 + 120);
    expect(rideSpareSeconds([null])).toBe(0);
  });
});

describe("timingWords", () => {
  const t = { arriveBy: "2026-12-14T19:00:00Z", leaveAt: "2026-12-14T18:12:00Z", arriveAt: "2026-12-14T18:56:00Z", spareMin: 8, late: false };
  it("leads with when to leave", () => {
    expect(timingWords(t, false)).toEqual({ head: "Leave by 18:12 to arrive by 19:00", detail: "Usually there about 18:48. That allows 8 min for a long wait at the stop." });
  });
  it("a walk has no spare time to explain", () => {
    expect(timingWords({ ...t, spareMin: 0 }, false).detail).toBe("Arriving about 18:56.");
  });
  it("leaving now", () => {
    expect(timingWords(t, true).head).toBe("Leave now to arrive by 19:00");
  });
  it("too late says so plainly", () => {
    expect(timingWords({ ...t, late: true, arriveAt: "2026-12-14T19:12:00Z" }, true)).toEqual({ head: "Arrive about 19:12", detail: "Leaving now gets you there after 19:00." });
  });
});
