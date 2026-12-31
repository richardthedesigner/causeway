"use client";
import type { DistanceUnit } from "@causeway/profile";
import { formatDistance } from "@causeway/profile";
import { Bus, ChevronDown, ChevronLeft, CircleX, Volume2 } from "lucide-react";
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { VerdictPill, type VerdictKind } from "@/components/RouteStrip";
import type { NextBuses } from "@/components/BusDepartures";
import { boardRows, foldedRow, rideTimes } from "@/lib/board-rows";
import { lightBand } from "@/lib/band-focus";
import { sourceFull, sourceShort, wantsRecheck } from "@/lib/band-source";
import type { PlannedRoute, PlanResult, RouteUnknown } from "@/lib/plan-types";
import { bandLabel, flagLine, momentLine, noteLine, readAloud, routeVerdict } from "@/lib/route-verdict";
import type { pinGaps } from "@/lib/pin-gaps";
import type { StreetBand } from "@/lib/street-bands";
import { unknownFor } from "@/lib/street-way";
import { cn } from "@/lib/utils";
import { bandDistance } from "./band-distance";
import { Stone } from "./Stone";
import type { StoneState } from "./stone-image";
import { journeyKey, stoneTarget } from "./stone-place";
import styles from "./routeway.module.css";

/** The stone's renders are 676 by 550. */
const RATIO = 550 / 676;

/**
 * The stone on the stretch that decides the verdict, measured from its slot after layout and again whenever the board
 * changes size. Goes beside the board, inside a positioned box.
 */
function PlacedStone({ state, layoutKey }: { state: StoneState; layoutKey: string }) {
  const self = useRef<HTMLSpanElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const root = self.current?.parentElement;
    if (!root) return;
    const place = () => {
      const t = root.querySelector("[data-stone-target]")?.getBoundingClientRect();
      if (!t) return setBox(null);
      const a = root.getBoundingClientRect();
      const w = Math.max(0, Math.floor(Math.min(t.width, t.height / RATIO)));
      setBox({ x: t.left - a.left + (t.width - w) / 2, y: t.top - a.top + (t.height - w * RATIO) / 2, w });
    };
    place();
    const seen = new ResizeObserver(place);
    seen.observe(root);
    return () => seen.disconnect();
  }, [layoutKey]);
  return (
    <span ref={self} className={styles.placed} style={box ? { left: box.x, top: box.y } : undefined}>
      {box && box.w > 0 ? <Stone state={state} size={box.w} /> : null}
    </span>
  );
}

export interface OtherWay {
  id: string;
  title: string;
  minutes: number;
  /** "1.2 km, max 5%". */
  meta: string;
  verdict: VerdictKind;
  /** The way to scale, drawn small when it doesn't plainly fit. */
  bands: StreetBand[];
  /** Unknown metres by the router's count, for a way with no stretch that is mostly unknown. */
  unknownM: number;
  /** Quicker or better known than the first, yet second: what counted against it, "is steeper" (FEAT-115). */
  behind: string | null;
}

interface Props {
  result: PlanResult;
  /** The route on show: the selected route, or the closest route when nothing fits. */
  route: PlannedRoute | null;
  /** The destination's name. */
  to: string;
  /** The route's title for screen readers ("Best for you"); empty when nothing fits. */
  title: string;
  unit: DistanceUnit;
  /** The journey on screen: where it starts and ends (place ids). */
  fromId: string;
  toId: string;
  planning: boolean;
  /** Phones: Back, Read aloud and GO in a bar at the bottom of the screen. Otherwise they sit under the answer. */
  pinned: boolean;
  onStart: () => void;
  /** Back to the search. */
  onBack: () => void;
  /** Drop the sheet to half, so a street chosen on the board shows on the map. */
  onSheetHalf?: () => void;
  others: OtherWay[];
  onSelect: (id: string) => void;
  /** What changed the route or needs doing, placed under the board. */
  lines?: ReactNode;
  /** When you'd get there, "Arrive about 23:58", or when to leave to arrive by a time (D-114). */
  arrive?: string | null;
  /** When you're going, opened from the arrival line (D-114). */
  when?: ReactNode;
  /** Live departures, where there are any (FEAT-116). */
  nextBuses: NextBuses;
  /** This person rides in the bus's wheelchair space. */
  wheelchair: boolean;
  /** The slope this person finds easy: short streets under it share a row (FEAT-117). */
  comfortPct: number;
  /** Opens the report on a stretch: one nobody has measured, or one last checked a while ago. */
  onReportWhatsThere?: (u: RouteUnknown) => void;
  /** Where the mapped way stops short of either pin. */
  gaps: ReturnType<typeof pinGaps>;
  /** The way ends at a gate, with the pin somewhere in the park past it. */
  gate?: boolean;
  /** Nothing fits, but some of the way does: go as far as it does, in GO's place. */
  onClosest?: () => void;
  /** Nothing fits: "What you can do". */
  whatYouCanDo?: ReactNode;
}

