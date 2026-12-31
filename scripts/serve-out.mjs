/**
 * Serve the static export (apps/web/out) for browser checks, with the same
 * response headers Vercel adds from apps/web/vercel.json, so a Content
 * Security Policy that would break the app fails here first (SEC-01).
 * Used by scripts/a11y-check.mjs and scripts/e2e.mjs.
 */
import { createReadStream, existsSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const WEB = join(import.meta.dirname, "../apps/web");
const OUT = join(WEB, "out");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".gz": "application/gzip", ".pmtiles": "application/octet-stream", ".webmanifest": "application/manifest+json", ".ico": "image/x-icon", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff2": "font/woff2" };

/** Headers from vercel.json rules that apply to every path ("/(.*)"). */
function vercelHeaders() {
  const config = JSON.parse(readFileSync(join(WEB, "vercel.json"), "utf8"));
  const out = {};
  for (const rule of config.headers ?? []) if (rule.source === "/(.*)") for (const h of rule.headers) out[h.key] = h.value;
  // Served over http locally: upgrading requests to https would break every fetch.
  if (out["Content-Security-Policy"]) out["Content-Security-Policy"] = out["Content-Security-Policy"].replace(/;\s*upgrade-insecure-requests/, "");
  delete out["Strict-Transport-Security"];
  return out;
}

export async function serveOut() {
  if (!existsSync(OUT)) throw new Error("apps/web/out missing: run pnpm web:build first");
  const headers = vercelHeaders();
  const server = createServer((req, res) => {
    let path = normalize(decodeURIComponent((req.url ?? "/").split("?")[0]));
    if (path.endsWith("/")) path += "index.html";
    const file = join(OUT, path);
    if (!file.startsWith(OUT) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
    const type = TYPES[extname(file)] ?? "application/octet-stream";
    const size = statSync(file).size;
    // Byte ranges, as Vercel serves them, so the base map is read the way it is in production (D-079).
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
    if (range) {
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : size - 1, size - 1);
      if (start > end) return res.writeHead(416, { ...headers, "content-range": `bytes */${size}` }).end();
      res.writeHead(206, { ...headers, "content-type": type, etag: `"${size}"`, "accept-ranges": "bytes", "content-range": `bytes ${start}-${end}/${size}`, "content-length": end - start + 1 });
      return createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { ...headers, "content-type": type, etag: `"${size}"`, "accept-ranges": "bytes" });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  return { url: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() };
}

/** Locally the pre-installed Chromium may not match Playwright's expected build; CI installs the right one. */
export async function launchBrowser() {
  const browser = await chromium.launch(existsSync("/opt/pw-browsers/chromium") && !process.env.CI ? { executablePath: "/opt/pw-browsers/chromium" } : {});
  if (process.env.DESIGN_V3 !== "1") return browser;
  // Every page with design v3 on, as if the phone had opened `?v3` before (apps/web/src/lib/design-flag.ts).
  const plain = browser.newContext.bind(browser);
  browser.newContext = async (options) => {
    const ctx = await plain(options);
    await ctx.addInitScript(() => localStorage.getItem("cw-design-v3") ?? localStorage.setItem("cw-design-v3", "1"));
    return ctx;
  };
  return browser;
}

/** Is this run checking design v3? The words that differ between the two designs, so one journey can run in either. */
export const V3 = process.env.DESIGN_V3 === "1";
export const START = V3 ? /^GO\b/ : "Start";
export const SETUP = V3 ? "How do you get around?" : "What do you use?";
export const ADD_REPORT = V3 ? /^(Report what's here|What's in the way\?|Noted)$/ : "Add a report";
/** In design v3 a report starts with Good or Bad (FEAT-79). */
export const saysBad = async (sheet) => {
  if (V3) await sheet.getByRole("button", { name: /^Bad/ }).click();
};
export const SAVE_REPORT = V3 ? "Send" : "Save";
export const REPORT_SAVED = V3 ? "Noted." : "Saved. Thank you.";

/** Collect Content Security Policy violations on a page, so a check can fail on them. */
export function watchCsp(page, into) {
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy/i.test(m.text())) into.push(m.text());
  });
}

/**
 * Where the phone says you are, per city: a few tens of metres from the city's start (apps/web/src/lib/cities.ts), so a
 * request carrying your position can be told apart from one carrying the start (FEAT-20).
 */
export const HERE = {
  edinburgh: { latitude: 55.9387, longitude: -3.1815 },
  newcastle: { latitude: 54.9724, longitude: -1.6126 },
  london: { latitude: 51.5009, longitude: -0.1266 },
};

/** Browser context options for a phone that shares its location, standing in `city`. */
export const hereIn = (city) => ({ permissions: ["geolocation"], geolocation: HERE[city] });

/** Collect any request whose address or body carries the position from `hereIn` (D-009: it never leaves the phone). */
export function watchPosition(page, city, into) {
  const { latitude, longitude } = HERE[city];
  const marks = [latitude.toFixed(4), longitude.toFixed(4)];
  page.on("request", (r) => {
    const sent = `${r.url()} ${r.postData() ?? ""}`;
    for (const m of marks) if (sent.includes(m)) into.push(`position leak: "${m}" sent to ${r.url().split("?")[0]}`);
  });
}
