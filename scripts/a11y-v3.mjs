/**
 * Design v3 (On the street, D-093) against WCAG 2.2 AA, on the built app with the flag on.
 *   pnpm web:build && node scripts/a11y-v3.mjs [filter]
 * Monday 5 October 2026 at 12:00 UTC, so the buses run. Three checks at a time.
 *
 * - The route, for Unsure, Fits and Doesn't fit, light and dark: axe at rest and with a street chosen, the reading order,
 *   one sentence a street, the answer announced, GO only when there is a way, Back to the search with focus kept. In dark
 *   also reduced motion (nothing bobs) and forced colours (every row and control keeps an edge). At 320 px with 200% text:
 *   nothing off the side, distances whole, controls 48 px or more and GO 56, the end of the sheet clear of the bar.
 * - Navigation and "How was it?", light, dark and at 320 px with 200% text.
 * - Home, the device sheet, the report and your places, light, dark and at 320 px with 200% text.
 * - The map's street names and stone: none covering another, the buttons or the panel; the chosen street lit on the map.
 * - Weather that comes late never takes the street names off the map.
 * - With the flag off: no stone, no display face asked for, no tags.
 * Exits 1 on any violation, or anything the Content Security Policy blocks. Runs in CI as part of `pnpm a11y`.
 */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { hereIn, launchBrowser, serveOut, watchCsp } from "./serve-out.mjs";

const require = createRequire(import.meta.url);
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PHONE = { width: 390, height: 844 };
const SMALL = { width: 320, height: 640 };
const WAY = '#v3-way ol[aria-label^="The way, street by street"]';
const JOURNEYS = [
  { word: "Unsure", from: "Warrender Park Road", to: "Grassmarket", go: true, stoneBand: "Nobody has measured" },
  { word: "Fits", from: "Middle Meadow Walk", to: "Breakfast Bothy", go: true, stoneBand: "Breakfast Bothy" },
  { word: "Doesn't fit", from: "St Andrew Square", to: "Advocate's Close", go: false, stoneBand: "steps" },
];
const server = await serveOut();
const browser = await launchBrowser();
const csp = [];
const failures = [];

