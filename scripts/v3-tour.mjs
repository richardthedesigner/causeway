/**
 * Every design v3 screen as stills, for a critique or a launch check (FEAT-84): first visit, home, setup, search,
 * a route of each verdict, the board, "When", notes, reports, map layers, your data, navigation, arrival and desktop.
 *   pnpm web:build && node scripts/v3-tour.mjs [outdir] [filter]
 * SCHEMES=light,dark and DPR=2 by default. Three journeys run at a time.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { hereIn, launchBrowser, serveOut } from "./serve-out.mjs";

const OUT = process.argv[2] ?? "/tmp/v3-tour";
const only = process.argv[3];
mkdirSync(OUT, { recursive: true });
const server = await serveOut();
const browser = await launchBrowser();
const missing = [];

async function open(scheme, { w = 390, h = 844, device = true, here = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: Number(process.env.DPR ?? 2), colorScheme: scheme, reducedMotion: "reduce", locale: "en-GB", timezoneId: "Europe/London", ...(here ? hereIn("edinburgh") : {}) });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8_000);
  // Monday midday, so the buses run and the stills repeat. The preview steps every 500 ms: `__fast` runs it 20 times as often.
  await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
  await page.addInitScript(() => { const si = window.setInterval.bind(window); window.setInterval = (f, ms, ...a) => si((...x) => f(...x), ms === 500 && window.__fast ? 25 : ms, ...a); });
  await page.goto(`${server.url}?v3`);
  const where = page.getByPlaceholder("Where to?");
  await where.waitFor({ timeout: 60_000 });
  const shot = async (name) => { await page.waitForTimeout(700); await page.screenshot({ path: join(OUT, `${name}-${scheme}.png`), clip: { x: 0, y: 0, width: w, height: h - 1 } }); };
  if (device) await setup(page);
  const go = async (dest, from) => {
    await where.fill(dest); await page.waitForTimeout(500); await page.getByRole("option").first().click();
    if (from) { await page.getByPlaceholder("Where are you starting from?").fill(from); await page.waitForTimeout(500); await page.getByRole("option").first().click(); }
    await page.locator("#v3-way ol").first().waitFor({ timeout: 30_000 }); await page.waitForTimeout(2000);
  };
  return { ctx, page, where, shot, go };
}

async function setup(page, shot) {
  await page.getByRole("button", { name: "Set up how you get around" }).first().click();
  await page.getByRole("radio", { name: /^Manual wheelchair/ }).first().click();
  if (shot) await shot("setup-1-device");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Name").fill("Manual chair");
  if (shot) await shot("setup-2-name");
  await page.getByRole("button", { name: "Next" }).click();
  if (shot) await shot("setup-3-limits");
  await page.getByRole("button", { name: /^Save / }).click();
  if (shot) await shot("setup-4-tip");
  await page.getByRole("button", { name: "Got it" }).click({ timeout: 2000 }).catch(() => undefined);
  await page.waitForTimeout(300);
}

const toEnd = (page) => page.locator("[data-route-panel]").first().evaluate((el) => el.scrollTo(0, el.scrollHeight));
async function verdict(scheme, name, to, from) {
  const { page, shot, go, ctx } = await open(scheme, { here: false });
  await go(to, from); await shot(`verdict-${name}-1`);
  await page.locator("#v3-way-h").focus(); await page.keyboard.press("Tab"); await page.waitForTimeout(700);
  await page.locator("[data-route-panel]").first().evaluate((el) => el.scrollTo(0, 0)); await shot(`verdict-${name}-2-board`);
  await toEnd(page); await shot(`verdict-${name}-3-end`);
  await ctx.close();
}
const journeys = {
  async first(scheme) {
    const { page, shot, where, ctx } = await open(scheme, { device: false });
    await page.waitForTimeout(2500); // the base map arrives after the page
    await shot("home-1-first-visit");
    await setup(page, shot);
    await where.focus();
    await shot("search-1-open");
    await where.fill("cafe");
    await shot("search-2-results");
    await ctx.close();
  },
  async home(scheme) {
    const { page, shot, go, ctx } = await open(scheme);
    await go("Grassmarket");
    const save = page.getByRole("button", { name: /Save this place/ });
    if (await save.count()) { await save.first().click(); await shot("route-save"); const h = page.getByRole("button", { name: /^Home$/ }); if (await h.count()) await h.first().click(); await shot("route-saved"); }
    await page.goto(server.url); await page.getByPlaceholder("Where to?").waitFor();
    await go("Waverley");
    await page.goto(server.url); await page.getByPlaceholder("Where to?").waitFor();
    await page.getByRole("button", { name: "Start from your location" }).click();
    await page.waitForTimeout(4000);
    await shot("home-2-returning");
    await page.getByPlaceholder("Where to?").focus();
    await shot("search-3-returning");
    await page.getByRole("button", { name: "Your data", exact: true }).click();
    await shot("your-data");
    await page.keyboard.press("Escape");
    await page.getByPlaceholder("Where to?").blur();
    await page.getByRole("button", { name: /Routes are for/ }).first().click();
    await shot("device-menu");
    await page.getByRole("menuitem", { name: /^Edit/ }).click();
    await shot("device-edit");
    await page.keyboard.press("Escape");
    await ctx.close();
  },
  async route(scheme) {
    const { page, shot, go, ctx } = await open(scheme);
    await go(process.env.UNSURE ?? "The Meadows");
    await shot("route-1-unsure");
    await page.locator("#v3-way-h").focus(); await page.keyboard.press("Tab"); await page.waitForTimeout(700);
    await page.locator("[data-route-panel]").first().evaluate((el) => el.scrollTo(0, 0));
    await shot("route-2-board");
    await page.getByRole("list", { name: "Other ways" }).scrollIntoViewIfNeeded().catch(() => undefined); await shot("route-2-other-ways");
    await toEnd(page); await shot("route-3-end");
    await page.locator("[data-route-panel]").first().evaluate((el) => el.scrollTo(0, 0));
    await page.locator('[aria-controls="v3-when"]').click(); await shot("route-4-when");
    await page.locator('[aria-controls="v3-when"]').click();
    const tell = page.getByRole("button", { name: /^Tell us what/ }).first();
    if (await tell.count()) { await tell.click(); await shot("report-1-tell-us"); await page.keyboard.press("Escape"); await page.waitForTimeout(500); }
    await page.getByRole("button", { name: "Back to search" }).click(); await shot("route-5-after-back");
    await page.getByRole("button", { name: "Add a report", exact: true }).click();
    await shot("report-2-add");
    await page.getByRole("dialog").getByRole("button", { name: /^Bad/ }).or(page.getByRole("dialog").getByRole("radio", { name: /^Bad/ })).first().click();
    await shot("report-3-category");
    await ctx.close();
  },
  async fits(scheme) { await verdict(scheme, "fits", "Breakfast Bothy", "Middle Meadow Walk"); },
  async nope(scheme) { await verdict(scheme, "nope", "Advocate's Close", "St Andrew Square"); },
  async bus(scheme) { await verdict(scheme, "bus", "Grassmarket", "Warrender Park Road"); },
  async nav(scheme) {
    const { page, shot, where, ctx } = await open(scheme, { here: false });
    await where.fill("Grassmarket"); await page.getByRole("option").first().click();
    const from = page.getByPlaceholder("Where are you starting from?");
    await from.waitFor(); await shot("route-0-where-from");
    await from.fill("Warrender Park Road"); await page.waitForTimeout(600); await page.getByRole("option").first().click();
    const goBtn = page.getByRole("button", { name: /^GO\b/ });
    await goBtn.waitFor({ timeout: 60_000 }); await page.waitForTimeout(1500);
    await page.evaluate(() => (window.__fast = true));
    await goBtn.click();
    await page.getByRole("region", { name: "Next instruction" }).waitFor({ timeout: 30_000 });
    await shot("nav-1"); await page.waitForTimeout(2500); await shot("nav-2");
    const good = page.getByRole("button", { name: "Good", exact: true });
    await good.waitFor({ timeout: 60_000 }); await shot("nav-3-arrived");
    await good.click(); await shot("nav-4-noted");
    await ctx.close();
  },
  async desktop(scheme) {
    const { page, shot, go, ctx } = await open(scheme, { w: 1440, h: 900 });
    await shot("desktop-1-home");
    await go("The Meadows"); await shot("desktop-2-route");
    await page.getByRole("button", { name: /^Routes are for/ }).last().click(); await shot("desktop-2-menu"); await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Map layers" }).click(); await shot("desktop-3-layers");
    await ctx.close();
  },
};

const queue = (process.env.SCHEMES ?? "light,dark").split(",").flatMap((scheme) => Object.entries(journeys).filter(([n]) => !only || only.split(",").includes(n)).map(([n, run]) => ({ scheme, n, run })));
await Promise.all([1, 2, 3].map(async () => {
  for (let j = queue.shift(); j; j = queue.shift()) {
    const { scheme, n, run } = j;
    await run(scheme).then(() => console.log(`${scheme} ${n}: done`), (e) => { missing.push(`${scheme} ${n}: ${String(e).split("\n").slice(0, 4).join(" ")}`); });
  }
}));
await browser.close();
server.close();
for (const m of missing) console.log("STOPPED", m);
process.exit(missing.length ? 1 : 0);