/**
 * The route result in design v3: On the street (D-093). The map is the hero; the sheet holds the answer as a plate, one
 * bar with the way to scale, and a board with a row a street. The stone sits on the stretch that decides it.
 */
export function RouteWay(p: Props) {
  const { result, route, unit } = p;
  const verdict = routeVerdict(result, route);
  const bands = route?.streetBands ?? [];
  const at = stoneTarget(bands, verdict.stone);
  const minutes = result.status === "ok" && route ? Math.round(route.summary.minutes) : null;
  const note = noteLine(result, route);
  const better = verdict.stone === "fits" ? null : p.others.find((o) => o.verdict === "passable");
  const walk = bands.filter((b) => b.state !== "ride").reduce((s, b) => s + b.m, 0);
  const rides = bands.some((b) => b.state === "ride");
  const known = bands.filter((b) => b.state === "measured").reduce((s, b) => s + b.m, 0);
  // The unknown metres from the bands themselves, so the sentence and the rows agree (SMALL-31).
  const unknownM = bands.filter((b) => b.state === "unknown").reduce((s, b) => s + b.m, 0);
  const say = verdict.stone === "unsure" && unknownM ? `${formatDistance(unknownM, unit, { precise: true })} nobody has measured` : flagLine(result, route, unit);

  // The way starts and ends on the nearest path we know. What's between that and the pin is nobody's to vouch for.
  const about = (m: number) => `About ${formatDistance(m, unit)}`;
  const { start, end } = p.gaps;
  const gapWords = start && end ? `${about(start.m)} at the start and ${about(end.m).toLowerCase()} at the end aren't checked.` : start ? `${about(start.m)} at the start isn't checked.` : end ? `${about(end.m)} at the end isn't checked.` : null;

  // Fits is said of the way we know. Where it stops short of a pin, the plate beside it says so: the green word alone
  // would vouch for ground nobody has checked (FEAT-120).
  const m = (x: number) => formatDistance(x, unit);
  const but = verdict.stone !== "fits" ? null : start && end ? `First ${m(start.m)} and last ${m(end.m)} not checked` : start ? `First ${m(start.m)} not checked` : end ? `Last ${m(end.m)} not checked` : null;

  // While a new journey is planned, the result on hand is the last journey's: never show it as this one's answer.
  const journey = journeyKey(p.fromId, p.toId);
  const [shown, setShown] = useState<string | null>(null);
  if (shown !== journey && !p.planning) setShown(journey);
  const waiting = shown !== journey && p.planning;

  // A stretch lit on the map (FEAT-96, through FEAT-74's `lightBand`): the row, the bar and the map agree. It stays lit
  // while the sheet moves, which takes focus away, until another street is chosen or the route changes.
  const [lit, setLit] = useState<{ route: string | undefined; i: number } | null>(null);
  const litAt = lit && lit.route === route?.id ? lit.i : null;
  const light = (i: number | null) => {
    setLit(i === null ? null : { route: route?.id, i });
    lightBand(i === null ? null : (bands[i]?.edgeIds ?? null));
  };
  useEffect(() => () => lightBand(null), [route?.id]);

  // When you're going (D-114): folded under the arrival line, which opens it, as journey planners do.
  const [whenOpen, setWhenOpen] = useState(false);

  // The bar sits over the end of the sheet. Pad the list by the bar's height, so the last lines (the map's credits among
  // them) scroll up above it, by finger or by keyboard focus (FEAT-69).
  const section = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroller = section.current?.closest<HTMLElement>("[data-route-panel]");
    const b = bar.current;
    if (!p.pinned || waiting || !scroller || !b) return;
    const pad = () => {
      scroller.style.paddingBottom = scroller.style.scrollPaddingBottom = "";
      const cs = getComputedStyle(scroller);
      const [padding, scrollPadding] = [parseFloat(cs.paddingBottom) || 0, parseFloat(cs.scrollPaddingBottom) || 0];
      scroller.style.paddingBottom = `${padding + b.offsetHeight}px`;
      scroller.style.scrollPaddingBottom = `${scrollPadding + b.offsetHeight}px`;
    };
    pad();
    const seen = new ResizeObserver(pad);
    seen.observe(b);
    return () => {
      seen.disconnect();
      scroller.style.paddingBottom = scroller.style.scrollPaddingBottom = "";
    };
  }, [p.pinned, waiting]);

  // The answer, said when it arrives and again when it changes: set after mount, or screen readers miss it.
  const answer = waiting ? "" : `${verdict.word}. ${momentLine(result, p.to, route)}.${but ? ` ${but}.` : ""}`;
  const [said, setSaid] = useState("");
  useEffect(() => setSaid(answer), [answer]);

  const [canSpeak, setCanSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    setCanSpeak("speechSynthesis" in window);
    return () => {
      if ("speechSynthesis" in window) speechSynthesis.cancel();
    };
  }, []);
  const read = () => {
    speechSynthesis.cancel();
    if (speaking) return setSpeaking(false);
    const u = new SpeechSynthesisUtterance([readAloud(result, p.to, route, unit), gapWords].filter(Boolean).join(" "));
    u.lang = "en-GB";
    u.onend = u.onerror = () => setSpeaking(false);
    speechSynthesis.speak(u);
    setSpeaking(true);
  };

  if (waiting)
    return (
      <p className="m-0 py-6 text-center text-muted" aria-live="polite">
        Working out routes for your limits…
      </p>
    );

  const actions = (
    <div ref={bar} data-v3-bar="" className={p.pinned ? styles.bar : styles.actions}>
      <button type="button" onClick={p.onBack} aria-label="Back to search" title="Back to search" className={styles.iconBtn}>
        <ChevronLeft aria-hidden className="size-7" strokeWidth={2.6} />
      </button>
      {canSpeak ? (
        <button type="button" onClick={read} aria-label="Read aloud" aria-pressed={speaking} title="Read aloud" className={styles.iconBtn}>
          <Volume2 aria-hidden className="size-6" strokeWidth={2.4} />
        </button>
      ) : null}
      {result.status === "ok" ? (
        <button type="button" onClick={p.onStart} className={styles.go}>
          GO
          {/* Never the same GO for a way we can't vouch for. */}
          {unknownM ? <small>{formatDistance(unknownM, unit, { precise: true })} unmeasured</small> : start || end ? <small>{formatDistance((start?.m ?? 0) + (end?.m ?? 0), unit)} not checked</small> : null}
        </button>
      ) : p.onClosest ? (
        <button type="button" onClick={p.onClosest} className={cn(styles.go, styles.goWords)}>
          Get as close as you can
          {unknownM ? <small>{formatDistance(unknownM, unit, { precise: true })} unmeasured</small> : null}
        </button>
      ) : null}
    </div>
  );

  return (
    <>
      <section ref={section} id="v3-way" aria-labelledby="v3-way-h" data-vaul-no-drag className={styles.way}>
        <header className={styles.gutter}>
          <p className={styles.answer}>
            <span className={styles.word} data-verdict={verdict.stone}>
              {verdict.word}
            </span>
            {but ? (
              <>
                <span className="sr-only">. </span>
                <span className={styles.but}>{but}</span>
              </>
            ) : null}
          </p>
          <h2 id="v3-way-h" tabIndex={-1} className={styles.dest}>
            {p.to}
            {minutes !== null ? <span className="tabular">, {minutes} min</span> : null}
            {p.title ? <span className="sr-only">. {p.title}</span> : null}
          </h2>
          {minutes !== null && p.arrive ? (
            <button type="button" aria-expanded={whenOpen} aria-controls="v3-when" onClick={() => setWhenOpen((o) => !o)} className={cn(styles.when, "tabular")}>
              {p.arrive}
              <ChevronDown aria-hidden className={cn("size-5 shrink-0", whenOpen && "rotate-180")} />
            </button>
          ) : null}
          <div id="v3-when" hidden={!whenOpen} className={styles.whenPanel}>
            {p.when}
          </div>
        </header>

        {bands.length ? (
          <div aria-hidden className={cn(styles.gutter, styles.barWrap)}>
            <div className={styles.scale}>
              {p.gaps.start ? <span className={styles.gap} style={{ flexGrow: p.gaps.start.m }} /> : null}
              {bands.map((b, i) => (
                <span
                  key={i}
                  data-state={b.state}
                  data-lit={litAt === i ? "" : undefined}
                  style={{ flexGrow: b.state === "ride" ? Math.max(40, walk * 0.12) : Math.max(1, b.m) }}
                  className={styles.seg}
                  onClick={() => b.edgeIds.length && light(litAt === i ? null : i)}
                >
                  {b.state === "ride" ? <Bus className="size-4" strokeWidth={2.6} /> : null}
                </span>
              ))}
              {p.gaps.end ? <span className={styles.gap} style={{ flexGrow: p.gaps.end.m }} /> : null}
            </div>
            <p className={styles.ends}>
              <span>Here</span>
              <span>{p.gate ? `A gate into ${p.to}` : p.to}</span>
            </p>
          </div>
        ) : null}
        <p className={cn(styles.gutter, styles.sum)}>
          {say ? <b>{say}. </b> : null}
          {walk ? `${Math.round((known / walk) * 100)}% of ${gapWords ? "the mapped way" : rides ? "the ground" : "the way"} is measured.${rides ? " Rides aren't drawn to scale." : ""}` : null}
          {gapWords && !but ? ` ${gapWords}` : null}
        </p>
        {better ? (
          <button type="button" className={styles.better} onClick={() => p.onSelect(better.id)}>
            <span className={styles.plate} data-verdict="fits">
              Fits
            </span>
            <span className="min-w-0 flex-1">
              <b>Another way fits</b>
              <span className="block text-sm">
                {better.title}, {better.minutes} min
                {minutes !== null && better.minutes > minutes ? `, ${better.minutes - minutes} min longer` : ""}
              </span>
            </span>
          </button>
        ) : null}
        {p.pinned ? null : actions}

        {bands.length ? (
          <div className={styles.boardWrap}>
            <Board key={route?.id} buses={route?.busLegs ?? []} nextBuses={p.nextBuses} wheelchair={p.wheelchair} comfortPct={p.comfortPct} bands={bands} unit={unit} stoneAt={at} lit={litAt} unknowns={route?.unknowns ?? []} onTell={p.onReportWhatsThere} onLight={light} onShowMap={p.onSheetHalf} />
            <PlacedStone state={verdict.stone} layoutKey={`${route?.id}:${at}:${bands.length}:${litAt}`} />
          </div>
        ) : null}

        <div className={cn(styles.gutter, styles.rest)}>
          {note ? <p className="m-0 text-sm text-muted">{note}</p> : null}
          {p.lines}
          {p.planning ? <p className="m-0 text-sm text-muted">Updating…</p> : null}
          {p.others.length ? (
            <ul aria-label="Other ways" className="m-0 list-none p-0">
              {p.others.map((o) => {
                const left = o.bands.filter((b) => b.state === "unknown").reduce((s, b) => s + b.m, 0) || Math.round(o.unknownM);
                return (
                <li key={o.id}>
                  <button type="button" onClick={() => p.onSelect(o.id)} className={styles.other}>
                    <span className="sr-only">Switch to </span>
                    <span className={cn(styles.otherMin, "tabular")}>{o.minutes} min</span>
                    <span className="min-w-0 flex-[1_1_9rem] [overflow-wrap:anywhere]">
                      <span className="block font-bold">{o.title}</span>
                      <span className="tabular block text-sm text-muted">
                        {o.meta}
                        {left ? `, ${formatDistance(left, unit, { precise: true })} unmeasured` : ""}
                      </span>
                    </span>
                    {/* The word only where it tells ways apart: most are Unsure, so how much and where says more. */}
                    {o.verdict === "passable-with-unknowns" && o.bands.length ? (
                      <>
                        <span className="sr-only">Unsure. </span>
                        <Mini bands={o.bands} />
                      </>
                    ) : (
                      <VerdictPill variant="fill" v={o.verdict} />
                    )}
                    {o.behind ? <span className="w-full text-sm">Not first because it {o.behind}.</span> : null}
                  </button>
                </li>
                );
              })}
            </ul>
          ) : null}
          {p.whatYouCanDo}
        </div>
      </section>
      {p.pinned ? createPortal(actions, document.body) : null}
      <p role="status" className="sr-only">
        {said}
      </p>
    </>
  );
}

