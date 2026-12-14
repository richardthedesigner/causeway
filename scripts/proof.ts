/**
 * WIN-01, the proof (docs/plans/NORTH_STAR.md). For many trips in each city,
 * route the way a general map's step-free option gives (walking, no steps,
 * nothing else known about the person), then check every stretch of it
 * against each person's own limits. Count how often it crosses a mapped
 * barrier they can't pass, what the barriers are, and whether Causeway finds
 * a way that fits.
 *
 * Only mapped facts count as barriers: the router's exclusions. Inferred
 * kerbs and missing data are penalties or unknowns, never exclusions, so
 * they are counted apart as "not known".
 *
 *   pnpm proof            # 150 random trips per city, plus the acceptance journeys
 *   pnpm proof 40         # fewer trips, for a quick look
 *
 *   pnpm proof --json     # also every trip and barrier, docs/research/proof.json (not committed)
 *
 * Writes docs/research/proof.md.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { GraphNode } from "@causeway/graph";
import { PRESETS, type MobilityPreset, type Profile } from "@causeway/profile";
import { evaluateEdge, evaluateNode, summarise, type Route, type Router } from "@causeway/router";
import { AREAS, PERF_CONDITIONS, ROOT, loadCity } from "./perf.js";

const c = PERF_CONDITIONS;
const TRIPS = Number(process.argv.slice(2).find((a) => /^\d+$/.test(a)) ?? 150);
/** `--json`: also write every trip and barrier (about 1 MB, not committed). */
const JSON_OUT = process.argv.includes("--json");
const MIN_M = 300;
const MAX_M = 1500;

/** The people the proof is for: the presets whose limits a step-free general route doesn't cover. */
const PROOF_PRESETS: MobilityPreset[] = ["manual-wheelchair", "manual-wheelchair-companion", "powerchair", "mobility-scooter", "rollator", "pram"];

/** A general map's step-free walking option: no steps, and nothing else about the person. */
const GENERAL_STEP_FREE: Profile = { ...PRESETS.walking, label: "General map, step-free", maxSteps: 0, escalators: false, buses: false };

/** Buses off for everyone: this compares the ground under your wheels, not who may board a bus. Trains stay (London). */
const person = (key: MobilityPreset): Profile => ({ ...PRESETS[key], buses: false });

/** Plain words for the router's barrier keys. */
const BARRIER: Record<string, string> = {
  incline: "too steep",
  kerb: "kerb too high",
  width: "too narrow",
  surface: "surface",
  camber: "cross-slope",
  crossslope: "cross-slope",
  steps: "steps",
  boarding: "step or gap onto the train",
  live: "closed now",
  wheelchair: "mapped as not wheelchair accessible",
  escalator: "escalator only",
};
const word = (attr: string) => BARRIER[attr] ?? attr;

/** Same seed, same trips: results can be compared from run to run. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R = 6371000;
function metres(a: GraphNode, b: GraphNode) {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const WALKED = new Set(["sidewalk", "footway", "pedestrian", "street_proxy", "crossing", "ramp", "path", "living_street"]);

/** Nodes on walked ground, for random trips. */
function walkNodes(router: Router): GraphNode[] {
  const out: GraphNode[] = [];
  for (const [id, arcs] of router.out) if (arcs.some((a) => WALKED.has(a.edge.kind))) out.push(router.nodes.get(id)!);
  return out.sort((a, b) => a.id - b.id);
}

interface Barrier {
  attr: string;
  what: string;
  detail: string;
  where: string;
  /** Length of the stretch it's on; 0 for a point (a kerb). */
  lengthM: number;
}

/** Slopes on stretches shorter than this are where LiDAR is least sure (bridges, decks, building edges). */
const SHORT_M = 15;
/** A barrier that holds even if the short-stretch slopes are LiDAR noise. */
const firm = (b: Barrier) => !(b.attr === "incline" && b.lengthM > 0 && b.lengthM < SHORT_M);

/** Every mapped barrier on a route for this person, and how many metres of it we can't judge for them. */
function barriersFor(route: Route, p: Profile, router: Router): { barriers: Barrier[]; unknownM: number } {
  const barriers: Barrier[] = [];
  let unknownM = 0;
  for (const s of route.steps) {
    const ev = evaluateEdge(s.edge, s.forward, p, c, router.edgeContext(s.edge.id));
    const nv = evaluateNode(s.node, s.edge.kind === "crossing", p, c);
    const where = s.edge.name && !s.edge.nameInferred ? s.edge.name : s.edge.kind === "crossing" ? "a crossing" : "a path";
    for (const r of ev.reasons) if (r.kind === "excluded") barriers.push({ attr: r.attr, what: word(r.attr), detail: r.detail, where, lengthM: Math.round(s.edge.lengthM) });
    for (const r of nv.reasons) if (r.kind === "excluded") barriers.push({ attr: r.attr, what: word(r.attr), detail: r.detail, where, lengthM: 0 });
    if (ev.cost !== Infinity && nv.cost !== Infinity && (ev.passable === "unknown" || nv.passable === "unknown")) unknownM += s.edge.lengthM;
  }
  return { barriers, unknownM };
}