/** Rain at minus 2, in Open-Meteo's own shape. */
const freezing = () => {
  const time = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 9, 5, i)).toISOString().slice(0, 16));
  const all = (v) => time.map(() => v);
  return {
    current: { time: "2026-10-05T12:00", temperature_2m: -2, precipitation: 2, rain: 2, snowfall: 0, weather_code: 61, wind_gusts_10m: 10 },
    hourly: { time, precipitation: all(1), temperature_2m: all(-2), weather_code: all(61), snowfall: all(0), wind_gusts_10m: all(10) },
  };
};
async function open({ zoom, fast, weather, search = "?v3", ...options } = {}) {
  const page = await (await browser.newContext({ viewport: PHONE, ...options })).newPage();
  watchCsp(page, csp);
  page.asked = [];
  page.on("request", (r) => page.asked.push(r.url()));
  await page.addInitScript(() => localStorage.setItem("causewayside.city.v1", "edinburgh"));
  await page.clock.setFixedTime(new Date("2026-10-05T12:00:00Z"));
  // Held until `weather` resolves. The app gives up on a feed after 10 s, which a busy machine can pass, so it waits longer here.
  // After the clock is set: that puts its own timers in.
  if (weather) {
    await page.addInitScript(() => {
      const st = window.setTimeout.bind(window);
      window.setTimeout = (fn, ms, ...a) => st(fn, ms === 10_000 ? 60_000 : ms, ...a);
    });
    await page.route(/\/\/api\.open-meteo\.com/, async (r) => (await weather, r.fulfill({ headers: { "access-control-allow-origin": "*" }, json: freezing() })));
  }
  // The preview steps along the route every 500 ms; `fast` runs it 20 times as often, to reach the arrival.
  if (fast)
    await page.addInitScript(() => {
      const si = window.setInterval.bind(window);
      window.setInterval = (fn, ms, ...a) => si(fn, ms === 500 ? 25 : ms, ...a);
    });
  await page.goto(`${server.url}${search}`);
  if (zoom) await page.addStyleTag({ content: "html { font-size: 200% !important }" });
  await page.getByPlaceholder("Where to?").waitFor({ timeout: 60_000 });
  await page.waitForTimeout(800);
  return page;
}
async function route(j, options) {
  const page = await open(options);
  await page.getByPlaceholder("Where to?").fill(j.to);
  await page.waitForTimeout(600);
  await page.getByRole("option").first().click();
  await page.getByPlaceholder("Where are you starting from?").fill(j.from);
  await page.waitForTimeout(600);
  await page.getByRole("option").first().click();
  if (options.search !== "?v3=0") await page.locator("#v3-way").waitFor({ timeout: 90_000 });
  // The stone's walk on the map plays in about 1.5 s; the camera's framing in 0.6 s.
  await page.waitForTimeout(2500);
  return page;
}
async function axe(page, name) {
  await page.addScriptTag({ content: AXE });
  const violations = await page.evaluate(async (tags) => (await window.axe.run(document, { runOnly: { type: "tag", values: tags } })).violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })), AXE_TAGS);
  console.log(`${name}: ${violations.length} violation${violations.length === 1 ? "" : "s"}`);
  for (const v of violations) {
    console.log(`  [${v.impact}] ${v.id}: ${v.help}\n    ${v.targets.join("\n    ")}`);
    failures.push(`${name} / ${v.id}`);
  }
}
/** What runs off either side, outside the map. */
const offSide = (page) =>
  page.evaluate(() => [...document.querySelectorAll("body *")].filter((e) => e.checkVisibility() && !e.closest(".maplibregl-map, .sr-only, [data-v3-route-tags]")).filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => `${e.tagName.toLowerCase()} "${(e.textContent ?? "").trim().slice(0, 24)}"`).slice(0, 4));
function report(name, problems, fine) {
  console.log(`${name}: ${problems.length ? problems.join("; ") : fine}`);
  for (const p of problems) failures.push(`${name} / ${p}`);
}

