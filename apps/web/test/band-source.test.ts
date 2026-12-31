import { describe, expect, it } from "vitest";
import { sourceFull, sourceShort, wantsRecheck } from "../src/lib/band-source";
import type { BandSource, StreetBand } from "../src/lib/street-bands";

const from = (surface: BandSource | null, slope: BandSource | null = null, state: StreetBand["state"] = "measured") => ({ state, from: { surface, slope } });
const lidar: BandSource = { source: "lidar-scotland", at: "2022-07-06" };

describe("who measured a stretch (FEAT-99)", () => {
  it("says who and the year on the row", () => {
    expect(sourceShort(from({ source: "osm", at: "2021-03-02T10:00:00Z" }))).toBe("Mapped 2021");
    expect(sourceShort(from({ source: "council", at: "2026-12-03" }))).toBe("Council record 2026");
  });

  it("says who with no year when there is no date", () => expect(sourceShort(from({ source: "osm", at: null }))).toBe("Mapped"));

  it("owns up to a surface nobody has mapped, though the slope is measured", () => {
    expect(sourceShort(from(null, lidar))).toBe("Surface not mapped");
    expect(sourceFull(from(null, lidar))).toBe("Nobody has mapped the surface. Slope from a laser survey from the air, July 2022.");
  });

  it("gives both facts in full", () => {
    expect(sourceFull(from({ source: "osm", at: "2021-03-02T10:00:00Z" }, lidar))).toBe("Surface from OpenStreetMap volunteers, March 2021. Slope from a laser survey from the air, July 2022.");
  });

  it("says nothing for a ride or a stretch nobody has measured", () => {
    expect(sourceShort(from({ source: "osm", at: null }, null, "ride"))).toBeNull();
    expect(sourceFull({ state: "unknown" })).toBeNull();
  });

  it("asks for a fresh look after three years, or with no surface at all", () => {
    const now = new Date("2026-10-05T12:00:00Z");
    const at = (d: string) => wantsRecheck(from({ source: "osm", at: d }), now);
    expect(at("2023-10-04T00:00:00Z")).toBe(true);
    expect(at("2023-10-06T00:00:00Z")).toBe(false);
    expect(wantsRecheck(from(null, lidar), now)).toBe(true);
    expect(wantsRecheck(from({ source: "osm", at: null }), now)).toBe(false);
  });
});
