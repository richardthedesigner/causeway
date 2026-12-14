/**
 * Defra's strategic noise maps, England Round 4 (OGL v3; DATA-42, survey §4.5): road
 * traffic noise as LAeq,16h (07:00 to 23:00) on a 10 m grid, 4 m above the ground.
 * Each outdoor walking edge of the English areas gets the energy average of the grid
 * along it. The app sets it on the graph when the city loads and offers "Quieter
 * streets" when a route spends a while beside loud traffic (apps/web/src/lib/noise.ts).
 *   pnpm build:noise
 * Writes data/places/<area>.noise.json, keyed "<osm way>:<from node>:<to node>" like the
 * council footways, so it follows a graph rebuild. Scotland's Round 4 maps are not built yet.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import proj4 from "proj4";
import { fromArrayBuffer } from "geotiff";
import { loadSnapshot } from "@causeway/graph/node";

const ROOT = join(import.meta.dirname, "..");
const WCS = "https://environment.data.gov.uk/spatialdata/road-noise-all-metrics-england-round-4/wcs";
const COVERAGE = "562c9d56-7c2d-4d42-83bb-578d6e97a517__Road_Noise_LAeq16hr_England_Round_4_All";
const AREAS = ["newcastle-gateshead", "london-jubilee"];
const OUTDOOR = new Set(["sidewalk", "footway", "pedestrian", "steps", "ramp", "street_proxy", "crossing"]);
const UA = { "User-Agent": "Causewayside/0.1 (accessible wayfinding; github.com/richardthedesigner/causeway)" };
proj4.defs("EPSG:27700", "+proj=tmerc +lat_0=49 +lon_0=-2 +k=0.9996012717 +x_0=400000 +y_0=-100000 +ellps=airy +towgs84=446.448,-125.157,542.06,0.15,0.247,0.842,-20.489 +units=m +no_defs");
const osgb = (lon: number, lat: number) => proj4("EPSG:4326", "EPSG:27700", [lon, lat]) as [number, number];

/** The service limits request rates: wait and retry on 429. */
async function coverage(e0: number, n0: number, e1: number, n1: number): Promise<ArrayBuffer> {
  const url = `${WCS}?service=WCS&version=2.0.1&request=GetCoverage&coverageId=${COVERAGE}&subset=E(${e0},${e1})&subset=N(${n0},${n1})&format=image/tiff`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok && (res.headers.get("content-type") ?? "").includes("tiff")) return res.arrayBuffer();
    if (attempt >= 6) throw new Error(`noise map: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    const wait = res.status === 429 ? 60_000 * attempt : 5_000 * attempt;
    console.warn(`noise map: HTTP ${res.status}, retrying in ${wait / 1000} s`);
    await new Promise((r) => setTimeout(r, wait));
  }
}

for (const name of AREAS) {
  const path = join(ROOT, "data/snapshots", `${name}.graph.json.gz`);
  if (!existsSync(path)) continue;
  const g = loadSnapshot(path);
  const [x0, y0, x1, y1] = g.meta.bbox;
  const corners = [osgb(x0, y0), osgb(x1, y0), osgb(x0, y1), osgb(x1, y1)];
  // Whole 10 m cells, a cell past the edge.
  const e0 = Math.floor(Math.min(...corners.map((c) => c[0])) / 10) * 10 - 10,
    e1 = Math.ceil(Math.max(...corners.map((c) => c[0])) / 10) * 10 + 10,
    n0 = Math.floor(Math.min(...corners.map((c) => c[1])) / 10) * 10 - 10,
    n1 = Math.ceil(Math.max(...corners.map((c) => c[1])) / 10) * 10 + 10;
  const tiff = await fromArrayBuffer(await coverage(e0, n0, e1, n1));
  const img = await tiff.getImage();
  const [ox, oy] = img.getOrigin() as [number, number];
  const [rx, ry] = img.getResolution() as [number, number];
  const w = img.getWidth(),
    h = img.getHeight();
  const nodata = img.getGDALNoData();
  const band = (await img.readRasters({ samples: [0] }))[0] as ArrayLike<number>;
  const at = (e: number, n: number): number | null => {
    const i = Math.floor((e - ox) / rx),
      j = Math.floor((n - oy) / ry);
    if (i < 0 || j < 0 || i >= w || j >= h) return null;
    const v = band[j * w + i]!;
    // Below the mapped range (Defra maps from 55 dB) or no data: quiet, or not known; either way not loud.
    return v === nodata || !(v > 0) || v > 150 ? null : v;
  };
  const edges: Record<string, number> = {};
  for (const e of g.edges) {
    if (!OUTDOOR.has(e.kind) || !e.osmWayId) continue;
    // Sample every 5 m along the edge; the energy average of what's mapped, over every sample, unmapped counted as 50 dB.
    const pts: [number, number][] = [];
    for (let k = 0; k < e.geometry.length - 1; k++) {
      const a = osgb(...e.geometry[k]!),
        b = osgb(...e.geometry[k + 1]!);
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5));
      for (let s = 0; s < n; s++) pts.push([a[0] + ((b[0] - a[0]) * s) / n, a[1] + ((b[1] - a[1]) * s) / n]);
    }
    const vals = pts.map(([x, y]) => at(x, y));
    if (!vals.some((v) => v !== null)) continue;
    const energy = vals.reduce<number>((t, v) => t + 10 ** ((v ?? 50) / 10), 0) / vals.length;
    const db = Math.round(10 * Math.log10(energy));
    if (db >= 55) edges[`${e.osmWayId}:${e.from}:${e.to}`] = db;
  }
  writeFileSync(join(ROOT, "data/places", `${name}.noise.json`), JSON.stringify({ area: name, source: "Defra strategic noise mapping, Road Noise LAeq,16h, England Round 4", licence: "Open Government Licence v3.0 (Defra)", metric: "LAeq,16h dB, 4 m above ground", builtAt: new Date().toISOString().slice(0, 10), edges }));
  const loud = Object.values(edges).filter((d) => d >= 65).length;
  console.log(`${name}: ${Object.keys(edges).length} edges with road noise, ${loud} at 65 dB or more`);
}