const checks = {};
for (const j of JOURNEYS) {
  for (const scheme of ["light", "dark"])
    checks[`route ${j.word} ${scheme}`] = async (name) => {
      const page = await route(j, { colorScheme: scheme });
      const problems = [];
      // Short, easy streets share a row (FEAT-117): it says so folded, and opens to every street from the keyboard.
      const folded = page.locator(`${WAY} button[aria-expanded=false]`);
      const rows = page.locator(`${WAY} > li`);
      await axe(page, `${name}, at rest`);
      const way = await page.evaluate((sel) => {
        // What a screen reader hears: the text outside anything aria-hidden.
        const walk = (n) => (n.nodeType === 3 ? n.textContent : n.nodeType === 1 && n.getAttribute("aria-hidden") !== "true" ? [...n.childNodes].map(walk).join("") : "");
        const s = document.getElementById("v3-way");
        return {
          order: [...s.querySelectorAll("p, h2, ol")].filter((e) => !e.closest('[aria-hidden="true"]') && walk(e).trim()).slice(0, 4).map((e) => `${e.tagName}:${walk(e).trim().slice(0, 60)}`),
          items: [...document.querySelectorAll(`${sel} > li`)].map((li) => walk(li.firstElementChild).trim()),
          stones: document.querySelectorAll(`${sel} [data-stone-target]`).length,
          said: [...document.querySelectorAll("[role=status]")].map((e) => e.textContent.trim()),
        };
      }, WAY);
      if (!new RegExp(`^P:${j.word}(\\. (First|Last) .+ not checked)?$`).test(way.order[0]) || !way.order[1]?.startsWith("H2:") || !way.order[1].includes(j.to) || !way.order[2]?.startsWith("P:") || !way.order[3]?.startsWith("OL:")) problems.push(`reads "${way.order.join(" | ")}"`);
      if (!way.said.some((t) => t.startsWith(`${j.word}. `))) problems.push(`the answer is not announced (${way.said.join(" | ")})`);
      if (way.stones !== 1) problems.push(`${way.stones} streets hold the stone`);
      if (!way.items.length) problems.push("no streets");
      const source = "( (Mapped|Council record|Surveyed|Reported|Seen in photos|From other map data)( \\d{4})?\\.| Surface not mapped\\.)?$";
      for (const item of way.items) {
        const ok = /^Bus .+, \d+ stops?\.( About every \d+ min\.)?( Ramp and one wheelchair space\.)?$|^\w+ short streets, (all level|steepest about \d+% (up|down)), [\d.,]+ (metres|yards): .+\.$|^Blocked: .+\.$/.test(item) || new RegExp(`^[^,]+, [^,]+(, [^,]+)?, [\\d.,]+ (metres|kilometres|yards|miles?)\\.${source}`).test(item) || /^\w+ streets nobody has measured, [\d.,]+ (metres|kilometres|yards|miles?): .+\.$/.test(item);
        if (!ok) problems.push(`street reads "${item}"`);
      }
      if ((await page.getByRole("button", { name: /^GO\b/ }).count()) !== (j.go ? 1 : 0)) problems.push(j.go ? "no GO" : "GO with no way there");
      if (await folded.count()) {
        const before = await rows.count();
        await folded.first().focus();
        await page.keyboard.press("Enter");
        if ((await rows.count()) < before + 2) problems.push("a folded row does not open to its streets");
        if (!(await page.evaluate(() => document.activeElement?.getAttribute("aria-expanded") === "true"))) problems.push("opening a folded row loses the focus");
      }
      // Choose the first street from the keyboard: it opens with who measured it.
      await page.locator(`${WAY} button[aria-pressed]`).first().focus();
      await page.keyboard.press("Enter");
      await page.waitForTimeout(700);
      if ((await page.locator(`${WAY} [aria-pressed=true]`).count()) !== 1) problems.push("choosing a street does not mark it");
      if (!(await page.locator(WAY).getByText(/^(Surface from|Nobody has mapped the surface)/).count())) problems.push("a chosen street does not say who measured it");
      await axe(page, `${name}, a street chosen`);
      await page.locator("[data-route-panel]").evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await page.waitForTimeout(300);
      await axe(page, `${name}, the end of the sheet`);
      if (scheme === "dark") {
        await page.emulateMedia({ reducedMotion: "reduce" });
        const bobbing = await page.evaluate(() => [...document.querySelectorAll("[class*=bob]")].filter((e) => getComputedStyle(e).animationName !== "none").length);
        if (bobbing) problems.push(`reduced motion: ${bobbing} stone(s) bob`);
        // Forced colours: fills are dropped, so every row and every control needs an edge of its own.
        await page.emulateMedia({ reducedMotion: "reduce", forcedColors: "active" });
        const edgeless = await page.evaluate((sel) => {
          const edged = (e) => { const s = getComputedStyle(e); return ["Top", "Bottom"].some((k) => parseFloat(s[`border${k}Width`]) >= 1 && s[`border${k}Style`] !== "none") || s.textDecorationLine.includes("underline"); };
          return [...document.querySelectorAll(`${sel} > li, #v3-way button, [data-v3-bar] button`)].filter((e) => e.checkVisibility() && !edged(e) && !(e.closest("li") && edged(e.closest("li")))).map((e) => e.getAttribute("aria-label") || e.textContent.trim().slice(0, 30));
        }, WAY);
        if (edgeless.length) problems.push(`forced colours: no edge on ${edgeless.join(", ")}`);
      }
      await page.getByRole("button", { name: "Back to search" }).click();
      await page.waitForTimeout(600);
      if (await page.locator("#v3-way").count()) problems.push("Back does not leave the route");
      if (!(await page.getByPlaceholder("Where to?").isVisible())) problems.push("Back does not show the search");
      if (await page.evaluate(() => document.activeElement === document.body)) problems.push("Back drops the focus");
      report(name, problems, "answer first, a sentence a street, who measured it, Back to the search");
      return page;
    };
  checks[`route ${j.word} 320 px at 200% text`] = async (name) => {
    const page = await route(j, { viewport: SMALL, zoom: true });
    const problems = [];
    const look = async (where) => {
      for (const o of await offSide(page)) problems.push(`${where}: ${o} runs off the side`);
      problems.push(...(await page.evaluate((where) => {
        const out = [];
        for (const b of document.querySelectorAll("#v3-way button, [data-v3-bar] button")) {
          if (!b.checkVisibility()) continue;
          const r = b.getBoundingClientRect();
          const what = b.getAttribute("aria-label") || b.textContent.trim().slice(0, 20);
          const min = /^GO/.test(b.textContent.trim()) ? 56 : 48;
          if (r.width < 48 || r.height < min) out.push(`${where}: "${what}" is ${Math.round(r.width)} by ${Math.round(r.height)} px`);
          if (b.scrollHeight > b.clientHeight + 2) out.push(`${where}: "${what}" spills out of its box`);
        }
        const wrapped = [...document.querySelectorAll("#v3-way [data-band-distance]")].filter((e) => e.getClientRects().length > 1 || e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 1.6).length;
        if (wrapped) out.push(`${where}: ${wrapped} distance(s) wrap`);
        return out;
      }, where)));
    };
    await look("at rest");
    await page.locator(`${WAY} button`).first().focus();
    await page.keyboard.press("Enter");
    if (await page.locator("#v3-way [aria-controls=v3-when]").count()) await page.locator("#v3-way [aria-controls=v3-when]").press("Enter");
    await page.waitForTimeout(600);
    await look("opened");
    const end = await page.evaluate(() => {
      const sc = document.querySelector("[data-route-panel]");
      sc.scrollTop = sc.scrollHeight;
      const bar = document.querySelector("[data-v3-bar]").getBoundingClientRect();
      const last = [...sc.querySelectorAll("p:not(.sr-only), li, button")].filter((e) => e.checkVisibility() && !e.closest(".sr-only")).at(-1).getBoundingClientRect();
      return last.bottom <= bar.top + 1;
    });
    if (!end) problems.push("the end of the sheet stays under the bar");
    report(name, problems, "fits, every control big enough, the end clear of the bar");
    return page;
  };
}

