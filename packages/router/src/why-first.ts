/**
 * Why the first route leads when another looks better on its face (FEAT-115):
 * it is quicker, or has fewer unknowns, yet comes second. The router's own
 * costs hold the answer, so this only reads them: the one thing the other way
 * costs this person most more of, in plain words.
 */
import type { Reason } from "./cost.js";
import type { Route } from "./router.js";

/** What the other way has more of, by what the cost was for and whether it's known. Costs with no plain words are left out. */
const WORDS: Record<string, string> = {
  "incline:penalty": "is steeper",
  "incline:unknown": "has more slopes nobody has measured",
  "crossSlope:penalty": "leans sideways more",
  "surface:penalty": "has rougher ground",
  "surface:unknown": "has more ground nobody has described",
  "width:penalty": "has narrower pavements",
  "width:unknown": "has more pavements nobody has measured the width of",
  "pavement:penalty": "has more road with no pavement",
  "pavement:unknown": "has more streets where nobody has mapped the pavement or its kerbs",
  "kerb:penalty": "has more dropped kerbs nobody has checked",
  "kerb:unknown": "has more crossings where nobody has mapped the kerb",
  "crossing:penalty": "has harder crossings",
  "crossing:unknown": "has more crossings we know little about",
  "rest:penalty": "has fewer benches",
  "lit:penalty": "is darker",
  "noise:penalty": "has louder traffic",
  "cycles:penalty": "shares more of its path with bikes",
  "gritted:penalty": "has more ground that isn't gritted",
  "gust:penalty": "crosses more open bridge in the wind",
  "station:unknown": "uses a station we can't confirm is step-free",
  "bus-space:penalty": "relies more on a free wheelchair space",
};

/** Below this many seconds of cost the difference is noise, and we say nothing rather than guess. */
const MIN_S = 10;

function tally(r: Route): Map<string, number> {
  const out = new Map<string, number>();
  const add = (x: Reason) => {
    if (!Number.isFinite(x.seconds) || !x.seconds) return;
    const k = `${x.attr}:${x.kind}`;
    out.set(k, (out.get(k) ?? 0) + x.seconds);
  };
  for (const s of r.steps) {
    s.eval.reasons.forEach(add);
    s.nodeEval.reasons.forEach(add);
  }
  return out;
}

/** What counted most against `other` beside `first`: "is steeper". Null when nothing we can name did. */
export function whyFirst(first: Route, other: Route): string | null {
  const [a, b] = [tally(first), tally(other)];
  let best: { words: string; s: number } | null = null;
  for (const [k, s] of b) {
    const words = WORDS[k];
    const more = s - (a.get(k) ?? 0);
    if (words && more >= MIN_S && (!best || more > best.s)) best = { words, s: more };
  }
  return best?.words ?? null;
}
