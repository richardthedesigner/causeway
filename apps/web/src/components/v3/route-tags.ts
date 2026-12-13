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
import type { Map as MLMap } from "maplibre-gl";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { halfway, placeTags, tagLines, tagPriority, type Box, type LonLat, type TagItem } from "@/lib/map-tags";
import type { StreetBand } from "@/lib/street-bands";
import { stoneTarget } from "./route-moment";
import styles from "./route-tags.module.css";

export interface RouteTagsInput {
  /** A key for the journey: a new one plays the arrival again. */
  key: string;
  bands: readonly StreetBand[];
  verdict: "fits" | "unsure" | "nope";
  /** What's in the way when nothing fits: the blocked band's place. */
  blocker?: { lon: number; lat: number } | null;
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
const BUS = '<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6v6M15 6v6M2 12h19.6M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/><circle cx="7" cy="18" r="2"/><path d="M9 18h5"/><circle cx="16" cy="18" r="2"/></svg>';

interface Tag {
  key: string;
  el: HTMLElement;
  at: LonLat;
  priority: number;
  w: number;
  h: number;
}

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

function tagEl(state: string, name: string, line: string | null, i: number): HTMLElement {
  const el = document.createElement("div");
  el.className = styles.tag!;
  el.dataset.state = state;
  el.style.setProperty("--i", String(i));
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
export function attachRouteTags(m: MLMap): { set: (input: RouteTagsInput | null) => void; destroy: () => void } {
  const layer = document.createElement("div");
  layer.className = styles.layer!;
  layer.setAttribute("aria-hidden", "true");
  layer.dataset.v3RouteTags = "";
  m.getContainer().append(layer);

  let tags: Tag[] = [];
  let stone: { el: HTMLElement; at: LonLat; band: string | null } | null = null;
  let ends: LonLat[] = [];
  let shownKey: string | null = null;
  let frame = 0;

  const measure = () => {
    for (const t of tags) {
      t.w = t.el.offsetWidth;
      t.h = t.el.offsetHeight;
    }
  };

  const layout = () => {
    frame = 0;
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
    let stoneBox: Box | null = null;
    if (stone) {
      const w = view.w >= 768 ? 76 : 60;
      const h = Math.round(w * RATIO);
      const p = m.project(stone.at);
      // The stone sits on its stretch: its base a little below the line, its eyes above it.
      const box = { x: p.x - w / 2, y: p.y - h * 0.78, w, h };
      stone.el.style.width = `${w}px`;
      stone.el.style.height = `${h}px`;
      stone.el.style.transform = `translate(${Math.round(box.x)}px, ${Math.round(box.y)}px)`;
      keep.push(box);
      stoneBox = box;
    }
    const zoomed = m.getZoom() >= MIN_ZOOM;
    const items: TagItem[] = zoomed
      ? tags.map((t) => {
          const p = m.project(t.at);
          // The stone's own stretch: its tag sits beside the stone, which sits on the stretch.
          return { key: t.key, x: p.x, y: p.y, w: t.w, h: t.h, priority: t.priority, ...(stoneBox && stone?.band === t.key ? { around: stoneBox } : {}) };
        })
      : [];
    const placed = placeTags(items, keep, view);
    for (const t of tags) {
      const at = placed.get(t.key);
      if (!at) {
        delete t.el.dataset.shown;
        continue;
      }
      t.el.dataset.side = at.side;
      t.el.style.transform = `translate(${Math.round(at.box.x)}px, ${Math.round(at.box.y)}px)`;
      t.el.dataset.shown = "";
    }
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
    stone = null;
    ends = [];
    if (!input || !input.bands.length) {
      shownKey = null;
      return;
    }
    const { bands, verdict, unit } = input;
    const target = stoneTarget(bands, verdict);
    bands.forEach((b, i) => {
      const at = b.state === "blocked" ? (input.blocker ? ([input.blocker.lon, input.blocker.lat] as LonLat) : null) : halfway(b.coords ?? []);
      if (!at) return;
      const words = tagLines(b, formatDistance(b.m, unit, { precise: true }));
      const el = tagEl(b.state, words.name, words.line, i);
      tags.push({ key: `band-${i}`, el, at, priority: tagPriority(b, i === target), w: 0, h: 0 });
    });
    if (input.to) {
      const el = tagEl("end", input.to.name, null, 0);
      tags.push({ key: "end", el, at: [input.to.lon, input.to.lat], priority: 2000, w: 0, h: 0 });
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
      const src = (x: 2 | 3) => `stone/stone-${verdict}@${x}x.webp`;
      img.alt = "";
      img.decoding = "async";
      img.draggable = false;
      img.src = src(2);
      img.srcset = `${src(2)} 451w, ${src(3)} 676w`;
      img.sizes = "76px";
      el.append(img);
      stone = { el, at: stoneAt, band: verdict === "fits" ? "end" : `band-${target}` };
      layer.append(el);
      el.dataset.shown = "";
    }
    for (const t of tags) layer.append(t.el);
    // A new journey arrives: the tags rise in turn and the stone drops on. The same journey redrawn doesn't.
    layer.classList.toggle(styles.enter!, input.key !== shownKey && !reduced());
    shownKey = input.key;
    measure();
    layout();
  };

  return {
    set,
    destroy: () => {
      if (frame) cancelAnimationFrame(frame);
      m.off("move", schedule);
      m.off("resize", resize);
      layer.remove();
    },
  };
}
