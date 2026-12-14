/**
 * OS Open USRN (OGL v3; DATA-46, survey §2 #12): the Unique Street Reference Number of the
 * street each walking edge belongs to. Street Manager, the Scottish Road Works Register,
 * council layers and pavement licences all carry USRNs, so this is the join key that lets
 * any of them attach to our pavements without guessing by distance.
 *   pnpm build:usrn
 * Downloads the GB GeoPackage (about 300 MB, monthly) into .data-cache, keeps the lines in
 * each area (scripts/usrn-extract.py), matches them to edges (scripts/usrn-lib.ts) and
 * writes data/places/<area>.usrn.json keyed "<osm way>:<from node>:<to node>".
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import proj4 from "proj4";
import { loadSnapshot } from "@causeway/graph/node";
import { AREAS } from "./areas.js";
import { cached, CACHE } from "./sources.js";
import { UsrnIndex, type UsrnLine, type XY } from "./usrn-lib.js";

const ROOT = join(import.meta.dirname, "..");
const API = "https://api.os.uk/downloads/v1/products/OpenUSRN/downloads";
const STREETS = new Set(["sidewalk", "footway", "pedestrian", "steps", "ramp", "street_proxy"]);
proj4.defs("EPSG:27700", "+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs");
const osgb = (p: [number, number]) => proj4("EPSG:4326", "EPSG:27700", p) as XY;

const list = (await (await fetch(API)).json()) as { format: string; area: string; fileName: string; url: string; size: number }[];
const pick = list.find((d) => d.format === "GeoPackage" && d.area === "GB");
if (!pick) throw new Error("OS Open USRN: no GB GeoPackage listed");
const month = /_(\d{6})_/.exec(pick.fileName)?.[1] ?? "unknown";
await cached(pick.fileName, pick.url);

const snapshots = Object.values(AREAS).map((a) => ({ a, path: join(ROOT, "data/snapshots", `${a.name}.graph.json.gz`) })).filter((x) => existsSync(x.path));
const boxes: Record<string, [number, number, number, number]> = {};
for (const { a } of snapshots) {
  const [x0, y0, x1, y1] = a.bbox;
  const c = [osgb([x0, y0]), osgb([x1, y0]), osgb([x0, y1]), osgb([x1, y1])];
  boxes[a.name] = [Math.min(...c.map((p) => p[0])) - 50, Math.min(...c.map((p) => p[1])) - 50, Math.max(...c.map((p) => p[0])) + 50, Math.max(...c.map((p) => p[1])) + 50];
}
const out = join(CACHE, "usrn-lines.json");
execFileSync("python3", ["scripts/usrn-extract.py", JSON.stringify({ zip: join(CACHE, pick.fileName), boxes, out })], { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"] });
const lines = JSON.parse(readFileSync(out, "utf8")) as Record<string, [number, string | null, XY[]][]>;

for (const { a, path } of snapshots) {
  const idx = new UsrnIndex((lines[a.name] ?? []).map(([usrn, type, pts]): UsrnLine => ({ usrn, type, pts })));
  const g = loadSnapshot(path);
  const edges: Record<string, number> = {};
  let tried = 0;
  for (const e of g.edges) {
    if (!STREETS.has(e.kind) || !e.osmWayId) continue;
    tried++;
    const u = idx.match(e.geometry.map(osgb));
    if (u !== null) edges[`${e.osmWayId}:${e.from}:${e.to}`] = u;
  }
  const n = Object.keys(edges).length;
  writeFileSync(join(ROOT, "data/places", `${a.name}.usrn.json`), JSON.stringify({ area: a.name, source: `OS Open USRN ${month.slice(0, 4)}-${month.slice(4)}`, licence: "Open Government Licence v3.0. Contains OS data © Crown copyright and database right", builtAt: new Date().toISOString().slice(0, 10), streets: new Set(Object.values(edges)).size, edges }));
  console.log(`${a.name}: ${n} of ${tried} walking edges matched to ${new Set(Object.values(edges)).size} USRNs`);
}
