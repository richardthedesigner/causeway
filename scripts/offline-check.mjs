/**
 * WIN-07: the install card, "Keep this city offline", and the app with no signal, on the built app.
 *
 * Serves apps/web/out on localhost (a secure context, so the service worker runs), registers sw.js,
 * marks one recent place so the card is due, keeps Edinburgh, then goes offline and opens the app
 * again. Checks each state of the card and the "Your data" section with axe, light and dark, and
 * at 320 px with 200% text for overflow. Stills go to docs/ux/v3/review/offline/ with --stills.
 *
 *   pnpm web:build && node scripts/offline-check.mjs [--stills]
 */
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const OUT = new URL("../apps/web/out", import.meta.url).pathname;
const STILLS = process.argv.includes("--stills") ? new URL("../docs/ux/v3/review/offline/", import.meta.url).pathname : null;
if (STILLS) mkdirSync(STILLS, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png" };

if (!existsSync(OUT)) throw new Error("apps/web/out missing: run pnpm web:build first");
const server = createServer((req, res) => {
  let p = normalize(decodeURIComponent((req.url ?? "/").split("?")[0]));
  if (p.endsWith("/")) p += "index.html";
  let f = join(OUT, p);
  if (!existsSync(f) && existsSync(`${f}.html`)) f += ".html";
  if (!f.startsWith(OUT) || !existsSync(f) || !statSync(f).isFile()) return res.writeHead(404).end();
  const size = statSync(f).size;
  const head = { etag: `"${size}"`, "content-type": TYPES[extname(f)] ?? "application/octet-stream" };
  if (req.headers["if-none-match"] === head.etag) return res.writeHead(304, head).end();
  const r = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? "");
  if (r) {
    const s = Number(r[1]);
    const e = Math.min(r[2] ? Number(r[2]) : size - 1, size - 1);
    res.writeHead(206, { ...head, "content-range": `bytes ${s}-${e}/${size}`, "content-length": e - s + 1 });
    return createReadStream(f, { start: s, end: e }).pipe(res);
  }
  res.writeHead(200, { ...head, "content-length": size, "accept-ranges": "bytes" });
  createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://localhost:${server.address().port}/`;
const failures = [];
const browser = await chromium.launch();

async function axe(page, what) {
  await page.addScriptTag({ content: AXE });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(", ")}`));
  for (const x of v) failures.push(`${what} / ${x}`);
  console.log(`${what}: ${v.length ? v.join("; ") : "no axe violations"}`);
}

/** Wider than the screen at 320 px and 200% text: the card must reflow. */
async function overflow(page, sel, what) {
  const wide = await page.evaluate((s) => [...document.querySelectorAll(`${s}, ${s} *`)].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length, sel);
  console.log(`${what}: ${wide ? `${wide} element(s) past the edge` : "reflows"}`);
  if (wide) failures.push(`${what} / ${wide} element(s) past the edge`);
}

async function show(page, sel) {
  // Keyboard focus opens the sheet fully (WCAG 2.4.11), as someone tabbing to the card would.
  await page.keyboard.press("Tab");
  await page.locator(sel).locator("button").first().focus();
  await page.locator(sel).evaluate((e) => e.scrollIntoView({ block: "center" }));
  await page.waitForTimeout(500);
}

async function setUp(opts) {
  const ctx = await browser.newContext({ viewport: opts.zoom ? { width: 320, height: 640 } : { width: 390, height: 844 }, deviceScaleFactor: STILLS ? 2 : 1, colorScheme: opts.scheme ?? "light" });
  // The type comes from Google; this container can't reach it.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: "text/css", body: "" }));
  // Live feeds the app asks for: answered empty so nothing waits.
  await ctx.route(/open-meteo|sepa\.org|tfl\.gov|environment\.data|ukhsa|postcodes|komoot|supabase/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on("pageerror", (e) => failures.push(`page error: ${e.message}`));
  await page.goto(`${base}?v3`);
  await page.evaluate(async () => {
    localStorage.setItem("causewayside.recents.edinburgh.v1", JSON.stringify([{ id: "meadows", name: "The Meadows", kind: "Park", lon: -3.1925, lat: 55.9405 }]));
    await navigator.serviceWorker.register("sw.js");
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  if (opts.zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  await page.getByText("Use it with no signal").waitFor({ timeout: 60_000 });
  return { ctx, page };
}

const CARD = "section[aria-labelledby=offline-h]";
for (const scheme of ["light", "dark"]) {
  const { ctx, page } = await setUp({ scheme });
  await show(page, CARD);
  await axe(page, `card, ${scheme}`);
  if (STILLS) await page.screenshot({ path: `${STILLS}card-${scheme}.png` });
  await page.getByRole("button", { name: /Keep Edinburgh offline/ }).click();
  await page.getByText("Edinburgh is on this phone").waitFor({ timeout: 120_000 });
  await show(page, CARD);
  await axe(page, `kept, ${scheme}`);
  if (STILLS) await page.screenshot({ path: `${STILLS}kept-${scheme}.png` });
  if (scheme === "light") {
    const files = await page.evaluate(async () => (await (await caches.open("causewayside-v2")).keys()).map((r) => new URL(r.url).pathname));
    for (const f of ["/basemap/edinburgh-central.pmtiles", "/places/edinburgh-central.toiletmap.json", "/stone/stone-fog@3x.webp"]) if (!files.includes(f)) failures.push(`kept: ${f} not cached`);
    // With no signal: the app opens, a shared link's address too, and the map draws.
    await ctx.setOffline(true);
    await page.goto(`${base}?v3&c=edinburgh`);
    await page.getByText("No signal").first().waitFor({ timeout: 60_000 }).catch(() => failures.push("offline: the app didn't open"));
    await page.getByText(/Loading Edinburgh/).waitFor({ state: "detached", timeout: 60_000 }).catch(() => failures.push("offline: Edinburgh didn't load"));
    console.log("offline: opened, Edinburgh loaded");
    if (STILLS) await page.screenshot({ path: `${STILLS}no-signal.png` });
    await ctx.setOffline(false);
    // Your data: the lasting home for the same choices.
    await page.goto(`${base}?v3`);
    await page.getByRole("button", { name: "Your data" }).evaluate((b) => b.click());
    await page.getByRole("heading", { name: "With no signal" }).waitFor();
    await axe(page, "Your data, kept");
    if (STILLS) await page.locator("section[aria-labelledby=offline-data-h]").screenshot({ path: `${STILLS}your-data.png` });
  }
  await ctx.close();
}
{
  const { ctx, page } = await setUp({ zoom: true });
  await show(page, CARD);
  await overflow(page, CARD, "card, 320 px at 200% text");
  if (STILLS) await page.screenshot({ path: `${STILLS}card-320-200.png` });
  await ctx.close();
}
await browser.close();
server.close();
if (failures.length) {
  console.error(`\n${failures.length} problem(s):\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("\nOffline and install: all checks passed.");
