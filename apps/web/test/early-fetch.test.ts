import { afterEach, describe, expect, it } from "vitest";
import { CITIES } from "../src/lib/cities";
import { earlyFetchScript, takeEarly, workerFiles } from "../src/lib/early-fetch";

/** Run the <head> script against a stand-in page, and list what it asked for. */
function runScript(opts: { search?: string; saved?: string | null; controlled?: boolean }) {
  const asked: string[] = [];
  const win: Record<string, unknown> = {
    fetch: (u: string) => {
      asked.push(u);
      return Promise.resolve(new Response(new Uint8Array([1, 2, 3])));
    },
  };
  const env = {
    window: win,
    fetch: win.fetch,
    location: { search: opts.search ?? "" },
    document: { baseURI: "https://example.test/" },
    localStorage: { getItem: () => opts.saved ?? null },
    navigator: opts.controlled ? { serviceWorker: { controller: {} } } : {},
  };
  new Function(...Object.keys(env), earlyFetchScript())(...Object.values(env));
  return { asked, early: win.__cwEarly as { files: Record<string, Promise<Response>> } | undefined };
}

const abs = (f: string) => new URL(f, "https://example.test/").href;
const city = (id: string) => CITIES.find((c) => c.id === id)!;

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe("early downloads before hydration (SPEED-13)", () => {
  it("starts the saved city's routing files, graph first", () => {
    const { asked } = runScript({ saved: "london" });
    expect(asked).toEqual(workerFiles(city("london")).map(abs));
    expect(asked[0]).toBe(abs(city("london").graph));
  });

  it("follows a shared link's city over the saved one, and falls back to the first city", () => {
    expect(runScript({ search: "?c=newcastle&to=1,2", saved: "london" }).asked[0]).toBe(abs(city("newcastle").graph));
    expect(runScript({ saved: "nowhere" }).asked[0]).toBe(abs(CITIES[0]!.graph));
  });

  it("does nothing on a repeat visit the service worker answers", () => {
    expect(runScript({ saved: "london", controlled: true }).asked).toEqual([]);
  });

  it("hands each file over once, and leaves other cities' files alone", async () => {
    const { early } = runScript({ saved: "london" });
    (globalThis as { window?: unknown }).window = { __cwEarly: early };
    const got: [string, ArrayBuffer | number | null][] = [];
    const done = new Promise<void>((resolve) => {
      const urls = workerFiles(city("london")).map(abs);
      expect(takeEarly(workerFiles(city("edinburgh")).map(abs), () => undefined)).toEqual([]);
      expect(takeEarly(urls, (u, body) => got.push([u, body]) === urls.length && resolve())).toEqual(urls);
    });
    await done;
    expect(got.every(([, b]) => b instanceof ArrayBuffer && b.byteLength === 3)).toBe(true);
    expect(takeEarly(workerFiles(city("london")).map(abs), () => undefined)).toEqual([]);
  });
});
