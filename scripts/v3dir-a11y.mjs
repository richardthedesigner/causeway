/**
 * Accessibility check of the "On the street" direction (FEAT-88): axe (WCAG 2.2 AA) on home, the route at half and
 * pulled up, light and dark; then 320 by 640 at 200% text: nothing runs off the side.
 *   pnpm web:build && node scripts/v3dir-a11y.mjs [dir]
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { hereIn, launchBrowser, serveOut } from "./serve-out.mjs";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const dir = process.argv[2] ?? "street";
const server = await serveOut();
const browser = await launchBrowser();
const failures = [];
const runs = [
  { scheme: "light", vp: { width: 390, height: 844 }, big: false },
  { scheme: "dark", vp: { width: 390, height: 844 }, big: false },
  { scheme: "light", vp: { width: 320, height: 640 }, big: true },
];
for (const r of runs) {
  const ctx = await browser.newContext({ viewport: r.vp, colorScheme: r.scheme, reducedMotion: "reduce", ...hereIn("edinburgh") });
  const page = await ctx.newPage();
  const label = `${r.scheme}${r.big ? " 320px 200%" : ""}`;
  const check = async (name) => {
    if (r.big) {
      const over = await page.evaluate(() => [...document.querySelectorAll("#v3-unfold *, [data-dir-home] *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + 1 || b.left < -1); }).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 40)} "${(e.textContent ?? "").slice(0, 30)}"`));
      console.log(`${label} / ${name}: ${over.length} off the side`);
      for (const o of over) { console.log("  " + o); failures.push(`${label} / ${name} / reflow`); }
      return;
    }
    await page.addScriptTag({ content: AXE });
    const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] } })).violations.map((x) => ({ id: x.id, help: x.help, t: x.nodes.slice(0, 3).map((n) => n.target.join(" ")) })));
    console.log(`${label} / ${name}: ${v.length} violation${v.length === 1 ? "" : "s"}`);
    for (const x of v) { console.log(`  ${x.id}: ${x.help}\n    ${x.t.join("\n    ")}`); failures.push(`${label} / ${name} / ${x.id}`); }
  };
  await page.goto(server.url + `?v3&v3dir=${dir}`);
  if (r.big) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  const where = page.getByPlaceholder("Where to?");
  await where.waitFor({ timeout: 60_000 });
  await where.fill("Grassmarket");
  await page.getByRole("option").first().click();
  await page.waitForTimeout(3000);
  await page.goto(server.url);
  if (r.big) await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await where.waitFor({ timeout: 60_000 });
  await page.getByRole("button", { name: "Start from your location" }).click();
  await page.waitForTimeout(3000);
  await check("home");
  await where.fill("The Meadows");
  await page.getByRole("option").first().click();
  await page.waitForTimeout(5000);
  await check("route");
  await page.locator("[data-route-panel]").evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await page.waitForTimeout(500);
  await check("route, scrolled to the end");
  await ctx.close();
}
await browser.close();
server.close();
console.log(failures.length ? `\n${failures.length} problem(s)` : "\nNo problems");
process.exit(failures.length ? 1 : 0);
