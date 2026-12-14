/**
 * Stills of the bolder v3 directions (FEAT-88): the home sheet and the route result, on a real
 * Edinburgh route, for each `?v3dir`. Manual wheelchair, Home saved as the Grassmarket.
 *   pnpm web:build && node scripts/v3dir-stills.mjs [dir ...]
 * Writes docs/ux/v3/directions/<dir>-<screen>.png.
 */
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { hereIn, launchBrowser, serveOut } from "./serve-out.mjs";

const OUT = join(import.meta.dirname, "../docs/ux/v3/directions");
mkdirSync(OUT, { recursive: true });
const dirs = process.argv.slice(2).length ? process.argv.slice(2) : ["base", "line", "signal", "street"];
const schemes = (process.env.SCHEMES ?? "light").split(",");
const server = await serveOut();
const browser = await launchBrowser();
const DEST = process.env.DEST ?? "The Meadows";

for (const scheme of schemes) for (const dir of dirs) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR ?? 2), colorScheme: scheme, reducedMotion: process.env.RM ? "reduce" : "no-preference", ...hereIn("edinburgh") });
  const page = await ctx.newPage();
  const q = `?v3&v3dir=${dir}`;
  await page.goto(server.url + q);
  const where = page.getByPlaceholder("Where to?");
  await where.waitFor({ timeout: 60_000 });
  // Set up as a manual wheelchair, through the app's own first-visit setup.
  await page.getByRole("button", { name: "Set up how you get around" }).first().click();
  await page.getByRole("radio", { name: /^Manual wheelchair/ }).first().click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Name").fill("Manual chair");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: /^Save / }).click();
  await page.waitForTimeout(500);
  // Save the Grassmarket as Home, from its route screen.
  await where.fill("Grassmarket");
  await page.getByRole("option").first().click();
  await page.waitForTimeout(4000);
  const save = page.getByRole("button", { name: /Save this place/ });
  if (await save.isVisible().catch(() => false)) {
    await save.click();
    const home = page.getByRole("button", { name: /^Home$/ });
    if (await home.isVisible().catch(() => false)) await home.click();
    else {
      const name = page.getByRole("textbox", { name: /name/i });
      if (await name.isVisible().catch(() => false)) { await name.fill("Home"); await page.keyboard.press("Enter"); }
    }
  }
  await page.goto(server.url + `?v3dir=${dir}`);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  // A second recent, so the list reads as a list.
  await where.fill("Waverley");
  await page.getByRole("option").first().click();
  await page.waitForTimeout(3000);
  await page.goto(server.url);
  await where.waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
  // Start from here, as a person would tap it: then saved and recent places show their verdict from here.
  await page.getByRole("button", { name: "Start from your location" }).click();
  await page.waitForTimeout(4000);
  const gotIt = page.getByRole("button", { name: "Got it" });
  if (await gotIt.isVisible().catch(() => false)) await gotIt.click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(OUT, `${dir}-home-${scheme}.png`) });
  await where.fill(DEST);
  await page.getByRole("option").first().click();
  await page.waitForTimeout(5000);
  if (dir === "base") await page.screenshot({ path: join(OUT, `${dir}-moment-${scheme}.png`) });
  const pull = page.getByRole("button", { name: "Pull up for the way" });
  if (await pull.isVisible().catch(() => false)) { await pull.click(); await page.waitForTimeout(2200); }
  if (dir === "street") {
    // The position that comes back after the pick eases the map to you at zoom 16 (reported to the map thread);
    // zoom out once, as a person would, so the route shows above the sheet.
    await page.mouse.move(195, 260);
    await page.mouse.wheel(0, Number(process.env.WHEEL ?? 500));
    await page.waitForTimeout(1200);
    const drag = Number(process.env.DRAG ?? 0);
    if (drag) { await page.mouse.move(100, 200); await page.mouse.down(); await page.mouse.move(100 + Number(process.env.DRAGX ?? 0), 200 + drag, { steps: 12 }); await page.mouse.up(); }
    await page.waitForTimeout(1500);
  }
  await page.screenshot({ path: join(OUT, `${dir}-route-${scheme}.png`) });
  if (dir === "street") {
    // FEAT-96: choose the unmeasured street; the sheet settles at half so the map shows it lit.
    // By pointer, before any keyboard use, as a person tapping would.
    const unknownRow = page.locator('li[data-state="unknown"] button[aria-pressed]').first();
    if (await unknownRow.count()) {
      await unknownRow.scrollIntoViewIfNeeded();
      await unknownRow.click();
      await page.waitForTimeout(2500);
      await page.screenshot({ path: join(OUT, `${dir}-lit-${scheme}.png`) });
      const tell = page.getByRole("button", { name: /^Tell us what/ }).first();
      if (await tell.count()) {
        await tell.click();
        await page.waitForTimeout(1500);
        await page.screenshot({ path: join(OUT, `${dir}-tellus-${scheme}.png`) });
        await page.keyboard.press("Escape");
        await page.waitForTimeout(800);
      }
    }

    // Pulled up: keyboard focus inside the sheet opens it fully (page.tsx), then back to the top of the way.
    await page.locator("#v3-unfold-h").focus();
    await page.keyboard.press("Tab");
    await page.waitForTimeout(900);
    await page.locator("[data-route-panel]").evaluate((el) => el.scrollTo(0, 0));
    await page.locator(":focus").evaluate((el) => el.blur());
    await page.waitForTimeout(1200);
    await page.screenshot({ path: join(OUT, `${dir}-board-${scheme}.png`) });
  }
  console.log(`${scheme} ${dir}: done`);
  await ctx.close();
}
await browser.close();
server.close();
