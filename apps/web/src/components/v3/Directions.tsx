"use client";
/**
 * The bolder v3 directions (FEAT-88), for Richard to pick from. Exploration only: drawn with `?v3&v3dir=line|signal|street`.
 *
 * - line: the route as a transit line diagram, lengths to scale. Paper and ink; the one colour on screen is the
 *   stretch that decides the verdict (Vignelli, MTA 2025, Komoot).
 * - signal: the verdict is the whole screen, and the way reads as a departure board; the unknown row is inverted
 *   (Flighty, SBB, Nothing OS).
 * - street: the map stays the hero. A short sheet holds the answer and one bar, the route to scale, with the stone
 *   on the stretch that matters (Apple Maps iOS 26, Google Maps 2025, Legible London).
 *
 * Every figure comes from `PlanResult` and the route's street bands, as in the approved v3.
 */
import { Bus, ChevronDown, CircleX } from "lucide-react";
import { formatDistance, type DistanceUnit } from "@causeway/profile";
import { useState, type CSSProperties, type ReactNode } from "react";
import { lightBand } from "@/lib/band-focus";
import type { V3Direction } from "@/lib/design-flag";
import type { PlannedRoute, PlanResult, RouteUnknown } from "@/lib/plan-types";
import { unknownFor } from "@/lib/street-way";
import { bandLabel, flagLine, routeVerdict } from "@/lib/route-verdict";
import type { StreetBand } from "@/lib/street-bands";
import { cn } from "@/lib/utils";
import { bandDistance } from "./band-distance";
import styles from "./directions.module.css";

type Verdict = "fits" | "unsure" | "nope";
const WORD: Record<Verdict, string> = { fits: "Fits", unsure: "Unsure", nope: "Doesn't fit" };
const STATE: Record<string, Verdict> = { passable: "fits", "passable-with-unknowns": "unsure", "not-passable": "nope", none: "nope" };

function Dist({ m, unit }: { m: number; unit: DistanceUnit }) {
  const { figure, unit: word } = bandDistance(m, unit);
  return (
    <span className={cn(styles.dist, "tabular")}>
      {figure}
      {word ? <small>{word}</small> : null}
    </span>
  );
}

/* ------------------------------------------------------------------ home */

/**
 * The trip as one line at the top of the home sheet (line, signal): where from, as what, when. It opens the trip
 * settings in place, as `TripSummary` does.
 */
export function DirTripHead(p: { dir: V3Direction; deviceLabel: string; leave: string; ground: string; open: boolean; onToggle: () => void; controls: string; headingId: string }) {
  return (
    <h2 id={p.headingId} className={cn(styles.tripHead, styles[`tripHead_${p.dir}`])}>
      <button type="button" aria-expanded={p.open} aria-controls={p.controls} onClick={p.onToggle}>
        {p.dir === "line" ? <span aria-hidden className={styles.origin} /> : null}
        <span className={styles.tripWords}>
          <span>{p.leave === "now" ? "Leaving now" : `Leaving ${p.leave}`}, from here</span>
          <span>{p.ground}</span>
        </span>
        <ChevronDown aria-hidden className={cn("size-5 shrink-0 transition-transform", p.open && "rotate-180")} />
      </button>
    </h2>
  );
}

/** A saved or recent place on the home sheet, with its verdict from here when it has been checked. */
export function DirPlaceRow({ dir, title, sub, check }: { dir: V3Direction; title: string; sub: string; check?: { verdict: string; minutes: number | null } }) {
  const v = check ? STATE[check.verdict] ?? "nope" : null;
  return (
    <span className={cn(styles.place, styles[`place_${dir}`])} data-verdict={v ?? "none"}>
      {dir === "line" ? <span aria-hidden className={styles.stop} /> : null}
      {dir === "street" ? <span className={styles.plate}>{v ? WORD[v] : "Not checked"}</span> : null}
      <span className={styles.placeWords}>
        <span className={styles.placeTitle}>{title}</span>
        <span className={styles.placeSub}>{sub}</span>
      </span>
      {v ? (
        <span className={styles.placeAnswer}>
          {check?.minutes != null ? (
            <span className={cn(styles.placeMin, "tabular")}>
              {check.minutes}
              <small> min</small>
            </span>
          ) : null}
          {dir === "street" ? null : <span className={styles.placeWord}>{WORD[v]}</span>}
        </span>
      ) : null}
    </span>
  );
}

