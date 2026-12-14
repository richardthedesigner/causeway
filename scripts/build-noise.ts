/**
 * Defra's strategic noise maps, England Round 4 (OGL v3; DATA-42, survey §4.5): road
 * traffic noise as LAeq,16h (07:00 to 23:00) on a 10 m grid, 4 m above the ground.
 * Each outdoor walking edge of the English areas gets the energy average of the grid
 * along it. The app sets it on the graph when the city loads and offers "Quieter
 * streets" when a route spends a while beside loud traffic (apps/web/src/lib/noise.ts).
 *   pnpm build:noise
 * Writes data/places/<area>.noise.json, keyed "<osm way>:<from node>:<to node>" like the
 * council footways, so it follows a graph rebuild.
 *
 * Scotland (DATA-50): the Scottish Government's Round 4 maps, road (all sources) LAeq,16h,
 * from SEPA's ArcGIS image services. The service is found by name in SEPA's Noise folder,
 * and read with exportImage on the same 10 m British National Grid as England's.
 */
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import proj4 from "proj4";
import { fromArrayBuffer } from "geotiff";
import { loadSnapshot } from "@causeway/graph/node";

const ROOT = join(import.meta.dirname, "..");
const WCS = "https://environment.data.gov.uk/spatialdata/road-noise-all-metrics-england-round-4/wcs";
const COVERAGE = "562c9d56-7c2d-4d42-83bb-578d6e97a517__Road_Noise_LAeq16hr_England_Round_4_All";
const SEPA = "https://map.sepa.org.uk/server/rest/services";
type Country = "england" | "scotland";
const AREAS: [string, Country][] = [
  ["newcastle-gateshead", "england"],
  ["london-jubilee", "england"],
  ["edinburgh-central", "scotland"],
];
const SOURCES: Record<Country, { source: string; licence: string }> = {
  england: { source: "Defra strategic noise mapping, Road Noise LAeq,16h, England Round 4", licence: "Open Government Licence v3.0 (Defra)" },
  scotland: {
    source: "Noise Mapping Scotland, Round 4, Road (all road sources) LAeq,16h",
    licence: "Open Government Licence v3.0. © Scottish Government, contains Ordnance Survey data © Crown copyright and database right 2024",
  },
};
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

/** A grid of dB values on 10 m cells, north-up, with its top-left corner. */
interface Grid {
  ox: number;
  oy: number;
  rx: number;
  ry: number;
  w: number;
  h: number;
  nodata: number | null;
  band: ArrayLike<number>;
}

async function englandGrid(e0: number, n0: number, e1: number, n1: number): Promise<Grid> {
  const img = await (await fromArrayBuffer(await coverage(e0, n0, e1, n1))).getImage();
  const [ox, oy] = img.getOrigin() as [number, number];
  const [rx, ry] = img.getResolution() as [number, number];
  return { ox, oy, rx, ry, w: img.getWidth(), h: img.getHeight(), nodata: img.getGDALNoData(), band: (await img.readRasters({ samples: [0] }))[0] as ArrayLike<number> };
}

/** SEPA's road LAeq,16h image service, found by name so a renamed service fails loudly with the list. */
async function sepaService(): Promise<string> {
  const res = await fetch(`${SEPA}/Noise?f=json`, { headers: UA });
  if (!res.ok) throw new Error(`SEPA noise services: HTTP ${res.status}`);
  const { services = [] } = (await res.json()) as { services?: { name: string; type: string }[] };
  const pick = services.find((x) => x.type === "ImageServer" && /road/i.test(x.name) && /laeq.?16/i.test(x.name) && /all/i.test(x.name));
  if (!pick) throw new Error(`SEPA: no road LAeq,16h image service among ${services.map((x) => `${x.name} (${x.type})`).join(", ")}`);
  return `${SEPA}/${pick.name}/ImageServer`;
}

async function scotlandGrid(e0: number, n0: number, e1: number, n1: number): Promise<Grid> {
  const svc = await sepaService();
  const w = (e1 - e0) / 10,
    h = (n1 - n0) / 10;
  const url = `${svc}/exportImage?bbox=${e0},${n0},${e1},${n1}&bboxSR=27700&imageSR=27700&size=${w},${h}&format=tiff&pixelType=F32&interpolation=RSP_NearestNeighbor&f=image`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { headers: UA });
    if (res.ok && (res.headers.get("content-type") ?? "").includes("tiff")) {
      const img = await (await fromArrayBuffer(await res.arrayBuffer())).getImage();
      // The grid is the box asked for, whatever the file's own tags say.
      return { ox: e0, oy: n1, rx: 10, ry: -10, w: img.getWidth(), h: img.getHeight(), nodata: img.getGDALNoData(), band: (await img.readRasters({ samples: [0] }))[0] as ArrayLike<number> };
    }
    if (attempt >= 4) throw new Error(`SEPA noise map: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
    await new Promise((r) => setTimeout(r, 10_000 * attempt));
  }
}

for (const [name, country] of AREAS) {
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
  let grid: Grid;
  try {
    grid = await (country === "england" ? englandGrid : scotlandGrid)(e0, n0, e1, n1);
  } catch (err) {
    // One country's service down leaves the other's files to build; the area keeps last week's file.
    console.warn(`${name}: ${(err as Error).message}`);
    process.exitCode = 1;
    continue;
  }
  const { ox, oy, rx, ry, w, h, nodata, band } = grid;
  const at = (e: number, n: number): number | null => {
    const i = Math.floor((e - ox) / rx),
      j = Math.floor((n - oy) / ry);
    if (i < 0 || j < 0 || i >= w || j >= h) return null;
    const v = band[j * w + i]!;
    // Below the mapped range (maps start at 55 dB or so) or no data: quiet, or not known; either way not loud.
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
  writeFileSync(join(ROOT, "data/places", `${name}.noise.json`), JSON.stringify({ area: name, ...SOURCES[country], metric: "LAeq,16h dB, 4 m above ground", builtAt: new Date().toISOString().slice(0, 10), edges }));
  const loud = Object.values(edges).filter((d) => d >= 65).length;
  console.log(`${name}: ${Object.keys(edges).length} edges with road noise, ${loud} at 65 dB or more`);
}
