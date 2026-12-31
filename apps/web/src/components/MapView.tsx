"use client";
import * as maplibregl from "maplibre-gl";
import type { GeoJSONSource, Map as MLMap } from "maplibre-gl";
import type * as GeoJSON from "geojson";
import { pinGaps } from "@/lib/pin-gaps";
import { useEffect, useRef, useState } from "react";
import { basemapLayers, fillBasemap, GLYPHS, loadBasemap, registerProtocols } from "@/lib/basemap";
import type { DistanceUnit } from "@causeway/profile";
import type { Place, PlannedRoute } from "@/lib/plan-types";
import { type Follow, followFrame, settleBearing, zoomFor } from "@/lib/nav-camera";
import { onLightBand } from "@/lib/band-focus";
import { attachRouteTags } from "./v3/route-tags";

interface Props {
  network: { coords: [number, number][]; bin: number }[] | null;
  routes: PlannedRoute[];
  selectedId: string | null;
  from: Place | null;
  to: Place | null;
  /** A proposed destination awaiting confirmation. */
  pin: Place | null;
  showSlopes: boolean;
  entrances: { lon: number; lat: number; ok: "yes" | "no" | "unknown" }[];
  /** Accessible toilets along the chosen route. */
  toilets?: { lon: number; lat: number; public: boolean }[];
  onMapClick: (lon: number, lat: number) => void;
  /** Live (or preview) position while navigating; the map follows it. */
  me?: { lon: number; lat: number; accuracyM: number; follow?: Follow } | null;
  /** City basemap (Protomaps extract) and the bundled glyphs it labels with. */
  basemap?: { url: string; key: string; glyphs: string; center: [number, number] } | null;
  /** What's in the way when nothing fits, marked in red. */
  blockers?: { lon: number; lat: number; lines?: [number, number][][] }[];
  /** A route on offer but not chosen (as close as you can get), drawn faint. */
  /** The way ends at a door, so the pin past it isn't a gap. */
  reached?: boolean;
  preview?: Pick<PlannedRoute, "coords" | "bands" | "rides" | "streetBands"> | null;
  /** Centre here (the locate button); `n` changes to re-centre on the same spot. */
  focus?: { lon: number; lat: number; n: number } | null;
  /** The high-contrast map (SMALL-05): plain ground, edged roads, a wider route with an ink edge. */
  highContrast?: boolean;
  /** Saved places (FEAT-04) drawn as labelled buttons (SMALL-13): reachable by keyboard and screen reader, unlike a canvas layer. */
  saved?: { id: string; label: string; lon: number; lat: number }[];
  onSavedPick?: (id: string) => void;
  /** Community reports (FEAT-35) shown as buttons, like saved places: reachable by keyboard and screen reader. */
  community?: { id: string; label: string; polarity: "good" | "bad"; level: string; lon: number; lat: number }[];
  onCommunityPick?: (id: string) => void;
  /** A new report's pin while it's being placed: drag it, tap the map, or move it with the arrow keys. */
  draft?: { lon: number; lat: number } | null;
  onDraftMove?: (lon: number, lat: number) => void;
  /** Design v3 (FEAT-83): the device's distance unit, for the tags on the route line. */
  unit?: DistanceUnit;
}

const css = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const fc = (features: GeoJSON.Feature[]): GeoJSON.FeatureCollection => ({ type: "FeatureCollection", features });
const line = (coords: [number, number][], props: Record<string, unknown> = {}): GeoJSON.Feature => ({
  type: "Feature",
  properties: props,
  geometry: { type: "LineString", coordinates: coords },
});
const point = (p: { lon: number; lat: number }, props: Record<string, unknown> = {}): GeoJSON.Feature => ({
  type: "Feature",
  properties: props,
  geometry: { type: "Point", coordinates: [p.lon, p.lat] },
});

/**
 * Our own footway graph and routes, drawn over a Protomaps base map (D-024).
 * Colours come from the page's CSS tokens and follow theme changes live.
 * The high-contrast map (SMALL-05) swaps the base map palette and widens the route.
 */
