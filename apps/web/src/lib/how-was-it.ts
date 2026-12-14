/**
 * "How was it?" when you arrive (FEAT-93, D-number in DECISIONS.md). One tap that feeds the route's notes.
 *
 * Good: a good note on each stretch nobody had measured, and on the last stretch (the way in), because those are
 * where the next person's route is least sure. Mixed or bad: the note sheet opens on the route's stretches,
 * unmeasured first, so the person says where.
 */
import type { NoteSentiment, NoteTarget, Stretch, UserNote } from "@causeway/graph";
import type { StreetBand } from "./street-bands";

export interface ArrivalAbout {
  target: Extract<NoteTarget, { kind: "way" }>;
  lon: number;
  lat: number;
}

const about = (s: Stretch, graphBuiltAt: string): ArrivalAbout => {
  const mid = s.points[Math.floor(s.points.length / 2)] ?? s.points[0] ?? [0, 0];
  return { target: { kind: "way", name: s.name, osmWayIds: s.osmWayIds, edgeIds: s.edgeIds, graphBuiltAt }, lon: mid[0], lat: mid[1] };
};

/** Stretches that share an edge with a band nobody has measured. */
function unmeasured(stretches: readonly Stretch[], bands: readonly StreetBand[]): Set<Stretch> {
  const unknown = new Set(bands.filter((b) => b.state === "unknown").flatMap((b) => b.edgeIds));
  return new Set(stretches.filter((s) => s.edgeIds.some((e) => unknown.has(e))));
}

/** The stretches a one-tap "Good" speaks for: the unmeasured ones in route order, then the way in. */
export function goodTargets(stretches: readonly Stretch[], bands: readonly StreetBand[], graphBuiltAt: string): ArrivalAbout[] {
  const out = stretches.filter((s) => unmeasured(stretches, bands).has(s));
  const last = stretches[stretches.length - 1];
  if (last && !out.includes(last)) out.push(last);
  return out.filter((s) => s.points.length).map((s) => about(s, graphBuiltAt));
}

/** What a mixed or bad answer can be about: unmeasured stretches first, then the rest, in route order. */
export function problemChoices(stretches: readonly Stretch[], bands: readonly StreetBand[], graphBuiltAt: string): ArrivalAbout[] {
  const u = unmeasured(stretches, bands);
  return [...stretches.filter((s) => u.has(s)), ...stretches.filter((s) => !u.has(s))].filter((s) => s.points.length).map((s) => about(s, graphBuiltAt));
}

/** The words a one-tap note carries. Notes need words (`noteProblem`), and these say only what the person told us. */
const GOOD_TEXT = "Got along it fine, on the way here.";

export function goodNotes(targets: readonly ArrivalAbout[], o: { author: string; city: string; at: string; id: () => string }): UserNote[] {
  const sentiment: NoteSentiment = "good";
  return targets.map((t) => ({ id: o.id(), author: o.author, city: o.city, target: t.target, lon: t.lon, lat: t.lat, sentiment, text: GOOD_TEXT, photo: null, at: o.at, mobility: null, ground: null }));
}

/** Where a one-tap note went, short enough to read at a glance: "Bruntsfield Terrace and 3 more streets". */
export function noteWhere(names: readonly string[]): string {
  const u = names.filter((x, i, a) => a.indexOf(x) === i);
  if (u.length <= 2) return u.join(" and ");
  return `${u[0]} and ${u.length - 1} more streets`;
}
