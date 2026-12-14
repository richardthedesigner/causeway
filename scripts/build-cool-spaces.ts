/**
 * The GLA's Cool Spaces (DATA-45, survey §11): venues open to all where people can
 * rest out of the heat, each with wheelchair access, toilets, water, seating and
 * hours as the venue gave them. Cut to the London area. The app adds them to search
 * and, in hot weather, names the nearest on the route (apps/web/src/lib/cool-spaces.ts).
 *   pnpm build:cool
 * Writes data/places/london-jubilee.cool-spaces.json. The GLA updates the list once a year.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import proj4 from "proj4";
import { AREAS } from "./areas.js";

const ROOT = join(import.meta.dirname, "..");
const PACKAGE = "https://data.london.gov.uk/api/action/package_show?id=2z19p";
const area = AREAS["london-jubilee"]!;
const PAD = 0.005;
// British National Grid with the Helmert shift: a metre or few out, fine for a building.
proj4.defs("EPSG:27700", "+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs");

/** A CSV line parser that keeps quoted commas. */
function rows(text: string): Record<string, string>[] {
  const out: string[][] = [];
  let row: string[] = [],
    cell = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (q) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") row.push(cell), (cell = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), out.push(row), (row = []), (cell = "");
    } else cell += c;
  }
  if (cell || row.length) row.push(cell), out.push(row);
  const [head, ...body] = out.filter((r) => r.some((x) => x.trim()));
  return body.map((r) => Object.fromEntries(head!.map((h, i) => [h.replace(/^﻿/, "").trim(), (r[i] ?? "").trim()])));
}

const yes = (s: string | undefined = "") => (/^yes$/i.test(s) ? true : /^no$/i.test(s) ? false : null);

const pkg = (await (await fetch(PACKAGE)).json()) as { result: { title: string; metadata_modified: string; resources: { name: string; url: string }[] } };
const csv = pkg.result.resources.find((r) => r.name.toLowerCase().endsWith(".csv"));
if (!csv) throw new Error("Cool Spaces: no CSV on the London Datastore");
const res = await fetch(csv.url);
if (!res.ok) throw new Error(`Cool Spaces: HTTP ${res.status}`);
const [x0, y0, x1, y1] = area.bbox;
const spaces = rows(await res.text())
  .filter((r) => r.Approve !== "No" && r.x && r.y)
  .map((r) => {
    const [lon, lat] = proj4("EPSG:27700", "EPSG:4326", [Number(r.x), Number(r.y)]) as [number, number];
    const toilets = (r.cs_toilets_available ?? "").toLowerCase();
    return {
      id: r.objectid ?? "",
      name: r.cs_name ?? "Cool Space",
      org: r.org_name || null,
      address: [r.cs_address_one, r.cs_address_two, r.cs_postcode].filter(Boolean).join(", "),
      x: Math.round(lon * 1e6) / 1e6,
      y: Math.round(lat * 1e6) / 1e6,
      tier: /1/.test(r.Tier ?? "") ? 1 : /2/.test(r.Tier ?? "") ? 2 : null,
      wheelchair: yes(r.cs_wheelchair_access),
      toilets: toilets.startsWith("available") ? "yes" : toilets.startsWith("short walk") ? "nearby" : toilets.startsWith("not") ? "no" : null,
      water: yes(r.has_drinking_water),
      seating: yes(r.has_seating),
      free: yes(r.is_free_of_charge),
      hours: (r.cs_opening_hours ?? "").replace(/\\n/g, " ").replace(/\s+/g, " ") || null,
      cooling: r.cs_cooling_facilities || null,
    };
  })
  .filter((s) => s.x >= x0 - PAD && s.x <= x1 + PAD && s.y >= y0 - PAD && s.y <= y1 + PAD);
writeFileSync(join(ROOT, "data/places/london-jubilee.cool-spaces.json"), JSON.stringify({ area: area.name, source: `Greater London Authority, ${pkg.result.title} (London Datastore)`, licence: "Greater London Authority. No licence stated on the London Datastore (to confirm)", updated: pkg.result.metadata_modified.slice(0, 10), builtAt: new Date().toISOString().slice(0, 10), spaces }));
console.log(`london-jubilee: ${spaces.length} Cool Spaces`);
