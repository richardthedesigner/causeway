/**
 * Design v3, the map (FEAT-83): the street bands' names as tags on the route
 * line, and the stone on the stretch that decided the verdict, as the list in
 * the panel has it (`stoneTarget`): the first stretch nobody has measured
 * (Unsure), what's in the way (Doesn't fit), or the end (Fits).
 *
 * Drawn as one layer of plain elements over the canvas, so the tags are set
 * in the app's own type and colours and follow the theme and text size. Where
 * each tag goes is decided again as the map moves (`placeTags`): never over
 * another tag, the stone, the route's ends or the map's own buttons
 * (`data-map-chrome`); a tag with no room is left out.
 * The layer is hidden from screen readers: the panel lists every band, and the
 * map's label says so. The stone is decorative and never alone (D-088).
 */
import { stoneImage } from "./stone-image";
import type { Map as MLMap } from "maplibre-gl";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { halfway, lineBoxes, lineLength, placeTags, pointAt, standBeside, stoneWalk, tagLines, tagPriority, type Box, type LonLat, type TagItem } from "@/lib/map-tags";
import type { StreetBand } from "@/lib/street-bands";
import { easeOut, stoneTarget } from "./stone-place";
import styles from "./route-tags.module.css";

export interface RouteTagsInput {
  /** A key for the journey: a new one plays the arrival again. */
  key: string;
  bands: readonly StreetBand[];
  verdict: "fits" | "unsure" | "nope";
  /** What's in the way when nothing fits: the blocked band's place. */
  blocker?: { lon: number; lat: number } | null;
  /** How many other things are in the way besides the first (FEAT-89). */
  moreBlockers?: number;
  /** Accessible toilets along the route (FEAT-90): small "WC" chips at their place, shown where they cover no tag. */
  toilets?: readonly { lon: number; lat: number }[];
  to?: { name: string; lon: number; lat: number } | null;
  from?: { lon: number; lat: number } | null;
  unit: DistanceUnit;
}

/** The stone renders are 676 by 550. */
const RATIO = 550 / 676;
/** Below this zoom the tags would sit on top of one another: the line and the stone carry it. */
const MIN_ZOOM = 12.5;
/** The route's ends: a circle the tags keep off. */
const END_R = 10;
/** The docked panel on a wide screen covers the map's left. */
const PANEL_PX = 450;
/** The pin's own size, half across: its name sits beside it, never over it. */
const PIN = 11;

/** At most this many band tags at once, besides the destination's: the stone's stretch and what's in the way first. */
const BUDGET = { phone: 3, wide: 5 };
/** A stretch shorter than this gets no tag unless the stone sits on it: the list has it. */
const MIN_TAG_M = 20;
/** The walk: it waits for the camera to frame the route (600 ms), then takes 1.1 to 2.4 s by length, hopping every 260 ms. */
const WALK_WAIT_MS = 650;
const HOP_MS = 260;
const HOP_PX = 12;
const walkMs = (m: number) => Math.min(2400, Math.max(1100, m * 0.9));
const BUS = '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>';

