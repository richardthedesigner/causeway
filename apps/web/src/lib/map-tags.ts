/**
 * Design v3, the map (FEAT-83): where the street bands sit on the map, and
 * where their name tags go so that none covers another, the stone or the
 * route's ends. Pure: no map, no DOM. `components/v3/route-tags.ts` draws
 * what this decides.
 */
import type { StreetBand } from "./street-bands";

export type LonLat = [number, number];

/** What `bandLines` needs from a router step. A `Route`'s steps fit as they are. */
export interface LineStep {
  edge: { id: number; geometry: readonly (readonly [number, number])[] };
  forward: boolean;
}

/**
 * Each band's line on the map, in travel order: its edges' geometry, each the
 * way it is walked, joined end to end. Bands take the route's steps in order,
 * as `streetBands()` built them, so an edge walked twice lands in the right
 * band. A blocked band has no edges and no line.
 */
export function bandLines(steps: readonly LineStep[], bands: readonly Pick<StreetBand, "edgeIds">[]): LonLat[][] {
  let at = 0;
  return bands.map((b) => {
    const out: LonLat[] = [];
    for (const id of b.edgeIds) {
      // Bands hold the steps in order; look ahead only if something was skipped.
      let i = at;
      while (i < steps.length && steps[i]!.edge.id !== id) i++;
      if (i >= steps.length) continue;
      at = i + 1;
      const s = steps[i]!;
      const g = s.forward ? s.edge.geometry : [...s.edge.geometry].reverse();
      for (const p of g) {
        const last = out[out.length - 1];
        if (!last || last[0] !== p[0] || last[1] !== p[1]) out.push([p[0], p[1]]);
      }
    }
    return out;
  });
}

/** The bands with their lines on the map, as the worker sends them (`StreetBand.coords`). */
export function withLines<B extends Pick<StreetBand, "edgeIds">>(steps: readonly LineStep[], bands: B[]): (B & { coords: LonLat[] })[] {
  const lines = bandLines(steps, bands);
  return bands.map((b, i) => ({ ...b, coords: lines[i]! }));
}

/** Metres between two points, flat-earth: good to a centimetre over a street. */
function metres(a: LonLat, b: LonLat): number {
  const k = Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot((b[0] - a[0]) * k, b[1] - a[1]) * 111_320;
}

/** A line's length in metres. */
export function lineLength(coords: readonly LonLat[]): number {
  let t = 0;
  for (let i = 1; i < coords.length; i++) t += metres(coords[i - 1]!, coords[i]!);
  return t;
}

/** The point `d` metres along a line, held to its ends. Null for an empty line. */
export function pointAt(coords: readonly LonLat[], d: number): LonLat | null {
  if (!coords.length) return null;
  let left = Math.max(0, d);
  for (let i = 1; i < coords.length; i++) {
    const [a, b] = [coords[i - 1]!, coords[i]!];
    const leg = metres(a, b);
    if (left <= leg) {
      const t = leg ? left / leg : 0;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    }
    left -= leg;
  }
  return coords[coords.length - 1]!;
}

/** The point halfway along a line, by length. Null for an empty line. */
export function halfway(coords: readonly LonLat[]): LonLat | null {
  return pointAt(coords, lineLength(coords) / 2);
}

/**
 * The stone's walk (FEAT-83): from the start of the route along every band's
 * line to where the stone rests, and how far along it each band's tag is
 * reached (its halfway point), as a share of the walk, 0 to 1. A tag past
 * the stone's rest is reached at the end. `rest`: the band the stone rests on,
 * halfway along it, or `end` for the end of the last line.
 */
export function stoneWalk(lines: readonly (readonly LonLat[])[], rest: number | "end"): { path: LonLat[]; length: number; reach: number[] } {
  const path: LonLat[] = [];
  const mids: number[] = [];
  let run = 0;
  let stopAt: number | null = null;
  lines.forEach((l, i) => {
    // A gap between one line and the next (a ride's ends) is walked too.
    const last = path[path.length - 1];
    if (last && l.length) run += metres(last, l[0]!);
    const len = lineLength(l);
    mids.push(l.length ? run + len / 2 : Number.NaN);
    if (rest === i) stopAt = run + len / 2;
    for (const p of l) {
      const prev = path[path.length - 1];
      if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) path.push(p);
    }
    run += len;
  });
  const length = stopAt ?? run;
  const reach = mids.map((m) => (Number.isNaN(m) || !length ? 1 : Math.min(1, m / length)));
  return { path, length, reach };
}