interface Trip {
  area: string;
  id: string;
  generalM: number;
  /** Per preset. */
  people: Record<string, { barriers: Barrier[]; unknownM: number; causeway: "fits" | "fits-with-unknowns" | "none"; causewayM: number | null }>;
}

function runArea(area: string, journeys: { id: string; from: { lon: number; lat: number }; to: { lon: number; lat: number } }[]): Trip[] {
  const { router } = loadCity(area);
  const nodes = walkNodes(router);
  const rand = mulberry32(20261213);
  const pairs: { id: string; from: GraphNode; to: GraphNode }[] = journeys.map((j) => ({
    id: j.id,
    from: router.snap(j.from.lon, j.from.lat, GENERAL_STEP_FREE, c),
    to: router.snap(j.to.lon, j.to.lat, GENERAL_STEP_FREE, c),
  }));
  for (let tries = 0, n = 0; n < TRIPS && tries < TRIPS * 50; tries++) {
    const a = nodes[Math.floor(rand() * nodes.length)]!;
    const b = nodes[Math.floor(rand() * nodes.length)]!;
    const d = metres(a, b);
    if (d < MIN_M || d > MAX_M) continue;
    pairs.push({ id: `random-${++n}`, from: a, to: b });
  }
  const trips: Trip[] = [];
  for (const pr of pairs) {
    const general = router.route(pr.from, pr.to, GENERAL_STEP_FREE, c);
    if (!general) continue;
    const trip: Trip = { area, id: pr.id, generalM: Math.round(general.lengthM), people: {} };
    for (const key of PROOF_PRESETS) {
      const p = person(key);
      const { barriers, unknownM } = barriersFor(general, p, router);
      const mine = router.route(pr.from, pr.to, p, c);
      const s = mine ? summarise(mine, c.now) : null;
      trip.people[key] = {
        barriers,
        unknownM: Math.round(unknownM),
        causeway: !mine ? "none" : s!.unknownM > 0 ? "fits-with-unknowns" : "fits",
        causewayM: mine ? Math.round(mine.lengthM) : null,
      };
    }
    trips.push(trip);
  }
  return trips;
}

const pct = (n: number, d: number) => (d ? `${Math.round((100 * n) / d)}%` : "n/a");
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

