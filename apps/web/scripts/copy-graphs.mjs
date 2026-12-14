// Copy the city graphs (and London's rail network), base maps and search indexes into public/ for the app.
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { orderAddresses, packGraph, packPlaces } from "../../../packages/graph/src/pack.ts";
mkdirSync("public/graph", { recursive: true });
// The app downloads each graph packed: its repeated provenance kept once (SPEED-06, D-102). The snapshots stay as they are.
for (const n of ["edinburgh-central", "newcastle-gateshead", "london-jubilee"]) {
  const g = JSON.parse(gunzipSync(readFileSync(`../../data/snapshots/${n}.graph.json.gz`)).toString("utf8"));
  writeFileSync(`public/graph/${n}.graph.pack.json.gz`, gzipSync(JSON.stringify(packGraph(g)), { level: 9 }));
}
copyFileSync("../../data/transit/london/network.json", "public/graph/london-network.json");
// TfL crowding for Tube legs (DATA-40).
if (existsSync("../../data/transit/london/crowding.json")) copyFileSync("../../data/transit/london/crowding.json", "public/graph/london-crowding.json");
mkdirSync("public/basemap", { recursive: true });
mkdirSync("public/fonts", { recursive: true });
for (const n of ["edinburgh-central", "newcastle-gateshead", "london-jubilee"]) copyFileSync(`../../data/basemap/${n}.pmtiles`, `public/basemap/${n}.pmtiles`);
copyFileSync("../../data/basemap/fonts/glyphs.json", "public/fonts/glyphs.json");
mkdirSync("public/places", { recursive: true });
// The search index downloads packed too, its coordinates as short steps (SPEED-05, D-103). data/places stays as it is.
for (const n of ["edinburgh-central", "newcastle-gateshead", "london-jubilee"]) {
  const index = JSON.parse(gunzipSync(readFileSync(`../../data/places/${n}.json.gz`)).toString("utf8"));
  // Addresses by street compress better (SPEED-22, D-104).
  index.addresses = orderAddresses(index.addresses);
  writeFileSync(`public/places/${n}.pack.json.gz`, gzipSync(JSON.stringify(packPlaces(index)), { level: 9 }));
}
mkdirSync("public/live", { recursive: true });
for (const n of ["edinburgh-central", "newcastle-gateshead", "london-jubilee"]) copyFileSync(`../../data/live/${n}.works.json`, `public/live/${n}.works.json`);
for (const n of ["edinburgh-central", "newcastle-gateshead", "london-jubilee"]) copyFileSync(`../../data/transit/${n}/bus.json`, `public/graph/${n}-bus.json`);
copyFileSync("../../data/council/edinburgh-central.footways.json", "public/graph/edinburgh-central-footways.json");
for (const n of ["newcastle-gateshead", "london-jubilee"]) copyFileSync(`../../data/live/${n}.flood-areas.json`, `public/live/${n}.flood-areas.json`);
for (const n of ["edinburgh-central", "newcastle-gateshead", "london-jubilee"]) {
  copyFileSync(`../../data/places/${n}.greenspace.json`, `public/places/${n}.greenspace.json`);
  copyFileSync(`../../data/places/${n}.osm-notes.json`, `public/places/${n}.osm-notes.json`);
  copyFileSync(`../../data/places/${n}.toiletmap.json`, `public/places/${n}.toiletmap.json`);
  // OpenBenches (DATA-37) arrives with the weekly refresh; until then the app uses OSM's benches alone.
  // Road noise: Defra for England (DATA-42), the Scottish Government's maps for Edinburgh (DATA-50).
  // Until the weekly refresh has built it, an empty layer: no quieter option, and no missing file.
  if (existsSync(`../../data/places/${n}.noise.json`)) copyFileSync(`../../data/places/${n}.noise.json`, `public/places/${n}.noise.json`);
  else writeFileSync(`public/places/${n}.noise.json`, JSON.stringify({ area: n, source: "none yet", licence: "", metric: "", builtAt: "", edges: {} }));
  // The GLA's Cool Spaces (DATA-45), London only.
  if (existsSync(`../../data/places/${n}.cool-spaces.json`)) copyFileSync(`../../data/places/${n}.cool-spaces.json`, `public/places/${n}.cool-spaces.json`);
  // TfL taxi ranks (DATA-43), London only.
  if (existsSync(`../../data/places/${n}.taxi-ranks.json`)) copyFileSync(`../../data/places/${n}.taxi-ranks.json`, `public/places/${n}.taxi-ranks.json`);
  if (existsSync(`../../data/places/${n}.openbenches.json`)) copyFileSync(`../../data/places/${n}.openbenches.json`, `public/places/${n}.openbenches.json`);
}
// MapLibre 6 runs its worker as a separate module file. Each version gets its own folder, so a cached old copy is never mixed with new code.
const mlDir = "node_modules/maplibre-gl";
const mlVersion = JSON.parse(readFileSync(`${mlDir}/package.json`, "utf8")).version;
mkdirSync(`public/maplibre/${mlVersion}`, { recursive: true });
for (const f of ["maplibre-gl.mjs", "maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) copyFileSync(`${mlDir}/dist/${f}`, `public/maplibre/${mlVersion}/${f}`);
// Byte sizes of every city file, so "Keep this city offline" can say how much it downloads before it starts (WIN-07, D-113).
{
  const { readdirSync, statSync } = await import("node:fs");
  const sizes = {};
  for (const dir of ["graph", "places", "basemap", "fonts", "live", "stone"]) {
    if (!existsSync(`public/${dir}`)) continue;
    for (const f of readdirSync(`public/${dir}`)) {
      const s = statSync(`public/${dir}/${f}`);
      if (s.isFile()) sizes[`${dir}/${f}`] = s.size;
    }
  }
  writeFileSync("public/data-sizes.json", JSON.stringify(sizes));
}
