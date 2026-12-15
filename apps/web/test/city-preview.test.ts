import { describe, expect, it } from "vitest";
import { CITY_PREVIEW_KEY, openCities, readCityPreview } from "../src/lib/city-preview";
import { CITIES } from "../src/lib/cities";

function memory(init: Record<string, string> = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}
const broken = {
  getItem: (): string | null => {
    throw new Error("blocked");
  },
  setItem: (): void => {
    throw new Error("blocked");
  },
};

describe("city preview flag (WIN-09)", () => {
  it("is off by default and remembers nothing", () => {
    const s = memory();
    expect(readCityPreview("", s)).toBe(false);
    expect(s.m.size).toBe(0);
  });

  it("turns on with ?preview, stays on, and ?preview=0 forgets it", () => {
    const s = memory();
    expect(readCityPreview("?preview", s)).toBe(true);
    expect(s.m.get(CITY_PREVIEW_KEY)).toBe("1");
    expect(readCityPreview("", s)).toBe(true);
    expect(readCityPreview("?preview=0", s)).toBe(false);
    expect(readCityPreview("", s)).toBe(false);
  });

  it("works without storage", () => {
    expect(readCityPreview("?preview=1", broken)).toBe(true);
    expect(readCityPreview("", broken)).toBe(false);
  });

  it("keeps preview cities out of the picker unless it is on", () => {
    const preview = CITIES.filter((c) => c.preview).map((c) => c.id);
    expect(preview).toContain("glasgow");
    expect(openCities(CITIES, false).map((c) => c.id)).not.toContain("glasgow");
    expect(openCities(CITIES, true).map((c) => c.id)).toContain("glasgow");
    // The first city, the default for everyone, is never a preview.
    expect(CITIES[0]!.preview).toBeFalsy();
  });
});