export function MapView({ network, routes, selectedId, from, to, pin, showSlopes, entrances, onMapClick, me, basemap, toilets = [], blockers = [], preview = null, reached = false, focus = null, highContrast = false, saved = [], onSavedPick, community = [], onCommunityPick, draft = null, onDraftMove, unit = "kmh" }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<MLMap | null>(null);
  const ready = useRef(false);
  const following = useRef(false);
  /**
   * Draw our layers from the latest props; called again once the map loads and on a theme change. The city's
   * network is drawn on its own: it is large, and sending it to MapLibre again on every route took seconds on a
   * slow phone (SPEED-10).
   */
  const drawNetwork = useRef<() => void>(() => undefined);
  /** The network last handed to MapLibre. */
  const sentNetwork = useRef<unknown>(undefined);
  const drawRoutes = useRef<() => void>(() => undefined);
  const redraw = useRef(() => {
    drawNetwork.current();
    drawRoutes.current();
  });
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const savedPickRef = useRef(onSavedPick);
  savedPickRef.current = onSavedPick;
  const communityPickRef = useRef(onCommunityPick);
  communityPickRef.current = onCommunityPick;
  const draftMoveRef = useRef(onDraftMove);
  draftMoveRef.current = onDraftMove;
  const draftMarker = useRef<maplibregl.Marker | null>(null);
  // SMALL-20: true while nothing else has framed the map, so saved places may.
  const homeRef = useRef(true);
  homeRef.current = !routes.length && !to && !pin && !me && !focus;
  const fitSaved = useRef<(instant?: boolean) => void>(() => {});

  useEffect(() => {
    if (!el.current || map.current) return;
    registerProtocols(basemap?.glyphs ?? "fonts/glyphs.json");
    const m = new maplibregl.Map({
      container: el.current,
      style: { version: 8, glyphs: GLYPHS, sources: {}, layers: [{ id: "ground", type: "background", paint: { "background-color": css("--ground") } }] },
      center: [-3.1885, 55.9455],
      zoom: 14,
      attributionControl: false,
      dragRotate: true,
      pitchWithRotate: false,
    });
    map.current = m;
    // `data-map-idle` while nothing is moving or loading, so the screenshot test can wait for a settled map (STAB-30).
    m.on("idle", () => (m.getContainer().dataset.mapIdle = ""));
    for (const e of ["movestart", "dataloading"] as const) m.on(e, () => delete m.getContainer().dataset.mapIdle);
    m.on("load", () => {
      const empty = fc([]);
      for (const id of ["network", "route-alt", "band-lit", "route", "bands", "unknown", "rides", "ride-labels", "toilets", "gap", "markers", "entrances", "blockers", "blocked-way", "me"]) m.addSource(id, { type: "geojson", data: empty });
      m.addLayer({ id: "network", type: "line", source: "network", paint: { "line-color": css("--muted"), "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.8, 17, 3.5], "line-opacity": 0.9 }, layout: { "line-cap": "round" } });
      m.addLayer({ id: "network-steps", type: "line", source: "network", filter: ["==", ["get", "bin"], 5], paint: { "line-color": css("--muted"), "line-width": ["interpolate", ["linear"], ["zoom"], 12, 1.5, 17, 6], "line-dasharray": [0.25, 0.5], "line-opacity": 0.8 } });
      m.addLayer({ id: "route-alt", type: "line", source: "route-alt", paint: { "line-color": css("--route-alt"), "line-width": 7 }, layout: { "line-cap": "round", "line-join": "round" } });
      // FEAT-74: the stretch of a band focused in the list, lit by a wide soft halo under the line.
      m.addLayer({ id: "band-lit", type: "line", source: "band-lit", paint: { "line-color": css("--focus"), "line-width": 28, "line-opacity": 0.35, "line-blur": 3 }, layout: { "line-cap": "round", "line-join": "round" } });
      m.addLayer({ id: "route-casing", type: "line", source: "route", paint: { "line-color": css("--surface"), "line-width": 12 }, layout: { "line-cap": "round", "line-join": "round" } });
      // The chosen route coloured by slope, the same bands as the route strip. Not-known ground is dashed, steps dotted.
      m.addLayer({ id: "route", type: "line", source: "bands", filter: ["!", ["in", ["get", "bin"], ["literal", [-1, 5]]]], paint: { "line-color": ["get", "c"], "line-width": 7 }, layout: { "line-cap": "round", "line-join": "round" } });
      m.addLayer({ id: "route-unknown", type: "line", source: "bands", filter: ["==", ["get", "bin"], -1], paint: { "line-color": css("--unknown"), "line-width": 7, "line-dasharray": [0.6, 0.8] } });
      // Design v3 (FEAT-97): unmeasured ground is hatched, as the bar draws it. Hidden outside v3.
      m.addLayer({ id: "route-unknown-hatch", type: "line", source: "bands", filter: ["==", ["get", "bin"], -1], paint: { "line-color": css("--surface"), "line-width": 7, "line-dasharray": [0.35, 0.55] }, layout: { visibility: "none" } });
      m.addLayer({ id: "route-steps", type: "line", source: "bands", filter: ["==", ["get", "bin"], 5], paint: { "line-color": css("--stop"), "line-width": 7, "line-dasharray": [0.3, 0.5] } });
      // Unknown stretches: same colour, broken line, so it reads without colour.
      m.addLayer({ id: "unknown", type: "line", source: "unknown", paint: { "line-color": css("--surface"), "line-width": 3, "line-dasharray": [1, 1.5] } });
      m.addLayer({ id: "unknown-hatch", type: "line", source: "unknown", paint: { "line-color": css("--surface"), "line-width": 7, "line-dasharray": [0.35, 0.55] }, layout: { visibility: "none" } });
      // Rides: a dotted line over the route (you're carried, not walking), with the route number where you board.
      m.addLayer({ id: "ride-casing", type: "line", source: "rides", paint: { "line-color": css("--surface"), "line-width": 9 }, layout: { "line-cap": "round", "line-join": "round" } });
      m.addLayer({ id: "ride", type: "line", source: "rides", paint: { "line-color": css("--route"), "line-width": 5, "line-dasharray": [0.1, 1.8] }, layout: { "line-cap": "round", "line-join": "round" } });
      m.addLayer({
        id: "ride-labels",
        type: "symbol",
        source: "ride-labels",
        layout: { "text-field": ["get", "label"], "text-font": ["Noto Sans Medium"], "text-size": 14, "text-offset": [0, -1.4], "text-allow-overlap": true },
        paint: { "text-color": css("--surface"), "text-halo-color": css("--route"), "text-halo-width": 6 },
      });
      // Accessible toilets near the route: a labelled dot, so it reads without colour.
      m.addLayer({
        id: "toilets",
        type: "symbol",
        source: "toilets",
        layout: { "text-field": "WC", "text-font": ["Noto Sans Medium"], "text-size": 11, "text-allow-overlap": true },
        paint: { "text-color": css("--surface"), "text-halo-color": css("--ink"), "text-halo-width": 5 },
      });
      m.addLayer({ id: "entrances", type: "circle", source: "entrances", paint: { "circle-radius": 7, "circle-color": ["get", "c"], "circle-stroke-color": css("--surface"), "circle-stroke-width": 2 } });
      // Design v3 draws the stretch that stops you, not a dot in the middle of it (FEAT-120).
      m.addLayer({ id: "blocked-way-casing", type: "line", source: "blocked-way", paint: { "line-color": css("--surface"), "line-width": 13 }, layout: { "line-cap": "round", "line-join": "round", visibility: "none" } });
      m.addLayer({ id: "blocked-way", type: "line", source: "blocked-way", paint: { "line-color": css("--stop"), "line-width": 8 }, layout: { "line-cap": "round", "line-join": "round", visibility: "none" } });
      m.addLayer({ id: "blockers", type: "circle", source: "blockers", paint: { "circle-radius": 11, "circle-color": css("--stop"), "circle-stroke-color": css("--surface"), "circle-stroke-width": 3 } });
      // Design v3: from either end of the way to its pin, when they're apart. Dots, as it's no part of the route.
      m.addLayer({ id: "gap", type: "line", source: "gap", paint: { "line-color": css("--ink"), "line-width": 5, "line-dasharray": [0.01, 2] }, layout: { "line-cap": "round" } });
      m.addLayer({ id: "markers", type: "circle", source: "markers", paint: { "circle-radius": ["match", ["get", "end"], 1, 11, 2, 10, 8], "circle-color": ["match", ["get", "end"], 1, css("--stop"), 2, css("--surface"), css("--ink")], "circle-stroke-color": ["match", ["get", "end"], 2, css("--accent"), css("--surface")], "circle-stroke-width": ["match", ["get", "end"], 2, 4, 3] } });
      // Location: accuracy halo (metres to pixels at this latitude) and a dot.
      m.addLayer({ id: "me-halo", type: "circle", source: "me", paint: { "circle-color": css("--accent"), "circle-opacity": 0.15, "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 10, ["/", ["get", "acc"], 150], 20, ["*", ["get", "acc"], 6.6]] } });
      m.addLayer({ id: "me", type: "circle", source: "me", paint: { "circle-radius": 9, "circle-color": css("--accent"), "circle-stroke-color": css("--surface"), "circle-stroke-width": 3 } });
      ready.current = true;
      setMapReady(true);
      redraw.current();
    });
    m.on("click", (e) => clickRef.current(e.lngLat.lng, e.lngLat.lat));
    return () => {
      m.remove();
      map.current = null;
      sentNetwork.current = undefined;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const draw = () => {
      if (!ready.current) return;
      const neutral = css("--muted");
      const ramp = ["--g0", "--g1", "--g2", "--g3", "--g4"].map(css);
      // Colour by a style rule on each line's slope band, so a theme or slopes change restyles without resending the lines.
      m.setPaintProperty("network", "line-color", showSlopes ? ["match", ["get", "bin"], 0, ramp[0]!, 1, ramp[1]!, 2, ramp[2]!, 3, ramp[3]!, 4, ramp[4]!, -1, css("--unknown"), neutral] : neutral);
      // The lines go to MapLibre once per network, so a theme or slopes change doesn't send them again (SPEED-32,
      // D-137). Copying all 34,500 at once froze a slow phone for about a second, so they go in pieces of 4,000, one
      // task each (SPEED-34, D-141).
      if (sentNetwork.current !== network) {
        sentNetwork.current = network;
        const src = m.getSource("network") as GeoJSONSource;
        const all = network ?? [];
        src.setData(fc([]));
        let i = 0;
        const feed = () => {
          if (sentNetwork.current !== network || map.current !== m) return;
          const add = [];
          for (const end = Math.min(i + 4000, all.length); i < end; i++) add.push({ ...line(all[i]!.coords, { bin: all[i]!.bin }), id: i });
          void src.updateData({ add });
          if (i < all.length) setTimeout(feed, 0);
        };
        feed();
      }
      // Design v3 (FEAT-83): the footway network steps back further, so the route and its tags lead.
      m.setPaintProperty("network", "line-opacity", showSlopes ? 0.9 : highContrast ? 0.5 : document.documentElement.dataset.design === "v3" ? 0.1 : 0.22);
    };
    draw();
    drawNetwork.current = draw;
  }, [network, showSlopes, highContrast]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const draw = () => {
      if (!ready.current) return;
      const ramp = ["--g0", "--g1", "--g2", "--g3", "--g4"].map(css);
      const sel = routes.find((r) => r.id === selectedId) ?? routes[0];
      (m.getSource("route") as GeoJSONSource).setData(fc(sel ? [line(sel.coords)] : preview ? [line(preview.coords)] : []));
      const bandColour = (bin: number) => (bin >= 0 && bin < 5 ? ramp[bin]! : bin === 6 ? css("--accent") : css("--unknown"));
      (m.getSource("bands") as GeoJSONSource).setData(fc((sel ?? preview)?.bands.map((b) => line(b.coords, { bin: b.bin, c: bandColour(b.bin) })) ?? []));
      (m.getSource("route-alt") as GeoJSONSource).setData(fc(routes.filter((r) => r !== sel).map((r) => line(r.coords))));
      (m.getSource("blockers") as GeoJSONSource).setData(fc(blockers.map((b) => point(b, { line: b.lines ? 1 : 0 }))));
      (m.getSource("blocked-way") as GeoJSONSource).setData(fc(blockers.flatMap((b) => (b.lines ?? []).map((l) => line(l)))));
      (m.getSource("unknown") as GeoJSONSource).setData(fc(sel ? sel.unknownCoords.map((c) => line(c)) : []));
      (m.getSource("toilets") as GeoJSONSource).setData(fc(toilets.map((t) => point(t))));
      (m.getSource("rides") as GeoJSONSource).setData(fc((sel ?? preview)?.rides.map((r) => line(r.coords)) ?? []));
      (m.getSource("ride-labels") as GeoJSONSource).setData(fc((sel ?? preview)?.rides.map((r) => point({ lon: r.coords[0]![0], lat: r.coords[0]![1] }, { label: r.label })) ?? []));
      const gaps = document.documentElement.dataset.design === "v3" ? pinGaps((sel ?? preview)?.coords, from, to, reached) : null;
      (m.getSource("gap") as GeoJSONSource).setData(fc([gaps?.start, gaps?.end].flatMap((g) => (g ? [line(g.line)] : []))));
      (m.getSource("markers") as GeoJSONSource).setData(fc([...(from ? [point(from, { end: 0 })] : []), ...(to ? [point(to, { end: 1 })] : []), ...(pin ? [point(pin, { end: 2 })] : [])]));
      const ec = { yes: css("--ok"), unknown: css("--unknown"), no: css("--stop") };
      (m.getSource("entrances") as GeoJSONSource).setData(fc(entrances.map((e) => point(e, { c: ec[e.ok] }))));
    };
    draw();
    drawRoutes.current = draw;
  }, [routes, selectedId, from, to, pin, entrances, toilets, blockers, preview, highContrast, reached]);

  const [mapReady, setMapReady] = useState(false);
  const dark = useDark();

  // Saved places (SMALL-13): real buttons, so Tab reaches them and a screen reader reads "Home, saved place".
  // The label is always shown and edged in ink on the surface colour, so it reads in light, dark and high contrast without colour.
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady) return;
    const markers = saved.map((s) => {
      const b = document.createElement("button");
      b.type = "button";
      b.id = `saved-marker-${s.id}`;
      b.setAttribute("aria-label", `${s.label}, saved place`);
      b.setAttribute("aria-haspopup", "dialog");
      b.className = "saved-marker";
      const pill = document.createElement("span");
      pill.className = "saved-marker-pill";
      pill.setAttribute("aria-hidden", "true");
      pill.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 2.5l2.9 6.2 6.6.7-4.9 4.5 1.4 6.6L12 17.2 6 20.5l1.4-6.6L2.5 9.4l6.6-.7z"/></svg>';
      const text = document.createElement("span");
      text.className = "saved-marker-text";
      text.textContent = s.label;
      pill.append(text);
      const stem = document.createElement("span");
      stem.className = "saved-marker-stem";
      stem.setAttribute("aria-hidden", "true");
      b.append(pill, stem);
      // A tap on a marker is not a tap on the map: no pin is dropped.
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        savedPickRef.current?.(s.id);
      });
      return new maplibregl.Marker({ element: b, anchor: "bottom" }).setLngLat([s.lon, s.lat]).addTo(m);
    });
    // SMALL-20: on a phone the half-open sheet covers the lower half, so a marker under it can't be tapped.
    // Bring them all above it. Zoom out at most two steps, never in, and no animation if motion is reduced.
    fitSaved.current = (instant = false) => {
      if (!saved.length || !homeRef.current || window.innerWidth >= 768) return;
      const room = Math.round(window.innerHeight * 0.52);
      const hidden = saved.some((s) => {
        const p = m.project([s.lon, s.lat]);
        return p.x < 20 || p.x > window.innerWidth - 20 || p.y < 60 || p.y > window.innerHeight - room;
      });
      if (!hidden) return;
      const b = saved.reduce((bb, s) => bb.extend([s.lon, s.lat]), new maplibregl.LngLatBounds([saved[0].lon, saved[0].lat], [saved[0].lon, saved[0].lat]));
      const cam = m.cameraForBounds(b, { padding: { top: 80, bottom: room + 20, left: 40, right: 40 }, maxZoom: m.getZoom() });
      if (cam?.center) m.easeTo({ center: cam.center, zoom: Math.max(cam.zoom ?? m.getZoom(), m.getZoom() - 2), duration: instant || matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
    };
    fitSaved.current();
    return () => markers.forEach((mk) => mk.remove());
  }, [saved, mapReady]);

  // Community reports (FEAT-35): a triangle with "!" for a problem, a circle with a tick for something good, so the shape
  // says it without colour. Unconfirmed ones are drawn dashed. Each is a real button that opens the report.
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady) return;
    const markers = community.map((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.id = `community-marker-${c.id}`;
      b.setAttribute("aria-label", `${c.label}, ${c.polarity === "bad" ? "a problem" : "good for access"}, ${c.level.toLowerCase()}. Community report`);
      b.setAttribute("aria-haspopup", "dialog");
      b.dataset.polarity = c.polarity;
      b.dataset.level = c.level === "Confirmed" ? "confirmed" : "other";
      b.className = "community-marker";
      b.innerHTML =
        c.polarity === "bad"
          ? '<svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><path d="M12 2.5 22.5 21h-21z" fill="var(--stop)" stroke="var(--surface)" stroke-width="2" stroke-linejoin="round"/><path d="M12 9v5" stroke="var(--stop-ink, #fff)" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="17.4" r="1.4" fill="var(--stop-ink, #fff)"/></svg>'
          : '<svg aria-hidden="true" viewBox="0 0 24 24" width="26" height="26"><circle cx="12" cy="12" r="10" fill="var(--ok)" stroke="var(--surface)" stroke-width="2"/><path d="m7.5 12.3 3 3 6-6.3" fill="none" stroke="var(--surface)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        communityPickRef.current?.(c.id);
      });
      return new maplibregl.Marker({ element: b }).setLngLat([c.lon, c.lat]).addTo(m);
    });
    return () => markers.forEach((mk) => mk.remove());
  }, [community, mapReady]);

  // The new report's pin: draggable with a finger or mouse, and with the arrow keys (about 2 m a press, 10 m with Shift).
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady) return;
    if (!draft) {
      draftMarker.current?.remove();
      draftMarker.current = null;
      return;
    }
    if (!draftMarker.current) {
      const b = document.createElement("button");
      b.type = "button";
      b.id = "community-draft-pin";
      b.className = "draft-pin";
      b.setAttribute("aria-label", "Report pin. Drag it, or use the arrow keys to move it");
      b.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 32" width="36" height="48"><path d="M12 31s10-11.6 10-19a10 10 0 0 0-20 0c0 7.4 10 19 10 19z" fill="var(--accent)" stroke="var(--ink)" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="var(--surface)"/></svg>';
      const mk = new maplibregl.Marker({ element: b, anchor: "bottom", draggable: true }).setLngLat([draft.lon, draft.lat]).addTo(m);
      mk.on("dragend", () => {
        const p = mk.getLngLat();
        draftMoveRef.current?.(p.lng, p.lat);
      });
      b.addEventListener("click", (e) => e.stopPropagation());
      b.addEventListener("keydown", (e) => {
        const step = (e.shiftKey ? 10 : 2) / 111_320;
        const p = mk.getLngLat();
        const k = Math.cos((p.lat * Math.PI) / 180);
        const d = { ArrowUp: [0, step], ArrowDown: [0, -step], ArrowLeft: [-step / k, 0], ArrowRight: [step / k, 0] }[e.key];
        if (!d) return;
        e.preventDefault();
        draftMoveRef.current?.(p.lng + d[0]!, p.lat + d[1]!);
      });
      draftMarker.current = mk;
    } else draftMarker.current.setLngLat([draft.lon, draft.lat]);
    // Keep the pin in view as it moves.
    if (!m.getBounds().contains([draft.lon, draft.lat])) m.easeTo({ center: [draft.lon, draft.lat], duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 300 });
  }, [draft, mapReady]);

  // Design v3 (FEAT-83): street names as tags on the route line and the stone on the stretch that decided the verdict.
  // Off the flag, and on the high-contrast map, nothing is attached. Navigating has its own screen, so the tags go then.
  const tagsLayer = useRef<ReturnType<typeof attachRouteTags> | null>(null);
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady || highContrast || document.documentElement.dataset.design !== "v3") return;
    tagsLayer.current = attachRouteTags(m);
    return () => {
      tagsLayer.current?.destroy();
      tagsLayer.current = null;
    };
  }, [mapReady, highContrast]);
  // The page hands over a new list of toilets on every render; redraw only when they change.
  const toiletKey = toilets.map((t) => `${t.lon},${t.lat}`).join(";");
  useEffect(() => {
    const sel = routes.find((r) => r.id === selectedId) ?? routes[0];
    const r = sel ?? preview;
    const bands = r?.streetBands;
    tagsLayer.current?.set(
      r && bands?.length && !me
        ? {
            // The ends and which way it is, never what is on it: late weather or a lift going out redraws the same journey (D-138).
            key: `${r.coords[0]?.join()}:${r.coords[r.coords.length - 1]?.join()}:${r.id}`,
            bands,
            verdict: !sel ? "nope" : sel.summary.verdict === "passable" ? "fits" : sel.summary.verdict === "passable-with-unknowns" ? "unsure" : "nope",
            blocker: blockers[0] ?? null,
            moreBlockers: Math.max(0, blockers.length - 1),
            toilets,
            to: to ? { name: to.name, lon: to.lon, lat: to.lat } : null,
            from,
            unit,
          }
        : null,
    );
  }, [routes, selectedId, preview, blockers, toiletKey, to, from, me, unit, mapReady, highContrast]); // eslint-disable-line react-hooks/exhaustive-deps

  // FEAT-74: a band focused, pressed or pointed at in the list lights its stretch, its tag comes first, and the map
  // brings the stretch into view if it is out of it. A new route puts the light out, unless it still has the stretch: the
  // same route is worked out again when the weather answers, and whoever is on the band hasn't left it (STAB-37).
  const [litIds, setLitIds] = useState<readonly number[] | null>(null);
  useEffect(() => onLightBand(setLitIds), []);
  useEffect(() => {
    const r = routes.find((x) => x.id === selectedId) ?? routes[0] ?? preview;
    setLitIds((ids) => (ids?.length && r?.streetBands?.some((b) => b.edgeIds[0] === ids[0]) ? [...ids] : null)); // a copy, so the tag is found again in the new list
  }, [routes, selectedId, preview]);
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady) return;
    const r = routes.find((x) => x.id === selectedId) ?? routes[0] ?? preview;
    const band = litIds?.length ? r?.streetBands?.find((b) => b.edgeIds[0] === litIds[0]) : undefined;
    const coords = band?.coords ?? [];
    (m.getSource("band-lit") as GeoJSONSource | undefined)?.setData(fc(coords.length > 1 ? [line(coords)] : []));
    tagsLayer.current?.light(band ? r!.streetBands!.indexOf(band) : null);
    if (coords.length < 2) return;
    const wide = window.innerWidth >= 768;
    const pad = wide ? { top: 80, bottom: 60, left: 470, right: 80 } : { top: 80, bottom: Math.round(window.innerHeight * 0.52), left: 48, right: 88 };
    const c = m.getContainer();
    const seen = coords.every(([lon, lat]) => {
      const p = m.project([lon, lat]);
      // A little give: the route was framed to exactly these edges, and its own ends must count as seen.
      const give = 8;
      return p.x >= pad.left - give && p.x <= c.clientWidth - pad.right + give && p.y >= pad.top - give && p.y <= c.clientHeight - pad.bottom + give;
    });
    if (seen) return;
    const b = coords.reduce((bb, x) => bb.extend(x), new maplibregl.LngLatBounds(coords[0], coords[0]));
    // The locate button's easeTo leaves its padding on the map, and fitBounds adds its own on top; clear it first.
    m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    m.fitBounds(b, { padding: pad, maxZoom: 17, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
  }, [litIds, mapReady]); // eslint-disable-line react-hooks/exhaustive-deps

  // Theme change while open: our own layers take their colours from CSS tokens, so read them again.
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady) return;
    m.setPaintProperty("ground", "background-color", highContrast ? (dark ? "#000000" : "#ffffff") : css("--ground"));
    m.setPaintProperty("network-steps", "line-color", css("--muted"));
    m.setPaintProperty("route-alt", "line-color", css("--route-alt"));
    m.setPaintProperty("band-lit", "line-color", css("--focus"));
    m.setPaintProperty("route-casing", "line-color", css(highContrast ? "--ink" : "--surface"));
    m.setPaintProperty("route-casing", "line-width", highContrast ? 15 : 12);
    for (const id of ["route", "route-unknown", "route-steps"]) m.setPaintProperty(id, "line-width", highContrast ? 9 : 7);
    m.setPaintProperty("route-unknown", "line-color", css("--unknown"));
    m.setPaintProperty("route-steps", "line-color", css("--stop"));
    m.setPaintProperty("blockers", "circle-color", css("--stop"));
    m.setPaintProperty("blockers", "circle-stroke-color", css("--surface"));
    m.setPaintProperty("gap", "line-color", css("--ink"));
    m.setPaintProperty("ride-casing", "line-color", css("--surface"));
    m.setPaintProperty("ride", "line-color", css("--route"));
    m.setPaintProperty("ride-labels", "text-color", css("--surface"));
    m.setPaintProperty("toilets", "text-color", css("--surface"));
    m.setPaintProperty("toilets", "text-halo-color", css("--ink"));
    m.setPaintProperty("ride-labels", "text-halo-color", css("--route"));
    m.setPaintProperty("unknown", "line-color", css("--surface"));
    m.setPaintProperty("entrances", "circle-stroke-color", css("--surface"));
    m.setPaintProperty("markers", "circle-color", ["match", ["get", "end"], 1, css("--stop"), 2, css("--surface"), css("--ink")]);
    m.setPaintProperty("markers", "circle-stroke-color", ["match", ["get", "end"], 2, css("--accent"), css("--surface")]);
    m.setPaintProperty("me-halo", "circle-color", css("--accent"));
    m.setPaintProperty("me", "circle-color", css("--accent"));
    m.setPaintProperty("me", "circle-stroke-color", css("--surface"));
    // Design v3, the map (FEAT-97, D-090): the line speaks the bar's language. Measured ground is neutral ink, ground
    // nobody has measured saffron and hatched, what's in the way solid tomato, a ride ink with paper dashes, all on a
    // dark casing. Colour means a verdict and nothing else. The high-contrast map keeps its own edged line.
    if (document.documentElement.dataset.design === "v3" && !highContrast) {
      m.setPaintProperty("route-casing", "line-color", css("--moment-ground"));
      m.setPaintProperty("route-casing", "line-width", 13);
      m.setPaintProperty("route", "line-color", css("--ink"));
      m.setPaintProperty("route-unknown", "line-color", css("--caution-fill"));
      m.setPaintProperty("route-unknown", "line-dasharray", undefined);
      m.setLayoutProperty("route-unknown", "line-cap", "butt");
      m.setPaintProperty("route-unknown-hatch", "line-color", css("--map-hatch"));
      m.setLayoutProperty("route-unknown-hatch", "visibility", "visible");
      // The stretches the route can't vouch for, over whatever slope band they carry: saffron and hatched too.
      m.setPaintProperty("unknown", "line-color", css("--caution-fill"));
      m.setPaintProperty("unknown", "line-width", 7);
      m.setPaintProperty("unknown", "line-dasharray", undefined);
      m.setPaintProperty("unknown-hatch", "line-color", css("--map-hatch"));
      m.setLayoutProperty("unknown-hatch", "visibility", "visible");
      m.setPaintProperty("route-steps", "line-color", css("--stop-fill"));
      m.setPaintProperty("route-steps", "line-dasharray", undefined);
      // FEAT-83: the other routes recede, and the ends are
      // rings: where you start is light, where you're going dark. Never a verdict's colour. The ride's number is in its tag.
      m.setPaintProperty("route-alt", "line-color", css("--muted"));
      m.setPaintProperty("route-alt", "line-opacity", 0.32);
      m.setPaintProperty("route-alt", "line-width", 5);
      // A ride is an ink line as wide as the walked line with its casing, broken by paper dashes as the bar's ride is:
      // you are carried.
      m.setPaintProperty("ride-casing", "line-color", css("--ink"));
      m.setPaintProperty("ride-casing", "line-width", 13);
      m.setLayoutProperty("ride", "visibility", "visible");
      m.setPaintProperty("ride", "line-color", css("--surface"));
      m.setPaintProperty("ride", "line-width", 3);
      m.setPaintProperty("ride", "line-dasharray", [1.2, 1.2]);
      m.setLayoutProperty("ride-labels", "visibility", "none");
      // FEAT-90: toilets are chips in the tag layer, which keeps them off the tags.
      m.setLayoutProperty("toilets", "visibility", "none");
      m.setPaintProperty("markers", "circle-color", ["match", ["get", "end"], 1, css("--moment-ground"), 2, css("--surface"), css("--moment-ink")]);
      m.setPaintProperty("markers", "circle-stroke-color", ["match", ["get", "end"], 1, css("--moment-ink"), css("--moment-ground")]);
      m.setPaintProperty("markers", "circle-stroke-width", 4);
      m.setPaintProperty("blockers", "circle-color", css("--stop-fill"));
      m.setPaintProperty("blockers", "circle-stroke-color", css("--moment-ground"));
      // A street that stops you is drawn red; a kerb or a gate has no length, so it stays a dot.
      m.setPaintProperty("blocked-way", "line-color", css("--stop-fill"));
      m.setPaintProperty("blocked-way-casing", "line-color", css("--moment-ground"));
      for (const id of ["blocked-way-casing", "blocked-way"]) m.setLayoutProperty(id, "visibility", "visible");
      m.setFilter("blockers", ["==", ["get", "line"], 0]);
      m.setPaintProperty("blockers", "circle-radius", 6);
      m.setPaintProperty("blockers", "circle-stroke-width", 2);
    } else {
      m.setPaintProperty("route-alt", "line-opacity", 1);
      for (const id of ["blocked-way-casing", "blocked-way"]) m.setLayoutProperty(id, "visibility", "none");
      m.setFilter("blockers", null);
      m.setPaintProperty("blockers", "circle-radius", 11);
      m.setPaintProperty("blockers", "circle-stroke-width", 3);
      m.setPaintProperty("route-alt", "line-width", 7);
      m.setPaintProperty("ride-casing", "line-width", 9);
      m.setPaintProperty("ride", "line-width", 5);
      m.setLayoutProperty("ride", "visibility", "visible");
      m.setLayoutProperty("ride-labels", "visibility", "visible");
      m.setLayoutProperty("toilets", "visibility", "visible");
      m.setPaintProperty("markers", "circle-stroke-width", ["match", ["get", "end"], 2, 4, 3]);
      m.setPaintProperty("route", "line-color", ["get", "c"]);
      m.setPaintProperty("route-unknown", "line-dasharray", [0.6, 0.8]);
      m.setLayoutProperty("route-unknown", "line-cap", "butt");
      m.setLayoutProperty("route-unknown-hatch", "visibility", "none");
      m.setLayoutProperty("unknown-hatch", "visibility", "none");
      m.setPaintProperty("unknown", "line-width", 3);
      m.setPaintProperty("unknown", "line-dasharray", [1, 1.5]);
      m.setPaintProperty("route-steps", "line-dasharray", [0.3, 0.5]);
      m.setPaintProperty("ride", "line-color", css("--route"));
      m.setPaintProperty("ride", "line-dasharray", [0.1, 1.8]);
    }
    redraw.current();
  }, [dark, mapReady, highContrast]);

  // Base map: swap in the city's extract under our own layers (and restyle it when the theme changes).
  const shownKey = useRef<string | null>(null);
  useEffect(() => {
    const m = map.current;
    if (!m || !mapReady || !basemap) return;
    let cancelled = false;
    loadBasemap(basemap.url, basemap.key)
      .then((url) => {
        if (cancelled) return;
        for (const l of m.getStyle().layers ?? []) if ((l as { source?: string }).source === "basemap") m.removeLayer(l.id);
        if (m.getSource("basemap")) m.removeSource("basemap");
        m.addSource("basemap", { type: "vector", url, attribution: "© OpenStreetMap contributors, Protomaps" });
        for (const l of basemapLayers(dark, highContrast, document.documentElement.dataset.design === "v3")) if (l.type !== "background") m.addLayer(l, "network");
        if (shownKey.current !== basemap.key) {
          m.jumpTo({ center: basemap.center, zoom: 14 });
          // At once: a glide from here would put the places back under the sheet for half a second (STAB-29).
          fitSaved.current(true);
        }
        shownKey.current = basemap.key;
        // Once the tiles in view have drawn, fetch the rest of the file for offline (D-079).
        m.once("idle", () => fillBasemap(basemap.key));
      })
      .catch(() => {
        /* No basemap: the footway network still draws the map. */
      });
    return () => {
      cancelled = true;
    };
  }, [basemap, mapReady, dark, highContrast]);

  // Position and follow mode.
  useEffect(() => {
    const m = map.current;
    if (!m || !ready.current) return;
    (m.getSource("me") as GeoJSONSource | undefined)?.setData(fc(me ? [point(me, { acc: me.accuracyM })] : []));
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // v3 navigation (FEAT-94): heading up, you low in the window the panels leave, the way to the next turn above you.
    const frame = me?.follow ? coverFrame(m) : null;
    if (me?.follow && frame) {
      following.current = true;
      m.easeTo({ center: [me.lon, me.lat], bearing: settleBearing(m.getBearing(), me.follow.bearing), zoom: zoomFor(me.follow.lookM, frame.aheadPx, me.lat), padding: frame.padding, duration: still ? 0 : 600 });
    } else if (me) m.easeTo({ center: [me.lon, me.lat], zoom: Math.max(m.getZoom(), 17), bearing: 0, padding: { top: 0, bottom: Math.round(window.innerHeight * 0.35), left: 0, right: 0 }, duration: still ? 0 : 400 });
    else if (following.current) {
      following.current = false;
      m.easeTo({ bearing: 0, duration: still ? 0 : 400 });
    }
  }, [me]);

  // The locate button: centre on you, above the sheet.
  useEffect(() => {
    const m = map.current;
    if (!m || !focus) return;
    m.easeTo({ center: [focus.lon, focus.lat], zoom: Math.max(m.getZoom(), 16), padding: window.innerWidth >= 768 ? { top: 0, bottom: 0, left: 450, right: 0 } : { top: 0, bottom: Math.round(window.innerHeight * 0.45), left: 0, right: 0 }, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 500 });
  }, [focus]);

  // Frame the selected route above the sheet.
  useEffect(() => {
    const m = map.current;
    const sel = routes.find((r) => r.id === selectedId) ?? routes[0];
    // The destination too: the route ends at its nearest path, which can be a street away from the pin.
    // Nothing fits: frame what's on offer and what's in the way.
    const coords: [number, number][] = sel ? [...sel.coords, ...(to ? [[to.lon, to.lat] as [number, number]] : [])] : [...(preview?.coords ?? []), ...blockers.map((x): [number, number] => [x.lon, x.lat]), ...(to ? [[to.lon, to.lat] as [number, number]] : [])];
    if (!m || coords.length < 2) return;
    const b = coords.reduce((bb, c) => bb.extend(c), new maplibregl.LngLatBounds(coords[0], coords[0]));
    const wide = window.innerWidth >= 768;
    m.setPadding({ top: 0, bottom: 0, left: 0, right: 0 });
    m.fitBounds(b, { padding: wide ? { top: 80, bottom: 60, left: 470, right: 80 } : { top: 80, bottom: Math.round(window.innerHeight * 0.52), left: 48, right: 88 }, duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 600, maxZoom: 17 });
  }, [routes, selectedId, preview, blockers]); // eslint-disable-line react-hooks/exhaustive-deps

  // MapLibre sets position: relative on its container, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0" role="region" aria-label="Map. The route is also listed step by step in the panel.">
      <div ref={el} className="h-full w-full" />
    </div>
  );
}

/** Dark mode as the page shows it: the system setting unless the page forces a theme. */
function useDark(): boolean {
  const read = () => {
    if (typeof document === "undefined") return false;
    const forced = document.documentElement.dataset.theme;
    return forced ? forced === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  };
  const [dark, setDark] = useState(read);
  useEffect(() => {
    const update = () => setDark(read());
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", update);
    const mo = new MutationObserver(update);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    update();
    return () => {
      mq.removeEventListener("change", update);
      mo.disconnect();
    };
  }, []);
  return dark;
}

/** The window over the map that the navigation panels (marked `data-map-cover`) leave open. */
function coverFrame(m: MLMap) {
  const box = m.getContainer().getBoundingClientRect();
  const top = document.querySelector('[data-map-cover="top"]')?.getBoundingClientRect();
  const bottom = document.querySelector('[data-map-cover="bottom"]')?.getBoundingClientRect();
  return followFrame(box.height, top ? Math.max(0, top.bottom - box.top) : 0, bottom ? Math.max(0, box.bottom - bottom.top) : 0);
}