interface Tag {
  key: string;
  /** How far along the stone's walk this tag is reached, 0 to 1. */
  reach: number;
  el: HTMLElement;
  at: LonLat;
  priority: number;
  /** A short stretch: tagged only while it is lit from the list. */
  minor?: boolean;
  w: number;
  h: number;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function tagEl(state: string, name: string, line: string | null): HTMLElement {
  const el = document.createElement("div");
  el.className = styles.tag!;
  el.dataset.state = state;
  const n = document.createElement("span");
  n.className = styles.name!;
  if (state === "ride") n.innerHTML = BUS;
  n.append(name);
  el.append(n);
  if (line) {
    const l = document.createElement("span");
    l.className = styles.line!;
    l.textContent = line;
    el.append(l);
  }
  return el;
}

/** Attach the layer to a map. `set` draws a journey (or nothing); `destroy` takes the layer away. */
export function attachRouteTags(m: MLMap): { set: (input: RouteTagsInput | null) => void; light: (band: number | null) => void; destroy: () => void } {
  const layer = document.createElement("div");
  layer.className = styles.layer!;
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.v3RouteTags = "";
  m.getContainer().append(layer);

  let tags: Tag[] = [];
  /** Band index to the key of the tag that names it: a street the route comes back to has one tag. */
  let named = new Map<number, string>();
  let toilets: Tag[] = [];
  /** The band lit from the list (FEAT-74): its tag goes first and is marked. */
  let lit: string | null = null;
  /** `on`: the stretch it stands for, null at the end of a way that fits. `side`: where it last stood beside a short one. */
  let stone: { el: HTMLElement; pointer: HTMLElement; at: LonLat; band: string | null; on: LonLat[] | null; side: number | null } | null = null;
  let ends: LonLat[] = [];
  /** The route's lines: no tag sits over them (FEAT-98). */
  let lines: LonLat[][] = [];
  let shownKey: string | null = null;
  let frame = 0;
  /** The stone walking the route to its stretch: a new journey's arrival. Null once it rests, or with reduced motion. */
  let walk: { start: number; path: LonLat[]; length: number; ms: number } | null = null;

  const measure = () => {
    for (const t of [...tags, ...toilets]) {
      t.w = t.el.offsetWidth;
      t.h = t.el.offsetHeight;
    }
  };

  /** A stretch's length on screen. */
  const pixels = (l: LonLat[]) => {
    const pts = l.map((q) => m.project(q));
    return pts.reduce((sum, q, i) => (i ? sum + Math.hypot(q.x - pts[i - 1]!.x, q.y - pts[i - 1]!.y) : 0), 0);
  };

  const layout = () => {
    frame = 0;
    let progress = 1;
    const c = m.getContainer();
    const view = { w: c.clientWidth, h: c.clientHeight, clear: { left: c.clientWidth >= 768 ? PANEL_PX : 0 } };
    const keep: Box[] = ends.map((e) => {
      const p = m.project(e);
      return { x: p.x - END_R, y: p.y - END_R, w: END_R * 2, h: END_R * 2 };
    });
    // The map's own buttons (`data-map-chrome`, MapChrome.tsx) sit over the map: no tag goes under them.
    const origin = c.getBoundingClientRect();
    for (const e of document.querySelectorAll("[data-map-chrome]")) {
      const r = e.getBoundingClientRect();
      if (r.width && r.height) keep.push({ x: r.left - origin.left - 4, y: r.top - origin.top - 4, w: r.width + 8, h: r.height + 8 });
    }
    // Nor under a phone's sheet. Pulled up it hides most of the map, so then count from where it rests: half way.
    const sheet = view.w < 768 ? document.querySelector("[data-vaul-drawer]")?.getBoundingClientRect() : undefined;
    if (sheet?.height) {
      const top = Math.max(sheet.top - origin.top, view.h * 0.5) - 6;
      keep.push({ x: 0, y: top, w: view.w, h: Math.max(0, view.h - top) });
    }
    // The route itself: a tag beside the line points at it, never covers it (FEAT-98).
    const line = lines.flatMap((l) => lineBoxes(l.map((q) => m.project(q)), view));
    let stoneBox: Box | null = null;
    if (stone) {
      const full = view.w >= 768 ? 76 : 60;
      // A stretch shorter than the stone would vanish under it: a smaller stone stands beside it and points (FEAT-118).
      const beside = stone.on !== null && pixels(stone.on) < full * 1.25;
      const w = beside ? Math.round(full * 0.74) : full;
      const h = Math.round(w * RATIO);
      const p = m.project(stone.at);
      // The stone sits on its stretch, its base on the line, so the stretch still shows under it. Tags keep clear of where
      // it rests, so none moves while it walks there.
      const over = { x: p.x - w / 2, y: p.y - h * 0.94, w, h };
      let box = over;
      if (beside) {
        const stand = standBeside(p, { w, h }, line, keep, view, stone.side);
        stone.side = stand.side;
        box = stand.box;
        const [cx, cy] = [box.x + w / 2, box.y + h / 2];
        stone.pointer.style.width = `${Math.round(Math.hypot(p.x - cx, p.y - cy))}px`;
        stone.pointer.style.transform = `translate(${cx.toFixed(1)}px, ${(cy - 1.5).toFixed(1)}px) rotate(${Math.atan2(p.y - cy, p.x - cx).toFixed(4)}rad)`;
        keep.push({ x: p.x - 8, y: p.y - 8, w: 16, h: 16 });
      }
      stone.el.style.width = `${w}px`;
      stone.el.style.height = `${h}px`;
      let shown = box;
      if (walk) {
        const t = Math.min(1, (performance.now() - walk.start) / walk.ms);
        const here = t <= 0 ? walk.path[0] : pointAt(walk.path, walk.length * easeOut(t));
        if (here) {
          const q = m.project(here);
          const hop = t > 0 && t < 1 ? Math.abs(Math.sin((Math.PI * (performance.now() - walk.start)) / HOP_MS)) * HOP_PX : 0;
          // Its last steps leave the line for the place it stands.
          const aside = Math.max(0, Math.min(1, (t - 0.8) / 0.2));
          shown = { ...box, x: q.x - w / 2 + (box.x - over.x) * aside, y: q.y - h * 0.94 - hop + (box.y - over.y) * aside };
        }
        progress = Math.max(0, t);
        if (t >= 1) walk = null;
      }
      stone.el.style.transform = `translate(${Math.round(shown.x)}px, ${Math.round(shown.y)}px)`;
      if (beside && !walk) stone.pointer.dataset.shown = "";
      else delete stone.pointer.dataset.shown;
      keep.push(box);
      stoneBox = box;
    }
    const zoomed = m.getZoom() >= MIN_ZOOM;
    // The street that decides it is named at any zoom (FEAT-118).
    const decides = (t: Tag) => stone !== null && stone.on !== null && t.key === stone.band;
    const items: TagItem[] = tags
        .filter((t) => (zoomed ? !t.minor || t.key === lit : decides(t)))
        .map((t) => {
          const p = m.project(t.at);
          // The stone's own stretch: its tag sits beside the stone, which sits on the stretch.
          return { key: t.key, x: p.x, y: p.y, w: t.w, h: t.h, priority: t.key === lit ? 5000 : decides(t) ? 3000 : t.priority, must: decides(t), ...(stoneBox && stone?.band === t.key ? { around: stoneBox } : t.key === "end" ? { around: { x: p.x - PIN, y: p.y - PIN, w: PIN * 2, h: PIN * 2 } } : {}) };
        });
    // Ordinary streets keep off the line; the destination, what's in the way, unmeasured ground and the lit band may
    // cross it rather than go missing.
    const placed = placeTags(items, keep, view, (view.w >= 768 ? BUDGET.wide : BUDGET.phone) + 1 + (lit ? 1 : 0), { boxes: line, yieldFrom: 800 });
    // Toilets go last, each over its own place, wherever they cover no tag, the stone or a button.
    const wcs = zoomed
      ? toilets.map((t) => {
          const p = m.project(t.at);
          return { key: t.key, x: p.x, y: p.y, w: t.w, h: t.h, priority: 0, fixed: true };
        })
      : [];
    const wcPlaced = placeTags(wcs, [...keep, ...line, ...[...placed.values()].map((v) => v.box)], view);
    for (const t of toilets) {
      const at = wcPlaced.get(t.key);
      if (!at || progress < 1) {
        delete t.el.dataset.shown;
        continue;
      }
      t.el.style.transform = `translate(${Math.round(at.box.x)}px, ${Math.round(at.box.y)}px)`;
      t.el.dataset.shown = "";
    }
    for (const t of tags) {
      const at = placed.get(t.key);
      // While the stone walks, a tag shows once the stone has passed its stretch.
      if (!at || t.reach > progress) {
        delete t.el.dataset.shown;
        continue;
      }
      t.el.dataset.side = at.side;
      if (t.key === lit) t.el.dataset.lit = "";
      else delete t.el.dataset.lit;
      t.el.style.transform = `translate(${Math.round(at.box.x)}px, ${Math.round(at.box.y)}px)`;
      t.el.dataset.shown = "";
    }
    if (walk) schedule();
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(layout);
  };
  const resize = () => {
    measure();
    schedule();
  };
  m.on("move", schedule);
  m.on("resize", resize);
  // Bricolage arrives after the first paint: measure again once it has.
  void document.fonts?.ready.then(resize);

  const set = (input: RouteTagsInput | null) => {
    layer.replaceChildren();
    tags = [];
    named = new Map();
    toilets = [];
    stone = null;
    ends = [];
    lines = [];
    if (!input || !input.bands.length) {
      shownKey = null;
      return;
    }
    const { bands, verdict, unit } = input;
    lines = bands.map((b) => b.coords ?? []).filter((l) => l.length > 1);
    const target = stoneTarget(bands, verdict);
    const route = stoneWalk(
      bands.map((b) => b.coords ?? []),
      verdict === "fits" || target === null ? "end" : bands[target]!.state === "blocked" ? "end" : target,
    );
    // One tag per name: a street the route comes back to is tagged once, where it matters most.
    const best = new Map<string, number>();
    bands.forEach((b, i) => {
      const k = `${b.state === "ride" ? "ride" : "walk"}:${b.name}`;
      const j = best.get(k);
      if (j === undefined || tagPriority(b, i === target) > tagPriority(bands[j]!, j === target)) best.set(k, i);
    });
    bands.forEach((b, i) => {
      const first = best.get(`${b.state === "ride" ? "ride" : "walk"}:${b.name}`)!;
      named.set(i, `band-${first}`);
      if (first !== i) return;
      const minor = i !== target && b.state !== "blocked" && b.state !== "ride" && b.m < MIN_TAG_M;
      const at = b.state === "blocked" ? (input.blocker ? ([input.blocker.lon, input.blocker.lat] as LonLat) : null) : halfway(b.coords ?? []);
      if (!at) return;
      // FEAT-89: one tag for what's in the way, with a count for the rest, instead of a row of unlabelled dots.
      const words = tagLines(b, formatDistance(b.m, unit, { precise: true }), input.moreBlockers ?? 0);
      const el = tagEl(b.state, words.name, words.line);
      tags.push({ key: `band-${i}`, el, at, reach: route.reach[i] ?? 1, priority: tagPriority(b, i === target), minor, w: 0, h: 0 });
    });
    if (input.to) {
      const el = tagEl("end", input.to.name, null);
      tags.push({ key: "end", el, at: [input.to.lon, input.to.lat], reach: 1, priority: 2000, w: 0, h: 0 });
      ends.push([input.to.lon, input.to.lat]);
    }
    if (input.from) ends.push([input.from.lon, input.from.lat]);
    // The stone: on its band's stretch, halfway; on the blocker; at the end when the route fits.
    const sb = target === null ? null : bands[target]!;
    const stoneAt = !sb ? null : sb.state === "blocked" ? (input.blocker ? ([input.blocker.lon, input.blocker.lat] as LonLat) : null) : verdict === "fits" ? (sb.coords?.[sb.coords.length - 1] ?? null) : halfway(sb.coords ?? []);
    if (stoneAt) {
      const el = document.createElement("div");
      el.className = styles.stone!;
      const img = document.createElement("img");
      img.alt = "";
      img.decoding = "async";
      img.draggable = false;
      const file = stoneImage(verdict, 76);
      Object.assign(img, { sizes: file.sizes, srcset: file.srcSet, src: file.src });
      el.append(img);
      const pointer = document.createElement("div");
      pointer.className = styles.pointer!;
      stone = { el, pointer, at: stoneAt, band: verdict === "fits" ? "end" : `band-${target}`, on: verdict === "fits" ? null : (sb!.coords ?? []), side: null };
      layer.append(pointer, el);
      el.dataset.shown = "";
    }
    for (const t of tags) layer.append(t.el);
    (input.toilets ?? []).forEach((w, i) => {
      const el = tagEl("wc", "WC", null);
      toilets.push({ key: `wc-${i}`, el, at: [w.lon, w.lat], reach: 1, priority: 0, w: 0, h: 0 });
      layer.prepend(el);
    });
    // A new journey arrives: the stone walks the route from the start to its stretch, hopping, and each tag rises as
    // it passes. The same journey redrawn doesn't walk again. With reduced motion everything is simply there.
    const arriving = input.key !== shownKey && !reduced() && route.path.length > 1 && !!stone;
    layer.classList.toggle(styles.enter!, arriving);
    // When nothing fits the walk ends on what's in the way, a step past the end of the closest route.
    const path = stone && sb?.state === "blocked" ? [...route.path, stone.at] : route.path;
    const length = path === route.path ? route.length : route.length + lineLength(path.slice(-2));
    walk = arriving ? { start: performance.now() + WALK_WAIT_MS, path, length, ms: walkMs(length) } : null;
    shownKey = input.key;
    measure();
    layout();
  };

  const light = (band: number | null) => {
    const key = band === null ? null : (named.get(band) ?? null);
    if (key === lit) return;
    lit = key;
    schedule();
  };

  return {
    set,
    light,
    destroy: () => {
      if (frame) cancelAnimationFrame(frame);
      m.off("move", schedule);
      m.off("resize", resize);
      layer.remove();
    },
  };
}
