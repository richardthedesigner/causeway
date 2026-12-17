/**
 * The graph as the app downloads it (SPEED-06, D-102).
 *
 * Edinburgh's graph is 84 MB of JSON, 3.9 MB gzipped. Two changes make it 2.6 MB gzipped and a
 * third of the text to parse, with nothing lost:
 *
 * 1. **Provenance kept once.** Every attribute carries where it came from (state, source, date,
 *    method), and that is about four fifths of the JSON: the same few thousand records repeated on
 *    every edge, node and entrance. Each distinct one is kept once in a table, and an attribute is
 *    written `{"~": [value, row]}`.
 * 2. **Lists of records by column.** A list of objects is written as one list per key
 *    (`{"^": {key: [...]}, "n": rows}`), so like values sit together and compress better. Keys some
 *    rows lack are listed under `"a"` with the rows that lack them, so absent stays apart from null.
 *
 * Unpacking gives back the same graph. The snapshot files in `data/snapshots/` stay as they are; only
 * the copy the web app serves is packed (`apps/web/scripts/copy-graphs.mjs`).
 *
 * No runtime imports: the web build's plain Node script imports this file directly.
 */
import type { Graph } from "./schema.js";

export interface PackedGraph {
  /** Format version. Bump on any change to how values are written. */
  packed: 1;
  /** Each distinct provenance (an attribute without its value), referred to by index. */
  prov: Record<string, unknown>[];
  /** The graph, packed as described above. */
  graph: unknown;
}

type Obj = Record<string, unknown>;

/** Marks an attribute: `{"~": [value, provenance row]}`. */
const ATTR = "~";
/** Marks a list of records written by column. */
const COLS = "^";
/** Lists shorter than this stay as they are: columns only pay off over many rows. */
const MIN_ROWS = 8;

/** Sorted row numbers as the gaps between them, and back: small numbers compress well. */
const gaps = (rows: number[]) => rows.map((r, i) => r - (i ? rows[i - 1]! : 0));
const ungaps = (g: number[]) => {
  let r = 0;
  return g.map((d) => (r += d));
};

const isObj = (x: unknown): x is Obj => x !== null && typeof x === "object" && !Array.isArray(x);
const isAttr = (x: Obj): x is { value: unknown } & Obj => "value" in x && "state" in x && "source" in x;

/** Pack a graph for download. Throws if the graph already uses a marker key, which would make it ambiguous. */
export function packGraph(g: Graph): PackedGraph {
  const prov: Obj[] = [];
  const rows = new Map<string, number>();
  const marker = (x: { value: unknown } & Obj) => {
    const { value, ...rest } = x;
    const key = JSON.stringify(rest);
    let row = rows.get(key);
    if (row === undefined) {
      row = prov.length;
      prov.push(rest);
      rows.set(key, row);
    }
    return { [ATTR]: [pack(value), row] };
  };
  const check = (o: Obj) => {
    if (ATTR in o || COLS in o) throw new Error(`packGraph: a graph object already has a "${ATTR}" or "${COLS}" key`);
  };
  function pack(x: unknown): unknown {
    if (Array.isArray(x)) {
      if (x.length < MIN_ROWS || !x.every(isObj)) return x.map(pack);
      // Attributes become markers (packed); other records stay as they are until their columns are packed.
      const items: Obj[] = x.map((o: Obj) => (check(o), isAttr(o) ? marker(o) : o));
      const keys = [...new Set(items.flatMap((o) => Object.keys(o)))];
      const cols: Obj = {};
      const absent: Record<string, number[]> = {};
      const present: Record<string, number[]> = {};
      for (const k of keys) {
        const missing: number[] = [];
        const col = items.map((o, i) => {
          if (k in o) return o[k];
          missing.push(i);
          return null;
        });
        // Attribute markers split into a column of values and a column of provenance rows: like with like.
        cols[k] = k === ATTR ? { v: col.map((m) => (m as [unknown, number] | null)?.[0] ?? null), r: col.map((m) => (m as [unknown, number] | null)?.[1] ?? 0) } : pack(col);
        if (!missing.length) continue;
        // The rows that lack the key, or the rows that have it if fewer, as gaps between row numbers.
        if (missing.length * 2 <= items.length) absent[k] = gaps(missing);
        else present[k] = gaps(items.map((_, i) => i).filter((i) => k in items[i]!));
      }
      const out: Obj = { [COLS]: cols, n: items.length };
      if (Object.keys(absent).length) out.a = absent;
      if (Object.keys(present).length) out.p = present;
      return out;
    }
    if (!isObj(x)) return x;
    check(x);
    if (isAttr(x)) return marker(x);
    const out: Obj = {};
    for (const [k, v] of Object.entries(x)) out[k] = pack(v);
    return out;
  }
  return { packed: 1, prov, graph: pack(g) };
}

export const isPackedGraph = (x: unknown): x is PackedGraph => isObj(x) && x.packed === 1 && Array.isArray(x.prov);