for (const [label, options] of [["light", { colorScheme: "light" }], ["dark", { colorScheme: "dark" }], ["320 px at 200% text", { viewport: SMALL, zoom: true }]]) {
  checks[`navigation ${label}`] = async (name) => {
    const page = await route(JOURNEYS[0], options);
    const problems = [];
    await page.getByRole("button", { name: /^GO\b/ }).click();
    await page.getByRole("region", { name: "Next instruction" }).waitFor();
    await page.waitForTimeout(1500);
    if (options.zoom) {
      for (const o of await offSide(page)) problems.push(`${o} runs off the side`);
      const [top, bottom] = await page.evaluate(() => ["Next instruction", "Journey progress"].map((n) => document.querySelector(`[aria-label="${n}"]`).getBoundingClientRect().toJSON()));
      if (top.bottom > bottom.top) problems.push(`the journey panel covers the next instruction (${Math.round(top.bottom)} > ${Math.round(bottom.top)})`);
      if (!(await page.getByRole("button", { name: "End", exact: true }).boundingBox())) problems.push("End is not on screen");
    } else await axe(page, name);
    if (!(await page.locator('[aria-label="The way ahead, street by street"]').count())) problems.push("no street band");
    // "Whole way" opens the rest of the ribbon, and shuts it again (FEAT-114). The preview walks on meanwhile, so the rows
    // change: folded is this street, the next, and at most a line for unmeasured ground further on (STAB-40).
    const whole = page.getByRole("button", { name: "Whole way" });
    const bands = () => page.locator("#v3-ahead > li").count();
    const FOLDED = 3;
    if ((await bands()) > FOLDED) problems.push("the ribbon starts open");
    await whole.press("Enter");
    if ((await bands()) <= FOLDED || (await whole.getAttribute("aria-expanded")) !== "true") problems.push("Whole way doesn't open the rest");
    if (options.zoom) for (const o of await offSide(page)) problems.push(`${o} runs off the side, opened`);
    else await axe(page, `${name}, whole way`);
    await whole.press("Enter");
    if ((await bands()) > FOLDED || (await whole.getAttribute("aria-expanded")) !== "false") problems.push("Whole way doesn't shut again");
    report(name, problems, "fits, the band shows, End in reach");
    return page;
  };
  // "How was it?" on arrival (FEAT-93): the question and "Noted.", with the answers and Done in reach. Answering must not
  // re-plan and start the way again (FEAT-84).
  checks[`arrival ${label}`] = async (name) => {
    const page = await route(JOURNEYS[0], { ...options, fast: true });
    const problems = [];
    await page.getByRole("button", { name: /^GO\b/ }).click();
    const how = page.getByRole("group", { name: "How was it?" });
    await how.waitFor({ timeout: 90_000 });
    await page.waitForTimeout(800);
    const reach = async (what) => {
      for (const n of what) {
        const btn = page.getByRole("button", { name: n, exact: true });
        const b = await btn.boundingBox();
        if (!b || b.y + b.height > page.viewportSize().height + 1) problems.push(`${n} is not on screen`);
        // Not hidden under the sticky Done either.
        else if (!(await btn.evaluate((e) => { const r = e.getBoundingClientRect(); return e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); }))) problems.push(`${n} is covered`);
      }
      for (const o of await offSide(page)) problems.push(`${o} runs off the side`);
    };
    if (options.zoom) await reach(["Good", "Done"]);
    else await axe(page, `${name}, how was it`);
    await page.getByRole("button", { name: "Good", exact: true }).click();
    await page.getByText("Noted.").waitFor();
    await page.waitForTimeout(1500);
    if (!(await page.getByText("You're there.").count())) problems.push("answering starts the way again");
    if (options.zoom) await reach(["Undo", "Done"]);
    else await axe(page, `${name}, noted`);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    if (!(await how.count())) problems.push("Undo doesn't bring the question back");
    report(name, problems, "asks, notes, stays there, undoes, all in reach");
    return page;
  };
  checks[`app ${label}`] = async (name) => {
    const page = await open({ ...options, ...hereIn("edinburgh") });
    const problems = [];
    const look = async (what) => {
      await page.waitForTimeout(600);
      if (options.zoom) report(`${name}, ${what}`, (await offSide(page)).map((o) => `${o} runs off the side`), "fits");
      else await axe(page, `${name}, ${what}`);
    };
    const press = async (locator) => {
      await locator.focus();
      await locator.press("Enter");
    };
    if (await page.evaluate(() => document.documentElement.dataset.design !== "v3")) problems.push("the page is not marked v3");
    await look("home");
    await press(page.getByRole("button", { name: /Set up/ }).first());
    await page.getByRole("radio", { name: /Manual wheelchair/ }).first().click();
    if (!(await page.getByText("Highest kerb", { exact: true }).count())) problems.push("the chosen device shows no limits");
    await look("device");
    // The limits are changed where they're read (FEAT-119).
    await press(page.getByRole("button", { name: "Next", exact: true }));
    await press(page.getByRole("button", { name: "Next", exact: true }));
    await press(page.getByRole("button", { name: "Highest kerb: more" }));
    if (!(await page.getByRole("group", { name: "Highest kerb" }).getByText("1 cm", { exact: true }).count())) problems.push("a limit does not change on the spot");
    await look("limits");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await press(page.getByRole("button", { name: /Report good or bad access/ }));
    await page.getByRole("button", { name: /^Bad/ }).waitFor({ timeout: 30_000 });
    await look("report, Good or Bad");
    await page.getByRole("button", { name: /^Bad/ }).click();
    await page.getByRole("radio").first().click();
    await look("report, what");
    await page.locator("#community-save").click();
    await page.getByText("Noted.").waitFor({ timeout: 10_000 });
    await look("report, noted");
    await page.getByRole("button", { name: "Undo" }).click();
    if (!(await page.getByText("Taken back.", { exact: false }).count())) problems.push("Undo does not take the report back");
    await page.keyboard.press("Escape");
    // Been somewhere once: home now lists it with its answer.
    await page.getByPlaceholder("Where to?").fill("The Meadows");
    await page.waitForTimeout(600);
    await page.getByRole("option").first().click();
    await page.locator("#v3-way").waitFor({ timeout: 90_000 });
    await page.waitForTimeout(1500);
    await page.getByRole("button", { name: "Back to search" }).click();
    await look("home, with a recent place");
    report(name, problems, "marked v3, limits shown, Undo takes back");
    return page;
  };
}

