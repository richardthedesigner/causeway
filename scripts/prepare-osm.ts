/**
 * Download a file-based area's city PBF and cut its pedestrian OSM XML (scripts/osm-extract.py):
 *   pnpm prepare:osm <area>
 * Areas built from OSM API tiles need nothing here: build-area fetches them.
 *   pnpm -s prepare:osm <area> --basemap-bbox   prints the base map's box (the area plus about 1 km) and stops
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { AREAS } from "./areas.js";
import { CACHE } from "./sources.js";

const area = AREAS[process.argv[2] ?? ""];
if (!area) throw new Error(`usage: prepare-osm <${Object.keys(AREAS).join("|")}>`);
if (process.argv.includes("--basemap-bbox")) console.log([area.bbox[0] - 0.01, area.bbox[1] - 0.01, area.bbox[2] + 0.01, area.bbox[3] + 0.01].map((v) => v.toFixed(4)).join(" "));
else if ("file" in area.osm) {
  mkdirSync(CACHE, { recursive: true });
  const pbf = join(CACHE, area.osm.pbf);
  if (!existsSync(pbf)) execFileSync("curl", ["-sSfL", "--retry", "3", "-o", pbf, area.osm.pbfUrl], { stdio: "inherit" });
  execFileSync("python3", [join(import.meta.dirname, "osm-extract.py"), pbf, join(CACHE, area.osm.file), ...area.bbox.map(String)], { stdio: "inherit" });
  console.log(`${area.name}: cut ${area.osm.file} from ${area.osm.pbf}`);
} else console.log(`${area.name}: built from OSM API tiles, nothing to prepare`);