/* ----------------------------------------------------------------- route */

interface WayProps {
  dir: V3Direction;
  result: PlanResult;
  route: PlannedRoute | null;
  to: string;
  unit: DistanceUnit;
  /** The band the stone sits on, by its place in the list. */
  stoneAt: number | null;
  /** The stone, placed on `[data-stone-target]` by the caller. */
  stone: ReactNode;
  headingRef?: React.Ref<HTMLHeadingElement>;
  headingId: string;
  title: string;
  /** Notes, today's lines and the other ways. */
  rest: ReactNode;
  /** Another way that fits, when this one doesn't quite: offered under the answer. */
  better?: { id: string; minutes: number; title: string } | null;
  onSelect?: (id: string) => void;
  /** When you'd get there, "Arrive about 23:58", or when to leave to arrive by a time (D-114). */
  arrive?: string | null;
  /** When you're going: leave now, at a time, or arrive by one (D-114). Given, the arrival line opens it. */
  when?: ReactNode;
  /** Opens the report on an unmeasured stretch ("Tell us"). */
  onTellUs?: (u: RouteUnknown) => void;
  /** A street chosen by tap: lower the sheet so the map shows it. Not on keyboard focus, which keeps the sheet open. */
  onShowMap?: () => void;
}

export function DirWay(p: WayProps) {
  const verdict = routeVerdict(p.result, p.route);
  const v = verdict.stone as Verdict;
  const flag = flagLine(p.result, p.route, p.unit);
  const bands = p.route?.streetBands ?? [];
  const minutes = p.result.status === "ok" && p.route ? Math.round(p.route.summary.minutes) : null;
  const common = { ...p, v, flag, bands, minutes, word: verdict.word };
  return (
    <div className={cn(styles.way, styles[`way_${p.dir}`])} data-verdict={v}>
      {p.dir === "line" ? <LineWay {...common} /> : p.dir === "signal" ? <SignalWay {...common} /> : <StreetWay {...common} />}
      <div className={styles.rest}>{p.rest}</div>
    </div>
  );
}

type Inner = WayProps & { v: Verdict; flag: string | null; bands: StreetBand[]; minutes: number | null; word: string };

function Heading(p: Inner & { className?: string; children?: ReactNode }) {
  return (
    <h2 ref={p.headingRef} id={p.headingId} tabIndex={-1} className={p.className}>
      {p.children ?? p.to}
      {p.title ? <span className="sr-only">. {p.title}</span> : null}
    </h2>
  );
}

/* A: The Line ------------------------------------------------------------ */

/** Each stretch's height on the line: to scale, with a floor so a short street still holds its name. */
function scale(bands: StreetBand[]) {
  const walk = bands.filter((b) => b.state !== "ride").reduce((s, b) => s + b.m, 0) || 1;
  const k = 900 / walk;
  return (b: StreetBand) => (b.state === "ride" ? 96 : b.state === "blocked" ? 72 : Math.max(56, Math.min(640, b.m * k)));
}

function LineWay(p: Inner) {
  const h = scale(p.bands);
  return (
    <>
      <header className={styles.lineHead}>
        <Heading {...p} className={styles.lineDest} />
        <p className={styles.lineAnswer}>
          {p.minutes !== null ? (
            <span className={cn(styles.lineMin, "tabular")}>
              {p.minutes}
              <small>min</small>
            </span>
          ) : null}
          <span className={styles.lineWord}>{p.word}</span>
        </p>
        {p.flag ? <p className={styles.lineFlag}>{p.flag}</p> : null}
      </header>
      <div className={styles.lineWrap}>
        <ol role="list" aria-label="The way, street by street" className={styles.line}>
          <li className={styles.lineStart} aria-hidden>
            <span className={styles.lineName}>Your location</span>
          </li>
          {p.bands.map((b, i) => (
            <li key={i} data-state={b.state} style={{ "--h": `${h(b)}px` } as CSSProperties} className={styles.lineBand}>
              <span className="sr-only">{bandLabel(b, p.unit)}</span>
              <span aria-hidden className={styles.lineText}>
                <span className={styles.lineName}>
                  {b.state === "ride" ? <Bus className="mr-1 inline size-5 align-[-3px]" strokeWidth={2.4} /> : null}
                  {b.state === "blocked" ? <CircleX className="mr-1 inline size-5 align-[-3px]" strokeWidth={2.4} /> : null}
                  {b.name}
                </span>
                <span className={styles.lineCond}>{b.condition}</span>
              </span>
              {b.state === "measured" || b.state === "unknown" ? (
                <span aria-hidden className={styles.lineM}>
                  <Dist m={b.m} unit={p.unit} />
                </span>
              ) : null}
              {i === p.stoneAt ? <span aria-hidden data-stone-target className={styles.lineStone} /> : null}
            </li>
          ))}
          <li className={styles.lineEnd} aria-hidden>
            <span className={styles.lineName}>{p.to}</span>
          </li>
        </ol>
        {p.stone}
      </div>
    </>
  );
}