const measure = (page) =>
  page.evaluate(() => {
    const layer = document.querySelector("[data-v3-route-tags]");
    if (!layer) return null;
    const box = (e) => (({ x, y, width: w, height: h }) => ({ x, y, w, h }))(e.getBoundingClientRect());
    const shown = [...layer.children].filter((e) => e.dataset.shown !== undefined);
    // The pointer from the stone to a short stretch is shown too: the stone is the one with the picture.
    const stone = shown.find((e) => !e.dataset.state && e.querySelector("img"));
    return {
      hidden: layer.getAttribute("aria-hidden") === "true",
      map: box(layer.parentElement),
      tags: shown.filter((e) => e.dataset.state).map((e) => ({ text: e.textContent, edge: getComputedStyle(e).borderTopStyle, ...box(e) })),
      stone: stone ? box(stone) : null,
      chrome: [...document.querySelectorAll("[data-map-chrome]")].map(box).filter((r) => r.w),
    };
  });
const hit = (a, b) => a.x < b.x + b.w - 0.5 && b.x < a.x + a.w - 0.5 && a.y < b.y + b.h - 0.5 && b.y < a.y + a.h - 0.5;
function judge(m, j, wide) {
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
}
for (const j of JOURNEYS) {
  for (const scheme of ["light", "dark"])
    checks[`wide ${j.word} ${scheme}`] = async (name) => {
      const page = await route(j, { viewport: { width: 1440, height: 900 }, colorScheme: scheme });
      const m = await measure(page);
      const problems = judge(m, j, true);
      // FEAT-74: a street focused in the list is lit on the map. It stays lit until another is chosen (FEAT-96).
      const lit = page.locator("[data-v3-route-tags] [data-lit][data-shown]");
      const buttons = page.locator(`${WAY} button[aria-pressed]`);
      await page.locator("#v3-way-h").focus();
      for (let i = 0; i < 9 && !(await buttons.nth(1).evaluate((e) => e === document.activeElement)); i++) await page.keyboard.press("Tab");
      // Lighting may move the camera first, so wait for the lit tag rather than a fixed time (slow on CI), then settle.
      await lit.first().waitFor({ timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(400);
      if ((await lit.count()) !== 1) problems.push("a focused street's tag is not lit on the map");
      for (const p of judge(await measure(page), j, true)) problems.push(`with a street lit: ${p}`);
      await axe(page, name);
      report(name, problems, `${m?.tags.length} tags and the stone, none covering another`);
      return page;
    };
  checks[`map ${j.word} phone, 200% text, forced colours`] = async (name) => {
    const page = await route(j, { zoom: true, colorScheme: "light", forcedColors: "active" });
    // The sheets out of the way, as a shorter sheet or a map view would leave the map.
    await page.evaluate(() => document.querySelectorAll("[data-v3-bar], #v3-way, [role=dialog]").forEach((e) => (e.style.display = "none")));
    await page.mouse.move(195, 300);
    await page.mouse.wheel(0, -1);
    await page.waitForTimeout(800);
    const m = await measure(page);
    const problems = judge(m, j, false);
    for (const t of m?.tags ?? []) if (t.edge === "none") problems.push(`"${t.text}" has no edge`);
    report(name, problems, `${m?.tags.length} tags, none covering another or the buttons, every one edged`);
    return page;
  };
}
/** Weather that comes after the route is drawn, and changes the streets on it: the names stay on the map (STAB-40). */
checks["map, late weather"] = async (name) => {
  let answer;
  const held = new Promise((r) => (answer = r));
  const page = await route(JOURNEYS[1], { viewport: { width: 1440, height: 900 }, colorScheme: "dark", weather: held });
  const names = "[data-v3-route-tags] > [data-state]";
  await page.waitForFunction((q) => { const t = [...document.querySelectorAll(q)]; return t.length && t.some((e) => e.dataset.shown !== undefined); }, names, { timeout: 15_000 });
  await page.waitForTimeout(1500);
  const before = await page.locator(names).allTextContents();
  await page.evaluate((q) => {
    window.__fewest = Infinity;
    const count = () => { window.__fewest = Math.min(window.__fewest, document.querySelectorAll(`${q}[data-shown]`).length); requestAnimationFrame(count); };
    count();
  }, names);
  answer();
  const problems = [];
  await page.waitForFunction(({ q, was }) => [...document.querySelectorAll(q)].map((e) => e.textContent).join() !== was, { q: names, was: before.join() }, { timeout: 20_000 }).catch(() => problems.push("the late weather changed no street, so this checks nothing"));
  await page.waitForTimeout(1500);
  if (!(await page.evaluate(() => window.__fewest))) problems.push("late weather takes the street names off the map");
  report(name, problems, "the names stay while the way is worked out again");
  return page;
};
checks["flag off"] = async (name) => {
  const page = await route(JOURNEYS[0], { search: "?v3=0" });
  await page.getByText("Why this way?").waitFor({ timeout: 90_000 });
  const problems = [];
  if (await page.locator("#v3-way, [data-v3-route-tags]").count()) problems.push("design v3 shows with the flag off");
  const asked = page.asked.filter((u) => /\/stone\/|bricolage/i.test(u));
  if (asked.length) problems.push(`asked for ${asked.join(", ")}`);
  report(name, problems, "the older route card, no stone or display face asked for");
  return page;
};

const only = process.argv[2];
const queue = Object.entries(checks).filter(([n]) => !only || n.includes(only));
await Promise.all([1, 2, 3].map(async () => {
  for (let c = queue.shift(); c; c = queue.shift()) {
    const [name, run] = c;
    await run(`v3 ${name}`).then((page) => page.context().close(), (e) => { console.log(`v3 ${name}: ${e.message}`); failures.push(`v3 ${name} / ${e.message.split("\n")[0]}`); });
  }
}));
await browser.close();
server.close();
// axe fetches the page's stylesheets itself to check them; the app never fetches the font CSS, it links it.
for (const c of csp.filter((c) => !(/'https:\/\/fonts\.googleapis\.com\//.test(c) && /connect-src/.test(c)))) failures.push(`Content Security Policy: ${c}`), console.log(`  [csp] ${c}`);
if (failures.length) {
  console.error(`\n${failures.length} design v3 problem(s):\n${failures.map((f) => `  ${f}`).join("\n")}`);
  process.exit(1);
}
console.log("\nDesign v3: no WCAG 2.2 AA violations found by axe, and every screen checked reflows at 200% text.");