/** A box on screen, in CSS px from the map's top left. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A tag to place: its point on screen, its size, and how much it matters
 * (higher goes first). `around`: a box the tag sits beside instead of its
 * point, such as the stone on the tag's own stretch.
 */
export interface TagItem {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
  priority: number;
  around?: Box;
  /** Over its own point only (a toilet's chip): it never moves aside. */
  fixed?: boolean;
  /** The street that decides the verdict (FEAT-118): always placed while its point is in view, where it covers least. */
  must?: boolean;
}

/** Which side of its point a tag sits on. `on` sits over the point itself. */
export type Side = "right" | "left" | "above" | "below" | "above-right" | "below-right" | "above-left" | "below-left" | "on";

/** Space between the line and the tag's near edge: room for the tag's notch and the line's casing. */
const GAP = 12;
/** Kept clear inside the map's edge. */
const MARGIN = 6;

/** The area two boxes share, in square pixels. */
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function at(t: TagItem, side: Side): Box {
  const a = t.around ?? { x: t.x, y: t.y, w: 0, h: 0 };
  const cx = a.x + a.w / 2;
  const cy = a.y + a.h / 2;
  switch (side) {
    case "right":
      return { x: a.x + a.w + GAP, y: cy - t.h / 2, w: t.w, h: t.h };
    case "left":
      return { x: a.x - GAP - t.w, y: cy - t.h / 2, w: t.w, h: t.h };
    case "above":
      return { x: cx - t.w / 2, y: a.y - GAP - t.h, w: t.w, h: t.h };
    case "below":
      return { x: cx - t.w / 2, y: a.y + a.h + GAP, w: t.w, h: t.h };
    case "above-right":
      return { x: a.x + a.w + GAP / 2, y: a.y - GAP / 2 - t.h, w: t.w, h: t.h };
    case "below-right":
      return { x: a.x + a.w + GAP / 2, y: a.y + a.h + GAP / 2, w: t.w, h: t.h };
    case "above-left":
      return { x: a.x - GAP / 2 - t.w, y: a.y - GAP / 2 - t.h, w: t.w, h: t.h };
    case "below-left":
      return { x: a.x - GAP / 2 - t.w, y: a.y + a.h + GAP / 2, w: t.w, h: t.h };
    case "on":
      return { x: cx - t.w / 2, y: cy - t.h / 2, w: t.w, h: t.h };
  }
}

const SIDES: Side[] = ["right", "left", "above", "below", "above-right", "below-right", "above-left", "below-left", "on"];

/** From the stone's near edge to the stretch it points at. */
const STAND_OFF = 16;
const STANDS = [
  [1, -1],
  [-1, -1],
  [1, 0],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [0, 1],
] as const;

/**
 * Where the stone stands beside a stretch too short to sit on (FEAT-118): the
 * side with the least of the route under it, clear of `keep` and inside the
 * view. `was` (the side it stood on last) wins a near tie, so it doesn't hop
 * about as the map moves.
 */
export function standBeside(p: { x: number; y: number }, size: { w: number; h: number }, line: readonly Box[], keep: readonly Box[], view: { w: number; h: number; clear?: { left?: number } }, was: number | null = null): { box: Box; side: number } {
  const left = view.clear?.left ?? 0;
  const scored = STANDS.map(([dx, dy], side) => {
    const off = dx && dy ? STAND_OFF * 0.7 : STAND_OFF;
    const box = { x: p.x - size.w / 2 + dx * (size.w / 2 + off), y: p.y - size.h / 2 + dy * (size.h / 2 + off), ...size };
    const out = box.x < left + MARGIN || box.y < MARGIN || box.x + box.w > view.w - MARGIN || box.y + box.h > view.h - MARGIN;
    const cost = line.filter((b) => overlaps(box, b)).length + (out ? 100 : 0) + keep.filter((b) => overlaps(box, b)).length * 50 - (side === was ? 2 : 0);
    return { box, side, cost };
  });
  return scored.reduce((a, b) => (b.cost < a.cost ? b : a));
}

/**
 * The route line on screen as a row of small boxes, one every `step` pixels, so
 * tags can keep off it the way they keep off the buttons (FEAT-98). Boxes
 * outside the view are left out.
 */
export function lineBoxes(points: readonly { x: number; y: number }[], view: { w: number; h: number }, size = 12, step = 10): Box[] {
  const out: Box[] = [];
  const add = (x: number, y: number) => {
    if (x < -size || y < -size || x > view.w + size || y > view.h + size) return;
    out.push({ x: x - size / 2, y: y - size / 2, w: size, h: size });
  };
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!;
    if (i === 0) add(a.x, a.y);
    const b = points[i + 1];
    if (!b) break;
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    for (let t = step; t < d; t += step) add(a.x + ((b.x - a.x) * t) / d, a.y + ((b.y - a.y) * t) / d);
    add(b.x, b.y);
  }
  return out;
}

