/**
 * The search's word rules and first-letter lists, kept apart from search.ts so the lists can be built
 * in a worker (SPEED-33) with exactly the rules the page uses.
 */

// Plain ASCII has no accents to strip, so it skips the costly NFD step (SPEED-29). Same output either way.
const ASCII = /^[\x00-\x7f]*$/;
export const norm = (s: string) =>
  (ASCII.test(s) ? s : s.normalize("NFD").replace(/[̀-ͯ]/g, ""))
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** An entry's search words: its name and extra words. */
export const wordsOf = (name: string, extra: string) => norm(`${name} ${extra}`).split(" ");
/** Its name's words run together, so "grass market" finds "Grassmarket". */
export const joinedOf = (name: string) => norm(name).replace(/ /g, "");

/** Entry positions, in order, by the first one and two letters of each search word and of each run-together name. */
export interface BucketLists {
  words: Map<string, ArrayLike<number>>;
  joined: Map<string, ArrayLike<number>>;
}

export function computeBuckets(n: number, words: (i: number) => string[], joined: (i: number) => string): { words: Map<string, number[]>; joined: Map<string, number[]> } {
  const b = { words: new Map<string, number[]>(), joined: new Map<string, number[]>() };
  const put = (m: Map<string, number[]>, k: string, i: number) => {
    const list = m.get(k);
    if (!list) m.set(k, [i]);
    else if (list[list.length - 1] !== i) list.push(i);
  };
  for (let i = 0; i < n; i++) {
    for (const w of words(i)) {
      if (!w) continue;
      put(b.words, w.slice(0, 1), i);
      if (w.length > 1) put(b.words, w.slice(0, 2), i);
    }
    const j = joined(i);
    if (j) {
      put(b.joined, j.slice(0, 1), i);
      if (j.length > 1) put(b.joined, j.slice(0, 2), i);
    }
  }
  return b;
}

/** What the page sends the worker: each entry's name and extra words, or its words and run-together name ready made. */
export type BucketSource = [name: string, extra: string] | [words: string[], joined: string];

export type PackedBuckets = { words: [string, Int32Array][]; joined: [string, Int32Array][] };

/** Builds the lists from sources, as typed arrays that move to the page without copying. */
export function bucketsFromSources(src: BucketSource[]): PackedBuckets {
  const b = computeBuckets(
    src.length,
    (i) => {
      const s = src[i]!;
      return Array.isArray(s[0]) ? s[0] : wordsOf(s[0], s[1] as string);
    },
    (i) => {
      const s = src[i]!;
      return Array.isArray(s[0]) ? (s[1] as string) : joinedOf(s[0]);
    },
  );
  const pack = (m: Map<string, number[]>) => [...m].map(([k, v]) => [k, Int32Array.from(v)] as [string, Int32Array]);
  return { words: pack(b.words), joined: pack(b.joined) };
}
