/**
 * Stills of design v3's navigation screen (FEAT-87): Warrender Park Road to the
 * Grassmarket in preview, light and dark, 390 px and 320 px at 200% text.
 *   pnpm web:build && node scripts/v3-nav-stills.mjs [outdir] [destination] [start]
 */
import { hereIn, launchBrowser, serveOut } from "./serve-out.mjs";

const out = process.argv[2] ?? "/tmp/stills";
const dest = process.argv[3] ?? "Grassmarket";
const from = process.argv[4] ?? "Warrender Park Road";
const server = await serveOut();
const browser = await launchBrowser();
const shoot = async (scheme, width, height, big, times) => {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: scheme });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "edinburgh"));
  await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
  // The preview steps along the route every 500 ms: run that step 20 times as often, so the stills reach further along.
  await page.addInitScript(() => {
    const si = window.setInterval.bind(window);
    window.setInterval = (fn, ms, ...a) => si(fn, ms === 500 && window.__fast ? 25 : ms, ...a);
  });
  // On the street (D-093) starts navigation differently; the earlier v3 route result reaches the same navigation screen.
  await page.goto(`${server.url}?v3&v3dir=base`);
  if (big) await page.addStyleTag({ content: "html{font-size:200% !important}" });
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(800);
  await page.getByPlaceholder("Where to?").fill(dest);
  await page.getByRole("option").first().click();
  await page.getByPlaceholder("Where are you starting from?").fill(from);
  await page.waitForTimeout(600);
  await page.getByRole("option").first().click();
  await page.getByRole("button", { name: "Pull up for the way" }).click({ timeout: 90_000 });
  await page.waitForTimeout(1600);
  await page.evaluate(() => (window.__fast = true));
  await page.getByRole("button", { name: "GO", exact: true }).click();
  await page.getByRole("region", { name: "Next instruction" }).waitFor({ timeout: 30_000 });
  let t0 = 0;
  for (const t of times) {
    await page.waitForTimeout((t - t0) / 20);
    t0 = t;
    const name = `${out}/nav-${scheme}-${width}${big ? "-200" : ""}-${String(Math.round(t / 1000)).padStart(3, "0")}s.png`;
    await page.screenshot({ path: name });
    console.log(name);
  }
  // Arrived: answer "How was it?" with Good and show what it says (FEAT-93).
  const good = page.getByRole("button", { name: "Good", exact: true });
  if (await good.count()) {
    await good.click();
    const name = `${out}/nav-${scheme}-${width}${big ? "-200" : ""}-noted.png`;
    await page.screenshot({ path: name });
    console.log(name);
  }
  await ctx.close();
};
const times = (process.env.TIMES ?? "3000,40000,90000,200000,600000").split(",").map(Number);
await shoot("dark", 390, 844, false, times);
await shoot("light", 390, 844, false, [times[1]]);
await shoot("dark", 320, 640, true, [times[0]]);
await browser.close();
server.close();
