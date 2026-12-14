import { describe, expect, it } from "vitest";
import { fetchCabwise, nearestRanks, rankOpen, type TaxiRank, type TaxiRanksFile } from "../src/lib/taxi";

const rank = (id: string, x: number, hours: TaxiRank["hours"]): TaxiRank => ({ id, name: id, x, y: 51.5, station: null, hours });
// 2026-12-14 is a Monday; London is on GMT in December.
const at = (s: string) => new Date(`2026-12-${s}Z`);

describe("Taxi ranks (DATA-43)", () => {
  it("reads TfL's hours", () => {
    expect(rankOpen(rank("a", 0, [{ days: "Mon - Sun", times: "24 hours", spaces: 4 }]), at("14T03:00:00"))).toBe(true);
    const night = rank("b", 0, [{ days: "Mon - Sun", times: "18:30 - 06:30", spaces: 2 }]);
    expect(rankOpen(night, at("14T12:00:00"))).toBe(false);
    expect(rankOpen(night, at("14T19:00:00"))).toBe(true);
    expect(rankOpen(night, at("14T05:00:00"))).toBe(true);
    const weekend = rank("c", 0, [{ days: "Fri - Sat", times: "22:00 - 05:00", spaces: 2 }]);
    expect(rankOpen(weekend, at("19T23:00:00"))).toBe(true); // Saturday night
    expect(rankOpen(weekend, at("20T02:00:00"))).toBe(true); // early Sunday, still Saturday's shift
    expect(rankOpen(weekend, at("21T02:00:00"))).toBe(false); // early Monday
    expect(rankOpen(rank("d", 0, [{ days: "Only in operation during events", times: "Only in operation during events", spaces: null }]), at("14T12:00:00"))).toBeNull();
  });
  it("picks the nearest open ranks", () => {
    const file: TaxiRanksFile = {
      area: "london-jubilee",
      source: "t",
      licence: "t",
      builtAt: "2026-12-14",
      ranks: [rank("far", -0.12, [{ days: "Mon - Sun", times: "24 hours", spaces: 3 }]), rank("near-closed", -0.1001, [{ days: "Mon - Sun", times: "18:30 - 06:30", spaces: 3 }]), rank("near", -0.1005, [{ days: "Mon - Sun", times: "24 hours", spaces: 3 }])],
    };
    const r = nearestRanks(file, [-0.1, 51.5], at("14T12:00:00"));
    expect(r.map((x) => x.id)).toEqual(["near", "far"]); // the closed one is skipped
  });
  it("keeps Cabwise firms with wheelchair cars and a number", async () => {
    const body = { Operators: { OperatorList: [{ TradingName: "A Cars", BookingsPhoneNumber: "020 1", NumberOfVehiclesWheelchair: 3, Distance: 0.5 }, { TradingName: "B Cars", BookingsPhoneNumber: "020 2", NumberOfVehiclesWheelchair: 0, Distance: 0.6 }] } };
    const f = (async () => new Response(JSON.stringify(body))) as unknown as typeof fetch;
    expect(await fetchCabwise([-0.1, 51.5], f)).toEqual([{ name: "A Cars", phone: "020 1", wheelchairCars: 3, km: 0.5 }]);
  });
});
