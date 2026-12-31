/**
 * Build an area's search index: named places with OSM access tags, addresses and postcodes.
 *   pnpm build:places <name>     (names in scripts/areas.ts)
 * Writes data/places/<name>.json.gz. Edinburgh reads the BBBike PBF; the API-tile areas read their cached tiles.
 * Postcodes: every live postcode in the area from OS Code-Point Open (DATA-57), with OSM's tagged postcodes as the fallback.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join } from "node:path";
import { AREAS } from "./areas.js";
import { mergeOverture, type OverturePlace } from "./overture-merge.js";
import { fromOsgb, registerOsgb, toOsgb } from "@causeway/graph/node";
import { cached, CACHE, EDINBURGH_OLD_TOWN, osmTileUrl, toArrayBuffer } from "./sources.js";

const area = AREAS[process.argv[2] ?? ""];
if (!area) throw new Error(`usage: build-places <${Object.keys(AREAS).join("|")}>`);
const ROOT = join(import.meta.dirname, "..");

let inputs: string[];
let zones: [number, number, number, number][];
let source: string;
if ("file" in area.osm) {
  const pbf = join(CACHE, area.osm.pbf);
  if (!existsSync(pbf)) throw new Error(`missing ${pbf}`);
  inputs = [pbf];
  zones = [area.bbox];
  source = area.osm.note;
} else {
  inputs = [];
  for (const [i, t] of area.osm.apiTiles.entries()) {
    await cached(`${area.name}-${i}.osm`, osmTileUrl(t));
    inputs.push(join(CACHE, `${area.name}-${i}.osm`));
  }
  zones = area.osm.apiTiles;
  source = area.osm.note;
}

mkdirSync(join(ROOT, "data/places"), { recursive: true });
const out = join(ROOT, "data/places", `${area.name}.json`);
execFileSync("python3", [join(ROOT, "scripts/places-extract.py"), JSON.stringify({ inputs, zones, out })], { stdio: "inherit" });
const data = JSON.parse(readFileSync(out, "utf8")) as { places: { n: string; c: string; x: number; y: number; [k: string]: unknown }[]; postcodes: { n: string; x: number; y: number }[] };

// Overture adds the venues OSM hasn't mapped (no access tags; they fill search, nothing else).
const OVERTURE_RELEASE = "2026-11-18.0";
const ovOut = join(CACHE, `${area.name}.overture-${OVERTURE_RELEASE}.json`);
if (!existsSync(ovOut)) execFileSync("python3", [join(ROOT, "scripts/overture-places.py"), JSON.stringify({ release: OVERTURE_RELEASE, zones, out: ovOut })], { stdio: "inherit" });
// Every postcode in the area, from OS Code-Point Open (DATA-57): OSM tags only the postcodes someone mapped,
// a few hundred in Glasgow against thousands live. Code-Point's point replaces OSM's average where both have one.
// If the download fails the index keeps OSM's postcodes, and says so in its source.
let postcodeSource = "OSM addr:postcode";
try {
  const zip = join(CACHE, "codepo_gb.zip");
  if (!existsSync(zip)) execFileSync("curl", ["-sSfL", "--retry", "3", "-o", zip, "https://api.os.uk/downloads/v1/products/CodePointOpen/downloads?area=GB&format=CSV&redirect"], { stdio: "inherit" });
  await registerOsgb(toArrayBuffer(await cached(EDINBURGH_OLD_TOWN.ostn15.file, EDINBURGH_OLD_TOWN.ostn15.url)));
  const boxes = zones.map(([x0, y0, x1, y1]) => {
    const c = [toOsgb(x0, y0), toOsgb(x1, y0), toOsgb(x0, y1), toOsgb(x1, y1)];
    return [Math.min(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])), Math.max(...c.map((p) => p[0])), Math.max(...c.map((p) => p[1]))].map(Math.round);
  });
  const cpOut = join(CACHE, `${area.name}.codepoint.json`);
  execFileSync("python3", [join(ROOT, "scripts/codepoint-extract.py"), JSON.stringify({ zip, boxes, out: cpOut })], { stdio: "inherit" });
  const rows = JSON.parse(readFileSync(cpOut, "utf8")) as [string, number, number][];
  const inZone = (x: number, y: number) => zones.some(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
  const byName = new Map(data.postcodes.map((p) => [p.n, p]));
  let added = 0;
  for (const [n, e, no] of rows) {
    const [x, y] = fromOsgb(e, no);
    if (!inZone(x, y)) continue;
    const p = { n, x: Math.round(x * 1e6) / 1e6, y: Math.round(y * 1e6) / 1e6 };
    if (!byName.has(n)) added++;
    byName.set(n, p);
  }
  data.postcodes = [...byName.values()];
  postcodeSource = "OS Code-Point Open, then OSM addr:postcode";
  console.log(`${data.postcodes.length} postcodes, ${added} added from Code-Point Open`);
} catch (err) {
  console.warn(`Code-Point Open: ${(err as Error).message}; keeping OSM's postcodes`);
}

const overture = JSON.parse(readFileSync(ovOut, "utf8")) as OverturePlace[];
const before = data.places.length;
data.places.push(...mergeOverture(data.places, overture));
console.log(`${data.places.length - before} places added from Overture ${OVERTURE_RELEASE}`);
writeFileSync(`${out}.gz`, gzipSync(JSON.stringify({ area: area.name, source: `${source}; Overture Maps places ${OVERTURE_RELEASE}; postcodes: ${postcodeSource}`, builtAt: new Date().toISOString().slice(0, 10), zones, ...data })));
rmSync(out);

