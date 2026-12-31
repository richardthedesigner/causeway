import { afterEach, describe, expect, it, vi } from "vitest";
import { buzz, canShare, isNative, pageBase, sayNatively, turnSymbol } from "../src/lib/native";

// WIN-12: the iOS app takes native paths; every browser keeps the web APIs it had.
describe("native bridge", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is not native on the server or in a browser", () => {
    expect(isNative()).toBe(false);
    vi.stubGlobal("window", {});
    expect(isNative()).toBe(false);
  });

  it("is native when Capacitor says so", () => {
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true } });
    expect(isNative()).toBe(true);
    expect(canShare()).toBe(true);
  });

  it("points shared links at the website from the app, and at this page in a browser", () => {
    vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true } });
    expect(pageBase()).toBe("https://causeway.richardthedesigner.com/");
    vi.stubGlobal("window", {});
    vi.stubGlobal("location", { origin: "https://example.org", pathname: "/app/" });
    expect(pageBase()).toBe("https://example.org/app/");
  });

  it("vibrates through the browser outside the app, three taps for a hazard", () => {
    const vibrate = vi.fn();
    vi.stubGlobal("window", {});
    vi.stubGlobal("navigator", { vibrate });
    buzz(true);
    buzz(false);
    expect(vibrate.mock.calls).toEqual([[[60, 60, 60]], [80]]);
  });

  it("picks the lock screen's turn symbol from the manoeuvre", () => {
    expect(turnSymbol(null)).toBe("flag.checkered");
    expect(turnSymbol({ type: "arrive", short: "Arrive" })).toBe("flag.checkered");
    expect(turnSymbol({ type: "board", short: "Board" })).toBe("tram.fill");
    expect(turnSymbol({ type: "turn", short: "Turn left" })).toBe("arrow.turn.up.left");
    expect(turnSymbol({ type: "turn", short: "Bear right" })).toBe("arrow.turn.up.right");
    expect(turnSymbol({ type: "continue", short: "Straight on" })).toBe("arrow.up");
  });

  it("leaves speech to the browser outside the app", () => {
    vi.stubGlobal("window", {});
    expect(sayNatively("Turn left")).toBe(false);
  });
});
