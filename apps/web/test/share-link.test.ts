import { describe, expect, it } from "vitest";
import { parseShare, shareText, shareUrl, withoutShare } from "../src/lib/share-link";
import type { Place } from "../src/lib/plan-types";

const museum: Place = { id: "nms", name: "National Museum of Scotland", kind: "Museum", lon: -3.189712345, lat: 55.946912345 };
const home: Place = { id: "x", name: "Causewayside", kind: "Street", lon: -3.1812, lat: 55.9385 };

describe("share a journey (WIN-04)", () => {
  it("round-trips the city, destination and a chosen start, to about a metre", () => {
    const url = shareUrl("https://causeway.example/?v3", "edinburgh", museum, home);
    expect(url).toContain("c=edinburgh");
    expect(url).not.toContain("v3");
    const j = parseShare(new URL(url).search)!;
    expect(j.city.id).toBe("edinburgh");
    expect(j.to).toMatchObject({ name: "National Museum of Scotland", lat: 55.94691, lon: -3.18971 });
    expect(j.from).toMatchObject({ name: "Causewayside", lat: 55.9385, lon: -3.1812 });
  });

  it("leaves out the start when you're starting from where you are", () => {
    const j = parseShare(new URL(shareUrl("https://c.example/", "edinburgh", museum, null)).search)!;
    expect(j.from).toBeNull();
  });

  it("never carries anything but places: no device, limits or names of people", () => {
    const url = new URL(shareUrl("https://c.example/", "edinburgh", museum, home));
    expect([...url.searchParams.keys()].sort()).toEqual(["c", "f", "fn", "tn", "to"]);
  });

  it("ignores links for other cities, points far outside the city, or nonsense", () => {
    expect(parseShare("?c=paris&to=48.85,2.35&tn=x")).toBeNull();
    expect(parseShare("?c=edinburgh&to=51.5,-0.12&tn=London")).toBeNull();
    expect(parseShare("?c=edinburgh&to=abc&tn=x")).toBeNull();
    expect(parseShare("?c=edinburgh")).toBeNull();
    expect(parseShare("")).toBeNull();
  });

  it("keeps a good destination when the start is broken", () => {
    const j = parseShare("?c=edinburgh&to=55.9469,-3.1897&tn=Museum&f=nope&fn=x")!;
    expect(j.to.name).toBe("Museum");
    expect(j.from).toBeNull();
  });

  it("cleans names: control characters out, long ones cut, a blank one named", () => {
    expect(parseShare("?c=edinburgh&to=55.9469,-3.1897&tn=" + encodeURIComponent("A\u0000\nB  <b>"))!.to.name).toBe("A B <b>");
    expect(parseShare("?c=edinburgh&to=55.9469,-3.1897&tn=" + "x".repeat(200))!.to.name).toHaveLength(80);
    expect(parseShare("?c=edinburgh&to=55.9469,-3.1897")!.to.name).toBe("A shared place");
  });

  it("clears the journey from the address bar and keeps other settings", () => {
    expect(withoutShare("https://c.example/?v3&c=edinburgh&to=55.9,-3.1&tn=x")).toBe("https://c.example/?v3=");
  });

  it("says what the link is", () => {
    expect(shareText(museum, "14:05")).toBe("I'm heading to National Museum of Scotland. I should be there about 14:05. The way:");
    expect(shareText(museum, null)).toBe("A way to National Museum of Scotland, planned for whoever opens it:");
  });
});