/** A way to scale, small: the same ink, saffron and ride as the bar above. */
function Mini({ bands }: { bands: StreetBand[] }) {
  const walk = bands.filter((b) => b.state !== "ride").reduce((s, b) => s + b.m, 0);
  return (
    <span aria-hidden className={styles.mini}>
      {bands.map((b, i) => (
        <i key={i} data-state={b.state} style={{ flexGrow: b.state === "ride" ? Math.max(40, walk * 0.12) : Math.max(1, b.m) }} />
      ))}
    </span>
  );
}

function Dist({ m, unit }: { m: number; unit: DistanceUnit }) {
  const { figure, unit: word } = bandDistance(m, unit);
  return (
    <span data-band-distance className={cn(styles.dist, "tabular")}>
      {figure}
      {word ? <small>{word}</small> : null}
    </span>
  );
}

interface BoardProps {
  bands: StreetBand[];
  unit: DistanceUnit;
  /** The band the stone sits on, by its place in the list. */
  stoneAt: number | null;
  lit: number | null;
  unknowns: readonly RouteUnknown[];
  onTell?: (u: RouteUnknown) => void;
  onLight: (i: number | null) => void;
  onShowMap?: () => void;
  buses: PlannedRoute["busLegs"];
  nextBuses: NextBuses;
  wheelchair: boolean;
  comfortPct: number;
}