/* B: Signal -------------------------------------------------------------- */

function SignalWay(p: Inner) {
  const most = Math.max(1, ...p.bands.filter((b) => b.state !== "ride").map((b) => b.m));
  return (
    <>
      <header className={styles.sigHead}>
        <p className={styles.sigWord}>{p.word}.</p>
        <Heading {...p} className={styles.sigDest}>
          {p.to}
          {p.minutes !== null ? (
            <span className={cn(styles.sigMin, "tabular")}>
              {" "}
              {p.minutes} min
            </span>
          ) : null}
        </Heading>
        {p.flag ? <p className={styles.sigFlag}>{p.flag}</p> : null}
      </header>
      <div className={styles.sigBoardWrap}>
        <ol role="list" aria-label="The way, street by street" className={styles.sigBoard}>
          {p.bands.map((b, i) => (
            <li key={i} data-state={b.state} className={styles.sigRow}>
              <span className="sr-only">{bandLabel(b, p.unit)}</span>
              <span aria-hidden className={styles.sigName}>
                {b.state === "ride" ? <Bus className="mr-1.5 inline size-6 align-[-3px]" strokeWidth={2.6} /> : null}
                {b.name}
                <small>{b.condition}</small>
                {b.state === "measured" || b.state === "unknown" ? <i className={styles.sigScale} style={{ width: `${Math.max(3, (b.m / most) * 100)}%` }} /> : null}
              </span>
              <span aria-hidden className={styles.sigRight}>
                {i === p.stoneAt ? <span data-stone-target className={styles.sigStone} /> : null}
                {b.state === "ride" ? <b>Ride</b> : b.state === "blocked" ? <b>Blocked</b> : <Dist m={b.m} unit={p.unit} />}
              </span>
            </li>
          ))}
        </ol>
        {p.stone}
      </div>
    </>
  );
}

/* C: On the street ------------------------------------------------------- */

