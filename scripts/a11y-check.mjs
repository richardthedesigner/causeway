/**
 * WCAG 2.2 AA check of the built app with axe-core, light and dark, on the
 * screens people use most: start, a route to a park, search results, a route with buses and
 * toilets (every section open), first-visit setup, the device list and the
 * device settings, with a battery range and as a road scooter in mph and
 * km/h (FEAT-18, SMALL-02), and the update prompt. Then the
 * setup and device settings sheets on a 320 by 640 phone at 200% text: the
 * header takes at most a third of the screen, and nothing runs off the side (STAB-11).
 * And the other screens at the same size: start with "This trip", search,
 * a route with every section open, "Report what's there" (FEAT-03), the note sheet,
 * navigation, the report sheet and the community report sheets. Nothing runs off the side, and in navigation the next instruction and
 * the journey panel don't cover each other (STAB-12). Your data is checked too (SEC-06).
 * And a London route that goes round a lift out (TfL's recorded feeds), with
 * "On this route" open by itself, light, dark and at 320 px with 200% text (D-067).
 * And where you start (FEAT-20): the route screen while the phone finds you, and
 * "Where are you starting from?" with location turned off, light, dark and at 320 px
 * with 200% text. The other screens share a location in the city, as a phone would.
 *   pnpm web:build && pnpm a11y
 * Exits 1 on any violation, or anything the Content Security Policy blocks. Runs in CI (.github/workflows/ci.yml).
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { hereIn, launchBrowser, serveOut, watchCsp } from "./serve-out.mjs";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const server = await serveOut();
const url = server.url;
const browser = await launchBrowser();
const csp = [];
const failures = [];
const MIN_SHEET_PX = 300;
for (const scheme of ["light", "dark"]) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, ...hereIn("edinburgh") })).newPage();
  watchCsp(page, csp);
  const check = async (name) => {
    await page.addScriptTag({ content: AXE });
    const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })));
    console.log(`${scheme} / ${name}: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
      failures.push(`${scheme} / ${name} / ${v.id}`);
    }
  };
  await page.goto(url);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await check("start");

  // A park: the route ends at a gate into it and says so (DATA-08, D-048). Then back to the start.
  await page.getByPlaceholder("Where to?").fill("The Meadows");
  await page.getByRole("option").first().click();
  await page.getByText(/Ends at a gate into/).waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1000);
  await check("route to a park");
  await page.goto(url);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);

  // Your data (SEC-06), at the point of deleting.
  await page.getByPlaceholder("Where to?").focus();
  await page.getByRole("button", { name: "Your data", exact: true }).click();
  await page.getByRole("dialog", { name: "Your data" }).waitFor();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await check("your data, deleting");
  await page.keyboard.press("Escape");
  await page.getByPlaceholder("Where to?").blur();

  await page.getByRole("button", { name: "Accessible toilets" }).click();
  await page.getByRole("option").first().waitFor();
  await check("search results");

  await page.getByPlaceholder("Where to?").fill("Hamilton Place");
  await page.getByRole("option").first().click();
  await page.getByText("Why this way?").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(1500);
  await page.locator("details").evaluateAll((els) => els.forEach((el) => (el.open = true)));
  await check("route, all sections open");
  // "Report what's there" from "What we don't know" (FEAT-03).
  await page.getByRole("button", { name: /^Report what's there on / }).first().click();
  await page.getByRole("dialog", { name: "Report what's there" }).waitFor();
  await page.getByRole("dialog").getByRole("radio").first().click();
  await check("report what's there");
  await page.keyboard.press("Escape");

  // Community reports (FEAT-35): the add sheet with a category chosen and the review open, a report's own sheet,
  // and the map layers menu with its filters.
  await page.getByRole("button", { name: "Add a report", exact: true }).click();
  const add = page.getByRole("dialog", { name: "Add a report" });
  await add.waitFor();
  await add.getByRole("radio", { name: "No dropped kerb" }).click();
  await add.locator("details").evaluate((el) => (el.open = true));
  await check("add a community report");
  await add.getByRole("button", { name: "Save: No dropped kerb" }).click();
  await add.getByRole("button", { name: "Done" }).click();
  await page.locator('[aria-label^="No dropped kerb, a problem"]').first().focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog", { name: "No dropped kerb" }).waitFor();
  await check("a community report");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Map layers" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Community reports" }).waitFor();
  await page.getByRole("menuitem", { name: "Choose categories" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Steps" }).waitFor();
  await check("map layers, community categories open");
  await page.keyboard.press("Escape");

  // A first visit: the device button reads "Set up" and opens setup (D-036 step 5).
  await page.getByRole("button", { name: "Set up how you get around" }).first().click();
  await page.getByRole("dialog", { name: "What do you use?" }).waitFor();
  await check("setup: what do you use?");
  await page.getByRole("radio", { name: /Powerchair, lightweight/ }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByLabel("Name").fill("Cherry");
  await check("setup: name");
  await page.getByRole("button", { name: "Next" }).click();
  await check("setup: limits");
  await page.getByRole("button", { name: "Save Cherry" }).click();

  // Then the device button opens the device list; Edit opens the device's settings.
  await page.getByRole("button", { name: /Routes are for/ }).first().click();
  await page.getByRole("menu", { name: "Getting around as" }).waitFor();
  await check("device list");
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  await page.getByRole("dialog").filter({ hasText: "Your limits" }).waitFor();
  await check("device settings");
  // Cherry is a powerchair, so the limits offer a battery range (D-043).
  await page.getByText("Your limits", { exact: true }).first().click();
  await page.getByRole("switch", { name: "Warn me about battery range" }).click();
  await page.getByRole("slider", { name: "Range on one charge" }).waitFor();
  await check("device settings, battery range");
  // A road scooter: speed on the road, in either unit (FEAT-18).
  await page.getByRole("radio", { name: /Mobility scooter, road/ }).click();
  await page.locator("[role=dialog] details").evaluateAll((els) => els.forEach((el) => (el.open = true)));
  await page.getByRole("slider", { name: "Speed on the road" }).waitFor();
  await check("device settings, road scooter, mph");
  // Distances follow the same unit (SMALL-02): the battery range reads in miles here.
  const range = page.getByRole("switch", { name: "Warn me about battery range" });
  if ((await range.getAttribute("aria-checked")) !== "true") await range.click();
  await page.getByRole("slider", { name: "Range on one charge" }).waitFor();
  await check("device settings, road scooter, battery range in miles");
  await page.getByRole("radio", { name: "km/h" }).click();
  await check("device settings, road scooter, km/h");

  // A new build takes over an open page: the update prompt (DEP-04). The first takeover is a first visit.
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    navigator.serviceWorker.dispatchEvent(new Event("controllerchange"));
    navigator.serviceWorker.dispatchEvent(new Event("controllerchange"));
  });
  await page.getByRole("button", { name: "Reload" }).waitFor();
  await check("update prompt");
}
// "On this route" with something blocked (D-067): London, TfL's recorded lift outages and station messages, a wheelchair
// route to Canary Wharf that goes round the faulty lift. The list opens by itself. Light and dark, then 320 px at 200% text.
const FX = new URL("../packages/live/test/fixtures/", import.meta.url);
async function londonLiftOut(page) {
  await page.route(/open-meteo\.com|environment\.data\.gov\.uk|ukhsa-dashboard\.data\.gov\.uk/, (r) => r.abort());
  await page.route(/api\.tfl\.gov\.uk/, (r) => {
    const u = r.request().url();
    const body = /Disruptions\/Lifts/.test(u) ? readFileSync(new URL("tfl-lifts-2026-10-04.json", FX), "utf8") : /StopPoint\/Mode/.test(u) ? readFileSync(new URL("tfl-station-disruptions-2026-10-04.json", FX), "utf8") : "[]";
    return r.fulfill({ contentType: "application/json", body });
  });
  await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "london"));
  await page.goto(url);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  // The lift feed answers before the route is asked for.
  await page.waitForFunction(() => !document.body.innerText.includes("Checking lifts"), null, { timeout: 30_000 }).catch(() => undefined);
  await page.waitForTimeout(2000);
  await page.getByPlaceholder("Where to?").fill("Canary Wharf station");
  await page.getByRole("option").first().click();
  await page.getByText("Goes round a closure on the way. See On this route.").waitFor({ timeout: 60_000 });
  const open = await page.locator("details", { hasText: "On this route" }).first().evaluate((el) => el.open);
  if (!open) failures.push("On this route didn't open by itself with something blocked");
  await page.getByRole("heading", { name: /^Blocked/ }).waitFor();
}
for (const scheme of ["light", "dark"]) {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: scheme, ...hereIn("london") })).newPage();
  watchCsp(page, csp);
  await londonLiftOut(page);
  await page.addScriptTag({ content: AXE });
  for (const d of await page.locator("details").all()) await d.evaluate((el) => (el.open = true));
  const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })));
  console.log(`${scheme} / route with a lift out, On this route open: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
  for (const v of violations) {
    console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
    failures.push(`${scheme} / route with a lift out / ${v.id}`);
  }
}
{
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 }, ...hereIn("london") })).newPage();
  watchCsp(page, csp);
  await londonLiftOut(page);
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  for (const d of await page.locator("details").all()) await d.evaluate((el) => (el.open = true));
  await page.waitForTimeout(500);
  const off = await page.evaluate(() => {
    const all = [...document.querySelectorAll("body *")].filter((e) => {
      if (e.closest(".maplibregl-map") || (e.closest("svg") && e.tagName !== "svg")) return false;
      const b = e.getBoundingClientRect();
      return b.width > 0 && b.height > 0 && (b.right > innerWidth + 1 || b.left < -1);
    });
    return all.filter((e) => !all.some((o) => o !== e && e.contains(o))).slice(0, 3).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 30)}"`);
  });
  console.log(`200% text / route with a lift out, every section open: ${off.length ? off.map((o) => `${o} runs off the side`).join("; ") : "fits"}`);
  for (const o of off) failures.push(`200% text / route with a lift out / ${o} runs off the side`);
}
// Where you start (FEAT-20). No answer from the phone yet: the route screen says it's finding you. Location turned off:
// "Where are you starting from?", with why. Light and dark, then 320 px at 200% text.
const offsideAt = (page) =>
  page.evaluate(() => {
    const all = [...document.querySelectorAll("body *")].filter((e) => {
      if (e.closest(".maplibregl-map") || (e.closest("svg") && e.tagName !== "svg")) return false;
      const b = e.getBoundingClientRect();
      return b.width > 0 && b.height > 0 && (b.right > innerWidth + 1 || b.left < -1);
    });
    return all.filter((e) => !all.some((o) => o !== e && e.contains(o))).slice(0, 3).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 30)}"`);
  });
const locationOff = () => {
  navigator.geolocation.getCurrentPosition = (_ok, fail) => setTimeout(() => fail({ code: 1, PERMISSION_DENIED: 1, message: "denied" }), 50);
};
for (const [scheme, size, zoom] of [["light", { width: 390, height: 844 }, false], ["dark", { width: 390, height: 844 }, false], ["light", { width: 320, height: 640 }, true]]) {
  for (const [name, init, ready] of [
    ["finding where you are", () => (navigator.geolocation.getCurrentPosition = () => {}), "Finding where you are…"],
    ["where are you starting from, location off", locationOff, "Location is turned off for this site, so we can't tell where you are."],
  ]) {
    const context = await browser.newContext({ viewport: size, colorScheme: scheme });
    const page = await context.newPage();
    watchCsp(page, csp);
    await page.addInitScript(init);
    await page.goto(url);
    await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
    if (zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.getByPlaceholder("Where to?").fill("Hamilton Place");
    await page.getByRole("option").first().click();
    await page.getByText(ready).waitFor({ timeout: 10_000 });
    await page.waitForTimeout(500);
    const label = `${zoom ? "200% text" : scheme} / ${name}`;
    if (zoom) {
      const off = await offsideAt(page);
      console.log(`${label}: ${off.length ? off.map((o) => `${o} runs off the side`).join("; ") : "fits"}`);
      for (const o of off) failures.push(`${label} / ${o} runs off the side`);
    } else {
      await page.addScriptTag({ content: AXE });
      const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })));
      console.log(`${label}: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
      for (const v of violations) {
        console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
        failures.push(`${label} / ${v.id}`);
      }
    }
    await context.close();
  }
}
// Reflow (WCAG 1.4.4, 1.4.10): the device sheets at 320 by 640 with text at 200% (STAB-11).
{
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 }, ...hereIn("edinburgh") })).newPage();
  watchCsp(page, csp);
  await page.goto(url);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  const reflow = async (name) => {
    const r = await page.evaluate(() => {
      const d = [...document.querySelectorAll("[role=dialog]")].pop();
      const box = d.getBoundingClientRect();
      const off = [...d.querySelectorAll("*")].filter((e) => {
        const b = e.getBoundingClientRect();
        return b.width > 0 && (b.right > box.right + 1 || b.left < box.left - 1);
      });
      return { off: off.slice(0, 3).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 30)}"`), header: d.querySelector("header")?.getBoundingClientRect().height ?? 0 };
    });
    const problems = [...r.off.map((o) => `${o} runs off the side`), ...(r.header > 640 / 3 ? [`the header takes ${Math.round(r.header)} of 640 px, over a third`] : [])];
    console.log(`200% text / ${name}: ${problems.length ? problems.join("; ") : "fits"}`);
    for (const p of problems) failures.push(`200% text / ${name} / ${p}`);
  };
  await page.getByRole("button", { name: "Set up how you get around" }).first().click();
  await page.getByRole("dialog", { name: "What do you use?" }).waitFor();
  await reflow("setup: what do you use?");
  await page.getByRole("radio", { name: /Powerchair, lightweight/ }).click();
  await page.getByRole("button", { name: "Next" }).click();
  await reflow("setup: name");
  await page.getByLabel("Name").fill("Cherry");
  await page.getByRole("button", { name: "Next" }).click();
  await reflow("setup: limits");
  await page.getByRole("button", { name: "Save Cherry" }).click();
  await page.getByRole("button", { name: /Routes are for/ }).first().click();
  await page.getByRole("menuitem", { name: /^Edit/ }).click();
  await page.getByRole("dialog").filter({ hasText: "Your limits" }).waitFor();
  await page.locator("[role=dialog] details").evaluateAll((els) => els.forEach((el) => (el.open = true)));
  await page.getByRole("switch", { name: "Warn me about battery range" }).click();
  await reflow("device settings, every section open");
  await page.getByRole("radio", { name: /Mobility scooter, road/ }).click();
  await page.locator("[role=dialog] details").evaluateAll((els) => els.forEach((el) => (el.open = true)));
  await page.getByRole("slider", { name: "Speed on the road" }).waitFor();
  await reflow("device settings, road scooter");
  await page.keyboard.press("Escape");
  // Community reports (FEAT-35).
  await page.getByRole("button", { name: "Add a report", exact: true }).click();
  await page.getByRole("dialog", { name: "Add a report" }).waitFor();
  await page.getByRole("radio", { name: "Pavement blocked" }).click();
  await page.locator("[role=dialog] details").evaluateAll((els) => els.forEach((el) => (el.open = true)));
  await reflow("add a community report");
}
// Reflow on the other screens at 320 by 640 with text at 200% (STAB-12). The map draws its own labels, so it's left out.
{
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 }, ...hereIn("edinburgh") })).newPage();
  watchCsp(page, csp);
  await page.goto(url);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  const reflow = async (name, extra = []) => {
    await page.waitForTimeout(500);
    const off = await page.evaluate(() => {
      const all = [...document.querySelectorAll("body *")].filter((e) => {
        if (e.closest(".maplibregl-map") || (e.closest("svg") && e.tagName !== "svg")) return false;
        const b = e.getBoundingClientRect();
        return b.width > 0 && b.height > 0 && (b.right > innerWidth + 1 || b.left < -1);
      });
      // Report the innermost: a row is off the side because of what's in it.
      return all.filter((e) => !all.some((o) => o !== e && e.contains(o))).slice(0, 3).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 30)}"`);
    });
    const problems = [...off.map((o) => `${o} runs off the side`), ...extra];
    console.log(`200% text / ${name}: ${problems.length ? problems.join("; ") : "fits"}`);
    for (const p of problems) failures.push(`200% text / ${name} / ${p}`);
  };
  // The city name sits beside the map buttons; with large text it slid under them, cut off but on screen (STAB-13).
  const city = await page.evaluate(() => {
    const c = document.querySelector('[data-menu="city"]');
    const l = document.querySelector('[data-menu="layers"]').getBoundingClientRect();
    const r = c.getBoundingClientRect();
    return { spills: c.scrollWidth > c.clientWidth + 1, under: r.right > l.left && r.top < l.bottom && r.bottom > l.top };
  });
  const cityProblems = [...(city.spills ? ["the city name spills out of its button"] : []), ...(city.under ? ["the city name runs under the map layers button"] : [])];
  await reflow("start, with This trip", cityProblems);
  await page.getByRole("button", { name: "Your data", exact: true }).click();
  await page.getByRole("dialog", { name: "Your data" }).waitFor();
  await page.getByRole("button", { name: "Delete everything" }).click();
  await reflow("your data, deleting");
  await page.keyboard.press("Escape");
  await page.getByPlaceholder("Where to?").fill("Hamilton Place");
  await page.getByRole("option").first().waitFor({ timeout: 30_000 });
  await reflow("search");
  await page.getByRole("option").first().click();
  await page.getByText("Why this way?").waitFor({ timeout: 60_000 });
  // How much of the sheet shows above the Start bar (STAB-18): at least a route card's headline, not a sliver.
  await page.waitForTimeout(800);
  const shown = await page.evaluate(() => {
    const bar = document.querySelector("body > .fixed.z-30").getBoundingClientRect();
    const sheet = document.querySelector("[data-vaul-drawer]").getBoundingClientRect();
    const head = document.querySelector("[data-route-card] > div").getBoundingClientRect();
    return { px: Math.round(bar.top - Math.max(sheet.top, 0)), headline: Math.round(bar.top - head.bottom) };
  });
  console.log(`200% text / route sheet above the Start bar: ${shown.px} px, headline clear by ${shown.headline} px`);
  if (shown.px < MIN_SHEET_PX) failures.push(`200% text / route sheet / only ${shown.px} px above the Start bar (want ${MIN_SHEET_PX})`);
  if (shown.headline < 0) failures.push(`200% text / route sheet / the route card's headline is under the Start bar by ${-shown.headline} px`);
  await page.locator("details").evaluateAll((els) => els.forEach((el) => (el.open = true)));
  await reflow("route, all sections open");
  // The route panel must not scroll sideways (STAB-22): "Another way" used to spill out of its box.
  const wide = await page.evaluate(() => {
    const p = document.querySelector("[data-route-panel]");
    return p.scrollWidth - p.clientWidth;
  });
  console.log(`200% text / route panel width excess: ${wide} px, other ways: ${await page.locator("[aria-label=\"Other ways\"] li").count()}`);
  if (wide > 0) failures.push(`200% text / route panel / scrolls sideways by ${wide} px`);
  await page.getByRole("button", { name: /^Report what's there on / }).first().click();
  await page.getByRole("dialog", { name: "Report what's there" }).waitFor();
  await reflow("report what's there");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Add a note about this route" }).click();
  await page.getByRole("radio", { name: "Bad" }).waitFor();
  await reflow("note sheet");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("region", { name: "Next instruction" }).waitFor();
  const [top, bottom] = await page.evaluate(() => ["Next instruction", "Journey progress"].map((n) => document.querySelector(`[aria-label="${n}"]`).getBoundingClientRect().toJSON()));
  await reflow("navigation", top.bottom > bottom.top ? [`the journey panel covers the next instruction (${Math.round(top.bottom)} > ${Math.round(bottom.top)})`] : []);
  await page.getByRole("button", { name: "Report a problem here" }).click();
  await page.getByRole("dialog", { name: "Report a problem" }).waitFor();
  await reflow("report sheet");
}
// The map controls (STAB-13): reachable by keyboard while the sheet is open, menus take and return focus,
// and at 320 px with text at 200% no city name is cut off or runs under the buttons.
{
  const page = await (await browser.newContext({ viewport: { width: 320, height: 640 }, ...hereIn("edinburgh") })).newPage();
  watchCsp(page, csp);
  await page.goto(url);
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  const problems = [];
  if (await page.locator("main[aria-hidden=true]").count()) problems.push("the sheet hides the map from screen readers");
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute("data-menu") ?? document.activeElement?.getAttribute("aria-label") ?? "");
  const reached = new Set();
  await page.getByPlaceholder("Where to?").focus();
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press("Tab");
    reached.add(await focused());
  }
  for (const want of ["city", "layers", "Start from your location"]) if (!reached.has(want)) problems.push(`Tab never reaches ${want}`);
  for (const [name, item] of [["city", "menuitemradio"], ["layers", "menuitemcheckbox"]]) {
    await page.locator(`[data-menu="${name}"]`).focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    if ((await page.evaluate(() => document.activeElement?.getAttribute("role"))) !== item) problems.push(`the ${name} menu doesn't take focus`);
    await page.keyboard.press("Escape");
    if ((await focused()) !== name) problems.push(`Escape from the ${name} menu doesn't return focus`);
  }
  // Focusing the search raised the sheet to full height; start again with it low.
  await page.reload();
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  for (const city of ["Edinburgh", "Newcastle and Gateshead", "London"]) {
    await page.locator('[data-menu="city"]').click();
    await page.getByRole("menuitemradio", { name: city }).click();
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const c = document.querySelector('[data-menu="city"]');
      const l = document.querySelector('[data-menu="layers"]');
      return { clipped: c.scrollWidth > c.clientWidth + 1, right: c.getBoundingClientRect().right, next: l.getBoundingClientRect().left };
    });
    if (r.clipped) problems.push(`"${city}" is cut off`);
    if (r.right > r.next) problems.push(`"${city}" runs under the layers button`);
  }
  console.log(`map controls: ${problems.length ? problems.join("; ") : "reachable, and every city name fits"}`);
  for (const p of problems) failures.push(`map controls / ${p}`);
}
// The v3 lab (FEAT-67): every state of Stone, StreetBand and the fill pill, on fixtures, with the flag on.
// axe in light and dark; then at 320 px with 200% text nothing runs off the side and no distance wraps;
// each band reads as one sentence; a band that lights the map is a button of 48 px or more.
// With the flag off the page shows nothing and asks for no stone and no display face.
{
  const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const lab = async (options, search = "?v3") => {
    const page = await (await browser.newContext(options)).newPage();
    watchCsp(page, csp);
    const asked = [];
    page.on("request", (r) => asked.push(r.url()));
    await page.goto(`${url}v3-lab.html${search}`);
    return { page, asked };
  };
  for (const scheme of ["light", "dark"]) {
    const { page } = await lab({ viewport: { width: 390, height: 844 }, colorScheme: scheme });
    await page.getByRole("heading", { name: "v3 lab" }).waitFor({ timeout: 60_000 });
    await page.waitForTimeout(500);
    await page.addScriptTag({ content: AXE });
    const violations = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), AXE_TAGS);
    console.log(`${scheme} / v3 lab: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
      failures.push(`${scheme} / v3 lab / ${v.id}`);
    }
    await page.context().close();
  }
  {
    const { page } = await lab({ viewport: { width: 320, height: 640 } });
    await page.getByRole("heading", { name: "v3 lab" }).waitFor({ timeout: 60_000 });
    await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.waitForTimeout(500);
    const problems = await page.evaluate(() => {
      const out = [];
      const main = document.querySelector("main");
      if (main.scrollWidth > main.clientWidth + 1) out.push("the page scrolls sideways");
      const wide = [...main.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).length;
      if (wide) out.push(`${wide} element(s) run off the side`);
      const wrapped = [...main.querySelectorAll("[data-band-distance]")].filter((e) => e.getClientRects().length > 1 || e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 1.6).length;
      if (wrapped) out.push(`${wrapped} distance(s) wrap`);
      const lists = [...main.querySelectorAll('ol[aria-label="The way, street by street"]')];
      if (!lists.length) out.push("no list of bands");
      for (const li of lists.flatMap((l) => [...l.children])) {
        // One sentence for screen readers; everything else in the band is hidden from them.
        const heard = [...li.querySelectorAll("*")].filter((e) => !e.closest("[aria-hidden]") && e.children.length === 0 && e.textContent.trim());
        if (heard.length !== 1 || !/\.$/.test(heard[0].textContent)) out.push(`a band is not read as one sentence: "${li.textContent.slice(0, 40)}"`);
      }
      for (const b of main.querySelectorAll("ol button")) {
        const r = b.getBoundingClientRect();
        if (r.height < 48 || r.width < 48) out.push(`a band button is under 48 px: "${b.textContent.slice(0, 40)}"`);
      }
      for (const img of main.querySelectorAll("img")) if (img.getAttribute("alt") !== "" || !img.complete || !img.naturalWidth) out.push(`a stone has a name or did not load: ${img.getAttribute("src")}`);
      return out;
    });
    // A band button takes focus, shows a ring, and hands back its stretch.
    const first = page.locator("ol button").first();
    await first.focus();
    if (!(await first.evaluate((el) => el.matches(":focus-visible") && parseFloat(getComputedStyle(el).outlineWidth) >= 3))) problems.push("a focused band shows no ring");
    if (!(await page.getByRole("status").filter({ hasText: /^Would light edges \d/ }).count())) problems.push("focusing a band lights nothing");
    console.log(`v3 lab, 320 px at 200% text: ${problems.length ? problems.join("; ") : "fits, distances whole, each band one sentence"}`);
    for (const p of problems) failures.push(`v3 lab / ${p}`);
    await page.context().close();
  }
  {
    const { page, asked } = await lab({ viewport: { width: 390, height: 844 } }, "");
    await page.getByRole("heading", { name: "Nothing here" }).waitFor({ timeout: 60_000 });
    await page.waitForTimeout(500);
    const problems = [];
    if (await page.locator("img, ol").count()) problems.push("the lab shows with the flag off");
    const v3 = asked.filter((u) => /\/stone\/|bricolage/i.test(u));
    if (v3.length) problems.push(`asked for ${v3.join(", ")}`);
    console.log(`v3 lab, flag off: ${problems.length ? problems.join("; ") : "nothing shown, no stone or display face asked for"}`);
    for (const p of problems) failures.push(`v3 lab, flag off / ${p}`);
    await page.context().close();
  }
}
// The route moment and the unfolded way (FEAT-68), with the flag on: Warrender Park Road to the Grassmarket on the
// first-visit device (manual wheelchair), on the Monday lunchtime the street bands fixture uses, so the buses run.
// axe on both states, light and dark. Reading order in the moment: word, flag, line, button. Unfolding moves focus to
// GO and Escape folds back to the button. At 320 px with 200% text nothing runs off the side in either state.
// With the flag off the same route asks for no stone and no display face.
{
  const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const route = async (options, search = "?v3&v3dir=base") => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, ...options })).newPage();
    watchCsp(page, csp);
    const asked = [];
    page.on("request", (r) => asked.push(r.url()));
    await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "edinburgh"));
    await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
    // The preview steps along the route every 500 ms; `fast` runs it 20 times as often, to reach the arrival.
    if (options.fast)
      await page.addInitScript(() => {
        const si = window.setInterval.bind(window);
        window.setInterval = (fn, ms, ...a) => si(fn, ms === 500 ? 25 : ms, ...a);
      });
    await page.goto(`${url}${search}`);
    if (options.zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
    await page.waitForTimeout(800);
    await page.getByPlaceholder("Where to?").fill("Grassmarket");
    await page.getByRole("option").first().click();
    await page.getByPlaceholder("Where are you starting from?").fill("Warrender Park Road");
    await page.waitForTimeout(600);
    await page.getByRole("option").first().click();
    return { page, asked };
  };
  const axe = async (page, name) => {
    await page.addScriptTag({ content: AXE });
    const violations = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), AXE_TAGS);
    console.log(`${name}: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
      failures.push(`${name} / ${v.id}`);
    }
  };
  const offSide = (page) => page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().width && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".maplibregl-map")).length);
  for (const scheme of ["light", "dark"]) {
    const { page } = await route({ colorScheme: scheme });
    const problems = [];
    await page.getByRole("heading", { level: 1, name: "Unsure" }).waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1200);
    await axe(page, `${scheme} / v3 route moment`);
    if (scheme === "light") {
      const order = await page.evaluate(() => [...document.querySelectorAll("[data-v3-layer] h1, [data-v3-layer] p, [data-v3-layer] button")].filter((e) => !e.closest("[inert]")).map((e) => e.tagName + ":" + e.textContent.trim()));
      if (!/^H1:Unsure,P:.*nobody has measured,P:Grassmarket, \d+ min,BUTTON:Pull up for the way$/.test(order.join(","))) problems.push(`moment reads "${order.join(" / ")}"`);
    }
    await page.getByRole("button", { name: "Pull up for the way" }).click();
    await page.waitForTimeout(1600);
    if (!(await page.evaluate(() => document.activeElement?.textContent === "GO"))) problems.push("unfolding does not move focus to GO");
    if (!(await page.getByRole("status").or(page.locator("[aria-live=polite]")).filter({ hasText: "Showing the way, street by street." }).count())) problems.push("unfolding is not announced");
    await axe(page, `${scheme} / v3 route unfolded`);
    if (!(await page.locator('#v3-unfold ol[aria-label="The way, street by street"] [data-stone-target]').count())) problems.push("no band holds the stone");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(900);
    if (!(await page.evaluate(() => document.activeElement?.textContent?.trim() === "Pull up for the way"))) problems.push("Escape does not fold back to the button");
    console.log(`${scheme} / v3 route, order and focus: ${problems.length ? problems.join("; ") : "word first, GO on unfold, Escape folds"}`);
    for (const p of problems) failures.push(`${scheme} / v3 route / ${p}`);
    await page.context().close();
  }
  {
    const { page } = await route({ viewport: { width: 320, height: 640 }, zoom: true });
    const problems = [];
    await page.getByRole("heading", { level: 1, name: "Unsure" }).waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1200);
    const moment = await offSide(page);
    if (moment) problems.push(`moment: ${moment} element(s) run off the side`);
    const pull = await page.getByRole("button", { name: "Pull up for the way" }).boundingBox();
    if (!pull || pull.y + pull.height > 640) problems.push("moment: the button is out of reach");
    await page.getByRole("button", { name: "Pull up for the way" }).click();
    await page.waitForTimeout(1600);
    const open = await offSide(page);
    if (open) problems.push(`unfolded: ${open} element(s) run off the side`);
    const wrapped = await page.evaluate(() => [...document.querySelectorAll("#v3-unfold [data-band-distance]")].filter((e) => e.getClientRects().length > 1 || e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 1.6).length);
    if (wrapped) problems.push(`unfolded: ${wrapped} distance(s) wrap`);
    console.log(`v3 route, 320 px at 200% text: ${problems.length ? problems.join("; ") : "fits in both states, the button in reach"}`);
    for (const p of problems) failures.push(`v3 route / ${p}`);
    await page.context().close();
  }
  // Design v3 navigation (FEAT-87, the ribbon): axe light and dark, then 320 px at 200% text: nothing off the side, the
  // next instruction and the journey panel apart, End in reach. No location, so the preview moves along the route.
  for (const [scheme, options] of [["light", { colorScheme: "light" }], ["dark", { colorScheme: "dark" }], ["320 px at 200% text", { viewport: { width: 320, height: 640 }, zoom: true }]]) {
    const { page } = await route(options);
    const problems = [];
    await page.getByRole("button", { name: "Pull up for the way" }).click({ timeout: 90_000 });
    await page.waitForTimeout(1600);
    await page.getByRole("button", { name: "GO", exact: true }).click();
    await page.getByRole("region", { name: "Next instruction" }).waitFor();
    await page.waitForTimeout(1500);
    if (options.zoom) {
      const off = await offSide(page);
      if (off) problems.push(`${off} element(s) run off the side: ${await page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().width && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".maplibregl-map")).map((e) => `${e.tagName}.${e.className}`.slice(0, 60)).join(", "))}`);
      const [top, bottom] = await page.evaluate(() => ["Next instruction", "Journey progress"].map((n) => document.querySelector(`[aria-label="${n}"]`).getBoundingClientRect().toJSON()));
      if (top.bottom > bottom.top) problems.push(`the journey panel covers the next instruction (${Math.round(top.bottom)} > ${Math.round(bottom.top)})`);
      const end = await page.getByRole("button", { name: "End", exact: true }).boundingBox();
      if (!end) problems.push("End is not on screen");
    } else await axe(page, `${scheme} / v3 navigation`);
    if (!(await page.locator('[aria-label="The way ahead, street by street"]').count())) problems.push("no street band");
    console.log(`v3 navigation, ${scheme}: ${problems.length ? problems.join("; ") : "fits, the band shows, End in reach"}`);
    for (const p of problems) failures.push(`v3 navigation, ${scheme} / ${p}`);
    await page.context().close();
  }
  // "How was it?" on arrival (FEAT-93): axe on the question and on "Noted.", and at 320 px with 200% text the
  // answers and Done stay on screen and nothing runs off the side.
  for (const [scheme, options] of [["dark", { colorScheme: "dark", fast: true }], ["320 px at 200% text", { viewport: { width: 320, height: 640 }, zoom: true, fast: true }]]) {
    const { page } = await route(options);
    const problems = [];
    await page.getByRole("button", { name: "Pull up for the way" }).click({ timeout: 90_000 });
    await page.waitForTimeout(1600);
    await page.getByRole("button", { name: "GO", exact: true }).click();
    await page.getByRole("group", { name: "How was it?" }).waitFor({ timeout: 90_000 });
    await page.waitForTimeout(800);
    const reach = async (what) => {
      for (const name of what) {
        const btn = page.getByRole("button", { name, exact: true });
        const b = await btn.boundingBox();
        if (!b || b.y + b.height > page.viewportSize().height + 1) problems.push(`${name} is not on screen`);
        // Not hidden under the sticky Done either.
        else if (!(await btn.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }))) problems.push(`${name} is covered`);
      }
      const off = await offSide(page);
      if (off) problems.push(`${off} element(s) run off the side`);
    };
    if (options.zoom) await reach(["Good", "Done"]);
    else await axe(page, `${scheme} / v3 arrival, how was it`);
    await page.getByRole("button", { name: "Good", exact: true }).click();
    await page.getByText("Noted.").waitFor();
    if (options.zoom) await reach(["Undo", "Done"]);
    else await axe(page, `${scheme} / v3 arrival, noted`);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    if (!(await page.getByRole("group", { name: "How was it?" }).count())) problems.push("Undo doesn't bring the question back");
    console.log(`v3 arrival, ${scheme}: ${problems.length ? problems.join("; ") : "asks, notes, undoes, all in reach"}`);
    for (const p of problems) failures.push(`v3 arrival, ${scheme} / ${p}`);
    await page.context().close();
  }
  {
    const { page, asked } = await route({}, "");
    await page.getByText("Why this way?").waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1000);
    const problems = [];
    if (await page.locator("h1:not(.sr-only), #v3-unfold").count()) problems.push("the moment shows with the flag off");
    const v3 = asked.filter((u) => /\/stone\/|bricolage/i.test(u));
    if (v3.length) problems.push(`asked for ${v3.join(", ")}`);
    console.log(`v3 route, flag off: ${problems.length ? problems.join("; ") : "today's route card, no stone or display face asked for"}`);
    for (const p of problems) failures.push(`v3 route, flag off / ${p}`);
    await page.context().close();
  }
}
// Design v3 for every verdict (FEAT-69), flag on, the manual wheelchair, Monday 5 October 2026 at 12:00 UTC so the buses
// run: Unsure (Warrender Park Road to the Grassmarket), Fits (Middle Meadow Walk to the Breakfast Bothy on Melville
// Drive) and Doesn't fit (St Andrew Square to Advocate's Close). For each, light and dark:
// - axe on the moment and on the unfolded way.
// - The moment reads word (h1), flag, destination and time, button. Unfolded, the destination heads the way, then the
//   bands, one sentence each (a merged unknown names its streets), then the bar. The hidden state is inert.
// - The button unfolds and focus goes to GO (the destination when nothing fits); Escape folds back to the button; the
//   bar's Back folds; a swipe up and a swipe down do the same. Both changes are announced.
// In dark, also with reduced motion (a 200 ms cross-fade: nothing moves, no bob, no flight) and in forced colours
// (every band and every control in the bar keeps an edge). And at 320 px with 200% text: nothing runs off the side,
// distances whole, every v3 control 48 px or more and GO 56 px or more, the moment's button whole and in reach, and the
// end of the way scrolls above the bar.
{
  const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const JOURNEYS = [
    { word: "Unsure", from: "Warrender Park Road", to: "Grassmarket", go: true },
    { word: "Fits", from: "Middle Meadow Walk", to: "Breakfast Bothy", go: true },
    { word: "Doesn't fit", from: "St Andrew Square", to: "Advocate's Close", go: false },
  ];
  const open = async (j, options) => {
    const { zoom, ...rest } = options;
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, ...rest })).newPage();
    watchCsp(page, csp);
    await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "edinburgh"));
    await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
    await page.goto(`${url}?v3&v3dir=base`);
    if (zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
    await page.waitForTimeout(800);
    await page.getByPlaceholder("Where to?").fill(j.to);
    await page.waitForTimeout(600);
    await page.getByRole("option").first().click();
    await page.getByPlaceholder("Where are you starting from?").fill(j.from);
    await page.waitForTimeout(600);
    await page.getByRole("option").first().click();
    await page.getByRole("heading", { level: 1, name: j.word }).waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1200);
    return page;
  };
  const axe = async (page, name) => {
    await page.addScriptTag({ content: AXE });
    const violations = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), AXE_TAGS);
    console.log(`${name}: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
      failures.push(`${name} / ${v.id}`);
    }
  };
  const state = (page) => page.evaluate(() => document.getElementById("v3-unfold")?.dataset.state);
  const focused = (page) => page.evaluate(() => `${document.activeElement?.tagName}:${document.activeElement?.textContent?.trim()}`);
  const said = (page, text) => page.locator("[data-v3-layer][aria-live=polite]").filter({ hasText: text }).count();
  const swipe = async (page, x, y, dy) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + dy, { steps: 5 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
  };
  for (const j of JOURNEYS) {
    for (const scheme of ["light", "dark"]) {
      const page = await open(j, { colorScheme: scheme });
      const problems = [];
      const name = `${scheme} / v3 ${j.word}`;
      await axe(page, `${name}, moment`);
      const order = await page.evaluate(() => [...document.querySelectorAll("[data-v3-layer] h1, [data-v3-layer] p:not([aria-live]), [data-v3-layer] button")].filter((e) => !e.closest("[inert]") && e.checkVisibility()).map((e) => `${e.tagName}:${e.textContent.trim()}`));
      const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!new RegExp(`^H1:${esc(j.word)}\\|(P:[^|]+\\|)?P:[^|]*${esc(j.to)}[^|]*\\|BUTTON:Pull up for the way$`).test(order.join("|"))) problems.push(`moment reads "${order.join(" / ")}"`);
      if (!(await page.evaluate(() => !!document.getElementById("v3-unfold")?.closest("[inert]")))) problems.push("the way is not inert under the moment");
      await page.getByRole("button", { name: "Pull up for the way" }).click();
      await page.waitForTimeout(1600);
      const want = j.go ? "BUTTON:GO" : `H2:${j.to}`;
      if (!(await focused(page)).startsWith(want)) problems.push(`unfolding moves focus to ${await focused(page)}`);
      if (!(await said(page, "Showing the way, street by street."))) problems.push("unfolding is not announced");
      if (!(await page.evaluate(() => !!document.querySelector("[data-v3-layer][class*=moment]")?.inert))) problems.push("the moment is not inert once unfolded");
      await axe(page, `${name}, unfolded`);
      const way = await page.evaluate(() => {
        const s = document.getElementById("v3-unfold");
        const first = s.querySelector("h2, ol, p");
        const items = [...s.querySelectorAll('ol[aria-label="The way, street by street"] > li')].map((li) => {
          // What a screen reader hears: the text outside anything aria-hidden.
          const walk = (n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && n.getAttribute("aria-hidden") !== "true" ? [...n.childNodes].map(walk).join("") : "");
          return walk(li).trim();
        });
        return { first: first?.tagName, items };
      });
      if (way.first !== "H2") problems.push("the way does not start with the destination");
      if (!way.items.length) problems.push("no bands");
      for (const item of way.items) {
        const ok = /^Bus .+, \d+ stops?\.$|^Blocked: .+\.$/.test(item) || /^[^,]+, [^,]+(, [^,]+)?, [\d.,]+ (metres|kilometres|yards|miles?)\.$/.test(item) || /^\w+ streets nobody has measured, [\d.,]+ (metres|kilometres|yards|miles?): .+\.$/.test(item);
        if (!ok) problems.push(`band reads "${item}"`);
      }
      await page.keyboard.press("Escape");
      await page.waitForTimeout(1000);
      if ((await focused(page)) !== "BUTTON:Pull up for the way") problems.push(`Escape folds to ${await focused(page)}`);
      if (!(await said(page, "Showing the verdict."))) problems.push("folding is not announced");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1500);
      if ((await state(page)) !== "open") problems.push("Enter on the button does not unfold");
      await page.getByRole("button", { name: "Back to the verdict" }).click();
      await page.waitForTimeout(1000);
      if ((await state(page)) !== "moment") problems.push("Back does not fold");
      await swipe(page, 195, 420, -80);
      if ((await state(page)) !== "open") problems.push("a swipe up does not unfold");
      const head = await page.locator("#v3-unfold header").boundingBox();
      if (head) await swipe(page, head.x + head.width / 2, head.y + 20, 100);
      if ((await state(page)) !== "moment") problems.push("a swipe down does not fold");
      if (scheme === "dark") {
        // Reduced motion: a 200 ms cross-fade on both states, nothing moves, no bob, no stone in flight.
        await page.emulateMedia({ reducedMotion: "reduce" });
        const still = () =>
          page.evaluate(() => {
            const parts = [...document.querySelectorAll("[data-v3-layer] h1, [data-v3-layer] p:not([aria-live]), #v3-unfold header, #v3-unfold ol > li")];
            const moving = parts.filter((e) => getComputedStyle(e).transform !== "none" || getComputedStyle(e).transitionDuration.split(",")[0].trim() !== "0.2s");
            const bobbing = [...document.querySelectorAll("[data-v3-layer] [class*=bob]")].filter((e) => getComputedStyle(e).animationName !== "none");
            return moving.length + bobbing.length;
          });
        if (await still()) problems.push(`reduced motion, moment: ${await still()} element(s) move or don't fade in 200 ms`);
        await page.getByRole("button", { name: "Pull up for the way" }).click();
        await page.waitForTimeout(100);
        if (await page.locator("[data-v3-layer][class*=flyer]").count()) problems.push("reduced motion: the stone flies");
        await page.waitForTimeout(800);
        if (await still()) problems.push(`reduced motion, unfolded: ${await still()} element(s) move or don't fade in 200 ms`);
        // Forced colours: fills are dropped, so every band and every control in the bar needs an edge of its own.
        await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
        const edgeless = await page.evaluate(() =>
          [...document.querySelectorAll("#v3-unfold ol > li > div, #v3-unfold ol > li > button, [data-v3-layer] button, #v3-unfold button")].filter((e) => e.checkVisibility() && !e.closest("[inert]")).filter((e) => {
            const s = getComputedStyle(e);
            return parseFloat(s.borderTopWidth) < 1 || s.borderTopStyle === "none" || s.borderTopColor === s.backgroundColor;
          }).map((e) => e.getAttribute("aria-label") || e.textContent.trim().slice(0, 30)),
        );
        if (edgeless.length) problems.push(`forced colours: no edge on ${edgeless.join(", ")}`);
      }
      console.log(`${name}, reading order, focus and folding: ${problems.length ? problems.join("; ") : `as the handoff says${scheme === "dark" ? ", reduced motion still, edges in forced colours" : ""}`}`);
      for (const p of problems) failures.push(`${name} / ${p}`);
      await page.context().close();
    }
    {
      const page = await open(j, { viewport: { width: 320, height: 640 }, zoom: true });
      const problems = [];
      const check = (where) =>
        page.evaluate((where) => {
          const out = [];
          const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !e.closest("[inert]");
          const off = [...document.querySelectorAll("body *")].filter((e) => shown(e) && e.getBoundingClientRect().width && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".maplibregl-map")).length;
          if (off) out.push(`${where}: ${off} element(s) run off the side`);
          for (const b of document.querySelectorAll("[data-v3-layer] button, #v3-unfold button")) {
            if (!shown(b)) continue;
            const r = b.getBoundingClientRect();
            const min = b.textContent.trim() === "GO" ? 56 : 48;
            if (r.width < 48 || r.height < min) out.push(`${where}: "${b.getAttribute("aria-label") || b.textContent.trim().slice(0, 20)}" is ${Math.round(r.width)} by ${Math.round(r.height)} px`);
            if (b.scrollHeight > b.clientHeight + 1) out.push(`${where}: "${b.getAttribute("aria-label") || b.textContent.trim().slice(0, 20)}" spills out of its box`);
          }
          const wrapped = [...document.querySelectorAll("#v3-unfold [data-band-distance]")].filter((e) => shown(e) && (e.getClientRects().length > 1 || e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 1.6)).length;
          if (wrapped) out.push(`${where}: ${wrapped} distance(s) wrap`);
          return out;
        }, where);
      problems.push(...(await check("moment")));
      const pull = await page.getByRole("button", { name: "Pull up for the way" }).boundingBox();
      if (!pull || pull.y < 0 || pull.y + pull.height > 640) problems.push("moment: the button is out of reach");
      await page.getByRole("button", { name: "Pull up for the way" }).click();
      await page.waitForTimeout(1600);
      problems.push(...(await check("unfolded")));
      const end = await page.evaluate(() => {
        const sc = document.querySelector("[data-route-panel]");
        sc.scrollTop = sc.scrollHeight;
        const bar = [...document.querySelectorAll("[data-v3-layer]")].find((e) => /bar/.test(e.className)).getBoundingClientRect();
        const last = [...sc.querySelectorAll("p, li, button")].filter((e) => e.checkVisibility()).at(-1).getBoundingClientRect();
        return last.bottom <= bar.top + 1;
      });
      if (!end) problems.push("unfolded: the end of the way stays under the bar");
      console.log(`v3 ${j.word}, 320 px at 200% text: ${problems.length ? problems.join("; ") : "fits in both states, every control big enough, the end clear of the bar"}`);
      for (const p of problems) failures.push(`v3 ${j.word}, 320 px at 200% text / ${p}`);
      await page.context().close();
    }
  }
}
// Design v3 across the app (FEAT-81, FEAT-82): with the flag on, the home sheet (trip folded and open), "How do you get
// around?" with a choice made, the report in three taps (Good or Bad, what, Noted), and "Saved." after saving a place.
// axe on each, light and dark, and at 320 px with 200% text nothing runs off the side.
{
  const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const axe = async (page, name) => {
    await page.addScriptTag({ content: AXE });
    const violations = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), AXE_TAGS);
    console.log(`${name}: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
    for (const v of violations) {
      console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
      failures.push(`${name} / ${v.id}`);
    }
  };
  const offSide = (page) => page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && e.getBoundingClientRect().width && e.getBoundingClientRect().right > innerWidth + 1 && !e.closest(".maplibregl-map")).length);
  const press = async (locator) => {
    await locator.focus();
    await locator.press("Enter");
  };
  for (const [label, options] of [
    ["light", { colorScheme: "light", viewport: { width: 390, height: 844 } }],
    ["dark", { colorScheme: "dark", viewport: { width: 390, height: 844 } }],
    ["320 px at 200% text", { colorScheme: "light", viewport: { width: 320, height: 640 }, zoom: true }],
  ]) {
    const page = await (await browser.newContext({ ...options, ...hereIn("edinburgh") })).newPage();
    watchCsp(page, csp);
    await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "edinburgh"));
    await page.goto(`${url}?v3&v3dir=base`);
    if (options.zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
    await page.waitForTimeout(1200);
    const check = async (name) => {
      await page.waitForTimeout(600);
      if (options.zoom) {
        const off = await offSide(page);
        console.log(`v3 ${name}, ${label}: ${off ? `${off} element(s) run off the side` : "fits"}`);
        if (off) failures.push(`v3 ${name}, ${label} / runs off the side`);
      } else await axe(page, `${label} / v3 ${name}`);
    };
    const problems = [];
    if (await page.evaluate(() => document.documentElement.dataset.design !== "v3")) problems.push("the page is not marked v3");
    await check("home");
    const trip = page.getByRole("button", { name: /This trip/ });
    await press(trip);
    if ((await trip.getAttribute("aria-expanded")) !== "true") problems.push("the trip row does not open");
    await check("home, trip open");
    await press(trip);
    await press(page.getByRole("button", { name: /Set up/ }).first());
    await page.getByRole("radio", { name: /Manual wheelchair/ }).first().click();
    if (!(await page.getByText("Highest kerb", { exact: true }).count())) problems.push("the chosen device shows no limits");
    await check("device");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await press(page.getByRole("button", { name: /Report good or bad access/ }));
    await page.getByRole("button", { name: /^Bad/ }).waitFor({ timeout: 30_000 });
    await check("report, Good or Bad");
    await page.getByRole("button", { name: /^Bad/ }).click();
    await page.getByRole("radio").first().click();
    await check("report, what");
    await page.locator("#community-save").click();
    await page.getByText("Noted.").waitFor({ timeout: 10_000 });
    await check("report, noted");
    await page.getByRole("button", { name: "Undo" }).click();
    if (!(await page.getByText("Taken back.", { exact: false }).count())) problems.push("Undo does not take the report back");
    await page.keyboard.press("Escape");
    console.log(`v3 app, ${label}: ${problems.length ? problems.join("; ") : "marked v3, trip opens, limits shown, Undo takes back"}`);
    for (const p of problems) failures.push(`v3 app, ${label} / ${p}`);
    await page.context().close();
  }
}
// Design v3, the map (FEAT-83): street name tags on the route line and the stone on the stretch that decided the verdict.
// For each verdict, on a wide screen in light and dark and on a 390 px phone at 200% text with the sheets out of the way:
// the layer is hidden from screen readers, the stone and at least one tag show, the stone's own stretch has its tag (the
// destination's when the route fits), and no shown tag covers another, the stone, the map's buttons or the docked panel,
// or runs off the map. axe on the wide screen with the tags shown. In forced colours every tag keeps an edge. Flag off,
// there is no layer. Focusing a band in the list lights its tag (FEAT-74), and leaving the list puts it out.
{
  const JOURNEYS = [
    { word: "Unsure", from: "Warrender Park Road", to: "Grassmarket", stoneBand: "Nobody has measured" },
    { word: "Fits", from: "Middle Meadow Walk", to: "Breakfast Bothy", stoneBand: "Breakfast Bothy" },
    { word: "Doesn't fit", from: "St Andrew Square", to: "Advocate's Close", stoneBand: "steps" },
  ];
  const open = async (j, { w, h, zoom, search = "?v3", ...rest }) => {
    const page = await (await browser.newContext({ viewport: { width: w, height: h }, ...rest })).newPage();
    watchCsp(page, csp);
    await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "edinburgh"));
    await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
    await page.goto(`${url}${search}`);
    if (zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
    await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
    await page.waitForTimeout(800);
    await page.getByPlaceholder("Where to?").fill(j.to);
    await page.waitForTimeout(600);
    await page.getByRole("option").first().click();
    await page.getByPlaceholder("Where are you starting from?").fill(j.from);
    await page.waitForTimeout(600);
    await page.getByRole("option").first().click();
    await page.waitForFunction(() => document.querySelector("[data-v3-route-tags] [data-shown]") || !document.documentElement.dataset.design, null, { timeout: 90_000 }).catch(() => {});
    // The arrival plays in about 1.5 s; the camera's framing in 0.6 s.
    await page.waitForTimeout(2500);
    return page;
  };
  const measure = (page) =>
    page.evaluate(() => {
      const layer = document.querySelector("[data-v3-route-tags]");
      if (!layer) return null;
      const map = layer.parentElement.getBoundingClientRect();
      const box = (e) => e.getBoundingClientRect();
      const tags = [...layer.children].filter((e) => e.dataset.shown !== undefined && e.dataset.state).map((e) => ({ text: e.textContent, r: box(e), edge: getComputedStyle(e).borderTopStyle }));
      const stone = [...layer.children].find((e) => e.dataset.shown !== undefined && !e.dataset.state);
      const chrome = [...document.querySelectorAll("[data-map-chrome]")].map(box).filter((r) => r.width);
      return { hidden: layer.getAttribute("aria-hidden") === "true", map: { x: map.x, y: map.y, w: map.width, h: map.height }, tags: tags.map((t) => ({ text: t.text, edge: t.edge, x: t.r.x, y: t.r.y, w: t.r.width, h: t.r.height })), stone: stone ? (({ x, y, width: w, height: h }) => ({ x, y, w, h }))(box(stone)) : null, chrome: chrome.map(({ x, y, width: w, height: h }) => ({ x, y, w, h })) };
    });
  const hit = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
  const judge = (m, j, wide) => {
    const problems = [];
    if (!m) return ["no tag layer"];
    if (!m.hidden) problems.push("the tag layer is not hidden from screen readers");
    if (!m.stone) problems.push("no stone on the map");
    if (!m.tags.length) problems.push("no tags shown");
    if (wide && !m.tags.some((t) => t.text.includes(j.stoneBand))) problems.push(`the stone's stretch has no tag ("${j.stoneBand}")`);
    m.tags.forEach((t, i) => {
      if (m.tags.some((u, k) => k > i && hit(t, u))) problems.push(`"${t.text}" covers another tag`);
      if (m.stone && hit(t, m.stone)) problems.push(`"${t.text}" covers the stone`);
      if (m.chrome.some((c) => hit(t, c))) problems.push(`"${t.text}" is under the map's buttons`);
      if (wide && t.x < m.map.x + 450) problems.push(`"${t.text}" is under the panel`);
      if (t.x < m.map.x || t.y < m.map.y || t.x + t.w > m.map.x + m.map.w || t.y + t.h > m.map.y + m.map.h) problems.push(`"${t.text}" runs off the map`);
    });
    return problems;
  };
  for (const j of JOURNEYS) {
    for (const scheme of ["light", "dark"]) {
      const page = await open(j, { w: 1440, h: 900, colorScheme: scheme });
      const m = await measure(page);
      const problems = judge(m, j, true);
      // FEAT-74: focusing a band in the list lights its stretch: its tag shows and is marked; leaving the list puts it out.
      const pullUp = page.getByRole("button", { name: "Pull up for the way" });
      if (await pullUp.count()) { await pullUp.click(); await page.waitForTimeout(1600); }
      const bandButtons = page.locator('ol[aria-label="The way, street by street"] button');
      if ((await bandButtons.count()) > 1) {
        await bandButtons.nth(1).focus();
        // Lighting may move the camera first, so wait for the lit tag rather than a fixed time (slow on CI), then let
        // it settle before measuring.
        await page.locator("[data-v3-route-tags] [data-lit][data-shown]").first().waitFor({ timeout: 8000 }).catch(() => {});
        await page.waitForTimeout(400);
        if ((await page.locator("[data-v3-route-tags] [data-lit][data-shown]").count()) !== 1) problems.push("a focused band's tag is not lit on the map");
        const lit = await measure(page);
        for (const p of judge(lit, j, true)) problems.push(`with a band lit: ${p}`);
        await page.evaluate(() => document.activeElement?.blur());
        await page.locator("[data-v3-route-tags] [data-lit]").first().waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
        if (await page.locator("[data-v3-route-tags] [data-lit]").count()) problems.push("the light stays on after the list loses focus");
      } else if (await page.locator('ol[aria-label="The way, street by street"]').count()) problems.push("the bands are not buttons");
      await page.addScriptTag({ content: AXE });
      const violations = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((v) => v.id));
      for (const v of violations) problems.push(`axe: ${v}`);
      console.log(`${scheme} / v3 map, ${j.word}: ${problems.length ? problems.join("; ") : `${m.tags.length} tags and the stone, none covering another, axe clean`}`);
      for (const p of problems) failures.push(`${scheme} / v3 map, ${j.word} / ${p}`);
      await page.context().close();
    }
    {
      const page = await open(j, { w: 390, h: 844, zoom: true, colorScheme: "light", forcedColors: "active" });
      // The sheets out of the way, as a shorter sheet or a map view would leave the map.
      await page.evaluate(() => document.querySelectorAll("[data-v3-layer], #v3-unfold, [role=dialog]").forEach((e) => (e.style.display = "none")));
      await page.mouse.move(195, 300);
      await page.mouse.wheel(0, -1);
      await page.waitForTimeout(800);
      const m = await measure(page);
      const problems = judge(m, j, false);
      for (const t of m?.tags ?? []) if (t.edge === "none") problems.push(`"${t.text}" has no edge in forced colours`);
      console.log(`v3 map, ${j.word}, 390 px at 200% text, forced colours: ${problems.length ? problems.join("; ") : `${m.tags.length} tags, none covering another or the buttons, every one edged`}`);
      for (const p of problems) failures.push(`v3 map, ${j.word}, phone / ${p}`);
      await page.context().close();
    }
  }
  {
    const page = await open(JOURNEYS[0], { w: 1440, h: 900, search: "?v3=0" });
    const layer = await page.locator("[data-v3-route-tags]").count();
    console.log(`v3 map, flag off: ${layer ? "the tag layer is there" : "no tag layer"}`);
    if (layer) failures.push("v3 map, flag off / the tag layer is there");
    await page.context().close();
  }
}
await browser.close();
server.close();
// axe fetches the page's stylesheets itself to check them; the app never fetches the font CSS, it links it.
for (const c of csp.filter((c) => !(/'https:\/\/fonts\.googleapis\.com\//.test(c) && /connect-src/.test(c)))) failures.push(`Content Security Policy: ${c}`), console.log(`  [csp] ${c}`);
if (failures.length) {
  console.error(`\n${failures.length} accessibility or Content Security Policy problem(s).`);
  process.exit(1);
}
console.log("\nNo WCAG 2.2 AA violations found by axe, and every screen checked reflows at 200% text.");