function report(all: Trip[]): string {
  const lines: string[] = [];
  const when = new Date().toISOString().slice(0, 10);
  lines.push("# The proof: how often a general map's step-free route doesn't fit");
  lines.push("");
  lines.push(`WIN-01. Made by \`pnpm proof\` on ${when}, from the committed snapshots, with no live data. ${TRIPS} random trips of ${MIN_M} m to ${MAX_M} m (straight line) in each area, plus the acceptance journeys. Same seed every run.`);
  lines.push("");
  lines.push("How it works. For each trip we take the route a general map's step-free option would give: walking, avoiding steps, knowing nothing else about the person. Then we check every stretch of it against each person's limits (the app's presets). A barrier is a mapped fact the person can't pass: a kerb mapped higher than they can mount, a slope measured from LiDAR steeper than their limit, a width or surface they can't use. Missing data is never counted as a barrier; it is counted apart as \"not known\".");
  lines.push("");
  lines.push("Buses are left out for everyone, so this compares the ground under your feet or wheels. Trains stay in, so London's step and gap onto the train counts.");
  lines.push("");
  lines.push(`LiDAR slopes are least sure on short stretches: bridges, raised decks and building edges can read as a sudden drop. So each table also gives the share with slopes on stretches under ${SHORT_M} m left out.`);
  lines.push("");
  lines.push("What this does and doesn't show. It shows how often the obvious step-free way crosses ground our data says this person can't pass. It doesn't show what Google itself returns (we can't run Google's router), and it doesn't show the ground is as mapped: that needs testers (WIN-02). The presets' limits are estimates until RES-01 checks them.");
  lines.push("");
  lines.push("How slopes are judged (D-113). A stretch is too steep when its steepest 10 m is over the person's limit. The 10 m is the standards' own scale: Approved Document M (Table 1.1) and BS 8300-1:2018 allow a 1 in 20 ramp for 10 m between landings, and 1 in 12 for only 2 m, and Inclusive Mobility (2021, section 4.3) calls 1 in 12 the absolute maximum. Two things keep LiDAR from overstating it:");
  lines.push("");
  lines.push("- **Not sure is not a barrier (RES-13).** A reading only just over the limit is within what LiDAR can tell apart: we take 10 cm of height error between two nearby points, which is 1 point of gradient over 10 m and 2 points over 5 m. Inside that margin the stretch counts as not known, never as a barrier.");
  lines.push("- **A change of level is not a slope (DATA-36).** Where a deck, podium, quay or retaining wall meets lower ground, the model steps from one level to the other, and a footway over it reads as a short, very steep pitch. Where the steepest 10 m is steeper than 1 in 12, climbs at least 0.5 m (one ramp flight's limit), and the 50 m of line around it has under a quarter of its gradient, we mark the stretch not known: it may be a ramp, steps or nothing. So is a bridge interpolated steeper than 1 in 12. A real steep pitch under about 12.5 m with level ground either side looks the same, so it is not known too.");
  lines.push("");
  lines.push("The 10 cm, the 50 m and the quarter are our calibration, not a standard; testers check them (RES-14). Before these rules (2026-12-13) the manual wheelchair figures were 77% in Edinburgh, 77% in Newcastle and 66% in London. The slope limits are still each preset's estimate until RES-01, and testers should check the named streets below first (WIN-02).");
  lines.push("");
  for (const area of [...new Set(all.map((t) => t.area))]) {
    const trips = all.filter((t) => t.area === area);
    lines.push(`## ${area} (${trips.length} trips)`);
    lines.push("");
    lines.push("| Who | The step-free way crosses a barrier for them | Leaving out slopes on stretches under 15 m | Of those, Causeway finds a way that fits | Of those, no way fits and Causeway says so | Causeway's way is longer by (median) | Share of the step-free way we can't judge for them (median) | Commonest barriers |");
    lines.push("|---|---|---|---|---|---|---|---|");
    for (const key of PROOF_PRESETS) {
      const rows = trips.map((t) => ({ t, x: t.people[key]! }));
      const blocked = rows.filter((r) => r.x.barriers.length);
      const firmly = rows.filter((r) => r.x.barriers.some(firm));
      const rescued = blocked.filter((r) => r.x.causeway !== "none");
      const longer = median(rescued.map((r) => (r.x.causewayM ?? 0) - r.t.generalM));
      const unknownShare = median(rows.map((r) => (r.t.generalM ? r.x.unknownM / r.t.generalM : 0)));
      const kinds = new Map<string, number>();
      for (const r of blocked) for (const w of new Set(r.x.barriers.map((b) => b.what))) kinds.set(w, (kinds.get(w) ?? 0) + 1);
      const top = [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w, n]) => `${w} (${n})`).join(", ");
      lines.push(
        `| ${PRESETS[key].label} | ${blocked.length} of ${rows.length} (${pct(blocked.length, rows.length)}) | ${pct(firmly.length, rows.length)} | ${rescued.length} of ${blocked.length} (${pct(rescued.length, blocked.length)}) | ${blocked.length - rescued.length} | ${longer === null ? "n/a" : `${longer} m`} | ${unknownShare === null ? "n/a" : `${Math.round(unknownShare * 100)}%`} | ${top || "none"} |`,
      );
    }
    lines.push("");
    // The streets that stop people most often, for testers to check first (WIN-02).
    const streets = new Map<string, { n: number; what: Set<string> }>();
    for (const t of trips)
      for (const key of PROOF_PRESETS)
        for (const b of t.people[key]!.barriers) {
          if (b.where === "a path" || b.where === "a crossing") continue;
          const s = streets.get(b.where) ?? { n: 0, what: new Set() };
          s.n++;
          s.what.add(b.what);
          streets.set(b.where, s);
        }
    const worst = [...streets].sort((a, b) => b[1].n - a[1].n).slice(0, 5);
    if (worst.length) {
      lines.push(`Named streets that stop people most often here, to check on the ground first: ${worst.map(([n, s]) => `${n} (${[...s.what].join(", ")})`).join("; ")}.`);
      lines.push("");
    }
  }
  return lines.join("\n");
}

const all: Trip[] = [];
for (const a of AREAS) {
  const t0 = performance.now();
  all.push(...runArea(a.area, a.journeys));
  process.stderr.write(`${a.area}: ${Math.round((performance.now() - t0) / 1000)} s\n`);
}
if (JSON_OUT) writeFileSync(join(ROOT, "docs/research/proof.json"), JSON.stringify(all, null, 1) + "\n");
writeFileSync(join(ROOT, "docs/research/proof.md"), report(all) + "\n");
process.stderr.write(`Wrote docs/research/proof.md${JSON_OUT ? " and docs/research/proof.json" : ""}\n`);