function StreetWay(p: Inner) {
  const walk = p.bands.filter((b) => b.state !== "ride").reduce((s, b) => s + b.m, 0);
  const known = p.bands.filter((b) => b.state === "measured").reduce((s, b) => s + b.m, 0);
  const most = Math.max(1, ...p.bands.filter((b) => b.state !== "ride").map((b) => b.m));
  // The unknown metres from the bands themselves, so the sentence and the rows agree (SMALL-31).
  const unknownM = p.bands.filter((b) => b.state === "unknown").reduce((s, b) => s + b.m, 0);
  const say = p.v === "unsure" && unknownM ? `${formatDistance(unknownM, p.unit, { precise: true })} nobody has measured` : p.flag;
  // A stretch lit on the map (FEAT-96, through FEAT-74's `lightBand`): the board row, the bar and the map agree.
  // It stays lit while the sheet moves (which takes focus away) until another street is chosen.
  const [lit, setLit] = useState<number | null>(null);
  const light = (i: number | null) => {
    setLit(i);
    lightBand(i === null ? null : (p.bands[i]?.edgeIds ?? null));
  };
  const unknowns = p.route?.unknowns ?? [];
  // When you're going (D-114): folded under the arrival line, which opens it, as journey planners do.
  const [whenOpen, setWhenOpen] = useState(false);
  return (
    <>
      <header className={styles.stHead}>
        <p className={styles.stWord}>{p.word}</p>
        <Heading {...p} className={styles.stDest}>
          {p.to}
          {p.minutes !== null ? <span className="tabular">, {p.minutes} min</span> : null}
        </Heading>
        {p.minutes !== null && p.arrive ? (
          p.when ? (
            <button type="button" aria-expanded={whenOpen} aria-controls="v3-when" onClick={() => setWhenOpen((o) => !o)} className={cn(styles.stArrive, styles.stWhen, "tabular")}>
              {p.arrive}
              <ChevronDown aria-hidden className={cn("size-5 shrink-0", whenOpen && "rotate-180")} />
            </button>
          ) : (
            <p className={cn(styles.stArrive, "tabular")}>{p.arrive}</p>
          )
        ) : null}
        {p.when ? (
          <div id="v3-when" hidden={!whenOpen} className={styles.stWhenPanel}>
            {p.when}
          </div>
        ) : null}
      </header>
      <div aria-hidden className={styles.stBarWrap}>
        <div className={styles.stBar}>
          {p.bands.map((b, i) => (
            <span
              key={i}
              data-state={b.state}
              data-lit={lit === i ? "" : undefined}
              style={{ flexGrow: b.state === "ride" ? Math.max(40, walk * 0.12) : Math.max(1, b.m) }}
              className={styles.stSeg}
              onClick={() => b.edgeIds.length && light(lit === i ? null : i)}
            />
          ))}
        </div>
        <p className={styles.stEnds}>
          <span>Here</span>
          <span>{p.to}</span>
        </p>
      </div>
      <p className={styles.stSum}>
        {say ? <b>{say}. </b> : null}
        {walk ? `${Math.round((known / walk) * 100)}% of the way measured for your chair.` : null}
      </p>
      {p.better && p.onSelect ? (
        <button type="button" className={styles.stBetter} onClick={() => p.onSelect!(p.better!.id)}>
          <span className={styles.plateFits}>Fits</span>
          <span className="min-w-0 flex-1">
            <b>Another way fits</b>
            <span className="block text-sm">
              {p.better.title}, {p.better.minutes} min
              {p.minutes !== null && p.better.minutes > p.minutes ? `, ${p.better.minutes - p.minutes} min longer` : ""}
            </span>
          </span>
        </button>
      ) : null}
      <div className={styles.stBoardWrap}>
        <ol
          role="list"
          aria-label="The way, street by street. Choose a street to see it on the map."
          className={styles.stBoard}
        >
          {p.bands.map((b, i) => {
            const row = (
              <>
                <span className="sr-only">{bandLabel(b, p.unit)}</span>
                <span aria-hidden className={styles.stName}>
                  {b.state === "ride" ? <Bus className="mr-1.5 inline size-5 align-[-3px]" strokeWidth={2.6} /> : null}
                  {b.state === "blocked" ? <CircleX className="mr-1.5 inline size-5 align-[-3px]" strokeWidth={2.6} /> : null}
                  {b.name}
                  <small>{b.condition}</small>
                  {b.state === "measured" || b.state === "unknown" ? <i className={styles.stScale} style={{ width: `${Math.max(3, (b.m / most) * 100)}%` }} /> : null}
                </span>
                <span aria-hidden className={styles.stRight}>
                  {i === p.stoneAt ? <span data-stone-target className={styles.stStone} /> : null}
                  {b.state === "ride" ? <b>Ride</b> : b.state === "blocked" ? <b>Blocked</b> : <Dist m={b.m} unit={p.unit} />}
                </span>
              </>
            );
            const tell = b.state === "unknown" && p.onTellUs ? unknownFor(b, unknowns) : null;
            return (
              <li key={i} data-state={b.state} data-lit={lit === i ? "" : undefined} className={styles.stRow}>
                {b.edgeIds.length ? (
                  <button
                    type="button"
                    aria-pressed={lit === i}
                    className={styles.stRowBtn}
                    onFocus={(e) => e.currentTarget.matches(":focus-visible") && light(i)}
                    onClick={(e) => {
                      if (e.detail > 0 && p.onShowMap) {
                        // Lower the sheet first, and light the street once it has settled, so the map's own
                        // response to the sheet doesn't cut short the move to the street.
                        setLit(i);
                        p.onShowMap();
                        window.setTimeout(() => light(i), 450);
                      } else light(i);
                    }}
                  >
                    {row}
                  </button>
                ) : (
                  <div className={styles.stRowBtn}>{row}</div>
                )}
                {tell ? (
                  <button type="button" className={styles.stTell} onClick={() => p.onTellUs!(tell)}>
                    Tell us what {b.names?.length ? "they're" : "it's"} like<span className="sr-only">: {b.name}</span>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ol>
        {p.stone}
      </div>
    </>
  );
}
