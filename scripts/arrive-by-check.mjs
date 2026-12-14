/**
 * WIN-05 (D-113): arrive by a time in design v3. Plans a trip that uses a bus, opens "when" from the arrival line,
 * sets "Arrive by" and reads the route's leave-by line. Screenshots to the folder given (default /tmp).
 *   pnpm web:build && node scripts/arrive-by-check.mjs [out-dir] [city] [destination]
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { hereIn, launchBrowser, serveOut } from "./serve-out.mjs";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

const out = process.argv[2] ?? "/tmp";
const city = process.argv[3] ?? "edinburgh";
const dest = process.argv[4] ?? "Ocean Terminal";
const server = await serveOut();
const browser = await launchBrowser();
let failed = false;
for (const scheme of ["light", "dark"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: scheme, reducedMotion: "reduce", ...hereIn(city) });
  const page = await ctx.newPage();
  await page.goto(server.url + "?v3");
  const where = page.getByPlaceholder("Where to?");
  await where.waitFor({ timeout: 60_000 });
  await where.fill(dest);
  await page.getByRole("option").first().click();
  await page.waitForTimeout(8000);
  // The arrival line opens "when you're going".
  await page.locator("#v3-unfold header button[aria-controls='v3-when']").click();
  // Ninety minutes from now on the UK clock.
  const at = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(Date.now() + 90 * 60_000));
  await page.locator("#v3-when").getByLabel("Arrive by").fill(at);
  await page.waitForTimeout(8000);
  await page.screenshot({ path: `${out}/arrive-by-picker-${scheme}.png` });
  // Axe (WCAG 2.2 AA) with the picker open.
  await page.addScriptTag({ content: AXE });
  const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`));
  console.log(`${scheme}: ${v.length} axe violation${v.length === 1 ? "" : "s"}`);
  for (const x of v) console.log("  " + x);
  if (v.length) failed = true;
  const head = await page.locator("#v3-unfold header").innerText().catch(() => "(no header)");
  console.log(`${scheme}: arrive by ${at}; route header "${head.replace(/\s+/g, " ")}"`);
  const panel = await page.locator("[data-route-panel]").innerText().catch(() => "");
  const line = panel.split("\n").find((l) => /Usually there|Arriving about|gets you there after/.test(l));
  console.log(`${scheme}: detail "${line ?? "(none)"}"`);
  if (!/Leave (by|now)|Arrive about/.test(head)) failed = true;
  await page.locator("#v3-unfold header button[aria-controls='v3-when']").click();
  await page.screenshot({ path: `${out}/arrive-by-route-${scheme}.png` });
  await ctx.close();
}
await browser.close();
server.close();
if (failed) {
  console.error("No leave-by line on the route.");
  process.exit(1);
}