/** The way as a departure board: a row a street, and the row that decides it inverted. Runs of short, level streets share a row. */
function Board(p: BoardProps) {
  const most = Math.max(1, ...p.bands.filter((b) => b.state !== "ride").map((b) => b.m));
  const rows = boardRows(p.bands, p.stoneAt, p.comfortPct);
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  return (
    // role="list": Safari drops list semantics from a list with no markers.
    <ol role="list" aria-label="The way, street by street. Choose a street to see it on the map." className={styles.board}>
      {rows.map((r) => {
        if (r.length === 1) return <Row key={r[0]} i={r[0]!} most={most} {...p} />;
        const first = r[0]!;
        // A street lit from the bar is never left folded away.
        const isOpen = open.has(first) || (p.lit !== null && r.includes(p.lit));
        const f = foldedRow(r.map((i) => p.bands[i]!));
        return (
          <Fragment key={first}>
            <li data-state="folded" className={styles.row}>
              <button
                type="button"
                aria-expanded={isOpen}
                className={styles.rowBtn}
                onClick={() => {
                  if (isOpen && p.lit !== null && r.includes(p.lit)) p.onLight(null);
                  setOpen((o) => {
                    const next = new Set(o);
                    if (isOpen) next.delete(first);
                    else next.add(first);
                    return next;
                  });
                }}
              >
                <span className="sr-only">
                  {f.name}, {f.slope.toLowerCase()}, {formatDistance(f.m, p.unit, { long: true, precise: true })}: {f.streets}.
                </span>
                <span aria-hidden className={styles.name}>
                  <span>{f.name}</span>
                  <small>
                    {f.slope}. {f.streets}
                  </small>
                </span>
                <span aria-hidden className={styles.right}>
                  <Dist m={f.m} unit={p.unit} />
                  <ChevronDown aria-hidden className={cn("size-5 shrink-0", isOpen && "rotate-180")} />
                </span>
              </button>
            </li>
            {isOpen ? r.map((i) => <Row key={i} i={i} most={most} {...p} />) : null}
          </Fragment>
        );
      })}
    </ol>
  );
}

