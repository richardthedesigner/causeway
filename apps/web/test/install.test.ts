import { describe, expect, it } from "vitest";
import { installWay, isIos } from "../src/lib/install";
import { INSTALL_SCRIPT } from "../src/lib/install-script";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1";
const IPAD = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Mobile Safari/537.36";

describe("install (WIN-07)", () => {
  it("knows an iPad that asks for the desktop site by its touch screen", () => {
    expect(isIos(IPHONE, 5)).toBe(true);
    expect(isIos(IPAD, 5)).toBe(true);
    expect(isIos(IPAD, 0)).toBe(false);
    expect(isIos(ANDROID, 5)).toBe(false);
  });
  it("picks the way in", () => {
    expect(installWay({ standalone: true, prompt: true, ua: ANDROID, touchPoints: 5 })).toBe("installed");
    expect(installWay({ standalone: false, prompt: true, ua: ANDROID, touchPoints: 5 })).toBe("prompt");
    expect(installWay({ standalone: false, prompt: false, ua: IPHONE, touchPoints: 5 })).toBe("ios");
    expect(installWay({ standalone: false, prompt: false, ua: ANDROID, touchPoints: 5 })).toBe("none");
  });
  it("keeps the browser's install event for later", () => {
    const handlers: Record<string, (e: unknown) => void> = {};
    const win: Record<string, unknown> = { addEventListener: (t: string, h: (e: unknown) => void) => (handlers[t] = h), dispatchEvent: () => true };
    new Function("window", "Event", INSTALL_SCRIPT)(win, class {});
    let stopped = false;
    const ev = { preventDefault: () => (stopped = true) };
    handlers.beforeinstallprompt!(ev);
    expect(stopped).toBe(true);
    expect(win.__cwInstall).toBe(ev);
    handlers.appinstalled!({});
    expect(win.__cwInstall).toBeNull();
  });
});
