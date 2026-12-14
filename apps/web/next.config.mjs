import { readFileSync } from "node:fs";

const MAPLIBRE = JSON.parse(readFileSync(new URL("./node_modules/maplibre-gl/package.json", import.meta.url), "utf8")).version;

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Static export: the router runs on the device (offline-capable), so no server is needed.
  output: "export",
  // ARTIFACT=1 builds with relative asset paths so the export can be served from any folder (the private preview page).
  ...(process.env.ARTIFACT ? { assetPrefix: "." } : {}),
  images: { unoptimized: true },
  // The layout preloads MapLibre's files by this version (SPEED-24).
  env: { MAPLIBRE_VERSION: MAPLIBRE },
  transpilePackages: ["@causeway/graph", "@causeway/profile", "@causeway/router", "@causeway/live"],
  webpack(config, { isServer }) {
    // Workspace packages are TypeScript written with NodeNext-style ".js" import specifiers.
    config.resolve.extensionAlias = { ".js": [".ts", ".tsx", ".js"] };
    // MapLibre in the browser loads from the same files as its worker (public/maplibre/, copied by scripts/copy-graphs.mjs),
    // so its shared code downloads once instead of once bundled and once for the worker (SPEED-24). The address is taken
    // from the page's base, as the worker's is (lib/basemap.ts), so it also works from a subfolder (ARTIFACT=1).
    if (!isServer) {
      config.externals = [...[config.externals ?? []].flat(), { "maplibre-gl": `promise import(new URL("maplibre/${MAPLIBRE}/maplibre-gl.mjs", document.baseURI).href)` }];
    }
    return config;
  },
};
export default nextConfig;
