import { describe, expect, it } from "vitest";
import { CITIES } from "../src/lib/cities";
import { formatBytes, GLYPHS, liveFiles, ownFiles, packBytes, packFiles, STONES } from "../src/lib/city-pack";
import { workerFiles } from "../src/lib/early-fetch";

describe("city packs (WIN-07)", () => {
  for (const c of CITIES) {
    it(`${c.name}: holds everything the app reads for the city, and no live news`, () => {
      const files = packFiles(c);
      for (const f of workerFiles(c)) expect([...files, ...liveFiles(c)]).toContain(f);
      for (const f of [c.basemap, c.index, GLYPHS, ...STONES]) expect(files).toContain(f);
      for (const f of liveFiles(c)) expect(files).not.toContain(f);
      expect(new Set(files).size).toBe(files.length);
    });
    it(`${c.name}: Remove leaves the shared glyphs and stones for the other cities`, () => {
      const own = ownFiles(c);
      expect(own).toContain(c.graph);
      expect(own).not.toContain(GLYPHS);
      for (const s of STONES) expect(own).not.toContain(s);
    });
  }
  it("only London carries Tube crowding", () => {
    expect(CITIES.filter((c) => packFiles(c).includes("graph/london-crowding.json")).map((c) => c.id)).toEqual(["london"]);
  });
  it("adds sizes, and gives up on a file the build didn't list", () => {
    expect(packBytes(["a", "b"], { a: 1, b: 2 })).toBe(3);
    expect(packBytes(["a", "c"], { a: 1 })).toBeNull();
  });
  it("says sizes plainly", () => {
    expect(formatBytes(15_545_177)).toBe("16 MB");
    expect(formatBytes(4_393_088)).toBe("4.4 MB");
    expect(formatBytes(850_000)).toBe("850 KB");
    expect(formatBytes(10)).toBe("1 KB");
  });
});
