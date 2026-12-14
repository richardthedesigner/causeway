import type { Metadata, Viewport } from "next";
import "./globals.css";
import { earlyFetchScript } from "@/lib/early-fetch";
import { INSTALL_SCRIPT } from "@/lib/install-script";

export const metadata: Metadata = {
  title: "Causewayside",
  description: "Routes you can actually complete, worked out for how you get around.",
  applicationName: "Causewayside",
  // Home screen on iPhone and iPad (WIN-07): the app's own name, and no Safari bars once added.
  appleWebApp: { capable: true, title: "Causewayside", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#e8ebe5" },
    { media: "(prefers-color-scheme: dark)", color: "#141816" },
  ],
};

const designScript = `(function(){var on=${JSON.stringify(process.env.NEXT_PUBLIC_DESIGN_V3 ?? "")}==="1";try{var q=new URLSearchParams(location.search).get("v3");if(q!==null){on=on||q!=="0";try{localStorage.setItem("cw-design-v3",q!=="0"?"1":"0")}catch(e){}}else on=on||localStorage.getItem("cw-design-v3")==="1"}catch(e){}if(on)document.documentElement.dataset.design="v3"})()`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB" suppressHydrationWarning>
      <head>
        {/* SPEED-13: start the city's routing files downloading now, before the bundles load and hydrate. */}
        {process.env.NEXT_PUBLIC_GRAPH_B64 ? null : <script dangerouslySetInnerHTML={{ __html: earlyFetchScript() }} />}
        {/* SPEED-24: MapLibre loads from public/maplibre/ (next.config.mjs), found only once the page's code runs. Start it now. */}
        <link rel="modulepreload" href={`maplibre/${process.env.MAPLIBRE_VERSION}/maplibre-gl.mjs`} />
        <link rel="modulepreload" href={`maplibre/${process.env.MAPLIBRE_VERSION}/maplibre-gl-shared.mjs`} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="manifest" href="/manifest.webmanifest" />
        <link rel="icon" href="/favicon.ico" sizes="48x48" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" sizes="any" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        {/* CORS, so the service worker can keep the type for offline (WIN-07); an opaque copy can't be checked and costs far more quota. */}
        <link rel="stylesheet" crossOrigin="anonymous" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Atkinson+Hyperlegible+Mono:wght@400;600&display=swap" />
      </head>
      <body>
        {/* Design v3 (FEAT-81): mark <html> before first paint, so every screen takes the v3 tokens with no flash.
            The same rules as lib/design-flag.ts, which the components read after they mount. */}
        <script dangerouslySetInnerHTML={{ __html: designScript }} />
        {children}
        {/* WIN-07: keep the browser's install event, so the app offers Install where it fits (lib/install.ts). */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_SCRIPT }} />
        {/* Offline support where the host allows service workers (not inside embedded previews). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `if ("serviceWorker" in navigator && window.top === window.self && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function(){});`,
          }}
        />
      </body>
    </html>
  );
}