/** Unpack a parsed download. Each attribute becomes its own object (value first, then its provenance). */
export function unpackGraph(p: PackedGraph): Graph {
  const prov = p.prov as Obj[];
  /** An object whose own values are already unpacked: an attribute marker becomes the attribute. */
  const pairs = (c: { v: unknown[]; r: number[] }) => c.v.map((v, i) => [v, c.r[i]]);
  // Nearly every provenance entry has these four keys in this order. Those attributes are built as one
  // object literal: faster than Object.assign, and every attribute then shares one shape (SPEED-25).
  const usual = prov.map((o) => {
    const k = Object.keys(o);
    return k.length === 4 && k[0] === "state" && k[1] === "source" && k[2] === "observedAt" && k[3] === "method";
  });
  const attr = (o: Obj): unknown => {
    const m = o[ATTR] as [unknown, number] | undefined;
    if (m === undefined) return o;
    const p = prov[m[1]]!;
    return usual[m[1]] ? { value: unpack(m[0]), state: p.state, source: p.source, observedAt: p.observedAt, method: p.method } : Object.assign({ value: unpack(m[0]) }, p);
  };
  function unpack(x: unknown): unknown {
    if (x === null || typeof x !== "object") return x;
    if (Array.isArray(x)) {
      for (let i = 0; i < x.length; i++) x[i] = unpack(x[i]);
      return x;
    }
    const o = x as Obj;
    const cols = o[COLS] as Obj | undefined;
    if (cols !== undefined) {
      const n = o.n as number;
      const absent = (o.a ?? {}) as Record<string, number[]>;
      const present = (o.p ?? {}) as Record<string, number[]>;
      const out: Obj[] = new Array(n);
      for (let i = 0; i < n; i++) out[i] = {};
      for (const k in cols) {
        // The attribute column's values and rows go back together as [value, row], unpacked as each attribute is rebuilt.
        const col = (k === ATTR ? pairs(cols[k] as { v: unknown[]; r: number[] }) : unpack(cols[k])) as unknown[];
        // Never `delete`: an object that loses a key is slow to read for the rest of its life, and the router reads these hot.
        if (absent[k]) {
          const skip = new Set(ungaps(absent[k]));
          for (let i = 0; i < n; i++) if (!skip.has(i)) out[i]![k] = col[i];
        } else if (present[k]) for (const i of ungaps(present[k])) out[i]![k] = col[i];
        else for (let i = 0; i < n; i++) out[i]![k] = col[i];
      }
      for (let i = 0; i < n; i++) out[i] = attr(out[i]!) as Obj;
      return out;
    }
    if (ATTR in o) return attr(o);
    for (const k in o) o[k] = unpack(o[k]);
    return o;
  }
  return unpack(p.graph) as Graph;
}

/**
 * A city's search index as the app downloads it (SPEED-05, D-103).
 *
 * The same column packing as the graph, plus one change: each list's coordinates are written as
 * whole millionths of a degree, each the step from the row before. Neighbouring addresses are close,
 * so the steps are short numbers that compress well. The index never has more than six decimal
 * places, and dividing a whole number by a million gives back exactly the number JSON would, so
 * nothing is lost. Rows keep their order, which search uses to break ties.
 */
export interface PackedPlaces {
  packed: 1;
  places: 1;
  /** The index with its coordinates stepped, packed as the graph is. */
  index: unknown;
}

const PLACE_LISTS = ["places", "addresses", "postcodes"] as const;
const SCALE = 1e6;

/** Pack a search index for download. Throws if a coordinate has more than six decimal places, which stepping would round. */
export function packPlaces(index: Record<string, unknown>): PackedPlaces {
  const out: Obj = { ...index };
  for (const k of PLACE_LISTS) {
    const list = index[k];
    if (!Array.isArray(list)) continue;
    let px = 0;
    let py = 0;
    out[k] = list.map((r: Obj) => {
      const x = Math.round((r.x as number) * SCALE);
      const y = Math.round((r.y as number) * SCALE);
      if (x / SCALE !== r.x || y / SCALE !== r.y) throw new Error(`packPlaces: ${String(r.n)} has a coordinate past six decimal places`);
      const o = { ...r, x: x - px, y: y - py };
      px = x;
      py = y;
      return o;
    });
  }
  return { packed: 1, places: 1, index: packGraph(out as unknown as Graph) };
}

export const isPackedPlaces = (x: unknown): x is PackedPlaces => isObj(x) && x.packed === 1 && x.places === 1;

/** Unpack a parsed index download. */
export function unpackPlaces<T>(p: PackedPlaces): T {
  const index = unpackGraph(p.index as PackedGraph) as unknown as Obj;
  for (const k of PLACE_LISTS) {
    const list = index[k];
    if (!Array.isArray(list)) continue;
    let x = 0;
    let y = 0;
    for (const r of list as Obj[]) {
      x += r.x as number;
      y += r.y as number;
      r.x = x / SCALE;
      r.y = y / SCALE;
    }
  }
  return index as T;
}

/** The street of an address, without its house numbers: "41 - 43 Grove Street" and "13A; 14 Grange Court" give "Grove Street" and "Grange Court". */
const street = (n: string) => n.replace(/^(?:\d+\w*(?:\s*[-,;&/]\s*|\s+-\s+|,\s*)?)+\s*/, "");

/**
 * Addresses by street, then south to north (SPEED-22, D-104). Neighbours along a street sit
 * together, so their coordinate steps are short and their names repeat: Edinburgh's index is 73 KB
 * smaller. The file's own order was OpenStreetMap's object order, which meant nothing; search breaks
 * exact ties by it, and street order is at least a readable one. Returns a new list.
 */
export function orderAddresses<T extends { n: string; y: number }>(list: T[]): T[] {
  const keyed = list.map((a) => [street(a.n), a] as const);
  keyed.sort(([sa, a], [sb, b]) => (sa < sb ? -1 : sa > sb ? 1 : a.y - b.y));
  return keyed.map(([, a]) => a);
}