function Row({ i, most, ...p }: BoardProps & { i: number; most: number }) {
  const b = p.bands[i]!;
  const Icon = b.state === "ride" ? Bus : b.state === "blocked" ? CircleX : null;
  const on = p.lit === i;
  const source = sourceShort(b) ?? rideTimes(b, p.buses, p.nextBuses);
  const space = p.wheelchair && b.state === "ride" && b.name.startsWith("Bus ") ? "Ramp and one wheelchair space" : null;
  const recheck = on && wantsRecheck(b, new Date());
  const tell = p.onTell && (b.state === "unknown" || recheck) ? unknownFor(b, p.unknowns) : null;
  const more = on ? (b.names?.join(", ") ?? sourceFull(b)) : null;
  const row = (
    <>
      <span className="sr-only">
        {bandLabel(b, p.unit)}
        {source ? ` ${source}.` : ""}
        {space ? ` ${space}.` : ""}
      </span>
      <span aria-hidden className={styles.name}>
        <span>
          {Icon ? <Icon className="mr-1.5 inline size-5 align-[-3px]" strokeWidth={2.6} /> : null}
          {b.name}
        </span>
        <small>
          {b.condition}
          {source ? `. ${source}` : ""}
          {space ? <span className="block">{space}</span> : null}
        </small>
        {b.state === "measured" || b.state === "unknown" ? <i style={{ width: `${Math.max(3, (b.m / most) * 100)}%` }} /> : null}
      </span>
      <span aria-hidden className={styles.right}>
        {i === p.stoneAt ? <span data-stone-target className={styles.slot} /> : null}
        {b.state === "ride" ? "Ride" : b.state === "blocked" ? "Blocked" : <Dist m={b.m} unit={p.unit} />}
      </span>
    </>
  );
  return (
    <li data-state={b.state} data-lit={on ? "" : undefined} className={styles.row}>
      {b.edgeIds.length ? (
        <button
          type="button"
          aria-pressed={on}
          className={styles.rowBtn}
          onFocus={(e) => e.currentTarget.matches(":focus-visible") && p.onLight(i)}
          onClick={(e) => {
            // A tap lowers the sheet first, and lights the street once it has settled, so the map's own response to
            // the sheet doesn't cut short the move to the street. From the keyboard the sheet stays open.
            if (e.detail > 0 && p.onShowMap) {
              p.onShowMap();
              window.setTimeout(() => p.onLight(i), 450);
            } else p.onLight(i);
          }}
        >
          {row}
        </button>
      ) : (
        <div className={styles.rowBtn}>{row}</div>
      )}
      {more ? <p className={styles.more}>{more}</p> : null}
      {tell ? (
        <button type="button" className={b.state === "unknown" ? styles.tell : styles.recheck} onClick={() => p.onTell!(tell)}>
          {b.state === "unknown" ? `Tell us what ${b.names?.length ? "they're" : "it's"} like` : "Been here lately? Tell us what it's like"}
          <span className="sr-only">: {b.name}</span>
        </button>
      ) : null}
    </li>
  );
}