/**
 * Place tags most important first. Each tries the right of its point, then
 * the left, above, below, the four corners and over the point, and takes the first spot that
 * stays inside `view` (less `clear`, the part a panel covers) and touches no
 * tag already placed and no `keepClear` box (the stone, the route's ends). A
 * tag with no such spot is left out: the list holds every band, the map shows
 * what fits. `max`: at most this many tags, so the line stays the thing you see.
 */
export function placeTags(
  items: readonly TagItem[],
  keepClear: readonly Box[],
  view: { w: number; h: number; clear?: Partial<Record<"top" | "bottom" | "left" | "right", number>> },
  max = Infinity,
  soft: { boxes: readonly Box[]; yieldFrom: number } = { boxes: [], yieldFrom: Infinity },
): Map<string, { box: Box; side: Side }> {
  const c = { top: 0, bottom: 0, left: 0, right: 0, ...view.clear };
  const inside = (b: Box) => b.x >= c.left + MARGIN && b.y >= c.top + MARGIN && b.x + b.w <= view.w - c.right - MARGIN && b.y + b.h <= view.h - c.bottom - MARGIN;
  const taken: Box[] = [...keepClear];
  const out = new Map<string, { box: Box; side: Side }>();
  const leastCovering = (t: TagItem, sides: Side[]) => {
    if (t.x < c.left || t.y < c.top || t.x > view.w - c.right || t.y > view.h - c.bottom) return undefined;
    const slide = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    return sides
      .map((side) => {
        const b = at(t, side);
        const box = { ...b, x: slide(b.x, c.left + MARGIN, view.w - c.right - MARGIN - b.w), y: slide(b.y, c.top + MARGIN, view.h - c.bottom - MARGIN - b.h) };
        return {
          side: box.x === b.x && box.y === b.y ? side : ("on" as Side),
          box,
          // Over the box it sits beside (the stone) is the last resort.
          covered: taken.reduce((sum, k) => sum + shared(box, k), 0) + (t.around ? shared(box, t.around) * 20 : 0),
        };
      })
      .sort((a, b) => a.covered - b.covered)[0];
  };
  for (const t of [...items].sort((a, b) => b.priority - a.priority)) {
    if (out.size >= max) break;
    // Beside a box, the tag never goes over it.
    const sides = t.fixed ? (["on"] as Side[]) : t.around ? SIDES.slice(0, -1) : SIDES;
    const free = sides.map((side) => ({ side, box: at(t, side) })).filter(({ box }) => inside(box) && !taken.some((k) => overlaps(box, k)));
    const over = ({ box }: { box: Box }) => soft.boxes.filter((k) => overlaps(box, k)).length;
    // `soft` (the route line) is kept clear too, except that a tag that matters at least `yieldFrom` may cross it
    // rather than be left out, where it hides least of it.
    const least = free.reduce<{ side: Side; box: Box; n: number } | null>((best, f) => (best?.n === 0 ? best : ((n) => (!best || n < best.n ? { ...f, n } : best))(over(f))), null);
    const spot = (least && (least.n === 0 || t.priority >= soft.yieldFrom) ? { side: least.side, box: least.box } : undefined) ?? (t.must ? leastCovering(t, sides) : undefined);
    if (!spot) continue;
    taken.push(spot.box);
    out.set(t.key, spot);
  }
  return out;
}

/**
 * What a band's tag says: its name, and one short line under it. `more`: on
 * the blocked band, how many other things are in the way (FEAT-89).
 */
export function tagLines(b: Pick<StreetBand, "name" | "state" | "condition">, distance: string, more = 0): { name: string; line: string } {
  if (b.state === "unknown") return { name: b.name, line: `Nobody has measured, ${distance}` };
  if (b.state === "blocked" && more > 0) return { name: b.name, line: `${b.condition} + ${more} more` };
  return { name: b.name, line: b.condition };
}

/**
 * How much a band's tag matters. The band the stone sits on comes first, then
 * what's in the way, then ground nobody has measured, then rides, then
 * measured streets by length, so a 6 m link gives way to a long street.
 */
export function tagPriority(b: Pick<StreetBand, "state" | "m">, holdsStone: boolean): number {
  if (holdsStone) return 1000;
  if (b.state === "blocked") return 900;
  if (b.state === "unknown") return 800 + Math.min(b.m, 99);
  if (b.state === "ride") return 600;
  return Math.min(b.m, 500);
}
